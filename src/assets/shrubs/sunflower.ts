import * as T from "three";
import { blend, dice, ink as dye, lump, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, toneOf, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, dyes, GREENS } from "./common";

import { egg, spun } from "./petals";
/** 花盘：两层黄瓣，中间一个鼓起来的褐色盘，盘边一圈深、中心一圈浅 */
const disc = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    petal: T.Color;
    heart: T.Color;
    petals: number;
    detail: Detail;
    luck: number;
    seed: number;
    /** 结了籽：花瓣干掉大半，只剩蜷着的几片，盘子鼓鼓的 */ old?: boolean;
  },
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    puff = o.dir
      .clone()
      .add(new T.Vector3(0, 0.7, 0))
      .normalize(),
    root = blend(o.petal, dye("#d98a2e"), 0.5),
    tip = o.old ? blend(o.petal, dye("#c9a25e"), 0.6) : blend(o.petal, dye("#fff2a8"), 0.3),
    R = o.size * (o.old ? 0.56 : 0.42),
    far = o.detail === 2,
    n = far ? Math.round(o.petals * 0.7) : o.petals;
  for (const layer of far ? [0] : [0, 1])
    for (let k = 0; k < n; k++) {
      const a = ((k + layer * 0.5 + (r() - 0.5) * 0.3) / n) * 6.283,
        t = (layer ? 0.3 : 0.06) + (r() - 0.5) * 0.24 + (o.old ? 0.7 : 0);
      if (o.old && (layer || k % 2)) continue;
      const out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        at = out
          .clone()
          .multiplyScalar(R * 0.8)
          .applyQuaternion(q)
          .add(o.at),
        along = out.clone().multiplyScalar(Math.cos(t)).setY(Math.sin(t)).applyQuaternion(q),
        face = out.clone().multiplyScalar(-Math.sin(t)).setY(Math.cos(t)).applyQuaternion(q),
        shape: Blade = {
          outline: SHAPES.spindle,
          length: 1,
          half: far ? 0.36 : 0.25,
          rise: -0.1,
          curl: 0.1,
          cup: 0.3,
          rows: [5, 3, 0][o.detail],
          fold: 0.03,
        },
        k2 = r.of(0.95, 1.05) * (layer ? 1.03 : 0.93);
      blade(
        into,
        shape,
        { root: root.clone().multiplyScalar(k2), tip: tip.clone().multiplyScalar(k2) },
        facing(at, along, face, o.size * (layer ? 0.62 : o.old ? 0.36 : 0.7) * r.of(0.9, 1.1)),
        { hub: o.at, puff, own: 0.35, luck: o.luck, bloom: true },
      );
    }
  const round = [14, 9, 6][o.detail],
    dark = blend(o.heart, dye("#4f3428"), 0.35),
    pale = blend(o.heart, dye("#c79a56"), 0.5),
    put = (w: number, y: number, a: number, c: T.Color) => {
      const p = new T.Vector3(Math.cos(a) * w * R, y * R, Math.sin(a) * w * R).applyQuaternion(q).add(o.at),
        m = new T.Vector3(Math.cos(a) * w * 0.7, 1, Math.sin(a) * w * 0.7)
          .applyQuaternion(q)
          .add(new T.Vector3(0, 0.3, 0))
          .normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c }, hub, 1, 0, o.luck);
    },
    rings = [
      [1.02, 0.06, dark],
      [0.9, 0.3, o.heart],
      [0.62, 0.42, dark],
      [0.56, 0.42, pale],
    ] as const,
    ids = (far ? [rings[0], rings[1]] : rings).map(([w, y, c]) =>
      Array.from({ length: round }, (_, k) => put(w, y, (k / round) * 6.283, c)),
    ),
    top = put(0, 0.46, 0, blend(pale, dye("#a5a35c"), 0.25)),
    last = ids[ids.length - 1];
  for (let k = 0; k < round; k++) {
    const j = (k + 1) % round;
    for (let i = 1; i < ids.length; i++) {
      into.tri(ids[i - 1][k], ids[i - 1][j], ids[i][k]);
      into.tri(ids[i - 1][j], ids[i][j], ids[i][k]);
    }
    into.tri(last[k], last[j], top);
  }
};

