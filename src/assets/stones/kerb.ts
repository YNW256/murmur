import { dice, lump } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import type { Piece } from "../../engine/things/types";
import { hew, rockLook, slabBlock } from "./rock";

/** 石条有几种 */
export const KERBS = 5;
/** 一截石条：长 0.18 米、宽 0.1 米，沿口磨圆了一点。砌岸、给路压边都用它 */
export const kerb = (i: number, c: StoneInk): Piece => ({
  key: `kerb|${i}|${JSON.stringify(c)}`,
  crowd: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 83 + 21),
      [a, b] = [0.09, 0.052],
      j = () => r.of(-0.004, 0.004);
    hew(
      slabBlock({
        outline: [
          [-a + j(), -b + j()],
          [a + j(), -b + j()],
          [a + j(), b + j()],
          [-a + j(), b + j()],
        ],
        height: 0.055 * r.of(0.9, 1.15),
        slope: 0.05,
        facets: detail === 2 ? 0 : 2,
        facet: 0.05,
        worn: detail === 2 ? 0 : 0.006,
        chips: detail === 2 ? 0 : 1,
        deep: 0.09,
        seed: i * 7 + 2,
      }),
      rockLook(c, { height: 0.07, seed: i, round: 0.1 }),
      l.solid,
    );
    return l;
  },
});
