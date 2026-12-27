/**
 * 界面的颜色跟着钟点走。这里只管“几点该是什么颜色”，不碰网页，所以测试里不开浏览器也能查。
 *
 * 每个关键时刻只手调十来样：纸、书脊、墨、强调、主色……别的（格子、槽、虚线、淡字）都从它们里面兑出来，
 * 所以一天里哪一刻都是一套，不会有哪样落在后面。颜色在 OKLab 里兑，中间不发灰。
 */
import { spline } from "../engine/sky/spline";

export type Lab = [l: number, a: number, b: number];
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
  rgbOf = (hex: string) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
export const lab = (hex: string): Lab => {
  const [r, g, b] = rgbOf(hex),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
export const hexOf = ([L, A, B]: Lab) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3,
    m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3,
    s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return (
    "#" +
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
      .map((v) =>
        Math.round(255 * gam(Math.min(1, Math.max(0, v))))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
export const blend = (a: Lab, b: Lab, k: number): Lab => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
/** 看上去有多亮，0 到 1；两样放在一起分得清几倍 */
export const bright = (hex: string) => {
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [bright(a), bright(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

type Key = {
  h: number;
  /** 纸，从上到下 */ paper: string;
  paper2: string;
  /** 书脊，从上到下：上头是天顶的颜色，底下是天边的 */ spine: string;
  spine2: string;
  /** 这一刻的味道。格子、槽、虚线、底纹都是往纸里兑它 */ tint: string;
  /** 正文、图标的墨。只管白天那一套，夜里另有一套亮的 */ ink: string;
  strong: string;
  /** 选中的 */ pick: string;
  /** 滑块、开关。只管白天那一套，和墨一样，夜里另有一个亮的 */ main: string;
  /** 小提示、主要按钮，上面压白字 */ solid: string;
  /** 改过的标记 */ petal: string;
  /** 小图的天空底 */ tile: string;
};
const NIGHT: Omit<Key, "h"> = {
  paper: "#2b4096",
  paper2: "#243684",
  spine: "#1a2a70",
  spine2: "#22388c",
  tint: "#a9bcff",
  ink: "#1b2350",
  strong: "#2b3a86",
  pick: "#ffdd85",
  main: "#6a48c4",
  solid: "#5b76dc",
  petal: "#ff9fc4",
  tile: "#5f7cc8",
};
export const KEYS: Key[] = [
  { h: 0, ...NIGHT },
  { h: 4.2, ...NIGHT },
  {
    /* 天刚要亮：蓝里透紫 */
    h: 4.8,
    paper: "#6a6fc0",
    paper2: "#7f78c4",
    spine: "#4c58ae",
    spine2: "#7a72c2",
    tint: "#d9ccff",
    ink: "#1e1f4a",
    strong: "#2f2f78",
    pick: "#ffd3a6",
    main: "#7a48cc",
    solid: "#6a62c8",
    petal: "#ffa3c0",
    tile: "#a9b0e6",
  },
  {
    h: 5.4,
    paper: "#f8f4ff",
    paper2: "#fdeef0",
    spine: "#d6d8f8",
    spine2: "#f8dde2",
    tint: "#c4a8ee",
    ink: "#3f3c68",
    strong: "#665aa6",
    pick: "#ffc9b8",
    main: "#c08fe0",
    solid: "#7c6cc0",
    petal: "#ff8fb0",
    tile: "#dcdcf6",
  },
  {
    h: 6.4,
    paper: "#fffbfb",
    paper2: "#fff1ec",
    spine: "#e4e2f8",
    spine2: "#fcdfdc",
    tint: "#f59fb4",
    ink: "#4b4262",
    strong: "#7d5c94",
    pick: "#ffc4b4",
    main: "#f08fa8",
    solid: "#a0709c",
    petal: "#a98ae0",
    tile: "#dfe6f4",
  },
  {
    /* 粉到绿不能直接兑，中间是褐的：先绕到蜜色，再到嫩绿 */
    h: 7.3,
    paper: "#fffdf8",
    paper2: "#fff6e6",
    spine: "#dfeaf6",
    spine2: "#fdecd2",
    tint: "#f7c27e",
    ink: "#4c463f",
    strong: "#84705a",
    pick: "#ffd690",
    main: "#f5b04e",
    solid: "#a8865a",
    petal: "#ff94a8",
    tile: "#dbeaf0",
  },
  {
    h: 8,
    paper: "#fefef8",
    paper2: "#fbf9e6",
    spine: "#d9edf2",
    spine2: "#f7f1d0",
    tint: "#cdd07c",
    ink: "#414d3c",
    strong: "#667e54",
    pick: "#ffde80",
    main: "#b4c64a",
    solid: "#7a9258",
    petal: "#ff9aae",
    tile: "#d6ebe8",
  },
  {
    h: 8.6,
    paper: "#fefefa",
    paper2: "#f6f8ea",
    spine: "#d4edf0",
    spine2: "#f1f3d6",
    tint: "#9fd0a4",
    ink: "#36503f",
    strong: "#4c8064",
    pick: "#ffe07a",
    main: "#6fbd7c",
    solid: "#4f9474",
    petal: "#ff9fb3",
    tile: "#d3ebe4",
  },
  {
    h: 11.5,
    paper: "#fcfeff",
    paper2: "#eef8fc",
    spine: "#c9e8f8",
    spine2: "#def4ee",
    tint: "#6cc0e4",
    ink: "#28475a",
    strong: "#2f7396",
    pick: "#ffe06b",
    main: "#57bd8c",
    solid: "#3a89ae",
    petal: "#ff9fb3",
    tile: "#cfe9f0",
  },
  {
    h: 14.6,
    paper: "#fefefb",
    paper2: "#fbf7e8",
    spine: "#cfe8f0",
    spine2: "#f7eecd",
    tint: "#a5c98c",
    ink: "#3a4d42",
    strong: "#4a7d74",
    pick: "#ffd862",
    main: "#77ba6c",
    solid: "#4c8f88",
    petal: "#ff9fa8",
    tile: "#d6eadf",
  },
  {
    h: 16.8,
    paper: "#fffcf2",
    paper2: "#fff0d2",
    spine: "#d6e4ee",
    spine2: "#ffe3ab",
    tint: "#f3b65a",
    ink: "#54453a",
    strong: "#8d6440",
    pick: "#ffc850",
    main: "#eda244",
    solid: "#a87848",
    petal: "#f58a9a",
    tile: "#dfe8e4",
  },
  {
    h: 18,
    paper: "#fff9f2",
    paper2: "#ffe6d2",
    spine: "#ddd3ee",
    spine2: "#ffcfa4",
    tint: "#f79a70",
    ink: "#55364a",
    strong: "#94506a",
    pick: "#ffab84",
    main: "#f1835f",
    solid: "#b06070",
    petal: "#b582dc",
    tile: "#f4dccc",
  },
  {
    /* 天边还烧着，头顶已经蓝了 */
    h: 18.75,
    paper: "#f8e2ec",
    paper2: "#f8c9c4",
    spine: "#b9abe6",
    spine2: "#f7b0a4",
    tint: "#dc7f9e",
    ink: "#3c2452",
    strong: "#743c78",
    pick: "#ffa892",
    main: "#d4648c",
    solid: "#94528c",
    petal: "#8f7be6",
    tile: "#d8c0e0",
  },
  {
    h: 19.15,
    paper: "#8f82cc",
    paper2: "#a47cc0",
    spine: "#6058b4",
    spine2: "#9a6cb8",
    tint: "#cdbcff",
    ink: "#1f1846",
    strong: "#33245e",
    pick: "#ffc096",
    main: "#a03394",
    solid: "#6a5cc4",
    petal: "#ff9fc4",
    tile: "#8f8ad2",
  },
  {
    h: 19.6,
    paper: "#3a4099",
    paper2: "#403c96",
    spine: "#24297a",
    spine2: "#3a3690",
    tint: "#b4bcff",
    ink: "#1b1c4c",
    strong: "#2a2c74",
    pick: "#ffd58c",
    main: "#8a2f96",
    solid: "#5f6cd8",
    petal: "#ff9fc4",
    tile: "#6a78c6",
  },
  { h: 20.6, ...NIGHT },
  { h: 24, ...NIGHT },
];
const NAMES = Object.keys(NIGHT) as (keyof typeof NIGHT)[],
  runs = Object.fromEntries(
    NAMES.map((n) => {
      const [l, a, b] = [0, 1, 2].map((i) => spline(KEYS, (k) => lab(k[n])[i]));
      return [n, (h: number): Lab => [l(h), a(h), b(h)]];
    }),
  ) as Record<(typeof NAMES)[number], (h: number) => Lab>;

/** 夜里那一套亮的墨 */
const PALE = { ink: lab("#f1f4ff"), strong: lab("#dde6ff"), main: lab("#94b6ff") },
  BLACK = lab("#0c0d2a"),
  WHITE = lab("#ffffff"),
  GRASS = lab("#a9cf76"),
  SOIL = lab("#f3d7ae"),
  DIM = lab("#2f5f96");
/** 纸暗到这个份上，墨就该翻成亮的了：这一点上，深字和白字一样清楚 */
export const TURN = 0.19;
const dimmer = (h: number, a: "paper" | "spine", b: "paper2" | "spine2") =>
  bright(hexOf(blend(runs[a](h), runs[b](h), 0.5))) < TURN;
/** 纸和书脊深浅不一样，各翻各的 */
export const isDark = (h: number) => dimmer(h, "paper", "paper2"),
  isDeep = (h: number) => dimmer(h, "spine", "spine2");

export type Token =
  | "paper"
  | "paper2"
  | "field"
  | "track"
  | "line"
  | "off"
  | "card"
  | "photo"
  | "ink"
  | "soft"
  | "mute"
  | "strong"
  | "spine"
  | "spine2"
  | "spineInk"
  | "spineHi"
  | "spineDim"
  | "bar"
  | "barInk"
  | "pick"
  | "pickL"
  | "on"
  | "main"
  | "mainD"
  | "onMain"
  | "solid"
  | "solidHi"
  | "onSolid"
  | "petal"
  | "petalD"
  | "petalL"
  | "petalInk"
  | "tile"
  | "t-sky"
  | "t-grass"
  | "t-soil"
  | "t-paper"
  | "motif";
export type Palette = Record<Token, Lab>;
/** 几点钟是哪一套。flip、deep：纸上的、书脊上的墨翻过去几成，0 是深字，1 是亮字；翻的那一下由 theme.ts 慢慢走 */
export const paletteAt = (h: number, flip = +isDark(h), deep = +isDeep(h)): Palette => {
  const k = Object.fromEntries(NAMES.map((n) => [n, runs[n](h)])) as Record<(typeof NAMES)[number], Lab>,
    { paper, paper2, spine, spine2, tint, pick, solid, petal, tile } = k,
    main = blend(k.main, PALE.main, flip),
    /* 底子落在半明半暗的那一会儿，淡字、带颜色的字都往墨上靠，不然看不清 */
    middling = (c: Lab) => 1 - Math.min(1, Math.max(0, Math.abs(c[0] - 0.6) - 0.08) / 0.24),
    mid = middling(paper),
    inkOn = (bg: Lab, q: number) =>
      blend(blend(k.ink, BLACK, 0.75 * middling(bg)), blend(PALE.ink, WHITE, middling(bg)), q),
    /* 正文不用最深的墨：往纸里让一点，看着软，字还清楚。底子半明半暗的时候不让 */
    full = inkOn(paper, flip),
    ink = blend(paper, full, 0.84 + 0.16 * mid),
    strongOn = (bg: Lab, q: number) =>
      blend(blend(k.strong, inkOn(bg, 0), middling(bg)), blend(PALE.strong, WHITE, middling(bg)), q),
    strong = strongOn(paper, flip),
    middle = blend(spine, spine2, 0.4),
    night = Math.min(1, Math.max(0, (0.66 - paper[0]) / 0.26)),
    into = (c: Lab, q: number) => blend(paper, c, q);
  return {
    paper,
    paper2,
    field: into(tint, 0.13),
    track: into(tint, 0.3),
    line: into(tint, 0.46),
    off: into(full, 0.24),
    card: blend(WHITE, tint, 0.03),
    /* 预设的照片衬纸：夜里不能是一张张白的 */
    photo: blend(WHITE, into(tint, 0.24), night),
    ink,
    soft: into(full, 0.66 + 0.24 * mid),
    mute: into(full, 0.42 + 0.2 * mid),
    strong,
    spine,
    spine2,
    spineInk: blend(strongOn(middle, deep), inkOn(middle, deep), 0.2),
    spineHi: blend(spine, paper, 0.55),
    spineDim: blend(spine, blend(k.strong, PALE.strong, deep), 0.4),
    bar: paper,
    barInk: into(full, 0.86 + 0.12 * mid),
    pick,
    pickL: into(blend(pick, tint, night), (0.42 - 0.12 * night) * (1 - 0.6 * mid)),
    on: k.ink,
    main,
    mainD: blend(main, k.ink, 0.22 * (1 - flip)),
    onMain: blend(WHITE, k.ink, flip),
    solid,
    solidHi: blend(solid, WHITE, 0.14),
    onSolid: WHITE,
    petal,
    petalD: blend(petal, k.ink, 0.22),
    petalL: into(petal, 0.28),
    petalInk: blend(petal, ink, 0.6 + 0.36 * mid),
    tile,
    "t-sky": tile,
    "t-grass": blend(GRASS, DIM, 0.34 * night),
    "t-soil": blend(SOIL, DIM, 0.34 * night),
    "t-paper": into(tint, 0.13),
    /* 比纸深一截的颜色，画的时候只铺薄薄一层（style.css 的 .motifs）：纸上深下浅，它都跟着，哪一刻都一样淡 */
    motif: into(tint, Math.min(1.3, 0.2 / Math.max(0.1, Math.abs(paper[0] - tint[0])))),
  };
};
