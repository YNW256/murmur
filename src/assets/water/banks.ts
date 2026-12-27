import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import { contours, evenly } from "../../engine/kit/contour";
import type { WoodInk } from "../../engine/kit/limb";
import { plank } from "../../engine/kit/limb";
import { stoneBlock, type StoneInk } from "../../engine/kit/stone";
import {
  defaults,
  type Asset,
  type Block,
  type Foot,
  type Piece,
  type Pool,
  type Put,
  type Site,
  type Values,
  type World,
} from "../../engine/things/types";
import { log } from "../fences/wood";
import { turned } from "../houses/slab";
import { kerb, KERBS } from "../stones/kerb";
import { hew, PEBBLE_TINTS, rockLook } from "../stones/rock";
import { reeds } from "./reeds";
import { cobble, cobbles } from "./shore";

/* 岸的几种做法：石头一圈、沙岸、草岸、木桩、砌石、木栈。水塘、湖、溪水都用它；水面怎么画不归这里管 */

/** 岸线上的一点，(nx, nz) 朝岸上 */
export type Edge = { x: number; z: number; nx: number; nz: number };
/** 一条岸线，每隔 GAP 一个点；ring 是首尾相接的 */
export type Shore = { at: Edge[]; ring: boolean };
const GAP = 0.04;
export const BANKS: [string, string][] = [
  ["few", "几块石头"],
  ["ring", "石头一圈"],
  ["sand", "沙岸"],
  ["grass", "香蒲"],
  ["stakes", "木桩"],
  ["kerb", "砌石"],
];

/** 一串圆合起来的外轮廓 */
export const outline = (beads: Pool["beads"]): Shore[] => {
  const cell = 0.05,
    most = Math.max(...beads.map((b) => b.r)) + cell * 3,
    x0 = Math.min(...beads.map((b) => b.x)) - most,
    z0 = Math.min(...beads.map((b) => b.z)) - most,
    w = Math.ceil((Math.max(...beads.map((b) => b.x)) + most - x0) / cell) + 1,
    h = Math.ceil((Math.max(...beads.map((b) => b.z)) + most - z0) / cell) + 1,
    deep = (x: number, z: number) =>
      beads.reduce((d, b) => Math.max(d, b.r - Math.hypot(b.x - x, b.z - z)), -9),
    v = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[j * w + i] = deep(x0 + i * cell, z0 + j * cell);
  return contours({ v, w, h, x0, z0, cell }, 0)
    .map((raw) => evenly(raw, GAP).at)
    .map((l) => ({
      ring: true,
      at: l.map(([x, z], i) => {
        /* 前后各看几个点，朝向才不会一抖一抖的 */
        const [a, b] = [l[(i + l.length - 4) % l.length], l[(i + 4) % l.length]],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          [nx, nz] = [(b[1] - a[1]) / d, (a[0] - b[0]) / d],
          out = deep(x + nx * 0.02, z + nz * 0.02) < deep(x - nx * 0.02, z - nz * 0.02) ? 1 : -1;
        return { x, z, nx: nx * out, nz: nz * out };
      }),
    }));
};
/** 溪水的两边。隔多远一个点只看离起笔多远，接着往下画时前面的不动 */
export const bothSides = (beads: Pool["beads"]): Shore[] =>
  [-1, 1].map((k) => {
    const raw = beads.map((b, i) => {
        const [p, q] = [beads[Math.max(0, i - 1)], beads[Math.min(beads.length - 1, i + 1)]],
          d = Math.hypot(q.x - p.x, q.z - p.z) || 1,
          [nx, nz] = [(-(q.z - p.z) / d) * k, ((q.x - p.x) / d) * k];
        return { x: b.x + nx * b.r, z: b.z + nz * b.r, nx, nz };
      }),
      at: Edge[] = [];
    let left = 0;
    for (let i = 1; i < raw.length; i++) {
      const [a, b] = [raw[i - 1], raw[i]],
        d = Math.hypot(b.x - a.x, b.z - a.z);
      for (; left < d; left += GAP) {
        const t = left / d,
          /* 急弯的里侧，边线会自己打结：落回别的水里的点不要 */
          p = {
            x: a.x + (b.x - a.x) * t,
            z: a.z + (b.z - a.z) * t,
            nx: a.nx + (b.nx - a.nx) * t,
            nz: a.nz + (b.nz - a.nz) * t,
          };
        if (beads.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r * 0.96)) at.push(p);
      }
      left -= d;
    }
    return { at, ring: false };
  });

