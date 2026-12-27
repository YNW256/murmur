/** 摆件小图共用的一层：各种底、压淡、几种常用的颜色和零件。画法见 docs/things.md */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  blade,
  f,
  grain,
  inside,
  land,
  leaf,
  many,
  mix,
  type Art,
  zoom,
  headPath,
} from "./kit";
import { K } from "./parts";

export type Draw = (t: number, v: number) => string;
/** 名字 → 小图。第三项按素材 id 再挑一遍 */
export type Rule = [name: RegExp, art: Art, only?: RegExp];
/** 几选一：每个选项一张 */
export type Pick = [name: RegExp, art: Record<string, Art>, only?: RegExp];

/* ---------- 底 ---------- */
export const sky = (d: Draw, y = 56): Art => ["sky", (t, v) => land(y) + d(t, v)],
  /** 只有天，地自己画 */ air = (d: Draw): Art => ["sky", (t, v) => inside(d(t, v))],
  paper = (d: Draw): Art => ["paper", d],
  grass = (d: Draw): Art => ["grass", (t, v) => inside(d(t, v))],
  soil = (d: Draw): Art => ["soil", (t, v) => inside(grain(8, 1, 0.7, 3) + d(t, v))],
  night = (d: Draw): Art => [
    "sky",
    (t, v) =>
      inside(
        B(0, 0, 64, 64, 0, "#46598a") +
          [
            [10, 12],
            [52, 9],
            [55, 26],
            [8, 30],
          ]
            .map(([x, y]) => O(x, y, 1.1, "#dfe7ff"))
            .join("") +
          P("M-2 58Q32 51 66 58V68H-2Z", "#33566a") +
          d(t, v),
      ),
  ];
/** 俯看或平看的一片水 */
export const lake = (d: Draw): Art => [
  "sky",
  (t, v) =>
    inside(
      B(0, 0, 64, 64, 0, K.water) +
        S(
          "M4 9q4-2.600 8 0t8 0M42 6q4-2.600 8 0t8 0M2 57q4-2.600 8 0t8 0M44 60q4-2.600 8 0t8 0",
          K.waterL,
          2.2,
        ) +
        d(t, v),
    ),
];
/** 侧看的水面，填满下方 */
export const pool = (y = 48) =>
  B(-2, y, 68, 24, 0, K.water) +
  S(`M-2 ${y}H66`, K.waterL, 2.4) +
  S(`M6 ${y + 7}q4-2.500 8 0t8 0M40 ${y + 9}q4-2.500 8 0t8 0`, K.waterL, 2);

/* ---------- 主次 ---------- */
/** 压灰压淡：把一段图里的颜色都往浅灰里收，当陪衬 */
export const mute = (s: string, k = 0.5) =>
  s.replace(/#[0-9a-f]{6}/gi, (c) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)),
      y = Math.round(r * 0.3 + g * 0.59 + b * 0.11)
        .toString(16)
        .padStart(2, "0");
    return mix(mix(c, `#${y}${y}${y}`, k * 0.7), "#e4e8de", k);
  });
/** 一样东西拆成几件：[名字, 图]，从后往前排。show 里点到名的留本色，别的压淡 */
export type Parts = [name: string, art: string][];
export const show = (p: Parts, ...on: string[]) => p.map(([n, s]) => (on.includes(n) ? s : mute(s))).join("");
/** 灰石头的东西本来就素，陪衬要压得更淡才分得出主次 */
export const showStone = (p: Parts, ...on: string[]) =>
  p.map(([n, s]) => (on.includes(n) ? s : mute(s, 0.68))).join("");
export const whole = (p: Parts) => p.map(([, s]) => s).join("");

/* ---------- 颜色 ---------- */
export const H = {
  red: "#e2705c",
  redL: "#f29b88",
  redD: "#bd5142",
  gold: "#efbe4e",
  goldL: "#ffe394",
  goldD: "#c98f35",
  blue: "#86acd8",
  blueL: "#b5cfec",
  blueD: "#5d83b5",
  teal: "#6fb0a8",
  tealL: "#a5d3ca",
  tealD: "#4d8d88",
  slate: "#7f8a99",
  slateL: "#a5afbb",
  slateD: "#5f6a7a",
  straw: "#ecc468",
  strawL: "#f8dd94",
  strawD: "#c9983f",
  rope: "#ead2a0",
  ropeD: "#c9a86c",
  cut: "#efd0a2",
  dark: "#5a4636",
};

