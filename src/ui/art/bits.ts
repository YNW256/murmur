/** 几处都用得着的零碎：石板路、砖、木板、栅栏、柴堆、葡萄、菜垄…… */
import { B, C, G, L, O, P, R, S, bush, clamp, f, leaf, many, mix, spin, tuft, zoom } from "./kit";
import * as p from "./parts";

const { K } = p;
const Y = 56;
export const agave = (n = 7, bow = 0, wide = 1, rim = 0, thick = 0) =>
  many(n, (_, k, g) => {
    const a = L(-165, -15, k),
      len = 27 * L(0.4, 1, g) * (0.84 + 0.2 * Math.sin(k * Math.PI));
    const d = (w: number) =>
      `M0 ${f(-w * 0.5)}C${f(len * 0.4)} ${f(-w * 1.2)} ${f(len * 0.7)} ${f(-w + bow * 3 * (k < 0.5 ? -1 : 1))} ${f(len)} ${f(bow * 9 * (k < 0.5 ? -1 : 1))}C${f(len * 0.7)} ${f(w + bow * 3 * (k < 0.5 ? -1 : 1))} ${f(len * 0.4)} ${f(w * 1.2)} 0 ${f(w * 0.5)}Z`;
    return G(
      (thick > 0.02
        ? G(P(d(4.6 * wide), C.grassX), `translate(0 ${f(thick * 3.4 * (k < 0.5 ? -1 : 1))})`)
        : "") +
        P(d(4.6 * wide), rim > 0.02 ? "#f3edb9" : "#7db58a") +
        P(d(4.6 * wide * (1 - rim * 0.45)), k < 0.5 ? "#7db58a" : "#66a27c"),
      `translate(32 55) rotate(${f(a)})`,
    );
  });
export const stakes = (n: number, uneven: number, rope: number, sag = 0.4, at = 0.5) =>
  many(n, (i, k) => {
    const h = 30 * (1 + (R(i + 2) - 0.5) * uneven);
    return (
      B(L(10, 49, k), Y - h, 6, h, 2.6, i % 2 ? K.wood : "#c08a5c") +
      O(L(13, 52, k), Y - h + 1.6, 2.7, "#efd0a2", 1.5)
    );
  }) +
  (rope > 0.02
    ? S(
        `M4 ${f(Y - 28 * at)}` +
          [0, 1, 2, 3]
            .map(
              (i) =>
                `Q${f(L(6, 45, i / 3) + 1)} ${f(Y - 28 * at + 14 * sag)} ${f(L(13, 52, i / 3))} ${f(Y - 28 * at)}`,
            )
            .join("") +
          `Q58 ${f(Y - 28 * at + 8 * sag)} 62 ${f(Y - 28 * at)}`,
        "#ead2a0",
        2.8,
        rope,
      )
    : "");
export const rails = (n: number, gap = 0.5, fat = 1) =>
  many(
    n,
    (_, k) =>
      B(2, L(26, 45, n > 1 ? k : 0.4) - 1.4 * fat, 60, 4.4 * fat, 2, K.woodL) +
      B(2, L(26, 45, n > 1 ? k : 0.4) + 1.2 * fat, 60, 1.6 * fat, 0.8, K.woodD, 0.5),
  ) + many(L(4, 2, gap), (_, k) => p.board(L(8, 50, k), 20, 7, 36, K.wood));
export const gate = (open: number, n = 5, strap = 1) =>
  B(6, 20, 7, 36, 2, K.woodD) +
  B(51, 20, 7, 36, 2, K.woodD) +
  G(
    many(n, (i) => p.board(0.5 + i * (36 / n), 26, 36 / n - 0.8, 28, i % 2 ? K.wood : "#c08a5c")) +
      B(0, 31, 22 * strap + 4, 3, 1.4, K.iron) +
      B(0, 46, 22 * strap + 4, 3, 1.4, K.iron),
    `translate(14 0) scale(${f(L(1, 0.34, open))} 1) skewY(${f(open * 16)})`,
  );
