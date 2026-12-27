import * as T from "three";
import { dice, lump, smooth } from "../../engine/kit/clay";
import { OUTLINES, rosette, type LeafInk } from "../../engine/kit/leaves";
import { valueNoise } from "../../engine/random";
import type { Lot } from "../../engine/things/lot";
import type { Detail, Fringe, Hem, Piece, Sown } from "../../engine/things/types";
import { luckOf } from "../../engine/things/track";

/** 和草地接得上的三种绿 */
export const SPROUT: LeafInk = { deep: "#5f9a57", main: "#93c25f", light: "#bdd97a" };
/** 开着小花的那几丛底下的叶子：几片圆圆的小叶子。做成一分米大，摆的时候再缩 */
export const sprouts = (count: number, ink: LeafInk = SPROUT): Piece[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `sprout|${i}|${JSON.stringify(ink)}`,
    rooted: true,
    make(detail) {
      const l = lump(),
        r = dice(i * 71 + 13),
        up = new T.Vector3(0, 1, 0),
        ring = (leaves: number, open: number, size: number, lit: number, half: number) =>
          rosette(
            l.leafy,
            { at: new T.Vector3(0, 0.002, 0), dir: up, lit, size, seed: Math.floor(r() * 9999) },
            {
              shape: {
                outline: OUTLINES.spoon,
                length: 0.1,
                half,
                rise: -0.12,
                curl: 0.16,
                sweep: r.of(-0.1, 0.1),
                rows: [6, 5, 3][detail],
              },
              leaves,
              open,
              ink,
              puff: new T.Vector3(0.1, 1, 0.1).normalize(),
              own: 0.4,
              sway: 0.4,
              vary: 0.16,
            },
          );
      /* 外面一圈摊开，中间两三片立着 */
      ring(detail === 2 ? 3 : 5 + (i % 2), 0.9, 0.95, 0.45, 0.041);
      ring(detail === 2 ? 1 : 3 + (i % 2), 0.52, i % 3 ? 0.9 : 1.25, 0.8, i % 3 ? 0.04 : 0.032);
      return l;
    },
  }));
/** 一大片里的小草小花多，近处就用几米外的那一级，更远的再粗一级：一丛才拇指大，看不出来 */
export const lighter = (l: Piece[]): Piece[] =>
  l.map((p) => ({ ...p, key: p.key + "|light", make: (d) => p.make(Math.min(2, d + 1) as Detail) }));
/** 点名要草场长一小丛的地方 */
export type Spot = NonNullable<Fringe["spots"]>[number];
/**
 * 缝里的草：不是每条缝都长。路上有几段特别爱长草，那里挤着两三丛、有大有小；别处干干净净，偶尔才有一小棵。
 * 这里只说哪里要长、多大，长成什么样由草场定。spots 是能长草的地方，many 是 0 到 1 的旋钮，
 * size 是平常一丛多大，up 是离地多高（缝底下填了东西，叶子要搭在石头沿上）
 */
export const scatterSprouts = (
  spots: [number, number][],
  o: { many: number; size: number; seed: number; up?: number },
): Spot[] => {
  const out: Spot[] = [];
  for (const [x, z] of spots) {
    /* 长不长、长成什么样只看它在哪，不看是第几个：路变长时老地方的草不会换样 */
    const r = luckOf(o.seed, Math.round(x * 40), Math.round(z * 40)),
      damp = smooth(0.42, 0.78, valueNoise(x * 2.6 + 11, z * 2.6 + 5, o.seed + 300)),
      luck = r(),
      chance = o.many * (0.1 + damp * 1.9);
    if (luck > chance) continue;
    const pals = damp > 0.45 && r() < damp * 0.7 ? 1 + Math.floor(r() * 2.4) : 0;
    for (let i = 0; i <= pals; i++) {
      const k = 1.1 * o.size * (i ? r.of(0.35, 0.7) : 0.55 + r() ** 2 * 0.8) * (0.8 + damp * 0.4),
        a = r() * 6.283,
        d = i ? o.size * r.of(0.05, 0.11) : 0;
      out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, k, up: o.up });
    }
  }
  return out;
};
/** 缺了一块石头的空当：里面挤着几丛 */
export const fillHoles = (
  holes: { x: number; z: number; rx: number; rz: number; no: number }[],
  o: { many: number; seed: number; each: number },
): Spot[] =>
  o.many <= 0
    ? []
    : holes.flatMap((c) => {
        const r = luckOf(o.seed, c.no);
        return Array.from({ length: o.each }, () => ({
          x: c.x + (r() - 0.5) * c.rx,
          z: c.z + (r() - 0.5) * c.rz,
          k: 0.4 + r() ** 2 * 0.7,
        }));
      });
/** 铺成一整片的，绕着外沿长 */
const outline = (lot: Lot): Hem[] =>
  lot.rims(0, 0.12).map((l) => ({ line: l.at.map((p) => lot.out(p.x, p.z)), close: true }));
/** 路两边也长一溜小草：绕着整条路的边，几段密几段空，不挡着走 */
export const verge: Sown = {
  many: 1,
  tall: 1,
  wide: 0.12,
  around: (_site, _v, { lot, feet }) => (lot ? outline(lot) : feet.filter((f) => f.clear !== 0)),
};
