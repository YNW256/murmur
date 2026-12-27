import { dice } from "../kit/clay";
import { valueNoise } from "../random";
import type { Block, Foot, Site, World } from "./types";

/** 路上的一步：在哪，往哪走（单位长），走了多远 */
export type Step = { x: number; z: number; dx: number; dz: number; s: number };
/** 一条路：笔迹抹平了手抖、磨圆了急弯，再隔同样远取一个点 */
export type Track = {
  steps: Step[];
  gap: number;
  length: number;
  /** 快到地块边上、提前收了尾的那几头，还有各在起笔还是收笔那头 */
  fray: (NonNullable<Site["fray"]>[number] & { tail: boolean })[];
  /** 离路中间多远，最近的是第几步 */ away(x: number, z: number): { d: number; i: number };
  /** 走了 s 米的地方，往旁边偏 q 米。走出了两头就顺着头上的方向直直接下去 */
  at(s: number, q?: number): Step;
};
/*
 * 这里和各种路都守一条规矩：东西摆在哪、长什么样，只看“离起笔多远”，不看全长。
 * 拖着画的时候路每一刻都在变长，前面铺好的就一动不动，只有笔尖那一小段在变（tests/steady.mjs 盯着）。
 */
const GAP = 0.025;
type P = [number, number];
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** 沿着折线，从头开始隔 gap 米取一个点，尾巴也留住：最后一步长短不定，前面的就不用跟着挪 */
const walk = (l: P[], gap: number): P[] => {
  const long = l.reduce((s, p, i) => s + (i ? far(l[i - 1], p) : 0), 0),
    out: P[] = [l[0]];
  let i = 1,
    done = 0;
  for (let want = gap; want < long - gap * 0.3; want += gap) {
    while (i < l.length - 1 && done + far(l[i - 1], l[i]) < want) done += far(l[i - 1], l[i++]);
    const d = far(l[i - 1], l[i]) || 1,
      t = Math.min(1, (want - done) / d);
    out.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]);
  }
  out.push(l[l.length - 1]);
  return out;
};
/** 每一件东西自己的随机数：第几件就是第几号，前后多了几件都不影响它 */
export const luckOf = (seed: number, i: number, j = 0, k = 0) =>
  dice(
    Math.imul(seed + 11, 7919) ^
      Math.imul(i + 1009, 1540483477) ^
      Math.imul(j + 31, 83492791) ^
      Math.imul(k + 7, 19349663),
  );
/**
 * round 是急弯磨到多圆，米。least 是最短多长：只点一下，就朝着 yaw 铺这么一小段；
 * 给 0 就是原地一个点
 */
