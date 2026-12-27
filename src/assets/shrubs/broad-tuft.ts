import * as T from "three";
import { dice, ink as dye, lump } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { SHAPES, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS } from "./common";

/** 宽叶草丛：几片宽叶从一点张开，中间立着，外面躺着。石头脚下、桥边、树根旁都合适 */
export const broadTuft: Asset = {
  id: "broad-tuft",
  name: "宽叶草丛",
  group: "plant",
  place: "point",
  span: 0.3,
  looks: 8,
  plain: 70,
  styles: [{ name: "镶边", values: { rim: 0.2 }, wild: 30 }],
  staging: { as: ["far", "near"], mood: ["valley", "wild", "garden", "ruin", "east"], wide: 0.36, most: 5 },
  knobs: [
    { t: "num", key: "leaves", name: "几片叶子", min: 4, max: 20, step: 1, at: 10, d: 0, roam: [6, 14] },
    {
      t: "num",
      key: "length",
      name: "叶子多长",
      min: 0.2,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.3, 0.6],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.4,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.6, 1.5],
    },
    {
      t: "num",
      key: "open",
      name: "张得多开",
      min: 0.1,
      max: 1,
      step: 0.05,
      at: 0.52,
      d: 2,
      roam: [0.3, 0.78],
    },
    { t: "num", key: "bow", name: "叶子多弯", min: 0, max: 0.6, step: 0.02, at: 0.16, d: 2, roam: [0, 0.4] },
    { t: "num", key: "skirt", name: "脚下的小叶", min: 0, max: 12, step: 1, at: 7, d: 0, roam: [2, 10] },
    { t: "num", key: "depth", name: "里外深浅", min: 0, max: 1.4, step: 0.05, at: 1, d: 2 },
    {
      t: "num",
      key: "tip",
      name: "叶尖多尖",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0,
      d: 2,
      roam: [0, 1],
    },
    { t: "num", key: "rim", name: "镶边多宽", min: 0, max: 0.6, step: 0.02, at: 0, d: 2 },
    when("rim", 0, {
      t: "col",
      key: "edge",
      name: "镶边",
      at: "#f1f0c4",
      roam: ["#f1f0c4", "#e3e88c", "#fbf8e6"],
    }),
    ...inkKnobs({ deep: "#2f7a58", main: "#5aa45b", light: "#a9d86c" }, [
      GREENS.cool,
      GREENS.sage,
      GREENS.fresh,
      GREENS.dark,
      GREENS.plum,
    ]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `broad-tuft|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 73 + 19),
            ink = inkOf(v),
            n = num(v, "leaves"),
            open = num(v, "open"),
            turn = r() * 6.28,
            /* 里圈三四片立着，外圈的往外倒 */
            inner = Math.max(2, Math.round(n * 0.36)),
            tip = num(v, "tip"),
            shape: Blade = {
              outline: tip
                ? (t) => SHAPES.paddle(t) * (1 - tip) + SHAPES.spindle(t ** 0.82) * tip
                : SHAPES.paddle,
              rim: num(v, "rim"),
              length: 1,
              half: 0.215 * num(v, "plump"),
              rise: -num(v, "bow"),
              curl: num(v, "bow") * 0.5,
              cup: 0.26,
              rows: [9, 5, 0][detail],
              fold: 0.06,
              nicks: detail ? 0 : 0.25,
            },
            lit = (k: number) => Math.min(1, Math.max(0, 0.65 + (k - 0.65) * num(v, "depth"))),
            ring = (count: number, tilt: number, k: number, shine: number, spin: number, s: Blade) =>
              whorl(
                l.leafy,
                {
                  at: new T.Vector3(r.of(-0.01, 0.01), 0.005, r.of(-0.01, 0.01)),
                  dir: new T.Vector3(r.of(-0.08, 0.08), 1, r.of(-0.08, 0.08)).normalize(),
                  lit: lit(shine),
                  size: num(v, "length") * k,
                  seed: Math.floor(r() * 1e6),
                },
                {
                  shape: s,
                  rim: num(v, "rim") ? dye(str(v, "edge")) : undefined,
                  leaves: count,
                  open: tilt,
                  ink,
                  puff: new T.Vector3(0, 1, 0),
                  own: 0.5,
                  turn: spin,
                  soft: true,
                  sway: 1.1,
                  contrast: 1.05,
                },
              );
          ring(inner, open * 0.28, 1.06, 0.95, turn, shape);
          ring(n - inner, open * 0.74, 0.96, 0.72, turn + 0.6, shape);
          if (num(v, "skirt") && detail < 2)
            ring(num(v, "skirt"), 0.62, 0.5, 0.28, turn + 0.2, {
              ...shape,
              half: shape.half * 1.35,
              rows: detail ? 3 : 6,
            });
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) =>
    settle(site, { kinds: BEDS, span: 0.3, foot: 0.055, clear: 0, bare: 0, lush: -0.3, dark: 0.3 }),
};

export default broadTuft;
