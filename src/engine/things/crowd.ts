import * as T from "three";
import { Carousel } from "../material/carousel";
import { shared } from "../material/shared";
import { CELLS, ROW } from "../material/things";
import { panesOf } from "../kit/glazing";
import type { Shape } from "./shapes";

/**
 * 台上有一两百种零件，多半只摆了一两份，一次才几百个面。一种画一次，工夫全花在换来换去上。
 * 所以各种零件的网格首尾相接，排进同一份大网格（Depot），穿同一种材质的一次画完（Crowd）：
 *   大网格  每个点多记一个数 aWho：它这种零件的头一块在名册上排第几。零件造好时抄进去一次，以后不动
 *   名册    （Roster）一张图，一块占五格：矩阵四格，颜色一格。着色器按 aWho 加“这是第几份”去取，见 material/things.ts
 * 摆在哪、长到几成、什么颜色全在名册里，所以在动的、在长的、刚摆上的都照样画；
 * 换远近、进出画面，只改“这回画哪几段”那张单子。
 */

/** 一份大网格最多装多少个点。下标用两个字节存，65535 是显卡留着另有用处的 */
const MOST = 65532,
  /** 平均一个点配几个下标 */ CORNERS = 3,
  /** 每个点要存的，和各占几个数。硬的、软的，有布的（kit/pane.ts）多四样，会转的多一样 */
  HARD = { position: 3, normal: 3, color: 3, aSkin: 3, aLook: 3, aGlow: 3 },
  SOFT = { position: 3, normal: 3, color: 3, aHub: 4, aTip: 4, aHold: 4 },
  PANE = { aPane: 4, aPush: 3, aWeft: 4, aWarp: 4 };
export const LAYOUTS = {
  solid: HARD,
  leafy: SOFT,
  cloth: { ...HARD, ...PANE },
  sail: { ...SOFT, ...PANE },
  wheel: { ...HARD, aSpin: 1 },
};
type Layout = keyof typeof LAYOUTS;
/** 一份大网格平常开多大，点。布和风车台上没几样，开小一点 */
const ROOM: Record<Layout, number> = { solid: MOST, leafy: MOST, cloth: 12000, sail: 12000, wheel: 6000 },
  layoutOf = (s: Shape, g: T.BufferGeometry): Layout =>
    g === s.leafy
      ? g.userData.panes
        ? "sail"
        : "leafy"
      : s.spins
        ? "wheel"
        : g.userData.panes
          ? "cloth"
          : "solid";

/** 一长条地方，一段段分给人用，用完还回来 */
class Space {
  /** 空着的几段：从哪开始，多长 */ private holes: [from: number, many: number][];
  /** 一共还空着多少 */ left: number;
  constructor(size: number) {
    this.holes = [[0, (this.left = size)]];
  }
  /** 要 many 这么长的一段，返回从哪开始；没有就是 -1 */
  take(many: number) {
    const i = this.holes.findIndex((h) => h[1] >= many);
    if (i < 0) return -1;
    const h = this.holes[i],
      from = h[0];
    h[0] += many;
    h[1] -= many;
    this.left -= many;
    if (!h[1]) this.holes.splice(i, 1);
    return from;
  }
  give(from: number, many: number) {
    const l = this.holes;
    this.left += many;
    let i = l.findIndex((h) => h[0] > from);
    if (i < 0) i = l.length;
    l.splice(i, 0, [from, many]);
    /* 和前后挨着的空地连起来 */
    for (const k of [i, i - 1])
      if (l[k] && l[k + 1] && l[k][0] + l[k][1] === l[k + 1][0]) l[k][1] += l.splice(k + 1, 1)[0][1];
  }
}

