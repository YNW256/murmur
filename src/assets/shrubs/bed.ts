import * as T from "three";
import { blend, dice, ink, lump, type Dice, type Leafy, type Lump } from "../../engine/kit/clay";
import type { LeafInk, Outline } from "../../engine/kit/leaves";
import type { Asset, Detail, Knob, Staging, Values } from "../../engine/things/types";
import { rooted } from "../props/rooted";
import { stalk } from "./arrange";
import { blade, facing, toneOf, whorl, SHAPES } from "./blade";
import { BEDS, kinds, settle } from "./common";

/** 一丛花草共用的架子：几根茎怎么站、脚边的叶子怎么张、怎么登记。每样花只管自己的花长什么样 */
export const UP = new T.Vector3(0, 1, 0);
export const hex = (c: T.Color) => "#" + c.getHexString();
export const flat = (a: number) => new T.Vector3(Math.cos(a), 0, Math.sin(a));

/** 一丛里的一棵：q 是离正中多远（0 到 1），out 是往外的方向，top 是茎顶，dir 是茎顶朝哪 */
export type Stem = {
  k: number;
  q: number;
  a: number;
  out: T.Vector3;
  foot: T.Vector3;
  top: T.Vector3;
  dir: T.Vector3;
  curve: T.Curve<T.Vector3>;
  luck: number;
  r: Dice;
};
/** 几根茎从一处散开站着，中间的高、外面的矮，往外弯一点 */
export const stand = (
  into: Leafy,
  o: {
    n: number;
    /** 梢头散多开、脚下散多开，米 */ wide: number;
    foot?: number;
    high: number;
    /** 外圈矮几成、每根再差几成 */ slope?: number;
    uneven?: number;
    /** 茎多粗 */ fat: number;
    /** 梢头往外歪多少 */ splay?: number;
    ink: LeafInk;
    /** 梢头什么颜色 */ tip?: string;
    detail: Detail;
    turn: number;
    seed: number;
    rows?: number;
  },
): Stem[] =>
  Array.from({ length: o.n }, (_, k) => {
    const r = dice(o.seed * 97 + k * 19 + 60),
      q = o.n > 1 ? Math.sqrt((k + 0.3) / o.n) : 0.12,
      a = o.turn + k * 2.39996 + r.of(-0.3, 0.3),
      out = flat(a),
      uneven = o.uneven ?? 0.12,
      y = o.high * (1 - (o.slope ?? 0.25) * q * q) * r.of(1 - uneven, 1 + uneven * 0.4),
      foot = out.clone().multiplyScalar((o.foot ?? o.wide * 0.4) * q),
      top = out
        .clone()
        .multiplyScalar(o.wide * q)
        .setY(y),
      luck = r(),
      side = new T.Vector3(-out.z, 0, out.x),
      bow = r.of(0.025, 0.06) * (k % 2 ? 1 : -1),
      s = (o.splay ?? 0.35) * q,
      dir = new T.Vector3(out.x * s + r.of(-0.08, 0.08), 1, out.z * s + r.of(-0.08, 0.08)).normalize(),
      curve = stalk(into, {
        /* 每根都软软地弯一点：先往旁边让，再回来。直挺挺的一根是吸管 */
        path: [
          foot,
          foot
            .clone()
            .lerp(top, 0.3)
            .addScaledVector(out, -0.04 * o.wide - 0.006)
            .addScaledVector(side, y * bow)
            .setY(y * 0.34),
          foot
            .clone()
            .lerp(top, 0.68)
            .addScaledVector(side, y * bow * 0.7)
            .setY(y * 0.7),
          top,
        ],
        radius: (t) => o.fat * (1.05 - 0.3 * t),
        low: hex(blend(ink(o.ink.deep), ink(o.ink.main), 0.4)),
        high: o.tip ?? o.ink.light,
        rows: [Math.max(6, o.rows ?? 0), 4, 2][o.detail],
        around: [5, 3, 3][o.detail],
        luck,
      });
    return { k, q, a, out, foot, top, dir, curve, luck, r };
  });

