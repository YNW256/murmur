import { dice, lump, place } from "../../engine/kit/clay";
import * as T from "three";
import { num, str, type Asset } from "../../engine/things/types";
import { hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { pals, RUGGED } from "./settle";
import { coverKnob, formKnob, girdle, growKnob, growOn, mossOver, shaped } from "./traits";

/** 立石：又高又尖，竖着的长面，微微歪一点 */
export const standing: Asset = {
  id: "standing-stone",
  name: "立石",
  group: "stone",
  place: "point",
  span: 0.36,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.8,
      step: 0.05,
      at: 0.85,
      u: "米",
      d: 2,
      roam: [0.55, 1.2],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.35],
    },
    { t: "num", key: "point", name: "多尖", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0.05, 0.95] },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 0.4, step: 0.02, at: 0.08, d: 2, roam: [0, 0.22] },
    ...RUGGED({ cuts: 34, chips: 20 }).filter((k) => k.key !== "uneven"),
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.4, 3.2] },
    formKnob(["plain", "plain", "strata", "split", "slant"]),
    coverKnob(),
    growKnob(["none", "tuft", "fern", "bloom", "rope"], ["none", "none", "tuft", "fern", "bloom", "rope"]),
    ...rockInks(),
  ],
  staging: { as: ["far", "hero"], mood: ["ruin", "valley", "wild", "east"], wide: 0.35, most: 2 },
  sown: { many: 1.4, tall: 1.25 },
  pieces: (v) => [
    /* 前十个是立石，后六个是脚边的小石头；再后面是叶子 */
    ...Array.from({ length: 16 }, (_, i) => ({
      key: `standing|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= 10,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 151 + 9),
          tall = i < 10,
          h = tall ? num(v, "tall") * r.of(0.9, 1.1) : 0.36 * r.of(0.85, 1.15),
          thick = tall ? num(v, "thick") : 1.15,
          point = num(v, "point"),
          lean = tall ? num(v, "lean") : 0,
          shape = hull({
            size: [0.245 * thick * r.of(0.92, 1.1), h, 0.21 * thick * r.of(0.92, 1.1)],
            profile: tall
              ? (t) => Math.max(0, 1 - Math.max(0, t) ** (2.9 - point * 1.1)) ** (0.46 + point * 0.4)
              : (t) => Math.max(0, 1 - Math.max(0, t) ** 2.2) ** 0.55,
            cuts: Math.round(num(v, "cuts") * (tall ? 1 : 0.55)),
            uneven: 0.5,
            chips: detail === 2 ? 0 : num(v, "chips") * (tall ? 1 : 0.4),
            chip: 0.9,
            seed: i * 83 + 29,
          });
        const whole = moved(
            shape,
            new T.Matrix4().makeShear(0, 0, lean * r.of(-1, 1), lean * r.of(-1, 1), 0, 0),
          ),
          look = rockLook(rockInkOf(v), { height: h, seed: i });
        if (!tall) {
          hew(whole, look, l.solid);
          return l;
        }
        const top = shaped(l.solid, whole, str(v, "form"), { h, seed: i, detail, look, layers: 5 });
        mossOver(l.solid, top, num(v, "cover") * 0.8, h, i, detail);
        growOn(l, str(v, "grow"), top, { seed: i, detail, k: 0.8, off: 0.05 });
        if (str(v, "grow") === "rope") girdle(l.solid, whole, h * r.of(0.5, 0.58), detail, i);
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 37 + 11),
      [x, z] = site.points[0],
      s = site.r / 0.36,
      k = num(v, "thick") * s,
      out = pals(site, num(v, "pals"), 6, [0.235 * k, 0.2 * k], s, {
        from: 10,
        small: [0.3, 0.56],
      });
    out.puts.unshift({ piece: site.seed % 10, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.05) });
    return {
      ...out,
      blocks: [{ t: "post" as const, x, z, r: 0.22 * k, top: num(v, "tall") * s }, ...out.blocks],
    };
  },
};

export default standing;
