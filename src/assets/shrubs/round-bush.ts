import * as T from "three";
import { dice, lump, type Lump } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, type Asset, type Detail, type Knob, type Values } from "../../engine/things/types";
import { Crown, dome, scatter } from "../trees/parts/crown";
import { ROUND_LEAF } from "../trees/round-tree";
import { depthIn, footlings, lumps } from "./arrange";
import { sprigs } from "./bushy";
import { FLUSH, FOOT, GREENS, inkKnobs, inkOf, kinds, LEAF, settle, STEM, stubs } from "./common";

/** 圆球灌木、花灌木、玫瑰丛共用的数。高矮、几团不一样，默认值各给各的 */
export const roundKnobs = (
  at: {
    wide: number;
    high: number;
    lobes: number;
    lumpy: number;
    leaf?: number;
  },
  /** 每丛各不相同：哪几个数从几到几 */ roam: Record<string, [lo: number, hi: number]> = {},
): Knob[] => plainKnobs(at).map((k) => (k.t === "num" && roam[k.key] ? { ...k, roam: roam[k.key] } : k));
const plainKnobs = (at: Parameters<typeof roundKnobs>[0]): Knob[] => [
  { t: "num", key: "wide", name: "多宽", min: 0.26, max: 0.7, step: 0.02, at: at.wide, u: "米", d: 2 },
  { t: "num", key: "high", name: "多高", min: 0.6, max: 1.8, step: 0.05, at: at.high, u: "倍", d: 2 },
  { t: "num", key: "lobes", name: "几团拼成", min: 1, max: 7, step: 1, at: at.lobes, d: 0 },
  { t: "num", key: "lumpy", name: "几团错开多少", min: 0, max: 1, step: 0.05, at: at.lumpy, d: 2 },
  {
    t: "num",
    key: "leaf",
    name: "叶子多大",
    min: 0.6,
    max: 1.6,
    step: 0.05,
    at: at.leaf ?? 1,
    u: "倍",
    d: 2,
  },
  { t: "num", key: "plump", name: "叶子多宽", min: 0.5, max: 1.3, step: 0.05, at: 1, u: "倍", d: 2 },
  { t: "num", key: "thick", name: "叶子多密", min: 0.6, max: 1.5, step: 0.05, at: 1, u: "倍", d: 2 },
  { t: "num", key: "stars", name: "外面的叶簇", min: 0, max: 2, step: 0.1, at: 1, u: "倍", d: 1 },
  { t: "num", key: "flare", name: "叶尖往外翘", min: 0, max: 2, step: 0.05, at: 1, d: 2 },
  { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 0.62, d: 2 },
];
export type Body = {
  l: Lump;
  /** 身子中心，花都朝着背离它的方向开 */ mid: T.Vector3;
  /** 叶子多长 */ leaf: number;
  /** 往这个方向看，叶子最外面在哪。room 是要给花留多宽 */ sit(dir: T.Vector3, room: number): T.Vector3;
  /** 匀匀地挑 n 个能开花的方向 */ around(n: number, low: number, seed: number): T.Vector3[];
};
/**
 * 几团叶子挤成的身子。每团和圆冠树的树冠是同一种搭法：里面一层层往下叠，外面盖几朵摊开的叶簇。
 * 有 bare 的，整团抬起来，底下露出几根枝干；more 趁还没上色，再添几枝
 */
