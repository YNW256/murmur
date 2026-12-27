import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import {
  carve,
  smallness,
  stretch,
  STONE,
  type Block,
  type Cut,
  type StoneInk,
} from "../../engine/kit/stone";
import { str, type Knob, type Values } from "../../engine/things/types";

/**
 * 石头和路面共用的一套凿法。和 kit/stone 的区别：
 *   先凿大面，再在大面边上浅浅地削几刀，一个大面里就有几块深浅略不同的碎面；
 *   砖、木板棱上的浅边按两边折得多急来定宽窄，还会断断续续。石头的棱和石面归 kit/wear.ts。
 */

/** 从脚到顶（0 到 1）半径还剩几成。要一路往外凸 */
export type Profile = (t: number) => number;
/** 圆顶：脚下最宽，越往上收得越快。p 越大越方 */
export const dome =
  (p: number, q = 1 / p): Profile =>
  (t) =>
    Math.max(0, 1 - Math.max(0, t) ** p) ** q;

export type HullShape = {
  /** 半宽、高、半深，米 */ size: V3;
  profile: Profile;
  /** 大面凿几刀 */ cuts: number;
  /** 大小面的差别，0 到 1 */ uneven: number;
  /** 边上再浅浅地削几刀 */ chips: number;
  /** 削得多深，1 是平常 */ chip?: number;
  /** 埋进土里多深，米。坡上才不会悬空 */ deep?: number;
  seed: number;
};
const UP = new T.Vector3(0, 1, 0);
/** 一个方向上最远的那一点 */
const reach = (points: T.Vector3[], n: T.Vector3) =>
  points.reduce((m, p) => Math.max(m, p.dot(n)), -Infinity);
