import * as T from "three";
import type { Leafy, Solid } from "./clay";
import { joined } from "./mass";

/**
 * 小块长在哪：花、果子、铃铛各有各的簇心，树冠一晃，它按自己的簇心走，底下那簇叶子按叶子的走，
 * 两边就脱开了，看着像飘在空中乱抖。这里在造网格的时候量一量每一小块挨着谁，记下来：
 * 以后它整块跟着那一处走，自己只轻轻点一点头（material/things.ts 的 ride）。
 *
 * 不用每样素材自己写：谁小、谁挨着谁，是从网格上量出来的，以后加的花也不会脱开。
 */
/** 从自己的簇心到它挨着的那一簇的簇心：xyz；w 是那一处的三个数并在一起的，负的。1 就是没有挨着谁，照自己的走 */
export type Hold = T.BufferAttribute;
/** 晃多少（二十分之几）、离叶根多远、节奏，并成一个数。着色器里拆开 */
export const holdCode = (w: number, tip: number, luck: number) =>
  -(
    1 +
    Math.min(63, Math.round(w * 20)) * 65536 +
    Math.round(Math.min(1, Math.max(0, tip)) * 255) * 256 +
    Math.min(255, Math.floor(luck * 256))
  );
/** 叶尖抖得比叶根厉害得多。挨着叶尖的小块跟到这么多为止，再多就是高频的乱颤 */
const TIP = 0.45,
  /** 比树冠里平常的一簇小这么多，算小块。颜色和叶子不一样的（花、果）放宽 */ SMALL = 0.62,
  PETAL = 2.2;

type Clump = {
  /** 哪几个点 */ ids: number[];
  lo: [number, number, number];
  hi: [number, number, number];
  /** 每个点有自己的簇心：秆子、枝条、长叶子，弯着走的，不会是小块 */ bendy: boolean;
  green: number;
  size: number;
};
/** 一堆点，问“离这里最近的是哪个”。几千朵花问几万个点，挨个比要十几毫秒，先按格子分好 */
class Near {
  private head = new Int32Array(8192).fill(-1);
  private next: Int32Array;
  constructor(
    private pos: ArrayLike<number>,
    ids: Iterable<number> | number,
  ) {
    this.next = new Int32Array(pos.length / 3);
    const add = (i: number) => {
      const k = this.slot(this.cell(pos[i * 3]), this.cell(pos[i * 3 + 1]), this.cell(pos[i * 3 + 2]));
      this.next[i] = this.head[k];
      this.head[k] = i;
    };
    if (typeof ids === "number") for (let i = 0; i < ids; i++) add(i);
    else for (const i of ids) add(i);
  }
  private cell = (v: number) => Math.floor(v * 16);
  private slot = (x: number, y: number, z: number) =>
    (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 8191;
  /** far 以内最近的那个点和离多远，没有就是 -1。more 是这个点另外加多少 */
  find(at: ArrayLike<number>, far: number, more?: (i: number) => number): [i: number, d: number] {
    const { pos, head, next } = this,
      [x, y, z] = [this.cell(at[0]), this.cell(at[1]), this.cell(at[2])],
      most = Math.ceil(far * 16);
    let best = far,
      on = -1;
    /* 一圈一圈往外找，外面那圈再近也比不过手里这个了，就停 */
    for (let r = 0; r <= most && (r - 1) / 16 < best; r++)
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          const step = Math.max(Math.abs(a), Math.abs(b)) === r || !r ? 1 : 2 * r;
          for (let c = -r; c <= r; c += step)
            for (let i = head[this.slot(x + a, y + b, z + c)]; i >= 0; i = next[i]) {
              const d =
                Math.hypot(pos[i * 3] - at[0], pos[i * 3 + 1] - at[1], pos[i * 3 + 2] - at[2]) +
                (more?.(i) ?? 0);
              if (d < best) {
                best = d;
                on = i;
              }
            }
        }
    return [on, best];
  }
}
const none = () => new T.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4, false, 1e6);

/**
 * 叶尖抖多远是按大叶子定的，两厘米。十来厘米的小叶子也抖这么远，就乱成一团，所以越小抖得越少。
 * 返回要减掉八分之几，加在 aTip.z 上（每份占 4，再往上是 kit/mass.ts 的），着色器里拆开
 */
const LEAF = 0.22;
const hushed = (big: number) => Math.min(5, Math.max(0, Math.round((1 - big / LEAF) * 8)));

