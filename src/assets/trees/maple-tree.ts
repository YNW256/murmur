import { blend, ink } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Values } from "../../engine/things/types";
import { fallen } from "./parts/blossom";
import { dress, extraKnob, FACE } from "./parts/bark";
import { cloudKnobs, growClouds } from "./parts/clouds";
import { Crown, type InkOf, type LeafForm } from "./parts/crown";
import { count, slider, stage, swatch, tree, woodInk } from "./parts/stand";

/** 枫叶：五个尖，中间的最长，尖和尖之间凹进去 */
const PALM: LeafForm = {
  outline: (t) => (t < 0.5 ? 0.45 + 0.55 * (t / 0.5) : 1 - ((t - 0.5) / 0.5) ** 1.3),
  half: 0.6,
  rise: -0.2,
  curl: 0.1,
  cup: 0.12,
  ragged: 0.05,
  fade: 0.42,
  grain: 1,
  heart: 0.3,
  rim: [
    [
      [0, 0],
      [0.05, 0.16],
      [0.05, 0.84],
      [0.27, 0.5],
      [0.4, 0.74],
      [0.7, 1],
      [0.62, 0.6],
      [0.56, 0.3],
      [0.76, 0.32],
      [1, 0],
    ],
    [
      [0, 0],
      [0.05, 0.84],
      [0.28, 0.46],
      [0.7, 1],
      [0.57, 0.32],
      [1, 0],
    ],
    [
      [0, 0],
      [0.08, 0.84],
      [0.32, 0.5],
      [0.7, 0.98],
      [1, 0],
    ],
  ],
};
const hex = (c: { getHexString(): string }) => "#" + c.getHexString();
const inks = (v: Values): LeafInk[] => {
  const of = (key: string, light: string, deep: string): LeafInk => ({
    light: hex(blend(ink(str(v, key)), ink(light), 0.4)),
    main: str(v, key),
    deep: hex(blend(ink(str(v, key)), ink(deep), 0.42)),
  });
  return [
    of("green", "#d6e58a", "#3f8059"),
    of("amber", "#ffd98c", "#b35a37"),
    of("red", "#f3a170", "#a8434a"),
  ];
};
/** 枫树：矮干张开几根大枝，托着一层层扁扁的叶团，每片都是五个尖的掌状叶 */
export const mapleTree = tree({
  id: "maple-tree",
  name: "枫树",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("trunk", "树干多高", 0.25, 1.2, 0.6, { u: "米", roam: [0.45, 0.95] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.4] }),
    slider("wide", "树冠多宽", 0.5, 1.5, 0.98, { step: 0.02, u: "米", roam: [0.72, 1.16] }),
    slider("clouds", "几团叶子", 1, 10, 9, { step: 1, u: "团", d: 0, roam: [5, 9] }),
    slider("cloud", "每团多大", 0.2, 0.65, 0.37, { step: 0.01, u: "米", roam: [0.32, 0.46] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("blush", "红了几成", 0, 1, 0.74, { roam: [0, 1] }),
    slider("fall", "地上几片落叶", 0, 60, 12, { step: 1, u: "片", d: 0, roam: [4, 30] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.75),
    swatch("red", "红叶", "#d4634a", ["#c9524e", "#b4505a"]),
    swatch("amber", "橙叶", "#e89a55", ["#e6ab54", "#e58a58"]),
    swatch("green", "绿叶", "#8fbb62", ["#a3c564", "#7eb074"]),
    swatch("bark", "树干", "#97796a", ["#8c7468", "#a5876e"]),
  ],
  cast: [
    { form: "one", shape: "round", extra: "none", trunk: 0.62, blush: 0.76, clouds: 9 },
    { form: "lean", shape: "side", extra: "none", trunk: 0.84, blush: 1, clouds: 7, cloud: 0.4, fall: 22 },
    { form: "twin", shape: "flat", extra: "none", trunk: 0.86, blush: 0.52, clouds: 8, wide: 1.12 },
    {
      form: "one",
      shape: "tall",
      extra: "none",
      trunk: 0.66,
      blush: 0.92,
      clouds: 7,
      cloud: 0.42,
      wide: 0.8,
    },
    { form: "one", shape: "flat", extra: "none", trunk: 0.72, blush: 0, clouds: 8, wide: 1.06, fall: 0 },
    {
      form: "one",
      shape: "round",
      extra: "stub",
      trunk: 0.94,
      blush: 0.56,
      clouds: 6,
      cloud: 0.44,
      thick: 1.4,
    },
  ],
  turns: true,
  staging: stage("east village valley garden wild", 0.85, {
    as: ["tree", "far", "hero"],
    k: 1.2,
    clime: "cool",
  }),
  foot: (v) => 0.12 * 1.95 * num(v, "thick"),
  leaves: 0.8,
  bare: 0.18,
  grow(l, v, i, detail) {
    const [green, amber, red] = inks(v),
      blush = num(v, "blush"),
      crown = new Crown(l.leafy, detail, blush > 0.7 ? red : blush > 0.3 ? amber : green, num(v, "depth"));
    const { bark } = growClouds(
      l,
      crown,
      {
        stems: str(v, "form"),
        shape: str(v, "shape"),
        high: num(v, "trunk"),
        thick: 0.12 * num(v, "thick"),
        wide: num(v, "wide"),
        clouds: count(v, "clouds"),
        size: num(v, "cloud"),
        squash: 0.62,
        rise: 0.84,
        form: PALM,
        leaf: 0.34 * num(v, "leaf") * (0.55 + num(v, "cloud") * 1.1),
        shell: 32,
        /* 一团一团地红，朝天的先红 */
        inkOf:
          (k): InkOf =>
          (d, luck) => {
            const t =
              blush * 1.7 - 0.35 + 0.13 * d.y + (luck - 0.5) * 0.24 + 0.2 * Math.sin(k * 2.4 + i * 1.7);
            return t > 0.72 ? red : t > 0.22 ? amber : green;
          },
        lit: 0.1,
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
    const foot = 0.12 * 1.95 * num(v, "thick"),
      [green, amber, red] = inks(v),
      blush = num(v, "blush");
    fallen(c, {
      form: { ...PALM, rise: 0.08 },
      ink: red,
      inks: blush > 0.6 ? [red, amber] : blush > 0.2 ? [amber, green] : [green],
      n: count(v, "fall"),
      from: foot + 0.03,
      to: foot + 0.36,
      size: 0.11,
      seed: i + 33,
    });
  },
});

export default mapleTree;
