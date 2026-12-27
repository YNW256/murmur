/** 围栏、桌椅箱桶、灯、水边和过冬的小东西自己的小图 */
import { B, C, G, L, O, P, R, S, clamp, clip, f, flower, kinds, leaf, many, mix, spin } from "./kit";
import * as p from "./parts";
import {
  lying,
  showStone,
  H,
  air,
  coils,
  crateBox,
  deep,
  grass,
  knot,
  lake,
  loop,
  measured,
  mute,
  on,
  pg,
  pool,
  show,
  sky,
  stake,
  stick,
  type Parts,
  type Pick,
  type Rule,
  pumpkin,
  type Pt,
  paper,
} from "./stage";

const { K } = p;

/* ---------- 围栏 ---------- */
/** 一排木桩。gap 是桩距，uneven 高低差多少 */
export const stakes = (o: { w?: number; gap?: number; uneven?: number; h?: number } = {}): Parts => {
  const { w = 8, gap = 15, uneven = 0.3, h = 32 } = o,
    /* 从正中往两边排：桩距变大，两头的走出画面，中间的不跳 */
    k = Math.ceil(35 / gap),
    n = k * 2 + 1,
    x = (i: number) => 32 + (i - k) * gap,
    top = (i: number) => 56 - h * (1 + (R(i - k + 42) - 0.5) * uneven);
  return [
    ["post", many(n, (i) => stake(x(i), top(i), 57, w))],
    [
      "rope",
      many(n - 1, (i) => {
        const [a, b] = [top(i) + 8, top(i + 1) + 8];
        return S(
          `M${f(x(i))} ${f(a)}Q${f(x(i) + gap / 2)} ${f(Math.max(a, b) + 4)} ${f(x(i + 1))} ${f(b)}`,
          H.rope,
          2.6,
        );
      }) +
        many(n, (i) => S(`M${f(x(i) - w / 2)} ${f(top(i) + 8.4)}q${f(w / 2)} 2.400 ${f(w)} 0`, H.rope, 3.2)),
    ],
  ];
};
/** 横杆栅栏：两根立柱夹着横木 */
export const rail = (o: { w?: number; uneven?: number; gap?: number; run?: boolean } = {}): Parts => {
  const { w = 8, uneven = 0, gap = 38, run = false } = o,
    /* 两根的左右摆正，三根起从左边第一根排过去 */
    n = gap > 24 && !run ? 2 : Math.ceil(64 / gap),
    x = (i: number) => (run ? 9 + i * gap : 32 + (i - (n - 1) / 2) * gap);
  return [
    ["rail", [27, 41].map((y) => stick(-2, y, 66, y, 5)).join("")],
    ["post", many(n, (i) => stake(x(i), 18 + (i % 2 ? 1 : -0.3) * uneven * 9, 57, w))],
  ];
};
/**
 * 小木门：两根圆柱，中间一扇板门。round 顶上多圆，n 几块门板，strap 铁箍伸到几成，open 开多大（0 关着，1 大敞着）
 */
const door = (
  o: {
    h?: number;
    w?: number;
    post?: number;
    round?: number;
    n?: number;
    strap?: number;
    open?: number;
  } = {},
): Parts => {
  const { h = 1, w = 1, post = 1, round = 1, n = 5, strap = 0.5, open = 0 } = o,
    W = 32 * w,
    H0 = 34 * h,
    x0 = 32 - W / 2,
    x1 = 32 + W / 2,
    y = 56 - H0,
    d = `M${f(x0)} 56V${f(y + 7 * round)}Q32 ${f(y - 9 * round)} ${f(x1)} ${f(y + 7 * round)}V56Z`,
    q = 8 * post,
    m = Math.max(1, Math.round(n));
  return [
    [
      "door",
      G(
        P(d, K.wood) +
          clip(
            d,
            many(m, (i) => B(x0 + (i * W) / m, 0, W / m - 0.9, 60, 0.6, i % 2 ? "#c08a5c" : K.wood)) +
              many(m - 1, (i) => B(x0 + ((i + 1) * W) / m - 0.9, 0, 1.2, 60, 0, K.woodD)),
          ) +
          B(x0, y + 10, W * strap, 3.4, 1.5, K.iron) +
          B(x0, 47, W * strap, 3.4, 1.5, K.iron) +
          O(x1 - 4.6, 56 - H0 * 0.46, 2.4, H.gold),
        `translate(${f(x0)} 56) scale(${f(L(1, 0.3, open))} 1) skewY(${f(open * 17)}) translate(${f(-x0)} -56)`,
      ),
    ],
    ["post", stake(x0 - q / 2 - 0.6, y - 1, 57, q) + stake(x1 + q / 2 + 0.6, y - 1, 57, q)],
  ];
};
/** 石拱：柱子一块块垒，上面一圈拱石 */
export const stoneArch = (y: number, inner = 12, thick = 9): Parts => {
  const m = Math.max(1, Math.round((56 - y) / 9)),
    bh = (56 - y) / m,
    at = (r: number, a: number): [number, number] => [32 + Math.cos(a) * r, y - Math.sin(a) * r];
  return [
    [
      "post",
      [-1, 1]
        .map((s) =>
          many(m, (j) =>
            B(
              32 + (s < 0 ? -inner - thick : inner),
              y + j * bh + 0.4,
              thick,
              bh - 0.8,
              1.8,
              (j + (s > 0 ? 1 : 0)) % 2 ? K.stone : mix(K.stone, K.stoneL, 0.55),
            ),
          ),
        )
        .join(""),
    ],
    [
      "ring",
      many(7, (i) => {
        const a = (i / 7) * Math.PI + 0.035,
          b = ((i + 1) / 7) * Math.PI - 0.035;
        return pg(
          [
            at(inner, a),
            at(inner + thick, a),
            at(inner + thick, (a + b) / 2),
            at(inner + thick, b),
            at(inner, b),
            at(inner, (a + b) / 2),
          ],
          mix(K.stoneD, K.stoneL, 0.3 + (i % 3) * 0.26 + (i / 7) * 0.16),
          1,
        );
      }),
    ],
  ];
};
/** 木拱架：前后两榀，上头搭着横木条 */
export const arbor = (o: { tall?: number; back?: number; slats?: number } = {}): Parts => {
  const { tall = 1, back = 9, slats = 7 } = o,
    y = 56 - 32 * tall,
    dx = back,
    dy = -back * 0.5,
    arch = (a: number, b: number, c: string, w: number) =>
      S(
        `M${f(11 + a)} ${f(y + b)}C${f(12 + a)} ${f(y - 17 + b)} ${f(42 + a)} ${f(y - 17 + b)} ${f(43 + a)} ${f(y + b)}`,
        c,
        w,
      ),
    on1 = (k: number): [number, number] => {
      const s = 1 - k;
      return [
        s * s * s * 11 + 3 * s * s * k * 12 + 3 * s * k * k * 42 + k * k * k * 43,
        s * s * s * y + 3 * s * s * k * (y - 17) + 3 * s * k * k * (y - 17) + k * k * k * y,
      ];
    },
    sh = -dx / 2 + 5;
  return [
    ["far", G(arch(dx, dy, K.woodD, 3.4), `translate(${f(sh)} 0)`)],
    [
      "farpost",
      G(
        [11, 43].map((x) => B(x + dx - 2, y + dy, 4, 57 + dy - y, 1.4, K.woodD)).join(""),
        `translate(${f(sh)} 0)`,
      ),
    ],
    [
      "slat",
      G(
        many(slats, (i, k) => {
          const [a, b] = on1(L(0.04, 0.96, k));
          return stick(a - 2, b + 0.6, a + dx + 2, b + dy - 0.6, 4.4, i % 2 ? K.wood : "#c08a5c");
        }),
        `translate(${f(sh)} 0)`,
      ),
    ],
    ["near", G(arch(0, 0, K.wood, 4), `translate(${f(sh)} 0)`)],
    [
      "post",
      G([11, 43].map((x) => p.board(x - 3, y - 1, 6, 58 - y, K.wood)).join(""), `translate(${f(sh)} 0)`),
    ],
  ];
};
/** 石柱：座、身、帽、球。h 柱身多高，w 柱身多粗，foot 方座多高，cap 柱帽多厚，orb 圆球多大 */
export const column = (
  h: number,
  o: { w?: number; foot?: number; cap?: number; orb?: number } = {},
): Parts => {
  const { w = 18, foot = 9, cap = 6, orb = 7.4 } = o,
    z = 58 - foot,
    y = z - h,
    c = y - cap + 1,
    out = Math.max(3.5, 12.5 - w * 0.5);
  return [
    ["foot", B(18, z, 28, foot, 2, K.stone) + B(18, z, 28, Math.min(3.4, foot * 0.4), 1.6, K.stoneL)],
    [
      "body",
      B(32 - w / 2, y, w, h + 1, 1.4, K.stoneL) +
        B(32 + w * 0.11, y, w * 0.39, h + 1, 1.4, K.stoneD, 0.75) +
        S(`M${f(32 + w * 0.11)} ${f(y + 1)}V${f(y + h)}`, K.rim, 1.4),
    ],
    [
      "cap",
      B(32 - w / 2 - out, c, w + out * 2, cap, 1.8, K.stone) +
        B(32 - w / 2 - out, c, w + out * 2, cap * 0.4, 1.2, K.stoneL),
    ],
    [
      "orb",
      orb < 0.4
        ? ""
        : O(32, c - orb * 0.86, orb, K.stoneD) +
          O(32 - orb * 0.14, c - orb, orb * 0.84, K.stone) +
          O(32 - orb * 0.34, c - orb * 1.2, orb * 0.46, K.stoneL),
    ],
  ];
};
/** 墙的两头一级级矮下去 */
const stepped = (t: number, stone: boolean) => {
  const rows = stone ? 4 : 6,
    h = 36 / rows,
    bw = stone ? 11 : 9.4;
  return many(rows, (j) => {
    const half = 29 - t * j * (stone ? 6.4 : 4.2),
      off = j % 2 ? 0.5 : 0;
    return (
      B(32 - half + 1, 56 - (j + 1) * h + 1.4, half * 2 - 2, h + 0.4, 1.4, stone ? K.stoneX : "#8a5847") +
      many(8, (i) => {
        const a = clamp(32 + (i - 3.5 - off) * bw, 32 - half, 32 + half),
          b = clamp(32 + (i - 2.5 - off) * bw, 32 - half, 32 + half),
          q = R(i * 5 + j * 11);
        return b - a < 2.4
          ? ""
          : B(
              a + 0.5,
              56 - (j + 1) * h + 0.5,
              b - a - 1,
              h - 1,
              stone ? 2.4 : 1.4,
              stone ? mix(K.stoneD, K.stoneL, 0.25 + q * 0.7) : mix(K.brickD, K.brickL, 0.25 + q * 0.7),
            ) + B(a + 2, 56 - (j + 1) * h + 1.4, Math.max(0.6, b - a - 5), h * 0.2, 0.8, K.rim, 0.65);
      })
    );
  });
};

