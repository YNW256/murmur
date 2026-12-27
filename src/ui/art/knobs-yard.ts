/** 小景自己的小图：秋千、小船、留声机、热气球、小舞台…… */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  bush,
  clamp,
  clip,
  cloud,
  ease,
  f,
  flower,
  kinds,
  leaf,
  many,
  mix,
  spin,
  zoom,
} from "./kit";
import * as p from "./parts";
import {
  H,
  air,
  coils,
  deep,
  dusk,
  fire,
  grass,
  lake,
  loop,
  lying,
  mute,
  night,
  on,
  paper,
  pg,
  pool,
  posy,
  show,
  showStone,
  sky,
  soil,
  stake,
  stick,
  whole,
  type Parts,
  type Pick,
  type Pt,
  type Rule,
} from "./stage";

const { K } = p;
const line = (p: Pt[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;

/** 小帐篷，斜着看：正面敞着门，往右后方拉长 */
export const tentDeep = (d: number): Parts => {
  const w = 30,
    x = 32 - (w + d) / 2,
    v: Pt = [d, -d * 0.42],
    a: Pt = [x, 58],
    b: Pt = [x + w, 58],
    t: Pt = [x + w / 2, 20],
    at = (p0: Pt, k: number): Pt => [p0[0] + v[0] * k, p0[1] + v[1] * k],
    n = Math.max(1, Math.round(d / 5));
  return [
    [
      "side",
      many(n, (i) =>
        pg(
          [at(t, i / n), at(t, (i + 1) / n), at(b, (i + 1) / n), at(b, i / n)],
          i % 2 ? "#ee9a6a" : "#fff3da",
          0.6,
        ),
      ) + stick(t[0], t[1], at(t, 1)[0] + 2, at(t, 1)[1] - 0.8, 2.6),
    ],
    [
      "front",
      pg([a, b, t], "#f6e6c4", 1.6) +
        pg(
          [
            [x + w / 2, 27],
            [x + w * 0.72, 58],
            [x + w * 0.28, 58],
          ],
          "#7a5643",
          1,
        ) +
        pg(
          [
            [x + w / 2, 27],
            [x + w * 0.28, 58],
            [x + w * 0.2, 58],
          ],
          "#fffaf0",
          1,
        ) +
        pg(
          [
            [x + w / 2, 27],
            [x + w * 0.72, 58],
            [x + w * 0.8, 58],
          ],
          "#e2cda2",
          1,
        ) +
        stick(a[0] - 1, 58, t[0] + 3, 13, 2.8) +
        stick(b[0] + 1, 58, t[0] - 3, 13, 2.8),
    ],
  ];
};

/* ---------- 稻草人、菜地 ---------- */
export const cabbage = (x: number, y: number, r: number) =>
  bush(x, y, r, { light: "#d5ecae", mid: "#a9d58d", dark: "#6fae74" });
/** 一把散开的稻草，朝 deg */
const wisp = (x: number, y: number, s: number, deg: number) =>
  G(
    [-34, -12, 12, 34]
      .map((a, i) => G(S("M0 0V-9", i % 2 ? H.strawD : H.straw, 2.4), `rotate(${a})`))
      .join(""),
    `translate(${f(x)} ${f(y)}) rotate(${deg}) scale(${f(s)})`,
  );
export const scarecrow = (o: { arm?: number; shirt?: number; hat?: number; low?: number } = {}): Parts => {
  const { arm = 1, shirt = 1, hat = 1, low = 0.3 } = o,
    a = 23 * arm,
    w = 8.5 * shirt,
    y = L(12, 21, low),
    q = 14 * hat,
    body = `M${f(32 - w * 0.86)} 24H${f(32 + w * 0.86)}L${f(32 + w * 1.3)} 47Q32 50 ${f(32 - w * 1.3)} 47Z`,
    sleeve = Math.max(w * 0.86 + 3, a * 0.72),
    arms = `M${f(32 - sleeve)} ${f(25 - shirt)}H${f(32 + sleeve)}V${f(31 + shirt * 2)}H${f(32 - sleeve)}Z`,
    plaid = (d: string) =>
      P(d, "#fbead2") +
      clip(
        d,
        many(12, (i) => B(4 + i * 5.4, 20, 2.6, 34, 0, H.red, 0.72)) +
          many(7, (i) => B(0, 23 + i * 5, 64, 2.4, 0, H.red, 0.72)),
      );
  return [
    ["pole", B(29.8, 20, 4.4, 38, 1.4, K.wood) + B(32.4, 20, 1.8, 38, 0.8, K.woodD, 0.6)],
    [
      "arm",
      stick(32 - a, 28.5, 32 + a, 28.5, 3.2) +
        wisp(32 - a + 1, 28.5, 0.95, -90) +
        wisp(32 + a - 1, 28.5, 0.95, 90),
    ],
    [
      "shirt",
      plaid(arms) +
        plaid(body) +
        wisp(32 - w * 0.6, 46, 0.7, 186) +
        wisp(32 + w * 0.6, 46, 0.7, 174) +
        S(`M${f(32 - w * 1.12)} 41H${f(32 + w * 1.12)}`, H.rope, 2.2),
    ],
    [
      "neck",
      wisp(29, 26, 0.86, -18) +
        wisp(35, 26, 0.86, 18) +
        O(32, 20.5, 5.6, H.straw, 5.4) +
        O(30.6, 19.5, 3, H.strawL, 3.4),
    ],
    [
      "hat",
      O(32, y + 2, q, H.strawD, q * 0.29) +
        O(32, y + 1, q, H.straw, q * 0.27) +
        P(
          `M${f(32 - q * 0.52)} ${f(y + 0.6)}C${f(32 - q * 0.52)} ${f(y - q * 0.92)} ${f(32 + q * 0.52)} ${f(y - q * 0.92)} ${f(32 + q * 0.52)} ${f(y + 0.6)}Q32 ${f(y + q * 0.14 + 0.6)} ${f(32 - q * 0.52)} ${f(y + 0.6)}Z`,
          H.strawL,
        ) +
        P(
          `M${f(32 + q * 0.12)} ${f(y - q * 0.68)}C${f(32 + q * 0.5)} ${f(y - q * 0.6)} ${f(32 + q * 0.52)} ${f(y - q * 0.2)} ${f(32 + q * 0.52)} ${f(y + 0.6)}Q${f(32 + q * 0.3)} ${f(y + q * 0.1 + 0.6)} ${f(32 + q * 0.12)} ${f(y + q * 0.12 + 0.6)}Z`,
          H.straw,
        ) +
        P(
          `M${f(32 - q * 0.53)} ${f(y - q * 0.12)}Q32 ${f(y + q * 0.06)} ${f(32 + q * 0.53)} ${f(y - q * 0.12)}L${f(32 + q * 0.52)} ${f(y + 0.6)}Q32 ${f(y + q * 0.16 + 0.6)} ${f(32 - q * 0.52)} ${f(y + 0.6)}Z`,
          H.red,
        ),
    ],
  ];
};

/* ---------- 小船、木筏 ---------- */
/** 一支桨，从把手到桨叶 */
const oar = (x0: number, y0: number, x1: number, y1: number, s = 1) => {
  const a = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return (
    stick(x0, y0, x1, y1, 2.8 * s, "#c9955f", "#eac592") +
    G(
      P(
        `M${f(-13 * s)} 0Q${f(-9 * s)} ${f(-4.4 * s)} ${f(2 * s)} ${f(-4 * s)}Q${f(5 * s)} 0 ${f(2 * s)} ${f(4 * s)}Q${f(-9 * s)} ${f(4.4 * s)} ${f(-13 * s)} 0Z`,
        "#dcae7a",
      ) + S(`M${f(-11 * s)} 0H${f(2 * s)}`, "#f1d3a4", 1.2 * s),
      `translate(${f(x1)} ${f(y1)}) rotate(${f(a)})`,
    )
  );
};
/** 小船，侧着看，船头朝右。side 船舷多高，bow 船头翘多高 */
export const boat = (o: { side?: number; bow?: number; planks?: number; stripe?: number } = {}): Parts => {
  const { side = 21, bow = 5, planks = 3, stripe = 1 } = o,
    y = 56 - side,
    e = y - 2 - bow,
    rim = (d: number, k = 0) =>
      `M${f(5 + k * 5)} ${f(y + d)}Q30 ${f(y + 6 + d - k)} ${f(61 - k * 9)} ${f(e + d + k * bow * 0.6)}`,
    hull = `${rim(0)}Q59 ${f(L(e, 56, 0.72))} 48 56H15Q8 ${f(L(y, 56, 0.6))} 5 ${f(y)}Z`;
  return [
    [
      "in",
      P(`M5 ${f(y)}Q32 ${f(y - 7)} 61 ${f(e)}Q30 ${f(y + 6)} 5 ${f(y)}Z`, "#7d5238") +
        P(`M17 ${f(y - 1.6)}h7l2 4.400h-7ZM36 ${f(y - 2.6)}h7l1 5h-7Z`, K.woodL),
    ],
    ["hull", P(hull, K.wood) + clip(hull, B(0, 50, 64, 8, 0, K.woodD, 0.4))],
    [
      "stripe",
      stripe > 0.01
        ? clip(
            hull,
            S(rim(side * 0.2), H.teal, side * 0.3, stripe) + S(rim(side * 0.1), H.tealL, 1.2, stripe),
          )
        : "",
    ],
    [
      "plank",
      clip(
        hull,
        many(planks - 1, (i, _, g) => S(rim(((i + 1) * side) / Math.ceil(planks)), K.woodD, 1.7, g)),
      ),
    ],
    ["rim", S(rim(0), K.woodL, 3.4) + S(`M5 ${f(y)}V${f(y + 4)}`, K.woodL, 3.2)],
  ];
};
/** 小船，俯看，船头朝上。wide 半宽，seats 几块坐板 */
const boatTop = (wide: number, long: number, seats: number) => {
  const d = (w: number, l: number) =>
    `M32 ${f(32 - l)}C${f(32 + w * 0.9)} ${f(32 - l * 0.5)} ${f(32 + w)} ${f(32 - l * 0.1)} ${f(32 + w)} ${f(32 + l * 0.2)}Q${f(32 + w)} ${f(32 + l * 0.7)} ${f(32 + w * 0.72)} ${f(32 + l)}H${f(32 - w * 0.72)}Q${f(32 - w)} ${f(32 + l * 0.7)} ${f(32 - w)} ${f(32 + l * 0.2)}C${f(32 - w)} ${f(32 - l * 0.1)} ${f(32 - w * 0.9)} ${f(32 - l * 0.5)} 32 ${f(32 - l)}Z`;
  return (
    P(d(wide + 2.4, long + 2.6), C.shade, 0.3) +
    P(d(wide, long), K.woodL) +
    P(d(wide - 2.8, long - 4), K.woodD) +
    clip(
      d(wide - 2.8, long - 4),
      many(4, (_, k) => S(`M${f(32 + (k - 0.5) * wide * 1.3)} 0V64`, "#7a5037", 1.4)) +
        many(seats, (i, _, g) => {
          const y = [31, 43, 19, 54][i % 4];
          return (
            B(32 - wide * g, y - 3.4, wide * 2 * g, 7, 1, K.woodL) +
            B(32 - wide * g, y + 1.6, wide * 2 * g, 2, 0.8, K.wood)
          );
        }),
    )
  );
};
/** 木筏，俯看：一根根圆木并排 */
const raftTop = (
  o: { n?: number; len?: number; r?: number; uneven?: number; ropes?: number } = {},
): Parts => {
  const { n = 5, len = 48, r = 4.8, uneven = 0.3, ropes = 2 } = o,
    m = Math.ceil(n);
  return [
    ["wave", B(32 - len / 2 - 3, 32 - m * r - 1.4, len + 6, m * r * 2 + 6, 5, K.waterD, 0.6)],
    [
      "log",
      many(n, (i, _, g) => {
        const y = 32 + (i - (m - 1) / 2) * r * 2,
          a = 32 - len / 2 - (R(i + 3) - 0.5) * uneven * 17,
          b = L(a, 32 + len / 2 + (R(i + 23) - 0.5) * uneven * 17, L(0.4, 1, g));
        return (
          B(a, y - r + 0.4, b - a, r * 2 - 0.8, r * 0.8, i % 2 ? K.wood : "#c08a5c") +
          B(a + 2, y - r * 0.62, b - a - 6, r * 0.5, r * 0.25, K.woodL) +
          B(a + 1, y + r * 0.36, b - a - 2, r * 0.5, r * 0.25, K.woodD, 0.5) +
          O(b - r * 0.5, y, r * 0.42, H.cut, r * 0.74)
        );
      }),
    ],
    [
      "rope",
      many(ropes, (i) => {
        const x =
            Math.ceil(ropes) > 1
              ? L(32 - len * 0.32 + uneven * 5, 32 + len * 0.32 - uneven * 5, i / (Math.ceil(ropes) - 1))
              : 32,
          h = m * r;
        return (
          S(`M${f(x)} ${f(32 - h)}V${f(32 + h)}`, H.ropeD, 4.6) +
          S(`M${f(x - 0.6)} ${f(32 - h)}V${f(32 + h)}`, H.rope, 3.2) +
          many(m - 1, (j) => S(`M${f(x - 2)} ${f(32 - h + (j + 1) * r * 2)}h4`, H.ropeD, 1.3))
        );
      }),
    ],
  ];
};
/** 木筏，侧着看：桅杆、三角帆 */
export const raft = (o: { mast?: number; sail?: number; belly?: number; flag?: number } = {}): Parts => {
  const { mast = 1, sail = 1, belly = 0.5, flag = 1 } = o,
    top = 48 - 42 * mast,
    h = 33 * mast * L(0.5, 1, sail),
    w = 30 * sail,
    b = belly * 11 * sail,
    y0 = 45 - h;
  return [
    ["mast", stick(23, 48, 23, top, 3.8) + coils(23, 42, 4, 2, 2.4)],
    ["flag", flag ? P(`M24 ${f(top)}L35 ${f(top + 3)}L24 ${f(top + 6.5)}Z`, H.red) : ""],
    [
      "sail",
      sail < 0.03
        ? ""
        : P(
            `M26 ${f(y0)}Q${f(26 + w * 0.62 + b)} ${f(L(y0, 43, 0.46) - b * 0.5)} ${f(26 + w)} 43Q${f(26 + w * 0.5)} ${f(43 + b * 0.35)} 26 43Z`,
            C.cream,
          ) +
          P(
            `M26 ${f(y0)}Q${f(26 + w * 0.62 + b)} ${f(L(y0, 43, 0.46) - b * 0.5)} ${f(26 + w)} 43L${f(26 + w - 4.5)} 43Q${f(26 + w * 0.52 + b * 0.8)} ${f(L(y0, 43, 0.52) - b * 0.4)} 26 ${f(y0 + 5)}Z`,
            H.red,
          ) +
          S(
            `M29 ${f(L(y0, 43, 0.62))}Q${f(29 + w * 0.3)} ${f(L(y0, 43, 0.62) + b * 0.4)} ${f(27 + w * 0.56)} ${f(L(y0, 43, 0.62))}`,
            C.creamD,
            1.8,
          ),
    ],
    [
      "log",
      [54, 49].map((y, i) => lying(32 + i, y, 56 - i * 5, 4)).join("") +
        coils(14, 45.5, 3, 1, 3) +
        [14, 49].map((x) => B(x - 1.8, 45, 3.6, 13, 1.6, H.rope)).join(""),
    ],
  ];
};

/* ---------- 秋千、吊床、晾衣绳、灯串 ---------- */
/** 秋千，正面看 */
export const swing = (
  o: { gap?: number; thick?: number; seats?: number; seat?: number; low?: number; frame?: number } = {},
): Parts => {
  const { gap = 44, thick = 1, seats = 1, seat = 1, low = 13, frame = 1 } = o,
    w = 4.6 * thick,
    a = 32 - gap / 2,
    b = 32 + gap / 2,
    m = Math.ceil(seats),
    y = 57 - low;
  return [
    [
      "seat",
      many(seats, (i, _, g) => {
        const x = 32 + (i - (m - 1) / 2) * (gap / (m + 0.35)),
          q = (m > 1 ? 11 / m + 1.4 : 9.5) * seat;
        return G(
          S(`M${f(x - q * 0.76)} 11V${f(y)}M${f(x + q * 0.76)} 11V${f(y)}`, H.ropeD, 1.9) +
            B(x - q, y - 1, q * 2, 4.6, 1.6, K.wood) +
            B(x - q, y - 1, q * 2, 2, 1, K.woodL),
          "",
          g,
        );
      }),
    ],
    [
      "frame",
      G(
        stick(a + 1, 11, a - 4, 58, w, K.woodD, K.wood) +
          stick(b - 1, 11, b + 4, 58, w, K.woodD, K.wood) +
          stick(a - 1, 11, a + 3, 58, w) +
          stick(b + 1, 11, b - 3, 58, w) +
          stick(a - 5, 10, b + 5, 10, w * 1.12) +
          coils(a, 7, w, 1, w * 1.1) +
          coils(b, 7, w, 1, w * 1.1),
        "",
        frame,
      ),
    ],
  ];
};
/** 秋千，侧面看：两条腿张开成人字，座板前后荡 */
const swingSide = (spread: number, deg: number): Parts => {
  const a = (deg * Math.PI) / 180,
    x = 32 + Math.sin(a) * 33,
    y = 10 + Math.cos(a) * 33;
  return [
    [
      "leg",
      stick(32, 9, 32 - spread, 58, 5) +
        stick(32, 9, 32 + spread, 58, 5, K.woodD, K.wood) +
        O(32, 10, 4.4, K.woodD) +
        O(31.6, 9.6, 3.2, H.cut),
    ],
    [
      "path",
      Math.abs(deg) > 2
        ? `<path d="M${f(32 - Math.sin(a) * 33)} ${f(y + 3)}A33 33 0 0 ${a > 0 ? 0 : 1} ${f(x)} ${f(y + 3)}" fill="none" stroke="${C.cream}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0.1 5"/>`
        : "",
    ],
    [
      "seat",
      S(`M32 10L${f(x)} ${f(y)}`, H.ropeD, 2.4) +
        G(
          B(-7, -1.4, 14, 4.8, 1.8, K.wood) + B(-7, -1.4, 14, 2, 1, K.woodL),
          `translate(${f(x)} ${f(y)}) rotate(${f(-deg)})`,
        ),
    ],
  ];
};
/** 吊床。wide 布多宽，sag 垂多少，cup 两边兜起来多少 */
export const hammock = (
  o: {
    gap?: number;
    h?: number;
    post?: number;
    wide?: number;
    sag?: number;
    cup?: number;
    bars?: number;
    pillow?: number;
  } = {},
): Parts => {
  const { gap = 50, h = 40, post = 6, wide = 14, sag = 17, cup = 0, bars = 5, pillow = -1 } = o,
    a = 32 - gap / 2,
    b = 32 + gap / 2,
    y = 60 - h,
    u = a + post / 2 + 5.5,
    v = b - post / 2 - 5.5,
    e = 2.5 + wide * 0.36,
    q = (x0: number, x1: number, yy: number, d: number) =>
      `${f(L(x0, x1, 0.2))} ${f(yy + d)} ${f(L(x0, x1, 0.8))} ${f(yy + d)} ${f(x1)} ${f(yy)}`,
    top = y + 1,
    back = sag * 1.33 - wide * 0.72,
    lip = L(sag * 1.33, back - e + 3, cup * 0.9),
    out = `M${f(u)} ${f(top)}C${q(u, v, top, back)}L${f(v)} ${f(top + e)}C${q(v, u, top + e, sag * 1.33)}Z`,
    front = `M${f(u)} ${f(top + e)}C${q(u, v, top + e, lip)}C${q(v, u, top + e, sag * 1.33)}Z`,
    bands = (c1: string, c2: string) =>
      many(bars, (i) => B(L(u, v, i / bars), 0, (v - u) / bars + 0.3, 70, 0, i % 2 ? c2 : c1));
  return [
    ["post", stake(a, y - 7, 58, post) + stake(b, y - 7, 58, post)],
    [
      "rope",
      [0, 0.5, 1]
        .map((k) =>
          S(
            `M${f(a)} ${f(y - 1)}L${f(u)} ${f(top + e * k)}M${f(b)} ${f(y - 1)}L${f(v)} ${f(top + e * k)}`,
            H.ropeD,
            1.6,
          ),
        )
        .join("") +
        coils(a, y - 3.4, post, 2, 2.4) +
        coils(b, y - 3.4, post, 2, 2.4),
    ],
    ["cloth", clip(out, bands("#e2705c", "#fff0cf"))],
    [
      "pillow",
      on(
        pillow,
        G(
          B(-7.5, -5, 15, 10, 4.4, "#e0a93f") +
            B(-7.5, -5, 14, 8.4, 4, "#f8d57e") +
            S("M-4-2.500Q0-4 4-2.500", "#fff0bd", 1.6),
          `translate(${f(L(u, v, 0.2))} ${f(top + sag * 0.42 + e * 0.2)}) rotate(34)`,
        ),
      ),
    ],
    [
      "front",
      cup > 0.02
        ? clip(front, bands("#c4553f", "#e8d2a4")) +
          S(`M${f(u)} ${f(top + e)}C${q(u, v, top + e, lip)}`, "#fff8e6", 1.8)
        : "",
    ],
  ];
};
/** 两根桩中间一根绳。sag 垂多少 */
const lineOf = (gap: number, y: number, sag: number, post: number, w = 2): Parts => {
  const a = 32 - gap / 2,
    b = 32 + gap / 2;
  return [
    ["post", stake(a, y - 4, 58, post) + stake(b, y - 4, 58, post)],
    [
      "rope",
      S(`M${f(a)} ${f(y)}Q32 ${f(y + sag * 2)} ${f(b)} ${f(y)}`, H.ropeD, w) +
        coils(a, y - 1.6, post, 1.6, 2.2) +
        coils(b, y - 1.6, post, 1.6, 2.2),
    ],
  ];
};
const sagAt = (x: number, gap: number, y: number, sag: number) => {
  const k = (x - 32 + gap / 2) / gap;
  return y + sag * 4 * k * (1 - k);
};
const CLOTH = [H.red, H.blue, "#fbf3dc", H.gold, "#a9cf76", "#d6a0c4"];
const towels = (gap: number, y: number, sag: number, n: number, s = 1) =>
  many(n, (i, k) => {
    const x = 32 + (k - 0.5) * (gap - 18),
      w = Math.min(10, (gap - 12) / n - 1.6) * s,
      t = sagAt(x, gap, y, sag);
    return (
      P(
        `M${f(x - w / 2)} ${f(t)}H${f(x + w / 2)}V${f(t + 17 * s)}q${f(-w / 4)} 2.400 ${f(-w / 2)} 0t${f(-w / 2)} 0Z`,
        CLOTH[i % 6],
      ) + B(x - 0.8, t - 2, 1.6, 4, 0.7, K.woodL)
    );
  });
/** 晾着的小衣服 */
const shirt = (x: number, y: number, s: number, c: string, d: string) =>
  G(
    P("M-6 0Q0 4 6 0L15 5L11 13L7.500 11V25H-7.500V11L-11 13L-15 5Z", c) +
      P("M3 2.200Q5 1.300 6 0L15 5L11 13L7.500 11V25H2Z", d, 0.5) +
      S("M-7 18H7", "#fff8e8", 2.4),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const trousers = (x: number, y: number, s: number) =>
  G(
    P("M-7 0H7L9 22H2L0 9L-2 22H-9Z", H.blue) +
      P("M1 0H7L9 22H2L0 9Z", H.blueD, 0.5) +
      S("M-6 2.500H6", H.blueL, 2),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 小灯泡 */
export const bulb = (x: number, y: number, s: number, glow = 0.35) =>
  O(x, y + 4 * s, 6.6 * s, K.glow, 6.6 * s, glow) +
  B(x - 1.3 * s, y - 1 * s, 2.6 * s, 3 * s, 0.8, "#6d5a48") +
  O(x, y + 4 * s, 3 * s, "#ffc94f", 3.6 * s) +
  O(x - 0.8 * s, y + 3 * s, 1.1 * s, "#fff6d4");
export const lights = (poles: Pt[], sag: number, n = 5): Parts => [
  [
    "wire",
    many(poles.length - 1, (i) => {
      const [a, b] = [poles[i], poles[i + 1]],
        at = (k: number): Pt => [L(a[0], b[0], k), L(a[1], b[1], k) + sag * 4 * k * (1 - k)];
      return (
        S(
          `M${f(a[0])} ${f(a[1])}Q${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2 + sag * 2)} ${f(b[0])} ${f(b[1])}`,
          "#6d5a48",
          1.7,
        ) + many(n, (j) => bulb(...at((j + 0.5) / n), 0.92))
      );
    }),
  ],
];

/* ---------- 天上的 ---------- */
/** 热气球的气囊：底口在 (x, y)，gores 是正面看得见几道条纹 */
const envelope = (x: number, y: number, r: number, tall = 1, gores = 5) => {
  const h = r * 2.35 * tall,
    d = (k: number) => {
      const w = r * k,
        n = r * 0.26 * k;
      return `M${f(x - n)} ${f(y)}C${f(x - w * 0.6)} ${f(y - h * 0.22)} ${f(x - w)} ${f(y - h * 0.38)} ${f(x - w)} ${f(y - h * 0.58)}C${f(x - w)} ${f(y - h * 0.84)} ${f(x - w * 0.55)} ${f(y - h)} ${f(x)} ${f(y - h)}S${f(x + w)} ${f(y - h * 0.84)} ${f(x + w)} ${f(y - h * 0.58)}C${f(x + w)} ${f(y - h * 0.38)} ${f(x + w * 0.6)} ${f(y - h * 0.22)} ${f(x + n)} ${f(y)}Z`;
    },
    m = Math.max(1, gores);
  return (
    many(Math.ceil(m), (i) => P(d(Math.cos((Math.min(1, i / m) * Math.PI) / 2)), i % 2 ? "#fff3da" : H.red)) +
    clip(
      d(1),
      P(
        `M${f(x + r * 0.3)} ${f(y)}Q${f(x + r * 0.9)} ${f(y - h * 0.5)} ${f(x + r * 0.2)} ${f(y - h)}H${f(x + r * 1.2)}V${f(y)}Z`,
        "#8c3f45",
        0.16,
      ) + O(x - r * 0.45, y - h * 0.74, r * 0.16, "#fffaf0", r * 0.34, 0.5, 24),
    ) +
    P(
      `M${f(x - r * 0.97)} ${f(y - h * 0.48)}Q${f(x)} ${f(y - h * 0.36)} ${f(x + r * 0.97)} ${f(y - h * 0.48)}L${f(x + r * 0.92)} ${f(y - h * 0.42)}Q${f(x)} ${f(y - h * 0.29)} ${f(x - r * 0.92)} ${f(y - h * 0.42)}Z`,
      H.gold,
    )
  );
};
/** 藤篮，上沿中点在 (x, y) */
const basket = (x: number, y: number, w: number, h: number) =>
  P(
    `M${f(x - w / 2)} ${f(y)}H${f(x + w / 2)}L${f(x + w * 0.42)} ${f(y + h - 1)}Q${f(x + w * 0.41)} ${f(y + h)} ${f(x + w * 0.36)} ${f(y + h)}H${f(x - w * 0.36)}Q${f(x - w * 0.41)} ${f(y + h)} ${f(x - w * 0.42)} ${f(y + h - 1)}Z`,
    "#cf9a5e",
  ) +
  many(3, (i) =>
    S(
      `M${f(x - w * (0.46 - i * 0.015))} ${f(y + h * (0.32 + i * 0.22))}h${f(w * (0.92 - i * 0.03))}`,
      "#a87443",
      Math.max(1, h * 0.07),
    ),
  ) +
  many(4, (i) =>
    S(`M${f(x - w * 0.3 + i * w * 0.2)} ${f(y + 2)}V${f(y + h - 1.4)}`, "#b98450", Math.max(0.9, h * 0.06)),
  ) +
  B(x - w * 0.54, y - h * 0.1, w * 1.08, h * 0.24, h * 0.12, "#e6bb7f");
const bag = (x: number, y: number, s: number) =>
  G(
    S("M0-3V1", H.ropeD, 1.6) +
      P("M-3 0.500C-6 4-6 12-3.500 13H3.500C6 12 6 4 3 0.500Z", "#e9d3a3") +
      P("M1 0.500H3C6 4 6 12 3.500 13H1Q3 6 1 0.500Z", "#c7a671", 0.7) +
      B(-3.4, 0, 6.8, 2.2, 1, H.red),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const balloon = (
  o: { r?: number; tall?: number; gores?: number; y?: number; basket?: number } = {},
): Parts => {
  const { r = 17, tall = 1, gores = 5, y = 44, basket: q = 1 } = o,
    w = 12 * q,
    top = y - 7;
  return [
    [
      "rope",
      S(
        `M${f(32 - r * 0.24)} ${f(top)}L${f(32 - w * 0.42)} ${f(y + 1)}M${f(32 + r * 0.24)} ${f(top)}L${f(32 + w * 0.42)} ${f(y + 1)}`,
        H.ropeD,
        1.6,
      ),
    ],
    ["bag", envelope(32, top, r, tall, gores)],
    ["basket", basket(32, y, w, 9.6 * q)],
  ];
};
/** 风筝，中心在 (x, y) */
const diamond = (x: number, y: number, s: number, lanky = 1, deg = 0) => {
  const w = 12 / Math.sqrt(lanky),
    a = 12 * Math.sqrt(lanky),
    b = 18 * Math.sqrt(lanky);
  return G(
    pg(
      [
        [0, -a],
        [-w, 0],
        [0, 0],
      ],
      H.red,
      1.2,
    ) +
      pg(
        [
          [0, -a],
          [w, 0],
          [0, 0],
        ],
        "#fff1d6",
        1.2,
      ) +
      pg(
        [
          [-w, 0],
          [0, b],
          [0, 0],
        ],
        "#fbe3bd",
        1.2,
      ) +
      pg(
        [
          [w, 0],
          [0, b],
          [0, 0],
        ],
        H.redD,
        1.2,
      ) +
      S(`M0 ${f(-a)}V${f(b)}M${f(-w)} 0H${f(w)}`, K.wood, 1.5),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
};
const bowTie = (x: number, y: number, s: number, deg: number, c: string) =>
  G(
    P("M0 0L-6-4.500Q-7 0-6 4.500ZM0 0L6-4.500Q7 0 6 4.500Z", c) + O(0, 0, 1.6, mix(c, "#7a3b32", 0.3)),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(s)})`,
  );
/** 风筝尾巴：从 (x, y) 往左下飘，bows 几只蝴蝶结 */
const tail = (x: number, y: number, len: number, bows: number, s = 1, big = 0.86) => {
  const at = (k: number): Pt => [x - len * 0.62 * k, y + len * 0.72 * k + Math.sin(k * 6.6) * 3.4 * s];
  return (
    S(line(Array.from({ length: 17 }, (_, i) => at(i / 16))), H.ropeD, 1.6 * s) +
    many(bows, (i, _, g) => {
      const k = (i + 0.8) / (Math.ceil(bows) + 0.2),
        [u, v] = at(k);
      return bowTie(u, v, big * s * g, 40 + Math.cos(k * 6.6) * 26, [H.red, H.gold, "#fff1d6"][i % 3]);
    })
  );
};
const meadow = () => P("M-2 58Q32 52 66 58V68H-2Z", C.grass) + P("M-2 62Q32 57 66 62V68H-2Z", C.grassD, 0.5);
const flying = (x: number, y: number, s = 0.78, len = 17): Parts => [
  ["line", S(`M12 56Q${f(L(12, x, 0.3))} ${f(L(56, y, 0.9))} ${f(x)} ${f(y + 2)}`, "#b99a68", 1.5)],
  ["stake", stake(12, 50, 60, 4.4) + coils(12, 52.6, 4.4, 1.4, 2)],
  ["tail", tail(x + 1, y + 13 * s, len, 3, 0.8)],
  ["kite", diamond(x, y, s, 1.05, 12)],
];

/* ---------- 自行车 ---------- */
export const bike = (
  o: {
    tire?: number;
    len?: number;
    seat?: number;
    tube?: number;
    r?: number;
    spokes?: number;
    basket?: number;
    posy?: number;
  } = {},
): Parts => {
  const { tire = 3.4, len = 34, seat = 0, tube = 1, r = 12, spokes = 7, basket: q = 0, posy: fl = 0 } = o,
    a = 32 - len / 2,
    b = 32 + len / 2,
    y = 57 - r,
    m: Pt = [L(a, b, 0.42), y + 1],
    top: Pt = [L(a, b, 0.32), y - 17],
    head: Pt = [L(a, b, 0.84), y - 19],
    w = 3 * tube,
    wheel = (x: number) =>
      many(Math.round(spokes), (i) => {
        const t = (i / Math.round(spokes)) * Math.PI * 2 + 0.3;
        return S(
          `M${f(x)} ${f(y)}L${f(x + Math.cos(t) * (r - 2))} ${f(y + Math.sin(t) * (r - 2))}`,
          "#8d95a1",
          1.1,
        );
      });
  return [
    ["spoke", wheel(a) + wheel(b)],
    [
      "tire",
      [a, b]
        .map(
          (x) => loop(x, y, r - tire / 2, "#6d727c", tire + 1.4) + loop(x, y, r - tire / 2, "#f6ecd4", tire),
        )
        .join(""),
    ],
    ["hub", O(a, y, 2.2, K.iron) + O(b, y, 2.2, K.iron)],
    [
      "tube",
      S(`M${f(a)} ${y}L${f(top[0])} ${f(top[1] + 3)}M${f(a)} ${y}L${f(m[0])} ${f(m[1])}`, H.redD, w * 0.86) +
        S(`M${f(b)} ${y}Q${f(b - 1)} ${f(L(y, head[1], 0.5))} ${f(head[0])} ${f(head[1])}`, H.redD, w) +
        S(
          `M${f(m[0])} ${f(m[1])}L${f(top[0])} ${f(top[1])}M${f(m[0])} ${f(m[1])}L${f(head[0] + 0.6)} ${f(head[1] + 5)}M${f(top[0] + 1)} ${f(top[1] + 5)}Q${f(L(top[0], head[0], 0.5))} ${f(top[1] + 9)} ${f(head[0])} ${f(head[1] + 1)}`,
          H.red,
          w,
        ),
    ],
    ["crank", loop(m[0], m[1], 3.4, K.iron, 1.8) + S(`M${f(m[0])} ${f(m[1])}l4 4.500h3`, K.iron, 1.8)],
    [
      "bar",
      S(`M${f(head[0])} ${f(head[1])}l-1.200-5q-4-2-7 1.500`, K.iron, 2.2) +
        S(`M${f(head[0] - 8.2)} ${f(head[1] - 3.5)}l-2.400 2`, K.woodD, 3.4),
    ],
    [
      "post",
      S(
        `M${f(top[0] + 0.4)} ${f(top[1] + 3)}L${f(top[0] - 0.8 - seat * 0.1)} ${f(top[1] - 2 - seat)}`,
        "#8d95a1",
        2.4,
      ),
    ],
    [
      "seat",
      P(
        `M${f(top[0] - 7 - seat * 0.1)} ${f(top[1] - 5.4 - seat)}q4-2 8 0q3 0.600 6 0.400q0.600 2.400-3 2.800q-4 3-9 1.600q-3-1.600-2-4.800Z`,
        "#7a4e35",
      ) + S(`M${f(top[0] - 5 - seat * 0.1)} ${f(top[1] - 4.8 - seat)}q3-1 6 0`, "#b07f57", 1.3),
    ],
    [
      "basket",
      q > 0.03
        ? (fl > 0.01
            ? on(
                fl,
                [-5, 0, 5]
                  .map((u) =>
                    leaf(b + 1 + u * q, head[1] - 4, 9 * q, 3 * q, -90 + u * 7, C.grass, C.grassD, false),
                  )
                  .join("") +
                  flower(b - 3 * q, head[1] - 7.5, 4.4 * q, kinds.pink) +
                  flower(b + 4.5 * q, head[1] - 7, 4.4 * q, kinds.white) +
                  flower(b + 0.6 * q, head[1] - 11 * q, 4.4 * q, kinds.yellow),
              )
            : "") + basket(b + 1, head[1] - 3.4, 13 * q, 9 * q)
        : "",
    ],
  ];
};

/* ---------- 阳伞、躺椅、跷跷板 ---------- */
/** 伞面：伞沿中点在 (x, y)，steep 多陡 */
const canopy = (x: number, y: number, r: number, h: number, gores = 5) => {
  const d = (k: number) =>
      `M${f(x - r * k)} ${f(y)}C${f(x - r * k * 0.86)} ${f(y - h * 0.62)} ${f(x - r * k * 0.36)} ${f(y - h * 0.94)} ${f(x)} ${f(y - h)}C${f(x + r * k * 0.36)} ${f(y - h * 0.94)} ${f(x + r * k * 0.86)} ${f(y - h * 0.62)} ${f(x + r * k)} ${f(y)}Q${f(x)} ${f(y + 2.4)} ${f(x - r * k)} ${f(y)}Z`,
    n = Math.max(3, Math.round(gores) * 2 - 1),
    us = Array.from({ length: n + 1 }, (_, i) => Math.sin(L(-Math.PI / 2, Math.PI / 2, i / n)));
  return (
    many(Math.round(gores), (i) => P(d(Math.abs(us[i])), i % 2 ? "#fff3da" : H.red)) +
    us
      .slice(0, -1)
      .map((u, i) => {
        const a = x + u * r,
          b = x + us[i + 1] * r,
          m = Math.min(i, n - 1 - i);
        return P(
          `M${f(a)} ${f(y - 0.6)}Q${f((a + b) / 2)} ${f(y + 6.4)} ${f(b)} ${f(y - 0.6)}Z`,
          m % 2 ? "#eadcbb" : H.redD,
        );
      })
      .join("") +
    O(x, y - h - 1, 2, K.woodL)
  );
};
export const parasol = (
  o: { y?: number; r?: number; h?: number; tilt?: number; gores?: number } = {},
): Parts => {
  const { y = 26, r = 26, h = 14, tilt = 0, gores = 4 } = o;
  return [
    ["pole", stick(32, 57, 32, y + 4, 3.6) + p.rock(32, 60, 17, 9, false, 0.6, 2)],
    ["top", spin(stick(32, y + 5, 32, y - h + 3, 3.4) + canopy(32, y, r, h, gores), tilt, 32, y + 4)],
  ];
};
/** 躺椅，斜着看：坐板往右，椅背翘起来。len 坐板多长，back 椅背几度，slats 几条木板 */
const lounge = (o: { len?: number; back?: number; slats?: number } = {}): Parts => {
  const { len = 24, back = 42, slats = 8 } = o,
    a = (back * Math.PI) / 180,
    bl = 27,
    w: Pt = [13, -10],
    x0 = 31 - (len + Math.cos(a) * bl + w[0]) / 2,
    y = 47,
    all = len + bl,
    at = (d: number, v = 0): Pt => {
      const [x, z] =
        d < len ? [x0 + d, y] : [x0 + len + Math.cos(a) * (d - len), y - Math.sin(a) * (d - len)];
      return [x + w[0] * v, z + w[1] * v];
    },
    n = Math.max(2, Math.round(slats)),
    leg = (x: number, yy: number, c: string) => B(x - 1.8, yy, 3.6, 58 - yy, 1.3, c),
    up = at(len + bl * 0.55, 1);
  return [
    [
      "leg",
      leg(x0 + w[0] + 2, y + w[1], K.woodD) +
        leg(x0 + len + w[0], y + w[1], K.woodD) +
        stick(up[0], up[1], up[0] + Math.sin(a) * 5 + 3, 55, 3, K.woodD, K.wood) +
        S(line([at(0, 1), at(len, 1), at(all, 1)]), K.woodD, 3),
    ],
    [
      "seat",
      many(n, (i) => {
        /* 一条木板要么在座上要么在背上，不跨过折角 */
        const p0 = (i / n) * all,
          p1 = ((i + 0.68) / n) * all,
          [s, e] = p0 < len && p1 > len ? (len - p0 > p1 - len ? [p0, len] : [len, p1]) : [p0, p1];
        return pg([at(s, -0.04), at(e, -0.04), at(e, 1.04), at(s, 1.04)], i % 2 ? "#dcae7e" : "#ecc79b", 0.4);
      }) + S(line([at(0), at(len), at(all)]), K.wood, 3.8),
    ],
    ["front", leg(x0 + 2, y, K.wood) + leg(x0 + len, y, K.wood)],
  ];
};
/** 跷跷板，侧面看。tip 是 -1–1 */
export const seesaw = (
  o: { len?: number; thick?: number; h?: number; tip?: number; base?: number; grip?: number } = {},
): Parts => {
  const { len = 56, thick = 5, h = 20, tip = 0.6, base = 13, grip = 5.5 } = o,
    y = 57 - h,
    most = (Math.asin(Math.min(0.9, (h - 3) / (len / 2))) * 180) / Math.PI;
  return [
    [
      "board",
      spin(
        B(32 - len / 2, y - thick / 2, len, thick, Math.min(2.4, thick / 2), K.wood) +
          B(32 - len / 2, y - thick / 2, len, thick * 0.4, Math.min(1.6, thick / 5), K.woodL) +
          [-1, 1]
            .map((s) =>
              S(
                `M${f(32 + s * len * 0.36 - 2.6)} ${f(y - thick / 2)}v${f(-grip)}q0-2 2.600-2t2.600 2v${f(grip)}`,
                K.iron,
                grip > 0.05 ? 2 : 0,
              ),
            )
            .join(""),
        -tip * most,
        32,
        y,
      ),
    ],
    [
      "base",
      P(
        `M32 ${f(y - 5)}Q${f(32 + 4.5)} ${f(y - 5)} ${f(32 + 5)} ${f(y)}L${f(32 + base)} 58H${f(32 - base)}L${f(32 - 5)} ${f(y)}Q${f(32 - 4.5)} ${f(y - 5)} 32 ${f(y - 5)}Z`,
        "#a87249",
      ) +
        P(
          `M33 ${f(y - 5)}Q${f(32 + 4.5)} ${f(y - 4)} ${f(32 + 5)} ${f(y)}L${f(32 + base)} 58H36Z`,
          K.woodD,
          0.6,
        ) +
        O(32, y, 2.6, H.cut),
    ],
  ];
};
/** 跷跷板，斜着看：板面有多宽 */
const seesawWide = (w: number): Parts => {
  const d: Pt = [w * 0.42, -w * 0.62],
    a: Pt = [5 - d[0] / 2, 48 - d[1] / 2],
    b: Pt = [57 - d[0] / 2, 31 - d[1] / 2],
    grip = (k: number) => {
      const x = L(a[0], b[0], k) + d[0] * 0.5,
        y = L(a[1], b[1], k) + d[1] * 0.5;
      return S(
        `M${f(x - w * 0.12)} ${f(y + w * 0.18)}v-6q${f(w * 0.12)} -3 ${f(w * 0.24)} ${f(-w * 0.36)}v6`,
        K.iron,
        2.2,
      );
    };
  return [
    ["base", P("M31 34L42 60H22Z", K.woodD) + P("M27 36L36 61H15Z", "#a87249")],
    [
      "board",
      pg([a, b, [b[0] + d[0], b[1] + d[1]], [a[0] + d[0], a[1] + d[1]]], K.woodL, 1.4) +
        pg([a, b, [b[0], b[1] + 4], [a[0], a[1] + 4]], K.wood, 1.4) +
        pg([b, [b[0] + d[0], b[1] + d[1]], [b[0] + d[0], b[1] + d[1] + 4], [b[0], b[1] + 4]], K.woodD, 1.4) +
        S(
          line([
            [L(a[0], b[0], 0.06) + d[0] * 0.5, L(a[1], b[1], 0.06) + d[1] * 0.5],
            [L(a[0], b[0], 0.94) + d[0] * 0.5, L(a[1], b[1], 0.94) + d[1] * 0.5],
          ]),
          K.wood,
          1.2,
          0.7,
        ),
    ],
    ["grip", grip(0.14) + grip(0.86)],
  ];
};

/* ---------- 小舞台 ---------- */
const drape = (s: number, open: number, y0: number, y1: number, half: number) => {
  /* s=-1 左边那块。拉开时在下半截收束起来 */
  const x = (u: number) => 32 + s * u,
    inner = L(half * 0.04, half * 0.66, open),
    pinch = L(inner, half * 0.8, Math.min(1, open * 1.3)),
    ym = L(y0, y1, 0.66),
    d = `M${f(x(half))} ${f(y0)}H${f(x(inner))}Q${f(x(L(inner, pinch, 0.3)))} ${f(L(y0, ym, 0.7))} ${f(x(pinch))} ${f(ym)}Q${f(x(L(inner, pinch, 0.4)))} ${f(L(ym, y1, 0.5))} ${f(x(L(inner, pinch, 0.5)))} ${f(y1)}H${f(x(half))}Z`;
  return (
    P(d, H.red) +
    clip(
      d,
      many(5, (i) =>
        S(
          `M${f(x(L(half, inner, i / 5) - 1))} ${f(y0)}Q${f(x(L(half, pinch, i / 5)))} ${f(ym)} ${f(x(L(half, inner, i / 5.4)))} ${f(y1)}`,
          i % 2 ? H.redL : H.redD,
          1.8,
          0.8,
        ),
      ),
    ) +
    (open > 0.12
      ? S(
          `M${f(x(half))} ${f(ym - 1)}Q${f(x((half + pinch) / 2))} ${f(ym + 2.4)} ${f(x(pinch - 0.4))} ${f(ym)}`,
          H.gold,
          2.4,
          ease(open, 0.12, 0.35),
        )
      : "")
  );
};
export const stage = (
  o: {
    wide?: number;
    deepth?: number;
    high?: number;
    post?: number;
    bow?: number;
    open?: number;
    lamps?: number;
  } = {},
): Parts => {
  const { wide = 1, deepth = 11, high = 7, post = 1, bow = 5, open = 0.7, lamps = 0 } = o,
    w = 27 * wide,
    front = 58 - high,
    y = front - deepth,
    top = y - 31 * post,
    q = w - 3 - deepth * 0.12;
  return [
    [
      "back",
      B(32 - q, top + 2, q * 2, y - top - 1, 1, "#efe3c8") +
        P(`M${f(32 - q)} ${f(top + 3)}Q32 ${f(top - bow * 2 + 3)} ${f(32 + q)} ${f(top + 3)}Z`, "#efe3c8"),
    ],
    [
      "curtain",
      clip(
        `M${f(32 - q)} ${f(top + 3)}Q32 ${f(top - bow * 2 + 3)} ${f(32 + q)} ${f(top + 3)}V${f(y + 0.6)}H${f(32 - q)}Z`,
        drape(-1, open, top - bow, y + 0.5, q) + drape(1, open, top - bow, y + 0.5, q),
      ),
    ],
    [
      "post",
      [-1, 1]
        .map(
          (s) =>
            B(32 + s * q - 2.4, top - 1, 4.8, y - top + 2, 1.4, K.wood) +
            B(32 + s * q + 0.5, top - 1, 1.9, y - top + 2, 0.8, K.woodD, 0.6),
        )
        .join(""),
    ],
    [
      "beam",
      S(
        `M${f(32 - q - 1.4)} ${f(top + 1)}Q32 ${f(top - bow * 2 + 1)} ${f(32 + q + 1.4)} ${f(top + 1)}`,
        K.wood,
        5.6,
      ) +
        S(`M${f(32 - q - 0.6)} ${f(top)}Q32 ${f(top - bow * 2)} ${f(32 + q + 0.6)} ${f(top)}`, K.woodL, 1.8),
    ],
    [
      "floor",
      pg(
        [
          [32 - q, y],
          [32 + q, y],
          [32 + w, front],
          [32 - w, front],
        ],
        "#d6a677",
        1,
      ) +
        many(6, (_, k) =>
          S(
            `M${f(L(32 - q, 32 + q, L(0.12, 0.88, k)))} ${f(y)}L${f(L(32 - w, 32 + w, L(0.12, 0.88, k)))} ${f(front)}`,
            K.wood,
            1.3,
          ),
        ) +
        B(32 - w - 1, front, w * 2 + 2, high, 1.2, K.wood) +
        B(32 - w - 1, front, w * 2 + 2, 2, 1, K.woodL),
    ],
    [
      "lamp",
      many(lamps, (_, k) => {
        const x = 32 + (Math.ceil(lamps) > 1 ? k * 2 - 1 : 0) * (w - 4);
        return (
          O(x, front - 3.4, 6, K.glow, 6, 0.5) +
          P(
            `M${f(x - 2.8)} ${f(front + 0.8)}Q${f(x - 2.8)} ${f(front - 4.8)} ${f(x)} ${f(front - 4.8)}T${f(x + 2.8)} ${f(front + 0.8)}Z`,
            H.goldD,
          ) +
          O(x, front - 3.2, 2, "#fff3c0")
        );
      }),
    ],
  ];
};

/* ---------- 留声机、茶、书 ---------- */
/** 喇叭侧面，细的那头在 (x, y)，朝左，抬 deg 度 */
const horn = (x: number, y: number, s: number, deg: number, flare: number) => {
  const m = L(9.5, 15.5, flare),
    lip = L(0, 4.6, flare);
  return G(
    P(
      `M0-1.800C10-2.600 17-${f(L(6, 3.6, flare))} 23-${f(m * 0.72)}Q${f(26 - lip * 0.2)}-${f(m)} ${f(25 - lip)}-${f(m + lip * 0.7)}Q${f(29)} 0 ${f(25 - lip)} ${f(m + lip * 0.7)}Q${f(26 - lip * 0.2)} ${f(m)} 23 ${f(m * 0.72)}C17 ${f(L(6, 3.6, flare))} 10 2.600 0 1.800Z`,
      H.goldD,
    ) +
      P(
        `M0-1.800C10-2.600 17-${f(L(6, 3.6, flare))} 23-${f(m * 0.72)}Q${f(26 - lip * 0.2)}-${f(m)} ${f(25 - lip)}-${f(m + lip * 0.7)}Q28-${f(m * 0.4)} 27.500 0H0Z`,
        H.gold,
      ) +
      O(25.4 - lip * 0.6, 0, L(4, 6, flare), "#9a6426", m * 0.94 + lip * 0.6) +
      O(26 - lip * 0.6, 0, L(2.8, 4.4, flare), "#7a4a20", m * 0.62) +
      loop(25.2 - lip * 0.6, 0, L(4, 6, flare), H.goldL, 1.9, m + lip * 0.6) +
      S("M3-0.800C12-1.200 16-3 20-6", H.goldL, 1.4),
    `translate(${f(x)} ${f(y)}) scale(-1 1) rotate(${f(-deg)}) scale(${f(s)})`,
  );
};
export const gramophone = (
  o: { horn?: number; lift?: number; flare?: number; box?: number; crate?: number; disc?: number } = {},
): Parts => {
  const { horn: q = 1, lift = 34, flare = 0.5, box = 1, crate = 10, disc = 1 } = o,
    y0 = 58 - crate,
    bw = 27 * box,
    bh = 11 * box,
    x = 38,
    y1 = y0 - bh;
  return [
    [
      "crate",
      crate > 0.6
        ? B(x - 17, y0, 34, crate, 1.6, K.wood) +
          B(x - 17, y0, 34, Math.min(3, crate * 0.4), 1.4, K.woodL) +
          (crate > 7 ? S(`M${x - 14} ${f(y0 + 5)}L${x + 14} ${f(58 - 2)}`, K.woodD, 2.6, 0.7) : "") +
          B(x - 17, y0, 4, crate, 1.3, "#c08a5c") +
          B(x + 13, y0, 4, crate, 1.3, K.woodD)
        : "",
    ],
    [
      "box",
      B(x - bw / 2, y1, bw, bh, 1.8, "#a5633f") +
        B(x - bw / 2 - 1.6, y1 - 1.4, bw + 3.2, 3.4, 1.4, "#c98a5d") +
        B(x - bw / 2 - 1.6, y0 - 2.4, bw + 3.2, 3, 1.3, "#8a4f33") +
        B(x - bw * 0.3, y1 + bh * 0.4, bw * 0.6, bh * 0.28, 1.2, "#c98a5d", 0.8) +
        S(`M${f(x + bw / 2)} ${f(y1 + bh * 0.5)}h4v3.600h2.400`, H.goldD, 2),
    ],
    [
      "disc",
      on(disc, O(x - 2, y1 - 2.4, bw * 0.45, "#3f3a40", 2.8) + O(x - 2, y1 - 2.8, bw * 0.16, H.red, 1.1)),
    ],
    [
      "arm",
      S(
        `M${f(x + bw * 0.36)} ${f(y1 - 1)}V${f(y1 - 8)}Q${f(x + bw * 0.36)} ${f(y1 - 12)} ${f(x + bw * 0.2)} ${f(y1 - 12)}`,
        H.goldD,
        3,
      ),
    ],
    ["horn", horn(x + bw * 0.24, y1 - 12, q, lift, flare)],
  ];
};
/** 喇叭口，正对着看：n 瓣 */
const bloomHorn = (x: number, y: number, r: number, n: number) => {
  const m = Math.round(n),
    a = Math.PI / m,
    ring = (draw: (i: number) => string) =>
      many(m, (i) => G(draw(i), `translate(${x} ${y}) rotate(${f((i * 360) / m)})`)),
    k = 1 / Math.cos(a);
  return (
    ring((i) =>
      P(
        `M0 0L${f(-Math.sin(a) * r * 0.9)} ${f(-Math.cos(a) * r * 0.9)}Q0 ${f(-r * (1.5 - 0.36 * k) * k)} ${f(Math.sin(a) * r * 0.9)} ${f(-Math.cos(a) * r * 0.9)}Z`,
        i % 2 ? H.gold : "#f7cd68",
      ),
    ) +
    ring(() =>
      S(
        `M${f(Math.sin(a) * r * 0.3)} ${f(-Math.cos(a) * r * 0.3)}L${f(Math.sin(a) * r * 0.86)} ${f(-Math.cos(a) * r * 0.86)}`,
        H.goldD,
        2,
      ),
    ) +
    O(x, y, r * 0.5, H.goldD) +
    O(x, y, r * 0.4, "#9a6426") +
    O(x + r * 0.03, y + r * 0.04, r * 0.26, "#6d411d")
  );
};
const teapot = (x: number, y: number, s: number) =>
  G(
    S("M9-9Q19-13 17-4Q15 2 8-1", "#e6d9c4", 3) +
      P("M-9-4Q-15-5-16-13L-20-14.500Q-19-3-9 0.500Z", "#fff6e6") +
      O(0, -4, 11.4, "#e8dac2", 9.6) +
      O(-0.8, -4.8, 10.6, "#fffaf0", 8.8) +
      B(-6, 3.6, 12, 3, 1.4, "#e6d9c4") +
      O(0, -12.4, 6.4, "#f1a5b3", 2) +
      P("M-6-12.500Q-5-17 0-17T6-12.500Q0-10.500-6-12.500Z", "#f7bcc6") +
      O(0, -18, 1.9, "#e58297") +
      flower(-1, -4, 4.6, { c: "#f3a1b1", l: "#fbd0d8" }) +
      leaf(2.4, -2, 6, 1.9, 24, C.grass, C.grassD, false),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const cup = (x: number, y: number, s: number) =>
  G(
    O(0, 1, 7.4, "#e6d9c4", 2.6) +
      O(0, 0.3, 7, "#fffaf0", 2.2) +
      S("M4-5Q8.500-6 7.500-3Q6.500-1 4-1.600", "#efe2cd", 1.7) +
      P("M-5-7H5Q5 0 0 0.400Q-5 0-5-7Z", "#fffaf0") +
      P("M1-7H5Q5 0 0 0.400Q2.400-2 1-7Z", "#e6d9c4", 0.7) +
      O(0, -7, 5, "#fffaf0", 1.7) +
      O(0, -6.9, 3.9, "#c9824a", 1.1),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const cake = (x: number, y: number, s: number) =>
  G(
    O(1, 3, 14, "#e6d9c4", 4) +
      O(1, 2.2, 13.4, "#fffaf0", 3.4) +
      pg(
        [
          [-9, 1],
          [-9, -9],
          [10, -9],
          [10, 1],
        ],
        "#f6d79a",
        1,
      ) +
      B(-9, -5.4, 19, 2.6, 0.6, "#fff6e6") +
      pg(
        [
          [-9, -9],
          [6, -15],
          [10, -9],
        ],
        "#fff6e6",
        1.6,
      ) +
      P("M-9.500-9H10.500V-6Q8-3.500 6-6Q3.500-2.500 1-6Q-2-3-4-6Q-7-3.500-9.500-6.500Z", "#f7bcc6") +
      O(5, -14.5, 3.6, "#e2604e", 3.8) +
      O(4, -15.5, 1, "#ffc9b8") +
      leaf(5, -17.5, 5, 1.7, -30, C.grass, C.grassD, false),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 树桩。r 半宽，h 多高 */
const trunk = (x: number, y: number, r: number, h: number) =>
  P(
    `M${f(x - r * 1.32)} ${f(y)}Q${f(x - r)} ${f(y - 2)} ${f(x - r)} ${f(y - h * 0.5)}V${f(y - h)}H${f(x + r)}V${f(y - h * 0.5)}Q${f(x + r)} ${f(y - 2)} ${f(x + r * 1.32)} ${f(y)}Q${f(x)} ${f(y + r * 0.2)} ${f(x - r * 1.32)} ${f(y)}Z`,
    K.wood,
  ) +
  P(
    `M${f(x + r * 0.24)} ${f(y + r * 0.08)}V${f(y - h)}H${f(x + r)}V${f(y - h * 0.5)}Q${f(x + r)} ${f(y - 2)} ${f(x + r * 1.32)} ${f(y)}Z`,
    K.woodD,
    0.6,
  ) +
  S(`M${f(x - r * 0.5)} ${f(y - h * 0.24)}V${f(y - h * 0.66)}`, K.woodD, Math.max(1, r * 0.08)) +
  O(x, y - h, r, H.cut, r * 0.34) +
  loop(x, y - h, r * 0.64, "#d9b27f", Math.max(0.9, r * 0.06), r * 0.21) +
  loop(x, y - h, r * 0.3, "#d9b27f", Math.max(0.9, r * 0.06), r * 0.1);
const tea = (
  o: { r?: number; h?: number; pot?: number; cups?: number; cake?: number; stools?: number } = {},
): Parts => {
  const { r = 20, h = 22, pot = 1, cups = 1, cake: c = 0, stools = 0 } = o,
    y = 58 - h;
  return [
    [
      "stool",
      many(stools, (i, _, g) =>
        trunk([8, 57, 20, 45, 32][i % 5], [57, 57, 62, 62, 64][i % 5], 6.6 * g, 11 * g),
      ),
    ],
    ["trunk", trunk(32, 57, r, h - 1)],
    [
      "set",
      teapot(32 - (cups || c ? 2 : 0), y - 1, 0.78 * pot) +
        (cups ? cup(32 + r * 0.62, y + 3, 0.62) : "") +
        (c ? cake(20, y + 4, 0.6) : ""),
    ],
  ];
};
const COVERS: [string, string][] = [
  ["#5f8f7d", "#47705f"],
  [H.red, H.redD],
  ["#6d6b88", "#54526c"],
  ["#d9a549", "#b5822f"],
  [H.blue, H.blueD],
  ["#b57a9a", "#925c7c"],
  ["#8aa85c", "#6b8743"],
  ["#c9825a", "#a3623f"],
];
/** 一本书，躺着，书脊朝我们；(x, y) 是底边中点 */
const book = (x: number, y: number, w: number, h: number, i: number) => {
  const [c, d] = COVERS[i % 8];
  return (
    pg(
      [
        [x - w / 2, y - h],
        [x - w / 2 + 6, y - h - 4],
        [x + w / 2 + 5, y - h - 4],
        [x + w / 2, y - h],
      ],
      mix(c, "#fff3da", 0.2),
      1.2,
    ) +
    pg(
      [
        [x + w / 2, y - h + 1],
        [x + w / 2 + 5, y - h - 3],
        [x + w / 2 + 5, y - 5],
        [x + w / 2, y - 1],
      ],
      "#f6ead0",
      1.2,
    ) +
    B(x - w / 2, y - h, w, h, Math.min(3, h * 0.3), c) +
    B(x - w / 2, y - h * 0.4, w, h * 0.4, Math.min(3, h * 0.2), d, 0.7) +
    [-0.32, 0.32].map((u) => B(x + u * w - 1.6, y - h, 3.2, h, 0.4, H.gold)).join("")
  );
};
export const oilLamp = (x: number, y: number, s: number, lit = 1) =>
  G(
    O(0, -20, 15, K.glow, 15, 0.34 * lit) +
      S("M8-4Q16-6 14-1Q12 3 7 0", "#8a5a3c", 2.4) +
      B(-9, -1.5, 18, 3.5, 1.7, "#7a4e35") +
      P("M-8-1.500Q-9-8-4-9.500H4Q9-8 8-1.500Z", "#a56d43") +
      P("M1-9.500H4Q9-8 8-1.500H2Z", "#7a4e35", 0.6) +
      B(-4.5, -12, 9, 3, 1.2, H.goldD) +
      P("M-4.500-12C-9-19-7-24-3.500-27V-33H3.500V-27C7-24 9-19 4.500-12Z", "#fdf0cd", 0.94) +
      P("M0-14C-4-17-2.500-20 0-25C2.500-20 4-17 0-14Z", "#ffb84a") +
      P("M0-14C-2-16-1.200-18 0-21C1.200-18 2-16 0-14Z", "#fff3c4") +
      B(-4, -34.5, 8, 2.5, 1.2, H.goldD),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const books = (
  o: { n?: number; w?: number; h?: number; loose?: number; lamp?: number; lit?: number } = {},
): Parts => {
  const { n = 3, w = 36, h = 8, loose = 0.5, lamp = 0.86, lit = 1 } = o,
    slip = (i: number) => (R(i + 4) - 0.5) * loose * 15;
  return [
    [
      "book",
      many(n, (i, _, g) =>
        book(30 + slip(i), 58 - i * h, w * (1 - (i % 3) * 0.05) * L(0.5, 1, g), h - 0.5, i),
      ),
    ],
    ["lamp", lamp > 0.03 ? on(lit, oilLamp(32 + slip(Math.ceil(n) - 1) * 0.6, 56 - n * h, lamp)) : ""],
  ];
};

/* ---------- 石头的 ---------- */
export const shrine = (o: { roof?: number; wide?: number; food?: number; steps?: number } = {}): Parts => {
  const { roof = 14, wide = 1, food = -1, steps = 2 } = o,
    y = 28;
  return [
    [
      "step",
      many(steps, (i, _, g) => {
        const m = Math.ceil(steps),
          h = 11 / Math.max(1, m),
          w = 9 + (m - i) * 3;
        return G(
          B(32 - w, 58 - (i + 1) * h, w * 2, h, 1, K.stone) +
            B(32 - w, 58 - (i + 1) * h, w * 2, h * 0.42, 1, K.stoneL),
          "",
          g,
        );
      }),
    ],
    [
      "room",
      B(14, 47, 36, 11, 1.6, K.stoneD) +
        B(12, 45, 40, 4.4, 1.6, K.stoneL) +
        B(16, y - 1, 32, 18, 1.4, K.stone) +
        B(41, y - 1, 7, 18, 1.4, K.stoneD, 0.7) +
        B(20.5, y + 2.6, 23, 13.4, 1.6, K.woodD) +
        B(22, y + 4, 20, 11, 1, K.glow) +
        B(22, y + 4, 20, 4, 1, K.glowL) +
        S(`M32 ${y + 4}V${y + 15}`, K.woodD, 1.8),
    ],
    [
      "food",
      on(
        food,
        O(24.5, 44.5, 9, "#8a5a3c", 1.8) +
          O(21, 41.5, 3.6, "#ee7f3f") +
          O(27.6, 41.5, 3.6, "#f39a4c") +
          O(24.3, 36.4, 3.6, "#f39a4c") +
          O(23.2, 35.2, 1.1, "#ffd9ad") +
          G(p.potOf(0.62, 1, 1, 5, 1), "translate(33.500 28.500) scale(.36)") +
          O(44, 39, 3, C.pink) +
          O(48, 38, 2.8, C.white),
      ),
    ],
    [
      "roof",
      P(
        `M${f(32 - 24 * wide)} ${y + 1}Q${f(32 - 10 * wide)} ${f(y - roof * 0.3)} 27 ${f(y - roof)}H37Q${f(32 + 10 * wide)} ${f(y - roof * 0.3)} ${f(32 + 24 * wide)} ${y + 1}Q32 ${y - 2} ${f(32 - 24 * wide)} ${y + 1}Z`,
        K.stoneL,
      ) +
        P(
          `M34 ${f(y - roof)}H37Q${f(32 + 10 * wide)} ${f(y - roof * 0.3)} ${f(32 + 24 * wide)} ${y + 1}Q46 ${y - 0.6} 37 ${y - 0.8}Z`,
          K.stoneD,
          0.85,
        ) +
        S(
          `M27 ${f(y - roof)}Q${f(32 - 10 * wide)} ${f(y - roof * 0.3)} ${f(32 - 24 * wide)} ${y + 1}`,
          K.rim,
          1.4,
        ) +
        O(32, y - roof - 3, 4.4, K.stone, 4) +
        O(31, y - roof - 4, 2.6, K.stoneL, 2.2),
    ],
  ];
};
/** 石碑的外形：round 顶上多圆 */
export const slabShape = (round: number, w = 21, top = 6) => {
  const r = L(2, w, round);
  return `M${f(32 - w * 1.05)} 58L${f(32 - w)} ${f(top + r)}A${f(r)} ${f(r)} 0 0 1 ${f(32 - w + r)} ${top}H${f(32 + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(32 + w)} ${f(top + r)}L${f(32 + w * 1.05)} 58Z`;
};
export const stone = (round: number) => {
  const d = slabShape(round);
  return (
    P(d, K.stone) +
    clip(d, P("M46 0H60V60H48Z", K.stoneD, 0.8) + P("M8 0H60V10L46 13H14Z", K.stoneL, 0.75)) +
    S("M14.500 20V44", K.rim, 1.6, 0.7)
  );
};
const MARK = "#4f9f97";
export const marks: Record<string, (c?: string, w?: number) => string> = {
  rings: (c = MARK, w = 2.8) =>
    loop(31, 25, 10.4, c, w) +
    loop(31, 25, 5, c, w) +
    loop(31, 41, 3, c, w * 0.9) +
    loop(31, 50, 2.3, c, w * 0.8),
  spiral: (c = MARK, w = 3) =>
    S(
      line(
        Array.from({ length: 44 }, (_, i): Pt => {
          const a = i * 0.36,
            r = 1 + i * 0.3;
          return [31 + Math.cos(a) * r, 31 + Math.sin(a) * r];
        }),
      ),
      c,
      w,
    ),
  sun: (c = MARK, w = 3) =>
    loop(31, 31, 6, c, w) +
    many(8, (i) => {
      const a = (i * Math.PI) / 4;
      return S(
        `M${f(31 + Math.cos(a) * 10)} ${f(31 + Math.sin(a) * 10)}L${f(31 + Math.cos(a) * 14.5)} ${f(31 + Math.sin(a) * 14.5)}`,
        c,
        w,
      );
    }),
  none: () => "",
};
/** 石头柱子撑着的一只浅盆或圆盘 */
const pedestal = (y: number, w = 7) =>
  P(
    `M${f(32 - w * 0.8)} ${f(y)}Q${f(32 - w * 0.7)} ${f(L(y, 52, 0.6))} ${f(32 - w * 1.24)} 52H${f(32 + w * 1.24)}Q${f(32 + w * 0.7)} ${f(L(y, 52, 0.6))} ${f(32 + w * 0.8)} ${f(y)}Z`,
    K.stone,
  ) +
  P(
    `M34 ${f(y)}H${f(32 + w * 0.8)}Q${f(32 + w * 0.7)} ${f(L(y, 52, 0.6))} ${f(32 + w * 1.24)} 52H34.500Z`,
    K.stoneD,
    0.8,
  ) +
  B(32 - w * 1.6, 51, w * 3.2, 7, 1.8, K.stoneD) +
  B(32 - w * 1.6, 51, w * 3.2, 2.8, 1.4, K.stoneL);
export const bath = (o: { w?: number; d?: number; post?: number; blooms?: number } = {}): Parts => {
  const { w = 25, d = 13, post = 7, blooms = 0 } = o,
    y = 24;
  return [
    ["post", pedestal(y + d - 3, post)],
    [
      "bowl",
      P(
        `M${f(32 - w)} ${y}Q${f(32 - w * 0.86)} ${f(y + d * 0.9)} ${f(32 - w * 0.34)} ${f(y + d + 1)}H${f(32 + w * 0.34)}Q${f(32 + w * 0.86)} ${f(y + d * 0.9)} ${f(32 + w)} ${y}Z`,
        K.stone,
      ) +
        P(
          `M38 ${y}Q38 ${f(y + d * 0.8)} 35 ${f(y + d + 1)}H${f(32 + w * 0.34)}Q${f(32 + w * 0.86)} ${f(y + d * 0.9)} ${f(32 + w)} ${y}Z`,
          K.stoneD,
          0.8,
        ) +
        O(32, y, w, K.stoneL, w * 0.3),
    ],
    [
      "water",
      O(32, y + 0.6, w * 0.84, K.waterD, w * 0.22) +
        O(32, y + 1.2, w * 0.8, K.water, w * 0.19) +
        S(`M${f(32 - w * 0.4)} ${y + 0.6}q3-1.600 6 0t6 0`, K.waterL, 1.6),
    ],
    [
      "bloom",
      many(blooms, (i, _, g) =>
        flower([25, 41, 33, 18, 47, 30, 38][i % 7], [23, 25, 28, 26, 22, 20, 21][i % 7], 5 * g, {
          ...(i % 2 ? kinds.white : kinds.pink),
          elev: 45,
        }),
      ),
    ],
  ];
};
/** 喷泉。tiers 几层，pool 池子半宽，wall 池壁多高，jet 水多粗 */
export const fountain = (
  o: { tiers?: number; pool?: number; wall?: number; jet?: number; n?: number } = {},
): Parts => {
  const { tiers = 2, pool: w = 27, wall = 11, jet = 1, n = 3 } = o,
    y = 58 - wall,
    dish = (yy: number, q: number) =>
      P(
        `M${f(32 - q)} ${f(yy)}Q${f(32 - q * 0.7)} ${f(yy + 5)} 32 ${f(yy + 5.4)}T${f(32 + q)} ${f(yy)}Z`,
        K.stoneD,
      ) +
      O(32, yy, q, K.stoneL, q * 0.24) +
      O(32, yy + 0.4, q * 0.82, K.water, q * 0.17),
    lv = [y - 12, y - 25, y - 36].slice(0, Math.ceil(tiers)),
    qs = [15, 9.5, 6];
  return [
    [
      "wall",
      B(32 - w, y, w * 2, wall, 3, K.stone) +
        B(32 + w * 0.34, y, w * 0.66, wall, 3, K.stoneD, 0.7) +
        O(32, y, w, K.stoneL, w * 0.17),
    ],
    ["water", O(32, y + 0.6, w * 0.88, K.water, w * 0.125)],
    [
      "tower",
      B(29, (lv.at(-1) ?? y) + 2, 6, y - (lv.at(-1) ?? y), 1, K.stone) +
        B(32.5, (lv.at(-1) ?? y) + 2, 2.5, y - (lv.at(-1) ?? y), 1, K.stoneD) +
        many(tiers, (i, _, g) => G(dish(lv[i], qs[i] * L(0.4, 1, g)), "", g)) +
        O(32, (lv.at(-1) ?? y) - 2.6, 3, K.stoneL, 3),
    ],
    [
      "jet",
      many(tiers, (i, _, g) =>
        many(n, (j) => {
          const s = j - (n - 1) / 2;
          if (!s) return "";
          const x = 32 + Math.sign(s) * qs[i] * (0.92 - (Math.abs(s) > 1.2 ? 0.4 : 0)),
            x2 = x + Math.sign(s) * 4,
            y2 = i ? lv[i - 1] + 1 : y + 1;
          return (
            S(
              `M${f(x)} ${f(lv[i] + 0.6)}Q${f(x2)} ${f(lv[i] + 1)} ${f(x2)} ${f(y2)}`,
              j % 2 ? K.foam : K.waterL,
              2.4 * jet * g,
            ) + O(x2, y2, 2.2 * jet * g, K.foam, 1 * jet * g)
          );
        }),
      ),
    ],
  ];
};
/** 日晷。指针立在圆盘当中 */
export const sundial = (
  o: { w?: number; d?: number; post?: number; pin?: number; ticks?: number } = {},
): Parts => {
  const { w = 23, d = 6, post = 8, pin = 1, ticks = 12 } = o,
    y = 28;
  return [
    ["post", pedestal(y + d, post)],
    [
      "disc",
      P(
        `M${f(32 - w)} ${y}V${f(y + d)}A${f(w)} ${f(w * 0.32)} 0 0 0 ${f(32 + w)} ${f(y + d)}V${y}Z`,
        K.stoneD,
      ) +
        P(
          `M${f(32 - w)} ${y}V${f(y + d)}A${f(w)} ${f(w * 0.32)} 0 0 0 36 ${f(y + d + w * 0.315)}V${y}Z`,
          K.stone,
        ) +
        O(32, y, w, K.stoneL, w * 0.32),
    ],
    [
      "tick",
      many(ticks, (i) => {
        const a = (i / Math.ceil(ticks)) * 6.283;
        return S(
          `M${f(32 + Math.cos(a) * w * 0.7)} ${f(y + Math.sin(a) * w * 0.224)}L${f(32 + Math.cos(a) * w * 0.88)} ${f(y + Math.sin(a) * w * 0.282)}`,
          K.stoneX,
          1.8,
        );
      }),
    ],
    [
      "shade",
      P(`M32 ${y}L${f(32 + w * 0.7)} ${f(y + 2.6)}L${f(32 + w * 0.6)} ${f(y + 4.4)}Z`, K.stoneX, 0.6),
    ],
    ["pin", stick(32, y, 32, y - 27 * pin, 3.6, "#b5673c", "#e0985f")],
  ];
};
const vase = (x: number, y: number, s: number) =>
  G(
    [-140, -112, -90, -68, -40]
      .map((a, i) => leaf(0, -9, 13, 4.2, a, i % 2 ? C.grass : C.grassD, C.grassX, false))
      .join("") +
      flower(-6, -20, 5, kinds.pink) +
      flower(6, -20, 5, kinds.white) +
      flower(0, -25, 5.4, kinds.yellow) +
      P("M-4.500-11H4.500Q4-8 6.500-5T3 0H-3Q-9-1-6.500-5T-4.500-11Z", K.tile) +
      P("M1-11H4.500Q4-8 6.500-5T3 0H1Q3-6 1-11Z", K.tileD, 0.6),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const fruits = (x: number, y: number, s: number) =>
  G(
    O(0, 0.6, 12, "#a87443", 3) +
      O(0, 0, 11, "#cf9a5e", 2.4) +
      [
        [-5.5, -4, "#e2604e"],
        [5.5, -4, "#f2935c"],
        [0, -4.5, "#f5c84c"],
        [-2.6, -11, "#f2935c"],
        [3.4, -11, "#e2604e"],
      ]
        .map(([a, b, c]) => O(+a, +b, 4.6, c as string) + O(+a - 1.4, +b - 1.5, 1.2, "#fff0dc"))
        .join(""),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const table = (
  o: {
    r?: number;
    h?: number;
    d?: number;
    stools?: number;
    stool?: number;
    away?: number;
    top?: string;
  } = {},
): Parts => {
  const { r = 22, h = 25, d = 5, stools = 2, stool = 1, away = 0, top = "" } = o,
    y = 57 - h,
    seat = (x: number, yy: number, s: number) =>
      B(x - 5 * s, yy - 9 * s, 10 * s, 9.4 * s, 1.8 * s, K.stone) +
      B(x + 1 * s, yy - 9 * s, 4 * s, 9.4 * s, 1.6 * s, K.stoneD, 0.7) +
      O(x, yy - 9 * s, 6.4 * s, K.stoneD, 2.4 * s) +
      O(x, yy - 10 * s, 6.4 * s, K.stoneL, 2.2 * s),
    spots: Pt[] = [
      [-1, 0],
      [1, 0],
      [-0.5, 1],
      [0.5, 1],
      [-0.62, -1],
      [0.62, -1],
    ],
    at = (i: number): Pt => [
      32 + spots[i][0] * (18 + away),
      58 + (spots[i][1] > 0 ? 4 : spots[i][1] < 0 ? -9 : 0),
    ];
  return [
    ["far", many(stools, (i, _, g) => (spots[i % 6][1] < 0 ? seat(...at(i % 6), 0.8 * stool * g) : ""))],
    [
      "leg",
      P(
        `M24 ${f(y + d)}Q27 ${f(L(y + d, 57, 0.5))} 22 57H42Q37 ${f(L(y + d, 57, 0.5))} 40 ${f(y + d)}Z`,
        K.stone,
      ) + P(`M33 ${f(y + d)}H40Q37 ${f(L(y + d, 57, 0.5))} 42 57H34Z`, K.stoneD, 0.8),
    ],
    [
      "top",
      P(
        `M${f(32 - r)} ${f(y)}V${f(y + d)}A${f(r)} ${f(r * 0.25)} 0 0 0 ${f(32 + r)} ${f(y + d)}V${f(y)}Z`,
        K.stoneD,
      ) +
        P(
          `M${f(32 - r)} ${f(y)}V${f(y + d)}A${f(r)} ${f(r * 0.25)} 0 0 0 36 ${f(y + d + r * 0.246)}V${f(y)}Z`,
          K.stone,
        ) +
        O(32, y, r, K.stoneL, r * 0.25),
    ],
    ["on", top],
    ["near", many(stools, (i, _, g) => (spots[i % 6][1] >= 0 ? seat(...at(i % 6), stool * g) : ""))],
  ];
};

/* ---------- 邮筒、风向标、梯子、花坛、葡萄架 ---------- */
/** 邮筒：正面是个拱门样，往右后方推出长度 */
export const mailbox = (
  o: { len?: number; w?: number; h?: number; post?: number; flag?: number; letter?: number } = {},
): Parts => {
  const { len = 20, w = 21, h = 22, post = 7, flag = 1, letter = -1 } = o,
    x = 32 - (w + len * 0.86) / 2,
    y = 40,
    d = `M${f(x)} ${y}V${f(y - h + w / 2)}Q${f(x)} ${f(y - h)} ${f(x + w / 2)} ${f(y - h)}T${f(x + w)} ${f(y - h + w / 2)}V${y}Z`,
    cx = x + w / 2,
    px = 32 + 1;
  return [
    [
      "post",
      B(px - post / 2, y - 4, post, 63 - y, 1.6, K.wood) +
        B(px + post * 0.1, y - 4, post * 0.4, 63 - y, 1.2, K.woodD, 0.6),
    ],
    [
      "body",
      deep((c) => P(d, c), len, "#a9473b", 0.86, -0.26) +
        S(`M${f(cx + w * 0.12)} ${f(y - h + 1.6)}l${f(len * 0.86)} ${f(-len * 0.26)}`, H.redL, 2.4) +
        P(d, H.redD) +
        G(P(d, H.red), `translate(${f(cx * 0.12)} ${f((y - h / 2) * 0.12)}) scale(.88)`) +
        O(cx, y - h * 0.3, 2, H.gold),
    ],
    [
      "letter",
      on(
        letter,
        G(
          B(-7, -7, 14, 10, 1, "#fffaf0") + S("M-6-6L0-1.500L6-6", "#d9c7a4", 1.4) + O(0, -1, 1.5, H.red),
          `translate(${f(cx)} ${f(y - h * 0.56)}) rotate(-8)`,
        ) + B(cx - w * 0.36, y - h * 0.5, w * 0.72, 2.6, 1.2, "#7d3329"),
      ),
    ],
    [
      "flag",
      G(
        S("M0 0V-15", H.goldD, 2.4) + P("M0-15H10V-8H0Z", H.gold),
        `translate(${f(x + w + len * 0.5)} ${f(y - len * 0.13 - 5)}) rotate(${f(L(88, 0, flag))})`,
      ),
    ],
  ];
};
/** 金箭，朝右，中心在原点 */
const goldArrow = (len: number, fin: number) =>
  S(`M${f(-len / 2 + 3)} 0H${f(len / 2 - 8)}`, H.goldD, 3) +
  pg(
    [
      [len / 2, 0],
      [len / 2 - 11, -6.4],
      [len / 2 - 8.5, 0],
      [len / 2 - 11, 6.4],
    ],
    H.gold,
    1.4,
  ) +
  pg(
    [
      [len / 2, 0],
      [len / 2 - 11, -6.4],
      [len / 2 - 8.5, 0],
    ],
    H.goldL,
    1,
  ) +
  pg(
    [
      [-len / 2, -6 * fin],
      [-len / 2 + 9 * fin, -6 * fin],
      [-len / 2 + 13 * fin, 0],
      [-len / 2 + 9 * fin, 6 * fin],
      [-len / 2, 6 * fin],
      [-len / 2 + 4 * fin, 0],
    ],
    H.gold,
    1.4,
  ) +
  pg(
    [
      [-len / 2, -6 * fin],
      [-len / 2 + 9 * fin, -6 * fin],
      [-len / 2 + 13 * fin, 0],
      [-len / 2 + 4 * fin, 0],
    ],
    H.goldL,
    1,
  );
export const vane = (
  o: { len?: number; fin?: number; cross?: number; iron?: number; post?: number } = {},
): Parts => {
  const { len = 46, fin = 1, cross = 15, iron = 0.45, post = 6.4 } = o,
    y = L(58, 12, 1 - iron);
  return [
    ["post", stake(32, y, 59, post)],
    ["iron", S(`M32 ${f(y)}V9`, K.iron, 3) + O(32, 7, 2.6, H.gold)],
    [
      "cross",
      cross < 0.5
        ? ""
        : S(
            `M${f(32 - cross)} ${f(L(y, 13, 0.36))}H${f(32 + cross)}M${f(32 - cross * 0.4)} ${f(L(y, 13, 0.36) + cross * 0.24)}L${f(32 + cross * 0.4)} ${f(L(y, 13, 0.36) - cross * 0.24)}`,
            K.iron,
            2.2,
          ) +
          [
            [-1, 0],
            [1, 0],
            [-0.4, 0.24],
            [0.4, -0.24],
          ]
            .map(([u, v]) => O(32 + u * cross, L(y, 13, 0.36) + v * cross, 2.6, H.gold))
            .join(""),
    ],
    ["arrow", G(goldArrow(len, fin), "translate(32 14)")],
  ];
};
/** 木梯，正面看。w 半宽，n 几级，narrow 往上收多少 */
export const ladder = (
  o: { w?: number; n?: number; bar?: number; narrow?: number; pots?: number } = {},
): Parts => {
  const { w = 14, n = 5, bar = 5, narrow = 0.1, pots = 0 } = o,
    at = (k: number) => w * (1 - narrow * k),
    m = Math.ceil(n),
    y = (i: number) => L(50, 10, m > 1 ? i / (m - 1) : 0.5);
  return [
    [
      "step",
      many(n, (i, _, g) => {
        const q = at((58 - y(i)) / 54);
        return G(
          B(32 - q, y(i) - bar * 0.4, q * 2, bar * 0.86, 1.2, K.wood) +
            B(32 - q, y(i) - bar * 0.4, q * 2, bar * 0.36, 1, K.woodL),
          "",
          g,
        );
      }),
    ],
    [
      "rail",
      stick(32 - at(0), 58, 32 - at(1), 3, bar) + stick(32 + at(0), 58, 32 + at(1), 3, bar, K.woodD, K.wood),
    ],
    [
      "pot",
      many(pots, (i, _, g) => posy(32 + [-6, 7, 6, -7][i % 4], y([1, 2, 0, 3][i % 4] % m) - 1, 0.6 * g)),
    ],
  ];
};
/** 梯子侧面：deg 靠得多斜，prop 后面的撑脚 */
const ladderSide = (deg: number, prop = -1): Parts => {
  const a = (deg * Math.PI) / 180,
    x0 = 32 - Math.sin(a) * 27,
    x1 = x0 + Math.sin(a) * 54,
    y1 = 58 - Math.cos(a) * 52;
  return [
    [
      "prop",
      on(
        prop,
        stick(x1, y1 + 3, x1 + 17, 58, 4, K.woodD, K.wood) +
          S(`M${f(L(x0, x1, 0.46))} ${f(L(58, y1, 0.46))}L${f(L(x1, x1 + 17, 0.56))} 44`, H.ropeD, 1.8),
      ),
    ],
    [
      "step",
      many(5, (i) => {
        const k = 0.14 + i * 0.18;
        return B(L(x0, x1, k) - 5, L(58, y1, k) - 1.6, 11, 3.4, 1.4, K.woodL);
      }),
    ],
    ["rail", stick(x0, 58, x1, y1, 5)],
  ];
};
export const bed = (o: { curb?: number; rows?: number; mound?: number; blooms?: number } = {}): Parts => {
  const { curb = 13, rows = 2, mound = 13, blooms = 6 } = o,
    y = 58 - curb,
    h = curb / Math.max(1, Math.round(rows)),
    wall = `M6 ${f(y)}V${f(54)}A26 6 0 0 0 58 54V${f(y)}Z`,
    spots: Pt[] = [
      [32, 0.96],
      [19, 0.6],
      [45, 0.62],
      [26, 0.34],
      [39, 0.3],
      [12, 0.14],
      [52, 0.16],
      [32, 0.62],
      [22, 0.12],
      [43, 0.02],
    ];
  return [
    [
      "mound",
      P(`M8 ${f(y + 3)}C10 ${f(y - mound * 1.3)} 54 ${f(y - mound * 1.3)} 56 ${f(y + 3)}Z`, "#7b5b40") +
        P(
          `M12 ${f(y + 1)}C16 ${f(y - mound * 1.2)} 36 ${f(y - mound * 1.24)} 38 ${f(y - mound * 0.86)}Q22 ${f(y - mound * 0.5)} 12 ${f(y + 1)}Z`,
          "#a87e58",
        ),
    ],
    [
      "bloom",
      many(blooms, (i, _, g) => {
        const [x, k] = spots[i % 10],
          t = y - mound * 0.96 * k * (1 - ((x - 32) / 34) ** 2) - 3;
        return (
          leaf(x, t + 3, 9 * g, 3.4 * g, -150, C.grassD, C.grassX, false) +
          leaf(x, t + 3, 9 * g, 3.4 * g, -30, C.grass, C.grassD, false) +
          flower(x, t - 1.6, 6 * g, { ...[kinds.pink, kinds.white, kinds.yellow][i % 3], elev: 60 })
        );
      }),
    ],
    [
      "curb",
      P(wall, "#8a5847") +
        clip(
          wall,
          many(Math.round(rows), (j) =>
            many(9, (i) => {
              const u = (i - (j % 2) * 0.5) * 7.4,
                sagY = 6 * Math.sqrt(Math.max(0, 1 - ((u + 3.7 - 26) / 27) ** 2)),
                q = R(i * 5 + j * 11);
              return (
                B(
                  6.4 + u,
                  y - 4 + sagY * 0.9 + j * h + 0.4,
                  6.8,
                  h - 0.9,
                  1.2,
                  mix(K.brickD, K.brickL, 0.3 + q * 0.7),
                ) + B(7.4 + u, y - 4 + sagY * 0.9 + j * h + 1, 4, Math.max(0.6, h * 0.2), 0.6, "#f3cbb2", 0.7)
              );
            }),
          ),
        ) +
        `<path d="M6 ${f(y)}A26 6 0 0 0 58 ${f(y)}" fill="none" stroke="${K.brickL}" stroke-width="2.6" stroke-linecap="round"/>`,
    ],
  ];
};
export const grape = (x: number, y: number, s: number) =>
  G(
    S("M0-3V1", K.woodD, 1.6) +
      [
        [-3.4, 2],
        [0, 1.6],
        [3.4, 2],
        [-1.8, 5.4],
        [1.8, 5.4],
        [0, 8.6],
      ]
        .map(([a, b], i) => O(a, b, 2.3, i % 3 ? "#8a6bbd" : "#a486d2"))
        .join(""),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
/** 葡萄架：前后两榀梁，上面搭 n 根横条，进深 back */
export const pergola = (o: { n?: number; thick?: number; back?: number } = {}): Parts => {
  const { n = 5, thick = 1, back = 12 } = o,
    w = 5 * thick,
    dx = back * 0.8,
    dy = back * 0.5,
    a = 32 - 23 - dx / 2 + 3,
    b = 32 + 23 - dx / 2 - 3,
    y = 20 + dy * 0.5;
  return [
    [
      "far",
      stick(a + dx, y - dy, a + dx, 58 - dy, w, K.woodD, K.wood) +
        stick(b + dx, y - dy, b + dx, 58 - dy, w, K.woodD, K.wood) +
        stick(a + dx - 3, y - dy, b + dx + 3, y - dy, w, K.woodD, K.wood),
    ],
    [
      "bar",
      many(n, (_, k) => {
        const x = L(a, b, k);
        return stick(
          x - 2.6,
          y + 0.4 - w * 0.6,
          x + dx + 2.6,
          y - dy - 0.6 - w * 0.6,
          3.4 * Math.sqrt(thick),
          "#c99365",
          "#f1d3a4",
        );
      }),
    ],
    ["near", stick(a, y, a, 58, w) + stick(b, y, b, 58, w) + stick(a - 4, y, b + 4, y, w * 1.05)],
    [
      "vine",
      grape(L(a, b, 0.24), y + 5, 1) +
        grape(L(a, b, 0.5), y + 5, 1.1) +
        grape(L(a, b, 0.76), y + 5, 0.9) +
        leaf(L(a, b, 0.24), y + 3, 8, 3, 160) +
        leaf(L(a, b, 0.76), y + 3, 8, 3, 20),
    ],
  ];
};

/* ---------- 画架、望远镜 ---------- */
const picture: Record<string, (x: number, y: number, w: number, h: number) => string> = {
  hill: (x, y, w, h) => {
    const at = (u: number, v: number) => `${f(x + u * w)} ${f(y + v * h)}`,
      d = `M${at(0, 0)}L${at(1, 0)}L${at(1, 1)}L${at(0, 1)}Z`;
    return (
      P(d, "#bfe0e6") +
      clip(
        d,
        O(x + w * 0.78, y + h * 0.26, w * 0.1, C.sun) +
          P(
            `M${at(-0.05, 0.72)}Q${at(0.3, 0.42)} ${at(0.66, 0.68)}T${at(1.05, 0.56)}V${f(y + h)}H${f(x)}Z`,
            C.grass,
          ) +
          P(`M${at(-0.05, 0.9)}Q${at(0.5, 0.66)} ${at(1.05, 0.88)}V${f(y + h)}H${f(x)}Z`, C.grassD) +
          B(x + w * 0.25, y + h * 0.48, w * 0.05, h * 0.24, 0.6, K.woodD) +
          O(x + w * 0.275, y + h * 0.4, w * 0.13, C.grassD, h * 0.15) +
          O(x + w * 0.25, y + h * 0.36, w * 0.08, C.grass, h * 0.09),
      )
    );
  },
  flower: (x, y, w, h) =>
    B(x, y, w, h, 0.6, "#fbe9c9") +
    S(`M${f(x + w / 2)} ${f(y + h * 0.96)}V${f(y + h * 0.5)}`, C.grassD, w * 0.07) +
    leaf(x + w / 2, y + h * 0.86, w * 0.3, w * 0.1, -34) +
    leaf(x + w / 2, y + h * 0.86, w * 0.3, w * 0.1, -146, C.grassD, C.grassX) +
    flower(x + w / 2, y + h * 0.4, Math.min(w, h) * 0.32, kinds.pink),
  blank: () => "",
};
export const easel = (
  o: { w?: number; h?: number; up?: number; bar?: number; paint?: number; what?: string } = {},
): Parts => {
  const { w = 30, h = 27, up = 20, bar = 4, paint = -1, what = "hill" } = o,
    y = 58 - up;
  return [
    [
      "leg",
      stick(32, 6, 32, 50, bar, K.woodD, K.wood) +
        stick(29, 4, 14, 58, bar) +
        stick(35, 4, 50, 58, bar) +
        stick(20, 52, 44, 52, bar * 0.8, K.woodD, K.wood),
    ],
    [
      "cloth",
      B(32 - w / 2, y - h, w, h, 1.4, "#e6d9bd") +
        B(32 - w / 2, y - h, w - 1.2, h - 1.2, 1.2, "#fffaf0") +
        picture[what](32 - w / 2 + 3, y - h + 3, w - 7.2, h - 7.2),
    ],
    ["tray", B(8, y, 48, 4.4, 1.5, K.wood) + B(8, y, 48, 1.8, 0.9, K.woodL)],
    [
      "paint",
      on(
        paint,
        [
          [13, H.red],
          [20.5, H.gold],
          [43.5, H.blue],
          [51, "#6fae69"],
        ]
          .map(
            ([x, c]) =>
              B(+x - 3, y - 7, 6, 7.4, 1.4, "#f6ecd8") +
              B(+x - 3, y - 7, 6, 4, 1.4, c as string) +
              O(+x, y - 7, 3, mix(c as string, "#ffffff", 0.35), 1.2),
          )
          .join("") +
          G(S("M0 0L9-10", K.woodL, 2) + S("M9-10l2.500-2.800", H.red, 3.2), `translate(27 ${y - 1})`),
      ),
    ],
  ];
};
/** 画架侧面：往后仰多少 */
const easelSide = (deg: number): Parts => {
  const a = (deg * Math.PI) / 180,
    x0 = 20,
    x1 = x0 + Math.sin(a) * 54,
    y1 = 58 - Math.cos(a) * 54,
    at = (k: number, off: number): Pt => [L(x0, x1, k) - Math.cos(a) * off, L(58, y1, k) - Math.sin(a) * off];
  return [
    ["back", stick(x1 - Math.sin(a) * 4, y1 + 5, x1 + 13 + Math.sin(a) * 8, 58, 4, K.woodD, K.wood)],
    ["leg", stick(x0, 58, x1, y1, 4.6)],
    [
      "cloth",
      pg([at(0.36, 2.8), at(0.92, 2.8), at(0.92, 6.2), at(0.36, 6.2)], "#fffaf0", 1.6) +
        S(line([at(0.37, 6.4), at(0.91, 6.4)]), H.blue, 2) +
        S(line([at(0.34, 1), at(0.34, 11)]), K.woodD, 3.6),
    ],
  ];
};
const spyglass = (
  o: {
    len?: number;
    r?: number;
    lift?: number;
    front?: number;
    spread?: number;
    leg?: number;
    h?: number;
  } = {},
): Parts => {
  const { len = 44, r = 5.6, lift = 26, front = 1.25, spread = 13, leg = 4, h = 27 } = o,
    y = 58 - h,
    a = -len * 0.42,
    b = len * 0.58,
    q = r * front,
    at = (k: number) => L(r, q, k),
    ring = (k0: number, k1: number) =>
      pg(
        [
          [L(a, b, k0), -at(k0) - 0.6],
          [L(a, b, k1), -at(k1) - 0.6],
          [L(a, b, k1), at(k1) + 0.6],
          [L(a, b, k0), at(k0) + 0.6],
        ],
        K.iron,
        1,
      ) +
      S(
        line([
          [L(a, b, k0) + 0.6, -at(k0) * 0.5],
          [L(a, b, k1) - 0.6, -at(k1) * 0.5],
        ]),
        "#8d95a1",
        r * 0.3,
      );
  return [
    [
      "leg",
      stick(33, y + 4, 33 + spread * 0.3, 57, leg, K.woodD, K.wood) +
        stick(31, y + 4, 32 - spread, 58, leg) +
        stick(33, y + 4, 32 + spread, 58, leg) +
        B(26, y + 1, 12, 5, 2, K.woodD) +
        B(29.6, y - 5, 4.8, 8, 1.6, K.wood),
    ],
    [
      "tube",
      G(
        pg(
          [
            [a, -r],
            [b, -q],
            [b, q],
            [a, r],
          ],
          K.wood,
          1.6,
        ) +
          pg(
            [
              [a, -r],
              [b, -q],
              [b, -q * 0.36],
              [a, -r * 0.36],
            ],
            K.woodL,
            1,
          ) +
          pg(
            [
              [a, r * 0.5],
              [b, q * 0.5],
              [b, q],
              [a, r],
            ],
            K.woodD,
            1,
          ) +
          ring(0, 0.12) +
          ring(0.46, 0.53),
        `translate(32 ${f(y - 5)}) rotate(${f(-lift)})`,
      ),
    ],
    [
      "mouth",
      G(
        ring(0.88, 1) +
          O(b + 0.6, 0, q * 0.32, "#4a505b", q + 1) +
          O(b + 0.9, 0, q * 0.22, "#a5dbe6", q * 0.8),
        `translate(32 ${f(y - 5)}) rotate(${f(-lift)})`,
      ),
    ],
    ["pin", O(32, y - 5, 2.4, H.gold)],
  ];
};
/** 秋千左腿往上、沿着横梁爬的花藤 */
export const garland = (k: number) =>
  many(k * 15, (i, _, g) => {
    const [x, y] =
      i < 8 ? [8.5 + (i % 2 ? 2.6 : -1.4), 55 - i * 5.8] : [L(12, 56, (i - 7) / 8), 9 + (i % 2 ? 3 : -1)];
    return (
      leaf(x, y, 9 * g, 4 * g, -150 + ((i * 58) % 170), i % 2 ? C.grass : "#7cb35c", C.grassD) +
      leaf(x, y, 8 * g, 3.6 * g, 20 + ((i * 41) % 60), C.grassL, C.grassD) +
      (i % 3 === 1 ? flower(x + 1, y, 5 * g, i % 2 ? kinds.pink : kinds.white) : "")
    );
  });

export const yard: Rule[] = [
  /* 原来套了别的东西的图，换成自己的 */
  [/缠多少花藤/, sky((t) => mute(whole(swing())) + garland(t))],
  [
    /风里摆多少/,
    air((t) => {
      const w = L(0.4, 9, t);
      return (
        S(`M40 4H${f(L(46, 62, t))}M44 54H${f(L(48, 62, t))}`, C.cream, 3, L(0.2, 1, t)) +
        mute(diamond(44, 15, 1, 1.05, 18)) +
        S(
          line(
            Array.from({ length: 25 }, (_, i): Pt => {
              const k = i / 24;
              return [39 - 33 * k, 31 + 24 * k + Math.sin(k * 9) * w * (0.3 + k)];
            }),
          ),
          H.ropeD,
          2,
        ) +
        many(4, (i) => {
          const k = (i + 0.9) / 4.1;
          return bowTie(
            39 - 33 * k,
            31 + 24 * k + Math.sin(k * 9) * w * (0.3 + k),
            1,
            40 + Math.cos(k * 9) * w * 9,
            [H.red, H.gold, "#fff1d6"][i % 3],
          );
        })
      );
    }),
    /kite/,
  ],
  [
    /风里摆多少/,
    sky((t) => {
      const a = L(0, 30, t);
      return (
        mute(whole(lineOf(54, 13, 3, 5))) +
        [17, 32, 47]
          .map((x, i) =>
            G(
              P("M-6 0H6V21Q3 24 0 21.500T-6 21.500Z", CLOTH[i]) +
                S(`M-3 6Q0 ${f(6 + t * 3)} 3 6`, "#fff8e8", 1.8, t),
              `translate(${x} ${f(17.5 - Math.abs(x - 32) * 0.1)}) skewX(${f(-a)}) scale(1 ${f(1 - t * 0.12)})`,
            ),
          )
          .join("") +
        S(`M4 48H${f(L(8, 22, t))}M8 54H${f(L(11, 19, t))}`, C.cream, 3, L(0.1, 1, t))
      );
    }),
    /clothesline/,
  ],
  /* 篝火、菜地、稻草人 */
  [
    /旁边几截圆木/,
    grass((_, v) => {
      const at = [
        [13, 44, -62],
        [51, 44, 62],
        [32, 57, 4],
        [14, 18, 48],
        [50, 18, -48],
      ];
      return (
        mute(
          O(32, 34, 15, C.soilX, 10) +
            many(9, (i) =>
              p.rock(
                32 + Math.cos(i * 0.698) * 14,
                38 + Math.sin(i * 0.698) * 9,
                8.5,
                7.5,
                i % 2 > 0,
                0.6,
                i,
              ),
            ) +
            fire(32, 37, 0.82),
          0.4,
        ) +
        many(v, (i, _k, g) => {
          const [x, y, a] = at[i];
          return O(x + 1, y + 3, 11 * g, C.grassX, 5, 0.3) + spin(lying(x, y, 21 * g, 4.8 * g), a, x, y);
        })
      );
    }),
  ],
  [/胳膊多长/, sky((t) => show(scarecrow({ arm: L(0.52, 1.24, t) }), "arm"))],
  [/衣服多宽/, sky((t) => show(scarecrow({ shirt: L(0.6, 1.7, t) }), "shirt"))],
  [/草帽多大/, sky((t) => show(scarecrow({ hat: L(0.62, 1.9, t) }), "hat"))],
  [/草帽压多低/, sky((t) => show(scarecrow({ low: t, hat: 1.15 }), "hat", "neck"))],
  [/多深/, sky((t) => show(tentDeep(L(5, 30, t)), "side")), /tent/],
  /* 小船 */

  [/船舷多高/, sky((t) => show(boat({ side: L(10, 34, t) }), "hull", "stripe", "plank", "rim"))],
  [/船头翘多高/, sky((t) => show(boat({ bow: L(-3, 24, t), side: 20 }), "hull", "rim", "plank"))],
  [/船舷几条木板/, sky((_, v) => zoom(show(boat({ planks: v, side: 26, stripe: 0 }), "plank", "hull"), 1))],
  [/船舷刷一道漆/, sky((t) => show(boat({ side: 26, stripe: L(0.12, 1, t) }), "stripe"))],
  [/几块坐板/, soil((_, v) => boatTop(17, 28, v)), /rowboat/],
  [/多长/, soil((t) => boatTop(13, L(13, 29, t), 2)), /rowboat/],
  [/多宽/, soil((t) => boatTop(L(7, 25, t), 28, 2)), /rowboat/],
  /* 木筏 */
  [/几根圆木/, lake((_, v) => show(raftTop({ n: v, r: 3.3, len: 46 }), "log", "wave"))],
  [/圆木多长/, lake((t) => show(raftTop({ len: L(20, 56, t), uneven: 0.12 }), "log", "wave"))],
  [/圆木多粗/, lake((t) => show(raftTop({ r: L(2.4, 6.2, t) }), "log", "wave"))],
  [/长短差多少/, lake((t) => show(raftTop({ uneven: t * 1.5, len: 42 }), "log", "wave"))],
  [/捆几道绳/, lake((_, v) => show(raftTop({ ropes: v }), "rope", "wave"))],
  [/桅杆多高/, air((t) => pool(56) + show(raft({ mast: L(0.2, 1.08, t), sail: 0.6 }), "mast"))],
  [/帆多大/, air((t) => pool(56) + show(raft({ sail: L(0.24, 1.12, t) }), "sail")), /raft/],
  [/帆鼓多少/, air((t) => pool(56) + show(raft({ belly: t * 1.3 }), "sail"))],
  /* 秋千 */
  [/两边隔多远/, sky((t) => show(swing({ gap: L(18, 52, t) }), "frame"))],
  [/腿张多开/, sky((t) => show(swingSide(L(6, 27, t), 0), "leg")), /swing/],
  [/木头多粗/, sky((t) => show(swing({ thick: L(0.5, 2, t) }), "frame")), /swing/],
  [/几个座/, sky((_, v) => show(swing({ seats: v, gap: 50 }), "seat"))],
  [/座板多长/, sky((t) => show(swing({ seat: L(0.6, 1.8, t) }), "seat"))],
  [/座板离地多高/, sky((t) => show(swing({ low: L(6, 34, t) }), "seat"))],
  [/荡到哪/, sky((_, v) => show(swingSide(18, v * 1.15), "seat", "path"))],
  [/有木架/, sky((t) => show(swing({ frame: L(0.14, 1, t) }), "frame"))],
  /* 吊床 */
  [/两根桩隔多远/, sky((t) => show(hammock({ gap: L(28, 56, t), sag: L(23, 13, t) }), "post")), /hammock/],
  [/桩多高/, sky((t) => show(hammock({ h: L(28, 54, t), sag: 12, wide: 11 }), "post")), /hammock/],
  [/桩多粗/, sky((t) => show(hammock({ post: L(2.8, 11, t), gap: 48 }), "post")), /hammock/],
  [
    /布多宽/,
    sky((t) => show(hammock({ wide: L(4, 21, t), sag: L(12, 17, t), h: 42 }), "cloth", "front")),
    /hammock/,
  ],
  [/垂多少/, sky((t) => show(hammock({ sag: L(3, 29, t), h: 46, wide: 12 }), "cloth", "front")), /hammock/],
  [
    /两边兜起来多少/,
    sky((t) => show(hammock({ cup: L(0.03, 1, t), sag: 17, wide: 21, h: 42 }), "cloth", "front")),
  ],
  [/放着枕头/, sky((t) => show(hammock({ pillow: t, sag: 14, wide: 18, h: 41 }), "pillow"))],
  [
    /几道条纹/,
    sky((_, v) => show(hammock({ bars: Math.round(v), sag: 14, wide: 18, h: 41 }), "cloth")),
    /hammock/,
  ],
  /* 热气球 */
  [/气囊多大/, sky((t) => show(balloon({ r: L(9, 19, t), y: 45 }), "bag"))],
  [/气囊多高/, sky((t) => show(balloon({ tall: L(0.72, 1.22, t), r: 16, y: 45 }), "bag"))],
  [/几道条纹/, sky((_, v) => show(balloon({ r: 18.5, gores: Math.round(v / 2), y: 46 }), "bag")), /balloon/],
  [
    /篮子离地多高/,
    sky((t) => zoom(show(balloon({ y: L(46, 26, t), r: 13 }), "basket", "rope", "bag"), 1)),
    /balloon/,
  ],
  [
    /篮子多大/,
    sky((t) => show(balloon({ basket: L(0.7, 2.1, t), y: L(47, 36, t), r: 16 }), "basket")),
    /balloon/,
  ],
  [
    /几只沙袋/,
    sky(
      (_, v) =>
        mute(S("M20-4L18 22M44-4L46 22", H.ropeD, 2.4) + P("M18-10H46L42 2H22Z", H.red)) +
        mute(basket(32, 22, 38, 34), 0.36) +
        many(v, (i, _k, g) =>
          bag([22, 42, 32, 13, 51, 27, 37, 17][i], [25, 25, 26, 26, 26, 38, 38, 40][i], 0.98 * g),
        ),
    ),
  ],
  /* 风筝 */
  [
    /放多高/,
    air(
      (t) =>
        meadow() + cloud(50, 12, 0.6, 0.9) + show(flying(38, L(40, 9, t), 0.72, 14), "kite", "tail", "line"),
    ),
  ],
  [
    /飘出去多远/,
    air(
      (t) =>
        meadow() +
        cloud(14, 10, 0.6, 0.9) +
        show(flying(L(15, 52, t), L(16, 18, t), 0.72, 14), "kite", "tail", "line"),
    ),
  ],
  [
    /风筝多大/,
    air((t) => S("M34 30Q24 50 12 70", "#b99a68", 1.6) + diamond(34, 27, L(0.6, 1.72, t), 1.05, 10)),
  ],
  [/多瘦长/, air((t) => S("M34 30Q24 50 12 70", "#b99a68", 1.6) + diamond(33, 27, 1.42, L(0.5, 1.9, t), 8))],
  [
    /几只蝴蝶结/,
    air((_, v) => mute(diamond(47, 13, 1, 1.05, 24)) + tail(45, 26, 58, v, 1.3, L(1.05, 0.62, v / 9))),
  ],
  [/尾巴多长/, air((t) => mute(diamond(47, 13, 1, 1.05, 24)) + tail(42, 28, L(10, 60, t), L(1, 6, t), 1.2))],
  /* 自行车 */
  [/轮胎多粗/, sky((t) => show(bike({ tire: L(1.4, 6.6, t) }), "tire"))],
  [/车身多长/, sky((t) => show(bike({ len: L(26, 40, t), r: 10.5 }), "tube"))],
  [/车座多高/, sky((t) => show(bike({ seat: L(-1, 15, t) }), "seat", "post"))],
  [/车架多粗/, sky((t) => show(bike({ tube: L(0.45, 1.8, t) }), "tube"))],
  [/轮子多大/, sky((t) => show(bike({ r: L(8, 14.5, t) }), "tire", "spoke", "hub")), /bicycle/],
  [
    /几根辐条/,
    sky(
      (_, v) =>
        mute(S("M32 32L4-6M32 32L74 20", H.red, 6)) +
        many(Math.round(v), (i) => {
          const a = (i / Math.round(v)) * 6.283 + 0.2;
          return S(`M32 32L${f(32 + Math.cos(a) * 21)} ${f(32 + Math.sin(a) * 21)}`, "#7c8592", 2.2);
        }) +
        mute(loop(32, 32, 24, "#6d727c", 8.4) + loop(32, 32, 24, "#f6ecd4", 5.6)) +
        O(32, 32, 4.4, K.iron) +
        O(31.4, 31.4, 2, "#a9b1bb"),
    ),
    /bicycle/,
  ],
  [/篮子多大/, sky((t) => show(bike({ basket: L(0, 1.7, t) }), "basket")), /bicycle/],
  [
    /篮子里有花/,
    sky(
      (t) =>
        mute(whole(bike({}))) +
        mute(basket(49, 22, 20, 13), 0.2) +
        "" +
        G(
          on(
            t,
            [-34, -12, 12, 34]
              .map((a, i) => leaf(49, 22, 13, 4.4, -90 + a, i % 2 ? C.grass : C.grassD, C.grassX, false))
              .join("") +
              flower(42, 15, 6.4, kinds.pink) +
              flower(56, 15, 6.4, kinds.white) +
              flower(49, 9.5, 6.8, kinds.yellow),
          ),
          "",
        ) +
        mute(basket(49, 22, 20, 13), 0.2),
    ),
  ],
  /* 阳伞和躺椅 */
  [/伞多高/, sky((t) => show(parasol({ y: L(45, 16, t), r: 22, h: 12 }), "pole", "top")), /parasol/],
  [/伞多大/, sky((t) => show(parasol({ r: L(12, 31, t), y: 27, h: L(8, 17, t) }), "top")), /parasol/],
  [/伞面多陡/, sky((t) => show(parasol({ h: L(4, 25, t), y: 30 }), "top"))],
  [/伞歪多少/, sky((t) => show(parasol({ tilt: L(0, 30, t), r: 23, y: 25 }), "top", "pole"))],
  [
    /几道条纹/,
    sky((_, v) => show(parasol({ gores: clamp(v / 2 - 1, 2, 9), r: 28, h: 19, y: 30 }), "top")),
    /parasol/,
  ],
  [
    /有躺椅/,
    sky(
      (t) =>
        mute(G(whole(parasol({ r: 22, h: 12, y: 20 })), "translate(-12 0)")) +
        on(t, G(whole(lounge({ len: 21 })), "translate(27 24) scale(.6)")),
    ),
  ],
  [/躺椅多长/, sky((t) => whole(lounge({ len: L(8, 30, t), back: 58, slats: L(6, 10, t) })))],
  [/椅背立多直/, sky((t) => whole(lounge({ back: L(8, 82, t) })))],
  /* 跷跷板 */
  [/板多长/, sky((t) => show(seesaw({ len: L(30, 62, t) }), "board")), /seesaw/],
  [/板多厚/, sky((t) => show(seesaw({ thick: L(2.6, 11, t), len: 54 }), "board")), /seesaw/],
  [/板多宽/, sky((t) => show(seesawWide(L(6, 23, t)), "board")), /seesaw/],
  [/支点多高/, sky((t) => show(seesaw({ h: L(11, 36, t), len: 54 }), "base"))],
  [/往哪边翘/, sky((_, v) => show(seesaw({ tip: v, len: 58, h: 23 }), "board"))],
  [/支架多宽/, sky((t) => show(seesaw({ base: L(7, 24, t) }), "base"))],
  [
    /把手多高/,
    sky(
      (_, v) =>
        mute(whole(seesaw({ tip: 0, h: 26, len: 60, grip: 0 }))) +
        (v < 0.006
          ? ""
          : [11, 53]
              .map((x) => S(`M${x - 4} 29v${f(-v * 105)}q0-3 4-3t4 3v${f(v * 105)}`, K.iron, 3.2))
              .join("")),
    ),
  ],
  /* 小舞台 */
  [/台子多宽/, sky((t) => show(stage({ wide: L(0.52, 1.14, t) }), "floor")), /stage/],
  [/台子多深/, sky((t) => show(stage({ deepth: L(4, 25, t), post: 0.86, wide: 1.04 }), "floor")), /stage/],
  [/台子多高/, sky((t) => show(stage({ high: L(3, 20, t), post: 0.86, deepth: 8 }), "floor")), /stage/],
  [/柱子多高/, sky((t) => show(stage({ post: L(0.52, 1.28, t), bow: 3 }), "post")), /stage/],
  [/弯梁多弯/, sky((t) => show(stage({ bow: L(0, 11, t), post: 0.92 }), "beam"))],
  [/幕布拉开多少/, sky((t) => show(stage({ open: t, wide: 1.06, deepth: 8 }), "curtain"))],
  [/几盏脚灯/, sky((_, v) => show(stage({ lamps: v, wide: 1.06, deepth: 9 }), "lamp"))],
  /* 留声机 */
  [/喇叭多大/, sky((t) => show(gramophone({ horn: L(0.6, 1.34, t) }), "horn"))],
  [/喇叭抬多高/, sky((_, v) => show(gramophone({ lift: v }), "horn"))],
  [/喇叭几瓣/, paper((_, v) => bloomHorn(32, 32, 24, v))],
  [/匣子多大/, sky((t) => show(gramophone({ box: L(0.68, 1.42, t), horn: 0.84, crate: 8 }), "box"))],
  [/底下的木箱多高/, sky((t) => show(gramophone({ crate: L(0, 24, t), horn: 0.82, box: 0.9 }), "crate"))],
  [/喇叭口多翻/, sky((t) => show(gramophone({ flare: t, horn: 1.16 }), "horn"))],
  [
    /放着唱片/,
    sky(
      (t) =>
        mute(B(8, 34, 48, 22, 3, "#a5633f") + B(5, 31, 54, 6, 2.6, "#c98a5d")) +
        mute(S("M52 30V14Q52 9 46 9H44", H.goldD, 3.4)) +
        on(
          t,
          O(29, 30, 21, "#3f3a40", 7) +
            loop(29, 30, 15, "#5e5860", 1.2, 5) +
            loop(29, 30, 11, "#5e5860", 1.2, 3.7) +
            O(29, 29.8, 7, H.red, 2.4) +
            O(29, 29.6, 1.4, C.cream, 0.7),
        ) +
        mute(S("M46 9L38 27", H.goldD, 2.6) + O(38, 27.5, 2.4, H.goldD, 1.8)),
    ),
  ],
  /* 树桩下午茶 */
  [/树桩多高/, sky((t) => show(tea({ h: L(8, 36, t) }), "trunk"))],
  [/树桩多粗/, sky((t) => show(tea({ r: L(10, 25, t), h: 20, cups: 0, pot: L(0.6, 1, t) }), "trunk"))],
  [/茶壶多大/, sky((t) => mute(trunk(32, 62, 25, 14)) + teapot(33, 46, L(0.6, 1.62, t)), 62)],
  [
    /几只杯子/,
    sky(
      (_, v) =>
        mute(trunk(32, 70, 29, 32) + teapot(32, 34, 0.86)) +
        many(v, (i, _k, g) => cup([14, 50, 24, 42, 33][i], [41, 41, 47, 47, 42][i], 0.94 * g)),
      64,
    ),
  ],
  [/有一块蛋糕/, sky((t) => mute(trunk(32, 68, 29, 26)) + on(t, cake(31, 40, 1.34)), 64)],
  [
    /几个小木墩/,
    sky((_, v) => mute(whole(tea({ r: 13, h: 18, cups: 0, pot: 0.66 }))) + tea({ stools: v })[0][1]),
  ],
  /* 书和油灯 */
  [/几本书/, sky((_, v) => show(books({ n: v, h: 6.2, w: 40, lamp: 0 }), "book"))],
  [/书多大/, sky((t) => show(books({ w: L(17, 50, t), h: 10, lamp: 0.66 }), "book"))],
  [/一本多厚/, sky((t) => show(books({ h: L(3.6, 14.5, t), lamp: 0.42, w: 38 }), "book"))],
  [/摞得多随意/, sky((t) => show(books({ n: 5, h: 8.4, loose: t * 2, lamp: 0 }), "book"))],
  [/上面放油灯/, sky((t) => show(books({ n: 2, h: 8, lamp: 1.06, lit: t }), "lamp"))],
  [/油灯多大/, sky((t) => show(books({ n: 2, h: 6.5, lamp: L(0.5, 1.34, t) }), "lamp"))],
  /* 神龛、石碑 */
  [/屋顶多高/, sky((t) => showStone(shrine({ roof: L(5, 25, t) }), "roof")), /shrine/],
  [/屋顶多宽/, sky((t) => showStone(shrine({ wide: L(0.76, 1.22, t) }), "roof")), /shrine/],
  [
    /几级台阶/,
    sky((_, v) => {
      const m = Math.max(1, Math.ceil(v)),
        h = 17 / Math.max(2.4, m);
      return (
        mute(B(14, 46, 36, 14, 1.6, K.stoneD), 0.68) +
        G(showStone(shrine({ steps: 0 })), "translate(0 -9)") +
        many(v, (i, _k, g) => {
          const w = 12 + i * 3.2,
            y = 43 + i * h;
          return G(
            B(32 - w, y, w * 2, 60 - y, 1.2, i % 2 ? K.stone : mix(K.stone, K.stoneD, 0.4)) +
              B(32 - w, y, w * 2, h * 0.42, 1.2, K.stoneL),
            "",
            g,
          );
        })
      );
    }),
    /shrine/,
  ],
  [
    /摆着供品/,
    sky(
      (t) => G(showStone(shrine({ food: t }), "food"), "translate(32 57) scale(1.3) translate(-32 -53)"),
      62,
    ),
  ],
  [/顶多圆/, sky((t) => stone(t)), /stele/],
  [
    /多厚/,
    sky((t) => {
      const n = L(3, 20, t);
      return G(
        deep((c) => P(slabShape(0.7, 15, 10), c), n, K.stoneX, 0.9, -0.3) +
          P(slabShape(0.7, 15, 10), K.stoneL) +
          S(`M20 26V48`, K.rim, 1.6),
        `translate(${f(-n * 0.4)} 0)`,
      );
    }),
    /stele/,
  ],
  [
    /刻纹夜里发光/,
    night(
      (t) =>
        dusk(stone(0.7), 0.5) +
        (t > 0.02 ? O(31, 25, 22, "#8ff0dc", 22, 0.2 * t) + O(31, 25, 15, "#8ff0dc", 15, 0.2 * t) : "") +
        marks.rings(mix("#5d6f8c", "#c2fff0", t)),
    ),
  ],
  /* 鸟浴盆、喷泉、日晷 */
  [/盆多宽/, sky((t) => showStone(bath({ w: L(12, 30, t) }), "bowl", "water"))],
  [/盆多深/, sky((t) => showStone(bath({ d: L(5, 24, t) }), "bowl", "water"))],
  [/柱子多粗/, sky((t) => showStone(bath({ post: L(3.6, 13, t) }), "post")), /birdbath/],
  [
    /水上漂几朵花/,
    sky((_, v) =>
      G(
        mute(whole(bath().slice(0, 2)), 0.5) + bath()[2][1] + bath({ blooms: v })[3][1],
        "translate(32 25) scale(1.2) translate(-32 -25) translate(0 6)",
      ),
    ),
  ],
  [/几层$/, sky((_, v) => showStone(fountain({ tiers: v }), "tower", "jet", "water")), /fountain/],
  [/池子多大/, sky((t) => showStone(fountain({ pool: L(19, 31, t), tiers: 1 }), "wall", "water"))],
  [/池壁多高/, sky((t) => showStone(fountain({ wall: L(4, 27, t), tiers: 1 }), "wall", "water"))],
  [/水多粗/, sky((t) => showStone(fountain({ jet: L(0.5, 3, t), tiers: 1, n: 3 }), "jet", "water"))],
  [/石盘多宽/, sky((t) => showStone(sundial({ w: L(12, 29, t) }), "disc", "tick"))],
  [/石盘多厚/, sky((t) => showStone(sundial({ d: L(2.4, 15, t) }), "disc", "tick"))],
  [/柱子多粗/, sky((t) => showStone(sundial({ post: L(4, 15, t) }), "post")), /sundial/],
  [/指针多高/, sky((t) => showStone(sundial({ pin: L(0.36, 1.16, t) }), "pin", "shade"))],
  [/桌面多大/, sky((t) => showStone(table({ r: L(13, 30, t), stools: 0 }), "top"))],
  [/桌子多高/, sky((t) => showStone(table({ h: L(14, 42, t), stools: 0 }), "leg", "top"))],
  [/桌面多厚/, sky((t) => showStone(table({ d: L(2, 13, t), stools: 0, r: 25 }), "top"))],
  [
    /几个石凳/,
    sky((_, v) => showStone(table({ stools: v, r: 17, h: 24, away: 5, stool: 0.96 }), "near", "far")),
  ],
  [/石凳多大/, sky((t) => showStone(table({ stool: L(0.62, 1.6, t), r: 17, h: 27, away: 5 }), "near"))],
  [/离桌子多远/, sky((t) => showStone(table({ away: L(-5, 9, t), r: 13, h: 22, stool: 0.94 }), "near"))],
  /* 邮筒、风向标、梯子 */
  [/箱子多长/, sky((t) => show(mailbox({ len: L(7, 34, t), w: 19 }), "body"))],
  [/箱子多宽/, sky((t) => show(mailbox({ w: L(12, 34, t), len: 15 }), "body"))],
  [/箱子多高/, sky((t) => show(mailbox({ h: L(13, 33, t), w: 20 }), "body"))],
  [/柱子多粗/, sky((t) => show(mailbox({ post: L(3.6, 14, t) }), "post")), /mailbox/],
  [/小旗子竖着/, sky((t) => show(mailbox({ flag: t, len: 22 }), "flag"))],
  [
    /露出一封信/,
    sky(
      (t) => G(show(mailbox({ letter: t }), "letter"), "translate(32 57) scale(1.24) translate(-32 -52)"),
      62,
    ),
  ],
  [/箭多长/, sky((t) => show(vane({ len: L(26, 60, t) }), "arrow"))],
  [/箭羽多大/, sky((t) => show(vane({ fin: L(0.55, 1.75, t), len: 54 }), "arrow"))],
  [
    /指着哪边/,
    paper(
      (_, v) =>
        mute(
          S("M32 9V55M9 32H55", K.iron, 3) +
            [
              [32, 8],
              [32, 56],
              [8, 32],
              [56, 32],
            ]
              .map(([x, y]) => O(x, y, 4.4, H.goldD) + O(x - 0.8, y - 0.8, 3, H.gold))
              .join(""),
          0.4,
        ) +
        G(goldArrow(48, 1.2), `translate(32 32) rotate(${f(-v)})`) +
        O(32, 32, 4, K.iron) +
        O(31.4, 31.4, 1.8, "#8d95a1"),
    ),
  ],
  [/十字多长/, sky((t) => show(vane({ cross: L(0, 27, t) }), "cross"))],
  [/铁杆占几成/, sky((t) => show(vane({ iron: L(0.26, 0.84, t) }), "iron", "post"))],
  [/柱子多粗/, sky((t) => show(vane({ post: L(3.4, 14, t) }), "post")), /weathervane/],
  [/多宽/, sky((t) => whole(ladder({ w: L(7, 23, t) }))), /ladder/],
  [/几级/, sky((_, v) => show(ladder({ n: v, w: 15, bar: 4.4 }), "step")), /ladder/],
  [/斜多少/, sky((t) => whole(ladderSide(L(4, 40, t)))), /ladder/],
  [/木头多粗/, sky((t) => whole(ladder({ bar: L(2.4, 9.5, t), n: 4 }))), /ladder/],
  [/往上收/, sky((t) => show(ladder({ narrow: L(0, 0.66, t), w: 18 }), "rail")), /ladder/],
  [/后面有撑脚/, sky((t) => show(ladderSide(16, t), "prop"))],
  [/搁着几盆花/, sky((_, v) => show(ladder({ pots: v, w: 19, n: 4, bar: 4.4 }), "pot"))],
  /* 花坛、葡萄架 */
  [/围边多高/, sky((t) => show(bed({ curb: L(5, 27, t), rows: L(1, 4, t), mound: 12 }), "curb"))],
  [/几层砖/, sky((_, v) => show(bed({ curb: 6 + v * 4.4, rows: v, mound: 11 }), "curb"))],
  [/中间鼓多高/, sky((t) => show(bed({ mound: L(3, 27, t), blooms: 5 }), "mound", "bloom"))],
  [/几朵花/, sky((t) => show(bed({ mound: 15, blooms: t * 10 }), "bloom")), /flower-bed/],
  [/木头多粗/, sky((t) => show(pergola({ thick: L(0.5, 1.9, t) }), "near", "far", "bar")), /grape/],
  [/几根横条/, sky((_, v) => show(pergola({ n: v, back: 16 }), "bar"))],
  [/多深/, sky((t) => show(pergola({ back: L(4, 27, t), n: 5 }), "near", "far", "bar")), /grape/],
  /* 灯串、晾衣绳 */
  [
    /隔多远一根杆/,
    sky((t) => {
      const gap = L(15, 54, t),
        /* 从左边第一根排过去，远了就一根根走出画面 */
        n = Math.ceil(66 / gap) + 2,
        at = Array.from({ length: n }, (_, i): Pt => [5 + (i - 1) * gap, 17]);
      return (
        mute(lights(at, L(5, 9, t), Math.max(2, Math.round(gap / 9)))[0][1], 0.24) +
        at.map(([x]) => stake(x, 12, 58, 5)).join("")
      );
    }),
  ],
  [
    /杆多高/,
    sky((t) => {
      const y = L(42, 9, t);
      return (
        mute(
          lights(
            [
              [8, y],
              [56, y],
            ],
            7,
            5,
          )[0][1],
          0.24,
        ) +
        stake(8, y - 4, 58, 5) +
        stake(56, y - 4, 58, 5)
      );
    }),
    /string/,
  ],
  [
    /杆多粗/,
    sky((t) => {
      const w = L(2.6, 11, t);
      return (
        mute(
          lights(
            [
              [10, 15],
              [54, 15],
            ],
            8,
            5,
          )[0][1],
          0.24,
        ) +
        stake(10, 10, 58, w) +
        stake(54, 10, 58, w)
      );
    }),
    /string/,
  ],
  [
    /绳子垂/,
    sky(
      (t) =>
        mute(stake(7, 9, 58, 5) + stake(57, 9, 58, 5)) +
        lights(
          [
            [7, 14],
            [57, 14],
          ],
          L(0, 27, t),
          6,
        )[0][1],
    ),
    /string/,
  ],
  [
    /灯多大/,
    night(
      (t) =>
        lights(
          [
            [-4, 12],
            [68, 12],
          ],
          9,
          0,
        )[0][1] +
        [12, 32, 52].map((x) => bulb(x, 14 + 7.5 * (1 - ((x - 32) / 36) ** 2), L(0.9, 2.7, t))).join(""),
    ),
    /string/,
  ],
  [
    /两根桩隔多远/,
    sky((t) => {
      const g = L(22, 54, t),
        l = lineOf(g, 17, 3, 5.4);
      return l[0][1] + mute(l[1][1] + towels(g, 17, 3, Math.max(1, Math.round(g / 13))));
    }),
    /clothesline/,
  ],
  [
    /桩多高/,
    sky((t) => {
      const y = L(36, 8, t),
        l = lineOf(50, y, 3, 5.4);
      return l[0][1] + mute(l[1][1] + towels(50, y, 3, 4, 0.9));
    }),
    /clothesline/,
  ],
  [
    /绳子垂/,
    sky((t) => {
      const s = L(0, 17, t),
        l = lineOf(52, 14, s, 5.4);
      return mute(l[0][1]) + l[1][1] + mute(towels(52, 14, s, 4, 0.96));
    }),
    /clothesline/,
  ],
  [
    /有小衣服/,
    sky((t) => {
      const l = lineOf(54, 12, 3, 5);
      return mute(whole(l)) + on(t, shirt(21, 16.5, 1.02, H.red, H.redD) + trousers(43, 17, 1.12));
    }),
  ],
  /* 画架、望远镜 */
  [/画布多宽/, sky((t) => show(easel({ w: L(15, 50, t) }), "cloth"))],
  [/画布多高/, sky((t) => show(easel({ h: L(12, 36, t) }), "cloth"))],
  [/画布离地多高/, sky((t) => show(easel({ up: L(9, 32, t), h: 24 }), "cloth", "tray"))],
  [/往后仰多少/, sky((t) => whole(easelSide(L(1, 32, t))))],
  [/木头多粗/, sky((t) => show(easel({ bar: L(2.2, 7.6, t) }), "leg", "tray")), /easel/],
  [/托板上放着颜料/, sky((t) => show(easel({ paint: t, up: 22, h: 30 }), "paint"))],
  [/支架多高/, sky((t) => show(spyglass({ h: L(15, 40, t), len: 38, lift: 20 }), "leg"))],
  [/镜筒多长/, sky((t) => show(spyglass({ len: L(24, 60, t) }), "tube", "mouth"))],
  [/镜筒多粗/, sky((t) => show(spyglass({ r: L(3, 10, t) }), "tube", "mouth"))],
  [/抬多高/, sky((_, v) => show(spyglass({ lift: v }), "tube", "mouth")), /spyglass/],
  [/前头多粗/, sky((t) => show(spyglass({ front: L(1, 2.3, t), r: 5 }), "mouth", "tube"))],
  [/腿张多开/, sky((t) => show(spyglass({ spread: L(5, 25, t), h: 30, len: 38 }), "leg")), /spyglass/],
  [/腿多粗/, sky((t) => show(spyglass({ leg: L(2, 7.6, t), h: 30, len: 38, spread: 15 }), "leg"))],
];

/* ---------- 几选一 ---------- */

export const yardPicks: Pick[] = [
  [
    /船桨/,
    {
      lean: soil(
        () => G(boatTop(15, 29, 2), "translate(-9 0)") + oar(26, 12, 47, 45, 1) + oar(33, 9, 55, 41, 1),
      ),
      both: soil(() => boatTop(12.5, 28, 2) + oar(24, 28, 6, 44, 1) + oar(40, 28, 58, 44, 1)),
      in: soil(() => boatTop(17, 29, 2) + oar(26, 50, 28, 20, 0.92) + oar(38, 50, 36, 20, 0.92)),
      none: soil(() => boatTop(17, 29, 2)),
    },
  ],
  [/刻着什么/, Object.fromEntries(Object.entries(marks).map(([k, d]) => [k, sky(() => stone(0.7) + d())]))],
  [
    /桌上放着/,
    Object.fromEntries(
      (["vase", "fruit", "none"] as const).map((k) => [
        k,
        sky(() =>
          whole(
            table({
              r: 25,
              h: 24,
              stools: 0,
              top: k === "vase" ? vase(32, 34, 1.08) : k === "fruit" ? fruits(32, 33, 1.2) : "",
            }),
          ),
        ),
      ]),
    ),
  ],
  [
    /画的是什么/,
    Object.fromEntries(
      Object.keys(picture).map((k) => [k, sky(() => whole(easel({ what: k, w: 36, h: 32, up: 18 })))]),
    ),
  ],
];
