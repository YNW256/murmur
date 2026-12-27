import * as T from "three";
import type { Batch } from "./flock";
import { orderAt, type Order } from "../ground/ground";

type Mesh = T.InstancedMesh;
/** 一次变化怎么走：order 先后图，ms 总时长，local 每一棵自己用掉多少（0–1），bounce 长出来时弹不弹 */
export type Way = { order?: Order; ms: number; local: number; bounce: number };
/** 正在变的一个网格。from、to 都是整份数组，显示用的就是网格自己的矩阵和颜色，所以随时能从眼前这一刻接着变 */
type Actor = {
  mesh: Mesh;
  n: number;
  fm: Float32Array;
  tm: Float32Array;
  fc?: Float32Array;
  tc?: Float32Array;
  ff?: Float32Array;
  tf?: Float32Array;
  late: Float32Array;
  born: Uint8Array;
  t: number;
  way: Way;
  /** 正在藏起来时，真正的样子存在这里 */ hold?: Float32Array;
  end?: () => void;
  shape?: {
    p0: Float32Array;
    p1: Float32Array;
    n0: Float32Array;
    n1: Float32Array;
    c0?: Float32Array;
    c1?: Float32Array;
    /** 退到下一级时站在哪，见 grass/sward.ts */ t0?: Float32Array;
    t1?: Float32Array;
  };
};
/** 一批实例，加上它此刻该不该露面 */
export type Cast = Batch & { shown: boolean };

const outBack = (t: number, s: number) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
  soft = (t: number) => t * t * (3 - 2 * t);
/** 冒头前、缩完后，根埋在土里两厘米：顺着草长的方向往回退 */
const sink = (a: Float32Array, m: Float32Array, o: number) => {
  const l = Math.hypot(m[o + 4], m[o + 5], m[o + 6]);
  if (l > 1e-6) for (let j = 0; j < 3; j++) a[o + 12 + j] -= (m[o + 4 + j] / l) * 0.02;
};
const flatOf = (m: Mesh) => m.geometry.getAttribute("aFlatInk") as T.InstancedBufferAttribute | undefined;

