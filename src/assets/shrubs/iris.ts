import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, dyes, GREENS } from "./common";
import { petals, egg, spun } from "./petals";

/** 一朵鸢尾：外三片拱起来再翻下去，瓣心一道黄；里三片立着，往中间拢 */
const crownOf = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    droop: number;
    fall: T.Color;
    stand: T.Color;
    mark: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    turn = dice(o.seed)() * 6.28,
    both = { at: o.at, dir: o.dir, hub: o.at, luck: o.luck, count: 3, cols: o.detail ? 2 : 4 } as const,
    shades = (c: T.Color) => [blend(c, dye("#3b2f6b"), 0.34), blend(c, dye("#f1e4ff"), 0.36)],
    [d1, l1] = shades(o.fall),
    [d2, l2] = shades(o.stand);
  petals(into, {
    ...both,
    turn,
    side: (t) => [
      S * (0.08 + 0.94 * Math.sin(Math.min(1.45, t * 1.7))),
      S *
        (0.12 +
          0.34 * Math.sin(Math.PI * Math.min(1, t * 1.25)) -
          (0.22 + 0.7 * o.droop) * smooth(0.38, 1, t)),
    ],
    wide: (t) =>
      S *
      (0.13 + 0.4 * smooth(0.2, 0.66, t)) *
      Math.sqrt(Math.max(0.004, 1 - Math.max(0, (t - 0.55) / 0.455) ** 1.9)),
    wrap: 0,
    cup: -0.16,
    wave: S * 0.05,
    ink: (t, s) => {
      const body = blend(blend(d1, o.fall, smooth(0, 0.6, t)), l1, smooth(0.5, 1, t) * 0.6);
      return blend(
        body,
        o.mark,
        (1 - smooth(0.1, 0.5, Math.abs(s))) * smooth(0.02, 0.14, t) * (1 - smooth(0.42, 0.66, t)),
      );
    },
    rows: [8, 6, 4][o.detail],
    own: 0.5,
    seed: o.seed,
  });
  petals(into, {
    ...both,
    turn: turn + Math.PI / 3,
    side: (t) => [
      S * (0.06 + 0.42 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.78))),
      S * (0.1 + 1.02 * t ** 0.9),
    ],
    wide: (t) => S * 0.3 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.84 * t)) ** 0.7,
    wrap: 0.35,
    cup: 0,
    wave: S * 0.03,
    ink: (t) => blend(blend(d2, o.stand, smooth(0, 0.5, t)), l2, smooth(0.4, 1, t) * 0.7),
    rows: [6, 4, 3][o.detail],
    own: 0.45,
    seed: o.seed + 1,
  });
};

