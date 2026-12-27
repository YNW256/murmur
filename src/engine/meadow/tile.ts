import * as T from "three";
import type { GrassSet } from "../params";
import { hash } from "../random";
import { bladeGeometry } from "../grass/blade";

/** 一格 1.8 米，正好 51×51 个长草的位置；中间那一小块占 3×2 格 */
export const TILE = 1.8;
const CELLS = 51;
/** 草的前三级各自到多远，米。再远就是最粗的那级。画质省的时候等比缩，见 meadow.ts 的 frame */
export const RANGE = [5.2, 12, 23];

/** 一片草只打一次光时，光打在叶子上的哪几点：靠根的、正中的、靠尖的，离根多高（叶子长 0.9）。见 once.ts */
export const ENDS = [0.3, 0.6, 0.8] as const;
/** 叶子上这么高的地方有多亮：越往上越亮，是一条直线 */
const toneAt = (s: GrassSet, h: number) => 0.88 + (s.tipLight * (h + 0.035)) / 0.92;
/** 那几点在哪、有多亮。叶子往前弯，点跟着往前让，也抬起来一点朝着天（w） */
export const ends = (s: GrassSet) => ({
  at: ENDS.map((h) => {
    const t = (h + 0.035) / 0.92,
      bow = s.bend * 0.18;
    return new T.Vector4(0, h, -t * t * bow, (2 * t * bow) / 0.92);
  }),
  tones: ENDS.map((h) => toneAt(s, h)),
});
type Shape = {
  pos: number[];
  to: number[];
  nor: number[];
  shade: number[];
  idx: number[];
  n: number;
};
/** 轮廓在这个高度上最左、最右到哪 */
const spanAt = (p: T.BufferAttribute | T.InterleavedBufferAttribute, h: number): [number, number] => {
  let a = Infinity,
    b = -Infinity;
  for (let i = 0; i < p.count; i++) {
    const k = (i + 1) % p.count,
      [u, v] = [p.getY(i), p.getY(k)];
    if ((h - u) * (h - v) > 0) continue;
    const t = Math.abs(v - u) < 1e-7 ? 0 : (h - u) / (v - u),
      x = p.getX(i) + (p.getX(k) - p.getX(i)) * t;
    a = Math.min(a, x);
    b = Math.max(b, x);
  }
  return a > b ? [0, 0] : [a, b];
};
/**
 * 同一片草的四级：19 面、7 面、5 面、3 面。slim 见 grass/blade.ts。
 * 粗的几级照着叶子真正的左右两边去凑：叶子往一边歪，头不在正中，只凑一边的话离远了会变窄、变尖
 */
