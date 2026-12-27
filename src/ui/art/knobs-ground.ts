/** 路和石头的小图：每种路画自己的料，说“露出多高”的都切开来从侧面看 */
import { B, C, G, L, O, P, R, S, blade, clamp, f, many, mix, tuft, clip, spin, zoom, inside } from "./kit";
import { boards } from "./bits";
import * as p from "./parts";
import { air, grass, measured, paper, pg, soil, sky, type Pt, type Rule, on } from "./stage";

const { K } = p;
const only = (id: string) => new RegExp(`^${id}$`),
  FLAG = only("flagstones"),
  BRICK = only("brick-path"),
  STEP = only("stepping-stones"),
  GRAVEL = only("gravel"),
  BOARD = only("board-path"),
  CURB = only("curb-stones");

/* ---------- 俯看的几种路面 ---------- */
const PEBBLE = ["#b9b2a6", "#d8cfbd", "#a39c94", "#cbb79c", "#8f8b88", "#e2d8c6"];
/** 一颗小石子 */
const pebble = (x: number, y: number, r: number, i: number, c = PEBBLE[i % 6]) =>
  r < 0.3
    ? ""
    : O(x, y + r * 0.26, r, mix(c, "#5b4a40", 0.42), r * 0.78, 1, (i * 37) % 60) +
      O(x, y, r * 0.96, c, r * 0.74, 1, (i * 37) % 60) +
      O(x - r * 0.24, y - r * 0.24, r * 0.4, mix(c, "#fffaf0", 0.55), r * 0.26);
/** 打散了铺满的点：第 i 个落在哪 */
const strewn = (i: number, cols: number): Pt => {
  const n = cols * cols,
    j = (i * 29) % n,
    c = 64 / cols;
  return [
    ((j % cols) + 0.5 + (R(j + 5) - 0.5) * 0.7) * c,
    (Math.floor(j / cols) + 0.5 + (R(j + 45) - 0.5) * 0.7) * c,
  ];
};
/** 砖路，俯看。gap 缝多宽，tint 颜色差多少，gone 丢了几成，weeds 冒几丛草 */
const paving = (o: { gap?: number; tint?: number; gone?: number; weeds?: number } = {}) => {
  const { gap = 1.4, tint = 0.3, gone = 0, weeds = 0 } = o,
    w = 16,
    h = 9;
  return (
    B(0, 0, 64, 64, 0, "#e6c598") +
    many(8, (j) =>
      many(6, (i) => {
        const q = i * 7 + j * 5,
          x = (i - (j % 2 ? 1 : 0.5)) * w,
          y = j * h - 2,
          k = 1 - clamp(gone * 24 - ((q * 7) % 24) + 0.001),
          c = mix(K.brick, [K.brickL, K.brickD, "#d8b08c", "#9a5a50", "#e0957a", "#b98a78"][q % 6], tint);
        return k <= 0 ? "" : G(p.brick(x + gap / 2, y + gap / 2, w - gap, h - gap - 1, c), "", k);
      }),
    ) +
    many(weeds, (i, _, g) => {
      const [x, y] = [
        [24, 26],
        [40, 44],
        [48, 17],
        [16, 53],
        [32, 62],
        [8, 35],
        [56, 35],
        [32, 8],
      ][i % 8];
      return tuft(x, y + 4, 0.82 * g);
    })
  );
};
/** 路沿：一条土路边上摆一排石头。size 一块多大，mess 摆得多歪 */
const edging = (size: number, mess = 0) =>
  P("M30-4H68V68H30Z", C.soil) +
  many(Math.ceil(70 / (size * 1.72)) + 1, (i) => {
    const y = i * size * 1.72 - 2,
      u = R(i + 4) - 0.5;
    return p.slab(
      29 + u * mess * 15,
      y,
      size * 1.06,
      size * 0.86,
      i,
      i % 2 ? K.stone : K.stoneL,
      u * mess * 80,
    );
  });

