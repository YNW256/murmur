/** 小图共用的画具。64 格，扁平色块，不描边；光从左上来，暗面用偏冷的深色块，不用渐变。
 *  同一样东西（草叶、花、灌木、云、球……）全站只用这里的画法。 */
export const C = {
  /* 草 */ grass: "#8dbd5e",
  grassL: "#c4dc74",
  grassD: "#579a5b",
  grassX: "#35735a",
  /* 土 */ soil: "#efcb9c",
  soilL: "#f9e2bf",
  soilD: "#d6a475",
  soilX: "#ad7a53",
  /* 花 */ pink: "#f5a3b7",
  pinkL: "#fcd0da",
  pinkD: "#dd7892",
  white: "#fffaf0",
  whiteD: "#e6dcc6",
  sun: "#f8cf55",
  sunL: "#fdeaa0",
  sunD: "#e3a33c",
  /* 天 */ sky: "#cfe8e6",
  skyD: "#a9d2d4",
  cloud: "#fffdf5",
  cloudD: "#d9e6e2",
  shade: "#4d7571",
  /* 杂 */ trunk: "#b07f57",
  trunkD: "#875c3f",
  cream: "#fffaea",
  creamD: "#e8dcc0",
  ink: "#3e4a38",
};
/** 小图的四种底：天空（侧看）、草地（俯看或影子）、泥土、纸（只讲一个东西） */
export const tones = { sky: "#d3e9e5", grass: "#a9cf76", soil: "#f3d7ae", paper: "#f1e9d0" } as const;
export type Tone = keyof typeof tones;
/** t：滑块位置 0–1，一定要连续（开关和复位会从 0 渐变到 1）；v：真实数值 */
export type Art = [tone: Tone, draw: (t: number, v: number) => string];

