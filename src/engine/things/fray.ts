import { mix } from "../water/reach";
import type { Foot, World } from "./types";
import { fits, luckOf, type Track } from "./track";

/**
 * 路快到地块边上时怎么收尾：铺着土的路一直通到边沿，草帘会断开，露出一截光溜溜的土台，不好看。
 * 所以离边沿还有一截就停下，再零零落落散几块，越往外越小，没进草里，前面的草帘是完整的。
 * 明确画出去一大截的不管：那就是要它切到边上，断面由 brink.ts 装点
 */
type P = [x: number, z: number];
/** 路在这一头收了尾：停在 (x, z)，往 (dx, dz) 再散几块 */
export type Fray = { x: number; z: number; dx: number; dz: number };
/** 铺着一整条土的几种路；头是齐的那两种，土正好停在最后一个点上，别的还要往外多出半圆 */
const SOILED = new Set([
    "flagstones",
    "gravel",
    "brick-path",
    "board-path",
    "curb-stones",
    "log-path",
    "mosaic-path",
  ]),
  SQUARE = new Set(["brick-path", "board-path", "mosaic-path"]);
/** 土停在离边沿多远，米；画出去超过这么多，就是真的要它到边 */
const KEEP = 0.34,
  OUT = 0.42,
  /** 最多往回收多长：贴着边走的路，不能一路收没了 */ MOST = 1.5;

export const frayed = (id: string, points: P[], r: number, world: World): { points: P[]; fray: Fray[] } => {
  const fray: Fray[] = [],
    { edge } = world;
  if (!edge || !world.hang || !SOILED.has(id) || points.length < 2) return { points, fray };
  const keep = KEEP + (SQUARE.has(id) ? 0 : r * 0.72);
  let l = points;
  for (const last of [true, false]) {
    if (!last) l = [...l].reverse();
    const cut = trim(l, keep, r, edge);
    if (cut) {
      l = cut.l;
      fray.push(cut.fray);
    }
    if (!last) l = [...l].reverse();
  }
  return fray.length ? { points: l, fray } : { points, fray };
};
/** 从尾巴往回走，走到离边够远的地方 */
const trim = (l: P[], keep: number, r: number, edge: (x: number, z: number) => number) => {
  const end = l[l.length - 1],
    now = edge(...end);
  if (now > keep - 0.08 || now < -OUT) return undefined;
  let gone = 0;
  for (let i = l.length - 1; i > 0; i--) {
    const [a, b] = [l[i - 1], l[i]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(long / 0.02));
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        p: P = [mix(b[0], a[0], t), mix(b[1], a[1], t)];
      gone += long / n;
      if (gone > MOST) return undefined;
      if (edge(...p) < keep) continue;
      const rest = [...l.slice(0, i), p],
        [dx, dz] = [end[0] - p[0], end[1] - p[1]],
        d = Math.hypot(dx, dz) || 1,
        e = 0.02,
        /* 是冲着边去的，不是贴着边走的 */
        out =
          ((edge(p[0] - e, p[1]) - edge(p[0] + e, p[1])) * dx +
            (edge(p[0], p[1] - e) - edge(p[0], p[1] + e)) * dz) /
          (2 * e * d),
        left = rest.reduce(
          (s, q, j) => s + (j ? Math.hypot(q[0] - rest[j - 1][0], q[1] - rest[j - 1][1]) : 0),
          0,
        );
      if (out < 0.35 || left < r * 1.4) return undefined;
      return { l: rest, fray: { x: p[0], z: p[1], dx: dx / d, dz: dz / d } };
    }
  }
  return undefined;
};

export type Stray = {
  x: number;
  z: number;
  yaw: number;
  /** 半径，米 */ size: number;
  /** 0 挨着路，1 最外头 */ far: number;
  luck: ReturnType<typeof luckOf>;
};
/** 路头外面散着的几块。many 是一头几块，size 是挨着路的那几块多大（半径，米） */
export const strays = (
  t: Track,
  r: number,
  seed: number,
  world: World,
  o: { many: number; size: number; square?: boolean },
): Stray[] =>
  t.fray.flatMap((f, nth) => {
    const from = o.square ? 0.02 : r * 0.62,
      room = Math.max(0.1, (world.edge?.(f.x, f.z) ?? 0.6) - 0.1 - from),
      out: Stray[] = [];
    for (let i = 0; i < o.many * 5 && out.length < o.many; i++) {
      const luck = luckOf(seed + 83, i, nth),
        far = (i + luck()) / (o.many * 5),
        size = o.size * mix(1.1, 0.42, far) * luck.of(0.8, 1.2),
        s = from + far ** 0.85 * room,
        q = luck.of(-1, 1) * r * mix(0.85, 0.5, far),
        x = f.x + f.dx * s - f.dz * q,
        z = f.z + f.dz * s + f.dx * q;
      if (!fits(world, x, z, 0.05)) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < (p.size + size) * mix(1.02, 1.5, far))) continue;
      out.push({ x, z, yaw: luck() * 6.28, size, far, luck });
    }
    return out;
  });
/** 散着的石块脚下：各露一小圈土，草挨着它长 */
export const strayFeet = (l: Stray[], k = 1): Foot[] =>
  l.map(({ x, z, size, far }) => ({
    x,
    z,
    rx: size * 0.9 * k,
    rz: size * 0.8 * k,
    bare: mix(0.02, 0.004, far),
    trim: mix(0.62, 0.35, far),
    dark: 0.2,
  }));