/* ---------- 切开来从侧面看 ---------- */
/** 底下是土，上面埋着一排东西：one 画第 i 块，顶在 up 高 */
const section = (
  n: number,
  up: (i: number) => number,
  one: (x: number, y: number, w: number, h: number, i: number) => string,
  gap = 1.6,
  wide = 60,
) =>
  P("M-2 46Q32 45 66 46V68H-2Z", C.soil) +
  many(9, (i) => O(4 + i * 7.4, 56 + (i % 3) * 3, 3.4, C.soilD, 1.4, 0.7)) +
  many(n, (i) => {
    const w = wide / n;
    return one(2 + i * w + gap / 2, 46 - up(i), w - gap, 9 + up(i), i);
  }) +
  /* 前头一条土，盖住埋着的那截 */
  P("M-2 50Q14 47.500 32 50T66 50V68H-2Z", mix(C.soil, C.soilD, 0.22)) +
  [6, 60]
    .map((x) => blade(x - 2, 51, 8, 2.8, -2, C.grassD) + blade(x + 1.6, 51, 9, 2.8, 2, C.grass))
    .join("");
/** 年头：刚铺好是齐齐的一排；越久越歪、越往土里沉，土堆到低的那头，缝里长出草 */
const aged = (t: number, one: (x: number, y: number, w: number, h: number, i: number) => string) =>
  P("M-2 46Q32 45 66 46V68H-2Z", C.soil) +
  many(9, (i) => O(4 + i * 7.4, 58 + (i % 3) * 2.6, 3.4, C.soilD, 1.4, 0.7)) +
  many(2, (i) => {
    const w = 25,
      x = [5, 34][i],
      lean = [11, -8][i] * t;
    return G(
      one(-w / 2, -8, w, 16, i),
      `translate(${f(x + w / 2)} ${f(L(37, [43, 41][i], t))}) rotate(${f(lean)})`,
    );
  }) +
  /* 前头的土：年头久了堆高，压着低的那头 */
  P(
    `M-2 47C8 47 14 ${f(L(47.5, 47, t))} 24 ${f(L(47, 39.5, t))}C31 ${f(L(47, 37, t))} 36 ${f(L(47, 39.5, t))} 42 ${f(L(47, 45, t))}S58 47.500 66 47V68H-2Z`,
    mix(C.soil, C.soilD, 0.22),
  ) +
  many(3 * t, (i, _, g) => tuft([31, 60, 4][i % 3], [45, 50, 51][i % 3], [0.8, 0.7, 0.65][i % 3] * g));
const flag = (x: number, y: number, w: number, h: number, i: number) =>
  B(x, y, w, h, 1.8, i % 2 ? K.stoneD : mix(K.stoneD, K.stone, 0.5)) +
  B(x, y, w, Math.min(4, h * 0.5), 1.8, K.stoneL);
const SIDE: [RegExp, number, (x: number, y: number, w: number, h: number, i: number) => string][] = [
  [FLAG, 4, flag],
  [
    BRICK,
    5,
    (x, y, w, h, i) => B(x, y, w, h, 1.2, i % 2 ? K.brick : K.brickD) + B(x, y, w, 3, 1.2, K.brickL),
  ],
  [STEP, 2, (x, y, w, h, i) => p.rock(x + w / 2, y + h + 2, w * 0.92, h + 2, i > 0, 0.9, i + 3)],
  [
    BOARD,
    3,
    (x, y, w, h) =>
      B(x, y, w, h, 1.4, K.wood) +
      B(x, y, w, 3.4, 1.4, K.woodL) +
      S(`M${f(x + 3)} ${f(y + h * 0.6)}h${f(w - 6)}`, K.woodD, 1.2),
  ],
];
/** 锯下来的一截木头，侧面看：浅的锯口，深的树皮 */
const stump = (x: number, y: number, w: number, h: number) =>
  B(x, y, w, h, 2, K.woodD) +
  O(x + w / 2, y + 2, w / 2, K.woodL, 3) +
  O(x + w / 2, y + 2, w / 4, K.wood, 1.4);
/** 埋在路边的一块石头 */
const kerbstone = (x: number, y: number, w: number, h: number, i: number) =>
  p.rock(x + w / 2, y + h + 2, w * 1.02, h + 2, i % 2 > 0, 0.9, i);