export const trellis = (n: number, round = 0.6, tall = 1) => {
  const y = Y - 24 * tall;
  return (
    many(n, (_, k) => S(`M12 ${f(L(52, y + 2, k))}H20M44 ${f(L(52, y + 2, k))}H52`, K.woodL, 2)) +
    [12, 20, 44, 52].map((x) => B(x - 1.5, y, 3, Y - y, 1.2, K.wood)).join("") +
    S(`M12 ${f(y)}C12 ${f(y - 22 * round)} 52 ${f(y - 22 * round)} 52 ${f(y)}`, K.wood, 3.2) +
    S(`M20 ${f(y)}C20 ${f(y - 12 * round)} 44 ${f(y - 12 * round)} 44 ${f(y)}`, K.woodL, 2.6)
  );
};
export const pillar = (cap = 1, foot = 1, orb = 1, thick = 1) =>
  B(32 - 13, Y - 7 * foot, 26, 7 * foot, 1.6, K.stoneL) +
  B(32 - 8 * thick, 24, 16 * thick, 32 - 7 * foot, 1.4, K.stone) +
  B(32 + 2 * thick, 24, 6 * thick, 32 - 7 * foot, 1.4, K.stoneD, 0.7) +
  [32, 40].map((y) => S(`M${f(32 - 8 * thick)} ${y}H${f(32 + 8 * thick)}`, K.rim, 1.2, 0.8)).join("") +
  B(32 - 11.5, 24 - 5 * cap, 23, 5 * cap + 1, 1.6, K.stoneL) +
  O(32, 24 - 5 * cap - 7 * orb, 7.6 * orb, K.stone) +
  O(30, 22 - 5 * cap - 7 * orb, 4.6 * orb, K.stoneL);
export const pile = (rows: number, base = 4, mess = 0) =>
  many(rows, (j, _, g) =>
    many(Math.max(1, base - j), (i) => {
      const m = Math.max(1, base - j),
        r = 25 / base,
        x = 32 + (i - (m - 1) / 2) * r * 2 + (R(i + j * 5) - 0.5) * mess * 5,
        y = Y - r - j * r * 1.72 - R(i * 3 + j) * mess * 2.4;
      return (
        O(x, y, r * 0.96 * g, K.woodD) +
        O(x - 0.6, y - 0.6, r * 0.76 * g, "#efd0a2") +
        O(x - 0.6, y - 0.6, r * 0.4 * g, K.wood, r * 0.4 * g, 0.45)
      );
    }),
  );
/** 一小段石板路，俯看 */
export const flags = (
  size: number,
  gap = 0.5,
  moreGrass = 0,
  lost = 0,
  round = 0,
  jumble = 0,
  only?: string,
) =>
  B(0, 0, 64, 64, 0, C.grass) +
  P("M12-4H52V68H12Z", C.soil) +
  many(size > 0.66 ? 8 : size > 0.33 ? 18 : 28, (i) => {
    const cols = size > 0.66 ? 2 : size > 0.33 ? 3 : 4,
      w = 40 / cols,
      line = Math.floor(i / cols),
      x = 12 + w * ((i % cols) + 0.5),
      y = w * 0.42 + line * w * 0.96,
      gone = clamp(lost * 9 - ((i * 7) % 11));
    return gone >= 1
      ? ""
      : zoom(
          p.slab(
            x + (R(i + 9) - 0.5) * jumble * 5,
            y + (R(i + 19) - 0.5) * jumble * 5,
            w * L(0.5, 0.36, gap),
            w * L(0.47, 0.34, gap) * L(1, 0.94, round),
            i,
            only ?? mix(K.stoneD, K.stoneL, 0.35 + R(i + 2) * 0.5),
            (R(i + 5) - 0.5) * jumble * 60,
          ),
          1 - gone,
          x,
          y,
        );
  }) +
  many(moreGrass * 8, (i, _, g) =>
    tuft([32, 19, 44, 26, 39, 15, 48, 32][i], [24, 38, 44, 55, 14, 16, 26, 40][i] + 3, 0.62 * g),
  );
