import { dice } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Foot,
  type Laid,
  type Pool,
  type Put,
  type Seam,
  type Site,
  type Spill,
  type Values,
  type World,
} from "../../engine/things/types";
import { banks, bedKnobs, COBBLES, cobble, cobbles, lookKnobs, lookOf, poolFeet, spillAt } from "./shore";
import { reaches, trail, type Reach, type XZ } from "../../engine/water/reach";
import { BANK, RIM } from "../../engine/water/basin";
import type { Lot } from "../../engine/things/lot";
import { courtOf, FILL, floor, spread, type Bar } from "../paths/court";
import { woodInk } from "../houses/wall";
import { rockInkOf, rockInks } from "../stones/rock";
import { BANKS, bothSides, dressBank, type Shore } from "./banks";
import { bag, choice } from "./bridgework";
import { courseOf, gapOf, seamOn, STRIDE, widthAt, type Course } from "../../engine/water/course";

/** 溪水：顺着笔迹流，忽宽忽窄；水里露出几块石头，岸边再靠几块。画成一圈就成一片湖 */
export const stream: Asset = {
  id: "stream",
  name: "溪水",
  group: "water",
  place: "line",
  span: 0.3,
  fills: RIM + 0.07,
  knobs: [
    FILL,
    {
      t: "num",
      key: "vary",
      name: "忽宽忽窄",
      min: 0,
      max: 0.8,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.1, 0.6],
    },
    choice("bank", "岸", BANKS, "few", ["few", "ring", "grass", "sand", "stakes", "grass", "kerb", "ring"]),
    ...bedKnobs(0.13, 0.015),
    {
      t: "num",
      zone: "whole",
      key: "flow",
      name: "流速",
      min: 0.02,
      max: 0.3,
      step: 0.01,
      at: 0.08,
      u: "厘米每秒",
      k: 100,
      d: 0,
    },
    {
      zone: "whole",
      t: "num",
      key: "rocks",
      name: "水里的石头",
      min: 0,
      max: 8,
      step: 0.5,
      at: 2,
      u: "块每米",
      d: 1,
      roam: [0.5, 3.5],
    },
    {
      zone: "whole",
      t: "num",
      key: "sides",
      name: "岸边的石头",
      min: 0,
      max: 8,
      step: 0.5,
      at: 1.5,
      u: "块每米",
      d: 1,
    },
    ...rockInks().map((k) => ({ ...k, zone: "whole" as const, more: true })),
    ...lookKnobs(0.75),
  ],
  sown: banks,
  staging: { as: ["water"], mood: ["valley", "farm", "village", "wild", "garden", "camp"], wide: 0.6 },
  pieces: (v) => cobbles("stream", rockInkOf(v)),
  lay(site, v, world) {
    const lot = courtOf(site, v, world, RIM + 0.07);
    if (lot) return spread("stream", site, v, lot, (bar) => lake(lot, site.seed, v, bar));
    const laid: Flowing = { puts: [], feet: [], pools: [], spills: [] },
      course = site.held ? undefined : courseOf(site, world, site.busy);
    if (course) {
      runOn(site, v, world, course, laid);
      return laid;
    }
    const smooth = trail(
        site.points.length > 1 ? site.points : [site.points[0], turned(site)],
        gapOf(site.r),
      ),
      drawn = site.around ? site.around.bend(smooth) : smooth;
    reaches(drawn, site.r, world).forEach((q, i) => run(site, v, world, q, site.seed + i * 17, laid));
    return laid;
  },
};
type Flowing = Laid & { pools: Pool[]; spills: Spill[] };
/** 一整条：水、脚下的草、水里和岸边的石头，都加到 laid 里 */
const run = (
  site: Site,
  v: Values,
  world: World,
  { line, head, tail }: Reach,
  seed: number,
  laid: Flowing,
) => {
  const vary = num(v, "vary"),
    ragged = num(v, "ragged"),
    /* 宽窄、石头都按“离起笔多远”来定，不按全长的几成：接着往下画时，前面的就不会跟着变 */
    step = gapOf(site.r),
    beads = line.map(([x, z], i) => ({ x, z, r: widthAt(i * step, site.r, vary, seed) }));
  /* 两头都流出去的，从中间分成两条，各流各的；只有一头流出去的，朝那一头流 */
  const mid = beads.length >> 1,
    parts =
      head && tail
        ? [beads.slice(0, mid + 1).reverse(), beads.slice(mid)]
        : [head ? [...beads].reverse() : beads],
    spill = head || tail;
  for (const part of parts) {
    laid.pools.push({ ...waterOf(v, seed), beads: part, spill });
    const s = spill ? spillAt(part, world, lookOf(v), seed) : undefined;
    if (s) laid.spills.push(s);
    /* 切到草坡的那一下，地块外面多画的水不能露出来：在边上先开好缝 */
    const cut = spill ? seamOn(part.slice(part.length >> 1)) : undefined;
    if (cut) laid.pools[laid.pools.length - 1].seams = [cut.seam];
  }
  laid.feet.push(...poolFeet(beads, bareOf(v), ragged, world, spill));
  strew(v, world, beads, step, seed, laid);
  embank(v, world, bothSides(beads), seed, laid);
};
/** 沙岸要多露一圈土 */
const bareOf = (v: Values) => Math.max(num(v, "bare"), str(v, "bank") === "sand" ? 0.13 : 0);
/** 岸上的石头、木桩、香蒲。“几块石头”那种由 strew 去撒 */
const embank = (v: Values, world: World, shores: Shore[], seed: number, laid: Laid, k = 0.9) => {
  if (str(v, "bank") === "few") return;
  const { own, use } = bag(COBBLES),
    made = dressBank({
      kind: str(v, "bank"),
      shores,
      seed,
      k,
      stone: rockInkOf(v),
      wood: woodInk("#b08a68"),
      world,
      use: (p) => use(p) + (laid.own?.length ?? 0),
    });
  laid.puts.push(...made.puts);
  laid.feet.push(...made.feet);
  (laid.blocks ??= []).push(...made.blocks);
  if (made.spots.length) ((laid.skirt ??= { spots: [] }).spots ??= []).push(...made.spots);
  laid.own = [...(laid.own ?? []), ...own];
};
/** 水里、岸边的石头。隔多远一块按“离起笔多远”来定，接着往下画时前面的不跟着变 */
const strew = (
  v: Values,
  world: World,
  beads: Pool["beads"],
  step: number,
  seed: number,
  laid: Flowing,
  /** 少放几成 */ few = 1,
) => {
  const long = step * (beads.length - 1),
    rocks = num(v, "rocks") * few,
    /* 岸已经砌好、围好了，就不再另外靠几块 */
    sides = str(v, "bank") === "few" || few < 1 ? num(v, "sides") * few : 0,
    edge = (p: { x: number; z: number }) => world.edge?.(p.x, p.z) ?? 9,
    /* 离起笔 far 米的地方，往旁边挪 off 个半径 */
    spot = (far: number, off: number) => {
      const i = Math.min(beads.length - 2, Math.max(0, Math.floor(far / step))),
        [a, b] = [beads[i], beads[i + 1]],
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { x: a.x - ((b.z - a.z) / l) * off * a.r, z: a.z + ((b.x - a.x) / l) * off * a.r, R: a.r };
    };
  for (let i = 0; i < rocks * long; i++) {
    const r = dice(seed * 37 + i * 11 + 5),
      p = spot((i + r.of(0.25, 0.75)) / rocks, (r() < 0.5 ? -1 : 1) * r.of(0.15, 0.72));
    /* 石头只放在地块里头：外沿是弯下去的，放在那儿会悬着 */
    if (edge(p) < RIM + 0.05) continue;
    const c = cobble(p.x, p.z, Math.min(0.13, p.R * r.of(0.24, 0.42)), seed * 91 + i, num(v, "deep") * 0.85);
    laid.puts.push(c.put);
    laid.feet.push(c.foot);
  }
  for (let i = 0; i < sides * long; i++) {
    const r = dice(seed * 53 + i * 13 + 8),
      p = spot((i + r.of(0.2, 0.8)) / sides, (i % 2 ? -1 : 1) * r.of(1.02, 1.2)),
      size = Math.min(0.2, p.R * r.of(0.3, 0.62));
    if (edge(p) < 0.12 + size) continue;
    const c = cobble(p.x, p.z, size, seed * 77 + i, 0.07, false);
    laid.puts.push(c.put);
    laid.feet.push({ ...c.foot, clear: 1, bare: 0.02 });
  }
};
/** 除了形状以外，这条溪水的水是什么样 */
const waterOf = (v: Values, seed: number) => ({
  flow: num(v, "flow"),
  deep: num(v, "deep"),
  low: num(v, "low"),
  ragged: num(v, "ragged"),
  look: lookOf(v),
  seed,
});
type Bead = Pool["beads"][number];
/** 草坡上：地块里的一段照旧，碰到边的那一头接着往外流 */
const runOn = (site: Site, v: Values, world: World, { line, head, tail }: Course, laid: Flowing) => {
  const { seed } = site,
    vary = num(v, "vary"),
    ragged = num(v, "ragged"),
    low = num(v, "low"),
    water = waterOf(v, seed),
    step = gapOf(site.r),
    main = line.map(([x, z], i): Bead => ({ x, z, r: widthAt(i * step, site.r, vary, seed) })),
    long = step * (line.length - 1),
    seams: Seam[] = [],
    past: Pool[] = [];
  let near = main;
  for (const [arm, last] of [
    [tail, true],
    [head, false],
  ] as const) {
    if (!arm) continue;
    const ahead = arm.line.map((p, i): Bead => ({
        x: p.x,
        z: p.z,
        r: (p.r / site.r) * widthAt(last ? long + (i + 1) * STRIDE : -(i + 1) * STRIDE, site.r, vary, seed),
      })),
      /* 从里往外排 */
      chain = [...(last ? near : [...near].reverse()), ...ahead],
      cut = seamOn(chain);
    if (!cut) continue;
    seams.push(cut.seam);
    /* 近处那张过了缝再多画一点，圆头藏在缝外面；接出去的那张也从缝里头半米画起，两张在缝上才对得齐 */
    near = chain.slice(0, cut.at + Math.ceil(0.16 / step));
    if (!last) near.reverse();
    const beads = chain.slice(Math.max(0, cut.at - Math.ceil(0.5 / step))),
      high = levelsOn(beads, arm.down, world, low);
    past.push({
      ...water,
      beads: arm.down ? beads : [...beads].reverse(),
      high: arm.down ? high : [...high].reverse(),
      back: !arm.down,
      past: true,
    });
    laid.feet.push(
      ...ahead.map(({ x, z, r }, i): Foot => {
        /* 草坡上那张“哪里长草”的图粗得多，边上会多露一圈土：往里收一点，草才搭得到水边 */
        const R = Math.max(0.04, r - 0.015),
          thin = r / site.r;
        return { x, z, rx: R, rz: R, bare: num(v, "bare") * thin, low: arm.line[i].low, firm: true, dark: 0 };
      }),
    );
    const own = seed + (last ? 401 : 907);
    strew(v, world, ahead, STRIDE, own, laid, 0.35);
    heap(v, ahead, own, laid);
    hide(ahead, own, laid);
  }
  laid.pools.push({ ...water, beads: near, seams }, ...past.map((p) => ({ ...p, seams })));
  laid.feet.push(...poolFeet(main, bareOf(v), ragged, world, true));
  strew(v, world, main, step, seed, laid);
  embank(v, world, bothSides(main), seed, laid);
};
/**
 * 接出去的那段，水面多高。从里往外排。
 * 流出去的只降不升，前面是坡就切下去一点，切不动了再跟着抬；流过来的那头贴着地走
 */
