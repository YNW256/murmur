/**
 * 院子、水边、营地的几选一：每个选项一张小图。
 * 放着什么、挂着什么，全用上半部分那几十样小零件；样子不一样的（帐篷、船、架子），在下半部分一样样画。
 */
import { B, C, G, O, P, S, bush, clip, f, flower, kinds, leaf, many, mix, tuft, zoom, type Art } from "./kit";
import * as p from "./parts";
import { furrow, grapes, washing } from "./bits";
import * as c from "./knobs-camp";
import * as y from "./knobs-yard";
import {
  H,
  coils,
  crateBox,
  fire,
  grass,
  lake,
  lying,
  paper,
  pg,
  pool,
  posy,
  pumpkin,
  sky,
  soil,
  stake,
  stick,
  whole,
  type Pick,
} from "./stage";

const { K } = p;
const CREAM = "#fff3df",
  CLOTH = H.red,
  at = (s: string, x: number, yy: number, k = 1) => G(s, `translate(${f(x)} ${f(yy)}) scale(${f(k)})`),
  table = <V extends string>(keys: readonly V[], draw: (k: V) => Art) =>
    Object.fromEntries(keys.map((k) => [k, draw(k)])) as Record<string, Art>;

/* ---------- 小零件，都站在 (0, 0) 上，宽高二十格上下 ---------- */
const bare = O(0, -1, 15, "#e6cfa0", 3.4) + S("M-8-2l-1.500-5M-5-2V-8M6-2l1.500-5M3-2V-7", C.grassD, 2),
  leaves = [-150, -118, -90, -62, -30]
    .map((a, i) => leaf(0, -9, 11, 4, a, i % 2 ? C.grass : C.grassD, C.grassD, false))
    .join(""),
  blooms = [
    [-6, -17],
    [6, -17],
    [0, -21],
  ]
    .map(([a, b], i) => flower(a, b, 4.6, i === 2 ? kinds.yellow : i ? kinds.white : kinds.pink))
    .join(""),
  fishes =
    G(P("M-3-6L0-3L3-6L2-2Q5 5 0 11Q-5 5-2-2Z", "#7f9fb4"), "translate(-4 -15) rotate(24)") +
    G(P("M-3-6L0-3L3-6L2-2Q5 5 0 11Q-5 5-2-2Z", "#d98f6e"), "translate(4 -16) rotate(-20)"),
  apples = [
    [-5, -14],
    [5, -14],
    [0, -16],
  ]
    .map(([a, b]) => O(a, b, 4.4, H.red) + O(a - 1.4, b - 1.4, 1.2, H.redL))
    .join(""),
  roots = [-5, 0, 5]
    .map((x) => leaf(x, -14, 9, 3, -100 + x * 3, C.grass, C.grassD, false) + O(x, -13, 2.8, "#ee8b4a", 3.4))
    .join(""),
  folded = O(-3, -13, 7, H.redL, 4) + O(4, -14, 6, CREAM, 3.6),
  /** 木桶、铁桶。里头装着什么画在口上 */
  pail = (load = "", tin = false) =>
    load +
    P("M-9-13H9L7 0H-7Z", tin ? "#a9b6b8" : K.wood) +
    P("M2-13H9L7 0H1Z", tin ? "#8c9a9e" : K.woodD, 0.5) +
    S("M-8.400-9.500H8.400M-7.600-3H7.600", tin ? "#8c9a9e" : "#8d8a86", 1.6) +
    (load ? "" : O(0, -13, 9, tin ? "#d8e0de" : K.woodL, 2.4)),
  wet = O(0, -13, 8.6, K.water, 2.2),
  crate = (load = "") =>
    load +
    B(-11, -12, 22, 12, 1.4, K.wood) +
    S("M-11-6H11", K.woodD, 1.6) +
    B(-11, -12, 3.6, 12, 1, K.woodL) +
    B(7.4, -12, 3.6, 12, 1, K.woodL),
  basket = (load = "") =>
    load +
    P("M-11-11H11Q10 0 6 0H-6Q-10 0-11-11Z", "#d8a66f") +
    S("M-10-7H10M-9-3.500H9", "#f0cf94", 1.8) +
    S("M-11-11H11", "#b98552", 2.6),
  coil =
    O(0, -2.6, 13, H.ropeD, 4) +
    O(0, -5.4, 12, H.rope, 3.8) +
    O(0, -8, 11, H.ropeD, 3.4) +
    O(0, -10, 10.4, H.rope, 3.2) +
    O(0, -10.4, 4.6, "#b48f5c", 1.4),
  keg =
    P("M-8-20H8Q12-10 8 0H-8Q-12-10-8-20Z", K.wood) +
    P("M2-20H8Q12-10 8 0H2Z", K.woodD, 0.45) +
    S("M-9.400-15.500H9.400M-9.400-4.500H9.400", "#8d8a86", 2.2),
  ring =
    O(0, -12, 12, H.red) +
    [0, 90, 180, 270]
      .map((a) =>
        G(
          P("M-3.400-12.300A12.600 12.600 0 0 1 3.400-12.300L1.700-5.600H-1.700Z", CREAM),
          `translate(0 -12) rotate(${a})`,
        ),
      )
      .join("") +
    O(0, -12, 5.6, "#d3e9e5"),
  can =
    P("M-9-14H5V0H-9Z", H.teal) +
    P("M-1-14H5V0H-1Z", H.tealD, 0.4) +
    S("M5-4L14-13", H.teal, 3) +
    S("M12-15.500L17-11", H.tealD, 3) +
    S("M-7-14Q-2-22 4-14", H.tealD, 2.4),
  spade =
    S("M4-2L-3-20", K.woodL, 2.8) +
    S("M-7-19.500H1", H.red, 3) +
    G(P("M-5-3H5L4 5Q0 9-4 5Z", H.red), "translate(4 -5) rotate(-20)"),
  bird = (body = "#7ea3bf", chest = "#f0b98d", beak = H.gold) =>
    S("M-1-4V0M3-4V0", beak, 1.4) +
    P("M-15-9L-7-11L-6-7Z", mix(body, "#3f3a55", 0.3)) +
    O(0, -9, 8, body, 5.6) +
    O(2.5, -7.6, 5.4, chest, 3.8) +
    O(7, -15, 4.6, body) +
    P("M11-16L16-14.400L11-13Z", beak) +
    P("M-9-11Q-2-14 3-9Q-3-5-9-7Z", mix(body, "#3f3a55", 0.35)) +
    O(8.2, -15.8, 0.9, "#4a4048"),
  crow = bird("#5a6075", "#6b7188", "#b3a48c"),
  gull = bird("#d5dae0", "#ffffff", H.gold),
  cushion =
    P("M-13-2Q-11-7-13-13Q0-10 13-13Q11-7 13-2Q0-5-13-2Z", H.red) + P("M-9-5Q0-9 9-5Q0-3.500-9-5Z", H.redL),
  lamp =
    S("M0-24V-19", H.ropeD, 1.8) +
    P("M-7-15L0-20L7-15Z", K.woodD) +
    B(-5.4, -15, 10.8, 11, 1.6, K.glow) +
    B(-3, -13.4, 3, 7, 1, K.glowL) +
    B(-6.4, -4.6, 12.8, 3.4, 1.2, K.woodD),
  bunting = (w = 26) =>
    S(`M${-w}-20Q0-10 ${w}-20`, H.ropeD, 1.6) +
    [-0.72, -0.36, 0, 0.36, 0.72]
      .map((k, i) => {
        const x = k * w,
          q = -15 - 5 * k * k;
        return pg(
          [
            [x - 4, q],
            [x + 4, q],
            [x, q + 9],
          ],
          [H.red, H.gold, H.teal, CREAM, H.blue][i],
          0.6,
        );
      })
      .join(""),
  flag = S("M-6 0V-26", K.woodD, 2.4) + P("M-5-26L13-20L-5-14Z", H.red),
  stool = O(0, -15, 10, K.woodL, 3) + S("M-6-14L-9 0M6-14L9 0M0-13V-1", K.woodD, 2.6),
  bowl = P("M-11-7H9L12 0H-14Z", H.red) + O(-1, -7, 10, "#8a5c3f", 2.4),
  bone = G(
    O(-7, -2, 3, CREAM) +
      O(-7, 2, 3, CREAM) +
      O(7, -2, 3, CREAM) +
      O(7, 2, 3, CREAM) +
      B(-7, -2.2, 14, 4.4, 1, CREAM),
    "rotate(-14)",
  ),
  ball =
    O(0, -9, 9, CREAM) +
    clip(
      "M-9-9a9 9 0 0 1 18 0a9 9 0 0 1-18 0Z",
      P("M-9-18Q-2-9-9 0H-12V-18ZM3-19Q-2-9 3 1H9Q4-9 9-19Z", H.teal),
    ),
  sign =
    B(-1.6, -18, 3.4, 18, 1, K.woodD) +
    B(-12, -22, 24, 11, 1.6, K.woodL) +
    P("M-6-17H5L2-14.500H-4Z", "#ee8b4a") +
    leaf(5, -16.5, 6, 2.4, -20),
  bale =
    B(-15, -15, 30, 15, 3, H.straw) +
    S("M-12-11H-2M2-9H12M-10-5H0M3-3H11", H.strawL, 1.8) +
    S("M-7-15V0M7-15V0", "#b3825a", 1.8),
  logs = lying(-3, -4.4, 24, 4.4) + lying(4, -4.4, 24, 4.4) + lying(0, -12, 24, 4.4),
  pots = at(posy(0, 0, 1), -7, 0, 0.86) + at(posy(0, 0, 1), 9, 0, 0.62),
  map =
    P("M-15-4L9-10L15-1L-9 4Z", "#6d7ea6") +
    [
      [-6, -3],
      [0, -5],
      [5, -3],
      [1, -1],
    ]
      .map(([a, b]) => O(a, b, 1.2, "#fdf0c4"))
      .join("") +
    S("M9-10L15-1", "#efdcb8", 4),
  book =
    P("M0-3L-15-8V-1L0 4L15-1V-8Z", "#c9705f") +
    P("M0-4L-13-8.400V-3L0 2Z", CREAM) +
    P("M0-4L13-8.400V-3L0 2Z", "#f3e2c6"),
  hat =
    O(0, -4, 15, H.strawD, 4.4) +
    O(0, -5, 15, H.straw, 4) +
    P("M-8-5.500C-8-17 8-17 8-5.500Q0-2.500-8-5.500Z", H.strawL) +
    S("M-7.800-7Q0-4 7.800-7", H.red, 2.6),
  drape = P("M-13-16Q0-20 13-16L11 2Q0-3-11 2Z", H.teal) + S("M-9-12Q0-16 9-12M-8-5Q0-9 8-5", H.tealL, 2),
  duck =
    O(-1, -6, 9, "#f6cf62", 6) +
    O(6, -14, 5, "#f6cf62") +
    P("M10-14.500L16-13L10-11.500Z", "#e8894e") +
    O(7.4, -15.2, 0.9, "#4a4048") +
    P("M-9-8Q-2-11 2-6Q-4-2-9-5Z", "#e3b045"),
  tray =
    O(0, -1, 14, K.woodL, 3.4) +
    P("M-9-11H3Q4-2-1-2H-6Q-10-2-9-11Z", H.teal) +
    S("M3-9L9-13", H.teal, 2.6) +
    O(-3, -12, 5, H.tealL, 1.8) +
    B(6, -6, 6, 4.4, 1.6, CREAM),
  chess =
    pg(
      [
        [-14, -2],
        [0, -7],
        [14, -2],
        [0, 3],
      ],
      K.woodD,
      1.6,
    ) +
    [
      [-7, -2],
      [0, -4.4],
      [0, 0.4],
      [7, -2],
    ]
      .map(([a, b]) =>
        pg(
          [
            [a - 3.4, b],
            [a, b - 1.2],
            [a + 3.4, b],
            [a, b + 1.2],
          ],
          CREAM,
          0.3,
        ),
      )
      .join("") +
    S("M-6-4V-11M4-3V-13", H.dark, 2.8) +
    S("M7-3V-9", CREAM, 2.8),
  fallen = [
    [-9, -3, 20],
    [5, -6, -30],
    [0, 0, 80],
    [11, 0, 10],
  ]
    .map(([a, b, d], i) => leaf(a, b, 9, 3.6, d, i % 2 ? "#e2a34c" : "#d57f4f", "#b5613a"))
    .join(""),
  petals = [
    [-9, -4],
    [3, -7],
    [11, -1],
    [-1, 0],
  ]
    .map(([a, b], i) => O(a, b, 3.4, i % 2 ? CREAM : "#f4adbb", 2.2))
    .join(""),
  bouquet = leaves + blooms,
  vines =
    S("M-15-2Q0-14 15-4", C.grassX, 2.4) +
    [
      [-11, -6, 120],
      [-4, -10, -70],
      [4, -9, 60],
      [11, -6, -50],
    ]
      .map(([a, b, d]) => leaf(a, b, 9, 4, d))
      .join("") +
    flower(0, -10, 4.4, kinds.pink) +
    flower(10, -3, 3.8, kinds.white),
  mossy =
    B(-15, -9, 30, 9, 2, K.woodL) +
    P("M-15-9H15Q13-3 8-5T-1-4T-9-3T-15-6Z", C.grass) +
    O(-6, -8.6, 3, C.grassL, 1.6),
  tassel =
    S("M-14-14H14", K.woodL, 3) +
    [-11, -5.5, 0, 5.5, 11].map((x) => S(`M${x}-13V-7`, H.ropeD, 1.6) + S(`M${x}-7V0`, CREAM, 3.6)).join(""),
  towel = P("M-9-22H9V0H-9Z", CREAM) + S("M-9-17H9M-9-10H9M-9-3H9", H.red, 3) + S("M-12-22H12", K.woodD, 2.6),
  fork =
    S("M3-26L-2-8", K.woodL, 2.8) +
    S("M-1-26.500H7", K.woodL, 2.8) +
    S("M-2-8L-3.500 2M-7-7L-8 1M3-6L2 3M-7.500-7.500Q-2-10 3-6.500", H.slate, 2),
  shovel =
    S("M3-26L-1-9", K.woodL, 2.8) +
    S("M-1-26.500H7", K.woodL, 2.8) +
    G(P("M-5-2H5L4 8Q0 12-4 8Z", H.slateL), "translate(-1 -8) rotate(12)"),
  stand = (s: string, k = 1.7, yy = 55, x = 32) => at(s, x, yy, k);
