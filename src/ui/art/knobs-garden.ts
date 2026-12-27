/**
 * 园子里的花木：每一样先写清楚“一朵花长什么样、一片叶子长什么样”，
 * 再由同一套规矩画出几朵、几个花苞、一丛多宽、多高……同一样东西的每一张图都是同一朵花
 */
import { C, G, L, O, P, R, S, clamp, f, flower, leaf, many, mix, spin, zoom } from "./kit";
import * as p from "./parts";
import { bent, GREEN, SPRING } from "./trees";
import { air, measured, mute, on, paper, sky, soil, type Pt, type Rule } from "./stage";

type Head = (x: number, y: number, r: number) => string;
type Kit = {
  /** 哪几样东西用它 */ id: string;
  /** 一朵花（一根穗子），中心在 (x, y)，半径 r。穗子的 y 是穗顶 */ head: Head;
  /** 没开的 */ bud?: Head;
  /** 是一长串的：花占茎的上半截，头不在顶上一点 */ tall?: boolean;
  /** 一片叶子：从 (x, y) 朝 deg 长出去，长 l */ leaf?: (
    x: number,
    y: number,
    l: number,
    deg: number,
    i: number,
  ) => string;
  /** 叶子多宽、弯多少 */ blade?: [wide: number, bow: number];
  /** 茎 */ stem?: string;
};
const only = (id: string) => new RegExp(`^(${id})$`),
  RED = "#dc5a50",
  pick = (i: number) => (i % 2 ? [GREEN[1], GREEN[2]] : [SPRING[1], SPRING[2]]) as [string, string],
  /** 一圈花瓣，颜色只给一个主色 */
  round =
    (c: string, n: number, core: string, wide = 1): Head =>
    (x, y, r) =>
      flower(x, y, r, {
        c,
        l: mix(c, "#ffffff", 0.42),
        d: mix(c, "#7a4a6a", 0.24),
        core,
        coreD: mix(core, "#7a4a2a", 0.3),
        n,
        wide,
      }),
  /** 蛋形的花苞，绿托兜着 */
  budOf =
    (c: string): Head =>
    (x, y, r) =>
      O(x, y - r * 0.3, r * 0.62, c, r * 0.86) +
      O(x - r * 0.18, y - r * 0.55, r * 0.2, mix(c, "#ffffff", 0.5), r * 0.32) +
      P(
        `M${f(x - r * 0.66)} ${f(y - r * 0.3)}Q${f(x - r * 0.1)} ${f(y + r * 0.1)} ${f(x)} ${f(y - r * 0.5)}Q${f(x + r * 0.1)} ${f(y + r * 0.1)} ${f(x + r * 0.66)} ${f(y - r * 0.3)}Q${f(x + r * 0.6)} ${f(y + r * 0.8)} ${f(x)} ${f(y + r * 0.8)}Q${f(x - r * 0.6)} ${f(y + r * 0.8)} ${f(x - r * 0.66)} ${f(y - r * 0.3)}Z`,
        C.grassD,
      ),
  /** 口朝下的钟 */
  bell = (x: number, y: number, r: number, c: string, deg = 0, long = 1) =>
    spin(
      P(
        `M${f(x)} ${f(y - r * 0.9 * long)}C${f(x - r * 0.95)} ${f(y - r * 0.8 * long)} ${f(x - r * 0.6)} ${f(y + r * 0.2)} ${f(x - r * 1.02)} ${f(y + r * 0.72 * long)}Q${f(x - r * 0.5)} ${f(y + r * 0.96 * long)} ${f(x)} ${f(y + r * 0.72 * long)}T${f(x + r * 1.02)} ${f(y + r * 0.72 * long)}C${f(x + r * 0.6)} ${f(y + r * 0.2)} ${f(x + r * 0.95)} ${f(y - r * 0.8 * long)} ${f(x)} ${f(y - r * 0.9 * long)}Z`,
        c,
      ) +
        P(
          `M${f(x)} ${f(y - r * 0.9 * long)}C${f(x + r * 0.95)} ${f(y - r * 0.8 * long)} ${f(x + r * 0.6)} ${f(y + r * 0.2)} ${f(x + r * 1.02)} ${f(y + r * 0.72 * long)}Q${f(x + r * 0.5)} ${f(y + r * 0.96 * long)} ${f(x + r * 0.2)} ${f(y + r * 0.76 * long)}Z`,
          mix(c, "#4c3f7c", 0.24),
        ),
      deg,
      x,
      y,
    ),
  /** 一串挂在茎两边的东西，从上到下越来越大。one 画一个 */
  string =
    (n: number, one: (x: number, y: number, r: number, side: number) => string): Head =>
    (x, y, r) =>
      many(n, (i, _, g) =>
        one(
          x + (i % 2 ? 1 : -1) * r * 0.5,
          y + r * 0.4 + i * r * 0.62,
          r * (0.34 + i * 0.075) * g,
          i % 2 ? 1 : -1,
        ),
      ),
  /** 彼岸花：往后翻卷的细瓣，往外伸的长蕊 */
  claw: (curl?: number, n?: number) => Head =
    (curl = 1, n = 8) =>
    (x, y, r) =>
      many(10, (i) => {
        const a = ((i / 9) * 200 - 190) * (Math.PI / 180);
        return S(
          `M${f(x)} ${f(y)}Q${f(x + Math.cos(a) * r * 0.9)} ${f(y + Math.sin(a) * r * 0.7 + r * 0.2)} ${f(x + Math.cos(a) * r * 1.35)} ${f(y + Math.sin(a) * r * 1.25)}`,
          "#f0a27c",
          Math.max(1, r * 0.08),
        );
      }) +
      many(n, (i, _, g) => {
        const a = (i / Math.ceil(n)) * 360;
        return bent(
          x,
          y,
          r * 1.15 * g,
          r * 0.17,
          a - 90,
          (i < Math.ceil(n) / 2 ? 1 : -1) * L(20, 190, curl),
          i % 2 ? RED : "#ee7a62",
          mix(RED, "#7c2036", 0.24),
          false,
        );
      }) +
      O(x, y, r * 0.16, "#7a9a58"),
  /** 狗尾巴、蒲苇：一根毛茸茸的穗，y 是顶 */
  brush =
    (c: string, wide: number, long: number, bow = 0.5, hair = 1): Head =>
    (x, y, r) => {
      const n = 11,
        l = r * long,
        at = (s: number): Pt => [
          x + bow * r * 1.5 * (1 - s) ** 2,
          y + bow * r * 0.5 * (1 - s) ** 3 * 2 + s * l,
        ];
      return many(n, (i) => {
        const s = i / (n - 1),
          [u, v] = at(s),
          w = r * wide * Math.sin(Math.PI * (0.14 + s * 0.74)) ** 0.7;
        return (
          S(
            `M${f(u)} ${f(v)}l${f(-w - r * 0.2 * hair)} ${f(-r * 0.3)}M${f(u)} ${f(v)}l${f(w + r * 0.2 * hair)} ${f(-r * 0.3)}`,
            mix(c, "#ffffff", 0.4),
            Math.max(1.1, r * 0.11),
          ) + O(u, v, w * 0.8, i % 2 ? c : mix(c, "#ffffff", 0.2), l * 0.085)
        );
      });
    },
  /** 小脸：三色堇 */
  face: (blot?: number) => Head =
    (blot = 1) =>
    (x, y, r) =>
      O(x - r * 0.42, y - r * 0.42, r * 0.56, "#7c63bd") +
      O(x + r * 0.42, y - r * 0.42, r * 0.56, "#6a52a8") +
      O(x - r * 0.52, y + r * 0.2, r * 0.5, "#f8dc7a") +
      O(x + r * 0.52, y + r * 0.2, r * 0.5, "#efc75c") +
      O(x, y + r * 0.48, r * 0.62, "#f6d25c", r * 0.54) +
      [-1, 0, 1]
        .map((s) =>
          O(
            x + s * r * 0.36,
            y + r * (s ? 0.14 : 0.42),
            r * 0.2 * blot,
            "#4a2f66",
            r * 0.27 * blot,
            1,
            s * -50,
          ),
        )
        .join("") +
      O(x, y + r * 0.06, r * 0.13, "#fbe48a"),
  /** 水仙：六瓣，中间一只喇叭。long 是喇叭多长 */
  trumpet: (long?: number, twice?: number) => Head =
    (long = 0.7, twice = 0) =>
    (x, y, r) =>
      round("#fbe272", 6, "#f2b03e", 0.92)(x, y, r) +
      (twice > 0.02 ? G(round("#f7c95a", 7, "#ee9a36", 0.8)(x, y, r * 0.62 * twice), "") : "") +
      O(x, y + r * 0.1, r * L(0.26, 0.46, long), "#dc8f2c") +
      O(x, y - r * 0.02, r * L(0.24, 0.42, long), "#f8bf4a") +
      O(x, y, r * L(0.12, 0.24, long), "#c97526"),
  /** 芍药：圆圆的一大球瓣。full 是叠几层 */
  ruffle: (full?: number, c?: string) => Head =
    (full = 0.8, c = "#f2a0b9") =>
    (x, y, r) =>
      round(mix(c, "#b8507a", 0.16), 8, C.sun, 1.2)(x, y, r) +
      round(c, 7, C.sun, 1.2)(x, y, r * 0.8) +
      (full > 0.05
        ? O(x, y, r * 0.52 * full, mix(c, "#ffffff", 0.2)) +
          many(6, (i) => {
            const a = i * 1.047;
            return O(
              x + Math.cos(a) * r * 0.3 * full,
              y + Math.sin(a) * r * 0.3 * full,
              r * 0.22 * full,
              mix(c, "#ffffff", i % 2 ? 0.5 : 0.3),
            );
          }) +
          O(x, y, r * 0.2 * full, mix(c, "#ffffff", 0.55))
        : ""),
  /** 碎边的蓝花 */
  ragged: (n?: number) => Head =
    (n = 9) =>
    (x, y, r) =>
      many(n, (i, _, g) => {
        const a = (i / Math.ceil(n)) * 360;
        return spin(
          P(
            `M${f(x)} ${f(y)}L${f(x + r * 0.28)} ${f(y - r * 0.98 * g)}L${f(x + r * 0.1)} ${f(y - r * 0.8 * g)}L${f(x)} ${f(y - r * 1.05 * g)}L${f(x - r * 0.1)} ${f(y - r * 0.8 * g)}L${f(x - r * 0.28)} ${f(y - r * 0.98 * g)}Z`,
            i % 2 ? "#6484dc" : "#87a2ea",
          ),
          a,
          x,
          y,
        );
      }) +
      many(7, (i) =>
        O(
          x + Math.cos(i * 0.9) * r * 0.2,
          y + Math.sin(i * 0.9) * r * 0.2,
          r * 0.12,
          i % 2 ? "#5b4aa0" : "#7a66c0",
        ),
      ),
  /** 一颗果子 */
  berry = (x: number, y: number, r: number, c = "#5a6cb8") =>
    O(x, y, r, mix(c, "#33305c", 0.2)) +
    O(x - r * 0.1, y - r * 0.12, r * 0.85, c) +
    O(x - r * 0.34, y - r * 0.36, r * 0.24, "#ffffff", r * 0.2, 0.75);

