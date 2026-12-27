/** 画笔用到的小图：底栏上的笔、一样样工具、底下是什么，还有和画笔有关的几个参数 */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  arrow,
  arc,
  frond,
  greens,
  tuft,
  blade,
  box,
  bush,
  clip,
  ease,
  flower,
  headPath,
  turnPath,
  kinds,
  leaf,
  many,
  mix,
  plant,
  shadow,
  stem,
  turf,
  type Art,
} from "./kit";
import { handAt } from "./hand";
import { fringe } from "./icons";

const icon = (cls: string, d: string) =>
  `<svg class="br-${cls}" viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`;
const g = (cls: string, inner: string) => `<g class="${cls}">${inner}</g>`;

/* ---------- 一支笔：木杆、金属箍、笔毛是一撮草 ---------- */
/** 笔尖在原点，笔杆朝上 */
const brush = (tip = true) =>
  P("M-3.4-50Q-3.8-55 0-56.500Q3.8-55 3.4-50L4.8-24H-4.800Z", C.trunk) +
  P("M-3.4-50Q-3.8-55 0-56.500L-.4-24H-4.800Z", mix(C.trunk, C.soilL, 0.45)) +
  O(0, -50.5, 1.5, C.trunkD) +
  P("M-5.6-25.500H5.600L6.4-16.500H-6.400Z", "#d9d3c0") +
  P("M-5.6-25.500H-1.200L-1.6-16.500H-6.400Z", "#f4f0e2") +
  S("M-5.7-22.700H5.700M-6-19.500H6", "#b9b39e", 1.1) +
  (tip
    ? G(
        blade(-5.4, 0, 16, 6, -1.4, C.grassD, 0) +
          blade(5.4, 0, 16, 6, 1.4, C.grassD, 0) +
          blade(-2.6, 0, 19, 6.4, 0.8, C.grass) +
          blade(3, 0, 18, 6.4, -0.4, C.grass) +
          blade(0.2, 0, 21, 6.4, 0, C.grassL),
        "translate(0 -17.5) scale(1 -1)",
      )
    : "");
export const pen = icon(
  "pen",
  g("mark", turf(27, 53, 20, C.grass, 1.6, 0.1, 6.2, 3) + turf(21, 51.5, 9, C.grassL, 1, 0.1, 2.8, 1)) +
    g("tool", G(brush(), "translate(27 53) rotate(33)")),
);

/** 底栏上的“摆件”：一棵小树靠着一块石头 */
export const crate = icon(
  "crate",
  shadow(32, 55, 24, 0.4, 5) +
    g("tool", P("M37 55Q38.5 44 37.5 36H44.500Q43.5 46 46 55Z", C.trunk) + bush(41, 40, 17.5)) +
    P("M7 55L10.5 43L18 36.500L27 38.500L32.5 47L33 55Z", "#a79d93") +
    P("M10.5 43L18 36.500L27 38.500L21 45Z", "#c9bdae") +
    P("M21 45L27 38.500L32.5 47L33 55H22.500Z", "#968d8c") +
    S("M10.5 43L21 45L27 38.500M21 45L22.5 55", "#ded3c4", 1.3),
);
/** 上下左右四个箭头 */
const everyWay = (c: string) =>
  S("M32 20V44M20 32H44", c, 5) +
  P(
    [0, 90, 180, 270]
      .map((a) =>
        headPath(32 + 23 * Math.cos((a * Math.PI) / 180), 32 + 23 * Math.sin((a * Math.PI) / 180), a, 5),
      )
      .join(""),
    c,
  );
