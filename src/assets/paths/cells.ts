import { dice } from "../../engine/kit/clay";
import type { World } from "../../engine/things/types";
import { luckOf, Shelf, type Track } from "../../engine/things/track";

type P = [number, number];
/** 铺满一条路的一块：中心、绕着中心的轮廓、差不多大的椭圆 */
export type Cell = {
  x: number;
  z: number;
  o: P[];
  rx: number;
  rz: number;
  yaw: number;
  area: number;
  /** 它是第几块，路变长也不变 */ no: number;
};

/** 用一条直线裁掉外面的：留下 n·p <= d 的一半 */
export const clip = (o: P[], nx: number, nz: number, d: number): P[] => {
  const out: P[] = [];
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length],
      sa = a[0] * nx + a[1] * nz - d,
      sb = b[0] * nx + b[1] * nz - d;
    if (sa <= 0) out.push(a);
    if (sa < 0 !== sb < 0 && sa !== sb) {
      const t = sa / (sa - sb);
      /* b 差一丝就在线上时，t 会凑成整整的 1：它自己算外面、不会再放，这里不补就丢了一个角 */
      if (t > 0 && (t < 1 || sb > 0)) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
};
/** 面积、重心，还有长轴朝哪、两头各多长 */
export const measure = (o: P[]) => {
  let area = 0,
    x = 0,
    z = 0;
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length],
      k = a[0] * b[1] - b[0] * a[1];
    area += k / 2;
    x += ((a[0] + b[0]) * k) / 6;
    z += ((a[1] + b[1]) * k) / 6;
  });
  if (Math.abs(area) < 1e-9) return { area: 0, x: o[0]?.[0] ?? 0, z: o[0]?.[1] ?? 0 };
  return { area: Math.abs(area), x: x / area, z: z / area };
};
/** 每条边往里退 g */
const inset = (o: P[], g: number) => {
  const m = measure(o);
  let out = o;
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) return;
    let nx = (b[1] - a[1]) / l,
      nz = (a[0] - b[0]) / l;
    if ((a[0] - m.x) * nx + (a[1] - m.z) * nz < 0) [nx, nz] = [-nx, -nz];
    out = clip(out, nx, nz, a[0] * nx + a[1] * nz - g);
  });
  return out;
};

type Seed = { x: number; z: number; w: number };
/** 路上的一块：直路上走了多远、第几号、铺没铺到、那里的弯道拉长了几成 */
type Stone = Seed & { s: number; no: number; laid: boolean; pull: number };
type Shape = { /** 路的半宽 */ half: number; /** 一块多大，米 */ size: number; vary: number };
/** 离 s 近的那些点把它围成多大一块。大的往小的那边多占一点 */
const around = (s: Seed, others: Seed[]): P[] => {
  const R = s.w * 2.6;
  let c: P[] = Array.from({ length: 12 }, (_, i) => [
    s.x + Math.cos((i / 12) * 6.2832) * R,
    s.z + Math.sin((i / 12) * 6.2832) * R,
  ]);
  for (const q of others) {
    const dx = q.x - s.x,
      dz = q.z - s.z,
      d2 = dx * dx + dz * dz;
    if (q === s || d2 > (R + q.w * 2.6) ** 2 || d2 < 1e-9) continue;
    const d = Math.sqrt(d2),
      m = (d2 + s.w * s.w - q.w * q.w) / (2 * d),
      nx = dx / d,
      nz = dz / d;
    c = clip(c, nx, nz, s.x * nx + s.z * nz + m);
    if (c.length < 3) return [];
  }
  return c;
};

/**
 * 一条没有尽头的直路上，石头都在哪：x 是走了多远，z 是往旁边偏多少。
 * 先放大的，后放小的，小的正好塞进空当；再挪几遍，让每个点都待在自己那块的正中。
 * 做成首尾接得上的一长截，用完了从头再来：路画到多长，前面的石头都还是那几块，
 * 隔好几米才重复一次，而且每一块还各有各的棱角和深浅，看不出来。
 */
