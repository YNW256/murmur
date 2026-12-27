import { dice, ink, lump, place, smooth, type Dice, type V3 } from "../../engine/kit/clay";
import type { Lot } from "../../engine/things/lot";
import type { Detail, Knob, Laid, Piece, Put, Values } from "../../engine/things/types";
import { num, str, type Asset } from "../../engine/things/types";
import { ROCK } from "../stones/rock";
import { kerbStrip, KERBS } from "./brim";
import { brinks } from "./brink";
import { cellAt, measure, trimTo } from "./cells";
import { courtOf, edging, FILL, floor, plates, roomFor, spread, type Bar } from "./court";
import { strayFeet, strays } from "../../engine/things/fray";
import { brickShape, slab } from "./slab";
import { LAPS, LOW, YEARS } from "./sunk";
import { scatterSprouts, verge, type Spot } from "./sprout";
import { bed, deck, fits, heading, luckOf, overlap, Shelf, track, type Box } from "../../engine/things/track";
import { carpet, tread } from "./tread";

const WHOLE = 6,
  CHIPPED = 3,
  HALF = 4,
  BRICKS = WHOLE + CHIPPED + HALF,
  /** 人字砖和路差四十五度 */ SKEW = -Math.PI / 4;
/** 自己这一条的零件从这个编号起：砖、石条、边上漫了土的砖都排在前头 */
const FIRST = BRICKS + KERBS + LAPS;
/** 几块砖里有一块边上漫着土：靠边的多，中间的少。漫了土的和第 0 到 2 号砖是同一块，换个号就行 */
const lapped = (piece: number, luck: number, years: number) =>
  piece < LAPS && luck < 0.36 * years ? BRICKS + KERBS + piece : piece;
type P = [x: number, z: number];
/** 砖做成这么大（半长、半宽），摆的时候按实际大小缩 */
const MADE: [number, number] = [0.085, 0.04];

const inksOf = (v: Values) =>
  `${num(v, "thick")}|${["brick", "light", "shade", "edge"].map((k) => str(v, k)).join()}`;
/** 一块砖：和地差不多平。i 决定是整的、缺角的还是半截的；cut 是照着边切过的轮廓。画法和石板一样，见 slab.ts */
const brick = (v: Values, i: number, detail: Detail, cut?: P[], lap = false) => {
  const l = lump(),
    r = dice(i * 89 + 31),
    broken = i >= WHOLE + CHIPPED,
    [a, b] = [MADE[0] * (broken ? 0.5 : 1), MADE[1]],
    o = brickShape(a, b, r, i >= WHOLE);
  slab(l.solid, {
    outline: cut ?? o,
    up: num(v, "thick") * r.of(0.85, 1.1),
    ink: { base: str(v, "brick"), light: str(v, "light"), shade: str(v, "shade"), edge: str(v, "edge") },
    own: 1,
    /* 砖小，沿口也窄，只在一两个角、一两条边上 */ rim: 0.6,
    few: true,
    bald: i % 5 === 1,
    seed: i + 3,
    detail,
    /* 顺着一条长边，一头深一头浅 */
    lap: lap
      ? { n: [0, i % 2 ? 1 : -1], at: MADE[1], deep: 0.007 + 0.002 * i, skew: i === 1 ? 0.1 : -0.12 }
      : undefined,
    lit: r.of(-0.9, 1),
    warm: r.of(-0.5, 0.5),
  });
  return l;
};

