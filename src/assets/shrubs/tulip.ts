import * as T from "three";
import { BLOOM, blend, dice, ink as dye, lump, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, dyes } from "./common";

/**
 * 郁金香的杯子：外三片里三片，每片都贴在同一个蛋形上，边互相压着。
 * 一片片叶子拼不出这种鼓鼓的杯形，所以瓣是绕着轴算出来的。
 */
const cup = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    high: number;
    fat: number;
    open: number;
    colour: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
    /** 瓣尖多尖：0 圆圆的杯子，1 百合那样的尖瓣，口上往外翻 */ tip: number;
    /** 瓣心一道火焰一样的花纹，什么颜色、多浓 */ flame: T.Color;
    lit: number;
  },
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    turn = r() * 6.28,
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    base = blend(o.colour, dye("#f4e3a4"), 0.42),
    light = blend(o.colour, dye("#fff3e2"), 0.34),
    rows = [6, 4, 2][o.detail],
    /* 蛋形：底下收，肚子鼓，口上看开多少 */
    girth = (t: number) =>
      Math.sin(Math.PI * (0.1 + 0.62 * t)) ** 0.8 * (1 + o.open * 0.55 * t ** 3) -
      0.12 +
      o.tip * 0.62 * o.open * smooth(0.55, 1, t) ** 1.5;
  for (const inner of o.detail === 2 ? [0] : [1, 0])
    for (let k = 0; k < 3; k++) {
      const a = turn + ((k + inner * 0.5) / 3) * 6.283,
        tone = r.of(0.94, 1.06) * (inner ? 0.86 : 1),
        high = o.high * r.of(0.94, 1.06) * (inner ? 1.03 : 1);
      let last: number[] = [];
      for (let i = 0; i <= rows; i++) {
        const t = i / rows,
          /* 瓣尖收成一个钝尖 */
          blunt =
            (o.detail === 2 ? 1.15 : 0.98) * Math.sqrt(Math.max(0.0004, 1 - smooth(0.52, 1.0, t) ** 1.7)),
          wide = o.tip ? blunt * (1 - o.tip * smooth(0.3, 0.95, t) * 0.72) : blunt,
          ids = [-1, 0, 1].map((side) => {
            const b = a + side * wide,
              /* 瓣边比瓣心略往外，看得出是一片压一片 */
              g = o.fat * girth(t) * (inner ? 0.9 : 1) * (1 + 0.05 * Math.abs(side)),
              p = new T.Vector3(Math.cos(b) * g, high * t, Math.sin(b) * g).applyQuaternion(q).add(o.at),
              n = new T.Vector3(Math.cos(b), 0.55 - 0.5 * (1 - t), Math.sin(b)).applyQuaternion(q);
            n.y += 0.35;
            n.normalize();
            return into.put(
              {
                p: [p.x, p.y, p.z],
                n: [n.x, n.y, n.z],
                ink: blend(
                  blend(
                    blend(base, o.colour, smooth(0, 0.4, t)),
                    light,
                    smooth(0.45, 1, t) * (side ? 0.95 : 0.55),
                  ),
                  o.flame,
                  side ? 0 : o.lit * smooth(0.02, 0.3, t) * (1 - smooth(0.62, 0.98, t)),
                ).multiplyScalar(tone),
                side: BLOOM,
              },
              hub,
              1,
              t * 0.3,
              o.luck,
            );
          });
        if (i)
          for (const j of [0, 1]) {
            into.tri(last[j], last[j + 1], ids[j]);
            into.tri(last[j + 1], ids[j + 1], ids[j]);
          }
        last = ids;
      }
    }
};

