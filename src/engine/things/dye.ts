import type * as T from "three";
import type { Shape } from "./shapes";

type Vat = { from: Float32Array; to: Float32Array; at: number; ms: number };

/**
 * 只换了颜色的零件：形状不动，每一点的颜色从旧的慢慢染到新的。
 * 颜色写在网格的每个点上，所以染的时候直接改那一串数，形状、材质都不用碰。
 */
export class Dye {
  private vats = new Map<T.BufferAttribute, Vat>();
  get busy() {
    return this.vats.size > 0;
  }
  /** 两级网格是不是同一个形状：点数、面数都一样。先造的颜色、后造的颜色，点的先后是一样的 */
  private twins(a: T.BufferGeometry | undefined, b: T.BufferGeometry | undefined) {
    if (!a || !b) return a === b;
    if (a.attributes.position.count !== b.attributes.position.count || a.index!.count !== b.index!.count)
      return false;
    /* 点数碰巧一样、位置不一样的也有（把门挪一挪），抽几个点对一对 */
    const [p, q] = [a.attributes.position.array, b.attributes.position.array];
    for (let i = 0; i < p.length; i += Math.max(1, (p.length / 97) | 0))
      if (Math.abs(p[i] - q[i]) > 1e-4) return false;
    return true;
  }
  /** 从 was 染到 next。形状不一样就染不了，返回 false。taken 是场上别处已经在用 next 这个颜色，那就直接换，不然别处会跟着闪 */
  start(was: Shape, next: Shape, ms: number, taken: boolean) {
    if (was === next) return true;
    if (!this.twins(was.solid, next.solid) || !this.twins(was.leafy, next.leafy)) return false;
    for (const k of ["solid", "leafy"] as const) {
      const a = was[k]?.attributes.color as T.BufferAttribute | undefined,
        b = next[k]?.attributes.color as T.BufferAttribute | undefined;
      if (!a || !b) continue;
      const old = this.vats.get(b);
      /* 同一种零件场上有好几块，头一块已经开始染了 */
      if ((old && old.at === this.now) || taken) continue;
      const from = (a.array as Float32Array).slice(),
        to = old?.to ?? (b.array as Float32Array).slice();
      this.vats.set(b, { from, to, at: this.now, ms });
      (b.array as Float32Array).set(from);
      b.needsUpdate = true;
    }
    return true;
  }
  /** 这一帧几点了。同一帧里开始的，算同一批 */ now = 0;
  /** 往前染一步。返回还有没有没染完的 */
  tick(now: number) {
    this.now = now;
    for (const [b, { from, to, at, ms }] of this.vats) {
      const t = Math.min(1, (now - at) / ms),
        k = t * t * (3 - 2 * t),
        px = b.array as Float32Array;
      if (t >= 1) {
        px.set(to);
        this.vats.delete(b);
      } else for (let i = 0; i < px.length; i++) px[i] = from[i] + (to[i] - from[i]) * k;
      b.needsUpdate = true;
    }
    return this.busy;
  }
}
