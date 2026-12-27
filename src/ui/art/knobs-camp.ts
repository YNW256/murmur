/** 院子、水边、营地新添的那些自己的小图：滑梯、旋转木马、独木舟、晾鱼架、天幕、陶窑…… */
import { B, G, L, O, P, S, bush, clip, f, many, mix, spin } from "./kit";
import * as p from "./parts";
import {
  H,
  fire,
  grass,
  lake,
  measured,
  on,
  pg,
  pool,
  air,
  show,
  sky,
  soil,
  stick,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";

const { K } = p;
const SAND = "#efd5a2",
  SAND_L = "#fbe9c4",
  SAND_D = "#cfa86f",
  GLASS = "#cfe8e6",
  EARTH = "#8d6852";

/* ---------- 滑梯 ---------- */
export const slide = (
  o: { h?: number; len?: number; thick?: number; rungs?: number; rail?: number } = {},
): Parts => {
  const { h = 32, len = 32, thick = 3.2, rungs = 3, rail = 1 } = o,
    y = 56 - h,
    x = 26,
    e = Math.min(61, x + len),
    line = `M${x - 1} ${f(y + 1)}C${f(x + len * 0.34)} ${f(y + 1)} ${f(x + len * 0.42)} 53 ${f(e)} 53`;
  return [
    [
      "ladder",
      stick(4, 57, 13, y, 2.6) +
        many(rungs, (i, _, g) => {
          const t = (i + 0.7) / (Math.ceil(rungs) + 0.3);
          return S(`M${f(L(2, 11, t))} ${f(L(57, y, t))}h7`, K.woodL, 2.6 * g);
        }),
    ],
    [
      "tower",
      stick(14, 57, 14, y - 9, thick) +
        stick(x, 57, x, y - 9, thick) +
        S(`M14 ${f(56 - h * 0.45)}H${x}`, K.woodD, thick * 0.7) +
        B(11, y - 1.4, 18, 3.4, 1.2, K.woodL),
    ],
    ["rail", rail < 0 ? "" : on(rail, S(`M13 ${f(y - 8)}H${x + 1}M13 ${f(y - 4.4)}H${x + 1}`, H.gold, 2.2))],
    ["chute", S(line, H.redD, 8.4) + S(line, H.gold, 6.4) + S(line, H.red, 3)],
  ];
};
const slideWide = (w: number) =>
  pg(
    [
      [32 - w * 0.62, 8],
      [32 + w * 0.62, 8],
      [32 + w, 58],
      [32 - w, 58],
    ],
    H.gold,
  ) +
  pg(
    [
      [32 - w * 0.62 + 3, 9],
      [32 + w * 0.62 - 3, 9],
      [32 + w - 5, 58],
      [32 - w + 5, 58],
    ],
    H.red,
  ) +
  S(`M${f(32 - w * 0.2)} 14L${f(32 - w * 0.32)} 52`, H.redL, 2.4);

/* ---------- 沙坑、沙堡 ---------- */
export const sandbox = (r: number, thick: number) => {
  const q = (k: number): Pt[] => [
    [32 - k, 34],
    [32, 34 - k * 0.56],
    [32 + k, 34],
    [32, 34 + k * 0.56],
  ];
  return (
    G(pg(q(r + thick), K.woodD, 2), "translate(0 5)") +
    pg(q(r + thick), K.woodL, 2) +
    pg(q(r), SAND, 1) +
    O(30, 33, r * 0.4, SAND_L, r * 0.16) +
    P("M33 24h9l-1.500 8h-6Z", H.blue) +
    S("M33.500 24q4-6 8 0", H.blueD, 1.6)
  );
};
export const castle = (h: number, w: number) => {
  const y = 56 - h,
    tower = (x: number, t: number, r: number, c: string) =>
      P(`M${f(x - r)} 57L${f(x - r * 0.84)} ${f(t)}H${f(x + r * 0.84)}L${f(x + r)} 57Z`, c) +
      [-0.66, 0, 0.66].map((k) => B(x + k * r - r * 0.18, t - 3, r * 0.38, 4, 0.6, c)).join("");
  return (
    P(`M${f(32 - w * 1.4)} 59Q32 48 ${f(32 + w * 1.4)} 59Z`, SAND_D) +
    tower(32, y, w * 0.42, SAND_L) +
    tower(32 - w * 0.82, L(56, y, 0.62), w * 0.3, SAND) +
    tower(32 + w * 0.82, L(56, y, 0.62), w * 0.3, SAND) +
    B(32 - w * 0.8, L(56, y, 0.36), w * 1.6, 58 - L(56, y, 0.36), 0.6, SAND) +
    P("M29 58V53a3 3 0 0 1 6 0V58Z", SAND_D) +
    S(`M32 ${f(y - 2)}V${f(y - 11)}`, K.woodD, 1.6) +
    P(`M32 ${f(y - 11)}l8 2.600l-8 2.600Z`, H.red)
  );
};

/* ---------- 狗屋 ---------- */
export const kennel = (
  o: { w?: number; h?: number; rise?: number; eave?: number; d?: number } = {},
): Parts => {
  const { w = 17, h = 20, rise = 15, eave = 5, d = 0 } = o,
    x = 32 - d / 2,
    y = 56 - h,
    k = (eave * rise) / w;
  return [
    [
      "side",
      d > 0.5
        ? pg(
            [
              [x + w, y],
              [x + w + d, y - d * 0.4],
              [x + w + d, 56 - d * 0.4],
              [x + w, 56],
            ],
            K.woodD,
            1,
          ) +
          pg(
            [
              [x, y - rise],
              [x + d, y - rise - d * 0.4],
              [x + w + d + eave, y + k - d * 0.4],
              [x + w + eave, y + k],
            ],
            H.redD,
            1.6,
          )
        : "",
    ],
    [
      "wall",
      pg(
        [
          [x - w, 56],
          [x - w, y],
          [x, y - rise],
          [x + w, y],
          [x + w, 56],
        ],
        K.wood,
        1,
      ) +
        S(
          `M${f(x - w)} ${f(56 - h * 0.36)}H${f(x + w)}M${f(x - w)} ${f(56 - h * 0.7)}H${f(x + w)}`,
          K.woodD,
          1.3,
        ),
    ],
    [
      "door",
      P(`M${f(x - 7)} 56V${f(56 - Math.min(h, 12))}a7 7 0 0 1 14 0V56Z`, "#f5e6cb") +
        P(`M${f(x - 4.8)} 56V${f(56 - Math.min(h, 11))}a4.800 4.800 0 0 1 9.600 0V56Z`, "#5b433c"),
    ],
    [
      "roof",
      S(`M${f(x - w - eave)} ${f(y + k)}L${f(x)} ${f(y - rise)}L${f(x + w + eave)} ${f(y + k)}`, H.red, 6),
    ],
  ];
};

/* ---------- 手压水泵 ---------- */
export const pump = (o: { h?: number; fat?: number; arm?: number; lift?: number } = {}): Parts => {
  const { h = 34, fat = 5, arm = 20, lift = 12 } = o,
    y = 56 - h,
    x = 36;
  return [
    [
      "foot",
      P(`M${x - 13} 58L${x - 11} 51H${x + 11}L${x + 13} 58Z`, K.stone) +
        P(`M${x - 11} 51H${x + 11}V53.500H${x - 11.4}Z`, K.stoneL),
    ],
    [
      "arm",
      spin(
        S(`M${x} ${f(y + 4)}Q${f(x - arm * 0.6)} ${f(y - 1)} ${f(x - arm)} ${f(y + 9)}`, H.tealD, 3.2) +
          O(x - arm, y + 9, 2.8, H.gold),
        lift,
        x,
        y + 4,
      ),
    ],
    [
      "body",
      B(x - fat * 0.7, y + 8, fat * 1.4, 46 - y, 1, H.tealD) +
        B(x - fat, y + 2, fat * 2, h * 0.42, 1.6, H.teal) +
        B(x - fat, y + 2, fat * 0.7, h * 0.42, 1.4, H.tealL) +
        O(x, y + 2.4, fat, H.teal, fat * 0.7) +
        B(x - fat - 1, y + 2, fat * 2 + 2, 2.6, 1.2, H.gold),
    ],
    [
      "mouth",
      S(`M${f(x + fat - 1)} ${f(y + 11)}q8 0 8 8`, H.tealD, 4.4) +
        S(`M${f(x + fat + 7)} ${f(y + 21)}V53`, K.waterL, 2.4),
    ],
  ];
};

/* ---------- 独木舟、小帆船 ---------- */
/** 俯看的一条船：long 半长，wide 半宽。tail 是船尾平不平 */
export const deck_ = (long: number, wide: number, tail: boolean, c: string) => {
  const d = (l: number, w: number) =>
    tail
      ? `M${f(32 + l)} 32Q${f(32 + l * 0.4)} ${f(32 - w * 1.25)} ${f(32 - l)} ${f(32 - w * 0.75)}V${f(32 + w * 0.75)}Q${f(32 + l * 0.4)} ${f(32 + w * 1.25)} ${f(32 + l)} 32Z`
      : `M${f(32 + l)} 32Q32 ${f(32 - w * 1.9)} ${f(32 - l)} 32Q32 ${f(32 + w * 1.9)} ${f(32 + l)} 32Z`;
  return G(
    P(d(long, wide), c) +
      P(d(long - 4, wide - 2.6), K.woodD) +
      clip(d(long - 4, wide - 2.6), S("M22 0V64M42 0V64", K.woodL, 4) + S("M0 32H64", K.wood, 1.6)),
    "rotate(-24 32 32)",
  );
};
export const sail = (len: number, wide = 0) =>
  wide
    ? deck_(27, wide, true, H.blue)
    : P(`M31 7V44H${f(31 - len * 0.72)}Q27 28 31 7Z`, "#fff5e0") +
      P(`M34 12L${f(34 + len * 0.62)} 44H34Z`, H.red) +
      S("M32.500 5V48", K.woodD, 2.4) +
      P(
        `M${f(32 - len)} 45H${f(32 + len * 1.1)}Q${f(32 + len)} 55 ${f(32 + len * 0.6)} 57H${f(32 - len * 0.8)}Z`,
        H.blue,
      ) +
      S(`M${f(32 - len)} 46H${f(32 + len * 1.08)}`, K.woodL, 2.6);

/* ---------- 旋转木马 ---------- */
export const carousel = (o: { r?: number; h?: number; go?: number; n?: number } = {}): Parts => {
  const { r = 23, h = 24, go = 0, n = 4 } = o,
    y = 52 - h,
    d = `M${f(32 - r)} ${f(y)}L32 ${f(y - 15)}L${f(32 + r)} ${f(y)}Z`,
    /* 数个数的时候，正在长出来的那个小一点 */
    seats = Array.from({ length: Math.ceil(n) }, (_, k) => {
      const a = ((k + 0.5) / Math.max(1, n)) * Math.PI * 2 + go * Math.PI * 2;
      return { x: Math.sin(a) * r * 0.72, z: Math.cos(a), g: Math.min(1, n - k) };
    }).sort((a, b) => a.z - b.z);
  return [
    ["base", O(32, 55, r + 1.5, K.woodD, 5.4) + O(32, 53, r + 1.5, K.woodL, 5)],
    ["post", B(29, y, 6, h, 1, "#f7ecd6") + B(32.6, y, 2.4, h, 0.8, H.goldL)],
    [
      "seat",
      seats
        .map(({ x, z, g }) => {
          const c = z > 0 ? "#fff3dd" : "#dfcfb6",
            yy = y + h * 0.56 + z * 2;
          return (
            S(`M${f(32 + x)} ${f(y)}V${f(52 + z * 2)}`, H.goldD, 1.6) +
            G(
              O(0, 0, 5, c, 3) +
                S("M3.400-1L6-5.500L8.400-4.600M-3 1.500L-4.600 6M2.500 2L4.500 6", c, 2.2) +
                S("M-1-2.600H2", H.red, 2.4),
              `translate(${f(32 + x)} ${f(yy)}) scale(${f(g)})`,
            )
          );
        })
        .join(""),
    ],
    [
      "roof",
      P(d, "#fff3dd") +
        clip(
          d,
          [-3, -1, 1, 3]
            .map((k) =>
              pg(
                [
                  [32, y - 16],
                  [32 + (k - 0.5) * r * 0.29, y + 1],
                  [32 + (k + 0.5) * r * 0.29, y + 1],
                ],
                H.red,
                0.4,
              ),
            )
            .join(""),
        ) +
        many(6, (k) => O(32 - r + (r / 6) * (k * 2 + 1), y + 0.6, r / 6, k % 2 ? H.gold : H.redL, 3.4)) +
        O(32, y - 15.5, 2.6, H.gold),
    ],
  ];
};

/* ---------- 吊椅 ---------- */
export const chair = (o: { h?: number; s?: number } = {}): Parts => {
  const { h = 48, s = 1 } = o,
    y = 58 - h;
  return [
    [
      "stand",
      O(32, 57, 15, K.woodD, 3) +
        O(32, 56.4, 12, "#cfe5df", 1.7) +
        S(`M47 56Q55 ${f(y + 18)} 48 ${f(y + 7)}Q42 ${f(y)} 32 ${f(y + 2)}`, K.wood, 3.4),
    ],
    [
      "seat",
      G(
        S(`M0-20V-14`, H.ropeD, 2) +
          O(0, 0, 13, "#c98f58", 15.5) +
          O(0, 1.6, 9.4, "#8a5c3f", 11) +
          many(5, (i) => S(`M${f(-11 + i * 1.2)} ${f(-9 + i * 5)}q4-3 7-1`, "#eebf86", 1.4)) +
          O(0, 7.6, 8.6, H.red, 4) +
          O(0, 0.6, 6, "#fff1dc", 5),
        `translate(32 ${f(y + 24 * s)}) scale(${f(s)})`,
      ),
    ],
  ];
};

/* ---------- 晾鱼架、渔网架 ---------- */
export const herring = (x: number, y: number, s: number, c: string) =>
  G(
    P("M-3-6L0-3L3-6L2-2Q5 5 0 11Q-5 5-2-2Z", c) + P("M0-2Q5 5 0 11Z", mix(c, "#fff6e4", 0.55)),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const fishRack = (
  o: { w?: number; h?: number; tiers?: number; n?: number; s?: number } = {},
): Parts => {
  const { w = 24, h = 42, tiers = 1, n = 4, s = 1 } = o,
    y = 57 - h,
    bars = Math.ceil(tiers);
  return [
    ["post", stick(32 - w - 2, 58, 32 - w + 3, y - 4, 3) + stick(32 + w + 2, 58, 32 + w - 3, y - 4, 3)],
    [
      "bar",
      many(tiers, (k, _, g) =>
        G(stick(32 - w - 4, y + (k * h) / (bars + 0.35), 32 + w + 4, y + (k * h) / (bars + 0.35), 3), "", g),
      ),
    ],
    [
      "fish",
      many(tiers, (k, _, g) =>
        many(n, (i, __, e) =>
          herring(
            32 - w * 0.86 + (w * 1.72 * (i + 0.5)) / Math.max(1, Math.ceil(n)),
            y + 9 * s + (k * h) / (bars + 0.35),
            s * g * e * Math.min(1.15, 5.4 / Math.max(4, n)),
            i % 2 ? "#d98f6e" : "#7f9fb4",
          ),
        ),
      ),
    ],
  ];
};
export const netting = (o: { w?: number; h?: number; mesh?: number; floats?: number } = {}): Parts => {
  const { w = 23, h = 42, mesh = 6, floats = 4 } = o,
    y = 57 - h,
    d = `M${f(32 - w)} ${f(y)}H${f(32 + w)}L${f(32 + w - 2)} ${f(y + h * 0.72)}Q32 ${f(y + h * 0.86)} ${f(32 - w + 2)} ${f(y + h * 0.72)}Z`,
    gap = (w * 2) / mesh;
  return [
    [
      "post",
      stick(32 - w - 3, 58, 32 - w - 1, y - 5, 3) +
        stick(32 + w + 3, 58, 32 + w + 1, y - 5, 3) +
        stick(32 - w - 5, y, 32 + w + 5, y, 3),
    ],
    [
      "net",
      clip(
        d,
        Array.from({ length: Math.ceil(mesh) * 2 + 8 }, (_, i) => 32 + (i - Math.ceil(mesh) - 4) * gap)
          .map((x) => S(`M${f(x)} ${f(y)}l${f(h)} ${f(h)}M${f(x)} ${f(y)}l${f(-h)} ${f(h)}`, "#c9ad77", 1.5))
          .join(""),
      ) + S(d, "#b8965d", 1.8),
    ],
    [
      "float",
      many(floats, (i, _, g) =>
        O(
          32 - w + 3 + ((w * 2 - 6) * (i + 0.5)) / Math.ceil(Math.max(1, floats)),
          y + h * 0.76,
          3.6 * g,
          i % 2 ? H.gold : H.red,
        ),
      ),
    ],
  ];
};

/* ---------- 救生员高椅 ---------- */
export const lookout = (o: { h?: number; w?: number; rungs?: number } = {}): Parts => {
  const { h = 30, w = 9, rungs = 4 } = o,
    y = 58 - h,
    c = "#f7ecd8",
    d = "#d6c3a4";
  return [
    [
      "brolly",
      y > 12
        ? S(`M${f(32 + w * 0.5)} ${f(y)}V${f(y - 17)}`, K.woodD, 1.8) +
          P(
            `M${f(32 + w * 0.5 - 15)} ${f(y - 11)}Q${f(32 + w * 0.5)} ${f(y - 27)} ${f(32 + w * 0.5 + 15)} ${f(y - 11)}Z`,
            H.red,
          ) +
          P(
            `M${f(32 + w * 0.5 - 5)} ${f(y - 11)}Q${f(32 + w * 0.5)} ${f(y - 23)} ${f(32 + w * 0.5 + 5)} ${f(y - 11)}Z`,
            "#fff3e0",
          )
        : "",
    ],
    [
      "leg",
      S(`M${f(32 - w)} ${f(y - 8)}L${f(32 - w - 4)} 58M${f(32 + w)} ${f(y - 8)}L${f(32 + w + 4)} 58`, d, 3.6),
    ],
    [
      "rung",
      many(rungs, (i, _, g) =>
        S(
          `M${f(32 - w - 2.4)} ${f(L(56, y + 2, (i + 0.8) / (Math.ceil(rungs) + 0.4)))}H${f(32 + w + 2.4)}`,
          c,
          2.8 * g,
        ),
      ),
    ],
    ["seat", B(32 - w - 3, y - 1.6, w * 2 + 6, 4, 1.4, c) + B(32 - w, y - 10, w * 2, 3.6, 1.2, H.red)],
  ];
};

/* ---------- 温床、堆肥箱 ---------- */
export const coldFrame = (
  o: { w?: number; d?: number; h?: number; tilt?: number; panes?: number } = {},
): Parts => {
  const { w = 40, d = 14, h = 11, tilt = 8, panes = 2 } = o,
    x = 32 - (w + d * 0.5) / 2,
    y = 54 - h,
    A: Pt = [x, y],
    E: Pt = [x + w, y],
    C2: Pt = [x + w + d * 0.5, y - d * 0.62 - tilt],
    D: Pt = [x + d * 0.5, y - d * 0.62 - tilt],
    at = (u: number, v: number): Pt => [
      L(L(A[0], E[0], u), L(D[0], C2[0], u), v),
      L(L(A[1], E[1], u), L(D[1], C2[1], u), v),
    ];
  return [
    [
      "box",
      pg([E, C2, [C2[0], 54 - d * 0.62], [x + w, 54]], K.woodD, 1) +
        pg([A, E, [x + w, 54], [x, 54]], K.wood, 1) +
        S(`M${f(x)} ${f(54 - h * 0.5)}H${f(x + w)}`, K.woodD, 1.4),
    ],
    [
      "glass",
      pg([A, E, C2, D], "#f7ecd8", 2.6) +
        many(panes, (i, _, g) => {
          const m = Math.ceil(panes),
            [a, b] = [(i + 0.09) / m, (i + 0.09 + 0.82 * g) / m];
          return (
            pg([at(a, 0.1), at(b, 0.1), at(b, 0.9), at(a, 0.9)], GLASS, 0.6) +
            pg(
              [
                at(L(a, b, 0.2), 0.12),
                at(L(a, b, 0.4), 0.12),
                at(L(a, b, 0.62), 0.88),
                at(L(a, b, 0.42), 0.88),
              ],
              "#f1fbf8",
              0.4,
            ) +
            G(bush(L(at(a, 0.2)[0], at(b, 0.2)[0], 0.5), at(0.5, 0.2)[1], Math.min(5, w / m / 5)), "", 0.55)
          );
        }),
    ],
  ];
};
export const compost = (o: { bays?: number; w?: number; h?: number; full?: number } = {}): Parts => {
  const { bays = 1, w = 34, h = 28, full = 0.8 } = o,
    y = 57 - h,
    each = w,
    all = each * bays,
    x = 32 - all / 2;
  return [
    [
      "heap",
      many(
        bays,
        (i, _, g) =>
          P(
            `M${f(x + each * i + 1)} 56V${f(57 - h * full * 0.72)}Q${f(x + each * (i + 0.5))} ${f(57 - h * full * 1.25)} ${f(x + each * (i + 1) - 1)} ${f(57 - h * full * 0.72)}V56Z`,
            EARTH,
            g,
          ) +
          G(
            O(x + each * (i + 0.36), 57 - h * full * 0.92, 2.8, "#9cc56a", 1.7) +
              O(x + each * (i + 0.64), 57 - h * full * 0.88, 2.8, "#e2a34c", 1.7),
            "",
            g,
          ),
      ),
    ],
    [
      "slat",
      many(4, (k) =>
        S(
          `M${f(x - 1)} ${f(y + 6 + (k * (h - 7)) / 3.2)}H${f(x + all + 1)}`,
          k % 2 ? K.woodL : K.wood,
          Math.max(2.6, h * 0.14),
        ),
      ),
    ],
    ["post", many(bays + 1, (i, _, g) => B(x + each * i - 2.2, y, 4.4, h + 1, 1.2, K.woodD, g))],
  ];
};

/* ---------- 天幕、木平台 ---------- */
export const canopy = (o: { w?: number; d?: number; h?: number; slack?: number } = {}): Parts => {
  const { w = 22, d = 9, h = 36, slack = 0.4 } = o,
    y = 56 - h,
    s = slack * 9;
  return [
    [
      "rope",
      S(`M${f(32 - w)} ${f(y)}L${f(32 - w - 8)} 57M${f(32 + w)} ${f(y)}L${f(32 + w + 8)} 57`, H.ropeD, 1.6),
    ],
    ["pole", stick(32 - w, 58, 32 - w, y - 3, 3) + stick(32 + w, 58, 32 + w, y - 3, 3)],
    [
      "cloth",
      P(
        `M${f(32 - w)} ${f(y)}Q32 ${f(y + s)} ${f(32 + w)} ${f(y)}L${f(32 + w - 4)} ${f(y + d)}Q32 ${f(y + d * 0.55 + s)} ${f(32 - w + 4)} ${f(y + d)}Z`,
        "#e9c98f",
      ) +
        P(
          `M${f(32 - w)} ${f(y)}Q32 ${f(y + s)} ${f(32 + w)} ${f(y)}L${f(32 + w - 1)} ${f(y + d * 0.3)}Q32 ${f(y + d * 0.2 + s)} ${f(32 - w + 1)} ${f(y + d * 0.3)}Z`,
          "#f8e3b6",
        ),
    ],
    ["under", B(25, 49, 14, 2.8, 1, K.woodL) + S("M27 51V57M37 51V57", K.woodD, 2.2)],
  ];
};
export const platform = (
  o: { w?: number; d?: number; h?: number; n?: number; step?: number } = {},
): Parts => {
  const { w = 40, d = 22, h = 8, n = 6, step = 1 } = o,
    x = 32 - (w + d * 0.5) / 2,
    y = 52 - h,
    v = d * 0.72;
  return [
    ["leg", [0.06, 0.5, 0.94].map((t) => B(x + w * t - 2, y, 4, h + 3, 1, K.woodD)).join("")],
    [
      "top",
      many(n, (i, _, g) => {
        const m = Math.ceil(n),
          [a, b] = [i / m, (i + 0.86 * g) / m];
        return pg(
          [
            [x + d * 0.5 * a, y - v * a],
            [x + w + d * 0.5 * a, y - v * a],
            [x + w + d * 0.5 * b, y - v * b],
            [x + d * 0.5 * b, y - v * b],
          ],
          i % 2 ? K.wood : K.woodL,
          0.5,
        );
      }) + B(x, y, w, 3.2, 0.8, K.woodD),
    ],
    [
      "step",
      step < 0
        ? ""
        : on(
            step,
            B(x + w * 0.3, y + h * 0.5 + 1, w * 0.4, 3, 1, K.woodL) +
              B(x + w * 0.34, y + h * 0.5 + 4, 3, 5, 0.6, K.woodD) +
              B(x + w * 0.62, y + h * 0.5 + 4, 3, 5, 0.6, K.woodD),
          ),
    ],
  ];
};

/* ---------- 烧烤架、陶窑 ---------- */
export const barbecue = (o: { h?: number; r?: number; lit?: number } = {}): Parts => {
  const { h = 26, r = 16, lit = 0.6 } = o,
    y = 57 - h;
  return [
    [
      "leg",
      S(
        `M${f(32 - r * 0.6)} ${f(y + r * 0.5)}L${f(32 - r * 0.85)} 58M${f(32 + r * 0.6)} ${f(y + r * 0.5)}L${f(32 + r * 0.85)} 58`,
        H.slate,
        2.8,
      ),
    ],
    ["fire", G(fire(32, y - 1, r / 13), "", Math.max(0, lit))],
    [
      "bowl",
      P(
        `M${f(32 - r)} ${f(y)}H${f(32 + r)}Q${f(32 + r * 0.9)} ${f(y + r * 0.86)} 32 ${f(y + r * 0.9)}Q${f(32 - r * 0.9)} ${f(y + r * 0.86)} ${f(32 - r)} ${f(y)}Z`,
        H.red,
      ) +
        P(
          `M32 ${f(y)}H${f(32 + r)}Q${f(32 + r * 0.9)} ${f(y + r * 0.86)} 32 ${f(y + r * 0.9)}Z`,
          H.redD,
          0.45,
        ) +
        B(32 - r - 1.5, y - 2, r * 2 + 3, 3.4, 1.6, H.slateL),
    ],
  ];
};
export const oven = (o: { r?: number; h?: number; lit?: number; pots?: number } = {}): Parts => {
  const { r = 20, h = 36, lit = 0.8, pots = 0 } = o,
    y = 57 - h,
    d = `M${f(32 - r)} 57Q${f(32 - r)} ${f(y)} 32 ${f(y)}Q${f(32 + r)} ${f(y)} ${f(32 + r)} 57Z`;
  return [
    ["stack", B(28.4, y - 7, 7.2, 10, 1, K.tileD) + B(27, y - 8, 10, 3.4, 1.2, K.tileL)],
    [
      "body",
      P(d, "#cf8d6c") +
        clip(
          d,
          many(6, (k) => S(`M0 ${f(y + 6 + k * 7)}H64`, "#e6b899", 1.2)) +
            many(20, (k) =>
              S(`M${f(8 + ((k * 13) % 50))} ${f(y + 6 + Math.floor(k / 4) * 7)}v7`, "#e6b899", 1.2),
            ) +
            P(`M32 0H64V64H32Z`, "#8a4f45", 0.12),
        ),
    ],
    [
      "door",
      P("M23.500 57V49a8.500 8.500 0 0 1 17 0V57Z", "#a8644e") +
        P("M26 57V50a6 6 0 0 1 12 0V57Z", "#51393a") +
        G(
          P("M26 57V50a6 6 0 0 1 12 0V57Z", "#ee7a3b") + P("M29 57V52a3 3 0 0 1 6 0V57Z", "#ffd27a"),
          "",
          Math.max(0, lit),
        ),
    ],
    [
      "pot",
      many(pots, (i, _, g) => {
        const x = [10, 54, 17, 47, 7, 57, 13, 51][i],
          s = [0.95, 0.95, 0.75, 0.75, 0.65, 0.65, 0.6, 0.6][i] * g;
        return G(
          P("M-3-9H3Q7-4 4 0H-4Q-7-4-3-9Z", i % 2 ? H.teal : "#d08a5f") +
            B(-3.6, -10.4, 7.2, 2.4, 1, i % 2 ? H.tealL : "#eab592"),
          `translate(${x} 59) scale(${f(s)})`,
        );
      }),
    ],
  ];
};

export const camp: Rule[] = [
  [
    /台子多高/,
    sky((t) => measured(show(slide({ h: L(18, 44, t) }), "tower", "ladder"), 56 - L(18, 44, t))),
    /^slide$/,
  ],
  [/滑道多长/, sky((t) => show(slide({ len: L(18, 36, t) }), "chute")), /^slide$/],
  [/^多宽$/, grass((t) => slideWide(L(9, 25, t))), /^slide$/],
  [/^几级$/, sky((_t, v) => show(slide({ rungs: v, h: 40 }), "ladder")), /^slide$/],
  [/木头多粗/, sky((t) => show(slide({ thick: L(1.8, 6, t) }), "tower")), /^slide$/],
  [/台子有栏杆/, sky((t) => show(slide({ rail: t, h: 28 }), "rail")), /^slide$/],
  [/^多大$/, grass((t) => sandbox(L(13, 26, t), 3)), /^sandbox$/],
  [/木头多厚/, grass((t) => sandbox(20, L(1.6, 8, t))), /^sandbox$/],
  [/^多高$/, sky((t) => measured(castle(L(15, 42, t), 15), 56 - L(15, 42, t))), /^sandcastle$/],
  [/^多大$/, sky((t) => castle(28, L(9, 21, t))), /^sandcastle$/],
  [/^多宽$/, sky((t) => show(kennel({ w: L(10, 23, t) }), "wall", "door", "roof")), /^doghouse$/],
  [/^多深$/, sky((t) => show(kennel({ w: 12, d: L(2, 24, t), eave: 3 }), "side")), /^doghouse$/],
  [/墙多高/, sky((t) => show(kennel({ h: L(9, 30, t), rise: 12 }), "wall")), /^doghouse$/],
  [/屋顶多陡/, sky((t) => show(kennel({ rise: L(5, 30, t), h: 18 }), "roof")), /^doghouse$/],
  [/屋檐多宽/, sky((t) => show(kennel({ eave: L(0.6, 11, t) }), "roof")), /^doghouse$/],
  [
    /^多高$/,
    sky((t) => measured(show(pump({ h: L(22, 48, t) }), "body", "arm"), 56 - L(22, 48, t))),
    /^hand-pump$/,
  ],
  [/铁筒多粗/, sky((t) => show(pump({ fat: L(3, 9, t), h: 42 }), "body")), /^hand-pump$/],
  [/手柄多长/, sky((t) => show(pump({ arm: L(11, 31, t) }), "arm")), /^hand-pump$/],
  [/抬多高/, sky((t) => show(pump({ lift: L(-26, 34, t), h: 38 }), "arm")), /^hand-pump$/],
  [/^多长$/, lake((t) => deck_(L(15, 30, t), 7, false, "#d9ad74")), /^canoe$/],
  [/^多宽$/, lake((t) => deck_(27, L(4.6, 12, t), false, "#d9ad74")), /^canoe$/],
  [/^多长$/, air((t) => pool(54) + sail(L(13, 27, t))), /^sailboat$/],
  [/^多宽$/, lake((t) => sail(0, L(7, 17, t))), /^sailboat$/],
  [/台子多宽/, sky((t) => show(carousel({ r: L(13, 28, t) }), "base", "roof")), /^carousel$/],
  [
    /^多高$/,
    sky((t) => measured(show(carousel({ h: L(14, 32, t), r: 20 }), "post", "seat"), 37 - L(14, 32, t))),
    /^carousel$/,
  ],
  [/几个座/, sky((_t, v) => show(carousel({ n: v }), "seat")), /^carousel$/],
  [
    /转得多快/,
    sky((t) => show(carousel({ go: t * 0.5 }), "seat") + S("M9 60A25 5 0 0 0 55 60", H.gold, L(1.6, 3.4, t))),
    /^carousel$/,
  ],
  [
    /^多高$/,
    sky((t) => measured(show(chair({ h: L(34, 54, t), s: 0.86 }), "stand"), 58 - L(34, 54, t))),
    /^hanging-chair$/,
  ],
  [/椅子多大/, sky((t) => show(chair({ s: L(0.66, 1.12, t), h: 52 }), "seat")), /^hanging-chair$/],
  [/^多宽$/, sky((t) => show(fishRack({ w: L(12, 27, t) }), "post", "bar")), /^fish-rack$/],
  [
    /^多高$/,
    sky((t) => measured(show(fishRack({ h: L(24, 48, t), w: 20 }), "post"), 54 - L(24, 48, t))),
    /^fish-rack$/,
  ],
  [/几道横杆/, sky((_t, v) => show(fishRack({ tiers: v, s: 0.8 }), "bar")), /^fish-rack$/],
  [/一道挂几条/, sky((_t, v) => show(fishRack({ n: v }), "fish")), /^fish-rack$/],
  [/鱼多大/, sky((t) => show(fishRack({ s: L(0.7, 2, t), n: 3 }), "fish")), /^fish-rack$/],
  [/^多宽$/, sky((t) => show(netting({ w: L(11, 25, t) }), "post", "net")), /^net-rack$/],
  [
    /^多高$/,
    sky((t) => measured(show(netting({ h: L(24, 48, t), w: 19 }), "post"), 54 - L(24, 48, t))),
    /^net-rack$/,
  ],
  [/网眼多密/, sky((t) => show(netting({ mesh: L(3, 11, t) }), "net")), /^net-rack$/],
  [/几颗漂子/, sky((_t, v) => show(netting({ floats: v, mesh: 7 }), "float")), /^net-rack$/],
  [/座位多高/, sky((t) => show(lookout({ h: L(17, 42, t) }), "seat", "leg")), /^lifeguard-chair$/],
  [/^多宽$/, sky((t) => show(lookout({ w: L(6, 16, t) }), "seat")), /^lifeguard-chair$/],
  [/^几级$/, sky((_t, v) => show(lookout({ rungs: v, h: 38 }), "rung")), /^lifeguard-chair$/],
  [/^多宽$/, soil((t) => show(coldFrame({ w: L(24, 52, t) }), "box", "glass")), /^cold-frame$/],
  [/^多深$/, soil((t) => show(coldFrame({ d: L(7, 28, t) }), "glass")), /^cold-frame$/],
  [/^多高$/, soil((t) => show(coldFrame({ h: L(5, 26, t) }), "box")), /^cold-frame$/],
  [/盖子多斜/, soil((t) => show(coldFrame({ tilt: L(0, 20, t) }), "glass")), /^cold-frame$/],
  [/几扇玻璃/, soil((_t, v) => show(coldFrame({ panes: v, w: 46 }), "glass")), /^cold-frame$/],
  [/^几格$/, soil((_t, v) => show(compost({ bays: v, w: 18, h: 26 }), "post", "slat")), /^compost-bin$/],
  [/一格多宽/, soil((t) => show(compost({ w: L(20, 52, t) }), "slat", "post")), /^compost-bin$/],
  [/^多高$/, soil((t) => show(compost({ h: L(13, 44, t) }), "slat", "post")), /^compost-bin$/],
  [/堆多满/, soil((t) => show(compost({ full: L(0.3, 1.35, t) }), "heap")), /^compost-bin$/],
  [/^多宽$/, sky((t) => show(canopy({ w: L(11, 25, t) }), "cloth", "pole")), /^tarp$/],
  [/^多深$/, sky((t) => show(canopy({ d: L(5, 22, t), h: 40 }), "cloth")), /^tarp$/],
  [
    /^多高$/,
    sky((t) => measured(show(canopy({ h: L(20, 46, t), w: 19 }), "pole"), 54 - L(20, 46, t))),
    /^tarp$/,
  ],
  [/布多松/, sky((t) => show(canopy({ slack: L(0, 1.7, t), h: 42 }), "cloth")), /^tarp$/],
  [/^多宽$/, grass((t) => show(platform({ w: L(22, 50, t), d: 18 }), "top")), /^wood-deck$/],
  [/^多深$/, grass((t) => show(platform({ d: L(9, 38, t), w: 34 }), "top")), /^wood-deck$/],
  [/^多高$/, grass((t) => show(platform({ h: L(3, 22, t) }), "leg")), /^wood-deck$/],
  [/几块木板/, grass((t) => show(platform({ n: L(3, 12, t), d: 32, w: 38 }), "top")), /^wood-deck$/],
  [/有台阶/, grass((t) => show(platform({ step: t, h: 14 }), "step")), /^wood-deck$/],
  [/^多高$/, sky((t) => show(barbecue({ h: L(18, 42, t), r: 13 }), "leg")), /^grill$/],
  [/炉子多宽/, sky((t) => show(barbecue({ r: L(9, 24, t) }), "bowl")), /^grill$/],
  [/炭火烧着/, sky((t) => show(barbecue({ lit: L(0.12, 1, t), h: 24, r: 18 }), "fire")), /^grill$/],
  [/^多大$/, sky((t) => show(oven({ r: L(13, 28, t) }), "body", "door")), /^kiln$/],
  [/^多高$/, sky((t) => show(oven({ h: L(24, 47, t) }), "body", "stack")), /^kiln$/],
  [/窑火烧着/, sky((t) => show(oven({ lit: L(0.08, 1, t), r: 24 }), "door")), /^kiln$/],
  [/几件陶器/, sky((_t, v) => show(oven({ pots: v, r: 16 }), "pot")), /^kiln$/],
];
