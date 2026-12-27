import { blend, ink } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Values } from "../../engine/things/types";
import { fallen } from "./parts/blossom";
import type { InkOf } from "./parts/crown";
import { colourKnobs, leafInk, slider, stage, swatch, tree } from "./parts/stand";
import { growRound, ROUND_LEAF, roundFoot, roundKnobs } from "./round-tree";

const GOLD: LeafInk = { light: "#f8da92", main: "#ebba68", deep: "#cf9668" };
/** 秋天的几套颜色：橘红、砖红、焦糖、还没黄透的 */
const OTHERS: LeafInk[] = [
  { light: "#f3b67c", main: "#e08f58", deep: "#b96a50" },
  { light: "#eca08a", main: "#cf6f58", deep: "#a04e4c" },
  { light: "#dcd884", main: "#b9bd62", deep: "#8a9058" },
  { light: "#f6dc82", main: "#e9c052", deep: "#d49c4c" },
];
/** 金黄、橘色，和两样之间的 */
const inks = (v: Values): LeafInk[] => {
  const gold = leafInk(v),
    warm = str(v, "warm"),
    mix = (k: number): LeafInk => {
      const to = (a: string, b: string, t: number) => "#" + blend(ink(a), ink(b), t).getHexString();
      return {
        light: to(gold.light, warm, 0.62 * k),
        main: to(gold.main, warm, k),
        deep: to(gold.deep, warm, 0.35 * k),
      };
    };
  return [gold, mix(0.5), mix(1)];
};
/** 秋树：同样的骨架，朝阳的一边先黄，另一边红下去，脚下落几片叶 */
export const autumnTree = tree({
  id: "autumn-tree",
  name: "秋树",
  knobs: [
    ...roundKnobs({
      squash: 0.9,
      forms: ["one", "twin", "one", "lean", "clump"],
      shapes: ["one", "three", "stack", "two", "gap", "side"],
      extras: ["none", "none", "hollow", "shelf", "nest", "stub"],
    }),
    slider("blush", "红了几成", 0, 1, 0.5, { roam: [0.1, 0.9] }),
    slider("bald", "叶子落了几成", 0, 0.9, 0, { roam: [0, 0.6] }),
    swatch("warm", "红叶", "#d98a5c", ["#c9604c", "#b9524e", "#e0a04e", "#dd8a44"], "leaf"),
    ...colourKnobs(GOLD, undefined, OTHERS, ["#97806a"]),
  ],
  cast: [
    { form: "one", shape: "one", extra: "none", bald: 0, trunk: 0.62, crown: 0.82 },
    { form: "twin", shape: "two", extra: "none", bald: 0.1, trunk: 0.82 },
    { form: "one", shape: "gap", extra: "hollow", bald: 0.2, trunk: 0.8, thick: 1.5 },
    { form: "lean", shape: "side", extra: "none", bald: 0.45, trunk: 0.9, crown: 0.78 },
    { form: "clump", shape: "three", extra: "none", bald: 0.1, trunk: 0.84 },
    { form: "one", shape: "one", extra: "nest", bald: 0.62, trunk: 1, crown: 0.72, squash: 1.04 },
  ],
  staging: stage("village farm valley wild ruin", 0.75, { clime: "cool" }),
  leaves: 0.7,
  foot: roundFoot,
  bare: 0.17,
  grow(l, v, i, detail) {
    const [gold, half, warm] = inks(v),
      blush = num(v, "blush"),
      bald = num(v, "bald"),
      /* 红是一片一片连着的，不是一片叶子一个色 */
      inkOf: InkOf = (d, luck) => {
        const k =
          0.5 +
          0.28 * Math.sin(d.x * 2.3 + i * 1.7) +
          0.24 * Math.sin(d.z * 2.9 - i) -
          0.18 * d.y +
          (luck - 0.5) * 0.34;
        return k < 1 - blush * 1.15 ? gold : k < 1.18 - blush * 1.15 ? half : warm;
      };
    growRound(l, v, i, detail, { inkOf, shell: 190, stars: 20, bald }).crown.bake();
  },
  litter(c, v, i) {
    const foot = roundFoot(v),
      bald = num(v, "bald");
    fallen(c, {
      form: { ...ROUND_LEAF, rise: 0.12 },
      ink: leafInk(v),
      inks: inks(v),
      n: Math.round(10 + bald * 34),
      from: foot + 0.02,
      to: foot + 0.2 + bald * 0.2,
      size: 0.1,
      seed: i + 13,
    });
  },
});

export default autumnTree;
