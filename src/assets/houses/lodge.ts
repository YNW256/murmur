import type * as T from "three";
import type { Lump, Solid, Stuff } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { gabled, type Cover } from "./cover";
import { corral, loft } from "./slab";
import { wallShade } from "./wall";

export type Lodge = {
  /** 多宽、多深、墙多高 */ w: number;
  d: number;
  tall: number;
  pitch: number;
  /** 檐口、山墙各伸出去多少 */ over?: number;
  front?: number;
  /** 檐口翘多少，屋脊塌多少 */ flare?: number;
  sag?: number;
  /** 底下悬空的，墙从多高开始 */ from?: number;
  cover: Cover;
  wood: WoodInk;
  seed: number;
  /** 瓦在零件表里从第几号开始 */ base?: number;
};
/**
 * 一座双坡小屋的骨架：底墙、屋顶、檐板。山墙朝前（+z）。
 * 小教堂、两层小楼都从它开始，再各加各的。
 */
export const lodge = (o: Lodge) => {
  const { w: W, d: D, tall: H, pitch, seed } = o,
    thick = 0.035,
    out = o.front ?? 0.13,
    roof = gabled(o.cover, {
      g: {
        half: W / 2,
        eave: H + thick / Math.cos(pitch),
        front: D / 2 + out,
        back: -D / 2 - out,
        over: o.over ?? 0.13,
        pitch,
        flare: o.flare ?? 0.16,
        sag: o.sag ?? 0.03,
      },
      seed,
      base: o.base,
      wood: o.wood,
      nu: [6, 2, 2],
      nt: [6, 3, 3],
      barge: {
        face: D / 2,
        out: out - 0.012,
        drop: 0.06 / Math.cos(pitch),
        wide: 0.045,
        tall: 0.075,
        bends: [5, 2],
        seed: seed + 63,
      },
    }),
    { right, left, ridge } = roof,
    from = o.from ?? 0,
    /** 坡底在 x 处多高 */
    under = (x: number) => right.y(x, D / 2) - thick / Math.cos(pitch) + 0.006;
  return {
    right,
    left,
    ridge,
    under,
    tiles: roof.puts,
    /** 坡底和墙顶在多高的地方，墙还有多宽（半宽） */
    reach: (y: number) => {
      let x = W / 2;
      while (x > 0.02 && under(x) < y) x -= 0.01;
      return x;
    },
    walls(into: Solid, detail: Detail, paint: { stuff: Stuff; ink(p: T.Vector3): T.Color }, bulge = 0.022) {
      const shade = wallShade(H),
        turns = detail === 2 ? 1 : 3,
        /* 墙中间微微鼓出来 */
        ring = (y: number) => {
          const b = bulge * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - from) / (H - from))));
          return corral(W + b, D + b, 0.05, y, turns);
        },
        rings = [from ? from : -0.2, from + 0.01, (from + H) / 2, H - 0.02].map(ring);
      for (const t of detail === 2 ? [1] : [0.34, 0.67, 1]) {
        const x = (W / 2) * (1 - t) + 0.004;
        rings.push(corral(x * 2, D, 0.05, Math.max(H, under(x)), turns));
      }
      loft(into, rings, { ...paint, open: (p) => shade(p.y - from), seed: seed + 3 });
    },
    roof: (l: Lump, detail: Detail) => roof.body(l, detail),
  };
};