const one = (s: string, k?: number, yy?: number) => sky(() => stand(s, k, yy)),
  NONE = grass(() => at(bare, 32, 40, 1.5));

/** 名字一样、放的也一样的，都从这里拿 */
const THINGS: Record<string, Art> = {
  none: NONE,
  pail: one(pail(bouquet)),
  tin: one(pail(wet, true), 1.9),
  crate: one(crate(apples)),
  basket: one(basket(roots)),
  coil: one(coil),
  keg: one(keg),
  ring: one(ring),
  buoy: one(ring),
  can: one(can),
  spade: one(spade),
  sign: one(sign),
  bird: one(bird()),
  gull: one(gull),
  cushion: one(cushion, 1.8, 50),
  mat: one(cushion, 1.8, 50),
  lamp: one(lamp, 2, 56),
  flags: sky(() => at(bunting(), 32, 48, 1.1)),
  bunting: sky(() => at(bunting(), 32, 48, 1.1)),
  flag: one(flag, 1.75),
  stool: one(stool + at(hat, 0, -15, 0.6), 1.7),
  book: one(book, 1.6, 40),
  hat: one(hat, 1.7, 46),
  blanket: one(drape, 1.8, 50),
  bowl: one(at(bowl, 0, -4, 1) + at(bone, 6, 4, 0.8), 1.6, 48),
  ball: one(ball, 2),
  bale: one(bale),
  wood: one(logs, 1.7),
  pots: one(pots, 1.8),
  map: one(map, 1.7, 38),
  step: one(crate(B(-12.4, -15, 24.8, 4, 1.4, K.woodL)), 1.7),
  duck: lake(() => stand(duck, 1.8, 48)),
  leaf: paper(() => stand(fallen, 1.9, 36)),
  flowers: one(bouquet, 1.9),
  fish: one(pail(fishes, true), 1.8),
  apples: one(basket(apples), 1.8),
  fruit: one(crate(apples)),
  cloth: one(basket(folded), 1.8),
  pumpkin: sky(() => pumpkin(32, 1)),
  pumpkins: one(crate(at(pumpkin(0, 0.3), -5, -66, 1) + at(pumpkin(0, 0.3), 6, -66, 1)), 1.7),
  moss: one(mossy, 1.7, 48),
  vine: one(vines, 1.7, 44),
  tassel: one(tassel, 1.7),
  towel: one(towel, 1.9),
  fork: one(fork, 1.8, 52),
  tea: one(tray, 1.7, 48),
  chess: one(chess, 1.8, 42),
  petals: lake(() => stand(petals, 1.9, 38)),
  pads: lake(
    () =>
      p.padOf(20, 26, 12) +
      p.padOf(44, 32, 13, C.grassL) +
      p.padOf(26, 47, 11, C.grassD) +
      flower(44, 28, 8, kinds.pink),
  ),
};
const pickOf = (keys: string[], more: Record<string, Art> = {}) =>
  Object.fromEntries(keys.map((k) => [k, more[k] ?? THINGS[k]]));

/* ---------- 布的花样 ---------- */
/** 一块布。kind 是花样，cut 是裁成什么形状 */
const swatch = (kind: string, d = "M9 12Q32 7 55 12L57 52Q32 58 7 52Z") => {
  const bars = (n: number, down: boolean) =>
    many(n, (i) =>
      down ? B((64 / n) * i, 0, 32 / n, 64, 0, CLOTH) : B(0, (64 / n) * i, 64, 32 / n, 0, CLOTH),
    );
  return (
    P(d, ["plain", "top", "foot"].includes(kind) && kind === "plain" ? H.redL : CREAM) +
    clip(
      d,
      {
        bands: bars(5, false),
        long: bars(5, false),
        bars: bars(5, true),
        cross: bars(5, true),
        gores: bars(5, true),
        hem: S(d, CLOTH, 13),
        top: B(0, 0, 64, 25, 0, CLOTH),
        foot: B(0, 40, 64, 24, 0, CLOTH),
        patch: [
          [0, 0, H.red],
          [22, 0, H.gold],
          [43, 0, H.redL],
          [0, 22, H.goldL],
          [43, 22, H.teal],
          [22, 40, H.red],
          [0, 44, H.tealL],
        ]
          .map(([x, yy, q]) => B(+x, +yy, 21.5, 21.5, 0, q as string))
          .join(""),
      }[kind] ?? "",
    ) +
    (kind === "patch" ? S("M22 9V56M43 9V56M7 22H57M7 42H57", "#fffaf0", 1.4) : "")
  );
};
/** 旧木板三块：新的齐整，用旧的换过一块，上了年头的缺一块、长着苔 */
const aged = (k: string) =>
  [10, 26, 42]
    .map((yy, i) =>
      k === "old" && i === 1
        ? B(6, yy, 22, 13, 2, K.wood) + P(`M28 ${yy}l5 3l-3 3l4 3l-6 4Z`, K.wood)
        : B(6, yy, 52, 13, 2, k === "worn" && i === 1 ? "#edc99a" : i % 2 ? K.wood : K.woodL) +
          S(`M11 ${yy + 5}H${40 + i * 3}M20 ${yy + 9}H52`, K.woodD, 1.3, 0.6),
    )
    .join("") +
  (k === "new"
    ? ""
    : [
        [9, 16.5],
        [55, 16.5],
        [9, 48.5],
        [55, 48.5],
      ]
        .map(([x, yy]) => O(x, yy, 1.5, K.woodD))
        .join("")) +
  (k === "old" ? P("M6 42H34Q32 48 26 46T14 48T6 47Z", C.grass) + O(16, 43, 4, C.grassL, 1.8) : "");
/** 船身上刷多少漆 */
const coated = (k: string) => {
  const d = "M3 24H61Q58 42 48 48H14Q5 42 3 24Z";
  return (
    P(d, K.wood) +
    clip(
      d,
      (k === "whole"
        ? B(0, 20, 64, 40, 0, H.teal) + B(0, 22, 64, 7, 0, CREAM)
        : B(0, 22, 64, 9, 0, H.teal) + (k === "two" ? B(0, 31, 64, 8, 0, CREAM) : "")) +
        S("M0 31H64M0 39H64", K.woodD, 1.2, 0.7),
    ) +
    S("M3 24H61", K.woodL, 4)
  );
};

/* ---------- 各样东西的样子 ---------- */
const hats: Record<string, string> = {
    brim: stand(hat, 1.8, 48),
    cone:
      P("M5 44Q32 54 59 44L32 14Z", H.straw) +
      P("M32 14L59 44Q46 49 34 49Z", H.strawD, 0.6) +
      S("M18 30Q32 36 46 30M11 38Q32 46 53 38", H.strawL, 1.8),
    felt:
      O(32, 46, 26, "#6b5b5a", 7) +
      P("M18 45Q22 26 30 14Q36 8 46 12Q40 14 40 20Q44 34 46 45Q32 50 18 45Z", "#7f6e6c") +
      P("M19 41Q32 46 45 41L46 45Q32 50 18 45Z", H.red),
    pail:
      P("M16 50L21 14H43L48 50Z", "#a9b6b8") +
      P("M34 14H43L48 50H36Z", "#8c9a9e", 0.6) +
      O(32, 14, 11, "#d8e0de", 3) +
      S("M15 50H49", "#d8e0de", 3) +
      S("M16 48Q32 62 48 48", "#8c9a9e", 2),
  },
  heads: Record<string, string> = {
    sack:
      O(32, 28, 17, "#f0e2cd", 16) +
      O(27, 23, 7, "#fbf3e4", 6) +
      P("M22 43Q32 47 42 43L47 57H17Z", "#e2cfb2") +
      S("M21 43.500Q32 48 43 43.500", H.ropeD, 3.4),
    pumpkin: pumpkin(32, 1.05),
    straw:
      [-60, -36, -12, 12, 36, 60]
        .map((a, i) => G(S("M0 0V-26", i % 2 ? H.strawD : H.straw, 6), `translate(32 40) rotate(${a})`))
        .join("") +
      S("M24 40H40", H.red, 6) +
      [-24, 0, 24].map((a) => G(S("M0 0V14", H.strawD, 6), `translate(32 42) rotate(${a})`)).join(""),
  },
  shirt = P("M22 12H42L60 24L53 34L45 29V54H19V29L11 34L4 24Z", CREAM),
  plaid = clip(
    "M22 12H42L60 24L53 34L45 29V54H19V29L11 34L4 24Z",
    many(8, (i) => B(2 + i * 8, 0, 3.6, 64, 0, H.red, 0.75)) +
      many(6, (i) => B(0, 14 + i * 8, 64, 3.6, 0, H.red, 0.75)),
  ),
  dress: Record<string, string> = {
    shirt: shirt + plaid + P("M26 12L32 19L38 12Z", "#e9d3ab"),
    bib:
      shirt +
      plaid +
      P("M20 34H44L47 60H34L32 46L30 60H17Z", H.blueD) +
      B(25, 24, 14, 13, 1.6, H.blueD) +
      S("M26 25L23 12M38 25L41 12", H.blueD, 3) +
      B(28.5, 27, 7, 6, 1, H.gold),
    coat:
      P("M22 10H42L60 23L53 33L46 29L50 60H14L18 29L11 33L4 23Z", H.blueD) +
      clip(
        "M28 10H36V60H28Z",
        B(28, 0, 8, 64, 0, CREAM) + many(8, (i) => B(26, 10 + i * 7, 12, 3, 0, H.red, 0.75)),
      ) +
      S("M16 40H48", H.rope, 3) +
      [22, 30, 50].map((yy) => O(41, yy, 1.8, H.gold)).join(""),
  },
  poses = (k: string) => {
    const [a, b] = { level: [30, 30], up: [14, 14], wave: [40, 14] }[k as "level"];
    return (
      stick(32, 58, 32, 20, 4) +
      S(`M32 30L10 ${a}M32 30L54 ${b}`, H.red, 7) +
      O(10, a, 4, H.straw) +
      O(54, b, 4, H.straw) +
      P("M25 26H39L42 46H22Z", H.red) +
      O(32, 16, 8, "#f0e2cd") +
      O(32, 11, 12, H.straw, 3)
    );
  },
  guests = (k: string) =>
    whole(y.scarecrow()) +
    (k === "hat" ? at(crow, 32, 10, 0.72) : k === "none" ? "" : at(crow, 53, 27, 0.72)) +
    (k === "two" ? G(at(crow, 11, 27, 0.66), "translate(22 0) scale(-1 1)") : "");
/** 俯看的船身轮廓 */
const hulls: Record<string, string> = Object.fromEntries(
  Object.entries({
    skiff: "M32 3Q50 20 50 44L46 60H18L14 44Q14 20 32 3Z",
    double: "M32 2Q52 32 32 62Q12 32 32 2Z",
    punt: "M20 5H44Q50 32 47 60H17Q14 32 20 5Z",
  }).map(([k, d]) => [
    k,
    P(d, K.woodL) + zoom(P(d, K.woodD), 0.8, 32, 34) + S("M19 26H45M18 42H46", K.woodL, 5),
  ]),
);
const swings = {
    a: () => whole(y.swing()),
    gate: () =>
      stake(12, 12, 58, 5) +
      stake(52, 12, 58, 5) +
      stick(5, 13, 59, 13, 5) +
      S("M13 26L24 14M51 26L40 14", K.woodD, 3) +
      S("M24 15V42M40 15V42", H.ropeD, 2) +
      B(20, 41, 24, 5, 1.6, K.woodL),
    arch: () =>
      S("M8 58Q6 12 32 11Q58 12 56 58", K.woodD, 6.4) +
      S("M8 58Q6 12 32 11Q58 12 56 58", K.wood, 4) +
      S("M24 14V42M40 14V42", H.ropeD, 2) +
      B(20, 41, 24, 5, 1.6, K.woodL),
  },
  seats: Record<string, string> = {
    plank: S("M16 0V38M48 0V38", H.ropeD, 3) + B(9, 37, 46, 9, 2.4, K.woodL) + B(9, 43, 46, 4, 1.6, K.woodD),
    bench:
      S("M12 0L8 38M52 0L56 38", H.ropeD, 3) +
      [16, 24].map((yy) => B(10, yy, 44, 6, 2, K.wood)).join("") +
      B(7, 36, 50, 8, 2.4, K.woodL) +
      B(7, 41, 50, 4, 1.6, K.woodD) +
      B(6, 26, 5, 14, 1.6, K.woodD) +
      B(53, 26, 5, 14, 1.6, K.woodD),
    tyre:
      S("M32 0V22", H.ropeD, 3.4) +
      O(32, 38, 20, "#66626c") +
      O(28, 33, 13, "#8d8890", 12) +
      O(32, 38, 10, "#d3e9e5"),
    disc:
      S("M32 0V40", H.ropeD, 3.6) +
      O(32, 45, 23, K.woodD, 8) +
      O(32, 41, 23, H.cut, 7.6) +
      O(32, 41, 14, "#d9b27f", 4.4) +
      O(32, 41, 11, H.cut, 3.2) +
      O(32, 40, 4, H.ropeD, 1.8),
  },
  tents: Record<string, () => string> = {
    ridge: () => p.tent(4, 0.8),
    tipi: () =>
      S("M28 4L38 17M36 4L26 17M32 3V16", K.woodD, 2.6) +
      P("M32 12L56 58H8Z", CREAM) +
      P("M13 48L8 58H56L51 48Z", H.blue) +
      P("M32 26L42 58H22Z", "#6d4f43") +
      P("M32 26L22 58H15Z", "#fff6df") +
      P("M32 26L42 58H49Z", "#eadcbb"),
    bell: () =>
      S("M32 4V14", K.woodD, 2.6) +
      P("M32 4L43 8L32 11Z", H.red) +
      P("M32 11Q34 30 60 42V58H4V42Q30 30 32 11Z", CREAM) +
      P("M32 11Q33 30 44 36L42 42H22L20 36Q31 30 32 11Z", H.gold) +
      S("M4 42Q32 47 60 42", H.gold, 3.4) +
      P("M24 58V46Q32 40 40 46V58Z", "#6d4f43"),
    dome: () =>
      P("M4 58Q4 16 32 16T60 58Z", CREAM) +
      P("M18 58Q16 26 32 16Q22 16 14 26T4 58Z", H.redL) +
      P("M46 58Q48 26 32 16Q42 16 50 26T60 58Z", H.redL) +
      P("M21 58Q21 36 32 36T43 58Z", "#6d4f43") +
      S("M4 58Q10 14 32 16T60 58", K.woodD, 2),
  },
  slings: Record<string, () => string> = {
    posts: () => whole(y.hammock()),
    fork: () =>
      S("M9 58Q8 38 11 28L5 14M11 28L18 16M55 58Q56 38 53 28L59 14M53 28L46 16", K.woodD, 5) +
      O(6, 12, 8, C.grass, 6) +
      O(58, 12, 8, C.grass, 6) +
      P("M14 30Q32 56 50 30Q32 47 14 30Z", H.red) +
      S("M14 30Q32 47 50 30", CREAM, 2.4),
    arc: () =>
      S("M6 16Q12 54 32 54T58 16", K.woodD, 6) +
      S("M6 16Q12 54 32 54T58 16", K.wood, 3.4) +
      S("M18 60L22 50M46 60L42 50", K.woodD, 4) +
      P("M9 22Q32 52 55 22Q32 42 9 22Z", H.red) +
      S("M9 22Q32 42 55 22", CREAM, 2.4),
  };
