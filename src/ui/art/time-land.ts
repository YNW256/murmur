import {
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  ball,
  verge,
  soft,
  greens,
  stem,
  headPath,
  blade,
  clamp,
  clip,
  box,
  cloud,
  ease,
  f,
  flower,
  inside,
  land,
  many,
  mix,
  smooth,
  spin,
  sun,
  tree,
  tuft,
  turf,
  type Art,
} from "./kit";
import { lawn } from "./light-wind";

const NIGHT = "#2b437c",
  NIGHTL = "#4a65a4",
  MOON = "#fdf0c4",
  INK = mix(C.shade, C.grassX, 0.55);
/** 四角星 */
const star = (x: number, y: number, r: number, c = MOON, a = 1) =>
  r < 0.3
    ? ""
    : P(
        `M${f(x)} ${f(y - r)}Q${f(x + r * 0.16)} ${f(y - r * 0.16)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.16)} ${f(y + r * 0.16)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.16)} ${f(y + r * 0.16)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.16)} ${f(y - r * 0.16)} ${f(x)} ${f(y - r)}Z`,
        c,
        a,
      );
/** 夜里的草，一排深蓝绿 */
const dim = ["#2f6a63", "#3b7d6b", "#28585a"],
  nightRow = (y: number, h: number, n = 6) => verge(n, y, h * 1.12, 10.4, dim, 0, 0, 2, 62);
const night = (inner: string) => inside(B(0, 0, 64, 64, 0, NIGHT) + O(32, 74, 50, NIGHTL, 34) + inner);
/** 一只萤火虫：两层光晕加一个亮芯 */
const fly = (x: number, y: number, r: number) =>
  r < 0.4
    ? ""
    : O(x, y, r * 2.6, "#e9d56a", undefined, 0.24) +
      O(x, y, r * 1.65, "#f6e27c", undefined, 0.5) +
      O(x, y, r, "#fffbe0");
