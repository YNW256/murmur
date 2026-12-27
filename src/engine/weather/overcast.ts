import * as T from "three";
import type { LightSet } from "../params";

/** 天阴了几成：rain 是下雨那种灰，snow 是下雪那种青白。各 0 到 1 */
export type Cloudy = { rain: number; snow: number };
export const CLEAR: Cloudy = { rain: 0, snow: 0 };
export const cover = (c: Cloudy) => Math.max(c.rain, c.snow * 0.8);

const LUMA = [0.2126, 0.7152, 0.0722];
/** 天的颜色：收掉大半鲜艳，压灰一点。雨天偏青灰，雪天偏蓝白；原来的冷暖还留一点，黄昏的雨还是黄昏。
 *  low 是太阳有多低：橙色的天直接压灰会发褐，往藕紫里带一点 */
export const greySky = (q: T.Color, c: Cloudy, night: number, low: number) => {
  const k = cover(c);
  if (k <= 0) return q;
  const l = q.r * LUMA[0] + q.g * LUMA[1] + q.b * LUMA[2],
    white = c.snow / (c.rain + c.snow),
    dim = (0.6 + 0.12 * white) * (1 - night) + (0.95 + 0.2 * white) * night;
  return q.lerp(
    new T.Color(
      l * dim * (0.9 + 0.08 * low - 0.16 * night),
      l * dim * (1.01 - 0.02 * white - 0.06 * low - 0.03 * night),
      l * dim * (1.07 + 0.05 * white + 0.3 * low + 0.5 * night),
    ),
    /* 太阳低的时候天是橙的，压得不够就成了粉褐：小雨也多收一点 */
    (k + (1 - k) * k * low) * (0.86 + 0.06 * low - 0.12 * night),
  );
};
const pull = (hex: string, to: string, k: number) =>
  "#" + new T.Color(hex).lerp(new T.Color(to), k).getHexString();
/** 灯：太阳弱一点、影子淡一点，天光补回来一些，整张画面还是亮的 */
export const softSun = (l: LightSet, c: Cloudy, night: number): LightSet => {
  const k = cover(c);
  if (k <= 0) return l;
  const day = 1 - night,
    /* 白天、夜里各有一种灰，天擦黑那一会儿慢慢换过去 */
    late = Math.min(1, Math.max(0, (night - 0.3) / 0.4)),
    grey = (light: string, dark: string) =>
      "#" + new T.Color(light).lerp(new T.Color(dark), late).getHexString();
  return {
    ...l,
    sun: l.sun * (1 - k * (0.5 * day + 0.3 * night)),
    shadow: l.shadow * (1 - 0.6 * k),
    ambient: l.ambient * (1 + 0.1 * k * day + 0.1 * c.snow * day),
    sunColor: pull(l.sunColor, grey("#e9efec", "#9ab6f4"), k * 0.55),
    skyColor: pull(l.skyColor, grey("#cddfe8", "#93abe4"), k * 0.6),
  };
};
