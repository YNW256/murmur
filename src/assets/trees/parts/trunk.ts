import * as T from "three";
import { blend, ink, smooth, type Solid } from "../../../engine/kit/clay";
import { limb, type WoodInk } from "../../../engine/kit/limb";
import type { Detail } from "../../../engine/things/types";

export type TrunkShape = {
  /** 从地面到树冠里经过的点 */ path: T.Vector3[];
  /** 树干中段的半径，米 */ thick: number;
  /** 梢头还剩几成粗 */ taper?: number;
  /** 根部撑开多少，分几股 */ flare?: number;
  toes?: number;
  turn?: number;
  colours: WoodInk;
  /** 树冠从多高开始遮光 */ shade: number;
  seed: number;
  /** 几根里的一根，比较细：少切几刀 */ slim?: boolean;
  /** 树冠稀，梢头藏不住的：封上口 */ cap?: boolean;
  /** 自己定粗细，不用上面那条直线：主梢和树干是同一根的时候要用。头上封成圆的 */ fat?(t: number): number;
};
/** 树干走到几成的地方有多粗 */
export const girth = (thick: number, taper: number) => (t: number) => thick * (1.12 - (1.12 - taper) * t);
/** 树冠底下的树枝和树干是暗的，贴着地的那一圈也暗 */
const openUnder = (shade: number) => (p: T.Vector3) =>
  (0.5 + 0.5 * smooth(-0.02, 0.12, p.y)) * (1 - 0.62 * smooth(shade * 0.62, shade * 1.15, p.y));

/** 树干：矮胖，根部分成几股撑开，身上有几道浅棱 */
export const trunk = (into: Solid, s: TrunkShape, detail: Detail) => {
  const flare = s.flare ?? 1.3,
    toes = s.toes ?? 5,
    turn = s.turn ?? 0,
    taper = s.taper ?? 0.62,
    fat = s.fat ?? girth(s.thick, taper),
    /* 路有多长：撑开的高度按米算，高树矮树的根才一样 */
    tall = s.path.reduce((n, p, i) => (i ? n + p.distanceTo(s.path[i - 1]) : 0), 0);
  limb(
    {
      path: s.path,
      radius: fat,
      cap: s.cap ?? !!s.fat,
      lobe: (a, t) => {
        const low = Math.exp((-t * tall) / (s.thick * 1.45)),
          toe = (0.5 + 0.5 * Math.cos(a * toes + turn)) ** 1.6;
        return (
          1 +
          low * flare * (0.42 + 0.85 * toe * (0.75 + 0.25 * Math.cos(a + turn * 3))) +
          0.07 * Math.cos(a * toes + turn + t * 1.4) * (1 - 0.5 * t) +
          0.035 * Math.cos(a * 3 + turn * 2 + t * 5)
        );
      },
      around: (s.slim ? [14, 8, 5] : [22, 11, 6])[detail],
      rows: (s.fat ? [22, 12, 7] : s.slim ? [10, 6, 4] : [14, 7, 4])[detail],
      colours: s.colours,
      open: openUnder(s.shade),
      stuff: "bark",
      seed: s.seed,
    },
    into,
  );
};
/**
 * 一根枝杈：从树干里分出来，弯一下，伸进树冠。
 * from 是树干正中的一点。枝的根和那里的树干差不多粗，藏在树干皮底下，先顺着树干往上走，
 * 一边收细一边往外张开：露出来的地方是从树干上慢慢鼓出去的，不是一根棍子插上去
 */
export const branch = (
  into: Solid,
  s: {
    from: T.Vector3;
    to: T.Vector3;
    thick: number;
    /** 长出来的地方，上一级有多粗（半径，米） */ stem?: number;
    /** 中间往下坠多少，占长度几成 */ sag?: number;
    tip?: number;
    colours: WoodInk;
    shade: number;
    seed: number;
    /** 末梢的小枝，少切几刀 */ twig?: boolean;
    /** 头露在外面的（断枝）：封上口 */ cap?: boolean;
  },
  detail: Detail,
) => {
  const way = s.to.clone().sub(s.from),
    long = way.length(),
    out = new T.Vector3(way.x, 0, way.z),
    /* 本来就朝天的，不用再拐 */
    side = out.length() / Math.max(1e-6, long),
    stem = Math.min(s.stem ?? s.thick * 1.6, long * 0.4),
    up = new T.Vector3(0, stem * side, 0);
  out.normalize();
  const mid = s.from.clone().lerp(s.to, 0.6);
  mid.y -= long * (s.sag ?? 0.1) * 0.7;
  const path = [
      s.from.clone().addScaledVector(up, -0.95),
      s.from
        .clone()
        .addScaledVector(up, 0.12)
        .addScaledVector(out, stem * side * 0.2),
      s.from.clone().lerp(s.to, 0.28).addScaledVector(up, 0.12),
      mid,
      s.to,
    ],
    far = path.reduce((n, p, i) => (i ? n + p.distanceTo(path[i - 1]) : 0), 0),
    first = into.pos.length / 3;
  limb(
    {
      path,
      radius: (t) => {
        const own = s.thick * (1 - (1 - (s.tip ?? 0.45)) * t);
        /* 根上比树干细一丁点，藏得住；走出两三个树干那么远，才是它自己的粗细 */
        return own + Math.max(0, stem * 0.8 - own) * (1 - smooth(0, stem * 3.4, t * far)) ** 1.4;
      },
      around: s.twig ? [5, 4, 3][detail] : [7, 5, 3][detail],
      rows: s.twig ? [4, 2, 1][detail] : [7, 4, 2][detail],
      cap: s.cap,
      colours: s.colours,
      open: openUnder(s.shade),
      stuff: s.twig ? "wood" : "bark",
      seed: s.seed,
    },
    into,
  );
  graft(into, first, s.from, stem, s.colours);
};
/** 刚从树干里露头的那一圈，朝向和颜色跟着树干走，接缝才看不出来；走远了才是枝自己的 */
export const graft = (into: Solid, first: number, from: T.Vector3, stem: number, c: WoodInk) => {
  const n = new T.Vector3(),
    out = new T.Vector3(),
    was = new T.Color(),
    [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)];
  for (let i = first * 3; i < into.pos.length; i += 3) {
    out.set(into.pos[i] - from.x, 0, into.pos[i + 2] - from.z);
    const near = 1 - smooth(stem * 0.95, stem * 2.1, out.length());
    if (near <= 0) continue;
    out.normalize();
    n.fromArray(into.nor, i).lerp(out, near).normalize().toArray(into.nor, i);
    /* 和 limb 里给树干上色是同一个算法，只是换成树干的朝向 */
    was
      .fromArray(into.ink, i)
      .lerp(blend(blend(base, light, smooth(-0.3, 1, out.x * 0.35 + 0.15) * 0.75), shade, 0.12), near)
      .toArray(into.ink, i);
  }
};
