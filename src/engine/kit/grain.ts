import type { Solid } from "./clay";

/**
 * 木头的每个面离自己的几条边有多远。棱上的磨亮、从端头裂进来的缝、端头那一截深色都要知道这个；
 * 不加新的顶点数据，全并进 aSkin.z 那一个数里（原来只放一个种子），着色器再拆开（material/things.ts 的 grainAt）：
 *   种子 61 个；这一点横着、竖着各在面的几成处，-1 和 1 是边，0 是正中，另有一个“没有边”；面有多宽、多长（半宽、半长）
 * 拼成一长条的几块面，接缝不算边：两边朝向差不多、共用一条线的就是接缝。一圈圆的（树干）左右也就没有边。
 */
const SEEDS = 61,
  /** 半宽、半长各从多少米起，一档乘几倍 */ WIDE = [0.002, 1.5, 15],
  LONG = [0.003, 1.25, 31];
export const GRAIN = { WIDE, LONG };
const level = (v: number, [from, by, most]: number[]) =>
  Math.min(most, Math.max(0, Math.round(Math.log(Math.max(v, 1e-6) / from) / Math.log(by))));
/** s、t 不写就是没有边 */
export const pack = (seed: number, s?: number, t?: number, wide = 0, long = 0) =>
  (Math.abs(Math.round(seed)) % SEEDS) +
  64 * (s === undefined ? 15 : Math.round((s + 1) * 7)) +
  1024 * (t === undefined ? 31 : Math.round((t + 1) * 15)) +
  32768 * (s === undefined ? 0 : level(wide, WIDE)) +
  524288 * (t === undefined ? 0 : level(long, LONG));

/** 一张只进不出的表：两个编号合成的键查一个数，比 Map 快几倍 */
export class Pairs {
  private readonly mask: number;
  private readonly keys: Float64Array;
  readonly at: Int32Array;
  constructor(many: number) {
    let size = 16;
    while (size < many * 2) size *= 2;
    this.mask = size - 1;
    this.keys = new Float64Array(size).fill(-1);
    this.at = new Int32Array(size).fill(-1);
  }
  /** 这个键在第几格；没有就占一格，at 里是 -1 */
  slot(key: number) {
    let k = (Math.imul(key | 0, 0x9e3779b1) ^ Math.imul((key / 4294967296) | 0, 0x85ebca6b)) >>> 7;
    for (;;) {
      k &= this.mask;
      if (this.keys[k] === key) return k;
      if (this.keys[k] < 0) {
        this.keys[k] = key;
        return k;
      }
      k++;
    }
  }
}

/** 位置一样的点（差不到八分之一毫米）算同一个：给点的编号，返回最先来的那个点 */
export const welder = (pos: ArrayLike<number>, many: number) => {
  const spots = new Pairs(many),
    at = (v: number) => Math.round(pos[v] * 8000) + 131072;
  return (v: number) => {
    const s = spots.slot((at(v * 3) * 262144 + at(v * 3 + 1)) * 131072 + (at(v * 3 + 2) >> 1));
    return spots.at[s] < 0 ? (spots.at[s] = v) : spots.at[s];
  };
};