/* ---------- 线和多边形 ---------- */
export type Pt = [number, number];
/** 角略圆的多边形 */
export const pg = (p: Pt[], c: string, r = 1.6) =>
  `<path d="M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z" fill="${c}" stroke="${c}" stroke-width="${f(r)}" stroke-linejoin="round"/>`;
/** 空心的圈 */
export const loop = (x: number, y: number, rx: number, c: string, w: number, ry = rx) =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(Math.max(0, rx))}" ry="${f(Math.max(0, ry))}" fill="none" stroke="${c}" stroke-width="${f(w)}"/>`;
/** 一根圆木棍，上边一道亮 */
export const stick = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  c: string = K.wood,
  l: string = K.woodL,
) => {
  const a = Math.hypot(x1 - x0, y1 - y0) || 1,
    /* 亮的一面朝左上 */
    nx = -(y1 - y0) / a,
    ny = (x1 - x0) / a,
    s = nx + ny > 0 ? -1 : 1,
    q = w * 0.22 * s;
  return (
    S(`M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`, c, w) +
    (w > 2.6
      ? S(
          `M${f(L(x0, x1, 0.06) + nx * q)} ${f(L(y0, y1, 0.06) + ny * q)}L${f(L(x0, x1, 0.94) + nx * q)} ${f(L(y0, y1, 0.94) + ny * q)}`,
          l,
          w * 0.3,
        )
      : "")
  );
};
/** 立着的圆木桩：左亮右暗，顶上露出年轮 */
export const stake = (x: number, y0: number, y1: number, w: number, c: string = K.wood) =>
  B(x - w / 2, y0, w, y1 - y0, Math.min(2, w * 0.25), c) +
  B(x + w * 0.16, y0, w * 0.34, y1 - y0, Math.min(1.6, w * 0.17), K.woodD, 0.55) +
  O(x, y0 + 0.4, w / 2, H.cut, Math.max(1.2, w * 0.2)) +
  (w > 7 ? O(x, y0 + 0.4, w * 0.26, K.woodL, w * 0.1) : "");
/** 斜着看的方盒子：正面 (x, y) 是左上角，进深往右上 */
export const crateBox = (
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
  front: string,
  side: string,
  top: string,
  rise = 0.55,
) =>
  pg(
    [
      [x, y],
      [x + d, y - d * rise],
      [x + w + d, y - d * rise],
      [x + w, y],
    ],
    top,
    1,
  ) +
  pg(
    [
      [x + w, y],
      [x + w + d, y - d * rise],
      [x + w + d, y - d * rise + h],
      [x + w, y + h],
    ],
    side,
    1,
  ) +
  pg(
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    front,
    1,
  );
/** 把一个形状往右上推出厚度：先画 n 层暗的，再画正面 */
export const deep = (shape: (c: string) => string, n: number, dark: string, dx = 0.9, dy = -0.55) =>
  many(Math.ceil(n), (i) => {
    const k = Math.max(0, n - i);
    return G(shape(dark), `translate(${f(k * dx)} ${f(k * dy)})`);
  });

/* ---------- 小零件 ---------- */
/** 缠着的绳圈：n 圈，从 y 往下 */
export const coils = (x: number, y: number, w: number, n: number, h = 3) =>
  many(n, (i, _, g) =>
    B(x - w / 2 - 0.8, y + i * h, w + 1.6, (h - 0.5) * g, h * 0.45, i % 2 ? H.ropeD : H.rope),
  );
