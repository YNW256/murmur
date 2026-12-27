/** 脚边小草的小图：石头脚下长一圈，土露在外面。所有东西共用 */
import { C, G, L, O, P, S, clamp, f, flower, inside, kinds, many, mix, shadow, type Art } from "./kit";
import { K } from "./parts";
import { mute, type Draw, type Pick, type Pt, type Rule } from "./stage";

/** 圆头的宽叶：根细头宽，根在 (x, y)，朝 deg。一半亮一半暗，中间一道浅的 */
const paddle = (x: number, y: number, q: number, w: number, deg: number, c: string, d: string) =>
  q < 0.6
    ? ""
    : G(
        P(
          `M0 ${f(-w * 0.16)}C${f(q * 0.26)} ${f(-w * 0.2)} ${f(q * 0.4)} ${f(-w * 0.62)} ${f(q * 0.72)} ${f(-w * 0.6)}Q${f(q)} ${f(-w * 0.5)} ${f(q)} 0Q${f(q)} ${f(w * 0.5)} ${f(q * 0.72)} ${f(w * 0.6)}C${f(q * 0.4)} ${f(w * 0.62)} ${f(q * 0.26)} ${f(w * 0.2)} 0 ${f(w * 0.16)}Z`,
          c,
        ) +
          P(
            `M0 0H${f(q)}Q${f(q)} ${f(w * 0.5)} ${f(q * 0.72)} ${f(w * 0.6)}C${f(q * 0.4)} ${f(w * 0.62)} ${f(q * 0.26)} ${f(w * 0.2)} 0 ${f(w * 0.16)}Z`,
            d,
          ) +
          S(`M${f(q * 0.14)} 0H${f(q * 0.78)}`, mix(c, "#fbffd6", 0.5), Math.max(0.7, w * 0.11)),
        `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
      );
const LIT = mix(C.grass, C.grassL, 0.55);
/** 一丛立着的宽叶，四片。k 多大，tall 多高：越高收得越拢 */
const shoots = (x: number, y: number, k: number, tall = 1, lean = 0) => {
  const up = clamp(tall - 1) * 16,
    /* 矮的叶子也窄一点，不然像卷心菜 */
    w = k * Math.min(1, 0.5 + 0.5 * tall);
  return k < 0.03
    ? ""
    : paddle(x, y, 13 * k * tall, 6.6 * w, -152 + up + lean * 0.6, C.grassD, mix(C.grassD, C.grassX, 0.6)) +
        paddle(
          x,
          y,
          13.5 * k * tall,
          6.6 * w,
          -30 - up + lean * 0.6,
          C.grassD,
          mix(C.grassD, C.grassX, 0.6),
        ) +
        paddle(x - 0.6 * k, y, 18.5 * k * tall, 7.6 * w, -114 + up * 0.4 + lean, C.grass, C.grassD) +
        paddle(x + 0.8 * k, y, 20 * k * tall, 7.8 * w, -72 + lean, LIT, C.grass);
};
/** 一片圆叶，根在原点朝右 */
const pad = (q: number, w: number, c: string, d: string) =>
  P(
    `M0 0C${f(q * 0.2)} ${f(-w * 0.2)} ${f(q * 0.3)} ${f(-w * 0.62)} ${f(q * 0.66)} ${f(-w * 0.62)}Q${f(q)} ${f(-w * 0.56)} ${f(q)} 0Q${f(q)} ${f(w * 0.56)} ${f(q * 0.66)} ${f(w * 0.62)}C${f(q * 0.3)} ${f(w * 0.62)} ${f(q * 0.2)} ${f(w * 0.2)} 0 0Z`,
    c,
  ) + (d ? S(`M${f(q * 0.24)} 0H${f(q * 0.66)}`, d, Math.max(0.8, w * 0.12)) : "");
/** 贴着地的一朵圆叶，斜着看是扁的：外面一圈深的，里面几片浅的 */
const rosette = (x: number, y: number, r: number, turn = 0) => {
  /* 一圈里一片深一片浅，片片分得开 */
  const layer = (n: number, q: number, from: number, wide: number, c: string[], under: string) =>
    Array.from({ length: n }, (_, i): Pt => [from + turn + (i * 360) / n, i])
      .sort(([a], [b]) => Math.sin((a * Math.PI) / 180) - Math.sin((b * Math.PI) / 180))
      .map(
        ([a, i]) =>
          G(pad(r * q, r * q * wide, under, ""), `translate(0 ${f(r * 0.12)}) rotate(${f(a)})`) +
          G(
            pad(r * q, r * q * wide, c[i % c.length], mix(c[i % c.length], "#fbffd6", 0.35)),
            `rotate(${f(a)})`,
          ),
      )
      .join("");
  return r < 0.5
    ? ""
    : G(
        layer(6, 1.06, 30, 0.72, [mix(C.grassD, C.grass, 0.5), C.grassD], C.grassX) +
          layer(4, 0.66, 45, 0.9, [LIT, C.grass], C.grassD),
        `translate(${f(x)} ${f(y)}) scale(1 .7)`,
      );
};
/** 小白花，茎从 (x, y) 往上 */
const bloom = (x: number, y: number, h: number, r: number, lean = 0) =>
  r < 0.4
    ? ""
    : S(`M${f(x)} ${f(y)}Q${f(x)} ${f(y - h * 0.6)} ${f(x + lean)} ${f(y - h)}`, C.grassD, 1.8) +
      flower(x + lean, y - h, r, { ...kinds.white, elev: 58, turn: lean * 9 });

/** 中间那块石头，压淡一点，把地方让给草：顶上亮、左边中、右边暗，每面里再磨出一小块 */
const flatFace = (p: Pt[], c: string) =>
  `<path d="M${p.map((q) => q.join(" ")).join("L")}Z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`;
const boulder = mute(
  P(
    "M9.500 48Q8.500 36 15 26Q19 19 27 14Q36 9.500 44 13.500Q51 18 54.500 29Q57 38 55.500 47Q50 51.500 32 51.500Q13 51.500 9.500 48Z",
    K.stoneX,
  ) +
    flatFace(
      [
        [11, 47],
        [11.4, 37],
        [16, 27],
        [27, 31],
        [25, 50],
        [16, 49.6],
      ],
      K.stone,
    ) +
    flatFace(
      [
        [11.2, 40],
        [16, 27],
        [21.5, 29.2],
        [18, 42],
      ],
      mix(K.stone, K.stoneL, 0.45),
    ) +
    flatFace(
      [
        [27, 31],
        [42, 29],
        [46, 41],
        [41, 50.4],
        [25, 50],
      ],
      mix(K.stoneD, K.stone, 0.35),
    ) +
    flatFace(
      [
        [27, 31],
        [35, 30],
        [33, 42],
        [26, 43],
      ],
      mix(K.stoneD, K.stone, 0.75),
    ) +
    flatFace(
      [
        [42, 29],
        [50, 20.5],
        [53.6, 30],
        [54.6, 45],
        [48, 49.4],
        [41, 50.4],
        [46, 41],
      ],
      mix(K.stoneX, K.stoneD, 0.6),
    ) +
    flatFace(
      [
        [42, 29],
        [50, 20.5],
        [53.4, 31],
        [47, 39],
      ],
      K.stoneD,
    ) +
    flatFace(
      [
        [16, 27],
        [20, 20.5],
        [28, 14.6],
        [36, 12],
        [44, 14.6],
        [50, 20.5],
        [42, 29],
        [27, 31],
      ],
      K.stoneL,
    ) +
    flatFace(
      [
        [20, 20.5],
        [28, 14.6],
        [36, 12],
        [38, 18.5],
        [27, 24],
      ],
      mix(K.stoneL, "#fbf6ea", 0.5),
    ),
  0.16,
);
/** 土地、石头、影子。back 是长在石头后面的 */
const spot = (front: string, back = "") =>
  [
    [5, 9, 0],
    [55, 7, 1],
    [27, 3, 1],
    [61, 25, 0],
    [3, 29, 1],
    [6, 61, 0],
    [42, 62, 0],
  ]
    .map(([x, y, d]) => O(x, y, 6, d ? C.soilD : C.soilL, 2.2, d ? 0.4 : 0.9, -12))
    .join("") +
  shadow(33, 47, 27, 0.3, 7, C.soilX) +
  back +
  boulder +
  front;
const scene = (d: Draw): Art => ["soil", (t, v) => inside(d(t, v))];

/** 脚边一圈的位置，从后往前画；先长的编号小。[x, y, 第几个长, 是不是立着的] */
const ROUND: [number, number, number, number][] = [
  [8, 40, 6, 1],
  [56, 39, 8, 1],
  [5, 48, 10, 0],
  [59, 47, 4, 0],
  [13, 49, 0, 1],
  [50, 49, 2, 1],
  [22, 54, 5, 0],
  [42, 54, 1, 0],
  [32, 56, 7, 1],
  [12, 58, 3, 0],
  [53, 58, 9, 0],
  [31, 62, 11, 0],
];
const ring = (n: number) =>
  ROUND.map(([x, y, i, up]) => {
    const g = clamp(n - i),
      k = g * g * (3 - 2 * g);
    return up ? shoots(x, y + 1, 0.94 * k, 1, (32 - x) * -0.5) : rosette(x, y, 9.8 * k, i * 25);
  }).join("");
const tall = (t: number) =>
  many(5, (i) => {
    const [x, y, k]: Pt | number[] = [
      [9, 47, 0.95],
      [55, 47, 0.95],
      [20, 56, 1.05],
      [45, 56, 1.05],
      [32, 60, 1.15],
    ][i];
    return shoots(x, y, k, L(0.42, 1.85, t), (32 - x) * -0.4);
  });

/** 一株花站在草里，脚下空出来的那块土有多大 */
const bald = (t: number) =>
  O(32, 48, L(0, 25, Math.sqrt(t)), C.soilL, L(0, 12.5, Math.sqrt(t))) +
  (t > 0.04 ? O(32, 49.5, L(0, 19, Math.sqrt(t)), C.soilD, L(0, 8, Math.sqrt(t)), 0.5) : "") +
  shadow(33, 50, 12, 0.28, 4.5, C.grassX) +
  shoots(32, 51, 1.05, 1.1) +
  bloom(27, 49, 24, 7.5, -7) +
  bloom(38, 49, 31, 9, 3) +
  many(6, (i) => {
    const [x, y, out]: Pt | number[] = [
      [22, 52, -1],
      [43, 52, 1],
      [32, 56, 0],
      [14, 56, -1],
      [51, 56, 1],
      [32, 62, 0],
    ][i];
    return shoots(
      x + out * 7 * t,
      y + 3 * t,
      i < 3 ? 0.8 * clamp(1.15 - t * 2.4) : 0.85,
      0.8,
      (32 - x) * -0.5,
    );
  });

export const foot: Rule[] = [
  [/^露土$/, ["grass", (t) => inside(bald(t))]],
  [/^小草密度$/, scene((t) => spot(ring(L(1, 12, t))))],
  [/^小草高度$/, scene((t) => spot(tall(t)))],
];
export const footPicks: Pick[] = [
  [
    /^小草种类$/,
    {
      /* 左边立着的宽叶，右边贴地的圆叶，一样一半 */
      mix: scene(() =>
        spot(shoots(12, 53, 1.55, 1, -8) + rosette(55, 48, 11) + rosette(33, 60, 11.5) + rosette(51, 58, 13)),
      ),
      broad: scene(() =>
        spot(shoots(10, 50, 1.25, 1, -12) + shoots(54, 50, 1.25, 1, 12) + shoots(32, 60, 1.5, 1, 0)),
      ),
      round: scene(() =>
        spot(rosette(9, 48, 12) + rosette(55, 47, 12) + rosette(21, 58, 13) + rosette(44, 57, 13.5)),
      ),
      bloom: scene(() =>
        spot(
          rosette(9, 49, 11) +
            rosette(54, 49, 12) +
            bloom(13, 52, 19, 7.8, -2.4) +
            bloom(50, 52, 23, 8.2, 2.6) +
            bloom(30, 58, 17, 8, -1) +
            rosette(31, 60, 13),
        ),
      ),
      none: scene(() =>
        spot(
          O(12, 55, 2.6, C.soilX, 1.7, 0.7) +
            O(50, 57, 3.2, C.soilX, 2, 0.7) +
            O(11.4, 54.4, 2.2, "#c9b59a", 1.4) +
            O(49.2, 56.2, 2.8, "#c9b59a", 1.7) +
            O(30, 59, 1.8, "#c9b59a", 1.2),
        ),
      ),
    },
  ],
];
