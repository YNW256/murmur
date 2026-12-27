import type { PlantSet } from "../params";
import { hash, valueNoise } from "../random";
import { plantRadius, plantVisible, type Plant } from "../plants/layout";
import type { Foot } from "../things/types";
import type { Blade } from "./layout";

type Root = { x: number; z: number; yaw: number; radius: number };
export type Avoid = {
  roots: Root[];
  strength: number;
  shorten: number;
};
/** 花和灌木脚下，草要让出多大一圈。灌木是摆件，只有它们的脚上写着 leafy */
export const avoidFor = (s: PlantSet, plants: Plant[], feet: Foot[] = []): Avoid => ({
  strength: s.avoidance ? s.avoidStrength : 0,
  shorten: s.avoidance ? s.avoidShorten : 0,
  roots: s.avoidance
    ? [
        ...plants
          .filter((p) => plantVisible(p.kind, s))
          .map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, radius: plantRadius(p, s) * s.avoidRadius })),
        ...feet.flatMap(({ x, z, yaw = 0, leafy }) =>
          leafy ? [{ x, z, yaw, radius: leafy * s.avoidRadius }] : [],
        ),
      ]
    : [],
});
/** 这一棵让出来的一圈，最远到哪 */
export const REACH = 1.12;
const TILE = 0.3,
  tileId = (i: number, j: number) => (i + 512) * 1024 + j + 512;
/** 靠近植物的草拔掉一些，剩下的矮一点。一簇三片同进退 */
export const createThinning = (a: Avoid) => {
  /* 花一多，每片草都问一遍所有的花就太慢，先按位置分好格 */
  const tiles = new Map<number, Root[]>();
  for (const p of a.roots) {
    const r = p.radius * REACH;
    for (let i = Math.floor((p.x - r) / TILE); i <= (p.x + r) / TILE; i++)
      for (let j = Math.floor((p.z - r) / TILE); j <= (p.z + r) / TILE; j++) {
        const k = tileId(i, j),
          l = tiles.get(k);
        if (l) l.push(p);
        else tiles.set(k, [p]);
      }
  }
  /** 离得最近的那棵说了算，不累加，免得几棵挤在一起秃一大块 */
  const weightAt = (x: number, z: number) => {
    let most = 0;
    for (const p of tiles.get(tileId(Math.floor(x / TILE), Math.floor(z / TILE))) ?? []) {
      const dx = x - p.x,
        dz = z - p.z;
      if (Math.hypot(dx, dz) > p.radius * REACH) continue;
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        ragged = 0.92 + valueNoise(x * 8, z * 8, 971) * 0.2,
        far = Math.hypot((dx * c + dz * s) / p.radius, (-dx * s + dz * c) / (p.radius * 0.82)) / ragged,
        t = Math.min(1, Math.max(0, (far - 0.1) / 0.9));
      most = Math.max(most, 1 - t * t * (3 - 2 * t));
    }
    return most;
  };
  return (blades: Blade[]): Blade[] =>
    !a.roots.length || (!a.strength && !a.shorten)
      ? blades
      : blades.flatMap((b) => {
          const w = weightAt(b.x, b.z);
          if (hash(Math.floor(b.id / 3), 317, 119) < w * a.strength) return [];
          return [w ? { ...b, size: b.size * (1 - w * a.shorten) } : b];
        });
};
