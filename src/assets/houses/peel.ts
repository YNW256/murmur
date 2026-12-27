import type * as T from "three";
import { blend, dice, ink, type Solid } from "../../engine/kit/clay";
import type { Face, Hole, Wall } from "./clad";
import { plasterInk } from "./common";
import { box, slab, trim, type XY } from "./slab";

/**
 * 旧灰泥：从石脚、墙角开始一片片剥落，露出底下的砖。
 * 每面墙先按种子定好哪里会掉、最后掉多大，再看旧到几成：先是零星一两处，旧透了才连成片。
 * 断口是碎的，灰泥有一点厚，边上那道白茬时有时无、有粗有细。
 */
type Spot = {
  at: XY;
  /** 掉透了有多大，横竖各拉长多少 */ R: number;
  sx: number;
  sy: number;
  /** 旧到几成才开始掉 */ from: number;
  /** 骑在墙角上的：朝墙里是哪边。隔壁那面墙接着同一片 */ end?: 1 | -1;
  /** 墙角那片，上下两头要和隔壁对上，用同一个种子 */ pair?: number;
  seed: number;
};
/** 砖面、灰泥各比底墙高多少 */
const BRICK = 0.0062,
  COAT = 0.0095,
  JOINT = 0.0016;

const spotsOf = (f: Face): Spot[] => {
  const r = dice(f.seed * 37 + 11),
    W = f.x1 - f.x0,
    H = f.eave - f.y0,
    out: Spot[] = [],
    /**
     * 碰到别的缺口、墙的两头就让：石脚上的先压扁，再缩小；墙角上的只往角上收，上下不动，才和隔壁对得上。
     * 伸到窗框、门套后面去没关系，正中别落在门窗里就行
     */
    seat = (s: Spot) => {
      const low = s.at[1] < f.y0 + s.R * 0.5,
        behind = (h: Hole) =>
          Math.abs(s.at[0] - h.x) < h.half + 0.03 && s.at[1] > h.y0 - 0.03 && s.at[1] < h.y1 + 0.03;
      if (!s.end && f.holes?.some(behind)) return;
      for (let k = 0; k < 16; k++) {
        const a = s.R * s.sx * 1.25 + 0.03,
          b = s.R * s.sy * 1.22 + 0.02,
          near = (q: Spot) =>
            Math.abs(q.at[0] - s.at[0]) < a + q.R * q.sx * 1.15 &&
            Math.abs(q.at[1] - s.at[1]) < b + q.R * q.sy * 1.15,
          /* 门板贴着墙，剥落最多伸到门套后面 */
          gate = (h: Hole) =>
            h.y0 < f.y0 + 0.02 && s.at[1] - b < h.y1 && Math.abs(s.at[0] - h.x) - a < h.half - 0.045,
          left = s.at[0] - a < f.x0,
          right = s.at[0] + a > f.x1,
          door = f.holes?.find(gate),
          over = !s.end && (left || right || !!door),
          tall = !s.end && H < b * 1.3;
        if (!over && !tall && !out.some(near)) return void out.push(s);
        /* 先往旁边挪，挪不开再缩 */
        if (over && k < 5)
          s.at = [s.at[0] + 0.045 * (door ? Math.sign(s.at[0] - door.x) : left ? 1 : -1), s.at[1]];
        else if (s.end) s.sx *= 0.8;
        else if (over && s.sx > 0.9) s.sx *= 0.82;
        else if (low && s.sy > 0.6) s.sy *= 0.8;
        else s.R *= 0.8;
        if (s.R < 0.02) return;
      }
      if (s.end) out.push(s);
    },
    early = r() < 0.7 ? r() : -1;
  f.ends?.forEach((pair, e) => {
    const q = dice(pair);
    if (q() > 0.72) return;
    const low = q() < 0.6;
    seat({
      at: [e ? f.x1 : f.x0, f.y0 + H * (low ? q.of(0, 0.1) : q.of(0.45, 0.72))],
      R: q.of(0.13, 0.22),
      sx: r.of(0.8, 1.3),
      sy: q.of(1.1, 1.8),
      from: q.of(0.38, 0.7),
      end: e ? -1 : 1,
      pair,
      seed: f.seed * 7 + e,
    });
  });
  const n = Math.max(1, Math.round(W / 0.5));
  for (let i = 0; i < n; i++) {
    const R = r.of(0.13, 0.23);
    seat({
      at: [f.x0 + (W * (i + r.of(0.15, 0.85))) / n, f.y0 + R * r.of(-0.1, 0.3)],
      R,
      sx: r.of(1.2, 2.2),
      sy: r.of(0.75, 1.1),
      from: Math.floor(early * n) === i ? r.of(0.2, 0.34) : r.of(0.46, 0.82),
      seed: f.seed * 11 + i + 3,
    });
  }
  const few = Math.round(1 + W * H * 2);
  for (let i = 0; i < few; i++)
    seat({
      at: [r.of(f.x0, f.x1), f.y0 + H * (0.06 + 0.9 * r() ** 1.4)],
      R: r.of(0.026, 0.06),
      sx: r.of(0.9, 1.7),
      sy: r.of(0.7, 1.1),
      from: r.of(0.42, 0.92),
      seed: f.seed * 13 + i + 31,
    });
  /* 每面墙都有一处先掉的，不然站在这一面看，滑块拉过一半还是老样子。墙角上的要和隔壁一起掉，不挑它 */
  const first = out.filter((s) => !s.end).sort((a, b) => a.from - b.from)[0];
  if (first?.from > 0.34) first.from = 0.2 + (first.from - 0.34) * 0.25;
  return out;
};