/** 鸢尾：剑叶排成一把扇子，粗直的茎顶着蓝紫色的大花 */
export const iris: Asset = {
  id: "iris",
  name: "鸢尾",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  staging: { as: ["flower", "water"], mood: ["valley", "garden", "east", "village"], wide: 0.3, most: 5 },
  knobs: [
    { t: "num", key: "stems", name: "几朵花", min: 1, max: 10, step: 1, at: 3, d: 0, roam: [1, 6] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.3,
      max: 0.95,
      step: 0.02,
      at: 0.52,
      u: "米",
      d: 2,
      roam: [0.38, 0.72],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.16,
      u: "米",
      d: 2,
      roam: [0.1, 0.22],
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
      roam: [0.82, 1.35],
    },
    {
      t: "num",
      key: "droop",
      name: "外瓣垂多少",
      min: 0,
      max: 1.2,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.25, 1],
    },
    { t: "num", key: "leaves", name: "几片叶子", min: 3, max: 24, step: 1, at: 9, d: 0, roam: [7, 12] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多长",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.25],
    },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 5, step: 1, at: 0, d: 0, roam: [0, 4] },
    ...dyes(
      "bloom",
      [
        ["fall", "外面三瓣"],
        ["stand", "立着三瓣"],
        ["mark", "瓣心那道黄"],
      ],
      ["#7b7fd6", "#8d8fe0", "#f5cf5e"],
      [
        /* 明黄（黄菖蒲）、白、紫配黄、杏粉、淡蓝 */
        ["#f6cf55", "#fae08a", "#e79a45"],
        ["#fbf5ea", "#fdfaf2", "#f3c455"],
        ["#8d62b0", "#f2d584", "#f8e6a4"],
        ["#eda58c", "#f8cdb4", "#f2a04e"],
        ["#94b7e8", "#bcd4f4", "#f8e08a"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#3f8566", main: "#73ae6a", light: "#b0d37d" }, [GREENS.cool]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `iris|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 131 + 37),
            ink = inkOf(v),
            n = num(v, "stems"),
            W = num(v, "wide"),
            H = num(v, "high"),
            turn = r() * 6.28;
          for (let k = 0; k < n; k++) {
            const r = dice(i * 131 + k * 23 + 70),
              q = n > 1 ? Math.sqrt((k + 0.25) / n) : 0,
              a = turn + k * 2.39996 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              size = 0.115 * num(v, "bloom") * r.of(0.92, 1.08),
              y = H * (1 - 0.3 * (k / Math.max(2, n))) * r.of(0.94, 1.04) - size * 0.6,
              foot = out.clone().multiplyScalar(W * q * 0.7),
              top = out
                .clone()
                .multiplyScalar(W * q * 1.05)
                .setY(y),
              luck = r();
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(top, 0.5), top, top.clone().setY(y + size * 0.16)],
              /* 花下面鼓起来一截，是花托；再收口插进花里 */
              radius: (t) => (0.0088 + 0.0075 * smooth(0.76, 0.9, t)) * (1 - 0.8 * smooth(0.93, 1, t)),
              low: ink.deep,
              high: ink.light,
              rows: [9, 6, 3][detail],
              around: [6, 4, 3][detail],
              luck,
            });
            crownOf(l.leafy, {
              at: top,
              dir: new T.Vector3(
                out.x * 0.16 * q + r.of(-0.08, 0.08),
                1,
                out.z * 0.16 * q + r.of(-0.08, 0.08),
              ).normalize(),
              size,
              droop: num(v, "droop"),
              fall: dye(str(v, "fall")),
              stand: dye(str(v, "stand")),
              mark: dye(str(v, "mark")),
              detail,
              luck,
              seed: i * 29 + k,
            });
          }
          /* 花苞：细长的一支笔，绿苞里拧着一截花色 */
          const buds = num(v, "buds");
          for (let k = 0; k < buds; k++) {
            const r = dice(i * 131 + k * 31 + 800),
              a = turn + 1.3 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              S = 0.115 * num(v, "bloom") ** 0.6,
              y = H * r.of(0.62, 0.9) - S * 0.5,
              foot = out.clone().multiplyScalar(W * 0.4),
              top = out
                .clone()
                .multiplyScalar(W * r.of(0.5, 0.9))
                .setY(y),
              dir = new T.Vector3(out.x * 0.14, 1, out.z * 0.14).normalize(),
              [green, tint] = [dye(ink.main), dye(str(v, "stand"))],
              luck = r();
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(top, 0.5), top],
              radius: () => 0.008,
              low: ink.deep,
              high: ink.light,
              rows: [5, 3, 1][detail],
              around: [5, 4, 3][detail],
              luck,
            });
            spun(l.leafy, {
              at: top.clone().addScaledVector(dir, -0.008),
              dir,
              hub: top,
              luck,
              line: egg(S * 1.05, S * 0.17, detail === 2 ? 3 : 6, 0.36),
              around: [7, 5, 4][detail],
              ink: (row, _a, up) =>
                row > (detail === 2 ? 1 : 2)
                  ? blend(tint, dye("#f1e4ff"), 0.15 + 0.2 * up)
                  : blend(green, dye(ink.light), 0.3 + 0.4 * up),
            });
          }
          /* 剑叶：里面的直，外面的往外倒，尖上弯下来 */
          const leaves = Math.round(num(v, "leaves") * (detail === 2 ? 0.7 : 1));
          for (let k = 0; k < leaves; k++) {
            const q = Math.sqrt((k + 0.4) / leaves),
              a = turn + 0.9 + k * 2.39996 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              long = H * num(v, "leaf") * r.of(0.68, 0.92) * (1.05 - 0.2 * q),
              lean = 0.1 + 0.55 * q + r.of(-0.05, 0.08),
              along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
              face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean));
            blade(
              l.leafy,
              {
                outline: SHAPES.strap,
                length: 1,
                half: ((0.034 + 0.005 * (k % 3)) / long) * (detail === 2 ? 1.3 : 1),
                rise: -0.3 * q - 0.04,
                curl: 0.02,
                cup: 0.15,
                rows: [7, 4, 0][detail],
                fold: 0.035,
              },
              toneOf(ink, 0.5 + 0.35 * (1 - q) + r.of(-0.12, 0.12), r),
              facing(
                out
                  .clone()
                  .multiplyScalar(W * q * 0.8)
                  .setY(-0.01),
                along,
                face.applyAxisAngle(along, r.of(-0.6, 0.6)),
                long,
              ),
              {
                hub: out,
                puff: new T.Vector3(out.x * 0.5, 0.85, out.z * 0.5).normalize(),
                own: 0.2,
                soft: true,
                luck: r(),
              },
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.1, dark: 0.35 }),
};

export default rooted(iris, { tall: 0.83, bare: 0.08 });
