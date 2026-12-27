import * as T from "three";
import { blend, dice, FALLS, ink, type V3 } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { dress, extraKnob, FACE } from "./parts/bark";
import { cloudKnobs, growClouds } from "./parts/clouds";
import { around, Crown, type LeafForm } from "./parts/crown";
import {
  colourKnobs,
  count,
  leafInk,
  sheds,
  slider,
  stage,
  swatch,
  tree,
  treeHabit,
  woodInk,
} from "./parts/stand";

/** 羽状叶：一根筋，两边一对一对的小齿，像一把软梳子 */
export const FEATHER: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, t ** 0.8 * 0.95 + 0.04)) ** 0.7,
  half: 0.34,
  rise: -0.34,
  curl: 0.16,
  cup: -0.2,
  ragged: 0,
  fade: 0.5,
  grain: 3,
  heart: 0.42,
  rim: [
    [
      [0, 0],
      [0.14, 0.7],
      [0.27, 0.6],
      [0.34, 0.98],
      [0.48, 0.64],
      [0.58, 0.94],
      [0.7, 0.5],
      [0.82, 0.62],
      [1, 0],
    ],
    [
      [0, 0],
      [0.2, 0.74],
      [0.5, 0.94],
      [0.76, 0.62],
      [1, 0],
    ],
  ],
};
const UP = new T.Vector3(0, 1, 0);
const SILK: LeafInk = { light: "#bfdc82", main: "#8cc06e", deep: "#549464" };
/** 一朵绒球：几十根细丝往外散成半个球，根上白、梢头粉。一根丝就是一片细长的尖角 */
const pompon = (
  c: Crown,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    pink: string;
    seed: number;
    /** 底下一截花柄，插进叶子里多深，米 */ stalk?: number;
  },
) => {
  const r = dice(o.seed),
    n = [30, 17, 9][c.detail],
    tip = ink(o.pink),
    root = blend(tip, ink("#fff6ee"), 0.82),
    bright = blend(tip, ink("#ffe3e6"), 0.35),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    luck = r(),
    turn = r() * 6.28,
    put = (p: T.Vector3, n: T.Vector3, col: T.Color, t: number) =>
      c.into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: col, side: 1.9 }, hub, 1.2, t, luck + FALLS),
    mid = put(o.at, o.dir, root, 0);
  if (o.stalk) {
    const foot = o.at.clone().addScaledVector(o.dir, -o.stalk),
      green = ink("#7fae62"),
      ring = [0, 1, 2].map((i) => around(o.dir, turn + i * 2.0944)),
      [low, high] = [foot, o.at].map((p, end) =>
        ring.map((q) =>
          put(p.clone().addScaledVector(q, 0.005 + 0.002 * end), q, end ? blend(green, root, 0.3) : green, 0),
        ),
      );
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      c.into.tri(low[i], low[j], high[j]);
      c.into.tri(low[i], high[j], high[i]);
    }
  }
  for (let k = 0; k < n; k++) {
    const y = 0.97 - (k / n) * 1.12,
      q = Math.sqrt(1 - y * y),
      out = around(o.dir, turn + k * 2.399963)
        .multiplyScalar(q)
        .addScaledVector(o.dir, y)
        .normalize(),
      side = around(out, r() * 6.28),
      long = o.size * r.of(0.88, 1.1),
      wide = o.size * (c.detail ? 0.24 : 0.17),
      N = out.clone().multiplyScalar(0.5).addScaledVector(o.dir, 0.6).normalize(),
      a = put(
        o.at
          .clone()
          .addScaledVector(out, long * 0.86)
          .addScaledVector(side, wide),
        N,
        k % 3 ? tip : bright,
        0.9,
      ),
      b = put(
        o.at
          .clone()
          .addScaledVector(out, long * 0.86)
          .addScaledVector(side, -wide),
        N,
        k % 3 ? tip : bright,
        0.9,
      ),
      e = put(o.at.clone().addScaledVector(out, long), N, bright, 1);
    c.into.tri(mid, a, b);
    c.into.tri(a, e, b);
  }
};
/** 合欢：枝条平平地伸开，叶子像羽毛，一层层托着粉色的绒球 */
export const silkTree = tree({
  id: "silk-tree",
  name: "合欢",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "moss"]),
    slider("trunk", "树干多高", 0.4, 1.4, 0.84, { u: "米", roam: [0.68, 1.1] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.3] }),
    slider("wide", "树冠多宽", 0.5, 1.6, 1.1, { step: 0.02, u: "米", roam: [0.94, 1.24] }),
    slider("clouds", "几团叶子", 2, 10, 7, { step: 1, u: "团", d: 0, roam: [6, 8] }),
    slider("cloud", "每团多大", 0.2, 0.65, 0.42, { step: 0.01, u: "米", roam: [0.37, 0.48] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.12] }),
    slider("blooms", "几朵花", 0, 50, 22, { step: 1, u: "朵", d: 0, roam: [16, 30] }),
    slider("bloom", "花多大", 0.5, 1.8, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.65),
    swatch("petal", "花瓣", "#f08ea6", ["#f5a9b4", "#e8769c", "#f7c3a8"]),
    ...colourKnobs(
      SILK,
      "#9b8572",
      [
        { light: "#a9d294", main: "#74b27c", deep: "#47886c" },
        { light: "#d0df80", main: "#a3c566", deep: "#699a5e" },
      ],
      ["#8b786b", "#a9917c"],
    ),
  ],
  cast: [
    { form: "one", shape: "flat", extra: "none" },
    { form: "lean", shape: "flat", extra: "none", trunk: 0.96, wide: 1 },
    { form: "twin", shape: "flat", extra: "none", trunk: 1.04, wide: 1.24, clouds: 8 },
    { form: "one", shape: "side", extra: "none", trunk: 0.8, blooms: 26 },
    { form: "one", shape: "tall", extra: "none", trunk: 0.72, wide: 1.04, clouds: 6, cloud: 0.46 },
    { form: "lean", shape: "side", extra: "none", trunk: 0.76, blooms: 14, thick: 1.25 },
  ],
  turns: true,
  staging: stage("garden village valley water town", 0.9, { as: ["tree", "far", "hero"], k: 1.1, most: 2 }),
  habit: treeHabit({
    rustle: 1.3,
    litter: [
      sheds("petal", 8, 0.06, ["petal"], { need: "blooms", every: 4 }),
      sheds("thin", 4, 0.1, ["light", "main"]),
    ],
  }),
  foot: (v) => 0.11 * 1.95 * num(v, "thick"),
  bare: 0.17,
  grow(l, v, i, detail) {
    const H = num(v, "trunk"),
      squash = 0.42,
      crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      { bark, mids } = growClouds(
        l,
        crown,
        {
          stems: str(v, "form"),
          shape: str(v, "shape"),
          high: H,
          thick: 0.11 * num(v, "thick"),
          wide: num(v, "wide"),
          clouds: count(v, "clouds"),
          size: num(v, "cloud"),
          squash,
          rise: 0.6,
          form: FEATHER,
          leaf: 0.282 * num(v, "leaf") * (0.5 + num(v, "cloud") * 1.2),
          shell: 41,
          lit: 0.12,
          colours: woodInk(v),
          seed: i,
        },
        detail,
      );
    if (v.form !== "twin")
      dress(l, bark, str(v, "extra"), { high: H, side: FACE + (i - 2.5) * 0.2, seed: i + 1, shade: H * 1.6 });
    /* 绒球开在每层叶子的上面 */
    const r = dice(i * 47 + 9),
      n = count(v, "blooms"),
      size = 0.086 * num(v, "bloom") * (detail === 2 ? 1.15 : 1);
    for (let k = 0; k < n; k++) {
      const m = mids[k % mids.length],
        a = k * 2.399963 + i,
        q = Math.sqrt(((k * 0.618) % 1) * 0.86 + 0.06),
        dir = new T.Vector3(Math.cos(a) * q * 0.8, 1, Math.sin(a) * q * 0.8).normalize(),
        from = new T.Vector3(m.at.x + Math.cos(a) * q * m.R, m.at.y, m.at.z + Math.sin(a) * q * m.R),
        /* 量一量底下的叶子到底有多高，花就开在叶面上，不悬在空中 */
        high = crown.reach(from, UP, 0.07) || m.R * squash * (Math.sqrt(1 - q * q * 0.9) + 0.1);
      pompon(crown, {
        at: from.addScaledVector(UP, high + 0.022 + r.of(0, 0.02)),
        dir,
        stalk: 0.075,
        size: size * r.of(0.86, 1.14),
        pink: str(v, "petal"),
        seed: i * 80 + k,
      });
    }
    crown.bake();
  },
  litter(c, v, i) {
    if (!count(v, "blooms")) return;
    const r = dice(i * 21 + 5),
      foot = 0.11 * 1.95 * num(v, "thick");
    for (let k = 0; k < 4; k++) {
      const a = FACE + r.of(-2, 2),
        at = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(foot + r.of(0.06, 0.24)).setY(0.012);
      if (c.ground?.(at) !== false)
        pompon(c, { at, dir: new T.Vector3(0, 1, 0), size: 0.05, pink: str(v, "petal"), seed: i * 7 + k });
    }
  },
});

export default silkTree;