/** 摆东西时手上的几样动作 */
export const hands: Record<string, string> = {
  /* 手捏着一棵小树，树已经离了地 */
  hold: icon(
    "hold",
    shadow(26, 61, 13, 0.45, 2.6) +
      P("M22 57Q23.4 48 23 41H29Q28.6 48 30 57Z", C.trunk) +
      bush(26, 48, 17) +
      handAt("pinch", 26, 35, 0.8, 4),
  ),
  away: icon(
    "away",
    P("M16 24H48L45.5 53Q45 57 41 57H23Q19 57 18.5 53Z", "#8fb0b5") +
      P("M16 24H30L29 57H23Q19 57 18.5 53Z", "#aecbcd") +
      B(12, 17, 40, 7.5, 3.7, "#6f949b") +
      S("M26 17Q26 10.5 32 10.500T38 17", "#6f949b", 3.6) +
      S("M26.5 31L27.5 50M32 31V50M37.5 31L36.5 50", "#6f949b", 2.6),
  ),
  turn: icon(
    "turn",
    (([line, head]) => S(line, C.sun, 6.4) + P(head, C.sun))(turnPath(31.5, 35, 19, 0, 270, 6.4)),
  ),
  roll: icon(
    "roll",
    P("M32 7L54 18.500V44.500L32 57L10 44.500V18.500Z", "#e8dcc0") +
      P("M32 7L54 18.500L32 30.500L10 18.500Z", "#fffaf0") +
      P("M32 30.500L54 18.500V44.500L32 57Z", "#d6c8a8") +
      O(32, 18.7, 4, C.pink, 2.6) +
      O(17, 31, 2.6, C.grass, 3.4) +
      O(25, 43.5, 2.6, C.grass, 3.4) +
      O(43, 37.5, 3, C.sun, 3.9),
  ),
  tune: icon(
    "tune",
    S("M12 20H52M12 32H52M12 44H52", "#cfc6a6", 4.6) +
      O(24, 20, 6.2, C.pink) +
      O(41, 32, 6.2, C.sun) +
      O(20, 44, 6.2, C.grass),
  ),
};

/* ---------- 工具 ---------- */
const mound = (c: string = C.soil, d: string = C.soilD, k = 1) =>
  G(
    P("M7 57Q9 48 20 47.500Q32 46.5 45 47.500Q55 48 57 57Q57 60.5 53 60.500H11Q7 60.5 7 57Z", d) +
      P("M7 56Q9 47 20 46.500Q32 45.5 45 46.500Q55 47 57 56Q57 57.5 53 57.500H11Q7 57.5 7 56Z", c),
    `translate(${7 - 7 * k} 0) scale(${k} 1)`,
  );
/** 泥土：一条弯弯的小路从草里穿过去 */
const path = () =>
  clip(
    box(5, 7, 54, 52, 15),
    B(5, 7, 54, 52, 0, C.grass) +
      [
        [14, 21, 0.62],
        [26, 33, 0.56],
        [54, 52, 0.62],
      ]
        .map(([x, y, s]) => tuft(x, y, s, 1.1, [C.grassD, C.grassD, C.grassL, C.grassL, C.grassL]))
        .join("") +
      P("M31 4C27 14 41 20 38 29C34 40 14 42 12 64H46C44 52 58 44 57 31C56 18 44 14 45 4Z", C.soilD) +
      P("M33 4C29 14 43 20 40 29C36 40 17 43 15 64H43C41 51 54 43 54 31C54 19 42 14 43 4Z", C.soil) +
      O(41, 20.5, 3.4, C.soilL, 1.8) +
      O(46, 34, 4.4, C.soilL, 2.2) +
      O(30, 45, 4.6, C.soilL, 2.4) +
      O(35, 55, 3.4, C.soilD, 1.7, 0.7) +
      O(48.5, 26, 2.6, C.soilD, 1.4, 0.7) +
      tuft(11, 45, 0.66, 1.1, [C.grassD, C.grassD, C.grassL, C.grassL, C.grassL]),
  );
/** 高的草和矮的草各一半，up 是高的占几成 */
const stairs = (tall: number, low: number) =>
  mound() +
  many(7, (i, k) => {
    const h = L(tall, low, ease(k, 0.36, 0.62)) * (0.86 + R(i + 5) * 0.24);
    return blade(
      L(11, 54, k),
      51 + (i % 2) * 2.5,
      h,
      9.6,
      [-4, 3, 5, -2, 4, -3, 4][i],
      greens[[2, 1, 0, 1, 0, 2, 1][i]],
    );
  });
