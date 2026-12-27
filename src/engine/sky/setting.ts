/**
 * 日落和日出：天上看得见的太阳、月亮走到多高，落下去以后还剩多少余晖。
 *
 * 照着地面的光最低只压到十度（再低影子就拖没了），天上画的那个太阳不能照它来：另走一条路，真的落到地平线下面。
 * 太阳落下去，那一边的天还要亮好一阵：贴着天边是橙的，往上是玫瑰色，慢慢暗成紫，八点半才散完。清晨倒过来。
 * 17.5 点以前、21 点以后，和从前一样。
 */
import { tracks } from "./track";

/** 天上那个太阳有多高，度。两头接着从前的数（光的高度乘 0.3） */
const sun = tracks([
    { h: 4, up: -6 },
    { h: 4.9, up: -1.8 },
    { h: 5.3, up: 0.9 },
    { h: 5.8, up: 3.9 },
    { h: 6.3, up: 6.53 },
    { h: 17.2, up: 7.73 },
    { h: 17.5, up: 6.7 },
    { h: 18, up: 4.4 },
    { h: 18.3, up: 2.5 },
    { h: 18.5, up: 0.9 },
    { h: 18.6, up: -0.1 },
    { h: 18.8, up: -1.9 },
    { h: 19.2, up: -4.5 },
    { h: 20.6, up: -9 },
  ]).num((k) => k.up),
  /** 月亮：太阳落下去以后才从地平线下面升起来，天亮前落回去。过了零点接着往上数 */
  moon = tracks([
    { h: 18.9, up: -3 },
    { h: 19.5, up: -0.8 },
    { h: 20.2, up: 2.6 },
    { h: 21, up: 4.98 },
    { h: 26.4, up: 5.28 },
    { h: 27.8, up: 3.6 },
    { h: 28.7, up: -1 },
    { h: 29, up: -2.4 },
  ]).num((k) => k.up);
export const sunUp = (h: number, usual: number) => (h > 6.3 && h < 17.2 ? usual : sun(h));
export const moonUp = (h: number) => moon(h < 12 ? h + 24 : h);

/** 余晖：k 有几成，low 贴着天边的颜色，high 往上一点的颜色 */
const { num, ink } = tracks([
    { h: 0, k: 0, low: "#7a78d0", high: "#5a64c8" },
    { h: 4.05, k: 0, low: "#a088cc", high: "#6a70cc" },
    { h: 4.7, k: 0.5, low: "#f0a8b4", high: "#a890dc" },
    { h: 5.05, k: 0.6, low: "#ffbca0", high: "#d8a4d0" },
    { h: 5.5, k: 0.25, low: "#ffd0b0", high: "#f0bcc8" },
    { h: 6, k: 0, low: "#ffd8b8", high: "#f8c8c8" },
    { h: 18, k: 0, low: "#ffac5c", high: "#f0909c" },
    { h: 18.6, k: 0.6, low: "#ff9a58", high: "#e87c98" },
    { h: 19, k: 0.95, low: "#ff8a62", high: "#cc6ca8" },
    { h: 19.5, k: 0.8, low: "#f4787c", high: "#9c60b4" },
    { h: 20, k: 0.42, low: "#b868a4", high: "#6858b8" },
    { h: 20.7, k: 0, low: "#6c5cb8", high: "#4854b8" },
    { h: 24, k: 0, low: "#6c5cb8", high: "#4854b8" },
  ]),
  k = num((o) => o.k),
  low = ink((o) => o.low),
  high = ink((o) => o.high);
export const afterAt = (h: number) => ({ k: Math.max(0, k(h)), low: low(h), high: high(h) });

/** 照着云的是谁：太阳落下去以后还从下面照着云底，照到余晖快散了才轮到月亮 */
export const cloudSun = (h: number) => h > 4.4 && h < 19.8;

/**
 * 霞光聚拢：早晚的天不是一条条横着的色带，是一个压扁的大拱，围着太阳。
 * 从里到外：core 太阳跟前，band 橙，rose 玫瑰，再外面化进头顶的蓝（天空那张表里的 top）。
 * 背对太阳那一面：dusk 贴着天边一道灰蓝，pink 它上面淡淡一道粉。
 * w 这一刻有几成；wide、high 拱横着、竖着伸多远（1 是六十度上下），太阳沉下去就往下收、变窄。
 */
