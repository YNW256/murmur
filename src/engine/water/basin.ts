import { Color } from "three";
import { valueNoise } from "../random";
import { toSegment } from "../paint/strokes";
import { farIn } from "../things/lot";
import type { Pool, World } from "../things/types";

/** 岸坡多宽，米：从草皮边一路弯下去，碰到水 */
export const BANK = 0.055;
/** 离地块外沿多远就不再有水，米：外沿弯下去，水会漏出来。从边上流下去的那种不算 */
export const RIM = 0.3;
/** 一格多大，米。水太大时格子跟着放大，最多 MOST 格 */
const CELL = 0.025,
  MOST = 640,
  /** 水底多陡：离岸这么远，就到最深处的六成 */ STEEP = 0.1;
/** 图上“离得很远”记成这个数 */
export const FAR = -1;

/**
 * 把几片水合成一张图：每一格离岸多远（水里为正）、水面多高、往哪流、河床多深。
 * 着色器、别的东西要沉到哪、球浮多高，问的都是它。
 */
export type Basin = {
  key: string;
  pools: Pool[];
  /** 第一格的中心在哪，一共几格，一格多大 */ x0: number;
  z0: number;
  w: number;
  h: number;
  cell: number;
  dist: Float32Array;
  level: Float32Array;
  ground: Float32Array;
  deep: Float32Array;
  /** 流向，两个数一格 */ flow: Float32Array;
  /** 水纹的坐标，三个数一格：顺着水走了多少米、横着偏多少米、这里的水纹画几成（两片水碰头的地方淡掉） */ way: Float32Array;
  /** 颜色和脾气，隔 TINT 格记一份，一份 INKS 个数，见 inkOf */ ink: Float32Array;
  /** 顺着水走到几成，从头漫到尾时用 */ along: Float32Array;
  /** 最宽的地方离岸多远 */ reach: number;
  at(
    x: number,
    z: number,
  ): { d: number; level: number; ground: number; bed: number; flow: [number, number] } | undefined;
};

