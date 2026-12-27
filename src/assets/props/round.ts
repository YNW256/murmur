import * as T from "three";
import { blend, dice, ink, smooth, type Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import type { Detail } from "../../engine/things/types";
import { timber } from "./parts";

/** 轮廓上的一点：离轴多远、多高 */
export type Point = [r: number, y: number];
export type RoundShape = {
  /** 轮廓：t 从底下 0 走到顶上 1 */ line(t: number): Point;
  /** 一圈几段、上下几段 */ around: number;
  rows: number;
  /** 上色：朝向、位置、走到轮廓的哪儿 */ ink(n: T.Vector3, p: T.Vector3, t: number): T.Color;
  /** 不是正圆：每个方向上胖几成，1 是平常 */ fat?(a: number, t: number): number;
  /** 最后再推一推：歪一点、弯一点 */ bend?(p: T.Vector3): void;
  /** 有多敞亮 */ open?(p: T.Vector3, t: number): number;
  stuff?: Stuff;
  seed?: number;
};
/**
 * 圆的东西：一条轮廓绕竖轴转一圈，明暗整个是圆的，没有切面，也没有棱。
 * 石头才用凿的；蘑菇、苹果、萝卜、石球都用它
 */
export const round = (s: RoundShape, into: Solid) => {
  const e = 0.004,
    wide = Array.from({ length: 9 }, (_, i) => s.line(i / 8)[0]).reduce((a, b) => Math.max(a, b)),
    at = (a: number, t: number) => {
      const [r, y] = s.line(t),
        q = r * (s.fat?.(a, t) ?? 1);
      return new T.Vector3(Math.sin(a) * q, y, Math.cos(a) * q);
    };
  let run = 0;
  const ids = Array.from({ length: s.rows + 1 }, (_, i) => {
    const t = i / s.rows,
      [r1, y1] = s.line(Math.min(1, t + e)),
      [r0, y0] = s.line(Math.max(0, t - e)),
      l = Math.hypot(r1 - r0, y1 - y0) || 1;
    if (i) run += at(0, t).distanceTo(at(0, t - 1 / s.rows));
    return Array.from({ length: s.around + 1 }, (_, j) => {
      const a = (j / s.around) * Math.PI * 2,
        n = new T.Vector3(
          (Math.sin(a) * (y1 - y0)) / l,
          -(r1 - r0) / l,
          (Math.cos(a) * (y1 - y0)) / l,
        ).normalize(),
        p = at(a, t);
      s.bend?.(p);
      return into.put(
        {
          p: [p.x, p.y, p.z],
          n: [n.x, n.y, n.z],
          ink: s.ink(n, p, t),
          skin: [a * wide, run],
          open: s.open?.(p, t),
        },
        s.stuff ?? "plaster",
        s.seed ?? 1,
      );
    });
  });
  for (let i = 0; i < s.rows; i++) {
    /* 收成一点的那头，一格只剩一个三角形 */
    const low = s.line(i / s.rows)[0] > 1e-5,
      high = s.line((i + 1) / s.rows)[0] > 1e-5;
    for (let j = 0; j < s.around; j++) {
      if (low) into.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1]);
      if (high) into.tri(ids[i][j], ids[i + 1][j + 1], ids[i + 1][j]);
    }
  }
};

