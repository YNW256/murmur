import {
  C,
  L,
  R,
  f,
  ease,
  clamp,
  mix,
  hsl,
  many,
  P,
  S,
  O,
  B,
  G,
  zoom,
  clip,
  smooth,
  land,
  turf,
  inside,
  shadow,
  blade,
  headPath,
  tuft,
  bush,
  type Art,
} from "./kit";

/* ---------- 外沿草排：一块切下来的地，草顶在上，泥壁在下 ---------- */
/** 泥块的正面，带几笔土色 */
const wall = (y0 = 20, y1 = 60, x0 = 8, x1 = 56) =>
  shadow(32, y1 + 0.4, 28, 0.32, 3) +
  clip(
    `M${x0} ${y0}H${x1}V${y1 - 6}a6 6 0 0 1-6 6H${x0 + 6}a6 6 0 0 1-6-6Z`,
    B(x0, y0, x1 - x0, y1 - y0 + 1, 0, C.soil) +
      B(x0, y1 - 5.5, x1 - x0, 7, 0, C.soilD) +
      [
        [15, 47, 0],
        [29, 50.5, 1],
        [43, 46.5, 0],
        [51, 51, 1],
        [22, 40, 1],
        [36, 41, 0],
        [50, 38, 0],
        [12, 34, 1],
      ]
        .map(([x, y, d]) => O(x, y, 4.6, d ? C.soilD : C.soilL, 1.9, d ? 0.7 : 1, -8))
        .join(""),
  );
/** 一排短圆的叶尖，连成一片。y 是叶尖，h 是到根的距离，slip 是左右错开（以一片叶的宽度计） */
const fringe = (
  y: number,
  h: number,
  c: string,
  slip = 0,
  n = 6,
  seed = 0,
  x0 = 9.5,
  x1 = 54.5,
  dark = 0.13,
) => {
  const p = (x1 - x0) / Math.max(1, n - 1);
  return h < 1
    ? ""
    : many(n + 1, (i) => {
        const x = clamp(x0 + (i - 0.5 + slip) * p, x0 - 0.6, x1 + 0.6),
          k = (x - 32) / 26;
        return blade(
          x,
          y + h,
          h * (0.86 + R(i + seed) * 0.34),
          p * 1.22,
          k * 2 + (R(i + seed + 5) - 0.5) * 4.4,
          c,
          dark,
          0.9,
        );
      });
};
/** 垂下来的叶尖 */
const hang = (y: number, h: number, c: string, slip = 0, n = 6, x0 = 9.5, x1 = 54.5, seed = 3) => {
  const p = (x1 - x0) / Math.max(1, n - 1);
  return h < 0.8
    ? ""
    : many(n, (i, k) =>
        G(
          blade(
            0,
            0,
            h * (0.8 + R(i + seed) * 0.4),
            p * 1.02,
            (k - 0.5) * 4 + (R(i + 21) - 0.5) * 2.4,
            c,
            0.12,
            0.94,
          ),
          `translate(${f(x0 + (i + slip * 0.3) * p)} ${f(y)}) scale(1 -1)`,
        ),
      );
};
const deepest = mix(C.grassX, C.ink, 0.45),
  dusk = (k: number) =>
    k < 0.5 ? mix(mix(C.grass, C.grassL, 0.75), C.grassD, k * 2) : mix(C.grassD, deepest, k * 2 - 1);
/** 草顶：后面一层高草尖，前面一层 */
const crown = (y: number, c: string, n = 6, low = 27) =>
  fringe(y - 4.5, 15, mix(c, C.grassD, 0.62), 0, n + 1, 11, 11, 53) +
  B(6, y + 5, 52, low - y - 5, 4, c) +
  fringe(y, low - y, c, 0, n, 4);
