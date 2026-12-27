/**
 * 星星撒在哪、多大、多亮、什么颜色。按亮暗排好队，见 stars.ts。
 * 几十颗亮的到处都有；越往后越小、越淡，也越多撒在银河里，照着颜料的厚薄：涂得厚的地方多，没涂到的地方少。
 */
import { dice } from "../kit/clay";
import { REACH, washAt } from "./galaxy";
import { lerp } from "./track";

/** 一共多少颗 */
export const MANY = 9000,
  /** 银河切成多少片：绕一圈、上下 */ ROUND = 120,
  ROWS = 6,
  /** 排在星星前头的方片：流星，和银河 */ AHEAD = 1 + ROUND * ROWS;
/** 带光晕的那几十颗占前几成 */
const BRIGHT = 0.008,
  RAD = Math.PI / 180;

/** 撒一阵歇一下。每个数是什么见 stars.ts 的顶点着色器 */
export function* scatter() {
  const r = dice(20),
    spot = new Float32Array((AHEAD + MANY) * 4),
    look = new Float32Array((AHEAD + MANY) * 4),
    kind = new Float32Array(AHEAD + MANY);
  kind[0] = 2;
  for (let i = 0; i < ROUND * ROWS; i++) {
    kind[i + 1] = 1;
    spot.set([i % ROUND, Math.floor(i / ROUND), 1 / ROUND, 1 / ROWS], (i + 1) * 4);
  }
  for (let i = 0; i < MANY; i++) {
    const rank = i / MANY,
      river = r() < 0.08 + 0.47 * Math.min(1, rank * 1.8);
    let u = 0,
      lat = 0;
    for (let n = 0; n < 40; n++) {
      u = r();
      if (river) {
        lat = r.of(-REACH, REACH) * 0.75;
        const w = washAt(u, lat);
        if (r() < 0.12 * w.outer + 0.4 * w.inner + 0.5 * w.heart) break;
      } else {
        lat = Math.asin(r.of(-1, 1)) / RAD;
        /* 天上也有疏有密：这边空一点，那边挤一点 */
        const a = u * Math.PI * 2,
          b = lat * RAD,
          lump =
            Math.sin(3.1 * Math.cos(a) * Math.cos(b) + 1.3) * Math.sin(4.3 * Math.sin(a) * Math.cos(b)) +
            Math.sin(5.2 * Math.sin(b) + 2.6 * Math.cos(a));
        if (r() < 0.66 + 0.2 * lump) break;
      }
    }
    const a = u * Math.PI * 2,
      b = lat * RAD,
      k = (AHEAD + i) * 4,
      bright = rank < BRIGHT,
      /* 多半是白的，两成偏暖，四成偏蓝，都很淡 */ hue = r();
    spot.set([Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b), rank], k);
    look.set(
      [
        bright ? lerp(0.2, 0.15, rank / BRIGHT) : lerp(0.036, 0.14, Math.exp(-rank * 9)) * r.of(0.8, 1.15),
        bright ? 1 : lerp(0.5, 0.95, Math.exp(-rank * 4)) * r.of(0.7, 1.1),
        hue < 0.2 ? r.of(0.3, 1) : hue > 0.6 ? -r.of(0.2, 0.9) : 0,
        r(),
      ],
      k,
    );
    if (i % 200 === 199) yield;
  }
  return { spot, look, kind };
}
