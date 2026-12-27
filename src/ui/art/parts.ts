/** 摆件小图用的部件：石头、树、篱笆、房子……都画在 64 格里，脚站在 (32, 55) */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  blade,
  bush,
  clamp,
  f,
  flower,
  kinds,
  leaf,
  many,
  mix,
  shadow,
  spin,
  zoom,
} from "./kit";

export const K = {
  stoneL: "#d3cec1",
  stone: "#b0aba1",
  stoneD: "#8b8783",
  stoneX: "#706d6d",
  rim: "#efeadd",
  woodL: "#d2a273",
  wood: "#b67f52",
  woodD: "#8f5f3f",
  tileL: "#f2ab84",
  tile: "#e08a63",
  tileD: "#bd674a",
  wall: "#fbf1da",
  wallD: "#e2d1ae",
  brickL: "#dfa286",
  brick: "#cb8569",
  brickD: "#a96650",
  water: "#83cbcc",
  waterL: "#b4e4df",
  waterD: "#58a5ad",
  foam: "#fffdf5",
  glow: "#ffd876",
  glowL: "#fff0bd",
  iron: "#5d6470",
};
type Pt = [number, number];
const poly = (p: Pt[], c: string, r = 2.4) =>
  `<path d="M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z" fill="${c}" stroke="${c}" stroke-width="${f(r)}" stroke-linejoin="round"/>`;

/* ---------- 石头 ---------- */
/** 一块石头：上面亮、左面中、右面暗，棱上一道浅边 */
export const rock = (x: number, y: number, w: number, h: number, flip = false, edge = 1, seed = 0) => {
  const at = (u: number, v: number): Pt => [
      x + (flip ? -u : u) * w,
      y - (v + (R(seed + u * 7 + v * 3) - 0.5) * 0.06 * clamp(v * 9)) * h,
    ],
    a = at(-0.5, 0.05),
    b = at(-0.47, 0.45),
    c = at(-0.24, 0.88),
    d = at(0.15, 1),
    e = at(0.42, 0.68),
    g = at(0.5, 0.22),
    i = at(0.46, 0.04),
    m = at(0.04, 0.6),
    n = at(-0.06, 0.03),
    r = Math.min(4, w * 0.09);
  return (
    poly([a, b, c, m, n], flip ? K.stoneD : K.stone, r) +
    poly([m, e, g, i, n], flip ? K.stone : K.stoneD, r) +
    poly([c, d, e, m], K.stoneL, r) +
    (edge > 0.02
      ? S(
          `M${f(c[0])} ${f(c[1])}L${f(m[0])} ${f(m[1])}L${f(e[0])} ${f(e[1])}M${f(m[0])} ${f(m[1])}L${f(n[0])} ${f(n[1] - h * 0.06)}`,
          K.rim,
          Math.max(0.8, w * 0.05) * edge,
        )
      : "")
  );
};
/** 分成 n 个面的圆石：顶上一块，外面一圈，圈数随 n 变密 */
export const gem = (x: number, y: number, r: number, n: number, edge = 1) => {
  const at = (i: number, q: number, slip = 0): Pt => {
      const a = ((-118 + (360 / n) * (i + slip)) * Math.PI) / 180,
        k = q * (0.94 + R(Math.round(i) % Math.ceil(n)) * 0.12);
      return [
        x + Math.cos(a) * r * k - (1 - q) * r * 0.16,
        y + Math.sin(a) * r * 0.9 * k - (1 - q) * r * 0.24,
      ];
    },
    m = Math.ceil(n - 1e-6),
    ids = Array.from({ length: m }, (_, i) => i),
    inner = ids.map((i) => at(i, 0.46)),
    line = (a: Pt, b: Pt) => S(`M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`, K.rim, 1.5 * edge, 0.95);
  return (
    ids
      .map((i) => {
        const a = ((-118 + (360 / n) * (i + 0.5)) * Math.PI) / 180,
          lit = clamp(0.5 - 0.5 * Math.sin(a + 0.55) + (R(i + 3) - 0.5) * 0.16);
        return poly(
          [at(i, 1), at(Math.min(n, i + 1), 1), at(Math.min(n, i + 1), 0.46), at(i, 0.46)],
          lit > 0.5 ? mix(K.stone, K.stoneL, lit * 1.6 - 0.8) : mix(K.stoneX, K.stone, lit * 2),
          1.6,
        );
      })
      .join("") +
    poly(inner, "#dcd7ca", 1.2) +
    ids.map((i) => line(at(i, 0.46), at(i, 0.98)) + line(at(i, 0.46), at(Math.min(n, i + 1), 0.46))).join("")
  );
};
/** 扁石板，俯看 */
export const slab = (x: number, y: number, rx: number, ry: number, seed = 0, c = K.stone, turn = 0) => {
  const p = Array.from({ length: 7 }, (_, i): Pt => {
    const a = ((i + (R(i + seed) - 0.5) * 0.5) / 7) * Math.PI * 2,
      k = 0.9 + R(i + seed * 3 + 5) * 0.2;
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
  });
  return spin(
    G(poly(p, mix(c, K.stoneX, 0.55), 2.5), "translate(0 2)") +
      poly(p, c, 2.5) +
      zoom(poly(p, mix(c, K.rim, 0.5), 1.5), 0.62, x - rx * 0.14, y - ry * 0.2),
    turn,
    x,
    y,
  );
};
export const brick = (x: number, y: number, w: number, h: number, c = K.brick, turn = 0) =>
  spin(
    B(x, y + 1.4, w, h, 1.8, mix(c, "#6b3b30", 0.45)) +
      B(x, y, w, h, 1.8, c) +
      B(x + 1.4, y + 1.1, w - 4.4, Math.max(1, h * 0.26), 0.8, mix(c, "#fff1dc", 0.42)),
    turn,
    x + w / 2,
    y + h / 2,
  );
/** 一块木板。竖着放时 w < h */
export const board = (x: number, y: number, w: number, h: number, c = K.wood, point = 0) => {
  const tip = point * w * 0.5;
  return (
    P(
      `M${f(x)} ${f(y + h - 1)}V${f(y + tip + 1)}L${f(x + w / 2)} ${f(y)}L${f(x + w)} ${f(y + tip + 1)}V${f(y + h - 1)}q0 1-1 1H${f(x + 1)}q-1 0-1-1Z`,
      c,
    ) +
    P(
      `M${f(x + w * 0.64)} ${f(y + h)}V${f(y + tip * 0.72 + 1)}L${f(x + w)} ${f(y + tip + 1)}V${f(y + h - 1)}q0 1-1 1Z`,
      K.woodD,
      0.42,
    ) +
    (h > w
      ? S(`M${f(x + w * 0.28)} ${f(y + tip + h * 0.18)}V${f(y + h * 0.72)}`, K.woodL, Math.max(1, w * 0.13))
      : S(`M${f(x + w * 0.1)} ${f(y + h * 0.3)}H${f(x + w * 0.72)}`, K.woodL, Math.max(1, h * 0.16)))
  );
};

