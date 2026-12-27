/**
 * 东西挨着房子：
 *   墙、篱笆贴着门脸走的那一段不砌，门前也留开；从房子里头穿过去的照旧，两头正好接在墙上；
 *   溪水绕着房子走，中间隔一条草；
 *   路通到长屋，离得最近的那一间开门，路的尽头挪到门口。
 * 房子有多大、门在哪，都从它自己的脚印里读（Foot.hull、Foot.door）。
 */
import type { Foot } from "./types";

type Pt = [x: number, z: number];
type Hull = { x: number; z: number; a: number; b: number; c: number; s: number; round: boolean };
/** 门口踩出来的那一块：正中，朝外的方向，半宽、半深 */
export type Porch = { x: number; z: number; nx: number; nz: number; rx: number; rz: number };
export type Home = {
  hulls: Hull[];
  porches: Porch[];
  /** 外框 */ box: [x0: number, x1: number, z0: number, z1: number];
  key: string;
};

const known = new WeakMap<Foot[], Home | null>();
/** 这一件是不是房子。不是就没有 */
export const homeOf = (feet: Foot[]): Home | undefined => {
  let home = known.get(feet);
  if (home === undefined) known.set(feet, (home = survey(feet)));
  return home ?? undefined;
};
const survey = (feet: Foot[]): Home | null => {
  const hulls = feet
    .filter((f) => f.hull)
    .map((f): Hull => ({
      x: f.x,
      z: f.z,
      a: f.rx,
      b: f.rz,
      c: Math.cos(f.yaw ?? 0),
      s: Math.sin(f.yaw ?? 0),
      round: f.hull === "round",
    }));
  if (!hulls.length) return null;
  const porches = feet
      .filter((f) => f.door)
      .map((f): Porch => ({
        x: f.x,
        z: f.z,
        nx: Math.sin(f.yaw ?? 0),
        nz: Math.cos(f.yaw ?? 0),
        rx: f.rx,
        rz: f.rz,
      })),
    box: Home["box"] = [1e9, -1e9, 1e9, -1e9];
  for (const h of hulls) {
    const r = h.round ? h.a : Math.hypot(h.a, h.b);
    box[0] = Math.min(box[0], h.x - r);
    box[1] = Math.max(box[1], h.x + r);
    box[2] = Math.min(box[2], h.z - r);
    box[3] = Math.max(box[3], h.z + r);
  }
  const cm = (v: number) => Math.round(v * 100);
  return {
    hulls,
    porches,
    box,
    key: [...hulls.flatMap((h) => [h.x, h.z, h.a, h.b, h.s]), ...porches.flatMap((p) => [p.x, p.z, p.nx])]
      .map(cm)
      .join(),
  };
};
/** 离这串点 room 米以内的房子 */
export const homesNear = (homes: Home[], points: Pt[], room: number) =>
  homes.filter(({ box: [x0, x1, z0, z1] }) => {
    let [a0, a1, b0, b1] = [1e9, -1e9, 1e9, -1e9];
    for (const [x, z] of points) {
      a0 = Math.min(a0, x);
      a1 = Math.max(a1, x);
      b0 = Math.min(b0, z);
      b1 = Math.max(b1, z);
    }
    return a0 < x1 + room && a1 > x0 - room && b0 < z1 + room && b1 > z0 - room;
  });

/** 离墙根还有几米，里面是负的；(nx, nz) 是最近那面墙朝外的方向；no 是第几块 */
type Off = { d: number; nx: number; nz: number; no: number };
const offWall = (hulls: Hull[], x: number, z: number): Off => {
  const out: Off = { d: 1e9, nx: 1, nz: 0, no: -1 };
  hulls.forEach((h, no) => {
    const dx = x - h.x,
      dz = z - h.z;
    if (h.round) {
      const l = Math.hypot(dx, dz) || 1e-6;
      if (l - h.a < out.d) Object.assign(out, { d: l - h.a, nx: dx / l, nz: dz / l, no });
      return;
    }
    const u = dx * h.c - dz * h.s,
      v = dx * h.s + dz * h.c,
      qu = Math.abs(u) - h.a,
      qv = Math.abs(v) - h.b,
      inside = qu <= 0 && qv <= 0,
      d = inside ? Math.max(qu, qv) : Math.hypot(Math.max(qu, 0), Math.max(qv, 0));
    if (d >= out.d) return;
    let nu = Math.max(qu, 0) * Math.sign(u),
      nv = Math.max(qv, 0) * Math.sign(v);
    if (inside) [nu, nv] = qu > qv ? [Math.sign(u) || 1, 0] : [0, Math.sign(v) || 1];
    const l = Math.hypot(nu, nv) || 1;
    Object.assign(out, { d, nx: (nu * h.c + nv * h.s) / l, nz: (-nu * h.s + nv * h.c) / l, no });
  });
  return out;
};
/** 离最近的一座房子多远 */
export const offHomes = (homes: Home[], x: number, z: number) =>
  homes.reduce((d, h) => Math.min(d, offWall(h.hulls, x, z).d), 1e9);