/** 颜色隔几格记一份 */
export const TINT = 4;
/** 一片水的颜色和脾气排成这么多个数，着色器照这个次序读，四个一行 */
export const INKS = 20;
/** 前面这些在碰头的地方慢慢过渡；后面的（流速）不能掺，掺了水纹会越拉越长 */
const MIXED = 16;
export const inkOf = ({ look: l, deep, flow }: Pool) => {
  const c = (hex: string) => new Color(hex).toArray();
  return [
    ...c(l.shallow),
    l.clear,
    ...c(l.deep),
    l.ripple,
    ...c(l.line),
    l.foam,
    l.mirror,
    l.ice,
    l.crack,
    /* 水越深，离岸越近就越深 */ Math.min(3, 0.15 / deep),
    flow,
    flow ? 1 : 0,
    l.blur,
    l.layer,
  ];
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t,
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** 离岸 d 的地方，地（河床）有多高 */
export const bedAt = (d: number, ground: number, level: number, deep: number) =>
  d <= -BANK
    ? ground
    : d < 0
      ? ground + (level - ground) * (1 + d / BANK) ** 1.7
      : level - deep * (1 - Math.exp(-d / STEEP));

/** 每个圆那里水面多高。溪水顺着流向只降不升；静水处处一样平 */
const levels = (p: Pool, world: World) => {
  if (p.high) return p.high;
  /* 外沿那一圈是往下弯的，那里没有水，也就不能听它的 */
  const dry = (x: number, z: number) => (world.edge?.(x, z) ?? 9) < RIM,
    found = p.beads.map((b) => {
      let y = dry(b.x, b.z) ? Infinity : world.height(b.x, b.z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2,
          r = b.r + BANK,
          x = b.x + Math.cos(a) * r,
          z = b.z + Math.sin(a) * r;
        if (!dry(x, z)) y = Math.min(y, world.height(x, z));
      }
      return y - p.low;
    }),
    some = found.filter(Number.isFinite),
    low = found.map((y) => (Number.isFinite(y) ? y : some.length ? Math.max(...some) : -p.low));
  if (!p.flow) return low.fill(Math.min(...low));
  const soft = low.map((_, i) => {
    const near = low.slice(Math.max(0, i - 4), i + 5);
    return near.reduce((a, b) => a + b, 0) / near.length;
  });
  for (let i = 1; i < soft.length; i++) soft[i] = Math.max(Math.min(soft[i], soft[i - 1]), low[i] - 0.25);
  return soft;
};
/** 顺着地势流：画反了就倒过来 */
const downhill = (p: Pool, world: World): Pool => {
  const a = p.beads[0],
    b = p.beads[p.beads.length - 1];
  return p.flow && !p.spill && !p.high && world.height(b.x, b.z) > world.height(a.x, a.z) + 0.04
    ? { ...p, beads: [...p.beads].reverse() }
    : p;
};

/**
 * 一片水自己的那一层。格子都落在同一张大方格纸上，所以别的水挪动时，这一层可以原样再用，
 * 拖着画、拖着挪时每一步只要重算动的那一片。
 */
type Layer = {
  i0: number;
  j0: number;
  w: number;
  h: number;
  reach: number;
  d: Float32Array;
  /** 说话的分量：几片水叠在一起，谁离自己的岸远，听谁的 */ say: Float32Array;
  level: Float32Array;
  along: Float32Array;
  fx: Float32Array;
  fz: Float32Array;
  /** 水纹的坐标：顺着水、横着，米 */ run: Float32Array;
  off: Float32Array;
  ground: Float32Array;
};
const layers = new Map<string, Layer>();
const layerOf = (raw: Pool, text: string, cell: number, world: World): Layer => {
  const key = text + cell,
    old = layers.get(key);
  if (old) {
    /* 刚用过的排到后面，满了先丢最久没用的 */
    layers.delete(key);
    layers.set(key, old);
    return old;
  }
  const made = paint(downhill(raw, world), cell, world);
  layers.set(key, made);
  for (const k of layers.keys()) {
    if (layers.size <= 40) break;
    layers.delete(k);
  }
  return made;
};
const paint = (p: Pool, cell: number, world: World): Layer => {
  if (p.shore) return flood(p, p.shore, cell, world);
  const { beads } = p,
    last = beads.length - 1,
    /* 图在水外面多留一圈：岸坡，加上织网时会用到的几格 */
    room = BANK + Math.max(0.12, cell * 5) + p.ragged,
    edge = world.edge ?? (() => 9);
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity],
    brink = Infinity;
  for (const b of beads) {
    x0 = Math.min(x0, b.x - b.r);
    x1 = Math.max(x1, b.x + b.r);
    z0 = Math.min(z0, b.z - b.r);
    z1 = Math.max(z1, b.z + b.r);
    brink = Math.min(brink, edge(b.x, b.z) - b.r);
  }
  const i0 = Math.floor((x0 - room) / cell),
    j0 = Math.floor((z0 - room) / cell),
    w = Math.ceil((x1 + room) / cell) - i0 + 1,
    h = Math.ceil((z1 + room) / cell) - j0 + 1,
    n = w * h,
    d = new Float32Array(n).fill(FAR),
    /* 离哪一段最近、走到那一段的几成，合成一个数 */
    where = new Float32Array(n);
  for (let s = 0; s < Math.max(1, last); s++) {
    const a = beads[s],
      b = beads[Math.min(last, s + 1)],
      most = Math.max(a.r, b.r) + room,
      ax = a.x / cell - i0,
      az = a.z / cell - j0,
      dx = b.x / cell - i0 - ax,
      dz = b.z / cell - j0 - az,
      l2 = dx * dx + dz * dz,
      k2 = l2 ? 1 / l2 : 0,
      far = most / cell,
      u0 = Math.max(0, Math.floor(Math.min(0, dx) + ax - far)),
      u1 = Math.min(w - 1, Math.ceil(Math.max(0, dx) + ax + far)),
      v0 = Math.max(0, Math.floor(Math.min(0, dz) + az - far)),
      v1 = Math.min(h - 1, Math.ceil(Math.max(0, dz) + az + far)),
      grow = b.r - a.r;
    for (let j = v0; j <= v1; j++) {
      const z = j - az;
      for (let i = u0, k = j * w + u0; i <= u1; i++, k++) {
        const x = i - ax;
        let t = (x * dx + z * dz) * k2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - dx * t,
          ez = z - dz * t,
          r = a.r + grow * t,
          /* 比已经记下的更靠里才算，先比平方，省掉大半开方 */
          lim = (r - d[k]) / cell,
          e2 = ex * ex + ez * ez;
        if (lim <= 0 || e2 >= lim * lim) continue;
        const q = r - Math.sqrt(e2) * cell;
        if (q < -room) continue;
        d[k] = q;
        where[k] = s + t;
      }
    }
  }
  const high = levels(p, world),
    level = new Float32Array(n),
    along = new Float32Array(n),
    say = new Float32Array(n),
    fx = new Float32Array(n),
    fz = new Float32Array(n),
    run = new Float32Array(n),
    off = new Float32Array(n),
    /* 走到每个圆，一共走了多少米 */
    mile = beads.map(() => 0),
    ground = groundIn(world, i0, j0, w, h, cell, d),
    /* 每个圆那里往哪走 */
    ways = beads.map((_, i) => {
      const a = beads[Math.max(0, i - 1)],
        b = beads[Math.min(last, i + 1)],
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(b.x - a.x) / l, (b.z - a.z) / l];
    }),
    main = Math.hypot(beads[last].x - beads[0].x, beads[last].z - beads[0].z),
    axis =
      main > 1e-3 ? [(beads[last].x - beads[0].x) / main, (beads[last].z - beads[0].z) / main] : [0.94, 0.34],
    /* 离外沿够远的，就不用一格格地问 */
    near = brink < RIM + 0.15,
    raw = p.flow ? d : d.slice();
  for (let i = 1; i <= last; i++)
    mile[i] = mile[i - 1] + Math.hypot(beads[i].x - beads[i - 1].x, beads[i].z - beads[i - 1].z);
  let reach = 0;
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      if (raw[k] <= FAR) continue;
      const x = (i + i0) * cell,
        z = (j + j0) * cell,
        q = where[k],
        s = Math.min(last, q | 0),
        e = Math.min(last, s + 1),
        t = q - s;
      let v = raw[k],
        ux = ways[s][0] + (ways[e][0] - ways[s][0]) * t,
        uz = ways[s][1] + (ways[e][1] - ways[s][1]) * t,
        speed = p.flow;
      if (p.flow) {
        const a = beads[s],
          b = beads[e],
          cx = a.x + (b.x - a.x) * t,
          cz = a.z + (b.z - a.z) * t,
          side = ux * (z - cz) - uz * (x - cx),
          /* 头尾两个圆外面的半圆里，接着往前数 */
          over = q <= 0 || q >= last ? (x - cx) * ux + (z - cz) * uz : 0;
        run[k] = mile[s] + (mile[e] - mile[s]) * t + over;
        off[k] = over ? side : Math.sign(side) * Math.hypot(x - cx, z - cz);
      } else {
        run[k] = x * axis[0] + z * axis[1];
        off[k] = z * axis[0] - x * axis[1];
        /* 静水：中间顺着长的方向，靠岸的地方绕着岸走 */
        const gx = (raw[k + (i < w - 1 ? 1 : 0)] - raw[k - (i ? 1 : 0)]) / cell,
          gz = (raw[k + (j < h - 1 ? w : 0)] - raw[k - (j ? w : 0)]) / cell,
          turn = gz * axis[0] - gx * axis[1] < 0 ? -1 : 1,
          hug = Math.exp(-Math.max(0, v) / 0.14);
        ux = axis[0] + (gz * turn * 0.5 - axis[0]) * hug;
        uz = axis[1] + (-gx * turn * 0.5 - axis[1]) * hug;
        speed = 0.016;
      }
      /* 岸线的不齐：只有岸边看得见，中间和远处就不算了 */
      const rag = p.ragged * (1 - smooth(0.12, 0.2, Math.abs(v)));
      if (rag > 0)
        v +=
          ((valueNoise(x * 4.4, z * 4.4, p.seed) - 0.5) * 1.5 +
            (valueNoise(x * 11, z * 11, p.seed + 3) - 0.5) * 0.7) *
          rag;
      level[k] = high[s] + (high[e] - high[s]) * t;
      if (near) {
        const m = edge(x, z);
        if (p.spill) {
          /* 往外沿走，水贴着地面弯下去，越来越薄，到边上正好和沿口一样平 */
          if (m < 0.45) level[k] = ground[k] + 0.004 - (p.low + 0.004) * smooth(0, 0.3, m);
        } else {
          /* 压着边的水塘：不是一刀切齐，角上抹圆 */
          const cut = m - RIM,
            blur = Math.max(0, 0.16 - Math.abs(v - cut)) / 0.16;
          v = Math.min(v, cut) - blur * blur * 0.04;
        }
      }
      const l = speed / (Math.sqrt(ux * ux + uz * uz) || 1);
      fx[k] = ux * l;
      fz[k] = uz * l;
      along[k] = last ? (p.back ? 1 - q / last : q / last) : 0;
      say[k] = Math.exp(Math.min(0.5, v) * 22);
      d[k] = v;
      if (v > reach) reach = v;
    }
  return { i0, j0, w, h, reach, d, say, level, along, fx, fz, run, off, ground };
};
/**
 * 画成一圈的湖：离岸多远照岸线算，别的和水塘一样，处处一样平。
 * along 从岸边往湖心走，水就从四周往中间漫
 */
