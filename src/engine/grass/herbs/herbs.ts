import * as T from "three";
import type { GrassSet } from "../../params";
import type { Land } from "../../land";
import { createLeaf, type Leaf } from "../../material/leaf";
import { KEEP, UNIT } from "../../material/glsl-herb";
import { DRAWN, shared } from "../../material/shared";
import { warmPlaced } from "../../material/surface";
import { calm, outBack } from "../../motion/tween";
import { PLOT } from "../../plot";
import { Sight } from "../../sight";
import type { Stage } from "../../stage";
import { windOf } from "../grass";
import { herbGeometry } from "./shape";
import { TILE, tileKey, tileOf, type Box } from "./grid";
import { createHerbSower, type HerbInput, type HerbSower, type Kind, type Sprig } from "./sow";
import { offscreen } from "../../offscreen";

/** 一丛此刻的样子：十五个数，和着色器里 aSpot、aForm、aHue、aLay 的顺序一样 */
const WIDE = 16;
type Held = {
  of: Sprig;
  tile: number;
  /** 该有的样子 */ goal: Float32Array;
  how?: "born" | "gone" | "shift";
  /** 什么时候开始、走多久，毫秒 */ at: number;
  ms: number;
  /** 开始时长到几成 */ from: number;
  was?: Float32Array;
};
/** 一块地：四块小的见方。看不看得见、问没问过，都一整块一整块地算 */
type Plot = { i: number; j: number; asked: boolean; held: Map<number, Held> };
const SIDE = 4,
  SIZE = TILE * SIDE,
  /** 两次换级各在多远，从多远开始收、收到多远没有，米 */ REACH = [2.4, 6, 20, 32],
  /** 一帧里最多花多少毫秒去问刚走进镜头的地方 */ BUDGET = 3,
  KINDS: Kind[] = [0, 1, 2],
  LEVELS = [0, 1, 2] as const,
  NOW = new Float32Array(WIDE);
const ease = (t: number) => t * t * (3 - 2 * t);
/** 一种小草的一级：一次画完 */
type Batch = {
  mesh: T.Mesh<T.InstancedBufferGeometry>;
  data: T.InstancedInterleavedBuffer;
  n: number;
  /** 前面这么多丛在中间那块地上。影子只照得到那里，外面的不用往影子里画 */ home: number;
};
export type Sowing = {
  /** 只重新问碰得到的这几块。不给就全都问一遍 */ boxes?: Box[];
  /** (x, z) 那里什么时候开始变。不给就是现在 */ due?(x: number, z: number): number;
  /** due 管到什么时候：这之前才走进镜头的，也跟着一起长出来 */ until?: number;
  /** 当场换好，不长也不缩 */ still?: boolean;
  /** 一直拖着挪：长得快一点，跟得上手 */ quick?: boolean;
};

/**
 * 场上所有的小草：东西脚边的一圈，和画笔刷出来的。长在哪由 sow.ts 说，这里只管一丛丛地长出来、缩回去、挪过去，
 * 再按远近分成三级交给显卡。风、触摸、换季、淋湿和草走的是同一份着色器（material/leaf.ts 的 herb）。
 */
