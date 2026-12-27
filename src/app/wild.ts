/**
 * 不用摆、自己就长在那儿的：中间小块上的一丛灌木；草坡上一片一片的树林，林子边上散着几棵，零星几丛灌木、几块石头。
 * 点一下就换成能单独挪的摆件（build.ts 的 adopt）
 */
import { ASSETS, assetOf, valuesOf } from "../assets";
import { DENSE, denseReach } from "../assets/shrubs/dense-bush";
import { dice } from "../engine/kit/clay";
import { planted } from "../engine/paint/planting";
import { decode } from "../engine/paint/strokes";
import { PLOT } from "../engine/plot";
import { valueNoise } from "../engine/random";
import { tuftsOf } from "../engine/meadow/scatter";
import { NOOK } from "../engine/plants/layout";
import { clearOf, footGap } from "../engine/things/feet";
import type { Placed } from "../engine/things/things";
import type { Asset, Foot, Piece, Values, World } from "../engine/things/types";
import type { Doc } from "./doc";

/** 一处可能长东西的地方。被摆的东西、画的笔画占了就不长，让开以后还是原来那一棵 */
type Seedling = {
  x: number;
  z: number;
  /** 自己多大一圈 */ wide: number;
  grow(): Placed;
  made?: Placed;
};
/** 坡上自己长的，离正中每远一米晚多少毫秒冒头 */
export const SOWN = 58;
const NONE: Placed[] = [],
  /** 自己长的灌木都是这一种 */ BUSH = assetOf("dense-bush")!;
let bed: { key: string; list: Seedling[]; bushes: Seedling[] } | undefined,
  grown: { key: string; list: Placed[] } = { key: "", list: [] };
/** 林子里挑哪几种树，一片林子两三种混着；石头也一样 */
const mix = (want: string[]) => want.flatMap((id) => ASSETS.find((a) => a.id === id) ?? []);
export const WOODS: Record<string, string[]> = {
  mixed: ["round-tree", "tiered-tree", "round-tree", "column-tree", "round-tree", "flower-tree"],
  pine: ["fir-tree", "fir-tree", "fir-tree", "column-tree", "cloud-pine"],
  autumn: ["autumn-tree", "maple-tree", "autumn-tree", "ginkgo-tree", "round-tree"],
  blossom: ["cherry-tree", "cherry-tree", "flower-tree", "plum-tree"],
};
const ROCKS = [
    "boulder",
    "boulder",
    "mossy-stone",
    "boulder",
    "stacked-stone",
    "flat-stone",
    "boulder",
    "broken-stone",
    "mossy-stone",
  ],
  /** 林子边上长的 */ UNDER = [
    "fern",
    "low-bush",
    "round-bush",
    "broad-tuft",
    "tall-bush",
    "fern",
    "mushrooms",
    "stump",
  ];
/** 这一处自己会长出哪几样 */
export const wildIn = ({ area, paint }: Doc) => {
  const wide = area.size === "meadow";
  return [
    ...(area.shrubs > 0 && paint.base !== "bare" ? [BUSH.id] : []),
    ...(wide && area.woods > 0 ? [...(WOODS[area.trees] ?? WOODS.mixed), ...UNDER] : []),
    ...(wide && area.rocks > 0 ? ROCKS : []),
  ];
};
/** 灌木枝叶伸得远：旁边是房子这样的大件，就得整丛让开；旁边只是个蘑菇，挨着没关系。reach 是枝叶铺开多大 */
export const roomy = (feet: Foot[], x: number, z: number, reach: number) =>
  feet.every(
    (f) => f.clear === 0 || footGap(f, x, z) > 0.01 + Math.min(reach * 0.8, Math.max(f.rx, f.rz) * 1.1),
  );
