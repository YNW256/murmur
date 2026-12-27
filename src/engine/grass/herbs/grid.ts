import { hash } from "../../random";

/* 小草的格子：长草、刷草、重新问，都按它来。位置固定，和长不长无关 */
/** 两层格子：高的隔得开，矮的挤得密 */
const GAP = [0.115, 0.1] as const,
  LAYERS = [0, 1] as const;
export const BASE = 4096,
  /** 编号里一层占多大 */ WHOLE = 8192 * 8192;
/** 贴地那一层的格子多大 */
export const GRID = GAP[1];
/** 每次重新问，最小问这么大一块地，米 */
export const TILE = 0.4;
export const tileKey = (i: number, j: number) => (i + BASE) * 8192 + j + BASE,
  tileOf = (key: number) => ({ i: Math.floor(key / 8192) - BASE, j: (key % 8192) - BASE });
export type Cell = { layer: 0 | 1; i: number; j: number };
export const cellKey = ({ layer, i, j }: Cell) => layer * WHOLE + (i + BASE) * 8192 + j + BASE;
/** 这一格的草根本来在哪 */
export const rootAt = ({ layer, i, j }: Cell) => {
  const g = GAP[layer];
  return {
    x: (i + 0.12 + hash(i, j, 601 + layer) * 0.76) * g,
    z: (j + 0.12 + hash(i, j, 611 + layer) * 0.76) * g,
  };
};
export type Box = { x0: number; x1: number; z0: number; z1: number };
/** 碰得到这块地方的每一格 */
export function* cellsIn(b: Box): Generator<Cell> {
  for (const layer of LAYERS) {
    const g = GAP[layer];
    for (let j = Math.floor(b.z0 / g); j <= b.z1 / g; j++)
      for (let i = Math.floor(b.x0 / g); i <= b.x1 / g; i++) yield { layer, i, j };
  }
}
