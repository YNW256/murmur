import * as T from "three";
import { col, curve, lerp, soft, tracks } from "./track";
import { MELT, dawnAt, dawnKeys, dawnLeaf, dawnSolid } from "./dawn";
import { blueNoon, highAt, noonAt, noonKey, noonPath } from "./noon";

export { col, lerp, soft };

/* ---------- 一天里的关键时刻 ----------
 * 正午是基准，别的时刻都是相对它调出来的。黄昏偏金橙，夜空偏深蓝。
 * sun、amb、shadow、expo 都是“正午的几倍”；光的颜色按“相对正午偏了多少”去乘，所以光影页的滑块每个时辰都有效。
 * 太阳压低时，朝上的草叶收到的光会变少，这里把强度补回来了。 */
export type Key = {
  /** 几点 */ h: number;
  sun: number;
  sunC: string;
  amb: number;
  skyC: string;
  bounce: string;
  shadow: number;
  expo: number;
  top: string;
  mid: string;
  low: string;
  /** 暗部、亮部各乘什么颜色 */ dark: number[];
  bright: number[];
  sat: number;
  /** 暗部染成这一刻天空的什么颜色（只看偏色，不看亮度），染几成 */ shade: string;
  dye: number;
  /** 暗处的草留住几成自己的绿。绿掺一半紫就是灰：要么还是绿的，要么干脆蓝紫，中间那段走得快一点 */ keep: number;
  /** 草丛里自己挡自己有多暗 */ root: number;
  /** 空气：远处蒙上什么颜色、多浓；朝着太阳那边亮成什么颜色、多亮 */ air: string;
  thick: number;
  glow: string;
  shine: number;
  /** 萤火虫醒了几成 */ fly: number;
};
/** 夜里最深的那一段不变：晚上九点到后半夜两点是同一套。sun、sunC 只为接上两头，月光另算，见 MOON */
const NIGHT: Omit<Key, "h"> = {
  sun: 0.95,
  sunC: "#86b4ff",
  amb: 0.47,
  skyC: "#86a6ff",
  bounce: "#4a6a9a",
  shadow: 1.35,
  expo: 1.08,
  top: "#0d2280",
  mid: "#1c46ac",
  low: "#4076cc",
  dark: [0.86, 0.96, 1.2],
  bright: [0.96, 1, 1.05],
  sat: 1.02,
  shade: "#5070cc",
  dye: 0.7,
  keep: 0.25,
  root: 0, // 月光下、天光里没有直射光：草根一点不压暗，草软软地连成一片，像画出来的
  air: "#2c56bc",
  thick: 0.05,
  glow: "#7fb0f0",
  shine: 0.3,
  fly: 1,
};
const keys: Key[] = [
  { h: 0, ...NIGHT },
  { h: 2.4, ...NIGHT },
  {
    h: 4.2,
    sun: 0.42,
    sunC: "#a8c4ff",
    amb: 0.52,
    skyC: "#8ea8ff",
    bounce: "#54709a",
    shadow: 1.2,
    expo: 1.08,
    top: "#1e3a9c",
    mid: "#4668c8",
    low: "#8a9ee4",
    dark: [0.88, 0.96, 1.18],
    bright: [0.97, 1, 1.04],
    sat: 1.02,
    shade: "#5a70d8",
    dye: 0.62,
    keep: 0.25,
    root: 0,
    air: "#4e70cc",
    thick: 0.04,
    glow: "#a8b8f0",
    shine: 0.3,
    fly: 1,
  },
  {
    h: 5.1,
    sun: 0.3,
    sunC: "#ffd8d0",
    amb: 0.82,
    skyC: "#b8ccff",
    bounce: "#8a93b4",
    shadow: 0.9,
    expo: 1.08,
    top: "#5c8edc",
    mid: "#b4c0ec",
    low: "#ffd6c4",
    dark: [0.92, 0.97, 1.14],
    bright: [1.02, 1, 1],
    sat: 1.1,
    shade: "#84a2f0",
    dye: 0.62,
    keep: 0.3,
    root: 0.1,
    air: "#a4b8ec",
    thick: 0.03,
    glow: "#ffdccc",
    shine: 0.5,
    fly: 0.4,
  },
  {
    h: 6.3,
    sun: 2.5,
    sunC: "#ffe6c0",
    amb: 0.72,
    skyC: "#bcd6fa",
    bounce: "#86a89c",
    shadow: 1.5,
    expo: 1.04,
    top: "#84c4e8",
    mid: "#dcecf0",
    low: "#fff0d8",
    dark: [0.95, 1, 1.08],
    bright: [1.03, 1.015, 0.96],
    sat: 1.02,
    shade: "#8cb0f0",
    dye: 0.6,
    keep: 0.5,
    root: 0.5,
    air: "#d6e8f6",
    thick: 0.045,
    glow: "#fff2d4",
    shine: 0.9,
    fly: 0,
  },
  {
    h: 8.6,
    sun: 1.42,
    sunC: "#fff0d2",
    amb: 0.84,
    skyC: "#c4def0",
    bounce: "#7ca684",
    shadow: 1.35,
    expo: 1.02,
    top: "#b4dcea",
    mid: "#e4f0ea",
    low: "#faf5e0",
    dark: [0.98, 1, 1.03],
    bright: [1.02, 1.005, 0.98],
    sat: 1.02,
    shade: "#9cc4f0",
    dye: 0.28,
    keep: 0.6,
    root: 0.32,
    air: "#dcecf2",
    thick: 0.018,
    glow: "#fff8e4",
    shine: 0.6,
    fly: 0,
  },
  {
    h: 12,
    sun: 1,
    sunC: "#fff3df",
    amb: 1,
    skyC: "#ccdee4",
    bounce: "#76a47b",
    shadow: 1,
    expo: 1,
    top: "#edf0e0",
    mid: "#edf0e0",
    low: "#edf0e0",
    dark: [1, 1, 1],
    bright: [1, 1, 1],
    sat: 1,
    shade: "#b0ccec",
    dye: 0,
    keep: 0.6,
    root: 0,
    air: "#e4eeec",
    thick: 0,
    glow: "#fff8e4",
    shine: 0,
    fly: 0,
  },
  {
    h: 15.4,
    sun: 1.36,
    sunC: "#ffe6bc",
    amb: 0.9,
    skyC: "#d0dae8",
    bounce: "#80a47a",
    shadow: 1.22,
    expo: 1.02,
    top: "#c8dfe6",
    mid: "#f4ecd2",
    low: "#fce6c0",
    dark: [0.98, 1, 1.03],
    bright: [1.03, 1.01, 0.96],
    sat: 1.02,
    shade: "#bfb0d8",
    dye: 0.2,
    keep: 0.7,
    root: 0.3,
    air: "#f4e8d0",
    thick: 0.02,
    glow: "#ffeec4",
    shine: 0.7,
    fly: 0,
  },
  {
    h: 17.2,
    sun: 2.4,
    sunC: "#ffce8c",
    amb: 0.8,
    skyC: "#e8d4d0",
    bounce: "#b09a84",
    shadow: 1.26,
    expo: 1.03,
    top: "#98bce0",
    mid: "#ffca7c",
    low: "#ffbe68",
    dark: [1.05, 0.97, 1.0],
    bright: [1.06, 1.005, 0.92],
    sat: 1.03,
    shade: "#cc90a8",
    dye: 0.42,
    keep: 0.72,
    root: 0.42,
    air: "#ffd8a4",
    thick: 0.06,
    glow: "#ffd07c",
    shine: 1,
    fly: 0,
  },
  {
    h: 18.1,
    sun: 2.62,
    sunC: "#ffb67c",
    amb: 0.84,
    skyC: "#e8c8c6",
    bounce: "#b6909a",
    shadow: 1.24,
    expo: 1.05,
    top: "#7c8acc",
    mid: "#fcac6c",
    low: "#ffb964",
    dark: [1.08, 0.94, 1.02],
    bright: [1.06, 0.99, 0.92],
    sat: 1.03,
    shade: "#d68ca4",
    dye: 0.5,
    keep: 0.62,
    root: 0.44,
    air: "#ffb478",
    thick: 0.07,
    glow: "#ffb050",
    shine: 1,
    fly: 0.1,
  },
  {
    h: 18.4,
    sun: 2.5,
    sunC: "#ffb078",
    amb: 0.86,
    skyC: "#dcbcca",
    bounce: "#a48ca0",
    shadow: 1.16,
    expo: 1.08,
    top: "#5a66ba",
    mid: "#fa9f62",
    low: "#ffb25c",
    dark: [1.04, 0.95, 1.04],
    bright: [1.05, 0.98, 0.95],
    sat: 1.07,
    shade: "#c88cac",
    dye: 0.5,
    keep: 0.66,
    root: 0.4,
    air: "#f49c74",
    thick: 0.065,
    glow: "#ff9a50",
    shine: 1,
    fly: 0.3,
  },
  {
    h: 18.9,
    sun: 1.5,
    sunC: "#ffa08c",
    amb: 0.98,
    skyC: "#dcbce6",
    bounce: "#a894bc",
    shadow: 0.86,
    expo: 1.1,
    top: "#4656b2",
    mid: "#c27ca2",
    low: "#ff9c64",
    dark: [1.02, 0.95, 1.1],
    bright: [1.03, 0.98, 1.04],
    sat: 1.2,
    shade: "#c890c8",
    dye: 0.66,
    keep: 0.4,
    root: 0.24,
    air: "#cc88ac",
    thick: 0.05,
    glow: "#ff9c80",
    shine: 0.8,
    fly: 0.6,
  },
  {
    h: 19.4,
    sun: 0.7,
    sunC: "#c8a4d8",
    amb: 0.86,
    skyC: "#b8a8ec",
    bounce: "#8482a8",
    shadow: 0.95,
    expo: 1.1,
    top: "#2a42a8",
    mid: "#7468bc",
    low: "#b488c4",
    dark: [0.98, 0.95, 1.13],
    bright: [1.01, 0.98, 1.03],
    sat: 1.05,
    shade: "#9084d6",
    dye: 0.56,
    keep: 0.4,
    root: 0.08,
    air: "#8468c0",
    thick: 0.048,
    glow: "#d4a0c0",
    shine: 0.6,
    fly: 0.85,
  },
  {
    h: 20.1,
    sun: 0.42,
    sunC: "#a4bcff",
    amb: 0.6,
    skyC: "#8ea4ff",
    bounce: "#52709e",
    shadow: 1.15,
    expo: 1.1,
    top: "#1a34a0",
    mid: "#3c5cc8",
    low: "#8488dc",
    dark: [0.88, 0.95, 1.2],
    bright: [0.98, 1, 1.04],
    sat: 1.02,
    shade: "#5a70cc",
    dye: 0.62,
    keep: 0.2,
    root: 0.03,
    air: "#4260c4",
    thick: 0.045,
    glow: "#a0a4e8",
    shine: 0.4,
    fly: 1,
  },
  { h: 21, ...NIGHT },
  { h: 24, ...NIGHT },
];
/** 太阳、月亮各走各的路：[几点, 方位角, 高度角]。正午那一点由“太阳高度”滑块决定。
 *  太阳从右前方升起、往左前方落下，一直在画面前面那半边，早晚都是逆光，草叶才透得出光来 */
