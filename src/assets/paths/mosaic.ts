import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Dice, type Solid } from "../../engine/kit/clay";
import { STONE } from "../../engine/kit/stone";
import { hash, valueNoise } from "../../engine/random";
import type { Lot, Rim } from "../../engine/things/lot";
import {
  num,
  str,
  type Asset,
  type Knob,
  type Laid,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { brinks } from "./brink";
import { courtOf, edging, FILL, floor, plates, spread, type Bar } from "./court";
import { strayFeet, strays } from "../../engine/things/fray";
import { scatterSprouts, verge } from "./sprout";
import { bed, deck, fits, heading, luckOf, track } from "../../engine/things/track";
import { LOW, YEARS } from "./sunk";
import { carpet, tread } from "./tread";

const /** 每种颜色的石子各几颗不同的 */ EACH = 4,
  EDGES = 6,
  ROSES = 3,
  BLOOMS = 2;
/** 石子分四色：铺底的浅、画线的深、点缀的暖，加上白 */
/** 几套配色：暖白配青灰、米黄配赭红、浅灰配深青、藕粉配灰紫。各是铺底、画线、点缀、两边的石头 */
const SETS: [string, string, string, string][] = [
  ["#e0d2bd", "#858c98", "#d79a83", STONE.base],
  ["#e0d2bd", "#858c98", "#d79a83", STONE.base],
  ["#e5cfa4", "#a8735f", "#e8dfcb", "#c8ae89"],
  ["#cfd2cc", "#66808a", "#e2c07f", "#a9afb2"],
  ["#e6cfc4", "#8b7f93", "#c98c93", "#cac2b6"],
];
const HUES = ["pale", "dark", "warm", "white"] as const;
type Hue = (typeof HUES)[number];
/**
 * 一颗嵌进土里的鹅卵石：扁扁的一片，颜色往土上靠一点，边上露一丝暗的，颗和颗分得开就够了。
 * a、b 是长短两个半径。一条路上六七百颗，每颗十来个面，远了只剩一片顶
 */
const pebble = (
  into: Solid,
  o: {
    x: number;
    z: number;
    yaw: number;
    a: number;
    b: number;
    h: number;
    c: T.Color;
    /** 多方，2 是椭圆 */ square?: number;
    /** 几条边 */ n?: number;
  },
  r: Dice,
  detail: 0 | 1 | 2,
) => {
  const n = o.n ?? [9, 7, 5][detail],
    p = 2 / (o.square ?? 2.2),
    [cs, sn] = [Math.cos(o.yaw), Math.sin(o.yaw)],
    /* 颜色往土里收两成；每颗深浅差一点，朝上的面分成两片，也差一点 */
    top = blend(o.c, ink("#c8a27a"), 0.2).multiplyScalar(r.of(0.93, 1.05)),
    half = top.clone().multiply(new T.Color(0.95, 0.943, 0.935)),
    side = top.clone().multiply(ink("#d0c6c2")),
    row = (k: number, y: number, c: T.Color) =>
      round.map(([u, w]) =>
        into.put(
          {
            p: [o.x + (u * cs + w * sn) * k, y, o.z + (-u * sn + w * cs) * k],
            n: [0, 1, 0],
            ink: c,
            skin: [u, w],
          },
          "laid",
        ),
      ),
    round = Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5 + (r() - 0.5) * 0.4) / n) * 6.2832,
        pow = (v: number) => Math.sign(v) * Math.abs(v) ** p;
      return [pow(Math.cos(a)) * o.a * r.of(0.94, 1.05), pow(Math.sin(a)) * o.b * r.of(0.94, 1.05)];
    }),
    lid = (k: number) => {
      const cut = Math.floor(n / 2) + (detail ? 0 : Math.floor(r() * 2)),
        [a, b] = detail === 2 ? [row(k, o.h, top), []] : [row(k, o.h, top), row(k, o.h, half)];
      for (let i = 1; i + 1 < n; i++) {
        const l = b.length && i >= cut ? b : a;
        into.tri(l[0], l[i + 1], l[i]);
      }
    };
  if (detail === 2) return lid(0.97);
  const [lo, hi] = [row(1.04, -0.003, side), row(0.94, o.h, side)];
  lo.forEach((_, i) => into.quad(lo[(i + 1) % n], lo[i], hi[i], hi[(i + 1) % n]));
  lid(0.94);
};
type Spot = { x: number; z: number; r: number };
/** 记着地上哪里已经有石子。一条路要问上万次，所以格子用数当钥匙，碰上一个就停 */
class Floor {
  private tiles = new Map<number, Spot[]>();
  private large: Spot[] = [];
  constructor(private size: number) {}
  private key(x: number, z: number) {
    return (Math.floor(x / this.size) + 4096) * 8192 + Math.floor(z / this.size) + 4096;
  }
  add(s: Spot) {
    /* 花比一格大得多，单独记 */
    if (s.r > this.size / 2) return void this.large.push(s);
    const k = this.key(s.x, s.z),
      l = this.tiles.get(k);
    if (l) l.push(s);
    else this.tiles.set(k, [s]);
  }
  hit(x: number, z: number, r: number, tight: number) {
    const on = (s: Spot) => {
      const dx = s.x - x,
        dz = s.z - z,
        d = (s.r + r) * tight;
      return dx * dx + dz * dz < d * d;
    };
    if (this.large.some(on)) return true;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        if (this.tiles.get(this.key(x + i * this.size, z + j * this.size))?.some(on)) return true;
    return false;
  }
}
const hueOf = (v: Values, h: Hue) => ink(h === "white" ? "#f4ead9" : str(v, h));
/**
 * 一朵石子拼的花，做成半径一分米，摆的时候再缩。
 * 小的：花心一颗，外面一圈长长的花瓣，再一圈小点；大的：一圈套一圈的长石子，像一朵菊花
 */
