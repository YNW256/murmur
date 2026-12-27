import * as T from "three";
import type { Stage } from "../stage";

/** 最多多少点。满了就顶掉最早的 */
const MANY = 120;
/**
 * 火星：球滚过火堆、手从火苗里划过去，溅起来的几点。往上窜一下，被风带着飘，越来越暗。
 * 放出去时就定好从哪到哪，之后每帧只告诉显卡几点了。
 */
export class Sparks {
  private time = { value: 0 };
  private high = { value: 1 };
  private from = attr(4);
  private way = attr(4);
  private next = 0;
  private till = 0;
  private mesh: T.Points;
  constructor(private stage: Stage) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(MANY * 3), 3));
    g.setAttribute("aFrom", this.from);
    g.setAttribute("aWay", this.way);
    g.setDrawRange(0, 0);
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        name: "life-sparks",
        uniforms: { uT: this.time, uHigh: this.high },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: /* glsl */ `
attribute vec4 aFrom, aWay; // from：从哪、什么时候；way：往哪飞多快（米每秒）、亮多久
uniform float uT, uHigh;
varying float vHot;
void main() {
  float age = uT - aFrom.w, q = clamp(age / aWay.w, 0.0, 1.0);
  /* 一开始窜得快，马上慢下来，再被热气托着往上飘 */
  float go = (1.0 - exp(-age * 4.5)) / 4.5;
  vec3 p = aFrom.xyz + aWay.xyz * go + vec3(0.0, 0.1 * age - 0.05 * age * age, 0.0);
  p.xz += 0.02 * vec2(sin(age * 9.0 + aFrom.x * 90.0), cos(age * 7.0 + aFrom.z * 90.0)) * q;
  vHot = age < 0.0 || q >= 1.0 ? 0.0 : 1.0 - q * q;
  vec4 e = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * e;
  gl_PointSize = vHot > 0.0 ? max(1.5, uHigh * 0.017 * (0.55 + 0.45 * vHot) / -e.z) : 0.0;
}`,
        fragmentShader: /* glsl */ `
varying float vHot;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0 || vHot <= 0.0) discard;
  float core = smoothstep(0.55, 0.3, r), halo = pow(1.0 - r, 2.0) * 0.45;
  gl_FragColor = vec4((mix(vec3(0.95, 0.3, 0.08), vec3(1.0, 0.78, 0.36), vHot) * core + vec3(1.0, 0.45, 0.12) * halo) * min(1.0, vHot * 1.6), 1.0);
}`,
      }),
    );
    this.mesh.name = "life-sparks";
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    stage.scene.add(this.mesh);
  }
  /** 从 (x, y, z) 溅起来一点，往 (vx, vy, vz) 飞，亮 last 秒 */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, last: number, wait = 0) {
    const i = this.next;
    this.next = (i + 1) % MANY;
    this.from.setXYZW(i, x, y, z, this.time.value + wait);
    this.way.setXYZW(i, vx, vy, vz, last);
    this.from.needsUpdate = this.way.needsUpdate = true;
    this.till = Math.max(this.till, this.time.value + wait + last);
    const g = this.mesh.geometry;
    g.setDrawRange(0, Math.max(g.drawRange.count, i + 1));
    this.mesh.visible = true;
  }
  tick(dt: number) {
    if (!this.mesh.visible) return false;
    if (this.time.value >= this.till) {
      this.clear();
      return false;
    }
    const { camera, renderer } = this.stage;
    this.high.value =
      renderer.domElement.height /
      (2 * Math.tan((((camera as T.PerspectiveCamera).fov / 2) * Math.PI) / 180));
    this.time.value += dt;
    return true;
  }
  clear() {
    this.time.value = this.till = this.next = 0;
    this.mesh.visible = false;
    this.mesh.geometry.setDrawRange(0, 0);
  }
}
const attr = (n: number) => {
  const a = new T.BufferAttribute(new Float32Array(MANY * n), n);
  a.setUsage(T.DynamicDrawUsage);
  return a;
};
