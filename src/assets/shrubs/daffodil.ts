import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { basal, flat, flora, stand, sway } from "./bed";
import { SHAPES } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { egg, petals, spun } from "./petals";

/** 一朵水仙：六片尖圆的瓣摊平，中间伸出一只喇叭，口沿一圈小波浪 */
const trumpet = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    /** 喇叭多长 */ long: number;
    petal: T.Color;
    cup: T.Color;
    double: boolean;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    both = { at: o.at, dir: o.dir, hub: o.at, luck: o.luck, lift: 0.95 } as const,
    root = blend(o.petal, o.cup, 0.35),
    light = blend(o.petal, dye("#fffaf0"), 0.4),
    deep = blend(o.cup, dye("#cf7a2c"), 0.4),
    L = S * (0.22 + 0.62 * o.long);
  for (const ring of far ? [0] : [0, 1])
    petals(into, {
      ...both,
      turn: o.seed * 1.1 + ring * 1.047,
      count: far ? 6 : 3,
      side: (t) => [
        S * (0.06 + 0.94 * t),
        S * (0.04 + 0.12 * Math.sin(Math.PI * t) - (ring ? 0.02 : 0.05) * t),
      ],
      wide: (t) => S * 0.36 * Math.sin(Math.PI * Math.min(1, 0.14 + 0.83 * t)) ** 0.72,
      wrap: 0,
      cup: 0.16,
      ink: (t) => blend(blend(root, o.petal, smooth(0, 0.4, t)), light, smooth(0.45, 1, t) * 0.7),
      rows: far ? 2 : o.detail ? 3 : 4,
      cols: 2,
      own: 0.4,
      seed: o.seed + ring,
    });
  /* 重瓣的：喇叭里又挤出一圈小瓣 */
  if (o.double && !far)
    petals(into, {
      ...both,
      turn: o.seed,
      count: 7,
      side: (t) => [S * (0.08 + 0.4 * t), S * (0.05 + 0.5 * t)],
      wide: (t) => S * 0.2 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.66 * t)),
      wrap: 0.5,
      wave: S * 0.05,
      ink: (t) => blend(deep, blend(o.cup, o.petal, 0.4), t),
      rows: 2,
      cols: 2,
      seed: o.seed + 5,
    });
  spun(into, {
    ...both,
    line: far
      ? [
          [S * 0.2, 0],
          [S * 0.32, L],
        ]
      : [
          [S * 0.17, 0],
          [S * 0.2, L * 0.5],
          [S * 0.24, L * 0.84],
          [S * 0.36, L],
        ],
    around: [12, 7, 5][o.detail],
    frill: (row, a) =>
      row === 3 && !o.detail ? [1 + 0.08 * Math.cos(a * 6), S * 0.035 * Math.cos(a * 6)] : [1, 0],
    ink: (row) => blend(deep, o.cup, far ? 0.3 + row * 0.6 : row / 2.6),
    own: 0.6,
  });
  /* 喇叭底：垫一片深的，再立几根蕊 */
  spun(into, {
    ...both,
    line: [
      [S * 0.2, L * 0.3],
      [0, L * (far ? 0.5 : 0.62)],
    ],
    around: far ? 4 : 6,
    ink: (row) => blend(deep, dye("#e9d06a"), row * 0.7),
  });
};