const rose = (into: Solid, v: Values, i: number, detail: 0 | 1 | 2) => {
  const r = dice(i * 137 + 11),
    h = num(v, "thick"),
    n = [6, 8, 7][i % ROSES],
    put = (far: number, a: number, long: number, wide: number, c: T.Color) =>
      pebble(
        into,
        {
          x: Math.cos(a) * far,
          z: -Math.sin(a) * far,
          yaw: a + r.of(-0.05, 0.05),
          a: long,
          b: wide,
          h,
          c: c.clone().multiplyScalar(r.of(0.94, 1.05)),
        },
        r,
        detail,
      ),
    warm = hueOf(v, "warm"),
    white = hueOf(v, "white"),
    dark = hueOf(v, "dark");
  if (i >= ROSES) {
    put(0, r() * 6, 0.013, 0.013, dark);
    for (const [far, count, long, wide, c] of [
      [0.027, 6, 0.0105, 0.0085, warm],
      [0.05, 11, 0.0125, 0.0095, i % 2 ? white : warm],
      [0.0775, 17, 0.0135, 0.01, i % 2 ? warm : white],
    ] as [number, number, number, number, T.Color][])
      for (let k = 0; k < count; k++) put(far, (k / count) * 6.2832 + far * 30, long, wide, c);
    return;
  }
  put(0, r() * 6, 0.02, 0.02, dark);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832 + r.of(-0.03, 0.03);
    put(0.053, a, 0.029, Math.min(0.018, 0.145 / n), i % 2 ? white : warm);
    /* 花瓣之间探出来的小尖 */
    put(0.086, a + 3.1416 / n, 0.013, 0.01, i % 2 ? warm : dark);
  }
};

