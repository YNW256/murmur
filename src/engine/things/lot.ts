import { areaOf, contours, evenly, type Sheet } from "../kit/contour";
import type { Site, World } from "./types";

/**
 * 首尾一碰，圈里铺满：石板、砖、碎石、木板、麦田、油菜花、溪水都问这里。
 *   一笔算不算画成了一圈、去掉多出来的尾巴、把差的那一截合上、抹圆，都在 closeUp；
 *   铺多大一块、每一点离边多远、往里退一点是什么形状，都在 lotOf。
 * 形状用“离边多远”的一张格子图来存，不用多边形，所以画成 8 字、画过头、逆时针画，都是同一套算法。
 *
 * 里面摆东西一律用“自己的坐标”：从起笔量起，也没有转过。整块挪动、转向时，里面的一块都不会变样。
 */
type P = [x: number, z: number];

/** 一圈上的一点：(nx, nz) 朝外 */
export type RimSpot = { x: number; z: number; nx: number; nz: number };
export type Rim = { at: RimSpot[]; long: number };
export type Lot = {
  /** 只要它不变，形状就没变。挪动、转向都不改它 */ key: string;
  /** 自己的坐标 → 世界，和反过来 */ out(x: number, z: number): P;
  into(x: number, z: number): P;
  /** 整块转了多少，弧度，和 Site.yaw 一样量 */ turn: number;
  /** 离外沿多远，米，里面为正 */ deep(x: number, z: number): number;
  /** 往里走的方向 */ inward(x: number, z: number): P;
  /** 往里退 d 米的那一圈（中间有空当的会有好几圈），隔 gap 米一个点 */ rims(d: number, gap: number): Rim[];
  /** 最靠中间的一点，和那里有多深 */ mid: { x: number; z: number; d: number };
  /** 最深处离边多远 */ most: number;
  /** 长的那头朝哪，弧度；长宽各多少，米 */ axis: number;
  long: number;
  wide: number;
  area: number;
  /** 从哪到哪 */ box: [x0: number, z0: number, x1: number, z1: number];
  /** 画的那一笔的半径 */ r: number;
  /** 碰到地块的边，往里收过：形状跟摆在哪有关 */ tight: boolean;
};

const hyp = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (l: P[]) => l.reduce((s, p, i) => (i ? s + hyp(l[i - 1], p) : 0), 0);
const soft = (t: number) => t * t * (3 - 2 * t);
/** 沿着折线隔 step 米取一个点，两头都留住 */
const walk = (l: P[], step: number): P[] => {
  const out: P[] = [l[0]];
  let left = step;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      d = hyp(a, b);
    let s = left;
    for (; s <= d; s += step) out.push([a[0] + ((b[0] - a[0]) * s) / d, a[1] + ((b[1] - a[1]) * s) / d]);
    left = s - d;
  }
  const end = l[l.length - 1];
  if (hyp(end, out[out.length - 1]) > step * 0.3) out.push(end);
  return out;
};
/** 首尾离多近就算碰上了，米：两头的圆头搭得着就算 */
export const touchOf = (r: number, long: number) => Math.min(0.9, r * 1.15 + 0.05, long * 0.15);
/**
 * 这一笔有没有画成一圈。画成了就返回那一圈（首尾不重复的一串点），没有就是空的。
 * 收笔差一截没碰到的，补上；画过了头的，把多出来的尾巴去掉
 */
