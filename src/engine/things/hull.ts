import * as T from "three";
import { shapes, type Kind } from "./shapes";

/** 往四面八方看，每个方向上最靠外的那一点就是轮廓 */
const WAYS = [-0.5, 0.35, 1, 2.6].flatMap((y) =>
  Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832), y, Math.sin((i / 8) * 6.2832)] as const),
);
/**
 * 罩住一件东西的几十个点，投到屏幕上就知道它从哪到哪。盒子的角不行：屋脊只有一条线，
 * 盒子顶上的四个角却高出屋顶一大截
 */
export const hullOf = (bits: { kind: Kind; m: T.Matrix4 }[]): T.Vector3[] => {
  if (!bits.length) return [];
  const best = WAYS.map(() => ({ d: -Infinity, at: new T.Vector3() }));
  for (const b of bits) {
    const { solid, leafy } = shapes.make(b.kind, 2),
      e = b.m.elements;
    for (const g of [solid, leafy]) {
      if (!g) continue;
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12],
          y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13],
          z = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] + e[14];
        for (let k = 0; k < WAYS.length; k++) {
          const w = WAYS[k],
            d = w[0] * x + w[1] * y + w[2] * z;
          if (d > best[k].d) {
            best[k].d = d;
            best[k].at.set(x, y, z);
          }
        }
      }
    }
  }
  return best.map((q) => q.at);
};
