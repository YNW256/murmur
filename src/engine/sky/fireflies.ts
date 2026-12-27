import * as T from "three";
import { shared } from "../material/shared";
import { hash } from "../random";
import type { Stage } from "../stage";
import type { Mood } from "./mood";
import { offscreen } from "../offscreen";
import { grassAtGlsl } from "../ground/glsl-grass";

/** 最多多少只；照亮地面的那张小图多大 */
const MANY = 1100,
  LAMP = 192;
export const FLY_PX = LAMP;

/*
 * 每只虫的位置全在显卡里按时间算，主线程一只都不碰。
 * 它们只活动在镜头附近的一块地里，飞出一边就从另一边进来，所以走到哪都有。
 * 五分之三在眼前一小块里，其余的散在更大一圈。
 */
const flyGlsl = /* glsl */ `
attribute vec4 aSeed;
attribute float aId;
uniform vec4 uFly, uFlyNear;  // 两块活动范围：xy 中心，zw 半宽
uniform vec4 uFlyK;           // x 时间，y 有几只，z 在不在大草地上，w 呼应有多齐
uniform vec4 uScare[2];       // 球和手：xyz 在哪，w 多近就躲
uniform sampler2D uMeadow;
uniform vec4 uMeadowAt;
varying float vP;

float flyGround(vec2 p) {
  return uFlyK.z > 0.5 ? textureLod(uMeadow, p * uMeadowAt.x + 0.5, 0.0).b * uMeadowAt.y : 0.0;
}
vec4 flyRange() { return mod(floor(aId), 5.0) < 2.5 ? uFlyNear : uFly; }
/* 绕回活动范围里；edge 是离边多远，到边上要变暗 */
vec2 flyHome(vec2 b, out float edge) {
  vec4 F = flyRange();
  vec2 H = F.zw, q = mod(b - F.xy + H, 2.0 * H) - H;
  edge = clamp(min(H.x - abs(q.x), H.y - abs(q.y)) * 1.6, 0.0, 1.0);
  return F.xy + q;
}
vec3 flyAt(out float pulse) {
  vec4 s = aSeed;
  float t = uFlyK.x, edge;
  vec2 wander = vec2(
    sin(t * (0.21 + s.z * 0.2) + s.w * 40.0) + 0.6 * sin(t * 0.13 + s.x * 50.0),
    cos(t * (0.19 + s.w * 0.2) + s.z * 40.0) + 0.6 * cos(t * 0.11 + s.y * 50.0)
  ) * 0.6;
  vec2 p = flyHome(s.xy * 2.0 * flyRange().zw + wander, edge);
  vec3 q = vec3(p.x, flyGround(p) + 0.2 + s.z * s.z * 0.62 + 0.09 * sin(t * (0.6 + s.y) + s.x * 30.0), p.y);
  for (int i = 0; i < 2; i++) {
    vec3 r = q - uScare[i].xyz;
    float l = length(r), m = uScare[i].w;
    if (l < m) q += normalize(r + vec3(0.0, 0.03, 0.0)) * (m - l) * 0.9;
  }
  /* 各闪各的，又有一阵一阵的呼应从草地上传过去 */
  float own = sin(t * (0.8 + s.w * 0.7) + s.y * 40.0);
  float wave = sin(t * 0.75 - p.x * 0.5 - p.y * 0.34 + s.z * 1.3);
  pulse = smoothstep(-0.25, 1.0, own * (1.0 - uFlyK.w * 0.45) + wave * uFlyK.w * 0.6) * edge * step(aId, uFlyK.y);
  return q;
}
const vec4 HIDDEN = vec4(2.0, 2.0, 2.0, 1.0);
`;
const flyVertex = /* glsl */ `
${flyGlsl}
uniform float uSize;
void main() {
  vec4 m = viewMatrix * vec4(flyAt(vP), 1.0);
  float s = uSize * (0.5 + vP * 0.65) / max(0.2, -m.z);
  gl_Position = projectionMatrix * m;
  gl_PointSize = max(s, 5.0);
  vP *= min(1.0, s / 5.0 + 0.25);
  if (vP < 0.004) gl_Position = HIDDEN;
}
`;
const flyFragment = /* glsl */ `
varying float vP;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.24, 0.06, r), halo = pow(max(0.0, 1.0 - r), 2.6);
  gl_FragColor = vec4((vec3(1.0, 0.8, 0.38) * halo * 0.6 + vec3(1.0, 0.96, 0.72) * core) * vP, 1.0);
  #include <colorspace_fragment>
}
`;
/* 同一群虫，从正上方往一张小图上各洒一团光，草和地面查这张图 */
const lampVertex = /* glsl */ `
${flyGlsl}
void main() {
  vec3 p = flyAt(vP);
  gl_Position = vec4((p.xz - uFly.xy) / uFly.zw, 0.0, 1.0);
  gl_PointSize = max(3.0, ${LAMP}.0 * 0.62 / uFly.w);
  vP *= 0.42 * clamp(1.3 - (p.y - flyGround(p.xz)), 0.3, 1.0);
}
`;
const lampFragment = /* glsl */ `
varying float vP;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vP * pow(max(0.0, 1.0 - r), 1.8));
}
`;
/* 露珠：停在叶尖上，换个角度看才闪一下 */
const dewVertex = /* glsl */ `
${flyGlsl}${grassAtGlsl}
uniform float uSize, uDew;
varying float vBig;
void main() {
  vec4 s = aSeed;
  float edge;
  vec2 q = flyHome(s.wz * 2.0 * flyRange().zw, edge);
  vec3 p = vec3(q.x, flyGround(q) + 0.13 + s.x * 0.09, q.y), v = normalize(p - cameraPosition);
  vec4 m = viewMatrix * vec4(p, 1.0);
  /* 镜头转过三四十度才轮一遍，亮起来、暗下去各要转上几度。太灵敏的话，镜头一动，每一帧亮的都换一批，满地都是噪点 */
  float k = sin(dot(v, vec3(61.0, 37.0, 53.0)) * 0.11 + s.y * 50.0 + uFlyK.x * (0.5 + s.x));
  vP = pow(max(k, 0.0), 9.0) * edge * uDew * smoothstep(14.0, 5.0, -m.z);
  gl_Position = projectionMatrix * m;
  /* 小到只剩一两个像素的，画大一点、淡一点：不然动起来在像素格子之间跳 */
  float size = uSize * (0.16 + vP * 0.2) / max(0.2, -m.z);
  gl_PointSize = clamp(size, 4.0, 26.0);
  vP *= min(1.0, size / 4.0);
  vBig = smoothstep(5.0, 11.0, size);
  if (vP < 0.01 || grassAt(q) < 0.5) gl_Position = HIDDEN;
}
`;
const dewFragment = /* glsl */ `
varying float vP, vBig;
void main() {
  vec2 q = abs(gl_PointCoord - 0.5) * 2.0;
  /* 够大才有星芒；小的就是一颗软软的珠子 */
  float star = smoothstep(1.0, 0.0, pow(q.x, 0.55) + pow(q.y, 0.55)), r = length(q);
  float bead = mix(pow(max(0.0, 1.0 - r), 1.5), smoothstep(0.34, 0.1, r) + star, vBig);
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.86) * bead * vP, 1.0);
  #include <colorspace_fragment>
}
`;

