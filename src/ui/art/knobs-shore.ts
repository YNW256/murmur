/** 水边的小图：水纹、白边、瀑布、汀步，还有四座桥各自的样子 */
import { B, C, G, L, O, P, R, S, clip, f, many, mix, spin } from "./kit";
import { masonry } from "./knobs-build";
import { lantern, slope } from "./knobs-long";
import { grey, stoneFace } from "./knobs-wall";
import * as p from "./parts";
import { air, dusk, lake, night, on, show, showStone, whole, type Parts, type Pt, type Rule } from "./stage";

const { K } = p;
const only = (id: string) => new RegExp(`^${id}$`);
const BRIDGE = only("arch-bridge"),
  STONE = only("stone-bridge"),
  ROOFED = only("covered-bridge"),
  FALL = only("cascade");
const water = (y = 50) =>
  P(`M-2 ${y}Q32 ${y - 3} 66 ${y}V68H-2Z`, K.water) +
  S(`M8 ${y + 7}q4-2.500 8 0t8 0M40 ${y + 9}q4-2.500 8 0t8 0`, K.waterL, 2);

/* ---------- 木拱桥 ---------- */
/** rise 拱多高，rail 扶手多高，bar 扶手多粗，posts 中间几根立柱，pile 木桩多粗，loose 木板铺得多随意 */
const wooden = (
  o: { rise?: number; rail?: number; bar?: number; posts?: number; pile?: number; loose?: number } = {},
): Parts => {
  const { rise = 13, rail = 12, bar = 3.2, posts = 3, pile = 4.4, loose = 0 } = o,
    top = (x: number) => 44 - (1 - ((x - 32) / 28) ** 2) * rise,
    curve = (d: number, a = 4, b = 60) =>
      `M${a} ${f(top(a) + d)}Q32 ${f(2 * (top(32) + d) - (top(a) + d + top(b) + d) / 2)} ${b} ${f(top(b) + d)}`;
  return [
    ["water", water()],
    [
      "pile",
      [9, 55]
        .map(
          (x) =>
            B(x - pile / 2, top(x) + 1, pile, 58 - top(x), Math.min(2, pile * 0.3), K.woodD) +
            S(`M${x - pile} 57q${pile} 2.400 ${pile * 2} 0`, K.waterL, 1.6),
        )
        .join(""),
    ],
    [
      "deck",
      S(curve(4), K.woodD, 3) +
        many(11, (i) => {
          const x = 6 + i * 5.2;
          return spin(
            B(x - 2.5, top(x) - 1.5 + (R(i + 3) - 0.5) * loose * 3, 4.9, 5, 1.1, i % 2 ? K.woodL : K.wood),
            (R(i + 9) - 0.5) * loose * 46,
            x,
            top(x) + 1,
          );
        }),
    ],
    [
      "post",
      many(posts, (i, _, g) => {
        const n = Math.ceil(posts),
          x = L(9, 55, (i + 1) / (n + 1));
        return S(`M${f(x)} ${f(top(x) - rail * g)}V${f(top(x))}`, K.wood, 3);
      }),
    ],
    [
      "rail",
      [9, 55].map((x) => B(x - 2.4, top(x) - rail - 2.4, 4.8, rail + 5, 1.4, K.wood)).join("") +
        S(curve(-rail, 9, 55), K.woodL, bar),
    ],
  ];
};

