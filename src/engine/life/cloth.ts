import * as T from "three";
import { WEAVE as N, type Pane } from "../kit/pane";
import { Carousel } from "../material/carousel";
import { shared } from "../material/shared";
import type { Fresh, Placed } from "../things/things";
import { PANES } from "./glsl-sway";
import type { Unit } from "./sway";

/** 那张图：128 宽，前 16 行一块布一格，往后一行一张网 */
const WIDE = 128,
  HEAD = PANES / WIDE,
  /** 同时最多几块布在动。再多就先等着 */ NETS = 48,
  STEP = 1 / 125,
  TAU = Math.PI * 2,
  WAS = new Float32Array(N * N),
  P = new T.Vector3(),
  Q = new T.Vector3(),
  AXIS = new T.Vector3(),
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 布上的一点：在哪，朝哪，松不松。坐标是零件自己的 */
export type Spot = { u: number; v: number; at: T.Vector3; face: T.Vector3; free: number };
/** 手按在布上：哪里，按多深（正的往外），多大一圈，最多按多深，米 */
export type Press = { u: number; v: number; to: number; r: number; most: number };
/** 场上的一块布 */
export class Sheet {
  /** 每个点凹了多深，正往哪动，米。没人碰时没有 */ d?: Float32Array;
  w?: Float32Array;
  /** 那张网在第几行 */ row = 0;
  /** 风鼓起来多少，正往哪动 */ belly = 0;
  vb = 0;
  /** 在世界里罩住它的球 */ readonly ball = new T.Sphere();
  /** 球在哪一面：1 是外面。没挨着就是 0 */ side = 0;
  /** 球已经钻过去了，走远之前不再理它 */ past = false;
  press?: Press;
  /** 球的样子，零件自己的坐标 */ body?: { at: T.Vector3; r: number; go: number };
  /** 一格多宽多高 */ readonly hu: number;
  readonly hv: number;
  /** 整块平均朝哪，世界里 */ readonly out = new T.Vector3();
  readonly luck: number;
  give = 1;
  linger = 1;
  /** 挂着荡的（吊床），它自己那根弹簧 */ hang?: Unit;
  constructor(
    readonly owner: string,
    readonly slot: number,
    readonly pane: Pane,
    readonly m: T.Matrix4,
    readonly back: T.Matrix4,
    readonly size: number,
  ) {
    this.luck = (slot * 2.39996) % TAU;
    const { at, face } = pane,
      far = (a: number, b: number) =>
        Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]);
    let [w, h] = [0, 0];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (i) w += far(k, k - 1);
        if (j) h += far(k, k - N);
        this.ball.expandByPoint(P.fromArray(at, k * 3).applyMatrix4(m));
        this.out.add(P.fromArray(face, k * 3));
      }
    const all = N * (N - 1);
    this.hu = Math.max(0.004, w / all);
    this.hv = Math.max(0.004, h / all);
    this.out.normalize().transformDirection(m);
  }
  get how() {
    return this.pane.how;
  }
  /** 世界里的一点换到零件自己的坐标，荡着的先转回去 */
  local(p: T.Vector3, into: T.Vector3) {
    into.copy(p);
    const u = this.hang,
      m = u ? Math.hypot(u.dx, u.dz) : 0;
    if (u && m > 1e-5) {
      into.x -= u.x;
      into.y -= u.y;
      into.z -= u.z;
      into.applyAxisAngle(AXIS.set(u.dz / m, 0, -u.dx / m), m);
      into.x += u.x;
      into.y += u.y;
      into.z += u.z;
    }
    return into.applyMatrix4(this.back);
  }
  /** 零件自己的一个方向，换到世界里 */
  world(way: T.Vector3) {
    way.transformDirection(this.m);
    const u = this.hang,
      m = u ? Math.hypot(u.dx, u.dz) : 0;
    if (u && m > 1e-5) way.applyAxisAngle(AXIS.set(u.dz / m, 0, -u.dx / m), -m);
    return way;
  }
  /** (u, v) 这里 */
  spot(u: number, v: number): Spot {
    const [x, y] = [clamp(u) * (N - 1), clamp(v) * (N - 1)],
      [i, j] = [Math.min(N - 2, Math.floor(x)), Math.min(N - 2, Math.floor(y))],
      [s, t] = [x - i, y - j],
      k = j * N + i,
      { at, face, free } = this.pane,
      mix = (a: Float32Array, w: number, c: number) =>
        (a[k * w + c] * (1 - s) + a[(k + 1) * w + c] * s) * (1 - t) +
        (a[(k + N) * w + c] * (1 - s) + a[(k + N + 1) * w + c] * s) * t;
    return {
      u: clamp(u),
      v: clamp(v),
      at: new T.Vector3(mix(at, 3, 0), mix(at, 3, 1), mix(at, 3, 2)),
      face: new T.Vector3(mix(face, 3, 0), mix(face, 3, 1), mix(face, 3, 2)).normalize(),
      free: mix(free, 1, 0),
    };
  }
  /** 布上离 p 最近的一点 */
  nearest(p: T.Vector3): Spot {
    const { at } = this.pane;
    let best = 0,
      least = Infinity;
    for (let k = 0; k < N * N; k++) {
      const far = (at[k * 3] - p.x) ** 2 + (at[k * 3 + 1] - p.y) ** 2 + (at[k * 3 + 2] - p.z) ** 2;
      if (far < least) [least, best] = [far, k];
    }
    let [u, v] = [(best % N) / (N - 1), Math.floor(best / N) / (N - 1)];
    /* 再顺着布面挪一两步，不然是一格一格跳的 */
    for (let n = 0; n < 2; n++) {
      const e = 0.5 / (N - 1),
        o = this.spot(u, v).at,
        [u0, u1, v0, v1] = [clamp(u - e), clamp(u + e), clamp(v - e), clamp(v + e)],
        x = this.spot(u1, v)
          .at.sub(this.spot(u0, v).at)
          .divideScalar(u1 - u0),
        y = this.spot(u, v1)
          .at.sub(this.spot(u, v0).at)
          .divideScalar(v1 - v0),
        r = Q.copy(p).sub(o),
        [xx, yy, xy, rx, ry] = [x.lengthSq(), y.lengthSq(), x.dot(y), r.dot(x), r.dot(y)],
        det = xx * yy - xy * xy;
      if (det < 1e-12) break;
      const most = 1.2 / (N - 1);
      u = clamp(u + clamp((rx * yy - ry * xy) / det, -most, most));
      v = clamp(v + clamp((ry * xx - rx * xy) / det, -most, most));
    }
    return this.spot(u, v);
  }
  /** 一条视线打在布的哪里。o、d 是世界里的 */
  hit(ray: T.Ray): { far: number; u: number; v: number } | undefined {
    const o = this.local(ray.origin, new T.Vector3()),
      d = this.local(ray.at(1, P), new T.Vector3()).sub(o),
      own = new T.Ray(o, d),
      { at } = this.pane,
      [a, b, c, e] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
    let best: { far: number; u: number; v: number } | undefined;
    for (let j = 0; j < N - 1; j++)
      for (let i = 0; i < N - 1; i++) {
        const k = j * N + i;
        a.fromArray(at, k * 3);
        c.fromArray(at, (k + N + 1) * 3);
        /* 先看这一格离视线远不远 */
        Q.addVectors(a, c).multiplyScalar(0.5).sub(o);
        const t = Q.dot(d) / d.lengthSq();
        if (Q.addScaledVector(d, -t).lengthSq() > a.distanceToSquared(c)) continue;
        b.fromArray(at, (k + 1) * 3);
        e.fromArray(at, (k + N) * 3);
        const q = own.intersectTriangle(a, b, c, false, P) ?? own.intersectTriangle(a, c, e, false, P);
        if (!q) continue;
        const far = Q.copy(q).sub(o).dot(d) / d.lengthSq();
        if (far <= 0 || (best && best.far <= far)) continue;
        const x = b.sub(a),
          y = e.sub(a),
          r = Q.copy(q).sub(a);
        best = {
          far,
          u: (i + clamp(r.dot(x) / Math.max(1e-9, x.lengthSq()))) / (N - 1),
          v: (j + clamp(r.dot(y) / Math.max(1e-9, y.lengthSq()))) / (N - 1),
        };
      }
    return best;
  }
}