/** 请别的摆件来做客：睡莲、香蒲长在水塘里，用的还是它们自己的零件 */
export const guest = (
  a: Asset,
  site: Site,
  more: Values,
  world: World,
  use: (p: Piece) => number,
): { puts: Put[]; feet: Foot[] } => {
  const v = { ...defaults(a), ...more },
    l = a.lay(site, v, world),
    all = [...a.pieces(v), ...(l.own ?? [])];
  /* 同一塘里请来好几丛，名字前面加上是哪一丛 */
  const who = site.points[0].map((q) => Math.round(q * 100)).join();
  return {
    puts: l.puts.map((p) => ({ ...p, piece: use(all[p.piece]), as: p.as && `${who}|${p.as}` })),
    feet: l.feet,
  };
};

const KINDS = 5;
/** 岸边的小石子，做成半径一分米，摆的时候再缩 */
const pebble = (i: number, c: StoneInk): Piece => ({
  key: `bank-pebble|${i}|${JSON.stringify(c)}`,
  crowd: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 61 + 7);
    hew(
      stoneBlock({
        size: [0.1 * r.of(0.95, 1.2), 0.11 * r.of(0.8, 1), 0.09],
        cuts: detail === 2 ? 9 : 14,
        uneven: 0.15,
        seed: i * 43 + 11,
        sunk: 0.22,
      }),
      { ...rockLook(c, { height: 0.12, seed: i, round: 0.55 }), hideBelow: 1 },
      l.solid,
    );
    return l;
  },
});
/** 护岸的短木桩：顶上锯平，高高低低。一条溪水要上百根，所以只有三四十个面 */
export const bankStake = (i: number, c: WoodInk): Piece => ({
  key: `bank-stake|${i}|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 29 + 5),
      R = 0.038 * r.of(0.88, 1.12),
      h = 0.04 + 0.075 * ((i * 0.618) % 1),
      [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
      pale = blend(light, ink("#fff0d2"), 0.4);
    turned(
      l.solid,
      [
        [R * 1.04, -0.2],
        [R, h - 0.008],
        [R - 0.008, h],
        [0, h],
      ],
      [8, 7, 5][detail],
      {
        stuff: "wood",
        crisp: true,
        seed: i + 2,
        ink: (t, n) => (n.y > 0.4 ? (n.y > 0.95 ? pale : light) : blend(base, shade, t < 0.1 ? 0.35 : 0.05)),
      },
    );
    return l;
  },
});
/** 木栈的一块板，长的方向是 z：里头那端架在水上 */
const walkBoard = (i: number, c: WoodInk): Piece => ({
  key: `bank-board|${i}|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump();
    l.solid.add(
      plank({
        size: [0.36, 0.028, 0.092],
        bevel: 0.005,
        wonky: 0.05,
        colours: c,
        seed: i * 31 + 9,
        plain: detail === 2,
      }),
      place([0, 0, 0], Math.PI / 2),
    );
    return l;
  },
});

