/** 灌木的小图：圆球、花、高、舒展、尖塔、三叶、矮丛、绿篱、玫瑰、冬青，调哪种就画哪种 */
import { C, G, L, O, P, R, S, bush, clamp, clip, f, flower, kinds, leaf, many, mix, zoom } from "./kit";
import { berries, hollyLeaf, roseBush } from "./knobs-plants";
import { cloverLeaf } from "./parts";
import { air, measured, mute, paper, sky, taller, whole, type Pt, type Rule } from "./stage";
import { GREEN, SPRING, bent, contrast, sprig, type Tone } from "./trees";

const HOLLY = { light: "#6fae69", mid: "#4c9360", dark: "#35735a" };
/* ---------- 每种一个样子 ---------- */
const SPOTS: Pt[] = [
  [-8, -20],
  [9, -14],
  [-15, -9],
  [2, -8],
  [16, -5],
  [3, -25],
  [-5, -1],
  [-17, -18],
  [12, -23],
  [-9, -13],
  [20, -13],
  [6, 1],
];
/** 一丛上头的花或红果 */
const dotted = (n: number, r: number, k: number, kind: "pink" | "berry", x = 32, y = 55) =>
  many(n, (i, _, g) => {
    const [u, v] = SPOTS[i % 12];
    return kind === "pink"
      ? flower(x + u * k, y + v * k, r * g, { ...kinds.pink, elev: 78 })
      : berries(x + u * k, y + v * k, r * 0.5 * g, 3);
  });