const arch = tracks([
    {
      h: 0,
      w: 0,
      wide: 0.7,
      high: 0.16,
      core: "#a888cc",
      band: "#8478cc",
      rose: "#6468c4",
      dusk: "#3c58bc",
      pink: "#5866c0",
    },
    {
      h: 4.1,
      w: 0,
      wide: 0.7,
      high: 0.16,
      core: "#c89ccc",
      band: "#a08cd4",
      rose: "#7c80d4",
      dusk: "#4a68c4",
      pink: "#7480cc",
    },
    {
      h: 4.7,
      w: 1,
      wide: 1.05,
      high: 0.27,
      core: "#f8bcb4",
      band: "#dca8cc",
      rose: "#a89cdc",
      dusk: "#6484d0",
      pink: "#a49cd8",
    },
    {
      h: 5.2,
      w: 1,
      wide: 1.3,
      high: 0.38,
      core: "#ffd6b4",
      band: "#fcc0b8",
      rose: "#d8b4d8",
      dusk: "#8caae0",
      pink: "#ccb8e0",
    },
    {
      h: 5.9,
      w: 1,
      wide: 1.45,
      high: 0.45,
      core: "#ffe8c4",
      band: "#fcd4c4",
      rose: "#e8ccdc",
      dusk: "#a8c4e8",
      pink: "#e0d0e6",
    },
    {
      h: 6.4,
      w: 0.8,
      wide: 1.55,
      high: 0.5,
      core: "#fff0d2",
      band: "#fee4d0",
      rose: "#ecdce6",
      dusk: "#b8d4ee",
      pink: "#e6dcec",
    },
    {
      h: 7.5,
      w: 0,
      wide: 1.5,
      high: 0.58,
      core: "#fff6e0",
      band: "#fcf0e0",
      rose: "#e8eaf0",
      dusk: "#c0dcf0",
      pink: "#e4e6f0",
    },
    {
      h: 17.2,
      w: 0,
      wide: 1.5,
      high: 0.56,
      core: "#ffe4a8",
      band: "#ffd090",
      rose: "#f4c4b0",
      dusk: "#b4c4e0",
      pink: "#ecd0cc",
    },
    {
      h: 17.7,
      w: 1,
      wide: 1.55,
      high: 0.48,
      core: "#ffdc94",
      band: "#ffbc78",
      rose: "#f2a89c",
      dusk: "#a4b4dc",
      pink: "#ecc0c0",
    },
    {
      h: 18.1,
      w: 1,
      wide: 1.5,
      high: 0.46,
      core: "#ffd080",
      band: "#ffa562",
      rose: "#ea8894",
      dusk: "#8c9cd2",
      pink: "#e0a4b8",
    },
    {
      h: 18.5,
      w: 1,
      wide: 1.4,
      high: 0.43,
      core: "#ffbc6c",
      band: "#ff8c58",
      rose: "#d86c94",
      dusk: "#6c7cc8",
      pink: "#c888b4",
    },
    {
      h: 19,
      w: 1,
      wide: 1.25,
      high: 0.36,
      core: "#ff9e64",
      band: "#f27068",
      rose: "#ac58a4",
      dusk: "#4c60b8",
      pink: "#9470b8",
    },
    {
      h: 19.5,
      w: 1,
      wide: 1.05,
      high: 0.26,
      core: "#f87c74",
      band: "#c45c90",
      rose: "#7850ac",
      dusk: "#384ca8",
      pink: "#6458b0",
    },
    {
      h: 20.1,
      w: 0.8,
      wide: 0.8,
      high: 0.15,
      core: "#b4649c",
      band: "#7c54a8",
      rose: "#5048ac",
      dusk: "#2844a4",
      pink: "#4048a8",
    },
    {
      h: 20.9,
      w: 0,
      wide: 0.6,
      high: 0.08,
      core: "#6c5cb8",
      band: "#5454b4",
      rose: "#3c48ac",
      dusk: "#2444a8",
      pink: "#3048ac",
    },
    {
      h: 24,
      w: 0,
      wide: 0.7,
      high: 0.16,
      core: "#a888cc",
      band: "#8478cc",
      rose: "#6468c4",
      dusk: "#3c58bc",
      pink: "#5866c0",
    },
  ]),
  inks = (["core", "band", "rose", "dusk", "pink"] as const).map((k) => arch.ink((o) => o[k])),
  span = { w: arch.num((o) => o.w), wide: arch.num((o) => o.wide), high: arch.num((o) => o.high) };
/** 这一刻的拱。ink 按 core、band、rose、dusk、pink 的次序 */
export const archAt = (h: number) => ({
  w: Math.max(0, span.w(h)),
  wide: span.wide(h),
  high: span.high(h),
  ink: () => inks.map((f) => f(h)),
});
