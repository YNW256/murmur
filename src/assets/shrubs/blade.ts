import * as T from "three";
import { BLOOM, blend, dice, ink, smooth, type Dice, type Leafy, type V3 } from "../../engine/kit/clay";
import type { LeafInk, LeafTone, Outline, Spray } from "../../engine/kit/leaves";

/**
 * 这一类的叶子都从这里出。比公用的叶子多三样：
 *   中脉两边深浅差一点，近看一片是一片；叶尖能凹进去（三叶草）；叶边偶尔缺个小口（画出来的味道）。
 * 叶形在下面的表里，怎么排在 arrange.ts。
 */
export type Blade = {
  outline: Outline;
  length: number;
  /** 最宽处的一半 */ half: number;
  /** 叶尖抬高（正）还是垂下（负），占长度的几成 */ rise: number;
  /** 中间拱起来多少 */ curl: number;
  /** 往旁边撇 */ sweep?: number;
  /** 两边往上翘多少 */ cup?: number;
  /** 沿长分几节。0 是远处用的：四个面，不分中脉，但头还是圆的 */ rows: number;
  /** 分点往叶尖挤多少，不写是 1.7。细长又要圆头的叶子挤多一点，不然最后一截是个长三角 */ crowd?: number;
  /** 叶尖凹进去多深，占长度的几成 */ notch?: number;
  /** 中脉两边深浅差多少 */ fold?: number;
  /** 平均每片缺几个小口 */ nicks?: number;
  /** 镶边多宽，占半宽的几成。颜色在 tone.rim */ rim?: number;
};
/** 叶形：t 从叶根到叶尖，返回半宽占最宽处的几成 */
export const SHAPES = {
  /** 圆叶：短叶柄，很快就宽，圆头 */
  round: (t) =>
    t < 0.55 ? smooth(-0.1, 0.55, t) ** 0.8 : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2.2)),
  /** 桨叶：根部细长，越往上越宽，圆头 */
  paddle: (t) =>
    t < 0.66 ? 0.2 + 0.8 * smooth(0, 0.66, t) : Math.sqrt(Math.max(0, 1 - ((t - 0.66) / 0.34) ** 2.1)),
  /** 梭叶：两头收，尖端圆钝 */
  spindle: (t) => Math.sin(Math.PI * Math.min(1, 0.04 + 0.96 * t ** 1.12)) ** 0.6,
  /** 垂叶：靠根最宽，往下收成一个钝尖。绿篱用 */
  drop: (t) =>
    t < 0.36 ? Math.sqrt(Math.sin((Math.PI / 2) * (t / 0.36))) : (1 - ((t - 0.36) / 0.64) ** 2.1) ** 0.74,
  /** 阔叶：宽宽的卵形，肩膀圆，叶尖一个小尖。绣球、玉簪、向日葵 */
  ovate: (t) =>
    t < 0.4
      ? Math.sin((Math.PI / 2) * (t / 0.4)) ** 0.62
      : (1 - ((t - 0.4) / 0.6) ** 2.2) ** 0.72 * (1 - 0.05 * t),
  /** 长叶：根上窄，往上慢慢宽，圆头。和地上的草一个样子，只是长 */
  strap: (t) =>
    (0.56 + 0.44 * smooth(0, 0.62, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.6) / 0.4) ** 2.3)),
  /** 带叶：长长的一条，梢头是圆的。玉米、稻子 */
  ribbon: (t) => (0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.35))) * (1 - t ** 6) ** 0.5,
  /** 剑叶：根部宽厚，中段再鼓一点，往上收成一个圆钝的头 */
  sword: (t) => (0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.7))) * (1 - t ** 4) ** 0.55,
} satisfies Record<string, Outline>;