/* ---------- 石头 ---------- */
/** 一块几个大面的石头，从上头看。vary 大小面差多少 */
const facets = (vary: number) => {
  const n = 7,
    cuts = Array.from({ length: n }, (_, i) => 1 + [1.5, -0.72, 0.5, -0.66, 1.2, -0.7, -0.62][i] * vary),
    sum = cuts.reduce((a, b) => a + b, 0),
    at = (k: number, r: number): Pt => {
      const a = -1.9 + k * Math.PI * 2;
      return [32 + Math.cos(a) * r * 27 + (1 - r) * vary * 7, 33 + Math.sin(a) * r * 25 - (1 - r) * vary * 5];
    };
  let k = 0;
  const edge = cuts.map((c) => (k += c / sum));
  return (
    edge
      .map((b, i) => {
        const a = i ? edge[i - 1] : 0,
          mid = -1.9 + ((a + b) / 2) * Math.PI * 2,
          lit = 0.5 - 0.5 * Math.sin(mid + 0.6),
          c = lit > 0.5 ? mix(K.stone, K.stoneL, lit * 2 - 1) : mix(K.stoneX, K.stone, lit * 2);
        return pg([at(a, 1), at(b, 1), at(b, 0.44), at(a, 0.44)], c, 1.4);
      })
      .join("") +
    pg(
      edge.map((b) => at(b, 0.44)),
      "#dcd7ca",
      1.4,
    ) +
    edge
      .map((b) => {
        const [x, y] = at(b, 0.44),
          [u, v] = at(b, 0.98);
        return S(`M${f(x)} ${f(y)}L${f(u)} ${f(v)}`, K.rim, 1.6);
      })
      .join("")
  );
};
/** 一块石板，从上头看。rough 边有多不齐 */
const ragged = (rough: number) => {
  const n = 22,
    q = Array.from({ length: n }, (_, i): Pt => {
      const a = (i / n) * Math.PI * 2,
        r =
          1 +
          (R(i * 3 + 5) - 0.5) * rough * 0.36 +
          (i % 2 ? 1 : -1) * rough * 0.05 +
          Math.sin(a * 3 + 1) * 0.04;
      return [32 + Math.cos(a) * 26 * r, 31 + Math.sin(a) * 22 * r];
    });
  return (
    G(pg(q, K.stoneX, 2.4), "translate(0 4)") +
    pg(q, K.stone, 2.4) +
    G(pg(q, K.stoneL, 2), "translate(5 3.600) scale(.82)") +
    S("M20 26L30 22M36 40L46 36", K.rim, 1.6, 0.8)
  );
};
/** 石头上零星几点青苔 */
const dabs = (n: number) =>
  p.rock(32, 57, 48, 42) +
  many(n, (i, _, g) => {
    const [x, y, r] = [
      [25, 25, 3.4],
      [40, 33, 3],
      [18, 40, 3.2],
      [33, 46, 2.8],
      [47, 45, 3],
      [31, 18, 2.8],
      [24, 50, 2.6],
      [12, 50, 2.8],
      [41, 22, 2.6],
      [40, 51, 2.6],
      [28, 34, 2.8],
      [49, 34, 2.4],
    ][i % 12];
    return O(x, y, r * g, C.grass, r * 0.7 * g) + O(x - 0.7, y - 0.5, r * 0.5 * g, C.grassL, r * 0.34 * g);
  });

const close = (d: (t: number) => string) => paper((t) => inside(d(t)));