/** 真正用着的点：切掉的那些还留在 points 里 */
export const used = (b: Block) => [...new Set(b.faces.flatMap((f) => f.ring))].map((k) => b.points[k]);
/** 歪一点的方向：偏开 tilt 弧度，往 turn 那边偏 */
export const askew = (n: T.Vector3, tilt: number, turn: number) => {
  const u = new T.Vector3().crossVectors(Math.abs(n.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP, n).normalize(),
    v = new T.Vector3().crossVectors(n, u);
  return n
    .clone()
    .multiplyScalar(Math.cos(tilt))
    .addScaledVector(u, Math.sin(tilt) * Math.cos(turn))
    .addScaledVector(v, Math.sin(tilt) * Math.sin(turn));
};
/** 一整块石头：大面贴着轮廓均匀撒开，再浅削几刀 */
export const hull = (s: HullShape): Block => {
  const r = dice(s.seed * 7 + 3),
    [w, h] = [(s.size[0] + s.size[2]) / 2, s.size[1]],
    turn = r() * 6.283,
    cuts: Cut[] = [],
    /* 按表面积分配：每一刀管的面积差不多，高的石头侧面自然多几刀 */
    steps = 60,
    area = [0];
  for (let i = 0; i < steps; i++) {
    const a = s.profile(i / steps),
      b = s.profile((i + 1) / steps);
    area.push(area[i] + ((a + b) / 2 + 0.06) * Math.hypot((a - b) * w, h / steps));
  }
  const level = (k: number) => {
    const want = k * area[steps];
    let i = 0;
    while (i < steps - 1 && area[i + 1] < want) i++;
    return (i + (want - area[i]) / (area[i + 1] - area[i])) / steps;
  };
  for (let i = 0; i < s.cuts; i++) {
    const t = Math.min(0.985, level((i + 0.3 + r() * 0.4) / s.cuts)),
      a = i * 2.399963 + turn + (r() - 0.5) * 0.7,
      e = 0.01,
      slope = (s.profile(t - e) - s.profile(t + e)) / (2 * e),
      n = new T.Vector3(Math.cos(a), slope + (r() - 0.5) * 0.22, Math.sin(a)).normalize(),
      R = s.profile(t);
    cuts.push({ n, d: n.x * Math.cos(a) * R + n.y * t + n.z * Math.sin(a) * R - r() ** 2 * 0.2 * s.uneven });
  }
  cuts.push({ n: askew(UP, 0.06 + r() * 0.14, r() * 6.283), d: 0.93 + r() * 0.05 });
  cuts.push({ n: new T.Vector3(0, -1, 0), d: (s.deep ?? 0.05) / h });
  const rough = carve([1.15, 1.15, 1.15], cuts);
  return stretch(shave(rough, cuts, [1.15, 1.15, 1.15], s.chips, (s.chip ?? 1) * 0.035, s.seed), s.size);
};
/**
 * 碎面。两种刀都只比原来的面偏一点点：
 *   一种从大面中间下刀，把它折成两半，深浅差一点；一种沿着棱削掉一小片。
 */
export const shave = (b: Block, cuts: Cut[], half: V3, count: number, depth: number, seed: number) => {
  if (count < 1 || depth <= 0) return b;
  const r = dice(seed * 13 + 71),
    points = used(b),
    more: Cut[] = [],
    wide = b.faces
      .filter((f) => f.n.y > -0.3)
      .map((f) => {
        const at = f.ring.reduce((s, k) => s.add(b.points[k]), new T.Vector3()).divideScalar(f.ring.length),
          size = f.ring.reduce((s, k) => s + b.points[k].distanceTo(at), 0) / f.ring.length;
        return { n: f.n, at, size };
      })
      .sort((a, c) => c.size - a.size);
  for (let i = 0; i < count * 0.3; i++) {
    const f = wide[i % wide.length],
      turn = r() * 6.283,
      n = askew(f.n, r.of(0.1, 0.22), turn),
      q = f.at.clone().addScaledVector(askew(f.n, Math.PI / 2, turn), f.size * r.of(0.05, 0.6));
    more.push({ n, d: q.dot(n) });
  }
  for (let i = 0; i < count * 0.7; i++) {
    const from = r.pick(cuts);
    if (from.n.y < -0.5) continue;
    const n = askew(from.n, r.of(0.16, 0.5), r() * 6.283);
    if (n.y < -0.1) continue;
    more.push({ n, d: reach(points, n) - depth * r.of(0.35, 1.5) });
  }
  return carve(half, [...cuts, ...more]);
};
/** 整块挪动、歪斜、压扁，朝向跟着改 */
export const moved = (b: Block, m: T.Matrix4): Block => {
  const n = new T.Matrix3().getNormalMatrix(m);
  return {
    points: b.points.map((p) => p.clone().applyMatrix4(m)),
    faces: b.faces.map((f) => ({ ring: f.ring, n: f.n.clone().applyMatrix3(n).normalize() })),
  };
};

export type SlabShape = {
  /** 从上往下看的轮廓，凸的，米 */ outline: [x: number, z: number][];
  /** 露出地面多高 */ height: number;
  /** 侧面往里收多少，0 是直上直下 */ slope?: number;
  /** 顶上有几块浅浅的斜面 */ facets?: number;
  /** 那几块斜面多斜，弧度 */ facet?: number;
  /** 沿口磨圆多少，米 */ worn?: number;
  /** 侧面和角上再削几刀 */ chips?: number;
  deep?: number;
  seed: number;
};
/** 一块扁石：照着轮廓切下去，顶上几块几乎平的碎面，沿口缺一点、圆一点 */
export const slabBlock = (s: SlabShape): Block => {
  const r = dice(s.seed * 11 + 5),
    { outline: o, height: h } = s,
    n = o.length,
    wide = Math.max(...o.map((p) => Math.hypot(...p))),
    half: V3 = [wide * 1.3, h * 1.5, wide * 1.3],
    worn = s.worn ?? 0.008,
    slope = s.slope ?? 0.16,
    area = o.reduce((a, p, i) => a + p[0] * o[(i + 1) % n][1] - o[(i + 1) % n][0] * p[1], 0),
    cuts: Cut[] = [];
  o.forEach((a, i) => {
    const b = o[(i + 1) % n],
      k = Math.sign(area),
      out = new T.Vector3((b[1] - a[1]) * k, 0, (a[0] - b[0]) * k);
    if (out.lengthSq() < 1e-10) return;
    out.normalize();
    out.y = slope * r.of(0.3, 1.5);
    out.normalize();
    cuts.push({ n: out, d: out.x * a[0] + out.z * a[1] + out.y * h * 0.5 });
  });
  const sides = cuts.slice();
  cuts.push({ n: askew(UP, r() * 0.02, r() * 6.283), d: h });
  cuts.push({ n: new T.Vector3(0, -1, 0), d: s.deep ?? 0.03 });
  const points = used(carve(half, cuts)),
    turn = r() * 6.283;
  for (let i = 0; i < (s.facets ?? 3); i++) {
    const tilt = (s.facet ?? 0.09) * r.of(0.4, 1.1),
      q = askew(UP, tilt, turn + i * 2.4 + r());
    cuts.push({ n: q, d: reach(points, q) - Math.sin(tilt) * wide * r.of(0.25, 0.75) });
  }
  if (worn > 0)
    for (const c of sides) {
      const q = c.n.clone().addScaledVector(UP, r.of(0.5, 1.3)).normalize(),
        d = worn * (r() < 0.25 ? r.of(1, 2.4) : r.of(0.15, 0.9));
      cuts.push({ n: q, d: reach(points, q) - d });
    }
  /* 侧面敲掉的角：斜着削一片，从沿口一直削到脚 */
  for (let i = 0; i < (s.chips ?? 0); i++) {
    const from = r.pick(sides),
      q = askew(from.n, r.of(0.25, 0.6), r() < 0.5 ? r.of(-0.5, 0.5) : Math.PI + r.of(-0.5, 0.5));
    q.y = Math.max(q.y, 0.05);
    cuts.push({ n: q.normalize(), d: reach(points, q) - wide * r.of(0.03, 0.1) });
  }
  return carve(half, cuts);
};
/** 削得圆一点的多边形：每个角切掉一截。soft 0 是原样，1 最圆 */
export const soften = (o: [number, number][], soft: number, r: () => number): [number, number][] =>
  soft <= 0
    ? o
    : o.flatMap((p, i): [number, number][] => {
        const a = o[(i + o.length - 1) % o.length],
          b = o[(i + 1) % o.length],
          k = Math.min(0.46, soft * (0.24 + r() * 0.2)),
          j = Math.min(0.46, soft * (0.24 + r() * 0.2));
        return [
          [p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k],
          [p[0] + (b[0] - p[0]) * j, p[1] + (b[1] - p[1]) * j],
        ];
      });

/** 随手画的一圈轮廓：a、b 是两个半径，n 个角，每个角远近差一点 */
export const ring = (n: number, a: number, b: number, rough: number, r: () => number): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const t = ((i + (r() - 0.5) * 0.7) / n) * 6.2832,
      k = 1 - r() * rough;
    return [Math.cos(t) * a * k, Math.sin(t) * b * k];
  });

