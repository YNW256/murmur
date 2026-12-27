/** 灯的小图：石灯笼、挂灯、小路灯、神龛、花环路灯……每盏灯夜里亮起来都是它自己的样子 */
import { B, G, L, O, P, S, clamp, f, many, mix } from "./kit";
import { newLamps } from "./knobs-festive";
import { hanging, pathLamp, street } from "./knobs-props";
import { balloon, books, lights, shrine } from "./knobs-yard";
import * as p from "./parts";
import { H, dusk, mute, night, show, showStone, sky, stake, whole, type Draw, type Rule } from "./stage";

const { K } = p;
/** 本来就会发亮的那几种颜色 */
const GLOW = new Set([
  K.glow,
  K.glowL,
  "#ffc94f",
  "#fff6d4",
  "#fff3c4",
  "#ffb84a",
  "#fdf0cd",
  "#ffe08a",
  "#fbc455",
  "#f08a3c",
  "#ec6f35",
]);
/** 一样东西到了夜里：别的压暗，灯那几块按 k 亮起来 */
const nightly = (s: string, k: number, dim = 0.5) =>
  s.replace(/#[0-9a-f]{6}/gi, (c) =>
    GLOW.has(c.toLowerCase()) ? mix("#66708c", c, k) : mix(c, "#3a4a78", dim),
  );
/** 灯在 (x, y)，k 多亮，r 照多远 */
const lit = (art: string, x: number, y: number, k: number, r: number) =>
  (k > 0.01
    ? O(x, 59, r * 1.1, K.glow, Math.min(5, r * 0.16), 0.3 * k) +
      O(x, y, r, K.glow, r, 0.2 * k) +
      O(x, y, r * 0.64, K.glow, r * 0.64, 0.26 * k)
    : "") +
  nightly(art, k) +
  O(x, y, Math.min(9, r * 0.5), K.glowL, Math.min(9, r * 0.5), 0.32 * k);
const lamps: Record<string, [art: () => string, x: number, y: number]> = {
  "stone-lantern": [() => p.toroOf(), 32, 31],
  "hanging-lamp": [() => whole(hanging()), 45, 34],
  "path-lamp": [() => whole(pathLamp()), 32, 27],
  "book-stack": [() => whole(books({ n: 2, h: 7 })), 32, 23],
  shrine: [() => whole(shrine()), 32, 37],
  "street-lamp": [() => G(whole(street({ wreath: 0.8 })), "translate(3.500 8) scale(.89)"), 32, 17],
  campfire: [() => G(p.flames(5, 1), "translate(3 1) scale(.92)"), 32, 34],
  tent: [() => p.tent(5, 0.8, 0, 1), 32, 44],
  ...newLamps,
};
const nights = (name: RegExp, draw: (art: string, x: number, y: number, t: number) => string): Rule[] =>
  Object.entries(lamps).map(([id, [art, x, y]]): Rule => [
    name,
    night((t) => draw(art(), x, y, t)),
    new RegExp(`^${id}$`),
  ]);
/** 灯串在夜里 */
const string = (k: number, r: number) => {
  const at = Array.from({ length: 5 }, (_, i): [number, number] => [
    12 + i * 10,
    22 + 9 * (1 - ((i - 2) / 2.5) ** 2),
  ]);
  return (
    dusk(stake(4, 10, 58, 5) + stake(60, 10, 58, 5), 0.5) +
    S("M4 17Q32 42 60 17", "#2c3350", 1.8) +
    at.map(([x, y]) => O(x, y + 5, r, K.glow, r, 0.26 * k)).join("") +
    at
      .map(
        ([x, y]) =>
          B(x - 1.6, y - 1.4, 3.2, 3.6, 1, "#2c3350") +
          O(x, y + 5, 4, mix("#66708c", "#ffc94f", k), 4.8) +
          O(x - 1, y + 3.6, 1.4, mix("#7d86a0", "#fff6d4", k)),
      )
      .join("")
  );
};
/** 夜里的热气球：里头点着火，整个气囊透出光来 */
const aloft = (k: number, r: number) =>
  O(32, 22, r, "#ffb870", r, 0.2 * k) +
  O(32, 22, r * 0.72, "#ffb870", r * 0.72, 0.24 * k) +
  nightly(G(whole(balloon()), "translate(3.500 4) scale(.89)"), k, L(0.52, 0.12, k)) +
  O(32, 41, 3.4, "#ffe08a", 4.4, k);
/** 夜里的小舞台：台口一排脚灯往上照 */
const footlights = (k: number, r: number) =>
  dusk(
    P("M4 58V46H60V58Z", K.wood) +
      S("M12 50V58M22 50V58M32 50V58M42 50V58M52 50V58", K.woodD, 1.3) +
      B(3, 44, 58, 4, 1.4, K.woodL) +
      P("M10 44V12Q32 4 54 12V44Z", "#e6dcc6") +
      P("M8 44V10H20Q19 32 13 44ZM56 44V10H44Q45 32 51 44Z", H.red) +
      S("M7 13Q32 3 57 13", K.wood, 5),
    0.5,
  ) +
  [14, 26, 38, 50]
    .map(
      (x) =>
        P(
          `M${x - 1.6} 44L${f(x - r * 0.36)} ${f(44 - r)}H${f(x + r * 0.36)}L${x + 1.6} 44Z`,
          K.glow,
          0.26 * k,
        ) +
        P(`M${x - 4} 47A4 4 0 0 1 ${x + 4} 47Z`, mix("#66708c", "#ffd876", k)) +
        O(x, 46, 2, mix("#7d86a0", "#fff6d4", k), 1.6),
    )
    .join("");
