import * as T from "three";
import { blend, dice, ink as dye, smooth } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora, stand, sway, tufts, UP } from "./bed";
import { blade, facing, SHAPES } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { egg, spun } from "./petals";

/** 毛地黄：一座座高塔，长筒花一层层往下垂，都朝着外面，喉咙里一片深色的点；顶上越来越小，收成一串绿苞 */
export const foxglove = flora({
  id: "foxglove",
  name: "毛地黄",
  span: 0.34,
  staging: { as: ["flower"], mood: ["garden", "wild", "ruin", "valley"], wide: 0.3, most: 5 },
  habit: sway(0.36, 0.2, 0.45, { keys: ["one", "two"], size: 0.045 }),
  knobs: [
    slider("stems", "几座花塔", 1, 7, 3, { step: 1, d: 0, roam: [1, 4] }),
    slider("bells", "一座几朵", 6, 30, 12, { step: 1, d: 0, roam: [9, 15] }),
    slider("high", "多高", 0.4, 1.3, 0.82, { step: 0.02, u: "米", roam: [0.56, 1.08] }),
    slider("wide", "一丛多宽", 0.04, 0.34, 0.15, { step: 0.01, u: "米", roam: [0.1, 0.2] }),
    slider("bell", "花筒多大", 0.6, 1.7, 1, { u: "倍", roam: [0.86, 1.22] }),
    slider("lean", "往一边开", 0, 1, 0.2, { roam: [0, 0.5] }),
    slider("leaf", "叶子多大", 0.5, 1.6, 1, { u: "倍", roam: [0.8, 1.25] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "口沿"],
        ["spot", "喉咙里的点"],
      ],
      ["#d68ac0", "#f5cfe4", "#93487f"],
      [
        /* 奶白、杏粉、淡紫、玫粉 */
        ["#f1e8d2", "#fffaf0", "#b08a63"],
        ["#f0ab91", "#fbdcc8", "#b0605c"],
        ["#b494dc", "#e4d6f5", "#6c4f96"],
        ["#e07f9f", "#f9c6d3", "#97405f"],
      ],
    ),
    ...inkKnobs({ deep: "#3a7d5a", main: "#6aa65f", light: "#aed27c" }, [GREENS.sage]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 173 + 17),
      ink = inkOf(v),
      turn = r() * 6.28,
      W = num(v, "wide"),
      far = detail === 2,
      [one, two, spot] = ["one", "two", "spot"].map((k) => dye(str(v, k))),
      deep = blend(one, spot, 0.24),
      face = Math.PI / 2 + r.of(-0.8, 0.8);
    for (const s of stand(l.leafy, {
      n: num(v, "stems"),
      wide: W,
      high: num(v, "high"),
      slope: 0.3,
      uneven: 0.24,
      splay: 0.16,
      fat: 0.0095,
      ink,
      detail,
      turn,
      seed: i + 13,
      rows: 7,
    })) {
      /* 旁边几枝矮，也开得少；挤到四枝以上就再少一点，反正互相挡着 */
      const all = Math.round(num(v, "bells") * (s.k ? (num(v, "stems") > 3 ? 0.68 : 0.86) : 1)),
        bells = Math.max(4, Math.round(all * (far ? 0.5 : 1)));
      for (let j = 0; j < bells; j++) {
        const t = j / bells,
          /* 最后一颗花苞顶在梢头，不露一截光杆 */ last = j === bells - 1,
          at = s.curve.getPointAt(last ? 1 : Math.min(1, 0.34 + 0.64 * (1 - (1 - t) ** 1.35))),
          /* 多少往一边开：绕着茎的角度往那一边收 */
          a = s.a + j * 2.39996,
          lean = num(v, "lean"),
          side = Math.atan2(
            Math.sin(a) * (1 - lean * 0.5) + Math.sin(face) * lean,
            Math.cos(a) * (1 - lean * 0.5) + Math.cos(face) * lean,
          ),
          out = flat(side),
          open = 1 - smooth(0.62, 0.98, t),
          S = 0.039 * num(v, "bell") * (0.56 + 0.6 * open) * (far ? 1.5 : 1),
          dir = last
            ? s.dir.clone()
            : out
                .clone()
                .setY(-0.62 * open + 0.35 * (1 - open))
                .normalize(),
          root = last ? at.clone().addScaledVector(dir, -S * 0.3) : at.clone().addScaledVector(out, S * 0.15);
        if (last || open < 0.25) {
          spun(l.leafy, {
            at: root,
            dir,
            hub: at,
            luck: s.luck,
            line: egg(S * 1.7, S * 0.6, far ? 2 : 3, 0.5),
            around: far ? 3 : 5,
            ink: (row) => blend(dye(ink.light), one, row > 1 ? 0.16 : 0.02),
          });
          continue;
        }
        /* 长筒：根上细，肚子慢慢鼓起来，口沿往外翻一点，下唇长 */
        spun(l.leafy, {
          at: root,
          dir,
          hub: at,
          luck: s.luck,
          sway: 1.05,
          line: far
            ? [
                [0, 0],
                [S * 0.82, S * 1.95],
              ]
            : [
                [0, 0],
                [S * 0.56, S * 0.22],
                [S * 0.76, S * 1.45],
                [S * 1.04, S * 1.95],
              ],
          /* 口沿五个圆唇：点数是五的倍数，一凸一凹才对得上 */
          around: open < 0.55 && !detail ? 5 : [10, 5, 4][detail],
          frill: (row, b) =>
            row === 3 && !detail && open >= 0.55
              ? [1 + 0.1 * Math.cos(b * 5), S * 0.12 * Math.cos(b * 5)]
              : [1, 0],
          ink: (row) => {
            const k = far ? row : row / 3;
            return blend(blend(deep, one, smooth(0, 0.6, k)), two, smooth(0.62, 1, k) * 0.8);
          },
          own: 0.25,
        });
        /* 口里垫一片深色，看进去是喉咙，不是空的 */
        if (!detail) {
          const throat = root.clone().addScaledVector(dir, S * 1.45);
          for (const b of [0, 1])
            blade(
              l.leafy,
              { outline: SHAPES.round, length: 1, half: 0.62, rise: 0, curl: 0, rows: 0 },
              { root: blend(two, spot, 0.5), tip: spot },
              facing(
                throat.clone().addScaledVector(b ? new T.Vector3(-out.z, 0, out.x) : UP, -S * 0.62),
                b ? new T.Vector3(-out.z, 0, out.x) : UP.clone().addScaledVector(dir, -dir.y),
                dir,
                S * 1.24,
              ),
              { hub: at, puff: dir.clone().add(UP).normalize(), own: 0.3, luck: s.luck, sway: 1.05 },
            );
        }
      }
    }
    tufts(l.leafy, {
      n: 6,
      wide: W * 0.9 + 0.02,
      size: 0.24 * num(v, "leaf"),
      half: 0.3,
      outline: SHAPES.paddle,
      leaves: 5,
      ink,
      detail,
      turn,
      seed: i + 9,
      open: 0.52,
      lit: [0.35, 0.8],
      rows: 6,
    });
  },
});

export default foxglove;
