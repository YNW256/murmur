import { dice, smooth } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { defaults, num, type Values } from "../../engine/things/types";
import { firTree, growFir } from "./fir-tree";
import { FACE, flat } from "./parts/bark";
import { fallen } from "./parts/blossom";
import {
  choose,
  colourKnobs,
  count,
  leafInk,
  sheds,
  slider,
  stage,
  tree,
  treeHabit,
  woodInk,
} from "./parts/stand";
import { FEATHER } from "./silk-tree";

const RUST: LeafInk = { light: "#efae78", main: "#d07f55", deep: "#9f5a4a" };
/** 没露出来的那些数照杉树的来：层多、叶子窄，尖尖细细的 */
const asFir = (v: Values): Values => ({
  ...defaults(firTree),
  fans: 17,
  flick: 0.12,
  depth: 0.7,
  ...v,
  shape: v.lean ? "bent" : "cone",
});
/** 落羽杉：细细高高的一座尖塔，羽毛似的叶子秋天整棵红透；树脚鼓得很大，四周从地里冒出一个个小膝根 */
export const baldCypress = tree({
  id: "bald-cypress",
  name: "落羽杉",
  knobs: [
    choose(
      "form",
      "几棵",
      [
        ["one", "一棵"],
        ["pair", "一高一矮"],
      ],
      ["one", "pair"],
      { zone: "whole" },
    ),
    slider("tall", "多高", 1.6, 3.4, 2.6, { u: "米", roam: [2.1, 3.1] }),
    slider("trunk", "树干露多高", 0.2, 1.1, 0.62, { u: "米", roam: [0.4, 0.9] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1.05, { u: "倍", roam: [0.9, 1.3] }),
    slider("wide", "底下多宽", 0.3, 0.9, 0.54, { step: 0.02, u: "米", roam: [0.44, 0.66] }),
    slider("tiers", "几层", 4, 11, 8, { step: 1, u: "层", d: 0, roam: [7, 9] }),
    slider("droop", "往下垂", 0.3, 1.3, 0.72, { roam: [0.55, 0.95] }),
    slider("knees", "冒几个膝根", 0, 16, 8, { step: 1, u: "个", d: 0, roam: [5, 12] }),
    ...colourKnobs(
      RUST,
      "#a17c68",
      [
        { light: "#b7cf82", main: "#86b170", deep: "#558865" },
        { light: "#f1c57e", main: "#dc9c58", deep: "#a96f4c" },
        { light: "#e39a7c", main: "#bb6650", deep: "#884749" },
      ],
      ["#8d7265", "#b08a74"],
    ),
  ],
  cast: [
    { form: "one", tall: 2.6, wide: 0.54, tiers: 8 },
    { form: "one", tall: 3.1, wide: 0.48, tiers: 9, trunk: 0.8 },
    { form: "pair", tall: 2.8, wide: 0.5, tiers: 7, trunk: 0.6 },
    { form: "one", tall: 2.15, wide: 0.66, tiers: 7, trunk: 0.44, thick: 1.3 },
    { form: "one", tall: 2.7, wide: 0.6, tiers: 7, trunk: 0.9, knees: 12, thick: 1.2 },
    { form: "pair", tall: 2.4, wide: 0.6, tiers: 7, trunk: 0.5 },
  ],
  turns: true,
  staging: stage("water valley wild ruin", 0.55, { most: 5, clime: "cool" }),
  habit: treeHabit({
    give: 0.55,
    litter: [sheds("thin", 12, 0.09, ["light", "main", "main"], { every: 3 })],
  }),
  foot: (v) => 0.1 * 2.5 * num(v, "thick"),
  bare: 0.19,
  top: 1.2,
  grow(l, v, i, detail) {
    const fir = asFir(v),
      leaf = { rim: FEATHER.rim, heart: FEATHER.heart, outline: FEATHER.outline, cup: -0.1, ragged: 0 };
    growFir(l, fir, i, detail, undefined, undefined, { leaf, flare: 2.1 }).crown.bake();
    if (v.form === "pair") {
      const a = FACE + (i % 2 ? 1 : -1) * 1.3;
      growFir(
        l,
        { ...fir, tiers: num(v, "tiers") + 1 },
        i + 6,
        detail,
        undefined,
        { at: flat(a, num(v, "wide") * 1.05 + 0.1), k: 0.6 },
        { leaf, flare: 1.8 },
      ).crown.bake();
    }
    /* 膝根：圆头的小锥子，三三两两站在树脚四周 */
    const n = detail === 2 ? Math.round(count(v, "knees") / 2) : count(v, "knees");
    for (let k = 0; k < n; k++) {
      const r = dice(i * 137 + k * 7 + 40),
        a = FACE + k * 2.399963 + r.of(-0.3, 0.3),
        at = flat(a, 0.1 * 2.5 * num(v, "thick") + r.of(0.05, 0.24)),
        tall = r.of(0.1, 0.24),
        fat = tall * r.of(0.24, 0.3);
      limb(
        {
          path: [
            at.clone().setY(-0.04),
            at.clone().setY(tall * 0.5),
            at.clone().add(flat(r() * 6.28, tall * 0.1, tall)),
          ],
          radius: (t) => fat * (1.5 - 0.95 * t) * Math.sqrt(Math.max(0.12, 1 - smooth(0.7, 1.02, t) ** 2)),
          around: [7, 5, 4][detail],
          rows: [7, 4, 3][detail],
          cap: true,
          colours: woodInk(v),
          open: (p) => 0.6 + 0.4 * smooth(-0.01, 0.08, p.y),
          seed: k + 3,
        },
        l.solid,
      );
    }
  },
  litter(c, v, i) {
    const foot = 0.1 * 2.5 * num(v, "thick");
    fallen(c, {
      form: { ...FEATHER, rise: 0.06 },
      ink: leafInk(v),
      n: 22,
      from: foot,
      to: foot + 0.34,
      size: 0.075,
      seed: i + 6,
    });
  },
});

export default baldCypress;
