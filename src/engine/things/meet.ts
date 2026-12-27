/**
 * 东西碰到一起会怎样，不用人去收拾：
 *   路穿过墙、篱笆，那一段自己让开，装上一道门；
 *   墙从溪水上过，底下留一个矮拱水洞；栅栏架过去，木桩和绿篱断开；
 *   墙、篱笆挨着房子怎么让、溪水怎么绕、长屋哪一间开门，在 beside.ts；
 *   路遇到溪水，断成两截，中间架一座桥；
 *   两条路交叉，后画的在上面；路铺到石头、房子脚下，压着的那几块就不铺了；
 *   路通到铺满的一整片（广场、平台）就停在边上，两边正好接上；田让路，广场和田都让水。
 */
import { assetOf, valuesOf } from "./catalog";
import { toSegment } from "../paint/strokes";
import { fine, offHomes, shutBy, type Home } from "./beside";
import { treads, trimFringe } from "./feet";
import type { Lot } from "./lot";
import type { Placed } from "./things";
import type { Asset, Foot, Hole, Laid, Piece, Site, Values, World } from "./types";

type Pt = [x: number, z: number];
export type Line = {
  asset: Asset;
  points: Pt[];
  r: number;
  /** 首尾相接、里面铺满了的 */ lot?: Lot;
  /** 墙和篱笆：半个墙厚；断开的那一头还会再伸出去多少（塔、绿篱的圆头）。米 */ half?: number;
  end?: number;
};
/** 断开的一处：从 a 到 b */
type Gap = { a: Pt; b: Pt };

/** 墙上开的门用哪一种，比路宽出多少 */
type Door = {
  id: string;
  room: number;
  more?: Values;
  /** 门的这个数跟着墙的那个数 */ same?: Record<string, string>;
  /** 垒起来的墙：不用重砌，只把门洞里的那些拿掉，别处一块不动 */ carve?: boolean;
  /** 墙画粗了，门也跟着放大 */ grows?: boolean;
  /** 从水上过：vault 底下留水洞，over 横木搭过去。不写就断开 */ water?: "vault" | "over";
};
const DOORS: Record<string, Door> = {
  /* 门洞两边各有一圈拱石和一座塔，塔的外沿离门洞边约 0.8 米；墙再往塔里插 0.1 米 */
  "city-wall": { id: "city-gate", room: 1.4, same: { wall: "tall" }, grows: true, water: "vault" },
  "stone-wall": { id: "stone-arch", room: 0.32, more: { wing: 0 }, carve: true, water: "vault" },
  "brick-wall": { id: "stone-arch", room: 0.32, more: { wing: 0 }, carve: true, water: "vault" },
  "picket-fence": { id: "gate", room: 0.12, more: { open: 78 }, water: "over" },
  "stake-fence": { id: "gate", room: 0.12, more: { open: 78 } },
  "rail-fence": { id: "gate", room: 0.12, more: { open: 78 }, water: "over" },
  hedge: { id: "flower-arch", room: 0.3 },
  /* 铁围栏的门：石头门柱，上半截透空，漆成和围栏一样的颜色 */
  "iron-fence": {
    id: "gate",
    room: 0.14,
    more: { open: 78, stand: "stone", build: "open", planks: 6 },
    same: { door: "iron" },
    water: "over",
  },
  "bamboo-fence": {
    id: "gate",
    room: 0.12,
    more: { open: 78, build: "slats", top: "flat", over: "beam" },
    same: { door: "cane", wood: "cane" },
    water: "over",
  },
  "wattle-fence": { id: "gate", room: 0.12, more: { open: 78, build: "slats" } },
  /* 木格屏高，配花藤拱门；漆、花都跟着它 */
  "lattice-screen": {
    id: "flower-arch",
    room: 0.3,
    same: { paint: "paint", petal: "petal", flower: "flower", leaf: "leaf" },
  },
  /* 这两样自己两头就有桩子、有墩子，路口空着就好看 */
  "rope-fence": { id: "", room: 0.12 },
  balustrade: { id: "", room: 0.1 },
};
/** 这样东西摆下去，自己还可能冒出来哪几样：墙开了门，路过水搭了桥 */
export const mayAdd = (id: string) =>
  [DOORS[id]?.id, ...(assetOf(id)?.group === "path" ? [BRIDGES[id] ?? "stone-bridge"] : [])].filter(
    (n) => !!n,
  ) as string[];
