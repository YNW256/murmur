/**
 * 小图里的树。一种树一个样子，都拆成几件（树干、树冠、花、果……），哪根滑块就让哪件留本色。
 * 树冠用几个大圆鼓包连成一片：暗的垫底，亮的靠左上，上头再散几片明确的叶子。缩到 56px 时鼓包还在，叶子不糊。
 */
import { B, C, G, L, O, P, R, S, clamp, clip, ease, f, flower, leaf, many, mix } from "./kit";
import { K } from "./parts";
import { H, pg, whole, type Parts, type Pt } from "./stage";

/** 亮、中、暗、最暗 */
export type Tone = readonly [light: string, mid: string, dark: string, deep: string];
export const PINE: Tone = ["#aed189", "#74af74", "#4a8867", "#35705a"],
  GREEN: Tone = ["#b6d76b", "#8cbe5e", "#5fa05c", "#3f7f5d"],
  SPRING: Tone = ["#d3e58a", "#abd06a", "#7db35c", "#56925a"],
  GOLD: Tone = ["#fbdc8a", "#f0bc58", "#d79a48", "#b57a3e"],
  RUST: Tone = ["#f3a878", "#df7f52", "#bd5f42", "#984a3c"],
  GINKGO: Tone = ["#ffe58a", "#f7ca50", "#e0a83e", "#bd8734"],
  MAPLE: Tone = ["#f6a06a", "#e5704a", "#c65041", "#9c3f3c"],
  CHERRY: Tone = ["#ffe3e6", "#fac3cd", "#ee9fb0", "#d57f95"],
  OAK: Tone = ["#bccd70", "#8fae5c", "#638b56", "#456f50"],
  VIOLET: Tone = ["#dccff6", "#b3a0e0", "#8776c2", "#6656a0"];
export const blend = (a: Tone, b: Tone, k: number): Tone => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
  mix(a[3], b[3], k),
];
/** 明暗拉开多少：0 几乎一个色，1 里头很暗 */
export const contrast = (c: Tone, k: number): Tone => {
  const flat = mix(c[1], c[0], 0.3);
  return [
    mix(flat, c[0], clamp(k * 1.2)),
    mix(flat, c[1], clamp(k * 1.2)),
    mix(flat, mix(c[2], c[3], clamp(k * 1.4 - 0.7)), clamp(k * 1.5)),
    mix(mix(flat, c[2], 0.35), mix(c[3], "#24463f", 0.3), clamp(k)),
  ];
};

/* ---------- 树干 ---------- */
/** 直的树干：脚下撑开，往上收。(x, y) 是脚，h 高，w 半宽 */
export const bole = (x: number, y: number, h: number, w: number, lean = 0) => {
  const t = x + lean,
    /* 越粗的，脚下撑开得越少，不然像一座山 */
    q = w * L(2.1, 1.45, clamp((w - 3) / 6)),
    d = (k: number) =>
      `M${f(L(x, x - q, k))} ${f(y)}Q${f(L(x + lean * 0.2, x - w * 1.02, k))} ${f(y - Math.min(4, h * 0.3))} ${f(L(x + lean * 0.5, x - w * 0.8 + lean * 0.5, k))} ${f(y - h * 0.5)}L${f(L(t, t - w * 0.62, k))} ${f(y - h)}H${f(t + w * 0.62)}L${f(x + w * 0.8 + lean * 0.5)} ${f(y - h * 0.5)}Q${f(x + w * 1.02)} ${f(y - Math.min(4, h * 0.3))} ${f(x + q)} ${f(y)}Q${f(x)} ${f(y + 1.6)} ${f(L(x, x - q, k))} ${f(y)}Z`;
  return P(d(1), K.wood) + P(d(-0.14), K.woodD, 0.7);
};

/** 一条粗细会变的带子：at 是中线，w 是半宽 */
export const ribbon = (at: (s: number) => Pt, w: (s: number) => number, c: string, a = 1, n = 9) => {
  const side = (q: number): Pt[] =>
      Array.from({ length: n + 1 }, (_, i): Pt => {
        const s = i / n,
          [x, y] = at(s),
          [x0, y0] = at(Math.max(0, s - 0.02)),
          [x1, y1] = at(Math.min(1, s + 0.02)),
          l = Math.hypot(x1 - x0, y1 - y0) || 1,
          k = w(s) * q;
        return [x - ((y1 - y0) / l) * k, y + ((x1 - x0) / l) * k];
      }),
    line = (p: Pt[]) =>
      p
        .slice(1, -1)
        .map(([x, y], i) => {
          const [u, v] = p[i + 2];
          return `Q${f(x)} ${f(y)} ${f((x + u) / 2)} ${f((y + v) / 2)}`;
        })
        .join("") + `L${f(p[n][0])} ${f(p[n][1])}`,
    l = side(1),
    r = side(-1).reverse();
  return P(`M${f(l[0][0])} ${f(l[0][1])}${line(l)}L${f(r[0][0])} ${f(r[0][1])}${line(r)}Z`, c, a);
};

/**
 * 一片弯着的长叶，从侧面看：从 (x, y) 朝 a0 度长出去，走到尖上再转 turn 度。
 * c、d 是上下两半的颜色，rib 是中间那道浅叶脉
 */
export const bent = (
  x: number,
  y: number,
  len: number,
  w: number,
  a0: number,
  turn: number,
  c: string,
  d: string,
  rib = true,
) => {
  if (len < 1) return "";
  const n = 14,
    p: Pt[] = [[x, y]],
    dir = (s: number) => ((a0 + turn * s ** 1.4) * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const a = dir((i + 0.5) / n);
    p.push([p[i][0] + (Math.cos(a) * len) / n, p[i][1] + (Math.sin(a) * len) / n]);
  }
  const side = (q: number) =>
      p.map(([u, v], i): Pt => {
        const s = i / n,
          a = dir(s),
          k = w * Math.sin(Math.PI * Math.min(1, s ** 0.8 * 0.985 + 0.01)) ** 0.75 * q;
        return [u - Math.sin(a) * k, v + Math.cos(a) * k];
      }),
    line = (q: Pt[]) => q.map(([u, v]) => `${f(u)} ${f(v)}`).join("L");
  return (
    P(`M${line([...side(1), ...side(-1).reverse()])}Z`, c) +
    P(`M${line([...side(1), ...p.slice().reverse()])}Z`, d) +
    (rib ? S(`M${line(p.slice(1, 12))}`, mix(c, "#fffbd8", 0.42), Math.max(0.9, w * 0.2)) : "")
  );
};

/* ---------- 树冠 ---------- */
type Lump = [x: number, y: number, r: number];
/** 大圆鼓包：最暗的一层在下头和两边，亮的在左上 */
const LUMPS: [tone: 0 | 1 | 2 | 3, at: Lump[]][] = [
  [
    3,
    [
      [-0.64, 0.24, 0.42],
      [0.64, 0.24, 0.43],
      [-0.24, 0.42, 0.42],
      [0.28, 0.42, 0.43],
    ],
  ],
  [
    2,
    [
      [0, 0.04, 0.76],
      [-0.56, -0.1, 0.43],
      [0.56, -0.1, 0.43],
      [0.24, -0.46, 0.48],
      [-0.26, -0.46, 0.48],
    ],
  ],
  [
    1,
    [
      [-0.14, -0.12, 0.56],
      [-0.55, -0.14, 0.34],
      [0.2, -0.5, 0.36],
      [-0.27, -0.5, 0.4],
    ],
  ],
  [
    0,
    [
      [-0.32, -0.46, 0.3],
      [-0.04, -0.6, 0.21],
      [-0.55, -0.2, 0.19],
    ],
  ],
];
/** 树冠上散着的几片叶子：[位置, 朝哪, 哪种色] */
const LEAVES: [x: number, y: number, deg: number, tone: 0 | 1 | 2][] = [
  [0.5, 0.1, 40, 1],
  [0.08, 0.3, 100, 1],
  [-0.36, 0.22, 140, 0],
  [0.5, -0.32, -10, 0],
  [0.06, -0.1, 60, 0],
  [-0.62, 0.02, 160, 0],
  [0.24, 0.56, 80, 2],
];
/** 圆叶：短短胖胖的一片 */
const spoon = (x: number, y: number, l: number, deg: number, c: string, d: string) =>
  leaf(x, y, l, l * 0.4, deg, c, d, false);
