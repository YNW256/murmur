import { dice, smooth, type Dice } from "./clay";

/**
 * 毛石墙怎么拼：给一块墙面、一个种子、石头多大，吐出一堆紧紧挨着的凸多边形，每个就是一块石头的正面。
 * 只管怎么切，不管长什么样；变成立体的石头见 rock.ts。矮石墙、房子的毛石墙、石墙脚、井都可以用。
 *
 *   1. 像砌墙的人那样：总在最低的凹处放一块合适的，大的多放在下面，压住底下的竖缝，不和旁边一样高；
 *   2. 三条缝碰头的那一点，顺着断掉的那条缝推一点：长边折一下，两块就互相卡住。
 *      往这个方向推，三块都还是凸的，缝也不会张开；
 *   3. 有些碰头的地方，塞一块小三角石。
 *
 * 用法：
 *   const tiles = rubble({ wide: 2, high: 0.8, size: 0.14, seed: 3 });     铺满一块长方形
 *   minus(t.ring, 门窗的凸多边形)                                          挖掉一块，剩下的还是几个凸多边形
 *   const [u, v] = middle(t.ring), one = new Solid();                      再一块块变成石头，摆回原处
 *   rock({ ring: shift(t.ring, -u, -v), front: 0.05, back: 0, blind: true, worn: 1, loose: 1, bevel: 0, seed: t.luck },
 *     rockInk("#c0b3a5"), detail, one);                                    blind 是背面贴着墙，不画
 *   墙.add(one, place([u, v, 0]));                                         圆的墙（井、塔）在这一步弯过去
 */
export type P2 = [u: number, v: number];
/** 凸多边形，从正面看逆时针 */
export type Ring = P2[];
export type Box = { u0: number; u1: number; v0: number; v1: number };
export type Tile = {
  ring: Ring;
  /** 塞在它角上的小石头，跟着它走 */ pins: Ring[];
  /** 墙身上的，还是压在顶上的 */ kind: "face" | "cap";
  /** 推歪之前占的那一格：谁压在谁上面，看它最准 */ slab: Box;
  /** 自己的随机数种子 */ luck: number;
  /** 压顶石：左边、右边挨着的那块是不是比它高，高的话那一侧整个被挡住 */ under?: [boolean, boolean];
};
export type Rubble = {
  /** 墙面多宽、多高（不算压顶），米 */ wide: number;
  high: number;
  /** 平常一块石头有多高，米 */ size: number;
  seed: number;
  /** 左右接得上：一卷墙纸，可以一直往下铺 */ loop?: boolean;
  /** 有多不规整：0 是方方正正的料石，1 是捡来的野石头 */ wild?: number;
  /** 下面的石头比上面的大多少，0 是一样大 */ graded?: number;
  /** 几成的缝口塞小石头 */ pins?: number;
  /** 顶上压一排：flat 平着压，upright 一块块竖着立。不写就没有 */ cap?: "flat" | "upright";
  /** 压顶石多高，米；高矮差多少，0 到 1。没有压顶时，uneven 管墙头 */ capHigh?: number;
  uneven?: number;
};