/** 一根长枝：从根往外伸，两边对着长叶子 */
const arm = (deg: number, len: number, pairs = 3, size = 1, x = 32, y = 50) => {
  const a = (deg * Math.PI) / 180,
    bow = Math.cos(a) * 5,
    at = (s: number): Pt => [x + Math.cos(a) * len * s, y + Math.sin(a) * len * s + bow * bow * 0.18 * s * s];
  return (
    S(`M${f(x)} ${y}Q${at(0.5).map(f).join(" ")} ${at(1).map(f).join(" ")}`, "#7a8f4e", 2.2) +
    many(pairs, (j) => {
      const [u, v] = at(L(0.5, 0.86, pairs > 1 ? j / (pairs - 1) : 0.6)),
        l = 8.4 * size;
      return (
        leaf(u, v, l, l * 0.4, deg - 58, SPRING[1], SPRING[2], false) +
        leaf(u, v, l, l * 0.4, deg + 58, SPRING[0], SPRING[1], false)
      );
    }) +
    leaf(...at(0.96), 9 * size, 3.7 * size, deg, SPRING[0], SPRING[1], false)
  );
};
const FAN = [-90, -132, -50, -111, -69, -152, -30];
/** 尖塔灌木：一层层朝上的尖叶，下面的压着上面的 */
export const spire = (
  o: { wide?: number; tall?: number; n?: number; open?: number; belly?: number; len?: number; c?: Tone } = {},
) => {
  const { wide = 16, tall = 42, n = 7, open = 0.3, belly = 0.4, len = 1, c = GREEN } = o,
    half = (k: number) =>
      wide * ((1 - k) ** L(1.25, 0.62, belly) + Math.sin(k * Math.PI) * belly * 0.3) + 1.2,
    step = (tall - 9) / n,
    size = Math.min(17, step * 2.6) * len;
  return (
    P(
      `M${f(32 - half(0) * 0.8)} 57Q${f(32 - half(0.4) * 1.1)} ${f(57 - tall * 0.45)} 32 ${f(57 - tall * 0.9)}Q${f(32 + half(0.4) * 1.1)} ${f(57 - tall * 0.45)} ${f(32 + half(0) * 0.8)} 57Z`,
      c[3],
    ) +
    many(n, (a) => {
      const j = Math.ceil(n) - 1 - a,
        k = clamp((j + 0.2) / n),
        w = half(k),
        y = 57 - j * step,
        m = Math.max(1, Math.round(w / 4.6));
      return Array.from({ length: m * 2 + 1 }, (_, i) => (i - m) / m)
        .sort((p, q) => Math.abs(q) - Math.abs(p))
        .map((u) => {
          const lit = 0.42 - u * 0.42 + k * 0.36,
            t = lit > 0.72 ? 0 : lit > 0.34 ? 1 : 2;
          return leaf(
            32 + u * w * 0.76,
            y,
            size,
            size * 0.32,
            -90 + u * L(10, 78, open),
            c[t],
            mix(c[t], c[t + 1], 0.75),
            false,
          );
        })
        .join("");
    })
  );
};
/** 绿篱：方方的一长条，满是鼓包，越往下越暗。round 上头多圆 */
export const hedge = (
  o: { w?: number; h?: number; round?: number; c?: Tone; leaves?: number; x?: number; y?: number } = {},
) => {
  const { w = 52, h = 32, round = 0.4, c = GREEN, leaves = 7, x = 32, y = 57 } = o,
    r = L(3, Math.min(w / 2, h) * 0.98, round),
    a = x - w / 2,
    top = y - h,
    shape = `M${f(a)} ${f(y)}V${f(top + r)}Q${f(a)} ${f(top)} ${f(a + r)} ${f(top)}H${f(a + w - r)}Q${f(a + w)} ${f(top)} ${f(a + w)} ${f(top + r)}V${f(y)}Z`,
    /** 上沿在 u 处往下塌多少 */
    sag = (u: number) => {
      const d = Math.max(0, Math.abs(u) * (w / 2) - (w / 2 - r)) / r;
      return (1 - Math.sqrt(Math.max(0, 1 - d * d))) * r;
    },
    n = Math.max(3, Math.round(w / 9)),
    rows = Math.max(1, Math.ceil(h / 9));
  return (
    many(n, (_, k) => {
      const u = (k * 2 - 1) * 0.86;
      return O(x + (u * w) / 2, top + 4 + sag(u), 6.6, c[2], 5.6);
    }) +
    P(shape, c[2]) +
    clip(
      shape,
      many(rows, (j) => {
        const v = (j + 0.5) / rows,
          t = v < 0.34 ? 1 : v < 0.7 ? 2 : 3;
        return many(n + 1, (i) => {
          const u = ((i + (j % 2) * 0.5) / n) * 2 - 1.1,
            z = top + 6 + j * 9 + sag(u) * 0.8;
          return (
            O(x + (u * w) / 2, z + 1.4, 6.6, mix(c[t], c[3], t === 3 ? 0.6 : 0.5), 6) +
            O(x + (u * w) / 2 - 0.4, z, 6.2, c[t], 5.2) +
            (t === 1 && u < 0.5 ? O(x + (u * w) / 2 - 1.6, z - 1.6, 3.2, c[0], 2.4) : "")
          );
        });
      }),
    ) +
    many(leaves, (i, _, g) => {
      const u = [0.78, 0.2, 0.56, 0.9, 0.36, 0.12, 0.66][i % 7],
        v = [0.3, 0.42, 0.36, 0.56, 0.66, 0.7, 0.72][i % 7],
        t = [1, 0, 0, 1, 1, 0, 1][i % 7] as 0 | 1;
      return leaf(
        a + w * u,
        top + h * v,
        7.4 * g,
        3 * g,
        [40, 150, 70, 20, 110, 160, 60][i % 7],
        c[t],
        c[t + 1],
        false,
      );
    })
  );
};
type Kind = "round" | "flower" | "tall" | "spread" | "trefoil" | "low" | "rose" | "holly";
const body: Record<Kind, () => string> = {
  round: () => bush(32, 55, 22),
  flower: () => bush(32, 55, 22) + dotted(5, 4.6, 1.05, "pink"),
  tall: () => arm(-118, 34, 1) + arm(-66, 36, 1) + bush(32, 56, 19),
  spread: () => many(5, (i) => arm(FAN[i], 34)) + bush(32, 56, 15, { spread: 1.15 }),
  trefoil: () => bush(32, 56, 21) + clovers(5, 0.35),
  low: () => bush(32, 56, 14, { spread: 1.7 }),
  rose: () => whole(roseBush()),
  holly: () => bush(32, 55, 22, HOLLY) + dotted(6, 4.6, 1.05, "berry"),
};
/** 丛上清清楚楚的几片三叶。four 有几成是四瓣的 */
const clovers = (n: number, four: number, r = 6) =>
  many(n, (i, _, g) => {
    const [x, y] = [
        [24, 34],
        [40, 38],
        [18, 47],
        [32, 48],
        [47, 49],
        [33, 26],
      ][i % 6],
      k = clamp(four * 6 - [2, 0, 4, 1, 3, 5][i % 6]);
    return cloverLeaf(x, y, r * g, k > 0.5 ? 4 : 3, 0.5, i % 2 ? SPRING[1] : GREEN[0], (i * 37) % 60);
  });
