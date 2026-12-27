import type { GroundSet, HerbSet } from "../../params";
import type { Field } from "../../ground/field";
import { createInk } from "../../ground/pigments";
import { hash, valueNoise } from "../../random";
import { BASE, TILE, WHOLE, cellKey, cellsIn, rootAt, tileKey, tileOf, type Box, type Cell } from "./grid";
import { toU, toV } from "../../plot";
import { treads } from "../../things/feet";
import type { Foot, Fringe, Hem, HerbLook, Laid, Oval } from "../../things/types";
import * as T from "three";

/**
 * 小草长在哪、长哪种、多大、什么颜色。和草一样：地上的位置是固定的，每一格自己问一遍“我这里长不长”。
 * 东西挪走了，它脚边那几格的答案变了，小草就跟着变；别处一棵都不动。
 */
export type Sprig = {
  id: number;
  kind: Kind;
  x: number;
  z: number;
  /** 离地多高：缝里填了东西，搭在石头沿上 */ up?: number;
  yaw: number;
  /** 多大，1 是平常 */ size: number;
  /** 叶子拉长几倍 */ tall: number;
  /** 背后靠着东西几成：1 是一把往外张的扇子，0 是四面都长的一丛 */ back: number;
  /** 每一丛自己的随机数，几片叶子、朝哪，都从它来 */ seed: number;
  /** 主色，线性空间 */ ink: [number, number, number];
};
/** 0 立着的宽叶，1 贴地的圆叶，2 带小花的圆叶 */
export type Kind = 0 | 1 | 2;
/** 这一圈有多宽的一半，米。一条开着的线（墙、路）不算窄 */
const halfOf = (h: Hem) => {
  if ("rx" in h) return Math.min(h.rx, h.rz);
  if (!h.close) return Infinity;
  /* 三角形两两相加就是面积；同样长的一圈，面积越小越窄 */
  let area = 0,
    long = 0;
  h.line.forEach(([x, z], i) => {
    const [a, b] = h.line[(i + 1) % h.line.length];
    area += x * b - z * a;
    long += Math.hypot(a - x, b - z);
  });
  return Math.abs(area) / Math.max(1e-6, long);
};
/** 离开别的东西、离开水边至少多远，米 */
const CLEAR = 0.012;
/** 离一个椭圆的边大约多远，里面是负的 */
const gapOf = (f: Oval, x: number, z: number) => {
  const c = Math.cos(f.yaw ?? 0),
    s = Math.sin(f.yaw ?? 0),
    dx = x - f.x,
    dz = z - f.z;
  return (Math.hypot((dx * c - dz * s) / f.rx, (dx * s + dz * c) / f.rz) - 1) * Math.min(f.rx, f.rz);
};

