import * as T from "three";
import type { Block, Foot, Lamp, Piece, Put, Site, Vent, World } from "../../engine/things/types";
import { luckOf } from "../fences/run";
import { vec, type Wrap } from "./slab";
import type { Skin } from "./roof";

/**
 * 画一条线就长出来的房子，都踩在这里的“一间一间”上。
 *
 * 笔迹先换成一串圆弧，一间一段，像拼玩具铁轨：每段转的角度只能是几度的整数倍。这样
 *   前一段的尾巴正好是后一段的头，位置、朝向都一样，弯墙弯顶拼起来没有缝；
 *   弯度只有二十来种，同样的一间造一次网格就够，边画边长也不卡；
 *   每一间只看起笔到它前面不远的地方，后面画什么都不影响它，前面盖好的一动不动。
 */
/** 弯度的最小一档，弧度。三百六十度是它的整数倍，画圈才能严丝合缝地接回来 */
export const NOTCH = Math.PI / 60;
export type Bay = {
  /** 第几间，从起笔的地方数 */ i: number;
  /** 这一间正中在哪，中线往哪个方向走（弧度，x 轴朝 z 轴转） */ x: number;
  z: number;
  way: number;
  /** 弯几档：正的往左手边（+z）弯。多长，米 */ bend: number;
  long: number;
  /** 正中的地板多高，往前走一米升多少 */ floor: number;
  slope: number;
};
export type Track = {
  bays: Bay[];
  /** 首尾接成一圈，两头就没有山墙 */ ring: boolean;
  /** 只点了一下，不是画出来的 */ dot: boolean;
  /** 整个放大几倍 */ s: number;
};

/* ---------- 一间自己的坐标：x 顺着中线走，z 朝左手边，原点在正中 ---------- */
/** 中线上走到 s、往旁边 z 的那一点，和那里往哪走 */
export const arcAt = (bend: number, long: number, s: number, z: number) => {
  const a = (bend * NOTCH * s) / long;
  if (!bend) return { x: s, z, a: 0 };
  const r = long / (bend * NOTCH);
  return { x: Math.sin(a) * (r - z), z: r - Math.cos(a) * (r - z), a };
};
/** 离中线 z 的地方，这一间实际有多长：里圈短，外圈长 */
export const longAt = (b: Pick<Bay, "bend" | "long">, z: number) => b.long - b.bend * NOTCH * z;
/** 左手边的一面墙，离中线 h。x 按墙自己的长度量，从 -长/2 到 长/2 */
export const wallWrap =
  (bend: number, long: number, h: number): Wrap =>
  (x, y) => {
    const { x: px, z, a } = arcAt(bend, long, (x * long) / (long - bend * NOTCH * h), h);
    return {
      o: vec(px, y, z),
      X: vec(Math.cos(a), 0, Math.sin(a)),
      Y: vec(0, 1, 0),
      N: vec(-Math.sin(a), 0, Math.cos(a)),
    };
  };
/** 一面坡，side 1 在左手边。y 是离中线多远的地方坡面多高 */
export const slopeSkin = (
  b: Pick<Bay, "bend" | "long">,
  side: 1 | -1,
  far: number,
  y: (z: number) => number,
  /** 两头各多铺几米 */ more = 0,
): Skin => ({
  closed: false,
  at(u, t) {
    const z = (1 - t) * far,
      p = arcAt(b.bend, b.long, (u - 0.5) * (b.long + more * 2) * side, z * side);
    return vec(p.x, y(z), p.z);
  },
});

/* ---------- 一间在场上的位置 ---------- */
/** 这一间的坐标换到场上，高低按绝对的算 */
export const homeOf = (b: Bay) => {
  const c = Math.cos(b.way),
    s = Math.sin(b.way);
  /* 坡上：顺着走一米升高 slope，墙还是竖直的 */
  return new T.Matrix4().set(c, 0, -s, b.x, b.slope, 1, 0, b.floor, s, 0, c, b.z, 0, 0, 0, 1);
};
/** 摆出去：放大，高低改成相对这一间脚下的地面 */
export const outOf = (t: Track, b: Bay, world: World) => {
  const down = world.height(b.x * t.s, b.z * t.s),
    grow = new T.Matrix4().makeScale(t.s, t.s, t.s);
  return (m: T.Matrix4) => {
    const q = grow.clone().multiply(m);
    q.elements[13] -= down;
    return q;
  };
};