const ids: Record<Kind, RegExp> = {
  round: /^round-bush$/,
  flower: /^flower-bush$/,
  tall: /^tall-bush$/,
  spread: /^spread-bush$/,
  trefoil: /^trefoil-bush$/,
  low: /^low-bush$/,
  rose: /^rose-bush$/,
  holly: /^holly-bush$/,
};
const each = (name: RegExp, kin: Kind[], draw: (k: Kind, t: number) => string): Rule[] =>
  kin.map((k): Rule => [name, sky((t) => draw(k, t)), ids[k]]);
/** 顶在哪 */
const TOP: Record<Kind, number> = {
  round: 30,
  flower: 30,
  tall: 18,
  spread: 14,
  trefoil: 31,
  low: 40,
  rose: 23,
  holly: 29,
};

/* ---------- 凑近看 ---------- */
/** 一根枝，左右各两片大叶：叶尖往下垂还是往外翘 */
const twig = (turn: number, a = 32) =>
  S("M32 68V12", C.trunk, 3.6) +
  (
    [
      [52, 29, 6.6, GREEN[1], GREEN[2]],
      [30, 26, 6, SPRING[1], SPRING[2]],
    ] as [number, number, number, string, string][]
  )
    .map(([y, l, w, c, d]) =>
      [1, -1].map((s) => G(bent(0, 0, l, w, -a, turn, c, d), `translate(32 ${y}) scale(${s} 1)`)).join(""),
    )
    .join("") +
  leaf(32, 15, 12, 4.4, -90, SPRING[0], SPRING[1]);

/** 几团拼成，各团错开多少 */
const clumps = (k: Kind, slip: number) => {
  const q = k === "holly" ? HOLLY : {},
    /* 不错开时三团叠成端端正正的一座，错开了高高低低 */
    at: [number, number, number][] = [
      [32 + 3 * slip, 47 - 9 * slip, 13],
      [L(23, 14, slip), L(56, 57, slip), L(13, 11, slip)],
      [L(41, 48, slip), L(56, 55, slip), L(13, 15, slip)],
    ];
  return at
    .map(
      ([x, y, r]) =>
        bush(x, y, r, q) +
        (k === "flower"
          ? dotted(2, 3.8, r / 21, "pink", x, y)
          : k === "holly"
            ? dotted(2, 3.8, r / 21, "berry", x, y)
            : "") +
        (k === "trefoil"
          ? cloverLeaf(x - r * 0.5, y - r * 0.42, r * 0.4, 3, 0.5, SPRING[1], 10) +
            cloverLeaf(x + r * 0.5, y - r * 0.5, r * 0.36, 3, 0.5, GREEN[0], 40) +
            cloverLeaf(x, y - r * 1.02, r * 0.38, 3, 0.5, SPRING[1], 0)
          : ""),
    )
    .join("");
};
/** 叶子稀还是密：里头的枝条露多少 */
const sparse = (n: number) =>
  S("M32 57Q26 46 16 38M32 57Q31 40 27 28M32 57Q35 42 41 29M32 57Q40 47 50 40", C.trunkD, 2.6) +
  Array.from({ length: 30 }, (_, i) => {
    const j = (i * 11) % 30,
      row = j < 12 ? 0 : j < 22 ? 1 : 2,
      m = [12, 10, 8][row],
      k = (j - [0, 12, 22][row] + 0.5) / m,
      a = Math.PI * (1 + k),
      r = [24, 16, 8][row],
      x = 32 + Math.cos(a) * r,
      y = 55 + Math.sin(a) * r * 1.16;
    return { x, y, deg: (a * 180) / Math.PI, lit: 0.5 - Math.cos(a) * 0.24 - (row ? 0 : 0.12), i };
  })
    .filter(({ i }) => i < n)
    .sort((a, b) => a.lit - b.lit)
    .map(({ x, y, deg, lit, i }) => {
      const g = clamp(n - i),
        t = lit > 0.56 ? 0 : lit > 0.36 ? 1 : 2,
        q = (deg * Math.PI) / 180;
      return leaf(
        x - Math.cos(q) * 5,
        y - Math.sin(q) * 5,
        12.5 * g,
        5 * g,
        deg,
        GREEN[t],
        GREEN[t + 1],
        false,
      );
    })
    .join("");
