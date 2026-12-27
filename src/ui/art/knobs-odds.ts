/** 小物、围栏、小景里零散的那些：原来借了别的东西的图，或者拖着看不出变化的 */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  bush,
  clamp,
  clip,
  f,
  many,
  mix,
  zoom,
  flower,
  kinds,
  R,
  spin,
  inside,
  tones,
} from "./kit";
import { pile } from "./bits";
import { cityWall, cone, masonry, turret } from "./knobs-build";
import { cabbage, fountain, pergola, bath, sundial, table, slabShape } from "./knobs-yard";
import { arbor, cloth, column, gift } from "./knobs-props";
import { brickwork } from "./knobs-wall";
import * as p from "./parts";
import {
  H,
  air,
  grass,
  mute,
  paper,
  pg,
  pumpkin,
  show,
  sky,
  whole,
  type Pt,
  type Rule,
  measured,
  on,
  soil,
} from "./stage";
import { SPRING, GREEN, sprig } from "./trees";

const { K } = p;
const only = (id: string) => new RegExp(`^${id}$`);

/** 从侧面看的一垄地 */
const bank = () =>
  P("M-2 68V46Q32 42 66 46V68Z", "#8b5b40") +
  P("M-2 51V46Q32 42 66 46V51Q32 47 -2 51Z", "#b67d58") +
  many(6, (i) => O(6 + i * 10.5, 56 + (i % 2) * 4, 3, "#734832", 1.6));

/** 躺椅正对着看：n 条木板横着钉在两根长木头上 */
const deckchair = (n: number) => {
  const m = Math.max(1, Math.round(n)),
    h = 46 / m;
  return (
    S("M12 8V60M52 8V60", K.woodD, 5) +
    many(
      m,
      (i) =>
        B(6, 10 + i * h + h * 0.12, 52, h * 0.72, Math.min(2.4, h * 0.3), i % 2 ? K.wood : "#c98f5f") +
        B(8, 10 + i * h + h * 0.2, 40, h * 0.16, 0.8, K.woodL),
    )
  );
};

/* ---------- 青苔 ---------- */
/** 几片青苔，at 是一片片长在哪、多大 */
const mossy = (n: number, at: [number, number, number][]) =>
  many(n, (i, _, g) => {
    const [x, y, r] = at[i % at.length];
    return (
      O(x, y + r * 0.12, r * g, "#5f9a55", r * 0.6 * g) +
      O(x - r * 0.06, y - r * 0.04, r * 0.92 * g, "#86bb5b", r * 0.52 * g) +
      O(x - r * 0.3, y - r * 0.2, r * 0.42 * g, "#c0dc74", r * 0.2 * g)
    );
  });
/** 长在哪样东西上，就画哪样 */
const MOSS: [RegExp, RegExp, () => string, [number, number, number][]][] = [
  [
    /^苔藓$/,
    only("fountain"),
    () => whole(fountain()),
    [
      [14, 47, 6],
      [49, 49, 6.4],
      [31, 53, 6],
      [32, 33, 5],
      [8, 54, 4.4],
      [55, 55, 4.4],
      [40, 41, 3.6],
      [23, 40, 3.6],
    ],
  ],
  [
    /^苔藓$/,
    only("birdbath"),
    () => whole(bath()),
    [
      [13, 27, 6],
      [50, 27, 6],
      [28, 40, 4.6],
      [35, 56, 6],
      [24, 55, 5],
      [36, 33, 5],
      [36, 46, 4],
      [31, 30, 4.4],
    ],
  ],
  [
    /^苔藓$/,
    only("sundial"),
    () => whole(sundial({ pin: 0.5 })),
    [
      [14, 32, 6],
      [50, 32, 6],
      [28, 45, 4.6],
      [36, 57, 6],
      [24, 56, 5],
      [33, 37, 5],
      [35, 49, 4],
      [42, 34, 4],
    ],
  ],
  [
    /^苔藓$/,
    only("stone-table"),
    () => whole(table({ stools: 2 })),
    [
      [17, 33, 6],
      [47, 33, 6],
      [30, 45, 4.8],
      [36, 55, 5.4],
      [9, 50, 4.4],
      [55, 50, 4.4],
      [32, 34, 5],
      [27, 55, 4],
    ],
  ],
  [
    /^苔藓$/,
    only("stele"),
    () =>
      P(slabShape(0.62, 19, 7), K.stone) +
      P("M43 9Q51 12 51 22L52 58H44Z", K.stoneD, 0.8) +
      S("M17 24V44", K.rim, 1.6, 0.7),
    [
      [17, 53, 6.4],
      [45, 50, 7],
      [31, 55, 7],
      [21, 13, 6],
      [40, 10, 5.6],
      [15, 38, 4.4],
      [49, 32, 4.6],
      [31, 34, 4],
    ],
  ],
  [
    /^苔藓$/,
    only("log"),
    () => p.logOf(48, 11),
    [
      [17, 36, 6],
      [31, 35, 7],
      [43, 37, 5.4],
      [24, 42, 5],
      [37, 43, 5],
      [12, 44, 4.4],
      [48, 45, 4],
      [29, 49, 4.4],
    ],
  ],
  [
    /^苔和小草$/,
    only("stone-wall"),
    () => p.wallOf(4, 4, 1.8, 54, 36),
    [
      [14, 21, 6.4],
      [35, 21, 7],
      [50, 30, 5.6],
      [24, 30, 5.6],
      [10, 40, 5],
      [40, 40, 5.6],
      [27, 49, 5],
      [52, 48, 5],
    ],
  ],
];