/* ---------- 石头 ---------- */
/** 一块斜插着的石板 */
const shard = (x: number, y: number, w: number, h: number, a: number) =>
  spin(
    pg(
      [
        [x - w / 2, y + 3],
        [x - w / 2, y - h * 0.86],
        [x + w * 0.1, y - h],
        [x + w * 0.1, y + 3],
      ],
      K.stoneL,
      1.6,
    ) +
      pg(
        [
          [x + w * 0.1, y + 3],
          [x + w * 0.1, y - h],
          [x + w / 2, y - h * 0.92],
          [x + w / 2, y + 3],
        ],
        K.stoneD,
        1.6,
      ) +
      S(`M${f(x + w * 0.1)} ${f(y - h)}V${f(y)}`, K.rim, 1.3),
    a,
    x,
    y,
  );

/* ---------- 木头小物 ---------- */
/** 空心圆木，头上露出一圈木头。wall 是木头占几成 */
const hollow = (r: number, wall: number) => {
  const x = 25,
    y = 57 - r;
  return (
    deep((c) => O(x, y, r, c), 26, K.woodD, 1, -0.32) +
    S(`M${f(x - r * 0.3)} ${f(y - r * 0.93)}l25-8`, K.wood, r * 0.34) +
    O(x, y, r, K.wood) +
    O(x, y, r * 0.88, H.cut) +
    loop(x, y, r * (0.88 - wall * 0.3), "#d9b27f", 1.2) +
    O(x, y, r * (0.88 - wall * 0.74), "#6b4630") +
    O(x + r * 0.06, y + r * 0.05, r * (0.88 - wall * 0.74) * 0.86, "#54362a")
  );
};
/** 长椅，正面看。fat 是板多厚 */
const bench = (fat: number) => {
  const y = 38;
  return (
    B(13, 12, 4.6, 32, 1.6, K.woodD) +
    B(46.4, 12, 4.6, 32, 1.6, K.woodD) +
    [15, 26]
      .map(
        (v, i) =>
          B(8, v - fat * 0.5 + 1, 48, fat * 0.86, Math.min(1.8, fat * 0.3), i ? K.wood : "#c08a5c") +
          B(9.5, v - fat * 0.5 + 1.8, 36, fat * 0.2, 0.7, K.woodL),
      )
      .join("") +
    B(12, y + 3, 5.4, 56 - y - 2, 1.6, K.woodD) +
    B(46.6, y + 3, 5.4, 56 - y - 2, 1.6, K.woodD) +
    B(4, y, 56, fat, Math.min(2.2, fat * 0.35), K.wood) +
    B(4, y, 56, fat * 0.42, Math.min(1.8, fat * 0.2), K.woodL)
  );
};
/** 长椅，斜着往下看，坐板往后多深 */
const benchDeep = (d: number): Parts => {
  const y = 44,
    dx = d * 0.42;
  return [
    [
      "back",
      G(
        B(8, y - 25, 4, 25, 1.4, K.woodD) +
          B(44, y - 25, 4, 25, 1.4, K.woodD) +
          p.board(4, y - 25, 48, 7, "#c08a5c") +
          p.board(4, y - 15, 48, 7, K.wood),
        `translate(${f(dx)} ${f(-d)})`,
      ),
    ],
    [
      "leg",
      B(7, y + 2, 5, 13, 1.5, K.woodD) +
        B(43, y + 2, 5, 13, 1.5, K.woodD) +
        B(46 + dx, y - d + 4, 4.4, 14, 1.5, K.woodD),
    ],
    [
      "seat",
      many(Math.max(1, Math.round(d / 6)), (i) => {
        const m = Math.max(1, Math.round(d / 6)),
          a = (i / m) * d,
          b = ((i + 1) / m) * d - 1;
        return pg(
          [
            [4 + a * 0.42, y - a],
            [4 + b * 0.42, y - b],
            [52 + b * 0.42, y - b],
            [52 + a * 0.42, y - a],
          ],
          i % 2 ? "#dcae7e" : K.woodL,
          0.8,
        );
      }) +
        pg(
          [
            [52, y],
            [52 + dx, y - d],
            [52 + dx, y - d + 4],
            [52, y + 4],
          ],
          K.woodD,
          0.8,
        ) +
        B(3.6, y, 48.8, 4.4, 1, K.wood),
    ],
  ];
};
/** 路牌：一根桩，两块箭头板 */
export const signs = (o: { len?: number; wide?: number; post?: number } = {}): Parts => {
  const { len = 1, wide = 1, post = 1 } = o,
    arm = (y: number, s: number, l: number, c: string) => {
      const h = 11.5 * wide,
        a = 32 - s * l * 0.42,
        b = 32 + s * l * 0.42;
      return (
        pg(
          [
            [a, y - h / 2],
            [b, y - h / 2],
            [b + s * l * 0.16, y],
            [b, y + h / 2],
            [a, y + h / 2],
          ],
          c,
          2.4,
        ) + S(`M${f(a + s * 3)} ${f(y + h * 0.1)}H${f(b - s * 3)}`, K.woodD, Math.max(1, h * 0.1), 0.65)
      );
    };
  return [
    [
      "post",
      B(32 - 3.4 * post, 6, 6.8 * post, 52, 2, K.wood) +
        B(32 + 0.6 * post, 6, 2.8 * post, 52, 1.4, K.woodD, 0.6),
    ],
    ["arm", arm(17, 1, 46 * len, "#c99365") + arm(33, -1, 40 * len, K.woodL)],
  ];
};
/** 小推车，斜着看：len 正面多长，wide 往后多宽，deep 斗多深 */
export const cart = (o: { len?: number; wide?: number; tub?: number } = {}): Parts => {
  const { len = 30, wide = 13, tub = 14 } = o,
    x = 34 - len / 2 - wide / 2 + 3,
    y = 44 - tub,
    dy = wide * 0.55;
  return [
    [
      "grip",
      stick(x + 3, y + 5, x - 11, y + 8, 3.2, K.woodD, K.wood) +
        stick(x + wide * 0.8, y - dy + 5, x - 11 + wide * 0.8, y - dy + 7, 3.2, K.woodD, K.wood),
    ],
    [
      "tub",
      crateBox(x, y, len, tub, wide, K.wood, K.woodD, "#7d5238") +
        pg(
          [
            [x + 2.5, y - 0.4],
            [x + wide, y - dy + 1.6],
            [x + len + wide - 3, y - dy + 1.6],
            [x + len - 1, y - 0.4],
          ],
          C.grassD,
          0.6,
        ) +
        many(5, (i, k) =>
          O(
            x + 5 + k * (len + wide * 0.4 - 7),
            y - dy * 0.5 - (i % 2) * 1.5,
            4.4,
            i % 2 ? C.grass : "#7cb35c",
            3.4,
          ),
        ) +
        flower(x + len * 0.3 + wide * 0.3, y - dy * 0.6 - 2, 4, kinds.pink) +
        flower(x + len * 0.75 + wide * 0.4, y - dy * 0.6 - 1.6, 4, kinds.white) +
        B(x - 0.6, y, len + 1.2, 3, 1.2, K.woodL) +
        many(Math.max(1, Math.round(tub / 6) - 1), (i, k) =>
          S(
            `M${f(x + 1)} ${f(y + 3 + ((tub - 3) * (i + 1)) / Math.max(2, Math.round(tub / 6)))}h${f(len - 2)}`,
            K.woodD,
            1.1,
            k + 1,
          ),
        ),
    ],
    [
      "wheel",
      stick(x + 4, 42, x + 4, 56, 3.4, K.woodD, K.wood) +
        loop(x + len - 5, 46.5, 9, K.woodD, 3) +
        many(6, (i) =>
          S(
            `M${f(x + len - 5)} 46.500l${f(Math.cos(i * 1.047) * 8.4)} ${f(Math.sin(i * 1.047) * 8.4)}`,
            K.woodL,
            1.8,
          ),
        ) +
        O(x + len - 5, 46.5, 2.4, K.woodL),
    ],
  ];
};
/** 装果子的木箱，斜着看 */
const crate = (w: number, h: number, d: number) => {
  const x = 32 - (w + d) / 2,
    y = 57 - h,
    rows = Math.max(1, Math.round(h / 9));
  return (
    crateBox(x, y, w, h, d, K.woodD, K.woodD, "#7d5238") +
    many(
      Math.max(2, Math.round((w + d) / 11)),
      (i, k) =>
        O(x + 5 + k * (w + d * 0.6 - 9), y - d * 0.24 - (i % 2) * 1.6, 5, i % 2 ? "#e9704f" : "#f2935c") +
        O(x + 3.6 + k * (w + d * 0.6 - 9), y - d * 0.24 - (i % 2) * 1.6 - 1.8, 1.5, "#ffd2ac"),
    ) +
    many(
      rows,
      (j) =>
        B(x, y + (j * h) / rows, w, h / rows - 1, 1, j % 2 ? "#c08a5c" : K.wood) +
        pg(
          [
            [x + w + 0.6, y + (j * h) / rows + 0.6],
            [x + w + d, y - d * 0.55 + (j * h) / rows + 0.6],
            [x + w + d, y - d * 0.55 + ((j + 1) * h) / rows - 1.2],
            [x + w + 0.6, y + ((j + 1) * h) / rows - 1.2],
          ],
          "#a06c45",
          0.6,
        ),
    ) +
    B(x - 0.6, y - 1, 4.4, h + 1.4, 1.3, K.woodL) +
    B(x + w - 3.8, y - 1, 4.4, h + 1.4, 1.3, K.woodL)
  );
};
/** 花盆：w 半宽，h 高 */
const pot = (w: number, h: number): Parts => {
  const y = 57 - h;
  return [
    [
      "leaf",
      [-162, -18, -136, -44, -112, -68, -90]
        .map((a, i) => leaf(32, y + 1, 19, 5.4, a, i % 2 ? C.grass : "#7cb35c", C.grassD))
        .join(""),
    ],
    [
      "pot",
      P(
        `M${f(32 - w)} ${f(y)}H${f(32 + w)}L${f(32 + w * 0.7)} 55.500Q${f(32 + w * 0.68)} 57 ${f(32 + w * 0.6)} 57H${f(32 - w * 0.6)}Q${f(32 - w * 0.68)} 57 ${f(32 - w * 0.7)} 55.500Z`,
        K.tile,
      ) +
        P(
          `M${f(32 + w * 0.2)} ${f(y)}H${f(32 + w)}L${f(32 + w * 0.7)} 55.500Q${f(32 + w * 0.68)} 57 ${f(32 + w * 0.6)} 57H${f(32 + w * 0.2)}Z`,
          K.tileD,
          0.6,
        ) +
        B(32 - w - 1.6, y - 2.4, w * 2 + 3.2, 6, 2, K.tileL) +
        B(32 + w * 0.2, y - 2.4, w * 0.8 + 1.6, 6, 2, K.tileD, 0.35),
    ],
  ];
};
const miniPot = (x: number, y: number, s: number, kind: number) =>
  G(
    (kind === 1
      ? [-130, -108, -90, -72, -50].map((a) => leaf(0, -15, 17, 2.6, a, "#7db58a", "#579a7a", false)).join("")
      : [-158, -125, -90, -55, -22]
          .map((a, i) => leaf(0, -14, 12, 4.4, a, i % 2 ? C.grass : "#7cb35c", C.grassD))
          .join("") + (kind === 2 ? flower(-4, -23, 4, kinds.pink) + flower(5, -21, 4, kinds.white) : "")) +
      P("M-9-14H9L6.500-1Q6 0 5 0H-5Q-6 0-6.500-1Z", kind === 2 ? H.teal : K.tile) +
      P("M2-14H9L6.500-1Q6 0 5 0H2Z", kind === 2 ? H.tealD : K.tileD, 0.6) +
      B(-10.4, -16, 20.8, 4.6, 1.8, kind === 2 ? H.tealL : K.tileL),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 木杆挂灯。thick 杆多粗，bend 杆多弯，arm 钩伸多远，size 灯多大，foot 杆站在哪 */
export const hanging = (
  o: { thick?: number; bend?: number; arm?: number; size?: number; foot?: number } = {},
): Parts => {
  const { thick = 1, bend = 1, arm = 24, size = 1, foot = 21 } = o,
    b = bend * 5,
    x = foot + arm;
  return [
    [
      "pole",
      S(`M${foot} 58Q${f(foot - 2 + b)} 36 ${foot} 12`, K.wood, 7 * thick) +
        S(
          `M${f(foot + 1.4 * thick)} 57Q${f(foot - 2 + b + 1.6 * thick)} 36 ${f(foot + 1.6 * thick)} 13`,
          K.woodD,
          2.2 * thick,
          0.6,
        ),
    ],
    [
      "arm",
      S(`M${foot - 1} 13Q${f(L(foot, x, 0.4))} 5 ${f(x)} 9`, K.wood, 5.6 * thick) +
        S(`M${foot + 1} 11.500Q${f(L(foot, x, 0.42))} 5 ${f(x - 1)} 8`, K.woodL, 1.6 * thick) +
        coils(foot + 1, 15, 7 * thick, 2, 2.8),
    ],
    [
      "lamp",
      S(`M${f(x)} 10V20`, K.iron, 1.8) +
        G(
          P("M-10 7L0-2L10 7Z", K.iron) +
            B(-8, 6, 16, 16, 2, K.iron) +
            B(-5.6, 8.4, 11.2, 11, 1.4, K.glow) +
            S("M0 8.500V19.500", K.iron, 1.4),
          `translate(${f(x)} 20) scale(${f(size)})`,
        ),
    ],
  ];
};
/** 鸟屋。pole 桩多高，s 屋子多大 */
export const nest = (pole: number, s: number): Parts => {
  const y = 57 - pole;
  return [
    ["pole", B(29, y - 2, 6, 60 - y, 1.6, K.wood) + B(32.4, y - 2, 2.6, 60 - y, 1.2, K.woodD, 0.6)],
    [
      "house",
      G(
        B(-12, -3, 24, 4, 1.4, K.woodL) +
          P("M-9-3V-14L0-24L9-14V-3Z", K.wall) +
          P("M2-3V-22L9-14V-3Z", K.wallD, 0.8) +
          O(0, -11, 3.8, H.dark) +
          pg(
            [
              [-13, -11],
              [0, -25],
              [0, -20.5],
              [-10, -9.5],
            ],
            H.teal,
            2,
          ) +
          pg(
            [
              [13, -11],
              [0, -25],
              [0, -20.5],
              [10, -9.5],
            ],
            H.tealD,
            2,
          ),
        `translate(32 ${f(y)}) scale(${f(s)})`,
      ),
    ],
  ];
};
/** 蜂箱架在木凳上，凳子多高 */
export const hive = (h: number): Parts => {
  const y = 56 - h;
  return [
    ["hive", G(p.skepOf(6, 0.7), `translate(${f(32 - 32 * 0.64)} ${f(y - 59 * 0.64)}) scale(.64)`)],
    [
      "stool",
      B(14, y + 2, 5, 55 - y, 1.6, K.woodD) +
        B(45, y + 2, 5, 55 - y, 1.6, K.woodD) +
        B(9, y, 46, 5.4, 2, K.wood) +
        B(9, y, 46, 2.2, 1.1, K.woodL),
    ],
  ];
};
/** 野餐布，斜着看。w 多长，h 多宽，cell 一格多大。格子从正中排开，布变大只是多露出几格 */
export const cloth = (w: number, h: number, cell = 6.4) => {
  const d = `M${f(-w / 2)} ${f(-h / 2)}H${f(w / 2)}V${f(h / 2)}H${f(-w / 2)}Z`,
    b = cell * 0.84,
    m = Math.ceil(w / cell / 4) * 2 + 1,
    n = Math.ceil(h / b / 4) * 2 + 1;
  return G(
    B(-w / 2 - 1.4, -h / 2 + 0.6, w + 2.8, h + 2.8, 2.6, C.grassX, 0.35) +
      B(-w / 2 - 1.4, -h / 2 - 1.4, w + 2.8, h + 2.8, 2.6, C.cream) +
      clip(
        d,
        many(m, (i) => B((i - (m - 1) / 2) * cell * 2 - cell / 2, -h / 2, cell, h, 0, "#f4b3a2")) +
          many(n, (i) => B(-w / 2, (i - (n - 1) / 2) * b * 2 - b / 2, w, b, 0, "#f4b3a2")) +
          many(m * n, (q) =>
            B(
              ((q % m) - (m - 1) / 2) * cell * 2 - cell / 2,
              (Math.floor(q / m) - (n - 1) / 2) * b * 2 - b / 2,
              cell,
              b,
              0.6,
              "#e2705c",
            ),
          ),
      ),
    "translate(32 35) skewX(-16)",
  );
};
/** 几个苹果 */
const applesOn = (apples: number) =>
  many(apples, (i, _, g) => {
    const [x, y] = [
      [26, 36],
      [38, 33],
      [32, 43],
      [44, 41],
      [21, 45],
      [33, 27],
    ][i % 6];
    return (
      O(x, y + 3, 5.4 * g, C.grassX, 2 * g, 0.35) +
      O(x, y, 5.2 * g, "#d9503f") +
      O(x - 0.6, y - 0.7, 4.4 * g, "#ee6b52") +
      O(x - 1.8, y - 2, 1.3 * g, "#ffc9b0") +
      (g > 0.5
        ? S(`M${x} ${y - 4.6}q0.400-2 2-2.600`, K.woodD, 1.3) +
          leaf(x + 0.6, y - 5, 5, 1.7, -20, C.grass, C.grassD, false)
        : "")
    );
  });

/* ---------- 水边 ---------- */
/** 木码头，侧着看。y 台面，gap 桩距 */
const dock = (o: { y?: number; gap?: number; w?: number; over?: number } = {}): Parts => {
  const { y = 34, gap = 24, w = 6, over = 9 } = o,
    n = Math.max(2, Math.floor(56 / gap) + 1),
    x = (i: number) => 7 + i * gap;
  return [
    ["post", many(n, (i) => (x(i) > 62 ? "" : stake(x(i), y - over, 66, w)))],
    [
      "deck",
      B(-2, y, 68, 5.4, 1.6, K.wood) +
        B(-2, y, 68, 2.3, 1, K.woodL) +
        many(8, (i) => S(`M${4 + i * 8} ${f(y + 0.6)}v4.200`, K.woodD, 1.2)),
    ],
    ["coil", many(n, (i) => (x(i) > 62 ? "" : coils(x(i), y - over + 2.6, w, 2, 2.6)))],
    ["water", G(pool(50), "", 0.86)],
  ];
};
/** 水车轮子。n 几块斗板，spokes 几根辐条，rim 轮辋多宽 */
const wheel = (
  x: number,
  y: number,
  r: number,
  o: { n?: number; spokes?: number; rim?: number; turn?: number } = {},
): Parts => {
  const { n = 12, spokes = 8, rim = 5, turn = 8 } = o,
    ray = (i: number, m: number) => ((turn + (i * 360) / m) * Math.PI) / 180;
  return [
    [
      "bucket",
      many(Math.round(n), (i) =>
        G(
          B(-2.2, -r - 5, 4.4, 9, 1.4, i % 2 ? "#c08a5c" : K.woodL) +
            B(0.4, -r - 5, 1.8, 9, 0.8, K.woodD, 0.5),
          `translate(${x} ${y}) rotate(${f(turn + (i * 360) / Math.round(n))})`,
        ),
      ),
    ],
    [
      "spoke",
      many(Math.round(spokes), (i) => {
        const a = ray(i, Math.round(spokes));
        return stick(x, y, x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), 3, K.wood, K.woodL);
      }),
    ],
    [
      "rim",
      loop(x, y, r - rim / 2 + 1, K.woodD, rim) +
        loop(x - 0.3, y - 0.4, r - rim / 2 + 1, K.wood, rim * 0.72) +
        loop(x - 0.4, y - 0.5, r - rim * 0.28 + 1, K.woodL, Math.max(0.9, rim * 0.16)),
    ],
    ["hub", O(x, y, 4.6, K.woodD) + O(x - 0.4, y - 0.4, 3.6, K.woodL) + O(x, y, 1.5, K.woodD)],
  ];
};
const mill = (o: Parameters<typeof wheel>[3] & { r?: number; y?: number; rocks?: number } = {}): Parts => {
  const { r = 19, y = 30, rocks = 1 } = o;
  return [
    ["water", pool(54)],
    ["leg", stick(32, y, 17, 57, 4, K.woodD, K.wood) + stick(32, y, 47, 57, 4, K.woodD, K.wood)],
    ...wheel(32, y, r, o),
    [
      "rock",
      rocks < 0.03
        ? ""
        : p.rock(14, 60, 20 * rocks, 14 * rocks, false, 0.8, 1) +
          p.rock(50, 60, 20 * rocks, 14 * rocks, true, 0.8, 4),
    ],
  ];
};