/** 气球：一个圆囊，花样画在里头 */
const bag = (k: string) => {
  const d = "M32 4C52 4 58 18 56 29C54 40 42 48 39 54H25C22 48 10 40 8 29C6 18 12 4 32 4Z",
    grid = (tone: (i: number, j: number) => string) =>
      many(6, (i) => many(5, (j) => B(6 + i * 9, 3 + j * 11, 9.2, 11.2, 0, tone(i, j))));
  return (
    P(d, CREAM) +
    clip(
      d,
      {
        gores: [0, 2, 4]
          .map((i) =>
            P(`M32 0Q${2 + i * 15} 28 ${22 + i * 5} 56H${26 + i * 5}Q${14 + i * 15} 28 32 0Z`, H.red),
          )
          .join(""),
        spiral: grid((i, j) => ((i + j) % 4 < 2 ? H.red : CREAM)),
        bands: B(0, 0, 64, 15, 0, H.red) + B(0, 26, 64, 9, 0, H.gold) + B(0, 45, 64, 14, 0, H.red),
        zigzag: grid((i, j) => (j + (i % 2) < 2 ? CREAM : j + (i % 2) < 4 ? H.gold : H.red)),
        quilt: grid((i, j) => [H.red, CREAM, H.gold][(i + j * 2) % 3]),
      }[k] ?? "",
    ) +
    B(26, 55, 12, 8, 1.6, "#c98f58")
  );
};
const kites: Record<string, string> = {
    diamond:
      pg(
        [
          [32, 4],
          [52, 26],
          [32, 26],
        ],
        CREAM,
        1,
      ) +
      pg(
        [
          [32, 4],
          [12, 26],
          [32, 26],
        ],
        H.red,
        1,
      ) +
      pg(
        [
          [12, 26],
          [32, 60],
          [32, 26],
        ],
        CREAM,
        1,
      ) +
      pg(
        [
          [52, 26],
          [32, 60],
          [32, 26],
        ],
        H.red,
        1,
      ),
    delta:
      pg(
        [
          [32, 8],
          [4, 46],
          [32, 38],
        ],
        H.red,
        1.4,
      ) +
      pg(
        [
          [32, 8],
          [60, 46],
          [32, 38],
        ],
        H.redD,
        1.4,
      ) +
      pg(
        [
          [32, 20],
          [18, 40],
          [32, 38],
          [46, 40],
        ],
        CREAM,
        1,
      ) +
      S("M32 38V60", H.ropeD, 2),
    butterfly:
      [-1, 1]
        .map((s) =>
          G(
            O(16, 22, 14, H.blue, 12) +
              O(12, 43, 11, CREAM, 9) +
              O(17, 22, 6, H.gold, 5) +
              O(12, 43, 4, H.blue),
            `translate(32 0) scale(${s} 1)`,
          ),
        )
        .join("") +
      S("M32 18V52", H.dark, 5) +
      S("M31 17Q27 8 22 7M33 17Q37 8 42 7", K.woodD, 2),
    fish:
      P("M32 4Q48 16 44 36Q41 46 35 50L44 61L32 56L20 61L29 50Q23 46 20 36Q16 16 32 4Z", H.red) +
      clip(
        "M32 4Q48 16 44 36Q41 46 35 50H29Q23 46 20 36Q16 16 32 4Z",
        B(0, 21, 64, 9, 0, CREAM) + B(0, 38, 64, 8, 0, CREAM),
      ) +
      P("M45 24L56 34L45 36ZM19 24L8 34L19 36Z", H.gold) +
      O(27, 14, 2.6, CREAM) +
      O(37, 14, 2.6, CREAM) +
      O(27, 14, 1.2, H.dark) +
      O(37, 14, 1.2, H.dark),
    swallow:
      P(
        "M32 8Q36 12 36 18Q52 16 62 32Q48 27 37 33L36 42L46 60L32 46L18 60L28 42L27 33Q16 27 2 32Q12 16 28 18Q28 12 32 8Z",
        H.gold,
      ) +
      P("M29 32Q32 34 35 32L34 42L32 45L30 42Z", CREAM) +
      P("M44 21Q52 23 56 28Q48 25 42 26ZM20 21Q12 23 8 28Q16 25 22 26Z", H.red),
  },
  tails: Record<string, string> = {
    bows:
      S("M10 4Q26 20 22 34T44 60", H.ropeD, 2) +
      [
        [17, 12, 40],
        [23, 29, 80],
        [28, 45, 50],
        [41, 57, 30],
      ]
        .map(([x, yy, a], i) =>
          G(
            P("M0 0L-8-5V5ZM0 0L8-5V5Z", [H.red, H.gold, H.teal, H.red][i]),
            `translate(${x} ${yy}) rotate(${a})`,
          ),
        )
        .join(""),
    ribbons: S("M14 3Q34 18 20 34T34 61", H.red, 6) + S("M24 3Q48 16 38 32T54 56", H.gold, 6),
    rings:
      S("M10 4Q26 20 22 34T44 60", H.ropeD, 2) +
      [
        [15, 10, 40],
        [22, 22, 80],
        [22, 35, 100],
        [28, 47, 45],
        [38, 56, 30],
      ]
        .map(([x, yy, a], i) =>
          G(
            B(-3, -8, 6, 16, 1, [H.red, H.gold, CREAM, H.teal, H.red][i]),
            `translate(${x} ${yy}) rotate(${a})`,
          ),
        )
        .join(""),
  };
/** 小舞台的台口：顶上四种 */
const front = (k: string, inside = "") => {
  const top = 22;
  return (
    B(10, top, 44, 34, 0, "#fbe8cd") +
    inside +
    P(`M10 ${top}H26Q24 40 14 46V56H10ZM54 ${top}H38Q40 40 50 46V56H54Z`, H.red) +
    B(7, top - 3, 5, 40, 1.4, K.wood) +
    B(52, top - 3, 5, 40, 1.4, K.woodD) +
    B(2, 55, 60, 6, 1.6, K.woodL) +
    {
      bow: S(`M8 ${top}Q32 ${top - 16} 56 ${top}`, K.wood, 6),
      gable: S(`M6 ${top}L32 5L58 ${top}`, K.wood, 5.4) + O(32, 15, 3, H.gold),
      awning: many(6, (i) =>
        P(
          `M${4 + i * 9.4} ${top - 2}L${9 + i * 7.8} 8H${9 + (i + 1) * 7.8}L${4 + (i + 1) * 9.4} ${top - 2}q-4.700 7-9.400 0Z`,
          i % 2 ? CREAM : H.redD,
        ),
      ),
      flags: S(`M8 ${top - 2}H56`, K.wood, 4) + at(bunting(23), 32, 30, 1),
    }[k]
  );
};
const scenes: Record<string, string> = {
  none: "",
  night:
    B(12, 22, 40, 33, 0, "#5b6c94") +
    P("M30 26a9 9 0 1 0 8 12a7 7 0 0 1-8-12Z", "#f8dc8c") +
    [
      [42, 28],
      [24, 30],
      [44, 42],
    ]
      .map(([x, yy]) => O(x, yy, 1.4, "#fdf0c4"))
      .join(""),
  day:
    B(12, 22, 40, 33, 0, "#cfe4e6") +
    O(30, 36, 7, H.gold) +
    O(39, 44, 5, "#fff", 3) +
    O(44, 43, 4, "#fff", 3),
  sea:
    B(12, 22, 40, 33, 0, "#f6dcc0") +
    P("M31 27V42H41Z", CREAM) +
    P("M26 43H40L37 48H29Z", "#a9684f") +
    S("M12 50q5-5 10 0t10 0t10 0t10 0", "#6fa3b2", 5),
};
const rigs = (k: string, stripe = "") =>
  k === "hut"
    ? B(8, 48, 48, 9, 3, K.wood) +
      S("M17 48V28M47 48V28", K.woodD, 3.4) +
      P("M10 30L20 14H44L54 30Z", H.straw) +
      S("M18 22H46M14 27H50", H.strawD, 1.6) +
      B(20, 44, 24, 4, 1, H.red)
    : B(8, 50, 48, 9, 3, K.wood) +
      S("M8 54.500H56", K.woodD, 1.6) +
      S("M26 50V6", K.woodD, 3) +
      (k === "bare"
        ? ""
        : k === "square" || k === "lug"
          ? P(k === "lug" ? "M22 6L50 15V44H20Z" : "M12 13H42Q46 28 42 42H12Q16 28 12 13Z", CREAM) +
            (k === "square" ? P("M22 13H32Q36 28 32 42H22Q26 28 22 13Z", H.red) : "") +
            S(k === "lug" ? "M18 5L54 16" : "M9 13H45", K.wood, 3)
          : P("M28 9L52 44H28Z", CREAM) +
            P("M28 9L52 44H47Z", H.red) +
            (k === "pair" ? P("M24 13L8 44H24Z", H.red) : "")) +
      stripe;
/** 石盆、石座：一截立着的石头 */
const post_ = (k: string): string =>
    ({
      waist:
        P("M18 58L22 50Q28 40 26 26H38Q36 40 42 50L46 58Z", K.stone) +
        P("M34 26H38Q36 40 42 50L46 58H34Z", K.stoneD, 0.5),
      drum:
        B(17, 26, 30, 32, 2, K.stone) + B(34, 26, 13, 32, 2, K.stoneD, 0.5) + B(15, 50, 34, 8, 2, K.stoneL),
      stack:
        p.rock(32, 58, 40, 13, false, 1, 1) +
        p.rock(33, 47, 32, 12, true, 1, 2) +
        p.rock(31, 37, 26, 12, false, 1, 3),
      log: p.stumpOf(2, 0.6, 15, 32),
    })[k as "waist"],
  topView = (k: string, inner: string, rim: string = K.stoneL) => {
    const d = {
        round: "M20 6H44L58 20V44L44 58H20L6 44V20Z",
        square: "M8 8H56V56H8Z",
        petal: "M32 14A13 13 0 0 1 52 32A13 13 0 0 1 32 50A13 13 0 0 1 12 32A13 13 0 0 1 32 14Z",
        hex: "M18 8H46L60 32L46 56H18L4 32Z",
      }[k as "round"],
      full = k === "petal" ? zoom(P(d, rim), 1.35) : P(d, rim);
    return full + zoom(P(d, inner), k === "petal" ? 1.08 : 0.78);
  };