/* ---------- 墙和篱笆 ---------- */
/**
 * 墙走到 (x, z)、朝着 (tx, tz)，这里砌不砌。half 是半个墙厚。
 * 顺着墙面走的才让：和墙根之间塞不下一个墙厚的都不要。迎面撞上去的照样砌到底，接口藏在房子里。
 * 门前留开一块；正对着门来的，再远一点就得停
 */
export const shutBy = (homes: Home[], half: number) => {
  const room = Math.min(half + 0.35, Math.max(half * 4, half + 0.16));
  return (x: number, z: number, tx: number, tz: number) =>
    homes.some(({ hulls, porches }) => {
      for (const p of porches) {
        const dx = x - p.x,
          dz = z - p.z,
          out = dx * p.nx + dz * p.nz,
          off = Math.abs(dx * p.nz - dz * p.nx),
          ahead = Math.abs(tx * p.nx + tz * p.nz) > 0.8 ? p.rx * 3.4 : p.rx * 1.5 + half;
        if (off < p.rx * 0.85 + 0.09 && out > -p.rz * 2 && out < ahead) return true;
      }
      const { d, nx, nz } = offWall(hulls, x, z);
      return d > -half && d < room && Math.abs(tx * nx + tz * nz) < 0.5;
    });
};

/* ---------- 溪水 ---------- */
/**
 * 一串点从房子边上绕过去，处处离墙根至少 room 米。点数不变，没挨着的一点不动。
 * 直直穿过房子的，哪一边近就从哪一边绕；一头画进房子里的，停在外面
 */