const levelsOn = (beads: Bead[], down: boolean, world: World, low: number) => {
  const least = beads.map((b) => {
      let y = world.height(b.x, b.z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2,
          r = b.r + BANK;
        y = Math.min(y, world.height(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r));
      }
      return y - low;
    }),
    soft = least.map((_, i) => {
      const near = least.slice(Math.max(0, i - 3), i + 4);
      return near.reduce((a, b) => a + b, 0) / near.length;
    });
  for (let i = 1; i < soft.length; i++)
    if (down) soft[i] = Math.max(Math.min(soft[i], soft[i - 1]), least[i] - 0.05);
  return soft.map((y) => Math.round(y * 1000) / 1000);
};
/** 石头边上点名要长的一丛。掷四次骰子：和从前一样多，后面的石头才还在原处 */
const tuft = (p: { x: number; z: number }, r: ReturnType<typeof dice>, small: number, big: number) => {
  const [, , k] = [r(), r(), r(), r()];
  return { ...p, k: small + (big - small) * k, shy: true };
};
/** 一段长长的岸，石头匀匀地排会像一串珠子：隔两三米堆一小堆，一大两小，挨着几片叶子 */
const heap = (v: Values, beads: Bead[], seed: number, laid: Flowing) => {
  if (num(v, "sides") <= 0) return;
  const r = dice(seed * 23 + 11);
  let side = r() < 0.5 ? -1 : 1;
  for (let i = Math.round(r.of(5, 12)); i < beads.length - 9; i += Math.round(r.of(12, 24))) {
    const [a, b] = [beads[i], beads[i + 1]],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l],
      spot = (f: number, q: number) => ({ x: a.x + dx * f - dz * q * side, z: a.z + dz * f + dx * q * side }),
      big = Math.min(0.24, a.r * r.of(0.5, 0.75));
    for (const [f, q, size] of [
      [0, a.r + big * 0.15, big],
      [big * 1.35, a.r - big * 0.1, big * r.of(0.45, 0.6)],
      ...(r() < 0.6 ? [[-big * 1.1, a.r + big * 0.5, big * r.of(0.35, 0.5)]] : []),
    ]) {
      const p = spot(f, q),
        c = cobble(p.x, p.z, size, Math.floor(r() * 9000), 0.07, false);
      laid.puts.push(c.put);
      laid.feet.push({ ...c.foot, clear: 1, bare: 0.03 });
    }
    for (let k = 0; k < 3; k++) {
      const p = spot(r.of(-1.3, 1.5) * big, a.r + big * r.of(1, 1.4));
      (laid.skirt ??= { spots: [] }).spots!.push(tuft(p, r, 0.75, 1.2));
    }
    if (r() < 0.75) side = -side;
  }
};
/** 水流没了的地方：一堆石头压着，几丛宽叶围着，看不出它到底断在哪 */
const hide = (beads: Bead[], seed: number, laid: Flowing) => {
  const n = beads.length,
    r = dice(seed * 17 + 3),
    [a, b] = [beads[n - 4], beads[n - 1]],
    l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
    [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l];
  /* 顺着流向 f 米、往旁边 q 米 */
  const spot = (f: number, q: number) => ({ x: b.x + dx * f - dz * q, z: b.z + dz * f + dx * q });
  for (const [f, q, size] of [
    [0.16, 0.02, 0.24],
    [-0.04, -0.27, 0.17],
    [-0.18, 0.25, 0.13],
    [0.3, 0.3, 0.12],
    [-0.5, 0.2, 0.09],
    [-0.62, -0.22, 0.11],
  ]) {
    const p = spot(f + r.of(-0.05, 0.05), q + r.of(-0.05, 0.05)),
      c = cobble(p.x, p.z, size * r.of(0.85, 1.15), Math.floor(r() * 9000), 0.06, false);
    laid.puts.push(c.put);
    laid.feet.push({ ...c.foot, clear: 1, bare: 0.02 });
  }
  for (let i = 0; i < 9; i++) {
    const p = spot(r.of(-0.7, 0.45), (i % 2 ? -1 : 1) * r.of(0.2, 0.48));
    (laid.skirt ??= { spots: [] }).spots!.push(tuft(p, r, 0.75, 1.2));
  }
};
/** 只点了一下：朝着 yaw 给一小段 */
const turned = (site: Site): XZ => {
  const [x, z] = site.points[0],
    l = Math.max(0.9, site.r * 3.5);
  return [x + Math.cos(site.yaw) * l, z - Math.sin(site.yaw) * l];
};