/** 三叶草那种心形小叶的边：从叶根绕到叶尖的凹口，[沿长, 半宽] */
const LOBE = new T.CatmullRomCurve3(
  [
    [0, 0],
    [0.16, 0.3],
    [0.42, 0.76],
    [0.66, 1],
    [0.88, 0.9],
    [1, 0.52],
    [0.97, 0.2],
    [0.86, 0],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
);

/** 一片叶子的朝向和受光：m 把它摆好，puff 是整团在这里朝外的方向 */
export type Hang = {
  hub: T.Vector3;
  puff: T.Vector3;
  /** 留几成自己的朝向 */ own?: number;
  sway?: number;
  luck?: number;
  /** 长叶子自己会弯：每个点各晃各的，根不动，越高晃得越大 */ soft?: boolean;
  /** 是花瓣，不是叶子：积雪的样子不一样 */ bloom?: boolean;
};
/** 沿 +x 长出去的一片叶子，+y 是叶面 */
export const blade = (into: Leafy, s: Blade, tone: LeafTone & { rim?: T.Color }, m: T.Matrix4, o: Hang) => {
  const own = o.own ?? 0.3,
    fold = s.fold ?? 0.05,
    notch = s.notch ?? 0,
    luck = o.luck ?? 0,
    r = dice(Math.floor(luck * 9973) + 3),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    N3 = new T.Matrix3().getNormalMatrix(m),
    p = new T.Vector3(),
    n = new T.Vector3(),
    c = new T.Color(),
    flip = r() < 0.5 ? -1 : 1,
    /** 叶边上走到几成：在哪、多宽 */
    edge = (k: number): [number, number] => {
      if (!notch) return [k, s.outline(k)];
      LOBE.getPoint(k, p);
      return [p.x > 0.86 ? p.x - (notch - 0.14) * smooth(0.35, 0, p.z) : p.x, p.z];
    },
    rim = tone.rim && s.rows ? (s.rim ?? 0) : 0,
    put = (t: number, w: number, side: number, across: number, edging = false) => {
      const z = side * across * s.half * w + (s.sweep ?? 0) * s.length * t * t,
        y =
          s.length * (s.rise * t * t + s.curl * Math.sin(Math.PI * t)) +
          across * across * s.half * (s.cup ?? 0.12) * w,
        slope = s.rise * 2 * t + s.curl * Math.PI * Math.cos(Math.PI * t);
      p.set(s.length * t, y, z).applyMatrix4(m);
      n.set(-slope, 1, -side * (0.12 + 0.3 * across))
        .normalize()
        .applyMatrix3(N3)
        .normalize();
      if (n.dot(o.puff) < 0) n.negate();
      n.lerp(o.puff, 1 - own).normalize();
      c.copy(tone.root).lerp(tone.tip, smooth(0.04, 0.88, t));
      if (edging) c.lerp(tone.rim!, smooth(0, 0.22, t));
      c.multiplyScalar((1 + side * flip * fold) * (1 - 0.05 * across));
      return into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, side: o.bloom ? BLOOM : across },
        o.soft ? [p.x, p.y, p.z] : hub,
        o.sway ?? 1,
        t,
        luck,
      );
    };
  if (!s.rows) {
    const at = (k: number, side: number) => {
        const [t, w] = edge(k);
        return put(t, w, side, 1);
      },
      root = put(0, 0, 1, 0),
      [a, b, d, e] = [at(0.46, -1), at(0.46, 1), at(0.86, -1), at(0.86, 1)];
    into.tri(root, b, a);
    into.tri(a, b, e);
    into.tri(a, e, d);
    into.tri(d, e, put(notch ? 1 - notch : 1, 0, 1, 0));
    return;
  }
  for (const side of [-1, 1]) {
    const root = put(0, 0, side, 0);
    let lastRim = [root, root],
      nick = !rim && (s.nicks ?? 0) * 0.5 > r() ? r.of(0.5, 0.86) : -1,
      lastMid = root,
      lastEdge = root,
      lastK = 0;
    for (let i = 1; i <= s.rows; i++) {
      /* 圆头弯得急，靠近叶尖点要密；凹口的叶子两头都要点，平均分 */
      const k = notch
          ? i / s.rows
          : 1 - (1 - i / s.rows) ** (s.crowd ?? (s.outline === SHAPES.strap ? 2.3 : 1.7)),
        [t, w] = edge(k),
        end = i === s.rows,
        mid = put(notch ? k * (1 - notch) : k, notch ? 0 : w, side, 0);
      if (end) {
        into.tri(lastMid, lastEdge, mid);
        if (rim) into.tri(lastRim[0], lastRim[1], mid);
        break;
      }
      if (nick > lastK && nick < k) {
        /* 缺口：叶边往里收一下又回来，只多三个面 */
        for (const [at, deep] of [
          [nick - 0.035, 0],
          [nick, 0.2],
          [nick + 0.012, 0.02],
        ]) {
          const [a, b] = edge(Math.min(0.97, Math.max(lastK, at))),
            q = put(a, b * (1 - deep), side, 1);
          if (lastEdge !== lastMid) into.tri(lastMid, lastEdge, q);
          lastEdge = q;
        }
        nick = -1;
      }
      const e = put(t, w, side, 1 - rim);
      if (rim) {
        /* 镶边是真的一条小面，不是晕开的 */
        const now = [put(t, w, side, 1 - rim, true), put(t, w, side, 1, true)];
        into.tri(lastRim[0], lastRim[1], now[1]);
        into.tri(lastRim[0], now[1], now[0]);
        lastRim = now;
      }
      if (lastEdge !== lastMid) into.tri(lastMid, lastEdge, e);
      into.tri(lastMid, e, mid);
      lastMid = mid;
      lastEdge = e;
      lastK = k;
    }
  }
};

