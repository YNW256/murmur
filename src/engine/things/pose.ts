import type * as T from "three";
import { outBack, outCubic } from "../motion/tween";

/**
 * 一整件东西怎么动：从手里落下来、改了样子轻轻一弹、拿到手里。
 * 零件谁也不缩不长，整件绕着脚底一起动，所以瓦不会散开。
 */
export type Pose = {
  how: "drop" | "nudge" | "show";
  /** 什么时候开始，performance.now() 的钟 */ at: number;
  /** drop：从多高落下来，米。从手里放下的是整座的，small 是手指点的，没有“手里那一件”，落的时候才从小变大 */
  lift: number;
  small: boolean;
  /** 多大，米：大的落得沉，弹得慢 */ size: number;
  /** 落地那一下说过没有 */ hit?: boolean;
};
/** 从 at 起过了 ms 毫秒，抬高多少米、横着竖着各放大几倍 */
export type Stance = { up: number; wide: number; tall: number };
const REST: Stance = { up: 0, wide: 1, tall: 1 };

/** 落多久才碰到地 */
export const airOf = (p: Pose) => (p.how === "drop" ? (p.small ? 200 : 90) : 0);
/** 总共多久 */
export const spanOf = (p: Pose) => (p.how === "show" ? 170 : p.how === "nudge" ? 380 : airOf(p) + 560);
/** 压扁再弹回来：t 秒。first 是碰地那一刻正拉长多少，接得上才不会一抖 */
const spring = (t: number, much: number, hz: number, first = 0) => {
  const w = hz * Math.PI * 2;
  return Math.exp(-t * hz * 2.1) * (first * Math.cos(w * t) - much * Math.sin(w * t));
};
export const stanceOf = (p: Pose, now: number): Stance => {
  const t = now - p.at;
  if (t >= spanOf(p)) return REST;
  if (p.how === "show") {
    const k = 0.72 + 0.28 * outBack(Math.max(0, t) / 170, 1.2);
    return { up: 0, wide: k, tall: k };
  }
  const big = Math.min(1, Math.max(0, (p.size - 0.25) / 0.9)),
    hz = 3.6 - 1.2 * big,
    air = airOf(p);
  if (p.how === "nudge") {
    const s = spring(t / 1000, 0.05 - 0.02 * big, hz + 0.6);
    return { up: 0, wide: 1 - s * 0.45, tall: 1 + s };
  }
  if (t < air) {
    const k = Math.max(0, t / air),
      grown = p.small ? 0.05 + 0.95 * outCubic(k) : 1,
      s = 0.03 * k;
    return { up: p.lift * (1 - k * k), wide: grown * (1 - s * 0.45), tall: grown * (1 + s) };
  }
  const s = spring((t - air) / 1000, 0.16 - 0.05 * big, hz, 0.03);
  return { up: 0, wide: 1 - s * 0.45, tall: 1 + s };
};

/** 挪过去要多久，毫秒 */
export const SLIDE = 220;
/** 从矩阵 a 走到 b，走了 k 成，写进 out。三根轴各自转过去、各自变长，不会中途缩成一团 */
export const between = (a: ArrayLike<number>, b: ArrayLike<number>, k: number, out: Float32Array) => {
  for (let c = 0; c < 12; c += 4) {
    const x = a[c] + (b[c] - a[c]) * k,
      y = a[c + 1] + (b[c + 1] - a[c + 1]) * k,
      z = a[c + 2] + (b[c + 2] - a[c + 2]) * k,
      la = Math.hypot(a[c], a[c + 1], a[c + 2]),
      lb = Math.hypot(b[c], b[c + 1], b[c + 2]),
      s = (la + (lb - la) * k) / (Math.hypot(x, y, z) || 1);
    out[c] = x * s;
    out[c + 1] = y * s;
    out[c + 2] = z * s;
  }
  for (let c = 12; c < 15; c++) out[c] = a[c] + (b[c] - a[c]) * k;
  out[3] = out[7] = out[11] = 0;
  out[15] = 1;
};
/** 整件绕着脚底 (x, y, z) 压扁、抬高 */
export const stand = (m: Float32Array, s: Stance, foot: T.Vector3) => {
  for (let c = 0; c < 12; c += 4) {
    m[c] *= s.wide;
    m[c + 1] *= s.tall;
    m[c + 2] *= s.wide;
  }
  m[12] = foot.x + (m[12] - foot.x) * s.wide;
  m[13] = foot.y + (m[13] - foot.y) * s.tall + s.up;
  m[14] = foot.z + (m[14] - foot.z) * s.wide;
};