/**
 * 一片湖：岸线就是画的那一圈。岸石两三块一堆，隔一段一堆，挨着几丛宽叶；
 * 水里露头的石头少，都靠着岸，湖心空着
 */
const lake = (lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const puts: Put[] = [],
    feet: Foot[] = [],
    spots: { x: number; z: number; k: number; shy: boolean }[] = [],
    taken: { x: number; z: number; r: number }[] = [],
    ragged = num(v, "ragged"),
    r = dice(seed * 29 + 13),
    grow = Math.min(1.25, Math.max(0.8, Math.sqrt(lot.most / 0.9)));
  for (const rim of lot.rims(0.004, 0.05)) {
    const n = rim.at.length,
      step = rim.long / n,
      sides = str(v, "bank") === "few" ? num(v, "sides") : 0,
      /* 平常一米一块半，合成一堆两三块，差不多一米六一堆 */
      heaps = sides > 0 ? Math.max(rim.long > 1.2 ? 2 : 0, Math.round((rim.long * sides) / 2.4)) : 0,
      from = r() * n;
    for (let i = 0; i < heaps; i++) {
      const at = from + ((i + r.of(-0.28, 0.28)) / heaps) * n,
        big = r.of(0.13, 0.2) * grow * (i % 3 === 0 ? 1.15 : 0.9),
        /** 沿着岸走 f 米、往岸上退 q 米 */
        spot = (f: number, q: number) => {
          const p = rim.at[(((Math.round(at + f / step) % n) + n) % n) | 0];
          return { x: p.x + p.nx * q, z: p.z + p.nz * q };
        },
        way = r() < 0.5 ? -1 : 1;
      for (const [f, q, size] of [
        [0, big * r.of(0.05, 0.3), big],
        [way * big * 1.45, big * r.of(-0.15, 0.2), big * r.of(0.45, 0.62)],
        ...(r() < 0.5 ? [[-way * big * 1.2, big * r.of(0.3, 0.6), big * r.of(0.34, 0.46)]] : []),
      ]) {
        const p = spot(f, q),
          c = cobble(p.x, p.z, size, Math.floor(r() * 9000), 0.07, false);
        if (bar && bar(p.x, p.z) < size) continue;
        taken.push({ ...p, r: size });
        puts.push(c.put);
        feet.push({ ...c.foot, clear: 1, bare: 0.02 });
      }
      for (let k = 0; k < 3; k++) {
        const p = spot(r.of(-1.5, 1.7) * big * way, big * r.of(0.75, 1.15));
        spots.push(tuft(p, r, 0.7, 1.1));
      }
    }
    /* 水里露头的 */
    const rocks = Math.round((rim.long * num(v, "rocks")) / 3.4);
    for (let i = 0; i < rocks; i++) {
      const p = rim.at[Math.floor(r() * n)],
        off = r.of(0.14, Math.min(0.42, lot.most * 0.6)),
        [x, z] = [p.x - p.nx * off, p.z - p.nz * off];
      if (lot.deep(x, z) < 0.1 || taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.14)) continue;
      taken.push({ x, z, r: 0.1 });
      const c = cobble(x, z, r.of(0.06, 0.115) * grow, seed * 91 + i, num(v, "deep") * 0.85);
      puts.push(c.put);
      feet.push(c.foot);
    }
  }
  /* 岸线每隔几厘米一个点就够圆 */
  const shore = lot.rims(0, 0.05).map((l) => l.at.map((p): XZ => [p.x, p.z])),
    wet = floor(lot, seed, { bare: bareOf(v), low: 0.74, firm: true, dark: 0 }, -ragged * 0.5);
  const laid: Laid = {
    puts,
    feet: [...wet, ...feet],
    skirt: { spots },
    pools: [
      {
        beads: wet.map(({ x, z, rx }) => ({ x, z, r: rx })),
        shore,
        flow: 0,
        deep: num(v, "deep"),
        low: num(v, "low"),
        ragged,
        look: lookOf(v),
        seed,
      },
    ],
  };
  /* 自己的坐标里不知道地块的边在哪，挨着别的东西的地方也让开 */
  embank(
    v,
    { height: () => 0, inside: () => true, edge: (x, z) => (bar ? bar(x, z) : 9) },
    lot.rims(0, 0.04).map((l) => ({ at: l.at, ring: true })),
    seed,
    laid,
    grow,
  );
  return laid;
};

export default stream;