/* ---------- 一圈小草绕着什么长 ---------- */
/** 离边多远（里面是负的），朝外是哪边；sharp 是正在尖角外面；big 是这一圈比最大的那圈小多少，小石头旁边的草也小 */
type Near = { d: number; nx: number; nz: number; sharp: boolean; big?: number };
type Ring = (x: number, z: number) => Near;
const ringOf = (h: Hem): Ring => {
  if ("rx" in h) {
    const c = Math.cos(h.yaw ?? 0),
      s = Math.sin(h.yaw ?? 0),
      a = 1 / h.rx ** 2,
      b = 1 / h.rz ** 2;
    if (h.boxy) {
      /* 六次的“椭圆”：四边差不多是直的，角上还是圆的 */
      const least = Math.min(h.rx, h.rz);
      return (x, z) => {
        const dx = x - h.x,
          dz = z - h.z,
          p = (dx * c - dz * s) / h.rx,
          q = (dx * s + dz * c) / h.rz,
          k = (p ** 6 + q ** 6) ** (1 / 6),
          u = p ** 5 / h.rx,
          v = q ** 5 / h.rz,
          g = Math.hypot(u, v) || 1;
        return { d: (k - 1) * least, nx: (u * c + v * s) / g, nz: (-u * s + v * c) / g, sharp: false };
      };
    }
    return (x, z) => {
      const dx = x - h.x,
        dz = z - h.z,
        p = dx * c - dz * s,
        q = dx * s + dz * c,
        k = Math.sqrt(p * p * a + q * q * b),
        g = Math.hypot(p * a, q * b);
      if (g < 1e-6) return { d: -Math.min(h.rx, h.rz), nx: 1, nz: 0, sharp: false };
      const u = (p * a) / g,
        v = (q * b) / g;
      return { d: (k * (k - 1)) / g, nx: u * c + v * s, nz: -u * s + v * c, sharp: false };
    };
  }
  const { line, close, r = 0 } = h,
    n = close ? line.length : line.length - 1,
    /* 圆房子的墙脚是十几段接起来的，不算有角 */ corners = !!close && line.length < 9;
  return (x, z) => {
    let best = Infinity,
      bx = 0,
      bz = 0,
      at = 0,
      long = 1,
      odd = false;
    for (let i = 0; i < Math.max(1, n); i++) {
      const [ax, az] = line[i],
        [ex, ez] = line[(i + 1) % line.length],
        dx = ex - ax,
        dz = ez - az,
        l = dx * dx + dz * dz,
        t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0,
        px = x - ax - dx * t,
        pz = z - az - dz * t,
        d = px * px + pz * pz;
      if (d < best) {
        best = d;
        bx = px;
        bz = pz;
        long = Math.sqrt(l);
        at = Math.min(t, 1 - t) * long;
      }
      if (close && az > z !== ez > z && x < ax + ((z - az) / (ez - az)) * dx) odd = !odd;
    }
    const far = Math.sqrt(best),
      k = (odd ? -1 : 1) / (far || 1);
    return { d: (odd ? -far : far) - r, nx: bx * k, nz: bz * k, sharp: corners && at < 0.09 };
  };
};
/** 一圈里的一段：一只脚、一条边。big 是比同一件里最大的那只小多少，小石头旁边的草也小 */
type Edge = { b: Bed; ring: Ring; big: number; box: Box };
type Bed = Fringe & { edges: Edge[]; own?: [number, number, number] };
const boxOf = (h: Hem, wide: number): Box => {
  const b: Box = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 },
    put = (x: number, z: number, r: number) => {
      b.x0 = Math.min(b.x0, x - r);
      b.x1 = Math.max(b.x1, x + r);
      b.z0 = Math.min(b.z0, z - r);
      b.z1 = Math.max(b.z1, z + r);
    },
    out = wide * 1.15 + 0.02;
  if ("rx" in h) put(h.x, h.z, Math.max(h.rx, h.rz) + out);
  else for (const [x, z] of h.line) put(x, z, (h.r ?? 0) + out);
  return b;
};
/* 路过的橡皮、别处的路都可能拿走几只脚，所以摆完了再看绕着谁长。没动过的每次给的都是同一份 */
const settled = new WeakMap<Laid, Fringe[]>();
export const fringesOf = (laid: Laid): Fringe[] => {
  if (!laid.fringe) return [];
  let l = settled.get(laid);
  if (!l)
    settled.set(
      laid,
      (l = laid.fringe.map((f) =>
        f.around ? f : { ...f, around: treads(laid.feet).map((q) => (f.boxy ? { ...q, boxy: true } : q)) },
      )),
    );
  return l;
};
/** (x, z) 离这一圈的边多远，米。里面是负的 */
export const awayFrom = (f: Fringe, x: number, z: number) =>
  Math.min(Infinity, ...bedOf(f).edges.map((e) => e.ring(x, z).d));
