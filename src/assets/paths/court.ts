import * as T from "three";
import { hash } from "../../engine/random";
import { lotOf, tideOf, type Lot } from "../../engine/things/lot";
import type { Block, Foot, Knob, Laid, Put, Site, Values, World } from "../../engine/things/types";

/**
 * 首尾一碰、铺成一整片时，几样东西共用的：
 * 都在“自己的坐标”里排（见 things/lot.ts），排完由 spread 整块搬到地上。
 * 排一次就留着，拖着挪、转的时候一块石头都不用重做。
 */
type P = [x: number, z: number];

/** 铺满的开关，每一样都有 */
export const FILL: Knob = { lot: true, t: "tog", key: "whole", name: "画成一圈就铺满", at: true };
/** 这一笔要铺满的话，铺哪一块 */
export const courtOf = (site: Site, v: Values, world: World, keep: number) =>
  v.whole === false ? undefined : lotOf(site, world, keep);

/** 自己的坐标里，(x, z) 离别人占着的地方多远 */
export type Bar = (x: number, z: number) => number;
const known = new Map<string, Laid>();
/** 照着这块地排一遍，再搬到地上。make 里全用自己的坐标 */
export const spread = (id: string, site: Site, v: Values, lot: Lot, make: (bar?: Bar) => Laid): Laid => {
  const { keep } = site,
    bar: Bar | undefined = keep && ((x, z) => keep(...lot.out(x, z))),
    key = `${id}|${site.seed}|${JSON.stringify(v)}|${lot.key}`;
  let mine = bar ? undefined : known.get(key);
  if (!mine) {
    mine = make(bar);
    if (!bar) known.set(key, mine);
    for (const k of known.keys()) {
      if (known.size <= 24) break;
      known.delete(k);
    }
  }
  const go = new T.Matrix4().makeRotationY(lot.turn).setPosition(lot.out(0, 0)[0], 0, lot.out(0, 0)[1]),
    tide = tideOf(lot),
    move = <V extends { x: number; z: number }>(q: V): V => {
      const [x, z] = lot.out(q.x, q.z);
      return { ...q, x, z };
    };
  return {
    lot,
    own: mine.own,
    puts: mine.puts.map((p): Put => {
      const [x, z] = [p.m.elements[12], p.m.elements[14]];
      return {
        ...p,
        m: go.clone().multiply(p.m),
        /* 一块接一块：同样深的也前后差一点点 */
        late: (p.late ?? 0) + tide(x, z) + hash(Math.round(x * 90), Math.round(z * 90), 7) * 70,
      };
    }),
    feet: mine.feet.map((f): Foot => ({ ...move(f), yaw: (f.yaw ?? 0) + lot.turn })),
    skirt: mine.skirt && { spots: mine.skirt.spots?.map(move) },
    blocks: mine.blocks?.map((b): Block =>
      b.t === "slab" ? { ...move(b), yaw: b.yaw + lot.turn } : move(b),
    ),
    pools: mine.pools?.map((p) => ({
      ...p,
      beads: p.beads.map(move),
      shore: p.shore?.map((l) => l.map(([x, z]) => lot.out(x, z))),
    })),
  };
};

/**
 * 整片的底子：外圈一溜小圆贴着边，里面铺满大圆，合起来正好盖住这块地。
 * 每个圆都不大，橡皮擦掉一角时，那一角的草才长得回来。back 是往里收多少
 */