/** 圆叶的一棵：矮矮一圈圆叶子围着中间 */
const leafRing = (x: number, y: number, r: number) =>
  (
    [
      [-58, -98, 1, C.grassD],
      [60, 100, 1, C.grassD],
      [-30, -52, 1.02, C.grass],
      [34, 58, 1, C.grass],
      [2, 6, 1.02, mix(C.grass, C.grassL, 0.3)],
      [-40, -72, 0.66, mix(C.grass, C.grassL, 0.6)],
      [38, 66, 0.62, C.grassL],
    ] as const
  )
    .map(([a0, a1, k, c]) => frond(x, y, r * k, r * k * 0.62, a0, a1, c))
    .join("");
/** 宽叶的一棵：几片长圆的大叶子往外弯 */
const fan = (x: number, y: number, k: number) =>
  (
    [
      [-32, -84, 40, C.grassD],
      [34, 88, 40, C.grassD],
      [-14, -42, 48, C.grass],
      [18, 50, 46, C.grass],
      [1, 10, 52, mix(C.grass, C.grassL, 0.35)],
      [-26, -66, 27, C.grassL],
    ] as const
  )
    .map(([a0, a1, len, c]) => frond(x, y, len * k, 14.5 * k, a0, a1, c))
    .join("");
const eraser = () =>
  G(
    P(
      "M-15-10.500H17Q21-10.5 21-6.500V6.500Q21 10.5 17 10.500H-15Q-22 10.5-22 3.500V-3.500Q-22-10.5-15-10.500Z",
      C.pinkD,
    ) +
      P(
        "M-15-10.500H17Q21-10.5 21-6.500V3.500Q21 7.5 17 7.500H-15Q-22 7.5-22 2V-3.500Q-22-10.5-15-10.500Z",
        C.pink,
      ) +
      P("M-15-7.500H-3V-4.500H-16.500Q-18.5-4.5-18.5-6Q-17.5-7.5-15-7.500Z", C.pinkL) +
      P("M-1-10.500H17Q21-10.5 21-6.500V6.500Q21 10.5 17 10.500H-1Z", "#8fc4cd") +
      P("M-1-10.500H17Q21-10.5 21-6.500V-5H-1Z", "#b9dfe3") +
      B(-1, -10.5, 3.4, 21, 0, "#fffdf5"),
    "translate(33 33) rotate(-28) scale(1.08)",
  ) +
  many(5, (i) =>
    O(12 + R(i + 1) * 26, 55 + R(i + 9) * 4, 1.5 + R(i + 4) * 1.4, i % 2 ? C.pinkL : C.pink, 1.2),
  );
const single = (k: keyof typeof kinds) =>
  stem(32, 60, 26, 0, 3.4) +
  leaf(32, 57, 17, 6, -24, C.grass, C.grassD) +
  leaf(32, 57, 17, 6, -156, C.grassD, C.grassX) +
  flower(32, 26, 19.5, { elev: 72, ...kinds[k] });

