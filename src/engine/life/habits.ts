import { assetOf, valuesOf } from "../things/catalog";
import { str, type Feel, type Values } from "../things/types";

export type { Habit, Litter, LitterKind } from "./habit-types";
import type { Habit, Litter, LitterKind } from "./habit-types";
const pick =
    (...keys: string[]) =>
    (v: Values) =>
      keys.map((k) => str(v, k)),
  LEAVES = pick("light", "main", "main"),
  leaves = (many: number, size = 0.1, kind: LitterKind = "leaf"): Litter => ({
    kind,
    many,
    size,
    inks: LEAVES,
  }),
  petals = (many: number, keys: string[], size = 0.055, need?: string): Litter => ({
    kind: "petal",
    many,
    size,
    need,
    inks: pick(...keys),
  });

/** 树干：偏两度半就到头，颤得快、收得快；树冠慢它一倍多，叶子再各抖各的。三层不踩在一个点子上 */
const TRUNK = { flex: 0.036, hz: 3.6, hush: 0.2, take: 0.1, shape: 2 },
  /** 灌木的主枝：短、细，软一点 */ TWIGS = { flex: 0.1, hz: 3.8, hush: 0.24, take: 0.4, shape: 1.1 },
  /** 细高的（竹子、小树苗）：杆子本身就弯得多 */ CANE = {
    flex: 0.13,
    hz: 1.7,
    hush: 0.1,
    take: 0.6,
    shape: 1.2,
  },
  TREE: Habit = { give: 0.72, hz: 1.45, hush: 0.1, rustle: 1, litter: [leaves(5)], wood: TRUNK },
  SHRUB: Habit = {
    give: 4,
    hz: 1.6,
    hush: 0.14,
    rustle: 0.9,
    soft: true,
    litter: [leaves(3, 0.075)],
    wood: TWIGS,
  },
  PLANT: Habit = {
    give: 1.6,
    hz: 2.5,
    hush: 0.12,
    rustle: 0.6,
    soft: true,
    stem: { most: 0.6, arc: 0.6, head: 0.2 },
  },
  stalk = (most: number, arc: number, head: number) => ({ stem: { most, arc, head } }),
  LAMP: Habit = { give: 0.32, hz: 2.6, hush: 0.09, rustle: 0 },
  /** 又硬又重的。give 是轻重：球一般快地撞上来，石灯笼歪半度，礼物盒歪四度 */
  heavy = (give: number, hz = 5, hush = 0.3, rustle = 0): Habit => ({ give, hz, hush, rustle, stiff: true });

