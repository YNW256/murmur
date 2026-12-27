import { dice, lump, place, type Dice } from "../../engine/kit/clay";
import type { Lot } from "../../engine/things/lot";
import type { StoneInk } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Laid,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { valueNoise } from "../../engine/random";
import { PEBBLE_TINTS, rockInkOf, rockInks } from "../stones/rock";
import { brimKnob, brimmed, curbStone } from "./brim";
import { brinks } from "./brink";
import { courtOf, edging, FILL, floor, roomFor, spread, type Bar } from "./court";
import { strayFeet, strays } from "../../engine/things/fray";
import { slab } from "./slab";
import { nugget, nuggetFoot } from "./sunk";
import { scatterSprouts, verge } from "./sprout";
import { bed, fits, luckOf, Shelf, track } from "../../engine/things/track";
import { carpet, egg, grits, sheet, tread } from "./tread";

const BIG = 8,
  /** 公用的零件一共几种：石子和石子脚边的暗 */ ALL = 16,
  /** 压边的矮石头有几种 */ KERBS = 8,
  /** 拼花的石子有几种 */ EGGS = 5;
/** 摆一颗大石子：石子，和它脚边的暗 */
const set = (puts: Put[], put: Put) => puts.push(put, { piece: put.piece + BIG, m: put.m, lie: true });
/** 一颗石子，半径做成一分米，摆的时候再缩：扁扁的，只露个顶 */
const pebble = (key: string, i: number, c: StoneInk, up: number, round = 0.12): Piece => ({
  key: `${key}|${i}|${Object.values(c).join()}|${up.toFixed(3)}`,
  flat: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 103 + 7);
    slab(l.solid, {
      outline: egg(
        detail === 2 ? 6 : round < 0.1 ? 10 : 8,
        0.1 * r.of(1, 1.25),
        0.09 * r.of(0.85, 1.02),
        r,
        round,
      ),
      up,
      ink: c,
      rim: 0.4,
      few: true,
      seed: i,
      detail,
      lit: r.of(-0.5, 0.9),
      warm: r.of(-0.8, 0.8),
    });
    return l;
  },
});

