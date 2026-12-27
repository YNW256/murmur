import * as T from "three";
import { shared, type Uniforms } from "./shared";
import { glowGlsl, mistGlsl, skyGlsl } from "./glsl-sky";
import { sunGlsl } from "./glsl-sun";
import { finishGlsl } from "./glsl-finish";
import { seasonGlsl } from "./glsl-season";
import { wetGlsl } from "../weather/glsl-wet";
import { lampFadeGlsl, lampGlsl, lampThingGlsl } from "./glsl-lamp";
import { atVertex } from "./at-vertex";

/**
 * 所有东西共用的片元着色器。读法就是从上往下：
 *   颜色 → 朝向 → 太阳（树影、云影、投影）→ 天光 → 逆光 → 萤火虫 → 色调映射 → 调色、雾、远处。
 *
 * 每种材质只回答两个问题，写在 parts 里：
 *   vec3 surfaceColour()                    这一点是什么颜色
 *   vec3 surfaceNormal(vec3 n, vec3 colour)  这一点朝哪受光（视图空间）
 * 可选的宏：
 *   RIM      逆光时透多少光，写成表达式，可以用 colour
 *   CONTACT  植物根部要不要垫暗
 *   MIST     雾已经在顶点里算好了，直接用它
 *   EVERGREEN  不跟着换季：水、球
 *   GLOSSY   比别的光滑，写多糙（1 是糙到底）。只有球
 *   FLUID    半透明的水，要自己给一个 vec4 fluidOver(vec3 c, float open)
 *   MIRROR   水面：调完色以后再盖倒影，要自己给一个 vec4 fluidLast(vec4 c, float open, float veil)
 *   SHADE_FROM  查投影时从哪一点问起，写成表达式。写了就在像素里算，不从顶点传
 *   ROOTS    草叶：越靠近根越暗。离叶尖多远记在 vNormal 的长短里，见 leaf.ts
 *   EARTH    泥土：夜里要不要跟着摆的东西一起往青灰拉
 *   SIDE     地块的侧面，和 EARTH 一起写：雪在沿口上怎么搭，见 glsl-season.ts
 *   PLACED   场上摆了东西：影子、灯光、脚下的暗才编进来。一样都没摆时，草的着色器和从前一字不差
 *   THING    摆上去的东西：灯一盏盏地照，逆光时轮廓有亮边。要自己给一个 vec3 thingEdge(...)
 *   LEAFY    一簇簇叶子长成的：换季按簇变色，雪按片积。和 THING 一起写，暗部、透光也另有一套
 */