export const bladeLevels = (s: GrassSet, slim = false): Shape[] => {
  const g = bladeGeometry(s, slim),
    p = g.attributes.position,
    c = g.attributes.color,
    n = p.count;
  let top = -9,
    low = 9;
  for (let i = 0; i < n; i++) {
    top = Math.max(top, p.getY(i));
    low = Math.min(low, p.getY(i));
  }
  /** 这个高度上，叶子的正中偏了多少、半边有多宽 */
  const mean = (h: number) => {
      const [a, b] = spanAt(p, Math.min(h, top - 1e-5));
      return (a + b) / 2;
    },
    wide = (h: number) => {
      const [a, b] = spanAt(p, Math.min(h, top - 1e-5));
      return (b - a) / 2;
    },
    len = top - low,
    bow = s.bend * 0.18,
    z = (x: number, h: number) => {
      const t = (h - low) / len;
      return -t * t * bow + x * x * 0.7;
    };
  /* 粗的几级：唯一的尖点放在根上（埋在草里看不见），叶尖留一条短边，所以头是圆钝的。
   * 每一级的几排宽窄自动去凑原来的轮廓，越靠近叶尖越要凑得准：还看得清叶子的两级，点都往头上挤，根不管；
   * 最粗的那级只剩几个像素，凑的是整片有多大 */
  type Row = [h: number, w: number, z: number, c: number];
  const W = (t: number) => wide(low + len * t),
    N = 60,
    /* 下面要比上几千遍，先查好 */ OUT = Array.from({ length: N + 1 }, (_, i) => W(i / N));
  const fit = (t: number[], round: boolean): Row[] => {
    const q = [...t, ...t.map(W)],
      n = t.length,
      cost = () => {
        let e = 0;
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          let a = 0,
            wa = 0,
            w = 0;
          for (let j = 0; j < n; j++) {
            if (u <= q[j]) {
              w = wa + ((q[n + j] - wa) * (u - a)) / Math.max(1e-4, q[j] - a);
              break;
            }
            a = q[j];
            wa = q[n + j];
          }
          e +=
            Math.abs(w - OUT[i]) *
            (round ? 0.25 * T.MathUtils.clamp(u * 5 - 0.4, 0, 1) + 8 * u ** 8 : 0.4 + 2.2 * u * u);
        }
        return e;
      };
    let best = cost();
    for (let step = 0.08; step > 0.004; step *= 0.6)
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < q.length; k++)
          for (const d of [step, -step]) {
            const was = q[k];
            q[k] += k < n ? d : d * 0.4;
            const ok =
              k >= n
                ? q[k] > 0
                : q[k] > (k ? q[k - 1] + 0.05 : 0.08) && q[k] < (k + 1 < n ? q[k + 1] - 0.05 : 1);
            const c = ok ? cost() : 9e9;
            if (c < best) best = c;
            else q[k] = was;
          }
    return [
      [low, 0, z(0, low), mean(low)],
      ...t.map((_, j): Row => {
        const h = low + len * q[j];
        return [h, q[n + j], z(q[n + j], h), mean(h)];
      }),
    ];
  };
  const mid = fit([0.28, 0.6, 0.86, 0.985], true),
    few = fit([0.4, 0.76, 0.97], true),
    last = fit([0.6, 0.94], false),
    tone = (h: number) => 0.88 + s.tipLight * ((h - low) / len);
  /** 在粗的那一级上，这个高度的边在哪 */
  const side = (q: Row[], h: number): Row => {
    for (let i = 1; i < q.length; i++)
      if (h <= q[i][0]) {
        const k = Math.max(0, (h - q[i - 1][0]) / (q[i][0] - q[i - 1][0]));
        const [a, b] = [q[i - 1], q[i]],
          at = (n: 1 | 2 | 3) => a[n] + (b[n] - a[n]) * k;
        return [h, at(1), at(2), at(3)];
      }
    return q[q.length - 1];
  };
  /* 每个点记住“退到下一级时该站在哪”，快到换级的距离时先慢慢挪过去，换的那一下就看不出来 */
  const fine: Shape = { pos: [], to: [], nor: [], shade: [], idx: Array.from(g.index!.array), n },
    head = mid[mid.length - 1];
  for (let i = 0; i < n; i++) {
    const x = p.getX(i),
      h = p.getY(i),
      r = side(mid, h),
      over = h > head[0],
      aside = x - mean(h);
    fine.pos.push(x, h, p.getZ(i));
    if (over)
      fine.to.push(
        head[3] + T.MathUtils.clamp(aside / Math.max(1e-4, wide(head[0])), -1, 1) * head[1],
        head[0],
        head[2],
      );
    else fine.to.push(r[3] + Math.sign(aside) * r[1], r[0], r[2]);
    fine.nor.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
    fine.shade.push(c.getX(i));
  }
  /* 粗的那级的每个拐角，都让最近的一个点站上去，两级的轮廓才完全重合 */
  {
    const used = new Set<number>();
    for (const [h, w, zz, c] of mid)
      for (const sg of w > 0 ? [-1, 1] : [0]) {
        let at = -1,
          near = 9;
        for (let i = 0; i < n; i++) {
          if (used.has(i) || (sg && Math.sign(p.getX(i) - mean(p.getY(i))) !== sg)) continue;
          const d = Math.hypot(fine.to[i * 3] - c - sg * w, fine.to[i * 3 + 1] - h);
          if (d < near) {
            near = d;
            at = i;
          }
        }
        if (at >= 0) {
          used.add(at);
          fine.to.splice(at * 3, 3, c + sg * w, h, zz);
        }
      }
  }
  const build = (q: Row[], next?: Row[]): Shape => {
    const o: Shape = { pos: [], to: [], nor: [], shade: [], idx: [0, 1, 2], n: 0 };
    q.forEach(([h, w, zz, c], i) => {
      /* 从叶尖往下一一对上；多出来的那排贴到最下面那条边上 */ const m = q.length - 1 - i,
        to: Row = !next
          ? [h, w, zz, c]
          : i === 0
            ? next[0]
            : m < next.length - 1
              ? next[next.length - 1 - m]
              : side(next, low + (next[1][0] - low) * 0.6);
      for (const sg of i ? [-1, 1] : [0]) {
        o.pos.push(c + sg * w, h, zz);
        o.to.push(to[3] + sg * to[1], to[0], to[2]);
        o.nor.push(0, 0.1, 1);
        o.shade.push(tone(h));
        o.n++;
      }
    });
    for (let i = 1; i + 1 < q.length; i++) {
      const a = i * 2 - 1;
      o.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    return o;
  };
  g.dispose();
  return [fine, build(mid, few), build(few, last), build(last)];
};