/** 一份大网格 */
class Page {
  readonly geometry = new T.BufferGeometry();
  readonly points: Space;
  readonly corners: Space;
  readonly no = ++pages;
  private who: WebGLBuffer;
  private index: WebGLBuffer;
  /** 每个点存的每一样：叫什么，几个数，存在哪 */ private data: {
    name: string;
    n: number;
    b: WebGLBuffer;
  }[] = [];
  constructor(
    private gl: WebGL2RenderingContext,
    readonly layout: Layout,
    /** 装多少个点，多少个下标 */ readonly many: number,
    corners: number,
  ) {
    this.points = new Space(many);
    this.corners = new Space(corners);
    const g = this.geometry,
      /* three 收这种现成的，类型里没写 */
      ready = (b: WebGLBuffer, type: number, n: number, size: 1 | 2 | 4, count: number) =>
        new T.GLBufferAttribute(b, type, n, size, count) as unknown as T.BufferAttribute,
      room = (bytes: number, port: number = gl.COPY_WRITE_BUFFER) => {
        const b = gl.createBuffer()!;
        gl.bindBuffer(port, b);
        gl.bufferData(port, bytes, gl.STATIC_DRAW);
        return b;
      };
    /* 以后都从 COPY_WRITE 这个口子写，不碰 three 记着的那几个绑定。只有下标，头一回非得绑在下标的口子上：先把 three 正绑着的那一套摘下来 */
    const bound = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl.bindVertexArray(null);
    this.index = room(corners * 2, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.bindVertexArray(bound);
    for (const [name, n] of Object.entries(LAYOUTS[layout])) {
      const b = room(many * n * 4);
      this.data.push({ name, n, b });
      g.setAttribute(name, ready(b, gl.FLOAT, n, 4, many));
    }
    this.who = room(many * 4);
    g.setAttribute("aWho", ready(this.who, gl.FLOAT, 1, 4, many));
    g.index = ready(this.index, gl.UNSIGNED_SHORT, 1, 2, corners);
    /* three 自己一个面也不画，见 Crowd.pour；也别让它去量多大 */
    g.setDrawRange(0, 0);
    g.boundingSphere = new T.Sphere();
  }
  private put(b: WebGLBuffer, at: number, data: ArrayBufferView) {
    const { gl } = this;
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, b);
    gl.bufferSubData(gl.COPY_WRITE_BUFFER, at, data);
  }
  /** 把 g 的点抄到第 at 个点往后。seen 是上回抄的是第几版，没变的不抄 */
  write(g: T.BufferGeometry, at: number, seen: number[]) {
    for (let i = 0; i < this.data.length; i++) {
      const { name, n, b } = this.data[i],
        a = g.attributes[name] as T.BufferAttribute | undefined,
        now = a ? a.version : 0;
      if (seen[i] === now) continue;
      seen[i] = now;
      this.put(b, at * n * 4, a ? a.array : new Float32Array(g.attributes.position.count * n));
    }
  }
  seat(at: number, many: number, who: number) {
    this.put(this.who, at * 4, new Float32Array(many).fill(who));
  }
  /** 下标都往后挪 at。凑不满六个的，拿一个没有面积的三角形垫上：从哪开始就总是四个字节的整数倍，前后两段也接得起来 */
  weave(from: number, idx: ArrayLike<number>, at: number) {
    const to = new Uint16Array(even(idx.length)).fill(at);
    for (let i = 0; i < idx.length; i++) to[i] = idx[i] + at;
    this.put(this.index, from * 2, to);
  }
  /** 已经还给显卡了 */ gone = false;
  dispose() {
    this.gone = true;
    /* three 会顺带把这几份都还给显卡 */
    this.geometry.dispose();
    for (const b of [this.who, this.index, ...this.data.map((q) => q.b)]) this.gl.deleteBuffer(b);
  }
}
let pages = 0;
const even = (n: number) => Math.ceil(n / 6) * 6;
/** 一份点上的几段三角形：它自己的，和单独拆出来的两种玻璃 */
const cutsOf = (g: T.BufferGeometry) => {
  const { room, clear } = panesOf(g);
  return [g, room, clear].filter((q): q is T.BufferGeometry => !!q?.index!.count);
};

/** 一份网格的点抄在哪 */
type Block = { page: Page; g: T.BufferGeometry; at: number; many: number; seen: number[] };
/** 它的三角形抄在哪。带玻璃的一份点有好几段三角形 */
type Strip = { page: Page; from: number; many: number };
/** 住进来的一种零件：名册上从第几格起，留了几格 */
type Lodger = {
  seat: number;
  room: number;
  blocks: Block[];
  strips: Map<T.BufferGeometry, Strip>;
  /** 有几本名册正画着它 */ held: number;
  /** 不再等网格被扔掉的消息 */ forget(): void;
};

