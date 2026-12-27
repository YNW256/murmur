import * as T from "three";
import { dice, lump, smooth, type Leafy } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, on, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS } from "./common";

/** 裂片：根上就宽，一直宽到头，圆钝收口。一片片挨着，根部连成一条 */
const lobe = (t: number) =>
  t < 0.6 ? 0.86 + 0.14 * smooth(0.1, 0.6, t) : Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2.3));

/** 一片羽状的大叶：中间一根弯弯的轴，两边排着圆钝的裂片，中段最长，往梢头收 */
export const frond = (
  into: Leafy,
  o: {
    path: T.Vector3[];
    lobes: number;
    width: number;
    plump: number;
    ink: LeafInk;
    lit: number;
    detail: Detail;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    luck = r(),
    curve = stalk(into, {
      path: o.path,
      radius: (t) => 0.0085 * (1 - 0.3 * t),
      low: o.ink.deep,
      high: o.ink.light,
      rows: [9, 5, 3][o.detail],
      around: 3,
      sway: 1,
      luck,
    }),
    length = curve.getLength(),
    n = o.lobes,
    shape: Blade = {
      outline: lobe,
      length: 1,
      half: 0.3,
      rise: -0.16,
      curl: 0.08,
      cup: 0.1,
      rows: [5, 3, 0][o.detail],
      fold: 0.03,
    };
  for (let k = 0; k <= n; k++) {
    const t = 0.16 + 0.84 * (k / n) ** 0.94,
      at = curve.getPointAt(Math.min(1, t)),
      dir = curve.getTangentAt(Math.min(1, t)),
      side = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0));
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = new T.Vector3().crossVectors(side, dir).normalize(),
      /* 近根处短，三成处最长，再慢慢收到梢头 */
      wide = o.width * (smooth(-0.12, 0.34, t) * (1 - smooth(0.34, 1.16, t) * 0.76)),
      gap = (length * 0.84) / n,
      lit = o.lit * (0.42 + 0.58 * t);
    for (const s of k === n ? [0] : [-1, 1]) {
      const a = s * (1.12 - 0.5 * t) + (r() - 0.5) * 0.1,
        along = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)),
        face = up.clone().addScaledVector(side, -s * 0.22),
        long = (s ? wide : Math.max(wide * 1.1, gap * (o.detail === 2 ? 0.72 : 1.05))) * r.of(0.94, 1.06);
      blade(
        into,
        { ...shape, half: s ? Math.min(0.62, ((gap * 0.56) / long) * o.plump) : 0.42 },
        toneOf(o.ink, lit, r, 0.05, 1),
        /* 叶根往轴的另一边退一点，两边的裂片在轴上就连成了一条 */
        facing(at.clone().addScaledVector(along, s ? -long * 0.16 : 0), along, face, long),
        {
          hub: at,
          puff: up
            .clone()
            .add(new T.Vector3(0, 0.5, 0))
            .normalize(),
          own: 0.18,
          sway: 1,
          luck,
        },
      );
    }
  }
};

