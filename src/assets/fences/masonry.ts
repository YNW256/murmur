import * as T from "three";
import { dice, type Dice } from "../../engine/kit/clay";
import type { Cut } from "../../engine/kit/stone";
import type { Site, World } from "../../engine/things/types";
import { floorOver, type Vault } from "./vault";
import { luckOf, within, type Leg, type Run } from "./run";

/**
 * 砌墙：只管“哪一块摆在哪、多大”，不管长什么样。石墙、砖墙都从这里拿位置。
 *   一层一层往上，上下两层的竖缝错开；
 *   拐角处两边的石头轮流伸到头，另一边顶着它，角就咬住了；
 *   自己交叉的地方砌一个方垛子，几段墙都顶在它身上。
 */
export type Cell = {
  /** 中间的位置：平面上的点和墙走的方向 */ x: number;
  z: number;
  tx: number;
  tz: number;
  /** 长、底、顶（底和顶是绝对高度），厚是墙厚的几倍 */ w: number;
  y0: number;
  y1: number;
  thick: number;
  /** 顺着墙往上抬的弧度 */ rise: number;
  /** 第几层，几成高 */ row: number;
  high: number;
  /** 两头有没有挨着别的块 */ free: [boolean, boolean];
  /** 上面没有东西压着 */ top: boolean;
  /** 斜口的石头：拐角上的。平面上的几刀，相对中心，米 */ skew?: { cuts: Cut[]; key: string };
  luck: number;
};
export type Wall = {
  run: Run;
  world: World;
  /** 半个墙厚、多高，米 */ h: number;
  high: number;
  /** 每层的上沿在几成高，最后一个是 1 */ rows: number[];
  /** 一块多长，米。随机的石墙每次问都不同，砖墙固定 */ width(r: Dice, row: number): number;
  /** 砖：半块半块错开；不给就是大小不一的石头 */ bond?: boolean;
  /** 几成的石头占两层高、几成拆成上下两块小的 */ tall?: number;
  split?: number;
  /** 顶上一层高矮差多少 */ uneven: number;
  /** 离没人挨着的那头 d 米、走到 s 米时，这里砌到第几层（可以是小数） */ top(
    d: number,
    s: number,
    leg: number,
  ): number;
  seed: number;
  /** 哪里不砌，见 Site.gone；底下的水洞。先照整道墙砌好再裁，别处一块都不动 */ gone?: Site["gone"];
  vaults?: Vault[];
};
type End = { sa: number; lead: number; free: boolean };

/** 垛子有多大：半边长 */
export const pierHalf = (h: number) => h * 1.32;

/**
 * 节点上的石头：拐角、交叉的垛子。先算出来，几段墙各从哪里砌起（endOf）都要顶着它们。
 * 砖墙、毛石墙共用
 */
