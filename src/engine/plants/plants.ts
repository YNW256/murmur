import * as T from "three";
import type { GrassSet, GroundSet, PaintSet, PlantSet } from "../params";
import { PLOT } from "../plot";
import { createLeaf } from "../material/leaf";
import type { Land } from "../land";
import type { Foot } from "../things/types";
import type { Batch, Write } from "../motion/flock";
import { instance, windOf, type Bunch } from "../grass/grass";
import { flowerGeometry, foliageGeometry } from "./flower";
import { plantVisible, wildPlants, withDrawn, type Plant, type PlantKind } from "./layout";

export type PlantBatch = Batch & {
  kind: PlantKind;
  /** 离远了用的网格。只有草坡上的才用得着，见 meadow/blooms.ts */ rough: T.BufferGeometry;
};
export type Plants = Omit<Bunch, "batches"> & {
  batches: PlantBatch[];
  /** 全部植物，草坡上画在外面的也在里面 */ layout: Plant[];
  /** 本来就有的那些，不管后来有没有被擦掉：远处的花丛照它们抄 */ wild: Plant[];
  /** 地块形状变了，重新放到坡上 */ seat(land: Land): void;
  /** 只是显示、投影开关变了，不用重造 */ toggle(s: PlantSet): void;
};
export const KINDS = ["white", "pink", "yellow", "foliage"] as const;
/** 每种至少留多少位置给笔刷。不够了会整片重造一次，再多留一些 */
const ROOM = { white: 460, pink: 460, yellow: 460, foliage: 340 };

const M = new T.Matrix4(),
  AT = new T.Vector3(),
  TURN = new T.Quaternion(),
  TILT = new T.Euler(),
  BIG = new T.Vector3(),
  INK = new T.Color();
/** 一棵植物还没放到坡上时的位置和颜色 */
export const writePlant = (p: Plant, matrix: Float32Array, colour: Float32Array, k: number) => {
  M.compose(
    AT.set(p.x, 0.002, p.z),
    TURN.setFromEuler(TILT.set(p.tilt, p.yaw, p.tilt * 0.6)),
    BIG.setScalar(p.size),
  ).toArray(matrix, k * 16);
  INK.setScalar(p.tint).toArray(colour, k * 3);
};
export const placePlant =
  (p: Plant, land: Land): Write =>
  (matrix, colour, _, k) => {
    writePlant(p, matrix, colour, k);
    land.seatOne(matrix, colour, undefined, k, 0.5, 0.2);
  };
/** 在中间那块地上，不在外面 */
export const onPlot = (p: { x: number; z: number }) =>
  Math.abs(p.x) <= PLOT.width / 2 && Math.abs(p.z) <= PLOT.depth / 2;

/** 花和圆叶小草 */
export const buildPlants = (
  s: PlantSet,
  ground: GroundSet,
  grass: GrassSet,
  paint: PaintSet,
  land: Land,
  feet: Foot[] = [],
): Plants => {
  const wild = paint.base === "bare" ? [] : wildPlants(s, ground, grass),
    layout = withDrawn(wild, s, paint, feet),
    trash: { dispose(): void }[] = [];
  const batches = KINDS.map((kind): PlantBatch => {
    const list = layout.filter((p) => p.kind === kind && onPlot(p)),
      flower = kind !== "foliage" ? flowerGeometry(s, kind) : undefined,
      geometry = flower?.geometry ?? foliageGeometry(s),
      rough = kind !== "foliage" ? flowerGeometry(s, kind, true).geometry : foliageGeometry(s, true),
      leaf = createLeaf({
        kind: flower ? "flower" : "foliage",
        wind: windOf(grass, grass.wind * s.windResponse, flower ? 1 : 0.7),
        soft: s.softLight,
        shadowLimit: s.shadowFilter,
        head: flower?.head,
      }),
      mesh = instance(geometry, leaf, list.length, kind, Math.ceil(list.length * 1.5) + ROOM[kind]),
      ids = new Float64Array(mesh.instanceMatrix.count);
    list.forEach((p, k) => {
      ids[k] = p.id;
      placePlant(p, land)(
        mesh.instanceMatrix.array as Float32Array,
        mesh.instanceColor!.array as Float32Array,
        undefined,
        k,
      );
    });
    trash.push(geometry, rough, leaf.material, leaf.depth, mesh);
    return { mesh, kind, ids, rough };
  });
  const plants: Plants = {
    batches,
    layout,
    wild,
    seat(land) {
      const at = new Map(plants.layout.map((p) => [p.id, p]));
      for (const { mesh, ids } of batches) {
        for (let k = 0; k < mesh.count; k++)
          placePlant(at.get(ids[k])!, land)(
            mesh.instanceMatrix.array as Float32Array,
            mesh.instanceColor!.array as Float32Array,
            undefined,
            k,
          );
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      }
    },
    toggle(set) {
      for (const { mesh, kind } of batches) {
        mesh.visible = plantVisible(kind, set);
        mesh.castShadow = set.shadows;
      }
    },
    dispose() {
      for (const t of trash) t.dispose();
    },
  };
  plants.toggle(s);
  return plants;
};