/** 两种花色的搭配：红和黄、白和粉、紫和藕、橙和杏、红和白、粉和深粉、黄和奶白 */
const PAIRS = [
  ["#ee8b8f", "#f6cd6a"],
  ["#fdf3e2", "#f5a9b8"],
  ["#9a7cc6", "#d9bfe8"],
  ["#f09a5e", "#f9cf8d"],
  ["#dd6460", "#fdf0df"],
  ["#f6b4c4", "#df7f9e"],
  ["#f7d666", "#fdf2cf"],
];
/** 郁金香：几根直茎顶着杯子一样的花，两三片宽宽的长叶抱着茎 */
export const tulip: Asset = {
  id: "tulip",
  name: "郁金香",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  plain: 40,
  styles: [
    { name: "尖瓣", values: { tip: 1, open: 0.55, high: 0.5 }, wild: 30 },
    { name: "带花纹", values: { flame: 0.85, open: 0.35, mix: 0, bloom: 1.15 }, wild: 30 },
  ],
  staging: { as: ["flower"], mood: ["garden", "village", "town", "festival"], wide: 0.28, most: 6 },
  knobs: [
    { t: "num", key: "stems", name: "几朵花", min: 1, max: 20, step: 1, at: 8, d: 0, roam: [4, 12] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.26,
      max: 0.8,
      step: 0.02,
      at: 0.44,
      u: "米",
      d: 2,
      roam: [0.32, 0.62],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.17,
      u: "米",
      d: 2,
      roam: [0.1, 0.24],
    },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.35],
    },
    { t: "num", key: "open", name: "花开几成", min: 0, max: 1, step: 0.05, at: 0.25, d: 2, roam: [0, 0.7] },
    {
      t: "num",
      key: "mix",
      name: "第二种颜色占几成",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0, 0.75],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.2],
    },
    { t: "num", key: "tip", name: "花瓣多尖", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "num", key: "flame", name: "瓣心一道花纹", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花"],
      ],
      PAIRS[0],
      /* 照着骰子排的：八副里七种颜色都有 */
      [1, 6, 3, 0, 1, 5, 4, 2, 3, 0, 5, 4, 6, 2].map((k) => PAIRS[k]),
    ),
    ...inkKnobs({ deep: "#3f8566", main: "#6fae74", light: "#aed28b" }),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `tulip|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 113 + 29),
            ink = inkOf(v),
            n = num(v, "stems"),
            W = num(v, "wide"),
            turn = r() * 6.28;
          for (let k = 0; k < n; k++) {
            const q = Math.sqrt((k + 0.2) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.6,
              c = Math.cos(a),
              s = Math.sin(a),
              y = num(v, "high") * (1 - 0.22 * q) * r.of(0.86, 1.08),
              d = W * q,
              bow = 0.05 * q + r.of(-0.015, 0.02),
              high = 0.088 * num(v, "bloom") * r.of(0.9, 1.1),
              luck = r(),
              foot = new T.Vector3(c * d, 0, s * d),
              top = new T.Vector3(c * (d + bow), y - high, s * (d + bow)),
              dir = new T.Vector3(
                c * q * 0.35 + r.of(-0.08, 0.08),
                1,
                s * q * 0.35 + r.of(-0.08, 0.08),
              ).normalize();
            stalk(l.leafy, {
              path: [
                foot,
                foot
                  .clone()
                  .lerp(top, 0.55)
                  .add(new T.Vector3(-c * 0.012, 0, -s * 0.012)),
                top,
              ],
              radius: () => 0.0075,
              low: ink.deep,
              high: ink.light,
              rows: [5, 3, 1][detail],
              around: detail ? 3 : 5,
              luck,
            });
            cup(l.leafy, {
              at: top,
              dir,
              high,
              fat: high * 0.52,
              open: num(v, "open"),
              tip: num(v, "tip"),
              flame: dye(str(v, "two")),
              lit: num(v, "flame"),
              colour: dye(str(v, (k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "one")),
              detail,
              luck,
              seed: i * 17 + k,
            });
            /* 叶子从茎脚下抱着往上，一片高一片低 */
            for (let j = 0; j < (detail === 2 ? 1 : 2); j++) {
              const b = a + (j ? 2.6 : -0.5) + r.of(-0.4, 0.4),
                out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
                lean = r.of(0.24, 0.5) + j * 0.16,
                along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
                face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean));
              blade(
                l.leafy,
                {
                  outline: SHAPES.sword,
                  length: 1,
                  half: 0.115,
                  rise: -0.2,
                  curl: 0.03,
                  cup: 0.6,
                  rows: [8, 4, 0][detail],
                  fold: 0.06,
                },
                toneOf(ink, 0.45 + 0.35 * r() - j * 0.12, r),
                facing(foot, along, face, 0.31 * num(v, "leaf") * r.of(0.85, 1.1) * (j ? 0.84 : 1)),
                {
                  hub: foot,
                  puff: new T.Vector3(out.x * 0.4, 0.9, out.z * 0.4).normalize(),
                  own: 0.45,
                  soft: true,
                  luck,
                },
              );
            }
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.08, clear: 0, lush: -0.3, dark: 0.3 }),
};

export default tulip;
