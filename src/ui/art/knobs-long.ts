/** 一笔画出来的长条房子的小图：长屋、长廊、花架长廊、廊桥 */
import { B, C, G, L, O, P, S, clip, f, flower, inside, kinds, land, leaf, many, mix } from "./kit";
import * as p from "./parts";
import {
  H,
  dusk,
  mute,
  night,
  on,
  paper,
  pg,
  show,
  sky,
  stick,
  whole,
  type Parts,
  type Pick,
  type Pt,
  type Rule,
} from "./stage";

const { K } = p;
/** 长条屋顶的正面那一坡，檐在 e，高 h */
export const slope = (x0: number, x1: number, e: number, h: number, straw = false) => {
  const d = `M${f(x0)} ${f(e)}L${f(x0 + 4)} ${f(e - h)}H${f(x1 - 4)}L${f(x1)} ${f(e)}Z`,
    n = Math.round((x1 - x0) / 7);
  if (straw) {
    const s = `M${f(x0 - 1)} ${f(e + 2)}C${f(x0 - 1)} ${f(e - h * 0.6)} ${f(x0 + 2)} ${f(e - h - 1)} ${f(x0 + 8)} ${f(e - h - 1)}H${f(x1 - 8)}C${f(x1 - 2)} ${f(e - h - 1)} ${f(x1 + 1)} ${f(e - h * 0.6)} ${f(x1 + 1)} ${f(e + 2)}${many(
      n * 2,
      (i) => {
        const w = (x1 - x0 + 2) / (n * 2);
        return `q${f(-w / 2)} ${i % 2 ? 2.4 : 1.4} ${f(-w)} 0`;
      },
    )}Z`;
    return (
      P(s, H.straw) +
      clip(
        s,
        many(n * 2, (i, k) =>
          S(
            `M${f(L(x0 + 7, x1 - 7, k))} ${f(e - h)}Q${f(L(x0 + 2, x1 - 2, k))} ${f(e - h * 0.5)} ${f(L(x0, x1, k))} ${f(e + 4)}`,
            i % 2 ? H.strawD : H.strawL,
            1.5,
            0.8,
          ),
        ) + S(`M${f(x0)} ${f(e - h * 0.4)}H${f(x1)}`, H.strawD, 1.6),
      ) +
      many(n, (_, k) => O(L(x0 + 9, x1 - 9, k), e - h - 1, 3.4, H.strawL, 2.3))
    );
  }
  return (
    P(d, K.tileD) +
    clip(
      d,
      [0, 1, 2]
        .map((j) =>
          many(n + 2, (i) =>
            B(
              x0 - 6 + i * 7 + (j % 2) * 3.5,
              e - ((j + 1) * h) / 3 - 3,
              6.5,
              h / 3 + 2.6,
              1.8,
              mix(K.tileL, K.tile, ((i * 5 + j * 3) % 7) / 6),
            ),
          ),
        )
        .join(""),
    ) +
    B(x0 + 2.4, e - h - 1.6, x1 - x0 - 4.8, 3.4, 1.6, K.tileD)
  );
};
export const lantern = (x: number, y: number, k = 1) =>
  O(x, y + 6, 9, K.glow, 9, 0.36 * k) +
  S(`M${x} ${f(y - 2)}V${f(y + 1)}`, "#4a3f45", 1.3) +
  P(`M${x - 4} ${f(y + 3)}L${x} ${f(y)}L${x + 4} ${f(y + 3)}Z`, "#4a3f45") +
  B(x - 3, y + 3, 6, 7.4, 1, "#4a3f45") +
  B(x - 1.9, y + 4, 3.8, 5.2, 0.6, mix("#7d86a0", "#ffe08a", k));
