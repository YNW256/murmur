import type { Asset, Zone } from "../../engine/things/types";

/** 每个旋钮归哪个部位。多数看键名就知道；同一个键在不同房子上管的不是一回事的，单独写在 OWN 里 */
const ZONES: [Zone, string][] = [
  [
    "whole",
    "wide deep tall floors low high jut narrow spread floor gap apart tower turret where legs nest pier stand step kind ring rope table goods wire plants green",
  ],
  ["wall", "wall stone plinth tooth felt stripes stripe"],
  [
    "roof",
    "pitch over droop curl bulge stack dormer double braid ragged locks thick spire top flat rise spots spot cap round flag cloth flap roof-wide",
  ],
  ["open", "door-at door front side back windows box shutter open cell glass"],
  [
    "trim",
    "wood beam post rail ledge blade spin sail swing bars bar frame timber ropes teeth lace trim bell brass loft",
  ],
  ["lamp", "lamp every bright reach room"],
  ["flower", "vine hang bloom wisteria rose"],
  ["trunk", "trunk bark"],
  ["crown", "crown light leaf"],
  ["base", "clutter"],
];
const OWN: Record<string, Record<string, Zone>> = {
  "city-wall": { over: "whole", thick: "whole" },
  "city-gate": { over: "whole", wall: "whole" },
  castle: { over: "whole", spire: "whole" },
  pergola: { green: "flower", thick: "trim" },
  treehouse: { deep: "crown" },
  "tea-house": { kind: "open" },
  chapel: { turret: "roof", where: "roof" },
  "mushroom-house": { vary: "roof" },
  "market-stall": { stripes: "roof", vary: "roof", over: "roof" },
  lighthouse: { vary: "wall" },
  yurt: { vary: "trim" },
  pavilion: { stone: "whole" },
};
/** 平时用不着的，收进“更多” */
const RARE = new Set(
  "braid ragged locks droop curl cell teeth lace vary back door-at sag tooth ledge ropes loft step roof-wide post beam bars".split(
    " ",
  ),
);
const BY_KEY = new Map(ZONES.flatMap(([z, keys]) => keys.split(" ").map((k) => [k, z] as const)));
/** 给一座房子的旋钮补上部位和“不常用” */
export const sortKnobs = (a: Asset) => {
  for (const k of a.knobs) {
    k.zone ??= OWN[a.id]?.[k.key] ?? BY_KEY.get(k.key) ?? "whole";
    if (RARE.has(k.key)) k.more ??= true;
  }
  return a;
};