/** 刚长出来的铜红色 */
const COPPER: LeafInk = { deep: "#a9734f", main: "#dc9a70", light: "#f7c9a4" };
/** 蕨：几片羽状大叶从一点张开，弯着往外垂 */
export const fern: Asset = {
  id: "fern",
  name: "蕨",
  group: "plant",
  place: "point",
  span: 0.4,
  looks: 8,
  staging: { as: ["far", "near"], mood: ["valley", "wild", "ruin", "east"], wide: 0.4, most: 4 },
  knobs: [
    { t: "num", key: "fronds", name: "几片大叶", min: 4, max: 16, step: 1, at: 8, d: 0, roam: [6, 9] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.2,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.3, 0.6],
    },
    {
      t: "num",
      key: "reach",
      name: "伸多远",
      min: 0.15,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.24, 0.6],
    },
    {
      t: "num",
      key: "droop",
      name: "梢头往下垂",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.05, 1],
    },
    { t: "num", key: "lobes", name: "一边几个裂片", min: 4, max: 18, step: 1, at: 7, d: 0, roam: [5, 8] },
    {
      t: "num",
      key: "width",
      name: "大叶多宽",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.74, 1.36],
    },
    {
      t: "num",
      key: "plump",
      name: "裂片多胖",
      min: 0.5,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.68, 1.2],
    },
    { t: "num", key: "curls", name: "几根卷着的嫩芽", min: 0, max: 8, step: 1, at: 0, d: 0, roam: [0, 5] },
    { t: "tog", key: "copper", name: "新叶发红", at: false, roam: 0.3 },
    ...inkKnobs({ deep: "#3a8159", main: "#74b25a", light: "#bfe07a" }, [
      GREENS.cool,
      GREENS.dark,
      GREENS.fresh,
    ]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `fern|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 47 + 13),
            ink = inkOf(v),
            n = num(v, "fronds"),
            turn = r() * 6.28;
          for (let k = 0; k < n; k++) {
            /* 三分之一是里面立着的新叶，其余往外弯 */
            const inner = k % 3 === 2,
              a = turn + (k / n) * 6.283 + (r() - 0.5) * 0.35,
              far = num(v, "reach") * (inner ? r.of(0.42, 0.6) : r.of(0.86, 1.1)),
              y = num(v, "high") * (inner ? r.of(1.02, 1.18) : r.of(0.72, 0.92)),
              tip = y * (inner ? 1 : 1 - 0.55 * num(v, "droop")),
              twist = (r() - 0.5) * 0.5,
              spot = (d: number, h: number, w: number) =>
                new T.Vector3(Math.cos(a + w * twist) * d, h, Math.sin(a + w * twist) * d);
            frond(l.leafy, {
              path: [
                spot(0.015, 0, 0),
                spot(far * 0.2, y * 0.56, 0),
                spot(far * 0.56, y, 0.5),
                spot(far, tip, 1),
              ],
              lobes: Math.max(3, Math.round(num(v, "lobes") * (detail === 2 ? 0.6 : 1))),
              width: 0.175 * num(v, "width"),
              plump: num(v, "plump") * (detail === 2 ? 1.1 : 1),
              /* 红盖鳞毛蕨那样：里圈刚长出来的几片是铜红的 */
              ink: inner && on(v, "copper") ? COPPER : ink,
              lit: inner ? 0.92 : r.of(0.6, 0.82),
              detail,
              seed: i * 17 + k,
            });
          }
          /* 还没展开的嫩芽：立着的细杆，头上卷成一盘 */
          const curls = detail === 2 ? 0 : num(v, "curls");
          for (let k = 0; k < curls; k++) {
            const r = dice(i * 47 + k * 9 + 300),
              a = turn + 0.5 + k * 2.4 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = num(v, "high") * r.of(0.55, 0.95),
              R = 0.026 * r.of(0.85, 1.2),
              foot = out.clone().multiplyScalar(0.03 + 0.03 * k ** 0.5),
              neck = foot.clone().addScaledVector(out, 0.03).setY(y),
              coil = Array.from({ length: 9 }, (_, j) => {
                /* 往里越卷越小 */
                const b = Math.PI - j * 0.86,
                  w = R * (1 - j * 0.088);
                return neck
                  .clone()
                  .addScaledVector(out, R + Math.cos(b) * w)
                  .add(new T.Vector3(0, Math.sin(b) * w + 0.012, 0));
              });
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(neck, 0.5).addScaledVector(out, -0.008), neck, ...coil],
              radius: (t) => 0.0088 * (1 - 0.35 * t),
              low: ink.main,
              high: on(v, "copper") ? COPPER.light : ink.light,
              rows: detail ? 11 : 17,
              around: detail ? 3 : 4,
              luck: r(),
            });
          }
          /* 根上一圈深色小叶，把茎挡住 */
          if (detail < 2)
            whorl(
              l.leafy,
              {
                at: new T.Vector3(0, 0.03, 0),
                dir: new T.Vector3(0, 1, 0),
                lit: 0.12,
                size: 0.19,
                seed: i + 5,
              },
              {
                shape: {
                  outline: SHAPES.paddle,
                  length: 1,
                  half: 0.24,
                  rise: -0.1,
                  curl: 0.1,
                  rows: detail ? 3 : 5,
                },
                leaves: 8,
                open: 0.5,
                ink,
                puff: new T.Vector3(0, 1, 0),
                soft: true,
                sway: 0.8,
              },
            );
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.4, foot: 0.05, clear: 0, lush: -0.3, dark: 0.3 }),
};

export default fern;
