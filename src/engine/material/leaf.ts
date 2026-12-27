import * as T from "three";
import { shared, type Uniforms } from "./shared";
import { createSurface, lasting, vertexHead, vertexTail } from "./surface";
import { meadowGlsl } from "./glsl-meadow";
import { landGlsl } from "./glsl-land";
import { meldGlsl } from "./glsl-meld";
import { herbGlsl, herbMain } from "./glsl-herb";
import { touchGlsl, windGlsl } from "./glsl-touch";
import { mistGlsl } from "./glsl-sky";

/**
 * 长在地上、会随风摆、会被碰倒的东西，都用这一种材质。
 *   blade    中间那块地的草，一片一个实例
 *   edge     外沿垂下来的草
 *   tile     大草地的草，一格草合成一块网格，位置在顶点里现算
 *   flower   花，花头会微微转向镜头
 *   foliage  圆叶小草
 *   herb     小草：宽叶、圆叶、带小花的，一丛一个实例，叶子怎么长在顶点里现算
 */
export type LeafKind = "blade" | "edge" | "tile" | "flower" | "foliage" | "herb";

const vertex = /* glsl */ `
${vertexHead}
${touchGlsl}${windGlsl}
varying vec3 vInk;
#ifdef ROOTS
uniform float uRoots;
#endif

#ifndef FLOWER
${meadowGlsl}
#endif
#ifndef FLOWER
${meldGlsl}
#endif
#if defined(ROOTS) && defined(BLADE)
${landGlsl}
#endif
#ifdef HERB
${herbGlsl}
#ifdef PLACED
varying float vRise; // 离草根多高
#endif
#endif
#ifdef FLAT_INK
uniform vec3 uRules;
#endif
#if defined(BLADE) || defined(EDGE)
attribute vec3 aFlatInk; // 脚下地面的颜色，“一片一色”时用它
attribute vec4 aTo; // 退到下一级时，这个点该站在哪；w 第几级，零头是到了那里该有多亮，见 grass/sward.ts
uniform vec3 uEye;
#endif
#if defined(BLADE) || defined(EDGE) || defined(TILE)
#define GRASS
/* 快到换级的距离，先慢慢挪成下一级的形状，换的那一下就看不出来。坡上的、中间那块地上的都照这一条线 */
float gradeMorph(float level, float far) {
  vec3 L = uMeadowLod.xyz;
  return level < 0.5 ? smoothstep(L.x * 0.62, L.x * 0.96, far)
    : level < 1.5 ? smoothstep(L.y * 0.7, L.y * 0.96, far)
    : level < 2.5 ? smoothstep(L.z * 0.75, L.z * 0.97, far) : 0.0;
}
#endif
#ifdef FLOWER
attribute float aHead; // 这个点属于花头，不是茎
uniform vec3 uHeadPivot, uHeadNormal, uEye;
uniform float uHeadTurn;

struct Turn { vec3 axis; float c, s; };
/* 花头往镜头那边转一点点：平看和正上方看时不转，离得太近也不转 */
Turn headTurn(mat4 M) {
  mat3 R = mat3(M) / max(length(M[1].xyz), 1e-6);
  vec3 n = normalize(R * uHeadNormal), see = uEye - (M * vec4(uHeadPivot, 1.0)).xyz;
  float far = max(length(see), 1e-6);
  see /= far;
  float up = asin(clamp(see.y, -1.0, 1.0));
  float k = smoothstep(0.20944, 0.48869, up) * (1.0 - smoothstep(1.18682, 1.43117, up)) * smoothstep(0.35, 0.8, far);
  float a = min(acos(clamp(dot(n, see), -1.0, 1.0)), uHeadTurn) * k;
  vec3 axis = transpose(R) * cross(n, see);
  return Turn(axis / max(length(axis), 1e-6), cos(a), sin(a));
}
vec3 turned(vec3 v, Turn t) { return v * t.c + cross(t.axis, v) * t.s + t.axis * dot(t.axis, v) * (1.0 - t.c); }
#endif
#ifdef TILE
uniform vec4 uMeadowClose;
uniform vec3 uMeadowEye, uMeadowBall; // 挑格子的时候镜头在哪、球在哪（z 是有没有球）：同一批草，前后两遍要照着同一刻算
uniform float uMeadowThick;
attribute vec3 aTo;    // 退到下一级时，这个点该站在哪
attribute vec4 aBlade; // 根的位置 xz、朝向、倾斜
attribute vec4 aMore;  // 高、宽、色差、第几个留下来
#ifndef DEPTH_PASS
varying vec3 vUp, vLevel;
varying vec4 vMist;
#endif
#ifdef PLACED
varying float vRise; // 离草根多高
#endif
${mistGlsl}
#endif

void main() {
  vec3 at = position, ink = vec3(1.0), flatInk = vec3(1.0), area = vec3(1.0); // area 是这一小块草平均的颜色
#ifdef GRASS
  float graded = 0.0; // 变成下一级的样子，变了几成
#endif
  mat4 M;

  /* ---------- 站在哪、多大、什么颜色 ---------- */
#if defined(TILE) && defined(TAKE)
  /* 先前那一遍已经一片一片算好了，照着站就行，见 meadow/once.ts */
  vec2 push;
  M = onceMatrix(graded, push);
  if (M[1].y <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  at = mix(position, aTo, graded);
  highHere = at.y;
#elif defined(TILE)
  {
    vec3 root = (instanceMatrix * vec4(aBlade.x, 0.0, aBlade.y, 1.0)).xyz;
    vec4 map = meadowAt(root.xz);
    float level = instanceMatrix[0].w, turn = atan(instanceMatrix[0].z, instanceMatrix[0].x);
    float far = distance(uMeadowEye, vec3(root.x, map.b, root.z)), rad = length(root.xz);
    /* 球边上的草：不管镜头多远，都按最近的样子画，才贴得住球 */
    if (uMeadowBall.z > 0.0) far *= 1.0 - 0.999 * (1.0 - smoothstep(0.45, 1.0, distance(root.xz, uMeadowBall.xy)));

    /*
     * 跟前的、球和手边上的草逐像素打光，远处的一片只打一次光，两种各画各的。
     * 中间那一段一片一片地先后换，看不出界线。哪片先换跟着这片草走，镜头动了也不变
     */
    float close = far * (1.0 - 0.999 * (1.0 - smoothstep(0.45, 1.0, distance(root.xz, uMeadowClose.zw))));
    vec2 odd = fract(aMore.zx * vec2(7.13, 11.7) + aMore.w);
  #ifdef AT_VERTEX
    if (close < mix(uMeadowClose.x, uMeadowClose.y, odd.x)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    oddHere = step(0.5, odd);
  #else
    if (close >= mix(uMeadowClose.x, uMeadowClose.y, odd.x)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  #endif

    vec3 L = uMeadowLod.xyz;
    graded = gradeMorph(level, far);
    at = mix(position, aTo, graded);
  #ifdef AT_VERTEX
    highHere = at.y;
  #endif

    /* 越远留得越少，要走的那几片慢慢缩下去；留下的变宽，几片并成一片 */
    float keep = far < L.y ? mix(1.0, 0.5, smoothstep(L.y * 0.5, L.y * 0.98, far))
      : far < L.z ? mix(0.5, 0.24, smoothstep(L.y, L.z * 0.97, far))
      : mix(0.24, 0.0, smoothstep(L.z, L.z * 1.9, far));
    keep *= mix(1.0, uMeadowThick, smoothstep(2.0, 8.0, far));
    float front = meadowIn(root.xz) - 0.02; // 铺开时长到哪了
    float alive = smoothstep(0.0, 0.07, keep - aMore.w * 0.93) * smoothstep(0.0, 1.0, front / mix(0.6, 4.0, smoothstep(0.25, 0.7, uMeadowAt.y)))
      * smoothstep(uMeadowAt.z, uMeadowAt.z - 1.5, rad);
    /* 加宽多少，是拿“一片不少、全用最细”的画面比着定的：再多，跟前就成了一块块大叶子 */
    float fat = pow(max(keep, 0.12), -0.4), H = uMeadowSize.x;
    float w = H * aMore.y * fat * mix(0.3, 1.0, alive) * smoothstep(0.0, 0.12, alive);
    float h = H * aMore.x * exp2(map.r * mix(1.0, 0.6, smoothstep(10.0, 34.0, far)))
      * mix(1.0, 1.16, smoothstep(1.0, 2.6, fat)) * alive;
    /* 中间那块地离近了用自己的草，这里让开 */
    if (instanceMatrix[1].w > 0.5) {
      float back = smoothstep(L.y * 1.05, L.y * 1.35, far);
      w *= back; h *= back; alive *= back;
    }
    /* 笔刷画过的地方：泥土上不长，靠边的矮一点，各片的运气不同，边上才不齐 */
    vec4 drawn = paintAt(root.xz);
    float here = smoothstep(0.0, 0.7, drawn.x - (aMore.w - 0.4) * 0.6);
    w *= here;
    h *= here * mix(0.66, 1.0, smoothstep(0.2, 1.8, drawn.x)) * exp2(drawn.y * uPaintLean.x);
    alive *= here;
    if (alive < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

    float yaw = aBlade.z + turn, cy = cos(yaw), sy = sin(yaw), ct = cos(aBlade.w), st = sin(aBlade.w);
    M = mat4(
      vec4(meadowThick(vec3(cy, 0.0, -sy) * w, root.xz, far), 0.0),
      vec4(st * sy, ct, st * cy, 0.0) * h,
      vec4(ct * sy, -st, ct * cy, 0.0) * w,
      vec4(root.x, map.b + 0.001 - meadowSunk(), root.z, 1.0)
    );
    area = meadowInk(meadowTone(map, far, uMeadowSize.z) + drawn.z * uPaintLean.y) * uMeadowSize.y;
    /* 大色块的边界打碎：每片草到旁边半米内随便取一点的颜色，边上就是一棵一棵互相插进去的 */
    map.a = meadowAt(root.xz + vec2(aMore.z, aMore.w * 2.0 - 1.0) * 0.55).a;
    ink = color.r * (255.0 / 190.0) * meadowInk(meadowTone(map, far, uMeadowSize.z) + drawn.z * uPaintLean.y + aMore.z * uMeadowSize.w) * uMeadowSize.y;
    flatInk = meadowInk(meadowTone(map, far, 1.0) + drawn.z * uPaintLean.y);
    vUp = meadowUpFast(root.xz, map.b);
    vLevel = level < 0.5 ? vec3(0.45, 0.8, 0.35) : level < 1.5 ? vec3(1.0, 0.82, 0.25)
      : level < 2.5 ? vec3(1.0, 0.52, 0.2) : vec3(0.95, 0.4, 0.62);
  }
#elif defined(HERB)
  ${herbMain}
#else
  M = instanceMatrix;
  #ifdef GRASS
  /* 画影子的时候镜头在太阳那边，远近照人站的地方算 */
  graded = gradeMorph(floor(aTo.w), distance(uEye, M[3].xyz));
  at = mix(position, aTo.xyz, graded);
  #endif
  #ifndef DEPTH_PASS
  vec3 own = instanceColor.rgb;
  #if defined(ROOTS) && defined(EDGE)
  area = aFlatInk;
  #elif defined(ROOTS)
  {
    /* 地面颜色的深浅收一点，才是草叶平均的颜色。越往坡下越沉，见 land.ts 的 seatOne */
    float dim = 0.2 * pow(landSlope(instanceMatrix[3].xz), 1.6);
    area = mix(uMeadowInk[0] * (1.0 - dim) * vec3(1.0 - dim * 0.22, 1.0, 1.0 + dim * 0.12), aFlatInk, uMeadowSize.z);
  }
  #endif
  #ifdef BLADE
  /* 大草地里离远了，这块地的草也同样加宽、换成远看的颜色，最后让位给外面那种 */
  if (uMeadowAt.y > 0.0) {
    float far = distance(cameraPosition, M[3].xyz) * smoothstep(0.0, 0.25, uMeadowAt.y);
    float stay = 1.0 - smoothstep(uMeadowLod.y * 1.05, uMeadowLod.y * 1.35, far);
    M[0].xyz = meadowThick(M[0].xyz, M[3].xz, far) * max(stay, 1e-4);
    M[1] *= max(stay, 1e-5);
    if (far > 5.0) {
      float tone = meadowTone(meadowAt(M[3].xz), far, uMeadowSize.z) + paintAt(M[3].xz).z * uPaintLean.y;
      own = mix(own, meadowInk(tone), smoothstep(5.0, 12.0, far));
      #ifdef ROOTS
      area = mix(area, meadowInk(tone), smoothstep(5.0, 12.0, far));
      #endif
    }
  }
  #endif
  ink = color.rgb * own;
  #if defined(BLADE) || defined(EDGE)
  ink = mix(color.r, fract(aTo.w) * 2.5, graded) * own;
  flatInk = aFlatInk;
  #endif
  #endif
#endif

  /* ---------- 风和触摸 ---------- */
  vec3 root = M[3].xyz, bend = vec3(0.0);
#ifdef TAKE
  float up = clamp(at.y / uWind.x, 0.0, 1.0);
  Wind wind = Wind(push, up * up * (3.0 - 2.0 * up), 0.0, 0.0);
#else
  Wind wind = windAt(M, at.y);
#endif
#ifdef AT_VERTEX
  bladeM = M;
  bladeAs = vec3(wind.push, graded);
#endif
  if (uTouch.x > 0.5) bend.xy = textureLod(uTouchA, touchUV(root.xz), 0.0).xy;
  bend.z = length(bend.xy);
  vec3 facing = normal;
#ifdef GRASS
  /* 粗的几级整片叶子一个朝向：也跟着慢慢过去，不然换的那一下亮暗会跳 */
  facing = mix(facing, vec3(0.0, 0.1, 1.0), graded);
#endif
#ifdef HERB
  facing = herbFace;
#endif
#ifdef FLOWER
  if (aHead > 0.5) {
    Turn t = headTurn(M);
    facing = turned(facing, t);
    at = uHeadPivot + turned(at - uHeadPivot, t);
  }
#endif
  facing.y -= dot(wind.push, facing.xz) * wind.slope;
  /* 压着的草少跟风摆 */
  at.xz += wind.push * wind.weight * (1.0 - 0.55 * smoothstep(0.35, 1.1, bend.z));
  vec3 world = (M * vec4(at, 1.0)).xyz, stands = world;

  float H = length(M[1].xyz);
  vec2 lean = vec2(0.0);
#if defined(BLADE) || defined(TILE)
  /* 低头看时草倒一点，见 glsl-meld.ts。手和球压着的地方照手和球的来 */
  if (uLay.x > 0.0) {
    vec2 lay = meldLay(root.xz, uWindField.xy) * (0.75 + 0.5 * touchHash(root.xz)) * (1.0 - smoothstep(0.1, 0.6, bend.z));
    stands = touchRoll(stands, root, lay * 1.9, M[0].xz, H * 0.93);
    stands = touchArc(stands, root, lay, H * 0.93, 0.7);
    /* 倒下以后在哪，就照哪的影子算：太阳低的时候，差一拃高影子就差出去老远 */
    world = stands;
  }
#endif
  if (uTouch.x > 0.5) {
  #if defined(BLADE) || defined(TILE)
    H *= 0.93;
    float luck = touchHash(root.xz);
    lean = bend.xy * (0.84 + 0.32 * luck) * uTouchTall;
    float a = (luck - 0.5) * 0.9 * min(length(lean), 1.0), c = cos(a), s = sin(a);
    lean = mat2(c, s, -s, c) * lean;
    stands = touchRoll(stands, root, lean, M[0].xz, H);
    stands = touchArc(stands, root, lean, H, mix(0.95, 0.4, min(length(lean), 1.0)));
    stands.y = max(stands.y, root.y + 0.003 + luck * 0.014 * step(0.3, length(lean)));
    stands = touchDodge(stands, 1.015);
  #elif defined(HERB)
    /* 每片叶子绕着自己的根倒：宽叶硬一点，没有草倒得那么透 */
    vec3 foot = (M * vec4(herbBase, 1.0)).xyz;
    H *= herbTall * 0.95;
    float luck = touchHash(root.xz + herbLuck);
    lean = bend.xy * (0.7 + 0.3 * luck);
    float a = (luck - 0.5) * 0.8 * min(length(lean), 1.0), c = cos(a), s = sin(a);
    lean = mat2(c, s, -s, c) * lean;
    if (herbLuck >= 0.0) stands = touchRoll(stands, foot, lean, (mat3(M) * herbWide).xz + 1e-6, H);
    stands = touchArc(stands, foot, lean, H, mix(0.95, 0.5, min(length(lean), 1.0)));
    stands.y = max(stands.y, root.y + 0.003 + luck * 0.012);
    stands = touchDodge(stands, 1.02);
  #elif defined(EDGE)
    lean = bend.xy * 0.5;
    stands = touchDodge(touchArc(stands, root, lean, H * 0.93, 0.9), 1.015);
  #else
    lean = bend.xy * uTouchLook.w;
    stands = touchArc(stands, root, lean, H * 0.3, 0.85);
    stands.y = max(stands.y, root.y + 0.006);
    stands = touchDodge(stands, 1.03);
  #endif
  }

  vec3 shaded = stands, viewNormal = vec3(0.0);
#ifndef DEPTH_PASS
  #ifdef FLAT_INK
  ink = mix(ink, flatInk * 0.98, uRules.x);
  #endif
  #ifdef ROOTS
  /* 低头看时融成一片。整片叶子一个数 */
  float meld = uMeld.x + uMeld.y > 0.0 ? meldShare(root) : 0.0;
  if (meld > 0.0) {
    /* 手和球压过的地方少收一点，倒下的叶子才一片片看得清，留得下印子 */
    meld = meldBlade(meld, root.xz) * (1.0 - 0.75 * smoothstep(0.1, 0.6, bend.z));
    ink = mix(ink, meldInk(area, meldDab(root.xz)), meld);
    /* 叶子收淡了，草浪也跟着淡：浪头亮一点点补回来 */
    ink *= 1.0 + 0.06 * min(1.0, 2.5 * meld) * (wind.gust - 0.5);
  }
  #endif
  if (uTouch.x > 0.5) ink *= touchInk(stands, root, lean);
  vInk = ink;
  vWorld = world;
  #ifdef FLAT_INK
  /* 影子按整片草算：整片叶子都拿根部那一点去问太阳 */
  vWorld = mix(vWorld, root, uRules.y);
  shaded = mix(shaded, root, uRules.y);
  #endif
  #if defined(BLADE) || defined(TILE)
  if (meld > 0.0) {
    float one = min(1.0, 2.5 * meld), top = root.y + MELD_TOP * uMeadowSize.x;
    /* 一片叶子大致一个明暗，影子的边才是一片片叶子拼出来的，不是喷上去的 */
    vec3 spot = vec3(root.x, top, root.z);
    vWorld = mix(vWorld, spot, one * vec3(0.8, 1.0, 0.8));
    shaded = mix(shaded, spot, one * vec3(0.8, 1.0, 0.8));
  }
  #endif
  mat3 R = mat3(M);
#ifdef HERB
  /* 单层薄片挤在一起，查影子时朝太阳挪一点，免得自己给自己投出一条条细纹 */
  shaded += cross(uSunX, uSunY) * 0.04;
#endif
  viewNormal = mat3(viewMatrix) * (R * (facing / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2]))));
  #ifdef ROOTS
  if (meld > 0.0) {
    #ifdef TILE
    vec3 sky = normalize(vUp);
    #else
    vec3 sky = vec3(0.0, 1.0, 0.0);
    #endif
    viewNormal = mix(normalize(viewNormal), mat3(viewMatrix) * sky, meld);
  }
  #endif
#endif
  ${vertexTail}
#if (defined(FOLIAGE) || defined(HERB)) && !defined(DEPTH_PASS)
  /* 低头看时草顺着倒下来，会把夹在里面的圆叶、宽叶盖住：比远近时让它们往镜头挪近几厘米，位置不动 */
  float lift = 0.2 * uLay.x;
  if (lift > 0.0) {
    vec4 near = projectionMatrix * viewMatrix * vec4(stands + normalize(cameraPosition - stands) * lift, 1.0);
    gl_Position.z = near.z / near.w * gl_Position.w;
  }
#endif
#ifdef ROOTS
  /*
   * 离叶尖多远，草丛越往里越暗。远处一片草只剩几个像素，根和尖分不开，慢慢收掉。
   * 这个数记在朝向的长短里：反正后面只用朝向，不用长短。几万片草多传一个数，整帧要慢百分之七
   */
  if (uRoots > 0.0)
    vNormal *= sqrt(1.0 + mix(1.0 - smoothstep(0.02, 0.84, at.y), MELD_DEEP, meld) * (1.0 - smoothstep(7.0, 20.0, distance(cameraPosition, root))));
#endif
#if defined(TILE) && !defined(DEPTH_PASS)
  /* 雾在顶点上算好再传下去，草叶叠得再多层也只算一次 */
  vMist = uMist.x + uAir.w > 0.0 ? mistTo(vWorld) : vec4(0.0);
#ifdef PLACED
  vRise = stands.y - root.y;
#endif
#endif
#if defined(HERB) && defined(PLACED) && !defined(DEPTH_PASS)
  vRise = stands.y - root.y;
#endif
}
`;

