import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { stalk } from "../shrubs/arrange";
import { egg, petals, spun } from "../shrubs/petals";

const SPAN = 0.4,
  LOOKS = 4,
  /** 茎往水里伸多深，正好没进河床 */ ROOT = -0.34,
  UP = new T.Vector3(0, 1, 0);
const green = (v: Values) => {
  const main = ink(str(v, "leaf"));
  return {
    main,
    rim: ink(str(v, "rim")),
    dark: blend(main, ink("#2f7458"), 0.45),
    stem: "#" + blend(main, ink("#cfe08f"), 0.25).getHexString(),
    low: "#" + blend(main, ink("#2f7458"), 0.5).getHexString(),
  };
};
/**
 * 一片荷叶：圆盾，叶心凹下去，边上一起一伏，叶脉从心里散出去。
 * 浮着的平一点、缺一个口；立着的翻得厉害
 */
const shield = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    /** 叶心凹多深、边上翻多高，占半径几成 */ dip: number;
    wave: number;
    /** 缺口的一半，弧度 */ notch: number;
    c: ReturnType<typeof green>;
    detail: Detail;
    sway: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    n = [26, 16, 9][o.detail],
    rings = [
      [0.3, 0.62, 0.9, 1],
      [0.5, 0.92, 1],
      [0.7, 1],
    ][o.detail],
    veins = 10,
    q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    phase = r() * 6.28,
    luck = r(),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    put = (k: number, a: number) => {
      const edge = 1 + 0.035 * Math.sin(a * 3 + phase) + 0.02 * Math.sin(a * 5 - phase),
        /* 心里一个浅坑，中间平，靠边再垂下去一点、皱起来 */
        y =
          -o.dip * (1 - smooth(0, 0.42, k)) * 0.9 -
          0.12 * smooth(0.6, 1, k) * (o.sway ? 1 : 0) +
          o.wave * smooth(0.45, 1, k) * Math.sin(a * 4 + phase),
        p = new T.Vector3(Math.cos(a) * k * edge, y, Math.sin(a) * k * edge)
          .multiplyScalar(o.size)
          .applyQuaternion(q)
          .add(o.at),
        m = new T.Vector3(Math.cos(a) * 0.25 * k, 1, Math.sin(a) * 0.25 * k).applyQuaternion(q).normalize(),
        line = Math.abs((((a / 6.2832) * veins + 10) % 1) - 0.5) * 2,
        body = blend(
          blend(o.c.dark, o.c.main, smooth(0, 0.55, k)),
          o.c.rim,
          line ** 6 * 0.34 + 0.24 * smooth(0.55, 0.95, k) + (k === 1 ? 0.45 : 0),
        );
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: body }, hub, o.sway, k * 0.3, luck);
    },
    span = Math.PI * 2 - o.notch * 2,
    closed = !o.notch,
    count = closed ? n : n + 1,
    mid = put(0, 0),
    rows = rings.map((k) =>
      Array.from({ length: count }, (_, j) => put(k, phase + o.notch + (j / n) * span)),
    );
  for (let j = 0; j < n; j++) {
    const k = closed ? (j + 1) % n : j + 1;
    into.tri(mid, rows[0][k], rows[0][j]);
    for (let i = 0; i + 1 < rows.length; i++) {
      into.tri(rows[i][j], rows[i][k], rows[i + 1][j]);
      into.tri(rows[i][k], rows[i + 1][k], rows[i + 1][j]);
    }
  }
};
/** 从水底直直上来的茎 */
const stem = (into: Leafy, v: Values, top: T.Vector3, detail: Detail, luck: number, fat = 0.0085) => {
  const c = green(v);
  stalk(into, {
    path: [
      new T.Vector3(0, ROOT, 0),
      new T.Vector3(top.x * 0.1, top.y * 0.35, top.z * 0.1),
      new T.Vector3(top.x * 0.55, top.y * 0.75, top.z * 0.55),
      top,
    ],
    radius: () => fat,
    low: c.low,
    high: c.stem,
    rows: [7, 5, 2][detail],
    around: [6, 4, 3][detail],
    luck,
  });
};
/** 盛开的荷花：外面一圈摊平，里面两圈立着，尖头粉、根上白，中间一只小莲蓬 */
const flower = (
  into: Leafy,
  v: Values,
  top: T.Vector3,
  dir: T.Vector3,
  detail: Detail,
  luck: number,
  seed: number,
) => {
  const S = 0.15 * num(v, "bloom"),
    r = dice(seed),
    tip = ink(str(v, "petal")),
    root = blend(ink("#fffaf0"), tip, 0.16),
    deep = blend(tip, ink("#c4517c"), 0.32),
    turn = r() * 6.28,
    rounds: [count: number, far: number, high: number, tone: number][] =
      detail === 2
        ? [
            [7, 0.98, 0.3, 0],
            [5, 0.5, 0.82, 0.5],
          ]
        : [
            [8, 1.02, 0.2, 0],
            [8, 0.8, 0.62, 0.35],
            [6, 0.46, 0.86, 0.7],
          ];
  rounds.forEach(([count, far, high, inner], k) =>
    petals(into, {
      at: top,
      dir,
      hub: top,
      luck,
      turn: turn + k * 0.42,
      count,
      side: (t) => [
        S * (0.1 + far * Math.sin(Math.min(1.5708, t * 1.75)) * (1 - 0.1 * inner * smooth(0.6, 1, t))),
        S * (0.04 + high * t ** 1.35 + 0.1 * smooth(0.7, 1, t)),
      ],
      /* 肚子宽，收成一个尖 */
      wide: (t) =>
        S * 0.35 * (t < 0.5 ? 0.4 + 0.6 * Math.sin(Math.PI * t) : (1 - ((t - 0.5) / 0.5) ** 2) ** 0.8),
      wrap: 0.35,
      cup: 0.42,
      ink: (t, s) =>
        blend(
          blend(root, tip, smooth(0.18, 0.92, t) * (0.82 + 0.18 * Math.abs(s))),
          deep,
          (1 - inner) * 0.16 + smooth(0.86, 1, t) * 0.3,
        ),
      rows: [6, 4, 3][detail],
      cols: 2,
      loose: 0.14,
      own: 0.5,
      seed: seed + k,
    }),
  );
  pod(into, top.clone().addScaledVector(dir, S * 0.06), dir, S * 0.24, "#e6c552", detail, luck, top);
};
/** 莲蓬：上宽下窄的一只杯子，平顶上几个小坑 */
const pod = (
  into: Leafy,
  at: T.Vector3,
  dir: T.Vector3,
  R: number,
  colour: string,
  detail: Detail,
  luck: number,
  hub = at,
) => {
  const c = ink(colour),
    deep = blend(c, ink("#5f8a4c"), 0.4),
    light = blend(c, ink("#fbf3b8"), 0.4),
    around = [12, 8, 5][detail];
  spun(into, {
    at,
    dir,
    hub,
    luck,
    line: [
      [R * 0.26, 0],
      [R * 0.86, R * 0.86],
      [R * 1.02, R * 1.12],
      [R * 0.9, R * 1.24],
      [0, R * 1.22],
    ],
    around,
    ink: (i) => (i < 1 ? deep.clone() : i < 3 ? blend(deep, c, i * 0.42) : light.clone()),
  });
  if (detail) return;
  const q = new T.Quaternion().setFromUnitVectors(UP, dir),
    hole = blend(deep, ink("#4f6b45"), 0.4);
  for (let k = 0; k < 7; k++) {
    const a = k * 1.0472,
      d = k < 6 ? R * 0.56 : 0;
    spun(into, {
      at: new T.Vector3(Math.cos(a) * d, R * 1.235, Math.sin(a) * d).applyQuaternion(q).add(at),
      dir,
      hub,
      luck,
      line: [
        [R * 0.15, 0],
        [0, R * 0.05],
      ],
      around: 5,
      ink: () => hole.clone(),
    });
  }
};
/** 往一边微微歪的头 */
const leaning = (seed: number, most: number) => {
  const r = dice(seed),
    a = r() * 6.28;
  return new T.Vector3(Math.cos(a) * most, 1, Math.sin(a) * most).normalize();
};

