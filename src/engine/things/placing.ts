import { rinsed } from "../kit/wear";
import { assetOf, valuesOf } from "./catalog";
import { drain } from "../motion/slices";
import type { Stroke } from "../paint/strokes";
import { lookOf, toSegment } from "../paint/strokes";
import { basinOf, layering, type Basin } from "../water/basin";
import { frayed } from "./fray";
import { courseOf, plotEdge, type Course } from "../water/course";
import { RIM } from "../water/basin";
import { bendRound, fine, gatesFor, homeOf, homesNear, offHomes, toDoor, type Home } from "./beside";
import { trimFringe } from "./feet";
import { lotOf, spun, type Lot } from "./lot";
import { breakOf, girthOf, giveWay, keepOf, layBroken, overOf, type Line } from "./meet";
import { nameAll } from "./parts";
import type { Placed } from "./things";
import type { Foot, Group, Pool, Put, Site, Values, World } from "./types";

/** 每一笔摆出来的结果都留着：没变的那几笔不用重算，也就不会重新长一遍 */
const shelf = new Map<string, Placed | undefined>();

/** 后来的橡皮和泥土有没有把 (x, z) 上的东西收走 */
const wiped = (later: Stroke[], x: number, z: number, room: number) =>
  later.some((s) =>
    s.points.some(
      (b, i) => toSegment(x, z, s.points[Math.max(0, i - 1)], b) <= s.r * (s.soft ? 0.8 : 1) + room,
    ),
  );

/** 一串圆擦掉了几个：剩下的断成几段，各成一片 */
const cut = (p: Pool, gone: (b: Pool["beads"][number]) => boolean): Pool[] => {
  const runs: number[][] = [[]];
  p.beads.forEach((b, i) => {
    if (gone(b)) runs.push([]);
    else runs[runs.length - 1].push(i);
  });
  return runs
    .filter((r) => r.length > 1)
    .map((r) => ({ ...p, beads: r.map((i) => p.beads[i]), high: p.high && r.map((i) => p.high![i]) }));
};
/** 湖擦掉一块：岸线照着橡皮退回去 */
const drained = (p: Pool, later: Stroke[]): Pool[] => {
  const beads = p.beads.filter((b) => !wiped(later, b.x, b.z, b.r * 0.4)),
    marks = later.map((s) => ({ r: s.r * (s.soft ? 0.8 : 1), points: s.points }));
  return beads.length ? [{ ...p, beads, wiped: marks }] : [];
};
const poolsOf = (list: Placed[], past: boolean) =>
  list.flatMap((p) => p.laid.pools?.filter((q) => !!q.past === past) ?? []);
/** 场上所有的水合成的图。没有水就是空的 */
export const waterIn = (list: Placed[], world: World, land: string) =>
  basinOf(poolsOf(list, false), world, land);
/** 溪水在草坡上接出去的那几段，另合一张。离得远，格子粗一点 */
export const pastIn = (list: Placed[], world: World, land: string) =>
  basinOf(poolsOf(list, true), world, land, 0.04);
