/** 树的小图，第二本：后来加的十几种树，和每棵树都有的几样“怎么长、身上有什么”。样子都从 trees.ts 里来 */
import { B, G, L, O, P, R, S, clamp, clip, f, flower, leaf, many, mix, zoom, type Art } from "./kit";
import { K } from "./parts";
import {
  H,
  measured,
  mute,
  night,
  paper,
  pg,
  show,
  sky,
  whole,
  type Draw,
  type Parts,
  type Pick,
  type Pt,
  type Rule,
} from "./stage";
import { trees } from "./knobs-trees";
import * as T from "./trees";

/* ---------- 借一种树的图来用 ---------- */
/** 把绿叶子染成别的颜色：按亮暗对到那四档上，木头和天地不动 */
const dye = (s: string, c: T.Tone) =>
    s.replace(/#[0-9a-f]{6}/gi, (x) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
      if (g < r - 6 || g < b + 6) return x;
      const k = clamp((r * 0.3 + g * 0.59 + b * 0.11 - 84) / 118) * 3,
        i = Math.min(2, Math.floor(k));
      return mix(c[3 - i], c[2 - i], k - i);
    }),
  /** id 照着 base 的图画，颜色换成 c */
  kin = (id: string, base: string, turn: (s: string) => string): Rule[] =>
    trees
      .filter(([, , only]) => only?.test(base) && !only.test(id))
      .map(([name, [bg, draw]]): Rule => [name, [bg, (t, v) => turn(draw(t, v))], new RegExp(`^${id}$`)]);
const RUSTY: T.Tone = ["#f0b27c", "#d58656", "#ad6348", "#834a3d"],
  BLUE: T.Tone = ["#b4d6b6", "#7bb09a", "#4f857c", "#386a67"],
  BIRCH: T.Tone = ["#d9e58a", "#afcc68", "#80a95c", "#5b8a55"];

/* ---------- 光枝上开花、结果的：玉兰、柿子、桃花 ---------- */
/** 玉兰：一只朝天的小杯子 */
const cupAt = (x: number, y: number, r: number) =>
    r < 0.4
      ? ""
      : P(
          `M${f(x)} ${f(y + r)}Q${f(x - r * 1.5)} ${f(y - r * 0.3)} ${f(x - r * 0.7)} ${f(y - r * 1.3)}Q${f(x)} ${f(y - r * 0.4)} ${f(x + r * 0.7)} ${f(y - r * 1.3)}Q${f(x + r * 1.5)} ${f(y - r * 0.3)} ${f(x)} ${f(y + r)}Z`,
          "#eba9bd",
        ) +
        P(
          `M${f(x)} ${f(y + r)}Q${f(x - r * 0.95)} ${f(y - r * 0.4)} ${f(x)} ${f(y - r * 1.55)}Q${f(x + r * 0.95)} ${f(y - r * 0.4)} ${f(x)} ${f(y + r)}Z`,
          "#fdeef0",
        ),
  kakiAt = (x: number, y: number, r: number) =>
    r < 0.4
      ? ""
      : O(x, y, r, "#d2702c", r * 0.86) +
        O(x - r * 0.14, y - r * 0.14, r * 0.82, "#f0953f", r * 0.66) +
        O(x, y - r * 0.72, r * 0.42, "#8d8f55", r * 0.2),
  /** 光枝的几根滑块。deco 往枝梢上挂东西 */
  bare = (id: RegExp, deco: (x: number, y: number, r: number, i: number) => string, r: number): Rule[] => {
    type O2 = NonNullable<Parameters<typeof T.limbs>[0]>;
    const draw = (o: O2) => {
        const q = T.limbs({ twigs: 1, ...o });
        return q.art + q.tips.map(([x, y], i) => deco(x, y, r, i)).join("");
      },
      rule = (name: RegExp, d: Draw): Rule => [name, sky(d), id];
    return [
      rule(/^多高$/, (t) =>
        measured(zoom(draw({ twigs: 1 }), L(0.62, 0.92, t), 32, 57, L(0.46, 1, t)), L(31, 4, t)),
      ),
      rule(/^树干多粗$/, (t) => T.limbs({ thick: L(0.5, 2.2, t), from: 24, twigs: 1 }).art),
      rule(/^几根大枝$/, (_, v) => draw({ n: clamp(v, 2, 7) })),
      rule(/^枝条张多开$/, (t) => draw({ spread: L(0.16, 1.1, t) })),
      rule(/^枝条多弯$/, (t) => draw({ wave: L(0, 3.4, t) })),
      rule(/^小枝多密$/, (t) => draw({ twigs: L(0, 4, t) })),
    ];
  },
  /** 枝梢上从少到多 */
  onTips = (n: number, at: (x: number, y: number, g: number, i: number) => string) => {
    const q = T.limbs({ twigs: 3, n: 6 });
    return mute(q.art, 0.3) + many(n, (i, _, g) => at(...q.tips[(i * 5) % q.tips.length], g, i));
  };