export const roundBody = (
  v: Values,
  i: number,
  detail: Detail,
  more?: (crown: Crown, size: { R: number; H: number; mid: T.Vector3; leaf: number }) => void,
): Body => {
  const l = lump(),
    r = dice(i * 97 + 41),
    R = num(v, "wide") * r.of(0.95, 1.05),
    H = R * 1.12 * num(v, "high") * r.of(0.94, 1.06),
    far = detail === 2,
    ink = inkOf(v),
    leaf = 0.138 * num(v, "leaf") * (R / 0.48) ** 0.4,
    thick = num(v, "thick"),
    bare = Number(v.bare ?? 0),
    flush = Number(v.flush ?? 0),
    form = {
      ...ROUND_LEAF,
      half: ROUND_LEAF.half * 1.04 * num(v, "plump"),
      rise: -0.24,
      ragged: 0.07,
      grain: 2 as const,
    },
    crown = new Crown(l.leafy, detail, ink, num(v, "depth")),
    lobes = lumps({
      radius: R * 0.86,
      high: H * 0.93,
      count: num(v, "lobes"),
      lumpy: num(v, "lumpy"),
      seed: i * 7 + 3,
    }),
    mid = new T.Vector3(0, H * 0.3 + bare, 0);
  for (const o of lobes) o.at.y += bare;
  lobes.forEach((me, n) => {
    const from = crown.blades.length,
      /* 这一团露在外面的面积，按叶子的大小算要铺几片 */
      area = (me.radius * (me.radius + me.high) * 0.5) / (leaf * leaf * form.half * 2);
    dome(crown, {
      at: me.at,
      R: me.radius,
      squash: me.high / me.radius,
      form,
      shellForm: { ...form, grain: 3 },
      leaf,
      shell: Math.round(area * 16.5 * thick),
      stars: Math.round(area * 1.9 * num(v, "stars")),
      /* 抬起来的，底下收得圆一点，枝干才露得出来 */
      low: bare > 0.04 ? -0.5 : Math.max(-0.75, -me.at.y / me.high + 0.12),
      seed: i * 131 + n * 17 + 1,
      hem: Math.round((me.radius / leaf) * 5),
      hang: 0.7,
      lift: 1.15 * num(v, "flare"),
      rear: [0, 0.6],
      snug: 0.01,
      pith: 0.78,
      lit: n ? -0.08 : -0.03,
      inkOf: flush
        ? (dir, luck) => (dir.y > 0.3 + luck * 0.5 - flush * 0.2 && flush > luck ? FLUSH : undefined)
        : undefined,
    });
    /* 扎进别的团里的叶子看不见，不要 */
    const tip = new T.Vector3();
    for (let k = crown.blades.length - 1; k >= from; k--) {
      const b = crown.blades[k];
      tip.copy(b.at).addScaledVector(b.along, b.length * 0.6);
      if (lobes.some((o) => o !== me && depthIn(tip, o) < 0.88)) crown.blades.splice(k, 1);
    }
  });
  more?.(crown, { R, H, mid, leaf });
  crown.bake();
  if (bare > 0.04) {
    /* 小树：一根主干，顶上分几杈钻进叶子里 */
    const lean = new T.Vector3(r.of(-0.04, 0.04), 0, r.of(-0.04, 0.04)),
      fork = lean.clone().setY(bare + H * 0.12);
    limb(
      {
        path: [
          new T.Vector3(0, -0.03, 0),
          lean
            .clone()
            .multiplyScalar(-0.5)
            .setY(bare * 0.5),
          fork,
        ],
        radius: (t) => 0.034 * (1.25 - 0.5 * t ** 0.6),
        around: far ? 4 : 7,
        rows: far ? 2 : 5,
        colours: STEM,
        seed: i + 3,
      },
      l.solid,
    );
    if (!far)
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + i,
          out = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R * 0.46);
        limb(
          {
            path: [
              fork.clone().setY(bare * 0.82),
              fork
                .clone()
                .addScaledVector(out, 0.5)
                .setY(bare + H * 0.12),
              fork
                .clone()
                .add(out)
                .setY(bare + H * 0.34),
            ],
            radius: (t) => 0.021 * (1 - 0.5 * t),
            around: 5,
            rows: 3,
            colours: STEM,
            open: () => 0.7,
            seed: i + k + 9,
          },
          l.solid,
        );
      }
  } else if (!far) stubs(l.solid, { reach: R * 0.5, high: H * 0.36, thick: 0.02, count: 4, seed: i + 3 });
  footlings(l.leafy, {
    radius: R * (bare > 0.04 ? 0.6 : 1.02),
    count: far ? 6 : bare > 0.04 ? 8 : 19,
    size: 0.1,
    ink: FOOT,
    under: ink,
    seed: i * 5 + 2,
    rows: [4, 3, 0][detail],
  });
  return {
    l,
    mid,
    leaf,
    sit: (dir, room) => mid.clone().addScaledVector(dir, crown.reach(mid, dir, room)),
    around: (n, low, seed) =>
      scatter(n, 0.96, low, seed).map((d) => new T.Vector3(d.x * R, d.y * H * 0.7, d.z * R).normalize()),
  };
};
/** 最近几丛最细那一级的身子：花、果子长在哪，三级都照它定，换级时才不会跳 */
const known = new Map<string, Body>();
/** 身子，和找花开在哪用的那一份。细的那级两份本来就是同一个，不用造两遍 */
export const bodyPair = (v: Values, i: number, detail: Detail) => {
  const key = i + JSON.stringify(v),
    me = detail ? undefined : roundBody(v, i, 0);
  if (me) known.set(key, me);
  let spot = me ?? known.get(key);
  if (!spot) known.set(key, (spot = roundBody(v, i, 0)));
  for (const k of known.keys()) {
    if (known.size <= 16) break;
    known.delete(k);
  }
  return { l: (me ?? roundBody(v, i, detail)).l, body: spot };
};
/** 灌木脚下：草退到叶子外沿，露一点土，紧挨着的草矮下去，贴地的小叶才看得见 */
export const roundFoot = (v: Values) => ({
  span: 0.45,
  foot: num(v, "wide") * (Number(v.bare ?? 0) > 0.04 ? 0.5 : 0.9),
  bare: 0.07,
  lush: -0.55,
  stem: { r: 0.08, top: num(v, "wide") * num(v, "high") + Number(v.bare ?? 0) },
});