type Wet = Pick<Basin, "at">;
const GONE = -99;
/** 会让位的石头不能待的地方。spare 是还要多留的空：几成石头自己的半径 */
type Keep = Foot & { spare: number };
/** 这一件不许石头挡着的：它自己的脚下、浮着的叶子、落水砸下来的那一片（从正面看得见水帘） */
const keepsOf = (p: Placed, basin: Wet): Keep[] => [
  ...p.laid.feet.filter((f) => !f.firm && !f.shy && f.clear !== 0).map((f) => ({ ...f, spare: 0.85 })),
  ...p.laid.puts.flatMap((q) => {
    const x = q.m.elements[12],
      z = q.m.elements[14];
    return q.room && basin.at(x, z) ? [{ x, z, rx: q.room, rz: q.room, spare: 0.75 }] : [];
  }),
  ...(p.laid.falls ?? []).map((f) => {
    const far = f.reach + f.half * 0.5;
    return {
      x: f.x + Math.sin(f.yaw) * far,
      z: f.z + Math.cos(f.yaw) * far,
      rx: f.half,
      rz: f.half,
      yaw: f.yaw,
      spare: 0.8,
    };
  }),
];
/** 摆在水里的：沉到河床上、浮在水面上。结果留着，水没变就还是同一份，不会重新长一遍 */
const soaked = new WeakMap<Placed, { drops: string; made: Placed }>();
const soak = (p: Placed, basin: Wet, world: World, others: Keep[]): Placed => {
  /* size 是石头的半径 */
  const taken = (x: number, z: number, size: number) =>
      others.some((f) => {
        const c = Math.cos(f.yaw ?? 0),
          s = Math.sin(f.yaw ?? 0),
          dx = x - f.x,
          dz = z - f.z,
          more = Math.max(0.07, size * f.spare);
        return Math.hypot((dx * c - dz * s) / (f.rx + more), (dx * s + dz * c) / (f.rz + more)) < 1;
      }),
    swims = (q: Put) =>
      (basin.at(q.m.elements[12], q.m.elements[14])?.d ?? -1) > q.m.getMaxScaleOnAxis() * 0.4,
    afloat = p.laid.puts.some((q) => q.wet === "float" && swims(q)),
    drop = (q: Put) => {
      const x = q.m.elements[12],
        z = q.m.elements[14];
      /* 圆石原来的半径是 0.3 米，见 assets/water/shore.ts */
      if (q.shy && taken(x, z, Math.hypot(...q.m.elements.slice(0, 3)) * 0.3)) return GONE;
      if (q.wet === "span") return 0;
      const s = basin.at(x, z);
      /* 浮着的有一片下了水，搁在岸上的那几片就不要了 */
      if (q.wet === "float" && afloat && !swims(q)) return GONE;
      return s ? Math.round(((q.wet === "float" ? s.level : s.bed) - world.height(x, z)) * 1000) / 1000 : 0;
    },
    drops = p.laid.puts.map(drop);
  if (drops.every((d) => !d)) return p;
  const key = drops.join(),
    old = soaked.get(p);
  if (old?.drops === key) return old.made;
  const made = {
    ...p,
    laid: {
      ...p.laid,
      puts: p.laid.puts.flatMap((q, i) => {
        if (drops[i] === GONE) return [];
        if (!drops[i]) return [q];
        const m = q.m.clone();
        m.elements[13] += drops[i];
        const wet = (basin.at(m.elements[12], m.elements[14])?.d ?? -1) > 0;
        return [wet && q.skin ? { ...q, m, skin: rinsed(q.skin) } : { ...q, m }];
      }),
      /* 让了位的石头，脚边的水圈也一起收掉 */
      feet: p.laid.feet.filter((f) => f.firm || !f.shy || !taken(f.x, f.z, f.rx / 0.95)),
    },
  };
  soaked.set(p, { drops: key, made });
  return made;
};

/** 不会把路面压掉的几类 */
const LETS = new Set<Group>(["path", "water", "fence", "plant", "vine"]);
const lineOf = (s: Stroke, kit: Values, course?: Course, lot?: Lot): Line | undefined => {
  const asset = s.tool === "thing" && s.thing ? assetOf(s.thing.id) : undefined;
  if (!asset) return undefined;
  /* 溪水接出去的那两头也算：路过那里一样要架桥 */
  const more = (l?: { x: number; z: number }[]) =>
    l?.filter((_, i) => i % 3 === 2).map((p): [number, number] => [p.x, p.z]) ?? [];
  const points = course
    ? [...more(course.head?.line).reverse(), ...s.points, ...more(course.tail?.line)]
    : s.points;
  return {
    asset,
    points,
    r: s.r,
    lot,
    ...girthOf(asset, s.r, () => valuesOf(asset, kit, s.thing!.own, lookOf(s.thing!.seed))),
  };
};
/** 溪水离墙根至少多远：自己最宽的时候，再加一条草 */
const strip = (r: number) => r * 1.2 + 0.3,
  /** 哪几类里有房子（小帐篷在院子那一类） */ HOMES = new Set<Group>(["build", "yard"]);
/** 湖让开房子：把房子四周当成橡皮擦掉的，草照样长回来 */
const shores = (lot: Lot, homes: Home[]): Stroke[] =>
  homes.flatMap((h) =>
    h.hulls
      .filter((q) => lot.deep(...lot.into(q.x, q.z)) > -Math.hypot(q.a, q.b) - 0.3)
      .map((q): Stroke => {
        const [least, most] = q.a < q.b ? [q.a, q.b] : [q.b, q.a],
          d = most - least,
          /* 长的那一头朝哪 */
          [ux, uz] = q.a < q.b ? [q.s, q.c] : [q.c, -q.s];
        return {
          tool: "eraser",
          r: least * 1.25 + 0.25,
          a: 1,
          points: [
            [q.x - ux * d, q.z - uz * d],
            [q.x + ux * d, q.z + uz * d],
          ],
        };
      }),
  );
