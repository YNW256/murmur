import * as T from "three";
import { dice } from "../kit/clay";
import { drain } from "../motion/slices";
import { hash } from "../random";
import { INKS, TINT, tintsIn, type Basin } from "./basin";

/** 一块冰多大，米 */
const FLOE = 0.36,
  /** 缝线再宽，也不会伸到格子外面这么远，米 */ BRIM = 0.015,
  /** 隔多远有一处主缝交会，米 */ APART = 1.9;

/** 找裂缝用的格子一格多大，米；一段裂缝几个数。着色器要照着读 */
export const NET = 0.1,
  WORDS = 8;
/** 缝里那堵墙近乎竖直，只往一边斜一点点：每往下一米横着走几米。正对着往下看时，也还看得见窄窄的一侧 */
export const SLANT = [0.087, 0.11];
/** 冰再厚，斜出去也只到这么厚时那么远，米 */
export const LEAN = 0.3;
/** 空格子最多一步跳几格 */ const LEAP = 12;
/** 一块冰从冒头到长满，要再冷多少 */
export const GROWN = 0.11;
export type Frost = {
  /** 冻到几成时，最后一块也长满了 */ last: number;
  /** 每一格三个数：离冰块的边多远（米）、冻到几成时这一块开始冻、隔壁那一块又是什么时候 */ floes: Float32Array;
  /**
   * 每一格：大缝把冰分成几大块，这一块比别的深还是浅；还有缝边上散出去的白雾有多浓。
   * 雾分 64 级，乘 4 放在整数那半，深浅加 1 放在后头（0 到 2）
   */
  slabs: Float32Array;
  /**
   * 裂缝，一段一段的直线。一段 WORDS 个数：
   *   两头在哪（四个）；裂到两头各要等到几成，埋在冰里头、不通到面上的记成负的再减一；
   *   两头各一个数，整数那半是面上的线多重（0 到 255），小数那半是往下垂到冰的几成深。
   * 轻重、长短沿着缝慢慢变，都在这里定好，着色器只管接顺。大缝在前，从第 fine 段起是细缝
   */
  cuts: Float32Array;
  fine: number;
  /** 每一格里有哪几段，大的在前。空着的格子没有这一项 */ cells: (number[] | undefined)[];
  /** 空着的格子离最近的缝几格：一步就能跳过去 */ leap: Uint8Array;
  cols: number;
  rows: number;
};
/** 这一片水的脾气：结冰、裂纹。见 basin.ts 的 inkOf */
const ways = ({ w, ink }: Basin) => {
  const cols = tintsIn(w);
  return (i: number, j: number) => {
    const o = (Math.round(j / TINT) * cols + Math.round(i / TINT)) * INKS;
    return { ice: ink[o + 13], crack: ink[o + 14], flow: ink[o + 16] };
  };
};
/**
 * 冰怎么冻、往哪裂，一片水算一次：
 *   水面先分成一块块冰，岸边的先冻，流得急的后冻，每块再早一点晚一点；
 *   几条主缝从岸到岸，在一处碰头，中间围出一个小菱形；主缝上再分出几条细的；冰里头还埋着几条短的。
 */
