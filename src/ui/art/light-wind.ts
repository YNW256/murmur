import {
  C,
  L,
  R,
  zoom,
  clamp,
  ease,
  f,
  mix,
  many,
  P,
  S,
  O,
  B,
  G,
  spin,
  clip,
  box,
  smooth,
  land,
  inside,
  arc,
  soft,
  greens,
  verge,
  melt,
  blade,
  tuft,
  leaf,
  flower,
  tree,
  cloud,
  sun,
  ball,
  gust,
  dash,
  arrow,
  type Art,
} from "./kit";

/* ---------- 这一页自己的小零件 ---------- */
/** 影子的颜色 */
const SH = mix(C.shade, C.grassX, 0.55);
const LAWN = ["#a6cd73", "#98c367", "#b5d983"];
const n1 = (n: number) => String(Math.round(n * 10) / 10);
/** 安静的草地底：一片平色，零星几簇草，深浅只差一点，不抢前面的影子 */
export const lawn = (c = "#a9d077") =>
  B(0, 0, 64, 64, 0, c) +
  [
    [9, 27, 0.6],
    [30, 14, 0.52],
    [55, 13, 0.6],
    [57, 38, 0.56],
    [8, 47, 0.52],
    [24, 63, 0.6],
    [50, 63, 0.56],
  ]
    .map(([x, y, s]) => {
      const a = mix(c, "#7db45c", 0.55),
        b = mix(c, "#d5ea9a", 0.6);
      return tuft(x, y, s, 1.1, [a, a, b, b, b]);
    })
    .join("");
const fade = (art: string, a: number) => G(art, "translate(0 0)", a);
/** 边上长着草尖的影子。k 是草尖冒出来多少，0 就是光滑的椭圆 */
const tips = (x: number, y: number, rx: number, ry: number, k: number) =>
  O(x, y, rx, SH, ry) +
  many(6, (i, q) => {
    const u = (q - 0.5) * 1.7,
      h = [12, 17, 21, 16, 20, 13][i];
    return blade(
      x + u * rx,
      y - Math.sqrt(1 - u * u) * ry + 5,
      (h + 5) * k,
      9.6,
      (u * 7 + [-3, 2, -2, 4, 3, 4][i]) * k,
      SH,
      0,
    );
  });
/** 影子下沿：亮处的草从前面盖上来 */
const front = (x: number, y: number, rx: number, ry: number, k: number) =>
  many(5, (i, q) => {
    const u = (q - 0.5) * 1.6;
    return blade(
      x + u * rx,
      y + Math.sqrt(1 - u * u) * ry + 4,
      [13, 17, 12, 16, 14][i] * k,
      8.6,
      [-4, 2, 5, -2, 5][i] * k,
      LAWN[i % 3],
      0.1,
    );
  });
/** 一块不太圆的光斑，返回路径 */
const spot = (x: number, y: number, rx: number, ry: number, deg: number, seed: number, rough = 1) => {
  const q = (deg * Math.PI) / 180;
  return smooth(
    Array.from({ length: 8 }, (_, i): [number, number] => {
      const a = (i * Math.PI) / 4,
        k = 1 + (R(i + seed * 9) - 0.5) * 0.34 * rough,
        u = Math.cos(a) * rx * k,
        v = Math.sin(a) * ry * k;
      return [x + u * Math.cos(q) - v * Math.sin(q), y + u * Math.sin(q) + v * Math.cos(q)];
    }),
  );
};
/** 压扁的云影 */
const cloudShade = (x: number, y: number, s: number, flat = 0.5, c = SH) =>
  `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)} ${f(s * flat)})" fill="${c}"><path d="M-12.500 9A8 8 0 0 1-15-4A8 8 0 0 1-9-5.500A10 10 0 0 1 8-6A8 8 0 0 1 13 9Z"/></g>`;