/** 放大网格的地方，一块画布一处，场上的、手里的、影子、倒影都用它 */
export class Depot {
  private pages: Page[] = [];
  private lodgers = new Map<Shape, Lodger>();
  private seats = new Space(1 << 20);
  /** 名册要多少行才够 */ rows = 1;
  /** 有谁在名册上换过地方就加一 */ moves = 0;
  private static all = new WeakMap<T.WebGLRenderer, Depot>();
  static of(r: T.WebGLRenderer) {
    let d = this.all.get(r);
    if (!d) this.all.set(r, (d = new Depot(r.getContext() as WebGL2RenderingContext)));
    return d;
  }
  private constructor(private gl: WebGL2RenderingContext) {}
  /** 能不能排进来。一份大网格都不够它一个用的不行，照老办法单独画 */
  fits(g: T.BufferGeometry) {
    return g.attributes.position.count <= MOST;
  }
  /** 要画 n 份 s：没住进来的抄进来，网格改过的重抄，名册上留够地方 */
  lodge(s: Shape, n: number): Lodger {
    let l = this.lodgers.get(s);
    if (!l) this.lodgers.set(s, (l = this.admit(s)));
    else for (const b of l.blocks) b.page.write(b.g, b.at, b.seen);
    if (n > l.room) {
      if (l.room) this.seats.give(l.seat, l.room);
      l.room = Math.max(n, l.room * 2);
      l.seat = this.seats.take(l.room);
      this.rows = Math.max(this.rows, Math.ceil((l.seat + l.room) / ROW));
      this.moves++;
      for (const b of l.blocks) b.page.seat(b.at, b.many, l.seat);
    }
    return l;
  }
  private admit(s: Shape): Lodger {
    const g = (s.solid ?? s.leafy)!,
      /* 网格没人用、被扔掉了，地方就空出来 */
      gone = () => this.evict(s),
      l: Lodger = {
        seat: 0,
        room: 0,
        blocks: [],
        strips: new Map(),
        held: 0,
        forget: () => g.removeEventListener("dispose", gone),
      };
    g.addEventListener("dispose", gone);
    for (const g of [s.solid, s.leafy]) {
      if (!g || !this.fits(g)) continue;
      const parts = cutsOf(g),
        many = g.attributes.position.count,
        corners = parts.reduce((n, q) => n + even(q.index!.count), 0),
        spot = this.spot(layoutOf(s, g), many, corners),
        { page, at } = spot,
        b: Block = { page, g, at, many, seen: [] };
      page.write(g, at, b.seen);
      l.blocks.push(b);
      for (const q of parts) {
        const n = even(q.index!.count);
        page.weave(spot.from, q.index!.array, at);
        l.strips.set(q, { page, from: spot.from, many: n });
        spot.from += n;
      }
    }
    return l;
  }
  /** 找一块放得下的地方。没有就先请走台上没人用的，还不够才另开一份 */
  private spot(layout: Layout, many: number, corners: number) {
    for (const again of [false, true]) {
      if (again) for (const [s, l] of this.lodgers) if (s.idle && !l.held) this.evict(s);
      for (const page of this.pages) {
        if (page.layout !== layout) continue;
        const at = page.points.take(many),
          from = at < 0 ? -1 : page.corners.take(corners);
        if (from >= 0) return { page, at, from };
        if (at >= 0) page.points.give(at, many);
      }
    }
    const room = Math.max(ROOM[layout], many),
      page = new Page(this.gl, layout, room, Math.max(room * CORNERS, corners));
    this.pages.push(page);
    return { page, at: page.points.take(many), from: page.corners.take(corners) };
  }
  private evict(s: Shape) {
    const l = this.lodgers.get(s)!;
    this.lodgers.delete(s);
    l.forget();
    if (l.room) this.seats.give(l.seat, l.room);
    for (const { page, from, many } of l.strips.values()) page.corners.give(from, many);
    for (const { page, at, many } of l.blocks) {
      page.points.give(at, many);
      /* 整份都空了：留一份等下一处景用，多的还给显卡 */
      if (page.points.left < page.many || !this.pages.some((p) => p !== page && p.layout === page.layout))
        continue;
      this.pages.splice(this.pages.indexOf(page), 1);
      page.dispose();
    }
  }
}