const flood = (p: Pool, shore: [number, number][][], cell: number, world: World): Layer => {
  const room = BANK + Math.max(0.12, cell * 5) + p.ragged;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of shore.flat()) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const i0 = Math.floor((x0 - room) / cell),
    j0 = Math.floor((z0 - room) / cell),
    w = Math.ceil((x1 + room) / cell) - i0 + 1,
    h = Math.ceil((z1 + room) / cell) - j0 + 1,
    n = w * h,
    d = farIn(shore, { x0: i0 * cell, z0: j0 * cell, cell, w, h }, true);
  for (let k = 0; k < n; k++) if (d[k] < -room) d[k] = FAR;
  const [high] = levels(p, world),
    level = new Float32Array(n),
    along = new Float32Array(n),
    say = new Float32Array(n),
    fx = new Float32Array(n),
    fz = new Float32Array(n),
    run = new Float32Array(n),
    off = new Float32Array(n),
    ground = groundIn(world, i0, j0, w, h, cell, d),
    raw = d.slice(),
    /* 湖心的水纹大致往一个方向走 */
    axis = [Math.cos(p.seed * 1.7), Math.sin(p.seed * 1.7)];
  let reach = 0;
  for (const v of raw) if (v > reach) reach = v;
  const most = reach;
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      if (raw[k] <= FAR) continue;
      const x = (i + i0) * cell,
        z = (j + j0) * cell,
        gx = (raw[k + (i < w - 1 ? 1 : 0)] - raw[k - (i ? 1 : 0)]) / cell,
        gz = (raw[k + (j < h - 1 ? w : 0)] - raw[k - (j ? w : 0)]) / cell,
        turn = gz * axis[0] - gx * axis[1] < 0 ? -1 : 1,
        rag = p.ragged * (1 - smooth(0.12, 0.2, Math.abs(raw[k])));
      let v = raw[k];
      const hug = Math.exp(-Math.max(0, v) / 0.14);
      if (rag > 0)
        v +=
          ((valueNoise(x * 4.4, z * 4.4, p.seed) - 0.5) * 1.5 +
            (valueNoise(x * 11, z * 11, p.seed + 3) - 0.5) * 0.7) *
          rag;
      for (const s of p.wiped ?? [])
        for (let q = 0; q < s.points.length; q++)
          v = Math.min(v, toSegment(x, z, s.points[Math.max(0, q - 1)], s.points[q]) - s.r);
      if (v < -room) {
        d[k] = FAR;
        continue;
      }
      const ux = axis[0] + (gz * turn * 0.5 - axis[0]) * hug,
        uz = axis[1] + (-gx * turn * 0.5 - axis[1]) * hug,
        l = 0.016 / (Math.sqrt(ux * ux + uz * uz) || 1);
      level[k] = high;
      run[k] = x * axis[0] + z * axis[1];
      off[k] = z * axis[0] - x * axis[1];
      fx[k] = ux * l;
      fz[k] = uz * l;
      along[k] = clamp(v / most);
      say[k] = Math.exp(Math.min(0.5, v) * 22);
      d[k] = v;
    }
  return { i0, j0, w, h, reach, d, say, level, along, fx, fz, run, off, ground };
};
/** 每一格的地有多高。草坡的高低算起来费，隔四格问一次，中间的照着补 */
const groundIn = (
  world: World,
  i0: number,
  j0: number,
  w: number,
  h: number,
  cell: number,
  d: Float32Array,
) => {
  const out = new Float32Array(w * h),
    skip = world.hang ? 1 : 4;
  if (skip === 1) {
    for (let j = 0, k = 0; j < h; j++)
      for (let i = 0; i < w; i++, k++)
        if (d[k] > FAR) out[k] = world.height((i + i0) * cell, (j + j0) * cell);
    return out;
  }
  const W = Math.ceil((w - 1) / skip) + 1,
    H = Math.ceil((h - 1) / skip) + 1,
    few = new Float32Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) few[j * W + i] = world.height((i * skip + i0) * cell, (j * skip + j0) * cell);
  for (let j = 0, k = 0; j < h; j++) {
    const b = Math.min(H - 2, (j / skip) | 0),
      v = j / skip - b;
    for (let i = 0; i < w; i++, k++) {
      const a = Math.min(W - 2, (i / skip) | 0),
        u = i / skip - a,
        q = b * W + a;
      out[k] = mix(mix(few[q], few[q + 1], u), mix(few[q + W], few[q + W + 1], u), v);
    }
  }
  return out;
};

