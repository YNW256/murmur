import * as T from "three";
import { blend, dice, ink, lump, type V3 } from "../../engine/kit/clay";
import { leaf, OUTLINES } from "../../engine/kit/leaves";
import type { Ring } from "../../engine/kit/rubble";
import type { Knob, Piece, Put, World } from "../../engine/things/types";
import { HERB, MOSS } from "../stones/herbs";

/** 石头缝里、墙头上冒出来的：一小垫一小垫的苔，几撮从缝里探出来的小草 */
export const SPROUTS: Knob = {
  t: "num",
  key: "moss",
  name: "苔和小草",
  min: 0,
  max: 1,
  step: 0.05,
  at: 0.35,
  d: 2,
  zone: "surface",
};
const PADS = 3,
  TUFTS = 2;
export const sproutPieces = (): Piece[] => [
  /* 苔垫：大大小小三四个圆墩子挤在一起，半径一共是 1。y 朝外 */
  ...Array.from({ length: PADS }, (_, i): Piece => ({
    key: `cushion|${i}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 53 + 7),
        n = [9, 7, 5][detail],
        many = [4 + (i % 2), 3, 2][detail],
        turn = r() * 6.28,
        [deep, main, light] = [ink(MOSS.deep), ink(MOSS.main), ink(MOSS.light)];
      for (let k = 0; k < many; k++) {
        const a = turn + k * 2.4,
          far = k ? 0.36 + 0.24 * r() : 0,
          R = (k ? r.of(0.34, 0.5) : 0.62) * (detail === 2 ? 1.25 : 1),
          [x, z] = [Math.cos(a) * far * 1.25, Math.sin(a) * far],
          tall = R * r.of(0.62, 0.85),
          tone = r.of(0.94, 1.05),
          ring = (k: number, y: number, c: T.Color, up: number) =>
            Array.from({ length: n }, (_, j) => {
              const b = (j / n) * Math.PI * 2 + a,
                d = R * k * (1 + 0.09 * Math.sin(b * 3 + a * 5)),
                p: V3 = [x + Math.cos(b) * d, y, z + Math.sin(b) * d],
                m = new T.Vector3(Math.cos(b) * (1 - up), up, Math.sin(b) * (1 - up)).normalize();
              return l.solid.put(
                { p, n: [m.x, m.y, m.z], ink: c.clone().multiplyScalar(tone), skin: [p[0], p[2]] },
                "moss",
                i + k + 1,
              );
            }),
          rows = [ring(1, -0.15, deep, 0.4), ring(0.86, tall * 0.62, main, 0.66)],
          top = l.solid.put(
            { p: [x, tall, z], n: [0, 1, 0], ink: light.clone().multiplyScalar(tone), skin: [x, z] },
            "moss",
            i + k + 1,
          );
        for (let j = 0; j < n; j++) {
          const q = (j + 1) % n;
          l.solid.quad(rows[0][j], rows[1][j], rows[1][q], rows[0][q]);
          l.solid.tri(rows[1][j], top, rows[1][q]);
        }
      }
      return l;
    },
  })),
  /* 小草：三五片短叶子从一点往外探。z 朝外，y 朝上 */
  ...Array.from({ length: TUFTS }, (_, i): Piece => ({
    key: `sprig|${i}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 71 + 3),
        n = 4 + i,
        [deep, main, light] = [ink(HERB.deep), ink(HERB.main), ink(HERB.light)];
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1) - 0.5,
          a = t * 2.3 + r.of(-0.15, 0.15),
          x = new T.Vector3(Math.sin(a), Math.cos(a) * r.of(0.45, 0.85), r.of(0.55, 0.85)).normalize(),
          z = new T.Vector3().crossVectors(x, new T.Vector3(0, 0.75, 0.65)).normalize(),
          y = new T.Vector3().crossVectors(z, x),
          long = 0.052 * r.of(0.75, 1.2) * (1.15 - Math.abs(t) * 0.6),
          body = blend(main, light, r());
        leaf(
          l.leafy,
          {
            outline: OUTLINES.spoon,
            length: long,
            half: long * 0.3,
            rise: -0.32,
            curl: 0.1,
            sweep: r.of(-0.08, 0.08),
            rows: [5, 3, 2][detail],
            cup: 0.16,
          },
          { root: blend(body, deep, 0.55), tip: blend(body, light, 0.35) },
          new T.Matrix4().makeBasis(x, y, z),
          {
            hub: new T.Vector3(0, 0.02, 0),
            puff: new T.Vector3(0, 0.9, 0.45).normalize(),
            own: 0.45,
            sway: 0.35,
            luck: r(),
          },
        );
      }
      return l;
    },
  })),
];