const dials: Record<string, () => string> = {
    table: () => whole(y.sundial()),
    tilted: () =>
      post_("waist") +
      O(32, 24, 21, K.stoneD, 21) +
      O(31, 23, 20, K.stoneL, 20) +
      many(8, (i) => G(S("M0-17V-12", K.stoneX, 2.2), `translate(31 23) rotate(${i * 45})`)) +
      S("M31 23L37 9", K.woodD, 3.4) +
      O(31, 23, 3, K.woodD),
    low: () =>
      O(32, 46, 28, K.stoneD, 13) +
      O(32, 41, 28, K.stoneL, 12) +
      many(8, (i) => {
        const a = (i / 8) * 6.283;
        return O(32 + Math.cos(a) * 21, 41 + Math.sin(a) * 8.6, 1.8, K.stoneX, 1.2);
      }) +
      P("M22 42H42V18Z", K.woodD),
    ring: () =>
      post_("drum").replace(/26/g, "36") +
      O(32, 22, 19, "none") +
      `<g fill="none" stroke="${H.goldD}" stroke-width="3"><circle cx="32" cy="20" r="16"/><ellipse cx="32" cy="20" rx="7" ry="16"/><ellipse cx="32" cy="20" rx="16" ry="6"/></g>` +
      S("M18 32L46 8", H.gold, 2.6),
  },
  tables: Record<string, () => string> = {
    round: () => whole(y.table({ r: 25, h: 26, stools: 0 })),
    slab: () =>
      B(12, 28, 11, 29, 2, K.stone) +
      B(41, 28, 11, 29, 2, K.stoneD) +
      B(4, 20, 56, 10, 2.4, K.stoneL) +
      B(4, 26, 56, 4, 1.6, K.stone),
    rough: () => p.rock(32, 57, 56, 36, false, 1, 4),
  },
  chairs: Record<string, () => string> = {
    waist: () => zoom(post_("waist"), 1.1, 32, 58) + O(32, 23, 16, K.stoneL, 5),
    drum: () =>
      P("M18 20H46Q54 38 46 57H18Q10 38 18 20Z", K.stone) +
      P("M34 20H46Q54 38 46 57H34Z", K.stoneD, 0.5) +
      O(32, 20, 14, K.stoneL, 4.4),
    cube: () => crateBox(12, 26, 28, 31, 12, K.stone, K.stoneD, K.stoneL),
    stump: () => p.stumpOf(3, 0.8, 17, 28),
  },
  crowns: Record<string, string> = {
    ball: B(25, 42, 14, 16, 2, K.stone) + O(32, 27, 17, K.stone) + O(27, 21, 8, K.stoneL, 7),
    urn:
      P("M24 58H40L36 50Q50 42 46 28Q44 20 40 17L43 10H21L24 17Q20 20 18 28Q14 42 28 50Z", K.stone) +
      P("M34 10H43L40 17Q44 20 46 28Q50 42 36 50L40 58H34Z", K.stoneD, 0.5) +
      O(32, 11, 11, K.stoneL, 2.6) +
      S("M20 14Q8 20 9 40M44 14Q56 20 55 40", K.waterL, 3),
    bud:
      P("M32 5Q48 22 44 40Q40 54 32 58Q24 54 20 40Q16 22 32 5Z", K.stone) +
      P("M32 5Q40 24 36 44Q34 54 32 58Q24 54 28 40Q24 22 32 5Z", K.stoneL),
    flowers: B(23, 40, 18, 18, 2, K.stone) + stand(bouquet, 1.7, 46),
  };
const beds: Record<string, string> = {
  brick:
    [
      [4, 24],
      [24, 24],
      [44, 24],
      [14, 37],
      [34, 37],
      [4, 50],
      [24, 50],
      [44, 50],
    ]
      .map(([x, yy]) => p.brick(x, yy, 18, 11))
      .join("") + bush(32, 16, 12),
  rock:
    bush(32, 26, 15) +
    p.rock(12, 57, 22, 20) +
    p.rock(32, 58, 24, 22, true, 1, 2) +
    p.rock(53, 57, 21, 19, false, 1, 3),
  stake: bush(32, 26, 16) + [8, 18, 28, 38, 48, 57].map((x, i) => stake(x, 32 + (i % 3) * 3, 60, 9)).join(""),
  wicker:
    bush(32, 24, 16) +
    [34, 42, 50]
      .map((yy, i) =>
        S(
          `M3 ${yy}Q12 ${yy + (i % 2 ? 5 : -5)} 21 ${yy}T40 ${yy}T61 ${yy}`,
          i % 2 ? "#c99a66" : "#dcb27c",
          6,
        ),
      )
      .join("") +
    [12, 32, 52].map((x) => B(x - 2, 27, 4, 32, 1.4, K.woodD)).join(""),
};
const tulip = (x: number, yy: number, q: string) =>
    S(`M${x} 58V${yy}`, C.grassD, 2.6) +
    leaf(x, 57, 18, 4.4, -70) +
    P(
      `M${x - 7} ${yy - 10}Q${x - 3} ${yy - 6} ${x} ${yy - 12}Q${x + 3} ${yy - 6} ${x + 7} ${yy - 10}Q${x + 8} ${yy + 3} ${x} ${yy + 4}Q${x - 8} ${yy + 3} ${x - 7} ${yy - 10}Z`,
      q,
    ),
  plants_: Record<string, string> = {
    five:
      tuft(32, 60, 1.5) +
      flower(18, 30, 11, kinds.pink) +
      flower(44, 24, 12, kinds.yellow) +
      flower(36, 44, 10, kinds.white),
    tulip: tulip(16, 30, H.red) + tulip(33, 24, H.gold) + tulip(50, 32, "#f4adbb"),
    spike: p.spikesOf(4, 1.1, 1.3),
    mix:
      tulip(14, 32, H.red) +
      p.spikeOf(48, 56, 1.8) +
      S("M32 58V34", C.grassD, 2.6) +
      flower(32, 28, 12, kinds.yellow),
  };
const arbors = (k: string) => {
  const q = { flat: "M4 22H60", arch: "M4 28Q32 4 60 28", lean: "M4 30L60 14" }[k as "flat"];
  return (
    stake(11, k === "lean" ? 28 : 24, 59, 5) +
    stake(53, k === "lean" ? 16 : 24, 59, 5) +
    S(q, K.wood, 5) +
    S(q, C.grassD, 11) +
    S(q, C.grass, 7) +
    at(grapes(0, 0, 0.45), 22, k === "arch" ? 22 : 28) +
    at(grapes(0, 0, 0.45), 40, k === "arch" ? 21 : 26)
  );
};
/** 拍近的一根柱子 */
const column = (k: string) =>
  (k === "stone"
    ? p.rock(32, 60, 34, 17, false, 1, 1) + p.rock(33, 45, 31, 16, true, 1, 2) + B(24, 2, 16, 29, 1.6, K.wood)
    : B(20, 2, 24, 60, 2, k === "paint" ? "#f2e6d2" : K.wood) +
      B(34, 2, 10, 60, 2, k === "paint" ? "#d6c5ab" : K.woodD, 0.6)) +
  leaf(20, 34, 18, 7, 200) +
  leaf(44, 20, 18, 7, -20, C.grassL, C.grass);
const garment: Record<string, (x: number, yy: number) => string> = {
  shirt: (x, yy) =>
    P(
      `M${x - 6} ${yy}H${x + 6}L${x + 12} ${yy + 7}L${x + 8} ${yy + 11}L${x + 6} ${yy + 9}V${yy + 24}H${x - 6}V${yy + 9}L${x - 8} ${yy + 11}L${x - 12} ${yy + 7}Z`,
      H.red,
    ),
  pants: (x, yy) =>
    P(
      `M${x - 6} ${yy}H${x + 6}L${x + 8} ${yy + 28}H${x + 2}L${x} ${yy + 10}L${x - 2} ${yy + 28}H${x - 8}Z`,
      H.blue,
    ),
  gown: (x, yy) => P(`M${x - 4} ${yy}H${x + 4}L${x + 11} ${yy + 30}H${x - 11}Z`, H.gold),
  sock: (x, yy) =>
    P(`M${x - 4} ${yy}H${x + 3}V${yy + 14}Q${x + 10} ${yy + 16} ${x + 9} ${yy + 22}H${x - 4}Z`, H.teal) +
    B(x - 4, yy, 7, 4, 0, CREAM),
};
const washed = (k: string) => {
  const rope = S("M0 14Q32 21 64 14", H.ropeD, 2.2);
  return (
    rope +
    {
      some: () => P("M6 16L25 18V46L6 44Z", CREAM) + garment.shirt(40, 18) + P("M54 17H66V44H54Z", H.gold),
      all: () => garment.shirt(13, 17) + garment.pants(33, 19) + garment.gown(52, 17),
      sheets: () => P("M3 15L30 18V54Q16 50 3 53Z", CREAM) + P("M34 18L61 15V53Q48 50 34 54Z", H.blueL),
      socks: () => [8, 23, 38, 53].map((x, i) => G(garment.sock(x, 17), "", i % 2 ? 0.85 : 1)).join(""),
    }[k as "some"]()
  );
};
const poles: Record<string, string> = {
  pole: stake(32, 8, 60, 9) + coils(32, 14, 9, 3) + S("M36 20Q50 26 66 24", H.ropeD, 2.6),
  tee: stake(32, 14, 60, 8) + stick(6, 15, 58, 15, 6) + S("M31 30L16 17M33 30L48 17", K.woodD, 3.4),
  fork:
    S("M32 60V32L16 8M32 33L48 8", K.woodD, 9) +
    S("M32 60V32L16 8M32 33L48 8", K.wood, 5) +
    coils(32, 34, 9, 3),
};
/** 码头的桩头 */
const stump_ = (k: string) =>
  (k === "point"
    ? P("M20 30L32 6L44 30Z", K.woodL) + P("M32 6L44 30H33Z", K.woodD, 0.5) + B(20, 29, 24, 32, 1, K.wood)
    : stake(32, 12, 61, 25)) +
  (k === "paint" ? B(19.5, 12, 25, 13, 1, "#f7ecd8") + O(32, 12.4, 12.5, "#fffaf0", 5) : "") +
  coils(32, 34, 24, 3, 4.6);
const jetty = (k: string) =>
  pool(50) +
  B(8, 36, 48, 6, 1.6, K.woodL) +
  [14, 32, 50].map((x) => B(x - 2.4, 28, 4.8, 34, 1.2, K.woodD)).join("") +
  (k === "none"
    ? ""
    : S("M8 19H56", K.wood, 4.4) + [14, 32, 50].map((x) => B(x - 1.6, 19, 3.2, 14, 1, K.wood)).join("")) +
  (k === "both"
    ? G(
        S("M12 11H60", K.woodL, 3.6) + [18, 36, 54].map((x) => B(x - 1.3, 11, 2.6, 12, 1, K.woodL)).join(""),
        "",
        0.85,
      )
    : "");
const mill = (k: string) => {
  const w =
    `<g fill="none" stroke="${K.wood}" stroke-width="4.600"><circle cx="32" cy="27" r="19"/></g>` +
    many(6, (i) =>
      G(S("M0 0V-19", K.woodL, 2.8) + B(-4, -25, 8, 5, 1, K.woodD), `translate(32 27) rotate(${i * 60})`),
    ) +
    O(32, 27, 5, K.woodD);
  return (
    w +
    {
      legs: S("M32 27L14 60M32 27L50 60", K.woodD, 5.4),
      pier: p.rock(32, 61, 30, 16, false, 1, 1) + p.rock(32, 48, 22, 15, true, 1, 2),
      gate:
        B(12, 20, 5.4, 41, 1.4, K.woodD) +
        B(46.6, 20, 5.4, 41, 1.4, K.woodD) +
        B(8, 24, 48, 5.4, 1.4, K.woodL),
    }[k]
  );
};
const scoops: Record<string, string> = Object.fromEntries(
  ["flat", "box", "paddle"].map((k) => [
    k,
    S("M-4 66Q32 26 68 66", K.wood, 9) +
      [-34, 0, 34]
        .map((a, i) =>
          G(
            k === "box"
              ? P("M-7 0H7V-20H-7Z", K.woodL) + B(-7, -21, 17, 5, 1, K.woodD)
              : B(
                  -4,
                  k === "paddle" && i === 1 ? -14 : -24,
                  8,
                  k === "paddle" && i === 1 ? 14 : 24,
                  1.6,
                  i === 1 ? K.woodL : K.woodD,
                ),
            `translate(32 78) rotate(${a}) translate(0 -36)`,
          ),
        )
        .join(""),
  ]),
);
const scopes = (k: string) => {
  const q = k === "paint" ? H.teal : K.wood,
    band = k === "wood" ? H.slate : H.gold;
  return G(
    k === "brass"
      ? B(-26, -5, 18, 10, 1, H.goldL) +
          B(-9, -8, 18, 16, 1, H.gold) +
          B(8, -11, 19, 22, 1, H.goldD) +
          O(27, 0, 4, "#9fd0da", 10)
      : P("M-26-7L24-12V12L-26 7Z", q) +
          P("M-26 0L24 0V12L-26 7Z", K.woodD, 0.25) +
          B(-28, -8, 6, 16, 1.4, band) +
          B(-3, -10.5, 5, 21, 1, band) +
          B(20, -13, 7, 26, 1.6, band) +
          O(27, 0, 4, "#9fd0da", 11.5),
    "translate(32 32) rotate(-22)",
  );
};
const holds: Record<string, string> = {
  legs: S("M32 26L14 60M32 26L50 60M32 26V58", K.wood, 5.4) + O(32, 25, 10, K.woodL, 4),
  pillar: post_("drum"),
  keg: at(keg, 32, 60, 1.75),
};
/* ---------- 新添的那些 ---------- */
const chute = (k: string) => {
    const d = k === "wave" ? "M14 13Q24 12 27 24T39 34T60 53" : "M14 13Q28 13 34 34T60 53";
    return (
      stick(7, 59, 7, 5, 4) +
      stick(17, 59, 17, 5, 4) +
      B(4, 11, 17, 4, 1.2, K.woodL) +
      S(d, H.redD, 10) +
      S(d, H.gold, 8) +
      S(d, H.red, 3.6)
    );
  },
  hut_ = (k: string) =>
    stick(17, 60, 17, 26, 4.4) +
    stick(47, 60, 47, 26, 4.4) +
    B(12, 46, 40, 5, 1.4, K.woodL) +
    B(14, 32, 36, 4, 1.4, H.gold) +
    {
      none: "",
      gable: P("M6 28L32 7L58 28Z", H.red) + S("M6 28L32 7L58 28", H.redD, 3),
      flag: S("M17 30V3", K.woodD, 2.6) + P("M18 3L42 10L18 17Z", H.red),
      bunting: at(bunting(18), 32, 37, 1),
    }[k],
  sands = (k: string) =>
    (k === "round"
      ? O(32, 34, 28, K.woodD, 22) +
        many(16, (i) => O(32 + Math.cos(i * 0.3927) * 26, 33 + Math.sin(i * 0.3927) * 20, 4.6, H.cut)) +
        O(32, 33, 21, "#efd5a2", 15.4)
      : topView(k === "hex" ? "hex" : "square", "#efd5a2", K.woodL) +
        S(k === "hex" ? "M18 8H46L60 32L46 56H18L4 32Z" : "M8 8H56V56H8Z", K.woodD, 1.6, 0.6)) +
    O(28, 31, 9, "#fbe9c4", 4),
  bone_ = (s: string) => paper(() => s),
  toysOf = {
    pail: one(at(pail(P("M-8-13Q0-21 8-13Z", "#efd5a2"), true), -5, 0, 1) + at(spade, 11, 0, 0.9), 1.6),
    castle: sky(() => c.castle(38, 15)),
    ball: one(at(ball, -5, 0, 1) + at(spade, 11, 0, 0.9), 1.6),
    bird: one(at(bird("#b08a66", "#f4e2c6"), 0, -2, 1), 1.8),
    none: NONE,
  },
  forts: Record<string, string> = {
    fort: c.castle(40, 17),
    spire:
      P("M6 60Q32 44 58 60Z", "#cfa86f") +
      P("M24 58L26 24H38L40 58Z", "#efd5a2") +
      P("M23 25L32 6L41 25Z", "#fbe9c4") +
      [
        [12, 40],
        [52, 40],
      ]
        .map(
          ([x, yy]) =>
            P(`M${x - 6} 59L${x - 5} ${yy}H${x + 5}L${x + 6} 59Z`, "#e3c48c") +
            P(`M${x - 7} ${yy + 1}L${x} ${yy - 11}L${x + 7} ${yy + 1}Z`, "#fbe9c4"),
        )
        .join(""),
    steps:
      [
        [26, 44, 14],
        [19, 31, 14],
        [12, 18, 14],
      ]
        .map(([w, yy, h], i) =>
          P(
            `M${32 - w} ${yy + h}L${32 - w * 0.9} ${yy}H${32 + w * 0.9}L${32 + w} ${yy + h}Z`,
            ["#e3c48c", "#efd5a2", "#fbe9c4"][i],
          ),
        )
        .join("") +
      S("M32 18V6", K.woodD, 2) +
      P("M32 6l9 3l-9 3Z", H.red),
  },
  tops = (k: string) => {
    const t = (x: number, w: number, sharp: boolean) =>
      B(x - w, 26, w * 2, 36, 1, "#efd5a2") +
      (sharp
        ? P(`M${x - w - 2} 27L${x} 5L${x + w + 2} 27Z`, "#fbe9c4")
        : [-0.75, 0, 0.75].map((q) => B(x + q * w - w * 0.22, 18, w * 0.44, 10, 1, "#fbe9c4")).join("") +
          B(x - w - 1.5, 25, w * 2 + 3, 5, 1, "#fbe9c4"));
    return k === "mix" ? t(18, 11, true) + t(46, 11, false) : t(32, 17, k === "cone");
  },
  shellsOf = {
    shells: paper(
      () =>
        /* 一只扇贝，一只海螺 */
        G(
          P("M0 14L-5 9Q-17 3-15-6Q-9-16 0-16T15-6Q17 3 5 9Z", H.redL) +
            S("M0 11L-10-9M0 11L-5-13M0 11V-15M0 11L5-13M0 11L10-9", "#fff0dc", 1.8) +
            P("M-6 9H6L4 15H-4Z", H.red),
          "translate(23 26) rotate(-14) scale(1.150)",
        ) +
        G(
          P("M-12 8Q-14-6 0-9Q11-9 12 1Q12 10 2 11Q-5 11-5 5Q-5 0 1 0", "#f6d9b8") +
            S("M-11 8Q-13-6 0-8Q10-8 11 1Q11 9 2 10Q-4 10-4 5Q-4 1 1 1Q5 1 5 4", "#cf9a6a", 2.2),
          "translate(45 47) rotate(16)",
        ),
    ),
    pebbles: paper(
      () =>
        O(20, 24, 12, "#a7a3a6", 9) +
        O(44, 32, 11, "#c8b6a2", 8) +
        O(26, 46, 10, "#8f9aa4", 7) +
        O(17, 21, 5, "#d5d1cf", 3),
    ),
    twigs: sky(
      () =>
        S("M16 60L22 24M34 60L32 14M50 60L44 28", K.woodD, 3) +
        leaf(22, 26, 16, 6, -70) +
        leaf(32, 16, 17, 6.4, -100, H.gold, H.goldD) +
        leaf(44, 30, 16, 6, -120),
    ),
  };
