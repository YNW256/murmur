import * as T from "three";
import type { Things } from "../things/things";
import type { Stage } from "../stage";
import type { Basin } from "./basin";
import { offscreen } from "../offscreen";

/** 离水线多远以内要知道，米 */
const REACH = 0.26,
  /** 一格多大，米；图最多多少格 */ CELL = 0.0085,
  MOST = 1024,
  /** 每帧最多用多少毫秒去切。切完才换上新图，切着的时候旧的还在 */ SLICE = 2.5;

/** 着色器里叫这几个名字 */
export const brimUniforms = () => ({
  uBrim: { value: null as T.Texture | null },
  /** 正晃着的船单独一层，每帧重画 */ uBrimLive: { value: null as T.Texture | null },
  /** xy 图的左上角在哪，zw 每米几张。zw 是 0 就是还没有 */ uBrimAt: { value: new T.Vector4() },
  uBrimOn: { value: 0 },
});
/**
 * 离水线多远：石头、船、桥桩、桨叶、苇秆、浮叶，都照它在水面高度上真正的那一圈轮廓量，带着棱角。
 * 返回 x 离轮廓几米，y 这一样东西的运气（一呼一吸各自错开），z 那一圈多大（1 是石头、船，苇叶只有一点点；
 * 负的是薄薄一片漂着的叶子，波从底下过得去），w 正晃着的船那一截船舷往下压得多快，在轮廓里头的是 -100
 */
export const brimGlsl = /* glsl */ `
uniform sampler2D uBrim, uBrimLive;
uniform vec4 uBrimAt;
uniform float uBrimOn; // 有没有正晃着的船
vec4 brimAt(vec2 p) {
  vec2 q = (p - uBrimAt.xy) * uBrimAt.zw;
  if (uBrimAt.z <= 0.0 || min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) <= 0.0) return vec4(1.0, 0.0, 1.0, 0.0);
  ivec2 i = ivec2(q * vec2(textureSize(uBrim, 0)));
  vec4 b = vec4(textureLod(uBrim, q, 0.0).r, texelFetch(uBrim, i, 0).gba);
  if (uBrimOn > 0.5) {
    float live = textureLod(uBrimLive, q, 0.0).r;
    if (live < b.x) b = vec4(live, texelFetch(uBrimLive, i, 0).gba);
  }
  return b;
}
float brimOnly(vec2 p) {
  vec2 q = (p - uBrimAt.xy) * uBrimAt.zw;
  if (uBrimAt.z <= 0.0 || min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) <= 0.0) return 1.0;
  float d = textureLod(uBrim, q, 0.0).r;
  return uBrimOn > 0.5 ? min(d, textureLod(uBrimLive, q, 0.0).r) : d;
}
`;

/** 一块东西在水面上切出来的轮廓：一段段的线，x、z、x、z 排成一串 */
type Cut = number[];
/** 每一段线所在的那一圈：多大（见 brimGlsl 的 z），正中在哪（x、z 排成一串） */
type Loops = { sizes: number[]; mids: number[] };
/** 要画的一块：轮廓、每一段所在的那一圈、运气；晃着的，(x, z) 那一截往下压得多快 */
type Rim = { cut: Cut; loops: Loops; luck: number; push?: (x: number, z: number) => number };
/** 船舷这会儿怎么动：乘在它自己的矩阵前面的那一下，和 (x, z) 那一截往下压得多快，米每秒 */
export type Rocking = { m: T.Matrix4; push: (x: number, z: number) => number };
type Bit = ReturnType<Things["about"]> extends Generator<infer B> ? B : never;
const V = new T.Vector3();
let heights = new Float32Array(4096);
/** 照着真正画出来的那级网格，在 level 高的地方切一刀 */
const slice = (g: T.BufferGeometry, m: T.Matrix4, level: number, out: Cut) => {
  const at = g.attributes.position,
    ix = g.index!.array,
    e = m.elements,
    n = at.count;
  if (heights.length < n) heights = new Float32Array(n * 2);
  const p = at.array as Float32Array;
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    const y = e[1] * p[o] + e[5] * p[o + 1] + e[9] * p[o + 2] + e[13] - level;
    heights[i] = y;
    if (y < low) low = y;
    if (y > high) high = y;
  }
  if (low > 0 || high <= 0) return;
  const cross = (a: number, b: number) => {
    const t = heights[a] / (heights[a] - heights[b]);
    V.fromArray(p, a * 3)
      .lerp(new T.Vector3().fromArray(p, b * 3), t)
      .applyMatrix4(m);
    out.push(V.x, V.z);
  };
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]],
      [u, v, w] = [heights[a] > 0, heights[b] > 0, heights[c] > 0];
    if (u === v && v === w) continue;
    /* 一个三角形切出来正好一段 */
    if (u !== v) cross(a, b);
    if (v !== w) cross(b, c);
    if (w !== u) cross(c, a);
  }
};