/* ---------- 从笔迹到一串圆弧 ---------- */
type P = { x: number; z: number };
const STEP = 0.04,
  far = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** 从头开始按固定的间距重新取点 */
const even = (l: P[]): P[] => {
  const out = [l[0]];
  let left = STEP;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      d = far(a, b);
    let gone = 0;
    while (d - gone >= left) {
      gone += left;
      out.push({ x: a.x + ((b.x - a.x) * gone) / d, z: a.z + ((b.z - a.z) * gone) / d });
      left = STEP;
    }
    left -= d - gone;
  }
  return out;
};
/**
 * 抹圆：每一点换成前后一小段的平均，离得越远越不算数。手抖没了，直角也先变成弧。
 * 只看前后 SOFT 米，再后面怎么画都不影响它
 */
const SOFT = 0.36,
  calm = (l: P[]): P[] => {
    const n = Math.round(SOFT / STEP);
    return l.map((_, i) => {
      /* 靠近两头，看多远就跟着短多少，头尾才不会缩进去 */
      const w = Math.min(n, i, l.length - 1 - i);
      let [x, z, sum] = [0, 0, 0];
      for (let k = -w; k <= w; k++) {
        const g = w + 1 - Math.abs(k);
        x += l[i + k].x * g;
        z += l[i + k].z * g;
        sum += g;
      }
      return { x: x / sum, z: z / sum };
    });
  };
export type TrackShape = {
  /** 一间多长，米。最少几间 */ bay: number;
  least: number;
  /** 房子的半宽、屋檐离中线多远：转弯、躲开自己都要留够 */ half: number;
  eave: number;
  /** 弯得最急时半径多小，米 */ tight: number;
  /** 笔的半径是这么多时是原来的大小 */ span: number;
};
type Pose = P & { way: number };
/** 再往前那一间只看几成远。看得越远转弯越从容，可笔尖后面会变的也越多 */
const PEEK = 0.9;
const SWING = 8;
/** 从 p 出发走一段弧 */
const walk = (p: Pose, bend: number, long: number, part = 1): Pose => {
  const a = bend * NOTCH * part,
    l = long * part,
    /* 弦长，和弦的方向 */
    c = a ? (2 * l * Math.sin(a / 2)) / a : l,
    w = p.way + a / 2;
  return { x: p.x + Math.cos(w) * c, z: p.z + Math.sin(w) * c, way: p.way + a };
};
/** 画到几间长，起笔那头朝哪就定下来 */
const SURE = 1.4,
  deg = (v: number) => Math.round((v * 180) / Math.PI);
/**
 * 正画着的，起笔那头该朝哪，度。手一落下总会歪一下，所以边画边认；画够 SURE 间就定了，
 * 记在这一笔自己的数里（Site.way）。不然头几间会一直跟着笔尖转，每多一间就整座重摆一遍
 */
