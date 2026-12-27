import * as T from "three";
import { blend, dice, ink as dye } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { spread } from "./fields";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { dyes, inkKnobs, inkOf } from "./common";
import { petals, spun } from "./petals";

/** 三垄三色的几种搭配 */
const BANDS = [
  /* 红黄粉、白粉紫、橙黄奶白、深浅的粉、深浅的紫 */
  ["#e8787c", "#f7d062", "#f6b3c4"],
  ["#fdf3e4", "#f2a0b6", "#a383cc"],
  ["#f0965a", "#f9d978", "#fdf1d6"],
  ["#f7bccb", "#ea8aa6", "#fbe0e4"],
  ["#8f72c0", "#d8bdea", "#fbf2ee"],
];
/** 郁金香花田：一垄一个颜色，几垄几色排过去，像铺开的彩条 */
export const tulipField = spread({
  id: "tulip-field",
  name: "郁金香花田",
  mood: ["farm", "garden", "festival", "village"],
  each: 3,
  rowed: true,
  /* 六种长法两两一组：一组一个颜色，挨着的两垄不同色 */
  bedOf: (row, luck) => (((row % 3) + 3) % 3) + (luck < 0.5 ? 0 : 3),
  habit: {
    give: 1.6,
    hz: 2.4,
    hush: 0.12,
    rustle: 0.5,
    soft: true,
    bloom: true,
    crop: true,
    stem: { most: 0.5, arc: 0.35, head: 0.45 },
  },
  rows: { pitch: 0.29, hop: 0.2, fat: 0.36 },
  low: (v) => [str(v, "deep"), str(v, "main")],
  knobs: [
    slider("high", "多高", 0.22, 0.7, 0.4, { step: 0.02, u: "米", roam: [0.32, 0.5] }),
    slider("dense", "多密", 0.4, 1.7, 1, { step: 0.1, u: "倍", d: 1, roam: [0.85, 1.15] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.9, 1.2] }),
    slider("open", "花开几成", 0, 1, 0.25, { roam: [0, 0.6] }),
    slider("uneven", "高矮差多少", 0, 0.5, 0.14, { step: 0.02, roam: [0.06, 0.24] }),
    slider("leaf", "叶子多大", 0.5, 1.6, 1, { u: "倍", roam: [0.85, 1.15] }),
    ...dyes(
      "bloom",
      [
        ["one", "第一垄"],
        ["two", "第二垄"],
        ["three", "第三垄"],
      ],
      BANDS[0],
      /* 照着骰子排的：六副里四种配色 */
      [0, 4, 1, 3, 1, 2, 0, 1, 2, 3].map((k) => BANDS[k]),
    ),
    ...inkKnobs({ deep: "#3f8566", main: "#72b074", light: "#b0d48b" }),
  ],
  plant(into, v, at, detail, seed, order, bed) {
    const r = dice(seed * 23 + 7),
      ink = inkOf(v),
      far = detail === 2,
      colour = dye(str(v, ["one", "two", "three"][bed % 3])).multiplyScalar(r.of(0.95, 1.05)),
      base = blend(colour, dye("#f4e3a4"), 0.4),
      light = blend(colour, dye("#fff5e6"), 0.36),
      H = num(v, "high") * (1 - num(v, "uneven") * r()),
      S = 0.066 * num(v, "bloom") * r.of(0.9, 1.1),
      a = r() * 6.28,
      top = at
        .clone()
        .add(new T.Vector3(Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02))
        .setY(Math.max(0.08, H - S)),
      dir = new T.Vector3(Math.cos(a) * 0.1, 1, Math.sin(a) * 0.1).normalize(),
      luck = r();
    /* 茎：三根棱，直直的 */
    spun(into, {
      at,
      dir: top.clone().sub(at).normalize(),
      hub: top,
      soft: true,
      luck,
      line: [
        [far ? 0.007 : 0.0062, 0],
        [far ? 0.007 : 0.0055, top.distanceTo(at)],
      ],
      around: 3,
      ink: (row) => dye(row ? ink.light : ink.deep),
    });
    if (far)
      spun(into, {
        at: top,
        dir,
        hub: top,
        luck,
        line: [
          [0, 0],
          [S * 0.52, S * 0.42],
          [S * 0.3, S * 1.1],
        ],
        around: 5,
        ink: (row) => [base, colour, light][row].clone(),
        own: 0.6,
      });
    else {
      /* 杯子：里头垫一颗深的，外面三片宽瓣抱着 */
      spun(into, {
        at: top,
        dir,
        hub: top,
        luck,
        line: [
          [0, 0],
          [S * 0.42, S * 0.4],
          [S * 0.26, S * 0.86],
        ],
        around: 4,
        ink: (row) => blend(base, colour, row * 0.4).multiplyScalar(0.92),
      });
      const open = num(v, "open");
      petals(into, {
        at: top,
        dir,
        hub: top,
        luck,
        turn: a,
        count: 3,
        side: (t) => [
          S * (0.1 + 0.44 * Math.sin(Math.PI * Math.min(0.86, 0.08 + 0.72 * t)) + 0.26 * open * t * t),
          S * 1.08 * t,
        ],
        wide: (t) => S * 0.5 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.7 * t)) ** 0.7,
        wrap: 0.9,
        ink: (t, s) =>
          blend(blend(base, colour, Math.min(1, t * 2.2)), light, t * t * (0.5 + 0.4 * Math.abs(s))),
        rows: 2,
        cols: 2,
        own: 0.5,
        seed,
      });
    }
    /* 两片长叶抱着茎 */
    for (let k = 0; k < (far || order % 3 ? 1 : 2); k++) {
      const b = a + 1 + k * 2.7 + r.of(-0.4, 0.4),
        out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        lean = r.of(0.2, 0.5),
        along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean));
      blade(
        into,
        {
          outline: SHAPES.sword,
          length: 1,
          half: 0.17,
          rise: -0.22,
          curl: 0.04,
          cup: 0.12,
          rows: detail ? 0 : 2,
          fold: 0.03,
        },
        toneOf(ink, 0.4 + 0.35 * r(), r),
        facing(
          at,
          along,
          out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean)),
          H * 0.66 * num(v, "leaf") * r.of(0.85, 1.1),
        ),
        {
          hub: at,
          puff: new T.Vector3(out.x * 0.4, 0.9, out.z * 0.4).normalize(),
          own: 0.2,
          soft: true,
          luck,
        },
      );
    }
  },
});

export default tulipField;
