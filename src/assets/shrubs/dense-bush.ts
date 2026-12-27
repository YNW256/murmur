import * as T from "three";
import { dice, lump, place, type Leafy, type Lump } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { KINDS, kinds } from "./common";
import { FINE, moundParts, type Mound } from "./mound";

/** 原大小时笔的半径，和那时候它放大几倍 */
export const DENSE = { span: 0.7, size: 0.76 };

const moundOf = (v: Values, i: number): Mound => ({
  seed: 109 + i * 37,
  dye: 67 + i * 13,
  full: num(v, "full"),
  leaf: num(v, "leaf"),
  plump: num(v, "plump"),
  spread: num(v, "spread"),
  stem: num(v, "stem"),
  apart: num(v, "apart"),
  vary: num(v, "vary"),
  speck: num(v, "speck"),
  hue: num(v, "hue"),
  light: str(v, "light"),
  main: str(v, "main"),
  deep: str(v, "deep"),
});
/** 枝叶铺开多大，米。s 是放大几倍 */
const spreadOf = (v: Values, s: number) =>
  s * (0.55 * num(v, "spread") + 0.36 * num(v, "leaf") * Math.max(1, num(v, "plump") * 0.6));
/** 用半径 r 的笔放一丛，枝叶铺开多大 */
export const denseReach = (v: Values, r: number) => spreadOf(v, (r / DENSE.span) * DENSE.size);
const P = new T.Vector3(),
  N = new T.Vector3(),
  C = new T.Color();
/** 搬一片叶子、一根枝条进来。t 是这一点离根多远 */
const carry = (
  into: Leafy,
  g: T.BufferGeometry,
  hub: T.Vector3,
  sway: number,
  luck: number,
  at: (i: number) => [t: number, side: number],
) => {
  const [p, n, c] = ["position", "normal", "color"].map((k) => g.getAttribute(k) as T.BufferAttribute),
    first = into.pos.length / 3;
  for (let i = 0; i < p.count; i++) {
    P.fromBufferAttribute(p, i);
    N.fromBufferAttribute(n, i);
    C.fromBufferAttribute(c, i);
    const [t, side] = at(i);
    into.put({ p: [P.x, P.y, P.z], n: [N.x, N.y, N.z], ink: C, side }, [hub.x, hub.y, hub.z], sway, t, luck);
  }
  const x = g.index!;
  for (let i = 0; i < x.count; i += 3)
    into.tri(first + x.getX(i), first + x.getX(i + 1), first + x.getX(i + 2));
};
const denseBody = (v: Values, i: number, detail: Detail): Lump => {
  const l = lump(),
    rows = [FINE, 6, 4][detail],
    { twigs, foliage } = moundParts(moundOf(v, i), rows),
    r = dice(i * 41 + 9),
    root = new T.Vector3();
  if (detail < 2)
    for (const { geometry, end } of twigs)
      carry(l.leafy, geometry, end ?? root, 0.25, 0.5, (k) => [end ? (Math.floor(k / 5) / 4) ** 2 : 0, 1]);
  for (const f of foliage)
    carry(l.leafy, f.geometry, f.root, 0.7, r(), (k) =>
      k ? (k > 3 * (rows - 1) ? [1, 0] : [Math.ceil(k / 3) / rows, Math.abs(((k - 1) % 3) - 1)]) : [0, 0],
    );
  for (const { geometry } of [...twigs, ...foliage]) geometry.dispose();
  return l;
};

