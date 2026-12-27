import * as T from "three";
import { dice } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { growBare } from "./bare-tree";
import { flat } from "./parts/bark";
import { fallen } from "./parts/blossom";
import { along } from "./parts/bough";
import { Crown, type LeafForm } from "./parts/crown";
import { fruit } from "./parts/fruit";
import { choose, count, sheds, slider, stage, swatch, tree, treeHabit } from "./parts/stand";
import { ROUND_LEAF } from "./round-tree";

const LEAF: LeafForm = { ...ROUND_LEAF, half: 0.36, rise: -0.3 };
/** 柿子树：叶子快落光了，弯弯的枝头挂满橙红的柿子，剩几片红叶 */
export const persimmonTree = tree({
  id: "persimmon-tree",
  name: "柿子树",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["one", "独干"],
        ["lean", "歪脖子"],
        ["twin", "双干"],
      ],
      ["one", "lean", "twin"],
      { zone: "trunk" },
    ),
    slider("tall", "多高", 0.9, 2.8, 1.75, { u: "米", roam: [1.45, 2.15] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.3] }),
    slider("boughs", "几根大枝", 2, 9, 5, { step: 1, u: "根", d: 0, roam: [4, 6] }),
    slider("open", "枝条张多开", 0.1, 1, 0.9, { roam: [0.72, 1] }),
    slider("rise", "枝梢往上翘", -0.4, 1.8, 0.7, { roam: [0.2, 1.1] }),
    slider("bend", "枝条多弯", 0, 1.8, 1.45, { roam: [1, 1.7] }),
    slider("twigs", "小枝多密", 0, 1.6, 0.9, { u: "倍", roam: [0.75, 0.95] }),
    slider("fruits", "结几颗果", 0, 50, 24, { step: 1, u: "颗", d: 0, roam: [16, 28] }),
    slider("fruit", "果子多大", 0.5, 1.8, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("last", "还挂着几片叶", 0, 60, 14, { step: 1, u: "片", d: 0, roam: [4, 34] }),
    swatch("red", "果子", "#ee8a3c", ["#e8713a", "#f2a548"]),
    swatch("leaf", "叶子", "#cf6a4c", ["#dd9a4c", "#b9574e"]),
    swatch("bark", "树干", "#8d7566", ["#7f6c64", "#9c8270"]),
  ],
  cast: [
    { form: "one", tall: 1.75, boughs: 5, last: 14 },
    { form: "lean", tall: 1.7, boughs: 5, last: 8, fruits: 26 },
    { form: "twin", tall: 1.95, boughs: 6, last: 10, fruits: 24 },
    { form: "one", tall: 2.1, boughs: 5, last: 34, fruits: 18, open: 0.72 },
    { form: "one", tall: 1.45, boughs: 6, last: 4, fruits: 28, thick: 1.4, rise: 0.2 },
    { form: "lean", tall: 1.95, boughs: 4, last: 22, fruits: 18 },
  ],
  turns: true,
  staging: stage("village farm east valley winter", 0.65, { clime: "cool" }),
  habit: treeHabit({
    give: 0.6,
    litter: [
      sheds("fruit", 2, 0.07, ["red"], { need: "fruits" }),
      sheds("leaf", 4, 0.11, ["leaf"], { need: "last" }),
    ],
  }),
  foot: (v) => 0.145 * 1.95 * num(v, "thick"),
  bare: 0.16,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, reds(str(v, "leaf")), 0),
      form = str(v, "form"),
      own = { fork: 0.3, extra: "none", ...v },
      side = (i % 2 ? 0 : Math.PI) + (dice(i * 71 + 3)() - 0.5) * 0.6,
      twigs =
        form === "twin"
          ? [
              ...growBare(l, crown, own, i, detail, {
                to: flat(side, 0.3),
                foot: flat(side, 0.05),
                k: 0.8,
                boughs: 0.5,
              }),
              ...growBare(l, crown, own, i + 6, detail, {
                to: flat(side + Math.PI, 0.34),
                foot: flat(side + Math.PI, 0.05),
                k: 0.64,
                boughs: 0.45,
                high: 0.84,
              }),
            ]
          : growBare(
              l,
              crown,
              own,
              i,
              detail,
              form === "lean" ? { to: flat(side, 0.42), bow: 0.16 } : undefined,
            ),
      thin = twigs.filter((t) => t.level > 0),
      r = dice(i * 57 + 9),
      size = 0.072 * num(v, "fruit"),
      taken: T.Vector3[] = [];
    /* 柿子挂在枝条底下，靠梢头的多；挨着的换个地方，不串在一起 */
    for (let k = 0; k < count(v, "fruits") && thin.length; k++) {
      const R = size * r.of(0.9, 1.1);
      for (let t = 0; t < 10; t++) {
        const { at } = along(thin[(k * 5 + t * 3) % thin.length].path, r.of(0.5, 0.97));
        at.y -= R * 0.95;
        if (at.y < 0.3 || taken.some((p) => p.distanceTo(at) < R * 2.3)) continue;
        taken.push(at);
        fruit(crown, "persimmon", { at, R, red: str(v, "red"), seed: i * 90 + k, sway: 0.4 });
        break;
      }
    }
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.145 * 1.95 * num(v, "thick"),
      r = dice(i * 3 + 8);
    fallen(c, {
      form: { ...LEAF, rise: 0.1 },
      ink: reds(str(v, "leaf")),
      n: 12,
      from: foot,
      to: foot + 0.26,
      size: 0.1,
      seed: i + 5,
    });
    if (count(v, "fruits"))
      fruit(c, "persimmon", {
        at: flat(1.63 + r.of(-1, 1), foot + 0.1, 0.045),
        R: 0.066 * num(v, "fruit"),
        red: str(v, "red"),
        seed: i,
        sway: 0,
      });
  },
});
const reds = (main: string): LeafInk => ({ main, light: "#eeb06c", deep: "#93494a" });

export default persimmonTree;
