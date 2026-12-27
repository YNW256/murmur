import * as T from "three";
import { dice, ink, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { LeafInk } from "../../engine/kit/leaves";
import { SHAPES, whorl } from "./blade";

/** 叶子怎么排。这里只管每一片在哪、朝哪、受多少光，长什么样在 blade.ts */
const UP = new T.Vector3(0, 1, 0);

/** 整团叶子在 p 这一点朝外的方向，稍微往上掰：整棵按它受光 */
export const puffAt = (p: T.Vector3, mid: T.Vector3, squash = 1, lift = 0.25) => {
  const v = p.clone().sub(mid);
  v.y /= squash;
  v.normalize().y += lift;
  return v.normalize();
};

/** 水平朝外的方向。离中心很近的地方四面都是外面，不给 */
export const outward = (p: T.Vector3) =>
  Math.hypot(p.x, p.z) < 0.07 ? undefined : new T.Vector3(p.x, 0, p.z).normalize();

/** 软的细茎：和叶子一起晃。每个点挂在自己身上，根部不动，越高晃得越大，叶子接上去不会错开 */
export const stalk = (
  into: Leafy,
  o: {
    path: T.Vector3[];
    radius(t: number): number;
    low: string;
    high: string;
    rows?: number;
    around?: number;
    sway?: number;
    luck?: number;
    /** 整根跟着这一点晃。花托这种短的用它，才和叶子一个动法 */ hub?: T.Vector3;
    /** 粗细就照 radius，不另外收放。花穗的芯用 */ even?: boolean;
  },
) => {
  const curve = new Curve(o.path),
    rows = o.rows ?? 5,
    around = o.around ?? 4,
    f = curve.computeFrenetFrames(rows, false),
    high = ink(o.high),
    /* 茎脚只比梢头深一点：草里露出来一截墨绿的杆子最扎眼 */
    low = ink(o.low).lerp(high, 0.25),
    c = new T.Color();
  let last: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      p = curve.getPointAt(t),
      hub: V3 = o.hub ? [o.hub.x, o.hub.y, o.hub.z] : [p.x, p.y, p.z],
      ring: number[] = [];
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2,
        n = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)),
        /* 脚下粗、往上收，花托底下又胖一点：上下一样粗的是吸管 */
        q = p.clone().addScaledVector(n, o.radius(t) * (o.even ? 1 : 1.3 - 0.62 * t + 0.4 * t ** 6));
      /* 草茎受光和草叶一样，几乎整根一个亮度：照圆柱算就成了塑料吸管 */
      n.multiplyScalar(0.35).y += 1;
      n.normalize();
      c.copy(low).lerp(high, smooth(0, 1, t));
      ring.push(
        into.put({ p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c }, hub, o.sway ?? 1, 0, o.luck ?? 0),
      );
    }
    if (i)
      for (let j = 0; j < around; j++) {
        const k = (j + 1) % around;
        into.tri(last[j], last[k], ring[j]);
        into.tri(last[k], ring[k], ring[j]);
      }
    last = ring;
  }
  return curve;
};

/** 灌木由几团拼成：每团是半个椭球，at 是它的中心，radius 横着多大，high 从中心到顶多高 */
export type Lobe = { at: T.Vector3; radius: number; high: number };
/** p 在这一团里多深：1 正好在表面，小于 1 埋在里面 */
export const depthIn = (p: T.Vector3, l: Lobe) =>
  Math.hypot((p.x - l.at.x) / l.radius, (p.y - l.at.y) / l.high, (p.z - l.at.z) / l.radius);
/** 错开的几团：正中一团最高，旁边几团高高低低、大大小小。lumpy 是错开多少，0 就是一个圆球 */
export const lumps = (o: {
  radius: number;
  high: number;
  count: number;
  lumpy: number;
  seed: number;
}): Lobe[] => {
  const r = dice(o.seed),
    { radius: R, high: H, lumpy: k } = o,
    turn = r() * 6.28,
    far = R * 0.16 * k,
    main: Lobe = {
      at: new T.Vector3(Math.cos(turn) * far, H * 0.3, Math.sin(turn) * far),
      radius: R * (1 - 0.3 * k),
      high: H * 0.7,
    },
    n = o.count - 1;
  return [
    main,
    ...Array.from({ length: k > 0 ? n : 0 }, (_, i): Lobe => {
      const a = turn + Math.PI + ((i + (r() - 0.5) * 0.45) / n) * 6.283,
        radius = R * r.of(0.46, 0.66) * (1.12 - 0.12 * k),
        d = (R - radius) * r.of(0.92, 1.16) * (0.5 + 0.5 * k),
        top = H * r.of(0.5, 0.86),
        y = Math.max(H * 0.14, top - radius * 1.05);
      return { at: new T.Vector3(Math.cos(a) * d, y, Math.sin(a) * d), radius, high: top - y };
    }),
  ];
};

/** 垫在叶子底下的一团暗色。远处只要二十个面 */
export const pith = (into: Leafy, l: Lobe, k: number, colour: string, far: boolean, sway = 0.4) => {
  const g = new T.IcosahedronGeometry(1, far ? 0 : 1),
    p = g.attributes.position,
    top = ink(colour),
    low = top.clone().lerp(ink("#2c4f3c"), 0.45),
    hub: V3 = [l.at.x, l.at.y, l.at.z];
  for (let i = 0; i < p.count; i += 3) {
    const ids = [0, 1, 2].map((j) => {
      const n = new T.Vector3().fromBufferAttribute(p as T.BufferAttribute, i + j).normalize();
      return into.put(
        {
          p: [l.at.x + n.x * l.radius * k, l.at.y + n.y * l.high * k, l.at.z + n.z * l.radius * k],
          n: [n.x, n.y, n.z],
          ink: top.clone().lerp(low, smooth(0.3, -0.7, n.y)),
        },
        hub,
        sway,
        0,
        0,
      );
    });
    into.tri(ids[0], ids[1], ids[2]);
  }
  g.dispose();
};

/** 脚边贴着地的小叶：外面一圈亮的把灌木和地面接起来，露出来的土才不秃；往里几丛暗的，从叶缝看进去不是一片亮土 */
export const footlings = (
  into: Leafy,
  o: {
    radius: number;
    count: number;
    size: number;
    ink: LeafInk;
    under: LeafInk;
    seed: number;
    rows: number;
  },
) => {
  const r = dice(o.seed);
  for (let k = 0; k < o.count; k++) {
    /* 三三两两地长，不排成一圈 */
    const under = k % 3 === 0,
      a = ((k + (r() - 0.5) * 1.1) / o.count) * 6.283,
      d = o.radius * (under ? r.of(0.45, 0.74) : r.of(0.78, 1.16));
    whorl(
      into,
      {
        at: new T.Vector3(Math.cos(a) * d, 0.012, Math.sin(a) * d),
        dir: new T.Vector3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(),
        lit: under ? r.of(0.05, 0.25) : r.of(0.62, 0.9),
        size: o.size * (under ? r.of(1.2, 1.7) : r.of(0.7, 1.25)) * (o.rows ? 1 : 1.4),
        seed: Math.floor(r() * 1e6),
      },
      {
        shape: {
          outline: SHAPES.paddle,
          length: 1,
          half: 0.3,
          rise: -0.12,
          curl: 0.12,
          cup: 0.2,
          rows: o.rows,
        },
        leaves: r() < 0.4 ? 3 : 5,
        open: r.of(0.36, 0.62),
        ink: under ? o.under : o.ink,
        puff: UP,
        soft: true,
        sway: 0.6,
      },
    );
  }
};
