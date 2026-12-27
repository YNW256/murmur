import * as T from "three";
import { pressedGlsl } from "../material/earth";
import { groundFlowGlsl, landGlsl } from "../material/glsl-land";
import { meadowGlsl, strokesGlsl } from "../material/glsl-meadow";
import { poolGlsl } from "../material/glsl-pool";
import type { Uniforms } from "../material/shared";
import { createSurface, vertexHead, vertexTail } from "../material/surface";
import { PLOT } from "../plot";
import { ringsGlsl } from "../weather/glsl-wet";
import { LAMPS } from "../material/glsl-lamp";
import { TINT } from "./basin";
import { iceGlsl, iceUniforms, seenGlsl } from "./ice";
import { mirrorUniforms } from "./mirror";
import { brimGlsl } from "./brim";
import { liveGlsl } from "./glsl-live";
import { swellGlsl, swellUniforms } from "./swell";

/** 接出去的那段在草坡上：铺开的时候坡是慢慢抬起来的，水跟着一起抬 */
const riseGlsl = /* glsl */ `
uniform float uPoolSide;
uniform vec4 uMeadowAt;
float rise() { return uPoolSide < 0.0 ? uMeadowAt.y : 1.0; }
`,
  /** 归不归这张水面画：过了缝的归另一张；接出去的那张，草坡铺到哪才画到哪 */
  mineGlsl = /* glsl */ `
uniform float uPoolSide;
bool mine(vec2 p) {
  if (pastSeam(p, uPoolSide)) return false;
  return uPoolSide > 0.0 || length(p) < min(uMeadowAt.z, uMeadowAt.y * (uMeadowAt.z + 9.0));
}
`;
/* ---------- 岸坡和河床 ---------- */
const bedVertex = /* glsl */ `
${vertexHead}
${poolGlsl}
varying vec2 vUv;
varying float vWater, vSteep;
${riseGlsl}
float bedY(vec2 p) { return textureLod(uPoolB, poolUv(p), 0.0).a; }
void main() {
  vec2 p = poolSpot(position.xz);
  float e = uPoolGo.y;
  vec3 stands = vec3(p.x, bedY(p) * rise(), p.y), shaded = stands;
  /* 岸坡很陡，全按自己的朝向受光，背光那一边会黑成一道：往上掰一半 */
  vec3 n = normalize(vec3(bedY(p - vec2(e, 0.0)) - bedY(p + vec2(e, 0.0)), 2.0 * e, bedY(p - vec2(0.0, e)) - bedY(p + vec2(0.0, e))));
  vSteep = 1.0 - n.y;
  vUv = vec2(p.x / ${PLOT.width.toFixed(1)} + 0.5, 0.5 - p.y / ${PLOT.depth.toFixed(1)});
  vWater = textureLod(uPoolA, poolUv(p), 0.0).a * rise();
  /* 水底下的沙子让水一层层地打散了光，不分朝哪边都亮：近处那一岸不会黑成一条 */
  vec3 viewNormal = mat3(viewMatrix) * normalize(mix(n, vec3(0.0, 1.0, 0.0), mix(0.45, 0.92, smoothstep(0.0, 0.025, vWater - stands.y))));
  vWorld = stands;
  ${vertexTail}
}
`;
/** 颜色直接接着地面的颜料往下画，所以岸边看不出接缝；越靠近水越湿，水底再往青里走 */
export const createBed = (map: T.Texture, own: Uniforms, icy = false) =>
  createSurface({
    name: "pool-bed",
    vertex: bedVertex,
    uniforms: { uMap: { value: map }, ...iceUniforms, ...own },
    /* 桥底下、石头脚边的暗，要从地面一直接到岸坡上 */
    defines: {
      CONTACT: 1,
      EARTH: 1,
      /* 冻上了：石头按折射错开，雪也落不到水底下。淋湿不归它管，照旧 */
      ...(icy && { UNDER_ICE: 1, "SNOW_UP(up)": "(uSeason.y > 0.0 && vWorld.y < vWater ? -1.0 : up)" }),
    },
    parts: /* glsl */ `
varying vec2 vUv;
varying float vWater, vSteep;
uniform sampler2D uMap;
${meadowGlsl}${strokesGlsl}${landGlsl}${groundFlowGlsl}${pressedGlsl}${poolGlsl}${mineGlsl}${seenGlsl}
/* 河床上的石子：一格最多一颗，扁扁圆圆的，一堆一堆地聚着。平涂两块颜色，底下一弯暗 */
vec3 pebbles(vec2 p, vec3 c, float show) {
  float px = max(length(dFdx(p)), length(dFdy(p)));
  show *= smoothstep(0.012, 0.005, px);
  if (show < 0.01) return c;
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 0.038 : 0.068;
    vec2 q = p / cell + float(k) * 9.3, i = floor(q), f = fract(q) - 0.5;
    float r = strokeHash(i + 3.1), a = strokeHash(i + 7.7) * 6.28;
    /* 有的地方一颗没有，有的地方挤着 */
    float crowd = strokeHash(floor(i / 3.0) + 1.9) * 0.5 + 0.5 * strokeHash(floor((i + 1.5) / 4.0));
    if (r > crowd * crowd * 1.3) continue;
    vec2 e = mat2(cos(a), sin(a), -sin(a), cos(a)) * (f - (vec2(strokeHash(i), strokeHash(i + 5.3)) - 0.5) * 0.3) * vec2(1.0, 1.35);
    float R = mix(0.2, 0.34, strokeHash(i + 2.2)), d = length(e) - R, w = px / cell;
    vec2 drop = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(-0.05, 0.05);
    c = mix(c, c * 0.8, smoothstep(w, -w, length(e - drop) - R) * show * 0.7);
    vec3 stone = mix(vec3(0.55, 0.5, 0.43), vec3(0.86, 0.8, 0.7), strokeHash(i + 11.0));
    stone *= mix(0.86, 1.1, smoothstep(-0.04, 0.04, dot(e, normalize(-drop)) + 0.02));
    c = mix(c, stone, smoothstep(w, -w, d) * show);
  }
  return c;
}
/* 水底几块大扁石板：半埋在沙里，一头浅一头深，看得出水有多厚。圆角，一边露出厚度 */
vec3 slabs(vec2 p, vec3 c, float show) {
  const float cell = 0.62;
  vec2 q = p / cell, i = floor(q), f = fract(q) - 0.5;
  float px = max(length(dFdx(p)), length(dFdy(p))) / cell;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = i + vec2(x, y);
    if (strokeHash(id + 4.4) > 0.5) continue;
    float a = strokeHash(id + 8.8) * 6.28;
    vec2 e = mat2(cos(a), sin(a), -sin(a), cos(a)) * (f - vec2(x, y) - (vec2(strokeHash(id), strokeHash(id + 5.3)) - 0.5) * 0.5) * vec2(1.0, 1.5);
    float R = mix(0.26, 0.4, strokeHash(id + 2.2)), t = atan(e.y, e.x);
    float r = R * (1.0 + 0.1 * sin(t * 2.0 + a * 3.0) + 0.07 * sin(t * 3.0 - a) + 0.035 * sin(t * 5.0 + a * 7.0)), d = length(e) - r;
    if (d > 0.09) continue;
    vec2 down = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(0.022, 0.034);
    float side = length(e - down) - r;
    vec3 top = mix(vec3(0.5, 0.52, 0.44), vec3(0.66, 0.66, 0.56), strokeHash(id + 11.0)) * mix(0.94, 1.05, smoothstep(-R, R, e.x + e.y * 0.5));
    c = mix(c, c * 0.62, smoothstep(0.05, -0.02, side) * show * 0.8);
    c = mix(c, top * 0.6, smoothstep(px, -px, side) * show);
    c = mix(c, top, smoothstep(px, -px, d) * show);
  }
  return c;
}
vec3 surfaceColour() {
  if (!mine(vWorld.xz)) discard;
  if (uPoolSide > 0.0 && uLandWide < 0.5 && landInside(vWorld.xz) < -0.006 && !lakeStays(vWorld.xz)) discard;
  /* 小块上，河床在沿口外面多出几毫米：照最边上的颜料画。那里没有草坡的颜色，问了只会得到一条灰白的线 */
  vec2 q = abs(vUv - 0.5), uv = clamp(vUv, 0.001, 0.999);
  float strokeOn = max(q.x, q.y) < 0.5 || (uLandWide < 0.5 && uPoolSide > 0.0) ? smoothstep(8.0, 16.0, 1.0 / gl_FragCoord.w) * uMeadowAt.y : 1.0;
  float wide = strokePx(vWorld.xz);
  vec3 soil = texture2D(uMap, uv).rgb, c = vec3(0.0);
  if (strokeOn < 1.0) c = groundNow(soil, uv);
  if (strokeOn > 0.0) c = mix(c, strokesAt(vWorld.xz, wide), strokeOn);
  /* 坡上挖出来的高岸：俯看的笔触会被拉成一条条，换成一层层横着的土 */
  float cliff = smoothstep(0.42, 0.62, vSteep) * uLandWide;
  if (cliff > 0.0) {
    float band = strokeHash(floor(vec2((vWorld.x + vWorld.z) * 7.0 + strokeHash(floor(vWorld.yy * 55.0)) * 3.0, vWorld.y * 55.0)));
    c = mix(c, mix(uSoilInk[0], uSoilInk[1], 0.25 + 0.5 * band) * 0.95, cliff);
  }
  float up = vWorld.y - vWater, deep = -up;
  /* 贴着水的一道湿土，水底下的沙子又亮回来 */
  float damp = smoothstep(0.026, 0.0, up) * smoothstep(0.03, 0.004, deep);
  if (deep > 0.0) {
    vec2 q = vWorld.xz + 0.004 * sin(vWorld.zx * 21.0 + uPoolGo.x * 0.9) * min(1.0, deep * 20.0);
#ifdef UNDER_ICE
    q += seenAside(vWorld, deep);
#endif
    c = pebbles(q, c, smoothstep(0.004, 0.014, deep));
    c = slabs(q, c, smoothstep(0.045, 0.08, deep));
  }
  c *= mix(vec3(1.0), vec3(0.76, 0.69, 0.63), damp);
  /* 水把红的先吃掉，绿和蓝差不多一起慢慢吃：沙黄、橄榄绿、青。只留蓝的话，近处那一岸斜着看进去是一条灰蓝 */
  /* 岸边那一圈水薄，沙子几乎是本来的颜色；往里才一层层吃掉 */
  if (deep > 0.0) c *= exp(-deep * smoothstep(0.05, 0.3, textureLod(uPoolA, poolUv(vWorld.xz), 0.0).r) * vec3(11.0, 4.6, 4.3));
  return pressed(c);
}
`,
  });

