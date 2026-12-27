/** 大草地的地图：每一点草有多高、是什么颜色、地有多高。后台线程和主线程都用这一份 */
import type { GrassSet, GroundSet } from "../params";
import { moundAt } from "../grass/layout";
import { createField } from "../ground/field";
import { PLOT, STUDY, toU, toV } from "../plot";
import { valueNoise } from "../random";

const HALF = { w: PLOT.width / 2, d: PLOT.depth / 2 };
const q5 = (t: number) => t * t * t * (t * (t * 6 - 15) + 10),
  wave = (x: number, z: number, s: number) => {
    const i = Math.floor(x),
      j = Math.floor(z),
      u = q5(x - i),
      v = q5(z - j),
      h = (a: number, b: number) => valueNoise(a, b, s);
    return (
      (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
    );
  };
/** 坡：中间那一块是平的，往外慢慢起伏，远处再抬起来一点，像坐在一片洼地里 */
export const hillAt = (x: number, z: number, high: number, far: number) => {
  if (high <= 0) return 0;
  const dx = Math.max(0, Math.abs(x) - HALF.w),
    dz = Math.max(0, Math.abs(z) - HALF.d),
    out = Math.hypot(dx, dz);
  if (out < 0.6) return 0;
  const e = Math.min(1, (out - 0.6) / 7),
    k = e * e * (3 - 2 * e),
    r = Math.hypot(x, z) / far,
    a = x * 0.92 + z * 0.39,
    b = z * 0.92 - x * 0.39;
  return (
    high *
    k *
    ((wave(a / 9.5 + 3.7, b / 9.5 + 8.2, 5) - 0.42) * 1.5 +
      (wave(a / 4.1, b / 4.1, 8) - 0.5) * 0.3 +
      Math.min(1, r) ** 2 * 1.1)
  );
};
const F = new Float32Array(1),
  I = new Uint32Array(F.buffer);
/** 单精度转半精度 */
const toHalf = (v: number) => {
  F[0] = v;
  const x = I[0],
    s = (x >>> 16) & 0x8000,
    e = ((x >>> 23) & 255) - 112,
    m = x & 0x7fffff;
  if (e <= 0) return s;
  if (e >= 31) return s | 0x7bff;
  return s | ((e << 10) + ((m + 0x1000) >>> 13));
};
export type MapJob = {
  size: number;
  far: number;
  high: number;
  settings: GrassSet;
  leaves: GroundSet;
};
/** 大片的颜色，几米到十几米一块，远看时靠它撑住整片草场。跟着地势走：坡顶偏黄偏亮，洼地偏青偏深。中间调好的那块不加 */
export const massAt = (x: number, z: number, hill: number, high: number, seed: number) => {
  const dx = Math.max(0, Math.abs(x) - HALF.w),
    dz = Math.max(0, Math.abs(z) - HALF.d),
    e = Math.min(1, Math.max(0, Math.hypot(dx, dz) - 0.2) / 4.5),
    k = e * e * (3 - 2 * e);
  if (k <= 0) return 0;
  const bx = (wave(x / 7 + 1.3, z / 7 + 4.1, seed + 301) - 0.5) * 7,
    bz = (wave(x / 7 + 9.7, z / 7 + 2.6, seed + 302) - 0.5) * 7,
    u = x + bx,
    v = z + bz,
    broad = wave(u / 12.5, v / 9.5, seed + 303) - 0.5,
    middle = wave(u / 4.6, v / 3.7, seed + 304) - 0.5;
  const m =
    broad * 1.75 +
    middle * 0.62 +
    (high > 0.02 ? Math.max(-0.5, Math.min(0.5, (hill / high - 0.38) * 0.62)) : 0);
  /* 压成几个台阶：块里面平，块和块之间过渡得快一点 */
  return k * Math.tanh(m * 2.4) * 0.72;
};
/** 四个数：草高（以 2 为底的对数）、小块的色调、地面高度、大片的色调 */
export const bakeMap = ({ size, far, high, settings, leaves }: MapJob) => {
  const out = new Uint16Array(size * size * 4),
    field = createField(leaves),
    span = far * 2;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size - 0.5) * span,
        z = ((j + 0.5) / size - 0.5) * span,
        k = (j * size + i) * 4;
      const hill = hillAt(x, z, high, far);
      if (x * x + z * z > (far + 1) ** 2) {
        out[k + 2] = toHalf(hill);
        continue;
      }
      out[k] = toHalf(Math.log2(moundAt(x + STUDY.width / 2, z + STUDY.depth / 2, settings)));
      out[k + 1] = toHalf(field.tone(toU(x), toV(z)));
      out[k + 2] = toHalf(hill);
      out[k + 3] = toHalf(massAt(x, z, hill, high, leaves.seed));
    }
  return out;
};