export const aimOf = (site: Site, world: World, o: TrackShape) => {
  const t = track(site, world, o, { fine: true, part: SURE * o.bay });
  return t.dot ? undefined : { way: deg(t.way), sure: t.long >= SURE * o.bay };
};
export const trackOf = (site: Site, world: World, o: TrackShape): Track => {
  /* 以前摆下的没记朝向，照从前的算法来，一点不变 */
  if (site.way === undefined && !site.draft) return track(site, world, o);
  const way = site.way ?? aimOf(site, world, o)?.way;
  return track(site, world, o, { fine: true, way: way === undefined ? undefined : (way * Math.PI) / 180 });
};
const track = (
  site: Site,
  world: World,
  o: TrackShape,
  /** way 是朝向已经定了；part 是只看前面这么长；fine 是还不到一座最短的房子时，跟笔尖跟得细一点 */
  how: { fine?: boolean; way?: number; part?: number } = {},
): Track & { /** 起笔那头朝哪，弧度 */ way: number; /** 笔迹多长，米，按没放大的算 */ long: number } => {
  const s = Math.min(1.8, Math.max(0.6, site.r / o.span)),
    { bay } = o,
    most = Math.max(1, Math.floor(bay / o.tight / NOTCH)),
    inside = (p: Pose, more = 0) =>
      [-1, 1].every((k) => {
        const h = k * (o.half + 0.04),
          x = p.x + Math.cos(p.way) * more - Math.sin(p.way) * h,
          z = p.z + Math.sin(p.way) * more + Math.cos(p.way) * h;
        return world.inside(x * s, z * s);
      });
  let pts: P[] = site.points
    .map(([x, z]) => ({ x: x / s, z: z / s }))
    .filter((p, i, l) => !i || far(p, l[i - 1]) > 0.004);
  const only = pts.length < 2 || far(pts[0], pts[pts.length - 1]) + pts.length * 0.004 < 0.06;
  if (only) {
    /* 只点了一下：一座最短的，正面朝着 yaw，点的地方是正中 */
    const w = -site.yaw,
      l = (o.least * bay) / 2;
    pts = [-l, l].map((k) => ({ x: pts[0].x + Math.cos(w) * k, z: pts[0].z + Math.sin(w) * k }));
  }
  let line = even(pts);
  const tip = pts[pts.length - 1];
  if (far(line[line.length - 1], tip) > 0.004) line.push(tip);
  /* 起笔在地块外面，或者太靠边：从进得来的地方开始盖 */
  const heading = (i: number, reach = 8) => {
    const a = line[Math.min(i, line.length - 2)],
      b = line[Math.min(line.length - 1, i + reach)];
    return Math.atan2(b.z - a.z, b.x - a.x);
  };
  let first = 0;
  while (first < line.length - 2 && !inside({ ...line[first], way: heading(first) }, 0.05)) first++;
  if (first < line.length - 2) line = line.slice(first);
  const long = (line.length - 1) * STEP;
  if (how.part) line = line.slice(0, Math.max(2, Math.round(how.part / STEP) + 1));
  /* 画回了起笔的地方，就试着合拢 */
  const round =
    far(line[0], line[line.length - 1]) < Math.max(0.5, bay) && (line.length - 1) * STEP > 6 * o.tight;
  if (!round) {
    /**
     * 笔尖每走一步都不一样，可房子只在够盖下一间的时候才变一次：笔迹先截到整间的地方再算。
     * 不然最后那两间会一直收了又长。还不到一座最短的房子时，隔一截认一次方向
     */
    const drawn = (line.length - 1) * STEP,
      n = Math.floor(drawn / bay + 0.45),
      upTo =
        n > o.least
          ? (n - 0.45) * bay
          : how.fine
            ? Math.floor(drawn / 0.1) * 0.1
            : ([1.5, 1.1, 0.75, 0.45, 0.25, 0.12].find((k) => k * o.least * 0.6 <= drawn) ?? 0) *
              o.least *
              0.6;
    line = line.slice(0, Math.max(2, Math.floor(upTo / STEP + 1e-6) + 1));
  }
  const L = (line.length - 1) * STEP,
    start: Pose = { ...line[0], way: how.way ?? heading(0) },
    /* 笔尖以后顺着最后的方向接出去，好让最后一两间有个去处 */
    back = line[Math.max(0, line.length - 8)],
    end = line[line.length - 1],
    d = Math.max(1e-6, far(back, end)),
    more = line.length < 3 ? start.way : Math.atan2((end.z - back.z) / d, (end.x - back.x) / d),
    guide = [
      ...calm(line),
      ...Array.from({ length: Math.ceil((bay * (o.least + 3)) / STEP) }, (_, i) => ({
        x: end.x + Math.cos(more) * STEP * (i + 1),
        z: end.z + Math.sin(more) * STEP * (i + 1),
      })),
    ],
    /** 离笔迹多远（平方），最近的是第几点。只在 i 前后找，自己绕回来的地方才不会认错 */
    near = (p: P, i: number, reach: number) => {
      let best = Infinity,
        at = i;
      for (let k = Math.max(0, i - 2); k <= Math.min(guide.length - 2, i + reach); k++) {
        /* 量到线段上，不是量到点上，直线才不会被点距骗得歪来歪去 */
        const [a, b] = [guide[k], guide[k + 1]],
          [ux, uz] = [b.x - a.x, b.z - a.z],
          t = Math.min(
            1,
            Math.max(0, ((p.x - a.x) * ux + (p.z - a.z) * uz) / Math.max(1e-9, ux * ux + uz * uz)),
          ),
          q = (a.x + ux * t - p.x) ** 2 + (a.z + uz * t - p.z) ** 2;
        if (q < best) [best, at] = [q, k];
      }
      return [best, at] as const;
    },
    /** 一间比前一间最多多弯几档。间越长，每间能多转的越多 */
    swing = Math.round((bay / 0.54) * SWING),
    hop = Math.ceil((bay * 1.5) / STEP),
    stops: Pose[] = [start],
    bends: number[] = [],
    longs: number[] = [],
    centre = (p: Pose, b: number, l: number) => walk(p, b, l, 0.5),
    /** 这一间会不会撞上早先盖好的 */
    hits = (c: P, from = 0) => {
      for (let j = from; j < bends.length - 3; j++)
        if (far(centre(stops[j], bends[j], longs[j]), c) < o.half + o.eave + 0.06) return true;
      return false;
    };
  let at = 0,
    was = 0;
  /** 从 p 接下去的这一间弯几档：看两间以内，哪种弯法离笔迹最近，又别弯得太突然 */
  const choose = (p: Pose, was: number, at: number, free = false) => {
    let best = Infinity,
      pick: number | undefined;
    for (let a = Math.max(-most, was - swing); a <= Math.min(most, was + swing); a++) {
      const q = walk(p, a, bay),
        [d1, i1] = near(q, at, hop * 1.4);
      /* 拐出地块的弯法不要，宁可贴着边走 */
      if (d1 > best || !inside(q, 0.12)) continue;
      for (let b = Math.max(-most, a - swing); b <= Math.min(most, a + swing); b += 2) {
        const [d2] = near(walk(q, b, bay, PEEK), i1, hop * 1.4),
          turn = (free ? 0 : (a - was) ** 2) + (b - a) ** 2,
          cost = d1 + d2 * 0.8 + turn * 1.7e-4 + (a * a + b * b) * 3e-5;
        if (cost < best) [best, pick] = [cost, a];
      }
    }
    return [pick, best] as const;
  };
  /* 起笔的朝向：手一落下总会歪一下，前后几度里挑一个让头两间最顺的 */
  if (!only && how.way === undefined) {
    const base = start.way;
    let best = Infinity;
    let mid = 0;
    for (const [reach, step] of [
      [12, 3],
      [2, 1],
    ])
      for (let k = -reach, from = mid; k <= reach; k += step) {
        const way = base + ((from + k) * Math.PI) / 180,
          cost = choose({ ...start, way }, 0, 0, true)[1] + Math.abs(from + k) * 1e-7;
        if (cost < best) [best, start.way, mid] = [cost, way, from + k];
      }
  }
  /* 一间一间往前接 */
  while (stops.length <= L / bay + o.least + 2) {
    const p = stops[stops.length - 1],
      [pick] = choose(p, was, at, !bends.length);
    if (pick === undefined && bends.length >= o.least) break;
    const bend = pick ?? 0,
      next = walk(p, bend, bay),
      c = centre(p, bend, bay);
    if (hits(c)) break;
    bends.push(bend);
    longs.push(bay);
    stops.push(next);
    was = bend;
    at = near(next, at, hop * 1.4)[1];
    /* 笔迹盖完了，就到这儿 */
    if (bends.length >= o.least && at * STEP > L - bay * 0.35) break;
  }
  const ring = round && close(stops, bends, longs, o, most);
  const bays: Bay[] = [],
    /* 地板：看脚下一小圈的平均高低 */
    floor = stops.map((p) => {
      let y = 0;
      for (const [a, b] of [
        [0, 0],
        [0.2, 0.3],
        [0.2, -0.3],
        [-0.2, 0.3],
        [-0.2, -0.3],
      ])
        y += world.height(
          (p.x + Math.cos(p.way) * a - Math.sin(p.way) * b) * s,
          (p.z + Math.sin(p.way) * a + Math.cos(p.way) * b) * s,
        );
      return y / 5 / s;
    });
  bends.forEach((bend, i) => {
    const c = centre(stops[i], bend, longs[i]),
      [y0, y1] = [floor[i], floor[i + 1]];
    bays.push({
      i,
      ...c,
      bend,
      long: longs[i],
      floor: (y0 + y1) / 2,
      slope: (y1 - y0) / Math.max(1e-6, far(stops[i], stops[i + 1])),
    });
  });
  return { bays, ring, dot: only, s, way: start.way, long };
};
/**
 * 画回了起笔的地方：拆掉最后几间，换成几间长短略有不同的，正好接上第一间。
 * 转角的档数是整数，凑得齐；差的那一点位置，摊在每一间的长短里。
 */
