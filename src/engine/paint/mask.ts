import { Passes, carry, measure, near, press } from "./passes";
import { toSegment, type Stroke, type Tool } from "./strokes";

/** 一块矩形里动过的范围，格子坐标，含两头 */
export type Dirty = { i0: number; j0: number; i1: number; j1: number };

const FAR = 99,
  /** 离笔边多远以外就不用管了（色场的距离单位，草和泥的碎边最多吃到这么远） */ REACH = 6;
/** 边缘柔和的几种 */
const SOFT = new Set<Tool>(["tall", "short", "light", "deep", "eraser"]);
/** 画满的一笔，边上这么宽的一圈是碎的 */
export const RIM = 1.5;
/** 画得稀的，越靠笔边越稀 */
export const feather = (far: number) => {
  const t = Math.min(1, Math.max(0, (far - 0.5) / 0.5));
  return 1 - t * t * (3 - 2 * t);
};
/**
 * 把一个量往 to 那里靠，笔力是 f：返回至少、至多该是多少。
 * 笔力满就正好是 to，没有笔力就随便；同一个地方来回画，结果还是一样。
 */
export const toward = (to: number, f: number) => [to * f, 1 - (1 - to) * f];
/** 笔边有多陡：一米折合多少色场的距离。细笔陡一点，中间才实 */
export const steep = (r: number) => Math.max(16, 3.2 / r);

/**
 * 连成一片的东西，笔都画在这几张图上：
 *   least、most  草皮的边界至少、至多在哪。刷草是取大、刷泥土是取小，一笔一笔叠下来，
 *                永远可以合并成一个上限和一个下限，所以底下那片草怎么换都不用重画
 *   thin、thick  画得稀的草：至少、至多有几成密
 *   height       草比原来高（正）还是矮（负），-1 到 1
 *   tone         颜色比原来浅（正）还是深（负），-1 到 1
 * 边缘齐整的一笔直接盖上去；带软硬和流量的，刷一遍加一点，见 passes.ts。
 */
