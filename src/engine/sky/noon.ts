/* ---------- 中午 ----------
 * day.ts 里 12 点那一条是默认光：45 度的斜光，看什么都清楚，但看不出是几点，留给“默认光”那个开关。
 * 真的中午太阳高，影子短短地聚在脚边，光白、天蓝。9.5 点到 15 点之间慢慢化进来，两头一点不掺。 */
import type { Key } from "./day";
import { curve, tracks } from "./track";

/** 这一刻是中午的几成 */
export const noonAt = (h: number) =>
  curve(
    [
      [0, 0],
      [9.5, 0],
      [11.2, 1],
      [13.4, 1],
      [15, 0],
      [24, 0],
    ],
    h,
  );

/** 天色蓝得比光早一步：十点来钟天就是蓝的 */
export const blueNoon = (h: number) =>
  curve(
    [
      [0, 0],
      [9.5, 0],
      [10.4, 1],
      [14.1, 1],
      [15, 0],
      [24, 0],
    ],
    h,
  );

/** 太阳走到哪：way 是方位角，high 是比两头高了多少（1 就是“正午太阳高度”那么高）。上午在左后边，下午绕到左前边 */
const path = tracks([
    { h: 9.5, way: 196.5, high: 0 },
    { h: 10.4, way: 188, high: 0.5 },
    { h: 11.4, way: 176, high: 0.9 },
    { h: 12.3, way: 164, high: 1 },
    { h: 13.2, way: 155, high: 0.9 },
    { h: 14.2, way: 153, high: 0.48 },
    { h: 15, way: 165.6, high: 0 },
  ]),
  way = path.num((k) => k.way),
  high = path.num((k) => k.high);
/** 9.5 点到 15 点的太阳：[方位角, 高度角]。low 是同一刻从前那条路上的高度，两头和它接上 */
export const noonPath = (h: number, low: [az: number, el: number], peak: number): [number, number] =>
  h <= 9.5 || h >= 15 ? low : [way(h), low[1] + (peak - low[1]) * high(h)];

/** 太阳有多高：四十来度以下是 0，影子一直软；六十五度往上是 1，影子的边才清楚。el 是高度角（度） */
export const highAt = (el: number) => {
  const k = Math.min(1, Math.max(0, (el - 41) / 24));
  return k * k * (3 - 2 * k);
};

/** 正午的光，都是默认光的几倍。punch 是亮处和影子差多少 */
export const noonKey = (punch: number): Key => ({
  h: 12,
  sun: 0.74 + 0.12 * punch,
  sunC: "#fff9ee",
  amb: 1.12 - 0.14 * punch,
  skyC: "#c4dcf0",
  bounce: "#7cab84",
  shadow: 0.66 + 0.4 * punch,
  expo: 1.01,
  top: "#78c0ee",
  mid: "#bfe4f6",
  low: "#eaf6f4",
  dark: [0.98, 1, 1.03],
  bright: [1.005, 1.005, 1.0],
  sat: 1.01,
  shade: "#98c2f4",
  dye: 0.2,
  keep: 0.7,
  root: 0.18,
  air: "#dcecf4",
  thick: 0.008,
  glow: "#fffaf0",
  shine: 0.2,
  fly: 0,
});
