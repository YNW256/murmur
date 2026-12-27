/** 画成一圈铺满的那几样：石板、砖、碎石、木板、麦田、油菜花田、湖。都是俯看 */
import { B, C, G, L, O, P, R, S, box, clip, ease, f, inside, many, mix, turf, type Art, zoom } from "./kit";
import { bead, disc as log, rosette, tile } from "./knobs-rocks";
import * as p from "./parts";
import { grass, mute, soil, type Pick, type Rule } from "./stage";

const { K } = p;
const TURN = Math.PI * 2;
/** 圆环上的一块：两个半径，从 a 到 b（弧度） */
const slice = (
  x: number,
  y: number,
  r0: number,
  r1: number,
  a: number,
  b: number,
  c: string,
  round = 1.4,
) => {
  const at = (r: number, q: number) => `${f(x + Math.cos(q) * r)} ${f(y + Math.sin(q) * r)}`;
  return `<path d="M${at(r0, a)}L${at(r1, a)}A${f(r1)} ${f(r1)} 0 0 1 ${at(r1, b)}L${at(r0, b)}A${f(r0)} ${f(r0)} 0 0 0 ${at(r0, a)}Z" fill="${c}" stroke="${c}" stroke-width="${f(round)}" stroke-linejoin="round"/>`;
};
/** 一圈 n 块。每一块下边压一道暗，看着有厚薄 */
const rimOf = (
  x: number,
  y: number,
  r0: number,
  r1: number,
  n: number,
  tone: (i: number) => string,
  o: { gap?: number; turn?: number; round?: number; dark?: string } = {},
) => {
  const { gap = 2, turn = 0.1, round = 1.4, dark = K.stoneX } = o,
    /* 圆角的描边也占地方，缝要连它一起算 */
    half = (gap + round) / 2 / ((r0 + r1) / 2);
  return many(n, (i) => {
    const a = turn + (i / n) * TURN + half,
      b = turn + ((i + 1) / n) * TURN - half;
    return (
      G(slice(x, y, r0 + 0.7, r1 - 0.7, a, b, mix(tone(i), dark, 0.6), round), "translate(0 1.300)") +
      slice(x, y, r0 + 0.7, r1 - 0.7, a, b, tone(i), round)
    );
  });
};
const stone = (i: number) => mix(K.stoneD, K.stoneL, 0.35 + R(i + 4) * 0.55),
  brick = (i: number) => mix(K.brickD, K.brickL, 0.25 + R(i + 9) * 0.65),
  timber = (i: number) => mix(K.wood, K.woodL, R(i + 2) * 0.6),
  pebble = (i: number) => [K.stoneD, K.stoneL, "#9aa7b4", K.stone, "#d8c2a4"][i % 5];