/* ---------- 凸多边形的几样工具 ---------- */
const EPS = 1e-7;
/** 留下 n·p <= d 的那一半 */
export const clip = (ring: Ring, nu: number, nv: number, d: number): Ring => {
  const out: Ring = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      sa = a[0] * nu + a[1] * nv - d,
      sb = b[0] * nu + b[1] * nv - d;
    if (sa <= EPS) out.push(a);
    if ((sa > EPS && sb < -EPS) || (sa < -EPS && sb > EPS)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out.length > 2 ? out : [];
};
export const areaOf = (r: Ring) =>
  r.reduce((s, a, i) => {
    const b = r[(i + 1) % r.length];
    return s + (a[0] * b[1] - b[0] * a[1]) / 2;
  }, 0);
/** 重心 */
export const middle = (r: Ring): P2 => {
  let [u, v, a] = [0, 0, 0];
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length],
      c = p[0] * q[1] - q[0] * p[1];
    u += (p[0] + q[0]) * c;
    v += (p[1] + q[1]) * c;
    a += c * 3;
  });
  return Math.abs(a) > 1e-12 ? [u / a, v / a] : r[0];
};
export const boxOf = (r: Ring): Box => ({
  u0: Math.min(...r.map((p) => p[0])),
  u1: Math.max(...r.map((p) => p[0])),
  v0: Math.min(...r.map((p) => p[1])),
  v1: Math.max(...r.map((p) => p[1])),
});
/** 罩住这些点的凸多边形 */
export const hull = (points: Ring): Ring => {
  const l = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    side = (list: Ring) => {
      const s: Ring = [];
      for (const p of list) {
        while (s.length > 1) {
          const [a, b] = [s[s.length - 2], s[s.length - 1]];
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > EPS) break;
          s.pop();
        }
        s.push(p);
      }
      s.pop();
      return s;
    };
  return [...side(l), ...side(l.reverse())];
};
/** 去掉挨得太近的点、几乎不拐弯的点：不然凿出来会有一根根细条 */
export const tidy = (ring: Ring, near = 0.004, flat = 0.0014): Ring => {
  let r = ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > near;
  });
  for (let again = true; again && r.length > 3;) {
    again = false;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length],
        b = r[(i + 1) % r.length],
        p = r[i],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        off = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / long;
      if (off < flat) {
        r = r.filter((_, k) => k !== i);
        again = true;
        break;
      }
    }
  }
  return r;
};
/**
 * 从一块里挖掉一个凸多边形，剩下的切成几块，每块还是凸的。
 * 从哪条边切起都行，挑剩得最整的那种切法；窄得不像石头的（least 米）不要
 */
export const minus = (ring: Ring, hole: Ring, least = 0.03): Ring[] => {
  const n = hole.length;
  let best: Ring[] | undefined,
    score = -1;
  if (areaOf(within(ring, hole)) < 1e-6) return [ring];
  for (let from = 0; from < n; from++) {
    let rest = ring;
    const parts: Ring[] = [];
    for (let k = 0; k < n && rest.length; k++) {
      const a = hole[(from + k) % n],
        b = hole[(from + k + 1) % n],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nu = (b[1] - a[1]) / long,
        nv = -(b[0] - a[0]) / long,
        d = a[0] * nu + a[1] * nv,
        out = clip(rest, -nu, -nv, -d);
      if (out.length && slim(out) > least) parts.push(out);
      rest = clip(rest, nu, nv, d);
    }
    const s = parts.reduce((m, p) => m + areaOf(p) ** 2, 0);
    if (s > score) [score, best] = [s, parts];
  }
  return best ?? [];
};
/** 两个凸多边形重叠的那一块 */
export const within = (ring: Ring, box: Ring): Ring =>
  box.reduce((r, a, i) => {
    const b = box[(i + 1) % box.length],
      nu = b[1] - a[1],
      nv = a[0] - b[0];
    return r.length ? clip(r, nu, nv, a[0] * nu + a[1] * nv) : r;
  }, ring);
/** 最窄的地方大约多宽 */
export const slim = (r: Ring) => {
  let least = Infinity;
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 1e-5) return;
    let far = 0;
    for (const p of r)
      far = Math.max(far, ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / long);
    least = Math.min(least, far);
  });
  return least;
};
export const shift = (r: Ring, u: number, v: number): Ring => r.map((p) => [p[0] + u, p[1] + v]);

