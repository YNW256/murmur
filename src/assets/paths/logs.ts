import * as T from "three";
import { blend, bright, dice, ink, lump, place, type Dice, type Solid, type V3 } from "../../engine/kit/clay";
import { BARK } from "../../engine/kit/limb";
import type { Lot } from "../../engine/things/lot";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Knob,
  type Laid,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { brinks } from "./brink";
import { cobble, crossings, gapAt, pave, type Cell } from "./cells";
import { courtOf, edging, FILL, floor, plates, roomFor, spread, type Bar } from "./court";
import { strayFeet, strays } from "../../engine/things/fray";
import { ring } from "../stones/rock";
import { footOf } from "./slab";
import { LAPS, LOW, muddy, YEARS, type Lap } from "./sunk";
import { fillHoles, scatterSprouts, verge } from "./sprout";
import { bed, deck, fits, luckOf, Shelf, track } from "../../engine/things/track";
import { carpet, tread } from "./tread";

type P = [number, number];
const BIG = 10,
  SMALL = 6,
  /** 正中的老树墩有几种 */ STUMPS = 3,
  /** 公用的零件：锯口，锯口脚边的暗，再是边上漫了土的 */ LAP = (BIG + SMALL) * 2,
  ALL = LAP + LAPS;
/**
 * 一截锯下来的圆木，立着埋在土里：外面一圈粗糙的树皮，里面平平的锯口，一圈圈年轮。
 * 半径做成一分米，摆的时候再缩。面数省着用，一条路上有一百来个。
 * plain 是铺一整片用的，少一道棱、少一圈年轮；old 是正中那截老树墩，年轮密密的，裂口也多
 */