/** 从侧面切开看的地块：草皮沿着坡弯下去。w 坡宽、d 落差 */
const cut = (w: number, d: number) => {
  const y = 25,
    e = 57,
    top = `M-2 ${y}H${f(e - w)}C${f(e - w * 0.45)} ${y} ${e} ${f(y + d * 0.42)} ${e} ${f(y + d)}`,
    /* 草顺着边一路长下去：先走平的一段，再走坡上那段弯 */
    flat = e - w - 1,
    slope = Math.hypot(w, d) * 1.08,
    bez = (s: number, a: number, b: number, c: number, q: number) =>
      (1 - s) ** 3 * a + 3 * (1 - s) ** 2 * s * b + 3 * (1 - s) * s * s * c + s ** 3 * q,
    on = (s: number): [number, number] => [
      bez(s, e - w, e - w * 0.45, e, e),
      bez(s, y, y, y + d * 0.42, y + d),
    ],
    at = (k: number): [number, number, number] => {
      const far = k * (flat + slope);
      if (far <= flat) return [1 + far, y, 0];
      const s = Math.min(1, (far - flat) / slope),
        [x, yy] = on(s),
        [a, b] = on(Math.max(0, s - 0.08)),
        [p, q] = on(Math.min(1, s + 0.08));
      return [x, yy, ((Math.atan2(q - b, p - a) * 180) / Math.PI) * 0.82];
    };
  return (
    P(`${top}V56Q${e} 66 ${e - 10} 66H-2Z`, C.soil) +
    P(
      `M-2 ${y + 12}H${f(e - w - 2)}C${f(e - w * 0.5)} ${y + 12} ${e - 7} ${f(y + 12 + d * 0.4)} ${e - 7} ${f(y + d + 12)}V68H-2Z`,
      C.soilD,
      0.55,
    ) +
    many(7, (i, k) => {
      const [x, yy, a] = at(L(0, 0.97, k));
      return spin(blade(x, yy + 3, 21 + R(i) * 6, 9.4, [-4, 3, 5, -2, 4, -3, 4][i], C.grassD), a, x, yy);
    }) +
    S(top, C.grass, 5) +
    many(7, (i, k) => {
      const [x, yy, a] = at(L(0.05, 1, k));
      return spin(
        blade(x, yy + 3, 15 + R(i + 4) * 5, 9, [3, -4, 4, -2, 4, 3, 2][i], i % 2 ? C.grass : C.grassL),
        a,
        x,
        yy,
      );
    })
  );
};
/** 一小幅风景，用来比画面的味道 */
const scene = (m: (c: string) => string = (c) => c) =>
  inside(
    (
      B(0, 0, 64, 64, 0, C.sky) +
      sun(16, 17, 7.6, 3.4) +
      cloud(45, 15, 0.82) +
      P("M-2 40Q18 28 40 38T66 34V68H-2Z", C.grassL) +
      P("M-2 53Q24 42 66 49V68H-2Z", C.grass) +
      O(47, 55, 13, INK, 3, 0.7) +
      tree(42, 55, 29, 11.5) +
      G(flower(0, 0, 7.5, { elev: 60 }), "translate(15 52)")
    ).replace(/#[0-9a-f]{6}/g, m),
  );
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255),
  hex = (p: number[]) =>
    "#" +
    p
      .map((n) =>
        Math.round(clamp(n) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
/** 和画面里同一套算法，夸张一点，小图上才看得出 */
const taste =
  (dark: number[], bright: number[], sat: number, con: number, lift = 0) =>
  (c: string) => {
    let p = rgb(c);
    const l = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11,
      w = 1 - ease(l, 0.25, 0.85);
    p = p.map((n, i) => n * L(bright[i], dark[i], w)).map((n) => (n - 0.62) * con + 0.62 + lift);
    const q = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
    return hex(p.map((n) => q + (n - q) * sat));
  };

export const art: Record<string, Art> = {
  /* ---------- 时辰 ---------- */
  "time.on": [
    "sky",
    (t) => {
      const k = ease(t),
        a = L(-90, 0, k);
      return (
        inside(
          B(0, 0, 64, 64, 0, mix(C.sky, "#f7dcae", k)) +
            S("M8 46A24 24 0 0 1 56 46", C.cream, 3.2) +
            G(sun(0, 0, 7.4, 3), `rotate(${f(a)} 32 46) translate(32 22)`) +
            G(sun(0, 0, 7.4, 0), `rotate(${f(a - 30)} 32 46) translate(32 22)`, 0.4 * k) +
            G(sun(0, 0, 6.2, 0), `rotate(${f(a - 54)} 32 46) translate(32 22)`, 0.22 * k) +
            land(48, C.grass, C.grassD),
        ) + verge(6, 67, 16, 9.6)
      );
    },
  ],
  "time.minutes": [
    "paper",
    (t) => {
      const k = 1 - t;
      return (
        P("M16 10H48Q48 24 36.500 32Q48 40 48 54H16Q16 40 27.500 32Q16 24 16 10Z", "#d9ecea") +
        P(
          smooth(
            [
              [19 + k * 5, 14 + k * 9],
              [45 - k * 5, 14 + k * 9],
              [40 - k * 2, 22 + k * 3],
              [32, 30],
              [24 + k * 2, 22 + k * 3],
            ],
            0.08,
          ),
          C.sun,
          clamp((1 - k) * 6),
        ) +
        P(
          `M20 51Q21 ${f(51 - 13 * (1 - t * 0.85))} 32 ${f(49 - 15 * (1 - t * 0.85))}Q43 ${f(51 - 13 * (1 - t * 0.85))} 44 51Z`,
          C.sun,
        ) +
        S("M32 31V47", C.sun, 2.4) +
        B(11, 5, 42, 7.5, 3.7, C.trunk) +
        B(11, 51.5, 42, 7.5, 3.7, C.trunk)
      );
    },
  ],
  "day.stars": [
    "paper",
    (t) =>
      night(
        many(L(2, 11, t), (i, _k, g) =>
          star(
            [14, 46, 30, 55, 8, 38, 22, 51, 60, 33, 5][i],
            [15, 11, 26, 27, 33, 7, 5, 42, 9, 41, 19][i],
            [6.6, 5.6, 4.6, 4.2, 3.8, 3.4, 3, 3.2, 3, 3, 2.8][i] * g * L(0.75, 1, t),
            MOON,
            L(0.55, 1, t),
          ),
        ) + nightRow(70, 20),
      ),
  ],
  "day.flies": [
    "paper",
    (t) =>
      night(
        star(50, 11, 3.2, MOON, 0.7) +
          star(12, 9, 2.6, MOON, 0.6) +
          nightRow(72, 26) +
          many(L(1, 6, t), (i, _k, g) =>
            fly([32, 13, 51, 22, 43, 7][i], [25, 33, 32, 16, 45, 50][i], [4, 3.2, 3.4, 2.6, 2.8, 2.6][i] * g),
          ),
      ),
  ],
  "day.glow": [
    "paper",
    (t) =>
      night(
        O(32, 45, L(8, 34, t), "#8fae5a", L(5, 22, t), L(0.25, 0.75, t)) +
          many(7, (i, k) => {
            const d = Math.abs(k - 0.5) * 2,
              lit = clamp(L(0.35, 1.35, t) - d * 0.9);
            return blade(
              L(2, 62, k),
              70,
              23 + R(i + 3) * 10,
              10,
              [-4, 2, -3, 4, -2, 5, 3][i],
              mix(dim[i % 3], "#d8e07a", lit),
            );
          }) +
          fly(32, 24, L(3.6, 5, t)),
      ),
  ],
  /* ---------- 影子 ---------- */
  "day.cool": [
    "grass",
    (t) => {
      const c = mix("#7d8a45", "#3f7f92", t);
      return (
        inside(
          lawn() +
            O(41, 48, 21, c, 11, 0.94) +
            many(5, (i, k) =>
              blade(L(26, 57, k), 52, [17, 25, 22, 28, 19][i], 10, [-5, -2, 4, 5, 8][i], c, 0),
            ),
        ) + ball(22, 25, 16)
      );
    },
  ],
  "day.tree": [
    "sky",
    (t) => land(38, C.grassL, C.grass, 2) + O(32, 54, 28, INK, 8, L(0.06, 0.95, t)) + tree(32, 55, 54, 22),
  ],
  "day.mist": [
    "sky",
    (t) => {
      const roll = (y: number, w: number, x: number, a: number) =>
        G(
          O(x, y, w, "#fffef6", w * 0.24) +
            O(x - w * 0.5, y - w * 0.1, w * 0.46, "#fffef6", w * 0.22) +
            O(x + w * 0.42, y - w * 0.13, w * 0.52, "#fffef6", w * 0.25),
          "translate(0 0)",
          a,
        );
      return (
        P("M-2 30Q14 18 34 27T66 22V68H-2Z", C.grassD) +
        tree(45, 33, 22, 9) +
        roll(33, L(6, 26, t), 24, L(0.25, 0.8, t)) +
        P("M-2 46Q22 36 66 44V68H-2Z", C.grass) +
        roll(47, L(5, 30, t), 44, L(0.2, 0.86, t)) +
        P("M-2 57Q26 50 66 57V68H-2Z", C.grassL) +
        tuft(14, 65, 0.8) +
        roll(61, L(0, 28, t), 30, L(0, 0.8, ease(t, 0.3, 1)))
      );
    },
  ],
  "day.mistHigh": [
    "sky",
    (t) => {
      const y = L(52, 14, t);
      return (
        P("M-2 34Q18 22 40 31T66 28V68H-2Z", C.grassD) +
        tree(33, 57, 44, 15) +
        land(56, C.grass, C.grassD, 1) +
        G(
          P(
            `M-2 ${f(y + 5)}Q8 ${f(y - 3)} 18 ${f(y + 3)}T38 ${f(y + 2)}T56 ${f(y + 3)}T68 ${f(y + 1)}V58H-2Z`,
            "#fffef6",
          ),
          "translate(0 0)",
          0.72,
        ) +
        tuft(12, 65, 0.7) +
        S(`M55 61V${f(Math.min(y + 8, 53))}`, C.sun, 4) +
        P(headPath(55, Math.min(y - 2, 44), -90, 4), C.sun)
      );
    },
  ],
  "day.mistGo": [
    "sky",
    (t) => {
      const bank = (x: number, y: number, w: number, a: number) =>
        G(
          O(x, y, w, "#fffef6", w * 0.26) +
            O(x - w * 0.45, y - w * 0.14, w * 0.45, "#fffef6", w * 0.24) +
            O(x + w * 0.35, y - w * 0.16, w * 0.5, "#fffef6", w * 0.26),
          "translate(0 0)",
          a,
        );
      return (
        P("M-2 28Q18 16 40 25T66 21V68H-2Z", C.grassD) +
        P("M-2 48Q22 40 66 47V68H-2Z", C.grass) +
        many(L(0, 3, t), (i, _k, g) =>
          S(
            `M${f(L(16, 4, t) - i * 1)} ${[34, 43, 53][i]}h${f(L(5, 20, t) * [1, 0.8, 0.9][i] * g)}`,
            C.cream,
            3.4 * clamp(g * 3),
          ),
        ) +
        bank(L(33, 42, t), 38, 17, 0.9) +
        bank(L(30, 40, t), 53, 20, 0.9)
      );
    },
  ],
  "day.puffs": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#a9d9e8") +
          many(L(0.7, 5, t), (i, _k, g) =>
            cloud([33, 14, 52, 12, 50][i], [25, 44, 47, 12, 9][i], [1.15, 0.72, 0.78, 0.6, 0.56][i] * g),
          ) +
          P("M-2 60Q30 52 66 59V68H-2Z", C.grass),
      ),
  ],
  "day.gather": [
    "paper",
    (t) => {
      /* 一头是横着的色带，另一头是围着太阳的拱：同样几块颜色，越来越窄 */
      const wide = (r: number) => 1 / (1 / 400 + (1 / r - 1 / 400) * t);
      return inside(
        B(0, 0, 64, 64, 0, "#8f8fd0") +
          O(32, 53, wide(50), "#d98cae", 44) +
          O(32, 53, wide(37), "#ff9d6e", 31) +
          O(32, 53, wide(25), "#ffc47c", 19) +
          sun(32, 48, 8.5, 0, 0, "#fff3cf", "#fff3cf") +
          P("M-2 55Q30 47 66 54V68H-2Z", C.grassD),
      );
    },
  ],
  "day.puffSize": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#a9d9e8") +
          cloud(L(33, 32, t), L(32, 38, t), L(0.62, 2.1, t)) +
          P("M-2 60Q30 52 66 59V68H-2Z", C.grass),
      ),
  ],
  "day.puffRim": [
    "paper",
    (t) => {
      /* 一个泡泡：亮的在底下，本色往背光那边挪开一点，露出来的就是那道亮边 */
      const ink = "#efb7b4",
        puff = (x: number, y: number, r: number) =>
          O(x, y, r, mix(ink, "#fff3d6", 0.15 + 0.85 * Math.min(1, t * 3))) +
          O(x - r * 0.17 * t, y + r * 0.2 * t, r * (1 - 0.05 * t), ink);
      return inside(
        B(0, 0, 64, 64, 0, "#f3a37d") +
          sun(52, 12, 7, 0, 0, "#fff3cf", "#ffe2a0") +
          puff(14, 43, 11) +
          puff(50, 44, 12) +
          puff(33, 32, 16) +
          puff(23, 48, 11) +
          puff(41, 50, 12) +
          P("M-2 57Q30 49 66 56V68H-2Z", C.grassD),
      );
    },
  ],
  "day.rim": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, mix("#e9cfae", "#ffc27a", t)) +
          sun(46, 17, 8.5, L(1, 5, t), 0, "#fff3cf", "#ffe2a0") +
          many(5, (i, k) =>
            blade(
              L(1, 60, k),
              69,
              [36, 45, 33, 42, 38][i],
              12,
              [-6, 3, 7, -4, 7][i],
              mix("#5f7f4c", "#e8c553", t * (1 - Math.abs(k - 0.66) * 0.7)),
              0.16 * (1 - t),
            ),
          ) +
          many(5, (i, k) =>
            blade(
              L(6, 57, k),
              70,
              [24, 30, 22, 28, 25][i],
              11,
              [5, -5, 4, 7, -3][i],
              mix("#6f8f50", "#f7dd72", t * (1 - Math.abs(k - 0.66) * 0.6)),
              0.12 * (1 - t),
            ),
          ),
      ),
  ],
  "day.dew": [
    "sky",
    (t) =>
      blade(17, 68, 46, 13, -9, C.grassD) +
      blade(47, 68, 48, 13, 10, C.grassD) +
      blade(32, 69, 56, 15, 3, C.grass) +
      many(L(0.6, 5, t), (i, _k, g) => {
        const [x, y, r] = [
          [33, 30, 5],
          [12, 38, 3.8],
          [52, 35, 4],
          [31, 49, 3.6],
          [44, 52, 3],
        ][i];
        return O(x, y, r * g, "#e8f7f8") + O(x - r * 0.22, y - r * 0.22, r * 0.62 * g, "#ffffff");
      }) +
      many(L(0, 3, t), (i, _k, g) => star([44, 8, 57][i], [18, 24, 22][i], [6.5, 4.5, 4][i] * g, "#fffdf0")),
  ],
  "day.haze": [
    "sky",
    (t) => {
      const h = (c: string, k: number) => mix(c, "#f3f3e6", clamp(k * t * 1.15));
      return (
        P("M-2 28Q14 16 34 25T66 20V68H-2Z", h(C.grassX, 0.92)) +
        P("M-2 41Q20 29 44 37T66 34V68H-2Z", h(C.grassD, 0.6)) +
        tree(47, 42, 20, 8) +
        P("M-2 54Q22 44 66 51V68H-2Z", C.grass) +
        tuft(14, 64, 0.95) +
        tuft(48, 65, 0.8)
      );
    },
  ],
  /* ---------- 画面的味道 ---------- */
  "look.amount": [
    "sky",
    /* 同一幅风景，从原色慢慢染成暖调 */
    (t) => scene((c) => mix(c, taste([0.96, 0.98, 1.1], [1.1, 1.0, 0.76], 1.16, 1.1)(c), t)),
  ],
  /* ---------- 大草地 ---------- */
  "area.far": [
    "sky",
    (t) => {
      const n = L(1, 4.4, t),
        hill = (i: number, y: number, c: string, h: number) => {
          const g = clamp(n - i);
          return g < 0.02
            ? ""
            : P(
                `M-2 ${f(L(66, y + 5, g))}Q${14 + i * 11} ${f(L(66, y - h, g))} 36 ${f(L(66, y + 1, g))}T66 ${f(L(66, y - 1, g))}V68H-2Z`,
                c,
              );
        };
      return (
        sun(50, 13, 5.5, 3) +
        hill(4, 19, "#b9d9c4", 4) +
        hill(3, 26, "#8fc3a0", 5) +
        hill(2, 35, C.grassD, 6) +
        (n > 2.9 ? G(tree(14, 33, 13, 5.4), "translate(0 0)", clamp((n - 2.9) * 1.5)) : "") +
        hill(1, 46, C.grass, 7) +
        P("M-2 57Q20 50 40 56T66 55V68H-2Z", C.grassL) +
        tuft(13, 64, 0.8) +
        tuft(48, 65, 0.7)
      );
    },
  ],
  "area.hills": [
    "sky",
    (t) => {
      const h = L(1, 27, t);
      return (
        P(
          `M-2 47C10 47 15 ${f(47 - h * 0.8)} 25 ${f(47 - h * 0.8)}S41 47 48 ${f(47 - h * 0.15)}S60 ${f(47 - h * 0.5)} 66 ${f(47 - h * 0.45)}V68H-2Z`,
          C.grassD,
        ) +
        tree(26, 48.5 - h * 0.8, 15, 6.2) +
        P(
          `M-2 ${f(57 - h * 0.12)}C16 ${f(57 - h * 0.1)} 24 58 36 57S52 ${f(56 - h * 0.62)} 66 ${f(56 - h * 0.6)}V68H-2Z`,
          C.grass,
        ) +
        P("M-2 63Q32 58 66 63V68H-2Z", C.grassL)
      );
    },
  ],
  "area.blooms": [
    "sky",
    (t) =>
      P("M-2 24Q18 14 38 23T66 19V68H-2Z", C.grassD) +
      P("M-2 36Q22 27 44 35T66 33V68H-2Z", "#7ab25a") +
      P("M-2 50Q22 43 66 49V68H-2Z", C.grass) +
      many(L(1, 9, t), (i, _k, g) => {
        const q = [
            [15, 55, 8.5, 0],
            [46, 57, 8, 1],
            [31, 42, 5.6, 0],
            [55, 41, 5, 2],
            [9, 41, 5, 1],
            [22, 29, 3.6, 2],
            [47, 29, 3.8, 0],
            [34, 61, 7, 2],
            [35, 26, 3, 1],
          ][i],
          c = [
            {},
            { c: C.white, l: "#ffffff", d: C.whiteD },
            { c: C.sun, l: C.sunL, d: C.sunD, core: "#e8963a" },
          ][q[3]];
        return flower(q[0], q[1], q[2] * g, { elev: 58, ...c });
      }),
  ],
  "area.mass": [
    "grass",
    (t) => {
      const base = "#9cc86a",
        d = mix(base, "#3f8f6d", t * 0.95),
        l = mix(base, "#d3e07c", t);
      return inside(
        B(0, 0, 64, 64, 0, base) +
          turf(14, 16, 25, l, 2, 0.14, 19, 2) +
          turf(52, 34, 25, d, 2, 0.14, 20, 5) +
          turf(16, 58, 22, l, 2, 0.14, 13, 7) +
          [
            [10, 22, l],
            [30, 40, base],
            [52, 40, d],
            [16, 60, l],
            [46, 62, base],
            [34, 14, base],
          ]
            .map(([x, y, c]) => {
              const a = mix(String(c), C.grassX, 0.26),
                b = mix(String(c), C.grassL, 0.4);
              return tuft(+x, +y, 0.6, 1.1, [a, a, b, b, b]);
            })
            .join(""),
      );
    },
  ],
  "area.spots": [
    "sky",
    (t) => {
      const hill = (y: number, h: number, c: string) =>
          P(`M-2 ${y + 6}Q22 ${y - h} 42 ${y + 1}T66 ${y - 2}V68H-2Z`, c),
        dot = (x: number, y: number, r: number, c: string) => O(x, y, r, c, r * 0.42, t);
      return (
        hill(18, 8, C.grassD) +
        many(9, (i) => dot(4 + i * 7 + R(i) * 3, 22 + R(i + 5) * 5, 3.6, i % 2 ? "#8cc06a" : "#3c7f58")) +
        hill(32, 8, "#7ab25a") +
        many(8, (i) =>
          dot(4 + i * 8.2 + R(i + 2) * 3, 36 + R(i + 7) * 6, 4.6, i % 2 ? "#a9d070" : "#4f9358"),
        ) +
        P("M-2 51Q24 43 66 50V68H-2Z", C.grass) +
        O(14, 59, 8, C.grassL, 3.2) +
        O(35, 56, 7, C.grassD, 2.8) +
        O(54, 60, 8, C.grassL, 3.2) +
        tuft(24, 65, 0.7) +
        tuft(46, 66, 0.6)
      );
    },
  ],
  "area.sharp": [
    "sky",
    (t) => {
      const at = L(12, 58, t),
        y = 60;
      return (
        land(54, C.grass, C.grassD, 1) +
        many(6, (i, k) => {
          const x = L(6, 58, k),
            fine = clamp((at - x) / 9 + 0.5),
            h = L(35, 16, k) + (i % 2) * 3,
            w = L(12, 8.6, k);
          return (
            G(
              blade(x, y, h, w, [-5, 4, 6, -3, 4, 3][i], i % 2 ? C.grass : C.grassL),
              "translate(0 0)",
              fine,
            ) +
            G(
              P(`M${f(x - w * 0.4)} ${y}L${f(x)} ${f(y - h)}L${f(x + w * 0.4)} ${y}Z`, C.grassX),
              "translate(0 0)",
              1 - fine,
            )
          );
        }) +
        G(
          O(0, 0, 9.5, C.trunk) + O(0, 0, 7, "#d9f0ee") + S("M7 7L13 13", C.trunk, 4.4),
          `translate(${f(at)} 17) scale(.92)`,
        )
      );
    },
  ],
  /* ---------- 边缘的地形 ---------- */
  "land.bevel": ["sky", (t) => cut(L(1, 40, t), 15)],
  "land.depth": ["sky", (t) => cut(27, L(0.5, 29, t))],
  "land.corner": [
    "sky",
    (t) => {
      const r = L(3, 27, t);
      return inside(
        B(-14, 10, 66, 66, r, C.soilD) +
          B(-14, 6, 66, 66, r, C.soil) +
          clip(box(-14, 6, 66, 66, r), "") +
          B(-14, 10.5, 61.5, 66, Math.max(2, r - 3), C.grass) +
          many(5, (_, k) =>
            tuft(L(1, 41, k), 17 + (k > 0.7 ? (k - 0.7) * r * 0.9 : 0), 0.66, 1.05, [
              C.grassD,
              C.grassD,
              C.grass,
              C.grassL,
              C.grass,
            ]),
          ) +
          [
            [9, 40],
            [33, 36],
            [21, 58],
          ]
            .map(([x, y]) => tuft(x, y, 0.62, 1.1, [C.grassD, C.grassD, "#9fcb6b", C.grassL, C.grassL]))
            .join(""),
      );
    },
  ],
};
const shade = (inner: string) => inside(lawn() + G(inner, "translate(0 0)", 0.82));
const feather = (x: number, y: number, deg: number, s = 1) =>
  G(
    S("M0 0Q20 -3 40 4", INK, 2.6) +
      many(8, (_, k) => {
        const px = 4 + k * 32,
          py = -2.4 * Math.sin(k * 3) + k * 3;
        return (
          O(px + 3, py - 7, 7.4 * (1 - k * 0.35), INK, 2.1, 1, -58) +
          O(px + 3, py + 7, 7.4 * (1 - k * 0.35), INK, 2.1, 1, 58)
        );
      }),
    `translate(${x} ${y}) rotate(${deg}) scale(${s})`,
  );
