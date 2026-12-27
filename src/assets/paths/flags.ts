import { dice, lump, place, type Dice } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import type { Lot } from "../../engine/things/lot";
import type { Laid, Piece, Put, Values } from "../../engine/things/types";
import { num, str, type Asset } from "../../engine/things/types";
import { ring, rockInkOf, rockInks } from "../stones/rock";
import { brimKnob, brimmed } from "./brim";
import { brinks } from "./brink";
import { courtOf, edging, FILL, floor, plates, roomFor, spread, type Bar } from "./court";
import { strayFeet, strays } from "../../engine/things/fray";
import { cellAt, clip, cobble, crossings, gapAt, measure, pave, type Cell } from "./cells";
import { angular, bedded, lowSides, shaded, sunk, YEARS, type Bedded } from "./sunk";
import { fillHoles, scatterSprouts, verge } from "./sprout";
import { bed, deck, fits, luckOf, Shelf, track } from "../../engine/things/track";
import { carpet, sheet, tread, type Rung } from "./tread";

const CHIPS = 6;
type P = [number, number];
/** 照着轮廓嵌一块石板 */
const flag = (
  o: P[],
  bed: Bedded,
  seed: number,
  c: StoneInk,
  tone: [lit: number, warm: number],
  years: number,
  high: number,
): Piece => ({
  key: `flag|${seed}|${years}|${high.toFixed(4)}|${tone.map((v) => v.toFixed(2)).join()}|${Object.values(c).join()}|${o.join(" ")}`,
  flat: true,
  alone: true,
  make(detail) {
    const l = lump();
    sunk(l.solid, {
      outline: o,
      bed,
      years,
      ink: c,
      soil: "sand",
      seed,
      detail,
      lit: tone[0],
      warm: tone[1],
    });
    return l;
  },
});
const cm = (c: { x: number; z: number }) => `${c.x.toFixed(3)},${c.z.toFixed(3)}`;
/** 每条边再各自往里退一点，有的几乎不退，有的退出一道能长草的宽缝：缝一样宽，就像地砖了 */
const roomy = (o: P[], gap: number, r: Dice): P[] => {
  const m = measure(o),
    way = Math.sign(
      o.reduce((s, p, i) => s + p[0] * o[(i + 1) % o.length][1] - o[(i + 1) % o.length][0] * p[1], 0),
    );
  let out = o;
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < 1e-4) return;
    const [nx, nz] = [((q[1] - p[1]) * way) / d, ((p[0] - q[0]) * way) / d],
      room = (p[0] - m.x) * nx + (p[1] - m.z) * nz,
      cut = clip(out, nx, nz, p[0] * nx + p[1] * nz - Math.min(room * 0.3, gap * 1.5 * r() ** 2.2));
    if (cut.length > 3) out = cut;
  });
  return out;
};
const mm = (o: P[]) => o.map((p): P => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]);
/** 石板路：大小不一的扁石挤成一片，缝一样宽，露着土，碰头的地方冒几丛小草。画成一圈就铺成一片小广场 */
export const flagstones: Asset = {
  id: "flagstones",
  name: "石板路",
  group: "path",
  place: "line",
  span: 0.34,
  fills: 0.3,
  knobs: [
    {
      t: "num",
      key: "size",
      name: "一块多大",
      min: 0.1,
      max: 0.5,
      step: 0.01,
      at: 0.23,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.17, 0.34],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.75,
      d: 2,
      roam: [0.5, 1],
    },
    {
      t: "num",
      key: "gap",
      name: "缝多宽",
      min: 0.006,
      max: 0.08,
      step: 0.002,
      at: 0.02,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.012, 0.034],
    },
    { t: "num", key: "soft", name: "角磨得多圆", min: 0, max: 1, step: 0.05, at: 0.85, d: 2, roam: [0.6, 1] },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.01,
      max: 0.07,
      step: 0.002,
      at: 0.04,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.034, 0.048],
    },
    {
      t: "num",
      key: "uneven",
      name: "高低不平",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [0.15, 0.6],
    },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0.2, 0.75],
    },
    {
      t: "num",
      key: "grass",
      name: "缝里冒草",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.2, 0.8],
    },
    { t: "num", key: "fill", name: "空当塞小石头", min: 0, max: 1, step: 0.05, at: 0.65, d: 2 },
    {
      t: "num",
      key: "lost",
      name: "缺几块",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0.06,
      d: 2,
      roam: [0.02, 0.12],
    },
    FILL,
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边多宽",
      min: 0,
      max: 0.36,
      step: 0.01,
      at: 0.17,
      u: "厘米",
      k: 100,
      d: 0,
    },
    {
      lot: true,
      t: "sel",
      key: "middle",
      name: "正中的花样",
      at: "rose",
      options: [
        ["rose", "一朵石花"],
        ["none", "不要"],
      ],
      roam: ["rose", "rose", "none"],
    },
    brimKnob(["none", "stone", "cobble", "log"], ["cobble", "none", "cobble", "stone", "cobble"], "cobble"),
    ...rockInks(),
  ],
  staging: { as: ["path"], mood: ["village", "garden", "ruin", "valley", "town", "wild"], wide: 0.4 },
  sown: verge,
  pieces: (v) => [
    /* 塞在大块之间的小扁石，半径做成五厘米，摆的时候再缩 */
    ...Array.from({ length: CHIPS }, (_, i) => ({
      key: `flag-chip|${i}|${num(v, "thick")}|${num(v, "years")}|${JSON.stringify(rockInkOf(v))}`,
      flat: true,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 67 + 83);
        const outline = angular(ring(5 + (i % 3), 0.06, 0.045 * r.of(0.75, 1.2), 0.35, r), r, 0.4),
          years = num(v, "years");
        sunk(l.solid, {
          outline,
          bed: bedded(outline, { high: num(v, "thick") * 0.8, years, seed: i + 7 }),
          years,
          ink: rockInkOf(v),
          soil: "sand",
          seed: i + 7,
          detail: detail ? detail : 1,
          lit: r.of(-0.6, 0.8),
          warm: r.of(-1, 1),
        });
        return l;
      },
    })),
  ],
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) return spread("flagstones", site, v, lot, (bar) => court(lot, site.seed, v, bar));
    const t = track(site, { round: site.r * 0.5, least: 0 }),
      h = num(v, "thick"),
      years = num(v, "years"),
      ink = rockInkOf(v),
      gap = num(v, "gap"),
      { cells, next } = cobble(
        t,
        site.seed,
        { half: site.r, size: Math.min(num(v, "size"), site.r * 1.5), vary: num(v, "vary"), gap: gap * 0.45 },
        world,
        site.keep,
      ),
      own: Piece[] = [],
      puts: Put[] = [],
      holes: Cell[] = [],
      set: { c: Cell; o: P[]; seed: number; bed: Bedded }[] = [];
    for (const c of cells) {
      const r = luckOf(site.seed, c.no),
        /* 靠边的更容易缺：路边一块多一块少，草才探得进来 */
        rim = Math.max(0, t.away(c.x, c.z).d / site.r - 0.45),
        lost = r() < num(v, "lost") * (0.6 + rim * 4),
        up = h * (1 + (r() - 0.5) * 0.9 * num(v, "uneven")),
        o = mm(angular(roomy(c.o, gap, r), r, num(v, "soft"))),
        seed = Math.floor(r() * 9973),
        hue = (r() - 0.5) * num(v, "hue");
      if (lost) {
        holes.push(c);
        continue;
      }
      const lie = bedded(o, { high: up, years, seed });
      own.push(flag(o, lie, seed, ink, [hue * 1.6, hue * 2 + r.of(-0.4, 0.4)], years, up));
      set.push({ c, o, seed, bed: lie });
      puts.push({
        piece: CHIPS + own.length - 1,
        m: place([c.x, 0, c.z]),
        lie: true,
        tint: 1 + hue * 0.06,
      });
    }
    /* 大块之间空出来的地方塞小石头，先找最空的 */
    const close = new Shelf<Cell>(Math.max(0.1, ...cells.map((c) => Math.max(c.rx, c.rz))) + 0.1),
      chips = new Shelf<{ x: number; z: number; r: number }>(0.3),
      stretch = 0.2;
    for (const c of cells) close.add(c);
    for (const [k, least] of [0.05, 0.036, 0.024].entries())
      for (let j = -Math.ceil(site.r / stretch); j * stretch < t.length + site.r; j++) {
        const r = luckOf(site.seed + 1, j, k);
        for (let i = 0; i < 16; i++) {
          const s = (j + r()) * stretch,
            q = r.of(-0.94, 0.94) * site.r,
            over = s < 0 ? -s : Math.max(0, s - t.length),
            { x, z } = t.at(s, q),
            luck = r();
          if (over && Math.hypot(over, q) > site.r * 0.94) continue;
          const room =
            chips
              .near(x, z)
              .reduce(
                (m, c) => Math.min(m, Math.hypot(c.x - x, c.z - z) - c.r),
                gapAt(close.near(x, z), x, z),
              ) -
            gap * 0.45;
          if (room < least * 0.62 || luck > num(v, "fill") || !fits(world, x, z, 0.03)) continue;
          const c = { x, z, r: Math.min(room, num(v, "size") * 0.3) },
            own = luckOf(site.seed + 2, j, k, i);
          chips.add(c);
          puts.push({
            piece: Math.floor(own() * CHIPS),
            m: place([x, -0.002, z], own() * 6.28, [c.r * 20, 1, c.r * 20]),
            lie: true,
            tint: own.of(0.94, 1.06),
          });
        }
      }
    /* 草长在几块石头碰头的地方，还有缺了石头的空当里 */
    const spots = crossings([...cells, ...next], gap * 2.2 + 0.02).filter(
      ([x, z]) =>
        t.away(x, z).d < site.r &&
        fits(world, x, z, 0.02) &&
        !chips.near(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.012),
    );
    const green = scatterSprouts(spots, { many: num(v, "grass"), size: 0.46, seed: site.seed });
    green.push(...fillHoles(holes, { many: num(v, "grass"), seed: site.seed + 3, each: 4 }));
    const lows = set.map(({ c, o, bed, seed }) => ({ c, seed, sides: lowSides(o, bed) }));
    /* 埋得久的：草从土堆上来的那一边长，叶子搭到石头上 */
    for (const { c, seed, sides } of lows) {
      const r = luckOf(site.seed + 91, seed);
      for (let k = 0; k < 2; k++) {
        const q = sides[Math.floor(r() * sides.length)],
          size = r.of(0.2, 0.44);
        if (!q || r() > years * num(v, "grass") * 1.3) continue;
        const [x, z] = [c.x + q.p[0] + q.way[0] * 0.012, c.z + q.p[1] + q.way[1] * 0.012];
        if (fits(world, x, z, 0.02)) green.push({ x, z, k: size });
      }
    }
    const lone = strays(t, site.r, site.seed, world, { many: 9, size: Math.min(0.1, num(v, "size") * 0.42) });
    for (const p of lone)
      puts.push({
        piece: Math.floor(p.luck() * CHIPS),
        m: place([p.x, -0.004 * p.far, p.z], p.yaw, [p.size * 20, 1, p.size * 20 * p.luck.of(0.75, 1)]),
        lie: true,
        tint: p.luck.of(0.94, 1.06),
      });
    /* 土深一档；每块石头脚边潮一圈 */
    const add = (p: Piece, x: number, z: number) => {
      own.push(p);
      puts.push({ piece: CHIPS + own.length - 1, m: place([x, 0, z]) });
    };
    for (const { c, o, seed, bed } of set) {
      const home = world.height(c.x, c.z);
      add(
        sheet(
          `foot|${seed}|${years}|${h}|${cm(c)}`,
          c,
          [],
          shaded(o, bed, c),
          (x, z) => world.height(x, z) - home,
        ),
        c.x,
        c.z,
      );
    }
    const dirt = tread(t, site, world, 0, { half: site.r, soil: 1, worn: 0.5, grit: 0.25, grain: 0.008 });
    dirt.puts.forEach((p) => add(dirt.own[p.piece], p.m.elements[12], p.m.elements[14]));
    for (const b of brinks(t, site.r, site.seed, world, ink)) {
      own.push(b.piece);
      puts.push({ piece: CHIPS + own.length - 1, m: b.m });
    }
    return brimmed(
      {
        puts,
        skirt: { spots: green },
        feet: [
          ...bed(t, site.r * 0.98, site.seed, { ragged: 0.2 }),
          /* 石头底下一根草也不许有：不然草尖从石面上戳出来，只剩孤零零一截；草从旁边搭上来的不算 */
          ...set.map(({ c }) => ({
            x: c.x,
            z: c.z,
            rx: c.rx * 0.94,
            rz: c.rz * 0.94,
            yaw: c.yaw,
            firm: true,
          })),
          ...strayFeet(lone),
        ],
        blocks: deck(t, site.r, h),
        own,
      },
      CHIPS,
      { kind: str(v, "brim"), t, half: site.r, site, world, stone: ink, old: { years, soil: "sand" } },
    );
  },
};

