import { loose, rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Values,
} from "../../engine/things/types";
import { count, metres } from "../houses/common";
import { flat, loft, slab, timber, vec, wooden, type XY } from "../houses/slab";
import { stoneInk, woodInk } from "../houses/wall";
import { metalLook } from "../props/parts";
import { turn } from "../props/turn";
import { LOOKS, looks, pole, potted, stand } from "./common";
import { stone } from "../../engine/kit/stone";
import { creep, vine } from "../fences/vine";
import { runner } from "../props/extras";
import { honey } from "../props/homes";
import { hat } from "../props/picnic";
import { star } from "../winter/festive";

/* 立着的几样：邮筒、风向标、木梯 */

/** 数会换多远 */
const wander = (k: Knob, roam: [number, number]): Knob => ({ ...k, roam }) as Knob;
/** 颜色还会是哪几种 */
const hues = (key: string, name: string, at: string, roam: string[], tie?: string): Knob => ({
  t: "col",
  key,
  name,
  at,
  roam,
  tie,
});
const POSTS = ["#b98462", "#b98462", "#a9907a", "#8f6a54", "#cda57c"];

/** 一颗小圆球：木球、铜把手 */
export const knob = (
  into: Solid,
  at: V3,
  r: number,
  base: string,
  stuff: "wood" | "plaster" | "glow",
  detail: Detail,
  seed = 1,
) => {
  const c = ink(base),
    light = blend(c, ink("#fff0d2"), 0.45),
    deep = blend(c, ink("#5d4350"), 0.35),
    one = new Solid();
  turn(
    {
      steps: [
        [0.001, -1],
        ...(detail === 2
          ? [[1, 0]]
          : [
              [0.62, -0.8],
              [1, -0.25],
              [0.96, 0.35],
              [0.56, 0.86],
            ]),
        [0.001, 1],
      ].map(([a, y]) => ({ r: a * r, y: y * r, edge: 0 })),
      sides: [9, 7, 5][detail],
      rib: 0,
      wobble: 0.02,
      face: (n) => blend(blend(c, light, smooth(0, 1, n.y) * 0.8), deep, smooth(0, -1, n.y) * 0.6),
      edge: () => light,
      stuff,
      round: 0.7,
      seed,
      detail: detail === 2 ? 2 : 1,
    },
    one,
  );
  into.add(one, place(at));
};

