import * as T from "three";
import { blend, dice, ink, lump, place, Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Detail,
  type Knob,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { luckOf } from "./run";
import { vine, type Grip } from "./vine";
import { vineLook } from "./wall-kit";
import { FENCE } from "./wood";

/* 几种栅栏、木门共用的打扮：木头的颜色、刷的漆、缠上去的藤 */

/** 给现成的旋钮添上“种子能换多远”，见 things/vary.ts */
export const may = (k: Knob, roam: [number, number] | number | string[], tie?: string): Knob =>
  ({ ...k, roam, ...(tie && { tie }) }) as Knob;

/** 还会是哪几种木头：浅蜜、红棕、深棕、晒灰的旧木头。平常那种占一半 */
const WOODS: [base: string, light: string][] = [
  [FENCE.base, FENCE.light],
  [FENCE.base, FENCE.light],
  [FENCE.base, FENCE.light],
  ["#c9a276", "#e8cb9f"],
  ["#a47254", "#cc9c7a"],
  ["#95755d", "#c0a084"],
  ["#a79d8f", "#cbc2b3"],
];
/** 木头的两个颜色。second 是第二个颜色的键和叫法：锯口，或者朝上的面 */
export const woodPair = (second: "light" | "cut", name: string): Knob[] => [
  { t: "col", key: "wood", name: "木头", at: FENCE.base, roam: WOODS.map((w) => w[0]), tie: "wood" },
  { t: "col", key: second, name, at: FENCE.light, roam: WOODS.map((w) => w[1]), tie: "wood" },
];
/** 一种颜色的木头：暗处跟着它走，刷成白的、蓝的也不会露出棕色的影子 */
export const tones = (base: string, light: string): WoodInk => ({
  base,
  light,
  shade: base === FENCE.base ? FENCE.shade : "#" + blend(ink(base), ink("#5d4a58"), 0.42).getHexString(),
});

/** 刷的漆，都偏灰偏柔 */
export const PAINTS: Record<string, [base: string, light: string]> = {
  white: ["#ebe4d6", "#fbf6ea"],
  blue: ["#9dbcc6", "#c6dce0"],
  green: ["#a3bd97", "#c8dab8"],
  pink: ["#efc9b8", "#fadfd0"],
};
export const paintKnob = (roam: string[]): Knob => ({
  t: "sel",
  key: "paint",
  name: "刷的漆",
  at: "none",
  options: [
    ["none", "原木"],
    ["white", "白"],
    ["blue", "雾蓝"],
    ["green", "灰绿"],
    ["pink", "旧粉"],
  ],
  roam,
});
/**
 * 漆掉了的地方：从板边、板脚往里剥的一长条，露出木头。贴在一块板的正反两面，half 是板的半宽、半高、半厚。
 * 只贴边，不落在板子当中：在当中的一小块看着像虫眼
 */
export const flakes = (
  into: Solid,
  half: [number, number, number],
  o: { colours: WoodInk; over: WoodInk; many: number; seed: number; m?: T.Matrix4 },
) => {
  const r = dice(o.seed * 7 + 5),
    made = new Solid(),
    [w, h, d] = half;
  for (let i = 0; i < o.many; i++) {
    const face = r() < 0.5 ? 1 : -1,
      side = r() < 0.5 ? 1 : -1,
      foot = i === 0,
      deep = w * r.of(0.45, 1.05),
      tall = h * r.of(0.12, 0.26),
      /* 第一片总在板脚：雨水溅得到 */
      y0 = foot ? -h * 0.72 : h * r.of(-0.5, 0.45),
      c = blend(blend(ink(o.colours.base), ink(o.colours.light), 0.5), ink(o.over.base), 0.3),
      z = face * (d + 0.0011),
      put = (px: number, py: number) =>
        made.put({ p: [px, py, z], n: [0, 0, face], ink: c, skin: [px, py] }, "wood", o.seed % 83),
      edge = side * w * 0.93,
      n = 5,
      /* 里面那条边一折一折的，两头收到板边上 */
      line = Array.from({ length: n + 1 }, (_, k) => {
        const t = k / n;
        return [
          edge - side * deep * Math.sin(Math.PI * t) ** 0.6 * r.of(0.62, 1),
          y0 + tall * (t - 0.5),
        ] as const;
      }),
      ids = line.map(([x, y]) => [put(edge, y), put(x, y)]);
    for (let k = 0; k < n; k++) {
      const q = [ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0]];
      if (side * face > 0) q.reverse();
      made.quad(q[0], q[1], q[2], q[3]);
    }
  }
  into.add(made, o.m);
};

/* ---------- 缠在栅栏上的藤 ---------- */
/** 缠柱子的按这么粗、这么高做，缠横杆的按这么长做，摆的时候再拉 */
const TALL = 0.5,
  FAT = 0.07,
  SPAN = 0.4,
  KINDS = 3;
