import * as T from "three";
import { blend, dice, ink, place, smooth, type Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import { carve, chisel, type BlockLook, type StoneInk } from "../../engine/kit/stone";
import type { WoodInk } from "../../engine/kit/limb";
import { drain } from "../../engine/motion/slices";
import type { Detail } from "../../engine/things/types";
import {
  box,
  corral,
  flat,
  loft,
  middle,
  nick,
  slab,
  timber,
  trim,
  vec,
  wooden,
  type Wrap,
  type XY,
} from "./slab";

/** 只给一个主色，别的三个跟着它走，调颜色时才不会配错 */
export const stoneInk = (base: string): StoneInk => {
  const b = ink(base),
    hex = (c: T.Color) => "#" + c.getHexString();
  return {
    base,
    light: hex(blend(b, ink("#fff3df"), 0.3)),
    shade: hex(blend(b.clone().multiplyScalar(0.66), ink("#8088a0"), 0.18)),
    edge: hex(blend(b, ink("#fff3df"), 0.5)),
  };
};
export const woodInk = (base: string): WoodInk => {
  const b = ink(base),
    hex = (c: T.Color) => "#" + c.getHexString();
  return {
    base,
    light: hex(blend(b, ink("#ffe9c4"), 0.3)),
    /* 暗处是自己深一档，偏暖的棕，不往黑和紫里走 */
    shade: hex(blend(b.clone().multiplyScalar(0.54), ink("#8a5a44"), 0.2)),
  };
};

/** 门跟着木头走，稍红稍深一点，不单占一个滑块 */
export const doorInk = (wood: string) => woodInk("#" + blend(ink(wood), ink("#9c5f4a"), 0.4).getHexString());

/** 一块砌墙石的颜色：每块差一点，有的偏暖，有的偏冷 */
export const rockPaint = (c: StoneInk, luck: number, up = 0) => {
  const warm = luck * 7.3 - Math.floor(luck * 7.3),
    face = blend(
      blend(ink(c.base), ink(c.light), up + warm * 0.4),
      ink(c.shade),
      Math.max(0, 0.34 - luck) * 0.9,
    );
  face.multiplyScalar(0.94 + luck * 0.1);
  return {
    stuff: "stone" as const,
    face,
    edge: blend(ink(c.edge), face, 0.46),
    side: blend(face, ink(c.shade), 0.7),
  };
};
type Course = {
  wrap: Wrap;
  /** 从哪砌到哪 */ x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** 石块多大，米 */ size: number;
  colours: StoneInk;
  seed: number;
  detail: Detail;
  /** 石面离墙多远 */ lift?: number;
  /** 首尾相接的一圈 */ closed?: boolean;
  /** 被门窗盖住的石块不砌 */ skip?(x: number, y: number): boolean;
  /** 挨着门洞的石块要切掉一角 */ clip?(p: XY[]): XY[];
  /** 石块往墙里埋多深，米。墙心收得小的时候要埋深一点，侧着看才不透光 */ root?: number;
  /** 石缝多宽，1 是平常 */ joint?: number;
  /** 砌在细圆塔上：横边每隔这么长加一个点，石块才贴着弧面，不会切进墙里 */ curl?: number;
  open?(x: number, y: number): number;
};
/** 乱石墙：先撒一片错开的点，每块石头占住离自己最近的地方，所以永远严丝合缝、大小不一 */
export const rubble = (into: Solid, o: Course) => drain(rubbling(into, o));
/** 同上，每砌十几块歇一下 */
export function* rubbling(into: Solid, o: Course): Generator<void, void> {
  const r = dice(o.seed * 7 + 3),
    W = o.x1 - o.x0,
    H = o.y1 - o.y0,
    rows = Math.max(1, Math.round(H / (o.size * 0.8))),
    cols = Math.max(3, Math.round(W / (o.size * 1.16))),
    dx = W / cols,
    dy = H / rows,
    seeds: XY[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      seeds.push([
        o.x0 + (i + 0.25 + (j % 2) * 0.5 + (r() - 0.5) * 0.52) * dx,
        o.y0 + (j + 0.5 + (r() - 0.5) * 0.46) * dy,
      ]);
  /* 一圈的，两头各补一份，接缝处才知道隔壁是谁 */
  const all = o.closed
      ? seeds.flatMap(([x, y]): XY[] => [
          [x, y],
          [x - W, y],
          [x + W, y],
        ])
      : seeds,
    joint = o.size * 0.015 * (o.joint ?? 1);
  for (const [k, s] of seeds.entries()) {
    if (k % 14 === 13) yield;
    let p = o.closed ? box(s[0] - o.size * 2, s[0] + o.size * 2, o.y0, o.y1) : box(o.x0, o.x1, o.y0, o.y1);
    for (const q of all) {
      const nx = q[0] - s[0],
        ny = q[1] - s[1],
        l = Math.hypot(nx, ny);
      if (l < 1e-6 || l > o.size * 3) continue;
      p = trim(p, nx / l, ny / l, ((q[0] + s[0]) * nx + (q[1] + s[1]) * ny) / 2 / l - joint);
      if (p.length < 3) break;
    }
    if (p.length > 2) lay(into, o, p, r.at(900 + k), k);
  }
}
/** 一层一层砌的方石：上下错缝，宽窄不一。石勒脚用 */
export const courses = (into: Solid, o: Course) => drain(coursing(into, o));
/** 圆房子的石墙脚，石缝后面垫一层灰，不然从缝里看见后面的墙。比石面低、比石头顶低，门口不垫 */
export const ringBed = (
  into: Solid,
  wrap: Wrap,
  o: { low: number; foot: number; door: number; stone: StoneInk; detail: Detail },
) => {
  const c = mortar(o.stone),
    n = o.detail ? 20 : 30,
    half = Math.PI * o.low - o.door / 2 - 0.05,
    row = (y: number, z: number) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const { o: p, N } = wrap(half * ((i / n) * 2 - 1), y);
        return p.addScaledVector(N, z);
      });
  for (const rows of [
    [row(-0.04, 0.012), row(o.foot - 0.014, 0.012)],
    [row(o.foot - 0.014, 0.012), row(o.foot - 0.014, -0.01)],
  ])
    loft(into, rows, { stuff: "mortar", ink: () => c, open: () => 0.8, gap: true });
};
/** 同上，每砌两层歇一下 */
export function* coursing(into: Solid, o: Course): Generator<void, void> {
  const r = dice(o.seed * 11 + 5),
    H = o.y1 - o.y0,
    W = o.x1 - o.x0,
    rows = Math.max(1, Math.round(H / o.size)),
    joint = o.size * 0.025 * (o.joint ?? 1);
  if (W < 0.03) return;
  let y = o.y0;
  for (let j = 0; j < rows; j++) {
    if (j % 2) yield;
    const top = j === rows - 1 ? o.y1 : o.y0 + (H * (j + 1)) / rows + (r() - 0.5) * 0.2 * o.size,
      n = Math.max(1, Math.round(W / (o.size * r.of(1.35, 1.75)))),
      cut = [0];
    for (let i = 1; i < n; i++) cut.push((i + (r() - 0.5) * 0.5 + (j % 2 ? 0.18 : -0.18)) / n);
    cut.push(1);
    for (let i = 0; i < n; i++) {
      const w = () => (r() - 0.5) * 0.05 * o.size,
        a = o.x0 + W * cut[i] + joint,
        b = o.x0 + W * cut[i + 1] - joint;
      lay(
        into,
        o,
        [
          [a + w(), y + joint],
          [b + w(), y + joint],
          [b + w(), top - joint + w()],
          [a + w(), top - joint + w()],
        ],
        r(),
        j * 20 + i,
      );
    }
    y = top;
  }
}
/** 长的横边中间加点 */
const supple = (p: XY[], most: number): XY[] =>
  p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length],
      n = Math.ceil(Math.abs(b[0] - a[0]) / most);
    return Array.from({ length: Math.max(1, n) }, (_, k): XY => {
      const t = k / Math.max(1, n);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  });
