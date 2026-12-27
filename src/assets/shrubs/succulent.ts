import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Site,
  type Values,
} from "../../engine/things/types";
import { BARK, limb } from "../../engine/kit/limb";
import { stalk } from "./arrange";
import { blade, facing } from "./blade";
import { BEDS, dyes, kinds, settle } from "./common";
import { spun } from "./petals";

const SPAN = 0.3;

/** 一朵莲座：厚厚的尖圆叶一圈圈叠上去，里面的立着、外面的摊开，每片镶一道浅边 */
const rosette = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    rings: number;
    open: number;
    main: T.Color;
    /** 叶尖晒红的颜色，和几成 */ blush: T.Color;
    red: number;
    detail: Detail;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    deep = blend(o.main, dye("#33685a"), 0.5),
    light = blend(o.main, dye("#eef3c0"), 0.34),
    rings = o.detail === 2 ? Math.min(3, o.rings) : o.rings,
    turn = r() * 6.28;
  /* 芯里垫一颗深色的，叶根之间的小洞才不会透出土 */
  spun(into, {
    at: o.at,
    dir: o.dir,
    hub: o.at,
    sway: 0,
    line: [
      [o.size * 0.2, o.size * 0.06],
      [0, o.size * 0.34],
    ],
    around: 6,
    ink: () => deep.clone(),
  });
  for (let k = 0; k < rings; k++) {
    /* t：0 最外一圈，1 最里 */
    const t = rings > 1 ? k / (rings - 1) : 0,
      n = Math.max(3, Math.round(9 - 5 * t)),
      long = o.size * (1 - 0.56 * t),
      /* 抬多高 */
      up = -0.16 + (1.5 - 0.3 * o.open) * t ** 0.8;
    for (let j = 0; j < n; j++) {
      const a = turn + ((j + k * 0.5 + r.of(-0.07, 0.07)) / n) * 6.2832,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        lift = up + r.of(-0.06, 0.06),
        along = out.clone().multiplyScalar(Math.cos(lift)).setY(Math.sin(lift)).applyQuaternion(q),
        face = out.clone().multiplyScalar(-Math.sin(lift)).setY(Math.cos(lift)).applyQuaternion(q),
        at = out
          .clone()
          .multiplyScalar(o.size * 0.1 * (1 - t))
          .setY(o.size * (0.16 + 0.2 * t))
          .applyQuaternion(q)
          .add(o.at),
        tone = r.of(0.94, 1.06),
        body = blend(deep, o.main, 0.15 + 0.8 * t).multiplyScalar(tone),
        tip = blend(blend(o.main, light, 0.4 + 0.55 * t), o.blush, o.red * 0.42).multiplyScalar(tone);
      blade(
        into,
        {
          /* 根上就宽，肩膀圆，收成一个小尖 */
          outline: (s) =>
            s < 0.56
              ? 0.5 + 0.5 * Math.sin((Math.PI / 2) * (s / 0.56))
              : (1 - ((s - 0.56) / 0.44) ** 2.3) ** 0.66,
          length: 1,
          half: 0.34,
          rise: 0.2,
          curl: -0.14,
          /* 往上兜，像小勺，看着就厚 */
          cup: 0.36,
          rows: [6, 4, 0][o.detail],
          fold: 0.08,
          /* 晒红的只有叶边和叶尖：红的那种镶得宽一点 */
          rim: 0.06 + 0.13 * o.red,
        },
        { root: body, tip, rim: blend(blend(tip, light, 0.6), o.blush, Math.min(0.85, o.red)) },
        facing(at, along, face, long * r.of(0.94, 1.06)),
        {
          hub: o.at,
          puff: out
            .clone()
            .multiplyScalar(0.5 * (1 - t))
            .setY(0.8)
            .applyQuaternion(q)
            .normalize(),
          own: 0.62,
          sway: 0,
          luck: r(),
        },
      );
    }
  }
};

/** 第 i 种长法：每一朵在哪、多大、朝哪边歪。往外推到刚好挨着，边上压住一点 */
const bunch = (v: Values, i: number) => {
  const r = dice(i * 151 + 53),
    S = num(v, "size"),
    turn = r() * 6.28,
    put: { x: number; z: number; R: number; a: number; lift: number }[] = [];
  for (let k = 0; k < num(v, "count"); k++) {
    const R = S * (k ? 1 - num(v, "vary") * r.of(0.3, 0.68) : 1),
      a = turn + k * 2.2 + r.of(-0.3, 0.3),
      lift = num(v, "lift") * (k ? r.of(0.45, 0.8) : 1) * smooth(0, 0.2, S);
    let d = k ? 0.02 : 0;
    while (
      d < 2 &&
      put.some((p) => Math.hypot(Math.cos(a) * d - p.x, Math.sin(a) * d - p.z) < (p.R + R) * 0.66)
    )
      d += 0.01;
    put.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, R, a, lift });
  }
  return put;
};
/** 脚边的叶子绕着整丛外面长，不从莲座中间冒出来 */
export const aroundBunch = (site: Site, v: Values, feet: Foot[]): Foot[] => {
  const s = site.r / SPAN,
    all = bunch(v, site.seed % BEDS),
    far = Math.max(...all.map((p) => Math.hypot(p.x, p.z) + p.R * 0.72));
  return [{ ...feet[0], rx: far * s, rz: far * s }];
};

