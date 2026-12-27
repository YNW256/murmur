import * as T from "three";
import { blend, dice, ink as dye, lump } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, eyeball, facing, SHAPES, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS, dyes } from "./common";

const UP = new T.Vector3(0, 1, 0);
import { egg, spun } from "./petals";
/** 小雏菊：一丛矮矮的白花，瓣细细一圈，黄心鼓鼓的，底下是勺子一样的小叶 */
export const daisy: Asset = {
  id: "daisy",
  name: "小雏菊",
  group: "plant",
  place: "point",
  span: 0.3,
  looks: 8,
  plain: 60,
  styles: [
    { name: "大朵", values: { bloom: 1.5, stems: 6, petals: 13 }, wild: 20 },
    { name: "重瓣", values: { layers: 2, stems: 8, bloom: 1.15 }, wild: 20 },
  ],
  staging: { as: ["flower"], mood: ["garden", "village", "valley", "farm", "wild"], wide: 0.28, most: 6 },
  knobs: [
    { t: "num", key: "stems", name: "几朵花", min: 3, max: 30, step: 1, at: 14, d: 0, roam: [6, 17] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.2,
      max: 0.6,
      step: 0.02,
      at: 0.34,
      u: "米",
      d: 2,
      roam: [0.22, 0.48],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.08,
      max: 0.4,
      step: 0.01,
      at: 0.2,
      u: "米",
      d: 2,
      roam: [0.13, 0.27],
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
      roam: [0.78, 1.5],
    },
    { t: "num", key: "petals", name: "几片花瓣", min: 6, max: 18, step: 1, at: 11, d: 0, roam: [8, 13] },
    {
      t: "num",
      key: "cup",
      name: "花瓣往上兜",
      min: -0.3,
      max: 0.8,
      step: 0.05,
      at: 0.12,
      d: 2,
      roam: [-0.15, 0.55],
    },
    { t: "num", key: "leaves", name: "底下几簇叶子", min: 0, max: 14, step: 1, at: 7, d: 0, roam: [4, 9] },
    { t: "num", key: "layers", name: "花瓣几层", min: 1, max: 3, step: 1, at: 1, d: 0 },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 10, step: 1, at: 0, d: 0, roam: [0, 6] },
    ...dyes(
      "bloom",
      [
        ["white", "花瓣"],
        ["blush", "花瓣根部"],
        ["eye", "花心"],
      ],
      ["#fffaf0", "#f3dfe0", "#f4c445"],
      [
        /* 粉、藕紫、奶黄、淡蓝 */
        ["#f9ccd9", "#e492b0", "#f7d160"],
        ["#d3c6f1", "#9d8ad2", "#f6cf5a"],
        ["#fce594", "#f0bc52", "#d9934a"],
        ["#bcd2f4", "#86a5e2", "#f8dc78"],
      ],
      3,
    ),
    ...inkKnobs({ deep: "#3a825a", main: "#69ab5a", light: "#afd671" }, [GREENS.sage, GREENS.cool]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `daisy|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 137 + 23),
            far = detail === 2,
            ink = inkOf(v),
            n = num(v, "stems"),
            W = num(v, "wide"),
            turn = r() * 6.28,
            white = dye(str(v, "white")),
            blush = dye(str(v, "blush")),
            eye = dye(str(v, "eye")),
            petals = far ? 6 : num(v, "petals"),
            petal: Blade = {
              outline: SHAPES.paddle,
              length: 1,
              half: Math.min(0.42, (far ? 2.5 : 2.1) / petals),
              rise: 0,
              curl: 0.08,
              /* 开得多的，一瓣少切一刀 */
              rows: [n * petals * num(v, "layers") > 156 ? 3 : 4, 3, 0][detail],
              fold: 0.015,
            };
          for (let k = 0; k < n; k++) {
            const q = Math.sqrt((k + 0.3) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.6,
              c = Math.cos(a),
              s = Math.sin(a),
              d = W * q,
              y = num(v, "high") * (1 - 0.34 * q) * r.of(0.8, 1.08),
              size = 0.05 * num(v, "bloom") * r.of(0.82, 1.12),
              /* 外圈的脸朝外，平着看也看得见花心 */
              dir = new T.Vector3(
                c * q * 0.95 + r.of(-0.15, 0.15),
                1,
                s * q * 0.95 + r.of(-0.15, 0.15),
              ).normalize(),
              spin = new T.Quaternion().setFromUnitVectors(UP, dir),
              top = new T.Vector3(c * d, y, s * d),
              luck = r(),
              puff = dir.clone().add(UP).normalize(),
              tone = r.of(0.95, 1.03);
            stalk(l.leafy, {
              path: [
                new T.Vector3(c * d * 0.4, 0, s * d * 0.4),
                new T.Vector3(c * d * 0.7, y * 0.55, s * d * 0.7),
                top,
              ],
              radius: () => 0.0042,
              low: ink.deep,
              high: ink.main,
              rows: [4, 3, 1][detail],
              around: 3,
              luck,
            });
            const layers = far ? 1 : num(v, "layers");
            for (let j = 0; j < petals * layers; j++) {
              /* 重瓣：里面几圈立得高一点、短一点 */
              const ring = Math.floor(j / petals),
                b = ((j + ring * 0.5 + (r() - 0.5) * 0.35) / petals) * 6.283,
                up = num(v, "cup") + ring * 0.42 + (r() - 0.5) * 0.2,
                out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
                along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)).applyQuaternion(spin),
                face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)).applyQuaternion(spin);
              blade(
                l.leafy,
                petal,
                {
                  root: blend(blush, eye, 0.12).multiplyScalar(tone),
                  tip: white.clone().multiplyScalar(tone),
                },
                facing(top, along, face, size * r.of(0.93, 1.07) * (1 - 0.17 * ring)),
                { hub: top, puff, own: 0.28, luck, bloom: true },
              );
            }
            eyeball(l.leafy, {
              at: top,
              dir,
              size: size * 0.34,
              high: 0.62,
              colour: eye,
              round: [8, 6, 4][detail],
              hub: top,
              luck,
            });
          }
          /* 没开的花苞：绿托里露一点花色 */
          for (let k = 0; k < num(v, "buds"); k++) {
            const r = dice(i * 137 + k * 17 + 700),
              a = turn + 2 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              d = W * r.of(0.5, 1.15),
              y = num(v, "high") * r.of(0.5, 0.82),
              S = 0.03 * num(v, "bloom") ** 0.6,
              dir = new T.Vector3(out.x * 0.4, 1, out.z * 0.4).normalize(),
              top = out.clone().multiplyScalar(d).setY(y),
              luck = r();
            stalk(l.leafy, {
              path: [
                out.clone().multiplyScalar(d * 0.4),
                out
                  .clone()
                  .multiplyScalar(d * 0.7)
                  .setY(y * 0.55),
                top,
              ],
              radius: () => 0.0042,
              low: ink.deep,
              high: ink.main,
              rows: [3, 2, 1][detail],
              around: 3,
              luck,
            });
            spun(l.leafy, {
              at: top,
              dir,
              hub: top,
              luck,
              line: egg(S * 1.3, S * 0.5, far ? 2 : 4, 0.45),
              around: far ? 4 : 6,
              ink: (row) => (row < (far ? 1 : 3) ? dye(ink.main) : blend(white, blush, 0.3)),
            });
          }
          const tufts = Math.round(num(v, "leaves") * (far ? 0.6 : 1));
          for (let k = 0; k < tufts; k++) {
            const a = turn + k * 2.39996,
              d = W * 0.85 * Math.sqrt((k + 0.3) / Math.max(1, tufts));
            whorl(
              l.leafy,
              {
                at: new T.Vector3(Math.cos(a) * d, 0.01, Math.sin(a) * d),
                dir: UP,
                lit: r.of(0.3, 0.7),
                size: 0.15 * r.of(0.85, 1.15),
                seed: i * 5 + k,
              },
              {
                shape: {
                  outline: SHAPES.paddle,
                  length: 1,
                  half: 0.25,
                  rise: -0.1,
                  curl: 0.1,
                  cup: 0.24,
                  rows: [5, 3, 0][detail],
                },
                leaves: far ? 4 : 6,
                open: 0.45,
                ink,
                puff: UP,
                soft: true,
              },
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.3, foot: 0.06, clear: 0, lush: -0.35, dark: 0.25 }),
};

export default daisy;