export function* frosting(b: Basin, seed = 7): Generator<void, Frost> {
  const { w, h, cell, dist, x0, z0 } = b,
    way = ways(b),
    floes = new Float32Array(w * h * 3),
    cols = Math.ceil((w * cell) / FLOE) + 3,
    rows = Math.ceil((h * cell) / FLOE) + 3,
    /* 每块冰的心。都落在世界的大方格上，水面长大、挪动时原来的冰块不会换地方 */
    a0 = Math.floor(x0 / FLOE) - 1,
    b0 = Math.floor(z0 / FLOE) - 1,
    hearts = Array.from({ length: cols * rows }, (_, k) => {
      const a = a0 + (k % cols),
        c = b0 + Math.floor(k / cols),
        x = (a + 0.5 + (hash(a, c, seed) - 0.5) * 0.8) * FLOE,
        z = (c + 0.5 + (hash(a, c, seed + 1) - 0.5) * 0.8) * FLOE,
        i = Math.min(w - 1, Math.max(0, Math.round((x - x0) / cell))),
        j = Math.min(h - 1, Math.max(0, Math.round((z - z0) / cell))),
        far = Math.max(0, dist[j * w + i]),
        { ice, flow } = way(i, j),
        when =
          0.05 +
          0.52 * Math.min(1, far / Math.min(0.6, Math.max(0.2, b.reach))) +
          0.12 * hash(a, c, seed + 2) +
          flow * 0.6;
      return { x, z, when: ice > 0.01 ? when / (0.3 + 0.7 * ice) : 9 };
    });
  for (let j = 0, k = 0; j < h; j++) {
    /* 一大片湖要算几十毫秒，算一截歇一下 */
    if (j % 24 === 23) yield;
    for (let i = 0; i < w; i++, k++) {
      if (dist[k] < -0.12) continue;
      const x = x0 + i * cell,
        z = z0 + j * cell,
        a = Math.floor(x / FLOE) - a0,
        c = Math.floor(z / FLOE) - b0;
      let near = 9,
        one = hearts[0],
        two = hearts[0],
        /* 离最近的、第二近的两条边多远 */ e1 = 9,
        e2 = 9;
      const [v0, v1, u0, u1] = [
        Math.max(0, c - 1),
        Math.min(rows - 1, c + 1),
        Math.max(0, a - 1),
        Math.min(cols - 1, a + 1),
      ];
      for (let v = v0; v <= v1; v++)
        for (let u = u0; u <= u1; u++) {
          const q = hearts[v * cols + u],
            d = (q.x - x) ** 2 + (q.z - z) ** 2;
          if (d < near) [near, one] = [d, q];
        }
      for (let v = v0; v <= v1; v++)
        for (let u = u0; u <= u1; u++) {
          const q = hearts[v * cols + u];
          if (q === one) continue;
          const e = (((q.x - x) ** 2 + (q.z - z) ** 2 - near) / Math.hypot(q.x - one.x, q.z - one.z)) * 0.5;
          if (e < e1) [e2, e1, two] = [e1, e, q];
          else if (e < e2) e2 = e;
        }
      /* 两条边碰头的角抹圆 */
      const m = Math.max(0, 0.09 - (e2 - e1)) / 0.09;
      floes[k * 3] = e1 - m * m * 0.0225;
      floes[k * 3 + 1] = one.when;
      floes[k * 3 + 2] = two.when;
    }
  }
  yield;
  let last = 0;
  for (let k = 0; k < w * h; k++) if (dist[k] > 0) last = Math.max(last, floes[k * 3 + 1]);
  return { floes, last: last + GROWN, ...(yield* linesOf(b, way, seed)) };
}
/** 同上，一口气算完 */
export const frostOf = (b: Basin) => drain(frosting(b));

