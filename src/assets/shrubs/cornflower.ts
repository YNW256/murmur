import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { basal, cauline, flora, stand, sway } from "./bed";
import { blade, facing, SHAPES } from "./blade";
import { dyes, inkKnobs, inkOf } from "./common";
import { egg, petals, spun } from "./petals";

/** 小喇叭一样的花瓣：根上细，越往外越宽，头上一个浅浅的圆 */
const ragged = (t: number) =>
  t < 0.7 ? 0.16 + 0.84 * smooth(0.05, 0.7, t) : Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2.6));

/** 一朵矢车菊：外面一圈裂了口的蓝喇叭，中间一撮深紫的细丝，底下一颗鳞片包着的小罐子 */
const head = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    rays: number;
    petal: T.Color;
    heart: T.Color;
    green: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    light = blend(o.petal, dye("#fff6ff"), 0.4),
    n = far ? 6 : o.rays;
  spun(into, {
    at: o.at.clone().addScaledVector(o.dir, -S * 0.62),
    dir: o.dir,
    hub: o.at,
    luck: o.luck,
    line: egg(S * 0.95, S * 0.3, far ? 2 : 4, 0.4),
    around: far ? 4 : 7,
    ink: (row, a) => o.green.clone().multiplyScalar(0.86 + 0.06 * row + 0.05 * Math.cos(a * 7)),
  });
  for (let k = 0; k < n; k++) {
    const a = ((k + r.of(-0.14, 0.14)) / n) * 6.2832,
      up = 0.42 + r.of(-0.12, 0.12),
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)).applyQuaternion(q),
      face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)).applyQuaternion(q),
      c = o.petal.clone().multiplyScalar(r.of(0.93, 1.06));
    blade(
      into,
      {
        outline: far ? SHAPES.paddle : ragged,
        length: 1,
        half: far ? 0.52 : 0.44,
        rise: 0.1,
        curl: -0.06,
        cup: 0.5,
        rows: [4, 3, 0][o.detail],
        crowd: 2.2,
        fold: 0.03,
      },
      { root: blend(c, o.heart, 0.4), tip: blend(c, light, 0.5) },
      facing(o.at, along, face, S * r.of(0.92, 1.08)),
      {
        hub: o.at,
        puff: o.dir
          .clone()
          .add(new T.Vector3(0, 1, 0))
          .normalize(),
        own: 0.35,
        luck: o.luck,
        bloom: true,
      },
    );
  }
  petals(into, {
    at: o.at,
    dir: o.dir,
    hub: o.at,
    luck: o.luck,
    turn: o.seed,
    count: far ? 4 : 9,
    side: (t) => [S * (0.05 + 0.26 * t), S * (0.04 + 0.4 * t)],
    wide: (t) => S * (far ? 0.2 : 0.075) * (0.5 + t),
    wrap: 0,
    ink: (t) => blend(o.heart, light, t * 0.55),
    rows: far ? 1 : 2,
    cols: 2,
    seed: o.seed + 3,
  });
};

/** 矢车菊：细细的灰绿茎，梢头一朵朵碎边的蓝花，高高低低一大把 */
export const cornflower = flora({
  id: "cornflower",
  name: "矢车菊",
  staging: { as: ["flower"], mood: ["farm", "valley", "wild", "garden"], wide: 0.28, most: 6 },
  habit: sway(0.62, 0.5, 0.35, { keys: ["petal", "petal"], size: 0.036 }),
  knobs: [
    slider("stems", "几朵花", 2, 20, 9, { step: 1, d: 0, roam: [4, 10] }),
    slider("buds", "几个花苞", 0, 8, 3, { step: 1, d: 0, roam: [1, 5] }),
    slider("high", "多高", 0.26, 0.8, 0.46, { step: 0.02, u: "米", roam: [0.34, 0.6] }),
    slider("wide", "一丛多宽", 0.06, 0.4, 0.2, { step: 0.01, u: "米", roam: [0.14, 0.27] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.84, 1.25] }),
    slider("rays", "几片花瓣", 6, 16, 10, { step: 1, d: 0, roam: [7, 10] }),
    slider("mix", "第二种颜色占几成", 0, 1, 0, { roam: [0, 0.5] }),
    ...dyes(
      "bloom",
      [
        ["petal", "花"],
        ["two", "第二种花", "mix"],
        ["heart", "花心"],
      ],
      ["#6484dc", "#f4b4cb", "#5b4aa0"],
      [
        /* 粉、白、紫、黑紫 */
        ["#ef9cbf", "#fbf4f0", "#a5508c"],
        ["#f8f4f2", "#7e9be6", "#9a86b8"],
        ["#9c7fd4", "#c9b6ec", "#5a3f8c"],
      ],
      3,
    ),
    ...inkKnobs({ deep: "#4f8468", main: "#83ac7c", light: "#bad3a0" }),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 193 + 43),
      ink = inkOf(v),
      turn = r() * 6.28,
      n = num(v, "stems"),
      size = 0.052 * num(v, "bloom"),
      green = blend(dye(ink.main), dye("#6d8a62"), 0.3);
    for (const s of stand(l.leafy, {
      n: n + num(v, "buds"),
      wide: num(v, "wide"),
      foot: num(v, "wide") * 0.3,
      high: num(v, "high"),
      slope: 0.3,
      uneven: 0.26,
      splay: 0.5,
      fat: 0.0062,
      ink,
      detail,
      turn,
      seed: i + 31,
    })) {
      s.dir.z += 0.26;
      s.dir.normalize();
      if (s.k >= n) {
        const S = size * 0.5;
        spun(l.leafy, {
          at: s.top.clone().addScaledVector(s.dir, -S * 0.2),
          dir: s.dir,
          hub: s.top,
          luck: s.luck,
          line: egg(S * 2, S * 0.62, detail === 2 ? 2 : 5, 0.4),
          around: detail === 2 ? 4 : 6,
          ink: (row) => (row > 3 ? dye(str(v, "petal")) : green.clone().multiplyScalar(0.9 + 0.06 * row)),
        });
      } else
        head(l.leafy, {
          at: s.top.clone().addScaledVector(s.dir, size * 0.5),
          dir: s.dir,
          size: size * s.r.of(0.86, 1.12),
          rays: num(v, "rays"),
          petal: dye(str(v, (s.k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "petal")),
          heart: dye(str(v, "heart")),
          green,
          detail,
          luck: s.luck,
          seed: i * 37 + s.k,
        });
      cauline(l.leafy, s, {
        n: 2,
        outline: SHAPES.strap,
        long: 0.13,
        half: 0.12,
        from: 0.2,
        to: 0.72,
        up: 0.95,
        bow: 0.18,
        ink,
        detail,
        rows: 2,
        seed: i * 11 + s.k,
      });
    }
    basal(l.leafy, {
      n: 9,
      outline: SHAPES.strap,
      long: num(v, "high") * 0.5,
      half: 0.1,
      lean: [0.2, 1],
      bow: 0.24,
      wide: 0.05,
      ink,
      detail,
      turn: turn + 0.4,
      seed: i + 37,
      rows: 4,
    });
  },
});

export default cornflower;