/* ---------- 过冬的 ---------- */
/** 花环路灯。wreath 花环多大 */
export const street = (o: { lamp?: number; roof?: number; wreath?: number } = {}): Parts => {
  const { lamp = 1, roof = 1, wreath = 1 } = o,
    q = 10.5 * wreath,
    y = 18;
  return [
    [
      "pole",
      B(29.4, y, 5.2, 34, 1.4, K.wood) +
        B(32.4, y, 2.2, 34, 1, K.woodD, 0.6) +
        B(25, 50, 14, 8, 2, K.stone) +
        B(25, 50, 14, 3, 1.5, K.stoneL),
    ],
    [
      "lamp",
      G(
        P("M-5 0H5L7.500-15H-7.500Z", K.iron) +
          P("M-3.400-1.800H3.400L5.400-13.400H-5.400Z", K.glow) +
          P("M-3.400-1.800H-0.600L-0.800-13.400H-5.400Z", K.glowL) +
          S("M0-1.500V-14", K.iron, 1.3),
        `translate(32 ${y + 0.5}) scale(${f(lamp)})`,
      ),
    ],
    [
      "roof",
      G(
        P(`M${f(-11 * roof)} 0Q${f(-7 * roof)}-8 0-9Q${f(7 * roof)}-8 ${f(11 * roof)} 0Z`, "#98a0a9") +
          P(`M0-9Q${f(7 * roof)}-8 ${f(11 * roof)} 0H1Z`, "#7a838e", 0.8) +
          O(0, -9.4, 2.2, "#b9c0c6"),
        `translate(32 ${f(y + 1 - 15 * lamp)})`,
      ),
    ],
    [
      "wreath",
      wreath < 0.03
        ? ""
        : many(16, (i) => {
            const a = (i / 16) * 360,
              c = (a * Math.PI) / 180;
            return leaf(
              32 + Math.cos(c) * q * 0.72,
              33 + Math.sin(c) * q * 0.72,
              7.6 * wreath,
              3.1 * wreath,
              a + (i % 2 ? 62 : 118),
              i % 2 ? "#6aac58" : "#457f55",
              "#35735a",
              false,
            );
          }) +
          many(5, (i) => {
            const c = i * 1.257 - 1.3;
            return O(32 + Math.cos(c) * q * 0.9, 33 + Math.sin(c) * q * 0.9, 1.5 * wreath, "#e2604e");
          }) +
          knot(32, 33 + q * 0.86, 0.62 * wreath),
    ],
  ];
};
const WRAP: [string, string, string][] = [
  [H.red, H.redD, "#f3dfa9"],
  ["#5f9c72", "#457a59", "#f3dfa9"],
  [H.blue, H.blueD, "#fff6e0"],
  ["#f3e4c4", "#d9c39a", H.red],
  [H.gold, H.goldD, H.red],
];
/** 一只礼物盒，底边中点在 (x, y) */
export const gift = (
  x: number,
  y: number,
  w: number,
  h: number,
  i: number,
  o: { band?: number; bow?: number } = {},
): Parts => {
  const { band = 1, bow = 1 } = o,
    [c, d, r] = WRAP[i % 5],
    rd = mix(r, "#7a4a2a", 0.28),
    b = w * 0.19 * band,
    lid = h * 0.24;
  return [
    [
      "box",
      B(x - w / 2, y - h + lid * 0.6, w, h - lid * 0.6, 1.6, c) +
        B(x + w * 0.18, y - h + lid * 0.6, w * 0.32, h - lid * 0.6, 1.6, d, 0.6) +
        B(x - w * 0.55, y - h, w * 1.1, lid, 1.6, mix(c, "#fff6e0", 0.22)) +
        B(x + w * 0.18, y - h, w * 0.37, lid, 1.6, d, 0.35),
    ],
    [
      "band",
      B(x - b / 2, y - h, b, h, 0.6, r) +
        B(x + b * 0.18, y - h + lid, b * 0.32, h - lid, 0.4, rd, 0.55) +
        B(x - b / 2, y - h + lid, b, 1.2, 0.3, rd, 0.5),
    ],
    ["bow", bow < 0.03 ? "" : knot(x, y - h - 1.6, (w / 26) * bow, r, rd)],
  ];
};
const flatOf = (q: Parts) => q.map(([, s]) => s).join("");
/** 雪橇：左边高靠背，右边卷起来的滑铁 */
export const sleigh = (o: { lift?: number; bar?: number; gifts?: number; pad?: number } = {}): Parts => {
  const { lift = 6, bar = 1, gifts = 0, pad = 0 } = o,
    dy = 6 - lift;
  return [
    [
      "bar",
      S(`M20 ${f(44 + dy)}L18 57M42 ${f(44 + dy)}L43 57`, "#9a6038", 3.4 * bar) +
        S("M5 57H48C61 57 63 43 55 42C50 42 50 48 54 48.500", "#b5743f", 3.6 * bar) +
        S("M7 56H47", "#d39a63", 1.1 * bar),
    ],
    [
      "gift",
      G(
        many(gifts, (i, _, g) =>
          flatOf(
            gift([25, 41, 33, 33][i], [36, 36, 25, 38][i], 15 * g, [15, 13, 13, 12][i] * g, [0, 1, 2, 3][i]),
          ),
        ),
        `translate(0 ${f(dy)})`,
      ),
    ],
    [
      "pad",
      G(
        B(12, 13, 9, 26, 4.5, H.redD) +
          B(12, 13, 7, 26, 3.5, H.red) +
          B(15, 24, 35, 14, 6, H.redD) +
          B(15, 24, 35, 11, 5.5, H.red) +
          B(19, 25.5, 26, 3, 1.5, H.redL),
        `translate(0 ${f(dy)})`,
        pad,
      ),
    ],
    [
      "body",
      G(
        P(
          "M6 18C4 10 14 8 15 16C16 28 21 32 32 32C42 32 47 28 50 20C52 14 60 16 58 23C55 38 49 46 40 46H22C11 46 7 32 6 18Z",
          "#c07f49",
        ) +
          P(
            "M9 30C12 41 16 46 22 46H40C49 46 55 38 58 23C55 32 48 39 38 39.500H24C16 39.500 12 36 9 30Z",
            "#97603a",
            0.75,
          ) +
          S("M10.500 15C11 29 17 35.500 32 35.500C45 35.500 51 30 54 20", "#e0aa72", 1.8),
        `translate(0 ${f(dy)})`,
      ),
    ],
  ];
};
/* ---------- 名字 → 小图 ---------- */
/** 藤从左边柱脚爬上拱顶，再从右边挂下来 */
const VINE: Pt[] = [
  [12, 54],
  [17, 48],
  [11, 42],
  [16, 36],
  [12, 30],
  [17, 25],
  [21, 19],
  [27, 15],
  [33, 15],
  [39, 17],
  [44, 21],
  [48, 27],
  [47, 34],
  [51, 40],
  [47, 46],
  [51, 53],
];
export const creeper = (k: number) =>
  many(k * 16, (i, _, g) => {
    const [x, y] = VINE[i];
    return (
      leaf(x, y, 9.6 * g, 4.2 * g, -150 + ((i * 58) % 170), i % 2 ? C.grass : "#7cb35c", C.grassD) +
      leaf(x, y, 8.6 * g, 3.8 * g, 20 + ((i * 41) % 60), i % 2 ? "#7cb35c" : C.grassL, C.grassD)
    );
  });