/** 从脚下张开的长叶：里面的立着，外面的往外倒 */
export const basal = (
  into: Leafy,
  o: {
    n: number;
    outline: Outline;
    long: number;
    /** 最宽处的一半，占长度几成 */ half: number;
    /** 从里到外，离竖直倒多少，弧度 */ lean: [number, number];
    /** 叶尖弯下来多少 */ bow: number;
    cup?: number;
    /** 脚下散多开，米 */ wide: number;
    ink: LeafInk;
    detail: Detail;
    turn: number;
    seed: number;
    /** 近处切几刀 */ rows?: number;
    /** 叶面朝着自己的轴转多少 */ twist?: number;
    lit?: [number, number];
    sway?: number;
  },
) => {
  const n = Math.round(o.n * (o.detail === 2 ? 0.7 : 1)),
    [lo, hi] = o.lit ?? [0.85, 0.5];
  for (let k = 0; k < n; k++) {
    const r = dice(o.seed * 83 + k * 13 + 7),
      q = Math.sqrt((k + 0.4) / n),
      a = o.turn + k * 2.39996 + r.of(-0.3, 0.3),
      out = flat(a),
      lean = o.lean[0] + (o.lean[1] - o.lean[0]) * q + r.of(-0.06, 0.06),
      along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
      face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean)),
      long = o.long * r.of(0.8, 1.1) * (1.04 - 0.14 * q);
    blade(
      into,
      {
        outline: o.outline,
        length: 1,
        half: o.half * r.of(0.9, 1.1) * (o.detail === 2 ? 1.25 : 1),
        rise: -o.bow * (0.35 + 0.65 * q) * r.of(0.7, 1.2),
        curl: 0.04 + o.bow * 0.12,
        cup: o.cup ?? 0.4,
        rows: [o.rows ?? 7, 4, 0][o.detail],
        fold: 0.035,
      },
      toneOf(o.ink, lo + (hi - lo) * q + r.of(-0.12, 0.12), r),
      facing(
        out
          .clone()
          .multiplyScalar(o.wide * q)
          .setY(-0.008),
        along,
        face.applyAxisAngle(along, r.of(-1, 1) * (o.twist ?? 0.4)),
        long,
      ),
      {
        hub: out,
        puff: new T.Vector3(out.x * 0.35, 0.94, out.z * 0.35).normalize(),
        own: 0.2,
        soft: true,
        sway: o.sway ?? 1,
        luck: r(),
      },
    );
  }
};
/** 茎上长的叶子：一圈一圈绕着往上，越高越小。from、to 是从茎的几成长到几成 */
export const cauline = (
  into: Leafy,
  s: Stem,
  o: {
    n: number;
    outline: Outline;
    long: number;
    half: number;
    from: number;
    to: number;
    /** 往上抬多少，弧度 */ up: number;
    bow: number;
    ink: LeafInk;
    detail: Detail;
    rows?: number;
    seed: number;
  },
) => {
  const n = Math.max(1, Math.round(o.n * (o.detail === 2 ? 0.6 : 1)));
  for (let k = 0; k < n; k++) {
    const r = dice(o.seed * 71 + k * 11 + 3),
      t = n > 1 ? k / (n - 1) : 0.5,
      at = s.curve.getPointAt(Math.min(1, o.from + (o.to - o.from) * t)),
      out = flat(s.a + k * 2.39996 + r.of(-0.3, 0.3)),
      up = o.up + r.of(-0.14, 0.14);
    blade(
      into,
      {
        outline: o.outline,
        length: 1,
        half: o.half * (o.detail === 2 ? 1.2 : 1),
        rise: -o.bow,
        curl: 0.1,
        cup: 0.25,
        rows: [o.rows ?? 5, 3, 0][o.detail],
        fold: 0.06,
      },
      toneOf(o.ink, 0.35 + 0.45 * t + r.of(-0.08, 0.08), r),
      facing(
        at,
        out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
        out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
        o.long * (1.1 - 0.5 * t) * r.of(0.88, 1.1),
      ),
      { hub: at, puff: new T.Vector3(out.x * 0.5, 0.88, out.z * 0.5).normalize(), own: 0.4, luck: s.luck },
    );
  }
};
/** 脚边几簇小叶：把茎脚盖住。没有大基生叶的花用 */
export const tufts = (
  into: Leafy,
  o: {
    n: number;
    wide: number;
    size: number;
    half?: number;
    leaves?: number;
    outline?: Outline;
    open?: number;
    ink: LeafInk;
    detail: Detail;
    turn: number;
    seed: number;
    rows?: number;
    lit?: [number, number];
  },
) => {
  const n = Math.max(1, Math.round(o.n * (o.detail === 2 ? 0.6 : 1))),
    r = dice(o.seed * 89 + 11),
    [lo, hi] = o.lit ?? [0.3, 0.7];
  for (let k = 0; k < n; k++) {
    const out = flat(o.turn + 0.7 + k * 2.39996),
      d = o.wide * Math.sqrt((k + 0.25) / n);
    whorl(
      into,
      {
        at: out.clone().multiplyScalar(d).setY(0.01),
        dir: new T.Vector3(out.x * 0.35, 1, out.z * 0.35).normalize(),
        lit: r.of(lo, hi),
        size: o.size * r.of(0.85, 1.15) * (o.detail === 2 ? 1.15 : 1),
        seed: o.seed * 5 + k,
      },
      {
        shape: {
          outline: o.outline ?? SHAPES.paddle,
          length: 1,
          half: o.half ?? 0.26,
          rise: -0.14,
          curl: 0.12,
          cup: 0.2,
          rows: [o.rows ?? 5, 3, 0][o.detail],
          fold: 0.06,
        },
        leaves: o.detail === 2 ? 3 : (o.leaves ?? 5),
        open: o.open ?? 0.45,
        ink: o.ink,
        puff: UP,
        soft: true,
        sway: 0.8,
      },
    );
  }
};

