import * as T from "three";
import type { Pane } from "./pane";
import { Hearts, isPane, noteOf, rescale, split, type PaneNote } from "./glazing";
import type { Zone } from "../things/types";
import { joined, massed } from "./mass";
import { moor } from "./moor";
import { planed } from "./grain";

/**
 * 捏东西用的“泥”：一边算一边往里加点和面，最后变成一块网格。
 * 硬的（石头、木头、瓦、墙）和软的（叶子）各一种，因为它们受光和会不会动都不一样。
 */
export type V3 = [number, number, number];

/** 硬的东西是什么料。着色器按它决定笔触的粗细和方向 */
export const STUFF = {
  stone: 0,
  /** 石缝、石头后面垫的底墙：画法和石头一样，只是不磨（kit/wear.ts） */ mortar: 0.25,
  /**
   * 嵌在地里、小得只剩一片颜色的：拼花的鹅卵石、木桩的锯口。它就是地的一部分：
   * 受光、积雪、入夜全跟旁边的土一样，深浅只写在颜色里，不会一颗颗鼓起来
   */ laid: 0.375,
  /**
   * 陷在土里的石板、砖：矮，可是和大石头一样有磨损。旧痕图、沿口的磨白都有，
   * 离棱多近由造它的人自己写好（Solid.glow），不走 kit/wear.ts 那一遍。见 assets/paths/slab.ts
   */ slab: 0.22,
  wood: 1,
  /** 栽在路上的木桩锯口：受光和 laid 一样，年轮、裂口自己画在网格上 */ trod: 0.42,
  /**
   * 铺在路上的木板。色带、木纹是一笔一笔做在网格上的（assets/paths/boards.ts），着色器只调它们多深、把颜色收进木头那一家。
   * 这两样每个点的 Solid.glow 写着：比底色深浅几成，归哪根滑块管（0 木纹，1 磨旧）
   */ deck: 0.46,
  /*
   * 下面几样在着色器里都当木头受光（取整是 1），只是面上画的不一样，见 material/things.ts 的 woodSkin。
   * 刷了漆的、铁的不用另写：看颜色就认得出来
   */
  /** 竹子：竖着的细纹，没有木纹和磨旧。竹节是造出来的 */ cane: 0.6,
  /** 带皮的：树干、没去皮的圆木 */ bark: 0.75,
  /** 稻草、茅草、草编的：一绺绺的细纹，颜色留着金黄，不往木头的栗色收 */ straw: 0.95,
  /** 锯开的面：年轮，用 kit/rings.ts 造 */ rings: 1.3,
  /** 绳子，用 kit/rope.ts 造 */ rope: 1.42,
  plaster: 2,
  tile: 3,
  moss: 4,
  /** 会发光的：窗户、灯罩。白天是普通颜色，天黑才亮，带一点灯火的暖；open 写成 1.02 就亮自己本来的颜色 */ glow: 5,
  /** 火苗：白天也亮着，越往上晃得越厉害，不投影子。skin 的 v 是离火根多高，米；open 是这片火苗走到几成高 */ flame: 6,
} as const;
export type Stuff = keyof typeof STUFF;

