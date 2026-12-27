import * as T from "three";
import { BLOOM, blend, dice, ink, Leafy, smooth, type V3 } from "./clay";

/** 一种叶子的轮廓：t 从叶根到叶尖，返回半宽占最宽处的几成 */
export type Outline = (t: number) => number;
export const OUTLINES = {
  /** 勺子：根部细，肩膀圆。和密叶灌木是同一种 */
  spoon: (t) => (t < 0.62 ? (t / 0.62) ** 0.65 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))),
  /** 椭圆：两头差不多，尖一点点 */
  oval: (t) => Math.sin(Math.PI * Math.min(1, t ** 0.9 * 0.97 + 0.02)) ** 0.72,
  /** 长叶：柳叶、竹叶 */
  lance: (t) => (Math.sin(Math.PI * t ** 0.72) * (1 - t * 0.25)) ** 0.9,
  /** 心形：靠根最宽，收成一个尖 */
  heart: (t) => (t < 0.2 ? Math.sqrt(t / 0.2) * 0.96 : (1 - ((t - 0.2) / 0.8) ** 1.7) * (1 - 0.06 * t)),
  /** 杉树的一把针叶：宽宽的扇面，尖端圆钝 */
  fan: (t) =>
    t < 0.72 ? 0.32 + 0.68 * (t / 0.72) ** 0.9 : Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2.2)),
} satisfies Record<string, Outline>;

export type LeafShape = {
  outline: Outline;
  length: number;
  /** 最宽处的一半 */ half: number;
  /** 叶尖抬高（正）还是垂下（负），占长度的几成 */ rise: number;
  /** 中间拱起来多少 */ curl: number;
  /** 往旁边撇 */ sweep: number;
  /** 沿长分几节。远处用 2，近处 5 到 9 */ rows: number;
  /** 两边往上翘多少，像浅浅的勺子 */ cup?: number;
};
export type LeafTone = { root: T.Color; tip: T.Color };
/**
 * 一片叶子。沿 +x 长出去，m 把它摆到该在的地方。
 * puff 是整团叶子在这里朝外的方向：叶子主要按它受光，只留一点自己的朝向，整棵才柔和。
 */
export const leaf = (
  into: Leafy,
  s: LeafShape,
  tone: LeafTone,
  m: T.Matrix4,
  o: {
    hub: T.Vector3;
    puff: T.Vector3;
    own?: number;
    sway?: number;
    luck?: number;
    /** 是花瓣，不是叶子：积雪的样子不一样 */ bloom?: boolean;
  },
) => {
  const { rows } = s,
    own = o.own ?? 0.35,
    p = new T.Vector3(),
    n = new T.Vector3(),
    N3 = new T.Matrix3().getNormalMatrix(m),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    c = new T.Color(),
    luck = o.luck ?? 0,
    at = (t: number, across: number): T.Vector3 => {
      const w = s.outline(t);
      return p.set(
        s.length * t,
        s.length * (s.rise * t * t + s.curl * Math.sin(Math.PI * t)) +
          across * across * s.half * (s.cup ?? 0.12) * w,
        across * s.half * w + s.sweep * s.length * t * t,
      );
    },
    put = (t: number, across: number) => {
      at(t, across).applyMatrix4(m);
      const q: V3 = [p.x, p.y, p.z],
        slope = s.rise * 2 * t + s.curl * Math.PI * Math.cos(Math.PI * t);
      n.set(-slope, 1, -across * 0.35)
        .normalize()
        .applyMatrix3(N3)
        .normalize();
      if (n.dot(o.puff) < 0) n.negate();
      n.lerp(o.puff, 1 - own).normalize();
      c.copy(tone.root).lerp(tone.tip, smooth(0, 1, t) * (1 - 0.06 * across * across));
      return into.put(
        { p: q, n: [n.x, n.y, n.z], ink: c, side: o.bloom ? BLOOM : across },
        hub,
        o.sway ?? 1,
        t,
        luck,
      );
    };
  const first = put(0, 0);
  let last = [first, first, first];
  for (let i = 1; i < rows; i++) {
    /* 靠叶尖的地方弯得急，点也要密，圆头才圆 */
    const t = 1 - (1 - i / rows) ** 1.7,
      row = [put(t, -1), put(t, 0), put(t, 1)];
    if (i === 1) {
      into.tri(first, row[1], row[0]);
      into.tri(first, row[2], row[1]);
    } else
      for (const k of [0, 1]) {
        into.tri(last[k], last[k + 1], row[k]);
        into.tri(last[k + 1], row[k + 1], row[k]);
      }
    last = row;
  }
  const end = put(1, 0);
  if (rows > 1) {
    into.tri(last[0], last[1], end);
    into.tri(last[1], last[2], end);
  }
};

