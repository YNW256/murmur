/** 门窗的小图：门的样子、窗的样子、门窗套、花箱，还有靠墙放的东西、长屋的塔楼和层数 */
import { B, C, G, L, O, P, S, clip, f, flower, inside, kinds, leaf, many, mix, type Art } from "./kit";
import { turret } from "./knobs-build";
import { longHouse } from "./knobs-long";
import { grey, planks, stoneFace } from "./knobs-wall";
import { K } from "./parts";
import { H, mute, on, sky, stick, whole, type Draw, type Pick, type Pt, type Rule } from "./stage";

const DOOR = "#a3643f",
  DOORD = "#7d4a30",
  TRIM = "#d09a68",
  SEAM = "#6f412b";
/** 满幅的一块灰墙 */
const face = (d: Draw): Art => [
  "paper",
  (t, v) =>
    inside(
      B(0, 0, 64, 64, 0, "#f6e3c0") +
        O(12, 14, 11, "#fbeed4", 4, 1, -10) +
        O(54, 30, 10, "#ecd3a8", 3.6, 1, -10) +
        d(t, v),
    ),
];
type Hole = { d: string; /** 上沿的弧：半径、圆心高 */ r: number; y: number; w: number };
/** 门洞窗洞的轮廓，正中在 x，底在 y0，宽 w 高 h。top：拱、平、圆、尖 */
const hole = (
  x: number,
  y0: number,
  w: number,
  h: number,
  top: "arch" | "flat" | "round" | "point",
): Hole => {
  const r = w / 2,
    y = y0 - h + r;
  return {
    w,
    r,
    y,
    d:
      top === "flat"
        ? `M${f(x - r)} ${f(y0)}V${f(y0 - h)}H${f(x + r)}V${f(y0)}Z`
        : top === "round"
          ? `M${f(x - r)} ${f(y0 - h / 2)}A${f(r)} ${f(h / 2)} 0 1 1 ${f(x + r)} ${f(y0 - h / 2)}A${f(r)} ${f(h / 2)} 0 1 1 ${f(x - r)} ${f(y0 - h / 2)}Z`
          : top === "point"
            ? `M${f(x - r)} ${f(y0)}V${f(y0 - h + w * 0.96)}Q${f(x - r * 0.98)} ${f(y0 - h + w * 0.42)} ${f(x)} ${f(y0 - h)}Q${f(x + r * 0.98)} ${f(y0 - h + w * 0.42)} ${f(x + r)} ${f(y0 - h + w * 0.96)}V${f(y0)}Z`
            : `M${f(x - r)} ${f(y0)}V${f(y)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}V${f(y0)}Z`,
  };
};
/** 石头门套：两边一块块叠上去，拱上是一圈楔形石，平的压一条石梁。q 多厚 */
const rockTrim = (x: number, y0: number, h: Hole, top: "arch" | "flat" | "round", q: number) => {
  const wedge = (a: number, b: number, r: number, i: number, ky = 1, cy = h.y) => {
    const at = (u: number, k: number): Pt => [x - Math.cos(u) * k, cy - Math.sin(u) * k * ky],
      out = q * (i % 2 ? 1 : 1.12);
    return stoneFace(
      [at(a, r), at(a, r + out), at((a + b) / 2, r + out * 1.05), at(b, r + out), at(b, r)],
      grey(i + 3),
      i,
      1.5,
    );
  };
  if (top === "round")
    return many(9, (i) =>
      wedge(L(-0.52, Math.PI + 0.52, i / 9) + 0.03, L(-0.52, Math.PI + 0.52, (i + 1) / 9) - 0.03, h.r, i),
    );
  const tall = y0 - (top === "arch" ? h.y : h.y - h.r),
    n = Math.max(1, Math.round(tall / 9.5)),
    side = (s: number) =>
      many(n, (i) => {
        const a = x + s * h.r,
          b = x + s * (h.r + q * (i % 2 ? 1.18 : 0.92)),
          y = y0 - (i * tall) / n;
        return stoneFace(
          [
            [a, y - 0.5],
            [a, y - tall / n + 0.5],
            [b, y - tall / n + 0.5],
            [b, y - 0.5],
          ],
          grey(i * 3 + (s > 0 ? 20 : 11)),
          i,
          1.6,
        );
      });
  return (
    side(-1) +
    side(1) +
    (top === "arch"
      ? many(7, (i) => wedge((i / 7) * Math.PI + 0.035, ((i + 1) / 7) * Math.PI - 0.035, h.r, i))
      : stoneFace(
          [
            [x - h.r - q * 1.15, h.y - h.r - 0.4],
            [x - h.r - q, h.y - h.r - q],
            [x + h.r + q, h.y - h.r - q - 0.6],
            [x + h.r + q * 1.15, h.y - h.r - 0.4],
          ],
          grey(6),
          4,
          1.8,
        ))
  );
};
/** 木头边框，q 多厚 */
const woodTrim = (d: string, q: number, c = "#bf8453") =>
  `<path d="${d}" fill="${c}" stroke="${mix(c, "#5a3526", 0.34)}" stroke-width="${f(q * 2)}" stroke-linejoin="round"/>` +
  G(
    `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="${f(q * 2 - 1.8)}" stroke-linejoin="round"/>`,
    "translate(-.3 -.5)",
  ) +
  `<path d="${d}" fill="none" stroke="${mix(c, "#ffe6c0", 0.42)}" stroke-width="${f(q * 0.7)}" stroke-linejoin="round"/>`;

