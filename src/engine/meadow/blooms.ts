import * as T from "three";
import type { PlantSet } from "../params";
import type { Batch } from "../motion/flock";
import { shared } from "../material/shared";
import { Sight } from "../sight";
import { PLOT } from "../plot";
import { outBack, outCubic } from "../motion/tween";
import { planted } from "../paint/planting";
import { NOOK, plantVisible, type Plant, type PlantKind } from "../plants/layout";
import { onPlot, writePlant, type PlantBatch, type Plants } from "../plants/plants";
import { fringe } from "../plants/contact-shade";
import { changedFeet, outsideFeet } from "../things/feet";
import type { Foot } from "../things/types";
import { tuftsOf } from "./scatter";
import { hillAt } from "./terrain";

type Clump = { x: number; z: number; list: Plant[] };
type Item = { id: number; kind: PlantKind; m: T.Matrix4; tint: number };

const SHADOW = 1024,
  /** 每种多留几个位置给笔刷，装不下就得整片重摆，会顿一下 */ ROOM = 900,
  /** 换景时一株长多久、缩多久，毫秒 */ GROW = 560,
  SHRINK = 300;
export type BloomInput = {
  plants: Plants;
  set: PlantSet;
  strokes: string;
  /** 自己长的有多少丛 */ amount: number;
  far: number;
  hills: number;
  /** 摆着的东西占的地方：自己长的要让开 */ feet: Foot[];
  /** 整处换景，草坡早就铺开了：离正中 r 米的从哪一刻开始变。多出来的长，没了的缩，还在的不动 */
  turn?: (r: number) => number;
};
/** 正在长、正在缩的一株：第几个，什么时候开始 */
type Act = { k: number; at: number; gone: boolean };
/**
 * 大草地上零星的花丛。灌木是摆件，由 app/wild.ts 种。
 * 自己长的，是把中间那几丛照样搬过去，换个朝向和大小；画上去的，画在哪就长在哪。
 */