/** 哪种路配哪种桥 */
const BRIDGES: Record<string, string> = {
  "board-path": "plank-bridge",
  "log-path": "plank-bridge",
  "curb-stones": "arch-bridge",
  gravel: "arch-bridge",
  "stepping-stones": "ford-stones",
};
/** 路在离岸多远的地方就停，桥头落脚的石头才不会和路面叠在一起，米 */
const LEAD = 0.16;
/** 门放大几倍 */
const growth = (door: Door, asset: Asset, r: number) => {
  const t = r / (asset.full ?? asset.span);
  if (door.grows) return Math.min(2, Math.max(0.55, t));
  /* 篱笆矮了，小木门跟着矮。画得和原来一样大的，门也是原大；石头拱门、花拱门不缩，人要走得过去 */
  if (door.id !== "gate" || t >= 0.9) return 1;
  return t <= 0.75 ? Math.max(0.5, t) : t + ((t - 0.75) / 0.15) * 0.1;
};
const isBridge = (id: string) => /bridge|ford/.test(id);
/** 门洞离房子这么近就不砌拱门，只空着：不然拱门会嵌进门脸里，米 */
const CLEAR = 0.6;
/** 水再宽就不管了，墙照旧立在水里，米 */
const BROAD = 4.6;
/** 墙和篱笆有多厚 */
export const girthOf = (asset: Asset, r: number, values: () => Values): Pick<Line, "half" | "end"> => {
  if (!DOORS[asset.id]) return {};
  const v = values(),
    s = r / (asset.full ?? asset.span),
    n = (k: string) => ((v[k] as number) / 2) * s;
  /* 绿篱的头是圆的，会再往前鼓出半个厚 */
  if (asset.id === "hedge") return { half: r * (v.wide as number), end: r * (v.wide as number) * 0.9 };
  if (asset.id === "city-wall") return { half: n("thick"), end: n("tower") };
  return { half: DOORS[asset.id].carve ? n("thick") : 0.05 * s };
};

const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  span = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  cm = (p: Pt): Pt => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
/** (x, z) 离一串线多远 */
const away = (p: Pt, line: Pt[]) => {
  let m = Infinity;
  for (let i = 0; i < line.length; i++)
    m = Math.min(m, toSegment(p[0], p[1], line[Math.max(0, i - 1)], line[i]));
  return m;
};
/** (x, z) 离这一笔占着的地方还有多远，在里面是负的。铺满的算到外沿，线算到两边 */
const offOf = (l: Line, x: number, z: number) =>
  l.lot ? -l.lot.deep(...l.lot.into(x, z)) : away([x, z], l.points) - l.r;
/** 沿着笔迹走，把 hit 的地方断开。断口太长的不算（那是并排走，不是穿过去） */
const split = (points: Pt[], hit: (p: Pt) => boolean, longest: number) => {
  const list = fine(points, 0.03),
    runs: Pt[][] = [],
    gaps: Gap[] = [];
  let run: Pt[] = [],
    from = -1;
  list.forEach((p, i) => {
    if (hit(p)) {
      if (from < 0) from = i;
      return;
    }
    if (from >= 0) {
      const a = list[Math.max(0, from - 1)],
        lost = list.slice(from, i);
      from = -1;
      /* 并排走的一长段：当作没碰上 */
      if (span(a, p) > longest) run.push(...lost);
      else if (run.length) {
        runs.push(run);
        gaps.push({ a, b: p });
        run = [];
      }
    }
    run.push(p);
  });
  if (run.length) runs.push(run);
  /* 中间插的点只用来找断口。留下的还是笔迹上原来那几个，断口以外才会和没断时一模一样 */
  const real = new Set(points);
  return { runs: runs.map((l) => l.filter((p, i) => !i || i === l.length - 1 || real.has(p))), gaps };
};
/** 两道线有没有真的交叉。只是挨近、还没穿过去的不算，不然路画到墙边时门会一惊一乍地变 */
const crosses = (p: Pt[], q: Pt[]) => {
  const side = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 1; i < p.length; i++)
    for (let j = 1; j < q.length; j++) {
      const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]];
      if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true;
    }
  return false;
};
const lengthOf = (run: Pt[]) => run.reduce((s, p, i) => (i ? s + span(run[i - 1], p) : 0), 0);

