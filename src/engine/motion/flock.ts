import type { InstancedBufferAttribute, InstancedMesh } from "three";
import { outBack } from "./tween";

/** 一批实例。kind 相同、编号相同的，换新时能一棵棵对上 */
export type Batch = {
  mesh: InstancedMesh;
  /** 每个实例的固定编号，按实例的顺序排，后面可能还有空位 */ ids: Int32Array | Float64Array;
  kind: string;
};
/** 把一棵的位置、颜色写进数组的第 k 位 */
export type Write = (
  matrix: Float32Array,
  colour: Float32Array,
  flat: Float32Array | undefined,
  k: number,
) => void;
type Act = {
  how: "born" | "gone" | "shift";
  /** 从什么时候开始、走多久，毫秒 */ at: number;
  ms: number;
  /** 开始时已经长到几成 */ from: number;
  /** 挪位置的：原来的样子 */ was?: Float32Array;
};
export const inkOf = (m: InstancedMesh) =>
  m.geometry.getAttribute("aFlatInk") as InstancedBufferAttribute | undefined;

/**
 * 一批能随时加、随时减的实例：笔画到哪，哪里就长出来或缩回去。
 * 每一棵有自己的时间，动完以后数组里就是它该有的样子，和整片重造的结果一样。
 */
export class Flock {
  /** 位置不够了，要整片重造一次才装得下 */
  full = false;
  private goal: Float32Array;
  private slots = new Map<number, number>();
  private acts = new Map<number, Act>();
  /** 这一帧动过哪一段，只上传这一段 */
  private lo = 1e9;
  private hi = -1;
  private inkLo = 1e9;
  private inkHi = -1;
  constructor(
    readonly batch: Batch,
    private bounce = 1.3,
  ) {
    const { mesh, ids } = batch;
    this.goal = (mesh.instanceMatrix.array as Float32Array).slice();
    for (let i = 0; i < mesh.count; i++) this.slots.set(ids[i], i);
  }
  get busy() {
    return this.acts.size > 0;
  }
  /** 有这一棵，而且不是正在缩回去 */
  has(id: number) {
    return this.slots.has(id) && this.acts.get(id)?.how !== "gone";
  }
  ids() {
    return [...this.slots.keys()].filter((id) => this.has(id));
  }
  /** 第几位。画完以后要读它的位置时用 */
  goalOf(id: number) {
    const k = this.slots.get(id);
    return k === undefined ? undefined : this.goal.subarray(k * 16, k * 16 + 16);
  }
  /** 现在长到几成；没有就是 undefined */
  private grown(id: number, now: number) {
    const a = this.acts.get(id);
    if (!this.slots.has(id)) return undefined;
    if (!a || a.how === "shift") return 1;
    const p = Math.min(1, Math.max(0, (now - a.at) / a.ms));
    return a.how === "born"
      ? a.from + (1 - a.from) * (p <= 0 ? 0 : outBack(p, this.bounce))
      : a.from * (1 - ease(p));
  }
  /** 种下一棵，或者把已有的改成新样子。at 是什么时候开始长 */
  put(id: number, write: Write, at: number, now: number, ms = 460, from?: number) {
    const { mesh, ids } = this.batch,
      m = mesh.instanceMatrix.array as Float32Array;
    let k = this.slots.get(id);
    const grown = from ?? this.grown(id, now);
    if (k === undefined) {
      if (mesh.count >= ids.length) {
        this.full = true;
        return;
      }
      k = mesh.count++;
      mesh.userData.loose = true;
      ids[k] = id;
      this.slots.set(id, k);
    }
    const o = k * 16,
      act = this.acts.get(id),
      before = this.goal.slice(o, o + 16),
      seen = m.slice(o, o + 16);
    write(
      this.goal,
      mesh.instanceColor!.array as Float32Array,
      inkOf(mesh)?.array as Float32Array | undefined,
      k,
    );
    this.inkLo = Math.min(this.inkLo, k);
    this.inkHi = Math.max(this.inkHi, k);
    if (grown === undefined || act?.how === "gone" || from !== undefined) {
      this.acts.set(id, { how: "born", at: grown ? now : at, ms, from: grown ?? 0 });
      this.pose(k, grown ?? 0);
    } else if (act?.how !== "born") {
      /* 本来就在：样子变了才挪过去 */
      let far = 0;
      for (let j = 0; j < 16; j++) far = Math.max(far, Math.abs(before[j] - this.goal[o + j]));
      if (far > 1e-5) this.acts.set(id, { how: "shift", at, ms: 260, from: 1, was: seen });
    }
  }
  /** 让它缩回土里 */
  drop(id: number, at: number, now: number, ms = 240) {
    const from = this.grown(id, now);
    if (from === undefined || this.acts.get(id)?.how === "gone") return;
    this.acts.set(id, { how: "gone", at, ms, from });
  }
  /** 马上拿走，交给另一批接着长。返回它长到几成了 */
  take(id: number, now: number) {
    const g = this.grown(id, now);
    if (g !== undefined) this.free(id);
    return g;
  }
  /** 第 k 位按长到几成摆：没长满的时候，根往土里沉一点 */
  private pose(k: number, g: number) {
    const m = this.batch.mesh.instanceMatrix.array as Float32Array,
      t = this.goal,
      o = k * 16,
      tall = Math.hypot(t[o + 4], t[o + 5], t[o + 6]) || 1,
      sink = 0.02 * Math.max(0, 1 - g);
    for (let j = 0; j < 12; j++) m[o + j] = t[o + j] * g;
    for (let j = 0; j < 3; j++) m[o + 12 + j] = t[o + 12 + j] - (t[o + 4 + j] / tall) * sink;
    m[o + 15] = 1;
    this.lo = Math.min(this.lo, k);
    this.hi = Math.max(this.hi, k);
  }
  /** 空出这一位，用最后一棵补上 */
  private free(id: number) {
    const { mesh, ids } = this.batch,
      k = this.slots.get(id)!,
      last = --mesh.count;
    /* 次序乱了，不再一格挨着一格，见 grass/sward.ts */
    mesh.userData.loose = true;
    this.slots.delete(id);
    this.acts.delete(id);
    if (k === last) return;
    const move = (a: Float32Array | undefined, n: number) => a?.copyWithin(k * n, last * n, last * n + n);
    move(mesh.instanceMatrix.array as Float32Array, 16);
    move(this.goal, 16);
    move(mesh.instanceColor!.array as Float32Array, 3);
    move(inkOf(mesh)?.array as Float32Array | undefined, 3);
    ids[k] = ids[last];
    this.slots.set(ids[k], k);
    this.lo = Math.min(this.lo, k);
    this.hi = Math.max(this.hi, k);
    this.inkLo = Math.min(this.inkLo, k);
    this.inkHi = Math.max(this.inkHi, k);
  }
  /** 推到这一刻。返回还有没有在动的 */
  tick(now: number) {
    const m = this.batch.mesh.instanceMatrix.array as Float32Array;
    for (const [id, a] of [...this.acts]) {
      const p = (now - a.at) / a.ms;
      if (p <= 0) continue;
      if (p >= 1) {
        this.acts.delete(id);
        if (a.how === "gone") {
          this.free(id);
          continue;
        }
        const k = this.slots.get(id)!;
        m.set(this.goal.subarray(k * 16, k * 16 + 16), k * 16);
        this.lo = Math.min(this.lo, k);
        this.hi = Math.max(this.hi, k);
        continue;
      }
      const k = this.slots.get(id)!;
      if (a.was) {
        const t = ease(p),
          o = k * 16;
        for (let j = 0; j < 16; j++) m[o + j] = a.was[j] + (this.goal[o + j] - a.was[j]) * t;
        this.lo = Math.min(this.lo, k);
        this.hi = Math.max(this.hi, k);
      } else this.pose(k, this.grown(id, now)!);
    }
    this.flush();
    return this.busy;
  }
  /** 把改过的那一段交给显卡 */
  flush() {
    const { mesh } = this.batch,
      send = (a: InstancedBufferAttribute | null | undefined, lo: number, hi: number, n: number) => {
        if (!a || hi < lo) return;
        a.addUpdateRange(lo * n, (hi - lo + 1) * n);
        a.needsUpdate = true;
      };
    send(mesh.instanceMatrix, this.lo, this.hi, 16);
    send(mesh.instanceColor, this.inkLo, this.inkHi, 3);
    send(inkOf(mesh), this.inkLo, this.inkHi, 3);
    this.lo = this.inkLo = 1e9;
    this.hi = this.inkHi = -1;
  }
}
const ease = (t: number) => t * t * (3 - 2 * t);