/** 拼花路：鹅卵石一颗颗立着嵌进土里，中间拼出花样，两边各收一道石头边。画成一圈就是一片小广场的地面 */
export const mosaic: Asset = {
  id: "mosaic-path",
  name: "拼花路",
  group: "path",
  place: "line",
  span: 0.36,
  fills: 0.3,
  knobs: [
    {
      t: "sel",
      key: "way",
      name: "拼什么花样",
      at: "diamond",
      options: [
        ["diamond", "菱花"],
        ["ring", "团花"],
        ["wave", "水波"],
      ],
      roam: ["diamond", "ring", "wave"],
    },
    {
      t: "num",
      key: "size",
      name: "石子多大",
      min: 0.024,
      max: 0.07,
      step: 0.002,
      at: 0.042,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.036, 0.05],
    },
    {
      t: "num",
      key: "long",
      name: "花样隔多远",
      min: 0.7,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.4],
    },
    {
      t: "num",
      key: "rim",
      name: "两边的石头多宽",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.6, 1.5],
    },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.007,
      max: 0.03,
      step: 0.001,
      at: 0.011,
      u: "厘米",
      k: 100,
      d: 1,
    },
    { t: "num", key: "loose", name: "摆得多歪", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.2, 0.7] },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.7,
      d: 2,
      roam: [0.3, 1.1],
    },
    { t: "num", key: "lost", name: "掉了几颗", min: 0, max: 0.6, step: 0.02, at: 0.06, d: 2, roam: [0, 0.1] },
    { t: "num", key: "grass", name: "缝里冒草", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0.1, 0.6] },
    FILL,
    {
      lot: true,
      t: "num",
      key: "band",
      name: "花边多宽",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.22,
      u: "厘米",
      k: 100,
      d: 0,
    },
    {
      lot: true,
      t: "sel",
      key: "middle",
      name: "正中的花样",
      at: "rose",
      options: [
        ["rose", "一朵大团花"],
        ["none", "不要"],
      ],
      roam: ["rose", "rose", "none"],
    },
    ...(
      [
        ["pale", "铺底的石子"],
        ["dark", "画线的石子"],
        ["warm", "点缀的石子"],
        ["base", "石头"],
      ] as const
    ).map(([key, name], i): Knob => ({
      t: "col",
      key,
      name,
      at: SETS[0][i],
      roam: SETS.map((c) => c[i]),
      tie: "stone",
    })),
  ],
  staging: { as: ["path"], mood: ["garden", "east", "town", "festival"], wide: 0.4 },
  sown: verge,
  pieces: (v) => {
    const key = JSON.stringify(["thick", "pale", "dark", "warm", "base"].map((k) => v[k]));
    return [
      /* 石子：长半径做成一分米，摆的时候按长宽各缩各的 */
      ...HUES.flatMap((hue) =>
        Array.from({ length: EACH }, (_, i) => ({
          key: `mosaic|${hue}|${i}|${key}`,
          flat: true,
          make(detail: 0 | 1 | 2) {
            const l = lump(),
              r = dice(i * 61 + 7);
            pebble(
              l.solid,
              { x: 0, z: 0, yaw: 0, a: 0.1, b: 0.1, h: num(v, "thick"), c: hueOf(v, hue) },
              r,
              detail,
            );
            return l;
          },
        })),
      ),
      ...Array.from({ length: EDGES }, (_, i) => ({
        key: `mosaic-edge|${i}|${key}`,
        flat: true,
        make(detail: 0 | 1 | 2) {
          const l = lump(),
            r = dice(i * 73 + 29);
          pebble(
            l.solid,
            {
              x: 0,
              z: 0,
              yaw: 0,
              a: 0.1,
              b: 0.1,
              h: num(v, "thick") * 1.5,
              c: ink(str(v, "base")),
              square: 3.2,
            },
            r,
            detail,
          );
          return l;
        },
      })),
      ...Array.from({ length: ROSES + BLOOMS }, (_, i) => ({
        key: `mosaic-rose|${i}|${key}`,
        flat: true,
        make(detail: 0 | 1 | 2) {
          const l = lump();
          rose(l.solid, v, i, detail);
          return l;
        },
      })),
    ];
  },
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("mosaic-path", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const t = track(site, { round: site.r * 0.95, least: site.r * 1.2 }),
      size = Math.min(num(v, "size"), site.r * 0.22),
      loose = num(v, "loose"),
      years = num(v, "years"),
      hue = num(v, "hue"),
      way = str(v, "way"),
      puts: Put[] = [],
      /** 一颗的长、宽（半径）。画线的长一点，铺底的圆一点 */ A = size * 0.62,
      B = size * 0.42,
      edge = 0.03 * num(v, "rim") * Math.min(1.3, site.r / 0.36),
      /** 花样能用的半宽 */ half = site.r - edge * 2 - (edge ? 0.006 : 0),
      period =
        (way === "ring" ? 2 * half + size * 1.4 : way === "wave" ? 3 * half : 2.35 * half) * num(v, "long"),
      taken = new Floor(Math.max(size, edge * 2)),
      holes: [number, number][] = [],
      /** 路上 (s, q) 这一点，和那里被弯道拉长了几成 */
      spot = (s: number, q: number) => {
        const e = 0.03,
          p = t.at(s, q),
          a = t.at(s - e, q),
          b = t.at(s + e, q);
        return { ...p, fit: ((b.x - a.x) * p.dx + (b.z - a.z) * p.dz) / (2 * e) };
      },
      on = (s: number) => s >= -1e-6 && s <= t.length + 1e-6,
      /** 放一颗。turn 是和路的方向差多少；tight 是和别的石子至少隔几成 */
      drop = (
        s: number,
        q: number,
        turn: number,
        a: number,
        b: number,
        piece: number,
        r: Dice,
        tight = 0.8,
      ) => {
        const luck = r(),
          p = spot(s, q),
          yaw = heading(p.dx, p.dz) + turn + (r() - 0.5) * 0.5 * loose,
          grow = r.of(0.92, 1.08),
          tone = r(),
          warm = (r() - 0.5) * hue,
          tip = 0.07 * loose,
          /* 年头久了，这儿那儿整片往下沉一点：沉得多的几颗给土没过去 */
          sunken = smooth(0.52, 0.82, valueNoise(p.x * 5.2 + 3, p.z * 5.2 + 7, site.seed + 77)) * years,
          lean = [
            r.of(-tip, tip) + r.of(-0.05, 0.05) * years,
            r.of(-tip, tip) + r.of(-0.05, 0.05) * years,
            Math.max(
              r.of(-0.0025, 0.0015) * (0.4 + loose) - 0.009 * sunken * r.of(0.5, 1.1),
              LOW - num(v, "thick"),
            ),
          ];
        if (!on(s) || p.fit < 0.3 || !fits(world, p.x, p.z, a)) return false;
        if (Math.abs(q) > site.r - b * 0.6 || (piece < EDGE && Math.abs(q) > half - b * 0.55)) return false;
        /* 占的地方拿两颗小圆代替这一颗长圆的 */
        const spread = Math.max(0, a - b),
          ends = spread > b * 0.2 ? [-spread, spread] : [0],
          at = ends.map((d) => ({ x: p.x + Math.cos(yaw) * d, z: p.z - Math.sin(yaw) * d, r: b }));
        if (at.some((e) => taken.hit(e.x, e.z, b, tight))) return false;
        for (const e of at) taken.add(e);
        if (luck < num(v, "lost")) {
          holes.push([p.x, p.z]);
          return true;
        }
        puts.push({
          piece,
          m: place([p.x, lean[2], p.z], yaw, [a * 10 * grow, 1, b * 10 * grow], lean[0], lean[1]),
          lie: true,
          tint: [1 + warm * 0.08, 1 + warm * 0.02, 1 - warm * 0.1].map((c) => c * (0.93 + tone * 0.13)) as [
            number,
            number,
            number,
          ],
        });
        return true;
      },
      stone = (h: Hue, r: Dice) => HUES.indexOf(h) * EACH + Math.floor(r() * EACH),
      EDGE = HUES.length * EACH,
      ROSE = EDGE + EDGES,
      rounds = Math.ceil((t.length + 0.02) / period);
    /** 沿着一条线一颗接一颗：线在第 i 个花样里，k 从 0 到 1 */
    const string = (
      i: number,
      nth: number,
      line: (k: number) => [s: number, q: number],
      hueAt: (k: number) => Hue,
      a = A,
      b = B,
      /** 起头错开几成颗 */ shift = 0.5,
    ) => {
      const fine = Array.from({ length: 41 }, (_, k) => line(k / 40)),
        world = fine.map(([s, q]) => t.at(i * period + s, q)),
        run = [0];
      for (let k = 1; k < 41; k++)
        run.push(run[k - 1] + Math.hypot(world[k].x - world[k - 1].x, world[k].z - world[k - 1].z));
      const n = Math.max(1, Math.round(run[40] / (a * 2.12)));
      for (let j = 0, k = 1; j < n; j++) {
        const want = ((j + shift) / n) * run[40];
        while (k < 40 && run[k] < want) k++;
        const u = (k - 1 + (want - run[k - 1]) / Math.max(1e-6, run[k] - run[k - 1])) / 40,
          [s, q] = line(u),
          [s0, q0] = line(Math.max(0, u - 0.01)),
          [s1, q1] = line(Math.min(1, u + 0.01)),
          r = luckOf(site.seed + 61, i, nth, j);
        drop(i * period + s, q, -Math.atan2(q1 - q0, s1 - s0), a, b, stone(hueAt(u), r), r, 0.62);
      }
    };
    /* 两边的收边：外面一溜长石头，里面贴着一溜深色的小石子 */
    if (edge)
      for (const side of [-1, 1]) {
        for (let s = 0, j = 0; s < t.length; j++) {
          const r = luckOf(site.seed + 67, j, side + 1),
            long = r.of(0.034, 0.058) * Math.min(1.3, site.r / 0.36),
            fit = Math.max(0.4, spot(s + long, side * (site.r - edge)).fit),
            step = (long * 2.08) / fit;
          drop(
            s + step / 2,
            side * (site.r - edge),
            0,
            long,
            edge * 0.92,
            EDGE + Math.floor(r() * EDGES),
            r,
            0.5,
          );
          s += step;
        }
      }
    for (let i = 0; i < rounds; i++) {
      const roseAt = (s: number, q: number, k: number, big = false) => {
        const p = t.at(i * period + s, q);
        if (!on(i * period + s - k * 0.6) || !on(i * period + s + k * 0.6) || !fits(world, p.x, p.z, k))
          return;
        const r = luckOf(site.seed + 71, i, big ? 2 : 1);
        taken.add({ x: p.x, z: p.z, r: k });
        puts.push({
          piece: ROSE + (big ? ROSES + Math.floor(r() * BLOOMS) : Math.floor(r() * ROSES)),
          m: place([p.x, 0, p.z], heading(p.dx, p.dz) + (r() < 0.5 ? 0 : 0.52), [k * 10, 1, k * 10]),
          lie: true,
          tint: r.of(0.97, 1.04),
        });
      };
      if (way === "diamond") {
        /* 两道折线一来一回，交叉成一串菱形；每个菱形中间一朵花 */
        const top = half - B;
        for (const side of [-1, 1]) {
          string(
            i,
            side + 1,
            (k) => [k * period * 0.5, side * k * top],
            () => "dark",
          );
          string(
            i,
            side + 5,
            (k) => [period * (0.5 + k * 0.5), side * (1 - k) * top],
            () => "dark",
          );
        }
        roseAt(period / 2, 0, Math.min(half * 0.5, period * 0.24));
        /* 靠边的三角里各点三颗暖色的 */
        for (const side of [-1, 1])
          for (const [k, d, a] of [
            [0, 0.62, 1.57],
            [-0.1, 0.74, 1.05],
            [0.1, 0.74, 2.09],
          ]) {
            const r = luckOf(site.seed + 73, i, side + 1, Math.round(k * 10) + 5);
            drop(
              i * period + k * period,
              side * d * half,
              a * side,
              A * 0.92,
              B * 0.95,
              stone("warm", r),
              r,
              0.7,
            );
          }
      } else if (way === "ring") {
        /* 一个个圆：外圈深，里圈浅，中间一朵大花 */
        const R = Math.min(half, period / 2) - B;
        for (const [nth, far, h] of [
          [0, R, "dark"],
          [1, R - size * 1.02, "white"],
        ] as [number, number, Hue][])
          string(
            i,
            nth,
            (k) => [period / 2 + Math.cos(k * 6.2832) * far, Math.sin(k * 6.2832) * far],
            () => h,
          );
        roseAt(period / 2, 0, Math.max(0.03, R - size * 1.5), true);
      } else {
        /* 水波：几道一样的弯线并排走，深深浅浅地换 */
        const rows = Math.max(2, Math.round(half / (size * 0.95))),
          gap = (half * 2) / (rows * 2 + 1),
          high = half * 0.42;
        for (let j = -rows * 2; j <= rows * 2; j++) {
          const tone: Hue = (["dark", "white", "pale", "pale", "warm", "pale", "pale", "white"] as Hue[])[
            (j + 800) % 8
          ];
          string(
            i,
            j + 100,
            (k) => [k * period, j * gap + Math.sin(k * 6.2832) * high],
            () => tone,
            A * 0.98,
            Math.min(B, gap * 0.47),
            j % 2 ? 0.75 : 0.25,
          );
        }
      }
    }
    /* 剩下的空地铺满浅色的：一排排错开，被占了的就让开 */
    if (way !== "wave") {
      const a = size * 0.5,
        b = size * 0.4,
        rows = Math.floor(half / (b * 2)),
        gap = rows ? half / rows : 1;
      for (let j = -rows; j <= rows; j++)
        for (let i = 0; i * a * 2.1 <= t.length; i++) {
          const r = luckOf(site.seed + 79, i, j + 50),
            s = (i + (j % 2 ? 0.75 : 0.25)) * a * 2.1;
          drop(
            s + r.of(-0.1, 0.1) * a,
            (j * gap * (half - b)) / half,
            r.of(-0.35, 0.35),
            a,
            b,
            stone("pale", r),
            r,
            0.8,
          );
        }
      /* 再找一遍缝：塞更小的 */
      const stretch = 0.12;
      for (let j = 0; j * stretch < t.length; j++) {
        const r = luckOf(site.seed + 83, j);
        for (let i = 0; i < 30; i++) {
          const s = (j + r()) * stretch,
            q = r.of(-1, 1) * (half - b * 0.6),
            k = r.of(0.55, 0.8);
          drop(s, q, r() * 3.14, a * k, b * k, stone("pale", r), luckOf(site.seed + 89, j, i), 0.86);
        }
      }
    }
    const spots = [...holes];
    for (let j = 0; j * 0.1 < t.length; j++) {
      const r = luckOf(site.seed + 97, j),
        p = t.at((j + r()) * 0.1, (r() < 0.5 ? -1 : 1) * site.r * r.of(0.7, 0.99));
      if (fits(world, p.x, p.z, 0.02)) spots.push([p.x, p.z]);
    }
    const green = scatterSprouts(spots, { many: num(v, "grass"), size: 0.34, seed: site.seed });
    const lone = strays(t, site.r, site.seed, world, { many: 14, size: size * 0.8, square: true });
    for (const p of lone)
      puts.push({
        piece: p.luck() < 0.3 ? EDGE + Math.floor(p.luck() * EDGES) : stone(p.luck.pick(HUES), p.luck),
        m: place([p.x, -0.003, p.z], p.yaw, [p.size * 10, 1, p.size * 7]),
        lie: true,
        tint: p.luck.of(0.93, 1.05),
      });
    const cut = brinks(t, site.r, site.seed, world),
      dirt = tread(t, site, world, FIRST + cut.length, {
        square: true,
        half: site.r,
        soil: 1,
        earth: "loam",
        worn: 0.3,
      });
    cut.forEach((b, i) => puts.push({ piece: FIRST + i, m: b.m }));
    puts.push(...dirt.puts);
    return {
      puts,
      own: [...cut.map((b) => b.piece), ...dirt.own],
      skirt: { spots: green },
      feet: [...bed(t, site.r * 0.97, site.seed, { square: true }), ...strayFeet(lone, 1.3)],
      blocks: deck(t, site.r, num(v, "thick")),
    };
  },
};