/* ---------- 门 ---------- */
/** 竖木板拼的门扇，从 x0 到 x1 */
const boards = (x0: number, x1: number, y0: number, y1: number, n: number) =>
  many(n, (i) => {
    const a = L(x0, x1, i / n),
      w = (x1 - x0) / n;
    return (
      B(a, y0, w, y1 - y0, 0, i % 2 ? DOOR : mix(DOOR, "#c98a5c", 0.35)) +
      B(a + w - 1.2, y0, 1.2, y1 - y0, 0, SEAM)
    );
  });
const strap = (x0: number, x1: number, y: number, w = 3.4) =>
  B(x0, y, x1 - x0, w, 0, TRIM) + B(x0, y + w * 0.66, x1 - x0, w * 0.34, 0, "#a56f45");
const nub = (x: number, y: number, r = 1.9) =>
  O(x + 0.4, y + 0.7, r, SEAM) + O(x, y, r, H.gold) + O(x - 0.5, y - 0.6, r * 0.42, H.goldL);
const pane = (d: string, bars: string, w = 1.8) =>
  P(d, K.glow) + clip(d, P("M-4-10H30L8 70H-4ZM40-10H48L26 70H18Z", K.glowL) + S(bars, "#b67a4b", w));
const step = (w = 46) => B(32 - w / 2, 57, w, 9, 1.6, K.stoneD) + B(32 - w / 2, 57, w, 3.4, 1.4, K.stoneL);
export const doorOf = (k: string) => {
  const wide = k === "double",
    round = k === "round",
    top = k === "flat" || k === "dutch" ? "flat" : round ? "round" : "arch",
    w = wide ? 37 : round ? 41 : 26,
    h = round ? 41 : top === "flat" ? 43 : 46,
    y0 = round ? 61 : 58,
    x0 = 32 - w / 2,
    x1 = 32 + w / 2,
    o = hole(32, y0, w, h, top),
    mid = 34;
  if (round) o.y = y0 - h / 2;
  const leafs =
    boards(x0, x1, 4, 64, wide ? 6 : round ? 6 : 4) +
    (k === "arch"
      ? nub(39.6, 38)
      : k === "flat"
        ? strap(x0, x1, 21) + strap(x0, x1, 48) + nub(40, 38)
        : k === "round"
          ? strap(x0, x1, 28) + strap(x0, x1, 48) + nub(32, 40, 2.4)
          : wide
            ? strap(x0, x1, 28) +
              strap(x0, x1, 48) +
              B(30.2, 0, 3.6, 64, 0, TRIM) +
              B(31.5, 0, 1.1, 64, 0, SEAM) +
              S("M27.600 37.500V43.500M36.400 37.500V43.500", SEAM, 2.8) +
              S("M27.200 37V42.800M36 37V42.800", H.gold, 2)
            : k === "dutch"
              ? /* 上下两截，中间一道缝，下半截一根斜撑 */
                S(`M${x0 + 4} 55L${x1 - 4} ${mid + 8}`, TRIM, 3.4) +
                `<path d="M${x0 + 1.7} ${mid + 4.6}H${x1 - 1.7}V56.300H${x0 + 1.7}ZM${x0 + 1.7} 16.800H${x1 - 1.7}V${mid - 1.7}H${x0 + 1.7}Z" fill="none" stroke="${TRIM}" stroke-width="3.4"/>` +
                B(x0, mid, w, 2.8, 0, "#4f2f22") +
                nub(x1 - 5, mid + 9)
              : /* 玻璃 */
                pane(hole(32, 42, w - 8, 25, "arch").d, `M32 10V44M${x0} 30H${x1}`) +
                `<path d="${hole(32, 42, w - 8, 25, "arch").d}" fill="none" stroke="${TRIM}" stroke-width="2.8"/>` +
                nub(40.5, 48.5));
  return (
    rockTrim(32, y0, o, top, round ? 6.6 : 7) +
    (round ? step(34) : "") +
    P(o.d, DOORD) +
    clip(o.d, leafs) +
    `<path d="${o.d}" fill="none" stroke="${SEAM}" stroke-width="1.4"/>` +
    (round ? step(36) : step())
  );
};