/* ---------- 邮筒 ---------- */
/** 颜色偏青偏蓝：暗处就往冷里走 */
const coolish = (c: T.Color) => {
  const { h, s } = c.getHSL({ h: 0, s: 0, l: 0 });
  return h > 0.17 && h < 0.9 && s > 0.03;
};
/** 街边的圆筒邮筒：一圈底座、直筒身子、宽檐圆帽，正面一条投信口、一块小白牌 */
const pillarBox = (
  into: Solid,
  o: {
    R: number;
    H: number;
    red: T.Color;
    light: T.Color;
    edge: T.Color;
    deep: T.Color;
    letter: boolean;
    seed: number;
    detail: Detail;
  },
) => {
  const { R, H, detail } = o,
    plain = detail === 2;
  turn(
    {
      steps: [
        { r: R * 1.12, y: -0.04 },
        { r: R * 1.12, y: H * 0.07 },
        { r: R * 1.0, y: H * 0.1, edge: 0.003 },
        { r: R * 0.98, y: H * 0.78, edge: 0 },
        { r: R * 1.0, y: H * 0.86, edge: 0.003 },
        { r: R * 1.2, y: H * 0.875 },
        { r: R * 1.2, y: H * 0.925 },
        { r: R * 0.92, y: H * 0.99, edge: 0 },
        { r: R * 0.45, y: H * 1.035, edge: 0, rib: 0 },
        { r: 0, y: H * 1.045 },
      ],
      sides: plain ? 8 : 14,
      rib: 0.002,
      wobble: 0.006,
      face: (n, p, luck) =>
        blend(
          blend(o.red, o.light, smooth(0.1, 1, n.y) * 0.75),
          o.deep,
          smooth(0.1, -0.7, n.y) * 0.6 + smooth(H * 0.3, 0, p.y) * 0.3,
        ).multiplyScalar(0.97 + luck * 0.06),
      edge: () => o.edge,
      open: (p) => 0.6 + 0.4 * smooth(0, 0.12, p.y),
      stuff: "plaster",
      round: 0.6,
      seed: o.seed,
      detail,
    },
    into,
  );
  if (plain) return;
  const plate = (y: number, w: number, h: number, c: T.Color, from: number, thick: number) =>
    slab(into, flat([0, y, R * 0.975], 0), {
      stuff: "plaster",
      face: c,
      edge: blend(c, ink("#ffffff"), 0.4),
      side: blend(c, ink("#6b4a52"), 0.35),
      rim: [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h],
      ],
      from,
      thick,
      bevel: thick > 0.006 ? 0.0025 : 0,
    });
  plate(H * 0.72, R * 0.5, 0.017, o.light, -0.006, 0.016);
  plate(H * 0.717, R * 0.4, 0.0065, ink("#5e3540"), 0.008, 0.0035);
  plate(H * 0.5, R * 0.36, H * 0.075, ink("#fff3dc"), -0.004, 0.01);
  for (const [y, w] of [
    [0.528, 0.24],
    [0.505, 0.27],
    [0.482, 0.18],
  ])
    plate(H * y, R * w, 0.0028, ink("#c9a98f"), 0.005, 0.0022);
  if (o.letter) {
    const one = new Solid(),
      paper = ink("#fff4e0");
    slab(one, flat([0, 0, 0], 0), {
      stuff: "plaster",
      face: paper,
      edge: ink("#ffffff"),
      side: blend(paper, ink("#c9a98f"), 0.4),
      rim: [
        [-R * 0.3, -0.004],
        [R * 0.3, -0.004],
        [R * 0.3, 0.05],
        [-R * 0.3, 0.05],
      ],
      thick: 0.005,
      bevel: 0.0012,
      back: true,
    });
    into.add(one, place([R * 0.05, H * 0.717, R * 0.985], 0.1, 1, 0.5, -0.07));
  }
};
export const mailbox: Asset = {
  id: "mailbox",
  name: "邮筒",
  group: "yard",
  place: "point",
  span: 0.35,
  deal: 16,
  staging: { as: ["near", "pair"], mood: ["village", "garden", "town", "winter", "coast"], wide: 0.25 },
  knobs: [
    wander(metres("tall", "多高", 0.4, 1.3, 0.76, 0.02), [0.62, 0.92]),
    {
      t: "sel",
      key: "make",
      name: "哪种邮筒",
      at: "arch",
      options: [
        ["arch", "圆顶的箱子"],
        ["house", "小房子"],
        ["pillar", "落地的圆筒"],
      ],
      roam: ["arch", "arch", "house", "pillar"],
    },
    wander(metres("long", "箱子多长", 0.18, 0.6, 0.4, 0.01), [0.32, 0.44]),
    wander(metres("wide", "箱子多宽", 0.12, 0.4, 0.23, 0.01), [0.2, 0.27]),
    wander(metres("high", "箱子多高", 0.12, 0.4, 0.235, 0.01), [0.2, 0.27]),
    wander(metres("post", "柱子多粗", 0.04, 0.16, 0.1, 0.002), [0.07, 0.11]),
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: [0, 0.8] },
    { t: "tog", key: "flag", name: "小旗子竖着", at: true, roam: 0.6 },
    { t: "tog", key: "letter", name: "露出一封信", at: true, roam: 0.6 },
    {
      t: "sel",
      key: "extra",
      name: "添点什么",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["ivy", "柱上爬着藤"],
        ["parcel", "脚下一只包裹"],
        ["flowers", "脚下一盆花"],
      ],
      roam: ["none", "ivy", "parcel", "flowers"],
    },
    hues(
      "paint",
      "箱子",
      "#d0705f",
      ["#d0705f", "#8fae9b", "#8aa6bf", "#e4b563", "#ead9bd", "#c98a86", "#d0705f", "#7f9a86"],
      "box",
    ),
    hues(
      "flagInk",
      "旗子",
      "#f0c15d",
      ["#f0c15d", "#e07a62", "#f0c15d", "#cf6f5d", "#d0705f", "#f3e3c4", "#f3e3c4", "#f0c15d"],
      "box",
    ),
    hues("wood", "木头", "#b98462", POSTS),
  ],
  pieces: (v) =>
    looks("mailbox", { ...v, lean: 0 }, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        H = num(v, "tall"),
        L = num(v, "long"),
        W = num(v, "wide") / 2,
        B = Math.min(num(v, "high"), H * 0.6),
        P = num(v, "post"),
        wood = woodInk(str(v, "wood")),
        y0 = H - B,
        red = ink(str(v, "paint")),
        light = blend(red, ink("#ffd9c4"), 0.38),
        edge = blend(red, ink("#ffe6d6"), 0.55),
        deep = blend(red, ink(coolish(red) ? "#48506b" : "#6b3347"), 0.35),
        make = str(v, "make"),
        extra = str(v, "extra"),
        gable = make === "house",
        flowers = ["#f3b0ba", "#f3cf7a", "#fff1e0", "#c9a7dc"][i];
      if (extra === "flowers")
        potted(l, vec((i % 2 ? 1 : -1) * 0.13, -0.004, 0.09), 1.15, flowers, i * 5 + 3, detail);
      else if (extra === "parcel") {
        /* 牛皮纸包裹，十字捆着绳 */
        const [x, z] = [(i % 2 ? 1 : -1) * 0.15, 0.1],
          kraft = { base: "#c9a176", light: "#e3c49b", shade: "#97755a" },
          m = place([x, 0, z], 0.5 + i),
          one = new Solid();
        timber(one, [vec(-0.075, 0.045, 0), vec(0.075, 0.045, 0)], {
          wide: 0.11,
          tall: 0.1,
          colours: kraft,
          seed: i + 60,
          bevel: 0.006,
        });
        for (const [a, b, w, t] of [
          [vec(-0.0765, 0.046, 0), vec(0.0765, 0.046, 0), 0.012, 0.1045],
          [vec(-0.006, 0.046, 0), vec(0.006, 0.046, 0), 0.1145, 0.1045],
        ] as [T.Vector3, T.Vector3, number, number][])
          timber(one, [a, b], {
            wide: w,
            tall: t,
            colours: { base: "#e8d6b0", light: "#f8ecd0", shade: "#b89f7c" },
            seed: 3,
            bevel: 0,
          });
        into.add(one, m);
      } else if (extra === "ivy" && make !== "pillar")
        for (const [u, long, seed] of [
          [0, y0 * 0.8, 3],
          [0.1, y0 * 0.5, 8],
        ])
          vine(
            l,
            {
              grips: creep(
                (a, q) => {
                  const e = 0.55 + a / (P * 0.6);
                  return q > y0 * 0.84
                    ? undefined
                    : {
                        p: vec(Math.sin(e) * P * 0.6, q, Math.cos(e) * P * 0.6),
                        n: vec(Math.sin(e), 0, Math.cos(e)),
                      };
                },
                { u, v: 0.01, heading: 1.2, length: long, wander: 0.2, seed: i * 7 + seed },
              ),
              dense: 0.85,
              shoots: 0,
              thick: 0.006,
              seed: i + seed,
              detail,
            },
            {
              leaf: 0.062,
              ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
              bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
              bloom: 0.4,
              petal: flowers,
            },
          );
      if (make === "pillar") {
        pillarBox(into, {
          R: W * 0.86,
          H: H * 0.86,
          red,
          light,
          edge,
          deep,
          letter: on(v, "letter"),
          seed: i,
          detail,
        });

        return;
      }

      timber(into, [vec(0, -0.12, 0), vec(0, y0 - 0.01, 0)], {
        wide: P,
        tall: P,
        colours: wood,
        seed: i + 1,
        bevel: 0.009,
      });
      timber(into, [vec(0, y0 - 0.016, -L * 0.42), vec(0, y0 - 0.016, L * 0.42)], {
        wide: W * 1.75,
        tall: 0.03,
        colours: wood,
        seed: i + 2,
        bevel: 0.006,
      });
      /* 两根斜撑 */
      for (const s of [1, -1])
        timber(into, [vec(0, y0 - 0.17 * (L / 0.38), s * P * 0.3), vec(0, y0 - 0.03, s * L * 0.33)], {
          wide: P * 0.55,
          tall: P * 0.55,
          colours: wood,
          seed: i + 5 + s,
          bevel: 0.006,
        });
      /* 箱子：平底、圆顶的一截，几个大面 */
      const arcs = plain ? 4 : 8,
        rise = Math.min(W, B * 0.62),
        ring: XY[] = [[W, y0]];
      if (gable) ring.push([W, y0 + B * 0.6], [0, y0 + B], [-W, y0 + B * 0.6]);
      else
        for (let k = 0; k <= arcs; k++) {
          const a = (k / arcs) * Math.PI;
          ring.push([Math.cos(a) * W, y0 + B - rise + Math.sin(a) * rise]);
        }
      ring.push([-W, y0]);
      if (gable) {
        /* 小房子：两片大一圈的屋顶板，颜色跟着木头 */
        const run = Math.hypot(W, B * 0.4),
          dir = vec(W / run, (-B * 0.4) / run, 0);
        for (const s of [1, -1]) {
          const d = dir.clone().setX(dir.x * s),
            up = vec(-d.y * s, d.x * s, 0),
            top = vec(0, y0 + B, 0)
              .addScaledVector(up, 0.013)
              .addScaledVector(d, s > 0 ? -0.018 : 0.006);
          timber(into, [top, top.clone().addScaledVector(d, run + 0.042)], {
            wide: L + 0.06,
            tall: 0.024,
            up,
            colours: wood,
            seed: i + 40 + s,
            bevel: plain ? 0 : 0.006,
          });
        }
      }
      const paint = (n: T.Vector3) =>
          blend(blend(red, light, smooth(0.1, 1, n.y) * 0.75), deep, smooth(0.1, -0.7, n.y) * 0.6),
        n = ring.length;
      /* 身子一面一面地铺，每个面一个颜色，前后各收一道浅边 */
      const z0 = -L / 2,
        z1 = L / 2,
        lip = plain ? 0 : 0.009,
        r = dice(i * 17 + 3);
      for (let k = 0; k + 1 < n; k++) {
        const a = ring[k],
          b = ring[k + 1],
          m = vec(b[1] - a[1], -(b[0] - a[0]), 0).normalize(),
          c = paint(m).multiplyScalar(0.96 + r() * 0.08),
          bit = (z: number, w: number, p: XY, ink: T.Color, e: number, N = m) =>
            into.put(
              {
                p: [p[0] * w, y0 + (p[1] - y0) * w, z],
                n: [N.x, N.y, N.z],
                ink,
                skin: [z, p[0] + p[1]],
                edge: e,
              },
              "plaster",
              k,
            );
        const q = [
          bit(z0 + lip, 1, a, c, 0),
          bit(z0 + lip, 1, b, c, 0),
          bit(z1 - lip, 1, b, c, 0),
          bit(z1 - lip, 1, a, c, 0),
        ];
        into.quad(q[0], q[1], q[2], q[3]);
        if (!lip) continue;
        for (const s of [1, -1]) {
          const z = s > 0 ? z1 : z0,
            N = m
              .clone()
              .add(vec(0, 0, s))
              .normalize(),
            e = [
              bit(z - s * lip, 1, a, edge, 1, N),
              bit(z - s * lip, 1, b, edge, 1, N),
              bit(z, 1 - lip / W, b, edge, 1, N),
              bit(z, 1 - lip / W, a, edge, 1, N),
            ];
          if (s > 0) into.quad(e[0], e[1], e[2], e[3]);
          else into.quad(e[0], e[3], e[2], e[1]);
        }
      }
      const shrink = (k: number): XY[] =>
        ring
          .map(([x, y]): XY => [x * k, y0 + (y - y0) * k + (1 - k) * B * 0.42])
          .slice(0, -1)
          .concat([[-W * k, y0 + (1 - k) * B * 0.42]]);
      /* 前后两块板 */
      slab(into, flat([0, 0, z0 + 0.001], Math.PI), {
        stuff: "plaster",
        face: blend(red, deep, 0.25),
        rim: ring,
        from: -0.004,
        thick: 0.004,
        bevel: 0,
        thin: true,
      });
      slab(into, flat([0, 0, z1 - 0.001], 0), {
        stuff: "plaster",
        face: blend(red, deep, 0.45),
        rim: ring,
        from: -0.004,
        thick: 0.004,
        bevel: 0,
        thin: true,
      });
      slab(into, flat([0, 0, z1], 0), {
        stuff: "plaster",
        face: red,
        edge,
        side: deep,
        rim: shrink(0.8),
        from: -0.003,
        thick: 0.014,
        bevel: plain ? 0 : 0.004,
      });
      if (!plain) {
        /* 投信口：上面一道檐，底下一条黑缝 */
        const y = y0 + B * 0.66;
        slab(into, flat([0, y, z1 + 0.011], 0), {
          stuff: "plaster",
          face: ink("#5e3540"),
          rim: [
            [-W * 0.44, -0.008],
            [W * 0.44, -0.008],
            [W * 0.44, 0.008],
            [-W * 0.44, 0.008],
          ],
          from: 0,
          thick: 0.0015,
          bevel: 0,
          thin: true,
        });
        slab(into, flat([0, y + 0.012, z1 + 0.01], 0), {
          stuff: "plaster",
          face: light,
          edge,
          side: deep,
          rim: [
            [-W * 0.52, -0.005],
            [W * 0.52, -0.005],
            [W * 0.48, 0.012],
            [-W * 0.48, 0.012],
          ],
          thick: 0.015,
          bevel: 0.003,
        });
        if (on(v, "letter")) {
          /* 一封信斜斜地插在缝里 */
          const paper = ink("#fff4e0"),
            m = place([W * 0.05, y - 0.004, z1 + 0.012], 0.12, 1, 0.42, -0.06),
            one = new Solid();
          slab(one, flat([0, 0, 0], 0), {
            stuff: "plaster",
            face: paper,
            edge: ink("#ffffff"),
            side: blend(paper, ink("#c9a98f"), 0.4),
            rim: [
              [-W * 0.36, -0.004],
              [W * 0.36, -0.004],
              [W * 0.36, 0.062],
              [-W * 0.36, 0.062],
            ],
            thick: 0.006,
            bevel: 0.0015,
            back: true,
          });
          slab(one, flat([0, 0.036, 0.0065], 0), {
            stuff: "plaster",
            face: ink("#e58f80"),
            rim: [
              [-0.009, -0.009],
              [0.009, -0.009],
              [0.009, 0.009],
              [-0.009, 0.009],
            ],
            thick: 0.001,
            bevel: 0,
            thin: true,
          });
          into.add(one, m);
        }
      }
      knob(into, [0, y0 + B * 0.36, z1 + 0.024], 0.017, "#e2b565", "plaster", detail, i);
      /* 侧面的小旗 */
      const up = on(v, "flag"),
        flagInk = ink(str(v, "flagInk")),
        side = i % 2 ? -1 : 1;
      const mast = new Solid();
      slab(mast, flat([0, 0, 0], 0), {
        stuff: "plaster",
        face: flagInk,
        edge: blend(flagInk, ink("#fff6dc"), 0.5),
        side: blend(flagInk, ink("#8a5a44"), 0.3),
        rim: [
          [-0.008, -0.012],
          [0.008, -0.012],
          [0.008, 0.14],
          [-0.008, 0.14],
        ],
        from: 0,
        thick: 0.012,
        bevel: plain ? 0 : 0.003,
        back: true,
      });
      slab(mast, flat([0, 0, 0], 0), {
        stuff: "plaster",
        face: flagInk,
        edge: blend(flagInk, ink("#fff6dc"), 0.5),
        side: blend(flagInk, ink("#8a5a44"), 0.3),
        rim: [
          [-0.008, 0.085],
          [0.07, 0.092],
          [0.066, 0.138],
          [-0.008, 0.144],
        ],
        from: -0.001,
        thick: 0.014,
        bevel: plain ? 0 : 0.0035,
        back: true,
      });
      into.add(
        mast,
        place([side * (W + 0.004), y0 + B * 0.42, L * 0.2], (side * Math.PI) / 2, 1).multiply(
          place([0, 0, 0], 0, 1, 0, up ? 0 : side > 0 ? -1.5 : 1.5),
        ),
      );
    }),
  lay(site, v) {
    const r = dice(site.seed * 59 + 33),
      P = num(v, "post"),
      tilt = num(v, "lean") * 0.12,
      H = num(v, "tall");
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.4, 0.4) * tilt, (site.seed % 2 ? 1 : -1) * r.of(0.5, 1) * tilt),
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: [
        str(v, "make") === "pillar"
          ? { x: 0, z: 0, rx: num(v, "wide") * 0.5, rz: num(v, "wide") * 0.5, bare: 0.09, dark: 0.55 }
          : { x: 0, z: 0, rx: P * 0.72, rz: P * 0.72, bare: 0.09, dark: 0.5 },
        ...(["parcel", "flowers"].includes(str(v, "extra"))
          ? [{ x: (site.seed % 2 ? 1 : -1) * 0.14, z: 0.095, rx: 0.075, rz: 0.065, bare: 0.06, dark: 0.45 }]
          : []),
      ],
      blocks: [
        {
          t: "post",
          x: 0,
          z: 0,
          r: str(v, "make") === "pillar" ? num(v, "wide") * 0.46 : P * 0.8,
          top: H * 0.7,
        },
        { t: "ball", x: 0, y: H * 0.85, z: 0, r: num(v, "long") * 0.42 },
      ],
    });
  },
};