const fragment = (parts: string, main = shade) => head(parts) + main;
const head = (parts: string) => /* glsl */ `
#define STANDARD
#include <common>
#include <packing>
#include <lights_pars_begin>
#ifdef GLOSSY
#include <lights_physical_pars_fragment>
#endif
#include <shadowmap_pars_fragment>

uniform float uSunUp;
varying vec3 vWorld, vNormal;
#ifndef AT_VERTEX
/*
 * 每个点每多传一个数给像素，几十万个点就多存几十万个，比在像素里现算一遍贵得多。能从在哪、朝哪推出来的就不传：
 * 这一点从镜头看过去在哪，和它在“草和花的投影”那张图上落在哪（写了 SHADE_FROM 的材质）
 */
#define vViewPosition (-(viewMatrix * vec4(vWorld, 1.0)).xyz)
#endif
#if defined(SHADE_FROM) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif
${mistGlsl}${skyGlsl}${glowGlsl}${sunGlsl}${lampGlsl}${lampFadeGlsl}${lampThingGlsl}${finishGlsl}${seasonGlsl}${wetGlsl}
uniform vec4 uRim, uShadeInk;
uniform vec2 uDawnWay;
uniform vec4 uShadeKeep;
#if defined(ROOTS) || defined(EARTH)
uniform float uRoots;
#endif
#ifdef EARTH
#ifndef FLOOR
uniform float uFill;
#endif
/* 长草的地算离叶尖多远：1 是根。低头看时草和地融成一片，那一段会改它，见 glsl-meld.ts */
float earthDeep = 0.8;
/* 和草融成一片时，影子照草尖那么高去算，和旁边的草叶落在同一处 */
float earthRise = 0.0;
#endif
#ifdef PLACED
uniform float uFootDark, uThingDark;
uniform vec2 uDusk;
#endif
#ifdef THING
uniform vec4 uThingShade, uLeafShade;
uniform float uFill;
varying float vTall, vGround;
uniform vec4 uGrounded; // x 贴着地有多暗，y 往上多高才散完（米），z 从上到下整体压暗多少
/* 离地越近，四周来的光被地和草挡掉得越多。朝上的面看得见天，少暗一点。返回还剩几成 */
float grounded(float up) {
  float h = max(vGround, 0.0), side = 1.0 - 0.9 * smoothstep(0.1, 0.95, up);
  float near = uGrounded.x * exp(-h / max(uGrounded.y, 0.01)), whole = uGrounded.z * (1.0 - smoothstep(0.0, 1.25, h));
  return 1.0 - min(0.9, (near + whole * (1.0 - near)) * side);
}
/* 天光照在东西上的颜色：先收掉一些原来的偏色，再染成这一刻该有的 */
vec3 shadeInk(vec3 c, vec4 k) { return mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * k.rgb, k.w); }
/* 粉的花瓣是 1；绿叶、黄叶、紫花、白花是 0 */
float pinkOf(vec3 c) { return smoothstep(0.01, 0.11, c.r - c.g) * smoothstep(-0.02, 0.05, c.b - c.g * 0.9) * smoothstep(-0.06, 0.06, c.r - c.b); }
uniform float uEdge;
#endif
#if (defined(TILE) || defined(HERB)) && defined(PLACED)
varying float vRise;
#endif
#ifdef CONTACT
uniform sampler2D uContactMap;
uniform float uContactDark;
#endif
uniform vec2 uPlotSize;
#ifdef MIST
varying vec4 vMist;
#endif

#ifndef LAMP_BACK
#define LAMP_BACK 0.17
#endif
vec3 upInView() { return mat3(viewMatrix) * vec3(0.0, 1.0, 0.0); }
/* 绿的地方是 1，泥土是 0 */
float greenOf(vec3 c) { return smoothstep(0.0, 0.06, c.g - c.r); }
#ifdef PLACED
/*
 * 夜光偏蓝，照在灰石头、泥土、粉花瓣上就成了紫的，和青绿的草不是一家。
 * 不绿的东西都往青灰拉；本来就红的（木头、瓦、樱花）只收掉一点蓝。red 是有多红
 */
vec3 duskInk(vec3 c, float night, float red) {
  return mix(vec3(1.0), mix(vec3(0.92, 1.19, 0.83), vec3(1.03, 1.05, 0.78), red), night * (1.0 - greenOf(c)));
}
#endif
${parts}
`;
const shade = /* glsl */ `void main() {
  vec3 colour = surfaceColour();
#ifdef EARTH
  /* 长草的地，秋天黄了、积了雪也还是草：下面受光、入夜、上灯都照草来，不能忽然当成泥土，不然草缝里就露出另一种颜色 */
  float grassy = greenOf(colour);
#endif
  vec3 normal = normalize(vNormal);
#if defined(DOUBLE_SIDED) && !defined(HERB)
  if (!gl_FrontFacing) normal = -normal;
#endif
  float upward = (normal * mat3(viewMatrix)).y;
#if defined(SNOW_UP) && !defined(FAIR)
  /* 火苗、挂着的布：雪在它们上面积得和别的东西不一样 */
  upward = SNOW_UP(upward);
#endif
#ifdef SOLID
  /* 石脚沾的土：颜色是地的，受光、积雪、淋湿、入夜也都跟旁边的地一样 */
  upward = mix(upward, 1.0, soilOn);
#endif
  normal = surfaceNormal(normal, colour);
#if !defined(EVERGREEN) && !defined(FAIR)
  if (uSeason.x + uSeason.y + uWet.x > 0.0) {
    /* 先淋湿，再盖雪：雪盖着的地方还是白的 */
    if (uWet.x > 0.0) colour = wetInk(colour, vWorld, upward);
    colour = seasonInk(colour, vWorld, upward);
  }
#endif

  /* 几乎全是漫反射，只有一点点高光 */
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
#ifdef GLOSSY
  /* 球比别的光滑一点，交给 three 的物理光照 */
  vec4 diffuseColor = vec4(colour, 1.0);
  float roughnessFactor = GLOSSY, metalnessFactor = 0.0;
  vec3 nonPerturbedNormal = normal;
  #include <lights_physical_fragment>
#endif
  vec3 toEye = normalize(vViewPosition);

  /* 太阳 */
  IncidentLight sun;
  getDirectionalLightInfo(directionalLights[0], sun);
#ifdef EARTH
  float open = sunOpen(vWorld + vec3(0.0, earthRise, 0.0)) * castOpen(SHADOW_LIMIT);
#else
  float open = sunOpen(vWorld) * castOpen(SHADOW_LIMIT);
#endif
#ifdef PLACED
  /* 东西的影子和别的影子叠在一起时取深的那个，不乘，才不会黑成一块 */
  if (uCastK.x > 0.0) {
    vec3 at = vWorld;
  #ifdef EARTH
    at.y += earthRise;
  #endif
  #ifdef THING
    at += (normalize(vNormal) * mat3(viewMatrix)) * CAST_LIFT;
  #endif
    open = min(open, crisp(1.0 - uThingDark * (1.0 - thingShade(at)), uThingDark));
  }
  #ifdef SOLID
  /* 这一面背着太阳，它脚下的地就在它自己的影子里 */
  open = mix(open, min(open, 1.0 - uThingDark * smoothstep(0.1, -0.2, dot(normalize(vNormal), sun.direction))), soilOn);
  #endif
#endif
  /* 昼夜换班：影子越淡越看不出哪里晒得到，等全淡了才换方向 */
  open = mix(0.6, open, uSunUp);
  sun.color *= open;
#ifdef GLOSSY
  RE_Direct(sun, -vViewPosition, normal, toEye, vec3(0.0), material, reflectedLight);
#else
  /* 糙到底的东西，同一套物理光照只剩下这几下：three 照着通用的写法要查四次表，算出来差不到半级 */
  {
#ifdef SOLID
    float slope = sunSlope(dot(normal, sun.direction));
#else
    float slope = saturate(dot(normal, sun.direction));
#endif
    vec3 hits = slope * sun.color;
    reflectedLight.directDiffuse = hits * BRDF_Lambert(colour);
    reflectedLight.directSpecular = hits * F_Schlick(0.04, 1.0, saturate(dot(toEye, normalize(sun.direction + toEye)))) * 0.5 * RECIPROCAL_PI / max(slope + saturate(dot(normal, toEye)), EPSILON);
  }
#endif
#ifdef SOLID
  /* 太阳低的时候，光绕过棱角多照进来一点：侧着的面也吃得到金色，不会从亮一下子掉到暗 */
  float facing = dot(normal, sun.direction), bright = open * mix(0.6, sunnyHere, uSunUp);
  if (uRim.w > 0.0)
    reflectedLight.directDiffuse += BRDF_Lambert(colour) * sun.color * (max(0.0, (facing + 0.45) / 1.45) - max(0.0, facing)) * min(1.0, uRim.w * 1.1);
#endif

  /* 天光和地面反光 */
  vec3 irradiance = getHemisphereLightIrradiance(hemisphereLights[0], normal);
#ifdef SOLID
  /* 石头和木头：地面反上来的光不能是草绿色，换成同样亮的暖灰，暗部再冷一点 */
  {
    vec3 bounce = hemisphereLights[0].groundColor, earth = irradiance;
    float grey = dot(bounce, vec3(0.3, 0.5, 0.2)), up = mix(0.72, 0.5 * dot(normal, hemisphereLights[0].direction) + 0.5, reliefHere);
    irradiance = mix(mix(bounce, grey * vec3(1.12, 1.02, 0.98), 0.82), hemisphereLights[0].skyColor, up);
    irradiance *= mix(vec3(1.0), vec3(0.95, 0.98, 1.1), uSolid.y * (1.0 - up));
    /* 靠近地面的一截受地面映照，暖一点；往上偏天光，凉一点。整面墙才不是一个颜色 */
    float mossy = greenOf(colour); // 石头上的青苔和草叶算叶子，不算石头
    irradiance = shadeInk(irradiance, mix(uThingShade, uLeafShade, mossy)) * mix(vec3(1.07, 1.0, 0.92), vec3(0.98, 1.0, 1.03), smoothstep(0.0, 0.8, vTall));
    /* 晒不到太阳的面单独提亮，晒得到的不动 */
    irradiance *= 1.0 + (uFill + 0.5 * (1.0 - reliefHere)) * (1.0 - bright) * (1.0 - mossy * 0.8);
    irradiance = mix(irradiance, earth, soilOn);
  }
#elif defined(EARTH) && !defined(FLOOR)
  /* 露着的土往旁边、往下的那一面：底下反上来的光不能是草绿色，不然发绿发黑。朝上的地面一点不变 */
  {
    vec3 bounce = hemisphereLights[0].groundColor;
    float up = 0.5 * dot(normal, hemisphereLights[0].direction) + 0.5;
    irradiance += (dot(bounce, vec3(0.3, 0.5, 0.2)) * vec3(1.75, 1.42, 1.16) - bounce) * (1.0 - up) * (1.0 - grassy);
    /*
     * 比平地少晒到太阳的面提亮一点、暖一点，和石头木头一个道理：不然沿口上就有一道灰边。
     * 平地上是 0；昼夜换班时只看朝上几成，方向换了也不会跳
     */
    float level = dot(hemisphereLights[0].direction, sun.direction), skyward = max(0.0, 2.0 * up - 1.0);
    float lost = mix(1.0 - skyward, max(1.0 - skyward, 0.9 * clamp(1.0 - dot(normal, sun.direction) / max(level, 0.05), 0.0, 1.0)), uSunUp);
    lost *= 1.0 - grassy;
    /* 天光是蓝的，照在桃色的土上发灰发青：少晒到的地方收掉一半 */
    irradiance = mix(irradiance, dot(irradiance, LUMA) * vec3(1.05, 1.0, 0.9), 0.5 * lost);
    irradiance *= 1.0 + uFill * vec3(1.05, 0.86, 0.6) * lost;
  }
#elif defined(THING)
  irradiance = shadeInk(irradiance, uLeafShade);
  /* 叶子的暗处偏青，粉色乘上去就灰了，像枯了一样：花瓣的暗处往深粉走 */
  {
    float lit = open * mix(0.6, clamp(dot(normal, sun.direction) * 1.6, 0.0, 1.0), uSunUp);
    irradiance = shadeInk(irradiance, vec4(1.33, 0.9, 1.02, 0.85 * pinkOf(colour) * (1.0 - 0.75 * lit)));
  }
#endif
  reflectedLight.indirectDiffuse = irradiance * BRDF_Lambert(colour);

  /*
   * 暗部染色：天光照到的那一份，往这一刻天空的颜色上靠。太阳占的份越大染得越少，不然金色里掺了紫就发灰。
   * hue 是留住多少自己的颜色：绿叶全换成天的颜色，黄昏就成了一团灰；留住了才是深一点、冷一点的橄榄绿
   */
  if (uShadeInk.w > 0.0) {
    vec3 own = reflectedLight.indirectDiffuse;
    float air = dot(own, LUMA), direct = dot(reflectedLight.directDiffuse, LUMA);
    float k = uShadeInk.w * max(0.0, 1.0 - uShadeKeep.x * direct / (direct + air + 1e-4)), hue = uShadeKeep.y;
  #if defined(SOLID)
    /* 瓦、木头、墙有自己的一套暗部颜色，这里少染一点，红的瓦才不会变成玫红，白墙不会发粉紫。石脚沾的土跟着地走 */
    k *= uShadeKeep.w * (1.0 + 0.6 * soilOn);
  #elif defined(LEAFY) && defined(THING)
    /* 早晚粉的花瓣再乘上紫就成了荧光的；夜里乘上蓝正好是月光下的藕紫 */
    hue = uShadeKeep.z;
    k *= mix(0.62 - 0.4 * pinkOf(colour), 0.8, uSkyK.w);
  #elif defined(EARTH)
    /* 桃色的土乘上紫会发粉：露着的土少染，长草的地方照草来。石脚沾的土和它一个数 */
    k *= mix(uShadeKeep.w * 1.6, 1.0, grassy);
  #elif defined(HERB)
    /* 脚边的宽叶夹在草和树中间 */
    hue = 0.5 * (uShadeKeep.y + uShadeKeep.z);
  #endif
    /* 就是 mix(own, mix(vec3(air), own, hue) * 天色, k)，拆开写，全场一样的部分显卡只算一次 */
    reflectedLight.indirectDiffuse = own + k * (own * (hue * uShadeInk.rgb - 1.0) + air * ((1.0 - hue) * uShadeInk.rgb));
  }

#ifdef THING
  if (uGrounded.x + uGrounded.z > 0.0) {
    /* 暗的地方偏冷一点，不是一层黑 */
    float shut = 1.0 - grounded((normalize(vNormal) * mat3(viewMatrix)).y);
  #ifdef SOLID
    shut *= 1.0 - soilOn;
  #endif
    reflectedLight.indirectDiffuse *= 1.0 - shut * vec3(1.0, 0.94, 0.84);
    reflectedLight.directDiffuse *= 1.0 - shut * 0.5 * vec3(1.0, 0.95, 0.88);
  #ifdef SOLID
    /* 地上紧挨着石头的那一圈有多暗，它就有多暗，见下面草和地面的那一段 */
    reflectedLight.indirectDiffuse *= 1.0 - (soilOn - laidOn) * 0.35 * uFootDark * vec3(1.0, 0.93, 0.8);
    reflectedLight.directDiffuse *= 1.0 - (soilOn - laidOn) * 0.35 * uFootDark * 0.7;
  #endif
  }
#endif
#ifdef PLACED
  float under = 0.0; // 摆的东西脚下有多暗
#endif
#ifdef CONTACT
  {
    vec2 at = vWorld.xz / uPlotSize + 0.5;
    if (all(greaterThanEqual(at, vec2(0.0))) && all(lessThanEqual(at, vec2(1.0)))) {
      vec2 foot = texture2D(uContactMap, at).rg;
      float dark = foot.r * uContactDark * (1.0 - smoothstep(0.0, 0.11, max(0.0, vWorld.y)));
      reflectedLight.indirectDiffuse *= 1.0 - dark;
      reflectedLight.directDiffuse *= 1.0 - dark * 0.45;
  #ifdef PLACED
      under = foot.g * (1.0 - 0.8 * smoothstep(0.03, 0.2, vWorld.y));
  #endif
    }
  }
#endif
#if defined(PLACED) && !defined(THING) && !defined(BACKING)
  /* 草坡上，东西脚下的暗。中间那块地有自己的图 */
  if (uFootAt.y > 0.0 && uFootDark > 0.0) {
    float dark = texture2D(uFootMap, vWorld.xz * uFootAt.y + 0.5).g;
  #if defined(TILE) || defined(HERB)
    dark *= 1.0 - 0.8 * smoothstep(0.03, 0.2, vRise);
  #endif
    under = max(under, dark);
  }
  #ifdef HERB
  /* 小草自己的颜色里已经有一层贴地的暗，见 glsl-herb.ts */
  under *= 0.4;
  #endif
  /* 偏冷一点，不是一圈黑 */
  if (under > 0.0) {
    reflectedLight.indirectDiffuse *= 1.0 - under * uFootDark * vec3(1.0, 0.93, 0.8);
    reflectedLight.directDiffuse *= 1.0 - under * uFootDark * 0.7;
  }
#endif
#ifdef RIM
  /* 太阳低的时候朝着它看，光从叶子背后透过来 */
  if (uRim.w > 0.0) {
    vec3 look = normalize(vWorld - cameraPosition);
    float through = max(dot(look, uSkySun), 0.0);
    through *= through * through;
    /* 清晨低着头看也透得出来：只看左右朝着哪边。别的时辰 uDawnWay 是 0，加的就是 0 */
    float back = max(dot(look.xz, uDawnWay), 0.0);
  #if defined(LEAFY) && defined(THING)
    back *= 0.6; // 整棵树都透就成荧光的了，树冠另有一圈亮边
  #endif
    through += back * back;
    reflectedLight.directDiffuse += colour * uRim.rgb * uRim.w * open * through * (RIM);
  }
#endif
#ifdef THING
  /* 逆光时轮廓上一道亮边 */
  if (uRim.w > 0.0 && uEdge > 0.0)
    reflectedLight.directDiffuse += uRim.rgb * uRim.w * uEdge * thingEdge(colour, normal, toEye, directionalLights[0].direction, open);
#endif
  vec3 light = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
    + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
#ifdef PLACED
  /* 灯光还没加上来，这里只动夜光照到的 */
  #if defined(SOLID)
  light *= mix(duskInk(colour, uDusk.x, smoothstep(0.2, 0.45, (colour.r - colour.g) / max(colour.r, 0.02))), duskInk(colour, uDusk.y, 0.0), soilOn);
  /* 棕木头乘上夜里的蓝，正好是紫：背光的柱子、树桩把绿补回来，才是夜里的棕。灯还没加上来，灯下的不动 */
  if (abs(vLook.x - 1.0) < 0.5) light *= mix(vec3(1.0), vec3(1.0, 1.15, 0.93), uDusk.x * smoothstep(0.12, 0.4, (colour.r - colour.g) / max(colour.r, 0.02)));
  #elif defined(THING) || defined(HERB)
  light *= duskInk(colour, uDusk.x, 1.0);
  #elif defined(FLUID)
  /* 水本来就青，夜里再蓝就像一条带子铺在草上：蓝要收得更多 */
  light *= mix(vec3(1.0), vec3(1.0, 1.2, 0.6), uDusk.x);
  #elif defined(EARTH)
  light *= mix(duskInk(colour, uDusk.y, 0.0), vec3(1.0), grassy);
  #endif
#ifndef UNLIT
  if (uLampK.x > 0.0) {
#ifdef THING
    lampHere = lampOnThing(vWorld, normal * mat3(viewMatrix), LAMP_WRAP, LAMP_BACK);
#else
    lampHere = lampPool(vWorld.xz);
#endif
    lampHere = lampEase(lampHere * uLampK.x);
    /*
     * 灯照到的地方不再是夜色：先把蓝收回来，暖黄才不会变成粉。
     * 草和叶子另有一套：暖黄碰上青蓝会对冲成灰。灯补上几成就收几成的蓝，绿一直留着，
     * 从灯往外就是暖黄、带金的绿、青绿。shine 是灯有多亮，share 是它在这一点占几成
     */
    float shine = dot(lampHere, LUMA), own = dot(colour, LUMA), share = own * shine / (own * shine + dot(light, LUMA) + 1e-4);
    float leafy = greenOf(colour), red = colour.r / max(colour.g, 0.01), plain = colour.b / max(max(colour.r, colour.g), 0.01);
#if defined(EARTH)
    leafy = max(leafy, mix(smoothstep(1.25, 1.0, red), 1.0, grassy) * smoothstep(0.8, 0.5, plain));
#elif !defined(SOLID)
    /* 橄榄色的几丛、秋天的黄叶也算。白的、粉的花瓣不算 */
    leafy = max(leafy, smoothstep(0.8, 0.5, plain));
#endif
    /*
     * 黄昏的雪又亮又粉，没有蓝可收，再往黄里拉、往上加黄光就发绿：白的东西上灯光收着点，偏杏色。
     * 天黑下来（uDusk.x 到 1）就和从前一样
     */
    float pale = smoothstep(0.62, 0.85, plain) * (1.0 - uDusk.x);
    leafy *= 1.0 - pale;
    light = mix(
      mix(light, dot(light, LUMA) * vec3(1.18, 0.98, 0.54), 0.85 * (1.0 - pale) * (1.0 - exp(-1.9 * shine))),
      light * vec3(1.0, 1.0, 1.0 - 0.7 * share), leafy);
    lampWon = mix((1.0 - pale) * (1.0 - exp(-3.2 * shine)), share, leafy);
    /* 暖光照在绿草上是橄榄色，像脏了一块：草和地往金色里带一点 */
#if defined(SOLID)
    float golden = 0.45 * soilOn;
#elif defined(THING)
    const float golden = 0.0;
#else
    float golden = 0.45 * mix(1.0, smoothstep(0.15, 0.65, share), leafy);
#endif
    light += mix(colour, own * vec3(1.4, 0.97, 0.34), golden) * lampHere * mix(vec3(1.0), vec3(0.62, 0.34, 0.16), pale);
    /* 灯照不到的地方一点不动 */
    leafy *= smoothstep(0.0, 0.3, share);
    if (leafy > 0.0) {
      /* 深的草丛会被照成铁锈色：红最多比绿多这么些，离灯越远越少 */
      light.r = mix(light.r, min(light.r, light.g * max(1.0, 0.75 * red) * mix(0.95, 1.5, share)), leafy);
      /* 对冲掉的鲜艳补回来 */
      float dull = 0.58 * smoothstep(0.95, 0.5, plain) - 1.0 + min(light.r, min(light.g, light.b)) / max(max(light.r, max(light.g, light.b)), 1e-3);
      light = max(mix(vec3(dot(light, LUMA)), light, 1.0 + 2.2 * leafy * max(0.0, dull)), 0.0);
    }
  }
#endif
  #ifdef SOLID
  /* 灯罩和窗纸自己发光，不用再被照一遍，不然会白掉 */
  light = surfaceGlow(light);
  #endif
#endif
#if defined(ROOTS) || defined(EARTH)
  /* 草根阴影：草自己挡自己，越往里越暗。影子里的草压得更狠，草地才有厚度 */
  if (uRoots > 0.0) {
  #ifdef ROOTS
    float deep = dot(vNormal, vNormal) - 1.0;
  #else
    float deep = earthDeep * grassy * (1.0 - smoothstep(7.0, 20.0, 1.0 / gl_FragCoord.w));
  #endif
    light *= 1.0 - deep * (uRoots - 0.5 * uRoots * open);
  }
#endif
#ifndef UNLIT
  if (uGlowInk.w > 0.001) {
    float near = flyGlow(vWorld.xz);
#ifdef THING
    /* 图是俯看的，墙上会被照成一竖条：越高越淡 */
    near *= 0.5 * smoothstep(0.9, 0.05, vTall);
#endif
    light += colour * uGlowInk.rgb * uGlowInk.w * near;
  }
#endif

  gl_FragColor = vec4(light, 1.0);
  #include <tonemapping_fragment>
#ifdef FLUID
  /* 水：盖上天光和白线，并且告诉外面有多透 */
  gl_FragColor = fluidOver(gl_FragColor.rgb, open);
#endif
#ifdef MIST
  vec4 mist = vMist;
#else
  vec4 mist = uMist.x + uAir.w > 0.0 ? mistTo(vWorld) : vec4(0.0);
#endif
#if !defined(MIST) || defined(THING)
  /* 小块上贴着草的那一层；离镜头近的半边没有 */
  if (uLow.x > 0.0 && 1.0 / gl_FragCoord.w > uLow.z) {
    vec4 low = lowMist(vWorld, 1.0 / gl_FragCoord.w);
    float all = low.a + mist.a * (1.0 - low.a);
    mist = vec4((low.rgb * low.a + mist.rgb * mist.a * (1.0 - low.a)) / max(all, 1e-4), all);
  }
#endif
  gl_FragColor.rgb = finish(gl_FragColor.rgb, vWorld, open, mist);
#ifdef MIRROR
  /* 水里的倒影是已经画好的颜色，调完色再盖上去 */
  gl_FragColor = fluidLast(gl_FragColor, open, mist.a);
#endif
  #include <colorspace_fragment>
#ifdef SOLID
  /* 漫到石头上的土，和路面颜料盖着的土是同一个颜色 */
  gl_FragColor.rgb *= soilPaint;
#endif
}
`;

