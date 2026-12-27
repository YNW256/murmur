import * as T from "three";
import { blend, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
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
import { hoop } from "../props/lanterns";
import { turn } from "../props/turn";
import { ironInk } from "./iron-fence";
import { tones, woodPair } from "./dress";
import { BARE } from "./edging";
import { postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { log, rope } from "./wood";

/* 绳栏：隔得开开的矮桩，粗绳或者铁链一荡一荡地垂着。码头、花坛边上那种 */

const TALL = 0.5,
  R = 0.06,
  SPAN = 0.85,
  FAT = 0.0185,
  HUES = ["#d9705c", "#f0e6d4", "#6f9cb0"];
const wood = (v: Values) =>
  str(v, "post") === "white" ? tones("#e8e1d3", "#faf5ea") : tones(str(v, "wood"), str(v, "cut"));
/** 桩子：锯平的圆木、刷白的系缆桩、铁桩 */
const post = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    kind = str(v, "post");
  if (kind === "log") {
    log(
      {
        r: R,
        h: TALL,
        seed: i * 19 + 6,
        detail,
        colours: wood(v),
        sunk: 0.1,
        taper: 0.03,
        head: i % 2 ? "flat" : "slant",
      },
      l.solid,
    );
    return l;
  }
  const c = kind === "iron" ? ironInk(str(v, "iron")) : { ...wood(v), edge: "#fffaf0" },
    [base, light, shade, edge] = [c.base, c.light, c.shade, c.edge].map(ink),
    band = ink(HUES[2]),
    H = TALL,
    line =
      kind === "iron"
        ? [
            [R * 1.15, -0.06],
            [R * 1.15, 0.045],
            [R * 0.62, 0.075],
            [R * 0.52, H * 0.7],
            [R * 0.92, H * 0.72],
            [R * 0.92, H * 0.76],
            [R * 0.5, H * 0.79],
            [R * 0.95, H * 0.87],
            [R * 0.98, H * 0.94],
            [R * 0.5, H * 1.02],
            [0.0005, H * 1.035],
          ]
        : [
            [R * 1.12, -0.08],
            [R * 1.0, H * 0.3],
            [R * 0.94, H * 0.82],
            [R * 1.16, H * 0.85],
            [R * 1.16, H * 0.93],
            [R * 0.78, H * 1.0],
            [0.0005, H * 1.02],
          ];
  turn(
    {
      steps: line.map(([r, y]) => ({ r, y, edge: detail || kind === "iron" ? 0 : 0.004 })),
      sides: [12, 8, 6][detail],
      rib: 0,
      wobble: kind === "iron" ? 0 : 0.012,
      face: (n, p) => {
        /* 刷白的桩子腰上一道蓝 */
        const own = kind === "white" && p.y > H * 0.86 && p.y < H * 0.93 ? band : base;
        return blend(
          blend(own, light, smooth(0.1, 1, n.y) * 0.8),
          shade,
          smooth(0.12, -0.04, p.y) * 0.4 + smooth(0, -1, n.y) * 0.4,
        );
      },
      edge: () => edge,
      stuff: kind === "iron" ? "plaster" : "wood",
      round: 0.75,
      seed: i + 4,
      detail,
    },
    l.solid,
  );
  return l;
};
/** 垂着的一段，按 SPAN 长做。t 从 0 到 1 */
const dip = (sag: number) => (t: number) =>
  new T.Vector3((t - 0.5) * SPAN, -sag * SPAN * (1 - (2 * t - 1) ** 2), 0);

export const ropeFence: Asset = {
  id: "rope-fence",
  name: "绳栏",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.25,
      max: 0.95,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.38, 0.62],
    },
    {
      t: "num",
      key: "gap",
      name: "立柱隔多远",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 0.85,
      u: "米",
      d: 2,
      roam: [0.68, 1.05],
    },
    {
      t: "num",
      key: "thick",
      name: "立柱多粗",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    {
      t: "sel",
      key: "post",
      name: "桩子",
      at: "log",
      options: [
        ["log", "圆木桩"],
        ["white", "刷白的"],
        ["iron", "铁桩"],
      ],
      roam: ["iron", "white", "log", "log"],
    },
    {
      t: "sel",
      key: "line",
      name: "拉着什么",
      at: "rope",
      options: [
        ["rope", "粗麻绳"],
        ["float", "串着浮球的绳"],
        ["chain", "铁链"],
      ],
      roam: ["rope", "chain", "float", "rope"],
    },
    { t: "num", key: "rows", name: "几道横木", min: 1, max: 3, step: 1, at: 1, d: 0, roam: [0.6, 2.7] },
    {
      t: "num",
      key: "sag",
      name: "绳子垂多少",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.16,
      d: 2,
      roam: [0.07, 0.24],
    },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0, 0.8] },
    ...woodPair("cut", "锯口"),
    when(
      "post",
      ["iron"],
      { t: "col", key: "iron", name: "铁", at: "#6b6d72", roam: ["#6b6d72", "#5f7268", "#8d7462"] },
      { key: "line", is: ["chain"] },
    ),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["coast", "town", "garden"], wide: 0.1 },
  pieces: (v) => {
    const kind = str(v, "post"),
      sag = num(v, "sag"),
      line = str(v, "line"),
      ink3 = kind === "iron" ? str(v, "iron") : kind === "white" ? "" : `${str(v, "wood")}|${str(v, "cut")}`;
    return [
      ...[0, 1, 2, 3].map((i) => ({
        key: `rope-fence|post|${i}|${kind}|${ink3}`,
        make: (d: Detail) => post(v, i, d),
      })),
      {
        key: `rope-fence|line|${line}|${sag}|${line === "chain" ? str(v, "iron") : ""}`,
        make(detail) {
          const l = lump(),
            path = dip(sag);
          if (line === "chain") {
            /* 一环扣一环，一个横一个竖 */
            const c = ironInk(str(v, "iron")),
              n = detail === 2 ? 11 : 17,
              one = hoop(0.022, 0.0068, c, 3, detail === 0 ? 1 : 2);
            for (let k = 0; k < n; k++) {
              const t = (k + 0.5) / n,
                p = path(t),
                g = path(Math.min(1, t + 0.01)).sub(path(Math.max(0, t - 0.01)));
              l.solid.add(
                one,
                new T.Matrix4()
                  .makeTranslation(p.x, p.y, 0)
                  .multiply(new T.Matrix4().makeRotationZ(Math.atan2(g.y, g.x)))
                  .multiply(new T.Matrix4().makeRotationX((k % 2) * (Math.PI / 2) + 0.35))
                  .multiply(new T.Matrix4().makeScale((SPAN / n / 0.044) * 1.32, 1, 1)),
              );
            }
            return l;
          }
          rope({ path, fat: FAT * (line === "float" ? 0.6 : 1), rows: [26, 14, 6][detail], detail }, l.solid);
          if (line === "float")
            for (let k = 0; k < 7; k++) {
              const t = (k + 0.5) / 7,
                p = path(t),
                g = path(t + 0.01).sub(path(t - 0.01)),
                c = ink(HUES[k % 3]),
                up = blend(c, ink("#fff6e6"), 0.4),
                deep = blend(c, ink("#4c4358"), 0.3),
                one = new Solid();
              turn(
                {
                  steps: [
                    [0.006, -0.036],
                    [0.022, -0.028],
                    [0.032, 0],
                    [0.022, 0.028],
                    [0.006, 0.036],
                  ].map(([r, y]) => ({ r, y, edge: 0 })),
                  sides: [10, 7, 5][detail],
                  rib: 0,
                  wobble: 0,
                  face: (n) => blend(blend(c, up, Math.max(0, -n.x) * 0.8), deep, Math.max(0, n.x) * 0.7),
                  edge: () => up,
                  stuff: "plaster",
                  round: 0.85,
                  seed: k,
                  detail,
                },
                one,
              );
              l.solid.add(
                one,
                new T.Matrix4()
                  .makeTranslation(p.x, p.y, 0)
                  .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2 + Math.atan2(g.y, g.x))),
              );
            }
          return l;
        },
      },
      {
        /* 桩子上绕的那一圈 */
        key: `rope-fence|tie|${line}|${line === "chain" ? str(v, "iron") : ""}`,
        make(detail) {
          const l = lump(),
            k = R * (str(v, "post") === "iron" ? 0.66 : 1) + FAT * 0.3;
          if (line === "chain") {
            const c = ironInk(str(v, "iron"));
            for (const q of [0, Math.PI])
              l.solid.add(
                hoop(0.017, 0.006, c, 3, detail),
                place([Math.cos(q) * (R * 0.95), 0, 0], 0, 1, 0, Math.PI / 2),
              );
            return l;
          }
          for (const y of detail === 2 ? [0] : [-0.013, 0.013])
            rope(
              {
                path: (t) =>
                  new T.Vector3(
                    Math.cos(t * Math.PI * 2) * k,
                    y + Math.sin(t * 6.283) * 0.004,
                    Math.sin(t * Math.PI * 2) * k,
                  ),
                fat: FAT * (line === "float" ? 0.62 : 0.78),
                rows: [16, 10, 7][detail],
                closed: true,
                detail,
              },
              l.solid,
            );
          return l;
        },
      },
    ];
  },
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      thick = num(v, "thick") * s,
      tall = num(v, "tall") * s,
      gap = num(v, "gap") * s,
      n = num(v, "rows"),
      lean = num(v, "lean"),
      sag = num(v, "sag"),
      { run, stands, bays } = postsAlong(site, world, {
        gap,
        off: 0.05,
        least: gap * 0.95,
        apart: gap * 0.5,
        short: gap * 1.2,
        tight: R * thick * 3.4,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      /* 每一道拴在几成高 */
      at = (i: number) => (n === 1 ? 0.78 : 0.42 + (0.4 * i) / (n - 1)),
      iron = str(v, "post") === "iron",
      ties = stands.map((p, i) => {
        const r = luckOf(site.seed + 5, i),
          h = tall * r.of(0.94, 1.06) + p.lift,
          k = thick * r.of(0.94, 1.07),
          turnBy = r() * 6.28,
          tilt: [number, number] = iron ? [0, 0] : [(r() - 0.5) * 0.12 * lean, (r() - 0.5) * 0.12 * lean];
        puts.push({
          piece: Math.floor(r() * 4),
          m: place([p.x, 0, p.z], turnBy, [k, h / TALL, k], ...tilt),
          tint: r.of(0.94, 1.05),
        });
        feet.push({ x: p.x, z: p.z, rx: R * k * 1.08, rz: R * k * 1.08, ...BARE, dark: 0.55 });
        blocks.push({ t: "post", x: p.x, z: p.z, r: R * k, top: h });
        for (let j = 0; j < n; j++)
          puts.push({
            piece: 5,
            m: place([p.x, h * at(j), p.z], p.yaw, [k, within(thick, 0.8, 1.4), k]),
            tint: r.of(0.95, 1.05),
          });
        return { h, k };
      });
    for (const [nth, { a, b }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        out = R * 0.92 * (iron ? 0.7 : 1),
        t0 = (out * ties[a].k) / q.flat,
        t1 = 1 - (out * ties[b].k) / q.flat;
      if (t1 - t0 < 0.1) continue;
      for (let j = 0; j < n; j++) {
        const [p, e, m] = [q.at(0), q.at(1), q.at((t0 + t1) / 2)],
          y0 = p.ground + ties[a].h * at(j),
          y1 = e.ground + ties[b].h * at(j),
          flat = q.flat * (t1 - t0),
          k = flat / SPAN,
          fat = within(thick, 0.75, 1.4),
          /* 最下面一道别拖到地上 */
          low = Math.min(1, ((ties[a].h * at(j) - 0.09 * s) / Math.max(0.01, sag * flat)) * 1);
        puts.push({
          piece: 4,
          m: place(
            [m.x, (y0 + y1) / 2 - m.ground, m.z],
            q.yaw,
            [k, Math.max(0.2, k * low * r.of(0.9, 1.1)), fat],
            0,
            Math.atan2(y1 - y0, flat),
          ),
          tint: r.of(0.95, 1.05),
        });
      }
      const under = underBay(q, { half: 0.03 * s, top: tall * 0.6, dark: 0.06, bare: 0, lush: -0.2 });
      blocks.push(...under.blocks);
    }
    return { puts, feet, blocks, skirt: { around: feet, posts: run.nodes } };
  },
};

export default ropeFence;