/* ---------- 四种铺面，画在圆心 (32, 32) 的圆里 ---------- */
const disc = (r: number) => `M${32 - r} 32a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** 石板：大小错开的一片，从外往里排 */
const SLABS: [x: number, y: number, rx: number, ry: number][] = [
  [20, 23, 6.4, 5.4],
  [33.5, 18.6, 7, 4.8],
  [45.6, 25, 5.4, 6.4],
  [45, 39.5, 6.2, 5.8],
  [33, 46, 7, 4.6],
  [19.4, 39.4, 6.2, 7],
  [32.4, 32.4, 7.4, 6.6],
];
const slabs = (hole = 0) =>
  SLABS.map(([x, y, rx, ry], i) => {
    const k = ease(Math.hypot(x - 32, y - 32) + 5, hole, hole + 5);
    return k < 0.02 ? "" : p.slab(x, y, rx * k, ry * k, i, stone(i), 0);
  }).join("");
/** 砖纹：way 是哪一种，w 是砖长 */
const pattern = (way: string, w = 13, turn = 0) => {
  const h = w / 2,
    at = (x: number, y: number, up: boolean, i: number) =>
      up
        ? p.brick(x + 0.5, y + 0.5, h - 1.3, w - 1.5, brick(i))
        : p.brick(x + 0.5, y + 0.5, w - 1.3, h - 1.5, brick(i)),
    n = Math.ceil(52 / h);
  let s = "";
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const id = i * 37 + j * 11 + 900,
        x = 32 + i * h,
        y = 32 + j * h,
        near = Math.hypot(x + h - 32, y + h - 32) < 50;
      if (!near) continue;
      if (way === "bone") {
        const k = (((i - j) % 4) + 4) % 4;
        if (k === 0) s += at(x, y, false, id);
        else if (k === 3) s += at(x, y, true, id);
      } else if (way === "mat") {
        if (i % 2 || j % 2) continue;
        for (const q of [0, 1])
          s += (i / 2 + j / 2) % 2 ? at(x + q * h, y, true, id + q) : at(x, y + q * h, false, id + q);
      } else if (!(i % 2)) s += at(x + (j % 2 ? h : 0), y, false, id);
    }
  return turn ? G(s, `rotate(${turn} 32 32)`) : s;
};
/** 横着的一排排木板，接头错开 */
const planks = (deg = 0, h = 7.4) =>
  G(
    many(Math.ceil(70 / h), (j) =>
      many(3, (i) => {
        const x = -8 + i * 30 - ((j * 11) % 30),
          y = -3 + j * h;
        return p.board(x, y, 29, h - 1.1, timber(i * 5 + j * 3));
      }),
    ),
    `rotate(${deg} 32 32)`,
  );
const stones = (n: number, r: number, hole = 0) =>
  many(n, (i) => {
    const a = i * 2.39996,
      q = r * Math.sqrt((i + 0.6) / n),
      [x, y] = [32 + Math.cos(a) * q, 32 + Math.sin(a) * q];
    return q < hole
      ? ""
      : O(x, y + 0.8, 2.7, mix(pebble(i), K.stoneX, 0.6), 2.1) + O(x, y, 2.7, pebble(i), 2.1);
  });
/** 田：一垄一垄的穗，gap 是垄距，deg 是朝哪。mid 从正中往两边排，垄距变的时候不跳 */
const rows = (crop: "wheat" | "rape", deg = 0, gap = 9.5, mid = false) => {
  const [dark, main, light] = crop === "wheat" ? ["#c08a34", "#e3b04c", "#f8da83"] : [C.sunD, C.sun, C.sunL];
  return G(
    many(mid ? Math.ceil(40 / gap) * 2 + 1 : Math.ceil(76 / gap) + 1, (q) => {
      const j = mid ? q - Math.ceil(40 / gap) : q,
        y = 32 + (mid ? j : j - Math.ceil(76 / gap) / 2) * gap;
      return (
        S(`M-14 ${f(y + 1.8)}H78`, C.grassD, 4.2) +
        many(19, (i) => {
          const x = -10 + i * 4.8 + (j % 2 ? 2.4 : 0);
          return crop === "wheat"
            ? O(x, y, 2.9, dark, 1.9, 1, -28) + O(x + 0.3, y - 0.7, 2.5, i % 3 ? main : light, 1.5, 1, -28)
            : O(x, y + 0.5, 2.9, dark, 2.4) +
                O(x - 0.3, y - 0.4, 2.6, i % 3 ? main : light, 2.1) +
                O(x, y - 0.4, 0.8, dark);
        })
      );
    }),
    `rotate(${deg} 32 32)`,
  );
};

/** 几样起垄的庄稼，俯看是一条条的：每垄的颜色照着轮 */
const FIELDS: [id: string, colours: string[]][] = [
  ["tulip-field", ["#e8787c", "#f7d062", "#f6b3c4"]],
  ["lavender-field", ["#9c88d8", "#8b78cc"]],
  ["tea-field", [C.grass, "#7cb35c"]],
  ["corn-field", ["#8dbd5e", "#a9cf76"]],
  ["rice-field", ["#a9cf62", "#8dbd5e"]],
];
const beds = (colours: string[], deg = -8) =>
  G(
    many(9, (j) => {
      const y = -4 + j * 9,
        c = colours[j % colours.length];
      return (
        S(`M-14 ${f(y + 1.6)}H78`, mix(c, C.grassX, 0.45), 5.4) +
        S(`M-14 ${f(y)}H78`, c, 4.6) +
        many(10, (i) => O(-8 + i * 8 + (j % 2) * 4, y - 0.8, 1.9, mix(c, "#fffbe6", 0.4), 1.2))
      );
    }),
    `rotate(${deg} 32 32)`,
  );

/**
 * 一圈大小差不多的圆木。n 是几根：拖着变粗的时候别取整，让它一根根慢慢挤掉，不会突然少一根
 */
const logRing = (r: number, far = 27.5 - r, n = Math.round((TURN * far) / (r * 2.04))) =>
  many(n, (i, _, g) => {
    const a = (i / n) * TURN;
    return log(32 + Math.cos(a) * far, 32 + Math.sin(a) * far, r * g, {
      rings: 1,
      grey: i % 4 === 1 ? 0.7 : 0,
    });
  });
const TRUNKS: [x: number, y: number, r: number][] = [
    [23.4, 22.4, 5.6],
    [38.6, 20.4, 5],
    [44.4, 32.4, 5.4],
    [37.6, 43.4, 5.8],
    [23.6, 42, 5.4],
    [18.6, 32, 4],
    [31.2, 32, 6.2],
    [31, 21, 2.4],
    [44, 41, 2.2],
    [30.4, 45, 2.2],
    [38.6, 28, 2.2],
    [24.6, 32.6, 1.9],
  ],
  trunks = TRUNKS.map(([x, y, r], i) =>
    log(x, y, r, { rings: r > 3 ? 2 : 1, grey: i % 5 === 2 ? 0.7 : 0 }),
  ).join("");
/* 拼花的几种石子 */
const DARK = "#7f8794",
  WARM = "#d98f76",
  PALE = "#ece0cb",
  /** 一圈石子，顺着圈摆 */
  beadRing = (r: number, n: number, c: (i: number) => string, big = 1.9) =>
    many(n, (i, _, g) => {
      const a = (i / n) * TURN;
      return bead(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, big * g, c(i), (a * 180) / Math.PI + 90);
    }),
  /** 一圈花边：几朵小花，夹在两道深线中间 */
  bandOf = (w: number, out = 27, whole = true) => {
    const fit = (q: number) => (whole ? Math.round(q) : q),
      n = Math.max(5, fit((TURN * (out - w / 2)) / (w * 1.5)));
    return (
      many(n, (i, _, g) => {
        const a = (i / n) * TURN,
          r = out - w / 2;
        return rosette(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, w * 0.46 * g, i % 2 ? "#f6efe0" : WARM, 5);
      }) + beadRing(out - w - 1.4, fit((out - w) * 1.45), () => DARK, 1.7)
    );
  },
  /** 大团花：一瓣暖一瓣白，瓣和瓣之间是深的 */
  bloomOf = (r: number, n = 8) =>
    O(32, 32, r, mix(DARK, "#5f6673", 0.25)) +
    many(n, (i) => {
      const a = (i / n) * TURN - TURN / 4,
        c = i % 2 ? "#f6efe0" : WARM;
      return [0.36, 0.6, 0.82]
        .map((k, j) =>
          (j ? [-1, 1] : [0])
            .map((q) => {
              const b = a + (q * (j === 1 ? 0.155 : 0.17) * 8) / n;
              return bead(
                32 + Math.cos(b) * r * k,
                32 + Math.sin(b) * r * k,
                r * 0.145,
                c,
                (b * 180) / Math.PI,
                0.6,
              );
            })
            .join(""),
        )
        .join("");
    }) +
    bead(32, 32, r * 0.15, DARK, 0, 1),
  pales = many(40, (i) => {
    const a = i * 2.39996,
      r = 25 * Math.sqrt((i + 0.5) / 40);
    return bead(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1.9, PALE, i * 50);
  });
/** 草缝石板：一格一格摆正，缝里是绿的 */
const lawnOf = (size = 11.4) =>
  B(0, 0, 64, 64, 0, C.grass) +
  many(7, (j) =>
    many(7, (i) =>
      tile(
        32 + (i - 3.5) * size + 1.2,
        32 + (j - 3.5) * size + 1.2,
        size - 2.4,
        size - 2.4,
        stone(i * 3 + j),
      ),
    ),
  );

/* ---------- 首尾一碰就铺满：中间的草一圈圈让开 ---------- */
const fillOf =
  (body: (hole: number) => string, band: string, foot: string) =>
  (t: number): string => {
    const hole = 14.5 * (1 - ease(t, 0.05, 0.9));
    return (
      turf(32, 32.6, 29, foot, 1.2, 0.02) +
      body(hole) +
      band +
      (hole > 0.6
        ? turf(32, 32, hole, C.grass, 1.5, 0.05) + turf(31.6, 31, hole * 0.6, C.grassL, 1, 0.05)
        : "")
    );
  };
const stoneBand = rimOf(32, 32, 18.4, 27, 11, stone),
  brickBand = rimOf(32, 32, 19.4, 27, 22, brick, { gap: 1.1, round: 0.8, dark: "#6b3b30" }),
  boardBand = rimOf(32, 32, 21.4, 27, 10, timber, { gap: 0.9, round: 0.8, dark: K.woodD }),
  pebbleBand = many(19, (i) => {
    const a = (i / 19) * TURN,
      [x, y] = [32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24];
    return (
      O(x, y + 1.3, 3.7, mix(pebble(i), K.stoneX, 0.6), 3.2) +
      O(x, y, 3.7, pebble(i), 3.2) +
      O(x - 0.8, y - 0.9, 1.7, mix(pebble(i), K.rim, 0.55), 1.2)
    );
  });
const ripples =
  S("M17 27q4-3 8 0t8 0M31 40q4-3 8 0t8 0M36 24q3-2.400 6 0t6 0", K.waterL, 2.4) +
  S("M18 37q3-2.400 6 0", K.foam, 2.2);

/* ---------- 正中的花样 ---------- */
const roseOf = () =>
    rimOf(32, 32, 12, 26, 8, (i) => (i % 2 ? K.stoneL : mix(K.stone, K.stoneD, 0.2)), {
      gap: 1.7,
      round: 1.6,
    }) +
    O(32, 33.4, 9.6, K.stoneX) +
    O(32, 32, 9.6, K.stoneL) +
    O(30.4, 30, 5.8, K.rim),
  sunOf = () =>
    rimOf(32, 32, 22.4, 28, 16, () => mix(K.brickD, K.brick, 0.35), {
      gap: 1.2,
      round: 0.8,
      dark: "#6b3b30",
    }) +
    rimOf(32, 32, 8, 21.4, 10, (i) => (i % 2 ? K.brickL : mix(K.brick, K.brickD, 0.3)), {
      gap: 1.3,
      round: 1,
      dark: "#6b3b30",
    }) +
    O(32, 33, 6.4, "#a96650") +
    O(32, 32, 6.4, "#f0c3a4"),
  petalOf = () => {
    const egg = (a: number, r: number, c: string, along: boolean, k = 1) =>
      G(
        O(0, 1, 3 * k, mix(c, K.stoneX, 0.55), 1.8 * k) + O(0, 0, 3 * k, c, 1.8 * k),
        `translate(${f(32 + Math.cos(a) * r)} ${f(32 + Math.sin(a) * r)}) rotate(${f((a * 180) / Math.PI + (along ? 0 : 90))})`,
      );
    return (
      O(32, 32, 28, C.soilD) +
      many(5, (q) => {
        const mid = (q / 5) * TURN - Math.PI / 2;
        return (
          [10, 15.4, 20.8].map((r) => egg(mid + TURN / 10, r, "#77889b", false, r / 15 + 0.12)).join("") +
          [
            [9.6, 0],
            [14.6, -0.2],
            [14.6, 0.2],
            [20.4, -0.24],
            [20.4, 0],
            [20.4, 0.24],
          ]
            .map(([r, a]) => egg(mid + a, r, "#f3ead7", true))
            .join("")
        );
      }) +
      many(24, (i) => egg((i / 24) * TURN, 26, "#cf9a72", false, 0.98)) +
      many(5, (i) => egg((i / 5) * TURN + 0.3, 3.2, "#cf9a72", true, 0.8))
    );
  };
/** 选“不要”：正中也照平常那样铺 */
const around = (ground: string, mid: string) => inside(B(0, 0, 64, 64, 0, ground) + mid);

export const lots: Rule[] = [
  [/画成一圈就铺满/, grass(fillOf((h) => slabs(h), stoneBand, C.soil)), /flagstones/],
  [/画成一圈就铺满/, grass(fillOf(() => clip(disc(20), pattern("bone", 9, 45)), brickBand, C.soil)), /brick/],
  [
    /画成一圈就铺满/,
    grass(fillOf((h) => O(32, 32, 22, C.soilL) + stones(26, 19, h), pebbleBand, C.soil)),
    /gravel/,
  ],
  [/画成一圈就铺满/, grass(fillOf(() => clip(disc(22), planks(0, 6.4)), boardBand, C.soil)), /board/],
  [/画成一圈就铺满/, grass(fillOf(() => trunks, logRing(3.6), C.soil)), /log-path/],
  [
    /画成一圈就铺满/,
    grass(
      fillOf(
        () => O(32, 32, 27, C.soilL) + pales + bloomOf(13),
        beadRing(26.4, 38, () => K.stone, 2.1) + bandOf(6.6, 24.6),
        C.soil,
      ),
    ),
    /mosaic/,
  ],
  [
    /画成一圈就铺满/,
    grass(
      fillOf(
        () => clip(disc(23), lawnOf()),
        rimOf(32, 32, 23, 27.4, 14, stone, { gap: 1.2, round: 1 }),
        C.grassD,
      ),
    ),
    /lawn/,
  ],
  [/画成一圈就铺满/, grass(fillOf(() => clip(disc(26), rows("wheat", -8)), "", C.soil)), /wheat/],
  [/画成一圈就铺满/, grass(fillOf(() => clip(disc(26), rows("rape", -8)), "", C.soil)), /rapeseed/],
  ...FIELDS.map(([id, c]): Rule => [
    /画成一圈就铺满/,
    grass(fillOf(() => clip(disc(26), beds(c)), "", id === "rice-field" ? K.waterD : C.soil)),
    new RegExp(`^${id}$`),
  ]),
  [
    /画成一圈就铺满/,
    grass(
      fillOf(
        () => O(32, 32, 26.6, K.waterD) + O(32, 33, 25.6, K.water) + ripples,
        O(9, 41, 5, K.stoneD, 4) +
          O(8.4, 39.8, 4.6, K.stone, 3.4) +
          O(50, 12, 4.4, K.stoneD, 3.6) +
          O(49.6, 11, 4, K.stoneL, 3),
        C.soil,
      ),
    ),
    /stream/,
  ],
  /* 压边多宽：里面压淡，边上那一圈本色 */
  [
    /压边多宽/,
    grass((t) => {
      const w = L(3, 14, t);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        mute(clip(disc(28 - w), O(32, 32, 28, C.soilL) + slabs()), 0.5) +
        rimOf(32, 32, 28 - w, 28, 11, stone)
      );
    }),
    /flagstones/,
  ],
  [
    /压边多宽/,
    grass((t) => {
      const w = L(3.4, 14, t);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        mute(clip(disc(27.4 - w), pattern("bone", 11, 45)), 0.45) +
        rimOf(32, 32, 28 - w, 28, 24, brick, { gap: 1, round: 0.8, dark: "#6b3b30" })
      );
    }),
    /brick/,
  ],
  [
    /压边多宽/,
    grass((t) => {
      const w = L(2.6, 11, t);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        mute(clip(disc(27.6 - w), planks(0, 7)), 0.45) +
        rimOf(32, 32, 28 - w, 28, 9, timber, { gap: 1, round: 0.8, dark: K.woodD })
      );
    }),
    /board/,
  ],
  [
    /压边多宽/,
    grass((t) => {
      const w = 10 * t;
      return (
        turf(32, 32.6, 30, C.grassD, 1.2, 0.02) +
        mute(clip(disc(28 - w), lawnOf()), 0.4) +
        (w > 0.8 ? rimOf(32, 32, 28 - w, 28, 14, stone, { gap: 1.2, round: Math.min(1, w * 0.4) }) : "")
      );
    }),
    /lawn/,
  ],
  [
    /压边的木桩多粗/,
    grass((t) => {
      const r = L(1.8, 6.4, t);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        mute(clip(disc(28.6 - r * 2), trunks), 0.45) +
        logRing(r, 28.4 - r, (TURN * (28.4 - r)) / (r * 2.04))
      );
    }),
    /log-path/,
  ],
  [
    /花边多宽/,
    grass((t) => {
      const w = L(3.4, 13, t);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        O(32, 32, 28, C.soilL) +
        mute(clip(disc(26 - w), pales), 0.35) +
        bandOf(w, 27.4, false)
      );
    }),
    /mosaic/,
  ],
  [
    /压边的石头多大/,
    grass((t) => {
      const r = L(1.7, 6, t),
        n = (TURN * (28 - r)) / (r * 2.15);
      return (
        turf(32, 32.6, 30, C.soil, 1.2, 0.02) +
        O(32, 32, 27, C.soilL) +
        mute(stones(20, 27 - r * 2.2), 0.4) +
        many(n, (i, _, g) => {
          const a = (i / n) * TURN,
            [x, y] = [32 + Math.cos(a) * (28 - r), 32 + Math.sin(a) * (28 - r)];
          return zoom(
            O(x, y + r * 0.34, r, mix(pebble(i), K.stoneX, 0.65), r * 0.86) +
              O(x, y, r, pebble(i), r * 0.86) +
              O(x - r * 0.22, y - r * 0.26, r * 0.5, mix(pebble(i), K.rim, 0.55), r * 0.34),
            g,
            x,
            y,
          );
        })
      );
    }),
  ],
  [/两垄隔多远/, soil((t) => rows("wheat", 0, L(7, 21, t), true)), /wheat/],
  [/两垄隔多远/, soil((t) => rows("rape", 0, L(7.4, 21, t), true)), /rapeseed/],
];

/** 圆角的一块地，长边横着 */
const plot = box(5, 13, 54, 38, 9);
const laidOn = (inner: string, rim: string): Art =>
  grass(
    () =>
      P(box(2.5, 10.5, 59, 43, 11), C.soil) +
      clip(plot, inner) +
      `<path d="${plot}" fill="none" stroke="${rim}" stroke-width="3.400"/>`,
  );
const field = (inner: string): Art => grass(() => P(box(2.5, 10.5, 59, 43, 11), C.soil) + clip(plot, inner));
export const lotPicks: Pick[] = [
  [
    /正中的花样/,
    {
      rose: soil(() => roseOf()),
      none: soil(() => many(1, () => G(slabs(), "translate(-17 -17) scale(1.540)"))),
    },
    /flagstones/,
  ],
  [
    /正中的花样/,
    { sun: soil(() => sunOf()), none: ["soil", () => around(C.soil, pattern("bone", 15, 45))] },
    /brick/,
  ],
  [
    /正中的花样/,
    { petal: soil(() => petalOf()), none: ["soil", () => around(C.soilL, stones(30, 34))] },
    /gravel/,
  ],
  [
    /正中的花样/,
    {
      stump: soil(
        () =>
          mute(
            [
              [8, 10, 8],
              [30, 4, 7],
              [54, 9, 9],
              [58, 32, 7.4],
              [55, 55, 9],
              [31, 60, 7],
              [8, 54, 9],
              [5, 32, 7],
            ]
              .map(([x, y, r]) => log(x, y, r, { rings: 2 }))
              .join(""),
            0.45,
          ) +
          log(32, 32, 17.5, { rings: 5 }) +
          [20, 150, 265]
            .map((a) => G(P("M32 32L47.500 30.200V33.800Z", "#8a6242"), `rotate(${a} 32 32)`))
            .join(""),
      ),
      none: soil(() => G(trunks, "translate(-19 -19) scale(1.600)")),
    },
    /log-path/,
  ],
  [
    /正中的花样/,
    {
      rose: soil(() => beadRing(27, 40, () => DARK, 2) + bloomOf(24)),
      none: ["soil", () => around(C.soilL, G(pales, "translate(-40 -40) scale(2.250)"))],
    },
    /mosaic/,
  ],
  [
    /铺满时的砖纹/,
    Object.fromEntries(
      ["bone", "mat", "bond"].map((k): [string, Art] => [
        k,
        ["soil", () => around(C.soil, pattern(k, 17, k === "bone" ? 45 : 0))],
      ]),
    ),
  ],
  [
    /铺满时板朝哪/,
    {
      long: laidOn(planks(0, 7), K.woodD),
      cross: laidOn(planks(90, 7), K.woodD),
      slant: laidOn(planks(-40, 7), K.woodD),
    },
  ],
  ...(["wheat", "rape"] as const).map((k): Pick => [
    /铺满时垄朝哪/,
    { long: field(rows(k, 0, 9.4)), cross: field(rows(k, 90, 9.4)), slant: field(rows(k, -40, 9.4)) },
    k === "wheat" ? /wheat/ : /rapeseed/,
  ]),
  ...FIELDS.map(([id, c]): Pick => [
    /铺满时垄朝哪/,
    { long: field(beds(c, 0)), cross: field(beds(c, 90)), slant: field(beds(c, -40)) },
    new RegExp(`^${id}$`),
  ]),
];