/** 一叠圆瓣：一张图里要画十来朵的时候用，比 ruffle 省 */
const disc: Head = (x, y, r) =>
    O(x, y, r, "#b8404f") +
    O(x - r * 0.06, y - r * 0.08, r * 0.86, "#dc5a68") +
    O(x, y, r * 0.6, "#ea8088") +
    O(x, y, r * 0.42, "#dc5a68") +
    O(x, y, r * 0.2, "#f6b3b4"),
  /** 一粒五角的小白花，一笔画成 */
  star: Head = (x, y, r) =>
    P(
      "M" +
        many(10, (i) => {
          const a = i * 0.6283 - 1.571,
            q = i % 2 ? r * 0.5 : r;
          return `${i ? "L" : ""}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`;
        }) +
        "Z",
      C.white,
    ) + O(x, y, r * 0.24, "#d9cf86");
const strap: NonNullable<Kit["leaf"]> = (x, y, l, deg, i) =>
    bent(x, y, l, Math.max(1.8, l * 0.075), deg, (deg < -90 ? -1 : 1) * 26, ...pick(i), false),
  wide: NonNullable<Kit["leaf"]> = (x, y, l, deg, i) => leaf(x, y, l, l * 0.3, deg, ...pick(i)),
  /** 龟背竹：一颗大心，两边切几道口子 */
  split = (
    x: number,
    y: number,
    l: number,
    deg: number,
    cut = 0.8,
    n = 4,
    c: [string, string] = [GREEN[1], GREEN[2]],
  ) =>
    G(
      P("M0 0C-6-12 4-19 16-17C28-15 36-6 38 0C36 6 28 15 16 17C4 19-6 12 0 0Z", c[0]) +
        P("M0 0H38C36 6 28 15 16 17C4 19-6 12 0 0Z", c[1]) +
        many(n, (i, _, g) => {
          const u = L(8, 29, Math.ceil(n) > 1 ? i / (Math.ceil(n) - 1) : 0.5),
            d = 13 * cut * g;
          return [1, -1]
            .map((s) =>
              P(
                `M${f(u + 5)} ${20 * s}L${f(u + 1.5)} ${f((17 - d) * s)}Q${f(u - 0.6)} ${f((16 - d) * s)} ${f(u - 0.4)} ${f((18 - d) * s)}L${f(u + 1.6)} ${20 * s}Z`,
                "var(--t-sky,#d3e9e5)",
              ),
            )
            .join("");
        }) +
        S("M1 0H33", SPRING[0], 1.8),
      `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(l / 38)})`,
    ),
  /** 一片芭蕉叶。tears 是撕开几道 */
  sail = (x: number, y: number, l: number, deg: number, turn: number, tears = 0, w = 1) =>
    bent(x, y, l, l * 0.17 * w, deg, turn, SPRING[1], GREEN[1]) +
    many(tears, (i, _, g) => {
      const s = 0.36 + (0.5 * i) / 6,
        a = ((deg + turn * s ** 1.4) * Math.PI) / 180,
        [u, v] = [
          x + Math.cos((deg * Math.PI) / 180 + (turn * Math.PI * s) / 500) * l * s,
          y + Math.sin((deg * Math.PI) / 180 + (turn * Math.PI * s) / 500) * l * s,
        ],
        k = l * 0.2 * w * g * (i % 2 ? 1 : -1);
      return S(
        `M${f(u - Math.sin(a) * k * 0.3)} ${f(v + Math.cos(a) * k * 0.3)}L${f(u - Math.sin(a) * k * 1.15 + Math.cos(a) * 2)} ${f(v + Math.cos(a) * k * 1.15 + Math.sin(a) * 2)}`,
        "#d3e9e5",
        2,
      );
    });

const FOXGLOVE = "#d68ac0",
  BELL = "#8590de",
  KITS: Kit[] = [
    { id: "peony", head: ruffle(), bud: budOf("#f2a0b9"), leaf: wide },
    {
      id: "bellflower",
      tall: true,
      head: string(5, (x, y, r, s) => bell(x, y, r * 1.1, BELL, s * -38)),
      bud: budOf(BELL),
      leaf: wide,
    },
    {
      id: "foxglove",
      tall: true,
      head: string(6, (x, y, r, s) => bell(x, y, r, FOXGLOVE, s * -30, 1.25)),
      leaf: wide,
    },
    {
      id: "hollyhock",
      tall: true,
      head: string(
        4,
        (x, y, r) =>
          O(x, y, r * 1.2, "#ef9bb4") +
          O(x - r * 0.2, y - r * 0.25, r * 0.86, "#f8c0cf") +
          O(x, y, r * 0.4, "#a6416a"),
      ),
      leaf: wide,
    },
    { id: "daffodil", head: trumpet(), bud: budOf("#fbe272"), leaf: strap },
    { id: "pansy", head: face(), leaf: wide },
    { id: "cornflower", head: ragged(), bud: budOf("#6484dc"), leaf: strap },
    { id: "cosmos", head: round("#f09cc2", 8, C.sun, 0.98), bud: budOf("#f09cc2"), leaf: strap },
    { id: "spider-lily", head: claw(), bud: budOf(RED), leaf: strap },
    { id: "daisy", head: p.daisyOf, bud: budOf("#fff6ea"), leaf: wide },
    { id: "sunflower", head: round("#f7c63f", 13, "#8a5b3c", 0.6), bud: budOf("#f7c63f"), leaf: wide },
    { id: "dandelion", head: round("#f6cc42", 14, "#e9a935", 0.55), bud: budOf("#f6cc42"), leaf: wide },
    { id: "camellia", head: ruffle(0.7, "#dc5a68"), bud: budOf("#dc5a68"), leaf: wide },
    { id: "azalea", head: round("#ee86b0", 5, "#f9d9a0", 1), leaf: wide },
    { id: "low-bush", head: round(C.white, 5, C.sun), leaf: wide },
    {
      id: "clover|trefoil-bush",
      head: (x, y, r) =>
        O(x, y, r * 0.86, "#e6dcc6") +
        many(9, (i) =>
          O(
            x + Math.cos(i * 2.4) * r * 0.62 * Math.sqrt((i + 1) / 9),
            y + Math.sin(i * 2.4) * r * 0.62 * Math.sqrt((i + 1) / 9),
            r * 0.3,
            i % 3 ? "#fffaf0" : "#ffffff",
          ),
        ),
      leaf: wide,
    },
    { id: "iris", head: round("#8f86dc", 3, C.sun, 1.5), bud: budOf("#8f86dc"), leaf: strap },
    { id: "babys-breath", head: round(C.white, 5, "#e6dc96", 1.1), leaf: strap },
    { id: "foxtail", tall: true, head: brush("#aac263", 0.34, 1.9, 0.9, 1.2), leaf: strap },
    { id: "pampas", tall: true, head: brush("#efe0c4", 0.62, 2.5, 0.35, 0.7), leaf: strap },
  ];
/** 一丛里的七个位置：[左右 -1 到 1, 多高 0 到 1] */
const SPOTS: Pt[] = [
    [0, 1],
    [-0.62, 0.74],
    [0.64, 0.7],
    [-0.3, 0.5],
    [0.34, 0.44],
    [-1, 0.42],
    [1, 0.38],
  ],
  /** 一丛：n 朵开着的、m 个花苞。gap 站多开，r 花多大 */
  clump = (k: Kit, o: { n?: number; m?: number; gap?: number; r?: number; only?: "bloom" | "bud" } = {}) => {
    const { n = 3, m = 0, gap = 1, r = 8.6 } = o,
      c = k.stem ?? C.grassD,
      ground = k.leaf
        ? [-150, -30, -118, -62].map((a, i) => k.leaf!(32 + (i % 2 ? 3 : -3) * gap, 58, 20, a, i)).join("")
        : "",
      at = (i: number): Pt => {
        const [u, h] = SPOTS[i % 7];
        return [32 + u * 21 * gap, L(41, k.tall ? 9 : 16, h) + (i > 6 ? 5 : 0)];
      },
      line = (i: number, g: number) => {
        const [x, y] = at(i);
        return S(
          `M${f(32 + (x - 32) * 0.24)} 58Q${f(32 + (x - 32) * 0.5)} ${f(y + 18)} ${f(x)} ${f(L(56, y, g))}`,
          c,
          2.4,
        );
      };
    return (
      mute(ground, 0.3) +
      many(m, (i, _, g) => {
        const [x, y] = at(6 - i);
        return line(6 - i, 1) + (k.bud ?? k.head)(x, y, r * 0.72 * g);
      }) +
      G(
        many(n, (i, _, g) => {
          const [x, y] = at(i),
            art = line(i, 1) + k.head(x, y, r * g * (k.tall ? 1.15 : 1));
          return o.only === "bud" ? mute(art, 0.55) : art;
        }),
        "",
      )
    );
  },
  fanOf = (k: Kit, n: number, len: number, open = 1) =>
    many(n, (i, _, g) => {
      const s = i % 2 ? 1 : -1,
        u = i ? s * Math.ceil(i / 2) * (2 / Math.max(3, n)) : 0.05;
      return k.leaf!(
        32 + u * 3,
        58,
        len * L(0.4, 1, g) * (1 - Math.abs(u) * 0.2),
        -90 + clamp(u, -1, 1) * 62 * open,
        i,
      );
    }),
  /** 整株的样子，用来量高矮 */
  whole = (k: Kit) => clump(k, { n: 3, r: 8 });