export const track = (site: Site, o: { round: number; least: number }): Track => {
  let l: P[] = site.points.filter((p, i, a) => !i || far(p, a[i - 1]) > 0.004).map((p) => [p[0], p[1]]);
  const long = l.reduce((s, p, i) => s + (i ? far(l[i - 1], p) : 0), 0);
  /* 快到边上收了尾的，剩多长就多长，再接就又伸到边上去了 */
  if (long < Math.max(site.fray?.length ? 0 : o.least, 1e-3)) {
    const a = l[0],
      b = l[l.length - 1],
      span = far(a, b),
      least = Math.max(o.least, 2e-3);
    /* 拖出了方向，就从起笔的地方往前铺；只点了一下，就以那里为中心 */
    if (span > 0.04) l = [a, [a[0] + ((b[0] - a[0]) / span) * least, a[1] + ((b[1] - a[1]) / span) * least]];
    else {
      const way: P = [Math.cos(site.yaw), -Math.sin(site.yaw)];
      l = [-0.5, 0.5].map((k): P => [a[0] + way[0] * least * k, a[1] + way[1] * least * k]);
    }
  }
  l = walk(l, GAP);
  /*
   * 每个点换成前后一段的平均，再短短地来一遍。只抹一大遍：抹的遍数越多，笔尖要牵动后面越长的一段。
   * 靠近两头时窗口变窄，头尾就不会缩
   */
  for (const wide of [1.3, 0.25]) {
    const w = Math.round((o.round * wide) / GAP);
    if (!w) continue;
    l = l.map((p, i) => {
      const k = Math.min(w, i, l.length - 1 - i);
      let x = 0,
        z = 0;
      for (let j = i - k; j <= i + k; j++) {
        x += l[j][0];
        z += l[j][1];
      }
      return k ? [x / (2 * k + 1), z / (2 * k + 1)] : p;
    });
  }
  l = walk(l, GAP);
  const steps = l.map((p, i): Step => {
    const a = l[Math.max(0, i - 2)],
      b = l[Math.min(l.length - 1, i + 2)],
      d = far(a, b) || 1;
    return { x: p[0], z: p[1], dx: (b[0] - a[0]) / d, dz: (b[1] - a[1]) / d, s: 0 };
  });
  steps.forEach((p, i) => {
    if (i) p.s = steps[i - 1].s + Math.hypot(p.x - steps[i - 1].x, p.z - steps[i - 1].z);
  });
  const last = steps.length - 1,
    length = steps[last].s,
    /* 一步最长这么长：最后一步可以多出一小截 */
    most = GAP * 1.35;
  const ends = [steps[0], steps[last]],
    fray = (site.fray ?? []).flatMap((f) => {
      const k = ends.findIndex((p) => Math.hypot(p.x - f.x, p.z - f.z) < 0.06);
      return k < 0 ? [] : [{ ...f, tail: k === 1 }];
    });
  return {
    steps,
    gap: GAP,
    length,
    fray,
    away(x, z) {
      let d = Infinity,
        at = 0;
      const look = (i: number) => {
        const q = Math.hypot(x - steps[i].x, z - steps[i].z);
        if (q < d) {
          d = q;
          at = i;
        }
        return q;
      };
      /* 先隔得老远问一遍，心里有个数；再细看，一步最多走 most，离得远就跳过去好几步 */
      for (let i = 0; i < steps.length; i += 12) look(i);
      for (let i = 0; i < steps.length;) {
        const q = look(i);
        i += Math.max(1, Math.floor((q - d) / most));
      }
      return { d, i: at };
    },
    at(s, q = 0) {
      const over = s < 0 ? s : Math.max(0, s - length);
      let i = Math.min(last - 1, Math.max(0, Math.floor(s / GAP)));
      while (i > 0 && steps[i].s > s) i--;
      while (i < last - 1 && steps[i + 1].s < s) i++;
      const a = steps[i],
        b = steps[i + 1],
        t = Math.min(1, Math.max(0, (s - a.s) / Math.max(1e-9, b.s - a.s))),
        dx = a.dx + (b.dx - a.dx) * t,
        dz = a.dz + (b.dz - a.dz) * t,
        n = Math.hypot(dx, dz) || 1,
        [ux, uz] = [dx / n, dz / n];
      return {
        x: a.x + (b.x - a.x) * t - uz * q + ux * over,
        z: a.z + (b.z - a.z) * t + ux * q + uz * over,
        dx: ux,
        dz: uz,
        s,
      };
    },
  };
};
/** 从 0 走到 length，每 hop 一处；最后一处落在尽头，离前一处太近就并成一处 */
export const paces = (length: number, hop: number): number[] => {
  const out: number[] = [];
  for (let s = 0; s < length - hop * 0.4; s += hop) out.push(s);
  if (!out.length) out.push(0);
  if (length > 1e-3) out.push(length);
  return out;
};
/** 让物体自己的 x 轴朝着 (dx, dz) 的 yaw */
export const heading = (dx: number, dz: number) => Math.atan2(-dz, dx);
/** 这么大一块放在这里，会不会伸到地块外面 */
export const fits = (w: World, x: number, z: number, r: number) =>
  w.inside(x - r, z) && w.inside(x + r, z) && w.inside(x, z - r) && w.inside(x, z + r);

/**
 * 路的底子：沿路一串圆，里面露土，边上的草踩矮一点。一段宽一段窄，左右也不一样，
 * 草一丛丛地探进来，土边才不像尺子画的
 */
