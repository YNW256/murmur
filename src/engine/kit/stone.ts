import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Stuff, type V3 } from "./clay";

/** 一刀：法线朝外，里面的点满足 n·p <= d */
export type Cut = { n: T.Vector3; d: number };
type Face = { n: T.Vector3; ring: number[] };
/** 一个凸块：点，和每个面绕一圈的点（从外面看逆时针） */
export type Block = { points: T.Vector3[]; faces: Face[] };

const EPS = 1e-6,
  RISE = new T.Vector3(0, 1, 0);
/**
 * 石头越小，立体感收得越多，1 是收足，两拃高往上的就照旧。大石头的面一块块分明是好看的；
 * 拳头大的还这么画，一圈摆开就是一颗颗方糖，比它围着的东西还抢眼
 */
export const smallness = (height: number) => 1 - smooth(0.12, 0.26, height);
/** 从一个长方块开始，一刀一刀切。切出来永远是凸的，每个面都是平的 */
export const carve = (half: V3, cuts: Cut[]): Block => {
  const [x, y, z] = half,
    points = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) => new T.Vector3(i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : -z),
    ),
    F = (n: V3, ...ring: number[]): Face => ({ n: new T.Vector3(...n), ring });
  let faces = [
    F([1, 0, 0], 1, 3, 7, 5),
    F([-1, 0, 0], 0, 4, 6, 2),
    F([0, 1, 0], 2, 6, 7, 3),
    F([0, -1, 0], 0, 1, 5, 4),
    F([0, 0, 1], 4, 5, 7, 6),
    F([0, 0, -1], 0, 2, 3, 1),
  ];
  for (const { n, d } of cuts) {
    const side = points.map((p) => p.dot(n) - d);
    if (side.every((s) => s <= EPS)) continue;
    const made = new Map<string, number>(),
      crossing = (a: number, b: number) => {
        const key = a < b ? `${a},${b}` : `${b},${a}`,
          old = made.get(key);
        if (old !== undefined) return old;
        const t = side[a] / (side[a] - side[b]);
        points.push(points[a].clone().lerp(points[b], t));
        side.push(0);
        made.set(key, points.length - 1);
        return points.length - 1;
      },
      next: Face[] = [],
      rim: [number, number][] = [];
    for (const f of faces) {
      const ring: number[] = [];
      let out = -1,
        into = -1;
      f.ring.forEach((a, i) => {
        const b = f.ring[(i + 1) % f.ring.length],
          sa = side[a] > EPS,
          sb = side[b] > EPS;
        if (!sa) ring.push(a);
        if (sa !== sb) {
          const c = Math.abs(side[a]) <= EPS ? a : Math.abs(side[b]) <= EPS ? b : crossing(a, b);
          if (c !== a && c !== b) ring.push(c);
          if (sb) out = c;
          else into = c;
        }
      });
      if (ring.length >= 3) next.push({ n: f.n, ring });
      if (out >= 0 && into >= 0 && out !== into) rim.push([into, out]);
    }
    /* 新切出来的面：把每个面留下的那条边首尾接起来 */
    if (rim.length >= 3) {
      const to = new Map(rim.map(([a, b]) => [a, b])),
        ring = [rim[0][0]];
      for (let k = to.get(ring[0]); k !== undefined && k !== ring[0] && ring.length < 99; k = to.get(k))
        ring.push(k);
      if (ring.length >= 3) next.push({ n: n.clone(), ring });
    }
    faces = next;
  }
  /* 朝向统一成从外面看逆时针 */
  for (const f of faces) {
    const area = new T.Vector3();
    f.ring.forEach((a, i) =>
      area.add(new T.Vector3().crossVectors(points[a], points[f.ring[(i + 1) % f.ring.length]])),
    );
    if (area.dot(f.n) < 0) f.ring.reverse();
  }
  return { points, faces };
};
/** 拉长、压扁。面还是平的，朝向重新算 */
export const stretch = (b: Block, s: V3): Block => {
  const points = b.points.map((p) => p.clone().multiply(new T.Vector3(...s)));
  return {
    points,
    faces: b.faces.map((f) => ({
      ring: f.ring,
      n: f.n
        .clone()
        .divide(new T.Vector3(...s))
        .normalize(),
    })),
  };
};

