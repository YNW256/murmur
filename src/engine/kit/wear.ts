import { dice, Solid, STUFF } from "./clay";

/**
 * 石头的磨损，分两半：
 *   这里管网格：所有石料造好以后都从这里过一遍，不管它是圆石、墙石还是台阶。棱弯一点、缺几个小口，崩掉几个尖角，
 *   都是看得出轮廓的；再在每个点上记下“离磨白的那几条棱还有多近”。同一件石头只造一次，和滑块无关。
 *   面上深浅不同的小片、碎边、排线、裂纹都是查图查出来的，见 material/patina.ts 和 material/things.ts 的 stoneSkin。
 *   滑块的数跟着每一块的矩阵走（wearOn），拉动时网格一个点也不动。
 */
export type Wear = {
  /** 磨损多重。0 是平整的新石头 */ wear: number;
  /** 碎面多大，1 是平常 */ flake: number;
  /** 崩口多少 */ nick: number;
  /** 排线多明显 */ hatch: number;
  /** 棱上那道浅线，0 就没有 */ glint: number;
  /** 贴着地的一截沾了多少土，0 是干干净净 */ mud: number;
};
/** 木头那一面的两个滑块，都是平常的几倍，0 到 2：木纹多明显，棱上磨得多旧 */
export type Aged = { grainy: number; rubbed: number };
/**
 * 一块石头的运气（0 到 1）和六个滑块，再加木头的两个，并成两个数，藏进矩阵用不到的两格（things/rack.ts），着色器再拆开。
 * 石头的滑块都是 0.05 一档，木头的 0.2 一档，存第几档就够了。一格最多 24 位：
 *   一：运气 8，磨损 5，碎面 6，木头两个的前一半 5；二：崩口 6，排线 5，棱线 5，沾土 6，后一半 2
 */
