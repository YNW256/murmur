import * as T from "three";
import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import { num, str, type Detail, type Knob, type Values } from "../../engine/things/types";
import { eased, metres, plasterInk, STONE } from "./common";
import { peel } from "./peel";
import { box, corral, drum, loft, slab, timber, trim, vec, wooden, type Wrap, type XY } from "./slab";
import {
  block,
  boards,
  coursing,
  mortar,
  planked,
  plankShade,
  rubbling,
  shell,
  SIDES,
  stoneInk,
  woodInk,
} from "./wall";

/**
 * 墙的料。房子只管自己什么形状（一圈底墙，哪里是门窗），外面这层皮由这里一块块砌上去：
 * 砖一块块错缝，横木板一条压着一条，圆木在墙角咬着。没有贴图，都是真的一块块。
 * 平墙、圆塔、弯的长屋都是把墙面摊平了量好，再由 Wrap 贴回去，所以同一种料到处能用。
 */
export type WallKind = "plaster" | "timber" | "rubble" | "block" | "brick" | "board" | "lap" | "log";
export type Wall = {
  kind: WallKind;
  /** 一块多大，米：石块、砖的高、板宽、圆木多粗 */ size: number;
  /** 缝多宽，1 是平常 */ joint: number;
  /** 旧多少，0 到 1 */ aged: number;
  /** 木架：料多粗，多密 */ beam: number;
  dense: number;
  /** 这层皮自己的颜色 */ colour: string;
  /** 石墙脚、门套；木架、墙角的柱子 */ stone: StoneInk;
  wood: WoodInk;
  /** 掉了皮露出来的砖 */ brick: string;
};
/** 门窗占掉的一块，墙面坐标。round 是上面收成半圆（拱门、拱窗），full 是整个圆 */
export type Hole = {
  x: number;
  half: number;
  y0: number;
  y1: number;
  round?: "top" | "full";
  /** 连窗板一起有多宽（半宽）：木架的柱子要让开 */ wide?: number;
};
/** 门窗在 y 这么高的地方有多宽（半宽） */
const halfAt = (h: Hole, y: number) => {
  const low = h.round === "full" ? (h.y0 + h.y1) / 2 : h.y1 - h.half;
  if (y < h.y0 || y > h.y1) return 0;
  if (!h.round || (h.round === "top" && y < low)) return h.half;
  return Math.sqrt(Math.max(0, h.half * h.half - (y - low) ** 2));
};
/** 摊平了的一面墙 */
export type Face = {
  wrap: Wrap;
  x0: number;
  x1: number;
  /** 从多高砌起（石墙脚上面），砌到多高。山墙的顶是斜的 */ y0: number;
  top(x: number): number;
  /** 檐口多高：再往上是山尖 */ eave: number;
  holes?: Hole[];
  seed: number;
  detail: Detail;
  open(x: number, y: number): number;
  /** 弯墙：横着每隔这么长加一个点 */ curl?: number;
  /** 首尾相接的一圈 */ closed?: boolean;
  /** 两头是墙角，和隔壁那面咬着：单数、双数排轮流让 */ corner?: 0 | 1;
  /** 墙中间鼓出来多少。墙角砖拐过去的那一头，要跟着隔壁那面一起鼓 */ swell?(y: number): number;
  /** 左右两头的墙角各一个种子：灰泥在墙角剥落时，两面墙接着同一片 */ ends?: [number, number];
  /** 挨着拱洞的石块、砖切掉一角；整块在洞里的不砌 */ clip?(p: XY[]): XY[];
  skip?(x: number, y: number): boolean;
};

/** 外皮最外面离底墙多远：门窗垫这么高才不会被顶穿 */
export const liftOf = (w: Wall) =>
  ({
    plaster: 0.009,
    timber: 0.009,
    rubble: 0.03,
    block: 0.03,
    brick: 0.024,
    board: 0.02,
    lap: 0.024,
    log: w.size * 0.36,
  })[w.kind];
/** 石头、砖砌的，门窗配石套；别的配木框 */
export const rocky = (w: Wall) => w.kind === "rubble" || w.kind === "block";
/** 底下要不要垫一圈石墙脚：石头墙自己就落到地上 */
export const plinthed = (w: Wall) => !rocky(w);
/** 木头的墙，石脚的缝里要另外垫一层灰，不然透出后面深色的木头。usual 是本来就用的那种料，照旧 */
export const bedded = (w: Wall, usual?: WallKind) =>
  w.kind !== usual && (w.kind === "board" || w.kind === "lap" || w.kind === "log");
const CREAM = "#fbeedb";
/** 砖缝：砖的颜色兑奶白，浅浅的，远看还是一整面墙 */
const pointing = (brick: string) => blend(ink(brick), ink("#f6e6d2"), 0.52);
/** 漆过的木板，影子偏青灰 */
const painted = (colour: string): WoodInk => {
  const c = ink(colour),
    hex = (k: T.Color) => "#" + k.getHexString();
  return {
    base: hex(c.clone().multiplyScalar(0.96)),
    light: hex(blend(c, ink("#fffaf0"), 0.24)),
    shade: hex(blend(c.clone().multiplyScalar(0.6), ink("#8f8f9c"), 0.25)),
  };
};
/** 横板墙的墙角板和斜板：浅的墙跟着再浅一点；深色的墙（红仓房）配奶白的边，才利落 */
const trimInk = (colour: string) => {
  const c = ink(colour),
    pale = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.5;
  return painted(
    "#" + (pale ? blend(c, ink("#ffffff"), 0.3) : blend(c, ink("#f6e8d2"), 0.86)).getHexString(),
  );
};
/** 底墙是什么料、什么颜色。远处那一级没有一块块的，底墙自己就是墙的颜色 */
export const backing = (w: Wall, top: number, detail: Detail) => {
  const far = detail === 2,
    plain = (stuff: "stone" | "mortar" | "wood" | "tile", c: T.Color) => ({ stuff, ink: () => c });
  switch (w.kind) {
    case "plaster":
    case "timber":
      return { stuff: "plaster" as const, ink: plasterInk(w.colour, top) };
    case "rubble":
    case "block":
      return plain(far ? "stone" : "mortar", far ? ink(w.stone.base).multiplyScalar(0.96) : mortar(w.stone));
    case "brick":
      return plain("tile", far ? blend(ink(w.colour), pointing(w.colour), 0.22) : pointing(w.colour));
    case "lap": {
      const c = painted(w.colour);
      return plain("wood", far ? blend(ink(c.base), ink(c.shade), 0.16) : ink(c.shade).multiplyScalar(0.8));
    }
    case "log":
    case "board": {
      const c = woodOf(w);
      return plain(
        "wood",
        far
          ? blend(ink(c.base), ink(c.light), w.kind === "log" ? 0.34 : 0.16)
          : ink(c.shade).multiplyScalar(0.7),
      );
    }
  }
};
const woodOf = (w: Wall): WoodInk => woodInk(w.colour);

/* ---------- 切齐 ---------- */
/** 斜顶下面的一块：照着它左右两头那里的坡切掉上面 */
const under = (f: Face, p: XY[], gap = 0.004): XY[] => {
  let out = p;
  const xs = p.map((q) => q[0]),
    e = 0.01;
  for (const x of [Math.min(...xs), Math.max(...xs)]) {
    const k = (f.top(x + e) - f.top(x - e)) / (2 * e),
      l = Math.hypot(k, 1);
    out = trim(out, -k / l, 1 / l, (f.top(x) - k * x) / l - gap);
    if (out.length < 3) return out;
  }
  return out;
};
const sloped = (f: Face) => f.top((f.x0 + f.x1) / 2) > f.eave + 0.05;
const peak = (f: Face) =>
  Math.max(...Array.from({ length: 9 }, (_, i) => f.top(f.x0 + ((f.x1 - f.x0) * i) / 8)));