export const bricks = (
  size: number,
  gap = 0.3,
  o: { grass?: number; lost?: number; loose?: number; chip?: number } = {},
) => {
  const w = L(9, 20, size),
    h = w * 0.5,
    rows = Math.ceil(64 / h);
  return (
    B(0, 0, 64, 64, 0, C.soil) +
    many(rows, (j) =>
      many(Math.ceil(64 / w) + 1, (i) => {
        const q = R(i * 7 + j * 3),
          gone = clamp((o.lost ?? 0) * 1.5 - R(i * 5 + j * 13) * 1.4);
        return gone > 0.5
          ? ""
          : p.brick(
              (i - (j % 2 ? 0.5 : 0)) * w + gap * 1.6,
              j * h + gap * 1.2,
              w - 1 - gap * 3,
              h - 1.6 - gap * 2,
              mix(K.brickD, K.brickL, 0.2 + q * 0.7),
              (q - 0.5) * (o.loose ?? 0) * 34,
            ) +
              ((o.chip ?? 0) > q
                ? O((i - (j % 2 ? 0.5 : 0)) * w + w - 1.5, j * h + 1.5, 3.4, C.soil, 2.8)
                : "");
      }),
    ) +
    many((o.grass ?? 0) * 7, (i, _, g) =>
      tuft([18, 42, 30, 52, 9, 36, 22][i], [22, 34, 50, 16, 46, 14, 60][i], 0.6 * g),
    )
  );
};
export const boards = (
  n: number,
  gap: number,
  o: { crook?: number; ragged?: number; lost?: number; old?: number; nails?: number } = {},
) =>
  B(0, 0, 64, 64, 0, C.grass) +
  P("M9-4H55V68H9Z", C.soil) +
  many(n, (i) => {
    const h = 66 / n,
      cut = (R(i + 2) - 0.5) * (o.ragged ?? 0) * 12,
      c = mix(i % 2 ? K.wood : "#c58f60", "#b9b3a6", (o.old ?? 0) * 0.85);
    return R(i + 31) < (o.lost ?? 0) * 0.6
      ? ""
      : spin(
          p.board(8 - cut, -1 + i * h + gap * 1.6, 48 + cut * 1.6, h - 1 - gap * 3.4, c) +
            ((o.nails ?? 0) > 0.02
              ? O(13, i * h + h * 0.42, 1.5 * o.nails!, K.woodD) +
                O(51, i * h + h * 0.42, 1.5 * o.nails!, K.woodD)
              : ""),
          (R(i + 7) - 0.5) * (o.crook ?? 0) * 26,
          32,
          i * h + h / 2,
        );
  });
/** 一样颜色的几片，慢慢各自不同 */
export const varied = (
  t: number,
  piece: (x: number, y: number, c: string, i: number) => string,
  base: string,
  a: string,
  b: string,
) =>
  many(9, (i) =>
    piece(
      13 + (i % 3) * 19,
      13 + Math.floor(i / 3) * 19,
      mix(base, i % 2 ? a : b, t * (0.35 + R(i + 6) * 0.65)),
      i,
    ),
  );
/** 里深外浅的一团叶子 */
export const deepBush = (t: number) =>
  bush(32, 55, 22, { light: mix(C.grass, C.grassL, t), mid: C.grass, dark: mix(C.grass, C.grassX, t) });
export const bigLeaf = (len: number, wide: number, deg = -42) =>
  leaf(
    32 - Math.cos((deg * Math.PI) / 180) * len * 0.5,
    34 - Math.sin((deg * Math.PI) / 180) * len * 0.5,
    len,
    wide,
    deg,
  );
export const fan = (n: number, open: number, len = 27, wide = 6.6) =>
  many(n, (_, k, g) =>
    leaf(
      32,
      53,
      len * L(0.4, 1, g),
      wide,
      -90 + (k - 0.5) * L(24, 168, open),
      k < 0.35 || k > 0.65 ? "#7cb35c" : C.grass,
    ),
  );
