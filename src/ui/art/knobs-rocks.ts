/** 石拱、六棱石柱、石圈、开花石，还有木桩路、拼花路、草缝石板：每个数一张自己的小图 */
import { B, C, G, L, O, P, R, S, blade, f, flower, kinds, land, leaf, many, mix, spin, zoom } from "./kit";
import { K, frond } from "./parts";
import {
  air,
  feet,
  grass,
  H,
  mute,
  pg,
  sky,
  soil,
  type Draw,
  type Pick,
  type Pt,
  type Rule,
  measured,
} from "./stage";

const Y = 56;

/* ---------- 石拱 ---------- */
type Arch = { hole?: number; top?: number; crown?: number; leg?: number; deep?: number; moss?: number };
/** 正面看的一座石拱：左边亮、右腿暗，洞口露出一点侧壁 */
const arch = ({ hole = 11, top = 23, crown = 10, leg = 10, deep = 3, moss = 0 }: Arch = {}) => {
  const T = top + crown,
    [a, b] = [32 - hole - leg, 32 + hole + leg],
    out: Pt[] = [
      [a, Y],
      [a + 1, Y - T * 0.5],
      [a + leg * 0.6, Y - T * 0.86],
      [32 - hole * 0.4, Y - T],
      [32 + hole * 0.7, Y - T * 0.97],
      [b - leg * 0.4, Y - T * 0.76],
      [b - 0.5, Y - T * 0.4],
      [b, Y],
    ],
    way: Pt[] = [
      [32 - hole, Y],
      [32 - hole * 0.98, Y - top * 0.5],
      [32 - hole * 0.62, Y - top * 0.88],
      [32 + hole * 0.1, Y - top],
      [32 + hole * 0.7, Y - top * 0.86],
      [32 + hole, Y - top * 0.48],
      [32 + hole, Y],
    ],
    band = [...out, ...[...way].reverse()],
    line = (...p: Pt[]) => S("M" + p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L"), K.rim, 1.5, 0.95);
  return (
    /* 往后退着叠几层，洞里才看得见厚度 */
    many(Math.ceil(deep), (i) => {
      const k = deep - i;
      return k > 0 ? G(pg(band, i ? K.stoneX : K.stoneD), `translate(${f(k)} ${f(-k * 0.5)})`) : "";
    }) +
    pg(band, K.stone) +
    pg([out[2], out[3], out[4], way[4], way[3], way[2]], K.stoneL) +
    pg([out[5], out[6], out[7], way[6], way[5], way[4]], K.stoneD) +
    line(out[2], way[2]) +
    line(out[4], way[4], way[5]) +
    line(way[2], way[3], way[4]) +
    many(moss * 6, (i, _, g) =>
      O(
        32 + [-4, 4, -11, 11, -1, 7][i] * (hole / 11),
        Y - T * [1, 0.98, 0.9, 0.86, 0.9, 0.9][i],
        5.4 * g,
        i % 3 ? C.grass : C.grassL,
        3.2 * g,
      ),
    )
  );
};

/* ---------- 六棱石柱 ---------- */
/** 一根，站在 (x, y)。cut 断成几节 */
const prism = (x: number, y: number, w: number, h: number, cut = 0) => {
  const t = y - h,
    d = w * 0.15,
    at = (u: number, v: number): Pt => [x + u * w, t + v * d],
    joint = (k: number) =>
      S(
        `M${f(x - w / 2)} ${f(L(y, t, k))}L${f(x - w * 0.22)} ${f(L(y, t, k) + d)}H${f(x + w * 0.22)}L${f(x + w / 2)} ${f(L(y, t, k))}`,
        K.rim,
        1.3,
        0.9,
      );
  return (
    pg([at(-0.5, 0), at(-0.22, 1), [x - w * 0.22, y + d], [x - w / 2, y]], K.stone, 0.8) +
    pg(
      [at(-0.22, 1), at(0.22, 1), [x + w * 0.22, y + d], [x - w * 0.22, y + d]],
      mix(K.stone, K.stoneL, 0.5),
      0.8,
    ) +
    pg([at(0.22, 1), at(0.5, 0), [x + w / 2, y], [x + w * 0.22, y + d]], K.stoneD, 0.8) +
    many(cut, (i, _, g) => (g > 0.4 ? joint((i + 0.8) / (Math.ceil(cut) + 0.7)) : "")) +
    pg([at(-0.5, 0), at(-0.22, 1), at(0.22, 1), at(0.5, 0), at(0.22, -1), at(-0.22, -1)], K.rim, 0.8)
  );
};
type Stand = {
  n?: number;
  tall?: number;
  w?: number;
  steps?: number;
  vary?: number;
  cut?: number;
};
/** 一丛：后排高，前排矮。从后往前画 */
const stand = ({ n = 8, tall = 1, w = 10, steps = 0.8, vary = 0.4, cut = 0 }: Stand = {}) => {
  const spots = [
    [0, 0, 40],
    [-1, 0, 32],
    [1, 0, 34],
    [-0.5, 1, 30],
    [0.5, 1, 26],
    [-1.5, 1, 24],
    [1.5, 1, 22],
    [0, 2, 17],
    [-1, 2, 14],
    [1, 2, 12],
    [2, 0, 24],
    [-2, 0, 22],
  ];
  return spots
    .slice(0, Math.ceil(n))
    .map(([a, b, h], i) => ({ a, b, h, i }))
    .sort((p, q) => p.b - q.b)
    .map(({ a, b, h, i }) =>
      prism(
        32 + a * w,
        Y - 5 + b * w * 0.32,
        w * 0.98,
        L(30, h, steps) * (1 - (R(i + 4) - 0.2) * vary * 0.5) * tall * Math.min(1, n - i),
        cut * (h / 26),
      ),
    )
    .join("");
};
/** 站在草地上，地平线靠上 */
const lea = (d: Draw) => air((t, v) => land(32, "#a9cf76", C.grass) + d(t, v));
/** 倒在地上的一截 */
const fallen = (x: number, y: number, k: number, flip = false) =>
  G(
    pg(
      [
        [-11, -4],
        [8, -7],
        [10, -2],
        [-9, 2],
      ],
      K.stoneL,
      1,
    ) +
      pg(
        [
          [-9, 2],
          [10, -2],
          [8.5, 3],
          [-10, 6.5],
        ],
        K.stoneD,
        1,
      ) +
      pg(
        [
          [-13, 0],
          [-11, -4],
          [-9, 2],
          [-10, 6.5],
          [-13, 5],
        ],
        K.rim,
        1,
      ),
    `translate(${f(x)} ${f(y)}) scale(${f(flip ? -k : k)} ${f(k)})`,
  );

/* ---------- 石圈 ---------- */
type Ring = {
  n?: number;
  wide?: number;
  tall?: number;
  fat?: number;
  beams?: number;
  down?: number;
  lean?: number;
  heart?: number;
};
/** 斜着看下去的一圈。正前面留一个口 */
const ring = ({
  n = 8,
  wide = 1,
  tall = 1,
  fat = 1,
  beams = 1,
  down = 0,
  lean = 0.2,
  heart = 0,
}: Ring = {}) => {
  const m = Math.ceil(n),
    all = Array.from({ length: m }, (_, i) => {
      const a = Math.PI / 2 + ((i + 0.75) / (m + 0.5)) * Math.PI * 2;
      return {
        i,
        a,
        x: 32 + Math.cos(a) * 23 * wide,
        y: 41 + Math.sin(a) * 12.5 * wide,
        g: Math.min(1, n - i),
      };
    }),
    /* 横梁架在最后面的几对上 */
    back = Math.floor((m - 1) / 2),
    pairs = [back, back + 2, back - 2].slice(0, Math.ceil(beams)).filter((i) => i >= 0 && i + 1 < m),
    fell = [m - 1, 0, m - 2].slice(0, Math.ceil(down)),
    one = (x: number, y: number, h: number, w: number, turn: number) =>
      spin(
        pg(
          [
            [x - w / 2, y],
            [x - w * 0.42, y - h * 0.9],
            [x + w * 0.05, y - h],
            [x + w * 0.1, y],
          ],
          K.stoneL,
          1.2,
        ) +
          pg(
            [
              [x + w * 0.1, y],
              [x + w * 0.05, y - h],
              [x + w * 0.42, y - h * 0.84],
              [x + w / 2, y],
            ],
            K.stoneD,
            1.2,
          ),
        turn,
        x,
        y,
      );
  return (
    O(32, 42, 27 * wide, C.grassL, 14.5 * wide, 0.55) +
    [...all]
      .sort((p, q) => p.y - q.y)
      .map(({ i, x, y, g }) => {
        const mate = pairs.find((k) => k === i || k + 1 === i),
          h = 17 * tall * g * (mate === undefined ? 0.8 + R(i + 3) * 0.3 : 1);
        if (fell.includes(i) && mate === undefined)
          return spin(one(x, y, h * 0.95, 7.4 * fat, 0), x < 32 ? -78 : 78, x, y);
        return one(x, y, h, 6.6 * fat, (R(i + 9) - 0.5) * lean * (mate === undefined ? 44 : 0));
      })
      .join("") +
    pairs
      .map((k, j) => {
        const [p, q] = [all[k], all[k + 1]],
          g = Math.min(1, beams - j),
          [a, b] = p.x < q.x ? [p, q] : [q, p],
          [x0, y0, x1, y1] = [a.x - 4.5, a.y - 17 * tall, b.x + 4.5, b.y - 17 * tall];
        return G(
          pg(
            [
              [x0, y0],
              [x1, y1],
              [x1, y1 - 5.4],
              [x0, y0 - 5.4],
            ],
            K.stone,
            1.4,
          ) +
            pg(
              [
                [x0, y0 - 3.6],
                [x1, y1 - 3.6],
                [x1 - 1, y1 - 5.8],
                [x0 + 1, y0 - 5.8],
              ],
              K.rim,
              1,
            ),
          "",
          g,
        );
      })
      .join("") +
    (heart > 0.01
      ? G(O(32, 43.6, 8, K.stoneD, 3.8) + O(32, 42, 8, K.stoneL, 3.6), "", L(0.15, 1, heart))
      : "")
  );
};

/* ---------- 开花石 ---------- */
type Cleft = {
  gap?: number;
  bloom?: number;
  size?: number;
  fern?: number;
  green?: number;
  tall?: number;
};
/** 裂成两半的大石头，缝里长着东西 */
const cleft = ({ gap = 5, bloom = 3, size = 1, fern = 2, green = 4, tall = 1 }: Cleft = {}) => {
  const t = Y - 34 * tall,
    g = gap / 2,
    a = 31 - g,
    b = 33 + g,
    w = 2.8;
  return (
    many(fern, (i, _, k) =>
      frond(32, t + 6, 19 * k, [-128, -52, -90, -160, -20, -108][i], 5, 1.3, 0.6, i % 2 ? C.grass : C.grassD),
    ) +
    pg(
      [
        [a, Y],
        [a - w, t + 3],
        [b + w, t + 5],
        [b, Y],
      ],
      mix(C.grassX, "#4c3a2c", 0.55),
      0.5,
    ) +
    pg(
      [
        [7, Y],
        [8, Y - 17 * tall],
        [16, Y - 29 * tall],
        [a - w, t],
        [a, Y],
      ],
      K.stone,
    ) +
    pg(
      [
        [8, Y - 17 * tall],
        [16, Y - 29 * tall],
        [a - w, t],
        [a - w * 0.6 - 3, Y - 20 * tall],
      ],
      K.stoneL,
    ) +
    pg(
      [
        [b, Y],
        [b + w, t + 3],
        [47, Y - 26 * tall],
        [56, Y - 13 * tall],
        [57, Y],
      ],
      K.stoneD,
    ) +
    pg(
      [
        [b + w, t + 3],
        [47, Y - 26 * tall],
        [56, Y - 13 * tall],
        [b + w * 0.6 + 4, Y - 18 * tall],
      ],
      mix(K.stone, K.stoneL, 0.4),
    ) +
    many(green, (i, _, k) => {
      const y = L(Y - 2, t + 5, (i + 0.4) / Math.max(4, Math.ceil(green)));
      return (
        leaf(32, y, 9.5 * k, 3.6 * k, -152 + (i % 3) * 12, i % 2 ? C.grass : "#7cb35c", C.grassD) +
        leaf(32, y, 9.5 * k, 3.6 * k, -30 - (i % 3) * 12, i % 2 ? "#7cb35c" : C.grass, C.grassD)
      );
    }) +
    many(bloom, (i, _, k) =>
      flower(
        32 + [0, -5, 6, 4, -6, 1, -3, 7][i],
        L(Y - 6, t + 2, [0.95, 0.68, 0.76, 0.4, 0.42, 0.18, 1.1, 1.08][i]),
        5.4 * size * k,
        kinds.pink,
      ),
    )
  );
};

/* ---------- 木桩路 ---------- */
/** 俯看的一截圆木 */
export const disc = (
  x: number,
  y: number,
  r: number,
  o: { rings?: number; crack?: number; grey?: number; turn?: number } = {},
) => {
  const pale = mix("#f0cf9f", "#d3cabb", o.grey ?? 0),
    line = mix("#cf9c68", "#a59a8b", o.grey ?? 0);
  return (
    O(x, y + r * 0.2, r, mix(K.woodD, "#4c3528", 0.45)) +
    O(x, y, r, K.woodD) +
    O(x, y, r * 0.84, pale) +
    many(o.rings ?? 2, (i, _, g) => {
      const k = 0.84 * (1 - (i + 0.8) / (Math.ceil(o.rings ?? 2) + 0.6));
      return `<circle cx="${f(x + r * 0.05)}" cy="${f(y - r * 0.03)}" r="${f(r * k)}" fill="none" stroke="${line}" stroke-width="${f(Math.max(0.9, r * 0.08) * g)}"/>`;
    }) +
    ((o.crack ?? 0) > 0.02
      ? spin(
          P(
            `M${f(x)} ${f(y)}L${f(x + r * 0.84)} ${f(y - r * 0.1 * o.crack!)}V${f(y + r * 0.1 * o.crack!)}Z`,
            mix(line, "#5a4030", 0.6),
          ),
          o.turn ?? 40,
          x,
          y,
        )
      : "")
  );
};
const LOGS: [number, number, number][] = [
  [19, 14, 10],
  [43, 11, 9],
  [31, 32, 10.5],
  [50, 33, 8.5],
  [13, 37, 8.5],
  [22, 54, 10],
  [45, 54, 10],
];
const CHIPS: [number, number, number][] = [
  [31, 18, 3.4],
  [52, 21, 3.8],
  [9, 25, 3.6],
  [33.5, 47, 4],
  [57, 45, 3.4],
  [8, 48, 3.4],
  [32, 5, 3.6],
  [20, 26.5, 3.2],
  [40, 21.5, 3.2],
];
type Logs = {
  size?: number;
  vary?: number;
  gap?: number;
  rings?: number;
  crack?: number;
  hue?: number;
  fill?: number;
  lost?: number;
  jump?: number;
};
const logs = ({
  size = 1,
  vary = 0.3,
  gap = 0,
  rings = 2,
  crack = 0,
  hue = 0.2,
  fill = 6,
  lost = 0,
  jump = 0,
}: Logs = {}) =>
  zoom(
    LOGS.map(([x, y, r], i) => {
      const k = Math.max(0, Math.min(1, lost * 5 - ((i * 3) % 7))),
        s = r * (1 + (i % 2 ? -1 : 0.6) * vary * 0.4) * (1 - gap * 0.35);
      return k >= 1
        ? ""
        : zoom(
            disc(x, y - (i % 3) * jump * 2.4, s, {
              rings,
              crack: i % 2 ? 0 : crack,
              grey: hue * (i % 3 === 1 ? 1 : i % 3 === 2 ? 0.35 : 0),
              turn: 30 + i * 67,
            }),
            1 - k,
            x,
            y,
          );
    }).join("") + many(fill, (i, _, g) => disc(CHIPS[i][0], CHIPS[i][1], CHIPS[i][2] * g, { rings: 1 })),
    size,
  );
/** 侧看几截，露出土面 */
const stubs = (high: number, uneven = 0.2) =>
  many(4, (i) => {
    const h = high * (1 + (R(i + 1) - 0.5) * uneven * 1.6),
      x = 10.5 + i * 14.3;
    return (
      B(x - 6.6, 50 - h, 13.2, h + 8, 1.5, K.wood) +
      B(x + 1.6, 50 - h, 5, h + 8, 1.5, K.woodD, 0.6) +
      O(x, 50 - h, 6.6, K.woodD, 2.9) +
      O(x, 49.7 - h, 5.6, H.cut, 2.2) +
      O(x, 49.7 - h, 2.8, "#dcae7a", 1.1)
    );
  });

/* ---------- 拼花路 ---------- */
const PALE = "#ece0cb",
  DARK = "#7f8794",
  WARM = "#d98f76";
/** 一颗石子 */
export const bead = (x: number, y: number, r: number, c: string, deg = 0, thin = 0.72) =>
  O(x + 0.3, y + r * 0.34, r, mix(c, "#6b5f58", 0.5), r * thin, 1, deg) + O(x, y, r, c, r * thin, 1, deg);
/** 一串石子，沿着给出的点 */
const beads = (p: Pt[], c: string, r = 1.9, gap = 4) => {
  let s = "",
    left = 0;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    for (; left < long; left += gap)
      s += bead(L(a[0], b[0], left / long), L(a[1], b[1], left / long), r, c, deg);
    left -= long;
  }
  return s;
};
/** 石子拼的一朵小花 */
export const rosette = (x: number, y: number, r: number, c = WARM, n = 6) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.283;
    return bead(
      x + Math.cos(a) * r * 0.62,
      y + Math.sin(a) * r * 0.62,
      r * 0.36,
      c,
      (a * 180) / Math.PI,
      0.62,
    );
  }).join("") + bead(x, y, r * 0.24, DARK, 0, 1);
