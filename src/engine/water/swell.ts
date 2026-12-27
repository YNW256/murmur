import * as T from "three";
import { offscreen, screenQuad, type Onto } from "../offscreen";
import { shared } from "../material/shared";
import { touchGlsl } from "../material/glsl-touch";
import type { Stage } from "../stage";
import { brimGlsl, brimUniforms, type Brim } from "./brim";

/** 图多少格，罩多宽（米）。小块整个罩得住；草坡上跟着动静走，看得远就罩得宽一点 */
const CELLS = 320,
  NEAR = 5.76,
  FAR = 9.6,
  /** 一步多久，秒。一帧最多补三步 */ STEP = 1 / 60,
  /** 深水里波一秒走多远，米。手比它快，就拖出一道 V 字 */ SPEED = 0.37,
  /** 没人推了，波高多久剩三成多，秒 */ LAST = 1.1,
  /** 最后这一小会儿整片慢慢抹平，倒影才是合拢的，不是一下子跳回去，秒 */ EASE = 0.6,
  /** 一帧最多几处动静，几个漩 */ MANY = 48,
  CURLS = 28,
  /** 一个漩转多久，秒 */ CURL = 0.95,
  /** 船舷拍水多使劲 */ SLAP = 0.24;

/** 波的图。水面、漂着的船和叶子都来读 */
export const swellUniforms = { uSwell: shared.uSwell, uSwellAt: shared.uSwellAt };
/**
 * 读波。返回 x 高低（1 左右是一个大波），y 正往上还是往下走，zw 往哪边高。
 * x 和 y 合起来就知道波走到了第几拍：浪头 (1, 0)，前沿正在涨 (0, 1)，浪底 (-1, 0)，后背正在落 (0, -1)
 */
export const swellGlsl = /* glsl */ `
uniform sampler2D uSwell;
uniform vec4 uSwellAt; // xy 图的中心在哪，z 每米几张，w 有没有波
/* 四次取样拼出一条光滑的曲线：直接放大是一块块折过去的，像碎玻璃 */
vec4 swellAt(vec2 p) {
  if (uSwellAt.w <= 0.0) return vec4(0.0);
  vec2 q = (p - uSwellAt.xy) * uSwellAt.z + 0.5;
  if (min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) <= 0.0) return vec4(0.0);
  const float N = ${CELLS.toFixed(1)};
  vec2 x = q * N - 0.5, f = fract(x), i = floor(x), f2 = f * f, f3 = f2 * f;
  vec2 a = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, b = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, d = f3 / 6.0, c = 1.0 - a - b - d;
  vec2 g = a + b, h = c + d, u = (i - 0.5 + b / g) / N, v = (i + 1.5 + d / h) / N;
  return (textureLod(uSwell, u, 0.0) * g.x + textureLod(uSwell, vec2(v.x, u.y), 0.0) * h.x) * g.y
    + (textureLod(uSwell, vec2(u.x, v.y), 0.0) * g.x + textureLod(uSwell, v, 0.0) * h.x) * h.y;
}
`;
/*
 * 一格四个数：x 高低，y 正往上还是往下走，z 这里波传得多快，w 有没有水。
 * 旁边高就被带上去，带过了头再回来，波就这么传开。z、w 只在水变了、图挪了的时候重算
 */
