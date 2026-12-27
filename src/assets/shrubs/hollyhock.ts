import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora, stand, sway, tufts } from "./bed";
import { blade, eyeball, facing, SHAPES, toneOf } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { egg, petals, spun } from "./petals";

/** 一朵蜀葵：五片宽瓣搭成一只浅碟，边上皱皱的，碟心一圈深色，立着一根黄蕊柱 */
const saucer = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    petal: T.Color;
    heart: T.Color;
    double: boolean;
    detail: Detail;
    hub: T.Vector3;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    both = { at: o.at, dir: o.dir, hub: o.hub, luck: o.luck, lift: 0.6 } as const,
    light = blend(o.petal, dye("#fff4ec"), 0.36);
  for (const inner of o.double && !far ? [0, 1] : [0])
    petals(into, {
      ...both,
      turn: o.seed * 1.3 + inner * 0.6,
      count: inner ? 7 : 5,
      side: (t) => [
        S * (0.06 + 0.94 * t) * (inner ? 0.62 : 1),
        S * (0.02 + (inner ? 0.42 : 0.26) * t ** 1.6),
      ],
      wide: (t) => S * (inner ? 0.4 : 0.66) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.68 * t)) ** 0.75,
      wrap: 0.35,
      cup: 0.05,
      wave: S * 0.04,
      ink: (t) => blend(blend(o.heart, o.petal, smooth(0.12, 0.42, t)), light, smooth(0.5, 1, t) * 0.8),
      rows: far ? 1 : o.detail ? 2 : 4,
      cols: 2,
      own: 0.4,
      seed: o.seed + inner,
    });
  if (far) return;
  eyeball(into, {
    ...both,
    at: o.at.clone().addScaledVector(o.dir, S * 0.04),
    size: S * 0.13,
    high: 2.4,
    colour: dye("#f6dc84"),
    round: 5,
  });
};

