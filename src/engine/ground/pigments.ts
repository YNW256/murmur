import * as T from "three";
import type { ColourSet, GroundSet } from "../params";
import { toU, toV } from "../plot";
import type { Field } from "./field";

const shift = (hex: string, hue: number, saturation: number, lightness: number) => {
  const c = new T.Color(hex),
    o = { h: 0, s: 0, l: 0 };
  c.getHSL(o, T.SRGBColorSpace);
  c.setHSL(
    o.h + hue / 360,
    Math.min(1, o.s * saturation),
    Math.max(0, Math.min(1, o.l + lightness)),
    T.SRGBColorSpace,
  );
  return `#${c.getHexString(T.SRGBColorSpace)}`;
};
/** 偏色以后的两套颜色：surface 给地面，leaves 给草叶 */
export const pigments = (g: GroundSet, c: ColourSet) => {
  const surface = { ...g },
    leaves = { ...g };
  for (const k of ["grass", "grassDark", "grassLight"] as const) {
    surface[k] = shift(g[k], c.grassHue, c.grassSaturation, c.grassLightness);
    leaves[k] = shift(surface[k], c.leafHue, 1, 0);
  }
  surface.soil = shift(g.soil, c.soilHue, c.soilSaturation, c.soilLightness);
  return { surface, leaves };
};
/** 色调换成颜色：0 是主色，负的往深色走，正的往浅色走 */
export const createInk = (g: GroundSet) => {
  const main = new T.Color(g.grass),
    dark = new T.Color(g.grassDark),
    light = new T.Color(g.grassLight);
  return (tone: number, out: T.Color) =>
    out.copy(main).lerp(tone < 0 ? dark : light, Math.min(1, Math.abs(tone)));
};
/** 地面在某一点的草色 */
export const inkAt = (field: Field, g: GroundSet) => {
  const ink = createInk(g);
  return (x: number, z: number, out: T.Color) => ink(field.tone(toU(x), toV(z)), out);
};
