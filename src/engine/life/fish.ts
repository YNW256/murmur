import { dice } from "../kit/clay";
import type { Stage } from "../stage";
import type { Basin } from "../water/basin";
import { cards, flatMaterial } from "./flat";

const FISH = 3,
  RINGS = 12,
  /** 一圈涟漪散开多久，秒 */ SPREAD = 2.6;

/* 鱼影：水面下一条暗影，头圆尾细，身子一节一节地摆。画在水面后面，盖着薄薄一层，所以看着是在水里 */
const fishVertex = /* glsl */ `
attribute vec4 aFish; // xyz 在哪，w 朝哪
attribute vec4 aSwim; // x 多长，y 摆到哪了，z 摆多大，w 有多实
varying float vSolid, vSide, vLong;
void main() {
  float t = position.x, side = position.y; // t 从头到尾
  float body = 0.17 * pow(max(0.0, sin(3.14159 * pow(min(1.0, t / 0.8), 0.62))), 0.8), tail = smoothstep(0.76, 1.0, t) * 0.15;
  float w = max(body, max(tail, 0.022)), bend = sin(aSwim.y - t * 4.2) * aSwim.z * (0.12 + t * t);
  vec2 q = vec2(0.45 - t + (t > 0.97 ? -0.05 * abs(side) + 0.04 : 0.0), side * w + bend) * aSwim.x;
  float c = cos(aFish.w), s = sin(aFish.w);
  vWorld = aFish.xyz + vec3(q.x * s + q.y * c, 0.0, q.x * c - q.y * s);
  vSolid = aSwim.w;
  vSide = side;
  vLong = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const fishParts = /* glsl */ `