/* ---------- 变成网格 ---------- */
export type HewLook = {
  stuff: Stuff;
  seed: number;
  /** 面上这一点的颜色。luck 是这个面的运气 */
  face(n: T.Vector3, p: T.Vector3, luck: number): T.Color;
  /** 浅边的颜色 */ edge(n: T.Vector3, p: T.Vector3): T.Color;
  /** 浅边最宽处，米 */ bevel: number;
  /** 断断续续：0 整条都亮，1 时有时无 */ worn: number;
  /** 一条棱分几段。1 就不断 */ parts: number;
  open?(p: T.Vector3): number;
  /** 明暗有多圆：0 每个面平平的 */ round?: number;
  /** 朝向往上抬一点，背光面不会太黑 */ lift?: number;
  /** 这么低的朝下的面不要 */ hideBelow?: number;
  /** 哪些面不要：贴着旁边那块、看不见的。at 是面的中心 */ hide?(n: T.Vector3, at: T.Vector3): boolean;
};
type Side = { f: number; a: number; b: number; pts: T.Vector3[] };
/** 一个面大致有多宽：两倍面积除以周长，三角形的话正好是内切圆的半径 */
const girth = (ring: number[], points: T.Vector3[]) => {
  const area = new T.Vector3();
  let round = 0;
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    area.add(new T.Vector3().crossVectors(points[a], points[c]));
    round += points[a].distanceTo(points[c]);
  });
  return area.length() / round;
};
type Edge = { w: number; sharp: number; ts: number[]; lit: number[]; sides: Side[] };
/** 把凸块变成网格：每个面往里缩一点，棱上换成一道宽窄不一、时断时续的浅色小面 */
export const hew = (b: Block, o: HewLook, into = new Solid()): Solid => {
  const { points, faces } = b,
    r = dice(o.seed * 5 + 1),
    all = used(b),
    heart = all.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / Math.max(1, all.length)),
    edges = new Map<string, Edge>(),
    keyOf = (a: number, c: number) => (a < c ? `${a},${c}` : `${c},${a}`),
    sunken = (s: Side, t: Side) =>
      points[t.b].clone().sub(points[t.a]).cross(faces[s.f].n).dot(faces[t.f].n) > 1e-6;
  faces.forEach((f, fi) =>
    f.ring.forEach((a, i) => {
      const c = f.ring[(i + 1) % f.ring.length],
        k = keyOf(a, c),
        e = edges.get(k) ?? { w: 0, sharp: 0, ts: [], lit: [], sides: [] };
      e.sides.push({ f: fi, a, b: c, pts: [] });
      edges.set(k, e);
    }),
  );
  for (const e of edges.values()) {
    if (e.sides.length !== 2) continue;
    const [s, t] = e.sides,
      long = points[s.a].distanceTo(points[s.b]);
    /* 折得急的棱才亮，几乎平着接的两块面只差一点颜色，中间没有线。往里折的是沟，磨不着，也不亮 */
    e.sharp = sunken(s, t) ? 0 : smooth(0.14, 0.62, faces[s.f].n.angleTo(faces[t.f].n));
    e.w = o.bevel * (0.2 + e.sharp * (0.3 + r() ** 2.5 * 1.2));
    const parts = o.bevel > 0 && long > o.bevel * 7 && e.sharp > 0.15 ? o.parts : 1;
    for (let i = 1; i < parts; i++) e.ts.push((i + (r() - 0.5) * 0.55) / parts);
    for (let i = 0; i <= parts; i++) e.lit.push(1 - o.worn * r() ** 0.7);
  }
  /* 每个面往里缩：相邻两条边退完的线相交，就是新的角；一条边中间再加几个宽窄不同的点 */
  const rings = faces.map((f, fi) => {
    const n = f.ring.length,
      mid = f.ring.reduce((s, a) => s.add(points[a]), new T.Vector3()).multiplyScalar(1 / n);
    let room = Infinity;
    const lines = f.ring.map((a, i) => {
        const c = f.ring[(i + 1) % n],
          dir = points[c].clone().sub(points[a]).normalize(),
          inward = new T.Vector3().crossVectors(f.n, dir),
          e = edges.get(keyOf(a, c))!;
        room = Math.min(room, mid.clone().sub(points[a]).dot(inward));
        return { p: points[a], dir, inward, e, w: e.w };
      }),
      most = Math.max(...lines.map((l) => l.w)),
      /* 凹的面（拱门边上那种）中心可能在外头，改用面积除以周长估它有多宽 */
      bent = lines.some(
        (l, i) =>
          l.dir
            .clone()
            .cross(lines[(i + 1) % n].dir)
            .dot(f.n) < -0.02,
      ),
      k = Math.min(1, ((bent ? girth(f.ring, points) : Math.max(0, room)) * 0.55) / Math.max(most, 1e-9)),
      corners = f.ring.map((_, i) => {
        if (o.bevel <= 0) return lines[i].p;
        const l0 = lines[(i + n - 1) % n],
          l1 = lines[i],
          p0 = l0.p.clone().addScaledVector(l0.inward, l0.w * k),
          p1 = l1.p.clone().addScaledVector(l1.inward, l1.w * k),
          cross = new T.Vector3().crossVectors(l0.dir, l1.dir).dot(f.n),
          /* 按角平分线估一个该在的地方。两条边差不多平、宽窄又不同时，交点会顺着边滑出去老远，就用估的 */
          half = l0.inward.clone().add(l1.inward),
          open = Math.max(0.2, half.normalize().dot(l0.inward)),
          deep = (Math.max(l0.w, l1.w) * k) / open,
          guess = l1.p.clone().addScaledVector(half, ((l0.w + l1.w) / 2) * (k / open)),
          into = mid.clone().sub(l1.p);
        if (cross > 1e-3) {
          const q = p0.addScaledVector(
            l0.dir,
            new T.Vector3().crossVectors(p1.clone().sub(p0), l1.dir).dot(f.n) / cross,
          );
          if (q.distanceTo(guess) < deep * 1.2 && q.distanceTo(l1.p) < into.length() * 0.7) return q;
        }
        if (guess.distanceTo(l1.p) < into.length() * 0.7) return guess;
        return l1.p.clone().lerp(mid, 0.12);
      });
    const ring: T.Vector3[] = [];
    lines.forEach((l, i) => {
      const a = corners[i],
        c = corners[(i + 1) % n],
        side = l.e.sides.find((s) => s.f === fi)!,
        ahead = l.e.sides[0] === side,
        ts = ahead ? l.e.ts : l.e.ts.map((t) => 1 - t).reverse(),
        between = ts.map((t) =>
          a
            .clone()
            .lerp(c, t)
            .addScaledVector(l.inward, l.w * k * (r() * 1.35 - 0.75)),
        );
      side.pts = [a, ...between, c];
      ring.push(a, ...between);
    });
    return { ring, corners, mid, bent };
  });
  const open = o.open ?? (() => 1),
    lucks = faces.map(() => r()),
    V = (p: T.Vector3): V3 => [p.x, p.y, p.z],
    hidden = (n: T.Vector3, p: T.Vector3) => o.hideBelow !== undefined && n.y < -0.5 && p.y < o.hideBelow,
    lit = (n: T.Vector3) => (o.lift ? n.addScaledVector(UP, o.lift).normalize() : n);
  const gone = faces.map((f, i) => hidden(f.n, rings[i].mid) || !!o.hide?.(f.n, rings[i].mid));
  faces.forEach((f, fi) => {
    const { ring } = rings[fi],
      luck = lucks[fi];
    if (gone[fi]) return;
    /* 面上的横竖：竖着的那根尽量朝上，笔触才顺着石头往下走 */
    const side = Math.abs(f.n.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP,
      u = new T.Vector3().crossVectors(side, f.n).normalize(),
      v = new T.Vector3().crossVectors(f.n, u),
      put = (p: T.Vector3) =>
        into.put(
          {
            p: V(p),
            n: V(
              lit(
                f.n
                  .clone()
                  .lerp(p.clone().sub(heart).normalize(), o.round ?? 0)
                  .normalize(),
              ),
            ),
            ink: o.face(f.n, p, luck),
            skin: [p.dot(u), p.dot(v)],
            open: open(p),
          },
          o.stuff,
          Math.floor(luck * 997) + 1,
        ),
      ids = ring.map(put);
    if (rings[fi].bent)
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(
        ring.map((p) => new T.Vector2(p.dot(u), p.dot(v))),
        [],
      ))
        into.tri(ids[a], ids[b], ids[c]);
    else if (ring.length <= 4) for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
    else {
      const c = put(
        rings[fi].corners.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / f.ring.length),
      );
      ids.forEach((a, i) => into.tri(c, a, ids[(i + 1) % ids.length]));
    }
  });
  if (o.bevel <= 0) return into;
  const strip = (p: T.Vector3, face: number, n: T.Vector3, k: number) => {
    const own = o.face(faces[face].n, p, lucks[face]);
    return into.put(
      {
        p: V(p),
        n: V(lit(faces[face].n.clone().lerp(n, 0.6).normalize())),
        ink: own.lerp(o.edge(n, p), k),
        skin: [0, 0],
        open: open(p),
        edge: k,
      },
      o.stuff,
    );
  };
  const glow = new Map<number, number>();
  for (const e of edges.values()) {
    if (e.sides.length !== 2) continue;
    const [s, t] = e.sides,
      n = faces[s.f].n.clone().add(faces[t.f].n).normalize();
    for (const [p, k] of [
      [s.a, e.lit[0] * e.sharp],
      [s.b, e.lit[e.lit.length - 1] * e.sharp],
    ])
      glow.set(p, Math.max(glow.get(p) ?? 0, k));
    if (hidden(n, points[s.a]) && hidden(n, points[s.b])) continue;
    if (o.hide && gone[s.f] && gone[t.f]) continue;
    const far = t.pts.slice().reverse();
    let last: [number, number] | undefined;
    s.pts.forEach((p, i) => {
      const k = e.lit[i] * e.sharp,
        row: [number, number] = [strip(p, s.f, n, k), strip(far[i], t.f, n, k)];
      if (last) into.quad(last[0], last[1], row[1], row[0]);
      last = row;
    });
  }
  /* 几条棱碰头的地方补一小块 */
  const around = new Map<number, number[]>();
  faces.forEach((f, i) => f.ring.forEach((k) => around.set(k, [...(around.get(k) ?? []), i])));
  for (const [k, list] of around) {
    if (list.length < 3) continue;
    const p = points[k],
      n = list.reduce((s, f) => s.add(faces[f].n), new T.Vector3()).normalize();
    if (hidden(n, p) || (o.hide && list.every((f) => gone[f]))) continue;
    const x = Math.abs(n.x) < 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1),
      u = new T.Vector3().crossVectors(x, n).normalize(),
      v = new T.Vector3().crossVectors(n, u),
      at = (f: number) => rings[f].corners[faces[f].ring.indexOf(k)],
      ang = (f: number) => {
        const q = at(f).clone().sub(p);
        return Math.atan2(q.dot(v), q.dot(u));
      };
    list.sort((a, c) => ang(a) - ang(c));
    const ids = list.map((f) => strip(at(f), f, n, (glow.get(k) ?? 0) * 0.8));
    for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
  }
  return into;
};