const lay = (into: Solid, o: Course, whole: XY[], luck: number, k: number) => {
  const p = o.clip ? o.clip(whole) : whole;
  if (p.length < 3) return;
  const mid = middle(p);
  if (o.skip && o.skip(mid[0], mid[1]) && p.every((q) => o.skip!(q[0], q[1]))) return;
  const c = rockPaint(o.colours, luck),
    lift = (o.lift ?? 0.022) * (0.75 + luck * 0.5),
    root = o.root ?? 0.012,
    /* 省面的：钝角本来就圆，只削尖的几个 */
    cut = o.detail ? p : nick(p, o.size * 0.085),
    rim = o.curl ? supple(cut, o.curl * (o.detail ? 1.6 : 1)) : cut;
  slab(into, o.wrap, {
    ...c,
    rim,
    from: -root,
    thick: lift + root,
    bevel: o.detail ? 0.004 : 0.0055,
    puff: o.size * 0.03,
    soft: 0.2,
    seed: k * 13 + 7,
    open: o.open,
  });
};

/** 一整块方石：台阶、压顶、墙角石 */
export const block = (
  into: Solid,
  m: T.Matrix4,
  size: V3,
  c: StoneInk,
  seed: number,
  o: { chop?: number; bevel?: number; detail?: Detail; open?: BlockLook["open"] } = {},
) => {
  const r = dice(seed * 3 + 1),
    [x, y, z] = size.map((v) => v / 2),
    chop = o.chop ?? Math.min(x, y, z) * 0.32,
    cuts = [];
  if (!o.detail)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          const n = new T.Vector3(sx * r.of(0.7, 1.3), sy * r.of(0.7, 1.3), sz * r.of(0.7, 1.3)).normalize();
          cuts.push({
            n,
            d: Math.abs(n.x) * x + Math.abs(n.y) * y + Math.abs(n.z) * z - chop * r.of(0.7, 1.3),
          });
        }
  const p = rockPaint(c, r(), 0.1);
  const solo = chisel(carve([x, y, z], cuts), {
    stuff: "stone",
    round: 0.16,
    seed,
    bevel: o.detail === 2 ? 0 : (o.bevel ?? 0.007),
    face: (n) => (n.y > 0.5 ? blend(p.face, ink(c.light), 0.5) : n.y < -0.5 ? p.side : p.face),
    edge: () => p.edge,
    open: o.open,
  });
  into.add(solo, m);
};