export const wearOn = (luck: number, o: Wear, w: Aged = { grainy: 1, rubbed: 1 }): [number, number] => {
  const at = (v: number, most: number, fine = 20) => Math.min(most, Math.max(0, Math.round(v * fine))),
    wood = at(w.grainy, 10, 5) + 11 * at(w.rubbed, 10, 5);
  return [
    Math.floor(luck * 250) / 256 + at(o.wear, 31) + 32 * at(o.flake, 63) + 2048 * (wood % 32),
    at(o.nick, 63) +
      64 * at(o.hatch, 31) +
      2048 * at(o.glint, 31) +
      65536 * at(o.mud, 63) +
      4194304 * Math.floor(wood / 32),
  ];
};
/** 泡在水里的石头，脚下的土冲干净了：六个滑块里只把沾土归零 */
export const rinsed = ([a, b]: readonly [number, number]): [number, number] => [
  a,
  b - (Math.floor(b / 65536) % 64) * 65536,
];
type Detail = 0 | 1 | 2;
type P = [number, number, number];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a: P, b: P): P => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len = (a: P) => Math.sqrt(dot(a, a)),
  times = (a: P, k: number): P => [a[0] * k, a[1] * k, a[2] * k],
  unit = (a: P): P => times(a, 1 / (len(a) || 1)),
  /** a 加上 k 份 b */
  along = (a: P, b: P, k: number): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  mid = (a: P, b: P, t: number): P => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ],
  apart = (a: P, b: P) => len(sub(a, b)),
  within = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
  ease = (a: number, b: number, v: number) => {
    const t = within((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

/* ---------- 空间里慢慢起伏的随机数：同一个位置问几次都一样，两边的面才对得上 ---------- */
const lot = (x: number, y: number, z: number, n: number) => {
    let h =
      Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629) ^ Math.imul(n, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
  drift = (p: P, cell: number, n: number) => {
    const x = p[0] / cell,
      y = p[1] / cell,
      z = p[2] / cell,
      i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z),
      u = ease(0, 1, x - i),
      v = ease(0, 1, y - j),
      w = ease(0, 1, z - k),
      a = lot(i, j, k, n),
      b = lot(i, j + 1, k, n),
      c = lot(i, j, k + 1, n),
      d = lot(i, j + 1, k + 1, n),
      e = a + (lot(i + 1, j, k, n) - a) * u,
      f = b + (lot(i + 1, j + 1, k, n) - b) * u,
      g = c + (lot(i + 1, j, k + 1, n) - c) * u,
      h = d + (lot(i + 1, j + 1, k + 1, n) - d) * u,
      near = e + (f - e) * v;
    return near + (g + (h - g) * v - near) * w;
  };

/** 两头的编号合成一个数，不管先后；和一条有先后的边。一块石头的点不会上万，合起来还是个小整数，查得快 */
const both = (a: number, b: number) => (a < b ? a * 32768 + b : b * 32768 + a),
  ahead = (a: number, b: number) => a * 32768 + b;

/* ---------- 从网格里认出一块块石头 ---------- */
/** 分组：两个编号连上了就算一组 */
class Sets {
  private up: Int32Array;
  constructor(many: number) {
    this.up = new Int32Array(many);
    for (let i = 0; i < many; i++) this.up[i] = i;
  }
  find(i: number): number {
    const { up } = this;
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  }
  join(a: number, b: number) {
    this.up[this.find(a)] = this.find(b);
  }
}
/** 一张网格里的石头：哪些三角、哪几个顶点其实在同一处。几万个点，所以全用定长的数组 */
type Heap = {
  s: Solid;
  /** 每个顶点落在第几处，位置差不到十分之一毫米的是同一处；一共几处 */ spots: Int32Array;
  many: number;
  /** 共用顶点的三角是一个面：造的时候每个面都有自己的一套点 */ sheets: Sets;
  /** 每一处在自己那块石头里是第几个点。一处只属于一块石头，所以全网格共用一张 */ local: Int32Array;
};
const heapOf = (s: Solid, stone: number[]): Heap => {
  const n = s.pos.length / 3,
    spots = new Int32Array(n).fill(-1),
    sheets = new Sets(n);
  let size = 64;
  while (size < stone.length * 2) size *= 2;
  const slots = new Int32Array(size).fill(-1),
    /* 每一处的整数坐标 */
    x: number[] = [],
    y: number[] = [],
    z: number[] = [],
    see = (i: number) => {
      if (spots[i] >= 0) return;
      const a = Math.round(s.pos[i * 3] * 1e4),
        b = Math.round(s.pos[i * 3 + 1] * 1e4),
        c = Math.round(s.pos[i * 3 + 2] * 1e4);
      let k = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (size - 1);
      for (; slots[k] >= 0; k = (k + 1) & (size - 1)) {
        const q = slots[k];
        if (x[q] === a && y[q] === b && z[q] === c) return void (spots[i] = q);
      }
      spots[i] = slots[k] = x.length;
      x.push(a);
      y.push(b);
      z.push(c);
    };
  for (const t of stone) {
    const a = s.idx[t],
      b = s.idx[t + 1],
      c = s.idx[t + 2];
    see(a);
    see(b);
    see(c);
    sheets.join(a, b);
    sheets.join(a, c);
  }
  return { s, spots, many: x.length, sheets, local: new Int32Array(x.length).fill(-1) };
};
/** 网格里的一个三角：顶点编号，和它们在石头上是哪几个点 */
type Bit = { v: [number, number, number]; r: [number, number, number]; n: P; big: number };
const alike = (l: number[], a: number, b: number, far: number) =>
  Math.abs(l[a * 3] - l[b * 3]) +
    Math.abs(l[a * 3 + 1] - l[b * 3 + 1]) +
    Math.abs(l[a * 3 + 2] - l[b * 3 + 2]) <
  far;
/** 一整面：平的就是一个面，弯的（塔身上的一块砖）是好几个三角。花纹在上面是连着的 */
type Sheet = {
  /** 在旧痕图上查哪里，只看编号 */ seed: number;
  /** 面上的横竖 */ u: P;
  v: P;
  size: number;
  /** 浅色从哪几条棱漫进来，每条是空间里的一次函数（三个系数加常数），见 bleed */ glow: number[];
};
/** 石头上的一个面 */
type Face = {
  n: P;
  /** 绕一圈的点，编号见 Rock.at */ ring: number[];
  /** 正中和面上的横竖 */ o: P;
  u: P;
  v: P;
  /** 正中在横、竖上各是多少 */ at: [number, number];
  /** 颜色、朝向、多敞亮：每一样都是面上的一次函数，各三个数 */ fit: Float64Array;
  sheet: Sheet;
};
/** 面上的横竖。竖着的面上，v 朝上 */
const axesOf = (n: P): [P, P] => {
  const u = unit(Math.abs(n[1]) > 0.9 ? cross([1, 0, 0], n) : cross([0, 1, 0], n));
  return [u, cross(n, u)];
};
const MANY = 7,
  /** 一个面上最多几条棱往里漫 */ BLEEDS = 3;
/** 面上几个点的数，拟成一次函数 */
const fitOf = (s: Solid, verts: number[], o: P, u: P, v: P) => {
  const n = verts.length,
    xs: number[] = [],
    ys: number[] = [];
  let mx = 0,
    my = 0;
  for (const i of verts) {
    const p: P = [s.pos[i * 3] - o[0], s.pos[i * 3 + 1] - o[1], s.pos[i * 3 + 2] - o[2]],
      x = dot(p, u),
      y = dot(p, v);
    xs.push(x);
    ys.push(y);
    mx += x / n;
    my += y / n;
  }
  let a = 0,
    b = 0,
    c = 0;
  for (let k = 0; k < n; k++) {
    a += (xs[k] - mx) ** 2;
    b += (xs[k] - mx) * (ys[k] - my);
    c += (ys[k] - my) ** 2;
  }
  const det = a * c - b * b,
    fit = new Float64Array(MANY * 3);
  for (let q = 0; q < MANY; q++) {
    const from = q < 3 ? s.ink : q < 6 ? s.nor : s.look,
      off = q < 6 ? q % 3 : 1;
    let m = 0,
      x = 0,
      y = 0;
    for (let k = 0; k < n; k++) {
      const z = from[verts[k] * 3 + off];
      m += z / n;
      x += z * (xs[k] - mx);
      y += z * (ys[k] - my);
    }
    const gx = det > 1e-16 ? (x * c - y * b) / det : 0,
      gy = det > 1e-16 ? (y * a - x * b) / det : 0;
    fit[q * 3] = m - gx * mx - gy * my;
    fit[q * 3 + 1] = gx;
    fit[q * 3 + 2] = gy;
  }
  return fit;
};

/** 一条棱：两边是哪两个面。bend 折得多急，0 是平的 */
type Ridge = { a: number; b: number; f: number; g: number; n: P; bend: number };
/** 最薄处不到这么多的是铁件、薄片，一共没这么长的是小石子，都不磨，米 */
const THIN = 0.02,
  TINY = 0.05,
  /** 折得比这还平的不算棱 */ FLAT = 0.03,
  /** 比一般的石头大这么多倍的，是垫在后面的墙芯 */ CORE = 25;

/** 一块石头，磨完写进 into */
class Rock {
  /** 每个点在哪，是不是露着的边（动了会裂） */
  private at: P[] = [];
  private loose: boolean[] = [];
  private faces: Face[] = [];
  private ridges: Ridge[] = [];
  /** 哪条边属于哪条棱；哪条边中间加了哪几个点 */
  private ridgeAt = new Map<number, number>();
  private spread = new Map<number, number[]>();
  private R = 0;
  private small = false;
  /** 砌在一起的，每块深浅差一点 */ private mood = 1;
  constructor(
    private heap: Heap,
    triangles: number[],
    private into: Solid,
    private detail: Detail,
    private seed: number,
    /** 砌成一大片的，不是单独看的 */ private crowd: boolean,
  ) {
    this.read(triangles);
    if (!this.faces.length) return;
    this.fold();
    this.gauge();
    if (detail < 2) {
      this.chip();
      this.notch();
    }
    this.bleed();
    this.write();
  }
  private point(p: P) {
    return this.at.push(p) - 1;
  }

  /* ---------- 认出每个面 ---------- */
  private read(triangles: number[]) {
    const { s, spots, sheets, local } = this.heap,
      idOf = (i: number) => {
        const q = spots[i];
        if (local[q] < 0) local[q] = this.point([s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]]);
        return local[q];
      },
      groups = new Map<number, Bit[]>();
    const all: Bit[] = [],
      open = new Map<number, Bit>();
    for (const t of triangles) {
      const v: Bit["v"] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]],
        r: Bit["r"] = [idOf(v[0]), idOf(v[1]), idOf(v[2])];
      if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) continue;
      const c = cross(sub(this.at[r[1]], this.at[r[0]]), sub(this.at[r[2]], this.at[r[0]])),
        big = len(c);
      if (big < 1e-9) continue;
      const one: Bit = { v, r, n: times(c, 1 / big), big };
      all.push(one);
      /* 像切饼一样切成几瓣的平顶，其实是一个面：平着接、颜色也一样的，合起来 */
      for (let k = 0; k < 3; k++) {
        const m = (k + 1) % 3,
          other = open.get(ahead(r[m], r[k]));
        if (!other) {
          open.set(ahead(r[k], r[m]), one);
          continue;
        }
        const w = other.v[other.r.indexOf(r[k])];
        if (dot(other.n, one.n) > 0.9985 && alike(s.ink, v[k], w, 0.004) && alike(s.nor, v[k], w, 0.08))
          sheets.join(v[k], w);
      }
    }
    for (const one of all) {
      const k = sheets.find(one.v[0]),
        l = groups.get(k);
      if (l) l.push(one);
      else groups.set(k, [one]);
    }
    for (const list of groups.values()) {
      let sum: P = [0, 0, 0];
      for (const t of list) sum = along(sum, t.n, t.big);
      const n = unit(sum),
        sheet = this.sheet(n),
        ring =
          list.length > 1 && list.every((t) => dot(t.n, n) > 0.985)
            ? this.loop(
                list.map((t) => t.r),
                n,
              )
            : undefined;
      if (ring) this.face(ring, [...new Set(list.flatMap((t) => t.v))], n, sheet);
      else for (const t of list) this.face(t.r, t.v, t.n, sheet);
    }
  }
  private sheet(n: P): Sheet {
    const [u, v] = axesOf(n),
      turn = (v: number) => Math.round(v * 2.3);
    return {
      /* 编号只看朝哪边：远近几级切出来的面不一样多，朝着同一边的还查图上同一处 */
      seed: 1 + Math.floor(lot(turn(n[0]), turn(n[1]), turn(n[2]), this.seed) * 190),
      u,
      v,
      size: 0,
      glow: [],
    };
  }
  /** 添一个面。fit 不给就照着原来那几个点拟出来 */
  private face(ring: number[], verts: number[], n: P, sheet: Sheet, fit?: Float64Array) {
    let o: P = [0, 0, 0];
    for (const k of ring) o = along(o, this.at[k], 1 / ring.length);
    const [u, v] = axesOf(n);
    sheet.size += this.area(ring, n);
    this.faces.push({
      n,
      ring,
      o,
      u,
      v,
      at: [dot(o, u), dot(o, v)],
      fit: fit ?? fitOf(this.heap.s, verts, o, u, v),
      sheet,
    });
  }
  /** 几个三角的外沿，收成一圈。不是凸的、中间有洞的，就不收 */
  private loop(list: [number, number, number][], n: P) {
    const next = new Map<number, number>(),
      inner = new Set<number>();
    for (const [a, b, c] of list) inner.add(ahead(a, b)).add(ahead(b, c)).add(ahead(c, a));
    let edges = 0;
    for (const t of list)
      for (let i = 0; i < 3; i++) {
        const [a, b] = [t[i], t[(i + 1) % 3]];
        if (inner.has(ahead(b, a))) continue;
        next.set(a, b);
        edges++;
      }
    if (!edges || next.size !== edges) return undefined;
    let ring: number[] = [],
      long = 0;
    while (next.size) {
      const one: number[] = [],
        first = next.keys().next().value!;
      let round = 0;
      for (let k: number | undefined = first; k !== undefined;) {
        const to = next.get(k);
        next.delete(k);
        if (to === undefined) return undefined;
        one.push(k);
        round += apart(this.at[k], this.at[to]);
        k = to === first ? undefined : to;
      }
      /* 平顶正中有时留着针眼大的一个洞，盖上就好；真有大洞的不收 */
      if (Math.min(round, long) > 0.02) return undefined;
      if (round > long) [ring, long] = [one, round];
    }
    edges = ring.length;
    for (let i = 0; i < edges; i++) {
      const a = this.at[ring[(i + edges - 1) % edges]],
        p = this.at[ring[i]],
        b = this.at[ring[(i + 1) % edges]];
      if (dot(cross(sub(p, a), sub(b, p)), n) < -1e-7) return undefined;
    }
    return ring;
  }
  /** 找出每一条棱 */
  private fold() {
    const open = new Map<number, number>();
    this.faces.forEach((f, i) =>
      f.ring.forEach((a, k) => {
        const b = f.ring[(k + 1) % f.ring.length],
          other = open.get(ahead(b, a));
        if (other === undefined) return void open.set(ahead(a, b), i);
        open.delete(ahead(b, a));
        const g = this.faces[other],
          /* 往外折的才是棱；往里折的是沟 */
          out = dot(sub(g.o, this.at[a]), f.n) < 1e-6;
        this.ridgeAt.set(both(a, b), this.ridges.length);
        this.ridges.push({
          a: b,
          b: a,
          f: other,
          g: i,
          n: unit(along(f.n, g.n, 1)),
          bend: out ? 1 - dot(f.n, g.n) : 0,
        });
      }),
    );
    for (const k of open.keys()) {
      this.loose[Math.floor(k / 32768)] = true;
      this.loose[k % 32768] = true;
    }
  }

  /* ---------- 崩角、缺口：看得出轮廓的，才动网格 ---------- */
  /** 量一量这块石头多大 */
  private gauge() {
    const lo: P = [1e9, 1e9, 1e9],
      hi: P = [-1e9, -1e9, -1e9];
    for (const f of this.faces)
      for (const k of f.ring)
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], this.at[k][j]);
          hi[j] = Math.max(hi[j], this.at[k][j]);
        }
    const span = sub(hi, lo),
      bulk = Math.cbrt(span[0] * span[1] * span[2]);
    this.small = bulk < 0.24;
    this.R = within(bulk * (0.25 + 0.15 * (1 - ease(0.1, 0.4, bulk))), 0.012, 0.22);
    if (this.crowd) this.mood += (dice(this.seed)() - 0.5) * 0.2;
  }
  /** 一共动几处：单独看的大石头多，小的一两处，墙上的多半没有 */
  private many(big: number, small: number, crowd: number, k: number) {
    const luck = dice(this.seed * 3 + k)();
    return Math.floor((this.crowd ? crowd : this.small ? small : big) * (0.7 + 0.6 * luck) + 0.5 * luck);
  }
  /** 削掉几个尖角，换成一小片斜面 */
  private chip() {
    const { at, faces, ridges, R } = this,
      tips = new Map<number, number[]>(),
      luck = dice(this.seed * 13 + 5);
    ridges.forEach((e, i) => {
      for (const k of [e.a, e.b]) {
        const l = tips.get(k);
        if (l) l.push(i);
        else tips.set(k, [i]);
      }
    });
    const list = [...tips]
      .map(([k, l]) => {
        const sharp = Math.min(...l.map((i) => ridges[i].bend)),
          up = l.reduce((s, i) => s + ridges[i].n[1], 0) / l.length,
          short = Math.min(...l.map((i) => apart(at[ridges[i].a], at[ridges[i].b])));
        return { k, l, short, ok: !this.loose[k] && l.length > 2 && sharp > 0.04 && up > -0.3, luck: luck() };
      })
      .filter((q) => q.ok && q.short > R * 0.4)
      .sort((a, b) => a.luck - b.luck);
    let left = this.many(5, 1.4, 0.3, 1);
    const near = new Set<number>();
    for (const { k, l, short } of list) {
      if (left <= 0) return;
      if (near.has(k)) continue;
      const q = dice(this.seed * 17 + k * 13 + 3),
        back = Math.min(R * q.of(0.2, 0.42), short * 0.42),
        /** 每条棱上新的一头：那条棱的另一头 → 新的点 */
        ends = new Map<number, number>(),
        around = new Set<number>();
      for (const i of l) {
        const e = ridges[i],
          other = e.a === k ? e.b : e.a,
          p = this.point(along(at[k], unit(sub(at[other], at[k])), back * q.of(0.65, 1.1)));
        ends.set(other, p);
        near.add(other);
        around.add(e.f).add(e.g);
      }
      /* 绕着这个角的每个面，都把角换成一条短边；几条短边反过来接成一圈，就是新的面 */
      const next = new Map<number, number>(),
        rings: [Face, number[], number, number][] = [];
      for (const i of around) {
        const { ring } = faces[i],
          j = ring.indexOf(k),
          a = ends.get(ring[(j + ring.length - 1) % ring.length]),
          b = ends.get(ring[(j + 1) % ring.length]);
        if (j < 0 || a === undefined || b === undefined) break;
        next.set(b, a);
        rings.push([faces[i], [...ring.slice(0, j), a, b, ...ring.slice(j + 1)], a, b]);
      }
      const ring: number[] = [];
      for (let p = next.keys().next().value; p !== undefined && ring.length < next.size; p = next.get(p))
        ring.push(p);
      if (rings.length !== around.size || ring.length !== l.length || new Set(ring).size !== ring.length)
        continue;
      left--;
      let n: P = [0, 0, 0];
      for (const i of l) n = along(n, ridges[i].n, 1);
      n = unit(n);
      const fit = new Float64Array(MANY * 3);
      for (const [f] of rings) for (let j = 0; j < MANY; j++) fit[j * 3] += f.fit[j * 3] / rings.length;
      const mine = this.faces.length;
      this.face(ring, [], n, this.sheet(n), fit);
      for (const [f, r, a, b] of rings) {
        f.ring = r;
        this.ridgeAt.set(both(a, b), ridges.length);
        ridges.push({
          a,
          b,
          f: faces.indexOf(f),
          g: mine,
          n: unit(along(f.n, n, 1)),
          bend: 1 - dot(f.n, n),
        });
      }
      for (const i of l) {
        const e = ridges[i],
          other = e.a === k ? e.b : e.a,
          p = ends.get(other)!;
        if (e.a === k) e.a = p;
        else e.b = p;
        this.ridgeAt.set(both(p, other), i);
      }
    }
  }
  /** 棱上缺几个小口 */
  private notch() {
    const { at, R } = this,
      luck = dice(this.seed * 19 + 7),
      list = this.ridges
        .map((e, i) => ({ e, i, long: apart(at[e.a], at[e.b]), luck: luck() }))
        .filter(({ e, long }) => e.bend > 0.08 && e.n[1] > -0.2 && long > R * 0.8)
        .sort((a, b) => a.luck - b.luck);
    for (const { e, i, long } of list.slice(0, this.many(6, 1.2, 0.4, 2))) {
      const q = dice(this.seed * 23 + i * 11 + 9),
        w = Math.min(long * 0.2, R * q.of(0.1, 0.24)),
        t = q.of(0.25, 0.75),
        lean = q.of(-0.5, 0.5),
        [a, b] = e.a < e.b ? [e.a, e.b] : [e.b, e.a],
        spot = (d: number) => mid(at[a], at[b], within(t + d / long, 0.02, 0.98));
      this.spread.set(both(a, b), [
        this.point(spot(-w)),
        this.point(along(spot(w * lean), e.n, -w * q.of(0.3, 0.6))),
        this.point(spot(w * q.of(0.6, 1))),
      ]);
    }
  }
  private area(ring: number[], n: P) {
    let sum = 0;
    const o = this.at[ring[0]];
    for (let i = 1; i + 1 < ring.length; i++)
      sum += dot(cross(sub(this.at[ring[i]], o), sub(this.at[ring[i + 1]], o)), n) / 2;
    return sum;
  }

  /**
   * 浅色从棱往面里漫。每个点上只记“离这条棱还有多近”：棱上是 1，走到头正好是 0，再远是负的。
   * 有的棱一点没有。漫到哪停、边上怎么碎，由旧痕图说了算
   */
  private bleed() {
    const { at, faces } = this,
      all: { to: Sheet; much: number; g: number[] }[] = [];
    this.ridges.forEach((e, k) => {
      const long = apart(at[e.a], at[e.b]);
      if (e.bend < FLAT || e.n[1] < -0.35 || long < this.R * 0.3) return;
      const r = dice(this.seed * 7 + k * 5 + 1),
        /* 朝上的棱磨得多 */
        up = ease(-0.35, 0.5, e.n[1]),
        way = unit(sub(at[e.b], at[e.a]));
      [faces[e.f], faces[e.g]].forEach((f, side) => {
        const [luck, wide] = [r(), r()];
        if (luck > 0.45 + 0.4 * up) return;
        const w = Math.min(this.R * (0.6 + 0.8 * wide), Math.sqrt(f.sheet.size) * 0.45),
          b = times(cross(f.n, way), (side ? 1 : -1) / w);
        all.push({ to: f.sheet, much: up * (0.5 + wide) * long, g: [...b, 1 - dot(b, at[e.a])] });
      });
    });
    all.sort((a, b) => b.much - a.much);
    for (const { to, g } of all) if (to.glow.length < BLEEDS * 4) to.glow.push(...g);
  }

  /* ---------- 写进网格 ---------- */
  /** 尖角往里收一点，和棱一起弯 */
  private settle() {
    const { R, ridges, at } = this,
      tips = new Map<number, Ridge[]>();
    for (const e of ridges)
      if (e.bend > FLAT)
        for (const k of [e.a, e.b]) {
          const l = tips.get(k);
          if (l) l.push(e);
          else tips.set(k, [e]);
        }
    /* 都按没动过的算，再一起挪 */
    const moved = [...tips].map(([k, near]): [number, P] => {
      /* 平顶中间的点不动，露着的边也不动 */
      if (near.length < 2 || this.loose[k]) return [k, at[k]];
      let n: P = [0, 0, 0],
        short = Infinity;
      for (const e of near) {
        n = along(n, e.n, 1);
        short = Math.min(short, apart(at[e.a], at[e.b]));
      }
      return [
        k,
        along(at[k], unit(n), -Math.min(R * 0.07 * (0.7 + 0.7 * drift(at[k], R * 0.6, 3)), short * 0.15)),
      ];
    });
    for (const [k, p] of moved) at[k] = p;
  }
  /** 棱 a → b 中间再加几个点，歪一点，棱就不是一条直线。两边的面问到的是同一串 */
  private between(a: number, b: number): number[] {
    const k = both(a, b);
    let l = this.spread.get(k);
    if (!l) {
      l = [];
      const i = this.ridgeAt.get(k),
        e = i === undefined ? undefined : this.ridges[i],
        [p, q] = a < b ? [this.at[a], this.at[b]] : [this.at[b], this.at[a]],
        long = apart(p, q),
        n = this.detail || this.crowd || this.small ? 1 : Math.min(3, Math.round(long / (this.R * 1.1)));
      if (e && e.bend > FLAT)
        for (let j = 1; j < n; j++) {
          const m = mid(p, q, (j + (drift(p, 0.05, 5 + j) - 0.5) * 0.4) / n);
          l.push(this.point(along(m, e.n, -this.R * 0.1 * drift(m, this.R * 0.6, 3))));
        }
      this.spread.set(k, l);
    }
    return a < b ? l : l.slice().reverse();
  }
  /** 加一个点。几万次，所以写得直白，不用数组 */
  private put(f: Face, p: P) {
    const { into, mood } = this,
      px = p[0],
      py = p[1],
      pz = p[2],
      { fit: k, u, v, sheet: s } = f,
      sx = px * u[0] + py * u[1] + pz * u[2],
      sy = px * v[0] + py * v[1] + pz * v[2],
      x = sx - f.at[0],
      y = sy - f.at[1],
      nx = k[9] + k[10] * x + k[11] * y,
      ny = k[12] + k[13] * x + k[14] * y,
      nz = k[15] + k[16] * x + k[17] * y,
      l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz || 1);
    into.pos.push(px, py, pz);
    into.nor.push(nx * l, ny * l, nz * l);
    into.ink.push(
      (k[0] + k[1] * x + k[2] * y) * mood,
      (k[3] + k[4] * x + k[5] * y) * mood,
      (k[6] + k[7] * x + k[8] * y) * mood,
    );
    into.skin.push(
      px * s.u[0] + py * s.u[1] + pz * s.u[2],
      px * s.v[0] + py * s.v[1] + pz * s.v[2],
      s.seed + WORN,
    );
    into.look.push(STUFF.stone, k[18] + k[19] * x + k[20] * y, 0);
    const { glow } = s;
    for (let j = 0; j < BLEEDS * 4; j += 4)
      into.glow.push(j < glow.length ? glow[j] * px + glow[j + 1] * py + glow[j + 2] * pz + glow[j + 3] : -1);
    return into.pos.length / 3 - 1;
  }
  private write() {
    const { at, into } = this;
    this.settle();
    for (const f of this.faces) {
      const ring = f.ring.flatMap((a, k) => [a, ...this.between(a, f.ring[(k + 1) % f.ring.length])]),
        l = ring.map((k) => this.put(f, at[k]));
      /* 边都是直的，从一个角往外铺最省；弯了的、缺了口的，从正中往外铺才不会翻过去 */
      if (ring.length === f.ring.length)
        for (let k = 1; k + 1 < l.length; k++) into.tri(l[0], l[k], l[k + 1]);
      else {
        const m = this.put(f, f.o);
        l.forEach((a, k) => into.tri(m, a, l[(k + 1) % l.length]));
      }
    }
  }
}
/** 磨过的石头：种子后面带着这个小数，着色器认得 */
const WORN = 0.5;

