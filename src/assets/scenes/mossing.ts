import * as T from "three";
import { dice, type Solid } from "../../engine/kit/clay";
import type { Block } from "../../engine/kit/stone";
import type { Detail } from "../../engine/things/types";
import { moss } from "../props/parts";

/* 石头小景脚下的苔。料子和苔石上的是同一种（stones/moss.ts），这里管它怎么爬：
   贴着地一大片，往上散成几小片，再散成几点；碰到石头的棱就拐过去，不在棱上断开 */

/** 表面上一点：u 横着走几米，v 往上几米 */
export type Skin = (u: number, v: number) => { p: T.Vector3; n: T.Vector3 };

/** 沿着一块方石头的四面走：从正面当中起步，走到头就拐到侧面。返回那里的位置和朝向，棱上的朝向磨圆 */
const walk = (hx: number, hz: number, u: number) => {
  const way = Math.sign(u) || 1,
    a = Math.abs(u),
    over = a - hx,
    round = 0.02,
    p = over <= 0 ? new T.Vector3(u, 0, hz) : new T.Vector3(way * hx, 0, Math.max(-hz, hz - over)),
    k = Math.min(1, Math.max(0, (over + round) / (round * 2)));
  return { p, n: new T.Vector3(way * Math.sin(k * 1.5708), 0, Math.cos(k * 1.5708)) };
};
/** 方方正正的石座，中心在原点 */
export const onBox =
  (hx: number, hz: number): Skin =>
  (u, v) => {
    const q = walk(hx, hz, u);
    return { p: q.p.setY(v), n: q.n };
  };
/** 凿出来的一整块，棱和面都不规整：从中轴往外看，走到石头表面为止。mid 是石头中心多高 */
export const onRock =
  (b: Block, hx: number, hz: number, mid: number): Skin =>
  (u, v) => {
    const q = walk(hx, hz, u),
      dir = q.p.clone().normalize(),
      from = new T.Vector3(0, v - mid, 0);
    let far = Infinity;
    for (const f of b.faces) {
      const k = f.n.dot(dir);
      if (k > 1e-4) far = Math.min(far, f.n.dot(b.points[f.ring[0]].clone().sub(from)) / k);
    }
    return { p: from.addScaledVector(dir, far).setY(v), n: q.n };
  };
/**
 * 一圈圈角连起来的屋顶：v 顺着坡往上走，从第一圈起算；u 横着走。
 * 坡和檐口都是它的一部分，苔爬到檐边就顺着垂下去，不会悬在外面
 */
export const onRoof = (rows: T.Vector3[][], facing: number, start: number): Skin => {
  const n = rows[0].length,
    whole = Math.PI * 2,
    ring = (k: number, a: number) => {
      const l = rows[k];
      for (let q = 0; q < n; q++) {
        const from = Math.atan2(l[q].x, l[q].z),
          to = Math.atan2(l[(q + 1) % n].x, l[(q + 1) % n].z),
          /* 圈可能顺着转，也可能倒着转 */
          wide = ((to - from + whole * 1.5) % whole) - Math.PI,
          d = ((a - from + whole * 2.5) % whole) - Math.PI;
        if (wide > 0 ? d >= 0 && d <= wide : d <= 0 && d >= wide)
          return l[q].clone().lerp(l[(q + 1) % n], wide ? d / wide : 0);
      }
      return l[0].clone();
    },
    at = (a: number, v: number) => {
      const pts = rows.map((_, k) => ring(k, a));
      let left = Math.max(0, v),
        k = 0;
      while (k < pts.length - 2 && left > pts[k].distanceTo(pts[k + 1])) left -= pts[k].distanceTo(pts[++k]);
      return pts[k].clone().lerp(pts[k + 1], Math.min(1, left / pts[k].distanceTo(pts[k + 1])));
    };
  return (u, v) => {
    const s = start + v,
      /* 这个高度上，正对着的那条边离中轴多远 */
      mid = at(facing, s),
      wide = Math.max(0.03, Math.hypot(mid.x, mid.z)),
      a = facing + Math.atan2(u, wide),
      e = 0.016,
      p = at(a, s),
      N = at(a, s + e)
        .sub(at(a, s - e))
        .cross(at(a + e / wide, s).sub(at(a - e / wide, s)))
        .normalize();
    if (N.dot(new T.Vector3(p.x, 0.2, p.z)) < 0) N.negate();
    return { p, n: N };
  };
};

/** 一片爬上来的苔 */
export const climb = (
  into: Solid,
  o: {
    on: Skin;
    /** 从哪儿往上长：横着在哪、多高 */ at?: [number, number];
    /** 贴地那一大片的半宽、爬多高，米 */ wide: number;
    high: number;
    seed: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed * 7 + 3),
    [u0, v0] = o.at ?? [0, 0],
    far = o.detail === 2,
    patch = (u: number, v: number, w: number, h: number, n: number) =>
      moss(
        {
          on: (a, b) => o.on(u0 + u + a, Math.max(-0.03, v0 + v + b)),
          size: [w, h],
          thick: Math.min(0.012, Math.max(0.006, h * 0.3)) * (far ? 1.5 : 1),
          seed: o.seed * 13 + n,
          light: "#c3da80",
          deep: "#93b964",
          around: Math.max(6, Math.round((w + h) * [135, 95, 55][o.detail])),
          tooth: 0.018,
          soft: 1,
        },
        into,
      ),
    way = r() < 0.5 ? 1 : -1;
  patch(0, o.high * 0.1, o.wide, o.high * 0.72, 1);
  if (far) return;
  /* 上面一左一右两小片，挨着大的 */
  patch(way * o.wide * r.of(0.3, 0.6), o.high * r.of(0.86, 1), o.wide * 0.34, o.high * 0.26, 2);
  patch(-way * o.wide * r.of(0.95, 1.15), o.high * r.of(0.3, 0.5), o.wide * 0.26, o.high * 0.24, 3);
  /* 再往上就散成点：越高越小、越稀 */
  const dots = o.detail ? 3 : 5;
  for (let k = 0; k < dots; k++) {
    const t = (k + r.of(0.2, 0.8)) / dots,
      size = (0.021 - 0.0115 * t) * r.of(0.8, 1.2) * Math.min(1.3, o.high / 0.08);
    patch(
      way * o.wide * (0.45 + r.of(-0.75, 0.75) * (1 - t * 0.35)),
      o.high * (1.12 + 1.1 * t),
      size * r.of(1, 1.35),
      size,
      10 + k,
    );
  }
};