/** 和同类不一样的几种。没写到的按自己那一类走 */
const ODD: Record<string, Habit> = {
  "cherry-tree": {
    ...TREE,
    litter: [{ ...petals(26, ["light", "main", "main"], 0.085), every: 1.5 }],
  },
  "flower-tree": {
    ...TREE,
    litter: [{ ...petals(15, ["petal", "petal"], 0.085, "blooms"), every: 2.6 }, leaves(3)],
  },
  "autumn-tree": {
    ...TREE,
    litter: [{ ...leaves(20, 0.12), inks: pick("light", "main", "main", "warm", "warm"), every: 2 }],
  },
  "fruit-tree": {
    ...TREE,
    litter: [{ kind: "fruit", many: 2, size: 0.07, inks: pick("red"), need: "fruits" }, leaves(4)],
  },
  /* 细枝条的：掉得少，沙沙地多摆几下 */
  "willow-tree": {
    ...TREE,
    give: 0.55,
    hz: 0.95,
    hush: 0.07,
    rustle: 1.7,
    litter: [leaves(5, 0.14, "thin")],
  },
  "bamboo-tree": {
    ...TREE,
    give: 1,
    hz: 1.2,
    hush: 0.07,
    rustle: 1.8,
    wood: CANE,
    litter: [leaves(5, 0.15, "thin")],
  },
  "fir-tree": { ...TREE, give: 0.55, rustle: 0.8, litter: undefined },
  "column-tree": { ...TREE, give: 0.65 },
  "sapling-tree": { ...TREE, give: 1.2, hz: 1.7, soft: true, litter: [leaves(2, 0.075)], wood: CANE },
  hedge: { ...SHRUB, give: 1.6, litter: [leaves(2, 0.065)] },
  "flower-bush": {
    ...SHRUB,
    bloom: true,
    litter: [petals(6, ["petal", "tip", "tip"], 0.065), leaves(2, 0.075)],
  },
  hydrangea: { ...SHRUB, bloom: true, litter: [petals(6, ["one", "two"], 0.045)] },
  daisy: { ...PLANT, ...stalk(0.62, 0.5, 0.35), bloom: true, litter: [petals(2, ["white"], 0.036)] },
  tulip: { ...PLANT, ...stalk(0.58, 0.35, 0.45), bloom: true, litter: [petals(1, ["one", "two"], 0.05)] },
  lavender: {
    ...PLANT,
    ...stalk(0.56, 0.3, 0.3),
    bloom: true,
    litter: [petals(3, ["purple", "pale"], 0.022)],
  },
  sunflower: {
    ...PLANT,
    ...stalk(0.32, 0.2, 0.7),
    give: 1.2,
    hz: 1.7,
    bloom: true,
    litter: [petals(2, ["petal"], 0.06)],
  },
  clover: { ...PLANT, ...stalk(0.62, 0.8, 0.1), bloom: true },
  dandelion: {
    ...PLANT,
    ...stalk(0.62, 0.4, 0.3),
    bloom: true,
    litter: [{ kind: "fluff", many: 12, size: 0.055, inks: pick("white"), need: "clocks" }],
  },
  reed: { ...PLANT, ...stalk(0.36, 0.3, 0.7), hz: 1.5, hush: 0.07, rustle: 1.1 },
  reeds: { ...PLANT, ...stalk(0.34, 0.25, 0.35), hz: 1.5, hush: 0.07, rustle: 1.1 },
  poppy: { ...PLANT, ...stalk(0.66, 0.55, 0.6), bloom: true },
  iris: { ...PLANT, ...stalk(0.5, 0.35, 0.4), bloom: true },
  "lily-of-the-valley": { ...PLANT, ...stalk(0.55, 0.6, 0.5), bloom: true },
  hosta: { ...PLANT, ...stalk(0.52, 0.9, 0) },
  "broad-tuft": { ...PLANT, ...stalk(0.52, 0.9, 0) },
  /* 肉乎乎、硬邦邦的，几乎不动 */
  agave: { ...PLANT, ...stalk(0.16, 0.5, 0), give: 0.4, rustle: 0.1, soft: false },
  succulent: { ...PLANT, ...stalk(0.07, 0.6, 0), give: 0.2, rustle: 0, soft: false },
  cactus: heavy(0.3, 5, 0.25),
  /* 秆是硬的，可是高、穗又重：一把推过去整根从根上倒，穗子慢半拍再点一下头 */
  "wheat-field": { ...PLANT, ...stalk(0.56, 0.22, 0.75), crop: true },
  "rapeseed-field": { ...PLANT, ...stalk(0.54, 0.35, 0.5), crop: true },
  "flower-arch": { give: 0.12, hz: 3.2, hush: 0.1, rustle: 0.9, bloom: true },
  signpost: { give: 0.35, hz: 3.4, hush: 0.1, rustle: 0 },
  birdhouse: { give: 0.5, hz: 2.8, hush: 0.08, rustle: 0 },
  "paper-lantern": { give: 0.75, hz: 1.9, hush: 0.1, rustle: 0 },
  "path-lamp": LAMP,
  "hanging-lamp": LAMP,
  /* 架子是硬的，几乎不动，动的是上面的布、叶子 */
  clothesline: { give: 0.1, hz: 2.4, hush: 0.09, rustle: 1.1 },
  "string-lights": { give: 0.12, hz: 2, hush: 0.08, rustle: 1 },
  "grape-arbor": { give: 0.08, hz: 3, hush: 0.1, rustle: 0.9 },
  "flower-bed": { give: 0.05, hz: 2.6, hush: 0.12, rustle: 1, bloom: true },
  scarecrow: { give: 0.6, hz: 2.2, hush: 0.07, rustle: 0.8 },
  mailbox: { give: 0.3, hz: 3.2, hush: 0.1, rustle: 0 },
  "veg-plot": { ...PLANT, ...stalk(0.36, 0.5, 0.1), hz: 2.8, hush: 0.15, leaves: true },
  "street-lamp": { give: 0.2, hz: 2.8, hush: 0.09, rustle: 0.5 },
  "stone-lantern": heavy(0.16, 7, 0.4),
  barrel: heavy(0.55, 4.4, 0.24),
  crate: heavy(0.5, 5.6),
  "gift-pile": heavy(0.95, 5.8, 0.22),
  woodpile: heavy(0.14, 7, 0.4),
  beehive: heavy(0.36, 5),
  pumpkins: heavy(0.5, 4.8, 0.26, 0.5),
  pot: heavy(0.8, 5, 0.2, 1),
  pots: heavy(0.8, 5, 0.2, 1),
  cart: heavy(0.4, 4, 0.24, 0.6),
  sleigh: heavy(0.45, 2.8, 0.2, 0.5),
  ladder: heavy(0.7, 3.2, 0.16, 0.6),
  easel: heavy(0.9, 3.4, 0.16),
  spyglass: heavy(0.8, 3, 0.15),
  gramophone: heavy(0.55, 4.6, 0.22),
  "book-stack": heavy(0.5, 5.4, 0.24),
  bicycle: heavy(1, 3, 0.13, 0.7),
  weathervane: heavy(0.7, 3.6, 0.13),
  parasol: heavy(0.7, 2.3, 0.13),
  rowboat: { ...heavy(0.3, 3.4, 0.26), boat: true },
  raft: { ...heavy(0.2, 3.6, 0.28), boat: true },
  lily: { ...PLANT, stem: undefined, soft: false, boat: true },
  lotus: { ...PLANT, ...stalk(0.36, 0.3, 0.7), hz: 1.5, hush: 0.08, bloom: true },
  /* 拴在地上的一根线：一拨就歪过去，飘飘地回来 */
  kite: { give: 5, hz: 0.6, hush: 0.2, rustle: 0.4 },
};
const KIN: Record<string, Habit> = { tree: TREE, shrub: SHRUB, plant: PLANT };