export const canopy = (
  x: number,
  y: number,
  r: number,
  c: Tone | ((u: number, v: number) => Tone) = GREEN,
  o: { flat?: number; leaves?: number; size?: number; wide?: number } = {},
) => {
  const { flat = 1, leaves = 7, size = 1, wide = 1 } = o,
    of = typeof c === "function" ? c : () => c;
  return r < 0.5
    ? ""
    : LUMPS.map(([t, at]) =>
        at
          .map(([u, v, q]) =>
            O(x + u * r * wide, y + v * r * flat, q * r * Math.sqrt(wide), of(u, v)[t], q * r * flat),
          )
          .join(""),
      ).join("") +
        many(leaves, (i, _, g) => {
          const [u, v, a, t] = LEAVES[i % 7];
          return spoon(
            x + u * r * wide,
            y + v * r * flat,
            r * 0.36 * size * g,
            a,
            of(u, v)[t],
            of(u, v)[t + 1],
          );
        });
};

/* ---------- 圆冠的几种：圆冠树、花树、果树、秋树 ---------- */
export type Round = {
  trunk?: number;
  thick?: number;
  r?: number;
  flat?: number;
  c?: Tone | ((u: number, v: number) => Tone);
  deco?: "flower" | "fruit";
  n?: number;
  leaves?: number;
  size?: number;
  /** 花和果子多大 */ big?: number;
};
/** 花和果子挂在哪 */
const SPOTS: Pt[] = [
  [-0.34, -0.3],
  [0.42, 0.02],
  [0.02, 0.3],
  [-0.62, 0.2],
  [0.24, -0.6],
  [0.72, -0.24],
  [-0.24, 0.62],
  [0.52, 0.5],
  [-0.6, -0.36],
  [0.04, -0.12],
  [-0.2, -0.76],
  [0.36, -0.28],
];
export const fruitAt = (x: number, y: number, r: number, c = "#e8674f") =>
  r < 0.3
    ? ""
    : O(x, y, r, mix(c, "#7a2f3a", 0.3)) +
      O(x - r * 0.1, y - r * 0.12, r * 0.86, c) +
      O(x - r * 0.36, y - r * 0.38, r * 0.28, "#ffd0b8", r * 0.22);
export const roundTree = (o: Round = {}): Parts => {
  const {
      trunk = 15,
      thick = 1,
      r = 19,
      flat = 1,
      c = GREEN,
      deco,
      n = 5,
      leaves = 7,
      size = 1,
      big = 1,
    } = o,
    y = 57 - trunk - r * flat * 0.66,
    q = big * Math.sqrt(r / 19);
  return [
    ["trunk", bole(32, 57, trunk + r * flat * 0.5, 3.5 * thick)],
    ["crown", canopy(32, y, r, c, { flat, leaves, size })],
    [
      "deco",
      deco
        ? many(n, (i, _, g) => {
            const [u, v] = SPOTS[i % 12],
              a = 32 + u * r,
              b = y + v * r * flat;
            return deco === "fruit" ? fruitAt(a, b, 3.3 * g * q) : flower(a, b, 4.5 * g * q, { elev: 80 });
          })
        : "",
    ],
  ];
};
/** 一整棵圆冠树，脚站在 (32, 57)：别处要用树的都用它 */
export const roundish = (o: Round = {}) => whole(roundTree(o));

/* ---------- 一团一团的：樱树、银杏、枫树 ---------- */
/** 一团叶子：五个鼓包，三层深浅 */
export const puff = (x: number, y: number, r: number, c: Tone) =>
  r < 0.4
    ? ""
    : (
        [
          [
            3,
            [
              [-0.5, 0.26, 0.5],
              [0.5, 0.26, 0.5],
              [0, 0.3, 0.6],
            ],
          ],
          [
            2,
            [
              [0, -0.04, 0.8],
              [-0.54, 0.04, 0.46],
              [0.54, 0.04, 0.46],
              [0.2, -0.42, 0.5],
              [-0.24, -0.42, 0.5],
            ],
          ],
          [
            1,
            [
              [-0.14, -0.16, 0.6],
              [-0.5, 0, 0.34],
              [0.2, -0.46, 0.34],
            ],
          ],
          [
            0,
            [
              [-0.28, -0.42, 0.34],
              [0.02, -0.56, 0.2],
            ],
          ],
        ] as [0 | 1 | 2 | 3, Lump[]][]
      )
        .map(([t, at]) => at.map(([u, v, q]) => O(x + u * r, y + v * r, q * r, c[t], q * r * 0.94)).join(""))
        .join("");
/** 樱花：五片花瓣，瓣尖一个小缺口 */
export const cherryAt = (x: number, y: number, r: number, turn = 0) =>
  r < 0.5
    ? ""
    : G(
        many(5, (i) =>
          G(
            P("M0-1C-11-5-13-18-5-23.500L0-19L5-23.500C13-18 11-5 0-1Z", i % 2 ? "#fbc3ce" : "#fdd2da") +
              P("M0-2C-5-6-4-11 0-15C4-11 5-6 0-2Z", "#f08fa6", 0.5),
            `rotate(${i * 72})`,
          ),
        ) +
          many(5, (i) =>
            G(S("M0-3V-9.500", "#e58aa0", 1.4) + O(0, -10, 1.6, "#fbe08a"), `rotate(${i * 72 + 36})`),
          ) +
          O(0, 0, 3.4, "#e58aa0"),
        `translate(${f(x)} ${f(y)}) rotate(${turn}) scale(${f(r / 23)})`,
      );
/** 一片银杏叶，绿的从边上开始变黄 */
export const fanLeaf = (x: number, y: number, s: number, deg: number, k: number) => {
  const d =
      "M0 0C-9-6-24-11-25-24C-19-27-16-30-9-31C-6-33-3-32-1.500-30L0-21L1.500-30C3-32 6-33 9-31C16-30 19-27 25-24C24-11 9-6 0 0Z",
    out = mix("#8dbd5e", "#fbd35a", ease(k, 0, 0.62)),
    inn = mix("#7cb35c", "#f2bf45", ease(k, 0.35, 1));
  return G(
    S("M0 0Q1 12 7 21", mix("#7da552", "#d9a63f", k), 3) +
      P(d, out) +
      G(P(d, inn), "scale(.7)") +
      [-52, -30, -10, 10, 30, 52]
        .map((a) => G(S("M0-7V-24", mix("#c4dc74", "#ffedaa", k), 1.5, 0.85), `rotate(${a})`))
        .join(""),
    `translate(${f(x)} ${f(y)}) rotate(${deg}) scale(${f(s)})`,
  );
};
/** 一片枫叶，五个尖，柄在下头 */
export const mapleLeaf = (x: number, y: number, s: number, deg: number, c = MAPLE[1]) =>
  G(
    S("M0 5V15", mix(c, "#7a3b32", 0.3), 1.9) +
      P(
        "M0 8L-6 8.600L-5 4.400L-12.500 4L-10-.500L-13-6L-6.800-5L-6.400-9L-3-6.400L0-14L3-6.400L6.400-9L6.800-5L13-6L10-.500L12.500 4L5 4.400L6 8.600Z",
        c,
      ) +
      P("M0 8V-14L3-6.400L6.400-9L6.800-5L13-6L10-.500L12.500 4L5 4.400L6 8.600Z", mix(c, "#7a3040", 0.2)) +
      S("M0 9V-7M0 4L-8-2M0 4L8-2", mix(c, "#ffe2b8", 0.45), 1.2),
    `translate(${f(x)} ${f(y)}) rotate(${deg}) scale(${f(s)})`,
  );
