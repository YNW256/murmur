import * as T from "three";
import { dice, smooth } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import type { Lump } from "../../engine/kit/clay";
import { Bark, dress, extraKnob, FACE, flat } from "./parts/bark";
import { cluster } from "./parts/clouds";
import { Crown, type LeafForm } from "./parts/crown";
import { fruit } from "./parts/fruit";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";
import { ROUND_LEAF } from "./round-tree";

const SMALL: LeafForm = { ...ROUND_LEAF, half: 0.4, rise: -0.24, grain: 3 };
const DUSTY: LeafInk = { light: "#c5cf82", main: "#97ae69", deep: "#668a60" };
/** 猴面包树：像只大瓶子的胖树干，到顶上才伸出几根又短又粗的枝，枝头各顶着一小撮叶子 */
export const baobabTree = tree({
  id: "baobab-tree",
  name: "猴面包树",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["bottle", "瓶子"],
        ["drum", "圆筒"],
        ["pair", "两根并着"],
      ],
      ["bottle", "drum", "pair"],
      { zone: "trunk" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest"]),
    slider("tall", "多高", 1.2, 3, 1.95, { u: "米", roam: [1.6, 2.5] }),
    slider("thick", "树干多粗", 0.5, 1.6, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("belly", "肚子多鼓", 0, 1, 0.6, { roam: [0.25, 1] }),
    slider("boughs", "几根大枝", 3, 10, 7, { step: 1, u: "根", d: 0, roam: [6, 8] }),
    slider("wide", "大枝伸多远", 0.3, 1.2, 0.72, { step: 0.02, u: "米", roam: [0.6, 0.86] }),
    slider("cloud", "每团多大", 0.1, 0.4, 0.24, { step: 0.01, u: "米", roam: [0.2, 0.29] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.12] }),
    slider("fruits", "结几颗果", 0, 14, 0, { step: 1, u: "颗", d: 0, roam: [0, 5] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.6),
    ...colourKnobs(
      DUSTY,
      "#b59a88",
      [
        { light: "#b2d08a", main: "#80ad6c", deep: "#528764" },
        { light: "#dbcd7c", main: "#b8a95c", deep: "#87854f" },
      ],
      ["#a38c80", "#c2a58c"],
    ),
  ],
  cast: [
    { form: "bottle", extra: "none", tall: 1.95, belly: 0.6 },
    { form: "drum", extra: "none", tall: 2.45, thick: 0.9, boughs: 7 },
    { form: "pair", extra: "none", tall: 2.1, boughs: 8, thick: 0.95 },
    { form: "bottle", extra: "none", tall: 1.55, belly: 1, thick: 1.15, boughs: 6, wide: 0.6 },
    { form: "drum", extra: "hollow", tall: 1.8, thick: 1.15, wide: 0.84 },
    { form: "bottle", extra: "none", tall: 2.2, belly: 0.3, thick: 0.85, wide: 0.86, boughs: 8 },
  ],
  turns: true,
  staging: stage("wild coast ruin valley", 0.85, {
    as: ["tree", "hero", "far"],
    k: 1.2,
    most: 2,
    clime: "hot",
  }),
  habit: treeHabit({ give: 0.25, hz: 1.8 }),
  foot: (v) => 0.3 * 1.3 * num(v, "thick") * (v.form === "pair" ? 1.25 : 1),
  bare: 0.2,
  top: 1.2,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      all = count(v, "boughs"),
      side = (i % 2 ? 0 : Math.PI) + 0.25;
    if (v.form === "pair") {
      bottle(l, crown, v, i, detail, {
        at: flat(side, 0.17),
        k: 0.82,
        high: 1,
        n: Math.ceil(all * 0.56),
        to: side,
      });
      bottle(l, crown, v, i + 6, detail, {
        at: flat(side + Math.PI, 0.2),
        k: 0.68,
        high: 0.78,
        n: Math.floor(all * 0.44),
        to: side + Math.PI,
      });
    } else bottle(l, crown, v, i, detail, { k: 1, high: 1, n: all });
    crown.bake();
  },
});
/** 一只瓶子似的树干，顶上一圈短枝。to 是往哪边歪 */
const bottle = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o: { at?: T.Vector3; k: number; high: number; n: number; to?: number },
) => {
  const r = dice(i * 127 + 31),
    tall = num(v, "tall") * o.high,
    H = tall * 0.72,
    fat = 0.3 * num(v, "thick") * o.k,
    belly = v.form === "bottle" ? num(v, "belly") : v.form === "drum" ? 0.06 : 0.3,
    colours = woodInk(v),
    at = o.at ?? new T.Vector3(),
    lean = flat(o.to ?? r() * 6.28, (o.to === undefined ? 0.05 : 0.14) * tall),
    on = (t: number) =>
      at
        .clone()
        .addScaledVector(lean, t ** 1.4)
        .setY(H * t),
    path = [on(0).setY(-0.05), on(0.3), on(0.62), on(1), on(1.08)],
    first = l.solid.idx.length;
  trunk(
    l.solid,
    {
      path,
      thick: fat,
      slim: !!o.at,
      flare: 0.32,
      toes: 7,
      turn: r() * 6,
      colours,
      shade: H * 1.5,
      seed: i + 1,
      /* 肚子在下半截最鼓，到顶上收成瓶颈，头是圆的 */
      fat: (t) =>
        fat *
        (0.94 +
          belly * 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.08)) -
          0.42 * smooth(0.42, 0.98, t) * (0.7 + 0.3 * belly)) *
        Math.sqrt(Math.max(0.05, 1 - smooth(0.9, 1.005, t) ** 2)),
    },
    detail,
  );
  const bark = new Bark(l.solid, path, colours, first, detail);
  if (!o.at) dress(l, bark, str(v, "extra"), { high: H * 0.72, side: FACE + (i - 2.5) * 0.15, seed: i + 1 });
  const a0 = r() * 6.28,
    tuft = (p: T.Vector3, R: number, seed: number, lit: number) =>
      cluster(crown, {
        at: p,
        R,
        squash: 0.62,
        form: SMALL,
        leaf: 0.15 * num(v, "leaf") * (0.6 + R * 1.5),
        count: Math.round(33 * (R / 0.24) ** 1.2),
        seed,
        lit,
      });
  for (let k = 0; k < o.n; k++) {
    const r = dice(i * 127 + k * 11 + 220),
      /* 一圈往外伸的，正中一两根往上 */
      up = k >= o.n - (o.n > 5 ? 2 : 1),
      a = a0 + k * (up ? 3.1 : 6.2832 / Math.max(1, o.n - (o.n > 5 ? 2 : 1))) + r.of(-0.2, 0.2),
      out = flat(a),
      far = num(v, "wide") * (0.5 + 0.5 * o.k) * (up ? r.of(0.22, 0.34) : r.of(0.86, 1.1)),
      rise = (tall - H) * (up ? r.of(0.95, 1.1) : r.of(0.42, 0.68)),
      from = bark.core(H * (up ? 0.95 : r.of(0.86, 0.94))),
      to = from
        .clone()
        .addScaledVector(out, far)
        .setY(H + rise),
      R = num(v, "cloud") * (0.6 + 0.4 * o.k) * r.of(0.88, 1.12);
    branch(
      l.solid,
      {
        from,
        to,
        thick: fat * r.of(0.24, 0.32),
        stem: fat * 0.46,
        tip: 0.42,
        sag: up ? 0.02 : 0.14,
        colours,
        shade: 1e6,
        seed: i * 7 + k,
        cap: true,
      },
      detail,
    );
    tuft(to.clone().setY(to.y + R * 0.3), R, i * 60 + k, 0.08);
    /* 半路上再分一小撮 */
    if (!up && k % 2 === 0) {
      const mid = from
        .clone()
        .lerp(to, 0.62)
        .add(flat(a + (k % 4 ? 0.9 : -0.9), 0.16, 0.13));
      if (detail < 2)
        branch(
          l.solid,
          {
            from: from.clone().lerp(to, 0.5),
            to: mid,
            thick: fat * 0.13,
            stem: fat * 0.18,
            twig: true,
            colours,
            shade: 1e6,
            seed: i + k,
          },
          detail,
        );
      tuft(mid.clone().setY(mid.y + R * 0.16), R * 0.66, i * 60 + k + 30, 0.02);
    }
    if (k < count(v, "fruits") && !up)
      fruit(crown, "lemon", {
        at: to.clone().add(flat(a + 0.5, R * 0.5, -R * 0.72)),
        R: 0.056,
        red: "#a9925c",
        seed: i + k,
        sway: 1,
      });
  }
};

export default baobabTree;
