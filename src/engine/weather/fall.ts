import * as T from "three";
import { shared } from "../material/shared";
import { hash } from "../random";
import type { Stage } from "../stage";
import { PAST, fallGlsl } from "./glsl-fall";
import type { Tops } from "./tops";

/** 雨丝：一头圆、往上收细的短线。落到哪，就从哪开始被吃掉，直到整根没入 */
const streakVertex = /* glsl */ `
${fallGlsl}
uniform vec2 uSize; // x 多长，y 多粗（米）
varying vec2 vQ;
varying vec4 vInk;
varying float vLong;
uniform vec4 uInk;
void main() {
  gl_Position = HIDDEN;
  Drop d = fall(0.12);
  if (d.show <= 0.0) return;
  float len = uSize.x * mix(0.7, 1.25, fract(aSeed.z * 3.7)), foot = d.land + max(0.0, d.deep - d.fallen), tip = d.land + d.deep - d.fallen + len;
  if (tip <= d.land) return;
  vec2 lean = uLean.xy * (0.8 + 0.4 * d.gust);
  vec3 a = vec3(d.at + lean * (foot - d.land), foot).xzy, b = vec3(d.at + lean * (tip - d.land), tip).xzy;
  vec4 va = viewMatrix * vec4(a, 1.0), vb = viewMatrix * vec4(b, 1.0);
  float far = -va.z;
  if (far < 0.8 || -vb.z < 0.3) return;
  /* 太细就不再变细，改成变淡 */
  float px = far * uEra.y, fat = uSize.y * smoothstep(0.8, 1.8, far), w = max(fat, 0.75 * px), thin = min(1.0, fat / w);
  vec2 way = normalize(vb.xy / -vb.z - va.xy / -va.z + 1e-6), side = vec2(way.y, -way.x);
  vLong = distance(va.xyz, vb.xyz) / w;
  float along = position.y < 0.5 ? -1.4 : 1.4;
  vQ = vec2(position.x * 1.4, position.y < 0.5 ? -1.4 : vLong + 1.4);
  vec4 v = position.y < 0.5 ? va : vb;
  v.xy += (side * position.x * 1.4 + way * along) * w;
  gl_Position = projectionMatrix * v;
  vec4 lamp = lampOn(a);
  vInk = vec4(mix(uInk.rgb, lamp.rgb, lamp.a), d.show * smoothstep(0.0, 0.5, d.fallen) * mix(uInk.a, 0.95, lamp.a) * mix(0.3, 1.0, thin));
  if (d.kind < 0.0) vInk.a *= smoothstep(0.0, 1.6, foot - d.land);
}
`;
const streakFragment = /* glsl */ `
varying vec2 vQ;
varying vec4 vInk;
varying float vLong;
void main() {
  float k = clamp(vQ.y / max(vLong, 0.01), 0.0, 1.0), d = length(vec2(vQ.x, vQ.y - clamp(vQ.y, 0.0, vLong))) - mix(1.0, 0.42, k);
  float e = fwidth(vQ.x) * 0.75, a = vInk.a * smoothstep(e, -e, d) * mix(1.0, 0.7, k);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vInk.rgb, a);
  #include <colorspace_fragment>
}
`;
/** 水花：几颗小点蹦起来又落下去；硬的地方和水面上，脚下再张开一圈 */
const splashVertex = /* glsl */ `
${fallGlsl}
varying vec2 vQ;
varying vec4 vInk;
varying vec4 vHow; // x 走了几成，y 圈看着有多扁，z 要不要圈，w 运气
uniform vec4 uInk;
const float LAST = 0.42;
void main() {
  gl_Position = HIDDEN;
  Drop d = fall(0.12);
  if (d.show <= 0.0 || d.kind < 0.0) return;
  float t = (d.age - d.deep / d.speed) / LAST;
  if (t <= 0.0 || t >= 1.0) return;
  vec3 at = vec3(d.at.x, d.land + 0.006, d.at.y);
  vec4 v = viewMatrix * vec4(at, 1.0);
  float far = -v.z;
  if (far < 0.4) return;
  float px = far * uEra.y, R = max(mix(0.05, 0.088, d.luck) * (d.kind > 2.5 ? 0.8 : 1.0), 5.5 * px);
  vQ = position.xy * vec2(1.2, 0.85) + vec2(0.0, 0.45);
  v.xy += vQ * R;
  gl_Position = projectionMatrix * v;
  vHow = vec4(t, clamp(normalize(cameraPosition - at).y, 0.12, 1.0), step(0.5, d.kind) * step(d.kind, 2.5), d.luck);
  vec4 lamp = lampOn(at);
  vInk = vec4(mix(uInk.rgb, lamp.rgb, lamp.a), d.show * smoothstep(0.4, 1.0, far) * mix(min(1.0, uInk.a * 1.15), 1.0, lamp.a) * smoothstep(34.0, 12.0, far));
}
`;
const splashFragment = /* glsl */ `
varying vec2 vQ;
varying vec4 vInk, vHow;
void main() {
  float t = vHow.x, e = fwidth(vQ.x) * 0.75, a = 0.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i), luck = fract(vHow.w * 13.7 + n * 0.618), side = (n - 1.0) * mix(0.55, 0.95, luck) + (luck - 0.5) * 0.25;
    /* 先快后慢地往外，一抛一落 */
    float go = 1.0 - (1.0 - t) * (1.0 - t), up = mix(0.55, 1.0, fract(luck * 5.3)) * (n == 1.0 ? 1.15 : 0.85);
    vec2 o = vec2(side * go, up * 4.0 * t * (1.0 - t) * 0.95);
    float r = mix(0.14, 0.085, luck) * (1.0 - 0.75 * t * t);
    a = max(a, smoothstep(e, -e, length(vQ - o) - r));
  }
  if (vHow.z > 0.5) {
    float open = 1.0 - (1.0 - t) * (1.0 - t) * (1.0 - t), w = 0.1 * (1.0 - t) + 0.015;
    vec2 q = vec2(vQ.x, vQ.y / vHow.y);
    a = max(a, smoothstep(w + e, max(0.0, w - e), abs(length(q) - open * 1.02)) * (1.0 - t));
  }
  a *= vInk.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vInk.rgb, a);
  #include <colorspace_fragment>
}
`;
/** 雪片：大小不一的圆片，左一下右一下地晃着落，落稳了再慢慢缩没 */
const flakeVertex = /* glsl */ `
${fallGlsl}
uniform vec2 uSize; // x 雪片多大（半径，米），y 晃多大
uniform vec4 uInk;
varying vec4 vInk;
varying float vPx;
void main() {
  gl_Position = HIDDEN;
  gl_PointSize = 1.0;
  Drop d = fall(0.28);
  if (d.show <= 0.0) return;
  const float MELT = 0.9;
  float down = min(d.fallen, d.deep), rest = d.age - d.deep / d.speed;
  if (rest >= MELT) return;
  float left = d.deep - down, y = d.land + left, luck = fract(aSeed.z * 5.7);
  /* 晃：一慢一快两道，各颗的方向和节奏都不同；快落地时收住 */
  float t = d.age * mix(1.0, 1.7, luck) + aSeed.w * 40.0, calm = smoothstep(0.0, 0.5, left);
  vec2 way = vec2(cos(aSeed.w * 50.0), sin(aSeed.w * 50.0));
  vec2 sway = (way * sin(t * 1.5) + 0.45 * vec2(-way.y, way.x) * sin(t * 2.3 + 1.0)) * uSize.y * calm;
  /* 阵风来时整片往前赶一截 */
  vec2 p = d.at + uLean.xy * left * (0.75 + 0.5 * d.gust) + sway;
  y += abs(cos(t * 1.5)) * uSize.y * 0.22 * calm;
  vec4 v = viewMatrix * vec4(p.x, y + 0.008, p.y, 1.0);
  float far = -v.z;
  if (far < 0.35) return;
  /* 大的少、小的多 */
  float r = uSize.x * mix(0.5, 1.6, luck * luck) * d.show * (1.0 - smoothstep(0.25, 1.0, rest / MELT)) * smoothstep(0.0, 0.5, d.fallen);
  /* 快碰到镜头的缩小，不糊在眼前 */
  r *= smoothstep(0.45, 1.5, far);
  /* 掉到地块外面的，一轮到头前先缩没 */
  if (d.kind < 0.0) r *= smoothstep(0.0, 1.0, min(left, (uFall.w - d.age) * 0.7));
  float px = far * uEra.y, big = r / px, w = max(big, 0.85);
  if (big < 0.05) return;
  gl_Position = projectionMatrix * v;
  gl_PointSize = 2.0 * w + 2.0;
  vPx = w;
  vec4 lamp = lampOn(vec3(p.x, y, p.y));
  vInk = vec4(mix(uInk.rgb, lamp.rgb, lamp.a), uInk.a * min(1.0, big / w));
}
`;
const flakeFragment = /* glsl */ `
varying vec4 vInk;
varying float vPx;
uniform vec3 uShade;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * (2.0 * vPx + 2.0);
  float a = vInk.a * smoothstep(0.6, -0.6, length(q) - vPx);
  if (a < 0.004) discard;
  /* 大一点的雪片，右下边有一牙浅浅的蓝，圆鼓鼓的 */
  float moon = smoothstep(-0.6, 0.6, length(q + vPx * vec2(0.26, 0.3)) - vPx * 0.98) * smoothstep(2.5, 5.0, vPx);
  gl_FragColor = vec4(mix(vInk.rgb, vInk.rgb * uShade, moon), a);
  #include <colorspace_fragment>
}
`;
/** 雨后叶尖上的水珠：待着不动，换个角度闪一下；到时候了一颗颗滴下去 */
const beadVertex = /* glsl */ `
${fallGlsl}
uniform vec2 uSize; // x 水珠多大，y 还剩几成
uniform vec4 uInk, uWet;
varying vec4 vInk;
varying vec2 vHow; // x 半径几个像素，y 这会儿闪不闪
void main() {
  gl_Position = HIDDEN;
  gl_PointSize = 1.0;
  vec4 B = uBox[int(aRank.y)];
  vec2 q = mod((aSeed.xy * 2.0 - 1.0) * B.z - B.xy + B.z, 2.0 * B.z) - B.z;
  Drop d;
  d.at = B.xy + q;
  d.luck = 1.0;
  /* 号数大的先滴：水珠还剩几成，决定它已经离开叶尖多久 */
  float late = (aRank.x - uSize.y) * 14.0;
  if (late > 0.5) return;
  landing(d);
  if (d.kind != 0.0) return;
  float hang = uLean.w * (mix(0.72, 1.12, aSeed.z) - 1.0), slip = max(0.0, late);
  vec3 p = vec3(d.at.x, d.land + hang - 3.2 * slip * slip, d.at.y);
  vec4 v = viewMatrix * vec4(p, 1.0);
  float far = -v.z;
  if (far < 0.35) return;
  float px = far * uEra.y, big = uSize.x * mix(0.7, 1.25, aSeed.w) / px, w = max(big, 1.0);
  vec3 look = normalize(p - cameraPosition);
  vHow = vec2(w, pow(max(0.0, sin(dot(look, vec3(61.0, 37.0, 53.0)) * 2.2 + aSeed.w * 50.0 + uFall.x * (0.5 + aSeed.z))), 9.0));
  float rim = clamp((B.z - max(abs(q.x), abs(q.y))) / (0.2 * B.z), 0.0, 1.0);
  /* 正下着的时候不抢雨的戏 */
  vInk = vec4(uInk.rgb, uInk.a * (1.0 - 0.7 * min(1.0, uWet.y * 1.5)) * rim * min(1.0, big / w) * smoothstep(0.35, 0.8, far) * smoothstep(10.0, 4.0, far) * (1.0 - smoothstep(0.3, 0.5, late)) * smoothstep(0.0, 0.12, uSize.y));
  if (vInk.a < 0.01) return;
  gl_Position = projectionMatrix * v;
  gl_PointSize = 2.0 * w * (1.0 + 1.6 * vHow.y) + 2.0;
}
`;
const beadFragment = /* glsl */ `
varying vec4 vInk;
varying vec2 vHow;
void main() {
  float r = vHow.x;
  vec2 q = (gl_PointCoord - 0.5) * (2.0 * r * (1.0 + 1.6 * vHow.y) + 2.0);
  float bead = smoothstep(0.6, -0.6, length(q) - r);
  /* 左上一点高光，右下透出一牙亮 */
  float spot = smoothstep(0.6, -0.6, length(q + r * vec2(0.3, 0.34)) - r * 0.36), low = smoothstep(-0.6, 0.6, length(q + r * vec2(0.2, 0.24)) - r * 0.92) * bead;
  vec3 c = mix(vInk.rgb * vec3(0.8, 0.93, 0.95), vec3(1.0), max(spot, low * 0.55));
  /* 闪的那一下：四角的小星 */
  vec2 s = abs(q) / (r * 2.4);
  float star = smoothstep(1.0, 0.7, pow(s.x, 0.55) + pow(s.y, 0.55)) * vHow.y;
  float a = vInk.a * max(bead * mix(0.72, 1.0, spot), star);
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.99, 0.94), star), a);
  #include <colorspace_fragment>
}
`;

