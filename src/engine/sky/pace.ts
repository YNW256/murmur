import type * as T from "three";
import { airAt } from "./day";

/** 路上量这么多处 */
const STEPS = 48,
  eye = (c: T.Color) => [c.r, c.g, c.b].map((v) => Math.max(0, v) ** (1 / 2.2));
/** 这一刻看上去什么样：天的三种颜色、照下来多亮、从哪边照 */
const lookAt = (h: number) => {
  const a = airAt(h, 50),
    d = a.dir;
  return [
    ...eye(a.top),
    ...eye(a.mid),
    ...eye(a.low),
    a.sun * 0.6,
    a.night * 0.5,
    d.x * 0.4,
    d.y * 0.4,
    d.z * 0.4,
  ];
};
/**
 * 从 from 点走 span 个小时，走到几成（0 到 1）该是几点：每一步看上去变得一样多。
 * 深夜那一大段天色不变，一眨眼就过去；日出、日落慢慢走。照着钟点匀着走，换景走了大半天还是黑的，最后一下子亮
 */
export const evenly = (from: number, span: number) => {
  const sum = [0];
  let was = lookAt(from);
  for (let i = 1; i <= STEPS; i++) {
    const is = lookAt((from + (span * i) / STEPS + 48) % 24);
    sum.push(sum[i - 1] + 0.012 + Math.hypot(...is.map((v, k) => v - was[k])));
    was = is;
  }
  const all = sum[STEPS];
  return (k: number) => {
    const to = Math.min(1, Math.max(0, k)) * all;
    let i = 1;
    while (i < STEPS && sum[i] < to) i++;
    const share = (i - 1 + (to - sum[i - 1]) / (sum[i] - sum[i - 1])) / STEPS;
    return (from + span * share + 48) % 24;
  };
};