/** 两批小草里，哪几块地上的说法不一样 */
export const changedFringes = (was: Fringe[], is: Fringe[]): Box[] => {
  const a = new Set(was),
    b = new Set(is),
    /* 一道墙接着往前砌，前面几段说的还是一样的话：一段一段比，只有新的那段算变了 */
    parts = (l: Fringe[]) =>
      new Map(
        l.flatMap((f) => {
          const { around = [], gaps = [], posts = [], spots = [], ...rest } = f,
            say = JSON.stringify(rest),
            round = (x: number, z: number, r: number) => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
          return [
            ...around.map((h) => [say + JSON.stringify(h), boxOf(h, f.wide)] as const),
            ...gaps.map(
              (g) => ["-" + JSON.stringify(g), round(g.x, g.z, Math.max(g.rx, g.rz) + 0.25)] as const,
            ),
            ...posts.map((q) => ["|" + JSON.stringify(q), round(q.x, q.z, 0.2)] as const),
            ...spots.map((q) => [say + "." + JSON.stringify(q), round(q.x, q.z, 0.01)] as const),
          ];
        }),
      ),
    p = parts(was.filter((f) => !b.has(f))),
    q = parts(is.filter((f) => !a.has(f)));
  return [...[...p].filter(([k]) => !q.has(k)), ...[...q].filter(([k]) => !p.has(k))].map(([, box]) => box);
};
/** 按位置分好格，一问就有。大片的树林有几百圈 */
const tiled = <V>(list: V[], box: (v: V) => Box) => {
  const tiles = new Map<number, V[]>();
  for (const v of list) {
    const b = box(v);
    for (let i = Math.floor(b.x0 / TILE); i <= b.x1 / TILE; i++)
      for (let j = Math.floor(b.z0 / TILE); j <= b.z1 / TILE; j++) {
        const k = tileKey(i, j),
          l = tiles.get(k);
        if (l) l.push(v);
        else tiles.set(k, [v]);
      }
  }
  return {
    tiles,
    at: (x: number, z: number) => tiles.get(tileKey(Math.floor(x / TILE), Math.floor(z / TILE))),
  };
};
/* 同一件东西的那一圈，摆着不动时每次给的都是同一份 */
const beds = new WeakMap<Fringe, Bed>(),
  bedOf = (f: Fringe) => {
    let b = beds.get(f);
    if (!b) {
      const around = f.around ?? [],
        wide = around.map(halfOf),
        most = Math.max(...wide);
      const made: Bed = (b = { ...f, edges: [], own: f.ink ? linear(f.ink) : undefined });
      made.edges = around.map((h, n) => ({
        b: made,
        ring: ringOf(h),
        /* 小东西、小石头旁边的草也小：一盏灯不能叫叶子盖住 */
        big:
          (wide[n] === most ? 1 : mix(0.66, 1, smooth(0.2, 0.85, wide[n] / most))) *
          mix(0.62, 1, smooth(0.04, 0.22, wide[n])),
        box: boxOf(h, f.wide),
      }));
      beds.set(f, b);
    }
    return b;
  },
  linear = (hex: string): [number, number, number] => {
    const c = new T.Color(hex);
    return [c.r, c.g, c.b];
  };

/** 刷上去的小草：这一格刷到几成密，刷的是哪种 */
export type Drawn = {
  at(key: number): { a: number; look: HerbLook; sure?: boolean } | undefined;
  /** 哪几块地上刷过，编号见 tileKey */ tiles: Iterable<number>;
};
export type HerbInput = {
  set: HerbSet;
  fringes: Fringe[];
  /** 摆着的东西占的地方，水、路也在里面 */ feet: Foot[];
  drawn?: Drawn;
  /** 脚下的草是什么色调 */ field: Field;
  leaves: GroundSet;
  /** 大草地里一片一片的颜色，中间那块地是 0 */ mass?(x: number, z: number): number;
  /** 离地的边还有多远，往里为正 */ inside(x: number, z: number): number;
};
const smooth = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 这种小草，立着的、贴地的各占多少，贴地的里头几成带花 */
const SHARE: Record<HerbLook, [broad: number, round: number, bloom: number]> = {
  mix: [1, 1, 0],
  broad: [1.5, 0.3, 0],
  round: [0, 1.25, 0],
  bloom: [0.4, 1.1, 0.3],
  none: [0, 0, 0],
};