/* ---------- 石拱桥 ---------- */
/** rise 拱多高，hole 桥洞半宽，wall 护栏多高，n 几块拱石，rough 石头多不齐 */
const stoned = (
  o: { rise?: number; hole?: number; wall?: number; n?: number; rough?: number } = {},
): Parts => {
  const { rise = 15, hole = 14, wall = 6, n = 9, rough = 0 } = o,
    y0 = 40,
    apex = y0 - rise,
    top = (d: number) => `M1 ${f(y0 + d)}Q32 ${f(2 * (apex + d) - (y0 + d))} 63 ${f(y0 + d)}`,
    high = 56 - apex - 7,
    ring = (k: number, r = 0): Pt => {
      const a = Math.PI * k;
      return [32 - Math.cos(a) * (hole + r), 56 - Math.sin(a) * (Math.min(high, hole * 1.02) + r)];
    },
    arch = `M${f(32 - hole)} 60V56A${f(hole)} ${f(Math.min(high, hole * 1.02))} 0 0 1 ${f(32 + hole)} 56V60Z`;
  return [
    ["water", water(52)],
    [
      "body",
      rough > 0
        ? P(`${top(0)}V58H1Z`, K.stoneX) +
          clip(
            `${top(0)}V58H1Z`,
            many(6, (j) =>
              many(9, (i) => {
                const q = i * 5 + j * 11,
                  w = 7.6 * (1 + (R(q) - 0.5) * rough * 0.9),
                  h = 6 * (1 + (R(q + 3) - 0.5) * rough * 0.8);
                return spin(
                  B(
                    i * 8 - (j % 2) * 4 + (R(q + 7) - 0.5) * rough * 3,
                    52 - j * 6.6 + (R(q + 8) - 0.5) * rough * 3,
                    w,
                    h,
                    1.4,
                    grey(q),
                  ),
                  (R(q + 5) - 0.5) * rough * 26,
                  i * 8,
                  52 - j * 6.6,
                );
              }),
            ),
          )
        : masonry(`${top(0)}V58H1Z`, 0, apex - 2, 66, 62 - apex, 8.4, 5.6),
    ],
    ["hole", P(arch, mix(K.waterD, "#3a5560", 0.45)) + clip(arch, B(0, 50, 64, 12, 0, K.water))],
    [
      "ring",
      many(Math.max(3, n), (i) => {
        const m = Math.max(3, n),
          a = i / m + 0.008,
          b = Math.min(1, (i + 1) / m) - 0.008;
        return b <= a
          ? ""
          : stoneFace(
              [ring(a), ring(a, 6.4), ring((a + b) / 2, 6.8), ring(b, 6.4), ring(b)],
              mix(grey(i + 3), K.stoneL, 0.35),
              i,
              1.3,
            );
      }),
    ],
    [
      "wall",
      wall > 0.4
        ? S(top(-wall * 0.5), K.stoneD, wall) + S(top(-wall), K.stoneL, 3.6)
        : S(top(0), K.stoneL, 3.2),
    ],
  ];
};

/* ---------- 廊桥 ---------- */
/** arc 桥面拱多高，rail 扶手多高，roof 屋顶一坡多高 */
const roofed = (o: { arc?: number; rail?: number; roof?: number; h?: number } = {}): Parts => {
  const { arc = 0, rail = 8, roof = 15, h = 24 } = o,
    top = (x: number) => 48 - (1 - ((x - 32) / 30) ** 2) * arc,
    e = 48 - arc - h,
    curve = (d: number, a: number, b: number) =>
      `M${a} ${f(top(a) + d)}Q32 ${f(2 * (top(32) + d) - top(a) - d)} ${b} ${f(top(b) + d)}`;
  return [
    ["water", water(54)],
    [
      "post",
      [7, 23.6, 40.4, 57]
        .map((x) => B(x - 2, e, 4, 60 - e, 1, K.wood) + B(x + 0.4, e, 1.6, 60 - e, 0.8, K.woodD, 0.6))
        .join(""),
    ],
    [
      "rail",
      rail > 0.6
        ? many(9, (_, k) => {
            const x = L(6, 58, k);
            return S(`M${f(x)} ${f(top(x) - rail)}V${f(top(x))}`, K.wood, 1.7);
          }) + S(curve(-rail, 3, 61), K.woodL, 2.8)
        : "",
    ],
    ["deck", S(curve(2.4, 1, 63), K.woodD, 5.4) + S(curve(1, 1, 63), K.woodL, 2.4)],
    ["roof", slope(0, 64, e + 1, roof)],
  ];
};