/* ---------- 石头的颜色 ---------- */
export const ROCK = STONE;
/** 几种石头：青灰、赭黄、偏白、赭红。都压得灰灰的，和平常的暖灰挨在一起不打架 */
export const CASTS = {
  warm: [ROCK.base, ROCK.light, ROCK.shade],
  blue: ["#a9afb2", "#cbd0cd", "#868c9a"],
  ochre: ["#c8ae89", "#e5cca2", "#a08a84"],
  pale: ["#cac2b6", "#e7dece", "#a29fa8"],
  rose: ["#c5a897", "#e2c5ae", "#998790"],
  dark: ["#96949a", "#b5b1ae", "#75737f"],
} satisfies Record<string, [string, string, string]>;
export type Cast = keyof typeof CASTS;
/** 平常的占一小半 */
const USUAL: Cast[] = ["warm", "warm", "warm", "blue", "ochre", "pale", "rose"];
/** 每样石头都有的三个颜色。casts 是种子会抽到哪几种石头，重复写就是多抽几回 */
export const rockInks = (c: StoneInk = ROCK, casts: Cast[] = USUAL): Knob[] =>
  (
    [
      ["base", "石头", c.base],
      ["light", "朝上的面", c.light],
      ["shade", "暗的一面", c.shade],
    ] as const
  ).map(([key, name, at], i) => ({
    t: "col",
    key,
    name,
    at,
    roam: casts.map((q) => (q === "warm" ? at : CASTS[q][i])),
    tie: "stone",
  }));