/** 被门窗盖住了没有 */
const hidden = (f: Face, x: number, y: number) =>
  !!f.holes?.some((h) => {
    const d = Math.abs(x - h.x);
    return (f.closed ? Math.min(d, f.x1 - f.x0 - d) : d) < halfAt(h, y) - 0.004;
  });
/** 一条横着的料（木板、圆木）在 y0 到 y1 这么高，被门窗断成几截。断口藏在门窗的框底下 */
const runs = (f: Face, a: number, b: number, y0: number, y1: number): XY[] => {
  let out: XY[] = [[a, b]];
  for (const h of f.holes ?? []) {
    const half = Math.min(halfAt(h, y0), halfAt(h, y1), halfAt(h, (y0 + y1) / 2)) - 0.014;
    if (half < 0.02) continue;
    for (const x of f.closed ? [h.x, h.x - (f.x1 - f.x0), h.x + (f.x1 - f.x0)] : [h.x])
      out = out.flatMap(([p, q]): XY[] =>
        x + half <= p || x - half >= q
          ? [[p, q]]
          : [
              [p, x - half],
              [x + half, q],
            ],
      );
  }
  return out.filter(([p, q]) => q - p > 0.03);
};
/** 这么高的地方，斜顶下面还剩多宽 */
const reach = (f: Face, y: number): XY | undefined => {
  if (!sloped(f) || y <= f.eave) return [f.x0, f.x1];
  let a = f.x0,
    b = f.x1;
  while (a < b && f.top(a) < y) a += 0.006;
  while (b > a && f.top(b) < y) b -= 0.006;
  return b - a > 0.03 ? [a, b] : undefined;
};

/* ---------- 石头 ---------- */
function* stones(into: Solid, w: Wall, f: Face): Generator<void, void> {
  const slope = sloped(f),
    y1 = slope ? peak(f) : f.top(0),
    o = {
      wrap: f.wrap,
      x0: f.x0,
      x1: f.x1,
      y0: f.y0,
      y1,
      size: w.size,
      colours: w.stone,
      seed: f.seed,
      detail: f.detail,
      closed: f.closed,
      curl: f.curl,
      joint: w.joint,
      clip:
        slope || f.clip ? (p: XY[]) => (f.clip ? f.clip(slope ? under(f, p) : p) : under(f, p)) : undefined,
      skip: (x: number, y: number) => y > f.top(x) - 0.004 || hidden(f, x, y) || !!f.skip?.(x, y),
      open: f.open,
    };
  if (w.kind === "rubble") yield* rubbling(into, o);
  else yield* coursing(into, o);
}

/* ---------- 砖 ---------- */
function* bricks(into: Solid, w: Wall, f: Face): Generator<void, void> {
  const r = dice(f.seed * 13 + 5),
    rows = Math.max(1, Math.round((f.eave - f.y0) / w.size)),
    h = (f.eave - f.y0) / rows,
    long = w.size * 2.15,
    gap = Math.min(0.0042 * w.joint, w.size * 0.16),
    top = sloped(f) ? peak(f) : f.eave,
    out = 0.017,
    /* 墙角那块砖露出来的一头多宽 */
    head = w.size * 0.98,
    base = ink(w.colour),
    pale = ink(CREAM),
    warm = ink("#d8805a"),
    cool = ink("#8d6f7c"),
    far = f.detail > 0;
  for (let j = 0; f.y0 + j * h < top - h * 0.3; j++) {
    if (j % 2) yield;
    const y = f.y0 + j * h,
      odd = j % 2 === 1,
      over = f.corner !== undefined && (j + f.corner) % 2 === 0,
      edge = f.corner === undefined ? 0 : over ? out : -head - gap,
      a = f.x0 - edge,
      b = f.x1 + edge,
      n = Math.max(1, Math.round((b - a) / long)),
      /* 上下错半块。墙角咬着的，长短自己就错开了 */
      shift = f.closed ? (odd ? 0.5 : 0) : f.corner === undefined && odd ? 0.5 : 0,
      /* 一圈的，单数排整个错开半块，绕回来正好接上；平墙错开以后，两头各补半块 */
      cut = Array.from({ length: n + (shift && !f.closed ? 2 : 1) }, (_, i) => {
        const at = f.closed ? i + shift : Math.min(n, Math.max(0, i - shift));
        return a + ((b - a) * at) / n;
      }).map((x, i, all) => (i && i < all.length - 1 ? x + (r() - 0.5) * long * 0.05 : x));
    for (let i = 0; i + 1 < cut.length; i++) {
      const luck = r(),
        more = r(),
        lean = (r() - 0.5) * 0.0024,
        x0 = cut[i] + gap,
        x1 = cut[i + 1] - gap,
        m = (x0 + x1) / 2;
      if (x1 - x0 < 0.012) continue;
      let p = box(x0, x1, y + gap, y + h - gap).map(([x, q], k): XY => [
        x,
        q + (k === 1 || k === 2 ? lean : -lean),
      ]);
      if (hidden(f, x0, y + h / 2) && hidden(f, x1, y + h / 2) && hidden(f, m, y) && hidden(f, m, y + h))
        continue;
      if (f.skip && p.every(([a, b]) => f.skip!(a, b))) continue;
      if (f.clip) p = f.clip(p);
      if (p.length > 2 && y + h > f.eave + 0.001 && sloped(f)) p = under(f, p);
      if (p.length < 3) continue;
      const corner = over && (i === 0 || i === cut.length - 2),
        /* 多数差一点点；旧了以后，有的烧得深，有的发白 */
        face = blend(
          base,
          luck < 0.5 ? warm : cool,
          (0.05 + 0.2 * w.aged) * Math.abs(luck - 0.5) * 2,
        ).multiplyScalar(0.965 + more * 0.075);
      if (more < 0.08 + 0.26 * w.aged) face.lerp(pale, 0.16 + 0.2 * w.aged);
      else if (more > 0.93 - 0.16 * w.aged) face.multiplyScalar(0.9 - 0.06 * w.aged);
      const thick = out + 0.005 + (luck - 0.5) * 0.004;
      if (corner && p.length === 4 && cut.length > 2) {
        const right = i > 0;
        turned(into, f, {
          inner: right ? x0 : x1,
          outer: right ? f.x1 : f.x0,
          way: right ? 1 : -1,
          y0: y + gap,
          y1: y + h - gap,
          top: thick - 0.005,
          deep: head,
          bevel: far ? 0.005 : 0.0072,
          face,
          edge: blend(face, pale, 0.15),
          seed: j * 31 + i * 7 + f.seed,
        });
        continue;
      }
      /* 圆墙上：整块的砖上下边各加几个点；切过角的就整圈加 */
      const arc = f.curl && p.length === 4 ? Math.ceil((x1 - x0) / f.curl) : 0;
      if (arc > 1) p = bowed(p, arc);
      else if (f.curl) p = supple(p, f.curl);
      slab(into, f.wrap, {
        stuff: "tile",
        face,
        edge: blend(face, pale, 0.15),
        side: face.clone().multiplyScalar(0.84),
        rim: p,
        from: corner ? -head : -0.005,
        thick: thick + (corner ? head - 0.005 : 0),
        bevel: far ? 0.005 : 0.0072,
        flat: !f.curl || p.length === 4 || arc > 1,
        strip: arc > 1 ? arc : undefined,
        soft: 0.16,
        thin: !corner,
        seed: j * 31 + i * 7 + f.seed,
        open: f.open,
      });
    }
  }
}
/**
 * 墙角上的一块砖：正面和拐过去的那一头一样的颜色，一样磨一点圆，竖着的那道棱两面共用。
 * inner 是正面里头那一边，outer 是墙角，way 是墙角在哪边；拐过去 deep 那么长
 */