/**
 * 一片小广场：外圈一溜长条石压着边，里面大小错开，正中一朵石花。
 * 全用自己的坐标，见 court.ts
 */
const court = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const h = num(v, "thick"),
    years = num(v, "years"),
    ink = rockInkOf(v),
    gap = num(v, "gap"),
    /* 压边再宽也得给里面留出地方 */
    rim = Math.min(num(v, "rim"), lot.most * 0.45),
    /* 地方大，石头也比窄路上的大一点 */
    size = Math.min(num(v, "size") * 1.16, lot.most * 1.1),
    soft = num(v, "soft"),
    own: Piece[] = [],
    puts: Put[] = [],
    cells: Cell[] = [],
    holes: Cell[] = [],
    damps: { x: number; z: number; lines: Rung[][] }[] = [],
    free = (x: number, z: number, room: number) => !bar || bar(x, z) > room,
    /** 放一块：r 是它自己的随机数；up 是比平常高几成；round 是角磨得多圆 */
    lay = (c: Cell, r: ReturnType<typeof luckOf>, up: number, round: number, warm = 0) => {
      const high = h * up * (1 + (r() - 0.5) * 0.7 * num(v, "uneven")),
        o = mm(angular(roomy(c.o, gap, r), r, round)),
        hue = (r() - 0.5) * num(v, "hue") + warm,
        light = r.of(0.97, 1.03);
      cells.push(c);
      /* 只缺小块的：一片里少了一大块，看着像没铺完 */
      if (r() < num(v, "lost") && up === 1 && c.area < size * size * 0.62) {
        holes.push(c);
        return;
      }
      const seedOf = Math.floor(r() * 9973),
        lie = bedded(o, { high, years, seed: seedOf });
      damps.push({
        x: c.x,
        z: c.z,
        lines: shaded(o, lie, c),
      });
      own.push(flag(o, lie, seedOf, ink, [hue, hue * 2], years, high));
      puts.push({
        piece: CHIPS + own.length - 1,
        m: place([c.x, 0, c.z]),
        lie: true,
        tint: [(1 + hue * 0.12) * light, (1 + hue * 0.05) * light, (1 - hue * 0.12) * light],
      });
    };
  if (rim > 0.05)
    for (const e of edging(lot, rim, gap, (i) => rim * (1.35 + 1.1 * luckOf(seed + 17, i)()), {
      out: 0.004,
      turn: 0.5,
    })) {
      const r = luckOf(seed + 18, e.no),
        /* 里沿有深有浅，不像拿尺子比着切的 */
        dent = r() * 0.14 * rim * num(v, "vary"),
        o = e.o.map(([x, z]): P => {
          const q = x * e.nx + z * e.nz;
          return q < 0 ? [x + e.nx * dent, z + e.nz * dent] : [x, z];
        }),
        m = measure(o);
      if (!free(e.x, e.z, rim * 0.5)) continue;
      lay(
        cellAt(
          o.map((p): P => [p[0] + e.x, p[1] + e.z]),
          { x: m.x + e.x, z: m.z + e.z, area: m.area },
          e.no,
        ),
        r,
        1.16,
        soft * 0.62,
      );
    }
  /* 正中的石花：一块圆的，围一圈花瓣 */
  const { mid } = lot,
    inner = rim > 0.05 ? rim + gap : 0,
    R = str(v, "middle") === "rose" ? roomFor(lot, 0.5, inner, 0.27, bar) : 0;
  if (R) {
    const r = luckOf(seed + 19, 0),
      turn = r() * 6.28,
      core = R * 0.36,
      n = R > 0.4 ? 9 : 7,
      cell = (o: P[], no: number) => cellAt(o, measure(o), no),
      arc = (a: number, k: number): P => [mid.x + Math.cos(a) * k, mid.z + Math.sin(a) * k];
    lay(
      cell(
        Array.from({ length: 11 }, (_, i) =>
          arc(turn + (i / 11) * 6.2832 + r.of(-0.05, 0.05), core * r.of(0.96, 1.02)),
        ),
        -1,
      ),
      r,
      1.1,
      0.7,
      0.25,
    );
    for (let i = 0; i < n; i++) {
      const q = luckOf(seed + 19, i + 1),
        a = turn + (i / n) * 6.2832,
        half = 3.1416 / n,
        /* 缝一样宽：离得近的角收得多 */
        side = (k: number) => half - gap / 2 / k,
        far = R * q.of(0.95, 1.03);
      lay(
        cell(
          [
            arc(a - side(core + gap), core + gap),
            arc(a - side(R) * 0.98, far * 0.93),
            arc(a - side(R) * 0.5, far),
            arc(a + side(R) * 0.5, far),
            arc(a + side(R) * 0.98, far * 0.93),
            arc(a + side(core + gap), core + gap),
          ],
          -2 - i,
        ),
        q,
        1.02,
        soft * 0.55,
        i % 2 ? -0.18 : 0.18,
      );
    }
  }
  const deep = (x: number, z: number) => {
    let d = lot.deep(x, z) - inner;
    if (R) d = Math.min(d, Math.hypot(x - mid.x, z - mid.z) - R - gap * 0.5);
    return bar ? Math.min(d, bar(x, z)) : d;
  };
  for (const c of pave(lot.box, deep, seed, { size, vary: num(v, "vary"), gap }))
    lay(c, luckOf(seed, c.no), 1, soft);
  /* 石头碰头的地方空得大一点的，塞一颗小的 */
  const reach = Math.max(0.1, ...cells.map((c) => Math.max(c.rx, c.rz))) + 0.1,
    close = new Shelf<Cell>(reach);
  for (const c of cells) close.add(c);
  const spots = crossings(cells, gap * 2.2 + 0.02),
    bare: P[] = [];
  spots.forEach(([x, z]) => {
    const r = luckOf(seed + 2, Math.round(x * 50), Math.round(z * 50)),
      room = gapAt(close.near(x, z), x, z) - gap * 0.4;
    if (room > 0.014 && r() < num(v, "fill")) {
      const k = Math.min(room, size * 0.3);
      puts.push({
        piece: Math.floor(r() * CHIPS),
        m: place([x, -0.002, z], r() * 6.28, [k * 20, 1, k * 20]),
        lie: true,
        tint: r.of(0.94, 1.06),
      });
    } else if (!R || Math.hypot(x - mid.x, z - mid.z) > R * 0.5) bare.push([x, z]);
  });
  /* 从缝里冒出来的叶子搭在石头沿上，不埋在缝底下 */
  const green = scatterSprouts(bare, { many: num(v, "grass"), size: 0.42, seed, up: h * 0.62 });
  green.push(...fillHoles(holes, { many: num(v, "grass"), seed: seed + 3, each: 4 }));
  const dirt = carpet(lot, seed, CHIPS + own.length, { feet: damps }, bar);
  puts.push(...dirt.puts);
  own.push(...dirt.own);
  return {
    puts,
    own,
    skirt: { spots: green },
    feet: floor(lot, seed, { bare: 0.012, trim: 0.35, dark: 0.2, firm: true }, 0.012, bar),
    blocks: plates(lot, h, 0.03),
  };
};

export default flagstones;