export const jointsOf = (
  o: Pick<Wall, "run" | "world" | "h" | "high" | "rows" | "bond" | "seed"> & { /** 一块多长 */ unit: number },
) => {
  const { run, world, h, rows } = o,
    n = rows.length,
    cells: Cell[] = [],
    high = (row: number) => (row <= 0 ? 0 : rows[Math.min(n, row) - 1]),
    { unit } = o,
    /** 从节点往外走的方向 */
    out = (leg: Leg, k: number) => {
      const start = leg.from === k,
        p = leg.at(
          start ? Math.min(0.06, leg.length / 3) : Math.max(leg.length - 0.06, (leg.length * 2) / 3),
        );
      return start ? { x: p.tx, z: p.tz } : { x: -p.tx, z: -p.tz };
    },
    ends = run.nodes.map((_, k) =>
      run.legs.flatMap((leg, i) => [
        ...(leg.from === k ? [{ leg, i, start: true }] : []),
        ...(leg.to === k ? [{ leg, i, start: false }] : []),
      ]),
    ),
    /** 这一头实际算什么：只剩两段的交叉不用垛子，只剩一段的就是头 */
    kindOf = (k: number) => {
      const { kind } = run.nodes[k],
        c = ends[k].length;
      return kind === "seam" ? "seam" : c <= 1 ? "end" : c > 2 || kind === "cross" ? "cross" : "corner";
    },
    pier = pierHalf(h);

  /* 拐角的石头。d 是伸到头的那边走向角的方向，e 是另一边离开角的方向 */
  const corner = (k: number, row: number) => {
      const [a, b] = ends[k],
        node = run.nodes[k],
        outs = [out(a.leg, k), out(b.leg, k)],
        through = row % 2,
        o1 = outs[through],
        e = outs[1 - through],
        d = { x: -o1.x, z: -o1.z },
        raw = Math.atan2(d.x * e.z - d.z * e.x, d.x * e.x + d.z * e.z),
        phi = (Math.round((raw * 180) / Math.PI / 3) * 3 * Math.PI) / 180,
        turn = within(Math.abs(phi), 0.2, 2.6),
        side = Math.sign(phi) || 1,
        tan = Math.tan(turn / 2),
        near = h * Math.min(tan, 1 / tan),
        reach = h * Math.max(tan, 1 / tan);
      return { a, b, node, through, d, e, turn, side, near, reach };
    },
    /** 拐角的石头从角上往回伸多长。石墙每层长短不一，砖都一样 */
    backs = rows.map((_, i) => (o.bond ? unit - h : h * (1.5 + 0.9 * dice(o.seed + 77).at(i)))),
    /** 这一头从几米开始才轮到普通的石头 */
    endOf = (leg: Leg, i: number, start: boolean, row: number): End => {
      const k = start ? leg.from : leg.to,
        kind = kindOf(k);
      if (kind === "seam") return { sa: 0, lead: 0, free: false };
      if (kind === "end") return { sa: 0, lead: o.bond && row % 2 ? unit / 2 : 0, free: true };
      if (kind === "cross") {
        const axis = out(ends[k][0].leg, k),
          me = out(leg, k),
          c = me.x * axis.x + me.z * axis.z,
          s = me.x * axis.z - me.z * axis.x;
        let least = Infinity;
        for (const l of [-h, h]) {
          const x0 = -s * l,
            z0 = c * l;
          for (const [p, v] of [
            [x0, c],
            [z0, s],
          ])
            if (Math.abs(v) > 1e-3) least = Math.min(least, (pier - Math.sign(v) * p) / Math.abs(v));
        }
        return {
          sa: within(least - 0.004, 0, pier * 1.42),
          lead: o.bond && row % 2 ? unit / 2 : 0,
          free: false,
        };
      }
      const c = corner(k, row),
        mine = [c.a, c.b].findIndex((q) => q.i === i && q.start === start);
      return mine === c.through
        ? { sa: backs[row], lead: 0, free: false }
        : {
            sa: Math.max(c.reach + h * 0.3, backs[row] + (o.bond ? unit / 2 : h * 0.75)),
            lead: 0,
            free: false,
          };
    },
    luck = (r: Dice) => Math.floor(r() * 1e6);

  run.nodes.forEach((node, k) => {
    const kind = kindOf(k);
    if (!ends[k].length || kind === "end" || kind === "seam") return;
    const r = luckOf(o.seed + 2, k),
      low = world.height(node.x, node.z) - 0.018,
      topY = node.ground + o.high,
      y = (f: number) => low + (topY - low) * f;
    if (kind === "cross") {
      const axis = out(ends[k][0].leg, k),
        side = { x: -axis.z, z: axis.x },
        /* 比墙高出一截，最上面盖一块板 */
        lift = o.high * 0.1;
      for (let row = 0; row < n; row++) {
        const [u, v] = row % 2 ? [side, axis] : [axis, side],
          m = r.of(-0.16, 0.16) * pier * (o.bond ? 0 : 1);
        for (const q of [-1, 1]) {
          const w2 = pier + q * m,
            c = q * (pier - w2 / 2) + (q < 0 ? 0 : 0);
          cells.push({
            x: node.x + v.x * c,
            z: node.z + v.z * c,
            tx: u.x,
            tz: u.z,
            w: pier * 2,
            y0: y(high(row)),
            y1: y(high(row + 1)) + (row === n - 1 ? lift : 0),
            thick: w2 / (2 * h),
            rise: 0,
            row,
            high: high(row),
            free: [true, true],
            top: false,
            luck: luck(r),
          });
        }
      }
      cells.push({
        x: node.x,
        z: node.z,
        tx: axis.x,
        tz: axis.z,
        w: pier * 2.5,
        y0: topY + lift,
        y1: topY + lift + h * 0.62,
        thick: (pier * 2.5) / (2 * h),
        rise: 0,
        row: -1,
        high: 1,
        free: [true, true],
        top: true,
        luck: luck(r),
      });
      return;
    }
    for (let row = 0; row < n; row++) {
      const c = corner(k, row),
        y0 = y(high(row)),
        lastRow = row === n - 1,
        y1 = y(high(row + 1)) + (lastRow ? h * 0.16 : 0),
        N = (x: number, z: number) => new T.Vector3(x, 0, z).normalize(),
        cos = Math.cos(c.turn),
        sin = Math.sin(c.turn),
        name = `${Math.round((c.turn * 180) / Math.PI)}|${c.side}|${Math.round(h * 1000)}`;
      {
        /* 伸到头的那一块：尽头顺着另一边墙的外皮切斜 */
        const x0 = -backs[row],
          /* 毛坯留长一点，尽头完全由那一刀来定 */
          x1 = c.reach + h * 0.14,
          mid = (x0 + x1) / 2,
          cut = N(sin, -c.side * cos),
          tip = N(Math.tan(c.turn / 2), -c.side);
        cells.push({
          x: c.node.x + c.d.x * mid,
          z: c.node.z + c.d.z * mid,
          tx: c.d.x,
          tz: c.d.z,
          w: x1 - x0,
          y0,
          y1,
          thick: 1,
          rise: 0,
          row,
          high: high(row),
          free: [false, true],
          top: lastRow,
          skew: {
            key: `q|${name}`,
            cuts: [
              { n: cut, d: h - cut.x * mid },
              /* 拐得太急时尖太长，削掉 */
              ...(Math.cos(c.turn / 2) < 0.55 ? [{ n: tip, d: h * 1.75 - tip.x * mid }] : []),
            ],
          },
          luck: luck(r),
        });
      }
      {
        /* 顶着它的那一块：起头顺着这边墙的里皮切斜 */
        const x0 = c.near,
          x1 = Math.max(c.reach + h * 0.3, backs[row] + (o.bond ? unit / 2 : h * 0.75)),
          mid = (x0 + x1) / 2,
          cut = N(-sin, -c.side * cos);
        cells.push({
          x: c.node.x + c.e.x * mid,
          z: c.node.z + c.e.z * mid,
          tx: c.e.x,
          tz: c.e.z,
          w: x1 - x0,
          y0,
          y1: y(high(row + 1)) - (lastRow ? h * 0.05 : 0),
          thick: 1,
          rise: 0,
          row,
          high: high(row),
          free: [false, false],
          top: lastRow,
          skew: { key: `b|${name}`, cuts: [{ n: cut, d: -h - cut.x * mid }] },
          luck: luck(r),
        });
      }
    }
  });
  return { cells, kindOf, endOf };
};