/** 把一段图里的颜色全部换算一遍 */
const tint = (art: string, m: (c: string) => string) => art.replace(/#[0-9a-f]{6}/g, m);
const chan = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const hex = (p: number[]) =>
  "#" +
  p
    .map((n) =>
      Math.round(clamp(n) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
/** 一幅小风景：太阳、云、两层坡、一棵树 */
const view = () =>
  B(-2, -2, 68, 68, 0, C.sky) +
  sun(17, 18, 7.5, 3.6) +
  cloud(45, 15, 0.86) +
  P("M-2 42Q16 28 38 40T66 36V68H-2Z", C.grassL) +
  P("M-2 54Q22 42 66 50V68H-2Z", C.grass) +
  O(49, 55, 14, SH, 3, 0.75) +
  tree(43, 55, 30, 11.5);
/** 一枝叶影，返回同色的图形。v 是参差：0 叶子一样大、间隔整齐、方向一致；1 大小、角度、间隙都不同 */
export const branch = (v: number) => {
  const at = (u: number) => {
      const w = 1 - u;
      return [
        w * w * -3 + 2 * w * u * 28 + u * u * 54,
        w * w * 5 + 2 * w * u * 19 + u * u * 52,
        (Math.atan2(2 * w * 14 + 2 * u * 33, 2 * w * 31 + 2 * u * 26) * 180) / Math.PI,
      ];
    },
    size = [0.7, 1.2, 1.4, 0.62, 0.6, 1.35, 1.25, 0.7, 1.15],
    turn = [22, -16, -22, 30, 26, 18, -26, -24, 16],
    slide = [0.03, -0.03, 0.03, -0.05, -0.04, 0.05, 0.05, -0.02, 0];
  return (
    S("M-3 5Q28 19 54 52", SH, 2.8) +
    size
      .map((z, i) => {
        const end = i === 8,
          [x, y, a] = at(end ? 0.98 : 0.15 + Math.floor(i / 2) * 0.235 + slide[i] * v),
          l = 19 * L(1, z, v),
          w = l * L(0.36, 0.38 + (R(i + 6) - 0.5) * 0.14, v),
          dir = a + (end ? 0 : i % 2 ? 54 : -54) + turn[i] * v;
        return G(
          P(
            `M0 0C${f(l * 0.12)} ${f(-w)} ${f(l * 0.6)} ${f(-w * 1.12)} ${f(l)} 0C${f(l * 0.6)} ${f(w * 1.12)} ${f(l * 0.12)} ${f(w)} 0 0Z`,
            SH,
          ),
          `translate(${f(x)} ${f(y)}) rotate(${f(dir)})`,
        );
      })
      .join("")
  );
};
/** 叶缝里漏下来的亮斑。k 是长到多大 */
const gleam = (k: number, list: number[][]) =>
  k < 0.02
    ? ""
    : P(list.map(([x, y, a, b, d], i) => spot(x, y, a * k, b * k, d, i, 0.4)).join(""), "#e2f2a6");
/** 俯看的草地上几道风压出来的亮带。草叶都朝右倒，带子里的更亮、伏得更低。at 是各道的中线，w 是带宽 */
const thin = (x: number, y: number, h: number, w: number, b: number) =>
  `M${n1(x - w * 0.3)} ${n1(y)}C${n1(x - w * 0.55 + b * 0.1)} ${n1(y - h * 0.5)} ${n1(x + b * 0.55 - w * 0.5)} ${n1(y - h * 0.86)} ${n1(x + b)} ${n1(y - h)}C${n1(x + b * 0.66 + w * 0.5)} ${n1(y - h * 0.72)} ${n1(x + w * 0.55 + b * 0.18)} ${n1(y - h * 0.4)} ${n1(x + w * 0.3)} ${n1(y)}Z`;
const waves = (at: number[], w: number) => {
  const cx = (y: number) => -(y - 32) * 0.2 - 4 * Math.sin((y / 64) * Math.PI * 1.1) + 2,
    near = (x: number, y: number) =>
      Math.max(...at.map((a) => 1 - ease(Math.abs(x - a - cx(y)), w / 2 - 1.6, w / 2 + 1.6))),
    low = [C.grassD, "#68aa60", "#4c8f58"],
    high = ["#cde37e", "#e3f0a4", "#b9d66e"];
  let s = "",
    d = ["", "", ""],
    ys = [-8, 8, 24, 40, 56, 72];
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 9; i++) {
      const id = j * 9 + i;
      d[(i + j * 2) % 3] += thin(
        -9 + i * 8.6 + (j % 2) * 4 + R(id) * 2,
        8 + j * 11 + (R(id + 30) - 0.5) * 4,
        19,
        6,
        10.5,
      );
    }
  s = d.map((q, i) => P(q, low[i])).join("");
  s += at
    .filter((a) => Math.abs(a - 32) < 44 + w / 2)
    .map((a) =>
      P(
        smooth([
          ...ys.map((y): [number, number] => [a + cx(y) - w / 2 + 0.5, y]),
          ...[...ys].reverse().map((y): [number, number] => [a + cx(y) + w / 2 - Math.min(3.5, w * 0.36), y]),
        ]),
        "#a9cc66",
      ),
    )
    .join("");
  d = ["", "", ""];
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 12; i++) {
      const id = j * 12 + i,
        x = -10 + i * 6.8 + (j % 2) * 3.4 + (R(id + 11) - 0.5) * 2,
        y = 5 + j * 8 + (R(id + 47) - 0.5) * 3.6,
        g = near(x + 3, y - 3);
      if (g > 0.04) d[(id * 2 + j) % 3] += thin(x, y, (9 + R(id + 3) * 3) * g, 5.6 * g, 16 * g);
    }
  return inside(B(0, 0, 64, 64, 0, "#549658") + s + d.map((q, i) => P(q, high[i])).join(""));
};

export const art: Record<string, Art> = {
  /* ---------- 光影·常用 ---------- */
  "lights.sun": [
    "sky",
    (t) => {
      const r = L(10, 15, t),
        c = mix("#e6d9ab", C.sun, t * 1.8),
        l = mix("#f3ebcb", C.sunL, t * 1.8);
      return (
        O(32, 32, L(15, 31, t), "#fff3c4", undefined, L(0.25, 0.9, t)) +
        many(16, (i) => {
          const a = (i * 22.5 * Math.PI) / 180,
            long = i % 2 === 0,
            g = ease(t, 0.35, 1),
            p = r + 5,
            q = p + (long ? L(1, 10, t) : 6 * g);
          return !long && g < 0.02
            ? ""
            : S(
                `M${f(32 + Math.cos(a) * p)} ${f(32 + Math.sin(a) * p)}L${f(32 + Math.cos(a) * q)} ${f(32 + Math.sin(a) * q)}`,
                c,
                long ? L(3, 5, t) : 3.6 * clamp(g * 3),
              );
        }) +
        sun(32, 32, r, 0, 0, c, l)
      );
    },
  ],
  "lights.angle": [
    "sky",
    (t) => {
      const a = Math.PI * (1 - L(0.05, 0.5, t)),
        x = 41 + Math.cos(a) * 31,
        y = 48 - Math.sin(a) * 36,
        len = L(30, 7, t);
      return (
        S("M10 48A31 36 0 0 1 41 12", C.cream, 2.8, 0.9) +
        sun(x, y, 7.5, 3.2) +
        land(50, C.grass, C.grassD) +
        P(
          `M36 56C36 52.500 ${f(40 + len * 0.4)} 51.500 ${f(40 + len * 0.7)} 51.500Q${f(41 + len)} 51.500 ${f(41 + len)} 55Q${f(41 + len)} 59 ${f(40 + len * 0.7)} 59C${f(40 + len * 0.4)} 59 36 59.500 36 56Z`,
          SH,
          0.8,
        ) +
        tree(41, 56, 28, 9.8)
      );
    },
  ],
  "lights.ambient": [
    "sky",
    (t) => {
      const m = (c: string) => mix(mix(c, "#2c4f58", 0.74), c, t),
        sky = (k: number) => mix(mix("#5d8390", "#7fa2ab", k), mix("#c4e6e6", "#f6fcf6", k), t);
      return inside(
        B(0, 0, 64, 64, 0, sky(0)) +
          O(32, 60, 50, sky(0.35)) +
          O(32, 60, 38, sky(0.7)) +
          O(32, 60, 26, sky(1)) +
          cloud(13, 13, 0.74, 1, mix("#8fb0b8", "#ffffff", t), mix("#80a2ab", C.cloudD, t)) +
          cloud(54, 23, 0.68, 1, mix("#8fb0b8", "#ffffff", t), mix("#80a2ab", C.cloudD, t)) +
          tint(
            land(52, C.grass, C.grassD) + tree(33, 58, 40, 15) + tuft(10, 63, 0.7) + tuft(55, 64, 0.66),
            m,
          ),
      );
    },
  ],
  "lights.exposure": [
    "paper",
    (t) => {
      const dark = 1 - ease(t, 0, 0.42),
        white = ease(t, 0.42, 1),
        m = (c: string) => hex(chan(mix(c, "#1c2b30", dark * 0.7)).map((n) => n + (1.1 - n) * white * 0.64));
      return (
        clip(box(9.5, 9.5, 45, 45, 7), G(tint(view(), m), "translate(9.500 9.500) scale(.704)")) +
        (
          [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ] as const
        )
          .map(([i, j]) =>
            G(
              S("M4.500 16V10.500A6 6 0 0 1 10.500 4.500H16", C.ink, 3.2),
              `translate(${i * 64} ${j * 64}) scale(${1 - 2 * i} ${1 - 2 * j})`,
            ),
          )
          .join("")
      );
    },
  ],
  /* ---------- 光影·影子 ---------- */
  "lights.shadow": [
    "grass",
    (t) => inside(lawn() + O(42, 46, 20, SH, 10, L(0.05, 0.92, t))) + ball(26, 28, 18, true),
  ],
  "lights.softness": [
    "grass",
    (t) => inside(lawn() + melt(O(40, 43, 17, SH, 14), SH, t, 10, 40, 43, 17)) + ball(18, 19, 12.5, true),
  ],
  "rules.whole": [
    "grass",
    (t) => inside(lawn() + fade(tips(37, 43, 21, 13, t), 0.8) + front(37, 43, 21, 13, t)) + ball(14, 13, 11),
  ],
  "rules.crisp": [
    "grass",
    (t) =>
      inside(
        lawn() +
          melt(tips(37, 43, 21, 13, 1), SH, 1 - t, 6, 37, 40, 21, 0.8) +
          front(37, 43, 21, 13, ease(t, 0.35, 1)),
      ) + ball(14, 13, 11),
  ],
  "scene.grassShadows": [
    "grass",
    (t) => {
      /* 一蓬草和它拖在地上的影子 */
      const tuftOf = soft(23, 45, 33, greens, { open: 0.85 });
      return (
        inside(
          B(0, 0, 64, 64, 0, "#b7da84") +
            [
              [53, 17],
              [57, 36],
              [8, 60],
            ]
              .map(([x, y]) => tuft(x, y, 0.5, 1, ["#9cca6c", "#9cca6c", "#a5d074", "#a5d074", "#9cca6c"]))
              .join("") +
            G(
              tuftOf.replace(/#[0-9a-f]{6}/g, SH),
              `matrix(1 0 -.8 ${f(-0.62 * ease(t))} 36 ${f(45 + 28 * ease(t))})`,
              0.8 * ease(t, 0, 0.3),
            ),
        ) +
        tuftOf +
        tuft(13, 48, 0.5, 1.1) +
        tuft(34, 48, 0.5, 1.1)
      );
    },
  ],
  /* ---------- 光影·树荫 ---------- */
  "lights.canopy": [
    "sky",
    (t) => {
      const k = ease(t);
      return (
        land(40, C.grass, C.grass, 2) +
        fade(
          zoom(
            O(32, 54, 26, SH, 7.6) +
              many(16, (i) => {
                const a = (i / 16) * Math.PI * 2 + 0.12,
                  r = 4.6 + R(i + 4) * 1.8;
                return O(32 + Math.cos(a) * 24.5, 54 + Math.sin(a) * 6.6, r, SH, r * 0.56);
              }),
            k,
            32,
            55,
          ),
          0.9,
        ) +
        zoom(
          P(
            spot(14, 52, 3, 1.4, -8, 1) +
              spot(21.5, 58, 4, 1.7, 6, 2) +
              spot(43, 58.5, 2.6, 1.2, -6, 3) +
              spot(49, 53, 4.2, 1.7, 8, 4) +
              spot(40, 50, 2.2, 1, 0, 5),
            C.grassL,
          ),
          k,
          32,
          55,
        ) +
        tree(32, 55, 53, 22)
      );
    },
  ],
  "lights.canopySoftness": ["grass", (t) => inside(lawn() + melt(branch(0.3), SH, t, 4.6, 30, 28, 16, 0.84))],
  "lights.canopySway": [
    "sky",
    (t) => {
      const a = L(0, 18, t),
        one = tree(32, 61, 47, 16.5);
      return (
        G(spin(one, -a, 32, 61), "translate(0 0)", 0.4 * ease(t, 0, 0.3)) +
        spin(one, a, 32, 61) +
        land(57, C.grass, C.grassD)
      );
    },
  ],
  "lights.canopySpeed": [
    "sky",
    (t) =>
      inside(B(0, 0, 64, 64, 0, C.skyD)) +
      many(L(0, 3, t), (i, _, g) =>
        [-1, 1]
          .map((s) => {
            const x = 32 + s * (22 + i * 4.6),
              h = (7 + i * 3.5) * g;
            return S(
              `M${f(x - s * 2)} ${f(26 - h)}Q${f(x + s * 1.5)} 26 ${f(x - s * 2)} ${f(26 + h)}`,
              C.cream,
              2.8 * clamp(g * 2),
            );
          })
          .join(""),
      ) +
      tree(32, 61, 47, 16) +
      land(57, C.grass, C.grassD),
  ],
  "lights.canopyFlutter": [
    "grass",
    (t) =>
      inside(
        lawn() +
          gleam(ease(t), [
            [50, 13, 8, 5.5, 20],
            [13, 42, 6.5, 4.6, -30],
            [31, 55, 5, 3.4, 10],
            [57, 36, 3.6, 2.8, 0],
          ]) +
          fade(branch(t), 0.84),
      ),
  ],
  /* ---------- 光影·云影 ---------- */
  "lights.clouds": [
    "sky",
    (t) => {
      const x = L(-26, 28, ease(t));
      return (
        sun(L(32, 47, t), L(23, 14, t), L(11.5, 8.5, t), 4) +
        land(47, C.grass, C.grassD) +
        O(x, 54.5, 22, SH, 5, 0.8) +
        cloud(x, 28, 1.4)
      );
    },
  ],
  "lights.cloudOpacity": [
    "sky",
    (t) =>
      land(33, C.grass, C.grass, 2) +
      tuft(8, 45, 0.5) +
      tuft(57, 46, 0.5) +
      G(cloudShade(32, 50, 1.55, 0.6), "translate(0 0)", L(0.06, 0.95, t)) +
      cloud(32, 17, 1.3),
  ],
  "lights.cloudScale": [
    "sky",
    (t) => {
      const s = L(0.5, 1.8, t);
      return (
        land(47, C.grass, C.grassD) + O(32, 55, 16 * s, SH, 2.2 + 2.2 * s, 0.85) + cloud(32, L(28, 25, t), s)
      );
    },
  ],
  "lights.cloudCoverage": [
    "sky",
    (t) => {
      const n = L(1, 5.6, t),
        back = (x: number, y: number, s: number, g: number) => cloud(x, y, s * g, 1, "#ecf3ee", "#c6dcda");
      const g = (i: number) => ease(clamp(n - i));
      return (
        sun(33, 22, 11, 5 * (1 - g(4))) +
        back(53, 13, 0.85, g(3)) +
        back(9, 18, 0.9, g(2)) +
        land(54, C.grass, mix(C.grassD, C.grassX, t * 0.6)) +
        O(32, 58.5, 32 * ease(t, 0, 0.8), SH, 4.4 * ease(t, 0, 0.5), 0.75) +
        cloud(10, 42, 0.8 * g(0)) +
        cloud(55, 38, 0.85 * g(1)) +
        cloud(32, 29, 1.3 * g(4))
      );
    },
  ],
  "lights.cloudSoftness": [
    "grass",
    (t) => inside(lawn() + melt(cloudShade(34, 41, 1.4, 1), SH, t, 8, 34, 41, 18)) + cloud(17, 11, 0.85),
  ],
  "lights.cloudSpeed": [
    "sky",
    (t) => {
      const x = L(32, 42, t);
      return (
        many(L(0, 3, t), (i, _, g) => {
          const len = L(12, 30, t) * [1, 0.8, 0.7][i] * g,
            end = x - [26, 23, 17][i];
          return dash(end - len, [32, 42, 22][i], len, 4.6 * clamp(g * 3), "#93c4c9");
        }) + cloud(x, 32, 1.36)
      );
    },
  ],
  "lights.cloudDirection": [
    "sky",
    (_t, v) => {
      const a = (v * Math.PI) / 180,
        x = Math.cos(a),
        y = Math.sin(a);
      return cloud(32 - x * 12, 33 - y * 13, 0.98) + arrow(32 + x * 18.5, 32 + y * 17, 23, v, C.sunD, 5);
    },
  ],
  "lights.cloudPosition": [
    "sky",
    (t) => {
      const x = L(15, 49, t);
      return (
        many(6, (_i, k) => O(L(5, 59, k), 27, 2, "#93c4c9")) +
        land(46, C.grass, C.grassD) +
        O(x, 55, 18, SH, 4.8, 0.85) +
        cloud(x, 24, 1.15)
      );
    },
  ],
  /* ---------- 风 ---------- */
  "settings.wind": [
    "sky",
    (t) =>
      gust(L(-24, 6, ease(t)), 16, L(14, 34, t), 4.6, C.cream) +
      /* 起风了：整排草一起弯过去，叶尖朝右 */
      many(5, (i, k) =>
        arc(
          L(L(5, -3, t), L(58, 47, t), k),
          68,
          [42, 50, 44, 52, 43][i],
          10,
          L([-5, 2, -3, 4, 6][i], 16, t),
          L([-12, 6, -8, 12, 18][i], 74, t),
          i % 2 ? C.grassD : C.grassX,
        ),
      ) +
      many(5, (i, k) =>
        arc(
          L(L(10, 0, t), L(54, 54, t), k),
          69,
          [30, 26, 33, 27, 31][i],
          9.6,
          L([4, -5, 3, 6, -3][i], 14, t),
          L([12, -10, 8, 16, -8][i], 66, t),
          i % 2 ? C.grass : C.grassL,
        ),
      ),
  ],
  "settings.windGust": [
    "grass",
    (t) =>
      many(L(1, 3, t), (i, _, g) =>
        gust(8, [31, 16, 46][i], [27, 36, 17][i] * L(0.9, 1, t) * g, 4.8, C.cream, clamp(g * 3)),
      ) + verge(6, 68, 17, 9.6, [C.grassD, C.grassL, C.grass], L(2, 10, t), 0, 1, 57),
  ],
  "settings.windSpeed": [
    "sky",
    (t) =>
      many(L(0.4, 3, t), (i, _, g) => {
        const len = [21, 15, 27][i] * L(0.6, 1.1, t) * g;
        return dash([30, 23, 36][i] - len, [26, 36, 16][i], len, 4.2 * clamp(g * 3), C.cream);
      }) +
      /* 一道草浪：浪头那几片最高、弯得最多 */
      many(7, (i, k) => {
        const q = Math.exp(-(((k - 0.6) / 0.2) ** 2));
        return arc(
          L(-3, 58, k),
          68,
          24 + 26 * q + (i % 2) * 3,
          10,
          L(2, 10, q),
          L(16, 62, q),
          mix(C.grassD, C.grass, q),
        );
      }) +
      many(6, (i, k) => {
        const q = Math.exp(-(((k - 0.58) / 0.2) ** 2));
        return arc(
          L(1, 55, k),
          69,
          17 + 20 * q + (i % 2) * 3,
          9.6,
          L(2, 10, q),
          L(18, 60, q),
          mix(C.grass, C.grassL, q),
        );
      }),
  ],
  "settings.windDirection": [
    "grass",
    (_t, v) =>
      O(33, 34.5, 27, C.grassD) +
      O(32, 32, 27, C.creamD) +
      O(32, 32, 22.5, C.cream) +
      many(4, (i) => spin(S("M32 12.500V14.500", C.soilD, 3), i * 90)) +
      spin(
        P("M32 23.500L53 32H32Z", C.pink) +
          P("M32 40.500L53 32H32Z", C.pinkD) +
          P("M32 23.500L15 32H32Z", C.creamD) +
          P("M32 40.500L15 32H32Z", "#cdbf9c"),
        v,
      ) +
      O(32, 32, 3.4, C.cream),
  ],
  "settings.windLength": [
    "grass",
    (t) => {
      const g = L(18, 46, t);
      return waves(
        [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => 32 + i * g),
        9,
      );
    },
  ],
  "settings.windWidth": ["grass", (t) => waves([31], L(6, 42, t))],
  "settings.windTurbulence": [
    "sky",
    (t) =>
      S(smoothLine(t), C.cream, 4.6) +
      many(5, (i, k) =>
        arc(
          L(L(3, 5, t), L(57, 60, t), k),
          68,
          [40, 36, 42, 37, 40][i],
          10,
          L(6, [-12, 14, -4, 16, -14][i], t),
          L(30, [-52, 48, -20, 58, -46][i], t),
          i % 2 ? C.grassD : C.grassX,
        ),
      ) +
      many(5, (i, k) =>
        arc(
          L(L(-2, 1, t), L(56, 61, t), k),
          69,
          [25, 28, 24, 28, 25][i],
          9.6,
          L(5, [12, -14, 8, -12, 10][i], t),
          L(28, [44, -50, 36, -44, 34][i], t),
          i % 2 ? C.grass : C.grassL,
        ),
      ),
  ],
  "plants.windResponse": [
    "sky",
    (t) => {
      const b = L(0, 21, t),
        h = L(37, 30, t),
        x = L(41, 26, t);
      return (
        gust(4, 17, 16, 4.6, C.cream) +
        land(57, C.grass, C.grassD) +
        S(`M${f(x)} 60Q${f(x)} ${f(60 - h * 0.62)} ${f(x + b)} ${f(60 - h)}`, C.grassD, 3.8) +
        leaf(x, 58, 15, 5.2, L(-30, -14, t)) +
        leaf(x, 58, 15, 5.2, L(-150, -128, t), C.grassD, C.grassX) +
        G(
          flower(0, 0, 15, { elev: 62, cup: 0.15 }),
          `translate(${f(x + b)} ${f(60 - h)}) rotate(${f(L(0, 42, t))})`,
        )
      );
    },
  ],
};
/** 风线：从平直到乱抖 */
function smoothLine(t: number) {
  return (
    `M6 14` + [0, 1, 2, 3].map((i) => `q6.500 ${f((i % 2 ? 1 : -1) * [9, 16, 12, 18][i] * t)} 13 0`).join("")
  );
}
/* 一大片那个开关，图和一小块的一样 */
art["lights.canopyWide"] = art["lights.canopy"];