/* ---------- 树 ---------- */
export const FALL: [string, string, string] = ["#f8c95c", "#eb9a48", "#c4663c"];
/** 杉树：一层层裙边 */
export const firOf = (n = 4, wide = 19, droop = 0.4, tall = 40, x = 32, y = 56) =>
  P(`M${x - 3} ${y}L${x - 2.4} ${y - 9}H${x + 2.4}L${x + 3.4} ${y}Z`, K.woodD) +
  many(n, (i) => {
    const k = i / n,
      w = wide * (1 - k * 0.72),
      y0 = y - 6 - k * (tall - 12),
      h = (tall / n) * 1.28,
      m = 5;
    const teeth = Array.from({ length: m }, (_, j) => {
      const u = -1 + (2 * (j + 0.5)) / m,
        v = -1 + (2 * (j + 1)) / m;
      return `Q${f(x + u * w)} ${f(y0 + 4.5 + Math.abs(u) * droop * 5)} ${f(x + v * w)} ${f(y0 + (j === m - 1 ? 0 : -1))}`;
    }).join("");
    return (
      P(
        `M${f(x - w)} ${f(y0)}${teeth}Q${f(x + w * 0.3)} ${f(y0 - h * 0.5)} ${x} ${f(y0 - h)}Q${f(x - w * 0.3)} ${f(y0 - h * 0.5)} ${f(x - w)} ${f(y0)}Z`,
        mix("#3f8a66", "#7dbb72", k),
      ) +
      P(
        `M${x} ${f(y0 - h)}Q${f(x - w * 0.3)} ${f(y0 - h * 0.5)} ${f(x - w)} ${f(y0)}Q${f(x - w * 0.35)} ${f(y0 - h * 0.14)} ${x} ${f(y0 - h)}Z`,
        mix("#68ac74", "#b3d982", k),
        0.85,
      )
    );
  });
/** 心形三叶。notch 是叶尖的凹口，n 片 */
export const cloverLeaf = (
  x: number,
  y: number,
  r: number,
  n = 3,
  notch = 0.5,
  c: string = C.grass,
  turn = 0,
) =>
  Array.from({ length: n }, (_, i) => {
    const q = r * 0.98,
      k = notch * 0.34;
    return G(
      P(
        `M0 0C${f(q * 0.1)} ${f(-q * 0.75)} ${f(q * 0.85)} ${f(-q * 0.8)} ${f(q)} ${f(-q * 0.3)}Q${f(q * (1.04 - k * 0.3))} ${f(-q * 0.1)} ${f(q * (1.06 - k))} 0Q${f(q * (1.04 - k * 0.3))} ${f(q * 0.1)} ${f(q)} ${f(q * 0.3)}C${f(q * 0.85)} ${f(q * 0.8)} ${f(q * 0.1)} ${f(q * 0.75)} 0 0Z`,
        c,
      ) +
        P(
          `M${f(q * 0.2)} ${f(-q * 0.24)}Q${f(q * 0.62)} ${f(-q * 0.42)} ${f(q * 0.6)} 0Q${f(q * 0.62)} ${f(q * 0.42)} ${f(q * 0.2)} ${f(q * 0.24)}Q${f(q * 0.42)} 0 ${f(q * 0.2)} ${f(-q * 0.24)}Z`,
          C.grassL,
          0.8,
        ),
      `translate(${f(x)} ${f(y)}) rotate(${f(-90 + turn + (i * 360) / n)})`,
    );
  }).join("");
export const cloversOf = (n = 3, notch = 0.5, four = 0, r = 9) =>
  many(n, (i, k, g) => {
    const x = n > 1 ? L(16, 48, k) : 32,
      h = 20 + (i % 2 ? 9 : 0),
      m = i < Math.round(four * Math.ceil(n)) ? 4 : 3;
    return (
      S(`M${f(L(27, 37, k))} 57Q${f(L(24, 40, k))} ${f(57 - h * 0.6)} ${f(x)} ${f(57 - h)}`, C.grassD, 2.4) +
      cloverLeaf(x, 57 - h, r * g, m, notch, i % 2 ? C.grass : "#7cb35c", (k - 0.5) * 22)
    );
  });
