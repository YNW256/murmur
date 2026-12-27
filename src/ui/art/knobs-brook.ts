/** 后来加的石头、路和水边的小东西：水晶、菊石、石笋、小铁轨、吊桥、温泉……每样一个会变的样子，点到名的那件留本色 */
import { B, C, G, L, O, P, R, S, f, flower, kinds, leaf, many, mix, spin, zoom } from "./kit";
import { K, board, rock } from "./parts";
import {
  H,
  air,
  coils,
  grass,
  lake,
  loop,
  lying,
  measured,
  mute,
  on,
  paper,
  pg,
  pool,
  show,
  showStone,
  sky,
  soil,
  stake,
  stick,
  whole,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";

const only = (...ids: string[]) => new RegExp(`^(${ids.join("|")})$`),
  bush = (x: number, y: number, k: number) =>
    [-150, -112, -80, -48, -18]
      .map((a, i) => leaf(x, y, 10 * k, 4 * k, a, i % 2 ? C.grass : C.grassL, C.grassD, false))
      .join("");

/* ---------- 水晶 ---------- */
const G1 = { c: "#a795d6", l: "#d8cdf2", d: "#7a6bb0" };
const prism = (x: number, y: number, h: number, w: number, turn: number) =>
  spin(
    pg(
      [
        [x - w, y],
        [x - w, y - h * 0.72],
        [x, y - h],
        [x + w * 0.1, y - h * 0.68],
        [x + w * 0.1, y],
      ],
      G1.c,
      1.2,
    ) +
      pg(
        [
          [x + w * 0.1, y],
          [x + w * 0.1, y - h * 0.68],
          [x, y - h],
          [x + w, y - h * 0.74],
          [x + w, y],
        ],
        G1.d,
        1.2,
      ) +
      pg(
        [
          [x - w * 0.9, y - h * 0.71],
          [x, y - h * 0.98],
          [x + w * 0.1, y - h * 0.67],
        ],
        G1.l,
        0.8,
      ),
    turn,
    x,
    y,
  );
const crystals = (o: { h?: number; n?: number; w?: number; open?: number } = {}) => {
  const { h = 1, n = 5, w = 1, open = 1 } = o,
    spots: [number, number, number, number][] = [
      [32, 40, 6.4, 0],
      [22, 27, 5, -24],
      [43, 29, 5, 22],
      [15, 18, 4, -42],
      [50, 19, 4, 40],
      [27, 20, 4, -10],
      [38, 18, 4, 11],
    ];
  return (
    rock(32, 60, 46, 15, false, 0.6) +
    many(n, (i, _, g) => {
      const [x, y, q, a] = spots[i];
      return prism(32 + (x - 32) * (0.5 + 0.4 * open), 54, y * h * g, q * w * g, a * open);
    })
  );
};

/* ---------- 菊石 ---------- */
const shell = (o: { x?: number; y?: number; r?: number; turns?: number; ribs?: number } = {}) => {
  const { x = 31, y = 31, r = 23, turns = 2.6, ribs = 10 } = o,
    grow = 2.1,
    end = turns * 6.283,
    at = (a: number, k = 0): Pt => {
      const q = (r / 1.34) * grow ** ((a - end) / 6.283) * (1 + k * 0.34);
      return [x + Math.cos(-a - 0.5) * q, y + Math.sin(-a - 0.5) * q];
    },
    n = 64,
    seg = (c: string, k: number, off = 0) =>
      Array.from({ length: n }, (_, i) => {
        const a = (end * i) / n,
          b = (end * (i + 1.15)) / n,
          [p, q] = [at(a, off), at(b, off)],
          w = (r / 1.34) * grow ** ((a - end) / 6.283) * 0.7 * k;
        return w < 0.5 ? "" : S(`M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`, c, w);
      }).join("");
  return (
    seg("#94806f", 1.12) +
    seg("#d2bda1", 0.94) +
    many(ribs * Math.min(1.6, turns), (i, _, g) => {
      const a = end - (i + 0.4) * (6.283 / Math.max(1, ribs)),
        [p, q] = [at(a, -0.75), at(a, 0.8)],
        w = (r / 1.34) * grow ** ((a - end) / 6.283);
      return a < 0.4 || w < 5
        ? ""
        : S(`M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`, "#f3e5cd", Math.max(1.1, w * 0.13) * g);
    })
  );
};

/* ---------- 一摞扁石头 ---------- */
const stackUp = (o: { k?: number; taper?: number; round?: number; hue?: number } = {}) => {
  const { k = 1, taper = 0.5, round = 0.7, hue = 0.3 } = o,
    tones = [K.stone, "#c9ae8f", "#9aa7ad", K.stoneL, "#c6a294"];
  let y = 57,
    w = 25;
  return many(5, (i) => {
    const h = 9.6 * k,
      q = w * k,
      x = 32 + (R(i + 4) - 0.5) * 5,
      c = mix(K.stone, tones[i], hue),
      s =
        B(x - q, y - h, q * 2, h, h * 0.5 * round + 0.6, c) +
        B(x - q * 0.86, y - h, q * 1.5, h * 0.42, h * 0.21 * round + 0.6, mix(c, "#fff6e4", 0.45));
    y -= h * 0.97;
    w *= 1 - 0.3 * taper;
    return s;
  });
};

/* ---------- 磨盘 ---------- */
const mill = (o: { r?: number; hole?: number; cuts?: number; thick?: number } = {}) => {
  const { r = 24, hole = 5, cuts = 9, thick = 5 } = o;
  return (
    O(32 + thick, 32, r, K.stoneD) +
    B(32, 32 - r, thick, r * 2, 0, K.stoneD) +
    O(32, 32, r, K.stone) +
    O(31, 31, r * 0.93, mix(K.stone, K.stoneL, 0.6)) +
    many(cuts, (i, _, g) => {
      const a = (i / Math.max(3, Math.ceil(cuts))) * 6.283,
        p = (q: number, b: number) => `${f(32 + Math.cos(a + b) * q)} ${f(32 + Math.sin(a + b) * q)}`;
      return S(`M${p(hole + 3, 0)}Q${p(r * 0.6, 0.12)} ${p(r * 0.88, 0.46)}`, K.stoneX, 2.2 * g);
    }) +
    O(32, 32, hole, K.stoneX) +
    O(32.8, 32.8, hole * 0.72, "#575358")
  );
};

/* ---------- 蘑菇石 ---------- */
const hoodoo = (
  x: number,
  y: number,
  o: { h?: number; cap?: number; neck?: number; k?: number } = {},
): Parts => {
  const { h = 36, cap = 17, neck = 5.5, k = 1 } = o,
    top = y - h * k,
    c = cap * k,
    n = neck * k;
  return [
    [
      "neck",
      pg(
        [
          [x - n * 1.7, y],
          [x - n, y - h * k * 0.5],
          [x - n * 0.9, top + 8 * k],
          [x + n * 0.9, top + 8 * k],
          [x + n, y - h * k * 0.5],
          [x + n * 1.7, y],
        ],
        K.stone,
        1.6,
      ) +
        pg(
          [
            [x + n * 0.2, y],
            [x + n * 0.2, top + 8 * k],
            [x + n * 0.9, top + 8 * k],
            [x + n, y - h * k * 0.5],
            [x + n * 1.7, y],
          ],
          K.stoneD,
          1.2,
        ),
    ],
    [
      "cap",
      pg(
        [
          [x - c, top + 5 * k],
          [x - c * 0.7, top - 3 * k],
          [x - c * 0.1, top - 6 * k],
          [x + c * 0.7, top - 3.4 * k],
          [x + c, top + 4 * k],
          [x + c * 0.5, top + 11 * k],
          [x - c * 0.55, top + 11 * k],
        ],
        K.stoneD,
        2,
      ) +
        pg(
          [
            [x - c, top + 4.6 * k],
            [x - c * 0.7, top - 3 * k],
            [x - c * 0.1, top - 6 * k],
            [x + c * 0.7, top - 3.4 * k],
            [x + c * 0.92, top + 3 * k],
            [x + c * 0.1, top + 5 * k],
          ],
          K.stoneL,
          2,
        ),
    ],
  ];
};

/* ---------- 太湖石 ---------- */
const scholar = (o: { h?: number; w?: number; eye?: number; n?: number; lean?: number } = {}) => {
  const { h = 1, w = 1, eye = 1, n = 3, lean = 0.3 } = o,
    at = (x: number, y: number): Pt => [
      32 + (x - 32) * w + (56 - y) * h * 0.22 * (lean - 0.3),
      57 - (57 - y) * h,
    ],
    body = (
      [
        [24, 57],
        [21, 44],
        [25, 37],
        [18, 30],
        [17, 17],
        [25, 8],
        [36, 6],
        [46, 12],
        [49, 24],
        [43, 33],
        [40, 40],
        [44, 48],
        [41, 57],
      ] as Pt[]
    ).map(([x, y]) => at(x, y)),
    dark = (
      [
        [36, 6],
        [46, 12],
        [49, 24],
        [43, 33],
        [40, 40],
        [44, 48],
        [41, 57],
        [33, 57],
        [34, 38],
        [38, 24],
      ] as Pt[]
    ).map(([x, y]) => at(x, y)),
    holes: [number, number, number, number][] = [
      [30, 20, 5.4, 6.6],
      [40, 17, 3.6, 4.6],
      [32, 46, 4, 5],
      [36, 31, 3, 3.4],
    ];
  return (
    pg(body, K.stoneL, 3) +
    pg(dark, K.stone, 2) +
    many(n, (i, _, g) => {
      const [x, y, a, b] = holes[i],
        [px, py] = at(x, y);
      return (
        O(px, py, a * eye * g + 1.2, K.stoneD, b * eye * g + 1.2) +
        O(px + 0.4, py + 0.5, a * eye * g, "#d3e9e5", b * eye * g)
      );
    })
  );
};

/* ---------- 石笋 ---------- */
const spike = (x: number, y: number, h: number, w: number, knob: number, blunt: number) => {
  const n = 5,
    left: string[] = [],
    right: string[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const t = i / (n * 2),
      q = w * (1 - t ** (1.1 + blunt * 1.4)) * (1 + (i % 2 ? 0.2 : -0.12) * knob);
    left.push(`L${f(x - q)} ${f(y - h * t)}`);
    right.unshift(`L${f(x + q)} ${f(y - h * t)}`);
  }
  return (
    P(`M${x - w} ${y}${left.join("")}${right.join("")}Z`, K.stoneL) +
    P(`M${f(x + w * 0.1)} ${y}L${f(x)} ${f(y - h)}${right.join("")}Z`, K.stoneD)
  );
};
const shoots = (
  o: { n?: number; h?: number; w?: number; knob?: number; blunt?: number; open?: number } = {},
) => {
  const { n = 4, h = 1, w = 1, knob = 0.8, blunt = 0.5, open = 1 } = o,
    spots: [number, number, number][] = [
      [32, 44, 7],
      [19, 25, 5.4],
      [45, 29, 5.6],
      [53, 15, 4.4],
      [11, 14, 4.2],
      [26, 17, 4.2],
      [39, 14, 4],
    ];
  return many(n, (i, _, g) => {
    const [x, y, q] = spots[i];
    return spike(32 + (x - 32) * open, 58 - (i ? 0 : 1), y * h * g, q * w * g, knob, blunt);
  });
};

/* ---------- 岩壁台子 ---------- */
const ledges = (o: { h?: number; w?: number; step?: number; green?: number } = {}) => {
  const { h = 12, w = 25, step = 6, green = 0 } = o;
  return (
    many(3, (i) => {
      const x0 = 32 - w + step * i * 1.35,
        x1 = 32 + w - step * i * 0.45,
        y = 58 - h * i;
      return (
        pg(
          [
            [x0, y],
            [x0 + 1.5, y - h],
            [x1 - 1.5, y - h],
            [x1, y],
          ],
          K.stoneD,
          1.6,
        ) +
        pg(
          [
            [x0 + 1, y - h + 3.4],
            [x0 + 1.5, y - h],
            [x1 - 1.5, y - h],
            [x1 - 2, y - h + 3.2],
          ],
          K.stoneL,
          1.4,
        ) +
        S(`M${f((x0 + x1) / 2 + (i - 1) * 6)} ${f(y - h + 5)}V${f(y - 1)}`, K.stoneX, 1.6)
      );
    }) +
    many(green, (i, _, g) => {
      const k = i % 3,
        x = 32 - w + step * k * 1.35 + 4 + ((i / 3) | 0) * 10;
      return bush(x, 58 - h * (k + 1), 0.85 * g);
    })
  );
};

/* ---------- 铁轨 ---------- */
const rail = (o: { gap?: number; thick?: number; stones?: number } = {}): Parts => {
  const { gap = 13, thick = 5.4, stones = 0 } = o;
  return [
    [
      "stones",
      many(stones, (i, _, g) =>
        O(4 + R(i + 3) * 56, 4 + R(i + 40) * 56, (1.7 + R(i) * 1.5) * g, i % 3 ? K.stone : K.stoneD),
      ),
    ],
    [
      "sleepers",
      Array.from({ length: 9 }, (_, i) => (i - 4) * gap + 32)
        .filter((y) => y > -6 && y < 70)
        .map((y) => board(8, y - thick / 2, 48, thick, K.wood))
        .join(""),
    ],
    [
      "rails",
      [21, 43]
        .map((x) => B(x - 2.4, -2, 4.8, 68, 1, K.iron) + B(x - 2.4, -2, 1.8, 68, 0.8, "#a7a5a5"))
        .join(""),
    ],
  ];
};

/* ---------- 桥 ---------- */
/** 从上往下看的一座桥，横在水上 */
const deckTop = (w: number) =>
  many(9, (i) => board(i * 7.4 - 1.4, 32 - w / 2, 6.2, w, i % 3 ? K.wood : K.woodL)) +
  [-1, 1].map((k) => B(-2, 32 + k * (w / 2 + 1) - 1.9, 68, 3.8, 1.4, K.woodD)).join("");
/** 平桥，侧着看：rail 是扶手多高 */
const plankSide = (rail: number): Parts => [
  [
    "deck",
    B(3, 43, 58, 5, 1.4, K.wood) +
      B(3, 43, 58, 1.8, 0.9, K.woodL) +
      [8, 56].map((x) => stake(x, 43 - rail - 3, 62, 5.6)).join(""),
  ],
  [
    "rail",
    B(8, 43 - rail, 48, 4, 1.6, K.woodL) +
      [20, 32, 44].map((x) => B(x - 1.4, 43 - rail + 3, 2.8, Math.max(0, rail - 3), 0.6, K.wood)).join(""),
  ],
];
const hang = (o: { sag?: number; high?: number; rail?: number; gap?: number } = {}): Parts => {
  const { sag = 8, high = 40, rail = 15, gap = 9 } = o,
    y = (x: number) => high + sag * (1 - ((x - 32) / 23) ** 2),
    line = (d: number, w: number, c: string) =>
      S(`M9 ${f(high + d)}Q32 ${f(high + d + sag * 2)} 55 ${f(high + d)}`, c, w);
  return [
    [
      "post",
      [7, 57]
        .map((x) => stake(x, high - rail - 7, 62, 6.4) + coils(x, high - rail - 1, 6.4, 2, 2.4))
        .join(""),
    ],
    [
      "drops",
      many(44 / gap, (i, _, g) => {
        const x = 32 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * gap;
        return x < 11 || x > 53 ? "" : S(`M${f(x)} ${f(y(x) - rail)}V${f(y(x))}`, H.ropeD, 2 * g);
      }),
    ],
    ["deck", line(0, 5, K.wood) + line(-1.4, 1.8, K.woodL)],
    ["rail", line(-rail, 3, H.rope)],
  ];
};
/** 独木桥 */
const trunk = (o: { bend?: number; flat?: number; twigs?: number } = {}) => {
  const { bend = 0, flat = 0, twigs = 0 } = o,
    d = `M3 37Q32 ${f(37 - bend)} 61 37`;
  return (
    many(twigs, (i, _, g) =>
      stick(
        [18, 44, 31, 53][i],
        [31, 31, 30, 32][i] - bend * 0.4,
        [12, 51, 34, 60][i],
        L([31, 31, 30, 32][i] - bend * 0.4, [14, 13, 9, 18][i], g),
        4.4,
      ),
    ) +
    S(d, K.woodD, 19) +
    S(d, K.wood, 16.5) +
    G(S(d, K.woodD, 1.6, 0.7) + S(d, K.woodD, 1.4, 0.5), "translate(0 3)") +
    G(S(d, H.cut, L(1.4, 8.6, flat)), `translate(0 ${f(-7.6 + flat * 2.4)})`) +
    O(3, 37, 4, H.cut, 9.4)
  );
};

/* ---------- 水钵、竹筒 ---------- */
const bowlOf = (o: { w?: number; h?: number; hole?: number; ladle?: number } = {}): Parts => {
  const { w = 21, h = 27, hole = 0.66, ladle = 0 } = o,
    y = 58 - h;
  return [
    [
      "body",
      pg(
        [
          [32 - w * 0.86, 58],
          [32 - w, y + h * 0.4],
          [32 - w * 0.94, y],
          [32 + w * 0.94, y],
          [32 + w, y + h * 0.4],
          [32 + w * 0.86, 58],
        ],
        K.stone,
        2,
      ) +
        pg(
          [
            [34, 58],
            [36, y + 2],
            [32 + w * 0.94, y],
            [32 + w, y + h * 0.4],
            [32 + w * 0.86, 58],
          ],
          K.stoneD,
          1.6,
        ) +
        O(32, y, w, K.stoneL, w * 0.36),
    ],
    [
      "water",
      O(32, y, w * hole + 1.4, K.stoneX, w * 0.36 * hole + 1) +
        O(32, y + 0.8, w * hole, K.water, w * 0.34 * hole) +
        S(`M${f(32 - w * hole * 0.5)} ${f(y + 0.4)}q3-2 6 0t6 0`, K.waterL, 1.8),
    ],
    [
      "ladle",
      ladle
        ? G(
            S(`M27 ${f(y - 2)}L58 ${f(y - 11)}`, "#a9b45f", 3.4) +
              B(18, y - 9, 11, 9.4, 2, "#a9b45f") +
              O(23.5, y - 9, 5.6, "#d3d68c", 1.9),
            "",
            Math.max(0, ladle),
          )
        : "",
    ],
  ];
};
const pipe = (w: number) =>
  mute(whole(bowlOf({ w: 17, h: 15 }))) +
  S("M43 24Q36 26 33 41", K.waterL, 3) +
  stick(14, 60, 17, 12, 4.4, "#8fa053", "#c9d07f") +
  spin(
    B(6, 20 - w / 2, 40, w, Math.min(3, w * 0.3), "#a9b45f") +
      B(6, 20 - w / 2, 40, w * 0.32, Math.min(2, w * 0.16), "#d3d68c") +
      [16, 30].map((x) => B(x, 19.4 - w / 2, 2.2, w + 1.2, 1, "#75854c")).join("") +
      O(46, 20, w * 0.26, "#e6e2ab", w / 2) +
      O(46.2, 20, w * 0.16, "#5d6a42", w * 0.33),
    10,
    26,
    20,
  );

/* ---------- 河狸坝 ---------- */
const STICKS: [number, number, number][] = [
  [22, 52, -8],
  [44, 51, 9],
  [33, 45, 3],
  [15, 46, 22],
  [49, 44, -20],
  [27, 40, -24],
  [40, 39, 16],
  [33, 35, -5],
  [20, 38, 34],
  [47, 37, 28],
];
const dam = (o: { h?: number; n?: number; big?: number; green?: number; stones?: number } = {}): Parts => {
  const { h = 1, n = 7, big = 0, green = 0, stones = 0 } = o,
    y = (v: number) => 56 - (56 - v) * h;
  return [
    ["mud", P(`M4 58Q12 ${f(y(34))} 32 ${f(y(33))}T60 58Z`, "#a08468")],
    [
      "sticks",
      many(n, (i, _, g) => {
        const [x, v, a] = STICKS[i],
          q = 15 * g,
          r = (a * Math.PI) / 180;
        return stick(
          x - Math.cos(r) * q,
          y(v) - Math.sin(r) * q,
          x + Math.cos(r) * q,
          y(v) + Math.sin(r) * q,
          4.2,
          i % 3 ? K.wood : "#a5815f",
        );
      }),
    ],
    [
      "big",
      many(big, (i, _, g) =>
        spin(lying([30, 36, 28][i], y([50, 41, 34][i]), 40 * g, 5.4 * g), [-5, 7, -9][i], 32, 44),
      ),
    ],
    ["green", many(green, (i, _, g) => bush([20, 45, 33, 54][i], y([38, 36, 31, 46][i]), 1.25 * g))],
    [
      "stones",
      many(stones, (i, _, g) =>
        rock(
          [13, 50, 31, 22, 41][i],
          60,
          [15, 16, 13, 10, 11][i] * g,
          [11, 12, 9, 7, 8][i] * g,
          i % 2 > 0,
          0.6,
          i,
        ),
      ),
    ],
  ];
};

/* ---------- 浮台、王莲、温泉 ---------- */
const floats = (o: { long?: number; wide?: number; gap?: number } = {}) => {
  const { long = 22, wide = 24, gap = 4 } = o,
    hop = long + gap;
  return Array.from({ length: 7 }, (_, i) => (i - 3) * hop + 32)
    .filter((x) => x > -long && x < 64 + long)
    .map((x, i) =>
      spin(
        B(x - long / 2 + 1, 32 - wide / 2 + 3, long, wide, 2, K.waterD) +
          B(x - long / 2, 32 - wide / 2, long, wide, 1.8, K.woodD) +
          many(Math.max(2, Math.round(long / 6.4)), (k, _, __) => {
            const m = Math.max(2, Math.round(long / 6.4)),
              q = long / m;
            return B(x - long / 2 + k * q + 0.7, 32 - wide / 2, q - 1.4, wide, 1, k % 2 ? K.wood : K.woodL);
          }),
        [2.4, -2, 1.6][i % 3],
        x,
        32,
      ),
    )
    .join("");
};
const plate = (x: number, y: number, r: number, lip: number) =>
  O(x, y + lip, r, "#c9776d", r * 0.6) +
  B(x - r, y, r * 2, lip, 0, "#c9776d") +
  O(x, y, r, "#bcdc8a", r * 0.6) +
  O(x, y + 0.8, r * 0.88, "#8cc06a", r * 0.51) +
  many(7, (i) => {
    const a = (i / 7) * 6.283;
    return S(
      `M${f(x)} ${f(y + 1)}L${f(x + Math.cos(a) * r * 0.76)} ${f(y + 1 + Math.sin(a) * r * 0.43)}`,
      "#bcdc8a",
      1.6,
      0.8,
    );
  });
const lilies = (n: number, lip: number, blooms: number) =>
  many(n, (i, _, g) =>
    plate(
      ...(
        [
          [27, 34, 19 * g],
          [50, 17, 11 * g],
          [51, 50, 12 * g],
          [12, 12, 9 * g],
          [9, 55, 8 * g],
          [31, 10, 6 * g],
          [33, 57, 6 * g],
        ] as [number, number, number][]
      )[i],
      lip * g,
    ),
  ) +
  many(blooms, (i, _, g) =>
    flower([50, 13, 33][i], [34, 33, 12][i], [9, 7.4, 6.6][i] * g, { ...kinds.pink, n: 8 }),
  );
const spring = (o: { long?: number; steam?: number; art?: string } = {}) => {
  const { long = 1, steam = 0, art = "" } = o,
    rx = 17 * long + 4;
  return (
    many(15, (i) => {
      const a = (i / 15) * 6.283;
      return O(
        32 + Math.cos(a) * (rx + 3),
        41 + Math.sin(a) * 15,
        5.6 + (i % 3),
        i % 2 ? K.stone : K.stoneD,
        4.8 + (i % 3) * 0.7,
      );
    }) +
    O(32, 41, rx, "#bfe0dc", 12.4) +
    O(32, 42, rx * 0.72, "#93cbcd", 8) +
    art +
    many(steam, (i, _, g) =>
      S(`M${[32, 21, 43][i]} ${[34, 38, 37][i]}q-5-6 0-11t0-11${i ? "" : "t0-9"}`, C.cloud, 5.4 * g, 0.92),
    )
  );
};
export const brook: Rule[] = [
  [/^多长$/, sky((t) => zoom(rock(32, 57, 26, 27), L(0.8, 2, t), 32, 57, 1)), only("boulder")],

  [/^多宽$/, lake((t) => deckTop(L(13, 44, t))), only("plank-bridge", "arch-bridge", "rope-bridge")],
  [/扶手多高/, air((t) => pool(52) + show(plankSide(L(6, 30, t)), "rail")), only("plank-bridge")],
  [/坠下去/, air((t) => pool(56) + whole(hang({ sag: L(0, 14, t), high: 34 }))), only("rope-bridge")],
  [
    /桥头多高/,
    air((t) => pool(55) + show(hang({ high: L(48, 28, t), sag: 5, rail: 12 }), "post", "deck")),
    only("rope-bridge"),
  ],
  [
    /扶手多高/,
    air((t) => pool(56) + show(hang({ rail: L(7, 28, t), high: 42, sag: 6 }), "rail", "drops")),
    only("rope-bridge"),
  ],
  [/吊绳/, air((t) => pool(56) + show(hang({ gap: L(4.4, 16, t), rail: 17 }), "drops")), only("rope-bridge")],
  [/^多弯$/, air((t) => pool(50) + trunk({ bend: t * 26 })), only("log-bridge")],
  [/削平/, air((t) => pool(50) + trunk({ flat: t })), only("log-bridge")],
  [/断枝/, air((t) => pool(50) + trunk({ twigs: t * 4 })), only("log-bridge")],

  [/枕木隔多远/, soil((t) => show(rail({ gap: L(8.4, 25, t) }), "sleepers")), only("rail-track")],
  [
    /枕木多厚/,
    sky(
      (t) =>
        many(
          3,
          (i) =>
            B(5 + i * 19, 56 - L(4, 24, t), 14, L(4, 24, t) + 3, 2, K.wood) +
            B(5 + i * 19, 56 - L(4, 24, t), 14, 3, 1.4, K.woodL),
        ) +
        G(
          B(1, 50.6, 62, 4.6, 1, K.iron) + B(1, 50.6, 62, 1.7, 0.8, "#a7a5a5"),
          `translate(0 ${f(1.2 - L(4, 24, t))})`,
        ),
    ),
    only("rail-track"),
  ],
  [/碎石/, soil((t) => show(rail({ stones: t * 44 }), "stones")), only("rail-track")],

  [/^多大$/, sky((t) => shell({ r: L(11, 26, t), y: 57 - L(11, 26, t) * 0.96, ribs: 9 })), only("ammonite")],
  [/几圈/, paper((t) => shell({ turns: L(1.1, 4.2, t), r: 27, ribs: 0, y: 32 })), only("ammonite")],
  [/几道棱/, paper((t) => shell({ ribs: t * 15, r: 27, turns: 2, y: 32 })), only("ammonite")],
  [
    /几个小的/,
    sky(
      (t) =>
        mute(shell({ r: 18, x: 25, y: 38 })) +
        many(t * 3, (i, _, g) =>
          shell({ x: [50, 9, 55][i], y: [49, 51, 33][i], r: [9, 7, 6][i] * g + 0.01, turns: 2, ribs: 0 }),
        ),
    ),
    only("ammonite"),
  ],

  [/^多大$/, sky((t) => stackUp({ k: L(0.5, 1.06, t) })), only("cairn")],
  [/越往上越小/, sky((t) => stackUp({ taper: t * 1.15 })), only("cairn")],
  [/多圆/, sky((t) => stackUp({ round: t, taper: 0.4 })), only("cairn")],
  [/颜色差多少/, sky((t) => stackUp({ hue: t, taper: 0.4 })), only("cairn")],

  [
    /^多高$/,
    sky((t) => measured(crystals({ h: L(0.42, 1.1, t) }), 54 - 40 * L(0.42, 1.1, t))),
    only("crystal"),
  ],
  [/^几根$/, sky((t) => crystals({ n: L(1, 7, t) })), only("crystal")],
  [/^多粗$/, sky((t) => crystals({ w: L(0.5, 1.5, t), n: 3 })), only("crystal")],
  [/散多开/, sky((t) => crystals({ open: L(0.1, 1.3, t) })), only("crystal")],

  [/^多大$/, paper((t) => mill({ r: L(11, 27, t), hole: L(2.6, 6, t), thick: 3 })), only("millstone")],
  [
    /^多厚$/,
    sky(
      (t) =>
        B(8, 56 - L(5, 32, t), 48, L(5, 32, t), 2.4, K.stone) +
        B(34, 56 - L(5, 32, t), 22, L(5, 32, t), 2.4, K.stoneD, 0.8) +
        O(32, 56 - L(5, 32, t), 24, K.stoneL, 6) +
        O(32, 56 - L(5, 32, t), 5.4, K.stoneX, 1.8),
    ),
    only("millstone"),
  ],
  [/洞多宽/, paper((t) => mill({ hole: L(2.4, 12, t), thick: 3 })), only("millstone")],
  [/几道槽/, paper((t) => mill({ cuts: t * 13, thick: 3 })), only("millstone")],

  [
    /^几个$/,
    sky((t) =>
      many(L(1, 3, t), (i, _, g) => whole(hoodoo([30, 51, 11][i], 57, { k: [1, 0.68, 0.54][i] * g + 0.01 }))),
    ),
    only("mushroom-rock"),
  ],
  [
    /^多高$/,
    sky((t) => measured(whole(hoodoo(30, 57, { h: L(19, 44, t) })), 51 - L(19, 44, t))),
    only("mushroom-rock"),
  ],
  [
    /几层/,
    sky((t) => {
      const n = L(1, 6, t);
      return (
        mute(whole(hoodoo(32, 57, { cap: 22 })), 0.3) +
        many(n - 1, (i, _, g) =>
          S(
            `M${f(13 + i * 1.4)} ${f(18 + i * 3.4)}Q32 ${f(21 + i * 3.4)} ${f(51 - i * 1.4)} ${f(17.6 + i * 3.4)}`,
            K.stoneX,
            1.9 * g,
          ),
        )
      );
    }),
    only("mushroom-rock"),
  ],
  [
    /几层/,
    sky((t) => {
      const n = L(1, 6, t),
        h = 40 / Math.max(3, n);
      return many(n, (i, _, g) => {
        const x0 = 5 + i * (30 / Math.max(3, n)),
          x1 = 59 - i * (12 / Math.max(3, n)),
          y = 58 - i * h;
        return G(
          B(x0, y - h, x1 - x0, h + 0.5, 1.6, K.stoneD) +
            B(x0, y - h, x1 - x0, Math.min(3.6, h * 0.42), 1.5, K.stoneL),
          "",
          g,
        );
      });
    }),
    only("rock-terrace"),
  ],
  [/顶多宽/, sky((t) => showStone(hoodoo(32, 57, { cap: L(9, 27, t) }), "cap")), only("mushroom-rock")],
  [
    /脖子多粗/,
    sky((t) => showStone(hoodoo(32, 57, { neck: L(2.6, 11, t), cap: 20 }), "neck")),
    only("mushroom-rock"),
  ],

  [
    /^多高$/,
    sky((t) => measured(scholar({ h: L(0.48, 1, t) }), 57 - 52 * L(0.48, 1, t))),
    only("scholar-rock"),
  ],
  [/几个洞/, sky((t) => scholar({ n: L(1, 4, t) })), only("scholar-rock")],
  [/洞多宽/, sky((t) => scholar({ eye: L(0.45, 1.45, t), n: 2 })), only("scholar-rock")],
  [/^多粗$/, sky((t) => scholar({ w: L(0.68, 1.4, t) })), only("scholar-rock")],
  [/歪多少/, sky((t) => scholar({ lean: L(0.3, 2, t) })), only("scholar-rock")],

  [/^几根$/, sky((t) => shoots({ n: L(1, 7, t) })), only("stone-shoots")],
  [
    /^多高$/,
    sky((t) => measured(shoots({ h: L(0.42, 1.1, t) }), 57 - 44 * L(0.42, 1.1, t))),
    only("stone-shoots"),
  ],
  [/^多粗$/, sky((t) => shoots({ w: L(0.5, 1.7, t), n: 3 })), only("stone-shoots")],
  [/一节一节/, sky((t) => shoots({ knob: t * 1.6, n: 3, w: 1.25 })), only("stone-shoots")],
  [/头多圆/, sky((t) => shoots({ blunt: t * 2.2, n: 3, w: 1.25, knob: 0.3 })), only("stone-shoots")],
  [/散多开/, sky((t) => shoots({ open: L(0.55, 1.12, t), n: 5 })), only("stone-shoots")],

  [
    /^多高$/,
    sky((t) => measured(ledges({ h: L(6, 16, t), w: 23 }), 58 - 3 * L(6, 16, t))),
    only("rock-terrace"),
  ],
  [/^多宽$/, sky((t) => ledges({ w: L(13, 30, t), step: L(3.4, 7, t) })), only("rock-terrace")],
  [/退多少/, sky((t) => ledges({ step: L(1, 11, t), w: 28 })), only("rock-terrace")],
  [
    /几丛草/,
    sky((t) => mute(ledges()) + ledges({ green: t * 6 }).slice(ledges().length)),
    only("rock-terrace"),
  ],

  [/钵多高/, sky((t) => whole(bowlOf({ h: L(10, 34, t), w: 20 }))), only("bamboo-spout")],
  [/竹筒多粗/, sky((t) => pipe(L(6, 20, t)), 58), only("bamboo-spout")],
  [/^多宽$/, sky((t) => whole(bowlOf({ w: L(11, 28, t) }))), only("stone-basin")],
  [
    /^多高$/,
    sky((t) => measured(whole(bowlOf({ h: L(12, 40, t), w: 19 })), 58 - L(12, 40, t))),
    only("stone-basin"),
  ],
  [/口多大/, sky((t) => showStone(bowlOf({ hole: L(0.34, 0.88, t), w: 26 }), "water")), only("stone-basin")],
  [
    /竹勺/,
    sky((t) => mute(whole(bowlOf({ h: 24 }))) + on(t, bowlOf({ h: 24, ladle: 1 })[2][1])),
    only("stone-basin"),
  ],

  [
    /堆多高/,
    air((t) => pool(52) + measured(whole(dam({ h: L(0.45, 1.6, t) })), 56 - 24 * L(0.45, 1.6, t))),
    only("beaver-dam"),
  ],
  [/树枝多不多/, air((t) => pool(52) + whole(dam({ n: L(2, 10, t) }))), only("beaver-dam")],
  [/几根大的/, air((t) => pool(52) + show(dam({ big: t * 3, n: 5 }), "big")), only("beaver-dam")],
  [/带叶子/, air((t) => pool(52) + show(dam({ green: t * 4 }), "green")), only("beaver-dam")],
  [/几块石头/, air((t) => pool(52) + show(dam({ stones: t * 5 }), "stones")), only("beaver-dam")],

  [/一块多长/, lake((t) => floats({ long: L(12, 38, t) })), only("float-walk")],
  [/^多宽$/, lake((t) => floats({ wide: L(13, 42, t) })), only("float-walk")],
  [/隔多远/, lake((t) => floats({ gap: L(1.6, 15, t), long: 18 })), only("float-walk")],
  [/几片叶子/, lake((t) => lilies(L(1, 7, t), 3.4, 0)), only("giant-lily")],
  [/边翻多高/, lake((t) => plate(32, L(37, 25, t), 25, L(1, 15, t))), only("giant-lily")],
  [/几朵花/, lake((t) => mute(lilies(4, 3.4, 0)) + lilies(0, 0, t * 3)), only("giant-lily")],

  [/^多长$/, grass((t) => spring({ long: L(0.7, 1.42, t) })), only("hot-spring")],
  [/热气/, grass((t) => spring({ long: 1.05, steam: t * 3 })), only("hot-spring")],
  [
    /水纹/,
    grass((t) =>
      spring({
        long: 1.15,
        art: many(L(0.5, 4, t), (i, _, g) =>
          S(`M${[20, 33, 27, 39][i]} ${[37, 41, 46, 35][i]}q3.500-3 7 0t7 0`, C.cloud, 2.6 * g),
        ),
      }),
    ),
    only("hot-spring"),
  ],
  [
    /白边/,
    grass((t) => spring({ long: 1.15, art: loop(32, 41, 22, C.cloud, L(0.8, 6, t), 11) })),
    only("hot-spring"),
  ],
];
