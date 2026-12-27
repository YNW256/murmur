import * as T from "three";
import type { GroundSet } from "../params";
import { shared } from "../material/shared";
import { isHerb } from "../paint/herbage";
import { feather, RIM, steep, toward } from "../paint/mask";
import { Passes, carry, measure, near, press } from "../paint/passes";
import { hash } from "../random";
import { toSegment, type Stroke } from "../paint/strokes";
import { tuftScale } from "../paint/tufts";
import { sendTufts } from "../paint/tufts-gpu";
import type { Stage } from "../stage";
import { Turning, type Patch } from "./turning";
import type { Foot } from "../things/types";
import { drain } from "../motion/slices";
import { outCubic } from "../motion/tween";

/** 草坡多大都画成这么多格 */
const SIZE = 1536,
  /** 分几条传，一条几行 */ STRIP = 192,
  /** 离草皮边界多远，存成 0 到 255，这是两头 */ REACH = 6,
  /** 从笔尖漫到笔边，毫秒 */ CREEP = 420;
/** 整处换景时一块块地换过去：一块多少格见方，一块从头到尾多少毫秒 */
const PATCH = 32,
  FADE = 620;
const SOFT = new Set(["tall", "short", "light", "deep", "eraser"]);

/** 椭圆的脚当成一小段笔画：沿着长的那边从头到尾 */
const axis = (f: Foot): [[number, number], [number, number]] => {
  const long = Math.max(f.rx, f.rz) - Math.min(f.rx, f.rz),
    a = (f.yaw ?? 0) + (f.rx >= f.rz ? 0 : Math.PI / 2),
    dx = Math.cos(a) * long,
    dz = -Math.sin(a) * long;
  return [
    [f.x - dx, f.z - dz],
    [f.x + dx, f.z + dz],
  ];
};
/** 第 n 个数收进 128 上下 a 到 b 之间 */
const into = (data: Uint8Array, n: number, a: number, b: number) =>
  (data[n] = Math.min(128 + b, Math.max(128 + a, data[n])));
/** 脚下这么宽的一圈不长草 */
const treadOf = (f: Foot) => Math.max(0.05, Math.min(f.rx, f.rz) + (f.bare ?? 0));
type Sheet = {
  /** 只算笔画，画完该是什么样 */ base: Uint8Array;
  /** 再加上摆着的东西占的地方 */ goal: Uint8Array;
  /** 草坡半径，米 */ far: number;
};
type Creep = { s: Stroke; a: [number, number]; b: [number, number]; at: number };
/**
 * 草坡上画了什么：一整张图，草叶和地面在显卡里来读。
 *   红 离草皮边界多远，绿 高矮，蓝 深浅
 *   透明 画得稀的地方有几成密。128 是没画过；本来没草的往上记“有几成”，本来有草的往下记“少了几成”
 * 中间那块地有自己更细的一张（paint/mask.ts），画法是一样的。
 */
