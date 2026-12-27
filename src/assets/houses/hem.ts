import type { Foot, Laid, Sown } from "../../engine/things/types";
import type { XY } from "./slab";

/** 每座房子的墙脚都长一圈小草 */
export const wallFoot: Sown = { many: 1.1, tall: 1, wide: 0.15 };
/** 墙脚的一圈，小草沿着它长。gaps 是门口、台阶，那里不长 */
export type Hem = { line: XY[]; gaps?: { x: number; z: number; r: number }[] };
type Gaps = Hem["gaps"];
/** 方房子的墙脚。w、d 是全宽，at 是中心 */
export const hemBox = (w: number, d: number, gaps?: Gaps, at: XY = [0, 0]): Hem => ({
  line: [
    [w / 2, d / 2],
    [w / 2, -d / 2],
    [-w / 2, -d / 2],
    [-w / 2, d / 2],
  ].map(([x, z]): XY => [x + at[0], z + at[1]]),
  gaps,
});
/** 圆房子的墙脚 */
export const hemRing = (r: number, gaps?: Gaps, at: XY = [0, 0]): Hem => ({
  line: Array.from({ length: 18 }, (_, i): XY => {
    const a = (i / 18) * Math.PI * 2;
    return [at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r];
  }),
  gaps,
});

/** 房子脚印里，墙和柱子的那几只：不算门口踩出来的土，也不算檐下踩矮了的草 */
const standing = (f: Foot) => f.clear !== 0 && !f.door && f.dark !== 0;
/** 门口：小草让开，两边倒爱长一丛 */
const porches = (feet: Foot[]) => feet.filter((f) => f.clear !== 0 && !standing(f));
/** 一间一间长出来的房子：小草绕着墙和柱子长，让开门口。posts 是墙角、柱子边 */
export const footed = (feet: Foot[], posts: { x: number; z: number }[]): Laid["skirt"] => ({
  around: feet.filter(standing).map((f) => ({ ...f, boxy: f.hull === "box" })),
  gaps: porches(feet),
  posts,
});
/** 整座的房子：沿着墙脚的线长。at 把房子自己的坐标换到场上，s 是放大到几倍 */
export const hemmed = (
  hems: Hem[],
  feet: Foot[],
  at: (p: { x: number; z: number }) => { x: number; z: number },
  s: number,
): Laid["skirt"] => ({
  around: hems.map((h) => ({
    line: h.line.map(([x, z]): XY => {
      const p = at({ x, z });
      return [p.x, p.z];
    }),
    close: true,
  })),
  gaps: [
    ...hems.flatMap((h) => (h.gaps ?? []).map((g) => ({ ...at(g), rx: g.r * s, rz: g.r * s }))),
    ...porches(feet),
  ],
});