/** 荷花：浮叶贴着水面，立叶高高撑起来，开着的花、花苞和莲蓬从中间探出头 */
export const lotus: Asset = {
  id: "lotus",
  name: "荷花",
  group: "water",
  place: "point",
  span: SPAN,
  wet: true,
  knobs: [
    { t: "num", key: "stands", name: "几片立叶", min: 0, max: 12, step: 1, at: 4, d: 0, roam: [1.6, 6.6] },
    { t: "num", key: "floats", name: "几片浮叶", min: 0, max: 12, step: 1, at: 4, d: 0, roam: [0.6, 6.4] },
    {
      t: "num",
      key: "leafs",
      name: "叶子多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.3],
    },
    {
      t: "num",
      key: "high",
      name: "立叶多高",
      min: 0.1,
      max: 0.8,
      step: 0.02,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.2, 0.48],
    },
    { t: "num", key: "blooms", name: "几朵开的花", min: 0, max: 8, step: 1, at: 2, d: 0, roam: [-0.2, 3.6] },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 8, step: 1, at: 1, d: 0, roam: [-0.4, 3.2] },
    { t: "num", key: "pods", name: "几只莲蓬", min: 0, max: 6, step: 1, at: 1, d: 0, roam: [-0.4, 3.2] },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "num",
      key: "spread",
      name: "散多开",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "col",
      key: "petal",
      name: "花瓣",
      at: "#f29bb4",
      roam: ["#f29bb4", "#f29bb4", "#fbe7dc", "#e77f9c", "#f6dd9c"],
    },
    {
      t: "col",
      key: "leaf",
      name: "叶子",
      at: "#74b37a",
      roam: ["#74b37a", "#74b37a", "#62a583", "#8fba66"],
      tie: "leaf",
    },
    {
      t: "col",
      key: "rim",
      name: "叶边和叶脉",
      at: "#b6db94",
      roam: ["#b6db94", "#b6db94", "#a6d8a8", "#cfe08c"],
      tie: "leaf",
    },
  ],
  staging: { as: ["water"], mood: ["garden", "east", "valley"], wide: 0.45, most: 2 },
  pieces: (v) => {
    const key = JSON.stringify(v),
      make = (tag: string, build: (into: Leafy, i: number, detail: Detail) => void): Piece[] =>
        Array.from({ length: LOOKS }, (_, i) => ({
          key: `lotus|${tag}${i}|${key}`,
          make(detail) {
            const l = lump();
            build(l.leafy, i, detail);
            return l;
          },
        })),
      size = 0.2 * num(v, "leafs"),
      high = num(v, "high"),
      c = green(v);
    return [
      ...make("浮", (into, i, detail) =>
        shield(into, {
          at: new T.Vector3(0, 0.012, 0),
          dir: UP,
          size: size * 0.82,
          dip: 0.02,
          wave: 0.022,
          notch: 0.26,
          c,
          detail,
          sway: 0,
          seed: i + 3,
        }),
      ),
      ...make("立", (into, i, detail) => {
        const r = dice(i * 11 + 5),
          a = r() * 6.28,
          top = new T.Vector3(Math.cos(a) * 0.05, high * r.of(0.8, 1.12), Math.sin(a) * 0.05);
        stem(into, v, top, detail, 0.3 + i * 0.1);
        shield(into, {
          at: top.clone().add(new T.Vector3(0, size * 0.12, 0)),
          dir: leaning(i * 7 + 1, 0.3),
          size: size * r.of(0.92, 1.12),
          dip: 0.13,
          wave: 0.075,
          notch: 0,
          c,
          detail,
          sway: 1,
          seed: i + 13,
        });
      }),
      ...make("花", (into, i, detail) => {
        const r = dice(i * 17 + 9),
          dir = leaning(i * 5 + 2, 0.22),
          top = new T.Vector3(dir.x * 0.1, high * r.of(1.08, 1.32) + 0.06, dir.z * 0.1);
        stem(into, v, top, detail, 0.5 + i * 0.1, 0.0095);
        flower(into, v, top, dir, detail, 0.5 + i * 0.1, i * 31 + 7);
      }),
      ...make("苞", (into, i, detail) => {
        const r = dice(i * 19 + 3),
          dir = leaning(i * 3 + 4, 0.14),
          S = 0.15 * num(v, "bloom"),
          top = new T.Vector3(dir.x * 0.06, high * r.of(1.24, 1.5) + 0.06, dir.z * 0.06),
          tip = ink(str(v, "petal")),
          pale = blend(tip, ink("#fff6ee"), 0.55);
        stem(into, v, top, detail, 0.7, 0.0085);
        spun(into, {
          at: top,
          dir,
          hub: top,
          luck: 0.7,
          line: egg(S * 0.95, S * 0.3, detail === 2 ? 3 : 6, 0.38),
          around: [9, 6, 4][detail],
          ink: (row, a) =>
            row < (detail === 2 ? 1 : 2)
              ? blend(c.main, pale, 0.25)
              : blend(pale, tip, smooth(1, detail === 2 ? 3 : 6, row) * 0.9 + 0.12 * Math.sin(a * 3)),
        });
      }),
      ...make("莲", (into, i, detail) => {
        const r = dice(i * 23 + 6),
          dir = leaning(i * 9 + 5, 0.3),
          top = new T.Vector3(dir.x * 0.08, high * r.of(1.02, 1.3) + 0.04, dir.z * 0.08);
        stem(into, v, top, detail, 0.2);
        pod(into, top, dir, 0.05 * (0.6 + 0.4 * num(v, "bloom")), "#9cc069", detail, 0.2);
      }),
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 61 + 19),
      [cx, cz] = site.points[0],
      s = site.r / SPAN,
      puts: Put[] = [],
      taken: { x: number; z: number; R: number; tall: boolean }[] = [],
      size = 0.2 * num(v, "leafs"),
      reach = 0.36 * num(v, "spread"),
      /** 找一处空地：同一层的叶子不压在一起 */
      drop = (kind: number, R: number, tall: boolean, near: number) => {
        let best = { x: 0, z: 0 },
          most = -1e9;
        for (let t = 0; t < 26; t++) {
          const a = r() * 6.2832,
            d = reach * near * Math.sqrt(r()),
            x = Math.cos(a) * d,
            z = Math.sin(a) * d,
            room = taken.reduce(
              (m, p) => (p.tall === tall ? Math.min(m, Math.hypot(p.x - x, p.z - z) - p.R - R) : m),
              0.3,
            );
          if (room > most) {
            most = room;
            best = { x, z };
          }
        }
        taken.push({ ...best, R, tall });
        puts.push({
          piece: kind * LOOKS + Math.floor(r() * LOOKS),
          m: place([cx + best.x * s, 0, cz + best.z * s], r() * 6.28, s * r.of(0.88, 1.1)),
          tint: [r.of(0.95, 1.05), r.of(0.97, 1.03), r.of(0.93, 1.04)],
          wet: "float",
        });
      };
    for (let i = 0; i < num(v, "stands"); i++) drop(1, size * 0.8, true, 1);
    for (let i = 0; i < num(v, "blooms"); i++) drop(2, 0.1, true, 0.8);
    for (let i = 0; i < num(v, "buds"); i++) drop(3, 0.05, true, 0.9);
    for (let i = 0; i < num(v, "pods"); i++) drop(4, 0.05, true, 1);
    for (let i = 0; i < num(v, "floats"); i++) drop(0, size * 0.8, false, 1.5);
    if (!puts.length) drop(0, size * 0.8, false, 0.1);
    return { puts, feet: [] };
  },
};

export default lotus;
