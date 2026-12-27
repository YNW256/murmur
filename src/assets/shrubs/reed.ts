import * as T from "three";
import { blend, dice, ink as dye, lump, type Leafy } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf, type Blade } from "./blade";
import { ear } from "./plump";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS } from "./common";

/**
 * 一根穗子：蓬蓬松松的一把，像马尾巴，顺着 curve 往一边披下来
 */
export const plume = (
  into: Leafy,
  o: {
    curve: T.Curve<T.Vector3>;
    long: number;
    fat: number;
    droop: number;
    colour: string;
    seed: number;
    detail: Detail;
  },
) => {
  const base = dye(o.colour),
    pale = blend(base, dye("#fff8e2"), 0.6),
    warm = blend(base, dye("#a9804f"), 0.4);
  /* 几圈软软的长片叠着往梢上去，风口那边披下来 */
  ear(into, {
    curve: o.curve,
    fat: (t) => o.fat * 1.5 * Math.sin(Math.PI * (0.16 + 0.76 * t)) ** 0.7,
    rings: 8,
    around: 5,
    long: o.long * 0.3,
    half: 0.25,
    outline: SHAPES.spindle,
    flare: [0.55, 0.26 + 0.12 * o.droop],
    taper: 0.2,
    ink: (t, own) => ({
      root: blend(warm, base, 0.5 + 0.4 * t),
      tip: blend(base, pale, 0.2 + 0.3 * t + 0.4 * own),
    }),
    core: "#" + blend(warm, base, 0.5).getHexString(),
    sway: 1.25,
    green: true,
    detail: o.detail,
    luck: dice(o.seed)(),
    seed: o.seed,
  });
};