export const bed = (
  t: Track,
  r: number,
  seed: number,
  /** 砖和木板的头是齐的，底子也要跟着齐，不然两头会多出半圆的一块土 */ o: {
    square?: boolean;
    /** 路边一进一出差多少，半宽的几成 */ ragged?: number;
  } = {},
): Foot[] => {
  const d = dice(seed * 29 + 101),
    foot = (s: number, q: number, k: number): Foot => {
      const p = t.at(s, q);
      return { x: p.x, z: p.z, rx: k, rz: k, bare: 0.012, trim: 0.35, dark: 0.2 };
    },
    /* 收了尾的那一头，土越来越窄，草从两边合过来 */
    thin = (s: number) =>
      t.fray.reduce((k, f) => {
        const q = 1 - (f.tail ? t.length - s : s) / (r * 1.5);
        return q > 0 ? Math.min(k, 1 - 0.38 * q * q) : k;
      }, 1),
    /* 左边、右边各自进进出出；最宽的地方正好到路边 */
    side = (s: number, k: number) =>
      valueNoise(s / (r * 1.1) + k * 17, seed * 0.61 + k, 9) * (o.ragged ?? 0.14),
    round = (s: number) => {
      const [a, b] = [side(s, 0), side(s, 1)];
      return foot(s, ((a - b) / 2) * r, r * (1.03 - (a + b) / 2 - d() * 0.05) * thin(s));
    };
  if (!o.square || t.length < r) return paces(t.length, r * 0.45).map(round);
  /* 齐头的：中间照旧，两头各横着排几个小的，正好填满两个角 */
  const k = r * 0.27,
    corner = [-0.72, -0.24, 0.24, 0.72];
  const open = (tail: boolean) => t.fray.some((f) => f.tail === tail);
  return [
    ...paces(Math.max(0, t.length - r * 2), r * 0.45).map((s) => round(s + Math.min(r, t.length / 2))),
    ...(open(false) ? [round(r * 0.72)] : [k, k * 2.4].flatMap((s) => corner.map((q) => foot(s, q * r, k)))),
    ...(open(true)
      ? [round(t.length - r * 0.72)]
      : [k, k * 2.4].flatMap((s) => corner.map((q) => foot(t.length - s, q * r, k)))),
  ];
};
/** 一段段的平台，球能在路面上滚 */
export const deck = (t: Track, r: number, top: number): Block[] => {
  const cuts = paces(t.length, r * 1.2);
  if (cuts.length < 2) cuts.push(0);
  return cuts.slice(1).map((b, i) => {
    const long = b - cuts[i],
      p = t.at(cuts[i] + long / 2);
    return {
      t: "slab" as const,
      x: p.x,
      z: p.z,
      rx: long * 0.62,
      rz: r,
      yaw: heading(p.dx, p.dz),
      top,
    };
  });
};

/* ---------- 挤不挤 ---------- */
/** 从上往下看的一个长方块：a 沿着 yaw，b 横着，都是半边长 */
export type Box = { x: number; z: number; yaw: number; a: number; b: number };
const axes = (q: Box): P[] => {
  const c = Math.cos(q.yaw),
    s = Math.sin(q.yaw);
  return [
    [c, -s],
    [s, c],
  ];
};
/** 两块叠进去多深，不碰就是负的 */
export const overlap = (p: Box, q: Box) => {
  let least = Infinity;
  const A = axes(p),
    B = axes(q);
  for (const n of [...A, ...B]) {
    const reach = (b: Box, u: P[]) =>
        b.a * Math.abs(u[0][0] * n[0] + u[0][1] * n[1]) + b.b * Math.abs(u[1][0] * n[0] + u[1][1] * n[1]),
      d = Math.abs((p.x - q.x) * n[0] + (p.z - q.z) * n[1]);
    least = Math.min(least, reach(p, A) + reach(q, B) - d);
    if (least < 0) return least;
  }
  return least;
};
/** 记着已经摆下的，按格子找附近的 */
export class Shelf<V extends { x: number; z: number }> {
  private tiles = new Map<number, V[]>();
  readonly all: V[] = [];
  constructor(private size: number) {}
  /** 第几格合成一个数。拖着画时一步要查几千次，拼成字再查要慢一倍 */
  private id(i: number, j: number) {
    return (i + 65536) * 131072 + j + 65536;
  }
  add(v: V) {
    const k = this.id(Math.floor(v.x / this.size), Math.floor(v.z / this.size)),
      l = this.tiles.get(k);
    if (l) l.push(v);
    else this.tiles.set(k, [v]);
    this.all.push(v);
  }
  /** 周围一格以内的。要找的距离别超过 size */
  near(x: number, z: number): V[] {
    const i = Math.floor(x / this.size),
      j = Math.floor(z / this.size),
      out: V[] = [];
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = this.tiles.get(this.id(i + a, j + b));
        if (l) for (const v of l) out.push(v);
      }
    return out;
  }
}
