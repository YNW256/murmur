import * as T from "three";
import { blend, dice, ink, type V3 } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, str } from "../../engine/things/types";
import { fallen } from "./parts/blossom";
import { dress, extraKnob, FACE, flat, roots } from "./parts/bark";
import { cloudKnobs, growClouds } from "./parts/clouds";
import { Crown, type LeafForm } from "./parts/crown";
import { colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";

/** 橡树叶：圆圆的几个波浪边，叶尖也是圆的 */
export const LOBED: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, t ** 1.2 * 0.95 + 0.03)) ** 0.7,
  half: 0.44,
  rise: -0.2,
  curl: 0.12,
  cup: 0.12,
  ragged: 0.04,
  fade: 0.46,
  grain: 1,
  heart: 0.5,
  rim: [
    [
      [0, 0],
      [0.1, 0.1],
      [0.2, 0.46],
      [0.34, 0.52],
      [0.4, 0.36],
      [0.5, 0.82],
      [0.66, 0.84],
      [0.7, 0.54],
      [0.82, 0.68],
      [0.95, 0.42],
      [1, 0],
    ],
    [
      [0, 0],
      [0.28, 0.52],
      [0.58, 0.86],
      [0.88, 0.58],
      [1, 0],
    ],
  ],
};
const OAK: LeafInk = { light: "#b9cc6e", main: "#87ad5e", deep: "#557f56" };
/** 一颗橡子：浅褐的果，戴着一顶毛边小帽 */
const acorn = (c: Crown, at: T.Vector3, R: number, seed: number) => {
  if (c.ground?.(at) === false) return;
  const r = dice(seed),
    n = [7, 5, 4][c.detail],
    lie = flat(r() * 6.28, 1, r.of(-0.2, 0.3)).normalize(),
    x = new T.Vector3(0, 1, 0).cross(lie).normalize(),
    z = new T.Vector3().crossVectors(lie, x),
    nut = ink("#c79458"),
    cap = ink("#8d6c4c"),
    hub: V3 = [at.x, at.y, at.z],
    /* 从尖到帽顶：走到哪、多粗、是不是帽子 */
    rows: [number, number, boolean][] = [
      [1.25, 0.12, false],
      [0.8, 0.72, false],
      [0.1, 0.92, false],
      [0.1, 1.12, true],
      [-0.4, 0.9, true],
      [-0.72, 0.2, true],
    ],
    ids = rows.map(([far, wide, top]) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * 6.2832,
          m = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)),
          p = at
            .clone()
            .addScaledVector(lie, far * R)
            .addScaledVector(m, wide * R);
        return c.into.put(
          {
            p: [p.x, p.y, p.z],
            n: [m.x, m.y, m.z],
            ink: blend(top ? cap : nut, ink("#fbe0ab"), Math.max(0, m.y) * 0.4),
          },
          hub,
          0,
          0,
          0.5,
        );
      }),
    );
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      c.into.tri(ids[i][j], ids[i + 1][k], ids[i][k]);
      c.into.tri(ids[i][j], ids[i + 1][j], ids[i + 1][k]);
    }
};
/** 老橡树：又矮又粗的树干，几根大枝平平地伸出去，托着宽宽的一大片冠；地上落着橡子 */
export const oakTree = tree({
  id: "oak-tree",
  name: "老橡树",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"]),
    { t: "tog", key: "swing", name: "挂着秋千", at: false, zone: "trunk" },
    slider("trunk", "树干多高", 0.4, 1.4, 0.94, { u: "米", roam: [0.8, 1.15] }),
    slider("thick", "树干多粗", 0.5, 1.6, 1, { u: "倍", roam: [0.85, 1.25] }),
    slider("wide", "树冠多宽", 0.7, 1.7, 1.26, { step: 0.02, u: "米", roam: [1.05, 1.4] }),
    slider("clouds", "几团叶子", 2, 10, 8, { step: 1, u: "团", d: 0, roam: [6, 9] }),
    slider("cloud", "每团多大", 0.3, 0.75, 0.52, { step: 0.01, u: "米", roam: [0.46, 0.58] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.16] }),
    slider("roots", "几条老根", 0, 8, 5, { step: 1, u: "条", d: 0, roam: [4, 7] }),
    slider("acorns", "地上几颗橡子", 0, 14, 5, { step: 1, u: "颗", d: 0, roam: [3, 8] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.8),
    ...colourKnobs(
      OAK,
      "#94795f",
      [
        { light: "#a9c777", main: "#76a263", deep: "#4a7a5b" },
        { light: "#cdd272", main: "#a3b257", deep: "#6d8a52" },
        { light: "#e8b672", main: "#c98d50", deep: "#976148" },
      ],
      ["#867364", "#a1866a"],
    ),
  ],
  cast: [
    { form: "one", shape: "round", extra: "none", swing: false },
    { form: "one", shape: "flat", extra: "none", swing: true, trunk: 1.14, wide: 1.4 },
    { form: "one", shape: "side", extra: "hollow", swing: false, trunk: 0.98, thick: 1.25 },
    { form: "twin", shape: "round", extra: "none", swing: false, trunk: 1.08, thick: 1.1 },
    { form: "lean", shape: "flat", extra: "none", swing: false, trunk: 1.06, clouds: 7 },
    { form: "one", shape: "round", extra: "ivy", swing: false, trunk: 1.0, clouds: 6, cloud: 0.58 },
  ],
  turns: true,
  staging: stage("village valley farm wild ruin", 1.1, { as: ["tree", "hero", "mid"], k: 1.1, most: 1 }),
  habit: treeHabit({ give: 0.4, hz: 1.2 }),
  foot: (v) => 0.2 * 1.8 * num(v, "thick"),
  leaves: 1.1,
  bare: 0.2,
  top: 0.9,
  grow(l, v, i, detail) {
    const H = num(v, "trunk"),
      thick = 0.2 * num(v, "thick"),
      wood = woodInk(v),
      crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      { bark, mids, side } = growClouds(
        l,
        crown,
        {
          stems: str(v, "form"),
          shape: str(v, "shape"),
          high: H,
          thick,
          wide: num(v, "wide"),
          clouds: count(v, "clouds"),
          size: num(v, "cloud"),
          squash: 0.74,
          rise: 0.62,
          form: LOBED,
          leaf: 0.33 * num(v, "leaf") * (0.55 + num(v, "cloud") * 0.9),
          shell: 32,
          lit: 0.06,
          colours: wood,
          seed: i,
        },
        detail,
      );
    roots(l.solid, {
      n: detail === 2 ? 0 : count(v, "roots"),
      foot: thick * 1.5,
      reach: 0.3,
      thick: 0.045,
      turn: i,
      colours: wood,
      seed: i + 2,
      detail,
    });
    if (v.form !== "twin")
      dress(l, bark, str(v, "extra"), {
        high: H * 0.82,
        side: FACE + (i - 2.5) * 0.16,
        seed: i + 1,
        shade: H * 1.6,
      });
    if (v.swing) {
      /* 秋千挂在伸得最远的那团底下：从大枝上垂两根绳，一块木板 */
      const best =
          mids
            .slice(1)
            .sort((a, b) => Math.abs(b.at.dot(flat(side))) - Math.abs(a.at.dot(flat(side))))
            .find((m) => m.at.dot(flat(FACE)) > -0.3) ?? mids[1],
        at = best.at.clone().multiplyScalar(0.78),
        way = new T.Vector3(at.x, 0, at.z).normalize(),
        high = best.at.y - best.R * 0.1,
        rope = { base: "#d9bf92", light: "#efdcb4", shade: "#a98c66" };
      for (const s of [-1, 1]) {
        const p = at.clone().addScaledVector(way, s * 0.12);
        limb(
          {
            path: [p.clone().setY(high), p.clone().setY(high * 0.6), p.clone().setY(0.27)],
            radius: () => 0.0075,
            around: detail ? 3 : 5,
            rows: 2,
            cap: true,
            colours: rope,
            seed: 3,
          },
          l.solid,
        );
      }
      const wide = new T.Vector3(-way.z, 0, way.x),
        q = (a: number, b: number, y: number) =>
          at
            .clone()
            .addScaledVector(way, a * 0.165)
            .addScaledVector(wide, b * 0.06)
            .setY(0.27 + y),
        put = (p: T.Vector3, n: T.Vector3, tone: string) =>
          l.solid.put(
            { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: ink(tone), skin: [p.y, p.x + p.z] },
            "wood",
            9,
          ),
        face = (four: [number, number, number][], n: T.Vector3, tone: string) => {
          const ids = four.map(([a, b, y]) => put(q(a, b, y), n, tone));
          l.solid.quad(ids[0], ids[1], ids[2], ids[3]);
        },
        t = 0.026,
        up = new T.Vector3(0, 1, 0);
      face(
        [
          [-1, -1, t],
          [-1, 1, t],
          [1, 1, t],
          [1, -1, t],
        ],
        up,
        "#d9b588",
      );
      face(
        [
          [-1, -1, 0],
          [1, -1, 0],
          [1, 1, 0],
          [-1, 1, 0],
        ],
        up.clone().negate(),
        "#96755a",
      );
      for (const s of [-1, 1]) {
        const long: [number, number, number][] = [
            [-1, s, 0],
            [1, s, 0],
            [1, s, t],
            [-1, s, t],
          ],
          short: [number, number, number][] = [
            [s, -1, 0],
            [s, -1, t],
            [s, 1, t],
            [s, 1, 0],
          ];
        face(s > 0 ? long : long.reverse(), wide.clone().multiplyScalar(s), "#bb9268");
        face(s > 0 ? short : short.reverse(), way.clone().multiplyScalar(s), "#ab845f");
      }
    }
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.2 * 1.8 * num(v, "thick"),
      r = dice(i * 19 + 5);
    fallen(c, {
      form: { ...LOBED, rise: 0.1 },
      ink: leafInk(v),
      n: 5,
      from: foot,
      to: foot + 0.2,
      size: 0.1,
      seed: i,
    });
    for (let k = 0; k < count(v, "acorns"); k++)
      acorn(
        c,
        flat(FACE + r.of(-1.8, 1.8), foot + r.of(0.04, 0.2), 0.026),
        0.026 * r.of(0.9, 1.15),
        i * 9 + k,
      );
  },
});

export default oakTree;