/** 颜色不影响形状：只调颜色时，每一层都能原样再用 */
const textOf = (p: Pool, land: string) => JSON.stringify({ ...p, look: 0 }) + land;
/** 一格多大。放大时一档一档地放，不然水一长，每一层都得重算 */
const cellFor = (pools: Pool[], fine: number) => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pools)
    for (const b of p.beads) {
      x0 = Math.min(x0, b.x - b.r);
      x1 = Math.max(x1, b.x + b.r);
      z0 = Math.min(z0, b.z - b.r);
      z1 = Math.max(z1, b.z + b.r);
    }
  const need = Math.max(x1 - x0 + 1, z1 - z0 + 1) / MOST;
  return fine * 1.25 ** Math.max(0, Math.ceil(Math.log(need / fine) / Math.log(1.25)));
};
/** 合一张图要十几毫秒。不赶时间的，先一片一片地画好各自那一层，画一片停一下；再叫 basinOf，就只剩合起来 */
export function* layering(pools: Pool[], world: World, land: string, fine = CELL): Generator<void, void> {
  const cell = cellFor(pools, fine);
  for (const p of pools) {
    layerOf(p, textOf(p, land), cell, world);
    yield;
  }
}
const shelf = new Map<string, Basin>();
/** 几片水合成的图。同样的水、同样的地势只算一次 */
export const basinOf = (pools: Pool[], world: World, land: string, fine = CELL): Basin | undefined => {
  if (!pools.length) return undefined;
  const texts = pools.map((p) => textOf(p, land)),
    key = texts.map((t, i) => t + JSON.stringify(pools[i].look)).join("\n"),
    old = shelf.get(key);
  if (old) return old;
  if (shelf.size > 12) shelf.clear();
  const made = build(pools, texts, world, key, fine);
  shelf.set(key, made);
  return made;
};

