/** 花草灌木自己的小图：麦子熟了几成、多肉叠几圈叶……树在 knobs-trees.ts */
import {
  C,
  G,
  L,
  O,
  P,
  S,
  blade,
  bush,
  clamp,
  clip,
  ease,
  f,
  flower,
  kinds,
  leaf,
  many,
  mix,
  zoom,
} from "./kit";
import * as p from "./parts";
import {
  air,
  grass,
  lake,
  mute,
  paper,
  pool,
  show,
  sky,
  whole,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";

/** 冬青叶：边上带尖角 */
export const hollyLeaf = (x: number, y: number, len: number, deg: number, c: string, d: string) =>
  G(
    P("M0 0Q5-3 6-9Q11-5 15-9Q18-4.500 24-6.500Q25-2 32 0Q25 2 24 6.500Q18 4.500 15 9Q11 5 6 9Q5 3 0 0Z", c) +
      P("M0 0H32Q25 2 24 6.500Q18 4.500 15 9Q11 5 6 9Q5 3 0 0Z", d) +
      S("M4 0H25", "#a9d066", 1.5, 0.8),
    `translate(${f(x)} ${f(y)}) rotate(${deg}) scale(${f(len / 32)})`,
  );
export const berry = (x: number, y: number, r: number) =>
  O(x, y, r, "#c5453c") +
  O(x - r * 0.12, y - r * 0.14, r * 0.84, "#e8604f") +
  O(x - r * 0.36, y - r * 0.38, r * 0.26, "#ffc9b8");
export const berries = (x: number, y: number, r: number, n: number) =>
  many(n, (i, _, g) => {
    const [a, b] = [
      [0, 0],
      [-1.5, -1.1],
      [1.5, -1.1],
      [-1.55, 0.95],
      [1.6, 0.9],
      [0, -2],
    ][i % 6];
    return berry(x + a * r, y + b * r, r * g);
  });

/** 尖塔灌木：一层层朝上的尖叶，下面的压着上面的。wide 是底下半宽 */
export const spire = (wide: number) =>
  many(8, (j) => {
    const k = 1 - j / 7,
      w = wide * (1 - k * 0.86),
      y = 57 - k * 38,
      n = Math.max(2, Math.round(2 + (w / 26) * 7));
    return Array.from({ length: n }, (_, i) => (i / (n - 1)) * 2 - 1)
      .sort((a, b) => Math.abs(b) - Math.abs(a))
      .map((u) =>
        leaf(
          32 + u * w * 0.72,
          y,
          16 - k * 2,
          5,
          -90 + u * L(14, 52, w / 26),
          mix(
            k > 0.5 ? C.grassL : C.grass,
            k > 0.5 ? C.grass : C.grassD,
            clamp((k > 0.5 ? 2 - k * 2 : 1 - k * 2) + (u > 0 ? 0.22 : 0)),
          ),
          mix(C.grassD, C.grassX, 1 - k),
          false,
        ),
      )
      .join("");
  });

/* ---------- 花 ---------- */
/** 三叶草的一根：梗加叶 */
export const cloverAt = (x: number, h: number, r: number, c: string, turn = 0) =>
  S(`M${f(L(32, x, 0.35))} 58Q${f(L(32, x, 0.8))} ${f(57 - h * 0.6)} ${f(x)} ${f(57 - h)}`, C.grassD, 2.6) +
  p.cloverLeaf(x, 57 - h, r, 3, 0.5, c, turn);
/** 铃兰的一只小铃铛，挂在 (x, y) */
const snowbell = (x: number, y: number, s: number, deg = 0) =>
  G(
    S("M0-4Q0-1 0 1", "#8dbd5e", 1.4) +
      P(
        "M-5 8C-5.500 1-3 0 0 0S5.500 1 5 8Q4.400 10.500 2.600 9Q1.400 11 0 9.200Q-1.400 11-2.600 9Q-4.400 10.500-5 8Z",
        "#fffdf5",
      ) +
      P("M1.500 0.200C4 0.600 5.500 2 5 8Q4.400 10.500 2.600 9Q3.200 4 1.500 0.200Z", "#dfe6d6"),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
/** 一串铃兰：梗从 (x, y) 往上，往 side 那边弯过去，花挂在后半截 */
export const bellStem = (
  x: number,
  y: number,
  h: number,
  side: number,
  bells: number,
  size: number,
  bow: number,
) => {
  const reach = side * (4 + bow * 13),
    top = y - h,
    a: Pt = [x, y],
    b: Pt = [x + side * 1.5, top - bow * 3],
    c: Pt = [x + reach * 1.15, top + bow * 9],
    at = (s: number): Pt => [
      (1 - s) * (1 - s) * a[0] + 2 * s * (1 - s) * b[0] + s * s * c[0],
      (1 - s) * (1 - s) * a[1] + 2 * s * (1 - s) * b[1] + s * s * c[1],
    ];
  return (
    S(`M${f(a[0])} ${f(a[1])}Q${f(b[0])} ${f(b[1])} ${f(c[0])} ${f(c[1])}`, "#7cb35c", 2.2) +
    many(bells, (i, _, g) => {
      const s = L(0.98, 0.4, bells > 1 ? i / (Math.ceil(bells) - 1) : 0),
        [u, v] = at(s);
      return snowbell(
        u + (i % 2 ? side * 1.4 : -side * 1.4),
        v + 2,
        size * g * L(1, 0.76, 1 - i / Math.max(1, bells)),
        side * (i % 2 ? -8 : 6),
      );
    })
  );
};
export const lilyLeaves = () =>
  leaf(32, 58, 31, 8.4, -152, C.grassD, C.grassX) + leaf(32, 58, 31, 8.4, -28, C.grass, C.grassD);
/** 鸢尾：三片往上立，三片往外垂 */
export const irisAt = (x: number, y: number, s: number, droop: number) => {
  const fall = (deg: number, c: string, d: string) =>
    G(
      P("M0 0C6-6 17-8 21-1C22 5 15 9 9 7C4 6 1 4 0 0Z", c) +
        P("M0 0C6 0 14 1 21-1C22 5 15 9 9 7C4 6 1 4 0 0Z", d, 0.7) +
        S("M3 0Q8-1.500 13-0.500", "#fbd35a", 2.6),
      `rotate(${f(deg)})`,
    );
  return G(
    P("M-2 0C-13-3-15-17-7-22C-1-20 1-8 0 0Z", "#8f86dc") +
      P("M2 0C13-3 15-17 7-22C1-20-1-8 0 0Z", "#7a70cb") +
      P("M0 1C-8-6-7-20 0-25C7-20 8-6 0 1Z", "#aaa3ee") +
      P("M0 1C-1-8 0-18 0-25C7-20 8-6 0 1Z", "#8f86dc", 0.6) +
      G(fall(L(-14, 74, droop), "#9189e0", "#7067c4"), "scale(-1 1)") +
      fall(L(-14, 74, droop), "#9189e0", "#7067c4") +
      G(
        P("M0-1C-6 2-7 13-4 18Q0 22 4 18C7 13 6 2 0-1Z", "#a29aea") + S("M0 2V9", "#fbd35a", 2.8),
        `scale(1 ${f(L(0.5, 1, droop))})`,
      ) +
      O(0, 0, 3, "#6d9a55"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
};
export const iris = (n: number) =>
  [-16, -9, 9, 16, 0]
    .map((b, i) => blade(32 + b * 0.3, 58, 25 + (i % 2) * 5, 5, b, i % 2 ? C.grass : C.grassD))
    .join("") +
  many(n, (i, _, g) => {
    const x = [32, 16, 48, 24, 41, 10, 54][i % 7],
      y = [23, 31, 29, 13, 14, 42, 41][i % 7];
    return S(`M32 58Q${f(L(32, x, 0.7))} 46 ${x} ${y}`, C.grassD, 2.2) + irisAt(x, y, 0.52 * g, 0.6);
  });
/** 玫瑰：一层层裹着的花瓣 */
export const roseAt = (x: number, y: number, r: number, open = 0.7, k = 0) => {
  const c = mix("#e58297", "#fbe3c0", k),
    l = mix("#f7b3c0", "#fff4dd", k),
    d = mix("#c65b76", "#e6bf8c", k),
    out = L(0.36, 1, open),
    core = L(0.78, 0.64, open);
  return r < 0.6
    ? ""
    : [0, 72, 144, 216, 288]
        .map((a) => {
          const q = ((a - 90) * Math.PI) / 180;
          return O(
            x + Math.cos(q) * r * 0.52 * out,
            y + Math.sin(q) * r * 0.52 * out,
            r * 0.52,
            a === 144 || a === 216 ? d : c,
          );
        })
        .join("") +
        O(x, y, r * core, l) +
        O(x + r * 0.05, y + r * 0.06, r * (core - 0.1), c) +
        P(
          `M${f(x - r * 0.4)} ${f(y - r * 0.02)}Q${f(x - r * 0.3)} ${f(y - r * 0.42)} ${f(x + r * 0.06)} ${f(y - r * 0.38)}Q${f(x + r * 0.38)} ${f(y - r * 0.3)} ${f(x + r * 0.34)} ${f(y + r * 0.04)}Q${f(x)} ${f(y - r * 0.22)} ${f(x - r * 0.4)} ${f(y - r * 0.02)}Z`,
          l,
        ) +
        S(
          `M${f(x - r * 0.14)} ${f(y + r * 0.04)}Q${f(x + r * 0.02)} ${f(y - r * 0.2)} ${f(x + r * 0.16)} ${f(y)}T${f(x - r * 0.06)} ${f(y + r * 0.2)}`,
          d,
          Math.max(1, r * 0.13),
        );
};
/** 尖尖的花苞，朝上 */
const bud = (x: number, y: number, s: number, deg: number, c = "#e58297", l = "#f7b3c0") =>
  G(
    P("M-5.500 0C-7-7-3-12 0-15C3-12 7-7 5.500 0Q0 4-5.500 0Z", c) +
      P("M-1-14C-4-11-6-6-4 0Q-2 1-0.500 1Q-3-6-1-14Z", l) +
      P("M-6.500-1L-7.500-8Q-3-5 0-1Q3-5 7.500-8L6.500-1Q5 5 0 5T-6.500-1Z", "#6fa856"),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
export const roseBush = (o: { roses?: number; buds?: number; open?: number; cream?: number } = {}): Parts => {
  const { roses = 5, buds = 0, open = 0.7, cream = 0 } = o,
    spot: Pt[] = [
      [32, 40],
      [19, 43],
      [45, 44],
      [25, 30],
      [40, 30],
      [32, 52],
    ];
  return [
    [
      "bud",
      many(buds, (i, _, g) => {
        const a = [-90, -122, -58, -148, -34, -106, -74, -166][i % 8],
          q = (a * Math.PI) / 180,
          x = 32 + Math.cos(q) * 27,
          y = 47 + Math.sin(q) * 33;
        return (
          S(`M32 46L${f(L(32, x, L(0.6, 1, g)))} ${f(L(46, y, L(0.6, 1, g)))}`, C.grassD, 2.2) +
          bud(x, y, 0.62 * g, (a + 90) * 0.8)
        );
      }),
    ],
    ["bush", bush(32, 56, 21)],
    [
      "rose",
      many(roses, (i, _, g) =>
        roseAt(spot[i % 6][0], spot[i % 6][1], 7 * g, open, clamp(cream * 6 - [2, 0, 4, 1, 3, 5][i % 6])),
      ),
    ],
  ];
};
/** 虞美人：四片大圆瓣，前后各两片兜成一只碗，当中一颗绿籽头。open 开几成 */
export const poppyAt = (x: number, y: number, r: number, open = 0.8, k = 0) => {
  const c = mix("#ee6b4b", "#f8c456", k),
    l = mix("#f98f6c", "#fde08a", k),
    d = mix("#cf4e3c", "#dd9b34", k),
    e = L(0.28, 1, open),
    /* 一片花瓣：根在当中，外沿起两道浅浪 */
    petal = (deg: number, q: number, col: string, wide = 1) =>
      G(
        P(
          `M0 0C${f(-r * 0.75 * wide)} ${f(-r * 0.12)} ${f(-r * 0.98 * wide)} ${f(-r * 0.75)} ${f(-r * 0.6 * wide)} ${f(-r * 0.98)}Q${f(-r * 0.3 * wide)} ${f(-r * 1.12)} 0 ${f(-r)}Q${f(r * 0.3 * wide)} ${f(-r * 1.12)} ${f(r * 0.6 * wide)} ${f(-r * 0.98)}C${f(r * 0.98 * wide)} ${f(-r * 0.75)} ${f(r * 0.75 * wide)} ${f(-r * 0.12)} 0 0Z`,
          col,
        ) +
          S(
            `M${f(-r * 0.2)} ${f(-r * 0.42)}L${f(-r * 0.32)} ${f(-r * 0.76)}M${f(r * 0.2)} ${f(-r * 0.42)}L${f(r * 0.32)} ${f(-r * 0.76)}`,
            mix(col, "#9c2f2c", 0.25),
            Math.max(0.9, r * 0.07),
          ),
        `translate(${f(x)} ${f(y)}) scale(1 ${f(q)}) rotate(${f(deg)})`,
      ),
    lift = L(-1.3, 0.72, ease(open, 0.1, 0.95));
  return (
    petal(0, L(1.5, 0.9, open), d, L(0.7, 1.1, open)) +
    petal(L(-20, -96, open), L(1.4, 0.95, open), c, e) +
    petal(L(20, 96, open), L(1.4, 0.95, open), c, e) +
    petal(180, lift, l, L(0.85, 1.05, open)) +
    G(
      O(x, y - r * 0.05, r * 0.4, "#8f2f2c", r * 0.32, 0.55) +
        many(12, (i) => {
          const a = (i / 12) * 6.283;
          return O(x + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.27 - r * 0.06, r * 0.07, "#46332f");
        }) +
        O(x, y - r * 0.06, r * 0.2, "#7f9a3c", r * 0.17) +
        O(x - r * 0.03, y - r * 0.1, r * 0.15, "#c4dc74", r * 0.11),
      "",
      ease(open, 0.5, 0.8),
    )
  );
};
export const poppies = (o: { n?: number; open?: number; buds?: number; second?: number } = {}): Parts => {
  const { n = 3, open = 0.8, buds = 0, second = 0 } = o;
  return [
    [
      "leaf",
      [-160, -128, -90, -52, -20]
        .map((a, i) => leaf(32, 58, 17, 5.6, a, i % 2 ? C.grass : C.grassD, C.grassX))
        .join(""),
    ],
    [
      "bloom",
      many(n, (i, _, g) => {
        const x = [32, 15, 49, 24, 42][i % 5],
          y = [18, 29, 27, 40, 41][i % 5];
        return (
          S(`M32 57Q${f(L(32, x, 0.75))} 44 ${x} ${y}`, C.grassD, 2) +
          poppyAt(x, y + 3, 8 * g, open, clamp(second * Math.ceil(n) - [1, 0, 2, 3, 4][i % 5]))
        );
      }),
    ],
    [
      "bud",
      many(buds, (i, _, g) => {
        const x = [22, 43, 9, 55, 30, 50, 15, 37][i % 8],
          y = [16, 15, 34, 36, 30, 47, 48, 42][i % 8],
          s = i % 2 ? 1 : -1;
        return (
          S(
            `M${f(L(32, x, 0.2))} 57Q${f(L(32, x, 0.8))} ${f(y + 6)} ${f(x - s * 4)} ${f(y - 4)}Q${f(x - s * 1)} ${f(y - 9)} ${f(x + s * 2)} ${f(y - 4)}`,
            C.grassD,
            2,
          ) +
          G(
            P("M-4.200 0C-5 6-3 11 0 13C3 11 5 6 4.200 0Q0-3-4.200 0Z", "#7cb35c") +
              P("M0.500-1.400Q5 6 0.500 12.800C3 11 5 6 4.200 0Q2-1.400 0.500-1.400Z", C.grassD) +
              P("M-1 2.500Q1.500 7 0 12.800Q-3 8-1 2.500Z", "#ee6b4b"),
            `translate(${f(x + s * 2)} ${f(y - 4)}) rotate(${-s * 12}) scale(${f(0.92 * g)})`,
          )
        );
      }),
    ],
  ];
};

/* ---------- 仙人掌、多肉 ---------- */
const GREEN = { c: "#6fae69", l: "#a3cf83", d: "#46875c" };
/** 一根带棱的柱子：左上 (x - w, y0)，圆头 */
export const column = (x: number, y0: number, y1: number, w: number, ribs: number, spines = 0.8) => {
  const n = Math.max(2, Math.round(ribs)),
    d = `M${f(x - w)} ${f(y1)}V${f(y0 + w)}A${f(w)} ${f(w)} 0 0 1 ${f(x + w)} ${f(y0 + w)}V${f(y1)}Z`,
    at = (i: number) => Math.sin(L(-1.35, 1.35, i / n)) * w;
  return (
    P(d, GREEN.c) +
    clip(
      d,
      many(n, (i) => {
        const a = at(i),
          b = at(i + 1),
          k = (a + b) / 2 / w;
        return (
          P(
            `M${f(x + b)} ${f(y1)}V${f(y0 + w)}Q${f(x + b)} ${f(y0 + w * 0.3)} ${f(x)} ${f(y0)}L${f(x + L(a, b, 0.62))} ${f(y0 + w)}V${f(y1)}Z`,
            GREEN.d,
            0.62,
          ) +
          (k < 0.3
            ? S(
                `M${f(x + L(a, b, 0.3))} ${f(y1)}V${f(y0 + w)}Q${f(x + L(a, b, 0.3))} ${f(y0 + w * 0.5)} ${f(x + a * 0.3)} ${f(y0 + w * 0.2)}`,
                GREEN.l,
                Math.max(0.9, (b - a) * 0.3),
              )
            : "")
        );
      }) +
        (spines > 0.02
          ? many(n, (i) =>
              many(Math.max(1, (y1 - y0) / L(15, 4.6, clamp(spines / 1.6))), (j) => {
                const u = x + L(at(i), at(i + 1), 0.4),
                  v = y0 + w * 0.7 + (j + (i % 2) * 0.5) * L(15, 4.6, clamp(spines / 1.6));
                return S(
                  `M${f(u - 1.3)} ${f(v - 0.9)}L${f(u + 1.3)} ${f(v + 0.9)}M${f(u + 1.3)} ${f(v - 0.9)}L${f(u - 1.3)} ${f(v + 0.9)}`,
                  "#fff6d8",
                  0.9,
                  0.95,
                );
              }),
            )
          : ""),
    )
  );
};
const cactusBloom = (x: number, y: number, r: number) =>
  [-64, 64, -34, 34, 0]
    .map((a) =>
      G(
        P(
          `M0 0C${f(-r * 0.4)} ${f(-r * 0.4)} ${f(-r * 0.24)} ${f(-r)} 0 ${f(-r * 1.15)}C${f(r * 0.24)} ${f(-r)} ${f(r * 0.4)} ${f(-r * 0.4)} 0 0Z`,
          a ? C.pink : C.pinkL,
        ),
        `translate(${f(x)} ${f(y)}) rotate(${a})`,
      ),
    )
    .join("") + O(x, y - r * 0.1, r * 0.24, C.sun, r * 0.18);
export const cactus = (
  o: { fat?: number; arms?: number; ribs?: number; spines?: number; bloom?: number } = {},
): Parts => {
  const { fat = 1, arms = 2, ribs = 6, spines = 0, bloom = 6 } = o,
    w = 9 * fat;
  return [
    [
      "arm",
      many(arms, (i, _, g) => {
        const s = i % 2 ? 1 : -1,
          y = [37, 33, 52, 49, 20, 16][i % 6],
          x = 32 + s * (w + [8, 8, 8, 8, 6.5, 6.5][i % 6]),
          top = y - [12, 13, 7, 8, 5, 5][i % 6];
        return (
          S(`M32 ${y}H${f(L(32, x, g))}V${f(L(y, top, g))}`, GREEN.d, 8.6) +
          S(`M32 ${y}H${f(L(32, x, g))}V${f(L(y, top, g))}`, GREEN.c, 6.4) +
          S(`M${f(32 + s * (w + 1))} ${f(y - 1.4)}H${f(L(32, x - 1.4, g))}V${f(L(y, top, g))}`, GREEN.l, 1.7)
        );
      }),
    ],
    ["body", column(32, 12, 58, w, ribs, spines)],
    ["bloom", bloom > 0.3 ? cactusBloom(32, 13.5, bloom) : ""],
  ];
};
/** 圆球仙人掌 */
export const globe = (x: number, y: number, r: number) =>
  O(x, y - r * 0.92, r, GREEN.c, r * 0.96) +
  [-0.66, 0, 0.66]
    .map((u) =>
      S(
        `M${f(x + u * r * 0.3)} ${f(y - r * 1.78)}Q${f(x + u * r * 1.5)} ${f(y - r)} ${f(x + u * r * 0.6)} ${f(y - r * 0.12)}`,
        u < 0 ? GREEN.l : GREEN.d,
        Math.max(1, r * 0.13),
      ),
    )
    .join("") +
  cactusBloom(x, y - r * 1.74, r * 0.62);
/** 多肉：尖叶一圈套一圈。flat 是压多扁（1 就是正对着看） */
export const rosette = (x: number, y: number, r: number, rings: number, red: number, flat = 1, seed = 0) =>
  many(rings, (j, _, g) => {
    const n = 8 - Math.min(3, j),
      m = Math.ceil(rings),
      len = r * (1 - j / (m + 0.6)) * L(0.6, 1, g),
      c = mix("#6fae8d", "#c9e3b6", j / m),
      tip = mix(c, "#e5715f", red);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 360 + j * 24 + seed;
      const w = len * 0.31;
      return G(
        P(
          `M0 0C${f(len * 0.25)} ${f(-w * 1.05)} ${f(len * 0.7)} ${f(-w * 1.25)} ${f(len)} 0C${f(len * 0.7)} ${f(w * 1.25)} ${f(len * 0.25)} ${f(w * 1.05)} 0 0Z`,
          mix(c, "#3f7f6a", 0.4),
        ) +
          P(
            `M0 0C${f(len * 0.25)} ${f(-w * 0.94)} ${f(len * 0.68)} ${f(-w * 1.08)} ${f(len * 0.94)} 0C${f(len * 0.68)} ${f(w * 0.7)} ${f(len * 0.25)} ${f(w * 0.6)} 0 0Z`,
            c,
          ) +
          (red > 0.02
            ? P(
                `M${f(len * (1 - 0.42 * red))} ${f(-w * 0.72 * Math.min(1, red * 1.4))}Q${f(len * 0.9)} ${f(-w * 0.42)} ${f(len)} 0Q${f(len * 0.9)} ${f(w * 0.42)} ${f(len * (1 - 0.42 * red))} ${f(w * 0.72 * Math.min(1, red * 1.4))}Q${f(len * (1.02 - 0.3 * red))} 0 ${f(len * (1 - 0.42 * red))} ${f(-w * 0.72 * Math.min(1, red * 1.4))}Z`,
                tip,
                Math.min(1, red * 3),
              )
            : ""),
        `translate(${f(x)} ${f(y)}) scale(1 ${f(flat)}) rotate(${f(a)})`,
      );
    }).join("");
  });
/** 侧着看的一朵多肉。open 张多开 */
export const artichoke = (x: number, y: number, s: number, open: number, red = 0.7) =>
  [
    [7, 25, 1],
    [6, 24, 0.76],
    [5, 22, 0.52],
    [3, 19, 0.28],
  ]
    .map(([n, len, k], j) => {
      const c = mix("#6fae8d", "#c9e3b6", j / 3.4),
        /* 外头的先画，中间的盖在上面 */
        order = Array.from({ length: n }, (_, i) => i - (n - 1) / 2).sort(
          (a, b) => Math.abs(b) - Math.abs(a),
        );
      return order
        .map((q) => {
          const u = q / ((n - 1) / 2);
          return G(
            P(`M0 0C6-8 ${f(len * 0.72)}-9 ${len} 0C${f(len * 0.72)} 9 6 8 0 0Z`, mix(c, "#3f7f6a", 0.42)) +
              P(`M0 0C6-7 ${f(len * 0.7)}-7.800 ${f(len - 1.4)} 0C${f(len * 0.7)} 5 6 4.500 0 0Z`, c) +
              P(
                `M${f(len * 0.72)}-4.500Q${f(len * 0.9)}-3 ${len} 0Q${f(len * 0.9)} 3 ${f(len * 0.72)} 4.500Q${f(len * 0.8)} 0 ${f(len * 0.72)}-4.500Z`,
                mix(c, "#e5715f", red),
              ),
            `translate(${f(x)} ${f(y)}) scale(${f(s)}) rotate(${f(-90 + u * L(34, 100, open) * k)})`,
          );
        })
        .join("");
    })
    .join("");

/* ---------- 麦子、油菜 ---------- */
/** 一穗麦子，(x, y) 是穗底 */
const ear = (x: number, y: number, s: number, deg: number, ripe = 1) => {
  const c = mix("#9cc765", "#f0c150", ripe),
    l = mix("#cfe58c", "#ffe08a", ripe),
    d = mix("#6da458", "#cf9436", ripe);
  return G(
    many(4, (i) => S(`M${i % 2 ? 2 : -2} ${f(-6 - i * 6)}L${i % 2 ? 8 : -8} ${f(-17 - i * 7)}`, d, 0.9)) +
      S("M0 2V-26", d, 1.8) +
      many(5, (i) =>
        [-1, 1]
          .map((q) =>
            G(
              O(0, 0, 2.7, q < 0 ? c : d, 4.6) + O(-0.7, -1, 1.2, q < 0 ? l : c, 2.6),
              `translate(${f(q * 3)} ${f(-3 - i * 5.4)}) rotate(${q * 24})`,
            ),
          )
          .join(""),
      ) +
      O(0, -30, 2.6, c, 4.8) +
      O(-0.6, -31, 1.1, l, 2.6),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
};
export const wheat = (x: number, h: number, s: number, bend: number, ripe = 1) => {
  const y = 58 - h,
    c = mix("#7cb35c", "#d9a94a", ripe);
  return (
    S(`M${f(x)} 60Q${f(x)} ${f(L(60, y, 0.6))} ${f(x + bend)} ${f(y)}`, c, 1.9) +
    ear(x + bend, y, s, bend * 3.4, ripe)
  );
};
/** 油菜花团：一簇四瓣小黄花 */
const rapeHead = (x: number, y: number, s: number, rough = false) =>
  G(
    O(0, 1, 7, "#d9a43a", 6) +
      (
        [
          [-6.5, 3],
          [6.5, 3],
          [0, 5],
          [-4, -4],
          [4, -4],
          [0, -1],
        ] as Pt[]
      )
        .map(([a, b], i) =>
          rough
            ? /* 一整片地里看不清瓣尖，四个圆就够，图也轻得多 */
              [0, 1, 2, 3]
                .map((q) => {
                  const t = q * 1.571 + i * 0.4;
                  return O(
                    a + Math.cos(t) * 2.5,
                    b + Math.sin(t) * 2.5,
                    2.5,
                    (i + q) % 2 ? "#fbd34f" : "#ffe57c",
                  );
                })
                .join("") + O(a, b, 1.3, "#a9c04f")
            : flower(a, b, 5.4, {
                ...kinds.yellow,
                n: 4,
                turn: i * 25,
                c: i % 2 ? "#fbd34f" : "#ffe272",
                l: "#fff0a8",
                d: "#e3a83a",
                core: "#a9c04f",
                coreD: "#7f9a3c",
              }),
        )
        .join("") +
      O(-1.5, -8, 1.7, "#c4dc74") +
      O(1.8, -8.5, 1.5, "#a9c95c"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const rape = (x: number, h: number, s: number, bend = 0) =>
  S(`M${f(x)} 60Q${f(x)} ${f(58 - h * 0.6)} ${f(x + bend)} ${f(58 - h)}`, "#6fa856", 2) +
  leaf(x, 58 - h * 0.36, 9, 3, x < 32 ? -30 : -150, C.grass, C.grassD, false) +
  rapeHead(x + bend, 56 - h, s, true);

/* ---------- 荷花 ---------- */
const padUp = (x: number, y: number, r: number, c: string, tilt = 0) =>
  G(
    O(0, 0, r, mix(c, C.grassX, 0.45), r * 0.5) +
      O(0, -1, r * 0.96, c, r * 0.44) +
      [-0.8, -0.35, 0.35, 0.8]
        .map((u) =>
          S(
            `M0-1L${f(u * r * 0.86)} ${f(-1 - r * 0.24)}M0-1L${f(u * r * 0.7)} ${f(-1 + r * 0.26)}`,
            C.grassL,
            1,
            0.8,
          ),
        )
        .join("") +
      O(0, -1, 1.4, C.grassL),
    `translate(${f(x)} ${f(y)}) rotate(${tilt})`,
  );
const lotusAt = (x: number, y: number, s: number) =>
  G(
    [-78, 78, -52, 52, -26, 26, 0]
      .map((a) =>
        G(
          P(
            "M0 2C-7-4-5-14 0-19C5-14 7-4 0 2Z",
            Math.abs(a) > 60 ? "#e88ba6" : Math.abs(a) > 20 ? "#f5a9bf" : "#fccfdb",
          ) + P("M0 2C2-5 2-13 0-19C5-14 7-4 0 2Z", "#dd7892", 0.35),
          `rotate(${a})`,
        ),
      )
      .join("") + P("M-6-1Q0-5 6-1Q3 4 0 4T-6-1Z", "#f8b9cb"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const podAt = (x: number, y: number, s: number) =>
  G(
    P("M-8-7Q-6 2-1.500 5H1.500Q6 2 8-7Z", "#7cae5c") +
      P("M1-7H8Q6 2 1.500 5H0.500Z", "#579a5b", 0.8) +
      O(0, -7, 8.4, "#a9cf76", 3.4) +
      [-5, -1.7, 1.7, 5].map((u, i) => O(u, -7 + (i % 2 ? 0.9 : -0.6), 1.25, "#547f45", 0.95)).join(""),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const lotus = (
  o: { up?: number; tall?: number; float?: number; blooms?: number; buds?: number; pods?: number } = {},
): Parts => {
  const { up = 3, tall = 1, float = 2, blooms = 1, buds = 1, pods = 0 } = o,
    rise = (x: number, y: number) =>
      S(`M${f(L(32, x, 0.75))} 58Q${f(x)} ${f(L(58, y, 0.5))} ${f(x)} ${f(y)}`, C.grassD, 2);
  return [
    [
      "up",
      many(up, (i, _, g) => {
        const x = [16, 48, 30, 57, 7, 40][i % 6],
          y = L(52, [27, 32, 20, 22, 38, 14][i % 6], tall);
        return rise(x, y) + padUp(x, y, 12 * g, i % 2 ? C.grass : "#7cb35c", i % 2 ? 6 : -6);
      }),
    ],
    [
      "float",
      many(float, (i, _, g) =>
        padUp(
          [13, 49, 31, 58, 4, 40][i % 6],
          [55, 57, 60, 51, 48, 50][i % 6],
          9.5 * g,
          i % 2 ? "#7cb35c" : C.grass,
        ),
      ),
    ],
    [
      "pod",
      many(pods, (i, _, g) => {
        const x = [33, 17, 49, 25, 42, 9][i % 6],
          y = [19, 28, 26, 40, 40, 42][i % 6];
        return rise(x, y) + podAt(x, y, 0.95 * g);
      }),
    ],
    [
      "bud",
      many(buds, (i, _, g) => {
        const x = [43, 20, 32, 54, 10, 26, 49, 38][i % 8],
          y = [22, 26, 14, 34, 38, 40, 45, 34][i % 8];
        return (
          rise(x, y) +
          G(
            P("M-5 0C-7-7-3-13 0-17C3-13 7-7 5 0Q0 4-5 0Z", "#f194ae") +
              P("M0-17C-3-13-7-7-5 0Q-3 1.500-1 1.800Q-4-7 0-17Z", "#fccfdb") +
              P("M-4.800-1Q0-4 4.800-1Q3 4 0 4T-4.800-1Z", "#8dbd5e"),
            `translate(${x} ${y}) scale(${f(0.9 * g)})`,
          )
        );
      }),
    ],
    [
      "bloom",
      many(blooms, (i, _, g) => {
        const x = [32, 15, 50, 24, 42, 8, 56, 33][i % 8],
          y = [23, 32, 30, 14, 13, 45, 44, 42][i % 8];
        return rise(x, y) + lotusAt(x, y, 0.72 * g);
      }),
    ],
  ];
};
const water = (d: (t: number, v: number) => string) => air((t, v) => d(t, v) + G(pool(54), "", 0.96));

/* ---------- 名字 → 小图 ---------- */
/** 俯看的一片浮叶。cut 缺口，turn 朝哪 */
const padTop = (x: number, y: number, r: number, turn: number, c: string) => {
  const e = (q: number, k = 1) =>
    `${f(x + Math.cos(turn + q) * r * k)} ${f(y + Math.sin(turn + q) * r * k * 0.8)}`;
  return (
    P(`M${f(x)} ${f(y + 1.4)}L${e(0.32)}A${f(r)} ${f(r * 0.8)} 0 1 1 ${e(-0.32)}Z`, mix(c, C.grassX, 0.6)) +
    P(`M${f(x)} ${f(y)}L${e(0.32, 0.97)}A${f(r * 0.97)} ${f(r * 0.776)} 0 1 1 ${e(-0.32, 0.97)}Z`, c) +
    [1.1, 1.9, 2.7, 3.6, 4.4, 5.2]
      .map((a) => S(`M${f(x)} ${f(y)}L${e(a, 0.74)}`, C.grassL, Math.max(1, r * 0.07), 0.8))
      .join("")
  );
};
const PADS: [number, number, number, number][] = [
  [21, 40, 13, 0.4],
  [46, 29, 12, 2.4],
  [44, 51, 10, 4.2],
  [17, 17, 10, 5.4],
  [55, 10, 7, 1.2],
];
const pads = (diff: number) =>
  PADS.map(([x, y, , a], i) =>
    padTop(x, y, 10.4 + [5, -4, 1.5, -2, -5][i] * diff, a, i % 2 ? C.grass : "#7cb35c"),
  ).join("");

export const plants: Rule[] = [
  /* 原来套了别的东西的图，换成自己的 */
  [
    /几片叶子/,
    lake((_, v) =>
      many(Math.min(5, v * 0.42), (i, _k, g) =>
        padTop(PADS[i][0], PADS[i][1], PADS[i][2] * g, PADS[i][3], i % 2 ? C.grass : "#7cb35c"),
      ),
    ),
    /^lily$/,
  ],
  [/叶子多大/, lake((t) => padTop(32, 34, L(11, 29, t), 0.7, "#7cb35c")), /^lily$/],
  [/大小差多少/, lake((t) => pads(t)), /^lily$/],
  [
    /几朵花/,
    lake(
      (_, v) => mute(pads(0.3), 0.3) + many(v, (i, _k, g) => lotusAt(PADS[i][0], PADS[i][1] + 2, 0.66 * g)),
    ),
    /^lily$/,
  ],
  [
    /叶子多大/,
    water((t) => S("M32 60V30", C.grassD, 3) + padUp(32, 30, L(10, 29, t), "#7cb35c", -5)),
    /lotus/,
  ],
  [/几片叶子/, sky((t) => p.hostaOf(0.4, 0.3, Math.round(L(3, 13, t)))), /hosta/],
  [/几棵/, sky((t) => p.cloversOf(L(1, 6, t), 0.5, 0, 8)), /clover/],
  [
    /大小差多少/,
    grass((t) =>
      [
        [20, 22, 1],
        [45, 20, -1],
        [20, 47, -0.7],
        [46, 47, 0.8],
      ]
        .map(([x, y, k], i) => rosette(x, y, 11.5 + k * 5.4 * t, 3, 0.7, 1, i * 17))
        .join(""),
    ),
    /succulent/,
  ],
  [
    /花开几成/,
    paper(
      (t) =>
        S("M32 68V46", C.grassD, 3.6) +
        [-140, -40, -90 + 180].map((a) => leaf(32, 40, 22, 6, a, "#6fa856", C.grassD)).join("") +
        roseAt(32, 31, L(17, 26, t), t),
    ),
    /rose/,
  ],
  [/第二种颜色/, sky((t) => show(roseBush({ roses: 6, cream: t }), "rose", "bush")), /rose/],
  [/几朵花/, sky((t) => show(roseBush({ roses: L(0.6, 6, t) }), "rose")), /rose/],
  [/花多大/, paper((t) => roseAt(32, 32, L(10, 27, t))), /rose/],
  [
    /一簇几颗/,
    paper(
      (_, v) =>
        mute(
          hollyLeaf(32, 34, 31, -160, "#579a5b", "#35735a") +
            hollyLeaf(32, 34, 31, -20, "#6aac58", "#3f8a5c") +
            hollyLeaf(32, 34, 29, 90, "#4c9360", "#35735a"),
          0.34,
        ) + berries(32, 31, 7.6, v),
    ),
    /holly/,
  ],
  [
    /几簇红果/,
    sky(
      (t) =>
        mute(bush(32, 57, 29), 0.32) +
        many(L(0.5, 9, t), (i, _, g) =>
          berries([32, 19, 45, 26, 39, 32, 12, 52, 32][i], [31, 36, 37, 47, 48, 40, 47, 49, 53][i], 3 * g, 3),
        ),
    ),
  ],
  [
    /果子多大/,
    paper(
      (t) =>
        hollyLeaf(34, 35, 32, -164, "#579a5b", "#35735a") +
        hollyLeaf(30, 35, 32, -16, "#6aac58", "#3f8a5c") +
        hollyLeaf(32, 36, 28, 90, "#4c9360", "#35735a") +
        berries(32, 35, L(3.4, 9.6, t), 3),
    ),
    /holly/,
  ],
  /* 三叶草、草 */
  [
    /最高的多高/,
    sky(
      (t) =>
        mute(cloverAt(15, 17, 8, C.grass, -14) + cloverAt(49, 19, 8, "#7cb35c", 14)) +
        cloverAt(32, L(14, 46, t), 10.5, C.grass),
    ),
  ],
  [
    /高矮差多少/,
    sky((t) =>
      [0, 1, 2, 3]
        .map((i) =>
          cloverAt(
            10 + i * 14.7,
            27 + [-15, 16, -4, 9][i] * t,
            7.6,
            i % 2 ? C.grass : "#7cb35c",
            (i - 1.5) * 8,
          ),
        )
        .join(""),
    ),
    /clover/,
  ],
  [
    /高矮差多少/,
    sky((t) =>
      [0, 1, 2, 3, 4]
        .map((i) => wheat(8 + i * 12, 27 + [-9, 11, -14, 6, -3][i] * t, 0.56, (i - 2) * 0.9))
        .join(""),
    ),
    /wheat/,
  ],
  [
    /高矮差多少/,
    sky((t) => [0, 1, 2, 3].map((i) => rape(9.5 + i * 15, 31 + [-13, 12, -6, 6][i] * t, 0.82)).join("")),
    /rapeseed/,
  ],
  [
    /几个白点/,
    sky(
      (t) =>
        mute(p.mushroomOf(32, 56, 25, 1.25, 16, 1.4, 0), 0.3) +
        many(L(0.01, 8, t), (i, _, g) =>
          O(
            32 + [-10, 7, -1, 16, -17, 5, -8, 13][i],
            36 + [-8, -14, -4, -5, -1, -1, -17, -9][i],
            [4.6, 3.8, 4, 3.2, 2.8, 2.8, 3, 2.4][i] * g,
            C.cream,
            [3.8, 3.1, 3.4, 2.9, 2.6, 2.4, 2.3, 2.1][i] * g,
          ),
        ),
    ),
    /^mushrooms$/,
  ],
  [/白点多大/, sky((t) => p.mushroomOf(32, 56, 25, 1.25, 16, 1.4, L(0.5, 1.7, t))), /^mushrooms$/],
  [
    /低头多少/,
    sky((t) =>
      [3, 22, 41]
        .map((x, i) => {
          const b = L(4, 12, t),
            y = 27 - (i % 2) * 5 + b * 0.3;
          return (
            S(`M${x} 60Q${x} ${f(y + 1)} ${f(x + b)} ${f(y)}`, "#d9a94a", 2.2) +
            ear(x + b, y, 0.78, L(4, 132, t))
          );
        })
        .join(""),
    ),
    /wheat/,
  ],
  [
    /多密/,
    sky((t) =>
      many(L(2, 13, t), (i, _, g) =>
        wheat(
          [22, 42, 32, 12, 52, 27, 37, 17, 47, 7, 57, 24, 40][i],
          [27, 25, 31, 24, 27, 22, 24, 30, 31, 28, 23, 33, 34][i] * L(0.7, 1, g),
          0.52 * L(0.5, 1, g),
          (i % 3) - 1,
        ),
      ),
    ),
    /wheat/,
  ],
  [
    /多密/,
    sky((t) =>
      many(L(2, 10, t), (i, _, g) =>
        rape(
          [20, 44, 32, 9, 55, 26, 38, 15, 49, 32][i],
          [30, 28, 38, 25, 32, 20, 22, 39, 40, 27][i] * L(0.7, 1, g),
          0.66 * L(0.4, 1, g),
        ),
      ),
    ),
    /rapeseed/,
  ],
  [/麦穗多大/, paper((t) => S("M34 66Q33 60 32 50", "#d9a94a", 3) + ear(32, 56, L(0.68, 1.62, t), 4))],
  [
    /熟了几成/,
    sky(
      (t) =>
        [12, 32, 52]
          .map((x, i) => wheat(x, i % 2 ? 28 : 21, 0.92, (i - 1) * 2, clamp(t * 1.24 - [0.12, 0, 0.24][i])))
          .join(""),
      60,
    ),
  ],
  [
    /花团多大/,
    paper(
      (t) =>
        S("M32 66V34", "#6fa856", 3.4) +
        leaf(32, 58, 16, 4.6, -30) +
        leaf(32, 60, 16, 4.6, -150) +
        rapeHead(32, 32, L(0.9, 2.5, t)),
    ),
  ],
  [
    /一枝几朵花/,
    paper(
      (t) =>
        S("M32 66V30", "#6fa856", 3.4) +
        many(L(2, 9, t), (i, _, g) => {
          const [x, y] = [
            [32, 20],
            [20, 31],
            [45, 31],
            [32, 36],
            [18, 15],
            [46, 15],
            [9, 26],
            [56, 26],
            [32, 7],
          ][i];
          return (
            S(`M32 44L${x} ${y}`, "#8dbd5e", 2) +
            flower(x, y, 8.6 * g, { ...kinds.yellow, n: 4, turn: 45, core: "#a9c04f", coreD: "#7f9a3c" })
          );
        }),
    ),
    /rapeseed/,
  ],
  /* 花 */
  [/几朵花/, sky((t) => show(poppies({ n: L(1, 5, t) }), "bloom")), /poppy/],
  [/花多大/, paper((t) => poppyAt(32, L(33, 35, t), L(10, 26, t), 0.86)), /poppy/],
  [
    /花开几成/,
    paper((t) => S("M32 66V50", C.grassD, 3) + poppyAt(32, L(51, 34, ease(t, 0.3, 1)), 24, t)),
    /poppy/,
  ],
  [/第二种颜色/, sky((t) => show(poppies({ n: 5, second: t }), "bloom")), /poppy/],
  [/外瓣垂多少/, paper((t) => S("M32 66V36", C.grassD, 3.2) + irisAt(32, 34, 1.18, t))],
  [/几朵花/, sky((t) => iris(L(1, 7, t))), /iris/],
  [/花多大/, paper((t) => irisAt(32, L(35, 36, t), L(0.55, 1.35, t), 0.62)), /iris/],
  [
    /几串花/,
    sky(
      (t) =>
        lilyLeaves() +
        many(L(1, 6, t), (i, _, g) =>
          bellStem(
            32 + [-1, 2, -5, 6, -9, 10][i],
            57,
            [40, 34, 26, 24, 15, 13][i],
            [-1, 1, -1, 1, -1, 1][i],
            4,
            0.66 * g,
            [0.7, 0.9, 1.1, 1.2, 1.1, 1.1][i],
          ),
        ),
    ),
  ],
  [/一串几朵/, sky((t) => mute(lilyLeaves()) + bellStem(17, 58, 46, 1, L(2, 9, t), 1.05, 1.5))],
  [/铃铛多大/, sky((t) => mute(lilyLeaves()) + bellStem(17, 58, 46, 1, 4, L(0.6, 1.7, t), 1.4))],
  [/茎往下弯/, sky((t) => mute(lilyLeaves()) + bellStem(L(31, 18, t), 58, 44, 1, 5, 0.92, L(0, 1.9, t)))],
  /* 荷花 */
  [/立叶多高/, water((t) => show(lotus({ tall: L(0.12, 1.2, t), blooms: 0, buds: 0 }), "up"))],
  [/几片立叶/, water((t) => show(lotus({ up: L(0.5, 6, t), blooms: 0, buds: 0 }), "up"))],
  [/几片浮叶/, lake((t) => p.lilyOf(L(1, 6, t), 0.4, 1, 0))],
  [/几朵开的花/, water((_, v) => show(lotus({ blooms: v, buds: 0 }), "bloom")), /lotus/],
  [/几只莲蓬/, water((_, v) => show(lotus({ blooms: 0, buds: 0, pods: v }), "pod")), /lotus/],
  [
    /花多大/,
    paper((t) => S("M32 66V48", C.grassD, 3) + lotusAt(32, L(42, 50, t), L(0.85, 2.1, t))),
    /lotus|lily$/,
  ],
  /* 仙人掌 */
  [/多胖/, sky((t) => show(cactus({ fat: L(0.55, 1.9, t), arms: 0, ribs: 6 }), "body", "bloom")), /cactus/],
  [/几根胳膊/, sky((_, v) => show(cactus({ arms: v }), "arm"))],
  [
    /几道棱/,
    sky((_, v) => cactusBloom(32, 11, 8) + column(32, 8, 70, 20, L(3, 10, clamp((v - 5) / 9)), 0), 62),
    /cactus/,
  ],
  [/刺多密/, sky((_, v) => cactusBloom(32, 11, 8) + column(32, 8, 70, 20, 5, v), 62)],
  [
    /旁边几个圆球/,
    sky(
      (_, v) =>
        mute(zoom(whole(cactus({ arms: 1 })), 0.94, 32, 57)) +
        many(v, (i, _k, g) =>
          globe([14, 50, 26, 40, 56][i], [59, 59, 62, 61, 48][i], [8, 9, 6, 6.5, 5][i] * g),
        ),
    ),
  ],
  [
    /圆球多大/,
    sky((t) => mute(G(whole(cactus({ arms: 0 })), "translate(-14 0)")) + globe(43, 59, L(6, 15.5, t))),
    /cactus/,
  ],
  [
    /花多大/,
    sky((_, v) => column(32, 28, 70, 17, 5, 0.8) + (v > 0.05 ? cactusBloom(32, 30, 12 * v) : ""), 62),
    /cactus/,
  ],
  /* 多肉 */
  [
    /几朵/,
    grass((_, v) =>
      many(v, (i, _k, g) =>
        rosette(
          [32, 14, 50, 16, 48, 32, 32][i],
          [32, 17, 16, 50, 50, 9, 56][i],
          [15, 11, 11.5, 11, 11, 9, 9.5][i] * g,
          3,
          0.7,
          1,
          i * 17,
        ),
      ),
    ),
    /succulent/,
  ],
  [/叠几圈叶/, paper((_, v) => rosette(32, 32, 28, v, 0.5)), /succulent/],
  [/张多开/, sky((t) => artichoke(32, 54, 1.12, t)), /succulent/],
  [
    /垫多高/,
    sky((t) => {
      const y = L(54, 32, t);
      return (
        P(
          `M${f(L(24, 14, t))} 58Q${f(L(27, 22, t))} ${f(y - 2)} 32 ${f(y - 2)}T${f(L(40, 50, t))} 58Z`,
          C.soilX,
        ) +
        P(
          `M${f(L(24, 14, t))} 58Q${f(L(27, 22, t))} ${f(y - 2)} 32 ${f(y - 2)}Q28 ${f(L(58, y, 0.5))} 27 58Z`,
          C.soilD,
        ) +
        artichoke(32, y, 0.98, 0.86)
      );
    }),
    /succulent/,
  ],
  [/叶尖红几成/, paper((t) => rosette(32, 32, 28, 4, t))],
  [/几枝花苞/, sky((_, v) => show(roseBush({ buds: v, roses: 4 }), "bud"))],
  [/几根穗子/, sky((t) => p.plumesOf(L(0.01, 5, t)))],
  [/穗子多大/, sky((t) => mute(p.plumesOf(0.01)) + p.plumeOf(27, 52, L(0.62, 1.42, t), 0.8))],
  [/穗子多垂/, sky((t) => S("M27 60Q26 50 26 44", "#a9b56c", 2.6) + p.plumeOf(26, 46, 1.25, t))],
  [
    /叶子多高/,
    sky(
      (t) =>
        mute(p.plumesOf(2)) +
        [-15, -8, 0, 8, 15]
          .map((b, i) =>
            blade(
              32 + b * 0.62,
              58,
              L(14, 50, t) * [0.74, 0.92, 1, 0.88, 0.7][i],
              6,
              b * 0.7,
              i % 2 ? C.grassL : C.grass,
            ),
          )
          .join(""),
    ),
    /reed/,
  ],
  [/几个花苞/, sky((_, v) => show(poppies({ n: 1, buds: v }), "bud")), /poppy/],
  [/几个花苞/, water((_, v) => show(lotus({ blooms: 0, buds: v }), "bud")), /lotus/],
];