const byte = (shade: number) => Math.min(255, Math.round(shade * 190));
/** 一格草切成的一小份：是哪一角，和里面留得最久的到最早收光的第几档。用不着的几份可以不画 */
export type Patch = {
  /** 这一角的正中，离格子正中多远，米 */ x: number;
  z: number;
  /** 罩得住这一角的半径 */ r: number;
  /** 越远留得越少：留到不足这么多成时，这一档一片都不剩 */ least: number;
  geometry: T.BufferGeometry;
  /** 一片草一两个点：只打一次光的那一遍画它 */ dots: T.BufferGeometry;
  /** 这一份从整格里的第几片画起，到第几片 */ from: number;
  end: number;
};
/**
 * 把一格草合成一整块网格。blade：根的位置、朝向、倾斜；more：高、宽、色差、第几个留下来。
 *
 * 分成 cells × cells 个角，每个角再按“第几个留下来”分 tiers 档，各档里也从先收的排到后收的。一共还是这些草，
 * 一片没动，只是挨着的一批要么都在画面里、都还留着，要么都不在：显卡是一批三十来个点一起算的，
 * 一批里只要有一个用得着，整批就都得算完。各份共用同一套数据，只是从哪画到哪不一样
 */
export const tileGeometry = (
  s: GrassSet,
  kind: number,
  sh: Shape,
  keep: number,
  cells: number,
  tiers: number,
  /** 远的：一片草只打一次光，不分两头 */ far: boolean,
) => {
  const list: number[][] = [];
  for (let j = 0; j < CELLS; j++)
    for (let i = 0; i < CELLS; i++) {
      const id = 7000000 + kind * 100000 + j * CELLS + i,
        r = (q: number) => hash(id, q, s.seed);
      if (r(2) >= (0.96 * s.density) / 1.5) continue;
      const rank = r(29);
      if (rank > keep) continue;
      list.push([
        ((i + 0.12 + r(0) * 0.76) / CELLS - 0.5) * TILE,
        ((j + 0.12 + r(1) * 0.76) / CELLS - 0.5) * TILE,
        r(3) * Math.PI * 2,
        0.08 + r(4) * 0.3,
        2 ** ((r(5) * 2 - 1) * s.heightRandom),
        0.85 + r(6) * 0.3,
        r(7) * 2 - 1,
        rank,
      ]);
    }
  const along = (v: number) => Math.min(cells - 1, Math.floor((v / TILE + 0.5) * cells)),
    partOf = (b: number[]) =>
      (along(b[1]) * cells + along(b[0])) * tiers + Math.min(tiers - 1, Math.floor((b[7] / keep) * tiers));
  list.sort((a, b) => partOf(a) - partOf(b) || a[7] - b[7]);
  const n = list.length,
    V = sh.n,
    pos = new Float32Array(n * V * 3),
    to = new Float32Array(n * V * 3),
    nor = new Int8Array(n * V * 4),
    col = new Uint8Array(n * V * 4),
    blade = new Float32Array(n * V * 4),
    more = new Float32Array(n * V * 4),
    idx = new Uint32Array(n * sh.idx.length);
  list.forEach((b, k) => {
    pos.set(sh.pos, k * V * 3);
    to.set(sh.to, k * V * 3);
    for (let v = 0; v < V; v++) {
      const o = (k * V + v) * 4;
      for (let a = 0; a < 3; a++) nor[o + a] = Math.round(T.MathUtils.clamp(sh.nor[v * 3 + a], -1, 1) * 127);
      col[o] = byte(sh.shade[v]);
      /* 是这一格里的第几片，分成两个字节 */
      col[o + 1] = k & 255;
      col[o + 2] = k >> 8;
      for (let a = 0; a < 4; a++) {
        blade[o + a] = b[a];
        more[o + a] = b[a + 4];
      }
    }
    for (let i = 0; i < sh.idx.length; i++) idx[k * sh.idx.length + i] = sh.idx[i] + k * V;
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("aTo", new T.BufferAttribute(to, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 4, true));
  g.setAttribute("color", new T.BufferAttribute(col, 4, true));
  g.setAttribute("aBlade", new T.BufferAttribute(blade, 4));
  g.setAttribute("aMore", new T.BufferAttribute(more, 4));
  g.setIndex(new T.BufferAttribute(idx, 1));
  /* 点：第几样写在颜色的末一个字节里，0 靠根，255 靠尖，中间是正中 */
  const ones = new T.BufferGeometry(),
    parts = far
      ? [[1, 128]]
      : [
          [0, 0],
          [2, 255],
        ],
    P = parts.length,
    every = (a: Float32Array) =>
      new T.BufferAttribute(
        Float32Array.from({ length: n * P * 4 }, (_, i) => a[Math.floor(i / 4 / P) * V * 4 + (i % 4)]),
        4,
      );
  ones.setAttribute("aBlade", every(blade));
  ones.setAttribute("aMore", every(more));
  ones.setAttribute(
    "color",
    new T.BufferAttribute(
      Uint8Array.from(
        list.flatMap((_, k) => parts.flatMap(([i, c]) => [byte(toneAt(s, ENDS[i])), k & 255, k >> 8, c])),
      ),
      4,
      true,
    ),
  );
  const patches: Patch[] = [],
    step = TILE / cells;
  let from = 0;
  for (let k = 0; k < cells * cells * tiers; k++) {
    let end = from;
    while (end < n && partOf(list[end]) === k) end++;
    const q = new T.BufferGeometry(),
      corner = Math.floor(k / tiers);
    for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a);
    q.setIndex(g.index);
    q.setDrawRange(from * sh.idx.length, (end - from) * sh.idx.length);
    q.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    q.userData = { blades: end - from, tris: ((end - from) * sh.idx.length) / 3 };
    const dots = new T.BufferGeometry();
    for (const [name, a] of Object.entries(ones.attributes)) dots.setAttribute(name, a);
    dots.setDrawRange(from * P, (end - from) * P);
    patches.push({
      dots,
      from,
      end,
      x: ((corner % cells) + 0.5) * step - TILE / 2,
      z: (Math.floor(corner / cells) + 0.5) * step - TILE / 2,
      r: step * Math.SQRT1_2,
      least: ((k % tiers) * keep) / tiers,
      geometry: q,
    });
    from = end;
  }
  return patches;
};