/** 铺底的石子。free 说哪里空着 */
const field = (
  free: (x: number, y: number) => boolean,
  r = 1.75,
  mess = 0.3,
  shade = 0,
  lost = 0,
  x0 = 12,
  x1 = 53,
) => {
  let s = "";
  for (let j = 0, y = 1; y < 66; y += r * 2.05, j++)
    for (let x = x0 + (j % 2 ? r * 1.2 : 0), i = 0; x < x1; x += r * 2.4, i++) {
      const q = R(i * 7 + j * 31);
      if (!free(x, y) || q < lost * 0.8) continue;
      const tone = R(i * 13 + j * 5);
      s += bead(
        x + (q - 0.5) * mess * 1.6,
        y + (tone - 0.5) * mess * 1.6,
        r,
        mix(
          PALE,
          tone < 0.35 ? "#d39a7c" : tone < 0.7 ? "#c9b08d" : "#8f97a3",
          shade * Math.abs(q - 0.5) * 1.5,
        ),
        (q - 0.5) * mess * 120,
        0.76,
      );
    }
  return s;
};
/** 只有石子，没有花样：讲石子自己的时候用 */
const all = () => true;
const rims = (w: number, r = 1) =>
  w < 0.03
    ? ""
    : [0, 1]
        .map((side) =>
          many(
            7,
            (i) =>
              B(side ? 60 - 5 * w : 4, i * 10 - 3.5, 5 * w, 8.6, 1.8 * r, K.stoneD) +
              B(side ? 60 - 5 * w : 4, i * 10 - 4.6, 5 * w, 8, 1.8 * r, K.stoneL),
          ),
        )
        .join("");