/** x 那里从 y0 到 y1，中间每隔 step 一个点，不算末尾 */
const upTo = (x: number, y0: number, y1: number, step: number): XY[] => {
  const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / step));
  return Array.from({ length: n }, (_, i): XY => [x, y0 + ((y1 - y0) * i) / n]);
};
/** 木板墙：竖着一条条，宽窄不一。top 给每一处的顶有多高，顶可以是弯的 */
export const boards = (
  into: Solid,
  wrap: Wrap,
  o: {
    x0: number;
    x1: number;
    y0: number;
    top(x: number): number;
    wide: number;
    colours: WoodInk;
    seed: number;
    detail: Detail;
    /** 晒旧了多少：颜色发灰，深浅不一 */ aged?: number;
    /** 钉在上下粗细不一的圆塔上：竖边每隔这么长加一个点，才贴得住 */ bend?: number;
    open?(x: number, y: number): number;
  },
) => {
  const r = dice(o.seed * 5 + 9),
    W = o.x1 - o.x0,
    n = Math.max(1, Math.round(W / o.wide)),
    cut = [0, ...Array.from({ length: n - 1 }, (_, i) => (i + 1 + (r() - 0.5) * 0.4) / n), 1];
  for (let i = 0; i < n; i++) {
    const a = o.x0 + W * cut[i] + 0.0015,
      b = o.x0 + W * cut[i + 1] - 0.0015,
      luck = r();
    const paint = o.aged ? weathered(plankInk(o.colours, luck), o.aged, luck) : plankInk(o.colours, luck);
    slab(into, wrap, {
      ...paint,
      /* 两块板之间就一道软的暗：不要亮边挨着暗边，看着像双线 */
      edge: blend(paint.face, paint.side, 0.5),
      mute: true,
      rim: [
        ...(o.bend ? upTo(a, o.top(a), o.y0, o.bend).slice(1) : []),
        [a, o.y0],
        [b, o.y0],
        ...(o.bend ? upTo(b, o.y0, o.top(b), o.bend).slice(1) : []),
        [b, o.top(b)],
        [(a + b) / 2, o.top((a + b) / 2)],
        [a, o.top(a)],
      ],
      from: -0.004,
      thick: 0.017 + luck * 0.007,
      bevel: o.detail ? 0.003 : 0.0045,
      soft: 0.1,
      seed: o.seed * 40 + i,
      open: o.open,
    });
  }
};
/** 排成一片的木板，棱别太亮，不然满墙都是白线 */
export const plankInk = (c: WoodInk, luck: number) => {
  const p = wooden(c, luck, 0.08);
  return { ...p, edge: blend(p.edge, p.face, 0.55), side: blend(ink(c.base), ink(c.shade), 0.85) };
};
/** 晒旧的木板：发灰，有的格外白 */
const weathered = (p: ReturnType<typeof plankInk>, aged: number, luck: number) => {
  const grey = ink("#b3aaa0"),
    k = aged * (0.3 + 0.5 * ((luck * 7.3) % 1));
  return { ...p, face: blend(p.face, grey, k), edge: blend(p.edge!, ink("#d8cfc2"), k) };
};
/** 石缝的颜色：比石头暗一截就够，太黑了整面墙像一张网 */
export const mortar = (c: StoneInk) => blend(ink(c.shade), ink(c.base), 0.3);
/** 贴着地和檐下的地方暗一点 */
export const wallShade =
  (eave: number, low = 0.62) =>
  (y: number) =>
    (low + (1 - low) * smooth(0, 0.2, y)) * (1 - 0.34 * smooth(eave - 0.2, eave, y));