/** 几团各在哪，先来的在前头 */
const CLOUDS: Lump[] = [
  [0, -10, 1.12],
  [-15, 1, 1],
  [15, 1, 1],
  [1, 3, 0.94],
  [-9, -8.5, 0.86],
  [10, -8, 0.88],
  [-22, 6, 0.62],
  [22.5, 6, 0.62],
  [-7, 7, 0.66],
  [8, 7.5, 0.66],
];
export type Clouds = {
  trunk?: number;
  thick?: number;
  n?: number;
  r?: number;
  wide?: number;
  c?: Tone | ((i: number) => Tone);
  mark?: "cherry" | "fan" | "maple";
  marks?: number;
};
export const cloudTree = (o: Clouds = {}): Parts => {
  const { trunk = 15, thick = 1, n = 6, r = 11, wide = 1, c = CHERRY, mark, marks = 4 } = o,
    y = 57 - trunk - 8,
    of = typeof c === "function" ? c : () => c,
    at = (i: number): Lump => {
      const [u, v, q] = CLOUDS[i % 10];
      return [32 + u * wide, y + v, r * q];
    },
    /* 先画靠后的：高的、小的在后 */
    order = [6, 7, 0, 4, 5, 1, 2, 8, 9, 3];
  return [
    [
      "trunk",
      S(
        [1, 2, 4, 5]
          .map((i) => {
            const [a, b] = at(i);
            return `M32 ${f(y + 13)}Q${f(L(32, a, 0.62))} ${f(L(y + 13, b, 0.42))} ${f(a)} ${f(b)}`;
          })
          .join(""),
        K.woodD,
        3 * Math.sqrt(thick),
      ) + bole(32, 57, trunk + 16, 3.4 * thick),
    ],
    [
      "crown",
      order
        .map((i) => {
          const g = clamp(n - i),
            [a, b, q] = at(i);
          return g > 0.02 ? puff(a, b, q * L(0.35, 1, g), of(i)) : "";
        })
        .join(""),
    ],
    [
      "mark",
      mark
        ? many(marks, (i, _, g) => {
            const [u, v] = [
                [-15, 0],
                [13, 3],
                [2, -11],
                [0, 6],
                [-7, -15],
                [20, -3],
                [-20, 7],
                [9, -8],
                [-6, -4],
                [9, 10],
                [-12, 9],
                [16, -9],
              ][i % 12] as Pt,
              x = 32 + u * wide,
              z = y + v;
            return mark === "cherry"
              ? cherryAt(x, z, 4.8 * g, i * 40)
              : mark === "fan"
                ? fanLeaf(x, z + 3, 0.17 * g, i * 50 - 60, 1)
                : mapleLeaf(x, z, 0.36 * g, i * 50 - 60, i % 2 ? MAPLE[0] : "#ffc27d");
          })
        : "",
    ],
  ];
};

/* ---------- 分层树 ---------- */
/** 一把叶伞：上头几个鼓包，下边齐一点，垂着几片叶尖 */
const umbrella = (x: number, y: number, r: number, fat: number, c: Tone, seed = 0) =>
  r < 0.6
    ? ""
    : many(5, (i) => {
        const u = (i - 2) / 2.3;
        return spoon(x + u * r * 0.9, y - fat * 0.1, r * 0.42, 90 - u * 34, c[2], c[3]);
      }) +
      O(x, y - fat * 0.34, r, c[3], fat * 0.5) +
      [
        [-0.56, -0.5, 0.46],
        [0.56, -0.5, 0.46],
        [0, -0.72, 0.6],
      ]
        .map(([u, v, q]) => O(x + u * r, y + v * fat, q * r, c[2], q * fat * 1.2))
        .join("") +
      [
        [-0.5, -0.66, 0.36],
        [0.04, -0.9, 0.48],
        [0.5, -0.62, 0.3],
      ]
        .map(([u, v, q]) => O(x + u * r, y + v * fat, q * r, c[1], q * fat * 1.05))
        .join("") +
      O(x - r * 0.2, y - fat * 1.02, r * 0.34, c[0], fat * 0.36) +
      spoon(x + r * 0.28, y - fat * 0.72, r * 0.34, 28 + seed * 9, c[0], c[1]) +
      spoon(x - r * 0.42, y - fat * 0.5, r * 0.32, 140 - seed * 7, c[0], c[1]);
export const tieredTree = (
  o: { n?: number; pad?: number; fat?: number; reach?: number; thick?: number; tall?: number; c?: Tone } = {},
): Parts => {
  const { n = 3, pad = 12, fat = 8, reach = 1, thick = 1, tall = 44, c = GREEN } = o,
    m = Math.max(1.0001, n - 1),
    y = (k: number) => 57 - tall + 7 + tall * 0.56 * Math.min(1, k / m),
    rows = Array.from({ length: Math.ceil(n) }, (_, i) => i);
  return [
    [
      "trunk",
      rows
        .slice(1)
        .map((i) => {
          const z = y(i),
            w = reach * L(10, 14.5, Math.min(1, i / m)) * clamp(n - i);
          return S(
            `M32 ${f(Math.min(52, z + 7))}L${f(32 - w)} ${f(z - 1)}M32 ${f(Math.min(51, z + 5))}L${f(32 + w * 0.9)} ${f(z - 4)}`,
            K.woodD,
            2.6 * Math.sqrt(thick),
          );
        })
        .join("") + bole(32, 57, tall - 9, 2.9 * thick),
    ],
    [
      "pads",
      rows
        .reverse()
        .map((i) => {
          const g = clamp(n - i),
            z = y(i),
            q = pad * L(0.4, 1, g),
            w = reach * L(10, 14.5, Math.min(1, i / m));
          return i
            ? umbrella(32 + (i % 2 ? 1 : -1) * w * 0.9, z - 3, q * 0.84, fat * 0.92, c, i) +
                umbrella(32 - (i % 2 ? 1 : -1) * w, z, q, fat, c, i + 1)
            : umbrella(32, z, q * 1.1, fat * 1.06, c, 0);
        })
        .join(""),
    ],
  ];
};

/* ---------- 柱形树 ---------- */
/** 纺锤形的一株：肚子偏下，往上收成一个圆尖 */
export const columnTree = (
  o: { trunk?: number; tall?: number; w?: number; thick?: number; open?: number; n?: number; c?: Tone } = {},
): Parts => {
  const { trunk = 9, tall = 48, w = 11.5, thick = 1, open = 0.3, n = 1, c = GREEN } = o,
    b = 57 - trunk,
    a = 57 - tall,
    h = b - a,
    /* 每个高度的半宽 */
    half = (k: number) => w * Math.sin(Math.PI * Math.min(1, 0.1 + 0.88 * k ** 0.86)) ** 0.72,
    body = (kx: number, k0: number, k1: number, dx: number, dy: number) => {
      const y = (k: number) => b - h * k + dy,
        x = 32 + dx;
      return `M${f(x)} ${f(y(k1))}C${f(x + w * 0.62 * kx)} ${f(y(L(k0, k1, 0.82)))} ${f(x + w * 1.24 * kx)} ${f(y(L(k0, k1, 0.46)))} ${f(x + w * 0.9 * kx)} ${f(y(L(k0, k1, 0.2)))}Q${f(x + w * 0.6 * kx)} ${f(y(k0))} ${f(x)} ${f(y(k0))}T${f(x - w * 0.9 * kx)} ${f(y(L(k0, k1, 0.2)))}C${f(x - w * 1.24 * kx)} ${f(y(L(k0, k1, 0.46)))} ${f(x - w * 0.62 * kx)} ${f(y(L(k0, k1, 0.82)))} ${f(x)} ${f(y(k1))}Z`;
    },
    /** 一片朝上的尖叶，根在 (u, k)，往外张 */
    blade = (u: number, k: number, l: number, t: 0 | 1 | 2, g = 1) => {
      const x = 32 + u * half(k),
        deg = -90 + u * L(10, 74, open);
      return leaf(x, b - h * k, l * g, l * 0.3 * g, deg, c[t], c[t + 1], false);
    };
  return [
    ["trunk", bole(32, 57, trunk + h * 0.3, 2.7 * thick)],
    [
      "crown",
      /* 边上冒出来的叶尖：越往外张越长，收着的时候只露一点点 */
      many(5, (i) => {
        const k = 0.05 + i * 0.16,
          l = L(7.5, 12, open) * (1 - i * 0.09);
        return blade(-0.86, k, l, 1) + blade(0.86, k + 0.05, l, 2);
      }) +
        P(body(1, 0, 1, 0, 0), c[2]) +
        P(body(0.74, 0.06, 0.94, -w * 0.16, -1), c[1]) +
        P(body(0.36, 0.34, 0.86, -w * 0.32, 0), c[0]) +
        many(7 * n, (i, _, g) => {
          const [u, k, t] = [
            [0.4, 0.16, 1],
            [-0.3, 0.1, 0],
            [0.5, 0.4, 1],
            [0.06, 0.32, 0],
            [-0.52, 0.3, 0],
            [0.26, 0.58, 0],
            [0, 0.74, 0],
          ][i % 7] as [number, number, 0 | 1];
          return blade(u, k, 10.5, t, g);
        }),
    ],
  ];
};