const sunPath = [
    [4.9, 262, 8],
    [5.5, 260, 13],
    [6.3, 255, 21],
    [8.6, 214, 36],
    [12, NaN, NaN],
    [15.4, 168, 38],
    [17.2, 202, 25],
    [18.1, 219, 15],
    [18.9, 228, 10],
  ],
  /* 月亮从右边照过来：东西的右边亮、左边暗，夜里才有块面，不是一片平 */
  moonPath = [
    [18.85, 322, 26],
    [21, 340, 38],
    [28.2, 352, 42],
    [29, 356, 34],
  ];
/** 天上画的月亮，比真正照下来的往画面深处挪这么多度：光从旁边来才有明暗，月亮在前面才看得见 */
export const MOON_ASIDE = 75;
/** 月亮自己的颜色和亮度。不能跟着落日那几个时刻走，不然刚升起来的月光是橙的，草就成了泥 */
const MOON = "#7cacff",
  /* 余晖还亮着的时候月光很淡，天真黑了才照得出影子 */
  moonGlow = [
    [18.85, 0.05],
    [19.4, 0.16],
    [20.1, 0.55],
    [20.9, 1.1],
    [26.4, 1.1],
    [28.4, 0.45],
    [29, 0.2],
  ];
/** 雾：后半夜起，清晨最浓，太阳高了就散 */
export const mistAt = (h: number) =>
  curve(
    [
      [0, 0.72],
      [4.6, 0.95],
      [6.4, 1],
      [8.4, 0.52],
      [10.5, 0.24],
      [14, 0.17],
      [17, 0.36],
      [18.6, 0.6],
      [20, 0.75],
      [24, 0.72],
    ],
    h,
  );