const turned = (
  into: Solid,
  f: Face,
  o: {
    inner: number;
    outer: number;
    way: 1 | -1;
    y0: number;
    y1: number;
    top: number;
    deep: number;
    bevel: number;
    face: T.Color;
    edge: T.Color;
    seed: number;
  },
) => {
  const { way, bevel: b, top } = o,
    out = o.outer + way * (top + (f.swell?.((o.y0 + o.y1) / 2) ?? 0));
  into.cut();
  /** x 沿着墙，z 离墙面多远；朝向是墙的横、竖、外各占多少 */
  const put = (x: number, y: number, z: number, n: [number, number, number], rimmed = 0) => {
      const g = f.wrap(o.outer, y),
        N = vec(0, 0, 0)
          .addScaledVector(g.X, n[0] * way)
          .addScaledVector(g.Y, n[1])
          .addScaledVector(g.N, n[2])
          .normalize(),
        q = g.o.addScaledVector(g.X, x - o.outer).addScaledVector(g.N, z);
      return into.put(
        {
          p: [q.x, q.y, q.z],
          n: [N.x, N.y, N.z],
          ink: rimmed ? o.edge : o.face,
          skin: [x - z, y],
          open: f.open(o.outer, y),
          edge: rimmed,
        },
        "tile",
        o.seed % 991,
      );
    },
    quad = (l: number[]) => (way > 0 ? into.quad(l[0], l[1], l[2], l[3]) : into.quad(l[1], l[0], l[3], l[2])),
    tri = (l: number[]) => (way > 0 ? into.tri(l[0], l[1], l[2]) : into.tri(l[1], l[0], l[2])),
    { y0, y1 } = o,
    a = o.inner + way * b,
    c = out - way * b,
    far = -o.deep,
    s = 0.12;
  quad([
    put(a, y0 + b, top, [-s, -s, 1]),
    put(c, y0 + b, top, [s, -s, 1]),
    put(c, y1 - b, top, [s, s, 1]),
    put(a, y1 - b, top, [-s, s, 1]),
  ]);
  quad([
    put(out, y0 + b, top - b, [1, -s, s]),
    put(out, y0 + b, far, [1, -s, -s]),
    put(out, y1 - b, far, [1, s, -s]),
    put(out, y1 - b, top - b, [1, s, s]),
  ]);
  /* 磨圆的几道棱：正面里头、墙角、上下 */
  quad([
    put(o.inner, y0, top - b, [-1, 0, 0.45], 1),
    put(a, y0 + b, top, [-0.5, 0, 0.85], 1),
    put(a, y1 - b, top, [-0.5, 0, 0.85], 1),
    put(o.inner, y1, top - b, [-1, 0, 0.45], 1),
  ]);
  quad([
    put(c, y0 + b, top, [0.5, 0, 0.85], 1),
    put(out, y0 + b, top - b, [0.85, 0, 0.5], 1),
    put(out, y1 - b, top - b, [0.85, 0, 0.5], 1),
    put(c, y1 - b, top, [0.5, 0, 0.85], 1),
  ]);
  for (const [y, q, up] of [
    [y0, y0 + b, -1],
    [y1, y1 - b, 1],
  ]) {
    const front = [
        put(o.inner, y, top - b, [0, up, 0.45], 1),
        put(c, y, top - b, [0.2, up, 0.45], 1),
        put(c, q, top, [0, up * 0.5, 0.85], 1),
        put(a, q, top, [0, up * 0.5, 0.85], 1),
      ],
      end = [
        front[1],
        put(c, y, far, [0.45, up, 0], 1),
        put(out, q, far, [0.85, up * 0.5, 0], 1),
        put(out, q, top - b, [0.85, up * 0.5, 0], 1),
      ];
    if (up < 0) {
      quad(front);
      quad(end);
      tri([front[2], front[1], end[3]]);
    } else {
      quad([...front].reverse());
      quad([...end].reverse());
      tri([front[1], front[2], end[3]]);
    }
  }
};
/** 四个角的长方块，上下边各分 n 段 */
const bowed = ([a, b, c, d]: XY[], n: number): XY[] => {
  const mix = (p: XY, q: XY, t: number): XY => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t],
    row = (p: XY, q: XY) => Array.from({ length: n + 1 }, (_, i) => mix(p, q, i / n));
  return [...row(a, b), ...row(c, d)];
};
const supple = (p: XY[], most: number): XY[] =>
  p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length],
      n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / most));
    return Array.from({ length: n }, (_, k): XY => [
      a[0] + ((b[0] - a[0]) * k) / n,
      a[1] + ((b[1] - a[1]) * k) / n,
    ]);
  });

/* ---------- 横木板 ---------- */
/** 一条压着一条：下沿翘在外面，上沿压在上一条底下，每条底下一道影子 */
function* laps(into: Solid, w: Wall, f: Face): Generator<void, void> {
  const r = dice(f.seed * 17 + 3),
    c = painted(w.colour),
    raw = ink("#c69c74"),
    rows = Math.max(1, Math.round((f.eave - f.y0) / w.size)),
    h = (f.eave - f.y0) / rows,
    top = sloped(f) ? peak(f) : f.eave,
    near = f.detail === 0,
    b0 = near ? 0.0055 : 0.004,
    put = (x: number, y: number, out: number, n: XY, col: T.Color, edge: number, seed: number, open = 1) => {
      const q = f.wrap(x, y),
        p = q.o.addScaledVector(q.N, out),
        N = q.N.clone().multiplyScalar(n[0]).addScaledVector(q.Y, n[1]).normalize();
      return into.put(
        { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: col, skin: [y, x], edge, open: open * f.open(x, y) },
        "plaster",
        seed,
      );
    };
  for (let j = 0; f.y0 + j * h < top - 0.02; j++) {
    if (j % 3 === 2) yield;
    const y0 = f.y0 + j * h,
      gable = y0 + h > f.eave + 0.001 && sloped(f),
      y1 = y0 + h + (gable ? 0.006 : Math.min(0.006, f.eave - y0 - h + 0.012)),
      wide = reach(f, y0 + 0.004),
      /* 山尖上的板两头是斜的：上沿比下沿短，折点那里要有点 */
      upper = gable ? (reach(f, y1) ?? [0, 0]) : undefined;
    if (!wide) break;
    for (const [a, b] of runs(f, wide[0], wide[1], y0, y1)) {
      /* 长的一面墙，中间随便在哪接一次 */
      const whole = b - a,
        joints = whole > 0.62 ? [a, a + whole * (0.28 + ((j * 0.37 + r() * 0.2) % 1) * 0.44), b] : [a, b];
      for (let i = 0; i + 1 < joints.length; i++) {
        const x0 = joints[i] + (i ? 0.0016 : 0),
          x1 = joints[i + 1] - (i + 2 < joints.length ? 0.0016 : 0),
          luck = r(),
          p = wooden(c, luck, 0.3),
          bare = r() < w.aged * 0.4 ? 0.3 + 0.35 * r() : w.aged * 0.1,
          face = blend(p.face, raw, bare),
          low = blend(p.side, raw, bare * 0.5),
          lip = blend(p.edge, face, 0.35),
          /* 压在上一条底下的那一溜是暗的 */
          tucked = blend(face, low, 0.42),
          n = Math.max(1, Math.ceil((x1 - x0) / (f.curl ?? (near ? 0.3 : 9)))),
          out = 0.02 + luck * 0.004,
          seed = (f.seed * 40 + j * 9 + i) % 991,
          wave = (x: number) => (near ? 0.0022 * Math.sin(x * 9 + luck * 20) : 0),
          xs = Array.from({ length: n + 1 }, (_, k) => x0 + ((x1 - x0) * k) / n);
        for (const x of upper ?? []) if (x > x0 + 0.004 && x < x1 - 0.004) xs.push(x);
        xs.sort((p, q) => p - q);
        into.cut();
        const cols = xs.map((x) => {
          const t = gable ? Math.min(y1, f.top(x)) : y1,
            yb = Math.min(t, y0 + wave(x)),
            y2 = Math.min(t, yb + b0),
            y3 = Math.min(t, y1 - h * 0.24),
            slant = (y: number) => 0.004 + (out - 0.004) * Math.max(0, Math.min(1, (y1 - y) / (y1 - y0)));
          return [
            put(x, yb, -0.002, [0.1, -1], low, 0, seed, 0.8),
            put(x, yb, out - b0, [0.1, -1], low, 0, seed, 0.8),
            put(x, yb, out - b0, [0.75, -0.6], lip, 1, seed),
            put(x, y2, out, [0.95, -0.2], lip, 1, seed),
            put(x, y2, out, [1, 0.03], face, 0, seed),
            put(x, Math.max(y2, y3), slant(Math.max(y2, y3)), [1, 0.1], face, 0, seed),
            put(x, t, slant(t), [1, 0.12], tucked, 0, seed, 0.72),
          ];
        });
        for (let k = 0; k + 1 < cols.length; k++)
          for (const q of [0, 2, 4, 5]) {
            const u = cols[k],
              v = cols[k + 1];
            into.quad(u[q], v[q], v[q + 1], u[q + 1]);
          }
      }
    }
  }
  /* 山尖两边各压一条斜板，盖住参差的板头 */
  if (sloped(f))
    for (const s of [-1, 1]) {
      const x = s > 0 ? f.x1 : f.x0,
        m = (f.x0 + f.x1) / 2,
        at = (t: number): XY => {
          const q = x + (m - x) * t;
          return [q, f.top(q) - 0.036];
        };
      into.cut();
      timber(
        into,
        (f.detail ? [0, 1] : [0, 0.35, 0.7, 1]).map((t) => {
          const [a, b] = at(t),
            q = f.wrap(a, b);
          return q.o.addScaledVector(q.N, 0.01);
        }),
        { wide: 0.044, tall: 0.07, colours: trimInk(w.colour), seed: f.seed + s + 5, open: () => 0.86 },
      );
    }
}

