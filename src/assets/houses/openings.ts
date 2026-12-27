import * as T from "three";
import { blend, dice, ink, smooth, type Solid } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { arch, band, box, disc, nick, slab, trim, turned, wooden, type Wrap, type XY } from "./slab";
import { plankInk, rockPaint } from "./wall";
import type { Hole } from "./clad";
import { windowGlass, type GlassLook } from "./glass";

/** 门和窗都不在墙上挖洞：门板贴着墙，门套和窗框比它们厚，看起来就是凹进去的 */
export type Opening = { wrap: Wrap; seed: number; detail: Detail };

/** 门套有多宽 */
export const SURROUND = 0.085;
export type DoorKind = "arch" | "flat" | "round" | "double" | "dutch" | "glass";
export const DOORS: Record<DoorKind, string> = {
  arch: "拱门",
  flat: "方门",
  round: "圆门",
  double: "对开门",
  dutch: "半截门",
  glass: "玻璃门",
};
/** 换一种门，门有多大：圆门宽一点，对开的更宽。room 是最多能占多宽 */
export const doorSize = (kind: DoorKind, wide: number, tall: number, room: number) =>
  kind === "round"
    ? { wide: Math.min(0.52, tall * 0.94, room), tall: Math.min(0.52, tall * 0.94, room) - 0.024 }
    : { wide: kind === "double" ? Math.min(wide * 1.34, room) : wide, tall };
type Door = Opening & {
  kind?: DoorKind;
  wide: number;
  tall: number;
  wood: WoodInk;
  /** 石头门套，还是一圈木头 */ stone?: StoneInk;
  frame: WoodInk;
  /** 外皮离底墙多厚：厚的（圆木、木板）门套往里多垫一层，侧面看不空 */ deep?: number;
  /** 玻璃门上的玻璃：屋里灯的颜色，和玻璃的那几个数 */ glass?: string;
  look?: GlassLook;
  open?(x: number, y: number): number;
};
export const door = (into: Solid, o: Door) =>
  into.one("open", () =>
    !o.kind || o.kind === "arch"
      ? archDoor(into, o)
      : otherDoor(into, { ...o, wrap: straight(o.wrap, o.tall) }),
  );
/** 塔脚是撑开的，门板却是直的：上下拉一条直线，门上的玻璃、横档才和门板贴在一个面上 */
const straight =
  (wrap: Wrap, tall: number): Wrap =>
  (x, y) => {
    const [a, b] = [wrap(x, 0), wrap(x, tall)],
      t = y / tall;
    return {
      o: a.o.lerp(b.o, t),
      X: a.X,
      Y: a.Y.clone().lerp(b.Y, 0.5).normalize(),
      N: a.N.clone().lerp(b.N, 0.5).normalize(),
    };
  };