/** 一簇的位置：簇心、朝哪、受多少光（0 压在里面，1 完全露在外面） */
export type Spray = { at: T.Vector3; dir: T.Vector3; lit: number; size: number; seed: number };
export type LeafInk = {
  /** 里层压着的 */ deep: string;
  main: string;
  /** 外层被太阳照到的 */ light: string;
};
/** 一簇叶子：几片从同一点往外张开，像一朵花 */
export const rosette = (
  into: Leafy,
  s: Spray,
  o: {
    shape: LeafShape;
    leaves: number;
    /** 叶子张多开：0 直直往外指，1 摊平 */ open: number;
    ink: LeafInk;
    /** 整棵受光的朝外方向 */ puff: T.Vector3;
    sway?: number;
    own?: number;
    /** 颜色上的小差别 */ vary?: number;
  },
) => {
  const r = dice(s.seed),
    deep = ink(o.ink.deep),
    main = ink(o.ink.main),
    light = ink(o.ink.light),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), s.dir),
    turn = r() * Math.PI * 2,
    vary = o.vary ?? 0.12;
  for (let i = 0; i < o.leaves; i++) {
    const yaw = turn + (i / o.leaves) * Math.PI * 2 + (r() - 0.5) * 0.45,
      size = s.size * (0.86 + r() * 0.28),
      tilt = (1 - o.open) * 1.25 + (r() - 0.5) * 0.24,
      lq = q
        .clone()
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw))
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), tilt)),
      m = new T.Matrix4().compose(s.at, lq, new T.Vector3(size, size, size)),
      k = Math.min(1, Math.max(0, s.lit + (r() - 0.5) * vary * 2)),
      body = k < 0.5 ? blend(deep, main, k * 2) : blend(main, light, k * 2 - 1),
      tone = { root: blend(body, deep, 0.62), tip: blend(body, light, 0.2 + 0.3 * k) };
    leaf(into, o.shape, tone, m, { hub: s.at, puff: o.puff, own: o.own, sway: o.sway, luck: r() });
  }
};

/**
 * 每一簇受多少光：头顶上压着的别的簇越多、越近，就越暗。
 * 上层给下层投的那道影子，是这样提前算好放进颜色里的，不用真的投影，远看层次也在。
 */
export const lightSprays = (list: Spray[], o: { reach?: number; strength?: number; floor?: number } = {}) => {
  const reach = o.reach ?? 1.5,
    strength = o.strength ?? 0.5,
    floor = o.floor ?? 0.04;
  for (const a of list) {
    let shut = 0;
    for (const b of list) {
      const up = b.at.y - a.at.y;
      if (b === a || up <= a.size * 0.12) continue;
      const side = Math.hypot(b.at.x - a.at.x, b.at.z - a.at.z),
        wide = (a.size + b.size) * 0.5 * reach;
      if (side < wide) shut += (1 - side / wide) * Math.exp(-up / (wide * 1.6));
    }
    /* 朝上的亮，朝下的暗 */
    a.lit = Math.max(floor, Math.min(1, (0.62 + 0.42 * a.dir.y) * Math.exp(-shut * strength)));
  }
  return list;
};
/** 在一个半球（或者整球）上均匀撒一圈圈簇。squash 把它压扁，from 是最低到哪（-1 到 1） */
export const domeSprays = (o: {
  at: T.Vector3;
  radius: number;
  squash?: number;
  count: number;
  from?: number;
  size: number;
  seed: number;
  /** 位置抖多少 */ loose?: number;
  /** 簇的方向往上抬多少 */ lift?: number;
}): Spray[] => {
  const r = dice(o.seed),
    from = o.from ?? -0.15,
    squash = o.squash ?? 0.8,
    turn = r() * 6.28;
  return Array.from({ length: o.count }, (_, i) => {
    const y = 1 - ((i + 0.35) / o.count) * (1 - from),
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      a = i * 2.399963 + turn + (r() - 0.5) * (o.loose ?? 0.5),
      far = o.radius * (0.92 + (r() - 0.5) * 0.22 * (o.loose ?? 0.5) * 2),
      dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    return {
      at: o.at.clone().add(new T.Vector3(dir.x * far, dir.y * far * squash, dir.z * far)),
      dir: dir
        .clone()
        .add(new T.Vector3(0, o.lift ?? 0.35, 0))
        .normalize(),
      lit: 1,
      size: o.size * (0.88 + r() * 0.26),
      seed: Math.floor(r() * 1e6),
    };
  });
};
/** 叶子底下垫的一团暗色：叶缝里露出来的是它，不是天空 */
export const core = (into: Leafy, at: T.Vector3, radius: V3, colour: string, seed: number, sway = 0.6) => {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    r = dice(seed),
    c = ink(colour),
    ids: number[] = [],
    hub: V3 = [at.x, at.y, at.z];
  for (let i = 0; i < p.count; i++) {
    const n = new T.Vector3().fromBufferAttribute(p as T.BufferAttribute, i).normalize(),
      k = 0.94 + 0.12 * r.at(Math.round((n.x + 2) * 37 + (n.y + 2) * 911 + (n.z + 2) * 57)),
      low = blend(c, ink("#24473f"), smooth(0.3, -0.7, n.y) * 0.5);
    ids.push(
      into.put(
        {
          p: [at.x + n.x * radius[0] * k, at.y + n.y * radius[1] * k, at.z + n.z * radius[2] * k],
          n: [n.x, n.y, n.z],
          ink: low,
        },
        hub,
        sway,
        0,
        0,
      ),
    );
  }
  for (let i = 0; i < ids.length; i += 3) into.tri(ids[i], ids[i + 1], ids[i + 2]);
  g.dispose();
};