export function* peel(into: Solid, w: Wall, f: Face): Generator<void, void> {
  /* 滑块刚拉开一点就有一小处，不用等拉到三四成 */
  const aged = w.aged ** 0.6;
  for (const s of spotsOf(f)) {
    const went = (aged - s.from) / (1 - s.from),
      R = went > 0 ? s.R * went ** 0.62 : 0;
    if (R < 0.018) continue;
    yield;
    into.one(undefined, () => gap(into, w, f, s, R));
  }
}
/** 掉了的一处 */
const gap = (into: Solid, w: Wall, f: Face, s: Spot, R: number) => {
  const r = dice(s.seed * 41 + 7),
    /* 墙角那片两头的长短，两面墙要一样 */
    q = s.pair === undefined ? r : dice(s.pair * 3 + 1),
    [cx, cy] = s.at,
    n = Math.round((f.detail ? 7 : 11) + R * (f.detail ? 45 : 95)),
    round = !s.end,
    m = round ? n : Math.ceil(n * 0.6),
    turn = [r() * 6, r() * 6, r() * 6],
    limits = [q.of(0.8, 1.15), q.of(0.8, 1.15)],
    /** 挪到墙面以内。墙角上的伸出去一点，和隔壁那面正好在棱上碰头 */
    fit = ([x, y]: XY, h: number): XY => [
      Math.min(f.x1 + (s.end === -1 ? h : 0), Math.max(f.x0 - (s.end === 1 ? h : 0), x)),
      Math.min(f.eave - 0.006, Math.max(f.y0, y)),
    ],
    rays = Array.from({ length: round ? n : m + 1 }, (_, i) => {
      const last = !round && (i === 0 || i === m),
        a = round
          ? ((i + r.of(-0.32, 0.32)) / n) * Math.PI * 2
          : -Math.PI / 2 + ((i + (last ? 0 : r.of(-0.3, 0.3))) / m) * Math.PI,
        /* 大处慢慢起伏，小处一折一折的，不圆 */
        k = last
          ? limits[i ? 1 : 0]
          : (1 + 0.17 * Math.sin(2 * a + turn[0]) + 0.13 * Math.sin(3 * a + turn[1])) * r.of(0.8, 1.12),
        d: XY = [Math.cos(a) * s.sx * (s.end ?? 1), Math.sin(a) * s.sy];
      return { d, k: k * R, a };
    }),
    away = (i: number, k: number): XY => [cx + rays[i].d[0] * k, cy + rays[i].d[1] * k],
    rag = rays.map((q, i) => fit(away(i, q.k), BRICK)),
    hull = convex(rag),
    paint = plasterInk(w.colour, f.eave),
    white = ink("#ffffff"),
    /** 沿着第 i 条线往外，到凸壳外面 more 米 */
    past = (i: number, more: number) => {
      const { d, k } = rays[i],
        l = Math.hypot(...d);
      let t = 9;
      hull.forEach((a, j) => {
        const b = hull[(j + 1) % hull.length],
          nx = b[1] - a[1],
          ny = a[0] - b[0],
          v = d[0] * nx + d[1] * ny;
        if (v > 1e-7) t = Math.min(t, ((a[0] - cx) * nx + (a[1] - cy) * ny) / v);
      });
      return Math.max(k, t === 9 ? k : t) + more / l;
    },
    put = (
      p: XY,
      h: number,
      tone: (c: T.Color) => T.Color,
      o: { open?: number; edge?: number; tilt?: XY },
    ) => {
      const g = f.wrap(p[0], p[1]),
        N = g.N.clone();
      if (o.tilt) N.addScaledVector(g.X, o.tilt[0]).addScaledVector(g.Y, o.tilt[1]).normalize();
      return into.put(
        {
          p: g.o.addScaledVector(g.N, h).toArray(),
          n: [N.x, N.y, N.z],
          ink: tone(paint(g.o)),
          skin: p,
          open: (o.open ?? 1) * f.open(...p),
          edge: o.edge,
        },
        "plaster",
        3,
      );
    },
    plain = (c: T.Color) => c;
  mortarBed(into, w, f, rag, [cx, cy], round);
  bricked(into, w, f, rag, hull, R);
  /* 盖在上面的灰泥：断口最高，往外慢慢贴回墙面 */
  const chalk = rays.map(({ a }, i) =>
      f.detail || (!round && (i === 0 || i === m))
        ? 0
        : Math.max(
            0,
            0.45 * Math.sin(2.3 * a + turn[2]) + 0.35 * Math.sin(5 * a + turn[0]) + r.of(-0.4, 0.5),
          ) * Math.min(0.016, R * 0.16),
    ),
    lines = rays.map(({ d, k }, i) => {
      const l = Math.hypot(...d),
        mid = Math.max(past(i, 0.005), k + (chalk[i] + 0.003) / l),
        inward: XY = [(-d[0] / l) * 0.9, (-d[1] / l) * 0.9],
        at = [k, k + chalk[i] / l, mid, mid + 0.035 / l].map((t, j) => fit(away(i, t), j === 3 ? 0 : COAT));
      return {
        at,
        foot: put(at[0], JOINT, (c) => blend(c, ink("#a97f63"), 0.45), { open: 0.72, tilt: inward }),
        lip: put(at[0], COAT, (c) => blend(c, ink("#a97f63"), 0.2), { open: 0.95, tilt: inward }),
        a: put(at[0], COAT, (c) => blend(c, white, 0.55), { edge: 1 }),
        b: put(at[1], COAT, (c) => blend(c, white, 0.4), { edge: 1 }),
        c: put(at[1], COAT, plain, {}),
        d: put(at[2], COAT * 0.92, plain, {}),
        e: put(at[3], 0.0005, plain, {}),
      };
    });
  for (let i = 0; i < (round ? n : m); i++) {
    const p = lines[i],
      q = lines[(i + 1) % lines.length],
      /* 贴着石脚、檐口的那一段没有断口 */
      flat =
        [p, q].every((l) => l.at[0][1] <= f.y0 + 1e-5) || [p, q].every((l) => l.at[0][1] >= f.eave - 0.0061);
    if (flat) continue;
    const face = (a: number, b: number, c: number, d: number) =>
      s.end === -1 ? into.quad(b, a, d, c) : into.quad(a, b, c, d);
    face(p.lip, q.lip, q.foot, p.foot);
    if (chalk[i] + chalk[(i + 1) % lines.length] > 0) face(p.b, q.b, q.a, p.a);
    face(p.d, q.d, q.c, p.c);
    face(p.e, q.e, q.d, p.d);
  }
};
/** 砖缝的底色铺满整个缺口 */
const mortarBed = (into: Solid, w: Wall, f: Face, rag: XY[], at: XY, round: boolean) => {
  const joint = blend(ink(w.brick), ink("#f6e6d2"), 0.5).multiplyScalar(0.92),
    put = (p: XY) => {
      const g = f.wrap(p[0], p[1]),
        o = g.o.clone().addScaledVector(g.N, JOINT + (f.curl ? 0.002 : 0));
      return into.put(
        { p: [o.x, o.y, o.z], n: [g.N.x, g.N.y, g.N.z], ink: joint, skin: p, open: 0.86 * f.open(...p) },
        "tile",
        5,
      );
    },
    hub = put([at[0], Math.max(f.y0, at[1])]),
    /* 弯墙上中间再加一圈，才不会陷进墙里 */
    ring = (k: number) => rag.map((p) => put([at[0] + (p[0] - at[0]) * k, at[1] + (p[1] - at[1]) * k])),
    turned = middleTurn(rag, at) < 0;
  let last: number[] | undefined;
  for (const k of f.curl ? [0.5, 1] : [1]) {
    const now = ring(k);
    for (let i = 0; i < rag.length - (round ? 0 : 1); i++) {
      const j = (i + 1) % rag.length,
        [a, b] = turned ? [j, i] : [i, j];
      if (last) into.quad(last[a], now[a], now[b], last[b]);
      else into.tri(hub, now[a], now[b]);
    }
    last = now;
  }
};
/** 露出来的砖：整面墙统一排，哪一片都对得上 */
const bricked = (into: Solid, w: Wall, f: Face, rag: XY[], hull: XY[], R: number) => {
  const h = 0.068,
    long = h * 2.15,
    base = ink(w.brick),
    xs = rag.map((p) => p[0]),
    ys = rag.map((p) => p[1]),
    first = Math.floor((Math.min(...ys) - f.y0) / h),
    last = Math.ceil((Math.max(...ys) - f.y0) / h);
  for (let j = first; j < last; j++)
    for (
      let c = Math.floor((Math.min(...xs) - f.x0) / long) - 1;
      f.x0 + (c + (j % 2 ? 0.5 : 0)) * long < Math.max(...xs);
      c++
    ) {
      const x = f.x0 + (c + (j % 2 ? 0.5 : 0)) * long,
        y = f.y0 + j * h;
      let p = box(x + 0.004, x + long - 0.004, y + 0.004, y + h - 0.004);
      hull.forEach((a, k) => {
        const b = hull[(k + 1) % hull.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-6 || p.length < 3) return;
        const nx = (b[1] - a[1]) / l,
          ny = (a[0] - b[0]) / l;
        p = trim(p, nx, ny, a[0] * nx + a[1] * ny + 0.003);
      });
      if (p.length < 3 || !shows(p, rag)) continue;
      const r = dice(j * 57 + c * 13 + f.seed),
        luck = r(),
        face = blend(
          base,
          ink(luck < 0.5 ? "#d8805a" : "#8d6f7c"),
          0.3 * Math.abs(luck - 0.5),
        ).multiplyScalar(0.92 + r() * 0.12);
      slab(into, f.wrap, {
        stuff: "tile",
        face,
        edge: blend(face, ink("#fbeedb"), 0.2),
        rim: p,
        from: f.curl ? 0.002 : 0,
        thick: BRICK - r() * 0.0016,
        bevel: f.detail || R < 0.1 ? 0 : 0.004,
        flat: true,
        thin: true,
        seed: j * 7 + c + 40,
        open: (a, b) => 0.95 * f.open(a, b),
      });
    }
};
/** 有没有哪里露在缺口里：角、边的正中、砖的正中，挨个问 */
const shows = (p: XY[], rag: XY[]) => {
  const c: XY = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length],
    into = ([x, y]: XY) => {
      let is = false;
      rag.forEach((a, i) => {
        const b = rag[(i + 1) % rag.length];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) is = !is;
      });
      return is;
    };
  return [c, ...p, ...p.map((q): XY => [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2])].some(into);
};
/** 一串点绕着 at 是逆时针（正）还是顺时针 */
const middleTurn = (l: XY[], at: XY) => {
  let s = 0;
  for (let i = 0; i + 1 < l.length; i++)
    s += (l[i][0] - at[0]) * (l[i + 1][1] - at[1]) - (l[i + 1][0] - at[0]) * (l[i][1] - at[1]);
  return s;
};
/** 凸壳，逆时针 */
const convex = (l: XY[]): XY[] => {
  const p = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    half = (q: XY[]) => {
      const o: XY[] = [];
      for (const c of q) {
        while (o.length > 1) {
          const [a, b] = o.slice(-2);
          if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break;
          o.pop();
        }
        o.push(c);
      }
      return o.slice(0, -1);
    };
  return [...half(p), ...half(p.reverse())];
};
