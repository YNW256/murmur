import * as T from "three";
import { createSurface, vertexHead, vertexTail } from "../material/surface";
import type { Stage } from "../stage";
import type { LitterKind } from "./habits";

/**
 * 空气里的小片：花瓣、叶子、绒毛、果子、蝴蝶、蜻蜓。共用一种材质，光、影子、灯、雾都和别的东西一样。
 *
 * 掉下来的那些全交给显卡：放出去时就定好从哪落到哪、要多久、被风吹偏多少，
 * 之后每一帧只告诉显卡现在几点。蝴蝶、蜻蜓一共不到十只，在主线程上想好位置再交过来。
 */
const KINDS: Record<LitterKind | "bug", number> = { petal: 0, leaf: 1, thin: 2, fluff: 3, fruit: 4, bug: 5 };
const bitVertex = /* glsl */ `
${vertexHead}
/* 掉下来的：A 从哪掉、什么时候；B 吹偏多少、掉多久、停多久；C 落到多高、多大、哪一种、种子
   虫子：    A 在哪、翅膀抬多高；B 朝向（偏、仰、侧）、多大 */
attribute vec4 aFrom, aWay, aEnd;
attribute vec3 aInk;
/* 虫子用：x 是不是染成自己的颜色，y 身子的高低 */
attribute vec2 aHow;
uniform float uLifeT;
varying vec3 vInk;
varying float vTall, vGround, vThin;

mat3 about(vec3 a, float w) {
  float c = cos(w), s = sin(w), k = 1.0 - c;
  return mat3(
    a.x * a.x * k + c, a.x * a.y * k + a.z * s, a.x * a.z * k - a.y * s,
    a.x * a.y * k - a.z * s, a.y * a.y * k + c, a.y * a.z * k + a.x * s,
    a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, a.z * a.z * k + c
  );
}
/* 一开始还没掉快，很快就匀着飘 */
float drop(float q) {
  const float s = 0.16;
  return (q - s * (1.0 - exp(-q / s))) / (1.0 - s * (1.0 - exp(-1.0 / s)));
}
/* 果子：砸下来、弹两下。返回高低（1 是起点，0 是地上） */
float bounce(float q) {
  if (q < 0.5) { float k = q / 0.5; return 1.0 - k * k; }
  if (q < 0.8) { float k = (q - 0.65) / 0.15; return 0.09 * (1.0 - k * k); }
  float k = clamp((q - 0.9) / 0.1, -1.0, 1.0);
  return 0.012 * (1.0 - k * k);
}
const vec3 UP = vec3(0.0, 1.0, 0.0);

void main() {
  float kind = aEnd.z, seed = aEnd.w, size = aEnd.y;
  vec3 stands, n;
  vInk = aInk * color;
  vThin = 0.5;
  if (kind > 4.5) {
    vThin = 0.12;
    /* 翅膀绕着身子上下扇 */
    float up = aFrom.w, c = cos(up), s = sin(up), side = position.y;
    vec3 q = side == 0.0 ? vec3(position.x, aHow.y, position.z) : vec3(side * position.x * c, position.x * s + aHow.y, position.z);
    n = side == 0.0 ? UP : vec3(-side * s, c, 0.0);
    mat3 R = about(UP, aWay.x) * about(vec3(1.0, 0.0, 0.0), aWay.y) * about(vec3(0.0, 0.0, 1.0), aWay.z);
    stands = aFrom.xyz + R * q * aWay.w;
    n = R * n;
    vInk = mix(color, color * aInk, aHow.x);
  } else {
    float age = uLifeT - aFrom.w, T = aWay.z, q = clamp(age / T, 0.0, 1.0), e = drop(q);
    /* 刚离开枝头时从小变大，停够了再缩没 */
    float grown = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(T + aWay.w, T + aWay.w + 0.7, age));
    float S = size * grown;
    if (kind > 3.5) {
      vThin = 0.0;
      /* 果子：先直直掉下去，落地以后往外滚一段 */
      float fall = min(1.0, q / 0.5), roll = 1.0 - exp(-max(0.0, age - T * 0.5) * 1.6);
      vec3 p = vec3(aFrom.xz + aWay.xy * (0.18 * fall + 0.82 * roll), 0.0).xzy;
      p.y = aEnd.x + (aFrom.y - aEnd.x) * bounce(q);
      vec2 way = normalize(aWay.xy + 1e-4);
      mat3 R = about(vec3(way.y, 0.0, -way.x), length(aWay.xy) * (0.18 * fall + 0.82 * roll) / size);
      /* 落地那一下压扁一点 */
      float squash = 0.22 * exp(-pow((age - T * 0.52) * 16.0, 2.0));
      vec3 b = R * position;
      stands = p + b * vec3(1.0 + squash * 0.5, 1.0 - squash, 1.0 + squash * 0.5) * S;
      n = b;
      /* 底下没晒着的一半偏黄，和树上挂着的一样 */
      vInk = 1.12 * mix(mix(aInk, vec3(1.0, 0.78, 0.33), 0.55), aInk, smoothstep(-0.7, 0.4, position.y)) * mix(0.72, 1.0, step(-0.9, -position.y));
    } else {
      float t = position.x, across = position.z;
      vThin = kind < 0.5 ? 0.26 : 0.38;
      /* 一片的轮廓：花瓣靠外宽、尖端圆；叶子中间宽、收成一个尖；柳叶竹叶细长；绒毛是一把小伞 */
      float wide = kind < 0.5 ? pow(sin(3.14159 * min(1.0, t * 0.985)), 0.5) * (0.65 + 0.35 * t) * 0.42
        : kind < 1.5 ? (t < 0.55 ? pow(t / 0.55, 0.65) : sqrt(max(0.0, 1.0 - pow((t - 0.55) / 0.45, 2.0)))) * 0.36
        : kind < 2.5 ? pow(max(0.0, sin(3.14159 * pow(t, 0.72))), 0.9) * 0.13
        : (0.1 + 0.9 * smoothstep(0.35, 0.95, t)) * 0.5;
      vec3 b = vec3(t - 0.5, 0.0, across * wide);
      b.y = (kind < 2.5 ? 0.16 : 0.0) * (across * across * wide * 2.0 + 0.45 * (t - 0.5) * (t - 0.5) * 4.0);
      vec3 bn = normalize(vec3(-(t - 0.5) * 0.5, 1.0, -across * 0.5));

      float slow = kind < 0.5 ? 1.0 : kind < 1.5 ? 0.86 : 1.25;
      float w = mix(3.2, 4.8, fract(seed * 7.31)) * slow, ph = age * w + seed * 40.0;
      /* 两头都收住：离开枝头时、落到草上时都不晃 */
      float loose = smoothstep(0.0, 0.2, q) * smoothstep(1.0, 0.82, q);
      vec2 side = vec2(cos(seed * 50.0), sin(seed * 50.0));
      vec3 p = vec3(aFrom.x + aWay.x * e, mix(aFrom.y, aEnd.x, e), aFrom.z + aWay.y * e);
      mat3 R;
      if (kind > 2.5) {
        /* 绒毛：伞朝上，飘飘悠悠往上去 */
        p.y += 0.05 * sin(ph * 0.5) * loose;
        p.xz += side * 0.06 * sin(ph * 0.37) * loose;
        R = about(vec3(side.y, 0.0, -side.x), 0.35 * sin(ph * 0.45)) * about(vec3(0.0, 0.0, 1.0), 1.5708);
        S *= 1.0 - smoothstep(0.75, 1.0, q);
      } else {
        /* 左一下右一下地荡，荡到头时最高，身子也跟着侧过去 */
        float far = (kind < 0.5 ? 0.075 : kind < 1.5 ? 0.13 : 0.04) * mix(0.7, 1.3, fract(seed * 3.7));
        p.xz += side * sin(ph) * far * loose;
        p.y -= cos(2.0 * ph) * far * 0.3 * loose;
        float fallen = min(age, T);
        /* 打着转往下掉，转整圈，落地正好是平的 */
        float whirl = e * 6.28318 * floor(fract(seed * 11.3) * (kind < 1.5 ? 3.0 : 6.0));
        R = about(vec3(side.y, 0.0, -side.x), cos(ph) * 0.95 * loose + 0.3 * (fract(seed * 5.9) - 0.5))
          * about(UP, seed * 40.0 + fallen * mix(-1.4, 1.4, fract(seed * 9.1)))
          * about(vec3(1.0, 0.0, 0.0), whirl);
      }
      stands = p + R * b * S;
      n = R * bn;
      /* 叶根深一点，叶尖浅一点 */
      vInk *= mix(0.84, 1.05, t);
    }
    if (age < 0.0 || grown <= 0.0) stands = vec3(0.0, -99.0, 0.0);
  }
  vTall = 0.2; vGround = vTall;
  vWorld = stands;
  vec3 shaded = stands + UP * 0.02, viewNormal = mat3(viewMatrix) * n;
  ${vertexTail}
}
`;
const bitParts = /* glsl */ `
varying vec3 vInk;
varying float vThin; // 薄片按自己的朝向受几成光，0 是圆的（果子）
vec3 surfaceColour() { return vInk; }
vec3 surfaceNormal(vec3 n, vec3 colour) {
  /* 薄片翻到哪面都一样亮，只留一点明暗，翻飞时才看得出在转 */
  return normalize(mix(upInView(), vThin > 0.0 ? n : normalize(vNormal), vThin > 0.0 ? vThin : 0.5));
}
vec3 thingEdge(vec3 c, vec3 n, vec3 eye, vec3 sun, float open) { return c * min(vThin * 2.0, 1.0) * 0.5 * open; }
`;
let made: T.ShaderMaterial | undefined;
/** 现在几点（只在有东西飘的时候走） */
const clock = { value: 0 };
const material = () =>
  (made ??= createSurface({
    name: "life-bits",
    vertex: bitVertex,
    parts: bitParts,
    uniforms: { uLifeT: clock },
    vertexColors: true,
    side: T.DoubleSide,
    defines: {
      THING: 1,
      PLACED: 1,
      LAMP_WRAP: "0.6",
      CAST_LIFT: "0.02",
      RIM: "0.8",
      SHADOW_LIMIT: "3.0",
      LAMP_MOST: 6,
    },
  }));