export const closeUp = (points: P[], r: number): P[] | undefined => {
  if (points.length < 4) return undefined;
  const long = lengthOf(points);
  /* 圈比笔还窄的，中间本来就盖满了 */
  if (long < 5.2 * r || long < 0.5) return undefined;
  const touch = touchOf(r, long),
    ends = points[points.length - 1];
  /* 大多数笔画两头离得老远，马上就能说不是 */
  if (hyp(points[0], ends) > touch + long * 0.42) return undefined;
  const step = Math.min(0.12, Math.max(0.02, long / 220)),
    l = walk(points, step),
    n = l.length,
    heads = Math.min(Math.floor(n * 0.2), Math.floor(Math.max(touch * 2, r * 2) / step)),
    tails = Math.floor(n * 0.42);
  let best: { i: number; j: number; cost: number } | undefined;
  for (let i = 0; i <= heads; i++)
    for (let j = n - 1; j >= n - 1 - tails; j--) {
      const d = hyp(l[i], l[j]);
      if (d > touch || j - i < n * 0.5) continue;
      const cost = d + (i * 0.3 + (n - 1 - j) * 0.14) * step;
      if (!best || cost < best.cost) best = { i, j, cost };
    }
  if (!best) return undefined;
  const { i, j } = best,
    ring = l.slice(i, j + 1),
    m = ring.length;
  /* 收了圈又接着画出去一大截的，是一条绕了个弯的路 */
  const near = (p: P) => ring.reduce((d, q) => Math.min(d, hyp(p, q)), Infinity),
    stray = (part: P[]) => part.filter((p) => near(p) > r * 1.1).length * step;
  if (stray(l.slice(j + 1)) + stray(l.slice(0, i)) > Math.min(long * 0.22, Math.max(0.5, r * 2.2)))
    return undefined;
  /* 差的那一截：顺着走的方向的补一段直的，往旁边错开的那点两头各让一半 */
  const a = ring[0],
    b = ring[m - 1],
    k = Math.min(m - 1, Math.max(2, Math.round(0.12 / step))),
    gap: P = [a[0] - b[0], a[1] - b[1]],
    way: P = [ring[k][0] - a[0] + b[0] - ring[m - 1 - k][0], ring[k][1] - a[1] + b[1] - ring[m - 1 - k][1]],
    w = Math.hypot(...way) || 1,
    ahead = Math.max(0, (gap[0] * way[0] + gap[1] * way[1]) / w),
    side: P = [gap[0] - (way[0] / w) * ahead, gap[1] - (way[1] / w) * ahead],
    reach = Math.max(2, m * 0.25);
  let loop = ring.map((p, q): P => {
    const s = (soft(Math.max(0, 1 - (m - 1 - q) / reach)) - soft(Math.max(0, 1 - q / reach))) / 2;
    return [p[0] + side[0] * s, p[1] + side[1] * s];
  });
  loop = walk([...loop, loop[0]], step);
  if (hyp(loop[0], loop[loop.length - 1]) < step * 0.5) loop.pop();
  /* 抹掉手抖。首尾接着抹，接头那里也一样圆 */
  const c = loop.length,
    win = Math.min(Math.floor(c / 10), Math.round(Math.min(0.15, Math.max(0.05, r * 0.38)) / step));
  if (win > 0)
    for (let t = 0; t < 2; t++) {
      let [x, z] = [0, 0];
      for (let q = -win; q <= win; q++) {
        x += loop[(q + c) % c][0];
        z += loop[(q + c) % c][1];
      }
      loop = loop.map((_, q): P => {
        const p: P = [x / (2 * win + 1), z / (2 * win + 1)],
          come = loop[(q + win + 1) % c],
          gone = loop[(q - win + c) % c];
        x += come[0] - gone[0];
        z += come[1] - gone[1];
        return p;
      });
    }
  return loop;
};

/**
 * 画着的时候问一句：在这儿松手，会不会铺满。每走一步都要问，所以只粗粗地看里面有没有比笔宽的地方，
 * 宁可说“还不会”，不会说错
 */
export const wouldFill = (points: P[], r: number) => {
  const loop = closeUp(points, r);
  if (!loop) return false;
  const few = loop.filter((_, i) => i % 2 === 0),
    [x0, z0, x1, z1] = few.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)],
      [1e9, 1e9, -1e9, -1e9],
    );
  for (let i = 1; i < 12; i++)
    for (let j = 1; j < 12; j++) {
      const x = x0 + ((x1 - x0) * i) / 12,
        z = z0 + ((z1 - z0) * j) / 12;
      let [least, round] = [Infinity, 0];
      for (let k = 0; k < few.length; k++) {
        const [a, b] = [few[k], few[(k + 1) % few.length]];
        least = Math.min(least, (a[0] - x) ** 2 + (a[1] - z) ** 2);
        if (a[1] > z !== b[1] > z && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]))
          round += b[1] > a[1] ? 1 : -1;
      }
      if (round && least > r * r) return true;
    }
  return false;
};

