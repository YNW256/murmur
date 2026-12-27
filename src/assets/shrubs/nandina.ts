import * as T from "three";
import { dice, ink as dye, lump, type Dice, type Leafy } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Asset } from "../../engine/things/types";
import { ball } from "../trees/parts/ball";
import { slider } from "../trees/parts/stand";
import { stalk } from "./arrange";
import { tufts } from "./bed";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { FOOT, inkKnobs, inkOf, kinds, settle, STEM } from "./common";

const GREEN: LeafInk = { deep: "#3a7a58", main: "#6fa65c", light: "#b7cf78" },
  RED: LeafInk = { deep: "#a4524a", main: "#d9765c", light: "#f3ad84" };
/** 一根平平伸出去的细枝：两边对着长圆头叶，梢头一片，叶子都朝天 */
const spray = (
  into: Leafy,
  o: {
    at: T.Vector3;
    tip: T.Vector3;
    pairs: number;
    rows: number;
    size: number;
    ink: LeafInk;
    lit: number;
    hub: T.Vector3;
    luck: number;
    r: Dice;
  },
) => {
  const { r } = o,
    go = o.tip.clone().sub(o.at).normalize(),
    side = new T.Vector3().crossVectors(go, new T.Vector3(0, 1, 0)).normalize(),
    up = new T.Vector3().crossVectors(side, go).normalize(),
    puff = go.clone().multiplyScalar(0.4).setY(0.95).normalize(),
    rod = dye(o.ink.deep),
    put = (p: T.Vector3, s: number) =>
      into.put(
        { p: [p.x + side.x * s, p.y, p.z + side.z * s], n: [puff.x, puff.y, puff.z], ink: rod },
        [o.hub.x, o.hub.y, o.hub.z],
        0.9,
        0,
        o.luck,
      );
  into.tri(put(o.at, 0.0032), put(o.at, -0.0032), put(o.tip, 0));
  for (let k = 0; k <= o.pairs; k++)
    for (const s of k === o.pairs ? [0] : [-1, 1]) {
      const t = k === o.pairs ? 0.97 : 0.26 + (0.62 * k) / o.pairs,
        a = s * (0.92 + r.of(-0.14, 0.14));
      blade(
        into,
        {
          outline: SHAPES.paddle,
          length: 1,
          half: 0.33,
          rise: -0.18,
          curl: 0.1,
          cup: 0.2,
          rows: o.rows,
          crowd: 2,
          fold: 0.03,
        },
        toneOf(o.ink, o.lit + 0.12 * t + r.of(-0.1, 0.1), r),
        facing(
          o.at.clone().lerp(o.tip, t),
          /* 叶子往外往下搭着，平着看也看得见叶面，不是一排薄片 */
          go
            .clone()
            .multiplyScalar(Math.cos(a))
            .addScaledVector(side, Math.sin(a))
            .add(new T.Vector3(0, -0.6, 0)),
          up.clone().addScaledVector(go, 0.7),
          o.size * (1.08 - 0.22 * t) * r.of(0.88, 1.12),
        ),
        { hub: o.hub, puff, own: 0.18, sway: 0.9, luck: o.luck },
      );
    }
};
/** 南天竹：几根细直的杆，梢头一层层平平伸开的小叶，绿的里头透着红，叶下垂着一串串红果 */
export const nandina: Asset = {
  id: "nandina",
  name: "南天竹",
  group: "shrub",
  place: "point",
  span: 0.42,
  looks: 6,
  plain: 66,
  styles: [
    { name: "满树红叶", values: { red: 0.92, bunches: 2 }, wild: 2 },
    { name: "一把细杆", values: { canes: 8, high: 1.05, wide: 0.7 }, wild: 32 },
  ],
  staging: { as: ["far", "near", "pair"], mood: ["east", "garden", "winter"], wide: 0.42, most: 3 },
  habit: {
    give: 4,
    hz: 1.5,
    hush: 0.12,
    rustle: 1.1,
    soft: true,
    wood: { flex: 0.12, hz: 3.4, hush: 0.2, take: 0.5, shape: 1.2 },
    litter: [
      { kind: "leaf", many: 3, size: 0.05, inks: (v) => [str(v, "main"), RED.main] },
      { kind: "fruit", many: 1, size: 0.025, inks: (v) => [str(v, "berry")], need: "bunches" },
    ],
  },
  knobs: [
    slider("canes", "几根杆", 2, 12, 5, { step: 1, d: 0, roam: [4, 7] }),
    slider("high", "多高", 0.5, 1.5, 0.92, { u: "米", roam: [0.72, 1.12] }),
    slider("wide", "张得多开", 0.5, 1.6, 1, { u: "倍", roam: [0.78, 1.2] }),
    slider("tiers", "一根几层叶", 1, 5, 3, { step: 1, d: 0, roam: [2, 4] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.88, 1.2] }),
    slider("red", "红了几成", 0, 1, 0.16, { roam: [0, 0.36] }),
    slider("bunches", "几串果子", 0, 10, 4, { step: 1, d: 0, roam: [2, 6] }),
    slider("each", "一串几颗", 3, 20, 8, { step: 1, d: 0, roam: [6, 10] }),
    {
      t: "col",
      key: "berry",
      name: "果子",
      at: "#d9493f",
      roam: ["#d9493f", "#d9493f", "#e8773f", "#f1e3b8"],
    },
    ...inkKnobs(GREEN, [GREEN, { deep: "#46805a", main: "#86ac64", light: "#cfd98a" }, GREEN]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `nandina|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 271 + 109),
          ink = inkOf(v),
          far = detail === 2,
          H = num(v, "high"),
          W = 0.3 * num(v, "wide"),
          n = num(v, "canes"),
          tiers = num(v, "tiers"),
          turn = r() * 6.28,
          size = 0.145 * num(v, "leaf") * [1, 1.05, 1.5][detail],
          tops: { at: T.Vector3; out: T.Vector3; luck: number }[] = [];
        for (let k = 0; k < n; k++) {
          const r = dice(i * 271 + k * 29 + 400),
            q = n > 1 ? Math.sqrt((k + 0.2) / n) : 0,
            a = turn + k * 2.39996,
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
            y = H * (1 - 0.34 * q) * r.of(0.9, 1.06),
            top = out
              .clone()
              .multiplyScalar(W * q * 0.9)
              .setY(y),
            luck = r(),
            curve = stalk(l.leafy, {
              path: [
                out.clone().multiplyScalar(0.05 * (0.4 + q)),
                out
                  .clone()
                  .multiplyScalar(W * q * 0.4)
                  .setY(y * 0.5),
                top,
              ],
              radius: () => 0.0115,
              low: STEM.light,
              high: ink.main,
              rows: [5, 3, 1][detail],
              around: [5, 4, 3][detail],
              sway: 0.7,
              luck,
            });
          tops.push({ at: curve.getPointAt(0.86), out, luck });
          for (let j = 0; j < tiers; j++) {
            /* 从半腰往上一层层：每层三四根细枝平着伸出去，枝上对着长小尖叶 */
            const t = 1 - (0.17 * j) / 1,
              p = curve.getPointAt(Math.max(0.3, t)),
              arms = far ? 4 : 5,
              /* 顶上那层先红，阳面的也先红 */
              hot = num(v, "red") * (j ? 0.8 : 1.35);
            for (let h = 0; h < arms; h++) {
              const b = a + j * 0.8 + (h / arms) * 6.283 + r.of(-0.25, 0.25),
                d = flatOut(b),
                long = 0.21 * num(v, "wide") ** 0.5 * (0.82 + 0.2 * j) * r.of(0.86, 1.14),
                rise = 0.62 - 0.22 * j;
              spray(l.leafy, {
                at: p,
                tip: p
                  .clone()
                  .addScaledVector(d, long)
                  .add(new T.Vector3(0, long * rise - 0.02, 0)),
                pairs: 1,
                rows: detail ? 0 : 4,
                size,
                ink: r() < hot ? RED : ink,
                lit: 0.8 - 0.42 * (j / Math.max(1, tiers - 1)) - 0.1 * q,
                hub: p,
                luck,
                r,
              });
            }
          }
        }
        /* 果串：从梢头的叶子底下垂出来，上宽下尖 */
        const berry = str(v, "berry"),
          bunches = num(v, "bunches");
        for (let k = 0; k < bunches; k++) {
          const s = tops[k % tops.length],
            r = dice(i * 271 + k * 17 + 700),
            d = flatOut(turn + 0.9 + k * 2.39996),
            many = Math.round(num(v, "each") * (far ? 0.35 : 1)),
            from = s.at.clone(),
            long = 0.17 * r.of(0.85, 1.15),
            path = [
              from,
              from
                .clone()
                .addScaledVector(d, 0.08)
                .add(new T.Vector3(0, 0.02, 0)),
              from
                .clone()
                .addScaledVector(d, 0.13)
                .add(new T.Vector3(0, -long * 0.5, 0)),
              from
                .clone()
                .addScaledVector(d, 0.15)
                .add(new T.Vector3(0, -long, 0)),
            ],
            curve = stalk(l.leafy, {
              path,
              radius: () => 0.0036,
              low: ink.main,
              high: "#b98a5e",
              rows: far ? 2 : 4,
              around: 3,
              hub: from,
              sway: 0.8,
              luck: s.luck,
            });
          for (let j = 0; j < many; j++) {
            const t = 0.36 + 0.64 * (j / Math.max(1, many - 1)),
              p = curve.getPointAt(t),
              e = flatOut(j * 2.39996),
              R = 0.0185 * r.of(0.88, 1.1) * (far ? 1.9 : 1);
            ball(l.leafy, {
              at: p.addScaledVector(e, R * (2.6 - 2 * t)),
              size: R,
              colour: berry,
              shine: new T.Vector3(0.25, 0.9, 0.35).normalize(),
              detail: detail ? 2 : 1,
              hub: from,
              sway: 0.8,
              seed: i * 50 + k * 19 + j,
            });
          }
        }
        tufts(l.leafy, { n: 7, wide: 0.2, size: 0.1, ink: FOOT, detail, turn, seed: i + 91, rows: 4 });
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.42,
      foot: 0.15,
      bare: 0.07,
      lush: -0.45,
      stem: { r: 0.06, top: num(v, "high") * 0.6 },
    }),
};
const flatOut = (a: number) => new T.Vector3(Math.cos(a), 0, Math.sin(a));

export default nandina;
