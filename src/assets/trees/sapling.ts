import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { rope } from "../../engine/kit/rope";
import { OUTLINES } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { flat } from "./parts/bark";
import { Crown, star, type LeafForm } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";
import { LEAF_GREEN, ROUND_LEAF } from "./round-tree";

/** 树苗的叶子没几片，切得细一点 */
const BIG: LeafForm = { ...ROUND_LEAF, grain: 0 };
/** 叶子的几种样子 */
const KINDS: Record<string, LeafForm> = {
  round: BIG,
  heart: { ...BIG, outline: OUTLINES.heart, half: 0.46, rise: -0.3 },
  long: { ...BIG, outline: OUTLINES.oval, half: 0.27, rise: -0.34, curl: 0.2 },
};
const STICK = { base: "#dcbf92", light: "#f0dcb4", shade: "#b0926d" },
  ROPE = "#ecd6a8";
/** 小树苗：细细一根，顶着几簇大叶子，旁边插一根木棍扶着 */
export const sapling = tree({
  id: "sapling-tree",
  name: "小树苗",
  knobs: [
    choose(
      "kind",
      "叶子样子",
      [
        ["round", "圆叶"],
        ["heart", "心形叶"],
        ["long", "长叶"],
      ],
      ["round", "heart", "long"],
      { zone: "crown" },
    ),
    choose(
      "guard",
      "怎么扶着",
      [
        ["one", "一根木棍"],
        ["three", "三根木棍"],
        ["ring", "一圈小篱"],
      ],
      ["one", "three", "ring"],
      { zone: "trunk" },
    ),
    slider("tall", "多高", 0.5, 1.6, 0.95, { u: "米", roam: [0.7, 1.3] }),
    slider("thick", "树干多粗", 0.5, 2, 1, { u: "倍", roam: [0.85, 1.4] }),
    slider("tufts", "几簇叶子", 1, 8, 5, { step: 1, u: "簇", d: 0, roam: [3, 7] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.8, 1.25] }),
    slider("lean", "歪多少", 0, 0.3, 0.09, { step: 0.01, u: "米", roam: [0.03, 0.2] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.5),
    { t: "tog", key: "stake", name: "扶着的木棍", at: true },
    ...colourKnobs({ ...LEAF_GREEN, light: "#cbe08a", main: "#a3c96c" }, undefined, [
      { light: "#b4d79a", main: "#86b985", deep: "#569074" },
      { light: "#e7a98c", main: "#cf7f6a", deep: "#a65d58" },
      { light: "#dfe28c", main: "#bcc968", deep: "#86a462" },
    ]),
  ],
  cast: [
    { kind: "round", guard: "one", stake: true, tall: 0.95, tufts: 5 },
    { kind: "heart", guard: "three", stake: true, tall: 1.2, tufts: 6, leaf: 0.95 },
    { kind: "long", guard: "one", stake: false, tall: 0.72, tufts: 3, leaf: 1.2 },
    { kind: "round", guard: "ring", stake: true, tall: 1.0, tufts: 4, leaf: 1.1 },
    { kind: "long", guard: "one", stake: true, tall: 1.34, tufts: 7, lean: 0.04 },
    { kind: "heart", guard: "ring", stake: false, tall: 0.86, tufts: 5, lean: 0.22, thick: 1.4 },
  ],
  turns: true,
  staging: stage("farm village garden camp valley", 0.35, { as: ["tree", "near"], most: 3 }),
  foot: (v) => 0.03 * 1.9 * num(v, "thick"),
  bare: 0.11,
  top: 0.6,
  grow(l, v, i, detail) {
    const r = dice(i * 83 + 7),
      tall = num(v, "tall"),
      thick = 0.03 * num(v, "thick"),
      a0 = r() * 6.28,
      off = num(v, "lean"),
      axis = (t: number) =>
        new T.Vector3(
          Math.cos(a0) * off * Math.sin(t * 3.4),
          tall * t,
          Math.sin(a0) * off * Math.sin(t * 3.4),
        ),
      colours = woodInk(v),
      size = 0.235 * num(v, "leaf"),
      n = count(v, "tufts"),
      own = KINDS[str(v, "kind")],
      crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth"));
    trunk(
      l.solid,
      {
        path: [new T.Vector3(0, -0.04, 0), axis(0.3), axis(0.62), axis(0.97)],
        thick,
        taper: 0.5,
        flare: 0.7,
        toes: 4,
        turn: r() * 6,
        colours,
        shade: tall * 1.6,
        seed: i + 1,
      },
      detail,
    );
    for (let k = 0; k < n; k++) {
      /* 顶上一簇最大最正，往下几簇左右错开 */
      const t = 1 - (k / Math.max(1, n)) * 0.5,
        a = a0 + 1 + k * 2.4,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        at = k
          ? axis(t)
              .addScaledVector(out, tall * 0.2 * r.of(0.85, 1.2))
              .add(new T.Vector3(0, 0.05, 0))
          : axis(1),
        dir = k
          ? out
              .clone()
              .multiplyScalar(0.55)
              .add(new T.Vector3(0, 0.9, 0))
              .normalize()
          : new T.Vector3(0, 1, 0),
        big = size * (k ? r.of(0.78, 0.95) : 1.08);
      if (k)
        branch(
          l.solid,
          {
            from: axis(t - 0.12),
            to: at,
            thick: thick * 0.5,
            stem: thick * 0.72,
            colours,
            shade: 9,
            seed: i * 5 + k,
          },
          detail,
        );
      const lit = 0.76 - 0.32 * (k / Math.max(1, n));
      star(
        crown,
        { at, dir, size: big, lit, puff: dir },
        { form: own, leaves: k ? 5 : 6, seed: i * 30 + k, up: [0, 0.35] },
      );
      /* 簇心再立两三片嫩的 */
      star(
        crown,
        { at: at.clone().addScaledVector(dir, 0.012), dir, size: big * 0.6, lit: lit + 0.2, puff: dir },
        { form: own, leaves: 3, seed: i * 30 + k + 500, up: 0.75 },
      );
    }
    crown.bake();
    if (!v.stake) return;
    const pole = (path: T.Vector3[], fat: number, seed: number) =>
        limb(
          { path, radius: () => fat, around: detail ? 4 : 7, rows: 2, cap: true, colours: STICK, seed },
          l.solid,
        ),
      /** 绕一圈的绳 */
      string = (path: (t: number) => T.Vector3, r: number) =>
        rope({ path, r, rows: 14, closed: true, colour: ROPE, detail }, l.solid);
    if (v.guard === "ring") {
      /* 一圈矮矮的小篱：八根短棍，两道绳 */
      const R = 0.17,
        up = 0.32;
      for (let k = 0; k < 8; k++) {
        const a = a0 + (k / 8) * 6.2832;
        pole(
          [flat(a, R, -0.05), flat(a, R * 1.02, up * 0.5), flat(a, R * 1.05, up * r.of(0.94, 1.08))],
          0.0125,
          k,
        );
      }
      if (detail < 2)
        for (const y of [0.4, 0.78]) string((t) => flat(a0 + t * 6.2832, R * 1.03 + 0.008, up * y), 0.007);
      return;
    }
    if (v.guard === "three") {
      /* 三根斜着的，在树干上头碰到一起，绑一圈绳 */
      const tie = axis(0.6);
      for (let k = 0; k < 3; k++) {
        const a = a0 + 0.5 + k * 2.094,
          foot = flat(a, 0.24, -0.05),
          to = tie.clone().add(flat(a, thick * 0.9 + 0.012));
        pole([foot, foot.clone().lerp(to, 0.5), to.clone().lerp(foot, -0.16)], 0.0125, k + 70);
      }
      if (detail < 2)
        for (const y of [-0.01, 0.008])
          string((t) => flat(t * 6.2832, thick * 0.9 + 0.028, y).add(tie), 0.0062);
      return;
    }
    /* 一根细细的直木棍，斜着靠过来，顶头露出一截 */
    const b = a0 + 2.6,
      side = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
      tie = axis(0.52),
      foot = side.clone().multiplyScalar(0.17).setY(-0.05),
      touch = tie.clone().addScaledVector(side, thick * 0.9 + 0.012),
      head = touch.clone().add(touch.clone().sub(foot).multiplyScalar(0.3));
    pole([foot, foot.clone().lerp(head, 0.5), head], 0.0115, i + 70);
    if (detail === 2) return;
    /* 在碰着的地方绕两圈细草绳 */
    const mid = tie.clone().addScaledVector(side, 0.012),
      across = new T.Vector3(-side.z, 0, side.x);
    for (const lift of [-0.008, 0.008])
      string(
        (t) =>
          mid
            .clone()
            .addScaledVector(side, Math.cos(t * 6.2832) * (thick * 0.9 + 0.022))
            .addScaledVector(across, Math.sin(t * 6.2832) * (thick * 0.9 + 0.006))
            .add(new T.Vector3(0, lift, 0)),
        0.0058,
      );
  },
});

export default sapling;
