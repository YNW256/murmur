import * as T from "three";
import { blend, dice, ink as dye, lump } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Asset } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { tufts } from "./bed";
import { dyes, FOOT, inkKnobs, inkOf, kinds, settle, STEM } from "./common";

const NEEDLE: LeafInk = { deep: "#3f7466", main: "#6f9c80", light: "#b3ccab" };
/** 迷迭香：一丛往上翘的枝条，从头到脚长着灰绿的圆头小叶，叶间开着小蓝花 */
export const rosemary: Asset = {
  id: "rosemary",
  name: "迷迭香",
  group: "shrub",
  place: "point",
  span: 0.4,
  looks: 6,
  plain: 3,
  styles: [
    { name: "趴着长", values: { lean: 1.15, high: 0.36, stems: 13 }, wild: 1 },
    { name: "开满花", values: { blooms: 1 }, wild: 2 },
  ],
  staging: {
    as: ["near", "far", "flower"],
    mood: ["garden", "coast", "farm", "village"],
    wide: 0.38,
    most: 4,
  },
  habit: {
    give: 3,
    hz: 1.8,
    hush: 0.14,
    rustle: 0.7,
    soft: true,
    bloom: true,
    wood: { flex: 0.1, hz: 3.8, hush: 0.24, take: 0.4, shape: 1.1 },
    litter: [{ kind: "thin", many: 3, size: 0.03, inks: (v) => [str(v, "main")] }],
  },
  knobs: [
    slider("stems", "几根枝", 4, 30, 11, { step: 1, d: 0, roam: [9, 13] }),
    slider("high", "多高", 0.26, 0.9, 0.52, { step: 0.02, u: "米", roam: [0.4, 0.66] }),
    slider("lean", "张得多开", 0.1, 1.3, 0.5, { roam: [0.32, 0.72] }),
    slider("needles", "叶子多密", 0.5, 1.6, 1, { u: "倍", roam: [0.86, 1.14] }),
    slider("needle", "叶子多长", 0.6, 1.7, 1, { u: "倍", roam: [0.84, 1.25] }),
    slider("blooms", "开多少花", 0, 1, 0.4, { roam: [0.1, 0.7] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "花瓣尖"],
      ],
      ["#7f92dc", "#c6d2f6"],
      [
        ["#a58cd6", "#dccdf2"],
        ["#e8a9c4", "#f9dbe6"],
      ],
      2,
    ),
    ...inkKnobs(NEEDLE, [
      NEEDLE,
      { deep: "#4d7d5e", main: "#84a971", light: "#c4d79a" },
      { deep: "#5a8078", main: "#8fae9f", light: "#cadacb" },
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `rosemary|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 277 + 113),
          ink = inkOf(v),
          far = detail === 2,
          turn = r() * 6.28,
          n = Math.round(num(v, "stems") * (far ? 0.8 : 1)),
          H = num(v, "high"),
          open = num(v, "lean"),
          [one, two] = [dye(str(v, "one")), dye(str(v, "two"))];
        for (let k = 0; k < n; k++) {
          const r = dice(i * 277 + k * 31 + 500),
            q = Math.sqrt((k + 0.2) / n),
            a = turn + k * 2.39996 + r.of(-0.25, 0.25),
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
            long = H * (1.04 - 0.3 * q) * r.of(0.84, 1.08),
            tilt = open * q * 1.15 + r.of(-0.05, 0.05),
            /* 往外倒，梢头又往上翘 */
            top = out
              .clone()
              .multiplyScalar(Math.sin(tilt) * long * 0.94 + 0.05 * q)
              .setY(Math.cos(tilt) * long),
            luck = r(),
            curve = stalk(l.leafy, {
              path: [
                out.clone().multiplyScalar(0.05 * q),
                top
                  .clone()
                  .multiplyScalar(0.55)
                  .addScaledVector(out, long * 0.06 * open)
                  .setY(top.y * 0.46),
                top,
              ],
              radius: () => 0.008,
              low: STEM.light,
              high: ink.main,
              rows: [4, 3, 1][detail],
              around: 3,
              sway: 0.8,
              luck,
            }),
            tiers = Math.max(3, Math.round((long / 0.054) * num(v, "needles") * [1, 0.8, 0.5][detail])),
            each = 3;
          for (let j = 0; j < tiers; j++) {
            const t = 0.05 + 0.95 * ((j + 0.4) / tiers),
              last = j === tiers - 1,
              p = curve.getPointAt(Math.min(1, t)),
              go = curve.getTangentAt(Math.min(1, t)),
              u = new T.Vector3().crossVectors(go, new T.Vector3(0.31, 0.1, 0.94)).normalize(),
              w = new T.Vector3().crossVectors(go, u),
              /* 越到梢头叶子越短、越往上抱 */
              size = 0.09 * num(v, "needle") * (1.12 - 0.4 * t) * [1, 1.1, 1.5][detail],
              up = last ? 1.15 : 0.55 + 0.4 * t ** 2;
            for (let h = 0; h < each; h++) {
              const b = j * 1.05 + (h / each) * 6.283 + r.of(-0.2, 0.2),
                d = u.clone().multiplyScalar(Math.cos(b)).addScaledVector(w, Math.sin(b)),
                along = d.clone().multiplyScalar(Math.cos(up)).addScaledVector(go, Math.sin(up)).normalize();
              blade(
                l.leafy,
                {
                  outline: SHAPES.paddle,
                  length: 1,
                  half: [0.23, 0.25, 0.3][detail],
                  rise: -0.12,
                  curl: 0.06,
                  rows: detail ? 0 : 3,
                  crowd: 2.4,
                  fold: 0.03,
                },
                toneOf(ink, 0.2 + 0.62 * t + 0.12 * d.y + r.of(-0.08, 0.08), r),
                facing(p, along, go.clone().addScaledVector(d, -0.2), size * r.of(0.88, 1.12)),
                {
                  hub: p,
                  puff: d
                    .clone()
                    .multiplyScalar(0.5)
                    .add(new T.Vector3(0, 1, 0))
                    .normalize(),
                  own: 0.15,
                  sway: 0.8,
                  luck,
                },
              );
            }
            /* 小蓝花：长在叶腋里，四片圆瓣 */
            if (far || t < 0.35 || r() > num(v, "blooms") * 1.1) continue;
            const c = j * 2.1 + r.of(-0.6, 0.6),
              d = u.clone().multiplyScalar(Math.cos(c)).addScaledVector(w, Math.sin(c)),
              at = p.clone().addScaledVector(d, size * 0.5),
              face = d
                .clone()
                .add(new T.Vector3(0, 0.6, 0))
                .normalize(),
              x = new T.Vector3().crossVectors(face, go).normalize(),
              y = new T.Vector3().crossVectors(x, face);
            for (let h = 0; h < 4; h++) {
              const e = 0.785 + h * 1.5708;
              blade(
                l.leafy,
                {
                  outline: SHAPES.round,
                  length: 1,
                  half: 0.52,
                  rise: 0.12,
                  curl: 0.06,
                  rows: detail ? 0 : 3,
                  crowd: 2.4,
                },
                { root: blend(one, dye("#5a5aa0"), 0.16), tip: blend(one, two, 0.75) },
                facing(
                  at,
                  x.clone().multiplyScalar(Math.cos(e)).addScaledVector(y, Math.sin(e)),
                  face,
                  0.034 * r.of(0.9, 1.15),
                ),
                { hub: p, puff: face, own: 0.15, sway: 0.8, luck, bloom: true },
              );
            }
          }
        }
        tufts(l.leafy, { n: 6, wide: 0.17, size: 0.085, ink: FOOT, detail, turn, seed: i + 83, rows: 3 });
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.4,
      foot: 0.13 + 0.06 * num(v, "lean"),
      bare: 0.06,
      lush: -0.45,
      stem: { r: 0.06, top: num(v, "high") * 0.6 },
    }),
};

export default rosemary;