const step = /* glsl */ `
precision highp float;
precision highp int;
${brimGlsl}
const float WALL = ${(0.62 / CELLS).toFixed(6)};
varying vec2 vUv;
uniform sampler2D uWas, uPoolA, uPoolB;
uniform vec4 uPoolAt, uShift; // uShift：xy 图挪了多少，zw 图的中心
uniform vec4 uRun;            // x 图多宽，y 深水里波多快，z 一步剩几成，w 要不要重新看哪里有水
uniform float uSlap;          // 船舷这一下拍水，往下还是往上，多使劲
void main() {
  vec4 w = textureLod(uWas, vUv + uShift.xy, 0.0);
  if (uRun.w > 0.5) {
    vec2 p = (vUv - 0.5) * uRun.x + uShift.zw, k = (p - uPoolAt.xy) * uPoolAt.zw;
    bool in_ = all(greaterThan(k, vec2(0.0))) && all(lessThan(k, vec2(1.0)));
    float shore = in_ ? textureLod(uPoolA, k, 0.0).r : -1.0, near = in_ ? textureLod(uPoolB, k, 0.0).r : 1.0;
    vec2 old = vUv + uShift.xy;
    if (any(lessThan(old, vec2(0.0))) || any(greaterThan(old, vec2(1.0)))) w.xy = vec2(0.0);
    /* 碰着水线的那几格是墙：石头有棱角，波就照着棱角弹。桨、苇秆太细，浮叶太薄，波照样过得去。浅的地方走得慢，前面慢后面快，波就挤密了 */
    vec4 b = brimAt(p);
    w.zw = vec2(uRun.y * mix(0.3, 1.0, smoothstep(0.0, 0.15, shore)), shore > -0.006 && (uBrimAt.z > 0.0 ? b.z < 0.7 || (b.x > uRun.x * WALL && b.w > -50.0) : near > 0.0) ? 1.0 : 0.0);
  }
  if (w.w < 0.5) { gl_FragColor = vec4(0.0, 0.0, w.zw); return; }
  const float e = ${(1 / CELLS).toFixed(6)};
  vec2 side = vec2(0.0), corner = vec2(0.0), o = vUv + uShift.xy;
  /* 岸、石头、桥桩那边没有水：当它和自己一样高，波就弹回来，也从旁边绕过去 */
  #define TAKE(sum, dx, dy) { vec4 n = textureLod(uWas, o + vec2(dx, dy) * e, 0.0); sum += mix(w.xy, n.xy, n.w); }
  TAKE(side, 1.0, 0.0) TAKE(side, -1.0, 0.0) TAKE(side, 0.0, 1.0) TAKE(side, 0.0, -1.0)
  TAKE(corner, 1.0, 1.0) TAKE(corner, -1.0, 1.0) TAKE(corner, 1.0, -1.0) TAKE(corner, -1.0, -1.0)
  /* 斜着的邻居也算上，圈才是圆的 */
  vec2 lap = (4.0 * side + corner - 20.0 * w.xy) / 6.0;
  float slow = w.z / uRun.y;
  w.y += lap.x * w.z + lap.y * 0.016;
  w.y *= uRun.z * mix(0.965, 1.0, smoothstep(0.3, 0.5, slow));
  w.x = (w.x + w.y) * 0.9992;
  /* 船晃着：船舷一下下拍水（桨太细，不算），水从碰着水的那一道往外推，波就是照着船形一道道出去的。哪一截压得狠，哪一截的就高 */
  if (uBrimOn > 0.5 && uSlap != 0.0) {
    vec4 b = brimAt((vUv - 0.5) * uRun.x + uShift.zw);
    float r = b.x / 0.055, hard = b.w < -50.0 ? 0.0 : max(0.0, abs(b.w) - 0.02) * smoothstep(0.75, 1.0, b.z);
    if (r < 2.5) w.x += min(hard, 0.3) * (0.75 + 0.25 * sign(b.w)) * exp(-r * r) * uSlap;
  }
  w.xy = clamp(w.xy, -1.6, 1.6);
  gl_FragColor = w;
}
`;
/* 推一把。一处动静画一小块，叠到图上去，几十处一起也不费 */
const pushVertex = /* glsl */ `
attribute vec4 aLine; // 从哪到哪
attribute vec4 aHow;  // x 多大一圈，y 多使劲，z 0 压下去一道沟，1 往 a 到 b 那边推
uniform vec4 uShift, uRun;
varying vec2 vAt;
varying vec4 vLine;
varying vec3 vHow;
void main() {
  vec2 d = aHow.z > 0.5 ? vec2(0.0) : aLine.zw - aLine.xy;
  float l = length(d), R = aHow.x * 2.3;
  vec2 u = l > 1e-5 ? d / l : vec2(1.0, 0.0);
  vec2 p = aLine.xy + d * 0.5 + u * position.x * (l * 0.5 + R) + vec2(-u.y, u.x) * position.y * R;
  vAt = p;
  vLine = aLine;
  vHow = aHow.xyz;
  gl_Position = vec4((p - uShift.zw) / uRun.x * 2.0, 0.0, 1.0);
}
`;
const push = /* glsl */ `
precision highp float;
varying vec2 vAt;
varying vec4 vLine;
varying vec3 vHow;
void main() {
  vec2 d = vLine.zw - vLine.xy, v = vAt - vLine.xy;
  float lift;
  if (vHow.z > 0.5) {
    float r = length(v) / vHow.x;
    lift = dot(v, normalize(d)) / vHow.x * exp(-1.5 * r * r) * 1.6;
  } else {
    float r = length(v - d * clamp(dot(v, d) / max(dot(d, d), 1e-8), 0.0, 1.0)) / vHow.x;
    /* 中间压下去，挤出来的水在两边鼓起来，总共不多不少 */
    lift = (2.0 * r * r - 1.0) * exp(-1.7 * r * r) * 1.25;
  }
  gl_FragColor = vec4(lift * vHow.y, 0.0, 0.0, 0.0);
}
`;
/*
 * 站在水里的秆子（香蒲的叶子、荷花）：它们照着触摸的场倒，倒得多快只有显卡知道，所以在这里读。
 * 秆子动得多快，就在脚边压下去多大一把，一来一回各送出一圈；不动的缩成一个点，什么也不画
 */