/* ---------- 水面 ---------- */
/** 水面和落水共用的几样小工具 */
export const inkGlsl = /* glsl */ `
float poolHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/* 平滑的小起伏，-1 到 1 */
float waver(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(poolHash(i), poolHash(i + vec2(1.0, 0.0)), f.x),
    mix(poolHash(i + vec2(0.0, 1.0)), poolHash(i + 1.0), f.x), f.y) * 2.0 - 1.0;
}
/* 同一种起伏，返回它往哪边斜、斜多少 */
vec2 lean(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f);
  float a = poolHash(i), b = poolHash(i + vec2(1.0, 0.0)), c = poolHash(i + vec2(0.0, 1.0)), e = poolHash(i + 1.0);
  return d * vec2(mix(b - a, e - c, u.y), mix(c - a, e - b, u.x));
}
/* 太阳低到天边泛紫了没有，0 到 1 */
float duskOf(float low) { return smoothstep(0.34, 0.68, low); }
/* 早晚和夜里的光偏蓝紫，青绿的水照上去就成了宝蓝：越蓝收得越多，还是水的颜色 */
vec3 easeBlue(vec3 c, float late) {
  return mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.5, 1.08, 1.5), late * 0.7 * smoothstep(1.2, 3.4, c.b / max(c.g, 0.01)));
}
`;
const topVertex = /* glsl */ `
${vertexHead}
${poolGlsl}${riseGlsl}
uniform sampler2D uPoolInk;
/* 这片水的颜色和脾气，见 basin.ts 的 inkOf。网格的点和颜色图的格子正好对上，直接取，不用在像素里查 */
varying vec4 vPale, vDeep, vLine, vKind, vGo;
vec4 inkAt(int row) {
  ivec2 all = textureSize(uPoolInk, 0), at = ivec2(position.xz / ${TINT}.0 + 0.5);
  return texelFetch(uPoolInk, ivec2(at.x, at.y + row * all.y / 5), 0);
}
void main() {
  vec2 p = poolSpot(position.xz);
  vec3 stands = vec3(p.x, textureLod(uPoolA, poolUv(p), 0.0).a * rise(), p.y), shaded = stands;
  vec3 viewNormal = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
  vPale = inkAt(0);
  vDeep = inkAt(1);
  vLine = inkAt(2);
  vKind = inkAt(3);
  vGo = inkAt(4);
  vWorld = stands;
  ${vertexTail}
}
`;
/** 水面自己的数，由 waters.ts 填。所有水面共用一份 */
export const pondUniforms = {
  /** 水纹跟着风走：xy 风往哪吹，z 走了多远（米），w 风多大（1 是平常的风） */ uBreeze: {
    value: new T.Vector4(1, 0, 0, 1),
  },
  /** 草浪：x 两道隔多远，y 一道多宽，z 阵风。风纹和草浪是同一阵风 */ uGusty: {
    value: new T.Vector3(1.7, 0.8, 1),
  },
  /** 岸上的草：长草的颜色、多高（米） */ uBankInk: { value: [new T.Color(), new T.Color(), new T.Color()] },
  uBankTall: { value: 0.12 },
  /** 全场的倒影有多清楚 */ uShow: { value: 1 },
  ...iceUniforms,
  ...swellUniforms,
  ...mirrorUniforms,
};
/**
 * 水面，从下往上一层层画：
 *   深浅    离岸越远越深，分成几块颜色，边是弯的，慢慢地动；最浅的那一块透，看得见河床
 *   水纹    几笔大的、两头尖的长条。溪水的画在“顺着水、横着”的坐标里，所以绕着石头分开又合拢
 *   倒影    天色按视角取；岸上的草自己描一条；树和房子从 mirror.ts 那张小图里取，让水纹掰开
 *   长条光  太阳、月亮、灯在水里拉成一长条
 *   浅边    岸边和石头脚下亮的一圈，会呼吸
 *   冰      见 ice.ts。icy 是带冰的那一份着色器，冻上了才换过去：没结冰的水一点也不多算
 */
