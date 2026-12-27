import * as T from "three";
import { blend, dice, ink as dye, lump, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { footlings, outward, pith, puffAt, stalk } from "./arrange";
import { SHAPES, whorl, type Blade } from "./blade";
import { BEDS, FOOT, inkKnobs, inkOf, kinds, pit, settle, dyes, GREENS } from "./common";

import { cluster, cone } from "./cluster";
/** 一大朵：半个多球面上挤满四瓣小花，颜色从一边慢慢变到另一边 */
const mophead = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    florets: number;
    a: T.Color;
    b: T.Color;
    mix: number;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    n = Math.round(o.florets * [1, 0.55, 0.2][o.detail]),
    side = r() * 6.28,
    pale = dye("#fffaf0"),
    put = (p: T.Vector3, d: T.Vector3, c: T.Color, t: number) => {
      const m = d
        .clone()
        .add(new T.Vector3(0, 0.4, 0))
        .normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c }, hub, 0.8, t, o.luck);
    };
  /* 花缝里看见的是更深一点的花色，不是叶子 */
  pith(
    into,
    { at: o.at, radius: o.size * 0.86, high: o.size * 0.76 },
    1,
    "#" + blend(o.a, o.b, o.mix).multiplyScalar(0.9).getHexString(),
    o.detail > 0,
    0.8,
  );
  for (let k = 0; k < n; k++) {
    const y = 1 - ((k + 0.4) / n) * 1.45,
      a = k * 2.39996,
      e = Math.sqrt(1 - y * y),
      d = new T.Vector3(Math.cos(a) * e, y, Math.sin(a) * e).applyQuaternion(q),
      x = new T.Vector3()
        .crossVectors(d, Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
        .normalize(),
      z = new T.Vector3().crossVectors(d, x),
      wide = o.size * r.of(0.34, 0.44) * [1, 1.35, 2.15][o.detail] * Math.sqrt(46 / o.florets),
      turn = r() * 6.28,
      at = o.at
        .clone()
        .addScaledVector(d, o.size * r.of(0.95, 1.05))
        .setY(o.at.y + d.y * o.size * 0.9),
      /* 一朵一个主色，朝一边慢慢偏过去 */
      hue = Math.min(1, Math.max(0, o.mix + 0.34 * Math.cos(a - side) * e + r.of(-0.14, 0.14))),
      c = blend(o.a, o.b, hue).multiplyScalar((0.86 + 0.18 * (y + 0.45)) * r.of(0.95, 1.05)),
      rim = blend(c, pale, 0.22),
      mid = put(at.clone().addScaledVector(d, -wide * 0.12), d, blend(c, dye("#f6efc0"), 0.4), 0.5),
      on = (b: number, w: number, up: number, col: T.Color) =>
        put(
          at
            .clone()
            .addScaledVector(x, Math.cos(b) * w)
            .addScaledVector(z, Math.sin(b) * w)
            .addScaledVector(d, up),
          d,
          col,
          1,
        );
    for (let j = 0; j < 4; j++) {
      const b = turn + (j / 4) * 6.283,
        [s1, tip, s2] = [
          on(b - 0.52, wide * 0.8, 0, c),
          on(b, wide, wide * 0.1, rim),
          on(b + 0.52, wide * 0.8, 0, c),
        ];
      into.tri(mid, s1, tip);
      into.tri(mid, tip, s2);
    }
  }
};