/* ---------- 杉树 ---------- */
export type Fir = {
  n?: number;
  wide?: number;
  droop?: number;
  tall?: number;
  trunk?: number;
  thick?: number;
  /** 一层几个圆齿 */ teeth?: number;
  /** 层间深浅，0–1 */ deep?: number;
  x?: number;
  y?: number;
};
/** 一层层裙边。底下一层最宽 */
export const fir = (o: Fir = {}): Parts => {
  const {
      n = 4,
      wide = 19,
      droop = 0.4,
      tall = 40,
      trunk = 6,
      thick = 1,
      teeth = 5,
      deep = 0.4,
      x = 32,
      y = 56,
    } = o,
    w = 3 * thick,
    span = tall - trunk;
  return [
    [
      "trunk",
      P(
        `M${f(x - w * 1.5)} ${f(y + 1)}Q${f(x - w * 0.9)} ${f(y - 1)} ${f(x - w * 0.8)} ${f(y - trunk - 8)}H${f(x + w * 0.8)}Q${f(x + w * 0.9)} ${f(y - 1)} ${f(x + w * 1.5)} ${f(y + 1)}Z`,
        K.wood,
      ) +
        P(
          `M${f(x + w * 0.2)} ${f(y + 1)}V${f(y - trunk - 8)}H${f(x + w * 0.8)}Q${f(x + w * 0.9)} ${f(y - 1)} ${f(x + w * 1.5)} ${f(y + 1)}Z`,
          K.woodD,
          0.8,
        ),
    ],
    [
      "crown",
      many(n, (i) => {
        const tier = (i: number) => {
            const k = i / n,
              q = wide * (1 - k * 0.72),
              a = y - trunk - k * (span - 6),
              h = (span / n) * 1.32,
              m = Math.max(2, Math.round(teeth)),
              sag = (u: number) => u * u * droop * 6,
              edge = Array.from({ length: m }, (_, j) => {
                const u = 1 - (2 * (j + 0.5)) / m,
                  v = 1 - (2 * (j + 1)) / m;
                return `Q${f(x + u * q * 1.02)} ${f(a + 20 / m + 1 + sag(u))} ${f(x + v * q)} ${f(a + sag(v) - (j === m - 1 ? 0 : 0.6))}`;
              }).join(""),
              left = `M${f(x)} ${f(a - h)}Q${f(x - q * 0.28)} ${f(a - h * 0.42)} ${f(x - q)} ${f(a + sag(1))}`;
            return {
              k,
              all: `M${f(x)} ${f(a - h)}Q${f(x + q * 0.28)} ${f(a - h * 0.42)} ${f(x + q)} ${f(a + sag(1))}${edge.replace(/ [-\d.]+$/, ` ${f(a + sag(1))}`)}Q${f(x - q * 0.28)} ${f(a - h * 0.42)} ${f(x)} ${f(a - h)}Z`,
              lit: `${left}Q${f(x - q * 0.36)} ${f(a - h * 0.1)} ${f(x)} ${f(a - h)}Z`,
            };
          },
          me = tier(i),
          top = L(0.5, me.k, clamp(deep * 2));
        return (
          P(me.all, mix("#3f8a66", "#7dbb72", top)) +
          P(me.lit, mix("#68ac74", "#b3d982", top), 0.85) +
          /* 上一层投下来的影子 */
          (i < Math.ceil(n) - 1 && deep > 0.45
            ? clip(me.all, G(P(tier(i + 1).all, "#1f5349"), "translate(0 4.500)", clamp((deep - 0.45) * 1.7)))
            : "")
        );
      }),
    ],
  ];
};
/** 凑近看的两圈针叶：droop 往下垂几度，flick 叶尖翘多少 */
export const whorl = (droop: number, flick: number) => {
  const d = (droop * Math.PI) / 180,
    ring = (y: number, reach: number, lit: number) =>
      [
        [-90, 1],
        [90, 1],
        [-50, 0.98],
        [50, 0.98],
        [0, 0.9],
      ]
        .map(([a, k]) => {
          const q = (a * Math.PI) / 180,
            len = reach * k,
            at = (s: number): Pt => [
              32 + Math.sin(q) * Math.cos(d) * len * s,
              y +
                Math.sin(d) * len * s +
                Math.cos(q) * Math.cos(d) * len * 0.42 * s -
                flick * len * 0.62 * s ** 3,
            ],
            c = mix(mix("#3f8a66", "#7dbb72", lit), "#b3d982", a < 0 ? 0.34 : a ? 0 : 0.14);
          return (
            ribbon(at, (s) => reach * 0.19 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.86)) ** 0.6, c) +
            S(
              `M${at(0.2).map(f).join(" ")}Q${at(0.55).map(f).join(" ")} ${at(0.84).map(f).join(" ")}`,
              mix(c, "#e2f3b4", 0.55),
              1.4,
            )
          );
        })
        .join("");
  return (
    B(28.5, -12, 7, 84, 1, K.wood) +
    B(32.5, -12, 3, 84, 1, K.woodD, 0.7) +
    ring(37, 28, 0.15) +
    ring(15, 22, 0.8)
  );
};

/* ---------- 柳树 ---------- */
/** 一条垂枝：上宽下尖的一绺，两边错开几片窄叶 */
export const lock = (x0: number, y0: number, x1: number, y1: number, w: number, c: string, d: string) => {
  const h = y1 - y0,
    at = (s: number): Pt => [L(x0, x1, 1 - (1 - s) ** 3), y0 + h * s];
  return (
    P(
      `M${f(x0)} ${f(y0)}C${f(L(x0, x1, 0.8) - w)} ${f(y0 + h * 0.2)} ${f(x1 - w)} ${f(y0 + h * 0.5)} ${f(x1)} ${f(y1)}C${f(x1 + w)} ${f(y0 + h * 0.6)} ${f(L(x0, x1, 0.8) + w)} ${f(y0 + h * 0.2)} ${f(x0)} ${f(y0)}Z`,
      c,
    ) +
    many(Math.max(2, h / 6.5), (j, _, g) => {
      const s = (j + 1.2) / (h / 6.5 + 1.4),
        [x, y] = at(Math.min(0.96, s));
      return leaf(x, y, 7 * g, 2, j % 2 ? 58 : 122, j % 2 ? d : c, d, false);
    })
  );
};
export type Willow = {
  hang?: number;
  bend?: number;
  thick?: number;
  wide?: number;
  boughs?: number;
  strands?: number;
  tall?: number;
  blow?: number;
};
export const willow = (o: Willow = {}): Parts => {
  const { hang = 1, bend = 0.4, thick = 1, wide = 1, strands = 9, tall = 48, blow = 0 } = o,
    y = 57 - tall + 13,
    w = 3.6 * thick,
    b = bend * 9,
    row = (n: number, back: boolean) =>
      many(n, (i, k, g) => {
        const u = n > 1 ? (k * 2 - 1) * (back ? 0.9 : 1) : 0,
          x = 32 + u * 23 * wide,
          y0 = y - 6 + u * u * 5,
          long =
            (back ? 25 : 30) *
            hang *
            (0.86 + R(i * 3 + (back ? 9 : 2)) * 0.26) *
            (1 - (1 - Math.abs(u)) * 0.22),
          c = back ? GREEN[2] : i % 2 ? GREEN[1] : mix(GREEN[0], GREEN[1], 0.35);
        return lock(
          32 + u * 13 * wide,
          y0 - 2,
          x + blow * 11 * hang,
          Math.min(56, y0 + long * g + 2),
          2.7,
          c,
          back ? GREEN[3] : GREEN[2],
        );
      });
  return [
    [
      "trunk",
      P(
        `M${f(32 - w * 2.2)} 57Q${f(31 - w * 0.4)} 54 ${f(32 - w - b)} ${f(L(57, y, 0.42))}T${f(32 - w * 0.6)} ${f(y - 4)}H${f(32 + w * 0.6)}Q${f(32 + w * 1.4 - b * 0.4)} ${f(L(57, y, 0.7))} ${f(32 + w * 0.9 - b)} ${f(L(57, y, 0.42))}T${f(32 + w * 2.2)} 57Z`,
        K.wood,
      ) +
        P(
          `M${f(32 + w * 0.5)} 57Q${f(31 + w * 0.6 - b)} ${f(L(57, y, 0.3))} ${f(32 + w * 0.3 - b)} ${f(L(57, y, 0.45))}T${f(32 + w * 0.1)} ${f(y - 4)}H${f(32 + w * 0.6)}Q${f(32 + w * 1.4 - b * 0.4)} ${f(L(57, y, 0.7))} ${f(32 + w * 0.9 - b)} ${f(L(57, y, 0.42))}T${f(32 + w * 2.2)} 57Z`,
          K.woodD,
          0.7,
        ),
    ],
    ["back", row(Math.max(3, strands - 2), true)],
    ["crown", canopy(32, y - 4, 13.5, GREEN, { flat: 0.72, wide: 1.32 * wide, leaves: 0 })],
    [
      "front",
      row(strands, false)
        /* 正中留出树干 */
        .toString(),
    ],
  ];
};