export const createPool = (own: Uniforms, icy = false) => {
  const m = createSurface({
    name: "pool",
    vertex: topVertex,
    uniforms: { ...pondUniforms, ...own },
    defines: { FLUID: 1, MIRROR: 1, EVERGREEN: 1, SHADOW_LIMIT: "4.0", ...(icy && { ICE: 1 }) },
    parts: /* glsl */ `
${poolGlsl}${inkGlsl}${meadowGlsl}${landGlsl}${ringsGlsl}
${mineGlsl}
varying vec4 vPale, vDeep, vLine, vKind, vGo;
${swellGlsl}${brimGlsl}
uniform sampler2D uPoolC, uMirror;

uniform mat4 uMirrorVP;
uniform vec2 uMirrorK;
uniform vec4 uBreeze;
uniform vec3 uBankInk[3];
uniform float uBankTall, uShow;
uniform vec4 uTouchBall;
#ifdef PLACED
uniform vec4 uLamps[${LAMPS}], uLampHue[${LAMPS}];
#endif

/* 画到后面要用的：多透、多少浅边、水面往哪歪、倒影往哪看、映了几成、其中岸上的草占几成、水有多深（0 到 1）。冰和雪的在 ice.ts */
float gAlpha, gFoam, gShow, gBank, gTone;
/* 浅色的笔触盖住几成；顺着倒影的方向，离对岸还有多远（米） */
float gStroke, gAway;
/* gTilt 是细的起伏，长条光用；gCast 是大的、横着错开的，映树和房子用 */
vec2 gTilt, gCast;
vec3 gRay;

vec4 poolA(vec2 p) { return textureLod(uPoolA, poolUv(p), 0.0); }
vec4 poolB(vec2 p) { return textureLod(uPoolB, poolUv(p), 0.0); }
/* 水纹的坐标：走了几米，半精度不够用，存的是整精度，自己把四格调匀 */
vec2 course(vec2 p) {
  vec2 q = poolUv(p) * vec2(textureSize(uPoolC, 0)) - 0.5, i = floor(q), f = q - i;
  ivec2 a = ivec2(i);
  return mix(mix(texelFetch(uPoolC, a, 0).rg, texelFetch(uPoolC, a + ivec2(1, 0), 0).rg, f.x),
    mix(texelFetch(uPoolC, a + ivec2(0, 1), 0).rg, texelFetch(uPoolC, a + ivec2(1, 1), 0).rg, f.x), f.y);
}
${liveGlsl}
/* 天色有多暖。清晨太阳一样低，可天的中段是蓝的；傍晚从天边到中段都是橙的 */
float warmOf() { return smoothstep(0.6, 1.2, uSkyLow.r - uSkyLow.b + uSkyMid.r - uSkyMid.b); }
/* 水面映着早晚的天几成。傍晚天一暖就映，映的是天边那道金：映到头顶的蓝，橙和蓝一混就灰了 */
float glowOf(float low) { return max(smoothstep(0.16, 0.47, low), warmOf() * smoothstep(0.03, 0.24, low)); }
/* 影子换成玫瑰紫几成：只在傍晚，清晨的水还是青的 */
float rosyOf(float low) { return warmOf() * smoothstep(0.1, 0.42, low); }
/* 映在水里的天：照着天空那几个颜色，越往头顶越深。小块的白天头顶是一张米色的纸，映出来是灰的，换成淡淡的蓝天 */
vec3 skyIn(vec3 r) {
  float low = uSkyK.y, night = uSkyK.w, dusk = glowOf(low), late = max(dusk, min(1.0, night * 2.0));
  /* 早晚的金橙和粉都在低处：多映一点低处的 */
  float t = clamp(mix(0.2, 0.0, dusk) + r.y * mix(0.95, 0.8, dusk), 0.0, 1.0), up = r.y;
  vec3 a = uSkyLow, b = uSkyMid, c = uSkyTop;
  float paper = (1.0 - late) * (1.0 - uMeadowAt.y);
  a = mix(a, vec3(0.74, 0.92, 0.88), paper * 0.9);
  b = mix(b, vec3(0.46, 0.8, 0.82), paper * 0.9);
  c = mix(c, vec3(0.24, 0.62, 0.72), paper * 0.9);
  vec3 sky = t < 0.5 ? mix(a, b, smoothstep(0.0, 1.0, t * 2.0)) : mix(b, c, smoothstep(0.0, 1.0, t * 2.0 - 1.0));
  /*
   * 傍晚的水要有远近：远处映着天边的金，近处低头看，映的是头顶。中间从玫瑰色走，再到淡紫，橙和蓝不直接碰。
   * 不然开阔的水面整片一个橙，和旁边的沙地分不出来
   */
  float rosy = rosyOf(low);
  if (rosy > 0.0) {
    vec3 rose = mix(uSkyMid, vec3(0.78, 0.27, 0.36), 0.72), lilac = mix(uSkyTop, vec3(0.5, 0.3, 0.62), 0.5) * 1.15;
    vec3 deep = mix(mix(sky, rose, smoothstep(0.12, 0.4, up)), lilac, smoothstep(0.34, 0.72, up));
    sky = mix(sky, deep, rosy * 0.92);
  }
  float side = dot(normalize(r.xz + 1e-5), normalize(uSkySun.xz + 1e-5));
  sky = mix(sky, uSkyGlow, low * smoothstep(-0.2, 1.0, side) * (1.0 - t * 0.75) * 0.6);
  /* 天色围着太阳聚拢了，水里也跟着：朝太阳那边金的，转过去就凉下来 */
  float gold = dusk;
  if (uArch.w > 0.0) {
    sky = mix(sky, skyArch(r, max(up, 0.0) * 0.6), uArch.w * 0.85);
    gold *= mix(1.0, smoothstep(-0.5, 0.7, side), uArch.w);
  }
  /* 晚霞：金的和粉的一大片一大片，横着铺开 */
  if (gold > 0.0) {
    float n = waver(r.xz / (r.y + 0.3) * vec2(0.9, 0.9) + 3.3);
    sky = mix(sky, mix(uSkyGlow, uSkyLow, 0.4) * vec3(1.06, 0.98, 0.86), smoothstep(-0.05, 0.25, n) * (0.5 - 0.3 * rosy * smoothstep(0.15, 0.5, up)) * gold);
  }
  /* 白天映几朵云：大块的浅色，边是圆的 */
  if (late < 0.99) {
    float n = textureLod(uPuffMap, r.xz / (r.y + 0.35) * 0.13 + uMistGo.xy * 0.6 + 0.21, 1.0).r;
    sky = mix(sky, vec3(0.9, 0.95, 0.94), smoothstep(0.5, 0.58, n) * 0.55 * (1.0 - late));
  }
  return sky;
}
/* 一盏灯、太阳、月亮在水里的长条光。to 是从这一点指向它；水面要歪多少才照得进眼睛，歪得越少越亮。
 * 斜着看时，竖着差一大截也只要歪一点点，所以自己就拉成一长条。边让水纹一格格地咬断 */
float streak(vec3 eye, vec3 to, float loose, float bite) {
  vec3 h = normalize(eye + to);
  vec2 need = h.xz / max(h.y, 0.05) + gTilt * 0.6, way = normalize(eye.xz + 1e-4);
  /* 顺着视线的方向松得多，横着紧：拉成一长条 */
  vec2 off = vec2(dot(need, way) * 0.21, dot(need, vec2(-way.y, way.x)));
  float k = exp(-dot(off, off) / (loose * loose));
  return smoothstep(0.5, 0.62, k + bite) * (0.55 + 0.45 * smoothstep(0.85, 1.0, k + bite));
}

${iceGlsl}
vec3 surfaceColour() {
  vec2 p = vWorld.xz;
  if (!mine(p)) discard;
  /* 流到地块边上的，齐着边沿收住，外面接着挂下去的水帘 */
  if (uPoolSide > 0.0 && uLandWide < 0.5 && landInside(p) < -0.002 && !lakeStays(p)) discard;
  /* 船歪过去，舱底会低过水面：船身里头不该看见水 */
  if (uBrimOn > 0.5) {
    vec4 b = brimAt(p);
    if (b.w < -50.0 && b.z > 0.8) discard;
  }
  vec4 A = poolA(p), B = poolB(p);
  vec3 pale = vPale.rgb, deep = vDeep.rgb, line = vLine.rgb, eye = normalize(cameraPosition - vWorld);
  float clear = vPale.a, ripple = vDeep.a, foam = vLine.a, time = uPoolGo.x;
  float px = max(length(dFdx(p)), length(dFdy(p))) * 0.75, plain = smoothstep(0.02, 0.07, px);
  float shore = A.r, near = B.r;
  if (uTouchBall.w > 0.0) {
    float up = uTouchBall.y - vWorld.y, R2 = uTouchBall.w * uTouchBall.w - up * up;
    if (R2 > 0.0) near = min(near, distance(p, uTouchBall.xz) - sqrt(R2));
  }
#ifdef ICE
  iceFirst(p, shore, eye, px);
#endif

  /* ---- 深浅：三道弯弯的线，隔成四块颜色 ---- */
  float w1 = waver(p * 3.1 + vec2(time * 0.05, 3.7)), w2 = waver(p * 7.7 - vec2(time * 0.06, 0.0)), w3 = waver(p * 15.0 + 8.1);
  /* 分层：0 是一路匀着变深，1 是一层一层，边很利落 */
  float layer = vGo.w, far = (shore + w1 * 0.024 + w2 * 0.009) / vKind.a + 0.017 * sin(p.x * 2.1 / max(vKind.a, 0.4) + 1.6 * sin(p.y * 1.7 / max(vKind.a, 0.4) + 6.1)), soft = px + mix(0.055, 0.0025, smoothstep(0.0, 0.6, layer));
  float s1 = smoothstep(0.095 - soft, 0.095 + soft, far), s2 = smoothstep(0.19 - soft * 1.3, 0.19 + soft * 1.3, far), s3 = smoothstep(0.34 - soft * 1.8, 0.34 + soft * 1.8, far);
  gTone = (s1 + s2 + s3) / 3.0;
  vec3 c = mix(pale, mix(pale, deep, mix(0.6, 0.34, layer)), s1);
  c = mix(c, deep, s2);
  c = mix(c, deep * mix(vec3(0.94, 0.96, 0.98), vec3(0.7, 0.85, 0.9), layer), s3);
  /* 每一块里再有一点点深浅，像颜料没涂匀 */
  c *= 1.06 + 0.05 * waver(p * 1.7 + 20.0) + 0.02 * w2;
  float alpha = mix(mix(0.36, 0.04, clear), mix(0.9, 0.56, clear), s1);
  alpha = mix(alpha, mix(1.0, 0.8, clear), s2);
  alpha = mix(alpha, mix(1.0, 0.92, clear), s3);

  /* ---- 水纹 ---- */
  vec4 ice = vec4(0.0);
#ifdef ICE
  ice = iceAt(p, shore, near, eye, w1, w2, w3, px);
  if (gIce > 0.999) return iceOnly(ice, c, alpha, p, eye, shore, s1, s2);
#endif
  float flowing = vGo.y, still_ = B.g * (1.0 - gIce);
  /* 几道缓缓的大波，和叠在上面的细波。细波只给夜里和长条光用：白天影子让它一掰，就碎成一条条竖着扭的 */
  vec2 sway = lean(p * 2.6 + vec2(time * 0.17, -time * 0.1)) * 0.5 + lean(p * 4.3 - vec2(time * 0.12, time * 0.21) + 7.7) * 0.42, roll = sway;
  if (uSkyK.w > 0.0 || uSkyOrb.w > 0.0) sway += lean(p * 9.5 + vec2(-time * 0.3, time * 0.22)) * 0.3 * smoothstep(0.03, 0.008, px);
  gTilt = vec2(0.0);
  /* ---- 会动的画法，见 glsl-live.ts ---- */
  vec4 brim = brimAt(p);
  float light;
  if (flowing > 0.5) {
    vec3 thread = threads(p, A.gb, ripple, shore, brim.x, time, px);
    light = thread.x * still_;
    c = mix(c, deep * vec3(0.76, 0.86, 0.91), thread.y * still_);
    gTilt = vec2(A.g, A.b) / max(length(A.gb), 1e-4) * thread.z * still_;
  } else light = zephyr(p, ripple, shore, brim.x, time, px) * still_;
  /* 有东西划过：波走到哪里，风纹就让到哪里，两样线不叠在一起。wake_ 是波这会儿有多大劲，浅边也要用 */
  vec4 swell = vec4(0.0);
  if (uSwellAt.w > 0.0) swell = swellAt(p) * (1.0 - gIce);
  float wake_ = length(swell.xy);
  light *= 1.0 - smoothstep(0.02, 0.09, wake_);
  gStroke = light;
  c = mix(c, line, light);
  alpha = max(alpha, light * 1.3);

  /* ---- 倒影往哪看 ---- */
  /* 冰面不动，只有一点点不平 */
  sway = mix(sway, lean(p * 6.0 + 9.1) * 0.35, gIce);
  float night = min(1.0, uSkyK.w * 1.6);
  /* 有东西划过水面：波把影子再掰一下，浪头上亮一点，浪底暗一点 */
  if (uSwellAt.w > 0.0) {
    /* 再陡也只歪这么多：歪过头，对岸的草全映到脚边来了 */
    gTilt -= swell.zw * 1.1 / (1.0 + 5.0 * length(swell.zw));
    vec4 wave = waveInk(p, swell, w2);
    c = mix(c, deep * vec3(0.66, 0.8, 0.86), wave.y);
    c = mix(c, line, wave.z);
    c = mix(c, mix(line, vec3(1.0), 0.35), wave.x);
    gStroke = max(gStroke, wave.x);
    alpha = max(alpha, max(wave.x, wave.z) * 1.2);
  }
#ifdef FAIR
  const vec3 rings = vec3(0.0);
#else
  vec3 rings = uWet.y > 0.0 && gIce < 0.99 ? rainRings(p, px) : vec3(0.0);
#endif
  gTilt += rings.yz * 0.16 * (1.0 - gIce);
  float rough = (0.3 + 1.1 * ripple) * mix(0.75 + 0.35 * min(1.6, uBreeze.w), 1.25, flowing);
  {
    /* 映树和房子的：顺着视线缓缓起伏，横着一块一块轻轻错开。横的方向不揉，竖着的边才不会扭 */
    vec2 way = normalize(eye.xz + 1e-4);
    float n = w1 * 2.3, slab = floor(n) + smoothstep(0.25, 0.75, fract(n));
    gCast = gTilt + (way * dot(roll, way) * 0.045 + vec2(-way.y, way.x) * slab * 0.019) * rough;
  }
  gTilt += sway * 0.062 * rough;
  gCast = mix(gCast, gTilt, max(night, gIce));
  vec3 n = normalize(vec3(-gTilt.x, 1.0, -gTilt.y));
  gRay = reflect(-eye, n);
  gRay.y = max(gRay.y, 0.03);
  float slant = pow(1.0 - clamp(eye.y, 0.0, 1.0), 1.7);
  /* 浅的地方看得见底，映得就少 */
  gShow = clamp(0.03 + 1.12 * slant, 0.0, 1.0) * min(1.0, vKind.r * 1.55) * uShow * mix(mix(0.1, 0.42, night), mix(0.8, 1.0, max(night, s2)), s1) * smoothstep(0.0, 0.03, shore) * (1.0 - 0.66 * gIce) * (1.0 - gSnow);
  /* 对岸的草：顺着视线往前找岸，看它挡住了多高。一片片叶尖，圆圆的 */
  gBank = 0.0;
  gAway = 2.0;
  if (gShow > 0.01) {
    vec3 ray = reflect(-eye, normalize(vec3(-gCast.x, 1.0, -gCast.y)));
    ray.y = max(ray.y, 0.03);
    vec2 go = normalize(ray.xz);
    float s = 0.0, d = shore, climb = ray.y / length(ray.xz);
    for (int i = 0; i < 7; i++) {
      s += max(d, 0.012);
      d = poolA(p + go * s).r;
      /* 到岸了；或者已经够远，视线也高过了草，后面有没有岸都一样 */
      if (d < 0.0 || (s > 1.15 && s * climb > uBankTall * 1.2)) break;
    }
    gAway = s;
    if (d < 0.02 && uBankTall > 0.0) {
      vec2 at = p + go * s;
      float high = s * climb, lane = dot(at, vec2(-go.y, go.x)) / 0.045, id = floor(lane), f = fract(lane) - 0.5;
      float tip = uBankTall * (0.72 + 0.4 * poolHash(vec2(id, floor(dot(at, go) * 3.0))) - 0.7 * f * f + 0.22 * waver(at * 2.3));
      float loose = mix(0.018, 0.006, night);
      gBank = smoothstep(tip + loose, tip - loose, high) * smoothstep(0.0, 0.02, high);
      vec3 grass = mix(uBankInk[0], w1 < 0.0 ? uBankInk[1] : uBankInk[2], 0.55 * abs(waver(at * 1.9 + 4.0))) * mix(0.62, 0.86, clamp(high / tip, 0.0, 1.0));
      if (uSeason.x > 0.0) grass = mix(grass, vec3(0.42, 0.31, 0.09), uSeason.x * 0.8);
      if (uSeason.y > 0.0) grass = mix(grass, vec3(0.62, 0.7, 0.8), smoothstep(0.2, 0.7, uSeason.y) * 0.9);
      /* 浪背上斜着映出来的草，是一串串绿点子：有浪的地方不映 */
      gBank *= 1.0 - smoothstep(0.015, 0.06, wake_);
      float k = gBank * clamp(gShow * 1.5, 0.0, mix(0.5, 0.8, night));
      c = mix(c, grass * mix(vec3(0.62, 0.95, 0.9), vec3(0.82, 0.95, 0.95), night), k);
      alpha = max(alpha, k);
    }
  }

  /* ---- 浅边：照着水线真正的轮廓，见 glsl-live.ts 的 skirt ---- */
  gFoam = skirt(p, shore, brim, A.gb, flowing, foam, wake_, time, px) * min(1.0, foam * 2.5);
  gFoam *= 1.0 - gIce;
  gFoam = max(gFoam, 0.62 * rings.x * smoothstep(0.0, 0.03, shore) * (1.0 - gIce));

  gAlpha = alpha * smoothstep(-0.004, 0.01, shore);
  gAlpha = max(gAlpha, gFoam * smoothstep(-0.006, 0.0, shore));
  c = mix(c, mix(line, vec3(1.0), 0.5), gFoam);
  if (gIce <= 0.0) return c;
  /* 冰底下透出一点水的深浅 */
  gAlpha = mix(gAlpha, max(ice.a, alpha * 0.8) * smoothstep(-0.03, -0.012, shore), gIce);
  return mix(c, ice.rgb, gIce * mix(0.82, 1.0, gSnow));
}
vec3 surfaceNormal(vec3 n, vec3 colour) { return n; }
/* 水自己的颜色随时辰走 */
vec4 fluidOver(vec3 c, float open) {
  float low = uSkyK.y, night = uSkyK.w, late = max(duskOf(low), min(1.0, night * 2.0));
  c = mix(easeBlue(c, late), c, gIce);
#ifdef PLACED
  c = iceDusk(c, night);
#endif
  /* 夜里是亮的宝蓝，越深越浓 */
  c = mix(c, mix(vec3(0.46, 0.27, 0.31), vec3(0.3, 0.16, 0.25), gTone), rosyOf(low) * 0.6 * (1.0 - gFoam * 0.7) * (1.0 - gIce));
  c = mix(c, mix(vec3(0.05, 0.17, 0.4), vec3(0.018, 0.075, 0.27), gTone), night * 0.62 * (1.0 - gFoam * 0.7) * (1.0 - gIce));
  return vec4(c, gAlpha);
}
/* 从倒影那张图里取一块。lod 越大越糊；左右再多取几处，糊出来是一块平平的颜色，不是一格格的 */
vec4 mirrorAt(vec2 at, float lod) {
  /* 糊多少按画面算，和那张图画得多大没关系 */
  lod = max(0.0, lod + log2(float(textureSize(uMirror, 0).x) / (uSkyRes.x * 0.3)));
  /* 夜里几乎不糊，取一处就够 */
  if (lod < 0.6) return textureLod(uMirror, at, lod);
  vec2 step_ = exp2(lod) * 0.8 / vec2(textureSize(uMirror, 0));
  return textureLod(uMirror, at, lod) * 0.28
    + (textureLod(uMirror, at + step_ * vec2(1.5, 0.6), lod) + textureLod(uMirror, at + step_ * vec2(-1.5, -0.6), lod)
    + textureLod(uMirror, at + step_ * vec2(-0.6, 1.1), lod) + textureLod(uMirror, at + step_ * vec2(0.6, -1.1), lod)) * 0.18;
}
/*
 * 倒影和光：颜色都是屏幕上的颜色，盖在最上面。veil 是雾挡掉几成。
 * 白天水是主角：映出来的先换成水自己的深一点、浅一点，只留一点本来的颜色，所以灰墙映进来还是青的；
 * 早晚映的是天，金橙和粉；夜里才像镜子，灯和窗都照得清清楚楚
 */
vec4 fluidLast(vec4 c, float open, float veil) {
  vec3 eye = normalize(cameraPosition - vWorld), water = c.rgb;
  float far = 0.0, night = min(1.0, uSkyK.w * 1.6), dusk = glowOf(uSkyK.y), rosy = rosyOf(uSkyK.y), day = 1.0 - max(night, dusk);
  if (uHaze.w > 0.0) far = max(smoothstep(uHaze.x, uHaze.y, 1.0 / gl_FragCoord.w), smoothstep(uHaze.z * 0.84, uHaze.z * 0.985, length(vWorld.xz))) * uHaze.w;
  float left = (1.0 - veil) * (1.0 - far) * (1.0 - gFoam * 0.85) * (1.0 - 0.8 * gStroke), show = gShow * left;
  /* 早晚太阳低，浪头和水边那几道先接着光：暖的，也比白天亮一点 */
  c.rgb = mix(c.rgb, mix(vec3(0.95, 0.64, 0.42), vec3(0.9, 0.55, 0.52), rosy), max(gStroke, gFoam * 0.6) * dusk * 0.5 * (1.0 - veil) * (1.0 - far));
  if (left < 0.01) return c;
  vec3 over = skyIn(gRay);
  float much = min(0.94, show * (1.0 - gBank) * mix(mix(1.12, 1.35, dusk), 0.56, day));
  over *= mix(vec3(1.0), vec3(1.06, 0.96, 1.0), rosy);
  if (uMirrorK.x > 0.5) {
    vec3 ray = reflect(-eye, normalize(vec3(-gCast.x, 1.0, -gCast.y)));
    ray.y = max(ray.y, 0.03);
    /* 照着高 uMirrorK.y 的水面画的。这里要是高一点低一点，就当东西在两米开外，算它该在图上哪里 */
    vec4 q = uMirrorVP * vec4(vWorld + ray * 2.0, 1.0);
    vec2 at = q.xy / q.w, brim = min(at, 1.0 - at);
    if (q.w > 0.0 && min(brim.x, brim.y) > 0.0) {
      /* 离对岸越远，映的是越高越远的东西：越糊，也越淡 */
      float away = smoothstep(0.08, 1.15, gAway), loose = max(vGo.z * mix(1.6, 5.2, away) * (1.0 - 0.85 * night), 3.0 * gIce);
      vec4 t = mirrorAt(at, loose) * smoothstep(0.0, 0.05, min(brim.x, brim.y));
      if (t.a > 0.01) {
        vec3 thing = pow(t.rgb / t.a, vec3(2.2));
        float cut = min(1.0, loose) * (1.0 - night) * (1.0 - gIce);
        /* 先糊再收边：细的枝叶化掉，留下几块圆圆的，边是软的，不是一团雾 */
        t.a = mix(t.a, smoothstep(0.3, 0.68, t.a), cut);
        float grey = max(dot(thing, vec3(0.2126, 0.7152, 0.0722)), 1e-3), tone = sqrt(grey) * 3.4;
        tone = (floor(tone) + smoothstep(0.3, 0.7, fract(tone))) / 3.4;
        thing *= mix(1.0, clamp(tone * tone / grey, 0.5, 1.8), cut * 0.85);
        float leafy = smoothstep(0.0, 0.05, thing.g - thing.r);
        thing *= mix(mix(vec3(0.76, 0.98, 1.0), vec3(1.05, 0.9, 0.9), rosy), vec3(1.0), 0.05 + 0.5 * night);
        /* 桥底、屋檐底下这种暗的，映出来是深深的水色，不是一块黑 */
        thing += mix(mix(vec3(0.012, 0.075, 0.085), vec3(0.085, 0.045, 0.07), rosy), vec3(0.008, 0.028, 0.09), night) * smoothstep(0.16, 0.0, grey);
        vec3 tinted = water * mix(vec3(0.66, 0.8, 0.84), vec3(1.34, 1.24, 1.2), smoothstep(0.02, 0.42, tone * tone));
        thing = mix(thing, tinted, mix(0.7 - 0.28 * leafy, 0.35, rosy) * (1.0 - night) * (1.0 - gIce));
        /* 早晚的影子是玫瑰紫的，压在金和粉的天光底下；照着白天的青算，兑出来是灰的 */
        thing = mix(thing, vec3(0.34, 0.135, 0.19) * (0.55 + 1.5 * grey), 0.62 * rosy * (1.0 - night) * (1.0 - gIce));
        float k = t.a * clamp(show * 1.4, 0.0, 0.78) * mix(1.0, 0.6, away * (1.0 - night) * (1.0 - gIce));
        over = mix(over, thing, k / max(k + much * (1.0 - t.a), 1e-3));
        much = max(much * (1.0 - t.a), 0.0) + k;
      }
    }
  }
  /* 长条光 */
  vec3 light = vec3(0.0);
  float lit = 0.0, chop = waver(vWorld.xz * 13.0 + vec2(0.0, uPoolGo.x * 0.5)) * 0.3 + waver(vWorld.xz * 27.0 - uPoolGo.x * 0.7) * 0.12;
  if (uSkyOrb.w > 0.0) {
    lit = streak(eye, normalize(uSkyOrb.xyz), 0.085, chop) * min(1.0, uSkyOrb.w * 1.6) * mix(0.3, 1.0, open);
    light = mix(uSkyOrbInk, vec3(1.0), mix(0.35, 0.6, night));
  }
#if defined(PLACED) && !defined(UNLIT)
  if (uLampK.x > 0.0) {
    for (int i = 0; i < 10; i++) {
      vec4 L = uLamps[i];
      if (L.w <= 0.0) break;
      vec3 to = L.xyz - vWorld;
      float d = length(to), k = streak(eye, to / d, 0.06, chop) * smoothstep(1.6, 0.35, d / L.w) * min(1.0, uLampHue[i].w * uLampK.x) * mix(0.55, 1.0, night);
      if (k > lit) {
        lit = k;
        light = mix(uLampHue[i].rgb * vec3(1.0, 0.8, 0.5), vec3(1.0, 0.88, 0.58), k);
      }
    }
  }
#endif
  lit *= left * min(1.0, vKind.r * 1.8) * uShow * 0.88 * (1.0 - 0.88 * gIce) * (1.0 - gSnow);
  over = mix(over, light, lit / max(lit + much * (1.0 - lit), 1e-3));
  much = lit * smoothstep(0.0, 0.1, c.a) + much * (1.0 - lit);
  float a = 1.0 - (1.0 - c.a) * (1.0 - much);
  return vec4((c.rgb * c.a * (1.0 - much) + over * much) / max(a, 1e-3), a);
}
`,
  });
  m.transparent = true;
  m.depthWrite = false;
  return m;
};
