/** 花草的小图里，说叶子、说一丛的那些：调的是哪种草，画的就是哪种草的叶子 */
import { C, G, L, P, S, clamp, f, flower, kinds, leaf, many, mix, spin, zoom } from "./kit";
import { bellStem, irisAt, poppyAt } from "./knobs-plants";
import * as p from "./parts";
import { air, mute, paper, pool, sky, type Rule } from "./stage";
import { GREEN, SPRING, bent, contrast } from "./trees";

const HOSTA = ["#5fa383", "#4b9075"] as const,
  AGAVE = ["#8cc29b", "#66a27c"] as const,
  only = (id: string) => new RegExp(`^${id}$`);
/** 一把叶子：n 片从根上张开，open 张多开，len 多长，w 多宽，bow 尖上往下弯多少度 */
const fan = (
  n: number,
  o: {
    open?: number;
    len?: number;
    w?: number;
    bow?: number;
    c?: readonly [string, string];
    rib?: boolean;
    y?: number;
  } = {},
) => {
  const { open = 1, len = 44, w = 5.6, bow = 26, c = [GREEN[1], GREEN[2]], rib = true, y = 58 } = o,
    m = Math.ceil(n - 1e-6);
  return Array.from({ length: m }, (_, i) => {
    /* 从正中往两边添 */
    const s = i % 2 ? 1 : -1,
      k = Math.min(1, Math.ceil(i / 2) / Math.max(1, (n - 0.4) / 2));
    return { u: i ? s * k : 0.02, g: clamp(n - i), i };
  })
    .sort((a, b) => Math.abs(b.u) - Math.abs(a.u))
    .map(({ u, g, i }) =>
      bent(
        32 + u * 3,
        y,
        len * (1 - Math.abs(u) * 0.24) * L(0.4, 1, g),
        w,
        -90 + u * 62 * open,
        Math.sign(u) * (0.3 + 0.7 * Math.abs(u)) * bow,
        i % 2 ? c[0] : mix(c[0], SPRING[1], 0.4),
        i % 2 ? c[1] : mix(c[0], c[1], 0.6),
        rib,
      ),
    )
    .join("");
};
/** 蒲公英的叶子：两边带大齿。朝 deg 长出去 */
const toothed = (x: number, y: number, len: number, deg: number, c: string, d: string, w = 1) =>
  G(
    P(
      "M0-1L5-3L7-6L10-3.500L15-7.500L18-4L24-8L27-4Q34-5 37 0Q34 5 27 4L24 8L18 4L15 7.500L10 3.500L7 6L5 3L0 1Z",
      c,
    ) +
      P("M0 0H37Q34 5 27 4L24 8L18 4L15 7.500L10 3.500L7 6L5 3L0 1Z", d, 0.8) +
      S("M2 0H33", "#d3e39a", 1.5),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(len / 37)} ${f((len / 37) * w)})`,
  );
/** 各种草各自的叶子，一丛里有 n 片 */
const LEAFY: Record<string, (n: number) => string> = {
  "broad-tuft": (n) => fan(n, { w: 6.4, len: 42 }),
  dandelion: (n) =>
    mute(S("M32 57Q31 40 32 22", C.grassD, 2.8) + p.puffOf(32, 19, 12)) +
    many(n, (i, _, g) => {
      const a = [-160, -20, -138, -42, -172, -8, -120, -60, -150, -30, -128, -52][i % 12];
      return toothed(
        32,
        57,
        (i < 6 ? 27 : 21) * g,
        a,
        i % 2 ? GREEN[1] : SPRING[1],
        i % 2 ? GREEN[2] : SPRING[2],
      );
    }),
  lavender: (n) =>
    mute(p.spikesOf(5)) + fan(n, { len: 34, w: 2.2, c: ["#8fae86", "#6d9270"], rib: false, open: 1.1 }),
  reed: (n) => mute(p.plumesOf(2)) + fan(n, { len: 48, w: 2.8, bow: 44, open: 0.8, rib: false }),
  agave: (n) => fan(n, { w: 5, len: 40, c: AGAVE, bow: 6, open: 1.25, rib: false }),
  iris: (n) =>
    mute(S("M32 57V24", C.grassD, 2.6) + irisAt(32, 22, 0.8, 0.7)) +
    fan(n, { w: 3.4, len: 42, bow: 14, open: 0.72, rib: false }),
  "lily-of-the-valley": (n) =>
    mute(bellStem(32, 57, 38, 1, 5, 0.86, 0.85)) + fan(n, { w: 7, len: 36, open: 1.15, bow: 20 }),
  reeds: (n) => mute(p.reedOf(2)) + fan(n, { len: 46, w: 2.8, bow: 20, open: 0.7, rib: false }),
};
/** 一片叶子，单独摆着：长 l，半宽 w */
const blade = (
  l: number,
  w: number,
  c: readonly [string, string] = [GREEN[1], GREEN[2]],
  turn = 14,
  rib = true,
) => {
  const a = -46;
  return bent(
    32 - Math.cos((a * Math.PI) / 180) * l * 0.5 - 2,
    32 - Math.sin((a * Math.PI) / 180) * l * 0.5 - 1,
    l,
    w,
    a - turn * 0.5,
    turn,
    c[0],
    c[1],
    rib,
  );
};
/** 照着叶子的走向收窄，露出底下那层边 */
const rimmed = (k: number) =>
  `translate(32 32) rotate(-46) scale(${f(L(0.86, 1, k))} ${f(k)}) rotate(46) translate(-32 -32)`;
/** 叶子多长：[最短, 最长, 半宽, 颜色] */
const LONG: Record<string, [string, string] | readonly [string, string]> = {
  "broad-tuft": [GREEN[1], GREEN[2]],
  agave: AGAVE,
  iris: [GREEN[1], GREEN[2]],
  "wheat-field": ["#a9c06a", "#86a557"],
};
/** 一丛里站着 n 棵，左右隔开 gap */
const clump: Record<string, (x: number, i: number) => string> = {
  daisy: (x, i) => S(`M${f(x)} 58V${28 + (i % 2) * -9}`, C.grassD, 2.2) + p.daisyOf(x, 28 + (i % 2) * -9, 8),
  tulip: (x, i) =>
    S(`M${f(x)} 58V${30 + (i % 2) * -8}`, C.grassD, 2.6) +
    bent(x, 58, 21, 3, i % 2 ? -66 : -114, i % 2 ? 16 : -16, GREEN[1], GREEN[2], false) +
    p.tulipOf(x, 33 + (i % 2) * -8, 6),
  reed: (x, i) =>
    S(`M${f(x)} 58Q${f(x)} 36 ${f(x + 2)} 24`, "#a9b56c", 2) + p.plumeOf(x + 1, 28 + (i % 2) * 5, 0.62, 0.6),
  poppy: (x, i) =>
    S(`M${f(x)} 58V${28 + (i % 2) * -8}`, C.grassD, 2.2) + poppyAt(x, 26 + (i % 2) * -8, 7.4, 0.8),
  iris: (x, i) =>
    bent(x - 1, 58, 26, 2.2, -98, -10, GREEN[2], GREEN[3], false) +
    S(`M${f(x)} 58V${30 + (i % 2) * -9}`, C.grassD, 2.2) +
    irisAt(x, 28 + (i % 2) * -9, 0.5, 0.7),
  "lily-of-the-valley": (x, i) =>
    bent(x, 58, 25, 4.6, -112, -14, GREEN[1], GREEN[2]) +
    bellStem(x + 1, 58, 30 - (i % 2) * 7, 1, 4, 0.66, 0.7),
};

export const flora: Rule[] = [
  /* 几片叶子 */
  ...Object.entries(LEAFY).map(([id, d]): Rule => [/^几片叶子$/, sky((t) => d(L(1.6, 11, t))), only(id)]),
  [
    /^一棵几片叶子$/,
    sky(
      (t) =>
        mute(S("M32 58V22", C.grassD, 3.4) + zoom(p.sunflowerOf(), 0.72, 32, 6)) +
        S("M32 58V32", GREEN[2], 3.4) +
        many(L(1, 9, t), (i, _, g) => {
          const s = i % 2 ? 1 : -1;
          return leaf(
            32,
            54 - i * 2.7,
            20 * g,
            7 * g,
            s > 0 ? -24 : -156,
            s > 0 ? GREEN[1] : GREEN[2],
            s > 0 ? GREEN[2] : GREEN[3],
          );
        }),
    ),
    /^sunflower$/,
  ],
  [
    /^底下几簇叶子$/,
    sky(
      (t) =>
        mute(
          [-13, 0, 13]
            .map(
              (d, i) =>
                S(`M32 57Q${32 + d} 40 ${32 + d} ${26 - (i % 2) * 8}`, C.grassD, 2.2) +
                p.daisyOf(32 + d, 26 - (i % 2) * 8, 8.4),
            )
            .join(""),
        ) +
        many(L(0.8, 7, t), (i, _, g) => {
          const x = 32 + [0, -11, 11, -20, 20, -5, 6][i],
            y = [58, 58, 58, 59, 59, 61, 61][i];
          return [-140, -40, -90]
            .map((a, j) =>
              leaf(
                x,
                y,
                (j > 1 ? 13 : 11) * g,
                4.4 * g,
                a,
                j > 1 ? SPRING[1] : GREEN[1],
                j > 1 ? SPRING[2] : GREEN[2],
                false,
              ),
            )
            .join("");
        }),
    ),
    /^daisy$/,
  ],
  /* 叶子多长、多宽、多大 */
  ...Object.entries(LONG).map(([id, c]): Rule => [
    /^叶子多长$/,
    paper((t) => blade(L(20, 66, t), id === "broad-tuft" ? 6 : 3.8, c, 16, id === "broad-tuft")),
    only(id),
  ]),
  [
    /^叶子多长$/,
    paper((t) =>
      toothed(32 - L(9, 30, t) * 0.72, 32 + L(9, 30, t) * 0.7, L(18, 60, t), -44, GREEN[1], GREEN[2]),
    ),
    /^dandelion$/,
  ],
  [/^叶子多宽$/, paper((t) => blade(58, L(3, 14, t))), /^broad-tuft$/],
  [/^叶子多宽$/, paper((t) => blade(58, L(4, 17, t), HOSTA)), /^hosta$/],
  [/^叶子多大$/, paper((t) => blade(L(20, 60, t), L(5, 15, t), HOSTA)), /^hosta$/],
  [/^叶子多宽$/, paper((t) => blade(64, L(1.6, 7.4, t), [GREEN[1], GREEN[2]], 22, false)), /^(reed|reeds)$/],
  [/^叶子多宽$/, paper((t) => blade(58, L(2.6, 10.5, t), AGAVE, 6, false)), /^agave$/],
  [
    /^大叶多宽$/,
    paper((t) => spin(zoom(p.frond(5, 32, 56, 0, 8, 1.1, 0.12), 1, 32, 32, L(0.42, 1.5, t)), -40)),
    /^fern$/,
  ],
  /* 叶子的浅边：一片叶子凑近看 */
  ...(
    [
      [/^镶边多宽$/, HOSTA, 17, /^hosta$/],
      [/^浅边多宽$/, AGAVE, 11, /^agave$/],
    ] as const
  ).map(([name, c, w, id]): Rule => [
    name,
    air(
      (t) =>
        blade(64, w, ["#fbf4d0", "#ecdfa4"], 14, false) + G(blade(64, w, c, 14, false), rimmed(L(1, 0.5, t))),
    ),
    id,
  ]),
  /* 张开、弯下去 */
  [/^张得多开$/, sky((t) => fan(7, { open: L(0.12, 1.24, t), w: 6 })), /^broad-tuft$/],
  [
    /^张得多开$/,
    sky((t) =>
      many(7, (i) => {
        const a = ((i - 3) / 3) * L(5, 58, t),
          q = ((a - 90) * Math.PI) / 180;
        return (
          S(`M32 58L${f(32 + Math.cos(q) * 34)} ${f(58 + Math.sin(q) * 34)}`, "#7f9f78", 2) +
          spin(p.spikeOf(32, 25, 1), a, 32, 58)
        );
      }),
    ),
    /^lavender$/,
  ],
  [
    /^张得多开$/,
    sky((t) => fan(9, { open: L(0.16, 1.42, t), w: 5, c: AGAVE, bow: 4, rib: false, len: 42 })),
    /^agave$/,
  ],
  [
    /^往外弯$/,
    sky((t) => fan(9, { open: 0.92, w: 4.8, c: AGAVE, bow: L(-46, 96, t), rib: false, len: 46 })),
    /^agave$/,
  ],
  [
    /^叶子多厚$/,
    paper((t) => {
      /* 斜着看一片剑叶，底下露出来的那一层就是厚度 */
      const h = L(1.5, 17, t),
        one = (y: number, c: string, d: string) => bent(5, 45 + y, 62, 9, -40, 26, c, d, false);
      return (
        many(Math.ceil(h / 1.2), (i) => one(h * 0.5 - i * 1.2, "#4d8a68", "#43795c")) +
        one(-h * 0.5, AGAVE[0], AGAVE[1]) +
        S(`M12 ${f(40 - h * 0.5)}Q28 ${f(23 - h * 0.5)} 52 ${f(18 - h * 0.5)}`, "#d8ecc4", 1.8, 0.8)
      );
    }),
    /^agave$/,
  ],
  [/^叶子多弯$/, sky((t) => fan(7, { bow: L(-6, 128, t), w: 5.6, open: 0.82, len: 47 })), /^broad-tuft$/],
  [
    /^梢头多弯$/,
    sky((t) => mute(p.plumesOf(1)) + fan(9, { bow: L(-4, 150, t), w: 2.6, open: 0.62, len: 56, rib: false })),
    /^reed$/,
  ],
  [
    /^梢头往下垂$/,
    sky((t) =>
      [
        [-1, 0.2],
        [1, 0.2],
        [-1, 0.72],
        [1, 0.72],
      ]
        .reverse()
        .map(([s, k], j) =>
          G(
            drooping(
              L(52, 34, k),
              L(-74, -34, k),
              L(-6, 116, t) * (j > 1 ? 0.8 : 1),
              j > 1 ? GREEN[1] : GREEN[2],
            ),
            `translate(32 57) scale(${s} 1)`,
          ),
        )
        .join(""),
    ),
    /^fern$/,
  ],
  [/^几片大叶$/, sky((t) => fern(L(1.6, 9, t), 42)), /^fern$/],
  [/^伸多远$/, sky((t) => fern(6, L(20, 50, t), 1.16)), /^fern$/],
  [
    /^叶尖往下垂$/,
    sky((t) => fan(7, { bow: L(-30, 128, t), w: 7, open: 1.06, len: 40, c: HOSTA })),
    /^hosta$/,
  ],
  [
    /^里外深浅$/,
    sky((t) => {
      const c = contrast(GREEN, t);
      return (
        fan(5, { open: 1.16, w: 6.6, len: 41, c: [c[2], c[3]], rib: false }) +
        fan(5, { open: 0.74, w: 6.2, len: 45, c: [mix(c[1], c[2], 0.5), c[2]], rib: false }) +
        fan(3, { open: 0.34, w: 6, len: 44, c: [c[0], c[1]], rib: false })
      );
    }),
    /^broad-tuft$/,
  ],
  [
    /^脚下的小叶$/,
    sky(
      (t) =>
        mute(fan(7, { w: 6, len: 44 }), 0.42) +
        many(L(0.7, 10, t), (i, _, g) => {
          const x = 32 + [-14, 14, -24, 24, -5, 6, -19, 19, -29, 29][i];
          return leaf(
            x,
            60,
            13 * g,
            5 * g,
            [-122, -58, -140, -40, -104, -76, -100, -80, -120, -60][i],
            i % 2 ? SPRING[1] : SPRING[0],
            i % 2 ? SPRING[2] : SPRING[1],
          );
        }),
    ),
    /^broad-tuft$/,
  ],
  /* 一丛多宽 */
  ...Object.entries(clump).map(([id, d]): Rule => [
    /^一丛多宽$/,
    sky((t) => [2, -2, 1, -1, 0].map((u) => d(32 + u * L(2, 12, t), u + 3)).join("")),
    only(id),
  ]),
  [
    /^花多大$/,
    paper((t) => flower(32, 32, L(9, 28, t), { ...kinds.yellow, n: 15, wide: 0.6 })),
    /^dandelion$/,
  ],
  /* 水边的 */
  [
    /^往外散多开$/,
    air(
      (t) =>
        many(7, (i) => {
          const a = ((i - 3) / 3) * L(4, 52, t);
          return bent(
            32,
            60,
            44 - Math.abs(i - 3) * 3,
            2.8,
            a - 90,
            a * 0.4,
            i % 2 ? GREEN[1] : GREEN[2],
            i % 2 ? GREEN[2] : GREEN[3],
            false,
          );
        }) +
        [-1.6, 0.4, 2]
          .map((u) => {
            const a = (u / 3) * L(4, 52, t);
            return spin(S("M32 60V22", C.grassD, 2.2) + p.rodOf(32, 16), a, 32, 60);
          })
          .join("") +
        pool(56),
    ),
    /^reeds$/,
  ],
  [
    /^散多开$/,
    air(
      (t) =>
        many(5, (i) => {
          const u = [0, -1, 1, -1.9, 1.9][i],
            x = 32 + u * L(3, 13, t),
            y = [16, 24, 27, 33, 35][i];
          return (
            S(`M${f(32 + u * 3)} 60Q${f(x)} 48 ${f(x)} ${y}`, C.grassD, 2.4) +
            p.padOf(x, y, 9.6, i % 2 ? GREEN[1] : "#7cb35c")
          );
        }) + pool(54),
    ),
    /^lotus$/,
  ],
];
/** 一丛蕨：n 片大叶，每片 len 长。wide 往两边倒多少 */
export function fern(n: number, len: number, wide = 1) {
  return Array.from({ length: Math.ceil(n) }, (_, i) => {
    const m = Math.ceil(n),
      u = m > 1 ? ((i % 2 ? 1 : -1) * Math.ceil((i + 0.01) / 2)) / Math.max(1, (n - 0.4) / 2) : 0.1;
    return { u: i ? u : 0.12, g: clamp(n - i), i };
  })
    .sort((a, b) => Math.abs(b.u) - Math.abs(a.u))
    .map(({ u, g, i }) =>
      G(
        drooping(
          len * (1 - Math.abs(u) * 0.18) * L(0.4, 1, g),
          -90 + Math.abs(u) * 58 * wide,
          24 + Math.abs(u) * 34,
          i % 2 ? GREEN[1] : GREEN[2],
        ),
        `translate(32 57) scale(${u < 0 ? -1 : 1} 1)`,
      ),
    )
    .join("");
}
/** 蕨的一片大叶，从 (0, 0) 朝 deg 长出去，梢头弯下去 turn 度 */
function drooping(len: number, deg: number, turn: number, c: string) {
  const n = 14,
    q: [number, number][] = [[0, 0]],
    dir = (s: number) => ((deg + turn * s ** 1.6) * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const a = dir((i + 0.5) / n);
    q.push([q[i][0] + (Math.cos(a) * len) / n, q[i][1] + (Math.sin(a) * len) / n]);
  }
  return (
    many(n - 3, (j) => {
      const i = j + 2,
        a = (dir(i / n) * 180) / Math.PI,
        l = 9.6 * (1 - (i / n) * 0.62);
      return (
        leaf(q[i][0], q[i][1], l, l * 0.3, a + 62, c, mix(c, C.grassX, 0.4), false) +
        leaf(q[i][0], q[i][1], l, l * 0.3, a - 62, mix(c, SPRING[0], 0.4), c, false)
      );
    }) +
    S(`M${q.map(([u, v]) => `${f(u)} ${f(v)}`).join("L")}`, C.grassD, 1.8) +
    leaf(...q[n], 6, 2, (dir(1) * 180) / Math.PI, SPRING[0], c, false)
  );
}
