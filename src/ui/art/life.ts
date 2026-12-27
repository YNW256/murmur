import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  ball,
  verge,
  clamp,
  clip,
  ease,
  f,
  flower,
  inside,
  land,
  leaf,
  many,
  mix,
  shadow,
  spin,
  stem,
  tree,
  type Art,
} from "./kit";

/** 一片花瓣：根部细，外头圆，尖上一个小缺口 */
const petal = (x: number, y: number, r: number, deg: number, c: string = C.pink) =>
  G(
    P(
      `M0 ${f(r)}C${f(-r * 1.05)} ${f(r * 0.2)} ${f(-r * 0.85)} ${f(-r)} ${f(-r * 0.16)} ${f(-r * 0.86)}L0 ${f(-r * 0.62)}L${f(r * 0.16)} ${f(-r * 0.86)}C${f(r * 0.85)} ${f(-r)} ${f(r * 1.05)} ${f(r * 0.2)} 0 ${f(r)}Z`,
      c,
    ) +
      P(
        `M0 ${f(r)}C${f(r * 0.2)} ${f(r * 0.2)} ${f(r * 0.1)} ${f(-r * 0.3)} 0 ${f(-r * 0.62)}L${f(r * 0.16)} ${f(-r * 0.86)}C${f(r * 0.85)} ${f(-r)} ${f(r * 1.05)} ${f(r * 0.2)} 0 ${f(r)}Z`,
        C.pinkD,
        0.35,
      ),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
/** 粉的树：和 kit 里的树同一个架子，叶团换成花云 */
const blossom = (x: number, y: number, h: number, r: number) =>
  tree(x, y, h, r)
    .replaceAll(C.grassX, mix(C.pinkD, "#c98aa0", 0.4))
    .replaceAll(C.grassD, C.pinkD)
    .replaceAll(C.grass, C.pink)
    .replaceAll(C.grassL, C.pinkL);
/** 一团烟：三个圆叠成一朵，底下一弯暗 */
const puff = (x: number, y: number, r: number, a = 1) =>
  G(
    O(-0.5 * r, 0.15 * r, 0.62 * r, C.cloudD) +
      O(0.5 * r, 0.2 * r, 0.58 * r, C.cloudD) +
      O(0, -0.14 * r, 0.82 * r, C.cloudD) +
      O(-0.55 * r, -0.02 * r, 0.52 * r, C.cloud) +
      O(0.42 * r, 0.02 * r, 0.46 * r, C.cloud) +
      O(-0.04 * r, -0.28 * r, 0.72 * r, C.cloud),
    `translate(${f(x)} ${f(y)})`,
    a,
  );
/** 屋脊：一排排圆头的瓦，下一排压着上一排的缝 */
const roof = () => {
  const deep = mix(C.soilX, C.pinkD, 0.45),
    base = mix(C.soilD, C.pinkD, 0.45),
    pale = mix(C.soilD, C.pinkL, 0.55),
    line = "M-6 67V61L30 42.500Q34 40.500 38 42.500L70 60V67Z";
  return (
    P(line, deep) +
    clip(
      line,
      [0, 1, 2]
        .map((j) =>
          many(9, (i) => {
            const x = -8 + i * 10 + (j % 2) * 5,
              y = 47 + j * 8.5;
            return B(x - 4.4, y - 14, 8.8, 14, 4.4, (i + j) % 3 ? base : mix(base, pale, 0.5));
          }),
        )
        .reverse()
        .join(""),
    ) +
    S("M-6 60.500L30 42.200Q34 40.200 38 42.200L70 59", pale, 4.4)
  );
};
/** 蝴蝶，斜着往上飞：两片大翅膀一前一后，身子一小截 */
const butterfly = (x: number, y: number, s: number, deg: number, c: string, d: string) =>
  G(
    P("M0 1C-4-12-19-17-20-8C-20.500-2-12 2-5 2C-13 3-16 9-11.500 12.500C-7 15.500-1.500 9 0 3Z", d) +
      P("M0 1C4-12 19-17 20-8C20.500-2 12 2 5 2C13 3 16 9 11.500 12.500C7 15.500 1.500 9 0 3Z", c) +
      O(-13, -8.5, 2.6, C.cream, 2.6, 0.85) +
      O(13, -8.5, 2.6, C.cream, 2.6, 0.85) +
      S("M0-4V8", C.trunkD, 3.2),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
/** 蜻蜓：细长的身子，两对窄翅膀 */
const dragonfly = (x: number, y: number, s: number, deg: number, c: string) =>
  G(
    G(O(-9, 0, 9.5, C.cloud, 2.6) + O(9, 0, 9.5, C.cloud, 2.6), "translate(0 -5) rotate(0)") +
      G(O(-8, 0, 8.5, C.cloudD, 2.4), "translate(0 0) rotate(-16)") +
      G(O(8, 0, 8.5, C.cloudD, 2.4), "translate(0 0) rotate(16)") +
      S("M0-7V15", c, 3) +
      O(0, -8.5, 3, c),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
/** 从上面看的一条鱼 */
const fish = (x: number, y: number, s: number, deg: number, c: string, a = 1) =>
  G(
    P("M-13 0C-9-6.500 3-7 10-1.800Q12 0 10 1.800C3 7-9 6.500-13 0Z", c) +
      P("M-11 0L-19-5.500Q-16.500 0-19 5.500Z", c) +
      P("M-1-5.500Q-5-10-8-9.500Q-7-6.500-6-4.500ZM-1 5.500Q-5 10-8 9.500Q-7 6.500-6 4.500Z", c),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
    a,
  );
const ripple = (x: number, y: number, r: number, a: number, w = 2.6) =>
  a < 0.02
    ? ""
    : `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.56)}" fill="none" stroke="${C.cream}" stroke-width="${f(w)}" stroke-dasharray="${f(r * 1.5)} ${f(r * 0.34)}" stroke-linecap="round" opacity="${f(a)}"/>`;

export const art: Record<string, Art> = {
  /* 球撞上树干：树歪得越来越厉害，两边的晃动线越来越长，叶子掉得越来越多 */
  "life.shake": [
    "sky",
    (t) => {
      const lean = L(0, 17, t);
      return (
        land(57, C.grass, C.grassD, 2) +
        shadow(36, 59, 15, 0.3, 3) +
        G(spin(tree(35, 60, 45, 16), -lean * 0.55, 35, 60), "", 0.28 * ease(t, 0.05, 0.5)) +
        spin(tree(35, 60, 45, 16), lean, 35, 60) +
        many(L(0, 3, t), (i, _, k) =>
          leaf(
            [17, 24, 59][i],
            [30, 45, 47][i],
            7.5 * k,
            2.8 * k,
            [40, 100, 60][i],
            C.grass,
            C.grassD,
            false,
          ),
        ) +
        S(
          `M${f(16 - t * 2)} ${f(11 + t)}q${f(-L(1, 5, t))} ${f(L(2, 7, t))} 0 ${f(L(4, 15, t))}`,
          C.cream,
          3.2,
          clamp(t * 4),
        ) +
        shadow(13, 60, 11, 0.35, 2.6) +
        ball(L(9, 17.5, ease(t, 0, 0.3)), 49, 10.5)
      );
    },
  ],
  /* 花树旁边飘着的花瓣，一片一片变多 */
  "life.fall": [
    "sky",
    (t) =>
      land(58, C.grass, C.grassD, 2) +
      shadow(18, 60, 13, 0.3, 2.6) +
      blossom(17, 61, 53, 18.5) +
      many(L(1, 9, t), (i, _, k) =>
        petal(
          [47, 38, 55, 44, 33, 57, 49, 26, 40][i],
          [20, 35, 34, 49, 47, 52, 7, 56, 13][i],
          [6.4, 5.4, 5.8, 5.2, 4.6, 4.8, 4.8, 4.2, 4.4][i] * k,
          [35, -40, 70, 15, 100, -20, -65, 80, 120][i],
          i % 3 === 1 ? C.pinkL : C.pink,
        ),
      ),
  ],
  /* 烟囱上的烟：从刚冒头的一小团，到一长串越飘越大的 */
  "life.smoke": [
    "sky",
    (t) =>
      many(L(1, 4, t), (i, _, k) =>
        puff(
          [27, 35, 46, 54][i] + (1 - k) * -5,
          [33, 21, 11, -1][i] + (1 - k) * 7,
          [6.4, 9, 11.5, 14][i] * L(0.72, 1, t) * (0.35 + 0.65 * k),
          [1, 0.96, 0.86, 0.74][i] * clamp(k * 1.6),
        ),
      ) +
      B(19, 38, 11, 20, 1.5, C.soilX) +
      B(19, 38, 4.5, 20, 1.5, mix(C.soilX, C.soilL, 0.35)) +
      B(16.5, 35, 16, 5.4, 2.2, C.soilD) +
      roof(),
  ],
  /* 花上的蝴蝶：0 时合着翅膀停在花上只有一只小的，越往右来得越多、越大，水边的蜻蜓也来了 */
  "life.bugs": [
    "sky",
    (t) =>
      verge(6, 68, 16, 9.6, [C.grass, C.grassD]) +
      stem(22, 66, 25, -2, 3.2) +
      leaf(22, 62, 13, 4.6, -30) +
      flower(20, 40, 11.5, { elev: 52 }) +
      butterfly(L(22, 25, t), L(27, 18, t), L(0.42, 0.92, t), L(-24, -14, t), C.sun, C.sunD) +
      G(butterfly(49, 43, 0.62 * ease(t, 0.3, 0.7), 24, C.white, C.whiteD), "", ease(t, 0.3, 0.45)) +
      G(dragonfly(52, 15, 0.66 * ease(t, 0.62, 1), 58, "#4f9aa0"), "", ease(t, 0.62, 0.75)),
  ],
  /* 俯看水面：鱼影从淡到清楚、从一条到三条，涟漪一圈圈多起来 */
  "life.fish": [
    "paper",
    (t) =>
      inside(
        B(-2, -12, 68, 78, 0, "#9fd0cf") +
          P("M-2-12H66V9Q48 15 32 8T-2 12Z", C.grass) +
          P("M-2-12H66V5Q48 11 32 4T-2 8Z", C.grassL) +
          P("M-2 30Q18 22 36 30T66 28V66H-2Z", "#86c0c3") +
          S("M44 21h9M8 27h6M50 58h8", C.cream, 2.6, 0.75) +
          ripple(L(47, 46, t), 44, L(3.5, 8, t), L(0.5, 0.95, t)) +
          ripple(46, 44, L(5, 15, t), ease(t, 0.2, 0.7) * 0.75, 2.3) +
          fish(L(22, 25, t), 38, L(0.72, 1.02, t), L(-24, -14, t), "#3f7f89", L(0.42, 0.9, t)) +
          fish(20, 56, 0.72 * (0.5 + 0.5 * ease(t, 0.35, 0.8)), 12, "#4b8b93", ease(t, 0.35, 0.8) * 0.8) +
          fish(52, 24, 0.54 * (0.5 + 0.5 * ease(t, 0.65, 1)), 158, "#4b8b93", ease(t, 0.65, 1) * 0.75),
      ),
  ],
};
