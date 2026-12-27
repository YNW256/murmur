/** 画笔种灌木的规矩：种哪几样、多大、隔多远。种下的是一件件摆件，种完每一丛都能单独点、单独调 */
import { assetOf, valuesOf } from "../assets";
import { denseReach } from "../assets/shrubs/dense-bush";
import { takes } from "../engine/paint/planting";
import { COPY, decode, snap, toSegment, type Stroke } from "../engine/paint/strokes";
import { hash } from "../engine/random";
import { num, type Values } from "../engine/things/types";

/** 能种的几样 */
const SORTS = ["dense-bush", "round-bush", "flower-bush"] as const;
/** 手里拿的是哪一样；bushes 是几样混着种 */
export type Bush = (typeof SORTS)[number] | "bushes";
export const isBush = (tool: string | undefined): tool is Bush =>
  tool === "bushes" || (SORTS as readonly string[]).includes(tool ?? "");
/** 站着的一丛：在哪，旁边多远以内不再种 */
export type Spot = { x: number; z: number; gap: number };

/** 笔多粗，灌木就多大：30 厘米的笔是原来的大小 */
const scaleOf = (r: number) => Math.min(1.9, Math.max(0.35, r / 0.3));
/** 隔多远种一丛：按笔的粗细，流量小就隔得开。圆的几种占地比密叶的大一点，也种得开一点 */
export const gapOf = (r: number, flow = 1, id = "dense-bush") =>
  (Math.max(0.16, r * 1.5) / (0.3 + 0.7 * flow)) * (id === "dense-bush" ? 1 : 1.15);
/** 场上的一件是用多粗的笔种的（或者差不多那么粗） */
const brushOf = (id: string, r: number) => (r / assetOf(id)!.span) * 0.3;
/** 场上已经有的一丛：半径 r 是它自己的那一笔 */
export const spotOf = (id: string, x: number, z: number, r: number): Spot => ({
  x,
  z,
  gap: gapOf(brushOf(id, r), 1, id),
});
/** 用这么粗的笔种一丛，枝叶铺开多大。光标圈照着它画 */
export const reachOf = (bush: Bush, r: number, kit: Values) => {
  const id = bush === "bushes" ? "round-bush" : bush,
    a = assetOf(id)!,
    values = valuesOf(a, kit),
    k = a.span * scaleOf(r);
  return id === "dense-bush" ? denseReach(values, k) : num(values, "wide") * scaleOf(r);
};
/** (x, z) 离已经有的每一丛都够远，两丛里照要得少的那一丛算 */
export const apart = (spots: Spot[], { x, z, gap }: Spot) =>
  spots.every((q) => Math.hypot(q.x - x, q.z - z) >= Math.min(gap, q.gap));
/** 种下第 n 丛：有大有小，朝哪都有。look 是第几个样子，不给就随便挑；grown 是另外再大几倍，vary 是大小差多少 */
export const plant = (
  bush: Bush,
  n: number,
  x: number,
  z: number,
  r: number,
  { look, grown = 1, vary = 0.5 }: { look?: number; grown?: number; vary?: number } = {},
): Stroke => {
  const luck = (salt: number) => hash(n, salt, 109),
    id = bush === "bushes" ? SORTS[Math.floor(luck(4) * SORTS.length)] : bush;
  return {
    tool: "thing",
    r: snap(assetOf(id)!.span * scaleOf(r) * grown * (1 + (luck(1) - 0.5) * vary * 0.7)),
    a: 1,
    thing: { id, yaw: luck(2) * Math.PI * 2, seed: look ?? 1 + Math.floor(luck(5) * (COPY - 2)) },
    points: [[snap(x), snap(z)]],
  };
};
/** 是不是一丛丛的灌木（绿篱是一长条，不算）。不管是种的还是摆的，橡皮都擦得掉 */
export const isShrub = (id: string | undefined) => {
  const a = id ? assetOf(id) : undefined;
  return a?.group === "shrub" && a.place === "point";
};
/** 这一笔要是一丛灌木，就读出来 */
const bushIn = (text: string): Stroke | undefined =>
  text[0] === "@" && isShrub(text.slice(1).split("~", 1)[0]) ? decode(text)[0] : undefined;
/** 笔画里已经有的灌木 */
export const spotsIn = (strokes: string): Spot[] =>
  strokes.split(";").flatMap((text) => {
    const s = bushIn(text);
    return s ? [spotOf(s.thing!.id, ...s.points[0], s.r)] : [];
  });
/** 橡皮、泥土这一笔 s 碰不碰得到 (x, z) 的那一丛 */
export const wipes = (s: Stroke, x: number, z: number) =>
  s.points.some((b, i) => toSegment(x, z, s.points[Math.max(0, i - 1)], b) <= s.r + 0.04) &&
  takes(s, x, z, 0.04);
/** 画了一笔橡皮或者泥土 s：碰到的灌木从笔画里拿掉 */
export const uproot = (strokes: string, s: Stroke) =>
  strokes
    .split(";")
    .filter((text) => {
      const b = bushIn(text);
      return !b || !wipes(s, ...b.points[0]);
    })
    .join(";");
