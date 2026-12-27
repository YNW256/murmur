import type { Asset, Foot, Knob, Laid } from "../engine/things/types";

/** 花草、灌木的脚下露多少土。平常不露，草一直长到茎跟前：0 是长满，1 是空出一整圈 */
const SOIL: Knob = {
  t: "num",
  key: "earth",
  name: "露土",
  min: 0,
  max: 1,
  step: 0.01,
  at: 0,
  u: "%",
  k: 100,
  d: 0,
  zone: "base",
};
/** 一垄一垄种的，垄上本来就是翻过的土 */
const TILLED = /-field$/;
/** 草长进来，跟前那一圈矮三成，不然把底下的叶子埋住 */
const LOWER = -0.3;

/** 占的地方还是那么大，只换脚下长不长草。暗的那一圈也留着 */
const grown = (f: Foot, s: number): Foot[] => {
  if (f.firm || f.through) return [f];
  const mine = f.clear !== 0,
    turf: Foot = mine ? { ...f, turfed: true, bare: 0, lush: Math.min(f.lush ?? 0, LOWER) } : f;
  if (!s) return [turf];
  const k = Math.sqrt(s);
  return [
    turf,
    {
      x: f.x,
      z: f.z,
      yaw: f.yaw,
      rx: f.rx * k,
      rz: f.rz * k,
      clear: 1,
      bare: s * (mine ? (f.bare ?? 0) : 0.25 * Math.min(f.rx, f.rz)),
    },
  ];
};
export const rooted = (a: Asset): Asset =>
  (a.group !== "plant" && a.group !== "shrub") || TILLED.test(a.id)
    ? a
    : {
        ...a,
        knobs: [...a.knobs, SOIL],
        pieces: ({ earth: _, ...v }) => a.pieces(v),
        aim: a.aim && ((site, { earth: _, ...v }, world) => a.aim!(site, v, world)),
        lay(site, { earth, ...v }, world): Laid {
          const laid = a.lay(site, v, world),
            s = (earth as number | undefined) ?? 0;
          return { ...laid, feet: laid.feet.flatMap((f) => grown(f, s)) };
        },
      };