/** 登记一样花草：八副样子配八种长法，脚边一小片土、几丛小草 */
export const flora = (o: {
  id: string;
  name: string;
  span?: number;
  knobs: Knob[];
  styles?: Asset["styles"];
  plain?: number;
  staging: Staging;
  habit?: Asset["habit"];
  /** 占地多大，原大小时，米 */ foot?: number | ((v: Values) => number);
  dark?: number;
  stem?(v: Values): { r: number; top: number };
  /** 脚边的小草长多高、露土多宽 */ root?: { tall?: number; bare?: number };
  grow(l: Lump, v: Values, i: number, detail: Detail): void;
}): Asset =>
  rooted(
    {
      id: o.id,
      name: o.name,
      group: "plant",
      place: "point",
      span: o.span ?? 0.32,
      looks: BEDS,
      styles: o.styles,
      plain: o.plain,
      staging: o.staging,
      habit: o.habit,
      knobs: o.knobs,
      pieces: (v) =>
        kinds(
          (i) => ({
            key: `${o.id}|${i}|${JSON.stringify(v)}`,
            make(detail) {
              const l = lump();
              o.grow(l, v, i, detail);
              return l;
            },
          }),
          BEDS,
        ),
      lay: (site, v) =>
        settle(site, {
          kinds: BEDS,
          span: o.span ?? 0.32,
          foot: typeof o.foot === "function" ? o.foot(v) : (o.foot ?? 0.1),
          dark: o.dark ?? 0.35,
          stem: o.stem?.(v),
        }),
    },
    { tall: o.root?.tall ?? 0.83, bare: o.root?.bare ?? 0.08 },
  );
/** 掉几片花瓣，平常花草的晃法：一根根秆子站着，梢头 head 越重点头越慢 */
export const sway = (
  most: number,
  arc: number,
  head: number,
  petals?: { keys: string[]; size: number; many?: number },
): NonNullable<Asset["habit"]> => ({
  give: 1.6,
  hz: 2.5,
  hush: 0.12,
  rustle: 0.6,
  soft: true,
  bloom: true,
  stem: { most, arc, head },
  litter: petals && [
    {
      kind: "petal",
      many: petals.many ?? 2,
      size: petals.size,
      inks: (v) => petals.keys.map((k) => v[k] as string),
    },
  ],
});