/* ---------- 白桦 ---------- */
const birch = (o: { tall?: number; thick?: number; n?: number; r?: number; marks?: number } = {}): Parts => {
  const { tall = 48, thick = 1, n = 5, r = 9, marks = 6 } = o,
    w = 2.9 * thick,
    top = 58 - tall,
    at = (k: number) => 58 - tall * k;
  return [
    [
      "trunk",
      P(
        `M${f(32 - w * 1.9)} 58Q${f(32 - w)} 55 ${f(32 - w)} 47L${f(32 - w * 0.5)} ${f(top + 4)}H${f(32 + w * 0.5)}L${f(32 + w)} 47Q${f(32 + w)} 55 ${f(32 + w * 1.9)} 58Z`,
        "#f6efe4",
      ) +
        P(
          `M32.500 58L${f(32 + w * 0.1)} ${f(top + 4)}H${f(32 + w * 0.5)}L${f(32 + w)} 47Q${f(32 + w)} 55 ${f(32 + w * 1.9)} 58Z`,
          "#cfc6c2",
          0.75,
        ) +
        many(marks, (i, _, g) => {
          const k = [0.12, 0.3, 0.2, 0.4, 0.5, 0.06, 0.6, 0.26, 0.36, 0.46][i % 10],
            s = i % 2 ? 1 : -1;
          return S(
            `M${f(32 + s * w * 0.86)} ${f(at(k))}h${f(-s * w * (i % 3 ? 0.8 : 1.2) * g)}`,
            "#5d5355",
            1.9 * g,
          );
        }),
    ],
    [
      "crown",
      many(n, (i, _, g) => {
        const [u, k, q] = [
          [9, 0.62, 1],
          [-9.5, 0.7, 0.95],
          [0, 0.93, 0.9],
          [7, 0.82, 0.8],
          [-7, 0.5, 0.92],
          [-6, 0.87, 0.75],
          [10, 0.46, 0.8],
          [2, 0.7, 0.8],
        ][i % 8];
        return T.puff(32 + u, at(k), r * q * g, BIRCH);
      }),
    ],
  ];
};
/* ---------- 猴面包树 ---------- */
const baobab = (
  o: { tall?: number; thick?: number; belly?: number; n?: number; reach?: number; r?: number } = {},
): Parts => {
  const { tall = 42, thick = 1, belly = 0.6, n = 5, reach = 1, r = 6 } = o,
    w = 8.4 * thick,
    b = w * (1 + belly * 0.42),
    top = 58 - tall * 0.66,
    tips: Pt[] = (
      [
        [-20, -8],
        [20, -9],
        [-10, -15],
        [11, -15],
        [0, -18],
        [-26, -2],
        [26, -3],
        [4, -10],
      ] as Pt[]
    ).map(([x, y]) => [32 + x * reach, top + y]);
  return [
    [
      "limb",
      many(n, (i, _, g) =>
        S(
          `M32 ${f(top + 4)}Q${f(L(32, tips[i][0], 0.6))} ${f(top + 1)} ${f(L(32, tips[i][0], g))} ${f(L(top, tips[i][1], g))}`,
          "#a88a76",
          3.6 * Math.sqrt(thick),
        ),
      ),
    ],
    [
      "trunk",
      P(
        `M${f(32 - w * 1.1)} 58Q${f(32 - b * 1.1)} ${f(58 - tall * 0.22)} ${f(32 - w * 0.62)} ${f(top)}Q32 ${f(top - 3)} ${f(32 + w * 0.62)} ${f(top)}Q${f(32 + b * 1.1)} ${f(58 - tall * 0.22)} ${f(32 + w * 1.1)} 58Z`,
        "#bd9f8a",
      ) +
        P(
          `M${f(32 + w * 0.15)} 58Q${f(32 + b * 0.5)} ${f(58 - tall * 0.24)} ${f(32 + w * 0.12)} ${f(top - 1)}L${f(32 + w * 0.62)} ${f(top)}Q${f(32 + b * 1.1)} ${f(58 - tall * 0.22)} ${f(32 + w * 1.1)} 58Z`,
          "#94766a",
          0.6,
        ),
    ],
    [
      "crown",
      many(n, (i, _, g) =>
        zoom(T.puff(tips[i][0], tips[i][1] - 1, r * g, T.OAK), 1.2, tips[i][0], tips[i][1], 0.82),
      ),
    ],
  ];
};
/* ---------- 树洞老树 ---------- */
const hollow = (
  o: { tall?: number; thick?: number; hole?: number; wide?: number; roots?: number; lamp?: number } = {},
): Parts => {
  const { tall = 30, thick = 1, hole = 1, wide = 1, roots = 4, lamp = 0 } = o,
    w = 11 * thick,
    top = 58 - tall,
    h = 11 * hole,
    q = 5.6 * hole;
  return [
    [
      "roots",
      many(roots, (i, _, g) => {
        const s = i % 2 ? 1 : -1,
          far = w * 1.3 + (6 + (i >> 1) * 3.6) * g;
        return S(
          `M${f(32 + s * w * 0.8)} ${f(54 + (i >> 1))}Q${f(32 + s * (w + 3))} ${f(56 + (i >> 1) * 1.6)} ${f(32 + s * far)} ${f(59 + (i >> 1) * 1.4)}`,
          s > 0 ? K.woodD : K.wood,
          3.4 * g,
        );
      }),
    ],
    [
      "trunk",
      P(
        `M${f(32 - w * 1.5)} 59Q${f(32 - w * 0.95)} 55 ${f(32 - w * 0.86)} ${f(58 - tall * 0.5)}L${f(32 - w * 0.7)} ${f(top)}H${f(32 + w * 0.7)}L${f(32 + w * 0.86)} ${f(58 - tall * 0.5)}Q${f(32 + w * 0.95)} 55 ${f(32 + w * 1.5)} 59Z`,
        K.wood,
      ) +
        P(
          `M${f(32 + w * 0.35)} 59L${f(32 + w * 0.3)} ${f(top)}H${f(32 + w * 0.7)}L${f(32 + w * 0.86)} ${f(58 - tall * 0.5)}Q${f(32 + w * 0.95)} 55 ${f(32 + w * 1.5)} 59Z`,
          K.woodD,
          0.6,
        ),
    ],
    [
      "hole",
      P(
        `M${f(32 - q - 2)} 58.500V${f(58 - h)}Q${f(32 - q - 2)} ${f(56 - h - q)} 32 ${f(56 - h - q)}T${f(32 + q + 2)} ${f(58 - h)}V58.500Z`,
        K.woodL,
      ) +
        P(
          `M${f(32 - q)} 58.500V${f(58 - h)}Q${f(32 - q)} ${f(58 - h - q)} 32 ${f(58 - h - q)}T${f(32 + q)} ${f(58 - h)}V58.500Z`,
          "#5b4038",
        ),
    ],
    [
      "lamp",
      lamp > 0.02
        ? O(32, 58 - h, 8 * lamp, "#ffd97a", 8 * lamp, 0.35) +
          S(`M32 ${f(57 - h - q * 0.8)}V${f(57 - h)}`, "#6b5648", 1.2) +
          O(32, 59 - h, 2.8 * lamp, "#ffe9ae")
        : "",
    ],
    [
      "crown",
      T.puff(32 - 13 * wide, top - 2, 9.4 * wide, T.GREEN) +
        T.puff(32 + 13 * wide, top - 1, 9 * wide, T.GREEN) +
        T.puff(32, top - 8, 11.4 * wide, T.GREEN),
    ],
  ];
};
/* ---------- 高脚松 ---------- */
const parasol = (o: { tall?: number; thick?: number; wide?: number; fat?: number } = {}): Parts => {
  const { tall = 40, thick = 1, wide = 1, fat = 1 } = o,
    y = 58 - tall;
  return [
    [
      "trunk",
      S(
        `M32 ${f(y + 15)}Q22 ${f(y + 10)} ${f(32 - 15 * wide)} ${f(y + 3)}M32 ${f(y + 16)}Q42 ${f(y + 10)} ${f(32 + 15 * wide)} ${f(y + 3)}`,
        K.woodD,
        2.6 * Math.sqrt(thick),
      ) + T.bole(32, 58, tall - 4, 2.9 * thick),
    ],
    [
      "crown",
      zoom(T.canopy(32, y + 1, 15, T.PINE, { flat: 0.52 * fat, wide: 1.55 * wide, leaves: 0 }), 1, 32, y),
    ],
  ];
};
/* ---------- 倒木 ---------- */
const lying = (
  o: {
    long?: number;
    thick?: number;
    bend?: number;
    stubs?: number;
    sprouts?: number;
    shelves?: number;
  } = {},
): Parts => {
  const { long = 1, thick = 1, bend = 0.3, stubs = 2, sprouts = 2, shelves = 0 } = o,
    half = 25 * long,
    w = 7 * thick,
    y = 50 - w * 0.3,
    at = (s: number): Pt => [32 - half + s * half * 2, y - Math.sin(s * Math.PI) * bend * 13],
    body = (k: number, c: string, a = 1) =>
      T.ribbon(
        (s) => [at(s)[0], at(s)[1] + (1 - k) * w * 0.5],
        (s) => w * k * (1.1 - 0.24 * s),
        c,
        a,
      );
  return [
    [
      "sprouts",
      many(sprouts, (i, _, g) => {
        const [x, z] = at([0.36, 0.68, 0.2, 0.52, 0.84][i % 5]),
          h = [19, 14, 12, 16, 11][i % 5] * g;
        return (
          S(`M${f(x)} ${f(z - w * 0.7)}V${f(z - w * 0.7 - h)}`, "#8b9a5a", 2) +
          [-160, -20, -90]
            .map((a, k) =>
              leaf(
                x,
                z - w * 0.7 - h,
                (k < 2 ? 9 : 8) * g,
                3.2 * g,
                a,
                T.SPRING[k < 2 ? 1 : 0],
                T.SPRING[2],
                false,
              ),
            )
            .join("") +
          [-170, -10]
            .map((a) => leaf(x, z - w * 0.7 - h * 0.45, 7.5 * g, 2.8 * g, a, T.SPRING[1], T.SPRING[3], false))
            .join("")
        );
      }),
    ],
    [
      "stubs",
      many(stubs, (i, _, g) => {
        const [x, z] = at([0.56, 0.26, 0.8, 0.42, 0.68][i % 5]),
          s = i % 2 ? -1 : 1;
        return (
          S(`M${f(x)} ${f(z)}l${f(s * 5 * g)} ${f(-(w + 5) * g)}`, K.woodD, 4.4 * g) +
          O(x + s * 5 * g, z - (w + 5) * g, 2.2 * g, K.woodL, 1.5 * g)
        );
      }),
    ],
    [
      "trunk",
      many(5, (i) =>
        S(
          `M${f(at(0)[0] + 2)} ${f(y)}Q${f(at(0)[0] - 3)} ${f(y + (i - 2) * 4)} ${f(at(0)[0] - 5 - (i % 2) * 2)} ${f(y + (i - 2.4) * 6.4 * Math.sqrt(thick))}`,
          i % 2 ? K.woodD : K.wood,
          3,
        ),
      ) +
        body(1, K.woodD) +
        T.ribbon(
          (s) => [at(s)[0], at(s)[1] - w * 0.2],
          (s) => w * 0.76 * (1.1 - 0.24 * s),
          K.wood,
        ) +
        O(at(1)[0], at(1)[1], w * 0.42, "#efd0a2", w * 0.84) +
        O(at(1)[0], at(1)[1], w * 0.2, "#d5a479", w * 0.42) +
        T.ribbon(
          (s) => [at(0.14 + s * 0.6)[0], at(0.14 + s * 0.6)[1] - w * 0.72],
          (s) => w * 0.36 * Math.sin(Math.PI * clamp(s * 0.9 + 0.05)),
          "#a4c56a",
        ),
    ],
    [
      "shelves",
      many(shelves, (i, _, g) => {
        const [x, z] = at([0.4, 0.5, 0.45, 0.72, 0.64, 0.3][i % 6]);
        return P(
          `M${f(x - 5 * g)} ${f(z + [0, 2, 5, 1, 4, 3][i % 6])}q${f(5 * g)} ${f(-6 * g)} ${f(10 * g)} 0q${f(-5 * g)} ${f(3 * g)} ${f(-10 * g)} 0Z`,
          i % 2 ? "#eebf92" : "#e2a873",
        );
      }),
    ],
  ];
};
/* ---------- 蒲扇 ---------- */
const fanLeaf = (o: { n?: number; r?: number; stalk?: number; droop?: number } = {}) => {
  const { n = 11, r = 24, stalk = 22 } = o,
    y = 60 - stalk,
    m = Math.max(3, n);
  return (
    S(`M32 62V${f(y)}`, "#7fae5c", 3.2) +
    many(m, (i, _, g) => {
      const open = 2.1,
        k = m > 1 ? (i / (Math.ceil(m) - 1)) * 2 - 1 : 0,
        a =
          -Math.PI / 2 +
          ((k * open * (Math.ceil(m) - 1)) / Math.max(1, m - 1)) * (m > Math.ceil(m) - 0.5 ? 1 : 1),
        w = (open / m) * 0.62,
        at = (q: number, d: number): Pt => [32 + Math.cos(q) * r * d, y + Math.sin(q) * r * d];
      return (
        pg(
          [[32, y], at(a - w, 0.66), at(a, L(0.7, 1, g)), at(a + w, 0.66)],
          i % 2 ? T.GREEN[1] : T.GREEN[2],
          1,
        ) + S(`M32 ${f(y)}L${at(a, 0.86).map(f).join(" ")}`, T.GREEN[0], 1.1, 0.7)
      );
    })
  );
};