export type BlockLook = {
  stuff: Stuff;
  /** 面上的颜色。给一个面的朝向、中心和随机数，返回颜色 */
  face(n: T.Vector3, at: T.Vector3, luck: number): T.Color;
  /** 棱上那道浅边：多宽（米）、什么颜色。宽 0 就没有。石头不看它：棱归 kit/wear.ts 管 */ bevel: number;
  edge?(n: T.Vector3, at: T.Vector3, luck: number): T.Color;
  /** 有多敞亮，按高低算 */ open?(p: T.Vector3): number;
  seed: number;
  /** 明暗有多圆：0 每个面平平的，0.5 像一颗圆石 */ round?: number;
  /** 朝向往上抬几成，小石头用，见 smallness */ lift?: number;
  /** 朝下的面不要（埋在土里、压在底下的） */ hideBelow?: number;
};
/**
 * 把凸块变成网格。每条棱削掉一窄条，换成一道浅色的小面：
 * 真的有这么一条面，边界才清楚，不会像晕开的白。
 */
export const chisel = (b: Block, look: BlockLook, into = new Solid()): Solid => {
  const o = look.stuff === "stone" ? { ...look, bevel: 0 } : look;
  const { points } = b,
    r = dice(o.seed),
    heart = points.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / Math.max(1, points.length)),
    edges = new Map<string, { w: number; sides: { f: number; a: number; b: number }[] }>(),
    keyOf = (a: number, c: number) => (a < c ? `${a},${c}` : `${c},${a}`);
  b.faces.forEach((f, fi) =>
    f.ring.forEach((a, i) => {
      const c = f.ring[(i + 1) % f.ring.length],
        k = keyOf(a, c),
        e = edges.get(k) ?? { w: o.bevel * (0.35 + r() ** 3 * 1.6), sides: [] };
      e.sides.push({ f: fi, a, b: c });
      edges.set(k, e);
    }),
  );
  /* 每个面往里缩：每条边各退自己的宽度，相邻两条退完的线相交，就是新的角 */
  const inner = b.faces.map((f) => {
    const n = f.ring.length,
      mid = f.ring.reduce((s, a) => s.add(points[a]), new T.Vector3()).multiplyScalar(1 / n);
    let reach = Infinity;
    const lines = f.ring.map((a, i) => {
      const c = f.ring[(i + 1) % n],
        dir = points[c].clone().sub(points[a]).normalize(),
        inward = new T.Vector3().crossVectors(f.n, dir);
      reach = Math.min(reach, mid.clone().sub(points[a]).dot(inward));
      return { p: points[a], dir, inward, w: edges.get(keyOf(a, c))!.w };
    });
    const most = Math.max(...lines.map((l) => l.w)),
      k = Math.min(1, (reach * 0.62) / Math.max(most, 1e-9));
    const ring = f.ring.map((_, i) => {
      const l0 = lines[(i + n - 1) % n],
        l1 = lines[i],
        p0 = l0.p.clone().addScaledVector(l0.inward, l0.w * k),
        p1 = l1.p.clone().addScaledVector(l1.inward, l1.w * k),
        cross = new T.Vector3().crossVectors(l0.dir, l1.dir).dot(f.n);
      if (Math.abs(cross) < 1e-4) return p1;
      const t = new T.Vector3().crossVectors(p1.clone().sub(p0), l1.dir).dot(f.n) / cross;
      p0.addScaledVector(l0.dir, t);
      /* 两条边几乎顺着一条线时，交点会飞出去老远，冒出一根刺：改成从原来的角往里退一点 */
      return p0.distanceTo(l1.p) > most * 3.5 + 1e-6
        ? l1.p.clone().lerp(mid, Math.min(0.4, (most * 1.5) / l1.p.distanceTo(mid)))
        : p0;
    });
    return { ring, mid };
  });
  const open = o.open ?? (() => 1),
    V = (p: T.Vector3): V3 => [p.x, p.y, p.z];
  b.faces.forEach((f, fi) => {
    const { ring, mid } = inner[fi];
    if (o.hideBelow !== undefined && f.n.y < -0.5 && mid.y < o.hideBelow) return;
    const luck = r(),
      colour = o.face(f.n, mid, luck),
      /* 面上的横竖：竖着的那根尽量朝上，笔触才顺着石头往下走 */
      side = Math.abs(f.n.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0),
      u = new T.Vector3().crossVectors(side, f.n).normalize(),
      v = new T.Vector3().crossVectors(f.n, u),
      ids = ring.map((p) =>
        into.put(
          {
            p: V(p),
            /* 留一点圆的感觉：每个角往外撇一点，大面里才有柔和的过渡 */
            n: V(
              f.n
                .clone()
                .lerp(p.clone().sub(heart).normalize(), o.round ?? 0)
                .lerp(RISE, o.lift ?? 0)
                .normalize(),
            ),
            ink: colour,
            skin: [p.dot(u), p.dot(v)],
            open: open(p),
          },
          o.stuff,
          Math.floor(luck * 997) + 1,
        ),
      );
    for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
  });
  if (o.bevel <= 0) return into;
  const cornerOf = (f: number, p: number) => inner[f].ring[b.faces[f].ring.indexOf(p)],
    edgeInk = o.edge ?? o.face;
  for (const e of edges.values()) {
    if (e.sides.length !== 2) continue;
    const [s, t] = e.sides,
      nf = b.faces[s.f].n,
      ng = b.faces[t.f].n,
      n = nf.clone().add(ng).normalize(),
      mid = points[s.a].clone().add(points[s.b]).multiplyScalar(0.5);
    if (o.hideBelow !== undefined && n.y < -0.3 && mid.y < o.hideBelow) continue;
    const colour = edgeInk(n, mid, r()),
      put = (p: T.Vector3, face: T.Vector3) =>
        into.put(
          {
            p: V(p),
            n: V(face.clone().lerp(n, 0.65).normalize()),
            ink: colour,
            skin: [0, 0],
            open: open(p),
            edge: 1,
          },
          o.stuff,
        );
    into.quad(
      put(cornerOf(s.f, s.a), nf),
      put(cornerOf(t.f, s.a), ng),
      put(cornerOf(t.f, s.b), ng),
      put(cornerOf(s.f, s.b), nf),
    );
  }
  /* 几条棱碰头的地方补一小块 */
  points.forEach((p, k) => {
    const around = b.faces.flatMap((f, i) => (f.ring.includes(k) ? [i] : []));
    if (around.length < 3) return;
    const n = around.reduce((s, f) => s.add(b.faces[f].n), new T.Vector3()).normalize();
    if (o.hideBelow !== undefined && n.y < -0.3 && p.y < o.hideBelow) return;
    /* 绕着这个角排好顺序 */
    const x =
        new T.Vector3(1, 0, 0).cross(n).lengthSq() > 0.01 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1),
      u = new T.Vector3().crossVectors(x, n).normalize(),
      v = new T.Vector3().crossVectors(n, u),
      ang = (f: number) => {
        const q = cornerOf(f, k).clone().sub(p);
        return Math.atan2(q.dot(v), q.dot(u));
      };
    around.sort((a, c) => ang(a) - ang(c));
    const colour = edgeInk(n, p, r()),
      ids = around.map((f) =>
        into.put(
          {
            p: V(cornerOf(f, k)),
            n: V(b.faces[f].n.clone().lerp(n, 0.7).normalize()),
            ink: colour,
            skin: [0, 0],
            open: open(p),
            edge: 1,
          },
          o.stuff,
        ),
      );
    for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
  });
  return into;
};