/** 这一片什么颜色：lit 从 0（压在最里面）到 1（完全露着）。叶根深，叶尖浅，每片再差一点点 */
export const toneOf = (i: LeafInk, lit: number, r: Dice, vary = 0.09, contrast = 1): LeafTone => {
  const deep = ink(i.deep),
    main = ink(i.main),
    light = ink(i.light),
    k = Math.min(1, Math.max(0, lit + (r() - 0.5) * 2 * vary)),
    body = k < 0.5 ? blend(deep, main, k * 2) : blend(main, light, k * 2 - 1),
    hue = (r() - 0.5) * vary * 0.16,
    root = blend(body, deep, 0.78 * contrast).multiplyScalar(1 - 0.14 * contrast),
    tip = blend(body, light, (0.16 + 0.26 * k) * contrast);
  for (const c of [root, tip]) c.offsetHSL(hue, 0, 0);
  return { root, tip };
};

const UP = new T.Vector3(0, 1, 0),
  basis = new T.Matrix4();
/** 从 at 朝 along 长出去、叶面朝 face 的矩阵 */
export const facing = (at: T.Vector3, along: T.Vector3, face: T.Vector3, size: number) => {
  const x = along.clone().normalize(),
    z = new T.Vector3().crossVectors(x, face);
  if (z.lengthSq() < 1e-8) z.crossVectors(x, Math.abs(x.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP);
  z.normalize();
  const y = new T.Vector3().crossVectors(z, x);
  return new T.Matrix4()
    .copy(basis.makeBasis(x, y, z))
    .scale(new T.Vector3(size, size, size))
    .setPosition(at);
};

/** 贴在表面上的一片：dir 是表面朝外，along 是叶子顺着表面往哪长 */
export type Seat = Spray & { along: T.Vector3 };
export type SeatLook = {
  shape: Blade;
  ink: LeafInk;
  /** 从表面掀起来多少，弧度 */ flare: number;
  /** 每片掀得不一样，差多少 */ loose?: number;
  /** 左右歪多少，弧度 */ roll?: number;
  puff: T.Vector3;
  own?: number;
  sway?: number;
  vary?: number;
  contrast?: number;
};
/** 像瓦片一样贴着表面的一片叶子 */
export const seated = (into: Leafy, s: Seat, o: SeatLook) => {
  const r = dice(s.seed),
    flare = o.flare + (r() - 0.5) * (o.loose ?? 0.24),
    along = s.along.clone().multiplyScalar(Math.cos(flare)).addScaledVector(s.dir, Math.sin(flare)),
    face = s.dir.clone().multiplyScalar(Math.cos(flare)).addScaledVector(s.along, -Math.sin(flare)),
    side = new T.Vector3().crossVectors(along, face);
  /* 每片左右歪一点，免得排得像鱼鳞 */
  along.addScaledVector(side, (r() - 0.5) * (o.roll ?? 0.34));
  face.addScaledVector(side, (r() - 0.5) * (o.roll ?? 0.34));
  blade(into, o.shape, toneOf(o.ink, s.lit, r, o.vary, o.contrast), facing(s.at, along, face, s.size), {
    hub: s.at,
    puff: o.puff,
    own: o.own,
    sway: o.sway,
    luck: r(),
  });
};

export type WhorlLook = {
  shape: Blade;
  leaves: number;
  /** 0 直直往外指，1 摊平，再大就垂下去 */ open: number;
  ink: LeafInk;
  puff: T.Vector3;
  own?: number;
  sway?: number;
  vary?: number;
  contrast?: number;
  /** 第一片朝哪，不给就随意 */ turn?: number;
  /** 整丛在这里朝外的方向。给了它，往里扎的叶子就不长：看不见，还会从别的叶子里戳出来 */ out?: T.Vector3;
  /** 整枝要一起晃的时候，给同一个节奏 */ luck?: number;
  soft?: boolean;
  /** 镶边的颜色，多宽写在 shape.rim */ rim?: T.Color;
};
/** 一圈叶子从同一点张开 */
export const whorl = (into: Leafy, s: Spray, o: WhorlLook) => {
  const r = dice(s.seed),
    q = new T.Quaternion().setFromUnitVectors(UP, s.dir),
    turn = o.turn ?? r() * 6.283;
  for (let i = 0; i < o.leaves; i++) {
    const yaw = turn + ((i + (r() - 0.5) * 0.3) / o.leaves) * Math.PI * 2,
      tilt = (1 - o.open) * 1.3 + (r() - 0.5) * 0.26,
      out = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      along = out.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt)),
      face = UP.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(out, -Math.sin(tilt));
    along.applyQuaternion(q);
    if (o.out && along.dot(o.out) < -0.3) continue;
    blade(
      into,
      o.shape,
      { ...toneOf(o.ink, s.lit, r, o.vary, o.contrast), rim: o.rim },
      facing(s.at, along, face.applyQuaternion(q), s.size * r.of(0.88, 1.12)),
      { hub: s.at, puff: o.puff, own: o.own, sway: o.sway, luck: o.luck ?? r(), soft: o.soft },
    );
  }
};

