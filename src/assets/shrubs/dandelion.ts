import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, whorl, type Blade } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, GREENS } from "./common";

const UP = new T.Vector3(0, 1, 0);
type Head = { at: T.Vector3; dir: T.Vector3; size: number; luck: number; seed: number; detail: Detail };
import { egg, spun } from "./petals";
/** 黄花：三层细长的花瓣，外层摊平，里层立起来 */
const sun = (into: Leafy, h: Head, colour: string) => {
  const main = dye(colour),
    r = dice(h.seed),
    q = new T.Quaternion().setFromUnitVectors(UP, h.dir),
    layers: [number, number, number, number][] =
      h.detail === 2
        ? [[7, 0.2, 1, 0]]
        : [
            [13, 0.02, 1, 0],
            [11, 0.42, 0.82, 0.5],
            [7, 0.95, 0.55, 1],
          ];
  for (const [n, tilt, long, k] of layers)
    for (let j = 0; j < n; j++) {
      const a = ((j + k * 0.5 + (r() - 0.5) * 0.3) / n) * 6.283,
        t = tilt + (r() - 0.5) * 0.16,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        along = out.clone().multiplyScalar(Math.cos(t)).addScaledVector(UP, Math.sin(t)).applyQuaternion(q),
        face = UP.clone().multiplyScalar(Math.cos(t)).addScaledVector(out, -Math.sin(t)).applyQuaternion(q),
        shape: Blade = {
          outline: SHAPES.paddle,
          length: 1,
          half: h.detail === 2 ? 0.4 : 0.21,
          rise: 0.06,
          curl: 0.05,
          rows: h.detail ? 0 : 3,
          fold: 0.03,
        };
      blade(
        into,
        shape,
        {
          root: blend(main, dye("#e0a232"), 0.5 - 0.2 * k),
          tip: blend(main, dye("#fff0a0"), 0.2 + 0.3 * k),
        },
        facing(h.at, along, face, h.size * long * r.of(0.93, 1.07)),
        { hub: h.at, puff: h.dir.clone().add(UP).normalize(), own: 0.3, luck: h.luck, bloom: true },
      );
    }
};
/**
 * 绒球：里面一颗光滑的浅青灰的软球，外面浮着一把把细细的小白绒伞，缝里透着里面的颜色。
 * 伞的明暗跟着整颗球走，不各亮各的：看上去是一团绒，不是一片片拼起来的壳
 */
