import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { bud, fallen, flower, PETAL, petalInk } from "./parts/blossom";
import { choose, colourKnobs, count, slider, stage, swatch, tree } from "./parts/stand";
import { growRound, LEAF_GREEN, roundFoot, roundKnobs } from "./round-tree";

/** 花心和草地里的小花一样黄 */
const HEART = "#f3cf5e";
/** 开到几成：开着的占几成，花苞占几成，地上的花瓣几倍 */
const STAGES: Record<string, [open: number, buds: number, fallen: number]> = {
  full: [1, 0, 1],
  bud: [0.4, 1.1, 0],
  fall: [0.55, 0, 2.6],
};
/** 花树：圆冠上开着五瓣花，和草地里的小花是一家，脚下落几片花瓣 */
export const flowerTree = tree({
  id: "flower-tree",
  name: "花树",
  knobs: [
    ...roundKnobs({
      crown: 0.8,
      squash: 0.82,
      forms: ["one", "lean", "one", "twin", "clump"],
      shapes: ["one", "three", "two", "one", "side", "stack"],
      extras: ["none", "none", "moss", "stub", "none"],
    }),
    choose(
      "stage",
      "开到几成",
      [
        ["full", "盛开"],
        ["bud", "含苞"],
        ["fall", "半落"],
      ],
      ["full", "full", "bud", "fall"],
      { zone: "flower" },
    ),
    choose(
      "kind",
      "开什么花",
      [
        ["five", "五瓣花"],
        ["double", "重瓣花"],
      ],
      ["five", "five", "double"],
      { zone: "flower" },
    ),
    slider("blooms", "开几朵花", 0, 44, 21, { step: 1, u: "朵", d: 0, roam: [14, 26] }),
    slider("bloom", "花多大", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.35] }),
    swatch("petal", "花瓣", "#f6b3bd", ["#fff3e6", "#f7d489", "#cdb2e2", "#f09a86", "#ee9fb6"]),
    ...colourKnobs(LEAF_GREEN, undefined, [
      { light: "#a9cf84", main: "#7db26e", deep: "#4f8b68" },
      { light: "#d2dd80", main: "#a9c364", deep: "#6f9c62" },
    ]),
  ],
  cast: [
    { form: "one", shape: "one", extra: "none", stage: "full", kind: "five", trunk: 0.6 },
    { form: "lean", shape: "one", extra: "none", stage: "fall", kind: "five", trunk: 0.86, crown: 0.72 },
    {
      form: "twin",
      shape: "two",
      extra: "none",
      stage: "full",
      kind: "double",
      trunk: 0.78,
      blooms: 17,
      bloom: 1.25,
    },
    { form: "one", shape: "three", extra: "moss", stage: "full", kind: "five", trunk: 0.72, thick: 1.25 },
    { form: "clump", shape: "one", extra: "none", stage: "bud", kind: "five", squash: 0.72, trunk: 0.7 },
    {
      form: "one",
      shape: "stack",
      extra: "none",
      stage: "full",
      kind: "double",
      crown: 0.7,
      trunk: 0.66,
      blooms: 18,
    },
  ],
  turns: true,
  staging: stage("village garden valley festival town", 0.75, { as: ["tree", "far", "hero"], k: 1.2 }),
  foot: roundFoot,
  bare: 0.17,
  grow(l, v, i, detail) {
    const { crown, perch } = growRound(l, v, i, detail, { shell: 136, stars: 14, lean: 0.05 }),
      /* 白花的花心周围带一点粉，不然远看是一个个洞 */
      petals = petalInk(str(v, "petal"), HEART),
      size = 0.112 * num(v, "bloom") * (num(v, "crown") / 0.8),
      [open, buds] = STAGES[str(v, "stage")],
      all = count(v, "blooms"),
      n1 = Math.round(all * open),
      double = v.kind === "double",
      r = dice(i * 41 + 5);
    perch(Math.round(all * (open + buds)), 0.95, -0.32, i * 19 + 7).forEach(({ from, out }, n, l2) => {
      const big = size * r.of(0.84, 1.14),
        dir = out
          .clone()
          .add(new T.Vector3(r.of(-0.5, 0.5), r.of(-0.2, 0.4), r.of(-0.5, 0.5)))
          .normalize(),
        reach = crown.reach(from, out, big * 0.9);
      /* 开着的和花苞匀匀地混着 */
      if (buds && (n * n1) % l2.length >= n1) {
        bud(crown, {
          at: from.clone().addScaledVector(out, reach - big * 0.1),
          dir,
          size: big * r.of(0.3, 0.42),
          petals,
          calyx: "#7fa662",
          seed: i * 100 + n,
          sway: 1,
        });
        return;
      }
      /* 歪得越厉害抬得越高，花瓣才不会扎进叶子里 */
      const lift = 0.022 + big * 0.45 * Math.sqrt(1 - dir.dot(out) ** 2) + (detail === 2 ? 0.03 : 0),
        at = from.clone().addScaledVector(out, reach + lift);
      flower(crown, { at, dir, size: big, petals, heart: HEART, seed: i * 100 + n });
      /* 重瓣：里头再套一层小的，立起来一点 */
      if (double && detail < 2)
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * 6.2832 + n + 0.63,
            x = new T.Vector3(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0)
              .cross(dir)
              .normalize()
              .applyAxisAngle(dir, a);
          crown.add({
            form: { ...PETAL, rise: 0.34, grain: 4 },
            at: at
              .clone()
              .addScaledVector(dir, big * 0.05)
              .addScaledVector(x, big * 0.1),
            along: x.clone().addScaledVector(dir, 0.5).normalize(),
            face: dir,
            length: big * 0.62,
            lit: 0.8,
            puff: dir,
            hub: at,
            fate: 4,
            ink: petals,
            bright: true,
          });
        }
    });
    crown.bake();
  },
  litter(c, v, i) {
    const foot = roundFoot(v),
      many = STAGES[str(v, "stage")][2];
    if (!count(v, "blooms") || !many) return;
    fallen(c, {
      petals: true,
      form: PETAL,
      ink: petalInk(str(v, "petal"), HEART),
      n: Math.round(11 * many),
      from: foot + 0.03,
      to: foot + 0.2 + (many > 1 ? 0.12 : 0),
      size: 0.07 * num(v, "bloom"),
      seed: i + 3,
    });
  },
});

export default flowerTree;
