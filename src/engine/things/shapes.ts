import * as T from "three";
import { drain } from "../motion/slices";
import type { Lump } from "../kit/clay";
import type { Detail, Piece } from "./types";

/** 一种零件的一级网格：硬的一份、软的一份 */
export type Shape = {
  solid?: T.BufferGeometry;
  leafy?: T.BufferGeometry;
  /** 会不会转，转的要用另一种材质 */ spins: boolean;
  /** 见 Piece.lawn */ lawn: boolean;
  /** 见 Piece.paint */ paint: boolean;
  /** 见 Piece.alone */ alone: boolean;
  /** 第几级 */ level: Detail;
  /** 台上没有哪一件在用它，显卡那边地方不够时可以先腾出来，见 crowd.ts */ idle?: boolean;
};
let born = 0;
/** 一种零件：三级网格，用到哪级才造哪级 */
export class Kind {
  readonly levels: (Shape | undefined)[] = [];
  /** 半径，和从原点算起最远伸到哪，米。照远处那一级量 */
  size = 0.01;
  reach = 0.01;
  /** 换粗一级要早多少。一棵树上几百片叶子，十几米外少几个面看不出来，省得却多；石头的浅边远处还看得见，不提早 */
  thrift = 1;
  /** 埋在土里的那一头，最外面的一圈点。不往土里埋的就是空的 */ sole: T.Vector3[] = [];
  /** 场上有几块在用它 */ users = 0;
  /** 三级一共多少个点 */ points = 0;
  /** 第几种。在场上的时候不会变 */ readonly no = ++born;
  /** 造到一半的几级。换了谁来要，都接着往下造，不从头来 */
  readonly doing: (Generator<void, Lump> | undefined)[] = [];
  constructor(readonly piece: Piece) {}
  /** 有现成的就用这一级，没有就先借旁边的一级顶着。有细的先借细的，凑近、走远时才不会忽然糊一下 */
  near(d: Detail) {
    const l = this.levels;
    return l[d] ?? (d === 1 ? (l[0] ?? l[2]) : (l[1] ?? l[2 - d]));
  }
}
/** 没人用的网格最多留多少个点（约 60 字节一个），超过就从最早没人用的开始扔 */
const SPARE = 400_000,
  /** 远处那一级还有这么多个叶子面的，算枝叶茂盛 */ LUSH = 250;

/**
 * 所有零件的网格，场上的和光标上拿着的共用一份。
 * 造一个网格要几毫秒，一栋房子要造几十个，所以不急的先排队（Queue），每帧只造一点。
 */
export class Shapes {
  private kinds = new Map<string, Kind>();
  private idle = new Set<Kind>();
  private spare = 0;

