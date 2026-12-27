import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { turn } from "../props/turn";
import { climbOf, garlands, RARE, windBar } from "./dress";
import { BARE } from "./edging";
import { lieAcross, pillarsAt, postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";

/* 竹篱：几种编法。竹竿都是同几根，立着、横着、斜着用 */

const TALL = 0.6,
  LONG = 0.8,
  R = 0.0165,
  CANES = 5,
  BARS = 3,
  ARC = 0.5;
/** 竹子的颜色：黄绿、金黄、晒灰的、紫竹 */
const CANE = "#b7b871";
const inks = (base: string) => {
  const c = ink(base);
  return {
    c,
    pale: blend(c, ink("#f8f0c8"), 0.48),
    deep: blend(c, ink("#5f5a48"), 0.4),
    ring: blend(c, ink("#6d5c46"), 0.5),
  };
};
/** 一根竹竿：隔一截鼓一道节。沿 y 从 0 到 long。cap 是顶上斜着削 */
export const cane = (
  into: Solid,
  o: {
    long: number;
    r: number;
    base: string;
    seed: number;
    detail: Detail;
    cap?: boolean;
    sunk?: number;
    m?: T.Matrix4;
  },
) => {
  const d = dice(o.seed * 5 + 2),
    { c, pale, deep, ring } = inks(o.base),
    far = o.detail === 2,
    n = Math.max(1, Math.round(o.long / 0.21)),
    off = d.of(0.25, 0.75),
    one = new Solid(),
    slope = d.of(0.5, 1) * (d() < 0.5 ? 1 : -1),
    nodes = far
      ? []
      : Array.from({ length: n }, (_, k) => {
          const y = (o.long * (k + off)) / n;
          return [
            { r: o.r * 0.97, y: y - 0.006, edge: 0 },
            { r: o.r * 1.2, y, edge: 0 },
            { r: o.r * 0.95, y: y + 0.006, edge: 0 },
          ];
        }).flat();
  turn(
    {
      steps: [
        { r: o.r, y: -(o.sunk ?? 0), edge: 0 },
        ...nodes,
        { r: o.r * 0.95, y: o.long, edge: 0 },
        { r: o.r * 0.66, y: o.long, edge: 0 },
        { r: o.r * 0.6, y: o.long - o.r * 1.4, edge: 0 },
      ],
      sides: [8, 6, 4][o.detail],
      rib: 0,
      wobble: 0,
      bend: (p, k) => {
        if (o.cap && !far && k > nodes.length && k < nodes.length + 3) p.y += p.x * slope;
      },
      face: (n3, p) => {
        /* 节上深一道；朝天的一面、顶口浅 */
        const near = nodes.length ? Math.min(...nodes.map((q) => Math.abs(q.y - p.y))) : 1;
        if (n3.y > 0.6) return pale;
        return near < 0.0045
          ? ring
          : blend(
              blend(c, pale, smooth(-0.2, 1, n3.x) * 0.35),
              deep,
              smooth(0.12, -0.02, p.y) * 0.4 * (o.sunk ? 1 : 0),
            );
      },
      edge: () => pale,
      stuff: "cane",
      round: 0.85,
      seed: o.seed,
      detail: o.detail,
    },
    one,
  );
  const tone = d.of(0.92, 1.08);
  for (let k = 0; k < one.ink.length; k++) one.ink[k] *= tone;
  into.add(one, o.m);
};
/** 绑竹子的绳结：两圈绳，前面两截短头 */
const knot = (detail: Detail, hue: string) => {
  const l = lump(),
    c = ink(hue),
    pale = blend(c, ink("#fff2dc"), 0.3),
    ring = (y: number, tilt: number) => {
      const one = new Solid();
      turn(
        {
          steps: [
            { r: R * 1.1, y: -0.0055 },
            { r: R * 1.1 + 0.0065, y: 0 },
            { r: R * 1.1, y: 0.0055 },
          ],
          sides: detail === 2 ? 5 : 8,
          rib: 0,
          wobble: 0,
          face: (n) => blend(c, pale, smooth(0, 1, n.y)),
          edge: () => pale,
          stuff: "plaster",
          round: 0.8,
          seed: 2,
          detail: 2,
        },
        one,
      );
      l.solid.add(one, place([0, y, 0], 0, [1.25, 1, 1.75], tilt));
    };
  ring(0.006, 0.16);
  if (detail < 2) {
    ring(-0.006, -0.14);
    for (const s of [-1, 1]) {
      const one = new Solid();
      turn(
        {
          steps: [
            { r: 0.0036, y: 0 },
            { r: 0.003, y: 0.03 },
            { r: 0.0004, y: 0.032 },
          ],
          sides: 4,
          rib: 0,
          wobble: 0,
          face: () => c,
          edge: () => pale,
          stuff: "plaster",
          round: 0.8,
          seed: 2,
          detail: 2,
        },
        one,
      );
      l.solid.add(one, place([0, 0, R * 2.05], 0, 1, 0.35, s * 2.5));
    }
  }
  return l;
};
/** 一片竹片弯成的半圆，两脚插在土里：低低一排，一个压着一个 */
const arch = (i: number, base: string, detail: Detail) => {
  const l = lump(),
    { c, pale, deep } = inks(base),
    n = [16, 10, 7][detail],
    w = 0.036,
    t = 0.011,
    H = 0.3,
    r = dice(i * 11 + 4),
    tone = r.of(0.92, 1.07),
    at = (k: number) => {
      const a = Math.PI * (k / n);
      return {
        p: new T.Vector3(-Math.cos(a) * (ARC / 2), Math.sin(a) * H - 0.03, 0),
        n: new T.Vector3(-Math.cos(a) * 0.9, Math.sin(a), 0).normalize(),
      };
    };
  for (const [zs, outward] of [
    [[-1, 1], 1],
    [[1, -1], -1],
  ] as const) {
    const row = Array.from({ length: n + 1 }, (_, k) => {
      const q = at(k);
      return zs.map((z) => {
        const p = q.p.clone().addScaledVector(q.n, (outward * t) / 2),
          nn = q.n.clone().multiplyScalar(outward);
        return l.solid.put(
          {
            p: [p.x, p.y, (z * w) / 2],
            n: nn.toArray(),
            ink: (outward > 0 ? blend(c, pale, smooth(0.2, 1, q.n.y) * 0.6) : blend(c, deep, 0.35))
              .clone()
              .multiplyScalar(tone),
            skin: [z * w, k / 4],
          },
          "cane",
          i + 2,
        );
      });
    });
    for (let k = 0; k < n; k++) l.solid.quad(row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]);
  }
  for (const z of [1, -1]) {
    const row = Array.from({ length: n + 1 }, (_, k) => {
      const q = at(k);
      return [-1, 1].map((o) => {
        const p = q.p.clone().addScaledVector(q.n, (o * t) / 2);
        return l.solid.put(
          {
            p: [p.x, p.y, (z * w) / 2],
            n: [0, 0, z],
            ink: pale.clone().multiplyScalar(tone),
            skin: [0, 0],
            edge: 1,
          },
          "cane",
          3,
        );
      });
    });
    for (let k = 0; k < n; k++)
      if (z > 0) l.solid.quad(row[k][0], row[k + 1][0], row[k + 1][1], row[k][1]);
      else l.solid.quad(row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]);
  }
  return l;
};
const base = (v: Values) => str(v, "cane");