const strips = new Map<string, { long: number; seeds: Seed[] }>();
const stripOf = (seed: number, o: Shape) => {
  const key = [seed, o.half, o.size, o.vary].join(),
    old = strips.get(key);
  if (old) return old;
  const long = Math.max(3.2, o.size * 18),
    r = dice(seed * 71 + 43),
    seeds: Seed[] = [],
    close = new Shelf<Seed>(o.size * (1.3 + o.vary)),
    /* 首尾相接：靠近两头的，在另一头也记一份 */
    twins = (s: Seed) => [s, { ...s, x: s.x - long }, { ...s, x: s.x + long }];
  for (const pass of [0, 1, 2]) {
    const big = [1.12, 0.82, 0.5][pass];
    if (pass === 2 && o.vary < 0.15) break;
    for (let miss = 0; miss < 420 && seeds.length < 900;) {
      const x = r() * long,
        z = r.of(-0.93, 0.93) * o.half,
        w = (o.size / 2) * (1 + (big - 0.9) * (0.4 + o.vary) * 1.2 + (r() - 0.5) * 0.3 * o.vary);
      if (close.near(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < (q.w + w) * (pass === 2 ? 1 : 0.92))) {
        miss++;
        continue;
      }
      const s = { x, z, w };
      seeds.push(s);
      for (const q of twins(s)) close.add(q);
      miss = 0;
    }
  }
  for (let k = 0; k < 6; k++) {
    const all = seeds.flatMap(twins).filter((q) => q.x > -o.size * 4 && q.x < long + o.size * 4);
    for (const s of seeds) {
      let c = around(s, all);
      for (const side of [1, -1]) c = clip(c, 0, side, o.half);
      if (c.length < 3) continue;
      const m = measure(c);
      s.x += (m.x - s.x) * 0.8;
      s.z += (m.z - s.z) * 0.8;
    }
  }
  seeds.sort((a, b) => a.x - b.x);
  const made = { long, seeds };
  if (strips.size > 24) strips.clear();
  strips.set(key, made);
  return made;
};

/**
 * 把一条路分成大小不一的块：把直路上的点沿着这条路弯过来，再按点分块，块与块之间退出一样宽的缝。
 * 路怎么弯、怎么交叉都只算一整片路面，所以不会叠两层。
 * 尽头以外的点也算进来（只算，不铺）：最后一块的边早就定好了，路再往前画，它不用改样子。
 */