/** 影响藤长相的数 */
const tagOf = (v: Values) => ["leaf", "petal", "bloom", "flower"].map((k) => v[k]).join();
/** 藤的零件：前三个缠柱子，后三个缠横杆 */
export const garlands = (v: Values): Piece[] => {
  const look = vineLook(v, 0.078),
    tag = tagOf(v);
  return [
    ...Array.from({ length: KINDS }, (_, i): Piece => ({
      key: `garland|post|${i}|${tag}`,
      make(detail: Detail) {
        const l = lump(),
          r = dice(i * 41 + 13),
          grips = Array.from({ length: 13 }, (_, k): Grip => {
            const t = k / 12,
              a = i * 2.1 + t * r.of(6.4, 6.9) * (i % 2 ? 1 : -1),
              n = new T.Vector3(Math.cos(a), 0, Math.sin(a));
            return {
              p: n
                .clone()
                .multiplyScalar(FAT)
                .setY(t * TALL),
              n,
            };
          });
        vine(l, { grips, seed: i * 17 + 2, detail, dense: 1, shoots: 3, sprig: 0.07, thick: 0.0075 }, look);
        return l;
      },
    })),
    ...Array.from({ length: KINDS }, (_, i): Piece => ({
      key: `garland|bar|${i}|${tag}`,
      make(detail: Detail) {
        const l = lump(),
          grips = Array.from({ length: 11 }, (_, k): Grip => {
            const t = k / 10,
              a = i * 1.3 + t * 7.4,
              n = new T.Vector3(0, 0.55 + 0.45 * Math.cos(a), 0.85 * Math.sin(a)).normalize();
            return { p: new T.Vector3((t - 0.5) * SPAN * 1.06, n.y * 0.034, n.z * 0.03), n };
          });
        vine(
          l,
          { grips, seed: i * 23 + 5, detail, dense: 1.05, shoots: 3.4, sprig: 0.06, thick: 0.007 },
          look,
        );
        return l;
      },
    })),
  ];
};
/** 缠在第 i 根柱子上。r 是柱子半径，h 是藤能爬多高；amount 0 到 1，多了才根根都有 */
export const windPost = (
  first: number,
  o: { seed: number; i: number; amount: number; x: number; z: number; r: number; h: number },
): Put[] => {
  const q = luckOf(o.seed + 401, o.i);
  if (o.amount <= 0 || q() > o.amount * 1.15) return [];
  const tall = o.h * q.of(0.62, 1),
    k = o.r / FAT;
  return [
    {
      piece: first + Math.floor(q() * KINDS),
      m: place([o.x, 0, o.z], q() * 6.28, [Math.max(0.55, k), Math.max(0.5, tall / TALL), Math.max(0.55, k)]),
      tint: q.of(0.94, 1.05),
    },
  ];
};
/** 缠在从 a 到 b 的一根横杆上。y 是离地多高；k 是横杆粗细放大几倍 */
export const windBar = (
  first: number,
  o: {
    seed: number;
    i: number;
    amount: number;
    a: [x: number, y: number, z: number];
    b: [x: number, y: number, z: number];
    ground(x: number, z: number): number;
    k?: number;
  },
): Put[] => {
  const q = luckOf(o.seed + 409, o.i),
    [ax, ay, az] = o.a,
    [bx, by, bz] = o.b,
    flat = Math.hypot(bx - ax, bz - az),
    n = Math.max(1, Math.round(flat / SPAN)),
    out: Put[] = [];
  if (o.amount <= 0.12 || flat < 0.08) return out;
  for (let i = 0; i < n; i++) {
    const luck = q(),
      kind = Math.floor(q() * KINDS),
      turn = q() < 0.5 ? Math.PI : 0,
      tint = q.of(0.94, 1.05);
    if (luck > (o.amount - 0.1) * 1.15) continue;
    const t = (i + 0.5) / n,
      x = ax + (bx - ax) * t,
      z = az + (bz - az) * t;
    out.push({
      piece: first + KINDS + kind,
      m: place(
        [x, ay + (by - ay) * t - o.ground(x, z), z],
        -Math.atan2(bz - az, bx - ax) + turn,
        [flat / n / SPAN, o.k ?? 1, o.k ?? 1],
        0,
        Math.atan2(by - ay, flat) * (turn ? -1 : 1),
      ),
      tint,
    });
  }
  return out;
};
/** 一共几个藤的零件 */
export const GARLANDS = KINDS * 2;
/** 栅栏上的藤平常没有，种子抽到了才爬：三四副里有一副 */
export const RARE = { climbs: [-0.62, 0.78] as [number, number], blooms: [0, 0.9] as [number, number] };
export const climbOf = (v: Values) => num(v, "climb");
export const paintOf = (v: Values): WoodInk | undefined => {
  const p = PAINTS[str(v, "paint")];
  return p && tones(p[0], p[1]);
};
