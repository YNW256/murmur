import type { Leafy } from "./clay";

/**
 * 树叶成片：远看草地是连着的几大块深浅，叶子只在边上和两块交界的地方一片片显出来。树冠和花穗要走到那一步，
 * 每片叶子得知道自己在哪一块里、那一块什么颜色、整团朝哪。这里在造网格时量一遍。
 *
 * 不另占地方，压成两个整数，塞进软网格本来就有的 aTip（着色器里拆，见 material/things.ts）：
 *   w 头顶多敞是 0 到 1，整数位空着，放“这一点乘上几倍就是那一块的颜色”：绿 128 档，红比绿 16 档，蓝比绿 8 档
 *   z 离中线多远加上少抖几分，不到 32，再往上放“整团朝哪”：八面体展开成 22 乘 22 格
 * 记的是乘几倍，不是颜色本身，所以换颜色时慢慢染、换料时一块块收，都不用另外管。
 * 只记亮度不行：偏黄的叶子压暗了成橄榄色，偏青的提亮了太艳，同样亮反而更花。
 * 走过去几成是滑块说了算（lights.mass）。
 *
 * 每造一份网格都要量一遍，所以写得直白：不用对象，不在循环里造小数组，挨着谁按格子汇总，不两两去比。
 */
/**
 * 每种叶子跟着滑块走几成。叶子大、层次多的树冠跟到底；花云只走一半，再多小花就和里面垫的那团化在一起，像颗糖球；
 * 花穗、贴地的长叶在中间。大朵的花、枝上单开的花、果子、布、长在草里的密叶灌木都不跟
 */
export const FOLLOW = { leaf: 1, cloud: 0.5, ear: 0.85, low: 0.7 };
/** 滑块拉到 x，叶子走几成：前半段走得快，0.35 就走到一半，拉满正好到头 */
export const massAt = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 1.61;
/** 三块从亮到暗各占几成 */
const TOP = 0.36,
  LOW = 0.78,
  /** 一百片里留几片“意外”，不跟着收：里头的、最外一圈的 */ ODD = 0.035,
  OUTER = 0.11,
  /** 平均以后三块会靠拢，再拉开一点：底下还是底下。中间那块最大，太阳低的时候整棵树闷不闷看它，提亮、偏暖一点 */ APART =
    [
      [1.02, 1.02, 1.02],
      [1.055, 1.03, 0.985],
      [0.93, 0.93, 0.93],
    ];
const hash = (a: number, b: number) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** 朝向摊平以后横竖各几格 */
const GRID = 22;
/** 从 (r, g, b) 走到 (R, G, B)，都开过方。三个倍数并成一个整数，0 留给“不参加” */
const steps = (r: number, g: number, b: number, R: number, G: number, B: number) => {
  const e = 0.012,
    x = 2 * Math.log2(Math.max(e, G) / Math.max(e, g)),
    near = (v: number, mid: number) => Math.max(0, Math.min(mid * 2 - 1, Math.round(v) + mid)),
    red = 2 * Math.log2(Math.max(e, R) / Math.max(e, r)) - x,
    blue = 2 * Math.log2(Math.max(e, B) / Math.max(e, b)) - x;
  return Math.max(1, near(x * 32, 64)) + 128 * near(red * 8, 8) + 2048 * near(blue * 4, 4);
};
/** 连在一起的点归成一片一片：返回每个点归到哪个点名下 */
export const joined = ({ pos, idx }: Leafy) => {
  const up = new Int32Array(pos.length / 3);
  for (let i = 0; i < up.length; i++) up[i] = i;
  const find = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = find(idx[i]);
    up[find(idx[i + 1])] = a;
    up[find(idx[i + 2])] = a;
  }
  for (let i = 0; i < up.length; i++) up[i] = find(i);
  return up;
};
/** 一串数减去平均、除以散开多少 */
const even = (v: Float32Array) => {
  let mean = 0,
    wide = 0;
  for (const x of v) mean += x / v.length;
  for (const x of v) wide += (x - mean) ** 2 / v.length;
  wide = Math.sqrt(wide) || 1;
  for (let i = 0; i < v.length; i++) v[i] = (v[i] - mean) / wide;
};

