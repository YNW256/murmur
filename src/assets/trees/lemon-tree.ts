import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str, when, type Values } from "../../engine/things/types";
import { flower, petalInk } from "./parts/blossom";
import type { LeafForm } from "./parts/crown";
import { flat } from "./parts/bark";
import { formKnob, shapeKnob } from "./parts/form";
import { fruit } from "./parts/fruit";
import { pot } from "./parts/pot";
import { choose, colourKnobs, count, leafInk, slider, stage, swatch, tree, treeHabit } from "./parts/stand";
import { growRound } from "./round-tree";

/** 柑橘类的叶子：两头尖的椭圆，厚厚的，颜色深 */
const CITRUS: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.3,
  rise: -0.18,
  curl: 0.14,
  cup: 0.2,
  ragged: 0.02,
  fade: 0.5,
  grain: 1,
};
const GLOSSY: LeafInk = { light: "#a5cb74", main: "#6fa863", deep: "#437f5b" };
const POT = 0.34;
/** 柠檬树：小小圆圆的一棵种在陶盆里，深绿的尖叶子，挂着两头尖的黄柠檬，开几朵小白花 */
export const lemonTree = tree({
  id: "lemon-tree",
  name: "柠檬树",
  knobs: [
    choose(
      "place",
      "种在哪",
      [
        ["pot", "陶盆"],
        ["ground", "地上"],
      ],
      ["pot", "pot", "ground"],
      { zone: "whole" },
    ),
    when("place", ["ground"], formKnob(["one"])),
    shapeKnob(["one"], ["one", "stack", "side", "three"]),
    slider("trunk", "树干多高", 0.25, 1, 0.5, { u: "米", roam: [0.36, 0.66] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("crown", "树冠多大", 0.3, 0.9, 0.52, { step: 0.02, u: "米", roam: [0.44, 0.6] }),
    slider("squash", "树冠多扁", 0.5, 1.2, 0.94, { step: 0.02, roam: [0.82, 1.04] }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.9, 1.15] }),
    slider("fruits", "结几颗果", 0, 30, 13, { step: 1, u: "颗", d: 0, roam: [9, 15] }),
    slider("fruit", "果子多大", 0.5, 1.8, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("blooms", "开几朵花", 0, 30, 6, { step: 1, u: "朵", d: 0, roam: [2, 14] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.7),
    swatch("red", "果子", "#f4d453", ["#f6de72", "#f0b04c"]),
    when("place", ["pot"], swatch("clay", "陶盆", "#cf8a66", ["#e0d3c0", "#8aa7ad", "#c9765a"])),
    ...colourKnobs(GLOSSY, "#9c8266", [
      { light: "#b4cf78", main: "#82b065", deep: "#50875a" },
      { light: "#97c587", main: "#629d6c", deep: "#3d7762" },
    ]),
  ],
  cast: [
    { place: "pot", form: "one", shape: "one" },
    { place: "pot", form: "one", shape: "stack", trunk: 0.4, crown: 0.46 },
    { place: "ground", form: "twin", shape: "one", trunk: 0.6, crown: 0.62, fruits: 18 },
    { place: "pot", form: "one", shape: "one", trunk: 0.7, crown: 0.44, squash: 1, blooms: 14, fruits: 8 },
    { place: "ground", form: "lean", shape: "side", trunk: 0.66, crown: 0.6, fruits: 16 },
    { place: "pot", form: "one", shape: "one", trunk: 0.3, crown: 0.58, squash: 0.86 },
  ],
  turns: false,
  staging: stage("garden village town coast", 0.5, { as: ["tree", "near", "pair", "far"], most: 4 }),
  habit: treeHabit({ give: 0.6 }),
  foot: (v) => (v.place === "pot" ? potSize(v) * 0.94 : 0.085 * 1.95 * num(v, "thick")),
  bare: 0.13,
  top: 0.6,
  grow(l, v, i, detail) {
    const potted = v.place === "pot",
      /* 盆里的都是独干、站得直 */
      own = { extra: "none", ...v, ...(potted ? { form: "one" } : {}) },
      R = potSize(v),
      lift = potted ? pot(l.solid, { R, tall: POT, colour: str(v, "clay"), detail, seed: i }) : 0,
      { crown, perch } = growRound(l, own, i, detail, {
        shell: 128,
        stars: 13,
        form: CITRUS,
        leaf: 0.36,
        lean: 0.02,
        girth: potted ? 0.07 : 0.085,
        flare: potted ? 0.6 : 1.3,
        lift,
      }),
      size = 0.07 * num(v, "fruit"),
      r = dice(i * 43 + 1),
      ink = leafInk(v);
    const fruits = count(v, "fruits"),
      blooms = count(v, "blooms");
    perch(fruits + blooms, 0.82, -0.5, i * 23 + 2).forEach(({ from, out }, n, all) => {
      if ((n * blooms) % all.length < blooms && blooms) {
        const dir = out
          .clone()
          .add(new T.Vector3(r.of(-0.3, 0.3), 0.3, r.of(-0.3, 0.3)))
          .normalize();
        flower(crown, {
          at: from.clone().addScaledVector(out, crown.reach(from, out, 0.05) + 0.024),
          dir,
          size: 0.052,
          petals: petalInk("#fff8ec", "#f2dc8a"),
          heart: "#f0cb5a",
          seed: i * 70 + n,
        });
        return;
      }
      const R = size * r.of(0.9, 1.1);
      fruit(crown, "lemon", {
        at: from.clone().addScaledVector(out, crown.reach(from, out, R * 0.6) + R * r.of(0.1, 0.4)),
        R,
        red: str(v, "red"),
        seed: i * 90 + n,
        sway: 1,
        leaf: ink,
      });
    });
    crown.bake();
  },
  litter(c, v, i) {
    if (!count(v, "fruits")) return;
    const r = dice(i * 3 + 8),
      far = (v.place === "pot" ? potSize(v) : 0.17) + 0.09;
    for (let n = 0; n < 1 + (i % 2); n++)
      fruit(c, "lemon", {
        at: flat(1.63 + r.of(-1.3, 1.3), far, 0.05),
        R: 0.062,
        red: str(v, "red"),
        seed: i * 9 + n,
        sway: 0,
        leaf: leafInk(v),
      });
  },
});
/** 陶盆多大：跟着树冠走，一直压得住 */
const potSize = (v: Values) => 0.13 + 0.2 * num(v, "crown");

export default lemonTree;
