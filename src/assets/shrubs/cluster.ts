import * as T from "three";
import { BLOOM, blend, dice, ink as dye, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { egg, petals, spun } from "./petals";

const UP = new T.Vector3(0, 1, 0);
/**
 * 一大串挤满小花的花穗：圆锥的、圆柱的、球的都行，粗细由 fat 说了算。
 * 里面一根深一点的芯，外面盘着一圈圈四瓣小花；远处只剩芯，胖一点、浅一点，换级时大小颜色都接得上。
 * 远处那根芯一圈鼓一圈收、一圈浅一圈深，不然就是一个光秃秃的锥子
 */
export const cluster = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    long: number;
    /** t 从底到头，离轴多远，米 */ fat(t: number): number;
    /** 几朵小花、一朵多大（半径，米） */ florets: number;
    size: number;
    /** t 是在第几成高，luck 是这一朵自己的运气 */ ink(t: number, luck: number): T.Color;
    /** 芯的颜色比花深几成 */ core?: number;
    detail: Detail;
    hub?: T.Vector3;
    sway?: number;
    luck: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    far = o.detail === 2,
    q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    hub = o.hub ?? o.at,
    H: V3 = [hub.x, hub.y, hub.z],
    pale = dye("#fffaf0"),
    rows = far ? 7 : 5;
  spun(into, {
    at: o.at,
    dir: o.dir,
    hub,
    luck: o.luck,
    sway: o.sway,
    line: Array.from({ length: rows + 1 }, (_, i): [number, number] => {
      const t = i / rows;
      return [
        i && i < rows ? o.fat(t) + o.size * (far ? (i % 2 ? 0.66 : 0.1) : -0.36) : 0,
        o.long * t + (far && i === rows ? o.size : 0),
      ];
    }),
    around: far ? 5 : [7, 6][o.detail],
    ink: (i, _a, up) =>
      far
        ? blend(
            o.ink(i / rows, i % 2 ? 0.9 : 0.1),
            i % 2 ? pale : dye("#4c4f6e"),
            i % 2 ? 0.16 : 0.2,
          ).multiplyScalar(0.95 + 0.1 * Math.max(0, up))
        : blend(o.ink(i / rows, 0.5), dye("#4c4f6e"), o.core ?? 0.24),
    own: 0.6,
  });
  if (far) return;
  const n = Math.round(o.florets * (o.detail ? 0.6 : 1)),
    turn = r() * 6.28;
  /* 粗的地方多开几朵：按绕一圈的长短分 */
  const steps = 24,
    sum = [0];
  for (let i = 0; i < steps; i++) sum.push(sum[i] + o.fat((i + 0.5) / steps) + o.size * 0.4);
  const tAt = (k: number) => {
    const want = k * sum[steps];
    let i = 0;
    while (i < steps - 1 && sum[i + 1] < want) i++;
    return (i + (want - sum[i]) / (sum[i + 1] - sum[i])) / steps;
  };
  for (let k = 0; k < n; k++) {
    const t = Math.min(0.995, tAt((k + 0.5) / n)),
      a = turn + k * 2.39996 + r.of(-0.2, 0.2),
      f = o.fat(t),
      slope = (o.fat(Math.max(0, t - 0.06)) - o.fat(Math.min(1, t + 0.06))) / (0.12 * o.long),
      out = new T.Vector3(Math.cos(a), slope, Math.sin(a)).normalize().applyQuaternion(q),
      at = new T.Vector3(Math.cos(a) * f, o.long * t, Math.sin(a) * f)
        .applyQuaternion(q)
        .add(o.at)
        .addScaledVector(out, o.size * r.of(0, 0.3)),
      x = new T.Vector3()
        .crossVectors(out, Math.abs(out.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP)
        .normalize()
        .applyAxisAngle(out, r() * 6.28),
      z = new T.Vector3().crossVectors(out, x),
      m = out
        .clone()
        .add(new T.Vector3(0, 0.45, 0))
        .normalize(),
      wide = o.size * r.of(0.88, 1.14) * (o.detail ? 1.3 : 1),
      c = o.ink(t, r()).multiplyScalar(r.of(0.95, 1.05)),
      rim = blend(c, pale, 0.24),
      put = (b: number, w: number, up: number, ink: T.Color) => {
        const p = at
          .clone()
          .addScaledVector(x, Math.cos(b) * w)
          .addScaledVector(z, Math.sin(b) * w)
          .addScaledVector(out, up);
        return into.put(
          { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink, side: BLOOM },
          H,
          o.sway ?? 1,
          0.2,
          o.luck,
        );
      },
      mid = put(0, 0, -wide * 0.14, blend(c, o.ink(0, 0.5), 0.5).multiplyScalar(0.94));
    if (o.detail) {
      const ring = [0, 1, 2, 3].map((j) => put(j * 1.5708, wide * 0.94, 0, j % 2 ? c : rim));
      into.tri(ring[0], ring[1], ring[2]);
      into.tri(ring[0], ring[2], ring[3]);
      continue;
    }
    for (let j = 0; j < 4; j++) {
      const b = j * 1.5708,
        [s1, tip, s2] = [
          put(b - 0.5, wide * 0.78, 0, c),
          put(b, wide, wide * 0.1, rim),
          put(b + 0.5, wide * 0.78, 0, c),
        ];
      into.tri(mid, s1, tip);
      into.tri(mid, tip, s2);
    }
  }
};
/** 圆锥：底下鼓，往上收成一个钝尖。丁香、醉鱼草、圆锥绣球 */
export const cone =
  (wide: number, belly = 0.22) =>
  (t: number) =>
    wide *
    (t < belly
      ? 0.62 + 0.38 * smooth(0, belly, t)
      : (1 - ((t - belly) / (1.02 - belly)) ** 1.5) ** 0.9 * 0.96 + 0.04);
/** 圆柱：两头圆，中间一样粗。鲁冰花、香蒲 */
export const pillar = (wide: number) => (t: number) =>
  wide * Math.min(1, 0.4 + t * 5) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.5) / 0.52) ** 2.4));

