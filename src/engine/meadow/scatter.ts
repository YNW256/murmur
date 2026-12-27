import { PLOT } from "../plot";
import { hash } from "../random";

/**
 * 草坡上自己长的一丛丛东西各在哪、朝哪、多大。many 是要多少，0 到 1。
 * 花丛和灌木（app/wild.ts）从同一串位置里各挑各的，才不会长到一起：pick 是 0 到 1，长哪一种由它定，最后那一份归灌木
 */
export const tuftsOf = (many: number, far: number) => {
  const total = Math.round(many * 150 * Math.min(2.4, (far / 36) ** 1.6)),
    out: { i: number; x: number; z: number; yaw: number; k: number; pick: number }[] = [];
  for (let i = 0; i < total; i++) {
    const h = (s: number) => hash(i, s, 611),
      rad = 3.6 + (Math.min(far - 2, 30) - 3.6) * h(1) ** 0.8,
      a = h(2) * Math.PI * 2,
      x = Math.cos(a) * rad,
      z = Math.sin(a) * rad;
    if (Math.abs(x) < PLOT.width / 2 + 0.5 && Math.abs(z) < PLOT.depth / 2 + 0.5) continue;
    out.push({ i, x, z, yaw: h(4) * 6.283, k: 0.85 + h(5) * 0.45, pick: h(3) });
  }
  return out;
};