export const tools: Record<string, string> = {
  /* 脚下的这块地，往哪边都能挪 */
  move: icon(
    "move",
    B(5, 6, 54, 54, 16, C.grass) +
      [
        [15.5, 22, 0.56],
        [48.5, 23, 0.5],
        [16, 53, 0.5],
        [48, 54, 0.56],
      ]
        .map(([x, y, s]) => tuft(x, y, s, 1.1, [C.grassD, C.grassD, C.grassL, C.grassL, C.grassL]))
        .join("") +
      G(everyWay(C.grassX), "translate(0 2.7)", 0.5) +
      G(everyWay(C.white), "translate(0 1)"),
  ),
  grass: icon(
    "grass",
    mound() +
      /* 三层各自晃，合起来是一蓬 */
      g("a1", arc(18, 54, 30, 11.0, -8, -58, C.grassD) + arc(46, 54, 31, 11.0, 9, 62, C.grassD)) +
      g(
        "a2",
        arc(24, 55, 42, 11.5, -4, -22, C.grassD) +
          arc(41, 55, 42, 11.5, 5, 46, C.grassD) +
          arc(33, 55, 51, 11.7, 0, 20, C.grass),
      ) +
      g(
        "a3",
        arc(20, 56, 22, 11.0, -6, -42, C.grass) +
          arc(45, 56, 23, 11.0, 8, 56, C.grass) +
          arc(28, 56, 35, 11.7, -2, -8, C.grassL) +
          arc(38, 56, 28, 11.2, 3, 40, C.grassL),
      ),
  ),
  soil: icon("soil", path()),
  height: icon("height", stairs(44, 14)),
  shade: icon(
    "shade",
    turf(32, 33, 27, C.cream, 2.2, 0.07, 25.5, 2) +
      turf(32, 33, 23.5, "#2f7a62", 2.2, 0.07, 22, 2) +
      clip("M0 0H33.500C28 20 38 44 30.5 66H0Z", turf(32, 33, 23.5, C.grassL, 2.2, 0.07, 22, 2)) +
      O(21, 26, 6.5, "#e6f3ad", 4.4, 1, -14) +
      O(43, 40, 6.5, "#3d9075", 4.4, 1, -14),
  ),
  flower: icon(
    "flower",
    g("a1", plant(15, 60, 26, 10.5, { ...kinds.white, elev: 58 }, 0.8, -1)) +
      g("a3", plant(50, 60, 29, 10.5, { ...kinds.yellow, elev: 58 }, 0.8, 1)) +
      g("a2", plant(32, 61, 38, 14.5, { ...kinds.pink, elev: 64 }, 1.1, 0)),
  ),
  foliage: icon("foliage", shadow(32, 56, 19, 0.35, 4) + leafRing(32, 58, 31)),
  herb: icon("herb", shadow(32, 57, 20, 0.35, 4) + fan(32, 57, 0.94)),
  shrub: icon("shrub", shadow(32, 57, 24, 0.4, 5) + bush(32, 57, 27)),
  eraser: icon("eraser", eraser()),
};
/** 工具下面再分的几样 */
export const flavours: Record<string, string> = {
  tall: icon(
    "tall",
    mound(C.soil, C.soilD, 0.8) +
      many(5, (i, k) =>
        blade(
          L(12, 38, k),
          52 + (i % 2) * 2.5,
          [38, 45, 42, 47, 36][i],
          9.6,
          [-5, 2, -3, 5, 6][i],
          greens[i % 2 ? 0 : 1],
        ),
      ) +
      arrow(54.5, 30, 34, -90, C.sun, 5.4),
  ),
  short: icon(
    "short",
    mound(C.soil, C.soilD, 0.8) +
      many(5, (i, k) =>
        blade(
          L(12, 38, k),
          53 + (i % 2) * 2,
          [13, 16, 13.5, 17, 12][i],
          8.8,
          [-3, 2, -2, 2, 4][i],
          greens[i % 2 ? 0 : 1],
        ),
      ) +
      arrow(54.5, 30, 34, 90, C.sun, 5.4),
  ),
  light: icon(
    "light",
    turf(32, 33, 25, C.grassL, 2.4, 0.08, 23, 2) + turf(27, 28, 12, "#e2efa0", 1.6, 0.1, 9, 4),
  ),
  deep: icon(
    "deep",
    turf(32, 33, 25, C.grassX, 2.4, 0.08, 23, 5) + turf(27, 28, 12, C.grassD, 1.6, 0.1, 9, 1),
  ),
  mixed: icon(
    "mixed",
    flower(20, 24, 15, { elev: 80, ...kinds.white }) +
      flower(45, 27, 14.5, { elev: 80, turn: 20, ...kinds.yellow }) +
      flower(31, 45, 16.5, { elev: 80, turn: -12, ...kinds.pink }),
  ),
  white: icon("white", single("white")),
  pink: icon("pink", single("pink")),
  yellow: icon("yellow", single("yellow")),
  herb: icon("herb", shadow(32, 57, 20, 0.35, 4) + fan(24, 55, 0.7) + leafRing(43, 59, 21)),
  broad: icon("broad", shadow(32, 57, 17, 0.35, 4) + fan(32, 58, 0.92)),
  round: icon(
    "round",
    shadow(32, 56, 20, 0.35, 4) + leafRing(16, 44, 14) + leafRing(47, 46, 14) + leafRing(32, 59, 20),
  ),
  bloom: icon(
    "bloom",
    shadow(32, 57, 20, 0.35, 4) +
      leafRing(32, 59, 23) +
      flower(22, 25, 11, { elev: 66, ...kinds.white }) +
      flower(45, 32, 10, { elev: 66, turn: 20, ...kinds.white }),
  ),
};

