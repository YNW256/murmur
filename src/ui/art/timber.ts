/** 木头面的小图：一段厚木板，木纹一条条露出来、棱一截截磨亮；和一截树干，裂纹一道道长出来 */
import { B, clip, ease, mix, O, P, S } from "./kit";

const WOOD = "#c08e62",
  LINE = "#7d5238";
/** 细长、两头尖的一笔：从 (x, y) 往右走 w，中间拱起 h，最粗 k */
const sliver = (x: number, y: number, w: number, h: number, k: number) =>
  `M${x} ${y}Q${x + w / 2} ${y + h - k} ${x + w} ${y}Q${x + w / 2} ${y + h + k} ${x} ${y}Z`;
/** lines 木纹有几成，worn 磨亮几成 */
export const slab = (lines: number, worn: number) => {
  const top = "M8 25L18 15H60L52 25Z",
    front = "M8 25H52V48H8Z",
    end = "M52 25L60 15V37L52 48Z",
    pale = mix(WOOD, "#ffe9c4", 0.72);
  return (
    O(34, 50, 27, "#6f9a58", 5, 0.35) +
    P(top, mix(WOOD, "#ffe2b8", 0.3)) +
    P(front, WOOD) +
    P(end, mix(WOOD, "#6d4636", 0.42)) +
    clip(
      front,
      P("M6 40Q20 34 34 38T54 35V44Q40 47 28 43T6 47Z", LINE, 0.26 * ease(lines, 0, 0.5)) +
        P("M6 28Q24 33 54 27V31Q30 38 6 33Z", "#f0c793", 0.4 * ease(lines, 0.1, 0.6)) +
        [
          [8, 34, 30, 2.4, 1.1],
          [26, 41, 27, -2, 1.2],
          [30, 29.5, 22, 1.6, 0.9],
          [8, 44, 17, -1.2, 0.9],
          [16, 37.5, 18, 1.4, 0.8],
        ]
          .map(([x, y, w, h, k], i) =>
            P(sliver(x, y, w, h, k), LINE, ease(lines, 0.1 + i * 0.15, 0.4 + i * 0.15)),
          )
          .join(""),
    ) +
    P(sliver(22, 19.5, 26, 0.9, 0.7), LINE, 0.7 * ease(lines, 0.15, 0.6)) +
    S("M9 25H27M33 25H51.5", pale, 0.6 + 2.6 * worn, ease(worn, 0, 0.35)) +
    S("M52 26V34M52 40V47", pale, 0.5 + 2 * worn, ease(worn, 0.2, 0.6)) +
    S("M52.5 24.5L59.5 15.5", pale, 0.5 + 1.8 * worn, ease(worn, 0.35, 0.75)) +
    O(52, 25, 2.6 * ease(worn, 0.5, 1), pale) +
    O(8.5, 25.5, 2 * ease(worn, 0.6, 1), pale)
  );
};
/** 树皮：一截树干，裂纹几成 */
export const bark = (t: number) => {
  const body = "M17 6Q21 34 12 58Q32 64 53 58Q44 34 47 6Z";
  return (
    P(body, "#a98a6e") +
    clip(
      body,
      B(38, 0, 26, 64, 0, "#7f6858", 0.35) +
        (
          [
            ["M24 4Q27 20 24 38Q21 22 22 4Z", 0],
            ["M34 14Q38 34 34 60Q30 36 32 14Z", 0.15],
            ["M43 8Q45 24 42 36Q40 22 41 8Z", 0.3],
            ["M20 36Q21 48 17 62Q15 48 18 36Z", 0.4],
            ["M42 40Q46 50 47 62Q41 52 40 40Z", 0.5],
            ["M28 40Q30 50 27 62Q25 50 27 40Z", 0.6],
          ] as const
        )
          .map(([d, a]) => P(d, "#5f4838", ease(t, a, a + 0.4)))
          .join("") +
        S("M26.5 8Q29 20 26.5 34M36.5 20Q39.5 36 36.5 54", "#d2b48f", 1.6, ease(t, 0.3, 0.8)),
    )
  );
};