const clock = (into: Leafy, h: Head, colour: string) => {
  const r = dice(h.seed),
    white = dye(colour),
    /* 底下淡淡的青灰，像光穿过一层绒 */
    shade = blend(white, dye("#aebf97"), 0.5),
    hub: V3 = [h.at.x, h.at.y, h.at.z],
    tone = (y: number) => blend(shade, white, (h.detail === 2 ? 0.35 : 0.1) + 0.55 * smooth(-1, 0.75, y)),
    put = (d: T.Vector3, far: number, c: T.Color, t: number, aside?: T.Vector3) => {
      const m = d
          .clone()
          .add(new T.Vector3(0, 0.45, 0))
          .normalize(),
        p = h.at.clone().addScaledVector(d, far);
      if (aside) p.add(aside);
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c }, hub, 1, t, h.luck);
    },
    [around, rows] = [
      [14, 8],
      [10, 6],
      [8, 5],
    ][h.detail],
    R = h.size * [0.9, 0.92, 1][h.detail],
    ball = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: around }, (_, j) => {
        const a = (i / rows) * Math.PI,
          b = ((j + (i % 2) * 0.5) / around) * 6.2832,
          d = new T.Vector3(Math.cos(b) * Math.sin(a), Math.cos(a), Math.sin(b) * Math.sin(a));
        return put(d, R, tone(d.y), 0);
      }),
    );
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around,
        [a, b] = [ball[i], ball[i + 1]];
      if (i % 2) {
        if (i) into.tri(a[j], a[k], b[k]);
        if (i < rows - 1) into.tri(a[j], b[k], b[j]);
      } else {
        if (i) into.tri(a[j], a[k], b[j]);
        if (i < rows - 1) into.tri(a[k], b[k], b[j]);
      }
    }
  /* 小绒伞：一把就是几根细细的白绒从一点散开，浮在软球外面一点。正面看是一朵朵星星，边上看是一圈细毛 */
  const n = [84, 44, 0][h.detail],
    rays = h.detail ? 4 : 5;
  for (let k = 0; k < n; k++) {
    const y = 1 - ((k + 0.5) / n) * 2,
      a = k * 2.39996,
      e = Math.sqrt(1 - y * y),
      d = new T.Vector3(Math.cos(a) * e, y, Math.sin(a) * e),
      x = new T.Vector3()
        .crossVectors(d, Math.abs(y) > 0.9 ? new T.Vector3(1, 0, 0) : UP)
        .normalize()
        .applyAxisAngle(d, r() * 6.28),
      z = new T.Vector3().crossVectors(d, x),
      far = h.size * r.of(0.95, 1.0),
      pale = blend(tone(y), white, 0.62);
    for (let j = 0; j < rays; j++) {
      const b2 = ((j + r.of(-0.15, 0.15)) / rays) * 6.2832,
        way = x.clone().multiplyScalar(Math.cos(b2)).addScaledVector(z, Math.sin(b2)),
        side = new T.Vector3().crossVectors(d, way).multiplyScalar(h.size * (h.detail ? 0.055 : 0.036)),
        long = h.size * r.of(0.2, 0.28);
      into.tri(
        put(d, far, pale, 0.5, side),
        put(d, far, pale, 0.5, side.clone().negate()),
        put(d, far * 1.045, pale, 1, way.multiplyScalar(long)),
      );
    }
  }
};
/** 吹散了的绒球：剩一个麻麻的小圆头，边上还挂着三四把小伞，都偏在一边 */
const blown = (into: Leafy, h: Head, colour: string) => {
  const r = dice(h.seed),
    white = dye(colour),
    core = dye("#d9d0a4"),
    S = h.size;
  spun(into, {
    at: h.at,
    dir: h.dir,
    hub: h.at,
    luck: h.luck,
    line: egg(S * 0.52, S * 0.3, h.detail === 2 ? 2 : 4, 0.5),
    around: [8, 6, 4][h.detail],
    ink: (row) => blend(core, dye("#8fae62"), row < 2 ? 0.5 : 0),
  });
  if (h.detail === 2) return;
  const mid = h.at.clone().addScaledVector(h.dir, S * 0.26),
    side = r() * 6.28,
    lean = new T.Vector3(Math.cos(side), 0.5, Math.sin(side)).normalize();
  for (let k = 0; k < 5; k++) {
    const d = lean
        .clone()
        .add(new T.Vector3(r.of(-0.8, 0.8), r.of(-0.5, 0.8), r.of(-0.8, 0.8)))
        .normalize(),
      end = mid.clone().addScaledVector(d, S * 0.95),
      x = new T.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP).normalize(),
      z = new T.Vector3().crossVectors(d, x),
      n = d.clone().add(UP).normalize(),
      put = (p: T.Vector3, t: number, c: T.Color) =>
        into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, [h.at.x, h.at.y, h.at.z], 1, t, h.luck),
      thin = x.clone().multiplyScalar(S * 0.02);
    /* 一根细柄，顶上几根毛散成一把伞 */
    into.tri(put(mid.clone().add(thin), 0, core), put(mid.clone().sub(thin), 0, core), put(end, 0.6, white));
    for (let j = 0; j < 5; j++) {
      const b = (j / 5) * 6.2832 + r() * 0.4,
        way = x.clone().multiplyScalar(Math.cos(b)).addScaledVector(z, Math.sin(b)),
        wide = new T.Vector3().crossVectors(d, way).multiplyScalar(S * 0.05);
      into.tri(
        put(end.clone().add(wide), 0.6, white),
        put(end.clone().sub(wide), 0.6, white),
        put(
          end
            .clone()
            .addScaledVector(way, S * 0.34)
            .addScaledVector(d, S * 0.16),
          1,
          white,
        ),
      );
    }
  }
};
/** 锯齿长叶：两边一个个往回勾的齿 */
const toothed = (t: number) => {
  const wide = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, t ** 1.25 * 0.94 + 0.04)),
    tooth = (t * 4.4) % 1;
  return t > 0.86 ? wide * (1 - ((t - 0.86) / 0.14) ** 2) : wide * (0.62 + 0.38 * tooth);
};