/* ---------- 竹子 ---------- */
export type Bamboo = {
  n?: number;
  tall?: number;
  thick?: number;
  room?: number;
  node?: number;
  nod?: number;
  sprays?: number;
  leaf?: number;
};
/** 一簇三片的竹叶，往下搭着 */
const bambooLeaves = (x: number, y: number, l: number, side: number, front: boolean) =>
  l < 0.6
    ? ""
    : (
        [
          [62, 1],
          [22, 1.1],
          [-16, 0.8],
        ] as Pt[]
      )
        .map(([a, k], i) =>
          leaf(
            x,
            y,
            l * k,
            l * 0.17,
            side > 0 ? a : 180 - a,
            front && i === 2 ? GREEN[0] : i ? GREEN[1] : GREEN[2],
            i ? GREEN[2] : GREEN[3],
            false,
          ),
        )
        .join("");
export const bambooStand = (o: Bamboo = {}): Parts => {
  const { n = 3, tall = 47, thick = 1, room = 1, node = 10, nod = 0.35, sprays = 2, leaf: size = 1 } = o,
    order = [0, 1, 2, 3, 4, 5, 6],
    one = (i: number) => {
      const g = clamp(n - i);
      if (g < 0.02) return ["", ""];
      const u = [-0.06, -0.86, 0.8, 0.38, -0.46, 1.4, -1.4][i],
        back = i > 2,
        h = tall * [1, 0.84, 0.9, 0.94, 0.96, 0.76, 0.72][i] * L(0.5, 1, g),
        x = 32 + u * 12 * room,
        side = u < -0.1 ? -1 : 1,
        b = side * nod * 17,
        w = 4 * thick * (back ? 0.8 : 1),
        at = (s: number): Pt => [x + b * s ** 2.6, 57 - h * s],
        c = back ? "#6f9f62" : i % 2 ? "#8dbb5c" : "#9cc766",
        m = h / node;
      return [
        ribbon(at, (s) => (w / 2) * (1 - 0.5 * s ** 2), c) +
          many(m * 0.84 - 1, (j) => {
            const [p, q] = at((j + 1) / m);
            return (
              S(`M${f(p - w * 0.5)} ${f(q)}H${f(p + w * 0.5)}`, back ? "#4f8259" : "#5c8f4f", 1.5) +
              S(`M${f(p - w * 0.42)} ${f(q - 1.5)}H${f(p + w * 0.42)}`, back ? "#8fb574" : "#d3e39a", 1.2)
            );
          }),
        many(sprays, (j, _, q) => {
          const [p, z] = at([0.97, 0.7, 0.46, 0.84, 0.58, 0.34][j % 6]),
            d = j ? ((j + i) % 2 ? 1 : -1) : side;
          return bambooLeaves(p, z, 13.5 * size * q * (back ? 0.86 : 1), d, !back);
        }),
      ];
    },
    all = order.map(one);
  return [
    [
      "culm",
      [...all]
        .reverse()
        .map(([a]) => a)
        .join(""),
    ],
    [
      "leaf",
      [...all]
        .reverse()
        .map(([, b]) => b)
        .join(""),
    ],
  ];
};

/* ---------- 小树苗 ---------- */
export const sapling = (
  o: {
    tall?: number;
    thick?: number;
    n?: number;
    size?: number;
    lean?: number;
    stake?: number;
    c?: Tone;
  } = {},
): Parts => {
  const { tall = 40, thick = 1, n = 3, size = 1, lean = 0.12, stake = 0, c = SPRING } = o,
    /* 脚不动，往右歪着弯出去 */
    at = (s: number): Pt => [32 - lean * 12 + lean * 30 * s ** 1.5, 57 - tall * s * (1 - lean * 0.14 * s)],
    top = at(1),
    tuftAt = (x: number, y: number, r: number, i: number) =>
      r < 0.6
        ? ""
        : [
            [168, 0.94, 2],
            [12, 0.94, 2],
            [-150, 1, 1],
            [-30, 1, 2],
            [-90, 0.96, 1],
            [-118, 0.72, 0],
          ]
            .map(([a, k, t]) =>
              leaf(x, y, r * k, r * 0.36, a + (i ? (i % 2 ? 14 : -14) : 0), c[t], c[t + 1], false),
            )
            .join("");
  return [
    [
      "stake",
      stake > 0.01
        ? G(
            S(`M46 58L${f(at(0.62)[0] + 2)} ${f(57 - tall * 0.72)}`, "#dcb485", 3.4) +
              S(`M${f(at(0.56)[0] - 3)} ${f(57 - tall * 0.55)}l7 1.600`, "#fff3d6", 3),
            "",
            stake,
          )
        : "",
    ],
    [
      "trunk",
      many(Math.min(4, n - 1), (i, _, g) => {
        const [x, y] = at(0.58 - (i >> 1) * 0.2),
          d = i % 2 ? -1 : 1;
        return S(`M${f(x)} ${f(y)}L${f(x + d * 11 * g)} ${f(y - 7 * g)}`, K.wood, 2.2);
      }) +
        ribbon(at, (s) => 2 * thick * (1.25 - 0.6 * s ** 0.5), K.wood) +
        ribbon(
          (s) => [at(s)[0] + thick * 0.75, at(s)[1]],
          (s) => 0.9 * thick * (1.25 - 0.6 * s ** 0.5),
          K.woodD,
          0.7,
        ),
    ],
    [
      "leaf",
      many(Math.min(4, n - 1), (i, _, g) => {
        const [x, y] = at(0.58 - (i >> 1) * 0.2),
          d = i % 2 ? -1 : 1;
        return tuftAt(x + d * 11 * g, y - 7 * g, 9.5 * size * g, i + 1);
      }) + tuftAt(top[0], top[1] + 3, 14 * size, 0),
    ],
  ];
};
/** 柳树的骨架：几股大枝拱出去，梢上垂下几条。n 几股，reach 伸多远，per 一股几条 */
export const willowBones = (n: number, reach: number, per: number, hang = 1): Parts => {
  const us = [-0.95, 0.95, -0.42, 0.5, 0.06, -0.72, 0.74],
    ends = us.slice(0, Math.ceil(n)).map((u, i) => {
      const g = clamp(n - i);
      return { u, g, x: 32 + u * 25 * reach * L(0.4, 1, g), y: L(9, 19, u * u) + (i > 4 ? -4 : 0) };
    });
  return [
    [
      "strand",
      ends
        .map(({ u, x, y, g }) =>
          many(per, (j, _, q) => {
            const k = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 4.4,
              z = x + k * (reach < 0.7 ? 0.8 : 1),
              top = y + Math.abs(k) * 0.12;
            return lock(
              L(x, z, 0.4),
              top,
              z + u * 2,
              top + (24 - Math.abs(k) * 0.5) * hang * q * g + 5,
              2.5,
              j % 2 ? GREEN[2] : GREEN[1],
              GREEN[2 + (j % 2)],
            );
          }),
        )
        .join(""),
    ],
    [
      "bough",
      bole(32, 57, 26, 4.6) +
        ends
          .map(({ u, x, y }, i) =>
            S(
              `M32 34Q${f(L(32, x, 0.32))} ${f(y - 5 + (1 - Math.abs(u)) * 7)} ${f(x)} ${f(y + 1)}`,
              i % 2 ? K.wood : K.woodD,
              3.8,
            ),
          )
          .join(""),
    ],
  ];
};