/** 竹篱：疏疏的方格、斜着交叉、密密一排、竹片弯成的半圆 */
export const bambooFence: Asset = {
  id: "bamboo-fence",
  name: "竹篱",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "sel",
      key: "weave",
      name: "编法",
      at: "grid",
      options: [
        ["grid", "疏疏的方格"],
        ["cross", "斜着交叉"],
        ["dense", "密密一排"],
        ["arch", "弯成半圆"],
      ],
      roam: ["grid", "cross", "dense", "arch"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.1,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.46, 0.76],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.3],
    },
    {
      t: "num",
      key: "slit",
      name: "缝多宽",
      min: 0.05,
      max: 0.24,
      step: 0.005,
      at: 0.13,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.1, 0.17],
    },
    {
      t: "num",
      key: "uneven",
      name: "高低不齐",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0.1, 0.9],
    },
    { t: "tog", key: "tied", name: "麻绳", at: true },
    {
      t: "col",
      key: "cane",
      name: "竹子",
      at: CANE,
      roam: [CANE, CANE, "#d2b87e", "#b8ac94", "#9dab66", "#86705f"],
    },
    { t: "col", key: "string", name: "绳子", at: "#7a5c4a", roam: ["#7a5c4a", "#4f4a4d", "#d3b385"] },
    ...vineKnobs(0, 0.5, RARE),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["east", "garden", "valley"], wide: 0.1 },
  pieces: (v) => [
    ...Array.from({ length: CANES }, (_, i) => ({
      key: `bamboo|up|${i}|${base(v)}`,
      make(detail: Detail) {
        const l = lump();
        cane(l.solid, { long: TALL, r: R, base: base(v), seed: i * 7 + 1, detail, cap: true, sunk: 0.08 });
        return l;
      },
    })),
    ...Array.from({ length: BARS }, (_, i) => ({
      key: `bamboo|bar|${i}|${base(v)}`,
      make(detail: Detail) {
        const l = lump();
        cane(l.solid, {
          ...{ long: LONG, r: R * 0.94, base: base(v), seed: i * 11 + 40, detail },
          m: new T.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-LONG / 2, 0, 0),
        });
        return l;
      },
    })),
    { key: `bamboo|knot|${str(v, "string")}`, make: (detail) => knot(detail, str(v, "string")) },
    ...[0, 1, 2].map((i) => ({
      key: `bamboo|arch|${i}|${base(v)}`,
      make: (detail: Detail) => arch(i, base(v), detail),
    })),
    ...garlands(v),
  ],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      weave = str(v, "weave"),
      thick = num(v, "thick") * s,
      tall = num(v, "tall") * s,
      uneven = num(v, "uneven"),
      slit = Math.max(num(v, "slit") * s * (weave === "cross" ? 1.15 : 1), R * thick * 2.2),
      KNOT = CANES + BARS,
      ARCH = KNOT + 1,
      VINES = ARCH + 3,
      gap = weave === "arch" ? ARC * 0.6 * s : 0.92 * s,
      { run, stands, bays } = postsAlong(site, world, {
        gap: site.over ? 9 : gap,
        off: site.over ? 9 : 0.018,
        least: site.over ? 0 : gap * (weave === "arch" ? 2.4 : 0.95),
        apart: weave === "arch" ? 0.16 * s : gap * 0.5,
        short: site.over || weave === "arch" ? 0 : gap * 1.2,
        tight: 0.13 * s,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      climb = site.over ? 0 : climbOf(v),
      tie = (x: number, y: number, z: number, yaw: number, seed: number) => {
        if (on(v, "tied")) {
          const r = luckOf(site.seed + 71, seed);
          puts.push({
            piece: KNOT,
            m: place(
              [x, y, z],
              yaw + (r() < 0.5 ? Math.PI : 0),
              thick * r.of(0.95, 1.12),
              0,
              r.of(-0.12, 0.12),
            ),
            tint: r.of(0.93, 1.07),
          });
        }
      };
    if (weave === "arch") {
      /* 半圆的：一个压着一个往前排，前后错开一点 */
      for (const [nth, { a, b }] of bays.entries()) {
        const q = spanOf(world, stands[a], stands[b]),
          r = luckOf(site.seed + 13, nth),
          m = q.at(0.5),
          k = q.flat / 0.6 / ARC;
        puts.push({
          piece: ARCH + (nth % 3),
          m: place(
            [
              m.x - q.tz * 0.007 * (nth % 2 ? 1 : -1),
              m.level - m.ground,
              m.z + q.tx * 0.007 * (nth % 2 ? 1 : -1),
            ],
            q.yaw,
            [k, (tall / TALL) * r.of(0.95, 1.05), s],
            0,
            Math.atan2(q.yb - q.ya, q.flat),
          ),
          tint: r.of(0.94, 1.05),
        });
        const under = underBay(q, { half: 0.03 * s, top: (tall / TALL) * 0.28, dark: 0.3 });
        feet.push(...under.feet);
        blocks.push(...under.blocks);
      }
      return { puts, feet, blocks, skirt: { posts: run.nodes } };
    }
    const up = pillarsAt({ stands, bays }, gap, { start: v.joinStart, end: v.joinEnd });
    if (!site.over)
      stands.forEach((p, i) => {
        if (!up[i]) return;
        const r = luckOf(site.seed + 5, i),
          h = tall * 1.12 * r.of(0.98, 1.05) + p.lift,
          k = thick * 1.6;
        puts.push({
          piece: Math.floor(r() * CANES),
          m: place([p.x, 0, p.z], r() * 6.28, [k, h / TALL, k]),
          tint: r.of(0.88, 0.98),
        });
        feet.push({ x: p.x, z: p.z, rx: R * k * 1.5, rz: R * k * 1.5, ...BARE, dark: 0.5 });
        blocks.push({ t: "post", x: p.x, z: p.z, r: R * k * 1.3, top: h });
      });
    for (const [nth, { a, b }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        out = R * thick,
        rows = weave === "dense" ? [0.3, 0.8] : weave === "cross" ? [0.86] : [0.28, 0.56, 0.84],
        bar = (h: number, o: number, tint: number) =>
          puts.push({
            piece: CANES + Math.floor(r() * BARS),
            m: lieAcross(q, {
              from: -0.03 / q.flat,
              to: 1 + 0.03 / q.flat,
              h0: h,
              long: LONG,
              thick,
              out: o,
              roll: r() * 6.28,
            }),
            tint,
          });
      for (const f of rows) {
        bar(f * tall, out * 1.05, r.of(0.95, 1.05));
        /* 密排的前后夹两根 */
        if (weave === "dense") bar(f * tall, -out * 2.1, r.of(0.95, 1.05));
        for (const [e, t] of [
          [a, 0],
          [b, 1],
        ])
          if (!site.over && up[e] && (t || !nth || weave === "grid")) {
            const m = q.at(t);
            tie(
              m.x - q.tz * out * 0.5,
              m.level + f * tall - m.ground,
              m.z + q.tx * out * 0.5,
              q.yaw,
              e * 31 + Math.round(f * 100) + t,
            );
          }
      }
      if (weave === "cross") {
        /* 斜着的：两个方向各一排，前后两层 */
        const reach = tall * 0.92,
          n = Math.max(2, Math.round((q.flat + reach) / slit));
        for (const way of [1, -1])
          for (let i = 0; i < n; i++) {
            /* 从左边外头开始数，只留落在这一档里的那一截 */
            const x0 = ((i + 0.5) / n) * (q.flat + reach) - reach,
              lo = Math.max(0, -x0) / reach,
              hi = Math.min(1, (q.flat - x0) / reach);
            if (hi - lo < 0.16) continue;
            const e = luckOf(site.seed + 47, nth, i, way + 1),
              [u0, u1] = [(x0 + reach * lo) / q.flat, (x0 + reach * hi) / q.flat],
              [y0, y1] = way > 0 ? [lo, hi] : [1 - lo, 1 - hi];
            puts.push({
              piece: CANES + Math.floor(e() * BARS),
              m: lieAcross(q, {
                ...{
                  from: u0,
                  to: u1,
                  long: LONG,
                  thick: thick * 0.86,
                  out: way * out * 0.55 - out * 0.7,
                  roll: e() * 6.28,
                },
                h0: 0.02 + y0 * reach,
                h1: 0.02 + y1 * reach,
              }),
              tint: e.of(0.92, 1.08),
            });
          }
      } else {
        const step = weave === "dense" ? R * thick * 2.06 : slit,
          /* 有柱子的那一头让出柱子，没有的就接着往下排 */
          [pad0, pad1] = [a, b].map((e) => (weave === "dense" && up[e] ? R * thick * 1.7 : 0)),
          n = Math.max(1, Math.round((q.flat - pad0 - pad1) / step));
        for (let i = weave === "dense" || !up[a] ? 0 : 1; i < n; i++) {
          const e = luckOf(site.seed + 43, nth, i),
            t = weave === "dense" ? (pad0 + ((q.flat - pad0 - pad1) * (i + 0.5)) / n) / q.flat : i / n,
            p = q.at(t),
            h = tall * (1 + (e() - 0.5) * 0.24 * uneven) + p.level - p.ground;
          puts.push({
            piece: Math.floor(e() * CANES),
            m: place([p.x + q.tz * out * 0.55, 0, p.z - q.tx * out * 0.55], e() * 6.28, [
              thick * e.of(0.92, 1.06),
              h / TALL,
              thick,
            ]),
            tint: e.of(0.9, 1.08),
          });
          if (weave === "grid" && i % 2 === 0)
            tie(p.x, p.level + rows[2] * tall - p.ground, p.z, q.yaw, nth * 97 + i);
        }
      }
      puts.push(
        ...windBar(VINES, {
          ...{ seed: site.seed, i: nth, amount: climb, ground: world.height, k: 1.1 * s },
          a: [stands[a].x, q.ya + 0.84 * tall, stands[a].z],
          b: [stands[b].x, q.yb + 0.84 * tall, stands[b].z],
        }),
      );
      if (site.over) continue;
      const under = underBay(q, { half: 0.028 * s, top: tall * 0.95, dark: weave === "dense" ? 0.45 : 0.2 });
      feet.push(...under.feet);
      blocks.push(...under.blocks);
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};

export default bambooFence;
