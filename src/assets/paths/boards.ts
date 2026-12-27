import * as T from "three";
import { blend, bright, dice, ink, lump, place, type Dice, type V3 } from "../../engine/kit/clay";
import { TIMBER } from "../../engine/kit/limb";
import type { Lot } from "../../engine/things/lot";
import type { Foot, Knob, Laid, Piece, Put } from "../../engine/things/types";
import { num, on, str, type Asset, type Values } from "../../engine/things/types";
import { brinks } from "./brink";
import { cellAt, measure, trimTo } from "./cells";
import { courtOf, edging, FILL, floor, plates, spanIn, spread, type Bar } from "./court";
import { STONE } from "../../engine/kit/stone";
import { brimKnob, brimmed } from "./brim";
import { bed, deck, fits, heading, luckOf, track } from "../../engine/things/track";
import { damp } from "./slab";
import { LOW, muddy, YEARS, type Lap } from "./sunk";
import { scatterSprouts, verge } from "./sprout";
import { sheet, tread } from "./tread";

type P = [number, number];
/** 直的那几种板共用网格：宽窄三种、长短三种、每种再来两块 */
const WIDTHS = [0.84, 1, 1.18],
  LENGTHS = [0.93, 1, 1.06],
  KINDS = 18;
/** 凸的轮廓在这一条横线上从哪到哪 */
const spanOf = (o: P[], z: number): [number, number] => {
  let lo = Infinity,
    hi = -Infinity;
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length];
    if ((a[1] - z) * (b[1] - z) > 0 || a[1] === b[1]) return;
    const x = a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  });
  return [lo, hi];
};
/**
 * 一块横木板，陷在土里，x 是板长的方向。o 是从上往下看的轮廓。
 * 板面画的是：顺着纹理几条宽窄不一的色带，一两笔两头收尖的宽纹、一根长木筋，两头各深一截，中间踩得多的地方磨浅了；
 * 沿口断断续续一线浅的，板头参差，有的裂开一道口子。笔数宁少勿多，不贴照片。
 */