/* ---------- 造型松、椰子树、落叶树、圣诞树 ---------- */
/** 造型松的一片云：扁扁的一顶，边上一圈圆齿 */
export const cloudPad = (x: number, y: number, rx: number, ry: number) => {
  const n = Math.max(4, Math.round(rx / 2.6)),
    teeth = many(n, (i) => {
      const u = 1 - (2 * (i + 1)) / n;
      return `q${f(-rx / n)} ${f(ry * 0.42)} ${f((-2 * rx) / n)} ${f(i === n - 1 ? 0 : (u > 0 ? 1 : -1) * 0.2)}`;
    }),
    dome = (k: number, h: number) =>
      `M${f(x - rx * k)} ${f(y)}C${f(x - rx * k)} ${f(y - h * 1.32)} ${f(x + rx * k)} ${f(y - h * 1.32)} ${f(x + rx * k)} ${f(y)}`;
  return (
    P(dome(1, ry) + teeth + "Z", "#35735a") +
    P(
      `M${f(x - rx * 0.96)} ${f(y - ry * 0.12)}C${f(x - rx * 0.9)} ${f(y - ry * 1.36)} ${f(x + rx * 0.9)} ${f(y - ry * 1.36)} ${f(x + rx * 0.96)} ${f(y - ry * 0.12)}Q${f(x + rx * 0.5)} ${f(y - ry * 0.02)} ${f(x + rx * 0.3)} ${f(y - ry * 0.2)}Q${f(x)} ${f(y + ry * 0.02)} ${f(x - rx * 0.3)} ${f(y - ry * 0.2)}Q${f(x - rx * 0.6)} ${f(y - ry * 0.02)} ${f(x - rx * 0.96)} ${f(y - ry * 0.12)}Z`,
      "#579a5b",
    ) +
    P(
      `M${f(x - rx * 0.72)} ${f(y - ry * 0.52)}C${f(x - rx * 0.5)} ${f(y - ry * 1.12)} ${f(x + rx * 0.3)} ${f(y - ry * 1.14)} ${f(x + rx * 0.5)} ${f(y - ry * 0.72)}Q${f(x + rx * 0.2)} ${f(y - ry * 0.48)} ${f(x - rx * 0.06)} ${f(y - ry * 0.62)}Q${f(x - rx * 0.4)} ${f(y - ry * 0.36)} ${f(x - rx * 0.72)} ${f(y - ry * 0.52)}Z`,
      "#8dbd5e",
    )
  );
};
export const pine = (
  o: { thick?: number; size?: number; fat?: number; reach?: number; n?: number } = {},
): Parts => {
  const { thick = 1, size = 1, fat = 1, reach = 1, n = 4 } = o,
    w = 5.4 * thick,
    at = (u: number) => 32 + u * reach;
  return [
    [
      "limb",
      S(`M32 44Q${f(at(-8))} 45 ${f(at(-15))} 42M32 34Q${f(at(8))} 35 ${f(at(15))} 31`, K.woodD, 3.4) +
        S(`M34 27Q${f(at(-6))} 28 ${f(at(-12))} 25`, K.woodD, 3),
    ],
    [
      "trunk",
      P(
        `M${f(30 - w * 1.5)} 57Q${f(33 - w)} 52 ${f(31 - w * 0.5)} 44T${f(34 - w * 0.4)} 27T${f(32 - w * 0.3)} 12H${f(32 + w * 0.3)}Q${f(37 + w * 0.4)} 20 ${f(34 + w * 0.5)} 31T${f(33 + w * 0.5)} 47Q${f(33 + w * 0.7)} 54 ${f(33 + w * 1.5)} 57Z`,
        K.wood,
      ) +
        P(
          `M${f(33 + w * 0.2)} 57Q${f(33)} 48 ${f(34 + w * 0.1)} 40T${f(34 + w * 0.2)} 14H${f(32 + w * 0.3)}Q${f(37 + w * 0.4)} 20 ${f(34 + w * 0.5)} 31T${f(33 + w * 0.5)} 47Q${f(33 + w * 0.7)} 54 ${f(33 + w * 1.5)} 57Z`,
          K.woodD,
          0.6,
        ),
    ],
    [
      "pads",
      many(n, (i, _, g) => {
        const [x, y, r] = [
          [32, 17, 15],
          [at(16), 33, 11],
          [at(-16), 44, 12],
          [at(-13), 27, 8.4],
          [at(15), 46, 9],
          [32, 7, 9],
        ][i % 6];
        return cloudPad(x, y, r * size * g, 10 * fat * (r / 13) * g);
      }),
    ],
  ];
};
/** 椰子树的一片大叶：中间一道脉，两边锯齿 */
export const palmLeaf = (
  x: number,
  y: number,
  len: number,
  deg: number,
  droop: number,
  w: number,
  c: string,
) => {
  const a = (deg * Math.PI) / 180,
    at = (s: number): Pt => [
      x + Math.cos(a) * len * s,
      y + Math.sin(a) * len * s + droop * len * 0.62 * s * s,
    ],
    side = (q: number): Pt[] =>
      Array.from({ length: 13 }, (_, i): Pt => {
        const s = (i + 0.4) / 13,
          [px, py] = at(s),
          [qx, qy] = at(s + 0.02),
          l = Math.hypot(qx - px, qy - py) || 1,
          wide = w * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.1)), 0.7) * (i % 2 ? 0.55 : 1) * q;
        return [px - ((qy - py) / l) * wide, py + ((qx - px) / l) * wide];
      }),
    rib = [0.06, 0.3, 0.55, 0.8].map(at);
  return (
    pg([[x, y], ...side(1), at(1), ...side(-1).reverse()], c, 1.4) +
    S(`M${rib.map(([u, v]) => `${f(u)} ${f(v)}`).join("L")}`, C.grassL, 1.3, 0.9)
  );
};
export const crown = (x: number, y: number, s: number, droop: number, n = 7) =>
  [
    [-168, 1, 0],
    [-12, 1, 0],
    [-145, 1.05, 1],
    [-35, 1.05, 1],
    [-112, 0.95, 2],
    [-66, 0.95, 2],
    [-90, 0.8, 3],
    [172, 0.8, 1],
    [8, 0.8, 1],
  ]
    .slice(0, n)
    .map(([a, l, k]) =>
      palmLeaf(x, y, 25 * s * l, a, droop, 4.6 * s, ["#4c9360", "#6aac58", "#8dbd5e", "#a9d066"][k]),
    )
    .join("");
export const nuts = (x: number, y: number, s: number, n: number) =>
  many(n, (i, _, g) => {
    const [dx, dy] = [
        [-3.4, 4],
        [4, 4.4],
        [0.4, 8.4],
        [-8, 7],
        [8.6, 7.6],
        [-4.2, 12],
        [5, 12.4],
        [0, 16],
      ][i % 8],
      q = 4.3 * s * g;
    return (
      O(x + dx * s, y + dy * s, q, "#7a4e30") +
      O(x + dx * s - q * 0.18, y + dy * s - q * 0.2, q * 0.76, "#a56d43") +
      O(x + dx * s - q * 0.4, y + dy * s - q * 0.44, q * 0.24, "#e0b185")
    );
  });