/* ---------- 墙有多厚 ---------- */
/** 斜着看的一段墙。stone 石墙还是砖墙，tooth 上头有没有垛口 */
const slabWall = (d: number, stone: boolean, tooth = false) => {
  const v: Pt = [d, -d * 0.5],
    w = 34,
    x = 32 - (w + d) / 2,
    y = 28 + d * 0.14,
    face = `M${f(x)} ${f(y)}H${f(x + w)}V58H${f(x)}Z`,
    side = `M${f(x + w)} ${f(y)}L${f(x + w + v[0])} ${f(y + v[1])}V${f(58 + v[1])}L${f(x + w)} 58Z`,
    fill = (path: string, ax: number, wide: number, base: string) =>
      stone
        ? masonry(path, ax, y + v[1] - 2, wide, 62 - y - v[1], 8.6, 6, base)
        : P(path, "#8a5847") +
          clip(path, G(brickwork(9.4, 1.1, 32, 40), "")) +
          (ax > x + 2 ? P(path, "#5b2f2a", 0.3) : "");
  return (
    pg(
      [
        [x, y],
        [x + v[0], y + v[1]],
        [x + w + v[0], y + v[1]],
        [x + w, y],
      ],
      stone ? K.stoneL : K.brickL,
      1.4,
    ) +
    G(fill(side, x + w - 1, d + 6, K.stoneD), "") +
    P(side, "#4c4a52", stone ? 0.18 : 0.12) +
    fill(face, x, w, K.stone) +
    (tooth
      ? many(
          3,
          (i) =>
            B(x + 1 + i * 12.6, y - 7, 7.4, 9, 1.2, K.stone) +
            B(x + 1.4 + i * 12.6, y - 7, 6.6, 2.2, 0.8, K.stoneL),
        )
      : "")
  );
};

/**
 * 正面一段墙，和 `p.wallOf()` 一个样子，只是块头固定、从底下正中往上往两边排：
 * 砌到 h 高，一块 bw × bh。没砌满的那一层矮一截，两头的块收窄，变高变大都不会跳
 */
const coursed = (h: number, bw: number, bh: number, stone = true, a = 5, b = 59, foot = 56) => {
  const gap = Math.min(0.8, bh * 0.09);
  return (
    B(a + 1, foot - h + 2, b - a - 2, h - 2, 3, stone ? K.stoneX : "#8a5847") +
    many(Math.ceil(h / bh), (j) => {
      const low = foot - j * bh,
        tall = Math.min(bh, h - j * bh),
        side = Math.ceil((b - a) / 2 / bw) + 1;
      return many(side * 2 + 1, (q) => {
        const i = q - side,
          x0 = Math.max(a, (a + b) / 2 + (i - (j % 2 ? 0.5 : 0)) * bw),
          x1 = Math.min(b, (a + b) / 2 + (i + 1 - (j % 2 ? 0.5 : 0)) * bw),
          k = 0.25 + R((i + 40) * 5 + j * 11) * 0.7,
          w = x1 - x0 - gap * 2,
          t = tall - gap * 2;
        return w < 0.8 || t < 0.8
          ? ""
          : B(
              x0 + gap,
              low - tall + gap,
              w,
              t,
              Math.min(stone ? 1.9 : 1.4, w / 2, t / 2),
              stone ? mix(K.stoneD, K.stoneL, k) : mix(K.brickD, K.brickL, k),
            ) +
              (w > 5 && t > 3
                ? B(x0 + gap + 1.6, low - tall + gap + 0.9, w - 4, Math.min(1.6, t * 0.2), 0.8, K.rim, 0.7)
                : "");
      });
    })
  );
};
/** 几块砖凑近看，角上一处处磕掉。c 是缝的颜色 */
const chipped = (t: number, c: string) =>
  inside(
    B(-4, -4, 72, 72, 0, c) +
      many(4, (j) =>
        many(4, (i) => {
          const x = (i - (j % 2 ? 1 : 0.4)) * 25 + 1,
            y = j * 16.4 - 0.6,
            q = i * 5 + j * 3,
            k = clamp(t * 1.8 - R(q + 2) * 0.9);
          return (
            p.brick(x, y, 23, 14, mix(K.brick, q % 3 ? K.brickL : K.brickD, 0.35)) +
            (k > 0.02
              ? (q % 2
                  ? pg(
                      [
                        [x + 23.6, y - 0.6],
                        [x + 23.6 - 8.5 * k, y - 0.6],
                        [x + 23.6 - 6 * k, y + 3 * k],
                        [x + 23.6 - 2 * k, y + 4.4 * k],
                        [x + 23.6, y + 7.4 * k],
                      ],
                      c,
                      0.8,
                    )
                  : pg(
                      [
                        [x - 0.6, y + 14.6],
                        [x - 0.6, y + 14.6 - 7.4 * k],
                        [x - 0.6 + 3 * k, y + 14.6 - 5 * k],
                        [x - 0.6 + 6 * k, y + 14.6 - 3 * k],
                        [x - 0.6 + 8.6 * k, y + 14.6],
                      ],
                      c,
                      0.8,
                    )) +
                (q % 3
                  ? ""
                  : pg(
                      [
                        [x + 9, y - 0.6],
                        [x + 9 + 7 * k, y - 0.6],
                        [x + 9 + 4 * k, y + 4 * k],
                      ],
                      c,
                      0.8,
                    ))
              : "")
          );
        }),
      ),
  );