/** 平顶的一朵：中间一片细碎的小珠子，外面稀稀地围一圈大花 */
const lacecap = (into: Leafy, o: Parameters<typeof mophead>[1]) => {
  const r = dice(o.seed),
    far = o.detail === 2,
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    pale = dye("#fffaf0"),
    R = o.size * 1.25,
    heart = blend(o.a, o.b, o.mix).multiplyScalar(0.86),
    top = o.at.clone().addScaledVector(o.dir, o.size * 0.5),
    put = (x: number, y: number, z: number, c: T.Color, t = 0.4) => {
      const p = new T.Vector3(x, y, z).applyQuaternion(q).add(top),
        m = new T.Vector3(x / R, 1, z / R).applyQuaternion(q).normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c, side: 1.9 }, hub, 0.8, t, o.luck);
    };
  /* 垫着的浅盘 */
  const n = far ? 6 : 10,
    mid = put(0, R * 0.16, 0, heart),
    rim = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * 6.2832;
      return put(Math.cos(a) * R * 0.72, 0, Math.sin(a) * R * 0.72, blend(heart, dye("#5f8a5c"), 0.3));
    });
  for (let k = 0; k < n; k++) into.tri(mid, rim[(k + 1) % n], rim[k]);
  /* 小珠子：一粒四个面 */
  const beads = [34, 16, 0][o.detail];
  for (let k = 0; k < beads; k++) {
    const d = R * 0.66 * Math.sqrt((k + 0.4) / beads),
      a = k * 2.39996,
      [x, z] = [Math.cos(a) * d, Math.sin(a) * d],
      y = R * 0.16 * (1 - (d / R / 0.72) ** 2) + R * 0.02,
      s = R * r.of(0.07, 0.1) * (o.detail ? 1.4 : 1),
      c = blend(blend(o.a, o.b, Math.min(1, Math.max(0, o.mix + r.of(-0.4, 0.4)))), pale, r.of(0, 0.35)),
      tip = put(x, y + s * 1.5, z, blend(c, pale, 0.3)),
      base = [0, 1, 2, 3].map((j) => put(x + Math.cos(j * 1.57) * s, y, z + Math.sin(j * 1.57) * s, c));
    for (let j = 0; j < 4; j++) into.tri(tip, base[(j + 1) % 4], base[j]);
  }
  /* 外圈的大花：四个圆瓣摊平 */
  const m = far ? 5 : 8;
  for (let k = 0; k < m; k++) {
    const a = ((k + r.of(-0.12, 0.12)) / m) * 6.2832,
      [x, z] = [Math.cos(a) * R, Math.sin(a) * R],
      wide = R * r.of(0.3, 0.38) * (far ? 1.35 : 1),
      turn = r() * 1.57,
      c = blend(blend(o.a, o.b, Math.min(1, Math.max(0, o.mix + r.of(-0.2, 0.2)))), pale, 0.28),
      y = R * r.of(-0.02, 0.08),
      eye = put(x, y + wide * 0.04, z, blend(c, heart, 0.45), 0.5);
    for (let j = 0; j < 4; j++) {
      const b = turn + j * 1.5708,
        on = (w: number, up: number, da: number, ink: T.Color) =>
          put(x + Math.cos(b + da) * w, y + up, z + Math.sin(b + da) * w, ink, 1);
      if (far) {
        into.tri(eye, on(wide, 0, 0.55, c), on(wide, 0, -0.55, c));
        continue;
      }
      const ids = [
        on(wide * 0.72, 0, 0.66, c),
        on(wide * 1.02, wide * 0.1, 0.3, blend(c, pale, 0.3)),
        on(wide * 1.02, wide * 0.1, -0.3, blend(c, pale, 0.3)),
        on(wide * 0.72, 0, -0.66, c),
      ];
      for (let h = 0; h < 3; h++) into.tri(eye, ids[h], ids[h + 1]);
    }
  }
};