/* ---------- 圆木 ---------- */
/** 木刻楞：一根压一根，墙角交叉着伸出头，断面上看得见年轮 */
function* logs(into: Solid, w: Wall, f: Face): Generator<void, void> {
  const r = dice(f.seed * 19 + 7),
    c = woodOf(w),
    rows = Math.max(1, Math.round((f.eave - f.y0) / w.size)),
    h = (f.eave - f.y0) / rows,
    top = sloped(f) ? peak(f) : f.eave,
    base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    cutFace = blend(light, ink("#ffe6bd"), 0.45),
    ring = blend(base, light, 0.35),
    side = f.detail ? 4 : 5,
    /* 两面墙错开半根，才咬得住 */
    lift = f.corner ? 0.5 : 0,
    stick = h * 0.62;
  for (let j = lift ? -1 : 0; ; j++) {
    const y = f.y0 + (j + 0.5 + lift) * h;
    if (y > top - h * 0.16 || (!sloped(f) && y > f.eave + h * 0.1)) break;
    if (j % 3 === 2) yield;
    const gable = y > f.eave - h * 0.2 && sloped(f),
      wide = gable ? reach(f, y + h * 0.3) : ([f.x0, f.x1] as XY);
    if (!wide) break;
    if (y < f.y0) continue;
    for (const [a, b] of runs(f, wide[0], wide[1], y - h * 0.4, y + h * 0.4)) {
      const outA = f.corner !== undefined && !gable && a === f.x0 ? stick : 0,
        outB = f.corner !== undefined && !gable && b === f.x1 ? stick : 0,
        x0 = a - outA,
        x1 = b + outB,
        luck = r(),
        tone = 0.93 + luck * 0.13,
        fat = (h / 2) * (1.05 + (r() - 0.5) * 0.1),
        n = Math.max(1, Math.ceil((x1 - x0) / (f.curl ?? (f.detail ? 0.9 : 0.55)))),
        seed = (f.seed * 23 + j * 11 + Math.round(a * 50)) % 991,
        bow = (x: number) => 0.004 * Math.sin(x * 7 + luck * 30),
        /* 伸出墙角的那一头是整根，墙上的只有外面半根 */
        spin = Math.PI * 0.62;
      into.one(undefined, () => {
        const skin = Array.from({ length: n + 1 }, (_, i) => {
          const x = x0 + ((x1 - x0) * i) / n,
            q = f.wrap(x, y + bow(x)),
            k = fat * (1 + 0.035 * Math.sin(x * 11 + luck * 9));
          return Array.from({ length: side + 1 }, (_, s) => {
            const t = -spin + (2 * spin * s) / side,
              out = Math.cos(t) * k - h * 0.14,
              up = Math.sin(t) * k,
              N = q.N.clone().multiplyScalar(Math.cos(t)).addScaledVector(q.Y, Math.sin(t)).normalize(),
              p = q.o.clone().addScaledVector(q.N, out).addScaledVector(q.Y, up);
            return into.put(
              {
                p: [p.x, p.y, p.z],
                n: [N.x, N.y, N.z],
                ink: blend(
                  blend(base, light, 0.25 + 0.5 * smooth(-0.1, 0.8, Math.sin(t)) + luck * 0.15),
                  shade,
                  0.4 * smooth(0.55, 1, Math.abs(t) / spin),
                ).multiplyScalar(tone),
                skin: [t * k, x],
                open: f.open(x, y) * (1 - 0.42 * smooth(0.62, 1, Math.abs(t) / spin)),
              },
              "wood",
              seed,
            );
          });
        });
        for (let i = 0; i < n; i++)
          for (let s = 0; s < side; s++)
            into.quad(skin[i][s], skin[i + 1][s], skin[i + 1][s + 1], skin[i][s + 1]);
        /* 只有伸出墙角的看得见断面，断在门窗边上的藏在框底下 */
        if (outA) end(x0, y + bow(x0), -1, fat, seed);
        if (outB) end(x1, y + bow(x1), 1, fat, seed);
      });
    }
  }
  /** 伸出墙角那一头的断面：一圈树皮边，里头浅浅的木头，正中一块心材 */
  function end(x: number, y: number, way: 1 | -1, fat: number, seed: number) {
    const q = f.wrap(x, y),
      N = q.X.clone().multiplyScalar(way),
      m = f.detail ? 7 : 10,
      dir = (t: number) => q.N.clone().multiplyScalar(Math.cos(t)).addScaledVector(q.Y, Math.sin(t)),
      at = (k: number, t: number, out = 0) =>
        q.o
          .clone()
          .addScaledVector(q.N, -h * 0.14)
          .addScaledVector(dir(t), fat * k)
          .addScaledVector(N, out),
      put = (p: T.Vector3, n: T.Vector3, col: T.Color, u: number, v: number, edge = 0) =>
        into.put(
          { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: col, skin: [u, v], edge, open: 0.94 },
          "wood",
          seed,
        ),
      loop = (k: number, out: number, col: T.Color, edge = 0) =>
        Array.from({ length: m + 1 }, (_, i) => {
          const t = (Math.PI * 2 * i) / m;
          return put(
            at(k, t, out),
            edge ? N.clone().addScaledVector(dir(t), 0.7).normalize() : N,
            col,
            i * 0.02,
            k,
            edge,
          );
        }),
      sew = (p: number[], o: number[]) => {
        for (let i = 0; i < m; i++)
          if (way > 0) into.quad(p[i + 1], p[i], o[i], o[i + 1]);
          else into.quad(p[i], p[i + 1], o[i + 1], o[i]);
      },
      bark = blend(base, light, 0.4);
    /* 背着人的半圈也要有 */
    const back = Array.from({ length: 4 }, (_, i) => {
      const t = Math.PI * (0.62 + (0.76 * i) / 3);
      return [0, -stick * 1.3].map((o) => put(at(1, t, o), dir(t), blend(base, shade, 0.5), t * fat, o));
    });
    for (let i = 0; i < 3; i++)
      if (way > 0) into.quad(back[i][1], back[i][0], back[i + 1][0], back[i + 1][1]);
      else into.quad(back[i][0], back[i][1], back[i + 1][1], back[i + 1][0]);
    sew(loop(1, 0, bark, 1), loop(0.85, fat * 0.12, bark, 1));
    const inner = f.detail ? 0 : 0.42;
    if (inner) sew(loop(0.85, fat * 0.12, cutFace), loop(inner, fat * 0.12, cutFace));
    const heart = loop(inner || 0.85, fat * 0.122, inner ? ring : cutFace),
      hub = put(at(0, 0, fat * 0.122), N, inner ? ring : cutFace, 0, 0);
    for (let i = 0; i < m; i++)
      if (way > 0) into.tri(hub, heart[i + 1], heart[i]);
      else into.tri(hub, heart[i], heart[i + 1]);
  }
}

