import * as T from "three";
import { OUTLINES } from "../../kit/leaves";
import type { Kind } from "./sow";

/**
 * 小草的网格：一丛有几片叶子就放几片，每片只记“沿长走到几成、离中线多远”。
 * 叶子朝哪、多长、怎么弯，由每一丛自己的随机数在着色器里现算（material/glsl-herb.ts），
 * 所以一种小草只有一份网格，却没有两丛一样的。
 *   position  x 沿长几成，y 离中线多远（占最宽处几成），z 花心那个小包有多鼓
 *   aTo       退到下一级时该站在哪。走到头就和下一级的轮廓重合，换过去看不出来
 *   aPart     x 第几片，y 是什么（0 叶子，1 花茎，2 花瓣，3 花心），z 第几圈加上两倍的第几级，w 哪一枝花
 */
type Row = [t: number, w: number, to?: [t: number, w: number]];
const spoon = OUTLINES.spoon,
  /** 立着的宽叶：根上细长一截，往上才鼓起来，肩膀圆 */
  paddle = (t: number) =>
    t < 0.61
      ? 0.1 + 0.9 * Math.sin((t / 0.61) * 1.5708) ** 1.2
      : Math.sqrt(Math.max(0, 1 - ((t - 0.61) / 0.39) ** 2)),
  /** 圆头要圆：靠叶尖的地方点要密 */
  fine = (n: number, outline = spoon): Row[] =>
    Array.from({ length: n - 1 }, (_, i) => {
      const t = 1 - (1 - (i + 1) / n) ** 1.75;
      return [t, outline(t)];
    }),
  /**
   * 粗的几级，胖瘦照着细的凑。最远的一级头也要圆：它长在石脚、岸边，镜头多半就站在六米上下。
   * 第三个数是退到下一级时站到哪，不写就落在下一级的轮廓上
   */
  MID: Row[] = [
    [0.24, 0.5],
    [0.6, 1.0],
    [0.84, 0.86],
    [0.96, 0.48],
  ],
  LOW: Row[] = [
    [0.4, 0.88],
    [0.8, 0.98, [0.86, 0.9]],
    [0.98, 0.36, [1, 0]],
  ],
  /** 宽叶窄长，要三排点加一个叶尖才圆；就是上一级去掉最底下那一排 */
  FAR_BROAD: Row[] = [
    [0.6, 1.0],
    [0.84, 0.86],
    [0.96, 0.48],
  ],
  /** 圆叶、花瓣宽，两排点加一个叶尖就圆了 */
  FAR_ROUND: Row[] = [
    [0.4, 0.88],
    [0.86, 0.9],
  ];
/** 这几排连起来，走到 t 那么远有多宽 */
const wideAt = (rows: Row[], t: number) => {
  let [a, u] = [0, 0];
  for (const [b, v] of rows) {
    if (t <= b) return u + ((v - u) * (t - a)) / (b - a);
    [a, u] = [b, v];
  }
  return u;
};
class Sheet {
  pos: number[] = [];
  to: number[] = [];
  part: number[] = [];
  idx: number[] = [];
  constructor(private level: number) {}
  put(p: number[], to: number[], [k, what, ring, flower]: number[]) {
    this.pos.push(...p);
    this.to.push(...to);
    this.part.push(k, what, ring + this.level * 2, flower);
    return this.pos.length / 3 - 1;
  }
  /**
   * 一片叶子，两列点。中间不用再垫一列：叶面兜起来的样子由朝向给（glsl-herb.ts），剪影一样，面省一半。
   * tip 是叶尖再补一个点，头才圆；没有的留一条短边，也是钝的。blunt 是下一级没有叶尖
   */
  leaf(rows: Row[], tip: boolean, next: Row[] | undefined, part: number[], blunt = false) {
    const last = next?.[next.length - 1][0] ?? 1,
      at = ([t, w, to]: Row, side: number) => {
        const far = Math.min(t, last),
          [u, v] = !next ? [t, w] : (to ?? [far, wideAt(next, far)]);
        return this.put([t, side * w, 1], [u, side * v, 1], part);
      };
    let was = [this.put([0, 0, 1], [0, 0, 1], part)];
    for (const r of rows) {
      const row = [at(r, -1), at(r, 1)];
      if (was.length < 2) this.idx.push(was[0], row[1], row[0]);
      else this.idx.push(was[0], was[1], row[0], was[1], row[1], row[0]);
      was = row;
    }
    if (tip) this.idx.push(was[0], was[1], this.put([1, 0, 1], [blunt ? last : 1, 0, 1], part));
  }
  /** 花茎：窄窄的一条 */
  stem(rows: number, flower: number) {
    let was: number[] | undefined;
    for (let i = 0; i <= rows; i++) {
      const row = [-1, 1].map((q) => this.put([i / rows, q, 1], [i / rows, q, 1], [0, 1, 0, flower]));
      if (was) this.idx.push(was[0], was[1], row[0], was[1], row[1], row[0]);
      was = row;
    }
  }
  /** 花心：一个矮矮的小包 */
  heart(n: number, flower: number) {
    const top = this.put([0, 0, 1], [0, 0, 1], [0, 3, 0, flower]),
      ring = Array.from({ length: n }, (_, k) => {
        const p = [Math.cos((k / n) * 6.2832), Math.sin((k / n) * 6.2832), 0];
        return this.put(p, p, [0, 3, 0, flower]);
      });
    ring.forEach((a, k) => this.idx.push(top, ring[(k + 1) % n], a));
  }
  done() {
    const g = new T.InstancedBufferGeometry(),
      set = (name: string, a: number[], n: number) =>
        g.setAttribute(name, new T.Float32BufferAttribute(a, n));
    set("position", this.pos, 3);
    set("aTo", this.to, 3);
    set("aPart", this.part, 4);
    g.setIndex(this.idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    return g;
  }
}
/** 每种有几片叶子：里外各几片。glsl-herb.ts 里按同样的数排 */
export const LEAVES: Record<Kind, [outer: number, inner: number]> = { 0: [5, 0], 1: [6, 3], 2: [5, 3] };
/** 带花的最多开几朵 */
export const BLOOMS = 3;
/** 三级：凑近看，几步外，远处 */
export const herbGeometry = (kind: Kind, level: 0 | 1 | 2) => {
  const s = new Sheet(level),
    rows = kind ? [fine(5), LOW, FAR_ROUND] : [fine(7, paddle), MID, FAR_BROAD],
    /** 只有几步外的圆叶、花瓣留一条短边 */
    tip = (round: boolean) => level !== 1 || !round,
    blunt = (round: boolean) => level === 0 && round,
    [outer, inner] = LEAVES[kind];
  for (let k = 0; k < outer + inner; k++)
    s.leaf(
      rows[level],
      tip(!!kind),
      rows[level + 1],
      [k < outer ? k : k - outer, 0, +(k >= outer), 0],
      blunt(!!kind),
    );
  if (kind === 2)
    for (let f = 0; f < BLOOMS; f++) {
      if (level < 2) s.stem([4, 2][level], f);
      for (let k = 0; k < 5; k++)
        s.leaf(
          [fine(5), LOW, FAR_ROUND][level],
          tip(true),
          [LOW, FAR_ROUND][level],
          [k, 2, 0, f],
          blunt(true),
        );
      if (level < 2) s.heart([7, 5][level], f);
    }
  return s.done();
};
