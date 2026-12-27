import * as T from "three";
import { lump, place, Solid, type V3 } from "../../engine/kit/clay";
import { stoneLook, type Cut } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { stoneInk } from "../houses/wall";
import { stoneBall } from "../props/round";
import { turn } from "../props/turn";
import { climbOf, garlands, RARE, windBar } from "./dress";
import { BARE } from "./edging";
import { block, pillow } from "./hew";
import { STONES } from "./pillar";
import { lieAcross, pillarsAt, postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";

/* 石栏杆：底下一道台基，一排圆鼓鼓的小石柱，上头压一道扶手；隔一段一个方墩 */

const TALL = 0.5,
  LONG = 0.32,
  STEP = 0.125,
  BASE = 0.09,
  TOP = 0.075;
const MAIN = "#c6bbad";
const tier = (into: Solid, v: Values, half: V3, m: T.Matrix4, seed: number, detail: Detail, planes?: Cut[]) =>
  into.add(
    block(
      { half, planes, knocks: [7, 4, 0][detail], depth: 0.007 * num(v, "worn"), weigh: pillow, seed },
      stoneInk(str(v, "stone")),
      { bevel: 0, foot: 0.25 },
    ),
    m,
  );
/** 小石柱，从 y=0 到 1（米），摆的时候按高度缩。w 是半径 */
const spindle = (v: Values, detail: Detail) => {
  const l = lump(),
    form = str(v, "form"),
    c = stoneInk(str(v, "stone")),
    H = TALL - BASE - TOP;
  if (form === "square") {
    tier(l.solid, v, [0.028, H / 2 + 0.01, 0.028], place([0, H / 2, 0]), 5, detail);
    return l;
  }
  if (form === "cross") {
    /* 交叉的石条，一格一个 */
    for (const s of [1, -1])
      tier(
        l.solid,
        v,
        [0.02, Math.hypot(STEP, H) / 2, 0.022 - 0.002 * s],
        place([0, H / 2, 0], 0, 1, 0, s * Math.atan2(STEP, H)),
        6 + s,
        detail,
      );
    return l;
  }
  const look = stoneLook(c, H, 0, 9),
    fat =
      form === "vase"
        ? [
            [0.036, -0.004],
            [0.036, 0.06],
            [0.02, 0.1],
            [0.04, 0.26],
            [0.045, 0.38],
            [0.03, 0.62],
            [0.019, 0.8],
            [0.026, 0.85],
            [0.034, 0.93],
            [0.034, 1.004],
          ]
        : [
            [0.032, -0.004],
            [0.032, 0.07],
            [0.018, 0.12],
            [0.024, 0.3],
            [0.018, 0.47],
            [0.034, 0.485],
            [0.034, 0.53],
            [0.018, 0.545],
            [0.024, 0.7],
            [0.018, 0.88],
            [0.032, 0.93],
            [0.032, 1.004],
          ];
  turn(
    {
      steps: (detail === 2 ? fat.filter((_, k) => k % 3 === 0 || k === fat.length - 1) : fat).map(
        ([r, y]) => ({ r, y: y * H }),
      ),
      sides: [10, 7, 4][detail],
      rib: 0,
      wobble: 0.012,
      face: look.face,
      edge: look.edge!,
      open: () => 1,
      stuff: "stone",
      round: 0.75,
      seed: 9,
      detail,
    },
    l.solid,
  );
  return l;
};
const pier = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    w = 0.074,
    c = stoneInk(str(v, "stone")),
    H = TALL * 1.06;
  tier(l.solid, v, [w * 1.18, (BASE + 0.1) / 2, w * 1.18], place([0, BASE / 2 - 0.04, 0]), i * 5 + 1, detail);
  tier(l.solid, v, [w, (H - BASE) / 2, w], place([0, (H + BASE) / 2 - 0.002, 0], 0.01), i * 5 + 2, detail);
  tier(l.solid, v, [w * 1.26, 0.021, w * 1.26], place([0, H + 0.016, 0], -0.01), i * 5 + 3, detail);
  const top = str(v, "crown"),
    y = H + 0.034;
  if (top === "ball") stoneBall({ at: [0, y, 0], r: 0.06, colours: c, seed: i + 3, detail }, l.solid);
  else if (top === "bud" || top === "spire") {
    const look = stoneLook(c, 0.4, 0, i + 9);
    turn(
      {
        steps: (top === "bud"
          ? [
              [0.036, 0],
              [0.03, 0.016],
              [0.058, 0.05],
              [0.06, 0.082],
              [0.036, 0.124],
              [0.012, 0.15],
              [0.0005, 0.156],
            ]
          : [
              [w * 1.28, 0],
              [w * 1.28, 0.012],
              [0.012, 0.088],
              [0.0005, 0.092],
            ]
        ).map(([r, h]) => ({ r, y: y + h })),
        sides: top === "bud" ? [11, 8, 5][detail] : 4,
        rib: 0,
        spin: Math.PI / 4,
        wobble: 0.01,
        face: look.face,
        edge: look.edge!,
        open: () => 1,
        stuff: "stone",
        round: top === "bud" ? 0.8 : 0.05,
        seed: i + 4,
        detail,
      },
      l.solid,
    );
  }
  return l;
};
const TAG = ["stone", "worn"];
const tagOf = (v: Values, ...more: string[]) => [...TAG, ...more].map((k) => v[k]).join("|");