/** 硬度滑块的底：左边一团散开的点，越往右越是一个实心的圆 */
const disc = (x: number, y: number, r: number) =>
  `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0z`;
export const softness = `<svg viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true"><path d="${[
  0, 1, 2, 3, 4,
]
  .map((k) => {
    const x = 13 + k * 23.5,
      core = 2.6 + k * 1.75;
    return (
      disc(x, 13, core) +
      Array.from({ length: 15 - k * 3 - (k > 3 ? 3 : 0) }, (_, i) => {
        const a = i * 2.4 + k,
          far = core + 1.6 + ((i * 0.618) % 1) * (9.6 - core - 1);
        return disc(x + Math.cos(a) * far, 13 + Math.sin(a) * far, 1.25 - ((far - core) / 10) * 0.6);
      }).join("")
    );
  })
  .join("")}"/></svg>`;
/** 流量滑块的底：左边零星几棵，越往右越挤 */
export const thicket = `<svg viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true"><path d="${Array.from(
  { length: 34 },
  (_, i) => {
    const x = 5 + 110 * ((i + 0.3) / 33.6) ** 0.5,
      h = 10 + R(i + 60) * 5 + (x / 120) * 5,
      lean = (R(i + 90) - 0.5) * 5;
    return `M${x.toFixed(1)} 23.500q-3.6-${(h * 0.45).toFixed(1)} ${lean.toFixed(1)}-${h.toFixed(1)}q${(3.6 - lean * 0.2).toFixed(1)} ${(h * 0.5).toFixed(1)} ${(-lean).toFixed(1)} ${h.toFixed(1)}z`;
  },
).join("")}"/></svg>`;

/* ---------- 底下是什么：同一块地的三种样子 ---------- */
const TOP =
  "M29 13.500Q32 12 35 13.500L58 25.500Q61 27.3 58 29.100L35 41.100Q32 42.6 29 41.100L6 29.100Q3 27.3 6 25.500Z";
const slab = (top: string) =>
  P("M4 27.500L32 42V54.500Q30.5 54.5 29 53.700L6.5 41.700Q4 40.3 4 37.500Z", C.soilD) +
  P(
    "M60 27.500L32 42V54.500Q33.5 54.5 35 53.700L57.5 41.700Q60 40.3 60 37.500Z",
    mix(C.soil, C.soilD, 0.35),
  ) +
  P(TOP, C.soil) +
  top;
/** 立在 (x, y) 周围的一簇簇草，后面的先画。h 是每簇多大 */
const lawn = (n: number, x: number, y: number, rx: number, ry: number, h: number, seed = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996 + seed,
      q = Math.sqrt((i + 0.5) / n);
    return { x: x + Math.cos(a) * q * rx, y: y + Math.sin(a) * q * ry, i };
  })
    .sort((a, b) => a.y - b.y)
    .map((p) => {
      const [a, m] = [
        [C.grassD, C.grass],
        [mix(C.grassD, C.grass, 0.5), C.grassL],
        [C.grassD, mix(C.grass, C.grassL, 0.5)],
      ][p.i % 3];
      return tuft(p.x, p.y + 3, h * (0.88 + R(p.i + 7 + seed) * 0.24), 1.15, [
        a,
        a,
        m,
        m,
        mix(m, C.grassL, 0.4),
      ]);
    })
    .join("");