/** 羽叶：一根主脉，两边排小叶 */
export const frond = (
  x: number,
  y: number,
  len: number,
  deg: number,
  pairs = 6,
  fat = 1,
  droop = 0.4,
  c: string = C.grass,
) => {
  const at = (s: number): Pt => [
    s * len,
    s * s * droop * len * 0.55 * (Math.cos((deg * Math.PI) / 180) >= 0 ? 1 : -1),
  ];
  return G(
    many(pairs, (_, k) => {
      const s = L(0.16, 0.92, k),
        [a, b] = at(s),
        l = len * 0.3 * (1 - k * 0.62);
      return (
        leaf(a, b, l, l * 0.24 * fat, 58, c, C.grassD, false) +
        leaf(a, b, l, l * 0.24 * fat, -58, mix(c, C.grassL, 0.5), c, false)
      );
    }) +
      S(`M0 0Q${f(len * 0.5)} 0 ${f(at(1)[0])} ${f(at(1)[1])}`, C.grassD, 1.8) +
      leaf(at(0.95)[0], at(0.95)[1], len * 0.14, len * 0.05, 0, C.grassL, c, false),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)})`,
  );
};
export const reedOf = (n = 3, rod = 1, h = 42, bend = 1) =>
  many(5, (i, k) =>
    blade(L(22, 42, k), 57, h * (0.62 + R(i) * 0.24), 4.6, (k - 0.5) * 16 * bend, i % 2 ? C.grass : C.grassD),
  ) +
  many(n, (i, k, g) => {
    const x = n > 1 ? L(20, 44, k) : 33,
      t = 57 - h * (0.9 + 0.12 * (i % 2)) * L(0.6, 1, g),
      b = (k - 0.5) * 6 * bend;
    return (
      S(`M${f(L(28, 36, k))} 57Q${f(x)} ${f((57 + t) / 2)} ${f(x + b)} ${f(t)}`, C.grassD, 2) +
      spin(
        B(x + b - 2.7 * rod, t - 2, 5.4 * rod, 13 * L(0.8, 1.1, rod / 1.5), 2.7 * rod, "#a5673c") +
          B(x + b - 1.6 * rod, t, 1.7 * rod, 8, 0.8, "#cf9560"),
        b * 1.6,
        x,
        t,
      )
    );
  });
/** 芦苇的一根穗子，(x, y) 是穗底。bow 往一边垂多少 */
export const plumeOf = (x: number, y: number, s = 1, bow = 1) => {
  const at = (px: number, py: number) => `${f(x + px * s)} ${f(y + py * s)}`,
    tip = [L(1, 21, bow), L(-34, -19, bow)],
    top = [L(0, 11, bow), L(-26, -29, bow)];
  return (
    P(
      `M${at(0, 2)}C${at(-6, -7)} ${at(-5 + top[0] * 0.2, -22)} ${at(top[0] - 1, top[1] - 3)}Q${at(top[0] + 6 * bow, top[1] - 4)} ${at(tip[0], tip[1])}Q${at(top[0] + 4, top[1] + 9)} ${at(6 + 2 * bow, -11)}Q${at(5, -3)} ${at(0, 2)}Z`,
      "#e3cc97",
    ) +
    S(`M${at(0, -2)}Q${at(-2, -15)} ${at(top[0], top[1])}`, "#fbf0cf", 2.6 * s) +
    S(`M${at(2.5, -4)}Q${at(3, -14)} ${at(top[0] + 4 * bow + 1.5, top[1] + 5)}`, "#c6a56a", 1.4 * s)
  );
};
/** 芦苇：窄叶子中间立着几根发白的穗子 */
export const plumesOf = (n = 3, size = 1, bow = 0.8) =>
  many(5, (i, k) =>
    blade(L(22, 42, k), 57, 42 * (0.5 + R(i) * 0.24), 4.6, (k - 0.5) * 16, i % 2 ? C.grass : C.grassD),
  ) +
  many(n, (i, k, g) => {
    const x = n > 1 ? L(16, 40, k) : 30,
      y = 31 + (i % 2) * 7 - (1 - g) * 6;
    return (
      S(`M${f(L(27, 36, k))} 57Q${f(x)} ${f((57 + y) / 2)} ${f(x)} ${f(y)}`, "#a9b56c", 2) +
      plumeOf(x, y, 0.82 * size * L(0.6, 1, g), bow)
    );
  });
export const puffOf = (x: number, y: number, r: number) =>
  many(16, (i) => {
    const a = (i / 16) * Math.PI * 2;
    return (
      S(`M${f(x)} ${f(y)}L${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}`, "#ffffff", 1.2, 0.9) +
      O(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.15, "#ffffff")
    );
  }) +
  O(x, y, r * 0.74, "#ffffff", r * 0.74, 0.55) +
  O(x, y, r * 0.2, C.sunD);

/** 一朵郁金香，(x, y) 是花底。open 开几成 */
export const tulipOf = (
  x: number,
  y: number,
  r: number,
  open = 0.3,
  c = "#ef8c98",
  l = "#f9b9bd",
  d = "#cf6478",
) =>
  P(
    `M${f(x - r * 0.5)} ${f(y - r * 0.2)}Q${f(x - r * (0.95 + open * 0.55))} ${f(y - r * 1.1)} ${f(x - r * (0.5 + open * 0.75))} ${f(y - r * 2.05)}Q${f(x - r * 0.1)} ${f(y - r * 1.7)} ${f(x)} ${f(y)}Z`,
    d,
  ) +
  P(
    `M${f(x + r * 0.5)} ${f(y - r * 0.2)}Q${f(x + r * (0.95 + open * 0.55))} ${f(y - r * 1.1)} ${f(x + r * (0.5 + open * 0.75))} ${f(y - r * 2.05)}Q${f(x + r * 0.1)} ${f(y - r * 1.7)} ${f(x)} ${f(y)}Z`,
    d,
  ) +
  P(
    `M${f(x)} ${f(y)}Q${f(x - r * 0.95)} ${f(y - r * 0.5)} ${f(x - r * 0.6)} ${f(y - r * 1.3)}Q${f(x - r * 0.3)} ${f(y - r * 1.9)} ${f(x)} ${f(y - r * (2.15 - open * 0.3))}Q${f(x + r * 0.3)} ${f(y - r * 1.9)} ${f(x + r * 0.6)} ${f(y - r * 1.3)}Q${f(x + r * 0.95)} ${f(y - r * 0.5)} ${f(x)} ${f(y)}Z`,
    c,
  ) +
  P(
    `M${f(x - r * 0.08)} ${f(y - r * 0.3)}Q${f(x - r * 0.6)} ${f(y - r * 0.7)} ${f(x - r * 0.4)} ${f(y - r * 1.3)}Q${f(x - r * 0.2)} ${f(y - r * 1.7)} ${f(x - r * 0.08)} ${f(y - r * 1.8)}Z`,
    l,
    0.8,
  );
export const tulipsOf = (n = 3, open = 0.3, second = 0) =>
  many(n, (i, k, g) => {
    const x = n > 1 ? L(15, 49, k) : 32,
      y = 32 - (i % 2 ? 7 : 0);
    return (
      S(`M${f(L(28, 36, k))} 57Q${f(x)} 46 ${f(x)} ${f(y)}`, C.grassD, 2.6) +
      (i < Math.round(second * n)
        ? tulipOf(x, y, 7.2 * g, open, "#f7cd6b", "#fde8a8", "#dda43f")
        : tulipOf(x, y, 7.2 * g, open))
    );
  }) +
  blade(25, 58, 23, 7, -8, C.grass) +
  blade(39, 58, 25, 7, 8, C.grassD);
/** 薰衣草：一根根花穗 */
export const spikesOf = (n = 5, long = 1, fat = 1) =>
  many(9, (i, k) => blade(L(24, 40, k), 57, 20 + R(i) * 8, 3, (k - 0.5) * 26, i % 2 ? C.grassD : "#7fae7a")) +
  many(n, (_, k, g) => {
    const x = n > 1 ? L(13, 51, k) : 32,
      top = 24 - Math.sin(k * Math.PI) * 8,
      m = Math.max(2, Math.round(5 * long));
    return (
      S(`M${f(L(28, 36, k))} 57Q${f(L(26, 38, k))} 44 ${f(x)} ${f(top + 6)}`, "#7fae7a", 1.8) +
      many(m, (j) =>
        O(
          x + (j % 2 ? 1.2 : -1.2) * fat,
          top + 8 - j * 3.6 * g,
          3 * fat * (1 - (j / m) * 0.45),
          j % 2 ? "#a48fdc" : "#8b74c9",
          2.5,
        ),
      )
    );
  });
/** 一朵四瓣的小花，一笔画成 */
const floret = (x: number, y: number, r: number, turn: number, c: string, core = "#fff6d8") => {
  const at = (k: number, q: number) =>
    `${f(x + Math.cos(turn + k * 1.571) * q)} ${f(y + Math.sin(turn + k * 1.571) * q)}`;
  return (
    P(
      `M${at(0.5, r * 0.34)}${[1, 2, 3, 4].map((k) => `C${at(k - 0.42, r * 1.3)} ${at(k + 0.42, r * 1.3)} ${at(k + 0.5, r * 0.34)}`).join("")}Z`,
      c,
    ) + O(x, y, r * 0.2, core)
  );
};
/** 绣球：一团四瓣小花，外头的深、里头朝上的浅。n 朵 */
export const pomOf = (x: number, y: number, r: number, n = 9, c = "#9db1ea", l = "#c9d5f7") =>
  O(x, y, r * 0.98, mix(c, "#4a4f86", 0.35)) +
  many(n, (i, _, g) => {
    const m = Math.ceil(n) - 1 - i,
      a = m * 2.4 - 2,
      q = r * 0.8 * Math.sqrt((m + 0.2) / n),
      u = x + Math.cos(a) * q,
      v = y + Math.sin(a) * q,
      s = Math.min(r * 0.62, (r * 1.78) / Math.sqrt(n)) * g;
    return floret(u, v, s, a, mix(c, l, clamp(0.55 - (v - y + (u - x) * 0.6) / r)));
  });
export const pomsOf = (n = 3, r = 9, each = 9, second = 0) =>
  leaf(32, 54, 27, 8, -158, C.grassD, C.grassX) +
  leaf(32, 54, 27, 8, -22, C.grass, C.grassD) +
  leaf(32, 55, 22, 8, -118, C.grass, C.grassD) +
  leaf(32, 55, 22, 8, -62, C.grassD, C.grassX) +
  many(n, (i, _, g) => {
    const [x, y] = [
      [32, 21],
      [18, 32],
      [46, 32],
      [24, 12],
      [42, 13],
      [32, 38],
    ][i % 6];
    return R(i + 5) < second ? pomOf(x, y, r * g, each, "#e59ac0", "#f7c9de") : pomOf(x, y, r * g, each);
  });
/** 向日葵。disc 花盘多大，nod 低头多少 */
export const sunflowerOf = (disc = 0.5, nod = 0, x = 32) => {
  const y = 23 + nod * 5,
    r = 15.5;
  return (
    S(`M${x} 57Q${x} 42 ${f(x + nod * 3)} ${f(y)}`, C.grassD, 3.4) +
    leaf(x, 47, 17, 6, -28) +
    leaf(x, 42, 17, 6, -152, C.grassD, C.grassX) +
    G(
      many(14, (i) => {
        const a = i * (360 / 14);
        return leaf(
          Math.cos((a * Math.PI) / 180) * 5,
          Math.sin((a * Math.PI) / 180) * 5,
          r - 4,
          3.4,
          a,
          i % 2 ? "#f9cb4a" : "#ffdc70",
          "#e9a935",
          false,
        );
      }) +
        O(0, 0, r * L(0.32, 0.7, disc), "#7a4a2c") +
        O(0, 0, r * L(0.2, 0.48, disc), "#9a6239"),
      `translate(${f(x + nod * 4)} ${f(y)}) scale(1 ${f(L(1, 0.52, nod))})`,
    )
  );
};
/** 玉簪：镶白边的宽叶围一圈 */
export const hostaOf = (rim = 0.4, droop = 0.3, n = 7) =>
  many(n, (_, k) => {
    const a = L(-172, -8, k),
      len = 26 * (0.86 + 0.18 * Math.sin(k * Math.PI)),
      side = k < 0.5 ? -1 : 1;
    const d = (w: number) =>
      `M0 0C${f(len * 0.14)} ${f(-w)} ${f(len * 0.62)} ${f(-w * 1.15 + droop * 3 * side)} ${f(len)} ${f(droop * 12 * side)}C${f(len * 0.62)} ${f(w * 1.15 + droop * 3 * side)} ${f(len * 0.14)} ${f(w)} 0 0Z`;
    return G(
      P(d(7), rim > 0.02 ? "#f2edc4" : "#5fa383") +
        P(d(7 * (1 - rim * 0.42)), k < 0.5 ? "#5fa383" : "#4b9075"),
      `translate(32 55) rotate(${f(a)})`,
    );
  });

/* ---------- 围栏和墙 ---------- */
export const picketsOf = (n = 5, gap = 1, uneven = 0, point = 1, w = 7, h = 32, wave = 0) => {
  const step = (w + 3 * gap) * 1,
    x0 = 32 - ((n - 1) * step) / 2 - w / 2;
  return (
    [43, 30].map((y) => B(4, y, 56, 4, 1.6, K.woodD) + B(4, y, 56, 1.5, 0.7, K.wood)).join("") +
    many(n, (i) => {
      const k = n > 1 ? i / (n - 1) : 0.5,
        q = h * (1 + (R(i + 3) - 0.5) * uneven * 0.7 + Math.sin(k * Math.PI) * wave * 0.4);
      return board(x0 + i * step, 56 - q, w, q, i % 2 ? K.wood : "#c08a5c", point);
    })
  );
};
export const wallOf = (cols = 3, rows = 3, round = 1.8, w = 48, h = 32, loose = 0, stone = true) =>
  B(32 - w / 2 + 1, 55 - h + 2, w - 2, h - 2, 3, stone ? K.stoneX : "#8a5847") +
  many(Math.round(rows), (j) => {
    const bh = h / Math.round(rows),
      m = Math.round(cols),
      off = j % 2 ? 0.5 : 0;
    return many(m + 1, (i) => {
      const bw = w / m,
        a = clamp(32 - w / 2 + (i - off) * bw, 32 - w / 2, 32 + w / 2),
        b = clamp(32 - w / 2 + (i + 1 - off) * bw, 32 - w / 2, 32 + w / 2),
        y = 55 - bh * (j + 1),
        q = R(i * 5 + j * 11),
        c = stone ? mix(K.stoneD, K.stoneL, 0.25 + q * 0.7) : mix(K.brickD, K.brickL, 0.25 + q * 0.7);
      return b - a < 3
        ? ""
        : G(
            B(a + 0.7, y + 0.7, b - a - 1.4, bh - 1.4, round, c) +
              B(a + 2.4, y + 1.6, Math.max(1, b - a - 6), Math.max(1, bh * 0.2), 0.9, K.rim, 0.7),
            `translate(${f((q - 0.5) * loose * 3)} ${f(-(R(i + j * 3) - 0.2) * loose * 2)})`,
          );
    });
  });
export const archOf = (n = 7, wide = 13, thick = 8, rise = 1, x = 32, y = 55) => {
  const top = y - 18,
    q = (r: number, a: number): Pt => [x + Math.cos(a) * r, top - Math.sin(a) * r * rise];
  return (
    [-1, 1]
      .map((s) =>
        [0, 1]
          .map((j) =>
            B(
              x + (s < 0 ? -wide - thick : wide),
              top + j * 9 + 0.5,
              thick,
              8.4,
              1.8,
              j ? K.stone : mix(K.stone, K.stoneL, 0.4),
            ),
          )
          .join(""),
      )
      .join("") +
    many(n, (i) => {
      const a = (i / Math.ceil(n)) * Math.PI + 0.03,
        b = ((i + 1) / Math.ceil(n)) * Math.PI - 0.03;
      return poly(
        [q(wide, a), q(wide + thick, a), q(wide + thick, b), q(wide, b)],
        mix(K.stoneD, K.stoneL, 0.3 + (i % 3) * 0.25 + (i / n) * 0.15),
        1.2,
      );
    })
  );
};
export const vineOn = (k: number) =>
  many(k * 9, (i, _, g) => {
    const x = 13 + ((i * 5) % 9) * 1.6 + (i > 4 ? 7 : 0),
      y = 55 - i * 4.1;
    return leaf(x, y, 8.5 * g, 3.9 * g, -150 + (i % 3) * 58, i % 2 ? C.grass : "#7cb35c", C.grassD);
  });

/* ---------- 小物 ---------- */
export const mushroomOf = (x = 32, y = 56, r = 17, dome = 1, stem = 20, thick = 1, dots = 1) =>
  P(
    `M${f(x - 5.4 * thick)} ${y}Q${f(x - 3.4 * thick)} ${f(y - stem * 0.6)} ${f(x - 3.6 * thick)} ${f(y - stem)}H${f(x + 3.6 * thick)}Q${f(x + 3.6 * thick)} ${f(y - stem * 0.6)} ${f(x + 5.8 * thick)} ${y}Z`,
    C.cream,
  ) +
  P(
    `M${f(x + 0.6)} ${y}Q${f(x + 1.2)} ${f(y - stem * 0.6)} ${f(x + 0.8)} ${f(y - stem)}H${f(x + 3.6 * thick)}Q${f(x + 3.6 * thick)} ${f(y - stem * 0.6)} ${f(x + 5.8 * thick)} ${y}Z`,
    C.creamD,
  ) +
  O(x, y - stem + 1, r * 0.8, "#dcb88f", 3) +
  P(
    `M${f(x - r)} ${f(y - stem + 1)}C${f(x - r)} ${f(y - stem - 14 * dome)} ${f(x - r * 0.45)} ${f(y - stem - 19 * dome)} ${x} ${f(y - stem - 19 * dome)}S${f(x + r)} ${f(y - stem - 14 * dome)} ${f(x + r)} ${f(y - stem + 1)}Q${x} ${f(y - stem + 6)} ${f(x - r)} ${f(y - stem + 1)}Z`,
    "#e27862",
  ) +
  O(x - r * 0.42, y - stem - 7 * dome, r * 0.2 * dots, C.cream, r * 0.17 * dots) +
  O(x + r * 0.22, y - stem - 12 * dome, r * 0.17 * dots, C.cream, r * 0.13 * dots) +
  O(x + r * 0.6, y - stem - 4 * dome, r * 0.14 * dots, C.cream, r * 0.13 * dots);
export const stumpOf = (rings = 3, root = 1, w = 17, h = 20) =>
  P(
    `M${f(32 - w - 6 * root)} 56Q${f(32 - w)} 53 ${f(32 - w)} ${f(56 - h)}H${f(32 + w)}Q${f(32 + w)} 53 ${f(32 + w + 6 * root)} 56Z`,
    K.wood,
  ) +
  P(`M36 56V${f(56 - h)}H${f(32 + w)}Q${f(32 + w)} 53 ${f(32 + w + 6 * root)} 56Z`, K.woodD, 0.6) +
  O(32, 56 - h, w, "#efd0a2", w * 0.42) +
  many(
    rings,
    (i, _, g) =>
      `<ellipse cx="32" cy="${f(56 - h)}" rx="${f((w * 0.86 * (i + 0.6)) / Math.max(1, rings))}" ry="${f((w * 0.36 * (i + 0.6)) / Math.max(1, rings))}" fill="none" stroke="${K.wood}" stroke-width="1.5" opacity="${f(g)}"/>`,
  );
export const logOf = (w = 44, r = 9) =>
  B(32 - w / 2, 54 - r * 2, w, r * 2, r, K.wood) +
  B(32 - w / 2, 54 - r * 0.9, w, r * 0.9, r * 0.45, K.woodD, 0.6) +
  S(`M${f(24 - w / 5)} ${f(54 - r * 1.5)}H${f(32 + w / 5)}`, K.woodL, 1.8) +
  O(32 + w / 2 - r * 0.7, 54 - r, r * 0.72, "#efd0a2", r) +
  O(32 + w / 2 - r * 0.7, 54 - r, r * 0.4, K.wood, r * 0.58, 0.5);
export const signOf = (n = 2, tip = 1, tilt = 0) =>
  board(29, 14, 6, 42, K.wood) +
  many(n, (i, _, g) => {
    const s = i % 2 ? -1 : 1,
      y = 17 + i * 12;
    return spin(
      G(
        P(
          `M-17 0H${f(14 - tip * 3)}L${f(14 + tip * 7)} 4.5L${f(14 - tip * 3)} 9H-17Q-19 9-19 7V2Q-19 0-17 0Z`,
          i % 2 ? "#c08a5c" : K.woodL,
        ) + S("M-12 4.500H7", K.woodD, 1.6, 0.7),
        `translate(32 ${y}) scale(${f(s * L(0.5, 1, g))} 1)`,
      ),
      tilt * (i % 2 ? -6 : 5),
      32,
      y + 4,
    );
  });
export const benchOf = (slats = 3, back = true, seat = 1) => {
  const y = 56 - 15 * seat;
  return (
    (back
      ? board(12, y - 19, 40, 5.4, "#c08a5c") +
        board(12, y - 11.5, 40, 5.4, K.wood) +
        B(15, y - 21, 4, 22, 1.5, K.woodD) +
        B(45, y - 21, 4, 22, 1.5, K.woodD)
      : "") +
    B(12, y, 5, 56 - y, 1.6, K.woodD) +
    B(47, y, 5, 56 - y, 1.6, K.woodD) +
    many(slats, (i) => B(8 - i, y - 2 + i * 3.3, 48 + i * 2, 3, 1.3, i % 2 ? K.wood : K.woodL))
  );
};
export const barrelOf = (belly = 1, hoops = 2, hoop = 1, n = 5) => {
  const w = 14,
    b = 5 * belly,
    d = `M${32 - w} 55Q${f(32 - w - b * 1.6)} 37 ${32 - w} 19H${32 + w}Q${f(32 + w + b * 1.6)} 37 ${32 + w} 55Z`;
  return (
    P(d, K.wood) +
    many(n, (_, k) =>
      S(
        `M${f(L(21, 43, k))} 21Q${f(L(21 - b * 0.7, 43 + b * 0.7, k))} 37 ${f(L(21, 43, k))} 53`,
        K.woodD,
        1.3,
        0.7,
      ),
    ) +
    many(hoops, (_, k) => {
      const y = hoops > 1 ? L(26, 48, k) : 37,
        q = w + b * 0.8 * Math.sin(((y - 19) / 36) * Math.PI) + 0.6;
      return (
        B(32 - q, y - 1.7 * hoop, q * 2, 3.4 * hoop, 1, K.iron) +
        B(32 - q, y - 1.7 * hoop, q * 1.1, 1.2 * hoop, 0.6, "#8d95a1")
      );
    }) +
    O(32, 19, w, "#e2b787", 4.4)
  );
};
export const crateOf = (n = 3, fruit = true) =>
  (fruit
    ? [
        [20, 25],
        [31, 22],
        [43, 25],
        [26, 27],
        [37, 27],
      ]
        .map(
          ([x, y], i) => O(x, y, 6.4, i % 2 ? "#e9704f" : "#f2935c") + O(x - 2, y - 2.2, 2, "#ffd2ac", 1.4),
        )
        .join("")
    : "") +
  B(10, 27, 44, 29, 2.5, K.woodD) +
  many(n, (i) => board(9, 27 + i * (29 / n), 46, 29 / n - 1.2, i % 2 ? K.wood : "#c08a5c")) +
  B(9, 26, 5, 30, 1.6, K.woodL) +
  B(50, 26, 5, 30, 1.6, K.wood);
export const potOf = (grow = 1, lip = 1, taper = 1, leaves = 5, tall = 1) => {
  const h = 21 * tall,
    y = 56 - h;
  return (
    many(leaves, (i, k, g) =>
      leaf(
        32,
        y + 1,
        21 * grow * L(0.5, 1, g) * (0.86 + 0.24 * Math.sin(k * 3.14)),
        5.4 * grow,
        L(-160, -20, k),
        i % 2 ? C.grass : "#7cb35c",
        C.grassD,
      ),
    ) +
    P(
      `M18 ${f(y)}H46L${f(46 - 6 * taper)} 54Q${f(45.6 - 6 * taper)} 56 ${f(43.6 - 6 * taper)} 56H${f(20.4 + 6 * taper)}Q${f(18.4 + 6 * taper)} 56 ${f(18 + 6 * taper)} 54Z`,
      K.tile,
    ) +
    P(
      `M36 ${f(y)}H46L${f(46 - 6 * taper)} 54Q${f(45.6 - 6 * taper)} 56 ${f(43.6 - 6 * taper)} 56H36Z`,
      K.tileD,
      0.6,
    ) +
    B(16 - lip, y - 2 * lip, 32 + lip * 2, 3.4 + lip * 2.6, 2, K.tileL) +
    B(36, y - 2 * lip, 12 + lip, 3.4 + lip * 2.6, 2, K.tileD, 0.35)
  );
};
/** 灯发的光。k 多亮，r 照多远 */
export const halo = (x: number, y: number, r: number, k = 1) =>
  O(x, y, r, K.glow, r, 0.2 * k) +
  O(x, y, r * 0.66, K.glow, r * 0.66, 0.3 * k) +
  O(x, y, r * 0.38, K.glowL, r * 0.38, 0.5 * k);
export const toroOf = (k = 1, roof = 1, room = 1, legs = 0) =>
  poly(
    [
      [24, 55],
      [27, 41],
      [37, 41],
      [40, 55],
    ],
    K.stone,
  ) +
  poly(
    [
      [33, 55],
      [33, 41],
      [37, 41],
      [40, 55],
    ],
    K.stoneD,
    1,
  ) +
  (legs > 0.5 ? P("M28.500 56Q32 45 35.500 56Z", "#3f4a55") : "") +
  B(20, 37, 24, 5, 2, K.stoneL) +
  B(24, 37 - 11 * room, 16, 11 * room, 1.5, K.stoneD) +
  B(27, 38.5 - 11 * room, 10, 11 * room - 3, 1.5, mix("#59606b", K.glow, k)) +
  P(
    `M${f(32 - 17 * roof)} ${f(27.5 + (1 - room) * 11)}Q${f(32 - 6 * roof)} ${f(24 + (1 - room) * 11)} 28 ${f(17 + (1 - room) * 11)}H36Q${f(32 + 6 * roof)} ${f(24 + (1 - room) * 11)} ${f(32 + 17 * roof)} ${f(27.5 + (1 - room) * 11)}Z`,
    K.stoneL,
  ) +
  O(32, 14.5 + (1 - room) * 11, 3.6, K.stone, 4);
export const paperOf = (k = 1, ribs = 5, fat = 1, grip = 1) =>
  (grip > 0.02 ? S(`M32 6V14`, K.woodD, 2, grip) + S("M25 6.500H39", K.woodD, 2.6, grip) : "") +
  B(26, 13, 12, 4, 1.6, K.woodD) +
  B(26, 47, 12, 4, 1.6, K.woodD) +
  O(32, 32, 16 * fat, mix("#d9b98b", "#ffc861", k), 16) +
  O(29, 29, 9.5 * fat, mix("#ead3ac", K.glowL, k), 10.5) +
  many(ribs, (_, q) => {
    const y = L(20, 44, q),
      w = 16 * fat * Math.sqrt(Math.max(0, 1 - ((y - 32) / 16) ** 2));
    return S(`M${f(32 - w)} ${f(y)}Q32 ${f(y + 3)} ${f(32 + w)} ${f(y)}`, "#c98a45", 1.2, 0.75);
  });
/** 小推车，把手朝左。spokes 几根辐条，wheel 轮子多大，inside 装着什么（不给就是一车花） */
export const cartOf = (spokes = 6, wheel = 1, inside?: string) => {
  const r = 11 * wheel,
    x = 39,
    y = 56 - r;
  return (
    S("M24 37L4 31", K.woodD, 3) +
    (inside ??
      [
        [28, 24],
        [38, 21],
        [48, 24],
      ]
        .map(([x, y], i) => bush(x, y + 6, 8, {}) + flower(x, y - 1, 4, i % 2 ? kinds.white : kinds.pink))
        .join("")) +
    P("M19 28H57L52 44H23Z", K.wood) +
    P("M44 28H57L52 44H44Z", K.woodD, 0.3) +
    S("M20.500 33.500H55M21.500 39H53.500", K.woodD, 1.4) +
    B(18, 26, 40, 4, 1.6, K.woodL) +
    `<circle cx="${x}" cy="${f(y)}" r="${f(r - 1.5)}" fill="none" stroke="${K.woodD}" stroke-width="3.4"/>` +
    many(spokes, (i) => {
      const a = (i / Math.ceil(spokes)) * Math.PI * 2;
      return S(`M${x} ${f(y)}L${f(x + Math.cos(a) * (r - 2))} ${f(y + Math.sin(a) * (r - 2))}`, K.woodL, 1.9);
    }) +
    O(x, y, 2.6, K.woodL)
  );
};

/* ---------- 房子 ---------- */
export type HouseLook = {
  pitch?: number;
  eave?: number;
  tile?: number;
  wins?: number;
  base?: number;
  stack?: number;
  wide?: number;
  tall?: number;
  door?: number;
  shutters?: number;
  droop?: number;
  planks?: number;
};
export const houseOf = (p: HouseLook = {}) => {
  const {
      pitch = 1,
      eave = 1,
      tile = 1,
      wins = 2,
      base = 0,
      stack = 0,
      wide = 1,
      tall = 1,
      door = 0.5,
      shutters = 0,
      droop = 0,
      planks = 0,
    } = p,
    w = 17 * wide,
    h = 19 * tall,
    y = 56 - h,
    rh = 17 * pitch,
    ew = w + 3 + 3.5 * eave,
    rows = Math.max(2, Math.round(4.4 - tile * 1.6)),
    dx = L(32 - w + 7, 32 + w - 7, door);
  const slots = [-0.62, 0.62, -0.02].filter((u) => Math.abs(32 + u * w - dx) > 7);
  return (
    (stack > 0.02
      ? G(
          B(40, y - rh - 2, 7, 15, 1.2, K.stone) + B(39, y - rh - 4, 9, 4, 1.4, K.stoneL),
          `translate(0 ${f((1 - stack) * 12)})`,
          stack,
        )
      : "") +
    B(32 - w, y - 3, w * 2, h + 3, 1.8, K.wall) +
    B(32 + w * 0.5, y - 3, w * 0.5, h + 3, 1.8, K.wallD, 0.7) +
    (planks > 0
      ? many(planks, (_, k) => S(`M${f(L(32 - w + 2, 32 + w - 2, k))} ${f(y)}V55`, K.wood, 1.8, 0.8))
      : "") +
    (base > 0.02
      ? many(5, (i) =>
          B(
            32 - w + (i * w * 2) / 5,
            56 - 9 * base,
            (w * 2) / 5 - 0.8,
            9 * base,
            1.4,
            i % 2 ? K.stone : K.stoneL,
          ),
        )
      : "") +
    P(`M${f(dx - 4.5)} 56V${f(56 - 9)}a4.500 4.500 0 0 1 9 0V56Z`, K.wood) +
    S(`M${f(dx)} 45V55`, K.woodD, 1.2) +
    many(Math.min(wins, slots.length), (i, _, g) => {
      const x = 32 + slots[i] * w;
      return zoom(
        (shutters > 0.02
          ? B(x - 6.5, y + 3.5, 2.8, 7.5, 1, "#6fb0a8", shutters) +
            B(x + 3.7, y + 3.5, 2.8, 7.5, 1, "#6fb0a8", shutters)
          : "") +
          B(x - 3.7, y + 3, 7.4, 8.4, 2.6, K.wood) +
          B(x - 2.4, y + 4.3, 4.8, 5.8, 1.6, K.glow) +
          S(`M${f(x)} ${f(y + 4.5)}V${f(y + 10)}M${f(x - 2.2)} ${f(y + 7.2)}H${f(x + 2.2)}`, K.wood, 1),
        g,
        x,
        y + 7,
      );
    }) +
    many(rows, (j) => {
      const k0 = j / rows,
        k1 = (j + 1.25) / rows,
        a = ew * (1 - k0 * 0.62),
        b = ew * (1 - Math.min(1, k1) * 0.62),
        y0 = y + 1 - k0 * rh,
        y1 = y + 1 - Math.min(1.02, k1) * rh,
        m = Math.max(3, Math.round(8 - tile * 3 - j * 0.6)),
        d = j ? 0 : droop * 4;
      return (
        P(
          `M${f(32 - a)} ${f(y0 + d)}Q32 ${f(y0 - d * 0.4)} ${f(32 + a)} ${f(y0 + d)}L${f(32 + b)} ${f(y1)}H${f(32 - b)}Z`,
          j % 2 ? K.tile : mix(K.tile, K.tileD, 0.35),
        ) +
        many(m, (i) => {
          const u = -1 + (2 * (i + 0.5)) / m;
          return P(
            `M${f(32 + (u - 0.94 / m) * a)} ${f(y0 - 1 + d * u * u)}h${f((1.88 / m) * a)}q0 3-${f((0.94 / m) * a)} 3t-${f((0.94 / m) * a)}-3Z`,
            (i + j) % 2 ? K.tile : K.tileL,
          );
        })
      );
    })
  );
};

/* ---------- 水 ---------- */
/** 俯看的水面 */
export const waterOf = (
  rx = 23,
  ry = 16,
  rough = 0.1,
  foam = 1,
  ripple = 1,
  c: string = K.water,
  x = 32,
  y = 34,
) => {
  const ring = (q: number, col: string) => {
    const p = Array.from({ length: 12 }, (_, i): string => {
      const a = (i / 12) * Math.PI * 2,
        k = 1 + rough * (Math.sin(a * 3 + 1) + 0.7 * Math.sin(a * 5 + 2));
      return `${f(x + Math.cos(a) * (rx * k + q))} ${f(y + Math.sin(a) * (ry * k + q))}`;
    });
    return `<path d="M${p.join("L")}Z" fill="${col}" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>`;
  };
  return (
    ring(2.5, C.soilL) +
    ring(-0.6, mix(c, K.foam, clamp(foam) * 0.92)) +
    ring(-1 - 1.9 * clamp(foam), c) +
    many(ripple * 5, (i, _, g) => {
      const a = [
        [-8, -5],
        [7, 3],
        [-3, 7],
        [10, -6],
        [-13, 3],
      ][i % 5];
      return S(`M${f(x + a[0] * (rx / 23) - 5)} ${f(y + a[1] * (ry / 16))}q3-2 5 0t5 0`, K.waterL, 2, g);
    })
  );
};
export const fallOf = (wide = 1, tall = 1, puffs = 4, puff = 1, reach = 0) => {
  const y = 45 - 28 * tall,
    w = 9 * wide;
  return (
    O(32, 51, 25, K.waterD, 6.5) +
    O(32, 50, 23, K.water, 5.5) +
    rock(13, 54, 20, 54 - y + 3, false, 1) +
    rock(51, 54, 20, 54 - y + 1, true, 1) +
    P(
      `M${f(32 - w)} ${f(y)}Q32 ${f(y - 4)} ${f(32 + w)} ${f(y)}L${f(32 + w + 1 + reach * 2)} 49H${f(32 - w - 1 - reach * 2)}Z`,
      K.water,
    ) +
    many(4, (_, k) =>
      S(
        `M${f(L(32 - w * 0.7, 32 + w * 0.7, k))} ${f(y + 1)}L${f(L(32 - w * (0.75 + reach * 0.3), 32 + w * (0.75 + reach * 0.3), k))} 47`,
        k > 0.3 && k < 0.7 ? K.foam : K.waterL,
        2.2,
      ),
    ) +
    many(puffs, (i, k, g) =>
      O(L(32 - w - 4, 32 + w + 4, k), 49.5 + (i % 2) * 1.5, 4.6 * puff * g, K.foam, 3.5 * puff * g),
    )
  );
};
export const lilyOf = (n = 3, notch = 0.5, size = 1, blooms = 1) =>
  many(n, (i, _, g) => {
    const [x, y] = [
        [24, 40],
        [43, 34],
        [38, 48],
        [18, 27],
        [50, 47],
        [30, 24],
      ][i % 6],
      r = 9.5 * size * g,
      a = 0.12 + notch * 0.5,
      turn = i * 1.3 - 0.6;
    const e = (q: number) => `${f(x + Math.cos(turn + q) * r)} ${f(y + Math.sin(turn + q) * r * 0.66)}`;
    return (
      P(`M${f(x)} ${f(y)}L${e(a)}A${f(r)} ${f(r * 0.66)} 0 1 1 ${e(-a)}Z`, i % 2 ? C.grass : "#7cb35c") +
      S(
        `M${f(x)} ${f(y)}L${e(Math.PI)}M${f(x)} ${f(y)}L${e(Math.PI * 0.6)}M${f(x)} ${f(y)}L${e(Math.PI * 1.4)}`,
        C.grassL,
        1.1,
        0.8,
      )
    );
  }) +
  many(blooms, (i, _, g) =>
    flower([26, 44, 37][i % 3], [36, 29, 43][i % 3], 6.4 * g, { ...kinds.pink, elev: 40, cup: 0.7, n: 6 }),
  );
export const bridgeOf = (rise = 1, rail = 1, stone = false, n = 9, wall = 1, hole = 1) => {
  const top = (u: number) => 42 - (1 - u * u) * 15 * rise,
    at = (u: number) => 32 + u * 27;
  const c = stone ? [K.stoneL, K.stone, K.stoneX] : [K.woodL, K.wood, K.woodD];
  return (
    P("M-2 50Q32 46 66 50V68H-2Z", K.water) +
    S("M8 56q4-2.500 8 0t8 0M40 58q4-2.500 8 0t8 0", K.waterL, 2) +
    (stone
      ? P(
          `M${at(-1)} 53V${f(top(-1))}Q32 ${f(42 - 30 * rise)} ${at(1)} ${f(top(1))}V53H${f(32 + 13 * hole)}Q${f(32 + 11 * hole)} ${f(53 - 14 * rise)} 32 ${f(53 - 15 * rise)}Q${f(32 - 11 * hole)} ${f(53 - 14 * rise)} ${f(32 - 13 * hole)} 53Z`,
          K.stone,
        ) +
        many(n, (_, k) => {
          const a = L(0.06, 0.94, k) * Math.PI,
            r = 13 * hole;
          return S(
            `M${f(32 - Math.cos(a) * r)} ${f(53 - Math.sin(a) * 15 * rise)}L${f(32 - Math.cos(a) * (r + 4.5))} ${f(53 - Math.sin(a) * (15 * rise + 4.5))}`,
            K.rim,
            1.4,
          );
        })
      : "") +
    many(n, (i, k) => {
      const u = L(-0.96, 0.96, k);
      return B(at(u) - 27 / n, top(u) - 2, 54 / n - 0.6, stone ? 4 : 4.6, 1.2, i % 2 ? c[0] : c[1]);
    }) +
    (stone
      ? ""
      : S(
          `M${at(-1)} ${f(top(-1) + 3.5)}Q32 ${f(42 - 30 * rise + 4)} ${at(1)} ${f(top(1) + 3.5)}`,
          c[2],
          2,
        )) +
    (stone && rail > 0.02
      ? P(
          `M${at(-1)} ${f(top(-1) - 1)}Q32 ${f(42 - 30 * rise - 1)} ${at(1)} ${f(top(1) - 1)}V${f(top(1) - 8 * wall)}Q32 ${f(42 - 30 * rise - 8 * wall)} ${at(-1)} ${f(top(-1) - 8 * wall)}Z`,
          K.stoneD,
        ) +
        S(
          `M${at(-1)} ${f(top(-1) - 8 * wall)}Q32 ${f(42 - 30 * rise - 8 * wall)} ${at(1)} ${f(top(1) - 8 * wall)}`,
          K.stoneL,
          3.6,
        )
      : "") +
    (!stone && rail > 0.02
      ? G(
          S(
            `M${at(-0.95)} ${f(top(-0.95) - 11 * wall)}Q32 ${f(42 - 30 * rise - 11 * wall)} ${at(0.95)} ${f(top(0.95) - 11 * wall)}`,
            c[0],
            3,
          ) +
            [-0.95, -0.48, 0, 0.48, 0.95]
              .map((u) => S(`M${f(at(u))} ${f(top(u) - 11.5 * wall)}V${f(top(u) - 1)}`, c[1], 2.8))
              .join(""),
          "",
          rail,
        )
      : "")
  );
};
export { shadow };

/* ---------- 苔、碎石堆、火、帐篷 ---------- */
export const moss = (k: number) =>
  many(k * 9, (i, _, g) =>
    O(
      [22, 30, 37, 16, 44, 26, 34, 41, 20][i],
      [29, 25, 28, 37, 34, 34, 33, 40, 43][i],
      5.6 * g,
      i % 3 ? C.grass : C.grassL,
      3.6 * g,
    ),
  );
export const heap = (n: number, x = 32) =>
  many(n, (i, _, g) => {
    const [dx, dy, s] = [
      [-13, 0, 1],
      [0, 0, 1.05],
      [13, 0, 0.95],
      [-6, -9, 0.9],
      [7, -9, 0.92],
      [0, -18, 0.8],
      [-20, 1, 0.6],
      [20, 1, 0.6],
    ][i % 8];
    return rock(x + dx, 56 + dy, 16 * s * g, 13 * s * g, i % 2 > 0, 0.8, i);
  });
/** 一团火：几片水滴形的火苗挤在一起，底下架着柴。tall 多高，logs 几根柴 */
export const flames = (n: number, tall: number, logs = 3) => {
  const one = (x: number, h: number, w: number, c: string, bend: number) =>
    P(
      `M${f(x - w)} 50Q${f(x - w * 1.25)} ${f(50 - h * 0.45)} ${f(x + bend)} ${f(50 - h)}Q${f(x + w * 1.25)} ${f(50 - h * 0.45)} ${f(x + w)} 50Q${f(x)} 55 ${f(x - w)} 50Z`,
      c,
    );
  return (
    many(n, (i, _, g) =>
      one(
        32 + [0, -9, 9, -5, 5, -13, 13][i],
        [36, 25, 24, 30, 28, 16, 16][i] * tall * g,
        [8.5, 6.5, 6.5, 6, 6, 5, 5][i] * g,
        i % 2 ? "#f08a3c" : "#ec6f35",
        [2, -4, 5, -1, 3, -5, 5][i],
      ),
    ) +
    many(Math.min(n, 4), (i, _, g) =>
      one(
        32 + [0, -6, 6, 2][i],
        [19, 13, 12, 10][i] * tall * g,
        [5, 3.8, 3.8, 3][i] * g,
        i ? "#fbc455" : "#ffe08a",
        [1, -2, 3, 0][i],
      ),
    ) +
    many(logs, (i) => {
      const k = logs > 1 ? i / (Math.ceil(logs) - 1) : 0.5;
      return (
        S(`M${f(L(12, 52, k))} 57L${f(L(40, 24, k))} 47`, i % 2 ? K.wood : K.woodD, 5) +
        O(L(12, 52, k), 57, 2.4, "#efd0a2")
      );
    })
  );
};
/** 小帐篷。stripes 几道条纹，open 门帘掀开多少，slack 布多松，lit 里面亮不亮 */
export const tent = (stripes: number, open: number, slack = 0, lit = 0) => {
  const q = slack * 5;
  return (
    S("M29 9L35 15M35 9L29 15", K.woodD, 3) +
    P(`M32 13Q${f(20 + q)} ${f(36 + q)} 5 57H59Q${f(44 - q)} ${f(36 + q)} 32 13Z`, C.cream) +
    many(stripes, (i) => {
      const k0 = (i * 2 + 0.5) / (stripes * 2),
        k1 = (i * 2 + 1.5) / (stripes * 2);
      return P(`M32 13L${f(L(5, 59, k0))} 57H${f(L(5, 59, k1))}Z`, "#ee9a6a");
    }) +
    P(`M32 26L${f(32 - 11)} 57H${f(32 + 11)}Z`, mix("#6d4f43", K.glow, lit)) +
    P(`M32 25L${f(L(32, 17, open))} 57H20Z`, "#fff6df") +
    P(`M32 25L${f(L(32, 47, open))} 57H44Z`, "#eadcbb")
  );
};
/** 碎石堆，整堆放大缩小 */
export const heapAt = (k: number) => zoom(heap(6), k, 32, 57);
/** 小雏菊的一朵花 */
export const daisyOf = (x: number, y: number, r: number) =>
  flower(x, y, r, { ...kinds.white, n: 9, elev: 62 });
/** 薰衣草的一根花穗，底下在 (x, y) */
export const spikeOf = (x: number, y: number, k = 1) =>
  many(6, (j) =>
    O(
      x + (j % 2 ? 1.5 : -1.5) * k,
      y - j * 3 * k,
      3.3 * k * (1 - j * 0.09),
      j % 2 ? "#a48fdc" : "#8b74c9",
      2.6 * k,
    ),
  );
/** 香蒲的一根蒲棒，顶在 (x, y) */
export const rodOf = (x: number, y: number) =>
  S(`M${f(x)} ${f(y - 4)}V${f(y + 2)}`, C.grassD, 1.6) +
  B(x - 3, y, 6, 14, 3, "#a5673c") +
  B(x - 1.8, y + 2, 1.9, 9, 0.9, "#cf9560");
/** 荷叶，从侧上方看 */
export const padOf = (x: number, y: number, r: number, c: string = C.grass) =>
  O(x, y + 1.6, r, mix(c, C.grassX, 0.55), r * 0.42) +
  O(x, y, r, c, r * 0.4) +
  [-0.9, -0.45, 0.45, 0.9]
    .map((u) =>
      S(`M${f(x)} ${f(y)}L${f(x + u * r * 0.86)} ${f(y - (1 - Math.abs(u)) * r * 0.32)}`, C.grassL, 1, 0.8),
    )
    .join("");
/** 一串葡萄，梗在 (x, y) */
export const bunchOf = (x: number, y: number, k: number) =>
  G(
    S("M0-6V2", K.woodD, 2.4) +
      (
        [
          [-9, 5],
          [0, 4],
          [9, 5],
          [-5, 13],
          [5, 13],
          [0, 21],
        ] as Pt[]
      )
        .map(([a, b], i) => O(a, b, 5.8, i % 2 ? "#8a6bbd" : "#a486d2") + O(a - 1.6, b - 1.8, 1.7, "#d6c4ef"))
        .join(""),
    `translate(${f(x)} ${f(y)}) scale(${f(k)})`,
  );
/** 草编蜂箱，满幅。n 盘几圈，puff 草绳多鼓 */
export const skepOf = (n: number, puff: number, fat = 1) => {
  const m = Math.max(2, n),
    h = 46 / m;
  return (
    B(6, 55, 52, 5, 1.6, K.woodL) +
    many(m, (i, _, g) => {
      const k = (i + 0.5) / m,
        w = 24 * fat * Math.sqrt(Math.max(0.03, 1 - (k * 0.96) ** 2.4)),
        y = 55 - (i + 1) * h,
        r = Math.min(h * 0.5, L(0.6, 1, puff) * h * 0.5);
      return (
        B(
          32 - w - puff * 1.6,
          y - puff * 0.8,
          (w + puff * 1.6) * 2,
          h + puff * 1.6 - 0.4,
          Math.max(0.8, r * puff * 1.1),
          mix("#c9983f", "#8a5a34", 0.2),
          g,
        ) +
        B(
          32 - w - puff * 1.6,
          y - puff * 0.8,
          (w + puff * 1.6) * 2,
          h * L(0.96, 0.8, puff),
          Math.max(0.8, r * puff * 1.1),
          i % 2 ? "#efc566" : "#e6b451",
          g,
        ) +
        B(32 - w * 0.8, y + h * 0.16, w * 0.9, Math.max(1, h * 0.2), 1, "#fbe3a0", g) +
        many(Math.round(w / 3.6), (j) =>
          S(`M${f(32 - w + 5 + j * 7)} ${f(y + 0.6)}l1.600 ${f(h * 0.7)}`, "#c9983f", 1.1, 0.8 * g),
        )
      );
    }) +
    P("M26.500 55V50A5.500 5.500 0 0 1 37.500 50V55Z", "#6b4630")
  );
};
