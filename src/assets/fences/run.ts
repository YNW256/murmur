import { dice } from "../../engine/kit/clay";
import type { Site, World } from "../../engine/things/types";

/**
 * 把一笔变成能砌墙、能打桩的线。东西摆在哪只看“离起笔多远”，不看全长：
 * 拖着画的时候墙每一刻都在变长，前面砌好的要一动不动（tests/steady.mjs 盯着）。
 *   节点  两头、拐角、自己和自己交叉的地方。立柱和墙垛落在这里
 *   段    两个节点之间，顺顺的一条线，可以按“走了几米”问位置和方向
 */
export type NodeKind = "end" | "corner" | "cross" | "seam";
export type Node = {
  x: number;
  z: number;
  kind: NodeKind;
  /** 拐了多少，弧度，往 +z 那边拐是正的。只有拐角有 */ turn: number;
  /** 这里的地面，抹平过的 */ ground: number;
};
export type Spot = { x: number; z: number; /** 往前走的方向 */ tx: number; tz: number };
export type Leg = {
  length: number;
  /** 起点、终点是几号节点 */ from: number;
  to: number;
  at(s: number): Spot;
  /** 弯得多急：1 除以转弯半径 */ bend(s: number): number;
  /** 抹平过的地面：墙头、横杆顺着它走，不跟着小坑小包抖 */ level(s: number): number;
};
export type Run = { nodes: Node[]; legs: Leg[] };
type P = { x: number; z: number };

const STEP = 0.04,
  far = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z),
  mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }),
  lengthOf = (l: P[]) => l.reduce((s, p, i) => s + (i ? far(l[i - 1], p) : 0), 0);

/** 从头开始按固定的间距重新取点，最后一步长短不定。笔迹上的点有稀有密，不能直接用 */
const even = (l: P[], step = STEP): P[] => {
  const total = lengthOf(l),
    out: P[] = [l[0]];
  let i = 1,
    gone = 0;
  for (let want = step; want < total - step * 0.4; want += step) {
    while (i < l.length - 1 && gone + far(l[i - 1], l[i]) < want) gone += far(l[i - 1], l[i++]);
    const d = far(l[i - 1], l[i]);
    out.push(mix(l[i - 1], l[i], d ? (want - gone) / d : 0));
  }
  out.push(l[l.length - 1]);
  return out;
};
/** 抹平手抖。两头不动；首尾相接的整圈一起抹 */
const calm = (l: P[], times: number, loop = false): P[] => {
  let now = l;
  for (let k = 0; k < times; k++)
    now = now.map((p, i) => {
      const last = now.length - 1;
      if (!loop && (i === 0 || i === last)) return p;
      const a = i === 0 ? now[last - 1] : now[i - 1],
        b = i === last ? now[1] : now[i + 1];
      return { x: p.x * 0.5 + (a.x + b.x) * 0.25, z: p.z * 0.5 + (a.z + b.z) * 0.25 };
    });
  return now;
};
const angle = (a: P, b: P) => Math.atan2(b.z - a.z, b.x - a.x),
  wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** 两条直线（各两点）交在哪 */
const meet = (a: P, b: P, c: P, d: P): P | undefined => {
  const ux = b.x - a.x,
    uz = b.z - a.z,
    vx = d.x - c.x,
    vz = d.z - c.z,
    k = ux * vz - uz * vx;
  if (Math.abs(k) < 1e-6) return undefined;
  const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / k;
  return { x: a.x + ux * t, z: a.z + uz * t };
};

