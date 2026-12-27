import type { Asset, Foot, Hem, HerbLook, Site, Values } from "../../engine/things/types";
import { clampSize } from "../fringe";

/** 一圈小草绕着方的东西长。a、b 是半长、半宽，米 */
export const boxHem = (site: Site, a: number, b: number): Hem => {
  const [x, z] = site.points[0],
    c = Math.cos(site.yaw),
    n = Math.sin(site.yaw);
  return {
    line: [
      [a, b],
      [a, -b],
      [-a, -b],
      [-a, b],
    ].map(([u, v]): [number, number] => [x + u * c + v * n, z - u * n + v * c]),
    close: true,
    r: 0.015,
  };
};
/**
 * 给一样东西加上脚边的一圈：露一小片土，围几丛小草，旁边的高草压矮，免得把它淹了。
 * 小草长在哪由草场定，见 assets/fringe.ts
 */
export const rooted = (
  a: Asset,
  o: {
    /** 默认多密 */ at?: number;
    /** 立着的放大到几倍 */ tall?: number;
    /** 长什么 */ look?: HerbLook;
    /** 露土多宽，米 */ bare?: number;
    /** 旁边的草压矮几成 */ low?: number;
    /** 沿着哪些椭圆长。不写就是占地的那几个 */ around?(site: Site, v: Values, feet: Foot[]): Foot[];
    /** 方的东西：半长、半宽（原大小，米） */ box?(v: Values): [number, number];
  } = {},
): Asset => ({
  ...a,
  sown: {
    many: o.at,
    tall: o.tall,
    look: o.look,
    around(site, v, laid) {
      const box = o.box?.(v),
        s = site.r / a.span;
      return box ? [boxHem(site, box[0] * s, box[1] * s)] : o.around?.(site, v, laid.feet);
    },
  },
  lay(site, v, world) {
    const laid = a.lay(site, v, world),
      s = site.r / a.span;
    for (const f of laid.feet) {
      f.bare = Math.max(f.bare ?? 0, (o.bare ?? 0.105) * Math.min(1.5, clampSize(s)));
      f.lush = -(o.low ?? 0.55);
    }
    return laid;
  },
});

/** 又细又高的东西占地太小，小草要围得比杆子松一圈。r 是原大小时小草绕着多大的圈，span 是原来的笔半径 */
export const loose =
  (r: number, span = 0.35) =>
  (site: Site, _v: Values, feet: Foot[]): Foot[] =>
    feet.map((f) => ({
      ...f,
      rx: Math.max(f.rx, (r * site.r) / span),
      rz: Math.max(f.rz, (r * site.r) / span),
    }));