/* ---------- 瀑布 ---------- */
/** 从侧面看：水从坎上冲出去，out 冲多远 */
const plunge = (out: number) => {
  const x = 22 + out;
  return (
    P("M-2-12H20Q25-10 24 14V68H-2Z", K.stoneD) +
    P("M-2-12H16Q18 6 14 24T17 68H-2Z", K.stone) +
    P("M-2 2H20L24 8H-2Z", K.stoneL) +
    P(`M-2 1H20Q${f(L(24, x, 0.75))} 1 ${f(x + 5)} 55H${f(x - 5)}Q${f(L(21, x, 0.5))} 14 19 8H-2Z`, K.water) +
    S(`M-2 3H20Q${f(L(24, x, 0.7))} 4 ${f(x + 1)} 52`, K.foam, 2) +
    S(`M8 6.500H19Q${f(L(22, x, 0.6))} 10 ${f(x - 2.4)} 52`, K.waterL, 1.6) +
    P("M16 56Q40 52 66 56V68H16Z", K.waterD) +
    S("M30 62q4-2.500 8 0t8 0", K.waterL, 2) +
    [
      [-6, 55, 4.4],
      [6, 55, 4.8],
      [0, 53.5, 5.4],
      [11, 57, 3],
      [-11, 57, 3],
    ]
      .map(([d, y, r]) => O(x + d, y, r, K.foam, r * 0.8))
      .join("")
  );
};
/** 凑近看瀑布脚下：n 团水花，每团 s 大 */
const splash = (n: number, s: number) =>
  P("M-2-10H66V46H-2Z", K.water) +
  S("M6-6V44M15-6V44M25-6V44M34-6V44M44-6V44M54-6V44", K.waterL, 3) +
  S("M20-6V42M39-6V42M58-6V42", K.foam, 2.4) +
  P("M-2 42Q32 38 66 42V68H-2Z", K.waterD) +
  S("M4 60q4-2.500 8 0t8 0M42 62q4-2.500 8 0t8 0", K.waterL, 2.2) +
  many(n, (i, _, g) => {
    const [x, y, r] = [
      [32, 43, 7.6],
      [14, 45, 7],
      [50, 44, 7.2],
      [23, 48, 6],
      [41, 49, 6.2],
      [4, 48, 6],
      [60, 48, 6],
      [32, 52, 5.4],
      [16, 54, 5],
      [49, 54, 5],
    ][i % 10];
    return (
      O(x, y + 1.6, r * s * g, K.waterL, r * 0.84 * s * g) +
      O(x - 0.6, y, r * 0.92 * s * g, K.foam, r * 0.74 * s * g)
    );
  });

/** 一道水波 */
const wave = (x: number, y: number, k: number, c: string = K.waterL) =>
  S(
    `M${f(x - 8 * k)} ${f(y)}q${f(4 * k)} ${f(-3.4 * k)} ${f(8 * k)} 0t${f(8 * k)} 0`,
    c,
    2.8 * Math.min(1, k + 0.2),
  );