/** 几圈折线围成的形状，每一格离边多远：里面为正。even 是单双数定里外，不给就是绕过一圈都算里面 */
export const farIn = (loops: P[][], s: Omit<Sheet, "v">, even: boolean): Float32Array => {
  const { w, h, x0, z0, cell } = s,
    n = w * h,
    /* 每一格最近的那一点，从线边上往外一格一格传过去 */
    nx = new Float32Array(n),
    nz = new Float32Array(n),
    d2 = new Float32Array(n).fill(1e9),
    turns = new Int16Array(n);
  for (const l of loops)
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length],
        ax = (a[0] - x0) / cell,
        az = (a[1] - z0) / cell,
        dx = (b[0] - x0) / cell - ax,
        dz = (b[1] - z0) / cell - az,
        l2 = dx * dx + dz * dz || 1e-9,
        i0 = Math.max(0, Math.floor(Math.min(ax, ax + dx)) - 1),
        i1 = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx)) + 1),
        j0 = Math.max(0, Math.floor(Math.min(az, az + dz)) - 1),
        j1 = Math.min(h - 1, Math.ceil(Math.max(az, az + dz)) + 1);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const t = Math.min(1, Math.max(0, ((i - ax) * dx + (j - az) * dz) / l2)),
            px = ax + dx * t,
            pz = az + dz * t,
            q = (px - i) ** 2 + (pz - j) ** 2,
            k = j * w + i;
          if (q >= d2[k]) continue;
          d2[k] = q;
          nx[k] = px;
          nz[k] = pz;
        }
      /* 这一段从第 j 行穿过去：右边的格子都多绕了半圈 */
      const [lo, hi] = dz > 0 ? [az, az + dz] : [az + dz, az];
      for (let j = Math.max(0, Math.ceil(lo)); j < hi && j < h; j++) {
        const at = Math.max(0, Math.ceil(ax + (dx * (j - az)) / dz));
        if (at < w) turns[j * w + at] += dz > 0 ? 1 : -1;
      }
    });
  const pull = (k: number, i: number, j: number, o: number) => {
    if (d2[o] > 9e8) return;
    const q = (nx[o] - i) ** 2 + (nz[o] - j) ** 2;
    if (q >= d2[k]) return;
    d2[k] = q;
    nx[k] = nx[o];
    nz[k] = nz[o];
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0, k = j * w; i < w; i++, k++) {
      if (i) pull(k, i, j, k - 1);
      if (!j) continue;
      pull(k, i, j, k - w);
      if (i) pull(k, i, j, k - w - 1);
      if (i < w - 1) pull(k, i, j, k - w + 1);
    }
    for (let i = w - 2, k = j * w + i; i >= 0; i--, k--) pull(k, i, j, k + 1);
  }
  for (let j = h - 1; j >= 0; j--) {
    for (let i = w - 1, k = j * w + i; i >= 0; i--, k--) {
      if (i < w - 1) pull(k, i, j, k + 1);
      if (j === h - 1) continue;
      pull(k, i, j, k + w);
      if (i) pull(k, i, j, k + w - 1);
      if (i < w - 1) pull(k, i, j, k + w + 1);
    }
    for (let i = 1, k = j * w + 1; i < w; i++, k++) pull(k, i, j, k - 1);
  }
  const out = new Float32Array(n);
  for (let j = 0, k = 0; j < h; j++) {
    let round = 0;
    for (let i = 0; i < w; i++, k++) {
      round += turns[k];
      out[k] = Math.sqrt(d2[k]) * cell * ((even ? round & 1 : round) ? 1 : -1);
    }
  }
  return out;
};