/** 这一笔首尾相接、要铺满的话，铺哪一块。open 是还在画，先不铺 */
export const lotIn = (s: Stroke, kit: Values, world: World, open = false): Lot | undefined => {
  const asset = s.thing && assetOf(s.thing.id);
  if (!asset?.fills || open || s.points.length < 4) return undefined;
  const { yaw, own } = s.thing!,
    seed = lookOf(s.thing!.seed),
    whole = own?.whole ?? kit[`${asset.id}:whole`] ?? true;
  if (!whole) return undefined;
  return lotOf({ points: s.points, r: s.r, seed, yaw, turn: turnIn(s) }, world, asset.fills);
};
/** 画成一圈的整块转了多少度，记在它自己的数里 */
const turnIn = (s: Stroke) => (typeof s.thing?.own?.turn === "number" ? s.thing.own.turn : 0);
/** 单独摆一件，不管场上别的，也不存：光标上拿着的那一件，每挪一下都不一样 */
export const placeOne = (s: Stroke, kit: Values, world: World): Placed | undefined => {
  const asset = s.thing && assetOf(s.thing.id);
  if (!asset) return undefined;
  const { yaw, own } = s.thing!,
    seed = lookOf(s.thing!.seed),
    values = valuesOf(asset, kit, own, seed),
    laid = asset.lay({ points: s.points, r: s.r, yaw, seed }, values, world);
  return { id: asset.id, pieces: [...asset.pieces(values), ...(laid.own ?? [])], laid };
};
/** 照着笔画，把所有东西摆出来 */
export const placeAll = (...o: Parameters<typeof placing>) => drain(placing(...o));
/** 同上，每新摆一件停一下，好分到几帧里做 */
export function* placing(
  drawn: Stroke[],
  kit: Values,
  world: World,
  land: string,
  /** 碰到一起的要不要互相让 */ meet = true,
  /** 正拖着的是第几笔 */ held = -1,
  /** 正在画的是第几笔：首尾碰上了也等松手再铺 */ open = -1,
): Generator<void, Placed[]> {
  const lots = drawn.map((s, n) => lotIn(s, kit, world, n === open)),
    /* 转过的，别处看到的都是转好的样子 */
    seen = drawn.map((s) => (turnIn(s) ? { ...s, points: spun(s.points, turnIn(s)) } : s)),
    twins = new Map<string, number>(),
    /* 名字加种子就是它的身份：前面拿走一样，后面的不会跟着换身份 */
    ids = drawn.map((s) => {
      if (s.tool !== "thing" || !s.thing || !assetOf(s.thing.id)) return "";
      const name = `${s.thing.id}~${s.thing.seed}`,
        nth = twins.get(name) ?? 0;
      twins.set(name, nth + 1);
      return name + (nth ? "~" + nth : "");
    });
  /* 存得太多就扔掉最久没用的。整个清空的话，场上每一件都得重摆一遍，会顿一下 */
  if (shelf.size > 900)
    for (const k of shelf.keys()) {
      if (shelf.size <= 600) break;
      shelf.delete(k);
    }
  let strokes = seen,
    tidy: (ReturnType<typeof frayed> | undefined)[] = [],
    courses: ({ block: { x: number; z: number; r: number }[]; course?: Course } | undefined)[] = [],
    lines: (Line | undefined)[] = [],
    all: Line[] = [];
  const homes = new Map<number, Home>(),
    around: Site["around"][] = [],
    /** 绕过房子以后的溪水；长屋开了哪几间门 */ bent = new Map<number, [number, number][]>(),
    ways = new Map<number, [number, number][]>();
  /** 摆第 n 笔。gates 是长屋的哪几间要开门 */
  const stand = function* (n: number, gates?: [number, number][]): Generator<void, Placed | undefined> {
    const s = strokes[n],
      id = ids[n];
    if (!id || !s.thing) return undefined;
    const asset = assetOf(s.thing.id)!,
      values = valuesOf(asset, kit, s.thing.own, lookOf(s.thing.seed)),
      /* 橡皮只擦画出来的线：路、篱笆、溪水，擦到哪少到哪。整件的要用“拿走”，免得轻轻一划房子没了 */
      later =
        asset.place === "line" && asset.group !== "build"
          ? [
              ...strokes
                .slice(n + 1)
                .filter((q) => q.tool === "eraser" || (q.tool === "soil" && asset.group === "path")),
              ...(asset.id === "stream" && lots[n] ? shores(lots[n], [...homes.values()]) : []),
            ]
          : [],
      me = lines[n],
      broken = me && breakOf(me, all, me.half ? homesNear([...homes.values()], me.points, 1.2) : []),
      stop = keepOf(n, lines, !!broken),
      key =
        id +
        JSON.stringify([
          values,
          s.points,
          s.r,
          s.thing,
          land,
          later.map((q) => [q.r, q.points]),
          broken && [broken.gaps, broken.cuts, broken.holes],
          asset.id === "stream" && world.plot ? (courses[n]?.block ?? "held") : 0,
          n === open && !!(asset.fills || asset.aim || asset.rigid),
          stop?.key,
          around[n]?.key,
          gates,
        ]),
      old = shelf.get(key);
    if (shelf.has(key)) {
      shelf.delete(key);
      shelf.set(key, old);
      return old;
    }
    yield;
    shelf.set(key, undefined);
    const { yaw, seed } = s.thing,
      site: Site = {
        points: lots[n] ? drawn[n].points : s.points,
        r: s.r,
        yaw,
        seed: lookOf(seed),
        held: !courses[n],
        busy: courses[n]?.block,
        fray: tidy[n]?.fray,
        open: !lots[n],
        draft: n === open || undefined,
        way: typeof s.thing.own?.way === "number" ? s.thing.own.way : undefined,
        turn: lots[n] ? turnIn(drawn[n]) : 0,
        keep: stop?.keep,
        around: around[n],
        gates,
      },
      /* 铺不到的地方就当是地块外面，块块都会自己避开 */
      ground =
        stop && !lots[n]
          ? { ...world, inside: (x: number, z: number) => world.inside(x, z) && stop.keep(x, z) > 0 }
          : world,
      whole = broken ? layBroken(asset, site, broken, values, kit, ground) : undefined,
      laid = whole?.laid ?? asset.lay(site, values, ground),
      pieces = whole?.pieces ?? [...asset.pieces(values), ...(laid.own ?? [])];
    if (asset.rigid) nameAll(laid.puts, pieces);
    laid.puts = laid.puts.filter(
      (p) => !pieces[p.piece].rooted || world.inside(p.m.elements[12], p.m.elements[14]),
    );
    /* 有几样路是整段一块的，自己切不齐：正中落到别人那边的就不铺 */
    if (stop && !lots[n])
      laid.puts = laid.puts.filter((p) => stop.keep(p.m.elements[12], p.m.elements[14]) > -0.005);
    if (stop && !lots[n]) {
      laid.feet = laid.feet.filter((f) => stop.keep(f.x, f.z) > (stop.wet ? Math.max(f.rx, f.rz) : 0));
      laid.fringe = trimFringe(laid, (x, z) => stop.keep(x, z) > 0);
    }
    if (later.length) {
      {
        const kept = laid.puts.filter((p) => !wiped(later, p.m.elements[12], p.m.elements[14], 0));
        laid.pools = laid.pools?.flatMap((p) =>
          p.shore ? drained(p, later) : cut(p, (b) => wiped(later, b.x, b.z, b.r * 0.5)),
        );
        laid.falls = laid.falls?.filter((f) => !wiped(later, f.x, f.z, 0));
        laid.spills = laid.spills?.filter((f) => !wiped(later, f.x, f.z, 0));
        if (!kept.length && !laid.pools?.length) return undefined;
        laid.puts = kept;
        laid.feet = laid.feet.filter((f) => !wiped(later, f.x, f.z, 0));
        laid.fringe = trimFringe(laid, (x, z) => !wiped(later, x, z, 0));
        laid.blocks = laid.blocks?.filter((f) => !wiped(later, f.x, f.z, 0));
        laid.lamps = laid.lamps?.filter((f) => !wiped(later, f.x, f.z, 0));
      }
    }
    const made = { id, asset: asset.id, pieces, laid };
    shelf.set(key, made);
    return made;
  };
  /* 房子先摆：墙、溪水、路都要照着它让 */
  if (meet)
    for (const [n, s] of seen.entries()) {
      if (!ids[n] || !HOMES.has(assetOf(s.thing!.id)!.group)) continue;
      const p = yield* stand(n),
        home = p && homeOf(p.laid.feet);
      if (home) homes.set(n, home);
    }
  if (homes.size) {
    const list = [...homes.values()],
      isRoad = (n: number) =>
        !!ids[n] && !lots[n] && seen[n].points.length > 1 && assetOf(seen[n].thing!.id)!.group === "path",
      roads = seen.map((s, n) => (isRoad(n) ? s.points : undefined));
    /* 路通到哪间长屋，哪间就开门；门开好了，路的尽头再挪过去 */
    for (const [n, home] of homes) {
      if (assetOf(seen[n].thing!.id)!.place !== "line") continue;
      const near = roads.map((l) => !!l && homesNear([home], l, 0.6).length > 0),
        gates = new Map(
          roads.flatMap((l, i) => (l && near[i] ? gatesFor(l, home) : [])).map((g) => [g.join(), g]),
        );
      if (!gates.size) continue;
      const p = yield* stand(n, [...gates.values()]),
        opened = p && homeOf(p.laid.feet);
      if (!opened) continue;
      ways.set(n, [...gates.values()]);
      roads.forEach((l, i) => {
        if (l && near[i]) roads[i] = toDoor(l, opened);
      });
      homes.set(n, opened);
    }
    strokes = seen.map((s, n) => (roads[n] && roads[n] !== s.points ? { ...s, points: roads[n] } : s));
    /* 溪水从房子边上绕过去 */
    seen.forEach((s, n) => {
      if (!ids[n] || s.thing!.id !== "stream" || lots[n] || s.points.length < 2) return;
      const room = strip(s.r),
        l = fine(s.points, 0.08),
        near = homesNear(list, l, room).filter((h) => l.some((p) => offHomes([h], ...p) < room)),
        bend = (l: [number, number][]) => bendRound(l, near, room, world.edge ?? (() => 9), RIM + s.r * 0.75);
      if (!near.length) return;
      around[n] = { key: near.map((h) => h.key).join("|"), bend };
      bent.set(n, bend(l));
    });
  }
  /* 路快到地块边上就提前收尾，后面一律照收过的来：架桥、让位都得按它真的铺到哪算 */
  tidy = strokes.map((s, n) =>
    s.thing && s.points.length > 1 && !lots[n] ? frayed(s.thing.id, s.points, s.r, world) : undefined,
  );
  strokes = strokes.map((s, n) => (tidy[n]?.fray.length ? { ...s, points: tidy[n]!.points } : s));
  /* 草坡上，溪水从地块边上接着往外流，绕开外面摆着的大件 */
  const busy = world.plot
    ? strokes.flatMap((s, n) => {
        const [x, z] = s.points[0] ?? [0, 0];
        return n !== held && s.thing && s.points.length === 1 && s.r > 0.3 && plotEdge(x, z).d < 0.3
          ? [{ x, z, r: s.r * 0.85 }]
          : [];
      })
    : [];
  courses = strokes.map((s, n) => {
    if (n === held || s.thing?.id !== "stream" || !world.plot || lots[n]) return undefined;
    const site = { points: s.points, r: s.r, yaw: 0, seed: lookOf(s.thing.seed), around: around[n] },
      plain = courseOf(site, world);
    if (!plain) return undefined;
    /* 那一头擦掉了，就不从那里接 */
    const later = strokes.slice(n + 1).filter((q) => q.tool === "eraser"),
      ends = [plain.head && s.points[0], plain.tail && s.points[s.points.length - 1]];
    if (ends.some((p) => p && wiped(later, p[0], p[1], 0.1))) return undefined;
    /* 只有挡在路上的才算数：别处的房子挪来挪去，溪水不跟着变 */
    const near = [plain.head, plain.tail].flatMap((a) => a?.line ?? []),
      block = busy.filter((b) => near.some((p) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + p.r + 0.3));
    return { block, course: block.length ? courseOf(site, world, block) : plain };
  });
  if (meet)
    lines = strokes.map((s, n) =>
      lineOf(bent.has(n) ? { ...s, points: bent.get(n)! } : s, kit, courses[n]?.course, lots[n]),
    );
  all = lines.filter((l) => !!l);
  const out: Placed[] = [],
    /** 第几笔摆出了哪一件 */ from: number[] = [];
  for (let n = 0; n < strokes.length; n++) {
    const p = yield* stand(n, ways.get(n));
    if (!p) continue;
    out.push(p);
    from.push(n);
  }
  if (!world.plot) keepAshore(out, from, seen, world);
  if (meet && all.some((l) => l.asset.group === "path" || l.lot)) {
    /* 压得住路的：石头、树、房子这些有脚印的 */
    const solid = out.flatMap((p, i) => {
      const g = lines[from[i]]?.asset.group;
      return g && !LETS.has(g) ? p.laid.feet.filter((f) => f.clear !== 0 && !f.shy && !f.over) : [];
    });
    out.forEach((p, i) => {
      const me = lines[from[i]];
      if (me?.asset.group !== "path" && !(me?.lot && me.asset.group === "plant")) return;
      out[i] = giveWay(p, overOf(from[i], lines), solid);
    });
  }
  yield;
  yield* layering(poolsOf(out, false), world, land);
  const near = waterIn(out, world, land);
  if (!near) return out;
  yield;
  const past = pastIn(out, world, land),
    basin: Wet = past ? { at: (x, z) => near.at(x, z) ?? past.at(x, z) } : near;
  const solid = out.map((p) => keepsOf(p, basin));
  return out.map((p, i) =>
    soak(
      p,
      basin,
      world,
      solid.flatMap((l, k) => (k === i ? [] : l)),
    ),
  );
}
/**
 * 小块上只摆得下小块里的。在草坡上摆得远的，收成小块时先不摆，铺开了再长回来，笔画一直留着。
 * 整件的看站没站住：正中在外面，或者大半只脚悬空，就整件收起来；沿线画的，外面那一截收起来
 */