const BRICKED = () => p.wallOf(4, 5, 1.4, 50, 34, 0, false);

/* ---------- 树桩、木桶、蜂箱、野餐布 ---------- */
/** 树桩的根。n 几股，out 撑多开 */
const rooted = (n: number, out: number) =>
  many(n, (i, _, g) => {
    const m = Math.ceil(n),
      u = m > 1 ? (i / (m - 1)) * 2 - 1 : 0,
      a = 32 + u * 13,
      b = 32 + u * (15 + out * 15 * g),
      w = 5 * g,
      y = 58 - Math.abs(u) * 3 + 1.6;
    return P(
      `M${f(a - w)} 38Q${f(a - w * 0.8)} 48 ${f(b - w * 0.8)} ${f(y)}Q${f(b)} ${f(y + 3)} ${f(b + w * 0.8)} ${f(y)}Q${f(a + w * 0.9)} 48 ${f(a + w)} 38Z`,
      u > 0.2 ? K.woodD : i % 2 ? "#a87449" : K.wood,
    );
  }) +
  P("M17 24V46Q32 52 47 46V24Z", K.wood) +
  P("M37 26V49Q43 48 47 46V24Z", K.woodD, 0.6) +
  O(32, 24, 15, "#efd0a2", 6.4) +
  [11, 7, 3]
    .map(
      (r) =>
        `<ellipse cx="32" cy="24" rx="${r}" ry="${f(r * 0.42)}" fill="none" stroke="${K.wood}" stroke-width="1.5"/>`,
    )
    .join("");