/** 方房子的四面：朝哪、多宽、离中心多远 */
export const SIDES = (w: number, d: number) =>
  [
    [0, w, d],
    [Math.PI / 2, d, w],
    [Math.PI, w, d],
    [-Math.PI / 2, d, w],
  ].map(([yaw, long, deep]) => ({
    yaw,
    long,
    wrap: flat([Math.sin(yaw) * (deep / 2), 0, Math.cos(yaw) * (deep / 2)], yaw),
  }));
/** 石墙脚：四面砌石，四角压着长短交替的墙角石，门口空出来 */
export const plinth = (
  into: Solid,
  o: {
    w: number;
    d: number;
    top: number;
    /** 门口空出来的一段；side 是在第几面，不写就是前面 */ gap?: [number, number];
    side?: number;
    colours: StoneInk;
    /** 墙是木头的，石缝后面的灰垫厚一点，一直顶到墙根 */ bed?: boolean;
    seed: number;
    detail: Detail;
  },
) => {
  if (o.top < 0.04) return;
  if (o.detail === 2) {
    const c = rockPaint(o.colours, 0.5).face;
    loft(
      into,
      [0, o.top].map((y) => corral(o.w + 0.05, o.d + 0.05, 0.03, y, 1)),
      { stuff: "stone", ink: () => c, lid: false },
    );
    return;
  }
  const c = mortar(o.colours);
  if (o.bed)
    loft(
      into,
      [-0.04, o.top - 0.002].map((y) => corral(o.w + 0.036, o.d + 0.036, 0.03, y, 1)),
      { stuff: "mortar", ink: () => c, lid: true, open: () => 0.8 },
    );
  const rows = Math.max(1, Math.round(o.top / 0.135)),
    h = (o.top + 0.03) / rows;
  SIDES(o.w, o.d).forEach(({ yaw, long: w, wrap }, k) => {
    /* 石缝后面垫一层灰，不然从缝里看见后面的墙。比石面低、比石头顶低，门口不垫 */
    const back = (x0: number, x1: number) => {
        const row = (y: number, z: number) =>
          [x0, x1].map((x) => {
            const { o: p, N } = wrap(Math.abs(x) < edge ? x : Math.sign(x) * (w / 2 + 0.009), y);
            return p.addScaledVector(N, z);
          });
        for (const [low, high] of [
          [row(-0.04, 0.009), row(o.top - 0.014, 0.009)],
          [row(o.top - 0.014, 0.009), row(o.top - 0.014, -0.01)],
        ])
          loft(into, [low, high], { stuff: "mortar", ink: () => c, open: () => 0.8, gap: true });
      },
      line = (x0: number, x1: number, n: number) => {
        if (!o.bed) back(x0, x1);
        courses(into, {
          wrap,
          x0,
          x1,
          y0: -0.03,
          y1: o.top,
          size: 0.135,
          colours: o.colours,
          seed: o.seed * 9 + n + k * 3,
          detail: o.detail,
          lift: 0.026,
          open: (_, y) => 0.6 + 0.4 * smooth(0, 0.16, y),
        });
      },
      edge = w / 2 - 0.05;
    if (k === (o.side ?? 0) && o.gap) {
      line(-edge, o.gap[0], 1);
      line(o.gap[1], edge, 2);
    } else line(-edge, edge, 1);
    for (let i = 0; i < rows; i++) {
      const long = (i + k) % 2 ? 0.17 : 0.12,
        other = long > 0.15 ? 0.12 : 0.17,
        z = 0.028 - other / 2,
        f = wrap(w / 2 + 0.028 - long / 2, 0);
      block(
        into,
        place([f.o.x + f.N.x * z, -0.03 + h * (i + 0.5), f.o.z + f.N.z * z], yaw),
        [long, h - 0.005, other],
        o.colours,
        o.seed * 31 + i + k * 11 + 50,
        { detail: o.detail, chop: 0.02, open: (p) => 0.8 + 0.2 * smooth(-h / 2, h / 2, p.y) },
      );
    }
  });
};
type Shell = {
  w: number;
  d: number;
  /** 从哪开始，离地悬空的给正数 */ from: number;
  top(x: number, z: number): number;
  detail: Detail;
};
/** 墙脚和檐下暗一点。from 是墙从多高开始 */
export const plankShade = (from: number) => (y: number, eave: number) =>
  (0.62 + 0.38 * smooth(from, from + 0.2, y)) * (1 - 0.4 * smooth(eave - 0.2, eave, y));