/* ---------- 风向标 ---------- */
/** 铁杆：从 a 到 b，粗 w */
const rodOf =
  (into: Solid, v: Values, detail: Detail) => (a: T.Vector3, b: T.Vector3, w: number, seed: number) => {
    const one = new Solid(),
      long = a.distanceTo(b),
      look = metalLook(0.4, 0.002, seed, stoneInk(str(v, "metal")));
    turn(
      {
        steps: [
          { r: w, y: 0 },
          { r: w, y: long },
        ],
        sides: detail === 2 ? 4 : 6,
        rib: 0.0015,
        face: look.face,
        edge: look.edge!,
        stuff: "plaster",
        round: 0.5,
        seed,
        detail,
      },
      one,
    );
    into.add(
      one,
      new T.Matrix4().compose(
        a,
        new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), b.clone().sub(a).normalize()),
        vec(1, 1, 1),
      ),
    );
  };
/** 箭上头站着的：厚木片剪出来的剪影，脸朝箭头那边（+x）。每一片都是凸的，拼起来才有公鸡、鲸鱼的样子 */
const mascot = (into: Solid, who: string, base: string, k: number, detail: Detail, seed: number) => {
  if (who === "none") return;
  const plain = detail === 2,
    y0 = 0.05 * k,
    cut = (rim: XY[], colour: string, thick = 0.03, up = 0) =>
      slab(into, flat([0, y0, 0], 0), {
        ...wooden(woodInk(colour), 0.5),
        rim: rim.map(([x, y]): XY => [x * k, y * k]),
        from: -thick / 2 + up,
        thick,
        bevel: plain ? 0 : 0.0055,
        back: true,
        level: true,
        seed: seed + rim.length,
      }),
    oval = (x: number, y: number, a: number, b: number, tilt = 0, n = plain ? 7 : 12): XY[] =>
      Array.from({ length: n }, (_, j) => {
        const q = (j / n) * Math.PI * 2,
          [u, w] = [Math.cos(q) * a, Math.sin(q) * b];
        return [x + u * Math.cos(tilt) - w * Math.sin(tilt), y + u * Math.sin(tilt) + w * Math.cos(tilt)];
      }),
    pole = (h: number) =>
      timber(into, [vec(0, 0, 0), vec(0, (0.05 + h) * k, 0)], {
        wide: 0.02,
        tall: 0.02,
        colours: woodInk("#8f7a70"),
        seed,
        bevel: 0.003,
      });
  if (who === "rooster") {
    pole(0.06);
    /* 尾巴三根翘起来的长羽，身子，脖子和头，冠子、嘴 */
    for (const [a, c] of [
      [2.5, "#7f9a86"],
      [2.12, "#d0705f"],
      [1.76, "#e4b563"],
    ] as [number, string][])
      cut(
        oval(-0.075 + Math.cos(a) * 0.082, 0.1 + Math.sin(a) * 0.075, 0.082, 0.028, a),
        c,
        0.022,
        a > 2.3 ? -0.004 : 0.004 * (a - 1.9),
      );
    cut(oval(0.0, 0.1, 0.092, 0.062, 0.12), base, 0.036);
    cut(oval(0.072, 0.165, 0.05, 0.034, 1.15), base, 0.034);
    cut(oval(0.09, 0.212, 0.034, 0.031), base, 0.036);
    for (const [x, y] of [
      [0.07, 0.246],
      [0.09, 0.254],
      [0.11, 0.246],
    ])
      cut(oval(x, y, 0.014, 0.019, 0, 7), "#d0705f", 0.022);
    cut(
      [
        [0.116, 0.2],
        [0.154, 0.208],
        [0.116, 0.224],
      ],
      "#e9b04e",
      0.024,
    );
    cut(oval(0.112, 0.184, 0.012, 0.018, 0, 7), "#d0705f", 0.024);
    cut(oval(-0.012, 0.105, 0.05, 0.032, 0.35), "#f0dcb4", 0.044);
    if (!plain)
      for (const s of [1, -1])
        knob(into, [0.098 * k, y0 + 0.218 * k, s * 0.018], 0.0055, "#4a3a3e", "plaster", 2, 3);
  } else if (who === "whale") {
    pole(0.05);
    cut(oval(0.02, 0.105, 0.128, 0.07, 0.04), base, 0.036);
    cut(oval(0.035, 0.075, 0.098, 0.036, 0.04), "#fbeed8", 0.042);
    cut(
      [
        [-0.07, 0.085],
        [-0.07, 0.135],
        [-0.165, 0.178],
        [-0.178, 0.16],
      ],
      base,
      0.03,
    );
    cut(oval(-0.196, 0.196, 0.042, 0.018, 2.4), base, 0.026);
    cut(oval(-0.142, 0.206, 0.04, 0.018, 0.9), base, 0.026);
    if (!plain) {
      /* 喷出来的两股水 */
      cut(oval(0.028, 0.212, 0.036, 0.012, 1.95), "#b9d6d8", 0.018);
      cut(oval(0.066, 0.212, 0.036, 0.012, 1.2), "#b9d6d8", 0.018);
      for (const s of [1, -1])
        knob(into, [0.098 * k, y0 + 0.118 * k, s * 0.0195], 0.0065, "#4a3a3e", "plaster", 2, 3);
    }
  } else if (who === "sun") {
    pole(0.05);
    const n = plain ? 8 : 10;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + 0.2,
        far = j % 2 ? 0.118 : 0.135,
        at = (r: number, e: number): XY => [Math.cos(a + e) * r, 0.13 + Math.sin(a + e) * r];
      cut([at(0.066, -0.24), at(far, 0), at(0.066, 0.24)], j % 2 ? "#e9a24e" : base, 0.022);
    }
    cut(oval(0, 0.13, 0.076, 0.076, 0, plain ? 8 : 14), "#f0c566", 0.038);
  } else {
    pole(0.04);
    /* 月牙：一节节小块接成弯的，怀里挂一颗星 */
    const n = plain ? 5 : 9;
    for (let j = 0; j < n; j++) {
      const at = (q: number): [XY, XY] => {
          const a = 1.15 + q * 4.0,
            w = 0.034 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, q))) ** 0.8;
          return [
            [Math.cos(a) * (0.09 + w), 0.13 + Math.sin(a) * (0.09 + w)],
            [Math.cos(a) * (0.09 - w), 0.13 + Math.sin(a) * (0.09 - w)],
          ];
        },
        [a0, b0] = at(j / n),
        [a1, b1] = at((j + 1) / n);
      slab(into, flat([0, y0, 0], 0), {
        ...wooden(woodInk("#f0c566"), 0.5),
        rim: [a0, a1, b1, b0].map(([x, y]): XY => [x * k, y * k]),
        from: -0.015,
        thick: 0.03,
        bevel: 0,
        back: true,
        level: true,
        seed: 4,
      });
    }
    star(into, place([0.062 * k, y0 + 0.14 * k, 0], 0, 1, 0, 0.2), {
      size: 0.046 * k,
      thick: 0.02,
      colour: base,
      detail,
      seed,
    });
  }
};
export const weathervane: Asset = {
  id: "weathervane",
  name: "风向标",
  group: "yard",
  place: "point",
  span: 0.35,
  deal: 24,
  staging: { as: ["near", "far"], mood: ["village", "farm", "coast", "valley", "town"], wide: 0.3 },
  knobs: [
    wander(metres("tall", "多高", 0.5, 1.7, 0.88, 0.02), [0.72, 1.1]),
    {
      t: "sel",
      key: "figure",
      name: "箭上站着谁",
      at: "none",
      options: [
        ["none", "只有箭"],
        ["rooster", "公鸡"],
        ["whale", "鲸鱼"],
        ["sun", "太阳"],
        ["star", "星星和月牙"],
      ],
      roam: ["none", "rooster", "rooster", "whale", "sun", "star"],
    },
    wander(metres("arrow", "箭多长", 0.24, 0.9, 0.56, 0.02), [0.44, 0.66]),
    {
      t: "num",
      key: "fin",
      name: "箭羽多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "num",
      key: "turn",
      name: "指着哪边",
      min: -180,
      max: 180,
      step: 5,
      at: 20,
      u: "度",
      d: 0,
      roam: [-60, 80],
    },
    wander(metres("cross", "十字多长", 0, 0.5, 0.29, 0.01), [0.18, 0.36]),
    wander(metres("post", "柱子多粗", 0.04, 0.16, 0.1, 0.002), [0.07, 0.115]),
    {
      t: "num",
      key: "stem",
      name: "铁杆占几成",
      min: 0.2,
      max: 0.7,
      step: 0.01,
      at: 0.4,
      d: 2,
      roam: [0.32, 0.52],
    },
    {
      t: "sel",
      key: "foot",
      name: "脚下",
      at: "plain",
      options: [
        ["plain", "一根柱子"],
        ["stones", "垒几块石头"],
        ["brace", "三根斜撑"],
      ],
      roam: ["plain", "stones", "brace"],
    },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0, 0.7] },
    hues("arrowInk", "箭", "#d89a62", ["#d89a62", "#d89a62", "#d0705f", "#8fae9b", "#e4b563", "#8aa6bf"]),
    hues("metal", "铁杆", "#8f7a70", ["#8f7a70", "#8f7a70", "#6f7370", "#7f9a8e"]),
    hues("wood", "木头", "#b98462", POSTS),
  ],
  pieces: (v) => [
    ...looks("weathervane", { ...v, lean: 0 }, (l, i, detail) => {
      const into = l.solid,
        H = num(v, "tall"),
        P = num(v, "post"),
        X = num(v, "cross") / 2,
        wood = woodInk(str(v, "wood")),
        post = H * (1 - num(v, "stem")),
        rod = rodOf(into, v, detail);
      const foot = str(v, "foot");
      if (foot === "stones")
        for (let k = 0; k < (detail === 2 ? 3 : 6); k++) {
          const a = k * 1.047 + 0.3,
            big = k % 2 ? 0.052 : 0.072,
            one = new Solid();
          stone(
            { size: [big, big * 1.25, big * 0.9], cuts: 11, uneven: 0.7, seed: i * 9 + k + 2, sunk: 0.22 },
            undefined,
            one,
          );
          into.add(
            one,
            place(
              [Math.cos(a) * (P * 0.55 + big * 0.7), -0.012, Math.sin(a) * (P * 0.55 + big * 0.7)],
              a * 2,
            ),
          );
        }
      else if (foot === "brace")
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + 0.5;
          timber(
            into,
            [
              vec(Math.cos(a) * (P + 0.13), -0.05, Math.sin(a) * (P + 0.13)),
              vec(Math.cos(a) * P * 0.3, post * 0.52, Math.sin(a) * P * 0.3),
            ],
            {
              wide: P * 0.48,
              tall: P * 0.48,
              colours: wood,
              seed: i * 5 + k + 20,
              bevel: 0.007,
            },
          );
        }
      timber(into, [vec(0, -0.12, 0), vec(0, post - 0.03, 0), vec(0, post, 0)], {
        wide: P,
        tall: P,
        colours: wood,
        seed: i + 1,
        bevel: 0.01,
        slim: 0,
      });
      /* 柱头收一道斜面 */
      loft(
        into,
        [
          [1, post],
          [0.55, post + 0.026],
        ].map(([k, y]) => [
          vec(P * 0.42 * k, y, -P * 0.42 * k),
          vec(-P * 0.42 * k, y, -P * 0.42 * k),
          vec(-P * 0.42 * k, y, P * 0.42 * k),
          vec(P * 0.42 * k, y, P * 0.42 * k),
        ]),
        { stuff: "wood", ink: () => blend(ink(wood.light), ink("#fff0d6"), 0.2), lid: true, seed: 2 },
      );
      rod(vec(0, post, 0), vec(0, H, 0), 0.0165, i);
      /* 指南北东西的十字，四头各一颗小球 */
      const mid = post + (H - post) * 0.42;
      if (X > 0.03) {
        for (const a of [0, Math.PI / 2]) {
          const d = vec(Math.cos(a + 0.2), 0, Math.sin(a + 0.2));
          rod(d.clone().multiplyScalar(-X).setY(mid), d.clone().multiplyScalar(X).setY(mid), 0.0125, i + 2);
          for (const s of [1, -1])
            knob(into, [d.x * X * s, mid, d.z * X * s], 0.027, str(v, "arrowInk"), "wood", detail, i + s);
        }
        knob(into, [0, mid, 0], 0.024, str(v, "metal"), "plaster", detail, 4);
      }
      knob(into, [0, H + 0.012, 0], 0.024, str(v, "arrowInk"), "wood", detail, 6);
    }),
    /* 箭单独一块，指着自己的 +x：跟着风转，手一拨打转 */
    ...looks(
      "weathervane-arrow",
      { ...v, lean: 0, turn: 0, tall: 0, stem: 0, cross: 0, post: 0, wood: 0 },
      (l, i, detail) => {
        /* 箭：前头一个尖，后头一对羽 */
        const into = l.solid,
          plain = detail === 2,
          A = num(v, "arrow") / 2,
          rod = rodOf(into, v, detail),
          k = num(v, "fin") * (num(v, "arrow") / 0.56),
          wrap = flat([0, 0, 0], 0),
          c = wooden(woodInk(str(v, "arrowInk")), 0.5),
          piece = (rim: XY[], seed: number) =>
            slab(into, wrap, {
              ...c,
              rim,
              from: -0.017,
              thick: 0.034,
              bevel: plain ? 0 : 0.006,
              back: true,
              level: true,
              seed,
            });
        rod(vec(-A * 0.86, 0, 0), vec(A * 0.8, 0, 0), 0.0145, i + 6);
        piece(
          [
            [A - 0.135 * k, -0.062 * k],
            [A + 0.035 * k, 0],
            [A - 0.135 * k, 0.062 * k],
          ],
          i + 7,
        );
        for (const s of [1, -1]) {
          const f: XY[] = [
            [-A - 0.03 * k, s * 0.062 * k],
            [-A + 0.012 * k, 0],
            [-A + 0.16 * k, 0],
            [-A + 0.115 * k, s * 0.062 * k],
          ];
          piece(s > 0 ? f : [...f].reverse(), i + 9 + s);
        }
        knob(into, [0, 0, 0], 0.035, str(v, "metal"), "plaster", detail, 5);
        mascot(into, str(v, "figure"), str(v, "arrowInk"), num(v, "arrow") / 0.56, detail, i);
      },
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 37 + 3),
      P = num(v, "post"),
      tilt = num(v, "lean") * 0.12,
      look = site.seed % LOOKS,
      m = place([0, 0, 0], 0, 1, r.of(-0.4, 0.4) * tilt, (site.seed % 2 ? 1 : -1) * r.of(0.5, 1) * tilt),
      tint = r.of(0.97, 1.03),
      H = num(v, "tall"),
      way = (num(v, "turn") * Math.PI) / 180 + dice(look * 27 + 9).of(-0.15, 0.15);
    return stand(site, 0.35, {
      puts: [
        { piece: look, m, tint },
        {
          piece: LOOKS + look,
          m: m.clone().multiply(place([0, H * (1 - num(v, "stem") * 0.14), 0], way)),
          tint,
          part: true,
          split: true,
          joint: "vane",
        },
      ],
      feet: [
        {
          x: 0,
          z: 0,
          rx: P * (str(v, "foot") === "plain" ? 0.72 : 1.3),
          rz: P * (str(v, "foot") === "plain" ? 0.72 : 1.3),
          bare: 0.08,
          dark: 0.5,
        },
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: P * 0.8, top: num(v, "tall") }],
    });
  },
};

