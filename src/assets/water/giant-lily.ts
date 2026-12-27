import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Solid } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Block,
  type Knob,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { bag } from "./bridgework";
import { guest } from "./banks";
import { lily } from "./lily";

const PADS = 4;
/** 几套颜色：翠绿红边、蓝绿紫边、嫩黄绿。各是叶面、叶脉、外侧翻起来的边 */
const COATS: [string, string, string][] = [
  ["#8cc06a", "#bcdc8a", "#c9776d"],
  ["#8cc06a", "#bcdc8a", "#c9776d"],
  ["#76b489", "#a9d7a6", "#a5798f"],
  ["#a9c265", "#d3de8d", "#d08e62"],
];
/** 一片王莲叶：半径 1 的大圆盘，边沿直直翻起来一圈，像个浅盘子；叶脉一格一格凸着 */
const plate = (into: Solid, i: number, v: Values, detail: 0 | 1 | 2) => {
  const r = dice(i * 83 + 5),
    n = [40, 26, 14][detail],
    lip = num(v, "lip"),
    [main, vein, back] = ["leaf", "vein", "rim"].map((k) => ink(str(v, k))),
    deep = blend(main, ink("#3f7f63"), 0.38),
    warp = r() * 6.28,
    veins = 14,
    /* 两头各一个小豁口，积的雨水从这里流走 */
    nick = (a: number) => 1 - 0.55 * Math.exp(-(((((a + 9.42) % 6.2832) - 3.1416) / 0.09) ** 2)),
    far = (a: number) => 1 + 0.018 * Math.sin(a * 3 + warp) + 0.012 * Math.sin(a * 5 - warp),
    put = (a: number, k: number, y: number, nr: number, ny: number, col: T.Color, edge = 0) => {
      const R = far(a) * k;
      return into.put(
        {
          p: [Math.cos(a) * R, y, Math.sin(a) * R],
          n: [Math.cos(a) * nr, ny, Math.sin(a) * nr],
          ink: col,
          skin: [Math.cos(a) * k * 0.2, Math.sin(a) * k * 0.2],
          edge,
        },
        "moss",
        i + 1,
      );
    },
    turn = Array.from({ length: n + 1 }, (_, j) => (j / n) * 6.2832),
    /* 叶面：中间一点深，叶脉浅，靠边又浅一圈 */
    face = (a: number, k: number) => {
      const line = Math.abs((((a / 6.2832) * veins) % 1) - 0.5) * 2;
      return blend(
        blend(main, deep, 0.42 * (1 - k) + 0.18 * (1 - line)),
        vein,
        line ** 7 * 0.7 * smooth(0.05, 0.3, k) + smooth(0.86, 0.97, k) * 0.25,
      );
    },
    rings = [
      [0.3, 0.02],
      [0.62, 0.018],
      [0.9, 0.022],
      [0.965, 0.036],
    ].slice(detail === 2 ? 2 : 0),
    hub = put(0, 0, 0.024, 0, 1, face(0, 0)),
    rows = rings.map(([k, y]) => turn.map((a) => put(a, k, y, k > 0.95 ? -0.35 : 0.05, 1, face(a, k)))),
    top = (a: number) => 0.036 + lip * nick(a) * (1 + 0.06 * Math.sin(a * 4 + warp)),
    /* 翻起来的边：里侧绿，外侧红，顶上一道浅的 */
    inn = [
      turn.map((a) => put(a, 0.965, 0.036, -1, 0.35, blend(main, vein, 0.25))),
      turn.map((a) => put(a, 1.0, top(a), -1, 0.35, blend(main, vein, 0.6))),
    ],
    out = [
      turn.map((a) => put(a, 1.018, top(a) - 0.004, 1, 0.3, blend(back, vein, 0.35), 1)),
      turn.map((a) => put(a, 0.985, -0.02, 1, 0.1, blend(back, ink("#7d4b57"), 0.25))),
    ];
  for (let j = 0; j < n; j++) {
    into.tri(hub, rows[0][j + 1], rows[0][j]);
    for (let k = 0; k + 1 < rows.length; k++)
      into.quad(rows[k][j], rows[k][j + 1], rows[k + 1][j + 1], rows[k + 1][j]);
    into.quad(inn[0][j], inn[0][j + 1], inn[1][j + 1], inn[1][j]);
    into.quad(inn[1][j], inn[1][j + 1], out[0][j + 1], out[0][j]);
    into.quad(out[0][j], out[0][j + 1], out[1][j + 1], out[1][j]);
  }
};
const padPiece = (i: number, v: Values): Piece => ({
  key: `giant-pad|${i}|${JSON.stringify([v.lip, v.leaf, v.vein, v.rim])}`,
  make(detail) {
    const l = lump();
    plate(l.solid, i, v, detail);
    return l;
  },
});
const tint = (key: string, name: string, i: number): Knob => ({
  t: "col",
  key,
  name,
  at: COATS[0][i],
  roam: COATS.map((c) => c[i]),
  tie: "leaf",
});
/** 王莲：浮在水上的大圆盘子，边沿翻起来，一个小孩坐得住。大的两三片，边上挤着几片小的，开一朵大花 */
export const giantLily: Asset = {
  id: "giant-lily",
  name: "王莲",
  group: "water",
  place: "point",
  span: 0.5,
  wet: true,
  knobs: [
    { t: "num", key: "pads", name: "几片叶子", min: 1, max: 9, step: 1, at: 4, d: 0, roam: [1.6, 7.4] },
    {
      t: "num",
      key: "size",
      name: "叶子多大",
      min: 0.2,
      max: 0.8,
      step: 0.02,
      at: 0.5,
      u: "倍",
      d: 2,
      roam: [0.4, 0.62],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.55,
      d: 2,
      roam: [0.2, 0.9],
    },
    {
      t: "num",
      key: "lip",
      name: "边翻多高",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.17,
      d: 2,
      roam: [0.09, 0.26],
    },
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.2, 2.8] },
    {
      t: "col",
      key: "petal",
      name: "花瓣",
      at: "#fff3ee",
      roam: ["#fff3ee", "#fff3ee", "#f4a9c0", "#f9d8e0"],
    },
    tint("leaf", "叶子", 0),
    tint("vein", "叶边和叶脉", 1),
    tint("rim", "外侧的颜色", 2),
  ],
  staging: { as: ["water"], mood: ["garden", "east", "valley"], wide: 0.6, most: 2 },
  pieces: () => [],
  lay(site, v, world) {
    const r = dice(site.seed * 57 + 23),
      [cx, cz] = site.points[0],
      { own, use } = bag(),
      n = num(v, "pads"),
      spots: { x: number; z: number; R: number }[] = [],
      puts: Put[] = [],
      blocks: Block[] = [];
    for (let i = 0; i < n; i++) {
      const R =
        site.r *
        num(v, "size") *
        (1 - num(v, "vary") * 0.72 * Math.min(1, i / Math.max(2, n - 1))) *
        r.of(0.93, 1.07);
      let best: { x: number; z: number } | undefined = i
          ? undefined
          : { x: cx + r.of(-0.04, 0.04), z: cz + r.of(-0.04, 0.04) },
        far = Infinity;
      for (let t = 0; i && t < 50; t++) {
        const s = spots[Math.floor(r() * spots.length)],
          a = r() * 6.283,
          d = s.R + R * r.of(1.04, 1.16),
          x = s.x + Math.cos(a) * d,
          z = s.z + Math.sin(a) * d,
          miss = Math.hypot(x - cx, z - cz);
        if (miss > far || spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q.R + R) * 1.03)) continue;
        far = miss;
        best = { x, z };
      }
      if (!best) continue;
      spots.push({ ...best, R });
      puts.push({
        piece: use(padPiece((site.seed + i) % PADS, v)),
        m: place([best.x, 0.002, best.z], r() * 6.283, R),
        tint: [r.of(0.94, 1.05), r.of(0.96, 1.03), r.of(0.92, 1.05)],
        wet: "float",
        room: R,
      });
    }
    /* 花用睡莲那一朵，放大一圈，开在两片叶子之间 */
    for (let i = 0; i < num(v, "blooms"); i++) {
      const s = spots[(i * 2 + 1) % spots.length],
        a = r() * 6.283,
        g = guest(
          lily,
          { points: [[0, 0]], r: site.r * 0.72, seed: site.seed + i, yaw: 0 },
          { pads: 1, blooms: 1, petal: str(v, "petal") },
          world,
          use,
        ),
        one = g.puts[g.puts.length - 1],
        size = one.m.getMaxScaleOnAxis(),
        d = s.R * 1.06 + size * 0.5;
      let [x, z] = [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d];
      const shut = () => spots.some((q) => Math.hypot(q.x - x, q.z - z) < q.R * 1.02 + size * 0.5);
      for (let t = 1; t < 40 && shut(); t++) {
        const far = d * (1 + t * 0.02);
        [x, z] = [s.x + Math.cos(a + t * 0.7) * far, s.z + Math.sin(a + t * 0.7) * far];
      }
      if (shut()) continue;
      puts.push({ ...one, m: place([x, 0.002, z], a, size), as: undefined });
    }
    return { puts, feet: [], blocks, own };
  },
};

export default giantLily;
