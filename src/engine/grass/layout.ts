import type { GrassSet } from "../params";
import { FRAME, PLOT, STUDY } from "../plot";
import { hash, valueNoise } from "../random";
import type { Field } from "../ground/field";

export type Blade = {
  id: number;
  x: number;
  z: number;
  yaw: number;
  tilt: number;
  size: number;
  width: number;
  tone: number;
  /** 长在草皮边上，三片一簇 */ edge: boolean;
};
/**
 * 哪一格长几片、每一片什么样，只看这几个数。草多高、多宽、弯不弯、风多大，是照着它画的时候才用的：
 * 拖那些滑块时，整块地不用再问一遍（garden.ts 的 asked）
 */
export const ASKS = [
  "seed",
  "density",
  "edgeWidth",
  "strays",
  "spread",
  "heightRandom",
  "heightPatchScale",
  "heightPatchStrength",
  "colorVariation",
  "colorJitter",
] as const;
type Asks = Pick<GrassSet, (typeof ASKS)[number]>;
/** 成片的高矮，围绕 1 上下。坐标是米，和密度无关 */
export const moundAt = (x: number, z: number, s: Asks) => {
  const u = x / s.heightPatchScale,
    v = z / s.heightPatchScale,
    broad = valueNoise(u, v, s.seed + 41),
    detail = valueNoise(u * 2, v * 2, s.seed + 83);
  return 2 ** (((broad * 0.8 + detail * 0.2) * 2 - 1) * s.heightPatchStrength);
};
const COLS = 102,
  ROWS = 68,
  /** 样片外面还要多铺几格，才盖得满整块地 */
  OUT_X = (PLOT.width / STUDY.width - 1) * (COLS / 2),
  OUT_Z = (PLOT.depth / STUDY.depth - 1) * (ROWS / 2);
/** 能长草的格子，一格 3.5 厘米 */
export const CELLS = {
  row0: Math.floor(-OUT_Z),
  row1: Math.ceil(ROWS + OUT_Z),
  col0: Math.floor(-OUT_X),
  col1: Math.ceil(COLS + OUT_X),
  /** 地上的一点在第几格 */
  col: (x: number) => (x / STUDY.width + 0.5) * COLS,
  row: (z: number) => (z / STUDY.depth + 0.5) * ROWS,
};
/** 这一格的编号，草的编号是它乘三再加第几片 */
export const cellId = (row: number, col: number) =>
  row >= 0 && row < ROWS && col >= 0 && col < COLS
    ? row * COLS + col
    : 1000000 + (row + 512) * 1024 + col + 512;
/** 这一格的草根在哪。位置是固定的，和长不长草无关 */
export const rootOf = (s: Asks, row: number, col: number) => {
  const id = cellId(row, col);
  return {
    x: ((col + 0.12 + hash(id, 0, s.seed) * 0.76) / COLS - 0.5) * STUDY.width,
    z: ((row + 0.12 + hash(id, 1, s.seed) * 0.76) / ROWS - 0.5) * STUDY.depth,
  };
};
/** 一格最密能长到几成：运气比它差的，怎么都不会长 */
const DENSEST = 0.96 / 1.5,
  EDGE_DENSEST = 0.7 / 1.5;
/** 这一格长几片草。边上的三片一簇、往外张开；泥土上只有靠近草皮的地方零星几棵 */
export const bladesIn = (s: Asks, field: Field, row: number, col: number): Blade[] => {
  const id = cellId(row, col),
    r = (salt: number) => hash(id, salt, s.seed);
  if (r(2) >= DENSEST * s.density) return [];
  const u = ((col + 0.12 + r(0) * 0.76) / COLS) * FRAME.width,
    v = ((row + 0.12 + r(1) * 0.76) / ROWS) * FRAME.height,
    x = (u / FRAME.width - 0.5) * STUDY.width,
    z = (v / FRAME.height - 0.5) * STUDY.depth;
  if (Math.abs(x) > PLOT.width / 2 || Math.abs(z) > PLOT.depth / 2) return [];
  const { grass, signed } = field.material(u, v),
    edge = signed < s.edgeWidth,
    cover = grass
      ? edge
        ? 0.3 + (Math.max(0, signed) / s.edgeWidth) * 0.4
        : 0.96
      : s.strays * Math.max(0, 1 + signed / 1.2);
  if (r(2) >= (cover * s.density) / 1.5) return [];
  if (field.thin && r(41) >= field.thin(u, v)) return [];
  const mound =
      moundAt((u * STUDY.width) / FRAME.width, (v * STUDY.depth) / FRAME.height, s) * field.lift(u, v),
    fringe = grass
      ? 0.72 + Math.min(1, Math.max(0, signed) / s.edgeWidth) * 0.28
      : 0.38 + Math.max(0, 1 + signed / 1.2) * 0.25;
  return Array.from({ length: edge ? 3 : 1 }, (_, j) => {
    const small = edge ? [0.95, 0.74, 0.58][j] : 1;
    return {
      id: id * 3 + j,
      x,
      z,
      yaw: r(3) * Math.PI * 2 + j * 2.4,
      tilt: edge ? (0.2 + j * 0.22 + r(4) * 0.14) * s.spread : 0.08 + r(4) * 0.3,
      size: 2 ** ((r(5 + j * 11) * 2 - 1) * s.heightRandom) * mound * fringe * small,
      width: (0.85 + r(6) * 0.3) * fringe * small,
      tone: field.tone(u, v) * s.colorVariation + (r(7) * 2 - 1) * s.colorJitter,
      edge,
    };
  });
};
/** 整块地。候选的位置和编号是固定的，加密只会多出新的，原来的草还是那几棵。每问几排停一下 */
export function* layingGrass(s: Asks, field: Field): Generator<void, Blade[]> {
  const out: Blade[] = [];
  for (let row = CELLS.row0; row < CELLS.row1; row++) {
    for (let col = CELLS.col0; col < CELLS.col1; col++) out.push(...bladesIn(s, field, row, col));
    if (row % 4 === 0) yield;
  }
  return out;
}
/** 最多要给多少片留位置：整片铺满时有多少，整片都是碎边时有多少 */
export const roomFor = (s: GrassSet) => {
  const cells = (CELLS.row1 - CELLS.row0) * (CELLS.col1 - CELLS.col0);
  return {
    inner: Math.ceil(cells * Math.min(1, DENSEST * s.density) * 1.04) + 64,
    edge: Math.ceil(cells * 3 * Math.min(1, EDGE_DENSEST * s.density) * 0.6) + 64,
  };
};