const parts = /* glsl */ `
varying vec3 vInk;
uniform float uSoft; // 有多像一整片朝上的草坪那样受光
#if defined(BLADE) || defined(EDGE) || defined(HERB)
uniform float uBladeBright;
#endif
#ifdef TILE
varying vec3 vUp, vLevel;
uniform vec4 uMeadowLod;
#endif

vec3 surfaceColour() {
  vec3 c = vInk;
#if defined(BLADE) || defined(EDGE) || defined(HERB)
  c *= uBladeBright;
#endif
#ifdef TILE
  if (uMeadowLod.w > 0.0) c = mix(c, vLevel * (0.35 + 0.65 * vInk.g / max(0.05, max(vInk.g, vInk.r))), uMeadowLod.w);
#endif
  return c;
}
vec3 surfaceNormal(vec3 n, vec3 colour) {
#ifdef TILE
  vec3 up = mat3(viewMatrix) * normalize(vUp);
#else
  vec3 up = upInView();
#endif
#ifdef FLAT_INK
  return normalize(mix(n, up, mix(uSoft, 1.0, uRules.x)));
#else
  return normalize(mix(n, up, uSoft));
#endif
}
`;

export type WindSettings = {
  /** 到多高算梢头 */ top: number;
  amplitude: number;
  /** 度 */ direction: number;
  length: number;
  width: number;
  gust: number;
  turbulence: number;
};
export type LeafOptions = {
  kind: LeafKind;
  wind: WindSettings;
  /** 柔光：1 是完全当成朝上受光 */ soft: number;
  /** 身上影子最多糊到多宽 */ shadowLimit?: number;
  /** 小草两次换级各在多远，从多远开始收、收到多远没有 */ lod?: T.Vector4;
  /** 草坡的草，一片只打一次光（meadow/once.ts）：make 是算光的那一遍，take 是画草、去图里取 */ once?:
    "make" | "take";
  /** 草坡的草：照哪一刻的镜头和远近，见 meadow/sight.ts */ sight?: Uniforms;
  /** 花头绕着哪一点转、原来朝哪 */ head?: { pivot: T.Vector3; normal: T.Vector3 };
};

