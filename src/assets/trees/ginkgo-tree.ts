import { blend, ink } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Values } from "../../engine/things/types";
import { fallen } from "./parts/blossom";
import { dress, extraKnob, FACE } from "./parts/bark";
import { cloudKnobs, growClouds } from "./parts/clouds";
import { Crown, type InkOf, type LeafForm } from "./parts/crown";
import { count, slider, stage, swatch, tree, woodInk } from "./parts/stand";

/** 银杏叶：细柄上一把打开的小扇子，扇边中间缺一个小口 */
const FAN: LeafForm = {
  outline: (t) => (t < 0.82 ? 0.05 + 0.95 * (t / 0.82) ** 1.5 : 1 - 0.5 * ((t - 0.82) / 0.18) ** 2),
  half: 0.6,
  rise: -0.16,
  curl: 0.1,
  cup: 0.22,
  ragged: 0.03,
  fade: 0.5,
  grain: 1,
  heart: 0.52,
  rim: [
    [
      [0, 0],
      [0.24, 0.05],
      [0.5, 0.5],
      [0.7, 0.88],
      [0.82, 1],
      [0.92, 0.92],
      [0.985, 0.6],
      [1, 0.28],
      [0.96, 0.06],
      [0.83, 0],
    ],
    [
      [0, 0],
      [0.28, 0.08],
      [0.76, 0.98],
      [0.94, 0.86],
      [1, 0.2],
      [0.84, 0],
    ],
  ],
};
/** 金黄、嫩绿两头，和当中的 */
const inks = (v: Values) => {
  const hex = (c: { getHexString(): string }) => "#" + c.getHexString(),
    of = (colour: string, deep: string): LeafInk => ({
      light: hex(blend(ink(colour), ink("#fff2b0"), 0.42)),
      main: colour,
      deep: hex(blend(ink(colour), ink(deep), 0.42)),
    }),
    gold = str(v, "gold"),
    green = str(v, "green");
  return [of(green, "#4f8f58"), of(hex(blend(ink(green), ink(gold), 0.55)), "#8c8a44"), of(gold, "#c07a34")];
};
/** 银杏：一团团小扇子叶，默认是秋天的金黄，脚下铺一层落叶 */
export const ginkgoTree = tree({
  id: "ginkgo-tree",
  name: "银杏",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("trunk", "树干多高", 0.3, 1.3, 0.72, { u: "米", roam: [0.5, 1.1] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.5] }),
    slider("wide", "树冠多宽", 0.4, 1.3, 0.84, { step: 0.02, u: "米", roam: [0.62, 1] }),
    slider("clouds", "几团叶子", 1, 10, 9, { step: 1, u: "团", d: 0, roam: [5, 9] }),
    slider("cloud", "每团多大", 0.2, 0.6, 0.31, { step: 0.01, u: "米", roam: [0.28, 0.4] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("ripe", "黄了几成", 0, 1, 1, { roam: [0, 1] }),
    slider("fall", "地上几片落叶", 0, 60, 18, { step: 1, u: "片", d: 0, roam: [6, 44] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.7),
    swatch("gold", "黄叶", "#f0c04c", ["#f3cc62", "#eab04a"]),
    swatch("green", "绿叶", "#a3c765", ["#94bd6c", "#b4cb62"]),
    swatch("bark", "树干", "#a3846b", ["#94806c"]),
  ],
  cast: [
    { form: "one", shape: "round", extra: "roots", trunk: 0.84, ripe: 1, clouds: 9, fall: 20 },
    { form: "one", shape: "tall", extra: "none", trunk: 0.66, ripe: 1, clouds: 8, wide: 0.72, fall: 40 },
    { form: "twin", shape: "round", extra: "none", trunk: 0.94, ripe: 0.5, clouds: 8, fall: 10 },
    {
      form: "one",
      shape: "tall",
      extra: "none",
      trunk: 0.8,
      ripe: 0,
      clouds: 7,
      wide: 0.7,
      cloud: 0.34,
      fall: 0,
    },
    { form: "lean", shape: "side", extra: "none", trunk: 0.84, ripe: 0.94, clouds: 7, cloud: 0.34, fall: 26 },
    {
      form: "one",
      shape: "flat",
      extra: "hollow",
      trunk: 0.86,
      ripe: 0.72,
      clouds: 9,
      thick: 1.6,
      wide: 0.98,
    },
  ],
  turns: true,
  staging: stage("east town village festival garden", 0.8, {
    as: ["tree", "far", "hero"],
    k: 1.2,
    clime: "cool",
  }),
  foot: (v) => 0.112 * 1.95 * num(v, "thick"),
  leaves: 0.7,
  bare: 0.18,
  grow(l, v, i, detail) {
    const [green, half, gold] = inks(v),
      ripe = num(v, "ripe"),
      crown = new Crown(l.leafy, detail, gold, num(v, "depth"));
    const { bark } = growClouds(
      l,
      crown,
      {
        stems: str(v, "form"),
        shape: str(v, "shape"),
        high: num(v, "trunk"),
        thick: 0.112 * num(v, "thick"),
        wide: num(v, "wide"),
        clouds: count(v, "clouds"),
        size: num(v, "cloud"),
        squash: 0.86,
        rise: 0.98,
        form: FAN,
        leaf: 0.285 * num(v, "leaf") * (0.55 + num(v, "cloud") * 1.3),
        shell: 29,
        /* 黄是从树顶、从外面开始的 */
        inkOf:
          (k): InkOf =>
          (d, luck) => {
            const t = ripe * 1.5 - 0.25 + 0.16 * d.y + (luck - 0.5) * 0.2 - (k % 3) * 0.06;
            return t > 0.75 ? gold : t > 0.32 ? half : green;
          },
        lit: 0.12,
        colours: woodInk(v),
        seed: i,
      },
      detail,
    );
    if (v.form !== "twin")
      dress(l, bark, str(v, "extra"), {
        high: num(v, "trunk"),
        side: FACE + (i - 2.5) * 0.2,
        seed: i + 1,
        shade: num(v, "trunk") * 1.6,
      });
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.112 * 1.95 * num(v, "thick"),
      all = inks(v),
      ripe = num(v, "ripe");
    fallen(c, {
      form: { ...FAN, rise: 0.08 },
      ink: all[2],
      inks: ripe > 0.6 ? [all[2]] : [all[1], all[2]],
      n: count(v, "fall"),
      from: foot + 0.02,
      to: foot + 0.34,
      size: 0.085,
      seed: i + 21,
    });
  },
});

export default ginkgoTree;
