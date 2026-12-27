/** 院子一类：有房子、有门前的地方 */
import {
  around,
  backing,
  castOf,
  corners,
  hem,
  lamp,
  posies,
  posy,
  scatter,
  tree,
  twins,
  walk,
  wall,
  type Cast,
} from "../parts";
import type { Pt } from "../draw";
import type { Plan } from "../plan";

/** 院子：房子偏一侧靠后，路弯到前面，矮篱笆围一段，手边几样东西 */
export const yard = (s: Plan, c: Cast & { fenced?: number; aside?: boolean; things?: number } = {}) => {
  const w = castOf(c);
  s.spread();
  s.star(w.hero, s.of(-52, -26), s.of(-56, -42), { turn: s.of(4, 18), roam: 0 });
  walk(s, w.path, { bend: 32, aside: c.aside ?? s.odds(0.3) });
  if (s.odds(c.fenced ?? 0.7)) hem(s, w.fence);
  backing(s, w.trees);
  if (s.odds(0.4)) twins(s, w.pair, 0.3);
  lamp(s, w.lamp, 0.24);
  around(s, w.near, c.things ?? 3);
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 小广场：房子前面铺一片，正中一样压得住的，两边各坐一条长椅 */
export const square = (s: Plan, c: Cast & { stalls?: string } = {}) => {
  const w = castOf(c);
  s.spread();
  s.star(w.hero, s.of(-40, -14), -72, { turn: s.of(2, 12), roam: 0 });
  const cx = 16,
    cz = 40,
    rx = s.of(100, 116),
    rz = s.of(54, 62),
    flat = s.fill(w.path, cx, cz, rx, rz, { r: 22, square: s.choose([0.2, 0.9, 0]), roam: 0 });
  s.draw(
    w.path,
    [
      [cx + 6, cz + rz - 12],
      [cx + 20, cz + rz + 34],
      [cx + 44, s.wide ? 236 : 168],
    ],
    { k: 0.8, roam: 6 },
  );
  const mid = s.set(w.mid, cx + 6, cz - 4, { k: 0.86, roam: 6, on: "paved" });
  if (mid)
    for (const q of [-1, 1])
      if (s.odds(0.85))
        s.set("bench *near:garden", cx + q * rx * 0.68, cz + 8, {
          k: 0.78,
          turn: -q * 74,
          roam: 5,
          spin: 8,
          on: "paved",
        });
  if (flat) s.keep(cx, cz + rz * 0.7, 22);
  backing(s, w.trees);
  twins(s, w.pair, 0.2);
  if (c.stalls) s.set(c.stalls, -166, 12, { k: 0.84, turn: 60, roam: 10 });
  lamp(s, w.lamp, 0.1);
  around(s, w.near, 2);
  s.seek(w.near, 176, 0, 34, { k: 0.86 });
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 4);
};

/** 墙里的院子：后面一道高墙，墙边一棵树，一小片水，亭子偏一侧 */
export const walled = (s: Plan, c: Cast & { wall?: string; water?: boolean } = {}) => {
  const w = castOf(c);
  s.spread();
  s.wet = c.water ?? true;
  s.star(w.hero, s.of(-96, -78), s.of(-34, -26), { turn: s.of(10, 24), roam: 0, over: 84 });
  wall(s, c.wall ?? "brick-wall hedge stone-wall", -134);
  walk(s, w.path, { bend: 40 });
  if (c.water ?? true) {
    const p = s.fill("stream", 112, 34, s.of(62, 74), s.of(38, 46), {
      r: 18,
      wobble: 0.1,
      turn: s.of(-14, 10),
    });
    if (p) shore(s, p, "lotus lily", "reeds iris mossy-stone");
  }
  tree(s, w.trees, 118, -66, 18, 0.94);
  if (s.odds(0.6)) tree(s, w.trees, -196, -6, 16, 0.76);
  lamp(s, w.lamp, 0.3);
  around(s, w.near, 2);
  s.seek(w.near, 40, -44, 26, { k: 0.8 });
  scatter(s, w.far, w.flowers, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};
/** 水边：岸上香蒲、石头，水里睡莲。p 是那片水 */
export const shore = (
  s: Plan,
  p: { x: number; z: number; rx: number; rz: number },
  inside: string,
  beside: string,
  much = 1,
) => {
  for (const [u, v, k] of [
    [-0.34, 0.1, 0.68],
    [0.4, -0.22, 0.6],
    [0.08, 0.42, 0.52],
  ].slice(0, Math.round(3 * much)))
    s.set(inside, p.x + u * p.rx, p.z + v * p.rz, { k, roam: 8, on: "water" });
  for (const [a, k] of [
    [205, 0.9],
    [328, 0.76],
    [250, 0.7],
    [176, 0.66],
  ].slice(0, Math.round(4 * much))) {
    const t = ((a + s.of(-14, 14)) * Math.PI) / 180;
    s.seek(beside, p.x + Math.cos(t) * (p.rx + 14), p.z + Math.sin(t) * (p.rz + 12), 12, { k, again: true });
  }
};

/** 围一圈的院子：房子首尾相接，中间一块地，从高一点的地方往里看 */
export const court = (s: Plan, c: Cast & { ring?: string; gap?: number } = {}) => {
  const w = castOf(c),
    gap = c.gap ?? 0,
    n = 18,
    [rx, rz] = [s.of(128, 140), s.of(120, 132)],
    round = Array.from({ length: n + 1 }, (_, i): Pt => {
      const a = ((90 + gap / 2 + ((360 - gap) * i) / n) * Math.PI) / 180;
      return [Math.cos(a) * rx, -74 + Math.sin(a) * rz];
    });
  s.spread(1.55, 1.16);
  s.view = [
    [2.6, 5.4, 7.4],
    [-0.1, 0.3, -1.3],
  ];
  s.draw(c.ring ?? "long-house arcade", round, { k: 0.95, roam: 0, ends: 0 });
  s.draw(
    w.path,
    [
      [6, -74 + rz + 24],
      [14, 110],
      [46, 170],
      [104, 262],
    ],
    { k: 0.92, roam: 10 },
  );
  const mid = s.set(w.mid, -16, -74, { k: 0.86, roam: 14, turn: 20 });
  if (mid) {
    tree(s, w.trees, 40, -108, 12, 0.62);
    s.seek(w.near, -56, -104, 18, { k: 0.72 });
    s.seek("pots pot flower-bed", 30, -40, 16, { k: 0.74 });
  }
  for (const [x, z, k] of [
    [-212, 36, 1.06],
    [226, -190, 1],
    [206, 40, 0.92],
    [-226, -180, 1],
  ])
    tree(s, w.trees, x, z, 16, k);
  twins(s, w.pair, 0.2, 0.78);
  posy(s, w.flowers, 120, 116, 3, 0.9);
  posy(s, w.flowers, -110, 128, 2, 0.8);
  s.seek(w.far, -164, 132, 20, { k: 0.8 });
};