/** 花心：一个扁扁鼓起来的小圆盘。high 是鼓多高，占半径的几成 */
export const eyeball = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    high: number;
    colour: T.Color;
    round: number;
    hub: T.Vector3;
    sway?: number;
    luck?: number;
  },
) => {
  const q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    put = (w: number, y: number, a: number, k: number) => {
      const p = new T.Vector3(Math.cos(a) * w, y * o.high, Math.sin(a) * w)
          .multiplyScalar(o.size)
          .applyQuaternion(q)
          .add(o.at),
        n = new T.Vector3(Math.cos(a) * w * 0.8, 0.8, Math.sin(a) * w * 0.8).applyQuaternion(q);
      n.y += 0.35;
      n.normalize();
      return into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: o.colour.clone().multiplyScalar(k) },
        hub,
        o.sway ?? 1,
        0,
        o.luck ?? 0,
      );
    },
    top = put(0, 1, 0, 1.06),
    ring = Array.from({ length: o.round }, (_, k) => {
      const a = (k / o.round) * Math.PI * 2;
      return [put(0.7, 0.8, a, 1), put(1, 0.1, a, 0.84)];
    });
  for (let k = 0; k < o.round; k++) {
    const [a, b] = ring[k],
      [c, d] = ring[(k + 1) % o.round];
    into.tri(top, a, c);
    into.tri(a, b, d);
    into.tri(a, d, c);
  }
};