const legOf = (pts: P[], from: number, to: number, world: World): Leg => {
  const arc = [0];
  pts.forEach((p, i) => i && arc.push(arc[i - 1] + far(pts[i - 1], p)));
  const length = arc[arc.length - 1];
  let ground = pts.map((p) => world.height(p.x, p.z));
  for (let k = 0; k < 40; k++)
    ground = ground.map((g, i) =>
      i && i < ground.length - 1 ? g * 0.5 + (ground[i - 1] + ground[i + 1]) * 0.25 : g,
    );
  const find = (s: number): [number, number] => {
    const v = Math.min(length, Math.max(0, s));
    let i = Math.min(pts.length - 2, Math.floor((v / Math.max(length, 1e-9)) * (pts.length - 1)));
    while (i > 0 && arc[i] > v) i--;
    while (i < pts.length - 2 && arc[i + 1] < v) i++;
    return [i, (v - arc[i]) / Math.max(1e-9, arc[i + 1] - arc[i])];
  };
  const at = (s: number): Spot => {
    const [i, t] = find(s),
      p = mix(pts[i], pts[i + 1], t),
      /* 方向取前后一小段的平均，相邻两块砖才不会突然扭一下 */
      a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 2)],
      d = Math.max(1e-9, far(a, b)),
      /* 两头再往外，就沿着头上的方向直直接出去 */
      over = s - Math.min(length, Math.max(0, s)),
      tx = (b.x - a.x) / d,
      tz = (b.z - a.z) / d;
    return { x: p.x + tx * over, z: p.z + tz * over, tx, tz };
  };
  return {
    length,
    from,
    to,
    at,
    bend: (s) => {
      const a = at(s - 0.08),
        b = at(s + 0.08);
      return Math.abs(wrap(Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx))) / 0.16;
    },
    level: (s) => {
      const [i, t] = find(s);
      return ground[i] + (ground[i + 1] - ground[i]) * t;
    },
  };
};

/** 首尾挨得够近就接成一圈。画过头的那一小截去掉，接口才不会打结 */
const ringOf = (l: P[], reach: number): P[] | undefined => {
  const most = Math.min(Math.floor(l.length / 4), 10);
  let best = Infinity,
    cut: [number, number] = [0, 0];
  for (let i = 0; i < most; i++)
    for (let j = 0; j < most; j++) {
      const d = far(l[i], l[l.length - 1 - j]);
      if (d < reach && d + (i + j) * STEP * 0.3 < best) [best, cut] = [d + (i + j) * STEP * 0.3, [i, j]];
    }
  if (best === Infinity) return undefined;
  const k = l.slice(cut[0], l.length - cut[1]);
  return even(far(k[0], k[k.length - 1]) > 0.01 ? [...k, k[0]] : k);
};

/** 每一块、每一根自己的随机数：第几个就是第几号，前后多了几个都不影响它 */
export const luckOf = (seed: number, i: number, j = 0, k = 0) =>
  dice(
    Math.imul(seed + 13, 7919) ^
      Math.imul(i + 1009, 1540483477) ^
      Math.imul(j + 31, 83492791) ^
      Math.imul(k + 7, 19349663),
  );
/** 按它在哪来定的随机数 */
export const luckAt = (seed: number, x: number, z: number) =>
  luckOf(seed, Math.round(x * 100), Math.round(z * 100));

