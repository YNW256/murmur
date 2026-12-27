import * as T from "three";
import { seasonNoiseGlsl, snowLoadGlsl } from "./glsl-season";
import { shared, type Uniforms } from "./shared";
import { createSurface, vertexHead, vertexTail } from "./surface";
import { landGlsl } from "./glsl-land";
import { LAMPS } from "./glsl-lamp";
import { mistGlsl } from "./glsl-sky";
import { touchGlsl, windGlsl } from "./glsl-touch";
import type { WindSettings } from "./leaf";
import { clothGlsl, stemGlsl, swayGlsl } from "../life/glsl-sway";
import { ACROSS, ALONG, LINES, PIECES } from "./patina";
import { GRAIN } from "../kit/grain";
import { LAY, STRANDS } from "../kit/rope";
import { BANK } from "../water/basin";
import { lowSunGlsl } from "./road-paint";

/** 名册（things/crowd.ts）一行记几块，一块占几格 */
export const ROW = 64,
  CELLS = 5;

/**
 * 摆上去的东西用的几种材质：
 *   solid  石头、木头、瓦、墙：一笔一笔的颜料，棱上有浅边，暗部不发绿
 *   crown  树冠、灌木、藤：整团像软球一样受光，一簇一簇随风晃
 *   lawn   长在草里的密叶灌木：受光、投影、随风摆都和草、花一样，碰到以后怎么晃和 crown 一样
 */
export const instanceHead = /* glsl */ `
${vertexHead}${swayGlsl}
#ifdef USE_INSTANCING
void takeSeat() {}
#else
/* 好多种零件排在一份大网格里一次画完：每个点记着自己这种的头一块在名册上排第几，矩阵和颜色照着去取，见 things/crowd.ts */
attribute float aWho;
uniform highp sampler2D uWho;
mat4 instanceMatrix;
vec3 instanceColor;
void takeSeat() {
  int i = int(aWho) + gl_InstanceID;
  ivec2 at = ivec2((i & ${ROW - 1}) * ${CELLS}, i / ${ROW});
  instanceMatrix = mat4(texelFetch(uWho, at, 0), texelFetch(uWho, at + ivec2(1, 0), 0), texelFetch(uWho, at + ivec2(2, 0), 0), texelFetch(uWho, at + ivec2(3, 0), 0));
#ifndef DEPTH_PASS
  instanceColor = texelFetch(uWho, at + ivec2(4, 0), 0).rgb;
#endif
}
#endif
#if defined(MIST) && !defined(DEPTH_PASS)
/* 雾和远处的空气几米才变一点点，在点上算好就够了，一帧省零点几毫秒，肉眼分不出。小块上贴着草的那一层还是逐像素 */
${mistGlsl}
varying vec4 vMist;
#endif
varying vec3 vInk;
varying float vTall; // 离它站的地方多高
varying float vGround; // 离地面多高。瓦、墙上的石块也从地面算起
uniform sampler2D uMeadow;
uniform vec4 uMeadowAt;
${landGlsl}`;