type Mosaic = {
  way?: string;
  size?: number;
  long?: number;
  rim?: number;
  mess?: number;
  shade?: number;
  lost?: number;
  dim?: boolean;
};
/** 竖着走的一段。把花样以外的压淡，花样才是主角 */
const mosaic = ({
  way = "diamond",
  size = 1,
  long = 1,
  rim = 1,
  mess = 0.2,
  shade = 0.2,
  lost = 0,
  dim = true,
}: Mosaic = {}) => {
  const soft = (s: string) => (dim ? mute(s, 0.3) : s),
    r = 1.75 * size,
    P0 = 34 * long;
  if (way === "wave") {
    const wave = (x: number): Pt[] =>
      Array.from({ length: 34 }, (_, i) => [x + Math.sin(i * 0.2 + 0.6) * 5.5, i * 2.1 - 2]);
    return (
      [PALE, DARK, PALE, WARM, PALE, DARK, PALE, WARM, PALE]
        .map((c, i) => {
          const s = beads(wave(16 + i * 4), c, 1.85, 4.1);
          return c === PALE ? soft(s) : s;
        })
        .join("") + rims(rim)
    );
  }
  if (way === "ring") {
    const mids = [32, 73],
      on = (x: number, y: number) => mids.every((m) => Math.hypot(x - 32, y - m) > 19.5);
    return (
      soft(field(on, r, mess, shade, lost)) +
      mids
        .map(
          (m) =>
            beads(
              Array.from({ length: 37 }, (_, i): Pt => [
                32 + Math.cos(i * 0.1745) * 17.4,
                m + Math.sin(i * 0.1745) * 17.4,
              ]),
              DARK,
              2,
              4.15,
            ) +
            Array.from({ length: 11 }, (_, i) => {
              const a = (i / 11) * 6.283;
              return bead(
                32 + Math.cos(a) * 11.6,
                m + Math.sin(a) * 11.6,
                2.5,
                "#fbf3e3",
                (a * 180) / Math.PI,
                0.7,
              );
            }).join("") +
            rosette(32, m, 9.6),
        )
        .join("") +
      rims(rim)
    );
  }
  const half = 19,
    zig = (s: number): Pt[] =>
      Array.from({ length: 7 }, (_, i) => [32 + (i % 2 ? s : -s) * half, 32 + ((i - 3.5) * P0) / 2]);
  const mids = [-1, 0, 1].map((i) => 32 + i * (P0 / 2)),
    core = (x: number, y: number) => mids.every((m) => Math.hypot(x - 32, y - m) > 8.6);
  return (
    soft(field((x, y) => core(x, y) && clear(zig(1), x, y) && clear(zig(-1), x, y), r, mess, shade, lost)) +
    beads(zig(1), DARK) +
    beads(zig(-1), DARK) +
    mids.map((m, i) => rosette(32, m, 7.6, i % 2 ? WARM : "#fbf3e3", 6)).join("") +
    rims(rim)
  );
};
/** (x, y) 离这串折线够不够远 */
const clear = (p: Pt[], x: number, y: number) =>
  p.every((a, i) => {
    const b = p[Math.min(p.length - 1, i + 1)],
      [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) > 3;
  });