export class Turf {
  /** 眼前的样子。画的时候慢慢追上 goal */
  private data = new Uint8Array(SIZE * SIZE * 4);
  private sheet: Sheet = {
    base: new Uint8Array(SIZE * SIZE * 4),
    goal: new Uint8Array(SIZE * SIZE * 4),
    far: 36,
  };
  private get base() {
    return this.sheet.base;
  }
  private get goal() {
    return this.sheet.goal;
  }
  private get far() {
    return this.sheet.far;
  }
  /** 画好、也传上显卡了，还没换过去的 */
  private early?: { key: string; sheet: Sheet; map: T.DataTexture };
  private feet: Foot[] = [];
  /** 一笔里哪一格刷到第几遍。只在画的那一会儿有用，占五十多兆，画完就扔 */
  private passes?: Passes;
  /** 显卡上和 data 一样的那张 */ private texture = this.sheetOf(this.data);
  /** 空着的。整张要传九兆，一次传会停住几十毫秒，所以分几条传到空着的一张上，传完再换过去 */
  private idle: T.DataTexture[] = [];
  /** 正一块块换过去的那张，换完了它就是 texture */ private next?: T.DataTexture;
  private stored = false;
  /** 用过的底稿。一份十八兆，每换一处都新开的话，Safari 来不及回收，手机上越堆越高，网页会被系统关掉 */
  private drafts: Sheet[] = [];
  private draft(far: number): Sheet {
    const old = this.drafts.pop();
    return {
      base: old?.base ?? new Uint8Array(SIZE * SIZE * 4),
      goal: old?.goal ?? new Uint8Array(SIZE * SIZE * 4),
      far,
    };
  }
  private shelve(s: Sheet) {
    if (this.drafts.length < 2) this.drafts.push(s);
  }
  /** 只用来分块上传，自己从不上显卡 */
  private source = new T.DataTexture(this.data, SIZE, SIZE);
  private key = "";
  private creeping: Creep[] = [];
  private turning: Turning;
  /** 整处换的那一场，到哪一刻换完 */ private until = 0;
  /** 哪些小块在变 */ private changed = new Uint8Array((SIZE / PATCH) ** 2);
  constructor(private stage: Stage) {
    shared.uPaintMap.value = this.texture;
    this.turning = new Turning(stage, SIZE, PATCH, FADE);
    /* 显卡把图都丢了：半路上的那张脚本手里没有，直接换完 */
    stage.redo.push(() => this.settle());
  }
  /** 拿一张空着的，只占地方，不传内容 */
  private spare() {
    const t = this.idle.pop();
    if (t) return t;
    const made = this.sheetOf(this.data);
    this.room(made);
    return made;
  }
  private room(t: T.DataTexture) {
    t.source.dataReady = false;
    t.needsUpdate = true;
    this.stage.renderer.initTexture(t);
  }
  /** 用完了的，留一张备着就够 */
  private free(t: T.DataTexture) {
    if (this.idle.length) t.dispose();
    else this.idle.push(t);
  }
  private sheetOf(data: Uint8Array) {
    const t = new T.DataTexture(data, SIZE, SIZE);
    t.minFilter = t.magFilter = T.LinearFilter;
    return t;
  }
  /**
   * 照着笔画整张重画。没变就不动。turn 是草坡早就铺开了、整处换成另一处：
   * 旧的路和土慢慢长回草，新的慢慢露出来，不是一下子换掉。它说离正中 r 米的地方从哪一刻开始换
   */
  draw(
    strokes: Stroke[],
    text: string,
    bare: boolean,
    far: number,
    feet: Foot[] = [],
    turn?: (r: number) => number,
  ) {
    const key = JSON.stringify([text, bare, far, feet]);
    if (key === this.key) return;
    const slow = !!turn && far === this.far && this.key !== "";
    if (this.early?.key !== key) drain(this.prepare(strokes, text, bare, far, feet));
    const { sheet, map } = this.early!;
    this.early = undefined;
    this.key = key;
    this.feet = feet;
    /* 还在漫的先到头：眼前的那张要和 data 一样 */
    if (this.creeping.length) this.tick(1e15);
    if (!slow) this.settle();
    const was = this.next ? this.turning.map! : this.texture;
    if (this.next) {
      /* 换到一半又要换：从半路上的样子接着走，脚本这边先当它换完了 */
      this.data.set(this.goal);
      this.free(this.next);
    } else this.changed.fill(0);
    this.shelve(this.sheet);
    this.sheet = sheet;
    this.next = map;
    this.passes = undefined;
    this.show(slow || !!text || bare || feet.length > 0);
    const list = slow ? this.patches(turn) : [];
    if (!list.length) return this.settle();
    this.until = Math.max(...list.map((q) => q.at)) + FADE;
    this.turning.begin(was, map, list, performance.now());
    shared.uPaintMap.value = this.turning.map!;
  }
  /** 整处换的那一场马上走到头 */
  private settle() {
    if (!this.next) return;
    this.data.set(this.goal);
    this.free(this.texture);
    this.texture = this.next;
    this.next = undefined;
    shared.uPaintMap.value = this.texture;
    this.turning.end();
  }
  /** 眼前的和该有的不一样的那些小块 */
  private patches(turn: (r: number) => number) {
    const now = new Uint32Array(this.data.buffer),
      goal = new Uint32Array(this.goal.buffer),
      cell = (this.far * 2) / SIZE,
      out: Patch[] = [];
    for (let j = 0; j < SIZE; j += PATCH)
      for (let i = 0; i < SIZE; i += PATCH) {
        const n = (j / PATCH) * (SIZE / PATCH) + i / PATCH;
        let differs = this.changed[n] > 0;
        for (let v = 0; v < PATCH && !differs; v++)
          for (let k = (j + v) * SIZE + i, end = k + PATCH; k < end; k++)
            if (now[k] !== goal[k]) {
              differs = true;
              break;
            }
        if (!differs) continue;
        this.changed[n] = 1;
        const [x, z] = [i, j].map((q) => (q + PATCH / 2) * cell - this.far);
        out.push({ i, j, at: turn(Math.hypot(x, z)) });
      }
    return out;
  }
  /** 先在旁边画好一张，一小段一小段来，draw 的时候再换上去 */
  *prepare(
    strokes: Stroke[],
    text: string,
    bare: boolean,
    far: number,
    feet: Foot[] = [],
  ): Generator<void, unknown> {
    const key = JSON.stringify([text, bare, far, feet]);
    if (key === this.key || key === this.early?.key) return undefined;
    if (this.early) {
      this.free(this.early.map);
      this.shelve(this.early.sheet);
    }
    this.early = undefined;
    const sheet = this.draft(far),
      /* 画法都认 this.sheet，所以做的时候借过来，停下的时候还回去 */
      on = (act: () => void) => {
        const was = this.sheet;
        this.sheet = sheet;
        act();
        this.sheet = was;
      },
      blank = new Uint8Array([bare ? 0 : 255, 128, 128, 128]);
    let map: T.DataTexture | undefined;
    try {
      new Uint32Array(sheet.base.buffer).fill(new Uint32Array(blank.buffer)[0]);
      yield;
      for (const s of strokes) {
        if (s.tool === "thing") continue;
        on(() => {
          this.passes?.begin();
          s.points.forEach((b, i) => this.lay(s, s.points[Math.max(0, i - 1)], b));
        });
        yield;
      }
      sheet.goal.set(sheet.base);
      for (let i = 0; i < feet.length; i += 3) {
        on(() => feet.slice(i, i + 3).forEach((f) => this.tread(f)));
        yield;
      }
      if (!this.stored) {
        this.stored = true;
        this.room(this.texture);
      }
      const from = new T.DataTexture(sheet.goal, SIZE, SIZE);
      map = this.spare();
      for (let j = 0; j < SIZE; j += STRIP) {
        const strip = new T.Box2(new T.Vector2(0, j), new T.Vector2(SIZE, Math.min(SIZE, j + STRIP)));
        this.stage.renderer.copyTextureToTexture(from, map, strip, strip.min);
        yield;
      }
      this.early = { key, sheet, map };
    } finally {
      /* 做到一半不要了 */
      if (this.early?.sheet !== sheet) {
        this.shelve(sheet);
        if (map) this.free(map);
      }
    }
    return undefined;
  }
  /** 东西脚下不长草，照泥土画 */
  private tread(f: Foot) {
    const r = treadOf(f);
    const cut = Math.max(f.trim ?? 0, f.low ?? 0, -(f.lush ?? 0));
    if (cut > 0) {
      /* 踩矮的、水边的、脚边留给小叶的草：照“割短”画一圈，比不长草的地方再宽一点 */
      const a = Math.min(1, -Math.log2(1 - Math.min(0.95, cut)) / Math.max(0.1, shared.uPaintLean.value.x)),
        wide = r + (f.low ? 0.35 : 0.16);
      this.stamp(this.goal, { tool: "short", r: wide, a, points: [] }, ...axis(f), wide);
    }
    if (f.clear === 0 || f.turfed) return;
    this.stamp(this.goal, { tool: "soil", r, a: 1, points: [] }, ...axis(f), r);
  }
  /** 这一块重新合一遍：笔画的底子，加上碰得到这里的脚 */
  private merge({ i0, i1, j0, j1, cell }: { i0: number; i1: number; j0: number; j1: number; cell: number }) {
    const { base, goal, far } = this;
    for (let j = j0; j <= j1; j++) {
      const o = (j * SIZE + i0) * 4;
      goal.set(base.subarray(o, o + (i1 - i0 + 1) * 4), o);
    }
    const x0 = i0 * cell - far,
      x1 = (i1 + 1) * cell - far,
      z0 = j0 * cell - far,
      z1 = (j1 + 1) * cell - far;
    for (const f of this.feet) {
      const R = Math.max(f.rx, f.rz) + (f.bare ?? 0) + 0.45;
      if (f.x + R > x0 && f.x - R < x1 && f.z + R > z0 && f.z - R < z1) this.tread(f);
    }
  }
  /** 摆着的东西变了：只改动过的那几处。still 是正拖着挪：马上变，不用慢慢漫开 */
  step(
    feet: Foot[],
    moved: Foot[],
    now: number,
    still = false,
    /** 铺成一整片时，(x, z) 晚多少毫秒才轮到 */ wait?: (x: number, z: number) => number | undefined,
  ) {
    this.settle();
    this.feet = feet;
    if (feet.length) this.show(true);
    /* 一栋房子有几十只脚，挨得很近：圈在一起只合一遍 */
    let all: ReturnType<Turf["around"]>;
    for (const f of moved) {
      const r = treadOf(f) + 0.42,
        [a, b] = axis(f),
        box = this.around(a, b, r);
      if (!box) continue;
      all = all
        ? {
            i0: Math.min(all.i0, box.i0),
            i1: Math.max(all.i1, box.i1),
            j0: Math.min(all.j0, box.j0),
            j1: Math.max(all.j1, box.j1),
            cell: box.cell,
          }
        : box;
      if (still) continue;
      this.creeping.push({
        s: { tool: "soil", r, a: 1, soft: { hard: 1, flow: 1, cap: 1 }, points: [] },
        a,
        b,
        at: now + (wait?.(f.x, f.z) ?? 0),
      });
    }
    if (!all) return;
    this.merge(all);
    if (!still) return;
    const { i0, i1, j0, j1 } = all,
      box = new T.Box2(new T.Vector2(i0, j0), new T.Vector2(i1 + 1, j1 + 1));
    for (let j = j0; j <= j1; j++) {
      const o = (j * SIZE + i0) * 4;
      this.data.set(this.goal.subarray(o, o + (i1 - i0 + 1) * 4), o);
    }
    this.stage.renderer.copyTextureToTexture(this.source, this.texture, box, box.min);
  }
  /** 现在站着哪些脚 */
  get standing() {
    return this.feet;
  }
  show(on: boolean) {
    shared.uPaintAt.value.x = 1 / (this.far * 2);
    shared.uPaintAt.value.y = on ? 1 : 0;
  }
  setInk(surface: GroundSet, ragged: number, lift: number, tint: number, tuft: number, apron: number) {
    shared.uPaintAt.value.w = tuftScale(tuft);
    shared.uPaintAt.value.z = surface.edgeWidth * ragged * 2;
    shared.uPaintLean.value.set(lift, tint, apron);
  }
  /** 起笔：前面还在漫的，先都走到头，后画的才压得住先画的 */
  begin() {
    this.finish();
    this.passes?.begin();
    this.show(true);
  }
  /** 画一段，慢慢漫开 */
  add(s: Stroke, a: [number, number], b: [number, number], now: number) {
    this.settle();
    if (!this.lay(s, a, b)) return;
    if (isHerb(s.tool)) s = { ...s, tool: "short" };
    const box = this.around(a, b, s.r + REACH / steep(s.r));
    if (box) this.merge(box);
    this.creeping.push({ s: { ...s, points: [] }, a, b, at: now });
  }
  get busy() {
    return this.creeping.length > 0 || !!this.next;
  }
  finish() {
    if (this.busy) this.tick(1e15);
  }
  /** 收笔：和照着 text 整张重画的一样，下次不用重画 */
  adopt(text: string, bare: boolean) {
    this.passes = undefined;
    this.key = JSON.stringify([text, bare, this.far, this.feet]);
  }
  /** 推到这一刻。返回还有没有在漫的 */
  tick(now: number) {
    if (this.next) {
      if (now < this.until) this.turning.at(now);
      else this.settle();
    }
    if (!this.creeping.length) return this.busy;
    let box: T.Box2 | undefined;
    for (const { s, a, b, at } of this.creeping) {
      if (now < at) continue;
      const p = Math.min(1, (now - at) / CREEP),
        far = 0.25 + 0.75 * outCubic(Math.max(0, p)),
        /* 边缘齐整的一笔，碎边跟着往外长；软的一笔，从里到外一撮一撮冒出来 */
        d =
          p < 1 && !s.soft
            ? this.stamp(this.data, s, a, b, s.r * far)
            : this.reveal(s, a, b, p < 1 ? far : 9);
      if (d) box = box ? box.union(d) : d;
    }
    this.creeping = this.creeping.filter((c) => now < c.at + CREEP);
    if (box) this.stage.renderer.copyTextureToTexture(this.source, this.texture, box, box.min);
    return this.busy;
  }
  /** 一段笔画碰得到的格子 */
  private around(a: [number, number], b: [number, number], out: number) {
    const cell = (this.far * 2) / SIZE,
      at = (v: number) => (v + this.far) / cell - 0.5,
      i0 = Math.max(0, Math.floor(at(Math.min(a[0], b[0]) - out))),
      i1 = Math.min(SIZE - 1, Math.ceil(at(Math.max(a[0], b[0]) + out))),
      j0 = Math.max(0, Math.floor(at(Math.min(a[1], b[1]) - out))),
      j1 = Math.min(SIZE - 1, Math.ceil(at(Math.max(a[1], b[1]) + out)));
    return i1 < i0 || j1 < j0 ? undefined : { i0, i1, j0, j1, cell };
  }
  /** 把一段画到该有的样子上 */
  private lay(s: Stroke, a: [number, number], b: [number, number]) {
    /* 刷小草的地方，草让矮：照“割短”记 */
    if (isHerb(s.tool)) s = { ...s, tool: "short" };
    if (!SOFT.has(s.tool) && s.tool !== "grass" && s.tool !== "soil") return false;
    if (s.soft) this.brush(s, a, b);
    else this.stamp(this.base, s, a, b, s.r);
    return true;
  }
  /** 该有的样子露出来，露到笔半径的 far 倍 */
  private reveal(s: Stroke, a: [number, number], b: [number, number], far: number) {
    const out = s.r + (s.soft ? 0 : REACH / steep(s.r)),
      box = this.around(a, b, out);
    if (!box) return undefined;
    const { i0, i1, j0, j1, cell } = box,
      { data, goal } = this;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = toSegment((i + 0.5) * cell - this.far, (j + 0.5) * cell - this.far, a, b);
        if (d > out || d > out * far * (0.75 + 0.5 * hash(i, j, 61))) continue;
        const o = (j * SIZE + i) * 4;
        for (let n = 0; n < 4; n++) data[o + n] = goal[o + n];
      }
    return new T.Box2(new T.Vector2(i0, j0), new T.Vector2(i1 + 1, j1 + 1));
  }
  /** 带软硬和流量的一段，算法和 paint/mask.ts 里一样，只是存成整数 */
  private brush(s: Stroke, a: [number, number], b: [number, number]) {
    const { tool, r } = s,
      { hard, flow, cap } = s.soft!,
      { base: goal } = this,
      paves = tool === "grass" || tool === "soil",
      step = Math.hypot(b[0] - a[0], b[1] - a[1]),
      passes = (this.passes ??= new Passes(SIZE * SIZE)),
      start = passes.walk(step),
      box = this.around(a, b, r);
    if (paves) sendTufts();
    if (!box) return;
    const { i0, i1, j0, j1, cell } = box,
      parts = paves ? [3] : tool === "eraser" ? [1, 2] : [tool === "tall" || tool === "short" ? 1 : 2];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = measure((i + 0.5) * cell - this.far, (j + 0.5) * cell - this.far, a, b);
        if (d > r) continue;
        const n = j * SIZE + i,
          o = n * 4,
          fresh = passes.visit(n, start + near.t * step, step, r, press(tool, hard, d / r)),
          k = flow * passes.best[n],
          /* 本来有草的，记的是“少了几成”，换算成有几成密再加减 */
          lift = paves && goal[o] >= 128 ? 1 : 0;
        parts.forEach((p, part) => {
          const from = passes.from[part];
          if (fresh) {
            const m = (goal[o + p] - 128) / 127;
            from[n] = paves ? Math.min(1, Math.max(0, lift ? 1 + Math.min(0, m) : m)) : m;
          }
          goal[o + p] = Math.round(128 + (carry(tool, from[n], k, cap) - lift) * 127);
        });
      }
  }
  /** 边缘齐整的一段，和早先的“疏密”，画到 data 上 */
  private stamp(data: Uint8Array, s: Stroke, a: [number, number], b: [number, number], r: number) {
    const soft = SOFT.has(s.tool),
      k = steep(s.r),
      thin = !soft && s.a < 1,
      out = soft || thin ? r : r + REACH / k,
      box = this.around(a, b, out);
    if (!box) return undefined;
    const { i0, i1, j0, j1, cell } = box;
    if (thin) sendTufts();
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = toSegment((i + 0.5) * cell - this.far, (j + 0.5) * cell - this.far, a, b);
        if (d > out) continue;
        const o = (j * SIZE + i) * 4;
        if (thin) {
          const f = feather(d / r),
            [least, most] = s.tool === "grass" ? toward(s.a, f) : [0, 1 - s.a * f],
            grass = data[o] >= 128,
            m = (data[o + 3] - 128) / 127,
            was = grass ? 1 + Math.min(0, m) : Math.max(0, m),
            is = Math.min(most, Math.max(least, was));
          if (is !== was) data[o + 3] = Math.round(128 + (grass ? is - 1 : is) * 127);
          continue;
        }
        if (!soft) {
          const grass = data[o] >= 128,
            v = Math.round((Math.min(REACH, (r - d) * k) / REACH) * 127);
          data[o] = s.tool === "grass" ? Math.max(data[o], 128 + v) : Math.min(data[o], 128 - v);
          if (data[o + 3] === 128) continue;
          /* 画满的一笔盖在稀的上面：里面不再稀；边上那一圈还是那么密，只是换一头记 */
          if (d < r - RIM / k) data[o + 3] = 128;
          else if (data[o] >= 128 !== grass) data[o + 3] += grass ? 127 : -127;
          continue;
        }
        const f = (1 - (d / r) ** 2) ** 1.5,
          [lo, hi] = toward(s.a, f),
          least = lo * 127,
          most = hi * 127;
        if (s.tool === "tall") into(data, o + 1, least, most);
        else if (s.tool === "short") into(data, o + 1, -most, -least);
        else if (s.tool === "light") into(data, o + 2, least, most);
        else if (s.tool === "deep") into(data, o + 2, -most, -least);
        else {
          const left = (1 - f * s.a) * 127;
          into(data, o + 1, -left, left);
          into(data, o + 2, -left, left);
        }
      }
    return new T.Box2(new T.Vector2(i0, j0), new T.Vector2(i1 + 1, j1 + 1));
  }
}