export const ground: Rule[] = [
  ...SIDE.map(([id, n, one]): Rule => [/^露出多高$/, air((t) => section(n, () => L(1.6, 27, t), one)), id]),
  ...SIDE.filter(([id]) => id !== STEP).map(([id, , one]): Rule => [/^年头$/, air((t) => aged(t, one)), id]),
  [/^年头$/, air((t) => aged(t, stump)), only("log-path")],
  [/^年头$/, air((t) => aged(t, flag))],
  [
    /^多高$/,
    air((t) =>
      measured(
        section(3, () => L(3, 34, t), kerbstone, 1.6, 52),
        L(43, 12, t),
      ),
    ),
    CURB,
  ],
  [/^高低不平$/, air((t) => section(5, (i) => 9 + [13, -7, 17, -5, 8][i] * t, flag)), FLAG],
  [
    /^一块多大$/,
    grass((t) => {
      /* 围着正中放大，块数自然就少了 */
      const c = 8.6 * (22 / 8.6) ** t,
        band = "M11-10H53V74H11Z",
        n = Math.ceil(36 / c) + 1;
      return (
        P(band, C.soil) +
        clip(
          band,
          many((n * 2 + 1) ** 2, (q) => {
            const i = (q % (n * 2 + 1)) - n,
              j = Math.floor(q / (n * 2 + 1)) - n,
              x = 32 + (i + (j % 2 ? 0.5 : 0)) * c,
              y = 32 + j * c * 0.9,
              s = i * 7 + j * 13 + 900;
            return Math.abs(x - 32) > 21 + c * 0.5 || Math.abs(y - 32) > 36 + c * 0.5
              ? ""
              : p.slab(
                  x,
                  y,
                  c * 0.5,
                  c * 0.43,
                  s,
                  mix(K.stoneD, K.stoneL, 0.35 + R(s) * 0.5),
                  (R(s + 5) - 0.5) * 30,
                );
          }),
        )
      );
    }),
    FLAG,
  ],
  /* 砖路 */
  [/^缝多宽$/, soil((t) => paving({ gap: L(0.6, 3.9, t) })), BRICK],
  [/^颜色差多少$/, soil((t) => paving({ tint: t })), BRICK],
  [/^缝里冒草$/, soil((t) => paving({ weeds: t * 8 })), BRICK],
  [/^丢了几块$/, soil((t) => paving({ gone: t * 0.62 })), BRICK],
  /* 木板路 */
  [/^隔多远$/, soil((t) => boards(6, L(-0.1, 1.5, t))), BOARD],
  [
    /^缺几块$/,
    grass(
      (t) =>
        P("M9-4H55V68H9Z", C.soil) +
        many(7, (i) => {
          const k = 1 - clamp(t * 5 - [4, 1, 5, 0, 3, 2, 6][i]);
          return k <= 0 ? "" : G(p.board(8, i * 9.4 - 0.6, 48, 8.4, i % 2 ? K.wood : "#c58f60"), "", k);
        }),
    ),
    BOARD,
  ],
  /* 碎石路 */
  [
    /^石子多大$/,
    soil((t) => {
      /* 围着正中放大，块数自然就少了 */
      const k = 5.4 * (17 / 5.4) ** t;
      return many(169, (i) => {
        const x = 32 + ((i % 13) - 6 + (Math.floor(i / 13) % 2) * 0.5 + (R(i + 5) - 0.5) * 0.4) * k,
          y = 32 + (Math.floor(i / 13) - 6 + (R(i + 45) - 0.5) * 0.4) * k * 0.92;
        return Math.max(Math.abs(x - 32), Math.abs(y - 32)) > 33 + k * 0.6
          ? ""
          : pebble(x, y, k * 0.5, i * 5 + 1);
      });
    }),
    GRAVEL,
  ],
  [
    /^颜色差多少$/,
    soil((t) =>
      many(36, (i) =>
        pebble(
          ...strewn(i, 6),
          5,
          i,
          mix("#bdb4a6", ["#e8dcc6", "#8b8784", "#d2a988", "#a9a095", "#7f8a92", "#c9bfae"][i % 6], t),
        ),
      ),
    ),
    GRAVEL,
  ],
  [
    /^大石子多不多$/,
    soil(
      (t) =>
        many(42, (i) => pebble(...strewn(i, 7), 2.4, i, "#c9bda9")) +
        many(L(0.7, 9, t), (i, _, g) => {
          const [x, y] = [
            [32, 33],
            [13, 15],
            [50, 48],
            [48, 13],
            [15, 50],
            [32, 9],
            [55, 30],
            [9, 33],
            [33, 56],
          ][i];
          return pebble(x, y, 7.6 * g, i);
        }),
    ),
    GRAVEL,
  ],
  [/^小石子铺多密$/, soil((t) => many(L(7, 64, t), (i, _, g) => pebble(...strewn(i, 8), 4 * g, i))), GRAVEL],
  [
    /^路边稀一些$/,
    soil((t) =>
      many(64, (i) => {
        const [x, y] = strewn(i, 8),
          e = Math.abs(x - 32) / 32;
        return pebble(x, y, 4 * (1 - clamp((e * 1.5 + R(i + 9) * 0.5 - 0.62) * t * 2.2)), i);
      }),
    ),
    GRAVEL,
  ],
  [
    /^冒几丛草$/,
    soil(
      (t) =>
        many(49, (i) => pebble(...strewn(i, 7), 3.8, i)) +
        many(t * 7, (i, _, g) => {
          const [x, y] = [
            [32, 40],
            [15, 24],
            [49, 26],
            [17, 58],
            [48, 58],
            [32, 17],
            [58, 42],
          ][i];
          return tuft(x, y, 1.05 * g);
        }),
    ),
    GRAVEL,
  ],
  [
    /^埋得多深$/,
    air(
      (t) =>
        [16, 33, 50]
          .map((x, i) => {
            const y = L(47, 62, t) + [0, 1.5, -1][i];
            return (
              O(x, y - 7, 8.6, mix(PEBBLE[i + 1], "#5b4a40", 0.42), 9.4) +
              O(x, y - 8, 8.6, PEBBLE[i + 1], 9) +
              O(x - 2.4, y - 11.5, 3.6, mix(PEBBLE[i + 1], "#fffaf0", 0.55), 2.6)
            );
          })
          .join("") +
        P("M-2 48Q14 45.500 32 48T66 47V68H-2Z", C.soil) +
        many(8, (i) => O(5 + i * 8, 57 + (i % 3) * 3, 3.2, C.soilD, 1.4, 0.7)),
    ),
    GRAVEL,
  ],
  /* 泥土路、踏脚石 */
  [/^石头多大$/, grass((t) => edging(L(4, 12.5, t))), CURB],
  [/^摆得多歪$/, grass((t) => edging(8, t)), CURB],
  [/^边有多不齐$/, grass((t) => ragged(t)), STEP],
  [/^边有多不齐$/, paper((t) => ragged(t)), only("flat-stone")],
  /* 石头 */
  [/^大小面的差别$/, paper((t) => facets(t * 0.8)), only("boulder")],
  [/^零星几点$/, sky((t) => dabs(L(0.6, 12, t))), only("mossy-stone")],
  [/^(多方|多圆)$/, paper((t) => blockOf(t)), only("boulder")],
  /* 石台阶 */
  [/^几级$/, sky((_, v) => stair({ n: v, h: 8, w: 32 })), only("stone-steps")],
  [/^每级多高$/, sky((t) => stair({ h: L(3, 14, t), n: 3 })), only("stone-steps")],
  [/^每级多深$/, sky((t) => stair({ deep: L(0.45, 2.3, t), n: 3, w: 26, h: 8 })), only("stone-steps")],
  [/^往上收窄$/, sky((t) => stair({ taper: t * 0.86, w: 36, deep: 0.9 })), only("stone-steps")],
  /* 踏脚石一块块转过去；泥土路中间露不露土 */
  [
    /^摆得多歪$/,
    grass((t) =>
      many(4, (i) =>
        p.slab(32 + [2, -3, 3, -2][i] * t, 7 + i * 17, 12, 5.6, i, K.stone, [34, -46, 26, -38][i] * t),
      ),
    ),
    STEP,
  ],
  [
    /^中间露土$/,
    grass(
      (t) =>
        on(
          t,
          B(17, -4, 30, 72, 0, C.soil) +
            many(5, (i) => O(24 + (i % 3) * 8, 6 + i * 13, 3.4, C.soilD, 1.5, 0.7)),
        ) +
        [15, 49]
          .map((x) => many(6, (i) => p.slab(x, 4 + i * 11.4, 6.2, 5.2, i, i % 2 ? K.stone : K.stoneL)))
          .join(""),
    ),
    CURB,
  ],
  [
    /^大小差多少$/,
    grass((t) =>
      many(5, (i) => {
        const k = 1 + [0.62, -0.5, 0.3, -0.62, 0.5][i] * t;
        return p.slab([18, 45, 21, 48, 26][i], [11, 17, 33, 40, 54][i], 10.6 * k, 7.4 * k, i);
      }),
    ),
    /^(stepping-stones|curb-stones|flagstones)$/,
  ],
  /* 土路：两边的石头越来越断，留几颗大的 */
  [
    /^断开多少$/,
    grass(
      (t) =>
        B(17, -4, 30, 72, 0, C.soil) +
        [15, 49]
          .map((x, side) =>
            many(6, (i) => {
              const k = clamp((1 - t) * 7.4 - ((i * 5 + side * 2) % 6) + 0.4);
              return k <= 0
                ? ""
                : p.slab(x, 4 + i * 11.4, 6.2 * k, 5.2 * k, i + side * 3, i % 2 ? K.stone : K.stoneL);
            }),
          )
          .join(""),
    ),
    CURB,
  ],
  /* 埋在土里的扁石头，从一块也没有到好几块 */
  [
    /^埋着的扁石$/,
    grass(
      (t) =>
        P("M12-4Q8 32 14 68H50Q56 30 51-4Z", C.soil) +
        many(Math.round(t * 5), (i, _, g) =>
          p.slab(
            [24, 41, 30, 21, 43][i],
            [50, 36, 22, 9, 62][i],
            [9, 7, 8, 6, 6][i] * g,
            [5.4, 4.4, 5, 4, 3.6][i] * g,
            i,
          ),
        ),
    ),
    CURB,
  ],
  [
    /^车轮印$/,
    grass(
      (t) =>
        P("M12-4Q8 32 14 68H50Q56 30 51-4Z", C.soil) +
        [22, 42].map((x) => S(`M${x}-4Q${x - 3} 32 ${x + 1} 68`, C.soilD, L(0.6, 6.4, t), 0.75)).join(""),
    ),
    CURB,
  ],
  [
    /^细沙粒$/,
    grass(
      (t) =>
        P("M12-4Q8 32 14 68H50Q56 30 51-4Z", C.soil) +
        many(Math.round(t * 26), (i) => {
          const [x, y] = strewn(i, 6);
          return O(15 + x * 0.53, y, 1.2 + R(i + 3) * 1.3, i % 4 ? "#fbe9c8" : C.soilD, 1 + R(i + 3) * 0.8);
        }),
    ),
    CURB,
  ],
  [
    /^顶上几笔深浅$/,
    grass((t) => {
      const face = "M8 34Q8 14 30 11Q54 10 57 30Q58 50 34 54Q10 54 8 34Z";
      return (
        G(P(face, K.stoneD), "translate(0 3)") +
        P(face, K.stone) +
        clip(
          face,
          many(L(0, 4, t), (i, _, g) => {
            const [x, y, r] = [
              [22, 24, 13],
              [45, 40, 14],
              [43, 18, 9],
              [20, 46, 10],
            ][i % 4];
            return O(x, y, r * g, i % 2 ? mix(K.stone, K.stoneD, 0.45) : K.stoneL, r * 0.7 * g);
          }),
        )
      );
    }),
    STEP,
  ],
  /* 苔石 */
  [/^往下淌多长$/, close((t) => fringe(5, L(0, 48, t))), only("mossy-stone")],
  [/^边上的圆齿$/, close((t) => fringe(L(2.6, 12, t), 14)), only("mossy-stone")],
  [/^(多方|多圆)$/, paper((t) => blockOf(1 - t)), only("stone-pile")],
];
/** 一块石头，k 是 0 时圆滚滚、1 时方方正正：轮廓从圆慢慢变成一只斜着看的方块 */
function blockOf(k: number) {
  const hex: Pt[] = [
      [9, 24],
      [21, 12],
      [55, 12],
      [55, 42],
      [42, 55],
      [9, 55],
    ],
    c: Pt = [32, 33.5],
    n = 60,
    /* 从正中往 a 方向走，碰到方块的边是多远 */
    reach = (a: number) => {
      const [u, v] = [Math.cos(a), Math.sin(a)];
      let far = 60;
      hex.forEach(([x0, y0], i) => {
        const [x1, y1] = hex[(i + 1) % 6],
          [ex, ey] = [x1 - x0, y1 - y0],
          d = u * ey - v * ex,
          t = ((x0 - c[0]) * ey - (y0 - c[1]) * ex) / d;
        if (t > 0) far = Math.min(far, t);
      });
      return far;
    },
    rim = Array.from({ length: n }, (_, i): Pt => {
      const a = (i / n) * Math.PI * 2,
        r = L(25.5, reach(a), k);
      return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    }),
    d = `M${rim.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`,
    b = 1 - k,
    /* 三个面在 J 碰头，圆的时候棱是弯的 */
    J: Pt = [L(41, 42, k), L(27, 24, k)],
    edge = `M-4 ${f(L(27, 24, k))}Q${f(L(22, 26, k))} ${f(24 + b * 14)} ${f(J[0])} ${f(J[1])}Q${f(L(50, 48.5, k))} ${f(L(21, 18, k))} ${f(L(62, 58, k))} ${f(L(4, 9, k))}`,
    drop = `M${f(J[0])} ${f(J[1])}Q${f(42 + b * 6)} ${f(L(42, 40, k))} ${f(L(34, 42, k))} 60`;
  return (
    P(d, K.stone) +
    clip(
      d,
      P(
        `${drop}H70V-4H${f(L(62, 58, k))}V${f(L(4, 9, k))}Q${f(L(50, 48.5, k))} ${f(L(21, 18, k))} ${f(J[0])} ${f(J[1])}Z`,
        K.stoneD,
      ) +
        P(`${edge}V-6H-4Z`, K.stoneL) +
        S(edge, K.rim, 1.8) +
        S(drop, K.rim, 1.8),
    )
  );
}
/** 石台阶，从左前方斜着看。w 一级多宽，n 几级，h 每级多高，deep 每级多深，taper 越往上越窄，skew 摆得多歪 */
export function stair(
  o: { w?: number; n?: number; h?: number; deep?: number; taper?: number; skew?: number } = {},
) {
  const { w = 30, n = 4, h = 9, deep = 1, taper = 0, skew = 0 } = o,
    m = Math.ceil(n - 1e-6),
    dx = 5.4 * deep,
    dy = 4.2 * deep,
    x0 = 32 - (w + dx * n) / 2,
    /* 级数多了整个收一收 */
    fit = Math.min(1, 53 / ((h + dy) * n), 58 / (w + dx * n));
  return zoom(
    many(m, (a) => {
      const i = m - 1 - a,
        g = clamp(n - i),
        q = w * (1 - (taper * i) / Math.max(1, m)),
        x = x0 + dx * i + (w - q) / 2,
        y = 59 - (h + dy) * i,
        floor = (k: number) => 59 - dy * k;
      return G(
        spin(
          pg(
            [
              [x + q, floor(i)],
              [x + q, y - h],
              [x + q + dx, y - h - dy],
              [x + q + dx, floor(i + 1)],
            ],
            i % 2 ? K.stoneX : mix(K.stoneX, K.stoneD, 0.35),
            1,
          ) +
            B(x, y - h, q, h, 1, i % 2 ? mix(K.stoneD, K.stone, 0.4) : K.stoneD) +
            pg(
              [
                [x, y - h],
                [x + dx, y - h - dy],
                [x + q + dx, y - h - dy],
                [x + q, y - h],
              ],
              K.stoneL,
              1.6,
            ),
          [0, 5, -7, 6][i % 4] * skew,
          x + q / 2,
          y,
        ),
        "",
        g,
      );
    }),
    fit,
    32,
    59,
  );
}
/** 凑近看苔的下沿：一排圆齿，r 一个多大，long 往下淌多长 */
const fringe = (r: number, long: number) => {
  const n = Math.ceil(76 / (r * 1.7));
  return (
    B(0, 0, 64, 64, 0, K.stoneD) +
    P("M0 0H40L30 64H0Z", K.stone) +
    S("M40 0L30 64", K.rim, 2) +
    many(2, (j) => {
      const c = j ? "#93c55f" : "#6ea457";
      return (
        B(-2, -2, 68, j ? 20 : 24, 0, c) +
        many(n, (i) => {
          const x = (i - 0.4 + (j ? 0.5 : 0)) * r * 1.7,
            d = (j ? 16 : 21) + long * (0.25 + R(i * 3 + j * 7 + 1) * 0.75) * (j ? 0.72 : 1);
          return B(x - r, 0, r * 2, d + r * 0.7, r, c);
        })
      );
    }) +
    many(7, (i) => O(6 + i * 9, 7 + (i % 3) * 4, 3.2, "#c0dc74", 2.2))
  );
};