const each = (name: RegExp, draw: (k: Kit) => Rule[1], ids?: string): Rule[] =>
  KITS.filter((k) => !ids || only(ids).test(k.id)).map((k): Rule => [name, draw(k), only(k.id)]);
const high = (art: string): Rule[1] =>
  sky((t) => measured(zoom(art, L(0.72, 0.96, t), 32, 57, L(0.42, 1.02, t)), 57 - 49 * L(0.42, 1.02, t)));

/* ---------- 不开花的几样，各有各的样子 ---------- */
const arms = (
    n: number,
    droop: number,
    gap: number,
    tip: (x: number, y: number, i: number, s: number) => string,
    c = "#a08362",
  ) =>
    many(n, (i, _, g) => {
      const u = [0.12, -0.42, 0.5, -0.86, 0.94, -0.16, 0.72, -0.66, 0.3, -1.06, 1.12, -0.28][i % 12],
        x = 32 + u * 25 * gap,
        y = 14 + Math.abs(u) * L(4, 22, droop),
        at = (s: number): Pt => [
          32 + (x - 32) * s ** 1.5,
          57 + (y - 57) * (1.7 * s - 0.7 * s * s) + Math.abs(u) * droop * 16 * Math.max(0, s - 0.6),
        ];
      return (
        S(
          "M" +
            [0, 0.25, 0.5, 0.75, 1]
              .map((s) =>
                at(s * L(0.4, 1, g))
                  .map(f)
                  .join(" "),
              )
              .join("L"),
          c,
          2.2,
        ) +
        [0.36, 0.52, 0.68, 0.84, 1]
          .map((s, j) => (s <= L(0.4, 1, g) + 0.02 ? tip(at(s)[0], at(s)[1], i * 5 + j, s) : ""))
          .join("")
      );
    }),
  /** 四瓣小黄花：一张图里几十朵，画得省 */
  four = (x: number, y: number, r: number) =>
    P(
      [0, 1, 2, 3]
        .map((k) => {
          const a = k * 1.571 + 0.6,
            [c, q] = [Math.cos(a) * r, Math.sin(a) * r];
          return `M${f(x)} ${f(y)}Q${f(x + c * 0.5 - q * 0.6)} ${f(y + q * 0.5 + c * 0.6)} ${f(x + c)} ${f(y + q)}T${f(x)} ${f(y)}`;
        })
        .join("") + "Z",
      "#f6cf4a",
    ) + O(x, y, r * 0.3, "#c98a2c"),
  forsythia = (n = 9, droop = 0.6, gap = 1, blooms = 5, leaves = 0) =>
    arms(n, droop, gap, (x, y, i) =>
      i % 5 < blooms ? (R(i) < leaves ? leaf(x, y, 7, 2.4, i % 2 ? -40 : -140) : four(x, y, 3.7)) : "",
    ),
  bunch = (x: number, y: number, n: number, r: number, ripe = 1) =>
    many(n, (i, _, g) => {
      const [u, v] = [
        [0, 0],
        [-1.5, 0.9],
        [1.5, 0.9],
        [0, 2],
        [-1.6, 2.8],
        [1.6, 2.8],
        [0, 4],
        [-1.4, 4.8],
        [1.4, 4.8],
      ][i % 9];
      return berry(x + u * r, y + v * r, r * g, R(i + 3) < ripe ? "#5a6cb8" : "#d8bccb");
    }),
  berries = (o: { n?: number; gap?: number; each?: number; arms?: number } = {}) =>
    p.moss(0) +
    arms(
      o.arms ?? 5,
      0.5,
      o.gap ?? 1,
      (x, y, i) => leaf(x, y, 9, 3.2, i % 2 ? -30 : -150, ...pick(i)),
      "#8a9a5c",
    ) +
    many(o.n ?? 4, (i, _, g) =>
      bunch([20, 45, 32, 12, 53, 27, 39][i % 7], [30, 32, 22, 38, 41, 44, 47][i % 7], o.each ?? 3, 2.7 * g),
    ),
  nandina = (o: { canes?: number; tiers?: number; gap?: number; red?: number; bunches?: number } = {}) => {
    const { canes = 3, tiers = 3, gap = 1, red = 0.2, bunches = 0 } = o;
    return (
      many(canes, (i, _, g) => {
        const u = [0, -0.7, 0.74, -0.36, 0.38, -1, 1][i % 7],
          x = 32 + u * 16,
          y = 14 + Math.abs(u) * 13;
        return (
          S(`M${f(32 + u * 6)} 58L${f(x)} ${f(L(56, y, g))}`, "#a08362", 2.6) +
          many(tiers, (j, _k, q) =>
            [-1, 1]
              .map((s) =>
                [0, 1, 2]
                  .map((h) => {
                    const hot = R(i * 7 + j * 3 + h + s) < red;
                    return leaf(
                      x + s * h * 4.4 * gap,
                      y + j * 10 + h * 1.2,
                      9 * q * gap,
                      2.4,
                      s > 0 ? 14 : 166,
                      hot ? "#ee9a76" : GREEN[1],
                      hot ? "#d9765c" : GREEN[2],
                      false,
                    );
                  })
                  .join(""),
              )
              .join(""),
          )
        );
      }) +
      many(bunches, (i, _, g) => {
        const x = [18, 47, 33, 9, 56, 26, 40][i % 7],
          y = [32, 34, 40, 40, 42, 22, 24][i % 7];
        return many(7, (j) =>
          O(x + (j % 2 ? 1.6 : -1.6) * (1 - j / 8), y + j * 2.1, 1.9 * g, j % 2 ? "#d9493f" : "#ee6a58"),
        );
      })
    );
  },
  rosemary = (o: { n?: number; gap?: number; long?: number; thick?: number; blooms?: number } = {}) => {
    const { n = 6, gap = 1, long = 1, thick = 9, blooms = 0.3 } = o;
    return many(n, (i, _, g) => {
      const u = [0, -0.5, 0.52, -1, 1, -0.24, 0.27, -0.76, 0.78][i % 9],
        a = -90 + u * 46 * gap,
        q = (a * Math.PI) / 180,
        l = (48 - Math.abs(u) * 12) * L(0.4, 1, g),
        at = (s: number): Pt => [32 + u * 4 + Math.cos(q) * l * s, 58 + Math.sin(q) * l * s];
      return (
        S(`M${at(0).map(f).join(" ")}L${at(1).map(f).join(" ")}`, "#94785c", 2) +
        many(thick, (j) => {
          const s = 0.16 + (0.82 * j) / Math.ceil(thick),
            [x, y] = at(s);
          return (
            [-1, 1]
              .map((d) =>
                leaf(
                  x,
                  y,
                  (7.4 - s * 2.4) * long,
                  1.5,
                  a + d * 52,
                  d > 0 ? "#6f9c80" : "#9bbf9c",
                  "#4f8570",
                  false,
                ),
              )
              .join("") + (R(i * 11 + j) < blooms * 0.6 ? O(x + (j % 2 ? 2.6 : -2.6), y, 1.7, "#8fa0e6") : "")
          );
        })
      );
    });
  },
  banana = (o: { n?: number; droop?: number; tears?: number; fruit?: number; long?: number } = {}) => {
    const { n = 6, droop = 0.45, tears = 1, fruit = 0, long = 1 } = o;
    return (
      P("M28 59L29.500 30H34.500L36 59Z", "#a9a868") +
      P("M32 59V30H34.500L36 59Z", "#8c8c52") +
      many(n, (i, _, g) => {
        const u = [0.06, -0.5, 0.54, -0.9, 0.94, -0.26, 0.3, -1.12, 1.16][i % 9];
        return sail(
          32,
          31,
          (34 - Math.abs(u) * 4) * long * L(0.4, 1, g),
          -90 + u * 62,
          Math.sign(u) * (18 + 70 * droop * Math.abs(u)),
          i ? tears * 0.7 : 0,
        );
      }) +
      (fruit > 0.01
        ? G(
            S("M34 32Q44 30 43 42", "#8fae5a", 2.6) +
              [0, 1, 2]
                .map((j) =>
                  [0, 1, 2]
                    .map((h) =>
                      leaf(
                        43 + (h - 1) * 2.4,
                        40 + j * 4.4,
                        7,
                        2.5,
                        -120 + h * 30,
                        "#f6d25c",
                        "#dda83c",
                        false,
                      ),
                    )
                    .join(""),
                )
                .join("") +
              O(43, 54, 3, "#a04a6a", 4.4),
            "",
            clamp(fruit * 1.4),
          )
        : "")
    );
  },
  monstera = (
    o: { n?: number; gap?: number; cut?: number; droop?: number; size?: number; fingers?: number } = {},
  ) => {
    const { n = 4, gap = 1, cut = 0.8, droop = 0.3, size = 1, fingers = 4 } = o;
    return many(n, (i, _, g) => {
      const [u, v] = [
          [0.1, 18],
          [-0.7, 27],
          [0.76, 29],
          [-0.98, 43],
          [1, 45],
          [-0.2, 38],
          [0.34, 41],
        ][i % 7],
        x = 32 + u * 15 * gap;
      return (
        S(`M32 58Q${f(32 + (x - 32) * 0.4)} ${v + 8} ${f(x)} ${v}`, C.grassD, 2.4) +
        split(
          x,
          v,
          21 * size * g,
          (u > 0 ? 0 : 180) + (u > 0 ? 1 : -1) * L(-38, 50, droop),
          cut,
          fingers,
          pick(i),
        )
      );
    });
  },
  /* 修剪造型 */
  ballOf = (x: number, y: number, r: number, size = 1, thick = 14) =>
    O(x, y, r, GREEN[2]) +
    O(x - r * 0.08, y - r * 0.1, r * 0.88, GREEN[1]) +
    many(thick, (i) => {
      const q = r * 0.86 * Math.sqrt((i + 0.4) / Math.ceil(thick)),
        a = i * 2.4;
      return leaf(
        x + Math.cos(a) * q,
        y + Math.sin(a) * q - 2,
        5.4 * size,
        2 * size,
        70 + (i % 3) * 20,
        i % 2 ? SPRING[1] : SPRING[0],
        GREEN[1],
        false,
      );
    }),
  topiary = (o: { stem?: number; k?: number; leaf?: number; thick?: number; box?: number } = {}) => {
    const { stem = 0.4, k = 1, leaf: size = 1, thick = 14, box } = o,
      foot = 58 - 14 * (box ?? 0),
      y = foot - L(4, 24, stem) - 13 * k;
    return (
      S(`M32 ${f(foot)}V${f(y)}`, "#94785c", 4) +
      ballOf(32, y, 14.5 * k, size, thick) +
      (box === undefined
        ? ""
        : on(
            box,
            P("M20 45H44V59H20Z", "#efe7d6") +
              P("M20 45H44V48H20Z", "#cfc6b4") +
              P("M17.500 42H22V60H17.500ZM42 42H46.500V60H42Z", "#fbf6ea"),
          ))
    );
  },
  /* 田里的 */
  corn = (
    x: number,
    h: number,
    o: { leaves?: number; ears?: number; tassel?: number; long?: number; ripe?: number } = {},
  ) => {
    const { leaves = 6, ears = 1, tassel = 1, long = 1, ripe = 0 } = o,
      y = 59 - h,
      dry = (c: string) => mix(c, "#d6b974", ripe * 0.8);
    return (
      S(`M${x} 59V${f(y)}`, dry(GREEN[2]), 2.8) +
      many(leaves, (i, _, g) => {
        const s = i % 2 ? 1 : -1;
        return bent(
          x,
          56 - (i * h * 0.78) / Math.max(1, Math.ceil(leaves)),
          h * 0.42 * long * g,
          1.9,
          s > 0 ? -52 : -128,
          s * 92,
          dry(i % 2 ? GREEN[1] : SPRING[1]),
          dry(GREEN[2]),
          false,
        );
      }) +
      many(ears, (i, _, g) => {
        const s = i % 2 ? -1 : 1,
          v = 59 - h * (0.46 + 0.14 * i);
        return (
          leaf(x, v + 4, 12 * g, 3, s > 0 ? -58 : -122, "#f6cf5a", "#dda43c", false) +
          leaf(x, v + 5, 9.4 * g, 3, s > 0 ? -50 : -130, dry(GREEN[1]), dry(GREEN[2]), false)
        );
      }) +
      many(5, (i) =>
        S(
          `M${x} ${f(y + 1)}L${f(x + (i - 2) * 2.6 * tassel)} ${f(y - 8 * tassel + Math.abs(i - 2) * 1.4)}`,
          "#e2c670",
          1.8,
          tassel < 0.06 ? 0 : 1,
        ),
      )
    );
  },
  /** 稻子：一撮弯叶子，穗子垂下来 */
  rice = (x: number, h: number, o: { open?: number; ear?: number; ripe?: number } = {}) => {
    const { open = 0.45, ear = 1, ripe = 0.4 } = o,
      c = (q: string) => mix(q, "#e8c060", ripe * 0.72);
    return (
      [-1, -0.5, 0, 0.5, 1]
        .map((u, i) =>
          bent(
            x + u,
            59,
            h * (1 - Math.abs(u) * 0.16),
            1.5,
            -90 + u * 44 * open,
            u * 52,
            c(i % 2 ? GREEN[1] : SPRING[1]),
            c(GREEN[2]),
            false,
          ),
        )
        .join("") +
      (ripe > 0.05
        ? [-1, 1]
            .map((s) =>
              many(5, (j) =>
                O(
                  x + s * (1.6 + j * 1.3),
                  59 - h * 0.96 + j * j * 0.5 * L(0.3, 1.2, ripe) * ear,
                  1.5 * ear,
                  j % 2 ? "#e3b04c" : "#f6d684",
                  2 * ear,
                ),
              ).toString(),
            )
            .join("")
        : "")
    );
  },
  /** 一垄茶树：侧面看是圆圆的一条 */
  tea = (o: { h?: number; w?: number; round?: number; size?: number; shoots?: number } = {}) => {
    const { h = 26, w = 1, round: q = 0.6, size = 1, shoots = 5 } = o,
      one = (x: number, y: number, k: number) => {
        const a = 15 * w * k,
          t = h * k,
          e = L(0.2, 1, q);
        return (
          P(
            `M${f(x - a)} ${y}C${f(x - a * 1.05)} ${f(y - t * L(0.92, 0.6, e))} ${f(x - a * L(0.94, 0.62, e))} ${f(y - t)} ${f(x)} ${f(y - t)}S${f(x + a * 1.05)} ${f(y - t * L(0.92, 0.6, e))} ${f(x + a)} ${y}Z`,
            GREEN[2],
          ) +
          P(
            `M${f(x - a * 0.86)} ${f(y - t * 0.3)}C${f(x - a * 0.92)} ${f(y - t * 0.8)} ${f(x - a * 0.7)} ${f(y - t * 0.96)} ${f(x)} ${f(y - t * 0.96)}S${f(x + a * 0.7)} ${f(y - t * 0.8)} ${f(x + a * 0.66)} ${f(y - t * 0.46)}Q${f(x)} ${f(y - t * 0.2)} ${f(x - a * 0.86)} ${f(y - t * 0.3)}Z`,
            GREEN[1],
          ) +
          many(11, (i) => {
            const u = ((i * 0.618) % 1) * 1.5 - 0.75;
            return leaf(
              x + u * a,
              y - t * (0.3 + 0.5 * ((i * 0.37) % 1)),
              6 * size * k,
              2.1 * size * k,
              u > 0 ? 40 : 140,
              i % 2 ? SPRING[1] : GREEN[1],
              GREEN[2],
              false,
            );
          }) +
          many(shoots, (i, _, g) => {
            const u = [0, -0.4, 0.42, -0.2, 0.22, -0.6, 0.62][i % 7];
            return [-126, -54]
              .map((d) =>
                leaf(
                  x + u * a,
                  y - t * (0.97 - Math.abs(u) * 0.2),
                  7 * g * k,
                  2.4 * k,
                  d,
                  SPRING[0],
                  SPRING[1],
                  false,
                ),
              )
              .join("");
          })
        );
      };
    return one(12, 48, 0.72) + one(50, 48, 0.74) + one(31, 60, 1.12);
  },
  mound = (o: { n?: number; gap?: number; k?: number } = {}) =>
    zoom(p.spikesOf(o.n ?? 6, 1, 1), L(0.8, 1.05, o.k ?? 0.6), 32, 57),
  bandOf = (gap: number, one: (x: number, y: number, j: number) => string) =>
    many(Math.ceil(40 / gap) * 2 + 1, (q) => {
      const j = q - Math.ceil(40 / gap),
        y = 32 + j * gap;
      return (
        S(`M-6 ${f(y + 2)}H70`, C.grassD, 3.6) + many(11, (i) => one(-2 + i * 6.6 + (j & 1 ? 3.3 : 0), y, j))
      );
    }),
  dot =
    (c: string, r = 3) =>
    (x: number, y: number) =>
      O(x, y + 0.6, r, mix(c, "#5a3a5a", 0.24)) + O(x - 0.3, y - 0.3, r * 0.84, c),
  TULIPS = ["#e8787c", "#f7d062", "#f6b3c4"],
  ROWED: Record<string, (x: number, y: number, j: number) => string> = {
    "tulip-field": (x, y, j) => dot(TULIPS[((j % 3) + 3) % 3])(x, y),
    "lavender-field": dot("#9c88d8"),
    "tea-field": dot(GREEN[1], 3.8),
    "corn-field": (x, y) =>
      leaf(x, y, 5, 1.8, -30, GREEN[1], GREEN[2], false) +
      leaf(x, y, 5, 1.8, -150, SPRING[1], GREEN[1], false) +
      O(x, y, 1.4, "#e2c670"),
    "rice-field": (x, y) =>
      S(
        `M${f(x)} ${f(y + 1.4)}L${f(x - 3)} ${f(y - 2.4)}M${f(x)} ${f(y + 1.4)}V${f(y - 3.6)}M${f(x)} ${f(y + 1.4)}L${f(x + 3)} ${f(y - 2.4)}`,
        SPRING[1],
        1.5,
      ),
  },
  /** 田边站着的一排：从前到后越来越密 */
  crowd = (n: number, one: (x: number, i: number) => string) =>
    many(n, (i) => one([32, 14, 50, 23, 41, 6, 58, 28, 37, 18, 46][i % 11], i)),
  tulipIn = (x: number, h: number, r = 6.4, open = 0.25, size = 1, i = 0) =>
    S(`M${x} 59V${f(59 - h)}`, C.grassD, 2.4) +
    bent(
      x,
      59,
      h * 0.62 * size,
      2.6 * size,
      i % 2 ? -64 : -116,
      i % 2 ? 18 : -18,
      GREEN[1],
      GREEN[2],
      false,
    ) +
    p.tulipOf(x, 59 - h + 4, r, open);