/** 木料：锯好的、带皮的、刷了漆的，还有竹子。绳子、锯开的面另有画法，没有“边” */
const isWood = (k: number) => k > 0.5 && k < 1.25;
/** 返回新的 aSkin */
export const planed = ({ pos, nor, look, idx, skin, settled, hosts }: Solid): Float32Array => {
  const n = pos.length / 3,
    out = new Float32Array(skin),
    up = new Int32Array(n).fill(-1),
    tris: number[] = [],
    find = (a: number) => {
      while (up[a] !== a) a = up[a] = up[up[a]];
      return a;
    };
  let wood = false;
  for (let v = 0; v < n; v++) {
    if (!isWood(look[v * 3])) continue;
    out[v * 3 + 2] = pack(skin[v * 3 + 2]);
    wood = true;
  }
  if (!wood) return out;
  const far = (a: number, b: number) =>
    Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
  /* 共用点的三角是同一个面。棱上那道浅边另算：窄的那个方向是 s，磨亮的线走在它正中 */
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    /* 种子是负的：只是贴上去的一道暗，不算一个面 */
    if (!isWood(look[a * 3]) || a >= settled || skin[a * 3 + 2] < 0) continue;
    if (look[a * 3 + 2] > 0) {
      const [b, c, d] = [idx[i + 1], idx[i + 2], idx[i + 5]];
      if (idx[i + 3] !== a || idx[i + 4] !== c) continue;
      const one = far(a, b) + far(c, d),
        two = far(b, c) + far(d, a),
        wide = Math.min(one, two) / 4,
        long = Math.max(one, two) / 4,
        [s, t] =
          one < two
            ? [
                [-1, 1, 1, -1],
                [-1, -1, 1, 1],
              ]
            : [
                [-1, -1, 1, 1],
                [-1, 1, 1, -1],
              ];
      [a, b, c, d].forEach((v, k) => {
        /* 一长条里共用的点：中间的接缝不是头 */
        out[v * 3 + 2] = pack(skin[v * 3 + 2], s[k], up[v] === -2 ? undefined : t[k], wide, long);
        up[v] = -2;
      });
      i += 3;
      continue;
    }
    tris.push(i);
    for (let q = 0; q < 3; q++) if (up[idx[i + q]] < 0) up[idx[i + q]] = idx[i + q];
    const r = find(a);
    up[find(idx[i + 1])] = r;
    up[find(idx[i + 2])] = r;
  }
  /* 只有一个三角用着的线，才是面的边 */
  const edges = new Pairs(tris.length * 3),
    rim: number[] = [];
  for (let k = 0; k < tris.length; k++)
    for (let q = 0; q < 3; q++) {
      const a = idx[tris[k] + q],
        b = idx[tris[k] + ((q + 1) % 3)],
        s = edges.slot(Math.min(a, b) * n + Math.max(a, b));
      edges.at[s] = edges.at[s] === -1 ? k * 3 + q : -2;
    }
  for (let s = 0; s < edges.at.length; s++) if (edges.at[s] >= 0) rim.push(edges.at[s]);
  rim.sort((a, b) => a - b);
  /*
   * 木纹坐标该是米。有的零件写的是几成、几圈，或者干脆没写，照这个面真的有多大改过来，不然纹理挤成一片密密的细道。
   * 横竖各差几倍：每条线的长短平方 = 横着走的平方 * ku + 竖着走的平方 * kv，凑最合得上的两个数
   */
  const sums = new Float64Array(n * 5),
    /** 每个面最长的那条线：多长，从哪到哪 */ long = new Float32Array(n),
    from = new Int32Array(n),
    to = new Int32Array(n);
  for (const i of tris) {
    const r = find(idx[i]),
      o = r * 5;
    for (let q = 0; q < 3; q++) {
      const a = idx[i + q],
        b = idx[i + ((q + 1) % 3)],
        x = (skin[a * 3] - skin[b * 3]) ** 2,
        y = (skin[a * 3 + 1] - skin[b * 3 + 1]) ** 2,
        l = far(a, b) ** 2;
      sums[o] += x * x;
      sums[o + 1] += x * y;
      sums[o + 2] += y * y;
      sums[o + 3] += x * l;
      sums[o + 4] += y * l;
    }
  }
  for (const e of rim) {
    const t = tris[Math.floor(e / 3)],
      a = idx[t + (e % 3)],
      b = idx[t + (((e % 3) + 1) % 3)],
      r = find(a),
      l = far(a, b) ** 2;
    if (l > long[r]) {
      long[r] = l;
      from[r] = a;
      to[r] = b;
    }
  }
  const scale = new Float32Array(n * 2),
    fair = (k: number) => (k > 0.6 && k < 1.7 ? 1 : Math.min(200, k));
  for (let v = 0; v < n; v++) {
    if (up[v] !== v) continue;
    const [xx, xy, yy, xl, yl] = [
        sums[v * 5],
        sums[v * 5 + 1],
        sums[v * 5 + 2],
        sums[v * 5 + 3],
        sums[v * 5 + 4],
      ],
      det = xx * yy - xy * xy;
    /* 横竖分不开，就是没写：留着 0，下面顺着最长的那条线量 */
    if (det <= 1e-4 * xx * yy || det < 1e-30) continue;
    scale[v * 2] = fair(Math.sqrt(Math.max(1e-4, (xl * yy - yl * xy) / det)));
    scale[v * 2 + 1] = fair(Math.sqrt(Math.max(1e-4, (yl * xx - xl * xy) / det)));
  }
  for (let v = 0; v < n; v++) {
    /* 接缝上贴的细条跟着它贴在哪个面上 */
    const host = v < settled ? v : hosts[v - settled];
    if (up[host] < 0) continue;
    const r = find(host);
    if (scale[r * 2]) {
      out[v * 3] *= scale[r * 2];
      out[v * 3 + 1] *= scale[r * 2 + 1];
      continue;
    }
    const [a, b] = [from[r], to[r]],
      l = Math.sqrt(long[r]) || 1,
      [dx, dy, dz] = [
        (pos[b * 3] - pos[a * 3]) / l,
        (pos[b * 3 + 1] - pos[a * 3 + 1]) / l,
        (pos[b * 3 + 2] - pos[a * 3 + 2]) / l,
      ],
      [px, py, pz] = [
        pos[v * 3] - pos[a * 3],
        pos[v * 3 + 1] - pos[a * 3 + 1],
        pos[v * 3 + 2] - pos[a * 3 + 2],
      ],
      [nx, ny, nz] = [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]];
    out[v * 3] = px * (ny * dz - nz * dy) + py * (nz * dx - nx * dz) + pz * (nx * dy - ny * dx);
    out[v * 3 + 1] = px * dx + py * dy + pz * dz;
  }
  /* 每个面在自己的木纹坐标里占多大一块 */
  const box = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    if (up[v] !== v) continue;
    box[v * 4] = box[v * 4 + 2] = 1e9;
    box[v * 4 + 1] = box[v * 4 + 3] = -1e9;
  }
  for (let v = 0; v < n; v++) {
    if (up[v] < 0) continue;
    const r = find(v) * 4,
      x = out[v * 3],
      y = out[v * 3 + 1];
    if (x < box[r]) box[r] = x;
    if (x > box[r + 1]) box[r + 1] = x;
    if (y < box[r + 2]) box[r + 2] = y;
    if (y > box[r + 3]) box[r + 3] = y;
  }
  /* 横着比竖着长得多的平面：木料总是顺着长的方向锯的，木纹换过来走 */
  for (let v = 0; v < n; v++) {
    const host = v < settled ? v : hosts[v - settled];
    if (up[host] < 0 || look[host * 3 + 2]) continue;
    const r = find(host) * 4;
    if (box[r + 1] - box[r] < 2.2 * (box[r + 3] - box[r + 2])) continue;
    [out[v * 3], out[v * 3 + 1]] = [out[v * 3 + 1], out[v * 3]];
  }
  for (let r = 0; r < n * 4; r += 4) {
    if (up[r / 4] !== r / 4 || look[(r / 4) * 3 + 2] || box[r + 1] - box[r] < 2.2 * (box[r + 3] - box[r + 2]))
      continue;
    [box[r], box[r + 1], box[r + 2], box[r + 3]] = [box[r + 2], box[r + 3], box[r], box[r + 1]];
  }
  /* 位置一样的点算同一个 */
  const spotOf = welder(pos, rim.length * 2),
    /** 两个点的朝向差不多：一个面弯过去接着的，绕一圈接回来的 */
    alike = (a: number, b: number) =>
      nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2] > 0.9,
    /** 每条边的两头，照位置的编号排好先后，两边才对得上 */ ends = new Int32Array(rim.length * 2),
    same = new Pairs(rim.length),
    next = new Int32Array(rim.length).fill(-1),
    joined = new Uint8Array(rim.length);
  rim.forEach((e, i) => {
    const t = tris[Math.floor(e / 3)],
      a = idx[t + (e % 3)],
      b = idx[t + (((e % 3) + 1) % 3)],
      [x, y] = [spotOf(a), spotOf(b)],
      s = same.slot(Math.min(x, y) * n + Math.max(x, y));
    ends[i * 2] = x < y ? a : b;
    ends[i * 2 + 1] = x < y ? b : a;
    for (let j = same.at[s]; j >= 0; j = next[j])
      if (alike(ends[i * 2], ends[j * 2]) && alike(ends[i * 2 + 1], ends[j * 2 + 1]))
        joined[i] = joined[j] = 1;
    next[i] = same.at[s];
    same.at[s] = i;
  });
  /* 每个面的左右下上四边：是真的边，还是接缝。看哪一种长 */
  const sides = new Float32Array(n * 4),
    onRim = new Uint8Array(n);
  rim.forEach((e, i) => {
    const t = tris[Math.floor(e / 3)],
      a = idx[t + (e % 3)],
      b = idx[t + (((e % 3) + 1) % 3)],
      r = find(a),
      at = (v: number, c: number) => {
        const lo = box[r * 4 + c * 2],
          hi = box[r * 4 + c * 2 + 1];
        return hi - lo < 1e-6 ? 0 : (2 * (out[v * 3 + c] - lo)) / (hi - lo) - 1;
      },
      s = at(a, 0) + at(b, 0),
      u = at(a, 1) + at(b, 1),
      long = far(a, b);
    onRim[a] = onRim[b] = 1;
    sides[r * 4 + (Math.abs(s) > Math.abs(u) ? (s > 0 ? 1 : 0) : u > 0 ? 3 : 2)] += joined[i] ? -long : long;
  });
  for (let v = 0; v < n; v++) {
    if (up[v] < 0) continue;
    const r = find(v) * 4,
      spot = (c: number) => {
        const lo = box[r + c * 2],
          size = box[r + c * 2 + 1] - lo;
        return size < 1e-6 ? undefined : { k: (2 * (out[v * 3 + c] - lo)) / size - 1, size };
      },
      a = spot(0),
      b = spot(1);
    if (!a || !b) continue;
    /* 边上的点，至少有一个方向正好在边上：四角歪一点的板子、削了尖的板子才一样对得准 */
    if (onRim[v]) {
      const most = Math.max(Math.abs(a.k), Math.abs(b.k)) || 1;
      a.k /= most;
      b.k /= most;
    }
    const side = (p: { k: number; size: number }, lo: number, hi: number): [number?, number?] =>
        lo > 0 && hi > 0
          ? [p.k, p.size / 2]
          : hi > 0
            ? [(p.k + 1) / 2, p.size]
            : lo > 0
              ? [(p.k - 1) / 2, p.size]
              : [],
      [s, wide] = side(a, sides[r], sides[r + 1]),
      [t, long] = side(b, sides[r + 2], sides[r + 3]);
    out[v * 3 + 2] = pack(skin[v * 3 + 2], s, t, wide, long);
  }
  return out;
};