type Pt = [x: number, z: number];
/** when 是裂到每一点要等到几成。kind：twig 细缝，main 从岸到岸的大缝，sunk 埋在冰里头的 */
type Line = {
  points: Pt[];
  when: number[];
  /** 每一点上，面上的线多重、往下垂多深 */ bold: number[];
  tall: number[];
  kind: "twig" | "main" | "sunk";
  /** 从第几处碰头裂出来的 */ hub: number;
};
function* linesOf(b: Basin, way: ReturnType<typeof ways>, seed: number) {
  const { w, h, cell, dist, x0, z0, reach } = b,
    at = (x: number, z: number) => {
      const i = Math.round((x - x0) / cell),
        j = Math.round((z - z0) / cell);
      return i < 0 || j < 0 || i >= w || j >= h ? -1 : dist[j * w + i];
    },
    crackAt = (x: number, z: number) =>
      way(
        Math.min(w - 1, Math.max(0, Math.round((x - x0) / cell))),
        Math.min(h - 1, Math.max(0, Math.round((z - z0) / cell))),
      ).crack,
    r = dice(seed * 131 + 17),
    /* 主缝在哪碰头：挑水宽的地方，彼此离得远 */
    hubs: [number, number][] = [],
    step = Math.max(2, Math.round(0.12 / cell)),
    wide: [number, number, number][] = [];
  for (let j = 0; j < h; j += step)
    for (let i = 0; i < w; i += step) {
      const d = dist[j * w + i];
      if (d > Math.min(0.1, reach * 0.4)) wide.push([x0 + i * cell, z0 + j * cell, d + r() * 0.12]);
    }
  wide.sort((p, q) => q[2] - p[2]);
  for (const [x, z] of wide)
    if (hubs.length < 24 && hubs.every((q) => Math.hypot(q[0] - x, q[1] - z) > APART)) hubs.push([x, z]);

  let hub = 0;
  const list: Line[] = [],
    /* 几条缝碰头的地方：墙到这里变浅，化成一团雾 */ joints: Pt[] = [],
    /* 粗粗的一张格子，记着哪里有大缝，是第几处碰头的。挨个去量远近，一大片湖要卡上一秒 */
    wall = 0.12,
    across = Math.ceil((w * cell) / wall),
    busy = new Uint8Array(across * Math.ceil((h * cell) / wall)),
    spot = (x: number, z: number) =>
      Math.floor((z - z0) / wall) * across + Math.min(across - 1, Math.max(0, Math.floor((x - x0) / wall))),
    hits = (x: number, z: number, r: number) => {
      for (let v = -r; v <= r; v++)
        for (let u = -r; u <= r; u++) if (busy[spot(x + u * wall, z + v * wall)]) return true;
      return false;
    },
    /** 沿着长短慢慢起伏的一条，0 到 1。每隔 long 米换一个数 */
    sway = (long: number) => {
      const own = r() * 1e4;
      return (s: number) => {
        const i = Math.floor(s / long),
          f = s / long - i;
        return hash(i, own, seed) + (hash(i + 1, own, seed) - hash(i, own, seed)) * f * f * (3 - 2 * f);
      };
    },
    /*
     * 从一点往前裂，到岸为止。大体顺着一个方向慢慢弯，一路左右有些大大小小的起伏，没有台阶，也没有一段是笔直的。
     * from 是从几成开始裂，to 是裂到头；埋着的从中间往两头裂
     */
    walk = (
      x: number,
      z: number,
      turn: number,
      long: number,
      kind: Line["kind"],
      from = 0,
      to = 1,
      shy?: (x: number, z: number) => boolean,
      /* 整条有多重 */ weight = 1,
    ) => {
      const points: Pt[] = [[x, z]],
        far = [0],
        k = kind === "twig" ? 0.6 : 1,
        /* 往一边弯。大缝弯得慢，来回换方向 */
        arc = r.of(-1, 1) * (kind === "twig" ? 2.2 : 0.5);
      const [slow, quick] = [r() * 1e3, r() * 1e3];
      let bend = 0,
        gone = 0,
        /* 不带起伏的那条，起伏在它左右 */
        [cx, cz] = [x, z];
      while (gone < long) {
        const s = r.of(0.04, 0.06) * (kind === "twig" ? 0.8 : 1);
        bend += (r.of(-0.3, 0.3) - bend) * 0.12;
        const a = turn + arc * gone * (kind === "twig" ? 1 : Math.cos(gone * 1.6)) + bend;
        [cx, cz] = [cx + Math.cos(a) * s, cz + Math.sin(a) * s];
        gone += s;
        const off =
            Math.min(1, gone * 6) * k * (wave(gone * 5, slow) - 0.5) * 0.034 +
            (wave(gone * 13, quick) - 0.5) * 0.012 * k,
          [u, v] = [cx - Math.sin(a) * off, cz + Math.cos(a) * off];
        if (shy?.(u, v)) break;
        [x, z] = [u, v];
        points.push([x, z]);
        far.push(gone);
        if (at(x, z) < -0.03) break;
        /* 后裂的碰到先裂的就停住，不会穿过去：冰上只有丁字口，没有十字口 */
        if (kind === "main") {
          const there = spot(x, z);
          if (busy[there] && busy[there] !== hub) {
            /* 真的接到那条上去：差一点没接上，两边的冰就算成了一整块 */
            let near = 0.3;
            const [u, v] = [x, z];
            for (const l of list)
              if (l.kind === "main" && l.hub !== hub)
                for (const q of l.points) {
                  const d = Math.hypot(q[0] - u, q[1] - v);
                  if (d < near) [near, x, z] = [d, q[0], q[1]];
                }
            points.push([x, z]);
            far.push((gone += Math.hypot(x - u, z - v)));
            joints.push([x, z]);
            break;
          }
          busy[there] = hub;
        }
      }
      const [heavy, deep] = [sway(kind === "main" ? 0.34 : 0.2), sway(kind === "main" ? 0.55 : 0.4)],
        line: Line = { points, when: [], bold: [], tall: [], kind, hub };
      for (const s of far) {
        const t = gone && s / gone,
          /* 中段重，往梢头收；埋着的两头都收 */
          end = kind === "sunk" ? 1 - Math.abs(2 * t - 1) : 1 - t;
        line.when.push(from + (to - from) * (kind === "sunk" ? Math.abs(2 * t - 1) : t));
        /* 轻的地方轻到几乎看不见 */
        line.bold.push(weight * Math.min(1, end * 1.7) * Math.max(0.05, Math.min(1, heavy(s) * 1.9 - 0.45)));
        line.tall.push((0.6 + 0.4 * weight) * Math.min(1, end * 2.2) ** 0.7 * (0.72 + 0.28 * deep(s)));
      }
      /* 埋着的太短，看着像一片碎纸 */
      if (kind !== "sunk" || gone > 0.7) list.push(line);
      return line;
    },
    /* 从一条大缝上岔出去的细缝。late 是要把“裂缝”拉过默认的地方才长出来的那批 */
    twigs = ({ points, when }: Line, many: number, late = false) => {
      for (let i = 1; i < points.length - 1; i++) {
        if (r() > many) continue;
        const [x, z] = points[i],
          [u, v] = points[i + 1],
          turn = Math.atan2(v - z, u - x) + (r() < 0.5 ? -1 : 1) * r.of(0.6, 1.25),
          from = late ? r.of(1.02, 1.3) : Math.min(0.9, when[i] + 0.05),
          to = late ? from + 0.22 : 1,
          twig = walk(x, z, turn, r.of(0.18, late ? 0.8 : 0.62), "twig", from, to);
        if (r() < 0.4 && twig.points.length > 3) {
          const [p, q] = twig.points[2];
          walk(p, q, turn + (r() < 0.5 ? -1 : 1) * r.of(0.5, 1), r.of(0.1, 0.3), "twig", twig.when[2], to);
        }
      }
    };
  for (const [x, z] of hubs) {
    hub++;
    const much = crackAt(x, z);
    /* 旁边已经有别处裂过来的，就不再从这儿裂：几条大的就够，大片留白 */
    if (much <= 0.01 || hits(x, z, 4)) continue;
    /* 两条接成一整道，从这头裂到那头；别的从它身上岔出去，不从同一点开花 */
    const arms = much < 0.3 ? 2 : much < 0.7 ? 3 : 4,
      from = r() * 6.283,
      many = 0.02 + 0.07 * much;
    /* 这里空抽一个数：少抽了，后面每片冰的缝就都换了走法 */
    r();
    const first = walk(x, z, from, 5, "main");
    joints.push([x, z]);
    twigs(first, many);
    twigs(walk(x, z, from + Math.PI + r.of(-0.4, 0.4), 5, "main"), many);
    for (let i = 2; i < arms; i++) {
      const k = Math.min(first.points.length - 1, (i - 2) * 4),
        [u, v] = first.points[k],
        side = i % 2 ? -1 : 1;
      joints.push([u, v]);
      twigs(walk(u, v, from + side * r.of(1.1, 1.9), 5, "main", first.when[k], 1, undefined, 0.72), many);
    }
  }
  /* 埋在冰里头的：两头都不通，不挨着大缝。三条里有一条要把“裂缝”拉高才出来 */
  if (list.length) {
    const heads: Pt[] = [];
    for (const [x, z, d] of wide) {
      if (d < 0.2 || crackAt(x, z) <= 0.01) continue;
      if (hits(x, z, 2) || heads.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.9)) continue;
      heads.push([x, z]);
      if (heads.length % 12 === 0) yield;
      const from = heads.length % 3 ? 0.35 : 1.05;
      const [turn, long] = [r() * 6.283, r.of(0.8, 1.7)];
      r();
      walk(x, z, turn, long, "sunk", from, from + 0.3, (u, v) => hits(u, v, 1));
    }
  }
  for (const line of list.filter((l) => l.kind === "main")) twigs(line, 0.05, true);
  yield;
  for (const { kind, points, bold, tall } of list) {
    if (kind !== "main") continue;
    yield;
    /* 只有这条缝附近的几处碰头要问 */
    const [a, b_] = [points[0], points[points.length - 1]],
      far = points.length * 0.07 + 0.4,
      some = joints.filter(
        (q) => Math.min(Math.hypot(q[0] - a[0], q[1] - a[1]), Math.hypot(q[0] - b_[0], q[1] - b_[1])) < far,
      );
    points.forEach(([x, z], i) => {
      const near = some.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - z)), 9),
        k = smooth01((near - 0.02) / 0.3);
      tall[i] *= 0.06 + 0.94 * k;
      bold[i] *= 0.25 + 0.75 * k;
    });
  }
  yield;
  /* 大的排前面：细缝都浅，视线走深了就不用再问它们 */
  const order = { main: 0, sunk: 1, twig: 2 };
  list.sort((p, q) => order[p.kind] - order[q.kind]);
  const count = (l: Line[]) => l.reduce((n, { points }) => n + points.length - 1, 0),
    [ox, oz] = [x0 - cell / 2, z0 - cell / 2],
    cols = Math.ceil((w * cell) / NET),
    rows = Math.ceil((h * cell) / NET),
    cells: Frost["cells"] = new Array<number[] | undefined>(cols * rows).fill(undefined),
    cuts = new Float32Array(count(list) * WORDS),
    m = BRIM / NET;
  let id = 0;
  for (const [n, l] of list.entries()) {
    if (n % 60 === 59) yield;
    const { points, when, kind, bold, tall } = l,
      late = (i: number) => (kind === "sunk" ? -1 - when[i] : when[i]),
      packed = (i: number) => Math.round(Math.min(1, bold[i]) * 255) + Math.min(0.999, tall[i]);
    for (let i = 1; i < points.length; i++, id++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]],
        [u0, u1] = [ax, bx].map((x) => (x - ox) / NET),
        [v0, v1] = [az, bz].map((z) => (z - oz) / NET);
      cuts.set([ax, az, bx, bz, late(i - 1), late(i), packed(i - 1), packed(i)], id * WORDS);
      const end = Math.min(rows - 1, Math.max(v0, v1) + m),
        right = Math.min(cols - 1, Math.max(u0, u1) + m);
      for (let v = Math.max(0, Math.floor(Math.min(v0, v1) - m)); v <= end; v++)
        for (let u = Math.max(0, Math.floor(Math.min(u0, u1) - m)); u <= right; u++)
          if (passes(u0 - u, v0 - v, u1 - u, v1 - v, m)) (cells[v * cols + u] ??= []).push(id);
    }
  }
  /* 空格子离最近的缝几格：来回扫两遍就都知道了 */
  const leap = Uint8Array.from(cells, (l) => (l ? 0 : LEAP)),
    ask = (u: number, v: number, du: number, dv: number) => {
      const [i, j] = [u + du, v + dv];
      if (i < 0 || j < 0 || i >= cols || j >= rows) return;
      leap[v * cols + u] = Math.min(leap[v * cols + u], leap[j * cols + i] + 1);
    };
  for (const way of [-1, 1])
    for (let k = 0; k < cols * rows; k++) {
      const c = way < 0 ? k : cols * rows - 1 - k,
        [u, v] = [c % cols, Math.floor(c / cols)];
      ask(u, v, way, 0);
      for (const d of [-1, 0, 1]) ask(u, v, d, way);
    }
  return {
    cuts,
    fine: count(list.filter((l) => l.kind !== "twig")),
    cells,
    leap,
    cols,
    rows,
    slabs: yield* slabsOf(b, list, joints, r),
  };
}
/** 横着竖着和旁边两格匀一匀，抹 times 遍 */
function* smear(a: Float32Array, w: number, h: number, times: number) {
  const line = new Float32Array(Math.max(w, h));
  for (let pass = 0; pass < times; pass++)
    for (const [n, m, big, small] of [
      [h, w, w, 1],
      [w, h, 1, w],
    ]) {
      yield;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < m; i++) line[i] = a[j * big + i * small];
        for (let i = 1; i < m - 1; i++) a[j * big + i * small] = (line[i - 1] + line[i] + line[i + 1]) / 3;
      }
    }
}
/** 大缝把冰分成几大块，每块深浅不一样：把缝描在水的格子上当墙，一块块灌满（只灌水里，不然会从缝的尽头绕过去），再把边抹软 */
function* slabsOf(
  { w, h, cell, dist, x0, z0 }: Basin,
  list: Line[],
  joints: Pt[],
  r: ReturnType<typeof dice>,
) {
  const wall = new Uint8Array(w * h),
    out = new Float32Array(w * h),
    done = new Uint8Array(w * h),
    queue = new Int32Array(w * h);
  for (const { kind, points } of list)
    if (kind === "main")
      for (let i = 1; i < points.length; i++) {
        const [[ax, az], [bx, bz]] = [points[i - 1], points[i]],
          n = Math.ceil((Math.hypot(bx - ax, bz - az) / cell) * 2);
        for (let k = 0; k <= n; k++) {
          const u = Math.round((ax + ((bx - ax) * k) / n - x0) / cell),
            v = Math.round((az + ((bz - az) * k) / n - z0) / cell);
          if (u >= 0 && v >= 0 && u < w && v < h) wall[v * w + u] = 1;
        }
      }
  let many = 0;
  for (let k = 0; k < w * h; k++) {
    if (done[k] || wall[k] || dist[k] < 0) continue;
    yield;
    many++;
    let [head, tail] = [0, 0];
    queue[tail++] = k;
    done[k] = 1;
    out[k] = many;
    while (head < tail) {
      const c = queue[head++],
        u = c % w;
      for (const [q, ok] of [
        [c - 1, u > 0],
        [c + 1, u < w - 1],
        [c - w, c >= w],
        [c + w, c < w * (h - 1)],
      ] as const)
        if (ok && !done[q] && !wall[q] && dist[q] >= 0) {
          done[q] = 1;
          out[q] = many;
          queue[tail++] = q;
        }
    }
  }
  /* 隔着缝挨在一起的，深浅要差得开：一块块挑，挑离邻居最远的那一档 */
  const beside = Array.from({ length: many + 1 }, () => new Set<number>()),
    tones = [0];
  for (let k = 0; k < w * h; k++)
    if (wall[k]) {
      const near = [-2, 2, -2 * w, 2 * w].map((d) => out[k + d] ?? 0).filter((n) => n > 0);
      for (const a of near) for (const b of near) if (a !== b) beside[a].add(b);
    }
  for (let n = 1; n <= many; n++) {
    const far = (t: number) =>
      Math.min(2, ...[...beside[n]].filter((m) => m < n).map((m) => Math.abs(tones[m] - t)));
    tones[n] =
      [-0.8, 0.8, 0.05, -0.4, 0.45].reduce((a, b) => (far(b) > far(a) + 0.05 ? b : a)) + r.of(-0.12, 0.12);
  }
  for (let k = 0; k < w * h; k++) out[k] = tones[out[k]];
  yield* smear(out, w, h, 2);
  yield;
  /*
   * 缝边上的雾：一缕一缕往外散，像羽毛，都朝一个方向撇，长短不齐；只在一侧，断断续续。
   * 几条缝碰头的地方是一团。
   * 雾是软的，刷在水的格子上就够细
   */
  const fog = new Float32Array(w * h),
    side = r() < 0.5 ? 1 : -1;
  for (const { kind, points, bold } of list) {
    if (kind !== "main") continue;
    yield;
    let far = r() * 50;
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]],
        l = Math.hypot(bx - ax, bz - az),
        [ex, ez] = [(bx - ax) / l, (bz - az) / l];
      for (let q = 0; q < l; q += cell * 0.5, far += cell * 0.5) {
        const some = smooth01((wave(far * 1.7, 3) - 0.3) / 0.45) * (0.35 + 0.65 * bold[i]);
        {
          const k = side,
            long = 0.19 * some * (0.45 + 0.55 * wave(far * 11, 5));
          for (let t = 0; t < long; t += cell * 0.5) {
            /* 往外走，也顺着缝撇过去一点 */
            const u = Math.round((ax + ex * (q + t * 0.8) - ez * t * k - x0) / cell),
              v = Math.round((az + ez * (q + t * 0.8) + ex * t * k - z0) / cell);
            if (u < 0 || v < 0 || u >= w || v >= h) break;
            const o = v * w + u;
            fog[o] = Math.max(fog[o], some * (1 - t / long) ** 1.5);
          }
        }
      }
    }
  }
  for (const [n, [x, z]] of joints.entries()) {
    if (n % 6 === 5) yield;
    const R = 0.17,
      m = Math.ceil(R / cell),
      [i0, j0] = [Math.round((x - x0) / cell), Math.round((z - z0) / cell)];
    for (let j = Math.max(0, j0 - m); j <= Math.min(h - 1, j0 + m); j++)
      for (let i = Math.max(0, i0 - m); i <= Math.min(w - 1, i0 + m); i++) {
        const [u, v] = [i - i0, j - j0],
          a = (Math.atan2(v, u) / 6.283 + 1) * 7,
          /* 一团云，边上有几个鼓包 */
          t =
            (Math.hypot(u, v) * cell) /
            (R *
              (0.6 +
                0.4 * (wave(a % 7, n) * (1 - smooth01((a % 7) - 6)) + wave(0, n) * smooth01((a % 7) - 6)))),
          o = j * w + i;
        if (t < 1) fog[o] = Math.max(fog[o], 0.62 * smooth01((1 - t) * 1.25));
      }
  }
  yield* smear(fog, w, h, 2);
  for (let k = 0; k < w * h; k++)
    out[k] = Math.round(Math.min(1, fog[k]) * 63) * 4 + 1 + Math.min(1, Math.max(-1, out[k]));
  return out;
}
const smooth01 = (t: number) => {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  },
  /** 一根线上的平滑起伏，0 到 1 */
  wave = (x: number, own: number) => {
    const i = Math.floor(x);
    return hash(i, own, 71) + (hash(i + 1, own, 71) - hash(i, own, 71)) * smooth01(x - i);
  };