const only = (id: string) => new RegExp(`^${id}$`);
export const grove: Rule[] = [
  ...kin("weeping-cherry", "willow-tree", (s) => dye(s, T.CHERRY)),
  ...kin("bald-cypress", "fir-tree", (s) => dye(s, RUSTY)),
  ...kin("cedar-tree", "fir-tree", (s) => dye(s, BLUE)),
  /* 果子换成黄的 */
  ...kin("lemon-tree", "fruit-tree", (s) =>
    s
      .replace(/#e8674f/gi, "#f6d64e")
      .replace(/#ffd0b8/gi, "#fff6c0")
      .replace(/#c3533f|#c5523f/gi, "#d2a63a"),
  ),
  ...bare(/^magnolia-tree$/, (x, y, r) => cupAt(x, y, r), 4.2),
  ...bare(/^persimmon-tree$/, (x, y, r, i) => (i % 3 ? kakiAt(x, y + 2, r) : ""), 4),
  [/^几朵花$/, sky((t) => onTips(L(1, 15, t), (x, y, g) => cupAt(x, y, 5.6 * g))), only("magnolia-tree")],
  [
    /^几朵花$/,
    sky((t) =>
      onTips(L(1, 18, t), (x, y, g) => flower(x, y, 6 * g, { wide: 1.1, c: "#f07f9b", l: "#f9b3c2" })),
    ),
    only("peach-tree"),
  ],
  /* 白桦 */
  [
    /^多高$/,
    sky((t) => measured(whole(birch({ tall: L(24, 54, t), r: L(6, 9, t) })), L(30, 2, t))),
    only("birch-tree"),
  ],
  [/^树干多粗$/, sky((t) => show(birch({ thick: L(0.6, 2.4, t), r: 8 }), "trunk")), only("birch-tree")],
  [/^几团叶子$/, sky((t) => show(birch({ n: L(1, 8, t) }), "crown")), only("birch-tree")],
  [/^每团多大$/, sky((t) => show(birch({ r: L(4, 12.5, t) }), "crown")), only("birch-tree")],
  [
    /^几道横纹$/,
    sky(
      (t) =>
        mute(birch({ thick: 2.2, n: 3, r: 7, marks: 0 })[1][1], 0.4) +
        birch({ thick: 2.5, marks: L(0, 10, t) })[0][1],
    ),
  ],
  /* 猴面包树 */
  [
    /^多高$/,
    sky((t) => measured(whole(baobab({ tall: L(24, 46, t), r: L(4.6, 6.4, t) })), L(26, 5, t))),
    only("baobab-tree"),
  ],
  [/^树干多粗$/, sky((t) => show(baobab({ thick: L(0.55, 1.6, t) }), "trunk")), only("baobab-tree")],
  [/^肚子多鼓$/, sky((t) => show(baobab({ belly: L(-0.3, 1.9, t) }), "trunk"))],
  [/^几根大枝$/, sky((t) => show(baobab({ n: L(2, 8, t) }), "limb", "crown")), only("baobab-tree")],
  [
    /^大枝伸多远$/,
    sky((t) => show(baobab({ reach: L(0.4, 1.15, t) }), "limb", "crown")),
    only("baobab-tree"),
  ],
  [/^每团多大$/, sky((t) => show(baobab({ r: L(3, 9.4, t) }), "crown")), only("baobab-tree")],
  /* 树洞老树 */
  [
    /^树干多高$/,
    sky((t) => show(hollow({ tall: L(20, 42, t), wide: 0.9 }), "trunk", "hole")),
    only("hollow-tree"),
  ],
  [/^树干多粗$/, sky((t) => show(hollow({ thick: L(0.66, 1.6, t) }), "trunk", "hole")), only("hollow-tree")],
  [/^树洞多大$/, sky((t) => show(hollow({ hole: L(0.5, 1.55, t), thick: 1.2 }), "hole"))],
  [/^树冠多宽$/, sky((t) => show(hollow({ wide: L(0.55, 1.35, t) }), "crown")), only("hollow-tree")],
  [
    /^洞口挂盏灯$/,
    night(
      (t) =>
        mute(whole(hollow({ thick: 1.2, hole: 1.25 })), 0.12) +
        hollow({ thick: 1.2, hole: 1.25, lamp: L(0.03, 1, t) })[3][1],
    ),
  ],
  [/^几条老根$/, sky((t) => show(hollow({ roots: L(0, 8, t), thick: 0.95, hole: 0.01 }), "roots", "trunk"))],
  /* 高脚松 */
  [
    /^多高$/,
    sky((t) => measured(whole(parasol({ tall: L(22, 48, t), wide: L(0.7, 0.95, t) })), L(28, 3, t))),
    only("umbrella-pine"),
  ],
  [/^树干多粗$/, sky((t) => show(parasol({ thick: L(0.6, 2.3, t) }), "trunk")), only("umbrella-pine")],
  [/^树冠多宽$/, sky((t) => show(parasol({ wide: L(0.45, 1.2, t) }), "crown")), only("umbrella-pine")],
  [/^树冠多厚$/, sky((t) => show(parasol({ fat: L(0.5, 1.7, t) }), "crown"))],
  /* 雪松 */
  [/^几层枝条$/, sky((t) => dye(whole(T.fir({ n: L(3, 9, t), wide: 22, tall: 48 })), BLUE))],
  [/^枝条翘多少$/, sky((t) => dye(whole(T.fir({ n: 5, wide: 22, tall: 48, droop: L(1.6, -1.1, t) })), BLUE))],
  /* 倒木 */
  [/^多长$/, sky((t) => whole(lying({ long: L(0.5, 1.06, t) }))), only("fallen-tree")],
  [/^树干多粗$/, sky((t) => show(lying({ thick: L(0.55, 1.7, t) }), "trunk")), only("fallen-tree")],
  [/^树干多弯$/, sky((t) => show(lying({ bend: L(0, 1.3, t), sprouts: 1 }), "trunk")), only("fallen-tree")],
  [/^几根断枝$/, sky((t) => show(lying({ stubs: L(0, 5, t), sprouts: 0 }), "stubs"))],
  [/^冒几棵新芽$/, sky((t) => show(lying({ sprouts: L(0, 5, t), stubs: 1 }), "sprouts"))],
  [/^几朵蘑菇$/, sky((t) => show(lying({ shelves: L(0, 6, t), sprouts: 1 }), "shelves"))],
  /* 蒲葵 */
  [/^扇面多大$/, paper((t) => fanLeaf({ r: L(12, 31, t), stalk: 24 }))],
  [/^叶柄多长$/, paper((t) => fanLeaf({ r: 18, stalk: L(6, 38, t) }))],
  [/^一把几条褶$/, paper((_, v) => fanLeaf({ n: v, r: 29, stalk: 25 }))],
  [
    /^几片枯叶$/,
    sky(
      (t) =>
        show(T.palm({ bow: 0, tall: 36, len: 0.9 }), "trunk") +
        many(L(0, 7, t), (i, _, g) =>
          leaf(
            32,
            22,
            17 * g,
            4.6 * g,
            [90, 68, 112, 48, 132, 78, 102][i],
            ["#c9a270", "#b58a5c"][i % 2],
            "#94704c",
          ),
        ) +
        mute(T.palm({ bow: 0, tall: 36, len: 0.9 })[1][1], 0.3),
    ),
  ],
  [
    /^几串小果$/,
    sky(
      (t) =>
        mute(whole(T.palm({ bow: 0, tall: 36, len: 0.92 })), 0.35) +
        many(L(0, 5, t), (i, _, g) =>
          many(6, (j) => {
            const x = 32 + [-7, 7, 0, -13, 13][i],
              y = 24 + j * 3.4;
            return O(x + (j % 2 ? 1.7 : -1.7), y, 2.5 * g, j % 2 ? "#6f80ae" : "#54648f");
          }),
        ),
    ),
  ],
  /* 落羽杉 */
  [
    /^冒几个膝根$/,
    sky(
      (t) =>
        mute(dye(whole(T.fir({ wide: 13, tall: 52, trunk: 14 })), RUSTY), 0.3) +
        many(L(0, 8, t), (i, _, g) => {
          const x = [20, 45, 12, 53, 26, 39, 6, 58][i],
            h = [14, 16, 10, 11, 8, 9, 7, 8][i] * g;
          return (
            P(
              `M${f(x - h * 0.32)} 59Q${f(x - h * 0.24)} ${f(59 - h)} ${f(x)} ${f(59 - h)}T${f(x + h * 0.32)} 59Z`,
              K.wood,
            ) +
            P(
              `M${f(x + h * 0.02)} 59L${f(x + h * 0.04)} ${f(59 - h)}Q${f(x + h * 0.24)} ${f(59 - h)} ${f(x + h * 0.32)} 59Z`,
              K.woodD,
              0.7,
            )
          );
        }),
    ),
  ],
  /* 橡树、榕树 */
  [
    /^挂着秋千$/,
    sky(
      (t) =>
        mute(whole(T.cloudTree({ c: T.OAK, thick: 1.5, trunk: 20, r: 12, wide: 1.15 })), 0.3) +
        G(
          S("M46 27V49M55 27V49", H.rope, 1.6) +
            B(43, 48, 15, 3.6, 1.6, K.wood) +
            B(43, 48, 15, 1.5, 0.7, K.woodL),
          `translate(0 ${f((1 - t) * -20)})`,
          L(0.06, 1, t),
        ),
    ),
  ],
  [
    /^地上几颗橡子$/,
    paper((t) =>
      many(L(1, 7, t), (i, _, g) => {
        const [x, y, a] = [
          [32, 34, 20],
          [15, 18, -30],
          [49, 47, 50],
          [48, 15, -10],
          [15, 50, 70],
          [32, 12, 40],
          [32, 55, -50],
        ][i];
        return G(
          P("M-6.500-1Q-7 9 0 12Q7 9 6.500-1Z", "#c98f52") +
            P("M-3-1Q-3.500 7 0 11Q-7 9-6.500-1Z", "#e6b679") +
            P("M-8-1Q-8-8 0-8.500Q8-8 8-1Q0 1.500-8-1Z", "#8d6b48") +
            S("M0-8.500V-11.500", "#6f5238", 2.2),
          `translate(${x} ${y}) rotate(${a}) scale(${f(0.92 * g)})`,
        );
      }),
    ),
  ],
  [
    /^几根落地的气根$/,
    sky(
      (t) =>
        mute(whole(T.cloudTree({ c: T.PINE, thick: 1.7, trunk: 22, r: 11.5, wide: 1.3 })), 0.35) +
        many(L(0, 6, t), (i, _, g) => {
          const x = [13, 50, 21, 43, 7, 57][i];
          return P(
            `M${f(x - 1.7 * g)} 26H${f(x + 1.7 * g)}L${f(x + 2 * g)} 54L${f(x + 4 * g)} 58H${f(x - 4 * g)}L${f(x - 2 * g)} 54Z`,
            i % 2 ? K.wood : K.woodD,
          );
        }),
    ),
  ],
  [
    /^几缕垂着的气根$/,
    sky(
      (t) =>
        mute(whole(T.cloudTree({ c: T.PINE, thick: 1.7, trunk: 22, r: 11.5, wide: 1.3 })), 0.35) +
        many(L(0, 14, t), (i, _, g) =>
          S(
            `M${f(6 + ((i * 23) % 54))} 27q1 ${f((9 + R(i) * 10) * 0.5 * g)} 0 ${f((9 + R(i) * 10) * g)}`,
            "#a98d6e",
            1.7,
          ),
        ),
    ),
  ],
  [
    /^挂几条红布$/,
    sky(
      (t) =>
        mute(whole(T.cloudTree({ c: T.PINE, thick: 1.7, trunk: 22, r: 11.5, wide: 1.3 })), 0.35) +
        many(L(0, 8, t), (i, _, g) => {
          const x = [14, 48, 23, 41, 7, 56, 18, 52][i],
            y = [28, 28, 30, 30, 27, 27, 33, 33][i];
          return P(
            `M${f(x - 2)} ${y}h4l${f(0.6 * g)} ${f(13 * g)}l-2.600-2.400l-2.400 2.400Z`,
            i % 2 ? H.red : "#cf5a48",
          );
        }),
    ),
  ],
  /* 蓝花楹 */
  [
    /^一团几穗花$/,
    sky(
      (t) =>
        T.puff(32, 40, 13, T.VIOLET) +
        many(L(2, 11, t), (i, _, g) => {
          const a = ((-90 + (((i * 0.618) % 1) - 0.5) * 190) * Math.PI) / 180;
          return many(5, (j) => {
            const d = 11 + j * 4.2 * g;
            return O(
              32 + Math.cos(a) * d,
              40 + Math.sin(a) * d,
              (4.6 - j * 0.72) * g,
              T.VIOLET[j % 2 ? 1 : 0],
            );
          });
        }),
    ),
  ],
  [
    /^夹着几成嫩叶$/,
    sky(
      (t) =>
        whole(T.cloudTree({ c: T.VIOLET, r: 13, trunk: 11 })) +
        many(L(0, 12, t), (i, _, g) =>
          leaf(
            [14, 47, 26, 38, 50, 20, 33, 9, 55, 30, 42, 17][i],
            [32, 30, 18, 14, 40, 22, 30, 40, 24, 40, 26, 44][i],
            11 * g,
            2.8 * g,
            [200, -20, 230, -60, 10, 170, -90, 190, -30, 100, 30, 150][i],
            T.SPRING[i % 2],
            T.GREEN[2],
            false,
          ),
        ),
    ),
  ],
  /* 合欢 */
  [
    /^几朵花$/,
    sky(
      (t) =>
        mute(whole(T.cloudTree({ c: T.SPRING, r: 12.5, trunk: 13, wide: 1.1 })), 0.2) +
        many(L(1, 12, t), (i, _, g) => {
          const [x, y] = [
            [32, 14],
            [16, 26],
            [48, 25],
            [24, 19],
            [41, 18],
            [10, 33],
            [55, 33],
            [32, 27],
            [20, 36],
            [44, 35],
            [27, 10],
            [38, 9],
          ][i];
          return many(9, (j) => {
            const a = Math.PI + (j / 8) * Math.PI;
            return S(
              `M${x} ${y}l${f(Math.cos(a) * 6 * g)} ${f(Math.sin(a) * 6 * g)}`,
              j % 2 ? "#f08ea6" : "#f7b9c6",
              1.7,
            );
          });
        }),
    ),
    only("silk-tree"),
  ],
];

/* ---------- 几选一 ---------- */
/** 几个圆团拼一个树冠：[左右, 上下, 多大] */
const clumps = (l: [number, number, number][], stems: string, w = 5) =>
    S(stems, K.woodD, w + 0.6) +
    S(stems, K.wood, w * 0.7) +
    l.map(([x, y, r]) => T.puff(x, y, r, T.GREEN)).join(""),
  STEMS: Record<string, string> = {
    one: "M32 58V30",
    lean: "M24 58Q22 47 32 42T40 26",
    twin: "M31 58Q22 48 20 30M33 58Q42 48 44 30",
    clump: "M30 58Q20 48 17 32M32 58V30M34 58Q44 48 47 32",
    bend: "M32 58Q22 50 28 42T34 26",
    lie: "M14 57Q26 52 34 46T46 26",
    curl: "M28 58Q20 48 30 42T36 26",
    hang: "M18 58Q16 40 28 34T54 46",
  },
  stems = (k: string): Art =>
    sky(() =>
      k === "hang"
        ? clumps(
            [
              [28, 26, 9],
              [54, 44, 8],
            ],
            STEMS.hang,
          )
        : clumps(
            k === "twin"
              ? [
                  [19, 22, 11],
                  [45, 22, 11],
                ]
              : k === "clump"
                ? [
                    [17, 25, 9.5],
                    [47, 25, 9.5],
                    [32, 18, 12],
                  ]
                : [[STEM_TOP[k] ?? 32, 20, 14]],
            STEMS[k],
          ),
    ),
  STEM_TOP: Record<string, number> = { lean: 40, lie: 46, bend: 34, curl: 36 },
  crowns: Record<string, [number, number, number][]> = {
    one: [[32, 26, 17]],
    two: [
      [23, 26, 13.5],
      [45, 30, 10],
    ],
    three: [
      [17, 32, 10],
      [47, 31, 9.6],
      [32, 20, 12.6],
    ],
    stack: [
      [32, 32, 13],
      [33, 14, 8.6],
    ],
    side: [
      [40, 25, 14],
      [17, 34, 6.4],
    ],
    gap: [
      [32, 32, 13],
      [41, 18, 8.6],
    ],
    round: [
      [18, 32, 10],
      [46, 32, 10],
      [32, 20, 13],
    ],
    flat: [
      [13, 29, 8.4],
      [51, 29, 8.4],
      [25, 25, 9.4],
      [40, 25, 9.4],
    ],
    tall: [
      [27, 38, 9.6],
      [38, 29, 9],
      [29, 19, 8],
      [33, 9, 6],
    ],
    high: [
      [23, 22, 8],
      [42, 21, 8],
      [32, 13, 9],
    ],
  },
  crown = (k: string): Art =>
    sky(
      () =>
        (k === "gap" ? S("M27 24L18 11", K.woodD, 3) : "") +
        clumps(crowns[k], k === "side" ? "M26 58Q27 48 38 32" : "M32 58V34"),
    ),
  /** 一截树干，凑近看：身上有的那一样画在上面 */
  bark = (d: string): Art =>
    sky(
      () =>
        P("M17 66Q22 58 21 40V-2H43V40Q42 58 47 66Z", K.wood) +
        P("M34 66V-2H43V40Q42 58 47 66Z", K.woodD, 0.55) +
        d,
    ),
  EXTRA: Record<string, Art> = {
    none: bark(""),
    hollow: bark(O(32, 30, 9.5, K.woodL, 13) + O(32, 30, 7, "#5b4038", 10.4)),
    stub: bark(
      S("M36 36L54 22", K.woodD, 8) +
        S("M36 35L53 21.500", K.wood, 5) +
        O(54.5, 21.5, 3.4, "#efd0a2", 4, 1, 38),
    ),
    ivy: bark(
      S("M20 58Q44 50 42 38T22 20T42 2", "#7d6a4c", 2) +
        many(9, (i) =>
          leaf(
            [24, 34, 42, 40, 31, 23, 24, 34, 41][i],
            [56, 52, 44, 36, 30, 24, 17, 10, 5][i],
            9.5,
            4.2,
            [140, 60, -20, 210, 80, 170, -40, 60, 0][i],
            T.GREEN[i % 2],
            T.GREEN[2],
            false,
          ),
        ),
    ),
    nest: bark(
      S("M38 42L60 33", K.woodD, 6) +
        O(53, 28, 10.5, "#8a6a4e", 6) +
        O(53, 26, 9.4, "#c9a36c", 3.6) +
        O(49.5, 23.6, 2.9, "#d6e8e8", 3.6) +
        O(55.5, 23.4, 2.9, "#eee5d2", 3.6) +
        S("M43 29Q53 36 63 28", "#e2c08a", 2),
    ),
    shelf: bark(
      many(3, (i) => {
        const y = 42 - i * 13,
          x = i % 2 ? 40 : 26;
        return (
          P(`M${x - 10} ${y}Q${x} ${y - 13} ${x + 10} ${y}Q${x} ${y + 5} ${x - 10} ${y}Z`, "#e2a873") +
          P(`M${x - 10} ${y}Q${x} ${y + 5} ${x + 10} ${y}Q${x} ${y + 1.6} ${x - 10} ${y}Z`, "#f7e8cd")
        );
      }),
    ),
    roots: sky(
      () =>
        [
          [-1, 0],
          [1, 0],
          [-1, 1],
          [1, 1],
          [0.12, 2],
        ]
          .map(([s, k]) =>
            S(
              `M${f(32 + s * 6)} ${f(47 + k * 2)}Q${f(32 + s * 13)} ${f(50 + k * 3)} ${f(32 + s * (25 - k * 7))} ${f(56 + k * 3)}`,
              s > 0 ? K.woodD : K.wood,
              5.4 - k * 0.5,
            ),
          )
          .join("") + T.bole(32, 53, 60, 8),
    ),
    moss: bark(
      clip(
        "M17 66Q22 58 21 40V-2H43V40Q42 58 47 66Z",
        O(24, 44, 10, "#86ad57", 13) +
          O(23, 43, 8.4, "#acc96c", 11) +
          O(38, 18, 6.4, "#86ad57", 8) +
          O(37.5, 17, 5.2, "#acc96c", 6.6) +
          O(38, 56, 6, "#9cbf60", 5),
      ),
    ),
  },
  season = (k: string): Art =>
    paper(() =>
      k === "bud"
        ? S("M10 60Q26 44 32 30T54 8", K.wood, 4) +
          [
            [24, 40, 8],
            [38, 22, 9],
            [47, 34, 6.4],
            [52, 10, 6.4],
          ]
            .map(([x, y, r]) => T.plumBud(x, y, r, -40))
            .join("")
        : k === "fall"
          ? flower(32, 24, 15, { wide: 1.1, c: "#f4a8b8", l: "#fbd0d8" }) +
            [
              [14, 50, 20],
              [34, 55, -30],
              [50, 47, 60],
              [24, 59, 100],
            ]
              .map(([x, y, a]) => leaf(x, y, 10, 4.4, a, "#f7bcc8", "#ee9fb0", false))
              .join("")
          : flower(32, 32, 24, { wide: 1.12, c: "#f4a8b8", l: "#fbd0d8" }),
    );
const table = <V extends string>(keys: readonly V[], draw: (k: V) => Art) =>
  Object.fromEntries(keys.map((k) => [k, draw(k)])) as Record<string, Art>;
export const grovePicks: Pick[] = [
  [
    /^树干样子$/,
    {
      ...table(["one", "lean", "twin", "clump", "bend", "lie", "curl", "hang"], stems),
      bottle: sky(() => whole(baobab({ belly: 1.2 }))),
      drum: sky(() => whole(baobab({ belly: -0.2, thick: 0.9 }))),
      pair: sky(
        () =>
          zoom(whole(baobab({ belly: 0.4, n: 3 })), 0.72, 14, 58) +
          zoom(whole(baobab({ belly: 0.4, n: 3 })), 0.56, 62, 58),
      ),
    },
  ],
  [
    /^树冠样子$/,
    {
      ...table(["one", "two", "three", "stack", "side", "gap", "round", "flat", "tall", "high"], crown),
    },
    /^(round|flower|fruit|autumn|lemon|cherry|ginkgo|maple|oak|banyan|jacaranda|silk|birch|hollow)-tree$/,
  ],
  [/^身上有什么$/, EXTRA],
  [/^开到几成$/, table(["full", "bud", "fall"], season)],
  [
    /^结什么果$/,
    {
      apple: paper(
        () => T.fruitAt(32, 35, 20) + S("M32 16Q33 9 38 6", K.woodD, 3.4) + leaf(33, 13, 15, 5, -20),
      ),
      pear: paper(
        () =>
          P("M32 10Q39 11 39 21Q50 30 48 42Q45 57 32 57T16 42Q14 30 25 21Q25 11 32 10Z", "#c9b04c") +
          P("M31 11Q37 13 37 22Q46 31 44 42Q41 53 31 53T18 42Q17 31 27 22Q26 12 31 11Z", "#ecd873") +
          S("M32 11Q32 6 36 4", K.woodD, 3.2),
      ),
      orange: paper(
        () => T.fruitAt(32, 36, 20, "#f0a04c") + leaf(32, 17, 17, 6, -28) + leaf(32, 17, 14, 5, 200),
      ),
      plum: paper(
        () =>
          T.fruitAt(32, 36, 18, "#a878a8") +
          S("M32 19Q32 10 38 7", K.woodD, 3) +
          S("M32 20Q27 34 32 52", "#8a5c8c", 1.8, 0.6),
      ),
      cherry: paper(
        () =>
          S("M21 42Q24 20 40 8M43 40Q42 22 40 8", "#7f9a52", 2.6) +
          T.fruitAt(20, 45, 11.5, "#d9525c") +
          T.fruitAt(44, 43, 11.5, "#d9525c") +
          leaf(40, 8, 15, 5, 20),
      ),
    },
  ],
  [
    /^几棵$/,
    {
      one: sky(() => whole(T.palm({ bow: 0.2, tall: 36 }))),
      twin: sky(
        () =>
          zoom(whole(T.palm({ bow: -0.6, tall: 30, len: 0.8 })), 0.74, 60, 58) +
          zoom(whole(T.palm({ bow: 0.5, tall: 40 })), 0.92, 18, 58),
      ),
      three: sky(
        () =>
          zoom(whole(T.palm({ bow: -0.8, tall: 30, len: 0.8 })), 0.66, 64, 58) +
          zoom(whole(T.palm({ bow: 0.8, tall: 30, len: 0.8 })), 0.62, -4, 58) +
          zoom(whole(T.palm({ bow: 0.1, tall: 40 })), 0.9, 32, 58),
      ),
      low: sky(() => T.crown(32, 52, 1.05, 0.9, 9)),
    },
    /palm/,
  ],
  [
    /^几棵$/,
    {
      one: sky(() => dye(whole(T.fir({ wide: 14, tall: 52 })), RUSTY)),
      pair: sky(() =>
        dye(whole(T.fir({ wide: 10, tall: 34, x: 48 })) + whole(T.fir({ wide: 13, tall: 52, x: 25 })), RUSTY),
      ),
    },
    /cypress/,
  ],
  /* 柱形树、杉树、柳树、雪松各有各的几种外形 */
  [
    /^树冠样子$/,
    {
      spindle: sky(() => whole(T.columnTree({ w: 12, tall: 50 }))),
      drop: sky(
        () =>
          T.bole(32, 58, 12, 2.6) +
          P("M32 3Q48 34 45 45Q42 53 32 53T19 45Q16 34 32 3Z", T.GREEN[2]) +
          P("M31 6Q40 34 38 44Q36 50 30 50T21 44Q19 34 31 6Z", T.GREEN[1]),
      ),
      pillar: sky(
        () =>
          T.bole(32, 58, 12, 2.6) + B(19, 6, 26, 46, 13, T.GREEN[2]) + B(20.5, 7.5, 18, 42, 9, T.GREEN[1]),
      ),
      steps: sky(
        () =>
          T.bole(32, 58, 14, 2.6) +
          T.puff(32, 42, 13, T.GREEN) +
          T.puff(32, 26, 10.4, T.GREEN) +
          T.puff(32, 13, 7.6, T.GREEN),
      ),
      twin: sky(
        () =>
          zoom(whole(T.columnTree({ w: 11, tall: 50 })), 0.92, 14, 58) +
          zoom(whole(T.columnTree({ w: 11, tall: 40 })), 0.8, 74, 58),
      ),
    },
    /^column-tree$/,
  ],
  [
    /^树冠样子$/,
    {
      cone: sky(() => whole(T.fir({ wide: 21, tall: 50 }))),
      open: sky(
        () =>
          T.bole(32, 58, 50, 2.6) +
          [
            [48, 23],
            [35, 18],
            [22, 13],
            [10, 8],
          ]
            .map(([y, w]) =>
              P(
                `M32 ${y - 8}Q${32 + w * 0.5} ${y - 5} ${32 + w} ${y + 3}Q32 ${y - 1} ${32 - w} ${y + 3}Q${32 - w * 0.5} ${y - 5} 32 ${y - 8}Z`,
                T.PINE[1],
              ),
            )
            .join(""),
      ),
      bent: sky(() => G(whole(T.fir({ wide: 19, tall: 48 })), "translate(-14 0) skewX(-14) translate(14 0)")),
      pair: sky(
        () => whole(T.fir({ wide: 9, tall: 27, x: 51 })) + whole(T.fir({ wide: 17, tall: 50, x: 25 })),
      ),
    },
    /^fir-tree$/,
  ],
  [
    /^树冠样子$/,
    {
      cone: sky(() => dye(whole(T.fir({ wide: 21, tall: 50, n: 6 })), BLUE)),
      flat: sky(
        () =>
          T.bole(32, 58, 46, 3) +
          [
            [46, 23],
            [34, 22],
            [22, 20],
            [11, 17],
          ]
            .map(([y, w]) => O(32, y, w, BLUE[2], 4.6) + O(30, y - 1.4, w * 0.84, BLUE[1], 3))
            .join(""),
      ),
      side: sky(
        () =>
          T.bole(24, 58, 46, 3, 6) +
          [
            [46, 21, 38],
            [34, 17, 38],
            [22, 13, 37],
            [11, 8, 34],
          ]
            .map(([y, w, x]) => O(x, y, w, BLUE[2], 4.6) + O(x - 2, y - 1.4, w * 0.84, BLUE[1], 3))
            .join(""),
      ),
    },
    /^cedar-tree$/,
  ],
  [
    /^树冠样子$/,
    {
      round: sky(() => whole(T.willow({ hang: 0.9 }))),
      side: sky(() => whole(T.willow({ hang: 0.95, blow: 0.9, bend: 1 }))),
    },
    /^willow-tree$/,
  ],
  [
    /^树冠样子$/,
    {
      round: sky(() => dye(whole(T.willow({ hang: 0.9 })), T.CHERRY)),
      side: sky(() => dye(whole(T.willow({ hang: 0.95, blow: 0.9, bend: 1 })), T.CHERRY)),
    },
    /^weeping-cherry$/,
  ],
  [
    /^开什么花$/,
    {
      five: paper(() => flower(32, 32, 24, { wide: 1.12, c: "#f4a8b8", l: "#fbd0d8" })),
      double: paper(
        () =>
          flower(32, 32, 25, { wide: 1.12, c: "#ee93a6", l: "#f7b9c6" }) +
          G(flower(0, 0, 15, { wide: 1.12, c: "#f7bcc8", l: "#fde0e6" }), "translate(32 32) rotate(36)"),
      ),
    },
  ],
  [
    /^怎么长$/,
    {
      round: sky(() => whole(T.bambooStand({ n: 5, sprays: 1.4 }))),
      row: sky(() => whole(T.bambooStand({ n: 5, room: 1.7, nod: 0.05, sprays: 1.4 }))),
      sweep: sky(() =>
        G(whole(T.bambooStand({ n: 4, sprays: 1.6, nod: 0.2 })), "translate(16 0) skewX(-18) translate(4 0)"),
      ),
    },
    /bamboo/,
  ],
  [
    /^叶子样子$/,
    {
      round: paper(() => T.leafOf("round", 46, T.SPRING)),
      heart: paper(
        () =>
          P("M32 56Q8 40 10 24Q13 10 24 12Q30 13 32 20Q34 13 40 12Q51 10 54 24Q56 40 32 56Z", T.SPRING[1]) +
          P("M32 56Q56 40 54 24Q51 10 40 12Q34 13 32 20Z", T.SPRING[2], 0.55) +
          S("M32 22V50", T.SPRING[0], 2),
      ),
      long: paper(() => T.leafOf("willow", 54, T.SPRING)),
    },
    /sapling/,
  ],
  [
    /^怎么扶着$/,
    {
      one: sky(() => show(T.sapling({ stake: 1, tall: 43 }), "stake")),
      three: sky(
        () =>
          mute(whole(T.sapling({ tall: 43 }))) +
          S("M12 59L35 24M52 59L29 24M32 60V22", H.straw, 3.4) +
          S("M27 29H37", H.rope, 3),
      ),
      ring: sky(
        () =>
          mute(whole(T.sapling({ tall: 43 }))) +
          many(6, (i) => B(9.4 + i * 8.2, 40, 4, 20, 1.6, i % 2 ? H.straw : H.strawL)) +
          S("M9 46H55M9 54H55", H.ropeD, 2.4),
      ),
    },
  ],
  [
    /^挂些什么$/,
    {
      balls: paper(() => T.bauble(22, 14, 15, H.red) + T.bauble(46, 30, 12, H.gold)),
      bows: paper(
        () =>
          P("M32 28Q14 8 8 20Q6 34 32 30Q58 34 56 20Q50 8 32 28Z", H.red) +
          P("M30 30L20 54L27 51L31 57L34 32ZM34 30L44 54L37 51L33 57L30 32Z", H.redD) +
          O(32, 29, 6, H.redL, 5.4),
      ),
      canes: paper(
        () =>
          S("M24 58V24Q24 10 35 10T46 24", "#fff6ea", 9) +
          many(5, (i) => S(`M20.500 ${54 - i * 9}L27.500 ${49 - i * 9}`, H.red, 4)) +
          S("M29 11.500L33 17.500M43 14L38.500 19", H.red, 4),
      ),
    },
  ],
  [
    /^树尖上$/,
    {
      star: sky(
        () => mute(zoom(whole(T.fir({ n: 4, wide: 19, tall: 42 })), 1.5, 32, 14)) + T.star(32, 20, 14),
        70,
      ),
      bow: sky(
        () =>
          mute(zoom(whole(T.fir({ n: 4, wide: 19, tall: 42 })), 1.5, 32, 14)) +
          P("M32 21Q18 6 14 15Q12 26 32 23Q52 26 50 15Q46 6 32 21Z", H.red) +
          P("M31 23L24 38L30 36ZM33 23L40 38L34 36Z", H.redD) +
          O(32, 22, 4.4, H.redL),
        70,
      ),
    },
  ],
  [
    /^树底下$/,
    {
      none: sky(() => whole(T.fir({ wide: 20, tall: 50 }))),
      gifts: sky(
        () =>
          mute(whole(T.fir({ wide: 20, tall: 52, trunk: 12 })), 0.35) +
          B(8, 44, 17, 14, 1.6, H.gold) +
          B(14.6, 44, 4, 14, 0, H.red) +
          B(39, 41, 18, 17, 1.6, H.red) +
          B(46, 41, 4, 17, 0, H.goldL) +
          S("M16.500 43q-5-6-7-2M16.500 43q5-6 7-2", H.red, 2.4) +
          S("M48 40q-5-6-7-2M48 40q5-6 7-2", H.goldL, 2.4),
      ),
      tub: sky(
        () =>
          mute(whole(T.fir({ wide: 18, tall: 50, trunk: 16 })), 0.35) +
          P("M19 42H45L42 59H22Z", K.wood) +
          P("M35 42H45L42 59H34Z", K.woodD, 0.6) +
          S("M20 46.500H44M21.500 54.500H42.500", "#8b8e94", 2.4),
      ),
    },
  ],
  [
    /^什么时候$/,
    {
      fruit: sky(() => whole(T.roundTree({ deco: "fruit", r: 21, trunk: 11, n: 7, big: 1.2 }))),
      bloom: sky(() =>
        onTips(15, (x, y, g) => flower(x, y, 6 * g, { wide: 1.1, c: "#f07f9b", l: "#f9b3c2" })),
      ),
    },
    /peach/,
  ],
  [
    /^种在哪$/,
    {
      pot: sky(
        () =>
          T.bole(32, 46, 22, 2.4) +
          T.canopy(32, 21, 15, T.GREEN) +
          P("M20 42H44L41 59H23Z", "#cf8a66") +
          B(18, 39, 28, 5.6, 2, "#e0a07c"),
      ),
      ground: sky(() => whole(T.roundTree({ r: 18, trunk: 17 }))),
    },
    /lemon/,
  ],
  [
    /^根那头$/,
    {
      roots: sky(() => show(lying({ sprouts: 0, stubs: 1 }), "trunk", "stubs")),
      sawn: sky(
        () =>
          B(6, 34, 50, 17, 7, K.wood) +
          B(6, 43, 50, 8, 4, K.woodD, 0.6) +
          O(54, 42.5, 5.4, "#efd0a2", 8.6) +
          O(54, 42.5, 2.6, "#d5a479", 4.4) +
          O(8, 42.5, 4, K.woodD, 8.4),
      ),
    },
  ],
  [
    /^树头底下$/,
    {
      none: sky(() => whole(T.palm({ bow: 0, tall: 36, len: 0.92 }))),
      dry: sky(
        () =>
          T.palm({ bow: 0, tall: 36 })[0][1] +
          many(6, (i) =>
            leaf(32, 22, 18, 4.8, [90, 68, 112, 48, 132, 78][i], ["#c9a270", "#b58a5c"][i % 2], "#94704c"),
          ) +
          T.palm({ bow: 0, tall: 36, len: 0.92 })[1][1],
      ),
      bloom: sky(
        () =>
          whole(T.palm({ bow: 0, tall: 36, len: 0.92 })) +
          many(4, (i) =>
            many(5, (j) =>
              O(
                32 + [-8, 8, -3, 4][i] + (j % 2 ? 1.4 : -1.4),
                24 + j * 3.6,
                2.4 - j * 0.24,
                j % 2 ? "#f6e3a8" : "#e6c26c",
              ),
            ),
          ),
      ),
    },
  ],
];