/* ---------- 窗 ---------- */
/** 一扇窗，正中在 (x, y)。s 多大 */
export const windowOf = (k: string, x = 32, y = 32, s = 1) => {
  const w = { round: 38, arch: 31, square: 35, wide: 47, lattice: 34, gothic: 30 }[k] ?? 32,
    h = { round: 38, arch: 42, square: 36, wide: 34, lattice: 40, gothic: 46 }[k] ?? 36,
    y0 = h / 2,
    top = k === "round" ? "round" : k === "arch" ? "arch" : k === "gothic" ? "point" : "flat",
    o = hole(0, y0, w, h, top),
    a = w / 2,
    bars =
      k === "lattice"
        ? /* 菱形比正方的高一点，正中对着一个交点 */
          many(7, (i) => {
            const c = (i - 3) * 11.6;
            return `M${f(c - 24)}-30L${f(c + 24)} 30M${f(c + 24)}-30L${f(c - 24)} 30`;
          })
        : k === "wide"
          ? `M${-a / 2} -30V30M${a / 2} -30V30M-40 0H40`
          : `M0-30V30M-40 ${k === "round" ? 0 : k === "square" ? 0 : 3}H40`,
    q = 4.4;
  return G(
    (k === "round" ? "" : B(-a - q - 2.4, y0 + q - 1.4, w + q * 2 + 6, 6.4, 1.4, "#d9ba8a")) +
      `<path d="${o.d}" transform="translate(1.6 1.8)" fill="#d9ba8a" stroke="#d9ba8a" stroke-width="${q * 2}" stroke-linejoin="round"/>` +
      woodTrim(o.d, q) +
      P(o.d, K.glow) +
      clip(
        o.d,
        P(
          `M-30-30H${f(a * 0.5)}L${f(-a * 0.6)} 30H-30ZM${f(a * 0.8)}-30H${f(a * 1.24)}L${f(a * 0.14)} 30H${f(-a * 0.3)}Z`,
          K.glowL,
        ) +
          S(bars, "#b0744a", k === "lattice" ? 2 : k === "wide" ? 2.2 : 2.8) +
          (k === "wide" ? B(-3.4, -30, 6.8, 60, 0, "#bf8453") + B(-0.7, -30, 1.4, 60, 0, "#87573a") : ""),
      ) +
      (k === "wide" ? O(-5.4, 3, 1.3, H.gold) + O(5.4, 3, 1.3, H.gold) : "") +
      (k === "round"
        ? ""
        : B(-a - q - 3, y0 + 1.6, w + q * 2 + 6, 6, 1.6, "#a06a43") +
          B(-a - q - 3, y0 + 1.6, w + q * 2 + 6, 3, 1.4, TRIM)),
    `translate(${x} ${y}) scale(${s})`,
  );
};
/** 一扇大窗，看得见屋里。veil 玻璃上蒙几成，shine 反光多宽，things 屋里的东西多少；都是 0 到 1 */
const lookIn = (veil: number, shine: number, things: number) => {
  const o = hole(32, 53, 38, 43, "flat"),
    pull = L(0, 13, things),
    streak = (x: number, w: number) =>
      P(`M${f(x)} 8H${f(x + w)}L${f(x + w - 26)} 56H${f(x - 26)}Z`, "#e9f6f4", 0.8);
  return (
    woodTrim(o.d, 4.6) +
    P(o.d, "#4d7684") +
    clip(
      o.d,
      B(13, 34, 38, 20, 0, "#42697a") +
        on(
          things,
          G(
            S("M39 40Q38 34 35 30M39 40V28M39 40Q40 34 43.500 31", C.grassD, 1.6) +
              flower(35, 29, 4, kinds.pink) +
              flower(39, 25.6, 4.2, kinds.white) +
              flower(43.6, 30, 4, kinds.pink) +
              P("M34.500 40H43.500Q46.500 49 42 54H36Q31.500 49 34.500 40Z", "#d9875f"),
            "",
          ),
        ) +
        P(`M12 8H${f(13 + pull)}Q${f(12 + pull * 0.9)} 30 13 38V56H12Z`, "#f3dfbb") +
        P(`M52 8H${f(51 - pull)}Q${f(52 - pull * 0.9)} 30 51 38V56H52Z`, "#f3dfbb") +
        P(o.d, "#cfe6e4", veil * 0.92) +
        (shine > 0.01 ? streak(42, L(0, 15, shine)) + streak(L(44, 61, shine), L(0, 5.6, shine)) : ""),
    ) +
    S("M32 10V53M13 31H51", "#b0744a", 2.6) +
    B(6, 55.6, 52, 6, 1.6, "#a06a43") +
    B(6, 55.6, 52, 3, 1.4, TRIM)
  );
};
/** 窗台下的花箱，箱子上沿正中在 (x, y)，宽 w */
const planter = (x: number, y: number, w: number) =>
  many(6, (i) =>
    leaf(
      L(x - w * 0.42, x + w * 0.42, i / 5),
      y + 2,
      7.4,
      3,
      -90 + (i - 2.5) * 16,
      i % 2 ? C.grass : C.grassD,
      C.grassX,
      false,
    ),
  ) +
  many(3, (i) =>
    flower(x + (i - 1) * w * 0.33, y - 3.4 - (i % 2) * 2, 4.4, i % 2 ? kinds.white : kinds.pink),
  ) +
  B(x - w / 2, y, w, 7.6, 1.6, K.wood) +
  B(x - w / 2, y, w, 2.6, 1.3, K.woodL);