export class Blooms {
  readonly group = new T.Group();
  batches: PlantBatch[] = [];
  /** 真正画的那几个：只装镜头里的。batches 里是全部，笔刷和铺开都改它，自己不上台 */
  private shown = new Map<
    PlantBatch,
    { near: T.InstancedMesh; far: T.InstancedMesh; seen: string; reach: number }
  >();
  private sight = new Sight();
  /** 每个实例该有的样子，和离中心多远：铺开时照着它一圈圈长 */
  private full = new Map<Batch, { m: Float32Array; far: Float32Array }>();
  /** 换景时正在变的那些。live 是换好以后一共几株，缩掉的都排在它们后面 */
  private acts = new Map<Batch, { list: Act[]; live: number; all: number }>();
  private canvas = document.createElement("canvas");
  private shadow = new T.CanvasTexture(this.canvas);
  constructor() {
    this.canvas.width = this.canvas.height = SHADOW;
    const t = this.shadow;
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = T.LinearFilter;
    shared.uFootMap.value = t;
  }
  plant({ plants, set, strokes, amount, far, hills, feet, turn }: BloomInput) {
    const old = turn ? this.now() : undefined;
    this.acts.clear();
    for (const { mesh } of this.batches) mesh.dispose();
    for (const { near, far } of this.shown.values())
      for (const m of [near, far]) {
        m.removeFromParent();
        m.dispose();
      }
    this.full.clear();
    this.shown.clear();
    const drawn = planted(strokes),
      free = outsideFeet(feet),
      items = [
        ...this.wild(plants, amount, far).filter(({ m }) => {
          const [x, z] = [m.elements[12], m.elements[14]];
          return (!strokes || drawn.spares(x, z)) && free(x, z);
        }),
        ...plants.layout
          .filter((p) => !onPlot(p) && Math.hypot(p.x, p.z) < far - 0.6)
          .map((p): Item => ({ id: p.id, kind: p.kind, m: matrixOf(p), tint: p.tint })),
      ].filter((i) => plantVisible(i.kind, set));
    for (const { m } of items) m.elements[13] += hillAt(m.elements[12], m.elements[14], hills, far);
    this.batches = plants.batches.map(({ mesh, kind, rough }) => {
      const list = items.filter((i) => i.kind === kind),
        live = list.length,
        was = old?.get(kind),
        acts: Act[] = [];
      if (was) {
        const at = (m: T.Matrix4) => turn!(Math.hypot(m.elements[12], m.elements[14]));
        list.forEach(({ id, m }, k) => {
          const q = was.get(id);
          /* 还是那一株，站的地方也没变 */
          if (q && q.m.elements.every((v, j) => Math.abs(v - m.elements[j]) < 1e-3)) was.delete(id);
          else acts.push({ k, at: at(m) + 420, gone: false });
        });
        for (const q of was.values()) acts.push({ k: list.push(q) - 1, at: at(q.m), gone: true });
      }
      const slots = list.length + ROOM,
        o = new T.InstancedMesh(mesh.geometry, mesh.material, slots),
        b: PlantBatch = { mesh: o, kind, rough, ids: new Float64Array(slots) },
        away = new Float32Array(slots);
      o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(slots * 3), 3);
      o.count = list.length;
      o.visible = plantVisible(kind, set);
      list.forEach(({ id, m, tint }, k) => {
        b.ids[k] = id;
        m.toArray(o.instanceMatrix.array, k * 16);
        o.instanceColor!.setXYZ(k, tint, tint, tint);
        away[k] = Math.hypot(m.elements[12], m.elements[14]);
      });
      this.full.set(b, { m: (o.instanceMatrix.array as Float32Array).slice(), far: away });
      if (acts.length) {
        this.acts.set(b, { list: acts, live, all: list.length });
        for (const a of acts) if (!a.gone) this.pose(b, a.k, 0);
      }
      /* 图形从原点算起最远伸到哪，再给风和倒伏留一点 */
      const g = mesh.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const { center, radius } = g.boundingSphere!,
        [near, far] = [g, rough].map((g, level) => {
          const m = new T.InstancedMesh(g, mesh.material, slots);
          m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(slots * 3), 3);
          m.name = "far-" + kind;
          m.userData.level = level * 2;
          m.frustumCulled = m.visible = false;
          this.group.add(m);
          return m;
        });
      this.shown.set(b, { near, far, seen: "", reach: (center.length() + radius) * 1.15 });
      return b;
    });
    if (this.reach !== far) this.due = "all";
    this.reach = far;
  }
  /** 眼前每一种都有哪些、站在哪。正缩着的不算 */
  private now() {
    const out = new Map<PlantKind, Map<number, Item>>();
    for (const b of this.batches) {
      const { m } = this.full.get(b)!,
        c = b.mesh.instanceColor!.array,
        list = new Map<number, Item>(),
        n = this.acts.get(b)?.live ?? b.mesh.count;
      if (b.mesh.visible)
        for (let k = 0; k < n; k++)
          list.set(b.ids[k], {
            id: b.ids[k],
            kind: b.kind,
            m: new T.Matrix4().fromArray(m, k * 16),
            tint: c[k * 3],
          });
      out.set(b.kind, list);
    }
    return out;
  }
  /** 第 k 株长到几成 */
  private pose(b: Batch, k: number, g: number) {
    const { m } = this.full.get(b)!,
      a = b.mesh.instanceMatrix.array,
      o = k * 16;
    for (let j = 0; j < 12; j++) a[o + j] = m[o + j] * g;
    b.mesh.instanceMatrix.needsUpdate = true;
  }
  /** 换景时该长的长、该缩的缩，往前推一步。返回还有没有在变的 */
  tick(now: number) {
    for (const [b, q] of this.acts) {
      /* 笔刷又添了、拿了几株，位置对不上了：交给它，这边不管了 */
      if (b.mesh.count !== q.all) {
        this.acts.delete(b);
        continue;
      }
      q.list = q.list.filter(({ k, at, gone }) => {
        const t = Math.min(1, (now - at) / (gone ? SHRINK : GROW));
        if (t > 0) this.pose(b, k, gone ? 1 - t * t * (3 - 2 * t) : outBack(t, 1.1));
        return t < 1;
      });
      if (q.list.length) continue;
      b.mesh.count = q.live;
      this.acts.delete(b);
    }
    return this.acts.size > 0;
  }
  /** 每帧画之前：几百丛花散在整片坡上，只把镜头里的交给显卡 */
  frame(cam: T.PerspectiveCamera) {
    if (this.due && this.reach) {
      this.paint(this.reach, this.due === "all" ? undefined : this.due);
      this.due = undefined;
    }
    const moved = this.sight.moved(cam),
      eye = cam.position,
      /* 和草一起换：草换到第三级的那条线以外，花也用粗的 */
      line = shared.uMeadowLod.value.y;
    for (const [{ mesh: all }, q] of this.shown) {
      const m = all.instanceMatrix.array as Float32Array,
        c = all.instanceColor!.array as Float32Array,
        now = [all.instanceMatrix.version, all.instanceColor!.version, all.count, all.visible, line].join();
      if (!moved && now === q.seen) continue;
      q.seen = now;
      all.instanceMatrix.clearUpdateRanges();
      all.instanceColor!.clearUpdateRanges();
      q.near.count = q.far.count = 0;
      if (all.visible)
        for (let k = 0; k < all.count; k++) {
          const o = k * 16,
            s = Math.hypot(m[o], m[o + 1], m[o + 2]),
            [x, y, z] = [m[o + 12], m[o + 13], m[o + 14]];
          if (s < 1e-4 || !this.sight.sees(x, y, z, s * q.reach + 0.05)) continue;
          const to = Math.hypot(eye.x - x, eye.y - y, eye.z - z) < line ? q.near : q.far,
            n = to.count++;
          for (let j = 0; j < 16; j++) to.instanceMatrix.array[n * 16 + j] = m[o + j];
          for (let j = 0; j < 3; j++) to.instanceColor!.array[n * 3 + j] = c[k * 3 + j];
        }
      for (const to of [q.near, q.far]) {
        to.visible = to.count > 0;
        if (!to.count) continue;
        for (const [a, size] of [
          [to.instanceMatrix, 16],
          [to.instanceColor!, 3],
        ] as const) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, to.count * size);
          a.needsUpdate = true;
        }
      }
    }
  }
  /** 笔刷改完以后：把现在的样子记成“该有的样子” */
  absorb() {
    for (const b of this.batches) {
      const m = (b.mesh.instanceMatrix.array as Float32Array).slice(),
        away = new Float32Array(b.ids.length);
      for (let k = 0; k < b.mesh.count; k++) away[k] = Math.hypot(m[k * 16 + 12], m[k * 16 + 14]);
      this.full.set(b, { m, far: away });
    }
  }
  /** 自己长的那些 */
  private wild(plants: Plants, amount: number, far: number): Item[] {
    const clumps: Clump[] = [];
    if (!plants.wild.length || amount <= 0) return [];
    /* 中间那块地上，按根的位置分成一丛一丛。灌木那一丛排在最后，它自己不在这儿种，只占一份 */
    for (const p of [...plants.wild, NOOK]) {
      let c = clumps.find((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.62);
      if (!c) clumps.push((c = { x: p.x, z: p.z, list: [] }));
      if ("kind" in p) c.list.push(p);
    }
    const turn = new T.Matrix4(),
      out: Item[] = [];
    for (const { i, x, z, yaw, k, pick } of tuftsOf(amount, far)) {
      const c = clumps[Math.floor(pick * clumps.length)];
      turn.makeRotationY(yaw).scale(new T.Vector3(k, k, k));
      c.list.forEach((p, n) => {
        const m = matrixOf(p);
        m.elements[12] -= c.x;
        m.elements[14] -= c.z;
        m.premultiply(turn);
        m.elements[12] += x;
        m.elements[14] += z;
        out.push({ id: -1000 - i * 64 - n, kind: p.kind, m, tint: p.tint });
      });
    }
    return out;
  }
  /** 摆的东西变了，脚下的暗跟着重画：只画动过的那几只脚碰得到的一块 */
  tread(feet: Foot[]) {
    const moved = changedFeet(this.feet, feet).filter(outer);
    this.feet = feet;
    if (moved.length && this.due !== "all") this.due = [...(this.due ?? []), ...moved];
  }
  /** 脚下的暗有哪里要重画。换一处景时花和东西前后脚都来，攒到画之前只画一遍 */
  private due?: Foot[] | "all";
  private feet: Foot[] = [];
  /** 图罩着中间往外多远 */ private reach = 0;
  /** 红：灌木的影子，画成一团，一次画好，再多也不费；场上投着真影子的时候不用它，见 app/spread.ts。绿：摆的东西脚下的暗 */
  private paint(far: number, moved?: Foot[]) {
    const c = this.canvas.getContext("2d")!,
      k = SHADOW / (far * 2),
      /* 往外多留一格，正好在边上的也擦得干净 */
      reach = (f: Foot) =>
        Math.max(Math.max(f.rx, f.rz) * (1 + rimOf(f) / Math.min(f.rx, f.rz)), blobOf(f)) + 1 / k,
      box = moved
        ? {
            x0: Math.floor((Math.min(...moved.map((f) => f.x - reach(f))) + far) * k),
            x1: Math.ceil((Math.max(...moved.map((f) => f.x + reach(f))) + far) * k),
            y0: Math.floor((Math.min(...moved.map((f) => f.z - reach(f))) + far) * k),
            y1: Math.ceil((Math.max(...moved.map((f) => f.z + reach(f))) + far) * k),
          }
        : { x0: 0, x1: SHADOW, y0: 0, y1: SHADOW },
      /* 圆心在 (x, y)、半径 r 的碰不碰得到这一块 */
      hits = (x: number, y: number, r: number) =>
        x + r > box.x0 && x - r < box.x1 && y + r > box.y0 && y - r < box.y1;
    c.save();
    c.beginPath();
    c.rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    c.clip();
    c.fillStyle = "#000";
    c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    c.globalCompositeOperation = "lighter";
    for (const f of this.feet) {
      if (!f.leafy || !outer(f)) continue;
      const x = (f.x + far) * k,
        y = (f.z + far) * k,
        R = blobOf(f) * k;
      if (!hits(x, y, R)) continue;
      const g = c.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, "#f00");
      g.addColorStop(0.62, "#e80000");
      g.addColorStop(1, "#000");
      c.fillStyle = g;
      c.fillRect(x - R, y - R, R * 2, R * 2);
    }
    c.globalCompositeOperation = "lighten";
    for (const f of this.feet) {
      if (!outer(f)) continue;
      const x = (f.x + far) * k,
        y = (f.z + far) * k;
      if (!hits(x, y, reach(f) * k)) continue;
      const R = 1 + rimOf(f) / Math.min(f.rx, f.rz),
        g = c.createRadialGradient(0, 0, 0, 0, 0, R),
        green = (v: number) => `rgb(0 ${Math.round(v * f.dark! * 255)} 0)`;
      g.addColorStop(0, green(1));
      g.addColorStop(1 / R, green(1));
      g.addColorStop((1 + 1 / R) / 2, green(0.3));
      g.addColorStop(1, green(0));
      c.save();
      c.translate(x, y);
      c.rotate(-(f.yaw ?? 0));
      c.scale(f.rx * k, f.rz * k);
      c.fillStyle = g;
      c.fillRect(-R, -R, R * 2, R * 2);
      c.restore();
    }
    c.restore();
    this.shadow.needsUpdate = true;
  }
  /** 跟着草地一圈圈长出来：grown 是草坡铺开了多少 */
  sprout(grown: number, far: number) {
    const front = grown * (far + 9) - 1.5;
    for (const b of this.batches) {
      const { m, far: away } = this.full.get(b)!,
        a = b.mesh.instanceMatrix.array;
      for (let i = 0; i < b.mesh.count; i++) {
        const k = outCubic(Math.min(1, Math.max(0, (front - away[i] - 1) / 5))),
          o = i * 16;
        for (let j = 0; j < 12; j++) a[o + j] = m[o + j] * k;
        a[o + 12] = m[o + 12];
        a[o + 13] = m[o + 13] * grown;
        a[o + 14] = m[o + 14];
        a[o + 15] = 1;
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
/** 要在草坡这张图上画暗的脚。中间小块上的，由 plants/contact-shade 画，更细 */
const outer = (f: Foot) => !!f.dark && !(Math.abs(f.x) < PLOT.width / 2 && Math.abs(f.z) < PLOT.depth / 2),
  rimOf = (f: Foot) => Math.max(0.12, fringe(f)),
  /** 灌木的影子那一团多大 */ blobOf = (f: Foot) => 0.6875 * (f.leafy ?? 0);
const SIXTEEN = new Float32Array(16),
  THREE = new Float32Array(3);
const matrixOf = (p: Plant) => {
  writePlant(p, SIXTEEN, THREE, 0);
  return new T.Matrix4().fromArray(SIXTEEN);
};