const close = (stops: Pose[], bends: number[], longs: number[], o: TrackShape, most: number) => {
  const { bay } = o,
    home = stops[0],
    turned = bends.reduce((a, b) => a + b, 0),
    whole = Math.sign(turned) * Math.round((Math.PI * 2) / NOTCH);
  let best: { from: number; bends: number[]; longs: number[]; cost: number } | undefined;
  for (let from = bends.length; from >= Math.max(3, bends.length - 6); from--) {
    const a = stops[from],
      left = whole - bends.slice(0, from).reduce((x, y) => x + y, 0),
      [dx, dz] = [home.x - a.x, home.z - a.z];
    for (let m = 1; m <= 10; m++)
      for (let tilt = -3; tilt <= 3; tilt++)
        for (let bow = -3; bow <= 3; bow++) {
          /* 先定每一间弯几档 */
          const raw = Array.from({ length: m }, (_, j) => {
              const t = m > 1 ? (j / (m - 1)) * 2 - 1 : 0;
              return left / m + tilt * t + bow * (t * t - 0.4);
            }),
            list: number[] = [];
          let sum = 0,
            want = 0;
          const off = (left - raw.reduce((x, y) => x + y, 0)) / m;
          for (const q of raw) {
            want += q + off;
            const b = Math.round(want) - sum;
            list.push(b);
            sum += b;
          }
          if (sum !== left || list.some((b) => Math.abs(b) > most * 1.15)) continue;
          /* 弯度定了，终点在哪是每间长短的一次式：找改动最小的一组长短 */
          let way = a.way,
            [xx, xz, zz, ex, ez] = [0, 0, 0, dx, dz];
          const dirs = list.map((b) => {
            const q = walk({ x: 0, z: 0, way }, b, 1);
            way = q.way;
            xx += q.x * q.x;
            xz += q.x * q.z;
            zz += q.z * q.z;
            ex -= q.x * bay;
            ez -= q.z * bay;
            return q;
          });
          const det = xx * zz - xz * xz;
          if (Math.abs(det) < 1e-4) continue;
          const u = (ex * zz - ez * xz) / det,
            w = (ez * xx - ex * xz) / det,
            lens = dirs.map((q) => bay + q.x * u + q.z * w),
            worst = Math.max(...lens.map((l) => Math.abs(l / bay - 1)));
          if (worst > 0.32 || lens.some((l, j) => Math.abs(list[j]) * NOTCH > (l / o.tight) * 1.2)) continue;
          const cost =
            worst +
            (bends.length - from) * 0.03 +
            list.reduce((c, b, j) => c + Math.abs(b - (j ? list[j - 1] : bends[from - 1])), 0) * 0.012;
          if (!best || cost < best.cost) best = { from, bends: list, longs: lens, cost };
        }
  }
  if (!best) return false;
  stops.length = best.from + 1;
  bends.length = longs.length = best.from;
  best.bends.forEach((b, j) => {
    /* 长短凑成毫米，造出来的网格才好认 */
    const l = best.longs[j];
    bends.push(b);
    longs.push(l);
    stops.push(walk(stops[stops.length - 1], b, l));
  });
  stops[stops.length - 1] = { ...home, way: stops[stops.length - 1].way };
  return true;
};
/** 第 i 间的随机数：总共几间都不影响它 */
export const bayLuck = (seed: number, i: number, what = 0) => luckOf(seed + 211, i, what);