export const cobble = (
  t: Track,
  seed: number,
  o: Shape & { gap: number },
  world: World,
  /** 离别人占着的地方还有多远，见 Site.keep */ keep?: (x: number, z: number) => number,
): { cells: Cell[]; /** 还没铺到的那几块 */ next: Cell[] } => {
  const strip = stripOf(seed, o),
    { half } = o,
    reach = half + o.size * 2.5,
    all: Stone[] = [],
    close = new Shelf<Stone>(o.size * (2.6 + o.vary)),
    /** 直路上的 (s, q) 弯到这条路上是哪里；那里被拉长了几成 */
    spot = (s: number, q: number) => {
      const e = 0.04,
        a = t.at(s - e, q),
        b = t.at(s + e, q),
        { x, z } = t.at(s, q),
        /* 走出两头的，差不多整块都落在圆头里才铺 */
        over = s < 0 ? -s : Math.max(0, s - t.length);
      return { x, z, s, over, pull: Math.hypot(b.x - a.x, b.z - a.z) / (2 * e) };
    };
  for (let turn = -1; turn * strip.long < t.length + reach; turn++)
    strip.seeds.forEach((q, i) => {
      const s = q.x + turn * strip.long;
      if (s < -reach || s > t.length + reach) return;
      const { over, ...p } = spot(s, q.z),
        laid = !over || Math.hypot(over, q.z) + (s < 0 ? 0 : q.w * 0.35) < half * 0.95;
      /* 急弯里侧、交叉的地方会挤到一起，后来的让 */
      if (close.near(p.x, p.z).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < (b.w + q.w) * 0.64)) return;
      const made = { ...p, w: q.w, no: turn * strip.seeds.length + i, laid };
      close.add(made);
      all.push(made);
    });
  /* 弯道外侧拉得太开，补几块小的 */
  for (let j = 0; j * o.size < t.length; j++) {
    const r = luckOf(seed + 5, j);
    for (let i = 0; i < 14; i++) {
      const s = (j + r()) * o.size,
        q = r.of(-0.9, 0.9) * half,
        w = (o.size / 2) * r.of(0.6, 0.95),
        { over, ...p } = spot(s, q);
      if (over || p.pull < 1.1) continue;
      if (close.near(p.x, p.z).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < (b.w + w) * 0.96)) continue;
      const made = { ...p, w, no: 100000 + j * 32 + i, laid: true };
      close.add(made);
      all.push(made);
    }
  }
  const cellOf = (s: Stone): P[] => {
    /* 没铺到的只管得着尽头那几块，管不着绕回来以后碰上的老路面 */
    let c = around(
      s,
      close.near(s.x, s.z).filter((b) => b.laid || b.s < 0 || s.s > t.length - o.size * 4),
    );
    if (c.length < 3) return [];
    /* 伸到路外面的角，照着那里的路边切掉；伸出地块的，齐着边沿切掉 */
    for (let k = 0; k < 10; k++) {
      let worst: { d: number; nx: number; nz: number; far: number } | undefined;
      for (const p of c) {
        const a = t.away(p[0], p[1]),
          q = t.steps[a.i],
          /* 起笔那头是圆的；尽头以外，路边先当成直着接出去的 */
          end = a.i === t.steps.length - 1 && (p[0] - q.x) * q.dx + (p[1] - q.z) * q.dz > 0,
          side = (p[1] - q.z) * q.dx - (p[0] - q.x) * q.dz,
          out = (end ? Math.abs(side) : a.d) - half;
        if (out > 0.004 && out > (worst?.d ?? 0)) {
          const k = Math.sign(side) || 1,
            [nx, nz] = end ? [-q.dz * k, q.dx * k] : [(p[0] - q.x) / a.d, (p[1] - q.z) / a.d];
          worst = { d: out, nx, nz, far: q.x * nx + q.z * nz + half };
        }
        const rim = world.edge ? BRINK - world.edge(p[0], p[1]) : -1;
        if (rim > 0.003 && rim > (worst?.d ?? 0)) {
          const e = 0.01,
            gx = world.edge!(p[0] - e, p[1]) - world.edge!(p[0] + e, p[1]),
            gz = world.edge!(p[0], p[1] - e) - world.edge!(p[0], p[1] + e),
            l = Math.hypot(gx, gz) || 1,
            [nx, nz] = [gx / l, gz / l];
          worst = { d: rim, nx, nz, far: p[0] * nx + p[1] * nz - rim };
        }
      }
      if (keep)
        for (const p of c) {
          /* 铺到广场、水边就齐着那里切掉，两边正好接上 */
          const over = -keep(p[0], p[1]);
          if (over < 0.004 || over < (worst?.d ?? 0)) continue;
          const e = 0.012,
            gx = keep(p[0] - e, p[1]) - keep(p[0] + e, p[1]),
            gz = keep(p[0], p[1] - e) - keep(p[0], p[1] + e),
            l = Math.hypot(gx, gz) || 1,
            [nx, nz] = [gx / l, gz / l];
          worst = { d: over, nx, nz, far: p[0] * nx + p[1] * nz - over };
        }
      if (!worst) break;
      c = clip(c, worst.nx, worst.nz, worst.far);
      if (c.length < 3) return [];
    }
    return c;
  };
  const out: { cells: Cell[]; next: Cell[] } = { cells: [], next: [] };
  for (const s of all) {
    const c = inset(cellOf(s), o.gap / 2);
    if (c.length < 3) continue;
    const m = measure(c);
    if (m.area < (o.size * 0.2) ** 2 || !world.inside(m.x, m.z)) continue;
    (s.laid ? out.cells : out.next).push(cellAt(c, m, s.no));
  }
  return out;
};
/** 只磨尖角，弯弯的那几段不动；几乎排成一条直线的点并掉。块数多的时候省一大半面 */
export const blunt = (o: P[], soft: number, r: () => number): P[] => {
  const turn = (l: P[], i: number) => {
      const [a, b, c] = [l[(i + l.length - 1) % l.length], l[i], l[(i + 1) % l.length]],
        q = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      return Math.abs(Math.atan2(Math.sin(q), Math.cos(q)));
    },
    l = o.filter((_, i) => turn(o, i) > 0.1);
  if (l.length < 3 || soft <= 0) return l.length < 3 ? o : l;
  return l.flatMap((p, i): P[] => {
    if (turn(l, i) < 0.55) return [p];
    const [a, b] = [l[(i + l.length - 1) % l.length], l[(i + 1) % l.length]],
      cut = (q: P): P => {
        const k = Math.min(0.42, soft * (0.2 + r() * 0.2));
        return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      };
    return [cut(a), cut(b)];
  });
};
/** 一块的轮廓换成绕着自己中心的，顺带量出长轴 */
export const cellAt = (c: P[], m: { x: number; z: number; area: number }, no: number): Cell => {
  const rel = c.map((p): P => [p[0] - m.x, p[1] - m.z]);
  /* 长轴：照角的分布算 */
  let xx = 0,
    zz = 0,
    xz = 0;
  for (const [x, z] of rel) {
    xx += x * x;
    zz += z * z;
    xz += x * z;
  }
  const yaw = -0.5 * Math.atan2(2 * xz, xx - zz),
    cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    ends = (ux: number, uz: number) => rel.reduce((a, p) => Math.max(a, Math.abs(p[0] * ux + p[1] * uz)), 0);
  return { x: m.x, z: m.z, o: rel, area: m.area, yaw, rx: ends(cs, -sn), rz: ends(sn, cs), no };
};
/** 伸到外面的角，照着那里的边切掉。deep 里面为正 */
export const trimTo = (from: P[], deep: (x: number, z: number) => number): P[] => {
  const e = 0.012;
  let c = from;
  for (let k = 0; k < 9 && c.length > 2; k++) {
    let worst: P | undefined,
      least = -0.004;
    for (const p of c) {
      const d = deep(p[0], p[1]);
      if (d < least) {
        least = d;
        worst = p;
      }
    }
    if (!worst) break;
    const [x, z] = worst,
      gx = deep(x - e, z) - deep(x + e, z),
      gz = deep(x, z - e) - deep(x, z + e),
      l = Math.hypot(gx, gz);
    if (l < 1e-6) return [];
    c = clip(c, gx / l, gz / l, (x * gx + z * gz) / l + least);
  }
  return c.length > 2 ? c : [];
};
/**
 * 铺一整片用的：一大块首尾都接得上的方布，上面的石头大小错开，互相挤匀了。
 * 布是定死的，地是盖在布上的一个洞，所以地大一点小一点，中间的石头不动
 */