/**
 * 摆上去的东西的暗部。草的暗部靠天光和调色就够好看，灰的石头、白的墙会被染得太重：夜里一片宝蓝，早晚一片紫。
 * 这里先收掉一些，再染成这一刻该有的颜色。[几点, 红, 绿, 蓝, 染几成]
 */
const solidShades = [
    [0, 1.2, 1.24, 1.56, 0.7],
    [4.4, 1.2, 1.22, 1.52, 0.7],
    [5.4, 1.1, 1.03, 1.12, 0.6],
    [6.4, 1.1, 1.05, 1.02, 0.62],
    [9, 1.14, 1.11, 1.1, 0.6],
    [12, 1.02, 1.0, 1.02, 0.5],
    [15.4, 1.12, 1.05, 0.93, 0.5],
    [17.2, 1.2, 1, 0.74, 0.84],
    [18.1, 1.24, 0.98, 0.76, 0.86],
    [18.9, 1.12, 1, 1.08, 0.76],
    [20.5, 1.2, 1.24, 1.56, 0.7],
    [24, 1.2, 1.24, 1.56, 0.7],
  ],
  leafShades = [
    [0, 0.96, 1.02, 1.36, 0.68],
    [4.8, 0.98, 1.02, 1.3, 0.6],
    [6.4, 1.1, 1.0, 0.9, 0.3],
    [9, 1.02, 1.0, 0.98, 0.2],
    [12, 1, 1, 1, 0],
    [15.4, 1.05, 1.0, 0.92, 0.2],
    [17.6, 1.2, 0.98, 0.92, 0.45],
    [18.4, 1.16, 0.96, 1.1, 0.45],
    [20, 0.96, 1.02, 1.36, 0.68],
    [24, 0.96, 1.02, 1.36, 0.68],
  ];