const archDoor = (into: Solid, o: Door) => {
  const { wide: w, tall: h, wrap, detail } = o,
    r = dice(o.seed * 3 + 8),
    R = w / 2,
    h0 = h - R,
    topAt = (x: number) => h0 + Math.sqrt(Math.max(0, R * R - x * x)),
    leaf = wooden(o.wood, 0.4);
  if (o.deep && detail < 2) pad(into, o, arch(w + 0.1, h + 0.05, 8));
  if (detail === 2) {
    const out = o.stone ? SURROUND : 0.05,
      hood = o.stone ? rockPaint(o.stone, 0.5, 0.25) : wooden(o.frame, 0.6, 0.35);
    slab(into, wrap, { ...hood, rim: arch(w + out * 2, h + out, 5), thick: 0.016, bevel: 0, thin: true });
    slab(into, wrap, { ...leaf, rim: arch(w, h, 4), thick: 0.028, bevel: 0, thin: true });
    return;
  }
  slab(into, wrap, {
    stuff: "wood",
    /* 板缝里露出来的：比门板深一档的棕，不是黑 */
    face: gapInk(o.wood),
    rim: arch(w, h, 8),
    thick: 0.006,
    bevel: 0,
    thin: true,
    open: () => 0.9,
  });
  /* 门板：三四块宽木板，顶上跟着拱走 */
  const n = w > 0.42 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = -R + (w * i) / n + 0.003,
      b = -R + (w * (i + 1)) / n - 0.003,
      m = (a + b) / 2;
    const paint = plankInk(o.wood, r()),
      thick = 0.017 + r() * 0.003;
    slab(into, wrap, {
      ...paint,
      rim: [
        [a, 0],
        [b, 0],
        [b, topAt(b)],
        [(b + m) / 2, topAt((b + m) / 2)],
        [m, topAt(m)],
        [(a + m) / 2, topAt((a + m) / 2)],
        [a, topAt(a)],
      ],
      from: 0.004,
      thick,
      bevel: 0.0065,
      soft: 0.1,
      seed: o.seed * 9 + i,
      open: settle(h, o.open),
    });
    brow(into, wrap, {
      a,
      b,
      top: topAt,
      out: 0.004 + thick,
      face: paint.face,
      wood: o.wood,
      seed: o.seed + i,
      open: o.open,
    });
  }
  if (o.stone) {
    const S = o.stone,
      thick = 0.052,
      put = (rim: XY[], k: number) =>
        slab(into, wrap, {
          ...rockPaint(S, r(), 0.25),
          rim: detail ? rim : nick(rim, 0.016),
          from: -0.03,
          thick: thick + 0.03 + r() * 0.006,
          bevel: 0.0065,
          puff: 0.004,
          soft: 0.2,
          seed: o.seed * 17 + k,
          open: o.open,
        }),
      jamb = Math.max(1, Math.round(h0 / 0.125)),
      gap = 0.0022,
      /* 石块之间的缝：后面垫一圈深色，不然会漏出墙面的白 */
      back = arch(w + SURROUND * 0.9, h + SURROUND * 0.45, 9);
    band(into, wrap, [...back.slice(1), back[0]], {
      stuff: "stone",
      face: ink(S.shade).multiplyScalar(0.62),
      wide: SURROUND * 0.86,
      thick: 0.034,
      from: -0.02,
      bevel: 0,
      seed: 3,
    });
    for (const side of [-1, 1]) {
      let y = 0;
      for (let j = 0; j < jamb; j++) {
        const next = j === jamb - 1 ? h0 : (h0 * (j + 1 + (r() - 0.5) * 0.3)) / jamb,
          out = R + SURROUND * r.of(0.92, 1.12),
          a = side > 0 ? R - 0.004 : -out,
          b = side > 0 ? out : -R + 0.004;
        put(box(a, b, y + gap, next - gap), j + (side > 0 ? 20 : 0));
        y = next;
      }
    }
    /* 拱：单数块，正中那块是拱心石，稍大一点 */
    const m = Math.max(5, Math.round((Math.PI * (R + SURROUND / 2)) / 0.115) | 1),
      cut = Array.from({ length: m + 1 }, (_, i) => (Math.PI * (i + (i % m ? (r() - 0.5) * 0.18 : 0))) / m);
    for (let i = 0; i < m; i++) {
      const key = i === (m - 1) / 2,
        a = cut[i] + gap / R,
        b = cut[i + 1] - gap / R,
        out = R + SURROUND * (key ? 1.2 : r.of(0.94, 1.08)),
        P = (q: number, d: number): XY => [Math.cos(q) * d, h0 + Math.sin(q) * d];
      put([P(a, R - 0.004), P(a, out), P((a + b) / 2, out * 1.012), P(b, out), P(b, R - 0.004)], 40 + i);
    }
  } else {
    const line = arch(w + 0.066, h + 0.033, detail ? 7 : 12);
    /* 从右脚走到左脚，拱在左手边 */
    band(into, wrap, [...line.slice(1), line[0]], {
      ...wooden(o.frame, 0.7, 0.35),
      wide: 0.072,
      thick: 0.062,
      from: -0.01,
      bevel: 0.013,
      seed: o.seed + 3,
    });
  }
  knob(into, wrap, w * 0.3, h * 0.45, 0.034, knobInk(o), detail, o.wood);
};
/** 垫在门套、窗框后面的一整块，从底墙一直厚到外皮 */
const pad = (into: Solid, o: { wrap: Wrap; deep?: number; frame?: WoodInk; stone?: StoneInk }, rim: XY[]) => {
  const c = o.stone ? rockPaint(o.stone, 0.4, 0.1) : wooden(o.frame!, 0.5, 0.2),
    d = o.deep! + 0.004;
  slab(into, o.wrap, { ...c, rim, from: -d, thick: d + 0.003, bevel: 0.003, soft: 0.1, seed: 3 });
};
/** 板缝的颜色：和板子一家，深一档，偏暖 */
/** 整扇门从上到下一点点软渐变，上深下浅：几块板一起走 */
const settle = (h: number, open?: (x: number, y: number) => number) => (x: number, y: number) =>
  (open?.(x, y) ?? 1) * (1 - 0.15 * Math.min(1, Math.max(0, y / h)));