/* ---------- 木架 ---------- */
/** 贴着墙的一根木料，墙是弯的它就弯 */
const stick = (
  into: Solid,
  f: Face,
  a: XY,
  b: XY,
  o: { wide: number; tall?: number; wood: WoodInk; seed: number },
) => {
  const run = Math.abs(b[0] - a[0]),
    /* 圆墙横着是弯的，上下也粗细不一 */
    n = f.curl
      ? Math.max(
          1,
          Math.ceil(run / (f.curl * (f.detail ? 2 : 1))),
          f.closed ? Math.ceil(Math.abs(b[1] - a[1]) / (f.detail ? 0.6 : 0.32)) : 1,
        )
      : 1;
  timber(
    into,
    Array.from({ length: n + 1 }, (_, i) => {
      const q = f.wrap(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
      return q.o.addScaledVector(q.N, 0.004);
    }),
    {
      wide: o.wide,
      tall: o.tall ?? 0.042,
      /* 竖着的料，up 给成朝外，宽窄才对得上 */
      up: f.wrap((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).N,
      bevel: f.detail === 2 ? 0 : undefined,
      colours: o.wood,
      seed: o.seed,
      open: (p) => 0.74 + 0.26 * smooth(0, 0.2, p.y),
    },
  );
};
/**
 * “木架疏密”拉到几，多一根少一根的都慢慢来，不是到了某一格忽然冒出来。1 是平常的样子，一根不多一根不少。
 *   往疏里拉：中间的柱子越来越细，直到没有；斜撑往墙角上收，最后只剩梁柱相交处短短一截
 *   往密里拉：斜撑对面又长出一根，交成叉；叉中间、窗台底下再添横档和短柱，从细到粗
 */
const spread = (dense: number) => {
  const sparse = Math.min(1, Math.max(0, (dense - 0.4) / 0.6)),
    more = Math.max(0, dense - 1);
  return {
    /** 中间的柱子、横档多粗 */ post: sparse,
    /** 斜撑从墙角伸出去几成 */ brace: 0.3 + 0.7 * sparse,
    /** 对面那根斜撑长到几成 */ cross: Math.min(1, more / 0.6),
    /** 先添的一批、后添的一批多粗 */ early: Math.min(1, more / 0.7),
    late: Math.min(1, Math.max(0, (more - 0.4) / 0.6)),
  };
};
/** 细过这么多就不立了，米 */
const SLIVER = 0.006;
/** 灰泥外面的木架：地梁、檐梁，门窗两边各一根柱，空着的格子里斜撑 */
function* frame(into: Solid, w: Wall, f: Face): Generator<void, void> {
  const { beam: k, wood } = w,
    much = spread(w.dense),
    far = f.detail === 2,
    y0 = f.y0 + k * 0.3,
    y1 = f.eave - (sloped(f) ? 0 : k * 0.35),
    seed = f.seed * 29,
    /* 角上另有立柱的，梁一直伸到柱子底下 */
    [a, b] = [f.x0, f.x1],
    inner = f.closed ? 0 : k * 0.55,
    bar = (p: XY, q: XY, wide: number, n: number) => {
      if (wide > SLIVER) stick(into, f, p, q, { wide, wood, seed: seed + n });
    };
  if (!far) for (const [p, q] of runs(f, a, b, f.y0, f.y0 + k * 0.6)) bar([p, y0], [q, y0], k * 0.86, 1);
  for (const [p, q] of f.closed ? cutUp(a, b, 4) : [[a, b] as XY])
    stick(into, f, [p, y1], [q, y1], { wide: k * 1.05, tall: 0.046, wood, seed: seed + 2 });
  /* 立柱：门窗两边各一根。旁边挨着墙角、门套，挤不下的就不立 */
  const low = (f.holes ?? []).filter((h) => h.y0 < f.eave - 0.06),
    clear = (x: number, from: Hole) =>
      (f.closed || (x > a + inner + k * 1.6 && x < b - inner - k * 1.6)) &&
      low.every((h) => h === from || Math.abs(x - h.x) > (h.wide ?? h.half) + k * 1.1),
    posts: number[] = [];
  for (const h of low)
    for (const s of [-1, 1]) {
      const x = h.x + s * ((h.wide ?? h.half) + k * 0.55);
      if (clear(x, h) && posts.every((p) => Math.abs(p - x) > k * 1.7)) posts.push(x);
    }
  posts.sort((p, q) => p - q);
  yield;
  const ends = f.closed
      ? [...posts, posts.length ? posts[0] + (b - a) : b]
      : [a + inner, ...posts, b - inner],
    mid = (a + b) / 2,
    /* 圆墙上没有墙角，柱子就是架子，只细一点，不拆光 */
    thin = f.closed ? 0.45 + 0.55 * much.post : much.post,
    up = (x: number, i: number, wide = 0.9) => bar([x, y0], [x, y1], k * wide * thin, 10 + i);
  if (!far || low.length < 2) posts.forEach((x, i) => up(x, i));
  if (far) return;
  if (f.closed && !posts.length) ends.unshift(a);
  for (let i = 0; i + 1 < ends.length; i++) {
    const [p, q] = [ends[i], ends[i + 1]],
      wide = q - p,
      whole = b - a,
      hole = low.find((h) => [h.x, h.x + whole].some((x) => x + h.half > p && x - h.half < q));
    /* 有门窗的格子空着。拉密了，窗台底下、窗顶上各添一道横档，窗台底下再立两根短柱 */
    if (hole) {
      const by = [...low].filter((h) => [h.x, h.x + whole].some((x) => x + h.half > p && x - h.half < q));
      if (by.some((h) => h.y0 < f.y0 + 0.04)) continue;
      const sill = Math.min(...by.map((h) => h.y0)) - k * 0.62,
        head = Math.max(...by.map((h) => h.y1)) + k * 0.62;
      if (sill > y0 + k * 1.1) {
        bar([p, sill], [q, sill], k * 0.72 * much.early, 200 + i * 9);
        const n = Math.max(2, Math.round(wide / 0.17));
        for (let s = 1; s < n; s++)
          bar([p + (wide * s) / n, y0], [p + (wide * s) / n, sill], k * 0.62 * much.late, 201 + i * 9 + s);
      }
      if (head < y1 - k * 1.1) bar([p, head], [q, head], k * 0.66 * much.late, 208 + i * 9);
      continue;
    }
    const n = Math.max(1, Math.round(wide / 0.4));
    for (let s = 1; s < n; s++) up(p + (wide * s) / n, 40 + i * 9 + s, 0.86);
    for (let s = 0; s < n; s++) {
      const c = p + (wide * s) / n + k * 0.42,
        d = p + (wide * (s + 1)) / n - k * 0.42;
      if (d - c < k * 1.3) continue;
      /* 斜撑的脚朝外，整面墙看着才站得稳；中间的格子只加一道横档 */
      const middle = n > 2 && s > 0 && s < n - 1,
        left = (c + d) / 2 < mid || (n === 2 && s === 0),
        /* 外边靠着墙角的，收短了还撑在柱子上；靠着中间柱子的，跟着柱子一起变细 */
        firm = f.closed || (left ? i === 0 && s === 0 : i + 2 === ends.length && s === n - 1),
        [low0, top0] = [y0 + k * 0.45, y1 - k * 0.55],
        [out, into1] = left ? [c, d] : [d, c],
        y = (y0 + y1) / 2,
        narrow = d - c < (top0 - low0) * 0.36,
        /* 又高又窄的格子：收短以后要斜得缓一点，不然像贴着柱子挂了一根棍 */
        drop = much.brace ** (1 + Math.min(1, Math.max(0, (top0 - low0) / (d - c) - 1.4) * 0.6));
      if (middle) bar([c, y], [d, y], k * 0.76 * thin, 70 + s);
      else
        bar(
          [out, top0 + (low0 - top0) * drop],
          [out + (into1 - out) * much.brace, top0],
          k * 0.78 * (firm ? 1 : thin),
          80 + i * 5 + s,
        );
      if (!w.dense || w.dense <= 1) continue;
      if (middle) {
        /* 中间的格子：横档上下各一根短柱 */
        const m = (c + d) / 2;
        bar([m, y0], [m, y], k * 0.66 * much.early, 300 + i * 40 + s);
        bar([m, y], [m, y1], k * 0.66 * much.late, 310 + i * 40 + s);
      } else if (narrow) {
        for (const t of [0.34, 0.67])
          bar(
            [c, y0 + (y1 - y0) * t],
            [d, y0 + (y1 - y0) * t],
            k * 0.62 * (t < 0.5 ? much.early : much.late),
            320 + i * 40 + s + (t < 0.5 ? 0 : 9),
          );
      } else {
        /* 对面那根从里头的上角往下长，长满了正好交成叉 */
        const { cross } = much;
        if (cross > 0.12)
          bar(
            [into1, top0 + (low0 - top0) * cross],
            [into1 + (out - into1) * cross, top0],
            k * 0.7 * Math.min(1, cross * 3),
            340 + i * 40 + s,
          );
        bar([c, y], [d, y], k * 0.6 * much.late, 360 + i * 40 + s);
      }
    }
  }
  if (peak(f) > f.eave + 0.24) yield* gableFrame(into, w, f, seed);
}
const cutUp = (a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i): XY => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);
/** 山尖上的木架：一道横梁、一根中柱，两边斜撑；有小窗的，中柱换成窗两边的短柱 */
function* gableFrame(into: Solid, w: Wall, f: Face, seed: number): Generator<void, void> {
  const { beam: k, wood } = w,
    much = spread(w.dense),
    H = f.eave,
    top = peak(f),
    mid = (f.x0 + f.x1) / 2,
    half = (f.x1 - f.x0) / 2,
    hole = f.holes?.find((h) => h.y0 > H - 0.02 && Math.abs(h.x - mid) < 0.1),
    y = hole ? hole.y1 + k * 0.8 : H + (top - H) * 0.48,
    wide = reach(f, y + k * 0.4);
  yield;
  if (wide && wide[1] - wide[0] > k * 2)
    stick(into, f, [wide[0] + 0.012, y], [wide[1] - 0.012, y], { wide: k * 0.86, wood, seed: seed + 91 });
  if (hole)
    for (const s of [-1, 1]) {
      const x = hole.x + s * (hole.half + k * 0.5);
      stick(into, f, [x, H], [x, y], {
        wide: k * 0.76 * (0.35 + 0.65 * much.post),
        wood,
        seed: seed + 93 + s,
      });
    }
  else {
    stick(into, f, [mid, H], [mid, top - 0.03], { wide: k * 0.92, wood, seed: seed + 95 });
    /* 拉疏了，斜撑往中柱脚下收成短短一截 */
    if (half > 0.34)
      for (const s of [-1, 1])
        stick(
          into,
          f,
          [mid + s * (k * 0.75 + (half - 0.16 - k * 0.75) * much.brace), H + 0.03],
          [mid + s * k * 0.75, H + 0.03 + (y - k * 0.3 - H - 0.03) * much.brace],
          { wide: k * 0.72, wood, seed: seed + 97 + s },
        );
  }
  /* 拉密了，两边再立短柱：先近的，后远的，顶着斜顶或者横梁 */
  const near = hole ? Math.abs(hole.x - mid) + hole.half + k * 1.3 : k * 0.9;
  for (const [t, much1] of [
    [0.36, much.early],
    [0.72, much.late],
  ])
    for (const s of [-1, 1]) {
      const x = mid + s * (near + (half - near) * t),
        roof = f.top(x) - k * 0.5,
        high = t < 0.5 ? Math.min(y, roof) : roof;
      if (k * 0.62 * much1 > SLIVER && high > H + k * 1.6)
        stick(into, f, [x, H], [x, high], { wide: k * 0.62 * much1, wood, seed: seed + 110 + t * 20 + s });
    }
}

/* ---------- 合起来 ---------- */
/** 给一面摊平的墙砌上皮。角上的柱子、墙角石另外由 corners 立 */
export function* face(into: Solid, w: Wall, f: Face): Generator<void, void> {
  if (f.detail === 2) {
    if (w.kind === "timber") yield* frame(into, w, f);
    return;
  }
  switch (w.kind) {
    case "rubble":
    case "block":
      return yield* stones(into, w, f);
    case "brick":
      return yield* bricks(into, w, f);
    case "lap":
      return yield* laps(into, w, f);
    case "log":
      return yield* logs(into, w, f);
    case "board": {
      /* 只有落地的门才把它断开，门头上面接着往上钉；窗户直接盖在上面 */
      const doors = f.holes?.filter((h) => h.y0 < f.y0 + 0.02) ?? [],
        lay = (x0: number, x1: number, y0: number, seed: number) =>
          boards(into, f.wrap, {
            x0,
            x1,
            y0,
            top: (x) => f.top(x),
            wide: w.size,
            colours: woodOf(w),
            seed,
            detail: f.detail,
            aged: w.aged,
            bend: f.closed ? 0.22 : undefined,
            open: f.open,
          });
      let x = f.x0;
      for (const [k, h] of [...doors].sort((a, b) => a.x - b.x).entries()) {
        const half = h.half - 0.03;
        lay(x, h.x - half, f.y0, f.seed + k * 2);
        lay(h.x - half, h.x + half, h.y1 - (h.round ? h.half * 0.85 : 0.04), f.seed + k * 2 + 1);
        x = h.x + half;
      }
      return lay(x, f.x1, f.y0, f.seed + doors.length * 2);
    }
    case "timber":
      yield* frame(into, w, f);
  }
  if (w.aged > 0.02) yield* peel(into, w, f);
}
export type Boxy = {
  w: number;
  d: number;
  /** 从多高砌起。0 是落地的 */ y0: number;
  /** 墙顶多高，按房子自己的位置问 */ top(x: number, z: number): number;
  eave: number;
  /** 四面的门窗：前、右、后、左，都从外面看，左右按墙面坐标 */ holes?: Hole[][];
  seed: number;
  detail: Detail;
  open(y: number, eave: number): number;
  /** 墙中间鼓出来多少 */ bulge?(y: number): number;
  /** 墙角的柱子多粗，从多高立起 */ post?: number;
  foot?: number;
  /** 哪几面不砌 */ bare?: number[];
  /** 木架是房子自己立的，这里只管灰泥旧了往下掉 */ worn?: boolean;
};
/** 墙多的房子，石头和砖码大一号（圆木粗一点点）：看着一样，面数省下三四成 */
export const coarser = (w: Wall, k: number): Wall =>
  w.kind === "rubble" || w.kind === "block" || w.kind === "brick"
    ? { ...w, size: w.size * k }
    : w.kind === "log"
      ? { ...w, size: w.size * Math.sqrt(k) }
      : w;
/** 方房子的四面墙和四个墙角 */
export function* boxed(into: Solid, skin: Wall, o: Boxy): Generator<void, void> {
  const { detail } = o,
    /* 墙很大的时候石头、砖也大一点：几百块碎石又花又费 */
    area = (o.w + o.d) * 2 * (o.eave - Math.max(0, o.y0)),
    w =
      area > 4.3 && (skin.kind === "rubble" || skin.kind === "brick")
        ? { ...skin, size: skin.size * (area / 4.3) ** 0.85 }
        : skin,
    quoin = w.kind === "block",
    out = liftOf(w);
  for (const [k, { long, wrap: plain }] of SIDES(o.w, o.d).entries()) {
    if (o.bare?.includes(k)) continue;
    const wrap: Wrap = o.bulge
        ? (x, y) => {
            const q = plain(x, y);
            q.o.addScaledVector(q.N, o.bulge!(y));
            return q;
          }
        : plain,
      top = (x: number) => {
        const p = plain(x, 0).o;
        return o.top(p.x, p.z);
      },
      /* 石头、木板停在墙角石和柱子底下，砖和圆木一直砌到头 */
      edge =
        long / 2 -
        (quoin
          ? w.size * 0.42
          : w.kind === "rubble"
            ? -0.012
            : w.kind === "brick" || w.kind === "log"
              ? 0
              : 0.012);
    yield* (o.worn ? peel : face)(into, w, {
      wrap,
      x0: -edge,
      x1: edge,
      y0: o.y0,
      top,
      eave: Math.min(o.eave, top(-long / 2 + 0.01), top(long / 2 - 0.01)),
      holes: o.holes?.[k],
      seed: o.seed * 6 + k * 3 + 9,
      detail,
      open: (x, y) => o.open(y, top(x)),
      corner: (k % 2) as 0 | 1,
      swell: o.bulge,
      ends:
        w.kind === "plaster"
          ? ([(k + 3) % 4, k].map((q) => o.seed * 53 + q * 17 + 5) as [number, number])
          : undefined,
    });
    yield;
  }
  if (o.worn) return;
  if (w.kind === "brick" && detail < 2) {
    /* 墙角的砖缝后面立一根灰，缝里不透光 */
    const { ink: grey } = backing(w, o.eave, detail),
      at = out - 0.014;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const y1 = o.top(sx * (o.w / 2), sz * (o.d / 2)) - 0.01,
          ys = [o.y0, (o.y0 + y1) / 2, y1];
        into.cut();
        loft(
          into,
          ys.map((y) => {
            const e = at + (o.bulge?.(y) ?? 0) - 0.03;
            return corral(0.06, 0.06, 0.004, y, 1).map((p) =>
              p.add(vec(sx * (o.w / 2 + e), 0, sz * (o.d / 2 + e))),
            );
          }),
          { stuff: "tile", ink: grey, lid: false, open: (p) => 0.9 * o.open(p.y, y1) },
        );
      }
  }
  if (w.kind === "rubble" || w.kind === "brick" || w.kind === "log" || w.kind === "plaster") return;
  const t = o.post ?? 0.086,
    low = o.foot ?? o.y0;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const y1 = o.top(sx * (o.w / 2), sz * (o.d / 2));
      if (quoin) {
        if (detail === 2) continue;
        const rows = Math.max(1, Math.round((y1 - o.y0) / w.size)),
          h = (y1 - o.y0) / rows;
        for (let i = 0; i < rows; i++) {
          const turn = (i + (sx * sz > 0 ? 0 : 1)) % 2,
            a = w.size * (turn ? 1.12 : 0.74),
            b = w.size * (turn ? 0.74 : 1.12),
            y = o.y0 + h * (i + 0.5);
          block(
            into,
            place([sx * (o.w / 2 + out - 0.003 - a / 2), y, sz * (o.d / 2 + out - 0.003 - b / 2)]),
            [a, h - 0.006 * w.joint, b],
            w.stone,
            o.seed * 31 + i + sx * 3 + sz * 7 + 60,
            { detail: 1, bevel: 0.0085, open: () => o.open(y, y1) },
          );
        }
        yield;
        continue;
      }
      /* 柱子要比木板、木条都凸出一点，才盖得住它们的头 */
      const edge = Math.max(t * 0.3, out + (o.bulge?.((o.y0 + o.eave) / 2) ?? 0) + 0.007) - t / 2,
        x = sx * (o.w / 2 + edge),
        z = sz * (o.d / 2 + edge);
      timber(into, [vec(x, low, z), vec(x, (low + y1) / 2, z), vec(x, y1 + 0.01, z)], {
        wide: t,
        tall: t,
        /* 横板一条条顶着柱子，柱子的棱要利落，不然板头露成一排牙齿 */
        bevel: detail === 2 ? 0 : w.kind === "lap" ? 0.008 : t * 0.2,
        colours: w.kind === "lap" ? trimInk(w.colour) : w.wood,
        seed: o.seed * 3 + sx + sz * 2 + 9,
        open: (p) => o.open(p.y, y1),
      });
    }
}

