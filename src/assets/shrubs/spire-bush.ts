import * as T from "three";
import { dice, lump, smooth } from "../../engine/kit/clay";
import { core, type LeafInk } from "../../engine/kit/leaves";
import { num, type Asset } from "../../engine/things/types";
import { footlings, puffAt } from "./arrange";
import { seated, SHAPES, type Blade, type Seat } from "./blade";
import { GREENS, inkKnobs, inkOf, kinds, FOOT, pit, settle } from "./common";

const SPIRE: LeafInk = { deep: "#44875f", main: "#78b25f", light: "#b9da75" };
/** 尖塔灌木：叶子一片片竖着，像洋蓟那样一层抱一层，往上收成一个尖 */
export const spireBush: Asset = {
  id: "spire-bush",
  name: "尖塔灌木",
  group: "shrub",
  place: "point",
  span: 0.34,
  looks: 6,
  plain: 45,
  styles: [
    { name: "两个尖", values: { spires: 2, wide: 0.22, rings: 6, plump: 1.3 }, wild: 6 },
    {
      name: "一丛尖",
      values: { spires: 3, wide: 0.2, high: 1.1, rings: 6, plump: 1.45, leaf: 1.1 },
      wild: 5,
    },
    { name: "矮胖", values: { high: 0.72, wide: 0.3, belly: 0.95, rings: 6, plump: 1.3 }, wild: 8 },
    { name: "细高", values: { high: 1.4, wide: 0.19, flare: 0.12, rings: 8 }, wild: 36 },
  ],
  staging: { as: ["far", "pair"], mood: ["garden", "town", "village", "east"], wide: 0.36, most: 3 },
  knobs: [
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.05,
      u: "米",
      d: 2,
      roam: [0.74, 1.4],
    },
    {
      t: "num",
      key: "wide",
      name: "底下多宽",
      min: 0.14,
      max: 0.45,
      step: 0.01,
      at: 0.25,
      u: "米",
      d: 2,
      roam: [0.2, 0.31],
    },
    { t: "num", key: "rings", name: "几层", min: 4, max: 11, step: 1, at: 7, d: 0, roam: [5, 8] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多长",
      min: 0.6,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.72, 1.42],
    },
    {
      t: "num",
      key: "flare",
      name: "叶子往外张",
      min: 0,
      max: 0.6,
      step: 0.05,
      at: 0.26,
      d: 2,
      roam: [0.1, 0.5],
    },
    {
      t: "num",
      key: "belly",
      name: "肚子多鼓",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.1, 0.95],
    },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 1, d: 2 },
    { t: "num", key: "spires", name: "几个尖", min: 1, max: 4, step: 1, at: 1, d: 0 },
    ...inkKnobs(SPIRE, [
      SPIRE,
      SPIRE,
      GREENS.cool,
      GREENS.sage,
      GREENS.gold,
      GREENS.dark,
      GREENS.fresh,
      SPIRE,
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `spire-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 71 + 23),
          far = detail === 2,
          tall = num(v, "high") * r.of(0.93, 1.07),
          fat = num(v, "wide") * r.of(0.94, 1.06),
          ink = inkOf(v),
          leaf = 0.32 * num(v, "leaf"),
          rings = Math.max(3, Math.round(num(v, "rings") * (far ? 0.7 : 1))),
          depth = num(v, "depth"),
          belly = num(v, "belly"),
          half = 0.245 * num(v, "plump") * (far ? 1.35 : 1),
          spires = num(v, "spires"),
          turn = r() * 6.28,
          shape: Blade = {
            outline: SHAPES.spindle,
            length: 1,
            half,
            rise: 0.1,
            curl: -0.05,
            cup: 0.3,
            rows: [8, 4, 0][detail],
            nicks: detail ? 0 : 0.35,
            fold: 0.055,
          },
          lit = (t: number) => Math.min(1, Math.max(0, 0.6 + (0.34 + 0.62 * t ** 0.85 - 0.6) * depth));
        for (let n = 0; n < spires; n++) {
          /* 第一座最高，旁边的矮一截、瘦一点，挨着它往外歪 */
          const H = tall * (n ? r.of(0.56, 0.76) : 1),
            W = fat * (n ? r.of(0.72, 0.86) : 1),
            top = H - leaf * 0.95 * (n ? 0.86 : 1),
            way = turn + n * 2.3,
            away = spires > 1 ? (n ? fat * 1.25 : fat * 0.42) * (n ? 1 : -1) : 0,
            [ox, oz] = n
              ? [Math.cos(way) * away, Math.sin(way) * away]
              : [Math.cos(turn + 2.3) * away, Math.sin(turn + 2.3) * away],
            lean = [r.of(-0.05, 0.05) + ox * 0.28, r.of(-0.05, 0.05) + oz * 0.28],
            mid = new T.Vector3(ox, H * 0.4, oz),
            /* 塔身：底下鼓一点，往上收 */
            girth = (t: number) =>
              W * ((1 - t) ** (1 - 0.45 * belly) * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, t * 2.2))));
          core(l.leafy, new T.Vector3(ox, H * 0.32, oz), [W * 0.52, H * 0.3, W * 0.52], pit(ink), i, 0.3);
          for (let k = 0; k < rings; k++) {
            const t = k / rings,
              g = girth(t),
              n = Math.max(3, Math.round((Math.PI * 2 * g) / (leaf * half * 1.25)));
            for (let j = 0; j < n; j++) {
              const a = turn + ((j + (k % 2) * 0.5 + (r() - 0.5) * 0.4) / n) * 6.283,
                tt = Math.min(0.97, Math.max(0, t + (r() - 0.5) * 0.07)),
                c = Math.cos(a),
                s = Math.sin(a),
                w = girth(tt),
                y = 0.02 + tt * top,
                slope = (W * 0.75) / top,
                seat: Seat = {
                  at: new T.Vector3(ox + c * w + lean[0] * tt, y, oz + s * w + lean[1] * tt),
                  dir: new T.Vector3(c, slope, s).normalize(),
                  along: new T.Vector3(-c * slope, 1, -s * slope).normalize(),
                  lit: lit(tt),
                  size: leaf * r.of(0.86, 1.14) * (1 - 0.12 * tt),
                  seed: Math.floor(r() * 1e6),
                };
              seated(l.leafy, seat, {
                shape,
                ink,
                loose: 0.36,
                /* 底下的张得开，越往上抱得越紧 */
                flare: num(v, "flare") + 0.28 * (1 - tt) + 0.12 * smooth(0.25, 0, tt),
                puff: puffAt(seat.at, mid, H / (2 * W), 0.45),
                sway: 0.8,
                own: 0.28,
              });
            }
          }
          /* 塔尖：中间一片最高，旁边两三片抱着 */
          for (let k = 0; k < 4; k++) {
            const a = turn + k * 2.1,
              out = k ? 0.24 : 0.04,
              dir = new T.Vector3(Math.cos(a), 0.2, Math.sin(a)).normalize();
            seated(
              l.leafy,
              {
                at: new T.Vector3(
                  ox + lean[0] + Math.cos(a) * 0.014,
                  0.02 + top * (k ? 0.95 : 1),
                  oz + lean[1] + Math.sin(a) * 0.014,
                ),
                dir,
                along: new T.Vector3(lean[0], 1, lean[1]).normalize(),
                lit: lit(1),
                size: leaf * (k ? 0.84 : 0.98),
                seed: i * 41 + k + n * 9,
              },
              { shape, ink, flare: out, puff: dir, sway: 0.8, own: 0.45 },
            );
          }
        }
        footlings(l.leafy, {
          radius: fat * (spires > 1 ? 2 : 1.45),
          count: far ? 5 : 14,
          size: 0.105,
          ink: FOOT,
          under: ink,
          seed: i * 5 + 2,
          rows: far ? 0 : detail ? 3 : 5,
        });
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.34,
      foot: num(v, "wide") * (num(v, "spires") > 1 ? 1.7 : 1.15),
      bare: 0.05,
      lush: -0.5,
      stem: { r: 0.07, top: num(v, "high") * 0.7 },
    }),
};

export default spireBush;