/** 几种砖：旧红砖、青砖、黄砂砖、深红砖。各是砖面、晒褪色的面、侧面、磨白的棱 */
const FIRED: [string, string, string, string][] = [
  ["#c4866b", "#dba585", "#9c6552", "#f0d3bd"],
  ["#c4866b", "#dba585", "#9c6552", "#f0d3bd"],
  ["#a5a5a0", "#c4c3b9", "#87878a", "#dfded4"],
  ["#cfa57c", "#e2c39c", "#a17d62", "#f2e2c8"],
  ["#b8705c", "#cf9078", "#8d574b", "#ecc6b4"],
];
/** 砖路：旧砖横竖错开铺着，也有斜着咬成人字的、一排横一排竖的，有的翘起来，有的缺个角，丢了砖的地方长草。画成一圈就铺成一块小平台 */
export const bricks: Asset = {
  id: "brick-path",
  name: "砖路",
  group: "path",
  place: "line",
  span: 0.34,
  fills: 0.3,
  knobs: [
    {
      t: "sel",
      key: "way",
      name: "怎么铺",
      at: "weave",
      options: [
        ["weave", "横竖错开"],
        ["bone", "人字"],
        ["rows", "一横一竖"],
        ["across", "横着错缝"],
        ["along", "顺着错缝"],
      ],
      roam: ["weave", "bone", "bone", "rows", "across", "along"],
    },
    {
      t: "sel",
      key: "brim",
      name: "两边",
      at: "none",
      options: [
        ["none", "散开"],
        ["brick", "砖压边"],
        ["stone", "石条压边"],
      ],
      roam: ["none", "none", "brick", "stone"],
    },
    {
      t: "num",
      key: "size",
      name: "砖多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.1,
      u: "倍",
      d: 2,
      roam: [0.95, 1.5],
    },
    {
      t: "num",
      key: "gap",
      name: "缝多宽",
      min: 0.002,
      max: 0.04,
      step: 0.001,
      at: 0.014,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.01, 0.02],
    },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.007,
      max: 0.05,
      step: 0.002,
      at: 0.013,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "loose",
      name: "松动",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [0.1, 0.8],
    },
    {
      t: "num",
      key: "chipped",
      name: "缺角的",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.22,
      d: 2,
      roam: [0.05, 0.45],
    },
    {
      t: "num",
      key: "lost",
      name: "丢了几块",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0.05,
      d: 2,
      roam: [0.02, 0.1],
    },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1.5,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.4, 1.3],
    },
    {
      t: "num",
      key: "grass",
      name: "缝里冒草",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.65,
      d: 2,
      roam: [0.4, 0.95],
    },
    FILL,
    {
      lot: true,
      t: "sel",
      key: "field",
      name: "铺满时的砖纹",
      at: "bone",
      options: [
        ["bone", "人字"],
        ["mat", "席纹"],
        ["bond", "错缝"],
      ],
      roam: ["bone", "mat", "bond"],
    },
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边多宽",
      min: 0,
      max: 0.3,
      step: 0.01,
      at: 0.15,
      u: "厘米",
      k: 100,
      d: 0,
    },
    {
      lot: true,
      t: "sel",
      key: "middle",
      name: "正中的花样",
      at: "sun",
      options: [
        ["sun", "一轮圆花"],
        ["none", "不要"],
      ],
    },
    ...(
      [
        ["brick", "砖"],
        ["light", "晒褪色的面"],
        ["shade", "砖的侧面"],
        ["edge", "磨白的地方"],
      ] as const
    ).map(([key, name], i): Knob => ({
      t: "col",
      key,
      name,
      at: FIRED[0][i],
      roam: FIRED.map((c) => c[i]),
      tie: "brick",
    })),
  ],
  staging: { as: ["path"], mood: ["village", "garden", "town", "festival"], wide: 0.4 },
  sown: verge,
  pieces: (v) => [
    ...Array.from({ length: WHOLE + CHIPPED + HALF }, (_, i) => ({
      key: `brick|${i}|${inksOf(v)}`,
      flat: true,
      make: (detail: Detail) => brick(v, i, detail),
    })),
    ...Array.from({ length: KERBS }, (_, i) => kerbStrip(i, ROCK)),
    ...Array.from({ length: LAPS }, (_, i) => ({
      key: `brick-lap|${i}|${inksOf(v)}`,
      flat: true,
      make: (detail: Detail) => brick(v, i, detail, undefined, true),
    })),
  ],
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("brick-path", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const way = str(v, "way"),
      gap = num(v, "gap"),
      loose = num(v, "loose"),
      hue = num(v, "hue"),
      years = num(v, "years"),
      aged = redOf(v),
      scale = num(v, "size"),
      round = way === "along" ? 1.1 : 0.9,
      drawn = track(site, { round: site.r * round, least: site.r * 1.2 }),
      puts: Put[] = [],
      shelf = new Shelf<Box>(0.4 * scale),
      holes: [number, number, number][] = [];
    /* 砖的半长、半宽连着缝，正好把路宽分成整数份 */
    let L = MADE[0] * scale + gap / 2,
      W = MADE[1] * scale + gap / 2;
    const brim = str(v, "brim"),
      /* 压边占掉两边各一条，里面的砖按剩下的宽来分 */
      hem = brim === "none" || site.r < 0.16 ? 0 : brim === "stone" ? 0.1 : W * 2,
      R = site.r - hem;
    if (way === "weave" || way === "rows") {
      const n = Math.max(1, Math.round(R / L));
      L = R / n;
      W = L / 2;
    } else if (way === "across") {
      const n = Math.max(1, Math.round(R / L));
      L = R / n;
      W = L * 0.48;
    } else if (way === "along") {
      const n = Math.max(1, Math.round(R / W));
      W = R / n;
      L = W * 2.08;
    } else W = L / 2;
    /* 从起笔的地方一排一排往前铺，凑成整排就停：排距是定死的，路变长只是多铺一排 */
    const pitch = way === "across" ? 2 * W : way === "weave" ? 2 * L : way === "rows" ? 2 * L + 2 * W : L,
      rows = Math.max(1, Math.round(drawn.length / pitch)),
      t = { ...drawn, length: rows * pitch },
      drop = (box: Box, piece: number, tip: number, up: number, r: Dice) => {
        const old = 1 - 0.5 * r() ** 2,
          warm = (r() - 0.5) * hue,
          /* 十来块里有一块是发青灰的老砖 */
          grey = r() < 0.12 * Math.min(1, hue * 2) ? 0.7 * aged : 0;
        puts.push({
          piece: piece,
          m: place(
            [box.x, up, box.z],
            box.yaw + (r() < 0.5 && !(piece >= WHOLE + CHIPPED && piece < BRICKS) ? Math.PI : 0),
            [
              box.a / (MADE[0] * (!(piece >= WHOLE + CHIPPED && piece < BRICKS) ? 1 : 0.5)),
              1,
              box.b / MADE[1],
            ],
            r.of(-tip, tip),
            r.of(-tip, tip) * 0.6,
          ),
          lie: true,
          tint: [
            (1 + warm * 0.08 - grey * 0.16) * (0.96 + old * 0.05),
            (1 + warm * (0.07 + 0.13 * aged) + grey * 0.06) * (0.96 + old * 0.05),
            (1 + warm * (0.04 + 0.22 * aged) + grey * 0.22) * (0.96 + old * 0.05),
          ],
        });
      },
      /** 一块砖：路上走了 s、往旁边偏 q；turned 是顺着路放。r 是它自己的随机数 */
      lay = (
        s: number,
        q: number,
        turned: boolean,
        r: Dice,
        long = L,
        /** 斜着放：和路差多少弧度 */ skew = 0,
        /** 压边的：不管底下有没有砖，高出一点点 */ over = 0,
      ) => {
        const p = t.at(s, q),
          e = 0.03,
          p0 = t.at(s - e, q),
          p1 = t.at(s + e, q),
          /* 弯道里侧挤、外侧松：砖跟着窄一点、宽一点，实在太挤就不放 */
          fit = Math.min(1.16, ((p1.x - p0.x) * p.dx + (p1.z - p0.z) * p.dz) / (2 * e));
        if (fit < 0.5) return;
        const along = (turned ? long : W) * (skew ? Math.min(1, fit) : fit) - gap / 2,
          cross = (turned ? W : long) - gap / 2,
          yaw = heading(p.dx, p.dz) + skew + (turned ? 0 : Math.PI / 2) + (r() - 0.5) * 0.09 * loose,
          nudge = gap * 0.35 * loose,
          box: Box = {
            x: p.x + r.of(-nudge, nudge),
            z: p.z + r.of(-nudge, nudge),
            yaw,
            a: turned ? along : cross,
            b: turned ? cross : along,
          },
          luck = r(),
          kind = r(),
          lifted = r() < 0.1 * loose,
          any = Math.floor(r() * 97);
        if (box.a < 0.012 || box.b < 0.012 || !fits(world, box.x, box.z, Math.max(box.a, box.b) * 0.8))
          return;
        if (
          !over &&
          shelf.near(box.x, box.z).some((b) => overlap(b, box) > (skew ? 0.017 : Math.max(gap, 0.008) * 1.1))
        )
          return;
        shelf.add(box);
        if (luck < num(v, "lost") * (over ? 0.4 : 1)) {
          holes.push([box.x, box.z, box.b]);
          return;
        }
        const short = long < L * 0.8,
          piece = short
            ? WHOLE + CHIPPED + (any % HALF)
            : kind < num(v, "chipped")
              ? WHOLE + (any % CHIPPED)
              : any % WHOLE;
        /* 边上漫了土的，靠边的多 */
        const muddy = r() / (Math.abs(q) > site.r * 0.6 ? 1.4 : 0.6);
        /* 年头久了：靠边的多半沉下去，半埋进草里；中间偶尔沉一块、翘起一角 */
        const outer = Math.abs(q) > site.r * 0.7,
          fate = r(),
          down = fate < years * (outer ? 0.6 : 0.17),
          up = !down && fate > 1 - years * 0.13;
        const tip = over ? 0.008 * loose : down || up ? 0.045 : lifted ? 0.03 : 0.008 * loose + 0.008 * years,
          rise = over ? 0 : down ? -r.of(0.004, 0.0085) : up ? 0.004 : r.of(-0.003, 0.002) * loose;
        drop(
          box,
          over ? piece : lapped(piece, muddy, years),
          tip,
          over + Math.max(rise, LOW - num(v, "thick") + tip * box.a),
          r,
        );
      },
      luck = (i: number, j: number, k = 0) => luckOf(site.seed + 53, i, j, k);
    if (way === "bone") {
      /* 人字：四格一轮回地咬着，整片斜过来四十五度 */
      const u = 2 * W,
        q0 = R - (hem ? L * 0.5 : L * 0.36),
        k = Math.SQRT1_2,
        most = t.length + L,
        /* 按走到路上哪里排好再铺：后画的不会插到前面去，把铺好的挤掉 */
        list: [s: number, q: number, flat: boolean, r: Dice][] = [];
      for (let i = -Math.ceil(R / u) - 2; i <= Math.ceil((most * k) / u) + Math.ceil(R / u) + 2; i++)
        for (let j = -i - Math.ceil((q0 / k + u) / u) - 1; j <= -i + Math.ceil((q0 / k + u) / u) + 1; j++) {
          const cell = (((i - j) % 4) + 4) % 4;
          if (cell !== 0 && cell !== 3) continue;
          const flat = cell === 0,
            a = (i + (flat ? 1 : 0.5)) * u,
            b = (j + (flat ? 0.5 : 1)) * u,
            s = (a - b) * k,
            q = (a + b) * k;
          if (Math.abs(q) > q0 || s < L * 0.4 || s > t.length - L * 0.2) continue;
          /* 走向在路上往右偏还是往左偏，看 at 的 q 朝哪边 */
          list.push([s, q, flat, luck(i, j)]);
        }
      for (const [s, q, flat, r] of list.sort((a, b) => a[0] - b[0])) lay(s, q, flat, r, L, SKEW);
    } else if (way === "rows") {
      const across = Math.round(R / L);
      for (let i = 0; i < rows; i++) {
        const s = i * pitch;
        for (let j = 0; j < across * 2; j++) lay(s + L, (j + 0.5) * 2 * W - R, true, luck(i, j));
        for (let j = 0; j < across; j++) lay(s + 2 * L + W, (j + 0.5) * 2 * L - R, false, luck(i, j, 5));
      }
    } else if (way === "weave") {
      const across = Math.round(R / L);
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < across; j++) {
          const s = (i + 0.5) * 2 * L,
            q = (j + 0.5) * 2 * L - R,
            turned = (i + j) % 2 === 0;
          for (const k of [-1, 1])
            lay(s + (turned ? 0 : k * W), q + (turned ? k * W : 0), turned, luck(i, j, k));
        }
    } else if (way === "across") {
      for (let i = 0; i < rows; i++) {
        /* 单数排错开半块，两头各补半块 */
        const s = (i + 0.5) * 2 * W,
          half = Math.round(R / L) / 2,
          from = i % 2 ? -half : -half + 0.5;
        for (let q = from; q <= half + 0.01; q++) {
          const lo = Math.max(-half, q - 0.5),
            hi = Math.min(half, q + 0.5);
          if (hi - lo > 0.3) lay(s, (lo + hi) * L, false, luck(i, Math.round(q * 2)), (hi - lo) * L);
        }
      }
    } else {
      /* 一列一列错开半块。单数列从头开始，双数列让出半块 */
      const across = Math.round(R / W);
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j < across; j++) if ((i + j) % 2) lay(i * L, (j + 0.5) * 2 * W - R, true, luck(i, j));
    }
    /* 压边：顺着路一块接一块，比里面高出一点点，盖住里面参差的砖头 */
    if (hem && brim === "brick") {
      const w = hem / 2,
        l = w * 2.05;
      [L, W] = [l, w];
      for (let i = 0; (i + 0.6) * 2 * l < t.length; i++)
        for (const k of [-1, 1]) lay((i + 0.5) * 2 * l, k * (site.r - w), true, luck(i, k, 88), l, 0, 0.003);
    } else if (hem) {
      const pace = 0.19;
      for (let i = 0; (i + 0.6) * pace < t.length; i++)
        for (const k of [-1, 1]) {
          const r = luck(i, k, 89),
            q = k * (site.r - 0.048),
            p = t.at((i + 0.5) * pace, q),
            [a, b] = [t.at((i + 0.5) * pace - 0.04, q), t.at((i + 0.5) * pace + 0.04, q)],
            fit = Math.min(1.2, Math.max(0.6, Math.hypot(b.x - a.x, b.z - a.z) / 0.08)),
            box: Box = { x: p.x, z: p.z, yaw: heading(p.dx, p.dz), a: 0.09 * fit, b: 0.045 };
          if (!fits(world, p.x, p.z, 0.08)) continue;
          if (shelf.near(p.x, p.z).some((o) => o.b === 0.045 && overlap(o, box) > 0.02)) continue;
          shelf.add(box);
          puts.push({
            piece: BRICKS + Math.floor(r() * KERBS),
            m: place([p.x, 0, p.z], box.yaw + r.of(-0.05, 0.05) * loose, [
              fit * r.of(0.85, 1.02),
              1,
              r.of(0.85, 1),
            ]),
            lie: true,
            tint: r.of(0.95, 1.07),
          });
        }
    }
    /* 弯道外侧、交叉口会空出一块块：塞断砖。一段一段地找，每段只看自己附近 */
    const bit = MADE[1] * scale,
      stretch = 0.2;
    for (let j = 0; j * stretch < t.length; j++) {
      const r = luck(j, -9);
      for (let i = 0; i < 24; i++) {
        const s = (j + r()) * stretch,
          p = t.at(s, r.of(-0.94, 0.94) * site.r),
          box: Box = {
            x: p.x,
            z: p.z,
            yaw: heading(p.dx, p.dz) + (r() < 0.5 ? 0 : Math.PI / 2) + r.of(-0.12, 0.12),
            a: bit * r.of(0.55, 1),
            b: bit * r.of(0.5, 0.85),
          };
        if (s > t.length || !fits(world, box.x, box.z, box.a)) continue;
        if (shelf.near(box.x, box.z).some((b) => overlap(b, box) > -gap * 0.3)) continue;
        shelf.add(box);
        const own = luck(j, i, 77);
        drop(box, WHOLE + CHIPPED + Math.floor(own() * HALF), 0.006, -0.001, own);
      }
    }
    const green: Spot[] = [];
    const grass = {
      many: num(v, "grass"),
      size: 0.42 * Math.min(1.3, scale),
      seed: site.seed,
    };
    /* 缺了砖的地方：剩几块碎砖渣，草从土里冒出来 */
    for (const [x, z, w] of holes) {
      const r = luckOf(site.seed + 57, Math.round(x * 40), Math.round(z * 40));
      for (let k = 0; k < 4; k++)
        puts.push({
          piece: WHOLE + CHIPPED + Math.floor(r() * HALF),
          m: place([x + r.of(-0.6, 0.6) * w, -0.002, z + r.of(-0.6, 0.6) * w], r() * 6.28, [
            r.of(0.16, 0.42),
            0.8,
            r.of(0.3, 0.62),
          ]),
          lie: true,
          tint: r.of(0.9, 1.05),
        });
    }
    for (const [x, z, w] of holes) {
      const r = luckOf(site.seed, Math.round(x * 40), Math.round(z * 40), 5);
      green.push(
        ...scatterSprouts(
          Array.from({ length: 3 }, (): [number, number] => [x + r.of(-w, w), z + r.of(-w, w)]),
          { ...grass, many: grass.many * 2 },
        ),
      );
    }
    /* 砖角上才冒得出草 */
    green.push(
      ...scatterSprouts(
        shelf.all.flatMap((b): [number, number][] => {
          const r = luckOf(site.seed, Math.round(b.x * 40), Math.round(b.z * 40), 6);
          if (r() > 0.42) return [];
          const c = Math.cos(b.yaw),
            s = Math.sin(b.yaw),
            [x, z] = [b.a * (r() < 0.5 ? 1 : -1), b.b * (r() < 0.5 ? 1 : -1)];
          return [[b.x + x * c + z * s, b.z - x * s + z * c]];
        }),
        { ...grass, size: grass.size * 0.8 },
      ),
    );
    const lone = strays(t, site.r, site.seed, world, { many: 7, size: 0.075, square: true });
    for (const p of lone) {
      /* 外头的多半是断的 */
      const piece =
        p.far < 0.45 ? Math.floor(p.luck() * WHOLE) : WHOLE + CHIPPED + Math.floor(p.luck() * HALF);
      puts.push({
        piece: piece,
        m: place([p.x, 0, p.z], p.yaw, 0.95),
        lie: true,
        tint: p.luck.of(0.93, 1.05),
      });
    }
    /* 缝里是深一档的潮土，长着苔 */
    const cut = brinks(t, site.r, site.seed, world),
      dirt = tread(t, site, world, FIRST + cut.length, {
        square: true,
        half: site.r,
        soil: 1,
        earth: "loam",
        worn: 0.6,
        moss: Math.min(1, 0.4 + num(v, "grass")),
      });
    cut.forEach((b, i) => puts.push({ piece: FIRST + i, m: b.m }));
    puts.push(...dirt.puts);
    return {
      puts,
      own: [...cut.map((b) => b.piece), ...dirt.own],
      skirt: { spots: green },
      feet: [...bed(t, site.r, site.seed, { square: true, ragged: 0.1 }), ...strayFeet(lone)],
      blocks: deck(t, site.r, num(v, "thick")),
    };
  },
};

