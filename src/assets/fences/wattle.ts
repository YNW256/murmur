import * as T from "three";
import { dice, lump, place, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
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
import { climbOf, garlands, RARE, tones, windBar } from "./dress";
import { BARE } from "./edging";
import { lieAcross, postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";
import { log, rope } from "./wood";

/* 编条篱：一排细木桩，柳条一前一后地在桩子中间穿过去，编得密密的 */

const TALL = 0.42,
  /** 两根桩子隔多远。一块编好的正好跨两档：前后各绕一回，左右接得上 */ STEP = 0.13,
  R = 0.019,
  ROWS = 8,
  WEAVES = 3,
  STAKES = 4;
const WITHY = "#b48a63";
const inks: [string, string][] = [
  [WITHY, "#d9b48a"],
  [WITHY, "#d9b48a"],
  ["#c4a274", "#e4cb9e"],
  ["#93705c", "#bb977c"],
  ["#a59b8d", "#c9c0b0"],
  ["#a06a55", "#c9937a"],
];
const wood = (v: Values) => tones(str(v, "wood"), str(v, "light"));

export const wattle: Asset = {
  id: "wattle-fence",
  name: "编条篱",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.2,
      max: 0.8,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.3, 0.56],
    },
    {
      t: "num",
      key: "thick",
      name: "木桩多粗",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.5],
    },
    {
      t: "num",
      key: "poke",
      name: "木桩露出多高",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0.2,
      d: 2,
      roam: [0.06, 0.42],
    },
    { t: "num", key: "uneven", name: "高低不齐", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0.1, 1] },
    { t: "num", key: "wave", name: "一起一伏", min: 0, max: 1, step: 0.05, at: 0, d: 2, roam: [-0.6, 1] },
    {
      t: "sel",
      key: "rim",
      name: "收口",
      at: "braid",
      options: [
        ["braid", "拧一道辫子"],
        ["loose", "毛着边"],
      ],
      roam: ["braid", "loose"],
    },
    ...vineKnobs(0, 0.5, RARE),
    { t: "col", key: "wood", name: "枝条", at: WITHY, roam: inks.map((c) => c[0]), tie: "wood" },
    { t: "col", key: "light", name: "朝上的面", at: "#d9b48a", roam: inks.map((c) => c[1]), tie: "wood" },
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["farm", "garden", "village", "wild"], wide: 0.1 },
  pieces: (v) => {
    const tag = `${str(v, "wood")}|${str(v, "light")}`;
    return [
      ...Array.from({ length: STAKES }, (_, i) => ({
        key: `wattle|stake|${i}|${tag}`,
        make(detail: Detail) {
          const l = lump(),
            c = wood(v);
          log(
            {
              r: R,
              h: TALL,
              seed: i * 13 + 5,
              detail: detail === 0 ? 1 : 2,
              colours: { ...c, base: c.shade, light: c.light },
              sunk: 0.1,
              taper: 0.05,
              head: i % 2 ? "slant" : "flat",
            },
            l.solid,
          );
          return l;
        },
      })),
      ...Array.from({ length: WEAVES }, (_, i) => ({
        key: `wattle|weave|${i}|${tag}`,
        make(detail: Detail) {
          const l = lump(),
            r = dice(i * 37 + 9),
            c = wood(v),
            high = TALL,
            rows = detail === 2 ? 5 : ROWS,
            fat = (high / rows) * 0.54,
            n = detail === 0 ? 8 : 4,
            wide = STEP * 2,
            /* 柳条绕桩子：一层从前面过，下一层从后面过 */
            swing = R + fat * 0.6;
          for (let k = 0; k < rows; k++) {
            const side = k % 2 ? 1 : -1,
              y = (high * (k + 0.5)) / rows,
              one = new Solid(),
              hue = r();
            limb(
              {
                path: Array.from({ length: n + 1 }, (_, e) => {
                  const t = e / n;
                  return new T.Vector3(
                    (t - 0.5) * wide,
                    y + (e % n ? r.of(-0.005, 0.005) : 0),
                    Math.cos(t * Math.PI * 2) * swing * side * (detail === 2 ? 0.5 : 1),
                  );
                }),
                radius: () => fat * (0.94 + 0.12 * hue),
                around: [6, 5, 4][detail],
                rows: detail === 0 ? 8 : 4,
                colours: {
                  base: hue < 0.3 ? c.shade : c.base,
                  light: hue < 0.3 ? c.base : c.light,
                  shade: c.shade,
                },
                seed: (i * 9 + k) % 89,
              },
              one,
            );
            l.solid.add(one);
          }
          return l;
        },
      })),
      {
        key: `wattle|braid|${tag}`,
        make(detail) {
          const l = lump(),
            c = wood(v),
            wide = STEP * 2,
            one = new Solid();
          rope(
            {
              path: (t) => new T.Vector3((t - 0.5) * wide, 0, 0),
              fat: 0.0195,
              rows: [14, 8, 2][detail],
              detail,
            },
            one,
          );
          /* 拧法和麻绳一样，颜色换成枝条的 */
          const [a, b] = [new T.Color(c.shade), new T.Color(c.light)],
            lo = new T.Color("#a5835c").r,
            hi = new T.Color("#ead2a5").r;
          for (let k = 0; k < one.ink.length; k += 3) {
            const t = Math.min(1, Math.max(0, (one.ink[k] - lo) / (hi - lo))),
              q = a.clone().lerp(b, t);
            [one.ink[k], one.ink[k + 1], one.ink[k + 2]] = [q.r, q.g, q.b];
          }
          l.solid.add(one);
          return l;
        },
      },
      {
        /* 毛边：几根没剪齐的枝梢翘在外头 */
        key: `wattle|twigs|${tag}`,
        make(detail) {
          const l = lump(),
            r = dice(77),
            c = wood(v);
          if (detail < 2)
            for (let k = 0; k < 3; k++) {
              const x = r.of(-0.1, 0.06),
                q = r() < 0.5 ? 1 : -1;
              limb(
                {
                  path: [
                    new T.Vector3(x, -0.03, q * 0.02),
                    new T.Vector3(x + 0.06, r.of(0, 0.012), q * 0.03),
                    new T.Vector3(x + 0.12, r.of(0.03, 0.07), q * r.of(0.02, 0.045)),
                  ],
                  radius: (t) => 0.0085 * (1 - 0.6 * t),
                  around: 5,
                  rows: 4,
                  cap: true,
                  colours: c,
                  seed: k + 3,
                },
                l.solid,
              );
            }
          else l.solid.add(log({ r: 0.012, h: 0.02, seed: 2, detail: 2, colours: c, sunk: 0 }));
          return l;
        },
      },
      ...garlands(v),
    ];
  },
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      tall = num(v, "tall") * s,
      thick = num(v, "thick") * s,
      uneven = num(v, "uneven"),
      wave = num(v, "wave"),
      poke = num(v, "poke"),
      BRAID = STAKES + WEAVES,
      VINES = BRAID + 2,
      gap = STEP * 4 * s,
      { run, stands, bays } = postsAlong(site, world, {
        gap,
        off: 0.012,
        least: gap * 1.9,
        apart: STEP * 1.2 * s,
        tight: STEP * 1.9 * s,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      climb = climbOf(v),
      stake = (x: number, z: number, level: number, i: number, j: number, big = 1) => {
        const r = luckOf(site.seed + 5, i, j),
          ground = world.height(x, z),
          h = tall * (1.02 + poke * (0.55 + (r() - 0.5) * 1.5 * uneven)) + level - ground,
          k = thick * r.of(0.92, 1.12) * big;
        puts.push({
          piece: Math.floor(r() * STAKES),
          m: place([x, 0, z], r() * 6.28, [k, h / TALL, k], (r() - 0.5) * 0.05, (r() - 0.5) * 0.05),
          tint: r.of(0.92, 1.06),
        });
        blocks.push({ t: "post", x, z, r: Math.max(0.03, R * k), top: h });
      };
    stands.forEach((p, i) => {
      stake(p.x, p.z, world.height(p.x, p.z) + p.lift, i, 0, 1.25);
      feet.push({ x: p.x, z: p.z, rx: R * thick * 1.7, rz: R * thick * 1.7, ...BARE, dark: 0.5 });
    });
    for (const [nth, { a, b, s0 }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        /* 一档里放几块编好的，每块跨两根桩子 */
        n = Math.max(1, Math.round(q.flat / (STEP * 2 * s)));
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [i / n, (i + 1) / n],
          m = q.at((i + 0.5) / n),
          /* 墙头缓缓起伏 */
          h = tall * (1 + 0.2 * wave * Math.sin((s0 + q.flat * (t0 + t1) * 0.5) * 3.1));
        puts.push({
          piece: STAKES + Math.floor(r() * WEAVES),
          m: place(
            [m.x, m.level - m.ground, m.z],
            q.yaw,
            [
              (Math.hypot(q.flat, q.yb - q.ya) / n / (STEP * 2)) * 1.03,
              h / TALL,
              s * within(thick / s, 0.9, 1.4),
            ],
            0,
            Math.atan2(q.yb - q.ya, q.flat),
          ),
          tint: r.of(0.94, 1.06),
        });
        if (str(v, "rim") === "braid")
          puts.push({
            piece: BRAID,
            m: lieAcross(q, {
              from: t0 - 0.004,
              to: t1 + 0.004,
              h0: h + 0.008 * s,
              long: STEP * 2,
              thick: s * 1.1,
            }),
            tint: r.of(0.95, 1.05),
          });
        else if (r() < 0.7)
          puts.push({
            piece: BRAID + 1,
            m: lieAcross(q, { from: t0, to: t1, h0: h, long: STEP * 2, thick: s, roll: 0 }),
            tint: r.of(0.95, 1.05),
          });
        for (const t of i ? [t0, t0 + 0.5 / n] : [t0 + 0.5 / n]) {
          const p = q.at(t);
          stake(p.x, p.z, p.level, nth, Math.round(t * 1000));
        }
      }
      puts.push(
        ...windBar(VINES, {
          ...{ seed: site.seed, i: nth, amount: climb, ground: world.height, k: 1.5 * s },
          a: [stands[a].x, q.ya + 0.86 * tall, stands[a].z],
          b: [stands[b].x, q.yb + 0.86 * tall, stands[b].z],
        }),
      );
      const under = underBay(q, { half: 0.036 * s, top: tall, dark: 0.45 });
      feet.push(...under.feet);
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};

export default wattle;