/** 每隔几格是什么颜色。几片水颜色不一样时，碰头的地方慢慢过渡；谁都够不着的，听最近的那一片 */
const inksIn = (pools: Pool[], list: Layer[], i0: number, j0: number, w: number, h: number) => {
  const W = tintsIn(w),
    H = tintsIn(h),
    ink = new Float32Array(W * H * INKS),
    tints = pools.map(inkOf),
    plain = tints.every((t) => t.join() === tints[0].join()),
    mixed = new Float32Array(MIXED);
  for (let j = 0, o = 0; j < H; j++)
    for (let i = 0; i < W; i++, o += INKS) {
      ink.set(tints[0], o);
      if (plain) continue;
      let all = 0,
        near = Infinity;
      mixed.fill(0);
      list.forEach((l, m) => {
        const u = i * TINT - (l.i0 - i0),
          v = j * TINT - (l.j0 - j0),
          a = clamp(u, 0, l.w - 1),
          b = clamp(v, 0, l.h - 1),
          say = l.say[b * l.w + a] * (a === u && b === v ? 1 : 0),
          far = Math.hypot(u - a, v - b) + Math.hypot(u - l.w / 2, v - l.h / 2) * 0.01;
        all += say;
        for (let q = 0; q < MIXED; q++) mixed[q] += tints[m][q] * say;
        /* 说话分量最大的排在最前，都够不着就看谁近 */
        const rank = say ? -say : far;
        if (rank >= near) return;
        near = rank;
        ink.set(tints[m], o);
      });
      if (all) for (let q = 0; q < MIXED; q++) ink[o + q] = mixed[q] / all;
    }
  return ink;
};
/** n 格宽的图，颜色要记几份 */
export const tintsIn = (n: number) => Math.ceil(n / TINT) + 1;