export type BankMade = {
  puts: Put[];
  feet: Foot[];
  blocks: Block[];
  spots: { x: number; z: number; k: number; shy?: boolean }[];
};
/** 照着岸线把一种岸铺出来 */
export const dressBank = (o: {
  kind: string;
  shores: Shore[];
  seed: number;
  /** 石头、木桩多大，1 是平常 */ k?: number;
  stone: StoneInk;
  wood: WoodInk;
  world: World;
  use(p: Piece): number;
}): BankMade => {
  const { use, seed, stone, wood, world } = o,
    K = o.k ?? 1,
    puts: Put[] = [],
    feet: Foot[] = [],
    blocks: Block[] = [],
    spots: BankMade["spots"] = [],
    rocks = cobbles("bank", stone);
  o.shores.forEach(({ at, ring }, n) => {
    const long = at.length * GAP,
      r = dice(seed * 41 + n * 7 + 3),
      own = (i: number) => dice(seed * 67 + n * 991 + i * 13),
      /** 沿着岸走 s 米、往岸上退 q 米 */
      spot = (s: number, q: number) => {
        const i = Math.round(s / GAP),
          p = at[ring ? ((i % at.length) + at.length) % at.length : Math.min(at.length - 1, Math.max(0, i))];
        return { x: p.x + p.nx * q, z: p.z + p.nz * q, yaw: Math.atan2(p.nx, p.nz) };
      },
      /** 隔差不多 gap 米一个，一共几个、实际隔多远。围成一圈的要正好接上；没画完的隔多远是定死的，前面的才不动 */
      paced = (gap: number, least = 1): [many: number, gap: number] => {
        const m = Math.max(least, ring ? Math.round(long / gap) : Math.floor(long / gap));
        return [m, ring ? long / m : gap];
      },
      room = (p: { x: number; z: number }) => (world.edge?.(p.x, p.z) ?? 9) > 0.16,
      lay = (s: number, q: number, size: number, i: number) => {
        const p = spot(s, q),
          c = cobble(p.x, p.z, size, seed * 71 + n * 503 + i, 0.07, false);
        if (!room(p)) return;
        puts.push({ ...c.put, piece: use(rocks[c.put.piece]) });
        feet.push({ ...c.foot, clear: 1, bare: 0.02 });
      };
    if (at.length < 4) return;
    if (o.kind === "ring") {
      /* 一块挨一块，大小掺着来；留一个口子好走到水边 */
      const from = ring ? r() * long : 0,
        open = ring ? Math.min(0.5, long * 0.14) : 0;
      let s = 0;
      for (let i = 0; s < long - open - 0.05; i++) {
        const d = own(i),
          big = i % 4 === 1,
          size = (big ? d.of(0.1, 0.135) : d.of(0.052, 0.088)) * K;
        /* 溪水两边隔一段空一截 */
        if (!ring && d() < 0.16) {
          s += d.of(0.15, 0.32);
          continue;
        }
        lay(from + s + size * 0.9, size * d.of(0, 0.3), size, i);
        if (big && d() < 0.7)
          lay(from + s + size * d.of(0.2, 1.6), size * d.of(1.1, 1.4), size * 0.55, i + 300);
        s += size * d.of(1.6, 1.85);
      }
    }
    if (o.kind === "sand") {
      /* 一小把一小把的石子，中间空着 */
      const [heaps, gap] = paced(0.7, ring ? 2 : 0);
      for (let i = 0; i < heaps; i++) {
        const d = own(i),
          s = (i + d.of(0.15, 0.85)) * gap;
        if (i % 3 === 0) lay(s, 0.05, d.of(0.075, 0.12) * K, i);
        for (let k = 0; k < 6; k++) {
          const p = spot(s + d.of(-0.2, 0.2), d.of(0.025, 0.15)),
            size = d.of(0.016, 0.036) * K;
          if (!room(p)) continue;
          puts.push({
            piece: use(pebble(Math.floor(d() * KINDS), stone)),
            m: place([p.x, -size * 0.12, p.z], d() * 6.28, [size * 10, size * d.of(7, 10), size * 10]),
            tint: d.pick(PEBBLE_TINTS),
            shy: true,
          });
        }
      }
    }
    if (o.kind === "kerb") {
      const [m, gap] = paced(0.186 * K, ring ? 6 : 0);
      for (let i = 0; i < m; i++) {
        const d = own(i),
          p = spot((i + 0.5) * gap, 0.035);
        if (!room(p)) continue;
        puts.push({
          piece: use(kerb((i * 3 + Math.floor(d() * 2)) % KERBS, stone)),
          m: place(
            [p.x, d.of(-0.006, 0.004), p.z],
            p.yaw + d.of(-0.03, 0.03),
            [gap / 0.186, 1, K],
            d.of(-0.02, 0.02),
          ),
          tint: d.of(0.94, 1.07),
          wet: "span",
          shy: true,
        });
        feet.push({ x: p.x, z: p.z, rx: 0.09 * K, rz: 0.05 * K, yaw: p.yaw, bare: 0.025, dark: 0.35 });
        blocks.push({ t: "slab", x: p.x, z: p.z, rx: 0.09, rz: 0.055, yaw: p.yaw, top: 0.055 });
      }
    }
    if (o.kind === "stakes") {
      const [m, gap] = paced(0.075 * K);
      for (let i = 0; i < m; i++) {
        const d = own(i),
          p = spot((i + 0.5) * gap, 0.012);
        /* 掉了几根 */
        if (d() < 0.05 || !room(p)) continue;
        puts.push({
          piece: use(bankStake(Math.floor(d() * 7), wood)),
          m: place([p.x, 0, p.z], d() * 6.28, K, d.of(-0.06, 0.06), d.of(-0.06, 0.06)),
          tint: d.of(0.92, 1.08),
          wet: "span",
          shy: true,
        });
        if (i % 2) feet.push({ x: p.x, z: p.z, rx: 0.07, rz: 0.04, yaw: p.yaw, bare: 0.02, dark: 0.4 });
      }
    }
    if (o.kind === "grass") {
      /* 两三处香蒲，一处两三丛，高矮不一样；别处是宽叶草 */
      const [heaps, gap] = paced(ring ? 1.7 : 1.15, ring ? 2 : 0),
        from = ring ? r() * long : 0.45 + r() * 0.3;
      for (let i = 0; i < heaps; i++) {
        const d = own(i),
          s = from + (i + d.of(-0.2, 0.2)) * gap;
        [
          [0, -0.045, 0.21 * K],
          [d.of(0.13, 0.18) * K, d.of(-0.02, 0.02), 0.165 * K],
          [-d.of(0.12, 0.17) * K, d.of(-0.05, 0), 0.135 * K],
        ].forEach(([f, q, size], k) => {
          const p = spot(s + f, q);
          if ((k === 2 && d() < 0.55) || !room(p)) return;
          const g = guest(
            reeds,
            {
              points: [[p.x, p.z]],
              r: size * d.of(0.95, 1.15),
              seed: Math.floor(d() * 900),
              yaw: d() * 6.28,
            },
            /* 一处就是两三丛，每丛自己少长几片，不然一条溪光香蒲就上万个面 */ { leaves: 10, heads: 2 },
            world,
            use,
          );
          puts.push(...g.puts);
          feet.push(...g.feet);
        });
        for (let k = 0; k < 4; k++) {
          const p = spot(s + d.of(-0.5, 0.5), d.of(0.05, 0.1));
          spots.push({ x: p.x, z: p.z, k: d.of(0.8, 1.25), shy: true });
        }
      }
    }
    if (o.kind === "deck") {
      /* 沿着岸铺小半圈木板，里头架在水上，隔几块立一根桩 */
      const from = 0,
        m = Math.floor((long * (ring ? 0.44 : 0.5)) / 0.099),
        high = 0.075;
      for (let i = 0; i < m; i++) {
        const d = own(i),
          p = spot(from + i * 0.099, 0.045 + d.of(-0.012, 0.012));
        if (!room(spot(from + i * 0.099, 0.2))) continue;
        puts.push({
          piece: use(walkBoard(i % KINDS, wood)),
          m: place([p.x, high - 0.014 + d.of(-0.002, 0.002), p.z], p.yaw + d.of(-0.02, 0.02)),
          tint: d.of(0.91, 1.08),
          wet: "span",
        });
        feet.push({
          x: p.x,
          z: p.z,
          rx: 0.06,
          rz: 0.18,
          yaw: p.yaw,
          bare: 0.02,
          dark: 0.6,
          over: true,
        });
        blocks.push({ t: "slab", x: p.x, z: p.z, rx: 0.055, rz: 0.18, yaw: p.yaw, top: high });
        if (i % 5 === 1 || i === m - 1 || !i)
          for (const q of [-0.13, 0.215]) {
            const e = spot(from + i * 0.099, q);
            puts.push({
              piece: use(bankPost(q < 0 ? 0 : 1, wood)),
              m: place([e.x, 0, e.z], d() * 6),
              wet: "span",
            });
          }
      }
    }
  });
  return { puts, feet, blocks, spots };
};
const bankPost = (i: number, c: WoodInk): Piece => ({
  key: `bank-post|${i}|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump();
    log({ r: 0.03, h: i ? 0.1 : 0.14, sunk: 0.3, seed: i * 17 + 3, detail, colours: c }, l.solid);
    return l;
  },
});