export const slice = (
  into: Solid,
  v: Values,
  i: number,
  detail: 0 | 1 | 2,
  small: boolean,
  as?: "plain" | "old",
) => {
  const old = as === "old",
    plain = as === "plain",
    r = dice(i * 83 + (small ? 700 : 41)),
    n = (old ? [30, 20, 13] : small ? (plain ? [7, 6, 5] : [9, 8, 6]) : plain ? [12, 10, 8] : [15, 11, 9])[
      detail
    ],
    h = num(v, "thick"),
    turn = r() * 6.283,
    [a2, a3] = [r() * 6.283, r() * 6.283],
    /* 树不是正圆的：一头鼓一点，树皮上还有坑坑洼洼 */
    rim = Array.from({ length: n }, (_, k) => {
      const a = turn - ((k + (r() - 0.5) * 0.3) / n) * 6.2832;
      return { a, k: 1 + 0.06 * Math.sin(a * 2 + a2) + 0.04 * Math.sin(a * 3 + a3) + (r() - 0.5) * 0.05 };
    }),
    tip = [r.of(-0.02, 0.02), r.of(-0.02, 0.02)],
    /* 芯子不在正中 */
    off = [r.of(-0.012, 0.012), r.of(-0.012, 0.012)],
    pale = blend(ink(str(v, "pale")), ink(str(v, "line")), r() * 0.25),
    line = ink(str(v, "line")),
    bark = ink(str(v, "bark")),
    rough = blend(bark, pale, 0.3),
    /* 一圈点：far 是半径几成，y 是离地多高 */
    row = (
      far: number,
      y: number,
      c: T.Color,
      up: number,
      open = 1,
      edge = 0,
      stuff: "wood" | "plaster" = "wood",
    ) =>
      rim.map((q) => {
        /* 里圈慢慢变圆，又各自抖一抖，不是同一个多边形套着缩 */
        const k =
            far < 0.87 ? 1 + (q.k - 1) * (0.35 + 0.65 * far) + 0.022 * Math.sin(q.a * 3 + far * 11) : q.k,
          x = Math.cos(q.a) * 0.1 * far * k + off[0] * (1 - far),
          z = Math.sin(q.a) * 0.1 * far * k + off[1] * (1 - far),
          m = new T.Vector3(Math.cos(q.a) * (1 - up), up, Math.sin(q.a) * (1 - up)).normalize();
        return into.put(
          {
            p: [x, y + (y > 0 ? x * tip[0] * 4 + z * tip[1] * 4 : 0), z],
            n: [m.x, m.y, m.z],
            ink: c,
            skin: [stuff === "wood" ? q.a * 0.1 : x, stuff === "wood" ? y : z],
            open,
            edge,
          },
          stuff,
          i * 7 + 3,
        );
      }),
    band = (a: number[], b: number[]) =>
      a.forEach((_, k) => into.quad(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]));
  /* 树皮：露出土的一圈矮墙，上沿翻过来一道浅一点的 */
  band(row(1.02, -0.02, blend(bark, ink("#5d4a40"), 0.3), 0.15, 0.6), row(1, h * 0.86, bark, 0.3, 1));
  const lip = detail < 2 && !plain;
  if (lip) band(row(1, h * 0.86, rough, 0.6, 1, 0.5), row(0.95, h, rough, 0.75, 1, 0.5));
  band(
    row(lip ? 0.95 : 1, lip || !plain ? h : h * 0.86, plain ? rough : bark, plain ? 0.7 : 0.96),
    row(0.875, h, bark, 1),
  );
  /* 锯口：浅的宽、深的窄，一圈套一圈 */
  const rings = num(v, "rings"),
    count = old
      ? Math.round(rings * [2.4, 1.6, 0.7][detail])
      : detail === 2
        ? +!(plain && small)
        : Math.max(
            small ? 1 : 0,
            plain ? Math.round(rings * (small ? 0.35 : 0.67)) : Math.round(rings * (small ? 0.5 : 1)),
          ),
    stops = [0.875];
  for (let k = 0; k < count; k++) {
    const at = 0.875 * (1 - (k + 0.62) / (count + 0.42)),
      /* 圈越密，一道就越细 */
      thin = old ? 0.42 : 1;
    stops.push(at + r.of(0.024, 0.036) * thin, at - 0.014 * thin);
  }
  for (let k = 0; k + 1 < stops.length; k++) {
    const c = k % 2 ? line : blend(pale, line, 0.1 * r());
    band(row(stops[k], h, c, 1, 1, 0, "plaster"), row(stops[k + 1], h, c, 1, 1, 0, "plaster"));
  }
  const last = row(stops[stops.length - 1], h, pale, 1, 1, 0, "plaster"),
    hub = into.put(
      {
        p: [off[0], h + (off[0] * tip[0] + off[1] * tip[1]) * 4, off[1]],
        n: [0, 1, 0],
        ink: blend(pale, line, 0.3),
        skin: [0, 0],
      },
      "plaster",
      i * 7 + 3,
    );
  last.forEach((a, k) => into.tri(hub, a, last[(k + 1) % n]));
  /* 晒干了裂开的一道口子，从芯子往外越来越宽 */
  const cracks = detail === 2 || small ? 0 : old ? Math.round(num(v, "crack") * 6) : +(r() < num(v, "crack"));
  for (let k = 0, from = r() * 6.283; k < cracks; k++) {
    const a = from + (k / Math.max(1, cracks)) * 6.283 + (k ? r.of(-0.4, 0.4) : 0),
      far = 0.086,
      dark = blend(line, ink("#6b4c3a"), 0.6),
      at = (d: number, w: number) => {
        const x = off[0] * 0.8 + Math.cos(a) * d - Math.sin(a) * w,
          z = off[1] * 0.8 + Math.sin(a) * d + Math.cos(a) * w;
        return into.put(
          {
            p: [x, h + 0.0016 + (x * tip[0] + z * tip[1]) * 4, z],
            n: [0, 1, 0],
            ink: dark,
            skin: [x, z],
            open: 0.8,
          },
          "plaster",
          1,
        );
      },
      [p, q, s, t] = [at(0.008, 0), at(far * 0.55, 0.0022), at(far, 0.0058), at(far, -0.0058)],
      u = at(far * 0.55, -0.0022);
    into.tri(p, q, u);
    into.quad(q, s, t, u);
  }
};
/**
 * 一截埋到只剩锯口的圆木，和地差不多平。半径做成一分米。
 * 画法和石板、木板一家：锯口是几片深浅差一点的色块，年轮一圈圈断开、有粗有细，从边上往里裂几道口子，
 * 树皮一圈宽窄不匀、有几处磕掉了露出浅的木头，外侧一截一截深浅不同
 */
