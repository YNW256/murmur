import { dice } from "../kit/clay";
import { cards, flatMaterial, tintFlat } from "../life/flat";
import type { Stage } from "../stage";

const MANY = 72,
  /** 冰上的细痕最多留多少段，满了先擦最早的 */ MARKS = 220,
  G = 6.2,
  clock = { value: 0 };

/* 一颗水珠：抛出去、落回水面。往上时拉长一点，快落下时圆 */
const dropVertex = /* glsl */ `
attribute vec4 aFrom; // xyz 从哪出来，w 什么时候
attribute vec4 aWay;  // xyz 多快，w 多大
uniform float uClock;
varying vec2 vAt;
void main() {
  float t = uClock - aFrom.w;
  vec3 go = aWay.xyz - vec3(0.0, ${G.toFixed(1)} * t, 0.0), at = aFrom.xyz + aWay.xyz * t - vec3(0.0, ${(G / 2).toFixed(1)} * t * t, 0.0);
  float live = step(0.0, t) * step(aFrom.y - 0.012, at.y) * smoothstep(0.0, 0.05, t), fast = length(go);
  vec3 eye = normalize(cameraPosition - at), up = normalize(go + vec3(0.0, 1e-3, 0.0)), side = normalize(cross(up, eye));
  vAt = position.xy;
  vWorld = at + (side * position.x + cross(eye, side) * position.y * (1.0 + 0.45 * min(1.0, fast / 1.6))) * aWay.w * live;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const dropParts = /* glsl */ `
varying vec2 vAt;
vec4 flatInk() {
  float d = length(vAt), px = fwidth(d);
  /* 两块颜色：底下偏青，上面一弯亮的 */
  float shine = smoothstep(px, -px, length(vAt - vec2(-0.2, 0.26)) - 0.42);
  return vec4(lit(mix(vec3(0.55, 0.82, 0.84), vec3(0.95, 1.0, 0.99), shine), 0.7), smoothstep(1.0, 1.0 - px * 1.5, d) * 0.92);
}
`;
/* 冰上的细痕：一小段一小段的浅线，两头圆 */
const markVertex = /* glsl */ `
attribute vec4 aLine; // xy 从哪，zw 到哪
attribute vec4 aHow;  // x 多高，y 多宽，z 多清楚
uniform float uThaw;
varying vec3 vMark;
void main() {
  vec2 d = aLine.zw - aLine.xy;
  float l = max(length(d), 1e-4);
  vec2 u = d / l, p = mix(aLine.xy, aLine.zw, position.x * 0.5 + 0.5) + u * position.x * aHow.y + vec2(-u.y, u.x) * position.y * aHow.y;
  vMark = vec3(position.y, position.x * (0.5 * l + aHow.y) / aHow.y, aHow.z * uThaw);
  vMark.y = sign(vMark.y) * max(0.0, abs(vMark.y) - 0.5 * l / aHow.y);
  vWorld = vec3(p.x, aHow.x, p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const markParts = /* glsl */ `
varying vec3 vMark;
vec4 flatInk() {
  float d = length(vMark.xy), px = fwidth(d);
  return vec4(lit(vec3(0.95, 1.0, 1.0), 0.75), smoothstep(1.0 + px * 0.5, 1.0 - px, d) * vMark.z * min(1.0, 0.9 / max(px, 0.01)));
}
`;

/** 溅起来的水珠，和球在冰上滑出来的细痕 */
export class Splash {
  private drops: ReturnType<typeof cards>;
  private marks: ReturnType<typeof cards>;
  private luck = dice(909);
  private next = 0;
  private nth = 0;
  private until = -1;
  private thaw = { value: 1 };
  constructor(private stage: Stage) {
    this.drops = cards(
      stage,
      flatMaterial({ name: "pool-drops", vertex: dropVertex, parts: dropParts, uniforms: { uClock: clock } }),
      MANY,
      { aFrom: 4, aWay: 4 },
      { name: "pool-drops", order: 5 },
    );
    const m = flatMaterial({
      name: "pool-marks",
      vertex: markVertex,
      parts: markParts,
      uniforms: { uThaw: this.thaw },
    });
    Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.marks = cards(stage, m, MARKS, { aLine: 4, aHow: 4 }, { name: "pool-marks", order: 2.2 });
  }
  /** 在 (x, y, z) 溅起一圈。r 是砸下来的东西多大，k 是多猛（1 是从半空掉下来），(vx, vz) 是它往哪走 */
  burst(x: number, y: number, z: number, r: number, k: number, vx = 0, vz = 0) {
    const n = Math.min(22, Math.round(7 + k * 10)),
      { luck: q } = this,
      { aFrom, aWay } = this.drops.data;
    for (let i = 0; i < n; i++) {
      const a = ((i + q.of(-0.3, 0.3)) / n) * 6.283,
        inner = i % 4 === 0,
        out = (inner ? q.of(0.1, 0.3) : q.of(0.45, 0.8)) * (0.6 + 0.5 * k),
        o = this.next++ % MANY;
      aFrom.setXYZW(o, x + Math.cos(a) * r * 0.8, y, z + Math.sin(a) * r * 0.8, clock.value + q.of(0, 0.05));
      aWay.setXYZW(
        o,
        Math.cos(a) * out + vx * 0.35,
        (inner ? q.of(1.3, 1.8) : q.of(0.8, 1.35)) * (0.55 + 0.5 * k),
        Math.sin(a) * out + vz * 0.35,
        (inner ? q.of(0.016, 0.027) : q.of(0.009, 0.022)) * (0.75 + 0.35 * k),
      );
    }
    aFrom.needsUpdate = aWay.needsUpdate = true;
    this.drops.g.instanceCount = MANY;
    this.until = clock.value + 1.4;
    this.stage.requestRender();
  }
  /** 冰上留一道痕 */
  scratch(ax: number, az: number, bx: number, bz: number, y: number, wide: number, much: number) {
    const { aLine, aHow } = this.marks.data,
      i = this.nth++ % MARKS;
    aLine.setXYZW(i, ax, az, bx, bz);
    aHow.setXYZW(i, y + 0.0015, wide, much, 0);
    aLine.needsUpdate = aHow.needsUpdate = true;
    this.marks.g.instanceCount = Math.min(MARKS, this.nth);
  }
  /** 冰化了多少，痕就淡多少；全化了就擦掉 */
  melt(frozen: number) {
    this.thaw.value = Math.min(1, Math.max(0, (frozen - 0.45) / 0.3));
    if (this.nth && !this.thaw.value) {
      this.nth = 0;
      this.marks.g.instanceCount = 0;
    }
    this.marks.mesh.visible = this.nth > 0;
  }
  /** 往前推。返回还有没有在飞的 */
  tick(dt: number) {
    const live = this.until > clock.value;
    this.drops.mesh.visible = live;
    if (live) {
      clock.value += dt;
      tintFlat(this.stage);
    } else if (this.nth) tintFlat(this.stage);
    return live;
  }
}
