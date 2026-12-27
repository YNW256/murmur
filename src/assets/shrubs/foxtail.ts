import * as T from "three";
import { blend, dice, ink as dye } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { basal, flat, flora, hex } from "./bed";
import { stalk } from "./arrange";
import { SHAPES } from "./blade";
import { GREENS, inkKnobs, inkOf } from "./common";
import { ear } from "./plump";

const GRASS: LeafInk = { deep: "#4a8a50", main: "#86b657", light: "#c4dc7a" };
/** 狗尾草：细茎顶着毛茸茸的小尾巴，弯弯地点着头，逆着光一圈细毛 */
export const foxtail = flora({
  id: "foxtail",
  name: "狗尾草",
  staging: { as: ["far", "flower"], mood: ["wild", "farm", "valley", "ruin"], wide: 0.28, most: 6 },
  habit: {
    give: 1.6,
    hz: 1.9,
    hush: 0.09,
    rustle: 0.8,
    soft: true,
    stem: { most: 0.66, arc: 0.55, head: 0.6 },
  },
  knobs: [
    slider("tails", "几根穗子", 1, 20, 8, { step: 1, d: 0, roam: [5, 11] }),
    slider("high", "多高", 0.26, 0.9, 0.5, { step: 0.02, u: "米", roam: [0.36, 0.66] }),
    slider("wide", "一丛多宽", 0.06, 0.4, 0.2, { step: 0.01, u: "米", roam: [0.14, 0.27] }),
    slider("tail", "穗子多长", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.35] }),
    slider("fat", "穗子多胖", 0.6, 1.8, 1, { u: "倍", roam: [0.8, 1.25] }),
    slider("nod", "穗子多垂", 0, 1, 0.55, { roam: [0.35, 1] }),
    slider("hair", "毛多长", 0.2, 2, 1, { u: "倍", roam: [0.7, 1.4] }),
    slider("leaves", "几片叶子", 4, 30, 9, { step: 1, d: 0, roam: [7, 12] }),
    {
      t: "col",
      key: "plume",
      name: "穗子",
      at: "#bfd07c",
      roam: ["#bfd07c", "#e2cf8a", "#bfd07c", "#cba0a2", "#e9ddae"],
    },
    ...inkKnobs(GRASS, [GRASS, GREENS.cool, { deep: "#93904e", main: "#c4b765", light: "#e8d98e" }, GRASS]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 229 + 71),
      ink = inkOf(v),
      turn = r() * 6.28,
      lee = r() * 6.28,
      n = num(v, "tails"),
      H = num(v, "high"),
      W = num(v, "wide"),
      base = dye(str(v, "plume")),
      pale = blend(base, dye("#fffbe2"), 0.62),
      deep = blend(base, dye("#5d7f4a"), 0.42);
    for (let k = 0; k < n; k++) {
      const q = Math.sqrt((k + 0.3) / n),
        a = turn + k * 2.39996,
        out = flat(a),
        way = flat(lee + r.of(-0.8, 0.8))
          .addScaledVector(out, 0.5)
          .normalize(),
        y = H * (1 - 0.3 * q) * r.of(0.82, 1.08),
        long = 0.135 * num(v, "tail") * r.of(0.85, 1.12),
        nod = num(v, "nod") * r.of(0.7, 1.2),
        foot = out.clone().multiplyScalar(W * 0.36 * q),
        neck = out
          .clone()
          .multiplyScalar(W * q)
          .addScaledVector(way, 0.03 + y * 0.06)
          .setY(y),
        /* 尾巴接着茎弯下去：一段圆弧 */
        bend = 0.3 + 1.9 * nod,
        spine = [0, 1, 2, 3, 4].map((j) => {
          const t = j / 4,
            b = bend * t;
          return neck
            .clone()
            .addScaledVector(way, (long * (1 - Math.cos(b))) / bend + long * 0.18 * t)
            .add(new T.Vector3(0, (long * Math.sin(b)) / bend, 0));
        }),
        luck = r(),
        fat = 0.0185 * num(v, "fat") * r.of(0.9, 1.1);
      stalk(l.leafy, {
        path: [foot, foot.clone().lerp(neck, 0.55).addScaledVector(way, -0.02), neck, spine[1]],
        radius: () => 0.0048,
        low: ink.deep,
        high: ink.light,
        rows: [6, 3, 1][detail],
        around: 3,
        sway: 1.1,
        luck,
      });
      /* 毛茸茸的一条：几圈软软的长片顺着往梢上叠，毛越长越往外张 */
      const hair = num(v, "hair");
      ear(l.leafy, {
        curve: new T.CatmullRomCurve3(spine),
        fat: (t) => fat * Math.sin(Math.PI * Math.min(1, 0.2 + 0.7 * t)) ** 0.6,
        rings: Math.max(4, Math.round(long / 0.017)),
        around: 4,
        long: 0.03 + 0.014 * hair,
        half: 0.4,
        flare: [0.22 + 0.3 * hair, 0.15 + 0.2 * hair],
        taper: 0.2,
        ink: (t, own) => ({
          root: blend(deep, base, 0.5 + 0.4 * t),
          tip: blend(base, pale, 0.35 + 0.5 * own),
        }),
        core: hex(blend(deep, base, 0.6)),
        hub: neck,
        sway: 1.1,
        green: true,
        detail,
        luck,
        seed: i * 41 + k,
      });
    }
    basal(l.leafy, {
      n: num(v, "leaves"),
      outline: SHAPES.strap,
      long: H * 0.66,
      half: 0.1,
      lean: [0.15, 0.95],
      bow: 0.38,
      cup: 0.2,
      wide: W * 0.45,
      ink,
      detail,
      turn: turn + 1,
      seed: i + 67,
      rows: 6,
    });
  },
});

export default foxtail;
