import * as T from "three";
import { blend, dice, ink, type Lump } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import { fallen } from "./parts/blossom";
import { Bark, dress, extraKnob, FACE, flat, patch } from "./parts/bark";
import { cluster } from "./parts/clouds";
import { Crown, type LeafForm } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

/** 桦树叶：小小的菱形，收成一个尖 */
const DIAMOND: LeafForm = {
  outline: OUTLINES.heart,
  half: 0.4,
  rise: -0.22,
  curl: 0.1,
  cup: 0.14,
  ragged: 0.04,
  fade: 0.44,
  grain: 3,
};
const FRESH: LeafInk = { light: "#d3e07c", main: "#a9c867", deep: "#6fa064" };
/** 白桦：细高的白树干，身上一道道深色的横纹，叶子小而稀，看得见干一直通到树梢 */
export const birchTree = tree({
  id: "birch-tree",
  name: "白桦",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["one", "独干"],
        ["twin", "双干"],
        ["clump", "丛生"],
      ],
      ["one", "twin", "clump"],
      { zone: "trunk" },
    ),
    choose(
      "shape",
      "树冠样子",
      [
        ["tall", "一路往上"],
        ["high", "都在梢头"],
        ["droop", "枝条垂着"],
      ],
      ["tall", "high", "droop"],
      { zone: "crown" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf"]),
    slider("tall", "多高", 1.4, 3.4, 2.45, { u: "米", roam: [2, 3] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.25] }),
    slider("clouds", "几团叶子", 3, 12, 8, { step: 1, u: "团", d: 0, roam: [7, 9] }),
    slider("cloud", "每团多大", 0.16, 0.5, 0.31, { step: 0.01, u: "米", roam: [0.27, 0.36] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.9, 1.15] }),
    slider("marks", "几道横纹", 0, 30, 15, { step: 1, u: "道", d: 0, roam: [10, 22] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.6),
    { t: "col", key: "mark", name: "横纹", at: "#5d5355" },
    ...colourKnobs(
      FRESH,
      "#efe8dc",
      [
        { light: "#f7dd84", main: "#e9bf56", deep: "#c4954c" },
        { light: "#bfd98a", main: "#8dbd72", deep: "#5b946a" },
      ],
      ["#e6ddd3", "#f3ebe2"],
    ),
  ],
  cast: [
    { form: "one", shape: "tall", extra: "none" },
    { form: "twin", shape: "tall", extra: "none", tall: 2.6, clouds: 9 },
    { form: "clump", shape: "high", extra: "none", tall: 2.3, clouds: 9, thick: 1.05 },
    { form: "one", shape: "droop", extra: "nest", tall: 2.8, clouds: 9 },
    { form: "one", shape: "high", extra: "hollow", tall: 2.1, clouds: 6, cloud: 0.4, thick: 1.4 },
    { form: "twin", shape: "droop", extra: "none", tall: 2.2, clouds: 8 },
  ],
  turns: true,
  staging: stage("wild valley winter village camp", 0.6, { most: 5, clime: "cool" }),
  habit: treeHabit({ give: 0.9, hz: 1.3, rustle: 1.4 }),
  foot: (v) => 0.075 * 1.95 * num(v, "thick") * (v.form === "one" ? 1 : 1.7),
  leaves: 0.8,
  bare: 0.14,
  top: 1.2,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      form = str(v, "form"),
      side = (i % 2 ? 0 : Math.PI) + (i - 2.5) * 0.12,
      all = count(v, "clouds");
    if (form === "one") grow(l, crown, v, i, detail, { n: all, k: 1 });
    else {
      /* 几根从一个地方出来，各往各的方向微微张开 */
      const n = form === "twin" ? 2 : 3;
      for (let k = 0; k < n; k++) {
        const a = side + (k * 6.2832) / n;
        grow(l, crown, v, i + k * 6, detail, {
          n: Math.max(2, Math.round((all / n) * (k ? 0.95 : 1.15))),
          k: [1, 0.82, 0.72][k],
          at: flat(a, 0.085),
          to: flat(a, form === "twin" ? 0.26 : 0.34),
        });
      }
    }
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.1 * num(v, "thick") + 0.05;
    fallen(c, {
      form: { ...DIAMOND, rise: 0.08 },
      ink: leafInk(v),
      n: 12,
      from: foot + 0.03,
      to: foot + 0.26,
      size: 0.055,
      seed: i + 4,
    });
  },
});
/** 一根干和它身上的几团叶子。at 是脚站在哪，to 是梢头往哪边歪多远，k 是几成高 */
const grow = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o: { n: number; k: number; at?: T.Vector3; to?: T.Vector3 },
) => {
  const r = dice(i * 89 + 7),
    H = num(v, "tall") * o.k,
    thick = 0.075 * num(v, "thick") * (0.4 + 0.6 * o.k),
    wood = woodInk(v),
    shape = str(v, "shape"),
    at = o.at ?? new T.Vector3(),
    a0 = r() * 6.28,
    to = o.to ?? flat(a0, 0.1),
    sway = flat(a0 + 1.2, 0.035 * H),
    on = (t: number) =>
      at
        .clone()
        .addScaledVector(to, t ** 1.3)
        .addScaledVector(sway, Math.sin(t * 5.2))
        .setY(H * t),
    path = [on(0).setY(-0.05), on(0.2), on(0.42), on(0.64), on(0.84), on(0.97)],
    first = l.solid.idx.length;
  trunk(
    l.solid,
    {
      path,
      thick,
      slim: !!o.at,
      taper: 0.22,
      flare: 1,
      toes: 4,
      turn: r() * 6,
      /* 暗面偏冷灰，白树干才白得干净 */
      colours: { base: wood.base, light: "#fffaf0", shade: "#b5aeb0" },
      shade: 1e6,
      seed: i + 1,
    },
    detail,
  );
  const bark = new Bark(
      l.solid,
      path,
      { base: "#8f827c", light: "#bcaea2", shade: "#5d5355" },
      first,
      detail,
    ),
    dark = ink(str(v, "mark")),
    pale = blend(dark, ink("#a8989a"), 0.5),
    /* 从多高开始有叶子 */
    low = shape === "high" ? 0.62 : 0.36,
    marks = detail === 2 ? 4 : Math.round(count(v, "marks") * (o.at ? 0.6 : 1));
  /* 横纹：扁扁的两头尖，多半朝着正脸，往上越来越小。粗细、深浅各差一点 */
  for (let k = 0; k < marks; k++) {
    const t = (k + r.of(0.2, 0.8)) / marks,
      y = H * (0.05 + 0.8 * t ** 1.15),
      far = bark.on(y, FACE)?.far ?? thick,
      big = k % 3 === 0,
      shy = r.of(-0.1, 0.45);
    patch(bark, {
      y,
      a: FACE + (((k * 0.618) % 1) - 0.5) * 4.4,
      wide: far * (big ? r.of(0.55, 0.95) : r.of(0.22, 0.52)),
      tall: (big ? 0.032 : 0.016) * (1 - 0.35 * t) * r.of(0.6, 1.35),
      /* 两头收尖 */
      round: (q) => 0.62 + 0.38 * Math.abs(Math.cos(q)),
      edge: 0.0024,
      lift: 0.0045,
      inkOf: (q) => blend(dark, pale, (big ? 0.1 + q * 0.3 : 0.55) + shy),
      around: detail ? 6 : 8,
      rings: 1,
      stuff: "plaster",
      seed: k,
    });
  }
  if (!o.at) dress(l, bark, str(v, "extra"), { high: H * low, side: FACE + (i - 2.5) * 0.15, seed: i + 1 });
  for (let k = 0; k < o.n; k++) {
    const r = dice(i * 89 + k * 13 + 200),
      t = k / Math.max(1, o.n - 1),
      a = a0 + k * 2.399963 + r.of(-0.3, 0.3),
      /* 从下往上：伸出去的越来越短，团也越来越小；最后一团正好收在梢头 */
      up = low + (0.98 - low) * t,
      R = num(v, "cloud") * (1.12 - 0.42 * t) * r.of(0.92, 1.08) * (0.55 + 0.45 * o.k),
      far = k === o.n - 1 ? 0 : (0.42 - 0.22 * t) * (0.6 + 0.4 * o.k) * r.of(0.9, 1.1),
      from = on(Math.min(0.95, up - 0.07)),
      p = on(up).addScaledVector(flat(a), far);
    if (shape === "droop" && far) p.y -= 0.16;
    if (far)
      branch(
        l.solid,
        {
          from,
          to: p,
          thick: thick * (0.4 - 0.12 * t),
          stem: thick * (1 - 0.6 * t),
          tip: 0.4,
          sag: shape === "droop" ? -0.25 : -0.06,
          colours: { base: wood.base, light: "#fffaf0", shade: "#a59a9b" },
          shade: 1e6,
          seed: i * 5 + k,
          twig: t > 0.5,
        },
        detail,
      );
    cluster(crown, {
      at: p,
      R,
      squash: shape === "droop" ? 1.15 : 0.82,
      form: DIAMOND,
      leaf: 0.155 * num(v, "leaf") * (0.6 + R * 1.25),
      count: Math.round(41 * (R / 0.3) ** 1.2),
      seed: i * 60 + k,
      lit: 0.06 + 0.16 * t,
    });
  }
};

export default birchTree;
