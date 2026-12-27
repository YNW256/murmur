import type { Knob } from "../../engine/things/types";

/* 写旋钮的几样简写：尺寸、几个、几选一、颜色。小东西不分部位，参数卡上都归在“整体”那一格 */

/** 一段长度，米。roam 是每件从几到几 */
export const metres = (
  key: string,
  name: string,
  [min, max]: [number, number],
  at: number,
  roam?: [number, number],
  step = 0.01,
): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step,
  at,
  u: "米",
  d: 2,
  roam,
  zone: "whole",
});
/** 一个没有单位的数 */
export const dial = (
  key: string,
  name: string,
  [min, max]: [number, number],
  at: number,
  roam?: [number, number],
  step = 0.05,
): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step,
  at,
  d: 2,
  roam,
  zone: "whole",
});
/** 几个 */
export const count = (
  key: string,
  name: string,
  [min, max]: [number, number],
  at: number,
  roam?: [number, number],
): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step: 1,
  at,
  d: 0,
  roam,
  zone: "whole",
});
/** 几选一。第一样是平常的；roam 不写就是每样都会抽到 */
export const pick = <K extends string>(
  key: string,
  name: string,
  options: Record<K, string>,
  roam?: K[] | false,
): Knob => {
  const all = Object.entries(options) as [K, string][];
  return {
    t: "sel",
    key,
    name,
    at: all[0][0],
    options: all,
    roam: roam === false ? undefined : (roam ?? all.map((o) => o[0])),
    zone: "whole",
  };
};
/** 一种颜色。第一个是平常的；tie 一样的几种颜色一起换 */
export const hue = (key: string, name: string, roam: string[], tie?: string): Knob => ({
  t: "col",
  key,
  name,
  at: roam[0],
  roam,
  tie,
  zone: "whole",
});