/** 向日葵：粗粗的直茎，心形大叶一片左一片右，顶上一个大花盘微微低着头，都朝着一个方向 */
export const sunflower: Asset = {
  id: "sunflower",
  name: "向日葵",
  group: "plant",
  place: "point",
  span: 0.4,
  looks: 8,
  plain: 40,
  styles: [
    { name: "一棵大的", values: { stems: 1, bloom: 1.5, high: 1.15, petals: 17, leaves: 7 }, wild: 8 },
    { name: "结了籽", values: { stems: 3, old: 1, nod: 0.75 }, wild: 52 },
  ],
  staging: { as: ["flower", "far"], mood: ["farm", "village", "garden", "coast"], wide: 0.34, most: 5 },
  knobs: [
    { t: "num", key: "stems", name: "几棵", min: 1, max: 9, step: 1, at: 3, d: 0, roam: [1, 4] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.45,
      max: 1.6,
      step: 0.05,
      at: 0.95,
      u: "米",
      d: 2,
      roam: [0.6, 1.36],
    },
    {
      t: "num",
      key: "bloom",
      name: "花盘多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.74, 1.4],
    },
    { t: "num", key: "petals", name: "一圈几片花瓣", min: 8, max: 22, step: 1, at: 13, d: 0, roam: [10, 18] },
    { t: "num", key: "nod", name: "低头多少", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: [0.25, 0.95] },
    { t: "num", key: "leaves", name: "一棵几片叶子", min: 2, max: 10, step: 1, at: 5, d: 0, roam: [3, 7] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.25],
    },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 6, step: 1, at: 0, d: 0, roam: [0, 3] },
    { t: "num", key: "old", name: "几棵结籽的", min: 0, max: 5, step: 1, at: 0, d: 0 },
    ...dyes(
      "bloom",
      [
        ["petal", "花瓣"],
        ["heart", "花盘"],
      ],
      ["#f7c63f", "#8a5b3c"],
      [
        /* 柠檬黄绿心、橙红、奶白 */
        ["#fbe36c", "#8d9650"],
        ["#e08548", "#6e4434"],
        ["#fbeec2", "#93683f"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#3f8557", main: "#70ae58", light: "#b2d56f" }, [GREENS.cool]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `sunflower|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 131 + 17),
            ink = inkOf(v),
            n = num(v, "stems"),
            turn = r() * 6.28,
            far = detail === 2,
            shape: Blade = {
              outline: SHAPES.ovate,
              length: 1,
              half: 0.37,
              rise: -0.62,
              curl: 0.2,
              cup: 0.02,
              rows: [7, 4, 0][detail],
              nicks: detail ? 0 : 0.6,
              fold: 0.035,
            };
          for (let k = 0; k < n; k++) {
            const a = turn + k * 2.39996,
              d = n > 1 ? 0.15 * Math.sqrt((k + 0.4) / Math.min(n, 4)) : 0,
              /* 第一棵最高，花盘错开高低才不会挤在一起 */
              y = num(v, "high") * (k ? r.of(0.62, 0.88) : 1),
              size = 0.15 * num(v, "bloom") * (k ? r.of(0.8, 0.96) : 1.04),
              nod = num(v, "nod") * (k >= n - num(v, "old") ? 1.3 : 1),
              /* 都朝着 +z 这一边，各歪一点 */
              look = r.of(-0.5, 0.5),
              dir = new T.Vector3(
                Math.sin(look) * (0.35 + nod),
                1.05 - nod * 0.75,
                Math.cos(look) * (0.35 + nod),
              ).normalize(),
              foot = new T.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d),
              top = foot
                .clone()
                .add(new T.Vector3(Math.cos(a) * d * 0.4, y - size * 0.5, Math.sin(a) * d * 0.4)),
              luck = r(),
              curve = stalk(l.leafy, {
                path: [
                  foot,
                  foot
                    .clone()
                    .lerp(top, 0.5)
                    .add(new T.Vector3(r.of(0.02, 0.05) * (k % 2 ? 1 : -1), 0, -0.02)),
                  top.clone().add(new T.Vector3(0, -0.03, -0.012)),
                  top.clone().addScaledVector(dir, 0.004),
                ],
                radius: () => 0.0145,
                low: ink.deep,
                high: ink.main,
                rows: [9, 5, 2][detail],
                around: [6, 4, 3][detail],
                luck,
              }),
              leaves = Math.round(num(v, "leaves") * (far ? 0.7 : 1));
            disc(l.leafy, {
              at: top.clone().addScaledVector(dir, 0.012),
              dir,
              size,
              petal: dye(str(v, "petal")),
              heart: dye(str(v, "heart")),
              petals: num(v, "petals"),
              detail,
              luck,
              seed: i * 37 + k,
              old: k >= n - num(v, "old"),
            });
            if (!far)
              whorl(
                l.leafy,
                { at: top, dir, lit: 0.4, size: size * 0.52, seed: i * 7 + k },
                {
                  shape: { outline: SHAPES.paddle, length: 1, half: 0.3, rise: 0.05, curl: 0, rows: 3 },
                  leaves: 8,
                  open: 0.95,
                  ink,
                  puff: dir,
                  luck,
                },
              );
            for (let j = 0; j < leaves; j++) {
              const t = 0.2 + (0.62 * (j + 0.3)) / leaves,
                b = a + j * 2.55 + r.of(-0.3, 0.3),
                out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
                at = curve.getPointAt(t),
                up = 0.2 + 0.2 * t,
                along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
                face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
                joint = at.clone().addScaledVector(along, 0.045);
              if (!far)
                stalk(l.leafy, {
                  path: [at, at.clone().addScaledVector(along, 0.025), joint],
                  radius: () => 0.005,
                  low: ink.main,
                  high: ink.main,
                  rows: 1,
                  around: 3,
                  luck,
                });
              blade(
                l.leafy,
                shape,
                toneOf(ink, 0.4 + 0.4 * t, r),
                facing(
                  far ? at : joint,
                  along,
                  face,
                  0.26 * num(v, "leaf") * (1.12 - 0.42 * t) * r.of(0.9, 1.1),
                ),
                { hub: at, puff: new T.Vector3(out.x * 0.5, 0.9, out.z * 0.5).normalize(), own: 0.2, luck },
              );
            }
          }
          /* 还没开的：绿萼抱成一个圆球，尖上露一点黄 */
          const buds = num(v, "buds");
          for (let k = 0; k < buds; k++) {
            const r = dice(i * 131 + k * 19 + 500),
              a = turn + 1.2 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = num(v, "high") * r.of(0.42, 0.62),
              S = 0.062 * num(v, "bloom") ** 0.5,
              foot = out.clone().multiplyScalar(0.05 + 0.03 * k),
              top = out
                .clone()
                .multiplyScalar(0.13 + 0.03 * k)
                .setY(y),
              dir = new T.Vector3(out.x * 0.35, 1, out.z * 0.35).normalize(),
              luck = r();
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(top, 0.55), top],
              radius: () => 0.0085,
              low: ink.deep,
              high: ink.main,
              rows: [5, 3, 1][detail],
              around: [5, 4, 3][detail],
              luck,
            });
            spun(l.leafy, {
              at: top.clone().addScaledVector(dir, -0.006),
              dir,
              hub: top,
              luck,
              line: egg(S * 1.25, S * 0.62, far ? 3 : 5, 0.4),
              around: [9, 6, 4][detail],
              frill: (row, b) => (!detail && row === 3 ? [1 + 0.12 * Math.cos(b * 9), 0] : [1, 0]),
              ink: (row, _b, up) =>
                row > (far ? 2 : 3)
                  ? blend(dye(str(v, "petal")), dye(ink.light), 0.25)
                  : blend(dye(ink.main), dye(ink.light), 0.25 + 0.5 * Math.max(0, up)),
            });
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) =>
    settle(site, {
      kinds: BEDS,
      span: 0.4,
      foot: 0.12,
      clear: 0,
      lush: -0.3,
      dark: 0.35,
      stem: { r: 0.04, top: 0.7 },
    }),
};

export default sunflower;