/** 图上读一个数，格子之间照着补 */
const reader = ({ v, w, h, x0, z0, cell }: Sheet) => {
  return (x: number, z: number) => {
    const a = (x - x0) / cell,
      b = (z - z0) / cell,
      u = Math.min(w - 1.001, Math.max(0, a)),
      t = Math.min(h - 1.001, Math.max(0, b)),
      i = Math.floor(u),
      j = Math.floor(t),
      k = j * w + i,
      p = u - i,
      q = t - j,
      d = (v[k] * (1 - p) + v[k + 1] * p) * (1 - q) + (v[k + w] * (1 - p) + v[k + w + 1] * p) * q;
    /* 图外面的，离图多远就再减多少 */
    return a === u && b === t ? d : d - Math.hypot(a - u, b - t) * cell;
  };
};
/** 最窄的一头朝哪转：外框最小的那个方向，长的一头当正面 */
const boxed = (l: P[]) => {
  let best = { axis: 0, long: 0, wide: 0, area: Infinity };
  for (let k = 0; k < 60; k++) {
    const a = (k * Math.PI) / 120,
      c = Math.cos(a),
      s = Math.sin(a);
    let [u0, u1, v0, v1] = [1e9, -1e9, 1e9, -1e9];
    for (const [x, z] of l) {
      const u = x * c - z * s,
        v = x * s + z * c;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    /* 圆圆的哪边都差不多，就摆正，不为一点点斜过去 */
    const long = u1 - u0,
      wide = v1 - v0,
      area = long * wide * (1 + 0.05 * Math.sin(2 * a));
    if (area < best.area * 0.995)
      best =
        long >= wide * 0.98
          ? { axis: a, long, wide, area }
          : { axis: a - Math.PI / 2, long: wide, wide: long, area };
  }
  return best;
};

const kept = new Map<string, Lot | undefined>();
/**
 * 这一笔围出来的那块地。没画成圈、正画着还没松手、圈比笔还窄，都是空的，照旧当一条线。
 * 外沿就是那条带子的外沿：松手以后，带子原来在哪，边就在哪。keep 是离地块的边至少留多宽，米
 */
export const lotOf = (site: Site, world: World, keep: number): Lot | undefined => {
  const { points, r } = site;
  if (site.open || points.length < 4) return undefined;
  /* 笔画都落在一厘米的格子上，从起笔量起：挪到哪都是同样的一串数 */
  const [ox, oz] = points[0],
    mine = points.map(([x, z]): P => [Math.round((x - ox) * 100) / 100, Math.round((z - oz) * 100) / 100]),
    turn = ((site.turn ?? 0) * Math.PI) / 180,
    c = Math.cos(turn),
    s = Math.sin(turn),
    [mx, mz] = centreOf(mine),
    out = (x: number, z: number): P => {
      const [u, v] = [x - mx, z - mz];
      return [ox + mx + u * c + v * s, oz + mz - u * s + v * c];
    },
    into = (x: number, z: number): P => {
      const [u, v] = [x - ox - mx, z - oz - mz];
      return [mx + u * c - v * s, mz + u * s + v * c];
    },
    text = r.toFixed(3) + "|" + mine.join(" ");
  /* 会不会碰到地块的边：外框的四个角都离得够远，就碰不到 */
  let near = Infinity;
  const spread = r + 0.1,
    xs = mine.map((p) => p[0]),
    zs = mine.map((p) => p[1]);
  if (world.edge)
    for (const x of [Math.min(...xs) - spread, Math.max(...xs) + spread])
      for (const z of [Math.min(...zs) - spread, Math.max(...zs) + spread])
        near = Math.min(near, world.edge(...out(x, z)));
  const edge = near < keep + 0.05 ? world.edge : undefined,
    key = edge
      ? `${text}|${keep}|${ox},${oz}|${turn}|${[
          [-9, 0],
          [2.6, 1.7],
          [0, -3],
        ]
          .map(([x, z]) => edge(x, z).toFixed(3))
          .join()}`
      : text;
  let lot = kept.get(key);
  if (!lot && !kept.has(key)) {
    lot = survey(mine, r, edge && ((x, z) => edge(...out(x, z)) - keep), key);
    kept.set(key, lot);
    for (const k of kept.keys()) {
      if (kept.size <= 60) break;
      kept.delete(k);
    }
  }
  return lot && { ...lot, out, into, turn };
};
/** 一笔的正中：外框的中心。整块转的时候绕着它 */
export const centreOf = (l: P[]): P => {
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
  for (const [x, z] of l) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return [(x0 + x1) / 2, (z0 + z1) / 2];
};
/** 绕着正中转 deg 度 */
export const spun = (l: P[], deg = 0): P[] => {
  if (!deg) return l;
  const [cx, cz] = centreOf(l),
    c = Math.cos((deg * Math.PI) / 180),
    s = Math.sin((deg * Math.PI) / 180);
  return l.map(([x, z]): P => [cx + (x - cx) * c + (z - cz) * s, cz - (x - cx) * s + (z - cz) * c]);
};

const survey = (
  mine: P[],
  r: number,
  edge: ((x: number, z: number) => number) | undefined,
  key: string,
): Lot | undefined => {
  const loop = closeUp(mine, r);
  if (!loop) return undefined;
  const pad = r + 0.12;
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
  for (const [x, z] of loop) {
    x0 = Math.min(x0, x - pad);
    x1 = Math.max(x1, x + pad);
    z0 = Math.min(z0, z - pad);
    z1 = Math.max(z1, z + pad);
  }
  const cell = Math.max(0.025, Math.max(x1 - x0, z1 - z0) / 150),
    s = { x0, z0, cell, w: Math.ceil((x1 - x0) / cell) + 1, h: Math.ceil((z1 - z0) / cell) + 1 },
    first = farIn([loop], s, false);
  let most = 0;
  for (const d of first) if (d > most) most = d;
  /* 圈里面比笔还窄：带子自己就盖满了 */
  if (most < r) return undefined;
  /* 往外放一个笔的半径，就是带子的外沿 */
  let tight = false;
  for (let k = 0; k < first.length; k++) {
    first[k] += r;
    if (!edge || first[k] < -0.1) continue;
    const e = edge(x0 + (k % s.w) * cell, z0 + Math.floor(k / s.w) * cell),
      t = Math.max(0, 0.16 - Math.abs(first[k] - e)) / 0.16;
    if (e < first[k] + 0.16) tight = true;
    /* 压着地块边的角抹圆，不是一刀切齐 */
    first[k] = Math.min(first[k], e) - t * t * 0.04;
  }
  /* 照着外沿重新量一遍：线自己交叉过的地方，里面就不会留下一道假的边 */
  const rough = contours({ ...s, v: first }, 0)
    .map((l) => evenly(l, cell * 1.5).at)
    .filter((l) => Math.abs(areaOf(l)) > 0.12);
  if (!rough.length) return undefined;
  const v = farIn(rough, s, true),
    sheet: Sheet = { ...s, v },
    deep = reader(sheet);
  let [sum, cx, cz, at] = [0, 0, 0, 0];
  for (let k = 0; k < v.length; k++) {
    if (v[k] <= 0) continue;
    sum++;
    cx += k % s.w;
    cz += Math.floor(k / s.w);
    if (v[k] > v[at]) at = k;
  }
  if (!sum || v[at] < r * 0.8) return undefined;
  cx = x0 + (cx / sum) * cell;
  cz = z0 + (cz / sum) * cell;
  /* 重心够靠里就用重心，弯弯的形状才用最深的那一点 */
  const mid =
      deep(cx, cz) > v[at] * 0.82
        ? { x: cx, z: cz, d: deep(cx, cz) }
        : { x: x0 + (at % s.w) * cell, z: z0 + Math.floor(at / s.w) * cell, d: v[at] },
    all = rough.flat(),
    rims = new Map<string, Rim[]>(),
    inward = (x: number, z: number): P => {
      const e = cell * 1.2,
        gx = deep(x + e, z) - deep(x - e, z),
        gz = deep(x, z + e) - deep(x, z - e),
        l = Math.hypot(gx, gz) || 1;
      return [gx / l, gz / l];
    };
  return {
    key,
    out: (x, z) => [x, z],
    into: (x, z) => [x, z],
    turn: 0,
    deep,
    inward,
    rims(d, gap) {
      const name = d + "," + gap;
      let l = rims.get(name);
      if (!l)
        rims.set(
          name,
          (l = contours(sheet, d)
            .map((q) => evenly(q, gap, 8))
            .filter((q) => q.long > 0.3)
            .map(({ at, long }) => ({
              long,
              at: at.map(([x, z]) => {
                const [ux, uz] = inward(x, z);
                return { x, z, nx: -ux, nz: -uz };
              }),
            }))),
        );
      return l;
    },
    mid,
    most: v[at],
    ...boxed(all),
    area: sum * cell * cell,
    box: [
      Math.min(...all.map((p) => p[0])),
      Math.min(...all.map((p) => p[1])),
      Math.max(...all.map((p) => p[0])),
      Math.max(...all.map((p) => p[1])),
    ],
    r,
    tight,
  };
};

/** 里面从边往中间一块接一块地铺：(x, z) 晚多少毫秒。带子原来盖着的地方不用等 */
export const tideOf = (lot: Lot) => {
  const from = Math.min(lot.r * 1.7, lot.most * 0.6),
    all = Math.min(1400, 340 + 600 * lot.most),
    far = Math.max(0.3, Math.hypot(lot.box[2] - lot.box[0], lot.box[3] - lot.box[1]));
  return (x: number, z: number) => {
    const d = lot.deep(x, z);
    /* 外圈从收口的地方（自己的坐标的原点）往两边排过去 */
    if (d < from) return (240 * Math.hypot(x, z)) / far;
    return 160 + (all - 160) * Math.min(1, (d - from) / Math.max(0.05, lot.most - from)) ** 0.9;
  };
};