/** 圆球灌木：一朵朵圆叶簇挤成的圆丘，外面嫩绿，叶簇底下压着暗色 */
export const roundBush: Asset = {
  id: "round-bush",
  name: "圆球灌木",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  /* 几份是照着骰子配的，六副里正好都有。别的几样也是这样配 */
  plain: 14.5,
  styles: [
    { name: "嫩叶发红", values: { flush: 0.9, lumpy: 0.7 }, wild: 2.5 },
    { name: "云朵", values: { lobes: 6, lumpy: 0.95, wide: 0.56, high: 1, thick: 0.85 }, wild: 33 },
    { name: "小树形", values: { bare: 0.26, wide: 0.42, high: 1.1, lobes: 3 }, wild: 30 },
    { name: "馒头", values: { lobes: 1, lumpy: 0, wide: 0.54, high: 0.75 }, wild: 20 },
  ],
  staging: {
    as: ["far", "pair", "near"],
    mood: ["garden", "village", "town", "farm", "valley"],
    wide: 0.5,
    most: 4,
  },
  knobs: [
    ...roundKnobs(
      { wide: 0.5, high: 1.15, lobes: 4, lumpy: 0.55 },
      { wide: [0.42, 0.56], high: [0.95, 1.4], lumpy: [0.35, 0.75], leaf: [0.95, 1.4], plump: [0.8, 1.1] },
    ),
    {
      t: "num",
      key: "bare",
      name: "露出多高的枝干",
      min: 0,
      max: 0.5,
      step: 0.02,
      at: 0,
      u: "米",
      d: 2,
      zone: "trunk",
    },
    { t: "num", key: "flush", name: "嫩叶发红", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "num", key: "sprigs", name: "冒出几枝", min: 0, max: 7, step: 1, at: 0, d: 0, roam: [0, 5] },
    ...inkKnobs(LEAF, [GREENS.fresh, GREENS.cool, GREENS.dark, GREENS.gold]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `round-bush|${i}|${JSON.stringify(v)}`,
      make: (detail) =>
        roundBody(v, i, detail, (crown, { R, H, mid, leaf }) =>
          sprigs(crown, { count: num(v, "sprigs"), R, H, mid, size: leaf * 1.05, ink: inkOf(v), seed: i }),
        ).l,
    })),
  lay: (site, v) => settle(site, roundFoot(v)),
};

export default roundBush;