const vertex = /* glsl */ `
precision highp float;
in vec3 position;
in vec4 aLine;
in vec3 aWhose;
in vec2 aMid;
uniform vec4 uFrame; // xy 图的左上角，zw 图多大，米
out vec2 vAt;
flat out vec4 vLine;
flat out vec3 vWhose;
flat out vec2 vOut;
void main() {
  vec2 d = aLine.zw - aLine.xy;
  float l = length(d);
  vec2 u = l > 1e-6 ? d / l : vec2(1.0, 0.0);
  vAt = (aLine.xy + aLine.zw) * 0.5 + u * position.x * (l * 0.5 + ${REACH}) + vec2(-u.y, u.x) * position.y * ${REACH};
  vLine = aLine;
  vWhose = aWhose;
  vOut = (aLine.xy + aLine.zw) * 0.5 - aMid;
  gl_Position = vec4((vAt - uFrame.xy) / uFrame.zw * 2.0 - 1.0, 0.0, 1.0);
}
`;
const fragment = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vLine;
flat in vec3 vWhose;
flat in vec2 vOut;
out vec4 oBrim;
void main() {
  vec2 d = vLine.zw - vLine.xy, v = vAt - vLine.xy;
  vec2 off = v - d * clamp(dot(v, d) / max(dot(d, d), 1e-12), 0.0, 1.0);
  float far = length(off);
  if (far > ${REACH}) discard;
  /* 好几段都够得着的，留最近的那一段：两样东西挨得近，圈自己就并到一起 */
  gl_FragDepth = far / ${REACH};
  oBrim = vec4(far, vWhose.xy, dot(off, vOut) < 0.0 ? -100.0 : vWhose.z);
}
`;

/** 一层轮廓：一堆线段画成一张图，每一格记着离最近的那一段多远 */
class Layer {
  map?: T.WebGLRenderTarget;
  private world = new T.Scene();
  private eye = new T.Camera();
  private g = new T.InstancedBufferGeometry();
  private room = 0;
  private frame = { value: new T.Vector4() };
  constructor(private stage: Stage) {
    const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    this.g.setAttribute("position", new T.BufferAttribute(quad, 3));
    this.g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uFrame: this.frame },
        side: T.DoubleSide,
        blending: T.NoBlending,
      }),
      mesh = new T.Mesh(this.g, m);
    mesh.frustumCulled = false;
    this.world.add(mesh);
  }
  /** 让显卡先把这一份着色器备好，头一回有水时才不会停下来等它编 */
  brew() {
    this.stage.renderer.compile(this.world, this.eye);
  }
  /** 画。only 是只动这一块（图上的 x、y、宽、高），别处留着不碰 */
  draw(frame: Frame, list: Rim[], only?: [number, number, number, number]) {
    const n = list.reduce((s, l) => s + l.cut.length / 4, 0),
      r = this.stage.renderer,
      { W, H } = frame;
    if (n > this.room) {
      this.room = Math.ceil(n * 1.3) + 64;
      this.g.dispose();
      this.g.setAttribute("aLine", new T.InstancedBufferAttribute(new Float32Array(this.room * 4), 4));
      this.g.setAttribute("aWhose", new T.InstancedBufferAttribute(new Float32Array(this.room * 3), 3));
      this.g.setAttribute("aMid", new T.InstancedBufferAttribute(new Float32Array(this.room * 2), 2));
    }
    if (n) {
      const line = this.g.attributes.aLine as T.InstancedBufferAttribute,
        whose = this.g.attributes.aWhose as T.InstancedBufferAttribute,
        mid = this.g.attributes.aMid as T.InstancedBufferAttribute,
        l = line.array as Float32Array,
        w = whose.array as Float32Array;
      let k = 0;
      for (const {
        cut,
        loops: { sizes, mids },
        luck,
        push,
      } of list) {
        l.set(cut, k * 4);
        (mid.array as Float32Array).set(mids, k * 2);
        for (let i = 0; i < sizes.length; i++, k++) {
          w[k * 3] = luck;
          w[k * 3 + 1] = sizes[i];
          w[k * 3 + 2] = push ? push(cut[i * 4], cut[i * 4 + 1]) : 0;
        }
      }
      line.needsUpdate = whose.needsUpdate = mid.needsUpdate = true;
    }
    this.g.instanceCount = n;
    const fresh = this.map?.width !== W || this.map.height !== H;
    if (fresh) {
      this.map?.dispose();
      this.map = new T.WebGLRenderTarget(W, H, {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        generateMipmaps: false,
      });
    }
    const map = this.map!;
    this.frame.value.set(frame.x, frame.z, frame.wide, frame.deep);
    map.scissorTest = !!only && !fresh;
    if (only) map.scissor.set(...only);
    offscreen(
      r,
      (onto) => {
        onto(map, "both");
        if (n) r.render(this.world, this.eye);
      },
      /* 透明度得是 1：清底色时三个数都要乘上它 */ new T.Color(1, 0, 0),
      1,
    );
    return map.texture;
  }
  drop() {
    this.map?.dispose();
    this.map = undefined;
  }
}
/** 碰着水的一块 */
type Item = Rim & { b: Bit; level: number };
/** 图罩着哪一块：左上角、多大（米）、多少格 */
type Frame = { x: number; z: number; wide: number; deep: number; W: number; H: number };

/**
 * 水线。每样碰水的东西，拿真正画出来的网格在水面高度上切一刀，得到一圈带棱角的轮廓；
 * 所有的轮廓一起画进一张图，每一格记着离最近的那一段多远。脚边的白边、往外送的圈、波碰上去弹回来，都从这张图来。
 * 东西没动就不重算；动了的只重切那一块。船晃着的时候，照它这一刻的样子每帧重切，单独画一层，别的不用跟着重画。
 */
export class Brim {
  readonly maps = brimUniforms();
  private still: Layer;
  private live: Layer;
  private cuts = new Map<number, { key: string; cut: Cut; loops: Loops }>();
  private list: Item[] = [];
  /** 正晃着、挪到另一层去的 */ private apart = new Set<number>();
  private touched?: [number, number, number, number];
  private seen = -1;
  private looked = { n: -1, at: 0 };
  private of?: Basin;
  private key = "";
  private steps?: Generator<void, { list: Item[]; key: string }>;
  /** 换过几回图：波那边要重新看哪里有墙 */ version = 0;
  constructor(
    stage: Stage,
    private things: Things,
    /** 编号是这个的船现在晃成什么样。没在晃、或者不是船，就是空的 */
    private pose: (unit: number) => Rocking | undefined,
  ) {
    this.still = new Layer(stage);
    this.live = new Layer(stage);
  }
  brew() {
    this.still.brew();
  }
  /** 每一帧问一次：有东西动了就接着切。返回还要不要接着来 */
  tick(basin: Basin | undefined) {
    if (!basin) {
      if (this.still.map) this.drop();
      return false;
    }
    /* 换了远近级也要看一眼：轮廓照着眼前画的那级来。镜头一直在动时，隔一会儿看一次就够 */
    const { changes, looks } = this.things,
      now = performance.now(),
      stale = looks !== this.looked.n,
      late = now - this.looked.at > 300;
    if (this.of !== basin) {
      this.key = "";
      this.steps = undefined;
    }
    /* 手里正拖着东西时，每一帧都在变：这一遍切完了再切下一遍，不然永远切不完 */
    if (!this.steps && (this.seen !== changes || this.of !== basin || (stale && late))) {
      this.looked = { n: looks, at: now };
      this.seen = changes;
      this.of = basin;
      this.steps = this.trace(basin);
    }
    let more = stale || this.seen !== changes;
    if (this.steps) {
      const until = now + SLICE;
      let q = this.steps.next();
      while (!q.done && performance.now() < until) q = this.steps.next();
      more ||= !q.done;
      if (q.done) {
        this.steps = undefined;
        if (q.value.key !== this.key) {
          this.key = q.value.key;
          this.list = q.value.list;
          this.apart.clear();
          this.draw(basin);
          more = true;
        }
      }
    }
    this.rock(basin);
    /* 船停稳的那一刻，还要再来一帧把它放回去 */
    return more || this.apart.size > 0;
  }
  private *trace(basin: Basin) {
    const { x0, z0, w, h, cell } = basin,
      list: Item[] = [],
      fresh: typeof this.cuts = new Map();
    let key = "",
      n = 0;
    for (const b of this.things.about(x0, z0, x0 + w * cell, z0 + h * cell)) {
      const e = b.m.elements,
        level = levelAt(basin, e[12], e[14], b.reach);
      if (level === undefined || Math.abs(e[13] - level) > b.reach) continue;
      if (++n % 40 === 0) yield;
      const mine = `${level.toFixed(4)}|${b.kind.levels.indexOf(shown(b))}|${[0, 1, 2, 8, 9, 10, 12, 13, 14].map((i) => e[i].toFixed(4)).join()}`;
      let c = this.cuts.get(b.no);
      if (c?.key !== mine) {
        const cut = this.cut(b, b.m, level, basin);
        c = { key: mine, cut, loops: loopsOf(cut, thin(b)) };
        yield;
      }
      fresh.set(b.no, c);
      if (!c.cut.length) continue;
      list.push({ b, cut: c.cut, loops: c.loops, level, luck: 0 });
      key += b.no + ":" + mine + ";";
    }
    this.cuts = fresh;
    together(list);
    return { list, key: key || "空" };
  }
  private cut(b: Bit, m: T.Matrix4, level: number, basin: Basin) {
    const s = shown(b),
      all: Cut = [],
      cut: Cut = [];
    for (const g of [s?.solid, s?.leafy]) if (g) slice(g, m, level, all);
    /* 只留在水里、在岸边的：半在岸上的石头，上了岸的那一截不算 */
    for (let i = 0; i + 3 < all.length; i += 4)
      if ((basin.at((all[i] + all[i + 2]) / 2, (all[i + 1] + all[i + 3]) / 2)?.d ?? -1) > -0.03)
        cut.push(all[i], all[i + 1], all[i + 2], all[i + 3]);
    return cut;
  }
  private frame({ x0, z0, w, h, cell }: Basin): Frame {
    const [wide, deep] = [w * cell, h * cell],
      px = Math.max(CELL, wide / MOST, deep / MOST);
    return {
      x: x0 - cell / 2,
      z: z0 - cell / 2,
      wide,
      deep,
      W: Math.ceil(wide / px),
      H: Math.ceil(deep / px),
    };
  }
  private draw(basin: Basin) {
    const f = this.frame(basin),
      list = this.list.filter(({ b }) => !this.apart.has(b.no));
    this.version++;
    if (!this.list.length) return this.drop();
    this.maps.uBrim.value = this.still.draw(f, list);
    this.maps.uBrimAt.value.set(f.x, f.z, 1 / f.wide, 1 / f.deep);
  }
  /**
   * 晃着的船：照这一刻的样子重切。桨翘出水面，它那一圈就没了；一侧吃水深，水线就往外鼓。
   * 波碰上去的那道墙不跟着挪：挪开的地方会空出几格没有波的水，看着就碎
   */
  private rock(basin: Basin) {
    const rocking = this.list.flatMap((l) => {
        const pose = l.b.tag ? this.pose(l.b.tag) : undefined;
        return pose ? [{ ...l, pose }] : [];
      }),
      { uBrimLive, uBrimOn } = this.maps;
    if (!rocking.length && !this.apart.size) return;
    /* 谁开始晃了、谁停了：换到另一层去，或者放回来 */
    if (rocking.length !== this.apart.size || rocking.some(({ b }) => !this.apart.has(b.no))) {
      this.apart = new Set(rocking.map(({ b }) => b.no));
      this.draw(basin);
    }
    if (!rocking.length) {
      uBrimOn.value = 0;
      uBrimLive.value = null;
      this.touched = undefined;
      this.live.drop();
      return;
    }
    const f = this.frame(basin),
      list = rocking.map(({ b, level, luck, pose: { m, push } }): Rim => {
        const cut = this.cut(b, m.multiply(b.m), level, basin);
        return { cut, loops: loopsOf(cut, thin(b)), luck, push };
      }),
      box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { cut } of list)
      for (let i = 0; i < cut.length; i += 2) {
        box[0] = Math.min(box[0], cut[i]);
        box[1] = Math.min(box[1], cut[i + 1]);
        box[2] = Math.max(box[2], cut[i]);
        box[3] = Math.max(box[3], cut[i + 1]);
      }
    /* 只重画船周围那一块，连上一帧画过的一起擦 */
    const edge = REACH + 0.02,
      on = (v: number, from: number, long: number, n: number) =>
        Math.min(n, Math.max(0, Math.round(((v - from) / long) * n))),
      [a, b, c, d] = box[0] < Infinity ? box : [f.x, f.z, f.x, f.z],
      now: [number, number, number, number] = [
        on(a - edge, f.x, f.wide, f.W),
        on(b - edge, f.z, f.deep, f.H),
        on(c + edge, f.x, f.wide, f.W),
        on(d + edge, f.z, f.deep, f.H),
      ],
      was = this.touched ?? now,
      all = [
        Math.min(now[0], was[0]),
        Math.min(now[1], was[1]),
        Math.max(now[2], was[2]),
        Math.max(now[3], was[3]),
      ];
    this.touched = now;
    uBrimLive.value = this.live.draw(f, list, [all[0], all[1], all[2] - all[0], all[3] - all[1]]);
    uBrimOn.value = 1;
  }
  private drop() {
    this.still.drop();
    this.live.drop();
    this.list = [];
    this.apart.clear();
    Object.assign(this.maps.uBrim, { value: null });
    Object.assign(this.maps.uBrimLive, { value: null });
    this.maps.uBrimOn.value = 0;
    this.maps.uBrimAt.value.set(0, 0, 0, 0);
  }
}
/** 眼前画着的是哪一级网格。细的还没造好，先拿粗的顶着，造好了会再来切一遍 */
const shown = (b: Bit) => b.kind.near(b.detail);
/** 薄薄一片，不到五厘米厚 */
const thin = (b: Bit) => {
  const s = shown(b),
    { m } = b;
  return [s?.solid, s?.leafy].every((g) => {
    if (!g) return true;
    if (!g.boundingBox) g.computeBoundingBox();
    return (g.boundingBox!.max.y - g.boundingBox!.min.y) * m.getMaxScaleOnAxis() < 0.05;
  });
};
/** 每一段线所在的那一圈有多大：从头连到尾的算一圈，22 厘米以上是 1。薄叶子的是负的 */
const loopsOf = (cut: Cut, thin: boolean): Loops => {
  const n = cut.length / 4,
    up = Array.from({ length: n }, (_, i) => i),
    top = (i: number): number => (up[i] === i ? i : (up[i] = top(up[i]))),
    ends = new Map<number, number>(),
    box = Array.from({ length: n }, () => [Infinity, Infinity, -Infinity, -Infinity]);
  for (let i = 0; i < n * 2; i++) {
    const k = Math.round(cut[i * 2] * 1500) * 65536 + Math.round(cut[i * 2 + 1] * 1500),
      other = ends.get(k),
      me = i >> 1;
    if (other === undefined) ends.set(k, me);
    else up[top(me)] = top(other);
  }
  for (let i = 0; i < n * 2; i++) {
    const b = box[top(i >> 1)],
      [x, z] = [cut[i * 2], cut[i * 2 + 1]];
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], z);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], z);
  }
  const mine = up.map((_, i) => box[top(i)]);
  return {
    sizes: mine.map(
      (b) => Math.min(1, Math.max(0.05, Math.hypot(b[2] - b[0], b[3] - b[1]) / 0.22)) * (thin ? -1 : 1),
    ),
    mids: mine.flatMap((b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]),
  };
};
/** 挨得近的（两块石头、船和它的桨）同一个运气：圈一起往外走，碰上了才并得成一道，不会从中间齐齐断开 */
const together = (list: Item[]) => {
  const box = list.map(({ cut }) => {
      const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < cut.length; i += 2) {
        b[0] = Math.min(b[0], cut[i]);
        b[1] = Math.min(b[1], cut[i + 1]);
        b[2] = Math.max(b[2], cut[i]);
        b[3] = Math.max(b[3], cut[i + 1]);
      }
      return b;
    }),
    NEAR = 0.2;
  list.forEach((l, i) => {
    if (l.luck) return;
    const luck = ((l.b.no * 0.618034) % 1) + 0.001,
      todo = [i];
    l.luck = luck;
    for (let a = todo.pop(); a !== undefined; a = todo.pop())
      for (let k = 0; k < list.length; k++) {
        const [p, q] = [box[a], box[k]];
        if (
          list[k].luck ||
          p[2] + NEAR < q[0] ||
          q[2] + NEAR < p[0] ||
          p[3] + NEAR < q[1] ||
          q[3] + NEAR < p[1]
        )
          continue;
        list[k].luck = luck;
        todo.push(k);
      }
  });
};
/** (x, z) 那里水面多高。正中在岸上的，看看它伸出去的那几头 */
const levelAt = (b: Basin, x: number, z: number, reach: number) => {
  const at = b.at(x, z);
  if (at) return at.level;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832,
      s = b.at(x + Math.cos(a) * reach * 0.6, z + Math.sin(a) * reach * 0.6);
    if (s && s.d > 0) return s.level;
  }
  return undefined;
};