export const blooms = (k: number) =>
  many(k * 9, (i, _, g) =>
    flower(
      VINE[(i * 5 + 2) % 16][0],
      VINE[(i * 5 + 2) % 16][1],
      5.4 * g,
      i % 3 === 1 ? kinds.white : kinds.pink,
    ),
  );
/** 正面看的木拱架 */
export const hoop = () =>
  [11, 46].map((x) => p.board(x, 28, 6, 30, K.wood)).join("") +
  S("M14 30C14 8 49 8 49 30", K.wood, 5.4) +
  S("M13.500 29C14 7.500 48 7.500 48.500 28", K.woodL, 1.6);
/** 小路灯：木柱上开一格亮窗。w 柱子多粗，pane 窗多高，roof 顶的半宽 */
export const pathLamp = (o: { h?: number; roof?: number; w?: number; pane?: number } = {}): Parts => {
  const { h = 40, roof = 15, w = 14, pane = 15 } = o,
    y = 58 - h,
    x = 32 - w / 2;
  return [
    [
      "body",
      B(x, y + pane, w, h - pane, 1.8, K.wood) +
        B(32 + w * 0.14, y + pane, w * 0.36, h - pane, 1.4, K.woodD, 0.55),
    ],
    [
      "pane",
      B(x - 1, y + 1, w + 2, pane, 1.4, K.woodD) +
        B(x + 1.4, y + 2.4, w - 2.8, pane - 3, 1, K.glow) +
        B(x + 1.4, y + 2.4, (w - 2.8) * 0.4, pane - 3, 1, K.glowL),
    ],
    [
      "roof",
      P(
        `M${f(32 - roof)} ${f(y + 2.4)}L${f(32 - roof * 0.36)} ${f(y - 6)}H${f(32 + roof * 0.36)}L${f(32 + roof)} ${f(y + 2.4)}Q32 ${f(y + 4)} ${f(32 - roof)} ${f(y + 2.4)}Z`,
        H.slate,
      ) +
        P(
          `M${f(32 + roof * 0.1)} ${f(y - 6)}H${f(32 + roof * 0.36)}L${f(32 + roof)} ${f(y + 2.4)}Q40 ${f(y + 3.4)} ${f(32 + roof * 0.24)} ${f(y + 3.2)}Z`,
          H.slateD,
          0.8,
        ) +
        O(32, y - 7, 2, H.slateL),
    ],
  ];
};