/** 碎石路：砂砾一窝一窝地画在土上，零零落落嵌着几颗大的，都和地差不多平。画成一圈就铺成一块碎石地 */
export const gravel: Asset = {
  id: "gravel",
  name: "碎石路",
  group: "path",
  place: "line",
  span: 0.34,
  fills: 0.3,
  knobs: [
    {
      t: "num",
      key: "size",
      name: "石子多大",
      min: 0.016,
      max: 0.08,
      step: 0.002,
      at: 0.032,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.024, 0.046],
    },
    {
      t: "num",
      key: "big",
      name: "大石子多不多",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.35, 0.7],
    },
    {
      t: "num",
      key: "dense",
      name: "小石子铺多密",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.85,
      d: 2,
      roam: [0.7, 1],
    },
    { t: "num", key: "sunk", name: "埋得多深", min: 0, max: 0.8, step: 0.05, at: 0.3, d: 2 },
    { t: "num", key: "edge", name: "路边稀一些", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "num", key: "hue", name: "颜色差多少", min: 0, max: 1.6, step: 0.05, at: 1, d: 2, roam: [0.4, 1.4] },
    {
      t: "num",
      key: "grass",
      gone: 1,
      name: "冒几丛草",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.05, 0.7],
    },
    FILL,
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边的石头多大",
      min: 0,
      max: 0.12,
      step: 0.005,
      at: 0.065,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      lot: true,
      t: "sel",
      key: "middle",
      name: "正中的花样",
      at: "petal",
      options: [
        ["petal", "圆石拼花"],
        ["none", "不要"],
      ],
      roam: ["petal", "petal", "none"],
    },
    brimKnob(
      ["none", "stone", "cobble", "log", "teeth"],
      ["none", "none", "none", "stone", "cobble", "teeth"],
    ),
    ...rockInks(),
  ],
  staging: { as: ["path"], mood: ["village", "garden", "farm", "valley", "east", "camp"], wide: 0.4 },
  sown: verge,
  pieces: (v) => {
    const rock = rockInkOf(v),
      up = 0.047 - 0.027 * num(v, "sunk");
    return [
      ...Array.from({ length: BIG }, (_, i) => nugget(i, rock, up, 0.7)),
      ...Array.from({ length: BIG }, (_, i) => nuggetFoot(i, up, 0.7)),
    ];
  },
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("gravel", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const t = track(site, { round: site.r * 0.4, least: 0 }),
      half = site.r * 0.97,
      size = num(v, "size"),
      puts: Put[] = [],
      hue = num(v, "hue"),
      rare = num(v, "edge"),
      /* 一截一截地撒，每截有自己的随机数，只躲开前面撒好的：路变长，前面的一颗都不动 */
      stretch = 0.25,
      patch = stretch * 2 * half,
      from = -Math.ceil(half / stretch),
      each = (many: number, kind: number, fn: (r: Dice, i: number, n: number, j: number) => void) => {
        for (let j = from; j * stretch < t.length + half; j++) {
          const r = luckOf(site.seed + kind * 101, j),
            /* 平均 many 颗，零头看运气 */
            n = Math.floor(many + r());
          for (let i = 0; i < n; i++) fn(r, i, n, j);
        }
      },
      /** 在第 j 截里随便挑一处；room 是离路边至少多远。on 是有没有落在路上 */
      anywhere = (r: Dice, j: number, room: number) => {
        const s = (j + r()) * stretch,
          q = r.of(-1, 1) * Math.max(0.01, half - room),
          over = s < 0 ? -s : Math.max(0, s - t.length);
        return { ...t.at(s, q), side: Math.abs(q) / half, on: !over || Math.hypot(over, q) < half - room };
      },
      crowd = (x: number, z: number) => valueNoise(x * 2.4 + 5, z * 2.4 + 1, site.seed + 43),
      large = new Shelf<{ x: number; z: number; r: number }>(size * 4);
    /* 一平方米几十颗，石子越大越少 */
    each(Math.min(120, num(v, "big") * 46 * (0.032 / size) ** 1.7) * patch, 0, (r, i, n, j) => {
      const q = size * (0.82 + 0.85 * (1 - (i + r()) / n) ** 2.2) * r.of(0.9, 1.1);
      for (let k = 0; k < 8; k++) {
        const { x, z, side, on } = anywhere(r, j, q * 0.6),
          luck = r();
        /* 一片密一片疏：这里挤着七八颗，那里空着一块 */
        if (crowd(x, z) < 0.42 && luck < 0.8) continue;
        /* 越靠路边越稀 */
        if (luck < rare * Math.max(0, side - 0.45) * 1.5) continue;
        if (large.near(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < (b.r + q) * 1.02)) continue;
        large.add({ x, z, r: q });
        if (!on || !fits(world, x, z, q)) break;
        const own = luckOf(site.seed + 7, j, i),
          c = own.pick(PEBBLE_TINTS);
        set(puts, {
          piece: Math.floor(own() * BIG),
          m: place([x, 0, z], own() * 6.28, [q * 10, 1, q * 10]),
          lie: true,
          tint: c.map((w) => (1 + (w - 1) * hue) * own.of(0.97, 1.03)) as [number, number, number],
        });
        break;
      }
    });
    const spots: [number, number][] = [];
    each(patch * 34, 2, (r, _i, _n, j) => {
      const s = (j + r()) * stretch,
        { x, z } = t.at(s, (r() < 0.5 ? 1 : -1) * half * Math.sqrt(r.of(0.2, 1)));
      if (s < 0 || s > t.length || !fits(world, x, z, 0.02)) return;
      if (!large.near(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < b.r)) spots.push([x, z]);
    });
    const green = scatterSprouts(spots, { many: num(v, "grass"), size: 0.42, seed: site.seed });
    const lone = strays(t, half, site.seed, world, { many: 9, size: num(v, "size") * 1.15 });
    for (const p of lone)
      set(puts, {
        piece: Math.floor(p.luck() * BIG),
        m: place([p.x, 0, p.z], p.yaw, [p.size * 10, 1, p.size * 10]),
        lie: true,
        tint: p.luck.of(0.92, 1.06),
      });
    const cut = brinks(t, half, site.seed, world, rockInkOf(v)),
      sand = tread(t, site, world, ALL + cut.length, {
        half,
        soil: 1,
        earth: "loam",
        worn: 0.8,
        grit: num(v, "dense") * (1 - rare * 0.3),
        much: 3.4,
        grain: size * 0.28,
        chips: 0.62 * num(v, "dense"),
      });
    cut.forEach((b, i) => puts.push({ piece: ALL + i, m: b.m }));
    puts.push(...sand.puts);
    return brimmed(
      {
        puts,
        own: [...cut.map((b) => b.piece), ...sand.own],
        skirt: { spots: green },
        feet: [...bed(t, half, site.seed, { ragged: 0.24 }), ...strayFeet(lone, 1.6)],
      },
      ALL,
      { kind: str(v, "brim"), t, half: site.r, site, world, stone: rockInkOf(v) },
    );
  },
};

