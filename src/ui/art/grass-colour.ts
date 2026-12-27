import {
  C,
  tones,
  L,
  R,
  ease,
  clamp,
  mix,
  hsl,
  many,
  f,
  P,
  S,
  O,
  clip,
  smooth,
  land,
  grain,
  turf,
  inside,
  shadow,
  arc,
  bladePath,
  greens,
  under,
  soft,
  type Four,
  G,
  tuft,
  leaf,
  kinds,
  plant,
  tree,
  cloud,
  sun,
  type Art,
} from "./kit";

/* ---------- 这两页自己的小工具 ---------- */
/** 草叶，暗半边用指定的颜色（调色时暗面也要跟着变） */
const leafy = (x: number, y: number, h: number, w: number, b: number, c: string, d: string, root = 0.62) => {
  if (h < 0.6) return "";
  const [whole, half] = bladePath(x, y, h, Math.min(w * 1.04, h * 0.5), b, root);
  return P(whole, c) + P(half, d);
};
/** 靠近左右两边时草矮下去，免得被画框竖着切断 */
const rim = (x: number, low = 0.35) => L(low, 1, ease(Math.min(x, 64 - x), -1, 10));
const toHsl = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
    a = Math.max(r, g, b),
    z = Math.min(r, g, b),
    l = (a + z) / 2,
    q = a - z;
  return [
    q ? 60 * (a === r ? ((g - b) / q + 6) % 6 : a === g ? (b - r) / q + 2 : (r - g) / q + 4) : 0,
    q ? q / (1 - Math.abs(2 * l - 1)) : 0,
    l,
  ];
};
/** 和画面里的偏色同一个算法：转色相、乘鲜艳、加明暗 */
const shift = (hex: string, dh = 0, ks = 1, dl = 0) => {
  const [h, s, l] = toHsl(hex);
  return hsl(h + dh, Math.min(100, s * ks * 100), clamp(l + dl, 0.04, 0.97) * 100);
};
const recolor = (svg: string, fn: (hex: string) => string) => svg.replace(/#[0-9a-f]{6}/gi, fn);
const dye = (c: Four, fn: (hex: string) => string) => c.map(fn) as Four;

/** 前面压一道土，把草根埋住 */
const dirt = (y = 59) => land(y, "#e3b888", C.soilD, 1.6);
/** 色相：头顶一道弧，七个圆点就是拖到那儿会变成的颜色，现在这一格最大 */
const dots = (t: number, colour: (k: number) => string, n = 7) =>
  many(n, (i, k) => {
    const a = L(186, 354, k) * (Math.PI / 180),
      near = clamp(1 - Math.abs(t * (n - 1) - i));
    return O(
      32 + Math.cos(a) * 25,
      32.5 + Math.sin(a) * 25.5,
      3.1 + 2.5 * near * near * (3 - 2 * near),
      colour(k),
    );
  });
/** 饱和度：身后一个同样鲜艳的圆 */
const disc = (c: string) => O(32, 33, 28, c);
/** 鲜艳过了头会刺眼，图上收着一点 */
const vivid = (v: number) => (v < 1 ? v : 1 + (v - 1) * 0.36);
/** 亮度：从夜到昼。弯月慢慢变圆，再长出光芒变成太阳，天色跟着亮 */
const day = (t: number, x: number, y: number, k = 1, dir = 1) => {
  const sky0 = mix("#64848f", tones.sky, ease(t, 0, 0.5)),
    r = L(8, 9.5, t) * k,
    warm = ease(t, 0.18, 0.5),
    g = Math.pow(clamp((t - 0.28) / 0.72), 0.6),
    away = L(0.5, 2.12, ease(t, 0, 0.24)) * r,
    p = r + 3.2,
    disc = `M${f(x - r - 0.3)} ${y}a${f(r + 0.3)} ${f(r + 0.3)} 0 1 0 ${f(2 * r + 0.6)} 0a${f(r + 0.3)} ${f(r + 0.3)} 0 1 0 ${f(-2 * r - 0.6)} 0Z`;
  return (
    inside(P("M0 0H64V64H0Z", sky0)) +
    (g > 0.01
      ? many(8, (i) => {
          const a = (i * Math.PI) / 4;
          return S(
            `M${f(x + Math.cos(a) * p)} ${f(y + Math.sin(a) * p)}L${f(x + Math.cos(a) * (p + 5.2 * k * g))} ${f(y + Math.sin(a) * (p + 5.2 * k * g))}`,
            C.sun,
            3.3 * Math.min(1, g * 1.5),
          );
        })
      : "") +
    O(x, y, r, mix("#f4f0d2", C.sun, warm)) +
    O(x - r * 0.22, y - r * 0.24, r * 0.6, C.sunL, r * 0.56, 0.8 * warm) +
    (t < 0.24 ? clip(disc, O(x + away * 0.86 * dir, y - away * 0.5, r * 1.02, sky0)) : "")
  );
};
/** 一捧土，顶上一棵小苗（苗不跟着变） */
const heap = (g: (hex: string) => string) => {
  const [a, l, d, x] = [C.soil, C.soilL, C.soilD, C.soilX].map(g),
    body = smooth(
      [
        [1, 62],
        [3, 54],
        [9, 50],
        [11, 44],
        [17, 41],
        [20, 34],
        [27, 31],
        [33, 28],
        [40, 31],
        [45, 34],
        [47, 41],
        [54, 44],
        [56, 51],
        [62, 55],
        [63, 62],
        [32, 68],
      ],
      0.2,
    );
  return (
    leaf(32.5, 26, 18, 6.4, -38) +
    leaf(32.5, 26, 18, 6.4, -144, C.grassL, C.grass) +
    S("M32.500 34V25", C.grassD, 3.2) +
    P(body, a) +
    clip(
      body,
      P("M41 24C41 35 49 43 47 52C46 58 50 62 50 68H70V24Z", d, 0.8) +
        P(
          smooth([
            [14, 45],
            [20, 37],
            [27, 33],
            [35, 31],
            [37, 34],
            [29, 38],
            [25, 45],
            [16, 50],
          ]),
          l,
        ) +
        [
          [31, 47, 4, -18],
          [22, 56, 4.4, -12],
          [39, 57, 3.6, 8],
        ]
          .map(([X, Y, r, q]) => O(X, Y, r, x, r * 0.5, 0.55, q))
          .join("") +
        O(53, 53, 3.4, x, 1.8, 0.6, 14),
    ) +
    O(5, 59.5, 3.2, l, 2.6) +
    O(58.5, 60, 3.4, d, 2.7) +
    O(13, 61.5, 2.4, d, 2)
  );
};
/** 一整片草的天际线：两层，叶子宽、参差、有几片明显歪出去。hf 给出 x 处的高度，crest 是 0–1 的“在不在坡顶” */
const field = (n: number, w: number, hf: (x: number) => number, crest: (x: number) => number) =>
  many(n, (i, k) => {
    const x = L(3, 61, k);
    return leafy(
      x,
      68,
      (hf(x) + 7 + (R(i + 3) - 0.5) * 4) * rim(x, 0.62),
      w,
      [-5, 2, 5, -3, 4, -5, 2, 5][i % 8],
      mix(C.grassX, C.grassD, 0.3 + crest(x) * 0.7),
      mix(C.grassX, C.grassD, crest(x) * 0.5),
    );
  }) +
  many(n - 1, (i, k) => {
    const x = L(7, 57, k),
      c = crest(x);
    return leafy(
      x,
      69,
      (hf(x) - 5 + (R(i + 5) - 0.5) * 4) * rim(x, 0.62),
      w,
      [3, -4, 2, 5, -4, 4, -2, 5][i % 8],
      mix(C.grassD, C.grassL, 0.3 + c * 0.7),
      mix(C.grassX, C.grass, 0.35 + c * 0.65),
    );
  });

/** 疏密：一片一片长出来的先后，[横向, 前后] */
const DENSE = [
  [17, 1],
  [46, 1],
  [31, 2],
  [58, 0],
  [6, 2],
  [24, 0],
  [41, 0],
  [53, 2],
  [19, 2],
  [9, 0],
  [32, 1],
  [42, 2],
  [59, 1],
  [6, 1],
];
/** 真实的“亮度”：在线性空间里整体乘一个倍数 */
const bright = (hex: string, v: number) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(srgb(clamp(lin(parseInt(hex.slice(i, i + 2), 16) / 255) * v)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
/** 一高一低两个坡，两头落下去 */
const wave = (x: number) =>
  1.9 * Math.exp(-(((x - 21) / 10) ** 2)) + 1.25 * Math.exp(-(((x - 52) / 7) ** 2)) - 0.85;
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)),
  srgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const grade = (sat: number, con: number) => (hex: string) => {
  const p = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)),
    y = p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722;
  return (
    "#" +
    p
      .map((n) =>
        Math.round(srgb(clamp((clamp(L(y, n, sat)) - 0.18) * con + 0.18)) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
const sky = (c: string) => P("M0 0H64V64H0Z", c);

/** 一片草叶，叶尖染一截亮的，根上压一截暗的；交界是往下垂的弧，像颜料顺着叶子流下来。
 *  讲“叶尖亮不亮、上下一不一样”的时候用 */
const glint = (
  x: number,
  y: number,
  h: number,
  w: number,
  b: number,
  c: string,
  low: string,
  top: string,
) => {
  const [whole, half] = bladePath(x, y, h, w * 1.04, b),
    /* s 以上全染成 q：中间垂得低，两边高 */
    dip = (s: number, sag: number, q: string) => {
      const at = (k: number): [number, number] => [x + b * k * k, y - h * k],
        [mx, my] = at(s - sag),
        [ex, ey] = at(s + sag);
      return P(
        `M${f(ex - w)} ${f(ey)}C${f(mx - w * 0.3)} ${f(ey)} ${f(mx - w * 0.34)} ${f(my)} ${f(mx)} ${f(my)}S${f(mx + w * 0.3)} ${f(ey)} ${f(ex + w)} ${f(ey)}L${f(x + b + w * 2)} -20H${f(x + b - w * 2)}Z`,
        q,
      );
    };
  return P(whole, low) + clip(whole, dip(0.36, 0.09, c) + dip(0.72, 0.1, top)) + P(half, C.grassX, 0.18);
};
/** 太阳在左上，一蓬草迎着它散开。每片一个颜色，lit 是它朝着太阳多少（-1–1） */
const sunny = (paint: (lit: number) => string) =>
  [
    [-1, 0.7, -70],
    [1, 0.72, 74],
    [-0.66, 0.92, -46],
    [0.7, 0.92, 54],
    [-0.32, 1.06, -20],
    [0.36, 1.04, 32],
    [0.02, 1.14, 6],
  ]
    .map(([u, len, a]) => {
      const c = paint(-u);
      return arc(33 + u * 15, 67, len * 46, 11, a * 0.2, a, c, mix(c, C.grassX, 0.22), 0.7);
    })
    .join("");
/** 三片大草叶，中间高两边弯。只看叶子颜色的时候用 */
const trio = (g: (hex: string) => string) =>
  arc(24, 62, 38, 11, -6, -62, g(C.grass), g(under(greens, 1)), 0.7) +
  arc(41, 62, 36, 11, 8, 66, g(C.grass), g(under(greens, 1)), 0.7) +
  arc(32, 63, 50, 12, -2, 16, g(C.grassL), g(under(greens, 0)), 0.7);
export const art: Record<string, Art> = {
  /* ========== 草 ========== */
  "settings.height": [
    "sky",
    (t) =>
      land(54) +
      soft(31.5, 59, L(40, 47, t), greens, { tall: L(0.3, 1.08, t), open: L(1.15, 1, t) }) +
      dirt(58),
  ],
  "settings.density": [
    "sky",
    (t) => {
      const n = L(2, 14, Math.pow(t, 1.25));
      return (
        land(46) +
        DENSE.map(([x, r], i) => ({ x, r, i, g: clamp(n - i) }))
          .filter((q) => q.g > 0)
          .sort((a, b) => a.r - b.r || a.i - b.i)
          .map(({ x, r, i, g }) =>
            leafy(
              x,
              [54, 60, 67][r],
              [44, 43, 42][r] * (0.86 + R(i + 2) * 0.28) * g,
              9.6 * Math.sqrt(g),
              [6, -7, 3, 7, -5, -8, 9, 5, -9, -5, 6, 8, 5, -4][i],
              greens[2 - r],
              under(greens, 2 - r),
            ),
          )
          .join("")
      );
    },
  ],
  "settings.width": [
    "sky",
    (t) => {
      const w = L(3.6, 17, t);
      return (
        leafy(L(12, 14, t), 69, 48, w, L(-8, -7, t), C.grassD, under(greens, 2)) +
        leafy(L(50, 49, t), 69, 44, w, L(9, 8, t), C.grassD, under(greens, 2)) +
        leafy(31, 69, 63, w, 5, C.grassL, under(greens, 0))
      );
    },
  ],
  "settings.heightPatchStrength": [
    "sky",
    (t) =>
      field(
        9,
        10.4,
        (x) => 30 + (wave(x) * 22 + 1) * t,
        (x) => L(0.55, clamp(wave(x) * 0.6 + 0.5), t),
      ),
  ],
  "plant.amount": [
    "sky",
    (t) => {
      /* 三棵，每棵五片：散着的时候一片一片挨着排，分了组就各自拢成一蓬 */
      const own = [
          [12, 1.02, 1],
          [33, 0.58, 2],
          [53, 0.84, 0],
        ] as const,
        fan = [
          [-1, 0.72],
          [1, 0.76],
          [-0.5, 0.95],
          [0.5, 1],
          [0, 0.68],
        ],
        e = ease(t);
      return [0, 1, 2, 3, 4]
        .map((j) =>
          own
            .map(([cx, h, i], g) => {
              const [u, q] = fan[j],
                k = ((j * 3 + g * 5) % 15) / 14,
                x = L(4, 60, k),
                plain = mix(C.grass, C.grassD, R(j * 3 + g) * 0.7),
                c = mix(plain, greens[i], e),
                d = mix(mix(plain, C.grassX, 0.3), under(greens, i), e);
              return leafy(
                L(x, cx + u * 6.5, e),
                67.5,
                L(34 + R(j + g * 7) * 12, 54 * h * q, e) * rim(L(x, cx + u * 6.5, e), 0.7),
                9.2,
                L((R(j * 5 + g) - 0.5) * 14, u * 10, e),
                c,
                d,
              );
            })
            .join(""),
        )
        .join("");
    },
  ],
  "plant.size": [
    "sky",
    (t) => {
      /* 一棵占多大地方：片数不变，根和叶尖一起摊开，隔壁几棵被挤出画面 */
      const W = L(15, 60, Math.pow(t, 1.2)),
        k = W / 60;
      return [-2, 2, -1, 1, 0]
        .filter((j) => Math.abs(j) * W < 34 + W / 2)
        .map((j) => {
          const c: Four =
              j % 2
                ? [C.grassD, C.grassD, mix(C.grassD, C.grassX, 0.5), C.grassX]
                : [C.grassL, C.grassL, C.grass, C.grass],
            x = 32 + j * W;
          return [
            [-0.42, 0.62, -58, 3],
            [0.42, 0.66, 64, 3],
            [-0.24, 0.86, -26, 2],
            [0.25, 0.9, 40, 2],
            [0, 1, 14, 1],
            [-0.3, 0.46, -44, 0],
            [0.3, 0.44, 52, 0],
          ]
            .map(([dx, len, a, i]) =>
              arc(
                x + dx * W * 0.86,
                68,
                len * L(43, 60, t) * (j % 2 ? 0.86 : 1) * L(1, 0.86, k * Math.abs(dx)),
                L(7, 13, t),
                a * 0.12 * k,
                a * L(0.16, 1, k),
                c[i],
                mix(c[i], C.grassX, 0.26),
                0.74,
              ),
            )
            .join("");
        })
        .join("");
    },
  ],
  "plant.height": [
    "sky",
    (t) =>
      land(54) +
      soft(
        14,
        60,
        29,
        dye(greens, (c) => mix(c, C.grassX, 0.18)),
        { tall: L(0.98, 1.72, t), open: 0.72, wide: 1.3 },
      ) +
      soft(
        51,
        60,
        29,
        dye(greens, (c) => mix(c, C.grassX, 0.18)),
        { tall: L(0.98, 1.3, t), open: 0.72, wide: 1.25 },
      ) +
      soft(32.5, 61, 29, greens, { tall: L(0.98, 0.42, t), open: 0.85, wide: 1.25 }) +
      dirt(59),
  ],
  "plant.mix": [
    "sky",
    (t) => {
      /* 左边一棵浅的、右边一棵深的，各七片：先各站各的，后来你中有我 */
      const n = 7,
        e = ease(t),
        all: { z: number; s: string }[] = [];
      for (const side of [-1, 1])
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1),
            lit = side < 0,
            x = 32 + side * (L(27, 4.5, k) - e * k * 24),
            c = lit ? (i % 2 ? C.grassL : mix(C.grassL, C.grass, 0.45)) : i % 2 ? C.grassD : C.grassX;
          all.push({
            z: i < 2 ? 0 : ((i * 5 + (lit ? 0 : 3)) % 7) + 1,
            s: leafy(
              x,
              68,
              (45 + R(i + (lit ? 0 : 20)) * 15) * rim(x, 0.75),
              9.6,
              -side * (k * 13 * e - (1 - k) * 5 + (R(i + 50) - 0.5) * 6),
              c,
              mix(c, lit ? C.grassD : "#1f3a3a", 0.26),
            ),
          });
        }
      return all
        .sort((a, b) => a.z - b.z)
        .map((q) => q.s)
        .join("");
    },
  ],
  "settings.heightPatchScale": [
    "sky",
    (t) => {
      /* 一个个小坡变成一个大坡：坡有多宽 */
      const T = 20 * Math.pow(5.6, t),
        mid = L(32, 27, t),
        crest = (x: number) => Math.cos(((x - mid) / T) * Math.PI * 2) * 0.5 + 0.5;
      return (
        [
          [10, 0, 2, 3],
          [9, 13, 0, 1],
        ] as const
      )
        .map(([n, low, hi, lo]) =>
          many(n, (i, k) => {
            const x = L(low ? 5.5 : 2, low ? 58.5 : 62, k),
              q = crest(x);
            return leafy(
              x,
              68,
              (18 + q * 36) * rim(x, 0.75) - low * (0.45 + 0.55 * q) + (R(i + low) - 0.5) * 4 * t,
              9.8,
              [2, -4, 5, -2, 6, -5, 3, 6, -3, 4][i] * L(0.5, 1, t),
              mix(greens[lo], greens[hi], q),
              mix(under(greens, lo), under(greens, hi), q),
            );
          }),
        )
        .join("");
    },
  ],
  "settings.heightRandom": [
    "sky",
    (t) =>
      [15, -20, 24, -10, -26, 20]
        .map((d, i) =>
          leafy(
            7 + i * 10,
            68,
            41 + d * t,
            10,
            [-4, 3, 5, -5, 3, 6][i],
            greens[[1, 2, 0, 2, 1, 0][i]],
            under(greens, [1, 2, 0, 2, 1, 0][i]),
          ),
        )
        .join(""),
  ],
  "settings.bend": [
    "sky",
    (t) =>
      arc(L(17, 9, t), 68, L(50, 35, t), 9.6, -2, L(3, 104, t), C.grassX, under(greens, 3)) +
      arc(L(46, 34, t), 68, 47, 9.6, 0, L(4, 128, t), C.grassD, under(greens, 2)) +
      arc(L(31, 18, t), 69, L(62, 72, t), 12, 0, L(5, 146, t), C.grassL, under(greens, 0)),
  ],
  "settings.rootWidth": [
    "sky",
    (t) => {
      const r = L(0.1, 1.05, t);
      return (
        land(48) +
        leafy(12, 57, 40, 11, -7, C.grassD, under(greens, 2), r) +
        leafy(52, 57, 36, 11, 8, C.grassD, under(greens, 2), r) +
        leafy(31, 59, 59, 15, 4, C.grassL, under(greens, 0), r) +
        land(56, C.soilD, C.soilX, 2)
      );
    },
  ],
  "settings.edgeWidth": [
    "soil",
    (t) => {
      const e = L(33, 53, t),
        w = L(2, 45, t);
      return inside(
        grain(6, 0.9, 0.9, 2, 4, 3, 56, 34) +
          P(`M-2 ${f(e + 1.5)}Q14 ${f(e - 1.5)} 32 ${f(e + 0.5)}T66 ${f(e)}V66H-2Z`, C.grass) +
          Array.from({ length: 13 }, (_, i) => ({
            x: i < 6 ? 4 + i * 11.2 : 9 + ((i * 0.618 + 0.07) % 1) * 46,
            u: i < 6 ? R(i + 3) * 0.2 : 0.2 + ((i - 6) / 6) * 0.8,
          }))
            .map(({ x, u }) => ({ x, y: e + 5 - u * w, s: 1 - u * 0.38 * t }))
            .concat(
              [
                [10, 55],
                [32, 59],
                [54, 54],
              ].map(([x, y]) => ({ x, y: y + 13 * t, s: 0.95 })),
            )
            .sort((a, b) => a.y - b.y)
            .map(({ x, y, s }) => tuft(x, y, s, 1))
            .join(""),
      );
    },
  ],
  "settings.spread": [
    "sky",
    (t) =>
      land(54) +
      soft(32, 60, L(46, 42, t), greens, {
        open: L(0.12, 1.75, t),
        tall: L(1.05, 1.02, t),
        wide: L(0.95, 1.05, t),
      }) +
      dirt(60),
  ],
  "settings.strays": [
    "soil",
    (t) =>
      inside(
        grain(10, 1, 1, 5, 2, 20, 60, 42) +
          turf(32, -14, 50, C.grass, 1.6, 0.02, 33) +
          many(9, (i, k) => tuft(L(1, 63, k), 20 + (i % 2) * 2, 0.62)) +
          [
            [20, 41, 1],
            [46, 50, 1.05],
            [51, 34, 0.8],
            [9, 58, 0.9],
            [31, 61, 0.95],
            [34, 36, 0.75],
            [8, 37, 0.75],
            [53, 63, 0.8],
          ]
            .map(([x, y, s], i) => ({ x, y, s: s * ease(clamp(t * 8.4 - i)) }))
            .sort((a, b) => a.y - b.y)
            .map((q) =>
              q.s > 0.05
                ? shadow(q.x + 1, q.y, 6 * q.s, 0.22, 1.8 * q.s, C.soilX) + tuft(q.x, q.y, q.s * 0.72, 1.3)
                : "",
            )
            .join(""),
      ),
  ],

  /* ========== 颜色 ========== */
  "settings.colorVariation": [
    "sky",
    (t) =>
      inside(
        P("M0 20Q32 14 64 20V64H0Z", C.grassD) +
          many(4, (r) =>
            many(8, (i, k) => {
              const x = L(-1, 65, k) + (r % 2 ? 4 : 0),
                y = 30 + r * 13,
                p = clamp(2.1 * Math.sin(x * 0.098 + r * 0.7 - 0.6), -1, 1) * t,
                c = p > 0 ? mix(C.grass, "#dcea86", p) : mix(C.grass, C.grassX, -p);
              return leafy(
                x,
                y,
                (22 + R(i + r * 13) * 8) * (r ? 1 : rim(x, 0.5)),
                10,
                (R(i * 3 + r) - 0.4) * 13,
                c,
                mix(c, p < 0 ? "#1c4a45" : C.grassX, p < 0 ? 0.3 - p * 0.12 : 0.3),
              );
            }),
          ),
      ),
  ],
  /* 一片片分得清的叶子，慢慢收成一整片 */
  "settings.merge": [
    "sky",
    (t) =>
      inside(
        P("M0 20Q32 14 64 20V64H0Z", mix(C.grassD, C.grass, t)) +
          many(4, (r) =>
            many(8, (i, k) => {
              const x = L(-1, 65, k) + (r % 2 ? 4 : 0),
                p = Math.sin(x * 0.075 + r * 0.5 - 0.9),
                area = p > 0 ? mix(C.grass, "#dcea86", p * 0.62) : mix(C.grass, C.grassD, -p * 0.8),
                own = mix(
                  ["#35735a", "#dde887", "#579a5b", "#b5d66a", "#2f6a58"][(i * 3 + r * 2) % 5],
                  area,
                  L(0.35, 1, t),
                );
              return leafy(
                x,
                30 + r * 13,
                (22 + R(i + r * 13) * 8) * (r ? 1 : rim(x, 0.5)),
                10,
                (R(i * 3 + r) - 0.4) * 13,
                own,
                mix(own, C.grassX, L(0.62, 0.06, t)),
              );
            }),
          ),
      ),
  ],
  "rules.flat": [
    "sky",
    (t) =>
      (
        [
          [13, 50, -9, 2],
          [51, 46, 10, 3],
          [31, 64, 6, 1],
        ] as const
      )
        .map(([x, h, b, i]) => {
          const own = greens[i],
            to = (c: string) => mix(c, own, t);
          return glint(x, 69, h, 13, b, own, to(mix(own, "#1f4d47", 0.55)), to(mix(own, "#e9f0a0", 0.72)));
        })
        .join(""),
  ],
  "plant.colour": [
    "sky",
    (t) =>
      land(54) +
      soft(
        17,
        60,
        38,
        dye([mix(C.grass, C.grassL, 0.35), C.grass, C.grass, C.grassD], (c) => mix(c, "#e6ec8c", t * 0.72)),
        { tall: 1.22, open: 0.75 },
      ) +
      soft(
        48,
        60,
        38,
        dye([mix(C.grass, C.grassL, 0.35), C.grass, C.grass, C.grassD], (c) => mix(c, "#22594f", t * 0.8)),
        { tall: 1.16, open: 0.75 },
      ) +
      dirt(59),
  ],
  "settings.colorJitter": [
    "sky",
    (t) =>
      ["#35735a", "#dde887", "#579a5b", "#f3dc7c", "#2f6a58", "#b5d66a"]
        .map((q, i) => {
          const c = mix(C.grass, q, t);
          return leafy(
            7 + i * 10,
            68,
            44 + R(i + 1) * 15,
            11,
            [-6, -4, 5, 3, 7, 5][i],
            c,
            mix(c, C.grassX, 0.34),
          );
        })
        .join(""),
  ],
  "settings.tipLight": [
    "sky",
    (t) =>
      (
        [
          [10, 44, -8, C.grassX],
          [54, 40, 9, C.grassX],
          [21, 56, -5, mix(C.grassD, C.grassX, 0.45)],
          [44, 52, 8, mix(C.grassD, C.grassX, 0.45)],
          [32, 63, 3, C.grassD],
        ] as const
      )
        .map(([x, h, b, c]) => glint(x, 69, h, 12, b, c, c, mix(c, "#dbe98f", t)))
        .join(""),
  ],
  "settings.leafLightVariation": [
    "sky",
    (t) => {
      /* 一样的叶子，朝着太阳的亮，背过去的暗 */
      const one = (x: number, len: number, a0: number, a1: number, to: string) => {
        const c = mix(C.grass, to, t);
        return arc(x, 67, len, 13, a0, a1, c, mix(c, C.grassX, 0.24), 0.7);
      };
      return (
        sun(14, 14, 6.4, 3) +
        one(44, 46, 12, 74, "#22564e") +
        one(20, 42, -10, -72, "#f3f2a6") +
        one(32, 52, 0, 14, mix(C.grass, C.grassD, 0.25))
      );
    },
  ],
  "settings.softLight": [
    "sky",
    (t) =>
      sun(14, 14, 6.4, 3) +
      /* 一半亮一半暗，中间从一刀切变成一片片过渡 */
      sunny((lit) => mix("#2c6353", "#e6ef98", ease((lit + 0.12) / L(0.02, 2.1, Math.pow(t, 0.7)) + 0.5))),
  ],
  "colours.grassHue": [
    "sky",
    (t, v) => {
      const g = (c: string) => shift(c, v);
      return (
        dots(t, (k) => shift(C.grass, L(-120, 120, k))) +
        land(56, g(C.grass), g(C.grassD)) +
        soft(32, 61, 40, dye(greens, g)) +
        land(61, g(C.grass), g(C.grassD), 1.6)
      );
    },
  ],
  "colours.grassSaturation": [
    "paper",
    (_, v) => {
      const g = (c: string) => shift(c, 0, vivid(v));
      return disc(g("#c9df9a")) + land(55) + soft(32, 60, 46, dye(greens, g)) + dirt();
    },
  ],
  "colours.grassLightness": [
    "sky",
    (t, v) =>
      day(t, 46, 14, 0.9) +
      land(55) +
      soft(
        30,
        60,
        45,
        dye(greens, (c) => shift(c, 0, 1, v * 0.62)),
      ) +
      dirt(),
  ],
  "colours.leafHue": [
    "sky",
    (t, v) =>
      /* 只有草叶变，地面不变 */
      dots(t, (k) => shift(C.grass, L(-90, 90, k))) +
      land(52, C.soil, C.soilD) +
      trio((c) => shift(c, v)) +
      dirt(59),
  ],
  "colours.leafBrightness": [
    "sky",
    (t, v) => day(t, 14, 16, 0.86) + land(52, C.soil, C.soilD) + trio((c) => bright(c, v)) + dirt(59),
  ],
  "colours.soilHue": [
    "sky",
    (t, v) =>
      dots(t, (k) => shift(C.soil, L(-90, 90, k))) +
      land(57, C.grass, C.grassD) +
      G(
        heap((c) => shift(c, v)),
        "translate(5.8 11.500) scale(.82)",
      ),
  ],
  "colours.soilSaturation": [
    "paper",
    (_, v) => {
      const g = (c: string) => shift(c, 0, vivid(v), -0.13 * Math.max(0, (v - 1) / 2));
      return disc(g("#f3d9b0")) + land(57, C.grass, C.grassD) + heap(g);
    },
  ],
  "colours.soilLightness": [
    "sky",
    (t, v) =>
      day(t, 46.5, 13, 0.78, -1) +
      land(57, C.grass, C.grassD) +
      heap((c) => shift(c, 0, 1, v < 0 ? v * 1.05 : v * 0.44)),
  ],
  "colours.saturation": [
    "sky",
    (_, v) =>
      inside(
        recolor(
          sky(C.sky) +
            sun(47.5, 16, 7.6, 3) +
            P("M-2 40Q14 22 34 36T66 32V66H-2Z", C.grassD) +
            P("M-2 50Q30 36 66 50V66H-2Z", C.grass) +
            plant(20, 66, 34, 15, { elev: 62 }, 1) +
            plant(47, 68, 24, 11, { elev: 62, ...kinds.yellow, turn: 20 }, 0.9),
          grade(vivid(v), 1),
        ),
      ),
  ],
  "colours.contrast": [
    "sky",
    (_, v) =>
      inside(
        recolor(
          sky("#a6d3da") +
            cloud(15, 17, 0.86, 1, C.cloud, "#c3d9da") +
            P("M-2 44Q30 30 66 42V66H-2Z", C.grass) +
            P("M-2 57Q30 47 66 57V66H-2Z", C.grassD) +
            P("M36 50Q50 46 66 49V55Q50 55 36 52Z", C.grassX) +
            tree(35, 51, 45, 18),
          grade(1, v < 1 ? v : 1 + (v - 1) * 0.3),
        ),
      ),
  ],
};
