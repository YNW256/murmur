import { Vector3 } from "three";
import { dice } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE, flat } from "./parts/bark";
import { Crown, type LeafForm } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

const BLUE: LeafInk = { light: "#a9cfa9", main: "#6fa68d", deep: "#467c74" };
/** 一枝针叶画成一片窄窄的扇面，尖儿往下耷拉 */
const SPRIG: LeafForm = {
  outline: OUTLINES.fan,
  half: 0.24,
  rise: -0.2,
  curl: 0.08,
  cup: -0.18,
  ragged: 0.05,
  fade: 0.66,
  grain: 3,
};
const UP = new Vector3(0, 1, 0);
/** 一盘：一枝枝从枝条上往四面伸，平平的，往外那头长一点；下面一圈暗，上面一圈短、亮 */
const plate = (
  c: Crown,
  o: { at: Vector3; out: Vector3; R: number; plump: number; leaf: number; lit: number; seed: number },
) => {
  const r = dice(o.seed * 7 + 3),
    side = new Vector3(-o.out.z, 0, o.out.x),
    far = c.detail === 2,
    lid = c.lid(o.at.clone().setY(o.at.y + o.R * o.plump * 0.6), UP, o.R * 0.95);
  for (const upper of [0, 1]) {
    const n = Math.max(5, Math.round((((upper ? 9 : 12) * (far ? 0.6 : 1)) / o.leaf) * (0.72 + o.R * 0.7))),
      turn = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = turn + ((k + r.of(-0.22, 0.22)) / n) * 6.2832,
        way = o.out
          .clone()
          .multiplyScalar(Math.cos(a) * 1.22 + 0.1)
          .addScaledVector(side, Math.sin(a) * 0.86),
        long = way.length() * o.R * (upper ? 0.76 : 1) * r.of(0.9, 1.08),
        /* 上面一圈鼓起来一点，下面一圈平着、尖儿垂 */
        tilt = upper ? 0.16 + o.plump * 0.4 : -0.08,
        along = way
          .normalize()
          .multiplyScalar(Math.cos(tilt))
          .addScaledVector(UP, Math.sin(tilt))
          .normalize();
      c.add({
        form: {
          ...SPRIG,
          half: Math.min(0.4, ((Math.PI * 0.86) / n) * (far ? 1.5 : 1.12)),
          rise: upper ? -0.3 : -0.18,
        },
        at: o.at.clone().add(new Vector3(0, upper ? 0.012 : -0.012, 0)),
        along,
        face: UP.clone().addScaledVector(along, -along.y).normalize().applyAxisAngle(along, r.of(-0.3, 0.3)),
        length: long,
        lit: o.lit + (upper ? 0.56 : 0.3) + r.of(-0.1, 0.1),
        puff: along
          .clone()
          .setY(0)
          .multiplyScalar(0.5)
          .add(new Vector3(0, 0.8, 0))
          .normalize(),
        hub: o.at,
        sway: 0.6,
        lid,
      });
    }
  }
};
/** 雪松：笔直的一根干，枝条一层层平平地伸开，像叠着的盘子，越往上越小，层和层之间透着空 */
export const cedarTree = tree({
  id: "cedar-tree",
  name: "雪松",
  knobs: [
    choose(
      "shape",
      "树冠样子",
      [
        ["cone", "上小下大"],
        ["flat", "平顶"],
        ["side", "风吹偏了"],
      ],
      ["cone", "flat", "side"],
      { zone: "crown" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf"]),
    slider("tall", "多高", 1.4, 3.4, 2.55, { u: "米", roam: [2, 3] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.25] }),
    slider("low", "树干露多高", 0.2, 1.2, 0.56, { u: "米", roam: [0.4, 0.8] }),
    slider("wide", "底下多宽", 0.4, 1.4, 0.94, { step: 0.02, u: "米", roam: [0.78, 1.1] }),
    slider("pads", "几层枝条", 8, 26, 17, { step: 1, u: "层", d: 0, roam: [15, 20] }),
    slider("plump", "枝条翘多少", 0, 1, 0.3, { roam: [0.15, 0.5] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.94, 1.12] }),
    ...colourKnobs(
      BLUE,
      "#93796a",
      [
        { light: "#b4d08c", main: "#7bab70", deep: "#4d8264" },
        { light: "#c0d6c6", main: "#8fb3a8", deep: "#5e8a8a" },
      ],
      ["#84706a", "#a38a78"],
    ),
  ],
  cast: [
    { shape: "cone", extra: "none", tall: 2.55 },
    { shape: "flat", extra: "none", tall: 2.2, wide: 1.1, thick: 1.25, pads: 15, low: 0.7 },
    { shape: "cone", extra: "none", tall: 3, wide: 0.86, pads: 19 },
    { shape: "side", extra: "none", tall: 2.4, wide: 1.06, pads: 16, low: 0.6 },
    { shape: "cone", extra: "none", tall: 1.95, wide: 1.02, pads: 14, low: 0.4 },
    { shape: "flat", extra: "stub", tall: 2.75, wide: 0.92, pads: 15, low: 0.9 },
  ],
  turns: false,
  staging: stage("winter wild valley ruin town", 0.75, {
    as: ["tree", "far", "hero"],
    k: 1.1,
    most: 3,
    clime: "cool",
  }),
  habit: treeHabit({ give: 0.45, hz: 1.2, rustle: 0.8, litter: undefined }),
  foot: (v) => 0.12 * 1.95 * num(v, "thick"),
  bare: 0.16,
  top: 1.2,
  grow(l, v, i, detail) {
    const r = dice(i * 139 + 37),
      H = num(v, "tall"),
      W = num(v, "wide"),
      low = Math.min(num(v, "low"), H * 0.42),
      n = count(v, "pads"),
      thick = 0.12 * num(v, "thick"),
      shape = str(v, "shape"),
      colours = woodInk(v),
      side = (i % 2 ? 0 : Math.PI) + r.of(-0.3, 0.3),
      a0 = r() * 6.28,
      lean = shape === "side" ? 0.12 * H : 0.03,
      on = (y: number) => flat(side, lean * (y / H) ** 1.5, y),
      path = [flat(0, 0, -0.05), on(H * 0.2), on(H * 0.45), on(H * 0.72), on(H * 0.96)],
      first = l.solid.idx.length;
    trunk(
      l.solid,
      { path, thick, taper: 0.2, flare: 1.4, toes: 5, turn: r() * 6, colours, shade: H * 2, seed: i + 1 },
      detail,
    );
    dress(l, new Bark(l.solid, path, colours, first, detail), str(v, "extra"), {
      high: low,
      side: FACE + (i - 2.5) * 0.2,
      seed: i + 1,
    });
    const crown = new Crown(l.leafy, detail, leafInk(v), 0.7);
    for (let k = 0; k < n; k++) {
      const r = dice(i * 139 + k * 13 + 230),
        t = k / (n - 1),
        top = k === n - 1,
        a = a0 + k * 2.399963 + r.of(-0.2, 0.2),
        out = flat(a),
        /* 往哪边多伸一点 */
        bias = shape === "side" ? 1 + 0.5 * Math.cos(a - side) : 1,
        reach =
          W *
          (shape === "flat" ? (1 - t ** 2.6 * 0.62) * (0.8 + 0.2 * Math.sin(t * 3)) : (1 - t) ** 0.85 + 0.1) *
          bias *
          r.of(0.92, 1.06),
        y = low + (H - low) * (shape === "flat" ? t ** 0.86 : t) * 0.97 + 0.04,
        R = top ? (shape === "flat" ? W * 0.44 : 0.17) : 0.13 + reach * 0.42,
        far = top ? 0 : Math.max(0.05, reach - R * 1.05),
        at = on(y).addScaledVector(out, far);
      if (!top) at.y -= far * 0.08;
      if (!top && (detail < 2 || k % 2))
        branch(
          l.solid,
          {
            from: on(y - 0.06 - far * 0.1),
            to: at.clone().addScaledVector(out, R * 0.3),
            thick: thick * (0.38 - 0.2 * t),
            stem: thick * (0.85 - 0.6 * t),
            tip: 0.4,
            sag: -0.06,
            colours,
            shade: 1e6,
            seed: i * 7 + k,
          },
          detail,
        );
      plate(crown, {
        at,
        out,
        R,
        plump: num(v, "plump") * (top && shape !== "flat" ? 2.4 : 1),
        leaf: num(v, "leaf"),
        lit: -0.03 + 0.14 * t,
        seed: i * 60 + k,
      });
    }
    /* 树尖：几枝贴拢的，收成一个尖 */
    if (shape !== "flat")
      for (let k = 0; k < 6; k++) {
        const out = flat(a0 + k * 1.047),
          along = out.clone().multiplyScalar(0.34).setY(-0.94).normalize();
        crown.add({
          form: { ...SPRIG, half: 0.28, outline: OUTLINES.oval },
          at: on(H).add(new Vector3(0, 0.05, 0)),
          along,
          face: out.clone().multiplyScalar(0.94).setY(0.34),
          length: 0.24,
          lit: 0.74,
          puff: out.clone().setY(0.6).normalize(),
          sway: 0.6,
        });
      }
    crown.bake();
  },
});

export default cedarTree;
