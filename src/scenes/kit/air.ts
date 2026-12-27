/** 时辰、季节、天气、远处的林子、整套颜色 */
import { PALETTES, paletteOf } from "../../app/palettes";
import type { Plan } from "./plan";

export type Air = {
  /** 几点。招牌是第一个，别的种子从里头挑，再前后差一刻钟 */ hours: number[];
  cloud?: boolean;
  mist?: number;
  flies?: number;
  /** 雨、飘雪下多大 */ rain?: number;
  falling?: number;
  /** 积雪、秋意几成 */ snow?: number;
  autumn?: number;
  /** 别的种子里几成会碰上一场小雨，不写是一成；0 是从不 */ shower?: number;
  /** 整套颜色：招牌是第一个，"" 是原味 */ dress?: string[];
  /** 草坡上自己长的树林、石头 */ woods?: number;
  trees?: string | string[];
  rocks?: number;
  blooms?: number;
};
const two = (v: number) => Math.round(v * 100) / 100,
  unit = (v: number) => Math.min(1, Math.max(0, two(v)));
export const air = (s: Plan, a: Air) => {
  const d = s.doc,
    hour = s.about(s.turn(a.hours), 0.35);
  d.day.time = two(hour);
  const cloudy = a.cloud ?? s.wide;
  d.scene.cloud = s.still ? cloudy : cloudy && s.odds(0.8);
  if (a.mist !== undefined) d.day.mist = unit(s.about(a.mist, 0.12));
  if (a.flies !== undefined) d.day.flies = a.flies;
  if (a.rain) d.weather.rain = unit(s.about(a.rain, 0.15));
  if (a.falling) d.weather.snow = unit(s.about(a.falling, 0.15));
  if (a.autumn) d.look.autumn = unit(s.about(a.autumn, 0.1));
  if (a.snow) {
    d.look.snow = unit(s.about(a.snow, 0.08));
    d.day.flies = 0;
  }
  const shower = s.odds(a.shower ?? 0.1);
  if (!s.still && shower && !a.rain && !a.snow && hour > 7) d.weather.rain = two(s.of(0.3, 0.6));
  const suit = s.turn(a.dress ?? [""]);
  if (suit) Object.assign(d.kit, paletteOf(PALETTES.find((p) => p.id === suit) ?? PALETTES[0]));
  if (s.wide) {
    d.area.woods = unit(s.about(a.woods ?? 0.45, 0.12));
    d.area.rocks = unit(s.about(a.rocks ?? 0.2, 0.08));
    const kinds = typeof a.trees === "string" ? [a.trees] : (a.trees ?? ["mixed"]);
    d.area.trees = s.turn(kinds);
    if (a.blooms !== undefined) d.area.blooms = a.blooms;
  }
};
