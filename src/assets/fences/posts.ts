import { place } from "../../engine/kit/clay";
import type { Block, Foot, Site, World } from "../../engine/things/types";
import { chords, runOf, type Leg, type Run } from "./run";

/** 一根柱子要立的地方 */
export type Stand = {
  x: number;
  z: number;
  /** 面朝哪：两边横杆的平均方向，弧度（和 yaw 一样算） */ yaw: number;
  /** 在拐角、交叉、两头上 */ key: boolean;
  /** 顺着的地面和真的地面差多少，柱子要长出来这么多 */ lift: number;
};
/** 两根柱子之间的一档 */
export type Bay = { a: number; b: number; leg: Leg; s0: number; s1: number };
/**
 * 沿着一笔立柱子：节点上一定有一根，中间匀着分。弯的地方分得密，横杆才不会切到弯外面去。
 * gap 是最多隔多远，off 是横杆最多离开笔迹多远。
 */
export const postsAlong = (
  site: Site,
  world: World,
  o: { gap: number; off: number; least: number; apart?: number; tight?: number; short?: number },
): { run: Run; stands: Stand[]; bays: Bay[] } => {
  const run = runOf(site, world, { least: o.least, apart: o.apart, short: o.short }),
    stands: Stand[] = [],
    bays: Bay[] = [],
    at = new Map<number, number>(),
    dirs: [number, number][][] = [],
    stand = (x: number, z: number, level: number, key: boolean) => {
      stands.push({ x, z, yaw: 0, key, lift: level - world.height(x, z) });
      dirs.push([]);
      return stands.length - 1;
    },
    nodeStand = (k: number) => {
      const old = at.get(k);
      if (old !== undefined) return old;
      const n = run.nodes[k],
        made = stand(n.x, n.z, n.ground, true);
      at.set(k, made);
      return made;
    };
  for (const leg of run.legs) {
    const cuts = chords(leg, o.gap, o.off, o.tight ?? 0.14);
    let last = nodeStand(leg.from);
    for (let i = 1; i < cuts.length; i++) {
      const p = leg.at(cuts[i]),
        next = i === cuts.length - 1 ? nodeStand(leg.to) : stand(p.x, p.z, leg.level(cuts[i]), false),
        [a, b] = [stands[last], stands[next]],
        d = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        dir: [number, number] = [(b.x - a.x) / d, (b.z - a.z) / d];
      bays.push({ a: last, b: next, leg, s0: cuts[i - 1], s1: cuts[i] });
      dirs[last].push(dir);
      dirs[next].push(dir);
      last = next;
    }
  }
  stands.forEach((s, i) => {
    let [x, z] = dirs[i][0] ?? [1, 0];
    /* 十字路口上对着第一段就好，两段的取中间 */
    if (dirs[i].length === 2) [x, z] = [x + dirs[i][1][0], z + dirs[i][1][1]];
    if (Math.hypot(x, z) < 0.2) [x, z] = dirs[i][0];
    s.yaw = -Math.atan2(z, x);
  });
  return { run, stands, bays };
};

/**
 * 哪几个点上真的立柱子。弯的地方分得密，根根都立就挤成一堆：两头、拐角一定有，中间隔够 gap 才再立一根；
 * 挨着头的那根太近就不要。接着门的那一头（join）门自己有柱子，也不立
 */
export const pillarsAt = (
  { stands, bays }: { stands: Stand[]; bays: Bay[] },
  gap: number,
  join: { start?: unknown; end?: unknown } = {},
): boolean[] => {
  const up = stands.map((p) => p.key);
  let gone = 0,
    last = -1;
  for (const { a, b, s0, s1 } of bays) {
    if (stands[a].key) [gone, last] = [0, -1];
    gone += s1 - s0;
    if (stands[b].key) {
      if (last >= 0 && gone < gap * 0.42) up[last] = false;
    } else if (gone > gap * 0.72) {
      up[b] = true;
      [gone, last] = [0, b];
    }
  }
  if (bays.length) {
    if (join.start) up[bays[0].a] = false;
    if (join.end) up[bays[bays.length - 1].b] = false;
  }
  return up;
};

/** 一档的几个数：方向、多长、两头地面多高 */
export type Span = {
  dx: number;
  dz: number;
  flat: number;
  tx: number;
  tz: number;
  yaw: number;
  /** 两头顺好的地面 */ ya: number;
  yb: number;
  /** 走到几成处的平面位置、顺好的地面、真的地面 */
  at(t: number): { x: number; z: number; level: number; ground: number };
};
export const spanOf = (world: World, A: Stand, B: Stand): Span => {
  const dx = B.x - A.x,
    dz = B.z - A.z,
    flat = Math.hypot(dx, dz) || 1e-6,
    ya = world.height(A.x, A.z) + A.lift,
    yb = world.height(B.x, B.z) + B.lift;
  return {
    ...{ dx, dz, flat, ya, yb },
    tx: dx / flat,
    tz: dz / flat,
    yaw: -Math.atan2(dz, dx),
    at: (t) => {
      const x = A.x + dx * t,
        z = A.z + dz * t;
      return { x, z, level: ya + (yb - ya) * t, ground: world.height(x, z) };
    },
  };
};
/** 横着的一根搭在一档上：从 f0 走到 f1（几成处），离顺好的地面 h0、h1 高，out 往前后挪多少。long 是零件自己多长 */
export const lieAcross = (
  s: Span,
  o: {
    from?: number;
    to?: number;
    h0: number;
    h1?: number;
    out?: number;
    long: number;
    thick?: number;
    roll?: number;
  },
) => {
  const f0 = o.from ?? 0,
    f1 = o.to ?? 1,
    p = s.at(f0),
    q = s.at(f1),
    y0 = p.level + o.h0,
    y1 = q.level + (o.h1 ?? o.h0),
    m = s.at((f0 + f1) / 2),
    flat = s.flat * (f1 - f0),
    out = o.out ?? 0,
    k = o.thick ?? 1;
  /* 先绕着自己滚，再抬起来：反过来的话，斜着的一根会滚到别的方向去 */
  return place(
    [m.x - s.tz * out, (y0 + y1) / 2 - m.ground, m.z + s.tx * out],
    s.yaw,
    1,
    0,
    Math.atan2(y1 - y0, flat),
  ).multiply(place([0, 0, 0], 0, [Math.hypot(flat, y1 - y0) / o.long, k, k], o.roll ?? 0));
};
/** 一档脚下的土和草，外加挡球的一排细柱子 */
export const underBay = (
  s: Span,
  o: { half: number; top: number; bare?: number; lush?: number; dark?: number; every?: number },
): { feet: Foot[]; blocks: Block[] } => {
  const n = Math.max(1, Math.round(s.flat / (o.every ?? 0.1))),
    feet: Foot[] = [],
    blocks: Block[] = [];
  for (let i = 0; i < n; i++) {
    const { x, z } = s.at((i + 0.5) / n);
    feet.push({
      ...{ x, z, yaw: s.yaw },
      rx: Math.max(o.half, (s.flat / n) * 0.62),
      rz: o.half,
      bare: o.bare ?? 0.05,
      lush: o.lush ?? -0.45,
      dark: o.dark ?? 0.25,
    });
    blocks.push({ t: "post", x, z, r: Math.max(0.028, o.half), top: o.top });
  }
  return { feet, blocks };
};