type Attr = T.InstancedBufferAttribute;
/** 一堆同样形状的小片，每片四组数 */
export const batch = (stage: Stage, shape: T.BufferGeometry, many: number, name: string) => {
  const g = new T.InstancedBufferGeometry(),
    attr = (n: number): Attr => {
      const a = new T.InstancedBufferAttribute(new Float32Array(many * n), n);
      a.setUsage(T.DynamicDrawUsage);
      return a;
    },
    from = attr(4),
    way = attr(4),
    end = attr(4),
    ink = attr(3);
  g.index = shape.index;
  for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
  g.setAttribute("aFrom", from);
  g.setAttribute("aWay", way);
  g.setAttribute("aEnd", end);
  g.setAttribute("aInk", ink);
  g.instanceCount = 0;
  const mesh = new T.Mesh(g, material());
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.name = name;
  stage.scene.add(mesh);
  return { mesh, g, from, way, end, ink };
};
/** 一片：五节三列。只记第几节、偏左偏右，轮廓在着色器里算 */
const flake = () => {
  const pos: number[] = [],
    idx: number[] = [],
    rows = 6;
  for (let i = 0; i <= rows; i++) for (const s of [-1, 0, 1]) pos.push(i / rows, 0, s);
  for (let i = 0; i < rows; i++)
    for (const s of [0, 1]) {
      const a = i * 3 + s;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  return finish(pos, idx);
};
const ball = () => {
  const s = new T.SphereGeometry(1, 12, 8);
  return finish([...s.attributes.position.array], [...s.index!.array]);
};
/** 补上材质要的那几项。ink 是每一点乘上去的颜色，how 见着色器 */
export const finish = (pos: number[], idx: number[], ink?: number[], how?: number[]) => {
  const g = new T.BufferGeometry(),
    n = pos.length / 3;
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(ink ?? new Array(n * 3).fill(1), 3));
  g.setAttribute("aHow", new T.Float32BufferAttribute(how ?? new Array(n * 2).fill(0), 2));
  g.setIndex(idx);
  return g;
};
export const BUG = KINDS.bug;