type Run = {
  xs?: number[];
  h?: number;
  stone?: boolean;
  straw?: boolean;
  x0?: number;
  x1?: number;
  roof?: number;
};
/** 长廊：xs 是柱子站在哪 */
export const arcade = (o: Run = {}): Parts => {
  const { xs = [10, 32, 54], h = 27, stone = false, straw = false, x0 = 2, x1 = 62, roof = 17 } = o,
    e = 58 - h,
    post = (x: number, y: number, back: boolean) =>
      stone
        ? B(x - 2.8, e - 1, 5.6, y - e, 1, back ? K.stoneD : K.stone) +
          (back ? "" : B(x + 0.6, e - 1, 2.2, y - e, 0.8, K.stoneD, 0.7)) +
          B(x - 4.4, y - 5, 8.8, 5.6, 1.3, back ? K.stoneX : K.stoneL) +
          B(x - 4, e + 7, 8, 2.8, 1, back ? K.stoneX : K.stoneL)
        : B(x - 2, e - 1, 4, y - e, 1.1, back ? K.woodD : K.wood) +
          (back
            ? ""
            : B(x + 0.4, e - 1, 1.6, y - e, 0.8, K.woodD, 0.6) +
              S(
                `M${f(x - 6)} ${f(e + 0.6)}L${f(x - 1)} ${f(e + 6)}M${f(x + 6)} ${f(e + 0.6)}L${f(x + 1)} ${f(e + 6)}`,
                K.wood,
                2,
              ));
  return [
    ["back", xs.map((x) => post(x + 6, 51, true)).join("")],
    [
      "post",
      (stone
        ? xs
            .slice(1)
            .map((x, i) => {
              const a = xs[i] + 2.6,
                b = x - 2.6,
                r = (b - a) / 2,
                y = e + Math.min(9, r);
              return (
                P(
                  `M${f(a)} ${f(y)}V${f(e - 2)}H${f(b)}V${f(y)}A${f(r)} ${f(Math.min(8, r))} 0 0 0 ${f(a)} ${f(y)}Z`,
                  K.stone,
                ) + S(`M${f(a)} ${f(y)}A${f(r)} ${f(Math.min(8, r))} 0 0 1 ${f(b)} ${f(y)}`, K.stoneL, 2)
              );
            })
            .join("")
        : B(Math.min(...xs) - 5, e - 1, Math.max(...xs) - Math.min(...xs) + 10, 3, 1, K.woodD)) +
        xs.map((x) => post(x, 58, false)).join(""),
    ],
    ["roof", slope(x0, x1, e + 1, roof, straw)],
  ];
};
/** 按间距排柱子，两头排出画面 */
const spaced = (gap: number) => {
  const n = Math.ceil(76 / gap) + 1,
    m = n % 2 ? n : n + 1;
  return Array.from({ length: m }, (_, i) => 32 + (i - (m - 1) / 2) * gap);
};
/** 长屋。wall 是墙的料 */
export const longHouse = (
  o: { h?: number; wall?: string; straw?: boolean; wins?: number; dormer?: number; roof?: number } = {},
): Parts => {
  const { h = 21, wall = "timber", straw = false, wins = 2, dormer = -1, roof = 18 } = o,
    e = 58 - h,
    c = "#8a5a3c",
    win = (x: number, g: number) =>
      G(
        B(x - 4.4, e + 4.4, 8.8, 9.4, 1.4, K.wood) +
          B(x - 3.1, e + 5.7, 6.2, 6.8, 0.8, K.glow) +
          S(`M${x} ${f(e + 5.4)}v7M${x - 3} ${f(e + 9)}h6`, K.wood, 1.1),
        "",
        g,
      ),
    face =
      wall === "stone"
        ? B(5, e, 54, h, 1, K.stoneX) +
          many(Math.ceil(h / 5.4), (j) =>
            many(8, (i) => {
              const a = Math.max(5, 5 + (i - (j % 2) * 0.5) * 7.4),
                b = Math.min(59, 5 + (i + 1 - (j % 2) * 0.5) * 7.4);
              return b - a < 1.5
                ? ""
                : B(
                    a + 0.4,
                    58 - (j + 1) * 5.4 + 0.4,
                    b - a - 0.8,
                    4.6,
                    1.3,
                    mix(K.stoneD, K.stoneL, ((i * 5 + j * 3) % 7) / 6),
                  );
            }),
          )
        : wall === "board"
          ? B(5, e, 54, h, 1, "#c08a5c") + many(10, (i) => S(`M${f(10 + i * 5)} ${f(e)}V58`, K.woodD, 1.1))
          : B(5, e, 54, h, 1, K.wall) +
            S(
              `M6 ${f(e)}V58M58 ${f(e)}V58M22 ${f(e)}V58M42 ${f(e)}V58M6 ${f(e + h * 0.7)}H22M42 ${f(e + h * 0.7)}H58M7 ${f(e + h * 0.7)}L21 ${f(e + 1)}M57 ${f(e + h * 0.7)}L43 ${f(e + 1)}`,
              c,
              2,
            );
  return [
    [
      "wall",
      clip(`M4 ${f(e - 2)}H60V58H4Z`, face) +
        (wall === "stone"
          ? ""
          : B(5, 53, 54, 5, 1, K.stone) +
            many(7, (i) => B(5.4 + i * 7.7, 53.4, 7, 4.2, 1, i % 2 ? K.stoneL : K.stoneD, 0.8))),
    ],
    [
      "door",
      P("M26.600 58V48A5.400 5.400 0 0 1 37.400 48V58Z", K.stoneL) +
        P("M28.200 58V48.400A3.800 3.800 0 0 1 35.800 48.400V58Z", "#9a6238") +
        S("M32 45V58", "#7d4c2c", 1) +
        O(34.4, 52, 0.9, H.gold),
    ],
    ["win", many(wins, (i, _, g) => win([14, 50, 21.5, 42.5][i % 4], g))],
    ["roof", slope(1, 63, e + 1, roof, straw)],
    [
      "dormer",
      on(
        dormer,
        [17, 47]
          .map(
            (x) =>
              B(x - 5.4, e - 11, 10.8, 10, 1, K.wall) +
              B(x - 3.4, e - 9, 6.8, 7, 0.8, K.wood) +
              B(x - 2.3, e - 8, 4.6, 5, 0.6, K.glow) +
              S(`M${x} ${f(e - 8)}v5`, K.wood, 1) +
              pg(
                [
                  [x - 8, e - 10],
                  [x, e - 17.5],
                  [x + 8, e - 10],
                ],
                K.tile,
                2,
              ) +
              pg(
                [
                  [x + 1, e - 10],
                  [x, e - 17.5],
                  [x + 8, e - 10],
                ],
                K.tileD,
                1.6,
              ),
          )
          .join(""),
      ),
    ],
  ];
};
/** 花架长廊：石墩上的木柱，上面一排横条，爬着藤 */
const leafy: Pt[] = [
  [8, 1],
  [22, -1],
  [36, 1],
  [50, -1],
  [60, 1],
  [15, 3],
  [43, 4],
  [29, 4],
  [57, 5],
  [3, 4],
  [48, -6],
  [20, -6],
  [34, -6],
  [62, -5],
];
const wisteria = (x: number, y: number, s: number) =>
  G(
    many(5, (i) => O(i % 2 ? 1.8 : -1.8, i * 3, 3 - i * 0.36, i % 2 ? "#a48fdc" : "#8b74c9", 2.5)) +
      O(0, 0, 3.4, "#b9a6ea", 2.4) +
      O(0, 14.4, 1.3, "#8b74c9", 1.9),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const bower = (
  o: { xs?: number[]; h?: number; thick?: number; leaves?: number; blooms?: number; kind?: string } = {},
): Parts => {
  const { xs = [10, 32, 54], h = 36, thick = 1, leaves = 0.6, blooms = 0, kind = "wisteria" } = o,
    e = 58 - h,
    w = 4.6 * thick,
    foot = (x: number, y: number, back: boolean) =>
      B(x - 4.4, y - 7, 8.8, 7.6, 1.6, back ? K.stoneD : K.stone) +
      B(x - 4.4, y - 7, 8.8, 3, 1.4, back ? K.stone : K.stoneL);
  return [
    [
      "back",
      xs
        .map((x) => stick(x + 7, e - 5, x + 7, 48, w * 0.84, K.woodD, K.wood) + foot(x + 7, 52, true))
        .join("") + stick(-4, e - 6, 70, e - 6, w * 0.8, K.woodD, K.wood),
    ],
    [
      "bar",
      many(12, (i) =>
        stick(-3 + i * 6.4, e - 1, 4 + i * 6.4, e - 8.5, 2.8 * Math.sqrt(thick), "#c99365", "#f1d3a4"),
      ),
    ],
    ["post", xs.map((x) => stick(x, e, x, 54, w) + foot(x, 58.6, false)).join("") + stick(-4, e, 68, e, w)],
    [
      "leaf",
      many(leaves * 14, (i, _, g) => {
        const [x, y] = leafy[i % 14];
        return (
          leaf(x, e + y, 10 * g, 4.4 * g, 100 + ((i * 47) % 90), i % 2 ? C.grass : "#7cb35c", C.grassD) +
          leaf(x, e + y, 10 * g, 4.4 * g, -20 - ((i * 31) % 60), C.grassL, C.grassD)
        );
      }),
    ],
    [
      "bloom",
      many(blooms, (i, _, g) => {
        const x = [21, 43, 10, 54, 32, 3, 61][i % 7],
          y = e + [5, 5, 6, 6, 4, 4, 5][i % 7];
        return kind === "rose" || (kind === "mix" && i % 2)
          ? flower(x, y, 5.6 * g, i % 2 ? kinds.pink : kinds.white) +
              flower(x + 6, y - 4, 4.4 * g, kinds.pink)
          : wisteria(x, y, 1.04 * g);
      }),
    ],
  ];
};
/** 廊桥：桥面下是水，几间一道柱子 */
const covered = (o: { h?: number; every?: number } = {}): Parts => {
  const { h = 24, every = 2 } = o,
    y = 48,
    e = y - h,
    gap = 6.6 * every,
    n = Math.floor(27 / gap),
    xs = Array.from({ length: n * 2 + 1 }, (_, i) => 32 + (i - n) * gap);
  return [
    [
      "water",
      P("M-2 56Q32 53 66 56V68H-2Z", K.water) + S("M8 60q4-2.500 8 0t8 0M40 61q4-2.500 8 0t8 0", K.waterL, 2),
    ],
    [
      "rail",
      many(10, (_, k) => B(L(4.6, 57.6, k), y - 8, 1.8, 8, 0.6, K.wood)) +
        B(3, y - 9.4, 58, 2.6, 1.1, K.woodL),
    ],
    [
      "post",
      xs
        .map((x) => B(x - 2.1, e, 4.2, 60 - e, 1.2, K.wood) + B(x + 0.4, e, 1.7, 60 - e, 0.8, K.woodD, 0.6))
        .join(""),
    ],
    ["deck", B(1, y, 62, 4.4, 1.4, K.wood) + B(1, y, 62, 1.8, 0.9, K.woodL)],
    ["roof", slope(0, 64, e + 1, 16)],
  ];
};
/** 夜里的长廊，隔 every 间挂一盏灯，从左边第一间数起 */
const lit = (every: number) => {
  const xs = Array.from({ length: 9 }, (_, i) => i * 8);
  return (
    dusk(whole(arcade({ xs, h: 32, x0: -6, x1: 70 })), 0.5) +
    many(8, (i) => (i % every ? "" : G(lantern(0, 0), `translate(${i * 8 + 4} 30) scale(.94)`)))
  );
};

export const long: Rule[] = [
  /* 长廊 */
  [/柱子多高/, sky((t) => show(arcade({ h: L(14, 38, t), roof: 14 }), "post", "back")), /arcade/],
  [
    /柱子隔多远/,
    sky((t) => show(arcade({ xs: spaced(L(11, 34, t)), x0: -6, x1: 70 }), "post", "back")),
    /arcade/,
  ],
  [
    /^挂灯/,
    night(
      (t) =>
        dusk(whole(arcade({ h: 32, xs: [6, 23.3, 40.6, 58] })), 0.5) +
        on(t, lantern(14.6, 31) + lantern(32, 31) + lantern(49.4, 31)),
    ),
    /arcade/,
  ],
  [/隔几间一盏灯/, night((_, v) => lit(Math.max(1, Math.round(v))))],
  /* 长屋 */
  [/墙多高/, sky((t) => show(longHouse({ h: L(14, 34, t), roof: 14 }), "wall", "door", "win")), /long-house/],
  [/窗有多密/, sky((t) => show(longHouse({ wins: t * 4, wall: "board", h: 23 }), "win"))],
  [/屋顶小窗/, sky((t) => show(longHouse({ dormer: t, roof: 19, h: 20 }), "dormer"))],
  [
    /^窗板/,
    paper(
      (t) =>
        B(18, 8, 28, 46, 3, K.wood) +
        B(22, 12, 20, 38, 1.6, K.glow) +
        B(22, 12, 20, 12, 1.6, K.glowL) +
        S("M32 12V50M22 31H42", K.wood, 3) +
        on(
          t,
          [3, 48]
            .map(
              (x) =>
                B(x, 9, 13, 44, 2, H.teal) +
                B(x + 8, 9, 5, 44, 1.6, H.tealD, 0.6) +
                many(6, (i) => S(`M${x + 2.6} ${14 + i * 6.8}h7.800`, H.tealL, 2.2)),
            )
            .join(""),
        ),
    ),
  ],
  /* 花架长廊 */
  [/柱子多高/, sky((t) => show(bower({ h: L(19, 45, t) }), "post", "back")), /pergola/],
  [/柱子隔多远/, sky((t) => show(bower({ xs: spaced(L(13, 36, t)) }), "post", "back")), /pergola/],
  [
    /木头多粗/,
    sky((t) => show(bower({ thick: L(0.5, 1.7, t), leaves: 0.4 }), "post", "back", "bar")),
    /pergola/,
  ],
  [/藤叶多密/, sky((t) => show(bower({ leaves: t }), "leaf")), /pergola/],
  [
    /花多不多/,
    sky((t) => mute(whole(bower({ leaves: 0.8 })), 0.4) + bower({ blooms: t * 7, kind: "mix" })[4][1]),
    /pergola/,
  ],
  /* 廊桥 */
  [/柱子多高/, ["sky", (t) => inside(show(covered({ h: L(14, 32, t) }), "post", "water"))], /covered/],
  [
    /几间一道柱子/,
    ["sky", (_, v) => inside(show(covered({ every: Math.max(1, Math.round(v)) }), "post", "water"))],
  ],
];
const pairOf = (a: string, b: string, s = 0.66) =>
  land(44) +
  G(a, `translate(${f(21 - 32 * s)} ${f(46 - 57 * s)}) scale(${s})`) +
  G(b, `translate(${f(43 - 32 * s)} ${f(60 - 57 * s)}) scale(${s})`);
export const longPicks: Pick[] = [
  [
    /柱子的料/,
    {
      mix: sky(() => pairOf(whole(arcade()), whole(arcade({ stone: true })))),
      wood: sky(() => show(arcade({ h: 30, roof: 14 }), "post", "back")),
      stone: sky(() => show(arcade({ h: 30, roof: 14, stone: true }), "post", "back")),
    },
  ],
  [
    /屋顶的料/,
    {
      mix: sky(() => pairOf(whole(arcade()), whole(arcade({ straw: true })))),
      tile: sky(() => show(arcade({ h: 24, roof: 24 }), "roof")),
      straw: sky(() => show(arcade({ h: 24, roof: 24, straw: true }), "roof")),
    },
    /arcade/,
  ],
  [
    /屋顶的料/,
    {
      mix: sky(() => pairOf(whole(longHouse()), whole(longHouse({ straw: true })))),
      tile: sky(() => show(longHouse({ h: 18, roof: 24 }), "roof")),
      straw: sky(() => show(longHouse({ h: 18, roof: 24, straw: true }), "roof")),
    },
    /long-house/,
  ],
  [
    /墙的料/,
    {
      mix: sky(() => pairOf(whole(longHouse()), whole(longHouse({ wall: "stone" })))),
      ...Object.fromEntries(
        ["timber", "stone", "board"].map((k) => [
          k,
          sky(() => show(longHouse({ wall: k, h: 27, roof: 14 }), "wall", "door", "win")),
        ]),
      ),
    },
    /long-house/,
  ],
  [
    /开什么花/,
    Object.fromEntries(
      ["mix", "wisteria", "rose", "none"].map((k) => [
        k,
        sky(
          () =>
            mute(whole(bower({ leaves: 0 })), 0.4) +
            whole(bower({ leaves: 0.7, blooms: k === "none" ? 0 : 5, kind: k }).slice(3)),
        ),
      ]),
    ),
  ],
];
