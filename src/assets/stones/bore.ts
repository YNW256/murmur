import * as T from "three";
import type { Block, Cut } from "../../engine/kit/stone";

/**
 * 在一块凸的石头上打洞。切石头那套只会切出凸块，拱门、窗洞这种得挖：
 * 外面的每个面减掉洞，洞的每个面留下石头里的那一截，再把同一个面上的碎片拼回整片。
 * 几个洞可以叠着打，合起来就是两头大、中间细。出来的面可以是凹的，hew 认得。
 */
const EPS = 1e-5;
/** 沿一刀分成两半：里面的（n·p <= d）和外面的 */
const part = (pts: T.Vector3[], { n, d }: Cut): [T.Vector3[], T.Vector3[]] => {
  const side = pts.map((p) => p.dot(n) - d),
    out: [T.Vector3[], T.Vector3[]] = [[], []];
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length,
      [a, b] = [side[i], side[j]];
    if (a <= EPS) out[0].push(p);
    if (a >= -EPS) out[1].push(p);
    if ((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) {
      const q = p.clone().lerp(pts[j], a / (a - b));
      out[0].push(q);
      out[1].push(q);
    }
  });
  return [
    side.some((s) => s < -EPS) && out[0].length > 2 ? out[0] : [],
    side.some((s) => s > EPS) && out[1].length > 2 ? out[1] : [],
  ];
};
/** 减掉一个洞，剩下几片 */
const less = (list: T.Vector3[][], hole: Cut[]) =>
  list.flatMap((pts) => {
    const kept: T.Vector3[][] = [];
    for (const c of hole) {
      const [inn, out] = part(pts, c);
      if (out.length) kept.push(out);
      pts = inn;
      if (!pts.length) break;
    }
    return kept;
  });

/** holes 里每个洞是一组刀，刀围住的地方挖空。tiny 是比这还短的棱就并成一点，米 */
export const bore = (b: Block, holes: Cut[][], tiny = 0.016): Block => {
  const hull = b.faces.map((f): Cut => ({ n: f.n, d: f.n.dot(b.points[f.ring[0]]) })),
    planes: { n: T.Vector3; list: T.Vector3[][] }[] = b.faces.map((f) => ({
      n: f.n,
      list: holes.reduce(less, [f.ring.map((k) => b.points[k])]),
    }));
  holes.forEach((hole, i) =>
    hole.forEach((c, k) => {
      /* 这一刀所在的一大张，先裁到石头里、洞边上，再减掉别的洞 */
      const u =
          new T.Vector3(0, 0, 1).cross(c.n).lengthSq() > 0.01
            ? new T.Vector3(0, 0, 1)
            : new T.Vector3(1, 0, 0),
        x = new T.Vector3().crossVectors(u, c.n).normalize(),
        y = new T.Vector3().crossVectors(c.n, x),
        at = (a: number, e: number) =>
          c.n
            .clone()
            .multiplyScalar(c.d)
            .addScaledVector(x, a * 9)
            .addScaledVector(y, e * 9);
      /* 石头在洞的外面，所以朝向反过来 */
      let pts = [at(1, 1), at(1, -1), at(-1, -1), at(-1, 1)];
      for (const q of [...hull, ...hole.filter((_, j) => j !== k)]) if (pts.length) [pts] = part(pts, q);
      if (pts.length)
        planes.push({
          n: c.n.clone().negate(),
          list: holes.reduce((l, h, j) => (j === i ? l : less(l, h)), [pts]),
        });
    }),
  );
  /* 靠在一起的点算一个 */
  const points: T.Vector3[] = [],
    idOf = (p: T.Vector3) => {
      const k = points.findIndex((q) => q.distanceToSquared(p) < 1e-8);
      return k < 0 ? points.push(p) - 1 : k;
    },
    rings = planes.map((q) =>
      q.list.map((pts) => pts.map(idOf).filter((k, i, l) => k !== l[(i + 1) % l.length])),
    );
  /* 别人的角落在我的边上：我这边也添一个点，不然缩进去以后会露一条缝 */
  const seg = new T.Vector3(),
    rel = new T.Vector3(),
    laced = (ring: number[]) =>
      ring.flatMap((a, i) => {
        const c = ring[(i + 1) % ring.length];
        seg.copy(points[c]).sub(points[a]);
        const l = seg.lengthSq(),
          on: [number, number][] = [];
        points.forEach((p, k) => {
          if (k === a || k === c) return;
          const t = rel.copy(p).sub(points[a]).dot(seg) / l;
          if (t > 0 && t < 1 && rel.addScaledVector(seg, -t).lengthSq() < 1e-8) on.push([t, k]);
        });
        return [a, ...on.sort((p, q) => p[0] - q[0]).map((q) => q[1])];
      });
  /* 同一个面上的碎片拼起来：中间那些来回各走一遍的边消掉，剩下的就是外圈 */
  let faces = planes.flatMap(({ n }, i) => {
    const next = new Map<string, [number, number]>();
    for (const ring of rings[i].map(laced))
      ring.forEach((a, k) => {
        const c = ring[(k + 1) % ring.length];
        if (!next.delete(`${c},${a}`)) next.set(`${a},${c}`, [a, c]);
      });
    const loops: number[][] = [],
      left = [...next.values()];
    while (left.length) {
      const [from, to] = left.shift()!,
        loop = [from];
      for (let at = to; at !== from;) {
        loop.push(at);
        const k = left.findIndex(([a]) => a === at);
        if (k < 0) break;
        at = left.splice(k, 1)[0][1];
      }
      if (loop.length > 2) loops.push(loop);
    }
    return loops.map((ring) => ({ n, ring }));
  });
  /* 太短的棱并成一点：浅边在那种地方会打结 */
  const to = points.map((_, i) => i),
    find = (i: number): number => (to[i] === i ? i : find(to[i]));
  for (const { ring } of faces)
    ring.forEach((a, i) => {
      const [p, q] = [find(a), find(ring[(i + 1) % ring.length])];
      if (p === q || points[p].distanceTo(points[q]) > tiny) return;
      points[p].lerp(points[q], 0.5);
      to[q] = p;
    });
  const tidy = (ring: number[]) => ring.map(find).filter((k, i, l) => k !== l[(i + 1) % l.length]);
  faces = faces.map((f) => ({ n: f.n, ring: tidy(f.ring) })).filter((f) => f.ring.length > 2);
  /* 一条直直的边中间多出来的点，两边的面都用不着就去掉 */
  const needed = new Set<number>();
  for (const { ring } of faces)
    ring.forEach((k, i) => {
      const a = points[ring[(i + ring.length - 1) % ring.length]],
        c = points[ring[(i + 1) % ring.length]],
        p = points[k];
      if (p.clone().sub(a).normalize().dot(c.clone().sub(p).normalize()) < 0.99995) needed.add(k);
    });
  faces = faces
    .map((f) => ({ n: f.n, ring: f.ring.filter((k) => needed.has(k)) }))
    .filter((f) => f.ring.length > 2);
  /* 并过点以后面会歪一点点，朝向照现在的点重新量 */
  for (const f of faces) {
    const area = new T.Vector3();
    f.ring.forEach((a, i) =>
      area.add(new T.Vector3().crossVectors(points[a], points[f.ring[(i + 1) % f.ring.length]])),
    );
    if (area.lengthSq() > 1e-12) f.n = area.normalize();
  }
  return { points, faces };
};
