import * as T from "three";
import type { LandSet } from "./params";
import { PLOT } from "./plot";
import { shared } from "./material/shared";

const UP = new T.Vector3(0, 1, 0),
  V = new T.Vector3(),
  TURN = new T.Quaternion();
const HALF = { w: PLOT.width / 2, d: PLOT.depth / 2 };

/** 大草地的坡 */
export type Hills = {
  height(x: number, z: number): number;
  rest(x: number, z: number): number;
  slope(x: number, z: number): [number, number];
  readonly reach: number;
};
/** 地块的形状：中间平，到边上弯下去成一段缓坡，四角在俯看时也是圆的。着色器里同样的算法在 material/glsl-land.ts */
export class Land {
  s: LandSet = { bevel: 0, depth: 0, corner: 0 };
  /** 铺成大草地时：四边不再弯下去，地面高低由外面的坡说了算 */
  private hills?: Hills;
  /** quiet：只拿来算高低，不告诉着色器。换景之前先摆东西时用 */
  constructor(private quiet = false) {}
  set(s: LandSet, hills = this.hills) {
    this.s = { ...s };
    this.wide = hills;
  }
  get wide() {
    return this.hills;
  }
  set wide(h: Hills | undefined) {
    this.hills = h;
    if (this.quiet) return;
    shared.uLand.value.set(HALF.w, HALF.d, this.r, this.s.bevel);
    shared.uLandDepth.value = this.s.bevel > 0.004 && !h ? this.s.depth : 0;
    shared.uLandWide.value = h ? 1 : 0;
    shared.uLandPull.value = this.pull;
  }
  private get r() {
    return this.wide ? 0 : Math.min(HALF.d - 0.01, Math.max(this.s.corner, this.flat ? 0 : this.s.bevel));
  }
  get flat() {
    return this.s.depth < 1e-4 || this.s.bevel < 0.004;
  }
  /**
   * 又窄又高的坡，颜料按俯看的位置铺会拉成一道道竖条：查颜料时越往坡下越往里挪，挪这么多米就不拉了。
   * 平缓的坡用不着，是 0。侧面从这里接着往下铺
   */
  get pull() {
    const { bevel, depth } = this.s;
    return this.flat || this.wide ? 0 : Math.max(0, Math.hypot(bevel, depth) * 1.08 - bevel * 1.35);
  }
  /** 离外沿还有多远，往里为正 */
  inside(x: number, z: number) {
    if (this.wide) return this.wide.reach - 1.5 - Math.hypot(x, z);
    const r = this.r,
      a = Math.abs(x) - (HALF.w - r),
      b = Math.abs(z) - (HALF.d - r);
    return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
  }
  /** 地面有多高（中间是 0，坡上是负的） */
  height(x: number, z: number) {
    if (this.wide) return this.wide.height(x, z);
    if (this.flat) return 0;
    const t = Math.min(1, Math.max(0, 1 - this.inside(x, z) / this.s.bevel));
    return -this.s.depth * (1 - Math.cos((t * Math.PI) / 2));
  }
  /** 草坡铺开以后的高低。摆上去的东西用它，不然刚切到草坡时会按平地摆 */
  rest(x: number, z: number) {
    return this.wide ? this.wide.rest(x, z) : this.height(x, z);
  }
  /** 坡往哪边斜、多陡：水平分量指向下坡 */
  slope(x: number, z: number): [number, number] {
    if (this.wide) return this.wide.slope(x, z);
    if (this.flat || this.inside(x, z) > this.s.bevel) return [0, 0];
    const e = 0.004,
      k = 1 / (2 * e);
    return [
      (this.height(x - e, z) - this.height(x + e, z)) * k,
      (this.height(x, z - e) - this.height(x, z + e)) * k,
    ];
  }
  /** 沿口那里往下斜多陡，弧度。侧面从这个角度接着往下弯，顶面和侧面才是一条线 */
  get brow() {
    return this.flat || this.wide ? 0 : Math.atan((this.s.depth * Math.PI) / 2 / this.s.bevel);
  }
  /** 四条直边、四个圆角，挨着的八段各有多长 */
  private get legs() {
    const r = this.r,
      w = HALF.w - r,
      d = HALF.d - r,
      q = (Math.PI / 2) * r;
    return [2 * w, q, 2 * d, q, 2 * w, q, 2 * d, q];
  }
  /** 第 k 段走到几成：位置和朝外的方向 */
  private onLeg(k: number, f: number) {
    const r = this.r,
      w = HALF.w - r,
      d = HALF.d - r,
      arc = (cx: number, cz: number, a0: number) => {
        const a = a0 - (f * Math.PI) / 2;
        return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) };
      };
    switch (k) {
      case 0:
        return { x: -w + 2 * w * f, z: HALF.d, nx: 0, nz: 1 };
      case 1:
        return arc(w, d, Math.PI / 2);
      case 2:
        return { x: HALF.w, z: d - 2 * d * f, nx: 1, nz: 0 };
      case 3:
        return arc(w, -d, 0);
      case 4:
        return { x: w - 2 * w * f, z: -HALF.d, nx: 0, nz: -1 };
      case 5:
        return arc(-w, -d, -Math.PI / 2);
      case 6:
        return { x: -HALF.w, z: -d + 2 * d * f, nx: -1, nz: 0 };
      default:
        return arc(-w, d, Math.PI);
    }
  }
  /** 沿外沿走一圈，t 从 0 到 1：位置和朝外的方向 */
  rim(t: number) {
    const L = this.legs;
    let s = (((t % 1) + 1) % 1) * this.around,
      k = 0;
    while (k < 7 && s > L[k]) s -= L[k++];
    return this.onLeg(k, L[k] > 1e-9 ? s / L[k] : 0);
  }
  /**
   * 沿外沿走一圈的落脚点：直边上稀，拐角上密，拐角才是圆的。地面的边和侧面踩在同一串点上，中间不会裂开。
   * 一共几个点是不变的，圆角、边坡怎么调都能一个对一个地挪过去。没有圆角时，拐角上那几个点叠在一起，只有朝向在转
   */
  steps() {
    const L = this.legs,
      sum = this.around;
    let gone = 0;
    return L.flatMap((l, k) => {
      const n = k % 2 ? 18 : k % 4 ? 32 : 46,
        from = gone;
      gone += l;
      return Array.from({ length: n }, (_, j) => ({
        ...this.onLeg(k, j / n),
        t: (from + (l * j) / n) / sum,
      }));
    });
  }
  get around() {
    return this.legs.reduce((a, b) => a + b);
  }
  /** 地面的网格：中间稀、坡上密。贴图坐标仍按俯看的位置，颜料不会被拉歪 */
  geometry() {
    const rings: number[] = this.flat ? [1] : Array.from({ length: 17 }, (_, i) => (i / 16) ** 0.9),
      round = this.steps(),
      n = round.length,
      pos: number[] = [],
      nor: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      /* steep 是这里往外斜多陡 */
      put = (x: number, z: number, nx = 0, nz = 0, steep = 0) => {
        const l = Math.hypot(steep, 1);
        pos.push(x, this.wide ? 0 : this.height(x, z), z);
        nor.push((nx * steep) / l, 1 / l, (nz * steep) / l);
        uv.push(x / (HALF.w * 2) + 0.5, 0.5 - z / (HALF.d * 2));
      };
    put(0, 0);
    for (const g of rings)
      for (const p of round) {
        const inn = Math.min(this.flat ? 0 : this.s.bevel * (1 - g), HALF.d - 0.02);
        put(
          p.x - p.nx * inn,
          p.z - p.nz * inn,
          p.nx,
          p.nz,
          Math.tan(this.brow) * Math.sin((g * Math.PI) / 2),
        );
      }
    for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
    for (let g = 0; g + 1 < rings.length; g++)
      for (let i = 0; i < n; i++) {
        const a = 1 + g * n + i,
          b = 1 + g * n + ((i + 1) % n),
          c = a + n,
          e = b + n;
        idx.push(a, c, b, b, c, e);
      }
    const o = new T.BufferGeometry();
    o.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    o.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    o.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    o.setIndex(idx);
    return o;
  }
  /** 让一排实例落到坡上 */
  seat(mesh: T.InstancedMesh, lean = 0.75, shade = 0.2) {
    const m = mesh.instanceMatrix.array as Float32Array,
      c = mesh.instanceColor!,
      f = mesh.geometry.getAttribute("aFlatInk");
    for (let k = 0; k < mesh.count; k++)
      this.seatOne(m, c.array as Float32Array, f?.array as Float32Array | undefined, k, lean, shade);
    mesh.instanceMatrix.needsUpdate = c.needsUpdate = true;
    if (f) f.needsUpdate = true;
  }
  /** 第 k 个实例落到坡上：往下挪、顺坡往外倾，越往坡下颜色越沉；落在圆角外面的收掉 */
  seatOne(
    m: Float32Array,
    c: Float32Array,
    f: Float32Array | undefined,
    k: number,
    lean = 0.75,
    shade = 0.2,
  ) {
    if (this.wide) return;
    const o = k * 16,
      x = m[o + 12],
      z = m[o + 14],
      d = this.inside(x, z);
    if (d < -0.002) {
      m.fill(0, o, o + 12);
      return;
    }
    if (this.flat || d > this.s.bevel) return;
    const [sx, sz] = this.slope(x, z);
    m[o + 13] += this.height(x, z);
    TURN.setFromUnitVectors(UP, V.set(sx * lean, 1, sz * lean).normalize());
    for (let j = o; j < o + 12; j += 4) V.fromArray(m, j).applyQuaternion(TURN).toArray(m, j);
    const dim = 1 - shade * (1 - d / this.s.bevel) ** 1.6,
      cold = 1 - dim;
    for (const l of [c, f])
      if (l) {
        l[k * 3] *= dim * (1 - cold * 0.22);
        l[k * 3 + 1] *= dim;
        l[k * 3 + 2] *= dim * (1 + cold * 0.12);
      }
  }
}