/** 木桶正面，满幅。belly 肚子多鼓，n 几条木条，hoop 箍多宽，hoops 几道箍 */
const cask = (belly: number, n: number, hoop = 4.4, hoops = 2) => {
  const b = belly * 13,
    half = (y: number) => 17 + b * Math.sin(((y - 8) / 50) * Math.PI),
    d = `M15 10Q${f(15 - b * 2)} 34 15 58H49Q${f(49 + b * 2)} 34 49 10Z`,
    band = (y: number) => `M${f(32 - half(y) - 0.6)} ${f(y)}Q32 ${f(y + 5)} ${f(32 + half(y) + 0.6)} ${f(y)}`;
  return (
    P(d, K.woodD) +
    clip(
      d,
      many(n, (i) => {
        const a = -1 + (i * 2) / n + 0.03,
          z = -1 + ((i + 1) * 2) / n - 0.03,
          e = (u: number, y: number) => f(32 + Math.sin((u * Math.PI) / 2) * half(y));
        return P(
          `M${e(a, 10)} 9Q${f(32 + Math.sin((a * Math.PI) / 2) * (17 + b * 2))} 34 ${e(a, 58)} 60H${e(z, 58)}Q${f(32 + Math.sin((z * Math.PI) / 2) * (17 + b * 2))} 34 ${e(z, 10)} 9Z`,
          mix(i % 2 ? "#c08a5c" : K.wood, K.woodD, clamp((a + z) / 2) * 0.6),
        );
      }),
    ) +
    many(hoops, (i, _, g) => {
      const m = Math.ceil(hoops),
        y = m > 1 ? L(21, 46, i / (m - 1)) : 33,
        h = Math.min(hoop, 40 / m) * g;
      return (
        S(band(y), K.iron, h) +
        S(
          `M${f(32 - half(y))} ${f(y - h * 0.2)}Q${f(32 - half(y) * 0.5)} ${f(y + 2.4 - h * 0.2)} 32 ${f(y + 2.6 - h * 0.2)}`,
          "#8d95a1",
          h * 0.28,
        )
      );
    }) +
    O(32, 10, 17, "#e2b787", 5) +
    O(32, 10, 14, "#d2a273", 3.8)
  );
};
/** 野餐布，俯看。k 皱成什么样：0 平平整整，1 边都卷起来 */
const rumpled = (k: number) => {
  const n = 10,
    at = (u: number, v: number): Pt => {
      const w = k * 3.6;
      return [
        8 + u * 48 + Math.sin(v * 9 + 1) * w * (0.4 + Math.abs(u - 0.5)) * 1.3,
        10 + v * 44 + Math.sin(u * 10.5) * w * (0.4 + Math.abs(v - 0.5)) * 1.5,
      ];
    },
    side = [
      ...Array.from({ length: n }, (_, i) => at(i / n, 0)),
      ...Array.from({ length: n }, (_, i) => at(1, i / n)),
      ...Array.from({ length: n }, (_, i) => at(1 - i / n, 1)),
      ...Array.from({ length: n }, (_, i) => at(0, 1 - i / n)),
    ],
    d = `M${side.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`,
    band = (u: number, across: boolean) =>
      S(
        `M${Array.from({ length: 13 }, (_, i) => (across ? at(i / 12, u) : at(u, i / 12)).map(f).join(" ")).join("L")}`,
        "#e4705c",
        5,
        0.62,
      );
  return (
    G(P(d, C.shade, 0.3), "translate(1.500 3)") +
    P(d, "#fff6e6") +
    clip(d, [0.12, 0.37, 0.63, 0.88].map((u) => band(u, true) + band(u, false)).join("")) +
    (k > 0.02
      ? ["M12 22Q22 15 30 23T50 20", "M16 40Q26 33 35 41T54 38", "M24 12Q19 24 26 32T24 52"]
          .map(
            (q, i) =>
              S(q, i % 2 ? "#ffffff" : "#c9a08c", 3.4, k * 0.6) +
              G(S(q, i % 2 ? "#c9a08c" : "#ffffff", 2.4, k * 0.6), "translate(1.200 3)"),
          )
          .join("")
      : "")
  );
};
/** 鸟屋凑近看：eave 屋檐伸多远，peak 屋顶多尖，hole 门洞多大 */
const nestbox = (o: { eave?: number; peak?: number; hole?: number }) => {
  const { eave = 4, peak = 0.92, hole = 6.6 } = o,
    y = 40,
    /* 墙的两肩和屋尖 */
    s = y - 13,
    top = s - 15 * peak,
    x = 15 + eave,
    low = s + eave * peak,
    roof = (d: number, a = 0) =>
      `M${f(32 - x + a)} ${f(low + d)}L32 ${f(top + d)}L${f(32 + x - a)} ${f(low + d)}`;
  return (
    B(28, 48, 8, 16, 1, K.wood) +
    B(12, 46, 40, 5, 1.6, K.woodL) +
    P(`M17 47V${f(s)}L32 ${f(top)}L47 ${f(s)}V47Z`, K.wall) +
    P(`M36 47V${f(top + 4 * peak)}L47 ${f(s)}V47Z`, K.wallD, 0.8) +
    O(32, 34, hole, H.dark) +
    S("M32 43V46.500", K.wood, 3) +
    S(roof(1), H.tealD, 7) +
    S(roof(0), H.teal, 4.8) +
    S(`M${f(32 - x)} ${f(low - 1)}L32 ${f(top - 1)}`, H.tealL, 1.8)
  );
};
/** 帐篷，布多松：绷紧的是直的，松的往里塌、下摆堆在地上 */
const slackTent = (k: number) => {
  const q = k * 10;
  const edge = (u: number) => {
    const x = u * 27;
    return `Q${f(32 + x * L(0.5, 0.2, k))} ${f(L(34.5, 40, k))} ${f(32 + x)} 57`;
  };
  return (
    S("M29 8L35 14M35 8L29 14", K.woodD, 3) +
    S("M32 12L6 57M32 12L58 57", K.woodD, 2.2) +
    many(6, (i) => {
      const a = -1 + i / 3,
        b = -1 + (i + 1) / 3,
        rev = `L${f(32 + b * 27)} 57Q${f(32 + b * 27 * L(0.5, 0.2, k))} ${f(L(34.5, 40, k))} 32 12Z`;
      return P(`M32 12${edge(a)}${rev}`, i % 2 ? "#fff6df" : "#ee9a6a");
    }) +
    (k > 0.03
      ? [-22, -12, 12, 22]
          .map((x) =>
            S(
              `M${f(32 + x * 0.36)} ${f(40 - q * 0.2)}Q${f(32 + x * 0.62)} 48 ${f(32 + x * 0.8)} 56`,
              "#c9774c",
              1.6,
              k * 0.7,
            ),
          )
          .join("") +
        [-24, -8, 9, 24]
          .map((x, i) => O(32 + x, 57, 5.4 * k + 1, i % 2 ? "#fff6df" : "#ee9a6a", 2.6 * k + 0.4))
          .join("")
      : "") +
    P(`M32 26Q${f(L(28, 30, k))} 44 22 57H42Q${f(L(36, 34, k))} 44 32 26Z`, "#6d4f43")
  );
};
/** 帐篷的门帘掀开多少 */
const flap = (k: number) =>
  S("M29 8L35 14M35 8L29 14", K.woodD, 3) +
  P("M32 12L4 57H60Z", "#fff6df") +
  [-0.86, 0.62].map((u) => P(`M32 12L${f(32 + u * 28)} 57H${f(32 + (u + 0.26) * 28)}Z`, "#ee9a6a")).join("") +
  P("M32 20L17 57H47Z", "#5b4033") +
  P(`M32 20L17 57H${f(L(32, 17.5, k))}Q${f(L(32, 14, k))} ${f(L(40, 36, k))} 32 20Z`, "#f7e6c2") +
  P(`M32 20L47 57H${f(L(32, 46.5, k))}Q${f(L(32, 50, k))} ${f(L(40, 36, k))} 32 20Z`, "#e6cfa2") +
  S(`M32 21Q${f(L(32, 15, k))} ${f(L(40, 37, k))} ${f(L(32, 17.5, k))} 56`, "#c9a86c", 1.8) +
  S(`M32 21Q${f(L(32, 49, k))} ${f(L(40, 37, k))} ${f(L(32, 46.5, k))} 56`, "#c9a86c", 1.8);