/* ---------- 木梯 ---------- */
export const ladder: Asset = {
  id: "ladder",
  name: "木梯",
  group: "yard",
  place: "point",
  span: 0.4,
  deal: 3,
  staging: { as: ["near"], mood: ["garden", "village", "farm", "town"], wide: 0.35 },
  knobs: [
    wander(metres("tall", "多高", 0.4, 2, 0.86, 0.02), [0.62, 1.12]),
    wander(metres("wide", "多宽", 0.2, 0.7, 0.36, 0.01), [0.3, 0.46]),
    { ...count("rungs", "几级", 2, 10, 4), roam: [2.6, 5.4] } as Knob,
    {
      t: "sel",
      key: "rung",
      name: "踏脚的",
      at: "board",
      options: [
        ["board", "木板"],
        ["round", "圆棍"],
      ],
      roam: ["board", "board", "round"],
    },
    {
      t: "num",
      key: "tilt",
      name: "斜多少",
      min: 5,
      max: 35,
      step: 1,
      at: 16,
      u: "度",
      d: 0,
      roam: [12, 20],
    },
    wander(metres("thick", "木头多粗", 0.03, 0.12, 0.078, 0.002), [0.056, 0.086]),
    {
      t: "num",
      key: "narrow",
      name: "往上收多少",
      min: 0,
      max: 0.5,
      step: 0.01,
      at: 0.12,
      d: 2,
      roam: [0.02, 0.36],
    },
    { t: "tog", key: "prop", name: "后面有撑脚", at: true },
    { ...count("pots", "搁着几盆花", 0, 4, 2), roam: [0.6, 3.4] } as Knob,
    {
      t: "sel",
      key: "extra",
      name: "还搁着",
      at: "none",
      options: [
        ["none", "没有别的"],
        ["cloth", "搭着一条毯子"],
        ["hat", "一顶草帽"],
        ["honey", "几只小罐子"],
      ],
      roam: ["none", "cloth", "hat", "honey"],
    },
    hues("bloom", "花", "#f3b0ba", ["#f3b0ba", "#f3cf7a", "#ec8a72", "#c9a7dc", "#fff1e0"]),
    hues("wood", "木头", "#bd8a63", [
      "#bd8a63",
      "#bd8a63",
      "#a9907a",
      "#8f6a54",
      "#9fb596",
      "#ead9bb",
      "#93b0ba",
    ]),
  ],
  pieces: (v) =>
    looks("ladder", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 33 + 19),
        H = num(v, "tall"),
        W = num(v, "wide") / 2,
        TK = num(v, "thick"),
        a = (num(v, "tilt") * Math.PI) / 180,
        wood = woodInk(str(v, "wood")),
        narrow = num(v, "narrow"),
        n = num(v, "rungs"),
        depth = Math.tan(a) * H,
        /* 脚在前（+z），头往后靠 */
        rail = (s: number, t: number) => vec(s * W * (1 - narrow * t), H * t, depth * (0.5 - t));
      for (const s of [1, -1])
        timber(into, [rail(s, -0.07), rail(s, 1.03)], {
          wide: TK * 0.86,
          tall: TK * 1.15,
          up: vec(0, Math.sin(a), Math.cos(a)),
          colours: wood,
          seed: i * 3 + s + 2,
          bevel: 0.009,
        });
      const steps: T.Vector3[] = [];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.62) / (n + 0.15),
          p = rail(1, t),
          q = rail(-1, t);
        steps.push(p.clone().lerp(q, 0.5));
        if (str(v, "rung") === "round")
          pole(into, q.clone().add(vec(-0.03, 0, 0)), p.clone().add(vec(0.03, 0, 0)), {
            from: TK * 0.36,
            colours: wood,
            ends: "both",
            seed: i * 5 + k + 11,
            detail,
            sides: 7,
          });
        else
          timber(
            into,
            [q.add(vec(-0.018, r.of(-0.006, 0.006), 0)), p.add(vec(0.018, r.of(-0.006, 0.006), 0))],
            {
              wide: TK * 1.25,
              tall: TK * 0.6,
              up: vec(0, 1, 0.12),
              colours: wood,
              seed: i * 5 + k + 11,
              bevel: 0.0065,
            },
          );
      }
      if (on(v, "prop"))
        for (const s of [1, -1]) {
          const top = rail(s * 0.9, 0.93);
          timber(into, [vec(top.x, -0.06, -depth * 0.5 - H * 0.2), top], {
            wide: TK * 0.66,
            tall: TK * 0.66,
            up: vec(0, 0, 1),
            colours: wood,
            seed: i * 7 + s + 30,
            bevel: 0.007,
          });
        }
      /* 毯子、草帽、小罐子占着上头两级，花就往下搁 */
      const extra = str(v, "extra"),
        top = steps[n - 1],
        bloomy = str(v, "rung") === "round" ? 0 : num(v, "pots");
      if (extra === "cloth") {
        const y = top.y + TK * 0.32;
        runner(
          into,
          [
            vec(0.02, y - 0.2, top.z - TK * 0.72),
            vec(0.02, y - 0.012, top.z - TK * 0.7),
            vec(0.02, y + 0.004, top.z - TK * 0.5),
            vec(0.02, y + 0.004, top.z + TK * 0.5),
            vec(0.02, y - 0.012, top.z + TK * 0.7),
            vec(0.02, y - 0.14, top.z + TK * 0.95),
            vec(0.02, y - 0.26, top.z + TK * 1.35),
          ],
          vec(-1, 0, 0),
          {
            wide: W * 1.05,
            colour: ["#d98b76", "#8fb0a6", "#e2b766", "#92a9c0"][i],
            stripe: "#fbefda",
            detail,
          },
        );
      } else if (extra === "hat") {
        const post = rail(1, 1.03);
        hat(
          into,
          place([post.x, post.y - 0.012, post.z], 0.4, 1, 0.12, -0.12),
          0.115,
          ["#d98b76", "#8fb0a6", "#92a9c0", "#d98b76"][i],
          detail,
        );
      } else if (extra === "honey" && str(v, "rung") !== "round")
        for (const [x, r] of [
          [-0.42, 0.034],
          [0.02, 0.04],
          [0.46, 0.032],
        ])
          honey(
            into,
            place([x * W, top.y + TK * 0.28, top.z + TK * 0.1], x * 5),
            r,
            detail === 0 ? 0 : detail,
            ["#d98b76", "#8fb0a6", "#fbefda"][Math.round((x + 0.42) / 0.44)],
          );
      /* 级上搁两盆小花 */
      const pots = Math.min(bloomy, extra === "cloth" || extra === "honey" ? n - 1 : n);
      for (let k = 0; k < pots; k++) {
        const m = extra === "cloth" || extra === "honey" ? n - 1 : n,
          p = steps[Math.min(m - 1, Math.round(((k + 0.35) * m) / pots) % m)],
          x = (k % 2 ? -1 : 1) * W * r.of(0.2, 0.4);
        potted(l, vec(p.x + x, p.y + TK * 0.25, p.z + TK * 0.1), 0.78, str(v, "bloom"), i * 11 + k, detail);
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 53 + 27),
      W = num(v, "wide") / 2,
      H = num(v, "tall"),
      TK = num(v, "thick"),
      depth = Math.tan((num(v, "tilt") * Math.PI) / 180) * H,
      back = depth * 0.5 + H * 0.2,
      feet: Foot[] = [],
      blocks: Block[] = [];
    for (const s of [1, -1]) {
      feet.push({ x: s * W, z: depth * 0.5, rx: TK * 0.8, rz: TK * 0.9, bare: 0.08, dark: 0.45 });
      if (on(v, "prop"))
        feet.push({ x: s * W * 0.9, z: -back, rx: TK * 0.62, rz: TK * 0.62, bare: 0.07, dark: 0.4 });
      blocks.push({ t: "post", x: s * W, z: depth * 0.4, r: TK, top: H * 0.5 });
    }
    /* 中间踩出来的一小块 */
    feet.push({ x: 0, z: depth * 0.5, rx: W * 0.7, rz: TK, bare: 0.05, dark: 0.2 });
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.96, 1.04) }],
      feet,
      blocks,
    });
  },
};

export default [
  rooted(mailbox, { at: 1.5, tall: 1.17, bare: 0.13, around: loose(0.085, 0.35) }),
  rooted(weathervane, { at: 1.5, tall: 1.17, bare: 0.13, around: loose(0.08, 0.35) }),
  rooted(ladder),
];
