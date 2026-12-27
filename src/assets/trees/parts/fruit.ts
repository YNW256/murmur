import * as T from "three";
import { blend, dice, ink, smooth, type V3 } from "../../../engine/kit/clay";
import type { LeafInk } from "../../../engine/kit/leaves";
import type { Crown, LeafForm } from "./crown";

/** 树上结的果子。每种一条侧影，绕一圈就是一颗；再配自己的蒂、叶子 */
export type FruitKind = "apple" | "pear" | "orange" | "plum" | "cherry" | "lemon" | "persimmon" | "peach";
export const FRUITS: [FruitKind, string][] = [
  ["apple", "苹果"],
  ["pear", "梨"],
  ["orange", "橘子"],
  ["plum", "李子"],
  ["cherry", "樱桃"],
];
type Look = {
  /** 从顶到底：[离轴多远, 多高]，半径算 1。不写就是圆的 */ side?: [number, number][];
  /** 没晒着的那一半偏什么颜色、偏多少 */ pale: string;
  much: number;
  /** 有多大，苹果算 1 */ big: number;
  /** 梗多长，顶上几片小叶子 */ stalk: number;
  leaves: number;
  /** 顶上四瓣的蒂 */ calyx?: string;
};
const LOOKS: Record<FruitKind, Look> = {
  apple: { pale: "#ffe49a", much: 0.62, big: 1, stalk: 0, leaves: 0 },
  pear: {
    side: [
      [0, 1.3],
      [0.24, 1.24],
      [0.4, 1.0],
      [0.47, 0.68],
      [0.68, 0.28],
      [0.95, -0.12],
      [0.98, -0.48],
      [0.72, -0.86],
      [0.3, -1.0],
      [0, -0.94],
    ],
    pale: "#b9cc6c",
    much: 0.5,
    big: 0.94,
    stalk: 0.4,
    leaves: 1,
  },
  orange: {
    side: [
      [0, 0.82],
      [0.3, 0.88],
      [0.72, 0.66],
      [1, 0.14],
      [0.95, -0.36],
      [0.6, -0.78],
      [0, -0.92],
    ],
    pale: "#ffd66e",
    much: 0.45,
    big: 0.94,
    stalk: 0.1,
    leaves: 2,
  },
  plum: {
    side: [
      [0, 0.9],
      [0.3, 1.0],
      [0.72, 0.76],
      [0.93, 0.16],
      [0.88, -0.42],
      [0.5, -0.92],
      [0, -1.06],
    ],
    pale: "#e2a3a8",
    much: 0.4,
    big: 0.8,
    stalk: 0.36,
    leaves: 0,
  },
  cherry: {
    side: [
      [0, 0.72],
      [0.34, 0.86],
      [0.76, 0.66],
      [1, 0.1],
      [0.86, -0.52],
      [0.44, -0.86],
      [0, -0.94],
    ],
    pale: "#f4a08e",
    much: 0.35,
    big: 0.62,
    stalk: 1.9,
    leaves: 0,
  },
  lemon: {
    side: [
      [0, 1.36],
      [0.13, 1.3],
      [0.24, 1.12],
      [0.62, 0.78],
      [0.86, 0.26],
      [0.86, -0.26],
      [0.62, -0.76],
      [0.25, -1.1],
      [0.13, -1.3],
      [0, -1.36],
    ],
    pale: "#d5d468",
    much: 0.34,
    big: 0.92,
    stalk: 0.12,
    leaves: 1,
  },
  persimmon: {
    side: [
      [0, 0.52],
      [0.4, 0.64],
      [0.84, 0.5],
      [1.04, 0.08],
      [0.92, -0.38],
      [0.5, -0.66],
      [0, -0.7],
    ],
    pale: "#ffcf70",
    much: 0.4,
    big: 1.02,
    stalk: 0.2,
    leaves: 0,
    calyx: "#9a9a5c",
  },
  peach: {
    side: [
      [0, 0.74],
      [0.32, 0.88],
      [0.78, 0.68],
      [1, 0.12],
      [0.86, -0.42],
      [0.46, -0.86],
      [0.14, -1.1],
      [0, -1.18],
    ],
    pale: "#ffe0a4",
    much: 0.72,
    big: 1.06,
    stalk: 0.1,
    leaves: 2,
  },
};
const LEAF: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, t ** 0.9 * 0.97 + 0.02)) ** 0.72,
  half: 0.26,
  rise: -0.2,
  curl: 0.14,
  cup: 0.14,
  ragged: 0,
  fade: 0.4,
  grain: 3,
};
const UP = new T.Vector3(0, 1, 0);
/** 一颗果子：朝太阳的一侧颜色足，底下没晒着的偏浅 */
export const fruit = (
  c: Crown,
  kind: FruitKind,
  o: {
    at: T.Vector3;
    R: number;
    red: string;
    seed: number;
    sway: number;
    leaf?: LeafInk;
    /** 小的、挤在一起的，少切几刀 */ plain?: boolean;
  },
) => {
  const { at, red, seed, sway } = o;
  if (c.ground?.(at) === false) return;
  const look = LOOKS[kind],
    R = o.R * look.big,
    r = dice(seed),
    { side } = look,
    [around, rows] = [side ? [8, 6] : [11, 7], side ? [6, 4] : [7, 4], [5, side && side.length > 8 ? 3 : 2]][
      Math.min(2, c.detail + (o.plain && !c.detail ? 1 : 0))
    ],
    hub: V3 = [at.x, at.y + R, at.z],
    luck = r(),
    warm = ink(red),
    pale = blend(warm, ink(look.pale), look.much),
    turn = r() * 6.28,
    far = c.detail === 2,
    /* 一条侧影：走到几成的地方，离轴多远、多高 */
    line = side && new T.CatmullRomCurve3(side.map(([x, y]) => new T.Vector3(x, y, 0))),
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const a = (i / rows) * Math.PI,
      p = line?.getPointAt(i / rows),
      t = line?.getTangentAt(i / rows),
      q = p ? Math.max(0, p.x) : Math.sin(a),
      y = p ? p.y : Math.cos(a) * 0.93 * (i ? 1 : 0.8),
      /* 朝向：和侧影垂直 */
      up = t ? t.x : Math.cos(a),
      flat = t ? -t.y : Math.sin(a),
      row: number[] = [];
    for (let j = 0; j < around; j++) {
      const b = (j / around) * Math.PI * 2,
        n: V3 = [Math.cos(b) * flat, up, Math.sin(b) * flat],
        /* 晒着太阳的半边更红 */
        k = smooth(-0.95, far ? 0.1 : 0.5, (side ? y * 0.8 : Math.cos(a)) + 0.35 * Math.cos(b + turn) * q);
      row.push(
        c.into.put(
          {
            p: [at.x + Math.cos(b) * q * R, at.y + y * R, at.z + Math.sin(b) * q * R],
            /* 远处一圈只有几个面，朝向往上掰一点才不会发黑 */
            n: far ? [n[0] * 0.7, up * 0.7 + 0.5, n[2] * 0.7] : n,
            ink: blend(pale, warm, k).multiplyScalar(i ? 1 : side ? 0.92 : 0.8),
          },
          hub,
          sway,
          0,
          luck,
        ),
      );
    }
    ids.push(row);
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around;
      if (i) c.into.tri(ids[i][j], ids[i][k], ids[i + 1][j]);
      if (i < rows - 1) c.into.tri(ids[i][k], ids[i + 1][k], ids[i + 1][j]);
    }
  if (far || !side) return;
  const top = at.clone().setY(at.y + side[0][1] * R);
  if (look.stalk) {
    /* 梗：三根棱的一小截，微微歪着 */
    const wood = ink("#8b7550"),
      tip = top.clone().add(new T.Vector3(r.of(-0.2, 0.2), look.stalk, r.of(-0.2, 0.2)).multiplyScalar(R)),
      w = 0.06 * R + 0.0012,
      ring = (p: T.Vector3) =>
        [0, 1, 2].map((j) => {
          const a = j * 2.094,
            n: V3 = [Math.cos(a), 0.3, Math.sin(a)];
          return c.into.put(
            { p: [p.x + n[0] * w, p.y - (p === top ? 0.1 * R : 0), p.z + n[2] * w], n, ink: wood },
            hub,
            sway,
            0,
            luck,
          );
        }),
      [a, b] = [ring(top), ring(tip)];
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3;
      c.into.tri(a[j], b[j], a[k]);
      c.into.tri(a[k], b[j], b[k]);
    }
  }
  const lay = (n: number, form: LeafForm, long: number, own: LeafInk | undefined, rise: number) => {
    const a0 = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / Math.max(2, n)) * 6.2832,
        out = new T.Vector3(Math.cos(a), rise, Math.sin(a)).normalize();
      c.add({
        form,
        at: top.clone().addScaledVector(UP, -0.03 * R),
        along: out,
        face: UP.clone().addScaledVector(out, -out.y).normalize(),
        length: long * R,
        lit: 0.62,
        puff: UP,
        hub: new T.Vector3(...hub),
        sway,
        luck,
        ink: own,
        bright: true,
      });
    }
  };
  if (look.leaves) lay(look.leaves, LEAF, 1.5, o.leaf, 0.35);
  if (look.calyx) {
    const g = ink(look.calyx),
      hex = (x: T.Color) => "#" + x.getHexString();
    lay(
      4,
      { ...LEAF, half: 0.42, rise: -0.1 },
      0.78,
      { main: hex(g), light: hex(blend(g, ink("#dfd79a"), 0.4)), deep: hex(blend(g, ink("#6d6344"), 0.4)) },
      0.12,
    );
  }
};