/** 一段线穿不穿得过 0 到 1 的那一格（四边各放宽 m） */
const passes = (ax: number, ay: number, bx: number, by: number, m: number) => {
  let [t0, t1] = [0, 1];
  for (const [a, d] of [
    [ax, bx - ax],
    [ay, by - ay],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (a < -m || a > 1 + m) return false;
      continue;
    }
    const [p, q] = [(-m - a) / d, (1 + m - a) / d];
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
  }
  return t0 <= t1;
};
/**
 * 把算好的冰放进图里，给水面的着色器读。三样并成一张：一份着色器最多用十六张图，水面那份已经快用满了。
 *   最上面是冰块，和水的图一样大，着色器里用同一套坐标；
 *   接着是找裂缝的格子，一格一个点：xy 这一格的缝从哪里排起，z 有几段大的，w 一共几段；空着的，x 是负的“能跳几格”；
 *   再底下是一格格排好的缝，一段两个点。同一段在几格里各存一份，不用先问号码再去找。
 * 都不调匀。at：xy 格子横竖几格，z 格子从第几行开始
 */
export const frostMap = (f: Frost, w: number, h: number, { W, H }: { W: number; H: number }) => {
  const { cells, cols, rows, cuts, fine, leap } = f,
    /* 先数好要几行：一格的缝不跨行 */
    from = H + rows;
  let [x, y] = [0, from];
  const at = cells.map((l) => {
    if (!l) return undefined;
    if (x + l.length * 2 > W) [x, y] = [0, y + 1];
    const spot = [x, y];
    x += l.length * 2;
    return spot;
  });
  const all = new Float32Array(W * (y + 1) * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const o = (j * W + i) * 4,
        k = j * w + i;
      for (let q = 0; q < 3; q++) all[o + q] = f.floes[k * 3 + q];
      all[o + 3] = f.slabs[k];
    }
  cells.forEach((l, c) => {
    const o = ((H + Math.floor(c / cols)) * W + (c % cols)) * 4,
      spot = at[c];
    if (!l || !spot) {
      all[o] = -leap[c];
      return;
    }
    all.set([spot[0], spot[1], l.filter((n) => n < fine).length, l.length], o);
    l.forEach((n, i) =>
      all.set(cuts.subarray(n * WORDS, (n + 1) * WORDS), (spot[1] * W + spot[0] + i * 2) * 4),
    );
  });
  const map = new T.DataTexture(all, W, y + 1, T.RGBAFormat, T.FloatType);
  map.needsUpdate = true;
  return { map, at: new T.Vector3(cols, rows, H) };
};
