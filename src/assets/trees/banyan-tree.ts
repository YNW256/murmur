import * as T from "three";
import { blend, dice, ink, KEEPS } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, str, when } from "../../engine/things/types";
import { dress, extraKnob, FACE, flat, roots } from "./parts/bark";
import { cloudKnobs, growClouds } from "./parts/clouds";
import { Crown, type LeafForm } from "./parts/crown";
import { colourKnobs, count, leafInk, slider, stage, swatch, tree, treeHabit, woodInk } from "./parts/stand";
import { trunk } from "./parts/trunk";

const FIG: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.33,
  rise: -0.2,
  curl: 0.12,
  cup: 0.16,
  ragged: 0.02,
  fade: 0.5,
  grain: 3,
};
/** 红布条：上下一样宽，微微打着卷 */
const STRIP: LeafForm = {
  outline: (t) => (t < 0.04 ? 0.8 : 1),
  half: 0.13,
  rise: 0.05,
  curl: 0.07,
  cup: 0.2,
  ragged: 0,
  fade: 0.4,
  grain: 3,
};
const DARK: LeafInk = { light: "#aacb7a", main: "#74a566", deep: "#477a5a" };
/** 榕树：宽宽低低的一大片树冠，枝上垂下一根根气根，落到地上又长成柱子，一棵就是一片林子 */
export const banyanTree = tree({
  id: "banyan-tree",
  name: "榕树",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"], ["none", "hollow", "ivy", "shelf", "moss"]),
    slider("trunk", "树干多高", 0.5, 1.5, 0.98, { u: "米", roam: [0.86, 1.2] }),
    slider("thick", "树干多粗", 0.5, 1.6, 1, { u: "倍", roam: [0.88, 1.2] }),
    slider("wide", "树冠多宽", 0.7, 1.8, 1.32, { step: 0.02, u: "米", roam: [1.14, 1.46] }),
    slider("clouds", "几团叶子", 3, 10, 8, { step: 1, u: "团", d: 0, roam: [7, 9] }),
    slider("cloud", "每团多大", 0.3, 0.7, 0.5, { step: 0.01, u: "米", roam: [0.45, 0.55] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.12] }),
    slider("props", "几根落地的气根", 0, 8, 4, { step: 1, u: "根", d: 0, roam: [2, 6] }),
    slider("beard", "几缕垂着的气根", 0, 40, 18, { step: 1, u: "缕", d: 0, roam: [12, 26] }),
    slider("ribbons", "挂几条红布", 0, 24, 0, { step: 1, u: "条", d: 0, roam: [0, 0] }),
    slider("roots", "几条老根", 0, 9, 6, { step: 1, u: "条", d: 0, roam: [5, 8] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.8),
    when("ribbons", 0, swatch("ribbon", "红布", "#d3594a")),
    ...colourKnobs(
      DARK,
      "#9a8776",
      [
        { light: "#bcd07a", main: "#8aae62", deep: "#57835a" },
        { light: "#97c48c", main: "#629a70", deep: "#3f7461" },
      ],
      ["#8b7a6e", "#a9937e"],
    ),
  ],
  cast: [
    { form: "one", shape: "flat", extra: "none", props: 4 },
    { form: "twin", shape: "flat", extra: "none", props: 3, trunk: 1.1, wide: 1.44, clouds: 9 },
    { form: "one", shape: "round", extra: "moss", props: 2, trunk: 0.9, wide: 1.16, thick: 1.2, beard: 24 },
    { form: "one", shape: "flat", extra: "none", props: 5, ribbons: 16, trunk: 1.12 },
    { form: "one", shape: "round", extra: "hollow", props: 4, clouds: 9, thick: 1.15, wide: 1.4 },
    { form: "lean", shape: "flat", extra: "none", props: 6, clouds: 7, trunk: 1.0 },
  ],
  turns: false,
  staging: stage("village coast east water ruin", 1.2, {
    as: ["tree", "hero", "mid"],
    k: 1.05,
    most: 1,
    clime: "hot",
  }),
  habit: treeHabit({ give: 0.35, hz: 1.2 }),
  foot: (v) => 0.19 * 1.8 * num(v, "thick"),
  leaves: 1.1,
  bare: 0.2,
  top: 1,
  room: (v, i) => pillars(v, i).map(({ x, z }) => ({ x, z, r: 0.06 })),
  grow(l, v, i, detail) {
    const H = num(v, "trunk"),
      thick = 0.19 * num(v, "thick"),
      wood = woodInk(v),
      crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      { bark, mids } = growClouds(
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
          squash: 0.62,
          rise: 0.62,
          form: FIG,
          leaf: 0.27 * num(v, "leaf") * (0.55 + num(v, "cloud") * 0.9),
          shell: 32,
          lit: 0.05,
          colours: wood,
          seed: i,
        },
        detail,
      );
    if (v.form !== "twin")
      dress(l, bark, str(v, "extra"), {
        high: H * 0.85,
        side: FACE + (i - 2.5) * 0.16,
        seed: i + 1,
        shade: H * 1.6,
      });
    roots(l.solid, {
      n: detail === 2 ? 0 : count(v, "roots"),
      foot: thick * 1.5,
      reach: 0.34,
      thick: 0.048,
      turn: i,
      colours: wood,
      seed: i + 2,
      detail,
    });
    /* 那一点头顶上，叶团的底有多高 */
    const roof = (x: number, z: number) => {
      let y = H * 0.9;
      for (const m of mids) {
        const q = Math.hypot(x - m.at.x, z - m.at.z) / m.R;
        if (q < 0.95) y = Math.max(y, m.at.y - m.R * 0.1);
      }
      return y;
    };
    /* 落了地的气根：上细下粗，扎进土里 */
    pillars(v, i).forEach((p, k) => {
      const r = dice(i * 131 + k * 9 + 60),
        top = roof(p.x, p.z),
        w = 0.034 * r.of(0.85, 1.35);
      trunk(
        l.solid,
        {
          path: [
            new T.Vector3(p.x, -0.05, p.z),
            new T.Vector3(p.x + r.of(-0.03, 0.03), top * 0.3, p.z + r.of(-0.03, 0.03)),
            new T.Vector3(p.x * 0.97 + r.of(-0.03, 0.03), top * 0.66, p.z * 0.97),
            new T.Vector3(p.x * 0.9, top, p.z * 0.9),
          ],
          thick: w,
          slim: true,
          taper: 0.85,
          flare: 1.1,
          toes: 3,
          turn: r() * 6,
          colours: wood,
          shade: top * 1.1,
          seed: i + k,
        },
        detail === 0 ? 1 : detail,
      );
    });
    /* 还没落地的：一缕缕细细的，长短不齐 */
    const beard = detail === 2 ? Math.round(count(v, "beard") / 3) : count(v, "beard"),
      pale = { base: "#b59c80", light: "#d3bd9c", shade: "#86705f" };
    for (let k = 0; k < beard; k++) {
      const r = dice(i * 131 + k * 5 + 300),
        m = mids[k % mids.length],
        a = r() * 6.28,
        q = m.R * r.of(0.1, 0.72),
        x = m.at.x + Math.cos(a) * q,
        z = m.at.z + Math.sin(a) * q,
        top = m.at.y - m.R * 0.15,
        long = Math.min(top - 0.22, r.of(0.26, 0.62));
      limb(
        {
          path: [
            new T.Vector3(x, top, z),
            new T.Vector3(x + r.of(-0.02, 0.02), top - long * 0.55, z + r.of(-0.02, 0.02)),
            new T.Vector3(x + r.of(-0.03, 0.03), top - long, z + r.of(-0.03, 0.03)),
          ],
          radius: (t) => 0.0085 * (1 - 0.6 * t),
          around: detail ? 3 : 4,
          rows: detail === 0 ? 3 : 2,
          colours: pale,
          seed: k,
        },
        l.solid,
      );
    }
    /* 许愿的红布条，系在枝条上，风一来就飘 */
    const cloth = ink(str(v, "ribbon")),
      hex = (c: T.Color) => "#" + c.getHexString(),
      red: LeafInk = {
        main: str(v, "ribbon"),
        light: hex(blend(cloth, ink("#ffb59a"), 0.45)),
        deep: hex(blend(cloth, ink("#7d2f3c"), 0.4)),
      };
    for (let k = 0; k < count(v, "ribbons"); k++) {
      const r = dice(i * 131 + k * 7 + 600),
        m = mids[1 + (k % (mids.length - 1))],
        a = FACE + r.of(-1.7, 1.7),
        out = flat(a),
        at = m.at.clone().addScaledVector(out, m.R * r.of(0.5, 0.86));
      at.y -= m.R * 0.62 * 0.36;
      crown.add({
        form: STRIP,
        at,
        along: new T.Vector3(r.of(-0.12, 0.12), -1, r.of(-0.12, 0.12)).normalize(),
        face: flat(a + r.of(-0.7, 0.7)),
        length: r.of(0.24, 0.36),
        lit: r.of(0.4, 0.75),
        puff: out.clone().setY(0.4).normalize(),
        sway: 1.8,
        fate: KEEPS,
        ink: red,
        bright: true,
      });
    }
    crown.bake();
  },
});
/** 落地的气根各在哪：绕着树干，离得远远近近 */
const pillars = (v: { [key: string]: number | string | boolean }, i: number) => {
  const n = count(v, "props"),
    W = num(v, "wide");
  return Array.from({ length: n }, (_, k) => {
    const r = dice(i * 131 + k * 3 + 11),
      a = FACE + 0.75 + (k / Math.max(1, n)) * 6.2832 + r.of(-0.25, 0.25),
      far = W * r.of(0.4, 0.66);
    return { x: Math.cos(a) * far, z: Math.sin(a) * far };
  });
};

export default banyanTree;