/** 绣球：宽宽的大叶托着几个圆滚滚的花球 */
export const hydrangea: Asset = {
  id: "hydrangea",
  name: "绣球",
  group: "plant",
  place: "point",
  span: 0.42,
  looks: 8,
  plain: 50,
  styles: [
    { name: "圆锥", values: { form: "cone", mix: 0.5 }, wild: 15 },
    { name: "平顶", values: { form: "lace", heads: 6 }, wild: 35 },
  ],
  staging: {
    as: ["flower", "near", "far"],
    mood: ["garden", "village", "east", "valley", "town"],
    wide: 0.42,
    most: 5,
  },
  knobs: [
    { t: "num", key: "heads", name: "几个花球", min: 1, max: 14, step: 1, at: 7, d: 0, roam: [3, 10] },
    {
      t: "num",
      key: "ball",
      name: "花球多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.32],
    },
    { t: "num", key: "florets", name: "一球几朵小花", min: 20, max: 70, step: 1, at: 42, d: 0 },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.34,
      max: 0.9,
      step: 0.02,
      at: 0.54,
      u: "米",
      d: 2,
      roam: [0.42, 0.7],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.16,
      max: 0.5,
      step: 0.02,
      at: 0.28,
      u: "米",
      d: 2,
      roam: [0.2, 0.36],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.84, 1.25],
    },
    { t: "num", key: "mix", name: "偏第二种颜色", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0, 0.9] },
    {
      t: "sel",
      key: "form",
      name: "花开成什么样",
      at: "ball",
      options: [
        ["ball", "圆球"],
        ["lace", "平顶"],
        ["cone", "圆锥"],
      ],
    },
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花"],
      ],
      ["#86a4e4", "#d79fdc"],
      [
        /* 粉和奶粉、绿和白、深蓝和天蓝、玫红和藕紫、白和粉 */
        ["#ee9cbb", "#f9d3dd"],
        ["#c6dc93", "#fbf8e4"],
        ["#6d84d6", "#a5c8ee"],
        ["#d9709e", "#c79be0"],
        ["#fdf6ea", "#f6c3cf"],
      ],
    ),
    ...inkKnobs({ deep: "#38805e", main: "#62a45e", light: "#a7cf74" }, [GREENS.dark, GREENS.cool]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `hydrangea|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 127 + 5),
            far = detail === 2,
            ink = inkOf(v),
            W = num(v, "wide"),
            H = num(v, "high"),
            size = 0.092 * num(v, "ball"),
            mid = new T.Vector3(0, H * 0.3, 0),
            turn = r() * 6.28,
            n = num(v, "heads"),
            shape: Blade = {
              outline: SHAPES.ovate,
              length: 1,
              half: 0.4,
              rise: -0.26,
              curl: 0.12,
              cup: 0.04,
              rows: [6, 4, 0][detail],
              nicks: detail ? 0 : 0.8,
              fold: 0.03,
            },
            puff = (p: T.Vector3) => puffAt(p, mid, 0.9, 0.4);
          pith(
            l.leafy,
            { at: new T.Vector3(0, H * 0.16, 0), radius: W * 0.66, high: H * 0.36 },
            1,
            pit(ink),
            far,
            0.4,
          );
          for (let k = 0; k < n; k++) {
            const q = n > 1 ? Math.sqrt((k + 0.1) / n) : 0,
              a = turn + k * 2.39996 + (r() - 0.5) * 0.4,
              c = Math.cos(a),
              s = Math.sin(a),
              d = W * q * 1.02,
              big = size * r.of(0.84, 1.12) * (1.06 - 0.16 * q),
              at = new T.Vector3(c * d, H * (1 - 0.46 * q ** 1.7) * r.of(0.95, 1.05) - big * 0.6, s * d),
              dir = new T.Vector3(c * q * 0.95, 1, s * q * 0.95).normalize(),
              luck = r();
            stalk(l.leafy, {
              path: [
                new T.Vector3(c * d * 0.3, 0, s * d * 0.3),
                new T.Vector3(c * d * 0.75, at.y * 0.6, s * d * 0.75),
                at,
              ],
              radius: () => 0.008,
              low: ink.deep,
              high: ink.main,
              rows: far ? 1 : 3,
              around: 3,
              sway: 0.8,
              luck,
            });
            const form = str(v, "form");
            if (form === "cone") {
              /* 圆锥绣球：一座尖尖的花塔，底下的先变色 */
              const [one, two] = [dye(str(v, "one")), dye(str(v, "two"))],
                m = num(v, "mix");
              cluster(l.leafy, {
                at: at.clone().addScaledVector(dir, -big * 0.9),
                dir,
                long: big * 3,
                fat: cone(big * 0.86, 0.16),
                florets: num(v, "florets") * 0.8,
                size: big * 0.34,
                core: 0.12,
                ink: (t, luck) => blend(two, one, Math.min(1, Math.max(0, t * 0.9 + m - 0.5 + luck * 0.3))),
                detail,
                sway: 0.8,
                luck,
                seed: i * 41 + k,
              });
            } else
              (form === "lace" ? lacecap : mophead)(l.leafy, {
                at,
                dir,
                size: big,
                florets: num(v, "florets"),
                a: dye(str(v, "one")),
                b: dye(str(v, "two")),
                mix: Math.min(1, Math.max(0, num(v, "mix") + r.of(-0.28, 0.28))),
                detail,
                luck,
                seed: i * 41 + k,
              });
            /* 花球底下托一圈大叶 */
            const base = at.clone().addScaledVector(dir, -big * 0.98);
            whorl(
              l.leafy,
              {
                at: base,
                dir,
                lit: 0.62 - 0.16 * q,
                size: 0.2 * num(v, "leaf") * r.of(0.9, 1.1),
                seed: i * 23 + k,
              },
              {
                shape,
                leaves: far ? 4 : 5,
                open: 0.98,
                ink,
                puff: puff(base),
                sway: 0.8,
                luck,
                out: outward(base),
              },
            );
          }
          /* 下面再围一圈，垂到脚边 */
          const low = far ? 6 : 13;
          for (let k = 0; k < low; k++) {
            const a = turn + ((k + r() * 0.4) / low) * 6.283,
              /* 一高一低两圈，把花和花之间的空当填上 */
              up = k % 2,
              d = W * (up ? 0.62 : 0.84),
              at = new T.Vector3(
                Math.cos(a) * d,
                H * (up ? r.of(0.42, 0.54) : r.of(0.18, 0.3)),
                Math.sin(a) * d,
              );
            whorl(
              l.leafy,
              {
                at,
                dir: new T.Vector3(Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1).normalize(),
                lit: up ? 0.4 : 0.2,
                size: 0.19 * num(v, "leaf"),
                seed: i * 29 + k,
              },
              { shape, leaves: 4, open: 0.95, ink, puff: puff(at), sway: 0.5, out: outward(at) },
            );
          }
          footlings(l.leafy, {
            radius: W * 1.3,
            count: far ? 4 : 11,
            size: 0.1,
            ink: FOOT,
            under: ink,
            seed: i * 5 + 2,
            rows: far ? 0 : detail ? 3 : 4,
          });
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site, v) =>
    settle(site, {
      kinds: BEDS,
      span: 0.42,
      foot: num(v, "wide") * 1.02,
      bare: 0.05,
      lush: -0.5,
      stem: { r: 0.06, top: num(v, "high") * 0.7 },
    }),
};

export default hydrangea;