/** 密叶灌木：一簇簇宽叶叠成一团。草地里自己长的、画笔种下的都是它 */
export const denseBush: Asset = {
  id: "dense-bush",
  name: "密叶灌木",
  group: "shrub",
  place: "point",
  span: DENSE.span,
  looks: 6,
  /*
   * 几份是照着骰子配的：六副里两副平常、四副各不相同，种子是 6 的倍数时正好是平常那副。
   * 平常那副是定稿的样子，一个数都不动，六副里占两副；另外几副只差一点点：疏密、深浅。
   * 差别写成整套的，不写在各个数上，不然每一丛都会跟着偏一点，就没有一丛是定稿的了
   */
  plain: 2,
  styles: [
    { name: "疏朗", values: { full: 0.6, spread: 1.2, leaf: 0.95 }, wild: 2 },
    { name: "嫩绿", values: { light: "#c3df78", main: "#73ab5a", deep: "#48895a" }, wild: 5.18 },
    { name: "茂密", values: { full: 0.8, spread: 1.1, leaf: 0.85 }, wild: 0.4 },
    { name: "深绿", values: { light: "#a3cc70", main: "#559559", deep: "#36775a", spread: 1.25 }, wild: 0.4 },
  ],
  staging: {
    as: ["far", "near"],
    mood: ["garden", "village", "valley", "wild", "ruin", "farm"],
    wide: 0.5,
    most: 4,
  },
  knobs: [
    {
      t: "num",
      key: "spread",
      name: "展开",
      min: 0.7,
      max: 1.6,
      step: 0.05,
      at: 1.15,
      u: "倍",
      d: 2,
      zone: "whole",
    },
    {
      t: "num",
      key: "stem",
      name: "枝条高度",
      min: 0,
      max: 2,
      step: 0.05,
      at: 0.05,
      u: "倍",
      d: 2,
      zone: "whole",
    },
    {
      t: "num",
      key: "full",
      name: "疏密",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 0.7,
      u: "倍",
      d: 2,
      zone: "crown",
    },
    {
      t: "num",
      key: "leaf",
      name: "叶片大小",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 0.9,
      u: "倍",
      d: 2,
      zone: "crown",
    },
    {
      t: "num",
      key: "plump",
      name: "叶片宽窄",
      min: 0.4,
      max: 1.5,
      step: 0.05,
      at: 0.85,
      u: "倍",
      d: 2,
      zone: "crown",
    },
    { t: "col", key: "light", name: "外层嫩叶", at: "#b5d773", zone: "crown" },
    { t: "col", key: "main", name: "叶子", at: "#609f59", zone: "crown" },
    { t: "col", key: "deep", name: "里层", at: "#3c805b", zone: "crown" },
    {
      t: "num",
      key: "vary",
      name: "成片深浅",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      zone: "crown",
      more: true,
    },
    {
      t: "num",
      key: "speck",
      name: "逐片深浅",
      min: 0,
      max: 0.5,
      step: 0.01,
      at: 0.08,
      d: 2,
      zone: "crown",
      more: true,
    },
    {
      t: "num",
      key: "hue",
      name: "色相变化",
      min: 0,
      max: 40,
      step: 1,
      at: 10,
      u: "度",
      d: 0,
      zone: "crown",
      more: true,
    },
    {
      t: "num",
      key: "apart",
      name: "叶片避让",
      min: 0,
      max: 1,
      step: 0.05,
      at: 1,
      d: 2,
      zone: "crown",
      more: true,
    },
  ],
  /* 脚边默认不长小草；要长就绕着枝叶的外沿 */
  sown: {
    many: 0,
    around: (_site, _v, { feet: [f] }) => [{ ...f, rx: f.rx * 1.12, rz: f.rz * 1.12 }],
  },
  pieces: (v) =>
    kinds((i) => ({
      key: `dense-bush|${i}|${JSON.stringify(v)}`,
      lawn: true,
      make: (detail) => denseBody(v, i, detail),
    })),
  lay: (site, v) => {
    const r = dice(site.seed * 17 + 3),
      kind = site.seed % KINDS,
      [x, z] = site.points[0],
      /* 第一种长法是定稿的样子，自己长出来的都是它：不再加大小、深浅上的差别 */
      s = (site.r / DENSE.span) * DENSE.size * (kind ? r.of(0.94, 1.06) : 1),
      foot = 0.44 * num(v, "spread") * s;
    return {
      puts: [{ piece: kind, m: place([x, 0.002, z], site.yaw, s), tint: kind ? r.of(0.96, 1.04) : 1 }],
      /* 长在草里：中间那块地上的草照着让花的办法让它；外面的草没有这么细，只是矮一圈 */
      feet: [
        {
          x,
          z,
          rx: foot,
          rz: foot * 0.84,
          yaw: site.yaw,
          clear: 0,
          trim: 0.62,
          dark: 0.22,
          leafy: spreadOf(v, s),
        },
      ],
      blocks: [{ t: "post", x, z, r: 0.07 * s, top: 0.8 * s }],
    };
  },
};

export default denseBush;