/** 衔接：改动前记住每一棵现在的样子，改动后和新的配对。配得上的慢慢变过去，多出来的从地里长，少掉的缩回地里。 */
export class Morph {
  private cast: Cast[] = [];
  private actors = new Map<Mesh, Actor>();
  private dying = new Map<Mesh, Cast>();
  readonly ghosts = new T.Group();
  constructor(scene: T.Scene) {
    scene.add(this.ghosts);
  }
  get busy() {
    return this.actors.size > 0;
  }
  get casting() {
    return [...this.actors.keys()].some((m) => m.castShadow);
  }
  /** 直接换上，不做过渡（拖滑块时连续换，本身就是连贯的） */
  set(next: Cast[]) {
    for (const c of this.cast) if (!next.some((n) => n.mesh === c.mesh)) this.actors.delete(c.mesh);
    this.cast = next;
  }
  /** 从旧的变到新的。gone：旧网格里已经没有要送走的了，可以释放 */
  go(next: Cast[], way: Way, gone: (mesh: Mesh) => void) {
    /* 眼前每一棵在哪个网格的第几个 */
    const seen = new Map<string, Map<number, [Mesh, number]>>(),
      old = [...this.dying.values(), ...this.cast];
    for (const c of old) {
      let k = seen.get(c.kind);
      if (!k) seen.set(c.kind, (k = new Map()));
      if (!c.shown && !this.actors.has(c.mesh)) continue;
      for (let i = 0; i < c.mesh.count; i++) k.set(c.ids[i], [c.mesh, i]);
    }
    const used = new Map<Mesh, Uint8Array>();
    for (const c of old) used.set(c.mesh, new Uint8Array(c.mesh.count));
    const kept = new Set(next.map((n) => n.mesh));
    for (const c of next) {
      if (!c.shown) continue;
      c.mesh.visible = true;
      const m = c.mesh,
        n = m.count,
        a = m.instanceMatrix.array as Float32Array,
        col = m.instanceColor?.array as Float32Array | undefined,
        fl = flatOf(m)?.array as Float32Array | undefined,
        was = this.actors.get(m),
        same = this.cast.find((q) => q.mesh === m);
      /* 同一个网格没换过：只在显隐变了的时候才需要动 */
      const tm = was && same ? (was.hold ?? was.tm) : a.slice(),
        tc = was && same ? (was.tc ?? col?.slice()) : col?.slice(),
        tf = was && same ? (was.tf ?? fl?.slice()) : fl?.slice();
      const fm = new Float32Array(tm.length),
        fc = tc && new Float32Array(tc.length),
        ff = tf && new Float32Array(tf.length),
        late = new Float32Array(n),
        born = new Uint8Array(n),
        k = seen.get(c.kind);
      let from: Mesh | undefined,
        moved = false;
      for (let i = 0; i < n; i++) {
        const hit = k?.get(c.ids[i]),
          o = i * 16,
          q = i * 3;
        late[i] = way.order ? orderAt(way.order, tm[o + 12], tm[o + 14]) : 0;
        if (hit) {
          const [hm, hi] = hit,
            s = hi * 16,
            r = hi * 3,
            ha = hm.instanceMatrix.array as Float32Array,
            hc = hm.instanceColor?.array as Float32Array | undefined,
            hf = flatOf(hm)?.array as Float32Array | undefined;
          for (let j = 0; j < 16; j++) fm[o + j] = ha[s + j];
          if (fc && hc) for (let j = 0; j < 3; j++) fc[q + j] = hc[r + j];
          if (ff) for (let j = 0; j < 3; j++) ff[q + j] = hf ? hf[r + j] : tf![q + j];
          used.get(hm)![hi] = 1;
          from ??= hm;
        } else {
          born[i] = 1;
          for (let j = 0; j < 4; j++) fm[o + 12 + j] = tm[o + 12 + j];
          sink(fm, tm, o);
          if (fc) for (let j = 0; j < 3; j++) fc[q + j] = tc![q + j];
          if (ff) for (let j = 0; j < 3; j++) ff[q + j] = tf![q + j];
        }
        if (!moved)
          for (let j = 0; j < 16; j++)
            if (fm[o + j] !== tm[o + j]) {
              moved = true;
              break;
            }
        if (!moved && fc)
          for (let j = 0; j < 3; j++)
            if (fc[q + j] !== tc![q + j]) {
              moved = true;
              break;
            }
      }
      const shape = from && from !== m ? this.shape(from, m) : was?.shape;
      if (!moved && !shape && same) continue;
      this.actors.set(m, { mesh: m, n, fm, tm, fc, tc, ff, tf, late, born, t: 0, way, shape });
      this.pose(this.actors.get(m)!, 0);
    }
    /* 没配上的：留在旧网格里缩回去 */
    for (const c of old) {
      const m = c.mesh,
        u = used.get(m)!,
        n = m.count,
        ghost = !kept.has(m),
        leaving = this.dying.has(m),
        act = this.actors.get(m);
      /* 本来就在往回缩的，照旧缩；其中又被叫回来的几棵，从这里抹掉 */
      if (leaving) {
        if (act)
          for (let i = 0; i < n; i++)
            if (u[i]) {
              act.fm.fill(0, i * 16, i * 16 + 12);
              act.tm.fill(0, i * 16, i * 16 + 12);
            }
        continue;
      }
      if (!ghost) {
        const now = next.find((q) => q.mesh === m)!;
        if (now.shown) continue;
        if (act?.hold) {
          m.visible = true;
          continue;
        }
        if (!c.shown) continue;
        u.fill(0);
      }
      const rest: number[] = [];
      for (let i = 0; i < n; i++) if (!u[i]) rest.push(i);
      if (!rest.length || (ghost && !c.shown && !act)) {
        if (ghost) {
          this.actors.delete(m);
          this.dying.delete(m);
          m.removeFromParent();
          gone(m);
        }
        continue;
      }
      const a = m.instanceMatrix.array as Float32Array,
        hold = ghost ? undefined : (act?.tm ?? a.slice()),
        col = m.instanceColor?.array as Float32Array | undefined,
        fl = flatOf(m)?.array as Float32Array | undefined;
      if (ghost) {
        rest.forEach((i, w) => {
          if (i === w) return;
          a.copyWithin(w * 16, i * 16, i * 16 + 16);
          col?.copyWithin(w * 3, i * 3, i * 3 + 3);
          fl?.copyWithin(w * 3, i * 3, i * 3 + 3);
        });
        m.count = rest.length;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        const f = flatOf(m);
        if (f) f.needsUpdate = true;
      }
      const k = m.count,
        fm = a.slice(0, k * 16),
        tm = new Float32Array(k * 16),
        late = new Float32Array(k);
      for (let i = 0; i < k; i++) {
        for (let j = 12; j < 16; j++) tm[i * 16 + j] = fm[i * 16 + j];
        sink(tm, fm, i * 16);
        late[i] = way.order ? orderAt(way.order, fm[i * 16 + 12], fm[i * 16 + 14]) : 0;
      }
      const ids = ghost ? Float64Array.from(rest, (i) => c.ids[i]) : c.ids;
      m.visible = true;
      if (ghost) {
        this.dying.set(m, { mesh: m, ids, kind: c.kind, shown: true });
        this.ghosts.add(m);
      }
      this.actors.set(m, {
        mesh: m,
        n: k,
        fm,
        tm,
        late,
        born: new Uint8Array(k).fill(2),
        t: 0,
        way,
        hold,
        end: () => {
          if (ghost) {
            this.dying.delete(m);
            m.removeFromParent();
            gone(m);
          } else {
            m.visible = false;
            a.set(hold!);
            m.instanceMatrix.needsUpdate = true;
          }
        },
      });
    }
    this.cast = next;
  }
  /** 叶形、花形的变化：顶点数一样才能逐点变 */
  private shape(a: Mesh, b: Mesh): Actor["shape"] {
    const g = a.geometry.attributes,
      h = b.geometry.attributes;
    if (g.position.array.length !== h.position.array.length) return undefined;
    const p0 = (g.position.array as Float32Array).slice(),
      p1 = (h.position.array as Float32Array).slice();
    let d = false;
    for (let i = 0; i < p0.length; i++)
      if (p0[i] !== p1[i]) {
        d = true;
        break;
      }
    const c0 = g.color?.array as Float32Array | undefined,
      c1 = h.color?.array as Float32Array | undefined,
      t0 = g.aTo?.array as Float32Array | undefined,
      t1 = h.aTo?.array as Float32Array | undefined;
    if (!d && c0 && c1)
      for (let i = 0; i < c0.length; i++)
        if (c0[i] !== c1[i]) {
          d = true;
          break;
        }
    return d
      ? {
          p0,
          p1,
          n0: (g.normal.array as Float32Array).slice(),
          n1: (h.normal.array as Float32Array).slice(),
          c0: c0?.slice(),
          c1: c1?.slice(),
          t0: t0?.slice(),
          t1: t1?.slice(),
        }
      : undefined;
  }
  private pose(x: Actor, t: number) {
    const { mesh, n, fm, tm, fc, tc, ff, tf, late, born, way } = x,
      a = mesh.instanceMatrix.array as Float32Array,
      c = fc && (mesh.instanceColor!.array as Float32Array),
      f = ff && (flatOf(mesh)!.array as Float32Array),
      w = way.local,
      done = t >= 1;
    if (done) {
      a.set(tm.subarray(0, n * 16));
      if (c) c.set(tc!);
      if (f) f.set(tf!);
    } else
      for (let i = 0; i < n; i++) {
        const b = born[i],
          o = i * 16,
          l = (late[i] + (b ? ((i * 0.618034) % 1) * 0.12 : 0)) / 1.12,
          p = Math.min(1, Math.max(0, (t * 1.0001 - l * (1 - w)) / w)),
          k = b === 1 ? (p <= 0 ? 0 : outBack(p, way.bounce)) : b === 2 ? p * p * (3 - 2 * p) : soft(p);
        for (let j = 0; j < 15; j++) a[o + j] = fm[o + j] + (tm[o + j] - fm[o + j]) * k;
        const q = i * 3,
          h = b ? Math.min(1, k) : k;
        if (c) for (let j = 0; j < 3; j++) c[q + j] = fc![q + j] + (tc![q + j] - fc![q + j]) * h;
        if (f) for (let j = 0; j < 3; j++) f[q + j] = ff![q + j] + (tf![q + j] - ff![q + j]) * h;
      }
    mesh.instanceMatrix.needsUpdate = true;
    if (c) mesh.instanceColor!.needsUpdate = true;
    if (f) flatOf(mesh)!.needsUpdate = true;
    if (x.shape) {
      const s = x.shape,
        g = mesh.geometry.attributes,
        k = soft(Math.min(1, t * 1.15)),
        mixIn = (at: T.BufferAttribute | T.InterleavedBufferAttribute, u: Float32Array, v: Float32Array) => {
          const d = at.array as Float32Array;
          if (k >= 1) d.set(v);
          else for (let i = 0; i < d.length; i++) d[i] = u[i] + (v[i] - u[i]) * k;
          at.needsUpdate = true;
        };
      mixIn(g.position, s.p0, s.p1);
      mixIn(g.normal, s.n0, s.n1);
      if (s.c0 && s.c1) mixIn(g.color, s.c0, s.c1);
      if (s.t0 && s.t1) mixIn(g.aTo, s.t0, s.t1);
      /* 叶形正在变的时候只有最细的那一级跟着变，走完才分级 */
      mesh.userData.shaping = !done;
    }
  }
  tick(dt: number) {
    for (const [m, x] of [...this.actors]) {
      x.t = Math.min(1, x.t + (dt * 1000) / x.way.ms);
      this.pose(x, x.t);
      if (x.t >= 1) {
        this.actors.delete(m);
        x.end?.();
      }
    }
    return this.busy;
  }
  /** 这个网格还有草在缩，先别释放 */
  keeps(m: Mesh) {
    return this.dying.has(m);
  }
  /** 让这几个网格马上走到头，别的照旧 */
  settle(meshes: Mesh[]) {
    for (const m of meshes) {
      const x = this.actors.get(m);
      if (!x) continue;
      this.pose(x, 1);
      this.actors.delete(m);
      x.end?.();
    }
  }
  /** 立刻走完 */
  finish() {
    for (const [m, x] of [...this.actors]) {
      this.pose(x, 1);
      this.actors.delete(m);
      x.end?.();
    }
  }
}
