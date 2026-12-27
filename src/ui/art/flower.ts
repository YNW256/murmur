import {
  C,
  L,
  R,
  f,
  ease,
  clamp,
  mix,
  many,
  P,
  S,
  O,
  G,
  spin,
  zoom,
  clip,
  smooth,
  land,
  turf,
  inside,
  shadow,
  melt,
  arc,
  soft,
  blade,
  tuft,
  leaf,
  stem,
  flower,
  kinds,
  cloud,
  type Art,
  type Bloom,
} from "./kit";

/* ---------- 这一页自己用的小零件 ---------- */
const rad = (d: number) => (d * Math.PI) / 180;
/** 整朵花的外形，用来把影子裁在花瓣上。几何和 flower 一样 */
const petals = (
  x: number,
  y: number,
  r: number,
  { elev = 90, cup = 0.12, wide = 1, turn = 0, n = 5 }: Bloom = {},
) => {
  const se = Math.sin(rad(elev)),
    ce = Math.cos(rad(elev)),
    w = 0.4 * wide;
  return Array.from({ length: n }, (_, i) => {
    const a = rad(-90 + turn + (i * 360) / n),
      ca = Math.cos(a),
      sa = Math.sin(a),
      at = (u: number, v: number): [number, number] => [
        x + (ca * u - sa * v) * r,
        y + ((sa * u + ca * v) * se - cup * u * u * ce) * r,
      ];
    return smooth([
      at(0, 0),
      at(0.42, -w * 0.72),
      at(0.78, -w),
      at(0.99, -w * 0.52),
      at(0.955, 0),
      at(0.99, w * 0.52),
      at(0.78, w),
      at(0.42, w * 0.72),
    ]);
  }).join("");
};
/** 带弯的宽叶：bend 是叶尖往一边弯多少 */
const bent = (
  x: number,
  y: number,
  l: number,
  w: number,
  deg: number,
  bend = 0,
  c: string = C.grass,
  d: string = C.grassD,
  rib: string = C.grassL,
) => {
  const q = (s: number, u: number) => `${f(l * s)} ${f(u * w + bend * s * s)}`;
  return G(
    P(`M0 0C${q(0.12, -0.95)} ${q(0.62, -1.18)} ${q(1, 0)}C${q(0.62, 1.18)} ${q(0.12, 0.95)} 0 0Z`, c) +
      P(`M0 0C${q(0.35, 0.06)} ${q(0.7, 0.02)} ${q(1, 0)}C${q(0.62, 1.18)} ${q(0.12, 0.95)} 0 0Z`, d, 0.85) +
      S(`M${q(0.14, 0)}Q${q(0.48, -0.02)} ${q(0.76, 0)}`, rib, Math.max(0.9, w * 0.14), 0.75),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
};
/** 一片铜钱草那样的圆叶：斜着看是扁圆，朝前豁一个小口，叶脉从叶心散开，右边一半暗 */
const pad = (x: number, y: number, r: number, c: string, lean = 0) => {
  if (r < 0.5) return "";
  const d = mix(c, C.grassD, 0.62),
    n = (v: number) => f(v * r),
    arc = (k: number) =>
      `M0 0L${n(-0.2 * k)} ${n(0.72 * k)}C${n(-0.72 * k)} ${n(0.72 * k)} ${n(-k)} ${n(0.36 * k)} ${n(-k)} ${n(-0.02)}C${n(-k)} ${n(-0.44 * k)} ${n(-0.56 * k)} ${n(-0.76 * k)} 0 ${n(-0.76 * k)}C${n(0.56 * k)} ${n(-0.76 * k)} ${n(k)} ${n(-0.44 * k)} ${n(k)} ${n(-0.02)}C${n(k)} ${n(0.36 * k)} ${n(0.76 * k)} ${n(0.7 * k)} ${n(0.3 * k)} ${n(0.74 * k)}Z`;
  const rays = [-168, -128, -78, -28, 14]
    .map((a) => {
      const q = (b: number, k: number) => `${n(Math.cos(rad(b)) * k)} ${n(Math.sin(rad(b)) * k * 0.76)}`;
      return `M${q(a - 90, 0.055)}L${q(a, 0.78)}L${q(a + 90, 0.055)}Z`;
    })
    .join("");
  return G(
    P(arc(1), d) +
      P(
        `M0 ${n(-0.76)}C${n(0.56)} ${n(-0.76)} ${n(1)} ${n(-0.44)} ${n(1)} ${n(-0.02)}C${n(1)} ${n(0.36)} ${n(0.76)} ${n(0.7)} ${n(0.3)} ${n(0.74)}L0 0Z`,
        mix(c, C.grassD, 0.42),
      ) +
      P(
        `M0 0L${n(-0.2)} ${n(0.72)}C${n(-0.72)} ${n(0.72)} ${n(-1)} ${n(0.36)} ${n(-1)} ${n(-0.02)}C${n(-1)} ${n(-0.44)} ${n(-0.56)} ${n(-0.76)} 0 ${n(-0.76)}Z`,
        c,
      ) +
      P(rays, "#fffbe0", 0.42) +
      O(0, 0, r * 0.17, mix(c, "#fffbe0", 0.7), r * 0.13),
    `translate(${f(x)} ${f(y)}) rotate(${lean})`,
  );
};
/** 一丛贴地的圆叶：细叶柄顶着圆叶，前后错落。g(i) 是第 i 片长出来多少 */
const clump = (x: number, y: number, s: number, g: (i: number) => number = () => 1) =>
  [
    [8.5, -25.5, 8.8, 0, 4],
    [-10.5, -23.5, 9.2, 1, 2],
    [22, -14.5, 8.2, 1, 6],
    [-22.5, -12, 8, 0, 3],
    [2, -13, 10.2, 2, 0],
    [-13, -3, 8.8, 2, 1],
    [15, -2.5, 9.2, 1, 5],
  ]
    .map(([dx, dy, r, k, i]) => {
      const u = g(i),
        X = x + dx * s * L(0.4, 1, u),
        Y = y + dy * s * u;
      return u < 0.03
        ? ""
        : S(
            `M${f(x + dx * 0.34 * s)} ${f(y + 1 * s)}Q${f(x + dx * 0.4 * s)} ${f(L(y, Y, 0.7))} ${f(X)} ${f(Y + r * s * u * 0.2)}`,
            C.grassD,
            Math.max(1.4, 1.9 * Math.min(1.1, s)),
          ) +
            pad(
              X,
              Y,
              r * s * u,
              [mix(C.grass, C.grassL, 0.12), mix(C.grass, C.grassL, 0.55), C.grassL][k],
              Math.round(dx * 0.5),
            );
    })
    .join("");
/* 复用要用到的 id，自己数，不和别处撞 */
let count = 0;
const nid = () => "c" + ++count;
/** 画一次、用很多次：先放 def，再用 use(变换, 颜色) 贴 */
const reuse = (inner: string) => {
  const id = nid();
  return {
    def: `<defs><g id="${id}">${inner}</g></defs>`,
    use: (tf: string, c = "") => `<use href="#${id}" transform="${tf}"${c ? ` fill="${c}"` : ""}/>`,
  };
};
/** 小花：样子和 flower 一样，但五片花瓣合成一条路径，一张图里有很多朵时用 */
const mini = (
  x: number,
  y: number,
  r: number,
  turn: number,
  elev: number,
  { c, l, core, coreD }: { c: string; l: string; core: string; coreD: string },
) => {
  const se = Math.sin(rad(elev)),
    ce = Math.cos(rad(elev)),
    n1 = (v: number) => +v.toFixed(1),
    all = (w: number, from: number) =>
      Array.from({ length: 5 }, (_, i) => {
        const a = rad(-90 + turn + i * 72),
          ca = Math.cos(a),
          sa = Math.sin(a),
          q = (u: number, v: number) =>
            `${n1(x + (ca * u - sa * v * w) * r)} ${n1(y + ((sa * u + ca * v * w) * se - 0.12 * u * u * ce) * r)}`;
        return `M${q(from, 0)}C${q(0.3, -0.5)} ${q(0.55, -1)} ${q(0.78, -1)}C${q(0.95, -1)} ${q(1.05, -0.5)} ${q(0.95, 0)}C${q(1.05, 0.5)} ${q(0.95, 1)} ${q(0.78, 1)}C${q(0.55, 1)} ${q(0.3, 0.5)} ${q(from, 0)}Z`;
      }).join("");
  return (
    P(all(0.41, 0.1), c) +
    P(all(0.17, 0.2), l, 0.8) +
    O(x, y - r * 0.05 * ce, r * 0.27, coreD, r * 0.27 * L(0.7, 1, se)) +
    O(x, y - r * (0.03 + 0.09 * ce), r * 0.25, core, r * 0.24 * L(0.62, 1, se))
  );
};
/** 一排草，每片自己定根的位置、高、弯、颜色。弯度上再加一点自己的歪 */
const grass = (
  n: number,
  y: number,
  fn: (d: number, i: number) => { x?: number; h: number; w?: number; b?: number; c?: string },
) =>
  many(n, (i, k) => {
    const x = L(0, 64, k),
      p = fn((x - 32) / 32, i),
      h = Math.max(0, p.h),
      own = [-0.1, 0.05, 0.13, -0.06, 0.1, -0.12, 0.04][i % 7] * h;
    return blade(p.x ?? x, y, h, p.w ?? 10, (p.b ?? 0) + own, p.c ?? C.grass, 0.2);
  });
const { pink, white, yellow } = kinds;

/* ---------- 参数小图 ---------- */
export const art: Record<string, Art> = {
  "plants.flowers": [
    "sky",
    (t) => {
      const u = ease(t),
        y = 60 - L(17, 35, u),
        open = ease(t, 0.12, 1),
        k = L(0.42, 1, open),
        sep = 1 - ease(t, 0.08, 0.5),
        r = L(15, 22, u);
      return (
        land(57, C.grass, C.grassD) +
        stem(32, 61, 61 - y, 0, 3.8) +
        leaf(32, 59, 18, 6.4, -24) +
        leaf(32, 59, 18, 6.4, -156, C.grassD, C.grassX) +
        zoom(
          flower(32, y, r, { elev: L(22, 78, open), cup: L(1.5, 0.1, open), wide: L(1.9, 1, open) }),
          k,
          32,
          y,
          1,
        ) +
        (sep > 0.02
          ? zoom(
              P(
                `M32 ${f(y + 4)}C24 ${f(y + 4)} 22 ${f(y - 5)} 25 ${f(y - 13)}Q30 ${f(y - 9)} 32 ${f(y - 2)}Q34 ${f(y - 9)} 39 ${f(y - 13)}C42 ${f(y - 5)} 40 ${f(y + 4)} 32 ${f(y + 4)}Z`,
                C.grassD,
              ) +
                P(
                  `M32 ${f(y + 4)}V${f(y - 2)}Q34 ${f(y - 9)} 39 ${f(y - 13)}C42 ${f(y - 5)} 40 ${f(y + 4)} 32 ${f(y + 4)}Z`,
                  C.grassX,
                ),
              L(0.4, 1, sep),
              32,
              y + 4,
              sep,
            )
          : "")
      );
    },
  ],
  "plants.foliage": [
    "sky",
    (t) =>
      land(40) +
      shadow(33, 55.5, L(9, 29, t), 0.28, L(2.4, 5.4, t)) +
      clump(32, 54.5, 1.02, (i) =>
        i < 2 ? L(0.66, 1, ease(t, 0, 0.6)) : ease(t, (i - 2) * 0.135 - 0.03, 0.42 + (i - 2) * 0.14),
      ),
  ],
  "plants.density": [
    "grass",
    (t) => {
      const n = L(1, 9, t),
        at = [
          [32, 31, 0],
          [12, 13, 1],
          [53, 50, 2],
          [11, 49, 0],
          [52, 12, 0],
          [32, 51, 1],
          [31, 11, 2],
          [53, 31, 1],
          [11, 31, 2],
        ],
        herb = reuse(tuft(0, 0, 0.62, 1, [C.grass, C.grass, C.grass, C.grass, C.grass])),
        base = reuse(
          leaf(0, 0, 8.5, 3.2, -34, C.grassD, C.grassX) + leaf(0, 0, 8.5, 3.2, -146, C.grassD, C.grassX),
        ),
        put = (x: number, y: number, k: number) => `translate(${x} ${y}) scale(${f(k)})`;
      return inside(
        herb.def +
          base.def +
          at
            .map(([x, y, k], i) => {
              const g = clamp(n - i);
              return {
                y,
                s:
                  (g < 0.98 ? herb.use(put(x, y + 10, 1 - g)) : "") +
                  (g > 0.02
                    ? base.use(put(x, y + 11, g)) + mini(x, y, 9.4 * g, i * 23, 56, [pink, white, yellow][k])
                    : ""),
              };
            })
            .sort((a, b) => a.y - b.y)
            .map((q) => q.s)
            .join(""),
      );
    },
  ],
  "plants.height": [
    "sky",
    (t) => {
      const h = L(9, 48, t);
      return (
        land(57, C.grass, C.grassD) +
        tuft(11, 62, 0.8) +
        tuft(54, 62, 0.72) +
        stem(32, 62, h, 0, 3.8) +
        leaf(32, 61, 15, 5.4, -30) +
        leaf(32, 61, 15, 5.4, -150, C.grassD, C.grassX) +
        flower(32, 62 - h, 14.5, { elev: 44 })
      );
    },
  ],
  "plants.flowerSize": [
    "sky",
    (t) =>
      land(57, C.grass, C.grassD) +
      stem(32, 61, 30, 0, 3.8) +
      leaf(32, 60, 14, 5, -28) +
      leaf(32, 60, 14, 5, -152, C.grassD, C.grassX) +
      flower(32, 31, L(6.5, 29, t), { elev: 66 }),
  ],
  "plants.petalWidth": [
    "paper",
    (t) => {
      const wide = L(0.42, 1.34, t),
        seam = clamp((wide - 0.95) / 0.39);
      return (
        flower(32, 33.5, 30, { wide }) +
        (seam > 0.02
          ? many(5, (i) => {
              const e = L(8, 21.5, seam);
              return G(
                P(`M5 -2.200L${f(e + 1.5)} 0L5 2.200Z`, C.pinkD, 0.85),
                `translate(32 33.500) rotate(${-54 + i * 72})`,
              );
            }) +
            O(32, 33.5, 8.1, C.sunD) +
            O(32, 32.6, 7.5, C.sun, 7.2)
          : "")
      );
    },
  ],
  "plants.petalCup": [
    "sky",
    (t) =>
      land(60) +
      stem(32, 60, 26, 0, 3.6) +
      leaf(32, 57, 15, 5, -24) +
      leaf(32, 57, 15, 5, -156, C.grassD, C.grassX) +
      flower(32, L(24, 34, t), 23, { elev: 24, cup: L(-0.42, 1.25, t) }),
  ],
  "plants.headFacing": [
    "sky",
    (t) => {
      const u = ease(t);
      return (
        land(58, C.grass, C.grassD) +
        stem(32, 62, 30, 0, 3.8) +
        leaf(32, 60, 14, 5, -28) +
        leaf(32, 60, 14, 5, -152, C.grassD, C.grassX) +
        flower(32, L(27, 29, u), 24, { elev: L(8, 62, u), cup: L(0.1, 0.16, u), ...yellow })
      );
    },
  ],
  "plants.headAngle": [
    "sky",
    (t) => {
      const a = L(0, 64, t),
        x = 26,
        y = 40,
        head = (deg: number, p: Bloom) =>
          spin(flower(x, y - 3, 21, { elev: 25, cup: 0.12, ...p }), deg, x, y),
        at = (d: number, q: number) => `${f(x + Math.sin(rad(d)) * q)} ${f(y - Math.cos(rad(d)) * q)}`,
        pale = "#b2d3d2";
      return (
        land(60, C.grass, C.grassD) +
        S(`M${at(0, 33)}A33 33 0 0 1 ${at(64, 33)}`, C.cream, 3.4) +
        (t > 0.01 ? S(`M${at(0, 33)}A33 33 0 0 1 ${at(a, 33)}`, C.sunD, 3.4) : "") +
        S(`M${x} 64V${y}`, C.grassD, 3.8) +
        head(0, { c: pale, l: "#c6e0dd", d: pale, core: "#a6cbca", coreD: "#a6cbca" }) +
        head(a, {}) +
        O(x + Math.sin(rad(a)) * 33, y - Math.cos(rad(a)) * 33, 4.4, C.sunD)
      );
    },
  ],
  "plants.leafSize": [
    "sky",
    (t) => {
      const q = L(9, 32, t),
        w = L(3.2, 11, t);
      return (
        land(56) +
        stem(32, 61, 46, 0, 3.6) +
        leaf(32, 59, q * 0.8, w * 0.8, -58, C.grassX, "#2b6250") +
        leaf(32, 59, q * 0.8, w * 0.8, -122, C.grassX, "#2b6250") +
        leaf(32, 60, q, w, -20) +
        leaf(32, 60, q, w, -160, C.grassD, C.grassX) +
        flower(32, 14, 10, { elev: 46 })
      );
    },
  ],
  "plants.leafBaseHeight": [
    "sky",
    (t) => {
      const top = L(8, 35, t);
      return (
        land(58) +
        stem(32, 62, 50, 0, 3.6) +
        many(5, (i, k) => {
          const y = 60 - top * k,
            s = i % 2 ? -1 : 1;
          return leaf(
            32,
            y,
            L(19, 14, k),
            L(6.4, 4.8, k),
            s > 0 ? -24 : -156,
            s > 0 ? C.grass : C.grassD,
            s > 0 ? C.grassD : C.grassX,
          );
        }) +
        flower(32, 11, 11, { elev: 46 })
      );
    },
  ],
  "plants.leafVariation": [
    "paper",
    (t) =>
      [
        [11, 54, 4.6, -4, 7],
        [26, 27, 11.5, -8, 3],
        [41, 56, 7.6, 4, -17],
        [54, 38, 4, -3, 5],
      ]
        .map(
          ([x, h, w, turn, b], i) =>
            S(`M${x} 66V58`, i % 2 ? C.grassX : C.grassD, 2.4) +
            bent(
              x,
              60,
              L(43, h, t),
              L(7, w, t),
              -90 + turn * t,
              b * t,
              i % 2 ? C.grassD : C.grass,
              i % 2 ? C.grassX : C.grassD,
            ),
        )
        .join(""),
  ],
  "plants.leafGradient": [
    "paper",
    (t) => {
      const l = 66,
        w = 25,
        d = `M0 0C${f(l * 0.12)} ${f(-w * 0.95)} ${f(l * 0.62)} ${f(-w * 1.18)} ${l} 0C${f(l * 0.62)} ${f(w * 1.18)} ${f(l * 0.12)} ${f(w * 0.95)} 0 0Z`,
        low = `M0 0H${l}C${f(l * 0.62)} ${f(w * 1.18)} ${f(l * 0.12)} ${f(w * 0.95)} 0 0Z`,
        root = mix(C.grass, "#2f6b56", t);
      /* 从叶柄到叶尖一段段变亮，交界顺着侧脉往前斜 */
      const bands = [
        [0.14, mix(C.grass, C.grassD, t)],
        [0.36, C.grass],
        [0.56, mix(C.grass, C.grassL, 0.62 * t)],
        [0.74, mix(C.grass, "#eef09a", t)],
      ] as const;
      return G(
        S("M-9 1Q-3 1 4 0", mix(C.grassD, "#2b6250", t), 5) +
          P(d, root) +
          clip(
            d,
            bands
              .map(([k, c]) => {
                const x = k * l;
                return P(
                  `M${f(x + 13)} -40Q${f(x + 9)} -9 ${f(x)} 0Q${f(x + 9)} 9 ${f(x + 13)} 40H90V-40Z`,
                  c,
                );
              })
              .join(""),
          ) +
          P(low, C.grassX, 0.2) +
          P(`M0 -1.800L${l * 0.86} 0L0 1.800Z`, "#fffbe0", 0.62) +
          many(3, (_, k) => {
            const x = L(15, 36, k),
              e = L(12.5, 9.5, k);
            return P(
              `M${f(x - 1)} 0L${f(x + 9)} ${f(-e)}L${f(x + 1.6)} 0L${f(x + 9)} ${f(e)}Z`,
              "#fffbe0",
              0.42,
            );
          }),
        "translate(11 54) rotate(-42)",
      );
    },
  ],
  "plants.foliageSize": [
    "soil",
    (t) => {
      const s = L(0.34, 1.13, t),
        y = L(43, 50, t);
      return (
        tuft(9, 20, 0.62) +
        tuft(56, 17, 0.56) +
        tuft(57, 62, 0.6) +
        tuft(7, 63, 0.56) +
        shadow(33, y + 1.5 * s, 28 * s, 0.28, 6 * s) +
        clump(32, y, s)
      );
    },
  ],
  "plants.preferShortGrass": [
    "sky",
    (t) => {
      const u = ease(t),
        x = L(17, 47, u),
        y = 62 - Math.sin(u * Math.PI) * 9,
        tall = (d: number) => 1 - ease(d, -0.08, 0.2);
      return (
        grass(8, 67, (d, i) => ({
          h: L(15, 50, tall(d)) + (R(i) - 0.5) * 9,
          w: L(8, 11, tall(d)),
          b: (R(i + 7) - 0.5) * 6,
          c: i % 2 ? C.grassD : C.grassX,
        })) +
        stem(x, y, 34, 0, 3.6) +
        flower(x, y - 34, 12.5, { elev: 58 }) +
        grass(7, 69, (d, i) => ({
          h: L(13, 38, tall(d)) + (R(i + 20) - 0.5) * 9,
          w: L(8, 11, tall(d)),
          b: (R(i + 30) - 0.5) * 6,
          c: i % 2 ? C.grassL : C.grass,
        }))
      );
    },
  ],
  "plants.clusterSpread": [
    "grass",
    (t) => {
      const q = L(9.6, 21.5, t);
      return inside(
        many(4, (i) =>
          tuft([9, 56, 56, 8][i], [14, 15, 62, 61][i], 0.52 * (1 - ease(t, 0.35, 0.8)), 1, [
            C.grass,
            C.grass,
            C.grass,
            C.grass,
            C.grass,
          ]),
        ) +
          turf(32, 32, q + 7.6, C.grassD, 1.6, 0.03) +
          many(6, (i) => {
            const a = rad(i * 60 - 78);
            return flower(32 + Math.cos(a) * q, 32 + Math.sin(a) * q, 7.8, {
              turn: i * 31,
              ...(i % 2 ? white : pink),
            });
          }) +
          flower(32, 32, 7.8, { turn: 10, ...yellow }),
      );
    },
  ],
  "plants.sizeVariation": [
    "sky",
    (t) =>
      land(58, C.grass, C.grassD) +
      [
        [9.5, 27, 7.8],
        [24.5, 49, 11],
        [40, 15, 6.4],
        [54, 38, 9.4],
      ]
        .map(([x, h, r]) => {
          const H = L(31, h, t);
          return (
            stem(x, 63, H, 0, 3) +
            leaf(x, 62, 8, 3, -32) +
            leaf(x, 62, 8, 3, -148, C.grassD, C.grassX) +
            flower(x, 63 - H, L(8.2, r, t), { elev: 50 })
          );
        })
        .join(""),
  ],
  "plants.avoidance": [
    "sky",
    (t) => {
      const u = ease(t),
        part = (h: number, s: number, cs: string[]) => (d: number, i: number) => {
          const near = clamp(1.15 - Math.abs(d)),
            q = Math.sign(d);
          return {
            x: 32 + d * 32 + q * near * 11.5 * u,
            h: h * (1 - near * 0.12 * u) + (R(i + s) - 0.5) * 9,
            w: 10.4,
            b: q * near * 14 * u,
            c: cs[i % 2],
          };
        };
      return (
        land(58) +
        grass(8, 66, part(43, 3, [C.grassX, C.grassD])) +
        stem(32, 62, 38, 0, 3.8) +
        leaf(32, 61, 13, 4.8, -32) +
        leaf(32, 61, 13, 4.8, -148, C.grassD, C.grassX) +
        flower(32, 24, 14, { elev: 56 }) +
        grass(6, 69, part(38, 41, [C.grass, C.grassL]))
      );
    },
  ],
  "plants.avoidRadius": [
    "grass",
    (t) => {
      const r = L(12, 26.5, t),
        kinds = [-4, 0, 4].map((b) => reuse(blade(0, 0, 14, 10, b, "X", 0.2).replace(' fill="X"', "")));
      const ring = (n: number, off: number, len: number, seed: number, cs: string[]) =>
        many(n, (i) => {
          const q = r + off + (R(i + seed) - 0.5) * 3,
            a = (i + (R(i + seed + 3) - 0.5) * 0.5) * (360 / n),
            x = 32 + Math.sin(rad(a)) * q,
            y = 32 - Math.cos(rad(a)) * q;
          return Math.max(Math.abs(x - 32), Math.abs(y - 32)) > 36
            ? ""
            : kinds[i % 3].use(
                `translate(${f(x)} ${f(y)}) rotate(${Math.round(a)}) scale(${f(0.95 + t * 0.14)} ${f((len / 14) * (0.85 + R(i + seed + 5) * 0.4))})`,
                cs[Math.floor(R(i + seed + 2) * cs.length)],
              );
        });
      return inside(
        kinds.map((k) => k.def).join("") +
          P("M0 0H64V64H0Z", C.grassD) +
          ring(20, 24, 17, 60, [C.grassD, C.grass, C.grassX]) +
          ring(17, 15, 17, 30, [C.grassD, C.grass, C.grassX]) +
          ring(14, 6.5, 16, 10, [C.grassD, C.grassX, C.grass]) +
          O(32, 32, r + 2.6, C.grassX) +
          ring(12, -0.6, 14, 80, [C.grass, C.grassL, C.grass, C.grassD]) +
          O(32, 32, r - 0.6, C.soilD) +
          O(32, 33, r - 1.7, C.soil) +
          flower(32, 32, 10.5),
      );
    },
  ],
  "plants.avoidStrength": [
    "sky",
    (t) => {
      const fn = (h: number, s: number, cs: string[]) => (d: number, i: number) => {
        const gone =
          Math.abs(d) < 0.62 && !(s === 5 && i === 2) && !(s === 24 && i === 4)
            ? ease(t, 0.04 + R(i * 3 + s) * 0.86, 0.14 + R(i * 3 + s) * 0.86)
            : 0;
        return {
          h: gone > 0.97 ? 0 : (h + (R(i + s) - 0.5) * 10) * (1 - gone * 0.5),
          w: 10 * (1 - gone),
          c: cs[i % 2],
        };
      };
      return (
        land(56) +
        grass(8, 63, fn(35, 5, [C.grassX, C.grassD])) +
        stem(32, 60, 40, 0, 3.8) +
        flower(32, 19, 14, { elev: 56, ...yellow }) +
        grass(7, 68, fn(30, 24, [C.grass, C.grassL]))
      );
    },
  ],
  "plants.avoidShorten": [
    "sky",
    (t) => {
      const low = (d: number) => 1 - 0.8 * t * (1 - ease(Math.abs(d), 0.3, 0.95)),
        fn = (h: number, s: number, cs: string[]) => (d: number, i: number) => ({
          h: (h + (R(i + s) - 0.5) * 9) * low(d),
          w: 10.4,
          b: d * 4,
          c: cs[i % 2],
        });
      return (
        land(56) +
        grass(8, 66, fn(42, 5, [C.grassX, C.grassD])) +
        stem(32, 62, 42, 0, 3.8) +
        flower(32, 19, 14, { elev: 56 }) +
        grass(7, 69, fn(35, 24, [C.grass, C.grassL]))
      );
    },
  ],
  "plants.shadows": [
    "grass",
    (t) => {
      const u = ease(t),
        s = mix(C.shade, C.grassX, 0.6),
        dark = { c: s, l: s, d: s, core: s, coreD: s },
        g = [C.grass, C.grass, C.grass, C.grass, C.grass];
      return (
        tuft(55, 17, 0.55, 1, g) +
        tuft(8, 62, 0.5, 1, g) +
        tuft(52, 38, 0.5 * L(1, 0.8, u), 1, g) +
        (u > 0.02
          ? G(
              S(`M24 54L${f(L(24, 45, u))} 54`, s, 3.8) +
                flower(L(24, 46, u), 54.5, 17 * u, { elev: 27, ...dark }),
              "translate(0 0)",
              0.72,
            )
          : "") +
        stem(24, 55, 30, 0, 3.8) +
        leaf(24, 55, 13, 4.8, -30, C.grassD, C.grassX) +
        leaf(24, 55, 13, 4.8, -150, C.grassD, C.grassX) +
        flower(24, 24, 19, { elev: 58 })
      );
    },
  ],
  "plants.softLight": [
    "sky",
    (t) => {
      const x = 33.5,
        y = 34.5,
        r = 28,
        /* 离光远的那边暗。边界从一刀切，变成一圈圈慢慢暗下去 */
        each = 1 - Math.pow(1 - L(0.62, 0.24, t), 0.25);
      return (
        flower(x, y, r) +
        clip(
          petals(x, y, r),
          many(4, (i) => {
            const q = 31 + ((i - 1.5) / 1.5) * 19 * Math.pow(t, 0.8);
            return P(
              `M-20 -20H84V84H-20ZM${f(15 - q)} 14a${f(q)} ${f(q)} 0 1 0 ${f(q * 2)} 0a${f(q)} ${f(q)} 0 1 0 ${f(-q * 2)} 0Z`,
              "#8d3558",
              each,
            );
          }),
        )
      );
    },
  ],
  "plants.shadowFilter": [
    "grass",
    (t) => {
      const p = { turn: 30, wide: 1.3 },
        x = 25,
        y = 25,
        r = 38,
        sh = mix(C.shade, C.skyD, 0.1);
      const shade = `<path d="M0 0C5-13 30-16.500 48 0C30 16.500 5 13 0 0Z" fill="${sh}" transform="translate(22.500 57.500) rotate(-43)"/>`;
      return inside(
        flower(x, y, r, { ...p, ...white, c: mix(C.white, C.whiteD, 0.55) }) +
          clip(petals(x, y, r, p), melt(shade, sh, t, 7, 40, 41, 15, 0.8)) +
          O(x, y, r * 0.27, C.sunD) +
          O(x, y - r * 0.03, r * 0.25, C.sun, r * 0.24),
      );
    },
  ],
  "plants.baseShadow": [
    "sky",
    (t) =>
      land(40) +
      O(32, 54, 26, C.shade, 8, 0.75 * t) +
      O(32, 54, 16, "#2c4a3c", 4.6, 0.7 * t) +
      stem(32, 55, 38, 0, 4) +
      leaf(32, 54, 21, 7.4, -30) +
      leaf(32, 54, 21, 7.4, -150, C.grassD, C.grassX) +
      flower(32, 16, 13, { elev: 46 }),
  ],
  "plants.baseShadowRadius": [
    "sky",
    (t) => {
      const r = L(11, 28.5, t);
      return (
        land(40) +
        O(32, 54, r, C.shade, r * 0.3, 0.72) +
        stem(32, 55, 38, 0, 4) +
        leaf(32, 54, 12, 4.6, -40) +
        leaf(32, 54, 12, 4.6, -140, C.grassD, C.grassX) +
        flower(32, 16, 13, { elev: 46, ...yellow })
      );
    },
  ],
};

/* ---------- 颜色块 ---------- */
/** 同一个颜色的暗面和亮面。颜色本来就深的，暗面要更深 */
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255),
  lum = (c: string) => {
    const [r, g, b] = rgb(c);
    return r * 0.3 + g * 0.59 + b * 0.11;
  },
  sat = (c: string) => {
    const q = rgb(c),
      m = Math.max(...q);
    return m ? (m - Math.min(...q)) / m : 0;
  };