const build = (pools: Pool[], texts: string[], world: World, key: string, fine: number): Basin => {
  const cell = cellFor(pools, fine),
    list = pools.map((p, i) => layerOf(p, texts[i], cell, world)),
    i0 = Math.min(...list.map((l) => l.i0)),
    j0 = Math.min(...list.map((l) => l.j0)),
    w = Math.max(...list.map((l) => l.i0 + l.w)) - i0,
    h = Math.max(...list.map((l) => l.j0 + l.h)) - j0,
    n = w * h,
    dist = new Float32Array(n).fill(FAR),
    [level, ground, deep, along, sum] = Array.from({ length: 5 }, () => new Float32Array(n)),
    flow = new Float32Array(n * 2),
    way = new Float32Array(n * 3),
    /* 这一格里谁说话的分量最大：水纹的坐标听它的 */
    loud = new Float32Array(n),
    ink = inksIn(pools, list, i0, j0, w, h),
    x0 = i0 * cell,
    z0 = j0 * cell;
  list.forEach((l, m) => {
    const p = pools[m];
    for (let j = 0, a = 0; j < l.h; j++) {
      let k = (j + l.j0 - j0) * w + l.i0 - i0;
      for (let i = 0; i < l.w; i++, a++, k++) {
        const v = l.say[a];
        if (!v) continue;
        const d = l.d[a],
          was = dist[k];
        flow[k * 2] += l.fx[a] * v;
        flow[k * 2 + 1] += l.fz[a] * v;
        level[k] += l.level[a] * v;
        deep[k] += p.deep * v;
        along[k] += l.along[a] * v;
        sum[k] += v;
        if (v > loud[k]) {
          loud[k] = v;
          way[k * 3] = l.run[a];
          way[k * 3 + 1] = l.off[a];
        }
        ground[k] = l.ground[a];
        /* 碰头的地方抹圆 */
        const near = 0.09 - Math.abs(was - d);
        dist[k] = (was > d ? was : d) + (near > 0 ? near * near * 2.78 : 0);
      }
    }
  });
  for (let k = 0; k < n; k++) {
    if (!sum[k]) continue;
    const s = 1 / sum[k];
    level[k] *= s;
    deep[k] *= s;
    along[k] *= s;
    flow[k * 2] *= s;
    flow[k * 2 + 1] *= s;
    way[k * 3 + 2] = smooth(0.8, 0.985, loud[k] * s);
  }
  return {
    key,
    pools,
    x0,
    z0,
    w,
    h,
    cell,
    dist,
    level,
    ground,
    deep,
    flow,
    way,
    ink,
    along,
    reach: Math.max(...list.map((l) => l.reach)),
    at(x, z) {
      const u = (x - x0) / cell,
        v = (z - z0) / cell,
        i = Math.floor(u),
        j = Math.floor(v);
      if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return undefined;
      const k = j * w + i,
        read = (a: Float32Array, m = 1, o = 0) =>
          mix(
            mix(a[k * m + o], a[(k + 1) * m + o], u - i),
            mix(a[(k + w) * m + o], a[(k + w + 1) * m + o], u - i),
            v - j,
          ),
        d = read(dist);
      if (d <= -BANK) return undefined;
      const top = read(level),
        land = read(ground);
      return {
        d,
        level: top,
        ground: land,
        bed: bedAt(d, land, top, read(deep)),
        flow: [read(flow, 2), read(flow, 2, 1)],
      };
    },
  };
};
