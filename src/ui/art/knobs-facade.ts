/** 房子外头看得见的那些数：瓦、草皮顶、石墙脚、几扇窗、门靠哪边、烟囱、檐角。各座房子画各自的样子 */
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
  clamp,
  clip,
  f,
  flower,
  inside,
  kinds,
  land,
  many,
  mix,
  type Art,
} from "./kit";
import { beacon, doorAt, thatch, timber, tower, windmill, windowAt } from "./knobs-build";
import { stoneFace, grey } from "./knobs-wall";
import { K } from "./parts";
import {
  H,
  air,
  mute,
  on,
  show,
  showStone,
  sky,
  whole,
  type Draw,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";

/** 从 a 变到 b，每走一格放大的倍数一样 */
const grow = (a: number, b: number, t: number) => a * (b / a) ** t;
/** 满幅，四边裁齐 */
const full = (d: Draw): Art => ["paper", (t, v) => inside(d(t, v))],
  /** 顶上也裁齐：凑得近，屋顶画不下 */
  close = (d: Draw): Art => ["sky", (t, v) => inside(land(56) + d(t, v))];

/* ---------- 瓦 ---------- */
/** 一片瓦，(x, y) 是下沿正中。下头圆，左上一道亮 */
const tileAt = (x: number, y: number, w: number, h: number, c: string, turn = 0) => {
  const r = w / 2,
    d = `M${f(-r)} ${f(-h)}H${f(r)}V${f(-r * 0.62)}Q${f(r)} 0 0 0T${f(-r)} ${f(-r * 0.62)}Z`;
  return G(
    G(P(d, mix(c, "#7a3a30", 0.5)), `translate(${f(w * 0.03)} ${f(w * 0.09)})`) +
      P(d, c) +
      P(
        `M${f(r)} ${f(-h)}V${f(-r * 0.62)}Q${f(r)} 0 0 0Q${f(r * 0.56)} ${f(-r * 0.3)} ${f(r * 0.56)} ${f(-r * 0.9)}V${f(-h)}Z`,
        K.tileD,
        0.3,
      ) +
      S(`M${f(-r * 0.56)} ${f(-h * 0.6)}V${f(-r * 0.86)}`, mix(c, "#fff1dc", 0.5), Math.max(1, w * 0.1), 0.9),
    `translate(${f(x)} ${f(y)}) rotate(${f(turn)})`,
  );
};
/** 满幅一面瓦顶，正中一片的下沿在 (32, 42)。w 一片多宽，messy 铺得多乱 */
const tiles = (w: number, messy = 0) => {
  const step = w * 0.8,
    rows = Math.ceil(46 / step) + 1,
    cols = Math.ceil(38 / w) + 1;
  return (
    B(-4, -4, 72, 72, 0, mix(K.tileD, "#5a2f2a", 0.3)) +
    /* 下头的先铺，上头的压着它 */
    many(rows * 2 + 1, (a) => {
      const j = rows - a,
        y = 42 + j * step;
      return y < -6 || y - w * 1.5 > 68
        ? ""
        : many(cols * 2 + 1, (b) => {
            const i = b - cols,
              q = i * 7 + j * 13 + 200,
              x = 32 + (i + (j % 2 ? 0.5 : 0)) * w;
            return x + w < -2 || x - w > 66
              ? ""
              : tileAt(
                  x + (R(q + 5) - 0.5) * w * 0.3 * messy,
                  y + (R(q + 1) - 0.42) * w * 0.62 * messy,
                  w * (0.95 + (R(q + 9) - 0.5) * 0.24 * messy),
                  w * 1.4,
                  mix(K.tileD, K.tileL, 0.34 + R(q) * 0.5),
                  (R(q + 3) - 0.5) * 34 * messy,
                );
          });
    })
  );
};

/* ---------- 草皮顶 ---------- */
/** 屋檐的断面，和“草顶厚度”同一个机位：木椽上一层土，土上长草。h 草多高，n 几朵花 */
const turfRoof = (h: number, n = 0) => {
  const ux = 0.88,
    uy = 0.475,
    at = (s: number, k: number): Pt => [46 + ux * s + uy * k, 47 + uy * s - ux * k],
    line = (p: Pt[]) => p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L"),
    /* 一排草：根在坡上，都朝天长 */
    row = (k: number, m: number, seed: number, c: string[], q: number) =>
      many(m, (i) => {
        const [x, y] = at(-58 + (i * 61) / (m - 1), k),
          u = R(i * 3 + seed);
        return blade(
          x,
          y + 1.5,
          h * q * (0.72 + u * 0.5) + 1.4,
          L(3.4, 6, clamp(h / 24)),
          (u - 0.4) * h * 0.3 + 1,
          c[i % c.length],
        );
      });
  return (
    P("M-2 20L30 38V68H-2Z", "#fbefd6") +
    P("M-2 20L30 38V49L-2 31Z", "#e0c99e") +
    B(24, 36, 6, 34, 1, K.wood) +
    B(27.4, 36, 2.6, 34, 1, K.woodD, 0.7) +
    B(3, 43, 14, 16, 1.8, K.wood) +
    B(5.1, 45.1, 9.8, 11.8, 1, K.glow) +
    S("M10 45V57M5 51H15", K.wood, 1.6) +
    /* 椽子、土层 */
    P(`M${line([at(-80, -5.4), at(-0.5, -5.4), at(-0.5, 0), at(-80, 0)])}Z`, "#9a6844") +
    P(`M${line([at(-80, 0), at(1, 0), at(2.4, 3), at(1.4, 6.6), at(-80, 6.6)])}Z`, "#a9764c") +
    many(7, (i) => {
      const [x, y] = at(-4 - i * 8.5, 2 + (i % 2) * 1.6);
      return O(x, y, 1.7, "#c99a68", 1.1, 1, 28);
    }) +
    row(6.4, 13, 4, [C.grassX, C.grassD], 1.06) +
    P(`M${line([at(-80, 5), at(1.8, 5), at(2, 7.6), at(-80, 8.4)])}Z`, C.grassD) +
    row(5.4, 12, 9, [C.grass, C.grassD, C.grass], 0.86) +
    row(4.4, 11, 17, [C.grass, C.grassL], 0.56) +
    many(n, (i, _, g) => {
      const [s, k, r] = [
          [-22, 1, 6.6],
          [-39, 1.1, 6],
          [-7, 1, 5.8],
          [-31, 1.75, 5.2],
          [-14, 1.8, 5.4],
          [-50, 1, 5.4],
          [-2, 1.7, 4.6],
          [-44, 1.7, 4.8],
        ][i % 8],
        [x, y] = at(s, 6),
        z = y - h * k - 2;
      return (
        S(`M${f(x)} ${f(y)}V${f(L(y, z, g))}`, C.grassD, 1.8) +
        flower(x, L(y, z, g), r * g, { elev: 66, ...[kinds.white, kinds.pink, kinds.yellow][i % 3] })
      );
    })
  );
};

/* ---------- 草顶的边 ---------- */
/** 凑近看的茅草檐口。rag 边多不齐，n 分成多少绺 */
const eaves = (rag: number, n: number) => {
  const w = 72 / n,
    lock = (i: number, back: boolean) => {
      const x = -4 + (i + (back ? 0.5 : 0)) * w,
        u = R(i * 3 + (back ? 40 : 7)),
        y = (back ? 41 : 39) + (i % 2 ? 1 : -1) * (0.35 + u * 0.65) * 13 * rag,
        c = back ? H.strawD : mix(H.straw, i % 2 ? H.strawL : H.strawD, 0.16 + R(i + 9) * 0.3);
      return (
        P(
          `M${f(x - w * 0.04)} -4H${f(x + w * 1.04)}V${f(y)}${[0.86, 0.7, 0.52, 0.36, 0.18, -0.04]
            .map((k, j) => `L${f(x + w * k)} ${f(y + (j % 2 ? 1.6 : -2.2) + (R(i * 7 + j) - 0.5) * 1.6)}`)
            .join("")}Z`,
          c,
        ) +
        (back
          ? ""
          : S(
              `M${f(x + w * 0.3)} -2V${f(y - 5)}M${f(x + w * 0.72)} 6V${f(y - 3)}`,
              H.strawL,
              Math.max(0.9, Math.min(2, w * 0.13)),
              0.85,
            ) +
            S(`M${f(x + w * 1.0)} -4V${f(y - w * 0.3)}`, H.strawD, Math.max(0.9, Math.min(1.8, w * 0.12))))
      );
    };
  return (
    B(-2, 20, 68, 50, 0, "#fbefd6") +
    B(-2, 20, 68, 24, 0, "#dcc496") +
    mute(windowAt(20, 56, 1.35, 0) + B(42, 46, 14, 24, 1.4, K.wood) + S("M49 47V68", K.woodD, 1.6), 0.3) +
    many(n + 1, (i) => lock(i, true)) +
    many(n, (i) => lock(i, false)) +
    S("M-2 13Q32 16 66 13", "#a8752a", 2.6, 0.8)
  );
};

/* ---------- 烟囱 ---------- */
/** 凑近看屋顶：一根大烟囱从屋脊后面冒出来，冒着烟 */
const chimney = (t: number, red: boolean) => {
  const puffAt = (x: number, y: number, r: number) =>
      O(x - r * 0.6, y + r * 0.2, r * 0.66, C.cloud) +
      O(x + r * 0.6, y + r * 0.24, r * 0.6, C.cloud) +
      O(x, y - r * 0.1, r * 0.88, C.cloud),
    brickAt = (x: number, y: number, w: number, i: number) =>
      B(x, y, w, 5.6, 1.2, mix(K.stone, i % 2 ? K.stoneL : K.stoneD, 0.5)),
    dome = "M-6 72C-6 48 12 38 32 38S70 48 70 72Z",
    slope = "M-4 41H68V70H-4Z";
  return (
    on(
      t,
      G(
        puffAt(34, 11, 4.8) + puffAt(22, 6, 6.8),
        `translate(${f(38 * (1 - t))} ${f(16 * (1 - t))}) scale(${f(t)})`,
      ) +
        B(33, 22, 17, 36, 1, K.stoneX) +
        many(6, (j) =>
          j % 2
            ? brickAt(33.4, 24.4 + j * 6.2, 10, j) + brickAt(44, 24.4 + j * 6.2, 5.6, j + 1)
            : brickAt(33.4, 24.4 + j * 6.2, 5.4, j) + brickAt(39.4, 24.4 + j * 6.2, 10.2, j + 1),
        ) +
        B(44.6, 22, 5.4, 36, 1, "#4c4a52", 0.22) +
        B(30.6, 19, 21.8, 6.4, 1.8, K.stoneD) +
        B(30.6, 19, 21.8, 3.8, 1.8, K.stoneL),
    ) +
    mute(
      red
        ? P(dome, H.red) +
            clip(
              dome,
              P("M46 28Q60 44 54 72H76V28Z", H.redD, 0.6) +
                [
                  [14, 53, 5.4],
                  [30, 47, 4.2],
                  [34, 60, 5.6],
                  [51, 55, 5.2],
                  [2, 64, 5],
                ]
                  .map(([x, y, r]) => O(x, y, r, "#fffaf0"))
                  .join(""),
            )
        : P(slope, K.tileD) +
            clip(
              slope,
              many(4, (a) => {
                const j = 3 - a;
                return many(8, (i) =>
                  tileAt(
                    -2 + (i + (j % 2) * 0.5) * 10,
                    53 + j * 8,
                    9.6,
                    14,
                    mix(K.tileL, K.tile, ((i * 5 + j * 3) % 7) / 6),
                  ),
                );
              }),
            ) +
            B(-4, 38.6, 72, 6, 2.4, K.tileD) +
            many(8, (i) => B(-3 + i * 9.6, 38, 8.8, 5, 2.2, K.tile)),
      0.3,
    )
  );
};

/* ---------- 石墙脚 ---------- */
/** 凑近看的墙根：灰泥墙底下砌着石头，h 是砌到多高 */
const plinth = (h: number) => {
  const y = 60 - h,
    r = 10.6;
  return (
    B(-2, -2, 68, 70, 0, "#f8ead0") +
    O(14, 12, 12, "#fdf4e2", 4, 1, -8) +
    O(50, 22, 11, "#ecd9b4", 3.6, 1, -8) +
    /* 一扇窗，让人看出是墙 */
    mute(
      B(22, -9, 22, 24, 2, K.wood) + B(25, -6, 16, 18, 1.2, K.glow) + S("M33-6V12M25 4H41", K.wood, 2),
      0.35,
    ) +
    clip(
      `M-2 ${f(y)}H66V66H-2Z`,
      B(-2, y, 68, 70, 0, "#77716f") +
        many(6, (j) =>
          many(6, (i) => {
            const w = 15.4,
              x = -8 + (i - (j % 2) * 0.5) * w,
              q = 60 - (j + 1) * r,
              a = (R(i * 3 + j * 7) - 0.5) * 3;
            return stoneFace(
              [
                [x + 0.6 + a, q + 0.7],
                [x + w - 0.6 + (R(i * 3 + 3 + j * 7) - 0.5) * 3, q + 0.7],
                [x + w - 0.6 + (R(i * 3 + 3 + j * 7) - 0.5) * 3, q + r - 0.7],
                [x + 0.6 + a, q + r - 0.7],
              ],
              grey(i + j * 5),
              i + j * 3,
              2.6,
            );
          }),
        ),
    ) +
    /* 压顶的一条石头 */
    B(-3, y - 3.4, 70, 5.4, 1.6, K.stoneD) +
    B(-3, y - 3.4, 70, 3.2, 1.6, K.rim) +
    P("M-2 59Q32 56.500 66 59V68H-2Z", C.soil)
  );
};

/* ---------- 房子的一面 ---------- */
type Pane = [x: number, y: number, size: number, kind?: 0 | 1 | 2];
/** 开了 n 扇窗：开了的亮着，还能再开的留个淡影，一扇都没有时也看得出在数窗 */
const panes = (n: number, at: Pane[]) =>
  at
    .map(([x, y, k, kind = 0], i) => {
      const g = clamp(n - i);
      return (
        (g < 1 ? G(mute(windowAt(x, y, k, kind), 0.62), "", 0.5 * (1 - g)) : "") +
        (g > 0.02 ? windowAt(x, y, k * g, kind) : "")
      );
    })
    .join("");
type Kind = "cottage" | "hut" | "timbered-house" | "thatched-cottage" | "barn" | "chapel";
const FACE: Record<
  Kind,
  { wall: string; dark: string; roof: string; rim: string; plank?: boolean; beam?: boolean }
> = {
  cottage: { wall: K.wall, dark: K.wallD, roof: K.tile, rim: K.tileD },
  hut: { wall: "#c08a5c", dark: "#98663f", roof: K.tile, rim: K.tileD, plank: true },
  "timbered-house": { wall: K.wall, dark: K.wallD, roof: K.tile, rim: K.tileD, beam: true },
  "thatched-cottage": { wall: K.wall, dark: K.wallD, roof: H.straw, rim: H.strawD },
  barn: { wall: "#b9594a", dark: "#97453a", roof: H.slate, rim: H.slateD, plank: true },
  chapel: { wall: K.wall, dark: K.wallD, roof: K.tile, rim: K.tileD },
};
const skin = (k: Kind, d: string, x0: number, x1: number, y0: number) => {
  const s = FACE[k];
  return (
    P(d, s.wall) +
    clip(
      d,
      (s.plank
        ? many(Math.ceil((x1 - x0) / 5.6), (i) =>
            S(`M${f(x0 + 2.8 + i * 5.6)} -4V58`, mix(s.wall, "#5a3a28", 0.3), 1.2),
          )
        : "") +
        (s.beam
          ? S(
              `M${x0 + 1.4} -4V58M${x1 - 1.4} -4V58M${x0} ${y0}H${x1}M32 ${y0}V-4M${L(x0, x1, 0.26)} ${y0}L32 ${y0 - 13}L${L(x0, x1, 0.74)} ${y0}`,
              K.woodD,
              2.6,
            )
          : "") +
        many(9, (i) => B(x0 - 1 + i * 6.8, 52.6, 6.2, 6, 1.2, i % 2 ? K.stone : K.stoneL)),
    )
  );
};
/** 山墙那一面：wins 几扇窗，door 门在哪（没有就是背面），stack 烟囱 */
export const gable = (
  k: Kind,
  o: { wins?: number; door?: number; stack?: number; at?: Pt[] } = {},
): Parts => {
  const s = FACE[k],
    straw = k === "thatched-cottage",
    { wins = 0, door, stack = -1, at = [] } = o,
    d = "M8 58V31L32 10L56 31V58Z";
  return [
    [
      "stack",
      on(
        stack,
        B(41, 3, 8.6, 24, 1.2, K.stone) +
          B(46, 3, 3.6, 24, 1, K.stoneD, 0.7) +
          B(39.6, 0.6, 11.4, 4.6, 1.4, K.stoneL),
      ),
    ],
    ["wall", skin(k, d, 8, 56, 31)],
    ["door", door === undefined ? "" : doorAt(door, 58.6, 11, 17, k === "hut" ? K.woodL : K.stoneL)],
    ["win", many(wins, (i, _, g) => (at[i] ? windowAt(at[i][0], at[i][1], 0.98 * g) : ""))],
    [
      "roof",
      S("M3 36L32 9L61 36", s.rim, straw ? 11 : 8) +
        S("M2.500 34.500L32 7.500L61 34.500", s.roof, straw ? 7.5 : 5) +
        S("M4.500 31.500L31 7.500", mix(s.roof, "#fff1dc", 0.42), straw ? 2.4 : 1.8, 0.9),
    ],
  ];
};
/** 屋檐那一面：长长一坡屋顶，墙上一排窗 */
const flank = (k: Kind, wins: number, most: 3 | 4 | 5) => {
  const s = FACE[k],
    d = "M6 24H58V58H6Z",
    slope = "M10 3H54L62 27H2Z";
  const [xs, q] = (
    {
      /* 一共就几扇的画大一点，多的排密一点 */
      3: [[32, 18.5, 45.5], 1.06],
      4: [[26.2, 37.8, 14.6, 49.4], 0.92],
      5: [[32, 21.8, 42.2, 11.6, 52.4], 0.82],
    } as Record<number, [number[], number]>
  )[most];
  return (
    show([
      ["wall", skin(k, d, 6, 58, 24)],
      [
        "roof",
        P(slope, s.rim) +
          clip(
            slope,
            k === "thatched-cottage"
              ? many(24, (i) =>
                  S(`M${f(10 + i * 1.9)} 2L${f(2 + i * 2.6)} 28`, i % 2 ? H.strawL : H.straw, 2),
                )
              : many(3, (j) =>
                  many(11, (i) =>
                    B(
                      -4 + (i + (j % 2) * 0.5) * 6.6,
                      19 - j * 8.4,
                      6,
                      9.6,
                      2.4,
                      mix(s.roof, i % 2 ? "#fff1dc" : s.rim, 0.12 + R(i + j * 5) * 0.22),
                    ),
                  ),
                ),
          ) +
          S("M10 3H54", s.rim, 4),
      ],
    ]) +
    panes(
      wins,
      xs.map((x): Pane => [x, 41, q]),
    )
  );
};

/** 三扇以内，高高低低错开，不排成一双眼睛 */
const FRONT: Pane[] = [
    [46, 43, 0.98],
    [33, 43, 0.98],
    [35, 27, 0.9, 1],
    [24.5, 29, 0.8, 1],
  ],
  BACK: Pane[] = [
    [21, 42, 0.98],
    [40, 45, 0.98],
    [32, 24, 0.98, 1],
  ];
const faces = (name: RegExp, ids: Kind[], draw: (k: Kind, t: number, v: number) => string): Rule[] =>
  ids.map((k): Rule => [name, sky((t, v) => draw(k, t, v)), new RegExp(`^${k}$`)]);

/* ---------- 圆的几座：窗顺着墙绕一圈，或者一层层往上错 ---------- */
/** 圆墙摊平了看：门在左，窗往右一扇扇添 */
const round = (id: "mushroom" | "yurt", wins: number) => {
  const d = "M4 24H60L62 58H2Z",
    shroomy = id === "mushroom";
  return (
    mute(
      P(d, "#fbf1da") +
        clip(
          d,
          P("M44 20H66V60H47Z", "#e2d1ae", 0.7) +
            (shroomy
              ? many(9, (i) => B(1 + i * 7.2, 52.6, 6.4, 6, 1.2, i % 2 ? K.stone : K.stoneL))
              : S("M2 48Q32 52 62 48", H.rope, 2)),
        ) +
        (shroomy
          ? P("M-2 26C-2-4 14-12 32-12S66-4 66 26Q32 33-2 26Z", H.red) +
            [
              [12, 10, 5],
              [32, 14, 6],
              [51, 8, 5],
              [24, -2, 4],
              [44, 22, 3],
            ]
              .map(([x, y, r]) => O(x, y, r, "#fffaf0"))
              .join("")
          : P("M-2 26Q4 6 24-8H40Q60 6 66 26Q32 33-2 26Z", "#fff8e8") +
            S("M8 27Q14 8 27-8M24 29Q26 8 31-8M56 27Q50 8 37-8M40 29Q38 8 33-8", "#c98f5e", 2) +
            many(8, (i) =>
              P(
                `M${i * 8} ${f(28.6 + Math.sin((i / 7) * 3.1) * 1.6)}h8l-4 6Z`,
                i % 2 ? "#4f9f97" : "#6fb8ae",
              ),
            )) +
        (shroomy
          ? doorAt(13, 58.6, 10, 18)
          : B(7.5, 38, 12, 20.6, 1, K.wood) + S("M13.500 39V58", K.woodD, 1.2)),
      0.42,
    ) +
    panes(
      wins,
      [26.5, 36.5, 46.5, 56.5].map((x): Pane => [x, 43, 0.86, shroomy ? 1 : 0]),
    )
  );
};
/** 塔身：窗从下往上，一左一右 */
const climb = (body: string, wins: number, most: number, k: number) =>
  body +
  panes(
    wins,
    [45, 37.5, 30.5, 24, 18, 12.5]
      .slice(0, most)
      .map((y, i): Pane => [32 + [6, -5, 5, -4, 4, -3][i] * k, y, 0.74, 2]),
  );

/* ---------- 四坡顶的檐角 ---------- */
/** 小木屋正面：圆圆的一顶瓦，两边的檐角往下垂 */
const hipped = (droop: number) => {
  const y = 34,
    sag = (x: number) => droop * Math.abs((x - 32) / 30) ** 2.6,
    edge = Array.from({ length: 13 }, (_, i) => {
      const x = 62 - (i * 60) / 12;
      return `L${f(x)} ${f(y + sag(x))}`;
    }).join(""),
    d = `M2 ${f(y + droop)}C5 ${f(y - 12 + droop * 0.5)} 14 8 24 7H40C50 8 59 ${f(y - 12 + droop * 0.5)} 62 ${f(y + droop)}${edge}Z`;
  return (
    mute(
      B(11, y - 4, 42, 62 - y, 1.2, "#c08a5c") +
        many(7, (i) => S(`M${16 + i * 5.4} ${y}V58`, K.woodD, 1.1, 0.8)) +
        many(7, (i) => B(10.6 + i * 6.2, 53, 5.6, 5.4, 1, i % 2 ? K.stone : K.stoneL)) +
        doorAt(24, 58.6, 10, 16, K.woodL) +
        windowAt(42, 46, 0.8, 1),
      0.42,
    ) +
    P(d, K.tileD) +
    clip(
      d,
      /* 上头一排压着下头一排 */
      many(4, (j) =>
        many(13, (i) => {
          const x = -3 + (i + (j % 2) * 0.5) * 6;
          return tileAt(
            x,
            y + 0.6 + sag(x) * (1 - j * 0.24) - j * 7.4,
            5.8,
            9,
            mix(K.tileL, K.tile, ((i * 5 + j * 3) % 7) / 6),
          );
        }),
      ),
    ) +
    B(23, 4.6, 18, 4.4, 2, K.tileD)
  );
};

export const facade: Rule[] = [
  [/^瓦片(大小|多大)$/, full((t) => tiles(grow(9.5, 30, t)))],
  [/^瓦片参差$/, full((t) => tiles(16, t))],
  [/^顶上草高$/, air((t) => P("M-2 60Q32 57 66 60V68H-2Z", C.soil) + turfRoof(L(1.6, 25, t)))],
  [/^顶上小花$/, air((t) => P("M-2 60Q32 57 66 60V68H-2Z", C.soil) + turfRoof(9, L(0.5, 8, t)))],
  [/^石墙脚多高$/, full((t) => plinth(L(3, 43, t)))],
  /* 几扇窗 */
  ...faces(
    /^正面几扇窗$/,
    ["cottage", "hut", "thatched-cottage"],
    (k, _, v) => show(gable(k, { door: 17 })) + panes(v, FRONT.slice(0, k === "cottage" ? 4 : 3)),
  ),
  ...faces(/^背面几扇窗$/, ["cottage", "hut"], (k, _, v) => show(gable(k, { stack: 1 })) + panes(v, BACK)),
  ...faces(/^侧面几扇窗$/, ["timbered-house", "thatched-cottage"], (k, _, v) => flank(k, v, 3)),
  ...faces(/^侧面几扇窗$/, ["cottage", "hut", "barn"], (k, _, v) => flank(k, v, 4)),
  ...faces(/^侧面几扇窗$/, ["chapel"], (k, _, v) => flank(k, v, 5)),
  [
    /^二层几扇窗$/,
    sky(
      (_, v) =>
        mute(whole(timber({ h1: 13, h2: 20, jut: 7, blank: true })), 0.42) +
        panes(v, [
          [32, 35.5, 0.96],
          [17, 35.5, 0.96],
          [47, 35.5, 0.96],
        ]),
    ),
  ],
  [/^几扇窗$/, close((_, v) => round("mushroom", v)), /^mushroom-house$/],
  [/^几扇窗$/, close((_, v) => round("yurt", v)), /^yurt$/],
  [
    /^几扇窗$/,
    sky((_, v) => climb(showStone(tower(50, 21, 13, { wide: 1.12, narrow: 0.16 })), v, 6, 1.3)),
    /^tower$/,
  ],
  [
    /^几扇窗$/,
    sky((_, v) => climb(showStone(windmill(50, { wide: 1.14, len: 0.6, narrow: 0.2, up: 10 })), v, 5, 1.3)),
    /^mill$/,
  ],
  [
    /^几扇窗$/,
    sky((_, v) => climb(show(beacon({ h: 48, wide: 1.2, stripes: 0, narrow: 0.24 })), v, 4, 1.2)),
    /^lighthouse$/,
  ],
  /* 门在哪：墙不动，门从这头挪到那头，窗让到另一边 */
  ...faces(/^门靠(哪边|边多少)$/, ["cottage", "hut", "timbered-house", "thatched-cottage"], (k, t) => {
    const x = k === "cottage" ? L(16, 48, t) : L(32, 48, t);
    return (
      mute(whole(gable(k, { wins: 1, at: [[k === "cottage" ? L(46, 18, t) : 17, 43]] })), 0.42) +
      doorAt(x, 58.8, 13, 21, k === "hut" ? K.woodL : K.stoneL)
    );
  }),
  /* 烟囱 */
  [/^烟囱$/, close((t) => chimney(t, true)), /^mushroom-house$/],
  [/^烟囱$/, close((t) => chimney(t, false))],
  /* 草顶的边 */
  [/^草边多不齐$/, full((t) => eaves(t, 9))],
  [/^草分多细$/, full((t) => eaves(0.32, L(5, 17, t)))],
  /* 檐角、檐口 */
  [/^檐角垂多低$/, sky((t) => hipped(L(0, 17, t))), /^hut$/],
  [
    /^檐角垂多低$/,
    sky((t) => show(thatch({ droop: L(0, 15, t), thick: 7 }), "straw", "braid")),
    /^thatched-cottage$/,
  ],
  [
    /^屋檐伸多远$/,
    sky((t) => show(thatch({ reach: L(20.5, 31, t) }), "straw", "braid")),
    /^thatched-cottage$/,
  ],
];