export const bendRound = (
  l: Pt[],
  homes: Home[],
  room: number,
  /** 离地块的边还有多宽，米。水要多宽才过得去 */ edge: (x: number, z: number) => number,
  wide: number,
): Pt[] => {
  /* 房子靠着地块的边，中间挤不下，就挨近一点；还是过不去，就在房子跟前停住 */
  for (const [k, rim] of [
    [1, wide],
    [0.86, wide],
    [0.72, wide],
    [0.72, wide * 0.5],
  ]) {
    const out = goRound(l, homes, room * k, (x, z) => edge(x, z) > rim);
    if (out) return out;
  }
  return goRound(l, homes, room) ?? l;
};
const step = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  lengthOf = (l: Pt[]) => l.reduce((s, p, i) => s + (i ? step(l[i - 1], p) : 0), 0);
/** 过不去就是空的。不给 open 就不绕，在房子跟前停住 */
const goRound = (
  l: Pt[],
  homes: Home[],
  room: number,
  open?: (x: number, z: number) => boolean,
): Pt[] | undefined => {
  if (l.length < 3) return l;
  const hulls = homes.flatMap((h) => h.hulls),
    /* 门口还有台阶，也算房子的一块 */
    steps = homes.flatMap((h) =>
      h.porches.map((p): Hull => ({ x: p.x, z: p.z, a: p.rx * 0.8, b: p.rx * 0.8, c: 1, s: 0, round: true })),
    ),
    solid = [...hulls, ...steps],
    off = (p: Pt) => offWall(solid, p[0], p[1]),
    far = l.map((p) => off(p).d),
    out = l.slice();
  if (far.every((d) => d >= room)) return l;
  /* 两头伸进屋里的去掉；在屋外、只是挨得太近的，推开一点 */
  let to = out.length;
  while (to > 0 && far[to - 1] < 0.05) to--;
  let from = 0;
  while (from < to && far[from] < 0.05) from++;
  if (to - from < 4) return undefined;
  out.length = to;
  out.splice(0, from);
  const clear = (p: Pt): Pt => {
    let q = p;
    for (let t = 0; t < 4; t++) {
      const o = off(q);
      if (o.d >= room) break;
      q = [q[0] + o.nx * (room - o.d), q[1] + o.nz * (room - o.d)];
    }
    return q;
  };
  const near = (i: number) => off(out[i]).d < room - 1e-3;
  if (!open) {
    /* 长的那一头留下 */
    let [best, at] = [0, 0];
    for (let i = 0; i < out.length; i++) {
      let k = i;
      while (k < out.length && !near(k)) k++;
      if (k - i > best) [best, at] = [k - i, i];
      i = Math.max(i, k);
    }
    return best > 3 ? out.slice(at, at + best) : undefined;
  }
  out[0] = clear(out[0]);
  out[out.length - 1] = clear(out[out.length - 1]);
  for (let i = 1; i < out.length - 1; i++) {
    if (!near(i)) continue;
    let k = i;
    while (k < out.length - 1 && near(k)) k++;
    const way = [1, -1]
      .flatMap((side) => {
        const w = hug(out[i - 1], out[k], side, off, room);
        return w ? [w] : [];
      })
      .sort((a, b) => lengthOf(a) - lengthOf(b))
      .find((w) => w.every((p) => open(...p)));
    if (!way) return undefined;
    const long = lengthOf(way),
      was = lengthOf(l.slice(from + i - 1, from + k + 1)),
      end = k === out.length - 1 && far[from + k] < room,
      start = i === 1 && far[from] < room;
    /* 正对着房子画过来、停在跟前的：多出来的那些点不要了，挤在一起会堆一堆石头 */
    if (long < was * 0.5 && (end || start)) {
      if (end) {
        out.length = i;
        break;
      }
      out.splice(0, k);
      from += k;
      i = 0;
      continue;
    }
    /* 每一点挪到绕路上离它最近的地方，只往前不往回。不按几成来分：不然接着往下画，前面的会跟着挪 */
    for (let j = i, at = 0; j < k; j++) {
      let least = Infinity;
      for (let q = at; q < way.length; q++) {
        const d = step(way[q], out[j]);
        if (d < least) [least, at] = [d, q];
      }
      out[j] = way[at];
    }
    /* 拐进拐出的地方抹圆：前后各带上一小段，抹一下，碰到房子再推开 */
    const pad = Math.round(0.7 / Math.max(0.02, step(l[0], l[1]))),
      p0 = Math.max(1, i - pad),
      p1 = Math.min(out.length - 1, k + pad);
    for (let t = 0; t < 26; t++) {
      let [px, pz] = out[p0 - 1];
      for (let j = p0; j < p1; j++) {
        const [x, z] = out[j],
          q = out[j + 1],
          m: Pt = [(px + x * 2 + q[0]) / 4, (pz + z * 2 + q[1]) / 4],
          o = off(m);
        [px, pz] = [x, z];
        if (o.d < room) {
          m[0] += o.nx * (room - o.d);
          m[1] += o.nz * (room - o.d);
        }
        out[j] = m;
      }
    }
    i = k;
  }
  return out.length > 3 ? out : undefined;
};
/** 贴着“离墙根 room 米”的那条线，从 a 走到 b。side 是把房子留在左手边还是右手边 */
const hug = (a: Pt, b: Pt, side: number, off: (p: Pt) => Off, room: number): Pt[] | undefined => {
  const out: Pt[] = [a],
    hop = 0.05,
    e = off(b),
    /* 终点也挪到那条线上来比，不然会擦肩而过，一圈圈走下去 */
    end: Pt = [b[0] + e.nx * (room - e.d), b[1] + e.nz * (room - e.d)];
  let p = a;
  for (let i = 0; i < 400; i++) {
    const o = off(p),
      q: Pt = [p[0] + o.nz * hop * side, p[1] - o.nx * hop * side],
      w = off(q);
    q[0] += w.nx * (room - w.d);
    q[1] += w.nz * (room - w.d);
    p = q;
    out.push(p);
    if (Math.hypot(p[0] - end[0], p[1] - end[1]) < hop * 1.5) return [...out, b];
  }
  return undefined;
};