export class Herbs {
  readonly group = new T.Group();
  private sower?: HerbSower;
  private plots = new Map<number, Plot>();
  private acting = new Set<Held>();
  private batches: Batch[][] = [];
  private leaf?: Leaf;
  private lod = new T.Vector4(...REACH);
  private sight = new Sight();
  private dirty = false;
  private dressed = "";
  private wave?: { due(x: number, z: number): number; until: number };
  /** 现在画着多少丛、多少个面 */
  readonly stats = { count: 0, tris: 0 };
  /** 每变一次加一：影子要跟着重画 */ changes = 0;
  constructor(
    private stage: Stage,
    private land: Land,
  ) {
    this.group.visible = false;
    stage.scene.add(this.group);
    stage.framing.push(() => this.frame());
    /* 第一次摆东西、第一次刷之前先编好，不然会停一下：看得见的两种（场上摆没摆东西），和投影用的一种 */
    stage.staples.push(
      () => {
        this.build();
        const { mesh } = this.batches[1][2],
          compile = () => stage.renderer.compile(mesh, stage.camera, stage.scene);
        compile();
        warmPlaced(compile);
      },
      () => {
        const { mesh } = this.batches[1][2],
          r = stage.renderer,
          tiny = new T.WebGLRenderTarget(4, 4);
        mesh.material = this.leaf!.depth;
        offscreen(r, (onto) => {
          onto(tiny);
          r.compile(mesh, stage.camera, stage.scene);
        });
        mesh.material = this.leaf!.material;
        tiny.dispose();
      },
    );
  }
  /** 场上有没有小草 */
  get any() {
    return this.plots.size > 0;
  }
  get busy() {
    return this.acting.size > 0 || !!this.left;
  }
  /** 照着草的风来：叶子宽，硬一点 */
  dress(s: GrassSet, sharp: number, shadows: boolean) {
    const key = JSON.stringify([windOf(s), sharp, shadows]);
    if (key === this.dressed) return;
    this.dressed = key;
    this.build();
    const w = windOf(s, s.wind * 0.62, 1),
      a = (w.direction * Math.PI) / 180,
      u = this.leaf!.material.uniforms;
    u.uWind.value.set(w.top, w.amplitude);
    u.uWindField.value.set(Math.cos(a), Math.sin(a), w.length, w.gust);
    u.uWindBand.value.set(w.width, w.turbulence);
    this.lod.set(...(REACH.map((r, i) => (i < 2 ? r * sharp : r)) as [number, number, number, number]));
    for (const l of this.batches) for (const b of l) b.mesh.castShadow = shadows;
    this.dirty = true;
  }
  private build() {
    if (this.leaf) return;
    this.leaf = createLeaf({
      kind: "herb",
      wind: { top: 1, amplitude: 0, direction: 0, length: 1, width: 1, gust: 0, turbulence: 0 },
      soft: 0.68,
      lod: this.lod,
      shadowLimit: 1.5,
    });
    this.batches = KINDS.map((kind) =>
      LEVELS.map((level): Batch => {
        const mesh = new T.Mesh(herbGeometry(kind, level), this.leaf!.material);
        mesh.customDepthMaterial = this.leaf!.depth;
        mesh.name = `herb-${kind}-${level}`;
        mesh.userData.level = level;
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.renderOrder = DRAWN.plants;
        mesh.visible = false;
        this.group.add(mesh);
        const b = { mesh, data: undefined!, n: 0, home: 0 } as Batch;
        mesh.onBeforeShadow = () => (mesh.geometry.instanceCount = b.home);
        mesh.onAfterShadow = () => (mesh.geometry.instanceCount = b.n);
        this.widen(b, 64);
        return b;
      }),
    );
  }
  private widen(b: Batch, room: number) {
    const data = new T.InstancedInterleavedBuffer(new Float32Array(room * WIDE), WIDE);
    if (b.data) data.array.set(b.data.array);
    data.setUsage(T.DynamicDrawUsage);
    b.data = data;
    const g = b.mesh.geometry;
    /* 画过一次，three 就记住了最多画几丛，换了大的也只画那么多。先放掉，让它重新数 */
    g.dispose();
    for (const [name, n, at] of [
      ["aSpot", 4, 0],
      ["aForm", 4, 4],
      ["aHue", 4, 8],
      ["aLay", 3, 12],
    ] as const)
      g.setAttribute(name, new T.InterleavedBufferAttribute(data, n, at));
  }
  /** 一丛该有的样子写成十五个数 */
  private pose(s: Sprig) {
    const { land } = this,
      wide = !!land.wide,
      [sx, sz] = wide ? [0, 0] : land.slope(s.x, s.z),
      { bevel } = land.s,
      deep = wide || land.flat ? 1 : land.inside(s.x, s.z) / bevel,
      /* 坡上越往下颜色越沉，和草一样 */
      dim = deep < 1 ? 1 - 0.2 * (1 - deep) ** 1.6 : 1;
    return Float32Array.of(
      s.x,
      (wide ? 0 : land.height(s.x, s.z)) + (s.up ?? 0),
      s.z,
      1,
      s.yaw,
      UNIT[s.kind] * s.size,
      s.tall,
      s.back,
      s.ink[0] * dim * (1 - (1 - dim) * 0.22),
      s.ink[1] * dim,
      s.ink[2] * dim * (1 + (1 - dim) * 0.12),
      s.seed,
      sx,
      sz,
      s.kind,
      0,
    );
  }
  /** 现在长到几成 */
  private grown(h: Held, now: number) {
    if (!h.how || h.how === "shift") return 1;
    const p = Math.min(1, Math.max(0, (now - h.at) / h.ms));
    return h.how === "born" ? h.from + (1 - h.from) * (p <= 0 ? 0 : outBack(p, 1.3)) : h.from * (1 - ease(p));
  }
  /** 此刻的样子，写进 to 的第 o 位起 */
  private write(h: Held, now: number, to: Float32Array, o: number) {
    to.set(h.goal, o);
    if (!h.how) return;
    if (h.was) {
      const t = ease(Math.min(1, Math.max(0, (now - h.at) / h.ms)));
      if (t < 1) for (let k = 0; k < 14; k++) to[o + k] = h.was[k] + (h.goal[k] - h.was[k]) * t;
    }
    to[o + 3] = this.grown(h, now);
  }
  /** 换一套说法：谁脚边想长什么、刷了哪些。变了的那几丛自己长、自己缩 */
  sow(i: HerbInput, o: Sowing = {}) {
    this.build();
    this.sower = createHerbSower(i);
    const now = performance.now(),
      still = o.still || calm,
      due = o.due ?? (() => now),
      { sower } = this;
    this.wave = o.due && o.until && !still ? { due: o.due, until: o.until } : undefined;
    /* 有小草的地方先登记，走进镜头再问 */
    for (const k of sower.busy) this.plotOf(k, true);
    const tiles = new Set<number>();
    if (o.boxes)
      for (const b of o.boxes)
        for (let u = Math.floor(b.x0 / TILE); u <= b.x1 / TILE; u++)
          for (let v = Math.floor(b.z0 / TILE); v <= b.z1 / TILE; v++) tiles.add(tileKey(u, v));
    else {
      for (const k of sower.busy) tiles.add(k);
      for (const p of this.plots.values()) for (const h of p.held.values()) tiles.add(h.tile);
    }
    /* 上回还没问完的，照新的说法一起问 */
    for (const k of this.left?.tiles ?? []) tiles.add(k);
    this.left = { tiles: [...tiles], still, due, quick: o.quick };
    /* 换一处景，一下子要问几千丛，得三四十毫秒：分到几帧里问，反正都要等东西落了地才长 */
    this.reask(this.wave && this.patient ? now + BUDGET : Infinity);
    this.dirty = true;
    this.changes++;
    this.group.visible = this.any;
    if (!this.any) this.stats.count = this.stats.tris = 0;
    this.stage.requestRender();
  }
  /** 还没轮到重新问的那几块小地 */
  private left?: {
    tiles: number[];
    still: boolean;
    due: (x: number, z: number) => number;
    quick?: boolean;
  };
  /** 接着问，到点就停 */
  private reask(until: number) {
    const q = this.left;
    if (!q) return;
    while (q.tiles.length) {
      const now = performance.now();
      if (now > until) return;
      const k = q.tiles.pop()!,
        plot = this.plotOf(k);
      if (plot?.asked) this.ask(plot, k, now, q.still, q.due, q.quick);
    }
    this.left = undefined;
    this.sweep();
  }
  /** 这一块小地归哪一大块 */
  private plotOf(tile: number, make = false) {
    const { i, j } = tileOf(tile),
      a = Math.floor(i / SIDE),
      b = Math.floor(j / SIDE),
      k = tileKey(a, b);
    let p = this.plots.get(k);
    if (!p && make) this.plots.set(k, (p = { i: a, j: b, asked: false, held: new Map() }));
    return p;
  }
  /** 重新问一块小地 */
  private ask(
    plot: Plot,
    tile: number,
    now: number,
    still: boolean,
    due: (x: number, z: number) => number,
    quick = false,
  ) {
    const next = new Map(this.sower!.tile(tile).map((s) => [s.id, s]));
    for (const [id, h] of plot.held) {
      if (h.tile !== tile || (next.get(id)?.kind === h.of.kind && next.has(id))) continue;
      if (still) {
        plot.held.delete(id);
        this.acting.delete(h);
      } else if (h.how !== "gone") {
        const from = this.grown(h, now);
        if (h.was) h.goal = this.freeze(h, now);
        Object.assign(h, {
          how: "gone",
          at: due(h.of.x, h.of.z),
          ms: quick ? 170 : 240,
          from,
          was: undefined,
        });
        this.acting.add(h);
      }
    }
    for (const s of next.values()) {
      const old = plot.held.get(s.id),
        goal = this.pose(s);
      if (old && old.of.kind === s.kind) {
        if (still) {
          Object.assign(old, { of: s, goal, how: undefined, was: undefined });
          this.acting.delete(old);
          continue;
        }
        if (old.how === "gone") {
          /* 正在缩的又要了：从现在这么高接着长 */
          Object.assign(old, {
            of: s,
            goal,
            how: "born",
            at: now,
            ms: 320,
            from: this.grown(old, now),
            was: undefined,
          });
          this.acting.add(old);
          continue;
        }
        let far = 0;
        for (let k = 0; k < 15; k++) far = Math.max(far, Math.abs(old.goal[k] - goal[k]));
        if (far < 1e-5) continue;
        if (old.how === "born") {
          /* 还在长：不打断，长到哪算哪，顺势换过去 */
          Object.assign(old, { of: s, goal });
          continue;
        }
        const was = this.freeze(old, now);
        Object.assign(old, {
          of: s,
          goal,
          was,
          how: "shift",
          at: quick ? now : due(s.x, s.z),
          ms: quick ? 130 : 260,
          from: 1,
        });
        this.acting.add(old);
        continue;
      }
      if (old) this.acting.delete(old);
      const h: Held = { of: s, tile, goal, at: 0, ms: 0, from: 0 };
      if (!still) {
        Object.assign(h, { how: "born", at: due(s.x, s.z) + s.seed * 90, ms: quick ? 300 : 460, from: 0 });
        this.acting.add(h);
      }
      plot.held.set(s.id, h);
    }
  }
  /** 这一刻的样子，抄一份 */
  private freeze(h: Held, now: number) {
    this.write(h, now, NOW, 0);
    const f = NOW.slice();
    f[3] = 1;
    return f;
  }
  /** 空了、也不会再长的大块不用记着 */
  private sweep() {
    const keep = new Set<Plot>();
    for (const k of this.sower!.busy) keep.add(this.plotOf(k)!);
    for (const [k, p] of this.plots) if (!p.held.size && !keep.has(p)) this.plots.delete(k);
  }
  /** 推到这一刻。返回还有没有在动的 */
  tick(now: number) {
    if (!this.busy) return false;
    if (this.left) this.reask(this.stage.until(BUDGET));
    let emptied = false;
    for (const h of this.acting) {
      if (now < h.at + h.ms) continue;
      this.acting.delete(h);
      if (h.how === "gone") {
        this.plotOf(h.tile)?.held.delete(h.of.id);
        emptied = true;
      }
      h.how = undefined;
      h.was = undefined;
    }
    if (emptied) this.sweep();
    this.dirty = true;
    this.changes++;
    this.group.visible = this.any;
    return true;
  }
  /** 每帧画之前：看得见的、够近的，按远近分到三级里 */
  private frame() {
    if (!this.any) return;
    const cam = this.stage.camera,
      moved = this.sight.moved(cam);
    if (!moved && !this.dirty) return;
    this.dirty = false;
    const now = performance.now(),
      wide = !!this.land.wide || shared.uMeadowAt.value.y > 0,
      eye = cam.position,
      { x: A, y: B, w: OUT } = this.lod,
      until = now + BUDGET;
    for (const l of this.batches) for (const b of l) b.n = 0;
    /* 中间那块地上的排在前面，投影子时只画那一截 */
    for (const inner of [true, false]) {
      for (const p of this.plots.values()) {
        const x = (p.i + 0.5) * SIZE,
          z = (p.j + 0.5) * SIZE,
          /* 中间那块地上的一直留着：太阳那边的影子要用 */
          home = Math.abs(x) < PLOT.width / 2 + SIZE / 2 && Math.abs(z) < PLOT.depth / 2 + SIZE / 2;
        if (home !== inner) continue;
        if (wide && !home) {
          const y = this.land.height(x, z);
          if (
            Math.hypot(eye.x - x, eye.y - y, eye.z - z) > OUT + SIZE ||
            !this.sight.sees(x, y, z, SIZE * 0.95)
          )
            continue;
        }
        if (!p.asked) {
          if (this.patient && !calm && performance.now() > until) {
            /* 一下子来太多，剩下的下一帧再问 */
            this.dirty = true;
            continue;
          }
          p.asked = true;
          const w = this.wave && now < this.wave.until ? this.wave : undefined;
          for (let u = 0; u < SIDE; u++)
            for (let v = 0; v < SIDE; v++)
              this.ask(p, tileKey(p.i * SIDE + u, p.j * SIDE + v), now, !w, w?.due ?? (() => now));
        }
        for (const h of p.held.values()) {
          const g = h.goal,
            far =
              Math.hypot(eye.x - g[0], eye.y - g[1], eye.z - g[2]) /
              Math.min(1, Math.max(0.45, h.of.size * (h.of.kind === 2 ? 0.88 : 1)));
          if (far > OUT) continue;
          /* 远处要走的那几丛已经缩没了，见 glsl-herb.ts 的 herbKeep */
          if (far > B) {
            const t = Math.min(1, (far / B - 0.9) / 1.5),
              keep = 1 - (1 - KEEP) * t * t * (3 - 2 * t);
            if (h.of.seed * 0.92 >= keep) continue;
          }
          const b = this.batches[h.of.kind][far < A ? 0 : far < B ? 1 : 2];
          if ((b.n + 1) * WIDE > b.data.array.length) this.widen(b, (b.data.array.length / WIDE) * 2);
          this.write(h, now, b.data.array as Float32Array, b.n++ * WIDE);
        }
      }
      if (inner) for (const l of this.batches) for (const b of l) b.home = b.n;
    }
    this.stats.count = this.stats.tris = 0;
    for (const l of this.batches)
      for (const { mesh, data, n } of l) {
        mesh.visible = n > 0;
        mesh.geometry.instanceCount = n;
        this.stats.count += n;
        this.stats.tris += (n * mesh.geometry.index!.count) / 3;
        if (!n) continue;
        data.clearUpdateRanges();
        data.addUpdateRange(0, n * WIDE);
        data.needsUpdate = true;
      }
    if (this.dirty || this.busy) this.stage.requestRender();
  }
  /** 刚走进镜头的地方可以分几帧问。拍图、换景要一帧就齐，就关掉 */
  patient = true;
  /** 离 (x, z) 最近的一丛，在 room 米以内才算 */
  near(x: number, z: number, room: number) {
    let best: Sprig | undefined;
    for (const p of this.plots.values()) {
      if (Math.abs((p.i + 0.5) * SIZE - x) > SIZE || Math.abs((p.j + 0.5) * SIZE - z) > SIZE) continue;
      for (const { of, how } of p.held.values()) {
        const d = how === "gone" ? Infinity : Math.hypot(of.x - x, of.z - z);
        if (d < room) [best, room] = [of, d];
      }
    }
    return best;
  }
  /** 现在长着的，测试用 */
  get list() {
    return [...this.plots.values()].flatMap((p) =>
      [...p.held.values()].filter((h) => h.how !== "gone").map((h) => h.of),
    );
  }
}