/** 在 (x, z) 长一丛密叶灌木，k 是原大小的几倍。种子是 6 的倍数，就是定稿的那种长法 */
const bushAt = (
  id: string,
  { x, z, yaw, k }: { x: number; z: number; yaw: number; k: number },
  values: Values,
  world: World,
  how: Partial<Placed> = {},
): Placed => {
  const r = DENSE.span * k,
    seed = 6;
  return {
    id,
    asset: BUSH.id,
    pieces: BUSH.pieces(values),
    wild: { x, z, r, yaw, seed },
    laid: BUSH.lay({ points: [[x, z]], r, yaw, seed }, values, world),
    ...how,
  };
};
let nook: { key: string; list: Placed[] } | undefined;
/** 中间那块地上自己长的一丛。擦掉了、被大件占了就没有；空地上也没有 */
export const nooked = (d: Doc, world: World, feet: Foot[]): Placed[] => {
  const { strokes, base } = d.paint,
    { x, z, yaw } = NOOK;
  if (d.area.shrubs <= 0 || base === "bare") return NONE;
  const values = valuesOf(BUSH, d.kit),
    key = JSON.stringify(values);
  if (!planted(strokes).spares(x, z, 0.04) || !roomy(feet, x, z, denseReach(values, DENSE.span))) return NONE;
  if (nook?.key !== key) nook = { key, list: [bushAt("wild-nook", { x, z, yaw, k: 1 }, values, world)] };
  return nook.list;
};
/** 林子、灌木和石头。每算几排停一下，好分到几帧里做 */
export function* wilding(d: Doc, world: World, taken: Foot[]): Generator<void, Placed[]> {
  const { size, woods, rocks, shrubs, far, hills, trees } = d.area,
    bushes = d.paint.base === "bare" ? 0 : shrubs;
  if (size !== "meadow" || (woods <= 0 && rocks <= 0 && bushes <= 0)) return NONE;
  const soil = JSON.stringify([woods, rocks, bushes, far, hills, trees, d.kit]),
    key = soil + JSON.stringify([d.paint.strokes, taken]);
  if (key === grown.key) return grown.list;
  if (bed?.key !== soil) bed = { key: soil, list: yield* sowing(d, world), bushes: shrubbery(d, world) };
  /* 挪一件东西、画一笔，只要问一遍哪几棵得让开，不用整片重算 */
  /* 本来就长在这儿、后来点成了摆件的，没挪过就不赶走身边的 */
  const kin = d.paint.strokes.includes("kin=")
      ? decode(d.paint.strokes).flatMap((s) => (s.thing?.own?.kin ? [s.points[0]] : []))
      : [],
    free = clearOf(
      taken.filter(
        (f) =>
          (f.clear !== 0 || f.trim) && !kin.some(([x, z]) => Math.abs(f.x - x) + Math.abs(f.z - z) < 0.004),
      ),
    ),
    drawn = planted(d.paint.strokes),
    /* 树冠、石头都有自己的大小，挨得太近就会插进屋顶、压住篱笆 */
    list = bed.list.filter(({ x, z, wide }) => free(x, z, 0.05 + wide) && drawn.spares(x, z, 0.3)),
    out: Placed[] = [];
  for (const [i, q] of list.entries()) {
    out.push((q.made ??= q.grow()));
    if (i % 24 === 23) yield;
  }
  if (bushes > 0) {
    /* 灌木最后长：树底下、石头上不长。和花丛问的是同一串位置，见 meadow/scatter.ts */
    const all = [...taken, ...out.flatMap((p) => p.laid.feet)];
    for (const q of bed.bushes)
      if (drawn.spares(q.x, q.z, 0.04) && roomy(all, q.x, q.z, q.wide)) out.push((q.made ??= q.grow()));
  }
  grown = { key, list: out };
  return out;
}
/** 坡上零星的灌木会长在哪 */
const shrubbery = ({ area: { shrubs, far }, kit }: Doc, world: World): Seedling[] => {
  const values = valuesOf(BUSH, kit);
  return tuftsOf(shrubs, far)
    .filter((t) => t.pick >= 0.75)
    .map(({ i, x, z, yaw, k }) => ({
      x,
      z,
      wide: denseReach(values, DENSE.span * k),
      grow: () =>
        bushAt(`wild-bush-${i}`, { x, z, yaw: NOOK.yaw + yaw, k }, values, world, {
          mass: true,
          late: Math.hypot(x, z) * SOWN,
        }),
    }));
};
/** 整片坡上，哪里会长树和石头、长什么 */
function* sowing(d: Doc, world: World): Generator<void, Seedling[]> {
  const { woods, rocks, far, trees } = d.area,
    out: Seedling[] = [],
    looks = new Map<string, { values: Values; pieces: Piece[] }>(),
    /* 整片林子里，每种树只穿四副：几百棵共用这几份网格 */
    lookOf = (a: Asset, seed: number) => {
      const key = `${a.id} ${seed}`;
      let l = looks.get(key);
      if (!l) {
        const values = valuesOf(a, d.kit, undefined, seed);
        looks.set(key, (l = { values, pieces: a.pieces(values) }));
      }
      return l;
    };
  function* scatter(
    name: string,
    gap: number,
    list: Asset[],
    chance: (x: number, z: number) => number,
    scale: (r: ReturnType<typeof dice>) => number,
    room: number,
  ): Generator<void> {
    if (!list.length) return;
    const n = Math.ceil(far / gap);
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const r = dice((i + 500) * 1009 + (j + 500) * 7 + name.length * 131),
          x = (i + r.of(0.1, 0.9)) * gap,
          z = (j + r.of(0.1, 0.9)) * gap,
          out2 = Math.hypot(x, z);
        if (out2 > far - 2.5) continue;
        /* 中间那块地和它前面留空，镜头才看得进去 */
        if (Math.abs(x) < PLOT.width / 2 + room && Math.abs(z) < PLOT.depth / 2 + room) continue;
        if (r() > chance(x, z)) continue;
        /* 一片林子里只有两三种 */
        const grove = Math.floor(valueNoise(x / 13 + 40, z / 13 + 9, 77) * 40),
          asset = list[(grove + Math.floor(r() * 2.4)) % list.length],
          seed = Math.floor(r() * 9000) + 1,
          k = scale(r),
          yaw = r() * 6.283;
        out.push({
          x,
          z,
          wide: (asset.full ?? asset.span) * k * (asset.group === "tree" ? 0.62 : 0.9),
          grow() {
            const { values, pieces } = lookOf(asset, 1 + (seed % 4));
            return {
              id: `wild-${name}-${i}-${j}`,
              asset: asset.id,
              late: out2 * SOWN,
              mass: true,
              pieces,
              wild: { x, z, r: (asset.full ?? asset.span) * k, yaw, seed: 1 + (seed % 4) },
              laid: asset.lay(
                { points: [[x, z]], r: (asset.full ?? asset.span) * k, yaw, seed: 1 + (seed % 4) },
                values,
                world,
              ),
            };
          },
        });
      }
      if (j % 6 === 0) yield;
    }
  }
  /** 这里是不是林子：负的在外面，0 到 1 从林子边往里 */
  const deep = (x: number, z: number) => {
    const g = valueNoise(x / 9.5 + 3.1, z / 9.5 + 7.7, 31) * 0.8 + valueNoise(x / 3.6, z / 3.6, 32) * 0.2;
    return (g - 0.74 + woods * 0.36) / 0.12;
  };
  if (woods > 0) {
    yield* scatter(
      "tree",
      1.9,
      mix(WOODS[trees] ?? WOODS.mixed),
      (x, z) => Math.min(1, Math.max(0, deep(x, z))) * 0.8 + 0.012 * woods,
      (r) => r.of(1.05, 1.75),
      1.5,
    );
    yield* scatter(
      "under",
      1.15,
      mix(UNDER),
      (x, z) => {
        const g = deep(x, z);
        return g < -0.7 ? 0 : g < 0.5 ? 0.34 : 0.12;
      },
      (r) => r.of(0.8, 1.35),
      0.8,
    );
  }
  if (rocks > 0)
    yield* scatter(
      "rock",
      1.5,
      mix(ROCKS),
      (x, z) => 0.16 * rocks * (valueNoise(x / 5 + 11, z / 5 + 2, 33) > 0.5 ? 1.6 : 0.4),
      (r) => r.of(0.6, 1.7) ** 1.3,
      0.7,
    );
  return out;
}