export type SurfaceOptions = {
  name: string;
  vertex: string;
  parts: string;
  /** 不走上面那条受光的路，自己写整个 main。只有玻璃 */ main?: string;
  uniforms?: Uniforms;
  defines?: Record<string, string | number | boolean>;
  side?: T.Side;
  vertexColors?: boolean;
  /**
   * 一片草只打一次光，像素只管涂，见 at-vertex.ts。part 是哪一遍：make 算光，take 画草。
   * drop 是顶点着色器里要去掉的几段：受光这边也有的，和这种材质用不着的
   */
  once?: { part: "make" | "take"; drop: string[] };
};
const keepers = new Map<string, T.Material>();
/**
 * 同一份着色器代码，第一个用上它的材质一直不释放。three 在最后一个用它的材质没了时，会把这份代码的编号忘掉，
 * 下次一模一样的又要重编。一共几十份代码，每份多留一个空材质，不占地方
 */
export const lasting = <M extends T.ShaderMaterial>(m: M): M => {
  m.onBeforeCompile = keep;
  return m;
};
const keep = function (this: T.ShaderMaterial) {
  const code = this.vertexShader + this.fragmentShader;
  if (keepers.has(code)) return;
  keepers.set(code, this);
  this.dispose = () => {};
};
/** 正用着的每一种材质 */
export const alive = new Set<T.ShaderMaterial>();
let placed = false;
/** 台上的着色器是不是已经换成“摆了东西”的那一套了 */
export const isPlaced = () => placed;
/** 哪几段可以整段去掉：FAIR 没有秋意、雨雪，UNLIT 没有灯和萤火虫。见 lean.ts */
export const SLIM = ["", "FAIR", "UNLIT", "FAIR UNLIT"] as const;
export type Slim = (typeof SLIM)[number];
/** three 按写进去的先后认着色器：后加的这几项总照这个次序排，不然同一份会编两遍 */
const LATE = ["PLACED", "FAIR", "UNLIT", "POOLS"];
const write = (m: T.ShaderMaterial, on: Record<string, boolean>) => {
  const had = LATE.filter((k) => m.defines[k]),
    now = LATE.filter((k) => on[k] ?? !!m.defines[k]);
  if (had.join() === now.join()) return;
  for (const k of LATE) delete m.defines[k];
  for (const k of now) m.defines[k] = 1;
  m.needsUpdate = true;
};
/** 换成去掉了哪几段的 */
export const slim = (m: T.ShaderMaterial, to: Slim) =>
  write(m, { FAIR: to.includes("FAIR"), UNLIT: to.includes("UNLIT") });