export const floor = (
  lot: Lot,
  seed: number,
  foot: Omit<Foot, "x" | "z" | "rx" | "rz">,
  back = 0,
  bar?: Bar,
): Foot[] => {
  const R = Math.max(0.15, Math.min(0.5, Math.sqrt(lot.area / 330))),
    q = Math.min(R, lot.most * 0.6),
    out: Foot[] = [],
    add = (x: number, z: number, r: number) => {
      const room = bar ? Math.min(r, bar(x, z)) : r;
      if (room > 0.03) out.push({ x, z, rx: room, rz: room, ...foot });
    };
  lot.rims(q + back, q * 0.62).forEach((l, k) =>
    l.at.forEach((p, i) => {
      /* 忽大忽小一点点，土边才不像圆规画的 */
      add(p.x, p.z, q * (0.95 + 0.09 * hash(i, k, seed + 3)));
    }),
  );
  const [x0, z0, x1, z1] = lot.box,
    hop = R * 1.5;
  for (let j = 0, z = z0; z <= z1; j++, z += hop * 0.866)
    for (let x = x0 + (j % 2) * hop * 0.5; x <= x1; x += hop)
      if (lot.deep(x, z) > q * 1.15 + back) add(x, z, Math.min(R * 1.05, lot.deep(x, z) - back));
  return out;
};
/** 能滚上去的台面：一排排长条拼起来 */
export const plates = (lot: Lot, top: number, back = 0): Block[] => {
  const [x0, z0, x1, z1] = lot.box,
    n = Math.max(3, Math.min(24, Math.ceil((z1 - z0) / 0.22))),
    step = (z1 - z0) / n,
    out: Block[] = [];
  for (let j = 0; j < n; j++) {
    const z = z0 + (j + 0.5) * step;
    let from: number | undefined;
    for (let x = x0; x <= x1 + 0.05; x += 0.05) {
      const on = x <= x1 && lot.deep(x, z) > back;
      if (on && from === undefined) from = x;
      if (on || from === undefined) continue;
      if (x - from > 0.1)
        out.push({
          t: "slab",
          x: (from + x - 0.05) / 2,
          z,
          rx: (x - 0.05 - from) / 2,
          rz: step * 0.52,
          yaw: 0,
          top,
        });
      from = undefined;
    }
  }
  return out;
};
/** 包住这些点的最小凸多边形 */
export const wrap = (l: P[]): P[] => {
  const s = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    half = (q: P[]) => {
      const h: P[] = [];
      for (const p of q) {
        while (
          h.length > 1 &&
          (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) -
            (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <=
            1e-9
        )
          h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    };
  return [...half(s), ...half(s.reverse())];
};
/** 压边的一块：顺着外沿的一小段，正中在 (x, z)，(nx, nz) 朝外。o 是绕着正中的轮廓 */
export type Edging = { x: number; z: number; nx: number; nz: number; long: number; o: P[]; no: number };
/** 沿着外沿排一圈，一块多长由 pace(第几块) 定，最后凑成整圈。wide 是往里多宽 */
export const edging = (
  lot: Lot,
  wide: number,
  gap: number,
  pace: (i: number) => number,
  o: {
    /** 离外沿留多少 */ out?: number;
    /** 一块最多拐多少弧度，再拐就断开：急弯的地方短一点才圆 */ turn?: number;
  } = {},
): Edging[] => {
  const { out = 0, turn = 9 } = o;
  const made: Edging[] = [];
  let no = 0;
  for (const rim of lot.rims(wide / 2 + out, 0.03)) {
    const n = rim.at.length,
      step = rim.long / n,
      cuts = [0],
      /* 走到第几个点时一共拐了多少 */
      bent = [0];
    for (let i = 0; i < n; i++) {
      const [a, b] = [rim.at[i], rim.at[(i + 1) % n]];
      bent.push(bent[i] + Math.abs(Math.asin(Math.min(1, Math.max(-1, a.nx * b.nz - a.nz * b.nx)))));
    }
    while (cuts[cuts.length - 1] < rim.long - 1e-6 && cuts.length < 4000) {
      const from = cuts[cuts.length - 1],
        want = Math.max(0.03, pace(no + cuts.length - 1)),
        i0 = Math.floor(from / step);
      let i1 = Math.floor((from + want) / step);
      while (i1 * step - from > want * 0.42 && (bent[Math.min(n, i1)] ?? 0) - bent[Math.min(n, i0)] > turn)
        i1--;
      cuts.push(Math.min(from + want, Math.max((i1 + 1) * step, from + 0.03)));
    }
    /* 最后一块多半不满：多一块少一块，哪样改得少就哪样，再一起匀一匀 */
    const over = cuts[cuts.length - 1] - rim.long,
      last = cuts[cuts.length - 1] - cuts[cuts.length - 2];
    if (over > last / 2 && cuts.length > 5) cuts.pop();
    const k = rim.long / cuts[cuts.length - 1],
      at = (s: number) => {
        const t = (((s / step) % n) + n) % n,
          i = Math.floor(t),
          f = t - i,
          [a, b] = [rim.at[i % n], rim.at[(i + 1) % n]],
          nx = a.nx + (b.nx - a.nx) * f,
          nz = a.nz + (b.nz - a.nz) * f,
          l = Math.hypot(nx, nz) || 1;
        return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, nx: nx / l, nz: nz / l };
      };
    for (let i = 0; i + 1 < cuts.length; i++) {
      const s0 = cuts[i] * k + gap / 2,
        s1 = cuts[i + 1] * k - gap / 2,
        parts = s1 - s0 > 0.16 ? 4 : 2,
        mid = at((s0 + s1) / 2),
        pts: P[] = [];
      for (let q = 0; q <= parts; q++) {
        const p = at(s0 + ((s1 - s0) * q) / parts);
        for (const side of [wide / 2, -wide / 2])
          pts.push([p.x + p.nx * side - mid.x, p.z + p.nz * side - mid.z]);
      }
      made.push({ ...mid, long: s1 - s0, o: wrap(pts), no: no++ });
    }
  }
  return made;
};
/** 换一套转了 face 的横竖来量：a 横、b 竖，从正中量起，这块地（往里退 back）从哪到哪 */
export const spanIn = (lot: Lot, face: number, back: number) => {
  const c = Math.cos(face),
    s = Math.sin(face),
    out = { a0: 1e9, a1: -1e9, b0: 1e9, b1: -1e9 };
  for (const l of lot.rims(back, 0.06))
    for (const p of l.at) {
      const [x, z] = [p.x - lot.mid.x, p.z - lot.mid.z],
        a = x * c - z * s,
        b = x * s + z * c;
      out.a0 = Math.min(out.a0, a);
      out.a1 = Math.max(out.a1, a);
      out.b0 = Math.min(out.b0, b);
      out.b1 = Math.max(out.b1, b);
    }
  return out;
};
/** 正中摆花样的地方够不够大：最多给到多大的半径，不够就是 0 */
export const roomFor = (lot: Lot, want: number, edge: number, least: number, bar?: Bar) => {
  const { x, z, d } = lot.mid,
    free = Math.min(d - edge, bar ? bar(x, z) : 9) * 0.72,
    R = Math.min(want, free);
  return R >= least ? R : 0;
};
