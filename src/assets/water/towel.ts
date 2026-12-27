import { blend, dice, ink, lump } from "../../engine/kit/clay";
import type { Piece } from "../../engine/things/types";
import { timber, vec } from "../houses/slab";

/** 叠好的毛巾：三四层软软的，边上一道色 */
export const cloth = (colour: string): Piece => ({
  key: `towel|${colour}`,
  make(detail) {
    const l = lump(),
      r = dice(5),
      base = ink(colour),
      hex = (k: ReturnType<typeof ink>) => "#" + k.getHexString(),
      c = {
        base: colour,
        light: hex(blend(base, ink("#ffffff"), 0.5)),
        shade: hex(blend(base, ink("#9a8f96"), 0.4)),
      },
      band = { ...c, base: hex(blend(base, ink("#c98a78"), 0.55)) };
    for (let k = 0; k < (detail === 2 ? 1 : 3); k++) {
      const y = 0.009 + k * 0.0155,
        w = 0.062 - k * 0.002;
      timber(l.solid, [vec(-w + r.of(-0.003, 0.003), y, 0), vec(w + r.of(-0.003, 0.003), y, 0)], {
        wide: 0.082 - k * 0.003,
        tall: detail === 2 ? 0.045 : 0.0155,
        colours: k === 1 ? band : c,
        seed: k + 3,
        bevel: detail === 2 ? 0 : 0.0055,
      });
    }
    return l;
  },
});
