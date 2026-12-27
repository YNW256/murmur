import type { Solid } from "./clay";
import { welder } from "./grain";

/**
 * 接缝：一块料搭在、插进另一块木头的平面上，挨着的地方压一圈窄窄的暗，东西才是坐在上头的，不是贴上去的。
 * 在那个面上照着接触的轮廓贴一圈细条，木纹、朝向全抄那个面自己的，颜色和“敞亮”（aLook.y）从暗慢慢回到原来，
 * 所以外沿看不出边。只有凑近看的那一级有；长的先贴，最多多出不到一成三角。
 */
type P2 = [number, number];
/** 贴在面上多高；在多高的地方切一刀，看压上来的是什么形状。米 */
const LIFT = 0.0003,
  PROBE = 0.0011,
  /** 一圈有多宽 */ WIDE = 0.011,
  /** 最里头剩几成敞亮；颜色再压到几成，压成暖褐，不是发灰 */ DARK = 0.72,
  WARM = [0.74, 0.66, 0.59],
  /** 比这还短的不贴，米 */ SHORT = 0.012,
  /** 最多贴几条：这件东西有多少个三角，就是它的几成；再多也不超过 FEW */ SHARE = 0.018,
  FEW = 260,
  /** 这么多三角的已经够重了（瓦多草厚的房子），一条也不贴 */ HEAVY = 13000;

const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** 一堆点最外面的一圈，逆时针 */
const hull = (l: P2[]): P2[] => {
  l.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P2[]) => {
    const out: P2[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 1e-9) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(l), ...half(l.slice().reverse())];
};
/** 去掉挨得太近的点，圆柱子的一圈才不会碎成一堆小条 */
const thin = (l: P2[], gap: number) => {
  const out: P2[] = [];
  for (const p of l) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > gap) out.push(p);
  }
  while (
    out.length > 3 &&
    Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < gap
  )
    out.pop();
  return out;
};
/** 点带着一个数（离接触的边几成远），被凸的一圈裁掉外面的 */
type Mark = [x: number, y: number, t: number];
const clip = (poly: Mark[], ring: P2[]) => {
  for (let i = 0; i < ring.length && poly.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length],
      side = (p: Mark) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
      out: Mark[] = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k],
        q = poly[(k + 1) % poly.length],
        [u, v] = [side(p), side(q)];
      if (u >= 0) out.push(p);
      if (u >= 0 !== v >= 0) {
        const w = u / (u - v);
        out.push([p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, p[2] + (q[2] - p[2]) * w]);
      }
    }
    poly = out;
  }
  return poly;
};

/** 接触的轮廓往外让出去一圈，拐角处让得多一点，宽窄不匀 */
const ringed = (foot: P2[], wide: number): P2[] =>
  foot.map((q, i) => {
    const many = foot.length,
      l = foot[(i + many - 1) % many],
      o = foot[(i + 1) % many],
      a = Math.hypot(q[0] - l[0], q[1] - l[1]) || 1,
      b = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1,
      x = (q[1] - l[1]) / a + (o[1] - q[1]) / b,
      y = -(q[0] - l[0]) / a - (o[0] - q[0]) / b,
      far =
        (wide * (1 + 0.3 * Math.sin((q[0] * 91 + q[1] * 57 + i) * 7.3))) / Math.max(0.5, (x * x + y * y) / 2);
    return [q[0] + x * far, q[1] + y * far];
  });

/** 一格多大，米：找挨着的料时按格子找 */
const CELL = 0.09,
  cellOf = (x: number, y: number, z: number) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;

