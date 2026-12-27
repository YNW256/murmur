import * as T from "three";
import type { Stage } from "../stage";

/** 从一头画到另一头、待着、淡掉，各多少秒 */
const DRAW = 3.2,
  STAY = 13,
  FADE = 5,
  STEPS = 120;

const vertexShader = /* glsl */ `
uniform vec3 uMid, uRight; // 圆心（草坡上是从镜头算起），和弧往哪边展开
uniform vec4 uArc;         // x 半径，y 圆心在地平线下多深，z 多宽，w 是不是在天边
varying vec2 vAt;          // x 从左到右几成，y 从外到里几成
varying float vUp;         // 离地几成高
void main() {
  float low = asin(clamp(uArc.y / uArc.x, -1.0, 1.0)), a = mix(3.14159265 - low, low, position.x), r = uArc.x - uArc.z * position.y;
  vec3 p = uMid + uRight * cos(a) * r + vec3(0.0, sin(a) * r, 0.0);
  vAt = position.xy;
  vUp = sin(a) * r / (uArc.x - uArc.y) - uArc.y / (uArc.x - uArc.y);
  vec4 v = projectionMatrix * viewMatrix * vec4(p + (uArc.w > 0.5 ? cameraPosition : vec3(0.0)), 1.0);
  /* 草坡上的在天边：什么都挡得住它 */
  if (uArc.w > 0.5) v.z = v.w * 0.999999;
  gl_Position = v;
}
`;
const fragmentShader = /* glsl */ `
uniform vec3 uBands[6], uTint;
uniform vec2 uShow; // x 画到几成，y 多浓
varying vec2 vAt;
varying float vUp;
void main() {
  /* 六道平的颜色，道与道之间是利落的边 */
  float k = vAt.y * 6.0, e = fwidth(k) * 0.75;
  vec3 c = uBands[0];
  for (int i = 1; i < 6; i++) c = mix(c, uBands[i], smoothstep(float(i) - e, float(i) + e, k));
  float a = smoothstep(0.0, 2.0 * e, k) * smoothstep(6.0, 6.0 - 2.0 * e, k);
  a *= smoothstep(0.0, 0.34, vUp) * smoothstep(0.0, 0.16, uShow.x * 1.16 - vAt.x) * uShow.y;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c * uTint, a);
  #include <colorspace_fragment>
}
`;

/**
 * 雨后的彩虹。小块地上它像立体书里立起来的一道拱，站在地块后面；草坡上它挂在天边。
 * 真的彩虹在背对太阳的那边，照搬的话大多数时候看不到，所以起的时候看镜头朝哪，摆在正好看得全的地方，之后就不动了。
 */
export class Bow {
  private mesh: T.Mesh;
  /** 走了几秒；没有就是空的 */ private t?: number;
  private leaving = 0;
  private wide = false;
  private u = {
    uMid: { value: new T.Vector3() },
    uRight: { value: new T.Vector3(1, 0, 0) },
    uArc: { value: new T.Vector4(1, 0, 0.1, 0) },
    uBands: {
      value: ["#f39c93", "#f8c38c", "#f8e79c", "#b2dda4", "#97cbe2", "#b7b0e2"].map((c) => new T.Color(c)),
    },
    uTint: { value: new T.Vector3(1, 1, 1) },
    uShow: { value: new T.Vector2() },
  };
  constructor(private stage: Stage) {
    const g = new T.BufferGeometry(),
      pos: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= STEPS; i++) for (const v of [0, 1]) pos.push(i / STEPS, v, 0);
    for (let i = 0; i < STEPS; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        name: "weather-bow",
        vertexShader,
        fragmentShader,
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: T.DoubleSide,
      }),
    );
    this.mesh.name = "weather-bow";
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    /* 在水和雨前面画：它在最远的地方 */
    this.mesh.renderOrder = 1;
    stage.scene.add(this.mesh);
  }
  get on() {
    return this.t !== undefined;
  }
  /** 起一道。spot 是镜头看着哪，sunX 是太阳偏在画面左边（负）还是右边（正） */
  rise(wide: boolean, sun: T.Vector3) {
    const c = this.stage.camera,
      dir = c.getWorldDirection(new T.Vector3()),
      flat = new T.Vector3(dir.x, 0, dir.z).normalize(),
      right = new T.Vector3(-flat.z, 0, flat.x),
      away = right.dot(sun) > 0 ? -1 : 1,
      tall = Math.tan(((c.fov / 2) * Math.PI) / 180),
      { uMid, uRight, uArc } = this.u;
    let half: number, high: number;
    this.wide = wide;
    if (wide) {
      const D = 60,
        /* 画面最上边是仰起多少度，彩虹顶就放在它下面一点 */
        top = Math.atan(tall) + Math.asin(dir.y),
        apex = Math.min(0.3, Math.max(0.12, top * 0.8));
      high = Math.tan(apex) * D;
      half = Math.min(high * 2.5 + 3, tall * c.aspect * D * 0.8);
      uMid.value
        .copy(flat)
        .multiplyScalar(D)
        .addScaledVector(right, away * tall * c.aspect * D * 0.14);
      uRight.value.copy(right);
    } else {
      /* 立在地块后面；从大到小试，直到整道都在画面里 */
      const p = new T.Vector3();
      uMid.value
        .copy(flat)
        .multiplyScalar(2.6)
        .addScaledVector(right, away * 0.35);
      uRight.value.copy(right);
      for (high = 2.7; high > 1.1; high -= 0.1) {
        p.copy(uMid.value)
          .setY(high + 0.05)
          .project(c);
        if (p.y < 0.86) break;
      }
      half = high * 1.42;
    }
    const r = (half * half + high * high) / (2 * high);
    uMid.value.y = -(r - high);
    uArc.value.set(r, r - high, wide ? high * 0.19 : high * 0.17, wide ? 1 : 0);
    this.t = 0;
    this.leaving = 0;
  }
  /** 提前收走：又下起来了，或者地块换了 */
  leave() {
    if (this.t !== undefined && !this.leaving) this.leaving = 1;
  }
  /** strong 多浓；tint 这一刻的光偏什么色 */
  tick(dt: number, strong: number, wide: boolean, tint: T.Color) {
    if (this.t === undefined) return;
    this.t += dt;
    if (wide !== this.wide) this.leave();
    if (this.leaving) this.leaving = Math.max(1e-6, this.leaving - dt / 0.9);
    const { t } = this,
      out = Math.min(1, Math.max(0, (t - DRAW - STAY) / FADE)),
      go = Math.min(1, t / DRAW),
      a = strong * (1 - out * out * (3 - 2 * out)) * (this.leaving || 1);
    this.u.uShow.value.set(1 - (1 - go) ** 2.2, a);
    this.u.uTint.value.set(tint.r, tint.g, tint.b);
    this.mesh.visible = a > 0.003;
    if (t > DRAW + STAY + FADE || (this.leaving && this.leaving < 0.01)) this.clear();
  }
  clear() {
    this.t = undefined;
    this.leaving = 0;
    this.mesh.visible = false;
  }
}