export const garden: Rule[] = [
  /* 灌木上的花开在叶子上，不是一根根茎顶着的 */
  ...(
    [
      ["camellia", disc, 6.4],
      ["azalea", round("#ee86b0", 5, "#f9d9a0", 1), 5.6],
      ["low-bush", round(C.white, 5, C.sun), 5.6],
      ["trefoil-bush", KITS.find((k) => /clover/.test(k.id))!.head, 4.6],
    ] as [string, Head, number][]
  ).map(([id, head, r]): Rule => [
    /^几朵花$/,
    sky(
      (t) =>
        ballOf(32, 37, 22, 1.2, 16) +
        many(L(1, id === "azalea" ? 19 : 11, t), (i, _, g) => {
          const q = 17.5 * Math.sqrt((i + 0.5) / (id === "azalea" ? 19 : 11)),
            u = i * 2.39996 - 1.2;
          return head(32 + Math.cos(u) * q, 35 + Math.sin(u) * q, r * g);
        }),
    ),
    only(id),
  ]),
  /* 满天星：细枝子上撒着小白点 */
  [
    /^几朵花$/,
    sky(
      (t) =>
        arms(9, 0.1, 0.8, () => "", "#8cb283") +
        many(L(5, 46, t), (i, _, g) => {
          const q = 23 * Math.sqrt((i + 0.6) / 46),
            u = i * 2.39996;
          return star(32 + Math.cos(u) * q * 1.12, 25 + Math.sin(u) * q * 0.82, 3.3 * g);
        }),
    ),
    /^babys-breath$/,
  ],
  /* ---------- 开花的，按上面那张表 ---------- */
  ...each(/^几朵花$/, (k) => sky((t) => clump(k, { n: L(1, 7, t) }))),
  ...each(/^(几根穗子)$/, (k) => sky((t) => clump(k, { n: L(1, 7, t) })), "foxtail|pampas"),
  ...each(/^几个花苞$/, (k) => sky((t) => clump(k, { n: 2, m: L(0.6, 5, t), only: "bud" }))),
  ...each(/^一丛多宽$/, (k) => sky((t) => clump(k, { n: 5, gap: L(0.24, 1.18, t), r: 7.4 }))),
  ...each(
    /^多高$/,
    (k) => high(whole(k)),
    "peony|bellflower|foxglove|hollyhock|daffodil|pansy|cornflower|cosmos|spider-lily|babys-breath|foxtail|pampas",
  ),
  ...each(
    /^几片叶子$/,
    (k) => sky((t) => mute(clump({ ...k, leaf: undefined }, { n: 2 })) + fanOf(k, L(1.6, 11, t), 38)),
    "daffodil|spider-lily|foxtail|pampas",
  ),
  ...each(
    /^底下几簇叶子$/,
    (k) =>
      sky(
        (t) =>
          mute(clump({ ...k, leaf: undefined }, { n: 3 })) +
          many(L(0.8, 6, t), (i, _, g) =>
            [-150, -90, -30]
              .map((a, j) => leaf(32 + [0, -13, 13, -23, 23, 5][i], 59, 13 * g, 4.6 * g, a, ...pick(i + j)))
              .join(""),
          ),
      ),
    "pansy",
  ),
  [
    /^几棵$/,
    sky((t) =>
      clump(
        KITS.find((k) => k.id === "hollyhock")!,
        { n: L(1, 6, t), r: 8 },
      ),
    ),
    /^hollyhock$/,
  ],
  [
    /^一棵几朵花$/,
    sky(
      (t) =>
        S("M32 59V8", C.grassD, 3.2) +
        leaf(32, 56, 17, 6, -160) +
        leaf(32, 56, 17, 6, -20) +
        many(L(1, 7, t), (i, _, g) =>
          round("#ef9bb4", 5, "#a6416a", 1.3)(32 + (i % 2 ? 7 : -7), 50 - i * 6.2, L(8.4, 5.2, i / 7) * g),
        ),
    ),
    /^hollyhock$/,
  ],
  [
    /^几座花塔$/,
    sky((t) =>
      clump(
        KITS.find((k) => k.id === "foxglove")!,
        { n: L(1, 6, t) },
      ),
    ),
    /^foxglove$/,
  ],
  [
    /^一座几朵$/,
    sky(
      (t) =>
        S("M32 59V6", C.grassD, 3) +
        many(L(2, 11, t), (i, _, g) =>
          bell(
            32 + (i % 2 ? 6 : -6),
            50 - i * 4.4,
            L(6, 3.4, i / 11) * g,
            FOXGLOVE,
            (i % 2 ? 1 : -1) * -30,
            1.25,
          ),
        ),
    ),
    /^foxglove$/,
  ],
  [/^花筒多大$/, paper((t) => bell(32, 33, L(9, 23, t), FOXGLOVE, -18, 1.2)), /^foxglove$/],
  [
    /^往一边开$/,
    sky(
      (t) =>
        S("M32 59V6", C.grassD, 3) +
        many(9, (i) => {
          const s = i % 2 ? 1 : L(-1, 1, t);
          return bell(32 + s * 6, 50 - i * 5, L(6, 3.4, i / 9), FOXGLOVE, s * -30, 1.25);
        }),
    ),
    /^foxglove$/,
  ],
  [/^口沿翻多开$/, paper((t) => zoom(bell(32, 30, 17, BELL), L(0.86, 1.3, t), 32, 30, 1)), /^bellflower$/],
  [/^喇叭多长$/, paper((t) => trumpet(t)(32, 32, 27)), /^daffodil$/],
  [/^重瓣$/, paper((t) => trumpet(0.7, t)(32, 32, 27)), /^daffodil$/],
  [/^重瓣$/, paper((t) => ruffle(t, "#dc5a68")(32, 32, 27)), /^camellia$/],
  [
    /^重瓣$/,
    paper(
      (t) =>
        round("#ef9bb4", 5, "#a6416a", 1.3)(32, 32, 27) +
        G(round("#f6bccb", 7, "#a6416a", 1.1)(32, 32, 17 * t), ""),
    ),
    /^hollyhock$/,
  ],
  [/^花瓣几层$/, paper((t) => ruffle(t)(32, 32, 27)), /^peony$/],
  [
    /^花瓣几层$/,
    paper(
      (t) =>
        flower(32, 32, 27, { c: C.white, l: "#ffffff", d: C.whiteD, n: 11, wide: 0.66 }) +
        many(L(0, 2, t), (i, _, g) =>
          flower(32, 32, L(20, 14, i) * g, {
            c: "#fff4ea",
            l: "#ffffff",
            d: "#e6d2c6",
            n: 10,
            wide: 0.66,
            turn: 16,
          }),
        ),
    ),
    /^daisy$/,
  ],
  [/^脸上的斑多大$/, paper((t) => face(L(0.1, 1.35, t))(32, 32, 26)), /^pansy$/],
  [/^花瓣卷多少$/, paper((t) => claw(L(0.05, 1.3, t))(32, 34, 22)), /^spider-lily$/],
  [
    /^花瓣多尖$/,
    paper(
      (t) =>
        S("M32 66V50", C.grassD, 3.4) +
        ["-1", "1"]
          .map((s) =>
            P(
              `M32 52C${32 + +s * 22} 50 ${32 + +s * 22} ${f(L(22, 26, t))} ${f(32 + +s * L(13, 17, t))} ${f(L(14, 5, t))}Q${f(32 + +s * L(4, 7, t))} ${f(L(12, 20, t))} 32 34Z`,
              "#cf6478",
            ),
          )
          .join("") +
        P(
          `M32 52C14 48 17 27 ${f(L(23, 27, t))} ${f(L(15, 18, t))}Q${f(L(27, 31, t))} ${f(L(9, 8, t))} 32 ${f(L(9, 4, t))}Q${f(L(37, 33, t))} ${f(L(9, 8, t))} ${f(L(41, 37, t))} ${f(L(15, 18, t))}C47 27 50 48 32 52Z`,
          "#ef8c98",
        ),
    ),
    /^tulip$/,
  ],
  [
    /^瓣心一道花纹$/,
    paper(
      (t) =>
        S("M32 66V52", C.grassD, 3.4) +
        p.tulipOf(32, 54, 21, 0.3) +
        P(
          `M32 52C${f(32 - 9 * t)} 40 ${f(32 - 7 * t)} 26 32 ${f(L(40, 14, t))}C${f(32 + 7 * t)} 26 ${f(32 + 9 * t)} 40 32 52Z`,
          "#fdf0df",
        ),
    ),
    /^tulip$/,
  ],
  [
    /^夹着几朵花$/,
    sky(
      (t) =>
        p.reedOf(0) +
        [8, 20, 32, 44, 56]
          .map(
            (x, i) =>
              S(`M${x} 60V${24 + (i % 2) * 6}`, "#d9b45c", 2.2) +
              many(4, (j) =>
                O(x + (j % 2 ? 1.7 : -1.7), 20 + (i % 2) * 6 + j * 3, 2, j % 2 ? "#e3b04c" : "#f8da83", 2.6),
              ),
          )
          .join("") +
        many(L(0, 4, t), (i, _, g) =>
          round("#ea6a4f", 5, "#4a3a3a", 1.4)([26, 50, 14, 38][i], [26, 32, 36, 40][i], 7 * g),
        ),
    ),
    /^wheat-field$/,
  ],
  [
    /^麦芒多长$/,
    paper(
      (t) =>
        S("M34 66Q33 60 32 52", "#d9a94a", 3) +
        many(7, (i) =>
          S(
            `M32 ${26 + i * 3}L${f(32 + (i - 3) * L(1.6, 6.4, t))} ${f(26 - L(2, 26, t) + Math.abs(i - 3) * 2)}`,
            "#f0d488",
            1.7,
          ),
        ) +
        many(9, (i) =>
          O(
            32 + (i % 2 ? 4.4 : -4.4) * (i ? 1 : 0),
            22 + i * 3.6,
            4.4,
            i % 2 ? "#e3b04c" : "#f8da83",
            5,
            1,
            i % 2 ? 28 : -28,
          ),
        ),
    ),
    /^wheat-field$/,
  ],
  [/^多高$/, high(p.spikesOf(5, 1.2, 1.5)), /^lupine$/],
  [/^一丛多宽$/, sky((t) => zoom(p.spikesOf(5, 1.2, 1.5), L(0.4, 1.12, t), 32, 58, 1)), /^lupine$/],
  /* ---------- 灌木 ---------- */
  [
    /^冒出几枝$/,
    sky(
      (t) =>
        ballOf(32, 42, 17) +
        many(L(0, 5, t), (i, _, g) => {
          const u = [0, -0.6, 0.62, -0.28, 0.32][i],
            x = 32 + u * 18,
            y = 24 - (1 - Math.abs(u)) * 4;
          return (
            S(`M${f(x)} ${f(y + 8)}L${f(x + u * 5)} ${f(y - 8 * g)}`, C.grassD, 2) +
            [-135, -45, -90]
              .map((d) =>
                leaf(
                  x + u * 5 * (d === -90 ? 1 : 0.6),
                  y - (d === -90 ? 7 : 3) * g,
                  8 * g,
                  2.8,
                  d,
                  SPRING[0],
                  SPRING[1],
                  false,
                ),
              )
              .join("")
          );
        }),
    ),
    /^round-bush$/,
  ],
  [
    /^嫩叶发红$/,
    sky(
      (t) =>
        ballOf(32, 38, 20) +
        many(16, (i) => {
          const q = 17 * Math.sqrt((i + 0.4) / 16),
            a = i * 2.4;
          const [x, y] = [32 + Math.cos(a) * q, 34 + Math.sin(a) * q * 0.9];
          return y < 42
            ? G(
                leaf(x, y - 2, 9, 3.4, 60 + (i % 3) * 30, "#f6bd9c", "#e08f74", false),
                "",
                clamp(t * 1.5 - i * 0.03),
              )
            : "";
        }),
    ),
    /^(round-bush|hedge)$/,
  ],
  [/^露出多高的枝干$/, sky((t) => topiary({ stem: L(0.1, 1.05, t), k: 0.92 }))],
  [
    /^几个尖$/,
    sky((t) =>
      many(L(1, 4, t), (i, _, g) => {
        const x = [32, 17, 48, 38][i],
          h = [46, 32, 28, 20][i] * g;
        return (
          many(4, (j) =>
            [-1, 1]
              .map((s) => leaf(x, 58 - (j * h) / 5, h * 0.42, h * 0.13, s > 0 ? -58 : -122, ...pick(j)))
              .join(""),
          ) + leaf(x, 58 - h * 0.62, h * 0.42, h * 0.13, -90, SPRING[0], SPRING[1])
        );
      }),
    ),
    /^spire-bush$/,
  ],
  [
    /^几根花穗$/,
    sky(
      (t) =>
        ballOf(32, 44, 16) +
        many(L(0, 6, t), (i, _, g) => {
          const u = [0, -0.5, 0.52, -0.9, 0.92, -0.2][i];
          return spin(
            many(7, (j) =>
              O(
                32 + (j % 2 ? 2 : -2) * (1 - j / 9),
                32 - j * 3.2 * g,
                3.2 * (1 - j / 10) * g,
                j % 2 ? "#a98bd6" : "#d9c6f2",
              ),
            ),
            u * 44,
            32,
            46,
          );
        }),
    ),
    /^tall-bush$/,
  ],
  [
    /^一枝几颗果子$/,
    sky(
      (t) =>
        S("M12 58Q24 30 52 14", "#a08362", 2.8) +
        [0.2, 0.4, 0.6, 0.8]
          .map((s, i) => leaf(L(14, 50, s), 58 - 44 * s ** 0.8, 13, 4.6, i % 2 ? -10 : -110, ...pick(i)))
          .join("") +
        many(L(0, 6, t), (i, _, g) =>
          berry(
            L(18, 50, (i + 0.5) / 6) + (i % 2 ? 5 : -4),
            58 - 44 * ((i + 0.5) / 6) ** 0.8 + (i % 2 ? 5 : -5),
            4.4 * g,
            "#e0695a",
          ),
        ),
    ),
    /^spread-bush$/,
  ],
  [
    /^脚边落几(瓣|朵)$/,
    air(
      (t) =>
        P("M0 40Q32 34 64 40V64H0Z", C.soil) +
        ballOf(32, 24, 18) +
        round("#ee86b0", 5, C.sun)(24, 20, 6) +
        round("#ee86b0", 5, C.sun)(39, 28, 6) +
        many(L(0, 9, t), (i, _, g) =>
          leaf(
            [14, 48, 30, 56, 6, 38, 22, 44, 12][i],
            [48, 47, 53, 54, 55, 59, 60, 53, 59][i],
            7.4 * g,
            3 * g,
            i * 47,
            "#fac4d2",
            "#ec8fae",
            false,
          ),
        ),
    ),
    /^(flower-bush|azalea|camellia)$/,
  ],
  [
    /^(几团拼成)$/,
    sky((t) =>
      many(
        L(1, 6, t),
        (i, _, g) =>
          O(
            [32, 18, 46, 24, 41, 11][i],
            [36, 46, 45, 32, 30, 52][i],
            [17, 12, 13, 11, 11, 8][i] * g,
            [GREEN[1], GREEN[2], SPRING[1], GREEN[1], SPRING[1], GREEN[2]][i],
          ) +
          O(
            [32, 18, 46, 24, 41, 11][i] - 3,
            [36, 46, 45, 32, 30, 52][i] - 4,
            [17, 12, 13, 11, 11, 8][i] * g * 0.55,
            SPRING[1],
            undefined,
            0.6,
          ),
      ),
    ),
    /^(camellia|azalea)$/,
  ],
  [
    /^几团错开多少$/,
    sky(
      (t) =>
        [
          [0, 0, 17],
          [-1, 0.5, 13],
          [1, 0.4, 13],
          [-0.5, -0.8, 11],
          [0.6, -0.9, 10],
        ]
          .map(([u, v, r], i) =>
            O(
              32 + u * 17 * t,
              40 + v * 11 * t,
              L(16, r, t),
              [GREEN[1], GREEN[2], GREEN[2], SPRING[1], SPRING[1]][i],
            ),
          )
          .join("") +
        many(9, (i) =>
          round(C.white, 5, C.sun)(
            32 + Math.cos(i * 2.4) * L(10, 21, t) * Math.sqrt((i + 1) / 9),
            37 + Math.sin(i * 2.4) * L(9, 14, t) * Math.sqrt((i + 1) / 9),
            3.6,
          ),
        ),
    ),
    /^(camellia|azalea|babys-breath)$/,
  ],
  [
    /^多宽$/,
    sky((t) =>
      zoom(
        ballOf(32, 40, 18, 1, 18) +
          [0, 1, 2, 3, 4]
            .map((i) => round(C.pink, 5, C.sun)([22, 40, 31, 45, 18][i], [32, 30, 42, 44, 45][i], 5))
            .join(""),
        L(0.5, 1.5, t),
        32,
        58,
        1,
      ),
    ),
    /^(camellia|azalea|babys-breath)$/,
  ],
  [
    /^多高$/,
    high(
      ballOf(32, 34, 23, 1.2, 18) +
        [0, 1, 2, 3, 4]
          .map((i) => round(C.pink, 5, C.sun)([20, 43, 31, 47, 17][i], [26, 22, 38, 42, 43][i], 6))
          .join(""),
    ),
    /^(camellia|azalea)$/,
  ],
  [/^几根长枝$/, sky((t) => forsythia(L(2, 12, t))), /^forsythia$/],
  [/^多高$/, high(forsythia(9, 0.5, 0.9)), /^forsythia$/],
  [/^张得多开$/, sky((t) => forsythia(9, 0.5, L(0.26, 1.16, t))), /^forsythia$/],
  [/^枝条往下垂$/, sky((t) => forsythia(9, L(0, 1.4, t), 0.95)), /^forsythia$/],
  [/^一枝几朵花$/, sky((t) => forsythia(9, 0.55, 0.95, L(0.6, 5, t))), /^forsythia$/],
  [/^长了几成叶子$/, sky((t) => forsythia(9, 0.55, 0.95, 5, t)), /^forsythia$/],
  [/^几根长枝$/, sky((t) => berries({ arms: L(1, 11, t), n: 3 })), /^berry-bush$/],
  [/^多高$/, high(berries()), /^berry-bush$/],
  [/^张得多开$/, sky((t) => berries({ gap: L(0.36, 1.14, t) })), /^berry-bush$/],
  [/^几簇果子$/, sky((t) => berries({ n: L(0.5, 7, t) })), /^berry-bush$/],
  [
    /^一簇几颗$/,
    paper(
      (t) =>
        S("M32-4V12", C.grassD, 3) +
        leaf(32, 6, 22, 7, 20) +
        leaf(32, 6, 22, 7, 160) +
        bunch(32, 17, L(1, 9, t), 6.6),
    ),
    /^berry-bush$/,
  ],
  [/^几根杆$/, sky((t) => nandina({ canes: L(1, 7, t), tiers: 2 })), /^nandina$/],
  [/^多高$/, high(nandina()), /^nandina$/],
  [/^张得多开$/, sky((t) => nandina({ gap: L(0.5, 1.4, t) })), /^nandina$/],
  [/^一根几层叶$/, sky((t) => nandina({ canes: 1, tiers: L(1, 5, t), gap: 1.5 })), /^nandina$/],
  [/^红了几成$/, sky((t) => nandina({ red: t })), /^nandina$/],
  [/^几串果子$/, sky((t) => nandina({ bunches: L(0, 6, t) })), /^nandina$/],
  [
    /^一串几颗$/,
    paper(
      (t) =>
        S("M32-4V54", "#a08362", 2.4) +
        many(L(3, 15, t), (i, _, g) =>
          berry(32 + (i % 2 ? 1 : -1) * L(9, 2.4, i / 15), 12 + i * 3, L(6, 4.2, i / 15) * g, "#d9493f"),
        ),
    ),
    /^nandina$/,
  ],
  [/^几根枝$/, sky((t) => rosemary({ n: L(1.4, 9, t) })), /^rosemary$/],
  [/^多高$/, high(rosemary()), /^rosemary$/],
  [/^张得多开$/, sky((t) => rosemary({ gap: L(0.2, 1.7, t) })), /^rosemary$/],
  [/^叶子多密$/, sky((t) => rosemary({ thick: L(4, 14, t) })), /^rosemary$/],
  [/^开多少花$/, sky((t) => rosemary({ blooms: t * 1.5 })), /^rosemary$/],
  [
    /^开多少花$/,
    sky(
      (t) =>
        P("M6 58V30Q6 18 18 18H46Q58 18 58 30V58Z", GREEN[1]) +
        P("M6 58V44H58V58Z", GREEN[2]) +
        many(14, (i) => leaf(10 + ((i * 17) % 44), 24 + ((i * 11) % 30), 8, 3, 80, ...pick(i))) +
        many(L(0, 8, t), (i, _, g) =>
          round(C.white, 5, C.sun)(
            [16, 40, 28, 51, 21, 46, 11, 34][i],
            [28, 26, 40, 38, 50, 51, 42, 20][i],
            5.6 * g,
          ),
        ),
    ),
    /^hedge$/,
  ],
  [
    /^上沿一起一伏$/,
    sky(
      (t) =>
        P(
          `M3 60V${f(L(26, 22, t))}C10 ${f(L(26, 12, t))} 16 ${f(L(26, 14, t))} 22 ${f(L(26, 28, t))}S34 ${f(L(26, 38, t))} 42 ${f(L(26, 24, t))}S54 ${f(L(26, 12, t))} 61 ${f(L(26, 24, t))}V60Z`,
          GREEN[1],
        ) +
        many(16, (i) => leaf(6 + ((i * 17) % 52), 38 + ((i * 7) % 18), 8, 3, 80 + (i % 3) * 12, ...pick(i))),
    ),
    /^hedge$/,
  ],
  [
    /^顶上的小球多大$/,
    sky(
      (t) =>
        P("M4 60V38Q4 32 10 32H54Q60 32 60 38V60Z", GREEN[1]) +
        many(12, (i) => leaf(8 + ((i * 17) % 48), 40 + ((i * 7) % 14), 8, 3, 80, ...pick(i))) +
        (t > 0.02 ? ballOf(18, 32 - 9 * t, 11.5 * t, 0.9, 7) + ballOf(46, 32 - 9 * t, 11.5 * t, 0.9, 7) : ""),
    ),
    /^hedge$/,
  ],
  [/^多大$/, sky((t) => zoom(topiary(), L(0.55, 1.06, t), 32, 58)), /^topiary$/],
  [/^叶子多密$/, sky((t) => topiary({ thick: L(4, 26, t), k: 1.2, stem: 0.1 })), /^topiary$/],
  [/^种在木箱里$/, sky((t) => topiary({ box: t, stem: 0.24, k: 0.9 })), /^topiary$/],
  /* ---------- 原来那些花草新加的 ---------- */
  [
    /^几根卷着的嫩芽$/,
    sky(
      (t) =>
        mute(p.frond(32, 57, 40, -100, 9, 1, 0.3) + p.frond(32, 57, 36, -40, 9, 1, 0.3)) +
        many(L(0, 5, t), (i, _, g) => {
          const x = [32, 21, 44, 12, 53][i],
            y = [18, 26, 24, 34, 33][i];
          return (
            S(`M${f(32 + (x - 32) * 0.3)} 58Q${x} 44 ${x} ${f(y + 4)}`, SPRING[1], 3.2) +
            G(
              S("M0 5C-6 5-7-4 0-5C6-5 6 3 1 3C-2 3-2-1 1-1", SPRING[1], 3),
              `translate(${f(x + 4)} ${y}) scale(${f(0.96 * g)})`,
            )
          );
        }),
    ),
    /^fern$/,
  ],
  [
    /^新叶发红$/,
    sky(
      (t) =>
        [-150, -30, -122, -58].map((a, i) => leaf(32, 57, 34, 8, a, ...pick(i))).join("") +
        leaf(32, 57, 44, 8, -90, mix(SPRING[1], "#e6b27c", t), mix(GREEN[1], "#c98c58", t)) +
        leaf(32, 57, 40, 7, -106, mix(SPRING[1], "#e6b27c", t), mix(GREEN[1], "#c98c58", t)),
    ),
    /^fern$/,
  ],
  [
    /^叶尖多尖$/,
    paper(
      (t) =>
        P(
          `M10 56C${f(L(4, 12, t))} ${f(L(34, 40, t))} ${f(L(14, 26, t))} ${f(L(10, 22, t))} ${f(L(38, 54, t))} ${f(L(10, 9, t))}C${f(L(58, 50, t))} ${f(L(12, 34, t))} ${f(L(40, 34, t))} ${f(L(50, 48, t))} 10 56Z`,
          GREEN[1],
        ) + S(`M12 54Q26 38 ${f(L(42, 50, t))} ${f(L(20, 13, t))}`, "#c4dc74", 2.4),
    ),
    /^broad-tuft$/,
  ],
  [
    /^镶边多宽$/,
    paper(
      (t) =>
        leaf(10, 54, 60, 15, -46, "#f6f3c8", "#e6dc9c", false) +
        leaf(12, 52, L(56, 46, t), L(14, 6.5, t), -46, GREEN[1], GREEN[2]),
    ),
    /^broad-tuft$/,
  ],
  [
    /^几个吹散的$/,
    sky(
      (t) =>
        S("M22 58Q20 40 20 24", C.grassD, 2.4) +
        p.puffOf(20, 20, 11) +
        many(L(0, 3, t), (i, _, g) => {
          const x = [42, 53, 33][i],
            y = [26, 38, 40][i];
          return (
            S(`M${32 + i} 58Q${x} 46 ${x} ${y}`, C.grassD, 2.2) +
            O(x, y, 3.6 * g, "#d9d0a4") +
            [-60, -20, 20]
              .map((d) =>
                spin(
                  S(`M${x} ${y - 3}V${y - 12 * g}`, "#ffffff", 1.4) +
                    S(`M${x - 3} ${y - 14 * g}L${x} ${y - 11 * g}L${x + 3} ${y - 14 * g}`, "#ffffff", 1.5),
                  d + 30,
                  x,
                  y,
                ),
              )
              .join("")
          );
        }),
    ),
    /^dandelion$/,
  ],
  [
    /^穗顶的长苞$/,
    paper(
      (t) =>
        S("M32 66V48", "#7fae7a", 3) +
        many(8, (i) =>
          O(32 + (i % 2 ? 4 : -4), 50 - i * 3.6, 6.4 - i * 0.24, i % 2 ? "#a48fdc" : "#8b74c9", 4.6),
        ) +
        [-116, -90, -64].map((d) => leaf(32, 26, 24 * t, 5.4 * t, d, "#d9c6f6", "#b7a0e6", false)).join(""),
    ),
    /^lavender$/,
  ],
  [
    /^几棵结籽的$/,
    sky((t) =>
      many(3, (i) => {
        const x = [32, 14, 50][i],
          y = [18, 28, 30][i],
          old = clamp(t * 3 - i);
        return (
          S(`M${x} 59V${y}`, C.grassD, 3) +
          leaf(x, y + 20, 12, 4.4, i % 2 ? -30 : -150) +
          G(round("#f7c63f", 13, "#8a5b3c", 0.6)(x, y, 11), "", 1 - old * 0.9) +
          O(x, y, L(4.4, 9, old), "#7a4a2c") +
          O(x, y, L(3, 6.6, old), "#a5733f")
        );
      }),
    ),
    /^sunflower$/,
  ],
  [
    /^几串花$/,
    sky(
      (t) =>
        mute(p.hostaOf(0.4, 0.3, 7), 0.4) +
        many(L(0, 5, t), (i, _, g) => {
          const x = [32, 20, 45, 11, 54][i],
            y = [8, 16, 14, 26, 25][i];
          return (
            S(`M32 50Q${x} 34 ${x} ${y}`, "#7cb35c", 2.2) +
            many(4, (j) =>
              bell(
                x + (j % 2 ? 3.4 : -3.4),
                y + 2 + j * 4,
                (2 + j * 0.4) * g,
                "#b9a3e6",
                (j % 2 ? 1 : -1) * -40,
              ),
            )
          );
        }),
    ),
    /^hosta$/,
  ],
  [
    /^花杆多高$/,
    sky(
      (t) =>
        [-150, -30, -126, -54, -104, -76]
          .map((a, i) =>
            bent(32, 58, 24, 3.4, a, a < -90 ? -8 : 8, i % 2 ? "#8cc29b" : "#74b488", "#5a9a7a", false),
          )
          .join("") +
        S(`M32 54V${f(L(50, 6, t))}`, "#8fae6a", 3.4) +
        many(5, (i) => {
          const y = L(50, 6, t) + i * 6 * t,
            w = (3 + i * 2.6) * t;
          return [-1, 1]
            .map(
              (s) =>
                (i ? S(`M32 ${f(y + 3 * t)}L${f(32 + s * w)} ${f(y)}`, "#8fae6a", 1.8) : "") +
                O(32 + s * w, y - 1, 3.4 * t, s > 0 ? "#e0a53e" : "#f3cf62"),
            )
            .join("");
        }),
    ),
    /^agave$/,
  ],
  [
    /^几个蒴果$/,
    sky(
      (t) =>
        mute(round("#ea6a4f", 5, C.sun, 1.5)(20, 24, 11) + S("M26 58Q20 44 20 34", C.grassD, 2.2)) +
        many(L(0, 4, t), (i, _, g) => {
          const x = [38, 52, 30, 46][i],
            y = [18, 28, 36, 42][i];
          return (
            S(`M34 58Q${x} 48 ${x} ${y}`, C.grassD, 2.2) +
            O(x, y, 4.6 * g, "#a9bb86", 5.6 * g) +
            O(x - 1.2, y - 1, 1.6 * g, "#cfdcae", 3 * g) +
            O(x, y - 5.4 * g, 5 * g, "#7f8f62", 1.8 * g)
          );
        }),
    ),
    /^poppy$/,
  ],
  [
    /^几根花箭$/,
    sky(
      (t) =>
        many(8, (i) =>
          leaf(32, 54, 21, 7, -90 + (i - 3.5) * 27, i % 2 ? "#a4c79a" : "#82b183", "#5f9a7a", false),
        ) +
        many(5, (i) => leaf(32, 53, 13, 5, -90 + (i - 2) * 30, "#c4dcae", "#94bd8c", false)) +
        many(L(0, 3, t), (i, _, g) => {
          const s = i % 2 ? 1 : -1,
            k = (1 - i * 0.16) * g;
          return (
            S(
              `M32 46Q${f(32 + s * 6)} ${f(46 - 38 * k)} ${f(32 + s * 22 * k)} ${f(46 - 24 * k)}`,
              "#d98aa0",
              2.2,
            ) +
            [0, 1, 2]
              .map((j) => bell(32 + s * (12 + j * 5) * k, 46 - (35 - j * 4) * k + 5, 2.8 * k, "#ef8f8c"))
              .join("")
          );
        }),
    ),
    /^succulent$/,
  ],
  /* ---------- 草、大叶子 ---------- */
  [
    /^穗子多长$/,
    paper(
      (t) =>
        S("M32 66V46", C.grassD, 2.6) + brush("#aac263", 0.4, L(1.4, 3.6, t), 0.5, 1.2)(30, L(34, 6, t), 14),
    ),
    /^foxtail$/,
  ],
  [
    /^穗子多胖$/,
    paper((t) => S("M32 66V46", C.grassD, 2.6) + brush("#aac263", L(0.2, 0.86, t), 2.6, 0.5, 1)(30, 12, 14)),
    /^foxtail$/,
  ],
  [
    /^毛多长$/,
    paper((t) => S("M32 66V46", C.grassD, 2.6) + brush("#aac263", 0.4, 2.6, 0.5, L(0.1, 4, t))(30, 12, 14)),
    /^foxtail$/,
  ],
  [
    /^张得多开$/,
    sky(
      (t) =>
        mute(clump({ ...KITS.find((k) => k.id === "pampas")!, leaf: undefined }, { n: 2 })) +
        fanOf(
          KITS.find((k) => k.id === "pampas")!,
          11,
          42,
          L(0.24, 1.5, t),
        ),
    ),
    /^pampas$/,
  ],
  [
    /^几棵$/,
    sky((t) =>
      many(L(1, 4, t), (i, _, g) =>
        zoom(
          G(banana({ n: 5 }), `translate(${[0, -17, 17, -6][i]} 0)`),
          [0.86, 0.62, 0.56, 0.44][i] * g,
          32 + [0, -17, 17, -6][i],
          58,
        ),
      ),
    ),
    /^banana$/,
  ],
  [/^一棵几片叶子$/, sky((t) => banana({ n: L(1.5, 9, t) })), /^banana$/],
  [/^多高$/, high(banana()), /^banana$/],
  [/^叶尖往下垂$/, sky((t) => banana({ droop: L(-0.2, 1.5, t) })), /^banana$/],
  [/^风撕开几道口子$/, paper((t) => sail(8, 50, 62, -44, 22, L(0, 6.4, t), 1.24)), /^banana$/],
  [/^结一串果子$/, sky((t) => banana({ fruit: t, n: 5 })), /^banana$/],
  [/^几片叶子$/, sky((t) => monstera({ n: L(1, 7, t) })), /^monstera$/],
  [/^多高$/, high(monstera()), /^monstera$/],
  [/^张得多开$/, sky((t) => monstera({ gap: L(0.3, 1.24, t), n: 5 })), /^monstera$/],
  [/^裂口多深$/, sky((t) => split(8, 48, 58, -36, t), 90), /^monstera$/],
  [/^叶尖往下垂$/, sky((t) => monstera({ droop: t, n: 3, size: 1.2 })), /^monstera$/],
  /* ---------- 成片的 ---------- */
  ...Object.entries(ROWED).map(([id, one]): Rule => [
    /^两垄隔多远$/,
    soil((t) => bandOf(L(7.4, 21, t), one)),
    only(id),
  ]),
  [/^多高$/, sky((t) => measured(tea({ h: L(10, 36, t) }), 60 - L(10, 36, t) * 1.12)), /^tea-field$/],
  [/^上面多圆$/, sky((t) => tea({ round: t, h: 30, shoots: 0 })), /^tea-field$/],
  [
    /^开多少花$/,
    sky(
      (t) =>
        tea({ shoots: 2, h: 28 }) +
        many(L(0, 8, t), (i, _, g) =>
          star([30, 14, 47, 38, 22, 52, 9, 33][i], [34, 34, 33, 42, 45, 41, 42, 50][i], 5.4 * g),
        ),
    ),
    /^tea-field$/,
  ],
  [/^顶上冒的嫩芽$/, sky((t) => tea({ shoots: L(0, 7, t), h: 28 })), /^tea-field$/],
  [/^多高$/, high(mound({ n: 6 })), /^lavender-field$/],
  [/^多密$/, sky((t) => mound({ n: L(1.6, 11, t) })), /^lavender-field$/],
  [
    /^张得多开$/,
    sky((t) =>
      many(9, (i) => {
        const u = [0, -1, 1, -2, 2, -3, 3, -4, 4][i];
        return spin(
          S("M32 58V26", "#7fae7a", 2) +
            many(5, (j) =>
              O(32 + (j % 2 ? 1.4 : -1.4), 26 - j * 3.4, 3 - j * 0.3, j % 2 ? "#a48fdc" : "#8b74c9", 2.5),
            ),
          u * L(1.4, 15, t),
          32,
          58,
        );
      }),
    ),
    /^lavender-field$/,
  ],
  [
    /^多高$/,
    high([10, 24, 40, 54].map((x, i) => tulipIn(x, 42 - (i % 2) * 7, 6.2, 0.25, 1, i)).join("")),
    /^tulip-field$/,
  ],
  [
    /^多密$/,
    sky((t) => crowd(L(1.6, 11, t), (x, i) => tulipIn(x, 40 - (i % 3) * 6, 5.4, 0.25, 0.9, i))),
    /^tulip-field$/,
  ],
  [
    /^高矮差多少$/,
    sky((t) =>
      [10, 24, 40, 54].map((x, i) => tulipIn(x, 38 + [6, -14, 10, -8][i] * t, 6.2, 0.25, 1, i)).join(""),
    ),
    /^tulip-field$/,
  ],
  [
    /^多高$/,
    high([15, 32, 49].map((x, i) => corn(x, 46 - (i % 2 ? 0 : 5), { leaves: 6 })).join("")),
    /^corn-field$/,
  ],
  [
    /^多密$/,
    sky((t) => crowd(L(1, 7, t), (x, i) => corn(x, 46 - (i % 3) * 5, { leaves: 5 }))),
    /^corn-field$/,
  ],
  [/^一棵几片叶子$/, sky((t) => corn(32, 50, { leaves: L(2, 11, t), ears: 0, long: 1.1 })), /^corn-field$/],
  [/^一棵几个棒子$/, sky((t) => corn(32, 50, { leaves: 5, ears: L(0, 3, t), long: 1.1 })), /^corn-field$/],
  [
    /^顶上的穗多大$/,
    sky((t) => corn(32, 38, { leaves: 5, ears: 0, tassel: L(0, 2.4, t), long: 1.2 })),
    /^corn-field$/,
  ],
  [
    /^熟了几成$/,
    sky((t) => [15, 32, 49].map((x, i) => corn(x, 48 - (i % 2 ? 0 : 5), { leaves: 6, ripe: t })).join("")),
    /^corn-field$/,
  ],
  [/^多高$/, high([10, 24, 40, 54].map((x) => rice(x, 46)).join("")), /^rice-field$/],
  [/^多密$/, sky((t) => crowd(L(1.4, 11, t), (x, i) => rice(x, 40 - (i % 3) * 5))), /^rice-field$/],
  [/^张得多开$/, sky((t) => zoom(rice(32, 46, { open: L(0.1, 1.6, t) }), 1.06, 32, 59)), /^rice-field$/],
  [
    /^熟了几成$/,
    sky((t) => [12, 32, 52].map((x) => rice(x, 44, { ripe: t, open: 0.6 })).join("")),
    /^rice-field$/,
  ],
  [
    /^稻穗多大$/,
    sky((t) => zoom(rice(32, 44, { ear: L(0.5, 2, t), ripe: 0.8, open: 0.7 }), 1.1, 32, 59)),
    /^rice-field$/,
  ],
];