/** 这一笔要怎么断。没有碰上什么就是空的。结果只看断口，路画得再长，没碰到的墙也不用重摆 */
export type Break = {
  runs: Pt[][];
  gaps: (Gap & { put?: string; wide: number; /** 栅栏从水上架过去 */ over?: boolean })[];
  /** 本来是首尾相接的一圈：断开以后没有哪一头是真的头 */ ring?: boolean;
  /** 就空着、什么也不装的几段：糊着门脸、堵着门、一头伸进水里 */ cuts?: Gap[];
  /** 墙底下的水洞 */ holes?: Hole[];
  /** 见 Site.gone */ gone?: Site["gone"];
};
/** 除了开门，墙和篱笆还要让房子、过水。runs 是开完门剩下的几段 */
const yields = (me: Line, runs: Pt[][], gates: Gap[], all: Line[], homes: Home[], door: Door) => {
  const { half = 0.05, end = 0 } = me,
    shut = homes.length ? shutBy(homes, half) : undefined,
    streams = all.filter(
      (l) =>
        l.asset.id === "stream" &&
        l.points.length > 1 &&
        /* 正画着、笔尖还在水里的也算，不然水里会先冒出几块石头再收走 */
        (crosses(l.lot ? [...l.points, l.points[0]] : l.points, me.points) ||
          [me.points[0], me.points[me.points.length - 1]].some((p) => offOf(l, ...p) < 0)),
    );
  if (!shut && !streams.length) return undefined;
  /* 溪水忽宽忽窄，照宽的地方算 */
  const wet = ([x, z]: Pt) => streams.some((l) => offOf(l, x, z) < (l.lot ? 0 : l.r * 0.12)),
    doors = gates.flatMap((g) => (wet(mid(g.a, g.b)) ? [] : [g.a, g.b])),
    out = {
      runs: [] as Pt[][],
      gaps: [] as Break["gaps"],
      cuts: [] as Gap[],
      holes: [] as Hole[],
      stubs: [] as Gap[],
    };
  for (const run of runs) {
    const real = new Set(run),
      l = fine(run, 0.03),
      last = l.length - 1,
      /* 每一点是什么：0 照砌，1 在水上，2 挨着房子、不砌，3 藏在房子里头 */
      kinds = l.map((p, i): number => {
        const [a, b] = [l[Math.max(0, i - 2)], l[Math.min(last, i + 2)]],
          d = span(a, b) || 1;
        if (shut?.(p[0], p[1], (b[0] - a[0]) / d, (b[1] - a[1]) / d)) return 2;
        return wet(p) ? 1 : shut && offHomes(homes, ...p) < -half ? 3 : 0;
      }),
      long = (q: { from: number; to: number }) => span(l[q.from], l[q.to]);
    let parts = runsOf(kinds);
    parts.forEach((q, i) => {
      const [a, b] = [parts[i - 1]?.kind, parts[i + 1]?.kind],
        /* 门脸和门口之间、墙的尽头和房子之间剩的一小截，也不要 */
        stub =
          a === 2 && b === 2
            ? Math.max(0.3, half * 3)
            : (a === 2 && b === 3) || (a === 3 && b === 2)
              ? 0.8
              : (a === 2 && b === undefined) || (a === undefined && b === 2)
                ? 0.4
                : 0;
      if ((!q.kind && long(q) < stub) || (q.kind === 1 && long(q) > BROAD))
        kinds.fill(q.kind ? 0 : 4, q.from, q.to + 1);
    });
    for (const q of runsOf(kinds)) if (q.kind === 4) out.stubs.push({ a: l[q.from], b: l[q.to] });
    parts = runsOf(kinds.map((k) => (k === 4 ? 2 : k === 3 ? 0 : k)));
    let now: Pt[] = [];
    const close = () => {
      if (now.length > 1) out.runs.push(now);
      now = [];
    };
    parts.forEach((q, i) => {
      const [a, b] = [l[Math.max(0, q.from - 1)], l[Math.min(last, q.to + 1)]],
        /* 那一头接着岸，或者接着一道开在岸上的门 */
        dry = (k: number, end: Pt) =>
          parts[k] ? !parts[k].kind : door.water === "vault" && doors.some((g) => span(g, end) < 0.05);
      if (!q.kind) {
        /* 中间补的点只留断口上的那一个，别处还是笔迹上原来那几个 */
        for (let k = q.from; k <= q.to; k++)
          if (real.has(l[k]) || (k === q.from && !now.length)) now.push(l[k]);
        if (parts[i + 1]?.kind) now.push(l[q.to]);
        return;
      }
      if (q.kind === 1 && dry(i - 1, a) && dry(i + 1, b)) {
        const d = span(a, b) || 1,
          m = mid(a, b);
        if (door.water === "vault") {
          out.holes.push({ x: m[0], z: m[1], tx: (b[0] - a[0]) / d, tz: (b[1] - a[1]) / d, half: d / 2 });
          return;
        }
        close();
        out.gaps.push({ a: cm(a), b: cm(b), wide: d, over: door.water === "over" && d < me.r * 9 });
        return;
      }
      close();
      out.cuts.push({ a: cm(a), b: cm(b) });
    });
    close();
  }
  if (!out.gaps.length && !out.cuts.length && !out.holes.length) return undefined;
  /* 夹在两处断口之间、整截藏在屋里的不要：太短的一段会自己接长，又从墙里钻出来 */
  if (shut) out.runs = out.runs.filter((r) => r.some((p) => offHomes(homes, ...p) > 0));
  /* 断开的那一头还要立塔、长出圆头的，先往回让出那么多 */
  if (end)
    out.runs = out.runs.flatMap((r) => {
      const at = (p: Pt) => out.cuts.some((c) => span(c.a, p) < 0.05 || span(c.b, p) < 0.05);
      let q = r;
      if (at(q[0])) q = shorter(q, end);
      if (q.length > 1 && at(q[q.length - 1])) q = shorter([...q].reverse(), end).reverse();
      return q.length > 1 ? [q] : [];
    });
  for (const h of out.holes)
    for (const k of ["x", "z", "tx", "tz", "half"] as const) h[k] = Math.round(h[k] * 1000) / 1000;
  /* 整道照砌再裁的那几种：哪里不要，砌的时候一块块问 */
  const over = (x: number, z: number) =>
    out.stubs.some((c) => away([x, z], [c.a, c.b]) < half * 0.8) ||
    (wet([x, z]) &&
      out.cuts.some((c) => away([x, z], [c.a, c.b]) < half + 0.05) &&
      !out.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.half + 0.1));
  return {
    ...out,
    gone: (x: number, z: number, tx: number, tz: number) => !!shut?.(x, z, tx, tz) || over(x, z),
  };
};
/** 一串数里，挨着的一样的归成一段 */
const runsOf = (l: number[]) => {
  const out: { kind: number; from: number; to: number }[] = [];
  l.forEach((kind, i) => {
    const was = out[out.length - 1];
    if (was?.kind === kind) was.to = i;
    else out.push({ kind, from: i, to: i });
  });
  return out;
};
/** 从头上去掉 d 米 */
const shorter = (l: Pt[], d: number): Pt[] => {
  let left = d;
  for (let i = 1; i < l.length; i++) {
    const s = span(l[i - 1], l[i]);
    if (s > left) {
      const t = left / s;
      return [
        [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t],
        ...l.slice(i),
      ];
    }
    left -= s;
  }
  return [];
};
export const breakOf = (me: Line, all: Line[], homes: Home[] = []): Break | undefined => {
  if (me.points.length < 2) return undefined;
  const kind = me.asset.group,
    door = DOORS[me.asset.id];
  if (door) {
    const paths = all.filter(
      /* 铺满的一整片不算“穿过去”：墙就立在它上面，不开门 */
      (l) => l.asset.group === "path" && !l.lot && l.points.length > 1 && crosses(l.points, me.points),
    );
    const spare = door.room * growth(door, me.asset, me.r),
      reach = (l: Line) => l.r + spare / 2,
      { runs: whole, gaps } = paths.length
        ? split(
            me.points,
            (p) => paths.some((l) => away(p, l.points) < reach(l)),
            Math.max(...paths.map(reach)) * 5,
          )
        : { runs: [me.points], gaps: [] },
      more = yields(me, whole, gaps, all, homes, door);
    if (!paths.length && !more) return undefined;
    const runs = more?.runs ?? whole;
    /* 围成一圈的墙：起笔和收笔本来接着，断开以后把这两段重新连成一段，不然接头那里会立两座塔 */
    const ring =
      runs.length > 1 &&
      lengthOf(me.points) > 1.1 &&
      span(me.points[0], me.points[me.points.length - 1]) < Math.min(0.34, Math.max(0.2, me.r * 1.3));
    if (ring) runs[0] = [...runs.pop()!, ...runs[0]];
    /* 离房子太近的门洞就空着 */
    const tight = (g: Gap) =>
      offHomes(homes, ...mid(g.a, g.b)) < CLEAR || [g.a, g.b].some((p) => offHomes(homes, ...p) < CLEAR / 2);
    return gaps.length || more
      ? {
          runs,
          ring,
          gaps: [
            ...gaps.map((g) => ({
              a: cm(g.a),
              b: cm(g.b),
              put: homes.length && tight(g) ? undefined : door.id,
              wide: span(g.a, g.b) - spare,
            })),
            ...(more?.gaps ?? []),
          ],
          cuts: more?.cuts,
          holes: more?.holes,
          gone: more?.gone,
        }
      : undefined;
  }
  if (kind === "path" && !me.lot) {
    const streams = all.filter(
      (l) =>
        l.asset.id === "stream" &&
        l.points.length > 1 &&
        crosses(l.lot ? [...l.points, l.points[0]] : l.points, me.points),
    );
    if (!streams.length) return undefined;
    const wet = (p: Pt) =>
        streams.some((l) => (l.lot ? offOf(l, ...p) : away(p, l.points) - l.r * 1.05) < 0.06 + LEAD),
      /* 已经画过了河心，只差一点上岸：替他补到岸上，桥才架得起来 */
      ashore = (l: Pt[]) => {
        const [a, b] = l.slice(-2),
          long = span(a, b) || 1;
        for (let far = 0.04; far < 0.9 && wet(b); far += 0.04) {
          const p: Pt = [b[0] + ((b[0] - a[0]) / long) * far, b[1] + ((b[1] - a[1]) / long) * far];
          if (!wet(p)) return [...l, p];
        }
        return l;
      },
      { runs, gaps } = split(
        ashore([...ashore(me.points)].reverse()).reverse(),
        wet,
        /* 湖比溪水宽，桥长一点也架；再宽的，路就停在两边的岸上，见 keepOf */
        Math.max(...streams.map((l) => (l.lot ? 4.4 : l.r * 7 + 0.4))),
      );
    if (!gaps.length) return undefined;
    const mine = all.filter((l) => isBridge(l.asset.id));
    return {
      runs,
      gaps: gaps.map((g) => {
        const m = mid(g.a, g.b),
          /* 已经有人摆了桥，就不再架一座 */
          has = mine.some((l) => away(m, l.points) < 0.45);
        return {
          a: cm(g.a),
          b: cm(g.b),
          put: has ? undefined : (BRIDGES[me.asset.id] ?? "stone-bridge"),
          wide: me.r,
        };
      }),
    };
  }
  return undefined;
};