/* ---------- 基本工具 ---------- */
export const L = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** t 在 a–b 之间时从 0 走到 1，两头缓 */
export const ease = (t: number, a = 0, b = 1) => {
  const q = clamp((t - a) / (b - a));
  return q * q * (3 - 2 * q);
};
export const f = (n: number) => +n.toFixed(2);
/** 固定的伪随机 0–1，同一个 i 永远一样 */
export const R = (i: number) => {
  const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return s - Math.floor(s);
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const p = rgb(a),
    q = rgb(b);
  return (
    "#" +
    p
      .map((n, i) =>
        Math.round(L(n, q[i], clamp(t)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
export const hsl = (h: number, s: number, l: number) => {
  h = ((h % 360) + 360) % 360;
  s = clamp(s / 100);
  l = clamp(l / 100);
  const k = (n: number) => (n + h / 30) % 12,
    a = s * Math.min(l, 1 - l),
    c = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return (
    "#" +
    [0, 8, 4]
      .map((n) =>
        Math.round(c(n) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
const o = (v: number) => (v >= 0.995 ? "" : ` opacity="${f(clamp(v))}"`);
/** 填充路径 */ export const P = (d: string, c: string, a = 1) => `<path d="${d}" fill="${c}"${o(a)}/>`;
/** 圆头线 */ export const S = (d: string, c: string, w: number, a = 1) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${o(a)}/>`;
/** 椭圆 */ export const O = (x: number, y: number, rx: number, c: string, ry = rx, a = 1, turn = 0) =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(Math.max(0, rx))}" ry="${f(Math.max(0, ry))}" fill="${c}"${o(a)}${turn ? ` transform="rotate(${f(turn)} ${f(x)} ${f(y)})"` : ""}/>`;
/** 圆角方 */ export const B = (x: number, y: number, w: number, h: number, r: number, c: string, a = 1) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(Math.max(0, h))}" rx="${f(r)}" fill="${c}"${o(a)}/>`;
/** 成组变换 */ export const G = (inner: string, tf: string, a = 1) =>
  `<g transform="${tf}"${o(a)}>${inner}</g>`;
export const spin = (inner: string, deg: number, x = 32, y = 32) =>
  G(inner, `rotate(${f(deg)} ${f(x)} ${f(y)})`);
export const zoom = (inner: string, k: number, x = 32, y = 32, ky = k) =>
  G(inner, `translate(${f(x)} ${f(y)}) scale(${f(k)} ${f(ky)}) translate(${f(-x)} ${f(-y)})`);
/** 重复：k 是 0–1 的位置。个数可以是小数，最后一个按比例长大用 grow */
export const many = (n: number, fn: (i: number, k: number, grow: number) => string) => {
  const m = Math.ceil(n - 1e-6);
  return Array.from({ length: Math.max(0, m) }, (_, i) =>
    fn(i, m > 1 ? i / (m - 1) : 0.5, clamp(n - i)),
  ).join("");
};
let uid = 0;
/** 裁进一个形状里 */ export const clip = (d: string, inner: string) => {
  const id = "k" + ++uid;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
};
export const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
/** 穿过这些点的光滑闭合曲线 */
export const smooth = (p: [number, number][], k = 1 / 6) => {
  const n = p.length,
    a = (i: number) => p[(i + n) % n];
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = a(i - 1),
      p1 = a(i),
      p2 = a(i + 1),
      p3 = a(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
};
/** 整张小图。art 可以从上边探出去，左右和下边会被圆角裁住 */
export const frame = (tone: Tone, art: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="18" style="fill:var(--t-${tone},${tones[tone]})"/>${clip("M0-10H64V46A18 18 0 0 1 46 64H18A18 18 0 0 1 0 46Z", art)}</svg>`;

/* ---------- 地 ---------- */
/** 侧看的地面，填满下方；bulge 是中间鼓起多少 */
export const land = (y = 52, c: string = C.soil, dark: string = C.soilD, bulge = 3) =>
  P(`M-2 ${f(y + bulge)}Q32 ${f(y - bulge)} 66 ${f(y + bulge)}V68H-2Z`, c) +
  P(`M-2 ${f(y + bulge + 6)}Q32 ${f(y - bulge + 6)} 66 ${f(y + bulge + 6)}V68H-2Z`, dark, 0.55);
/** 泥土上的笔触 */
export const grain = (
  n = 9,
  size = 1,
  contrast = 1,
  seed = 0,
  x0 = 4,
  y0 = 4,
  w = 56,
  h = 56,
  base: string = C.soil,
) =>
  many(n, (i) => {
    const x = x0 + R(i + seed + 3) * w,
      y = y0 + R(i + seed + 33) * h;
    return O(
      x,
      y,
      6 * size,
      mix(base, i % 2 ? C.soilL : C.soilD, contrast * 0.75),
      2.7 * size,
      1,
      -24 + R(i + seed + 70) * 30,
    );
  });
/** 俯看的草皮：一圈草尖做边。teeth 是草尖长度，rough 是大的凹凸 */
export const turf = (
  cx: number,
  cy: number,
  r: number,
  c: string = C.grass,
  teeth = 1.5,
  rough = 0.1,
  ry = r,
  seed = 0,
) => {
  const pts: [number, number][] = [],
    m = Math.max(9, Math.round(((r + ry) * Math.PI) / 5.2)),
    at = (a: number, q: number) => {
      const w = 1 + rough * (Math.sin(a * 3 + 0.7 + seed) + 0.6 * Math.sin(a * 5 + 2.1 + seed * 2));
      pts.push([cx + Math.cos(a) * (r * w + q), cy + Math.sin(a) * (ry * w + q)]);
    };
  for (let i = 0; i < m; i++) {
    const g = Math.min(teeth, (r + ry) * 0.09) * (0.6 + R(i + 13 + seed) * 0.9),
      a = (i + R(i + seed * 7) * 0.3) / m;
    for (const [u, q] of [
      [0, -0.6],
      [0.3, 0.75],
      [0.5, 1],
      [0.7, 0.75],
    ])
      at((a + u / m) * Math.PI * 2, g * q);
  }
  return P(smooth(pts, 0.16), c);
};
/** 俯看的图要用它包一下，四个角都裁圆，不往上探 */
export const inside = (art: string) => clip(box(0, 0, 64, 64, 18), art);
/** 影子：扁椭圆 */
export const shadow = (x: number, y: number, rx: number, a = 0.4, ry = rx * 0.3, c: string = C.shade) =>
  O(x, y, rx, c, ry, a);

/* ---------- 草 ---------- */
/** 草叶从根到尖的半宽（最宽处算 1）：六成高的地方最宽，头是圆的。和草地上的叶子一个样，不要细尖 */
const PEAK = 0.6;
const bladeHalf = (s: number, root = 0.62, tip = 0.3) =>
  s < PEAK
    ? L(root / 2, 0.5, Math.sin((s / PEAK) * (Math.PI / 2)))
    : L(0.5, tip / 2, Math.pow((s - PEAK) / (1 - PEAK), 2));
type XY = [number, number];
/** 沿一条中线长出来的叶子：[整片, 右半边]。mid 给出中线上 s 处的点和走向，cuts 是分几段来画 */
const ribbon = (
  mid: (s: number) => [...XY, ...XY],
  half: (s: number) => number,
  nib: number,
  top: number,
  cuts: number[],
): XY2 => {
  const at = (s: number, k: number): XY => {
      const [x, y, dx, dy] = mid(s),
        n = (half(s) * k) / Math.hypot(dx, dy);
      return [x - dy * n, y + dx * n];
    },
    pt = ([p, q]: XY) => `${f(p)} ${f(q)}`,
    /* 从 s0 到 s1 沿一条边走一段 */
    side = (s0: number, s1: number, k: number) => {
      const e = (s1 - s0) * 0.02,
        a = at(s0, k),
        z = at(s1, k),
        a1 = at(s0 + e, k),
        z0 = at(s1 - e, k),
        go = 1 / 0.06;
      return `C${pt([a[0] + (a1[0] - a[0]) * go, a[1] + (a1[1] - a[1]) * go])} ${pt([z[0] + (z0[0] - z[0]) * go, z[1] + (z0[1] - z[1]) * go])} ${pt(z)}`;
    },
    /* 叶尖：顺着两条边的方向收圆 */
    over = (k: number): XY => {
      const z = at(top, k),
        q = at(top - 0.02, k),
        d = Math.hypot(z[0] - q[0], z[1] - q[1]) || 1;
      return [z[0] + ((z[0] - q[0]) / d) * nib * 0.8, z[1] + ((z[1] - q[1]) / d) * nib * 0.8];
    },
    way = [0, ...cuts, top],
    l = at(top, -1),
    r = at(top, 1),
    ol = over(-1),
    or = over(1),
    up = way
      .slice(1)
      .map((s, i) => side(way[i], s, -1))
      .join(""),
    down = way
      .slice(1)
      .map((s, i) => side(s, way[i], 1))
      .reverse()
      .join(""),
    nose: XY = [(l[0] + r[0] + 3 * (ol[0] + or[0])) / 8, (l[1] + r[1] + 3 * (ol[1] + or[1])) / 8],
    between = (p: XY, q: XY): XY => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
    /* 中线：从根到尖 */
    rib = way
      .slice(1)
      .map((s, i) => {
        const e = s - way[i],
          a = mid(way[i]),
          z = i === way.length - 2 ? nose : mid(s).slice(0, 2),
          m = mid((way[i] + s) / 2);
        return e && `Q${pt([2 * m[0] - (a[0] + z[0]) / 2, 2 * m[1] - (a[1] + z[1]) / 2])} ${pt(z as XY)}`;
      })
      .join("");
  return [
    `M${pt(at(0, -1))}${up}C${pt(ol)} ${pt(or)} ${pt(r)}${down}Z`,
    `M${pt(nose)}C${pt(between(nose, or))} ${pt(between(r, or))} ${pt(r)}${down}L${pt(mid(0).slice(0, 2) as XY)}${rib}Z`,
  ];
};
type XY2 = [whole: string, half: string];
/** 草叶的外形：[整片, 右半边]。根部竖直，越往上弯得越多；叶尖正好落在 (x+b, y-h) */
export const bladePath = (x: number, y: number, h: number, w: number, b = 0, root = 0.62): XY2 => {
  const nib = Math.min(w * 0.62, h * 0.34),
    arch = Math.min(0.32, Math.abs(b / h) * 0.3),
    top = 1 - (nib * 0.62) / h;
  return ribbon(
    (s) => [x + b * s * s, y - h * (s + arch * s * (1 - s)), 2 * b * s, -h * (1 + arch * (1 - 2 * s))],
    (s) => bladeHalf(s / top, root, nib / w) * w,
    nib,
    top,
    [PEAK * top],
  );
};
/** 弯着长的中线：长度不变，走向从 a0 度（0 是竖直，正的往右）弯到 a1 度，越往上弯得越多 */
const bow = (x: number, y: number, len: number, a0: number, a1: number, pow: number) => {
  const N = 24,
    dir = (s: number) => (L(a0, a1, Math.pow(s, pow)) * Math.PI) / 180,
    pts: XY[] = [[x, y]];
  for (let i = 0; i < N; i++) {
    const a = dir((i + 0.5) / N),
      [px, py] = pts[i];
    pts.push([px + (Math.sin(a) * len) / N, py - (Math.cos(a) * len) / N]);
  }
  return (s: number): [...XY, ...XY] => {
    const i = Math.min(N - 1, Math.floor(s * N)),
      from = dir(i / N),
      a = dir(s),
      k = ((s - i / N) * len) / 2,
      [px, py] = pts[i];
    return [
      px + (Math.sin(from) + Math.sin(a)) * k,
      py - (Math.cos(from) + Math.cos(a)) * k,
      Math.sin(a),
      -Math.cos(a),
    ];
  };
};
/** 会垂下来的草叶。给出 [整片, 右半边] */
export const arcPath = (
  x: number,
  y: number,
  len: number,
  w: number,
  a0: number,
  a1: number,
  root = 0.62,
): XY2 => {
  const nib = Math.min(w * 0.62, len * 0.34),
    top = 1 - (nib * 0.62) / len;
  return ribbon(bow(x, y, len, a0, a1, 1.5), (s) => bladeHalf(s / top, root, nib / w) * w, nib, top, [
    PEAK * top,
    (0.35 + PEAK * 0.5) * top + 0.12,
  ]);
};
/** 一片弯着的宽叶：细叶柄、长圆的叶身、圆头，中间一道浅叶脉。w 是最宽处，d 是右半边的颜色 */
export const frond = (
  x: number,
  y: number,
  len: number,
  w: number,
  a0: number,
  a1: number,
  c: string = C.grass,
  d = mix(c, C.grassX, 0.24),
) => {
  if (len < 1) return "";
  const mid = bow(x, y, len, a0, a1, 1.2),
    top = 0.985,
    half = (s: number) => {
      const u = (s - 0.6) / (s < 0.6 ? 0.52 : 0.405);
      return Math.max(w * 0.09, (w / 2) * Math.sqrt(Math.max(0, 1 - u * u)));
    },
    [whole, right] = ribbon(mid, half, w * 0.3, top, [0.1, 0.24, 0.6, 0.86]),
    [p, q, z] = [0.2, 0.5, 0.8].map((s) => mid(s)),
    at = (n: number) => 2 * q[n] - (p[n] + z[n]) / 2;
  return (
    P(whole, c) +
    P(right, d) +
    S(
      `M${f(p[0])} ${f(p[1])}Q${f(at(0))} ${f(at(1))} ${f(z[0])} ${f(z[1])}`,
      mix(c, "#fffbd8", 0.42),
      Math.max(0.8, w * 0.09),
    )
  );
};
/** 一片垂下来的草叶。d 是右半边的颜色，不给就压一层暗 */
export const arc = (
  x: number,
  y: number,
  len: number,
  w: number,
  a0: number,
  a1: number,
  c: string = C.grass,
  d?: string,
  root = 0.62,
) => {
  if (len < 0.6) return "";
  const [whole, half] = arcPath(x, y, len, w, a0, a1, root);
  return P(whole, c) + (d ? P(half, d) : P(half, C.grassX, 0.22));
};
/** 一蓬软草：九片宽叶挤成一片，外圈往外弯、叶尖垂下来，高高低低，左右不对称。(x,y) 是根，r 大约是高度。
 *  c 是 浅 中 深 最深 四个颜色；open 张开多少，tall 只改高矮，wide 是叶子宽窄 */
export type Four = [light: string, mid: string, dark: string, deep: string];
export const greens: Four = [C.grassL, C.grass, C.grassD, C.grassX];
const SOFT: [dx: number, len: number, a0: number, a1: number, tone: number][] = [
  [-0.38, 0.6, -8, -56, 3],
  [0.38, 0.66, 8, 66, 3],
  [-0.23, 0.88, -4, -24, 2],
  [0.24, 0.94, 5, 52, 2],
  [0, 1.1, 0, 20, 1],
  [-0.31, 0.46, -6, -40, 1],
  [0.31, 0.5, 8, 58, 1],
  [-0.12, 0.72, -2, -8, 0],
  [0.13, 0.62, 3, 40, 0],
];
/** 叶子暗的那半边用什么颜色：往下一档深一半 */
export const under = (c: Four, i: number) => (i > 2 ? mix(c[3], "#1f3a3a", 0.25) : mix(c[i], c[i + 1], 0.5));
export const soft = (
  x: number,
  y: number,
  r: number,
  c: Four = greens,
  { open = 1, tall = 1, wide = 1 }: { open?: number; tall?: number; wide?: number } = {},
) =>
  SOFT.map(([dx, len, a0, a1, i]) =>
    arc(
      x + dx * r * L(0.25, 1, Math.min(open, 1)),
      y,
      len * r * tall,
      Math.min(0.215 * r * wide, len * r * tall * 0.52),
      a0 * open,
      a1 * open,
      c[i],
      under(c, i),
      0.74,
    ),
  ).join("");
/** 一片草叶：根在 (x,y)，高 h，最宽 w，叶尖往右偏 b。右半边压一层暗 */
export const blade = (
  x: number,
  y: number,
  h: number,
  w: number,
  b = 0,
  c: string = C.grass,
  dark = 0.22,
  root = 0.62,
) => {
  if (h < 0.6) return "";
  /* 矮的草也得是草的样子，宽不过高的一半，不然像一颗颗芽。根宽的是连成一片的草边，照给的来 */
  const [whole, half] = bladePath(x, y, h, root > 0.8 ? w * 1.04 : Math.min(w * 1.12, h * 0.5), b, root);
  return P(whole, c) + (dark > 0.01 ? P(half, C.grassX, dark) : "");
};
/** 一排草：后排深、前排浅，错开。h(k,i)、b(k,i)、c(k,i,front) */
export const row = (
  n: number,
  y: number,
  h: (k: number, i: number) => number,
  w = 7,
  c: (k: number, i: number) => string = () => C.grass,
  b: (k: number, i: number) => number = (k) => (k - 0.5) * 5,
  x0 = 6,
  x1 = 58,
  dark = 0.2,
) => many(n, (i, k) => blade(L(x0, x1, k), y, h(k, i), w, b(k, i), c(k, i), dark));
/** 前景的一排宽草：几片几片、高低错开、有的往外歪。h 是平均高，lean 是整排往右倒多少 */
export const verge = (
  n: number,
  y: number,
  h: number,
  w: number,
  c: string[] = [C.grass, C.grassD, C.grassL],
  lean = 0,
  seed = 0,
  x0 = 3,
  x1 = 61,
  dark = 0.2,
) =>
  many(n, (i, k) =>
    blade(
      L(x0, x1, k),
      y,
      h * [0.92, 1.1, 0.8, 1.04, 0.88, 1.16, 0.84][(i + seed) % 7],
      w,
      lean + h * [-0.14, 0.05, 0.16, -0.07, 0.12, -0.03, 0.18][(i * 3 + seed) % 7],
      c[(i + seed) % c.length],
      dark,
    ),
  );
/** 边缘化开的影子：同一个形状套四层，一层比一层小、一层比一层实。art 用一种颜色画，t 是化开多少，
 *  reach 是往外化多远，(x,y) 是影子中心，size 是它的半径 */
export const melt = (
  art: string,
  c: string,
  t: number,
  reach: number,
  x: number,
  y: number,
  size: number,
  a = 0.86,
) => {
  if (t < 0.01) return G(art, "translate(0 0)", a);
  const each = 1 - Math.pow(1 - a, 0.25);
  return [1, 0.33, -0.33, -1]
    .map((u) => {
      const d = u * reach * t;
      return d > 0
        ? `<g opacity="${f(each)}" stroke="${c}" stroke-width="${f(d * 2)}" stroke-linejoin="round">${art}</g>`
        : G(zoom(art, 1 + d / size, x, y), "translate(0 0)", each);
    })
    .join("");
};
/** 一小簇草：五片，两边的弯出去，中间高。c 是 左外 右外 左高 右高 前面矮的 */
export const tuft = (
  x: number,
  y: number,
  s = 1,
  open = 1,
  c = [C.grassD, C.grassD, C.grass, C.grassL, C.grass],
) =>
  (
    [
      [-4, 13, -8, -58],
      [4.2, 14, 9, 64],
      [-1.8, 19, -3, -20],
      [2, 17.5, 3, 34],
      [-0.2, 10.5, 0, -8],
    ] as const
  )
    .map(([dx, len, a0, a1], i) =>
      arc(x + dx * s * open, y, len * s, 7 * s, a0 * open, a1 * open, c[i], undefined, 0.7),
    )
    .join("");

/* ---------- 叶和花 ---------- */
/** 一片宽叶：叶柄在 (x,y)，朝 deg（0 向右，-90 向上）。下半边暗，中间一道浅叶脉 */
export const leaf = (
  x: number,
  y: number,
  len: number,
  wide: number,
  deg: number,
  c: string = C.grass,
  d: string = C.grassD,
  rib = true,
) => {
  const w = wide,
    l = len;
  return G(
    P(
      `M0 0C${f(l * 0.12)} ${f(-w * 0.95)} ${f(l * 0.62)} ${f(-w * 1.18)} ${f(l)} 0C${f(l * 0.62)} ${f(w * 1.18)} ${f(l * 0.12)} ${f(w * 0.95)} 0 0Z`,
      c,
    ) +
      P(
        `M0 0C${f(l * 0.3)} ${f(w * 0.12)} ${f(l * 0.7)} ${f(w * 0.1)} ${f(l)} 0C${f(l * 0.62)} ${f(w * 1.18)} ${f(l * 0.12)} ${f(w * 0.95)} 0 0Z`,
        d,
        0.85,
      ) +
      (rib
        ? S(
            `M${f(l * 0.14)} 0Q${f(l * 0.45)} ${f(w * 0.1)} ${f(l * 0.76)} 0`,
            C.grassL,
            Math.max(0.9, w * 0.14),
            0.75,
          )
        : ""),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
};
export const stem = (x: number, y: number, h: number, b = 0, w = 3) =>
  h < 0.5 ? "" : S(`M${f(x)} ${f(y)}Q${f(x)} ${f(y - h * 0.6)} ${f(x + b)} ${f(y - h)}`, C.grassD, w);
export type Bloom = {
  elev?: number;
  cup?: number;
  wide?: number;
  turn?: number;
  c?: string;
  l?: string;
  d?: string;
  core?: string;
  coreD?: string;
  n?: number;
};
export const kinds = {
  pink: { c: C.pink, l: C.pinkL, d: C.pinkD, core: C.sun, coreD: C.sunD },
  white: { c: C.white, l: "#ffffff", d: C.whiteD, core: C.sun, coreD: C.sunD },
  yellow: { c: C.sun, l: C.sunL, d: C.sunD, core: "#e8963a", coreD: "#c97526" },
};
/** 花：elev 是从多高的角度看（90 正对着你，25 侧面），cup 是花瓣往上翘多少（-0.4–0.9），wide 是花瓣宽窄 */
export const flower = (x: number, y: number, r: number, p: Bloom = {}) => {
  if (r < 0.7) return "";
  const {
      elev = 90,
      cup = 0.12,
      wide = 1,
      turn = 0,
      c = C.pink,
      l = C.pinkL,
      d = C.pinkD,
      core = C.sun,
      coreD = C.sunD,
      n = 5,
    } = p,
    e = (elev * Math.PI) / 180,
    se = Math.sin(e),
    ce = Math.cos(e);
  const petal = (a: number, k = 1, from = 0.12) => {
    const ca = Math.cos(a),
      sa = Math.sin(a),
      at = (u: number, v: number): [number, number] => {
        const px = ca * u - sa * v,
          py = sa * u + ca * v;
        return [x + px * r, y + (py * se - cup * u * u * ce) * r];
      },
      w = 0.4 * wide * k;
    return smooth([
      at(from, 0),
      at(0.42, -w * 0.72),
      at(0.78, -w),
      at(0.99, -w * 0.52),
      at(0.955, 0),
      at(0.99, w * 0.52),
      at(0.78, w),
      at(0.42, w * 0.72),
    ]);
  };
  const all = Array.from({ length: n }, (_, i) => ((-90 + turn + (i * 360) / n) * Math.PI) / 180).sort(
      (a, b) => Math.sin(a) - Math.sin(b),
    ),
    mid =
      O(x, y - r * 0.05 * ce, r * 0.27, coreD, r * 0.27 * L(0.7, 1, se)) +
      O(x, y - r * (0.03 + 0.09 * ce), r * 0.25, core, r * 0.24 * L(0.62, 1, se));
  const draw = (a: number) => {
    const near = Math.sin(a) * ce,
      outer = clamp(cup * 1.6) * clamp(near * 3);
    return (
      P(petal(a), mix(c, d, outer * 0.75)) +
      (outer < 0.5 ? P(petal(a, 0.42, 0.2), l, 0.75 * (1 - outer * 2)) : "")
    );
  };
  const far = all.filter((a) => !(cup * ce > 0.2 && Math.sin(a) > 0.2)),
    nearBy = all.filter((a) => !far.includes(a));
  return far.map(draw).join("") + mid + nearBy.map(draw).join("");
};
/** 站着的花：茎 + 花头 + 两片基部叶 */
export const plant = (x: number, y: number, h: number, r: number, p: Bloom = {}, leafSize = 1, lean = 0) =>
  stem(x, y, h, lean) +
  (leafSize > 0.05
    ? leaf(x, y - 1, 13 * leafSize, 4.6 * leafSize, -28, C.grass, C.grassD) +
      leaf(x, y - 1, 13 * leafSize, 4.6 * leafSize, -152, C.grassD, C.grassX)
    : "") +
  flower(x + lean, y - h, r, { elev: 48, ...p });

/* ---------- 灌木和树 ---------- */
export type Bush = {
  n?: number;
  leafR?: number;
  wide?: number;
  spread?: number;
  stem?: number;
  light?: string;
  mid?: string;
  dark?: string;
  jitter?: (i: number) => string | undefined;
};
/** 一片小尖叶，根在 (x,y) 朝 deg，下半边暗 */
const sprig = (x: number, y: number, q: number, w: number, deg: number, c: string, d: string) =>
  G(
    P(
      `M0 0C${f(q * 0.08)} ${f(-w)} ${f(q * 0.55)} ${f(-w * 1.25)} ${f(q)} 0C${f(q * 0.55)} ${f(w * 1.25)} ${f(q * 0.08)} ${f(w)} 0 0Z`,
      c,
    ) +
      P(
        `M0 0Q${f(q * 0.5)} ${f(w * 0.14)} ${f(q)} 0C${f(q * 0.55)} ${f(w * 1.25)} ${f(q * 0.08)} ${f(w)} 0 0Z`,
        d,
        0.6,
      ),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
/** 灌木团、树冠：三层圆团打底，一层比一层小、往左上偏；只在轮廓上探出几片叶子，亮的那块上再放两三片。
 *  (x,y) 是根，r 是半径，左右各占 r，往上约 r，往下约 0.2r。n 是叶子多少，leafR、wide 是叶子大小和宽窄 */
export const bush = (x: number, y: number, r: number, p: Bush = {}) => {
  const {
      n = 1,
      leafR = 1,
      wide = 1,
      spread = 1,
      stem: st = 0,
      light = C.grassL,
      mid = C.grass,
      dark = C.grassD,
      jitter,
    } = p,
    by = y - st,
    X = r * spread,
    deep = mix(dark, C.grassX, 0.7),
    /* 几个圆并成一块 */
    puffs = (cs: [number, number, number][], c: string) =>
      P(
        cs
          .map(([u, v, q]) => {
            const a = q * (X + r) * 0.5,
              b = q * r;
            return `M${f(x + u * X - a)} ${f(by - v * r)}a${f(a)} ${f(b)} 0 1 0 ${f(a * 2)} 0a${f(a)} ${f(b)} 0 1 0 ${f(-a * 2)} 0Z`;
          })
          .join(""),
        c,
      ),
    /* 前 k 片先长出来，后面的慢慢冒 */
    leaves = (
      all: [u: number, v: number, deg: number, tone: number][],
      k: number,
      from: number,
      size: number,
    ) =>
      all
        .map(([u, v, deg, tone], i) => {
          const g = clamp(all.length * k - i),
            q = r * size * leafR * g,
            c = jitter?.(from + i) ?? [dark, mid, light][tone];
          return g > 0.05 ? sprig(x + u * X, by - v * r, q, q * 0.36 * wide, deg, c, tone ? dark : deep) : "";
        })
        .join("");
  return (
    (st > 0.6
      ? S(
          `M${f(x)} ${f(y)}V${f(by - r * 0.3)}M${f(x)} ${f(by + st * 0.35)}L${f(x - X * 0.4)} ${f(by - r * 0.25)}M${f(x)} ${f(by + st * 0.2)}L${f(x + X * 0.42)} ${f(by - r * 0.25)}`,
          C.trunkD,
          2.8,
        )
      : "") +
    leaves(
      [
        [-0.62, 0.7, -128, 1],
        [0.68, 0.64, -34, 0],
        [0.2, 0.9, -62, 0],
        [-0.8, 0.34, -160, 1],
        [0.8, 0.3, -22, 0],
      ],
      n,
      0,
      0.36,
    ) +
    puffs(
      [
        [-0.6, 0.16, 0.36],
        [0.6, 0.16, 0.36],
        [-0.42, 0.54, 0.4],
        [0.46, 0.52, 0.38],
        [0.02, 0.68, 0.42],
        [0, 0.22, 0.42],
      ],
      jitter?.(9) ?? dark,
    ) +
    puffs(
      [
        [-0.52, 0.27, 0.26],
        [-0.36, 0.58, 0.31],
        [0.03, 0.72, 0.31],
        [0.38, 0.54, 0.25],
        [-0.04, 0.32, 0.34],
      ],
      jitter?.(17) ?? mid,
    ) +
    puffs(
      [
        [-0.42, 0.62, 0.18],
        [-0.11, 0.78, 0.19],
        [-0.17, 0.56, 0.2],
      ],
      jitter?.(26) ?? light,
    ) +
    leaves(
      [
        [0.2, 0.42, -24, 2],
        [-0.24, 0.24, -158, 2],
        [0.4, 0.14, -14, 1],
      ],
      n,
      30,
      0.32,
    )
  );
};
/** 一棵树：树冠由几团叶子叠成 */
export const tree = (x: number, y: number, h: number, r: number, crown = 0) =>
  P(
    `M${f(x - 3.2)} ${f(y)}Q${f(x - 1.4)} ${f(y - h * 0.35)} ${f(x - 1.8 + crown * 0.4)} ${f(y - h * 0.6)}H${f(x + 1.8 + crown * 0.4)}Q${f(x + 1.4)} ${f(y - h * 0.35)} ${f(x + 3.6)} ${f(y)}Z`,
    C.trunk,
  ) +
  [
    [-0.62, 0.3, 0.6, C.grassX],
    [0.64, 0.26, 0.6, C.grassX],
    [0, -0.05, 0.86, C.grassD],
    [-0.2, -0.24, 0.62, C.grass],
    [-0.3, -0.42, 0.34, C.grassL],
  ]
    .map(([dx, dy, k, c]) =>
      O(
        x + crown + (dx as number) * r,
        y - h + r * 0.55 + (dy as number) * r,
        (k as number) * r,
        c as string,
        (k as number) * r * 0.9,
      ),
    )
    .join("");

/* ---------- 天和光 ---------- */
const puff = (c: string) =>
  `<g fill="${c}"><circle cx="-10" cy="2" r="7"/><circle cx="-1" cy="-4" r="9.500"/><circle cx="10" cy="1" r="7.500"/><rect x="-17" y="0" width="34.500" height="9" rx="4.500"/></g>`;
export const cloud = (x: number, y: number, s = 1, a = 1, c: string = C.cloud, d: string = C.cloudD) =>
  G(puff(d) + G(puff(c), "translate(-.6 -1.700) scale(.94)"), `translate(${f(x)} ${f(y)}) scale(${f(s)})`, a);
/** 太阳：ray 是光芒长度（0 就只剩圆） */
export const sun = (
  x: number,
  y: number,
  r: number,
  ray = 5,
  turn = 0,
  c: string = C.sun,
  l: string = C.sunL,
) =>
  many(8, (i) => {
    const a = ((i * 45 + turn) * Math.PI) / 180,
      p = r + Math.max(2.6, r * 0.42),
      q = p + ray;
    return ray > 0.3
      ? S(
          `M${f(x + Math.cos(a) * p)} ${f(y + Math.sin(a) * p)}L${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`,
          c,
          Math.max(2.4, r * 0.36),
        )
      : "";
  }) +
  O(x, y, r, c) +
  O(x - r * 0.22, y - r * 0.24, r * 0.6, l, r * 0.56, 0.8);
/** 奶白色的球。grassy 会在脚下盖几片草 */
export const ball = (x: number, y: number, r: number, grassy = false) =>
  O(x, y, r, C.creamD) +
  O(x - r * 0.13, y - r * 0.15, r * 0.86, C.cream) +
  O(x - r * 0.4, y - r * 0.46, r * 0.17, "#ffffff", r * 0.12, 1, -38) +
  (grassy
    ? many(9, (i) => {
        const u = (((i * 4) % 9) / 8 - 0.5) * 2;
        return blade(
          x + u * r * 0.92,
          y + r * 1.12 - u * u * r * 0.22,
          r * (0.42 + R(i + 4) * 0.34),
          r * 0.3,
          u * r * 0.3,
          i % 3 ? C.grass : C.grassD,
        );
      })
    : "");
/** 一道风：len 是长度，尾巴卷起来 */
export const gust = (x: number, y: number, len: number, w = 4, c: string = C.cream, a = 1, up = true) => {
  const s = up ? -1 : 1,
    r = 4.6;
  return S(`M${f(x)} ${f(y)}H${f(x + len)}a${r} ${r} 0 1 ${up ? 0 : 1} ${f(-r)} ${f(s * r)}`, c, w, a);
};
/** 短的直风线 */ export const dash = (
  x: number,
  y: number,
  len: number,
  w = 3.4,
  c: string = C.cream,
  a = 1,
) => S(`M${f(x)} ${f(y)}h${f(len)}`, c, w, a);
/** 箭头的头：圆角三角，全站一个比例（长是线粗的 2.5 倍，半宽 1.75 倍）。尖在 (x,y)，deg 是指向（0 朝右）。给出的是路径 */
const HEAD = 2.5,
  BARB = 1.75;
export const headPath = (x: number, y: number, deg: number, w: number) => {
  const a = (deg * Math.PI) / 180,
    ca = Math.cos(a),
    sa = Math.sin(a),
    q = (u: number, v: number) => `${f(x + (ca * u - sa * v) * w)} ${f(y + (sa * u + ca * v) * w)}`,
    n = Math.hypot(HEAD, BARB),
    r = 0.62,
    ux = (HEAD / n) * r,
    uy = (BARB / n) * r,
    /* 尖角收圆以后会短一点，往前补上 */
    s = 0.24;
  return `M${q(s - ux, -uy)}Q${q(s, 0)} ${q(s - ux, uy)}L${q(ux - HEAD, BARB - uy)}Q${q(-HEAD, BARB)} ${q(-HEAD, BARB - r)}L${q(-HEAD, r - BARB)}Q${q(-HEAD, -BARB)} ${q(ux - HEAD, uy - BARB)}Z`;
};
/** 转圈的箭头：从 from 度绕到 to 度（0 在右边，顺时针增大；to 比 from 小就是逆时针），头从 to 那儿顺着切线伸出去。
 *  to 落在正上方（±90 的倍数）时头是横平竖直的，最端正 */
export const turnPath = (
  x: number,
  y: number,
  r: number,
  from: number,
  to: number,
  w: number,
): [line: string, head: string] => {
  const way = to > from ? 1 : -1,
    at = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    },
    [ax, ay] = at(from),
    [bx, by] = at(to),
    dir = to + way * 90,
    d = (dir * Math.PI) / 180,
    out = HEAD * w * 0.94;
  return [
    `M${f(ax)} ${f(ay)}A${f(r)} ${f(r)} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${way > 0 ? 1 : 0} ${f(bx)} ${f(by)}`,
    headPath(bx + Math.cos(d) * out, by + Math.sin(d) * out, dir, w),
  ];
};
/** 粗箭头，0 度朝右 */
export const arrow = (x: number, y: number, len: number, deg: number, c: string = C.sun, w = 6) =>
  G(
    S(`M${f(-len / 2 + w / 2)} 0H${f(len / 2 - w * 1.6)}`, c, w) + P(headPath(len / 2, 0, 0, w), c),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