/** 萤火虫看着哪里：远的那一圈以 x、z 为中心，近的以 nx、nz 为中心 */
export type FlySpot = { x: number; z: number; nx: number; nz: number; wide: number };

/** 萤火虫和露珠 */
export class Fireflies {
  private flies: T.Points;
  private dew: T.Points;
  private lamps = new T.Scene();
  private eye = new T.Camera();
  private map = new T.WebGLRenderTarget(LAMP, LAMP, {
    type: T.HalfFloatType,
    depthBuffer: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  /** 有灯的时候，和灯光画在同一张图上：map 是那张图，y 是从第几行开始 */
  paper?: { map: T.WebGLRenderTarget; y: number };
  private t = 0;
  private level = 0;
  private scare = [new T.Vector4(0, -9, 0, 0), new T.Vector4(0, -9, 0, 0)];
  private u = {
    uFly: { value: new T.Vector4() },
    uFlyNear: { value: new T.Vector4() },
    uFlyK: { value: new T.Vector4() },
    uScare: { value: this.scare },
    uSize: { value: 1 },
    uDew: { value: 0 },
    uMeadow: shared.uMeadow,
    uMeadowAt: shared.uMeadowAt,
    uGround: { value: null } as T.IUniform<T.Texture | null>,
    uPaintMap: shared.uPaintMap,
    uPaintAt: shared.uPaintAt,
  };
  constructor(
    private stage: Stage,
    private mood: Mood,
    private spot: () => FlySpot,
    /** 中间那块地的颜料：露珠只停在草上 */ ground: T.IUniform<T.Texture | null>,
  ) {
    this.u.uGround = ground;
    const g = new T.BufferGeometry(),
      seed = Float32Array.from({ length: MANY * 4 }, (_, i) => hash(i >> 2, (i & 3) + 1, 77)),
      id = Float32Array.from({ length: MANY }, (_, i) => i + 0.5);
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(MANY * 3), 3));
    g.setAttribute("aSeed", new T.BufferAttribute(seed, 4));
    g.setAttribute("aId", new T.BufferAttribute(id, 1));
    const make = (vertexShader: string, fragmentShader: string, depthTest = true) => {
      const p = new T.Points(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          depthTest,
          blending: T.AdditiveBlending,
          toneMapped: false,
          uniforms: this.u,
          vertexShader,
          fragmentShader,
        }),
      );
      p.frustumCulled = false;
      p.renderOrder = 6;
      return p;
    };
    this.flies = make(flyVertex, flyFragment);
    this.dew = make(dewVertex, dewFragment);
    this.flies.visible = this.dew.visible = false;
    stage.scene.add(this.flies, this.dew);
    this.lamps.add(make(lampVertex, lampFragment, false));
    shared.uGlowMap.value = this.map.texture;
    stage.spares.push(() => {
      stage.renderer.setRenderTarget(this.map);
      stage.renderer.compile(this.lamps, this.eye);
      stage.renderer.setRenderTarget(null);
    });
  }
  /** amount 多少只，glow 照得多亮。天亮着的时候它们不出来 */
  set(amount: number, glow: number) {
    const up = this.mood.air.fly;
    this.level = amount * up;
    this.flies.visible = this.level > 0.01;
    this.dew.visible = this.mood.dew > 0.01;
    shared.uGlowInk.value.w = this.flies.visible ? glow * up * 3.4 : 0;
  }
  get awake() {
    return this.flies.visible || this.dew.visible;
  }
  /** near 是会吓到它们的东西 */
  tick(dt: number, near: { x: number; y: number; z: number; r: number }[]) {
    if (!this.awake) return;
    this.t += dt;
    const k = 1 - Math.exp(-dt * 7);
    this.scare.forEach((s, i) => {
      const b = near[i];
      if (!b) {
        s.w *= 1 - k;
        return;
      }
      if (s.w < 0.02) s.set(b.x, b.y, b.z, 0);
      const q = Math.min(1, k * 2);
      s.x += (b.x - s.x) * q;
      s.y += (b.y - s.y) * q;
      s.z += (b.z - s.z) * q;
      s.w += (b.r + 0.42 - s.w) * k;
    });
  }
  /** 测试用：停在固定的一刻 */
  freeze(at: number) {
    this.t = at;
    for (const v of this.scare) v.set(0, -9, 0, 0);
  }
  /** 每帧画之前：定好活动范围，把照亮草地的那张小图画出来 */
  frame() {
    if (!this.awake) {
      if (this.paper) shared.uGlowMap.value = this.paper.map.texture;
      return;
    }
    const o = this.spot(),
      wide = o.wide > 0.3,
      F = this.u.uFly.value,
      many = wide ? 40 + this.level ** 1.2 * (MANY - 40) : 8 + this.level * 60;
    if (wide) {
      F.set(o.x, o.z, 17, 17);
      this.u.uFlyNear.value.set(o.nx, o.nz, 6, 6);
    } else {
      F.set(0, 0, 2.75, 1.85);
      this.u.uFlyNear.value.copy(F);
    }
    this.u.uFlyK.value.set(this.t, many, wide ? 1 : 0, wide ? 0.55 : 0.2);
    this.u.uSize.value = this.stage.dots * 0.115;
    this.u.uDew.value = this.mood.dew;
    this.flies.geometry.setDrawRange(0, this.dew.visible ? MANY : Math.ceil(many));
    shared.uGlowAt.value.set(F.x, F.y, 0.5 / F.z, 0.5 / F.w);
    const p = this.paper,
      to = p?.map ?? this.map;
    shared.uGlowMap.value = to.texture;
    if (p) shared.uGlowTile.value.set(0, p.y / to.height, LAMP / to.width, LAMP / to.height);
    else shared.uGlowTile.value.set(0, 0, 1, 1);
    if (!this.flies.visible) return;
    if (p) {
      to.viewport.set(0, p.y, LAMP, LAMP);
      to.scissor.set(0, p.y, LAMP, LAMP);
      to.scissorTest = true;
    }
    const { renderer: r } = this.stage;
    offscreen(r, (onto) => {
      onto(to, "colour");
      r.render(this.lamps, this.eye);
    });
  }
}