/** 石灯笼的下半截，斜着往里看：n 条腿撑着石台 */
const legs = (n: number) => {
  const all = Array.from({ length: Math.ceil(n) }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return { x: Math.sin(a), z: Math.cos(a), g: clamp(n - i) };
  }).sort((a, b) => a.z - b.z);
  return (
    all
      .map(({ x, z, g }) => {
        const u = 32 + x * 17,
          w = 32 + x * 22,
          y = 52 + z * 5,
          c = z > 0.2 ? K.stone : z > -0.4 ? K.stoneD : K.stoneX;
        return (
          P(`M${f(u - 4)} 24H${f(u + 4)}L${f(w + 4.4)} ${f(y)}H${f(w - 4.4)}Z`, c, g) +
          (z > -0.4
            ? P(`M${f(u + 0.8)} 24H${f(u + 4)}L${f(w + 4.4)} ${f(y)}H${f(w + 1)}Z`, K.stoneX, 0.45 * g)
            : "")
        );
      })
      .join("") +
    O(32, 27, 25, K.stoneD, 7.4) +
    B(7, 20, 50, 7, 0, K.stoneD) +
    O(32, 20, 25, K.stoneL, 7.4) +
    mute(
      B(20, 0, 24, 20, 1.6, K.stoneD) + B(24.5, 3, 15, 14, 1.4, K.glow) + O(32, 20, 13, K.stoneD, 2.6),
      0.4,
    )
  );
};
/** 只画夜里 */
const dark = (d: Draw) => night(d);

export const lampRules: Rule[] = [
  /* 火总是着着的，只是旺不旺 */
  [/^灯多亮$/, night((t) => lit(lamps.campfire[0](), 32, 36, L(0.42, 1, t), L(16, 28, t))), /^campfire$/],
  ...nights(/^灯多亮$/, (art, x, y, t) => lit(art, x, y, t, 26)),
  ...nights(/^照多远$/, (art, x, y, t) => lit(art, x, y, 1, L(9, 40, t))),
  [/^灯多亮$/, dark((t) => string(t, 9)), /^string-lights$/],
  [/^照多远$/, dark((t) => string(1, L(4.5, 19, t))), /^string-lights$/],
  [/^灯多亮$/, dark((t) => aloft(t, 28)), /^balloon$/],
  [/^照多远$/, dark((t) => aloft(1, L(15, 44, t))), /^balloon$/],
  [/^灯多亮$/, dark((t) => footlights(t, 26)), /^little-stage$/],
  [/^照多远$/, dark((t) => footlights(1, L(6, 38, t))), /^little-stage$/],
  /* 石灯笼 */
  [/^几条腿$/, sky((_, v) => legs(v)), /^stone-lantern$/],
  [/^顶多宽$/, sky((t) => p.toroOf(1, L(0.6, 1.66, t))), /^stone-lantern$/],
  [/^灯室多高$/, sky((t) => G(p.toroOf(1, 1, L(0.5, 1.6, t)), "translate(0 2)")), /^stone-lantern$/],
  /* 挂灯：木杆，铁灯 */
  [/^钩伸多远$/, sky((t) => show(hanging({ arm: L(9, 33, t), foot: 15 }), "arm", "lamp")), /^hanging-lamp$/],
  [/^灯多大$/, sky((t) => show(hanging({ size: L(0.5, 1.5, t) }), "lamp")), /^hanging-lamp$/],
  [/^杆多弯$/, sky((t) => show(hanging({ bend: L(0, 2.6, t) }), "pole")), /^hanging-lamp$/],
  /* 小路灯 */
  [/^多粗$/, sky((t) => whole(pathLamp({ w: L(7, 25, t), roof: L(10, 21, t) }))), /^path-lamp$/],
  [/^窗占几成$/, sky((t) => show(pathLamp({ pane: L(6, 32, t), h: 46 }), "pane")), /^path-lamp$/],
  /* 灯串 */
  [
    /^歪多少$/,
    sky((t) => {
      const a = L(0, 13, t),
        rod = (x: number, d: number) =>
          S(`M${x} 58L${f(x + d)} 11`, K.wood, 5) +
          S(`M${f(x + 1.3)} 57L${f(x + 1.3 + d)} 12`, K.woodD, 1.6, 0.7) +
          O(x + d, 11, 2.5, H.cut, 1.3);
      return (
        rod(9, -a * 0.35) +
        rod(55, -a) +
        lights(
          [
            [9 - a * 0.33, 15],
            [55 - a * 0.94, 15],
          ],
          7,
          5,
        )[0][1]
      );
    }),
    /^string-lights$/,
  ],
  /* 神龛 */
  [
    /^苔藓$/,
    sky(
      (t) =>
        mute(whole(shrine({ roof: 17 })), 0.2) +
        many(t * 8, (i, _, g) => {
          const [x, y, r] = [
            [24, 20, 6],
            [38, 16, 5],
            [15, 27, 5],
            [48, 27, 5.4],
            [31, 25, 5],
            [18, 47, 4.6],
            [45, 48, 4.4],
            [40, 24, 4.4],
          ][i];
          return (
            O(x, y, r * g, "#7fb65a", r * 0.56 * g) +
            O(x - r * 0.24, y - r * 0.14, r * 0.56 * g, "#b9d76c", r * 0.28 * g)
          );
        }),
    ),
    /^shrine$/,
  ],
];
void showStone;