/** 一根圆木，横躺着，右头露出截面 */
export const lying = (x: number, y: number, len: number, r: number) =>
  B(x - len / 2, y - r, len, r * 2, r * 0.9, K.wood) +
  B(x - len / 2 + 1, y + r * 0.2, len - 2, r * 0.8, r * 0.4, K.woodD, 0.55) +
  (len > r * 3.4
    ? S(`M${f(x - len / 2 + r)} ${f(y - r * 0.5)}H${f(x + len / 2 - r * 2)}`, K.woodL, Math.max(1, r * 0.24))
    : "") +
  O(x + len / 2 - r * 0.6, y, r * 0.66, H.cut, r * 0.96) +
  O(x + len / 2 - r * 0.6, y, r * 0.32, "#d9b27f", r * 0.48);

/** 脚边两撮草，让东西站稳 */
export const feet = (a = 12, b = 52, y = 58) =>
  [a, b]
    .map(
      (x, i) =>
        blade(x - 2.4, y, 7, 3.4, -3, C.grassD) +
        blade(x + 2.4, y, 7.5, 3.4, 3, C.grass) +
        blade(x, y, 9 + i, 3.6, i ? 1 : -1, C.grass),
    )
    .join("");
/** 一团火，底在 (x, y) */
export const fire = (x: number, y: number, s: number) =>
  G(
    P("M-9 0C-13-9-5-13-6-22C0-18 2-14 2-10C4-13 4-17 3-20C10-15 13-6 9 0Q0 5-9 0Z", "#ee7a3b") +
      P("M-5 0C-7-6-2-8-2-14C3-10 7-5 5 0Q0 3-5 0Z", "#fbc455") +
      P("M-2.500 0C-3.500-3-1-4 0-7C2-4 3.500-2 2.500 0Q0 1.500-2.500 0Z", "#fff0bd"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 铜铃，挂在 (x, y) */
export const bell = (x: number, y: number, s: number) =>
  G(
    O(0, 0, 2.2, H.goldD) +
      P("M-11 16Q-7 13-7 7A7 7 0 0 1 7 7Q7 13 11 16Q0 19.500-11 16Z", H.gold) +
      P("M2 0.300A7 7 0 0 1 7 7Q7 13 11 16Q6 17.600 2 17.700Z", H.goldD, 0.75) +
      P("M-4.500 12Q-3.500 4-1 2.500Q-3 7-2.500 12Z", H.goldL) +
      O(0, 18.4, 2.8, H.goldD),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 蝴蝶结，中间在 (x, y) */
export const knot = (x: number, y: number, s: number, c: string = H.red, d: string = H.redD) =>
  G(
    P("M0 0L-7 9L-2.500 8L0 11L1.500 2Z", d) +
      P("M0 0L7 9L2.500 8L0 11L-1.500 2Z", d) +
      P("M0 0C-4-8-13-8-12-1C-12 5-5 5 0 0Z", c) +
      P("M0 0C4-8 13-8 12-1C12 5 5 5 0 0Z", c) +
      P("M-2 0C-5-4-9-4-9-1C-8 1.500-5 1.500-2 0Z", d, 0.7) +
      P("M2 0C5-4 9-4 9-1C8 1.500 5 1.500 2 0Z", d, 0.7) +
      O(0, 0, 2.8, c, 3),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 一盆小花 */
export const posy = (x: number, y: number, s: number) =>
  G(
    [-150, -118, -90, -62, -30]
      .map((a, i) => leaf(0, -8, 12, 4, a, i % 2 ? C.grass : C.grassD, C.grassD, false))
      .join("") +
      [
        [-5, -16],
        [5, -17],
        [0, -21],
      ]
        .map(([a, b], i) => O(a, b, 3.4, i % 2 ? C.white : C.pink) + O(a, b, 1.3, C.sun))
        .join("") +
      P("M-7-9H7L5 0Q0 1.500-5 0Z", K.tile) +
      B(-8, -10.5, 16, 3.6, 1.6, K.tileL),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 开关：没开时只留一个淡影；给负数就是根本没这回事 */
export const on = (t: number, s: string) => (t < 0 ? "" : G(s, "", L(0.16, 1, t)));

/** 南瓜，站在 (x, 56) */
export const pumpkin = (x: number, s: number, ribs = 7) => {
  const m = Math.max(3, Math.round(ribs));
  return G(
    Array.from({ length: m }, (_, i) => i - (m - 1) / 2)
      .sort((a, b) => Math.abs(b) - Math.abs(a))
      .map((u) => {
        const k = u / ((m - 1) / 2 || 1);
        return O(
          k * 17,
          -17,
          Math.max(5, 30 / m),
          mix("#f09a45", "#cf6c2e", Math.abs(k) * 0.75 + (k > 0 ? 0.12 : 0)),
          17 - Math.abs(k) * 3,
        );
      })
      .join("") +
      O(-5, -24, 2.4, "#f9c07c", 6, 0.8, 12) +
      P("M-3-31Q-2-40 5-42L8-38Q3-37 3-31Z", "#8a7a3f") +
      leaf(3, -33, 14, 5, 18),
    `translate(${f(x)} 56) scale(${f(s)})`,
  );
};
/** 小路灯：木柱上一格亮窗，扣着尖顶 */
export const post = (k: number, roof: number, win = 0.6, wide = 1) => {
  const h = L(6, 14, win);
  return (
    B(32 - 4.4 * wide, 26, 8.8 * wide, 30, 1.8, K.wood) +
    B(32 + 1 * wide, 26, 3.4 * wide, 30, 1.4, K.woodD, 0.5) +
    B(32 - 7 * wide, 28 - h, 14 * wide, h, 1.6, mix("#7c6b5a", K.glow, k)) +
    B(32 - 7 * wide, 28 - h, 2.4, h, 1, K.woodD) +
    B(32 + 7 * wide - 2.4, 28 - h, 2.4, h, 1, K.woodD) +
    P(`M${f(32 - 13 * roof)} ${f(28.5 - h)}L32 ${f(19 - h)}L${f(32 + 13 * roof)} ${f(28.5 - h)}Z`, K.woodD)
  );
};
/** 石台阶，侧着看。rise 一级多高，tread 一级多深 */
export const steps = (n: number, rise = 1, tread = 1) =>
  many(Math.max(1, n), (i, _, g) => {
    const m = Math.ceil(n),
      h = (30 / m) * rise,
      w = 50 - i * (32 / m) * tread;
    return G(
      B(57 - w, 56 - (i + 1) * h, w, h, 1.6, K.stoneD) +
        B(57 - w, 56 - (i + 1) * h, w, h * 0.42, 1.6, K.stoneL),
      "",
      g,
    );
  });

/** 夜里才看得见的星和暗，套在 night 里用：把白天的颜色压到夜里 */
export const dusk = (s: string, k = 0.45) => s.replace(/#[0-9a-f]{6}/gi, (c) => mix(c, "#3a4a78", k));

/* ---------- 量尺寸 ---------- */
/** 量高：右边一根双向箭头，从脚下量到顶（y）。全站说“多高”都用它。东西往左让一让 */
export const measured = (art: string, y: number) => {
  /* 太矮的时候箭头跟着细一点，两个头不会叠在一起 */
  const w = Math.max(0.6, Math.min(2.4, (56 - y) / 5.8)),
    c = "#86b0b3";
  return (
    G(art, "translate(-3 0)") +
    S(`M58 ${f(y + w * 2.2)}V${f(56 - w * 2.2)}`, c, w) +
    P(headPath(58, y, -90, w) + headPath(58, 56, 90, w), c)
  );
};
/**
 * 整样东西长高：矮的时候也窄一点，不会压成一张饼。top 是原样时顶在哪，half 是原样时半边多宽，
 * fit 是拉到头放大几倍，thin 是最矮时有多窄。右边留出那根线的地方，宽的东西就收一收
 */
export const taller = (art: string, top: number, t: number, fit = 1, thin = 0.72, half = 20) => {
  const k = L(0.46, 1, t) * fit;
  return measured(
    G(zoom(art, L(thin, 1, t) * Math.min(fit, 24.5 / half), 32, 57, k), "translate(-1.500 0)"),
    57 - (57 - top) * k,
  );
};