export const board = (
  key: string,
  o: P[],
  v: Values,
  seed: number,
  cut = false,
  /** 土从哪一头漫上来 */ lap?: Lap,
): Piece => ({
  key: `board|${key}|${seed}|${cut}|${lap ? [...lap.n, lap.at, lap.deep, lap.skew].map((k) => k.toFixed(3)) : ""}|${JSON.stringify([v.thick, v.nails, v.old, v.wood, v.light, v.shade, v.nail])}`,
  flat: true,
  make(detail) {
    const l = lump(),
      r = dice(seed * 97 + 61),
      h = num(v, "thick"),
      worn = Math.min(1, num(v, "old") * r.of(0.5, 1.3)),
      grey = ink("#b3a899"),
      old = (c: T.Color, k: number) => blend(c, grey, worn * k),
      base = old(blend(ink(str(v, "wood")), ink(str(v, "light")), r.of(0.1, 0.45)), 0.55),
      light = old(ink(str(v, "light")), 0.5),
      shade = old(ink(str(v, "shade")), 0.4),
      far = detail === 2,
      zs = o.map((p) => p[1]),
      [z0, z1] = [Math.min(...zs), Math.max(...zs)],
      /* 板面上的一点：u 顺着板走，v 横着走，都是 0 到 1。板的两条长边不一定平行，照着它们走，纹理才不会戳到外面去 */
      face = (u: number, v: number): P => {
        if (!cut && o.length === 4) {
          const at = (k: 0 | 1) => {
            const [near, away] = [o[0][k] + (o[1][k] - o[0][k]) * u, o[3][k] + (o[2][k] - o[3][k]) * u];
            return near + (away - near) * v;
          };
          return [at(0), at(1)];
        }
        const z = z0 + 0.0004 + (z1 - z0 - 0.0008) * v,
          [a, b] = spanOf(o, z);
        return [a + (b - a) * u, z];
      },
      length = Math.max(...o.map((p) => p[0])) - Math.min(...o.map((p) => p[0])),
      wide = z1 - z0,
      /** by：这一笔归哪根滑块管，0 木纹、1 磨旧；不写就是料本身的颜色，哪根也不管 */
      put = (x: number, y: number, z: number, c: T.Color, n: V3 = [0, 1, 0], by?: 0 | 1) => {
        l.solid.glow.push(by === undefined ? 1 : bright(c) / bright(base), by ?? 0, muddy(lap, x, z));
        return l.solid.put({ p: [x, y, z], n, ink: c, skin: [z, x] }, "deck", seed + 1);
      },
      /* 色带：把板子顺着长边分成几条，每条自己的深浅冷暖 */
      many = far ? 1 : detail ? 3 : 4 + (seed % 2),
      cuts = Array.from({ length: many - 1 }, (_, k) => (k + 1 + r.of(-0.32, 0.32)) / many),
      /* 板头不是一刀齐的。a、b 是这一条从哪到哪 */
      rows = [0, ...cuts, 1].map((v) => ({
        v,
        a: cut ? 0 : r.of(0, 0.011) / length,
        b: 1 - (cut ? 0 : r.of(0, 0.011) / length),
      })),
      bend = rows.map(() => [r.of(-0.03, 0.03), r.of(-0.03, 0.03)]);
    /* 板头裂开的一道口子：顺着一条色带往里豁进去 */
    const split = !far && !cut && r() < 0.45 ? 1 + Math.floor(r() * (rows.length - 2)) : -1,
      left = r() < 0.5;
    if (split > 0) {
      if (left) rows[split].a += r.of(0.018, 0.04) / length;
      else rows[split].b -= r.of(0.018, 0.04) / length;
    }
    for (let k = 0; k + 1 < rows.length; k++) {
      const [p, q] = [rows[k], rows[k + 1]],
        side = k % 2 ? 1 : -1,
        tone = blend(base, side > 0 ? light : shade, r.of(0.06, side > 0 ? 0.42 : 0.2)),
        dark = tone.clone().multiply(new T.Color(0.86, 0.84, 0.83)),
        rubbed = blend(tone, light, 0.3),
        ends = [r.of(0.014, 0.034), r.of(0.014, 0.034)],
        at = (t: number, row: typeof p, no: number) => {
          const /* 弯度只在几处定好，中间拉直线：上下两条的分点不一样，也还在同一条线上，不会露出针尖大的缝 */
            KNOTS = [0, 0.34, 0.5, 0.68, 1],
            k = Math.min(3, KNOTS.findIndex((q, i) => i > 0 && t <= q) - 1),
            g = (t - KNOTS[k]) / (KNOTS[k + 1] - KNOTS[k]),
            off =
              no > 0 && no < rows.length - 1
                ? [0, bend[no][0], (bend[no][0] + bend[no][1]) / 2, bend[no][1], 0]
                : [0, 0, 0, 0, 0],
            sway = off[k] + (off[k + 1] - off[k]) * g;
          return face(row.a + (row.b - row.a) * t, row.v + sway);
        },
        quad = (t0: number, t1: number, c0: T.Color, c1: T.Color) => {
          const [a, b, c, d] = [at(t0, p, k), at(t0, q, k + 1), at(t1, q, k + 1), at(t1, p, k)];
          l.solid.quad(
            put(a[0], h, a[1], c0, UP, 0),
            put(b[0], h, b[1], c0, UP, 0),
            put(c[0], h, c[1], c1, UP, 0),
            put(d[0], h, d[1], c1, UP, 0),
          );
        },
        long = length;
      if (far) {
        quad(0, 1, tone, tone);
        continue;
      }
      const [e0, e1] = [ends[0] / long, 1 - ends[1] / long];
      quad(0, e0, dark, dark);
      quad(e0, 0.34, tone, tone);
      quad(0.34, 0.5, tone, rubbed);
      quad(0.5, 0.68, rubbed, tone);
      quad(0.68, e1, tone, tone);
      quad(e1, 1, dark, dark);
    }
    /* 四边：前后两长条窄窄一线暗，板头露着木芯，再深一点 */
    const [first, last] = [rows[0], rows[rows.length - 1]],
      wall = (a: P, b: P, c: T.Color) => {
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]],
          d = Math.hypot(dx, dz) || 1,
          [nx, nz] = [-dz / d, dx / d],
          n: V3 = [nx * 0.76, 0.65, nz * 0.76],
          foot = c.clone().multiplyScalar(0.88);
        l.solid.quad(
          put(a[0] + nx * 0.004, -0.008, a[1] + nz * 0.004, foot, n),
          put(b[0] + nx * 0.004, -0.008, b[1] + nz * 0.004, foot, n),
          put(b[0], h, b[1], c, n),
          put(a[0], h, a[1], c, n),
        );
      },
      long = blend(base, shade, 0.42),
      end = blend(base, shade, 0.7);
    wall(face(last.a, 1), face(last.b, 1), long);
    wall(face(first.b, 0), face(first.a, 0), long);
    for (let k = 0; k + 1 < rows.length; k++) {
      const [p, q] = [rows[k], rows[k + 1]];
      wall(face(p.a, p.v), face(q.a, q.v), end);
      wall(face(q.b, q.v), face(p.b, p.v), end);
    }
    if (far) return l;
    /* 细纹：两头收尖的一笔，深的是木筋，浅的是磨出来的。u、long 是占板长几成，w 是多粗，米 */
    const stroke = (u: number, v: number, long: number, w: number, c: T.Color, up: number, by: 0 | 1 = 0) => {
        const fat = w / wide / 2,
          tip = r.of(-0.4, 0.4) * fat,
          ids = (
            [
              [u - long / 2, v + tip],
              [u - long * 0.12, v + fat],
              [u + long / 2, v - tip],
              [u + long * 0.1, v - fat],
            ] as P[]
          ).map((q) => {
            const [x, z] = face(q[0], q[1]);
            return put(x, h + up, z, c, UP, by);
          });
        l.solid.quad(ids[0], ids[1], ids[2], ids[3]);
      },
      line = blend(base, shade, 0.62),
      pale = blend(base, light, 0.75),
      spare = 0.02 / length,
      along = (long: number, t: number) => spare + long / 2 + (1 - long - spare * 2) * t;
    let up = 0.0004;
    /* 宁少勿多：两笔宽的色带、一笔浅的，再有一根长长的木筋。满面细纹就成了贴照片 */
    for (const [w, c, usual] of [
      [r.of(0.07, 0.13), blend(base, shade, 0.26), 1],
      [r.of(0.06, 0.1), pale, 0.8],
      [r.of(0.05, 0.09), blend(base, shade, 0.2), 0.5],
      [r.of(0.018, 0.03), line, 0.7],
    ] as [number, T.Color, number][]) {
      const long = r.of(0.4, 0.8),
        [u, v] = [along(long, r()), r.of(0.16, 0.84)];
      up += 0.0002;
      if (r() < usual) stroke(u, v, long, wide * w, c, up);
    }
    /* 沿口磨浅的一线，断断续续 */
    for (const v of [0, 1])
      for (let k = 0; k < 2; k++) {
        if (r() < 0.3) continue;
        const long = r.of(0.18, 0.4);
        stroke(
          along(long, (k + r()) / 2),
          v ? 1 - 0.0035 / wide : 0.0035 / wide,
          long,
          0.005,
          blend(base, light, 0.95),
          0.0014,
          1,
        );
      }
    if (split > 0)
      stroke(
        left ? 0.055 / length : 1 - 0.055 / length,
        rows[split].v,
        0.1 / length,
        0.004,
        blend(shade, ink("#5d463a"), 0.4),
        0.0016,
      );
    /* 两头各两颗钉子，圆圆的一颗，认得出来 */
    if (on(v, "nails") && !detail) {
      const dark = ink(str(v, "nail")),
        disc = (x: number, z: number, q: number, y: number, c: T.Color) => {
          const mid = put(x, y, z, c),
            rim = Array.from({ length: 7 }, (_, i) => {
              const a = (i / 7) * 6.2832;
              return put(x + Math.cos(a) * q * r.of(0.9, 1.1), y, z - Math.sin(a) * q, c);
            });
          rim.forEach((a, i) => l.solid.tri(mid, a, rim[(i + 1) % 7]));
        };
      for (const t of [0, 1])
        for (const k of [0.26, 0.74]) {
          const u = (0.042 + r() * 0.012) / length,
            [x, z] = face(t ? 1 - u : u, k + r.of(-0.03, 0.03));
          disc(x, z, 0.0088, h + 0.0018, dark);
        }
    }
    return l;
  },
});
const UP: V3 = [0, 1, 0];
const rect = (a: number, b: number, r: () => number): P[] => {
  const j = () => (r() - 0.5) * 0.006;
  return [
    [-a + j(), -b + j()],
    [a + j(), -b + j()],
    [a + j(), b + j()],
    [-a + j(), b + j()],
  ];
};
/** 公用的第 i 块板从上往下看的样子 */
const plankOf = (i: number, wide: number) =>
  rect(0.32 * LENGTHS[Math.floor(i / 3) % 3], (wide * WIDTHS[i % 3]) / 2, dice(i * 41 + 23));
