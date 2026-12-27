import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { cauline, flat, flora, stand, sway, tufts } from "./bed";
import { SHAPES } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { egg, spun } from "./petals";

/** 一口大钟：圆肚子，口沿往外翻成五个圆角。at 是钟顶，dir 是口朝哪 */
const bell = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    flare: number;
    colour: T.Color;
    pale: T.Color;
    green: T.Color;
    hub: T.Vector3;
    detail: Detail;
    luck: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    deep = blend(o.colour, dye("#4b4585"), 0.24 * (1 - smooth(0.45, 0.8, o.colour.g))),
    lip = 0.78 + 0.5 * o.flare,
    line: [number, number][] = far
      ? [
          [0, 0],
          [0.6, 0.4],
          [lip, 1.5],
        ]
      : [
          [0, 0],
          [0.46, 0.08],
          [0.66, 0.46],
          [0.64, 1.02],
          [lip, 1.52],
        ];
  spun(into, {
    at: o.at,
    dir: o.dir,
    hub: o.hub,
    luck: o.luck,
    sway: 1.1,
    line: line.map(([f, h]) => [f * S, h * S]),
    around: [10, 5, 5][o.detail],
    /* 口沿五个角：角上长出去，角间凹进来 */
    frill: (i, a) =>
      i === line.length - 1 && !far ? [1 + 0.08 * Math.cos(a * 5), 0.1 * S * Math.cos(a * 5)] : [1, 0],
    ink: (i, _a, up) => {
      const t = i / (line.length - 1);
      return blend(blend(deep, o.colour, smooth(0, 0.7, t) + 0.2 * up), o.pale, smooth(0.6, 1, t) * 0.6);
    },
    own: 0.3,
  });
  if (o.detail) return;
  /* 钟顶一圈绿萼 */
  spun(into, {
    at: o.at.clone().addScaledVector(o.dir, -S * 0.12),
    dir: o.dir,
    hub: o.hub,
    luck: o.luck,
    sway: 1.1,
    line: [
      [0, 0],
      [S * 0.36, S * 0.14],
      [S * 0.6, S * 0.5],
    ],
    around: 5,
    ink: (i) => o.green.clone().multiplyScalar(0.92 + 0.06 * i),
  });
};

/** 风铃草：几根直茎，从半腰到梢头挂满大铃铛，口沿翻成五角，顶上是没开的花苞 */
export const bellflower = flora({
  id: "bellflower",
  name: "风铃草",
  staging: { as: ["flower"], mood: ["garden", "valley", "village", "east"], wide: 0.3, most: 5 },
  habit: sway(0.5, 0.35, 0.45, { keys: ["one", "two"], size: 0.04 }),
  plain: 34.5,
  styles: [
    { name: "矮的一丛", values: { high: 0.34, stems: 6, bells: 3, wide: 0.22 }, wild: 5.5 },
    { name: "大铃铛", values: { bell: 1.4, stems: 3, bells: 5 }, wild: 60 },
  ],
  knobs: [
    slider("stems", "几串花", 1, 9, 4, { step: 1, d: 0, roam: [2, 5] }),
    slider("bells", "一串几朵", 2, 11, 7, { step: 1, d: 0, roam: [5, 8] }),
    slider("high", "多高", 0.24, 0.95, 0.56, { step: 0.02, u: "米", roam: [0.42, 0.72] }),
    slider("wide", "一丛多宽", 0.05, 0.36, 0.17, { step: 0.01, u: "米", roam: [0.12, 0.22] }),
    slider("bell", "铃铛多大", 0.6, 1.8, 1, { u: "倍", roam: [0.86, 1.2] }),
    slider("flare", "口沿翻多开", 0, 1.2, 0.6, { roam: [0.3, 1] }),
    slider("leaf", "叶子多大", 0.5, 1.6, 1, { u: "倍", roam: [0.8, 1.2] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "口沿"],
      ],
      ["#8590de", "#c9d0f6"],
      [
        /* 白、粉、藕紫、深紫 */
        ["#f3ecdf", "#fffaf0"],
        ["#eea3bd", "#fbd8e1"],
        ["#b79adf", "#e3d3f6"],
        ["#7a6cc4", "#b6abe8"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#3c8259", main: "#6fae5c", light: "#b0d677" }, [GREENS.cool]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 167 + 23),
      ink = inkOf(v),
      turn = r() * 6.28,
      W = num(v, "wide"),
      colour = dye(str(v, "one")),
      pale = dye(str(v, "two")),
      green = dye(ink.main),
      far = detail === 2;
    for (const s of stand(l.leafy, {
      n: num(v, "stems"),
      wide: W,
      high: num(v, "high"),
      slope: 0.34,
      splay: 0.3,
      fat: 0.0075,
      ink,
      detail,
      turn,
      seed: i + 11,
      rows: 7,
    })) {
      const bells = Math.max(2, Math.round(num(v, "bells") * (far ? 0.7 : 1)));
      for (let j = 0; j < bells; j++) {
        const t = j / Math.max(1, bells - 1),
          at = s.curve.getPointAt(0.4 + 0.58 * t),
          a = s.a + j * 2.39996,
          out = flat(a),
          size = 0.036 * num(v, "bell") * (1.12 - 0.4 * t) * (far ? 1.25 : 1),
          /* 下面的开得大、往下垂一点，上面的往外、往上 */
          dir = out
            .clone()
            .setY(-0.35 + 0.75 * t)
            .normalize(),
          root = at.clone().addScaledVector(out, size * 0.5);
        bell(l.leafy, {
          at: root,
          dir,
          size,
          flare: num(v, "flare") * (1 - 0.5 * t),
          colour,
          pale,
          green,
          hub: at,
          detail,
          luck: s.luck,
        });
      }
      /* 梢头两三颗花苞 */
      for (let j = 0; j < (far ? 1 : 3); j++) {
        const S = 0.019 * num(v, "bell"),
          out = flat(s.a + 1 + j * 2.1),
          dir = s.dir
            .clone()
            .addScaledVector(out, j ? 0.55 : 0)
            .normalize();
        spun(l.leafy, {
          at: s.top.clone().addScaledVector(out, j ? S * 0.4 : 0),
          dir,
          hub: s.top,
          luck: s.luck,
          line: egg(S * 2.3, S * 0.72, far ? 2 : 4, 0.5),
          around: far ? 4 : 5,
          ink: (row) => (row < 2 ? green.clone() : blend(colour, pale, 0.4)),
        });
      }
      cauline(l.leafy, s, {
        n: 5,
        outline: SHAPES.spindle,
        long: 0.13 * num(v, "leaf"),
        half: 0.24,
        from: 0.12,
        to: 0.62,
        up: 0.5,
        bow: 0.25,
        ink,
        detail,
        rows: 4,
        seed: i * 7 + s.k,
      });
    }
    tufts(l.leafy, {
      n: 6,
      wide: W * 0.9,
      size: 0.16 * num(v, "leaf"),
      half: 0.27,
      outline: SHAPES.ovate,
      ink,
      detail,
      turn,
      seed: i + 5,
    });
  },
});

export default bellflower;