export type SolidVertex = {
  p: V3;
  n: V3;
  /** 颜色，线性空间 */ ink: T.Color;
  /** 这一点在表面上的位置，米：u 横着，v 顺着纹理。笔触按它画 */ skin: [number, number];
  /** 有多敞亮：1 是露在外面，0 是在缝里 */ open?: number;
  /** 是不是棱上那一道浅边：1 是。上面不画笔触 */ edge?: number;
  /** 有多圆：1 是木杆、树干、绳子这种管子。越圆明暗画得越平，不然像塑料管。不写的在 geometry 里自己认，方料可以写 0 */ round?: number;
};
const N3 = new T.Matrix3();
/** 一串数搬到另一串后面。一栋房子几万个点，搬来搬去占不少时间 */
const pour = (from: number[], into: number[]) => {
  for (let i = 0, n = from.length; i < n; i++) into.push(from[i]);
};
/** 点搬过去，顺便挪到 m 的位置上 */
const carry = (from: number[], into: number[], m: T.Matrix4 | undefined, w = 3) => {
  if (!m) return pour(from, into);
  const e = m.elements;
  for (let i = 0, n = from.length; i < n; i += w) {
    const x = from[i],
      y = from[i + 1],
      z = from[i + 2];
    into.push(
      e[0] * x + e[4] * y + e[8] * z + e[12],
      e[1] * x + e[5] * y + e[9] * z + e[13],
      e[2] * x + e[6] * y + e[10] * z + e[14],
    );
    if (w === 4) into.push(from[i + 3]);
  }
};
/** 朝向搬过去，跟着 m 转 */
const face = (from: number[], into: number[], m: T.Matrix4 | undefined) => {
  if (!m) return pour(from, into);
  const e = N3.getNormalMatrix(m).elements;
  for (let i = 0, n = from.length; i < n; i += 3) {
    const a = from[i],
      b = from[i + 1],
      c = from[i + 2],
      x = e[0] * a + e[3] * b + e[6] * c,
      y = e[1] * a + e[4] * b + e[7] * c,
      z = e[2] * a + e[5] * b + e[8] * c,
      l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    into.push(x * l, y * l, z * l);
  }
};

/** 缝成布的那几个点：k 是第几个点，data 每点十五个数，见 pane.ts */
class Seams {
  readonly panes: Pane[] = [];
  readonly k: number[] = [];
  readonly data: number[] = [];
  /** 另一块搬进来：点往后排，布也跟着搬 */
  add(o: Seams, from: number, m?: T.Matrix4) {
    if (!o.k.length) return;
    const base = this.panes.length;
    for (const p of o.panes) this.panes.push(m ? p.moved(m) : p);
    for (const k of o.k) this.k.push(k + from);
    const e = m?.elements,
      q = m && N3.getNormalMatrix(m).elements,
      size = m ? m.getMaxScaleOnAxis() : 1;
    for (let i = 0; i < o.data.length; i += 15) {
      const d = o.data.slice(i, i + 15);
      d[0] += base;
      if (e && q) {
        const turn = (j: number, w: ArrayLike<number>, wide: number, k: number) => {
          const [x, y, z] = [d[j], d[j + 1], d[j + 2]];
          for (let c = 0; c < 3; c++) d[j + c] = (w[c] * x + w[c + wide] * y + w[c + wide * 2] * z) * k;
        };
        turn(4, e, 4, 1 / size);
        turn(7, q, 3, 1);
        turn(11, q, 3, 1);
      }
      this.data.push(...d);
    }
  }
  /** 点重新排过号（石头磨过以后）：to 是原来第几个点现在是第几个，没留下的是 -1 */
  follow(o: Seams, to: ArrayLike<number>) {
    if (!o.k.length) return;
    const base = this.panes.length;
    this.panes.push(...o.panes);
    o.k.forEach((k, i) => {
      if (to[k] < 0) return;
      const d = o.data.slice(i * 15, i * 15 + 15);
      d[0] += base;
      this.k.push(to[k]);
      this.data.push(...d);
    });
  }
  /** base 是这一块前面已经排了几块布 */
  dress(g: T.BufferGeometry, n: number, base = 0) {
    if (!this.k.length) return;
    const sizes = [4, 3, 4, 4],
      all = sizes.map((w) => new Float32Array(n * w));
    this.k.forEach((k, i) => {
      let o = i * 15;
      sizes.forEach((w, a) => {
        for (let c = 0; c < w; c++) all[a][k * w + c] = this.data[o++];
      });
      all[0][k * 4] += base;
    });
    ["aPane", "aPush", "aWeft", "aWarp"].forEach((name, a) =>
      g.setAttribute(name, new T.BufferAttribute(all[a], sizes[a])),
    );
    g.userData.panes = this.panes;
  }
}

/**
 * 一大件里的一块块（一块砖、一扇窗、一绺草）：各从第几个点开始、属于哪个部位。
 * 换料时一块块地收、一块块地长（things/recoat.ts），点到它时认得出是墙还是屋顶
 */