/* ---------- 旋钮 ---------- */
export const WALLS: Record<WallKind, string> = {
  plaster: "灰泥",
  timber: "木架",
  rubble: "毛石",
  block: "方石",
  brick: "砖",
  board: "竖木板",
  lap: "横木板",
  log: "圆木",
};
export const ALL_WALLS = Object.keys(WALLS) as WallKind[];
/** 弯得急的墙：圆木弯不过去 */
export const ROUND_WALLS = ALL_WALLS.filter((k) => k !== "log");
type Range = { name: string; min: number; max: number; at: number };
/** 每种料一块多大：哪几种用它、旋钮的范围 */
const SIZES: Record<string, Range & { is: WallKind[] }> = {
  rock: { is: ["rubble", "block"], name: "石块大小", min: 0.11, max: 0.34, at: 0.185 },
  course: { is: ["brick"], name: "砖块大小", min: 0.055, max: 0.14, at: 0.094 },
  board: { is: ["board"], name: "竖板宽度", min: 0.07, max: 0.3, at: 0.13 },
  plank: { is: ["lap"], name: "横板宽度", min: 0.06, max: 0.17, at: 0.1 },
  log: { is: ["log"], name: "圆木粗细", min: 0.07, max: 0.2, at: 0.118 },
  frame: { is: ["timber"], name: "木架粗细", min: 0.03, max: 0.1, at: 0.056 },
};
/** 每种料自己的颜色。换了料，墙就是那种料的颜色，不会把砖刷成米白 */
export type Tint = "plaster" | "stone" | "brick" | "board" | "paint" | "log";
const TINTS: Record<Tint, { is: WallKind[]; key: string; name: string; at: string }> = {
  plaster: { is: ["plaster", "timber"], key: "plaster", name: "灰泥颜色", at: "#ffe6c9" },
  stone: { is: ["rubble", "block"], key: "stone", name: "石头", at: "#bca99c" },
  brick: { is: ["brick"], key: "brick", name: "砖的颜色", at: "#cf957f" },
  board: { is: ["board"], key: "boards", name: "竖板颜色", at: "#b98465" },
  paint: { is: ["lap"], key: "paint", name: "横板的漆", at: "#f5eee1" },
  log: { is: ["log"], key: "logs", name: "圆木颜色", at: "#b98a63" },
};
export type WallSpec = {
  /** 本来的样子。也可以是房子自己的选项：mix 跟着种子换，灯塔有条纹 */ at: string;
  also?: [string, string][];
  /** also 里的几样，里头用得着哪几种料：它们的数也要露出来 */ mixed?: Record<string, WallKind[]>;
  kinds?: WallKind[];
  /** 这座房子本来就有、叫法不一样的颜色键。写了的，旋钮由房子自己放 */ tint?: Partial<Record<Tint, string>>;
  /** 颜色的默认值跟别人不一样 */ dye?: Partial<Record<Tint, string>>;
  /** 大小的默认值和范围跟别人不一样 */ size?: Partial<Record<string, Partial<Range>>>;
  /** 木架、墙角柱子用哪个颜色键，石墙脚用哪个 */ wood?: string;
  name?: string;
  /** “混着”的，这个种子是哪一种料，见 Knob.meant */ meant?(seed: number): string;
};
/** 石墙脚：石头墙自己就落到地上，用不着它，收起来 */
export const plinthKnob = (max: number, at: number): Knob => ({
  ...metres("plinth", "石墙脚多高", 0, max, at, 0.01),
  needs: { key: "skin", is: ["mix", "paint", ...ALL_WALLS.filter((k) => k !== "rubble" && k !== "block")] },
});
/** 石墙脚实际砌多高：most 是再高就要埋到窗了，max 是滑块的头 */
export const footing = (v: Values, most: number, max: number) => eased(num(v, "plinth"), most, max);
/** 灰泥的颜色：只有抹灰的墙用得着 */
export const PLASTERY = { key: "skin", is: ["mix", "plaster", "timber"] };
/** 选了哪几样时，这几种料用得着 */
const wanted = (spec: WallSpec, is: WallKind[]) => [
  ...is.filter((k) => (spec.kinds ?? ALL_WALLS).includes(k)),
  ...Object.entries(spec.mixed ?? {})
    .filter(([, l]) => l.some((k) => is.includes(k)))
    .map(([k]) => k),
];
/** 墙这一格的旋钮：料、每种料自己的两三个数、颜色 */
export const wallKnobs = (spec: WallSpec): Knob[] => {
  const kinds = spec.kinds ?? ALL_WALLS,
    needs = (is: WallKind[]) => ({ key: "skin", is: wanted(spec, is) }),
    used = (is: WallKind[]) => is.some((k) => kinds.includes(k)),
    out: Knob[] = [
      {
        t: "sel",
        key: "skin",
        name: spec.name ?? "墙的料",
        zone: "wall",
        at: spec.at,
        options: [...(spec.also ?? []), ...kinds.map((k): [string, string] => [k, WALLS[k]])],
        looks: "wall",
        ...(spec.meant && { meant: spec.meant }),
      },
    ];
  for (const [key, all] of Object.entries(SIZES)) {
    const q = { ...all, ...spec.size?.[key] };
    if (!used(q.is)) continue;
    out.push({
      t: "num",
      key,
      name: q.name,
      min: q.min,
      max: q.max,
      step: q.max < 0.15 ? 0.002 : 0.005,
      at: q.at,
      u: "厘米",
      k: 100,
      d: 1,
      zone: "wall",
      needs: needs(q.is),
    });
  }
  const more = (key: string, name: string, is: WallKind[], at: number, max: number): Knob => ({
    t: "num",
    key,
    name,
    min: 0,
    max,
    step: 0.05,
    at,
    d: 2,
    zone: "wall",
    more: key !== "aged",
    needs: needs(is),
  });
  if (used(["timber"])) out.push({ ...more("frames", "木架疏密", ["timber"], 1, 2), min: 0.4 } as Knob);
  if (used(["rubble", "block", "brick"]))
    out.push({ ...more("joint", "缝隙宽窄", ["rubble", "block", "brick"], 1, 2.4), min: 0.3 } as Knob);
  if (used(["plaster", "timber", "brick", "board", "lap"]))
    out.push(more("aged", "陈旧", ["plaster", "timber", "brick", "board", "lap"], 0, 1));
  for (const [name, c] of Object.entries(TINTS))
    if (!spec.tint?.[name as Tint] && used(c.is))
      out.push({
        t: "col",
        key: c.key,
        name: c.name,
        at: spec.dye?.[name as Tint] ?? c.at,
        zone: "wall",
        /* 石墙脚、门套、烟囱也用这个颜色，所以一直露着 */
        ...(name === "stone" ? {} : { needs: needs(c.is) }),
      });
  return out;
};
/** 照旋钮算出这面墙用什么料。kind 是种子已经替“混着”定下来的 */
export const wallOf = (v: Values, spec: WallSpec, kind = str(v, "skin") as WallKind): Wall => {
  const size = Object.entries(SIZES).find(([, q]) => q.is.includes(kind)),
    tint = (t: Tint, or: string) => {
      const c = v[spec.tint?.[t] ?? TINTS[t].key];
      return typeof c === "string" ? c : or;
    },
    own = (Object.entries(TINTS).find(([, c]) => c.is.includes(kind)) ?? ["plaster"])[0] as Tint;
  return {
    kind,
    size: size ? num(v, size[0]) : 0.1,
    joint: (v.joint as number | undefined) ?? 1,
    aged: (v.aged as number | undefined) ?? 0,
    beam: (v.frame as number | undefined) ?? 0.056,
    dense: (v.frames as number | undefined) ?? 1,
    colour: tint(own, TINTS[own].at),
    stone: stoneInk(tint("stone", STONE)),
    wood: woodInk(str(v, spec.wood ?? "wood")),
    brick: tint("brick", TINTS.brick.at),
  };
};

