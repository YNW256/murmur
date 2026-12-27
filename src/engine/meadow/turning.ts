import * as T from "three";
import { offscreen } from "../offscreen";
import type { Stage } from "../stage";

/** 正换着的一小块：左上角是第几格，从哪一刻开始 */
export type Patch = { i: number; j: number; at: number };
const vertexShader = (size: number, patch: number, fade: number) => `
attribute vec3 aPatch; // 从第几格起（横、竖），什么时候开始换
uniform float uNow, uAll;
varying float vT;
void main() {
  vT = uAll > 0.5 ? 0.0 : clamp((uNow - aPatch.z) / ${fade.toFixed(1)}, 0.0, 1.0);
  vec2 p = uAll > 0.5 ? position.xy : (aPatch.xy + position.xy * ${patch.toFixed(1)}) / ${size.toFixed(1)};
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const fragmentShader = (patch: number) => `
uniform sampler2D uWas, uGoal;
varying float vT;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(uWas, at, 0), b = texelFetch(uGoal, at, 0);
  /* 每一格先后差一点，边缘才是碎的，不是一整片一起翻 */
  float luck = fract(sin(dot(mod(gl_FragCoord.xy, ${patch.toFixed(1)}), vec2(12.9898, 78.233))) * 43758.5453),
    k = clamp(vT * 1.6 - luck * 0.6, 0.0, 1.0), s = k * k * (3.0 - 2.0 * k);
  vec3 c = mix(a.rgb, b.rgb, s);
  /* 稀密要看这里算不算有草：到了哪一边，就用哪一边的 */
  gl_FragColor = vec4(c, (c.r > 0.5) == (b.r > 0.5) ? b.a : a.a);
}`;
/**
 * 整处换成另一处时，草坡上那张图从旧的一块块匀成新的。草皮的边是照“离边多远”存的，新旧之间匀着走，
 * 边就自己挪过去：旧的土从外往里收，新的从里往外开。
 *
 * 全在显卡上做，一帧一笔。早先是脚本算好，一小块一小块传上去，一帧几十次；Safari 每传一次要等上一毫秒，
 * 换到大一点的场景，有整整一秒只剩二十帧。
 */
export class Turning {
  private out?: T.WebGLRenderTarget;
  /** 换到一半又要换：半路上的样子先留着，当新一趟的“旧图” */ private last?: T.WebGLRenderTarget;
  private began = 0;
  private g = new T.InstancedBufferGeometry();
  private u = {
    uWas: { value: null as T.Texture | null },
    uGoal: { value: null as T.Texture | null },
    uNow: { value: 0 },
    uAll: { value: 0 },
  };
  private scene = new T.Scene();
  private eye = new T.Camera();
  constructor(
    private stage: Stage,
    private size: number,
    patch: number,
    fade: number,
  ) {
    this.g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    this.g.setAttribute("aPatch", new T.InstancedBufferAttribute(new Float32Array(3), 3));
    this.g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.Mesh(
      this.g,
      new T.ShaderMaterial({
        name: "turf-turning",
        vertexShader: vertexShader(size, patch, fade),
        fragmentShader: fragmentShader(patch),
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    stage.spares.push(() => {
      const r = stage.renderer,
        tiny = this.sheet(4);
      offscreen(r, (onto) => {
        onto(tiny);
        r.compile(this.scene, this.eye);
      });
      tiny.dispose();
    });
  }
  /** 眼前的样子 */
  get map() {
    return this.out?.texture;
  }
  private sheet(n: number) {
    return new T.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: false });
  }
  /** 从 was 换成 goal，只有 list 里这些小块不一样 */
  begin(was: T.Texture, goal: T.Texture, list: Patch[], now: number) {
    if (was === this.out?.texture) {
      this.last?.dispose();
      this.last = this.out;
      this.out = undefined;
    }
    this.out ??= this.sheet(this.size);
    this.began = now;
    this.u.uWas.value = was;
    this.u.uGoal.value = goal;
    this.g.dispose();
    this.g.setAttribute(
      "aPatch",
      new T.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => [q.i, q.j, q.at - now])), 3),
    );
    /* 先把旧的整张搬过来，以后每一帧只画在变的那些块 */
    this.u.uAll.value = 1;
    this.g.instanceCount = 1;
    this.paint();
    this.u.uAll.value = 0;
    this.g.instanceCount = list.length;
  }
  /** 走到这一刻 */
  at(now: number) {
    this.u.uNow.value = now - this.began;
    this.paint();
  }
  private paint() {
    const r = this.stage.renderer;
    offscreen(r, (onto) => {
      onto(this.out!);
      r.autoClear = false;
      r.render(this.scene, this.eye);
    });
  }
  end() {
    this.out?.dispose();
    this.last?.dispose();
    this.out = this.last = undefined;
    this.u.uWas.value = this.u.uGoal.value = null;
  }
}