/* ---------- 门窗套 ---------- */
/** 一个拱门洞，套子是石头还是木头。门压淡，套子是本色 */
const surround = (stone: boolean) => {
  const o = hole(32, 60, 25, 45, "arch");
  return (
    (stone ? rockTrim(32, 60, o, "arch", 9.4) : woodTrim(o.d + "", 8)) +
    mute(P(o.d, DOORD) + clip(o.d, boards(19.5, 44.5, 4, 66, 4) + nub(39.6, 40)), 0.42)
  );
};
/** 石墙上露出来的一块大石头 */
const lump = (a: number, b: number, j: number) =>
  stoneFace(
    [
      [a, j * 13],
      [b, j * 13],
      [b, j * 13 + 12],
      [a, j * 13 + 12],
    ],
    grey(j + 7),
    j,
    2,
  );
/* ---------- 靠墙的东西 ---------- */
const ladder = () =>
  stick(4.6, 59, 10.4, 9, 2.8, "#c99362", "#ecc592") +
  many(6, (i) =>
    stick(
      L(5.4, 10, i / 5) + 0.4,
      L(52, 15, i / 5),
      L(16.6, 20, i / 5),
      L(52, 15, i / 5),
      2.4,
      "#c99362",
      "#ecc592",
    ),
  ) +
  stick(17.4, 59, 21.4, 9, 2.8, "#c99362", "#ecc592");
const firewood = () =>
  [
    [25.6, 55.4],
    [34, 55.6],
    [42.4, 55.2],
    [29.8, 48],
    [38.2, 48.2],
    [34, 40.8],
  ]
    .map(
      ([x, y], i) =>
        O(x, y, 4.5, "#84553a") +
        O(x - 0.2, y - 0.2, 3.4, H.cut) +
        O(x - 0.2, y - 0.2, i % 2 ? 1.7 : 2, "#d3a670") +
        O(x - 0.2, y - 0.2, 0.7, "#a87748"),
    )
    .join("");
const cask = () =>
  G(
    P("M-9 0Q-12.500-12-9-24H9Q12.500-12 9 0Z", K.wood) +
      P("M3 0Q5.500-12 3-24H9Q12.500-12 9 0Z", K.woodD, 0.7) +
      S("M-4.500-23Q-6.500-12-4.500-1M0-23V-1M5-23Q6.600-12 5-1", K.woodD, 1.1, 0.8) +
      B(-10.8, -19.6, 21.6, 3, 1, K.iron) +
      B(-10.8, -7.2, 21.6, 3, 1, K.iron) +
      O(0, -24, 9, "#8a5a3c", 3) +
      O(0, -23.7, 7, K.water, 1.9),
    "translate(53.6 60) scale(.9)",
  );

