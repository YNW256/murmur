/** 把“在哪摆一样什么”写成一笔。位置是厘米；k 是几倍大；turn 是朝向，度，0 朝着镜头这边 */
import { assetOf } from "../../assets";
import type { Own } from "../../engine/paint/strokes";

export type Pt = [x: number, z: number];
export type Look = { k?: number; turn?: number; seed?: number; own?: Own };

const round = Math.round,
  spanOf = (id: string, k: number, usual: number) => round((assetOf(id)?.span ?? usual) * k * 100),
  head = (id: string, turn: number, seed: number, r: number, own?: Own) =>
    `@${id}~${((round(turn) % 360) + 360) % 360}~${seed}~${r}` +
    (own && Object.keys(own).length
      ? "~" +
        Object.entries(own)
          .map(([key, v]) => key + "=" + encodeURIComponent(v))
          .join(",")
      : ""),
  /** 第一对数是起点，后面每一对是走了多少 */ trail = (l: Pt[]) =>
    l.map(([x, z], i) => (i ? [x - l[i - 1][0], z - l[i - 1][1]] : [x, z]).join()).join(" ");

/** 点着放一样 */
export const dot = (id: string, x: number, z: number, { k = 1, turn = 0, seed = 3, own }: Look = {}) =>
  `${head(id, turn, seed, spanOf(id, k, 0.3), own)} ${round(x)},${round(z)}`;

/** 几个点连成一道，拐弯抹圆。画的、量远近的都用它，所以摆东西时让开的就是真画出来的那条路 */
export const curved = (points: Pt[]): Pt[] => {
  const out: Pt[] = [];
  points.forEach((p, i) => {
    if (!i || i === points.length - 1) return void out.push(p);
    const [a, b] = [points[i - 1], points[i + 1]];
    for (const t of [-0.32, -0.12, 0.12, 0.32]) {
      const q = t < 0 ? a : b,
        s = Math.abs(t),
        /* 靠近拐角的点往里收一点，拐弯就是圆的 */
        pull = (0.36 - s) * 0.42;
      out.push([
        p[0] + (q[0] - p[0]) * s + ((a[0] + b[0]) / 2 - p[0]) * pull,
        p[1] + (q[1] - p[1]) * s + ((a[1] + b[1]) / 2 - p[1]) * pull,
      ]);
    }
  });
  return out.map(([x, z]) => [round(x), round(z)]);
};
/** 沿着几个点画一道 */
export const line = (id: string, points: Pt[], { k = 1, seed = 3, own }: Look = {}) =>
  `${head(id, 0, seed, spanOf(id, k, 0.2), own)} ${trail(curved(points))}`;

export type Round = {
  /** 画的那支笔多粗，厘米 */ r?: number;
  seed?: number;
  /** 多方：0 是椭圆，1 差不多是圆角的方块 */ square?: number;
  /** 歪多少，湖岸要歪一点才像湖 */ wobble?: number;
  turn?: number;
  own?: Own;
};
/** 画一圈，圈里铺满。(x, z) 是正中，rx、rz 是铺到哪（外沿） */
export const ring = (
  id: string,
  x: number,
  z: number,
  rx: number,
  rz: number,
  { r = 20, seed = 3, square = 0, wobble = 0, turn = 0, own }: Round = {},
) => {
  const n = 28,
    c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180),
    /* 超椭圆：指数越大越方 */
    e = 2 / (2 + square * 3),
    soft = (v: number) => Math.sign(v) * Math.abs(v) ** e,
    whole = Array.from({ length: n + 1 }, (_, i): Pt => {
      const a = ((i % n) / n) * Math.PI * 2,
        k = 1 + wobble * (Math.sin(a * 2 + seed) * 0.6 + Math.sin(a * 3 + seed * 2.3) * 0.4),
        u = soft(Math.cos(a)) * (rx - r) * k,
        v = soft(Math.sin(a)) * (rz - r) * k;
      return [round(x + u * c + v * s), round(z - u * s + v * c)];
    });
  return `${head(id, 0, seed, r, own)} ${trail(whole)}`;
};
/** 用画笔刷一道：soil 泥土、grass 草、tall 长高、short 割短、mixed 花……hard、flow 是百分数 */
const LETTER = {
  soil: "s",
  grass: "g",
  tall: "t",
  short: "c",
  light: "l",
  deep: "d",
  mixed: "m",
  white: "w",
  pink: "p",
  yellow: "y",
  herb: "h",
  broad: "v",
  round: "o",
  bloom: "n",
} as const;
export type Brush = keyof typeof LETTER;
export const brush = (tool: Brush, r: number, points: Pt[], hard = 45, flow = 100) =>
  `${LETTER[tool]}${round(r)}/${hard}/${flow} ${trail(points.map(([x, z]) => [round(x), round(z)]))}`;
