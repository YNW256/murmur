/** 一件东西分成哪几个部位，每个数归哪一格；点到哪一块，就是哪个部位 */
import { STUFF } from "../engine/kit/clay";
import type { Asset, Knob, Zone } from "../engine/things/types";

export const ZONES: Record<Zone, string> = {
  whole: "整体",
  crown: "树冠",
  flower: "花果",
  trunk: "枝干",
  roof: "屋顶",
  wall: "墙",
  open: "门窗",
  trim: "木作",
  surface: "石面",
  water: "水",
  lamp: "灯光",
  lot: "铺满",
  base: "脚边",
};
const ORDER = Object.keys(ZONES) as Zone[];
/** 没写归哪一格的，先看名字里有没有这些词。前面的先认 */
const WORDS: [RegExp, Zone][] = [
  [/脚边|落叶|冒草|开小花/, "base"],
  [/藤|蔷薇|开多少花|开什么花|花多不多/, "flower"],
  [/瓦|屋顶|屋檐|茅草|草顶|塔顶|檐|烟囱|顶上/, "roof"],
  [/窗|门(?!楼)|花箱/, "open"],
  [/浅边|棱|碎面|崩|磨损|排线|石块|朝上的面|暗的一面|大小面|几个大面/, "surface"],
  [/墙|塔身|灰泥|砖多|板多宽/, "wall"],
  [/灯|照多远|光/, "lamp"],
  [/水|岸|浪|河床|浅处|深处/, "water"],
];
/** 看东西是哪一类，再分一次 */
const byGroup = (a: Asset, k: Knob): Zone | undefined => {
  const plant = a.group === "tree" || a.group === "shrub" || a.group === "plant";
  if (plant) {
    if (/花|果|穗|芒|苞|心|瓣/.test(k.name)) return "flower";
    if (/干|枝|根|茎|杆|树皮/.test(k.name)) return "trunk";
    if (/叶|冠|簇|团|里层|密|绿|大叶/.test(k.name)) return "crown";
    return undefined;
  }
  if (a.group === "build" && !/墙|顶|藤/.test(k.name) && /木|柱|栏|架|梁|石头|石拱|料/.test(k.name))
    return "trim";
  if (a.group === "stone" && k.t === "col") return "surface";
  return undefined;
};
export const zoneOf = (a: Asset, k: Knob): Zone => {
  if (k.zone) return k.zone;
  if (k.lot) return "lot";
  const first = WORDS.find(([w]) => w.test(k.name))?.[1],
    /* 树上的“叶子”不是脚边的，花不是门窗 */
    mine = byGroup(a, k);
  if (first === "base" || first === "roof") return first;
  return mine ?? first ?? "whole";
};
/** 同一格，在不同的东西上叫法不一样：灌木没有树冠，墙上的花是藤 */
const nameOf = (a: Asset, z: Zone) => {
  if (z === "crown" && a.group !== "tree") return "叶子";
  if (z === "trunk" && a.group === "plant") return "茎";
  if (z === "flower" && !["tree", "shrub", "plant"].includes(a.group)) return "花藤";
  return ZONES[z];
};
export type Part = { zone: Zone; name: string; knobs: Knob[] };
const kept = new WeakMap<Asset, Part[]>();
/** 参数卡上从上到下的几格。只有一两个数的部位并进整体，不单独占一格 */
export const partsOf = (a: Asset): Part[] => {
  let made = kept.get(a);
  if (made) return made;
  const by = new Map<Zone, Knob[]>(ORDER.map((z) => [z, []]));
  for (const k of a.knobs) by.get(zoneOf(a, k))!.push(k);
  const lone = (z: Zone) => z !== "whole" && z !== "base" && z !== "lot" && by.get(z)!.length === 1;
  for (const z of ORDER)
    if (lone(z)) {
      by.get("whole")!.push(...by.get(z)!);
      by.set(z, []);
    }
  made = ORDER.flatMap((zone) => {
    const knobs = by.get(zone)!;
    return knobs.length || zone === "whole" ? [{ zone, name: nameOf(a, zone), knobs }] : [];
  });
  kept.set(a, made);
  return made;
};
/** 点到的那一块是什么料，多半就是哪个部位 */
const BY_STUFF: Record<number, Zone> = {
  [STUFF.stone]: "surface",
  [STUFF.wood]: "trim",
  [STUFF.plaster]: "wall",
  [STUFF.tile]: "roof",
  [STUFF.glow]: "lamp",
};
/** 点在 a 的这一块上，该翻到哪一格。那一格没有就回到整体 */
export const zoneAt = (a: Asset, said: Zone | undefined, of: number | undefined, leafy: boolean): Zone => {
  const /* 树皮、绳子、年轮都算木头 */ stuff =
      of !== undefined && Math.round(of) === STUFF.wood ? STUFF.wood : of,
    has = new Set(partsOf(a).map((p) => p.zone)),
    guess: (Zone | undefined)[] = [
      said,
      ...(leafy ? (["crown", "flower", "base"] as Zone[]) : []),
      stuff === undefined ? undefined : BY_STUFF[stuff],
      ...(stuff === STUFF.stone ? (["wall"] as Zone[]) : []),
      ...(stuff === STUFF.wood ? (["trunk", "open"] as Zone[]) : []),
    ];
  return guess.find((z) => z && has.has(z)) ?? "whole";
};