/* ---------- 石头 ---------- */
export type StoneInk = { base: string; light: string; shade: string; edge: string };
export const STONE: StoneInk = { base: "#bfb1a4", light: "#dbc8b5", shade: "#9c9599", edge: "#e6d6c3" };
export type StoneShape = {
  /** 半宽、高、半深，米 */ size: V3;
  /** 切几刀。少就是大块面，多就圆 */ cuts: number;
  /** 每一刀深浅差多少：0 很匀，1 有的面特别大 */ uneven: number;
  seed: number;
  /** 顶上削平多少，0 到 1。石板用 */ flatTop?: number;
  /** 埋进土里几成 */ sunk?: number;
  /** 往一边歪多少 */ lean?: number;
  /** 越往上越收：0 上下一样粗，1 收成尖 */ taper?: number;
};
/** 石头的块：均匀撒开的一圈方向，每个方向削一刀 */
export const stoneBlock = (s: StoneShape): Block => {
  const r = dice(s.seed),
    turn = r() * Math.PI * 2,
    cuts: Cut[] = [];
  for (let i = 0; i < s.cuts; i++) {
    const y = 1 - (2 * (i + 0.5)) / s.cuts,
      a = i * 2.399963 + turn + (r() - 0.5) * 0.9,
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      n = new T.Vector3(Math.cos(a) * q, y + (r() - 0.5) * 0.35, Math.sin(a) * q).normalize();
    /* 竖着的面随高度往里收 */
    if (s.taper) n.y += s.taper * 0.55 * (1 - Math.abs(n.y));
    cuts.push({ n: n.normalize(), d: 0.98 - r() * 0.3 * s.uneven });
  }
  if (s.flatTop)
    cuts.push({ n: new T.Vector3((r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1).normalize(), d: 1 - s.flatTop });
  const sunk = s.sunk ?? 0.3;
  cuts.push({ n: new T.Vector3(0, -1, 0), d: 1 - 2 * sunk });
  const b = stretch(carve([1.05, 1.05, 1.05], cuts), [s.size[0], s.size[1] / (2 - 2 * sunk), s.size[2]]);
  let low = Infinity;
  for (const f of b.faces) for (const k of f.ring) low = Math.min(low, b.points[k].y);
  for (const p of b.points) {
    p.y -= low;
    if (s.lean) p.x += p.y * s.lean;
  }
  if (s.lean)
    for (const f of b.faces) {
      const [a, c, d] = f.ring.map((k) => b.points[k]);
      f.n.crossVectors(c.clone().sub(a), d.clone().sub(a)).normalize();
    }
  return b;
};
/** 石头怎么上色：顶上暖一点亮一点，侧面往下慢慢变冷变暗，每个面再差一点点 */
export const stoneLook = (c: StoneInk, height: number, bevel: number, seed: number): BlockLook => {
  const base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    edge = ink(c.edge),
    small = smallness(height);
  return {
    stuff: "stone",
    round: 0.42,
    lift: 0.3 * small,
    bevel: bevel * (1 - small),
    seed,
    hideBelow: height * 0.2,
    face: (n, at, luck) => {
      const up = smooth(-0.2, 0.95, n.y),
        low = 1 - smooth(0, height * 0.9, at.y);
      return blend(
        blend(base, light, up * 0.85 * (1 - 0.35 * small) + (1 - up) * 0.25 * small),
        shade,
        (low * 0.42 + (1 - up) * 0.18) * (1 - 0.55 * small),
      ).multiplyScalar(1 + (luck - 0.5) * 0.12 * (1 - 0.4 * small));
    },
    edge: (n, at, luck) =>
      blend(
        edge,
        base,
        0.42 + (1 - smooth(0, height * 0.7, at.y)) * 0.4 + luck * 0.25 - Math.max(0, n.y) * 0.15,
      ),
    open: (p) => 0.55 + 0.45 * smooth(0, Math.min(0.16, height * 0.45), p.y),
  };
};
/** 现成的一块石头 */
export const stone = (s: StoneShape, c: StoneInk = STONE, into?: Solid) =>
  chisel(stoneBlock(s), stoneLook(c, s.size[1], 0, s.seed), into);