export const bases: Record<string, string> = {
  bare: icon(
    "bare",
    slab(
      O(24, 24, 6, C.soilL, 2.4) +
        O(41, 31, 6.6, C.soilD, 2.6, 0.55) +
        O(38, 21, 4, C.soilL, 1.6) +
        O(25, 34, 4, C.soilD, 1.7, 0.5),
    ),
  ),
  patch: icon("patch", slab(lawn(7, 28, 27, 13, 6, 0.72, 1))),
  full: icon(
    "full",
    slab("") +
      fringe(6, 30, 31, 42.5, 7, 11, C.grassD, 3) +
      fringe(58, 30, 33, 42.5, 7, 11, mix(C.grassD, C.grass, 0.5), 8) +
      P(TOP, C.grass) +
      lawn(17, 32, 26.5, 26, 12, 0.82, 2),
  ),
};

/** 把一段图里的颜色都过一遍 */
const dyed = (s: string, fn: (hex: string) => string) => s.replace(/#[0-9a-f]{6}/gi, fn);
/* ---------- 参数前面的小图 ---------- */
export const art: Record<string, Art> = {
  "herbs.many": [
    "soil",
    (t) =>
      many(Math.round(L(1, 7, t)), (i) => {
        const [x, y] = [
          [32, 46],
          [12, 38],
          [52, 38],
          [15, 62],
          [49, 62],
          [32, 27],
          [32, 66],
        ][i];
        return shadow(x, y, 8, 0.25, 2.2) + (i % 2 ? leafRing(x, y, 13) : fan(x, y, 0.36));
      }),
  ],
  "herbs.tall": ["soil", (t) => shadow(32, 58, 17, 0.3, 4) + fan(32, 58, L(0.32, 1.06, t))],
  "herbs.follow": [
    "sky",
    (t) =>
      /* 草当中的一棵宽叶：从自己的颜色变成和草一个颜色 */
      P("M-2 54Q32 50 66 54V68H-2Z", C.grassD) +
      arc(9, 61, 36, 8.6, -3, -26, C.grassL) +
      arc(55, 61, 36, 8.6, 4, 30, C.grassL) +
      dyed(fan(32, 60, 0.92), (c) => mix(c, C.grassL, 0.86 * t)) +
      arc(20, 64, 16, 7, -4, -40, C.grassL) +
      arc(45, 64, 17, 7, 5, 44, C.grassL),
  ],
  "paint.ragged": [
    "soil",
    (t) =>
      turf(32, 33, 23, C.grassD, L(0.4, 5.6, t), L(0.015, 0.17, t), 22, 3) +
      turf(31, 31, 20.5, C.grass, L(0.4, 5, t), L(0.015, 0.16, t), 19.5, 3),
  ],
  "paint.lift": [
    "sky",
    (t) =>
      P("M-2 54Q32 50 66 54V68H-2Z", C.soil) +
      many(8, (i, k) => {
        const h =
          23 * 2 ** (L(0, 1.2, t) * Math.sin((k - 0.02) * Math.PI * 2) * (0.7 + Math.abs(k - 0.5) * 0.6));
        return blade(
          L(4, 60, k),
          61 + (i % 2) * 2.5,
          h,
          9.6,
          [-4, 3, 5, -2, 4, -3, 3, 4][i],
          greens[[2, 1, 0, 1, 2, 0, 1, 2][i]],
        );
      }),
  ],
  "paint.tint": [
    "grass",
    (t) =>
      turf(20, 32, 17, mix("#a9cf76", "#e3f0a2", L(0.22, 1, t)), 1.8, 0.08, 20, 2) +
      turf(45, 33, 17, mix("#a9cf76", C.grassX, L(0.16, 0.92, t)), 1.8, 0.08, 20, 5),
  ],
  "paint.cap": [
    "soil",
    (t) => {
      const top = L(50, 13, t);
      return (
        many(6, (i, k) =>
          blade(
            L(9, 54, k),
            64,
            (64 - top) * [0.86, 0.95, 0.9, 0.96, 0.88, 0.92][i],
            Math.min(10.4, (64 - top) * 0.6),
            [-3, 2, 4, -2, 3, 4][i],
            greens[[1, 2, 0, 1, 2, 0][i]],
          ),
        ) +
        S(`M7 ${top.toFixed(1)}H57`, "#fffdf2", 5.4) +
        S(`M7 ${top.toFixed(1)}H57`, C.sun, 3)
      );
    },
  ],
  "paint.tuft": [
    "soil",
    (t) => {
      const s = L(0.6, 1.42, t);
      return (
        [
          [32, 33],
          [12, 20],
          [52, 21],
          [15, 49],
          [50, 50],
          [33, 14],
          [33, 57],
        ] as const
      )
        .map(([x, y], i) => {
          const far = Math.hypot(x - 32, y - 33) / 27,
            k = i ? L(0.96, 1.02, t) : 1;
          return turf(
            32 + (x - 32) * k,
            33 + (y - 33) * k,
            7.4 * s * (1 - far * 0.12),
            i % 2 ? C.grass : C.grassD,
            1.4 * s,
            0.1,
            6.4 * s,
            i + 2,
          );
        })
        .join("");
    },
  ],
  "paint.apron": [
    "soil",
    (t) =>
      (
        [
          [33, 24, 0],
          [14, 33, 3],
          [52, 35, 1],
          [30, 45, 4],
          [12, 57, 2],
          [51, 58, 5],
        ] as const
      )
        .map(([x, y, turn], i) => {
          const on = ease(t * 6 - turn, 0, 1);
          return (
            (on > 0.02
              ? G(turf(0, 0.6, 12.5 * on, "#a9d06f", 1.6, 0.12, 6 * on, i + 2), `translate(${x} ${y})`)
              : "") + tuft(x, y + 2.4, 0.86, 1, [C.grassD, C.grassD, C.grass, C.grass, C.grassL])
          );
        })
        .join(""),
  ],
  "paint.scatter": [
    "grass",
    (t) =>
      many(L(1, 9, t), (i, _, grow) => {
        const [x, y, k] = (
          [
            [32, 31, "white"],
            [14, 17, "pink"],
            [50, 46, "yellow"],
            [15, 46, "white"],
            [49, 17, "white"],
            [32, 52, "pink"],
            [32, 12, "yellow"],
            [10, 32, "yellow"],
            [54, 31, "pink"],
          ] as const
        )[i];
        return flower(x, y, 9.4 * grow, { elev: 86, turn: i * 23, ...kinds[k] });
      }),
  ],
};

/** 一颗骰子，落地的地方冒出小树和小屋 */
export const dice = icon(
  "dice",
  O(32, 55, 25, C.grass, 6) +
    g(
      "d1",
      G(
        P("M-7 0V-9L0-15L7-9V0Z", C.cream) +
          P("M-9.5-8L0-16.500L9.5-8L7.5-6L0-12.500L-7.5-6Z", "#e08a63") +
          B(-2, -5, 4, 5, 1.4, C.trunk),
        "translate(15 52)",
      ),
    ) +
    g("d2", S("M51 54V44", C.trunk, 3) + O(51, 39, 8, C.grassD) + O(49.5, 37, 5.5, C.grass)) +
    g(
      "d3",
      G(
        B(-14, -14, 28, 28, 7.5, "#e8dcc0") +
          B(-14, -15.5, 28, 27, 7.5, "#fffaea") +
          [
            [-6.5, -8],
            [6.5, -8],
            [0, -1.5],
            [-6.5, 5],
            [6.5, 5],
          ]
            .map(([x, y], i) => O(x, y, 2.7, i === 2 ? C.pinkD : C.grassD))
            .join(""),
        "translate(32 27) rotate(-12)",
      ),
    ),
);