const four = (t: number[][], h: number) =>
  [1, 2, 3, 4].map((i) =>
    curve(
      t.map((k) => [k[0], k[i]]),
      h,
    ),
  );
/** 摆件和树冠的暗部。w 是清晨那一套掺几成 */
export const shadesAt = (h: number, w = dawnAt(h)) =>
  [
    [solidShades, dawnSolid],
    [leafShades, dawnLeaf],
  ].map(([day, low]) => {
    const a = four(day, h);
    if (w <= 0) return a;
    const b = four(low, h);
    return a.map((v, i) => lerp(v, b[i], w));
  });
/** 灯亮了几成：太阳快落山时一点点亮起来，天亮前慢慢灭掉 */
export const lampAt = (h: number) =>
  curve(
    [
      [0, 1],
      [4.8, 1],
      [6.1, 0],
      [17, 0],
      [18.2, 0.42],
      [19.2, 1],
      [24, 1],
    ],
    h,
  );
/** 露珠：天亮到上午 */
export const dewAt = (h: number) =>
  curve(
    [
      [0, 0],
      [5.2, 0],
      [6.1, 1],
      [8, 0.9],
      [9.5, 0],
      [24, 0],
    ],
    h,
  );
/** 大草地白天的蓝天有多蓝 */
export const blueAt = (h: number) =>
  curve(
    [
      [0, 0],
      [6.6, 0],
      [9.2, 1],
      [14.8, 1],
      [17, 0],
      [24, 0],
    ],
    h,
  );
