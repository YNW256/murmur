import * as T from "three";
import { dice, TURNS } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Values } from "../../engine/things/types";
import { fallen, floret, PETAL, petalInk } from "./parts/blossom";
import { extraKnob } from "./parts/bark";
import { choose, sheds, slider, stage, swatch, tree, treeHabit } from "./parts/stand";
import { growWeeping } from "./willow-tree";

const inks = (v: Values): LeafInk => ({ deep: str(v, "deep"), main: str(v, "main"), light: str(v, "light") });
/** 垂枝樱：和柳树一样的骨架，垂下来的每一条都开满小花，像一道粉色的瀑布 */
export const weepingCherry = tree({
  id: "weeping-cherry",
  name: "垂枝樱",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["one", "独干"],
        ["twin", "双干"],
      ],
      ["one", "twin"],
      { zone: "trunk" },
    ),
    choose(
      "shape",
      "树冠样子",
      [
        ["round", "四面垂"],
        ["side", "往一边披"],
      ],
      ["round", "side"],
      { zone: "crown" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("tall", "多高", 1, 2.8, 1.9, { u: "米", roam: [1.6, 2.4] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.4] }),
    slider("bend", "树干多弯", 0, 0.45, 0.2, { step: 0.01, u: "米", roam: [0.08, 0.4] }),
    slider("wide", "大枝伸多远", 0.4, 1.4, 0.92, { step: 0.02, u: "米", roam: [0.76, 1.1] }),
    slider("boughs", "几股大枝", 3, 9, 6, { step: 1, u: "股", d: 0 }),
    slider("strands", "一股几条", 1, 7, 4, { step: 1, u: "条", d: 0 }),
    slider("hang", "垂多长", 0.2, 1, 0.7, { roam: [0.5, 0.92] }),
    slider("petal", "小花多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.12] }),
    slider("swing", "风里摆多大", 0, 3, 1, { u: "倍" }),
    swatch("light", "外层花瓣", "#ffe9e8", ["#fffaf6", "#fbc5d0", "#fbe4f0"], "leaf"),
    swatch("main", "花瓣", "#f9b9c3", ["#fde6e8", "#ee8fa6", "#ecb8d6"], "leaf"),
    swatch("deep", "里层", "#e48599", ["#efb0ba", "#cf6480", "#c98ab6"], "leaf"),
    swatch("bark", "树干", "#8f7265", ["#7f6a62", "#a07f6b"]),
  ],
  cast: [
    { form: "one", shape: "round", extra: "none", tall: 1.9, hang: 0.7 },
    { form: "one", shape: "round", extra: "none", tall: 2.4, wide: 0.82, hang: 0.9 },
    { form: "one", shape: "side", extra: "moss", tall: 1.9, wide: 0.96, bend: 0.4, hang: 0.8 },
    { form: "one", shape: "round", extra: "hollow", tall: 1.6, wide: 1.08, thick: 1.5, hang: 0.5, bend: 0.1 },
    { form: "twin", shape: "round", extra: "none", tall: 2.1, wide: 1.06, hang: 0.62, bend: 0.28 },
    { form: "one", shape: "round", extra: "none", tall: 1.7, wide: 0.74, hang: 0.94, bend: 0.3 },
  ],
  staging: stage("east garden water festival village", 0.85, {
    as: ["tree", "hero", "mid"],
    k: 1.2,
    most: 2,
    clime: "cool",
  }),
  habit: treeHabit({
    give: 0.55,
    hz: 0.95,
    hush: 0.07,
    rustle: 1.5,
    litter: [sheds("petal", 24, 0.08, ["light", "main", "main"], { every: 1.6 })],
  }),
  foot: (v) => 0.12 * 1.95 * num(v, "thick") * (v.form === "twin" ? 1.2 : 1),
  leaves: 0.7,
  bare: 0.18,
  top: 0.8,
  grow(l, v, i, detail) {
    const size = 0.068 * num(v, "petal") * [1, 1.16, 1.62][detail];
    growWeeping(l, { leaf: 1, ...v }, i, detail, {
      gap: [0.139, 0.15, 0.13][detail],
      ink: inks(v),
      /* 和樱树一样：花谢了长叶子，秋天跟着变黄 */
      fate: TURNS,
      crest(c, at, R, tall) {
        /* 树顶：一朵挨一朵铺成一顶矮帽子，底下垫一小团深的 */
        c.pith(at, R * 0.86, tall * 0.8, i + 77, -0.3, 0.5);
        const r = dice(i * 131 + 7),
          n = Math.round([100, 84, 50][detail] * Math.min(1.3, (R / 0.6) ** 1.6)),
          own = 0.087 * num(v, "petal") * [1, 1.15, 1.75][detail];
        for (let k = 0; k < n; k++) {
          const y = 0.99 - ((k + 0.5) / n) * 1.22,
            q = Math.sqrt(1 - y * y),
            a = k * 2.399963 + r.of(-0.2, 0.2),
            bump = 1 + 0.07 * Math.sin(a * 4 + y * 3) + r.of(-0.05, 0.05),
            dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
            up = new T.Vector3(dir.x * 0.6, y + 0.5, dir.z * 0.6).normalize();
          floret(c, {
            at: new T.Vector3(at.x + dir.x * R * bump, at.y + y * tall * bump, at.z + dir.z * R * bump),
            dir: up
              .clone()
              .add(new T.Vector3(r.of(-0.5, 0.5), 0.1, r.of(-0.5, 0.5)))
              .normalize(),
            puff: up,
            size: own * r.of(0.86, 1.16),
            lit: 0.56 + 0.3 * y + r.of(-0.12, 0.12),
            hub: at,
            seed: i * 7000 + k,
            plain: y < 0,
            notch: 0.66,
          });
        }
      },
      put(c, d) {
        const r = dice(d.seed);
        floret(c, {
          at: d.at,
          dir: d.out
            .clone()
            .add(new T.Vector3(r.of(-0.6, 0.6), r.of(-0.5, 0.4), r.of(-0.6, 0.6)))
            .normalize(),
          puff: d.out
            .clone()
            .add(new T.Vector3(0, 0.4, 0))
            .normalize(),
          /* 越往梢头越小，最后收成一个尖 */
          size: size * r.of(0.86, 1.16) * (1 - 0.42 * d.t ** 3),
          lit: d.lit + 0.12,
          hub: d.at,
          seed: d.seed,
          /* 里圈那几条、快到梢头的省一点 */
          plain: d.lit < 0.3 || d.t > 0.86,
          notch: 0.66,
          sway: d.sway,
        });
      },
    });
  },
  litter(c, v, i) {
    const foot = 0.12 * 1.95 * num(v, "thick");
    fallen(c, {
      petals: true,
      form: PETAL,
      ink: petalInk(str(v, "main"), "#eeb964"),
      n: 34,
      from: foot + 0.02,
      to: foot + 0.4,
      size: 0.05,
      seed: i + 3,
    });
  },
});

export default weepingCherry;