/** 砖有多红，0 到 1。青砖里再掺发青的，就成了蓝的，所以青砖不掺 */
const redOf = (v: Values) => {
  const c = ink(str(v, "brick"));
  return smooth(0.02, 0.2, c.r - c.b);
};
/** 一块砖的深浅冷暖：十来块里有一块是发青灰的老砖 */
const toneOf = (aged: number, hue: number, r: Dice, more = 0, light = 1): [number, number, number] => {
  const old = (0.96 + (1 - 0.5 * r() ** 2) * 0.05) * light,
    warm = (r() - 0.5) * hue + more,
    grey = r() < 0.12 * Math.min(1, hue * 2) ? 0.7 * aged : 0;
  return [
    (1 + warm * 0.08 - grey * 0.16) * old,
    (1 + warm * (0.07 + 0.13 * aged) + grey * 0.06) * old,
    (1 + warm * (0.04 + 0.22 * aged) + grey * 0.22) * old,
  ];
};
/** 一块小平台：外圈一溜立砖，里面人字、席纹或者错缝，正中一轮圆花。碰到边的砖照着边切齐 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const gap = num(v, "gap"),
    scale = num(v, "size"),
    loose = num(v, "loose"),
    hue = num(v, "hue"),
    aged = redOf(v),
    rim = Math.min(num(v, "rim"), lot.most * 0.4),
    /* 半长、半宽，都连着半条缝。长正好是宽的两倍，人字纹才咬得上 */
    L = MADE[0] * scale + gap / 2,
    W = L / 2,
    inks = inksOf(v),
    own: Piece[] = [],
    puts: Put[] = [],
    holes: [x: number, z: number, w: number][] = [],
    corners: P[] = [],
    kinds = new Map<string, number>(),
    /** 切出来的砖。形状差不多的共用一块 */
    cutPiece = (o: P[], i: number) => {
      const mm = o.map((p): P => [Math.round(p[0] * 400) / 400, Math.round(p[1] * 400) / 400]),
        key = `brick-cut|${i}|${inks}|${mm.join(" ")}`,
        old = kinds.get(key);
      if (old !== undefined) return old;
      own.push({ key, flat: true, make: (detail) => brick(v, i, detail, mm) });
      kinds.set(key, FIRST + own.length - 1);
      return FIRST + own.length - 1;
    },
    tilt = (r: Dice, tip: number): [number, number] => [r.of(-tip, tip), r.of(-tip, tip) * 0.6];
  /* 压边：立着的砖，一块挨一块，比里面高出一点点 */
  if (rim > 0.05)
    for (const e of edging(lot, rim, 0, () => 0.058 * scale + gap, { out: 0.004 })) {
      const r = luckOf(seed + 61, e.no);
      if (bar && bar(e.x, e.z) < rim * 0.5) continue;
      const kind =
        r() < num(v, "chipped") * 0.6 ? WHOLE + Math.floor(r() * CHIPPED) : Math.floor(r() * WHOLE);
      puts.push({
        piece: kind,
        m: place(
          [e.x, 0.003 + r.of(-0.002, 0.002), e.z],
          heading(e.nx, e.nz) + (r() - 0.5) * 0.07 * loose + (r() < 0.5 ? Math.PI : 0),
          [(rim / 2 - 0.002) / MADE[0], 1, (e.long - gap) / 2 / MADE[1]],
          ...tilt(r, 0.008 * loose),
        ),
        lie: true,
        tint: toneOf(aged, hue, r, -0.12),
      });
    }
  /* 正中的圆花：一块圆心，往外一圈圈扇形的砖，深浅隔一块换一次，最外面横着箍一道 */
  const inner = rim > 0.05 ? rim + gap : 0,
    { mid } = lot,
    core = 0.075 * scale,
    long = 0.15 * scale,
    band = 0.062 * scale,
    sizes = [2, 1].map((n) => core + n * (long + gap) + band + gap),
    room = str(v, "middle") === "sun" ? roomFor(lot, sizes[0], inner, sizes[1], bar) : 0,
    rows = room >= sizes[0] - 1e-6 ? 2 : room ? 1 : 0,
    R = rows ? sizes[2 - rows] : 0;
  if (rows) {
    const wedge = (
        r0: number,
        r1: number,
        n: number,
        turn: number,
        tones: (i: number) => [warm: number, light: number],
        salt: number,
      ) => {
        const half = Math.PI / n,
          side = (k: number) => half - gap / 2 / k,
          c = (r0 + r1) / 2,
          wide = r1 * half > (r1 - r0) * 0.7,
          pt = (a: number, k: number): P => [Math.cos(a) * k - c, Math.sin(a) * k],
          o = [
            pt(-side(r0), r0),
            pt(-side(r1), r1),
            ...(wide ? [pt(-side(r1) * 0.4, r1), pt(side(r1) * 0.4, r1)] : []),
            pt(side(r1), r1),
            pt(side(r0), r0),
          ];
        for (let i = 0; i < n; i++) {
          const r = luckOf(seed + salt, i),
            a = turn + (i / n) * 6.2832;
          puts.push({
            piece: cutPiece(o, i % 3),
            m: place(
              [mid.x + Math.cos(a) * c, r.of(0, 0.003), mid.z + Math.sin(a) * c],
              -a,
              1,
              ...tilt(r, 0.006 * loose),
            ),
            lie: true,
            tint: toneOf(aged, hue * 0.3, r, ...tones(i)),
          });
        }
      },
      turn = lot.axis,
      disc = Array.from({ length: 10 }, (_, i): P => {
        const a = (i / 10) * 6.2832;
        return [Math.cos(a) * core, Math.sin(a) * core];
      });
    puts.push({
      piece: cutPiece(disc, 1),
      m: place([mid.x, 0.005, mid.z]),
      lie: true,
      tint: [1.09, 1.14, 1.16],
    });
    let at = core + gap;
    for (let k = 0; k < rows; k++) {
      /* 块数凑成双，深浅才隔得匀 */
      const n = 2 * Math.round((3.1416 * (at + long * 0.6)) / ((k ? 0.085 : 0.075) * scale) / 2 + 0.2);
      wedge(
        at,
        at + long,
        n,
        turn + (k * Math.PI) / n,
        (i) => ((i + k) % 2 ? [0.5, 1.09] : [-0.25, 0.9]),
        67 + k,
      );
      at += long + gap;
    }
    wedge(at, at + band, Math.round((6.2832 * at) / (0.15 * scale)), turn, () => [-0.3, 0.93], 71);
  }
  const deep = (x: number, z: number) => {
      let d = lot.deep(x, z) - inner;
      if (R) d = Math.min(d, Math.hypot(x - mid.x, z - mid.z) - R);
      return bar ? Math.min(d, bar(x, z)) : d;
    },
    field = str(v, "field"),
    face = lot.axis + (field === "bone" ? Math.PI / 4 : 0),
    c = Math.cos(face),
    s = Math.sin(face),
    /* 砖纹自己的横竖 → 这块地上 */
    spot = (a: number, b: number): P => [mid.x + a * c + b * s, mid.z - a * s + b * c],
    lay = (a: number, b: number, turned: boolean, r: Dice) => {
      const [x, z] = spot(a, b),
        yaw = face + (turned ? Math.PI / 2 : 0),
        d = deep(x, z);
      if (d < -L) return;
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw),
        [ha, hb] = [L - gap / 2, W - gap / 2],
        kind = r(),
        any = Math.floor(r() * 97),
        nudge = gap * 0.3 * loose,
        lifted = r() < 0.07 * loose;
      let piece = kind < num(v, "chipped") ? WHOLE + (any % CHIPPED) : any % WHOLE,
        at: P = [x, z],
        size: V3 = [ha / MADE[0], 1, hb / MADE[1]],
        whole = true;
      if (d < Math.hypot(ha, hb) + 0.01) {
        /* 靠边的：伸出去的那一头切掉 */
        const full = (
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ] as P[]
          ).map(([p, q]): P => [x + p * ha * cy + q * hb * sy, z - p * ha * sy + q * hb * cy]),
          left = trimTo(full, deep);
        if (left.length < 3) return;
        const m = measure(left);
        if (m.area < 4 * ha * hb * 0.16) return;
        if (m.area < 4 * ha * hb * 0.985) {
          whole = false;
          at = [m.x, m.z];
          size = [1, 1, 1];
          piece = cutPiece(
            cellAt(left, m, 0).o.map(([p, q]): P => [p * cy - q * sy, p * sy + q * cy]),
            any % WHOLE,
          );
        }
      }
      if (whole && r() < num(v, "lost")) {
        holes.push([x, z, hb]);
        return;
      }
      puts.push({
        piece: whole ? lapped(piece, r(), num(v, "years")) : piece,
        m: place(
          [
            at[0] + r.of(-nudge, nudge),
            lifted ? 0.003 : r.of(-0.002, 0.002) * loose,
            at[1] + r.of(-nudge, nudge),
          ],
          yaw + (r() - 0.5) * 0.05 * loose + (whole && r() < 0.5 ? Math.PI : 0),
          size,
          ...tilt(r, lifted ? 0.03 : 0.007 * loose),
        ),
        lie: true,
        tint: toneOf(aged, hue, r),
      });
      if (whole && r() < 0.3) {
        const [p, q] = [ha * (r() < 0.5 ? 1 : -1), hb * (r() < 0.5 ? 1 : -1)];
        corners.push([x + p * cy + q * sy, z - p * sy + q * cy]);
      }
    },
    reach =
      Math.hypot(lot.box[2] - lot.box[0], lot.box[3] - lot.box[1]) / 2 +
      Math.hypot(mid.x - (lot.box[0] + lot.box[2]) / 2, mid.z - (lot.box[1] + lot.box[3]) / 2),
    n = Math.ceil(reach / (2 * W)) + 2,
    u = 2 * W;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const r = luckOf(seed + 53, i, j);
      if (field === "bone") {
        /* 每一格属于一块横的或者一块竖的，四格一轮回 */
        const k = (((i - j) % 4) + 4) % 4;
        if (k === 0) lay((i + 1) * u, (j + 0.5) * u, false, r);
        else if (k === 3) lay((i + 0.5) * u, (j + 1) * u, true, r);
      } else if (field === "mat") {
        if (i % 2 || j % 2) continue;
        const turned = (i / 2 + j / 2) % 2 !== 0;
        for (const k of [-1, 1])
          lay(
            (i + 1) * u + (turned ? k * W : 0),
            (j + 1) * u + (turned ? 0 : k * W),
            turned,
            luckOf(seed + 53, i, j, k),
          );
      } else if (!(i % 2)) lay((i + (j & 1)) * u, j * u, false, r);
    }
  const grass = { many: num(v, "grass"), size: 0.4 * Math.min(1.3, scale), seed },
    green: Spot[] = [],
    up = num(v, "thick") * 0.6;
  for (const [x, z, w] of holes) {
    const r = luckOf(seed, Math.round(x * 40), Math.round(z * 40), 5);
    green.push(
      ...scatterSprouts(
        Array.from({ length: 3 }, (): P => [x + r.of(-w, w), z + r.of(-w, w)]),
        { ...grass, many: grass.many * 2 },
      ),
    );
  }
  green.push(...scatterSprouts(corners, { ...grass, size: grass.size * 0.8, up }));
  const dirt = carpet(
    lot,
    seed,
    FIRST + own.length,
    { earth: "loam", moss: Math.min(1, 0.4 + grass.many) },
    bar,
  );
  puts.push(...dirt.puts);
  own.push(...dirt.own);
  return {
    puts,
    own,
    skirt: { spots: green },
    feet: floor(lot, seed, { bare: 0.012, trim: 0.35, dark: 0.2, firm: true }, 0.004, bar),
    blocks: plates(lot, num(v, "thick"), 0.02),
  };
};

export default bricks;