const solidVertex = /* glsl */ `
${instanceHead}
attribute vec3 aSkin; // xy 表面上的位置（米），z 这个面的种子；磨过的石头带半个小数，见 kit/wear.ts
attribute vec3 aLook; // x 什么料，y 多敞亮，z 是不是浅边
attribute vec3 aGlow; // 磨过的石头：离磨白的三条棱还有多近
varying vec3 vLook, vGlow;
varying vec4 vPatina; // 磨过的石头：旧痕图查哪两处。别的：xy 表面上的位置，z 这个面的种子
flat varying vec2 vWorn; // 磨损、崩口、排线、棱线、沾多少土，还是矩阵里并着的那两个数，像素里再拆
varying float vHigh;
varying float vDeep; // 在水面以下多深，米；负的是在水面上
varying vec3 vArc;
uniform float uWindWent;
uniform sampler2D uPoolA;
uniform vec4 uPoolAt;
#ifdef SPIN
attribute float aSpin;
#endif
#ifdef CLOTH
${clothGlsl}
#endif
#ifndef DEPTH_PASS
/*
 * 木头、绳子：把 kit/grain.ts 并在 aSkin.z 里的几个数拆开。每个面在旧痕图上各查各的地方，正着、倒着、镜像着；
 * 只看这一件的运气和第几个面，挪动、转、放大都不变。棱上的磨损按它在这件东西上的位置查，两边的面才接得上
 */
/* 这一件自己的两个滑块（kit/wear.ts 的 wearOn），0 到 10，5 是平常 */
vec2 woodSlides() {
  float own = mod(floor(instanceMatrix[2][3] / 2048.0), 32.0) + 32.0 * floor(instanceMatrix[1][3] / 4194304.0);
  return instanceMatrix[2][3] < 1.0 ? vec2(5.0) : vec2(mod(own, 11.0), floor(own / 11.0 + 0.01));
}
void grainAt(float size) {
  float who = mod(floor(aSkin.z), 64.0), luck = fract(instanceMatrix[2][3]);
  vec3 dice = fract(vec3(who, who + 17.0, who + 43.0) * vec3(0.1031, 0.1030, 0.0973) + luck);
  dice += dot(dice, dice.yxz + 33.33);
  dice = fract((dice.xxy + dice.yxx) * dice.zyx);
  vec2 slides = woodSlides();
  vPatina.zw = size / LINES * vec2(dot(position, vec3(0.93, 0.7, -0.42)), dot(position, vec3(-0.38, 0.86, 0.79))) + luck * vec2(7.0, 13.0);
  if (aLook.x > 1.25) {
    vPatina.xy = aSkin.xy;
    vGlow = vec3(dice.xy * 6.2832, step(0.25, fract(aSkin.z)));
    /* 锯开的面：几圈年轮，多深 */
    vWorn = vec2(mod(floor(aSkin.z / 64.0), 16.0), floor(aSkin.z / 1024.0) / 31.0 * 0.9) + slides * 16.0;
    return;
  }
  /* 纹理和板子差几度，不是跟尺子一样平行；圆木差得少 */
  vec2 skin = aSkin.xy;
  skin.x += skin.y * (0.13 + 0.09 * min(aLook.z, 0.0)) * (fract(dice.z * 7.3) - 0.5);
  /* 树皮、圆木上的东西大：远看只有两三条色带、三五道长裂纹 */
  bool pole = mod(floor(aSkin.z / 64.0), 16.0) > 14.5 && aLook.z < 0.5;
  if (abs(aLook.x - 0.75) < 0.05 || pole) skin *= 0.55;
  vPatina.xy = skin * size * vec2(dice.x > 0.5 ? 1.0 : -1.0, dice.y > 0.5 ? 1.0 : -1.0) / vec2(ACROSS, ALONG) + dice.yz * vec2(7.0, 11.0);
  vec4 q = floor(aSkin.z / vec4(64.0, 1024.0, 32768.0, 524288.0));
  q.xyz = mod(q.xyz, vec3(16.0, 32.0, 16.0));
  vGlow = vec3(q.x > 14.5 ? 0.0 : q.x / 7.0 - 1.0, q.y > 30.5 ? 0.0 : q.y / 15.0 - 1.0,
    /* 这条棱磨得多不多：一件东西上只有一两条边磨得亮，多半是朝上的 */
    0.5 + 0.5 * sin(dot(normal, vec3(5.1, 3.3, 4.4)) + who * 2.4 + luck * 19.0) + 0.35 * normal.y);
  /* 左右没有边的：8 是圆木，9 是别的。竖着的那格再并上一个 0 到 250 的骰子：这块板上画哪一笔 */
  vWorn = vec2(q.x > 14.5 ? (pole ? 8.0 : 9.0) : min(7.0, GRAIN_WIDE * size), q.y > 30.5 ? 9.0 : min(7.0, GRAIN_LONG * size)) + slides * 16.0;
  vWorn.y += 256.0 * floor(dice.x * 251.0);
  /* 刷了漆的、铁的不是木头色：偏青偏白偏红的是漆，又暗又灰的是铁。0 是木头，3 是漆，4 是铁 */
  float coat = max(smoothstep(0.74, 0.9, vInk.b / vInk.r), max(smoothstep(0.92, 1.02, vInk.g / vInk.r), smoothstep(0.45, 0.39, vInk.g / vInk.r) * smoothstep(0.2, 0.3, vInk.r)));
  float most = max(vInk.r, max(vInk.g, vInk.b)), dull = 1.0 - min(vInk.r, min(vInk.g, vInk.b)) / most;
  if (aLook.x > 0.9) vWorn.x += 256.0 * (dull < 0.26 && most < 0.32 && vInk.b / vInk.r > 0.74 ? 4.0 : floor(coat * 3.0 + 0.5));
  /* 白桦那样的白树皮 */
  else if (aLook.x > 0.7 && vInk.r > 0.36 && vInk.b / vInk.r > 0.72) vWorn.x += 768.0;
  /* 一块一块深浅、冷暖差一点。圆木的一道道面差得少 */
  vInk *= 1.0 + (0.13 + 0.08 * min(aLook.z, 0.0)) * (dice.z - 0.5) * vec3(0.9, 1.0, 1.12);
}
#endif
void main() {
  takeSeat();
  mat4 M = instanceMatrix;
#ifdef SPIN
  /* 风车：转的角度只看风走了多远，风停它就停，风大它就快 */
  float turn = uWindWent * aSpin, turnC = cos(turn), turnS = sin(turn);
  mat3 wheel = mat3(turnC, turnS, 0.0, -turnS, turnC, 0.0, 0.0, 0.0, 1.0);
  M = M * mat4(wheel);
  /* 最下面那一行藏着编号，不能跟着转 */
  M[0][3] = instanceMatrix[0][3];
#endif
#ifdef CLOTH
  /* 布：碰到的地方凹下去，风里鼓起来 */
  vec3 cloth = clothAt(M);
  vec3 stands = (M * vec4(position + aPush * cloth.x, 1.0)).xyz;
#else
  vec3 stands = (M * vec4(position, 1.0)).xyz;
#endif
  if (aLook.x > 5.5 && aLook.x < 6.5) {
#ifdef DEPTH_PASS
    /* 火自己是光，不投影子：整团缩成一个点 */
    stands = M[3].xyz;
#else
    /* 火苗跟着风走过的路一窜一窜，根不动，尖上最活 */
    float up = aSkin.y * length(M[1].xyz), beat = uWindWent * 5.0 + aSkin.z * 2.4;
    stands += vec3(sin(beat - up * 9.0), 0.9 * sin(beat * 1.37 + 1.0), cos(beat * 0.83 - up * 7.0)) * up * up / (1.0 + 3.0 * up * up) * 0.42;
#endif
  }
  /* 被碰到：整件从根上晃，挂着的绕着钩子荡，门绕着门轴转 */
  vec4 sway = swayOf(M);
  stands = swayed(stands, M, sway);
  vec3 shaded = stands, viewNormal = vec3(0.0);
  vHigh = stands.y;
  vTall = stands.y - M[3].y + max(0.0, instanceMatrix[3][3] - 1.0);
  /* 按这一点脚下的地面算，不按正中算，台子边上弯下去的那一段也算：坡上低的那一侧，土才沾在石头和地相接的地方 */
  vGround = stands.y - landHeight(stands.xz);
  vDeep = -1.0;
#ifndef DEPTH_PASS
  {
    /* 站在水里的：脚下是河床，不是岸上的地，不然水下那一截全当成贴着地，黑成一块 */
    vec2 q = (stands.xz - uPoolAt.xy) * uPoolAt.zw;
    if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
      vec4 pool = textureLod(uPoolA, q, 0.0);
      if (pool.r > ${(-BANK).toFixed(3)}) {
        vDeep = (pool.a - stands.y) * mix(0.6, 1.0, smoothstep(0.05, 0.3, pool.r));
        vGround += 0.16 * smoothstep(0.0, 0.2, pool.r);
      }
    }
  }
  vInk = color * instanceColor;
  vPatina = vec4(aSkin.xy * length(M[1].xyz), aSkin.z + M[3].x * 7.0, 0.0);
  vLook = aLook;
  vGlow = aGlow;
  /* 埋着的石头：第二个数是比土高多少米，跟着放大缩小 */
  if (aGlow.z > 0.5 && aLook.x < 0.3) vGlow.y *= length(M[1].xyz);
  vArc = vec3(normal.xz, fract(sin(dot(M[3].xyz, vec3(12.99, 78.23, 37.72))) * 4375.85));
  vWorld = stands;
  mat3 R = mat3(M);
#ifdef CLOTH
  vec3 own = clothNormal(normal, cloth);
#else
  vec3 own = normal;
#endif
  vec3 n = swayedNormal(normalize(R * (own / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])))), M, sway);
#ifdef CLOTH
  vInk *= clothInk(swayedNormal(normalize(R * (normal / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])))), M, sway), n);
#endif
  vWorn = vec2(0.0);
  if (aLook.x < 0.5 && fract(aSkin.z) > 0.25) {
    /* 磨过的石头：运气和五个滑块藏在矩阵用不到的那两格里（kit/wear.ts 的 wearOn），在这里拆开。
       同一种网格摆十块，每个面在旧痕图上各查各的地方、各转各的方向；只看运气和第几个面，所以挪动、转、放大都不变 */
    float who = floor(aSkin.z), a = instanceMatrix[2][3], b = instanceMatrix[1][3], luck = fract(a);
    vec3 dice = fract(vec3(who, who + 17.0, who + 43.0) * vec3(0.1031, 0.1030, 0.0973) + luck);
    dice += dot(dice, dice.yxz + 33.33);
    dice = fract((dice.xxy + dice.yxx) * dice.zyx);
    vec3 more = fract(dice.zxy * 71.7 + dice);
    a = floor(a); b = mod(floor(b), 4194304.0);
    float flake = max(0.25, mod(floor(a / 32.0), 64.0) / 20.0);
    vWorn = vec2(mod(a, 32.0), b);
    float wear = vWorn.x / 20.0;
    /* 小片和缺口歪不到半个直角：缺口上边暗、下边亮，倒过来就鼓出来了。排线什么方向都行 */
    float s = sin(dice.x - 0.5), c = cos(dice.x - 0.5);
    vec2 p = vec2(dice.y > 0.5 ? -aSkin.x : aSkin.x, aSkin.y);
    vPatina.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y) / (PIECES * flake) + dice.yz * 7.0;
    s = sin(more.x * 6.2832); c = cos(more.x * 6.2832);
    vPatina.zw = vec2(c * p.x - s * p.y, s * p.x + c * p.y) / LINES + more.yz * 7.0;
    /* 整个面也深一点、浅一点，歪一点 */
    more -= 0.5;
    vInk *= 1.0 + 0.07 * wear * more.x * vec3(0.96, 1.0, 1.05);
    n = normalize(n + 0.05 * wear * more);
  }
  if (aLook.x > 0.4 && aLook.x < 0.47) vWorn = woodSlides();
  if (abs(aLook.x - 1.0) < 0.5) grainAt(length(M[1].xyz));
  viewNormal = mat3(viewMatrix) * n;
#endif
  ${vertexTail}
#ifndef DEPTH_PASS
#ifdef MIST
  vMist = uMist.x + uAir.w > 0.0 ? mistTo(vWorld) : vec4(0.0);
#endif
  if (aLook.x > 5.5) {
    /* 灯芯的光晕是一张朝着镜头的圆片，会把往前倒的火苗切成两截：火苗上半截的深浅往后让一点，光晕总盖在上面 */
    vec4 back = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.14 * smoothstep(0.12, 0.3, aSkin.y * length(M[1].xyz)), 0.0));
    gl_Position.z = back.z / back.w * gl_Position.w;
  }
#endif
}
`;
const solidParts = /* glsl */ `
/* 火苗上不积雪；很背的地方（帐篷里、井里、空心木头里）也落不进去 */
#define SNOW_UP(u) (vLook.x > 5.5 || vLook.y < 0.45 ? -1.0 : (u))
varying vec3 vInk, vLook, vGlow;
varying vec4 vPatina;
flat varying vec2 vWorn;
vec4 vWear = vec4(0.0); // 磨损、崩口、排线、棱线各多少
float vSoil = 0.0; // 石脚沾多少土
uniform float uRelief;
float reliefHere = 1.0; // 这一点留几成立体感：1 照实受光，0 一个颜色
float strokeHere = 0.0; // 这一点的笔触是深是浅，-1 到 1。明暗的边界跟着它走，才是画出来的，不是尺子量的
uniform vec3 uSoilInk[3]; // 平常、深的、浅的
uniform sampler2D uPatinaStone;
uniform float uPatinaOn;
varying float vDeep;
varying vec3 vArc; // xy 没摆好之前朝左右、朝前后各偏多少：一片瓦上从左到右、从上到下，它一路连着变；z 每一块自己的运气
uniform float uLift, uLampOn;
uniform float uGrain; // 木纹、墙面的笔触画几成
uniform vec4 uSolid; // x 笔触多明显，y 暗部多冷，z 浅边多亮，w 缝里多暗

float skinHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/* 一笔一笔的颜料：盖在最上面的那一笔说了算，返回 -1 到 1 的深浅 */
float brushed(vec2 p, vec2 cell, float tilt) {
  vec2 q = p / cell, i = floor(q), f = fract(q);
  float top = -1.0, tone = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = i + g, o = vec2(skinHash(c), skinHash(c + 5.3));
    float r = skinHash(c + 9.7), a = (skinHash(c + 2.9) - 0.5) * tilt;
    vec2 d = mat2(cos(a), sin(a), -sin(a), cos(a)) * (g + o - f) * vec2(1.0, 1.35);
    if (dot(d, d) < 0.62 && r > top) { top = r; tone = skinHash(c + 4.1) * 2.0 - 1.0; }
  }
  return tone;
}
/*
 * 石面。只查图（patina.ts），查两次。图上离中间越远的地方磨得越早，滑块就是那道门槛：
 *   一个大面里深浅不同的小片，边一头利一头虚；从棱往面里漫的浅色，碎边；缺口、裂纹，一半暗一半亮；铅笔排线
 */
${lowSunGlsl}float stoneLine = 0.0; // 棱线在这一点多亮，下雨时反光也看它
float soilOn = 0.0; // 这一点是不是沾着土
float slabOn = 0.0; // 是陷在土里的石板：沿口磨白一道，沙一处一处地拱上来
vec3 soilPaint = vec3(1.0); // 路上的土最后再乘的颜色，和路面颜料一样
float laidOn = 0.0; // 是嵌在地里的：不只颜色，它自己就是地
vec3 stoneSkin(vec3 c) {
  float wear = vWear.x;
  vec2 lines = texture2D(uPatinaStone, vPatina.zw).gb * 2.0 - 1.0;
  /* 小片的边跟着排线抖一点，不是尺子画的 */
  vec2 marks = texture2D(uPatinaStone, vPatina.xy + lines * 0.0012).ra * 2.0 - 1.0;
  float near = vGlow.z > 0.5 ? vGlow.x : max(vGlow.x, max(vGlow.y, vGlow.z)), old = max(0.0, wear - 0.9);
  float gate = 0.62 - 0.5 * wear, deep = abs(marks.x);
  float piece = marks.x * smoothstep(gate - 0.15, gate + 0.25, deep) * min(1.0, wear * 1.8) * (1.0 + 1.3 * old);
  float worn = smoothstep(0.0, 0.3, near - 0.95 + 0.5 * wear + 0.45 * lines.x + 0.2 * marks.x) * step(0.0, near) * min(1.0, wear * 1.6);
  /* 石板的沿口：窄窄一道，边是碎的，漫多宽由网格上记的远近管 */
  if (slabOn > 0.5) worn = 1.25 * smoothstep(0.0, 0.16, near - 0.96 + 0.42 * wear + 0.24 * lines.x + 0.12 * marks.x) * min(1.0, wear * 1.6);
  /* 缺口多半在棱边上，面中间很少 */
  gate = 1.0 - (vWear.y * (1.0 + old)) * (0.2 + 0.6 * smoothstep(0.3, 0.9, near));
  float chip = marks.y * smoothstep(gate, gate + 0.3, abs(marks.y)) * step(0.01, vWear.y);
  stoneLine = smoothstep(0.0, 0.25, vWear.w) * smoothstep(0.93 - 0.13 * vWear.w, 0.96, near) * smoothstep(0.1, 0.5, vWear.w + 0.5 * marks.x + 0.4 * lines.x);
  float k = uSolid.x * uPatinaOn;
  /* 太阳低的时候，金光把红的顶到头，深浅只剩一半：平躺着的石板正对着天，色块全没了。那时画重一点，底子压一点 */
  k *= 1.0 + 1.1 * slabOn * lowSun();
  /* 亮的偏暖，暗的偏冷 */
  c *= 1.0 + k * (0.19 * piece + 0.1 * vWear.z * lines.y + 0.42 * chip) * vec3(1.05, 1.0, 0.93);
  c = mix(c, slabOn > 0.5 ? c * vec3(1.27, 1.24, 1.17) + 0.025 : c * vec3(1.18, 1.15, 1.09) + 0.012, min(1.0, k * worn * 0.75));
  return mix(c, c * vec3(1.2, 1.17, 1.11) + 0.02 + 0.03 * vWear.w, k * stoneLine);
}
/*
 * 木面。查两次图：一次顺着木纹（patina.ts 的 wood），一次按位置查石头那张，借它的碎边、缺口。
 *   宽而淡的色带，几根细长的深线（离端头越近露出来的越多，看着是从端头裂进来的）；端头一截略深；
 *   棱上磨亮一道，宽窄不匀，有断开，转角处宽，往里是碎边
 */
uniform sampler2D uPatinaWood;
uniform vec2 uWood; // 全场的：x 木纹多明显，y 磨得多旧
vec2 woodHere = vec2(1.0), sizeHere = vec2(0.0); // 乘上这一件自己的；和滑块并在一起传过来的那两个数
float coatHere = 0.0; // 刷了几成漆，超过 1 是铁
float diceHere = 0.0; // 这一面的骰子，0 到 250
/*
 * 一块板上最多一笔：一条宽而淡的色带，或者从一头裂进来的一根长裂纹；三块里有一块什么都没有，越小的件越干净。
 * 大小跟着板子走，不跟着米走：half_ 是板子的半宽，板越小，笔触相对越大。返回色带、裂纹各有多深
 */
vec2 oneStroke(float half_, float px) {
  vec3 r = fract(diceHere * vec3(0.61803, 0.75488, 0.56984) + vec3(0.13, 0.57, 0.91));
  float none = mix(0.34, 0.7, smoothstep(0.03, 0.012, half_)), s = vGlow.x;
  /* 斜着看过去，一个像素横跨的板面更宽：照真的算，细线才不会断成一串点 */
  px = max(px, fwidth(vGlow.x) * half_);
  float soft = px / half_;
  if (r.x < none || sizeHere.y < half_ * 1.7) return vec2(0.0);
  /* 顺着板走了几个半宽。两笔都微微弯着走 */
  float run = vPatina.y * ALONG / half_, bend = 0.15 * sin(run * 0.23 + r.z * 6.28) + 0.06 * sin(run * 0.6 + r.y * 9.0);
  if (r.x < none + (1.0 - none) * 0.62) {
    /* 一边利，一边虚；走着走着收窄、再放宽 */
    float wide = (0.3 + 0.24 * r.z) * (0.62 + 0.38 * sin(run * 0.17 + r.x * 20.0)), d = (s - (r.y - 0.5) * 0.9 - bend) * (r.z > 0.5 ? 1.0 : -1.0);
    return vec2(smoothstep(wide + soft, wide - 0.05 - soft, d) * smoothstep(-wide * 1.1, wide * 0.7, d), 0.0);
  }
  if (sizeHere.y > 7.5) return vec2(0.0);
  float far = sizeHere.y * (1.0 - (r.z > 0.5 ? 1.0 : -1.0) * vGlow.y), reach = min(half_ * (5.0 + 8.0 * r.y), sizeHere.y * 1.4);
  float thick = clamp(half_ * 0.055, 0.0007, 0.0032) * pow(max(0.0, 1.0 - far / reach), 0.7);
  return vec2(0.0, smoothstep(thick + px, thick * 0.3, abs(s - (r.y - 0.5) * 0.9 - 0.5 * bend) * half_) * min(1.0, thick / px * 1.5));
}
/*
 * 我们的木头偏黄，像刷了清漆；参考图里不管深浅都是同一种暖栗色（色相 27 度上下）。黄的往栗色收，只动色相，浓淡不变；
 * 灰的旧木头、刷了漆的不动；稻草是另一种料。开个方就差不多是眼睛看到的数
 */
vec3 chestnut(vec3 c) {
  vec3 q = sqrt(c);
  float span = max(q.r - q.b, 1e-3), hue = (q.g - q.b) / span;
  if (q.g > q.r || q.b > q.g) return c;
  float k = smoothstep(0.1, 0.25, span / max(q.r, 1e-3)) * smoothstep(0.95, 0.8, hue) * (1.0 - min(1.0, coatHere));
  hue = mix(hue, min(hue, 0.42), 0.85 * k);
  /* 太鲜的收一档：参考里最鲜也只到六成 */
  q.b = max(q.b, q.r * mix(0.0, 0.5, k));
  q.g = q.b + hue * (q.r - q.b);
  /* 又浅又鲜的那几种压一点，不然成了橘子色 */
  return vec3(c.r, q.g * q.g, q.b * q.b) * mix(1.0, 1.0 - 0.17 * smoothstep(0.36, 0.75, c.r), smoothstep(0.1, 0.3, span / max(q.r, 1e-3)) * (1.0 - min(1.0, coatHere)));
}
/* 路上的木板、木桩锯口：纹理一笔笔做在网格上了，这里只照滑块调它们多深。板子的颜色收进木头那一家；锯口和 ringSkin 一样留着蜜色。见 clay.ts 的 STUFF.deck */
vec3 trodden() {
  vec2 slides = 0.2 * uWood * vWorn;
  vec3 c = vInk * pow(max(vGlow.x, 0.1), mix(1.0, vGlow.y > 0.5 ? slides.y : slides.x, uPatinaOn * uGrain) - 1.0);
  /* 平铺着晒得透，同一个栗色会发粉：再往黄里收一点，才和立着的栅栏、桥一个颜色 */
  if (vLook.x < 0.44) return c;
  c = chestnut(c);
  /* 灰的旧木头不动 */
  return c * mix(vec3(1.0), vec3(0.97, 0.93, 0.8), smoothstep(0.1, 0.25, 1.0 - sqrt(min(c.b, c.r) / max(c.r, 1e-3))));
}
vec3 woodSkin(vec3 c, float line) {
  /* 铁件：只有一点点深浅 */
  if (coatHere > 1.1) return c * (1.0 + 0.05 * uPatinaOn * uGrain * (texture2D(uPatinaStone, vPatina.zw).r - 0.5));
  vec4 g = texture2D(uPatinaWood, vPatina.xy) * 2.0 - 1.0, m = texture2D(uPatinaStone, vPatina.zw) * 2.0 - 1.0;
  float k = uPatinaOn * uGrain, px = 0.0007 / gl_FragCoord.w, old = woodHere.y;
  bool sawn = vLook.x > 0.97 && (sizeHere.x < 7.5 || sizeHere.x > 8.5);
  strokeHere = sawn ? 0.0 : g.r;
  if (vLook.x > 0.97) c = chestnut(c);
  /* 插进地里、搁在地上的：贴着地一圈暖暗，两档，一笔高一笔低，越往下越深 */
  float h = max(vGround, 0.0), lift = max(0.008, 0.02 + 0.014 * m.r + 0.012 * g.r + 0.014 * g.a);
  c *= 1.0 - k * (0.12 * smoothstep(lift * 1.9, lift * 1.5, h) + 0.16 * smoothstep(lift * 0.95, lift * 0.35, h)) * vec3(0.85, 1.0, 1.1);
  if (vLook.x < 0.65) return c * (1.0 + k * woodHere.x * (0.07 * g.r + 0.06 * g.a));
  float across = sizeHere.x * (1.0 - abs(vGlow.x)), along = sizeHere.y * (1.0 - abs(vGlow.y)), near = min(across, along);
  float end = exp(-along * 28.0) * smoothstep(0.03, 0.09, sizeHere.y) * (1.0 - line);
  /* 白桦的皮是横着长的，竖纹一根也没有：把图横过来查，只留两三处淡淡的色块。深的横纹是造出来的，见 trees/birch-tree.ts */
  if (vLook.x < 0.9 && coatHere > 0.5) {
    float bar = texture2D(uPatinaWood, vPatina.yx * vec2(1.7, 0.5)).r * 2.0 - 1.0;
    return c * (1.0 - k * woodHere.x * 0.16 * smoothstep(0.12, 0.5, -bar) * vec3(0.72, 0.95, 1.1) + 0.03 * k * m.b);
  }
  float leafy = greenOf(c), ink = k * woodHere.x * (1.0 - 0.7 * line) * (1.0 - 0.6 * max(leafy, coatHere));
  c *= 1.0 - k * 0.07 * end * vec3(0.85, 1.0, 1.06);
  if (sawn) {
    if (sizeHere.x < 7.5 && line < 0.5) {
      vec2 stroke = oneStroke(sizeHere.x, px);
      c *= 1.0 - ink * (0.1 * stroke.x * vec3(0.84, 1.0, 1.1) + 0.27 * stroke.y * vec3(0.84, 1.0, 1.08));
      /* 一整块从一头到另一头、从一边到另一边，软软地差一点 */
      float way = fract(diceHere * 0.4142) - 0.5;
      c *= 1.0 + k * (0.07 * way * vGlow.y - 0.05 * way * vGlow.x);
    }
    /* 再密的细纹，镜头贴到半米以内才淡淡出来；滑块拉高了，远一点也看得见 */
    ink *= 0.42 * max(smoothstep(0.00034, 0.00018, px), smoothstep(1.2, 2.0, woodHere.x) * smoothstep(0.0016, 0.0007, px));
    c *= 1.0 + ink * (0.12 * g.r + 0.04 * g.a);
  } else {
    /* 宽宽的色带：深的偏红，浅的偏黄。青的藤没有木纹；漆底下的很淡 */
    c *= 1.0 + ink * (0.2 * g.r * (g.r < 0.0 ? vec3(0.86, 1.0, 1.1) : vec3(1.04, 1.0, 0.9)) + 0.04 * g.a);
  }
  if (sawn) {
    /* 上面画过了 */
  } else if (vLook.x < 0.9) {
    /* 带皮的：竖着的长裂纹，裂纹边上的皮翘起来，接住一点光。细线凑得很近才有 */
    c *= 1.0 - ink * 0.27 * smoothstep(0.2, 0.9, -g.b) * vec3(0.9, 1.0, 1.04);
    c *= 1.0 + ink * 0.12 * smoothstep(0.1, 0.8, g.b) * vec3(1.05, 1.0, 0.9);
    ink *= 0.4 * smoothstep(0.0011, 0.0005, px);
  } else ink *= 0.6;
  /* 细长的深线，没几根；离端头越近，露出来的越多 */
  float gate = (sawn ? 0.84 : 0.64) - 0.26 * woodHere.x - (sawn ? 0.12 : 0.3) * end + 0.5 * max(leafy, 0.7 * coatHere);
  c *= 1.0 - ink * 0.36 * smoothstep(gate, gate + 0.4, -g.g) * vec3(0.88, 1.0, 1.05);
  c *= 1.0 + ink * 0.12 * smoothstep(0.1, 0.5, g.g);
  /* 磨亮：沿着棱走一段浓、走一段淡，断开的比连着的多 */
  vec2 at = vPatina.zw * LINES;
  float wave = sin(at.x * 27.0 + 1.9 * sin(at.y * 19.0)) + 0.7 * sin(at.y * 49.0 + 1.3 * sin(at.x * 37.0));
  float on = smoothstep(-0.25, 0.75, wave + 0.35 * m.b + 0.8 * (old - 1.0)) * min(1.0, old * 1.5), corner = exp(-(across + along) * 70.0);
  float pale = smoothstep(0.3, 0.62, dot(c, LUMA)), px2 = min(1.0, sizeHere.x / px * 0.5);
  if (line > 0.5) {
    if (line < 0.8) return c;
    /* 削出来的那道浅边：底色退回去靠近面的颜色，正中走一道亮线，有宽有窄。只有一两条棱磨得亮 */
    on = max(on * smoothstep(0.35, 0.8, vGlow.z), 0.7 * corner * min(1.0, old));
    float wide = sizeHere.x * (0.3 + 0.35 * on + 0.5 * corner) + 0.0006 * m.b, ridge = 1.0 - smoothstep(wide * 0.5, wide + px, abs(vGlow.x) * sizeHere.x);
    vec3 body = c * mix(vec3(0.9, 0.875, 0.83), vec3(0.86, 0.84, 0.8), pale), shine = c * mix(vec3(1.1, 1.06, 0.95), vec3(1.02, 1.0, 0.93), pale) + 0.01;
    /* 刷过漆的：磨到的地方漆掉了，底下是木头 */
    shine = mix(shine, vec3(0.6, 0.37, 0.2), min(1.0, coatHere));
    ridge = mix(0.5, ridge, px2) * (0.18 + 0.82 * on);
    stoneLine = 0.75 * ridge;
    if (coatHere > 0.0) ridge = mix(ridge, smoothstep(0.42, 0.55, ridge), coatHere * px2);
    return mix(c, mix(body, shine, ridge), k);
  }
  float wide = min(old * (0.0006 + 0.0026 * on * smoothstep(-0.4, 0.9, m.g + 0.4 * wave) + 0.006 * corner), 0.3 * min(sizeHere.x, sizeHere.y));
  float worn = on * smoothstep(wide + px, wide * 0.4 - px, near + 0.0009 * m.b) * min(1.0, wide / px);
  c = mix(c, mix(c * vec3(1.18, 1.15, 1.07) + 0.01, vec3(0.6, 0.37, 0.2), min(1.0, coatHere)), k * mix(0.7, 0.45, pale) * worn);
  stoneLine = 0.8 * worn;
  return c;
}
/*
 * 锯开的面：几圈宽宽的年轮，一边利一边虚，歪歪扭扭不同心；一两道裂从芯子往外走；外沿窄窄一圈是树皮，里头挨着一丝亮。
 * vPatina.xy 是离芯子多远、在哪一边（外沿平均是 1）；vGlow.z 从芯子的 0 到外沿的 1
 */
vec3 ringSkin(vec3 c) {
  vec4 m = texture2D(uPatinaStone, vPatina.zw * 1.7) * 2.0 - 1.0;
  float k = uPatinaOn * uGrain, a = atan(vPatina.y, vPatina.x), r = mix(min(length(vPatina.xy), 1.0), vGlow.z, smoothstep(0.5, 0.97, vGlow.z));
  float px = 1.4 * length(vec2(dFdx(vGlow.z), dFdy(vGlow.z)));
  float bent = r * (1.0 + 0.045 * sin(a * 2.0 + vGlow.x) + 0.022 * sin(a * 5.0 + vGlow.y)) + 0.004 * m.b;
  float years = sizeHere.x, q = bent * (years + 0.55) + 0.12, f = fract(q), soft = max(0.04, px * (years + 0.5));
  /* 从里往外慢慢变深，到一年的头上利落地断开 */
  float ring = years > 0.5 ? smoothstep(0.42, 0.5 + soft, f) * (1.0 - smoothstep(0.94 - soft, 0.94 + 0.3 * soft, f)) : 0.0;
  ring *= (0.62 + 0.38 * smoothstep(0.5, 0.95, f)) * (1.0 - smoothstep(0.88, 0.96, r)) * smoothstep(0.5, 0.15, soft - 0.04);
  c *= 1.0 - k * woodHere.x * 0.8 * sizeHere.y * ring * vec3(0.72, 1.0, 1.25);
  /* 裂：从芯子出去的一道长的，从外沿进来的一道短的。直直的，只歪一点点 */
  vec2 d = vPatina.xy / max(length(vPatina.xy), 1e-3), to = vec2(cos(vGlow.x), sin(vGlow.x)), in_ = vec2(cos(vGlow.y), sin(vGlow.y));
  float one = abs(d.x * to.y - d.y * to.x) * r + 0.006 * sin(r * 13.0), two = abs(d.x * in_.y - d.y * in_.x) * r;
  one = dot(d, to) > 0.0 ? smoothstep(0.02 * smoothstep(0.7, 0.1, r) + px, 0.0, one) * smoothstep(0.7, 0.6, r) * smoothstep(0.02, 0.1, r) : 0.0;
  two = dot(d, in_) > 0.0 ? smoothstep(0.026 * smoothstep(0.6, 1.0, r) + px, 0.0, two) * smoothstep(0.6, 0.72, r) : 0.0;
  c *= 1.0 - k * woodHere.x * 0.36 * max(one, two) * vec3(0.85, 1.0, 1.08);
  /* 外沿 */
  float skin = smoothstep(0.945 - px, 0.965 + px, r + 0.012 * m.g);
  c = mix(c, c * vec3(1.08, 1.06, 1.02), k * woodHere.y * smoothstep(0.88, 0.93, r) * (1.0 - skin));
  c *= 1.0 - k * 0.34 * skin * vec3(0.8, 1.0, 1.12);
  return c * (1.0 + k * 0.03 * m.b);
}
/*
 * 绳子：三股拧在一起。每一股从亮到暗是一个柔和的渐变，股和股之间一道细缝，有粗有细；顺着股有几根毛丝。
 * vPatina.x 是绕到几成，y 是走了几个绳子那么粗。股的编号和 kit/rope.ts 里鼓包用的是同一个算法，凹凸对得上
 */
vec3 ropeSkin(vec3 c) {
  float turn = STRANDS * (vPatina.x + vPatina.y / LAY), px = fwidth(turn), f = fract(turn), who = floor(turn);
  float k = uPatinaOn * uGrain * smoothstep(0.9, 0.3, px);
  vec4 g = texture2D(uPatinaWood, vec2(f * 0.05 + who * 0.137, vPatina.y * 0.011 - vPatina.x * 0.02)) * 2.0 - 1.0;
  float gap = min(f, 1.0 - f), wide = 0.055 + 0.03 * sin(vPatina.y * 1.7 + who * 2.1);
  c *= 1.0 + k * (mix(0.085, -0.13, smoothstep(0.18, 0.98, f)) + 0.05 * g.a + 0.03 * g.r) * vec3(0.86, 1.0, 1.2);
  c *= 1.0 - k * 0.4 * smoothstep(wide + px, wide * 0.3 - px * 0.5, gap) * vec3(0.86, 1.0, 1.1);
  /* 缝边上接住一点光 */
  c *= 1.0 + k * 0.07 * smoothstep(0.06, 0.12, f) * smoothstep(0.32, 0.16, f);
  strokeHere = 0.5 - f;
  return c;
}
/*
 * 石脚沾的土。最下面一截就是土的颜色、照土那样受光，上沿一撮高一撮低，跟地面的笔触一样是碎的：
 * 石头和地面相接的那条直线藏进土里，看着像土拱上来，石头埋下去。再往上还有薄薄一层
 */
/* 一排圆钝的小土包，前后两排错开半个，有胖有瘦，返回这里最高的那个有多高。每个只掷一次骰子 */
float mound(float q) {
  float r = fract(floor(q) * 0.6180340 + 0.17), d = fract(q) * 2.0 - 1.0;
  r = fract(r * (r + 33.33) * 7.13);
  return (0.25 + 0.75 * r) * sqrt(max(0.0, 1.0 - d * d * (1.0 + 0.9 * fract(r * 57.3))));
}
float mounds(float q) { q = q * 0.77 + 0.3 * sin(q * 1.7); return max(mound(q), mound(q + 41.5)); }
/*
 * 沿着脚边排过去，一个 size 米宽。only 是这一面朝着横竖哪边，各占几成：横竖各排一排，按朝向掺，不能先按朝向量好走了多远再排——
 * 离原点越远，朝向差一丁点就差出好几个土包，弧面上就成了一排细尖的锯齿，像长了毛
 */
float heaps(vec2 at, vec2 only, float size) { return only.x * mounds(at.x / size) + only.y * mounds(at.y / size); }
/* 土最高爬到多高：滑块是 1 的时候十一厘米。再往上的石头整段跳过，见 surfaceColour */
#define SOIL_MOST 0.115
/*
 * 只有石脚那几厘米要算，摆满石头的场面里这一段占过一帧的五分之一，所以要省着写：
 * 不写循环（一写，显卡就给整个石头预留很多临时空间，哪儿都跟着慢），也不用 fwidth、texture2D
 * （它们要看隔壁的像素，就不能整段跳过去）。一个像素有多宽，按离镜头多远估
 */
vec3 soiled(vec3 c) {
  float away = 1.0 / gl_FragCoord.w;
  /* 起伏只看脚下在哪，转过棱角也接得上；有的地方挤，有的地方疏，不然像一条花边；低的地方就没有，不留一道细边 */
  vec2 at = vWorld.xz;
  float wave = 0.5 + 0.5 * sin(at.x * 11.0 + 2.6 * sin(at.y * 7.0)) * cos(at.y * 9.0 - 1.7 * sin(at.x * 6.0));
  vec3 face = normalize(vNormal) * mat3(viewMatrix);
  vec2 only = face.zx * face.zx / max(dot(face.xz, face.xz), 1e-4);
  float lean = vGround * 0.35, rise = vSoil * (0.003 + 0.04 * wave * wave + 0.026 * heaps(at + lean, only, 0.072) * (0.3 + wave)) - 0.003;
  /* 砖矮：不是一条等高的线，多半露着，有几处沙拱上来盖住一截 */
  if (slabOn > 0.5) rise = vSoil * (0.006 + 0.1 * smoothstep(0.4, 0.95, wave) * (0.45 + 0.55 * heaps(at + lean, only, 0.05)));
  float px = max(0.0006, 0.0006 * away), steep = 1.0 - smoothstep(0.5, 0.8, face.y);
  soilOn = smoothstep(-px, px, rise - vGround) * steep;
  float thin = smoothstep(-px, px, rise * 1.15 + vSoil * (0.005 + 0.016 * heaps(at + 3.1 - lean, only, 0.11)) - vGround) * steep;
  /* 和地上一样，一块深一块浅。受光、积雪也跟着地走，见 surface.ts */
  float tone = textureLod(uPatinaStone, vPatina.yx * 1.9 + 0.37, max(0.0, log2(away))).r - 0.5;
  /* 路上的土深一档，见 assets/paths/tread.ts 的 EARTH */
  vec3 soil = mix(vec3(1.0), vec3(0.9, 0.82, 0.73), slabOn) * mix(uSoilInk[0], tone < 0.0 ? uSoilInk[1] : uSoilInk[2], min(1.0, abs(tone) * 0.8));
  c = mix(c, mix(c, soil, 0.3), thin);
  return mix(c, soil, soilOn);
}
/* 火苗：外皮是自己的橙，正对着眼睛的地方套一片浅黄，越往上收得越窄，像里面还有一片小的 */
vec3 flameInk() {
  float mid = dot(normalize(vNormal), normalize(vViewPosition));
  return mix(vInk, vec3(1.0, 0.72, 0.26), 0.9 * smoothstep(0.0, 0.07, mid - 0.66 - 0.42 * vLook.y));
}
/*
 * 在土里躺久了的石头（assets/paths/sunk.ts）。网格上记着每一点比土高多少，低过土的就是土：和地一个颜色、一样受光，
 * 看上去就是土漫上来盖住了石头。土线碎碎的，漫到面上几小片；露出来的侧面越往下越像土
 */
vec3 sunk(vec3 c) {
  float away = 1.0 / gl_FragCoord.w, level = max(0.0, log2(away * 1.4)), high = vGlow.y, kind = vGlow.z;
  /* 木板、木桩：土线并在第三格里，见 sunk.ts 的 muddy */
  if (slabOn < 0.5) { high = (vGlow.z - 1.0) * 0.05; kind = 2.0; }
  float up = (normalize(vNormal) * mat3(viewMatrix)).y;
  if (kind > 3.5) {
    /* 草地里的石头：四周是草，没有土。侧面从石头的灰往根部过渡到草根的深绿，面上什么也不染 */
    float root = exp(-max(vGround - 0.002, 0.0) / 0.013) * (1.0 - smoothstep(0.7, 0.9, up));
    return mix(c, vec3(0.13, 0.215, 0.062), 0.8 * root);
  }
  vec4 rough = textureLod(uPatinaStone, vWorld.xz * 1.7, level) - 0.5;
  float over = high + 0.008 * rough.r + 0.004 * rough.g - (slabOn > 0.5 ? (vSoil - 0.35) * 0.02 : 0.0), px = 0.0005 + 0.0004 * away;
  soilOn = smoothstep(px, -px, over);
  laidOn = 0.8 * soilOn;
  float tone = textureLod(uPatinaStone, vWorld.zx * 0.9 + 0.37, level).r - 0.5;
  vec3 soil = mix(uSoilInk[0], tone < 0.0 ? uSoilInk[1] : uSoilInk[2], min(1.0, abs(tone) * 0.8));
  /*
   * 路上的土色是颜料在画完以后乘上去的（road-paint.ts），这里也留到最后乘，见 surface.ts：黄昏时红的已经顶到头，先乘就压不下来，
   * 石头跟前会亮出一圈。五毫米以下颜料自己盖得到，不用管；交接的那一毫米渐着来，不然是一圈虚线。三个颜色就是 tread.ts 的 EARTH、LOAM，和砖缝里的潮土 LOAM 乘 WET
   */
  vec3 ink = kind < 1.5 ? vec3(0.955, 0.88, 0.8) : kind < 2.5 ? vec3(0.87, 0.828, 0.782) : vec3(0.696, 0.629, 0.563);
  /* 积了雪，路上的颜料就淡掉了，这里一起淡，不然雪地里每块石头脚边一圈棕 */
  float bare = 1.0 - smoothstep(0.1, 0.6, uSeason.y);
  soilPaint = mix(vec3(1.0), ink * underLowSun(vec3(1.0)), bare * soilOn * smoothstep(0.0042, 0.0058, vGround));
  float stain = exp(-max(over, 0.0) / mix(0.006, 0.0022, smoothstep(0.7, 0.95, up)));
  c = mix(c, soil * ink * ink * 0.9, 0.7 * stain * bare);
  return mix(c, soil, soilOn);
}
vec3 surfaceColour() {
  vec3 c = vInk;
  float line = max(vLook.z, 0.0);
  /* 火自己就是灯，不再吃灯光，不然离灯太近会白成一团 */
  if (vLook.x > 5.5) return flameInk() * (1.0 - 0.9 * uLampOn);
  /* 嵌在地里的，见 clay.ts 的 STUFF.laid */
  if (vLook.x > 0.3 && vLook.x < 0.45) {
    c = underLowSun(vLook.x > 0.4 ? trodden() : vInk);
    if (vGlow.z > 0.3 && vLook.x > 0.4) c = sunk(c);
    soilOn = laidOn = 1.0;
    return c;
  }
  float kind = floor(vLook.x + 0.5);
  slabOn = step(0.15, vLook.x) * step(vLook.x, 0.24);
  {
    float flatter = kind < 0.5 ? FLATTER.x : kind < 1.5 ? FLATTER.y : kind < 2.5 ? FLATTER.z : FLATTER.w;
    reliefHere = 1.0 - min(1.0, (1.0 - uRelief) * flatter * mix(1.0, ROUNDER, max(-vLook.z, 0.0)));
  }
  float px = max(length(dFdx(vPatina.xy)), length(dFdy(vPatina.xy))), plain = uSolid.x * (1.0 - line);
  float deck = step(0.45, vLook.x) * step(vLook.x, 0.47);
  if (deck > 0.5) c = trodden();
  else if (kind < 0.5) {
    if (vWorn.x + vWorn.y > 0.0) {
      vWear = vec4(vWorn.x, mod(vWorn.y, 64.0), mod(floor(vWorn.y / 64.0), 32.0), mod(floor(vWorn.y / 2048.0), 32.0)) / 20.0;
      vSoil = floor(vWorn.y / 65536.0) / 20.0;
      if (vWear.x + vWear.y + vWear.z + vWear.w > 0.0) c = stoneSkin(c);
    }
  } else if (kind < 1.5) {
    coatHere = floor(vWorn.x / 256.0) / 3.0;
    diceHere = floor(vWorn.y / 256.0);
    woodHere = mod(floor(vWorn / 16.0), 16.0);
    sizeHere = mod(vWorn, 16.0);
    woodHere *= 0.2 * uWood;
    /* 木头插进地里，土也拱上来一点，比石头少 */
    vSoil = 0.32 * uPatinaOn;
    if (uGrain * uPatinaOn > 0.0) c = vLook.x > 1.36 ? ropeSkin(c) : vLook.x > 1.25 ? ringSkin(c) : woodSkin(c, line);
  } else {
    /* 墙和瓦的笔触，很轻 */
    vec2 cell = kind < 2.5 ? vec2(0.09, 0.07) : vec2(0.045, 0.05);
    float amp = kind < 2.5 ? 0.035 : 0.07, tilt = 1.1;
    amp *= plain * uGrain * (1.0 - smoothstep(0.35, 1.1, px / min(cell.x, cell.y)));
    if (amp > 0.002) {
      vec2 p = vPatina.xy + vPatina.z * vec2(0.37, 0.61);
      strokeHere = brushed(p, cell, tilt) * 0.62 + brushed(p * 0.47 + 3.1, cell, tilt) * 0.55;
      c *= 1.0 + amp * strokeHere * vec3(1.05, 1.0, 0.92);
    }
  }
  if (slabOn + deck > 0.5) c = underLowSun(c);
  c = mix(c, c * uSolid.z, line);
  /* 缝里和贴着地的地方：暗，也冷一点。木头的缝是它自己的颜色深一档，偏暖 */
  c *= mix(vec3(1.0) - uSolid.w * (kind > 0.5 && kind < 1.5 ? vec3(0.42, 0.54, 0.62) : vec3(0.62, 0.56, 0.44)), vec3(1.0), vLook.y);
  /* 在水里：越往下越像河床的沙子，水再把红的先吃掉。和河床吃得一样快（water/look.ts），底下就化进去了，不是一块深灰 */
  if (vDeep > 0.0) c = mix(c, vec3(0.8, 0.72, 0.58), 1.0 - exp(-vDeep * 16.0)) * exp(-vDeep * vec3(11.0, 4.6, 4.3));
  if ((slabOn > 0.5 && vGlow.z > 0.5) || (deck > 0.5 && vGlow.z > 0.3)) c = sunk(c);
  else if (vSoil > 0.0 && vGround < SOIL_MOST * vSoil && vGround > -0.12 && (normalize(vNormal) * mat3(viewMatrix)).y < 0.8) c = soiled(c);
  return c;
}
/* 淋湿以后哪里亮：棱上的浅边；瓦的弧面上短短一道，每片的位置和深浅都差一点，有的没有 */
float wetGlint() {
  float who = vArc.z, along = 1.0 - abs(-vArc.y * 11.2 - 0.64 - 0.1 * who) / 0.24, px = fwidth(vArc.x);
  float wide = 0.026 * sqrt(sqrt(max(along, 0.0))), away = abs(vArc.x - 0.02 - 0.12 * who);
  float line = abs(vLook.x - 3.0) < 0.5 && along > 0.0 ? smoothstep(wide + 0.004 + px, wide - 0.004 - px, away) * smoothstep(0.8, 1.0, vLook.y) * 0.46 * smoothstep(0.45, 0.95, fract(who * 7.3)) : 0.0;
  return max(line * (1.0 - max(vLook.z, 0.0)), 0.32 * max(abs(vLook.x - 1.0) < 0.5 ? 0.0 : vLook.z, stoneLine));
}
/* 窗户和灯罩：天黑了自己发光，中间亮、边上暖 */
vec3 surfaceGlow(vec3 light) {
  if (vLook.x < 4.5) return light;
  /* 火白天也看得出在亮，天黑了更亮；颜色一直是它自己的，不会烧成一片白 */
  if (vLook.x > 5.5) return flameInk() * mix(vec3(1.05, 0.95, 0.85), vec3(1.12, 0.8, 0.48), uLampOn);
  /* 不是灯火的光（石碑上的刻纹）：亮的是它自己的颜色，不往暖里染 */
  if (vLook.y > 1.01) return mix(light, vInk * 2.6, min(1.0, uLampOn));
  float mid = pow(clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 1.5);
  vec3 tint = mix(vec3(1.0), vInk / max(0.05, max(vInk.r, max(vInk.g, vInk.b))), 0.5);
  return mix(light, tint * mix(vec3(0.84, 0.4, 0.09), vec3(1.0, 0.72, 0.29), mid), min(1.0, uLampOn)) * max(1.0, uLampOn);
}
/* 逆光的亮边：转到侧面的地方，和棱上的浅边 */
vec3 thingEdge(vec3 c, vec3 n, vec3 eye, vec3 sun, float open) {
  float side = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.6), face = smoothstep(-0.25, 0.7, dot(n, sun));
  return (c * 0.6 + 0.12) * face * (side * mix(0.4, 1.3, reliefHere) + max(vLook.z, 0.0) * 0.5) * mix(0.3, 1.0, open);
}
/*
 * 太阳照上来有多亮。照实算是绕着圆柱从亮到黑一路滑下来，像一根塑料管；画画的人只用两档颜色：晒得到、晒不到，
 * 中间很窄的一段过渡，边界跟着笔触走。立体感是几，两种就掺几成
 */
float sunnyHere = 0.0;
float sunSlope(float d) {
  sunnyHere = mix(smoothstep(-0.12, 0.4, d + 0.1 * strokeHere), clamp(d * 1.6, 0.0, 1.0), reliefHere);
  return mix(0.8 * smoothstep(-0.12, 0.4, d + 0.1 * strokeHere), max(d, 0.0), reliefHere);
}
/* 往上掰一点：背光的面不会黑成一块。水底下的光是散的，掰得更多 */
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), max(max(uLift, 0.85 * soilOn + 0.1 * laidOn), 0.92 * smoothstep(0.0, 0.05, vDeep)))); }
`;

