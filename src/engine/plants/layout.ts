import type { GrassSet, GroundSet, PaintSet, PlantSet } from "../params";
import { planted } from "../paint/planting";
import { STUDY, toU, toV } from "../plot";
import { hash } from "../random";
import { outsideFeet } from "../things/feet";
import type { Foot } from "../things/types";
import { createField } from "../ground/field";
import { moundAt } from "../grass/layout";

export type PlantKind = "white" | "pink" | "yellow" | "foliage";
export type Plant = {
  id: number;
  kind: PlantKind;
  x: number;
  z: number;
  size: number;
  yaw: number;
  tilt: number;
  tint: number;
};
/* 花丛的位置是摆出来的，丛里面每一朵长在哪是算出来的 */
const ZONES = [
  { id: 0, x: -0.8, z: 0.23, radius: 0.34, kind: "white", flowers: 5, foliage: 2 },
  { id: 1, x: 0.66, z: -0.24, radius: 0.3, kind: "pink", flowers: 5, foliage: 2 },
  { id: 2, x: -0.22, z: -0.6, radius: 0.17, kind: "yellow", flowers: 2, foliage: 2 },
] as const;
/** 中间那块地上，留给一丛灌木的地方，花不往这儿长。灌木自己是摆件，见 app/wild.ts */
export const NOOK = { x: 1.1, z: -0.55, yaw: 0.5, room: 0.532 };

export const plantVisible = (kind: PlantKind, s: PlantSet) => (kind === "foliage" ? s.foliage : s.flowers);
/** 这棵植物的叶子铺开多大 */
export const plantRadius = (p: Plant, s: PlantSet) =>
  p.size * (p.kind === "foliage" ? 0.7 : 0.5 * s.leafSize);

/** 中间那块地本来就有的植物。候选位置固定，加多数量时原来的不会挪 */
export const wildPlants = (s: PlantSet, ground: GroundSet, grass: GrassSet): Plant[] => {
  const field = createField(ground),
    out: Plant[] = [];
  /* 这里的草本来有多高：花更愿意长在草矮的地方 */
  const grassAt = (x: number, z: number) => {
    const { signed } = field.material(toU(x), toV(z)),
      fringe = 0.72 + Math.min(1, Math.max(0, signed) / grass.edgeWidth) * 0.28;
    return grass.height * fringe * moundAt(x + STUDY.width / 2, z + STUDY.depth / 2, grass);
  };
  const root = (zone: (typeof ZONES)[number], r: (salt: number) => number) => {
    let best: { x: number; z: number; far: number; score: number } | undefined;
    for (let n = 0; n < (s.preferShortGrass ? 7 : 1); n++) {
      const far = Math.sqrt(r(n * 2)) * zone.radius * s.clusterSpread,
        a = r(n * 2 + 1) * Math.PI * 2,
        x = zone.x + Math.cos(a) * far,
        z = zone.z + Math.sin(a) * far;
      if (!field.material(toU(x), toV(z)).grass) continue;
      if (Math.hypot(x - NOOK.x, z - NOOK.z) < NOOK.room) continue;
      const score = grassAt(x, z) * (0.98 + r(83 + n) * 0.04);
      if (!best || score < best.score) best = { x, z, far, score };
    }
    return best;
  };
  for (const zone of ZONES)
    for (const foliage of [false, true]) {
      const count = Math.round((foliage ? zone.foliage : zone.flowers) * s.density);
      for (let i = 0; i < count; i++) {
        const id = zone.id * 10000 + (foliage ? 5000 : 0) + i,
          r = (salt: number) => hash(id, salt, s.seed),
          at = root(zone, (salt) => r(1000 + salt));
        if (!at) continue;
        /* 越靠近一丛的中间越高 */
        const middle = 1 - at.far / (zone.radius * s.clusterSpread),
          vary = 1 + (middle * 0.8 - 0.35 + (r(2) - 0.5) * 0.6) * s.sizeVariation;
        out.push({
          id,
          kind: foliage ? "foliage" : zone.kind,
          x: at.x,
          z: at.z,
          size: (foliage ? s.foliageSize : s.height * (zone.kind === "yellow" ? 0.7 : 1)) * vary,
          yaw: r(3) * Math.PI * 2,
          tilt: (r(4) - 0.5) * 0.28,
          tint: 0.94 + r(5) * 0.1,
        });
      }
    }
  return out;
};
/** 本来就有的，去掉被泥土盖住、被橡皮收走的，再加上画上去的 */
export const withDrawn = (wild: Plant[], s: PlantSet, paint: PaintSet, feet: Foot[] = []): Plant[] => {
  if (!paint.strokes) return wild;
  const drawn = planted(paint.strokes),
    free = outsideFeet(feet);
  return [...wild.filter((p) => drawn.spares(p.x, p.z)), ...drawn.plants(s, paint)].filter((p) =>
    free(p.x, p.z),
  );
};