const roofs: Record<string, string> = {
    boards: P("M3 44L32 10L61 44Z", H.red) + S("M10 37H54M17 28H47M25 19H39", H.redD, 2),
    shake:
      P("M3 44L32 10L61 44Z", H.red) +
      clip(
        "M3 44L32 10L61 44Z",
        [12, 20, 28, 36]
          .map((yy, j) =>
            many(9, (i) =>
              P(`M${i * 8 - (j % 2) * 4} ${yy}h7v7q0 3-3.500 3t-3.500-3Z`, (i + j) % 2 ? H.redL : H.redD),
            ),
          )
          .join(""),
      ),
    straw:
      P("M1 47Q14 24 32 8Q50 24 63 47Q48 42 32 48Q16 42 1 47Z", H.straw) +
      S("M14 38L24 24M50 38L40 24M32 42V22", H.strawD, 2) +
      S("M22 18Q32 24 42 18", "#b3825a", 3),
    round: P("M5 46Q5 8 32 8T59 46Z", H.red) + S("M16 46Q15 20 26 9M48 46Q49 20 38 9M32 46V8", H.redD, 2),
  },
  under_ = (s: string) => B(11, 44, 42, 17, 1, K.wood) + P("M25 61V54a7 7 0 0 1 14 0V61Z", "#5b433c") + s,
  planks = (up: boolean) =>
    P("M8 8H56V60H8Z", K.wood) +
    many(5, (i) =>
      up
        ? B(9 + i * 9.4, 9, 8, 50, 1, i % 2 ? K.woodL : K.wood) + S(`M${8.4 + i * 9.4} 9V59`, K.woodD, 1.6)
        : B(9, 9 + i * 10, 46, 9, 1, i % 2 ? K.woodL : K.wood) + S(`M9 ${8.6 + i * 10}H55`, K.woodD, 1.6),
    ),
  feet_: Record<string, string> = {
    slab: p.slab(32, 46, 27, 13),
    crate: at(crate(B(-12, -15, 24, 4, 1, K.woodL)), 32, 60, 2),
    ring:
      p.rock(13, 59, 19, 17) +
      p.rock(32, 60, 21, 19, true, 1, 2) +
      p.rock(51, 59, 19, 17, false, 1, 3) +
      O(32, 40, 17, "#8d6852", 4),
  },
  pumped = (s: string, yy = 40) => feetTop(s, yy),
  feetTop = (s: string, yy: number) =>
    s + B(26, 0, 12, yy, 1, H.teal) + B(33, 0, 5, yy, 1, H.tealD, 0.6) + B(23, yy - 5, 18, 5, 1.6, H.gold),
  knobs_ = (k: string) =>
    B(20, 28, 24, 36, 2, H.teal) +
    B(35, 28, 9, 36, 2, H.tealD, 0.5) +
    B(16, 25, 32, 7, 2, H.gold) +
    {
      dome: P("M17 25Q18 7 32 7T47 25Z", H.tealL),
      spike: P("M19 25Q29 22 31 9H33Q35 22 45 25Z", H.tealL) + O(32, 8, 3.6, H.gold),
      open: O(32, 25, 14, "#3f6f6b", 4),
    }[k];
const canoes: Record<string, string> = {
    bark:
      P("M2 22Q32 32 62 22Q56 46 44 48H20Q8 46 2 22Z", "#d9ad74") +
      S("M2 22Q32 32 62 22", "#f0d9ac", 4) +
      many(8, (i) => S(`M${10 + i * 6.3} ${25 + 3.4 * Math.sin((i / 7) * 3.14)}l-1 6`, "#8d6248", 1.8)),
    paint:
      P("M2 22Q32 32 62 22Q56 46 44 48H20Q8 46 2 22Z", H.teal) +
      S("M5 28Q32 38 59 28", CREAM, 4) +
      S("M2 22Q32 32 62 22", "#f0d9ac", 4),
    dugout:
      P("M4 26H60L56 45Q54 49 48 49H16Q10 49 8 45Z", K.wood) +
      S("M8 34H52M12 42H46", K.woodD, 1.8) +
      O(32, 26, 28, K.woodL, 4) +
      O(32, 26, 23, K.woodD, 2.6),
  },
  over_ = () =>
    P("M4 40Q8 16 20 15H44Q56 16 60 40Q32 32 4 40Z", H.teal) +
    S("M4 40Q32 32 60 40", "#f0d9ac", 4) +
    O(18, 50, 7, H.cut) +
    O(46, 50, 7, H.cut) +
    O(18, 50, 3.4, "#d9b27f") +
    O(46, 50, 3.4, "#d9b27f"),
  paddles = () =>
    [-1, 1]
      .map((s) =>
        G(
          S("M0-26V8", K.woodL, 3.4) +
            P("M-6 6H6L5 24Q0 30-5 24Z", K.wood) +
            P("M-5.300 18H5.300L5 24Q0 30-5 24Z", H.red),
          `translate(32 30) rotate(${s * 32})`,
        ),
      )
      .join("");
const rides: Record<string, string> = {
    pony:
      S("M32 2V62", H.goldD, 3) +
      P(
        "M12 34Q12 26 24 27H36Q41 24 42 15L46 9L48 14L58 20L56 26L49 25Q48 36 44 39L52 52L48 54L38 42H24L14 54L10 52L17 40Q12 40 12 34Z",
        CREAM,
      ) +
      P("M42 15L46 9Q38 12 35 26L30 27Q34 16 42 15Z", H.goldD) +
      S("M12 33Q4 36 6 48", H.goldD, 4) +
      P("M22 26H35L33 34H24Z", H.red),
    swan:
      S("M30 2V62", H.goldD, 3) +
      P(
        "M6 36Q14 54 34 52Q50 50 48 36Q46 26 52 18Q50 10 43 13Q39 18 40 28Q41 36 34 36Q22 36 16 26Q14 34 6 36Z",
        "#fffdf6",
      ) +
      P("M51 15L60 17L51 20Z", "#eb9a52") +
      P("M10 34Q22 24 36 38Q24 48 14 42Z", H.redL),
    cup:
      P("M10 18H48Q48 50 36 54H22Q10 50 10 18Z", H.red) +
      O(29, 18, 19, CREAM, 5) +
      O(29, 19, 15, H.redD, 3.4) +
      S("M48 24Q60 24 58 34T46 40", CREAM, 4.4) +
      S("M11 30Q29 37 47 30", CREAM, 3.4),
  },
  tops_: Record<string, string> = Object.fromEntries(
    Object.entries({
      cone: "M2 46L32 7L62 46Z",
      bell: "M2 46Q8 24 22 19Q30 16 32 7Q34 16 42 19Q56 24 62 46Z",
      flat: "M2 46Q12 28 32 26T62 46Z",
    }).map(([k, d]) => [
      k,
      P(d, CREAM) +
        clip(d, [0, 2, 4].map((i) => P(`M32 4L${2 + i * 12} 50H${14 + i * 12}Z`, H.red)).join("")) +
        many(6, (i) => O(7 + i * 10, 47, 5, i % 2 ? H.gold : H.redL, 5.4)) +
        O(32, k === "flat" ? 25 : 7, 3.4, H.gold),
    ]),
  );
const chairs_: Record<string, string> = {
    egg:
      S("M32 0V8", H.ropeD, 3) +
      O(32, 35, 22, "#c98f58", 27) +
      O(32, 38, 16, "#8a5c3f", 20) +
      S("M12 24q6-6 12-4M11 36q3-3 5-3M53 36q-3-3-5-3", "#eebf86", 2) +
      O(32, 51, 14, H.red, 7) +
      O(32, 39, 10, CREAM, 8),
    hoop:
      S("M32 0V10M32 2L18 14M32 2L46 14", H.ropeD, 2) +
      `<circle cx="32" cy="35" r="24" fill="none" stroke="#c98f58" stroke-width="5"/>` +
      S("M14 24L44 54M20 16L52 46M50 24L20 54M44 16L12 46", "#f0dcb4", 1.8) +
      O(32, 51, 16, H.red, 7),
    sling:
      S("M10 10L32 0L54 10", H.ropeD, 2.4) +
      stick(7, 11, 57, 11, 4.4) +
      P("M12 12H52L49 44Q46 58 32 58T15 44Z", CREAM) +
      clip(
        "M12 12H52L49 44Q46 58 32 58T15 44Z",
        [0, 2, 4].map((i) => B(11 + i * 8.4, 0, 8.4, 64, 0, H.red)).join(""),
      ),
  },
  hangers: Record<string, string> = {
    arc: whole(c.chair({ h: 52, s: 0.85 })),
    tripod:
      S("M34 4L10 60M30 4L54 60M32 4V30", K.wood, 4) +
      coils(32, 8, 8, 3) +
      at(O(0, 0, 12, "#c98f58", 14) + O(0, 2, 8.4, "#8a5c3f", 10) + O(0, 7, 8, H.red, 4), 32, 41, 1),
    bough:
      S("M12 60Q16 34 11 8M13 24Q26 10 50 13", K.woodD, 8) +
      S("M12 60Q16 34 11 8M13 24Q26 10 50 13", K.wood, 4.4) +
      O(11, 8, 10, C.grass, 7) +
      O(52, 11, 10, C.grassL, 6.6) +
      S("M36 14V28", H.ropeD, 2) +
      at(O(0, 0, 11, "#c98f58", 13) + O(0, 2, 7.6, "#8a5c3f", 9) + O(0, 6.4, 7.4, H.red, 3.8), 36, 40, 1),
  };
const racked = (k: string) =>
  whole(c.fishRack({ n: 0 })) +
  { fish: [13, 26, 39, 52], mix: [13, 39], weed: [13, 39] }[k as "fish"]
    .map((x, i) => c.herring(x, 27, 1.35, i % 2 ? "#d98f6e" : "#7f9fb4"))
    .join("") +
  (k === "mix"
    ? [26, 52]
        .map(
          (x) =>
            P(`M${x} 18L${x + 7} 27H${x + 4}V37H${x - 4}V27H${x - 7}Z`, "#eec3b2") +
            S(`M${x - 3} 37V46M${x} 37V48M${x + 3} 37V46`, "#dfa595", 2),
        )
        .join("")
    : k === "weed"
      ? [26, 52].map((x) => S(`M${x} 17Q${x + 6} 26 ${x} 34T${x + 1} 52`, "#6f8f62", 6)).join("")
      : "");