/** 从侧面看两垄地，垄多高 */
const ridges = (h: number) =>
  P(
    `M-2 58V52Q4 ${f(52 - h * 0.1)} 8 ${f(52 - h * 0.5)}T17 ${f(52 - h)}T27 ${f(52 - h * 0.5)}T33 52T39 ${f(52 - h * 0.5)}T48 ${f(52 - h)}T58 ${f(52 - h * 0.5)}T66 52V70H-2Z`,
    "#8b5b40",
  ) +
  P(
    `M8 ${f(52 - h * 0.5)}Q12 ${f(53 - h)} 17 ${f(52 - h)}T27 ${f(52 - h * 0.5)}Q17 ${f(57 - h * 0.86)} 8 ${f(52 - h * 0.5)}ZM39 ${f(52 - h * 0.5)}Q43 ${f(53 - h)} 48 ${f(52 - h)}T58 ${f(52 - h * 0.5)}Q48 ${f(57 - h * 0.86)} 39 ${f(52 - h * 0.5)}Z`,
    "#b67d58",
  ) +
  [17, 48].map((x) => sprig(x, 53 - h, 12, -90)).join("");

export const odds: Rule[] = [
  [/^缺角的$/, soil((t) => chipped(t, "#e6c598")), only("brick-path")],
  ...MOSS.map(([name, id, art, at]): Rule => [name, sky((t) => mute(art(), 0.22) + mossy(t * 8, at)), id]),
  /* 墙 */
  [/^墙多厚$/, sky((t) => slabWall(L(3, 24, t), true)), only("stone-wall")],
  [/^墙多厚$/, sky((t) => slabWall(L(3, 24, t), false)), only("brick-wall")],
  [/^墙多厚$/, sky((t) => slabWall(L(3, 24, t), true, true)), only("city-wall")],
  [
    /^屋顶多陡$/,
    sky(
      (t) =>
        mute(cityWall({ h: 20 })[0][1] + turret(32, 30, 11.5, true, false), 0.68) +
        cone(32, 30, 17, L(6, 30, t)),
    ),
    only("city-wall"),
  ],
  [
    /^颜色深浅$/,
    paper((t) =>
      inside(
        B(0, 0, 64, 64, 0, "#f0dabd") +
          many(6, (j) =>
            many(5, (i) =>
              p.brick(
                (i - (j % 2 ? 1 : 0.5)) * 18 + 0.8,
                j * 11.4 - 1,
                16.2,
                9.2,
                mix(
                  K.brick,
                  ["#ecb89a", "#8f4f42", "#d9a37e", "#b26a58", "#e59a7e", "#a2604e", "#d8b08c"][
                    (i * 3 + j * 5) % 7
                  ],
                  t,
                ),
              ),
            ),
          ),
      ),
    ),
    only("brick-wall"),
  ],
  [
    /^磕碰$/,
    sky((t) => {
      /* 石柱：棱角上一处处磕掉 */
      const body = whole(column(26, { w: 22, orb: 6.6 })),
        shape = "M18 58V49H21V24H17.500V18H46.500V24H43V49H46V58Z",
        bite = (c: string, d: string, i: number, g: number) => {
          const [x, y, r, a] = [
            [21, 33, 6, 0],
            [43, 42, 6, 180],
            [17.5, 18, 5, 40],
            [46, 58, 5.4, 220],
            [43, 29, 5, 180],
            [18, 49, 4.6, 34],
            [46.5, 18, 4.6, 140],
          ][i];
          return G(P(d, c), `translate(${x} ${y}) rotate(${a}) scale(${f((r / 6) * g)})`);
        };
      return (
        body +
        clip(
          shape,
          many(t * 7, (i, _, g) => bite("#7f7975", "M-3-8L6.500-3.400L6 4L-3 8.400Z", i, g)),
        ) +
        many(t * 7, (i, _, g) =>
          bite(i === 3 ? tones.soil : tones.sky, "M-4-8.600L3.400-3.200L2.600 3.200L-4 9Z", i, g),
        )
      );
    }),
    only("pillar"),
  ],
  /* 墙多高：砌到哪儿算哪儿 */
  [
    /^墙多高$/,
    sky((t) => measured(coursed(L(11, 47, t), 13.6, 8, true, 6, 57), 56 - L(11, 47, t))),
    only("stone-wall"),
  ],
  [
    /^墙多高$/,
    sky((t) => measured(coursed(L(11, 47, t), 11, 6, false, 6, 57), 56 - L(11, 47, t))),
    only("brick-wall"),
  ],
  [
    /^石块多大$/,
    sky((t) => {
      const w = 8 * (24 / 8) ** t;
      return coursed(37, w, w * 0.62);
    }),
    only("stone-wall"),
  ],
  /* 砖墙上的藤和花 */
  [/^爬多少藤$/, sky((t) => mute(BRICKED(), 0.3) + p.vineOn(t)), only("brick-wall")],
  [
    /^开多少花$/,
    sky(
      (t) =>
        mute(BRICKED() + p.vineOn(1), 0.4) +
        many(t * 6, (i, _, g) =>
          flower(
            [14, 25, 20, 29, 18, 26][i],
            [44, 38, 29, 25, 52, 17][i],
            6 * g,
            i % 2 ? kinds.white : kinds.pink,
          ),
        ),
    ),
    only("brick-wall"),
  ],
  [/^磕碰$/, paper((t) => chipped(t, "#f0dabd")), only("brick-wall")],
  /* 葡萄架 */
  [
    /^叶子多密$/,
    sky(
      (t) =>
        mute(whole(pergola({ n: 5 }).slice(0, 3)), 0.4) +
        many(L(1, 16, t), (i, _, g) => {
          const [x, y] = [
            [30, 14],
            [14, 19],
            [46, 17],
            [22, 13],
            [40, 13],
            [10, 24],
            [52, 13],
            [33, 21],
            [20, 22],
            [44, 23],
            [26, 18],
            [38, 18],
            [8, 17],
            [56, 19],
            [16, 13],
            [49, 24],
          ][i];
          return (
            P(
              `M${x} ${f(y + 5.4 * g)}L${f(x - 6 * g)} ${f(y + 1 * g)}L${f(x - 4.4 * g)} ${f(y - 4 * g)}L${x} ${f(y - 2.4 * g)}L${f(x + 4.4 * g)} ${f(y - 4 * g)}L${f(x + 6 * g)} ${f(y + 1 * g)}Z`,
              i % 3 ? GREEN[1] : SPRING[1],
            ) + S(`M${x} ${f(y - 2 * g)}V${f(y + 4 * g)}`, GREEN[2], 1.2, g)
          );
        }),
    ),
    only("grape-arbor"),
  ],
  [
    /^几串葡萄$/,
    sky((t) => {
      const parts = pergola({ n: 5 });
      return (
        mute(whole(parts.slice(0, 3)), 0.4) +
        many(L(0.7, 9, t), (i, _k, g) =>
          p.bunchOf(
            [32, 18, 46, 25, 39, 12, 52, 32, 21][i],
            [25, 25, 25, 23, 23, 27, 26, 33, 34][i],
            0.62 * g,
          ),
        )
      );
    }),
    only("grape-arbor"),
  ],
  /* 花藤拱门 */
  [
    /^拱多高$/,
    sky((t) => {
      const h = L(5, 32, t);
      return (
        mute([14, 45].map((x) => B(x, 40, 5, 18, 1.4, K.wood)).join("")) +
        S(`M16.500 41C16.500 ${f(41 - h * 1.3)} 47.500 ${f(41 - h * 1.3)} 47.500 41`, K.wood, 6) +
        S(`M16 40C16 ${f(40 - h * 1.3)} 47 ${f(40 - h * 1.3)} 47 39`, K.woodL, 1.8)
      );
    }),
    only("flower-arch"),
  ],
  [
    /^两侧几道横档$/,
    sky((_, v) => {
      const parts = arbor({ back: 21, slats: 0, tall: 1.06 }),
        y = 56 - 32 * 1.06,
        x = (a: number) => a - 5.5;
      return (
        mute(whole(parts), 0.5) +
        many(v, (i, _k, g) => {
          const h = L(50, y + 6, Math.ceil(v) > 1 ? i / (Math.ceil(v) - 1) : 0.4);
          return [11, 43]
            .map(
              (a) =>
                S(`M${f(x(a))} ${f(h)}L${f(x(a) + 21 * g)} ${f(h - 10.5 * g)}`, K.woodD, 4) +
                S(`M${f(x(a))} ${f(h - 0.5)}L${f(x(a) + 21 * g)} ${f(h - 0.5 - 10.5 * g)}`, K.woodL, 2.2),
            )
            .join("");
        })
      );
    }),
    only("flower-arch"),
  ],
  /* 小物 */
  [
    /^手工味$/,
    sky((t) => {
      /* 一样的长椅，木头越来越歪扭 */
      const post = (x: number, y: number, h: number, a: number) =>
          spin(B(x, y, 5, h, 1.6, K.woodD), a * t, x + 2.5, y + h),
        plank = (y: number, h: number, a: number, dx: number, c: string) =>
          spin(
            B(6 + dx * t, y, 52 - Math.abs(dx) * t, h, 2, c) +
              B(7.5 + dx * t, y + 0.8, 38, h * 0.26, 0.8, K.woodL),
            a * t,
            32,
            y + h / 2,
          );
      return (
        post(13, 9, 36, 5) +
        post(46, 9, 36, -4) +
        plank(13, 7, -7, 3, "#c08a5c") +
        plank(24, 7, 6, -3, K.wood) +
        post(11, 42, 16, -9) +
        post(48, 42, 16, 8) +
        plank(37, 7, -5, 2, K.wood)
      );
    }),
    only("bench"),
  ],
  [/^格子多大$/, grass((t) => cloth(50, 40, 4 * (15 / 4) ** t)), only("picnic")],
  [
    /^放着篮子$/,
    grass(
      (t) =>
        mute(cloth(48, 34), 0.25) +
        on(
          t,
          P("M18 31H46L42 48H22Z", "#cf9a5e") +
            P("M34 31H46L42 48H34Z", "#b97f48", 0.6) +
            S("M20 36.500H44M21 42H43", "#a87443", 1.6) +
            O(27, 29.5, 4.6, "#e4604c") +
            O(36, 29.5, 4.6, "#f2935c") +
            S("M19 31Q32 6 45 31", "#a87443", 3) +
            B(17, 29.5, 30, 4, 1.8, "#e0b27a"),
        ),
    ),
    only("picnic"),
  ],
  [/^码几层$/, sky((t) => pile(L(1, 5, t), 5)), only("woodpile")],
  [
    /^长出几簇叶子$/,
    sky(
      (t) =>
        mute(p.logOf(48, 11), 0.22) +
        many(L(0.7, 6, t), (i, _, g) =>
          sprig(
            [30, 17, 43, 23, 37, 11][i],
            [36, 38, 38, 45, 46, 47][i],
            13 * g,
            [-90, -110, -72, -100, -80, -124][i],
          ),
        ),
    ),
    only("log"),
  ],
  [
    /^几个面$/,
    paper((_, v) => {
      /* 圆木是几个面的：看它的断面 */
      const n = Math.round(v),
        ring = (r: number, c: string) =>
          pg(
            Array.from({ length: n }, (_, i): Pt => [
              32 + Math.cos((i / n) * 6.283 - 1.2) * r,
              33 + Math.sin((i / n) * 6.283 - 1.2) * r,
            ]),
            c,
            1.4,
          );
      return (
        ring(27, K.woodD) +
        G(ring(27, K.wood), "translate(-1 -1.500) scale(.985)") +
        ring(22, "#efd0a2") +
        ring(17.5, "#dfb98a") +
        ring(16.2, "#efd0a2") +
        ring(11, "#5a4033")
      );
    }),
    only("log"),
  ],
  [/^几股根$/, sky((_, v) => rooted(v, 0.72)), only("stump")],
  [/^根撑多开$/, sky((t) => rooted(5, L(-0.1, 1.2, t))), /^(stump|tea-stump)$/],
  [/^肚子多鼓$/, sky((t) => cask(t, 7)), only("barrel")],
  [/^几条木条$/, sky((t) => cask(0.4, Math.round(L(3, 13, t)))), only("barrel")],
  [/^几道箍$/, sky((_, v) => cask(0.4, 7, 4.4, v)), only("barrel")],
  [/^箍多宽$/, sky((t) => cask(0.4, 7, L(1.8, 10, t))), only("barrel")],
  [/^屋檐多宽$/, sky((t) => nestbox({ eave: L(-1, 14, t) })), only("birdhouse")],
  [/^屋顶多尖$/, sky((t) => nestbox({ peak: L(0.3, 1.5, t) })), only("birdhouse")],
  [/^门洞多大$/, sky((t) => nestbox({ hole: L(2.4, 9.6, t) })), only("birdhouse")],
  [/^多胖$/, sky((t) => p.skepOf(6, 0.7, L(0.42, 1.14, t))), only("beehive")],
  [/^盘几圈$/, sky((t) => p.skepOf(L(3, 11, t), 0.7)), only("beehive")],
  [/^草绳多鼓$/, sky((t) => p.skepOf(5, t)), only("beehive")],
  [/^多皱$/, grass((t) => rumpled(t)), only("picnic")],
  [
    /^盆口的边多宽$/,
    sky((t) => {
      const w = L(17, 29, t),
        h = L(3, 13, t);
      return (
        mute(bush(32, 22, 13)) +
        P("M16 22H48L42 55Q41.500 58 39 58H25Q22.500 58 22 55Z", K.tile) +
        P("M37 22H48L42 55Q41.500 58 39 58H37Z", K.tileD, 0.6) +
        B(32 - w, 20, w * 2, h + 2, 2.4, K.tileD) +
        B(32 - w, 20, w * 2, h, 2.4, K.tileL)
      );
    }),
    /^(pot|pots)$/,
  ],
  [
    /^丝带多宽$/,
    sky((t) => show(gift(32, 57, 40, 36, 0, { band: L(0.4, 3.2, t), bow: 0.9 }), "band", "bow")),
    only("gift-pile"),
  ],
  [
    /^把手多长$/,
    sky(
      (t) =>
        mute(p.cartOf(), 0.4) +
        S(`M23 36.500L${f(L(18, 2, t))} ${f(L(35, 28, t))}`, K.woodD, 5) +
        S(`M23 35.800L${f(L(18, 2, t))} ${f(L(34.3, 27.3, t))}`, K.woodL, 2.4),
    ),
    only("cart"),
  ],
  /* 小景 */
  /* 这个数是“高是宽的几成”：小的一头扁 */
  [/^几条木板$/, sky((_, v) => deckchair(v)), only("parasol")],
  [/^多扁$/, sky((t) => zoom(pumpkin(32, 1), L(1.24, 1.04, t), 32, 56, L(0.56, 1.24, t))), only("pumpkins")],
  [/^垄多高$/, air((t) => ridges(L(3, 24, t))), only("veg-plot")],
  [
    /^隔多远种一棵$/,
    air((t) => {
      const gap = L(7.4, 27, t);
      return (
        many(9, (i) => {
          const x = 32 + (i - 4) * gap;
          return x < -4 || x > 68 ? "" : sprig(x, 45, 15, -90);
        }) + bank()
      );
    }),
    only("veg-plot"),
  ],
  [
    /^菜长多大$/,
    air(
      (t) =>
        [13, 32, 51]
          .map((x, i) => zoom(cabbage(x, 47, 14), L(0.36, 1.06, t) * (i === 1 ? 1.08 : 1), x, 45))
          .join("") + bank(),
    ),
    only("veg-plot"),
  ],
  [
    /^格子多大$/,
    sky((t) => {
      /* 稻草人的格子衣服，凑近看 */
      const k = 5 * (17 / 5) ** t,
        d = "M10 14H54L62 34L52 38L49 31V60H15V31L12 38L2 34Z";
      return (
        P(d, "#fbead2") +
        clip(
          d,
          many(
            20,
            (i) =>
              B(32 + (i - 10) * k - k * 0.25, 0, k * 0.5, 64, 0, H.red, 0.62) +
              B(0, 34 + (i - 10) * k - k * 0.25, 64, k * 0.5, 0, H.red, 0.62),
          ),
        ) +
        S("M26 14L32 22L38 14", "#c9a86c", 3) +
        S("M15 48H49", H.rope, 3.4)
      );
    }),
    only("scarecrow"),
  ],
  [/^布多松$/, sky((t) => slackTent(t)), only("tent")],
  [/^门帘掀开多少$/, sky((t) => flap(t)), only("tent")],
];