/* ---------- 切墙面 ---------- */
/** 一格格的方块：先在方格纸上排好，再把缝推歪 */
type Slab = { a: number; b: number; lo: number; hi: number; cap: boolean };
/** 每种块头：宽、高是 size 的几倍，多常见（最下面、最上面） */
const SORTS = [
  { w: [1.5, 2.3], h: [1.15, 1.5], low: 0.3, top: 0.04 },
  { w: [1.1, 1.9], h: [0.8, 1.15], low: 0.4, top: 0.4 },
  { w: [1.2, 2.1], h: [0.42, 0.62], low: 0.06, top: 0.3 },
  { w: [0.72, 0.95], h: [1.5, 2.1], low: 0.1, top: 0.02 },
  { w: [0.6, 0.95], h: [0.5, 0.78], low: 0.12, top: 0.24 },
];
const pack = (o: Rubble, r: Dice) => {
  const { size, loop } = o,
    M = Math.max(4, Math.round(o.wide / (size * 0.1))),
    N = Math.max(2, Math.round(o.high / (size * 0.2))),
    cw = o.wide / M,
    ch = o.high / N,
    tops = new Int32Array(M),
    owner = new Int32Array(M).fill(-1),
    /** 每一格是谁的：量一条竖缝已经多长 */ map = new Int32Array(M * N).fill(-1),
    slabs: Slab[] = [],
    at = (i: number) => ((i % M) + M) % M,
    /** 出了两边算无限高 */
    topAt = (i: number) => (loop || (i >= 0 && i < M) ? tops[at(i)] : 1e6),
    ownerAt = (i: number) => (loop || (i >= 0 && i < M) ? owner[at(i)] : -2),
    /** 第 i 格左边这条竖缝，从 y 往下连着多长，米 */
    seam = (i: number, y: number) => {
      let k = y;
      while (k > 0 && map[at(i) * N + k - 1] !== map[at(i - 1) * N + k - 1]) k--;
      return (y - k) * ch;
    },
    leastW = Math.max(2, Math.round((size * 0.56) / cw)),
    leastH = Math.max(1, Math.round((size * 0.4) / ch)),
    /** 一整圈起手的地方：从这里开始铺第一块 */ start = Math.floor(r() * M);
  for (let guard = 0; guard < 4000; guard++) {
    let low = Infinity;
    for (let i = 0; i < M; i++) low = Math.min(low, tops[i]);
    if (low >= N) break;
    /* 最低的那一截凹处，从 a 起，宽 W 格 */
    let a = loop ? start : 0;
    while (tops[at(a)] !== low) a++;
    if (loop) while (topAt(a - 1) === low && a > start - M) a--;
    let W = 1;
    while (W < M && topAt(a + W) === low) W++;
    const left = N - low,
      grade = 1 + (o.graded ?? 0.3) * (0.5 - low / N),
      joints: number[] = [];
    for (let i = a + 1; i < a + W; i++) if (ownerAt(i) !== ownerAt(i - 1)) joints.push(i);
    const fromRight = r() < 0.35 && W < M;
    let best: { w: number; h: number } | undefined,
      least = Infinity;
    for (let k = 0; k < 16; k++) {
      const high = low / N;
      let pick = r() * SORTS.reduce((s, q) => s + q.low + (q.top - q.low) * high, 0),
        q = 0;
      while ((pick -= SORTS[q].low + (SORTS[q].top - SORTS[q].low) * high) > 0 && q < SORTS.length - 1) q++;
      const sort = SORTS[q];
      let w = Math.round((size * grade * r.of(sort.w[0], sort.w[1])) / cw),
        h = Math.round((size * grade * r.of(sort.h[0], sort.h[1])) / ch);
      w = Math.max(leastW, w);
      h = Math.max(leastH, h);
      const off = { v: 0 };
      if (W - w < leastW) {
        const whole = W * cw <= size * 2.7;
        off.v += Math.abs(W - w) * cw * (whole ? 3 : 0) * (1 / size) * 0.3;
        w = whole ? W : W - leastW;
      }
      if (left - h < leastH) h = left * ch <= size * 1.9 || left < leastH * 2 ? left : left - leastH;
      const x = fromRight ? a + W - w : a,
        cut = fromRight ? x : x + w;
      /* 太瘦太扁都不像能砌的石头 */
      const lean = (h * ch) / (w * cw);
      if (lean > 1.9) off.v += (lean - 1.9) * 4;
      if (lean < 0.26) off.v += (0.26 - lean) * 12;
      /* 压住下面的竖缝：新出来的这条不能对着它 */
      if (w < W) for (const j of joints) off.v += 3 * (1 - smooth(0, size * 0.42, Math.abs(j - cut) * cw));
      /* 别和旁边一样高，横缝才不会一条线拉到底。可是旁边那条竖缝已经够长了，就要找平，上面才压得过去。到顶的不算 */
      if (low + h < N)
        for (const [i, k] of [
          [x - 1, x],
          [x + w, x + w],
        ]) {
          const side = topAt(i);
          if (side <= low || side > N) continue;
          const long = (seam(k, low) + (Math.min(side, low + h) - low) * ch) / size;
          off.v += side === low + h ? 0.9 - 2.2 * smooth(0.9, 2, long) : 1.1 * smooth(1.2, 2.4, long);
        }
      off.v += r() * 0.7;
      if (off.v < least) [least, best] = [off.v, { w, h }];
    }
    const { w, h } = best!,
      x = fromRight ? a + W - w : a,
      no = slabs.length;
    slabs.push({ a: x, b: x + w, lo: low, hi: low + h, cap: false });
    for (let i = x; i < x + w; i++) {
      tops[at(i)] = low + h;
      owner[at(i)] = no;
      for (let j = low; j < low + h; j++) map[at(i) * N + j] = no;
    }
  }
  /* 压顶：单独一排，竖缝也躲开下面的 */
  if (o.cap) {
    const seams = Array.from({ length: M }, (_, i) => i).filter((i) => ownerAt(i) !== ownerAt(i - 1)),
      [w0, w1] = o.cap === "flat" ? [1.25, 2.5] : [0.42, 0.86],
      wish = () => Math.max(3, Math.round((size * (w0 + (w1 - w0) * r() ** 1.2)) / cw)),
      from = loop ? start + Math.floor(r() * 9) : 0,
      cuts = [from];
    while (true) {
      const s = cuts[cuts.length - 1],
        rest = from + M - s;
      let w = wish();
      if (rest <= w * 1.35) break;
      if (rest < w * 2) w = Math.round(rest * r.of(0.45, 0.55));
      if (o.cap === "flat")
        for (const j of seams)
          for (const q of [j, j + M]) if (Math.abs(s + w - q) * cw < size * 0.2) w += s + w >= q ? 2 : -2;
      cuts.push(s + w);
    }
    cuts.push(from + M);
    for (let i = 1; i < cuts.length; i++)
      slabs.push({ a: cuts[i - 1], b: cuts[i], lo: N, hi: N + 1, cap: true });
  }
  return { slabs, M, N, cw, ch };
};

