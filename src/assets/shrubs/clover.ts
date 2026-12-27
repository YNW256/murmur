import * as T from "three";
import { dice, ink as dye, lump } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { stalk } from "./arrange";
import { SHAPES, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS, dyes } from "./common";

import { pom } from "./cluster";
/** 三叶草：一根根细茎顶着三瓣圆叶，高高低低铺一小片 */
export const clover: Asset = {
  id: "clover",
  name: "三叶草",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  plain: 55,
  styles: [{ name: "开花", values: { blooms: 5, stems: 10 }, wild: 45 }],
  staging: { as: ["far"], mood: ["garden", "valley", "wild", "village"], wide: 0.3, most: 5 },
  knobs: [
    { t: "num", key: "stems", name: "几棵", min: 3, max: 30, step: 1, at: 12, d: 0, roam: [7, 17] },
    {
      t: "num",
      key: "wide",
      name: "铺多宽",
      min: 0.08,
      max: 0.5,
      step: 0.02,
      at: 0.24,
      u: "米",
      d: 2,
      roam: [0.15, 0.32],
    },
    {
      t: "num",
      key: "high",
      name: "最高的多高",
      min: 0.16,
      max: 0.6,
      step: 0.02,
      at: 0.34,
      u: "米",
      d: 2,
      roam: [0.22, 0.46],
    },
    {
      t: "num",
      key: "uneven",
      name: "高矮差多少",
      min: 0,
      max: 0.8,
      step: 0.05,
      at: 0.42,
      d: 2,
      roam: [0.15, 0.7],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.76, 1.44],
    },
    {
      t: "num",
      key: "notch",
      name: "叶尖凹口",
      min: 0,
      max: 0.35,
      step: 0.01,
      at: 0.22,
      d: 2,
      roam: [0.1, 0.32],
    },
    {
      t: "num",
      key: "lucky",
      name: "四瓣的有几成",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.1,
      d: 2,
      roam: [0, 0.5],
    },
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 12, step: 1, at: 0, d: 0 },
    ...dyes(
      "bloom",
      [
        ["one", "花", "blooms"],
        ["two", "花瓣根部", "blooms"],
      ],
      ["#fffaf0", "#e0dcae"],
      [["#f3b6cc", "#cf7ea2"]],
    ),
    ...inkKnobs({ deep: "#38805a", main: "#66ab5a", light: "#abd972" }, [
      GREENS.cool,
      GREENS.fresh,
      { deep: "#6a4a72", main: "#946a94", light: "#c79ac0" },
      GREENS.dark,
    ]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `clover|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 67 + 31),
            ink = inkOf(v),
            n = num(v, "stems"),
            W = num(v, "wide"),
            H = num(v, "high"),
            turn = r() * 6.28,
            shape: Blade = {
              outline: SHAPES.round,
              length: 1,
              half: 0.56,
              rise: -0.1,
              curl: 0.1,
              cup: 0.1,
              rows: [9, 5, 0][detail],
              notch: num(v, "notch"),
              fold: 0.05,
            };
          for (let k = 0; k < n; k++) {
            const q = Math.sqrt((k + 0.2) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.6,
              d = W * q,
              /* 中间的高，外面的矮；第一棵最高 */
              y = H * (1 - num(v, "uneven") * (k ? 0.25 + 0.75 * q * r.of(0.6, 1.25) : 0)),
              c = Math.cos(a),
              s = Math.sin(a),
              luck = r(),
              top = new T.Vector3(c * d, y, s * d);
            stalk(l.leafy, {
              path: [
                new T.Vector3(c * d * 0.45, 0, s * d * 0.45),
                new T.Vector3(c * d * 0.62, y * 0.55, s * d * 0.62),
                top,
              ],
              radius: (t) => 0.0075 - 0.0025 * t,
              low: ink.deep,
              high: ink.main,
              rows: [5, 3, 1][detail],
              around: detail === 0 ? 5 : 3,
              luck,
            });
            whorl(
              l.leafy,
              {
                at: top,
                dir: new T.Vector3(
                  c * (0.25 + q * 0.7) + r.of(-0.2, 0.2),
                  1,
                  s * (0.25 + q * 0.7) + r.of(-0.2, 0.2),
                ).normalize(),
                lit: 0.42 + 0.46 * (y / H) + r.of(-0.06, 0.06),
                size: 0.09 * num(v, "leaf") * r.of(0.85, 1.12) * (0.82 + 0.3 * (y / H)),
                seed: i * 29 + k,
              },
              {
                shape,
                leaves: r() < num(v, "lucky") ? 4 : 3,
                open: 0.9,
                ink,
                puff: new T.Vector3(c * 0.3, 1, s * 0.3).normalize(),
                own: 0.4,
                contrast: 0.8,
                luck,
              },
            );
          }
          const blooms = num(v, "blooms");
          for (let k = 0; k < blooms; k++) {
            const r = dice(i * 67 + k * 13 + 400),
              q = Math.sqrt((k + 0.4) / blooms) * 0.9,
              a = turn + 0.9 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = H * r.of(0.92, 1.2) * (1 - 0.3 * q),
              top = out
                .clone()
                .multiplyScalar(W * q)
                .setY(y),
              luck = r();
            stalk(l.leafy, {
              path: [
                out.clone().multiplyScalar(W * q * 0.5),
                out
                  .clone()
                  .multiplyScalar(W * q * 0.66)
                  .setY(y * 0.5),
                top,
              ],
              radius: () => 0.0052,
              low: ink.main,
              high: ink.light,
              rows: [4, 2, 1][detail],
              around: 3,
              luck,
            });
            pom(l.leafy, {
              at: top.clone().add(new T.Vector3(0, 0.018, 0)),
              dir: new T.Vector3(out.x * 0.3 * q, 1, out.z * 0.3 * q).normalize(),
              size: 0.036 * r.of(0.88, 1.12),
              low: dye(str(v, "two")),
              high: dye(str(v, "one")),
              detail,
              luck,
              seed: i * 7 + k,
            });
          }
          if (detail < 2)
            for (let k = 0; k < 4; k++) {
              const a = turn + k * 1.7;
              whorl(
                l.leafy,
                {
                  at: new T.Vector3(Math.cos(a) * W * 0.5, 0.01, Math.sin(a) * W * 0.5),
                  dir: new T.Vector3(0, 1, 0),
                  lit: 0.2,
                  size: 0.14,
                  seed: i * 3 + k,
                },
                {
                  shape: {
                    outline: SHAPES.paddle,
                    length: 1,
                    half: 0.23,
                    rise: 0,
                    curl: 0.06,
                    rows: detail ? 3 : 5,
                  },
                  leaves: 5,
                  open: 0.42,
                  ink,
                  puff: new T.Vector3(0, 1, 0),
                  soft: true,
                },
              );
            }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.05, clear: 0, lush: -0.25, dark: 0.25 }),
};

export default clover;
