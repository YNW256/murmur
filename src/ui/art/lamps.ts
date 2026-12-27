/** 灯、摆件的影子、移轴用到的小图 */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  bush,
  ease,
  f,
  inside,
  land,
  many,
  melt,
  mix,
  sun,
  tree,
  tuft,
  type Art,
} from "./kit";
import * as p from "./parts";
import { slab } from "./timber";

const { K } = p;
/** 夜里：深蓝的天，一层暗草 */
const night = (inner: string, ground = "#33566a") =>
  inside(
    B(0, 0, 64, 64, 0, "#46598a") +
      [
        [9, 11],
        [54, 9],
        [57, 25],
        [7, 28],
        [38, 7],
      ]
        .map(([x, y]) => O(x, y, 1.1, "#dfe7ff"))
        .join("") +
      P("M-2 56Q32 49 66 56V68H-2Z", ground) +
      inner,
  );
/** 一盏小灯笼，立在 (x, 57) */
const lantern = (x: number, k = 1, s = 1) =>
  G(p.toroOf(k), `translate(${f(x - 32 * s)} ${f(57 - 56 * s)}) scale(${f(s)})`);
/** 俯看的一圈光 */
const pool = (x: number, y: number, r: number, k = 1, c: string = K.glow) =>
  O(x, y, r, c, r * 0.42, 0.28 * k) +
  O(x, y, r * 0.68, c, r * 0.28, 0.4 * k) +
  O(x, y, r * 0.38, K.glowL, r * 0.15, 0.6 * k);
/** 三棵树排成远、中、近。blur 是每棵化开多少：0 清清楚楚，1 只剩几团平色，边上一圈圈淡下去 */
const three = (blur: (i: number) => number) =>
  [
    [50, 35, 0.44],
    [35, 46, 0.62],
    [15, 60, 0.92],
  ]
    .map(([x, y, s], i) => {
      const b = blur(i),
        h = 45 * s,
        r = 18.5 * s;
      return (
        (b < 0.98 ? G(tree(x, y, h, r), "translate(0 0)", 1 - b) : "") +
        (b > 0.03
          ? G(
              melt(
                P(
                  `M${f(x - r * 0.16)} ${f(y - h * 0.5)}H${f(x + r * 0.16)}V${y}H${f(x - r * 0.16)}Z`,
                  "#ab8a69",
                ),
                "#ab8a69",
                b,
                2.4 * s,
                x,
                y - h * 0.25,
                r * 0.6,
                0.92,
              ) +
                melt(
                  O(x, y - h + r * 0.45, r, "#62a069", r * 0.88),
                  "#62a069",
                  b,
                  4.6 * s,
                  x,
                  y - h + r * 0.45,
                  r,
                  0.95,
                ) +
                melt(
                  O(x - r * 0.28, y - h + r * 0.2, r * 0.5, "#a3cd76"),
                  "#a3cd76",
                  b,
                  3.4 * s,
                  x - r * 0.28,
                  y - h + r * 0.2,
                  r * 0.6,
                  0.85,
                ),
              "translate(0 0)",
              ease(b, 0, 0.6),
            )
          : "")
      );
    })
    .join("");