/** 一块碎石地：外圈断断续续压着几溜矮石头，里面画满砂砾、散着几颗大的；正中可以拿石子拼一朵花 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const size = num(v, "size"),
    hue = num(v, "hue"),
    rare = num(v, "edge"),
    rim = Math.min(num(v, "rim"), lot.most * 0.2),
    puts: Put[] = [],
    large = new Shelf<{ x: number; z: number; r: number }>(Math.max(size * 4, rim * 2.4)),
    big = (x: number, z: number, q: number, r: Dice, tint: [number, number, number]) => {
      large.add({ x, z, r: q });
      set(puts, {
        piece: Math.floor(r() * BIG),
        m: place([x, 0, z], r() * 6.28, [q * 10, 1, q * 10]),
        lie: true,
        tint: tint.map((w) => w * r.of(0.97, 1.03)) as [number, number, number],
      });
    },
    dye = (c: [number, number, number]) => c.map((w) => 1 + (w - 1) * hue) as [number, number, number];
  if (rim > 0.012)
    for (const e of edging(lot, rim * 1.8, 0, (i) => rim * 1.86 * (0.72 + 0.6 * luckOf(seed + 31, i)()), {
      out: 0.01,
    })) {
      const r = luckOf(seed + 32, e.no),
        q = e.long * 0.52,
        off = r.of(-0.12, 0.12) * rim;
      if (bar && bar(e.x, e.z) < q) continue;
      const [x, z] = [e.x + e.nx * off, e.z + e.nz * off],
        k = q * 10;
      /* 有几处断开，草从那里探进来 */
      if (valueNoise(x * 2.3 + 4, z * 2.3 + 8, seed + 67) < 0.3) continue;
      large.add({ x, z, r: q });
      puts.push({
        piece: ALL + Math.floor(r() * KERBS),
        m: place([x, 0, z], Math.atan2(-e.nx, -e.nz) + r.of(-0.25, 0.25) + (r() < 0.5 ? Math.PI : 0), [
          k * 0.92,
          r.of(0.6, 0.85),
          k * 1.1,
        ]),
        lie: true,
        tint: dye(r.pick(PEBBLE_TINTS)).map((w) => w * r.of(0.98, 1.03)) as [number, number, number],
      });
    }
  const inner = rim > 0.012 ? rim * 1.9 : 0,
    { mid } = lot,
    R = str(v, "middle") === "petal" ? roomFor(lot, 0.46, inner, 0.26, bar) : 0;
  if (R) {
    /*
     * 圆石拼花，照着园子里的鹅卵石地：长长的石子一颗挨一颗立着。
     * 五片花瓣米白，顺着往外排；瓣和瓣之间青灰，横着排；花心和最外面箍的一圈是赭的
     */
    const turn = lot.axis + 0.3,
      egg = (a: number, far: number, along: boolean, tone: [number, number, number], r: Dice, k = 1) => {
        const [x, z] = [mid.x + Math.cos(a + turn) * far, mid.z - Math.sin(a + turn) * far];
        large.add({ x, z, r: 0.03 });
        puts.push({
          piece: ALL + KERBS + Math.floor(r() * EGGS),
          m: place([x, 0, z], a + turn + (along ? 0 : Math.PI / 2) + r.of(-0.1, 0.1), [
            0.38 * k * r.of(0.92, 1.04),
            0.5,
            0.25 * k,
          ]),
          lie: true,
          tint: tone.map((w) => w * r.of(0.96, 1.03)) as [number, number, number],
        });
      },
      PALE: [number, number, number] = [1.3, 1.31, 1.3],
      SLATE: [number, number, number] = [0.7, 0.78, 0.88],
      OCHRE: [number, number, number] = [1.04, 0.84, 0.7],
      N = 5,
      /* 走到 far 时花瓣占几成宽：中间最宽，两头收拢 */
      full = (far: number) =>
        Math.max(0, Math.sin(Math.min(1, (far - 0.05) / (R * 0.86)) * Math.PI)) ** 0.6 * 0.82;
    for (let i = 0; i < 6; i++) egg((i / 6) * 6.2832, 0.034, true, OCHRE, luckOf(seed + 33, 0, i), 0.72);
    for (let k = 0, far = 0.1; far < R - 0.05; k++, far += 0.064) {
      const slots = Math.max(1, Math.round(((6.2832 / N) * far) / 0.052));
      for (let p = 0; p < N; p++)
        for (let i = 0; i < slots; i++) {
          const q = ((i + 0.5) / slots) * 2 - 1,
            pale = Math.abs(q) < full(far);
          egg(
            ((p + (q + 1) / 2) / N) * 6.2832,
            far + (pale ? 0 : 0.004),
            pale,
            pale ? PALE : SLATE,
            luckOf(seed + 34, k, p, i),
          );
        }
    }
    const n = Math.round((6.2832 * R) / 0.086);
    for (let i = 0; i < n; i++) egg((i / n) * 6.2832, R - 0.012, false, OCHRE, luckOf(seed + 35, i));
  }
  const [x0, z0, x1, z1] = lot.box,
    hop = 0.3,
    deep = (x: number, z: number) => {
      let d = lot.deep(x, z) - inner;
      if (R) d = Math.min(d, Math.hypot(x - mid.x, z - mid.z) - R - 0.02);
      return bar ? Math.min(d, bar(x, z)) : d;
    },
    /** 一格一格地撒，每格有自己的随机数，格子从起笔的地方数起 */
    each = (
      many: number,
      kind: number,
      fn: (r: Dice, x: number, z: number, k: number, own: Dice) => void,
    ) => {
      for (let i = Math.floor(x0 / hop); i * hop < x1; i++)
        for (let j = Math.floor(z0 / hop); j * hop < z1; j++) {
          const r = luckOf(seed + kind * 101, i, j),
            n = Math.floor(many * hop * hop + r());
          for (let k = 0; k < n; k++)
            fn(r, (i + r()) * hop, (j + r()) * hop, k / n, luckOf(seed + kind * 57, i, j, k));
        }
    },
    /* 靠边的地方稀一些 */
    thin = (d: number) => rare * Math.max(0, 1 - d / 0.2);
  each(Math.min(230, num(v, "big") * 100 * (0.032 / size) ** 1.7), 0, (r, x, z, k, own) => {
    const q = size * (0.82 + 0.85 * (1 - k) ** 2.2) * r.of(0.9, 1.1),
      d = deep(x, z);
    if (d < q * 0.8 || r() < thin(d) * 0.7) return;
    if (large.near(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < (b.r + q) * 1.02)) return;
    big(x, z, q, own, dye(own.pick(PEBBLE_TINTS)));
  });
  /* 砂砾：一格一格地画，一格一张 */
  const sheets: Piece[] = [],
    CELL = 0.8,
    grain = size * 0.3;
  for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++)
    for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) {
      const mid = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL },
        laid: { x: number; z: number; r: number }[] = [],
        /* 先画拇指大的浅石子，再在空处撒砂砾 */
        [chips, sand] = [
          [0.62, 0.0165, 0.024],
          [1, grain, 0.054],
        ].map(([k, grain, much]) =>
          grits(
            Math.min(560, Math.round((CELL * CELL * much) / (grain * grain))),
            { grit: k * num(v, "dense"), grain, seed, no: i * 512 + j },
            (r, room) => {
              const [x, z] = [(i + r()) * CELL, (j + r()) * CELL],
                d = deep(x, z);
              return d > room && r() > thin(d) * 0.6 ? { x, z } : undefined;
            },
            laid,
          ),
        ),
        l = { patches: [...chips.patches, ...sand.patches], lines: [...chips.lines, ...sand.lines] };
      if (!l.patches.length) continue;
      sheets.push(
        sheet(
          `lot|${seed}|${i}|${j}|${v.dense}|${size}|${rare}|${bar ? bar(mid.x, mid.z) : ""}`,
          mid,
          l.patches,
          l.lines,
        ),
      );
      puts.push({
        piece: ALL + KERBS + EGGS + sheets.length - 1,
        m: place([mid.x, 0, mid.z]),
        lie: true,
      });
    }
  const spots: [number, number][] = [];
  each(22, 2, (r, x, z) => {
    const d = deep(x, z);
    /* 草多半从边上往里长 */
    if (d < 0.02 || r() < Math.min(0.75, d * 1.6)) return;
    if (!large.near(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < b.r)) spots.push([x, z]);
  });
  const green = scatterSprouts(spots, { many: num(v, "grass"), size: 0.42, seed });
  const ink = rockInkOf(v),
    dirt = carpet(lot, seed, ALL + KERBS + EGGS + sheets.length, { earth: "loam" }, bar);
  puts.push(...dirt.puts);
  return {
    puts,
    own: [
      ...Array.from({ length: KERBS }, (_, i): Piece => ({
        key: `gravel-kerb|${i}|${JSON.stringify(ink)}`,
        flat: true,
        make: (detail) => curbStone(i, 0.72, ink, detail),
      })),
      /* 拼花的石子颜色由摆的时候定，石子自己都一样深 */
      ...Array.from({ length: EGGS }, (_, i) => pebble("gravel-egg", i, ink, 0.018, 0.04)),
      ...sheets,
      ...dirt.own,
    ],
    skirt: { spots: green },
    feet: floor(lot, seed, { bare: 0.012, trim: 0.35, dark: 0.2, firm: true }, 0.004, bar),
  };
};

export default gravel;