export const rockInkOf = (v: Values): StoneInk => ({
  base: str(v, "base"),
  light: str(v, "light"),
  shade: str(v, "shade"),
  edge: STONE.edge,
});
/** 石头怎么上色：顶上暖、亮，往下慢慢变冷；每个面有的偏暖有的偏冷，差一点点 */
export const rockLook = (
  c: StoneInk,
  o: {
    height: number;
    seed: number;
    round?: number;
    /** 相邻的面颜色差多少，1 是平常 */ odd?: number;
  },
): HewLook => {
  const base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    { height: h } = o,
    small = smallness(h);
  return {
    stuff: "stone",
    seed: o.seed,
    /* 棱上的磨损和浅线，造好以后一起做，见 engine/kit/wear.ts */ bevel: 0,
    worn: 0,
    parts: 1,
    round: o.round ?? 0.3,
    lift: 0.22 + 0.3 * small,
    hideBelow: h * 0.3,
    face: (n, p, luck) => {
      const up = smooth(-0.1, 0.95, n.y),
        low = 1 - smooth(0, h * 0.95, p.y),
        odd = (luck - 0.5) * (o.odd ?? 1) * (1 - 0.4 * small);
      return blend(
        blend(base, light, up * 0.72 * (1 - 0.3 * small) + (1 - up) * 0.25 * small + odd * 0.5),
        shade,
        (low * 0.36 + (1 - up) * 0.2) * (1 - 0.55 * small) - odd * 0.5,
      ).multiplyScalar(1 + (((luck * 7.13) % 1) - 0.5) * 0.09 * (o.odd ?? 1));
    },
    edge: () => light,
    open: (p) => 0.55 + 0.45 * smooth(-0.01, Math.min(0.14, h * 0.4), p.y),
  };
};
/** 小圆石的几种颜色，乘在石头本来的颜色上：青灰、暖灰、米白、赭 */
export const PEBBLE_TINTS: [number, number, number][] = [
  [0.82, 0.88, 0.96],
  [0.93, 0.95, 0.98],
  [1, 1, 1],
  [1.08, 1.05, 1],
  [1.12, 1.07, 0.98],
  [1.06, 0.98, 0.9],
];