export type Palm = {
  tall?: number;
  thick?: number;
  bow?: number;
  droop?: number;
  n?: number;
  len?: number;
  nut?: number;
};
/** 椰子树：一圈圈环纹的树干斜着长上去，顶上一把大叶 */
export const palm = (o: Palm = {}): Parts => {
  const { tall = 33, thick = 1, bow = 0.5, droop = 0.9, n = 7, len = 1, nut = 0 } = o,
    x0 = 32 + bow * 13,
    at = (s: number): Pt => [x0 - bow * 24 * (1 - (1 - s) ** 1.8), 62 - (tall + 4) * s],
    [x, y] = at(1),
    w = (s: number) => 4 * thick * (1.15 - 0.42 * s) + 1.6 * Math.exp(-s * 9);
  return [
    [
      "trunk",
      /* 树干斜着，脚下齐着地面切平 */
      clip(
        "M-10-20H74V57.500Q32 59 -10 57.500Z",
        ribbon(at, w, "#c08e60") +
          ribbon(
            (s) => [at(s)[0] + w(s) * 0.55, at(s)[1]],
            (s) => w(s) * 0.45,
            K.woodD,
            0.55,
          ) +
          many(5, (i) => {
            const s = 0.18 + i * 0.16,
              [a, b] = at(s),
              q = w(s) * 0.9;
            return S(
              `M${f(a - q)} ${f(b - 0.8)}Q${f(a)} ${f(b + 1.8)} ${f(a + q)} ${f(b - 0.8)}`,
              K.woodD,
              1.5,
              0.85,
            );
          }),
      ),
    ],
    ["leaf", crown(x, y, len, droop, n)],
    ["nut", nuts(x, y - 1, 0.86, nut)],
  ];
};
/** 落光叶子的树：一根主干，分出几根大枝，枝上再岔小枝。返回枝梢，好往上面开花 */
export const limbs = (
  o: {
    n?: number;
    spread?: number;
    twigs?: number;
    from?: number;
    up?: number;
    wave?: number;
    thick?: number;
  } = {},
) => {
  const { n = 5, spread = 0.86, twigs = 2, from = 17, up = 1, wave = 0.4, thick = 1 } = o,
    /* 主干半宽 */ w = 3.4 * thick,
    fy = 57 - from,
    tips: Pt[] = [];
  const art =
    P(
      `M${f(29.8 - w * 2)} 57Q${f(32 - w)} 54 ${f(32 - w)} ${f(fy - 1)}H${f(32 + w)}Q${f(32 + w)} 54 ${f(35.2 + w * 2)} 57Z`,
      K.wood,
    ) +
    P(`M33 57Q33 50 32.500 ${f(fy)}H${f(32 + w)}Q${f(32 + w)} 54 ${f(35.2 + w * 2)} 57Z`, K.woodD, 0.7) +
    [0, 4, 1, 3, 2, 5, 6]
      .filter((i) => i < Math.ceil(n))
      .map((i) => {
        const u = n > 1 ? (i / (Math.ceil(n) - 1)) * 2 - 1 : 0,
          g = clamp(n - i),
          a = ((-90 + u * spread * 74) * Math.PI) / 180,
          len = (Math.min(33, 53 - from) - Math.abs(u) * 3 - (i % 2) * 3) * L(0.4, 1, g),
          b: Pt = [32 + u * 1.8, fy + 1],
          m: Pt = [
            b[0] + Math.cos(a) * len * 0.56 + (i % 2 ? 1 : -1) * wave * 5,
            b[1] + Math.sin(a) * len * 0.56 + up * 2,
          ],
          e: Pt = [
            b[0] + Math.cos(a) * len * 0.96,
            b[1] + Math.sin(a) * len - up * 9 * (0.15 + Math.abs(u)) + 2,
          ],
          at = (s: number): Pt => [
            (1 - s) * (1 - s) * b[0] + 2 * s * (1 - s) * m[0] + s * s * e[0],
            (1 - s) * (1 - s) * b[1] + 2 * s * (1 - s) * m[1] + s * s * e[1],
          ],
          h = at(0.5);
        tips.push(e);
        return (
          many(twigs, (j, _, q) => {
            const s = [0.5, 0.72, 0.36, 0.86, 0.6][j % 5],
              [x, y] = at(s),
              [x2, y2] = at(s + 0.05),
              t = Math.atan2(y2 - y, x2 - x) + (j % 2 ? 0.75 : -0.75),
              l = 9.5 * q * (1.15 - s * 0.4),
              z: Pt = [x + Math.cos(t) * l, y + Math.sin(t) * l - up * 1.6 * q];
            if (q > 0.5) tips.push(z);
            return S(
              `M${f(x)} ${f(y)}Q${f(x + Math.cos(t) * l * 0.6)} ${f(y + Math.sin(t) * l * 0.6)} ${f(z[0])} ${f(z[1])}`,
              K.woodD,
              1.9,
            );
          }) +
          S(
            `M${f(b[0])} ${f(b[1])}Q${f(m[0])} ${f(m[1])} ${f(e[0])} ${f(e[1])}`,
            i % 2 ? K.wood : K.woodD,
            2.8 * Math.sqrt(thick),
          ) +
          S(
            `M${f(b[0])} ${f(b[1])}L${f(L(b[0], m[0], 0.5))} ${f(L(b[1], m[1], 0.5))}L${f(h[0])} ${f(h[1])}`,
            i % 2 ? K.wood : K.woodD,
            4.6 * Math.sqrt(thick),
          )
        );
      })
      .join("");
  return { art, tips };
};
export const plumTip = (tips: Pt[], every = 1) =>
  tips
    .filter((_, i) => i % every === 0)
    .map(([x, y]) => O(x, y, 3, "#f39aae") + O(x - 0.8, y - 0.9, 1.3, "#fcd0da"))
    .join("");
/** 弯弯的一截树干，b 弯多少，顶在 (32, 28) */
export const gnarl = (b: number, w = 7) =>
  P(
    `M${f(29 - w)} 58Q${f(32 - w * 0.6)} 56 ${f(32 - w * 0.5)} 51H${f(32 + w * 0.5)}Q${f(32 + w * 0.6)} 56 ${f(35 + w)} 58Z`,
    K.wood,
  ) +
  S(`M32 54C${f(32 - b)} 47 ${f(32 + b)} 38 32 28`, K.woodD, w) +
  S(
    `M${f(32 - w * 0.14)} 54C${f(32 - b - w * 0.14)} 47 ${f(32 + b - w * 0.14)} 38 ${f(32 - w * 0.14)} 28`,
    K.wood,
    w * 0.72,
  );
/** 梅花苞：圆圆一粒，底下托着萼 */
export const plumBud = (x: number, y: number, r: number, deg: number) =>
  G(
    S(`M0 ${f(r * 1.7)}V${f(r * 0.7)}`, K.woodD, 2) +
      O(0, 0, r, "#e8809a") +
      P(`M0 ${f(-r)}A${f(r)} ${f(r)} 0 0 0 0 ${f(r)}Q${f(-r * 0.2)} 0 0 ${f(-r)}Z`, "#f9b9c8") +
      P(
        `M${f(-r * 0.86)} ${f(r * 0.4)}Q0 ${f(r * 0.1)} ${f(r * 0.86)} ${f(r * 0.4)}Q${f(r * 0.5)} ${f(r * 1.3)} 0 ${f(r * 1.3)}T${f(-r * 0.86)} ${f(r * 0.4)}Z`,
        "#a8553f",
      ),
    `translate(${f(x)} ${f(y)}) rotate(${deg})`,
  );
