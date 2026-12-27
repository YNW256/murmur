import * as T from "three";
import { dice } from "../kit/clay";
import { cards, flatMaterial, tintFlat } from "../life/flat";
import type { Stage } from "../stage";
import type { Basin } from "./basin";
import { bobGlsl } from "./glsl-bob";
import { swellUniforms } from "./swell";

const MANY = 44,
  /** 一片漂多久才沉下去，秒 */ LAST = [38, 70],
  /** 秋天自己落下来的：一平方米几片，和几种颜色 */ THICK = 7,
  FALLEN = ["#d98a2b", "#c9602c", "#e0a93a", "#b8472f", "#cf7a35"];

const leafVertex = /* glsl */ `
${bobGlsl}
attribute vec4 aSpot; // xyz 在哪，w 朝哪
attribute vec4 aLeaf; // x 多大，y 长到几成，z 是花瓣（0）还是叶子（1），w 种子
attribute vec3 aInk;
varying vec2 vAt;
varying vec3 vInk;
varying float vKind;
void main() {
  float c = cos(aSpot.w), s = sin(aSpot.w);
  vec2 q = position.xy * vec2(1.0, 0.66) * aLeaf.x * aLeaf.y;
  vAt = position.xy;
  vInk = aInk;
  vKind = aLeaf.z;
  /* 两头微微翘起来，不是贴在水上的一张纸 */
  float curl = aLeaf.x * aLeaf.y * 0.13 * position.x * position.x;
  vWorld = aSpot.xyz + vec3(q.x * c + q.y * s, curl, q.y * c - q.x * s);
  /* 有波就跟着起伏：每个角各问各的，叶子自己就歪了 */
  vWorld.y += bobAt(vWorld.xz);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const leafParts = /* glsl */ `