const dk = (c: string, k: number) => mix(c, mix(C.grassX, "#143830", clamp((0.78 - lum(c)) * 2)), k),
  lt = (c: string, k: number) => mix(c, "#fffbe0", k),
  tone = (c: string, k: number) => (k > 0 ? dk(c, k) : lt(c, -k));
const fam = (c: string) => ({ c, l: lt(c, 0.5), d: dk(c, 0.32) });
/** 很浅的颜色在米色面板上会看不清，叶子后面垫一圈深一点的底 */
const under = (d: string, l: number, c: string) => {
  const a = clamp((lum(c) - 0.82) * 6);
  return a > 0.02 ? G(P(d, dk(c, 0.36)), `translate(${f(-l * 0.025)} 0) scale(1.05 1.1)`, a) : "";
};
/** 大宽叶：叶脉从叶根往叶尖收细，veins 是侧脉对数 */
const big = (
  x: number,
  y: number,
  l: number,
  w: number,
  deg: number,
  c: string,
  bend = 0,
  veins = 3,
  d = dk(c, 0.34),
) => {
  const v = lt(c, 0.5),
    at = (s: number, u: number) => `${f(l * s)} ${f(bend * s * s + u)}`;
  const body = `M0 0C${at(0.12, -w * 0.95)} ${at(0.62, -w * 1.18)} ${at(1, 0)}C${at(0.62, w * 1.18)} ${at(0.12, w * 0.95)} 0 0Z`;
  return G(
    under(body, l, lum(d) > lum(c) ? d : c) +
      P(body, c) +
      P(`M0 0C${at(0.35, 0)} ${at(0.7, 0)} ${at(1, 0)}C${at(0.62, w * 1.18)} ${at(0.12, w * 0.95)} 0 0Z`, d) +
      P(
        `M0 ${f(-w * 0.08)}Q${at(0.5, -w * 0.05)} ${at(0.88, 0)}Q${at(0.5, w * 0.05)} 0 ${f(w * 0.08)}Z`,
        v,
        0.8,
      ) +
      many(veins, (_, k) => {
        const s = L(0.24, 0.58, k),
          e = w * L(0.52, 0.42, k),
          t = s + 0.14;
        return [-1, 1]
          .map((q) => P(`M${at(s - 0.016, 0)}L${at(t, q * e)}L${at(s + 0.028, 0)}Z`, v, 0.7))
          .join("");
      }),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
};
export const swatches: Record<string, (c: string) => string> = {
  /* 三种草三个样子：一般的一蓬、又密又矮的一墩、疏疏高高的几根 */
  "ground.grass": (c) => soft(32, 62, 50, [lt(c, 0.36), lt(c, 0.06), dk(c, 0.26), dk(c, 0.46)]),
  "ground.grassDark": (c) =>
    soft(32, 60, 47, [dk(c, 0.1), dk(c, 0.26), dk(c, 0.42), dk(c, 0.56)], {
      open: 1.3,
      tall: 1.02,
      wide: 1.15,
    }) + soft(32, 62, 40, [lt(c, 0.3), lt(c, 0.12), c, dk(c, 0.2)], { open: 1.2, tall: 0.72, wide: 1.15 }),
  "ground.grassLight": (c) =>
    (
      [
        [27, 47, -10, -66, 0.3],
        [38, 50, 10, 62, 0.3],
        [30, 58, -4, -24, 0.12],
        [35, 59, 3, 34, 0.12],
        [30, 36, -8, -52, -0.4],
        [36, 34, 8, 48, -0.4],
      ] as const
    )
      .map(([x, len, a0, a1, k]) =>
        arc(x, 62, len, 7.6, a0, a1, tone(c, k), mix(tone(c, k), C.grassX, 0.2), 0.7),
      )
      .join(""),
  "ground.soil": (c) => {
    const d = mix(c, C.soilX, 0.5),
      m = mix(c, C.soilX, 0.22),
      pile = smooth([
        [2, 55],
        [7, 43],
        [15, 35],
        [20, 23],
        [30, 13.5],
        [41, 16],
        [47, 28],
        [56, 38],
        [62, 53],
        [54, 60.5],
        [32, 62],
        [10, 61],
      ]);
    return (
      P(pile, d) +
      clip(
        pile,
        P(
          "M-2 53C6 44 12 40 17 32C20 21 23 8 33 8C43 9 45 21 48 28C52 35 53 40 54 45C46 52 38 51 30 54S8 58-2 53Z",
          c,
        ) +
          [
            [31, 20, 6.5, 1, -24],
            [21, 35, 6.5, 1, -34],
            [40, 28, 6.5, 0, 24],
            [30, 41, 7.5, 1, -6],
            [45, 41, 6.5, 0, 14],
            [14, 48, 7.5, 0, -14],
            [34, 49.5, 6, 0, -4],
            [29, 30, 5, 0, -14],
          ]
            .map(([x, y, r, k, a]) => O(x, y, r, k ? lt(c, 0.36) : m, 2.4, 1, a))
            .join(""),
      )
    );
  },
  "plants.pink": (c) =>
    leaf(32, 33, 32, 12, 20, C.grassD, C.grassX) +
    leaf(32, 33, 32, 12, 160, C.grassD, C.grassX) +
    leaf(32, 33, 31, 11, 90, C.grassD, C.grassX) +
    leaf(32, 33, 31, 11, -54, C.grassX, "#2b6250") +
    leaf(32, 33, 31, 11, -126, C.grassX, "#2b6250") +
    clip(petals(32, 32.5, 29), flower(32, 32.5, 29, fam(c))),
  "plants.white": (c) => {
    const p = { elev: 60, turn: 16 };
    return (
      leaf(32, 34, 35.5, 13.5, -33, C.grassD, C.grassX) +
      leaf(32, 34, 35.5, 13.5, -147, C.grassX, "#2b6250") +
      leaf(32, 36, 35, 12, 42, C.grassD, C.grassX) +
      leaf(32, 36, 35, 12, 144, C.grassD, C.grassX) +
      P(petals(32, 34.3, 28.5, p), dk(c, 0.42)) +
      clip(petals(32, 31.8, 28.5, p), flower(32, 31.8, 28.5, { ...p, ...fam(c), l: lt(c, 0.7) }))
    );
  },
  "plants.yellow": (c) =>
    stem(32, 63, 34, 0, 4.4) +
    leaf(32, 60, 27, 9.5, -27) +
    leaf(32, 60, 27, 9.5, -153, C.grassD, C.grassX) +
    P(petals(32, 26, 30, { elev: 40, cup: 0.1 }), dk(c, 0.4)) +
    clip(
      petals(32, 24, 30, { elev: 40, cup: 0.1 }) + "M22 14H42V34H22Z",
      flower(32, 24, 30, { elev: 40, cup: 0.1, ...fam(c), core: yellow.core, coreD: yellow.coreD }),
    ),
  "plants.leaf": (c) => S("M4 61Q8 58 14 51", dk(c, 0.45), 5) + big(11, 54, 67, 26, -45, c, 0),
  "plants.leafLight": (c) =>
    S("M32 61.500V46", dk(c, 0.36), 4.6) +
    big(32, 49, 43, 15.5, -141, dk(c, 0.34), 10, 0, c) +
    big(32, 49, 43, 15.5, -39, c, -10, 0) +
    big(32, 50, 27, 9, -90, lt(c, 0.4), 0, 0, lt(c, 0.12)),
  "lights.sunColor": (c) => {
    const k = clamp(sat(c) * 2.2),
      d = mix(mix(c, "#5a3d2a", 0.22 * k), C.sunD, L(0.55, 0.14, k));
    return (
      many(8, (i) => {
        const a = rad(i * 45 + 22.5),
          q = (n: number) => `${f(32 + Math.cos(a) * n)} ${f(32 + Math.sin(a) * n)}`;
        return S(`M${q(23)}L${q(28)}`, d, 6.4);
      }) +
      O(32.4, 32.6, 17, d) +
      O(31.2, 31, 16.2, c) +
      O(27.5, 26.6, 8.8, lt(c, 0.55), 8.2)
    );
  },
  "lights.skyColor": (c) => {
    const disc = "M2 32A30 30 0 0 1 62 32A30 30 0 0 1 2 32Z",
      back = mix(c, C.shade, 0.3),
      low = mix(c, C.shade, 0.5);
    return (
      under(disc, 0, c).replace("translate(0 0) scale(1.05 1.1)", "translate(-.8 -.8) scale(1.025)") +
      P(disc, c) +
      clip(
        disc,
        P("M0 41Q18 34 36 40T66 38V66H0Z", mix(c, C.shade, 0.14)) + cloud(19.5, 20.6, 0.76, 1, back, back),
      ) +
      cloud(19, 20.5, 0.62, 1, C.cloud, low) +
      clip(disc, cloud(37, 44.4, 1.6, 1, back, back)) +
      cloud(37, 45, 1.4, 1, C.cloud, low)
    );
  },
  /* 地面反光：一块亮着的草坡，光从地里往上散开 */
  "lights.bounceColor": (c) => {
    const deep = mix(c, C.soilX, 0.45),
      glow = mix(c, "#fffbe0", 0.42);
    return (
      many(5, (i, k) => {
        const a = ((-150 + k * 120) * Math.PI) / 180,
          x = 32 + Math.cos(a) * 21,
          y = 47 + Math.sin(a) * 21,
          q = i % 2 ? 9 : 13;
        return S(
          `M${f(x)} ${f(y)}L${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`,
          mix(c, C.soilX, 0.12),
          5.4,
        );
      }) +
      P("M4 56C6 44 18 36 32 36S58 44 60 56Q60.500 61 55 61H9Q3.500 61 4 56Z", deep) +
      P("M4 54.500C6 43 18 35 32 35S58 43 60 54.500Q60.300 57 56 56Q32 50 8 56Q3.700 57 4 54.500Z", c) +
      O(28, 43, 14, glow, 4.6, 1, -4)
    );
  },
};