/** 蒲公英：贴地一圈锯齿叶，几朵黄花，几个白绒球 */
export const dandelion: Asset = {
  id: "dandelion",
  name: "蒲公英",
  group: "plant",
  place: "point",
  span: 0.3,
  looks: 8,
  staging: { as: ["flower"], mood: ["farm", "valley", "wild", "village"], wide: 0.28, most: 5 },
  knobs: [
    { t: "num", key: "suns", name: "几朵黄花", min: 0, max: 10, step: 1, at: 4, d: 0, roam: [1, 6] },
    { t: "num", key: "clocks", name: "几个绒球", min: 0, max: 10, step: 1, at: 3, d: 0, roam: [0, 4] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.2,
      max: 0.7,
      step: 0.02,
      at: 0.4,
      u: "米",
      d: 2,
      roam: [0.28, 0.54],
    },
    {
      t: "num",
      key: "head",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    {
      t: "num",
      key: "ball",
      name: "绒球多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    { t: "num", key: "leaves", name: "几片叶子", min: 4, max: 20, step: 1, at: 11, d: 0, roam: [7, 14] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多长",
      min: 0.12,
      max: 0.5,
      step: 0.01,
      at: 0.28,
      u: "米",
      d: 2,
      roam: [0.2, 0.36],
    },
    { t: "num", key: "bald", name: "几个吹散的", min: 0, max: 6, step: 1, at: 0, d: 0, roam: [0, 3] },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 6, step: 1, at: 0, d: 0, roam: [0, 4] },
    {
      t: "col",
      key: "yellow",
      name: "黄花",
      at: "#f6cc42",
      roam: ["#f6cc42", "#f9dc62", "#f2b63e", "#f6cc42"],
    },
    { t: "col", key: "white", name: "绒球", at: "#fbf8ea" },
    ...inkKnobs({ deep: "#3f8a58", main: "#76b557", light: "#aed86c" }, [GREENS.cool, GREENS.fresh]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `dandelion|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 101 + 11),
            ink = inkOf(v),
            turn = r() * 6.28,
            suns = num(v, "suns"),
            clocks = num(v, "clocks"),
            bald = num(v, "bald"),
            buds = num(v, "buds"),
            all = suns + clocks + bald + buds;
          whorl(
            l.leafy,
            { at: new T.Vector3(0, 0.01, 0), dir: UP, lit: 0.7, size: num(v, "leaf"), seed: i + 3 },
            {
              shape: {
                outline: detail ? SHAPES.spindle : toothed,
                length: 1,
                half: 0.19,
                rise: -0.24,
                curl: 0.12,
                cup: 0.3,
                rows: [13, 5, 0][detail],
                fold: 0.05,
              },
              leaves: num(v, "leaves"),
              open: 0.5,
              ink,
              puff: UP,
              own: 0.45,
              soft: true,
            },
          );
          for (let k = 0; k < all; k++) {
            /* 绒球长得最高，先摆它；花散在四周，高高低低 */
            const fluff = k < clocks || k >= suns + clocks + buds,
              gone = k >= suns + clocks + buds,
              shut = !fluff && k >= suns + clocks,
              a = turn + k * 2.39996 + (r() - 0.5) * 0.5,
              d = (fluff ? r.of(0.06, 0.15) : r.of(0.1, 0.19)) * (0.6 + num(v, "high")),
              y = num(v, "high") * (fluff ? r.of(0.82, 1.06) : r.of(0.62, 0.86)),
              c = Math.cos(a),
              s = Math.sin(a),
              luck = r(),
              dir = new T.Vector3(c * (fluff ? 0.3 : 0.8), 1, s * (fluff ? 0.3 : 0.8)).normalize(),
              top = new T.Vector3(c * d, y, s * d);
            stalk(l.leafy, {
              path: [
                new T.Vector3(c * 0.015, 0, s * 0.015),
                new T.Vector3(c * d * 0.45, y * 0.55, s * d * 0.45),
                top,
              ],
              radius: () => 0.0055,
              low: ink.deep,
              high: fluff ? "#b9c98a" : ink.main,
              rows: [5, 3, 1][detail],
              around: detail ? 3 : 4,
              luck,
            });
            const head = { dir, luck, seed: i * 31 + k, detail };
            if (gone) blown(l.leafy, { ...head, at: top, size: 0.056 * num(v, "ball") }, str(v, "white"));
            else if (shut) {
              /* 合着的花苞：绿托顶上冒出一点黄 */
              const S = 0.036 * num(v, "head") ** 0.6;
              spun(l.leafy, {
                at: top.clone().addScaledVector(dir, -0.004),
                dir,
                hub: top,
                luck,
                line: egg(S * 1.7, S * 0.56, detail === 2 ? 3 : 5, 0.34),
                around: [8, 6, 4][detail],
                ink: (row, _a, up) =>
                  row > (detail === 2 ? 2 : 3)
                    ? blend(dye(str(v, "yellow")), dye("#fff0a0"), 0.3)
                    : blend(dye(ink.main), dye(ink.light), 0.3 + 0.4 * Math.max(0, up)),
              });
            } else if (fluff)
              clock(
                l.leafy,
                {
                  ...head,
                  at: top.clone().addScaledVector(dir, 0.01),
                  size: 0.056 * num(v, "ball") * r.of(0.9, 1.1),
                },
                str(v, "white"),
              );
            else {
              if (detail < 2)
                whorl(
                  l.leafy,
                  {
                    at: top.clone().addScaledVector(dir, -0.012),
                    dir,
                    lit: 0.5,
                    size: 0.03 * num(v, "head"),
                    seed: k + 9,
                  },
                  {
                    shape: {
                      outline: SHAPES.spindle,
                      length: 1,
                      half: 0.24,
                      rise: 0.1,
                      curl: 0,
                      rows: detail ? 0 : 3,
                    },
                    leaves: 5,
                    open: 0.6,
                    ink,
                    puff: dir,
                    luck,
                  },
                );
              sun(
                l.leafy,
                { ...head, at: top, size: 0.058 * num(v, "head") * r.of(0.88, 1.1) },
                str(v, "yellow"),
              );
            }
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.3, foot: 0.05, clear: 0, lush: -0.25, dark: 0.25 }),
};

export default dandelion;
