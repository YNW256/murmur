/** 店铺、谷仓、天文台、南瓜屋这一批房子自己的小图，和各座房子身上添的东西（棚、灯、补丁、小气楼） */
import { B, C, G, L, O, P, S, clip, f, flower, inside, kinds, leaf, many, mix, zoom } from "./kit";
import {
  arch,
  beacon,
  belfry,
  cone,
  doorAt,
  lodge,
  market,
  masonry,
  nook,
  portal,
  rampart,
  shroom,
  treehouse,
  turret,
  well,
  windmill,
  windowAt,
  yurt,
} from "./knobs-build";
import * as p from "./parts";
import {
  H,
  dusk,
  loop,
  measured,
  mute,
  night,
  on,
  paper,
  pg,
  pumpkin,
  show,
  showStone,
  sky,
  stick,
  whole,
  type Parts,
  type Pick,
  type Pt,
  type Rule,
} from "./stage";

const { K } = p;
const line = (l: Pt[]) => `M${l.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
/** 一面放大了的灰泥墙，底下露一点石墙脚 */
const wallUp = (c: string = K.wall) =>
  inside(B(-2, 0, 68, 68, 0, c) + B(-2, 50, 68, 20, 0, mix(c, "#b99a68", 0.24), 0.5));
const potAt = (x: number, y: number, s: number, c = kinds.pink) =>
  G(
    many(5, (i) => leaf(0, -9, 9, 4, -90 + (i - 2) * 34, i % 2 ? C.grass : C.grassD, C.grassX, false)) +
      flower(-3, -17, 4.4, c) +
      flower(4, -14, 3.8, c) +
      P("M-6-9H6L4.500 0H-4.500Z", K.tile) +
      B(-6.8, -10.4, 13.6, 3, 1.2, K.tileL),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const clockAt = (x: number, y: number, r: number, turn = 0) =>
  O(x, y, r * 1.22, K.stone) +
  O(x, y, r, "#fff6e2") +
  many(12, (i) => {
    const a = (i / 12) * Math.PI * 2;
    return S(
      line([
        [x + Math.sin(a) * r * 0.76, y - Math.cos(a) * r * 0.76],
        [x + Math.sin(a) * r * 0.88, y - Math.cos(a) * r * 0.88],
      ]),
      K.woodD,
      i % 3 ? r * 0.06 : r * 0.1,
    );
  }) +
  S(
    line([
      [x, y],
      [x + Math.sin(turn) * r * 0.46, y - Math.cos(turn) * r * 0.46],
    ]),
    H.dark,
    r * 0.13,
  ) +
  S(
    line([
      [x, y],
      [x + Math.sin(turn * 12) * r * 0.7, y - Math.cos(turn * 12) * r * 0.7],
    ]),
    H.dark,
    r * 0.09,
  ) +
  O(x, y, r * 0.1, H.goldD);
const lampAt = (x: number, y: number, s: number, lit: number) =>
  G(
    (lit > 0 ? O(0, 0, 13, "#ffe9a8", 13, 0.42 * lit) : "") +
      S("M-9-13Q0-17 0-7", K.woodD, 2.2) +
      P("M-4-4.500H4L3 5H-3Z", mix("#cbbd96", "#ffd876", lit)) +
      P("M-6-4H6L2.500-8H-2.500Z", K.wood) +
      B(-4, 4.4, 8, 2.4, 1, K.woodD),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const board = (x: number, y: number, s: number) =>
  G(
    P("M-9 0L-6-24H7L11 0H8L5.500-20H-4.500L-6 0Z", K.woodD) +
      P("M-8-1L-5.500-23H6L8-1Z", K.wood) +
      P("M-6-4L-4-20.500H4.600L6.200-4Z", "#5f706c") +
      P("M-3-9H3.400L4-12.500H-3.400Z", "#fff1da") +
      S("M-1.500-15q1-1.400 0-2.800M1.500-15q1-1.400 0-2.800", "#fff1da", 0.9),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
const arrowVane = (x: number, y: number, s: number) =>
  G(
    S("M0 0V-15", K.iron, 1.8) +
      S("M-9-12H9", K.iron, 1.8) +
      P("M7-15.500L14-12L7-8.500Z", K.iron) +
      P("M-13-15.500L-7-13V-11L-13-8.500Z", K.iron),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );

/* ---------- 南瓜屋 ---------- */
const gourd = (
  o: {
    w?: number;
    h?: number;
    ribs?: number;
    deep?: number;
    stem?: number;
    kid?: number;
    leaf?: number;
    pipe?: number;
    win?: number;
  } = {},
): Parts => {
  const {
      w = 22,
      h = 38,
      ribs = 9,
      deep = 0.5,
      stem = 0.5,
      kid = -1,
      leaf: green = -1,
      pipe = -1,
      win = 0,
    } = o,
    y = 57,
    n = Math.max(4, Math.round(ribs)),
    top = y - h + 3;
  return [
    ["pipe", on(pipe, B(43, top - 13, 4, 18, 1, "#8f8c8b") + P(`M${40} ${f(top - 13)}h10l-5-4z`, "#a9a5a2"))],
    [
      "stem",
      S(
        `M32 ${f(top + 3)}Q33 ${f(top - L(2, 9, stem))} ${f(32 - L(3, 8, stem))} ${f(top - L(4, 15, stem))}`,
        "#8f9a62",
        5.4,
      ) +
        S(
          `M31 ${f(top + 1)}Q32 ${f(top - L(2, 8, stem))} ${f(31 - L(3, 7, stem))} ${f(top - L(4, 14, stem))}`,
          "#b9c184",
          1.6,
        ),
    ],
    [
      "skin",
      Array.from({ length: n }, (_, i) => i - (n - 1) / 2)
        .sort((a, b) => Math.abs(b) - Math.abs(a))
        .map((u) => {
          const k = u / ((n - 1) / 2 || 1);
          return O(
            32 + k * w * 0.8,
            y - h / 2 + 1,
            Math.max(4, (w * 1.9) / n),
            mix("#eda05a", "#c96f3a", Math.abs(k) * 0.55 + (k > 0 ? 0.14 : 0)),
            h / 2 - Math.abs(k) * h * 0.09,
          );
        })
        .join("") +
        many(n - 1, (i) => {
          const k = (i + 0.5 - (n - 1) / 2) / ((n - 1) / 2 || 1),
            x = 32 + k * w * 0.8;
          return S(
            `M${f(32 + k * w * 0.36)} ${f(top + 3)}Q${f(x + k * 3)} ${f(y - h / 2)} ${f(32 + k * w * 0.5)} ${f(y - 2)}`,
            "#a9532c",
            L(0.4, 3, deep),
            0.75,
          );
        }),
    ],
    [
      "win",
      many(win, (i, _, g) =>
        zoom(
          windowAt([48, 17, 40, 25][i], [y - h * 0.52, y - h * 0.62, y - h * 0.76, y - h * 0.8][i], 0.8, 1),
          g,
          [48, 17, 40, 25][i],
          y - h * 0.6,
        ),
      ),
    ],
    [
      "porch",
      pg(
        [
          [22, y + 1],
          [22, y - 14],
          [30, y - 22],
          [38, y - 14],
          [38, y + 1],
        ],
        K.wall,
        1,
      ) +
        S(`M20 ${y - 13}L30 ${y - 22}L40 ${y - 13}`, "#a98467", 4) +
        doorAt(30, y + 1, 9, 13),
    ],
    [
      "leaf",
      on(
        green,
        [
          [10, 56, -150],
          [14, 58, -110],
          [52, 57, -40],
          [56, 58, -75],
          [24, top + 6, -170],
          [38, top + 5, -20],
        ]
          .map(([x, q, a], i) => leaf(x, q, 14, 7, a, i % 2 ? C.grass : C.grassL, C.grassD))
          .join(""),
      ),
    ],
    ["kid", on(kid, G(pumpkin(0, 1), "translate(8 32) scale(.44)"))],
  ];
};
/* ---------- 靴子屋 ---------- */
const boot = (
  o: {
    w?: number;
    h?: number;
    foot?: number;
    toe?: number;
    cuff?: number;
    laces?: number;
    patch?: number;
    up?: number;
    win?: number;
  } = {},
): Parts => {
  const { w = 20, h = 34, foot = 15, toe = 18, cuff = 6, laces = 3, patch = -1, up = 14, win = 1 } = o,
    y = 56,
    x0 = 13,
    x1 = x0 + w,
    top = y - h,
    in0 = y - foot,
    body = `M${x0} ${f(top)}H${f(x1)}V${f(in0 - 3)}Q${f(x1 + toe * 0.3)} ${f(in0 - 2)} ${f(x1 + toe * 0.72)} ${f(in0 + 3)}Q${f(x1 + toe + 1)} ${f(in0 + 6)} ${f(x1 + toe)} ${y}H${x0 - 1}Q${x0 + 2} ${f(y - foot)} ${x0} ${f(top)}Z`;
  return [
    [
      "skin",
      P(body, "#bd8560") +
        clip(
          body,
          B(x0 - 4, y - 9, 70, 12, 0, "#8f5f45", 0.4) + S(`M${x0 + 3} ${f(top)}V${y}`, "#dba883", 3, 0.7),
        ),
    ],
    [
      "patch",
      on(
        patch,
        pg(
          [
            [x1 + 2, y - 11],
            [x1 + 9, y - 12],
            [x1 + 10, y - 5],
            [x1 + 3, y - 4],
          ],
          "#f2e2c8",
          0.6,
        ) +
          S(
            `M${x1 + 5.5} ${y - 13}v3M${x1 + 6} ${y - 6}v3M${x1} ${y - 7.5}h3M${x1 + 8} ${y - 8.5}h3`,
            "#7d4c36",
            1,
          ),
      ),
    ],
    [
      "win",
      many(win, (i, _, g) =>
        zoom(
          windowAt(
            [x1 + toe * 0.6, x0 + w * 0.6, x0 + w * 0.6][i],
            [y - foot * 0.42, top + h * 0.34, top + h * 0.34][i],
            0.62,
            1,
          ),
          g,
          x1,
          y,
        ),
      ),
    ],
    [
      "sole",
      B(x0 - 2.5, y - 1.5, w + toe + 5, 4.6, 2.2, "#6f5245") +
        B(x0 - 2.5, y - 2, w + toe + 5, 1.6, 0.8, "#d8b68a"),
    ],
    [
      "lace",
      many(laces, (i, _, g) => {
        const t = (i + 0.4) / Math.max(1, laces),
          ax = L(x1 + toe * 0.5, x1 - 1, t),
          ay = L(in0 + 1, top + cuff + 4, t ** 1.25);
        return G(
          S(
            `M${f(ax - 5)} ${f(ay - 1)}L${f(ax + 2)} ${f(ay + 1.4)}M${f(ax - 3)} ${f(ay + 2.5)}L${f(ax + 1)} ${f(ay - 2)}`,
            "#fff1da",
            1.9,
          ),
          "",
          g,
        );
      }) + S(`M${f(x1)} ${f(top + cuff + 3)}q5-5 7-1t-7 1q5 1 6 6`, "#fff1da", 1.7),
    ],
    ["door", doorAt(x0 + w * 0.36, y + 1.2, 9, 14)],
    [
      "cuff",
      B(x0 - 2.4, top - 1, w + 4.8, cuff, 2.4, "#fbf1e0") +
        B(x0 + w * 0.6, top - 1, w * 0.4 + 2.4, cuff, 2.4, "#e2d1b6", 0.6),
    ],
    ["roof", cone(x0 + w / 2, top, w / 2 + 6.5, up)],
  ];
};
/* ---------- 天文台 ---------- */
const dome = (
  o: {
    w?: number;
    h?: number;
    slit?: number;
    turn?: number;
    scope?: number;
    ring?: number;
    home?: number;
    win?: number;
  } = {},
): Parts => {
  const { w = 17, h = 19, slit = 4, turn = 0.2, scope = 6, ring = -1, home = -1, win = 1 } = o,
    y = 57,
    top = y - h,
    x = 32 + (home > -1 ? 6 : 0),
    d = `M${f(x - w)} ${f(top)}A${f(w)} ${f(w)} 0 0 1 ${f(x + w)} ${f(top)}Z`,
    cx = x + Math.sin(turn) * w * 0.86,
    sw = slit * Math.max(0.22, Math.cos(turn));
  return [
    [
      "home",
      on(
        home,
        pg(
          [
            [4, y],
            [4, y - 11],
            [22, y - 11],
            [22, y],
          ],
          K.wallD,
          1,
        ) +
          pg(
            [
              [2, y - 10],
              [7, y - 18],
              [22, y - 18],
              [22, y - 10],
            ],
            K.tile,
            1.4,
          ) +
          windowAt(12, y - 5, 0.55),
      ),
    ],
    [
      "wall",
      B(x - w + 1, top, w * 2 - 2, h + 1, 1, K.wall) +
        B(x + w * 0.35, top, w * 0.65 - 1, h + 1, 1, K.wallD, 0.8) +
        masonryBand(x - w + 0.4, y - 4, w * 2 - 0.8, 5),
    ],
    [
      "win",
      many(win, (i, _, g) =>
        zoom(windowAt(x + [w * 0.62, -w * 0.66, w * 0.18][i], top + h * 0.42, 0.6, 2), g, x, top + h * 0.4),
      ),
    ],
    ["door", doorAt(x - 1, y + 1, 9, Math.min(13, h * 0.74))],
    [
      "dome",
      P(d, "#8fb3a6") +
        clip(
          d,
          P(
            `M${f(x + w * 0.3)} ${f(top - w)}Q${f(x + w * 0.9)} ${f(top - w * 0.5)} ${f(x + w * 0.7)} ${f(top + 2)}H${f(x + w + 4)}V${f(top - w)}Z`,
            "#6f978c",
            0.8,
          ) +
            S(
              `M${f(x - w * 0.72)} ${f(top - 1)}Q${f(x - w * 0.7)} ${f(top - w * 0.6)} ${f(x - w * 0.3)} ${f(top - w * 0.86)}`,
              "#c3dbcf",
              2.2,
            ),
        ) +
        B(x - w - 1.4, top - 1.6, w * 2 + 2.8, 3.4, 1.6, "#cfe0d6"),
    ],
    [
      "slit",
      clip(
        d,
        P(
          `M${f(cx - sw)} ${f(top - 3)}Q${f(cx - sw)} ${f(top - w * 0.8)} ${f(x + (cx - x) * 0.3 - sw * 0.5)} ${f(top - w - 2)}H${f(x + (cx - x) * 0.3 + sw * 0.5)}Q${f(cx + sw)} ${f(top - w * 0.8)} ${f(cx + sw)} ${f(top - 3)}Z`,
          "#46567a",
        ) +
          S(
            `M${f(cx - sw)} ${f(top - 3)}Q${f(cx - sw)} ${f(top - w * 0.8)} ${f(x + (cx - x) * 0.3 - sw * 0.5)} ${f(top - w - 2)}M${f(cx + sw)} ${f(top - 3)}Q${f(cx + sw)} ${f(top - w * 0.8)} ${f(x + (cx - x) * 0.3 + sw * 0.5)} ${f(top - w - 2)}`,
            "#e4efe7",
            1.6,
          ),
      ),
    ],
    [
      "scope",
      S(
        line([
          [cx, top - w * 0.36],
          [cx + Math.sin(turn + 0.2) * (6 + scope), top - w * 0.42 - (5 + scope)],
        ]),
        "#f1e4cf",
        5,
      ) +
        S(
          line([
            [cx + Math.sin(turn + 0.2) * (5 + scope), top - w * 0.42 - (4 + scope)],
            [cx + Math.sin(turn + 0.2) * (6.6 + scope), top - w * 0.42 - (5.8 + scope)],
          ]),
          H.gold,
          6.4,
        ),
    ],
    [
      "ring",
      on(
        ring,
        B(x - w - 5, top + 1.6, w * 2 + 10, 3, 1.4, K.wood) +
          S(`M${f(x - w - 4)} ${f(top - 5)}H${f(x + w + 4)}`, K.wood, 1.8) +
          many(8, (_, k) => S(`M${f(L(x - w - 4, x + w + 4, k))} ${f(top - 5)}V${f(top + 2)}`, K.wood, 1.5)),
      ),
    ],
  ];
};
const masonryBand = (x: number, y: number, w: number, h: number) =>
  masonry(`M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`, x, y, w, h, 7, 5);
/* ---------- 瞭望塔 ---------- */
const watch = (
  o: {
    legs?: number;
    w?: number;
    spread?: number;
    room?: number;
    flag?: number;
    lamp?: number;
    up?: number;
  } = {},
): Parts => {
  const { legs = 26, w = 11, spread = 4, room = 9, flag = -1, lamp = -1, up = 9 } = o,
    y = 58,
    d = y - legs,
    e = d - room;
  return [
    [
      "leg",
      many(2, (i) => {
        const s = i ? 1 : -1;
        return S(
          line([
            [32 + s * (w - 1.5), d],
            [32 + s * (w - 1.5 + spread), y],
          ]),
          K.wood,
          3,
        );
      }) +
        S(
          line([
            [32 - w, d + legs * 0.2],
            [32 + w + spread * 0.7, d + legs * 0.78],
          ]),
          K.woodD,
          1.7,
        ) +
        S(
          line([
            [32 + w, d + legs * 0.2],
            [32 - w - spread * 0.7, d + legs * 0.78],
          ]),
          K.woodD,
          1.7,
        ),
    ],
    [
      "ladder",
      S(
        line([
          [30, d],
          [26, y],
        ]),
        K.woodL,
        1.5,
      ) +
        S(
          line([
            [35, d],
            [31, y],
          ]),
          K.woodL,
          1.5,
        ) +
        many(Math.round(legs / 5), (_, k) =>
          S(
            line([
              [L(30, 26.5, k), L(d + 2, y - 2, k)],
              [L(35, 31.5, k), L(d + 2, y - 2, k)],
            ]),
            K.woodL,
            1.5,
          ),
        ),
    ],
    [
      "room",
      many(2, (i) =>
        S(
          line([
            [32 + (i ? 1 : -1) * (w - 1), d],
            [32 + (i ? 1 : -1) * (w - 1), e],
          ]),
          K.woodD,
          2.2,
        ),
      ),
    ],
    [
      "deck",
      B(32 - w - 2, d - 1, w * 2 + 4, 3.2, 1.2, K.wood) +
        S(`M${f(32 - w)} ${f(d - 6)}H${f(32 + w)}`, K.wood, 1.7) +
        many(6, (_, k) => S(`M${f(L(32 - w + 1, 32 + w - 1, k))} ${f(d - 6)}V${f(d - 1)}`, K.wood, 1.3)),
    ],
    ["lamp", lamp < -0.5 ? "" : on(lamp, O(32, e + 5, 8, "#ffe9a8", 8, 0.5) + O(32, e + 5, 2.8, K.glow))],
    [
      "roof",
      P(
        `M${f(32 - w - 5)} ${f(e + 1)}Q32 ${f(e + 4)} ${f(32 + w + 5)} ${f(e + 1)}L32 ${f(e - up)}Z`,
        "#a98467",
      ) +
        P(
          `M32 ${f(e + 2.5)}Q${f(32 + w)} ${f(e + 2)} ${f(32 + w + 5)} ${f(e + 1)}L32 ${f(e - up)}Z`,
          "#83634c",
        ) +
        O(32, e - up, 1.6, K.woodL),
    ],
    [
      "flag",
      flag < -0.5
        ? ""
        : on(flag, S(`M32 ${f(e - up)}v-9`, K.woodD, 1.5) + P(`M32.500 ${f(e - up - 9)}l9 3l-9 3Z`, H.red)),
    ],
  ];
};
/* ---------- 圆筒谷仓 ---------- */
const tank = (x: number, r: number, h: number, hoops: number, bulge: number, ladder = true) => {
  const y = 58,
    t = y - h;
  return (
    B(x - r, t, r * 2, h, 1.4, "#c99a72") +
    many(Math.round(r / 2), (_, k) =>
      S(`M${f(L(x - r + 2, x + r - 2, k))} ${f(t + 1)}V${y - 1}`, "#a97a55", 0.9),
    ) +
    B(x + r * 0.4, t, r * 0.6, h, 1.4, "#8f6547", 0.4) +
    many(hoops, (i, _, g) =>
      S(`M${f(x - r)} ${f(t + (h * (i + 0.6)) / Math.max(1, hoops))}H${f(x + r)}`, "#8f8a88", 2 * g),
    ) +
    P(
      `M${f(x - r - 1.5)} ${f(t + 0.5)}Q${f(x - r)} ${f(t - r * bulge * 1.3)} ${f(x)} ${f(t - r * bulge * 1.3)}Q${f(x + r)} ${f(t - r * bulge * 1.3)} ${f(x + r + 1.5)} ${f(t + 0.5)}Z`,
      "#b3bec0",
    ) +
    P(
      `M${f(x + r * 0.2)} ${f(t - r * bulge * 1.28)}Q${f(x + r)} ${f(t - r * bulge * 1.2)} ${f(x + r + 1.5)} ${f(t + 0.5)}H${f(x + r * 0.5)}Z`,
      "#8f9da2",
      0.8,
    ) +
    B(x - 2, t - r * bulge * 1.3 - 2, 4, 3, 1, "#cfd7d8") +
    (ladder
      ? S(
          `M${f(x + r * 0.3)} ${f(t + 3)}V${y - 8}M${f(x + r * 0.3 + 4)} ${f(t + 3)}V${y - 8}`,
          K.woodD,
          1.3,
        ) + many(Math.round(h / 5) - 2, (i) => S(`M${f(x + r * 0.3)} ${f(t + 6 + i * 5)}h4`, K.woodD, 1.2))
      : "")
  );
};
const silo = (
  o: {
    w?: number;
    h?: number;
    hoops?: number;
    bulge?: number;
    step?: number;
    vane?: number;
    bales?: number;
  } = {},
): Parts => {
  const { w = 11, h = 36, hoops = 4, bulge = 0.8, step = -1, vane = -1, bales = -1 } = o,
    x = step > -1 ? 25 : 32;
  return [
    ["small", step < 0 ? "" : tank(46, 8.5, Math.max(8, h * step), Math.max(1, hoops * step), bulge, false)],
    ["vane", vane < -0.5 ? "" : on(vane, arrowVane(x, 58 - h - w * bulge * 1.3, 0.62))],
    ["big", tank(x, w, h, hoops, bulge)],
    [
      "door",
      B(x - w * 0.5 - 4, 44, 9, 14, 0.8, "#ecd2ac") +
        B(x - w * 0.5 - 2.6, 45.5, 6.2, 12.5, 0.6, "#b3664f") +
        S(`M${f(x - w * 0.5 - 2)} 57L${f(x - w * 0.5 + 3)} 46.500`, "#ecd2ac", 1.3),
    ],
    [
      "bales",
      bales < -0.5
        ? ""
        : on(
            bales,
            [
              [44, 51],
              [53, 51],
              [48.5, 44],
            ]
              .map(
                ([a, b]) => B(a, b, 9, 7, 1.4, H.straw) + S(`M${a + 3} ${b}v7M${a + 6} ${b}v7`, H.strawD, 1),
              )
              .join(""),
          ),
    ],
  ];
};
/* ---------- 神殿 ---------- */
const temple = (
  o: {
    w?: number;
    h?: number;
    r?: number;
    steps?: number;
    ruin?: number;
    beam?: number;
    gable?: number;
    wall?: number;
    ivy?: number;
    d?: number;
  } = {},
): Parts => {
  const {
      w = 44,
      h = 26,
      r = 2.6,
      steps = 2,
      ruin = 0.4,
      beam = 1,
      gable = -1,
      wall = -1,
      ivy = 0,
      d = 0,
    } = o,
    s0 = 57,
    top = s0 - steps * 4,
    n = 4,
    X = (i: number) => 32 - w / 2 + 6 + ((w - 12) * i) / (n - 1),
    /* 从右往左塌 */
    left = (i: number) => Math.max(0.16, Math.min(1, 1 + (1 - ruin) * 2.6 - (i / (n - 1)) * 2 - 0.9)),
    col = (i: number, x: number, q: number, c = "#cdb994") => {
      const k = left(i),
        t = top - h * k * q;
      return (
        B(x - r * 1.35, top - 2.4, r * 2.7, 2.6, 0.6, "#dccba9") +
        B(x - r, t, r * 2, top - t - 1, 0.6, c) +
        S(
          `M${f(x - r * 0.35)} ${f(t + 1)}V${f(top - 3)}M${f(x + r * 0.35)} ${f(t + 1)}V${f(top - 3)}`,
          "#a08c69",
          r * 0.24,
        ) +
        (k > 0.99
          ? B(x - r * 1.45, t - 2, r * 2.9, 2.8, 0.6, "#dccba9")
          : P(
              `M${f(x - r)} ${f(t + 0.5)}L${f(x - r * 0.3)} ${f(t - 2.5)}L${f(x + r * 0.3)} ${f(t - 0.6)}L${f(x + r)} ${f(t - 1.6)}V${f(t + 1)}Z`,
              c,
            ))
      );
    },
    whole2 = Array.from({ length: n }, (_, i) => i).filter((i) => left(i) > 0.99);
  return [
    ["back", d ? many(d * 3, (i) => G(col(i, X(i) + 7, 0.86, "#ab9873"), "translate(3 -5)", 0.9)) : ""],
    [
      "wall",
      wall < -0.5
        ? ""
        : on(
            wall,
            many(4, (j) =>
              B(
                32 - w / 2 + 6,
                top - 6 - j * 5,
                (w - 12) * (0.86 - j * 0.2),
                4.4,
                0.6,
                j % 2 ? "#bca986" : "#ad9a76",
              ),
            ),
          ),
    ],
    [
      "step",
      many(steps, (i, _, g) => {
        const y = s0 - (i + 1) * 4,
          q = w / 2 + (steps - i) * 2.6;
        return G(B(32 - q, y, q * 2, 4.2, 0.8, "#bca681") + B(32 - q, y, q * 2, 1.4, 0.7, "#e8d9ba"), "", g);
      }),
    ],
    ["col", many(n, (i) => col(i, X(i), 1))],
    [
      "beam",
      on(
        beam,
        whole2.length > 1
          ? B(
              X(0) - r * 1.8,
              top - h - 6.4,
              X(whole2[whole2.length - 1]) - X(0) + r * 3.6,
              4.8,
              0.8,
              "#cdb994",
            ) +
              B(
                X(0) - r * 2.1,
                top - h - 8,
                X(whole2[whole2.length - 1]) - X(0) + r * 4.2,
                2.2,
                0.8,
                "#e8d9ba",
              )
          : "",
      ),
    ],
    [
      "gable",
      gable < -0.5
        ? ""
        : on(
            gable,
            pg(
              [
                [X(0) - r * 1.6, top - h - 9],
                [X(1) + 5, top - h - 9],
                [X(1) + 6, top - h - 13],
                [X(1) + 1, top - h - 14.5],
                [X(1) - 1, top - h - 18],
              ],
              "#d6c39d",
              1,
            ),
          ),
    ],
    [
      "ivy",
      many(ivy, (i, _, g) =>
        many(6, (j) =>
          leaf(
            X(i) + (j % 2 ? 2 : -2),
            top - 2 - j * h * 0.13,
            7 * g,
            3.4 * g,
            j % 2 ? -30 : -150,
            j % 3 ? C.grass : C.grassD,
            C.grassX,
            false,
          ),
        ),
      ),
    ],
  ];
};
/* ---------- 八角亭 ---------- */
const octa = (
  o: {
    w?: number;
    post?: number;
    base?: number;
    fat?: number;
    over?: number;
    curl?: number;
    up?: number;
    two?: number;
    rail?: number;
    through?: number;
    table?: number;
    lamp?: number;
  } = {},
): Parts => {
  const {
      w = 17,
      post = 17,
      base = 5,
      fat = 2.4,
      over = 6,
      curl = 4,
      up = 14,
      two = -1,
      rail = 1,
      through = -1,
      table = -1,
      lamp = -1,
    } = o,
    y = 58,
    fl = y - base,
    e = fl - post,
    xs = [-1, -0.42, 0.42, 1],
    roof = (cx: number, q: number, r: number, u: number, k: number) =>
      P(
        `M${f(cx - r)} ${f(q - k)}Q${f(cx - r * 0.7)} ${f(q + 2)} ${f(cx)} ${f(q + 2.5)}Q${f(cx + r * 0.7)} ${f(q + 2)} ${f(cx + r)} ${f(q - k)}Q${f(cx + r * 0.3)} ${f(q - u * 0.36)} ${f(cx)} ${f(q - u)}Q${f(cx - r * 0.3)} ${f(q - u * 0.36)} ${f(cx - r)} ${f(q - k)}Z`,
        H.slate,
      ) +
      P(
        `M${f(cx + r * 0.22)} ${f(q + 2.4)}Q${f(cx + r * 0.7)} ${f(q + 2)} ${f(cx + r)} ${f(q - k)}Q${f(cx + r * 0.3)} ${f(q - u * 0.36)} ${f(cx)} ${f(q - u)}Q${f(cx + r * 0.1)} ${f(q - u * 0.4)} ${f(cx + r * 0.22)} ${f(q + 2.4)}Z`,
        H.slateD,
        0.85,
      ) +
      S(
        `M${f(cx)} ${f(q - u)}Q${f(cx - r * 0.12)} ${f(q - u * 0.4)} ${f(cx - r * 0.3)} ${f(q + 2)}M${f(cx)} ${f(q - u)}Q${f(cx - r * 0.3)} ${f(q - u * 0.36)} ${f(cx - r)} ${f(q - k)}M${f(cx)} ${f(q - u)}Q${f(cx + r * 0.3)} ${f(q - u * 0.36)} ${f(cx + r)} ${f(q - k)}`,
        H.slateL,
        1.5,
      );
  return [
    [
      "back",
      xs
        .slice(1, 3)
        .map((k) => S(`M${f(32 + k * w * 0.8)} ${f(fl - 2)}V${f(e)}`, "#8b4c3c", fat * 0.8))
        .join(""),
    ],
    [
      "through",
      through < -0.5
        ? ""
        : on(
            1 - through,
            S(
              `M${f(32 - w * 0.34)} ${f(fl - 7)}H${f(32 + w * 0.34)}M${f(32 - w * 0.34)} ${f(fl - 4)}H${f(32 + w * 0.34)}`,
              "#a85c48",
              1.6,
            ),
          ),
    ],
    [
      "table",
      table < -0.5
        ? ""
        : on(
            table,
            O(32, fl - 5, 5.4, K.stoneL, 1.7) +
              B(30, fl - 5, 4, 5, 0.8, K.stone) +
              O(24.5, fl - 1.6, 2.2, K.stone, 1.8) +
              O(39.5, fl - 1.6, 2.2, K.stone, 1.8),
          ),
    ],
    [
      "rail",
      rail < -0.5
        ? ""
        : on(
            rail,
            [
              [-1, -0.42],
              [0.42, 1],
            ]
              .map(
                ([a, b]) =>
                  S(
                    `M${f(32 + a * w)} ${f(fl - 7)}H${f(32 + b * w)}M${f(32 + a * w)} ${f(fl - 3)}H${f(32 + b * w)}`,
                    "#c07a62",
                    1.6,
                  ) + many(4, (_, k) => S(`M${f(32 + L(a, b, k) * w)} ${f(fl - 7)}v4`, "#c07a62", 1.1)),
              )
              .join(""),
          ),
    ],
    ["post", xs.map((k) => S(`M${f(32 + k * w)} ${f(fl - 1)}V${f(e)}`, "#b0644f", fat)).join("")],
    [
      "floor",
      B(32 - w - 4, fl - 1, w * 2 + 8, base + 1, 1, K.stone) +
        B(32 - w - 4, fl - 1, w * 2 + 8, 1.8, 0.8, K.stoneL) +
        B(27, fl + base * 0.4, 10, base * 0.6 + 0.6, 0.6, K.stoneL),
    ],
    [
      "lamp",
      lamp < -0.5
        ? ""
        : on(
            lamp,
            O(32, e + 7, 9, "#ffe9a8", 9, 0.5) +
              S(`M32 ${f(e)}v4`, K.woodD, 1.2) +
              O(32, e + 7, 3, K.glow, 3.4),
          ),
    ],
    ["roof", roof(32, e + 1, w + over, up, curl)],
    ["two", two < -0.5 ? "" : on(two, roof(32, e - up * 0.5, (w + over) * 0.62, up * 0.86, curl * 0.7))],
    ["top", O(32, e + 1 - up - (two > 0 ? up * 0.42 * two : 0), 2.2, H.slateL)],
  ];
};
/* ---------- 咖啡小亭 ---------- */
const kiosk = (
  o: {
    w?: number;
    h?: number;
    table?: number;
    gap?: number;
    over?: number;
    rise?: number;
    bulge?: number;
    flap?: number;
    stripes?: number;
    cup?: number;
    stools?: number;
    easel?: number;
    pots?: number;
    lamp?: number;
  } = {},
): Parts => {
  const {
      w = 13,
      h = 24,
      table = 11,
      gap = 0.7,
      over = 6,
      rise = 8,
      bulge = 0.3,
      flap = 3,
      stripes = 7,
      cup = 1,
      stools = 0,
      easel = -1,
      pots = -1,
      lamp = -1,
    } = o,
    y = 57,
    e = y - h,
    r = w + over,
    n = Math.max(3, Math.round(stripes)) | 1;
  return [
    [
      "wall",
      B(32 - w, e, w * 2, h, 1.6, "#a9bfb4") +
        many(Math.round(w / 1.8), (_, k) =>
          S(`M${f(L(32 - w + 2, 32 + w - 2, k))} ${f(y - table + 2)}V${y - 1}`, "#87a096", 0.9),
        ) +
        B(32 - w, y - 3, w * 2, 3.4, 1, K.stone),
    ],
    [
      "gap",
      B(32 - w * gap, e + 1, w * gap * 2, h - table - 1, 1, K.glow) +
        B(32 - w * gap, e + 1, w * gap * 2, 3, 1, "#f0b45a", 0.7) +
        S(`M${f(32 - w * gap)} ${f(e)}V${y - 2}M${f(32 + w * gap)} ${f(e)}V${y - 2}`, K.wood, 1.7),
    ],
    [
      "table",
      B(32 - w * gap - 3, y - table - 1.5, w * gap * 2 + 6, 3.2, 1.4, K.woodL) +
        P(`M${27} ${f(y - table - 1.5)}l-.800-4h4.800l-.800 4Z`, "#fff6e6") +
        O(37, y - table - 3, 1.7, H.red, 1.8),
    ],
    [
      "lamp",
      lamp < -0.5
        ? ""
        : on(
            lamp,
            [-1, 1]
              .map(
                (s) =>
                  O(32 + s * (w + 1), e + 6, 6, "#ffe9a8", 6, 0.55) + O(32 + s * (w + 1), e + 6, 2.2, K.glow),
              )
              .join(""),
          ),
    ],
    [
      "stools",
      many(stools, (i, _, g) => {
        const x = [21, 43, 32, 53][i];
        return G(
          S(`M${x - 2} ${y + 2}l1-8M${x + 2} ${y + 2}l-1-8`, K.woodD, 1.3) +
            O(x, y - 6.5, 3.8, i % 2 ? "#fff1da" : H.red, 1.7),
          "",
          g,
        );
      }),
    ],
    ["easel", easel < -0.5 ? "" : on(easel, board(9, 59, 0.6))],
    ["pots", pots < -0.5 ? "" : on(pots, potAt(54, 58, 0.7) + potAt(47.5, 59, 0.5, kinds.yellow))],
    [
      "cloth",
      many(n, (i) => {
        const a = L(-1, 1, i / n),
          b = L(-1, 1, (i + 1) / n),
          c = i % 2 ? "#fffaf0" : H.red,
          bow = rise * (0.45 + bulge * 0.5);
        return (
          P(
            `M${f(32 + a * r)} ${f(e + 1)}Q${f(32 + a * r * 0.62)} ${f(e - bow)} 32 ${f(e - rise)}Q${f(32 + b * r * 0.62)} ${f(e - bow)} ${f(32 + b * r)} ${f(e + 1)}Z`,
            c,
          ) +
          P(
            `M${f(32 + a * r)} ${f(e + 0.5)}H${f(32 + b * r)}V${f(e + 1 + flap * 0.4)}Q${f(32 + ((a + b) / 2) * r)} ${f(e + 1 + flap * 1.7)} ${f(32 + a * r)} ${f(e + 1 + flap * 0.4)}Z`,
            mix(c, "#8a4a4c", 0.14),
          )
        );
      }),
    ],
    [
      "cup",
      cup < 0.02
        ? ""
        : G(
            O(0, 1, 9, "#e6dccf", 1.8) +
              S("M5-6q5-1 4 2.500t-5 2.500", "#fbf1e2", 1.9) +
              P("M-6-8H6Q5.500 0 2.500 0.600H-2.500Q-5.500 0-6-8Z", "#fffaf0") +
              B(-5.8, -5.6, 11.6, 2.2, 0.4, H.red) +
              O(0, -8, 6, "#8a5a42", 1.6) +
              S("M-1.500-11q2-2 0-4.500M2-11q2-2 0-4.500", "#fffdf5", 1.3),
            `translate(32 ${f(e - rise + 0.5)}) scale(${f(cup)})`,
          ),
    ],
  ];
};
/* ---------- 温泉 ---------- */
const bathhouse = (
  o: { pool?: number; rocks?: number; steam?: number; spout?: number; screen?: number; tub?: number } = {},
): Parts => {
  const { pool = 15, rocks = 9, steam = -1, spout = -1, screen = -1, tub = -1 } = o,
    x = 27,
    y = 45,
    ry = pool * 0.44,
    ring = (from: number, to: number) =>
      many(rocks, (i, _, g) => {
        const a = (i / rocks) * Math.PI * 2 + 0.3,
          s = Math.sin(a);
        if (s < from || s >= to) return "";
        return zoom(
          p.rock(
            x + Math.cos(a) * (pool + 2),
            y + s * (ry + 2.4) + 3,
            ((pool + ry) * 3.4) / rocks,
            7.5,
            i % 2 > 0,
            0.6,
            i,
          ),
          g,
          x + Math.cos(a) * pool,
          y + s * ry,
        );
      });
  return [
    [
      "house",
      pg(
        [
          [42, 54],
          [42, 36],
          [70, 36],
          [70, 54],
        ],
        "#9a6d53",
        1,
      ) +
        B(47, 39, 8, 8, 0.6, "#5f7f96") +
        P("M36 37Q44 34 50 22H74V37Z", H.slate) +
        S("M37 37Q46 34 51 23", H.slateL, 1.8),
    ],
    [
      "screen",
      screen < -0.5
        ? ""
        : on(
            screen,
            many(12, (i) => B(4 + i * 3.6, 21 + (i % 3) * 0.7, 3.2, 17, 1.2, i % 2 ? "#c5b87e" : "#d6ca94")) +
              S("M3 26H47M3 34H47", K.wood, 1.9),
          ),
    ],
    ["rockBack", ring(-2, 0.05)],
    [
      "pool",
      O(x, y, pool, "#9fd4cf", ry) +
        O(x, y + ry * 0.1, pool * 0.7, "#7fc0c0", ry * 0.6) +
        loop(x - pool * 0.2, y + 1, pool * 0.26, "#d8f0ec", 1, pool * 0.1),
    ],
    [
      "spout",
      spout < -0.5
        ? ""
        : on(
            spout,
            S(`M${f(x - pool - 3)} 46V26`, "#a9b069", 3.6) +
              S(`M${f(x - pool - 6)} 26L${f(x - pool * 0.5)} 32`, "#c1c77f", 3) +
              S(`M${f(x - pool * 0.5)} 33V${f(y - 1)}`, "#dff3f1", 2.2),
          ),
    ],
    [
      "steam",
      steam < -0.5
        ? ""
        : on(
            steam,
            [-0.5, 0.05, 0.5]
              .map((k, i) => S(`M${f(x + k * pool)} ${f(y - 4 - i)}q4-4 0-8t0-8`, "#fffdf5", 2.6, 0.9))
              .join(""),
          ),
    ],
    ["rock", ring(0.05, 2)],
    [
      "tub",
      tub < -0.5
        ? ""
        : on(
            tub,
            P("M45 53H57L55 60H47Z", K.woodL) +
              O(51, 53, 6, "#e9cfa6", 1.6) +
              S("M46 52Q51 50 56 52", "#fffaf0", 2.4) +
              S("M46.500 56.500H55.500", K.wood, 1.2),
          ),
    ],
  ];
};
/* ---------- 水磨、塔楼小宅、高脚屋、店面 ---------- */
const mill = (o: { r?: number; blades?: number; turn?: number } = {}): Parts => {
  const { r = 14, blades = 12, turn = 0 } = o,
    x = 40,
    y = 57 - r;
  return [
    [
      "house",
      pg(
        [
          [4, 58],
          [4, 32],
          [14, 20],
          [24, 32],
          [24, 58],
        ],
        K.wall,
        1,
      ) +
        S("M4 46H24M4 34H24M14 20V46", K.woodD, 1.8) +
        S("M1 34L14 18L27 34", K.tile, 4.6) +
        doorAt(12, 58.6, 8, 12),
    ],
    [
      "flume",
      B(24, y - r - 4, x - 24, 3.6, 0.8, K.wood) +
        B(24, y - r - 4.8, x - 24, 1.8, 0.8, K.water) +
        S(`M${x} ${f(y - r - 4)}q8 1 ${f(r * 0.8)} ${f(r * 0.7)}`, "#b9e2e0", 3),
    ],
    [
      "wheel",
      G(
        many(blades, (i, _, g) =>
          S(
            line(
              [
                [0, r * 0.66],
                [0, r + 1.5],
              ].map(([a, b]): Pt => {
                const q = (i / blades) * Math.PI * 2;
                return [a * Math.cos(q) + b * Math.sin(q), b * Math.cos(q) - a * Math.sin(q)];
              }),
            ),
            K.woodL,
            2.4 * g,
          ),
        ) +
          loop(0, 0, r * 0.84, K.wood, 3) +
          many(3, (i) => {
            const q = (i / 3) * Math.PI;
            return S(
              line([
                [Math.cos(q) * r * 0.8, Math.sin(q) * r * 0.8],
                [-Math.cos(q) * r * 0.8, -Math.sin(q) * r * 0.8],
              ]),
              K.woodD,
              2,
            );
          }) +
          O(0, 0, 2.6, K.woodL),
        `translate(${f(x)} ${f(y)}) rotate(${f(turn)})`,
      ),
    ],
    [
      "water",
      B(x - r - 3, 56, r * 2 + 10, 5, 2, K.water) + S(`M${f(x - r)} 58q4-2 8 0t8 0t8 0`, K.waterL, 1.4),
    ],
  ];
};
const villa = (o: { r?: number; over?: number; cone?: number; win?: number } = {}): Parts => {
  const { r = 8, over = 13, cone: up = 14, win = 1 } = o,
    y = 58,
    x = 18,
    t = 36 - over;
  return [
    [
      "house",
      pg(
        [
          [22, y],
          [22, 38],
          [38, 23],
          [54, 38],
          [54, y],
        ],
        K.wall,
        1,
      ) +
        S("M20 39L38 21L57 39", K.tile, 4.8) +
        doorAt(41, y + 0.6, 9, 13) +
        windowAt(38, 34, 0.6, 1),
    ],
    [
      "tower",
      B(x - r, t, r * 2, y - t, 1, K.wall) +
        B(x + r * 0.3, t, r * 0.7, y - t, 1, K.wallD, 0.8) +
        masonryBand(x - r, y - 6, r * 2, 6.4),
    ],
    ["win", many(win, (i, _, g) => zoom(windowAt(x - 1, t + 7 + i * 9.4, 0.62, 2), g, x, t + 7 + i * 9.4))],
    ["cap", cone(x, t + 1, r + 4.4, up)],
  ];
};
const stilts = (
  o: {
    legs?: number;
    deck?: number;
    rail?: number;
    over?: number;
    buoy?: number;
    vane?: number;
    lamp?: number;
  } = {},
): Parts => {
  const { legs = 13, deck = 10, rail = 1, over = 5, buoy = -1, vane = -1, lamp = -1 } = o,
    fl = 58 - legs,
    x0 = 32 - (30 + deck) / 2,
    hx = x0 + deck;
  return [
    [
      "leg",
      many(4, (_, k) => S(`M${f(L(x0 + 2, x0 + 28 + deck, k))} 59V${f(fl)}`, K.woodD, 3)) +
        S(
          line([
            [x0 + 2, fl + 2],
            [x0 + (28 + deck) / 3, 57],
          ]),
          K.wood,
          1.5,
        ),
    ],
    [
      "house",
      B(hx + 2, fl - 15, 26, 15, 0.8, "#c08a5c") +
        many(5, (i) => S(`M${f(hx + 6 + i * 4.6)} ${f(fl - 14)}V${f(fl - 1)}`, "#98663f", 1)) +
        B(hx + 5, fl - 11, 7, 11, 0.8, "#8f5f3f") +
        windowAt(hx + 20, fl - 8, 0.62),
    ],
    [
      "buoy",
      buoy < -0.5
        ? ""
        : on(
            buoy,
            loop(hx + 20, fl - 8, 4.6, "#fffaf0", 3) +
              many(4, (i) =>
                S(
                  line([
                    [hx + 20 + Math.cos(i * 1.57) * 4.6, fl - 8 + Math.sin(i * 1.57) * 4.6],
                    [hx + 20 + Math.cos(i * 1.57 + 0.6) * 4.6, fl - 8 + Math.sin(i * 1.57 + 0.6) * 4.6],
                  ]),
                  H.red,
                  3,
                ),
              ),
          ),
    ],
    ["deck", B(x0 - 1, fl - 1, 32 + deck, 3.6, 1.2, K.wood)],
    [
      "rail",
      rail < -0.5
        ? ""
        : on(
            rail,
            S(`M${f(x0)} ${f(fl - 8)}H${f(hx + 1)}M${f(x0)} ${f(fl - 4.5)}H${f(hx + 1)}`, K.woodL, 1.7) +
              many(3, (_, k) => S(`M${f(L(x0, hx + 1, k))} ${f(fl - 8)}v7`, K.woodL, 1.7)),
          ),
    ],
    ["vane", vane < -0.5 ? "" : on(vane, arrowVane(hx + 15, fl - 26, 0.6))],
    [
      "roof",
      P(
        `M${f(hx + 2 - over)} ${f(fl - 12)}Q${f(hx + 5)} ${f(fl - 26)} ${f(hx + 15)} ${f(fl - 27)}Q${f(hx + 25)} ${f(fl - 26)} ${f(hx + 28 + over)} ${f(fl - 12)}Q${f(hx + 15)} ${f(fl - 9)} ${f(hx + 2 - over)} ${f(fl - 12)}Z`,
        H.straw,
      ) +
        many(5, (i) =>
          S(`M${f(hx + 9 + i * 3)} ${f(fl - 24)}L${f(hx + 3 + i * 6)} ${f(fl - 12)}`, H.strawD, 1.1, 0.8),
        ),
    ],
    [
      "lamp",
      lamp < -0.5
        ? ""
        : on(
            lamp,
            O(x0 + 1, fl - 15, 7, "#ffe9a8", 7, 0.55) +
              S(`M${f(x0 + 1)} ${f(fl)}V${f(fl - 13)}`, K.woodD, 1.6) +
              O(x0 + 1, fl - 15, 2.6, K.glow, 3),
          ),
    ],
  ];
};
/** 长边朝前的铺面：几扇小窗、多宽的橱窗、多长的布篷 */
const shop = (o: { shop?: number; awn?: number; dormers?: number; easel?: number } = {}): Parts => {
  const { shop: w = 24, awn = 6, dormers = 0, easel = -1 } = o,
    x = 57 - w;
  return [
    ["wall", B(5, 28, 54, 30, 1, K.wall) + B(5, 53, 54, 5, 0.6, K.stone) + doorAt(15, 58.6, 10, 18)],
    [
      "roof",
      pg(
        [
          [2, 30],
          [9, 8],
          [55, 8],
          [62, 30],
        ],
        K.tile,
        1.6,
      ) +
        S("M5 23H59M7 15.500H57", K.tileD, 1.5) +
        many(8, (i) => S(`M${8 + i * 7} 23.500v5M${12 + i * 6.4} 16v6.500`, K.tileD, 1.1)),
    ],
    [
      "dormer",
      many(dormers, (i, _, g) => {
        const q = 32 + (i - (dormers - 1) / 2) * 15;
        return zoom(
          pg(
            [
              [q - 5, 25],
              [q - 5, 16],
              [q, 11],
              [q + 5, 16],
              [q + 5, 25],
            ],
            K.wall,
            0.8,
          ) +
            S(`M${f(q - 7)} 17.500L${f(q)} 10.500L${f(q + 7)} 17.500`, K.tileD, 2.8) +
            windowAt(q, 20, 0.6),
          g,
          q,
          20,
        );
      }),
    ],
    [
      "shop",
      B(x - 1.5, 35, w + 3, 14, 1, K.wood) +
        B(x, 36.5, w, 11, 0.6, K.glow) +
        many(Math.max(1, Math.round(w / 9)) + 1, (_, k) =>
          S(`M${f(L(x, x + w, k))} 36.500v11`, K.wood, 1.4),
        ) +
        B(x - 2.5, 48, w + 5, 2.6, 1, K.woodL) +
        many(w / 6, (i, _, g) => O(x + 3.5 + i * 6, 47, 3 * g, "#d79a52", 2 * g)),
    ],
    [
      "awn",
      awn < 0.4
        ? B(x - 2, 33, w + 4, 1.8, 0.8, K.wood)
        : many(Math.round(w / 5) | 1, (i) => {
            const m = Math.round(w / 5) | 1,
              q = (w + 4) / m,
              a = x - 2 + i * q;
            return P(
              `M${f(a)} 32h${f(q)}v${f(awn)}q${f(-q / 2)} ${f(3)} ${f(-q)} 0Z`,
              i % 2 ? "#fffaf0" : H.red,
            );
          }),
    ],
    ["easel", easel < -0.5 ? "" : on(easel, board(28, 60, 0.62))],
  ];
};
const forge = (o: { stack?: number; anvil?: number } = {}): Parts => {
  const { stack = 18, anvil = -1 } = o,
    top = 24 - stack;
  return [
    [
      "stack",
      masonry(`M8 58V${f(top)}h10V58Z`, 8, top, 10, 60 - top, 5, 3.4, K.brick) +
        B(6.5, top - 2, 13, 3.6, 1, K.stoneL) +
        O(14, top - 7, 3.4, "#ffffff", 2.6, 0.8) +
        O(18, top - 11, 4.6, "#ffffff", 3.4, 0.6),
    ],
    [
      "house",
      masonry("M16 58V34H60V58Z", 16, 34, 44, 24, 6, 4, K.brick) +
        pg(
          [
            [14, 36],
            [20, 20],
            [58, 20],
            [63, 36],
          ],
          H.slate,
          1.6,
        ) +
        S("M17 30H61M19 25H60", H.slateD, 1.4),
    ],
    [
      "fire",
      P(arch(29, 58, 16, 18), K.stoneL) +
        P(arch(29, 58, 11.5, 15), "#7a3f34") +
        P(arch(29, 58, 8.5, 11), "#eb9a4c") +
        P(arch(29, 58, 4.6, 6.5), "#ffe39a"),
    ],
    [
      "door",
      B(42, 42, 14, 16, 0.8, "#e6c7a0") +
        B(43.5, 43.5, 11, 14.5, 0.6, K.wood) +
        S("M49 43.500V58M44 57L49 45M54 57L49 45", "#e6c7a0", 1.4),
    ],
    [
      "anvil",
      anvil < -0.5
        ? ""
        : on(
            anvil,
            B(8, 51, 12, 9, 1.6, K.woodL) +
              P(
                "M4 42H20Q25 42 27 40Q26 46 19 46.500L17 48.500H18V51H8V48.500H9.500Q9 46 4 44.500Z",
                K.iron,
              ) +
              B(5, 41.4, 15, 1.8, 0.8, "#8b94a2"),
          ),
    ],
  ];
};
const stalls = (n: number, o: { rail?: number; cup?: number } = {}): Parts => [
  [
    "roof",
    pg(
      [
        [2, 32],
        [8, 14],
        [56, 14],
        [62, 32],
      ],
      "#a98467",
      1.6,
    ) + S("M5 26H59M7 20H57", "#83634c", 1.5),
  ],
  [
    "cup",
    o.cup === undefined
      ? ""
      : on(
          o.cup,
          B(27, 5, 10, 10, 0.8, "#c08a5c") +
            S("M28.500 9h7M28.500 12h7", K.woodD, 1.4) +
            S("M24.500 7L32 1L39.500 7", "#83634c", 3),
        ),
  ],
  ["wall", B(5, 31, 54, 27, 1, "#c08a5c") + many(9, (i) => S(`M${8 + i * 6} 32V58`, "#98663f", 1))],
  [
    "door",
    many(n, (i, _, g) => {
      const w = Math.min(14, 46 / Math.max(1, n)),
        x = 32 + (i - (n - 1) / 2) * (50 / Math.max(1, n));
      return zoom(
        B(x - w / 2 - 1.4, 34, w + 2.8, 25, 0.8, "#ecd2ac") +
          B(x - w / 2, 35.5, w, 11, 0.4, "#5a4038") +
          B(x - w / 2, 46.5, w, 11.5, 0.4, K.wood) +
          S(
            `M${f(x - w / 2 + 1)} 57L${f(x + w / 2 - 1)} 47.500M${f(x + w / 2 - 1)} 57L${f(x - w / 2 + 1)} 47.500M${f(x - w / 2)} 47H${f(x + w / 2)}`,
            "#ecd2ac",
            1.5,
          ),
        g,
        x,
        50,
      );
    }),
  ],
  [
    "rail",
    o.rail === undefined
      ? ""
      : on(o.rail, stick(14, 60, 14, 46, 3) + stick(38, 60, 38, 46, 3) + stick(9, 48.5, 43, 48.5, 3.2)),
  ],
];

/* ---------- 房子身上添的 ---------- */
/** 一面墙、一扇拱门，门的颜色从木头慢慢变成漆 */
const paintedDoor = (t: number) => {
  const c = mix("#9a6238", "#8fb0a4", t),
    d = mix("#7d4c2c", "#6b8f84", t);
  return (
    wallUp() +
    P(arch(30, 62, 40, 55), K.stoneL) +
    P(arch(30, 62, 31, 50), c) +
    S("M20 61V24M25.300 61V16M30.600 61V13M36 61V16M41 61V24", d, 2) +
    O(40, 40, 2.2, H.gold) +
    /* 一把刷子，刷头蘸着同样的漆 */
    G(
      stick(6, 0, 6, 15, 3.4) +
        B(1, -7, 10, 7, 1.4, K.iron) +
        B(1.6, -14, 8.8, 8, 1.6, mix("#e8d6b0", "#8fb0a4", 0.3 + 0.7 * t)),
      "translate(45 40) rotate(18)",
      L(0.35, 1, t),
    )
  );
};
const mended = (t: number) =>
  wallUp() +
  S("M10 12L18 22L14 30L24 42M44 60L50 48L46 40", "#d2bd92", 1.8) +
  on(
    t,
    G(B(-19, -5, 38, 9.6, 1.4, K.wood) + S("M-14-2H8M-6 2H15", K.woodD, 1.2), "translate(33 24) rotate(-9)") +
      G(B(-17, -5, 34, 9.6, 1.4, K.woodL) + S("M-12-1.500H10", K.wood, 1.2), "translate(31 40) rotate(6)") +
      G(B(-19, -4.6, 38, 9.2, 1.4, K.wood) + S("M-13-1H12", K.woodD, 1.2), "translate(32 32) rotate(-50)"),
  );
const sideStack = (t: number) =>
  mute(whole(nook("cottage", { w: 27, d: 13, h: 18 }))) +
  on(
    t,
    masonry("M50 58V40L53 36V8H60V36L63 40V58Z", 48, 6, 16, 54, 6, 4.4) + B(51, 5.5, 11, 3.6, 1, K.stoneL),
  );
const porchLamp = (t: number) =>
  dusk(wallUp(), 0.5) +
  dusk(P(arch(20, 66, 26, 46), K.stoneL) + P(arch(20, 66, 19, 42), "#9a6238"), 0.42) +
  lampAt(46, 28, 1.7, t);
const cupolaArt = (id: string, t: number) => {
  const o = id === "stable" ? stalls(3, { cup: t }) : nook("barn", { w: 30, d: 20, h: 15 });
  return id === "stable"
    ? show(o, "cup")
    : mute(whole(o)) +
        on(
          t,
          B(33, 7, 9, 10, 0.8, "#b9594a") +
            S("M34.500 10.500h6M34.500 13.500h6", "#fbf1da", 1.3) +
            S("M30.500 9.500L37.500 3L44.500 9.500", H.slateD, 3),
        );
};
const lean = (t: number, base: string) =>
  mute(base) +
  on(
    t,
    B(42, 46, 17, 12, 1.6, H.straw) +
      S("M47 46v12M54 46v12", H.strawD, 1.4) +
      O(51, 41, 6.4, "#cfa878", 6) +
      P("M47.500 36l3.500 2l3.500-2l-2 4h-3Z", "#e0c096"),
  );
/** 门口的几级台阶：门抬高，石板一级级铺下来 */
const doorSteps = (v: number) => {
  const h = v * 6;
  return (
    wallUp() +
    P(arch(32, 58 - h, 27, 40), K.stoneL) +
    P(arch(32, 58 - h, 20, 36), "#9a6238") +
    S(
      `M27 ${f(57 - h)}V${f(28 - h)}M32 ${f(57 - h)}V${f(25 - h)}M37 ${f(57 - h)}V${f(28 - h)}`,
      "#7d4c2c",
      1.4,
    ) +
    B(-2, 58, 68, 10, 0, C.soil) +
    (v < 0.5 ? B(17, 57, 30, 4, 1.4, K.stoneL) : "") +
    many(v, (i, _, g) =>
      G(
        B(15 - i * 3.5, 58 - h + i * 6, 34 + i * 7, 6.6, 1, K.stone) +
          B(15 - i * 3.5, 58 - h + i * 6, 34 + i * 7, 2.2, 1, K.stoneL),
        "",
        g,
      ),
    )
  );
};

const at = (id: string) => new RegExp(`^(${id})$`),
  LIT = "octagon-pavilion|stable|station|stilt-house|watchtower|workshop|pavilion";
export const homes: Rule[] = [
  /* 各座都有的 */
  [/^门刷了漆$/, paper(paintedDoor)],
  [/^门口的灯$/, night(porchLamp)],
  [/^补过的墙$/, paper(mended)],
  [/^烟囱靠侧墙$/, sky(sideStack)],
  [
    /^屋顶多鼓$/,
    sky((t) => {
      const k = L(0, 15, t);
      return (
        mute(B(12, 38, 40, 20, 1, "#c08a5c") + doorAt(26, 58.6, 10, 15) + windowAt(42, 47, 0.8, 1)) +
        P(
          `M5 41Q${f(9 - k * 0.2)} ${f(24 - k)} 32 11Q${f(55 + k * 0.2)} ${f(24 - k)} 59 41Q32 45 5 41Z`,
          K.tile,
        ) +
        S(
          `M9 ${f(33 - k * 0.3)}Q32 ${f(37 - k * 0.2)} 55 ${f(33 - k * 0.3)}M15 ${f(24 - k * 0.5)}Q32 ${f(28 - k * 0.5)} 49 ${f(24 - k * 0.5)}`,
          K.tileD,
          1.7,
        ) +
        O(32, 10.5, 2.4, K.woodL)
      );
    }),
    at("hut"),
  ],
  [/^门口几级台阶$/, paper((_, v) => doorSteps(v))],
  [/^风向标$/, sky((t) => show(silo({ vane: t, h: 24, w: 13 }), "vane")), at("silo")],
  [/^风向标$/, sky((t) => show(stilts({ vane: t, legs: 9 }), "vane")), at("stilt-house")],
  [
    /^风向标$/,
    sky((t) => mute(whole(nook("coop", { h: 13, w: 30, d: 16 }))) + on(t, arrowVane(30, 27, 1.1))),
  ],
  [/^屋脊上的小气楼$/, sky((t) => cupolaArt("stable", t)), at("stable")],
  [/^屋脊上的小气楼$/, sky((t) => cupolaArt("barn", t))],
  [/^腰上的回廊$/, sky((t) => show(dome({ ring: t, w: 15 }), "ring")), at("observatory")],
  [
    /^腰上的回廊$/,
    sky(
      (t) =>
        mute(whole(windmill(36))) +
        on(
          t,
          B(12, 38, 40, 3.4, 1.4, K.wood) +
            S("M14 31H50", K.wood, 1.9) +
            many(9, (_, k) => S(`M${f(L(14, 50, k))} 31V39`, K.wood, 1.5)),
        ),
    ),
  ],
  [
    /^旁边的小屋$/,
    sky(
      (t) =>
        mute(G(whole(beacon({ h: 32 })), "translate(8 0)")) +
        on(
          t,
          pg(
            [
              [3, 58],
              [3, 45],
              [26, 45],
              [26, 58],
            ],
            K.wallD,
            1,
          ) +
            pg(
              [
                [0.5, 46],
                [6, 36],
                [26, 36],
                [28, 46],
              ],
              K.tile,
              1.6,
            ) +
            windowAt(14, 52, 0.7),
        ),
    ),
  ],
  [/^旁边堆着的东西$/, sky((t) => show(silo({ bales: t, w: 12, h: 30 }), "bales")), at("silo")],
  [/^旁边堆着的东西$/, sky((t) => lean(t, whole(nook("market-stall", { w: 25, d: 12 }))))],
  [/^门口的小黑板$/, sky((t) => show(kiosk({ easel: t }), "easel")), at("cafe")],
  [/^门口的小黑板$/, sky((t) => show(shop({ easel: t }), "easel"))],
  [
    /^井沿上的花盆$/,
    sky(
      (t) =>
        mute(whole(well(17, { pail: 0.4 }))) + on(t, potAt(17, 44, 0.8) + potAt(46, 44, 0.8, kinds.yellow)),
    ),
  ],
  [/^脚边的花盆$/, sky((t) => show(kiosk({ pots: t }), "pots"))],
  [
    /^台上的花盆$/,
    sky(
      (t) =>
        mute(whole(nook("station", { h: 20, w: 30 }))) +
        on(t, potAt(13, 56, 1) + potAt(23, 57, 0.76, kinds.yellow)),
    ),
  ],
  [/^钟面$/, sky((t) => mute(whole(belfry({ h: 27, loft: 12 }))) + on(t, clockAt(32, 40, 6.4, 1.1)))],
  [
    /^屋顶上的钟$/,
    sky(
      (t) =>
        mute(whole(nook("station", { h: 18, w: 32 }))) +
        on(
          t,
          pg(
            [
              [23, 31],
              [23, 20],
              [31, 13],
              [39, 20],
              [39, 31],
            ],
            K.wall,
            1,
          ) +
            S("M20 21L31 11L42 21", K.tileD, 3.6) +
            clockAt(31, 23, 5.4, 1.1),
        ),
    ),
  ],
  [
    /^顶上再长一朵$/,
    sky(
      (t) =>
        mute(whole(shroom({ wall: 13, h: 19 }))) +
        on(
          t,
          B(29, 14, 10, 14, 3, "#fff0d8") +
            P("M20 17Q21 3 34 3T48 17Q34 21 20 17Z", H.red) +
            O(29, 10, 2.6, "#fffaf0", 2) +
            O(39, 9, 2.2, "#fffaf0", 1.8),
        ),
    ),
  ],
  [
    /^几片帆$/,
    sky(
      (_, v) =>
        mute(whole(windmill(33, { len: 0.01 }))) +
        G(
          many(v, (i, _k, g) =>
            G(
              P("M-2 0V-24H7V-6Z", "#fff6e2") +
                S("M0 2V-25", K.woodD, 2) +
                S("M0-24H7V-7M0-18H7M0-12H7", K.wood, 1.1),
              `rotate(${f((i / Math.max(1, v)) * 360)}) scale(${f(g)})`,
            ),
          ) + O(0, 0, 3.4, K.woodL),
          "translate(32 24)",
        ),
    ),
  ],
  /* 挂一盏灯：各用自己的亭子、塔、棚 */
  [
    /^挂一盏灯$/,
    night(
      (t) =>
        dusk(whole(octa({ post: 22, base: 4, up: 12 })), 0.42) +
        octa({ post: 22, base: 4, up: 12, lamp: t }).find(([n]) => n === "lamp")![1],
    ),
    at("octagon-pavilion"),
  ],
  [
    /^挂一盏灯$/,
    night(
      (t) =>
        dusk(whole(watch({ room: 13 })), 0.42) + watch({ room: 13, lamp: t }).find(([n]) => n === "lamp")![1],
    ),
    at("watchtower"),
  ],
  [
    /^挂一盏灯$/,
    night((t) => dusk(whole(stilts()), 0.42) + stilts({ lamp: t }).find(([n]) => n === "lamp")![1]),
    at("stilt-house"),
  ],
  [/^挂一盏灯$/, night((t) => dusk(whole(stalls(2)), 0.42) + lampAt(32, 43, 0.9, t)), at("stable")],
  [/^挂一盏灯$/, night((t) => dusk(whole(forge()), 0.42) + lampAt(39.5, 42, 0.8, t)), at("workshop")],
  [
    /^挂一盏灯$/,
    night((t) => dusk(whole(nook("pavilion", { h: 23, w: 30 })), 0.42) + lampAt(31, 42, 0.9, t)),
    at(LIT),
  ],
  [
    /^里面的长凳$/,
    sky(
      (t) =>
        mute(whole(nook("pavilion", { h: 22, w: 32, d: 14 }))) +
        on(
          t,
          B(15, 45, 30, 3.4, 1.2, K.woodL) +
            S("M19 48v7M41 48v7", K.woodD, 2.8) +
            B(15, 37, 30, 4, 1.2, K.wood),
        ),
    ),
  ],
  /* 面包店、工坊、马厩 */
  [/^橱窗多宽$/, sky((t) => show(shop({ shop: L(10, 33, t) }), "shop", "awn"))],
  [/^布篷伸多远$/, sky((t) => show(shop({ awn: L(0, 12, t) }), "awn"))],
  [/^屋顶几扇小窗$/, sky((_, v) => show(shop({ dormers: v }), "dormer"))],
  [/^烟囱高出多少$/, sky((t) => show(forge({ stack: L(3, 24, t) }), "stack"))],
  [/^门前的铁砧$/, sky((t) => show(forge({ anvil: t }), "anvil"))],
  [
    /^背面几扇窗$/,
    sky(
      (_, v) =>
        mute(
          B(6, 28, 52, 30, 1, K.brick) +
            pg(
              [
                [3, 30],
                [9, 14],
                [55, 14],
                [61, 30],
              ],
              H.slate,
              1.6,
            ),
        ) +
        many(v, (i, _k, g) =>
          zoom(windowAt(32 + (i - (v - 1) / 2) * 12, 43, 1), g, 32 + (i - (v - 1) / 2) * 12, 43),
        ),
    ),
    at("workshop"),
  ],
  [/^几间$/, sky((_, v) => show(stalls(v), "door"))],
  [/^拴马的横杆$/, sky((t) => show(stalls(3, { rail: t }), "rail"))],
  /* 塔楼小宅、水磨坊 */
  [/^塔楼多粗$/, sky((t) => show(villa({ r: L(5, 13, t) }), "tower", "cap"))],
  [/^塔楼高出多少$/, sky((t) => show(villa({ over: L(2, 21, t), cone: 11 }), "tower", "cap"))],
  [/^塔帽多尖$/, sky((t) => show(villa({ cone: L(6, 25, t), over: 9 }), "cap"))],
  [/^塔楼几扇窗$/, sky((_, v) => show(villa({ win: v, over: 16, cone: 10 }), "win"))],
  [/^水轮多大$/, sky((t) => show(mill({ r: L(8, 20, t) }), "wheel"))],
  [/^几片斗板$/, sky((_, v) => show(mill({ blades: v, r: 17 }), "wheel"))],
  [
    /^转得多快$/,
    sky(
      (t) =>
        show(mill({ r: 17 }), "wheel") +
        many(t * 3, (i, _, g) =>
          S(
            `M${f(23 - i * 5)} ${f(28 - i)}A${20 + i * 5} ${20 + i * 5} 0 0 0 ${f(22 - i * 5)} ${f(50 + i)}`,
            "#fffdf5",
            2.4 * g,
            0.9,
          ),
        ),
    ),
    at("watermill"),
  ],
  [
    /^侧面几扇窗$/,
    sky(
      (_, v) =>
        mute(
          B(6, 28, 52, 30, 1, K.wall) +
            pg(
              [
                [3, 30],
                [8, 10],
                [56, 10],
                [61, 30],
              ],
              K.tile,
              1.6,
            ),
        ) +
        many(3, (i) => mute(windowAt(16 + i * 16, 42, 0.9), 0.8)) +
        many(v, (i, _k, g) => zoom(windowAt(16 + i * 16, 42, 1), g, 16 + i * 16, 42)),
    ),
    at("turret-house|watermill"),
  ],
  [
    /^门靠(哪边|边多少)$/,
    sky(
      (t) =>
        mute(
          pg(
            [
              [6, 58],
              [6, 32],
              [32, 10],
              [58, 32],
              [58, 58],
            ],
            K.wall,
            1,
          ) + S("M3 34L32 8L61 34", K.tile, 5),
        ) + doorAt(L(17, 47, t), 58.6, 12, 18),
    ),
    at("turret-house|watermill|stilt-house"),
  ],
  /* 天文台 */
  [/^墙多高$/, sky((t) => show(dome({ h: L(11, 34, t), w: 14 }), "wall")), at("observatory")],
  [/^多粗$/, sky((t) => show(dome({ w: L(9, 23, t) }), "wall", "dome")), at("observatory")],
  [/^天窗多宽$/, sky((t) => show(dome({ slit: L(1.6, 9, t), w: 20, h: 14, turn: 0 }), "slit"))],
  [/^天窗朝哪边$/, sky((_, v) => show(dome({ turn: (v / 3.14) * 1.15, w: 20, h: 14 }), "slit", "scope"))],
  [/^望远镜伸多长$/, sky((t) => show(dome({ scope: L(0, 13, t), w: 17, h: 14 }), "scope"))],
  [
    /^几扇窗$/,
    sky((_, v) => show(dome({ win: Math.min(3, v * 0.6), w: 20, h: 22 }), "win")),
    at("observatory"),
  ],
  /* 瞭望塔 */
  [/^台子多高$/, sky((t) => show(watch({ legs: L(12, 36, t) }), "leg", "ladder")), at("watchtower")],
  [/^台子多宽$/, sky((t) => show(watch({ w: L(7, 18, t) }), "deck", "roof"))],
  [/^腿撑开多少$/, sky((t) => show(watch({ spread: L(0, 11, t) }), "leg"))],
  [/^上面多高$/, sky((t) => show(watch({ room: L(5, 19, t), legs: 21 }), "room", "roof"))],
  [/^屋顶多陡$/, sky((t) => show(watch({ up: L(4, 18, t), legs: 21 }), "roof")), at("watchtower")],
  [/^旗子$/, sky((t) => show(watch({ flag: t, legs: 23 }), "flag")), at("watchtower")],
  /* 圆筒谷仓 */
  [/^多粗$/, sky((t) => show(silo({ w: L(7, 19, t), h: 30 }), "big")), at("silo")],
  [/^桶身多高$/, sky((t) => show(silo({ h: L(14, 42, t), hoops: L(2, 5, t) }), "big"))],
  [/^矮的有几成高$/, sky((t) => show(silo({ step: L(0.38, 1, t) }), "small"))],
  [/^几道铁箍$/, sky((_, v) => show(silo({ hoops: v, w: 16, h: 34 }), "big"))],
  [/^圆盖多鼓$/, sky((t) => show(silo({ bulge: L(0.25, 1.15, t), w: 16, h: 26 }), "big"))],
  /* 神殿 */
  [/^多宽$/, sky((t) => show(temple({ w: L(28, 56, t), ruin: 0.3 }), "step", "col", "beam")), at("temple")],
  [/^多深$/, sky((t) => show(temple({ w: 40, ruin: 0.2, d: L(0.2, 1.3, t) }), "back", "step")), at("temple")],
  [/^柱子多高$/, sky((t) => show(temple({ h: L(12, 36, t), ruin: 0.2 }), "col")), at("temple")],
  [/^柱子多粗$/, sky((t) => show(temple({ r: L(1.4, 4.4, t), ruin: 0.2 }), "col")), at("temple")],
  [/^几级台阶$/, sky((_, v) => show(temple({ steps: v, h: 24, ruin: 0.3 }), "step")), at("temple")],
  [/^塌了多少$/, sky((t) => show(temple({ ruin: t }), "col", "beam"))],
  [/^顶上的横梁$/, sky((t) => show(temple({ beam: t, ruin: 0.1 }), "beam"))],
  [/^残着的山花$/, sky((t) => show(temple({ gable: t, ruin: 0.2, h: 22 }), "gable"))],
  [/^后面半堵墙$/, sky((t) => show(temple({ wall: t, ruin: 0.4 }), "wall"))],
  [/^几根柱子爬了藤$/, sky((_, v) => show(temple({ ivy: v, ruin: 0.15 }), "ivy"))],
  /* 南瓜屋 */
  [/^多粗$/, sky((t) => show(gourd({ w: L(14, 28, t) }), "skin")), at("pumpkin-house")],
  [
    /^多高$/,
    sky((t) => measured(whole(gourd({ h: L(24, 46, t), stem: 0.2 })), 57 - L(24, 46, t))),
    at("pumpkin-house"),
  ],
  [/^几瓣$/, sky((_, v) => show(gourd({ ribs: v }), "skin")), at("pumpkin-house")],
  [/^瓣间多深$/, sky((t) => show(gourd({ deep: t }), "skin"))],
  [/^瓜蒂多长$/, sky((t) => show(gourd({ stem: t, h: 34 }), "stem"))],
  [/^几扇窗$/, sky((_, v) => show(gourd({ win: Math.min(4, v * 0.8) }), "win")), at("pumpkin-house")],
  [/^铁皮烟筒$/, sky((t) => show(gourd({ pipe: t, h: 34 }), "pipe"))],
  [/^大叶子$/, sky((t) => show(gourd({ leaf: t, h: 34, w: 19 }), "leaf"))],
  [/^旁边一只小的$/, sky((t) => show(gourd({ kid: t, w: 19 }), "kid"))],
  /* 靴子屋 */
  [/^靴筒多粗$/, sky((t) => show(boot({ w: L(14, 28, t), toe: 13 }), "skin", "cuff"))],
  [/^靴筒多高$/, sky((t) => show(boot({ h: L(24, 44, t), up: 10 }), "skin", "cuff"))],
  [/^脚背多高$/, sky((t) => show(boot({ foot: L(9, 24, t), h: 36, up: 11 }), "skin"))],
  [/^鞋头伸多远$/, sky((t) => show(boot({ toe: L(7, 27, t) }), "skin", "sole"))],
  [/^翻边多宽$/, sky((t) => show(boot({ cuff: L(2.6, 14, t) }), "cuff"))],
  [/^几道鞋带$/, sky((_, v) => show(boot({ laces: v }), "lace"))],
  [/^补过的一块$/, sky((t) => show(boot({ patch: t, toe: 22, win: 0 }), "patch"))],
  [/^几扇窗$/, sky((_, v) => show(boot({ win: Math.min(3, v * 0.75), w: 23 }), "win")), at("boot-house")],
  [/^屋顶多陡$/, sky((t) => show(boot({ up: L(6, 24, t), h: 29 }), "roof")), at("boot-house")],
  /* 八角亭 */
  [
    /^多宽$/,
    sky((t) => show(octa({ w: L(9, 24, t), over: 5 }), "post", "floor", "roof")),
    at("octagon-pavilion"),
  ],
  [/^柱子多高$/, sky((t) => show(octa({ post: L(9, 29, t), up: 12 }), "post")), at("octagon-pavilion")],
  [/^柱子多粗$/, sky((t) => show(octa({ fat: L(1.3, 5, t), post: 21 }), "post")), at("octagon-pavilion")],
  [
    /^台子多高$/,
    sky((t) => show(octa({ base: L(2, 15, t), post: 15, up: 12 }), "floor")),
    at("octagon-pavilion"),
  ],
  [/^屋檐伸多远$/, sky((t) => show(octa({ over: L(1, 13, t), w: 15 }), "roof")), at("octagon-pavilion")],
  [/^檐角翘多高$/, sky((t) => show(octa({ curl: L(-1, 11, t) }), "roof")), at("octagon-pavilion")],
  [/^屋顶多陡$/, sky((t) => show(octa({ up: L(7, 25, t) }), "roof")), at("octagon-pavilion")],
  [/^两层顶$/, sky((t) => show(octa({ two: t, up: 11, post: 15 }), "two"))],
  [/^靠栏$/, sky((t) => show(octa({ rail: t, post: 21, up: 11 }), "rail"))],
  [/^后面也能上$/, sky((t) => show(octa({ through: t, post: 21, up: 11, rail: 1 }), "through", "floor"))],
  [/^里头的石桌$/, sky((t) => show(octa({ table: t, post: 21, up: 11, rail: -1 }), "table"))],
  /* 咖啡小亭 */
  [/^多粗$/, sky((t) => show(kiosk({ w: L(8, 19, t) }), "wall", "gap")), at("cafe")],
  [/^檐口多高$/, sky((t) => show(kiosk({ h: L(16, 34, t), cup: 0.7 }), "wall", "gap")), at("cafe")],
  [/^窗台多高$/, sky((t) => show(kiosk({ table: L(5, 18, t), h: 27 }), "table"))],
  [/^窗口开多大$/, sky((t) => show(kiosk({ gap: L(0.3, 0.96, t), w: 16 }), "gap", "table"))],
  [/^棚子伸多远$/, sky((t) => show(kiosk({ over: L(1, 13, t) }), "cloth")), at("cafe")],
  [/^棚顶多高$/, sky((t) => show(kiosk({ rise: L(3, 18, t), cup: 0.7 }), "cloth")), at("cafe")],
  [/^棚子多鼓$/, sky((t) => show(kiosk({ bulge: L(-0.9, 1.3, t), rise: 13, cup: 0 }), "cloth"))],
  [/^垂边多长$/, sky((t) => show(kiosk({ flap: L(0.4, 7, t) }), "cloth")), at("cafe")],
  [/^几道条纹$/, sky((_, v) => show(kiosk({ stripes: v, over: 10, rise: 11 }), "cloth")), at("cafe")],
  [/^杯子多大$/, sky((t) => show(kiosk({ cup: L(0.6, 1.9, t), h: 19 }), "cup"))],
  [/^几张凳子$/, sky((_, v) => show(kiosk({ stools: v }), "stools"))],
  [
    /^两盏小灯$/,
    night((t) => dusk(whole(kiosk()), 0.42) + kiosk({ lamp: t }).find(([n]) => n === "lamp")![1]),
  ],
  /* 温泉小屋 */
  [/^池子多大$/, sky((t) => show(bathhouse({ pool: L(9, 21, t) }), "pool", "rock", "rockBack"))],
  [/^池边几块石头$/, sky((_, v) => showStone(bathhouse({ rocks: v }), "rock", "rockBack"))],
  [/^池上的热气$/, sky((t) => show(bathhouse({ steam: t }), "steam", "pool"))],
  [/^竹筒引水$/, sky((t) => show(bathhouse({ spout: t }), "spout", "pool"))],
  [/^池后的竹篱$/, sky((t) => show(bathhouse({ screen: t }), "screen"))],
  [/^池边的木盆$/, sky((t) => show(bathhouse({ tub: t }), "tub"))],
  [/^檐角翘多高$/, sky((t) => show(octa({ curl: L(-1, 11, t), rail: -1 }), "roof")), at("onsen")],
  /* 花架拱起来的顶、毡房染过色的顶 */
  [
    /^顶上拱多高$/,
    sky((t) => {
      const k = L(0, 22, t);
      return (
        mute(
          S("M14 58V34M50 58V34", K.wood, 4.4) + B(10, 55, 8, 4, 1, K.stone) + B(46, 55, 8, 4, 1, K.stone),
        ) +
        [0, 1, 2]
          .map((i) =>
            S(
              `M${8 + i * 3} ${f(35 - i * 5)}Q32 ${f(35 - i * 5 - k * 1.5)} ${f(56 + i * 2)} ${f(35 - i * 5)}`,
              i ? K.wood : K.woodL,
              3.4,
            ),
          )
          .reverse()
          .join("") +
        many(7, (i) => {
          const q = i / 6,
            y = 33 - k * 0.75 * (1 - (2 * q - 1) ** 2);
          return leaf(10 + q * 44, y, 11, 6, i % 2 ? -50 : -130, i % 3 ? C.grass : C.grassL, C.grassD, false);
        })
      );
    }),
  ],
  [
    /^染色的顶毡$/,
    sky(
      (t) =>
        mute(
          P("M8 58V36Q32 44 56 36V58Z", "#fbeedb") +
            S("M8 40Q32 48 56 40", H.teal, 3) +
            B(26, 42, 12, 16, 1, K.wood),
        ) +
        P("M5 38Q9 14 32 12T59 38Q32 46 5 38Z", "#fbeedb") +
        P("M13 28Q18 14 32 12T51 28Q32 34 13 28Z", mix("#fbeedb", "#6fb0a8", t)) +
        S("M32 12V41M22 14Q14 24 12 39M42 14Q50 24 52 39", H.ropeD, 1.5) +
        O(32, 12, 5, K.woodL, 1.8),
    ),
  ],
  [
    /^屋旁晾着衣服$/,
    sky(
      (t) =>
        mute(
          pg(
            [
              [2, 58],
              [2, 32],
              [13, 20],
              [25, 32],
              [25, 58],
            ],
            K.wall,
            1,
          ) + S("M1 34L13 18L28 34", K.tile, 4.6),
        ) +
        on(
          t,
          S("M57 58V26", K.woodD, 3.4) +
            S("M25 32Q41 39 57 29", "#cdb48a", 1.8) +
            [
              ["#cf8a78", 29, 35],
              ["#fbf3dc", 38, 36],
              ["#8fabbd", 47, 34],
            ]
              .map(([c, x, y]) => P(`M${x} ${y}h7.600v15q-1.900 2-3.800 0t-3.800 0Z`, c as string))
              .join(""),
        ),
    ),
  ],
  [/^两座塔差多高$/, sky((t) => gateTop("teeth", L(0, 17, t)))],
  [
    /^木台多高$/,
    sky((t) => {
      const k = L(0, 15, t);
      return (
        mute(G(whole(yurt({})), `translate(0 ${f(-k)})`)) +
        (k > 0.3
          ? B(4, 57 - k, 56, k + 1, 1, K.wood) +
            B(3, 56 - k, 58, 3, 1.2, K.woodL) +
            many(8, (_, q) => S(`M${f(L(8, 56, q))} ${f(60 - k)}V57`, K.woodD, 1.4))
          : "")
      );
    }),
  ],
  [
    /^顶上的望台$/,
    sky(
      (t) =>
        mute(G(whole(treehouse({ deck: 18 })), "translate(6 14) scale(.8)")) +
        on(
          t,
          S("M32 26V12", K.woodD, 3) +
            B(23, 13.5, 18, 3, 1, K.wood) +
            S("M24 14V3M40 14V3M24 8.500H40", K.woodL, 1.7) +
            P("M20 4L32-7L44 4Z", K.tile),
        ),
    ),
  ],
  /* 高脚屋、车站 */
  [/^架多高$/, sky((t) => show(stilts({ legs: L(5, 26, t) }), "leg")), at("stilt-house")],
  [/^露台多深$/, sky((t) => show(stilts({ deck: L(3, 20, t) }), "deck", "rail"))],
  [/^栏杆$/, sky((t) => show(stilts({ rail: t, deck: 16 }), "rail")), at("stilt-house")],
  [/^屋檐伸多远$/, sky((t) => show(stilts({ over: L(0, 10, t), deck: 4 }), "roof")), at("stilt-house")],
  [/^墙上的救生圈$/, sky((t) => show(stilts({ buoy: t, deck: 5 }), "buoy"))],
  [
    /^柱子多高$/,
    sky((t) => show(nook("station", { h: L(9, 30, t), w: 28 }), "front", "back")),
    at("station"),
  ],
  [
    /^台子多高$/,
    sky(
      (t) =>
        mute(G(whole(nook("station", { h: 17, w: 28 })), `translate(0 ${f(-L(2, 13, t) + 2)})`)) +
        B(6, 60 - L(2, 13, t), 52, L(2, 13, t) + 2, 1, K.stone) +
        B(6, 60 - L(2, 13, t), 52, 2, 1, K.stoneL),
    ),
    at("station|onsen"),
  ],
  [
    /^屋檐伸多远$/,
    sky(
      (t) =>
        mute(B(18, 34, 28, 24, 1, "#9a6d53")) +
        P(`M${f(16 - L(0, 13, t))} 36Q22 32 26 18H38Q42 32 ${f(48 + L(0, 13, t))} 36Z`, H.slate) +
        S(`M${f(16 - L(0, 13, t))} 36H${f(48 + L(0, 13, t))}`, H.slateD, 3),
    ),
    at("station|onsen"),
  ],
  [
    /^背面的窗$/,
    sky(
      (t) =>
        mute(
          B(8, 28, 48, 28, 1, K.wood) +
            pg(
              [
                [4, 30],
                [10, 12],
                [54, 12],
                [60, 30],
              ],
              K.tile,
              1.6,
            ),
        ) + on(t, windowAt(22, 42, 1.1) + windowAt(42, 42, 1.1)),
    ),
  ],
];

/* ---------- 几选一 ---------- */
const pick = (l: Record<string, () => string>) =>
  Object.fromEntries(Object.entries(l).map(([k, d]) => [k, sky(d)]));
const flat = (l: Record<string, () => string>) =>
  Object.fromEntries(Object.entries(l).map(([k, d]) => [k, paper(d)]));
/** 一扇门，门头上各种棚 */
const canopy = (kind: string) =>
  wallUp() +
  P(arch(32, 62, 27, 42), K.stoneL) +
  P(arch(32, 62, 20, 38), "#9a6238") +
  S("M27 61V31M32 61V28M37 61V31", "#7d4c2c", 1.6) +
  (kind === "board"
    ? pg(
        [
          [13, 25],
          [18, 14],
          [46, 14],
          [51, 25],
        ],
        K.woodL,
        1.4,
      ) +
      S("M22 15L19 25M28 15L26.500 25M36 15L37.500 25M42 15L45 25", K.wood, 1.4) +
      S("M17 36L21 26M47 36L43 26", K.woodD, 2.6)
    : kind === "gable"
      ? S("M13 62V24M51 62V24", K.wood, 4) +
        pg(
          [
            [18, 23],
            [32, 11],
            [46, 23],
          ],
          K.wallD,
          1,
        ) +
        S("M9 25L32 6L55 25", K.tile, 6)
      : kind === "cloth"
        ? many(5, (i) =>
            P(
              `M${11 + i * 8.4} 13h8.400l${f((i - 1.5) * 0.9)} 11q${f(-4.4)} 6 ${f(-8.8)} 0Z`,
              i % 2 ? "#fffaf0" : H.teal,
            ),
          ) + B(10, 11, 44, 3, 1.4, K.wood)
        : "");
/** 屋子旁边接一间 */
const wing = (kind: string) => {
  const house =
    pg(
      [
        [24, 58],
        [24, 32],
        [39, 16],
        [54, 32],
        [54, 58],
      ],
      K.wall,
      1,
    ) +
    S("M21 34L39 14L57 34", K.tile, 5) +
    doorAt(40, 58.6, 9, 14);
  if (kind === "none") return G(house, "translate(-7 0)");
  return (
    mute(house, 0.35) +
    (kind === "shed"
      ? S("M7 58V44", K.wood, 3) +
        many(3, (j) =>
          many(
            3 - (j > 1 ? 1 : 0),
            (i) =>
              O(12 + i * 4.8 + (j % 2) * 1.6, 55.5 - j * 4.4, 2.5, H.cut) +
              O(12 + i * 4.8 + (j % 2) * 1.6, 55.5 - j * 4.4, 1.1, K.wood),
          ),
        )
      : B(6, 43, 18, 15, 0.8, K.wallD) + windowAt(14, 50, 0.7)) +
    pg(
      [
        [3, 45],
        [22, 32.5],
        [27, 32.5],
        [27, 37],
        [6, 47],
      ],
      K.tile,
      1.4,
    )
  );
};
const creeper = (kind: string) =>
  wallUp(K.wallD) +
  (kind === "none"
    ? windowAt(32, 30, 2.1)
    : many(18, (i) => {
        const x = 8 + ((i * 17) % 48),
          y = 58 - ((i * 23) % 50);
        return leaf(x, y, 15, 8, i % 2 ? -40 : -140, [C.grass, C.grassD, C.grassL][i % 3], C.grassX, false);
      }) +
      (kind === "rose"
        ? [
            [14, 44],
            [28, 22],
            [44, 36],
            [50, 14],
            [24, 56],
            [38, 52],
          ]
            .map(([x, y]) => flower(x, y, 6.4, kinds.pink))
            .join("")
        : ""));
const flue = (iron: boolean) =>
  B(-2, 40, 68, 30, 0, K.tile) +
  many(6, (i) => S(`M${2 + i * 12} 44v9M${8 + i * 12} 55v9`, K.tileD, 1.6)) +
  (iron
    ? B(26, 10, 12, 34, 1.4, "#a19c99") +
      B(33, 10, 5, 34, 1.4, "#7b7775", 0.7) +
      B(24, 25, 16, 4, 1.4, "#c4beb8") +
      P("M20 9H44L32 0Z", "#8f8a88")
    : masonry("M20 46V12H44V46Z", 20, 12, 24, 34, 9, 6.6) + B(16, 7, 32, 7, 1.6, K.stoneL));
/** 磨坊的一片帆 */
const sail = (kind: string) =>
  G(
    (kind === "plank"
      ? [0, 1, 2]
          .map((i) =>
            P(
              `M${-9 + i * 6.2} -6L${-12 + i * 8.2} -56H${-4.6 + i * 8.2}L${-3.6 + i * 6.2} -6Z`,
              i % 2 ? "#e9cfa6" : "#dcba8a",
            ),
          )
          .join("")
      : P("M0-6H9L13-56H0Z", "#fff6e2") + (kind === "cloth" ? P("M0-6H-9L-13-56H0Z", "#f1e2c4") : "")) +
      S("M-9-6L-13-56H13L9-6Z", K.wood, 2.4) +
      S(
        kind === "half"
          ? "M-10-16H0M-10.800-26H0M-11.600-36H0M-12.400-46H0"
          : "M-10.400-22H10.400M-11.800-39H11.800",
        K.woodL,
        1.6,
      ) +
      S("M0 4V-58", K.woodD, 3.2),
    "translate(32 62)",
  );
const hat = (kind: string) =>
  mute(P("M17 60L20 34H44L47 60Z", K.wall)) +
  (kind === "tin"
    ? P("M14 36Q14 12 32 12T50 36Q32 40 14 36Z", "#b3bec0") +
      S("M32 12V37M23 15Q19 24 20 37M41 15Q45 24 44 37", "#8f9da2", 1.6)
    : kind === "dome"
      ? P("M13 36Q13 11 32 11T51 36Q32 42 13 36Z", K.tile) +
        S("M15 28Q32 33 49 28M20 19Q32 23 44 19", K.tileD, 1.8)
      : cone(32, 35, 20, 24));
/** 台子上的亭顶 */
const lid = (kind: string) => {
  const posts = mute(S("M15 58V34M49 58V34M25 54V34M39 54V34", K.wood, 3.4) + B(10, 55, 44, 4, 1, K.woodL));
  return (
    posts +
    (kind === "gable"
      ? pg(
          [
            [17, 33],
            [32, 17],
            [47, 33],
          ],
          K.wood,
          1,
        ) + S("M9 36L32 12L55 36", K.tile, 6)
      : kind === "dome"
        ? P("M7 35Q8 13 32 13T57 35Q32 41 7 35Z", K.tile) +
          S("M10 27Q32 32 54 27M17 19Q32 22 47 19", K.tileD, 1.7) +
          O(32, 12, 2.4, K.woodL)
        : kind === "none"
          ? S("M13 40H51M13 47H51", K.wood, 2.4)
          : cone(32, 34, 24, 21))
  );
};
const crown = (kind: string) => {
  const body = masonry("M19 60L21 32H43L45 60Z", 18, 30, 30, 32, 8, 5.6);
  return kind === "teeth"
    ? mute(body, 0.35) +
        B(16, 27, 32, 6, 1, K.stoneL) +
        [16, 25.5, 35, 43].map((x) => B(x, 19, 5.6, 9, 1, K.stone)).join("") +
        S("M32 20V6", K.woodD, 1.6) +
        P("M32.500 6l10 3.500l-10 3.500Z", H.red)
    : kind === "room"
      ? mute(body, 0.35) +
        B(14, 22, 36, 13, 1, K.wall) +
        S("M14 22.500H50M14 34.500H50M15 22V35M49 22V35M27 22V35M37 22V35", K.woodD, 2) +
        windowAt(21, 28.5, 0.62) +
        windowAt(43, 28.5, 0.62) +
        cone(32, 22, 22, 17)
      : mute(body, 0.35) +
        (kind === "dome"
          ? P("M13 33Q13 12 32 12T51 33Q32 39 13 33Z", K.tile) +
            S("M16 26Q32 31 48 26M21 18Q32 21 43 18", K.tileD, 1.7) +
            O(32, 11, 2.2, K.woodL)
          : cone(32, 32, 19, 24));
};
const bands = (spiral: boolean) => {
  const d = "M18 62L23 8H41L46 62Z";
  return (
    P(d, "#fdf4e0") +
    clip(
      d,
      spiral
        ? many(5, (i) =>
            pg(
              [
                [8, 74 - i * 20],
                [56, 50 - i * 20],
                [56, 40 - i * 20],
                [8, 64 - i * 20],
              ],
              H.red,
              0.4,
            ),
          )
        : [48, 30, 12]
            .map((y) => P(`M8 ${y}Q32 ${y + 4} 56 ${y}V${y + 9}Q32 ${y + 13} 8 ${y + 9}Z`, H.red))
            .join(""),
    ) +
    clip(d, B(37, 0, 20, 64, 0, "#8a5a4a", 0.18))
  );
};
const gateway = (kind: string) =>
  kind === "roof"
    ? whole(lodge(22))
    : kind === "arch"
      ? p.archOf(9, 13, 9, 1.1)
      : stick(15, 59, 15, 20, 6) +
        stick(49, 59, 49, 20, 6) +
        stick(5, 19, 59, 19, 6.4) +
        S("M26 22v7M38 22v7", H.ropeD, 1.4) +
        B(21, 28, 22, 9, 1.6, K.woodL) +
        B(21, 34.5, 22, 2.5, 1.2, K.wood);
const plate = (kind: string) =>
  B(6, 55, 52, 6, 1, K.stoneL) +
  (kind === "round"
    ? S("M32 56V22", K.wood, 3.4) + O(32, 18, 13, H.blue) + O(32, 18, 9.4, "#fffaf0") + O(32, 18, 4.4, H.blue)
    : S("M14 56V18M50 56V18", K.wood, 3.6) +
      B(8, 17, 48, 22, 2, K.wood) +
      B(11, 20, 42, 16, 1, "#fffaf0") +
      B(11, 29, 42, 4, 0, H.blue) +
      O(32, 31, 3, "#fffaf0") +
      O(32, 31, 1.7, H.blue) +
      O(25, 24.5, 1.7, K.woodD) +
      O(32, 24.5, 1.7, K.woodD) +
      O(39, 24.5, 1.7, K.woodD) +
      B(5, 13.5, 54, 4.6, 1.8, K.woodD));
/** 吊着的圆招牌 */
const signboard = (kind: string) => {
  const hang =
    S("M6 9H54M22 10V17M42 10V17", K.iron, 3) + O(32, 37, 21, "#7d5a46") + O(32, 37, 18, "#96705a");
  if (kind === "none") return S("M6 9H54", K.iron, 3, 0.5);
  return (
    hang +
    (kind === "pretzel"
      ? S("M24 47Q14 34 24 29Q32 27 36 37L42 48M40 47Q50 34 40 29Q32 27 28 37L22 48", "#e3a55c", 4)
      : kind === "loaf"
        ? O(32, 37, 13, "#e3a55c", 8) + S("M25 40L28 33M31 41L34 33M37 40L40 34", "#fbe3b4", 2)
        : kind === "wheat"
          ? S("M32 50V26", "#d9a452", 2) +
            many(
              4,
              (i) =>
                leaf(32, 45 - i * 5, 9, 4.4, -35, "#f0c46c", "#d9a452", false) +
                leaf(32, 45 - i * 5, 9, 4.4, -145, "#f0c46c", "#d9a452", false),
            )
          : kind === "cup"
            ? P("M22 32H40L37 46H25Z", "#fff6e6") +
              S("M40 34q7 1 5 5t-7 3", "#fff6e6", 2.4) +
              S("M28 28q2-2 0-5M34 28q2-2 0-5", "#fff6e6", 1.8)
            : kind === "hammer"
              ? S("M24 48L36 32", "#dcb27c", 4) +
                pg(
                  [
                    [30, 28],
                    [35, 23],
                    [46, 33],
                    [41, 38],
                  ],
                  "#b3adaa",
                  1.4,
                )
              : S("M24 47Q18 26 32 25T40 47", "#c9c2bc", 4.6))
  );
};
const beside = (kind: string) =>
  kind === "twin"
    ? whole(silo({ step: 0.7 }))
    : kind === "shed"
      ? whole(silo({ h: 36 })) +
        pg(
          [
            [42, 58],
            [42, 45],
            [62, 45],
            [62, 58],
          ],
          K.wallD,
          1,
        ) +
        pg(
          [
            [40, 46],
            [43, 36],
            [62, 36],
            [64, 46],
          ],
          K.tile,
          1.4,
        ) +
        windowAt(52, 52, 0.7)
      : whole(silo({ h: 36 }));
/** 放大的一排垛子 */
const teethRow = (kind: string) =>
  masonry("M-2 40H66V66H-2Z", -2, 40, 68, 26, 13, 8.4) +
  B(-2, 35, 68, 7, 1.6, K.stoneL) +
  [3, 25, 47]
    .map((x) =>
      kind === "flat"
        ? B(x, 14, 14, 22, 1.4, K.stone) + B(x + 1, 14, 12, 3, 1.2, K.stoneL)
        : kind === "point"
          ? pg(
              [
                [x, 36],
                [x, 18],
                [x + 7, 6],
                [x + 14, 18],
                [x + 14, 36],
              ],
              K.stone,
              1.4,
            ) + S(`M${x + 0.6} 17.500L${x + 7} 6.500L${x + 13.4} 17.500`, K.stoneL, 2.4)
          : pg(
              [
                [x, 36],
                [x - 2, 6],
                [x + 7, 20],
                [x + 16, 6],
                [x + 14, 36],
              ],
              K.stone,
              1.4,
            ) + S(`M${x - 1.6} 6.600L${x + 7} 20L${x + 15.6} 6.600`, K.stoneL, 2.4),
    )
    .join("");
/** 小城堡：几座塔怎么摆、主楼戴不戴顶、旁边有没有厅。dim 里的压淡 */
const fort = (o: { plan?: string; crown?: string; hall?: boolean; dim?: boolean } = {}) => {
  const { plan = "trio", crown = "teeth", hall = false, dim = false } = o,
    soft = dim ? (q: string) => mute(q, 0.6) : (q: string) => q,
    keep = rampart(17, 47, 34, 5) + portal(9, 15, 0.1),
    hat = crown === "roof" ? P("M13 35L32 15L51 35Z", K.tile) + P("M34 17L51 35H38Z", K.tileD, 0.8) : "";
  return (
    (hall
      ? pg(
          [
            [44, 60],
            [44, 46],
            [62, 46],
            [62, 60],
          ],
          K.stone,
          1,
        ) +
        pg(
          [
            [41, 47],
            [47, 37],
            [63, 37],
            [67, 47],
          ],
          K.tile,
          1.4,
        ) +
        windowAt(56, 53, 0.6)
      : "") +
    soft(
      plan === "quad"
        ? turret(17, 20, 5, true, true, 60, false) +
            turret(47, 14, 5, true, true, 60, false) +
            keep +
            turret(11, 32, 6) +
            turret(53, 32, 6)
        : plan === "pair"
          ? keep + turret(14, 18, 9) + turret(52, 36, 5, true, true, 60, false)
          : turret(33, 17, 6, true, true, 60, false) +
            keep +
            turret(13, 30, 6.5) +
            (hall ? "" : turret(51, 30, 6.5)),
    ) +
    hat
  );
};
const gateTop = (kind: string, d = 0) => {
  const base = rampart(12, 52, 34, 6) + portal(16, 18, 0.7) + turret(10, 28 - d, 7.5) + turret(54, 28, 7.5);
  return kind === "room"
    ? mute(base, 0.6) +
        B(15, 21, 34, 14, 1, K.wall) +
        S("M15 21.500H49M15 34.500H49M16 22V34M48 22V34M27 22V34M37 22V34", K.woodD, 2) +
        windowAt(32, 28, 0.7) +
        pg(
          [
            [12, 22],
            [18, 10],
            [46, 10],
            [52, 22],
          ],
          K.tile,
          1.6,
        ) +
        S("M15 17H49", K.tileD, 1.4)
    : base;
};
const steeple = (kind: string) => {
  const body = mute(
    masonry("M20 62L22 34H42L44 62Z", 19, 34, 26, 28, 7, 5.4) + B(25, 38, 14, 12, 5, "#5a4a44"),
    0.5,
  );
  return (
    body +
    (kind === "tiled"
      ? cone(32, 35, 19, 23)
      : B(18, 29, 28, 5.6, 1, K.stoneL) +
        [18.5, 25.8, 33.2].map((x) => B(x, 22, 6, 8, 1, K.stone)).join("") +
        B(40.5, 22, 6, 8, 1, K.stone) +
        (kind === "spire"
          ? cone(32, 28, 10, 26) +
            [18, 46]
              .map((x) => P(`M${x - 4} 24L${x} 10L${x + 4} 24Z`, K.tile) + B(x - 3.5, 23, 7, 7, 1, K.stone))
              .join("")
          : S("M32 24V5", K.woodD, 1.8) + P("M33 5l12 4.500l-12 4.500Z", H.red)))
  );
};
const wallTop = (kind: string) =>
  kind === "teeth"
    ? rampart(-4, 68, 34, 7)
    : mute(rampart(-4, 68, 38, 7), 0.45) +
      B(-4, 24, 72, 13, 0, "#6d5648") +
      many(6, (i) => S(`M${4 + i * 11.4} 24V38`, K.wood, 3)) +
      S("M-2 32H66", K.woodL, 2) +
      pg(
        [
          [-6, 25],
          [-6, 12],
          [70, 12],
          [70, 25],
        ],
        K.tile,
        1,
      ) +
      S("M-4 18.500H68", K.tileD, 1.5) +
      many(9, (i) => S(`M${i * 8} 19v6M${4 + i * 8} 12.500v5.500`, K.tileD, 1.2));

export const homePicks: Pick[] = [
  [
    /^垛子的样子$/,
    pick({
      flat: () => teethRow("flat"),
      point: () => teethRow("point"),
      swallow: () => teethRow("swallow"),
    }),
  ],
  [
    /^塔怎么摆$/,
    pick({ trio: () => fort(), quad: () => fort({ plan: "quad" }), pair: () => fort({ plan: "pair" }) }),
  ],
  [
    /^主楼顶上$/,
    pick({
      teeth: () => fort({ dim: true }) + rampart(20, 44, 34, 5),
      roof: () => fort({ crown: "roof", dim: true }),
    }),
  ],
  [/^旁边的厅$/, pick({ none: () => fort(), hall: () => fort({ hall: true, dim: true }) }), at("castle")],
  [
    /^旁边的厅$/,
    pick({
      none: () => whole(belfry({ h: 27, loft: 12 })),
      hall: () =>
        mute(G(whole(belfry({ h: 27, loft: 12 })), "translate(-11 0)")) +
        pg(
          [
            [34, 60],
            [34, 45],
            [56, 45],
            [56, 60],
          ],
          K.stone,
          1,
        ) +
        pg(
          [
            [31, 46],
            [38, 35],
            [55, 35],
            [60, 46],
          ],
          K.tile,
          1.4,
        ) +
        windowAt(47, 53, 0.7),
    }),
  ],
  [/^门洞上面$/, pick({ teeth: () => gateTop("teeth"), room: () => gateTop("room") })],
  [
    /^塔尖$/,
    pick({ tiled: () => steeple("tiled"), teeth: () => steeple("teeth"), spire: () => steeple("spire") }),
  ],
  [/^墙头上$/, pick({ teeth: () => wallTop("teeth"), walk: () => wallTop("walk") })],
  [
    /^旁边连着$/,
    pick({
      none: () => whole(yurt({})),
      twin: () =>
        G(whole(yurt({})), "translate(-3 26) scale(.56)") +
        G(whole(yurt({})), "translate(15 11.500) scale(.8)"),
    }),
  ],
  [
    /^门口的棚$/,
    flat({
      none: () => canopy("none"),
      board: () => canopy("board"),
      gable: () => canopy("gable"),
      cloth: () => canopy("cloth"),
    }),
  ],
  [/^侧屋$/, pick({ none: () => wing("none"), shed: () => wing("shed"), room: () => wing("room") })],
  [
    /^爬墙的藤$/,
    flat({ none: () => creeper("none"), green: () => creeper("green"), rose: () => creeper("rose") }),
  ],
  [/^烟囱的料$/, pick({ stone: () => flue(false), iron: () => flue(true) })],
  [
    /^井架$/,
    pick({
      roof: () => whole(well(17, { pail: 0.9 })),
      cone: () =>
        masonryBand(16, 42, 32, 16) +
        S("M20 43V28M44 43V28", K.wood, 3.4) +
        cone(32, 29, 22, 20) +
        B(14, 40, 36, 4.6, 1.6, K.stoneL),
      arch: () =>
        masonryBand(16, 42, 32, 16) +
        S("M18 42Q18 12 32 12T46 42", K.wood, 4) +
        S("M32 14V28", H.ropeD, 1.4) +
        P("M27 28H37L36 37H28Z", K.woodL) +
        B(14, 40, 36, 4.6, 1.6, K.stoneL),
    }),
  ],
  [
    /^塔顶$/,
    pick({
      cone: () => crown("cone"),
      dome: () => crown("dome"),
      teeth: () => crown("teeth"),
      room: () => crown("room"),
    }),
    at("tower"),
  ],
  [
    /^帽子$/,
    pick({ cone: () => hat("cone"), dome: () => hat("dome"), tin: () => hat("tin") }),
    at("mill|silo"),
  ],
  [/^帆的样子$/, flat({ cloth: () => sail("cloth"), half: () => sail("half"), plank: () => sail("plank") })],
  [
    /^灯室的帽子$/,
    pick({
      mix: () => G(hat("cone"), "translate(-12 10) scale(.8)") + G(hat("dome"), "translate(24 12) scale(.8)"),
      cone: () => hat("cone"),
      dome: () => hat("dome"),
    }),
  ],
  [/^塔帽的样子$/, pick({ cone: () => hat("cone"), dome: () => hat("dome") })],
  [/^条纹怎么走$/, pick({ rings: () => bands(false), spiral: () => bands(true) })],
  [
    /^架在什么上$/,
    pick({
      legs: () =>
        mute(G(whole(nook("coop", { h: 12, w: 28, d: 14 })), "translate(0 -14)"), 0.35) +
        S("M14 58V44M42 58V44M54 54V40", K.wood, 3.6),
      wheels: () =>
        mute(G(whole(nook("coop", { h: 12, w: 28, d: 14 })), "translate(0 -12)"), 0.35) +
        [18, 42].map((x) => O(x, 52, 7.6, K.wood) + O(x, 52, 5.4, H.cut) + O(x, 52, 1.8, K.woodD)).join(""),
    }),
  ],
  [
    /^门的做法$/,
    pick({ roof: () => gateway("roof"), arch: () => gateway("arch"), logs: () => gateway("logs") }),
  ],
  [
    /^棚子的样子$/,
    pick({
      tent: () => whole(market({ rise: 14, post: 28 })),
      lean: () =>
        S("M16 58V32M48 58V16", K.wood, 3.6) +
        many(6, (i) =>
          pg(
            [
              [8 + i * 7.4, 32],
              [15.4 + i * 7.4, 32],
              [18.6 + i * 6.6, 14],
              [12 + i * 6.6, 14],
            ],
            i % 2 ? "#fffaf0" : H.blue,
            0.3,
          ),
        ) +
        B(12, 46, 36, 12, 1, K.woodL),
      umbrella: () =>
        B(30.4, 18, 3.4, 40, 1, K.wood) +
        many(5, (i) =>
          P(
            `M${f(4 + i * 11.2)} 30Q${f(13 + i * 7.6)} 12 32 8Q${f(20.6 + i * 7.6)} 12 ${f(15.2 + i * 11.2)} 30q-5.600 5-11.200 0Z`,
            i % 2 ? "#fffaf0" : H.red,
          ),
        ) +
        O(32, 7.5, 2.6, K.woodL) +
        B(12, 46, 40, 12, 1, K.woodL) +
        [18, 27, 37, 46].map((x, i) => O(x, 44.5, 3.4, i % 2 ? H.gold : H.red)).join(""),
    }),
  ],
  [
    /^怎么上去$/,
    pick({
      ladder: () => whole(treehouse({ deck: 20 })),
      stairs: () =>
        mute(whole(treehouse({ deck: 20 })), 0.35) +
        S("M14 60L30 39M22 60L38 39", K.wood, 2.6) +
        many(5, (i) => S(`M${16 + i * 3.2} ${57 - i * 4.2}h9`, K.woodL, 2.4)),
    }),
  ],
  [
    /^顶的样子$/,
    pick({
      hip: () => lid("hip"),
      dome: () => lid("dome"),
      gable: () => lid("gable"),
      none: () => lid("none"),
    }),
  ],
  [
    /^栏杆的样子$/,
    flat({
      bars: () => S("M4 18H60M4 48H60", K.wood, 5) + many(6, (i) => S(`M${9 + i * 9.2} 20V46`, K.woodL, 4)),
      cross: () =>
        S("M8 18L30 48M30 18L8 48M34 18L56 48M56 18L34 48", K.woodL, 3.8) +
        S("M4 18H60M4 48H60M32 18V48", K.wood, 5),
    }),
  ],
  [/^几个角$/, flat({ 6: () => corner(6), 8: () => corner(8) })],
  [
    /^台子的样子$/,
    flat({
      long: () =>
        pg(
          [
            [6, 40],
            [22, 22],
            [60, 22],
            [44, 40],
          ],
          "#dccba9",
          2,
        ) +
        pg(
          [
            [6, 40],
            [44, 40],
            [44, 48],
            [6, 48],
          ],
          "#bca681",
          1,
        ) +
        pg(
          [
            [44, 40],
            [60, 22],
            [60, 30],
            [44, 48],
          ],
          "#a08c69",
          1,
        ),
      round: () => O(32, 40, 27, "#bca681", 13) + O(32, 33, 27, "#dccba9", 13),
    }),
    at("temple"),
  ],
  [/^站牌$/, pick({ board: () => plate("board"), round: () => plate("round") })],
  [
    /^招牌$/,
    flat(
      Object.fromEntries(
        ["pretzel", "loaf", "wheat", "cup", "hammer", "horseshoe", "none"].map((k) => [
          k,
          () => signboard(k),
        ]),
      ),
    ),
  ],
  [
    /^棚顶上$/,
    pick({
      cup: () => show(kiosk({ cup: 1.4, h: 21 }), "cup"),
      ball: () => mute(whole(kiosk({ cup: 0 }))) + O(32, 22, 4, K.woodL),
    }),
  ],
  [
    /^旁边的小屋$/,
    pick({ none: () => whole(dome({ w: 15 })), room: () => show(dome({ home: 1, w: 14 }), "home") }),
    at("observatory"),
  ],
  [
    /^旁边挨着$/,
    pick({ none: () => beside("none"), twin: () => beside("twin"), shed: () => beside("shed") }),
  ],
  [
    /^台上$/,
    pick({
      open: () => whole(watch({ legs: 18, w: 14, room: 14 })),
      hut: () =>
        whole(watch({ legs: 18, w: 14, room: 14 })) +
        B(22, 27, 20, 12, 0.8, "#c08a5c") +
        windowAt(32, 33, 0.8),
    }),
  ],
];
/** 从上往下看的一圈柱子 */
function corner(n: number) {
  const pts = Array.from({ length: n }, (_, i): Pt => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [32 + Math.sin(a) * 25, 32 - Math.cos(a) * 25];
  });
  return (
    pg(pts, K.stone, 3) +
    pg(
      pts.map(([x, y]): Pt => [32 + (x - 32) * 0.8, 32 + (y - 32) * 0.8]),
      K.stoneL,
      2,
    ) +
    pts
      .map(
        ([x, y]) =>
          O(32 + (x - 32) * 0.84, 32 + (y - 32) * 0.84, 3.6, "#b0644f") +
          O(32 + (x - 32) * 0.84 - 0.8, 32 + (y - 32) * 0.84 - 0.8, 1.5, "#d39a84"),
      )
      .join("")
  );
}