/** 屋脊后面的烟囱，顶在 y */
const flue = (y: number) => B(45, y - 5, 8, 18, 1.2, K.stone) + B(43.8, y - 6.5, 10.4, 4, 1.4, K.stoneL);
/** 长屋上的小方窗 */
const windowSmall = (x: number, y: number) =>
  B(x - 4.4, y - 4.7, 8.8, 9.4, 1.4, K.wood) +
  B(x - 3.1, y - 3.4, 6.2, 6.8, 0.8, K.glow) +
  S(`M${x} ${f(y - 3.4)}v6.800M${x - 3} ${f(y)}h6`, K.wood, 1.1);
/** 长屋，门挪到右边那一间：门在正中、窗在两边，就像一张脸 */
const storeys = (o: Parameters<typeof longHouse>[0]) =>
  longHouse(o)
    .map(([n, q]) => (n === "door" ? G(q, "translate(18 0)") : q))
    .join("");
/* ---------- 名字 → 小图 ---------- */
export const doors: Rule[] = [
  [/^玻璃多透$/, face((t) => lookIn(1 - t, 0.25, 1))],
  [/^玻璃反光$/, face((t) => lookIn(0, t, 0.7))],
  [/^屋里的东西$/, face((t) => lookIn(0, 0.3, t))],
  [
    /^小塔楼$/,
    sky(
      (t) =>
        mute(whole(longHouse({ h: 19, roof: 14, wins: 1 })), 0.42) +
        on(t, turret(43, 27, 10, true, true, 59)),
    ),
  ],
  [
    /靠墙的东西/,
    face(
      (t) =>
        mute(
          B(0, 0, 64, 6, 0, K.wood) +
            many(4, (i) =>
              stoneFace(
                [
                  [-4 + i * 19, 47],
                  [14 + i * 19, 47],
                  [14 + i * 19, 62],
                  [-4 + i * 19, 62],
                ],
                grey(i + 9),
                i,
                2,
              ),
            ) +
            windowOf("round", 37, 23, 0.4),
          0.3,
        ) +
        P("M-2 57Q32 54 66 57V68H-2Z", C.soil) +
        on(t, ladder() + firewood() + cask()),
    ),
  ],
];
const pick = (keys: string[], draw: (k: string) => string) =>
  Object.fromEntries(keys.map((k) => [k, face(() => draw(k))]));
export const doorPicks: Pick[] = [
  [/^门的样子$/, pick(["arch", "flat", "round", "double", "dutch", "glass"], doorOf)],
  [
    /^窗的样子$/,
    pick(["mix", "round", "arch", "square", "wide", "lattice", "gothic"], (k) =>
      k === "mix"
        ? windowOf("round", 18, 20, 0.58) + windowOf("arch", 45, 36, 0.76)
        : windowOf(k, 32, k === "round" ? 32 : 29.5),
    ),
  ],
  [
    /^门窗套$/,
    {
      /* 左边石墙配石套，右边木墙配木套，中间隔开 */
      auto: face(
        () =>
          clip(
            "M-2-2H31V66H-2Z",
            B(-2, -2, 36, 70, 0, "#c9c5ba") +
              mute(
                lump(-9, 9, 0) + lump(-14, 4, 1) + lump(-9, 9, 2) + lump(-14, 4, 3) + lump(-9, 9, 4),
                0.5,
              ) +
              surround(true),
          ) +
          clip("M33-2H66V66H33Z", mute(planks(11), 0.42) + surround(false)) +
          B(30.8, -2, 2.4, 70, 0, "#fff8e6"),
      ),
      stone: face(() => surround(true)),
      wood: face(() => surround(false)),
    },
  ],
  [
    /^窗台花箱$/,
    pick(["mix", "yes", "no"], (k) =>
      /* 一高一低：并排着就像一双眼睛 */
      [
        [17.5, 16],
        [46, 35],
      ]
        .map(
          ([x, y], i) =>
            windowOf("square", x, y, 0.56) +
            (k === "yes" || (k === "mix" && i) ? planter(x, y + 16.5, 26) : ""),
        )
        .join(""),
    ),
  ],
  [
    /^几层$/,
    {
      "1": sky(() => flue(20) + storeys({ h: 20, roof: 15, wins: 1 }) + windowSmall(32, 47)),
      "2": sky(
        () =>
          flue(6) +
          storeys({ h: 36, roof: 13 }) +
          windowSmall(32, 29.4) +
          windowSmall(14, 45.5) +
          windowSmall(32, 45.5) +
          B(3.4, 36.4, 57.2, 3, 1, "#8a5a3c"),
      ),
    },
  ],
];