varying vec2 vAt;
varying vec3 vInk;
varying float vKind;
vec4 flatInk() {
  /* 花瓣一头圆一头窄；叶子两头尖，中间一道浅脉 */
  float t = vAt.x * 0.5 + 0.5, wide = vKind > 0.5
    ? pow(max(0.0, sin(3.14159 * pow(clamp(t, 0.0, 1.0), 0.82))), 0.85) * 0.92
    : sqrt(max(0.0, 1.0 - pow(abs(t * 1.9 - 1.02), 2.2))) * mix(0.55, 1.0, t);
  float px = fwidth(vAt.y) + 1e-4, a = smoothstep(wide + px * 0.4, wide - px, abs(vAt.y));
  vec3 c = vInk * mix(0.8, 1.08, t) * mix(1.0, 0.86, step(0.0, vAt.y));
  if (vKind > 0.5) c = mix(c, vInk * 1.3, smoothstep(0.07 + px, 0.07 - px, abs(vAt.y)) * 0.55);
  return vec4(lit(c, 0.8), a * step(0.001, wide));
}
`;
const ink = new T.Color();
type Leaf = {
  x: number;
  z: number;
  yaw: number;
  spin: number;
  age: number;
  last: number;
  size: number;
  own: boolean;
  seed: number;
};

/** 漂在水上的花瓣和落叶：顺着水流，让风和波推着走，碰到岸就贴着岸 */
export class Adrift {
  private list: (Leaf | undefined)[] = Array.from({ length: MANY }, () => undefined);
  private c: ReturnType<typeof cards>;
  private luck = dice(5151);
  /** 秋天该有几片，见 fall */ private want = 0;
  private spots: [number, number][] = [];
  private basin?: Basin;
  constructor(private stage: Stage) {
    this.c = cards(
      stage,
      flatMaterial({ name: "pool-leaves", vertex: leafVertex, parts: leafParts, uniforms: swellUniforms }),
      MANY,
      { aSpot: 4, aLeaf: 4, aInk: 3 },
      { name: "pool-leaves", order: 2.5 },
    );
  }
  /** 水换了：漂到外面去的收掉，重新看哪里能落 */
  set(basin: Basin | undefined) {
    this.fresh = !this.basin;
    this.basin = basin;
    this.spots = [];
    if (!basin) {
      this.list.fill(undefined);
      this.c.mesh.visible = false;
      return;
    }
    const { w, h, cell, x0, z0, dist } = basin,
      hop = Math.max(1, Math.round(0.1 / cell));
    for (let j = 0; j < h; j += hop)
      for (let i = 0; i < w; i += hop)
        if (dist[j * w + i] > 0.035) this.spots.push([x0 + i * cell, z0 + j * cell]);
    this.list.forEach((l, i) => {
      if (l && (basin.at(l.x, l.z)?.d ?? -1) <= 0) this.list[i] = undefined;
    });
  }
  /** 入了几成秋：水上自己有几片落叶。刚有水的时候当场就有，后来入秋的一片片落 */
  fall(autumn: number) {
    this.want = Math.min(26, Math.round(this.spots.length * 0.01 * THICK * autumn));
    if (!this.fresh) return;
    this.fresh = false;
    while (this.mine < this.want && this.scatter(this.luck.of(2, 20)));
  }
  private fresh = false;
  private get mine() {
    return this.list.reduce((n, l) => n + (l?.own ? 1 : 0), 0);
  }
  private scatter(age = 0) {
    if (!this.spots.length) return false;
    const [x, z] = this.luck.pick(this.spots);
    return this.add(x, z, this.luck.of(0.034, 0.055), ink.set(this.luck.pick(FALLEN)), 1, age, true);
  }
  /** 落下来一片。leaf 是叶子（1）还是花瓣（0） */
  add(x: number, z: number, size: number, colour: T.Color, leaf: 0 | 1, age = 0, own = false) {
    if ((this.basin?.at(x, z)?.d ?? -1) <= 0.005) return false;
    let i = this.list.findIndex((l) => !l);
    if (i < 0) {
      /* 满了：让漂得最久的那片赶快沉下去，这一片就算了 */
      const old = this.list.reduce((a, b) => (a!.last - a!.age < b!.last - b!.age ? a : b))!;
      old.last = Math.min(old.last, old.age + 1.2);
      return false;
    }
    const r = this.luck;
    this.list[i] = {
      x,
      z,
      yaw: r() * 6.283,
      spin: r.of(-0.25, 0.25),
      age,
      last: r.of(LAST[0], LAST[1]),
      size: size * 0.5,
      own,
      seed: r(),
    };
    const { aInk, aLeaf } = this.c.data;
    aInk.setXYZ(i, colour.r, colour.g, colour.b);
    aLeaf.setXYZW(i, 0, 0, leaf, this.list[i]!.seed);
    aInk.needsUpdate = true;
    this.stage.requestRender();
    return true;
  }
  /** push 是风往哪推、多快（米每秒）；still 是这里冻住了没有；wave 是有东西刚从哪划过去 */
  tick(dt: number, push: [number, number], still: (x: number, z: number) => boolean) {
    const b = this.basin;
    if (!b) return;
    if (this.mine < this.want && this.luck() < dt * 0.7) this.scatter();
    const { aSpot, aLeaf } = this.c.data;
    let any = false;
    this.list.forEach((l, i) => {
      if (!l) return void aLeaf.setY(i, 0);
      const s = b.at(l.x, l.z);
      if (!s || l.age > l.last) {
        this.list[i] = undefined;
        return void aLeaf.setY(i, 0);
      }
      any = true;
      if (!still(l.x, l.z)) {
        /* 冻住的不走，也不沉 */
        l.age += dt;
        const wander = Math.sin(l.age * 0.4 + l.seed * 40) * 0.006,
          vx = s.flow[0] * 0.85 + push[0] * 0.8 + wander,
          vz = s.flow[1] * 0.85 + push[1] * 0.8 + Math.cos(l.age * 0.33 + l.seed * 20) * 0.006,
          x = l.x + vx * dt,
          z = l.z + vz * dt,
          d = b.at(x, z)?.d ?? -1;
        /* 离岸太近就贴着岸走 */
        if (d > 0.016 + l.size * 0.5 || d > s.d) [l.x, l.z] = [x, z];
        else {
          const e = 0.02,
            nx = (b.at(l.x + e, l.z)?.d ?? -1) - (b.at(l.x - e, l.z)?.d ?? -1),
            nz = (b.at(l.x, l.z + e)?.d ?? -1) - (b.at(l.x, l.z - e)?.d ?? -1),
            m = Math.hypot(nx, nz) || 1,
            along = (vx * -nz + vz * nx) / m;
          l.x += ((-nz / m) * along + (nx / m) * 0.004) * dt;
          l.z += ((nx / m) * along + (nz / m) * 0.004) * dt;
        }
        l.yaw += (l.spin + Math.hypot(...s.flow) * 2 * Math.sign(l.spin)) * dt;
      }
      const grown = Math.min(1, l.age / 0.5) * Math.min(1, Math.max(0, (l.last - l.age) / 1.2));
      aSpot.setXYZW(i, l.x, s.level + 0.003, l.z, l.yaw);
      aLeaf.setX(i, l.size);
      aLeaf.setY(i, grown);
    });
    this.c.g.instanceCount = MANY;
    this.c.mesh.visible = any;
    if (any) {
      tintFlat(this.stage);
      aSpot.needsUpdate = aLeaf.needsUpdate = true;
    }
  }
}