/* ---------- 路和长屋 ---------- */
/** 路碰到房子的一处：在第几点，和墙碰在哪，走进去还是走出来 */
export type Knock = { at: number; x: number; z: number; way: 1 | -1; bay: number; side: number };
/** 隔 gap 米以内补一个点。原来的点都还在 */
export const fine = (points: Pt[], gap: number): Pt[] => {
  const out: Pt[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / gap));
    for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    out.push(b);
  }
  return out;
};
/** 路在哪几处敲门。points 是匀着取过点的 */
const knocks = (l: Pt[], { hulls }: Home): Knock[] => {
  const TOUCH = 0.06,
    /** 差这么远没画到的，也算通到了 */ SHORT = 0.5,
    offs = l.map((p) => offWall(hulls, ...p)),
    out: Knock[] = [],
    knock = (at: number, way: 1 | -1) => {
      const { nx, nz, no } = offs[at],
        h = hulls[no],
        [x, z] = l[at];
      /* 一间一个方块，按顺序排的：看离哪一间的墙正中最近 */
      const near = (side: number) => {
        const far = bays.map((b) => Math.hypot(b.x + b.s * b.b * side - x, b.z + b.c * b.b * side - z)),
          least = Math.min(...far);
        return { bay: far.indexOf(least), side, least };
      };
      if (!bays.length) return;
      /* 敲在小塔楼的圆墙上，算敲它背后那一间：那间开了门，塔楼自己会让到隔壁去 */
      if (h.round) {
        const [a, b] = [near(1), near(-1)],
          { bay, side } = a.least < b.least ? a : b;
        out.push({ at, x, z, way, bay, side });
        return;
      }
      /* 从山墙那头来的不管：山墙上没有门 */
      const v = nx * h.s + nz * h.c;
      if (Math.abs(v) < 0.7) return;
      const { bay, side } = near(Math.sign(v));
      out.push({ at, x, z, way, bay, side });
    },
    bays = hulls.filter((h) => !h.round),
    last = l.length - 1,
    /* 尽头是朝着房子来的，不是顺着墙根走的 */
    faces = (i: number, k: number) => offs[Math.min(last, Math.max(0, i + k * 8))].d > offs[i].d + 0.12;
  if (offs[0].d >= TOUCH && offs[0].d < SHORT && faces(0, 1)) knock(0, -1);
  for (let i = 1; i <= last; i++) {
    if (offs[i].d < TOUCH && offs[i - 1].d >= TOUCH) knock(i - 1, 1);
    if (offs[i].d >= TOUCH && offs[i - 1].d < TOUCH) knock(i, -1);
  }
  if (offs[last].d >= TOUCH && offs[last].d < SHORT && faces(last, -1)) knock(last, 1);
  return out;
};
const GRAIN = 0.05;
/** 一条路敲了这座长屋的哪几间门 */
export const gatesFor = (points: Pt[], home: Home) =>
  knocks(fine(points, GRAIN), home).map((k): [number, number] => [k.bay, k.side]);
/** 路的尽头挪到门口：离门还有一段的时候就慢慢偏过去。门已经开好了，porches 里有它 */
export const toDoor = (points: Pt[], home: Home): Pt[] => {
  if (!home.porches.length) return points;
  const l = fine(points, GRAIN),
    list = knocks(l, home);
  if (!list.length) return points;
  const out = l.slice(),
    /* 没动过的地方还用笔迹上原来那几个点，铺好的石头才不会跟着变 */
    real = new Set(points),
    cut: [number, number][] = [];
  list.forEach((k, n) => {
    const p = home.porches.reduce((a, b) =>
        Math.hypot(b.x - k.x, b.z - k.z) < Math.hypot(a.x - k.x, a.z - k.z) ? b : a,
      ),
      /* 正好停在踏脚石前面 */
      goal: Pt = [p.x + p.nx * p.rz * 0.3, p.z + p.nz * p.rz * 0.3],
      [dx, dz] = [goal[0] - k.x, goal[1] - k.z],
      far = Math.hypot(dx, dz);
    if (far > 1.3) return;
    const reach = Math.round((0.7 + far) / GRAIN);
    for (let i = 0; i <= reach; i++) {
      const at = k.at - i * k.way;
      if (at < 0 || at > l.length - 1) break;
      const t = 1 - i / reach,
        w = t * t * (3 - 2 * t);
      out[at] = [out[at][0] + dx * w, out[at][1] + dz * w];
    }
    /* 屋里头的那一截不用铺。穿过去的，两扇门之间留一条直线 */
    const other = list[n + k.way];
    cut.push(
      k.way > 0 ? [k.at + 1, other ? other.at - 1 : l.length - 1] : [other ? other.at + 1 : 0, k.at - 1],
    );
  });
  return out.filter((p, i) => (p !== l[i] || real.has(p)) && !cut.some(([a, b]) => i >= a && i <= b));
};