export const props: Rule[] = [
  /* 原来套了别的东西的图，换成自己的 */
  [/^多高$/, sky((t) => measured(flatOf(pathLamp({ h: L(20, 46, t) })), L(30, 5, t))), /path-lamp/],
  [/顶多宽/, sky((t) => show(pathLamp({ roof: L(9.5, 27, t) }), "roof")), /path-lamp/],
  [/爬多少藤/, sky((t) => mute(hoop()) + creeper(t)), /flower-arch/],
  [/开多少花/, sky((t) => mute(hoop() + creeper(1), 0.4) + blooms(t)), /flower-arch/],
  [/爬多少藤/, sky((t) => mute(flatOf(stoneArch(34))) + G(creeper(t), "translate(-1 3)")), /stone-arch/],
  [
    /开多少花/,
    sky(
      (t) =>
        mute(flatOf(stoneArch(34)) + G(creeper(1), "translate(-1 3)"), 0.4) + G(blooms(t), "translate(-1 3)"),
    ),
    /stone-arch/,
  ],
  [/顶上几根木条/, sky((_, v) => show(arbor({ back: 15, slats: v }), "slat")), /arch/],
  [
    /墙头参差/,
    sky((t) => {
      const h = 5.4,
        bw = 9.4,
        /* 墙头在 x 处有几皮砖：先平，再一段段塌下去 */
        top = (x: number) =>
          8 - t * [0.4, 2.6, 5, 3.2, 1, 0.2, 2.2, 4.4][clamp(Math.floor((x - 4) / 7), 0, 7)];
      return many(8, (j) =>
        many(8, (i) => {
          const a = clamp(32 + (i - 3.5 - (j % 2) * 0.5) * bw, 4, 60),
            b = clamp(32 + (i - 2.5 - (j % 2) * 0.5) * bw, 4, 60),
            k = clamp(Math.min(top(a + 1), top(b - 1), top((a + b) / 2)) - j),
            y = 57 - (j + 1) * h;
          return b - a < 2.4 || k < 0.02
            ? ""
            : G(
                B(a, y + 0.6, b - a, h, 0.6, "#8a5847") +
                  B(
                    a + 0.4,
                    y + 0.4,
                    b - a - 0.8,
                    h - 0.8,
                    1.3,
                    mix(K.brickD, K.brickL, 0.25 + R(i * 5 + j * 11) * 0.7),
                  ) +
                  B(a + 1.6, y + 1.1, Math.max(0.6, b - a - 4.6), 1, 0.5, "#f3cbb2", 0.7),
                "",
                k,
              );
        }),
      );
    }),
  ],
  [/几片圆叶/, sky((t) => p.potOf(1.1, 1, 1, L(2, 11, t)))],
  [
    /铺得多随意/,
    lake((t) =>
      many(6, (i) =>
        spin(
          p.board(8, 3 + i * 10, 48, 8, i % 2 ? K.wood : "#c58f60") +
            O(13, 7 + i * 10, 1.3, K.woodD) +
            O(51, 7 + i * 10, 1.3, K.woodD),
          (R(i + 7) - 0.5) * t * 26,
          32,
          7 + i * 10,
        ),
      ),
    ),
    /dock/,
  ],
  [
    /岸边露/,
    grass(
      (t) =>
        O(32, 34, L(21, 33, t), C.soilD, L(14.5, 25, t)) +
        O(32, 33.4, L(21, 32.4, t), C.soilL, L(14, 24.4, t)) +
        p.waterOf(18.5, 12, 0.05, 0.5, 0.6),
    ),
  ],
  [
    /大小差多少/,
    sky((t) =>
      [
        [13, -0.8],
        [30, 1],
        [49, -0.3],
      ]
        .map(([x, q], i) => {
          const w = 15 + q * 6.4 * t;
          return flatOf(gift(x + (i === 1 ? 0 : 0), 57, w, w * 0.96, i));
        })
        .join(""),
    ),
    /gift/,
  ],
  /* 南瓜 */
  [
    /大小差多少/,
    sky((t) => pumpkin(13, 0.5 - 0.22 * t) + pumpkin(33, 0.5 + 0.28 * t) + pumpkin(53, 0.5 - 0.1 * t)),
    /pumpkin/,
  ],
  [
    /散多开/,
    sky(
      (t) => pumpkin(32 - L(7, 20, t), 0.5) + pumpkin(32 + L(7, 20, t), 0.5) + pumpkin(32, L(0.66, 0.6, t)),
    ),
    /pumpkin/,
  ],
  [
    /几根藤/,
    sky(
      (_, v) =>
        many(v, (i, _k, g) => {
          const s = i % 2 ? 1 : -1,
            r = [22, 24, 17, 18, 27, 28, 12][i],
            y = [54, 53, 60, 60, 44, 44, 62][i];
          return (
            S(
              `M32 46Q${f(32 + s * r * 0.5 * g)} ${y - 13} ${f(32 + s * r * g)} ${y}q${s * 3} 4 ${s * 5} -1`,
              C.grassD,
              2.2,
            ) +
            leaf(32 + s * r * 0.62 * g, y - 5, 10 * g, 5 * g, s > 0 ? -50 : -130) +
            leaf(32 + s * r * 0.96 * g, y - 1, 9 * g, 4.6 * g, s > 0 ? 160 : 20, C.grassL, C.grass)
          );
        }) + mute(pumpkin(32, 0.72)),
      58,
    ),
  ],
  /* 围栏 */
  [/桩子多粗/, sky((t) => show(stakes({ w: L(4, 12.6, t), gap: 18 }), "post")), /stake/],
  [/隔多远/, sky((t) => show(stakes({ gap: L(9.6, 27, t), w: 7 }), "post")), /stake/],
  [/高低/, sky((t) => show(stakes({ uneven: t * 1.5, gap: 13.6 }), "post")), /stake/],
  [/立柱多粗/, sky((t) => show(rail({ w: L(4.6, 14, t) }), "post"))],
  [/立柱高低/, sky((t) => show(rail({ uneven: t, gap: 24 }), "post"))],
  [/立柱隔多远/, sky((t) => show(rail({ gap: L(13, 47, t), w: 7, run: true }), "post"))],
  [/门多高/, sky((t) => show(door({ h: L(0.6, 1.3, t) }), "door"))],
  [/门多宽/, sky((t) => show(door({ w: L(0.5, 1.24, t) }), "door")), /^gate/],
  [/门柱多粗/, sky((t) => show(door({ post: L(0.55, 1.7, t), w: 0.86 }), "post"))],
  [/^门顶多圆$/, sky((t) => show(door({ round: L(0, 1.5, t), w: 1.1 }), "door")), /^gate$/],
  [/^几块门板$/, sky((_, v) => show(door({ n: v, w: 1.16, strap: 0.4 }), "door")), /^gate$/],
  [/^开多大$/, sky((t) => show(door({ open: t, w: 1.1 }), "door")), /^gate$/],
  [/^铁箍多长$/, sky((t) => show(door({ strap: L(0.16, 0.95, t), w: 1.16 }), "door")), /^gate$/],
  [/石柱多高/, sky((t) => showStone(stoneArch(L(48, 25, t)), "post"))],
  [
    /多深/,
    sky((t) => {
      const n = L(3, 22, t),
        d = "M11 57V34A21 21 0 0 1 53 34V57H44V34A12 12 0 0 0 20 34V57Z",
        x = -n * 0.36;
      return G(
        deep((c) => P(d, c), n, "#7c7873", 0.92, -0.42) + flatOf(stoneArch(34)),
        `translate(${f(x)} ${f(n * 0.12)}) translate(32 57) scale(.9) translate(-32 -57)`,
      );
    }),
    /stone-arch/,
  ],
  [/柱子多高/, sky((t) => show(arbor({ tall: L(0.5, 1.24, t) }), "post", "farpost")), /arch/],
  [/前后多深/, sky((t) => show(arbor({ back: L(3, 20, t), tall: 0.98 }), "slat"))],
  [/柱身多高/, sky((t) => showStone(column(L(6, 32, t)), "body"))],
  [/^柱身多粗$/, sky((t) => showStone(column(25, { w: L(9, 32, t) }), "body")), /^pillar$/],
  [
    /^方座多高$/,
    sky((t) => showStone(column(L(26, 13, t), { foot: L(4, 24, t), orb: 6 }), "foot")),
    /^pillar$/,
  ],
  [/^柱帽多厚$/, sky((t) => showStone(column(22, { cap: L(2.4, 15, t), orb: 6 }), "cap")), /^pillar$/],
  [/^圆球多大$/, sky((t) => showStone(column(20, { orb: L(0, 13, t) }), "orb")), /^pillar$/],
  [/两头.*(矮|塌)/, sky((t) => stepped(t, true)), /stone/],
  [/两头.*(矮|塌)/, sky((t) => stepped(t, false)), /brick/],
  /* 石头 */
  [
    /多尖/,
    sky((t) => {
      const q = L(9, 1.2, t),
        y = L(17, 3, t),
        z = L(20, 27, t);
      return (
        pg(
          [
            [19, 57],
            [17.5, 44],
            [20, z + 3],
            [32 - q, y],
            [33, z + 8],
            [35, 57],
          ],
          K.stone,
          2.4,
        ) +
        pg(
          [
            [35, 57],
            [33, z + 8],
            [32 + q, y + 1],
            [45, z + 5],
            [47, 45],
            [45.5, 57],
          ],
          K.stoneD,
          2.4,
        ) +
        pg(
          [
            [20, z + 3],
            [32 - q, y],
            [32 + q, y + 1],
            [33, z + 8],
          ],
          K.stoneL,
          1.6,
        ) +
        S(`M20 ${f(z + 3)}L33 ${f(z + 8)}L${f(32 + q)} ${f(y + 1)}M33 ${f(z + 8)}L35 54`, K.rim, 1.8)
      );
    }),
    /standing/,
  ],

  [/多厚/, sky((t) => p.rock(32, 57, 52, L(8, 32, t))), /flat-stone/],
  [/多长/, sky((t) => p.rock(32, 57, L(22, 60, t), 17)), /flat-stone/],
  [
    /几片/,
    sky((_, v) =>
      many(v, (i, _k, g) =>
        shard(
          [27, 41, 14, 52, 34][i],
          57,
          [13, 11, 10, 9, 10][i] * g,
          [42, 30, 26, 20, 52][i] * g,
          [-8, 20, -26, 34, 6][i],
        ),
      ),
    ),
    /broken/,
  ],
  [/多厚/, sky((t) => shard(26, 57, L(8, 21, t), 42, -8) + shard(45, 57, L(6, 15, t), 28, 20)), /broken/],
  [
    /斜多少/,
    sky((t) => shard(L(28, 24, t), 57, 14, 42, L(0, -44, t)) + shard(L(43, 41, t), 57, 11, 28, L(0, 50, t))),
    /broken/,
  ],
  [
    /石头多宽/,
    grass((t) =>
      many(3, (i) =>
        p.slab(32 + (i % 2 ? 4 : -4), 11 + i * 21, L(9, 27, t), 7.4, i, i % 2 ? K.stone : K.stoneL),
      ),
    ),
  ],
  /* 木头小物 */
  [/多粗/, sky((t) => hollow(L(9, 20, t), 0.42)), /^log/],
  [/木头多厚/, sky((t) => hollow(21, L(0.12, 0.92, t))), /^log/],
  [
    /多粗/,
    sky((t) => {
      const r = L(4, 9.6, t);
      return [
        [-2, 0],
        [0, 0],
        [2, 0],
        [-1, 1],
        [1, 1],
        [0, 2],
      ]
        .map(
          ([u, j]) =>
            O(32 + u * r, 57 - r - j * r * 1.74, r * 0.97, K.woodD) +
            O(31.5 + u * r, 56.5 - r - j * r * 1.74, r * 0.78, H.cut) +
            O(31.5 + u * r, 56.5 - r - j * r * 1.74, r * 0.4, "#d9b27f"),
        )
        .join("");
    }),
    /woodpile/,
  ],
  [
    /多长/,
    sky((t) =>
      [
        [0, 50],
        [0, 38],
        [0, 26],
      ]
        .map(([a, y], i) => lying(32 + a + (i - 1) * 1.6, y, L(20, 58, t), 6.6))
        .join(""),
    ),
    /woodpile/,
  ],
  [/木头多厚/, sky((t) => bench(L(2.6, 9.5, t))), /bench/],
  [/坐多深/, sky((t) => show(benchDeep(L(4, 22, t)), "seat"))],
  [/多长/, sky((t) => lying(32, 45, L(24, 62, t), 12)), /^log/],
  [/多胖/, paper((t) => p.paperOf(1, 6, L(0.6, 1.6, t))), /paper-lantern/],
  [/板多长/, sky((t) => show(signs({ len: L(0.5, 1.26, t) }), "arm")), /sign/],
  [/板多宽/, sky((t) => show(signs({ wide: L(0.45, 1.3, t) }), "arm")), /sign/],
  [/桩多粗/, sky((t) => show(signs({ post: L(0.5, 2, t), len: 0.96 }), "post")), /sign/],
  [/车斗多长/, sky((t) => show(cart({ len: L(18, 40, t), wide: 10 }), "tub"))],
  [/车斗多宽/, sky((t) => show(cart({ wide: L(4, 24, t), len: 26 }), "tub"))],
  [/车斗多深/, sky((t) => show(cart({ tub: L(6, 25, t) }), "tub"))],
  [/多长/, sky((t) => crate(L(16, 46, t), 25, 9)), /crate/],
  [/多宽/, sky((t) => crate(26, 25, L(4, 28, t))), /crate/],
  [/多高/, sky((t) => measured(crate(32, L(9, 38, t), 12), L(39, 9, t))), /crate/],
  [/盆多粗/, sky((t) => show(pot(L(7, 21, t), 23), "pot"))],
  [/盆多高/, sky((t) => show(pot(14, L(9, 37, t)), "pot"))],
  [
    /隔多开/,
    sky((t) => {
      const d = L(9, 20, t);
      return miniPot(32, 57, 1.08, 1) + miniPot(32 - d, 58, 0.82, 2) + miniPot(32 + d, 58, 0.82, 0);
    }),
  ],
  [/杆多粗/, sky((t) => show(hanging({ thick: L(0.5, 1.7, t) }), "pole", "arm")), /hanging/],
  [/桩多高/, sky((t) => show(nest(L(8, 38, t), 0.92), "pole")), /birdhouse/],
  [/屋子多大/, sky((t) => show(nest(L(20, 14, t), L(0.62, 1.62, t)), "house"))],
  [/凳子多高/, sky((t) => show(hive(L(5, 27, t)), "stool"))],
  [/布多长/, grass((t) => cloth(L(18, 52, t), 26)), /picnic/],
  [/布多宽/, grass((t) => cloth(44, L(10, 46, t))), /picnic/],
  [/几颗果子/, grass((_, v) => mute(cloth(46, 34), 0.3) + applesOn(v)), /picnic/],
  /* 码头、水车、汀步 */
  [/台面多高/, air((t) => show(dock({ y: L(44, 17, t) }), "deck", "water"))],
  [/隔多远一对桩/, air((t) => show(dock({ gap: L(11.5, 48, t) }), "post", "water"))],
  [/桩子露出多高/, air((t) => show(dock({ y: 38, over: L(2, 30, t) }), "post", "coil", "water")), /dock/],
  [/桩子多粗/, air((t) => show(dock({ w: L(3.4, 13, t) }), "post", "water")), /dock/],
  [
    /缠几圈绳/,
    air(
      (_, v) =>
        mute(
          B(-2, 44, 68, 10, 2, K.wood) + B(-2, 44, 68, 4, 2, K.woodL) + S("M6 45V54M56 45V54", K.woodD, 1.6),
        ) +
        stake(32, 9, 70, 26) +
        coils(32, 17, 26, v, 5.4) +
        G(pool(57), "", 0.9),
    ),
  ],
  [
    /尽头宽出多少/,
    lake((t) => {
      const w = L(11, 28, t),
        row = (y: number, q: number, i: number) =>
          B(32 - q, y, q * 2, 6.4, 1.2, i % 2 ? "#c08a5c" : K.woodL) +
          B(32 - q, y + 4.6, q * 2, 1.8, 0.8, K.woodD, 0.5);
      return (
        mute(
          many(6, (i) => row(29 + i * 7, 11, i)),
          0.36,
        ) +
        many(3, (i) => row(8 + i * 7, w, i)) +
        [-1, 1]
          .map(
            (s) =>
              O(32 + s * (w - 0.5), 10, 3.4, K.woodD) +
              O(32 + s * (w - 0.5) - 0.4, 9.6, 2.4, H.cut) +
              O(32 + s * (w - 0.5), 26, 3.4, K.woodD) +
              O(32 + s * (w - 0.5) - 0.4, 25.6, 2.4, H.cut),
          )
          .join("")
      );
    }),
  ],
  [
    /桩子之间拉着绳/,
    air(
      (t) =>
        mute(
          stake(9, 14, 66, 6.4) +
            stake(32, 14, 66, 6.4) +
            stake(55, 14, 66, 6.4) +
            B(-2, 38, 68, 5.4, 1.6, K.wood) +
            B(-2, 38, 68, 2.3, 1, K.woodL),
        ) +
        on(
          t,
          S("M-14 20Q-3 32 9 20Q20 33 32 20Q43 33 55 20Q66 33 78 20", H.rope, 3.4) +
            S("M9 21.500Q20 34.500 32 21.500Q43 34.500 55 21.500", H.ropeD, 1.2) +
            coils(9, 18, 6.4, 1.6, 3) +
            coils(32, 18, 6.4, 1.6, 3) +
            coils(55, 18, 6.4, 1.6, 3),
        ) +
        G(pool(50), "", 0.86),
    ),
  ],
  [/几块斗板/, air((_, v) => show(mill({ n: v }), "bucket", "water"))],
  [/轮辋多宽/, air((t) => show(mill({ rim: L(2, 11, t), r: 21 }), "rim", "water"))],
  [/石墩多大/, air((_, v) => show(mill({ rocks: v * 0.86 }), "rock", "water")), /waterwheel/],
  [/几根辐条/, air((_, v) => show(mill({ spokes: v, r: 21 }), "spoke", "hub", "water")), /waterwheel/],
  [
    /轮子多大/,
    air((t) => show(mill({ r: L(10, 23, t), y: 31 }), "bucket", "spoke", "rim", "hub", "water")),
    /waterwheel/,
  ],
  [
    /轮子离地多高/,
    air((t) => show(mill({ r: 15, y: L(45, 19, t) }), "bucket", "spoke", "rim", "hub", "water")),
  ],
  [
    /轮子多宽/,
    air((t) => {
      const n = L(3, 19, t);
      return (
        pool(54) +
        G(
          deep((c) => loop(32, 32, 17, c, 6), n, K.woodD, 1, -0.3) +
            many(12, (i) => {
              const a = i * 0.5236 + 0.1;
              return S(
                `M${f(32 + Math.cos(a) * 20)} ${f(32 + Math.sin(a) * 20)}l${f(n)} ${f(-n * 0.3)}`,
                "#c08a5c",
                4,
              );
            }) +
            flatOf(wheel(32, 32, 19, { n: 0 })),
          `translate(${f(-n * 0.5)} ${f(n * 0.12)})`,
        )
      );
    }),
    /waterwheel/,
  ],
  [
    /转得多快/,
    air(
      (t) =>
        flatOf(mill({ turn: 8 + t * 40 })) +
        S(
          `M7 20Q12 6 ${f(L(12, 27, t))} ${f(L(9, 2, t))}M57 40Q52 54 ${f(L(52, 37, t))} ${f(L(51, 58, t))}`,
          C.cream,
          3.4,
          L(0.1, 1, t),
        ),
    ),
    /waterwheel/,
  ],
  [
    /隔多远一块/,
    lake((t) =>
      many(L(7, 2.6, t), (i) =>
        p.slab(32 + (i % 2 ? 5 : -5), 8 + i * L(9.4, 27, t), 11, 6.4, i, i % 2 ? K.stone : K.stoneL),
      ),
    ),
  ],
  /* 过冬的 */
  [/花环多大/, sky((_, v) => show(street({ wreath: v }), "wreath"))],
  [/灯多大/, sky((t) => show(street({ lamp: L(0.62, 1.4, t), wreath: 0.8 }), "lamp")), /street/],
  [/顶多宽/, sky((t) => show(street({ roof: L(0.7, 1.7, t), wreath: 0.8 }), "roof")), /street/],
  [
    /几个盒子/,
    sky((_, v) =>
      many(v, (i) => i.toString() + ",")
        .split(",")
        .slice(0, -1)
        .map(Number)
        .sort((a, b) => [3, 4, 2, 5, 1, 0, 6, 8, 7][a] - [3, 4, 2, 5, 1, 0, 6, 8, 7][b])
        .map((i) => {
          const g = clamp(v - i);
          return flatOf(
            gift(
              [31, 14, 49, 24, 42, 38, 8, 57, 22][i],
              [53, 56, 56, 40, 40, 59, 60, 60, 60][i],
              [17, 14, 14, 13, 13, 11, 9, 9, 9][i] * g,
              [17, 14, 12, 13, 15, 9, 9, 8, 8][i] * g,
              [0, 1, 2, 4, 3, 3, 0, 4, 2][i],
            ),
          );
        })
        .join(""),
    ),
  ],
  [
    /盒子多大/,
    sky((t) => {
      const w = L(14, 40, t);
      return flatOf(gift(32, 57, w, w * 0.92, 0));
    }),
  ],
  [/盒子多高/, sky((t) => flatOf(gift(32, 57, 28, L(11, 44, t), 1)))],
  [/蝴蝶结多大/, sky((_, v) => show(gift(32, 58, 38, 27, 1, { bow: v * 0.9 }), "bow"))],
  [/离地多高/, sky((t) => show(sleigh({ lift: L(1, 19, t) }), "body")), /sleigh/],
  [/木条多粗/, sky((t) => show(sleigh({ lift: 9, bar: L(0.55, 2, t) }), "bar")), /sleigh/],
  [/座上几件礼物/, sky((_, v) => show(sleigh({ gifts: v }), "gift"))],
  [
    /有靠垫/,
    sky((t) => mute(flatOf(sleigh())) + G("", "") + on(t, sleigh({ pad: 1 })[2][1]) + mute(sleigh()[3][1])),
  ],
];