export const disc = (
  into: Solid,
  v: Values,
  i: number,
  detail: Detail,
  as: "big" | "small" | "old" = "big",
  /** 土从哪边漫上来 */ lap?: Lap,
) => {
  const old = as === "old",
    small = as === "small",
    r = dice(i * 83 + (small ? 700 : 41)),
    n = (old ? [26, 18, 11] : small ? [9, 7, 6] : [15, 11, 8])[detail],
    h = num(v, "thick"),
    turn = r() * 6.283,
    [a2, a3] = [r() * 6.283, r() * 6.283],
    rim = Array.from({ length: n }, (_, k) => {
      const a = turn - ((k + (r() - 0.5) * 0.4) / n) * 6.2832;
      return { a, k: 1 + 0.06 * Math.sin(a * 2 + a2) + 0.04 * Math.sin(a * 3 + a3) + (r() - 0.5) * 0.05 };
    }),
    /* 芯子不在正中 */
    off: P = [r.of(-0.018, 0.018), r.of(-0.018, 0.018)],
    sawn = blend(ink(str(v, "pale")), ink(str(v, "line")), r.of(0.05, 0.3)),
    line = blend(ink(str(v, "line")), ink(str(v, "pale")), 0.2),
    bark = ink(str(v, "bark")),
    /* 从芯子到边走了几成 */
    on = (k: number, far: number): P => {
      const q = rim[((k % n) + n) % n],
        out = 1 + (q.k - 1) * (0.3 + 0.7 * far);
      return [
        Math.cos(q.a) * 0.1 * far * out + off[0] * (1 - far),
        Math.sin(q.a) * 0.1 * far * out + off[1] * (1 - far),
      ];
    },
    /** from：这一笔是从什么底色上画出来的，照它算深浅几成；磨旧管树皮那一圈，木纹管锯口。侧面不写，哪根滑块也不管 */
    put = ([x, z]: P, y: number, c: T.Color, nor: V3 = [0, 1, 0], from: T.Color | null = sawn) => {
      into.glow.push(from ? bright(c) / bright(from) : 1, from === bark ? 1 : 0, muddy(lap, x, z));
      return into.put({ p: [x, y, z], n: nor, ink: c, skin: [x, z] }, "trod", i + 1);
    };
  /* 树皮朝外的一面：一截一个颜色，沙埋着脚 */
  for (let k = 0; k < n; k++) {
    const [p, q] = [on(k, 1), on(k + 1, 1)],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nor: V3 = [((p[1] - q[1]) / d) * 0.7, 0.71, ((q[0] - p[0]) / d) * 0.7],
      c = blend(bark, sawn, 0.1 + 0.16 * r()).multiplyScalar(r.of(0.94, 1.06)),
      foot = c.clone().multiplyScalar(0.86);
    into.quad(
      put([p[0] * 1.03, p[1] * 1.03], -0.008, foot, nor, null),
      put([q[0] * 1.03, q[1] * 1.03], -0.008, foot, nor, null),
      put(q, h, c, nor, null),
      put(p, h, c, nor, null),
    );
  }
  /* 树皮朝上的一圈：宽窄不匀，有几处磕掉了 */
  const worn = rim.map(() => r() < 0.14),
    inner = rim.map((_, k) => (worn[k] ? 0.965 : small ? r.of(0.8, 0.86) : r.of(0.86, 0.915))),
    top = blend(bark, sawn, 0.24);
  for (let k = 0; k < n; k++) {
    const m = (k + 1) % n,
      c = top.clone().multiplyScalar(r.of(0.93, 1.08));
    into.quad(
      put(on(k, 1), h, c, undefined, bark),
      put(on(m, 1), h, c, undefined, bark),
      put(on(m, inner[m]), h, c, undefined, bark),
      put(on(k, inner[k]), h, c, undefined, bark),
    );
  }
  /* 锯口：三四片色块，从芯子岔开 */
  const parts = small || detail === 2 ? 1 : old ? 5 : 3 + (i % 2),
    from = Array.from({ length: parts }, (_, k) => (k + r.of(-0.25, 0.25)) / parts),
    tones = from.map((_, k) =>
      blend(sawn, k % 2 ? line : ink(str(v, "pale")), k % 2 ? r.of(0.14, 0.32) : r.of(0.2, 0.6)),
    );
  for (let k = 0; k < n; k++) {
    const at = (k + 0.5) / n,
      c = tones[Math.max(0, from.filter((f) => f <= at).length - 1)],
      edge = blend(c, line, 0.16);
    into.tri(
      put(off, h, blend(c, line, 0.3)),
      put(on(k, inner[k]), h, edge),
      put(on(k + 1, inner[(k + 1) % n]), h, edge),
    );
  }
  /* 年轮：断开的弧，一头粗一头细 */
  const rings = num(v, "rings"),
    count =
      detail === 2
        ? 0
        : old
          ? Math.round(rings * (detail ? 1.4 : 2.1))
          : small
            ? Math.min(1, Math.round(rings * 0.4))
            : Math.round(rings * (detail ? 0.7 : 1));
  for (let g = 0; g < count; g++) {
    const far = 0.84 * ((g + 0.75 + r.of(-0.14, 0.14)) / (count + 0.35)),
      gap = Math.floor(r() * n),
      missing = Math.floor(r() * 3),
      fat = old ? 0.02 : 0.036,
      wob = r() * 6.28,
      c = blend(line, sawn, r.of(0, 0.2)),
      at = (k: number, side: number) => {
        const along = ((k - gap + n * 2) % n) / n,
          w = fat * (0.45 + 0.55 * Math.sin(Math.min(1, along * 1.15) * 3.14));
        return put(
          on(k, far + 0.012 * Math.sin(rim[((k % n) + n) % n].a * 2 + wob) + side * w),
          h + 0.0007,
          c,
        );
      };
    for (let k = gap; k < gap + n - missing; k++)
      into.quad(at(k, 0.5), at(k + 1, 0.5), at(k + 1, -0.5), at(k, -0.5));
  }
  if (detail === 2 || small) return;
  /* 裂口：从边上往芯子里收尖 */
  const cracks = old ? Math.round(num(v, "crack") * 4) : Math.round(num(v, "crack") * r.of(0, 2.6));
  for (let k = 0; k < cracks; k++) {
    const a = r() * n,
      j = Math.floor(a),
      reach = r.of(0.35, 0.8),
      w = r.of(0.0016, 0.0042),
      [p, q] = [on(j, 0.9), on(j, 0.9 - reach)],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      [nx, nz] = [(-(q[1] - p[1]) / d) * w, ((q[0] - p[0]) / d) * w],
      c = blend(line, ink("#6f5140"), 0.5);
    into.tri(
      put([p[0] - nx, p[1] - nz], h + 0.0014, c),
      put(q, h + 0.0014, c),
      put([p[0] + nx, p[1] + nz], h + 0.0014, c),
    );
  }
};
/** 一块地里能放下多大的圆：离四边最近的那条有多远 */
const roomIn = (c: Cell) =>
  c.o.reduce((m, a, i) => {
    const b = c.o[(i + 1) % c.o.length];
    return Math.min(m, Math.abs(a[0] * b[1] - b[0] * a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1));
  }, Infinity);