const gapInk = (c: WoodInk) => {
  const b = ink(c.base);
  return blend(b.clone().multiplyScalar(0.5), ink("#7a4630"), b.b > b.r * 0.55 ? 0.08 : 0.25);
};
/** 门板往里凹：门套在门板顶上落下一道暗，边是利的，跟着拱走 */
const brow = (
  into: Solid,
  wrap: Wrap,
  o: {
    a: number;
    b: number;
    top(x: number): number;
    /** 门板的面离墙多远 */ out: number;
    face: T.Color;
    wood: WoodInk;
    seed: number;
    open?(x: number, y: number): number;
  },
) => {
  const n = 6,
    xs = Array.from({ length: n + 1 }, (_, i) => o.a + 0.0065 + ((o.b - o.a - 0.013) * i) / n);
  slab(into, wrap, {
    stuff: "wood",
    face: blend(o.face, gapInk(o.wood), 0.45),
    rim: [
      ...xs.map((x): XY => [x, o.top(x) - 0.046]),
      ...xs.map((x): XY => [x, o.top(x) - 0.0065]).reverse(),
    ],
    thick: o.out + 0.0007,
    bevel: 0,
    thin: true,
    flat: true,
    strip: n,
    soft: 0,
    /* 负的种子：只是一道暗，不画木纹，也没有磨亮的边 */
    seed: -1 - o.seed,
    open: o.open,
  });
};
/** 门的轮廓：每一处从多低到多高 */
const doorway = (kind: DoorKind, w: number, h: number) => {
  const R = w / 2,
    square = kind === "flat" || kind === "dutch";
  return {
    low: (x: number) => (kind === "round" ? h - R - Math.sqrt(Math.max(0, R * R - x * x)) : 0),
    top: (x: number) =>
      square ? h : (kind === "round" ? h - R : h - R) + Math.sqrt(Math.max(0, R * R - x * x)),
    /** 往外放大 e 的一圈，逆时针 */
    ring: (e: number, bits: number): XY[] =>
      square
        ? box(-R - e, R + e, 0, h + e)
        : kind === "round"
          ? disc(R + e, bits, [0, h - R])
          : arch(w + e * 2, h + e, bits >> 1),
  };
};
/** 除了拱门以外的几种门 */
const otherDoor = (into: Solid, o: Door) => {
  const { wide: w, tall: h, wrap, detail, stone } = o,
    kind = o.kind!,
    r = dice(o.seed * 3 + 8),
    R = w / 2,
    hole = doorway(kind, w, h),
    square = kind === "flat" || kind === "dutch",
    leaf = wooden(o.wood, 0.4),
    dim = (x: number, y: number) =>
      (o.open?.(x, y) ?? 1) * (1 - 0.35 * Math.max(0, 1 - (hole.top(x) - y) / 0.06)),
    /* 玻璃门的那块玻璃从多低到多高、半宽多少 */
    light = {
      x: R - Math.min(0.045, w * 0.13) * 1.15,
      low: h * 0.38,
      top: h - Math.min(0.045, w * 0.13) * 1.15,
    },
    pane = (rims: XY[][], out: number) =>
      windowGlass(into, {
        wrap,
        rims,
        at: [0, (light.low + light.top) / 2],
        half: [light.x - 0.012, (light.top - light.low) / 2 - 0.012],
        form: "door",
        light: o.glass ?? "#ffd3a0",
        look: o.look,
        seed: o.seed + 5,
        out,
      });
  if (o.deep && detail < 2) pad(into, o, hole.ring(0.05, 20));
  if (detail === 2) {
    const out = stone ? SURROUND : 0.05,
      hood = stone ? rockPaint(stone, 0.5, 0.25) : wooden(o.frame, 0.6, 0.35);
    slab(into, wrap, { ...hood, rim: hole.ring(out, 10), thick: 0.016, bevel: 0, thin: true });
    slab(into, wrap, { ...leaf, rim: hole.ring(0, 8), thick: 0.028, bevel: 0, thin: true });
    if (kind === "glass") pane([box(-R * 0.62, R * 0.62, h * 0.46, h * 0.82)], 0.034);
    return;
  }
  slab(into, wrap, {
    stuff: "wood",
    /* 板缝里露出来的：比门板深一档的棕，不是黑 */
    face: gapInk(o.wood),
    rim: hole.ring(0, 16),
    thick: 0.006,
    bevel: 0,
    thin: true,
    open: () => 0.9,
  });
  /** 一扇门板：竖板拼的，从 a 到 b，高从 y0 到 y1（超出轮廓的切掉） */
  const boards = (a: number, b: number, y0: number, y1: number, k: number, from = 0.004) => {
    const n = Math.max(2, Math.min(4, Math.round((b - a) / 0.115)));
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * i) / n + 0.003,
        q = a + ((b - a) * (i + 1)) / n - 0.003,
        xs = [0, 0.25, 0.5, 0.75, 1].map((t) => p + (q - p) * t),
        lo = xs.map((x): XY => [x, Math.max(y0, hole.low(x))]),
        hi = xs.map((x): XY => [x, Math.min(y1, hole.top(x))]).reverse();
      const paint = plankInk(o.wood, r()),
        thick = 0.017 + r() * 0.003;
      slab(into, wrap, {
        ...paint,
        rim:
          square || (y0 > 0.02 && kind !== "round")
            ? [lo[0], lo[4], ...(square ? [hi[0], hi[4]] : hi)]
            : [...(kind === "round" ? lo : [lo[0], lo[4]]), ...hi],
        from,
        thick,
        bevel: 0.0065,
        soft: 0.1,
        seed: o.seed * 9 + i + k * 20,
        open: settle(h, o.open),
      });
      if (y1 >= h)
        brow(into, wrap, {
          a: p,
          b: q,
          top: hole.top,
          out: from + thick,
          face: paint.face,
          wood: o.wood,
          seed: o.seed + i,
          open: o.open,
        });
    }
  };
  /** 门板上钉的一根料。圆塔上横着的料分几截贴，才不会中间鼓起来、两头陷进门板里 */
  const round = wrap(-R, 0).N.dot(wrap(R, 0).N) < 0.999,
    bar = (rim: XY[], level: boolean, k: number, out = 0.021) => {
      const paint = wooden(o.wood, 0.7 + r() * 0.3, 0.42),
        xs = rim.map((p) => p[0]),
        [x0, x1] = [Math.min(...xs), Math.max(...xs)],
        n = level && round ? Math.max(1, Math.ceil((x1 - x0) / 0.07)) : 1;
      for (let i = 0; i < n; i++) {
        const part =
          n > 1
            ? trim(trim(rim, 1, 0, x0 + ((x1 - x0) * (i + 1)) / n), -1, 0, -x0 - ((x1 - x0) * i) / n)
            : rim;
        slab(into, wrap, {
          ...paint,
          rim: part,
          level,
          from: 0.012,
          thick: out,
          bevel: n > 1 ? 0 : 0.007,
          soft: 0.1,
          seed: o.seed * 7 + k,
          open: dim,
        });
      }
    };
  const t = Math.min(0.056, w * 0.16);
  if (kind === "double") {
    boards(-R, -0.002, 0, h, 1);
    boards(0.002, R, 0, h, 2);
    /* 中间压缝的一条，两边各一道横档 */
    bar(box(-0.016, 0.016, 0, h - 0.004), false, 1, 0.022);
    for (const s of [-1, 1])
      for (const y of [h * 0.17, h * 0.58])
        bar(
          s > 0 ? box(0.021, R - 0.004, y, y + 0.046) : box(-R + 0.004, -0.021, y, y + 0.046),
          true,
          3 + s + y * 9,
        );
  } else if (kind === "dutch") {
    const cut = h * 0.5;
    boards(-R, R, 0, cut - 0.003, 1);
    boards(-R, R, cut + 0.003, h, 2);
    /* 上下两扇各一圈边，下面那扇一根斜撑，中间搭一块小台子 */
    for (const [y0, y1, k] of [
      [0, cut - 0.003, 10],
      [cut + 0.003, h, 20],
    ]) {
      bar(box(-R, R, y0, y0 + t * 0.9), true, k);
      bar(box(-R, R, y1 - t * 0.9, y1), true, k + 1);
      bar(box(-R, -R + t * 0.9, y0 + t * 0.9, y1 - t * 0.9), false, k + 2);
      bar(box(R - t * 0.9, R, y0 + t * 0.9, y1 - t * 0.9), false, k + 3);
    }
    const p: XY = [-R + t * 0.9, t * 0.9],
      q: XY = [R - t * 0.9, cut - t * 0.9],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      nx = (-(q[1] - p[1]) / l) * t * 0.36,
      ny = ((q[0] - p[0]) / l) * t * 0.36;
    bar(
      [
        [p[0] - nx, p[1] - ny],
        [q[0] - nx, q[1] - ny],
        [q[0] + nx, q[1] + ny],
        [p[0] + nx, p[1] + ny],
      ],
      false,
      30,
      0.01,
    );
    slab(into, wrap, {
      ...wooden(o.frame, 0.9, 0.4),
      rim: box(-R - 0.008, R + 0.008, cut - 0.012, cut + 0.014),
      level: true,
      from: 0.01,
      thick: 0.05,
      bevel: 0.006,
      seed: o.seed + 9,
    });
  } else if (kind === "glass") {
    const low = h * 0.38,
      in0 = R - t * 1.15,
      hood = arch(in0 * 2, h - t * 1.15, detail ? 5 : 9).map(([x, y]): XY => [x, Math.max(low, y)]);
    boards(-R, R, 0, h, 1);
    /* 上半扇是玻璃，窗棂分成几格，夜里透光。竖着切成几条贴，装在圆塔上才不会让门板顶穿 */
    pane(
      [0, 1, 2, 3].map((i) => trim(trim(hood, 1, 0, -in0 + (in0 * (i + 1)) / 2), -1, 0, in0 - (in0 * i) / 2)),
      0.0245,
    );
    band(into, wrap, hood, {
      ...wooden(o.wood, 0.9, 0.42),
      wide: 0.026,
      thick: 0.021,
      from: 0.012,
      bevel: 0.004,
      closed: true,
      seed: 7,
    });
    bar(box(-0.007, 0.007, low, h - t), false, 41, 0.018);
    const y = low + (h - low) * 0.46;
    bar(box(-in0, in0, y - 0.007, y + 0.007), true, 42, 0.0175);
    bar(box(-R, R, 0.004, t), true, 43);
  } else {
    boards(-R, R, -1, 9, 1);
    if (kind === "flat")
      for (const y of [h * 0.16, h * 0.74]) bar(box(-R + 0.006, R - 0.006, y, y + 0.056), true, 50 + y * 9);
    else
      for (const y of [h * 0.24, h * 0.7]) {
        const x = Math.sqrt(Math.max(0, R * R - (y - h + R) ** 2)) - 0.006;
        bar(box(-x, x, y - 0.024, y + 0.024), true, 50 + y * 9);
      }
  }
  /* 门套 */
  if (stone) {
    const put = (rim: XY[], k: number) =>
      slab(into, wrap, {
        ...rockPaint(stone, r(), 0.25),
        rim: detail ? rim : nick(rim, 0.016),
        from: -0.03,
        thick: 0.082 + r() * 0.006,
        bevel: 0.0065,
        puff: 0.004,
        soft: 0.2,
        seed: o.seed * 17 + k,
        open: o.open,
      });
    if (square) {
      const n = Math.max(2, Math.round(h / 0.14));
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++) {
          const out = R + SURROUND * r.of(0.86, 1.12),
            y0 = (h * i) / n + 0.002,
            y1 = (h * (i + 1)) / n - 0.002;
          put(s > 0 ? box(R - 0.004, out, y0, y1) : box(-out, -R + 0.004, y0, y1), i + (s > 0 ? 20 : 0));
        }
      /* 一整根过梁，微微拱起来 */
      const out = R + SURROUND * 1.35;
      put(
        [
          [-out, h + 0.002],
          [out, h + 0.002],
          [out * 0.98, h + SURROUND * 0.94],
          [0, h + SURROUND * 1.12],
          [-out * 0.98, h + SURROUND * 0.94],
        ],
        50,
      );
    } else {
      const full = kind === "round",
        c = h - R,
        /* 圆门的石圈埋进地里的那几块不砌 */
        a0 = full ? -0.27 * Math.PI : 0,
        a1 = full ? 1.27 * Math.PI : Math.PI,
        jamb = full ? 0 : Math.max(1, Math.round(c / 0.125)),
        m = Math.max(5, Math.round(((a1 - a0) * (R + SURROUND / 2)) / 0.115) | 1),
        P = (q: number, d: number): XY => [Math.cos(q) * d, c + Math.sin(q) * d];
      band(
        into,
        wrap,
        full
          ? disc(R + SURROUND * 0.45, 24, [0, c])
          : (([a, ...l]) => [...l, a])(arch(w + SURROUND * 0.9, h + SURROUND * 0.45, 9)),
        {
          stuff: "stone",
          face: ink(stone.shade).multiplyScalar(0.62),
          wide: SURROUND * 0.86,
          thick: 0.034,
          from: -0.02,
          bevel: 0,
          closed: full,
          seed: 3,
        },
      );
      for (const s of [-1, 1])
        for (let i = 0; i < jamb; i++) {
          const out = R + SURROUND * r.of(0.92, 1.12),
            y0 = (c * i) / jamb + 0.002,
            y1 = (c * (i + 1)) / jamb - 0.002;
          put(s > 0 ? box(R - 0.004, out, y0, y1) : box(-out, -R + 0.004, y0, y1), i + (s > 0 ? 20 : 0));
        }
      for (let i = 0; i < m; i++) {
        const a = a0 + ((a1 - a0) * i) / m + 0.0022 / R,
          b = a0 + ((a1 - a0) * (i + 1)) / m - 0.0022 / R,
          out = R + SURROUND * (i === (m - 1) / 2 ? 1.2 : r.of(0.94, 1.08));
        put([P(a, R - 0.004), P(a, out), P((a + b) / 2, out * 1.012), P(b, out), P(b, R - 0.004)], 60 + i);
      }
    }
  } else if (square) {
    /* 木框：两根立柱，一根挑出头的横梁 */
    const c = { ...wooden(o.frame, 0.7, 0.35), from: -0.01, thick: 0.066, bevel: 0.013, open: o.open };
    slab(into, wrap, { ...c, rim: box(-R - 0.068, -R + 0.002, 0, h), seed: o.seed + 3 });
    slab(into, wrap, { ...c, rim: box(R - 0.002, R + 0.068, 0, h), seed: o.seed + 4 });
    slab(into, wrap, {
      ...c,
      rim: box(-R - 0.098, R + 0.098, h, h + 0.076),
      level: true,
      thick: 0.076,
      seed: o.seed + 5,
    });
  } else {
    const line =
      kind === "round"
        ? disc(R + 0.033, detail ? 18 : 30, [0, h - R])
        : (([a, ...l]) => [...l, a])(arch(w + 0.066, h + 0.033, detail ? 7 : 12));
    band(into, wrap, line, {
      ...wooden(o.frame, 0.7, 0.35),
      wide: 0.072,
      thick: 0.062,
      from: -0.01,
      bevel: 0.013,
      closed: kind === "round",
      seed: o.seed + 3,
    });
  }
  /* 把手 */
  if (kind === "round") knob(into, wrap, 0, h - R, 0.037, knobInk(o), detail, o.wood);
  else if (kind === "double")
    for (const s of [-1, 1]) knob(into, wrap, s * 0.05, h * 0.44, 0.028, knobInk(o), detail, o.wood);
  else if (kind === "glass") knob(into, wrap, R - t * 0.75, h * 0.42, 0.027, knobInk(o), detail, o.wood);
  else if (kind === "dutch") knob(into, wrap, R - t * 1.7, h * 0.36, 0.027, knobInk(o), detail, o.wood);
  else knob(into, wrap, w * 0.3, h * 0.45, 0.034, knobInk(o), detail, o.wood);
};
/** 门占掉墙上多大一块：连门套 */
export const doorHole = (
  x: number,
  d: { wide: number; tall: number },
  kind: DoorKind,
  stone: boolean,
): Hole => {
  const e = stone ? SURROUND * 0.72 : 0.035;
  return {
    x,
    half: d.wide / 2 + e,
    y0: -1,
    y1: d.tall + e,
    round: kind === "flat" || kind === "dutch" ? undefined : "top",
  };
};
/** 把手和门板一家，浅一档；刷了漆的门配门框的木头 */
const knobInk = (o: Door): WoodInk => {
  const c = ink(o.wood.base);
  if (c.b > c.r * 0.55) return o.frame;
  const base = "#" + blend(c, ink(o.wood.light), 0.55).getHexString();
  return { base, light: "#" + blend(ink(base), ink("#ffd9a4"), 0.2).getHexString(), shade: o.wood.shade };
};
/** 圆把手 */
export const knob = (
  into: Solid,
  wrap: Wrap,
  x: number,
  y: number,
  r: number,
  wood: WoodInk,
  detail: Detail,
  /** 钉在什么上面 */ on = wood,
) => {
  const f = wrap(x, y),
    m = new T.Matrix4().makeBasis(f.X, f.N, f.Y.clone().negate()).setPosition(f.o.addScaledVector(f.N, 0.02)),
    base = ink(wood.base),
    light = ink(wood.light);
  /* 底下垫一圈暗，把手才是钉在门上的 */
  if (!detail)
    slab(into, wrap, {
      stuff: "wood",
      face: gapInk(on),
      rim: disc(r * 1.06, 14, [x + r * 0.1, y - r * 0.24]),
      from: 0.02,
      thick: 0.0055,
      seed: -1,
      bevel: 0,
      thin: true,
      open: () => 0.95,
    });
  turned(
    into,
    /* 又大又圆的一颗，短短一截脖子 */
    [
      [r * 0.55, 0],
      [r * 0.55, r * 0.34],
      [r * 0.9, r * 0.42],
      [r * 1.04, r * 0.72],
      [r * 0.95, r * 1.06],
      [r * 0.6, r * 1.3],
      [0, r * 1.36],
    ],
    detail ? 7 : 12,
    {
      stuff: "wood",
      m,
      ink: (t) => blend(blend(base, ink(wood.shade), 0.45 * (1 - smooth(0.1, 0.55, t))), light, t * 0.8),
    },
  );
};