/* ---------- 草缝石板 ---------- */
/** 俯看的一块方石板 */
export const tile = (x: number, y: number, w: number, h: number, c: string = K.stone, turn = 0) =>
  spin(
    B(x, y + 1.7, w, h, 1.4, mix(K.stoneX, C.grassX, 0.35)) +
      B(x, y, w, h, 1.4, mix(c, K.rim, 0.55)) +
      B(x + 1.1, y + 1.1, w - 2.2, h - 2.2, 1, c),
    turn,
    x + w / 2,
    y + h / 2,
  );
type Lawn = {
  way?: string;
  size?: number;
  gap?: number;
  mess?: number;
  hue?: number;
  lost?: number;
  chip?: number;
  blades?: number;
  bloom?: number;
};
const lawn = ({
  way = "grid",
  size = 18,
  gap = 3.4,
  mess = 0,
  hue = 0.3,
  lost = 0,
  chip = 0,
  blades = 0,
  bloom = 0,
}: Lawn = {}) => {
  const n = Math.ceil(64 / size) + 2;
  let s = B(0, 0, 64, 64, 0, C.grass);
  /* 缝里的草：两种绿的小撇 */
  s += many(26, (i) =>
    blade(
      R(i + 3) * 64,
      R(i + 50) * 66 + 3,
      4.6,
      2.6,
      (R(i + 90) - 0.5) * 3,
      i % 2 ? C.grassL : C.grassD,
      0.7,
    ),
  );
  for (let j = 2 - n; j < n; j++)
    for (let i = 2 - n; i < n; i++) {
      if (way === "checker" && (i + j) % 2) continue;
      const q = R(i * 5 + j * 17 + 40),
        gone = Math.max(0, Math.min(1, lost * 2.2 - R(i * 11 + j * 3 + 7) * 1.6)),
        slip = way === "brick" && j % 2 ? size / 2 : 0,
        x = i * size + 32 - size * 1.5 + gap / 2 + slip + (q - 0.5) * mess * 2.6,
        y = j * size + 32 - size * 1.5 + gap / 2 + (R(i + j * 7) - 0.5) * mess * 2.6,
        w = size - gap;
      if (gone >= 1 || x > 66 || y > 66 || x + w < -3 || y + w < -3) continue;
      s += zoom(
        tile(
          x,
          y,
          w,
          w,
          mix(mix(K.stone, K.stoneL, 0.45), q < 0.5 ? K.stoneD : "#cdb99c", hue * Math.abs(q - 0.5) * 1.8),
          (q - 0.5) * mess * 22,
        ) +
          (chip > q
            ? P(`M${f(x + w)} ${f(y - 1)}v${f(w * 0.4)}L${f(x + w * 0.55)} ${f(y - 1)}Z`, C.grass)
            : ""),
        1 - gone,
        x + w / 2,
        y + w / 2,
      );
    }
  const nodes: Pt[] = [
    [32 - size / 2, 32 - size / 2],
    [32 + size / 2, 32 + size / 2],
    [32 + size / 2, 32 - size / 2],
    [32 - size / 2, 32 + size / 2],
    [32, 32 - size / 2],
    [32 - size / 2, 32],
    [32 + size * 1.2, 32 + size / 2],
  ];
  return (
    s +
    many(blades * nodes.length, (i, _, g) => {
      const [x, y] = nodes[i];
      return [-150, -90, -30, 40, 150]
        .map((a, k) => leaf(x, y, 7.6 * g, 3 * g, a + i * 20, k % 2 ? C.grassL : "#a4cf68", C.grass, false))
        .join("");
    }) +
    many(bloom * nodes.length, (i, _, g) =>
      flower(nodes[i][0], nodes[i][1], 4.6 * g, { ...kinds.white, n: 6 }),
    )
  );
};
/** 侧看一排石板，草长在缝里 */
const low = (high: number, tall: number) =>
  many(3, (i) => {
    const h = high;
    return (
      B(4 + i * 20, 55 - h, 16, h + 10, 1.8, i % 2 ? K.stone : K.stoneD) +
      B(4 + i * 20, 55 - h, 16, 3.4, 1.6, K.stoneL)
    );
  }) +
  [2, 22, 42, 62]
    .flatMap((x, i) =>
      [-2.2, 2.2, 0].map((d, k) =>
        blade(x + d, 60, tall * (k > 1 ? 1.15 : 0.9), 3.8, d * 0.7, (i + k) % 2 ? C.grass : C.grassD),
      ),
    )
    .join("");