/** 草排：rows 可以是小数，新的一排从上一排身上滑下来 */
const ledge = (rows: number, sp: number, col: (i: number) => string, n = 6, first = 20) => {
  const m = Math.ceil(rows - 1e-6),
    one = clamp(rows),
    at = (i: number) => {
      const g = i === m ? clamp(rows - (i - 1)) : 1;
      if (i === 1) return { y: first + (1 - g) * 7, slip: 0.5 * g, c: mix(col(0), col(1), g), h: 9 * g };
      return {
        y: first + (i - 2 + g) * sp,
        slip: i % 2 ? 0.5 * g : 0.5 * (1 - g),
        c: mix(col(i - 1), col(i), g),
        h: 9,
      };
    };
  const last = m ? at(m) : { y: first + 7, slip: 0, c: col(0), h: 0 };
  let s =
    wall() + hang(L(25.5, last.y + 7, one), L(5, 9.5, one), last.c, last.slip, n) + crown(10, col(0), n);
  for (let i = 1; i <= m; i++) {
    const r = at(i),
      b = i === m ? r.y + r.h : at(i + 1).y + 6;
    s += fringe(r.y, Math.max(r.h, b - r.y), r.c, r.slip, n, i * 9);
  }
  return s;
};
/** 上下双向的小箭头，两头正好顶在 y0、y1 */
const span = (x: number, y0: number, y1: number) => {
  const c = (y0 + y1) / 2,
    h = Math.max(8.4, (y1 - y0) / 2),
    w = L(2.9, 3.7, clamp((h - 8.4) / 3));
  return (
    S(`M${x} ${f(c - h + w * 2)}V${f(c + h - w * 2)}`, C.sun, w) +
    P(headPath(x, c - h, -90, w) + headPath(x, c + h, 90, w), C.sun)
  );
};

/* ---------- 俯看 ---------- */
/** 一撮细草，俯看用：几片细长的叶往外撇 */
const wisp = (x: number, y: number, s: number, c: string, turn = 0) =>
  G(
    [
      [-31, 0.88],
      [29, 0.8],
      [-1, 1.14],
    ]
      .map(([a, k]) => G(blade(0, 3.5, 10.5 * k, 2.7, a / 16, c, 0, 0.6), `rotate(${a} 0 3.5)`))
      .join(""),
    `translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${f(s)})`,
  );
/** 会变大变小的草皮：草尖的个数固定，拖动时边缘不跳 */
const sod = (
  cx: number,
  cy: number,
  r: number,
  c: string,
  n = 24,
  teeth = 1.6,
  rough = 0.1,
  flat = 0.92,
  seed = 0,
) =>
  P(
    smooth(
      Array.from({ length: n * 3 }, (_, j): [number, number] => {
        const i = Math.floor(j / 3),
          a = ((i + R(i + seed * 7) * 0.3 + (j % 3) * 0.32) / n) * Math.PI * 2,
          g = teeth * (0.6 + R(i + 13 + seed) * 0.9),
          q =
            r * (1 + rough * (Math.sin(a * 3 + 0.7 + seed) + 0.6 * Math.sin(a * 5 + 2.1 + seed * 2))) +
            [-0.7, 0.8, 0.95][j % 3] * g;
        return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * flat];
      }),
      0.17,
    ),
    c,
  );
const d1 = (n: number) => {
  const v = String(Math.round(n * 10) / 10);
  return v.replace(/^(-?)0\./, "$1.");
};
/** 穿过各点之间的软边，坐标只留一位小数，用在色斑很多的图上 */
const soft = (p: [number, number][]) => {
  const n = p.length,
    m = (i: number) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  let [x, y] = m(n - 1).map((v) => Math.round(v * 10) / 10),
    d = `M${d1(x)} ${d1(y)}`;
  for (let i = 0; i < n; i++) {
    const [a, b] = m(i),
      q = [p[i][0] - x, p[i][1] - y, a - x, b - y].map(d1);
    d += "q" + q.map((v, j) => (j && v[0] !== "-" ? " " : "") + v).join("");
    x += +q[2];
    y += +q[3];
  }
  return d + "z";
};
/** 一块小色斑的轮廓：n 个草尖 */
const blot = (
  cx: number,
  cy: number,
  r: number,
  n: number,
  teeth: number,
  rough = 0.1,
  flat = 0.86,
  seed = 0,
) =>
  soft(
    Array.from({ length: n * 2 }, (_, j): [number, number] => {
      const i = j >> 1,
        a = ((i + R(i + seed * 7) * 0.3 + (j % 2) * 0.5) / n) * Math.PI * 2,
        q =
          r * (1 + rough * (Math.sin(a * 3 + 0.7 + seed) + 0.6 * Math.sin(a * 5 + 2.1 + seed * 2))) +
          (j % 2 ? 1 : -1) * teeth * (0.7 + R(i + 13 + seed) * 0.6);
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * flat];
    }),
  );
