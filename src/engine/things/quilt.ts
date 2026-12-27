import * as T from "three";
import { CELLS } from "../material/things";
import { Seated } from "./crowd";
import type { Shape } from "./shapes";

/**
 * 石板路上的石板没有两块一样的，一块要画一次，十米路就是七十次。它们又小、又平、又不动，
 * 所以拼成一张大网格，一次画完：每一块按自己的位置把点算好，写进大网格里自己的那一格；
 * 换远近、进出画面时格子都不动，只改“这回画哪几格”那张表。
 * 磨损的滑块写在实例的矩阵里（kit/wear.ts 的 wearOn），一张网格只有一个实例，所以滑块不同的各拼各的一张；
 * 每一块自己的运气并进 aSkin.z：那里本来就是拿来掷骰子的
 */
type Skin = readonly [number, number];
const PLAIN = ["position", "normal", "color"],
  RICH = [...PLAIN, "aSkin", "aLook", "aGlow"];
type Patch = { from: number; many: number; mark: number };
const GRAIN = 4096;
export class Quilt {
  mesh!: T.InstancedMesh | Seated;
  /** 每种形状占着哪几格。同一种形状摆了两块就有两格 */
  private patches = new Map<Shape, Patch[]>();
  private drawn: { s: Shape; p: Patch }[] = [];
  private turn = new Map<Shape, number>();
  private room = 0;
  private used = 0;
  /** 这回画了哪几格，揉成一个数 */ private sum = 0;
  private was = -1;
  private fresh = false;
  constructor(
    private group: T.Group,
    private material: () => T.Material,
    private order: number,
    /** 石面的两个滑块数。画在路面上的颜料没有 */ private skin?: Skin,
  ) {}
  /** 这一回一块也没画 */
  get idle() {
    return !this.drawn.length;
  }
  begin() {
    this.drawn.length = 0;
    this.turn.clear();
    this.sum = 7;
    /* 用过又没人要的格子攒多了，从头排过 */
    if (this.used > GRAIN * 4) {
      let alive = 0;
      for (const l of this.patches.values()) for (const p of l) alive += p.many;
      if (alive < this.used / 2) {
        this.patches.clear();
        this.used = 0;
      }
    }
  }
  /** m 是十六个数的矩阵，后面几个和 Rack.add 一样 */
  add(
    s: Shape,
    m: ArrayLike<number>,
    tint: T.Color,
    grow: number,
    mark: number,
    pivot?: T.Vector3,
    luck = 0,
  ) {
    const { position, color, normal } = s.solid!.attributes,
      many = position.count,
      nth = this.turn.get(s) ?? 0;
    this.turn.set(s, nth + 1);
    /* 正在染颜色的，每染一步版本加一 */
    mark = (Math.imul(mark, 31) + (color as T.BufferAttribute).version * 7919) | 0;
    let l = this.patches.get(s);
    if (!l) {
      this.patches.set(s, (l = []));
      const gone = () => {
        s.solid!.removeEventListener("dispose", gone);
        this.patches.delete(s);
      };
      s.solid!.addEventListener("dispose", gone);
    }
    let p = l[nth];
    if (!p) {
      if (this.used + many > this.room) this.widen(this.used + many);
      l[nth] = p = { from: this.used, many, mark: mark + 1 };
      this.used += many;
    }
    this.drawn.push({ s, p });
    this.sum = (Math.imul(this.sum, 31) + p.from * 8 + many) | 0;
    if (p.mark === mark) return;
    p.mark = mark;
    const g = this.mesh.geometry.attributes as Record<string, T.BufferAttribute>,
      [P, N, C] = [g.position, g.normal, g.color],
      [at, up, ink] = [P.array, N.array, C.array] as Float32Array[],
      [a, n, c] = [position.array, normal.array, color.array],
      o = [0, 0, 0],
      k = [0, 1, 2].map((i) => 1 / (m[i * 4] ** 2 + m[i * 4 + 1] ** 2 + m[i * 4 + 2] ** 2 || 1));
    /* 收走时往 pivot 缩，和 Rack.add 一样 */
    for (let i = 0; i < 3; i++) {
      const q = m[12 + i],
        to = pivot?.getComponent(i);
      o[i] = to === undefined || grow === 1 ? q : to + (q - to) * grow;
    }
    for (let i = 0; i < many * 3; i += 3) {
      const t = p.from * 3 + i,
        [x, y, z] = [a[i], a[i + 1], a[i + 2]],
        [u, v, w] = [n[i] * k[0], n[i + 1] * k[1], n[i + 2] * k[2]];
      let long = 0;
      for (let j = 0; j < 3; j++) {
        at[t + j] = o[j] + (m[j] * x + m[4 + j] * y + m[8 + j] * z) * grow;
        up[t + j] = m[j] * u + m[4 + j] * v + m[8 + j] * w;
        long += up[t + j] ** 2;
      }
      long = 1 / (Math.sqrt(long) || 1);
      for (let j = 0; j < 3; j++) up[t + j] *= long;
      ink[t] = c[i] * tint.r;
      ink[t + 1] = c[i + 1] * tint.g;
      ink[t + 2] = c[i + 2] * tint.b;
    }
    if (this.skin)
      for (const name of ["aSkin", "aLook", "aGlow"]) {
        const from = s.solid!.attributes[name]?.array,
          to = g[name].array as Float32Array;
        if (from) to.set(from.subarray(0, many * 3) as Float32Array, p.from * 3);
        else to.fill(0, p.from * 3, (p.from + many) * 3);
        if (name === "aSkin")
          for (let i = 2; i < many * 3; i += 3) to[p.from * 3 + i] += Math.round((luck % 1) * 256) * 41;
      }
    if (!this.fresh)
      for (const b of (this.skin ? RICH : PLAIN).map((name) => g[name])) {
        b.addUpdateRange(p.from * 3, many * 3);
        b.needsUpdate = true;
      }
    /* 点变了，表没变，也算变了 */
    this.was = -1;
  }
  /** 收尾：把要画的几格串成一张表。返回和上次比有没有变 */
  end() {
    if (!this.mesh) return false;
    this.fresh = false;
    const { mesh } = this,
      changed = this.sum !== this.was;
    mesh.visible = this.drawn.length > 0;
    if (!changed) return false;
    this.was = this.sum;
    /* 各块用的级不一样，合成一张只能报一个：报占面数最多的那一级，见 xray.ts */
    const faces = [0, 0, 0];
    for (const { s } of this.drawn) faces[s.level] += s.solid!.index!.count;
    mesh.userData.level = faces.indexOf(Math.max(...faces));
    let many = 0;
    for (const { s } of this.drawn) many += s.solid!.index!.count;
    let index = mesh.geometry.index!;
    if (index.count < many || index.count > many * 4 + GRAIN) {
      index = new T.BufferAttribute(new Uint32Array(Math.ceil((many * 1.3) / GRAIN) * GRAIN), 1);
      mesh.geometry.setIndex(index);
    }
    const to = index.array as Uint32Array;
    let k = 0;
    for (const { s, p } of this.drawn) {
      const { array } = s.solid!.index!;
      for (let i = 0; i < array.length; i++) to[k++] = array[i] + p.from;
    }
    index.clearUpdateRanges();
    index.addUpdateRange(0, many);
    index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, many);
    return true;
  }
  get triangles() {
    return this.drawn.length ? this.mesh.geometry.drawRange.count / 3 : 0;
  }
  clear() {
    this.mesh?.removeFromParent();
    this.mesh?.geometry.dispose();
    if (this.mesh instanceof T.InstancedMesh) this.mesh.dispose();
    else this.mesh?.roster.value?.dispose();
    this.mesh = undefined!;
    this.patches.clear();
    this.drawn.length = this.room = this.used = 0;
  }
  /** 装不下了，换张大的。原来写好的搬过去 */
  private widen(least: number) {
    const old = this.mesh?.geometry,
      g = new T.BufferGeometry();
    this.room = Math.ceil((least * 1.5) / GRAIN) * GRAIN;
    for (const name of this.skin ? RICH : PLAIN) {
      const a = new Float32Array(this.room * 3),
        was = old?.attributes[name].array as Float32Array | undefined;
      if (was) a.set(was);
      g.setAttribute(name, new T.BufferAttribute(a, 3));
    }
    if (this.skin) g.setAttribute("aWho", new T.BufferAttribute(new Float32Array(this.room), 1));
    g.setIndex(new T.BufferAttribute(new Uint32Array(GRAIN), 1));
    this.was = -1;
    this.fresh = true;
    old?.dispose();
    if (this.mesh) {
      this.mesh.geometry = g;
      return;
    }
    const m = (this.mesh = this.skin
      ? this.seated(g, this.skin)
      : new T.InstancedMesh(g, this.material(), 1));
    if (m instanceof T.InstancedMesh) {
      m.setMatrixAt(0, new T.Matrix4());
      m.setColorAt(0, new T.Color(1, 1, 1));
    }
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.renderOrder = this.order;
    this.group.add(m);
  }
  /** 和别的硬东西同一份着色器，所以也带一本名册：上面只有一块，就是它自己，摆在原点 */
  private seated(g: T.BufferGeometry, [worn, chips]: Skin) {
    const m = new Seated(g, this.material(), this.order),
      a = new Float32Array(CELLS * 4).fill(1);
    new T.Matrix4().toArray(a);
    [a[11], a[7]] = [Math.floor(worn), chips];
    const map = new T.DataTexture(a, CELLS, 1, T.RGBAFormat, T.FloatType);
    map.needsUpdate = true;
    m.roster.value = map;
    return m;
  }
}