/* ---------- 整座房子 ---------- */
/**
 * 一圈底墙连外皮：墙顶照着屋顶底面剪，所以双坡、蘑菇顶底下都合得上。
 * 竖木板就是 planked，别的料先垫底墙再砌
 */
export function* housed(
  into: Solid,
  w: Wall,
  o: Omit<Boxy, "y0" | "open" | "bare"> & {
    /** 从哪开始，离地悬空的给正数 */ from: number;
    /** 石墙脚多高 */ foot?: number;
    /** 立柱多粗 */ thick?: number;
  },
): Generator<void, void> {
  if (w.kind === "board")
    return planked(into, {
      ...o,
      wide: w.size,
      wall: woodInk(w.colour),
      post: w.wood,
      aged: w.aged,
    });
  const shade = plankShade(o.from),
    soft = w.kind === "plaster" || w.kind === "timber";
  if (soft && o.detail < 2) {
    /* 灰泥看得见，明暗要细一点，不能一整面一个亮度 */
    const back = backing(w, o.eave, o.detail),
      ring = corral(o.w - 0.004, o.d - 0.004, 0.045, 0, 3),
      low = o.from > 0 ? o.from : -0.2,
      at = (t: number) =>
        ring.map((p) => {
          const top = o.top(p.x, p.z) - 0.01;
          return p.clone().setY(low + (top - low) * t);
        });
    loft(into, [0, 0.25, 0.5, 0.78, 1].map(at), { ...back, open: (p) => shade(p.y, o.eave) });
  } else shell(into, { ...o, ...backing(w, o.eave, o.detail) });
  yield;
  const foot = o.foot ?? 0;
  yield* boxed(into, w, {
    ...o,
    y0: o.from > 0 ? o.from : foot > 0.04 ? foot - 0.004 : -0.04,
    foot: o.from > 0 ? o.from - 0.01 : Math.max(-0.04, foot - 0.02),
    open: shade,
    post: o.thick ?? 0.086,
  });
}
export type Ringed = {
  /** 每一处的半径；even 是按哪个半径量横向的米数 */ radius(y: number): number;
  even: number;
  y0: number;
  top: number;
  /** 绕着塔的门窗：a 是转到几度（弧度，0 朝前） */ holes?: { a: number; hole: Hole }[];
  seed: number;
  detail: Detail;
  open(y: number): number;
};
/** 圆房子的一圈墙 */
export function* ringed(into: Solid, w: Wall, o: Ringed): Generator<void, void> {
  const long = Math.PI * 2 * o.even,
    /* 塔细的时候砖也小一点，不然一块就要绕过小半圈 */
    fine = w.kind === "brick" ? { ...w, size: Math.min(w.size, o.even * 0.42) } : w;
  yield* face(into, fine, {
    wrap: drum(o.radius, 0, o.even),
    x0: 0,
    x1: long,
    y0: o.y0,
    top: () => o.top,
    eave: o.top,
    holes: o.holes?.map(({ a, hole }) => {
      /* 越往上塔越细，同样宽的窗占的角度越大 */
      const k = o.even / o.radius(Math.max(0, (Math.max(0, hole.y0) + hole.y1) / 2)),
        turn = (((a / (Math.PI * 2)) % 1) + 1) % 1;
      return { ...hole, x: turn * long, half: hole.half * k, wide: hole.wide && hole.wide * k };
    }),
    seed: o.seed,
    detail: o.detail,
    open: (_, y) => o.open(y),
    curl: 0.12,
    closed: true,
  });
}