export const cherry = (x: number, y: number, r: number) =>
  O(x, y, r, "#e4604c") +
  O(x - r * 0.3, y - r * 0.34, r * 0.34, "#ffb9a2", r * 0.26) +
  S(
    `M${f(x)} ${f(y - r)}q${f(r * 0.1)}-${f(r * 0.5)} ${f(r * 0.5)}-${f(r * 0.7)}`,
    K.woodD,
    Math.max(1.2, r * 0.16),
  );
export const pads = (n: number, size: number, thick: number, slip = 0.4) =>
  P(`M27 ${Y}Q30 40 29 14H34Q34 40 38 ${Y}Z`, K.wood) +
  many(n, (i, _, g) => {
    const k = n > 1 ? i / Math.max(1, Math.ceil(n) - 1) : 0.5;
    return zoom(
      bush(32 + (i % 2 ? 1 : -1) * slip * 11 * (1 - k), L(43, 23, k), 17 * size * L(1, 0.72, k) * g),
      1,
      32,
      L(43, 23, k),
      0.62 * thick,
    );
  });
/** 俯看的一垄地，种着 n 棵 */
export const furrow = (y: number, g: number, n = 4) =>
  B(5, y - 5 * g, 54, 10 * g, 5 * g, "#8b5b40") +
  B(6, y - 5 * g, 52, 5.5 * g, 3 * g, "#a8714f") +
  many(n, (i) => {
    const x = 11 + ((i + 0.5) * 42) / Math.ceil(n);
    return (
      leaf(x, y, 8 * g, 3 * g, -130) +
      leaf(x, y, 8 * g, 3 * g, -50, C.grassL, C.grass) +
      leaf(x, y, 7 * g, 3 * g, -90)
    );
  });
/** 一根绳子，晾着几块布 */
export const washing = (n: number, s: number) =>
  B(6, 12, 4, 46, 1.6, K.woodD) +
  B(54, 12, 4, 46, 1.6, K.woodD) +
  S("M8 16Q32 25 56 16", "#cdb48a", 2) +
  many(n, (i, k, g) => {
    const x = n > 1 ? L(17, 47, k) : 32,
      y = 21 - Math.abs(x - 32) * 0.17,
      w = Math.min(15, (40 / Math.max(2, n)) * 0.92) * s * g;
    return P(
      `M${f(x - w / 2)} ${f(y)}H${f(x + w / 2)}V${f(y + 20 * s * g)}q-${f(w / 4)} 2.5-${f(w / 2)} 0t-${f(w / 2)} 0Z`,
      ["#e98d79", "#7fb6c9", "#fbf3dc", "#f3c96b", "#a9cf76", "#d6a0c4"][i % 6],
    );
  });
/** 一串葡萄，梗在 (x, y) */
export const grapes = (x: number, y: number, s: number) =>
  G(
    S("M0-4V3", K.woodD, 2.6) +
      [
        [-9, 6],
        [0, 5],
        [9, 6],
        [-5, 14],
        [5, 14],
        [-9.5, 14],
        [9.5, 14],
        [0, 22],
        [-6, 22],
        [6, 22],
        [0, 30],
      ]
        .map(([a, b], i) => O(a, b, 5.6, i % 3 ? "#8a6bbd" : "#a486d2") + O(a - 1.6, b - 1.8, 1.5, "#d6c4ef"))
        .join("") +
      leaf(1, -2, 15, 6, 160),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 一串小灯。kinds 几种颜色 */
export const bulbs = (n: number, colours: number) =>
  S("M-2 16Q32 38 66 16", "#2c3a5c", 2) +
  many(n, (i, k, g) => {
    const x = L(6, 58, n > 1 ? k : 0.5),
      y = 16 + 11 * (1 - ((x - 32) / 34) ** 2),
      c = [K.glow, "#f4937f", "#8fd3b4", "#8fb8ef", "#e6a4d6"][i % Math.max(1, colours)];
    return (
      O(x, y + 7, 9 * g, c, 9 * g, 0.28) +
      B(x - 1.6, y - 1, 3.2, 4, 1, "#2c3a5c") +
      O(x, y + 6.5, 3.9 * g, c, 4.8 * g) +
      O(x - 1, y + 5, 1.3 * g, "#fff8e0")
    );
  });