/** 多肉：大大小小几朵莲座挤在一起，青绿的、带红边的 */
export const succulent: Asset = {
  id: "succulent",
  name: "多肉",
  group: "plant",
  place: "point",
  span: SPAN,
  looks: 8,
  plain: 25,
  styles: [
    { name: "抽花箭", values: { stalks: 2, count: 4 }, wild: 28 },
    { name: "高脚的", values: { lift: 0.15, count: 4, size: 0.18, rings: 4, open: 1.1 }, wild: 47 },
  ],
  staging: { as: ["near", "far"], mood: ["garden", "camp", "coast", "town"], wide: 0.28, most: 4 },
  knobs: [
    { t: "num", key: "count", name: "几朵", min: 1, max: 7, step: 1, at: 4, d: 0, roam: [1, 6] },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.08,
      max: 0.34,
      step: 0.01,
      at: 0.22,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.15, 0.27],
    },
    { t: "num", key: "vary", name: "大小差多少", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.3, 1] },
    { t: "num", key: "rings", name: "叠几圈叶", min: 2, max: 6, step: 1, at: 4, d: 0, roam: [3, 4] },
    { t: "num", key: "open", name: "张多开", min: 0, max: 1.6, step: 0.05, at: 0.8, d: 2, roam: [0.3, 1.4] },
    { t: "num", key: "lift", name: "垫多高", min: 0, max: 0.4, step: 0.01, at: 0.05, u: "米", d: 2 },
    { t: "num", key: "red", name: "叶尖红几成", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.1, 1] },
    { t: "num", key: "stalks", name: "几根花箭", min: 0, max: 5, step: 1, at: 0, d: 0 },
    ...dyes(
      "leaf",
      [
        ["one", "第一种"],
        ["two", "第二种"],
        ["blush", "叶尖的红"],
      ],
      ["#82b183", "#b2c874", "#e8829a"],
      [
        /* 灰蓝和藕粉、嫩绿和桃红、青和紫、奶绿和橙 */
        ["#8fb3b0", "#c9a9bd", "#dd86a4"],
        ["#a6cb84", "#eab4a2", "#e4736f"],
        ["#6fa795", "#a48bb0", "#c0709a"],
        ["#b9d3a0", "#dcd78c", "#ee9a6c"],
      ],
    ),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `succulent|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            all = bunch(v, i);
          all.forEach(({ x, z, R, a, lift }, k) => {
            /* 垫得高的，底下看得见一根木质的老杆（黑法师那样） */
            if (lift > 0.08)
              limb(
                {
                  path: [
                    new T.Vector3(x * 0.35, -0.02, z * 0.35),
                    new T.Vector3(x * 0.8, lift * 0.45, z * 0.8),
                    new T.Vector3(x, lift + R * 0.1, z),
                  ],
                  radius: (t) => R * (0.2 - 0.05 * t),
                  around: [7, 5, 4][detail],
                  rows: [5, 3, 2][detail],
                  colours: BARK,
                  seed: i * 5 + k,
                },
                l.solid,
              );
            rosette(l.leafy, {
              at: new T.Vector3(x, lift, z),
              /* 外面的往外歪一点，每朵都看得见脸 */
              dir: new T.Vector3(
                Math.cos(a) * (k ? 0.34 : 0.06),
                1,
                Math.sin(a) * (k ? 0.34 : 0.06),
              ).normalize(),
              size: R,
              rings: num(v, "rings"),
              open: num(v, "open"),
              main: dye(str(v, k % 2 ? "two" : "one")),
              blush: dye(str(v, "blush")),
              red: num(v, "red") * (k % 2 ? 1 : 0.12),
              detail,
              seed: i * 19 + k,
            });
          });
          /* 花箭：从莲座边上斜着抽出来，梢头弯下去，挂几个小铃铛 */
          for (let k = 0; k < num(v, "stalks"); k++) {
            const from = all[k % all.length],
              r = dice(i * 151 + k * 13 + 400),
              a = from.a + 1.1 + k * 2.3,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              tall = num(v, "size") * r.of(1.35, 1.7),
              root = new T.Vector3(from.x, from.lift + from.R * 0.2, from.z).addScaledVector(
                out,
                from.R * 0.2,
              ),
              blush = dye(str(v, "blush")),
              stem = blend(blush, dye("#b9c98a"), 0.35),
              luck = r(),
              at = (d: number, y: number) =>
                root
                  .clone()
                  .addScaledVector(out, d * tall)
                  .add(new T.Vector3(0, y * tall, 0)),
              hex = "#" + stem.getHexString(),
              curve = stalk(l.leafy, {
                path: [root, at(0.12, 0.55), at(0.3, 0.95), at(0.55, 1.02), at(0.74, 0.86)],
                radius: (t) => 0.0055 * (1 - 0.4 * t),
                low: hex,
                high: hex,
                rows: [9, 6, 3][detail],
                around: detail ? 3 : 4,
                hub: root,
                sway: 0.4,
                luck,
              }),
              bells = detail === 2 ? 3 : 6;
            for (let j = 0; j < bells; j++) {
              const p = curve.getPointAt(0.56 + (0.44 * j) / (bells - 1)),
                S = 0.021 * (1.15 - 0.5 * (j / bells)) * (detail === 2 ? 1.5 : 1),
                side = new T.Vector3(-out.z, 0, out.x).multiplyScalar(j % 2 ? 0.6 : -0.6);
              spun(l.leafy, {
                at: p,
                dir: side
                  .addScaledVector(out, 0.3)
                  .add(new T.Vector3(0, -0.75, 0))
                  .normalize(),
                hub: root,
                sway: 0.4,
                luck,
                line: [
                  [0, 0],
                  [S * 0.5, S * 0.4],
                  [S * 0.56, S * 1.3],
                ],
                around: [7, 5, 4][detail],
                ink: (row) => blend(blush, dye("#ffd9a4"), row * 0.32),
              });
            }
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site, v) => settle(site, { kinds: BEDS, span: SPAN, foot: num(v, "size") * 0.8, dark: 0.5 }),
};

export default rooted(succulent, { tall: 0.67, around: aroundBunch });
