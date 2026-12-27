import * as T from "three";
import { blend, ink, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import {
  num,
  str,
  when,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { hoop, rod, scroll } from "../props/lanterns";
import { METAL, metalLook } from "../props/parts";
import { stoneBall } from "../props/round";
import { turn } from "../props/turn";
import { climbOf, garlands, RARE, windBar } from "./dress";
import { BARE } from "./edging";
import { block, pillow, type StoneTone } from "./hew";
import { lieAcross, pillarsAt, postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";

/* 铁艺围栏：细铁条一根根立着，两三道横档，隔一段一根柱子 */

const TALL = 0.62,
  LONG = 0.5,
  CURB = 0.3,
  R = 0.0102,
  STONES: StoneTone = { base: "#bfb3a6", light: "#d6cabb", shade: "#928b90", edge: "#ded2c2" };
/** 铁的颜色跟着一个主色走 */
export const ironInk = (base: string) => ({
  ...METAL,
  base,
  light: "#" + blend(ink(base), ink("#fff3de"), 0.3).getHexString(),
  shade: "#" + blend(ink(base), ink("#3d3a4c"), 0.42).getHexString(),
  edge: "#" + blend(ink(base), ink("#fff3de"), 0.46).getHexString(),
});
type Tip = "spear" | "ball" | "leaf" | "none";
/** 一根立着的铁条，头上带尖。从 y=0 到 TALL */
const picket = (tip: Tip, iron: string, detail: Detail) => {
  const l = lump(),
    look = metalLook(TALL, 0, 3, ironInk(iron)),
    sides = [6, 5, 4][detail],
    h = tip === "none" ? TALL : TALL - 0.062,
    steps =
      tip === "spear"
        ? [
            [R * 2, h + 0.004],
            [R * 2, h + 0.012],
            [R * 1.1, h + 0.017],
            [R * 2.5, h + 0.03],
            [0.0004, TALL],
          ]
        : tip === "ball"
          ? [
              [R * 1.3, h + 0.01],
              [R * 2.4, h + 0.02],
              [R * 2.8, h + 0.036],
              [R * 1.9, h + 0.052],
              [0.0004, h + 0.06],
            ]
          : tip === "leaf"
            ? [
                [R * 1.7, h + 0.006],
                [R * 0.9, h + 0.014],
                [R * 2.9, h + 0.032],
                [R * 2.1, h + 0.05],
                [0.0004, TALL + 0.004],
              ]
            : [[0.0004, TALL + 0.001]];
  turn(
    {
      steps: [{ r: R, y: -0.06 }, { r: R, y: h }, ...steps.map(([r, y]) => ({ r, y }))].map((q) => ({
        ...q,
        edge: 0,
      })),
      sides,
      rib: 0,
      wobble: 0,
      /* 枪尖和叶子是扁的 */
      bend: (p, k) => {
        if (k > 2 && tip !== "ball" && tip !== "none") p.z *= 0.6;
      },
      face: look.face,
      edge: look.edge!,
      stuff: "plaster",
      round: tip === "ball" ? 0.7 : 0.35,
      seed: 3,
      detail,
    },
    l.solid,
  );
  return l;
};
/** 扁铁横档 */
const rail = (iron: string, detail: Detail) => {
  const l = lump(),
    c = ironInk(iron),
    one = new Solid();
  turn(
    {
      steps: [
        { r: 0.02, y: -LONG / 2 },
        { r: 0.02, y: LONG / 2 },
      ],
      sides: 4,
      rib: detail === 2 ? 0 : 0.0025,
      spin: Math.PI / 4,
      wobble: 0,
      bend: (p) => {
        p.x *= 0.62;
      },
      face: (n) =>
        blend(
          blend(ink(c.base), ink(c.light), Math.max(0, -n.x) * 0.7),
          ink(c.shade),
          Math.max(0, n.x) * 0.7,
        ),
      edge: () => ink(c.edge),
      stuff: "plaster",
      round: 0,
      seed: 4,
      detail,
    },
    one,
  );
  l.solid.add(one, new T.Matrix4().makeRotationZ(Math.PI / 2));
  return l;
};
/** 两根铁条中间的花：一个圆环，或者一对背靠背的卷。做成一米宽，摆的时候按格子缩 */
const deco = (kind: string, iron: string, detail: Detail) => {
  const l = lump(),
    c = ironInk(iron);
  if (kind === "ring") {
    l.solid.add(hoop(0.4, 0.085, c, 3, detail), new T.Matrix4());
    return l;
  }
  for (const s of [1, -1] as const) {
    rod(
      scroll(0, 0.02, 0.24, s > 0 ? -1 : 1, s > 0 ? Math.PI : 0, 1.1),
      0.075,
      c,
      { detail, seed: 5, rows: 16, tip: 0.8 },
      l.solid,
    );
    rod(
      scroll(0, -0.02, 0.24, s > 0 ? 1 : -1, s > 0 ? Math.PI : 0, 1.1),
      0.075,
      c,
      { detail, seed: 6, rows: 16, tip: 0.8 },
      l.solid,
    );
  }
  return l;
};
/** 柱子：铁的细高，顶上一颗圆球；石墩的矮胖，压一块帽石 */
const post = (kind: string, iron: string, stone: string, detail: Detail) => {
  const l = lump();
  if (kind === "stone") {
    const c = { ...STONES, base: stone, light: "#" + blend(ink(stone), ink("#fff3df"), 0.34).getHexString() },
      one = (w: number, y0: number, y1: number, seed: number) =>
        l.solid.add(
          block(
            { half: [w, (y1 - y0) / 2, w], knocks: [7, 4, 0][detail], depth: 0.008, weigh: pillow, seed },
            c,
            { bevel: detail === 2 ? 0 : 0.0045, foot: 0.3 },
          ),
          place([0, (y0 + y1) / 2, 0], (seed % 3) * 0.02 - 0.02),
        );
    one(0.092, -0.08, 0.13, 3);
    one(0.077, 0.125, TALL * 0.56, 4);
    one(0.075, TALL * 0.555, TALL * 1.02, 5);
    one(0.1, TALL * 1.015, TALL * 1.015 + 0.045, 6);
    stoneBall({ at: [0, TALL * 1.015 + 0.04, 0], r: 0.052, colours: c, seed: 7, detail }, l.solid);
    return l;
  }
  const look = metalLook(TALL, 0.002, 7, ironInk(iron)),
    H = TALL * 1.08;
  turn(
    {
      steps: [
        [0.036, -0.06],
        [0.036, 0.05],
        [0.024, 0.066],
        [0.022, H * 0.93],
        [0.034, H * 0.94],
        [0.034, H * 0.965],
        [0.013, H * 0.975],
        [0.013, H * 0.99],
      ].map(([r, y]) => ({ r: r * 1.2, y })),
      sides: detail === 2 ? 4 : 8,
      rib: 0.002,
      spin: Math.PI / 8,
      wobble: 0,
      face: look.face,
      edge: look.edge!,
      stuff: "plaster",
      round: 0.2,
      seed: 8,
      detail,
    },
    l.solid,
  );
  turn(
    {
      steps: [
        [0.013, H * 0.985],
        [0.03, H * 0.99 + 0.012],
        [0.036, H * 0.99 + 0.034],
        [0.026, H * 0.99 + 0.057],
        [0.009, H * 0.99 + 0.068],
        [0.0004, H * 0.99 + 0.086],
      ].map(([r, y]) => ({ r, y, edge: 0 })),
      sides: [11, 8, 5][detail],
      rib: 0,
      wobble: 0,
      face: look.face,
      edge: look.edge!,
      stuff: "plaster",
      round: 0.85,
      seed: 9,
      detail,
    },
    l.solid,
  );
  return l;
};
const STONE = "#bfb3a6";
const tips = (v: Values) => str(v, "tip") as Tip;

export const ironFence: Asset = {
  id: "iron-fence",
  name: "铁艺围栏",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.35,
      max: 1.2,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.5, 0.84],
    },
    {
      t: "num",
      key: "gap",
      name: "立柱隔多远",
      min: 0.45,
      max: 1.6,
      step: 0.05,
      at: 0.95,
      u: "米",
      d: 2,
      roam: [0.75, 1.2],
    },
    {
      t: "sel",
      key: "tip",
      name: "铁条头",
      at: "spear",
      options: [
        ["spear", "枪尖"],
        ["ball", "圆球"],
        ["leaf", "叶尖"],
        ["none", "平的"],
      ],
      roam: ["ball", "spear", "spear", "none", "leaf"],
    },
    {
      t: "sel",
      key: "deco",
      name: "花样",
      at: "ring",
      options: [
        ["none", "没有"],
        ["ring", "一排圆环"],
        ["scroll", "一排卷花"],
      ],
      roam: ["none", "ring", "scroll"],
    },
    {
      t: "sel",
      key: "post",
      name: "立柱",
      at: "iron",
      options: [
        ["iron", "铁柱"],
        ["stone", "石墩"],
      ],
      roam: ["iron", "iron", "stone"],
    },
    {
      t: "sel",
      key: "curb",
      name: "底下",
      at: "none",
      options: [
        ["none", "直接插土里"],
        ["stone", "一道矮石台"],
      ],
      roam: ["stone", "none", "none"],
    },
    {
      t: "num",
      key: "slit",
      name: "缝多宽",
      min: 0.045,
      max: 0.14,
      step: 0.005,
      at: 0.078,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.06, 0.1],
    },
    { t: "num", key: "wave", name: "一起一伏", min: 0, max: 1, step: 0.05, at: 0, d: 2, roam: [-0.6, 1] },
    {
      t: "col",
      key: "iron",
      name: "铁",
      at: "#5f7268",
      roam: ["#5f7268", "#8d7462", "#5f7268", "#e6dfd0", "#666a72"],
    },
    when(
      "post",
      ["stone"],
      { t: "col", key: "stone", name: "石头", at: STONE, roam: [STONE, STONE, "#cbb894", "#adb0b0"] },
      { key: "curb", is: ["stone"] },
    ),
    ...vineKnobs(0, 0.5, RARE),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["town", "garden", "festival"], wide: 0.12 },
  pieces: (v) => {
    const iron = str(v, "iron"),
      stone = str(v, "stone");
    return [
      { key: `iron|bar|${tips(v)}|${iron}`, make: (d) => picket(tips(v), iron, d) },
      { key: `iron|rail|${iron}`, make: (d) => rail(iron, d) },
      {
        key: `iron|post|${str(v, "post")}|${str(v, "post") === "stone" ? stone : iron}`,
        make: (d) => post(str(v, "post"), iron, stone, d),
      },
      { key: `iron|deco|${str(v, "deco")}|${iron}`, make: (d) => deco(str(v, "deco"), iron, d) },
      ...[0, 1].map((i) => ({
        key: `iron|curb|${i}|${stone}`,
        make(detail: Detail) {
          const l = lump(),
            half: V3 = [CURB / 2, 0.085, 0.058];
          block(
            { half, knocks: [7, 4, 0][detail], depth: 0.008, weigh: pillow, seed: i * 5 + 21 },
            { ...STONES, base: stone, light: "#" + blend(ink(stone), ink("#fff3df"), 0.34).getHexString() },
            { bevel: 0, foot: 0.3 },
            l.solid,
          );
          return l;
        },
      })),
      ...garlands(v),
    ];
  },
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      tall = num(v, "tall") * s,
      slit = num(v, "slit") * s,
      kind = str(v, "post"),
      curb = str(v, "curb") === "stone" ? 0.07 * s : 0,
      fancy = str(v, "deco") !== "none",
      wave = num(v, "wave"),
      wide = (kind === "stone" ? 0.077 : 0.026) * s,
      { run, stands, bays } = postsAlong(site, world, {
        gap: site.over ? 9 : num(v, "gap") * s,
        off: site.over ? 9 : 0.02,
        least: site.over ? 0 : num(v, "gap") * s * 0.95,
        /* 两个拐角离得比半扇还近，只留拐得厉害的那个 */
        apart: num(v, "gap") * s * 0.5,
        short: site.over ? 0 : num(v, "gap") * s * 1.2,
        tight: 0.2 * s,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      climb = site.over ? 0 : climbOf(v);
    const up = pillarsAt({ stands, bays }, num(v, "gap") * s, { start: v.joinStart, end: v.joinEnd });
    if (!site.over)
      stands.forEach((p, i) => {
        if (!up[i]) return;
        const r = luckOf(site.seed + 5, i),
          k = kind === "stone" ? s : s * 1.02;
        puts.push({
          piece: 2,
          m: place([p.x, 0, p.z], p.yaw, [k, (tall * r.of(0.99, 1.01) + p.lift) / TALL, k]),
          tint: r.of(0.96, 1.04),
        });
        const half = (kind === "stone" ? 0.095 : 0.045) * s;
        feet.push({ x: p.x, z: p.z, rx: half, rz: half, yaw: p.yaw, ...BARE, dark: 0.5 });
        blocks.push({ t: "post", x: p.x, z: p.z, r: half, top: tall * 1.1 });
      });
    for (const [nth, { a, b, s0 }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        /* 没立柱子的那一头，铁条接着往下排 */
        [w0, w1] = [a, b].map((e) => (up[e] || site.over ? wide : 0)),
        room = q.flat - w0 - w1;
      if (room < 0.04) continue;
      const n = Math.max(1, Math.round(room / slit)),
        cell = room / n,
        at = (d: number) => (w0 + d) / q.flat,
        /* 一拱一拱的，或者平的 */
        crest = (t: number) =>
          tall *
          (1 + 0.22 * wave * (Math.abs(Math.sin(((s0 + q.flat * t) / (num(v, "gap") * s)) * Math.PI)) - 0.5)),
        lines = [0.16 + curb / tall, fancy ? 0.68 : 0.82, ...(fancy ? [0.84] : [])];
      for (const f of lines)
        puts.push({
          piece: 1,
          m: lieAcross(q, { h0: f * tall, long: LONG, thick: s }),
          tint: r.of(0.96, 1.03),
        });
      for (let i = 0; i < n; i++) {
        const t = at(cell * (i + 0.5)),
          p = q.at(t),
          h = crest(t) + p.level - p.ground;
        puts.push({
          piece: 0,
          m: place([p.x, 0, p.z], q.yaw, [s, h / TALL, s]),
          tint: luckOf(site.seed + 37, nth, i).of(0.95, 1.05),
        });
        if (fancy && i + 1 < n) {
          const e = at(cell * (i + 1)),
            m = q.at(e),
            k = Math.min(cell, tall * 0.15);
          puts.push({
            piece: 3,
            m: place(
              [m.x, m.level + 0.76 * tall - m.ground, m.z],
              q.yaw,
              [k, k, k * 0.9],
              0,
              Math.atan2(q.yb - q.ya, q.flat),
            ),
          });
        }
      }
      if (curb) {
        const m = Math.max(1, Math.round(room / (CURB * s)));
        for (let i = 0; i < m; i++) {
          const e = luckOf(site.seed + 41, nth, i);
          puts.push({
            piece: 4 + Math.floor(e() * 2),
            m: lieAcross(q, {
              from: at((room * i) / m),
              to: at((room * (i + 1)) / m) - 0.004,
              h0: 0,
              long: CURB,
              thick: s,
            }),
            tint: e.of(0.94, 1.05),
          });
        }
      }
      puts.push(
        ...windBar(6, {
          ...{ seed: site.seed, i: nth, amount: climb, ground: world.height, k: 1.2 * s },
          a: [stands[a].x, q.ya + 0.8 * tall, stands[a].z],
          b: [stands[b].x, q.yb + 0.8 * tall, stands[b].z],
        }),
      );
      if (site.over) continue;
      const under = underBay(q, {
        half: curb ? 0.055 * s : 0.03 * s,
        top: tall * 0.95,
        dark: curb ? 0.45 : 0.18,
      });
      feet.push(...under.feet);
      blocks.push(...under.blocks);
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};

export default ironFence;