class Pieced {
  readonly pos: number[] = [];
  readonly cuts: number[] = [];
  readonly zones: (Zone | undefined)[] = [];
  /** 接下来加进来的算哪个部位 */ zone?: Zone;
  private hush = false;
  /** 从这里开始是新的一块 */
  cut(zone = this.zone) {
    if (this.hush) return;
    const at = this.pos.length / 3,
      last = this.cuts.length - 1;
    if (this.cuts[last] === at) this.zones[last] = zone;
    else {
      this.cuts.push(at);
      this.zones.push(zone);
    }
  }
  /** f 里头加进来的都算这个部位 */
  as<V>(zone: Zone, f: () => V): V {
    const was = this.zone;
    this.zone = zone;
    try {
      return f();
    } finally {
      this.zone = was;
    }
  }
  /** 同上，f 是分段做的 */
  *within<V>(zone: Zone, f: () => Generator<void, V>): Generator<void, V> {
    const was = this.zone,
      steps = f();
    /* 歇着的时候也可能有别人在用同一块泥，所以每一段各写一次 */
    for (;;) {
      this.zone = zone;
      const q = steps.next();
      this.zone = was;
      if (q.done) return q.value;
      yield;
    }
  }
  /** f 里头加进来的不管多少零件，收和长都算一整块：一扇窗、一扇门 */
  one<V>(zone: Zone | undefined, f: () => V): V {
    if (this.hush) return f();
    this.cut(zone ?? this.zone);
    this.hush = true;
    try {
      return f();
    } finally {
      this.hush = false;
      this.cut();
    }
  }
  /** 别人的一块块跟着搬进来。没写部位的，算现在这个部位 */
  protected join(o: Pieced) {
    if (this.hush) return;
    const k = this.pos.length / 3;
    if (o.cuts[0] !== 0) this.cut(o.zone ?? this.zone);
    o.cuts.forEach((at, i) => {
      if (at === o.pos.length / 3) return;
      this.cuts.push(at + k);
      this.zones.push(o.zones[i] ?? this.zone);
    });
  }
  /** 记在网格上 */
  protected sign(g: T.BufferGeometry) {
    if (this.cuts.length) Object.assign(g.userData, { cuts: this.cuts, zones: this.zones });
    return g;
  }
}
/** 网格上第 i 个点属于哪个部位 */
export const zoneAt = (g: T.BufferGeometry, i: number): Zone | undefined => {
  const { cuts, zones } = g.userData as { cuts?: number[]; zones?: (Zone | undefined)[] };
  if (!cuts || !zones) return undefined;
  let lo = 0,
    hi = cuts.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (cuts[m] <= i) lo = m;
    else hi = m - 1;
  }
  return zones[lo];
};

/** 朝向和面对不上的点，就是当成圆的来画明暗的：记下有多圆（1 - cos，十度开始算）。写的人没说也认得出来 */
const curved = ({ pos, nor, look, idx }: Solid) => {
  const out = new Float32Array(look);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      kind = look[a];
    if (kind < 0.5 || kind > 4.5) continue;
    const b = idx[i + 1] * 3,
      c = idx[i + 2] * 3,
      ax = pos[b] - pos[a],
      ay = pos[b + 1] - pos[a + 1],
      az = pos[b + 2] - pos[a + 2],
      bx = pos[c] - pos[a],
      by = pos[c + 1] - pos[a + 1],
      bz = pos[c + 2] - pos[a + 2],
      x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (let q = 0; q < 3; q++) {
      const k = q ? (q > 1 ? c : b) : a;
      /* 是浅边，或者写的人已经说了 */
      if (look[k + 2]) continue;
      const off = 1 - Math.abs(x * nor[k] + y * nor[k + 1] + z * nor[k + 2]) * l;
      if (off > 0.015) out[k + 2] = Math.min(out[k + 2], -smooth(0.015, 0.04, off));
    }
  }
  return out;
};