const nets: Record<string, string> = {
  line: whole(c.netting()),
  fan:
    S("M32 62V3", K.woodD, 5) +
    clip(
      "M32 6L60 56H4Z",
      many(9, (i) => S(`M${-4 + i * 9} 0L${26 + i * 9} 64M${68 - i * 9} 0L${38 - i * 9} 64`, "#c9ad77", 1.8)),
    ) +
    S("M32 6L60 56H4Z", "#b8965d", 2) +
    [8, 20, 44, 56].map((x, i) => O(x, 56, 4, i % 2 ? H.gold : H.red)).join(""),
  oars:
    whole(c.netting({ h: 34 })) +
    [8, 56].map((x) => P(`M${x - 4} 20L${x - 4.6} 5Q${x} 0 ${x + 4.6} 5L${x + 4} 20Z`, H.red)).join(""),
};
const shades: Record<string, string> = {
  umbrella:
    S("M32 60V14", K.woodD, 4) +
    P("M3 32Q32-10 61 32Z", CREAM) +
    P("M3 32Q32-10 61 32H46Q42 8 32 11Q22 8 18 32Z", H.red) +
    P("M25 32Q27 14 32 11Q37 14 39 32Z", CREAM),
  canopy:
    S("M11 60V22M53 60V22", K.woodL, 4) +
    many(5, (i) =>
      P(
        `M${4 + i * 11.2} 26L${9 + i * 9.2} 9H${9 + (i + 1) * 9.2}L${4 + (i + 1) * 11.2} 26q-5.600 9-11.200 0Z`,
        i % 2 ? CREAM : H.red,
      ),
    ),
  none: whole(c.lookout({ h: 40 })).replace(/^/, ""),
};
const lids: Record<string, string> = {
    shut: whole(c.coldFrame({ w: 46, d: 26, h: 12 })),
    half:
      whole(c.coldFrame({ w: 46, d: 26, h: 12 })) +
      pg(
        [
          [33, 41],
          [54, 41],
          [60, 12],
          [39, 12],
        ],
        "#f7ecd8",
        2.6,
      ) +
      pg(
        [
          [36, 38],
          [52, 38],
          [57, 15],
          [41, 15],
        ],
        "#dcefec",
        0.6,
      ) +
      S("M44 42V34", K.woodD, 2.4),
    open:
      P("M10 6H54V30H10Z", "#f7ecd8") +
      P("M13 9H30.500V27H13ZM33.500 9H51V27H33.500Z", "#cfe8e6") +
      P("M4 44L10 30H54L60 44Z", "#8d6852") +
      [16, 27, 38, 49].map((x) => bush(x, 38, 4.6)).join("") +
      B(4, 43, 56, 15, 1.6, K.wood) +
      S("M4 50H60", K.woodD, 1.6),
  },
  boxes_ = (k: string) =>
    k === "wood"
      ? planks(false)
      : [
          [2, 10],
          [23, 10],
          [44, 10],
          [12, 23],
          [33, 23],
          [2, 36],
          [23, 36],
          [44, 36],
          [12, 49],
          [33, 49],
        ]
          .map(([x, yy]) => p.brick(x, yy, 19, 11))
          .join(""),
  heaps: Record<string, string> = {
    slats: whole(c.compost({ w: 44, h: 36 })),
    logs:
      P("M14 26Q32 10 50 26V40H14Z", "#8d6852") +
      [28, 40, 52].map((yy) => lying(30, yy, 52, 5.4)).join("") +
      [34, 46].map((yy) => O(9, yy, 5, H.cut) + O(9, yy, 2.4, "#d9b27f") + O(52, yy, 5, H.cut)).join(""),
    wire:
      P("M10 30Q32 16 54 30V56Q32 63 10 56Z", "#8d6852") +
      `<g fill="none" stroke="#a9ada8" stroke-width="1.600"><ellipse cx="32" cy="16" rx="23" ry="5.400"/><path d="M9 16V56Q32 65 55 56V16M9 30Q32 39 55 30M9 43Q32 52 55 43M20 20V60M32 21V62M44 20V60"/></g>` +
      B(7, 10, 4.4, 50, 1.4, K.wood) +
      B(52.6, 10, 4.4, 50, 1.4, K.wood),
  };
const awnings: Record<string, string> = {
    wing:
      S("M5 20L0 58M59 20L64 58", H.ropeD, 1.8) +
      stick(8, 60, 8, 14, 3.6) +
      stick(56, 60, 56, 14, 3.6) +
      P("M8 16Q32 22 56 16L63 34Q32 27 1 34Z", H.gold) +
      P("M8 16Q32 22 56 16L58 21Q32 25 6 21Z", H.goldL),
    square:
      [6, 58].map((x) => stick(x, 60, x, 18, 3.6)).join("") +
      [16, 48].map((x) => stick(x, 50, x, 10, 2.8)).join("") +
      P("M6 20Q32 26 58 20L48 10Q32 14 16 10Z", H.gold),
    lean:
      stick(10, 60, 10, 14, 3.6) +
      stick(46, 60, 46, 14, 3.6) +
      P("M10 15Q28 21 46 15L63 56Q44 50 26 57Z", H.gold) +
      P("M10 15Q28 21 46 15L49 22Q30 27 12 22Z", H.goldL),
  },
  unders: Record<string, string> = {
    stools:
      B(18, 30, 28, 4.6, 1.6, K.woodL) +
      S("M22 34L42 58M42 34L22 58", K.woodD, 3) +
      [7, 57]
        .map(
          (x) =>
            S(`M${x - 6} 44L${x + 6} 58M${x + 6} 44L${x - 6} 58`, K.woodD, 2.4) +
            S(`M${x - 7} 43Q${x} 48 ${x + 7} 43`, H.red, 4),
        )
        .join("") +
      O(32, 27, 5, H.teal, 3.6),
    mat:
      P("M4 50L16 34H60L50 50Z", H.redL) +
      S("M14 50L25 34M28 50L38 34M41 50L50 34", CREAM, 3.4) +
      at(cushion, 24, 38, 0.8) +
      at(cushion.replaceAll(H.red, H.teal).replaceAll(H.redL, H.tealL), 45, 40, 0.8),
    crates: at(crate(), 22, 58, 1.4) + at(crate(roots), 22, 41, 1.1) + at(pail(wet, true), 49, 58, 1.1),
    none: "",
  },
  decks: Record<string, string> = {
    square: whole(c.platform({ w: 46, d: 26, h: 10 })),
    round:
      O(32, 42, 29, K.woodD, 17) +
      clip(
        "M3 36a29 17 0 0 1 58 0a29 17 0 0 1-58 0Z",
        many(7, (i) => B(0, 18 + i * 5.4, 64, 4.8, 0, i % 2 ? K.wood : K.woodL)),
      ) +
      [10, 32, 54].map((x) => B(x - 2, 52, 4, 8, 1, K.woodD)).join(""),
    two:
      pg(
        [
          [6, 28],
          [14, 16],
          [44, 16],
          [36, 28],
        ],
        K.woodL,
        1,
      ) +
      pg(
        [
          [6, 28],
          [36, 28],
          [36, 36],
          [6, 36],
        ],
        K.woodD,
        1,
      ) +
      pg(
        [
          [6, 44],
          [14, 32],
          [60, 32],
          [52, 44],
        ],
        K.wood,
        1,
      ) +
      pg(
        [
          [6, 44],
          [52, 44],
          [52, 50],
          [6, 50],
        ],
        K.woodD,
        1,
      ) +
      [10, 30, 49].map((x) => B(x - 2, 50, 4, 9, 1, K.woodD)).join(""),
  },
  fences_: Record<string, string> = {
    none: B(4, 44, 56, 8, 1.6, K.woodL),
    rope:
      B(4, 46, 56, 8, 1.6, K.woodL) +
      S("M10 24Q21 36 32 24T54 24", H.ropeD, 3) +
      [10, 32, 54].map((x) => stake(x, 18, 48, 6)).join(""),
    wood:
      B(4, 46, 56, 8, 1.6, K.woodL) +
      [10, 32, 54].map((x) => B(x - 2.4, 18, 4.8, 30, 1.2, K.woodD)).join("") +
      S("M6 19H58", K.woodL, 5) +
      S("M8 33H56", K.wood, 3.6),
  },
  sets: Record<string, string> = {
    table:
      O(32, 34, 17, K.woodL, 6) +
      B(29, 37, 6, 13, 1.4, K.woodD) +
      at(posy(0, 0, 0.8), 32, 34) +
      at(cushion, 11, 55, 0.78) +
      at(cushion.replaceAll(H.red, CREAM).replaceAll(H.redL, "#ffffff"), 53, 55, 0.78),
    pots: posy(20, 58, 1.7) + posy(47, 58, 1.2),
    lounge:
      S("M8 14L22 40H60", K.woodD, 5) +
      S("M26 42V58M56 42V58", K.woodD, 4) +
      S("M11 12L24 36H58", H.gold, 8) +
      O(11, 13, 5, CREAM),
    none: "",
  };
const grills: Record<string, string> = {
    kettle: whole(c.barbecue({ r: 21, h: 32 })),
    trough:
      S("M14 40L10 60M50 40L54 60", H.slate, 3.6) +
      P("M5 24H59Q59 44 46 44H18Q5 44 5 24Z", H.teal) +
      S("M3 24H61", H.slateL, 4) +
      at(fire(0, 0, 0.7), 32, 23),
    stone:
      p.rock(12, 60, 18, 16) +
      p.rock(12, 45, 17, 16, true, 1, 2) +
      p.rock(52, 60, 18, 16, false, 1, 3) +
      p.rock(52, 45, 17, 16, true, 1, 4) +
      B(20, 34, 24, 26, 0, "#51423f") +
      B(3, 25, 58, 8, 2.4, K.stoneL) +
      at(fire(0, 0, 0.9), 32, 57) +
      S("M8 21H56", H.slate, 3),
  },
  foods: Record<string, string> = {
    skewer: [-1, 1]
      .map((s) =>
        G(
          S("M0-28V28", "#d9b483", 2.6) +
            [-15, -5, 5, 15]
              .map((yy, i) => O(0, yy, 6, ["#b5654a", H.gold, "#7fa85a", H.red][i], 5))
              .join(""),
          `translate(${32 + s * 12} 32) rotate(${s * 12})`,
        ),
      )
      .join(""),
    fish:
      G(c.herring(0, 0, 2.2, "#7f9fb4"), "translate(21 26) rotate(12)") +
      G(c.herring(0, 0, 2.2, "#d98f6e"), "translate(44 30) rotate(-10)"),
    corn: [-1, 1]
      .map((s) =>
        G(
          O(0, -4, 8, H.gold, 19) +
            clip(
              "M-8-4a8 19 0 0 1 16 0a8 19 0 0 1-16 0Z",
              many(6, (i) => S(`M-8 ${-19 + i * 6}H8`, H.goldD, 1.4)) + S("M-3-24V16M3-24V16", H.goldD, 1.4),
            ) +
            P("M-8 2Q-7 18 0 22Q7 18 8 2Q2 12 0 14Q-2 12-8 2Z", C.grass),
          `translate(${32 + s * 13} 32) rotate(${s * 14})`,
        ),
      )
      .join(""),
    mix:
      G(
        S("M0-28V28", "#d9b483", 2.6) +
          [-15, -5, 5, 15].map((yy, i) => O(0, yy, 6, ["#b5654a", H.gold, "#7fa85a", H.red][i], 5)).join(""),
        "translate(18 32)",
      ) + G(c.herring(0, 0, 2.1, "#7f9fb4"), "translate(44 26)"),
    none:
      [16, 27, 38, 49].map((x) => S(`M${x} 14V50`, H.slate, 3)).join("") +
      S("M10 14H55M10 50H55", H.slate, 4),
  };
