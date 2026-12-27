import type { GroundSet } from "../params";
import { valueNoise } from "../random";

/** 色场：地面颜料、草的位置和颜色都来问它，所以永远对得上。坐标是 24×16 的格子，换算见 plot.ts */
export type Field = {
  /** 这一点有没有草。distance 离草皮边界多远（往里为正），signed 再加上边界的碎 */
  material(u: number, v: number): { grass: boolean; signed: number; distance: number };
  /** 地面这里是不是草色。画得稀的地方，比草长的地方大一圈；别处和 material 一样 */
  green(u: number, v: number): boolean;
  /** 成片的色调：负的偏深，正的偏浅 */
  tone(u: number, v: number): number;
  /** 外沿垂下去的草，从这一点长不长。low 是已经过了沿口。没有就和 material 一样 */
  hangs?(u: number, v: number, low: boolean): boolean;
  /** 路、水从这里一直铺出地块去 */
  crosses?(u: number, v: number): boolean;
  /** 这里有东西的脚占着：石头、树，路和水也算 */
  trod?(u: number, v: number): boolean;
  /** 草在这里要拔掉多少，只留几成：刷了小草的地方让给小草。没有就是一根不拔 */
  thin?(u: number, v: number): number;
  /** 草在这里要长高几倍，1 是不变 */
  lift(u: number, v: number): number;
  /** 边界上的碎：正的往外长，负的往里缺 */
  broken(u: number, v: number): number;
  /** 更细一层，给地面的笔触用 */
  grain(u: number, v: number): number;
};
/** 外沿的垂草从 (u, v) 长不长 */
export const drapes = (f: Field, u: number, v: number, low: boolean) =>
  f.hangs ? f.hangs(u, v, low) : f.material(u, v).grass;
export const createField = (g: GroundSet): Field => {
  const noise = (x: number, y: number, salt: number) => valueNoise(x, y, g.seed + salt) * 2 - 1,
    broken = (x: number, y: number) =>
      noise(x * 0.95, y * 0.95, 3) * 0.9 +
      noise(x * 2.8, y * 2.8, 4) * 0.45 +
      noise(x * 6.5, y * 6.5, 9) * 0.3;
  const field: Field = {
    broken,
    lift: () => 1,
    green: (x, y) => field.material(x, y).grass,
    material(x, y) {
      const warpX = noise(x * 0.17, y * 0.17, 1) * 1.8 * g.edgeRoughness,
        warpY = noise(x * 0.17, y * 0.17, 2) * 1.5 * g.edgeRoughness,
        distance = (1 - Math.hypot((x + warpX - 9) / 11.3, (y + warpY - 6.1) / 6.5)) * 5 + g.coverage,
        signed = distance + broken(x, y) * g.edgeWidth;
      return { grass: signed >= 0, signed, distance };
    },
    tone(x, y) {
      const s = g.patchScale,
        warp = noise(x * 0.24, y * 0.24, 5) * 1.2,
        broad = noise(((x + warp) * 0.24) / s, (y * 0.24) / s, 6),
        middle = noise((x * 0.9) / s, (y * 0.9) / s, 7);
      return (broad * 1.2 + middle * 0.25) * g.patchContrast;
    },
    grain: (x, y) => noise(x * 2.5, y * 2.5, 8),
  };
  return field;
};
/** 整块铺满草。只换覆盖范围，色场照旧 */
export const fullField = (g: GroundSet): Field => ({
  ...createField(g),
  green: () => true,
  material: () => ({ grass: true, signed: 9, distance: 9 }),
});
/** 全是泥土，画地块侧面用 */
export const bareField = (g: GroundSet): Field => ({
  ...createField(g),
  green: () => false,
  material: () => ({ grass: false, signed: -9, distance: -9 }),
});