/* ---------- 一边走一边摆 ---------- */
/** 收着这一笔摆出来的东西。零件都是只有这一笔才用的 */
export const crew = (t: Track, world: World) => {
  const own: Piece[] = [],
    known = new Map<string, number>(),
    laid = {
      puts: [] as Put[],
      feet: [] as Foot[],
      blocks: [] as Block[],
      lamps: [] as Lamp[],
      vents: [] as Vent[],
    },
    /** 小草爱长的地方：柱子边、墙角、门边 */ posts: { x: number; z: number }[] = [],
    { s } = t;
  return {
    own,
    laid,
    posts,
    /** 用到一种零件就登记，同样的只登记一次。返回编号 */
    use(p: Piece) {
      let k = known.get(p.key);
      if (k === undefined) known.set(p.key, (k = own.push(p) - 1));
      return k;
    },
    /** 第 b 间：home 是它的坐标到场上，out 把一个位置摆出去 */
    on(b: Bay) {
      const home = homeOf(b),
        out = outOf(t, b, world),
        ground = world.height(b.x * s, b.z * s),
        /* 整间压扁在靠前一间的那头 */
        thin = home
          .clone()
          .multiply(new T.Matrix4().makeTranslation(-b.long / 2, 0, 0))
          .multiply(new T.Matrix4().makeScale(0.02, 1, 1))
          .multiply(new T.Matrix4().makeTranslation(b.long / 2, 0, 0)),
        many = new Map<string, number>();
      return {
        home,
        /**
         * 摆一件。整的那一件带头，别的零件跟着它。
         * 名字是“第几间的哪种零件、第几个”：接着往前画，这一间挪了一点、弯了一点，还认得出是它
         */
        put(piece: number, local: T.Matrix4 | undefined, more: Partial<Put> = {}) {
          const m = local ? home.clone().multiply(local) : home,
            kind = own[piece].key.split("|")[0],
            n = many.get(kind) ?? 0;
          many.set(kind, n + 1);
          laid.puts.push({
            piece,
            m: out(m),
            part: local ? "last" : undefined,
            wet: "span",
            as: `${b.i}|${kind}|${n}`,
            bud: out(local ? thin.clone().multiply(local) : thin),
            ...more,
          });
        },
        /** 这一间里的一点在场上哪里，离那里的地多高；up 是离这一间脚下的地多高 */
        spot(x: number, y: number, z: number) {
          const p = vec(x, y, z).applyMatrix4(home).multiplyScalar(s);
          return { x: p.x, z: p.z, y: p.y - world.height(p.x, p.z), up: p.y - ground };
        },
        /** 这一间里的 (x, z) 爱长一丛小草 */
        tuft(x: number, z: number) {
          const p = vec(x, 0, z).applyMatrix4(home).multiplyScalar(s);
          posts.push({ x: p.x, z: p.z });
        },
        /** 中线上走到 k（-1 是这一间的头，1 是尾），往旁边 z：在哪、那里往哪转 */
        station(k: number, z = 0) {
          const q = arcAt(b.bend, b.long, (k * b.long) / 2, z);
          return new T.Matrix4().makeTranslation(q.x, 0, q.z).multiply(new T.Matrix4().makeRotationY(-q.a));
        },
      };
    },
  };
};