const quilts = new Map<string, { long: number; seeds: Seed[] }>();
const quiltOf = (seed: number, size: number, vary: number) => {
  const key = [seed, size, vary].join(),
    old = quilts.get(key);
  if (old) return old;
  const long = size * 8,
    r = dice(seed * 83 + 29),
    seeds: Seed[] = [],
    wraps = [-long, 0, long],
    twins = (s: Seed) => wraps.flatMap((x) => wraps.map((z) => ({ x: s.x + x, z: s.z + z, w: s.w }))),
    fill = (l: Seed[]) => {
      const near = new Shelf<Seed>(size * (1.3 + vary));
      for (const s of l)
        for (const q of twins(s))
          if (Math.min(q.x, q.z) > -size * 4 && Math.max(q.x, q.z) < long + size * 4) near.add(q);
      return near;
    },
    close = fill([]);
  for (const pass of [0, 1, 2]) {
    const big = [1.22, 0.84, 0.5][pass];
    if (pass === 2 && vary < 0.65) break;
    for (let miss = 0; miss < 160 && seeds.length < 300;) {
      const x = r() * long,
        z = r() * long,
        w = (size / 2) * (1 + (big - 0.9) * (0.4 + vary) * 1.2 + (r() - 0.5) * 0.3 * vary);
      if (close.near(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < (q.w + w) * (pass === 2 ? 1 : 0.92))) {
        miss++;
        continue;
      }
      const s = { x, z, w };
      seeds.push(s);
      for (const q of twins(s)) close.add(q);
      miss = 0;
    }
  }
  for (let k = 0; k < 4; k++) {
    const near = fill(seeds),
      moved = seeds.map((s) => {
        /* 自己也在里面，坐标一样的那个 around 会跳过 */
        const c = around(s, near.near(s.x, s.z));
        if (c.length < 3) return s;
        const m = measure(c);
        return { x: s.x + (m.x - s.x) * 0.8, z: s.z + (m.z - s.z) * 0.8, w: s.w };
      });
    seeds.splice(0, seeds.length, ...moved);
  }
  const made = { long, seeds };
  if (quilts.size > 12) quilts.clear();
  quilts.set(key, made);
  return made;
};
/**
 * 把一块地铺满。deep 是离边还有多远（里面为正），边是什么形状都行；
 * 贴着边的几块先往里挤一挤，再齐着边切掉，不会剩下一条条碎边
 */
