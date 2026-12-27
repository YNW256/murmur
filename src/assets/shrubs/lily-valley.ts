import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink as dye, lump, smooth } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS } from "./common";
import { egg, spun } from "./petals";

/** 铃兰：两三片宽宽的长叶抱着，弯弯的细茎上挂一串白铃铛，越往梢头越小 */
export const lilyValley: Asset = {
  id: "lily-of-the-valley",
  name: "铃兰",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  plain: 70,
  styles: [{ name: "结红果", values: { state: "berry", bells: 5 }, wild: 30 }],
  staging: { as: ["flower"], mood: ["garden", "valley", "village", "east"], wide: 0.26, most: 5 },
  knobs: [
    { t: "num", key: "stems", name: "几串花", min: 1, max: 10, step: 1, at: 4, d: 0, roam: [2, 7] },
    { t: "num", key: "bells", name: "一串几朵", min: 2, max: 12, step: 1, at: 6, d: 0, roam: [4, 9] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.24,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.32, 0.54],
    },
    {
      t: "num",
      key: "bell",
      name: "铃铛多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.4],
    },
    {
      t: "num",
      key: "bow",
      name: "茎往下弯",
      min: 0,
      max: 1.4,
      step: 0.05,
      at: 0.9,
      d: 2,
      roam: [0.45, 1.25],
    },
    { t: "num", key: "leaves", name: "几片叶子", min: 2, max: 14, step: 1, at: 7, d: 0, roam: [4, 10] },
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
      roam: [0.78, 1.25],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.04,
      max: 0.36,
      step: 0.01,
      at: 0.13,
      u: "米",
      d: 2,
      roam: [0.08, 0.19],
    },
    {
      t: "sel",
      key: "state",
      name: "开花还是结果",
      at: "bell",
      options: [
        ["bell", "开花"],
        ["berry", "结红果"],
      ],
    },
    {
      t: "col",
      key: "white",
      name: "铃铛",
      at: "#fdf8ec",
      roam: ["#fdf8ec", "#fdf8ec", "#f7c9d6", "#fdf8ec", "#fbe6d8"],
    },
    when("state", ["berry"], { t: "col", key: "red", name: "果子", at: "#e2604c" }),
    ...inkKnobs({ deep: "#44875a", main: "#76ad5f", light: "#b4d47c" }, [GREENS.dark, GREENS.cool]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `lily-of-the-valley|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 137 + 41),
            ink = inkOf(v),
            H = num(v, "high"),
            W = num(v, "wide"),
            far = detail === 2,
            turn = r() * 6.28,
            white = dye(str(v, "white")),
            green = blend(white, dye("#b9d08a"), 0.5),
            cool = blend(white, dye("#b8c4d6"), 0.3),
            n = num(v, "stems");
          for (let k = 0; k < n; k++) {
            const r = dice(i * 137 + k * 29 + 80),
              q = n > 1 ? Math.sqrt((k + 0.3) / n) : 0.2,
              a = turn + k * 2.39996 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = H * r.of(0.88, 1.08) * (1.05 - 0.14 * q),
              foot = out.clone().multiplyScalar(W * q * 0.5),
              bow = num(v, "bow") * y,
              luck = r(),
              path = [
                foot,
                foot
                  .clone()
                  .addScaledVector(out, bow * 0.05)
                  .setY(y * 0.5),
                foot
                  .clone()
                  .addScaledVector(out, bow * 0.2)
                  .setY(y * 0.88),
                foot
                  .clone()
                  .addScaledVector(out, bow * 0.42)
                  .setY(y),
                foot
                  .clone()
                  .addScaledVector(out, bow * 0.66)
                  .setY(y * (1 - 0.06 * num(v, "bow"))),
              ],
              curve = stalk(l.leafy, {
                path,
                radius: () => 0.0072,
                low: ink.main,
                high: ink.light,
                rows: [10, 6, 4][detail],
                around: far ? 3 : 4,
                luck,
              }),
              bells = Math.max(2, Math.round(num(v, "bells") * (far ? 0.7 : 1)));
            for (let j = 0; j < bells; j++) {
              /* 从半腰开始挂，梢头那颗最小，正好收尾 */
              const t = 0.5 + 0.495 * (j / (bells - 1)),
                p = curve.getPointAt(t),
                d = curve.getTangentAt(t),
                size = 0.033 * num(v, "bell") * (1.12 - 0.42 * (j / (bells - 1))) * (far ? 1.2 : 1),
                side = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize(),
                hang = out
                  .clone()
                  .multiplyScalar(0.34)
                  .addScaledVector(side, (j % 2 ? 1 : -1) * 0.34)
                  .add(new T.Vector3(0, -1, 0))
                  .normalize(),
                neck = p
                  .clone()
                  .addScaledVector(hang, size * 0.5)
                  .addScaledVector(out, size * 0.2);
              if (!detail)
                stalk(l.leafy, {
                  path: [
                    p,
                    p
                      .clone()
                      .lerp(neck, 0.5)
                      .add(new T.Vector3(0, size * 0.14, 0)),
                    neck,
                  ],
                  radius: () => 0.0044,
                  low: ink.light,
                  high: ink.light,
                  rows: 2,
                  around: 3,
                  hub: p,
                  luck,
                });
              if (str(v, "state") === "berry") {
                /* 秋天：一串圆圆的红果 */
                const red = dye(str(v, "red")),
                  R = size * 0.68;
                spun(l.leafy, {
                  at: neck,
                  dir: hang,
                  hub: p,
                  luck,
                  sway: 1.15,
                  line: egg(R * 2, R, far ? 3 : 5, 0.5),
                  around: [9, 6, 4][detail],
                  ink: (_r, _b, up) =>
                    blend(
                      blend(red, dye("#8c3446"), smooth(0.1, -0.9, up) * 0.5),
                      dye("#ffd9b0"),
                      smooth(0.3, 1, up) * 0.4,
                    ),
                  own: 0.45,
                });
                continue;
              }
              spun(l.leafy, {
                at: neck,
                dir: hang,
                hub: p,
                luck,
                sway: 1.15,
                /* 圆肚子，收一收，口沿往外翻 */
                line: (far
                  ? [
                      [0, 0],
                      [0.72, 0.5],
                      [0.86, 1.36],
                    ]
                  : [
                      [0, 0],
                      [0.58, 0.14],
                      [0.86, 0.6],
                      [0.78, 1.06],
                      [1, 1.36],
                    ]
                ).map(([f, h]) => [f * size, h * size]),
                /* 挂得多的，一颗少切几刀 */
                around: [n * bells > 24 ? 8 : 12, 6, 5][detail],
                frill: (row, b) =>
                  !detail && row === 4
                    ? [1 + 0.045 * Math.cos(b * 6), 0.05 * size * Math.cos(b * 6)]
                    : [1, 0],
                ink: (row, _b, up) =>
                  row < 1
                    ? green.clone()
                    : blend(blend(white, green, row === 1 ? 0.3 : 0), cool, smooth(0.1, -0.8, up) * 0.7),
                own: 0.45,
              });
            }
          }
          /* 宽叶：从脚下直着抱上来，尖往外弯。外面的倒得多一点 */
          const leaves = Math.round(num(v, "leaves") * (far ? 0.8 : 1));
          for (let k = 0; k < leaves; k++) {
            const q = Math.sqrt((k + 0.5) / leaves),
              a = turn + 1.3 + k * 2.39996 + r.of(-0.25, 0.25),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              lean = 0.22 + 0.62 * q + r.of(-0.08, 0.08),
              along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
              face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean));
            blade(
              l.leafy,
              {
                outline: SHAPES.spindle,
                length: 1,
                half: 0.25,
                rise: -0.26 - 0.12 * q,
                curl: 0.05,
                cup: 0.62,
                rows: [9, 5, 0][detail],
                fold: 0.07,
              },
              toneOf(ink, 0.56 + 0.3 * (1 - q) + r.of(-0.12, 0.12), r),
              facing(
                out
                  .clone()
                  .multiplyScalar(W * q * 0.6)
                  .setY(-0.008),
                along,
                face.applyAxisAngle(along, r.of(-0.35, 0.35)),
                H * 0.86 * num(v, "leaf") * r.of(0.84, 1.08),
              ),
              {
                hub: out,
                puff: new T.Vector3(out.x * 0.4, 0.9, out.z * 0.4).normalize(),
                own: 0.2,
                soft: true,
                sway: 0.8,
                luck: r(),
              },
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.09, dark: 0.35 }),
};

export default rooted(lilyValley, { tall: 0.75, bare: 0.08 });