export class Solid extends Pieced {
  /** 哪些点是布，见 pane.ts */ readonly seams = new Seams();
  /** 玻璃灯罩里的灯芯在哪，见 glazing.ts */ readonly hearts = new Hearts();
  /** 从第几个点往后是接缝上贴的细条，各贴在哪个面上（那个面的随便一个点），见 tuck.ts */ settled = Infinity;
  readonly hosts: number[] = [];
  /** 有几个点是玻璃 */ glassy = 0;
  /** 夜里没点灯的窗在哪，见 houses/glass.ts */ asleep?: V3[];
  readonly nor: number[] = [];
  readonly ink: number[] = [];
  readonly skin: number[] = [];
  readonly look: number[] = [];
  /** 石头上，离几条磨白的棱还有多近。只有 kit/wear.ts 磨过的才有 */ readonly glow: number[] = [];
  readonly idx: number[] = [];
  /** 同一个面用同一个种子，相邻的面笔触才不会连着 */
  put(v: SolidVertex, stuff: Stuff, seed = 0) {
    const k = this.pos.length / 3;
    this.pos.push(v.p[0], v.p[1], v.p[2]);
    this.nor.push(v.n[0], v.n[1], v.n[2]);
    this.ink.push(v.ink.r, v.ink.g, v.ink.b);
    this.skin.push(v.skin[0], v.skin[1], seed);
    /* 一个点要么在棱上要么在圆面上，两样并在一格里：正的是浅边，负的是有多圆。石头归 kit/wear.ts 管 */
    this.look.push(
      STUFF[stuff],
      v.open ?? 1,
      v.edge || (STUFF[stuff] < 0.5 || v.round === undefined ? 0 : -Math.max(v.round, 0.001)),
    );
    return k;
  }
  /** 玻璃上的一个点：at 是它在这块玻璃上的哪里（正中是零，米），heart 是罩着的灯芯在哪。画法见 material/glass.ts */
  glaze(p: V3, n: V3, ink: T.Color, at: readonly [number, number], note: PaneNote, heart?: V3) {
    const k = this.pos.length / 3;
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.ink.push(ink.r, ink.g, ink.b);
    this.skin.push(at[0], at[1], Math.abs(Math.round(note.seed ?? 1)) % 991);
    this.look.push(...noteOf(note));
    if (heart) this.hearts.note(k, heart);
    this.glassy++;
    return k;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d);
  }
  /** 把另一块搬进来 */
  add(o: Solid, m?: T.Matrix4) {
    const k = this.pos.length / 3;
    this.join(o);
    this.seams.add(o.seams, k, m);
    carry(o.pos, this.pos, m);
    face(o.nor, this.nor, m);
    pour(o.ink, this.ink);
    pour(o.skin, this.skin);
    pour(o.look, this.look);
    /* 镜像过的要把面翻回来 */
    const flip = m && m.determinant() < 0;
    if (o.glassy) {
      this.glassy += o.glassy;
      this.hearts.add(o.hearts, k, m);
      if (m) rescale(this.skin, this.look, k, Math.cbrt(Math.abs(m.determinant())), !!flip);
    }
    for (let i = 0; i < o.idx.length; i += 3)
      this.idx.push(o.idx[i] + k, o.idx[i + (flip ? 2 : 1)] + k, o.idx[i + (flip ? 1 : 2)] + k);
    return this;
  }
  /** 按每一点的位置再改一遍颜色和敞亮，比如越靠下越暗 */
  tone(fn: (p: V3, n: V3) => { ink?: number; open?: number }) {
    for (let i = 0; i < this.pos.length / 3; i++) {
      const j = i * 3,
        r = fn(
          [this.pos[j], this.pos[j + 1], this.pos[j + 2]],
          [this.nor[j], this.nor[j + 1], this.nor[j + 2]],
        );
      if (r.ink !== undefined) for (let k = 0; k < 3; k++) this.ink[j + k] *= r.ink;
      /* 玻璃那几个数里并着别的，乘不得 */
      if (r.open !== undefined && !isPane(this.look[j])) this.look[j + 1] *= r.open;
    }
    return this;
  }
  get empty() {
    return !this.idx.length;
  }
  geometry() {
    const g = new T.BufferGeometry(),
      f = (a: number[], n: number) => new T.Float32BufferAttribute(a, n);
    g.setAttribute("position", f(this.pos, 3));
    g.setAttribute("normal", f(this.nor, 3));
    g.setAttribute("color", f(this.ink, 3));
    g.setAttribute("aSkin", new T.BufferAttribute(planed(this), 3));
    g.setAttribute("aLook", new T.BufferAttribute(curved(this), 3));
    this.seams.dress(g, this.pos.length / 3);
    const glow = this.hearts.dress(this.glow, this.pos.length / 3);
    if (glow.length) g.setAttribute("aGlow", f(glow, 3));
    if (!this.glassy || !split(g, this.idx)) g.setIndex(this.idx);
    return this.sign(g);
  }
}

