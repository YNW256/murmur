import * as T from "three";
import { dice } from "../../engine/kit/clay";
import type { Rock } from "../../engine/kit/rock";
import {
  areaOf,
  boxOf,
  clip,
  hull,
  middle,
  minus,
  shift,
  slim,
  tidy,
  type P2,
  type Ring,
  type Tile,
} from "../../engine/kit/rubble";
import type { Site, World } from "../../engine/things/types";
import { jointsOf, type Cell } from "./masonry";
import { luckOf, within, type Leg, type Run } from "./run";
import { centresOf, circleOf, type Vault } from "./vault";

/**
 * 沿着一笔砌毛石墙。墙面是一卷首尾相接的“墙纸”（kit/rubble.ts 切好的一长条石头），顺着线往前铺：
 *   同一卷里的石头，全场的墙共用网格；每道墙从卷上不同的地方起铺，有的从背面铺；
 *   从头铺起，所以接着往前画，后面的一块都不动；
 *   断头、拐角、门、水洞碰到的那几块，才按缺口现切一块新的，太窄的并给旁边的。
 * 卷上的数都是没放大过的米，scale 是整道墙放大几倍。
 */
export type Roll = {
  tiles: Tile[];
  /** 一卷多长，米 */ wide: number;
  /** 连压顶一共多高，米 */ high: number;
  /** 平常一块多高，米 */ size: number;
};
/** 单独切出来的一块。front、back 不写就是半个墙厚 */
export type Cut = Pick<Rock, "ring" | "pins" | "cuts" | "fill" | "bare" | "seed"> & {
  front: number;
  back: number;
  /** 认得出是哪一块 */ key: string;
};
export type Stone = {
  /** 用零件单子上的几号；没有就是单独切的 */ tile?: number;
  cut?: Cut;
  m: T.Matrix4;
  /** 上面没有别的石头 */ cap: boolean;
  /** 上、左、右都挨着别的石头 */ snug: boolean;
  /** 叫什么，见 Put.as：接着往前画，尽头那几块是接着变长，不是拆了重长 */ as: string;
  /** 几成高，底下的深一点 */ high: number;
  luck: number;
};
type Course = {
  run: Run;
  world: World;
  roll: Roll;
  /** 全场的零件单子里，这一卷从几号开始 */ first: number;
  scale: number;
  /** 半个墙厚，没放大过的 */ half: number;
  seed: number;
  /** 两头矮下去多少 */ step: number;
  gone?: Site["gone"];
  /** 开了门的地方：门柱自己立着，石头砌到门柱里为止 */ doors?: Site["doors"];
  vaults: Vault[];
};
/** 一块石头的哪一头：lo 朝着起笔，hi 朝着笔尖 */
type Side = "lo" | "hi";
type Piece = {
  /** 沿着这一段墙：u 走了多远，v 多高 */ ring: Ring;
  pins: Ring[];
  tile?: Tile;
  no?: number;
  turned: boolean;
  /** 切过，或者长大过 */ changed: boolean;
  bare: Partial<Record<Side, boolean>>;
  /** 切剩的边角，见 Rock.fill */ fill?: Ring[];
  luck: number;
  as: string;
  slab?: Tile["slab"];
};
/** 断口比门柱的外皮大一点：石头往里伸这么多，正好藏进门柱里，米 */
const JAMB = 0.085;

