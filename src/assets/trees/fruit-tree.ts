import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, on, str, type Values } from "../../engine/things/types";
import { basket } from "./parts/basket";
import { fruit, FRUITS, type FruitKind } from "./parts/fruit";
import { colourKnobs, count, leafInk, slider, stage, swatch, tree } from "./parts/stand";
import { growRound, LEAF_GREEN, roundFoot, roundKnobs } from "./round-tree";

/** 果树：圆冠上挂几颗圆圆的果子，偶尔掉一颗在脚下；有的树下放着一篮 */
export const fruitTree = tree({
  id: "fruit-tree",
  name: "果树",
  knobs: [
    ...roundKnobs({
      crown: 0.78,
      squash: 0.84,
      forms: ["one", "one", "lean", "twin"],
      shapes: ["one", "two", "side", "three", "stack"],
      extras: ["none", "none", "stub", "moss", "nest"],
    }),
    {
      t: "sel",
      key: "kind",
      name: "结什么果",
      at: "apple",
      options: FRUITS,
      zone: "flower",
      roam: ["apple", "pear", "orange", "apple", "plum", "cherry"],
      tie: "fruit",
    },
    slider("fruits", "结几颗果", 0, 30, 11, { step: 1, u: "颗", d: 0, roam: [9, 15] }),
    slider("fruit", "果子多大", 0.5, 1.8, 1, { u: "倍", roam: [0.95, 1.3] }),
    swatch("red", "果子", "#e68c6e", ["#e3cf6c", "#f0a04c", "#dd6a5c", "#a878a8", "#d9525c"], "fruit"),
    { t: "tog", key: "basket", name: "树下一篮果子", at: false, zone: "base", roam: 0.4 },
    ...colourKnobs(LEAF_GREEN, undefined, [
      { light: "#cdd97a", main: "#a3be60", deep: "#6c9a62" },
      { light: "#a9cf84", main: "#7db26e", deep: "#4f8b68" },
    ]),
  ],
  cast: [
    { form: "one", shape: "one", extra: "none", basket: false, trunk: 0.62 },
    { form: "lean", shape: "one", extra: "none", basket: true, trunk: 0.84, crown: 0.74 },
    { form: "one", shape: "three", extra: "moss", basket: false, trunk: 0.76, thick: 1.2 },
    { form: "twin", shape: "two", extra: "none", basket: true, trunk: 0.78 },
    { form: "one", shape: "side", extra: "stub", basket: false, trunk: 0.8, thick: 1.35 },
    { form: "one", shape: "stack", extra: "none", basket: true, trunk: 0.66, crown: 0.72 },
  ],
  turns: true,
  staging: stage("village farm garden valley", 0.75),
  foot: roundFoot,
  bare: 0.15,
  look: "bloom",
  grow(l, v, i, detail) {
    const { crown, perch } = growRound(l, v, i, detail, { shell: 152, stars: 16, lean: 0.06 }),
      kind = str(v, "kind") as FruitKind,
      size = 0.082 * num(v, "fruit") * (num(v, "crown") / 0.78),
      r = dice(i * 43 + 1);
    perch(count(v, "fruits"), 0.72, -0.42, i * 23 + 2).forEach(({ from, out }, n) => {
      const R = size * r.of(0.9, 1.1),
        /* 一小半陷在叶子里，才像挂着 */
        at = from.clone().addScaledVector(out, crown.reach(from, out, R * 0.5) + R * r.of(0.1, 0.45));
      /* 樱桃两颗一串 */
      for (let k = 0; k < (kind === "cherry" ? 2 : 1); k++)
        fruit(crown, kind, {
          at: k ? at.clone().add(new T.Vector3(-out.z, -0.35, out.x).multiplyScalar(R * 1.25)) : at,
          R,
          red: str(v, "red"),
          seed: i * 90 + n + k * 50,
          sway: 1,
          leaf: leafInk(v),
          plain: kind === "cherry",
        });
    });
    crown.bake();
  },
  litter(c, v, i) {
    const r = dice(i * 3 + 8),
      size = 0.07 * num(v, "fruit");
    if (!count(v, "fruits")) return;
    for (let n = 0; n < 1 + (i % 2); n++) {
      const a = r() * 6.28,
        far = roundFoot(v) + size * 0.9 + r() * 0.03;
      fruit(c, str(v, "kind") as FruitKind, {
        at: new T.Vector3(Math.cos(a) * far, size * 0.86, Math.sin(a) * far),
        R: size,
        red: str(v, "red"),
        seed: i * 9 + n,
        sway: 0,
        leaf: leafInk(v),
      });
    }
  },
  room: (v, i) => (on(v, "basket") ? [{ ...beside(v, i), r: 0.13 }] : []),
  yard(l, c, v, i) {
    if (!on(v, "basket")) return;
    basket(l, c, {
      at: beside(v, i),
      R: 0.125,
      seed: i + 2,
      fill: (at, R, seed) =>
        fruit(c, str(v, "kind") as FruitKind, {
          at,
          R: R * (v.kind === "cherry" ? 1.4 : 1),
          red: str(v, "red"),
          seed,
          sway: 0,
          leaf: leafInk(v),
          plain: true,
        }),
    });
  },
});

/** 篮子放在哪：正脸这边，偏左或者偏右 */
const beside = (v: Values, i: number) => {
  const a = (i % 2 ? 2.5 : 0.7) + (i % 3) * 0.2,
    far = roundFoot(v) + 0.2;
  return new T.Vector3(Math.cos(a) * far, 0, Math.sin(a) * far);
};

export default fruitTree;