/** 每个顶点是第几块零件上的（换料、点选部位要用，见 Solid.cut） */
const ownersOf = (s: Solid) => {
  const of = new Int32Array(s.pos.length / 3);
  s.cuts.forEach((from, i) => of.fill(i, from, s.cuts[i + 1] ?? of.length));
  return of;
};
/** 把网格里的石头都磨一遍，别的料原样留着。磨几块歇一下 */
export function* wearing(
  s: Solid,
  detail: Detail,
  seed = 1,
  /** 一道墙里几十块中的一块：虽然单独一件，也省着崩 */ crowd = false,
): Generator<void, Solid> {
  const stone: number[] = [],
    rest: number[] = [];
  for (let i = 0; i < s.idx.length; i += 3) {
    const kind = s.look[s.idx[i] * 3];
    (kind < 0.5 &&
    kind !== STUFF.slab &&
    kind !== STUFF.laid &&
    kind !== STUFF.trod &&
    kind !== STUFF.deck &&
    s.look[s.idx[i] * 3 + 2] === 0
      ? stone
      : rest
    ).push(i);
  }
  if (!stone.length) return s;
  const heap = heapOf(s, stone),
    /* 位置碰得上的三角，算同一块石头 */
    sets = new Sets(heap.many),
    blocks = new Map<number, number[]>(),
    owners = ownersOf(s),
    out = new Solid();
  for (const t of stone) {
    const [a, b, c] = [heap.spots[s.idx[t]], heap.spots[s.idx[t + 1]], heap.spots[s.idx[t + 2]]];
    sets.join(a, b);
    sets.join(a, c);
  }
  for (const t of stone) {
    const k = sets.find(heap.spots[s.idx[t]]),
      l = blocks.get(k);
    if (l) l.push(t);
    else blocks.set(k, [t]);
  }
  const spans = [...blocks.values()].map((list) => {
      /* 外框三个方向各多长，从短到长 */
      const span = [0, 1, 2]
        .map((j) => {
          let lo = 1e9,
            hi = -1e9;
          for (const t of list)
            for (let k = 0; k < 3; k++) {
              const v = s.pos[s.idx[t + k] * 3 + j];
              lo = Math.min(lo, v);
              hi = Math.max(hi, v);
            }
          return hi - lo;
        })
        .sort((a, b) => a - b);
      return { list, span, big: span[0] * span[1] * span[2] };
    }),
    usual = spans.map((q) => q.big).sort((a, b) => a - b)[spans.length >> 1];
  let n = 0;
  for (const { list, span, big } of spans) {
    const [thin, wide, long] = span;
    if (
      thin < THIN ||
      wide < THIN * 1.6 ||
      long < TINY ||
      /* 一墙石头背后垫着的那一大整块：只从缝里露出一点，磨出花纹来就分不清哪是石头哪是缝 */
      (blocks.size > 20 && big > usual * CORE)
    ) {
      for (const t of list) rest.push(t);
      continue;
    }
    /* 垫在后面的底墙不磨：弯的那段磨平了会顶到石头前面来。照样占一个编号，别的石头缺口不变 */
    if (s.look[s.idx[list[0]] * 3] > 0.2) {
      for (const t of list) rest.push(t);
      n++;
      continue;
    }
    /* 种子看它是第几块，不看在哪：拖着调房子多宽，石头挪了地方，花纹还是那样 */
    const mine = blocks.size > 1 ? Math.floor(lot(n, 7, 3, seed) * 1e6) : seed;
    out.cut(s.zones[owners[s.idx[list[0]]]]);
    new Rock(heap, list, out, detail, mine, crowd || blocks.size > 20);
    if (++n % 6 === 0) yield;
  }
  keep(s, rest, out, owners);
  return out;
}
/** 这几个三角原样搬过去，用不着的点不搬 */
const keep = (s: Solid, triangles: number[], out: Solid, owners: Int32Array) => {
  const to = new Int32Array(s.pos.length / 3).fill(-1);
  for (const t of triangles) for (let k = 0; k < 3; k++) to[s.idx[t + k]] = 0;
  let n = out.pos.length / 3,
    last = -1;
  for (let i = 0; i < to.length; i++) {
    if (to[i] < 0) continue;
    if (owners[i] !== last) out.cut(s.zones[(last = owners[i])]);
    to[i] = n++;
    const j = i * 3;
    out.pos.push(s.pos[j], s.pos[j + 1], s.pos[j + 2]);
    out.nor.push(s.nor[j], s.nor[j + 1], s.nor[j + 2]);
    out.ink.push(s.ink[j], s.ink[j + 1], s.ink[j + 2]);
    out.skin.push(s.skin[j], s.skin[j + 1], s.skin[j + 2]);
    out.look.push(s.look[j], s.look[j + 1], s.look[j + 2]);
    out.glow.push(-1, -1, -1);
  }
  for (const t of triangles) out.idx.push(to[s.idx[t]], to[s.idx[t + 1]], to[s.idx[t + 2]]);
  /* 同一块里缝着布的（伞座上的伞面），布跟着点走 */
  out.seams.follow(s.seams, to);
  out.hearts.follow(s.hearts, to);
  out.glassy += s.glassy;
};