const keyOf = (v: Values) =>
  JSON.stringify(["thick", "rings", "crack", "pale", "line", "bark"].map((k) => v[k]));
/** 几种树：平常的、白桦、红木、老得发灰的。各是锯口、年轮、树皮 */
export const TREES: [pale: string, line: string, bark: string][] = [
  ["#e9c597", "#c4946a", BARK.shade],
  ["#e9c597", "#c4946a", BARK.shade],
  ["#f1dcb8", "#cfa980", "#cfc6b6"],
  ["#dda883", "#b17457", "#7b5349"],
  ["#d2c3ab", "#a3927e", "#7f7877"],
];
/** 木桩路：锯成一截截的圆木，大大小小立着埋进土里，锯口朝天，露着年轮。画成一圈就铺成一片木桩地 */
export const logPath: Asset = {
  id: "log-path",
  name: "木桩路",
  group: "path",
  place: "line",
  span: 0.34,
  fills: 0.3,
  knobs: [
    {
      t: "num",
      key: "size",
      name: "木桩多粗",
      min: 0.1,
      max: 0.4,
      step: 0.01,
      at: 0.2,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.13, 0.3],
    },
    { t: "num", key: "vary", name: "大小差多少", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.3, 1] },
    {
      t: "num",
      key: "gap",
      name: "缝多宽",
      min: 0,
      max: 0.06,
      step: 0.002,
      at: 0.006,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0, 0.03],
    },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.007,
      max: 0.08,
      step: 0.001,
      at: 0.016,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "uneven",
      name: "高低不平",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.2, 0.8],
    },
    { t: "num", key: "rings", name: "几圈年轮", min: 0, max: 6, step: 1, at: 3, d: 0, roam: [1.6, 4.4] },
    {
      t: "num",
      key: "crack",
      name: "裂口多不多",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.1, 0.8],
    },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.3, 1.3],
    },
    { t: "num", key: "fill", name: "空当塞小木桩", min: 0, max: 1, step: 0.05, at: 0.9, d: 2 },
    { t: "num", key: "grass", name: "缝里冒草", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.1, 0.8] },
    { t: "num", key: "lost", name: "缺几块", min: 0, max: 0.6, step: 0.02, at: 0.03, d: 2, roam: [0, 0.1] },
    FILL,
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边的木桩多粗",
      min: 0,
      max: 0.24,
      step: 0.01,
      at: 0.13,
      u: "厘米",
      k: 100,
      d: 0,
    },
    {
      lot: true,
      t: "sel",
      key: "middle",
      name: "正中的花样",
      at: "stump",
      options: [
        ["stump", "一截老树墩"],
        ["none", "不要"],
      ],
      roam: ["stump", "stump", "none"],
    },
    ...(
      [
        ["pale", "锯开的面"],
        ["line", "年轮"],
        ["bark", "树皮"],
      ] as const
    ).map(([key, name], i): Knob => ({
      t: "col",
      key,
      name,
      at: TREES[0][i],
      roam: TREES.map((c) => c[i]),
      tie: "wood",
    })),
  ],
  staging: { as: ["path"], mood: ["wild", "camp", "valley", "farm", "garden"], wide: 0.4 },
  sown: verge,
  pieces: (v) => {
    const key = keyOf(v);
    return [
      ...Array.from({ length: BIG + SMALL }, (_, i) => ({
        key: `log-slice|${i}|${key}`,
        flat: true,
        make(detail: 0 | 1 | 2) {
          const l = lump();
          disc(l.solid, v, i, detail, i >= BIG ? "small" : "big");
          return l;
        },
      })),
      ...Array.from({ length: BIG + SMALL }, (_, i) =>
        footOf(`log|${i}`, ring(12, 0.101, 0.101, 0.02, dice(i)), i, i >= BIG ? 0.018 : 0.0085),
      ),
      /* 和第 0 到 2 号同一个样子，土从一边漫上来 */
      ...Array.from({ length: LAPS }, (_, i) => ({
        key: `log-lap|${i}|${key}`,
        flat: true,
        make(detail: Detail) {
          const l = lump(),
            a = i * 2.4 + 0.6;
          disc(l.solid, v, i, detail, "big", {
            n: [Math.cos(a), Math.sin(a)],
            at: 0.1,
            deep: 0.014 + 0.004 * i,
            skew: 0.12 - 0.1 * i,
          });
          return l;
        },
      })),
    ];
  },
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("log-path", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const t = track(site, { round: site.r * 0.42, least: 0 }),
      h = num(v, "thick"),
      gap = num(v, "gap"),
      uneven = num(v, "uneven"),
      years = num(v, "years"),
      hue = num(v, "hue"),
      size = Math.min(num(v, "size"), site.r * 1.4),
      { cells, next } = cobble(
        t,
        site.seed,
        { half: site.r, size, vary: num(v, "vary"), gap },
        world,
        site.keep,
      ),
      puts: Put[] = [],
      done = new Shelf<{ x: number; z: number; r: number }>(Math.max(0.12, size * 1.4)),
      drop = (x: number, z: number, far: number, small: boolean, r: Dice) => {
        done.add({ x, z, r: far });
        const old = r(),
          warm = (r() - 0.5) * hue,
          /* 有几截晒久了，发灰 */
          grey = r() < 0.16 * Math.min(1, hue * 1.5) ? 0.75 : 0;
        puts.push({
          piece: small ? BIG + Math.floor(r() * SMALL) : Math.floor(r() * BIG),
          m: place(
            [
              x,
              Math.max(
                h * ((r() - 0.62) * 0.75 * uneven - (r() < 0.45 * years ? r.of(0.1, 0.3) : 0)),
                LOW - h + 0.03 * far * years,
              ),
              z,
            ],
            r() * 6.283,
            [far * 10, 1, far * 10 * r.of(0.93, 1.03)],
            r.of(-0.008, 0.008) * uneven + r.of(-0.03, 0.03) * years,
            r.of(-0.008, 0.008) * uneven + r.of(-0.03, 0.03) * years,
          ),
          lie: true,
          tint: [
            (1 + warm * 0.1 - grey * 0.09) * (0.93 + old * 0.12),
            (1 + warm * 0.02 - grey * 0.03) * (0.93 + old * 0.12),
            (1 - warm * 0.14 + grey * 0.03) * (0.93 + old * 0.12),
          ],
        });
      },
      holes: Cell[] = [];
    for (const c of cells) {
      const r = luckOf(site.seed, c.no);
      if (r() < num(v, "lost")) {
        holes.push(c);
        continue;
      }
      /* 圆的比多边形占得少，放大一点点，几块才挨得上 */
      drop(c.x, c.z, Math.max(0.018, roomIn(c) * 1.02), false, r);
    }
    /* 圆和圆之间总有三角的空当：塞小的，先找最空的 */
    const stretch = 0.2;
    for (const [k, least] of [0.05, 0.034, 0.022].entries())
      for (let j = -Math.ceil(site.r / stretch); j * stretch < t.length + site.r; j++) {
        const r = luckOf(site.seed + 1, j, k);
        for (let i = 0; i < 26; i++) {
          const s = (j + r()) * stretch,
            q = r.of(-0.95, 0.95) * site.r,
            over = s < 0 ? -s : Math.max(0, s - t.length),
            { x, z } = t.at(s, q),
            luck = r();
          if (over && Math.hypot(over, q) > site.r * 0.94) continue;
          const room =
            done.near(x, z).reduce((m, c) => Math.min(m, Math.hypot(c.x - x, c.z - z) - c.r), Infinity) -
            gap * 0.5;
          if (room < least * 0.72 || luck > num(v, "fill") || !fits(world, x, z, 0.03)) continue;
          if (holes.length && gapAt(holes, x, z) < 0) continue;
          /* 大小落在两毫米的格子上：旁边那截挪了一丝，不会一个传一个地都跟着变 */
          drop(
            x,
            z,
            Math.floor(Math.min(room, size * 0.3) * 500) / 500,
            true,
            luckOf(site.seed + 2, j, k, i),
          );
        }
      }
    const spots = crossings([...cells, ...next], gap * 2.2 + 0.03).filter(
      ([x, z]) =>
        t.away(x, z).d < site.r &&
        fits(world, x, z, 0.02) &&
        !done.near(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < c.r * 0.96),
    );
    const green = scatterSprouts(spots, { many: num(v, "grass") * 1.3, size: 0.44, seed: site.seed });
    green.push(...fillHoles(holes, { many: num(v, "grass"), seed: site.seed + 3, each: 4 }));
    const lone = strays(t, site.r, site.seed, world, { many: 8, size: Math.min(0.085, size * 0.42) });
    for (const p of lone)
      puts.push({
        piece: p.size > 0.05 ? Math.floor(p.luck() * BIG) : BIG + Math.floor(p.luck() * SMALL),
        m: place(
          [p.x, -0.012 * p.far, p.z],
          p.yaw,
          [p.size * 10, 1, p.size * 10],
          p.luck.of(-0.01, 0.01),
          p.luck.of(-0.01, 0.01),
        ),
        lie: true,
        tint: p.luck.of(0.92, 1.06),
      });
    /* 脚边一线暗，和锯口摆在同一个地方 */
    for (const p of [...puts]) puts.push({ piece: p.piece + BIG + SMALL, m: p.m, lie: true });
    /* 有几截边上漫着土：换个号就行，靠边的多 */
    for (const p of puts)
      if (p.piece < LAPS) {
        const [x, z] = [p.m.elements[12], p.m.elements[14]],
          outer = t.away(x, z).d > site.r * 0.5;
        if (luckOf(site.seed + 91, Math.round(x * 100), Math.round(z * 100))() < years * (outer ? 0.75 : 0.3))
          p.piece += LAP;
      }
    const cut = brinks(t, site.r, site.seed, world),
      dirt = tread(t, site, world, ALL + cut.length, {
        half: site.r,
        soil: 1,
        earth: "loam",
        worn: 0.5,
        grit: 0.1,
        grain: 0.008,
      });
    cut.forEach((b, i) => puts.push({ piece: ALL + i, m: b.m }));
    puts.push(...dirt.puts);
    return {
      puts,
      own: [...cut.map((b) => b.piece), ...dirt.own],
      skirt: { spots: green },
      feet: [...bed(t, site.r * 0.97, site.seed), ...strayFeet(lone)],
      blocks: deck(t, site.r, h),
    };
  },
};