const stemVertex = /* glsl */ `
${touchGlsl}
uniform sampler2D uStalkGo;
uniform vec4 uShift, uRun, uStir; // uStir：x 这一下多久，y 多使劲
attribute vec4 aStem; // xy 在哪，z 脚边多大一圈，w 有多容易带动水
varying vec2 vAt;
varying vec4 vLine;
varying vec3 vHow;
void main() {
  vec2 go = textureLod(uStalkGo, touchUV(aStem.xy), 0.0).xy;
  float fast = length(go), k = clamp((fast - 0.5) * 0.16, 0.0, 1.0) * uStir.x * uStir.y * aStem.w;
  vec2 p = aStem.xy + position.xy * aStem.z * 2.3 * step(1e-5, k);
  vAt = p;
  vLine = aStem.xyxy;
  vHow = vec3(aStem.z, k, 0.0);
  gl_Position = vec4((p - uShift.zw) / uRun.x * 2.0, 0.0, 1.0);
}
`;
/* 每一帧收拾成好读的样子：抹掉一格一格的毛刺，算好往哪边高，图边上和最后那一会儿慢慢归零 */
const tidy = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uWas;
uniform vec4 uTidy; // x 一格走多快换成拍子，y 斜坡，z 还剩几成
void main() {
  const float e = ${(1 / CELLS).toFixed(6)};
  vec4 w = textureLod(uWas, vUv, 0.0);
  vec2 sum = w.xy * 4.0, slope = vec2(0.0);
  #define TAKE(dx, dy, k) { vec4 n = textureLod(uWas, vUv + vec2(dx, dy) * e, 0.0); vec2 m = mix(w.xy, n.xy, n.w); sum += m * k; slope += vec2(dx, dy) * m.x * k; }
  TAKE(1.0, 0.0, 2.0) TAKE(-1.0, 0.0, 2.0) TAKE(0.0, 1.0, 2.0) TAKE(0.0, -1.0, 2.0)
  TAKE(1.0, 1.0, 1.0) TAKE(-1.0, 1.0, 1.0) TAKE(1.0, -1.0, 1.0) TAKE(-1.0, -1.0, 1.0)
  vec2 rim = smoothstep(vec2(0.0), vec2(0.07), min(vUv, 1.0 - vUv));
  gl_FragColor = vec4(sum / 16.0 * vec2(1.0, uTidy.x), slope / 8.0 * uTidy.y) * rim.x * rim.y * uTidy.z;
}
`;
/* 划过以后留下的小漩：一条往里卷的浪。画法和波是同一种，水面那边不用多认一样东西 */
const curlVertex = /* glsl */ `
attribute vec4 aCurl; // xy 在哪，z 多大，w 转了几成
attribute vec2 aSpin; // x 往哪转、多使劲，y 从哪个角开始
uniform vec4 uShift, uRun;
varying vec2 vAt;
varying vec3 vCurl;
void main() {
  vAt = position.xy;
  vCurl = vec3(aSpin, aCurl.w);
  gl_Position = vec4((aCurl.xy + position.xy * aCurl.z - uShift.zw) / uRun.x * 2.0, 0.0, 1.0);
}
`;
const curl = /* glsl */ `
precision highp float;
varying vec2 vAt;
varying vec3 vCurl;
uniform vec4 uTidy;
void main() {
  float r = length(vAt), t = vCurl.z, way = sign(vCurl.x);
  /* 绕一圈多的一条细线，看得出是个漩。到头一下子化掉：慢慢变弱的话，最后总剩一小弯，像剪下来的指甲 */
  float much = abs(vCurl.x) * smoothstep(1.0, 0.8, r) * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.78, t);
  float a = atan(vAt.y, vAt.x) * way + r * 9.5 - vCurl.y - 5.0 * (1.0 - pow(1.0 - t, 1.7));
  gl_FragColor = vec4(cos(a), sin(a), -vAt.y * way * 0.12, vAt.x * way * 0.12) * much * uTidy.z;
}
`;

/** 一处动静，都在水面上，米。k 是多使劲：1 是球从半空砸下来那么大 */
export type Stir = {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
  k: number;
  /** 往 a 到 b 那边推，不是压下去 */ lean?: boolean;
  /** 手、球这种正主：图跟着它走 */ lead?: boolean;
};
type Curl = { x: number; z: number; r: number; t: number; spin: number; from: number };
/** 站在水里的秆子：在哪、脚边多大一圈、有多容易带动水 */
export type Stem = { x: number; z: number; r: number; k: number };

const cards = (n: number, sizes: Record<string, number>) => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const data: Record<string, T.InstancedBufferAttribute> = {};
  for (const [name, size] of Object.entries(sizes)) {
    data[name] = new T.InstancedBufferAttribute(new Float32Array(n * size), size);
    data[name].setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, data[name]);
  }
  g.instanceCount = 0;
  return { g, data };
};

/**
 * 水面上的波。一张小图管一块水，每一格被旁边的带着上下走；球、手、船、晃着的秆子来推它一下，
 * 它自己传开，碰到岸和石头弹回来。平了就停，图也不再算；水面着色器只在有波的时候才读它。
 */
export class Swell {
  private a?: T.WebGLRenderTarget;
  private b?: T.WebGLRenderTarget;
  private c?: T.WebGLRenderTarget;
  private world: Record<"step" | "push" | "stem" | "tidy" | "curl", T.Scene>;
  private eye = new T.Camera();
  private left = 0;
  private spare = 0;
  private queue: Stir[] = [];
  private curls: Curl[] = [];
  private pushes = cards(MANY, { aLine: 4, aHow: 4 });
  private swirls = cards(CURLS, { aCurl: 4, aSpin: 2 });
  private reeds = cards(1, { aStem: 4 });
  private stemMesh: T.Mesh;
  private rushed = 0;
  private beat = 0;
  private wide = NEAR;
  /** 这几张图换了没有：换了就重新看哪里有水 */ private seen = "";
  /** 起波了、平了，各说一声 */ onRough?: (on: boolean) => void;
  /** 波纹多大、多久平，1 是平常 */ size = 1;
  linger = 1;
  private u = {
    uWas: { value: null as T.Texture | null },
    uShift: { value: new T.Vector4() },
    uRun: { value: new T.Vector4(NEAR, 0, 1, 1) },
    uTidy: { value: new T.Vector4() },
    uStir: { value: new T.Vector4() },
    uSlap: { value: 0 },
    uStalkGo: { value: null as T.Texture | null },
    uPoolA: shared.uPoolA,
    uPoolB: shared.uPoolB,
    uPoolAt: shared.uPoolAt,
  };
  constructor(
    private stage: Stage,
    private brim?: Brim,
  ) {
    Object.assign(this.u, brim?.maps ?? brimUniforms());
    const add = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor } as const,
      make = (fragmentShader: string, vertexShader?: string, g?: T.BufferGeometry) => {
        const m = new T.ShaderMaterial({
            depthTest: false,
            depthWrite: false,
            side: T.DoubleSide,
            blending: T.NoBlending,
            ...(g ? add : {}),
            transparent: !!g,
            vertexShader:
              vertexShader ??
              `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
            fragmentShader,
            uniforms: { ...shared, ...this.u },
          }),
          mesh = g ? new T.Mesh(g, m) : screenQuad(m),
          s = new T.Scene();
        mesh.frustumCulled = false;
        s.add(mesh);
        return s;
      };
    this.world = {
      step: make(step),
      push: make(push, pushVertex, this.pushes.g),
      stem: make(push, stemVertex, this.reeds.g),
      tidy: make(tidy),
      curl: make(curl, curlVertex, this.swirls.g),
    };
    this.stemMesh = this.world.stem.children[0] as T.Mesh;
    stage.spares.push(() => {
      const r = stage.renderer,
        tiny = this.target(4);
      offscreen(r, (onto) => {
        onto(tiny);
        for (const s of Object.values(this.world)) r.compile(s, this.eye);
      });
      tiny.dispose();
    });
  }
  private target(n: number) {
    return new T.WebGLRenderTarget(n, n, {
      type: T.HalfFloatType,
      format: T.RGBAFormat,
      depthBuffer: false,
      generateMipmaps: false,
    });
  }
  get awake() {
    return this.left > 0 || this.queue.length > 0;
  }
  /** 有东西砸下来，或者往下一压：r 是多大一圈（米），k 是多重，1 是球从半空掉下来；负的是往上一提 */
  drop(x: number, z: number, r: number, k: number, lead = false) {
    this.push({ ax: x, az: z, bx: x, bz: z, r, k, lead });
  }
  /**
   * 有东西贴着水面从 a 划到 b：压出一道沟，水往两边让。k 是这一路多使劲。
   * 照走了多远算，不照待了多久算：慢慢地划和一下子划过去，同一处压下去的一样深
   */
  sweep(ax: number, az: number, bx: number, bz: number, r: number, k: number, lead = false) {
    const far = Math.hypot(bx - ax, bz - az);
    if (far > 1e-5) this.push({ ax, az, bx, bz, r, k: k * Math.min(1, far / (r * 1.1)), lead });
  }
  push(s: Stir) {
    const k = Math.abs(s.k * this.size);
    if (k < 1e-4) return;
    if (this.queue.length < MANY) this.queue.push(s);
    /* 轻轻一点的，平得也快。一直在推的，每一下都很小，合起来不小：至少留这么久 */
    this.rest(LAST * this.linger * Math.log(Math.max(4, k / 0.012)) + EASE);
  }
  private rest(s: number) {
    this.left = Math.max(this.left, s);
    this.stage.requestRender();
  }
  /** 留一个小漩。way 是往哪转 */
  curl(x: number, z: number, r: number, way: 1 | -1, k: number) {
    if (this.size <= 0) return;
    if (this.curls.length >= CURLS) this.curls.shift();
    this.curls.push({
      x,
      z,
      r,
      t: 0,
      spin: way * k * Math.min(1.3, this.size),
      from: (x * 37 + z * 91) % 6.28,
    });
    this.rest(CURL * Math.min(1.6, this.linger));
  }
  /** 站在水里的秆子换了 */
  plant(l: Stem[]) {
    this.reeds.g.dispose();
    this.reeds = cards(Math.max(1, l.length), { aStem: 4 });
    l.forEach((s, i) => this.reeds.data.aStem.setXYZW(i, s.x, s.z, s.r, s.k));
    this.reeds.g.instanceCount = l.length;
    this.stemMesh.geometry = this.reeds.g;
  }
  /** 秆子这一阵都在晃：接下来 s 秒，一直去问它们晃得多快 */
  rush(s: number) {
    if (!this.reeds.g.instanceCount || this.size <= 0) return;
    this.rushed = Math.max(this.rushed, s);
    this.rest(LAST * this.linger * 2 + EASE);
  }
  /** 抹平 */
  calm() {
    this.left = this.rushed = this.spare = 0;
    this.queue = [];
    this.curls = [];
    this.seen = "";
    swellUniforms.uSwellAt.value.w = 0;
    for (const t of [this.a, this.b, this.c]) t?.dispose();
    if (this.a) this.onRough?.(false);
    this.a = this.b = this.c = undefined;
  }
  /** 图该摆在哪：小块上老老实实待在正中；草坡上跟着手和球 */
  private focus(fresh: boolean): [number, number] {
    const at = swellUniforms.uSwellAt.value,
      s = this.queue.find((q) => q.lead) ?? (fresh ? this.queue[0] : undefined);
    if (!s) return [0, 0];
    if (fresh) {
      const e = this.stage.camera.position;
      this.wide = Math.hypot(s.bx - e.x, e.y, s.bz - e.z) > 5.5 ? FAR : NEAR;
    } else if (Math.max(Math.abs(s.bx - at.x), Math.abs(s.bz - at.y)) <= this.wide * 0.36) return [0, 0];
    const { wide } = this,
      cell = wide / CELLS,
      near = Math.abs(s.bx) < wide * 0.47 && Math.abs(s.bz) < wide * 0.47,
      [x, z] = near ? [0, 0] : [s.bx, s.bz].map((v) => Math.round(v / cell) * cell),
      far: [number, number] = fresh ? [0, 0] : [(x - at.x) / wide, (z - at.y) / wide];
    if (!far[0] && !far[1] && !fresh) return far;
    at.set(x, z, 1 / wide, at.w);
    this.seen = "";
    return far;
  }
  /** 往前推。返回还要不要接着算 */
  tick(dt: number) {
    if (!this.awake) return false;
    offscreen(this.stage.renderer, (onto) => this.advance(dt, onto));
    swellUniforms.uSwell.value = this.c!.texture;
    swellUniforms.uSwellAt.value.w = 1;
    if (!this.awake) this.calm();
    return true;
  }
  private advance(dt: number, onto: Onto) {
    const at = swellUniforms.uSwellAt.value,
      fresh = !this.a,
      { u, stage } = this,
      r = stage.renderer;
    if (fresh) {
      [this.a, this.b, this.c] = [this.target(CELLS), this.target(CELLS), this.target(CELLS)];
      for (const t of [this.a, this.b]) onto(t, "colour");
      this.onRough?.(true);
    }
    let [mx, mz] = this.focus(fresh);
    this.left -= dt;
    this.spare = Math.min(this.spare + dt, STEP * 3);
    const cell = this.wide / CELLS,
      run = ((SPEED * STEP) / cell) ** 2,
      draw = (to: T.WebGLRenderTarget, s: T.Scene) => {
        onto(to);
        r.render(s, this.eye);
      };
    r.autoClear = false;
    /* 水漫开、石头挪了，都重新看一遍哪里有水 */
    const seen =
      [u.uPoolA, u.uPoolB].map((t) => `${t.value?.id},${t.value?.version}`).join() + this.brim?.version;
    let look = seen !== this.seen;
    this.seen = seen;
    u.uRun.value.set(this.wide, run, Math.exp((-2 * STEP) / (LAST * this.linger)), 0);
    const move = () => {
      u.uShift.value.set(mx, mz, at.x, at.y);
      u.uRun.value.w = look ? 1 : 0;
      u.uWas.value = this.a!.texture;
      draw(this.b!, this.world.step);
      [this.a, this.b] = [this.b, this.a];
      mx = mz = 0;
      look = false;
    };
    /* 图刚挪过、水刚变过：先对好位，再往上推 */
    if (look || mx || mz) move();
    u.uShift.value.set(0, 0, at.x, at.y);
    if (this.queue.length) {
      const { aLine, aHow } = this.pushes.data;
      this.queue.forEach((s, i) => {
        aLine.setXYZW(i, s.ax, s.az, s.bx, s.bz);
        /* 太小的一圈，图上装不下，也传不远 */
        aHow.setXYZW(i, Math.max(s.r, cell * 1.8), s.k * this.size, s.lean ? 1 : 0, 0);
      });
      aLine.needsUpdate = aHow.needsUpdate = true;
      this.pushes.g.instanceCount = this.queue.length;
      this.queue = [];
      draw(this.a!, this.world.push);
    }
    if (this.rushed > 0) {
      this.rushed -= dt;
      u.uStalkGo.value = shared.uStalkGo.value;
      u.uStir.value.set(dt, this.size * 3, 0, 0);
      if (u.uStalkGo.value) draw(this.a!, this.world.stem);
    }
    for (; this.spare > STEP * 0.5; this.spare -= STEP) {
      /* 船晃一个来回要一秒半，光是一沉一浮，推出来的是一道看不出边的长波：一秒拍两下，才有一圈圈的 */
      this.beat += STEP;
      u.uSlap.value = Math.sin(this.beat * 10.5) * this.size * SLAP;
      move();
    }

    /* 收拾成好读的样子，再把小漩印上去 */
    const t = Math.min(1, Math.max(0, this.left / EASE)),
      ease = t * t * (3 - 2 * t);
    u.uWas.value = this.a!.texture;
    /* 平常的一道波长二十来厘米：照它的快慢，把“一格走多少”换成和高低一样大的数 */
    u.uTidy.value.set(0.21 / (2 * Math.PI * SPEED * STEP), 0.0675 / cell, ease, 0);
    draw(this.c!, this.world.tidy);
    if (this.curls.length) {
      this.curls = this.curls.filter((q) => (q.t += dt / (CURL * Math.min(1.6, this.linger))) < 1);
      const { aCurl, aSpin } = this.swirls.data;
      this.curls.forEach((q, i) => {
        aCurl.setXYZW(i, q.x, q.z, q.r * (0.75 + 0.45 * q.t), q.t);
        aSpin.setXY(i, q.spin, q.from);
      });
      aCurl.needsUpdate = aSpin.needsUpdate = true;
      this.swirls.g.instanceCount = this.curls.length;
      if (this.curls.length) draw(this.c!, this.world.curl);
    }
  }
}
