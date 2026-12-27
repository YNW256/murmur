/**
 * 一天里的云：什么颜色、各有多少、堆多高、拉多长。
 *
 * 颜色都是“往这个颜色靠几成”，底子是云背后的天，所以云总是跟着天走。
 * lit 是泡泡的本色，dim 是往下化开、背着光的一面。白天比天亮；日出前、余晖里比天暗一点，成了剪影：两头各写一套，
 * 中间连着走，就慢慢翻过去。sun 是挨着太阳、月亮的那几团被照成什么颜色。
 */
import * as T from "three";
import { cover, greySky, type Cloudy } from "../weather/overcast";
import { lerp, tracks } from "./track";

type Key = {
  /** 几点 */ h: number;
  lit: string;
  litK: number;
  dim: string;
  dimK: number;
  sun: string;
  sunK: number;
  /** 轮廓光有多亮 */ rim: number;
  /** 各族有几成：天边一圈、云堆、小朵、长条、头顶大朵、薄片 */ many: number[];
  /** 堆多高（1 是平常）、拉多长 */ tall: number;
  long: number;
};
const NIGHT = {
  lit: "#5a83dc",
  litK: 0.3,
  dim: "#2a50b8",
  dimK: 0.3,
  sun: "#a4d0ff",
  sunK: 0.8,
  rim: 0.2,
  many: [0.6, 0.52, 0.12, 0.2, 0.14, 0.3],
  tall: 0.82,
  long: 0.25,
};
const keys: Key[] = [
  { h: 0, ...NIGHT },
  { h: 2.4, ...NIGHT },
  { h: 3.6, ...NIGHT, sunK: 0.55 },
  {
    h: 4.4,
    lit: "#7a86d8",
    litK: 0.36,
    dim: "#5468c4",
    dimK: 0.5,
    sun: "#ffc4cc",
    sunK: 0,
    rim: 0.4,
    many: [0.7, 0.55, 0.15, 0.55, 0.2, 0.45],
    tall: 0.8,
    long: 0.5,
  },
  {
    h: 4.75,
    lit: "#a098de",
    litK: 0.42,
    dim: "#7480d2",
    dimK: 0.52,
    sun: "#ffbcb8",
    sunK: 0.55,
    rim: 0.45,
    many: [0.72, 0.57, 0.17, 0.6, 0.33, 0.45],
    tall: 0.8,
    long: 0.55,
  },
  {
    h: 5.1,
    lit: "#c0b0e2",
    litK: 0.45,
    dim: "#929ade",
    dimK: 0.5,
    sun: "#ffd8c4",
    sunK: 0.75,
    rim: 0.5,
    many: [0.75, 0.6, 0.2, 0.62, 0.3, 0.45],
    tall: 0.8,
    long: 0.55,
  },
  {
    h: 6,
    lit: "#fbe6ea",
    litK: 0.66,
    dim: "#c6cdf0",
    dimK: 0.5,
    sun: "#fff0d4",
    sunK: 0.85,
    rim: 0.75,
    many: [0.75, 0.6, 0.28, 0.5, 0.36, 0.4],
    tall: 0.82,
    long: 0.42,
  },
  {
    h: 8,
    lit: "#fbf8f6",
    litK: 0.62,
    dim: "#d2e4f4",
    dimK: 0.55,
    sun: "#fff8e0",
    sunK: 0.6,
    rim: 0.78,
    many: [0.75, 0.6, 0.5, 0.2, 0.42, 0.2],
    tall: 0.85,
    long: 0.12,
  },
  {
    h: 12,
    lit: "#f2f9fe",
    litK: 0.62,
    dim: "#c4e2f8",
    dimK: 0.6,
    sun: "#ffffff",
    sunK: 0.2,
    rim: 0.78,
    many: [0.8, 0.7, 0.55, 0, 0.5, 0.05],
    tall: 0.95,
    long: 0,
  },
  {
    h: 15.4,
    lit: "#fbfaf4",
    litK: 0.64,
    dim: "#d6e6ee",
    dimK: 0.6,
    sun: "#fffaec",
    sunK: 0.4,
    rim: 0.82,
    many: [0.9, 0.9, 0.4, 0.05, 0.6, 0.05],
    tall: 1.2,
    long: 0,
  },
  {
    h: 17.2,
    lit: "#ffeae4",
    litK: 0.74,
    dim: "#f0bcb8",
    dimK: 0.5,
    sun: "#fff0d8",
    sunK: 0.85,
    rim: 0.9,
    many: [0.9, 0.85, 0.3, 0.35, 0.5, 0.2],
    tall: 1.05,
    long: 0.2,
  },
  {
    h: 18.1,
    lit: "#ffccc4",
    litK: 0.58,
    dim: "#d692b4",
    dimK: 0.52,
    sun: "#ffe8b4",
    sunK: 0.92,
    rim: 0.75,
    many: [0.85, 0.78, 0.22, 0.7, 0.43, 0.4],
    tall: 0.92,
    long: 0.45,
  },
  {
    h: 18.6,
    lit: "#f0a8b4",
    litK: 0.5,
    dim: "#a478b8",
    dimK: 0.55,
    sun: "#ffd09c",
    sunK: 0.9,
    rim: 0.6,
    many: [0.82, 0.76, 0.18, 0.8, 0.38, 0.45],
    tall: 0.88,
    long: 0.55,
  },
  {
    h: 19.2,
    lit: "#a480c4",
    litK: 0.5,
    dim: "#6458b4",
    dimK: 0.55,
    sun: "#ff9c8c",
    sunK: 0.8,
    rim: 0.4,
    many: [0.75, 0.72, 0.15, 0.7, 0.3, 0.45],
    tall: 0.85,
    long: 0.55,
  },
  {
    h: 19.8,
    lit: "#6c70cc",
    litK: 0.4,
    dim: "#4050b4",
    dimK: 0.5,
    sun: "#c890c0",
    sunK: 0,
    rim: 0.36,
    many: [0.7, 0.66, 0.13, 0.55, 0.24, 0.42],
    tall: 0.83,
    long: 0.45,
  },
  {
    h: 20.3,
    lit: "#5c74d2",
    litK: 0.34,
    dim: "#3450b8",
    dimK: 0.42,
    sun: "#9cc4ff",
    sunK: 0.45,
    rim: 0.4,
    many: [0.68, 0.64, 0.12, 0.45, 0.2, 0.4],
    tall: 0.82,
    long: 0.4,
  },
  { h: 21, ...NIGHT },
  { h: 24, ...NIGHT },
];
const { num, ink } = tracks(keys),
  run = {
    lit: ink((k) => k.lit),
    litK: num((k) => k.litK),
    dim: ink((k) => k.dim),
    dimK: num((k) => k.dimK),
    sun: ink((k) => k.sun),
    sunK: num((k) => k.sunK),
    rim: num((k) => k.rim),
    many: [0, 1, 2, 3, 4, 5].map((i) => num((k) => k.many[i])),
    tall: num((k) => k.tall),
    long: num((k) => k.long),
  },
  whole = (h: number) => ((h % 24) + 24) % 24;