export type FallBox = [x: number, z: number, half: number];
/** 一种往下掉的东西：几张网格共用一套种子和数值 */
export class Fall {
  readonly meshes: T.Object3D[];
  readonly u = {
    uBox: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] },
    uFall: { value: new T.Vector4(0, 1, 5, 2) },
    uLean: { value: new T.Vector4() },
    uWave: { value: new T.Vector4(1, 0, 2.3, 0) },
    uPast: { value: new Array<number>(PAST).fill(0) },
    uEra: { value: new T.Vector3(1, 0.001, 0) },
    uSize: { value: new T.Vector2() },
    uInk: { value: new T.Vector4(1, 1, 1, 1) },
    uShade: { value: new T.Vector3(0.78, 0.88, 1) },
  };
  /** 过去的雨量，最新的在最前面 */
  private notes: { t: number; v: number }[] = [];
  private t = 0;
  constructor(
    stage: Stage,
    tops: Tops,
    kind: "rain" | "snow" | "bead",
    private many: number,
    ground: T.IUniform<T.Texture | null>,
  ) {
    const seed = Float32Array.from({ length: many * 4 }, (_, i) =>
        hash(i >> 2, (i & 3) + 1, kind.length * 31 + 7),
      ),
      /* 号数均匀地铺开，三层里都是稀稀拉拉地先出现，不会先下满一层；近处那层窄，只要两成 */
      rank = Float32Array.from({ length: many * 2 }, (_, i) => {
        const k = i >> 1,
          l = (k * 0.7548777 + 0.31) % 1;
        return i & 1 ? (l < 0.12 ? 0 : l < 0.62 ? 1 : 2) : (k * 0.618034) % 1;
      }),
      uniforms = { ...shared, ...tops.u, ...this.u, uGround: ground },
      material = (vertexShader: string, fragmentShader: string) =>
        new T.ShaderMaterial({
          name: "weather-" + kind,
          vertexShader,
          fragmentShader,
          uniforms,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          side: T.DoubleSide,
        });
    if (kind === "rain") {
      const g = new T.InstancedBufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("aSeed", new T.InstancedBufferAttribute(seed, 4));
      g.setAttribute("aRank", new T.InstancedBufferAttribute(rank, 2));
      g.instanceCount = many;
      const h = g.clone() as T.InstancedBufferGeometry;
      h.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      h.instanceCount = many;
      this.meshes = [
        new T.Mesh(g, material(streakVertex, streakFragment)),
        new T.Mesh(h, material(splashVertex, splashFragment)),
      ];
    } else {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(many * 3), 3));
      g.setAttribute("aSeed", new T.BufferAttribute(seed, 4));
      g.setAttribute("aRank", new T.BufferAttribute(rank, 2));
      const snow = kind === "snow";
      this.meshes = [
        new T.Points(g, material(snow ? flakeVertex : beadVertex, snow ? flakeFragment : beadFragment)),
      ];
    }
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.visible = false;
      m.name = "weather-" + kind;
      /* 盖在水、灯晕上面 */
      m.renderOrder = 8;
      stage.scene.add(m);
    }
  }
  get visible() {
    return this.meshes[0].visible;
  }
  set visible(on: boolean) {
    for (const m of this.meshes) m.visible = on;
  }
  /** 往前走一步。amount 是现在的雨量，0 到 1；left 是已经在半空的还留几成，平时全留着，让它们自己落完 */
  step(dt: number, amount: number, left = 1) {
    const cycle = this.u.uFall.value.w,
      era = cycle / (PAST - 1);
    this.t += dt;
    this.notes.unshift({ t: this.t, v: amount });
    while (this.notes.length > 2 && this.notes[this.notes.length - 2].t < this.t - cycle) this.notes.pop();
    /* 把记下来的雨量按固定的间隔重新取一遍 */
    let i = 0;
    for (let k = 0; k < PAST; k++) {
      const at = this.t - k * era;
      while (i < this.notes.length - 2 && this.notes[i + 1].t > at) i++;
      const a = this.notes[i],
        b = this.notes[i + 1] ?? a,
        q = a.t > b.t ? Math.min(1, Math.max(0, (at - b.t) / (a.t - b.t))) : 1;
      this.u.uPast.value[k] = (b.v + (a.v - b.v) * q) * left;
    }
    /* 走太久小数就不够精细了，整轮整轮地减掉 */
    this.u.uFall.value.x = (this.u.uFall.value.x + dt) % (cycle * 1024);
    this.u.uEra.value.x = era;
  }
  /** 停在固定的一刻，雨量当作一直是这么大 */
  freeze(at: number, amount: number) {
    this.t = at;
    this.notes = [{ t: at, v: amount }];
    this.u.uPast.value.fill(amount);
    this.u.uFall.value.x = at;
  }
  /** 有几颗，测试用 */
  get count() {
    return this.visible ? this.many : 0;
  }
}