/**
 * 布：碰到哪里，哪里凹下去，波从那里往外走，再弹回来。
 * 每块布是一张 11×11 的小网，一格一根弹簧，挨着的互相拽。网在主线程上算：只有正被碰着的那几块在动，
 * 一块一帧不到百分之一毫秒。风鼓起来的那一下只有一个数，不用算网，所以几十顶帐篷一起鼓也不费。
 */
export class Cloths {
  private sets = new Map<string, Sheet[]>();
  /** 场上所有的布 */ all: Sheet[] = [];
  private used = new Uint8Array(PANES + 1);
  private rows: number[] = Array.from({ length: NETS }, (_, i) => HEAD + NETS - 1 - i);
  private awake = new Set<Sheet>();
  private data = new Float32Array(WIDE * (HEAD + NETS) * 4);
  private map = new Carousel(shared.uCloth, this.data, WIDE, HEAD + NETS);
  private stale = new Set<number>();
  private debt = 0;
  /** 刚摆下的一块要是有布，给每块布一个编号，返回头一块的。没有布就是 0 */
  claim({ of, put, m, solid, leafy }: Fresh): number {
    const panes = [...(solid?.userData.panes ?? []), ...(leafy?.userData.panes ?? [])] as Pane[];
    if (!panes.length) return 0;
    const key = keyOf(of, put.m),
      feel = of.laid.feel,
      old = this.sets.get(key);
    /* 只是换了颜色、改了软硬：还是那几块布，正凹着的接着凹 */
    if (old && old.length === panes.length && old.every((s, i) => same(s.pane, panes[i]))) {
      for (const s of old) {
        s.give = feel?.give ?? 1;
        s.linger = feel?.linger ?? 1;
      }
      return old[0].slot;
    }
    if (old) this.free(key, old);
    const slot = this.room(panes.length);
    if (!slot) return 0;
    const back = m.clone().invert(),
      size = m.getMaxScaleOnAxis(),
      list = panes.map((p, i) => {
        const s = new Sheet(of.id, slot + i, p, m, back, size);
        s.give = feel?.give ?? 1;
        s.linger = feel?.linger ?? 1;
        return s;
      });
    this.sets.set(key, list);
    this.all.push(...list);
    return slot;
  }
  private room(n: number) {
    for (let i = 1; i + n <= PANES; i++) {
      let k = 0;
      while (k < n && !this.used[i + k]) k++;
      if (k === n) {
        this.used.fill(1, i, i + n);
        return i;
      }
      i += k;
    }
    return 0;
  }
  private free(key: string, l: Sheet[]) {
    for (const s of l) {
      this.rest(s);
      s.belly = s.vb = 0;
      this.head(s);
      this.used[s.slot] = 0;
    }
    this.sets.delete(key);
    this.all = this.all.filter((s) => !l.includes(s));
  }
  /** 场上换了东西：不在了的收回来，吊床认一认自己那根弹簧 */
  settle(list: Placed[], units: Iterable<Unit>) {
    if (!this.sets.size) return;
    const live = new Set(list.flatMap((p) => p.laid.puts.map((q) => keyOf(p, q.m))));
    for (const [k, l] of this.sets) if (!live.has(k)) this.free(k, l);
    const hung = [...units].filter((u) => u.kind === "hang");
    for (const s of this.all)
      s.hang = hung.find(
        (u) => u.owner === s.owner && Math.hypot(u.x - s.m.elements[12], u.z - s.m.elements[14]) < 0.01,
      );
  }
  /** 叫醒一块。没有空的网了就算了 */
  wake(s: Sheet) {
    if (!s.d) {
      const row = this.rows.pop();
      if (!row) return false;
      s.row = row;
      s.d = new Float32Array(N * N);
      s.w = new Float32Array(N * N);
      this.head(s);
    }
    this.awake.add(s);
    return true;
  }
  /** 平了，网还回去 */
  private rest(s: Sheet) {
    this.awake.delete(s);
    if (!s.d) return;
    this.data.fill(0, s.row * WIDE * 4, (s.row + 1) * WIDE * 4);
    this.stale.add(s.row);
    this.rows.push(s.row);
    s.row = 0;
    s.d = s.w = undefined;
    this.head(s);
  }
  private head(s: Sheet) {
    const o = (s.slot - 1) * 4,
      flat = !s.belly;
    this.data[o] = s.row;
    this.data[o + 1] = s.belly;
    this.data[o + 2] = flat ? 0 : Math.abs(s.belly) * 0.22;
    this.data[o + 3] = s.luck;
    this.stale.add(Math.floor((s.slot - 1) / WIDE));
  }
  /** 整块布一推：衣服被带得荡起来。v 是米每秒，松的地方走得多 */
  shove(s: Sheet, u: number, v: number, speed: number, wide: number) {
    if (!this.wake(s)) return;
    const { free } = s.pane;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i,
          far = (((i / (N - 1) - u) * s.hu) ** 2 + ((j / (N - 1) - v) * s.hv) ** 2) * (N - 1) ** 2;
        s.w![k] += (speed / s.size) * free[k] * Math.exp((-far * s.size * s.size) / (wide * wide));
      }
  }
  /** 风：吹着哪一面，哪一面就往里陷，背风的往外鼓。blow 是这里的风有多大（1 是平常的一阵） */
  billow(s: Sheet, dt: number, blow: number, wx: number, wz: number) {
    const most = s.how.belly ?? 0;
    if (!most && !s.belly) return false;
    const into = s.out.x * wx + s.out.z * wz,
      to = most * Math.min(1.7, blow) * s.give * (into > 0 ? 0.35 + 0.65 * into : into * 0.8 - 0.1);
    if (!to && !s.belly && !s.vb) return false;
    const w = TAU * 1.15,
      n = Math.ceil(dt / 0.016);
    for (let k = 0; k < n; k++) {
      s.vb += (w * w * (to - s.belly) - 2 * 0.26 * w * s.vb) * (dt / n);
      s.belly += s.vb * (dt / n);
    }
    if (!to && Math.abs(s.belly) < 1e-4 && Math.abs(s.vb) < 1e-3) s.belly = s.vb = 0;
    this.head(s);
    return s.belly !== 0;
  }
  /** 往前推一步。返回动得最快的那一处有多快，0 是全静下来了 */
  tick(dt: number) {
    let most = 0;
    if (this.awake.size) {
      this.debt = Math.min(0.05, this.debt + dt);
      const n = Math.floor(this.debt / STEP);
      this.debt -= n * STEP;
      for (const s of this.awake) {
        let fast = 0;
        for (let k = 0; k < n; k++) fast = this.push(s);
        if (n) this.net(s);
        else fast = 1;
        most = Math.max(most, fast);
        const held = s.press || s.body;
        if (n && fast < 0.004) {
          /* 还被按着的，凹着停在那；没人碰的就抹平，和原来一样 */
          if (held) this.awake.delete(s);
          else if (s.d!.every((v) => Math.abs(v) < 2.5e-4)) this.rest(s);
        }
      }
      most = Math.max(most, 1e-6);
    }
    this.send();
    return most;
  }
  /** 改过的那几行传给显卡 */
  private send() {
    if (!this.stale.size) return;
    this.map.send(this.stale);
    this.stale.clear();
  }
  /** 走一小步，返回最快的一点有多快 */
  private push(s: Sheet) {
    const h = STEP,
      { how, pane, press, body, size } = s,
      { free, at, face } = pane,
      d = s.d!,
      w = s.w!,
      soft = s.give ** -0.3,
      om = (TAU * (how.hz ?? 1.8) * soft) ** 2,
      [lu, lv] = [s.hu * (N - 1), s.hv * (N - 1)],
      /* 一半靠布自己绷着，一半靠邻居拽：波才走得开，又不会一直晃 */
      tight = (0.62 * om) / (Math.PI ** 2 * (1 / lu ** 2 + 1 / lv ** 2)),
      pull = 0.38 * om,
      drag = (2 * (how.hush ?? 0.15) * Math.sqrt(om)) / Math.max(0.2, s.linger),
      [ku, kv] = [tight / s.hu ** 2, tight / s.hv ** 2],
      /* 太碎的抖动先抹掉 */
      [mu, mv] = [Math.min(9, ku * 0.012), Math.min(9, kv * 0.012)];
    let fast = 0;
    WAS.set(d);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i,
          f = free[k];
        if (f < 0.02) {
          d[k] = w[k] = 0;
          continue;
        }
        const l = i ? k - 1 : k + 1,
          r = i < N - 1 ? k + 1 : k - 1,
          b = j ? k - N : k + N,
          t = j < N - 1 ? k + N : k - N,
          force =
            ku * (d[l] + d[r] - 2 * d[k]) +
            kv * (d[b] + d[t] - 2 * d[k]) +
            mu * (w[l] + w[r] - 2 * w[k]) +
            mv * (w[b] + w[t] - 2 * w[k]),
          /* 离钉子近的地方绷得紧 */
          stiff = pull / Math.max(0.12, f) ** 1.5;
        w[k] = (w[k] + h * (force - stiff * d[k])) / (1 + h * drag + h * h * stiff);
      }
    for (let k = 0; k < N * N; k++) d[k] += w[k] * h;
    if (press) {
      /* 手：和摸草一样，只会按得更深，不会把已经更深的拉起来 */
      const [pu, pv, r] = [press.u * (N - 1), press.v * (N - 1), press.r / size],
        to = press.to / size,
        rate = 1 - Math.exp(-h * 42);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const k = j * N + i,
            q = ((i - pu) * s.hu) ** 2 + ((j - pv) * s.hv) ** 2,
            g = Math.exp(-q / (r * r)) * (how.light ? free[k] : Math.min(1, free[k] * 1.4));
          if (g < 0.02) continue;
          const goal = to * g,
            gap = to > 0 ? goal - d[k] : d[k] - goal;
          if (gap <= 0) continue;
          d[k] += (goal - d[k]) * rate * Math.min(1, g * 1.6);
          w[k] *= 1 - 0.7 * g;
        }
    }
    if (body && s.side) {
      /* 球：布贴着球面，绕不过去 */
      const { at: c, r, go } = body,
        side = s.side;
      for (let k = 0; k < N * N; k++) {
        if (free[k] < 0.02) continue;
        const [x, y, z] = [c.x - at[k * 3], c.y - at[k * 3 + 1], c.z - at[k * 3 + 2]],
          along = x * face[k * 3] + y * face[k * 3 + 1] + z * face[k * 3 + 2],
          off = x * x + y * y + z * z - along * along;
        if (off >= r * r) continue;
        const edge = along - side * Math.sqrt(r * r - off);
        if ((d[k] - edge) * side <= 0 || edge * side > 0) continue;
        d[k] = edge;
        if ((w[k] - go) * side > 0) w[k] = go;
      }
    }
    /* 布不会越拉越长：荡得再高，也就这么远 */
    const reach = how.light ? 6.2 * s.hv : 4.5 * Math.min(s.hu, s.hv);
    for (let k = 0; k < N * N; k++) {
      const far = reach * (how.light ? free[k] : 1);
      if (Math.abs(d[k]) <= far) continue;
      d[k] = Math.sign(d[k]) * far;
      if (w[k] * d[k] > 0) w[k] *= 0.4;
    }
    if (how.deep) {
      const most = -how.deep;
      for (let k = 0; k < N * N; k++)
        if (d[k] < most) {
          d[k] = most;
          if (w[k] < 0) w[k] *= -0.2;
        }
    }
    /* 按真的挪了多少算：手按着不动时，弹簧一直在顶，速度不是零，可是布一动不动 */
    for (let k = 0; k < N * N; k++) fast = Math.max(fast, Math.abs(d[k] - WAS[k]) / h);
    return fast;
  }
  /** 这张网写进图里：凹多深，往两边各有多陡 */
  private net(s: Sheet) {
    const d = s.d!,
      o = s.row * WIDE * 4;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i,
          q = o + k * 4;
        this.data[q] = d[k];
        this.data[q + 1] = i ? (i < N - 1 ? (d[k + 1] - d[k - 1]) / 2 : d[k] - d[k - 1]) : d[k + 1] - d[k];
        this.data[q + 2] = j ? (j < N - 1 ? (d[k + N] - d[k - N]) / 2 : d[k] - d[k - N]) : d[k + N] - d[k];
      }
    this.stale.add(s.row);
  }
  /** (u, v) 这里现在凹了多深，米（世界里） */
  depth(s: Sheet, u: number, v: number) {
    if (!s.d) return 0;
    const [x, y] = [clamp(u) * (N - 1), clamp(v) * (N - 1)],
      [i, j] = [Math.min(N - 2, Math.floor(x)), Math.min(N - 2, Math.floor(y))],
      [a, b] = [x - i, y - j],
      k = j * N + i;
    return (
      ((s.d[k] * (1 - a) + s.d[k + 1] * a) * (1 - b) + (s.d[k + N] * (1 - a) + s.d[k + N + 1] * a) * b) *
      s.size
    );
  }
  /** 还有没有在动的 */
  get busy() {
    return this.awake.size > 0;
  }
  /** 全部抹平 */
  still() {
    for (const s of this.all) {
      this.rest(s);
      s.belly = s.vb = s.side = 0;
      s.press = s.body = undefined;
      this.head(s);
    }
    this.send();
  }
}
const keyOf = (of: Placed, m: T.Matrix4) =>
  `${of.id}|${[12, 13, 14].map((k) => Math.round(m.elements[k] * 1000)).join()}`;
/** 是不是同一块布：位置、松紧都一样 */
const same = (a: Pane, b: Pane) => {
  if (a === b) return true;
  for (let i = 0; i < a.at.length; i += 7) if (Math.abs(a.at[i] - b.at[i]) > 1e-4) return false;
  for (let i = 0; i < a.free.length; i += 3) if (Math.abs(a.free[i] - b.free[i]) > 1e-3) return false;
  return true;
};