/** 断成几段来摆，断口上装门、架桥，再合成一件 */
export const layBroken = (
  asset: Asset,
  site: Site,
  b: Break,
  values: Values,
  kit: Values,
  world: World,
): { laid: Laid; pieces: Piece[] } => {
  const pieces = asset.pieces(values),
    base = pieces.length,
    out: Laid = { puts: [], feet: [], blocks: [], lamps: [], pools: [], falls: [], fringe: [] },
    /** from 以后的编号是它自己的零件 */
    take = (l: Laid, shared: number, extra: Piece[]) => {
      const own = pieces.length - shared;
      pieces.push(...extra);
      for (const p of l.puts) out.puts.push({ ...p, piece: p.piece < shared ? p.piece : p.piece + own });
      out.feet.push(...l.feet);
      for (const f of l.fringe ?? []) {
        /* 自己断成的几截合在一起说 */
        const [first] = out.fringe!;
        if (!first) out.fringe!.push({ ...f });
        else
          for (const k of ["around", "gaps", "posts", "spots"] as const)
            if (f[k]) (first[k] as unknown[]) = [...(first[k] ?? []), ...f[k]];
      }
      for (const k of ["blocks", "lamps", "pools", "falls"] as const)
        (out[k] as unknown[]).push(...(l[k] ?? []));
    };
  const carved = DOORS[asset.id]?.carve,
    { holes = [], gone } = b,
    /** 接着一道门，不是空着断开的 */
    joins = (p: Pt) => b.gaps.some((g) => g.put && (span(g.a, p) < 0.05 || span(g.b, p) < 0.05));
  if (carved) {
    /* 整道墙照原样摆，只把门洞里的那些拿掉：别处的石头一块不动，也就不会重砌一遍 */
    const doors = b.gaps.map((g) => ({
        a: { x: g.a[0], z: g.a[1] },
        b: { x: g.b[0], z: g.b[1] },
        bare: !g.put,
      })),
      l = asset.lay({ ...site, holes, gone, doors }, { ...values }, world),
      inside = (x: number, z: number) =>
        b.gaps.some(({ a, b: c }) => {
          const dx = c[0] - a[0],
            dz = c[1] - a[1],
            long = Math.hypot(dx, dz) || 1,
            t = ((x - a[0]) * dx + (z - a[1]) * dz) / long;
          return t > 0 && t < long && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / long < 0.4;
        });
    l.puts = l.puts.filter((q) => q.fitted || !inside(q.m.elements[12], q.m.elements[14]));
    for (const k of ["feet", "blocks", "lamps"] as const)
      (l as unknown as Record<string, { x: number; z: number }[] | undefined>)[k] = l[k]?.filter(
        (q) => !inside(q.x, q.z),
      ) as never;
    take(l, base, l.own ?? []);
  }
  b.runs.forEach((path, i) => {
    let run = path;
    /* 过了桥没多远就到地块边上收尾了：再短也铺，不然下了桥直接踩进草里 */
    const end = site.fray?.find((f) => [run[0], run[run.length - 1]].some((p) => span(p, [f.x, f.z]) < 0.05));
    if (carved || (!end && lengthOf(run) < asset.span * 0.4)) return;
    if (end && lengthOf(run) < 0.16) {
      const at: Pt = [end.x, end.z],
        back: Pt = [end.x - end.dx * 0.16, end.z - end.dz * 0.16];
      run = span(run[run.length - 1], at) < 0.05 ? [back, at] : [at, back];
    }
    /* 告诉它哪一头接着门：城墙那一头就不用再砌一座塔 */
    const joined = { ...values, joinStart: joins(run[0]), joinEnd: joins(run[run.length - 1]) },
      l = asset.lay({ ...site, points: run, seed: site.seed + i * 131, holes, gone }, joined, world);
    take(l, base, l.own ?? []);
  });
  b.gaps.forEach((g, i) => {
    if (g.over) {
      const l = asset.lay(
        { ...site, points: [g.a, g.b], seed: site.seed + i * 17 + 3, over: true },
        values,
        world,
      );
      return take(l, base, l.own ?? []);
    }
    const other = g.put ? assetOf(g.put) : undefined;
    if (!other) return;
    const own = site.seed + i * 17 + 3,
      /* 路上自己架起来的桥也各有各的样子。门还照平常那副：它的宽窄、木头要跟着墙和篱笆走 */
      v = { ...valuesOf(other, kit, undefined, other.place === "line" ? own : undefined) },
      dir: Pt = [g.b[0] - g.a[0], g.b[1] - g.a[1]];
    let l: Laid;
    if (other.place === "line") {
      /* 桥面别比路窄 */
      if (typeof v.wide === "number") v.wide = Math.max(1, v.wide);
      /* 桥头往岸上多搭一点 */
      const long = Math.hypot(...dir) || 1,
        more = (0.1 - LEAD) / long;
      l = other.lay(
        {
          points: [
            [g.a[0] - dir[0] * more, g.a[1] - dir[1] * more],
            [g.b[0] + dir[0] * more, g.b[1] + dir[1] * more],
          ],
          r: Math.max(0.16, g.wide * 1.04),
          yaw: 0,
          seed: own,
        },
        v,
        world,
      );
    } else {
      const wide = other.knobs.find((k) => k.key === "wide"),
        big = DOORS[asset.id] ? growth(DOORS[asset.id], asset, site.r) : 1;
      Object.assign(v, DOORS[asset.id]?.more);
      if (wide?.t === "num")
        v.wide = Math.round(Math.min(wide.max, Math.max(wide.min, g.wide / big)) * 100) / 100;
      for (const [k, from] of Object.entries({
        base: "base",
        light: "light",
        wood: "wood",
        stone: "stone",
        ...DOORS[asset.id]?.same,
      }))
        if (k in v && from in values && typeof v[k] === typeof values[from]) v[k] = values[from];
      l = other.lay(
        {
          points: [mid(g.a, g.b)],
          r: (other.full ?? other.span) * big,
          yaw: Math.atan2(-dir[1], dir[0]),
          seed: site.seed + i * 17 + 3,
        },
        v,
        world,
      );
    }
    /* 别人家的零件，整套搬过来，编号全部往后挪 */
    const at = pieces.length;
    pieces.push(...other.pieces(v), ...(l.own ?? []));
    for (const p of l.puts) out.puts.push({ ...p, piece: p.piece + at });
    out.feet.push(...l.feet);
    /* 门和桥脚边长什么，听它们自己的 */
    out.fringe!.push(...(l.fringe ?? []).map((f) => ({ ...f, around: f.around ?? treads(l.feet) })));
    for (const k of ["blocks", "lamps", "pools", "falls"] as const)
      (out[k] as unknown[]).push(...(l[k] ?? []));
  });
  /* 架在水上的，高低照岸上算，不然会一块块沉到河床上 */
  const spans = [
    ...holes,
    ...b.gaps
      .filter((g) => g.over)
      .map((g) => ({ x: mid(g.a, g.b)[0], z: mid(g.a, g.b)[1], half: g.wide / 2 })),
  ];
  if (spans.length)
    out.puts = out.puts.map((p) => {
      const [x, z] = [p.m.elements[12], p.m.elements[14]];
      return spans.some((h) => Math.hypot(h.x - x, h.z - z) < h.half + 0.25)
        ? { ...p, wet: "span" as const }
        : p;
    });
  return { laid: out, pieces };
};