/* ---------- 几选一 ---------- */
const lay = (kind: number) => {
  const c = [K.brick, K.brickL, mix(K.brick, K.brickD, 0.5)],
    one = (x: number, y: number, w: number, h: number, i: number) =>
      p.brick(x + 0.6, y + 0.4, w - 1.4, h - 2, c[i % 3]);
  return (
    B(0, 0, 64, 64, 0, C.soil) +
    (kind === 0
      ? many(16, (i) => {
          const x = (i % 4) * 16,
            y = Math.floor(i / 4) * 16;
          return ((i % 4) + Math.floor(i / 4)) % 2
            ? one(x, y, 16, 8, i) + one(x, y + 8, 16, 8, i + 1)
            : one(x, y, 8, 16, i) + one(x + 8, y, 8, 16, i + 2);
        })
      : kind === 1
        ? many(6, (j) => many(5, (i) => one((i - (j % 2) * 0.5) * 18, j * 11, 18, 11, i * 2 + j)))
        : many(6, (j) => many(5, (i) => one(j * 11, (i - (j % 2) * 0.5) * 18, 11, 18, i * 2 + j))))
  );
};
const kerb = (at: number[]) =>
  P("M20-4H44V68H20Z", C.soil) +
  at
    .map((x) => many(6, (i) => p.slab(x, 4 + i * 11.4, 5.4, 4.8, i + x, i % 2 ? K.stone : K.stoneL)))
    .join("");