export const rubble = (o: Rubble): Tile[] => {
  const r = dice(o.seed * 7 + 3),
    { slabs, M, N, cw, ch } = pack(o, r),
    { loop, size } = o,
    wild = o.wild ?? 0.6,
    uneven = o.uneven ?? 0.5,
    key = (i: number, j: number) => (loop ? ((i % M) + M) % M : i) + j * (M + 1),
    /** 每个缝口：推歪多少 */
    knots = new Map<number, { du: number; dv: number; i: number; j: number }>(),
    round = o.wide / (Math.PI * 2),
    /* 横缝整条也有一点起伏，首尾接得上 */
    waves = [1, 2, 3].map((k) => ({
      k: Math.max(1, Math.round((k * o.wide) / 1.7)),
      a: r.of(-1, 1),
      p: r() * 7,
    }));
  for (const s of slabs)
    for (const [i, j] of [
      [s.a, s.lo],
      [s.b, s.lo],
      ...(s.cap
        ? []
        : [
            [s.a, s.hi],
            [s.b, s.hi],
          ]),
    ])
      if (!knots.has(key(i, j))) knots.set(key(i, j), { du: 0, dv: 0, i, j });
  /* 每块绕一圈有哪些缝口。hit 记下哪一块是“整条边压在上面”的 */
  type Mark = { k: number; i: number; j: number };
  const laps = slabs.map((s) => {
      const has = (i: number, j: number) => knots.has(key(i, j)),
        lap: Mark[] = [],
        put = (i: number, j: number) => lap.push({ k: key(i, j), i, j });
      for (let i = s.a; i < s.b; i++) if (has(i, s.lo)) put(i, s.lo);
      if (s.cap) {
        put(s.b, s.lo);
        return lap;
      }
      for (let j = s.lo; j < s.hi; j++) if (has(s.b, j)) put(s.b, j);
      for (let i = s.b; i > s.a; i--) if (has(i, s.hi)) put(i, s.hi);
      for (let j = s.hi; j > s.lo; j--) if (has(s.a, j)) put(s.a, j);
      return lap;
    }),
    stems = new Map<number, P2>();
  slabs.forEach((s, no) => {
    for (const { k, i, j } of laps[no]) {
      const corner = (i === s.a || i === s.b) && (j === s.lo || j === s.hi);
      /* 边中间的缝口：断掉的那条缝在这块的外面，往外推 */
      if (!corner) stems.set(k, i === s.a ? [-1, 0] : i === s.b ? [1, 0] : j === s.lo ? [0, -1] : [0, 1]);
    }
  });
  for (const [k, q] of knots) {
    const stem = stems.get(k),
      luck = [r(), r()],
      bite = size * (0.03 + 0.17 * luck[0] ** 1.4) * wild,
      slide = size * (luck[1] - 0.5) * 0.34 * wild,
      edge = !loop && (q.i === 0 || q.i === M);
    if (stem) {
      q.du = stem[0] * bite + (stem[0] ? 0 : slide);
      q.dv = stem[1] * bite + (stem[1] ? 0 : slide);
    } else if (q.j === 0 || q.j === N) q.du = slide;
    /* 底边贴着地，越往上横缝越随意；墙头没有压顶时参差一点 */
    const a = ((q.i * cw) / round) % (Math.PI * 2);
    q.dv +=
      waves.reduce((s, w) => s + w.a * Math.sin(a * w.k + w.p), 0) *
      size *
      0.06 *
      wild *
      smooth(0, 0.4, q.j / N);
    if (q.j === 0) q.dv = 0;
    if (q.j === N && !o.cap) q.dv += (r() - 0.6) * size * 0.5 * uneven;
    if (edge) q.du = 0;
  }
  const posOf = (m: Mark): P2 => {
    const q = knots.get(m.k)!;
    return [m.i * cw + q.du, m.j * ch + q.dv];
  };
  /* 推过头、凹进去的，拉回到两边的连线上 */
  for (let t = 0; t < 30; t++) {
    let moved = false;
    slabs.forEach((s, no) => {
      const lap = laps[no],
        n = lap.length;
      if (n < 4) return;
      for (let i = s.cap ? 1 : 0; i < (s.cap ? n - 1 : n); i++) {
        const [a, p, b] = [lap[(i + n - 1) % n], lap[i], lap[(i + 1) % n]].map(posOf),
          long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nu = (b[1] - a[1]) / long,
          nv = -(b[0] - a[0]) / long,
          off = (p[0] - a[0]) * nu + (p[1] - a[1]) * nv;
        if (off > -1e-4) continue;
        const q = knots.get(lap[i].k)!;
        if (loop || (q.i !== 0 && q.i !== M)) q.du -= nu * off;
        if (q.j !== 0) q.dv -= nv * off;
        moved = true;
      }
    });
    if (!moved) break;
  }
  /* 塞小石头的缝口：三条缝上各退一点，连起来就是它 */
  const pinned = new Map<number, number>();
  for (const [k, q] of knots)
    if (stems.has(k) && r() < (o.pins ?? 0.16) && (loop || (q.i > 0 && q.i < M)))
      pinned.set(k, size * r.of(0.17, 0.34));
  const capHigh = o.capHigh ?? size * 0.75;
  /** 压顶石之间那条缝往哪边斜，两块问的是同一个数 */
  const leans = new Map<number, number>();
  const tiles = slabs.map((s, no): Tile => {
    const lap = laps[no],
      q = dice(o.seed * 1009 + no * 31 + 5),
      ring: Ring = [],
      pins: Ring[] = [],
      n = lap.length,
      points = lap.map(posOf),
      back = (p: P2, to: P2, d: number): P2 => {
        const long = Math.hypot(to[0] - p[0], to[1] - p[1]) || 1,
          t = Math.min(0.42, d / long);
        return [p[0] + (to[0] - p[0]) * t, p[1] + (to[1] - p[1]) * t];
      };
    points.forEach((p, i) => {
      const cut = pinned.get(lap[i].k);
      if (cut === undefined || (s.cap && (i === 0 || i === n - 1))) return void ring.push(p);
      const a = back(p, points[(i + n - 1) % n], cut),
        b = back(p, points[(i + 1) % n], cut);
      ring.push(a, b);
      /* 小石头归边中间的那一块管；它的尖伸到断掉的那条缝里 */
      const corner =
        (lap[i].i === s.a || lap[i].i === s.b) && (lap[i].j === s.lo || (!s.cap && lap[i].j === s.hi));
      if (corner) return;
      const stem = stems.get(lap[i].k)!;
      pins.push(hull([a, b, [p[0] + stem[0] * cut, p[1] + stem[1] * cut]]));
    });
    if (s.cap) {
      const lean = (i: number) => {
          const k = key(i, N);
          let l = leans.get(k);
          if (l === undefined) {
            const d = dice(o.seed * 401 + k);
            leans.set(k, (l = o.cap === "flat" ? (d() - 0.5) * 0.5 : 0.16 + (d() - 0.5) * 0.34));
          }
          return l * wild;
        },
        /* 有高有矮；竖着立的一高一矮，尖上收窄 */
        tall = capHigh * (1 + (o.cap === "flat" ? q.of(-0.45, 0.6) : q.of(-0.36, 0.3)) * uneven),
        tip = o.cap === "flat" ? 0.003 : 0.1,
        [l, e] = [points[0], points[n - 1]],
        drop = (q() - 0.5) * tall * 0.4 * wild,
        up = (p: P2, k: number, to: number, side: number): P2 => [
          p[0] + k * to + side * tip * (e[0] - l[0]),
          Math.max(p[1] + tall * 0.4, N * ch + to),
        ],
        right = up(e, lean(s.b), tall - drop, -1),
        leftTop = up(l, lean(s.a), tall + drop, 1),
        /* 两条缝往中间斜，顶上就成了一根刺：往两边撑开 */
        lack = (e[0] - l[0]) * 0.58 - (right[0] - leftTop[0]);
      if (lack > 0) {
        right[0] += lack / 2;
        leftTop[0] -= lack / 2;
      }
      ring.push(right);
      /* 顶上不是一条直线：中间拱一点 */
      if (q() < 0.6 + 0.35 * wild) {
        const t = q.of(0.25, 0.75);
        ring.push([
          right[0] + (leftTop[0] - right[0]) * t,
          right[1] + (leftTop[1] - right[1]) * t + tall * q.of(0.08, 0.26),
        ]);
      }
      ring.push(leftTop);
    }
    return {
      ring: tidy(hull(ring)),
      pins,
      kind: s.cap ? "cap" : "face",
      slab: { u0: s.a * cw, u1: s.b * cw, v0: s.lo * ch, v1: s.cap ? N * ch + capHigh : s.hi * ch },
      luck: Math.floor(q() * 1e6),
    };
  });
  /* 压顶石：偶尔空掉一块，墙头才不是一条平线；再挨个比一比，两块碰着的那条缝上谁高 */
  const caps = tiles.filter((t) => t.kind === "cap"),
    lost = new Set<Tile>(),
    rim = (t: Tile, right: boolean) => {
      const b = boxOf(t.ring);
      return Math.max(
        ...t.ring.filter((p) => (right ? b.u1 - p[0] : p[0] - b.u0) < size * 0.2).map((p) => p[1]),
      );
    },
    next = (i: number) => (loop ? caps[(i + caps.length) % caps.length] : caps[i]);
  caps.forEach((t, i) => {
    if (![next(i - 1), next(i + 1), next(i - 2)].some((q) => q && lost.has(q)) && r() < uneven * 0.2)
      lost.add(t);
  });
  caps.forEach((t, i) => {
    const [l, e] = [next(i - 1), next(i + 1)].map((q) => (q && !lost.has(q) ? q : undefined));
    t.under = [!!l && rim(l, true) > rim(t, false) + 0.004, !!e && rim(e, false) > rim(t, true) + 0.004];
  });
  return tiles.filter((t) => !lost.has(t));
};