/** 圣诞树上的一只彩球，挂在 (x, y) */
export const bauble = (x: number, y: number, r: number, c: string) =>
  B(x - r * 0.26, y - r * 0.18, r * 0.52, r * 0.5, r * 0.12, H.goldD) +
  O(x, y + r * 1.24, r, mix(c, "#6b3040", 0.28)) +
  O(x - r * 0.1, y + r * 1.14, r * 0.86, c) +
  O(x - r * 0.38, y + r * 0.8, r * 0.24, "#fff6ec", r * 0.18, 0.9, -30);
const BALLS = [H.red, H.gold, H.blue, "#d98bb8", H.teal];
export const star = (x: number, y: number, r: number) => {
  const pt = (k: number, q: number): Pt => {
    const a = ((-90 + k * 36) * Math.PI) / 180;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  };
  return r < 0.4
    ? ""
    : pg(
        Array.from({ length: 10 }, (_, i) => pt(i, i % 2 ? r * 0.5 : r)),
        H.gold,
        r * 0.24,
      ) +
        pg([pt(0, r * 0.94), pt(9, r * 0.48), [x, y]], H.goldL, 0.6) +
        pg([pt(8, r * 0.94), pt(7, r * 0.48), [x, y]], H.goldL, 0.6) +
        pg([pt(2, r * 0.94), pt(3, r * 0.48), [x, y]], H.goldD, 0.6) +
        pg([pt(4, r * 0.94), pt(5, r * 0.48), [x, y]], H.goldD, 0.6);
};
const onTree: Pt[] = [
  [26, 44],
  [40, 46],
  [33, 33],
  [18, 47],
  [47, 40],
  [27, 28],
  [37, 21],
  [22, 37],
  [33, 48],
  [42, 32],
  [30, 18],
  [13, 48],
  [51, 47],
  [35, 40],
  [25, 34],
  [38, 28],
];
export const xmas = (
  o: { balls?: number; loops?: number; top?: number; wide?: number; n?: number } = {},
): Parts => {
  const { balls = 7, loops = 0, top = 5, wide = 21, n = 4 } = o;
  return [
    ["tree", whole(fir({ n, wide, tall: 42 }))],
    [
      "wire",
      many(loops, (i, _, g) => {
        const y = [44, 35, 27, 19, 49, 40][i % 6],
          w = wide * (1 - (50 - y) / 46) + 2.5;
        return (
          S(`M${f(32 - w)} ${y - 3}Q32 ${f(y + 6)} ${f(32 + w)} ${y - 3}`, H.goldD, 1.2, g) +
          many(Math.max(3, Math.round(w / 3)), (_, k) => {
            const x = L(32 - w, 32 + w, k);
            return k > g + 0.01
              ? ""
              : O(x, y - 3 + 4.5 * (1 - (2 * k - 1) ** 2), 2.6, K.glow, 2.6, 0.45) +
                  O(x, y - 3 + 4.5 * (1 - (2 * k - 1) ** 2), 1.5, "#fff3c4");
          })
        );
      }),
    ],
    [
      "ball",
      many(balls, (i, _, g) =>
        bauble(32 + (onTree[i % 16][0] - 32) * (wide / 21), onTree[i % 16][1] - 3, 2.9 * g, BALLS[i % 5]),
      ),
    ],
    ["star", star(32, 13, top)],
  ];
};

/* ---------- 凑近看的 ---------- */
/** 叶子稀稀拉拉到密密一树：n 片，后面透出枝条和里头的暗影 */
export const leafy = (n: number, kind: "round" | "column" = "round"): Parts => {
  const tall = kind === "column",
    seat = Array.from({ length: 34 }, (_, i) => {
      /* 打散了一片一片添，哪边都不会先满 */
      const j = (i * 11) % 34,
        a = j * 2.39996,
        q = Math.sqrt((j + 0.6) / 34);
      return tall
        ? {
            x: 32 + Math.cos(a) * q * 11 * (1 - Math.max(0, -Math.sin(a) * q) * 0.55),
            y: 29 + Math.sin(a) * q * 19,
            a,
            q,
          }
        : { x: 32 + Math.cos(a) * q * 19, y: 25 + Math.sin(a) * q * 16.5, a, q };
    });
  return [
    [
      "trunk",
      S(
        tall
          ? "M32 44Q29 34 26 28M32 38Q36 30 38 22M32 34V12"
          : "M32 44Q24 36 17 28M32 44Q41 36 47 27M32 40Q28 26 25 15M32 40Q36 26 40 16",
        K.woodD,
        2.6,
      ) + bole(32, 57, tall ? 26 : 22, tall ? 2.8 : 3.4),
    ],
    [
      "leaf",
      seat
        .slice(0, Math.ceil(n))
        .map((o, i) => ({
          ...o,
          g: clamp(n - i),
          lit: 0.5 - (Math.cos(o.a) * 0.3 + Math.sin(o.a) * 0.62) * o.q,
        }))
        .sort((a, b) => a.lit - b.lit)
        .map(({ x, y, a, q, g, lit }) => {
          const deg = tall
              ? -90 + Math.cos(a) * q * 40
              : (Math.atan2(Math.sin(a) * q - 0.25, Math.cos(a) * q) * 180) / Math.PI,
            t = lit > 0.72 ? 0 : lit > 0.36 ? 1 : 2,
            l = (tall ? 11 : 12) * g,
            r = (deg * Math.PI) / 180;
          return spoon(x - Math.cos(r) * l * 0.5, y - Math.sin(r) * l * 0.5, l, deg, GREEN[t], GREEN[t + 1]);
        })
        .join(""),
    ],
  ];
};
/** 三片一簇的嫩叶，朝 deg 冒出来 */
export const sprig = (x: number, y: number, r: number, deg: number, c: Tone = SPRING) =>
  r < 0.6
    ? ""
    : spoon(x, y, r * 0.92, deg - 52, c[1], c[2]) +
      spoon(x, y, r * 0.92, deg + 52, c[1], c[2]) +
      spoon(x, y, r, deg, c[0], c[1]);
/** 单独一片叶子，正中摆着：每种树是哪种叶 */
export const leafOf = (
  kind: "spoon" | "upright" | "willow" | "round" | "bamboo",
  l: number,
  c: Tone = GREEN,
) => {
  const [deg, k] = {
      spoon: [-42, 0.34],
      upright: [-90, 0.29],
      willow: [-58, 0.15],
      round: [-50, 0.42],
      bamboo: [-40, 0.115],
    }[kind],
    a = (deg * Math.PI) / 180,
    x = 32 - Math.cos(a) * l * 0.5,
    y = 32 - Math.sin(a) * l * 0.5;
  return (
    S(
      `M${f(x)} ${f(y)}l${f(-Math.cos(a) * l * 0.1)} ${f(-Math.sin(a) * l * 0.1)}`,
      c[3],
      Math.max(1.6, l * 0.05),
    ) + leaf(x, y, l, l * k, deg, c[1], c[2])
  );
};
/** 单独一片椰子叶：中间一根脉，两边一对对窄叶。w 是窄叶多长 */
export const frond = (w: number) => {
  const at = (s: number): Pt => [6 + 50 * s, 54 - 58 * s + 24 * s * s],
    turn = (s: number) => (Math.atan2(-58 + 48 * s, 50) * 180) / Math.PI,
    n = 9;
  return (
    many(n, (i) => {
      const s = 0.1 + (i / (n - 1)) * 0.82,
        [x, y] = at(s),
        l = w * Math.sin(Math.PI * (0.2 + s * 0.66)) ** 0.8,
        a = turn(s);
      return (
        leaf(x, y, l, Math.max(2.3, l * 0.17), a + 52, "#5fa35a", "#3f8a55", false) +
        leaf(x, y, l, Math.max(2.3, l * 0.17), a - 52, "#93c45e", "#6aac58", false)
      );
    }) +
    leaf(at(0.93)[0], at(0.93)[1], 9 + w * 0.16, 2.8, turn(1), "#93c45e", "#6aac58", false) +
    S(
      `M${at(0).map(f).join(" ")}Q${f(at(0.5)[0])} ${f(2 * at(0.5)[1] - (at(0)[1] + at(1)[1]) / 2)} ${at(1).map(f).join(" ")}`,
      "#c4dc74",
      2.4,
    )
  );
};
