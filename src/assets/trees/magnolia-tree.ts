import * as T from "three";
import { blend, dice, FALLS, ink } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Values } from "../../engine/things/types";
import { growBare } from "./bare-tree";
import { extraKnob, flat } from "./parts/bark";
import { bud, fallen } from "./parts/blossom";
import { along } from "./parts/bough";
import { around, Crown, type LeafForm } from "./parts/crown";
import { choose, count, sheds, slider, stage, swatch, tree, treeHabit } from "./parts/stand";

/** 玉兰的瓣：厚厚的长勺子，往里兜着，尖端圆 */
const SPOON: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, 0.08 + t ** 1.15 * 0.88)) ** 0.62 * (0.62 + 0.38 * t),
  half: 0.33,
  rise: -0.1,
  curl: -0.13,
  cup: 0.62,
  ragged: 0,
  fade: 1.15,
  grain: 3,
  round: true,
};
const inks = (v: Values): LeafInk => {
  const main = ink(str(v, "petal")),
    hex = (c: T.Color) => "#" + c.getHexString();
  return { main: str(v, "petal"), deep: str(v, "root"), light: hex(blend(main, ink("#fffdf6"), 0.72)) };
};
/** 一朵：外面五六瓣张开，里面三瓣还拢着，直直地朝上，像一只小酒杯 */
const cup = (
  c: Crown,
  o: { at: T.Vector3; dir: T.Vector3; size: number; open: number; ink: LeafInk; seed: number },
) => {
  const r = dice(o.seed),
    turn = r() * 6.28,
    luck = r();
  for (const inner of c.detail === 2 ? [0] : [1, 0]) {
    const n = inner ? 3 : c.detail === 2 ? 4 : 6;
    for (let k = 0; k < n; k++) {
      const out = around(o.dir, turn + inner * 0.5 + ((k + r.of(-0.12, 0.12)) / n) * 6.2832),
        tilt = (inner ? 0.16 : 0.42 + (k % 2) * 0.16) * o.open + 0.06,
        up = o.dir.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(out, Math.sin(tilt)).normalize();
      c.add({
        form: SPOON,
        at: o.at.clone().addScaledVector(out, o.size * 0.06),
        along: up,
        /* 正面朝里：瓣的两边往花心兜 */
        face: out.clone().negate().addScaledVector(up, out.dot(up)).normalize(),
        length: o.size * (inner ? 0.92 : 1) * r.of(0.93, 1.06) * (c.detail === 2 ? 1.15 : 1),
        lit: 0.62 + inner * 0.12 + r.of(-0.05, 0.05),
        puff: out.clone().multiplyScalar(0.8).addScaledVector(o.dir, 0.55).normalize(),
        hub: o.at,
        sway: 0.25,
        luck,
        fate: FALLS,
        ink: o.ink,
        bright: true,
      });
    }
  }
};
/** 玉兰：没长叶子先开花，光光的枝头上，一朵朵大花直直地朝天立着 */
export const magnoliaTree = tree({
  id: "magnolia-tree",
  name: "玉兰",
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
    choose(
      "stage",
      "开到几成",
      [
        ["full", "盛开"],
        ["bud", "含苞"],
        ["fall", "半落"],
      ],
      ["full", "bud", "fall"],
      { zone: "flower" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "shelf", "moss"]),
    slider("tall", "多高", 0.9, 2.8, 1.75, { u: "米", roam: [1.45, 2.2] }),
    slider("thick", "树干多粗", 0.5, 1.8, 0.8, { u: "倍", roam: [0.68, 1.05] }),
    slider("boughs", "几根大枝", 2, 9, 5, { step: 1, u: "根", d: 0, roam: [4, 6] }),
    slider("open", "枝条张多开", 0.1, 1, 0.74, { roam: [0.55, 0.9] }),
    slider("rise", "枝梢往上翘", -0.4, 1.8, 1.5, { roam: [1.2, 1.7] }),
    slider("twigs", "小枝多密", 0, 1.6, 0.8, { u: "倍", roam: [0.7, 0.95] }),
    slider("blooms", "几朵花", 0, 60, 26, { step: 1, u: "朵", d: 0, roam: [20, 32] }),
    slider("bloom", "花多大", 0.5, 1.8, 1, { u: "倍", roam: [0.9, 1.2] }),
    swatch("petal", "花瓣", "#f7d3da", ["#fdf6ea", "#dba0c0", "#f6e7a8"], "leaf"),
    swatch("root", "花瓣根上", "#db7f9d", ["#ecd9b0", "#a4588c", "#d9bb5c"], "leaf"),
    swatch("bark", "树干", "#93806f", ["#867a72", "#a08c78"]),
  ],
  cast: [
    { form: "one", stage: "full", extra: "none", tall: 1.75 },
    { form: "twin", stage: "full", extra: "none", tall: 1.95, boughs: 6, blooms: 28 },
    { form: "one", stage: "bud", extra: "none", tall: 2.15, open: 0.5 },
    { form: "lean", stage: "full", extra: "none", tall: 1.6, open: 0.9 },
    { form: "one", stage: "fall", extra: "moss", tall: 1.6, thick: 1.1, open: 0.9 },
    { form: "one", stage: "full", extra: "none", tall: 1.35, boughs: 6, bloom: 1.2, blooms: 22, thick: 0.9 },
  ],
  staging: stage("garden east village town", 0.6, { as: ["tree", "far", "hero"], k: 1.2, clime: "cool" }),
  habit: treeHabit({ give: 0.5, litter: [sheds("petal", 7, 0.13, ["petal"], { need: "blooms", every: 4 })] }),
  foot: (v) => 0.145 * 1.95 * num(v, "thick"),
  bare: 0.16,
  grow(l, v, i, detail) {
    const own = { fork: 0.26, bend: 0.75, last: 0, leaf: "#9cbf6c", ...v },
      form = str(v, "form"),
      stage = str(v, "stage"),
      side = (i % 2 ? 0 : Math.PI) + (dice(i * 71 + 3)() - 0.5) * 0.6,
      colours = inks(v),
      crown = new Crown(l.leafy, detail, colours, 0),
      twigs =
        form === "twin"
          ? [
              ...growBare(l, crown, own, i, detail, {
                to: flat(side, 0.24),
                foot: flat(side, 0.05),
                k: 0.8,
                boughs: 0.55,
              }),
              ...growBare(l, crown, own, i + 6, detail, {
                to: flat(side + Math.PI, 0.28),
                foot: flat(side + Math.PI, 0.05),
                k: 0.66,
                boughs: 0.5,
                high: 0.82,
              }),
            ]
          : growBare(
              l,
              crown,
              own,
              i,
              detail,
              form === "lean" ? { to: flat(side, 0.4), bow: 0.16 } : undefined,
            ),
      r = dice(i * 37 + 3),
      size = 0.165 * num(v, "bloom"),
      taken: T.Vector3[] = [],
      want = Math.round(count(v, "blooms") * (stage === "fall" ? 0.6 : 1));
    /* 先开在每根枝的梢头，不够再往枝中间找 */
    for (let k = 0, n = 0; n < want && k < want * 6; k++) {
      const tip = k < twigs.length,
        { at, dir } = along(twigs[k % twigs.length].path, tip ? 0.985 : r.of(0.45, 0.9));
      if (at.y < num(v, "tall") * 0.3 || taken.some((p) => p.distanceTo(at) < size * 0.95)) continue;
      taken.push(at);
      const up = dir
          .clone()
          .multiplyScalar(tip ? 0.5 : 0.1)
          .add(new T.Vector3(r.of(-0.2, 0.2), 1, r.of(-0.2, 0.2)))
          .normalize(),
        shut = stage === "bud" ? n % 3 > 0 : n % 6 === 5;
      if (shut)
        bud(crown, {
          at,
          dir: up,
          size: size * r.of(0.24, 0.3),
          petals: { deep: colours.deep, main: colours.main, light: colours.light },
          calyx: "#9a9a78",
          seed: i * 40 + n,
        });
      else
        cup(crown, {
          at,
          dir: up,
          size: size * r.of(0.88, 1.1),
          open: r.of(0.75, 1.25),
          ink: colours,
          seed: i * 40 + n,
        });
      n++;
    }
    crown.bake();
  },
  litter(c, v, i) {
    const stage = str(v, "stage");
    if (stage === "bud" || !count(v, "blooms")) return;
    const foot = 0.145 * 1.95 * num(v, "thick");
    fallen(c, {
      petals: true,
      form: { ...SPOON, rise: 0.1, curl: 0.06, cup: 0.3 },
      ink: inks(v),
      n: stage === "fall" ? 20 : 8,
      from: foot + 0.03,
      to: foot + 0.32,
      size: 0.12 * num(v, "bloom"),
      seed: i + 9,
    });
  },
});

export default magnoliaTree;
