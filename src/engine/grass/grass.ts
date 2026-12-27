import * as T from "three";
import type { ClumpSet, GrassSet, GroundSet } from "../params";
import { PLOT } from "../plot";
import type { Field } from "../ground/field";
import { createInk, inkAt } from "../ground/pigments";
import { createLeaf, type WindSettings } from "../material/leaf";
import { DRAWN } from "../material/shared";
import type { Batch, Write } from "../motion/flock";
import type { Land } from "../land";
import { createThinning, type Avoid } from "./avoid";
import { bladeGeometry } from "./blade";
import { createClumps } from "./clumps";
import { drain } from "../motion/slices";
import { bladesIn, layingGrass, roomFor, type Blade } from "./layout";
import { Sward } from "./sward";

/** 一整套可以整个换掉的东西。dispose 要等旧的那批缩完再叫 */
export type Bunch = { batches: Batch[]; dispose(): void };

export const windOf = (s: GrassSet, amplitude = s.wind, top = 0.92): WindSettings => ({
  top,
  amplitude,
  direction: s.windDirection,
  length: s.windLength,
  width: s.windWidth,
  gust: s.windGust,
  turbulence: s.windTurbulence,
});
export const softOf = (s: GrassSet) => 1 - (1 - s.softLight) * s.leafLightVariation;
/** 中间那块地上的东西都在这个球里，看不见时整批跳过。留出风和倒伏的余量 */
export const plotSphere = () => new T.Sphere(new T.Vector3(), Math.hypot(PLOT.width, PLOT.depth) / 2 + 1);

/** 一批实例。room 是一共留多少位置，后面空着的给笔刷用 */
export const instance = (
  geometry: T.BufferGeometry,
  leaf: ReturnType<typeof createLeaf>,
  count: number,
  name: string,
  room = count,
) => {
  const m = new T.InstancedMesh(geometry, leaf.material, Math.max(1, room, count));
  m.count = count;
  m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
  m.customDepthMaterial = leaf.depth;
  m.name = name;
  m.receiveShadow = true;
  m.renderOrder = DRAWN.plants;
  m.boundingSphere = plotSphere();
  return m;
};

export type GrassInput = {
  settings: GrassSet;
  /** 偏色以后的草叶颜色 */ leaves: GroundSet;
  /** 色场：哪里长草、多高、什么色调 */ cover: Field;
  avoid: Avoid;
  clump: ClumpSet;
  land: Land;
  /** 已经问好的整块地，给了就不用再问一遍 */ asked?: Blade[];
};
/** 一格一格地问：这里长哪几片、每一片长什么样。整片重造和笔刷用的是同一个 */
export const createSower = (i: GrassInput) => {
  const s = i.settings,
    thin = createThinning(i.avoid),
    ink = createInk(i.leaves),
    under = inkAt(i.cover, i.leaves),
    clump = i.clump.amount > 0 ? createClumps(i.clump, s, i.cover) : undefined,
    up = new T.Vector3(0, 1, 0),
    right = new T.Vector3(1, 0, 0),
    at = new T.Vector3(),
    big = new T.Vector3(),
    turn = new T.Quaternion(),
    lean = new T.Quaternion(),
    m = new T.Matrix4(),
    c = new T.Color();
  return {
    all: () => thin(i.asked ?? drain(layingGrass(s, i.cover))),
    cell: (row: number, col: number) => thin(bladesIn(s, i.cover, row, col)),
    write:
      (b: Blade): Write =>
      (matrix, colour, flat, k) => {
        const own = clump?.(b),
          w = s.height * b.width;
        turn.setFromAxisAngle(up, b.yaw).multiply(lean.setFromAxisAngle(right, b.tilt));
        big.set(w, s.height * b.size * (own?.grow ?? 1), w);
        m.compose(at.set(b.x, 0.001, b.z), turn, big).toArray(matrix, k * 16);
        ink(own?.tone ?? b.tone, c).toArray(colour, k * 3);
        /* “一片一色”用的是脚下地面的颜色 */
        if (flat) (own ? c : under(b.x, b.z, c)).toArray(flat, k * 3);
        i.land.seatOne(matrix, colour, flat, k);
      },
  };
};
export type Sower = ReturnType<typeof createSower>;

/** 中间那块地的草：里面的一片一片长，边上的三片一簇 */
export const buildGrass = (i: GrassInput): Bunch & { batches: [inner: Batch, edge: Batch] } => {
  const s = i.settings,
    sower = createSower(i),
    all = sower.all(),
    room = roomFor(s),
    leaf = createLeaf({ kind: "blade", wind: windOf(s), soft: softOf(s) }),
    swards: Sward[] = [];
  const make = (edge: boolean): Batch => {
    const list = all.filter((b) => b.edge === edge),
      mesh = instance(
        bladeGeometry(s, edge),
        leaf,
        list.length,
        edge ? "grass-edge" : "grass",
        edge ? room.edge : room.inner,
      ),
      size = mesh.instanceMatrix.count,
      flat = new T.InstancedBufferAttribute(new Float32Array(size * 3), 3),
      ids = new Int32Array(size);
    mesh.geometry.setAttribute("aFlatInk", flat);
    list.forEach((b, k) => {
      ids[k] = b.id;
      sower.write(b)(
        mesh.instanceMatrix.array as Float32Array,
        mesh.instanceColor!.array as Float32Array,
        flat.array as Float32Array,
        k,
      );
    });
    const batch = { mesh, ids, kind: "grass" };
    swards.push(new Sward(batch, s, edge));
    return batch;
  };
  const batches: [Batch, Batch] = [make(false), make(true)];
  return {
    batches,
    dispose() {
      for (const w of swards) w.dispose();
      for (const b of batches) {
        b.mesh.geometry.dispose();
        b.mesh.dispose();
      }
      leaf.material.dispose();
      leaf.depth.dispose();
    },
  };
};