/** cells 是一块一格（脚印、挡球用）；tops 切得更细，照着墙头真正的轮廓，藤顺着它爬才不悬空 */
export const layRubble = (o: Course): { stones: Stone[]; cells: Cell[]; tops: Cell[] } => {
  const { run, world, roll, scale, half } = o,
    { tiles, wide: P, high: H, size } = roll,
    stones: Stone[] = [],
    cells: Cell[] = [],
    tops: Cell[] = [],
    boxes = tiles.map((t) => boxOf(t.ring)),
    r0 = dice(o.seed * 5 + 1),
    /* 拐角和垛子的石头：方正、偏大，一层层摞 */
    n = Math.max(2, Math.round(H / (size * 1.12))),
    raw = Array.from({ length: n }, (_, i) => (1.12 - (0.24 * i) / Math.max(1, n - 1)) * r0.of(0.9, 1.1)),
    sum = raw.reduce((a, b) => a + b, 0);
  let up = 0;
  const rows = raw.map((x) => (up += x / sum)),
    vOf = (row: number) => (row <= 0 ? -1 : row >= n ? H + 1 : rows[row - 1] * H),
    knots = jointsOf({
      run,
      world,
      h: half * scale,
      high: H * scale,
      rows,
      seed: o.seed,
      unit: size * 1.5 * scale,
    }),
    /** 走到 s 米、几成高，在哪 */
    yAt = (leg: Leg, s: number, f: number) => {
      const p = leg.at(within(s, 0, leg.length)),
        low = world.height(p.x, p.z) - 0.018;
      return low + (leg.level(s) + H * scale - low) * f;
    },
    /** 墙面上 (u, v) 附近的一小片，搬到场上：顺着坡斜过去，竖缝还是竖的 */
    frame = (leg: Leg, u: number, v: number, turned: boolean) => {
      const s = u * scale,
        p = leg.at(s),
        f = v / H,
        e = 0.05,
        low = world.height(p.x, p.z) - 0.018,
        slope = (yAt(leg, s + e, f) - yAt(leg, s - e, f)) / (2 * e),
        /* 拐弯处外侧要张开，石头拉长一点补上 */
        long = scale * (1 + leg.bend(s) * half * scale * 0.7) * (turned ? -1 : 1),
        deep = scale * (turned ? -1 : 1),
        y = yAt(leg, s, f);
      return {
        p,
        y,
        m: new T.Matrix4().set(
          p.tx * long,
          0,
          -p.tz * deep,
          p.x,
          slope * long,
          (leg.level(s) + H * scale - low) / H,
          0,
          y - world.height(p.x, p.z),
          p.tz * long,
          0,
          p.tx * deep,
          p.z,
          0,
          0,
          0,
          1,
        ),
      };
    };

  run.legs.forEach((leg, li) => {
    const L = leg.length / scale,
      r = luckOf(o.seed + 3, li),
      turned = r() < 0.5,
      phase = start(r, turned),
      ends = [r.of(0.75, 1.3), r.of(0.75, 1.3)],
      kinds = [knots.kindOf(leg.from), knots.kindOf(leg.to)],
      loop = leg.from === leg.to && kinds[0] === "seam",
      free = [kinds[0] === "end", kinds[1] === "end"],
      /** 两头一级级矮下去：离头 d 米的地方，墙最高到哪 */
      range = 0.24 + H * 0.38,
      limit = (u: number) =>
        [free[0] ? u : Infinity, free[1] ? L - u : Infinity].reduce(
          (m, d, k) => Math.min(m, H * (1 + 0.04 - o.step * 0.86 * ends[k] * Math.max(0, 1 - d / range))),
          Infinity,
        );
    /* ---- 先从卷上铺下来，矮下去的地方不要 ---- */
    type Laid = Piece & { slab: Tile["slab"] };
    const down: Laid[] = [],
      along = (u: number, k: number) => (turned ? phase - u + k * P : u - phase + k * P);
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i],
        b = boxes[i],
        [a, z] = turned ? [phase - b.u1, phase - b.u0] : [b.u0 - phase, b.u1 - phase];
      for (let k = Math.ceil((-z + 0.002) / P); a + k * P < L - 0.002; k++) {
        const move = (g: Ring): Ring => {
            const m = g.map((p): P2 => [along(p[0], k), p[1]]);
            return turned ? m.reverse() : m;
          },
          s = [along(t.slab.u0, k), along(t.slab.u1, k)];
        down.push({
          ring: move(t.ring),
          pins: t.pins.map(move),
          tile: t,
          no: i,
          turned,
          changed: false,
          bare: {},
          slab: { ...t.slab, u0: Math.min(...s), u1: Math.max(...s) },
          luck: t.luck + (k + 40) * 131 + li * 977 + o.seed * 7,
          as: `${li}|${i}|${k}`,
        });
      }
    }
    down.sort((p, q) => p.slab.v0 - q.slab.v0 || p.slab.u0 - q.slab.u0);
    const kept: Laid[] = [];
    for (const p of down) {
      const { u0, u1, v0, v1 } = p.slab,
        mid = within((u0 + u1) / 2, 0, L);
      if (v0 > 0.01) {
        if (v0 + (v1 - v0) * 0.55 > limit(mid)) continue;
        /* 下面的没了，上面的也站不住 */
        let held = 0;
        const [a, b] = [Math.max(0, u0), Math.min(L, u1)];
        for (const q of kept)
          if (Math.abs(q.slab.v1 - v0) < 1e-6)
            held += Math.max(0, Math.min(b, q.slab.u1) - Math.max(a, q.slab.u0));
        if (held < (b - a) * 0.6) continue;
      }
      kept.push(p);
    }

    /* ---- 再按缺口切 ---- */
    let pieces: Piece[] = kept;
    const least = size * 0.72,
      /** 在 u 的地方竖着切断，留下 keep 那一边。bare 是断头露在外面 */
      sever = (list: Piece[], u: number, keep: Side, bare: boolean): Piece[] => {
        const q = keep === "lo" ? 1 : -1,
          out: Piece[] = [],
          thin: { ring: Ring; from: Piece }[] = [];
        for (const p of list) {
          const b = boxOf(p.ring),
            [near, far] = keep === "lo" ? [b.u0, b.u1] : [-b.u1, -b.u0],
            line = u * q;
          if (far <= line + 1e-6) {
            out.push(p);
            continue;
          }
          if (near >= line) continue;
          /* 断头不是锯出来的：每块缩进去的深浅差一点，上面的多缩一点 */
          const luck = dice(p.luck + 5),
            tilt = bare ? luck.of(-0.03, 0.09) : 0,
            nv = tilt * q * 1,
            d = line - (bare ? luck() * 0.012 : 0) + nv * q * b.v0,
            ring = tidy(clip(p.ring, q, nv * q, d));
          if (ring.length < 3) continue;
          if (slim(ring) < least * 0.95 && line - near < least) {
            thin.push({ ring, from: p });
            continue;
          }
          out.push({
            ...p,
            ring,
            pins: p.pins.filter((g) => middle(g)[0] * q < line - 0.02),
            changed: true,
            bare: { ...p.bare, ...(bare ? { [keep === "lo" ? "hi" : "lo"]: true } : {}) },
          });
        }
        /* 剩下一窄条的，并给里边挨着它的 */
        for (const { ring, from } of thin) {
          const b = boxOf(ring),
            inner = keep === "lo" ? b.u0 : b.u1,
            next = out.flatMap((p, i) => {
              const c = boxOf(p.ring),
                gap = Math.abs((keep === "lo" ? c.u1 : c.u0) - inner),
                lo = Math.max(b.v0, c.v0),
                hi = Math.min(b.v1, c.v1);
              return gap < size * 0.36 && hi - lo > size * 0.12 ? [{ i, lo, hi }] : [];
            });
          if (!next.length) {
            if (slim(ring) > 0.03)
              out.push({
                ring,
                pins: [],
                turned,
                changed: true,
                bare: { hi: true, lo: true },
                luck: from.luck,
                as: `${from.as}/s`,
              });
            continue;
          }
          next.sort((x, y) => x.lo - y.lo);
          next.forEach((x, k) => {
            const p = out[x.i],
              lo = k ? x.lo : -9,
              hi = k < next.length - 1 ? x.hi : 9,
              part = clip(clip(ring, 0, -1, -lo), 0, 1, hi);
            out[x.i] = {
              ...p,
              ring: tidy(hull([...p.ring, ...part])),
              changed: true,
              bare: { ...p.bare, ...(bare ? { [keep === "lo" ? "hi" : "lo"]: true } : {}) },
            };
          });
        }
        return out;
      },
      /** 挖掉一个凸多边形 */
      carve = (list: Piece[], hole: Ring): Piece[] => {
        const h = boxOf(hole);
        return list.flatMap((p) => {
          const b = boxOf(p.ring);
          if (b.u1 <= h.u0 || b.u0 >= h.u1 || b.v1 <= h.v0 || b.v0 >= h.v1) return [p];
          const parts = minus(p.ring, hole, 0);
          if (parts.length === 1 && parts[0] === p.ring) return [p];
          /* 大的成石头，小的垫土 */
          const stones: Ring[] = [],
            fill = [...(p.fill ?? [])];
          for (const g of parts) {
            const t = tidy(g);
            if (t.length > 2 && slim(t) > 0.028 && areaOf(t) > size * size * 0.07) stones.push(t);
            else fill.push(g);
          }
          return stones.map((ring, i) => ({
            ...p,
            ring,
            pins: i ? [] : p.pins.filter((g) => !minus(g, hole, 0).some((q) => areaOf(q) < areaOf(g) * 0.98)),
            fill: i ? undefined : fill,
            changed: true,
            luck: p.luck + i * 17,
            as: i ? `${p.as}/${i}` : p.as,
          }));
        });
      };
    /* 两头：断头、拐角、垛子 */
    ([0, 1] as const).forEach((k) => {
      const start = k === 0,
        at = (d: number) => (start ? d : L - d),
        keep: Side = start ? "hi" : "lo";
      if (loop) return;
      if (free[k]) {
        pieces = sever(pieces, at(0), keep, true);
        return;
      }
      const stops = rows.map((_, row) => knots.endOf(leg, li, start, row).sa / scale),
        near = Math.min(...stops);
      pieces = sever(pieces, at(near), keep, false);
      stops.forEach((d, row) => {
        if (d < near + 0.004) return;
        const [a, b] = [at(near - 0.05), at(d)].sort((x, y) => x - y),
          [v0, v1] = [vOf(row), vOf(row + 1)];
        pieces = carve(pieces, [
          [a, v0],
          [b, v0],
          [b, v1],
          [a, v1],
        ]);
      });
    });
    /* 一整圈：起手的地方竖着摞几块长短交替的，接缝就咬住了 */
    if (loop)
      for (let row = 0; row < n; row++) {
        const q = luckOf(o.seed + 9, li, row),
          [a, b] =
            row % 2
              ? [size * q.of(0.3, 0.4), size * q.of(0.65, 0.9)]
              : [size * q.of(0.65, 0.9), size * q.of(0.3, 0.4)],
          [v0, v1] = [vOf(row), vOf(row + 1)];
        for (const [u0, u1] of [
          [-1, a],
          [L - b, L + 1],
        ])
          pieces = carve(pieces, [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ]);
        const lo = row ? v0 : 0,
          hi = row === n - 1 ? H * q.of(0.99, 1.05) : v1;
        block({
          ring: rough(
            [
              [-b, lo],
              [a, lo],
              [a, hi],
              [-b, hi],
            ],
            q,
          ),
          pins: [],
          turned: false,
          changed: true,
          bare: {},
          luck: Math.floor(q() * 1e6),
          as: `${li}|knit|${row}`,
        });
      }
    /* 开了门、糊着墙的地方：找出哪几截不砌 */
    for (const [a, b, bare] of shutIn(leg, L)) {
      const before = a <= 0.02 ? [] : sever(pieces, a, "lo", bare),
        after = b >= L - 0.02 ? [] : sever(pieces, b, "hi", bare);
      /* 没碰到缺口的那几块两边都有，只留一份 */
      pieces = [...new Set([...before, ...after])];
    }
    for (const v of o.vaults) pieces = pieces.flatMap((p) => over(leg, p, v));
    for (const p of pieces) block(p, !p.changed && !!p.slab && walled(p.slab, p.tile?.kind === "cap"));

    /** 左、右、上三面都有石头挡着。压顶的不用看上面 */
    function walled(t: Tile["slab"], cap: boolean) {
      let [top, left, right] = [cap ? 0 : t.u1 - t.u0, t.v1 - t.v0, t.v1 - t.v0].map((x) => x - 1e-4);
      for (const { slab: q } of pieces) {
        if (!q) continue;
        const u = Math.min(q.u1, t.u1) - Math.max(q.u0, t.u0),
          v = Math.min(q.v1, t.v1) - Math.max(q.v0, t.v0);
        if (u > 0 && Math.abs(q.v0 - t.v1) < 1e-5) top -= u;
        if (v > 0 && Math.abs(q.u1 - t.u0) < 1e-5) left -= v;
        if (v > 0 && Math.abs(q.u0 - t.u1) < 1e-5) right -= v;
      }
      return top <= 0 && left <= 0 && right <= 0;
    }
    /** 哪几截不砌：[从, 到, 断面露不露在外面] */
    function shutIn(leg: Leg, L: number): [number, number, boolean][] {
      const out: [number, number, boolean][] = [];
      for (const d of o.doors ?? []) {
        const s = [d.a, d.b].map((p) => footOf(leg, p));
        if (s.some((q) => q.off > 0.3)) continue;
        const [a, b] = s.map((q) => q.s / scale).sort((x, y) => x - y);
        if (b - a > 0.05) out.push(d.bare ? [a, b, true] : [a + JAMB, b - JAMB, false]);
      }
      const { gone } = o;
      if (!gone) return out;
      const at = (u: number) => {
          const p = leg.at(u * scale);
          return gone(p.x, p.z, p.tx, p.tz);
        },
        e = 0.02,
        edge = (no: number, yes: number) => {
          for (let k = 0; k < 5; k++) {
            const m = (no + yes) / 2;
            if (at(m)) yes = m;
            else no = m;
          }
          return no;
        };
      let from: number | undefined;
      const steps = Math.ceil(L / e);
      for (let i = 0; i <= steps; i++) {
        const u = Math.min(L, i * e),
          bad = at(u);
        if (bad && from === undefined) from = i ? edge(u - e, u) : 0;
        if (from !== undefined && (!bad || i === steps)) {
          out.push([from, bad ? L : edge(u, u - e), true]);
          from = undefined;
        }
      }
      return out;
    }
    /** 量好了在这一段墙的哪里，放到场上 */
    function block(p: Piece, snug = false) {
      const own = p.changed || p.no === undefined,
        c = middle(p.ring),
        /* 卷上的石头照卷上的中心放，接着往前铺才一点不差 */
        { m, p: at, y } = frame(leg, c[0], c[1], own ? false : p.turned),
        b = boxOf(p.ring);
      const cell: Cell = {
        x: at.x,
        z: at.z,
        tx: at.tx,
        tz: at.tz,
        w: (b.u1 - b.u0) * scale,
        y0: y + (b.v0 - c[1]) * scale,
        y1: y + (b.v1 - c[1]) * scale,
        thick: 1,
        rise: 0,
        row: b.v0 < 0.02 ? 0 : 1,
        high: c[1] / H,
        free: [false, false],
        top: false,
        luck: p.luck,
      };
      cells.push(cell);
      const many = Math.max(1, Math.ceil((b.u1 - b.u0) / 0.045)),
        wide = (b.u1 - b.u0) / many;
      for (let i = 0; i < many; i++) {
        const u = b.u0 + (i + 0.5) * wide,
          top = topOf(p.ring, u);
        if (top > -1)
          tops.push({
            ...cell,
            x: at.x + at.tx * (u - c[0]) * scale,
            z: at.z + at.tz * (u - c[0]) * scale,
            w: wide * scale,
            y1: y + (top - c[1]) * scale,
          });
      }
      stones.push({
        ...(own
          ? {
              cut: {
                ring: shift(p.ring, -c[0], -c[1]),
                pins: p.pins.map((g) => shift(g, -c[0], -c[1])),
                fill: p.fill?.filter((g) => g.length > 2).map((g) => shift(g, -c[0], -c[1])),
                front: half,
                back: half,
                seed: p.luck % 997,
                key: keyOf(shift(p.ring, -c[0], -c[1])) + sides(p.bare),
                bare:
                  p.bare.lo || p.bare.hi
                    ? ([u]: P2) => (u > 0.7 && !!p.bare.hi) || (u < -0.7 && !!p.bare.lo)
                    : undefined,
              },
            }
          : { tile: o.first + p.no! }),
        m,
        cap: p.tile?.kind === "cap",
        snug,
        as: p.as,
        high: c[1] / H,
        luck: p.luck,
      });
    }
  });

  /** 从卷上哪里起铺：起头那一刀别切剩一小条。头一个还过得去的就用，不然每道墙都从同一处起 */
  function start(r: ReturnType<typeof dice>, turned: boolean) {
    let best = 0,
      least = Infinity;
    for (let k = 0; k < 9 && least > H * 0.28; k++) {
      const at = r() * P;
      let bad = 0;
      boxes.forEach((b, i) => {
        for (const far of [-P, 0, P]) {
          const left = turned ? at - (b.u0 + far) : b.u1 + far - at;
          /* 切剩一小条、或者刚好切在缝上，都不好 */
          if (left > 0 && left < size * 1.1 && tiles[i].kind === "face")
            bad += (b.v1 - b.v0) * (1 - left / (size * 1.1));
        }
      });
      if (bad < least) [least, best] = [bad, at];
    }
    return best;
  }

  /* 拐角、垛子 */
  for (const [i, c] of knots.cells.entries()) {
    if (o.gone?.(c.x, c.z, c.tx, c.tz)) continue;
    if (o.vaults.some((v) => v.near(c.x, c.z, -0.1))) continue;
    const q = dice(c.luck),
      w = c.w / scale,
      tall = Math.max(0.03, (c.y1 - c.y0) / scale),
      deep = half * c.thick,
      ring = rough(box(w, tall), q),
      cuts = c.skew?.cuts.map((k) => ({ n: k.n, d: k.d / scale }));
    stones.push({
      cut: {
        ring,
        front: deep,
        back: deep,
        cuts,
        seed: c.luck % 5,
        key: `${keyOf(ring)}|${deep.toFixed(3)}|${c.skew?.key ?? ""}|${cuts?.map((k) => k.d.toFixed(3)) ?? ""}`,
        bare: () => true,
      },
      m: new T.Matrix4().set(
        c.tx * scale,
        0,
        -c.tz * scale,
        c.x,
        0,
        scale,
        0,
        (c.y0 + c.y1) / 2 - world.height(c.x, c.z),
        c.tz * scale,
        0,
        c.tx * scale,
        c.z,
        0,
        0,
        0,
        1,
      ),
      cap: c.top,
      snug: false,
      as: `knot|${i}`,
      high: c.high,
      luck: c.luck,
    });
    cells.push(c);
    tops.push(c);
  }
  return { stones, cells, tops };

  /** 水洞：压着拱圈的，照拱圈的背切斜。太宽的先从中间劈开，才贴得住圆 */
  function over(leg: Leg, p: Piece, v: Vault): Piece[] {
    const c = middle(p.ring),
      b = boxOf(p.ring),
      at = leg.at(c[0] * scale);
    if (!v.near(at.x, at.z, ((b.u1 - b.u0) / 2) * scale)) return [p];
    const ground = world.height(v.x, v.z),
      way = at.tx * v.tx + at.tz * v.tz < 0 ? -1 : 1,
      s0 = c[0] - (v.along(at.x, at.z) * way) / scale,
      { R, y } = circleOf(v),
      rim = (R + v.ring * 0.86) / scale,
      /** 圆心在这一段墙上的 (u, v) */
      hearts = centresOf(v).map((k): P2 => {
        const u = s0 + (k * way) / scale,
          low = yAt(leg, u * scale, 0),
          high = yAt(leg, u * scale, 1);
        return [u, ((ground + y - low) / (high - low)) * H];
      });
    let list: Piece[] = [p];
    for (const [hu, hv] of hearts)
      list = list.flatMap((p): Piece[] => {
        const inside = p.ring.some(([u, w]) => Math.hypot(u - hu, w - hv) < rim - 0.002),
          c = middle(p.ring),
          a = Math.atan2(c[1] - hv, c[0] - hu),
          [nu, nv] = [Math.cos(a), Math.sin(a)],
          reach = clip(p.ring, nu, nv, nu * hu + nv * hv + rim);
        if (!inside && areaOf(reach.length ? reach : [[0, 0]]) < 1e-6) return [p];
        const spread = p.ring.map(([u, w]) => {
            const d = Math.atan2(w - hv, u - hu) - a;
            return d - Math.PI * 2 * Math.round(d / (Math.PI * 2));
          }),
          fan = Math.max(...spread) - Math.min(...spread),
          parts =
            fan > 0.62
              ? [-1, 1].map((q) => clip(p.ring, -nv * q, nu * q, (-nv * hu + nu * hv) * q))
              : [p.ring];
        return parts.flatMap((ring, i) => {
          if (ring.length < 3) return [];
          const m = middle(ring),
            t = Math.atan2(m[1] - hv, m[0] - hu),
            cut = (r: number) =>
              clip(ring, -Math.cos(t), -Math.sin(t), -(Math.cos(t) * hu + Math.sin(t) * hv + r)),
            left = tidy(cut(rim));
          /* 石头切成直边，拱圈是弯的：中间那一弯垫上土，土伸到拱石背后去 */
          return left.length > 2 && slim(left) > 0.028
            ? [
                {
                  ...p,
                  ring: left,
                  pins: [],
                  fill: [cut(rim - (v.ring * 0.4) / scale)],
                  changed: true,
                  luck: p.luck + i * 13,
                  as: `${p.as}/v${i}`,
                },
              ]
            : [];
        });
      });
    return list;
  }
};
/** 多边形在 u 这里最高到哪 */
const topOf = (r: Ring, u: number) =>
  r.reduce((top, a, i) => {
    const b = r[(i + 1) % r.length];
    if ((a[0] - u) * (b[0] - u) > 0 || a[0] === b[0]) return top;
    return Math.max(top, a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]));
  }, -9);
const box = (w: number, h: number): Ring => [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ],
  /** 方料也不是尺子量出来的：四个角各歪一点 */
  rough = (r: Ring, q: ReturnType<typeof dice>): Ring =>
    r.map((p) => [p[0] + (q() - 0.5) * 0.014, p[1] + (q() - 0.5) * 0.012]),
  keyOf = (r: Ring) => r.map((p) => p.map((x) => Math.round(x * 1000)).join()).join("_"),
  sides = (b: Piece["bare"]) => (b.lo ? "l" : "") + (b.hi ? "h" : ""),
  /** 一点落在这一段墙的哪里，离它多远 */
  footOf = (leg: Leg, p: { x: number; z: number }) => {
    let [s, off] = [0, Infinity];
    const n = Math.max(8, Math.ceil(leg.length / 0.02));
    for (let i = 0; i <= n; i++) {
      const q = leg.at((leg.length * i) / n),
        d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < off) [s, off] = [(leg.length * i) / n, d];
    }
    return { s, off };
  };