/* ---------- 铺成一整片 ---------- */
/** 一颗嵌好的石子。cheap 是铺底的：边少几条，几米外只剩一个小鼓包；tiny 是塞缝的，近处也只有一个小鼓包 */
type Egg = {
  x: number;
  z: number;
  yaw: number;
  a: number;
  b: number;
  h: number;
  c: T.Color;
  kind?: "cheap" | "tiny";
};
/** 一整片要一千多颗，几十颗合成一件，远近换级才跟得上，也不用一颗颗地摆 */
const inlay = (into: Solid, o: Egg, seed: number, detail: 0 | 1 | 2) =>
  pebble(into, { ...o, n: o.kind === "tiny" ? 5 : o.kind ? 6 : 7 }, dice(seed), detail);
type At = (s: number, q: number) => [x: number, z: number];
/** 沿着外沿的一圈走 s 米、往外偏 q 米是哪里 */
const along = (rim: Rim): At => {
  const n = rim.at.length,
    step = rim.long / n;
  return (s, q) => {
    const t = (((s / step) % n) + n) % n,
      i = Math.floor(t),
      f = t - i,
      [a, b] = [rim.at[i % n], rim.at[(i + 1) % n]],
      nx = a.nx + (b.nx - a.nx) * f,
      nz = a.nz + (b.nz - a.nz) * f,
      l = Math.hypot(nx, nz) || 1;
    return [a.x + (b.x - a.x) * f + (nx / l) * q, a.z + (b.z - a.z) * f + (nz / l) * q];
  };
};
/**
 * 一片小广场的地面，从外往里：一溜长石头收边、一道深线、一圈花边、一白一深两道线、
 * 顺着边一圈圈排的底子，正中一朵大团花。全用自己的坐标，见 court.ts
 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const way = str(v, "way"),
    loose = num(v, "loose"),
    hue = num(v, "hue"),
    h = num(v, "thick"),
    /* 地方越大，花样和石子一起放大：看着一样满，颗数不会跟着面积翻上去 */
    K = Math.min(2, Math.max(0.82, (lot.area / 3.8) ** 0.38)),
    size = Math.min(num(v, "size") * 1.23 * K, lot.most * 0.12),
    A = size * 0.62,
    B = size * 0.42,
    edge = 0.029 * num(v, "rim") * K,
    eggs = new Map<string, Egg[]>(),
    holes: [number, number][] = [],
    taken = new Floor(Math.max(size * 1.3, edge * 2.1)),
    TILE = 0.3 * K,
    dyes = Object.fromEntries([
      ...HUES.map((q) => [q, hueOf(v, q)] as const),
      ["base", ink(str(v, "base"))] as const,
    ]) as Record<Hue | "base", T.Color>;
  let nth = 0;
  /** 嵌一颗。group 是和哪几颗合成一件；tight 是和别的石子至少隔几成 */
  const set = (
    [x, z]: [number, number],
    yaw: number,
    a: number,
    b: number,
    tone: Hue | "base",
    group?: string,
    tight = 0.8,
    high = 1,
    kind?: Egg["kind"],
  ) => {
    const far = Math.max(0, a - b),
      ends = far > b * 0.2 ? [-far, far] : [0],
      at = ends.map((d) => ({ x: x + Math.cos(yaw) * d, z: z - Math.sin(yaw) * d, r: b }));
    if (bar && bar(x, z) < b) return false;
    if (at.some((e) => taken.hit(e.x, e.z, b, tight))) return false;
    for (const e of at) taken.add(e);
    nth++;
    const r = dice(Math.floor(hash(Math.round(x * 300), Math.round(z * 300), seed + 61) * 1e9));
    /* 正中的团花和收边不掉，掉了就不像一朵花了 */
    if (r() < num(v, "lost") && tight && tone !== "base") {
      holes.push([x, z]);
      return true;
    }
    const warm = (r() - 0.5) * hue,
      deep = 0.93 + r() * 0.13,
      c = dyes[tone].clone();
    c.r *= (1 + warm * 0.08) * deep;
    c.g *= (1 + warm * 0.02) * deep;
    c.b *= (1 - warm * 0.1) * deep;
    /* 花是一瓣一件，别的按地方分：挨着的几十颗合成一件 */
    const key = group ?? Math.floor(x / TILE) + "," + Math.floor(z / TILE),
      grow = r.of(0.95, 1.05),
      egg = {
        x,
        z,
        yaw: yaw + (r() - 0.5) * 0.4 * loose,
        a: a * grow,
        b: b * grow,
        h: h * high * r.of(0.9, 1.1),
        c,
        kind,
      },
      l = eggs.get(key);
    if (l) l.push(egg);
    else eggs.set(key, [egg]);
    return true;
  };
  /** 沿着一条线一颗接一颗，长的那头顺着线。返回放了几颗 */
  const string = (
    line: (k: number) => [number, number],
    tone: Hue,
    o: { a?: number; b?: number; tight?: number; high?: number; fine?: number } = {},
  ) => {
    const { a = A, b = B, tight = 0.62, high = 1, fine = 24 } = o,
      p = Array.from({ length: fine + 1 }, (_, k) => line(k / fine)),
      run = [0];
    for (let k = 1; k <= fine; k++)
      run.push(run[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    const n = Math.max(1, Math.round(run[fine] / (a * 2.12)));
    for (let j = 0, k = 1; j < n; j++) {
      const want = ((j + 0.5) / n) * run[fine];
      while (k < fine && run[k] < want) k++;
      const f = (want - run[k - 1]) / Math.max(1e-6, run[k] - run[k - 1]),
        [x0, z0] = p[k - 1],
        [x1, z1] = p[k];
      set(
        [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f],
        heading(x1 - x0, z1 - z0),
        a,
        b,
        tone,
        undefined,
        tight,
        high,
      );
    }
  };
  /** 一朵小花：花心一颗，外面一圈瓣 */
  const bud = (x: number, z: number, far: number, turn: number, petal: Hue, eye: Hue) => {
    const n = 6,
      a = far * 0.36,
      b = Math.min(far * 0.27, a * 0.8);
    set([x, z], turn, far * 0.24, far * 0.24, eye, undefined, 0.6, 1.2);
    for (let k = 0; k < n; k++) {
      const q = turn + (k / n) * 6.2832;
      set([x + Math.cos(q) * far * 0.64, z - Math.sin(q) * far * 0.64], q, a, b, petal, undefined, 0.5, 1.12);
    }
  };

  /* 收边：一溜长石头 */
  let depth = 0.004;
  if (edge > 0.004) {
    for (const e of edging(lot, edge * 2, 0, (i) => edge * (2.9 + 1.8 * luckOf(seed + 17, i)()), {
      out: depth,
    }))
      set([e.x, e.z], heading(-e.nz, e.nx), e.long * 0.49, edge * 0.94, "base", undefined, 0.4, 1.5);
    depth += edge * 2 + 0.003 * K;
  }
  /** 顺着边的一道线 */
  const ring = (d: number, tone: Hue) => {
    for (const rim of lot.rims(d, 0.03)) {
      const at = along(rim),
        n = Math.max(6, Math.round(rim.long / (A * 2.08)));
      for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) / n) * rim.long,
          [x0, z0] = at(s - 0.01, 0),
          [x1, z1] = at(s + 0.01, 0);
        set(at(s, 0), heading(x1 - x0, z1 - z0), A, B, tone, undefined, 0.6);
      }
    }
  };
  ring(depth + B, "dark");
  depth += B * 2 + 0.002 * K;
  /* 花边：沿着边一个花样接一个花样，正好排整数个 */
  const wide = num(v, "band") * K,
    lines = B * 4 + 0.006 * K,
    /* 地方小就让花边窄一点，再小就不要，得给里面留出地方 */
    room = lot.most * 0.52 - depth - lines,
    W = Math.min(wide, room) < B * 5 ? 0 : Math.min(wide, room);
  if (W) {
    const H = W / 2 - B * 0.2;
    for (const rim of lot.rims(depth + W / 2, 0.03)) {
      const at = along(rim),
        want = W * (way === "ring" ? 1.12 : way === "wave" ? 2.3 : 1.75) * num(v, "long"),
        n = Math.max(3, Math.round(rim.long / want)),
        p = rim.long / n,
        yawAt = (s: number) => {
          const [x0, z0] = at(s - 0.01, 0),
            [x1, z1] = at(s + 0.01, 0);
          return heading(x1 - x0, z1 - z0);
        };
      for (let k = 0; k < n; k++) {
        const s0 = k * p,
          odd = k % 2 === 1;
        if (way === "diamond") {
          /* 一来一回两道折线，交叉成一串菱形；每个菱形里一朵花，隔一个换一种颜色 */
          const top = H - B;
          for (const q of [-1, 1]) {
            string((u) => at(s0 + u * p * 0.5, q * u * top), "dark");
            string((u) => at(s0 + (0.5 + u * 0.5) * p, q * (1 - u) * top), "dark");
          }
          bud(
            ...at(s0 + p / 2, 0),
            Math.min(H * 0.66, p * 0.29),
            yawAt(s0 + p / 2),
            "warm",
            odd ? "white" : "dark",
          );
          for (const q of [-1, 1])
            for (const [a, d] of [
              [0, 0.42],
              [-0.13, 0.78],
              [0.13, 0.78],
            ])
              set(
                at(s0 + a * p, q * d * H),
                yawAt(s0) + (a ? 0 : 1.57),
                A * 0.8,
                B * 0.9,
                a ? "white" : "warm",
                undefined,
                0.6,
              );
        } else if (way === "ring") {
          /* 一个个圆，里头一朵花；圆和圆之间上下各补两颗 */
          const R = Math.min(H, p / 2) - B,
            [x, z] = at(s0 + p / 2, 0);
          string((u) => [x + Math.cos(u * 6.2832) * R, z + Math.sin(u * 6.2832) * R], "dark", { a: A * 0.9 });
          bud(x, z, (R - B) * 0.94, yawAt(s0 + p / 2), odd ? "white" : "warm", odd ? "warm" : "dark");
          for (const q of [-1, 1])
            for (const d of [0.5, 0.9])
              set(
                at(s0, q * d * H),
                yawAt(s0) + 1.57,
                A * 0.7,
                B * 0.9,
                d < 0.6 ? "white" : "warm",
                undefined,
                0.55,
              );
        } else {
          /* 几道一样的弯线并排走，深深浅浅地换 */
          const rows = Math.max(3, Math.round((W * 0.68) / (B * 2.1))),
            gap = (W * 0.68) / rows,
            tones: Hue[] = ["dark", "white", "warm", "white", "dark", "pale", "warm"];
          for (let j = 0; j < rows; j++)
            string(
              (u) => at(s0 + u * p, (j - (rows - 1) / 2) * gap + Math.sin(u * 6.2832) * W * 0.17),
              tones[j % tones.length],
              { b: Math.min(B, gap * 0.48) },
            );
        }
      }
    }
    depth += W;
    ring(depth + B, "white");
    ring(depth + B * 3 + 0.002 * K, "dark");
    depth += lines;
  }

  /* 正中的大团花 */
  const { mid } = lot,
    free = Math.min(mid.d - depth - B, bar ? bar(mid.x, mid.z) : 9),
    R = str(v, "middle") === "rose" ? Math.min(0.62 * K, free * (free > 0.3 * K ? 0.9 : 0.96)) : 0,
    turn = lot.axis,
    pt = (a: number, far: number): [number, number] => [
      mid.x + Math.cos(a + turn) * far,
      mid.z - Math.sin(a + turn) * far,
    ],
    /** 绕着正中的一圈。radial 是一颗颗朝外立着 */
    hoop = (far: number, tone: (i: number) => Hue, radial = false, a = A, b = B) => {
      const n = 2 * Math.round((3.1416 * far) / ((radial ? b : a) * 2.1));
      for (let i = 0; i < n; i++) {
        const q = ((i + 0.5) / n) * 6.2832;
        set(pt(q, far), q + turn + (radial ? 0 : 1.5708), a, b, tone(i), "m" + Math.floor((i / n) * 8), 0.6);
      }
    };
  if (R > B * 6) {
    if (R < A * 8.5) {
      /* 地方小：一朵六瓣的，外面箍一圈 */
      hoop(R - B, () => "dark");
      bud(mid.x, mid.z, R - B * 2.4, turn, "warm", "dark");
    } else {
      const rim = R - B,
        /* 最外面一深圈，往里一圈朝外立着的，再一深圈 */
        rays = rim - B - A * 1.04,
        line = rays - A * 1.04 - B;
      hoop(rim, () => "dark");
      hoop(rays, (i) => (Math.floor(i / 2) % 2 ? "white" : "warm"), true);
      hoop(line, () => "dark");
      /*
       * 花：一圈一圈地排。花瓣里的一颗颗朝外立着，一瓣暖一瓣白；瓣和瓣之间是深色的，横着排。
       * 深的把花瓣衬出来，远远地也看得清
       */
      const N = R > A * 17 ? 10 : 8,
        tip = line - B * 0.9,
        eye = B * 1.5,
        root = eye + A * 1.9,
        full = (far: number) =>
          Math.max(0, Math.sin(Math.min(1, (far - root + A) / (tip - root + A * 1.6)) * 3.1416)) ** 0.62 *
          0.84;
      /* 花心单算一件，正好在正中：铺的时候最后一个落下，收的时候头一个走，和地上的草一个拍子 */
      set(pt(0, 0), turn, eye, eye, "dark", "eye", 0, 1.3);
      for (let i = 0; i < 8; i++) {
        const q = (i / 8) * 6.2832;
        set(pt(q, eye + A * 0.86), q + turn, A * 0.86, B * 0.9, i % 2 ? "white" : "warm", "eye", 0, 1.15);
      }
      const rows = Math.max(2, Math.round((tip - root) / (A * 1.55))),
        pace = (tip - root) / rows;
      for (let k = 0; k < rows; k++) {
        const far = root + (k + 0.5) * pace,
          slots = Math.max(2, Math.round(((6.2832 / N) * far) / (B * 2.12)));
        for (let i = 0; i < N; i++)
          for (let j = 0; j < slots; j++) {
            const u = ((j + 0.5) / slots) * 2 - 1,
              inside = Math.abs(u) < full(far),
              q = ((i + (u + 1) / 2) / N) * 6.2832;
            set(
              pt(q, far + (inside ? 0 : B * 0.12)),
              q + turn + (inside ? 0 : 1.5708),
              inside ? A : Math.min(A, ((3.1416 / N) * far) / slots + B * 0.55),
              B * 0.98,
              inside ? (i % 2 ? "white" : "warm") : "dark",
              "f" + i,
              0,
              inside ? 1.12 : 0.92,
            );
          }
      }
    }
  }
  /* 底子：顺着边一圈一圈往里排，碰到团花为止 */
  const a = size * 0.66,
    b = size * 0.5,
    ground = (x: number, z: number) => lot.deep(x, z) > 0.02 && !(R && Math.hypot(x - mid.x, z - mid.z) < R);
  for (let d = depth + b, k = 0; d < lot.most - b && k < 40; d += b * 2.06, k++) {
    let some = false;
    for (const rim of lot.rims(d, 0.03)) {
      const at = along(rim),
        n = Math.max(3, Math.round(rim.long / (a * 2.1)));
      for (let i = 0; i < n; i++) {
        const s = ((i + (k % 2) * 0.5) / n) * rim.long,
          p = at(s, 0);
        if (!ground(...p)) continue;
        const [x0, z0] = at(s - 0.01, 0),
          [x1, z1] = at(s + 0.01, 0);
        if (set(p, heading(x1 - x0, z1 - z0), a, b, "pale", undefined, 0.84, 0.92, "cheap")) some = true;
      }
    }
    if (!some) break;
  }
  /* 花样里和接头的地方还空着的，拿小的塞满：先大一点的，再小的 */
  const [x0, z0, x1, z1] = lot.box;
  for (const [round, k] of [0.8, 0.52].entries()) {
    const hop = b * k * 1.5;
    for (let i = 0; x0 + i * hop < x1; i++)
      for (let j = 0; z0 + j * hop < z1; j++) {
        const x = x0 + (i + hash(i, j, seed + 79 + round) * 0.8) * hop,
          z = z0 + (j + hash(i, j, seed + 89 + round) * 0.8) * hop;
        if (taken.hit(x, z, b * k, 0.86)) continue;
        if (lot.deep(x, z) < (edge > 0.004 ? edge * 2 : 0.01) + b * k) continue;
        set([x, z], hash(i, j, seed + 99) * 3.14, a * k * 0.9, b * k, "pale", undefined, 0.86, 0.85, "tiny");
      }
  }

  const spots = [...holes];
  for (const l of lot.rims(edge * 1.2, 0.09))
    l.at.forEach((p, i) => {
      if (luckOf(seed + 97, i)() < 0.2) spots.push([p.x, p.z]);
    });
  const puts: Put[] = [],
    own: Piece[] = [],
    look = JSON.stringify(["thick", "pale", "dark", "warm", "base"].map((k) => v[k]));
  for (const [name, l] of eggs) {
    const x = l.reduce((s, e) => s + e.x, 0) / l.length,
      z = l.reduce((s, e) => s + e.z, 0) / l.length,
      mine = l.map((e) => ({ ...e, x: e.x - x, z: e.z - z }));
    own.push({
      flat: true,
      key: `mosaic-lot|${lot.key}|${seed}|${name}|${look}|${[v.way, v.size, v.long, v.rim, v.loose, v.hue, v.lost, v.band, v.middle].join()}|${nth}`,
      make(detail) {
        const q = lump();
        mine.forEach((e, i) => inlay(q.solid, e, i * 37 + 5, detail));
        return q;
      },
    });
    puts.push({ piece: FIRST + own.length - 1, m: place([x, 0, z]), lie: true });
  }
  const green = scatterSprouts(spots, { many: num(v, "grass") * 0.65, size: 0.34, seed });
  const dirt = carpet(lot, seed, FIRST + own.length, { earth: "loam" }, bar);
  puts.push(...dirt.puts);
  own.push(...dirt.own);
  return {
    puts,
    own,
    skirt: { spots: green },
    feet: floor(lot, seed, { bare: 0.012, trim: 0.35, dark: 0.2, firm: true }, 0.004, bar),
    blocks: plates(lot, h, 0.02),
  };
};
/** 自己这一片的零件排在公用的后面，从这个编号起 */
const FIRST = HUES.length * EACH + EDGES + ROSES + BLOOMS;

export default mosaic;