/** p 在不在这个凸的四边形里 */
const holds = (o: P[], p: P) => {
  let side = 0;
  return o.every((a, i) => {
    const b = o[(i + 1) % o.length],
      k = Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    side ||= k;
    return k === side || !k;
  });
};
/** 木板还会是哪几种：蜜色、红棕、深棕 */
const LUMBER: [string, string, string][] = [
  ["#cda679", "#e8c795", "#977660"],
  ["#ab7b5b", "#cd9d75", "#77524b"],
  ["#93735a", "#b69677", "#654e4a"],
];
/** 木板路：一条条横木板，长短宽窄都差一点，弯的地方切成一头宽一头窄。画成一圈就铺成一片木平台 */
export const boardwalk: Asset = {
  id: "board-path",
  name: "木板路",
  group: "path",
  place: "line",
  span: 0.32,
  fills: 0.3,
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "板多宽",
      min: 0.08,
      max: 0.3,
      step: 0.005,
      at: 0.17,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.14, 0.21],
    },
    {
      t: "num",
      key: "gap",
      name: "隔多远",
      min: 0.006,
      max: 0.4,
      step: 0.002,
      at: 0.13,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.08, 0.19],
    },
    { t: "num", key: "ragged", name: "长短不齐", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0.1, 1] },
    {
      t: "num",
      key: "crooked",
      name: "摆得多歪",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [0.1, 0.75],
    },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.007,
      max: 0.06,
      step: 0.002,
      at: 0.018,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "grass",
      late: true,
      name: "缝里冒草",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.55,
      d: 2,
      roam: [0.3, 0.9],
    },
    { t: "num", key: "lost", name: "缺几块", min: 0, max: 0.6, step: 0.02, at: 0, d: 2, roam: [0, 0.05] },
    { t: "num", key: "old", name: "旧成灰色", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0, 0.85] },
    { t: "tog", key: "nails", name: "钉子", at: true, roam: 0.7 },
    FILL,
    {
      lot: true,
      t: "sel",
      key: "run",
      name: "铺满时板朝哪",
      at: "long",
      options: [
        ["long", "顺着长边"],
        ["cross", "横着"],
        ["slant", "斜着"],
      ],
      roam: ["long", "cross", "slant"],
    },
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边多宽",
      min: 0,
      max: 0.2,
      step: 0.005,
      at: 0.085,
      u: "厘米",
      k: 100,
      d: 1,
    },
    brimKnob(["none", "log"], ["none", "none", "none", "log"]),
    ...(
      [
        ["wood", "木头", TIMBER.base],
        ["light", "朝上的面", TIMBER.light],
        ["shade", "侧面", TIMBER.shade],
      ] as const
    ).map(([key, name, at], i): Knob => ({
      t: "col",
      key,
      name,
      at,
      roam: [at, at, ...LUMBER.map((w) => w[i])],
      tie: "wood",
    })),
    { t: "col", key: "nail", name: "钉子颜色", at: "#6f625c" },
  ],
  sown: verge,
  staging: { as: ["path"], mood: ["camp", "valley", "coast", "village", "wild"], wide: 0.4 },
  pieces: (v) =>
    Array.from({ length: KINDS }, (_, i) =>
      board(`${i}|${num(v, "wide")}`, plankOf(i, num(v, "wide")), v, i),
    ),
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("board-path", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const half = site.r,
      t = track(site, { round: half * 1.25, least: num(v, "wide") * 3.2 }),
      gap = num(v, "gap"),
      years = num(v, "years"),
      puts: Put[] = [],
      own: Piece[] = [],
      /* 已经铺过的一块块，四个角。急弯、交叉的时候拿来让 */
      done: P[][] = [],
      /* 每块板摆在哪、什么轮廓：脚边的暗、压上来的草照着它来 */
      planks: { m: T.Matrix4; o: P[] }[] = [],
      /** 哪头低，土就从哪头漫上来一两厘米，斜着的一道 */
      lapOn = (m: T.Matrix4, o: P[], i: number): Lap => {
        const r = luckOf(site.seed + 61, i),
          a = Math.max(...o.map((p) => p[0])),
          high = (x: number) => new T.Vector3(x, 0, 0).applyMatrix4(m).y,
          low = high(a) < high(-a) ? 1 : -1;
        return { n: [low, 0], at: a, deep: r.of(0.012, 0.034), skew: r.of(-0.22, 0.22) };
      };
    for (let s = 0, i = 0; s < t.length - num(v, "wide") * 0.3; i++) {
      const r = luckOf(site.seed + 59, i),
        pick = Math.floor(r() * KINDS),
        w = num(v, "wide") * WIDTHS[pick % 3],
        s1 = s + w + gap,
        luck = r(),
        long = half * (1 + (LENGTHS[Math.floor(pick / 3) % 3] - 1) * 2 * num(v, "ragged")),
        a = t.at(s),
        b = t.at(s1),
        m = t.at((s + s1) / 2),
        yaw = heading(m.dx, m.dz) + Math.PI / 2,
        c = Math.cos(yaw),
        q = Math.sin(yaw),
        slip = (r() - 0.5) * 0.12 * half * num(v, "ragged"),
        twist = (r() - 0.5) * 0.12 * num(v, "crooked"),
        /* 左右两头这块板各剩多宽：弯道里侧窄、外侧宽 */
        turn = Math.asin(Math.min(1, Math.max(-1, a.dx * b.dz - a.dz * b.dx))),
        wideAt = (x: number) => w + x * turn;
      s = s1;
      if (luck < num(v, "lost")) continue;
      /* 从一头到另一头，哪一段底下还没有板。交叉的地方只补没铺过的 */
      const spot = (x: number): P => [m.x + x * c, m.z - x * q];
      let from = -long + slip,
        to = long + slip,
        /* 拐得太急，里侧窄成一条线之前就截断 */
        tight = Math.abs(turn) > 1e-4 ? (0.7 * w) / Math.abs(turn) : Infinity,
        best: [number, number] | undefined,
        open: number | undefined;
      const rim = (x: number, k: number): P => {
          const p = spot(x);
          return [p[0] + k * wideAt(x) * m.dx, p[1] + k * wideAt(x) * m.dz];
        },
        free = (x: number) =>
          ![-0.4, 0, 0.4].some((k) => {
            const p = rim(x, k);
            return (site.keep && site.keep(p[0], p[1]) < 0) || done.some((o) => holds(o, p));
          });
      if (turn > 0) from = Math.max(from, -tight);
      else to = Math.min(to, tight);
      tight = to - from;
      for (let k = 0; k <= 24; k++) {
        const x = from + (tight * k) / 24,
          ok = free(x);
        if (ok && open === undefined) open = x;
        if (open !== undefined && (!ok || k === 24)) {
          const end = ok ? x : x - tight / 24;
          if (!best || end - open > best[1] - best[0]) best = [open, end];
          open = undefined;
        }
      }
      if (!best || best[1] - best[0] < half * 0.3) continue;
      const cutShort = best[1] - best[0] < long * 1.9;
      [from, to] = best;
      const [cx, cz] = spot((from + to) / 2);
      if (!fits(world, cx, cz, (to - from) * 0.42)) continue;
      /* 年头久了，三块里有一块一头陷进土里，土从那头漫上来一点 */
      const sag = r() < 0.55 * years ? (r() < 0.5 ? -1 : 1) : 0,
        tip = [
          r.of(-0.012, 0.012) * num(v, "crooked") + sag * years * r.of(0.036, 0.06),
          r.of(-0.03, 0.03) * num(v, "crooked"),
        ],
        /* 低的那头刚好比地高一点，高的那头翘起来：盖住板头的是漫上来的土，不是路面的颜料 */
        up = Math.max(
          r.of(-0.004, 0.003) * num(v, "crooked") - (sag ? 0.004 : 0),
          LOW + 0.001 - num(v, "thick") + (Math.abs(tip[0]) * (to - from)) / 2 + Math.abs(tip[1]) * w * 0.5,
        );
      done.push([rim(from, -0.5), rim(to, -0.5), rim(to, 0.5), rim(from, 0.5)]);
      if (Math.abs(turn) * half < 0.006 && !cutShort) {
        const a = 0.32 * LENGTHS[Math.floor(pick / 3) % 3],
          m = place([cx, up, cz], yaw + twist, [(to - from) / 2 / a, 1, 1], tip[1], tip[0]);
        const o = plankOf(pick, num(v, "wide"));
        planks.push({ m, o });
        if (sag) own.push({ ...board(`${pick}`, o, v, pick, false, lapOn(m, o, i)), alone: true });
        puts.push({
          piece: sag ? KINDS + own.length - 1 : pick,
          m,
          lie: true,
          tint: r.of(0.95, 1.05),
        });
        continue;
      }
      /* 弯道上的板单独切。板的 x 轴朝着路的一侧，这一侧宽还是窄看往哪边拐 */
      const mid = (from + to) / 2,
        o: P[] = [];
      for (const [x, k] of [
        [from, -1],
        [to, -1],
        [to, 1],
        [from, 1],
      ])
        o.push([Math.round((x - mid) * 500) / 500, Math.round(k * wideAt(x) * 0.5 * 500) / 500]);
      const m1 = place([cx, up, cz], yaw + twist * 0.4, 1, tip[1], tip[0]);
      own.push({ ...board(o.join(" "), o, v, pick, false, sag ? lapOn(m1, o, i) : undefined), alone: true });
      planks.push({ m: m1, o });
      puts.push({
        piece: KINDS + own.length - 1,
        m: m1,
        lie: true,
        tint: r.of(0.95, 1.05),
      });
    }
    /* 收了尾的那一头：再零零落落躺三块，一块比一块短、一块比一块歪 */
    const lone: Foot[] = [];
    t.fray.forEach((f, nth) => {
      let s = 0;
      for (let i = 0; i < 3; i++) {
        const r = luckOf(site.seed + 67, i, nth),
          pick = Math.floor(r() * KINDS),
          w = num(v, "wide") * WIDTHS[pick % 3],
          long = half * [0.82, 0.62, 0.44][i] * r.of(0.9, 1.1),
          q = r.of(-0.3, 0.3) * half,
          yaw = heading(f.dx, f.dz) + Math.PI / 2 + r.of(-0.16, 0.16) * (i + 1);
        s += w / 2 + Math.min(gap, 0.03) + 0.014 * (i + 1);
        const [x, z] = [f.x + f.dx * s - f.dz * q, f.z + f.dz * s + f.dx * q];
        s += w / 2;
        if ((world.edge?.(x, z) ?? 9) < 0.06 + w / 2) break;
        puts.push({
          piece: pick,
          m: place(
            [x, -0.002 * (i + 1), z],
            yaw,
            [long / (0.32 * LENGTHS[Math.floor(pick / 3) % 3]), 1, 1],
            r.of(-0.015, 0.015),
            r.of(-0.008, 0.008),
          ),
          lie: true,
          tint: r.of(0.93, 1.04),
        });
        lone.push({ x, z, rx: long * 0.96, rz: w * 0.46, yaw, bare: 0.012, trim: 0.3, dark: 0.2 });
      }
    });
    for (const b of brinks(t, half, site.seed, world)) {
      own.push(b.piece);
      puts.push({ piece: KINDS + own.length - 1, m: b.m });
    }
    /* 板与板之间：赭色的土，板边一线潮的，角上和缝里冒草 */
    const dirt = tread(t, site, world, KINDS + own.length, {
        square: true,
        half,
        soil: 1,
        earth: "loam",
        worn: 0.9,
        grit: 0.12,
        grain: 0.008,
      }),
      spots: P[] = [];
    own.push(...dirt.own);
    puts.push(...dirt.puts);
    planks.forEach(({ m: at, o }, i) => {
      const on = (x: number, z: number): P => {
          const p = new T.Vector3(x, 0, z).applyMatrix4(at);
          return [p.x, p.z];
        },
        m = { x: at.elements[12], z: at.elements[14] },
        rel = o.map(([x, z]) => on(x, z)).map(([x, z]): P => [x - m.x, z - m.z]),
        home = world.height(m.x, m.z),
        r = luckOf(site.seed + 68, i),
        [a, b] = [Math.max(...o.map((p) => p[0])), Math.max(...o.map((p) => p[1]))];
      own.push(
        sheet(
          `damp|b${site.seed}|${i}`,
          m,
          [],
          damp(rel, m, i + 5, 0.011),
          (x, z) => world.height(x, z) - home,
        ),
      );
      puts.push({ piece: KINDS + own.length - 1, m: place([m.x, 0, m.z]) });
      /* 四个角、两条长边：草从旁边探过来压住一点 */
      for (const [x, z] of o) if (r() < 0.6) spots.push(on(x * 1.02, z * 1.14));
      for (let k = 0; k < 4; k++)
        spots.push(on(r.of(-0.85, 0.85) * a, (r() < 0.5 ? -1 : 1) * b * r.of(1.02, 1.3)));
    });
    const green = scatterSprouts(
      spots.filter(([x, z]) => fits(world, x, z, 0.02)),
      { many: num(v, "grass"), size: 0.44, seed: site.seed },
    );
    return brimmed(
      {
        puts,
        own,
        skirt: { spots: green },
        feet: [...bed(t, half * 0.9, site.seed, { square: true, ragged: 0.16 }), ...lone],
        blocks: deck(t, half, num(v, "thick")),
      },
      KINDS,
      /* 木板长短不齐，靠里一点才压得住板头 */
      { kind: str(v, "brim"), t, half: half * 1.02, site, world, stone: STONE },
    );
  },
};