export type Drop = {
  kind: LitterKind;
  at: T.Vector3;
  /** 过多久才离开枝头，秒 */ wait: number;
  /** 一路上吹偏多少，米 */ dx: number;
  dz: number;
  /** 掉多久、停多久，秒 */ fall: number;
  stay: number;
  /** 落到多高 */ land: number;
  size: number;
  ink: T.Color;
  seed: number;
};
const FLAKES = 420,
  FRUITS = 24;
/** 掉下来的花瓣、叶子、果子。位子转着圈用，满了就顶掉最早的那片 */
export class Litter {
  private flakes: ReturnType<typeof batch>;
  private fruits: ReturnType<typeof batch>;
  private next = [0, 0];
  /** 最后一片什么时候没 */ private till = 0;
  constructor(stage: Stage) {
    this.flakes = batch(stage, flake(), FLAKES, "life-flakes");
    this.fruits = batch(stage, ball(), FRUITS, "life-fruits");
  }
  get busy() {
    return clock.value < this.till;
  }
  /** 眼下大概有几片，测试用 */
  get count() {
    return this.busy ? this.flakes.g.instanceCount + this.fruits.g.instanceCount : 0;
  }
  add(d: Drop) {
    const k = d.kind === "fruit" ? 1 : 0,
      b = k ? this.fruits : this.flakes,
      most = k ? FRUITS : FLAKES,
      i = this.next[k];
    this.next[k] = (i + 1) % most;
    b.g.instanceCount = Math.max(b.g.instanceCount, i + 1);
    b.mesh.visible = true;
    const born = clock.value + d.wait;
    b.from.setXYZW(i, d.at.x, d.at.y, d.at.z, born);
    b.way.setXYZW(i, d.dx, d.dz, d.fall, d.stay);
    b.end.setXYZW(i, d.land, d.size, KINDS[d.kind], d.seed);
    b.ink.setXYZ(i, d.ink.r, d.ink.g, d.ink.b);
    for (const a of [b.from, b.way, b.end, b.ink]) {
      a.addUpdateRange(i * a.itemSize, a.itemSize);
      a.needsUpdate = true;
    }
    this.till = Math.max(this.till, born + d.fall + d.stay + 0.75);
  }
  /** 往前走一步。返回还有没有在飘的 */
  tick(dt: number) {
    if (!this.busy) {
      if (this.flakes.mesh.visible || this.fruits.mesh.visible) this.clear();
      return false;
    }
    clock.value += dt;
    return true;
  }
  clear() {
    clock.value = this.till = 0;
    this.next = [0, 0];
    for (const b of [this.flakes, this.fruits]) {
      b.g.instanceCount = 0;
      b.mesh.visible = false;
    }
  }
}