/** 泥地上的底纹，退后 */
const dirt = (a = 0.5) =>
  [
    [9, 9, 0],
    [28, 6, 1],
    [51, 11, 0],
    [58, 27, 1],
    [6, 27, 1],
    [40, 24, 0],
    [21, 21, 0],
    [52, 41, 0],
    [9, 45, 0],
    [30, 40, 1],
    [22, 57, 1],
    [43, 58, 0],
    [59, 55, 1],
  ]
    .map(([x, y, d]) => O(x, y, 5.2, d ? C.soilD : C.soilL, 2.1, d ? a * 0.6 : a, -14))
    .join("");
/** 一笔：一头圆一头收 */
const dab = (x: number, y: number, s: number, c: string, turn = -20) =>
  G(
    P(
      "M-9 .6C-8.500-3.200-2-4.200 3-3.600C7-3.200 9.600-1.500 9.200.4C8.700 2.700 4 3.900-1 3.700C-5.500 3.500-9.300 2.800-9 .6Z",
      c,
    ),
    `translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${f(s)})`,
  );
/** 画笔：笔尖在 (x,y)，笔杆朝右上 */
const pencil = (x: number, y: number, s: number, deg = 38) =>
  G(
    P("M-2.600-15.500C-2.800-30-1.900-44 0-60C1.900-44 2.800-30 2.600-15.500Z", C.grassD) +
      P("M.4-15.500V-58C2-44 2.800-30 2.600-15.500Z", C.grassX, 0.6) +
      P("M-3.300-19H3.300L4-10H-4Z", C.cream) +
      P("M.6-19H3.300L4-10H.6Z", C.creamD) +
      P("M-4-11H4C5.600-6 3-2.500-.8 1C-3.800-2.200-5.600-6-4-11Z", C.soilX) +
      P("M.4-11H4C5.600-6 3-2.500-.8 1C.8-3 1-7 .4-11Z", C.trunkD),
    `translate(${f(x)} ${f(y)}) rotate(${deg}) scale(${f(s)} ${f(L(1, s, 0.75))})`,
  );