export const options: Record<string, Art> = {
  "area.size=plot": [
    "sky",
    () =>
      /* 一小块草地：泥底、草面，上面立着几蓬 */
      B(7, 37, 50, 21, 9, C.soilD) +
      B(7, 34, 50, 20, 9, C.soil) +
      B(6, 31, 52, 16, 8, C.grass) +
      soft(17, 39, 21, greens, { open: 0.8 }) +
      soft(46, 40, 23, greens, { open: 0.8 }) +
      soft(31, 44, 19, greens, { open: 0.9 }) +
      stem(38, 42, 23, 1, 2.8) +
      flower(39, 19, 8, { elev: 58 }),
  ],
  "area.size=meadow": [
    "sky",
    () =>
      sun(48, 14, 6, 3) +
      P("M-2 30Q16 16 36 28T66 24V68H-2Z", C.grassX) +
      P("M-2 40Q20 30 44 38T66 36V68H-2Z", C.grassD) +
      tree(15, 38, 15, 6) +
      P("M-2 51Q24 42 66 50V68H-2Z", C.grass) +
      tuft(12, 63, 1) +
      tuft(50, 64, 0.9) +
      flower(32, 55, 6, { elev: 60 }),
  ],
  "lights.canopyStyle=soft": [
    "grass",
    () =>
      shade(
        S("M-4 -2Q26 10 52 46", INK, 3) +
          [
            [10, 5, 62, 21],
            [24, 13, -38, 20],
            [22, 13, 84, 22],
            [38, 26, -24, 20],
            [36, 25, 104, 21],
            [51, 45, 48, 19],
          ]
            .map(([x, y, a, l]) =>
              G(
                P(
                  `M0 0C${l * 0.06} ${-l * 0.42} ${l * 0.66} ${-l * 0.62} ${l} 0C${l * 0.66} ${l * 0.62} ${l * 0.06} ${l * 0.42} 0 0Z`,
                  INK,
                ),
                `translate(${x} ${y}) rotate(${a})`,
              ),
            )
            .join(""),
      ),
  ],
  "lights.canopyStyle=fine": ["grass", () => shade(feather(0, 4, 42, 1.75))],
  "look.style=plain": ["sky", () => scene()],
  "look.style=clear": ["sky", () => scene(taste([0.95, 1.04, 1.12], [1, 1.02, 1.05], 1.2, 1.12))],
  "look.style=film": ["sky", () => scene(taste([0.74, 0.98, 1.06], [1.0, 0.95, 0.8], 0.66, 1.18, -0.04))],
  "look.style=water": ["sky", () => scene(taste([1.04, 1.02, 1.1], [1.02, 1.01, 0.99], 0.72, 0.68, 0.12))],
  "look.style=sunny": ["sky", () => scene(taste([1.05, 0.96, 0.94], [1.12, 1.02, 0.74], 1.12, 1.05))],
};