const REED: LeafInk = { deep: "#3f8a58", main: "#76b557", light: "#b5da70" };
/** 芦苇：细长的叶子从水边直直抽上来，梢头往外弯，中间立着几根发白的绒穗，都往一边垂 */
export const reed: Asset = {
  id: "reed",
  name: "芦苇",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  staging: { as: ["water", "far"], mood: ["valley", "wild", "coast", "ruin"], wide: 0.3, most: 5 },
  knobs: [
    { t: "num", key: "leaves", name: "几片叶子", min: 5, max: 40, step: 1, at: 13, d: 0, roam: [9, 16] },
    {
      t: "num",
      key: "high",
      name: "叶子多高",
      min: 0.3,
      max: 1.2,
      step: 0.02,
      at: 0.64,
      u: "米",
      d: 2,
      roam: [0.46, 0.86],
    },
    { t: "num", key: "bend", name: "梢头多弯", min: 0, max: 1, step: 0.05, at: 0.42, d: 2, roam: [0.1, 0.8] },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.72, 1.5],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.13,
      u: "米",
      d: 2,
      roam: [0.08, 0.2],
    },
    { t: "num", key: "rods", name: "几根穗子", min: 0, max: 10, step: 1, at: 5, d: 0, roam: [2, 7] },
    {
      t: "num",
      key: "rod",
      name: "穗子多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1.1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.45],
    },
    { t: "num", key: "nod", name: "穗子多垂", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0.05, 0.95] },
    {
      t: "col",
      key: "plume",
      name: "穗子",
      at: "#e3cb96",
      roam: ["#e3cb96", "#efe6d2", "#c9a392", "#d8b069", "#cfc3b4"],
    },
    ...inkKnobs(REED, [
      REED,
      GREENS.cool,
      /* 秋天的苇子：叶子也黄了 */ { deep: "#94904f", main: "#c3b466", light: "#e6d68c" },
      REED,
      GREENS.sage,
    ]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `reed|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 83 + 7),
            ink = inkOf(v),
            far = detail === 2,
            n = Math.round(num(v, "leaves") * (far ? 0.7 : 1)),
            W = num(v, "wide"),
            H = num(v, "high"),
            bend = num(v, "bend"),
            turn = r() * 6.28;
          for (let k = 0; k < n; k++) {
            const q = Math.sqrt((k + 0.3) / n),
              a = turn + k * 2.39996 + (r() - 0.5) * 0.6,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              long = H * (1.1 - 0.42 * q) * r.of(0.86, 1.1),
              /* 站得越靠外，往外倒得越多 */
              lean = (0.08 + 0.5 * q) * (0.4 + bend) + r.of(-0.05, 0.05),
              along = out
                .clone()
                .multiplyScalar(Math.sin(lean))
                .add(new T.Vector3(0, Math.cos(lean), 0)),
              face = new T.Vector3(0, Math.sin(lean), 0).addScaledVector(out, -Math.cos(lean)),
              spin = new T.Quaternion().setFromAxisAngle(along, (r() - 0.5) * 1.5),
              shape: Blade = {
                outline: SHAPES.strap,
                length: 1,
                half: ((0.05 * num(v, "plump")) / long) * (far ? 1.4 : 1),
                /* 叶面朝里，负的就是往外弯 */
                rise: -bend * (0.2 + 0.5 * q) * r.of(0.6, 1.2),
                curl: 0.02,
                cup: 0.15,
                rows: [9, 5, 0][detail],
                fold: 0.035,
              };
            blade(
              l.leafy,
              shape,
              toneOf(ink, 0.5 + 0.4 * (1 - q) + r.of(-0.1, 0.1), r, 0.08, 1.05),
              facing(
                out
                  .clone()
                  .multiplyScalar(W * q)
                  .setY(-0.01),
                along,
                face.applyQuaternion(spin),
                long,
              ),
              {
                hub: out,
                puff: new T.Vector3(out.x * 0.6, 0.8, out.z * 0.6).normalize(),
                own: 0.2,
                soft: true,
                sway: 1.1,
                luck: r(),
              },
            );
          }
          const rods = num(v, "rods"),
            droop = num(v, "nod"),
            /* 一丛里的穗子大致往同一边垂，像刚被风吹过 */
            lee = turn + 0.8;
          for (let k = 0; k < rods; k++) {
            const a = turn + 1 + k * 2.2 + r() * 0.7,
              d = W * (k ? r.of(0.45, 0.95) : 0.12),
              long = 0.33 * num(v, "rod") * r.of(0.88, 1.12) * (k ? 1 : 1.08),
              /* 一根最高，其余一根比一根矮；穗子都高过叶子 */
              y = H * (1.02 - 0.36 * (k / Math.max(3, rods))) * r.of(0.95, 1.06),
              lean = 0.05 + 0.15 * (d / Math.max(W, 0.01)),
              side = lee + r.of(-0.55, 0.55),
              away = new T.Vector3(Math.cos(side), 0, Math.sin(side)),
              foot = new T.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d),
              neck = foot
                .clone()
                .multiplyScalar(1 + (y * lean) / Math.max(d, 0.02))
                .addScaledVector(away, y * 0.07)
                .setY(y),
              bow = 0.25 + 0.75 * droop,
              bone = new T.CatmullRomCurve3(
                [
                  neck,
                  neck
                    .clone()
                    .add(new T.Vector3(0, long * (0.44 - 0.06 * bow), 0))
                    .addScaledVector(away, long * 0.13 * bow),
                  neck
                    .clone()
                    .add(new T.Vector3(0, long * (0.8 - 0.32 * bow), 0))
                    .addScaledVector(away, long * 0.44 * bow),
                  neck
                    .clone()
                    .add(new T.Vector3(0, long * (1.06 - 0.86 * bow), 0))
                    .addScaledVector(away, long * 0.8 * bow),
                ],
                false,
                "centripetal",
              ),
              luck = r();
            stalk(l.leafy, {
              path: [
                foot,
                foot
                  .clone()
                  .lerp(neck, 0.55)
                  .addScaledVector(away, -y * 0.03)
                  .setY(y * 0.55),
                neck,
                bone.getPointAt(0.35),
                bone.getPointAt(0.8),
              ],
              radius: () => 0.0068,
              low: ink.deep,
              high: "#" + blend(dye(ink.main), dye(str(v, "plume")), 0.55).getHexString(),
              rows: [9, 5, 2][detail],
              around: far ? 3 : 5,
              sway: 1.1,
              luck,
            });
            plume(l.leafy, {
              curve: bone,
              long,
              fat: 0.018 * num(v, "rod") * r.of(0.92, 1.1),
              droop,
              colour: str(v, "plume"),
              seed: i * 31 + k * 7,
              detail,
            });
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.06, clear: 0, lush: 0.1, dark: 0.35 }),
};

export default reed;