export function* tucked(s: Solid): Generator<void, Solid> {
  const { pos, nor, look, skin, ink, idx } = s,
    n = pos.length / 3;
  let wood = false;
  for (let i = 0; i < look.length && !wood; i += 3) wood = look[i] > 0.9 && look[i] < 1.25;
  if (!wood || idx.length / 3 > HEAVY) return s;
  const root = (l: Int32Array, a: number) => {
      while (l[a] !== a) a = l[a] = l[l[a]];
      return a;
    },
    /** 共用位置的三角算一块料；共用编号的算一个面 */ whole = new Int32Array(n),
    face = new Int32Array(n),
    spotOf = welder(pos, n);
  /* 只看木头、绳子和铁件、布这些；石头、瓦有自己的缝，一栋房子上几千块，不去量它们 */
  const counts = (v: number) => look[v * 3] > 0.5 && look[v * 3] < 2.5,
    list: number[] = [];
  for (let v = 0; v < n; v++) {
    face[v] = v;
    whole[v] = counts(v) ? spotOf(v) : v;
  }
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    if (!counts(a)) continue;
    list.push(i);
    const w = root(whole, a),
      f = root(face, a);
    whole[root(whole, idx[i + 1])] = w;
    whole[root(whole, idx[i + 2])] = w;
    face[root(face, idx[i + 1])] = f;
    face[root(face, idx[i + 2])] = f;
  }
  yield;
  /* 每块料的外框、三角 */
  const no = new Int32Array(n).fill(-1),
    tris: number[][] = [],
    box: number[] = [],
    faces = new Map<number, number[]>();
  for (const i of list) {
    const a = idx[i],
      kind = look[a * 3],
      r = root(whole, a);
    if (no[r] < 0) {
      no[r] = tris.length;
      tris.push([]);
      box.push(1e9, 1e9, 1e9, -1e9, -1e9, -1e9);
    }
    const p = no[r];
    tris[p].push(i);
    for (let q = 0; q < 3; q++)
      for (let k = 0; k < 3; k++) {
        const v = pos[idx[i + q] * 3 + k],
          o = p * 6 + k;
        if (v < box[o]) box[o] = v;
        if (v > box[o + 3]) box[o + 3] = v;
      }
    if (kind < 0.9 || kind > 1.25 || look[a * 3 + 2] > 0) continue;
    const f = root(face, a),
      l = faces.get(f);
    if (l) l.push(i);
    else faces.set(f, [i]);
  }
  /* 按格子放好。整面墙那样的大块不放：木头靠着墙的地方，墙自己就挡着光 */
  const cells = new Map<number, number[]>(),
    seen = new Int32Array(tris.length).fill(-1),
    down = (v: number) => Math.floor(v / CELL);
  for (let p = 0; p < tris.length; p++) {
    const o = p * 6;
    if (tris[p].length > 400) continue;
    for (let x = down(box[o]); x <= down(box[o + 3]); x++)
      for (let y = down(box[o + 1]); y <= down(box[o + 4]); y++)
        for (let z = down(box[o + 2]); z <= down(box[o + 5]); z++) {
          const k = cellOf(x, y, z),
            l = cells.get(k);
          if (l) l.push(p);
          else cells.set(k, [p]);
        }
  }
  yield;
  /** 量好了还没贴的：在哪个面上（第一个三角的三个点、横竖两个方向、朝向），什么形状，多长 */
  type Bit = {
    a: number;
    b: number;
    c: number;
    u: number[];
    w: number[];
    m: number[];
    B: P2;
    C: P2;
    bit: Mark[];
    long: number;
  };
  const bits: Bit[] = [];
  let work = 0,
    turn = 0;
  const todo = [...faces.values()],
    /* 面多的是房子，离得远些看：小面不量 */ small = todo.length > 700 ? 2e-3 : 4e-4;
  for (let at = 0; at < todo.length; at++) {
    const mine = todo[at];
    turn++;
    if (mine.length > 10) continue;
    const a = idx[mine[0]] * 3,
      b = idx[mine[0] + 1] * 3,
      c = idx[mine[0] + 2] * 3,
      [ax, ay, az] = [pos[a], pos[a + 1], pos[a + 2]],
      [ex, ey, ez] = [pos[b] - ax, pos[b + 1] - ay, pos[b + 2] - az],
      [gx, gy, gz] = [pos[c] - ax, pos[c + 1] - ay, pos[c + 2] - az];
    let [mx, my, mz] = [ey * gz - ez * gy, ez * gx - ex * gz, ex * gy - ey * gx];
    const area = Math.sqrt(mx * mx + my * my + mz * mz);
    /* 太小的、朝下看不见的 */
    if (area < small || my < -0.5 * area) continue;
    mx /= area;
    my /= area;
    mz /= area;
    const off = ax * mx + ay * my + az * mz,
      high = (v: number) => pos[v * 3] * mx + pos[v * 3 + 1] * my + pos[v * 3 + 2] * mz - off,
      span = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    let level = true;
    for (const i of mine)
      for (let q = 0; q < 3; q++) {
        const v = idx[i + q];
        if (Math.abs(high(v)) > 0.0012) level = false;
        for (let k = 0; k < 3; k++) {
          const c = pos[v * 3 + k];
          if (c - PROBE * 1.5 < span[k]) span[k] = c - PROBE * 1.5;
          if (c + PROBE * 1.5 > span[k + 3]) span[k + 3] = c + PROBE * 1.5;
        }
      }
    /* 四角歪一点的板，面不是平的：两个三角各贴各的 */
    if (!level) {
      if (mine.length < 5) for (const i of mine) todo.push([i]);
      continue;
    }
    const l = 1 / Math.sqrt(ex * ex + ey * ey + ez * ez),
      [ux, uy, uz] = [ex * l, ey * l, ez * l],
      [wx, wy, wz] = [my * uz - mz * uy, mz * ux - mx * uz, mx * uy - my * ux],
      flat = (x: number, y: number, z: number): P2 => [
        (x - ax) * ux + (y - ay) * uy + (z - az) * uz,
        (x - ax) * wx + (y - ay) * wy + (z - az) * wz,
      ],
      own = no[root(whole, idx[mine[0]])];
    /* 这个面的轮廓，真有东西压上来才量 */
    let ring: P2[] | undefined,
      wide = 0,
      B: P2 = [0, 0],
      C: P2 = [0, 0];
    for (let x = down(span[0]); x <= down(span[3]); x++)
      for (let y = down(span[1]); y <= down(span[4]); y++)
        for (let z = down(span[2]); z <= down(span[5]); z++)
          for (const p of cells.get(cellOf(x, y, z)) ?? []) {
            if (p === own || seen[p] === turn) continue;
            seen[p] = turn;
            const o = p * 6;
            if (box[o] > span[3] || box[o + 1] > span[4] || box[o + 2] > span[5]) continue;
            if (box[o + 3] < span[0] || box[o + 4] < span[1] || box[o + 5] < span[2]) continue;
            /* 整个外框都在切口的一侧，就碰不着 */
            const middle =
                ((box[o] + box[o + 3]) * mx +
                  (box[o + 1] + box[o + 4]) * my +
                  (box[o + 2] + box[o + 5]) * mz) /
                  2 -
                off -
                PROBE,
              reach =
                ((box[o + 3] - box[o]) * Math.abs(mx) +
                  (box[o + 4] - box[o + 1]) * Math.abs(my) +
                  (box[o + 5] - box[o + 2]) * Math.abs(mz)) /
                2;
            if (Math.abs(middle) >= reach) continue;
            /* 离这个面一毫米切一刀，切出来的点 */
            const dots: P2[] = [];
            for (const t of tris[p]) {
              const d0 = high(idx[t]) - PROBE,
                d1 = high(idx[t + 1]) - PROBE,
                d2 = high(idx[t + 2]) - PROBE;
              if (d0 > 0 === d1 > 0 && d1 > 0 === d2 > 0) continue;
              const cut = (i: number, j: number, d: number, e: number) => {
                if (d > 0 === e > 0) return;
                const f = d / (d - e);
                dots.push(
                  flat(
                    pos[i * 3] + (pos[j * 3] - pos[i * 3]) * f,
                    pos[i * 3 + 1] + (pos[j * 3 + 1] - pos[i * 3 + 1]) * f,
                    pos[i * 3 + 2] + (pos[j * 3 + 2] - pos[i * 3 + 2]) * f,
                  ),
                );
              };
              cut(idx[t], idx[t + 1], d0, d1);
              cut(idx[t + 1], idx[t + 2], d1, d2);
              cut(idx[t + 2], idx[t], d2, d0);
            }
            if ((work += tris[p].length) > 1500) {
              work = 0;
              yield;
            }
            if (dots.length < 3) continue;
            if (!ring) {
              const r = (ring = hull(
                mine.flatMap((i) =>
                  [0, 1, 2].map((q) =>
                    flat(pos[idx[i + q] * 3], pos[idx[i + q] * 3 + 1], pos[idx[i + q] * 3 + 2]),
                  ),
                ),
              ));
              wide = Math.min(
                WIDE,
                0.3 *
                  Math.min(
                    ...r.map((p, i) =>
                      Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]),
                    ),
                  ),
              );
              B = flat(pos[b], pos[b + 1], pos[b + 2]);
              C = flat(pos[c], pos[c + 1], pos[c + 2]);
            }
            if (ring.length < 3 || wide < 0.0022) continue;
            const foot = thin(hull(dots), wide * 0.8);
            if (foot.length < 3) continue;
            const out = ringed(foot, wide);
            for (let i = 0; i < foot.length; i++) {
              const j = (i + 1) % foot.length,
                bit = clip(
                  [
                    [foot[i][0], foot[i][1], 0],
                    [out[i][0], out[i][1], 1],
                    [out[j][0], out[j][1], 1],
                    [foot[j][0], foot[j][1], 0],
                  ],
                  ring,
                );
              if (bit.length < 3) continue;
              const long = Math.max(...bit.map((q) => Math.hypot(q[0] - bit[0][0], q[1] - bit[0][1])));
              if (long > SHORT)
                bits.push({ a, b, c, u: [ux, uy, uz], w: [wx, wy, wz], m: [mx, my, mz], B, C, bit, long });
            }
          }
  }
  if (!bits.length) return s;
  bits.sort((p, q) => q.long - p.long);
  s.settled = n;
  s.cut();
  const most = Math.min(FEW, Math.max(8, Math.round((idx.length / 3) * SHARE)));
  for (const { a, b, c, u, w, m, B, C, bit } of bits.slice(0, most)) {
    const det = B[0] * C[1] - B[1] * C[0];
    const put = bit.map(([x, y, t]) => {
      /* 木纹坐标、颜色、敞亮：照面上第一个三角推出去 */
      const f1 = (x * C[1] - y * C[0]) / det,
        f2 = (B[0] * y - B[1] * x) / det,
        f0 = 1 - f1 - f2,
        mix = (l: number[], k: number) => l[a + k] * f0 + l[b + k] * f1 + l[c + k] * f2,
        k = pos.length / 3;
      for (let q = 0; q < 3; q++) pos.push(pos[a + q] + u[q] * x + w[q] * y + m[q] * LIFT);
      nor.push(mix(nor, 0), mix(nor, 1), mix(nor, 2));
      for (let q = 0; q < 3; q++) ink.push(mix(ink, q) * (WARM[q] + (1 - WARM[q]) * t));
      skin.push(mix(skin, 0), mix(skin, 1), skin[a + 2]);
      look.push(look[a], mix(look, 1) * (DARK + (1 - DARK) * t), look[a + 2]);
      if (s.glow.length) s.glow.push(-1, -1, -1);
      s.hosts.push(a / 3);
      return k;
    });
    for (let k = 1; k + 1 < put.length; k++) idx.push(put[0], put[k], put[k + 1]);
  }
  return s;
}