export const createHerbSower = (i: HerbInput) => {
  const { set, field } = i,
    grows = i.fringes.filter((f) => f.look !== "none"),
    near = tiled(
      grows.filter((f) => f.many > 0).flatMap((f) => bedOf(f).edges),
      (e) => e.box,
    ),
    dots = tiled(
      grows.flatMap((f) => (f.spots ?? []).map((p) => ({ f, p }))),
      ({ p }) => ({ x0: p.x, x1: p.x, z0: p.z, z1: p.z }),
    ),
    blocks = tiled(
      i.feet.filter((f) => f.clear !== 0),
      (f) => {
        const r = Math.max(f.rx, f.rz) * 1.02 + CLEAR * 3;
        return { x0: f.x - r, x1: f.x + r, z0: f.z - r, z1: f.z + r };
      },
    ),
    own = linear(set.ink),
    grass = createInk(i.leaves),
    c = new T.Color();
  /** 没被别的东西压着，也不在水里 */
  const free = (x: number, z: number) => {
    for (const f of blocks.at(x, z) ?? []) {
      if (gapOf(f, x, z) < CLEAR) return false;
    }
    return i.inside(x, z) > 0.012;
  };
  const inkAt = (ink: [number, number, number], x: number, z: number, light: number, warm: number) => {
    grass(field.tone(toU(x), toV(z)) * 0.7 + (i.mass?.(x, z) ?? 0) * 0.8, c);
    const k = set.follow;
    return [
      mix(ink[0], c.r, k) * light * (1 + warm),
      mix(ink[1], c.g, k) * light,
      mix(ink[2], c.b, k) * light * (1 - warm * 0.8),
    ] as [number, number, number];
  };
  /** 这一格长什么。什么都不长就没有 */
  const cell = (at: Cell): Sprig | undefined => {
    const { layer } = at,
      key = cellKey(at),
      { x, z } = rootAt(at),
      r = (salt: number) => hash(at.i * 7 + layer, at.j, 701 + salt),
      list = near.at(x, z),
      drawn = i.drawn?.at(key);
    if (!list && !drawn) return undefined;
    /* 一窝一窝的：有的地方挤成一大丛，有的地方空出一截，露着土 */
    const clump = smooth(
      0.36,
      0.7,
      valueNoise(x * 5.6 + 17, z * 5.6 + 3, 411) * 0.75 + valueNoise(x * 13, z * 13, 412) * 0.25,
    );
    let chance = 0,
      look: HerbLook = "mix",
      best: (Near & { b: Bed; far: number }) | undefined;
    for (let n = 0; list && n < list.length;) {
      const { b } = list[n];
      let m: Near = { d: Infinity, nx: 1, nz: 0, sharp: false };
      /* 同一件的几段挨着排，取离得最近的那一段 */
      for (; n < list.length && list[n].b === b; n++) {
        const q = list[n].ring(x, z);
        if (q.d < m.d) m = { ...q, big: list[n].big };
      }
      if (m.d < 0 || m.d === Infinity) continue;
      const far = m.d / b.wide,
        band = layer ? 1 - smooth(0.5, 1.1, far + (r(9) - 0.5) * 0.3) : 1 - smooth(0.32, 0.72, far);
      if (band <= 0) continue;
      let k = b.many * band * SHARE[b.look][layer] * (layer ? 0.42 + 0.72 * clump : 0.24 + 1.0 * clump);
      /* 放得很大的，一丛占的地方也大，就少长几丛 */
      if (!layer) {
        k /= Math.max(1, b.tall * 0.8);
        /* 墙角、柱子边上爱长一丛高的 */
        if (m.sharp || b.posts?.some((p) => Math.hypot(p.x - x, p.z - z) < 0.17))
          k += 0.4 * Math.min(1, b.many) * band;
      }
      for (const g of b.gaps ?? []) {
        const out = gapOf(g, x, z);
        /* 高的叶子张得开，再让远一点，不挡着门 */
        if (out < (layer ? 0.02 : 0.07)) k = 0;
        else if (k && out < 0.24) k += 0.3 * Math.min(1, b.many) * (1 - smooth(0.12, 0.24, out)) * band;
      }
      if (k > chance) {
        chance = k;
        look = b.look;
        best = { ...m, b, far };
      }
    }
    const brushed = drawn ? drawn.a * (layer ? 0.9 : 0.62) * SHARE[drawn.look][layer] : 0;
    if (drawn && (brushed > chance || drawn.sure)) {
      chance = brushed;
      look = drawn.look;
      if (best && best.far > 0.5) best = undefined;
    }
    if (!(drawn?.sure && drawn.look === look && SHARE[look][layer]) && r(1) >= chance * set.many)
      return undefined;
    /* 立着的往东西跟前挪一挪，靠着它长；贴地的离开一点，不钻到底下去 */
    let px = x,
      pz = z,
      back = 0,
      yaw = r(2) * Math.PI * 2;
    if (best) {
      const { d, nx, nz, b } = best,
        to = layer ? Math.max(d, 0.03) : 0.016 + d * 0.5;
      px += nx * (to - d);
      pz += nz * (to - d);
      back = 1 - smooth(0.35, 0.8, d / Math.max(0.05, b.wide * 0.6));
      yaw = Math.atan2(nx, nz) + (r(2) - 0.5) * mix(2.6, 0.9, back);
    }
    if (!free(px, pz)) return undefined;
    const kind: Kind = layer ? (r(3) < SHARE[look][2] ? 2 : 1) : 0,
      luck = r(4),
      near01 = best ? 1 - Math.min(1, best.far) : 0.6,
      high = (best?.b.tall ?? 1) * set.tall * (best?.big ?? 1),
      /* 挨着东西的高，往外的矮；一窝里头中间的最高 */
      size = layer
        ? (0.72 + luck * 0.62) * mix(0.78, 1.06, near01) * mix(0.92, 1.1, clump) * mix(1, high, 0.45)
        : (0.8 + luck * 0.3) * mix(0.66, 1.05, near01) * mix(0.88, 1.08, clump) * high,
      tall = layer ? 1 : 0.84 + r(5) * 0.26;
    return {
      id: key,
      kind,
      x: px,
      z: pz,
      yaw,
      size,
      tall,
      back,
      seed: r(6),
      /* 高的深一点、青一点，矮的浅一点、黄一点 */
      ink: inkAt(
        best?.b.own ?? own,
        px,
        pz,
        0.94 + r(7) * 0.14 - (layer ? 0 : (luck - 0.5) * 0.1),
        (r(8) - 0.5) * 0.12 + (layer ? 0 : -0.03),
      ),
    };
  };
  /** 点名要长的一丛 */
  const spot = (f: Fringe, { x, z, k, up, shy }: NonNullable<Fringe["spots"]>[number]): Sprig | undefined => {
    const u = Math.round(x * 100),
      v = Math.round(z * 100),
      r = (salt: number) => hash(u, v, 801 + salt);
    if (r(1) >= set.many || (shy ? !free(x, z) : i.inside(x, z) < 0.012)) return undefined;
    const broad = f.look === "broad" || (f.look === "mix" && r(3) < (shy ? 0.45 : 0.14));
    return {
      id: 2 * WHOLE + (u + BASE) * 8192 + v + BASE,
      kind: broad ? 0 : r(3) < 1 - SHARE[f.look][2] ? 1 : 2,
      x,
      z,
      yaw: r(2) * 6.283,
      up,
      size: k * (broad ? 0.55 : 1) * (0.8 + r(4) * 0.4) * mix(1, f.tall * set.tall, broad ? 1 : 0.45),
      tall: 0.8 + r(5) * 0.4,
      back: 0,
      seed: r(6),
      ink: inkAt(f.ink ? linear(f.ink) : own, x, z, 0.92 + r(7) * 0.16, (r(8) - 0.5) * 0.12),
    };
  };
  const busy = new Set([...near.tiles.keys(), ...(i.drawn?.tiles ?? [])]);
  return {
    /** 哪几块地上可能有小草 */ busy,
    /** 这一块地上的每一丛 */
    tile(key: number): Sprig[] {
      if (!busy.has(key)) return [];
      const t = tileOf(key),
        x0 = t.i * TILE,
        z0 = t.j * TILE,
        out: Sprig[] = [];
      for (const c of cellsIn({ x0, x1: x0 + TILE, z0, z1: z0 + TILE })) {
        const { x, z } = rootAt(c);
        /* 根落在哪块就归哪块，不会两边都问 */
        if (Math.floor(x / TILE) !== t.i || Math.floor(z / TILE) !== t.j) continue;
        const s = cell(c);
        if (s) out.push(s);
      }
      for (const { f, p } of dots.tiles.get(key) ?? []) {
        const s = spot(f, p);
        if (s) out.push(s);
      }
      return out;
    },
  };
};
export type HerbSower = ReturnType<typeof createHerbSower>;