export const pave = (
  box: [x0: number, z0: number, x1: number, z1: number],
  deep: (x: number, z: number) => number,
  seed: number,
  o: { size: number; vary: number; gap: number },
): Cell[] => {
  const { long, seeds } = quiltOf(seed, o.size, o.vary),
    all: (Seed & { no: number; rim: boolean })[] = [];
  for (let a = Math.floor(box[0] / long); a * long < box[2]; a++)
    for (let b = Math.floor(box[1] / long); b * long < box[3]; b++)
      seeds.forEach((q, i) => {
        const x = q.x + a * long,
          z = q.z + b * long,
          d = deep(x, z);
        if (d > q.w * 0.42)
          all.push({ x, z, w: q.w, no: (a + 64) * 1e6 + (b + 64) * 1e3 + i, rim: d < o.size * 1.5 });
      });
  /* 贴着边常常空出一块，够放一颗的就补一颗：先补最空的 */
  const hop = o.size * 0.3,
    open: (P & { room?: number })[] = [],
    first = new Shelf<Seed>(o.size * (1.3 + o.vary));
  for (const q of all) first.add(q);
  const roomAt = (x: number, z: number) =>
    first.near(x, z).reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.z - z) - q.w), o.size);
  for (let x = box[0]; x < box[2]; x += hop)
    for (let z = box[1]; z < box[3]; z += hop) {
      const d = deep(x, z);
      if (d < o.size * 0.24 || d > o.size * 1.6) continue;
      const room = roomAt(x, z);
      if (room > o.size * 0.22) open.push(Object.assign([x, z] as P, { room }));
    }
  open.sort((a, b) => b.room! - a.room!);
  for (const [x, z] of open) {
    const room = roomAt(x, z);
    if (room < o.size * 0.22) continue;
    const s = {
      x,
      z,
      w: Math.min(room * 1.2, o.size * 0.5),
      no: 5e8 + Math.round(x * 100 + 5000) * 1e4 + Math.round(z * 100 + 5000),
      rim: true,
    };
    first.add(s);
    all.push(s);
  }
  const trim = (c: P[]) => trimTo(c, deep),
    hood = () => {
      const s = new Shelf<Seed>(o.size * (1.3 + o.vary));
      for (const q of all) s.add(q);
      return s;
    };
  for (let k = 0; k < 4; k++) {
    const near = hood();
    for (const s of all) {
      if (!s.rim) continue;
      const c = trim(around(s, near.near(s.x, s.z)));
      if (!c.length) continue;
      const m = measure(c);
      s.x += (m.x - s.x) * 0.85;
      s.z += (m.z - s.z) * 0.85;
    }
  }
  const near = hood(),
    out: Cell[] = [];
  for (const s of all) {
    const whole = around(s, near.near(s.x, s.z)),
      c = inset(s.rim ? trim(whole) : whole, o.gap / 2);
    if (c.length < 3) continue;
    const m = measure(c);
    if (m.area < (o.size * 0.22) ** 2) continue;
    out.push(cellAt(c, m, s.no));
  }
  return out;
};
/** 石板离地块的边沿最近到哪，米 */
const BRINK = 0.012;
/** 相邻几块碰头的地方：缝最宽，最容易长草 */
export const crossings = (cells: Cell[], size: number): P[] => {
  const all = new Shelf<{ x: number; z: number; i: number }>(size),
    out: P[] = [];
  cells.forEach((c, i) => c.o.forEach((p) => all.add({ x: c.x + p[0], z: c.z + p[1], i })));
  for (const a of all.all) {
    const near = all.near(a.x, a.z).filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < size);
    if (new Set(near.map((b) => b.i)).size < 3) continue;
    const x = near.reduce((s, b) => s + b.x, 0) / near.length,
      z = near.reduce((s, b) => s + b.z, 0) / near.length;
    if (!out.some((p) => Math.hypot(p[0] - x, p[1] - z) < size * 1.4)) out.push([x, z]);
  }
  return out;
};
/** 离最近的一块石头还有多远，在石头里面就是负的 */
export const gapAt = (cells: Cell[], x: number, z: number) => {
  let least = Infinity;
  for (const c of cells) {
    const px = x - c.x,
      pz = z - c.z;
    if (Math.hypot(px, pz) - Math.max(c.rx, c.rz) * 1.45 > least) continue;
    let d = Infinity,
      inside = true,
      side = 0;
    c.o.forEach((a, i) => {
      const b = c.o[(i + 1) % c.o.length],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = dx * dx + dz * dz || 1e-9,
        u = Math.min(1, Math.max(0, ((px - a[0]) * dx + (pz - a[1]) * dz) / l)),
        k = Math.sign(dx * (pz - a[1]) - dz * (px - a[0]));
      side ||= k;
      if (k && k !== side) inside = false;
      d = Math.min(d, Math.hypot(px - a[0] - dx * u, pz - a[1] - dz * u));
    });
    least = Math.min(least, inside ? -d : d);
  }
  return least;
};