/** 一笔的外框，大一圈 */
const spanOf = (l: Line) => {
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
  for (const [x, z] of l.points) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const more = l.r + 0.15;
  return [x0 - more, x1 + more, z0 - more, z1 + more];
};
/** 整条都在铺满的那一片里面：是特意画在上头的 */
const within = (me: Line, l: Line) => me.points.every((p) => offOf(l, ...p) < 0);
/**
 * 第 n 笔铺到哪就得停，见 Site.keep。画着的那一步只有真的挨着时才管。
 * key 是由哪几笔决定的：别处的东西挪来挪去，它不用重铺
 */
export const keepOf = (
  n: number,
  lines: (Line | undefined)[],
  /** 过水的地方已经架了桥 */ bridged = false,
) => {
  const me = lines[n];
  if (!me || me.points.length < 2 || (!me.lot && me.asset.group !== "path")) return undefined;
  const mine = spanOf(me),
    plant = me.asset.group === "plant",
    pave = me.asset.group === "path";
  if (!plant && !pave) return undefined;
  const walls = lines.flatMap((l, m) => {
    if (!l || m === n || l.points.length < 2) return [];
    const wet = l.asset.id === "stream",
      road = l.asset.group === "path",
      /* 离它的边再留多少 */
      more = wet && me.lot ? 0.05 : plant && !l.lot ? 0.05 : 0;
    const stops = me.lot
      ? /* 一整片的：让水；后画的那一片在上面；田还要让路 */
        wet || (l.lot && m > n && (road || plant)) || (plant && road)
      : /* 一条路：通进广场就停在边上，湖太宽架不了桥也停在岸边。整条都画在里头的不管 */
        l.lot && (road || (wet && !bridged)) && !within(me, l);
    if (!stops) return [];
    const q = spanOf(l);
    if (q[0] > mine[1] || q[1] < mine[0] || q[2] > mine[3] || q[3] < mine[2]) return [];
    return [{ l, more }];
  });
  if (!walls.length) return undefined;
  return {
    key: walls.map(({ l }) => [l.asset.id, l.r, !!l.lot, ...l.points.flat()].join()).join("|"),
    keep: (x: number, z: number) => walls.reduce((d, { l, more }) => Math.min(d, offOf(l, x, z) - more), 9),
    /** 挡着的是水：脚下的土也别伸进去，水里会多出一圈圈水纹 */ wet: walls.some(
      ({ l }) => l.asset.id === "stream",
    ),
  };
};
/** 第 n 笔上面盖着哪几笔：后画的路。铺满的那一片，只有整条都在它底下才算（别的在 keepOf 里已经停住了） */
export const overOf = (n: number, lines: (Line | undefined)[]): Line[] => {
  const me = lines[n];
  if (!me || me.asset.group !== "path") return [];
  return lines.filter(
    (l, m): l is Line =>
      !!l &&
      m > n &&
      l.asset.group === "path" &&
      l.points.length > 1 &&
      (l.lot ? !me.lot && within(me, l) : !me.lot || within(l, me)),
  );
};