export class Mask {
  readonly least: Float32Array;
  readonly most: Float32Array;
  readonly thin: Float32Array;
  readonly thick: Float32Array;
  /** 有没有画得稀的。没有就不用多问 */ sparse = false;
  readonly height: Float32Array;
  readonly tone: Float32Array;
  private passes?: Passes;
  /** 上次 clean 以后动过的格子 */
  readonly touched: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
    /** 一格多大，米。正中间是原点 */ readonly cell: number,
  ) {
    this.least = new Float32Array(w * h).fill(-FAR);
    this.most = new Float32Array(w * h).fill(FAR);
    this.thin = new Float32Array(w * h);
    this.thick = new Float32Array(w * h).fill(1);
    this.height = new Float32Array(w * h);
    this.tone = new Float32Array(w * h);
    this.touched = new Uint8Array(w * h);
  }
  x(i: number) {
    return (i + 0.5 - this.w / 2) * this.cell;
  }
  z(j: number) {
    return (j + 0.5 - this.h / 2) * this.cell;
  }
  /** 起笔 */
  begin() {
    this.passes?.begin();
  }
  /** 半径 out 以内的格子是哪些 */
  private around(a: [number, number], b: [number, number], out: number): Dirty | undefined {
    const { w, h, cell } = this,
      col = (x: number) => x / cell + w / 2 - 0.5,
      row = (z: number) => z / cell + h / 2 - 0.5,
      i0 = Math.max(0, Math.floor(col(Math.min(a[0], b[0]) - out))),
      i1 = Math.min(w - 1, Math.ceil(col(Math.max(a[0], b[0]) + out))),
      j0 = Math.max(0, Math.floor(row(Math.min(a[1], b[1]) - out))),
      j1 = Math.min(h - 1, Math.ceil(row(Math.max(a[1], b[1]) + out)));
    return i1 < i0 || j1 < j0 ? undefined : { i0, j0, i1, j1 };
  }
  /** 带软硬和流量的一段 */
  private brush(s: Stroke, a: [number, number], b: [number, number]) {
    const { tool, r } = s,
      { hard, flow, cap } = s.soft!,
      { w, touched } = this,
      paves = tool === "grass" || tool === "soil",
      step = Math.hypot(b[0] - a[0], b[1] - a[1]),
      passes = (this.passes ??= new Passes(w * this.h)),
      start = passes.walk(step),
      box = this.around(a, b, r),
      parts = paves
        ? [this.thin, this.thick]
        : tool === "eraser"
          ? [this.height, this.tone]
          : [tool === "tall" || tool === "short" ? this.height : this.tone];
    if (!box) return undefined;
    if (paves) this.sparse = true;
    for (let j = box.j0; j <= box.j1; j++)
      for (let i = box.i0; i <= box.i1; i++) {
        const d = measure(this.x(i), this.z(j), a, b);
        if (d > r) continue;
        const n = j * w + i,
          fresh = passes.visit(n, start + near.t * step, step, r, press(tool, hard, d / r)),
          k = flow * passes.best[n];
        parts.forEach((g, part) => {
          const from = passes.from[part];
          if (fresh) from[n] = g[n];
          const v = carry(tool, from[n], k, cap);
          if (Math.abs(v - g[n]) > 1e-3) touched[n] = 1;
          g[n] = v;
        });
      }
    return box;
  }
  /** 画一段。返回动了哪一块 */
  stamp(s: Stroke, a: [number, number], b: [number, number]): Dirty | undefined {
    const { tool, r, a: strong } = s,
      paves = tool === "grass" || tool === "soil",
      cover = paves && strong >= 1;
    if (!paves && !SOFT.has(tool)) return undefined;
    if (s.soft) return this.brush(s, a, b);
    const { w, least, most, touched } = this,
      k = steep(r),
      out = cover ? r + REACH / k : r,
      box = this.around(a, b, out);
    if (!box) return undefined;
    const { i0, i1, j0, j1 } = box;
    if (paves && !cover) this.sparse = true;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = toSegment(this.x(i), this.z(j), a, b);
        if (d > out) continue;
        const v = Math.min(REACH, (r - d) * k),
          n = j * w + i;
        if (cover && this.sparse && d < r - RIM / k && (this.thin[n] > 0 || this.thick[n] < 1)) {
          /* 画满的一笔盖在稀的上面：里面重新说了算，边上留一圈，接得自然 */
          this.thin[n] = 0;
          this.thick[n] = 1;
          touched[n] = 1;
        }
        if (!paves) {
          if (this.lean(tool, n, d / r, strong)) touched[n] = 1;
        } else if (!cover) {
          if (this.sift(tool === "grass", n, strong, feather(d / r))) touched[n] = 1;
        } else if (tool === "grass") {
          if (v <= least[n]) continue;
          least[n] = v;
          if (v > most[n]) most[n] = v;
          touched[n] = 1;
        } else {
          if (-v >= most[n]) continue;
          most[n] = -v;
          if (-v < least[n]) least[n] = -v;
          touched[n] = 1;
        }
      }
    return box;
  }
  /** 稀的草：刷草是把这里变成这么密，刷泥土是至多剩这么密。f 是笔力，中间 1，笔边 0 */
  private sift(grass: boolean, n: number, strong: number, f: number) {
    const { thin, thick } = this,
      lo = thin[n],
      hi = thick[n],
      [least, most] = grass ? toward(strong, f) : [0, 1 - strong * f];
    thin[n] = Math.min(most, Math.max(least, lo));
    thick[n] = Math.min(most, Math.max(least, hi));
    return Math.abs(thin[n] - lo) > 1e-4 || Math.abs(thick[n] - hi) > 1e-4;
  }
  /** 高矮和深浅：中间满，往笔边慢慢没有。返回这一格变了没有 */
  private lean(tool: Tool, n: number, far: number, strong: number) {
    const f = (1 - far * far) ** 1.5,
      [least, most] = toward(strong, f),
      put = (g: Float32Array, to: number) => {
        if (Math.abs(to - g[n]) < 0.004) return false;
        g[n] = to;
        return true;
      },
      into = (g: Float32Array, a: number, b: number) => put(g, Math.min(b, Math.max(a, g[n]))),
      { height, tone } = this;
    if (tool === "tall") return into(height, least, most);
    if (tool === "short") return into(height, -most, -least);
    if (tool === "light") return into(tone, least, most);
    if (tool === "deep") return into(tone, -most, -least);
    const left = 1 - f * strong,
      a = into(height, -left, left),
      b = into(tone, -left, left);
    return a || b;
  }
  copy() {
    const m = new Mask(this.w, this.h, this.cell);
    for (const k of ["least", "most", "thin", "thick", "height", "tone"] as const) m[k].set(this[k]);
    m.sparse = this.sparse;
    m.passes = this.passes?.copy();
    return m;
  }
  clean() {
    this.touched.fill(0);
  }
  /** 这一点落在哪四格之间，各占几成 */
  private weigh(x: number, z: number) {
    const { w, h, cell } = this,
      u = Math.min(w - 1.001, Math.max(0, x / cell + w / 2 - 0.5)),
      v = Math.min(h - 1.001, Math.max(0, z / cell + h / 2 - 0.5)),
      i = u | 0,
      j = v | 0,
      p = u - i,
      q = v - j,
      n = j * w + i;
    return { n, p, q };
  }
  private mix(g: ArrayLike<number>, { n, p, q }: { n: number; p: number; q: number }) {
    const { w } = this;
    return (g[n] * (1 - p) + g[n + 1] * p) * (1 - q) + (g[n + w] * (1 - p) + g[n + w + 1] * p) * q;
  }
  /** 原来离草皮边界 d 那么远的一点，画过以后离边界多远 */
  edgeAt(x: number, z: number, d: number) {
    const k = this.weigh(x, z);
    return Math.min(Math.max(d, this.mix(this.least, k)), this.mix(this.most, k));
  }
  /** 这一点至少、至多有几成密 */
  limitsAt(x: number, z: number): [number, number] {
    const k = this.weigh(x, z);
    return [this.mix(this.thin, k), this.mix(this.thick, k)];
  }
  heightAt(x: number, z: number) {
    return this.mix(this.height, this.weigh(x, z));
  }
  toneAt(x: number, z: number) {
    return this.mix(this.tone, this.weigh(x, z));
  }
  /** 上次 clean 以后，这一点会不会有变化 */
  wasTouched(x: number, z: number) {
    const { n } = this.weigh(x, z),
      { touched: t, w } = this;
    return !!(t[n] | t[n + 1] | t[n + w] | t[n + w + 1]);
  }
}

/** 把一笔从第 from 个点开始画上去 */
export const trace = (mask: Mask, s: Stroke, from = 0) => {
  if (!from) mask.begin();
  for (let i = from; i < s.points.length; i++) mask.stamp(s, s.points[Math.max(0, i - 1)], s.points[i]);
};