/** 排在名册上的一种：现在有几份，矩阵和颜色在哪 */
export type Entry = {
  n: number;
  at: T.BufferAttribute;
  tint: T.BufferAttribute;
  /** 各段三角形穿什么材质 */ wears: { g: T.BufferGeometry; wear: Wear }[];
  /** 正画着的，住在哪；上回抄在名册的第几格 */ in?: Lodger;
  seat?: number;
};
/** 穿什么材质、排在第几个画、投影时穿什么；bare 是不接影子 */
export type Wear = { material: T.Material; order: number; shadow?: T.Material; bare: boolean };

/** 画的时候要带着名册的网格。stage.ts 画它之前叫 ready，画完叫 pour */
export class Seated extends T.Mesh<T.BufferGeometry, T.Material> {
  roster: { value: T.Texture | null } = { value: null };
  constructor(g: T.BufferGeometry, m: T.Material, order: number) {
    super(g, m);
    this.renderOrder = order;
    this.receiveShadow = true;
    this.frustumCulled = false;
  }
  /** 着色器要读的名册换成自己这一本 */
  ready(m: T.Material) {
    const { value } = this.roster;
    if (shared.uWho.value === value) return;
    shared.uWho.value = value;
    (m as T.ShaderMaterial).uniformsNeedUpdate = true;
  }
  pour(_: T.WebGLRenderer) {}
}
type Many = {
  multiDrawElementsInstancedWEBGL(
    mode: number,
    counts: Int32Array,
    countAt: number,
    type: number,
    starts: Int32Array,
    startAt: number,
    copies: Int32Array,
    copyAt: number,
    many: number,
  ): void;
};
/** 穿同一种材质、住在同一份大网格里的，一次画完 */
export class Crowd extends Seated {
  /** 一共多少个面 */ tris = 0;
  private many = 0;
  private counts = new Int32Array(64);
  private starts = new Int32Array(64);
  private copies = new Int32Array(64);
  constructor(
    readonly page: Page,
    wear: Wear,
    private book: Roster,
  ) {
    super(page.geometry, wear.material, wear.order);
    this.roster = book.slot;
    this.customDepthMaterial = wear.shadow;
    this.receiveShadow = !wear.bare;
  }
  empty() {
    this.many = this.tris = 0;
    this.visible = false;
  }
  /** 多画一段。和上一段挨着、又都只有一份的，并成一段 */
  join({ from, many }: Strip, copies: number) {
    let k = this.many - 1;
    this.visible = true;
    this.tris += (many / 3) * copies;
    if (k >= 0 && copies === 1 && this.copies[k] === 1 && this.starts[k] + this.counts[k] * 2 === from * 2) {
      this.counts[k] += many;
      return;
    }
    if (++k >= this.counts.length)
      for (const name of ["counts", "starts", "copies"] as const) {
        const l = new Int32Array(k * 2);
        l.set(this[name]);
        this[name] = l;
      }
    this.many = k + 1;
    this.counts[k] = many;
    this.starts[k] = from * 2;
    this.copies[k] = copies;
  }
  override ready(m: T.Material) {
    this.book.settle();
    super.ready(m);
  }
  /** 着色器、网格、数都交代好了（three 照常画了一次，画了零个面），这里才真的画 */
  override pour(r: T.WebGLRenderer) {
    const { many, counts, starts, copies } = this,
      gl = r.getContext() as WebGL2RenderingContext,
      more = r.extensions.get("WEBGL_multi_draw") as Many | null;
    r.info.render.triangles += this.tris;
    if (more)
      more.multiDrawElementsInstancedWEBGL(
        gl.TRIANGLES,
        counts,
        0,
        gl.UNSIGNED_SHORT,
        starts,
        0,
        copies,
        0,
        many,
      );
    else
      for (let i = 0; i < many; i++)
        gl.drawElementsInstanced(gl.TRIANGLES, counts[i], gl.UNSIGNED_SHORT, starts[i], copies[i]);
  }
}