const SURF = [/^stream$/, /^pond$/, /^cascade$/];
export const shore: Rule[] = [
  ...SURF.flatMap((id): Rule[] => [
    [
      /^水纹$/,
      lake(
        (t) =>
          B(0, 0, 64, 64, 0, K.water) +
          many(L(0.7, 11, t), (i, _, g) => {
            const [x, y] = [
              [30, 33],
              [14, 14],
              [48, 50],
              [49, 17],
              [14, 52],
              [32, 6],
              [55, 34],
              [9, 32],
              [31, 60],
              [30, 21],
              [32, 45],
            ][i];
            return wave(x, y, g, i % 3 ? K.waterL : K.foam);
          }),
      ),
      id,
    ],
    [
      /^白边$/,
      air((t) => {
        /* 凑近看一段岸：草、一条土、贴着岸的那道白 */
        const edge = (d: number) =>
          `M-2 ${f(40 + d)}Q12 ${f(30 + d)} 24 ${f(33 + d)}T46 ${f(20 + d)}T66 ${f(10 + d)}`;
        return (
          B(0, 0, 64, 64, 0, C.grass) +
          P("M-2-2H40Q24 14-2 16Z", C.grassL, 0.6) +
          S(edge(0), C.soilL, 11) +
          P(`${edge(3)}V68H-2Z`, K.water) +
          S(edge(4 + t * 3), K.foam, L(0.5, 8.4, t)) +
          (t > 0.3 ? S(edge(13 + t * 4), K.foam, 1.8, (t - 0.3) * 0.9) : "") +
          wave(44, 48, 0.9) +
          wave(18, 56, 0.8)
        );
      }),
      id,
    ],
  ]),
  [
    /^水里的石头$/,
    lake((t) =>
      many(L(0.6, 8, t), (i, _, g) => {
        const [x, y, r] = [
            [31, 31, 9],
            [13, 45, 8],
            [50, 47, 8.4],
            [14, 16, 7.6],
            [49, 14, 8],
            [33, 56, 7],
            [33, 7, 6.4],
            [57, 31, 6],
          ][i],
          k = r * g;
        return (
          O(x, y + k * 0.3, k * 1.36, K.foam, k * 0.94, 0.8) +
          O(x, y + k * 0.34, k * 1.2, K.waterD, k * 0.8) +
          p.slab(x, y, k, k * 0.72, i)
        );
      }),
    ),
    /^stream$/,
  ],
  [
    /^缺口多大$/,
    lake((t) => {
      /* 一片大浮叶，切开一角 */
      const a = (L(4, 96, t) * Math.PI) / 360,
        turn = -0.5,
        at = (q: number, r: number, dy = 0) =>
          `${f(32 + Math.cos(turn + q) * r)} ${f(33 + dy + Math.sin(turn + q) * r * 0.86)}`,
        pad = (r: number, c: string, dy = 0) =>
          P(`M32 ${33 + dy}L${at(a, r, dy)}A${r} ${f(r * 0.86)} 0 1 1 ${at(-a, r, dy)}Z`, c);
      return (
        pad(27, mix(C.grass, C.grassX, 0.6), 2.4) +
        pad(27, "#7cb35c") +
        pad(22, C.grass) +
        many(8, (i) => {
          const q = L(a + 0.25, Math.PI * 2 - a - 0.25, i / 7);
          return S(`M32 33L${at(q, 20)}`, C.grassL, 2, 0.85);
        })
      );
    }),
    /^lily$/,
  ],
  /* 瀑布 */
  [/^往前冲多远$/, air((t) => plunge(L(2, 30, t))), FALL],
  [/^几团水花$/, air((t) => splash(L(0.6, 10, t), 1)), FALL],
  [/^水花多大$/, air((t) => splash(5, L(0.4, 1.9, t))), FALL],
  /* 汀步：站在水里的 */
  [
    /^左右错开$/,
    lake((t) =>
      many(4, (i) =>
        p.slab(32 + (i % 2 ? 13 : -13) * t, 7 + i * 17, 12, 7, i, K.stone, (i % 2 ? 1 : -1) * t * 8),
      ),
    ),
    /^ford-stones$/,
  ],
  [
    /^大小差多少$/,
    lake((t) =>
      many(5, (i) => {
        const k = 1 + [0.62, -0.5, 0.3, -0.62, 0.5][i] * t;
        return p.slab([18, 45, 21, 48, 26][i], [11, 17, 33, 40, 54][i], 10.6 * k, 7 * k, i);
      }),
    ),
    /^ford-stones$/,
  ],
  [
    /^露出多高$/,
    air((t) => {
      const h = L(2, 27, t);
      return (
        [17, 47]
          .map(
            (x, i) =>
              p.rock(x, 58, 26, 58 - 44 + h, i > 0, 0.8, i + 2) +
              S(`M${x - 15} 46q4-2.500 8 0M${x + 7} 46q4-2.500 8 0`, K.foam, 2),
          )
          .join("") +
        P("M-2 46Q32 43 66 46V68H-2Z", K.water, 0.92) +
        S("M-2 46Q32 43 66 46", K.foam, 1.8) +
        wave(32, 55, 0.8)
      );
    }),
    /^ford-stones$/,
  ],
  /* 木拱桥 */
  [/^拱多高$/, air((t) => show(wooden({ rise: L(0, 25, t), rail: 10 }), "deck", "water")), BRIDGE],
  [/^扶手多高$/, air((t) => show(wooden({ rail: L(4, 22, t) }), "rail", "post", "water")), BRIDGE],
  [/^扶手多粗$/, air((t) => show(wooden({ bar: L(1.8, 8.4, t) }), "rail", "water")), BRIDGE],
  [/^中间几根立柱$/, air((_, v) => show(wooden({ posts: v, rail: 16, rise: 11 }), "post", "water")), BRIDGE],
  [/^木桩多粗$/, air((t) => show(wooden({ pile: L(2.6, 12, t) }), "pile", "water")), BRIDGE],
  /* 石拱桥 */
  [
    /^拱多高$/,
    air((t) => showStone(stoned({ rise: L(3, 28, t), hole: 13 }), "body", "ring", "water", "hole")),
    STONE,
  ],
  [
    /^桥洞多宽$/,
    air((t) => showStone(stoned({ hole: L(7, 22, t), rise: 19 }), "hole", "ring", "water")),
    STONE,
  ],
  [
    /^拱石几块$/,
    air((_, v) => showStone(stoned({ n: v, hole: 17, rise: 20, wall: 4 }), "ring", "water", "hole")),
    STONE,
  ],
  [
    /^护栏多高$/,
    air((t) => showStone(stoned({ wall: L(0, 17, t), rise: 10, hole: 12 }), "wall", "water")),
    STONE,
  ],
  [
    /^石头多不齐$/,
    air((t) => showStone(stoned({ rough: 0.01 + t * 1.3, hole: 13, wall: 4 }), "body", "water", "hole")),
    STONE,
  ],
  /* 廊桥 */
  [
    /^拱多高$/,
    air((t) => show(roofed({ arc: L(0, 15, t), h: 21, roof: 12 }), "deck", "rail", "water")),
    ROOFED,
  ],
  [/^扶手多高$/, air((t) => show(roofed({ rail: L(0, 18, t) }), "rail", "water")), ROOFED],
  [/^屋顶多陡$/, air((t) => show(roofed({ roof: L(6, 27, t), h: 20 }), "roof", "water")), ROOFED],
  [
    /^挂一盏灯$/,
    night(
      (t) =>
        dusk(whole(roofed({ h: 27, roof: 13 })), 0.5) +
        on(t, O(32, 32, 19, K.glow, 19, 0.24 * t) + G(lantern(0, 0), "translate(32 24) scale(1.2)")),
    ),
    ROOFED,
  ],
  /* 木板小桥：底下是水 */
  [
    /^板缝多宽$/,
    lake((t) => {
      const w = L(10.6, 5.6, t);
      return (
        S("M14-4V68M50-4V68", K.woodD, 4) +
        many(6, (i) => p.board(6, 0.8 + i * 10.8, 52, w, i % 2 ? K.wood : "#c58f60"))
      );
    }),
    /^plank-bridge$/,
  ],
  [
    /^铺得多随意$/,
    lake(
      (t) =>
        S("M14-4V68M50-4V68", K.woodD, 4) +
        many(6, (i) => {
          const cut = (R(i + 2) - 0.5) * t * 9;
          return spin(
            p.board(7 - cut, 1 + i * 10.6, 50 + cut * 1.4, 9, i % 2 ? K.wood : "#c58f60"),
            (R(i + 7) - 0.5) * t * 24,
            32,
            5 + i * 10.6,
          );
        }),
    ),
    /^(plank|arch)-bridge$/,
  ],
];
