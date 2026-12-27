import * as T from "three";
import { spline } from "./spline";

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t,
  soft = (t: number) => t * t * (3 - 2 * t),
  col = (h: string) => new T.Color(h);
/** 按钟点查表：[几点, 数值]，中间平滑过去 */
export const curve = (t: number[][], h: number) => {
  if (h <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++)
    if (h <= t[i][0]) {
      const k = (h - t[i - 1][0]) / (t[i][0] - t[i - 1][0]),
        q = k * k * (3 - 2 * k);
      return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * q;
    }
  return t[t.length - 1][1];
};
/** 从早到晚的一条条曲线：数、颜色、三个数的。怎么走见 spline.ts */
export const tracks = <K extends { h: number }>(keys: K[]) => {
  const num = (pick: (k: K) => number) => spline(keys, pick),
    ink = (pick: (k: K) => string) => {
      const [r, g, b] = (["r", "g", "b"] as const).map((c) => num((k) => col(pick(k))[c]));
      return (h: number) => new T.Color(r(h), g(h), b(h));
    },
    trio = (pick: (k: K) => number[]) => {
      const [x, y, z] = [0, 1, 2].map((i) => num((k) => pick(k)[i]));
      return (h: number) => new T.Vector3(x(h), y(h), z(h));
    };
  return { num, ink, trio };
};