/** 方房子的一圈底墙，一直长到屋顶底下。外面再钉木板、砌砖 */
export const shell = (
  into: Solid,
  o: Shell & { stuff: Stuff; ink(p: T.Vector3): T.Color; /** 缝里有多暗 */ dim?: number },
) => {
  const { w: W, d: D, detail } = o,
    far = detail === 2,
    base = o.ink(new T.Vector3(0, (o.from + o.top(W / 2, D / 2)) / 2, 0)),
    ring = corral(W - 0.012, D - 0.012, 0.03, 0, far ? 1 : 2),
    low = o.from > 0 ? o.from : -0.2,
    shade = plankShade(o.from);
  loft(
    into,
    [ring.map((p) => p.clone().setY(low)), ring.map((p) => p.clone().setY(o.top(p.x, p.z) - 0.01))],
    { stuff: o.stuff, ink: (p) => o.ink(p), open: (p) => (far ? shade(p.y, 9) : (o.dim ?? 0.7)) },
  );
  if (far) {
    /* 山墙顶可能是弯的，补一块照着屋顶剪出来的板，才不会漏光 */
    for (const k of [0, 2]) {
      const { wrap, long } = SIDES(W, D)[k],
        n = 8,
        eave = Math.min(o.top(W / 2, D / 2), o.top(-W / 2, D / 2)) - 0.03;
      slab(into, wrap, {
        stuff: o.stuff,
        face: base,
        rim: [
          [-long / 2 + 0.02, eave],
          [long / 2 - 0.02, eave],
          ...Array.from({ length: n + 1 }, (_, i): XY => {
            const x = (long - 0.04) * (0.5 - i / n),
              f = wrap(x, 0).o;
            return [x, Math.max(eave + 0.005, o.top(f.x, f.z) + 0.004)];
          }),
        ],
        thick: 0.006,
        bevel: 0,
        soft: 0,
        thin: true,
      });
    }
  }
};
/** 一圈木板墙，四角立柱。top 给每一处墙顶多高 */
export const planked = (
  into: Solid,
  o: Shell & {
    wide: number;
    wall: WoodInk;
    post: WoodInk;
    /** 立柱多粗 */ thick?: number;
    /** 晒旧了多少 */ aged?: number;
    seed: number;
  },
) => {
  const { w: W, d: D, detail } = o,
    far = detail === 2,
    base = blend(ink(o.wall.base), ink(o.wall.light), 0.15),
    dark = ink(o.wall.shade).multiplyScalar(0.7),
    shade = plankShade(o.from);
  shell(into, { ...o, stuff: "wood", ink: () => (far ? base : dark) });
  if (far) return;
  SIDES(W, D).forEach(({ long: w, wrap }, k) => {
    const roof = (x: number) => {
      const f = wrap(x, 0).o;
      return o.top(f.x, f.z);
    };
    boards(into, wrap, {
      x0: -w / 2 + 0.03,
      x1: w / 2 - 0.03,
      y0: o.from > 0 ? o.from : -0.03,
      top: roof,
      wide: o.wide,
      colours: o.wall,
      seed: o.seed * 6 + k * 3 + 9,
      detail,
      aged: o.aged,
      open: (x, y) => shade(y, roof(x)),
    });
  });
  const t = o.thick ?? 0.1;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - t * 0.18),
        z = sz * (D / 2 - t * 0.18),
        y = o.top(x, z) + 0.01;
      timber(
        into,
        [vec(x, o.from > 0 ? o.from - 0.01 : -0.05, z), vec(x, (o.from + y) / 2, z), vec(x, y, z)],
        {
          wide: t,
          tall: t,
          bevel: t * 0.26,
          colours: o.post,
          seed: o.seed * 3 + sx + sz * 2 + 9,
          open: (p) => shade(p.y, y),
        },
      );
    }
};