const crownVertex = /* glsl */ `
${instanceHead}
${touchGlsl}${stemGlsl}
attribute vec4 aHub; // xyz 簇心，w 晃多少
attribute vec4 aTip; // x 离叶根多远，y 错开节奏（负的就是布，不是叶子；加了 2、4、6 的见 clay.ts 的 KEEPS），z 离中线多远（每加 4 叶尖就少抖八分之一，见 kit/moor.ts；三十二以上是整团朝哪），w 头顶多敞，整数位是成片，见 kit/mass.ts
attribute vec4 aHold; // 花、果子这样的小块长在哪一簇上：xyz 从自己的簇心到那一簇的簇心，w 负的才算，见 kit/moor.ts
varying float vCloth;
varying vec4 vLeaf, vTurn;
#ifndef DEPTH_PASS
uniform vec2 uMass; // x 叶子的深浅、朝向往自己那一块靠几成，y 夕阳有多暖
/* 整团在这里朝哪：aTip.z 三十二以上的部分，见 kit/mass.ts */
vec3 massWay(float code) {
  vec2 o = vec2(mod(code, 22.0), floor(code / 22.0)) / 10.5 - 1.0;
  vec3 n = vec3(o.x, 1.0 - abs(o.x) - abs(o.y), o.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
  return normalize(n);
}
#endif
${seasonNoiseGlsl}${snowLoadGlsl}
#ifdef LAWN
${windGlsl}
uniform vec2 uPlotSize;
/* 球挤进枝叶里：碰着的那一簇整簇让到外面，再顺着歪过去，叶片自己不变形。hub 是簇心，much 是跟着走几成 */
vec3 elbowed(vec3 p, vec3 hub, float size, float much) {
  vec3 away = hub - uTouchBall.xyz;
  float far = uTouchBall.w + 0.13 * size - length(away);
  if (uTouchBall.w <= 0.0 || far <= 0.0 || much <= 0.0) return p;
  away.y = max(away.y, -0.15 * length(away));
  away = normalize(away + vec3(0.0, 1e-4, 0.0));
  far = min(far, 0.34);
  float a = min(far * 3.4, 1.0) * much;
  return hub + spun(p - hub, normalize(vec3(away.z, 0.0, -away.x) + vec3(1e-5, 0.0, 0.0)), a) + away * far * much;
}
#else
uniform float uWindWent;
#endif
uniform vec4 uGust;  // xy 风向，z 两道浪隔多远，w 摆多大
uniform vec2 uFlap;  // x 阵风，y 细碎抖动
#ifdef CLOTH
${clothGlsl}
#endif
#if defined(DEPTH_PASS) && !defined(LAWN)
uniform vec3 uSunX, uSunY;
varying vec3 vGap;   // xy 正对着太阳看，离树根多远（米）；z 这里漏多少光
#endif

void main() {
  takeSeat();
  mat4 M = instanceMatrix;
  float S = length(M[1].xyz);
  float fate = max(0.0, floor(aTip.y * 0.5 + 0.25)), luck = aTip.y - 2.0 * fate;
  /* 晃起来跟着谁走：叶子跟自己的簇心，小块跟它长着的那一处，那一处怎么动它就怎么动，不会脱开 */
  vec3 ride = aHub.xyz;
  float loose = aHub.w, tipped = aTip.x * sqrt(1.0 - 0.125 * floor(mod(aTip.z, 32.0) * 0.25)), beat = luck;
  bool held = aHold.w < -0.5;
  if (held) {
    float code = -aHold.w - 1.0;
    ride += aHold.xyz;
    loose = floor(code / 65536.0) * 0.05;
    tipped = floor(mod(code, 65536.0) / 256.0) / 255.0;
    beat = mod(code, 256.0) / 256.0;
  }
#ifdef CLOTH
  vec3 cloth = clothAt(M), own = clothNormal(normal, cloth * vec3(1.0, 0.6, 0.6));
  vec3 stands = (M * vec4(position + aPush * cloth.x, 1.0)).xyz, viewNormal = vec3(0.0);
#else
  vec3 own = normal;
  vec3 stands = (M * vec4(position, 1.0)).xyz, viewNormal = vec3(0.0);
#endif
#ifdef LAWN
  /* 和草是同一道浪：风从草上走过来，它跟着弯一下，越高推得越远 */
  Wind wind = windAt(M, position.y);
  stands = (M * vec4(position + vec3(wind.push.x, 0.0, wind.push.y) * wind.weight, 1.0)).xyz;
  own.y -= dot(wind.push, own.xz) * wind.slope;
#else
  /* 风：整簇先被推过去再慢慢回来，叶尖比簇心多抖一点。根部不动，越高晃得越大 */
  if (uGust.w > 0.0 && loose > 0.0) {
    vec3 hub = (M * vec4(ride, 1.0)).xyz;
    vec2 dir = uGust.xy;
    float phase = (dot(hub.xz, dir) - uWindWent) * 6.2831853 / uGust.z + 0.3 * sin(dot(hub.xz, vec2(-dir.y, dir.x)) * 2.1);
    float gust = pow(0.5 + 0.5 * sin(phase), 3.0), slow = sin(phase * 0.37 + beat * 2.0 + hub.y * 1.3);
    float high = clamp(ride.y / 1.2, 0.0, 1.4), push = uGust.w * loose * S;
    vec3 move = vec3(dir.x, 0.0, dir.y) * (0.25 * slow + uFlap.x * gust) * high * push;
    move.y -= 0.35 * uFlap.x * gust * high * push;
    float flap = sin(phase * 3.1 + beat * 19.0) * uFlap.y * push * tipped * tipped;
    stands += move + vec3(dir.y, 1.0, -dir.x) * flap * 0.5;
  }
#endif
  /* 被碰到：整棵从根上晃，叶子跟着抖 */
  vec4 sway = swayOf(M);
  float shaken = shiverOf(sway);
  if (shaken > 0.001) {
    vec3 hub = (M * vec4(ride, 1.0)).xyz;
    vec3 off = rustled(hub, tipped, beat, S, shaken * min(loose, 1.5)) + patted(hub) * min(loose * 1.2, 1.0);
    /* 小块自己只轻轻点一点头：整块绕着簇心歪，花瓣之间不错开 */
    if (held) stands = nodded(stands, (M * vec4(aHub.xyz, 1.0)).xyz, beat, shaken * min(loose, 1.0));
    stands += off;
  }
  stands = swayed(stands, M, sway);
#ifdef LAWN
  /* 细枝跟着它梢头的那一簇走，越靠根越不动 */
  if (uTouch.x > 0.5) stands = elbowed(stands, swayed((M * vec4(ride, 1.0)).xyz, M, sway), S, loose > 0.5 ? 1.0 : tipped);
#endif
  if (uTouch.x > 0.5) {
    if (instanceMatrix[3][3] < 0.999) stands = stemmed(stands, (M * vec4(aHub.xyz, 1.0)).xyz, M, 1.0 - instanceMatrix[3][3]);
    stands = touchDodge(stands, 1.02);
  }
  vTurn = vec4(0.0, aTip.y < -0.5 ? -1.0 : fate, 0.0, 0.0);
#ifndef FAIR
  if (uSeason.x > 0.0) {
    vec3 hub = (M * vec4(aHub.xyz, 1.0)).xyz;
    /* 挨着的几簇差不多同时变，一片一片地黄过去 */
    vTurn.x = clamp(seasonNoise(hub.xz * 2.9 + hub.y * vec2(2.3, -1.9)) * 1.2 - 0.1 + (seasonHash(aHub.xz + aHub.y) - 0.5) * 0.3, 0.0, 1.0);
    vTurn.z = seasonNoise(M[3].xz / 1.9 + 7.3);
    /* 开在枝上的花一朵朵先后谢，秋意过半就没有了 */
    if (abs(fate - 2.0) < 0.5) stands = mix(stands, hub, smoothstep(0.0, 0.12, uSeason.x - 0.06 - 0.32 * seasonHash(aHub.xz * 7.0 + aHub.y)));
  }
#endif
  vTall = stands.y - M[3].y + max(0.0, instanceMatrix[3][3] - 1.0);
  vGround = stands.y - landHeight(M[3].xz);
  vec3 shaded = stands;
  vCloth = step(aTip.y, -0.5);
#ifndef DEPTH_PASS
  vInk = color * instanceColor;
#ifdef LAWN
  if (uTouch.x > 0.5) vInk *= touchInk(stands, M[3].xyz, vec2(0.0));
#endif
  vLeaf = vec4(aTip.x, luck, mod(aTip.z, 4.0), 0.0);
  vWorld = stands;
  mat3 R = mat3(M);
  float mass = floor(aTip.w);
  if (uMass.x > 0.0 && mass > 0.5) {
    /* 剪影上的叶子少收一点，轮廓才还是一片片叶子，不是一团棉花 */
    vec3 whole = massWay(floor(aTip.z / 32.0) - 1.0);
    float side = smoothstep(0.5, 0.95, 1.0 - abs(dot(normalize(R * whole), normalize(cameraPosition - stands)))), much = uMass.x * (1.0 - 0.5 * side);
    float hues = floor(mass / 128.0), green = (mod(mass, 128.0) - 64.0) / 32.0;
    vInk *= mix(vec3(1.0), exp2(vec3(green + (mod(hues, 16.0) - 8.0) / 8.0, green, green + (floor(hues / 16.0) - 4.0) / 4.0)), much);
    own = normalize(mix(own, whole, 0.92 * much));
    /* 黄昏背光的一面收平了容易闷成一团橄榄色：整团暖一点、亮一点，轮廓上隔几片留一片透亮的 */
    if (uMass.y > 0.0) {
      float low = uMass.x * uMass.y, leafy = smoothstep(0.0, 0.06, color.g - color.r);
      vInk *= 1.0 + low * leafy * (vec3(0.34, 0.24, 0.02) + vec3(0.62, 0.5, 0.06) * step(fract(luck * 13.7), 0.2) * smoothstep(0.15, 0.6, side));
    }
  }
  vec3 puff = swayedNormal(normalize(R * (own / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])))), M, sway);
  viewNormal = mat3(viewMatrix) * puff;
#ifndef FAIR
  if (uSeason.y > 0.0) {
    /* 比簇心高多少：一簇叶子像花一样摊开时，朝上的那几片托得住，朝下的滑掉 */
    vec3 arm = R * (position - aHub.xyz);
    float hung = max(-arm.y / max(length(arm), 0.001), 0.0) - 0.5, slip = abs(fate - 3.0) < 0.5 ? 0.2 : color.b > color.g * 0.95 ? 0.7 : 0.0;
#ifdef LAWN
    /* 这里存的是叶片自己的朝向，两面都有；雪只看朝上的那一面 */
    vec2 load = snowLoad(fract(aTip.w), puff.y < 0.0 ? -puff : puff, luck, slip + 0.45 * hung * aTip.x);
#else
    vec2 load = snowLoad(fract(aTip.w), puff, luck, slip + 0.45 * hung * aTip.x);
#endif
    vLeaf.w = load.x;
    vTurn.w = load.y;
  }
#endif
#elif !defined(LAWN)
  vec3 from = stands - M[3].xyz;
  vGap = vec3(dot(from, uSunX), dot(from, uSunY), smoothstep(0.3, 0.65, aHub.y * S));
#endif
  ${vertexTail}
#if defined(MIST) && !defined(DEPTH_PASS)
  vMist = uMist.x + uAir.w > 0.0 ? mistTo(vWorld) : vec4(0.0);
#endif
#if defined(LAWN) && defined(DEPTH_PASS)
  /* 花的影子那张图只罩中间那块地。站在外面的不往里投，它们另有办法，见 sky/cast.ts */
  if (any(greaterThan(abs(M[3].xz), uPlotSize * 0.5))) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}
`;
const crownParts = /* glsl */ `
varying float vCloth;
/* 布是竖着挂的，只有搭在绳上的那一道才积得住雪 */
#define SNOW_UP(u) (vCloth > 0.5 ? (u) * 1.3 - 0.95 : (u))
varying vec3 vInk;
uniform float uSoft;
vec3 surfaceColour() { return vInk; }
/* 逆光时树冠镶一圈透亮的边：边上叶子薄，光从背后穿过来，颜色也更黄更鲜 */
vec3 thingEdge(vec3 c, vec3 n, vec3 eye, vec3 sun, float open) {
  vec3 puff = normalize(vNormal);
  float side = pow(1.0 - clamp(dot(puff, eye), 0.0, 1.0), 1.7), face = smoothstep(-0.55, 0.6, dot(puff, sun));
  return (c * vec3(1.25, 1.1, 0.6) + vec3(0.05, 0.04, 0.0)) * face * side * mix(0.4, 1.0, open) * 1.4;
}
/* 不分正反面：整团叶子按提前定好的朝向受光 */
vec3 surfaceNormal(vec3 n, vec3 colour) {
  n = normalize(vNormal);
  return normalize(mix(n, upInView(), uSoft));
}
`;
/* 长在草里的：和花一样，叶片有自己的朝向，九成当成朝上受光 */
const lawnParts = /* glsl */ `
varying vec3 vInk;
vec3 surfaceColour() { return vInk; }
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), 0.9)); }
`;
/** 树冠漏光的那张图（sky/gaps.ts）横竖各多少格 */
export const GAP_CELLS = 84;
/* 树冠漏光：投影里正对着太阳打一些圆洞，每一层叶子都打在同一个位置，光就能一路穿下来，落成光斑 */
const crownDepthParts = /* glsl */ `
uniform vec2 uGap;   // x 漏多少，y 光斑多大（米）
uniform sampler2D uGapMap; // 洞在哪，见 sky/gaps.ts：xy 两层洞各是漏到几成时开的，z 疏密
varying vec3 vGap;
vec3 gapAt(vec2 cells) { return textureLod(uGapMap, cells / ${GAP_CELLS}.0 + 0.5, 0.0).rgb * 1.25; }
void main() {
  if (uGap.x * vGap.z > 0.01) {
    /* 洞是一窝一窝的：叶子稀的地方连成一片，密的地方一个也没有 */
    vec2 p = (vGap.xy + 0.018 * sin(vGap.yx * 19.0 + vGap.xy * 7.0)) / uGap.y;
    float many = uGap.x * vGap.z * smoothstep(0.42, 0.78, gapAt(p / 4.2).z);
    if (gapAt(p / 2.2).x < many * 1.15 || gapAt(p / 1.05).y < many * 0.8 + 0.06 * uGap.x) discard;
  }
  gl_FragColor = vec4(1.0);
}
`;
/** 所有硬东西共用：x 笔触多明显，y 暗部多冷，z 浅边多亮，w 缝里多暗 */
export const solidLook = { value: new T.Vector4(1, 0.6, 1.06, 0.7) };
/**
 * 立体感（lights.relief）往下调时，各种料收得多快：1 是跟着它走，0.5 是收一半，0 是一点不收。
 * 圆的东西（kit/clay.ts 的 round）再乘上 round：圆木、树干、绳子收得最多，方的木板、墙、石头还看得出转折
 */
