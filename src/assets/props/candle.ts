import * as T from "three";
import { blend, dice, ink, Solid } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { turn } from "./turn";

/** 一朵不会晃的小火：外面一层橙，里面套着的黄由着色器画。k 是多高，米。底在 m 的原点 */
export const spark = (
  into: Solid,
  m: T.Matrix4,
  o: { h: number; glow: string; detail: Detail; seed?: number },
) => {
  const one = new Solid(),
    warm = blend(ink("#ffb65c"), ink(o.glow), 0.35),
    line: [number, number][] = [
      [0.12, 0],
      [0.27, 0.18],
      [0.3, 0.36],
      [0.2, 0.62],
      [0.09, 0.84],
      [0.004, 1],
    ];
  turn(
    {
      steps: line.map(([r, y]) => ({ r: r * o.h, y: y * o.h, edge: 0 })),
      sides: o.detail === 2 ? 4 : 7,
      rib: 0,
      wobble: 0,
      face: () => warm,
      edge: () => warm,
      open: (p) => Math.min(1, Math.max(0, p.y / o.h)),
      stuff: "flame",
      round: 1,
      seed: o.seed ?? 1,
      detail: 2,
    },
    one,
  );
  /* 离火根的高度全记成 0：烛火小，跟着风甩会离开烛芯 */
  for (let q = 1; q < one.skin.length; q += 3) one.skin[q] = 0;
  into.add(one, m);
};
/** 一支蜡烛：顶上化了一圈，挂着一道蜡泪，点着。底在 m 的原点 */
export const candle = (
  into: Solid,
  m: T.Matrix4,
  o: { r: number; h: number; wax: string; glow: string; seed: number; detail: Detail; lit?: boolean },
) => {
  const d = dice(o.seed * 7 + 1),
    one = new Solid(),
    { r, h } = o,
    wax = ink(o.wax),
    light = blend(wax, ink("#fffaf0"), 0.5),
    deep = blend(wax, ink("#a77f78"), 0.13),
    /* 化了的蜡透着光：越靠近火越暖 */
    warm = blend(wax, ink(o.glow), 0.22),
    far = o.detail === 2,
    lip = d.of(0.1, 0.24) * r;
  turn(
    {
      steps: [
        { r: r * 1.08, y: -0.004 },
        { r, y: h * 0.1 },
        { r: r * 0.99, y: h * 0.62 },
        { r: r * 1.03, y: h - r * 0.22 },
        { r: r * 0.86, y: h },
        { r: r * 0.6, y: h - r * 0.16 },
        { r: 0.0008, y: h - r * 0.2 },
      ].map((q) => ({ ...q, edge: 0 })),
      sides: far ? 6 : 10,
      rib: 0,
      wobble: 0.01,
      bend: (p, k, j) => {
        /* 口沿不平 */
        if (k >= 3 && k < 6) p.y += Math.sin(j * 1.9 + o.seed) * lip;
      },
      face: (n, p) => {
        const t = p.y / h;
        return blend(
          blend(blend(deep, wax, Math.min(1, t * 2.4 + 0.2)), warm, Math.max(0, t - 0.55) * 1.7),
          light,
          n.y > 0.5 ? 0.35 : 0,
        );
      },
      edge: () => light,
      stuff: "plaster",
      round: 0.85,
      seed: o.seed,
      detail: far ? 2 : 1,
    },
    one,
  );
  /* 一两道蜡泪 */
  if (!far)
    for (let k = 0; k < 2; k++) {
      const a = d() * 6.28,
        long = h * d.of(0.25, 0.6),
        q = new Solid();
      turn(
        {
          steps: [
            { r: 0.0008, y: 0 },
            { r: r * 0.3, y: r * 0.24 },
            { r: r * 0.17, y: r * 0.7 },
            { r: r * 0.2, y: long },
          ].map((e) => ({ ...e, edge: 0 })),
          sides: 6,
          rib: 0,
          wobble: 0,
          face: () => blend(wax, light, 0.4),
          edge: () => light,
          stuff: "plaster",
          round: 1,
          seed: k,
          detail: 2,
        },
        q,
      );
      one.add(
        q,
        new T.Matrix4().makeTranslation(Math.cos(a) * r * 0.93, h - long - r * 0.1, Math.sin(a) * r * 0.93),
      );
    }
  if (o.lit !== false)
    spark(one, new T.Matrix4().makeTranslation(0, h - r * 0.1, 0), {
      h: Math.max(0.026, r * 1.95),
      glow: o.glow,
      detail: o.detail,
      seed: o.seed,
    });
  into.add(one, m);
};