/** 斜着看的一段绿篱：前后多厚 */
const thickHedge = (d: number) => {
  const x0 = 32 - (27 + d) / 2,
    v: Pt = [d, -d * 0.46],
    y = 58,
    h = 30,
    side = `M${f(x0 + 27)} ${y}V${y - h + 4}L${f(x0 + 27 + v[0])} ${f(y - h + 4 + v[1])}V${f(y + v[1])}Z`,
    top = `M${f(x0 + 2)} ${y - h + 3}L${f(x0 + 2 + v[0])} ${f(y - h + 3 + v[1])}H${f(x0 + 27 + v[0])}L${f(x0 + 27)} ${y - h + 3}Z`;
  return (
    P(side, GREEN[3]) +
    many(Math.max(1, d / 7), (i) => {
      const k = (i + 0.5) / Math.max(1, d / 7);
      return leaf(x0 + 27 + v[0] * k, y - h * 0.4 + v[1] * k, 8, 3.2, 60, GREEN[2], GREEN[3], false);
    }) +
    P(top, GREEN[1]) +
    `<path d="${top}" fill="none" stroke="${GREEN[1]}" stroke-width="7" stroke-linejoin="round"/>` +
    many(Math.max(1, d / 6), (i, _, g) => {
      const k = (i + 0.5) / Math.max(1, d / 6);
      return (
        O(x0 + 11 + v[0] * k, y - h + 1.6 + v[1] * k, 5.4 * g, GREEN[0], 2.6 * g) +
        O(x0 + 23 + v[0] * k, y - h + 3 + v[1] * k, 4 * g, SPRING[0], 1.8 * g)
      );
    }) +
    hedge({ w: 29, h: h - 1, x: x0 + 13.5, round: 0.16, leaves: 5 })
  );
};