/** 名册：这一遍要画的每一块摆在哪、什么颜色。镜头一本，每张影子图各一本 */
export class Roster {
  readonly slot = { value: null as T.Texture | null };
  private data = new Float32Array(0);
  private map?: Carousel;
  private rows = 0;
  private moves = -1;
  private entries = new Map<Shape, Entry>();
  private crowds = new Map<string, Crowd>();
  /** 单子要重写 */ private stale = false;
  constructor(
    private depot: Depot,
    private group: T.Group,
  ) {}
  /** 这一种这回画这几份 */
  put(s: Shape, e: Entry) {
    this.leave(s);
    this.entries.set(s, e);
    this.stale = true;
    if (!e.n) return;
    e.in = this.depot.lodge(s, e.n);
    e.in.held++;
    this.copy(e, e.in.seat);
  }
  /** 不画它了，它那份网格地方不够时可以腾出来 */
  private leave(s: Shape) {
    const e = this.entries.get(s);
    if (!e?.in) return;
    e.in.held--;
    e.in = undefined;
  }
  /** 网格的点改没改过：正在染颜色、换料的那几种，名册上一个字没变也要重抄 */
  refresh(s: Shape, e: Entry) {
    if (e.n) this.depot.lodge(s, e.n);
  }
  drop(s: Shape) {
    this.leave(s);
    if (this.entries.delete(s)) this.stale = true;
  }
  /** 改过的行，等着传给显卡 */ private wet = new Set<number>();
  private copy(e: Entry, seat: number) {
    this.grow();
    const { data } = this,
      [at, tint] = [e.at.array, e.tint.array];
    e.seat = seat;
    for (let i = 0; i < e.n; i++) {
      const o = (seat + i) * CELLS * 4;
      for (let k = 0; k < 16; k++) data[o + k] = at[i * 16 + k];
      for (let k = 0; k < 3; k++) data[o + 16 + k] = tint[i * 3 + k];
    }
    for (let y = Math.floor(seat / ROW); y <= (seat + e.n - 1) / ROW; y++) this.wet.add(y);
  }
  private grow() {
    const { rows } = this.depot;
    if (rows <= this.rows) return;
    this.rows = Math.max(rows, Math.ceil(this.rows * 1.5));
    const data = new Float32Array(this.rows * ROW * CELLS * 4);
    data.set(this.data);
    this.data = data;
    this.map?.drop();
    this.map = new Carousel(this.slot, data, ROW * CELLS, this.rows);
  }
  /** 收尾：单子写好，改过的传上去 */
  settle() {
    const { depot } = this;
    /* 别处多摆了几份，这一种在名册上换了地方 */
    if (this.moves !== depot.moves) {
      this.moves = depot.moves;
      for (const e of this.entries.values()) if (e.in && e.in.seat !== e.seat) this.copy(e, e.in.seat);
    }
    if (this.wet.size) {
      this.map!.send(this.wet);
      this.wet.clear();
    }
    if (!this.stale) return;
    this.stale = false;
    for (const [key, c] of this.crowds) {
      c.empty();
      if (!c.page.gone) continue;
      /* 这会儿可能正画到一半，three 正挨个点名：先藏起来，等这一帧画完再摘掉 */
      c.visible = false;
      queueMicrotask(() => c.removeFromParent());
      this.crowds.delete(key);
    }
    for (const e of this.entries.values()) {
      if (!e.in) continue;
      for (const { g, wear } of e.wears) {
        const strip = e.in.strips.get(g);
        if (strip) this.crowdOf(strip.page, wear).join(strip, e.n);
      }
    }
  }
  private crowdOf(page: Page, wear: Wear) {
    const key = page.no + "|" + wear.material.uuid + wear.bare;
    let c = this.crowds.get(key);
    if (!c) {
      this.crowds.set(key, (c = new Crowd(page, wear, this)));
      c.empty();
      this.group.add(c);
    }
    return c;
  }
  set casts(on: boolean) {
    for (const c of this.crowds.values()) c.castShadow = on && !!c.customDepthMaterial;
  }
  clear() {
    for (const c of this.crowds.values()) c.removeFromParent();
    this.crowds.clear();
    for (const s of this.entries.keys()) this.leave(s);
    this.entries.clear();
    this.map?.drop();
    this.map = undefined;
    this.data = new Float32Array(0);
    this.rows = 0;
    this.moves = -1;
  }
}