/** 墙上的一块石头，摆在哪、什么样 */
type Host = { ring: Ring; m: T.Matrix4; cap: boolean; luck: number };
/**
 * 长在哪由每块石头自己的种子定，所以墙接着往前砌，前面的不变。
 * half 是半个墙厚；石头的矩阵是相对它自己脚下的地面，换到新的地方要重新量
 */
export const sprout = (
  hosts: Host[],
  world: World,
  o: { many: number; half: number; first: number; seed: number },
): Put[] => {
  const out: Put[] = [];
  if (o.many <= 0) return out;
  const add = (piece: number, h: Host, at: V3, axes: T.Matrix4, tint: number) => {
    const base = world.height(h.m.elements[12], h.m.elements[14]),
      p = new T.Vector3(...at).applyMatrix4(h.m),
      m = axes.clone();
    m.setPosition(p.x, p.y + base - world.height(p.x, p.z), p.z);
    out.push({ piece: o.first + piece, m, tint });
  };
  for (const h of hosts) {
    const r = dice(h.luck * 3 + o.seed * 101 + 77),
      e = h.m.elements,
      size = Math.hypot(e[8], e[9], e[10]),
      /* 顺着墙、朝上、朝外 */
      along = new T.Vector3(e[0], 0, e[2]).normalize(),
      out3 = new T.Vector3(e[8], 0, e[10]).normalize(),
      ups = h.ring.flatMap((a, i) => {
        const b = h.ring[(i + 1) % h.ring.length],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return (a[0] - b[0]) / long > 0.75 && long > 0.03 ? [{ a, b, long }] : [];
      });
    if (!ups.length) continue;
    const edge = ups[Math.floor(r() * ups.length)],
      /* 多半挨着一头，也就是竖缝碰上来的地方 */
      t = r() < 0.6 ? r.of(0.02, 0.2) * (r() < 0.5 ? 1 : -1) : r.of(0.25, 0.75),
      k = t < 0 ? 1 + t : t,
      u = edge.a[0] + (edge.b[0] - edge.a[0]) * k,
      v = edge.a[1] + (edge.b[1] - edge.a[1]) * k,
      q = r() < 0.5 ? 1 : -1,
      grows = r(),
      kind = r(),
      big = r();
    if (h.cap) {
      /* 墙头：平平地铺在顶上，骑着缝 */
      if (grows > o.many * 0.62) continue;
      const wide = (0.028 + 0.034 * big) * size * (0.8 + o.many * 0.5),
        turn = new T.Matrix4().makeRotationY(r() * 6.28),
        slope = Math.atan2(edge.a[1] - edge.b[1], edge.a[0] - edge.b[0]),
        lean = new T.Matrix4()
          .makeBasis(along, new T.Vector3(0, 1, 0), out3)
          .multiply(new T.Matrix4().makeRotationZ(slope));
      add(
        Math.floor(kind * PADS),
        h,
        [u, v - 0.004, q * o.half * r.of(0.1, 0.78)],
        lean.multiply(turn).scale(new T.Vector3(wide * r.of(1, 1.35), wide * 0.6, wide)),
        r.of(0.93, 1.06),
      );
    } else if (grows < o.many * 0.3) {
      const face = new T.Matrix4().makeBasis(
        along.clone().multiplyScalar(q),
        new T.Vector3(0, 1, 0),
        out3.clone().multiplyScalar(q),
      );
      if (kind < 0.55) {
        const wide = (0.018 + 0.018 * big) * size;
        add(
          Math.floor((kind / 0.55) * PADS),
          h,
          [u, v - 0.002, q * (o.half - 0.012)],
          face
            .multiply(new T.Matrix4().makeRotationX(0.85))
            .scale(new T.Vector3(wide * 1.45, wide * 0.65, wide * 0.9)),
          r.of(0.93, 1.06),
        );
      } else {
        const s = (0.8 + 0.55 * big) * size;
        add(
          PADS + Math.floor(((kind - 0.55) / 0.45) * TUFTS),
          h,
          [u, v - 0.004, q * (o.half - 0.016)],
          face.scale(new T.Vector3(s, s, s)),
          r.of(0.93, 1.07),
        );
      }
    }
  }
  return out;
};
export const SPROUT_KINDS = PADS + TUFTS;
