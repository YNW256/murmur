/** 选角：哪几样能站到这个位置上、各占多大一圈。只问它在不在、能当什么，不认名字 */
import { ASSETS, assetOf } from "../../assets";
import type { Asset, Staging } from "../../engine/things/types";
import REACH from "./reach.json";
import { SPARE, TUNED } from "./spare";

export type Role = Staging["as"][number];
type Size = {
  /** 左右、前后各伸多远，厘米。摆的时候照这个方块让开 */ hx: number;
  hz: number;
  /** 当成一个圆有多大：离路、离水边多远照它 */ room: number;
  /** 树冠伸出去多远。不是树就没有 */ crown?: number;
  tall: number;
  /** 正面到哪 */ front: number;
};
const reach = REACH as unknown as Record<
    string,
    [hx: number, hz: number, tall: number, front: number, crown: number]
  >,
  stagings = new Map<string, Staging | undefined>(),
  sizes = new Map<string, Size>();

/** 自己写的，没写就看兜底的表；有几样再照 TUNED 收一收 */
export const stagingOf = (id: string): Staging | undefined => {
  if (!stagings.has(id)) {
    const s = assetOf(id)?.staging ?? SPARE.get(id);
    stagings.set(id, s && { ...s, ...TUNED[id] });
  }
  return stagings.get(id);
};
/** 占多大。量过的照量的（scripts/reach.mjs），新来的还没量就照它自己写的 */
export const sizeOf = (id: string): Size => {
  let s = sizes.get(id);
  if (s) return s;
  const a = assetOf(id),
    span = (a?.span ?? 0.3) * 100,
    wide = (a?.staging?.wide ?? 0) * 100 || span * 0.7,
    tree = a?.group === "tree",
    [hx, hz, tall, front, crown] = reach[id] ?? [
      wide,
      wide,
      tree ? 200 : 80,
      wide,
      Math.max(wide, span * 1.3),
    ],
    /* 石头脚边散着的小碎石不算 */
    loose = a?.group === "stone" ? 0.8 : 1,
    /* 树干：根脚和下垂的枝子不全算 */
    trunk = Math.max(22, Math.min(44, (hx + hz) * 0.28));
  s = tree
    ? { hx: trunk, hz: trunk, room: trunk, crown, tall, front }
    : { hx: hx * loose, hz: hz * loose, room: Math.max(8, (hx + hz) * 0.46 * loose), tall, front };
  sizes.set(id, s);
  return s;
};
/** 有多压得住场面：高的、宽的都算。小屋一百七上下，帐篷一百一，一块奇石八九十 */
export const heft = (id: string) => {
  const { hx, hz, tall } = sizeOf(id);
  return (tall * 0.6 + (hx + hz) * 0.4) * (stagingOf(id)?.k ?? 1);
};
/** 一处最多几个 */
export const mostOf = (id: string) => {
  const s = stagingOf(id),
    { group, place } = assetOf(id) ?? {};
  /* 路、篱笆、溪水画几道都行 */
  if (place === "line") return 40;
  return (
    s?.most ?? (group === "tree" || group === "plant" ? 40 : group === "shrub" || group === "stone" ? 6 : 1)
  );
};

/**
 * 照气氛抽人的时候，除了它自己说能当什么，还看个头：写在头一个的才算本行。
 * 房子能当远景，可不能当脚边的点缀；大件不往手边塞。配方里点了名的不受这个管
 */
const suits = (a: Asset, role: Role, s: Staging) => {
  const { hx, hz, tall } = sizeOf(a.id),
    half = (hx + hz) / 2,
    small = (wide: number, high: number) => half <= wide && tall <= high,
    big = a.group === "tree" || a.group === "build";
  switch (role) {
    case "hero":
      return s.as[0] === "hero";
    case "tree":
      return a.group === "tree" && s.as[0] === "tree";
    case "near":
      return a.group !== "tree" && small(62, 135);
    case "far":
      return !big && small(60, 125);
    case "flower":
      return (a.group === "plant" || a.group === "shrub") && a.place === "point" && small(58, 130);
    case "mid":
      return a.group !== "tree" && small(78, 150);
    case "pair":
      return a.group !== "build" && small(44, 170);
    case "lamp":
      return a.place === "line" || small(60, 175);
    default:
      return true;
  }
};
const pools = new Map<string, string[]>();
const gather = (key: string, keep: (a: Asset, s: Staging) => boolean) => {
  let l = pools.get(key);
  if (!l) {
    l = ASSETS.flatMap((a) => {
      const s = stagingOf(a.id);
      return s && keep(a, s) ? [a.id] : [];
    });
    pools.set(key, l);
  }
  return l;
};
/** 现有的里头，能当 role、又合这几种气氛之一的 */
export const pool = (role: Role, moods: readonly string[], clime: "hot" | "cool" = "cool"): string[] =>
  gather(
    role + ":" + moods.join() + ":" + clime,
    (a, s) =>
      s.as.includes(role) &&
      (!s.clime || s.clime === clime) &&
      s.mood.some((m) => moods.includes(m)) &&
      suits(a, role, s),
  );
/** 能站在天边上的房子 */
export const horizon = (moods: readonly string[]): string[] =>
  gather(
    "天边:" + moods.join(),
    (a, s) =>
      a.group === "build" &&
      a.place === "point" &&
      sizeOf(a.id).tall > 130 &&
      s.mood.some((m) => moods.includes(m)),
  );
const kinds = new Map<string, string | undefined>();
/** id 没有了，挑一样最像的顶上：能当的一样、合的气氛一样、差不多大。实在没有就空着 */
export const standIn = (id: string): string | undefined => {
  if (assetOf(id)) return id;
  if (kinds.has(id)) return kinds.get(id);
  const was = SPARE.get(id),
    big = reach[id] ? Math.max(...reach[id].slice(0, 2), reach[id][4]) : 40;
  let best: string | undefined,
    most = 0;
  if (was)
    for (const a of ASSETS) {
      const s = stagingOf(a.id);
      if (!s || !s.as.includes(was.as[0]) || !fits(a, was.as[0])) continue;
      const both = s.mood.filter((m) => was.mood.includes(m)).length,
        size = sizeOf(a.id),
        score = both + 0.2 - Math.abs(Math.log((size.crown ?? Math.max(size.hx, size.hz)) / big)) * 0.8;
      if (both && (!best || score > most)) [best, most] = [a.id, score];
    }
  kinds.set(id, best);
  return best;
};
/** 画线的顶画线的，点着放的顶点着放的 */
const LINES = new Set<Role>(["path", "fence"]),
  fits = (a: Asset, role: Role) => !LINES.has(role) || a.place === "line";