export type WindowKind = "round" | "arch" | "square" | "wide" | "lattice" | "gothic";
export const WINDOWS: Record<WindowKind, string> = {
  round: "圆窗",
  arch: "拱窗",
  square: "方窗",
  wide: "对开窗",
  lattice: "菱格窗",
  gothic: "尖拱窗",
};
/** 一扇窗连框多宽多高。size 是名义上的宽 */
export const paneSize = (kind: WindowKind, size: number) => ({
  w: size * (kind === "wide" ? 1.34 : kind === "lattice" ? 1.06 : 1),
  h: size * { round: 1, arch: 1.36, square: 1.16, wide: 1.2, lattice: 1.3, gothic: 1.56 }[kind],
});
/** 窗占掉墙上多大一块 */
export const paneHole = (x: number, y: number, kind: WindowKind, size: number): Hole => {
  const { w, h } = paneSize(kind, size);
  return {
    x,
    half: w / 2 + 0.012,
    y0: y - h / 2 - 0.012,
    y1: y + h / 2 + 0.012,
    round: kind === "round" ? "full" : kind === "arch" || kind === "gothic" ? "top" : undefined,
  };
};
/** 尖拱：两段弧在顶上碰头 */
const pointed = (w: number, h: number, bits: number): XY[] => {
  const R = w * 0.92,
    rise = Math.sqrt(R * R - (R - w / 2) ** 2),
    h0 = h - rise,
    end = Math.atan2(rise, R - w / 2),
    side = Array.from({ length: bits + 1 }, (_, i): XY => {
      const a = (end * i) / bits;
      return [w / 2 - R + Math.cos(a) * R, h0 + Math.sin(a) * R];
    });
  return [
    [-w / 2, 0],
    [w / 2, 0],
    ...side,
    ...side
      .slice(0, -1)
      .reverse()
      .map(([x, y]): XY => [-x, y]),
  ];
};
/** 一扇窗。返回窗户正中朝外一点的位置，点灯用 */
export const windowAt = (
  into: Solid,
  o: Opening & {
    x: number;
    y: number;
    kind: WindowKind;
    /** 多宽，米 */ size: number;
    wood: WoodInk;
    /** 屋里灯的颜色 */ glass: string;
    /** 玻璃的那几个数 */ look?: GlassLook;
    /** 石头窗套 */ stone?: StoneInk;
    /** 百叶窗板 */ shutter?: WoodInk;
    /** 外皮离底墙多厚，见 Door.deep */ deep?: number;
  },
): void => into.one("open", () => glazed(into, o));
const glazed = (into: Solid, o: Parameters<typeof windowAt>[1]) => {
  const { detail } = o,
    r = dice(o.seed * 5 + 2),
    { w, h } = paneSize(o.kind, o.size),
    round = o.kind === "round",
    /* 方窗的四角也磨圆一点 */
    square = o.kind === "square" || o.kind === "wide" || o.kind === "lattice",
    at = (p: XY[]): XY[] => p.map(([x, y]) => [x + o.x, y + o.y - (round ? 0 : h / 2)]),
    bits = detail === 0 ? 18 : 10,
    /* 圆窗的一圈，拱窗的一圈，都是逆时针 */
    shape = at(
      round
        ? disc(w / 2, bits)
        : square
          ? nick(box(-w / 2, w / 2, 0, h), 0.012)
          : o.kind === "gothic"
            ? pointed(w, h, detail ? 3 : 6)
            : arch(w, h, detail ? 5 : 9),
    ),
    /* 窗框压住玻璃一圈：看得见的只有里头 */
    hem = o.stone ? 0 : Math.min(0.025, w * 0.12);
  if (o.deep && detail < 2) {
    const k = 1 + 0.036 / w,
      j = 1 + 0.036 / h;
    pad(
      into,
      { ...o, frame: o.wood },
      shape.map(([x, y]) => [o.x + (x - o.x) * k, o.y + (y - o.y) * j]),
    );
  }
  windowGlass(into, {
    wrap: o.wrap,
    rims: [shape],
    at: [o.x, o.y],
    half: [w / 2 - hem, h / 2 - hem],
    form: o.kind === "square" ? "box" : o.kind,
    light: o.glass,
    bars: detail === 2 ? o.wood.base : undefined,
    look: o.look,
    seed: o.seed,
    out: detail === 2 ? 0.014 : 0.006,
  });
  if (detail === 2) {
    /* 远处只留一圈深色的框 */
    const k = 1 + 0.05 / w;
    slab(into, o.wrap, {
      ...(o.stone ? rockPaint(o.stone, 0.5, 0.35) : wooden(o.wood, 0.4)),
      rim: shape.map(([x, y]) => [o.x + (x - o.x) * k, o.y + (y - o.y) * k]),
      from: -0.002,
      thick: 0.003,
      bevel: 0,
      thin: true,
    });
    return;
  }
  const bar = { ...wooden(o.wood, 0.5, 0.15), thick: 0.021, from: 0.004, bevel: 0.0055 },
    t = 0.0105,
    low = o.y - h / 2,
    mid = round ? o.y : low + h * (square ? 0.54 : 0.47);
  if (o.kind === "lattice") {
    /* 斜着的铅条，拼成一个个菱形 */
    const d = w / (detail ? 2 : 2.6),
      k = h / w,
      l = Math.hypot(1, k),
      full = box(o.x - w / 2, o.x + w / 2, low, o.y + h / 2);
    for (const s of [-1, 1])
      for (let c = -4; c <= 4; c++) {
        /* 直线 k·(x-o.x)·s + (y-mid) = c·d·k，两边各留一半粗 */
        const at = c * d * k,
          nx = (k * s) / l,
          ny = 1 / l,
          e = (at + k * s * o.x + (low + h / 2)) / l;
        let p = trim(full, nx, ny, e + 0.0042);
        if (p.length > 2) p = trim(p, -nx, -ny, -(e - 0.0042));
        if (p.length > 2)
          slab(into, o.wrap, {
            ...bar,
            thick: 0.009 + s * 0.0012,
            bevel: 0.002,
            thin: true,
            rim: p,
            seed: o.seed + c + s,
          });
      }
  } else {
    const thick = o.kind === "wide" ? 0.0145 : t;
    slab(into, o.wrap, { ...bar, rim: box(o.x - thick, o.x + thick, low, o.y + h / 2), seed: o.seed + 1 });
    slab(into, o.wrap, {
      ...bar,
      rim: box(o.x - w / 2, o.x + w / 2, mid - t, mid + t),
      level: true,
      seed: o.seed + 2,
    });
    /* 对开的：左右两扇各再分一格 */
    if (o.kind === "wide" && !detail)
      for (const s of [-1, 1]) {
        const x = o.x + (s * w) / 4;
        slab(into, o.wrap, {
          ...bar,
          thick: 0.015,
          rim: box(x - 0.0065, x + 0.0065, low, o.y + h / 2),
          seed: o.seed + 21 + s,
        });
      }
  }
  if (o.stone) {
    /* 一圈大小不一的石块 */
    const ring = at(
        round
          ? disc(w / 2 + 0.028, 36)
          : square
            ? box(-w / 2 - 0.025, w / 2 + 0.025, 0, h + 0.025)
            : o.kind === "gothic"
              ? pointed(w + 0.05, h + 0.034, 12)
              : arch(w + 0.05, h + 0.03, 24),
      ),
      line = round ? ring : [...ring.slice(1), ring[0]];
    band(into, o.wrap, line, {
      ...rockPaint(o.stone, r(), 0.4),
      wide: 0.055,
      thick: 0.034,
      from: -0.02,
      bevel: 0.006,
      closed: round,
      seed: o.seed + 5,
    });
  } else
    band(into, o.wrap, shape, {
      ...wooden(o.wood, 0.75, 0.35),
      wide: Math.min(0.05, w * 0.24),
      thick: 0.042,
      from: -0.008,
      bevel: 0.011,
      closed: true,
      seed: o.seed + 4,
    });
  if (!round)
    slab(into, o.wrap, {
      ...(o.stone ? rockPaint(o.stone, r(), 0.5) : wooden(o.wood, 0.9, 0.45)),
      rim: o.stone
        ? box(o.x - w / 2 - 0.035, o.x + w / 2 + 0.035, low - 0.034, low - 0.002)
        : box(o.x - w / 2 - 0.044, o.x + w / 2 + 0.044, low - 0.042, low + 0.002),
      level: true,
      from: -0.01,
      thick: o.stone ? 0.056 : 0.066,
      bevel: o.stone ? 0.006 : 0.011,
      seed: o.seed + 6,
    });
  if (o.shutter && !round)
    for (const side of [-1, 1]) {
      const a = o.x + side * (w / 2 + 0.024),
        b = a + side * w * 0.52,
        [x0, x1] = side > 0 ? [a, b] : [b, a];
      slab(into, o.wrap, {
        ...wooden(o.shutter, r(), 0.1),
        rim: nick(box(x0, x1, low, low + h * 0.93), 0.011),
        from: -0.004,
        thick: 0.026,
        bevel: 0.0085,
        seed: o.seed + 7 + side,
      });
      if (!detail)
        for (const k of [0.2, 0.72])
          slab(into, o.wrap, {
            ...wooden(o.shutter, 0.9, 0.3),
            rim: box(x0 + 0.009, x1 - 0.009, low + h * k - 0.017, low + h * k + 0.017),
            level: true,
            from: 0.018,
            thick: 0.016,
            bevel: 0.006,
            seed: o.seed + 11,
          });
    }
};
/** 一段墙上能放几扇就放几扇，隔得匀。放不下就少放，绝不叠在一起 */
export const share = (from: number, to: number, want: number, each: number): number[] => {
  const room = to - from,
    n = Math.max(0, Math.min(Math.round(want), Math.floor(room / each)));
  return Array.from({ length: n }, (_, i) => from + (room * (i + 0.5)) / n);
};

