import * as T from "three";
import { blend, dice, ink as dye, lump, smooth } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { stalk } from "./arrange";
import { hex } from "./bed";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, dyes, GREENS } from "./common";
import { drop, ear, upright } from "./plump";

/** 薰衣草：一丛细茎散开，每根顶着一截紫色花穗，根上是灰绿的窄叶 */
export const lavender: Asset = {
  id: "lavender",
  name: "薰衣草",
  group: "plant",
  place: "point",
  span: 0.34,
  looks: 8,
  plain: 65,
  styles: [{ name: "兔耳", values: { ears: 1, spike: 0.75, fat: 1.35, stems: 10 }, wild: 35 }],
  staging: { as: ["flower"], mood: ["garden", "farm", "village", "coast"], wide: 0.34, most: 6 },
  knobs: [
    { t: "num", key: "stems", name: "几根花穗", min: 5, max: 36, step: 1, at: 13, d: 0, roam: [9, 16] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.3,
      max: 0.9,
      step: 0.02,
      at: 0.52,
      u: "米",
      d: 2,
      roam: [0.36, 0.66],
    },
    {
      t: "num",
      key: "open",
      name: "张得多开",
      min: 0.1,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.2, 0.85],
    },
    {
      t: "num",
      key: "spike",
      name: "花穗多长",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.45],
    },
    {
      t: "num",
      key: "fat",
      name: "花穗多胖",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.45],
    },
    { t: "num", key: "leaves", name: "几片叶子", min: 6, max: 40, step: 1, at: 14, d: 0, roam: [10, 18] },
    { t: "num", key: "ears", name: "穗顶的长苞", min: 0, max: 2, step: 0.05, at: 0, u: "倍", d: 2 },
    ...dyes(
      "bloom",
      [
        ["purple", "花穗"],
        ["pale", "花尖"],
      ],
      ["#8f79cb", "#c9b6ee"],
      [
        /* 蓝紫、粉、白、深紫 */
        ["#7682cf", "#b7c4f0"],
        ["#dc8fb6", "#f6cadb"],
        ["#ece4f1", "#fffaff"],
        ["#76549f", "#b08fd4"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#4b8468", main: "#7fae7c", light: "#b4cf97" }, [
      GREENS.sage,
      { deep: "#5d857a", main: "#93b09b", light: "#c6d6bb" },
    ]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `lavender|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 109 + 13),
            ink = inkOf(v),
            H = num(v, "high"),
            open = num(v, "open"),
            n = Math.round(num(v, "stems") * (detail === 2 ? 0.75 : 1)),
            turn = r() * 6.28,
            purple = dye(str(v, "purple")),
            /* 穗根深一点；白的那种只深一点点，不然发灰 */
            root = blend(purple, dye("#5a4a8c"), 0.25 * (1 - smooth(0.3, 0.7, purple.g))),
            tip = dye(str(v, "pale"));
          for (let k = 0; k < n; k++) {
            const q = Math.sqrt((k + 0.2) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.5,
              c = Math.cos(a),
              s = Math.sin(a),
              y = H * (1 - 0.3 * q * q) * r.of(0.86, 1.06),
              d = H * open * q * 0.8 + 0.01,
              long = 0.15 * num(v, "spike") * r.of(0.85, 1.12),
              luck = r(),
              top = new T.Vector3(c * d, y - long * 0.8, s * d),
              dir = new T.Vector3(c * q * open * 0.9, 1, s * q * open * 0.9).normalize();
            stalk(l.leafy, {
              path: [
                new T.Vector3(c * 0.03 * q, 0, s * 0.03 * q),
                new T.Vector3(c * d * 0.42, y * 0.45, s * d * 0.42),
                top,
              ],
              radius: () => 0.0052,
              low: ink.deep,
              high: ink.main,
              rows: [4, 2, 1][detail],
              around: 3,
              luck,
            });
            const fat = 0.03 * num(v, "fat");
            ear(l.leafy, {
              curve: upright(top, dir, long),
              fat: drop(fat * 0.62),
              rings: Math.max(3, Math.round(long / 0.026)),
              around: 4,
              long: 0.022 + fat * 0.95,
              half: 0.46,
              flare: [0.6, 0.36],
              ink: (t, own) => ({
                root: blend(root, purple, 0.3 + 0.5 * t),
                tip: blend(purple, tip, 0.25 + 0.5 * t + 0.2 * own),
              }),
              core: hex(root),
              hub: top,
              detail,
              luck,
              seed: i * 31 + k,
            });
            /* 法国薰衣草：穗顶竖着两三片长苞，像兔子耳朵 */
            const ears = num(v, "ears");
            if (ears > 0.05)
              for (let j = 0; j < (detail === 2 ? 1 : 3); j++) {
                const b = a + j * 2.09,
                  out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
                  tilt = 0.42,
                  along = dir
                    .clone()
                    .multiplyScalar(Math.cos(tilt))
                    .addScaledVector(out, Math.sin(tilt))
                    .normalize();
                blade(
                  l.leafy,
                  {
                    outline: SHAPES.spindle,
                    length: 1,
                    half: detail === 2 ? 0.42 : 0.27,
                    rise: -0.12,
                    curl: 0.08,
                    cup: 0.3,
                    rows: [4, 2, 0][detail],
                  },
                  { root: blend(root, tip, 0.5), tip: blend(tip, dye("#fff6fb"), 0.2) },
                  facing(
                    top.clone().addScaledVector(dir, long * 0.84),
                    along,
                    out.clone().addScaledVector(dir, -0.4),
                    0.07 * ears,
                  ),
                  { hub: top, puff: out.clone().setY(0.8).normalize(), own: 0.35, luck, bloom: true },
                );
              }
          }
          const leaves = Math.round(num(v, "leaves") * (detail === 2 ? 0.5 : 1));
          for (let k = 0; k < leaves; k++) {
            const a = turn + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              lean = 0.2 + 0.85 * Math.sqrt((k + 0.5) / leaves) * (0.5 + open),
              along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
              face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean));
            blade(
              l.leafy,
              {
                outline: SHAPES.strap,
                length: 1,
                half: detail === 2 ? 0.11 : 0.085,
                rise: -0.16,
                curl: 0.03,
                cup: 0.4,
                rows: [5, 3, 0][detail],
              },
              toneOf(ink, 0.35 + 0.4 * r(), r),
              facing(new T.Vector3(out.x * 0.02, 0, out.z * 0.02), along, face, H * 0.56 * r.of(0.75, 1.1)),
              { hub: out, puff: new T.Vector3(0, 1, 0), own: 0.2, soft: true, luck: r() },
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.34, foot: 0.06, clear: 0, lush: -0.3, dark: 0.3 }),
};

export default lavender;
