/** 天气用到的小图 */
import { B, C, G, L, O, P, S, verge, cloud, ease, f, inside, land, many, mix, sun, type Art } from "./kit";
import * as p from "./parts";

const GREY = "#a9bcc6",
  DROP = "#f6fdff";
/** 天：晴的时候是蓝的，越往后越灰 */
const sky = (k: number, inner: string) => inside(B(0, 0, 64, 64, 0, mix("#bfe0e4", GREY, k)) + inner);
/** 一根雨丝：(x, y) 是下面那头，圆头粗、往上收细 */
const streak = (x: number, y: number, len: number, w = 3.2, a = 1) => {
  const dx = len * 0.3,
    r = w / 2;
  return len < 0.6
    ? ""
    : P(
        `M${f(x - r)} ${f(y - 0.4)}L${f(x + dx - r * 0.45)} ${f(y - len)}A${f(r * 0.5)} ${f(r * 0.5)} 0 0 1 ${f(x + dx + r * 0.45)} ${f(y - len + 0.4)}L${f(x + r)} ${f(y + 0.4)}A${f(r)} ${f(r)} 0 0 1 ${f(x - r)} ${f(y - 0.4)}Z`,
        DROP,
        a,
      );
};
/** 一朵水花：三颗小点，中间高 */
const splash = (x: number, y: number, k = 1) =>
  O(x - 4 * k, y - 1.6 * k, 1.25 * k, DROP) +
  O(x, y - 4.4 * k, 1.5 * k, DROP) +
  O(x + 4 * k, y - 1.6 * k, 1.25 * k, DROP);
/** 雪片：一个圆，右下一牙浅蓝 */
const flake = (x: number, y: number, r: number, a = 1) =>
  r < 0.3
    ? ""
    : O(x, y, r, "#cfe0f1", r, a) + O(x - r * 0.12, y - r * 0.14, r * 0.86, "#ffffff", r * 0.86, a);
const greens = (k: number) =>
  verge(7, 70, 25, 9.6, [mix(C.grass, C.grassX, k * 0.3), mix(C.grassD, C.grassX, k * 0.3)]);
const BANDS = ["#f0857c", "#f7b26f", "#f8e08a", "#9fd08c", "#7fbfe0", "#a79fdc"];
/** 彩虹：六道平色 */
const bow = (x: number, y: number, r: number, w: number) =>
  BANDS.map((c, i) => {
    const q = r - i * w;
    return q > 0 ? S(`M${f(x - q)} ${f(y)}A${f(q)} ${f(q)} 0 0 1 ${f(x + q)} ${f(y)}`, c, w + 0.35) : "";
  }).join("");

export const art: Record<string, Art> = {
  "weather.rain": [
    "sky",
    (t) =>
      sky(
        ease(t, 0, 0.7),
        sun(48, 14, 7.5 * (1 - ease(t, 0, 0.4)), 3.6 * (1 - ease(t, 0, 0.3))) +
          many(L(1, 9, t), (i, _, g) =>
            streak(
              [30, 14, 45, 22, 53, 37, 7, 28, 58][i],
              [44, 48, 47, 56, 38, 55, 39, 34, 54][i],
              12 * g,
              3.1,
              0.96,
            ),
          ) +
          cloud(30, 17, L(0.95, 1.5, t), 1, mix(C.cloud, "#e4ecee", t), mix(C.cloudD, "#8fa5b1", t)) +
          greens(t) +
          many(t * 3, (i, _, g) => splash([16, 46, 32][i], [55, 54, 59][i], g)),
      ),
  ],
  "weather.snow": [
    "sky",
    (t) =>
      sky(
        0.35 + 0.65 * ease(t, 0, 0.7),
        P("M-2 57Q24 50 66 56V68H-2Z", mix(C.grass, "#7fae78", t)) +
          G(p.firOf(4, 14, 0.4, 36, 45, 59), "") +
          many(L(1.6, 15, t), (i, _, g) =>
            flake(
              [20, 11, 53, 29, 56, 36, 8, 25, 44, 33, 58, 6, 20, 50, 17][i],
              [24, 42, 38, 11, 17, 50, 13, 52, 8, 33, 55, 57, 61, 27, 36][i],
              [5.6, 4.6, 4.4, 3.8, 3.4, 4, 3, 3.6, 2.8, 2.6, 3, 2.6, 3, 2.4, 2.5][i] * g,
            ),
          ),
      ),
  ],
  "weather.streak": [
    "sky",
    (t) =>
      sky(
        0.8,
        streak(13, 56, L(7, 40, t), 4.6) +
          streak(32, 50, L(7, 40, t), 4.6) +
          streak(51, 57, L(7, 40, t), 4.6),
      ),
  ],
  "weather.flake": [
    "sky",
    (t) =>
      sky(
        0.8,
        flake(22, 24, L(3.4, 12.5, t)) +
          flake(46, 42, L(2.6, 9.6, t)) +
          flake(18, 50, L(2.3, 7.8, t)) +
          flake(50, 14, L(2, 6.6, t)),
      ),
  ],
  "weather.wet": [
    "paper",
    (t) => {
      const w = (c: string, k = 0.55) => mix(c, "#4d5560", t * k);
      return (
        land(52, mix(C.soil, "#b98a62", t), mix(C.soilD, "#8f6748", t)) +
        P("M9 55L13 33L28 18L41 21L54 38L56 55Z", w(p.K.stoneD)) +
        P("M13 33L28 18L41 21L34 34L17 38Z", w(p.K.stoneL, 0.42)) +
        P("M34 34L41 21L54 38L41 43Z", w(p.K.stone, 0.5)) +
        /* 朝上那一面留着的一层薄水 */
        P(
          "M19 32Q21 25 28 22Q35 20 36 24Q36 28 31 29Q26 29 25 33Q21 35 19 32Z",
          "#e9f6fa",
          0.86 * ease(t, 0.12, 0.9),
        ) +
        many(t * 4, (i, _, g) =>
          G(
            P("M0-4.6Q3.6 0 3.2 2A3.2 3.2 0 0 1-3.2 2Q-3.6 0 0-4.6Z", "#7fb9d2") + O(-1, 1.4, 1.1, "#e9f7fb"),
            `translate(${[47, 20, 31, 12][i]} ${[34, 45, 50, 23][i]}) scale(${f(g)})`,
          ),
        )
      );
    },
  ],
  "weather.bow": [
    "sky",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#cfe9ec") +
          G(bow(32, 54, 29, L(1.4, 3.5, t)), "", L(0.3, 1, t)) +
          P("M-2 52Q20 42 40 48T66 46V68H-2Z", C.grass) +
          P("M-2 59Q26 50 66 57V68H-2Z", C.grassD, 0.6) +
          cloud(12, 47, 0.62) +
          cloud(54, 45, 0.52),
      ),
  ],
};