export const FLATTER = { stone: 0.6, wood: 0.9, plaster: 0.85, tile: 0.75, round: 1.7 };
/** 木纹、墙面的笔触画几成。0 就整段跳过，省一点 */
export const grain = { value: 1 };
/** 木头：x 木纹多明显，y 磨得多旧 */
export const woodFace = { value: new T.Vector2(1, 1) };
/** 灯亮了几成，按时辰走 */
export const lampOn = { value: 0 };
/** 所有叶子共用的风，跟着草的风走 */
export const crownWind = {
  uGust: { value: new T.Vector4(1, 0, 2.3, 0.02) },
  uFlap: { value: new T.Vector2(1, 0.4) },
  uSoft: { value: 0.45 },
  uMass: { value: new T.Vector2() },
};
/** 长在草里的灌木怎么随风摆：和草是同一道浪 */
const lawnWind = {
  uWind: { value: new T.Vector2(1, 0) },
  uWindField: { value: new T.Vector4(1, 0, 2.3, 2.25) },
  uWindBand: { value: new T.Vector2(1.85, 0.97) },
  /* 长在草里的那几丛是一点点调出来的，不跟着“树叶成片感”走 */ uMass: { value: new T.Vector2() },
};
export const blowLawn = (w: WindSettings) => {
  const a = (w.direction * Math.PI) / 180;
  lawnWind.uWind.value.set(w.top, w.amplitude);
  lawnWind.uWindField.value.set(Math.cos(a), Math.sin(a), w.length, w.gust);
  lawnWind.uWindBand.value.set(w.width, w.turbulence);
};
/** 树冠漏光：x 漏多少，y 光斑多大 */
export const crownGap = { value: new T.Vector2(0.5, 0.075) };
/** 洞在哪，由 sky/gaps.ts 画好 */
export const gapMap = { value: null as T.Texture | null };