/** 每个点跟着谁走。一块小的都没有，就全体共用一个“照自己的走”，不多占地方。hush 是每个点少抖八分之几，写在里面带回去 */
export const moor = (l: Leafy, solid?: Solid, hush?: Uint8Array, up = joined(l)): Hold => {
  const { pos, hub, tip, ink } = l,
    n = pos.length / 3,
    same = (a: number, b: number) =>
      hub[a * 4] === hub[b * 4] && hub[a * 4 + 1] === hub[b * 4 + 1] && hub[a * 4 + 2] === hub[b * 4 + 2];
  /* 连在一起的一片一片 */
  const parts = new Map<number, Clump>();
  for (let i = 0; i < n; i++) {
    /* 布不算 */
    if (tip[i * 3 + 1] < -0.5) continue;
    const r = up[i];
    let c = parts.get(r);
    if (!c)
      parts.set(
        r,
        (c = { ids: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], bendy: false, green: 0, size: 0 }),
      );
    if (c.ids.length && !same(c.ids[0], i)) c.bendy = true;
    c.ids.push(i);
    for (let k = 0; k < 3; k++) {
      c.lo[k] = Math.min(c.lo[k], pos[i * 3 + k]);
      c.hi[k] = Math.max(c.hi[k], pos[i * 3 + k]);
    }
    if (ink[i * 3 + 1] > ink[i * 3] && ink[i * 3 + 1] > ink[i * 3 + 2]) c.green++;
  }
  if (hush)
    for (const c of parts.values()) {
      const k = hushed(Math.hypot(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]));
      if (k) for (const i of c.ids) hush[i] = k;
    }
  /* 簇心一样、又挨着的，是一块：一朵花的几片花瓣。隔得远的各算各的（一枝上的几颗果子） */
  const near = (a: Clump, b: Clump, gap: number) =>
      a.lo.every((v, k) => v - gap < b.hi[k] && b.lo[k] - gap < a.hi[k]),
    /** 簇心在不在它身上 */ about = (c: Clump) => {
      const o = c.ids[0] * 4;
      return c.lo.every((v, k) => hub[o + k] > v - 0.02 && hub[o + k] < c.hi[k] + 0.02);
    },
    pour = (a: Clump, b: Clump) => {
      for (const i of b.ids) a.ids.push(i);
      for (let k = 0; k < 3; k++) {
        a.lo[k] = Math.min(a.lo[k], b.lo[k]);
        a.hi[k] = Math.max(a.hi[k], b.hi[k]);
      }
      a.green += b.green;
    },
    by = new Map<string, Clump[]>(),
    all: Clump[] = [];
  for (const c of parts.values()) {
    if (c.bendy || !about(c)) {
      all.push(c);
      continue;
    }
    const o = c.ids[0] * 4,
      key = `${hub[o]},${hub[o + 1]},${hub[o + 2]}`,
      l = by.get(key);
    if (!l) by.set(key, [c]);
    else {
      let home: Clump | undefined;
      for (let i = l.length - 1; i >= 0; i--)
        if (near(l[i], c, 0.01)) {
          if (!home) pour((home = l[i]), c);
          else {
            pour(home, l[i]);
            l.splice(i, 1);
          }
        }
      if (!home) l.push(c);
    }
  }
  for (const l of by.values()) all.push(...l);
  const code0 = (out: Float32Array, c: Clump) => {
      for (const i of c.ids) out[i * 4 + 3] = holdCode(0, 0, 0);
    },
    fresh = () => {
      const out = new Float32Array(n * 4);
      for (let i = 3; i < out.length; i += 4) out[i] = 1;
      return out;
    },
    /** 写明了是开在枝上的花，见 clay.ts 的 FALLS */ falls = (c: Clump) =>
      Math.floor(tip[c.ids[0] * 3 + 1] / 2) === 2,
    lying = (c: Clump) => c.lo[1] < 0.05 && c.hi[1] < 0.16;
  /* 整份都是落在地上的花瓣、花球：树晃它不晃 */
  if (all.length && all.every((c) => !c.bendy && lying(c))) {
    if (all.every((c) => !(hub[c.ids[0] * 4 + 3] > 0))) return none();
    const out = fresh();
    for (const c of all) code0(out, c);
    return new T.BufferAttribute(out, 4);
  }
  if (all.length < 2) return none();
  /* 平常的一簇多大：按占的地方算，占去一半以上的那种说了算 */
  let room = 0,
    green = 0;
  for (const c of all) {
    c.size = Math.hypot(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]) / 2;
    room += c.size ** 2;
    if (c.green * 2 > c.ids.length) green += c.size ** 2;
  }
  all.sort((a, b) => b.size - a.size);
  let left = room / 2;
  const bulk = all.find((c) => (left -= c.size ** 2) <= 0)!.size,
    leafy = green * 2 > room,
    small = all.filter(
      (c) =>
        !c.bendy &&
        hub[c.ids[0] * 4 + 3] > 0 &&
        (c.size < bulk * SMALL ||
          (c.size < bulk * PETAL && (falls(c) || (leafy && c.green * 2 < c.ids.length)))),
    );
  if (!small.length) return none();
  const little = new Set(small),
    soft = new Near(
      pos,
      all.filter((c) => !little.has(c)).flatMap((c) => c.ids),
    ),
    hards = solid && !solid.empty ? new Near(solid.pos, solid.pos.length / 3) : undefined,
    out = fresh();
  for (const c of small) {
    const a = c.ids[0] * 4,
      /* 从簇心问：花的簇心在花托上。簇心不在自己身上的（一枝上的几颗果子共用一个），从正中问 */
      own = about(c),
      at = c.lo.map((v, k) => (own ? hub[a + k] : (v + c.hi[k]) / 2)),
      /* 一样近的，挑靠叶根的：叶尖抖得厉害 */
      [on, gap] = soft.find(at, Math.max(0.1, c.size * 1.8), (i) => 0.05 * Math.min(1, tip[i * 3])),
      /* 挨着硬的（花盆沿、树干）比挨着叶子近得多：长在硬的上面，叶子抖它不抖。掉在地上的也不抖 */
      hard = (on < 0 && lying(c)) || (!!hards && hards.find(at, Math.min(gap * 0.4, c.size))[0] >= 0);
    const own_ = hub[a + 3],
      at_ = on < 0 || hard ? c.ids[0] : on,
      host = hard ? 0 : hub[at_ * 4 + 3],
      /* 本来就写着几乎不晃的（椰子），还是几乎不晃 */
      stiff = own_ < host * 0.5,
      code = holdCode(
        stiff ? own_ : host,
        stiff || at_ !== on ? 0 : Math.min(TIP, tip[on * 3]),
        Math.max(0, tip[at_ * 3 + 1]) % 2,
      );
    for (const i of c.ids) {
      if (on >= 0 && !hard) for (let k = 0; k < 3; k++) out[i * 4 + k] = hub[on * 4 + k] - hub[i * 4 + k];
      out[i * 4 + 3] = code;
    }
  }
  return new T.BufferAttribute(out, 4);
};