export const art: Record<string, Art> = {
  "day.lamp": [
    "sky",
    (t) => night(pool(32, 57, 30, t) + p.halo(32, 34, 26, t * 0.9) + lantern(32, Math.min(1, t * 1.4), 0.9)),
  ],
  "day.lampReach": [
    "sky",
    (t) => night(pool(32, 57, L(9, 40, t), 1) + p.halo(32, 40, L(9, 25, t), 0.7) + lantern(32, 1, 0.62)),
  ],
  "day.lampWarm": [
    "sky",
    (t) =>
      night(
        O(32, 56, 34, mix("#fff0bd", "#ef7f45", t), 13, 0.5) +
          O(32, 56, 24, mix("#fff0bd", "#f7a552", t), 9.5, 0.6) +
          O(32, 56, 13, "#fff0bd", 5.5, 0.8) +
          lantern(32, 1, 0.72),
      ),
  ],
  "day.lampShade": [
    "sky",
    (t) =>
      night(
        pool(18, 57, 40, 1) +
          P("M42 56L70 47V66Z", "#26405a", 0.85 * t) +
          lantern(17, 1, 0.74) +
          p.rock(42, 59, 17, 15, false, 0.8),
      ),
  ],
  "day.lampHalo": [
    "sky",
    (t) =>
      night(
        pool(32, 58, 22, 0.8) +
          p.halo(32, 30, L(6, 31, t), 0.4 + t * 0.7) +
          G(p.paperOf(1), "translate(9.6 6) scale(.7)"),
      ),
  ],
  "day.edge": [
    "sky",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#f6c99b") +
          O(47, 24, 14, "#fdeaa0", 14, 0.7) +
          sun(47, 24, 8.5, 0) +
          land(56, "#a4a653", "#7f8d4b") +
          many(t * 3, (i, _, g) =>
            G(
              bush(28, 47, 21, { light: "#fff2b0", mid: "#fff2b0", dark: "#fff2b0" }),
              `translate(${f((i + 1) * 0.95)} ${f(-(i + 1) * 0.75)})`,
              g,
            ),
          ) +
          P("M24 57Q27 48 26 40H31Q31 50 34 57Z", K.woodD) +
          bush(28, 47, 21, { light: "#8fa548", mid: "#6f8f46", dark: "#4e7345" }),
      ),
  ],
  "day.beams": [
    "sky",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#7fb089") +
          land(55, "#6a9f63", "#578c5b") +
          many(4, (i) =>
            P(
              `M${14 + i * 12} -2L${22 + i * 12} -2L${f(6 + i * 13)} 60L${f(-5 + i * 13)} 60Z`,
              "#fffbe0",
              L(0.08, 0.66, t),
            ),
          ) +
          G(bush(12, 14, 19), "") +
          G(bush(44, 9, 20), "") +
          G(bush(66, 16, 15), ""),
      ),
  ],
  "lights.fill": [
    "paper",
    (t) => {
      const dark = mix("#5b5966", "#b1a9ab", t);
      return (
        sun(12, 12, 6, 3.6) +
        P("M12 54L16 32L31 18L36 33L33 54Z", K.stone) +
        P("M16 32L31 18L47 24L36 33Z", K.stoneL) +
        P("M36 33L47 24L55 38L53 54H33Z", dark) +
        S("M16 32L36 33L47 24M36 33L33 53", K.rim, 2)
      );
    },
  ],
  /* 一截木桩：从一个颜色，到两边一档档深下去 */
  "lights.relief": [
    "grass",
    (t) => {
      const base = "#b98f6b",
        side = (k: number) => mix(base, "#5f4238", t * k);
      return inside(
        O(32, 55, 21, "#4e8a55", 5, 0.45) +
          P("M15 18Q17 38 12 54Q32 62 52 54Q47 38 49 18Z", base) +
          P("M15 18Q17 38 12 54L18 56.500Q21 38 19.500 20Z", mix(base, "#e9c69c", t)) +
          P("M33 23Q34 42 35 58.500Q45 57.600 52 54Q47 38 49 18Z", side(0.45)) +
          P("M42 21Q42 42 45 57Q49 55.800 52 54Q47 38 49 18Z", side(0.95)) +
          `<ellipse cx="32" cy="17" rx="17.500" ry="7" fill="${mix("#dcb68d", "#f0d2a8", t)}"/>` +
          `<ellipse cx="31" cy="17" rx="8.500" ry="3.200" fill="none" stroke="#b98f6b" stroke-width="2"/>` +
          tuft(9, 63, 0.7, 1) +
          tuft(54, 63, 0.7, 1),
      );
    },
  ],
  "lights.grainy": ["grass", (t) => inside(slab(t, 0.12))],
  "lights.rubbed": ["grass", (t) => inside(slab(0.3, t))],
  /* 一团叶子：从一片片各有深浅，到收成亮、中、暗三大块 */
  "lights.mass": [
    "sky",
    (t) => {
      const tone = ["#a5d06a", "#76b35c", "#4b8f58"],
        spots: [x: number, y: number, band: number, own: number][] = [
          [18, 46, 2, 0.5],
          [32, 49, 2, 0.1],
          [46, 45, 2, 0.8],
          [12, 34, 1, 0.9],
          [25, 37, 1, 0.2],
          [39, 38, 1, 0.75],
          [52, 33, 1, 0.1],
          [17, 22, 0, 0.35],
          [31, 26, 1, 0.95],
          [46, 22, 0, 0.15],
          [24, 14, 0, 0.8],
          [38, 13, 0, 0.4],
        ];
      return spots
        .map(([x, y, band, own]) => {
          const mine = mix("#4b8f58", "#b9dc78", own),
            c = mix(mine, tone[band], t);
          return O(x, y + 1.6, 10.4, mix(mix(c, "#2f6a4c", 0.42), c, t * 0.86)) + O(x, y, 9.6, c);
        })
        .join("");
    },
  ],
  "lights.foot": [
    "grass",
    (t) =>
      inside(
        O(32, 50, L(20, 29, t), "#2f5c50", L(5, 11, t), 0.75 * t) +
          O(32, 50, 21, "#2f5c50", 7, 0.6 * t) +
          p.rock(32, 51, 38, 32) +
          tuft(13, 63, 0.8, 1) +
          tuft(33, 65, 0.72, 1.1) +
          tuft(52, 63, 0.8, 1),
      ),
  ],
  "lights.gaps": [
    "grass",
    (t) =>
      inside(
        O(34, 47, 29, "#4e8a55", 13, 0.75) +
          many(t * 11, (i, _, g) =>
            O(
              [22, 38, 48, 30, 14, 42, 55, 26, 34, 19, 46][i],
              [44, 42, 47, 52, 49, 54, 43, 39, 47, 55, 38][i],
              [3.6, 3, 3.4, 2.8, 2.6, 3.2, 2.4, 2.4, 2.2, 2.6, 2.4][i] * g,
              "#d9ec95",
              1.7 * g,
            ),
          ) +
          tree(24, 38, 40, 16),
      ),
  ],
  "lights.gapSize": [
    "grass",
    (t) =>
      inside(
        O(32, 34, 40, "#4e8a55", 27, 0.75) +
          many(6, (i) =>
            O(
              [18, 44, 31, 14, 50, 32][i],
              [21, 20, 34, 45, 44, 52][i],
              L(2, 8.6, t) * [1, 0.86, 1.1, 0.8, 0.95, 0.84][i],
              "#d9ec95",
              L(1.4, 6.6, t) * [1, 0.86, 1.1, 0.8, 0.95, 0.84][i],
            ),
          ),
      ),
  ],
  "look.blur": ["sky", (t) => land(40, C.grass, C.grassD, 2) + three((i) => (i === 1 ? 0 : t))],
  "look.blurClear": [
    "sky",
    (t) => {
      const h = L(5, 27, t);
      return (
        land(40, C.grass, C.grassD, 2) +
        three((i) => (i === 1 ? 0 : 1 - ease(t, 0.35, 1))) +
        S(`M3 ${f(38 - h)}H61M3 ${f(38 + h)}H61`, C.cream, 2.6)
      );
    },
  ],
  "look.blurShift": [
    "sky",
    (t) => {
      const at = 2 - t * 2;
      return (
        land(40, C.grass, C.grassD, 2) +
        three((i) => Math.min(1, Math.abs(i - at) * 0.9)) +
        G(
          S("M-8-5V-8H-5M8-5V-8H5M-8 5V8H-5M8 5V8H5", C.cream, 2.6),
          `translate(${f(L(15, 48, t))} ${f(L(39, 22, t))}) scale(${f(L(1.5, 0.95, t))})`,
        )
      );
    },
  ],
};