const keepAshore = (out: Placed[], from: number[], drawn: Stroke[], world: World) => {
  const edge = world.edge,
    away = (i: number) => {
      out.splice(i, 1);
      from.splice(i, 1);
    };
  if (!edge) return;
  for (let i = out.length - 1; i >= 0; i--) {
    /* 一笔全画在外面的：水塘、路会自己往里挤，挤进来的那一点也不要 */
    if (drawn[from[i]].points.every(([x, z]) => edge(x, z) < -0.1)) {
      away(i);
      continue;
    }
    const p = out[i],
      { laid } = p,
      asset = assetOf(p.asset!)!,
      feet = laid.feet.filter((f) => f.clear !== 0),
      whole = asset.place === "point" || asset.group === "build";
    /* 大多数东西离边远着呢，一眼就看完 */
    if (feet.length && feet.every((f) => edge(f.x, f.z) > Math.max(f.rx, f.rz)) && whole) continue;
    if (whole) {
      const at = feet.length
        ? feet.flatMap((f) => {
            const c = Math.cos(f.yaw ?? 0),
              s = Math.sin(f.yaw ?? 0),
              w = f.rx * f.rz;
            return [
              [0, 0],
              [0.7, 0.7],
              [0.7, -0.7],
              [-0.7, 0.7],
              [-0.7, -0.7],
            ].map(([u, v]) => ({
              w,
              d: edge(f.x + u * f.rx * c + v * f.rz * s, f.z - u * f.rx * s + v * f.rz * c),
            }));
          })
        : laid.puts.slice(0, 1).map((q) => ({ w: 1, d: edge(q.m.elements[12], q.m.elements[14]) }));
      const all = at.reduce((n, q) => n + q.w, 0),
        off = at.reduce((n, q) => n + (q.d < -0.02 ? q.w : 0), 0);
      if (off > all * 0.42) away(i);
      continue;
    }
    if (laid.pools) continue;
    const on = (x: number, z: number) => edge(x, z) > -0.08,
      puts = laid.puts.filter((q) => on(q.m.elements[12], q.m.elements[14]));
    if (puts.length === laid.puts.length) continue;
    if (!puts.length) away(i);
    else
      out[i] = {
        ...p,
        laid: {
          ...laid,
          puts,
          feet: laid.feet.filter((f) => on(f.x, f.z)),
          fringe: trimFringe(laid, on),
          blocks: laid.blocks?.filter((f) => on(f.x, f.z)),
          lamps: laid.lamps?.filter((f) => on(f.x, f.z)),
        },
      };
  }
};
export const feetOf = (list: Placed[]): Foot[] =>
  list.flatMap((p) => {
    let l = soles.get(p.laid.feet);
    if (!l)
      soles.set(
        p.laid.feet,
        (l = p.laid.feet.map((f) => {
          /* 要传给后台、还要拿来比有没有变，去掉算出来的零头 */
          const r = (v: number) => Math.round(v * 1000) / 1000,
            through = f.firm || assetOf(p.asset ?? "")?.group === "path";
          return {
            ...f,
            ...(through ? { through } : {}),
            x: r(f.x),
            z: r(f.z),
            rx: r(f.rx),
            rz: r(f.rz),
            yaw: r(f.yaw ?? 0),
          };
        })),
      );
    return l;
  });
/** 没动过的东西，每次给出来的还是同一只脚：几千只里找哪几只变了，一眼就认得出 */
const soles = new WeakMap<Foot[], Foot[]>();
