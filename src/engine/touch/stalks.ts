import * as T from "three";
import { offscreen, screenQuad } from "../offscreen";
import type { Stage } from "../stage";

/*
 * 秆子：麦子、芦苇、向日葵、郁金香。它们跟着草一起被推倒，可是松开以后自己荡自己的：
 * 高，梢头又沉，荡得比草慢，要来回两三下才停。所以另记一张小图，每一格一根弹簧，追着触摸的场走。
 * 每一格各算各的：手先到的先倒、先往回荡，划过去就是一道往前走的波。
 *   0 号  xy 秆子往哪倒、倒多少，zw 梢头的：慢半拍，跟在秆子后头
 *   1 号  xy 秆子正往哪荡
 */
const step = /* glsl */ `
precision highp float;
precision highp sampler2D;
layout(location = 0) out vec4 oAt;
layout(location = 1) out vec4 oGo;
in vec2 vUv;
uniform sampler2D uLean, uWasAt, uWasGo;
uniform vec4 uMap;    // 换了一块地管时，旧图上的位置
uniform float uDt;
uniform vec4 uSpring; // 自己荡时的弹簧和阻尼，被推着时的弹簧和阻尼
void main() {
  vec2 q = vUv * uMap.xy + uMap.zw, to = texture(uLean, vUv).xy, at = vec2(0.0), tip = at, go = at;
  if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
    vec4 was = texture(uWasAt, q);
    at = was.xy;
    tip = was.zw;
    go = texture(uWasGo, q).xy;
  }
  float h = uDt / 4.0, far = length(to);
  vec2 way = to / max(far, 1e-4);
  for (int i = 0; i < 4; i++) {
    /* 手、球正往外推着，就跟得紧；一松开换成自己的弹簧。两头慢慢换，快慢才不会突然变 */
    float pushed = smoothstep(0.1, 0.5, far) * smoothstep(0.0, 0.3, far - dot(at, way));
    vec2 k = mix(uSpring.xy, uSpring.zw, pushed);
    go = (go + h * k.x * (to - at)) / (1.0 + h * k.y + h * h * k.x);
    at += h * go;
    tip += (at - tip) * (1.0 - exp(-h * ${(1 / 0.06).toFixed(2)}));
  }
  vec2 rim = smoothstep(vec2(0.0), vec2(0.06), min(vUv, 1.0 - vUv));
  float calm = mix(0.8, 1.0, rim.x * rim.y);
  oAt = vec4(at, tip) * calm;
  oGo = vec4(go * calm, 0.0, 0.0);
}
`;

export class Stalks {
  private a: T.WebGLRenderTarget;
  private b: T.WebGLRenderTarget;
  private world = new T.Scene();
  private eye = new T.Camera();
  private u = {
    uLean: { value: null as T.Texture | null },
    uWasAt: { value: null as T.Texture | null },
    uWasGo: { value: null as T.Texture | null },
    uMap: { value: new T.Vector4(1, 1, 0, 0) },
    uDt: { value: 0 },
    uSpring: { value: new T.Vector4() },
  };
  /** 从撒手到看不出在动，要多久，秒 */ calm = 0;
  constructor(
    private renderer: T.WebGLRenderer,
    /** 触摸的场那张图。这一张不用那么细 */ like: T.WebGLRenderTarget,
  ) {
    const make = () =>
      new T.WebGLRenderTarget(Math.round(like.width / 2.5), Math.round(like.height / 2.5), {
        count: 2,
        type: like.texture.type,
        format: T.RGBAFormat,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        depthBuffer: false,
        generateMipmaps: false,
      });
    this.a = make();
    this.b = make();
    this.world.add(
      screenQuad(
        new T.ShaderMaterial({
          glslVersion: T.GLSL3,
          depthTest: false,
          depthWrite: false,
          blending: T.NoBlending,
          vertexShader: `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
          fragmentShader: step,
          uniforms: this.u,
        }),
      ),
    );
  }
  get texture() {
    return this.a.textures[0];
  }
  /** xy 秆子正往哪荡 */
  get going() {
    return this.a.textures[1];
  }
  /** 正在用的那两张，清空时一起清 */
  get both() {
    return [this.a, this.b];
  }
  /** spring 是草一秒几个来回，damp 是草的阻尼：两样都跟着“回弹”那几个数走，只是慢一些、停得晚一些 */
  tune(spring: number, damp: number) {
    const w = Math.PI * 2 * spring * 0.7,
      z = 0.67 * damp,
      push = Math.PI * 2 * 3.4;
    this.u.uSpring.value.set(w * w, 2 * z * w, push * push, 2 * 0.8 * push);
    this.calm = Math.min(6, 7 / (z * w));
  }
  /** 着色器先编好 */
  brew(stage: Stage) {
    stage.brew(this.world, this.eye, this.b);
    stage.keepPrograms();
    for (const t of this.both) t.dispose();
  }
  /** 追着 lean 走 dt 秒 */
  run(lean: T.Texture, dt: number, map: T.Vector4) {
    const r = this.renderer;
    this.u.uLean.value = lean;
    [this.u.uWasAt.value, this.u.uWasGo.value] = this.a.textures;
    this.u.uDt.value = dt;
    this.u.uMap.value.copy(map);
    offscreen(r, (onto) => {
      onto(this.b);
      r.render(this.world, this.eye);
    });
    [this.a, this.b] = [this.b, this.a];
  }
}