const depthOf = (
  name: string,
  vertex: string,
  uniforms: Uniforms,
  side: T.Side,
  fragmentShader = "void main() { gl_FragColor = vec4(1.0); }",
) =>
  new T.ShaderMaterial({
    name: name + "-depth",
    vertexShader: vertex,
    fragmentShader,
    uniforms: { ...shared, ...uniforms },
    defines: { DEPTH_PASS: 1 },
    side,
  });
let made: ReturnType<typeof make> | undefined;
const make = () => {
  const solidUniforms = {
      uSolid: solidLook,
      uGrain: grain,
      uWood: woodFace,
      uLift: { value: 0.26 },
      uLampOn: lampOn,
    },
    solidOf = (name: string, more: Record<string, number | string> = {}) =>
      createSurface({
        name,
        vertex: solidVertex,
        parts: solidParts,
        uniforms: solidUniforms,
        vertexColors: true,
        defines: {
          SOLID: 1,
          THING: 1,
          PLACED: 1,
          MIST: 1,
          LAMP_WRAP: "mix(1.3, 0.25, reliefHere)",
          LAMP_BACK: "mix(0.4, 0.17, reliefHere)",
          FLATTER: `vec4(${[FLATTER.stone, FLATTER.wood, FLATTER.plaster, FLATTER.tile].map((v) => v.toFixed(3)).join()})`,
          ROUNDER: FLATTER.round.toFixed(3),
          PIECES: PIECES.toFixed(3),
          LINES: LINES.toFixed(3),
          STRANDS: STRANDS.toFixed(1),
          LAY: LAY.toFixed(3),
          ACROSS: ACROSS.toFixed(3),
          ALONG: ALONG.toFixed(3),
          GRAIN_WIDE: `(${GRAIN.WIDE[0]} * pow(${GRAIN.WIDE[1].toFixed(3)}, q.z))`,
          GRAIN_LONG: `(${GRAIN.LONG[0]} * pow(${GRAIN.LONG[1].toFixed(3)}, q.w))`,
          LAMP_MOST: LAMPS,
          CAST_LIFT: "0.006",
          SHADE_FROM: "vWorld + 0.002 * (normalize(vNormal) * mat3(viewMatrix))",
          SHADOW_LIMIT: "3.0",
          ...more,
        },
      });
  let pane: T.ShaderMaterial | undefined,
    wheel: T.ShaderMaterial | undefined,
    wheelDepth: T.ShaderMaterial | undefined,
    cloth: ReturnType<typeof clothes> | undefined;
  const crownDefines = {
      THING: 1,
      LEAFY: 1,
      PLACED: 1,
      MIST: 1,
      LAMP_WRAP: "0.6",
      LAMP_MOST: 8,
      CAST_LIFT: "0.03",
      /* 叶子是单层薄片，往外挪两厘米再查，免得自己给自己投出一条条细纹 */
      SHADE_FROM: "vWorld + 0.022 * (normalize(vNormal) * mat3(viewMatrix))",
      RIM: "0.9",
      SHADOW_LIMIT: "3.0",
    },
    crownOf = (name: string, more: Record<string, number | string> = {}) =>
      createSurface({
        name,
        vertex: crownVertex,
        parts: crownParts,
        uniforms: crownWind,
        vertexColors: true,
        side: T.DoubleSide,
        defines: { ...crownDefines, ...more },
      }),
    crownDepthOf = () =>
      depthOf(
        "things-crown",
        crownVertex,
        { ...crownWind, uGap: crownGap, uGapMap: gapMap },
        T.DoubleSide,
        crownDepthParts,
      ),
    clothes = () => {
      const solidDepth = depthOf("things-cloth", solidVertex, {}, T.BackSide),
        crownDepth = crownDepthOf();
      solidDepth.defines.CLOTH = crownDepth.defines.CLOTH = 1;
      return {
        solid: solidOf("things-cloth", { CLOTH: 1 }),
        crown: crownOf("things-sail", { CLOTH: 1 }),
        solidDepth,
        crownDepth,
      };
    };
  const lawnDepth = depthOf("things-lawn", crownVertex, lawnWind, T.DoubleSide);
  lawnDepth.defines.LAWN = 1;
  return {
    solid: solidOf("things-solid"),
    solidDepth: depthOf("things-solid", solidVertex, {}, T.BackSide),
    /* 玻璃挡得住雨：只有一面的薄片，两面都要画 */
    paneDepth: () => (pane ??= depthOf("things-pane", solidVertex, {}, T.DoubleSide)),
    /* 会转的那一份：场上有风车才造，别的东西一点不受影响 */
    wheel: () => (wheel ??= solidOf("things-wheel", { SPIN: 1 })),
    wheelDepth: () => {
      if (wheelDepth) return wheelDepth;
      wheelDepth = depthOf("things-wheel", solidVertex, {}, T.BackSide);
      wheelDepth.defines.SPIN = 1;
      return wheelDepth;
    },
    /* 有布的那几样（帐篷、吊床、晾的衣服）：硬的软的各一份，场上有布才造 */
    cloth: () => (cloth ??= clothes()),
    crown: crownOf("things-crown"),
    crownDepth: crownDepthOf(),
    lawn: createSurface({
      name: "things-lawn",
      vertex: crownVertex,
      parts: lawnParts,
      uniforms: lawnWind,
      vertexColors: true,
      side: T.DoubleSide,
      defines: { LAWN: 1, LEAFY: 1, CONTACT: 1, RIM: "1.0", SHADOW_LIMIT: "1.5" },
    }),
    lawnDepth,
  };
};
/** 全场共用一份 */
export const thingMaterials = () => (made ??= make());

let roof: T.ShaderMaterial | undefined;
/** 高低存进图里时加上这么多，全变成正数 */
export const LIFT = 64;
/** 俯看时记下每一处硬东西的顶有多高、底有多低，算灯下的影子用。两个数都取最大的，所以一遍就够 */
export const roofMaterial = (lift: number) =>
  (roof ??= new T.ShaderMaterial({
    name: "things-roof",
    vertexShader: solidVertex,
    fragmentShader: `varying float vHigh; void main() { gl_FragColor = vec4(vHigh + ${lift.toFixed(1)}, ${lift.toFixed(1)} - vHigh, 0.0, 1.0); }`,
    uniforms: { ...shared },
    defines: { DEPTH_PASS: 1 },
    side: T.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendEquation: T.MaxEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
  }));