export type RunShape = {
  /** 只点了一下、或者笔迹太短时，给多长一段，米 */ least: number;
  /** 拐多少度以上算拐角，度 */ corner?: number;
  /** 两个节点最少隔多远，米。墙厚的话要大一些 */ apart?: number;
  /** 画得比这还短，就当是直直的一道：一扇还没画满，手抖出来的弯不算弯，不然几个折点上各立一根柱子，挤成一团 */
  short?: number;
};
export const runOf = (site: Site, world: World, o: RunShape): Run => {
  const run: Run = { nodes: [], legs: [] },
    apart = o.apart ?? 0.2;
  let pts: P[] = site.points.map(([x, z]) => ({ x, z })).filter((p, i, l) => !i || far(p, l[i - 1]) > 0.004);
  if (!pts.length) return run;
  /* 太短：拖出了方向就从起笔的地方往前接到够长，只点了一下就往两头接 */
  const drawn = lengthOf(pts),
    chord = far(pts[0], pts[pts.length - 1]);
  if (drawn >= o.least && drawn < (o.short ?? 0) && chord > o.least * 0.5)
    pts = [pts[0], pts[pts.length - 1]];
  if (lengthOf(pts) < o.least) {
    const a = pts[0],
      b = pts[pts.length - 1],
      yaw = far(a, b) > 0.05 ? angle(a, b) : -site.yaw,
      from = far(a, b) > 0.05 ? 0 : -0.5,
      dx = Math.cos(yaw) * o.least,
      dz = Math.sin(yaw) * o.least;
    pts = [from, from + 1].map((k) => ({ x: a.x + dx * k, z: a.z + dz * k }));
  }
  pts = even(pts);
  const total = lengthOf(pts);

  /* 出了地块的、在自己身上来回描的，都断开 */
  const ways: P[][] = [[]];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)],
      q0 = pts[Math.max(0, i - 1)],
      dir = angle(q0, q);
    let again = !world.inside(p.x, p.z);
    for (let j = 0; !again && (i - j) * STEP > 0.42; j++) {
      if (far(pts[j], p) > 0.1) continue;
      const d = Math.abs(Math.cos(dir - angle(pts[Math.max(0, j - 1)], pts[j + 1])));
      again = d > 0.86 && total - (i - j) * STEP > 0.3;
    }
    if (!again) ways[ways.length - 1].push(p);
    else if (ways[ways.length - 1].length) ways.push([]);
  });
  const chains = ways.filter((w) => w.length > 3 && (lengthOf(w) > 0.16 || ways.length === 1));

  type Rough = { pts: P[]; from: number; to: number };
  const rough: Rough[] = [],
    node = (p: P, kind: NodeKind, turn = 0) => {
      run.nodes.push({ ...p, kind, turn, ground: world.height(p.x, p.z) });
      return run.nodes.length - 1;
    };
  for (const chain of chains) {
    const ring = lengthOf(chain) > 1.1 && ringOf(chain, within(site.r * 1.3, 0.2, 0.34)),
      closed = !!ring;
    let l = ring || chain;
    const n = l.length - 1,
      K = Math.min(4, Math.floor(n / 3)),
      /* 首尾相接时，编号绕着圈走 */
      P_ = (i: number) => (closed ? l[((i % n) + n) % n] : l[Math.min(n, Math.max(0, i))]),
      turnAt = (i: number) => wrap(angle(P_(i), P_(i + K)) - angle(P_(i - K), P_(i))),
      least = ((o.corner ?? 42) * Math.PI) / 180,
      found: { i: number; turn: number; p: P }[] = [];
    const list = Array.from({ length: closed ? n : n - 1 }, (_, i) => (closed ? i : i + 1))
      .map((i) => ({ i, turn: turnAt(i) }))
      .filter((c) => Math.abs(c.turn) > least && (closed || (c.i > K && c.i < n - K)))
      .sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn));
    for (const c of list) {
      const near = (a: number) => {
        const d = Math.abs(a - c.i);
        return (closed ? Math.min(d, n - d) : d) * STEP;
      };
      if (found.some((f) => near(f.i) < Math.max(apart, 0.2))) continue;
      /* 手画的拐角总有点圆，用两边的直线把尖找回来 */
      const a = P_(c.i - K - 3),
        b = P_(c.i - 2),
        d = P_(c.i + 2),
        e = P_(c.i + K + 3),
        tip = meet(a, b, d, e),
        here = P_(c.i),
        p = tip && far(tip, here) < 0.14 ? tip : here;
      found.push({ i: c.i, turn: wrap(angle(d, e) - angle(a, b)), p });
    }
    found.sort((a, b) => a.i - b.i);
    const cut = (from: number, to: number, a: P, b: P) => {
      const s: P[] = [a];
      for (let i = from + 1; i < to; i++) s.push(P_(i));
      s.push(b);
      return even(s);
    };
    if (closed && !found.length) {
      l = calm(l, 24, true);
      const k = node(l[0], "seam");
      rough.push({ pts: l, from: k, to: k });
      continue;
    }
    const marks = found.map((f) => ({ ...f, node: node(f.p, "corner", f.turn) }));
    if (closed) {
      marks.push({ ...marks[0], i: marks[0].i + n });
    } else {
      marks.unshift({ i: 0, turn: 0, p: l[0], node: node(l[0], "end") });
      marks.push({ i: n, turn: 0, p: l[n], node: node(l[n], "end") });
    }
    for (let k = 1; k < marks.length; k++) {
      const a = marks[k - 1],
        b = marks[k];
      rough.push({ pts: calm(cut(a.i, b.i, a.p, b.p), 16), from: a.node, to: b.node });
    }
  }

  /* 自己和自己交叉：两段都在交点断开，那里算一个节点 */
  const breaks: { k: number; node: number }[][] = rough.map(() => []);
  for (let a = 0; a < rough.length; a++)
    for (let b = a; b < rough.length; b++) {
      const A = rough[a].pts,
        B = rough[b].pts;
      for (let i = 1; i < A.length; i++)
        for (let j = a === b ? i + 6 : 1; j < B.length; j++) {
          const p = A[i - 1],
            q = A[i],
            u = B[j - 1],
            v = B[j];
          if (Math.abs(p.x - u.x) > 0.12 || Math.abs(p.z - u.z) > 0.12) continue;
          const side = (m: P, n: P, o: P) => (n.x - m.x) * (o.z - m.z) - (n.z - m.z) * (o.x - m.x);
          if (side(p, q, u) * side(p, q, v) >= 0 || side(u, v, p) * side(u, v, q) >= 0) continue;
          const x = meet(p, q, u, v);
          if (!x) continue;
          /* 离现成的节点很近，就让那个节点兼着 */
          let k = run.nodes.findIndex((n) => far(n, x) < apart);
          if (k < 0) k = node(x, "cross");
          else if (run.nodes[k].kind !== "cross") {
            const ends = [rough[a], rough[b]].some((r) => r.from === k || r.to === k);
            if (a !== b && ends && run.nodes[k].kind === "corner" && rough[a].to === rough[b].from) continue;
            run.nodes[k].kind = "cross";
          }
          breaks[a].push({ k: i, node: k });
          breaks[b].push({ k: j, node: k });
        }
    }
  /* 一头碰到了另一段的腰上：也在那里断开，成一个丁字 */
  run.nodes.forEach((n, k) => {
    if (n.kind !== "end") return;
    rough.forEach((r, a) => {
      let best = -1,
        d = 0.11;
      r.pts.forEach((p, i) => {
        const own = r.from === k ? i * STEP : r.to === k ? (r.pts.length - 1 - i) * STEP : 1;
        if (own > 0.5 && far(p, n) < d) [best, d] = [i, far(p, n)];
      });
      if (best < 1 || best > r.pts.length - 2) return;
      n.kind = "cross";
      breaks[a].push({ k: best, node: k });
    });
  });
  rough.forEach((r, a) => {
    const marks = breaks[a]
      .sort((x, y) => x.k - y.k)
      .filter((m, i, l) => !i || l[i - 1].node !== m.node || m.k - l[i - 1].k > 8);
    let from = r.from,
      i0 = 0;
    for (const m of [...marks, { k: r.pts.length - 1, node: r.to }]) {
      const a = run.nodes[from],
        b = run.nodes[m.node],
        s: P[] = [a, ...r.pts.slice(i0 + 1, m.k), b],
        long = lengthOf(s);
      if (long > (from === m.node ? 0.5 : 0.06)) run.legs.push(legOf(even(s), from, m.node, world));
      from = m.node;
      i0 = m.k;
    }
  });
  /* 断成两截又没人用的节点不要立柱 */
  return run;
};

/**
 * 把一段分成几截直的：每截不超过 most 长，离弯线不超过 off 远。横杆、绳子一截一根。
 * 从头一截一截量过去，最后一截长短不定
 */
export const chords = (leg: Leg, most: number, off: number, least = 0.12): number[] => {
  const cuts = [0];
  for (let s = 0; ;) {
    let step = most;
    for (let k = 0; k < 4; k++) {
      const bend = Math.max(leg.bend(s + step * 0.3), leg.bend(s + step * 0.7));
      if ((step * step * bend) / 8 > off) step = Math.sqrt((8 * off) / bend);
    }
    step = Math.max(least, step);
    if (leg.length - s < step * 1.35) break;
    cuts.push((s += step));
  }
  return [...cuts, leg.length];
};
/** 这个数落在两头之间 */
export const within = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
