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

const GRASS: LeafInk = { deep: "#5b8a5a", main: "#8fb469", light: "#c9d88c" };
/** 蒲苇：一大蓬细长的叶子像喷泉一样往外垂，中间高高立着几把又大又软的白绒穗 */
export const pampas = flora({
  id: "pampas",
  name: "蒲苇",
  span: 0.46,
  staging: { as: ["far", "water"], mood: ["coast", "wild", "valley", "garden"], wide: 0.46, most: 3 },
  habit: {
    give: 1.4,
    hz: 1.5,
    hush: 0.07,
    rustle: 1.1,
    soft: true,
    stem: { most: 0.32, arc: 0.3, head: 0.7 },
  },
  foot: 0.15,
  stem: (v) => ({ r: 0.06, top: num(v, "high") * 0.5 }),
  knobs: [
    slider("rods", "几根穗子", 1, 14, 6, { step: 1, d: 0, roam: [3, 9] }),
    slider("high", "多高", 0.6, 1.8, 1.24, { u: "米", roam: [0.94, 1.5] }),
    slider("rod", "穗子多大", 0.5, 1.6, 1, { u: "倍", roam: [0.8, 1.2] }),
    slider("nod", "穗子多垂", 0, 1, 0.2, { roam: [0, 0.6] }),
    slider("wide", "张得多开", 0.2, 1, 0.5, { roam: [0.32, 0.72] }),
    slider("leaves", "几片叶子", 8, 60, 17, { step: 1, d: 0, roam: [14, 20] }),
    slider("reach", "叶子多长", 0.4, 1.2, 0.68, { step: 0.02, u: "米", roam: [0.54, 0.82] }),
    {
      t: "col",
      key: "plume",
      name: "穗子",
      at: "#f3e9d3",
      roam: ["#f3e9d3", "#eccabf", "#f8f2e4", "#e6d0a2", "#d9b8bd", "#f3e9d3"],
    },
    ...inkKnobs(GRASS, [GRASS, GREENS.sage, { deep: "#8f8c52", main: "#beb26c", light: "#e4d898" }, GRASS]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 227 + 67),
      ink = inkOf(v),
      far = detail === 2,
      turn = r() * 6.28,
      H = num(v, "high"),
      n = num(v, "rods"),
      open = num(v, "wide"),
      base = dye(str(v, "plume")),
      pale = blend(base, dye("#fffaf0"), 0.6),
      warm = blend(base, dye("#b08e68"), 0.42);
    basal(l.leafy, {
      n: num(v, "leaves"),
      outline: SHAPES.strap,
      long: num(v, "reach"),
      half: 0.072,
      lean: [0.12, 0.5 + 0.7 * open],
      bow: 0.5,
      cup: 0.2,
      wide: 0.11,
      ink,
      detail,
      turn,
      seed: i + 61,
      rows: 7,
      twist: 0.25,
      sway: 1.1,
    });
    for (let k = 0; k < n; k++) {
      const q = n > 1 ? Math.sqrt((k + 0.2) / n) : 0,
        a = turn + 0.5 + k * 2.39996,
        out = flat(a),
        y = H * (1 - 0.28 * q) * r.of(0.88, 1.04),
        long = 0.52 * num(v, "rod") * r.of(0.88, 1.1),
        lean = 0.34 * open * q,
        foot = out.clone().multiplyScalar(0.05 * q),
        neck = out
          .clone()
          .multiplyScalar(0.05 * q + y * lean * 0.8)
          .setY(y - long * 0.82),
        droop = num(v, "nod"),
        dir = out
          .clone()
          .multiplyScalar(lean + 0.1)
          .setY(1)
          .normalize(),
        luck = r(),
        /* 穗子的骨头：几乎直着往上，梢头才歪过去 */
        bone = new T.CatmullRomCurve3(
          [0, 0.4, 0.75, 1].map((t) =>
            neck
              .clone()
              .addScaledVector(dir, long * t * (1 - 0.28 * droop * t))
              .addScaledVector(out, long * droop * 0.55 * t * t),
          ),
        ),
        fat = 0.08 * num(v, "rod") * r.of(0.92, 1.1),
        full = (t: number) => Math.sin(Math.PI * Math.min(1, 0.12 + 0.84 * t ** 0.8)) ** 0.75;
      stalk(l.leafy, {
        path: [foot, foot.clone().lerp(neck, 0.5).addScaledVector(out, -0.02), neck, bone.getPointAt(0.5)],
        radius: () => 0.0085,
        low: ink.deep,
        high: "#" + blend(dye(ink.light), base, 0.5).getHexString(),
        rows: [6, 4, 2][detail],
        around: far ? 3 : 4,
        sway: 1.1,
        luck,
      });
      /* 一大把软绒：十几片长长的圆头大片，顺着往上拢，梢头微微散开 */
      ear(l.leafy, {
        curve: bone,
        fat: (t) => fat * full(t),
        rings: 7,
        around: 5,
        long: long * 0.4,
        half: 0.22,
        outline: SHAPES.spindle,
        flare: [0.34, 0.17],
        taper: 0.16,
        ink: (t, own) => ({
          root: blend(warm, base, 0.8 + 0.2 * t),
          tip: blend(base, pale, 0.25 + 0.4 * t + 0.35 * own),
        }),
        core: hex(blend(warm, base, 0.6)),
        hub: neck,
        sway: 1.1,
        green: true,
        detail,
        luck,
        seed: i * 53 + k,
      });
    }
  },
});

export default pampas;