export const balustrade: Asset = {
  id: "balustrade",
  name: "石栏杆",
  group: "fence",
  place: "line",
  span: 0.2,
  rock: { wear: 0.7 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 0.9,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.42, 0.62],
    },
    {
      t: "num",
      key: "gap",
      name: "立柱隔多远",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "米",
      d: 2,
      roam: [0.8, 1.25],
    },
    {
      t: "sel",
      key: "form",
      name: "小石柱",
      at: "vase",
      options: [
        ["vase", "花瓶"],
        ["spool", "线轴"],
        ["square", "方条"],
        ["cross", "交叉"],
      ],
      roam: ["vase", "cross", "square", "vase", "spool"],
    },
    {
      t: "sel",
      key: "crown",
      name: "墩子顶上",
      at: "ball",
      options: [
        ["ball", "圆球"],
        ["bud", "花苞"],
        ["spire", "尖顶"],
        ["none", "平的"],
      ],
      roam: ["ball", "ball", "bud", "spire", "none"],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.7,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.2],
    },
    { t: "num", key: "lost", name: "缺几块", min: 0, max: 1, step: 0.05, at: 0, d: 2, roam: [-0.5, 0.8] },
    { t: "num", key: "worn", name: "磕碰", min: 0, max: 2, step: 0.05, at: 1, d: 2, roam: [0.5, 1.6] },
    ...vineKnobs(0, 0.5, RARE),
    {
      t: "col",
      key: "stone",
      name: "石头",
      at: MAIN,
      roam: [MAIN, MAIN, ...STONES.slice(2).map((c) => c[0])],
    },
  ],
  sown: { tall: 0.85, wide: 0.13, boxy: true },
  staging: { as: ["fence"], mood: ["town", "garden", "ruin"], wide: 0.14 },
  pieces: (v) => [
    { key: `balustrade|spindle|${str(v, "form")}|${tagOf(v)}`, crowd: true, make: (d) => spindle(v, d) },
    ...[0, 1].map((i) => ({
      key: `balustrade|pier|${i}|${str(v, "crown")}|${tagOf(v)}`,
      make: (d: Detail) => pier(v, i, d),
    })),
    ...[0, 1].map((i) => ({
      key: `balustrade|base|${i}|${tagOf(v)}`,
      crowd: true,
      make(detail: Detail) {
        const l = lump();
        tier(
          l.solid,
          v,
          [LONG / 2, (BASE + 0.08) / 2, 0.062],
          place([0, BASE / 2 - 0.04, 0]),
          i * 7 + 31,
          detail,
        );
        return l;
      },
    })),
    ...[0, 1].map((i) => ({
      key: `balustrade|top|${i}|${tagOf(v)}`,
      crowd: true,
      make(detail: Detail) {
        const l = lump(),
          half: V3 = [LONG / 2, TOP / 2, 0.066];
        /* 扶手：上面两条长棱削掉，手搭着舒服 */
        tier(
          l.solid,
          v,
          half,
          new T.Matrix4(),
          i * 7 + 41,
          detail,
          [1, -1].map((q) => {
            const n = new T.Vector3(0, 1, q * 0.9).normalize();
            return { n, d: n.y * half[1] + Math.abs(n.z) * half[2] - 0.022 };
          }),
        );
        return l;
      },
    })),
    ...garlands(v),
  ],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      thick = num(v, "thick") * s,
      tall = num(v, "tall") * s,
      cross = str(v, "form") === "cross",
      { run, stands, bays } = postsAlong(site, world, {
        gap: num(v, "gap") * s,
        off: 0.014,
        least: num(v, "gap") * s * 0.95,
        apart: num(v, "gap") * s * 0.5,
        short: num(v, "gap") * s * 1.2,
        tight: 0.26 * s,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      climb = climbOf(v),
      lost = num(v, "lost"),
      k = tall / TALL,
      room = (TALL - BASE - TOP) * k;
    const up = pillarsAt({ stands, bays }, num(v, "gap") * s);
    stands.forEach((p, i) => {
      if (!up[i]) return;
      const r = luckOf(site.seed + 5, i),
        half = 0.087 * thick;
      puts.push({
        piece: 1 + (i % 2),
        m: place([p.x, 0, p.z], p.yaw, [thick, k + p.lift / TALL, thick]),
        tint: r.of(0.95, 1.05),
      });
      feet.push({ x: p.x, z: p.z, rx: half, rz: half, yaw: p.yaw, ...BARE, dark: 0.5 });
      blocks.push({ t: "post", x: p.x, z: p.z, r: half, top: tall * 1.14 });
    });
    for (const [nth, { a, b }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        w = up[a] ? 0.07 * thick : 0,
        long = q.flat - w - (up[b] ? 0.07 * thick : 0);
      if (long < 0.05) continue;
      const at = (d: number) => (w + d) / q.flat,
        m = Math.max(1, Math.round(long / (LONG * s))),
        n = Math.max(1, Math.round(long / (STEP * thick))),
        rise = Math.atan2(q.yb - q.ya, q.flat);
      for (let i = 0; i < m; i++) {
        const span = { from: at((long * i) / m) - 0.002, to: at((long * (i + 1)) / m) - 0.004, long: LONG };
        puts.push(
          { piece: 3 + Math.floor(r() * 2), m: baseAt(q, span, k, thick, rise), tint: r.of(0.95, 1.04) },
          {
            piece: 5 + Math.floor(r() * 2),
            m: lieAcross(q, { ...span, h0: tall - (TOP * k) / 2, thick: thick }),
            tint: r.of(0.98, 1.07),
          },
        );
      }
      for (let i = 0; i < n; i++) {
        const e = luckOf(site.seed + 43, nth, i);
        /* 老栏杆：偶尔缺一根 */
        if (e() < lost * 0.22 && i && i < n - 1) continue;
        const p = q.at(at((long * (i + 0.5)) / n));
        puts.push({
          piece: 0,
          m: place(
            [p.x, p.level + BASE * k - p.ground, p.z],
            q.yaw + (cross ? 0 : e() * 0.1),
            [cross ? long / n / STEP : thick, room / (TALL - BASE - TOP), thick],
            0,
            cross ? rise : 0,
          ),
          tint: e.of(0.93, 1.06),
        });
      }
      puts.push(
        ...windBar(7, {
          ...{ seed: site.seed, i: nth, amount: climb, ground: world.height, k: 2 * s },
          a: [stands[a].x, q.ya + 0.92 * tall, stands[a].z],
          b: [stands[b].x, q.yb + 0.92 * tall, stands[b].z],
        }),
      );
      const under = underBay(q, { half: 0.064 * thick, top: tall, dark: 0.45, bare: BARE.bare });
      feet.push(...under.feet);
      blocks.push(...under.blocks);
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};
/** 台基的一截摆在哪：脚踩着顺好的地面，高低跟着总高 */
const baseAt = (
  q: ReturnType<typeof spanOf>,
  o: { from: number; to: number; long: number },
  k: number,
  thick: number,
  rise: number,
) => {
  const m = q.at((o.from + o.to) / 2);
  return place(
    [m.x, m.level - m.ground, m.z],
    q.yaw,
    [(q.flat * (o.to - o.from)) / o.long, k, thick],
    0,
    rise,
  );
};

export default balustrade;