/** 蜀葵：比人还高的直杆，碟子大的花从上到下贴着杆开，顶上一串圆苞，脚下几片大圆叶 */
export const hollyhock = flora({
  id: "hollyhock",
  name: "蜀葵",
  span: 0.38,
  plain: 88,
  styles: [{ name: "重瓣", values: { double: true }, wild: 12 }],
  staging: { as: ["flower", "far"], mood: ["village", "farm", "garden", "east"], wide: 0.34, most: 4 },
  habit: sway(0.26, 0.15, 0.4, { keys: ["petal", "petal"], size: 0.065 }),
  foot: 0.12,
  stem: (v) => ({ r: 0.04, top: num(v, "high") * 0.6 }),
  knobs: [
    slider("stems", "几棵", 1, 6, 3, { step: 1, d: 0, roam: [1, 4] }),
    slider("blooms", "一棵几朵花", 2, 14, 8, { step: 1, d: 0, roam: [4, 8] }),
    slider("high", "多高", 0.6, 1.8, 1.16, { u: "米", roam: [0.8, 1.45] }),
    slider("wide", "一丛多宽", 0.04, 0.36, 0.16, { step: 0.01, u: "米", roam: [0.12, 0.22] }),
    slider("bloom", "花多大", 0.6, 1.7, 1, { u: "倍", roam: [0.84, 1.2] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.8, 1.2] }),
    { t: "tog", key: "double", name: "重瓣", at: false },
    ...dyes(
      "bloom",
      [
        ["petal", "花"],
        ["heart", "花心"],
      ],
      ["#ef9bb4", "#a6416a"],
      [
        /* 奶白、酒红、淡黄、杏橙、藕紫 */
        ["#fbf1e2", "#c9d08a"],
        ["#b9506c", "#6b2b45"],
        ["#f8e29a", "#b9793f"],
        ["#f4ae86", "#b2564f"],
        ["#c3a0d8", "#6f4a8a"],
      ],
    ),
    ...inkKnobs({ deep: "#3c8058", main: "#6faa5b", light: "#b2d477" }, [GREENS.cool]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 179 + 29),
      ink = inkOf(v),
      turn = r() * 6.28,
      far = detail === 2,
      W = num(v, "wide"),
      petal = dye(str(v, "petal")),
      heart = dye(str(v, "heart"));
    for (const s of stand(l.leafy, {
      n: num(v, "stems"),
      wide: W,
      high: num(v, "high"),
      slope: 0.36,
      uneven: 0.24,
      splay: 0.1,
      fat: 0.012,
      ink,
      detail,
      turn,
      seed: i + 17,
      rows: 7,
    })) {
      const n = Math.max(2, Math.round(num(v, "blooms") * (s.k ? 0.85 : 1))),
        tint = blend(petal, dye("#fff4ec"), s.k % 2 ? 0.18 : 0);
      for (let j = 0; j < n; j++) {
        const t = j / Math.max(1, n - 1),
          at = s.curve.getPointAt(0.34 + 0.5 * t),
          out = flat(s.a + j * 2.39996 + s.r.of(-0.3, 0.3)),
          size = 0.075 * num(v, "bloom") * (1.1 - 0.42 * t) * (far ? 1.1 : 1);
        saucer(l.leafy, {
          at: at.clone().addScaledVector(out, 0.022),
          dir: out
            .clone()
            .setY(0.24 + 0.3 * t)
            .normalize(),
          size,
          petal: tint,
          heart,
          double: v.double === true,
          detail,
          hub: at,
          luck: s.luck,
          seed: i * 29 + s.k * 11 + j,
        });
      }
      /* 梢头的圆苞 */
      const buds = far ? 3 : 7;
      for (let j = 0; j < buds; j++) {
        const t = j / (buds - 1),
          at = s.curve.getPointAt(0.87 + 0.13 * t),
          out = flat(s.a + 0.7 + j * 2.39996),
          S = 0.026 * (1.1 - 0.5 * t) * (far ? 1.4 : 1),
          dir = out
            .clone()
            .setY(0.5 + 2 * t)
            .normalize();
        spun(l.leafy, {
          at: at.clone().addScaledVector(out, S * 0.3),
          dir,
          hub: at,
          luck: s.luck,
          line: egg(S * 1.7, S * 0.8, far ? 2 : 4, 0.5),
          around: far ? 4 : 6,
          ink: (row, _a, up) =>
            row > 2 && t < 0.6
              ? blend(tint, dye("#fff4ec"), 0.1)
              : blend(dye(ink.main), dye(ink.light), 0.35 + 0.5 * Math.max(0, up)),
        });
      }
      /* 杆上的圆掌叶：下面的大，柄长 */
      const leaves = far ? 4 : 7;
      for (let j = 0; j < leaves; j++) {
        const t = j / (leaves - 1),
          at = s.curve.getPointAt(0.05 + 0.52 * t),
          out = flat(s.a + 1.5 + j * 2.39996),
          up = 0.42 - 0.1 * t,
          along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
          face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
          size = 0.22 * num(v, "leaf") * (1.1 - 0.62 * t);
        blade(
          l.leafy,
          {
            outline: (q) => SHAPES.ovate(Math.min(1, q ** 0.8)) * (0.9 + 0.1 * Math.cos(q * 15)),
            length: 1,
            half: 0.52,
            rise: -0.55,
            curl: 0.2,
            cup: 0.02,
            rows: [5, 3, 0][detail],
            fold: 0.035,
          },
          toneOf(ink, 0.36 + 0.34 * t + s.r.of(-0.08, 0.08), s.r),
          facing(at, along, face, size),
          {
            hub: at,
            puff: new T.Vector3(out.x * 0.5, 0.88, out.z * 0.5).normalize(),
            own: 0.2,
            luck: s.luck,
          },
        );
      }
    }
    tufts(l.leafy, {
      n: 4,
      wide: W * 1.1,
      size: 0.19 * num(v, "leaf"),
      half: 0.42,
      outline: SHAPES.ovate,
      leaves: 4,
      ink,
      detail,
      turn,
      seed: i + 21,
      open: 0.66,
    });
  },
});

export default hollyhock;