/** 一颗苹果：圆圆的，顶上凹一点，插一小截梗，有的还带片小叶。和果树上结的是一家。坐在 at 上 */
export const fruit = (
  o: { at: V3; r: number; colour: string; seed: number; detail?: Detail },
  into: Solid,
) => {
  const d = o.detail ?? 0,
    r = dice(o.seed),
    warm = ink(o.colour),
    /* 没晒着的一半偏黄 */
    pale = blend(warm, ink("#ffe49a"), 0.55),
    light = blend(warm, ink("#ffd2a4"), 0.4),
    deep = blend(warm, ink("#7a3f58"), 0.32),
    R = o.r,
    H = R * r.of(0.88, 0.96),
    sun = r() * 6.28,
    lean = new T.Quaternion().setFromEuler(new T.Euler(r.of(-0.32, 0.32), 0, r.of(-0.32, 0.32))),
    seat = new T.Vector3(o.at[0], o.at[1] + H * 0.94, o.at[2]),
    dip = (q: number) => R * 0.24 * Math.exp(-((q / (R * 0.36)) ** 2)),
    from = into.pos.length / 3;
  round(
    {
      around: [14, 10, 7][d],
      rows: [10, 7, 4][d],
      line: (t) => {
        const a = Math.PI * (1 - t),
          /* 肩膀宽、屁股窄 */
          q = R * Math.max(0, Math.sin(a)) ** 0.92 * (1 + 0.07 * Math.cos(a));
        return [t <= 0 || t >= 1 ? 0 : q, H * Math.cos(a) - (a < 1.5 ? dip(q) : 0)];
      },
      ink: (n, p, t) => {
        const k = smooth(-0.9, 0.5, n.y + 0.5 * Math.cos(Math.atan2(p.x, p.z) - sun));
        return blend(
          blend(blend(pale, warm, k), light, smooth(0.3, 1, n.y) * 0.55),
          deep,
          smooth(-0.1, -0.95, n.y) * 0.4 + (t > 0.93 ? 0.45 : 0),
        );
      },
      open: (_, t) => (t > 0.93 ? 0.7 : 0.72 + 0.28 * smooth(0, 0.35, t)),
      seed: o.seed % 97,
    },
    into,
  );
  if (d < 2)
    timber(
      {
        size: [R * 0.13, R * 0.52, R * 0.13],
        seed: o.seed,
        detail: 2,
        colours: { base: "#7f6048", light: "#9a7857", shade: "#5f4740" },
      },
      new T.Matrix4()
        .makeTranslation(R * 0.03, H - R * 0.02, 0)
        .multiply(new T.Matrix4().makeRotationZ(-0.24)),
      into,
    );
  /* 整颗歪一点，再放到位 */
  const v = new T.Vector3();
  for (let i = from; i < into.pos.length / 3; i++) {
    v.fromArray(into.pos, i * 3)
      .applyQuaternion(lean)
      .add(seat)
      .toArray(into.pos, i * 3);
    v.fromArray(into.nor, i * 3)
      .applyQuaternion(lean)
      .toArray(into.nor, i * 3);
  }
};

/** 磨圆的石球：圆，但看得出是石头——有几处微微扁一点，颜色一块深一块浅。坐在 at 上，底下埋进去一点 */
export const stoneBall = (
  o: { at: V3; r: number; colours: StoneInk; seed: number; detail: Detail },
  into: Solid,
) => {
  const [base, light, shade] = [ink(o.colours.base), ink(o.colours.light), ink(o.colours.shade)],
    R = o.r,
    [w1, w2, w3] = [o.seed * 1.3, o.seed * 2.1, o.seed * 3.7];
  round(
    {
      line: (t) => {
        const a = Math.PI * (1 - t);
        return [t <= 0 || t >= 1 ? 0 : R * Math.sin(a), R * (0.93 + 0.97 * Math.cos(a))];
      },
      around: [24, 16, 9][o.detail],
      rows: [14, 9, 5][o.detail],
      fat: (a, t) => 1 + 0.018 * Math.sin(a * 2 + w1) * Math.sin(Math.PI * t) + 0.012 * Math.sin(a * 3 + w2),
      bend: (p) => p.add(new T.Vector3(...o.at)),
      ink: (n) => {
        const patch =
          Math.sin(n.x * 4.1 + n.y * 2.3 + w1) * Math.sin(n.z * 3.7 - n.y * 3.1 + w2) +
          0.5 * Math.sin(n.x * 7.3 - n.z * 6.1 + w3);
        return blend(
          blend(base, light, smooth(-0.1, 0.95, n.y) * 0.85 + patch * 0.16),
          shade,
          smooth(0.15, -0.9, n.y) * 0.6 - patch * 0.1,
        );
      },
      open: (_, t) => 0.55 + 0.45 * smooth(0.08, 0.34, t),
      stuff: "stone",
      seed: o.seed % 97,
    },
    into,
  );
};