export const shrubs: Rule[] = [
  /* 整丛多高多宽 */
  ...each(/^多高$/, ["round", "flower", "tall", "trefoil", "low", "rose", "holly"], (k, t) =>
    taller(
      body[k](),
      TOP[k],
      t,
      { round: 1.3, flower: 1.3, trefoil: 1.26, holly: 1.3, low: 1.14, tall: 1.16, rose: 1.2, spread: 1 }[k],
      k === "low" ? 0.94 : 0.74,
      k === "low" ? 27 : 26,
    ),
  ),
  ...each(/^(多宽|铺多宽)$/, ["round", "flower", "tall", "trefoil", "low", "rose", "holly"], (k, t) => {
    const s = {
      round: 1.24,
      flower: 1.24,
      trefoil: 1.24,
      holly: 1.24,
      low: 1.16,
      tall: 1.1,
      rose: 1.2,
      spread: 1,
    }[k];
    return zoom(body[k](), L(0.44, 1.06, t) * s, 32, 57, L(0.94, 1.02, t) * (k === "low" ? 1.3 : 1.12));
  }),
  [
    /^多高$/,
    sky((t) => measured(spire({ tall: L(22, 52, t), wide: L(12.5, 16, t), n: L(4.4, 7, t) }), L(35, 6, t))),
    /spire/,
  ],
  [/^底下多宽$/, sky((t) => spire({ wide: L(6.5, 26, t), tall: 48 })), /spire/],
  [/^几层$/, sky((t) => spire({ n: L(3, 10, t), wide: 18, tall: 49 })), /spire/],
  [/^叶子往外张$/, sky((t) => spire({ open: t, wide: 13.5, tall: 47, n: 6 })), /spire/],
  [/^肚子多鼓$/, sky((t) => spire({ belly: L(-0.4, 1.5, t), wide: 16.5, tall: 48 })), /spire/],
  [/^叶子多长$/, sky((t) => spire({ len: L(0.55, 1.6, t), wide: 15, tall: 45, n: 5 })), /spire/],
  [/^上下深浅$/, sky((t) => spire({ c: contrast(GREEN, t), wide: 19, tall: 49 })), /spire/],
  /* 绿篱 */
  [/^多高$/, sky((t) => measured(hedge({ h: L(12, 47, t), w: 46, round: 0.3 }), L(43, 8, t))), /^hedge$/],
  [/^多厚$/, sky((t) => thickHedge(L(4, 27, t))), /^hedge$/],
  [/^上面多圆$/, sky((t) => hedge({ round: L(0.02, 1, t), h: 41, w: 54 })), /^hedge$/],
  [
    /^叶子多密$/,
    sky(
      (t) =>
        S("M8 57V26M20 57V22M32 57V24M44 57V22M56 57V26M6 47H58M6 35H58", C.trunkD, 2.4) +
        Array.from({ length: 40 }, (_, i) => {
          const j = (i * 17) % 40,
            c = j % 8,
            r = Math.floor(j / 8);
          return { x: 7 + c * 7.2 + (r % 2) * 3, y: 22 + r * 8.2, i, r };
        })
          .filter(({ i }) => i < L(7, 40, t))
          .sort((a, b) => b.r - a.r)
          .map(({ x, y, i, r }) => {
            const g = clamp(L(7, 40, t) - i),
              k = clamp(r + (x > 40 ? 1 : 0) - 1, 0, 2) as 0 | 1 | 2;
            return leaf(x, y - 5 * g, 12.5 * g, 5.2 * g, 60 + R(i + 3) * 60, GREEN[k], GREEN[k + 1], false);
          })
          .join(""),
    ),
    /^hedge$/,
  ],
  [
    /^顶上冒的嫩芽$/,
    sky(
      (t) =>
        mute(hedge({ h: 30 }), 0.3) +
        many(L(0.6, 8, t), (i, _, g) =>
          sprig(
            [32, 15, 48, 23, 40, 9, 55, 28][i],
            [29, 30, 30, 28, 28, 33, 33, 27][i],
            13 * g,
            [-90, -98, -80, -84, -96, -108, -72, -100][i],
          ),
        ),
    ),
    /^hedge$/,
  ],
  [/^上下深浅$/, sky((t) => hedge({ c: contrast(GREEN, t), h: 38, w: 54 })), /^hedge$/],
  /* 圆球、花、冬青 */
  ...each(/^几团拼成$/, ["round", "flower", "holly"], (k, t) =>
    many(L(1, 5, t), (i, _, g) => {
      const [x, y, r] = [
          [32, 57, 17],
          [16, 58, 13],
          [48, 58, 13],
          [24, 43, 13],
          [41, 42, 12.5],
        ][[0, 1, 2, 3, 4][i]],
        q = r * L(0.4, 1, g);
      return (
        bush(x, y, q, k === "holly" ? HOLLY : {}) +
        (k === "round" ? "" : dotted(3 * g, 3.9, q / 21, k === "flower" ? "pink" : "berry", x, y))
      );
    }),
  ),
  ...each(/^几团错开多少$/, ["round", "flower", "trefoil", "holly"], (k, t) => clumps(k, t)),
  [/^叶子多密$/, sky((t) => sparse(L(6, 30, t))), /^round-bush$/],
  [
    /^外面的叶簇$/,
    sky(
      (t) =>
        mute(bush(32, 56, 23), 0.3) +
        many(L(0.7, 9, t), (i, _, g) => {
          const a = [-60, -128, -92, -26, -156, -44, -110, -76, -142][i],
            q = (a * Math.PI) / 180;
          return sprig(32 + Math.cos(q) * 18, 46 + Math.sin(q) * 17, 13 * g, a);
        }),
    ),
    /^round-bush$/,
  ],
  [/^叶尖往外翘$/, paper((t) => twig(L(62, -58, t), 26)), /^round-bush$/],
  [/^叶尖往下垂$/, paper((t) => twig(L(-26, 96, t), 38)), /^tall-bush$/],
  [
    /^叶子掀起来$/,
    air(
      (t) =>
        P("M-2 58Q32 54 66 58V68H-2Z", C.soil) +
        /* 从侧面看篱笆的一面墙：叶子贴着，还是一片片掀开 */
        P("M-2-10H22V70H-2Z", GREEN[3]) +
        O(12, 4, 14, GREEN[2], 12) +
        O(10, 26, 14, GREEN[2], 12) +
        O(12, 48, 14, GREEN[2], 12) +
        [6, 22, 38, 54]
          .map((y, i) =>
            G(
              bent(
                0,
                0,
                25,
                6.4,
                L(76, -8, t),
                L(8, -34, t),
                i % 2 ? GREEN[1] : SPRING[1],
                i % 2 ? GREEN[2] : SPRING[2],
              ),
              `translate(${i % 2 ? 20 : 22} ${y - 6})`,
            ),
          )
          .join(""),
    ),
    /^hedge$/,
  ],
  [
    /^几朵花$/,
    sky((t) => mute(bush(32, 57, 25), 0.3) + dotted(L(0.7, 12, t), 5.2, 1.14, "pink")),
    /^flower-bush$/,
  ],
  /* 高灌木、舒展灌木、矮丛：伸出去的枝 */
  [
    /^旁边几簇$/,
    sky(
      (t) =>
        mute(bush(32, 52, 19), 0.3) +
        many(L(0.8, 8, t), (i, _, g) =>
          sprig(
            [15, 50, 24, 41, 6, 58, 33, 11][i],
            [58, 58, 60, 60, 56, 56, 61, 61][i],
            12 * g,
            [-104, -74, -96, -84, -112, -66, -90, -100][i],
          ),
        ),
    ),
    /^tall-bush$/,
  ],
  [
    /^伸出去的枝$/,
    sky((t) => many(L(0.25, 5, t), (i, _, g) => arm(FAN[i], 41 * g, 2 * g, g)) + mute(bush(32, 57, 18), 0.3)),
    /^tall-bush$/,
  ],
  [
    /^几根长枝$/,
    sky(
      (t) =>
        many(L(1, 7, t), (i, _, g) => arm(FAN[i], 42 * L(0.4, 1, g), 3, L(0.4, 1, g))) +
        mute(bush(32, 57, 13, { spread: 1.2 }), 0.3),
    ),
    /^spread-bush$/,
  ],
  [
    /^长枝多高$/,
    sky((t) =>
      measured(
        many(5, (i) => arm(FAN[i], L(15, 45, t), 3, L(0.7, 1, t))) +
          mute(bush(32, 57, 13, { spread: 1.2 }), 0.3),
        L(31, 3, t),
      ),
    ),
    /^spread-bush$/,
  ],
  [
    /^张得多开$/,
    sky(
      (t) =>
        many(5, (i) => arm(-90 + (FAN[i] + 90) * L(0.24, 1.7, t), 40)) +
        mute(bush(32, 57, 13, { spread: L(0.8, 1.3, t) }), 0.3),
    ),
    /^spread-bush$/,
  ],
  [
    /^中间那朵多大$/,
    sky(
      (t) =>
        mute(many(5, (i) => arm(FAN[i], 41))) +
        bush(32, 57, L(8, 21, t), { spread: 1.15 }) +
        sprig(32, L(53, 45, t), L(6, 15, t), -90),
    ),
    /^spread-bush$/,
  ],
  [
    /^几朵$/,
    sky((t) =>
      many(L(1.4, 7, t), (i, _, g) => {
        const [x, y] = [
          [32, 57],
          [17, 58],
          [47, 58],
          [25, 47],
          [40, 47],
          [7, 59],
          [57, 59],
        ][i];
        return bush(x, y, 10.5 * g, { spread: 1.15 });
      }),
    ),
    /^low-bush$/,
  ],
  [
    /^冒出几枝$/,
    sky(
      (t) =>
        many(L(0.25, 6, t), (i, _, g) => arm([-90, -116, -64, -103, -77, -128][i], 38 * g, 1, g)) +
        mute(bush(32, 57, 14, { spread: 1.7 }), 0.3),
    ),
    /^low-bush$/,
  ],
  [
    /^枝冒多高$/,
    sky((t) =>
      measured(
        many(3, (i) => arm([-90, -116, -64][i], L(14, 45, t), 2, L(0.8, 1, t))) +
          mute(bush(32, 57, 14, { spread: 1.5 }), 0.3),
        L(31, 3, t),
      ),
    ),
    /^low-bush$/,
  ],
  /* 三叶灌木 */
  [/^叶子多大$/, paper((t) => cloverLeaf(32, L(33, 37, t), L(9, 29, t), 3, 0.5)), /^(trefoil-bush|clover)$/],
  [
    /^四瓣的有几成$/,
    paper((t) =>
      /* 六片叶子，一片一片变成四瓣的；变了的亮一点 */
      many(6, (i) => {
        const x = 12 + (i % 3) * 20,
          y = i < 3 ? 18 : 47,
          k = clamp(t * 6 - [1, 4, 2, 5, 0, 3][i]),
          a = (i * 29) % 40;
        return (
          (k < 1 ? G(cloverLeaf(x, y, 9.6, 3, 0.5, GREEN[2], a), "", 1 - k) : "") +
          (k > 0 ? G(cloverLeaf(x, y, 9.8, 4, 0.5, GREEN[1], a + 20), "", k) : "")
        );
      }),
    ),
    /^(trefoil-bush|clover)$/,
  ],
  [
    /^叶子多大$/,
    paper((t) =>
      hollyLeaf(32 - L(9, 27, t) * 0.72, 32 + L(9, 27, t) * 0.7, L(19, 56, t), -44, "#5ba065", "#35735a"),
    ),
    /^holly-bush$/,
  ],
  [
    /^几簇叶子$/,
    sky(
      (t) =>
        mute(bush(32, 57, 23), 0.3) +
        many(L(1, 9, t), (i, _, g) => {
          const [x, y] = [
            [32, 38],
            [20, 45],
            [45, 45],
            [32, 52],
            [24, 31],
            [41, 31],
            [12, 52],
            [53, 52],
            [33, 25],
            [21, 56],
            [44, 56],
          ][i];
          return cloverLeaf(x, y, 7.4 * g, 3, 0.5, i % 2 ? SPRING[1] : GREEN[1], (i * 37) % 60);
        }),
    ),
    /^trefoil-bush$/,
  ],
  [
    /^探出头的$/,
    sky(
      (t) =>
        many(L(0.4, 7, t), (i, _, g) => {
          const x = [32, 18, 46, 25, 40, 11, 54][i],
            y = [13, 21, 20, 15, 17, 30, 30][i];
          return (
            S(`M${f(L(32, x, 0.5))} 46Q${f(L(32, x, 0.8))} 34 ${x} ${f(L(40, y, g))}`, GREEN[2], 2.2) +
            cloverLeaf(x, L(40, y, g), 7.6 * g, 3, 0.5, i % 2 ? SPRING[1] : GREEN[0], (x - 32) * 0.9)
          );
        }) + mute(bush(32, 57, 21), 0.3),
    ),
    /^trefoil-bush$/,
  ],
];
