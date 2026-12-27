import { dice, place } from "../../engine/kit/clay";
import { type Block, type Foot, type Knob, type Put, type Site } from "../../engine/things/types";
import { footGap } from "../../engine/things/feet";

/** 凿法的几个数，每样石头都有 */
export const RUGGED = (at: { cuts: number; chips: number }): Knob[] => [
  { t: "num", key: "cuts", name: "几个大面", min: 7, max: 60, step: 1, at: at.cuts, d: 0 },
  { t: "num", key: "chips", name: "碎面多不多", min: 0, max: 80, step: 1, at: at.chips, d: 0 },
  { t: "num", key: "uneven", name: "大小面的差别", min: 0, max: 1, step: 0.05, at: 0.5, d: 2 },
];
/**
 * 一块大的摆在中间，旁边挨着几块小的，还有它们脚下的草和土。
 * half 是大块的两个半径，小的用同一批零件（几号零件里随便挑），缩小了摆
 */
export const pals = (
  site: Site,
  count: number,
  kinds: number,
  half: [number, number],
  s: number,
  o: {
    flat?: number;
    from?: number;
    small?: [number, number];
    lie?: boolean;
    /** 大块不是一个椭圆：几块各占哪，中心、两个半径，都按还没转过来的算 */ bodies?: [
      number,
      number,
      number,
      number,
    ][];
    /** 第几块小的往哪边放，弧度。不写就绕着一圈放 */ toward?(i: number, luck: number): number;
  } = {},
) => {
  const r = dice(site.seed * 53 + 17),
    [x, z] = site.points[0],
    puts: Put[] = [],
    blocks: Block[] = [],
    c = Math.cos(site.yaw),
    q = Math.sin(site.yaw),
    feet: Foot[] = (o.bodies ?? [[0, 0, half[0], half[1]]]).map(([dx, dz, rx, rz]) => ({
      x: x + dx * c + dz * q,
      z: z - dx * q + dz * c,
      rx,
      rz,
      yaw: site.yaw,
      bare: 0.105,
      trim: 0.6,
      dark: 0.5,
    })),
    [lo, hi] = o.small ?? [0.24, 0.46];
  for (let i = 0; i < count; i++) {
    const luck = r(),
      a = o.toward?.(i, luck) ?? 0.7 + i * 2.05 + luck * 0.9,
      k = r.of(lo, hi),
      /* 大块在这个方向上有多宽，小的就挨着它的边 */
      wide = 1 / Math.hypot(Math.cos(a) / half[0], Math.sin(a) / half[1]),
      yaw = r() * 6.28;
    let far = wide + 0.2 * k * s * r.of(0.75, 1.5),
      px = x,
      pz = z;
    /* 还压着别的石头，就往外挪一点 */
    for (let t = 0; t < 16; t++, far += 0.03 * s) {
      const dx = Math.cos(a) * far,
        dz = Math.sin(a) * far;
      px = x + dx * c + dz * q;
      pz = z - dx * q + dz * c;
      if (feet.every((f) => footGap(f, px, pz) > 0.16 * k * s)) break;
    }
    puts.push({
      piece: (o.from ?? 0) + ((site.seed + 3 + i * 5) % kinds),
      m: place([px, 0, pz], yaw, [s * k, s * k * (o.flat ?? 0.85), s * k]),
      tint: r.of(0.94, 1.08),
      lie: o.lie,
    });
    feet.push({ x: px, z: pz, rx: 0.27 * s * k, rz: 0.25 * s * k, yaw, bare: 0.07, trim: 0.5, dark: 0.4 });
    blocks.push({ t: "ball", x: px, y: 0.06 * s * k, z: pz, r: 0.27 * s * k });
  }
  return { puts, feet, blocks };
};
