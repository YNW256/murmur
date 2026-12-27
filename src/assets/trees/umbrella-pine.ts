import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE, flat } from "./parts/bark";
import { Crown } from "./parts/crown";
import { pad, PINE } from "./parts/pad";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

/** 高脚松：光光的一根高干，到顶上才分出几根枝，撑开一把平平的伞。海边、山坡上一眼就看得见 */
export const umbrellaPine = tree({
  id: "umbrella-pine",
  name: "高脚松",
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
    extraKnob(["none"], ["none", "hollow", "stub", "ivy", "shelf"]),
    slider("tall", "多高", 1.2, 3.4, 2.3, { u: "米", roam: [1.8, 2.8] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.3] }),
    slider("wide", "树冠多宽", 0.5, 1.5, 0.98, { step: 0.02, u: "米", roam: [0.82, 1.16] }),
    slider("plump", "树冠多厚", 0.4, 1.6, 1, { u: "倍", roam: [0.8, 1.3] }),
    slider("pads", "几层云片", 3, 9, 6, { step: 1, u: "层", d: 0, roam: [5, 7] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.15] }),
    ...colourKnobs(
      PINE,
      "#a87a5f",
      [
        { light: "#bfd487", main: "#87b16d", deep: "#558866" },
        { light: "#9dc49a", main: "#66a081", deep: "#437c70" },
      ],
      ["#94705c", "#b88868"],
    ),
  ],
  cast: [
    { form: "one", extra: "none", tall: 2.3, wide: 0.98, pads: 6 },
    { form: "lean", extra: "none", tall: 2.3, wide: 0.94, pads: 6 },
    { form: "twin", extra: "none", tall: 2.5, wide: 1.14, pads: 7 },
    { form: "one", extra: "stub", tall: 2.85, wide: 0.82, pads: 5, plump: 1.3 },
    { form: "one", extra: "none", tall: 1.75, wide: 1.14, pads: 6, thick: 1.3, plump: 0.8 },
    { form: "lean", extra: "stub", tall: 1.95, wide: 1.0, pads: 5, thick: 1.15 },
  ],
  turns: false,
  staging: stage("coast valley wild ruin camp", 0.7, { most: 4 }),
  habit: treeHabit({ give: 0.6, hz: 1.2, rustle: 0.8, litter: undefined }),
  foot: (v) => 0.11 * 1.95 * num(v, "thick") * (v.form === "twin" ? 1.25 : 1),
  bare: 0.16,
  top: 1.4,
  grow(l, v, i, detail) {
    const r = dice(i * 103 + 19),
      H = num(v, "tall"),
      W = num(v, "wide"),
      thick = 0.11 * num(v, "thick"),
      form = str(v, "form"),
      colours = woodInk(v),
      crown = new Crown(l.leafy, detail, leafInk(v), 0.62),
      side = (i % 2 ? 0 : Math.PI) + r.of(-0.35, 0.35),
      a0 = r() * 6.28,
      /* 树干头：伞撑开的地方 */
      fork = H * 0.8,
      twin = form === "twin",
      stem = (s: number, k: number, high: number) => {
        const off = twin ? s * W * 0.36 : form === "lean" ? H * 0.24 : 0.05,
          bow = twin ? 0.3 : form === "lean" ? -0.16 : 0.5,
          path = [
            flat(side, twin ? s * thick * 0.4 : 0, -0.05),
            flat(side, off * bow * 0.6, high * 0.22),
            flat(side + 0.25, off * (twin ? 0.7 : form === "lean" ? 0.28 : -0.4), high * 0.52),
            flat(side, off * 0.86, high * 0.82),
            flat(side, off, high),
          ],
          first = l.solid.idx.length;
        trunk(
          l.solid,
          {
            path,
            thick: thick * k,
            slim: twin,
            taper: 0.6,
            flare: 1.2,
            toes: 4 + (i % 2),
            turn: r() * 6,
            colours,
            shade: H * 1.1,
            seed: i + 1 + s,
          },
          detail,
        );
        return new Bark(l.solid, path, colours, first, detail);
      },
      barks = twin ? [stem(1, 0.84, fork), stem(-1, 0.7, fork * 0.9)] : [stem(1, 1, fork)];
    if (!twin)
      dress(l, barks[0], str(v, "extra"), { high: H * 0.62, side: FACE + (i - 2.5) * 0.2, seed: i + 1 });
    /* 伞：正中一片最高最厚，四面几片错开一点高低，合起来底是平的 */
    const n = count(v, "pads"),
      tops = barks.map((b) => b.curve.getPoint(1)),
      mid = tops.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(tops.length),
      thickOf = (R: number) => R * 0.42 * num(v, "plump");
    for (let k = 0; k < n; k++) {
      const r = dice(i * 103 + k * 17 + 260),
        a = a0 + (k / Math.max(1, n - 1)) * 6.2832 + r.of(-0.22, 0.22),
        out = flat(a),
        R = W * (k ? r.of(0.4, 0.5) : 0.58),
        far = k ? W - R * 0.82 : 0,
        at = mid
          .clone()
          .addScaledVector(out, far)
          .setY(H * 0.93 - thickOf(R) * 0.2 + (k ? r.of(-0.07, 0.02) * H * 0.5 : H * 0.055));
      /* 枝从树干头底下斜着往外、往上撑开，像伞骨 */
      const from = tops.map((p, j) => ({ p, j })).sort((x, y) => x.p.distanceTo(at) - y.p.distanceTo(at))[0];
      /* 远处也一根不少：底下是空的，少一根就看得出伞悬着 */
      branch(
        l.solid,
        {
          from: barks[from.j].core(from.p.y - H * (k ? r.of(0.05, 0.12) : 0.02)),
          to: at.clone().setY(at.y + thickOf(R) * 0.1),
          thick: thick * (k ? 0.34 : 0.5),
          stem: thick * 0.62,
          tip: 0.5,
          sag: 0.08,
          colours,
          shade: 1e6,
          seed: i * 7 + k,
        },
        detail,
      );
      pad(crown, {
        at,
        out,
        R,
        tall: thickOf(R),
        leaf: 0.27 * num(v, "leaf") * (0.55 + R * 1.1),
        lit: k ? -0.02 : 0.08,
        seed: i * 60 + k,
      });
    }
    crown.bake();
  },
});

export default umbrellaPine;