const ratio = (a: T.Color, b: T.Color) => new T.Color(a.r / b.r, a.g / b.g, a.b / b.b),
  NOON = keys.find((k) => k.h === 12)!,
  noon = { sun: col(NOON.sunC), sky: col(NOON.skyC), bounce: col(NOON.bounce) };
/** 只留偏色：亮度折成 1 */
const level = (c: T.Color) => c.multiplyScalar(1 / (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722));
const along = (path: number[][], h: number, noonA: number, noonE: number) => {
  const p = path.map(([t, a, e]) => (Number.isNaN(a) ? [t, noonA, noonE] : [t, a, e]));
  if (h <= p[0][0]) return p[0];
  for (let i = 1; i < p.length; i++)
    if (h <= p[i][0]) {
      const t = (h - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
      return [h, lerp(p[i - 1][1], p[i][1], t), lerp(p[i - 1][2], p[i][2], t)];
    }
  return p[p.length - 1];
};
/** 太阳、月亮这一刻在哪个方位，度。落下去以后就停在落下去的那一处 */
export const wayAt = (h: number, moon: boolean) =>
  moon ? along(moonPath, h < 12 ? h + 24 : h, 0, 0)[1] - MOON_ASIDE : along(sunPath, h, 0, 0)[1];
/** 一张表里的每一样，各自连成一条线 */
const lines = (all: Key[]) => {
  const { num, ink, trio } = tracks(all);
  return {
    sun: num((k) => k.sun),
    amb: num((k) => k.amb),
    shadow: num((k) => k.shadow),
    expo: num((k) => k.expo),
    sat: num((k) => k.sat),
    dye: num((k) => k.dye),
    keep: num((k) => k.keep),
    root: num((k) => k.root),
    thick: num((k) => k.thick),
    shine: num((k) => k.shine),
    fly: num((k) => k.fly),
    sunC: ink((k) => k.sunC),
    skyC: ink((k) => k.skyC),
    bounce: ink((k) => k.bounce),
    top: ink((k) => k.top),
    mid: ink((k) => k.mid),
    low: ink((k) => k.low),
    shade: ink((k) => k.shade),
    air: ink((k) => k.air),
    glow: ink((k) => k.glow),
    dark: trio((k) => k.dark),
    bright: trio((k) => k.bright),
  };
};
const run = lines(keys),
  /** 清晨另有一张表，见 dawn.ts */
  early = lines(dawnKeys),
  extra = tracks(dawnKeys),
  mistInk = extra.ink((k) => k.mist),
  flush = extra.ink((k) => k.flush),
  blaze = extra.num((k) => k.blaze);
/** 正午那一条，颜色先换算好 */
let noonWas = -1,
  noonMade: ReturnType<typeof noonInks>;
const noonInks = (punch: number) => {
  const k = noonKey(punch);
  return {
    ...k,
    ...(Object.fromEntries(
      (["sunC", "skyC", "bounce", "top", "mid", "low", "shade", "air", "glow"] as const).map((c) => [
        c,
        col(k[c]),
      ]),
    ) as Record<"sunC" | "skyC" | "bounce" | "top" | "mid" | "low" | "shade" | "air" | "glow", T.Color>),
    dark: new T.Vector3(...k.dark),
    bright: new T.Vector3(...k.bright),
  };
};
const noonLines = (punch: number) => {
  if (punch !== noonWas) {
    noonWas = punch;
    noonMade = noonInks(punch);
  }
  return noonMade;
};
/** 某一刻的光和天。sunC、skyC、bounce 是“比正午偏了多少” */
export type Air = {
  hour: number;
  who: Who;
  moon: boolean;
  /** 默认光掺了几成 */ plain: number;
  /** 天蓝到中午的几成 */ noon: number;
  /** 太阳有多高：0 是四十来度以下，影子一直软；到 1 影子的边才最清楚 */ high: number;
  dir: T.Vector3;
  sun: number;
  amb: number;
  shadow: number;
  expo: number;
  sunC: T.Color;
  skyC: T.Color;
  bounce: T.Color;
  top: T.Color;
  mid: T.Color;
  low: T.Color;
  dark: T.Vector3;
  bright: T.Vector3;
  sat: number;
  /** 暗部染的颜色，亮度折成 1 */ shade: T.Color;
  dye: number;
  keep: number;
  root: number;
  air: T.Color;
  thick: number;
  glow: T.Color;
  shine: number;
  fly: number;
  night: number;
  /** 是清晨的几成，下面几样只有清晨才用 */ dawn: number;
  mist: T.Color;
  flush: T.Color;
  blaze: number;
  /** 影子的边比平常软几倍 */ melt: number;
};
/** 太阳和月亮在这两个时刻换班 */
const DAWN = 5,
  DUSK = 18.9,
  whole = (hour: number) => ((hour % 24) + 24) % 24;
export const isMoon = (hour: number) => {
  const h = whole(hour);
  return h > DUSK || h < DAWN;
};
/** 离换班还远就是 1；快到了自己先暗下去，到换班那一刻正好是 0，这时换方向就看不出来。只有换班前后这一小段变，别的时辰不动。
 *  日落以后月光要一个钟头才亮足：中间那一段没有影子，全靠余晖和天光 */
export const nearTurn = (hour: number) => {
  const h = whole(hour),
    [from, long] =
      h < DAWN ? [DAWN - h, 0.55] : h < 12 ? [h - DAWN, 0.7] : h <= DUSK ? [DUSK - h, 0.5] : [h - DUSK, 1];
  return Math.min(1, from / long);
};
/** 天上这会儿归谁管：太阳、月亮，还是默认光（day.plain，哪个钟点都一样） */
export type Who = "sun" | "moon" | "plain";
export const whoAt = (hour: number, plain = false): Who => (plain ? "plain" : isMoon(hour) ? "moon" : "sun");
export type AirAsk = {
  /** 换班要一小会儿，不全由钟点定，见 mood.ts */ who?: Who;
  /** 默认光掺几成：开关它的时候两套光之间化过去，钟点留在原处 */ plain?: number;
  /** 清晨那一套掺几成 */ dawn?: number;
  /** 正午太阳多高（度）、亮处和影子差多少 */ peak?: number;
  punch?: number;
};
export const airAt = (
  hour: number,
  angle: number,
  { who = whoAt(hour), plain = who === "plain" ? 1 : 0, dawn = 1, peak = 68, punch = 1 }: AirAsk = {},
): Air => {
  /* 默认光就是 day.ts 里 12 点那一条，一个数都不改 */
  const h = plain >= 1 ? 12 : whole(hour),
    moon = who === "moon",
    w = plain >= 1 ? 0 : dawnAt(h) * dawn,
    m = plain >= 1 ? 0 : noonAt(h),
    b = plain >= 1 ? 0 : blueNoon(h),
    top = noonLines(punch);
  const rad = (angle * Math.PI) / 180,
    n = new T.Vector3(-Math.cos(rad) * 5, Math.sin(rad) * 5, 2).normalize(),
    na = (Math.atan2(n.z, n.x) * 180) / Math.PI,
    ne = (Math.asin(n.y) * 180) / Math.PI;
  let [, a, e] = moon
    ? along(moonPath, h < 12 ? h + 24 : h, na, ne)
    : along(sunPath, who === "plain" ? 12 : h, na, ne);
  if (who === "sun") [a, e] = noonPath(h, [a, e], peak);
  const az = (a * Math.PI) / 180,
    el = (e * Math.PI) / 180;
  const dusk =
      h < 12
        ? 1 - soft(Math.min(1, Math.max(0, (h - 4.3) / 1.2)))
        : soft(Math.min(1, Math.max(0, (h - 18.85) / 1.6))),
    night = dusk * (1 - plain),
    N = (
      k: "sun" | "amb" | "shadow" | "expo" | "sat" | "dye" | "keep" | "root" | "thick" | "shine" | "fly",
    ) => {
      let v = run[k](h);
      if (w > 0) v = lerp(v, early[k](h), w);
      if (m > 0) v = lerp(v, top[k], m);
      return plain > 0 && plain < 1 ? lerp(v, NOON[k], plain) : v;
    },
    C = (k: "sunC" | "skyC" | "bounce" | "top" | "mid" | "low" | "shade" | "air" | "glow") => {
      const v = run[k](h),
        much = k === "top" || k === "mid" || k === "low" ? b : m;
      if (w > 0) v.lerp(early[k](h), w);
      if (much > 0) v.lerp(top[k], much);
      return plain > 0 && plain < 1 ? v.lerp(col(NOON[k]), plain) : v;
    },
    V = (k: "dark" | "bright") => {
      const v = run[k](h);
      if (w > 0) v.lerp(early[k](h), w);
      if (m > 0) v.lerp(top[k], m);
      return plain > 0 && plain < 1 ? v.lerp(new T.Vector3(...NOON[k]), plain) : v;
    };
  return {
    hour: h,
    who,
    moon,
    plain,
    noon: b * (1 - plain),
    /* 月亮也有四十多度高，可夜里的影子一直是软的 */ high: who === "sun" ? highAt(e) * (1 - plain) : 0,
    dir: new T.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)),
    sun: moon ? curve(moonGlow, h < 12 ? h + 24 : h) : N("sun"),
    amb: N("amb"),
    shadow: N("shadow"),
    expo: N("expo"),
    sunC: ratio(moon ? col(MOON) : C("sunC"), noon.sun),
    skyC: ratio(C("skyC"), noon.sky),
    bounce: ratio(C("bounce"), noon.bounce),
    top: C("top"),
    mid: C("mid"),
    low: C("low"),
    dark: V("dark"),
    bright: V("bright"),
    sat: N("sat"),
    shade: level(C("shade")),
    dye: N("dye"),
    keep: N("keep"),
    root: N("root"),
    air: C("air"),
    thick: N("thick"),
    /* 月亮刚上来时，它那边的空气是月光的颜色，不能还是落日的红 */
    glow: moon ? col(NIGHT.glow) : C("glow"),
    shine: moon ? NIGHT.shine : N("shine"),
    fly: N("fly"),
    night,
    dawn: w * (1 - plain),
    mist: mistInk(h),
    flush: flush(h),
    blaze: blaze(h),
    melt: lerp(1, MELT, w * (1 - plain)),
  };
};