const kilns: Record<string, string> = {
  dome: whole(c.oven({ r: 25, h: 40 })),
  bottle:
    P("M8 60Q4 36 22 24Q27 18 27 6H37Q37 18 42 24Q60 36 56 60Z", "#cf8d6c") +
    S("M10 50H54M9 41H55M16 32H48M23 23H41", "#e6b899", 1.8) +
    B(25, 3, 14, 5, 2, K.tileL) +
    P("M24 60V51a8 8 0 0 1 16 0V60Z", "#51393a") +
    at(fire(0, 0, 0.5), 32, 60),
  long:
    B(46, 6, 9, 32, 1.4, K.tileD) +
    B(44, 4, 13, 5, 2, K.tileL) +
    P("M2 60Q2 28 18 28H46Q62 28 62 60Z", "#cf8d6c") +
    P("M2 60Q2 28 18 28T34 60Z", "#e0a688") +
    P("M11 60V52a7 7 0 0 1 14 0V60Z", "#51393a") +
    at(fire(0, 0, 0.45), 18, 60),
};
/** 温床里的苗 */
const seedlings: Record<string, Art> = {
  green: soil(() => [14, 32, 50].map((x) => [22, 46].map((yy) => bush(x, yy, 7.4)).join("")).join("")),
  pots: one(at(posy(0, 0, 1), -10, 0, 1) + at(posy(0, 0, 1), 10, 0, 1), 1.4),
  mix: soil(() => bush(16, 30, 9) + bush(20, 50, 7) + posy(44, 54, 1.4)),
};
/** 菜地：几垄什么 */
const crops: Record<string, Art> = {
  mix: soil(
    () =>
      furrow(24, 1, 0) +
      furrow(50, 1, 0) +
      y.cabbage(16, 48, 10) +
      pumpkin(46, 0.5) +
      [14, 30, 46].map((x) => S(`M${x} 26V8`, K.woodD, 2) + O(x + 4, 16, 3.4, H.red)).join(""),
  ),
  greens: soil(
    () =>
      furrow(48, 1, 0) +
      y.cabbage(18, 46, 13) +
      [38, 44, 50].map((x, i) => S(`M${x} 50L${x - 3 + i * 3} 14`, i % 2 ? C.grass : C.grassD, 4)).join(""),
  ),
  roots: soil(
    () =>
      furrow(46, 1, 0) +
      [16, 34, 52]
        .map(
          (x, i) =>
            [-120, -90, -60]
              .map((a) => leaf(x, 40, 20, 6, a, i % 2 ? C.grass : C.grassL, C.grassD))
              .join("") + O(x, 44, 6.6, i % 2 ? "#ee8b4a" : "#b5486c"),
        )
        .join(""),
  ),
  beans: sky(
    () =>
      S("M32 6L14 58M32 6L50 58M32 6V58", K.woodD, 3) +
      [
        [24, 26, 200],
        [38, 22, -20],
        [22, 42, 160],
        [43, 40, 10],
        [32, 34, -90],
        [32, 52, -60],
      ]
        .map(([x, yy, a]) => leaf(x, yy, 14, 6, a))
        .join("") +
      coils(32, 9, 6, 2),
  ),
  corn: sky(
    () =>
      S("M22 60V10M46 60V16", C.grassD, 4) +
      [
        [22, 34, -30],
        [22, 26, 210],
        [46, 38, -35],
        [46, 30, 215],
        [22, 50, 200],
      ]
        .map(([x, yy, a]) => leaf(x, yy, 22, 5, a))
        .join("") +
      O(27, 30, 4.6, H.gold, 9) +
      O(41, 36, 4.6, H.gold, 9) +
      S("M22 10L18 3M22 10V2M22 10L26 3", H.strawD, 2),
  ),
  young: soil(() =>
    [24, 48]
      .map(
        (yy) =>
          furrow(yy, 1, 0) +
          [14, 32, 50]
            .map((x) => leaf(x, yy, 9, 4, -140) + leaf(x, yy, 9, 4, -40, C.grassL, C.grass))
            .join(""),
      )
      .join(""),
  ),
};
const fencing: Record<string, Art> = {
  none: soil(() => furrow(34, 1, 0) + [16, 32, 48].map((x) => bush(x, 32, 6)).join("")),
  boards: soil(
    () =>
      bush(20, 26, 8) +
      bush(42, 26, 8) +
      B(4, 34, 56, 9, 1.6, K.woodL) +
      B(4, 45, 56, 9, 1.6, K.wood) +
      B(3, 29, 7, 30, 1.6, K.woodD) +
      B(54, 29, 7, 30, 1.6, K.woodD),
  ),
  sticks: soil(
    () =>
      bush(20, 24, 8) +
      bush(42, 24, 8) +
      S("M2 46H62", K.woodD, 3) +
      [8, 18, 28, 38, 48, 58].map((x, i) => stake(x, 28 + (i % 3) * 3, 58, 6)).join(""),
  ),
};
const TABLE = whole(y.table({ r: 25, h: 24, stools: 0 }));
const on_ = (body: string, s: string, k: number, yy: number, x = 32) => sky(() => body + at(s, x, yy, k));

/** 名字很平常的（“头”“架子”），只管这几样，不去碰别人的 */
const MINE =
  /^(veg-plot|pumpkins|scarecrow|rowboat|swing|tent|hammock|balloon|kite|little-stage|raft|birdbath|sundial|stone-table|fountain|flower-bed|grape-arbor|clothesline|dock|waterwheel|easel|spyglass|slide|sandbox|sandcastle|doghouse|hand-pump|canoe|sailboat|carousel|hanging-chair|fish-rack|net-rack|lifeguard-chair|cold-frame|compost-bin|tarp|wood-deck|grill|kiln)$/;
/** 原来就有的几个选项，图照用 */
const had = (name: RegExp) => y.yardPicks.find(([r]) => String(r) === String(name))?.[1];
/** 画架上的一幅画 */
const canvas = (d: string) =>
  sky(() => whole(y.easel({ what: "blank", w: 38, h: 32, up: 18 })) + zoom(d, 1, 32, 32));