/** 量好了写进 into：就是网格上的 aTip，每点四个数。up 是 joined 归好的 */
export const massed = (l: Leafy, up: Int32Array, into: Float32Array) => {
  const { pos, nor, ink, hub, tip } = l,
    n = pos.length / 3;
  /* 连在一起的算一片。每片的平均：在哪、朝哪、什么颜色（开过方）；另记第一个点和最后一个点 */
  const of = new Int32Array(n).fill(-1),
    root = new Float32Array(n * 3),
    firsts: number[] = [],
    lasts: number[] = [];
  for (let i = 0; i < n; i++) {
    if (tip[i * 3 + 1] < -0.5) continue;
    const r = up[i];
    if (of[r] < 0) {
      of[r] = firsts.length;
      firsts.push(i);
      lasts.push(i);
    }
    lasts[(of[i] = of[r])] = i;
  }
  const m = firsts.length;
  if (m < 8) return;
  const count = new Float32Array(m),
    P = new Float32Array(m * 3),
    N = new Float32Array(m * 3),
    C = new Float32Array(m * 3),
    lo = new Float32Array(m * 3).fill(1e9),
    hi = new Float32Array(m * 3).fill(-1e9),
    far = new Float32Array(m),
    long = new Float32Array(m),
    light = new Float32Array(m);
  for (let i = 0; i < n; i++) {
    const c = of[i];
    if (c < 0) continue;
    count[c]++;
    if (tip[i * 3] > far[c]) far[c] = tip[i * 3];
    for (let k = 0; k < 3; k++) {
      const a = i * 3 + k,
        b = c * 3 + k,
        v = pos[a];
      root[a] = Math.sqrt(Math.max(0, ink[a]));
      P[b] += v;
      N[b] += nor[a];
      C[b] += root[a];
      if (v < lo[b]) lo[b] = v;
      if (v > hi[b]) hi[b] = v;
    }
  }
  /* 分成几群，各算各的。绿的和别的颜色分开：花云里的几片绿叶、绿丛里的几片红叶，搅在一起平均就灰了 */
  const green: number[] = [],
    other: number[] = [],
    /* 贴着地长、自己会弯的长叶子（每个点各有各的簇心）：脚边那圈嫩叶不跟树冠的暗处平均 */ low: number[] = [],
    cloud = new Uint8Array(m),
    same = (c: number) => {
      const [a, z] = [firsts[c] * 4, lasts[c] * 4];
      return hub[a] === hub[z] && hub[a + 1] === hub[z + 1] && hub[a + 2] === hub[z + 2];
    },
    cores: number[] = [],
    blooms = new Map<string, number[]>(),
    grassy = (c: number) => C[c * 3 + 1] > C[c * 3] * 1.02 && C[c * 3 + 1] > C[c * 3 + 2];
  for (let c = 0; c < m; c++) {
    const b = c * 3;
    for (let k = b; k < b + 3; k++) {
      P[k] /= count[c];
      N[k] /= count[c];
      C[k] /= count[c];
    }
    light[c] = 0.3 * C[b] + 0.59 * C[b + 1] + 0.11 * C[b + 2];
    long[c] = Math.hypot(hi[b] - lo[b], hi[b + 1] - lo[b + 1], hi[b + 2] - lo[b + 2]);
    const i = firsts[c],
      fate = Math.floor(tip[i * 3 + 1] / 2);
    /* 茎、花托、果子、芯：整块没有叶尖 */
    if (far[c] === 0) cores.push(c);
    /* 开在枝上的一朵朵花是点缀，留着 */ else if (fate === 2) continue;
    else if (fate !== 3 && tip[i * 3 + 2] > 1.85) {
      const key = hub[i * 4] + "," + hub[i * 4 + 1] + "," + hub[i * 4 + 2],
        q = blooms.get(key);
      if (q) q.push(c);
      else blooms.set(key, [c]);
    } else {
      cloud[c] = +(fate === 3);
      (same(c) ? (grassy(c) ? green : other) : low).push(c);
    }
  }
  const /** 每片走到哪去：在哪一块、那一块的颜色、自己的深浅留几成 */ goal = new Float32Array(m * 3),
    mine = new Float32Array(m),
    grain = new Float32Array(m),
    odd = new Uint8Array(m),
    joins = new Uint8Array(m),
    way = new Uint16Array(m),
    follow = new Float32Array(m).fill(FOLLOW.leaf),
    middle = (q: number[]) => q.map((c) => long[c]).sort((a, b) => a - b)[q.length >> 1];
  /** 一个方向压成一个整数，从 1 起，已经乘好 32 */
  const fold = (x: number, y: number, z: number) => {
    const l1 = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1,
      u = x / l1,
      v = z / l1,
      a = y < 0 ? (1 - Math.abs(v)) * (u < 0 ? -1 : 1) : u,
      b = y < 0 ? (1 - Math.abs(u)) * (v < 0 ? -1 : 1) : v,
      grid = (q: number) => Math.min(GRID - 1, Math.max(0, Math.round((q * 0.5 + 0.5) * (GRID - 1))));
    return 32 * (1 + grid(a) + GRID * grid(b));
  };
  /** 一群里分三块。返回三块的颜色 */
  const settle = (q: number[], reach: number, ear: boolean): Float32Array | undefined => {
    const w = q.length;
    if (w < 8) return undefined;
    /* 格子比 reach 小一点，只问自己这格和挨着的一圈。每格记着里头有几片、平均在哪、多亮、朝哪 */
    const from = [1e9, 1e9, 1e9],
      to = [-1e9, -1e9, -1e9];
    for (const c of q)
      for (let k = 0; k < 3; k++) {
        from[k] = Math.min(from[k], P[c * 3 + k]);
        to[k] = Math.max(to[k], P[c * 3 + k]);
      }
    const cell = Math.max(
        reach * 0.72,
        (to[0] - from[0]) / 40,
        (to[1] - from[1]) / 40,
        (to[2] - from[2]) / 40,
      ),
      [nx, ny, nz] = [0, 1, 2].map((k) => Math.floor((to[k] - from[k]) / cell) + 3),
      /* 八个数：几片、xyz、多亮、朝哪 */ sum = new Float32Array(nx * ny * nz * 8),
      kinds = new Float32Array(nx * ny * nz * 3),
      slot = new Int32Array(w),
      full: number[] = [];
    for (let i = 0; i < w; i++) {
      const c = q[i] * 3,
        s =
          ((Math.floor((P[c + 2] - from[2]) / cell) + 1) * ny + Math.floor((P[c + 1] - from[1]) / cell) + 1) *
            nx +
          Math.floor((P[c] - from[0]) / cell) +
          1,
        o = (slot[i] = s) * 8;
      if (!sum[o]) full.push(s);
      sum[o]++;
      for (let k = 0; k < 3; k++) {
        sum[o + 1 + k] += P[c + k];
        sum[o + 5 + k] += N[c + k];
      }
      sum[o + 4] += light[q[i]];
    }
    const lit = new Float32Array(w),
      tops = new Float32Array(w),
      far2 = reach * reach,
      /* 这一格离 (x, y, z) 近不近，返回它里头那几片一共算几分 */
      share = (o: number, x: number, y: number, z: number) => {
        const k = sum[o],
          d = (sum[o + 1] / k - x) ** 2 + (sum[o + 2] / k - y) ** 2 + (sum[o + 3] / k - z) ** 2;
        return d < far2 ? 1 - d / far2 : 0;
      };
    for (let i = 0; i < w; i++) {
      const c = q[i] * 3;
      let s = 0,
        all = 0,
        x = 0,
        y = 0,
        z = 0;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let o = (slot[i] + (a * ny + b) * nx - 1) * 8, e = o + 24; o < e; o += 8) {
            if (!sum[o]) continue;
            const k = share(o, P[c], P[c + 1], P[c + 2]);
            if (!k) continue;
            all += k * sum[o];
            s += k * sum[o + 4];
            x += k * sum[o + 5];
            y += k * sum[o + 6];
            z += k * sum[o + 7];
          }
      lit[i] = all ? s / all : light[q[i]];
      const r = Math.hypot(x, y, z) || 1;
      tops[i] = y / r;
      way[q[i]] = fold(x / r, y / r, z / r);
    }
    even(lit);
    even(tops);
    /* 哪一块：本来就亮的、朝天的归上面。交界的地方一片归这边、一片归那边，两块就互相插进去 */
    for (let i = 0; i < w; i++) {
      const c = q[i] * 3;
      if (!ear) lit[i] += 0.8 * tops[i];
      lit[i] += (hash(P[c] * 9 + P[c + 2] * 5, P[c + 1] * 7) - 0.5) * 0.9;
    }
    const rank = lit.slice().sort(),
      cut = [rank[Math.floor(w * (1 - TOP))], rank[Math.floor(w * (1 - LOW))]],
      band = new Uint8Array(w),
      groups: number[][] = [[], [], []];
    for (let i = 0; i < w; i++) {
      band[i] = lit[i] >= cut[0] ? 0 : lit[i] >= cut[1] ? 1 : 2;
      groups[band[i]].push(q[i]);
      kinds[slot[i] * 3 + band[i]]++;
    }
    /* 每一块的颜色。取平均的话三块都往中间靠，整棵树就闷了：亮块看里头偏亮的那一半，暗块看偏暗的那一半 */
    const tone = new Float32Array(9);
    groups.forEach((g, k) => {
      if (!ear && k !== 1) g.sort((a, b) => light[b] - light[a]);
      const a = ear || k < 2 ? 0 : Math.floor(g.length * 0.4),
        z = ear || k ? g.length : Math.max(1, Math.ceil(g.length * 0.55));
      for (let i = a; i < z; i++)
        for (let j = 0; j < 3; j++) tone[k * 3 + j] += (C[g[i] * 3 + j] / (z - a)) * (ear ? 1 : APART[k][j]);
    });
    /* 最外面那一圈（离正中最远的四成）多留几片亮的：太阳低的时候，轮廓上有光点，整团才不闷 */
    const mid = [0, 1, 2].map((k) => (from[k] + to[k]) / 2),
      off = (c: number) => Math.hypot(P[c * 3] - mid[0], P[c * 3 + 1] - mid[1], P[c * 3 + 2] - mid[2]),
      rim = ear ? 0 : q.map(off).sort((a, b) => a - b)[Math.floor(w * 0.6)];
    for (let i = 0; i < w; i++) {
      const c = q[i],
        b = band[i];
      let all = 0,
        kin = 0;
      for (let a = -1; a <= 1; a++)
        for (let d = -1; d <= 1; d++)
          for (let s = slot[i] + (a * ny + d) * nx - 1, e = s + 3; s < e; s++) {
            if (!sum[s * 8]) continue;
            const k = share(s * 8, P[c * 3], P[c * 3 + 1], P[c * 3 + 2]);
            all += k * sum[s * 8];
            kin += k * kinds[s * 3 + b];
          }
      /* 交界上的留住一点自己的根尖深浅，才看得出是一片叶子盖着另一片 */
      const mixed = all ? 1 - kin / all : 0,
        edge = Math.min(1, Math.max(0, (mixed - 0.3) / 0.35)) * (ear ? 0.3 : 1);
      joins[c] = 1;
      odd[c] = +(
        !ear &&
        b < 2 &&
        hash(P[c * 3 + 1] * 13, P[c * 3] * 11 + P[c * 3 + 2] * 3) < (off(c) > rim ? OUTER : ODD)
      );
      /* 花云里的小花本来就浅，全收平就和里面垫的那团化在一起，像颗糖球：多留一点 */
      mine[c] = (cloud[c] ? 0.4 : 0.2) + 0.25 * edge;
      grain[c] = odd[c] ? 0.55 : (cloud[c] ? 0.32 : 0.1) + 0.4 * edge;
      for (let j = 0; j < 3; j++) goal[c * 3 + j] = tone[b * 3 + j];
    }
    return tone;
  };
  for (const q of [green, other, low]) {
    if (!q.length) continue;
    const size = middle(q),
      tone = settle(q, size * 2.6, false);
    if (!tone || q === low) continue;
    const puffy = cloud[q[0]] ? 0.88 : 0.97;
    /* 树冠中间垫的那一团：叶缝里看见的是它。朝上的归中间那块，朝下的归底下，不然叶子平了，它就成了一块块糊的暗斑 */
    for (const c of cores) {
      /* 茎是每个点各有各的簇心，只有芯是整块共用一个 */
      if (!same(c) || long[c] < size * 1.8 || grassy(c) !== (q === green)) continue;
      joins[c] = 2;
      const go = cloud[q[0]] ? FOLLOW.cloud : FOLLOW.leaf;
      for (let i = firsts[c]; i <= lasts[c]; i++) {
        if (of[i] !== c) continue;
        const k = Math.min(1, Math.max(0, 0.25 + 0.6 * nor[i * 3 + 1])),
          o = i * 3,
          v = (j: number) => {
            const own = root[o + j];
            return own + ((tone[6 + j] * (1 - k) + tone[3 + j] * k) * puffy - own) * go;
          };
        into[i * 4 + 3] += steps(root[o], root[o + 1], root[o + 2], v(0), v(1), v(2));
        into[i * 4 + 2] += fold(nor[o], nor[o + 1], nor[o + 2]);
      }
    }
  }
  for (const q of blooms.values()) {
    if (q.length < 12) continue;
    const a = [1e9, 1e9, 1e9],
      z = [-1e9, -1e9, -1e9];
    for (const c of q)
      for (let k = 0; k < 3; k++) {
        a[k] = Math.min(a[k], P[c * 3 + k]);
        z[k] = Math.max(z[k], P[c * 3 + k]);
      }
    const room = Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]),
      size = middle(q);
    /* 一朵大花就那么几瓣，瓣和花差不多大：不动它。花穗、花球是一堆小片 */
    if (size >= room * 0.42) continue;
    /* 芯也跟着走，不然鳞片平了，缝里还是一条条深的 */
    const o = firsts[q[0]] * 4;
    for (const c of cores) {
      const i = firsts[c] * 4;
      if (hub[i] === hub[o] && hub[i + 1] === hub[o + 1] && hub[i + 2] === hub[o + 2] && !grassy(c))
        q.push(c);
    }
    if (settle(q, Math.max(size * 1.6, room * 0.3), true)) for (const c of q) follow[c] = FOLLOW.ear;
  }
  for (const c of low) follow[c] = FOLLOW.low;
  for (let c = 0; c < m; c++) if (cloud[c]) follow[c] = FOLLOW.cloud;
  for (let i = 0; i < n; i++) {
    const c = of[i];
    if (c < 0 || joins[c] !== 1) continue;
    const o = i * 3,
      b = c * 3,
      go = follow[c],
      v = (j: number, more: number) => {
        const own = root[o + j],
          to = (goal[b + j] + (C[b + j] - goal[b + j]) * mine[c] + (own - C[b + j]) * grain[c]) * more;
        return own + (to - own) * go;
      };
    /* 意外的那几片：亮一点；绿叶还黄一点，粉花偏黄就脏了 */
    into[i * 4 + 3] += odd[c]
      ? grassy(c)
        ? steps(root[o], root[o + 1], root[o + 2], v(0, 1.075), v(1, 1.055), v(2, 0.95))
        : steps(root[o], root[o + 1], root[o + 2], v(0, 1.04), v(1, 1.04), v(2, 1.04))
      : steps(root[o], root[o + 1], root[o + 2], v(0, 1), v(1, 1), v(2, 1));
    into[i * 4 + 2] += way[c];
  }
};