/** 一片木平台：外圈包一道木条，里面一排排长板，接头前后错开，两头照着边切齐 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  /* 平台上的板挨着铺，只留一条细缝；也窄一点 */
  const gap = Math.min(0.016, num(v, "gap")),
    h = num(v, "thick"),
    crooked = num(v, "crooked"),
    rim = Math.min(num(v, "rim"), lot.most * 0.3),
    puts: Put[] = [],
    own: Piece[] = [],
    /** 照着轮廓锯一块。o 的 x 是板长的方向 */
    saw = (o: P[], x: number, z: number, yaw: number, up: number, r: Dice, edge = false) => {
      const seedOf = Math.floor(r() * KINDS),
        mm = o.map((p): P => [Math.round(p[0] * 500) / 500, Math.round(p[1] * 500) / 500]);
      own.push({ ...board(`c${mm.join(" ")}`, mm, v, seedOf, true), alone: true });
      puts.push({
        piece: KINDS + own.length - 1,
        m: place(
          [x, up + r.of(-0.003, 0.002) * crooked, z],
          yaw + (r() - 0.5) * 0.016 * crooked,
          1,
          r.of(-0.02, 0.02) * crooked,
          r.of(-0.006, 0.006) * crooked,
        ),
        lie: true,
        tint: edge ? r.of(0.9, 0.98) : r.of(0.94, 1.06),
      });
    };
  /* 包边的木条：一根根短的，拐弯的地方才圆 */
  if (rim > 0.03)
    for (const e of edging(lot, rim, 0.004, (i) => 0.44 + 0.16 * luckOf(seed + 71, i)(), {
      out: 0.004,
      turn: 0.3,
    })) {
      const r = luckOf(seed + 72, e.no);
      if (bar && bar(e.x, e.z) < rim) continue;
      /* 朝外的方向转到 z 上，长的一头就在 x 上 */
      const yaw = heading(-e.nz, e.nx),
        c = Math.cos(yaw),
        s = Math.sin(yaw);
      saw(
        e.o.map(([x, z]): P => [x * c - z * s, x * s + z * c]),
        e.x,
        e.z,
        yaw,
        h * 0.28,
        r,
        true,
      );
    }
  const inner = rim > 0.03 ? rim + gap * 0.7 : 0,
    run = str(v, "run"),
    face = lot.axis + (run === "cross" ? Math.PI / 2 : run === "slant" ? Math.PI / 4 : 0),
    c = Math.cos(face),
    s = Math.sin(face),
    { mid } = lot,
    out = (a: number, b: number): P => [mid.x + a * c + b * s, mid.z - a * s + b * c],
    deep = (x: number, z: number) => {
      const d = lot.deep(x, z) - inner;
      return bar ? Math.min(d, bar(x, z)) : d;
    },
    size = spanIn(lot, face, inner),
    HOP = 0.025,
    /* 从正中往两边数，地大一点小一点，中间的板不挪 */
    lines: { row: number; b0: number; w: number }[] = [],
    wideOf = (row: number) => num(v, "wide") * 0.72 * WIDTHS[Math.floor(luckOf(seed + 59, row)() * 3)];
  for (let row = 0, b = 0; b < size.b1; row++) {
    const w = wideOf(row);
    lines.push({ row, b0: b, w });
    b += w + gap;
  }
  for (let row = -1, b = 0; b > size.b0; row--) {
    const w = wideOf(row);
    b -= w + gap;
    lines.push({ row, b0: b, w });
  }
  for (const { row, b0, w } of lines) {
    const mb = b0 + w / 2;
    /* 这一排里，两条长边都还在里面的一段段 */
    let from: number | undefined;
    const runs: [number, number][] = [];
    for (let a = size.a0 - 0.05; a <= size.a1 + 0.05; a += HOP) {
      /* 只剩窄窄一条的也铺上，不然压边里头会空出一道缝 */
      const on = [b0 + 0.014, mb, b0 + w - 0.014].some((q) => deep(...out(a, q)) > 0);
      if (on && from === undefined) from = a;
      if (!on && from !== undefined) {
        runs.push([from - 0.06, a + 0.06]);
        from = undefined;
      }
    }
    for (const [a0, a1] of runs) {
      /* 接头在定死的地方，一排和一排错开 */
      const LONG = 0.78,
        shift = ((((row * 0.382) % 1) + 1) % 1) * LONG + luckOf(seed + 58, row)() * 0.08,
        cuts = [a0];
      for (let k = Math.ceil((a0 - shift) / LONG); k * LONG + shift < a1; k++) {
        const at = k * LONG + shift;
        if (at - a0 > 0.2 && a1 - at > 0.2) cuts.push(at);
      }
      cuts.push(a1);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const own = luckOf(seed + 60, row, Math.round(cuts[k] * 20)),
          slim = gap * 0.35,
          [p, q] = [cuts[k] + (k ? slim : 0), cuts[k + 1] - (k + 2 < cuts.length ? slim : 0)];
        if (own() < num(v, "lost")) continue;
        const left = trimTo([out(p, b0), out(q, b0), out(q, b0 + w), out(p, b0 + w)], deep);
        if (left.length < 3) continue;
        const m = measure(left);
        if (m.area < w * 0.03) continue;
        saw(
          cellAt(left, m, 0).o.map(([x, z]): P => [x * c - z * s, x * s + z * c]),
          m.x,
          m.z,
          face,
          0,
          own,
        );
      }
    }
  }
  return {
    puts,
    own,
    feet: floor(lot, seed, { bare: 0.01, trim: 0.3, dark: 0.25, firm: true }, 0.012, bar),
    blocks: plates(lot, h, 0.02),
  };
};

export default boardwalk;
