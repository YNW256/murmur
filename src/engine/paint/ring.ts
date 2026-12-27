import * as T from "three";
import { landGlsl } from "../material/glsl-land";
import { meadowGlsl } from "../material/glsl-meadow";
import { shared } from "../material/shared";
import type { Stage } from "../stage";
import { sendTufts } from "./tufts-gpu";

/**
 * 笔的光标：一圈虚线贴在地上，跟着坡起伏。线在屏幕上总是一样粗。
 * 盖在草上面画，才不会被草挡得断断续续。
 */
const vertex = /* glsl */ `
${meadowGlsl}${landGlsl}
uniform vec4 uRing; // xy 圆心，z 半径，w 露出来几成
varying vec2 vP, vAt;
void main() {
  vP = position.xy * 1.5;
  vec2 p = uRing.xy + vP * uRing.z;
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, (uLandWide < 0.5 ? max(landHeight(p), -0.03) : landHeight(p)) + 0.015, p.y, 1.0);
}
`;
const fragment = /* glsl */ `
uniform vec4 uRing;
uniform vec3 uInk, uEdge;
uniform float uTurn, uDown, uPixel, uFlow, uHard, uSift, uReach, uGlow;
uniform sampler2D uPaintTuft;
uniform vec4 uPaintAt;
varying vec2 vP, vAt;
/* 离一段段圆头短线有多远，单位是半径 */
float dashes(vec2 p, float n, float gap) {
  float a = atan(p.y, p.x) + uTurn, w = 6.2831853 / n;
  float s = (fract(a / w) - 0.5) * w, r = length(p);
  float along = max(abs(s) - w * 0.5 * (1.0 - gap), 0.0);
  return length(vec2(along * r, r - 1.0));
}
void main() {
  float px = max(length(vec2(dFdx(vP.x), dFdx(vP.y))), length(vec2(dFdy(vP.x), dFdy(vP.y)))), r = length(vP);
  float n = floor(clamp(6.2831853 / (px * 19.0 * uPixel), 8.0, 40.0));
  float d = dashes(vP, n, 0.56), wide = px * uPixel * mix(1.6, 2.1, uDown);
  float line = 1.0 - smoothstep(wide - px, wide + px, d);
  float halo = 1.0 - smoothstep(wide + px * uPixel * 0.6, wide + px * uPixel * 2.6, d);
  /* 里面铺一层很淡的颜色，靠边浓一点 */
  float wash = (1.0 - smoothstep(1.0 - px, 1.0 + px, r)) * mix(0.05, 0.2, r * r) * mix(1.0, 0.45, uDown);
  float inner = 0.0;
  if (uFlow < 0.995 || uHard < 0.995) {
    /* 刷这一遍，圈里会落在哪几撮上。uSift 1 是种草，-1 是擦成泥土，0 是别的 */
    float core = min(uHard, 0.9 * uReach);
    float v = uFlow * pow(clamp((uReach - r) / (uReach - core), 0.0, 1.0), 1.15);
    float luck = texture2D(uPaintTuft, vAt * uPaintAt.w).r;
    float t = ((uSift < 0.0 ? 1.0 - v : v) * 1.22 - 0.03 - luck) * (uSift < 0.0 ? -1.0 : 1.0);
    float w = fwidth(t) + 0.01, spots = smoothstep(-w, w, t) * step(0.004, v) * 0.42 * mix(1.0, 0.6, uDown);
    wash = mix(v * 0.34, spots, abs(uSift));
    /* 软的笔里面再点一圈小点：从这里开始往外变稀 */
    if (core > 0.07 && core < 0.88) {
      float m = floor(clamp(6.2831853 * core / (px * 9.0 * uPixel), 7.0, 60.0)), a = atan(vP.y, vP.x) / 6.2831853 * m;
      vec2 q = vec2((fract(a) - 0.5) / m * 6.2831853 * r, r - core);
      float s = length(q), big = px * uPixel * 1.35;
      inner = (1.0 - smoothstep(big - px, big + px, s)) * 0.85 * (1.0 - smoothstep(0.8, 0.88, core));
    }
  }
  /* 首尾碰上了：整个圈亮起来 */
  wash = max(wash, (1.0 - smoothstep(1.0 - px, 1.0 + px, r)) * uGlow * mix(0.3, 0.62, r * r));
  float dotAt = 1.0 - smoothstep(px * uPixel * 1.6, px * uPixel * 2.8, r);
  vec3 c = mix(uEdge, uInk, max(max(line, inner), dotAt * (1.0 - uDown)));
  float a = max(max(max(line, inner), halo * 0.34), dotAt * (1.0 - uDown) * 0.9);
  c = mix(uInk, c, a / max(a + wash * (1.0 - a), 1e-4));
  gl_FragColor = vec4(c, (a + wash * (1.0 - a)) * uRing.w);
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
}
`;
export class Ring {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private u = {
    uRing: { value: new T.Vector4(0, 0, 0.3, 0) },
    uInk: { value: new T.Color("#fffdf2") },
    uEdge: { value: new T.Color("#2c4229") },
    uTurn: { value: 0 },
    uDown: { value: 0 },
    uPixel: { value: 1 },
    uFlow: { value: 1 },
    uHard: { value: 1 },
    uSift: { value: 0 },
    uReach: { value: 1 },
    uGlow: { value: 0 },
  };
  /** 该是什么样；眼前的样子每帧往这里靠 */
  private goal = { r: 0.3, on: 0, down: 0, flow: 1, hard: 1, reach: 1, ink: new T.Color("#fffdf2") };
  /** 圈画在光标哪儿，和被吸住、放开时还差多远 */ private spot = new T.Vector2();
  private off = new T.Vector2();
  private held = false;
  private glow = 0;
  private kick = 0;
  private speed = 0;
  constructor(private stage: Stage) {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2, 40, 40),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: T.DoubleSide,
        uniforms: { ...shared, ...this.u },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 120;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
    stage.movers.push((dt) => this.tick(dt));
  }
  /** 挪到 (x, z)，半径 r。faint 是淡淡的：这里放不下。held 是被这一点吸住了，滑过去，不跳 */
  at(x: number, z: number, r: number, faint = false, held = false) {
    const q = this.u.uRing.value;
    /* 刚出来时直接就位，不从别处飞过来 */
    if (this.goal.on === 0 && q.w < 0.02) {
      q.z = r;
      this.off.set(0, 0);
    } else if (held !== this.held) this.off.set(q.x - x, q.y - z);
    this.held = held;
    this.spot.set(x, z);
    q.x = x + this.off.x;
    q.y = z + this.off.y;
    this.goal.r = r;
    this.show(true, faint);
  }
  show(on: boolean, faint = false) {
    const to = on ? (faint ? 0.32 : 1) : 0;
    if (this.goal.on === to) return void this.stage.requestRender();
    this.goal.on = to;
    if (on) this.mesh.visible = true;
    this.stage.requestRender();
  }
  /** 亮起来：在这儿松手，圈里就会铺满 */
  light(on: boolean) {
    if (this.glow === +on) return;
    this.glow = +on;
    if (on) {
      this.speed += 5;
      this.u.uGlow.value = 1.7;
    }
    this.stage.requestRender();
  }
  press(down: boolean) {
    this.goal.down = +down;
    this.speed += down ? -5 : 3.4;
    this.stage.requestRender();
  }
  ink(c: string) {
    this.goal.ink.set(c);
    this.speed += 2.2;
    this.stage.requestRender();
  }
  /** 软硬、刷一遍加几成。sift：1 是种草，-1 是擦成泥土，0 是别的 */
  feel(hard: number, flow: number, reach: number, sift: number) {
    if (hard < 1 || flow < 1) sendTufts();
    this.goal.hard = hard;
    this.goal.flow = flow;
    this.u.uSift.value = sift;
    this.goal.reach = reach;
    this.stage.requestRender();
  }
  private tick(dt: number) {
    if (!this.mesh.visible) return false;
    const { goal, u } = this,
      q = u.uRing.value,
      k = 1 - Math.exp(-dt * 22),
      was = q.z;
    /* 按下和换工具时弹一下 */
    this.speed += (-this.kick * 420 - this.speed * 26) * dt;
    this.kick += this.speed * dt;
    this.off.multiplyScalar(Math.exp(-dt * 24));
    q.x = this.spot.x + this.off.x;
    q.y = this.spot.y + this.off.y;
    u.uGlow.value += (this.glow - u.uGlow.value) * (1 - Math.exp(-dt * 7));
    q.z += (goal.r * (1 + this.kick) - q.z) * Math.min(1, k * 1.6);
    q.w += (goal.on - q.w) * k;
    u.uDown.value += (goal.down - u.uDown.value) * k;
    u.uInk.value.lerp(goal.ink, k);
    u.uFlow.value += (goal.flow - u.uFlow.value) * k;
    u.uHard.value += (goal.hard - u.uHard.value) * k;
    u.uReach.value += (goal.reach - u.uReach.value) * k;
    u.uTurn.value += dt * 1.6 * u.uDown.value;
    u.uPixel.value = this.stage.renderer.getPixelRatio();
    if (!goal.on && q.w < 0.01) {
      q.w = 0;
      this.mesh.visible = false;
      return false;
    }
    return (
      Math.abs(goal.on - q.w) > 0.004 ||
      goal.down > 0 ||
      this.off.lengthSq() > 1e-6 ||
      Math.abs(this.glow - u.uGlow.value) > 0.004 ||
      u.uDown.value > 0.004 ||
      Math.abs(goal.flow - u.uFlow.value) > 0.002 ||
      Math.abs(goal.hard - u.uHard.value) > 0.002 ||
      Math.abs(was - q.z) > 1e-5 ||
      Math.abs(this.speed) > 0.004
    );
  }
}
