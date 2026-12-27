import * as T from "three";
import type { Stage } from "../stage";
import { cards, flatMaterial } from "./flat";

/** 一个烟囱最多几团，最多几个烟囱 */
const PUFFS = 9,
  STACKS = 12,
  /** 一团烟从冒出来到散掉，秒 */ LAST = 6.5;

/*
 * 炊烟：一团一团圆圆的平色块，每团由三四个圆拼成，像小朋友剪的云。
 * 从烟囱口鼓出来，先快后慢地往上，越飘越大、越来越淡，顺着风弯过去。位置全按时间算，主线程不碰。
 */
const vertex = /* glsl */ `
attribute vec4 aVent;  // xyz 烟囱口，w 口有多大
attribute vec3 aPuff;  // x 第几团（0 到 1），y 种子，z 这个烟囱几时点着的
uniform vec4 uSmoke;   // x 时间，y 多少，zw 风往哪吹、多大
varying vec2 vAt;
varying float vAge, vLuck, vPx;
float puffHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float go = uSmoke.x / ${LAST.toFixed(1)} + aPuff.x + aPuff.y, t = fract(go), turn = floor(go) + aPuff.x * 17.0 + aPuff.y * 91.0;
  vLuck = puffHash(turn);
  vAge = t;
  /* 少的时候隔几团空一团 */
  float here = step(puffHash(turn + 3.7), 0.25 + uSmoke.y * 0.85)
    /* 刚点着：点着以前冒的都不算，从第一团开始慢慢接上 */
    * step(aPuff.z, uSmoke.x - t * ${LAST.toFixed(1)});
  float k = aVent.w / 0.055, high = mix(0.8, 1.25, uSmoke.y) * k;
  /* 出口时憋着一口气，鼓一下就慢下来 */
  float up = (1.0 - pow(1.0 - t, 1.7)) * high;
  vec2 blow = uSmoke.zw * (0.25 * t + 1.15 * t * t) * high;
  vec2 side = vec2(cos(vLuck * 6.28), sin(vLuck * 6.28)) * (0.05 + 0.13 * t) * t * k + 0.03 * k * t * sin(t * 9.0 + vLuck * 6.0);
  vec3 p = aVent.xyz + vec3(blow.x + side.x, up, blow.y + side.y);
  /* 越来越大；刚冒出来那一下像吹泡泡，会鼓过头再收一点 */
  float r = aVent.w * mix(1.35, 4.8, pow(t, 0.75)) * mix(0.82, 1.18, vLuck);
  r *= min(1.0, t * 14.0) * (1.0 + 0.16 * sin(min(1.0, t * 7.0) * 3.14159)) * here;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vAt = position.xy * 1.35;
  vWorld = p + (right * vAt.x + top * vAt.y) * r;
  vec4 m = viewMatrix * vec4(vWorld, 1.0);
  /* 一个像素折合多少，边才不起锯齿也不发虚 */
  vPx = max(0.012, -m.z * 0.0011 / max(r, 1e-3));
  gl_Position = projectionMatrix * m;
  if (r <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const parts = /* glsl */ `
varying vec2 vAt;
varying float vAge, vLuck, vPx;
/* 三个小圆围着一个大圆，圆和圆之间抹一点，不留尖角 */
float blob(vec2 p, float turn) {
  float d = length(p) - 0.64;
  for (int i = 0; i < 4; i++) {
    float a = turn + float(i) * 1.5708 + 0.5 * sin(turn * 3.0 + float(i) * 2.0);
    float e = length(p - vec2(cos(a), sin(a)) * 0.52) - mix(0.38, 0.52, fract(turn * 1.7 + float(i) * 0.37));
    float h = clamp(0.5 + 0.5 * (d - e) / 0.06, 0.0, 1.0);
    d = mix(d, e, h) - 0.06 * h * (1.0 - h);
  }
  return d;
}
vec4 flatInk() {
  float turn = vLuck * 6.28 + vAge * 0.9, d = blob(vAt, turn);
  float a = smoothstep(vPx, -vPx, d);
  /* 两层平色：受光的上半边亮，下半边一弯浅灰蓝 */
  float lower = smoothstep(vPx, -vPx, -blob(vAt + vec2(0.17, -0.24), turn));
  /* 浅灰里带一点蓝：天是米白的、是淡蓝的，都衬得出来 */
  vec3 c = mix(vec3(0.79, 0.77, 0.75), vec3(0.52, 0.55, 0.6), lower);
  a *= mix(0.95, 0.72, smoothstep(0.0, 0.5, vAge)) * (1.0 - smoothstep(0.45, 1.0, vAge));
  /* 夜里借一点月光，不然比天还黑 */
  return vec4(lit(c, 0.6) + c * uSkyK.w * vec3(0.05, 0.06, 0.09), a);
}
`;

/** 炊烟 */
export class Smoke {
  private u = { value: new T.Vector4(0, 0.5, 0, 0) };
  private b: ReturnType<typeof cards>;
  private vents: T.Vector4[] = [];
  constructor(stage: Stage) {
    this.b = cards(
      stage,
      flatMaterial({ name: "life-smoke", vertex, parts, uniforms: { uSmoke: this.u } }),
      PUFFS * STACKS,
      { aVent: 4, aPuff: 3 },
      { name: "life-smoke", order: 5 },
    );
  }
  /** 哪些地方在冒烟：xyz 口的中心，w 口的半径。since 是各自什么时候点着的 */
  set(vents: T.Vector4[], since: number[]) {
    this.vents = vents.slice(0, STACKS);
    const { aVent, aPuff } = this.b.data;
    let k = 0;
    for (const [j, v] of this.vents.entries())
      /* 先画老的、大的，再画新的，近烟囱口的一团总在前面 */
      for (let i = 0; i < PUFFS; i++, k++) {
        aVent.setXYZW(k, v.x, v.y, v.z, v.w);
        aPuff.setXYZ(k, i / PUFFS, ((j * 0.618) % 1) + 0.013 * i, since[j]);
      }
    aVent.needsUpdate = aPuff.needsUpdate = true;
    this.b.g.instanceCount = k;
  }
  /** 烟自己的钟走到几秒 */
  get time() {
    return this.u.value.x;
  }
  /** 往前走一步。sees 是镜头看不看得到那里 */
  tick(
    dt: number,
    much: number,
    wind: [number, number],
    sees: (x: number, y: number, z: number, r: number) => boolean,
  ) {
    const on = much > 0.01 && this.vents.some((v) => sees(v.x, v.y + 0.5, v.z, 1.3));
    this.b.mesh.visible = on;
    if (!on) return false;
    const u = this.u.value;
    u.x += dt;
    u.y = much;
    /* 风向变了，烟慢慢跟过去 */
    const k = 1 - Math.exp(-dt * 1.2);
    u.z += (wind[0] - u.z) * k;
    u.w += (wind[1] - u.w) * k;
    return true;
  }
  /** 测试用：停在固定的一刻 */
  freeze(at: number) {
    this.u.value.x = at;
  }
}
