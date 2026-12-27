import * as T from "three";
import { dice, type Lump } from "../../engine/kit/clay";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import type { LeafInk } from "../../engine/kit/leaves";
import { Crown, type LeafForm } from "./parts/crown";
import { Bark, dress, extraKnob, FACE, flat } from "./parts/bark";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

/** 竖着长的椭圆叶：两头收得匀，尖端圆 */
const UPRIGHT: LeafForm = {
  /* 比椭圆再圆一点的头 */
  outline: (t) => Math.sin(Math.PI * Math.min(1, t ** 0.82 * 0.985 + 0.01)) ** 0.62,
  half: 0.31,
  rise: -0.05,
  curl: 0.06,
  cup: 0.1,
  ragged: 0.05,
  fade: 0.5,
};
const POPLAR: LeafInk = { light: "#b9d476", main: "#8ebb66", deep: "#5f9864" };
/** 几种外形：t 是从下往上走到几成，返回多宽 */
const OUTLINE: Record<string, (t: number) => number> = {
  /* 纺锤形：肚子偏下，往上收成一个圆尖 */
  spindle: (t) => Math.sin(Math.PI * Math.min(1, 0.1 + 0.88 * t ** 0.86)) ** 0.72,
  /* 水滴：最宽的地方贴近下沿，一路收到尖，像柏树 */
  drop: (t) => (t < 0.16 ? 0.72 + 0.32 * Math.sqrt(t / 0.16) : 1.04 * (1 - ((t - 0.16) / 0.84) ** 1.55)),
  /* 圆头柱：上下一样宽，顶上是圆的 */
  pillar: (t) => 0.86 * Math.max(0, 1 - Math.abs(1.9 * t - 0.92) ** 4.5) ** 0.45,
  /* 一节一节往上，越来越小 */
  steps: (t) =>
    (1.02 - 0.5 * t) *
    (0.78 + 0.26 * Math.abs(Math.sin(t * Math.PI * 3)) ** 0.6) *
    Math.min(1, (1.02 - t) * 7),
};
/** 柱形树：瘦高，叶子一片搭一片往上贴着长，像白杨、柏树 */
export const columnTree = tree({
  id: "column-tree",
  name: "柱形树",
  knobs: [
    choose(
      "shape",
      "树冠样子",
      [
        ["spindle", "纺锤"],
        ["drop", "水滴"],
        ["pillar", "圆头柱"],
        ["steps", "一节节"],
        ["twin", "两根并着"],
      ],
      ["spindle", "drop", "pillar", "steps", "twin"],
      { zone: "crown" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "ivy", "shelf", "moss"]),
    slider("tall", "多高", 1.2, 3.2, 2.15, { u: "米", roam: [1.6, 2.8] }),
    slider("trunk", "树干露多高", 0.1, 1, 0.42, { u: "米", roam: [0.24, 0.8] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.4] }),
    slider("wide", "树冠多宽", 0.18, 0.6, 0.41, { step: 0.01, u: "米", roam: [0.3, 0.52] }),
    slider("dense", "叶子多密", 60, 280, 200, { step: 2, u: "片", d: 0 }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("flare", "叶子往外张", 0, 1, 0.4, { roam: [0.1, 0.75] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.5),
    ...colourKnobs(
      POPLAR,
      undefined,
      [
        { light: "#a5cb8c", main: "#74a878", deep: "#4c876c" },
        { light: "#e9dc86", main: "#cfc062", deep: "#a19c58" },
        { light: "#b9d476", main: "#8ebb66", deep: "#5f9864" },
        { light: "#b2d0ac", main: "#86b096", deep: "#5c8c80" },
      ],
      ["#97806a", "#b3a48c"],
    ),
  ],
  cast: [
    { shape: "spindle", extra: "none", tall: 2.2, wide: 0.42 },
    { shape: "drop", extra: "none", tall: 2.7, wide: 0.42, trunk: 0.24, flare: 0.1 },
    { shape: "pillar", extra: "ivy", tall: 2.0, wide: 0.44, trunk: 0.72, thick: 1.3 },
    { shape: "twin", extra: "none", tall: 2.35, wide: 0.36, trunk: 0.46 },
    { shape: "steps", extra: "none", tall: 2.25, wide: 0.5, trunk: 0.5, thick: 1.2 },
    { shape: "spindle", extra: "stub", tall: 1.7, wide: 0.52, trunk: 0.62, thick: 1.4, flare: 0.75 },
  ],
  staging: stage("village garden town valley coast", 0.45, { as: ["tree", "far", "pair"], most: 4 }),
  foot: (v) => 0.075 * 1.95 * num(v, "thick") * (v.shape === "twin" ? 1.7 : 1),
  top: 1.2,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      shape = str(v, "shape"),
      own = OUTLINE[shape] ?? OUTLINE.spindle;
    if (shape === "twin") {
      /* 一高一矮两根，脚挨着，往两边微微分开 */
      const a = FACE + 1.57 + (i % 2 ? Math.PI : 0) + (i - 2.5) * 0.12;
      column(l, crown, v, i, detail, { own, at: flat(a, 0.13), lean: 0.1, turn: a, k: 1, share: 0.56 });
      column(l, crown, v, i + 7, detail, {
        own,
        at: flat(a + Math.PI, 0.13),
        lean: 0.15,
        turn: a + Math.PI,
        k: 0.76,
        share: 0.38,
      });
    } else column(l, crown, v, i, detail, { own });
    crown.bake();
  },
});
/** 一根。at 是脚站在哪，k 是高矮，share 是分到几成叶子 */
const column = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o: {
    own(t: number): number;
    at?: T.Vector3;
    lean?: number;
    turn?: number;
    k?: number;
    share?: number;
  },
) => {
  const r = dice(i * 53 + 21),
    size = o.k ?? 1,
    foot = o.at ?? new T.Vector3(),
    tall = num(v, "tall") * size,
    low = Math.min(num(v, "trunk") * size, tall * 0.4),
    wide = num(v, "wide") * (0.35 + 0.65 * size),
    thick = 0.075 * num(v, "thick") * (0.4 + 0.6 * size),
    colours = woodInk(v),
    far = detail === 2,
    a0 = r() * 6.28,
    axis = (y: number) => {
      const k = 0.05 * Math.sin((y / tall) * 3 + 0.3),
        off = (o.lean ?? 0) * (y / tall) ** 0.8;
      return new T.Vector3(
        foot.x + Math.cos(a0) * k + Math.cos(o.turn ?? 0) * off,
        y,
        foot.z + Math.sin(a0) * k + Math.sin(o.turn ?? 0) * off,
      );
    },
    span = tall - low,
    radius = (t: number) => wide * o.own(t),
    path = [axis(0).setY(-0.05), axis(low * 0.6), axis(low + span * 0.3), axis(low + span * 0.75)],
    first = l.solid.idx.length;
  if (!o.at) path[0].set(0, -0.05, 0);
  trunk(
    l.solid,
    {
      path,
      thick,
      slim: !!o.at,
      taper: 0.3,
      toes: 4 + (i % 2),
      turn: r() * 6,
      colours,
      shade: low * 2.2,
      seed: i + 1,
    },
    detail,
  );
  if (size === 1)
    dress(l, new Bark(l.solid, path, colours, first, detail), str(v, "extra"), {
      high: low,
      side: FACE + (i - 2.5) * 0.2,
      seed: i + 1,
      shade: low * 2,
    });
  if (!far)
    for (let k = 0; k < 5; k++) {
      const a = a0 + k * 2.4,
        y = low * (0.8 + 0.3 * r.at(k + 40)) + k * 0.06,
        top = axis(y + span * 0.17);
      branch(
        l.solid,
        {
          from: axis(y),
          to: top.add(new T.Vector3(Math.cos(a) * wide * 0.5, 0, Math.sin(a) * wide * 0.5)),
          thick: thick * 0.42,
          stem: thick * 0.8,
          sag: 0.13,
          tip: 0.35,
          colours,
          shade: low * 2.6,
          seed: i * 7 + k,
        },
        detail,
      );
    }
  /* 垫着的那团跟着外形走：上头窄的，垫得也低一点 */
  const up = Math.min(1, o.own(0.8) / OUTLINE.spindle(0.8));
  crown.pith(axis(low + span * (0.36 + 0.08 * up)), wide * 0.64, span * (0.36 + 0.11 * up), i + 3, -0.86);
  const share = o.share ?? 1,
    n = Math.round(count(v, "dense") * share * (far ? 0.5 : 1)),
    /* 叶子少的时候长大一点，补上空当 */
    length = 0.285 * num(v, "leaf") * (far ? 1.32 : 1) * Math.max(1, 200 / count(v, "dense")) ** 0.42,
    flare = num(v, "flare");
  for (let k = 0; k < n; k++) {
    /* 三片里有两片在外面，一片在里层补缝 */
    const outer = k % 3 > 0,
      t = (k + r()) / n,
      a = k * 2.399963 + a0,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      q = radius(t) * (outer ? r.of(0.86, 1.06) : r.of(0.68, 0.8)),
      at = axis(low + span * 0.93 * t - length * 0.3).addScaledVector(out, q),
      open = (0.12 + flare * r.of(0.35, 1)) * (1 - 0.75 * t ** 2.2),
      along = new T.Vector3(0, Math.cos(open), 0)
        .addScaledVector(out, Math.sin(open))
        .add(new T.Vector3(r.of(-0.16, 0.16), 0, r.of(-0.16, 0.16)))
        .normalize(),
      face = out
        .clone()
        .applyAxisAngle(new T.Vector3(0, 1, 0), r.of(-0.95, 0.95))
        .addScaledVector(along, -out.dot(along))
        .normalize(),
      lid =
        outer && k % 2 ? crown.lid(at.clone().addScaledVector(along, length * 0.55), out, length * 0.42) : -1;
    crown.add({
      form: UPRIGHT,
      at,
      along,
      face,
      length: length * r.of(0.84, 1.14) * (1 - 0.18 * t),
      lit: 0.3 + 0.24 * t + (outer ? 0.16 : -0.14) + (r() - 0.5) * 0.2,
      puff: out
        .clone()
        .multiplyScalar(0.9)
        .add(new T.Vector3(0, 0.2 + 0.7 * t * t, 0))
        .normalize(),
      sway: 0.8,
      lid,
    });
  }
  /* 树尖上一小把，正正地收住 */
  for (let k = 0; k < 4; k++) {
    const a = a0 + k * 1.57,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      along = new T.Vector3(0, 1, 0).addScaledVector(out, k ? 0.2 : 0.02).normalize();
    crown.add({
      form: UPRIGHT,
      at: axis(low + span * (k ? 0.86 : 0.9)).addScaledVector(out, 0.02),
      along,
      face: out,
      length: length * (k ? 0.85 : 0.95),
      lit: 0.86,
      puff: new T.Vector3(0, 1, 0).addScaledVector(out, 0.8).normalize(),
    });
  }
};

export default columnTree;