/** 这样东西会怎么动。石头、路、墙、房子不动，返回空的 */
export const habitOf = (id: string | undefined): Habit | undefined => {
  const a = id ? assetOf(id) : undefined,
    h = a && (a.habit ?? ODD[a.id] ?? KIN[a.group]);
  return h && h.give > 0 ? h : undefined;
};
/**
 * 一根根秆子站着的那几样，把“多高、歪多少、怎么弯、梢头多重”挤成一个整数，藏在实例矩阵没人用的那一格里。
 * 负的，和“原点离地多高”（正的）分开。tall 是多高，米；give、firm 是调过的晃动幅度、软硬
 */
export const stemCode = (
  id: string | undefined,
  tall: number,
  { give = 1, firm = 0.5 }: Partial<Feel> = {},
) => {
  const stem = id && habitOf(id)?.stem;
  if (!stem || tall < 0.03) return 0;
  const digit = (v: number) => Math.min(9, Math.max(0, Math.round(v * 9))),
    /* 越高，力臂越长，越容易推开 */
    most = stem.most * Math.min(1.4, Math.max(0.6, (tall / 0.45) ** 0.35)) * give * 2 ** (0.4 - 0.8 * firm);
  return -(
    Math.min(999, Math.max(3, Math.round(tall * 100))) +
    1000 * Math.min(99, Math.round(most * 100)) +
    100000 * digit(stem.arc * 2 ** (1.3 - 2.6 * firm)) +
    1000000 * digit(stem.head)
  );
};
/** 掉下来的那一片该是什么颜色，按这样东西现在的数来 */
export const inksOf = (id: string, l: Litter, kit: Values, own?: Values, seed?: number) => {
  const v = valuesOf(assetOf(id)!, kit, own, seed);
  if (l.need && !v[l.need]) return [];
  return l.inks(v).filter((c) => typeof c === "string");
};