/** 正午太阳的颜色，天上那个太阳照它来画 */
export const noonSun = () => noon.sun.clone();

/* ---------- 色调：在最后一步调味，都能连续变 ---------- */
type Look = { dark: number[]; bright: number[]; sat: number; con: number; vib: number; lift: number };
export const looks: Record<string, Look> = {
  plain: { dark: [1, 1, 1], bright: [1, 1, 1], sat: 1, con: 1, vib: 0, lift: 0 },
  clear: {
    dark: [0.99, 1.01, 1.05],
    bright: [1.005, 1.01, 1.015],
    sat: 1.02,
    con: 1.05,
    vib: 0.22,
    lift: 0.004,
  },
  film: {
    dark: [0.92, 1.02, 1.08],
    bright: [1.06, 1.01, 0.93],
    sat: 0.93,
    con: 1.14,
    vib: 0.06,
    lift: 0.012,
  },
  water: {
    dark: [1.05, 1.02, 1.1],
    bright: [1.02, 1.01, 0.99],
    sat: 0.86,
    con: 0.84,
    vib: 0.12,
    lift: 0.035,
  },
  sunny: {
    dark: [1.02, 0.98, 1.03],
    bright: [1.09, 1.025, 0.88],
    sat: 1.05,
    con: 1.03,
    vib: 0.12,
    lift: 0.002,
  },
};