/** 敞口的木箱：上面放 inner */
const openCrate = (inner: string, lid = false) =>
  crateBox(8, 30, 38, 26, 11, K.woodD, K.woodD, "#6b4630") +
  inner +
  many(
    3,
    (j) =>
      B(8, 30 + j * 8.8, 38, 7.8, 1.2, j % 2 ? "#c08a5c" : K.wood) +
      pg(
        [
          [46.6, 30.6 + j * 8.8],
          [57, 24.6 + j * 8.8],
          [57, 31.4 + j * 8.8],
          [46.6, 37.4 + j * 8.8],
        ],
        "#a06c45",
        0.6,
      ),
  ) +
  B(7, 29, 5, 28, 1.4, K.woodL) +
  B(42, 29, 5, 28, 1.4, K.woodL) +
  (lid
    ? pg(
        [
          [5, 28],
          [16, 21],
          [60, 21],
          [49, 28],
        ],
        K.woodL,
        1.6,
      ) +
      pg(
        [
          [5, 28],
          [49, 28],
          [49, 31],
          [5, 31],
        ],
        K.wood,
        1.6,
      ) +
      pg(
        [
          [49, 28],
          [60, 21],
          [60, 24],
          [49, 31],
        ],
        K.woodD,
        1.6,
      ) +
      S("M20 27L30 21.500M35 27L45 21.500", K.wood, 1.2)
    : "");