/** 路面让位：被后画的路盖住的、压在石头和房子底下的，不铺。结果留着，没变就还是同一份 */
const given = new WeakMap<Placed, { key: string; made: Placed }>();
export const giveWay = (p: Placed, over: Line[], solid: Foot[]): Placed => {
  const taken = (x: number, z: number, room: number) =>
    over.some((l) => offOf(l, x, z) < room - l.r * 0.02) ||
    solid.some((f) => {
      const c = Math.cos(f.yaw ?? 0),
        s = Math.sin(f.yaw ?? 0),
        dx = x - f.x,
        dz = z - f.z;
      return Math.hypot((dx * c - dz * s) / f.rx, (dx * s + dz * c) / f.rz) < 0.96;
    });
  const gone: number[] = [];
  p.laid.puts.forEach((q, i) => {
    if (taken(q.m.elements[12], q.m.elements[14], 0)) gone.push(i);
  });
  if (!gone.length) return p;
  const key = gone.join(),
    old = given.get(p);
  if (old?.key === key) return old.made;
  const drop = new Set(gone),
    made = {
      ...p,
      laid: {
        ...p.laid,
        puts: p.laid.puts.filter((_, i) => !drop.has(i)),
        feet: p.laid.feet.filter((f) => !over.some((l) => offOf(l, f.x, f.z) < -l.r * 0.4)),
        fringe: trimFringe(p.laid, (x, z) => !taken(x, z, 0)),
      },
    };
  given.set(p, { key, made });
  return made;
};