const picks: Pick[] = [
  [
    /桌上放着/,
    {
      ...had(/桌上放着/),
      tea: on_(TABLE, tray, 1.05, 34),
      chess: on_(TABLE, chess, 1.1, 34),
      cloth: sky(
        () =>
          TABLE +
          P("M8 32Q32 24 56 32L58 45Q50 41 44 46Q36 41 30 46Q22 41 16 46Q12 41 6 45Z", CREAM) +
          S("M14 31V43M24 29V43M34 28.500V43M44 29.500V43M9 37H56", H.red, 3, 0.75),
      ),
    },
    /^stone-table$/,
  ],
  [
    /画的是什么/,
    {
      ...had(/画的是什么/),
      sea: canvas(
        B(17, 12, 30, 26, 0.6, "#cfe6ea") +
          P("M31 15V28H40Z", CREAM) +
          P("M30 17V28H23Z", H.red) +
          P("M23 29H41L38 33H26Z", "#a9684f") +
          B(17, 32, 30, 6, 0, "#6fa3b2"),
      ),
      night: canvas(
        B(17, 12, 30, 26, 0.6, "#5b6c94") +
          O(38, 20, 5, "#f8dc8c") +
          [
            [22, 17],
            [28, 22],
            [44, 28],
          ]
            .map(([a, b]) => O(a, b, 1.2, "#fdf0c4"))
            .join("") +
          P("M17 38V33Q27 27 35 32T47 31V38Z", "#3f5a5f"),
      ),
      house: canvas(
        B(17, 12, 30, 26, 0.6, "#cfe6ea") +
          B(17, 32, 30, 6, 0, C.grass) +
          B(26, 23, 13, 11, 0.6, CREAM) +
          P("M23 24L32.500 15L42 24Z", H.red) +
          B(31, 28, 4, 6, 0.6, K.woodD),
      ),
      fruit: canvas(
        B(17, 12, 30, 26, 0.6, "#f6dcc0") +
          O(28, 26, 5, H.red) +
          O(37, 27, 4.6, H.gold) +
          O(32, 22, 4.4, "#f2935c") +
          O(32, 32, 12, H.teal, 3),
      ),
    },
    /^easel$/,
  ],
  /* 菜地、南瓜、稻草人 */
  [/^种的是$/, crops],
  [/^围着$/, fencing],
  [/^旁边放着$/, pickOf(["none", "can", "basket", "sign"]), /^veg-plot$/],
  [
    /^底下垫着$/,
    {
      none: sky(() => pumpkin(32, 1)),
      bale: one(bale),
      crate: THINGS.pumpkins,
      basket: one(basket(at(pumpkin(0, 0.32), 0, -66, 1)), 1.8),
    },
  ],
  [/^戴着什么$/, table(["brim", "cone", "felt", "pail"], (k) => sky(() => hats[k]))],
  [/^头$/, table(["sack", "pumpkin", "straw"], (k) => sky(() => heads[k]))],
  [/^穿着什么$/, table(["shirt", "bib", "coat"], (k) => sky(() => dress[k]))],
  [/^胳膊$/, table(["level", "up", "wave"], (k) => sky(() => poses(k)))],
  [/^停着乌鸦$/, table(["none", "arm", "two", "hat"], (k) => sky(() => guests(k)))],
  [
    /^围巾$/,
    {
      none: sky(() => heads.sack),
      scarf: sky(
        () =>
          heads.sack +
          S("M17 44Q32 52 47 44", H.red, 9) +
          P("M38 46L46 45L48 63H40Z", H.red) +
          S("M41 53H47M42 58H48", CREAM, 2.4),
      ),
    },
  ],
  /* 船和水上的 */
  [/^什么船$/, table(["skiff", "double", "punt"], (k) => lake(() => hulls[k]))],
  [
    /^船里装着$/,
    {
      ...pickOf(["none", "fish", "flowers", "pumpkins", "cushion", "coil", "buoy", "fruit"]),
      paddle: sky(paddles),
      camp: one(
        at(basket(folded), 7, 0, 0.9) +
          at(O(0, -6, 10, H.red, 6) + S("M-4-11.500V-0.500M4-11.500V-0.500", H.rope, 2), -10, 0, 0.9),
        1.5,
      ),
    },
  ],
  [/^漆刷多少$/, table(["one", "whole", "two"], (k) => sky(() => coated(k)))],
  [/^新旧$/, table(["new", "worn", "old"], (k) => paper(() => aged(k)))],
  [/^什么帆$/, table(["tri", "square", "hut", "bare", "pair", "lug", "one"], (k) => sky(() => rigs(k)))],
  [
    /^帆的花样$/,
    table(["plain", "bands", "top", "foot"], (k) =>
      sky(() => swatch(k, "M20 4L56 58H20Z") + S("M17 3V62", K.woodD, 3.4)),
    ),
  ],
  [/^筏上放着$/, { ...pickOf(["none", "keg", "crate", "fish", "coil"]), basket: one(basket(bouquet)) }],
  [/^什么样的$/, table(["bark", "paint", "dugout"], (k) => lake(() => canoes[k])), /^canoe$/],
  [/^怎么放着$/, { up: lake(() => canoes.paint), over: sky(over_) }],
  /* 秋千、帐篷、吊床 */
  [/^架子的样子$/, table(["a", "gate", "arch"], (k) => sky(swings[k]))],
  [/^座的样子$/, table(["plank", "bench", "tyre", "disc"], (k) => sky(() => seats[k]))],
  [/^坐垫$/, { none: sky(() => seats.plank), pad: sky(() => seats.plank + at(cushion, 32, 42, 1.35)) }],
  [
    /^梁上挂着$/,
    {
      none: sky(() => stick(2, 16, 62, 16, 7)),
      flags: sky(() => stick(2, 12, 62, 12, 7) + at(bunting(), 32, 40, 1.1)),
    },
  ],
  [/^什么样的$/, table(["ridge", "tipi", "bell", "dome"], (k) => sky(tents[k])), /^tent$/],
  [
    /^布的花样$/,
    table(["bands", "bars", "plain", "hem", "patch", "long", "cross"], (k) => sky(() => swatch(k))),
  ],
  [/^门口放着$/, pickOf(["none", "crate", "pail", "cushion", "flags"]), /^tent$/],
  [/^挂在哪$/, table(["posts", "fork", "arc"], (k) => sky(slings[k]))],
  [
    /^两边$/,
    {
      none: sky(() => swatch("long", "M4 14Q32 40 60 14V32Q32 58 4 32Z")),
      tassel: sky(
        () =>
          swatch("long", "M4 10Q32 34 60 10V26Q32 50 4 26Z") +
          [8, 18, 28, 38, 48, 57]
            .map((x) => S(`M${x} ${f(38 - Math.abs(x - 32) * 0.36 + 2)}v11`, H.ropeD, 3))
            .join(""),
      ),
    },
  ],
  [/^还放着$/, pickOf(["none", "book", "blanket", "hat"])],
  /* 气球、风筝、舞台 */
  [/^气囊的花样$/, table(["gores", "spiral", "bands", "zigzag", "quilt"], (k) => sky(() => bag(k), 66))],
  [/^篮子里$/, { ...pickOf(["none", "apples", "cloth"]), flowers: one(basket(bouquet), 1.8) }],
  [
    /^篮子外面$/,
    {
      bags: one(
        basket() +
          [-9, 0, 9]
            .map(
              (x) =>
                S(`M${x}-11V-7`, H.ropeD, 1.4) +
                P(`M${x - 2.6}-6H${x + 2.6}Q${x + 5} 2 ${x} 2T${x - 2.6}-6Z`, "#c9a06e"),
            )
            .join(""),
        1.9,
      ),
      flags: one(basket() + at(bunting(12), 0, 8, 0.95), 1.9),
    },
  ],
  [/^什么风筝$/, table(["diamond", "delta", "butterfly", "fish", "swallow"], (k) => sky(() => kites[k], 70))],
  [/^尾巴$/, table(["bows", "ribbons", "rings"], (k) => sky(() => tails[k], 70))],
  [/^顶上$/, table(["bow", "gable", "awning", "flags"], (k) => sky(() => front(k))), /^little-stage$/],
  [
    /^布景$/,
    table(["none", "night", "day", "sea"], (k) => sky(() => zoom(front("bow", scenes[k]), 1.15, 32, 60))),
  ],
  [/^台上放着$/, { ...pickOf(["none", "stool", "flowers"]), crate: one(crate(folded)) }],
  /* 石头的那几样 */
  [
    /^底下是什么$/,
    table(["waist", "drum", "stack", "log"], (k) =>
      sky(
        () =>
          P("M10 14H54Q52 27 40 28H24Q12 27 10 14Z", K.stoneL) +
          O(32, 14, 22, K.stone, 4.4) +
          O(32, 14, 18, K.water, 3) +
          post_(k),
      ),
    ),
  ],
  [
    /^盆的样子$|^池子的样子$/,
    table(["round", "square", "petal"], (k) =>
      grass(() => topView(k, K.water) + S("M22 30q5-4 10 0t10 0M26 38q4-3 8 0t8 0", K.waterL, 2.4)),
    ),
  ],
  [
    /^盆边来客$/,
    {
      none: sky(() => whole(y.bath())),
      one: on_(whole(y.bath()), bird(), 1, 27, 38),
      two: sky(
        () =>
          whole(y.bath()) +
          at(bird(), 46, 27, 0.86) +
          G(at(bird("#b08a66", "#f4e2c6"), 46, 27, 0.8), "translate(64 0) scale(-1 1)"),
      ),
      leaf: THINGS.leaf,
    },
  ],
  [/^什么样的$/, table(["table", "tilted", "low", "ring"], (k) => sky(dials[k])), /^sundial$/],
  [
    /^盘上$/,
    { none: sky(() => whole(y.sundial())), bird: THINGS.bird, leaf: THINGS.leaf, rose: THINGS.vine },
  ],
  [/^桌子的样子$/, table(["round", "slab", "rough"], (k) => sky(tables[k]))],
  [/^凳子的样子$/, table(["waist", "drum", "cube", "stump"], (k) => sky(chairs[k]))],
  [/^顶上$/, table(["ball", "urn", "bud", "flowers"], (k) => sky(() => crowns[k])), /^fountain$/],
  [/^池子里漂着$/, { ...pickOf(["pads", "duck", "petals"]), none: lake(() => "") }],
  /* 花坛、葡萄架、晾衣绳 */
  [/^围边用什么$/, table(["brick", "rock", "stake", "wicker"], (k) => sky(() => beds[k]))],
  [/^种着什么$/, table(["five", "tulip", "spike", "mix"], (k) => sky(() => plants_[k])), /^flower-bed$/],
  [
    /^正中间$/,
    {
      none: sky(() => whole(y.bed())),
      ball: sky(
        () =>
          B(30, 34, 4.4, 26, 1.4, K.woodD) +
          bush(32, 24, 18) +
          flower(25, 18, 5, kinds.pink) +
          flower(39, 28, 5, kinds.white),
      ),
      bird: sky(
        () =>
          B(30, 40, 4.4, 20, 1.4, K.woodD) +
          B(20, 20, 24, 22, 1.6, K.woodL) +
          O(32, 30, 5, H.dark) +
          P("M13 23L32 5L51 23L47 26L32 12L17 26Z", H.red),
      ),
    },
  ],
  [/^架顶$/, table(["flat", "arch", "lean"], (k) => sky(() => arbors(k)))],
  [/^柱子$/, table(["wood", "stone", "paint"], (k) => sky(() => column(k))), /^grape-arbor$/],
  [
    /^架子底下$/,
    {
      none: NONE,
      bench: sky(
        () =>
          B(4, 34, 56, 7, 2, K.woodL) +
          B(4, 39, 56, 3, 1, K.woodD) +
          B(11, 41, 7, 18, 1.4, K.wood) +
          B(46, 41, 7, 18, 1.4, K.woodD),
      ),
      basket: one(basket(at(grapes(0, 0, 0.42), 0, -22, 1)), 1.8),
      table: sky(() => sets.table),
    },
  ],
  [/^晾着什么$/, table(["some", "all", "sheets", "socks"], (k) => sky(() => washed(k)))],
  [/^桩的样子$/, table(["pole", "tee", "fork"], (k) => sky(() => poles[k]))],
  [/^绳子底下$/, { none: sky(() => washing(3, 1)), basket: THINGS.cloth, pail: one(pail(wet), 1.9) }],
  /* 码头、水车 */
  [/^桩头$/, table(["flat", "paint", "point"], (k) => sky(() => stump_(k)))],
  [/^扶手$/, table(["none", "one", "both"], (k) => sky(() => jetty(k)))],
  [
    /^尽头放着$/,
    {
      ...pickOf(["none", "keg", "coil", "flowers"]),
      rod: one(
        at(pail(fishes, true), -6, 0, 0.9) +
          S("M4-2L17-28", K.woodL, 2) +
          S("M17-28V-6", "#f4ead6", 1) +
          O(17, -5, 2, H.red),
        1.5,
      ),
      crate: one(crate(fishes)),
      flowers: THINGS.pail,
    },
  ],
  [
    /^桩上挂着$/,
    { none: sky(() => stake(32, 8, 61, 16)), ring: sky(() => stake(32, 6, 61, 14) + at(ring, 32, 52, 1.4)) },
  ],
  [/^架子$/, table(["legs", "pier", "gate"], (k) => sky(() => mill(k))), /^waterwheel$/],
  [
    /^水槽$/,
    {
      none: sky(() => mill("legs")),
      top: sky(
        () =>
          zoom(mill("legs"), 0.82, 46, 62) +
          B(-2, 9, 38, 6, 1, K.woodL) +
          S("M0 10H36Q42 11 42 20", K.waterL, 3) +
          S("M8 15V60M22 15V60", K.woodD, 3),
      ),
    },
  ],
  [/^斗板$/, table(["flat", "box", "paddle"], (k) => sky(() => scoops[k], 80))],
  [
    /^长着$/,
    { none: one(B(-15, -9, 30, 9, 2, K.woodL), 1.7, 48), moss: THINGS.moss, flowers: THINGS.flowers },
  ],
  /* 画架、望远镜 */
  [
    /^画框$/,
    {
      none: sky(() => whole(y.easel({ w: 36, h: 32, up: 18 }))),
      frame: paper(
        () =>
          B(7, 9, 50, 46, 2, H.goldD) +
          B(10, 12, 44, 40, 1, H.gold) +
          B(14, 16, 36, 32, 0.6, "#bfe0e6") +
          P("M14 40Q26 28 38 38T50 34V48H14Z", C.grass) +
          O(42, 23, 4, C.sun),
      ),
    },
  ],
  [
    /^旁边放着$/,
    {
      none: NONE,
      stool: one(
        stool +
          P("M-4-24H4L3-16H-3Z", H.teal) +
          S("M-2-24L-5-33M1-24V-35M3-24L7-32", K.woodL, 1.8) +
          O(-5, -34, 1.8, H.red) +
          O(1, -36, 1.8, H.gold) +
          O(7, -33, 1.8, H.blue),
        1.5,
      ),
      pail: THINGS.tin,
      stack: sky(
        () =>
          G(
            B(6, 20, 28, 36, 1, CREAM) +
              B(9, 23, 22, 30, 0.6, "#cfe6ea") +
              P("M9 42Q20 34 31 42V53H9Z", C.grass),
            "rotate(-6 20 56)",
          ) +
          G(
            B(26, 27, 30, 30, 1, CREAM) +
              B(29, 30, 24, 24, 0.6, "#f6dcc0") +
              O(41, 40, 5, H.red) +
              B(29, 47, 24, 7, 0, H.teal),
            "rotate(7 40 57)",
          ),
      ),
    },
    /^easel$/,
  ],
  [/^镜筒的样子$/, table(["wood", "brass", "paint"], (k) => sky(() => scopes(k), 70))],
  [/^架在哪$/, table(["legs", "pillar", "keg"], (k) => sky(() => holds[k]))],
  [/^旁边放着$/, pickOf(["none", "step", "map"]), /^spyglass$/],
  /* 滑梯、沙子 */
  [/^滑道$/, table(["smooth", "wave"], (k) => sky(() => chute(k)))],
  [/^台子上头$/, table(["none", "gable", "flag", "bunting"], (k) => sky(() => hut_(k)))],
  [/^围成什么样$/, table(["square", "hex", "round"], (k) => grass(() => sands(k)))],
  [/^里头放着$/, toysOf],
  [
    /^角上$/,
    {
      none: grass(() => sands("square")),
      seat: grass(() => sands("square") + P("M8 8H30L8 30ZM56 56H34L56 34Z", K.wood)),
    },
  ],
  [/^堆成什么样$/, table(["fort", "spire", "steps"], (k) => sky(() => forts[k]))],
  [/^塔顶$/, table(["teeth", "cone", "mix"], (k) => sky(() => tops(k)))],
  [/^装点着$/, shellsOf],
  [
    /^旁边落着$/,
    { none: NONE, pail: one(pail(P("M-8-13Q0-21 8-13Z", "#efd5a2"), true), 1.9), spade: THINGS.spade },
  ],
  /* 狗屋、水泵 */
  [/^屋顶$/, table(["boards", "shake", "straw", "round"], (k) => sky(() => under_(roofs[k]))), /^doghouse$/],
  [/^墙$/, { level: sky(() => planks(false)), upright: sky(() => planks(true)) }, /^doghouse$/],
  [/^门上$/, { bone: bone_(at(bone, 32, 32, 2.5)), none: sky(() => whole(c.kennel())) }, /^doghouse$/],
  [/^门口放着$/, pickOf(["bowl", "ball", "mat", "none"]), /^doghouse$/],
  [
    /^底座$/,
    table(["slab", "crate", "ring"], (k) =>
      sky(() => pumped(feet_[k], k === "slab" ? 44 : k === "crate" ? 34 : 40)),
    ),
  ],
  [/^顶上$/, table(["dome", "spike", "open"], (k) => sky(() => knobs_(k))), /^hand-pump$/],
  [
    /^水接在$/,
    {
      pail: one(pail(wet), 1.9),
      tin: THINGS.tin,
      trough: sky(
        () =>
          P("M4 32H60L54 58H10Z", K.stone) +
          P("M34 32H60L54 58H34Z", K.stoneD, 0.4) +
          O(32, 32, 28, K.stoneL, 6) +
          O(32, 33, 23, K.water, 4) +
          S("M32 0V32", K.waterL, 5),
      ),
      none: grass(() => O(32, 46, 20, K.water, 8) + O(32, 45, 12, K.waterL, 4) + S("M32 0V45", K.waterL, 5)),
    },
  ],
  /* 旋转木马、吊椅 */
  [
    /^坐的是$/,
    {
      ...table(["pony", "swan", "cup"], (k) => sky(() => rides[k])),
      mix: sky(() => zoom(rides.pony, 0.62, 2, 60) + zoom(rides.swan, 0.62, 66, 60)),
    },
  ],
  [/^顶篷$/, table(["cone", "bell", "flat"], (k) => sky(() => tops_[k], 70))],
  [/^椅子$/, table(["egg", "hoop", "sling"], (k) => sky(() => chairs_[k], 70))],
  [/^挂在$/, table(["arc", "tripod", "bough"], (k) => sky(() => hangers[k]))],
  [/^缀着$/, pickOf(["none", "tassel", "vine"])],
  /* 海边的 */
  [
    /^架子$/,
    {
      tent: sky(
        () => S("M6 60L18 6M20 60L8 6M46 60L58 6M58 60L46 6", K.woodD, 4) + stick(4, 13, 62, 13, 4.4),
      ),
      gate: sky(() => stake(10, 8, 60, 6) + stake(54, 8, 60, 6) + stick(2, 15, 62, 15, 5)),
    },
    /^fish-rack$/,
  ],
  [/^晾着$/, table(["fish", "mix", "weed"], (k) => sky(() => racked(k)))],
  [/^旁边$/, { none: NONE, basket: one(basket(fishes), 1.8), gull: THINGS.gull }, /^fish-rack$/],
  [/^怎么晾着$/, table(["line", "fan", "oars"], (k) => sky(() => nets[k]))],
  [/^旁边放着$/, { none: NONE, coil: THINGS.coil, pail: THINGS.fish, ring: THINGS.ring }, /^net-rack$/],
  [/^上头$/, table(["umbrella", "canopy", "none"], (k) => sky(() => shades[k]))],
  [/^旁边挂着$/, pickOf(["ring", "towel", "flag", "none"])],
  /* 温床、堆肥箱 */
  [/^箱子$/, table(["wood", "brick"], (k) => sky(() => boxes_(k)))],
  [/^玻璃盖$/, table(["shut", "half", "open"], (k) => soil(() => lids[k]))],
  [/^育的苗$/, seedlings],
  [/^旁边放着$/, pickOf(["none", "can", "pots"]), /^cold-frame$/],
  [/^什么箱子$/, table(["slats", "logs", "wire"], (k) => sky(() => heaps[k]))],
  [/^插着$/, { none: NONE, fork: THINGS.fork, spade: one(shovel, 1.8, 50) }],
  [/^旁边$/, pickOf(["none", "pumpkin", "basket"]), /^compost-bin$/],
  /* 天幕、木平台 */
  [/^怎么搭$/, table(["wing", "square", "lean"], (k) => sky(() => awnings[k]))],
  [/^底下摆着$/, { ...table(["stools", "mat", "crates"], (k) => sky(() => unders[k])), none: NONE }],
  [/^挂着$/, pickOf(["lamp", "flags", "none"])],
  [/^形状$/, table(["square", "round", "two"], (k) => grass(() => decks[k])), /^wood-deck$/],
  [/^栏杆$/, table(["none", "rope", "wood"], (k) => sky(() => fences_[k])), /^wood-deck$/],
  [/^上头摆着$/, { ...table(["table", "pots", "lounge"], (k) => sky(() => sets[k])), none: NONE }],
  /* 烧烤架、陶窑 */
  [/^什么炉子$/, table(["kettle", "trough", "stone"], (k) => sky(() => grills[k]))],
  [/^烤着$/, table(["skewer", "fish", "corn", "mix", "none"], (k) => paper(() => foods[k]))],
  [
    /^盖子$/,
    {
      off: sky(() => whole(c.barbecue({ r: 19, h: 28 }))),
      open: sky(
        () =>
          O(32, 16, 18, H.redD, 14) +
          O(32, 16, 14, "#5a4e50", 10.5) +
          whole(c.barbecue({ r: 19, h: 26, lit: 0 })),
      ),
    },
    /^grill$/,
  ],
  [
    /^旁边$/,
    {
      none: NONE,
      table: sky(
        () =>
          B(6, 28, 52, 6, 1.6, K.woodL) +
          S("M14 34V60M50 34V60", K.woodD, 4.4) +
          P("M20 28V16Q20 13 22 12V6H26V12Q28 13 28 16V28Z", H.red) +
          P("M36 28V16Q36 13 38 12V6H42V12Q44 13 44 16V28Z", H.gold),
      ),
      wood: THINGS.wood,
    },
    /^grill$/,
  ],
  [/^什么窑$/, table(["dome", "bottle", "long"], (k) => sky(() => kilns[k]))],
  [
    /^外面$/,
    {
      brick: sky(() => boxes_("brick")),
      mud: sky(
        () =>
          B(2, 8, 60, 54, 3, "#e6cba4") +
          p.brick(10, 16, 18, 10) +
          p.brick(29, 16, 16, 10) +
          p.brick(34, 42, 18, 10) +
          O(20, 42, 9, "#f2dfc2", 5),
      ),
    },
  ],
  [/^旁边码着$/, { wood: THINGS.wood, keg: THINGS.keg, none: NONE }],
];
export const campPicks: Pick[] = picks.map(([name, arts, only]) => [name, arts, only ?? MINE]);