const stem = (x: number, y: number) => S(`M32 40Q${f(L(32, x, 0.6))} 30 ${x} ${y}`, C.grassD, 2);
export const propPicks: Pick[] = [
  [
    /怎么铺/,
    {
      weave: grass(() => lay(0)),
      across: grass(() => lay(1)),
      along: grass(() => lay(2)),
    },
  ],
  [
    /摆在哪/,
    {
      both: grass(() => kerb([17, 47])),
      left: grass(() => kerb([17])),
      right: grass(() => kerb([47])),
      middle: grass(() => many(6, (i) => p.slab(32, 4 + i * 11.4, 6.4, 5.2, i, i % 2 ? K.stone : K.stoneL))),
    },
  ],
  [
    /箱子里/,
    {
      lid: sky(() => openCrate("", true)),
      none: sky(() => openCrate("")),
      fruit: sky(() =>
        openCrate(
          [
            [18, 27],
            [29, 27],
            [40, 27],
            [24, 21],
            [35, 21],
            [46, 23],
          ]
            .map(
              ([x, y], i) =>
                O(x, y, 6.4, i % 2 ? "#e9704f" : "#f2935c") + O(x - 2, y - 2.2, 2, "#ffd2ac", 1.4),
            )
            .join(""),
        ),
      ),
    },
  ],
  [
    /装着什么/,
    {
      none: sky(() => p.cartOf(6, 1, "")),
      hay: sky(() =>
        p.cartOf(
          6,
          1,
          G(
            P("M6 29Q8 12 24 10Q42 10 46 29Z", H.straw) +
              P("M26 10.500Q42 10 46 29H34Q34 16 26 10.500Z", H.strawD, 0.5) +
              S("M12 24L18 15M20 26L23 13M29 25L28 13M37 26L34 15", H.strawL, 2) +
              S("M12 17L8 15M39 15L43 13M27 10.500L29 7M18 12L16 9", H.straw, 2),
            "translate(12 0)",
          ),
        ),
      ),
      flowers: sky(() => p.cartOf()),
    },
  ],
  [
    /种着什么/,
    {
      round: sky(() => flatOf(pot(14, 23))),
      sword: sky(
        () =>
          [-134, -46, -118, -62, -104, -76, -90]
            .map((a, i) =>
              leaf(32, 36, [24, 24, 29, 29, 32, 32, 35][i], 3.4, a, i % 2 ? "#7db58a" : "#66a27c", "#4b8a6a"),
            )
            .join("") + pot(14, 23)[1][1],
      ),
      bloom: sky(
        () =>
          stem(20, 18) +
          stem(44, 18) +
          stem(32, 10) +
          leaf(32, 36, 17, 5.4, -160) +
          leaf(32, 36, 17, 5.4, -20) +
          flower(20, 18, 8, kinds.white) +
          flower(44, 18, 8, kinds.yellow) +
          flower(32, 10, 8.6, kinds.pink) +
          pot(14, 23)[1][1],
      ),
    },
  ],
];