/** 一种叶子的两份材质：看得见的，和投影用的（形状要跟着风和触摸走） */
export const createLeaf = (o: LeafOptions) => {
  const a = (o.wind.direction * Math.PI) / 180;
  const uniforms: Uniforms = {
    ...o.sight,
    uSoft: { value: o.soft },
    uWind: { value: new T.Vector2(o.wind.top, o.wind.amplitude) },
    uWindField: { value: new T.Vector4(Math.cos(a), Math.sin(a), o.wind.length, o.wind.gust) },
    uWindBand: { value: new T.Vector2(o.wind.width, o.wind.turbulence) },
    ...(o.lod ? { uHerbLod: { value: o.lod } } : {}),
    uHeadPivot: { value: o.head?.pivot ?? new T.Vector3() },
    uHeadNormal: { value: o.head?.normal ?? new T.Vector3(0, 1, 0) },
  };
  const grass = o.kind === "blade" || o.kind === "edge" || o.kind === "tile";
  const defines: Record<string, string | number> = { [o.kind.toUpperCase()]: 1 };
  if (grass) defines.FLAT_INK = defines.RULES = 1;
  /* 只取现成的颜色，受光那一摊全不要：和投影用的一样，只管站在哪 */
  const taking = o.once === "take",
    lit: Record<string, string | number> = taking
      ? { ...defines, DEPTH_PASS: 1 }
      : { ...defines, CONTACT: 1, RIM: "1.0" };
  if (grass && !taking) lit.ROOTS = 1;
  if (o.kind === "tile" && !taking) lit.MIST = 1;
  if (o.shadowLimit !== undefined) lit.SHADOW_LIMIT = o.shadowLimit.toFixed(4);
  const material = createSurface({
    name: o.once === "make" ? "leaf-once" : `leaf-${o.kind}` + (taking ? "-far" : ""),
    vertex,
    once: o.once && { part: o.once, drop: [mistGlsl, herbGlsl] },
    parts,
    uniforms,
    defines: lit,
    side: T.DoubleSide,
    vertexColors: o.kind !== "herb",
  });
  const depth = lasting(
    new T.ShaderMaterial({
      name: `leaf-${o.kind}-depth`,
      vertexShader: vertex,
      fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
      uniforms: { ...shared, ...uniforms },
      defines: { ...defines, DEPTH_PASS: 1 },
      side: T.DoubleSide,
    }),
  );
  return { material, depth };
};
export type Leaf = ReturnType<typeof createLeaf>;