  of(piece: Piece) {
    let k = this.kinds.get(piece.key);
    if (!k) {
      this.kinds.set(piece.key, (k = new Kind(piece)));
      this.idle.add(k);
    }
    return k;
  }
  /** 现在就要 */
  make(k: Kind, d: Detail) {
    if (!k.levels[d]) drain(this.craft(k, d));
    return k.levels[d]!;
  }
  /** 同一样东西的这一级，上回最长的一段花了多少毫秒。名字竖线前面的是哪一样 */
  private costs = new Map<string, number>();
  private costOf = (k: Kind, d: Detail) => k.piece.key.split("|", 1)[0] + d;
  guess(k: Kind, d: Detail) {
    return this.costs.get(this.costOf(k, d)) ?? 0;
  }
  /** 造一级，做一段歇一下 */
  *craft(k: Kind, d: Detail): Generator<void, void> {
    const { piece } = k,
      steps = (k.doing[d] ??= piece.craft?.(d) ?? once(() => piece.make(d)));
    let most = 0;
    while (!k.levels[d]) {
      const from = performance.now(),
        q = steps.next();
      most = Math.max(most, performance.now() - from);
      if (q.done) {
        k.doing[d] = undefined;
        k.levels[d] = this.build(k, d, q.value);
        this.costs.set(this.costOf(k, d), most);
      } else yield;
    }
  }
  /** 场上多了一块、少了一块 */
  take(k: Kind) {
    if (k.users++) return;
    if (this.idle.delete(k)) this.spare -= k.points;
    for (const s of k.levels) if (s) s.idle = false;
  }
  leave(k: Kind) {
    if (--k.users) return;
    this.idle.add(k);
    this.spare += k.points;
    for (const s of k.levels) if (s) s.idle = true;
  }
  /**
   * 扔掉太久没人用的。拖着画一笔，每一步都会有几块换样子，不扔就越积越多。
   * 从草坡换回小块，一下子要扔几百份，一口气扔完画面要停六七十毫秒：到点就停，返回还有没有要扔的
   */
  tidy(until = Infinity) {
    for (const k of this.idle) {
      if (this.spare <= SPARE) return false;
      if (performance.now() >= until) return true;
      this.idle.delete(k);
      this.spare -= k.points;
      this.kinds.delete(k.piece.key);
      for (const s of k.levels) {
        s?.solid?.dispose();
        s?.leafy?.dispose();
      }
    }
    return false;
  }
  private build(k: Kind, d: Detail, { solid, leafy }: Lump): Shape {
    const { piece } = k,
      s: Shape = {
        solid: solid.empty ? undefined : solid.geometry(),
        leafy: leafy.empty ? undefined : leafy.geometry(solid.seams.panes.length, solid),
        spins: !!piece.spin,
        lawn: !!piece.lawn,
        paint: !!piece.paint,
        alone: !!piece.alone && leafy.empty && !solid.empty,
        level: d,
        idle: this.idle.has(k),
      };
    for (const g of [s.solid, s.leafy]) {
      if (!g) continue;
      k.points += g.attributes.position.count;
      if (this.idle.has(k)) this.spare += g.attributes.position.count;
      if (d !== 2) continue;
      if (g === s.leafy && g.index!.count > LUSH * 3) k.thrift = 1.35;
      g.computeBoundingSphere();
      const { radius, center } = g.boundingSphere!;
      k.size = Math.max(k.size, radius + center.length() * 0.5);
      k.reach = Math.max(k.reach, radius + center.length());
    }
    if (d === 2 && s.solid) k.sole = soleOf(s.solid);
    if (piece.spin && s.solid)
      s.solid.setAttribute(
        "aSpin",
        new T.Float32BufferAttribute(new Float32Array(solid.pos.length / 3).fill(piece.spin), 1),
      );
    return s;
  }
}
/** 最底下的那些点里，十二个方向上各自最远的一个 */
const soleOf = (g: T.BufferGeometry) => {
  const { position } = g.attributes,
    low = Array.from({ length: position.count }, (_, i) => position.getY(i)).reduce(
      (a, b) => Math.min(a, b),
      0,
    ),
    far: T.Vector3[] = [];
  if (low > -0.005) return far;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > low * 0.75) continue;
    const p = new T.Vector3().fromBufferAttribute(position, i),
      k = Math.floor((Math.atan2(p.z, p.x) / (2 * Math.PI) + 0.5) * 11.99);
    if (!far[k] || Math.hypot(p.x, p.z) > Math.hypot(far[k].x, far[k].z)) far[k] = p;
  }
  return far.filter(Boolean);
};
const once = function* (f: () => Lump): Generator<void, Lump> {
  return f();
};
/** 全场一份 */
export const shapes = new Shapes();

/** 等着造的网格，先来先造 */
export class Queue {
  private todo = new Map<Kind, Set<Detail>>();
  add(k: Kind, d: Detail) {
    const l = this.todo.get(k);
    if (l) l.add(d);
    else this.todo.set(k, new Set([d]));
  }
  get waiting() {
    return this.todo.size > 0;
  }
  /** 从队头开始造，到点就停，至少造一段 */
  work(until: number) {
    let did = false;
    for (const [k, l] of this.todo) {
      /* 排队的时候东西已经拿走了，就不造了 */
      if (k.users)
        for (const d of l) {
          const steps = shapes.craft(k, d);
          do {
            if (did && performance.now() >= until) return;
            did = true;
          } while (!steps.next().done);
          l.delete(d);
        }
      this.todo.delete(k);
    }
  }
}