/** 仓房的对开大门：竖板打底，四边和斜撑用浅色的料钉出来 */
export const barnDoor = (
  into: Solid,
  o: Opening & {
    x: number;
    y: number;
    wide: number;
    tall: number;
    leaves: 1 | 2;
    wood: WoodInk;
    trim: WoodInk;
    open?(x: number, y: number): number;
  },
) => into.one("open", () => leavesOf(into, o));
const leavesOf = (into: Solid, o: Parameters<typeof barnDoor>[1]) => {
  const { wrap, wide: w, tall: h, detail, leaves } = o,
    r = dice(o.seed * 3 + 4),
    x0 = o.x - w / 2,
    one = w / leaves;
  if (detail === 2) {
    slab(into, wrap, {
      ...wooden(o.trim, 0.4),
      rim: box(x0 - 0.03, x0 + w + 0.03, o.y, o.y + h + 0.03),
      thick: 0.012,
      bevel: 0,
      thin: true,
    });
    slab(into, wrap, {
      ...wooden(o.wood, 0.4),
      rim: box(x0, x0 + w, o.y, o.y + h),
      thick: 0.02,
      bevel: 0,
      thin: true,
    });
    return;
  }
  for (let k = 0; k < leaves; k++) {
    const a = x0 + one * k + 0.003,
      b = a + one - 0.006,
      n = Math.max(2, Math.min(4, Math.round((b - a) / 0.115))),
      t = Math.min(0.06, one * 0.2),
      bar = (rim: XY[], level: boolean, seed: number, from = 0.014) =>
        slab(into, wrap, {
          ...wooden(o.trim, r(), 0.3),
          rim,
          level,
          from,
          thick: 0.022,
          bevel: 0.008,
          soft: 0.1,
          seed: o.seed * 7 + seed,
          open: o.open,
        });
    for (let i = 0; i < n; i++)
      slab(into, wrap, {
        ...plankInk(o.wood, r()),
        rim: box(a + ((b - a) * i) / n + 0.0025, a + ((b - a) * (i + 1)) / n - 0.0025, o.y, o.y + h),
        from: -0.002,
        thick: 0.017,
        bevel: 0.006,
        seed: o.seed * 5 + i + k * 9,
        open: o.open,
      });
    /* 斜撑：两扇门的斜撑朝中间倒，合起来像一个屋顶 */
    const y0 = o.y + t,
      y1 = o.y + h - t,
      up = k === 0,
      p: XY = up ? [a + t, y0] : [b - t, y0],
      q: XY = up ? [b - t, y1] : [a + t, y1],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      nx = (-(q[1] - p[1]) / l) * t * 0.42,
      ny = ((q[0] - p[0]) / l) * t * 0.42,
      cross: XY[] = [
        [p[0] - nx, p[1] - ny],
        [q[0] - nx, q[1] - ny],
        [q[0] + nx, q[1] + ny],
        [p[0] + nx, p[1] + ny],
      ];
    /* 让木纹顺着斜撑走太费事，竖着看也过得去 */
    bar(cross, false, k + 40, 0.012);
    bar(box(a, a + t, o.y, o.y + h), false, k * 4 + 1);
    bar(box(b - t, b, o.y, o.y + h), false, k * 4 + 2);
    bar(box(a + t, b - t, o.y, o.y + t), true, k * 4 + 3);
    bar(box(a + t, b - t, o.y + h - t, o.y + h), true, k * 4 + 4);
  }
  /* 门框：左右两根和一根横梁 */
  const f = 0.056,
    frame = { ...wooden(o.trim, 0.8, 0.4), from: -0.01, thick: 0.062, bevel: 0.012, open: o.open };
  slab(into, wrap, { ...frame, rim: box(x0 - f, x0, o.y, o.y + h), seed: o.seed + 61 });
  slab(into, wrap, { ...frame, rim: box(x0 + w, x0 + w + f, o.y, o.y + h), seed: o.seed + 62 });
  slab(into, wrap, {
    ...frame,
    rim: box(x0 - f * 1.5, x0 + w + f * 1.5, o.y + h, o.y + h + f * 1.15),
    level: true,
    thick: 0.058,
    seed: o.seed + 63,
  });
};
/** 一个拱形的黑洞，外面一圈木框：鸡舍的门 */
type Hatch = Opening & { wide: number; tall: number; frame: WoodInk };
export const hatch = (into: Solid, o: Hatch) => into.one("open", () => pophole(into, o));
const pophole = (into: Solid, o: Hatch) => {
  const { wrap, detail } = o;
  slab(into, wrap, {
    stuff: "wood",
    face: ink("#6f544a"),
    rim: arch(o.wide, o.tall, detail === 2 ? 4 : 8),
    thick: 0.022,
    bevel: 0,
    thin: true,
    open: (_, y) => 0.5 + 0.3 * (1 - y / o.tall),
  });
  if (detail === 2) return;
  const line = arch(o.wide + 0.028, o.tall + 0.014, detail ? 6 : 10);
  band(into, wrap, [...line.slice(1), line[0]], {
    ...wooden(o.frame, 0.7, 0.35),
    wide: 0.034,
    thick: 0.044,
    from: -0.006,
    bevel: 0.006,
    seed: o.seed + 3,
  });
};
