import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora, stand, sway, type Stem } from "./bed";
import { blade, eyeball, facing, SHAPES, toneOf } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import type { LeafInk } from "../../engine/kit/leaves";
import { egg, petals, spun } from "./petals";

/** 裂开的叶：一片长的，两边各岔出一两片短的，都是圆头 */
const feather = (
  into: Leafy,
  o: {
    at: T.Vector3;
    along: T.Vector3;
    long: number;
    ink: LeafInk;
    lit: number;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    side = new T.Vector3().crossVectors(o.along, new T.Vector3(0, 1, 0)).normalize(),
    up = new T.Vector3().crossVectors(side, o.along).normalize(),
    pairs = 1,
    one = (at: T.Vector3, dir: T.Vector3, long: number) =>
      blade(
        into,
        {
          outline: SHAPES.strap,
          length: 1,
          half: 0.17,
          rise: -0.12,
          curl: 0.05,
          rows: o.detail ? 0 : 3,
          crowd: 2.4,
          fold: 0.03,
        },
        toneOf(o.ink, o.lit + r.of(-0.1, 0.1), r),
        facing(at, dir, up, long),
        {
          hub: o.at,
          puff: new T.Vector3(dir.x * 0.4, 0.9, dir.z * 0.4).normalize(),
          own: 0.15,
          luck: o.luck,
        },
      );
  one(o.at, o.along, o.long);
  for (let k = 0; k < pairs; k++)
    for (const s of [-1, 1]) {
      const t = 0.3 + 0.2 * k,
        a = s * (0.75 + r.of(-0.12, 0.12));
      one(
        o.at.clone().addScaledVector(o.along, o.long * t),
        o.along.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize(),
        o.long * 0.62,
      );
    }
};

/** 波斯菊：高高的细茎，八片宽瓣摊成一只浅盘，叶子裂成几条软软的手指，风一吹满丛都在点头 */
export const cosmos = flora({
  id: "cosmos",
  name: "波斯菊",
  staging: { as: ["flower"], mood: ["farm", "valley", "wild", "village", "festival"], wide: 0.32, most: 6 },
  habit: sway(0.68, 0.55, 0.45, { keys: ["one", "two"], size: 0.055 }),
  knobs: [
    slider("stems", "几朵花", 2, 18, 8, { step: 1, d: 0, roam: [4, 9] }),
    slider("buds", "几个花苞", 0, 8, 3, { step: 1, d: 0, roam: [1, 6] }),
    slider("high", "多高", 0.34, 1.1, 0.64, { step: 0.02, u: "米", roam: [0.46, 0.84] }),
    slider("wide", "一丛多宽", 0.08, 0.44, 0.24, { step: 0.01, u: "米", roam: [0.17, 0.31] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.84, 1.24] }),
    slider("cup", "花瓣往上兜", -0.2, 0.9, 0.2, { roam: [0, 0.5] }),
    slider("mix", "第二种颜色占几成", 0, 1, 0.4, { roam: [0, 0.8] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花"],
      ],
      ["#f09cc2", "#fdf3f3"],
      [
        /* 玫红和粉、白和淡粉、橙和黄（硫华菊）、酒红和粉 */
        ["#dc6a9d", "#f6bdd4"],
        ["#fdf8f2", "#f9d3e0"],
        ["#f39a4a", "#f9cd62"],
        ["#b4506f", "#eda0bb"],
      ],
    ),
    { t: "col", key: "eye", name: "花心", at: "#f4c84e" },
    ...inkKnobs({ deep: "#3f8558", main: "#75b05c", light: "#b7d97c" }, [GREENS.cool]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 197 + 47),
      ink = inkOf(v),
      turn = r() * 6.28,
      far = detail === 2,
      n = num(v, "stems"),
      S0 = 0.066 * num(v, "bloom"),
      eye = dye(str(v, "eye")),
      stems: Stem[] = stand(l.leafy, {
        n: n + num(v, "buds"),
        wide: num(v, "wide"),
        foot: num(v, "wide") * 0.36,
        high: num(v, "high"),
        slope: 0.3,
        uneven: 0.24,
        splay: 0.7,
        fat: 0.0062,
        ink,
        detail,
        turn,
        seed: i + 41,
        rows: 6,
      });
    for (const s of stems) {
      /* 脸往自己的正面偏一点，平着看也看得见花心 */
      s.dir.z += 0.34;
      s.dir.normalize();
      const colour = dye(str(v, (s.k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "one")),
        size = S0 * s.r.of(0.86, 1.1);
      if (s.k >= n)
        spun(l.leafy, {
          at: s.top,
          dir: s.dir,
          hub: s.top,
          luck: s.luck,
          line: egg(S0 * 0.62, S0 * 0.26, far ? 2 : 4, 0.5),
          around: far ? 4 : 6,
          ink: (row) => (row > 2 ? blend(colour, dye("#fff4f4"), 0.2) : dye(ink.main)),
        });
      else {
        const deep = blend(colour, dye("#9a3a72"), 0.3 * (1 - smooth(0.5, 0.8, colour.g))),
          light = blend(colour, dye("#fffaf6"), 0.42);
        petals(l.leafy, {
          at: s.top,
          dir: s.dir,
          hub: s.top,
          luck: s.luck,
          turn: s.luck * 6,
          count: far ? 6 : 8,
          side: (t) => [
            size * (0.08 + 0.92 * t),
            size * (0.02 + num(v, "cup") * 0.5 * t * t + 0.06 * Math.sin(Math.PI * t)),
          ],
          /* 越往外越宽，头上平平的，有两个浅口 */
          wide: (t) =>
            size * (far ? 0.44 : 0.37) * Math.min(1, 0.22 + 1.05 * t) * (1 - 0.26 * smooth(0.86, 1, t)),
          wrap: 0,
          cup: 0.12,
          wave: size * 0.035,
          ink: (t) => blend(blend(deep, colour, smooth(0, 0.42, t)), light, smooth(0.4, 1, t) * 0.7),
          rows: [4, 3, 2][detail],
          cols: 2,
          loose: 0.16,
          own: 0.4,
          seed: i * 41 + s.k,
        });
        eyeball(l.leafy, {
          at: s.top.clone().addScaledVector(s.dir, size * 0.03),
          dir: s.dir,
          size: size * 0.23,
          high: 0.7,
          colour: eye,
          round: [8, 6, 4][detail],
          hub: s.top,
          luck: s.luck,
        });
      }
      /* 一根茎上几对羽叶 */
      const leaves = far ? 2 : 3;
      for (let j = 0; j < leaves; j++) {
        const t = 0.14 + 0.58 * (j / leaves),
          out = flat(s.a + 1 + j * 2.39996),
          up = 0.75;
        feather(l.leafy, {
          at: s.curve.getPointAt(t),
          along: out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
          long: 0.15 * (1.2 - 0.5 * t) * (far ? 1.4 : 1),
          ink,
          lit: 0.34 + 0.5 * t,
          detail,
          luck: s.luck,
          seed: i * 53 + s.k * 7 + j,
        });
      }
    }
  },
});

export default cosmos;