varying float vSolid, vSide, vLong;
vec4 flatInk() {
  float px = fwidth(vSide) * 1.2, a = smoothstep(1.0, 1.0 - px, abs(vSide));
  /* 背上一道更深 */
  float back = smoothstep(0.42 + px, 0.42 - px, abs(vSide)) * step(vLong, 0.8);
  return vec4(lit(mix(vec3(0.14, 0.33, 0.37), vec3(0.09, 0.24, 0.3), back), 0.35), a * vSolid);
}
`;
const strip = (): [number[], number[]] => {
  const pos: number[] = [],
    idx: number[] = [],
    n = 14;
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) pos.push(i / n, s, 0);
  for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return [pos, idx];
};

/* 涟漪：一两圈断断续续的白线，和水边的白线是同一种画法，越散越淡 */
const ringVertex = /* glsl */ `
attribute vec4 aRing; // xyz 在哪，w 散开了几成
attribute vec2 aWave; // x 散到多大，y 种子
varying vec2 vAt;
varying vec3 vWave;
void main() {
  vAt = position.xy * aWave.x;
  vWave = vec3(aRing.w, aWave);
  vWorld = aRing.xyz + vec3(vAt.x, 0.0, vAt.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const ringParts = /* glsl */ `
varying vec2 vAt;
varying vec3 vWave;
float ringLine(float l, float at, float thick, float px, float gap) {
  return smoothstep(thick + px, thick - px, abs(l - at)) * gap;
}
vec4 flatInk() {
  float t = vWave.x, l = length(vAt), a = atan(vAt.y, vAt.x), px = max(length(fwidth(vAt)) * 0.5, 1e-4);
  float R = vWave.y * 0.92 * (1.0 - pow(1.0 - t, 2.2)), fade = pow(1.0 - t, 1.3);
  float broken = sin(a * 2.0 + vWave.z * 40.0) + 0.6 * sin(a * 5.0 - vWave.z * 23.0 + t * 2.0);
  float k = ringLine(l, R, 0.0052 * fade + 0.0016, px, smoothstep(-1.1, -0.6, broken));
  if (t > 0.12) k = max(k, 0.7 * ringLine(l, R * 0.58, 0.004 * fade + 0.001, px, smoothstep(-0.5, 0.1, -broken)));
  return vec4(lit(vec3(0.93, 0.98, 0.97), 0.75), k * fade * 0.85);
}
`;

type Fish = {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  beat: number;
  /** 还要多久：正的是在游，负的是藏着 */ left: number;
  out: number;
  size: number;
  r: ReturnType<typeof dice>;
};
type Ring = { x: number; z: number; y: number; t: number; size: number; seed: number };
/** 水里偶尔游过的鱼影、偶尔一圈涟漪。水面本身一点不改，只在上面加 */
export class Fishes {
  private fish: Fish[] = Array.from({ length: FISH }, (_, i) => ({
    x: 0,
    z: 0,
    yaw: 0,
    speed: 0.2,
    beat: i * 2,
    left: -0.6 - i * 3.5,
    out: 0,
    size: 0.2 + 0.035 * ((i * 2) % 3),
    r: dice(i * 91 + 13),
  }));
  private rings: Ring[] = [];
  private b: ReturnType<typeof cards>;
  private w: ReturnType<typeof cards>;
  private basin?: Basin;
  /** 够深、鱼能去的地方 */ private deep: [number, number][] = [];
  private next = 1.5;
  private luck = dice(404);
  constructor(stage: Stage) {
    const at = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 },
      fish = flatMaterial({ name: "life-fish", vertex: fishVertex, parts: fishParts }),
      ring = flatMaterial({ name: "life-ring", vertex: ringVertex, parts: ringParts });
    Object.assign(fish, at);
    Object.assign(ring, at);
    this.b = cards(
      stage,
      fish,
      FISH,
      { aFish: 4, aSwim: 4 },
      { name: "life-fish", order: 2.3, shape: strip() },
    );
    this.w = cards(stage, ring, RINGS, { aRing: 4, aWave: 2 }, { name: "life-rings", order: 2.4 });
  }
  /** 水换了：重新看一遍哪里够深。返回水边能停蜻蜓的地方 */
  set(basin: Basin | undefined) {
    this.basin = basin;
    this.deep = [];
    this.rings = [];
    for (const f of this.fish) {
      f.out = 0;
      f.left = -0.6 - f.r() * 5;
    }
    const pads: { x: number; y: number; z: number; r: number }[] = [];
    if (!basin) return pads;
    const { w, h, cell, x0, z0, dist, level } = basin,
      hop = Math.max(1, Math.round(0.07 / cell)),
      r = dice(w * 31 + h);
    for (let j = 0; j < h; j += hop)
      for (let i = 0; i < w; i += hop) {
        const k = j * w + i,
          d = dist[k];
        if (d > 0.085) this.deep.push([x0 + i * cell, z0 + j * cell]);
        if (d > 0.02 && d < 0.16 && r() < 0.12)
          pads.push({ x: x0 + i * cell, y: level[k], z: z0 + j * cell, r: 0.05 });
      }
    /* 抽一些出来就够了 */
    while (pads.length > 40) pads.splice(Math.floor(r() * pads.length), 1);
    return pads;
  }
  /** 涟漪交给水面自己去传，见 water/swell.ts。没接上就画一圈白线 */ wave?: (
    x: number,
    z: number,
    size: number,
  ) => void;
  /** 起一圈涟漪 */
  ripple(x: number, z: number, size = 0.16) {
    const s = this.basin?.at(x, z);
    if (!s || s.d <= 0.01) return;
    if (this.wave) return this.wave(x, z, size);
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({ x, z, y: s.level + 0.002, t: 0, size, seed: this.luck() });
  }
  tick(dt: number, much: number, sees: (x: number, y: number, z: number, r: number) => boolean) {
    const b = this.basin;
    if (!b || (much <= 0.01 && !this.rings.length)) {
      this.b.mesh.visible = this.w.mesh.visible = false;
      return false;
    }
    if (much > 0.01 && this.deep.length) {
      this.next -= dt;
      if (this.next <= 0) {
        this.next = this.luck.of(1.6, 5) / (0.3 + much * 1.4);
        const [x, z] = this.luck.pick(this.deep);
        if (sees(x, 0, z, 0.3)) this.ripple(x, z, this.luck.of(0.1, 0.2));
      }
    }
    const many = Math.min(FISH, this.deep.length > 12 ? Math.ceil(much * 3) : 0);
    let k = 0;
    this.fish.forEach((f, i) => {
      if (i >= many && f.out < 0.01) return;
      f.left -= dt;
      if (f.left < 0 && f.out < 0.01) {
        /* 藏着：等够了，从随便哪处深的地方浮出来 */
        if (f.left > -1.2 - (1 - much) * 9 * (0.4 + (i % 2) * 0.6)) return;
        const [x, z] = f.r.pick(this.deep);
        f.x = x;
        f.z = z;
        f.yaw = f.r() * 6.28;
        f.left = f.r.of(4, 9);
      }
      this.swim(f, dt, b);
      const s = b.at(f.x, f.z);
      if (!s) return;
      const want = f.left > 0 && i < many && s.d > 0.03 ? 1 : 0;
      f.out += (want - f.out) * (1 - Math.exp(-dt * 1.8));
      if (f.out < 0.01) {
        if (f.left > 0 && !want) f.left = 0;
        return;
      }
      this.b.data.aFish.setXYZW(k, f.x, s.level + 0.001, f.z, f.yaw);
      this.b.data.aSwim.setXYZW(k, f.size, f.beat, 0.08 + 0.15 * Math.min(1, f.speed / 0.35), 0.62 * f.out);
      k++;
    });
    this.b.g.instanceCount = k;
    this.b.mesh.visible = k > 0;
    if (k) this.b.data.aFish.needsUpdate = this.b.data.aSwim.needsUpdate = true;

    this.rings = this.rings.filter((r) => (r.t += dt / SPREAD) < 1);
    this.rings.forEach((r, i) => {
      this.w.data.aRing.setXYZW(i, r.x, r.y, r.z, r.t);
      this.w.data.aWave.setXY(i, r.size, r.seed);
    });
    this.w.g.instanceCount = this.rings.length;
    this.w.mesh.visible = this.rings.length > 0;
    if (this.rings.length) this.w.data.aRing.needsUpdate = this.w.data.aWave.needsUpdate = true;
    return true;
  }
  /** 往深处游：前面要靠岸了就拐弯；一下快一下慢，摆尾也跟着快慢 */
  private swim(f: Fish, dt: number, b: Basin) {
    const far = 0.2,
      feel = (a: number) => b.at(f.x + Math.sin(f.yaw + a) * far, f.z + Math.cos(f.yaw + a) * far)?.d ?? -1,
      left = feel(0.7),
      right = feel(-0.7),
      ahead = feel(0),
      tight = Math.max(0, 1 - ahead / 0.13);
    let turn = 0.5 * Math.sin(f.beat * 0.13 + f.size * 70);
    if (tight > 0) turn += (left > right ? 1 : -1) * (1.2 + tight * 3.4);
    const flow = b.at(f.x, f.z)?.flow ?? [0, 0];
    /* 溪水里：顺着水或者顶着水游，不横在中间打转 */
    if (Math.hypot(...flow) > 0.02) turn += 1.6 * Math.sin(2 * (Math.atan2(flow[0], flow[1]) - f.yaw));
    f.yaw += turn * dt;
    const push = 0.5 + 0.5 * Math.sin(f.beat * 0.21 + f.size * 200),
      want = 0.09 + 0.26 * push ** 3 - tight * 0.05;
    f.speed += (want - f.speed) * (1 - Math.exp(-dt * (want > f.speed ? 5 : 1.1)));
    f.beat += dt * (4 + f.speed * 34);
    f.x += (Math.sin(f.yaw) * f.speed + flow[0] * 0.3) * dt;
    f.z += (Math.cos(f.yaw) * f.speed + flow[1] * 0.3) * dt;
  }
}
