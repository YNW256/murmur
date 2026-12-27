import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import { stoneBlock, STONE, type StoneInk } from "../../engine/kit/stone";
import type { Block, Detail, Foot, Knob, Piece, Put, Values } from "../../engine/things/types";
import { num, str, type Asset } from "../../engine/things/types";
import { timber, turned, vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { bouquet } from "../props/greens";
import { hew, PEBBLE_TINTS, rockLook } from "../stones/rock";
import { board } from "./boards";
import { nugget, nuggetFoot } from "./sunk";
import { bed, fits, heading, luckOf, track } from "../../engine/things/track";
import { tread } from "./tread";

const SLEEPERS = 8,
  STONES = 5,
  /** 石子脚边的暗排在枕木、石子、铁轨、三种矿车后面 */ FEET = SLEEPERS + STONES + 4,
  /** 一截铁轨多长，米。短短一截截接起来，弯道才顺 */ BIT = 0.075,
  GAUGE = 0.19;
/** 一根枕木：和木板路一个画法，两三笔宽纹。长的方向是 x */
const sleeper = (i: number, c: WoodInk, thick: number): Piece => {
  const r = dice(i * 67 + 9),
    [a, b] = [0.3 * r.of(0.94, 1.05), 0.0525 * r.of(0.9, 1.1)],
    j = () => r.of(-0.003, 0.003);
  return board(
    `sleeper|${i}`,
    [
      [-a + j(), -b + j()],
      [a + j(), -b + j()],
      [a + j(), b + j()],
      [-a + j(), b + j()],
    ],
    { thick, nails: false, old: 0, wood: c.base, light: c.light, shade: c.shade, nail: c.shade },
    i,
    false,
    /* 三根里有一根，土从一头漫上来 */
    i % 3 ? undefined : { n: [i % 2 ? 1 : -1, 0], at: a, deep: r.of(0.02, 0.04), skew: r.of(-0.25, 0.25) },
  );
};
/** 一截铁轨：底下一条宽的，上面一条窄的，走轮子的顶磨得亮亮的 */
const bit = (c: StoneInk): Piece => ({
  key: `rail-bit|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump(),
      [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
      half = BIT / 2 + 0.002,
      /* 截面：从右下绕一圈，顶上窄 */
      ring: [z: number, y: number, col: T.Color, edge: number][] =
        detail === 2
          ? [
              [0.017, 0, shade, 0],
              [0.012, 0.044, base, 0],
              [-0.012, 0.044, light, 0],
              [-0.017, 0, base, 0],
            ]
          : [
              [0.023, 0, shade, 0],
              [0.023, 0.009, base, 0],
              [0.0075, 0.016, shade, 0],
              [0.0085, 0.032, base, 0],
              [0.0145, 0.037, base, 0],
              [0.0125, 0.048, light, 0],
              [-0.0125, 0.048, base, 0],
              [-0.0145, 0.037, shade, 0],
              [-0.0085, 0.032, base, 0],
              [-0.0075, 0.016, base, 0],
              [-0.023, 0.009, base, 0],
              [-0.023, 0, shade, 0],
            ];
    for (let k = 0; k + 1 < ring.length; k++) {
      const [z0, y0] = ring[k],
        [z1, y1, , edge] = ring[k + 1],
        d = Math.hypot(z1 - z0, y1 - y0) || 1,
        n = [(y1 - y0) / d, -(z1 - z0) / d],
        col = n[1] > 0.7 ? light : n[1] < -0.3 ? shade : ring[k][2],
        q = [-half, half].map((x) =>
          [ring[k], ring[k + 1]].map(([z, y]) =>
            l.solid.put({ p: [x, y, z], n: [0, n[1], n[0]], ink: col, skin: [x, z + y], edge }, "plaster", 2),
          ),
        );
      l.solid.quad(q[0][0], q[1][0], q[1][1], q[0][1]);
    }
    return l;
  },
});
const IRON: StoneInk[] = [
  { base: "#93857e", light: "#c2b6aa", shade: "#6a5f61", edge: "#d9cfc4" },
  { base: "#a87b63", light: "#cfa58a", shade: "#7a5650", edge: "#e0bda4" },
  { base: "#7f8790", light: "#b3bbbf", shade: "#5b626e", edge: "#cfd5d6" },
];
/** 小矿车：上宽下窄的木斗，两道铁箍，四只小铁轮 */
const wagon = (v: Values, i: number): Piece => ({
  key: `rail-wagon|${i}|${JSON.stringify([v.load, v.sleeper, v.iron])}`,
  make(detail: Detail) {
    const l = lump(),
      wood = woodInk(str(v, "sleeper")),
      iron = IRON[+str(v, "iron")],
      far = detail === 2,
      metal = woodInk(iron.base),
      [L, W, H] = [0.2, 0.135, 0.2],
      low = 0.125,
      /* 四面往外撇 */
      wall = (x: number, z: number, y: number, k: number) => vec(x * (1 + 0.24 * k), y, z * (1 + 0.24 * k));
    timber(l.solid, [vec(-L, low, 0), vec(L, low, 0)], {
      wide: W * 2,
      tall: 0.03,
      colours: wood,
      seed: 2,
      bevel: far ? 0 : 0.006,
    });
    const rows = far ? 1 : 3;
    for (let k = 0; k < rows; k++) {
      const [a, b] = [k / rows, (k + 1) / rows],
        mid = (a + b) / 2,
        y = low + H * mid,
        tall = (H / rows) * 0.97;
      for (const s of [-1, 1]) {
        timber(l.solid, [wall(-L, s * W, y, mid), wall(L, s * W, y, mid)], {
          wide: 0.022,
          tall,
          colours: wood,
          seed: 5 + k * 3 + s,
          bevel: far ? 0 : 0.004,
        });
        timber(l.solid, [wall(s * L, -W, y, mid), wall(s * L, W, y, mid)], {
          wide: 0.022,
          tall,
          colours: wood,
          seed: 9 + k * 3 + s,
          bevel: far ? 0 : 0.004,
        });
      }
    }
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        if (!far)
          timber(l.solid, [wall(x * L, z * W, low - 0.01, 0), wall(x * L, z * W, low + H + 0.012, 1.04)], {
            wide: 0.034,
            tall: 0.034,
            colours: metal,
            seed: 3,
            bevel: 0.005,
          });
        turned(
          l.solid,
          [
            [0, -0.014],
            [0.052, -0.014],
            [0.052, 0.014],
            [0, 0.014],
          ],
          far ? 7 : 12,
          {
            stuff: "plaster",
            crisp: true,
            m: new T.Matrix4()
              .makeTranslation(x * L * 0.62, 0.1, z * (GAUGE / 2 + 0.012))
              .multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
            ink: (_, n) => blend(ink(iron.base), ink(iron.light), Math.abs(n.y) > 0.5 ? 0.35 : 0.05),
          },
        );
      }
    const top = low + H,
      load = str(v, "load");
    if (load === "ore") {
      const stones = [0.115, 0.095, 0.085, 0.08, 0.075, 0.07, 0.065],
        spots = [
          [0, 0],
          [0.13, 0.04],
          [-0.14, -0.03],
          [-0.07, 0.09],
          [0.08, -0.09],
          [0.17, -0.06],
          [-0.17, 0.08],
        ];
      stones.forEach((q, k) => {
        const gem = k % 3 === 1,
          c = gem
            ? { ...STONE, base: "#d9b061", light: "#f2d892", shade: "#a87f52" }
            : { ...STONE, base: "#a39c9f", light: "#c6bfb9", shade: "#7b7683" };
        const one = lump();
        hew(
          stoneBlock({
            size: [q, q * 1.5, q * 0.9],
            cuts: far ? 7 : 11,
            uneven: 0.4,
            seed: k * 7 + i,
            sunk: 0.2,
          }),
          {
            ...rockLook(c, { height: q, seed: k, round: 0.3 }),
            stuff: "mortar",
            hideBelow: undefined,
            open: () => 1,
          },
          one.solid,
        );
        l.solid.add(one.solid, place([spots[k][0], top - 0.05 + (k ? 0 : 0.03), spots[k][1]], k));
      });
      timber(l.solid, [vec(-L, top - 0.05, 0), vec(L, top - 0.05, 0)], {
        wide: W * 2.2,
        tall: 0.02,
        colours: woodInk("#7d6a60"),
        seed: 2,
        bevel: 0,
      });
    } else if (load === "flower")
      bouquet(
        {
          at: vec(0, top - 0.015, 0),
          size: [L * 1.08, 0.1, W * 1.12],
          leaf: 0.088,
          count: far ? 13 : 20,
          blooms: far ? 4 : 11,
          bloom: ["#ee8aa0", "#f0b844", "#b27cc8"][i % 3],
          seed: i * 5 + 3,
          detail: detail === 0 ? 1 : detail,
        },
        l,
      );
    return l;
  },
});
const wood = (key: string, name: string, at: string, roam: string[]): Knob => ({
  t: "col",
  key,
  name,
  at,
  roam,
});
/** 小铁轨：枕木一根根横着，两条细细的铁轨弯过去；有的上面还停着一辆小矿车 */
export const rails: Asset = {
  id: "rail-track",
  name: "小铁轨",
  group: "path",
  place: "line",
  span: 0.32,
  knobs: [
    {
      t: "num",
      key: "pace",
      name: "枕木隔多远",
      min: 0.12,
      max: 0.5,
      step: 0.01,
      at: 0.21,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.17, 0.29],
    },
    {
      t: "num",
      key: "thick",
      name: "枕木多厚",
      min: 0.01,
      max: 0.08,
      step: 0.002,
      at: 0.024,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "crooked",
      name: "摆得多歪",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0.1, 0.9],
    },
    { t: "num", key: "lost", name: "缺几块", min: 0, max: 0.6, step: 0.02, at: 0.04, d: 2, roam: [0, 0.16] },
    { t: "num", key: "stones", name: "碎石多不多", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0, 1] },
    {
      t: "sel",
      key: "load",
      name: "停着的小车",
      at: "none",
      options: [
        ["none", "没有车"],
        ["empty", "空车"],
        ["ore", "一车矿石"],
        ["flower", "一车花"],
      ],
      roam: ["none", "none", "ore", "flower", "flower", "empty"],
    },
    {
      t: "sel",
      key: "iron",
      name: "铁轨",
      at: "0",
      options: [
        ["0", "旧铁"],
        ["1", "生锈"],
        ["2", "青灰"],
      ],
      roam: ["0", "1", "1", "2"],
    },
    wood("sleeper", "枕木颜色", "#8f7159", ["#8f7159", "#8f7159", "#a98a6a", "#8d857d", "#7b5f51"]),
  ],
  rock: false,
  sown: { many: 0.9, tall: 0.9, around: (_s, _v, laid) => laid.feet.filter((f) => f.clear !== 0) },
  staging: { as: ["path"], mood: ["farm", "town", "ruin", "valley", "festival"], wide: 0.4 },
  pieces: (v) => [
    ...Array.from({ length: SLEEPERS }, (_, i) => sleeper(i, woodInk(str(v, "sleeper")), num(v, "thick"))),
    ...Array.from({ length: STONES }, (_, i) => nugget(i, STONE, 0.035, 0.7)),
    bit(IRON[+str(v, "iron")]),
    ...[0, 1, 2].map((i) => wagon(v, i)),
    ...Array.from({ length: STONES }, (_, i) => nuggetFoot(i, 0.035, 0.7)),
  ],
  lay(site, v, world) {
    const s = site.r / 0.32,
      t = track(site, { round: site.r * 0.95, least: site.r * 2.4 }),
      puts: Put[] = [],
      feet: Foot[] = bed(t, site.r * 0.86, site.seed, { square: true }),
      blocks: Block[] = [],
      up = num(v, "thick") * s,
      pace = num(v, "pace") * s,
      crooked = num(v, "crooked");
    for (let i = 0; (i + 0.5) * pace < t.length; i++) {
      const r = luckOf(site.seed + 47, i),
        p = t.at((i + 0.5) * pace + r.of(-0.02, 0.02) * crooked * s, r.of(-0.03, 0.03) * crooked * s),
        yaw = heading(p.dx, p.dz) + Math.PI / 2 + r.of(-0.12, 0.12) * crooked;
      if (r() < num(v, "lost") || !fits(world, p.x, p.z, 0.1)) continue;
      puts.push({
        piece: Math.floor(r() * SLEEPERS),
        m: place([p.x, r.of(-0.004, 0.002) * s, p.z], yaw, s, 0, r.of(-0.02, 0.02) * crooked),
        lie: true,
        tint: r.of(0.88, 1.1),
      });
    }
    const hop = BIT * s;
    for (let i = 0; (i + 1) * hop <= t.length + 1e-6; i++)
      for (const q of [-1, 1]) {
        const off = (q * GAUGE * s) / 2,
          [a, b] = [t.at(i * hop, off), t.at((i + 1) * hop, off)],
          [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2],
          d = Math.hypot(b.x - a.x, b.z - a.z);
        if (!world.inside(x, z)) continue;
        puts.push({
          piece: SLEEPERS + STONES,
          m: place([x, up * 0.98, z], heading(b.x - a.x, b.z - a.z), [(d / hop) * s * 1.02, s, s]),
          lie: true,
        });
      }
    /* 道砟：撒在枕木中间和两头 */
    const stretch = 0.25;
    for (let j = 0; j * stretch < t.length; j++) {
      const r = luckOf(site.seed + 48, j);
      for (let i = 0; i < 8 * num(v, "stones"); i++) {
        const p = t.at((j + r()) * stretch, r.of(-0.92, 0.92) * site.r),
          size = r.of(0.013, 0.036) * s,
          c = r.pick(PEBBLE_TINTS);
        if (!fits(world, p.x, p.z, 0.03) || p.s > t.length) continue;
        puts.push({
          piece: SLEEPERS + Math.floor(r() * STONES),
          m: place([p.x, 0, p.z], r() * 6.28, [size * 10, 1, size * 10]),
          lie: true,
          tint: c.map((w) => w * r.of(0.93, 1.04)) as [number, number, number],
        });
        const stone = puts[puts.length - 1];
        puts.push({ piece: stone.piece - SLEEPERS + FEET, m: stone.m, lie: true });
      }
    }
    if (str(v, "load") !== "none" && t.length > 0.7 * s) {
      const p = t.at(0.5 * s);
      if (fits(world, p.x, p.z, 0.25 * s)) {
        puts.push({
          piece: SLEEPERS + STONES + 1 + (site.seed % 3),
          m: place([p.x, up + 0.048 * s - 0.048 * s, p.z], heading(p.dx, p.dz), s),
          lie: true,
          as: "车",
        });
        blocks.push({ t: "post", x: p.x, z: p.z, r: 0.19 * s, top: 0.34 * s });
      }
    }
    const dirt = tread(t, site, world, FEET + STONES, {
      square: true,
      half: site.r,
      soil: 1,
      earth: "loam",
      worn: 0.5,
      grit: 0.5,
      much: 3,
      grain: 0.009 * s,
    });
    puts.push(...dirt.puts);
    return { puts, own: dirt.own, feet, blocks };
  },
};

export default rails;