export type LeafVertex = {
  p: V3;
  /** 受光用的朝向。整团叶子像一个软球那样受光，所以不是叶片自己的朝向 */ n: V3;
  ink: T.Color;
  /**
   * 离叶子中线多远：0 在中间，1 在叶边。只有积雪看它：越大越难积上，叶边就留一道绿。
   * 不写的按 t 猜：t 一直是 0 的是果子、花心这种圆东西，只白个顶
   */
  side?: number;
};
/** 花瓣、麦粒写在 LeafVertex.side 里：只有朝天的那一点积雪，自己的颜色还在。照叶子那样积，就只剩一圈描边了 */
export const BLOOM = 1.9;
/**
 * 秋天怎么过，加在 luck 上（每种占 2）：不加就是普通叶子，会变色；
 * KEEPS 常青，FALLS 是开在枝上的花，秋意深了就谢，TURNS 是满树的花云，谢了以后那里长的是叶子，跟着变色，
 * SOD 是草，和地上的草一起枯黄，不像树叶那样转红
 */
export const KEEPS = 2,
  FALLS = 4,
  TURNS = 6,
  SOD = 8;
/**
 * 这一块的绿叶是不是常青：看所有绿叶平均偏不偏青，亮的叶子说了算。
 * 整块一起定，不一片片地看：一棵树上暗处的叶子总比亮处偏青，分开看就会上半截变黄、下半截还绿
 */
const keeps = (l: Leafy) => {
  let all = 0,
    blue = 0;
  for (let i = 0, k = 1; i < l.ink.length; i += 3, k += 3) {
    const [r, g, b] = [l.ink[i], l.ink[i + 1], l.ink[i + 2]];
    if (l.tip[k] < -0.5 || l.tip[k] >= KEEPS || g - r < 0.03 || b > g) continue;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    all += luma;
    blue += luma * (b / g - 0.51 + 0.5 * Math.min(luma, 0.4));
  }
  return blue > all * 0.012;
};
/**
 * 每个点接得住多少雪，0 到 1：从正上方往下看，被上面的叶子盖着、离得越远就越少；叶面竖着的托不住；
 * 越靠近整棵的底下也越少。所以一层叶子托着一层雪，压在里面的、底下的还是绿的
 */
