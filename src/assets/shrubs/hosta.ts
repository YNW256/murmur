import * as T from "three";
import { blend, dice, ink as dye, lump } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf, type Blade } from "./blade";
import { BEDS, inkOf, kinds, settle, dyes } from "./common";

import { spun } from "./petals";
/** 玉簪：一层层心形大叶铺成一个矮丘，叶边镶一道奶油色 */
export const hosta: Asset = {
  id: "hosta",
  name: "玉簪",
  group: "plant",
  place: "point",
  span: 0.38,
  looks: 8,
  plain: 70,
  styles: [{ name: "抽花", values: { stems: 4 }, wild: 30 }],
  staging: {
    as: ["far", "near", "flower"],
    mood: ["garden", "valley", "east", "village"],
    wide: 0.36,
    most: 4,
  },
  knobs: [
    { t: "num", key: "leaves", name: "几片叶子", min: 6, max: 40, step: 1, at: 22, d: 0, roam: [16, 27] },
    {
      t: "num",
      key: "wide",
      name: "铺多宽",
      min: 0.14,
      max: 0.5,
      step: 0.02,
      at: 0.27,
      u: "米",
      d: 2,
      roam: [0.2, 0.36],
    },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.18,
      max: 0.6,
      step: 0.02,
      at: 0.31,
      u: "米",
      d: 2,
      roam: [0.22, 0.42],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.76, 1.3],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.6,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.3],
    },
    {
      t: "num",
      key: "droop",
      name: "叶尖往下垂",
      min: 0,
      max: 0.7,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.1, 0.6],
    },
    { t: "num", key: "rim", name: "镶边多宽", min: 0, max: 0.6, step: 0.02, at: 0.16, d: 2, roam: [0, 0.34] },
    { t: "num", key: "stems", name: "几串花", min: 0, max: 8, step: 1, at: 0, d: 0 },
    when("stems", 0, {
      t: "col",
      key: "bell",
      name: "花",
      at: "#c3aee4",
      roam: ["#c3aee4", "#fbf6f0", "#a893d8"],
    }),
    ...dyes(
      "leaf",
      [
        ["edge", "镶边"],
        ["light", "外层嫩叶"],
        ["main", "叶子"],
        ["deep", "里层"],
      ],
      ["#eef0c0", "#9cc98a", "#5a9f6f", "#2f775f"],
      [
        /* 蓝灰叶、金叶绿边、深绿白边、嫩绿 */
        ["#d5e2c6", "#a9cdbf", "#6fa19b", "#40767a"],
        ["#6aa765", "#e6e795", "#bfd069", "#86a753"],
        ["#fbf8e6", "#8dbf7e", "#4f9465", "#2f6d55"],
        ["#f4f3c8", "#c9e07e", "#8dbb5a", "#578f57"],
      ],
    ),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `hosta|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 139 + 31),
            far = detail === 2,
            ink = inkOf(v),
            n = Math.round(num(v, "leaves") * (far ? 0.75 : 1)),
            W = num(v, "wide"),
            H = num(v, "high"),
            turn = r() * 6.28,
            edge = dye(str(v, "edge")),
            shape: Blade = {
              outline: SHAPES.ovate,
              length: 1,
              half: 0.39 * num(v, "plump"),
              rise: -num(v, "droop"),
              curl: 0.12,
              cup: 0.18,
              rows: [8, 4, 0][detail],
              rim: num(v, "rim"),
              fold: 0.03,
            };
          for (let k = 0; k < n; k++) {
            /* 从里往外一圈圈：里面的小而立，外面的大而平，盖到草上 */
            const q = Math.sqrt((k + 0.4) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.3,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              size = 0.225 * num(v, "leaf") * (0.72 + 0.4 * q) * r.of(0.88, 1.12),
              at = new T.Vector3(
                out.x * W * q * 0.66,
                H * (1 - 0.55 * q ** 1.5) * r.of(0.88, 1.08),
                out.z * W * q * 0.66,
              ),
              up = 0.95 * (1 - q) + 0.12 + r.of(-0.12, 0.12),
              along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
              face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
              tone = toneOf(ink, 0.82 - 0.42 * q, r),
              /* 远处不画镶边，把它的浅色匀进叶子里，换级时才接得上 */
              wash = far ? num(v, "rim") * 0.8 : 0,
              luck = r();
            for (const c of [tone.root, tone.tip]) c.lerp(edge, c === tone.tip ? wash : wash * 0.4);
            if (!far)
              stalk(l.leafy, {
                path: [
                  new T.Vector3(out.x * 0.02, 0, out.z * 0.02),
                  new T.Vector3(at.x * 0.5, at.y * 0.66, at.z * 0.5),
                  at,
                ],
                radius: () => 0.006,
                low: ink.deep,
                high: ink.light,
                rows: detail ? 2 : 4,
                around: 3,
                luck,
              });
            blade(
              l.leafy,
              shape,
              num(v, "rim") > 0 ? { ...tone, rim: edge } : tone,
              facing(at, along, face, size),
              {
                hub: at,
                puff: new T.Vector3(out.x * q * 0.6, 1, out.z * q * 0.6).normalize(),
                own: 0.2,
                luck,
              },
            );
          }
          /* 花茎：从叶子中间直直抽上来，一串小铃铛垂在一边 */
          const stems = num(v, "stems"),
            bell = dye(str(v, "bell")),
            /* 白的那种只深一点点，不然发灰 */
            shade = blend(bell, dye("#7d6db4"), bell.g > 0.7 ? 0.1 : 0.3);
          for (let k = 0; k < stems; k++) {
            const r = dice(i * 139 + k * 23 + 500),
              a = turn + 0.8 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = H * r.of(1.75, 2.15),
              path = [
                out.clone().multiplyScalar(0.03),
                out
                  .clone()
                  .multiplyScalar(0.06)
                  .setY(y * 0.5),
                out
                  .clone()
                  .multiplyScalar(0.12 + 0.03 * k)
                  .setY(y),
              ],
              luck = r(),
              curve = stalk(l.leafy, {
                path,
                radius: () => 0.0066,
                low: ink.main,
                high: ink.light,
                rows: [6, 4, 2][detail],
                around: 3,
                luck,
              }),
              bells = far ? 4 : 8;
            for (let j = 0; j < bells; j++) {
              const t = 0.56 + (0.43 * j) / (bells - 1),
                p = curve.getPointAt(t),
                b = a + (j % 2 ? 0.9 : -0.9) + r.of(-0.4, 0.4),
                S = 0.034 * (1.15 - 0.55 * (j / bells)) * (far ? 1.35 : 1),
                hang = new T.Vector3(Math.cos(b), 0.1 - 0.75 * (1 - j / bells), Math.sin(b)).normalize();
              spun(l.leafy, {
                at: p,
                dir: hang,
                hub: p,
                luck,
                /* 细脖子、圆肚子，口沿翻开一点 */
                line: (detail
                  ? [
                      [0, 0],
                      [0.3, 0.6],
                      [0.5, 1.35],
                    ]
                  : [
                      [0, 0],
                      [0.2, 0.3],
                      [0.38, 0.72],
                      [0.36, 1.1],
                      [0.56, 1.42],
                    ]
                ).map(([f, h]): [number, number] => [f * S, h * S]),
                around: [5, 4, 4][detail],
                ink: (row) => blend(shade, bell, row * (detail ? 0.5 : 0.25)),
              });
            }
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) =>
    settle(site, { kinds: BEDS, span: 0.38, foot: 0.12, clear: 1, bare: 0.02, lush: -0.4, dark: 0.4 }),
};

export default hosta;