/**
 * 一片木桩地：外圈一溜粗细差不多的收边，里面大大小小挤满，正中一截老树墩。
 * 全用自己的坐标，见 court.ts
 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const h = num(v, "thick"),
    gap = num(v, "gap"),
    uneven = num(v, "uneven"),
    years = num(v, "years"),
    hue = num(v, "hue"),
    /* 收边的那一圈多粗，直径 */
    rim = Math.min(num(v, "rim"), lot.most * 0.3),
    inner = rim > 0.03 ? rim + gap * 0.5 : 0,
    /* 地方大，木桩也比窄路上的粗一点 */
    size = Math.min(
      num(v, "size") * 1.18 * Math.min(1.5, Math.max(1, (lot.area / 5) ** 0.2)),
      lot.most * 0.9,
    ),
    puts: Put[] = [],
    holes: Cell[] = [],
    done = new Shelf<{ x: number; z: number; r: number }>(Math.max(0.14, size * 1.5, rim)),
    drop = (x: number, z: number, far: number, small: boolean, r: Dice, up = 0) => {
      done.add({ x, z, r: far });
      const old = r(),
        warm = (r() - 0.5) * hue,
        grey = r() < 0.16 * Math.min(1, hue * 1.5) ? 0.75 : 0;
      puts.push({
        piece: ALL + (small ? BIG + Math.floor(r() * SMALL) : Math.floor(r() * BIG)),
        m: place(
          [
            x,
            Math.max(
              h * ((r() - 0.62) * 0.75 * uneven + up - (r() < 0.45 * years ? r.of(0.1, 0.3) : 0)),
              LOW - h + 0.025 * far * years,
            ),
            z,
          ],
          r() * 6.283,
          [far * 10, 1, far * 10 * r.of(0.94, 1.03)],
          r.of(-0.008, 0.008) * uneven + r.of(-0.025, 0.025) * years,
          r.of(-0.008, 0.008) * uneven + r.of(-0.025, 0.025) * years,
        ),
        lie: true,
        tint: [
          (1 + warm * 0.1 - grey * 0.09) * (0.93 + old * 0.12),
          (1 + warm * 0.02 - grey * 0.03) * (0.93 + old * 0.12),
          (1 - warm * 0.14 + grey * 0.03) * (0.93 + old * 0.12),
        ],
      });
    };
  if (inner)
    for (const e of edging(lot, rim, 0, (i) => rim * (0.96 + 0.16 * luckOf(seed + 17, i)()), {
      out: 0.004,
    })) {
      if (bar && bar(e.x, e.z) < rim * 0.5) continue;
      drop(e.x, e.z, Math.min(rim * 0.54, e.long * 0.505), false, luckOf(seed + 18, e.no), 0.22);
    }
  /* 正中的老树墩：比别的粗两三倍，也高出一点 */
  const { mid } = lot,
    R = str(v, "middle") === "stump" ? roomFor(lot, Math.max(0.27, size * 1.05), inner, 0.17, bar) : 0;
  if (R) {
    const r = luckOf(seed + 19, 0);
    done.add({ x: mid.x, z: mid.z, r: R });
    puts.push({
      piece: ALL + BIG + SMALL + Math.floor(r() * STUMPS),
      m: place(
        [mid.x, h * 0.35, mid.z],
        r() * 6.283,
        [R * 10, 1, R * 10 * r.of(0.95, 1)],
        r.of(-0.012, 0.012),
      ),
      lie: true,
      tint: r.of(0.98, 1.03),
    });
  }
  const deep = (x: number, z: number) => {
      let d = lot.deep(x, z) - inner;
      if (R) d = Math.min(d, Math.hypot(x - mid.x, z - mid.z) - R - gap * 0.5);
      return bar ? Math.min(d, bar(x, z)) : d;
    },
    cells = pave(lot.box, deep, seed, { size, vary: num(v, "vary"), gap });
  for (const c of cells) {
    const r = luckOf(seed, c.no),
      room = roomIn(c);
    if (r() < num(v, "lost") && room < size * 0.42) {
      holes.push(c);
      continue;
    }
    drop(c.x, c.z, Math.max(0.018, room * 1.02), false, r);
  }
  /* 圆和圆之间总有空当：把还空着的地方从大到小找一遍，塞得下多粗就塞多粗 */
  const bare: [number, number][] = [],
    step = Math.max(0.033, Math.sqrt(lot.area / 5000)),
    roomAt = (x: number, z: number) => {
      let m = Math.min(lot.deep(x, z), bar ? bar(x, z) : 9);
      for (const c of done.near(x, z)) {
        m = Math.min(m, Math.hypot(c.x - x, c.z - z) - c.r);
        if (m < 0.01) break;
      }
      return m;
    },
    open: { x: number; z: number; room: number }[] = [];
  for (let x = lot.box[0]; x < lot.box[2]; x += step)
    for (let z = lot.box[1]; z < lot.box[3]; z += step) {
      const room = roomAt(x, z);
      if (room > 0.012) open.push({ x, z, room });
    }
  open.sort((p, q) => q.room - p.room);
  for (const o of open) {
    let { x, z } = o,
      room = roomAt(x, z);
    if (room < 0.012) continue;
    /* 往四周挪一挪，坐到空当的正中 */
    for (let hop = step * 0.5; hop > 0.003; hop /= 2)
      for (let k = 0; k < 6; k++) {
        const [p, q] = [x + Math.cos(k * 1.0472) * hop, z + Math.sin(k * 1.0472) * hop],
          d = roomAt(p, q);
        if (d > room) [x, z, room] = [p, q, d];
      }
    const r = luckOf(seed + 2, Math.round(x * 90), Math.round(z * 90));
    room -= gap * 0.4;
    if (holes.length && gapAt(holes, x, z) < 0) continue;
    /* 空得大的一定要塞，不然看着像漏了一截 */
    if (room > 0.019 && r() < num(v, "fill") + (room > 0.045 ? 0.3 : 0)) {
      const far = Math.min(room, size * 0.36);
      drop(x, z, far, far < 0.055, r);
    } else {
      if (room > 0.013 && r() < 0.5) bare.push([x, z]);
      done.add({ x, z, r: room });
    }
  }
  const many = num(v, "grass");
  const green = scatterSprouts(bare, { many, size: 0.4, seed, up: h * 0.5 });
  green.push(...fillHoles(holes, { many, seed: seed + 4, each: 3 }));
  const key = keyOf(v),
    cut = (i: number, as: "plain" | "old"): Piece => ({
      key: `log-${as}|${i}|${key}`,
      flat: true,
      make(detail) {
        const l = lump();
        disc(l.solid, v, i, detail, as === "old" ? "old" : i >= BIG ? "small" : "big");
        return l;
      },
    });
  for (const p of [...puts])
    if (p.piece < ALL + BIG + SMALL) puts.push({ piece: p.piece - ALL + BIG + SMALL, m: p.m, lie: true });
  for (const p of puts)
    if (p.piece >= ALL && p.piece < ALL + LAPS) {
      const [x, z] = [p.m.elements[12], p.m.elements[14]];
      if (luckOf(seed + 91, Math.round(x * 100), Math.round(z * 100))() < years * 0.5) p.piece += LAP - ALL;
    }
  const dirt = carpet(lot, seed, ALL + BIG + SMALL + STUMPS, { earth: "loam" }, bar);
  puts.push(...dirt.puts);
  return {
    puts,
    own: [
      ...Array.from({ length: BIG + SMALL }, (_, i) => cut(i, "plain")),
      ...Array.from({ length: STUMPS }, (_, i) => cut(i, "old")),
      ...dirt.own,
    ],
    skirt: { spots: green },
    feet: floor(lot, seed, { bare: 0.012, trim: 0.35, dark: 0.2, firm: true }, 0.012, bar),
    blocks: plates(lot, h, 0.03),
  };
};

export default logPath;