const catches = ({ pos, nor, idx }: Leafy) => {
  const n = pos.length / 3;
  let [x0, y0, z0, x1, y1, z1] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i += 3) {
    x0 = Math.min(x0, pos[i]);
    x1 = Math.max(x1, pos[i]);
    y0 = Math.min(y0, pos[i + 1]);
    y1 = Math.max(y1, pos[i + 1]);
    z0 = Math.min(z0, pos[i + 2]);
    z1 = Math.max(z1, pos[i + 2]);
  }
  /* 从上往下看，每一格里最高的有多高。造一棵树就要算一遍，所以写得直白，不用数组 */
  const tall = y1 - y0,
    cell = Math.min(0.05, Math.max(0.006, Math.max(x1 - x0, z1 - z0) / 72)),
    per = 1 / cell,
    wide = Math.ceil((x1 - x0) * per) + 3,
    top = new Float32Array(wide * (Math.ceil((z1 - z0) * per) + 3)).fill(-1e9),
    raise = (k: number, y: number) => {
      if (y > top[k]) top[k] = y;
    },
    mark = (x: number, y: number, z: number) => {
      const k = Math.floor((z - z0) * per + 0.5) * wide + Math.floor((x - x0) * per + 0.5);
      raise(k, y);
      raise(k + 1, y);
      raise(k + wide, y);
      raise(k + wide + 1, y);
    },
    /* 叶面自己朝哪。受光用的朝向是整团的，看不出一片叶子是平着还是竖着 */
    face = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i += 3) mark(pos[i], pos[i + 1], pos[i + 2]);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3,
      ax = pos[b] - pos[a],
      ay = pos[b + 1] - pos[a + 1],
      az = pos[b + 2] - pos[a + 2],
      bx = pos[c] - pos[a],
      by = pos[c + 1] - pos[a + 1],
      bz = pos[c + 2] - pos[a + 2],
      nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    for (let q = 0; q < 3; q++) {
      const k = q ? (q > 1 ? c : b) : a;
      face[k] += nx;
      face[k + 1] += ny;
      face[k + 2] += nz;
    }
    /* 大面片中间也要有数，不然会漏雪。小的三个角就够了 */
    const parts = Math.min(
      6,
      Math.ceil(Math.max(Math.abs(ax), Math.abs(az), Math.abs(bx), Math.abs(bz)) * per * 0.5),
    );
    for (let u = 0; u <= parts; u++)
      for (let v = 0; u + v <= parts; v++) {
        if (parts < 2) break;
        const [s, t] = [u / parts, v / parts];
        mark(pos[a] + ax * s + bx * t, pos[a + 1] + ay * s + by * t, pos[a + 2] + az * s + bz * t);
      }
  }
  /* 自己这一片往上斜着的那一截也在旁边几格里，要让过去 */
  const near = cell * 3.6,
    far = near + Math.min(0.44, 0.03 + tall * 0.2),
    grown = smooth(0.15, 0.5, tall),
    /* 从面上往外挪一点再问：一簇叶子摊开像朵花，花心不该被自己的花瓣挡住 */
    step = Math.min(0.055, tall * 0.05),
    out = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    const y = pos[o + 1] + nor[o + 1] * step,
      u = (Math.min(x1, Math.max(x0, pos[o] + nor[o] * step)) - x0) * per + 0.5,
      w = (Math.min(z1, Math.max(z0, pos[o + 2] + nor[o + 2] * step)) - z0) * per + 0.5,
      k = Math.floor(w) * wide + Math.floor(u),
      s = u - Math.floor(u),
      t = w - Math.floor(w),
      /* 四格之间匀着取，雪边才不会跟着格子走 */
      cover =
        (smooth(near, far, top[k] - y) * (1 - s) + smooth(near, far, top[k + 1] - y) * s) * (1 - t) +
        (smooth(near, far, top[k + wide] - y) * (1 - s) + smooth(near, far, top[k + wide + 1] - y) * s) * t,
      flat = Math.abs(face[o + 1]) / (Math.sqrt(face[o] ** 2 + face[o + 1] ** 2 + face[o + 2] ** 2) + 1e-12),
      high = tall > 0 ? (pos[o + 1] - y0) / tall : 1;
    out[i] =
      (0.2 + 0.8 * smooth(0.12, 0.55, flat)) *
      (1 - cover) *
      (1 - 0.34 * grown * (1 - smooth(0.08, 0.72, high)));
  }
  return out;
};
/** 软的东西：叶子。每一片都挂在一个“簇心”上，风来了整簇一起晃，叶尖再抖一抖 */
export class Leafy extends Pieced {
  /** 长在屋里的（温室）：雪落不到，也没有风 */ indoors = false;
  /** 秋天变不变色：true 一定变（白桦、柳树），false 一定不变（松树、柠檬）。不写就看颜色，见 keeps */ turns?: boolean;
  readonly seams = new Seams();
  readonly nor: number[] = [];
  readonly ink: number[] = [];
  readonly hub: number[] = [];
  readonly tip: number[] = [];
  readonly idx: number[] = [];
  /** hub 是簇心，w 是这一簇晃多少（0 不动，1 随意晃），t 是离叶根多远（0 到 1），luck 错开节奏，0 到 1；布写成 -1 减它，花另加 FALLS 或 TURNS */
  put(v: LeafVertex, hub: V3, w: number, t: number, luck: number) {
    const k = this.pos.length / 3;
    this.pos.push(v.p[0], v.p[1], v.p[2]);
    this.nor.push(v.n[0], v.n[1], v.n[2]);
    this.ink.push(v.ink.r, v.ink.g, v.ink.b);
    this.hub.push(hub[0], hub[1], hub[2], w);
    this.tip.push(t, luck, Math.abs(v.side ?? 1.9 - 1.4 * Math.min(1, t * 4)));
    return k;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  add(o: Leafy, m?: T.Matrix4) {
    const k = this.pos.length / 3;
    this.join(o);
    this.seams.add(o.seams, k, m);
    carry(o.pos, this.pos, m);
    face(o.nor, this.nor, m);
    carry(o.hub, this.hub, m, 4);
    pour(o.ink, this.ink);
    pour(o.tip, this.tip);
    for (const n of o.idx) this.idx.push(n + k);
    return this;
  }
  get empty() {
    return !this.idx.length;
  }
  /** solid 是同一块里硬的那一份：花挨着它，就长在它上面 */
  geometry(panes = 0, solid?: Solid) {
    const g = new T.BufferGeometry(),
      f = (a: number[], n: number) => new T.Float32BufferAttribute(a, n);
    g.setAttribute("position", f(this.pos, 3));
    g.setAttribute("normal", f(this.nor, 3));
    g.setAttribute("color", f(this.ink, 3));
    g.setAttribute("aHub", f(this.hub, 4));
    const hush = new Uint8Array(this.pos.length / 3);
    const up = joined(this);
    g.setAttribute("aHold", moor(this, solid, hush, up));
    const stay = (this.turns === undefined ? keeps(this) : !this.turns) ? KEEPS : 0,
      open = this.indoors ? new Float32Array(this.pos.length / 3) : catches(this),
      tip = new Float32Array(open.length * 4);
    for (let i = 0, k = 0, o = 0; i < open.length; i++, k += 3, o += 4) {
      const luck = this.tip[k + 1];
      tip[o] = this.tip[k];
      tip[o + 1] = luck > -0.5 && luck < KEEPS ? luck + stay : luck;
      tip[o + 2] = this.tip[k + 2] + hush[i] * 4;
      /* 整数位要留给成片用的那个数，所以一丝不到 1 */
      tip[o + 3] = Math.min(open[i], 0.9999);
    }
    massed(this, up, tip);
    g.setAttribute("aTip", new T.BufferAttribute(tip, 4));
    this.seams.dress(g, open.length, panes);
    g.setIndex(this.idx);
    return this.sign(g);
  }
}

/** 一件东西的一块：硬的和软的各一份，没有就空着 */
export type Lump = { solid: Solid; leafy: Leafy };
export const lump = (): Lump => ({ solid: new Solid(), leafy: new Leafy() });

/** 站在 p、绕竖轴转 yaw、放大 s 的矩阵 */
export const place = (p: V3, yaw = 0, s: number | V3 = 1, pitch = 0, roll = 0) =>
  new T.Matrix4().compose(
    new T.Vector3(...p),
    new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, "YXZ")),
    typeof s === "number" ? new T.Vector3(s, s, s) : new T.Vector3(...s),
  );
/** 同一个种子出来的一串随机数：r() 是下一个，r.at(n) 是第 n 个 */
export const dice = (seed: number) => {
  let n = 0;
  const at = (k: number) => {
    let h = Math.imul(k + 1, 374761393) ^ Math.imul(seed + 7, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return Object.assign(() => at(n++), {
    at,
    /** a 到 b 之间 */ of: (a: number, b: number) => a + (b - a) * at(n++),
    /** 挑一个 */ pick: <V>(l: readonly V[]) => l[Math.floor(at(n++) * l.length)],
  });
};
export type Dice = ReturnType<typeof dice>;
/** 圆木、树枝、绳子上色时用的朝向：只留四成。上下的深浅画足了，再细的一根都像塑料管 */
export const calm = (n: T.Vector3) => n.clone().multiplyScalar(0.4);
/** 颜色混一混，亮一点或暗一点 */
export const ink = (c: T.ColorRepresentation) => new T.Color(c);
/** 看上去多亮，0 到 1 */
export const bright = (c: T.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
export const blend = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