/** 水仙：带子一样的长叶直直立着，花都朝一边，头微微低着，一只金喇叭 */
export const daffodil = flora({
  id: "daffodil",
  name: "水仙",
  staging: { as: ["flower", "water"], mood: ["garden", "valley", "east", "village"], wide: 0.28, most: 6 },
  habit: sway(0.52, 0.35, 0.5, { keys: ["petal"], size: 0.045, many: 1 }),
  plain: 60,
  styles: [
    { name: "小杯", values: { cup: 0.15, stems: 8, bloom: 0.8 }, wild: 25 },
    { name: "重瓣", values: { double: true, cup: 0.4 }, wild: 15 },
  ],
  knobs: [
    slider("stems", "几朵花", 1, 14, 6, { step: 1, d: 0, roam: [3, 9] }),
    slider("buds", "几个花苞", 0, 6, 1, { step: 1, d: 0, roam: [0, 4] }),
    slider("high", "多高", 0.24, 0.7, 0.42, { step: 0.02, u: "米", roam: [0.32, 0.54] }),
    slider("wide", "一丛多宽", 0.04, 0.34, 0.16, { step: 0.01, u: "米", roam: [0.11, 0.22] }),
    slider("bloom", "花多大", 0.6, 1.7, 1, { u: "倍", roam: [0.86, 1.22] }),
    slider("cup", "喇叭多长", 0, 1.2, 0.7, { roam: [0.4, 1] }),
    slider("nod", "低头多少", 0, 1, 0.45, { roam: [0.15, 0.7] }),
    slider("leaves", "几片叶子", 3, 24, 12, { step: 1, d: 0, roam: [8, 16] }),
    { t: "tog", key: "double", name: "重瓣", at: false },
    ...dyes(
      "bloom",
      [
        ["petal", "花瓣"],
        ["cup2", "喇叭"],
      ],
      ["#fbe272", "#f5b13e"],
      [
        /* 白瓣黄心、白瓣橘心、全奶白、白瓣粉杯 */
        ["#fffaf0", "#f8d050"],
        ["#fdf6e6", "#f0904a"],
        ["#fdf8e6", "#fbeeb0"],
        ["#fffaf2", "#f4b19c"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#3d8660", main: "#6fae70", light: "#acd388" }, [GREENS.cool]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 181 + 31),
      ink = inkOf(v),
      turn = r() * 6.28,
      /* 都朝着差不多一个方向：自己的正面，左右偏一点 */
      face = Math.PI / 2 + r.of(-0.7, 0.7),
      n = num(v, "stems"),
      nod = num(v, "nod"),
      size = 0.07 * num(v, "bloom"),
      petal = dye(str(v, "petal")),
      cup = dye(str(v, "cup2"));
    for (const s of stand(l.leafy, {
      n: n + num(v, "buds"),
      wide: num(v, "wide"),
      high: num(v, "high"),
      slope: 0.24,
      splay: 0.1,
      fat: 0.0072,
      ink,
      detail,
      turn,
      seed: i + 19,
    })) {
      if (s.k >= n) {
        const S = size * 0.36;
        spun(l.leafy, {
          at: s.top,
          dir: s.dir,
          hub: s.top,
          luck: s.luck,
          line: egg(S * 3.4, S * 0.78, detail === 2 ? 3 : 5, 0.56),
          around: [7, 5, 4][detail],
          ink: (row) => blend(dye(ink.main), petal, row > (detail === 2 ? 1 : 2) ? 0.85 : 0.1),
        });
        continue;
      }
      const look = flat(face + s.r.of(-0.75, 0.75)),
        dir = look
          .clone()
          .setY(0.42 - 0.9 * nod)
          .normalize(),
        at = s.top.clone().addScaledVector(look, size * 0.34);
      /* 脖子：茎顶折一下，一截鼓鼓的绿萼 */
      if (detail < 2)
        spun(l.leafy, {
          at: s.top.clone().addScaledVector(dir, -size * 0.12),
          dir: at.clone().sub(s.top).normalize().addScaledVector(dir, 0.5).normalize(),
          hub: s.top,
          luck: s.luck,
          line: [
            [size * 0.1, 0],
            [size * 0.15, size * 0.2],
            [size * 0.09, size * 0.5],
          ],
          around: 5,
          ink: () => dye(ink.light),
        });
      trumpet(l.leafy, {
        at,
        dir,
        size: size * s.r.of(0.88, 1.1),
        long: num(v, "cup"),
        petal,
        cup,
        double: v.double === true,
        detail,
        luck: s.luck,
        seed: i * 31 + s.k,
      });
    }
    basal(l.leafy, {
      n: num(v, "leaves"),
      outline: SHAPES.strap,
      long: num(v, "high") * 0.92,
      half: 0.042,
      lean: [0.08, 0.5],
      bow: 0.16,
      cup: 0.6,
      wide: num(v, "wide") * 0.7,
      ink,
      detail,
      turn: turn + 0.9,
      seed: i + 23,
    });
  },
});

export default daffodil;
