import * as T from "three";
import { blend, ink, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { Block, Foot, Knob, Piece, Site, Values, World } from "../../engine/things/types";
import { str } from "../../engine/things/types";
import { mix } from "../../engine/water/reach";

/* 几座桥共用的：桥架在哪、桥面怎么拱、弯的木梁、木桩 */

/** 桥的架子。局部坐标：x 从一头到另一头，z 是横着的，y 朝上；t 从 0 到 1 */
export type Deck = {
  long: number;
  wide: number;
  yaw: number;
  /** 局部的 (x, z) 落在地上哪里 */ spot(x: number, z: number): [x: number, z: number];
  /** 桥面中线在 x 处的高低，相对“两头连成的那条线” */ arch(x: number): number;
  /** 那条线在 x 处比脚下的地高多少：坡上两头不一样高，桥还是直的 */ over(x: number, z: number): number;
  /** 桥面在 x 处往上斜多少，弧度 */ pitch(x: number): number;
};
/** 两头取笔迹的头和尾；画得太短就从中间往两边给够长度 */
export const deckOf = (
  site: Site,
  world: World,
  o: { wide: number; least: number; usual: number; rise: number },
): Deck => {
  const a = site.points[0],
    b = site.points[site.points.length - 1],
    drawn = Math.hypot(b[0] - a[0], b[1] - a[1]),
    long = drawn < o.least ? o.usual : drawn,
    yaw = drawn < 0.08 ? site.yaw : Math.atan2(a[1] - b[1], b[0] - a[0]),
    [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    spot = (x: number, z: number): [number, number] => [mx + x * c + z * s, mz - x * s + z * c],
    ends = [-1, 1].map((k) => world.height(...spot((k * long) / 2, 0))),
    slope = (ends[1] - ends[0]) / long,
    arch = (x: number) => o.rise * (1 - Math.min(1, Math.abs((2 * x) / long)) ** 2);
  return {
    long,
    wide: o.wide,
    yaw,
    spot,
    arch,
    over: (x, z) => mix(ends[0], ends[1], x / long + 0.5) - world.height(...spot(x, z)),
    pitch: (x) => Math.atan(slope - (o.rise * 8 * x) / (long * long)),
  };
};
/** 桥上的一点怎么摆：先顺着桥面斜过去，再转到桥的方向 */
export const seat = (
  d: Deck,
  x: number,
  y: number,
  z: number,
  o: { turn?: number; pitch?: number; s?: number | V3 } = {},
) => {
  const [px, pz] = d.spot(x, z);
  return new T.Matrix4()
    .makeTranslation(px, y + d.over(x, z), pz)
    .multiply(new T.Matrix4().makeRotationY(d.yaw))
    .multiply(new T.Matrix4().makeRotationZ(o.pitch ?? 0))
    .multiply(place([0, 0, 0], o.turn ?? 0, o.s ?? 1));
};
/** 一根桩脚下：草离它远一点，不从木头里戳出来 */
export const stakeFoot = (x: number, z: number, r: number): Foot => ({
  x,
  z,
  rx: r * 1.5,
  rz: r * 1.5,
  bare: 0.03,
  lush: 0.05,
  dark: 0.5,
});
/** 桥底下：草不能戳穿桥面，地上一片暗。一串椭圆，从这头铺到那头 */
export const underDeck = (d: Deck, bare = 0): Foot[] => {
  const n = Math.max(2, Math.ceil(d.long / (d.wide * 0.55)));
  return Array.from({ length: n }, (_, i) => {
    const [x, z] = d.spot(((i + 0.5) / n - 0.5) * d.long, 0);
    return { x, z, rx: (d.long / n) * 0.8, rz: d.wide * 0.52, yaw: d.yaw, bare, dark: 0.7, over: true };
  });
};
/** 桥两头踩出来的一小片土，桥才像是有人走的，不是插在草里 */
export const landing = (d: Deck, bare: number): Foot[] =>
  [-1, 1].map((e) => {
    const [x, z] = d.spot(e * (d.long / 2 + 0.07), 0);
    return { x, z, rx: 0.13, rz: d.wide * 0.5, yaw: d.yaw, bare, dark: 0 };
  });

/**
 * 桥头的一小段坡，只给球用，画面上没有：桥面比球心还高的，球滚过来会撞在桥沿上。
 * high 是桥头那里桥面多高，from 是坡从桥头外面多远开始
 */
export const ramps = (d: Deck, high: number, from = 0.17): Block[] =>
  high < 0.135
    ? []
    : [-1, 1].map((e) => {
        const [x, z] = d.spot(e * (d.long / 2 + from / 2), 0);
        return {
          t: "slab",
          x,
          z,
          rx: from / 2,
          rz: d.wide / 2,
          yaw: d.yaw,
          top: high / 2,
          lean: (-e * high) / from,
        };
      });
export const timberOf = (v: Values): WoodInk => ({
  base: str(v, "base"),
  light: str(v, "light"),
  shade: str(v, "shade"),
});
/** 桥用的木头比 TIMBER 暖一点：旁边是青的水，要托得出来 */
const WARM: WoodInk = { base: "#be9570", light: "#deb78d", shade: "#906f5e" };
export const timberKnobs: Knob[] = [
  { t: "col", key: "base", name: "木头", at: WARM.base },
  { t: "col", key: "light", name: "朝上的面", at: WARM.light },
  { t: "col", key: "shade", name: "暗的一面", at: WARM.shade },
];

/** 圆木桩：露出地面 tall 米，往下再埋一截。身子不是正圆，顶上削一圈浅边，锯面上看得见一圈年轮 */
export const stake = (id: string, i: number, tall: number, thick: number, c: WoodInk): Piece => ({
  key: `${id}-stake|${i}|${JSON.stringify([tall, thick, c])}`,
  make(detail) {
    const l = lump(),
      turn = i * 1.7,
      n = [14, 9, 6][detail],
      [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
      edge = blend(light, ink("#fff4dc"), 0.22),
      cut = Math.min(0.012, thick * 0.2),
      deep = -0.32,
      lobe = (a: number) => 1 + 0.035 * Math.cos(a * 3 + turn) + 0.02 * Math.cos(a * 5 - turn),
      at = (k: number, y: number, r: number): V3 => {
        const a = -(k / n) * Math.PI * 2;
        return [Math.cos(a) * r * lobe(a), y, Math.sin(a) * r * lobe(a)];
      },
      /* 一圈：高、粗、朝上多少、颜色、是不是浅边 */
      ring = (y: number, r: number, up: number, colour: T.Color, rim: number, seed: number, flat = false) =>
        Array.from({ length: n + 1 }, (_, k) => {
          const p = at(k, y, r),
            q = Math.hypot(p[0], p[2]) || 1,
            s = Math.sqrt(1 - up * up);
          return l.solid.put(
            {
              p,
              n: [(p[0] / q) * s, up, (p[2] / q) * s],
              ink: colour,
              skin: flat ? [p[0], p[2]] : [(k / n) * Math.PI * 2 * thick, y],
              edge: rim,
              open: 0.6 + 0.4 * Math.min(1, Math.max(0, y / 0.1)),
            },
            "wood",
            i + seed,
          );
        }),
      join = (a: number[], b: number[]) => {
        for (let k = 0; k < n; k++) l.solid.quad(a[k], a[k + 1], b[k + 1], b[k]);
      };
    join(
      ring(deep, thick * 1.05, 0, blend(base, shade, 0.35), 0, 3),
      ring(tall * 0.45, thick, 0, blend(base, shade, 0.08), 0, 3),
    );
    join(
      ring(tall * 0.45, thick, 0, blend(base, shade, 0.08), 0, 3),
      ring(tall - cut, thick * 0.97, 0, blend(base, light, 0.12), 0, 3),
    );
    join(ring(tall - cut, thick * 0.97, 0.6, edge, 1, 0), ring(tall, thick * 0.97 - cut, 0.8, edge, 1, 0));
    const saw = blend(light, base, 0.12),
      mark = blend(light, base, 0.55),
      top = (r: number, colour: T.Color) => ring(tall, (thick * 0.97 - cut) * r, 1, colour, 0, 9, true);
    if (detail === 0) {
      join(top(1, saw), top(0.62, saw));
      join(top(0.62, mark), top(0.55, mark));
      join(top(0.55, saw), top(0.02, blend(saw, mark, 0.5)));
    } else join(top(1, saw), top(0.02, saw));
    return l;
  },
});

export type BeamShape = {
  /** 中线经过的点：x 顺着桥，y 高低 */ path: [x: number, y: number][];
  /** 中线在 z 多少的地方，横着多宽、竖着多厚，米 */ z: number;
  wide: number;
  tall: number;
  bevel: number;
  colours: WoodInk;
  seed: number;
  /** 深浅 */ tone?: number;
  /** 竖着的柱子：没有哪一面朝上，四面一个颜色 */ plain?: boolean;
};
/** 一根弯的方木：弧形的扶手、桥两边的梁。四条棱削平，是浅的 */
export const beam = (s: BeamShape, into: Solid) => {
  const n = s.path.length,
    hw = s.wide / 2,
    hh = s.tall / 2,
    b = Math.min(s.bevel, hw * 0.6, hh * 0.6),
    k = s.tone ?? 1,
    base = ink(s.colours.base).multiplyScalar(k),
    light = ink(s.colours.light).multiplyScalar(k),
    shade = ink(s.colours.shade).multiplyScalar(k),
    edge = blend(light, ink("#fff4dc"), 0.22),
    /* 截面：八个角，绕一圈 */
    ring: [u: number, z: number][] = [
      [hh, hw - b],
      [hh, -hw + b],
      [hh - b, -hw],
      [-hh + b, -hw],
      [-hh, -hw + b],
      [-hh, hw - b],
      [-hh + b, hw],
      [hh - b, hw],
    ],
    ways = s.path.map((_, i) => {
      const [ax, ay] = s.path[Math.max(0, i - 1)],
        [bx, by] = s.path[Math.min(n - 1, i + 1)],
        l = Math.hypot(bx - ax, by - ay) || 1;
      return [(bx - ax) / l, (by - ay) / l];
    }),
    walked = [0];
  for (let i = 1; i < n; i++)
    walked.push(walked[i - 1] + Math.hypot(s.path[i][0] - s.path[i - 1][0], s.path[i][1] - s.path[i - 1][1]));
  const at = (i: number, [u, z]: [number, number]): V3 => [
    s.path[i][0] - ways[i][1] * u,
    s.path[i][1] + ways[i][0] * u,
    s.z + z,
  ];
  ring.forEach((p, f) => {
    const q = ring[(f + 1) % 8],
      slim = f % 2 === 1,
      nu = p[1] - q[1],
      nz = q[0] - p[0],
      l = Math.hypot(nu, nz) || 1,
      [cu, cz] = [nu / l, nz / l],
      colour = slim
        ? blend(edge, base, cu < 0 ? 0.75 : 0.2)
        : s.plain
          ? base
          : cu > 0.5
            ? blend(base, light, 0.5)
            : cu < -0.5
              ? shade
              : base,
      rows = s.path.map((_, i) =>
        [p, q].map((c, e) =>
          into.put(
            {
              p: at(i, c),
              n: [-ways[i][1] * cu, ways[i][0] * cu, cz],
              ink: colour,
              skin: [(e ? l : 0) + f * 0.13, walked[i]],
              edge: slim ? 1 : 0,
            },
            "wood",
            s.seed + f * 3,
          ),
        ),
      );
    for (let i = 0; i + 1 < n; i++) into.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
  });
  /* 两头 */
  for (const i of [0, n - 1]) {
    const w = i ? 1 : -1,
      ids = ring.map((c) =>
        into.put(
          {
            p: at(i, c),
            n: [ways[i][0] * w, ways[i][1] * w, 0],
            ink: blend(base, light, 0.35),
            skin: [c[1], c[0]],
          },
          "wood",
          s.seed + 50,
        ),
      );
    for (let j = 1; j < 7; j++) into.tri(ids[0], ids[i ? j : j + 1], ids[i ? j + 1 : j]);
  }
  return into;
};
/** 一整件东西站在 (cx, cz) 的高度上：坡上，别处的零件要补多少才不会跟着地势高低错开 */
export const seatOn = (world: World, cx: number, cz: number, x: number, z: number) =>
  world.height(cx, cz) - world.height(x, z);