/* ---------- 名字 → 小图 ---------- */
const A = /^rock-arch$/,
  Q = /^stone-columns$/,
  W = /^stone-ring$/,
  F = /^blooming-stone$/,
  M = /^log-path$/,
  Z = /^mosaic-path$/,
  V = /^lawn-slabs$/;
export const rocks: Rule[] = [
  [
    /^多高$/,
    sky((t) => measured(arch({ top: L(11, 31, t), crown: L(8, 12, t), hole: L(9, 12, t) }), L(34, 10, t))),
    A,
  ],
  [/洞多宽/, sky((t) => arch({ hole: L(4.5, 18, t), leg: 9 })), A],
  [/拱顶多厚/, sky((t) => arch({ top: L(30, 15, t), crown: L(5, 22, t) })), A],
  [/腿多粗/, sky((t) => arch({ hole: 9, leg: L(5, 19, t) })), A],
  [
    /^多深$/,
    sky((t) =>
      G(arch({ hole: 9, leg: 8, top: 20, crown: 8, deep: L(1, 15, t) }), `translate(${f(L(0, -6, t))} 0)`),
    ),
    A,
  ],
  [/苔/, sky((t) => arch({ moss: t })), A],

  [/^多高$/, sky((t) => measured(stand({ tall: L(0.42, 1.12, t), w: 9 }), L(34, 6, t))), Q],
  [/^几根$/, sky((t) => stand({ n: L(2, 12, t), w: L(12, 9, t) })), Q],
  [/一根多粗/, sky((t) => stand({ n: 8, w: L(6, 15, t) })), Q],
  [/往前矮/, sky((t) => stand({ n: 10, steps: L(-0.1, 1, t), vary: 0.1 })), Q],
  [/高低不齐/, sky((t) => stand({ n: 7, steps: 0.25, vary: t * 1.9 })), Q],
  [/一节一节/, sky((t) => stand({ n: 3, w: 15, steps: 0.6, vary: 0.2, cut: t * 3 })), Q],
  [
    /倒下几截/,
    sky(
      (t) =>
        mute(zoom(stand({ n: 7 }), 0.78, 32, 50)) +
        many(t * 4, (i, _, g) => fallen([17, 47, 33, 57][i], [55, 56, 58, 50][i], 0.86 * g, i % 2 > 0)),
    ),
    Q,
  ],

  [/一圈几块/, lea((t) => ring({ n: L(4, 13, t), beams: 0, fat: L(1.1, 0.8, t) })), W],
  [/圈多大/, lea((t) => ring({ wide: L(0.55, 1.12, t), fat: L(0.8, 1, t), tall: 0.9 })), W],
  [/^多高$/, lea((t) => measured(zoom(ring({ tall: L(0.45, 1.5, t) }), 0.84, 27, 57), L(22, 9, t))), W],
  [/^多粗$/, lea((t) => ring({ fat: L(0.6, 1.6, t), n: 7 })), W],
  [/几道横梁/, lea((t) => ring({ beams: t * 3, tall: 1.1 })), W],
  [/倒下几块/, lea((t) => ring({ down: t * 3, beams: 0 })), W],
  [/歪多少/, lea((t) => ring({ lean: t * 1.6, beams: 0, tall: 1.15 })), W],
  [
    /中间的平石/,
    lea(
      (t) =>
        mute(ring({ beams: 1 })) +
        G(O(32, 44, 10, K.stoneD, 4.8) + O(32, 42, 10, K.stoneL, 4.6), "", L(0.12, 1, t)),
    ),
    W,
  ],

  [
    /^多高$/,
    sky((t) =>
      measured(zoom(cleft({ tall: L(0.5, 1.12, t), green: L(3, 5, t) }), 0.92, 28, 57, 1), L(20, 8, t)),
    ),
    F,
  ],
  [/缝裂多宽/, sky((t) => cleft({ gap: L(1, 15, t), bloom: 0, fern: 0, green: L(3, 5, t) })), F],
  [/开几朵花/, sky((t) => cleft({ bloom: t * 8, fern: 0 })), F],
  [/花多大/, sky((t) => cleft({ bloom: 3, fern: 0, size: L(0.6, 2, t) })), F],
  [/几片蕨叶/, sky((t) => cleft({ bloom: 0, fern: t * 6 })), F],
  [/缝里的叶子/, sky((t) => cleft({ bloom: 0, fern: 0, gap: 6, green: t * 8 })), F],

  [/木桩多粗/, soil((t) => logs({ size: L(0.62, 1.75, t), fill: 0 })), M],
  [/大小差多少/, soil((t) => logs({ vary: t * 1.7, fill: 0 })), M],
  [/缝多宽/, soil((t) => logs({ gap: t * 1.35, fill: 0 })), M],
  [/露出多高/, sky((t) => stubs(L(3, 27, t)) + feet(3, 61)), M],
  [/高低不平/, sky((t) => stubs(15, t * 1.7) + feet(3, 61)), M],
  [/年轮/, soil((t) => disc(32, 31, 26, { rings: t * 6 })), M],
  [/裂口多不多/, soil((t) => logs({ crack: t * 1.8, rings: 1, size: 1.25, fill: 0 })), M],
  [/颜色差多少/, soil((t) => logs({ hue: t, rings: 1, fill: 0 })), M],
  [/空当塞/, soil((t) => mute(logs({ fill: 0 }), 0.35) + logs({ fill: t * 9, lost: 9 })), M],
  [/缺几块/, soil((t) => logs({ lost: t * 1.1, fill: 0 })), M],
  [
    /冒草/,
    soil(
      (t) =>
        logs({ fill: 0 }) +
        many(t * 7, (i, _, g) => {
          const [x, y] = CHIPS[i];
          return [-160, -110, -60, -10, 60, 120]
            .map((a, k) =>
              leaf(x, y, 8.4 * g, 3.4 * g, a + i * 25, k % 2 ? C.grassL : C.grass, C.grassD, false),
            )
            .join("");
        }),
    ),
    M,
  ],

  [/石子多大/, soil((t) => field(all, L(1.7, 5.2, t), 0.25, 0.5, 0, 0, 66)), Z],
  [/隔多远/, soil((t) => mosaic({ long: L(0.7, 1.7, t) })), Z],
  [/两边的石头/, soil((t) => mute(mosaic({ rim: 0 }), 0.35) + rims(t * 1.9)), Z],
  [
    /露出多高/,
    sky(
      (t) =>
        many(6, (i) => {
          const h = L(2.5, 13, t),
            c = [PALE, DARK, PALE, WARM, PALE, DARK][i];
          return (
            O(7 + i * 10, 55, 4.8, mix(c, "#6b5f58", 0.4), h) +
            O(6.4 + i * 10, 55 - h * 0.12, 4.4, c, h * 0.88)
          );
        }) + P("M-2 55.500H66V68H-2Z", C.soil),
    ),
    Z,
  ],
  [/摆得多歪/, soil((t) => field(all, 3.6, t * 1.9, 0.4, 0, 0, 66)), Z],
  [/颜色差多少/, soil((t) => field(all, 3.6, 0.25, t * 1.5, 0, 0, 66)), Z],
  [/掉了几颗/, soil((t) => field(all, 3.6, 0.25, 0.4, t, 0, 66)), Z],
  [
    /冒草/,
    soil(
      (t) =>
        mosaic() +
        many(t * 6, (i, _, g) => {
          const [x, y] = (
            [
              [15, 14],
              [49, 40],
              [20, 50],
              [46, 9],
              [50, 58],
              [13, 34],
            ] as Pt[]
          )[i];
          return [-160, -110, -60, -10, 70, 130]
            .map((a, k) => leaf(x, y, 8 * g, 3.3 * g, a, k % 2 ? C.grassL : C.grass, C.grassD, false))
            .join("");
        }),
    ),
    Z,
  ],

  [/一块多大/, grass((t) => lawn({ size: L(11, 34, t) })), V],
  [/缝多宽/, grass((t) => lawn({ gap: L(1.2, 9, t), size: 20 })), V],
  [/露出多高/, sky((t) => low(L(3, 26, t), 7)), V],
  [/摆得多歪/, grass((t) => lawn({ mess: t * 1.5, size: 20, gap: 4 })), V],
  [/缺角/, grass((t) => lawn({ chip: t * 0.95, size: 21 })), V],
  [/缺几块/, grass((t) => lawn({ lost: t * 0.8 })), V],
  [/冒草/, grass((t) => lawn({ size: 22, gap: 4, blades: t })), V],
  [/开小花/, grass((t) => lawn({ size: 22, gap: 4, blades: 0.4, bloom: t })), V],
];
/** 几选一 */
export const rockPicks: Pick[] = [
  [
    /花样/,
    Object.fromEntries(["diamond", "ring", "wave"].map((way) => [way, soil(() => mosaic({ way }))])),
    Z,
  ],
  [
    /怎么排/,
    Object.fromEntries(["grid", "brick", "checker"].map((way) => [way, grass(() => lawn({ way }))])),
    V,
  ],
];