/** 小绒球：一颗圆芯外面立着两三圈小瓣，底下深、顶上浅。三叶草的花、蓟、含羞草 */
export const pom = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    low: T.Color;
    high: T.Color;
    detail: Detail;
    hub?: T.Vector3;
    sway?: number;
    luck: number;
    seed: number;
  },
) => {
  const hub = o.hub ?? o.at,
    far = o.detail === 2,
    S = o.size;
  spun(into, {
    at: o.at.clone().addScaledVector(o.dir, -S * 0.72),
    dir: o.dir,
    hub,
    luck: o.luck,
    sway: o.sway,
    line: egg(S * 1.7, S * (far ? 1.05 : 0.82), far ? 3 : 4, 0.46),
    around: far ? 5 : 6,
    ink: (i) => blend(o.low, o.high, far ? 0.3 + i * 0.2 : i * 0.16),
    own: 0.6,
  });
  if (far) return;
  for (const [n, tilt, long, k] of o.detail
    ? ([
        [7, 0.35, 0.92, 0.2],
        [5, 1.05, 0.9, 0.9],
      ] as const)
    : ([
        [9, 0, 0.8, 0],
        [8, 0.55, 0.92, 0.45],
        [5, 1.15, 0.92, 0.95],
      ] as const))
    petals(into, {
      at: o.at,
      dir: o.dir,
      hub,
      sway: o.sway,
      luck: o.luck,
      turn: o.seed + k * 2,
      count: n,
      side: (t) => [
        S * (0.3 + long * 0.86 * t) * Math.cos(tilt) + S * 0.02,
        S * (-0.1 + (0.3 + long * 0.86 * t) * Math.sin(tilt)),
      ],
      wide: (t) => S * (o.detail ? 0.42 : 0.32) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.72 * t)) ** 0.8,
      wrap: 0.3,
      ink: (t) => blend(o.low, o.high, Math.min(1, 0.25 + 0.4 * k + 0.5 * t)),
      rows: 2,
      cols: 2,
      own: 0.35,
      seed: o.seed + n,
    });
};