export const layWall = (o: Wall): Cell[] => {
  const { run, world, h, rows } = o,
    n = rows.length,
    cells: Cell[] = [],
    high = (row: number) => (row <= 0 ? 0 : rows[Math.min(n, row) - 1]),
    unit = o.width(dice(1), 0),
    /** 走到 s 时，第几成高在哪：底边贴着地，顶上沿着抹平的线 */
    yAt = (leg: Leg, s: number, f: number) => {
      const p = leg.at(within(s, 0, leg.length)),
        low = world.height(p.x, p.z) - 0.018;
      return low + (leg.level(s) + o.high - low) * f;
    },
    knots = jointsOf({ ...o, unit }),
    { kindOf, endOf } = knots,
    luck = (r: Dice) => Math.floor(r() * 1e6);

  run.legs.forEach((leg, i) => {
    const freeOf = (k: number) => kindOf(k) === "end",
      toEnd = (s: number) =>
        Math.min(freeOf(leg.from) ? s : Infinity, freeOf(leg.to) ? leg.length - s : Infinity),
      loop = leg.from === leg.to && kindOf(leg.from) === "seam";
    /** 下面一层都有哪些：检查有没有托着，竖缝错没错开 */
    let below: [number, number][] = [[-1, leg.length + 1]],
      taken: [number, number][] = [];
    for (let row = 0; row < n; row++) {
      const /** 每一层各有各的随机数：下面一层多一块石头，上面的不会全跟着变 */ r = luckOf(o.seed, i, row),
        A = endOf(leg, i, true, row),
        B = endOf(leg, i, false, row),
        a = A.sa,
        whole = leg.length - B.sa,
        /* 砖不切零头：没人接着的那一头，停在半块砖的整数倍上 */
        b = o.bond && B.free ? a + Math.round((whole - a) / (unit / 2)) * (unit / 2) : whole,
        /* 一整圈：每层从不同的地方开始，接缝就藏起来了 */
        shift = loop ? (o.bond ? (row % 2) * 0.5 : (row * 0.381) % 1) * unit : 0,
        now: [number, number][] = [],
        joints = below.flatMap((q) => q),
        spans: { s0: number; s1: number; rows: number }[] = [],
        solid = (s0: number, s1: number, list: [number, number][]) => {
          let sum = 0;
          for (const [p, q] of list) sum += Math.max(0, Math.min(q, s1) - Math.max(p, s0));
          return sum / (s1 - s0);
        };
      if (b - a < h * 0.35) {
        /* 两个角挨得太近，中间没有余地 */
        below = [[-1, leg.length + 1]];
        continue;
      }
      /* 被下面那层的高石头占掉的地方空出来 */
      const gaps: [number, number][] = [];
      let from = a + shift;
      for (const [p, q] of [...taken].sort((x, y) => x[0] - y[0])) {
        if (p > from + 0.01) gaps.push([from, p]);
        from = Math.max(from, q);
      }
      if (b + shift > from + 0.01) gaps.push([from, b + shift]);
      const held = taken;
      taken = [];
      for (const [p, q] of gaps) {
        if (o.bond) {
          const p1 = p + (p === a ? A.lead : 0),
            cuts = [p];
          if (q - p1 < unit * 0.3) {
            spans.push({ s0: p, s1: q, rows: 1 });
            continue;
          }
          if (p1 > p) cuts.push(p1);
          if (loop) {
            /* 一整圈：匀着分，头尾才接得上 */
            const k = Math.max(1, Math.round((q - p1) / unit));
            for (let j = 1; j <= k; j++) cuts.push(p1 + ((q - p1) * j) / k);
          } else {
            /* 从头一块一块往前砌，零头留在最后；零头太短，就和前一块匀一匀 */
            let s = p1;
            while (q - s > unit * 1.35) cuts.push((s += unit));
            if (q - s > unit * 1.02) cuts.push((s + q) / 2);
            cuts.push(q);
          }
          for (let j = 1; j < cuts.length; j++) spans.push({ s0: cuts[j - 1], s1: cuts[j], rows: 1 });
          continue;
        }
        const rise = (rows[row] - high(row)) * o.high;
        let s = p;
        while (s < q - 1e-4) {
          const wish = o.width(r, row),
            left = q - s;
          let e = s + wish;
          if (left < wish * 1.25) e = q;
          else if (left < wish * 1.9) e = s + left * r.of(0.42, 0.58);
          /* 和下面的竖缝对上了，就挪开一点 */
          if (e < q)
            for (const j of joints)
              if (Math.abs(e - j) < rise * 0.26 && left > rise) {
                const d = (e >= j ? 1 : -1) * rise * 0.3,
                  e2 = j + d;
                if (e2 - s > rise * 0.6 && q - e2 > rise * 0.6) e = e2;
              }
          const two =
            row + 1 < n &&
            spans[spans.length - 1]?.rows !== 2 &&
            r() < (o.tall ?? 0) &&
            e - s < rise * 2.1 &&
            /* 太窄的不能占两层，不然就是一根竖着的薄片 */
            e - s > rise * 0.7 &&
            !loop;
          spans.push({ s0: s, s1: e, rows: two ? 2 : 1 });
          s = e;
        }
      }
      for (const [j, c] of spans.entries()) {
        const mid = (c.s0 + c.s1) / 2,
          real = loop ? ((mid % leg.length) + leg.length) % leg.length : mid,
          reach = o.top(toEnd(real), real, i);
        if (reach < row + 0.35) continue;
        if (row && solid(c.s0, c.s1, below) < 0.72) continue;
        let rowsHere = c.rows;
        if (rowsHere === 2 && reach < row + 1.35) rowsHere = 1;
        now.push([c.s0, c.s1]);
        if (rowsHere === 2) taken.push([c.s0, c.s1]);
        spansOut(leg, mid, c, row, rowsHere, loop, luckOf(o.seed + 1, i, row, j));
      }
      below = [...now, ...held];
      /* 两头接着角和垛子的，算托得住 */
      if (!A.free) below.push([-1, a]);
      if (!B.free) below.push([b, leg.length + 1]);
      /* 整圈的接缝前后都算有 */
      if (loop)
        below.push(
          ...now.map(([p, q]): [number, number] => [p + leg.length, q + leg.length]),
          ...now.map(([p, q]): [number, number] => [p - leg.length, q - leg.length]),
        );
    }
  });
  function spansOut(
    leg: Leg,
    mid: number,
    c: { s0: number; s1: number },
    row: number,
    tall: number,
    loop: boolean,
    r: Dice,
  ) {
    const w = c.s1 - c.s0,
      real = loop ? mid % leg.length : mid,
      p = leg.at(real),
      last = row + tall >= n,
      f0 = high(row),
      f1 = high(row + tall),
      put = (g0: number, g1: number, more: number) => {
        const e = Math.min(w / 2, 0.08),
          f = (g0 + g1) / 2,
          y0 = yAt(leg, real, g0),
          y1 = yAt(leg, real, g1),
          rise = Math.atan2(yAt(leg, real + e, f) - yAt(leg, real - e, f), 2 * e);
        cells.push({
          ...p,
          w: w * (1 + leg.bend(real) * h * 0.7),
          y0,
          y1: y0 + (y1 - y0) * more,
          thick: 1,
          rise,
          row,
          high: f,
          free: [false, false],
          top: last,
          luck: luck(r),
        });
      };
    if (!last && tall === 1 && r() < (o.split ?? 0) && w > (f1 - f0) * o.high * 0.75) {
      const k = f0 + (f1 - f0) * r.of(0.42, 0.58);
      put(f0, k, 1);
      put(k, f1, 1);
    } else put(f0, f1, last ? 1 + (r() - 0.42) * o.uneven : 1);
  }

  cells.push(...knots.cells);
  const left =
    o.gone || o.vaults?.length ? cells.flatMap((c) => cutBy(c, o.gone, o.vaults ?? [], world)) : cells;
  /* 旁边没有别的块、也没接着角的那一头，算露在外面 */
  if (o.bond) {
    const spot = (c: Cell, q: number) => [c.x + c.tx * c.w * 0.5 * q, c.z + c.tz * c.w * 0.5 * q];
    for (const c of left) {
      if (c.skew || c.row < 0) continue;
      ([-1, 1] as const).forEach((q, k) => {
        const [x, z] = spot(c, q * 1.12);
        c.free[k] = !left.some(
          (d) =>
            d !== c &&
            d.row === c.row &&
            Math.abs((x - d.x) * d.tx + (z - d.z) * d.tz) < d.w / 2 + 0.004 &&
            Math.abs((x - d.x) * -d.tz + (z - d.z) * d.tx) < h * d.thick + 0.004,
        );
      });
    }
  }
  return left;
};
/** 这么窄的就不要了，米 */
const SLIVER = 0.045;
/** 裁一块：不该砌的那一截去掉；压着水洞的，竖着切成几条，每条的底落在拱圈背上 */
const cutBy = (c: Cell, gone: Wall["gone"], vaults: Vault[], world: World): Cell[] => {
  const part = (from: number, to: number, more: Partial<Cell> = {}, no = 0): Cell => ({
    ...c,
    x: c.x + (c.tx * c.w * (from + to - 1)) / 2,
    z: c.z + (c.tz * c.w * (from + to - 1)) / 2,
    w: c.w * (to - from),
    free: [...c.free],
    luck: c.luck + no * 7,
    ...more,
  });
  let whole = c;
  if (gone) {
    const n = Math.max(2, Math.ceil(c.w / 0.02)),
      out = Array.from({ length: n }, (_, i) => {
        const s = ((i + 0.5) / n - 0.5) * c.w;
        return gone(c.x + c.tx * s, c.z + c.tz * s, c.tx, c.tz);
      });
    if (out.some(Boolean)) {
      /* 斜口的角石不好裁，正中还在就整块留着 */
      if (c.skew) {
        if (out[n >> 1]) return [];
      } else {
        let best = [0, 0];
        for (let i = 0; i < n; i++) {
          let k = i;
          while (k < n && !out[k]) k++;
          if (k - i > best[1] - best[0]) best = [i, k];
          i = Math.max(i, k);
        }
        if (((best[1] - best[0]) / n) * c.w < SLIVER) return [];
        whole = part(best[0] / n, best[1] / n);
      }
    }
  }
  const v = vaults.find((v) => v.near(whole.x, whole.z, whole.w / 2));
  if (!v) return [whole];
  c = whole;
  const ground = world.height(v.x, v.z),
    n = Math.max(1, Math.ceil(c.w / 0.035)),
    /** 每一条：底至少要多高（拱圈里头一点），最高能多高（拱圈的背）*/
    slices = Array.from({ length: n }, (_, i) => {
      const at = [i, i + 0.5, i + 1].map((k) => {
        const s = (k / n - 0.5) * c.w;
        return floorOver(v, v.along(c.x + c.tx * s, c.z + c.tz * s));
      });
      return {
        least: ground + Math.max(...at.map((q) => q[0])),
        most: ground + Math.min(...at.map((q) => q[1])),
      };
    });
  if (slices.every((s) => s.least <= c.y0 + 0.004)) return [c];
  const out: Cell[] = [];
  for (let i = 0; i < n;) {
    let { least, most } = slices[i],
      k = i + 1;
    /* 几条的底能放在同一个高度上，就还是一块 */
    while (k < n && Math.max(least, slices[k].least) <= Math.max(c.y0, Math.min(most, slices[k].most))) {
      least = Math.max(least, slices[k].least);
      most = Math.min(most, slices[k].most);
      k++;
    }
    const y0 = Math.max(c.y0, least);
    if (c.y1 - y0 > 0.03 && ((k - i) / n) * c.w > 0.02) out.push(part(i / n, k / n, { y0 }, i));
    i = k;
  }
  return out;
};