/* ---------- 灌木 ---------- */
/** 灌木里的圆头叶，跟 bush 用的一样 */
const round = (
  x: number,
  y: number,
  q: number,
  w: number,
  deg: number,
  c: string,
  d = "",
  vein = 0.07,
  glow = 0.5,
) =>
  q < 0.8
    ? ""
    : G(
        P(
          `M0 0C${f(-q * 0.06)} ${f(-w * 0.9)} ${f(q * 0.52)} ${f(-w * 1.25)} ${f(q * 0.9)} ${f(-w * 0.5)}Q${f(q * 1.08)} 0 ${f(q * 0.9)} ${f(w * 0.5)}C${f(q * 0.52)} ${f(w * 1.25)} ${f(-q * 0.06)} ${f(w * 0.9)} 0 0Z`,
          c,
        ) +
          (d
            ? P(
                `M0 0C${f(q * 0.3)} ${f(w * 0.08)} ${f(q * 0.7)} ${f(w * 0.08)} ${f(q * 0.99)} 0Q${f(q * 0.97)} ${f(w * 0.3)} ${f(q * 0.9)} ${f(w * 0.5)}C${f(q * 0.52)} ${f(w * 1.25)} ${f(-q * 0.06)} ${f(w * 0.9)} 0 0Z`,
                d,
              )
            : "") +
          (vein
            ? S(`M${f(q * 0.2)} 0H${f(q * 0.68)}`, mix(c, "#fffbd8", glow), Math.max(0.8, q * vein))
            : ""),
        `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
      );
/** 大尖叶：右半边压暗，中间叶脉。根在 (x,y)，朝 deg */
const big = (x: number, y: number, q: number, w: number, deg: number, c: string, d: string, dark = 1) =>
  G(
    P(
      `M0 0C${f(q * 0.1)} ${f(-w)} ${f(q * 0.62)} ${f(-w * 1.3)} ${f(q)} 0C${f(q * 0.62)} ${f(w * 1.3)} ${f(q * 0.1)} ${f(w)} 0 0Z`,
      c,
    ) +
      P(
        `M0 0C${f(q * 0.3)} ${f(w * 0.1)} ${f(q * 0.7)} ${f(w * 0.1)} ${f(q)} 0C${f(q * 0.62)} ${f(w * 1.3)} ${f(q * 0.1)} ${f(w)} 0 0Z`,
        d,
        dark,
      ) +
      S(
        `M${f(q * 0.12)} 0Q${f(q * 0.45)} ${f(w * 0.08)} ${f(q * 0.78)} 0`,
        mix(c, "#fffbd8", 0.55),
        clamp(w * 0.22, 1.1, 2.3),
      ),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
const LIT = mix(C.grass, C.grassL, 0.55);
/** bush 的四圈叶子：第几片在哪、朝哪、多长、多亮（x、y 以半径为 1，根在原点） */
const lay = () =>
    [
      [13, 0.76, 0.44, 90, 450, 0.2, 0],
      [10, 0.56, 0.42, 108, 432, 0.28, 0.36],
      [7, 0.34, 0.4, 116, 424, 0.42, 0.68],
      [3, 0.14, 0.36, 205, 335, 0.56, 0.95],
    ].flatMap(([cnt, rad, len, a0, a1, up, tone], k) => {
      const m = cnt;
      return Array.from({ length: m }, (_, j) => {
        const deg = L(a0, a1, a1 - a0 > 340 ? j / m : j / (m - 1)),
          a = (deg * Math.PI) / 180,
          down = Math.sin(a) > 0;
        return {
          k,
          deg,
          down,
          len,
          tone,
          x: Math.cos(a) * (rad - len * 0.42),
          y: -up + Math.sin(a) * (rad * 0.94 - len * 0.42) * (down ? 0.32 : 1),
          ex: Math.cos(a) * rad * 1.2,
          ey: -up + Math.sin(a) * rad * (down ? 0.3 : 1),
        };
      });
    }),
  rings = lay();
const ground = (y = 50) => land(y),
  under = (r: number, y = 52) => shadow(33, y, r, 0.3, 3),
  pair = () => tuft(10.5, 59, 0.5) + tuft(54, 59.5, 0.45);
const first = [5, 9, 7, 3, 11, 16, 19, 31, 14, 25, 21, 27, 30, 17];
const rest = rings
    .map((_, i) => i)
    .filter((i) => !first.includes(i))
    .sort((a, b) => R(a + 60) - R(b + 60)),
  rank = rings.map((_, i) => (first.includes(i) ? first.indexOf(i) : first.length + rest.indexOf(i)));
/** 看得见枝条的一丛：q 从 0 到 1，叶子从枝头几片长到盖满 */
const airy = (q: number, x = 32, y = 50.5, r = 29.5) => {
  const n = L(7, rings.length + 1, q);
  const twigs = first
    .slice(0, 9)
    .map((i, j) => {
      const p = rings[i],
        px = x + p.x * r * 1.04,
        py = y + p.y * r;
      return S(
        `M${x} ${y + 1}Q${f(L(x, px, 0.22))} ${f(L(y, py, 0.62))} ${f(px)} ${f(py)}`,
        j % 2 ? C.trunk : C.trunkD,
        j < 5 ? 2.6 : 2.2,
      );
    })
    .join("");
  const dome = P(
    smooth([
      [x - r * 0.74, y],
      [x - r * 0.76, y - r * 0.45],
      [x - r * 0.42, y - r * 0.8],
      [x + r * 0.42, y - r * 0.8],
      [x + r * 0.76, y - r * 0.45],
      [x + r * 0.74, y],
      [x, y + r * 0.06],
    ]),
    mix(C.grassD, C.grassX, 0.8),
  );
  return (
    twigs +
    zoom(dome, ease(q, 0.4, 1), x, y) +
    rings
      .map((p, i) => ({ p, i }))
      .sort(
        (a, b) => a.p.k - b.p.k || Math.sin((a.p.deg * Math.PI) / 180) - Math.sin((b.p.deg * Math.PI) / 180),
      )
      .map(({ p, i }) => {
        const g = ease(clamp(n - rank[i])),
          l = r * p.len * 1.02 * g * (0.94 + R(i) * 0.12),
          lit = clamp(p.tone - p.ex * 0.2 + (R(i + 40) - 0.5) * 0.14),
          c = lit < 0.5 ? mix(C.grassD, C.grass, lit * 2) : mix(C.grass, C.grassL, lit * 2 - 1),
          sy = p.down ? 0.74 : 1;
        return g > 0.02
          ? G(
              round(0, 0, l, l * 0.42, p.deg + (R(i + 9) - 0.5) * 12, c),
              `translate(${f(x + p.x * r)} ${f(y + p.y * r)}) scale(1 ${sy})`,
            )
          : "";
      })
      .join("")
  );
};
export const art: Record<string, Art> = {
  /* ===== 地面 ===== */
  "ground.coverage": [
    "soil",
    (t) => {
      const r = L(9, 34, t),
        g = L(0.9, 2.2, t),
        q = ease(t, 0, 0.4);
      return inside(
        dirt() +
          sod(32, 34, r, C.soilD, 24, g) +
          sod(32, 32, r, C.grass, 24, g) +
          sod(32 - r * 0.2, 32 - r * 0.24, r * 0.56, C.grassL, 15, g * 0.9, 0.12, 0.8, 2) +
          sod(32 + r * 0.38, 32 + r * 0.42, r * 0.34 * q, C.grassD, 11, g * 0.8 * q, 0.12, 0.8, 4),
      );
    },
  ],
  "ground.patchContrast": [
    "grass",
    (t) => {
      const c = "#a9cf76",
        d = mix(c, C.grassX, L(0.07, 0.95, t)),
        l = mix(c, "#e3ed90", L(0.07, 1, t)),
        p = (x: number, y: number, r: number, q: string, seed: number) =>
          turf(x, y, r, q, 1.8, 0.1, r * 0.86, seed);
      return inside(
        p(13, 16, 23, d, 1) +
          p(50, 49, 23, d, 3) +
          p(53, 12, 16, l, 4) +
          p(14, 52, 18, l, 2) +
          wisp(33, 34, 1.15, mix(c, C.grassD, 0.55), 6) +
          wisp(13, 20, 1.15, mix(d, C.grassD, L(0.5, 0.3, t)), -8) +
          wisp(51, 52, 1.15, mix(d, C.grassD, L(0.5, 0.3, t)), 8) +
          wisp(53, 16, 1, mix(l, C.grass, 0.65), 4) +
          wisp(15, 56, 1, mix(l, C.grass, 0.65), -4),
      );
    },
  ],
  "ground.patchScale": [
    "grass",
    (t) => {
      const k = L(0.4, 2, t),
        d = ["", ""];
      for (let i = 0; i < 100; i++) {
        const a = i * 2.39996 + 2.4,
          o = 10.4 * Math.sqrt(i + 0.35) * k,
          x = 32 + Math.cos(a) * o,
          y = 32 + Math.sin(a) * o,
          r = 9.4 * k * (0.85 + R(i) * 0.35);
        if (i % 3 === 2 || x < -r * 1.3 || x > 64 + r * 1.3 || y < -r * 1.2 || y > 64 + r * 1.2) continue;
        const b = blot(x, y, r, i < 14 ? 15 : 10, L(0.9, 2.2, t), 0.1, 0.84, i);
        d[i % 3] += b;
      }
      return inside(P(d[0], C.grassD) + P(d[1], C.grassL));
    },
  ],
  "rules.rows": ["sky", (_, v) => ledge(v, 5.3, (i) => dusk(i / 5))],
  "rules.drop": [
    "sky",
    (t) => {
      const sp = L(1.6, 14, t),
        y = 15.5;
      return ledge(3, sp, (i) => dusk(i / 3), 6, y) + span(32, y + sp, y + sp * 2);
    },
  ],
  "rules.deep": ["sky", (t) => ledge(3, 9.5, (i) => dusk((i / 3) * L(0.02, 1, t)), 6, 20)],
  "rules.lean": [
    "sky",
    (t) => {
      const x = 32,
        one = (px: number, py: number, h: number, w: number, a: number, b: number, c: string, root = 0.6) =>
          G(blade(0, 0, h, w, b, c, 0.18, root), `translate(${f(px)} ${f(py)}) rotate(${f(a)})`),
        at = L(x + 3, x - 3, ease(t, 0, 0.45));
      let s = [0, 1, 2]
        .map((i) => {
          const y = 33 + i * 11.6,
            a = L(3, 58 + i * 22, t);
          return (
            one(at + L(1.5, 0, t), y + 3, 26, 8.8, a + 24 * L(0.2, 1, t), 3 * t, dusk(i * 0.3 + 0.38), 0.24) +
            one(at, y, 29, 8.8, a - 12 * t, 3 * t, dusk(i * 0.3 + 0.16), 0.24)
          );
        })
        .join("");
      s +=
        B(-6, 24, x + 6, 46, 4, C.soil) +
        B(-4, 58, x + 4, 12, 0, C.soilD) +
        [
          [9, 39, 1],
          [21, 47, 0],
          [8, 52, 1],
          [22, 35, 0],
        ]
          .map(([a, b, l]) => O(a, b, 5, l ? C.soilL : C.soilD, 2, 1, -8))
          .join("");
      return (
        s +
        many(5, (i) =>
          one(
            L(-1, 27, i / 4),
            28,
            17 + R(i) * 5,
            8,
            -3 + R(i + 5) * 6,
            0,
            i % 2 ? C.grassD : mix(C.grassD, C.grass, 0.5),
          ),
        ) +
        many(6, (i) => one(L(-3, 30, i / 5), 30, 12 + R(i + 9) * 3, 8, (R(i) - 0.5) * 8, 0, dusk(0)))
      );
    },
  ],
  "ground.edgeWidth": [
    "soil",
    (t) => {
      const e = L(33, 13, ease(t)),
        w = L(4, 50, t),
        side: [number, number][] = [[-9, -9]];
      for (let i = 0; i < 15; i++) {
        const y = -5 + i * 5.2,
          b = e + Math.sin(i * 0.9 + 1) * 2.2;
        side.push([b - 1.8, y], [b + 3.4 + R(i) * 1.6, y + 2.6]);
      }
      side.push([-9, 76]);
      const isles = [
          [0.1, 8, 5],
          [0.06, 24, 4.6],
          [0.12, 40, 5.4],
          [0.08, 56, 5],
          [0.34, 15, 4.6],
          [0.3, 31, 4],
          [0.36, 49, 4.8],
          [0.32, 62, 3.6],
          [0.58, 6, 3.6],
          [0.6, 24, 3.8],
          [0.56, 39, 3.4],
          [0.62, 57, 3.8],
          [0.84, 14, 2.9],
          [0.88, 33, 3],
          [0.82, 47, 2.8],
          [0.9, 60, 2.6],
        ].map(([u, y, r], i) => blot(e + u * w, y, r, 9, 1.3, 0.14, 0.85, i)),
        edge = soft(side),
        pick = (k: number[]) => isles.filter((_, i) => k.includes(i % 4)).join("");
      return inside(
        dirt() +
          G(P(edge + isles.join(""), C.soilD), "translate(1.2 1.5)") +
          P(edge, C.grass) +
          P(pick([0, 2]), C.grass) +
          P(pick([1]), C.grassL) +
          P(pick([3]), C.grassD) +
          [
            [5, 13],
            [6, 33],
            [5, 52],
          ]
            .map(([x, y], i) => wisp(x + (e - 13) * 0.35, y, 1, C.grassL, i * 9 - 8))
            .join("") +
          [
            [22, 23],
            [21, 44],
            [23, 60],
          ]
            .map(([x, y], i) => wisp(x, y, 1.1 * ease(e, 24, 33), C.grassL, i * 9 - 8))
            .join(""),
      );
    },
  ],
  "ground.edgeRoughness": [
    "soil",
    (t) => {
      const lobe = (q: number) => {
          const w = Math.sin(q * 6 + 0.9 + Math.sin(q * 2) * 0.6);
          return 1 + t * (0.155 * Math.tanh(w * 2) + 0.05 * Math.sin(q * 3 + 2) - 0.03);
        },
        N = 40;
      const edge = soft(
        Array.from({ length: N * 2 }, (_, j): [number, number] => {
          const i = j >> 1,
            a = ((i + R(i) * 0.25 + (j % 2) * 0.5) / N) * Math.PI * 2,
            q = 24.5 * lobe(a) + (j % 2 ? 1 : -1) * 1.5 * (0.7 + R(i + 13) * 0.6);
          return [32 + Math.cos(a) * q, 31.5 + Math.sin(a) * q * 0.96];
        }),
      );
      return inside(
        dirt() +
          G(P(edge, C.soilD), "translate(0 2)") +
          P(edge, C.grass) +
          sod(27, 25.5, 11.5, C.grassL, 16, 1.4, 0.1, 0.84, 2) +
          sod(40, 40, 6.5, C.grassD, 11, 1.2, 0.1, 0.84, 4),
      );
    },
  ],
  "ground.grainSize": [
    "soil",
    (t) => {
      const k = L(0.4, 1.75, t);
      let s = "";
      for (let i = 0; i < 190; i++) {
        const a = i * 2.39996,
          d = 7.8 * Math.sqrt(i) * k,
          x = 23 + Math.cos(a) * d * 1.25,
          y = 43 + Math.sin(a) * d * 0.86;
        if (x < -12 * k || x > 64 + 12 * k || y < -6 * k || y > 64 + 6 * k) continue;
        s += dab(
          x,
          y,
          k * (i ? 0.75 + R(i) * 0.25 : 1.1),
          i ? [C.soilD, C.soilL, mix(C.soilD, C.soilX, 0.25)][i % 3] : C.soilX,
          -20 + (R(i + 4) - 0.5) * 18,
        );
      }
      return inside(s + pencil(23 + 7 * k, 43 - 2 * k, L(0.95, 2, t)));
    },
  ],
  "ground.grainContrast": [
    "soil",
    (t) => {
      const q = L(0.15, 1, t);
      return inside(
        B(0, 0, 64, 64, 0, C.soil) +
          many(17, (i) => {
            const a = i * 2.39996,
              d = 9.2 * Math.sqrt(i + 0.2);
            return dab(
              32 + Math.cos(a) * d * 1.05,
              32 + Math.sin(a) * d * 0.9,
              1.12 + R(i) * 0.25,
              mix(C.soil, [C.soilX, "#fff3da", mix(C.soilX, C.trunkD, 0.35)][i % 3], q),
              -22 + (R(i + 4) - 0.5) * 20,
            );
          }),
      );
    },
  ],
  "area.shrubs": [
    "sky",
    (t) =>
      inside(
        land(36, C.grass, C.grassD, 5) +
          many(1 + t * 5, (i, _, g) =>
            bush([34, 13, 53, 24, 50, 8][i], [47, 45, 43, 60, 62, 63][i], [13, 9, 8.5, 12, 13.5, 9][i] * g),
          ),
      ),
  ],
};
/** 密叶灌木的几个数，键和它的旋钮一样 */
export const bushArt: Record<string, Art> = {
  spread: [
    "sky",
    (t) => ground() + under(L(12, 32, t)) + bush(32, 51, L(30, 23, t), { spread: L(0.44, 1.3, t) }),
  ],
  stem: [
    "sky",
    (t) => {
      const h = L(0, 28, t);
      return (
        ground() +
        under(15) +
        (h > 1 ? S(`M32 54V${f(54 - h)}`, C.trunkD, 3.6) : "") +
        bush(32, 53, 20, { stem: h }) +
        pair()
      );
    },
  ],
  full: ["sky", (t) => ground() + under(26) + airy(t)],
  leaf: [
    "sky",
    (t) => {
      const q = L(8, 25, t),
        at = [
          [29, 53, -166],
          [31, 52, -12],
          [30, 39, -150],
          [33, 37, -28],
          [32, 24, -134],
          [33, 23, -44],
        ],
        c = [C.grassX, C.grassX, C.grassD, C.grassD, C.grass, C.grass];
      return (
        S("M30 68Q29 44 33 18", C.trunkD, 3.4) +
        at
          .map(([x, y, a], i) =>
            round(
              x,
              y,
              q,
              q * 0.4,
              a,
              mix(c[i], i % 2 ? C.grassX : C.grassL, 0.15),
              mix(c[i], C.grassX, i % 2 ? 0.5 : 0.3),
              0.08,
            ),
          )
          .join("") +
        round(33, L(19, 26, t), q * 1.02, q * 0.42, -88, C.grassL, C.grass, 0.08)
      );
    },
  ],
  plump: [
    "sky",
    (t) => {
      const w = L(3, 12.5, t);
      return (
        big(32, 60, 36.5, w * 0.92, -148, C.grassD, C.grassX, 0.7) +
        big(32, 60, 36.5, w * 0.92, -32, C.grassD, C.grassX, 0.7) +
        big(32, 61, 56, w * 1.15, -90, C.grassL, C.grass)
      );
    },
  ],
  vary: [
    "sky",
    (t) =>
      ground() +
      under(27) +
      bush(32, 50.5, 29.5, {
        jitter: (i) => {
          const p = rings[i],
            k = clamp(0.5 + p.ex * 0.72 + (p.ey + 0.4) * 0.3) * 2 - 1;
          return k > 0
            ? mix(C.grass, "#285f4e", ease(k, 0, 0.7) * t)
            : mix(C.grass, "#dfe985", ease(-k, 0, 0.7) * t);
        },
      }),
  ],
  speck: [
    "sky",
    (t) =>
      ground() +
      under(27) +
      bush(32, 50.5, 29.5, {
        jitter: (i) =>
          mix(
            C.grass,
            ["#dfe985", "#2f6e58", C.grassL, C.grassD, "#a5cb62"][(i * 3 + (i > 12 ? 1 : 0)) % 5],
            t,
          ),
      }),
  ],
  hue: [
    "paper",
    (t, v) =>
      [
        [-170, 0],
        [-10, 4],
        [-131, 1],
        [-49, 3],
        [-90, 2],
      ]
        .map(([a, i]) => {
          const n = i - 2,
            h = 92 + (n < 0 ? n * 0.46 : n * 0.78) * v,
            s = 43 + (n < 0 ? 14 : -4) * Math.abs(n / 2) * t,
            l = 55 + (n < 0 ? 1 : -4) * Math.abs(n / 2) * t;
          return round(
            32,
            51,
            i === 2 ? 44 : i % 2 ? 38 : 29,
            i === 2 ? 12.5 : 11,
            a,
            hsl(h, s, l),
            hsl(h + 12 - 8 * t, s * 0.86, l - 11),
            0.05,
          );
        })
        .join(""),
  ],
  /* 六片叶子俯着看：先是两片两片叠在一起，再一片片让开，谁也不压谁 */
  apart: [
    "paper",
    (t) => {
      const e = ease(t),
        w = L(9.4, 8.4, e);
      return (
        [-90, 30, 150]
          .flatMap((a, i) =>
            [1, -1].map((s) => {
              const deg = a + s * L(6, 30, e),
                r = (deg * Math.PI) / 180,
                k = L(2, 4.4, e),
                x = 32 + Math.cos(r) * k,
                y = 33 + Math.sin(r) * k,
                c = s > 0 ? [C.grassD, C.grassD, "#6fae5c"][i] : [C.grassL, C.grass, LIT][i];
              return (
                round(x + 0.3, y + 1.3, 25, w, deg, C.grassX, "", 0, 0.5) +
                round(x, y, 25, w, deg, c, mix(c, C.grassX, 0.26), 0.06)
              );
            }),
          )
          .join("") +
        O(32, 33.4, 3.4, C.grassX) +
        O(31.7, 32.6, 2.6, C.grassL)
      );
    },
  ],
};