/** 给水让开的那一段。也照 LATE 的次序写，不然同一份会编两遍 */
export const setPools = (m: T.ShaderMaterial, on: boolean) => write(m, { POOLS: on });
const mark = (m: T.ShaderMaterial, on: boolean) => {
  if (!m.defines.THING) write(m, { PLACED: on });
};
/** 场上有没有摆东西。两种着色器编过一次就都留着，来回换不用重编 */
export const setPlaced = (on: boolean) => {
  if (on === placed) return;
  placed = on;
  for (const m of alive) mark(m, on);
};
/** 趁空闲先把“摆了东西”的那一套编好，第一次摆东西时就不会顿一下。画面不受影响 */
export const warmPlaced = (compile: () => void) => {
  if (placed) return;
  for (const m of alive) {
    slim(m, "");
    mark(m, true);
  }
  compile();
  for (const m of alive) mark(m, false);
};
/** 只给这一种材质换成“摆了东西”的说法（to 是再去掉哪几段），做一件事，做完换回来。画面不受影响 */
export const asPlaced = (m: T.ShaderMaterial, to: Slim, act: () => void) => {
  const { PLACED, FAIR, UNLIT, THING } = m.defines;
  write(m, { PLACED: THING ? !!PLACED : true, FAIR: to.includes("FAIR"), UNLIT: to.includes("UNLIT") });
  act();
  write(m, { PLACED: !!PLACED, FAIR: !!FAIR, UNLIT: !!UNLIT });
};
/** 造一种材质。共用的数值自动带上，灯光那一份每种材质各有自己的 */
export const createSurface = (o: SurfaceOptions) => {
  const lit = fragment(o.parts, o.main),
    taking = o.once?.part === "take",
    [vertexShader, fragmentShader] = !o.once
      ? [o.vertex, lit]
      : taking
        ? [atVertex.take(o.vertex), atVertex.paint]
        : [atVertex.make(o.vertex, lit, o.once.drop), atVertex.store];
  const m = new T.ShaderMaterial({
    name: o.name,
    vertexShader,
    fragmentShader,
    glslVersion: o.once?.part === "make" ? T.GLSL3 : null,
    /* 一片草的两个点各写几样，叠在一起 */
    ...(o.once?.part === "make" && {
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      depthTest: false,
      depthWrite: false,
    }),
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...shared,
      ...o.uniforms,
    },
    defines: { SHADOW_LIMIT: "1e3", ...(taking && { TAKE: 1 }), ...o.defines },
    side: o.side ?? T.FrontSide,
    vertexColors: o.vertexColors ?? false,
    lights: true,
  });
  /* 自己一开始就写着 PLACED 的，也挪到最后：不然换过一次说法再换回来，先后变了，同一份又要编一遍 */
  const { PLACED } = m.defines;
  if (PLACED) {
    delete m.defines.PLACED;
    m.defines.PLACED = PLACED;
  }
  lasting(m);
  /* 不管受光的那一份，场上摆没摆东西、下没下雨都一个样 */
  if (taking) return m;
  alive.add(m);
  m.addEventListener("dispose", () => alive.delete(m));
  mark(m, placed);
  return m;
};

/** 顶点着色器收尾：算好位置、朝向和投影坐标。要先有 world、shaded（投影用的位置）、viewNormal */
export const vertexTail = /* glsl */ `
  vec4 mvPosition = viewMatrix * vec4(stands, 1.0);
  gl_Position = projectionMatrix * mvPosition;
#ifndef DEPTH_PASS
  vViewPosition = -mvPosition.xyz;
  vec3 transformedNormal = viewNormal;
  vNormal = normalize(viewNormal);
#ifndef SHADE_FROM
  vec4 worldPosition = vec4(shaded, 1.0);
  #include <shadowmap_vertex>
#endif
#endif
`;
export const vertexHead = /* glsl */ `
#include <common>
#ifndef DEPTH_PASS
#include <shadowmap_pars_vertex>
varying vec3 vWorld, vNormal, vViewPosition;
#endif
`;