/** 天先变，云的亮面跟着，暗面最后：各晚这么几个钟头 */
const LIT_LATE = 0.12,
  DIM_LATE = 0.3;

export type CloudNow = {
  lit: T.Color;
  litK: number;
  dim: T.Color;
  dimK: number;
  sun: T.Color;
  sunK: number;
  rim: number;
  /** 各族有几成，最后一个是阴天的低云 */ many: number[];
  tall: number;
  long: number;
};
/** 这一刻的云。cloudy 是天阴了几成，night 天黑了几成，low 太阳有多低 */
export const cloudsAt = (hour: number, cloudy: Cloudy, night: number, low: number): CloudNow => {
  const h = whole(hour),
    a = whole(h - LIT_LATE),
    b = whole(h - DIM_LATE),
    k = cover(cloudy),
    lit = run.lit(a),
    dim = run.dim(b);
  if (k > 0) {
    /* 阴天的云比天亮一点点，里面几乎没有层次 */
    greySky(lit, cloudy, night, low).lerp(new T.Color(1, 1, 1), 0.12 * k * (1 - night));
    greySky(dim, cloudy, night, low);
  }
  return {
    lit,
    litK: lerp(run.litK(a), 0.62, k),
    dim,
    dimK: lerp(run.dimK(b), 0.5, k),
    /* 亮边也灰下来 */
    sun: run.sun(h).lerp(lit.clone().lerp(new T.Color(1, 1, 1), 0.3), k),
    sunK: run.sunK(h) * (1 - k),
    rim: run.rim(a) * (1 - 0.6 * k),
    /* 低云把天盖住了，后面的少画一些 */
    many: [...run.many.map((f, i) => lerp(f(h), [0.6, 0.3, 0, 0, 0, 0][i], k)), k],
    tall: lerp(run.tall(h), 0.75, k),
    long: lerp(run.long(h), 0.35, k),
  };
};
