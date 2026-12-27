import * as T from "three";
import { createSurface, vertexHead, vertexTail } from "./surface";
import { meadowGlsl, strokesGlsl } from "./glsl-meadow";
import { groundFlowGlsl, landGlsl } from "./glsl-land";
import { poolGlsl } from "./glsl-pool";
import { meldGlsl } from "./glsl-meld";

/* 不会随风动的东西：两种地面、外沿的衬底和泥土侧面、球 */
const vertex = /* glsl */ `
${vertexHead}
varying vec2 vUv;
varying vec3 vTint;
#if defined(BACKING) || defined(SIDE)
attribute vec3 aRim; // 衬底：xy 沿口上的位置，z 从沿口往下第几成。侧面的见 ground/side.ts
varying vec3 vRim;
#endif
#ifdef FLOOR
${meadowGlsl}
#endif

void main() {
  vUv = vec2(0.0);
  vTint = vec3(1.0);
#ifdef FLOOR
  /* 一张圆盘：越靠外圈越稀，铺开时从中间往外长 */
  vec2 p = position.xz * pow(position.y, 1.7) * min(uMeadowAt.z, uMeadowAt.y * (uMeadowAt.z + 9.0));
  vec3 stands = vec3(p.x, meadowAt(p).b - 0.007 - meadowSunk(), p.y), viewNormal = mat3(viewMatrix) * meadowUp(p);
#else
  vec3 stands = (modelMatrix * vec4(position, 1.0)).xyz, viewNormal = normalMatrix * normal;
  #ifndef BACKING
  vUv = uv;
  #endif
  #if defined(BACKING) || defined(SIDE)
  vRim = aRim;
  #endif
  #ifdef USE_COLOR
  vTint = color;
  #endif
#endif
  vWorld = stands;
  vec3 shaded = stands;
  ${vertexTail}
}
`;

/** 地面共有的：触摸留下的印子、球脚下的暗；长草的地方和草一样朝上受光 */
export const pressedGlsl = /* glsl */ `
uniform sampler2D uTouchB;
uniform vec4 uTouch, uTouchBall, uTouchLook;
uniform vec2 uTouchSize, uTouchAt;

vec3 pressed(vec3 c) {
  if (uTouch.x < 0.5) return c;
  vec4 mark = texture2D(uTouchB, (vWorld.xz - uTouchAt) / uTouchSize + 0.5);
  float k = (1.0 - exp(-1.8 * mark.z * mark.z)) * (1.0 - smoothstep(0.12, 1.0, mark.w));
  vec3 deep = mix(vec3(0.6, 0.5, 0.46), vec3(0.5, 0.68, 0.62), smoothstep(0.0, 0.08, c.g - c.r));
  c *= mix(vec3(1.0), deep, k * uTouchLook.z);
  if (uTouchBall.w > 0.0) {
    float R = uTouchBall.w, near = exp(-pow(distance(vWorld.xz, uTouchBall.xz) / R / 1.05, 4.0));
    c *= mix(vec3(1.0), vec3(0.4, 0.42, 0.46), near * uTouchLook.y * exp(-uTouch.y / R * 2.0));
  }
  return c;
}
/* 有水的地方地面让开，露出底下的河床。没有水时这一段根本不编译 */
#ifdef POOLS
${poolGlsl}
#endif
void giveWay() {
#ifdef POOLS
#ifdef FLOOR
  /* 草坡收回来，地块外面的水退到哪，地就跟着合到哪 */
  if (poolHole(vWorld.xz) && (landInside(vWorld.xz) > 0.0 || lakeStays(vWorld.xz))) discard;
#else
  if (poolHole(vWorld.xz)) discard;
#endif
#ifdef FLOOR
  if (pastHole(vWorld.xz)) discard;
#endif
#endif
}
/* 不然逆光时草缝里会黑成一道。大草地有自己的坡向，不用这一条 */
vec3 surfaceNormal(vec3 n, vec3 colour) {
  return normalize(mix(n, upInView(), greenOf(colour) * step(uLandWide, 0.5)));
}
`;

/** 地面和草融在一起时要用的：融了几成（地面先融，草叶融到一半它就全融了，缝里才看不出另一种花纹），和草坡的草在这里平均是什么颜色 */
const meldGroundGlsl = /* glsl */ `
float meldHere = 0.0;
float meldGround() { return uMeld.x + uMeld.y > 0.0 ? min(1.0, 2.5 * meldShare(vWorld)) : 0.0; }
vec3 meldTone(vec2 p) {
  float tone = meadowTone(meadowAt(p), distance(cameraPosition, vWorld), uMeadowSize.z) + paintAt(p).z * uPaintLean.y;
  return meadowInk(tone) * uMeadowSize.y;
}
`;
/** 中间那块地：颜料画在贴图上，换颜料时一笔一笔翻过去，离远了换成大草地的笔触 */
export const createPlotGround = (map: T.Texture) =>
  createSurface({
    name: "plot-ground",
    vertex,
    uniforms: { uMap: { value: map } },
    defines: { CONTACT: 1, EARTH: 1, RIM: "mix(1.4, 1.0, meldHere) * greenOf(colour)" },
    parts: /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;
${meadowGlsl}${strokesGlsl}${landGlsl}${groundFlowGlsl}${meldGlsl}${meldGroundGlsl}${pressedGlsl}
uniform float uBladeBright;
/* 抹匀了的颜料。换到一半时，也跟着那一笔换 */
vec3 paintNear(vec2 uv) {
  vec3 c = textureLod(uMap, uv, 4.5).rgb;
  return uGroundGo.x >= 1.0 ? c : mix(textureLod(uGroundOld, uv, 4.5).rgb, c, groundTurned(uv));
}
uniform float uLandPull;
vec3 surfaceColour() {
  giveWay();
  vec3 c = groundNow(texture2D(uMap, vUv).rgb, vUv);
  if (uLandPull > 0.0) {
    /* 又窄又陡的坡：露着土的地方往里挪着查，颜料才不会拉成竖条。草的边界不能动 */
    float t = landSlope(vWorld.xz);
    vec2 way = (normalize(vNormal) * mat3(viewMatrix)).xz, at = vUv - way / max(length(way), 1e-4) * uLandPull * t * t * vec2(1.0, -1.0) / uPlotSize;
    vec3 own = groundNow(texture2D(uMap, at).rgb, at);
    c = mix(c, own, (1.0 - greenOf(c)) * (1.0 - greenOf(own)));
  }
  float px = strokePx(vWorld.xz), far = smoothstep(8.0, 16.0, 1.0 / gl_FragCoord.w) * uMeadowAt.y;
  if (far > 0.0) c = mix(c, strokesAt(vWorld.xz, px), far);
  float green = greenOf(c), slope = landSlope(vWorld.xz);
  vec3 seen = c;
  /* 坡上的草缝里不该透出亮的地面：有草的地方跟着草一起沉下去 */
  if (uLandDepth > 0.0) c *= mix(vec3(1.0), vec3(0.5, 0.62, 0.62), pow(slope, 1.1) * green);
  meldHere = meldGround() * green;
  if (meldHere > 0.0) {
    /* 旁边草叶的颜色：颜料抹匀了，深浅收得和草叶一样。伸到泥土上的取不到绿，就用眼前这一点的 */
    vec3 own = paintNear(vUv);
    own = mix(seen, mix(uMeadowInk[0], own, uMeadowSize.z), greenOf(own));
    if (far > 0.0) own = mix(own, meldTone(vWorld.xz), far);
    /* 坡上沉多少也和草叶一样，见 land.ts 的 seatOne */
    float dim = 0.2 * pow(slope, 1.6);
    own *= (1.0 - dim) * vec3(1.0 - dim * 0.22, 1.0, 1.0 + dim * 0.12) * uBladeBright;
    c = mix(c, meldInk(own, meldDab(vWorld.xz)), meldHere);
    earthDeep = mix(earthDeep, MELD_DEEP, meldHere);
    earthRise = MELD_TOP * uMeadowSize.x * meldHere;
  }
  /* 看分级的时候，和外面的地一个颜色 */
  if (uMeadowLod.w * uMeadowAt.y > 0.0) c = mix(c, vec3(0.45, 0.68, 0.95) * (0.55 + c.g), uMeadowLod.w * uMeadowAt.y);
  return pressed(c);
}
`,
  });

/** 大草地底下的地：颜色和草同一套，远处草没了，露出来的就是它 */
export const createMeadowFloor = () =>
  createSurface({
    name: "meadow-floor",
    vertex,
    /* 平常逆光时地不透亮；和草融成一片以后，草有多亮它就有多亮 */
    defines: { FLOOR: 1, EARTH: 1, RIM: "meldHere" },
    parts: /* glsl */ `
${meadowGlsl}${strokesGlsl}${landGlsl}${meldGlsl}${meldGroundGlsl}${pressedGlsl}
vec3 surfaceColour() {
  giveWay();
  if (uMeadowAt.y < 1.0 && meadowIn(strokeSpot(vWorld.xz, 0.11)) < 0.0) discard;
  float px = strokePx(vWorld.xz);
  meldHere = meldGround();
  if (meldHere > 0.0 && paintAt(vWorld.xz).w < 0.0) meldHere = 0.0;
  vec3 c = vec3(0.0);
  /* 全融掉的地方，笔触就不用算了 */
  if (meldHere < 1.0) c = strokesAt(vWorld.xz, px);
  if (meldHere > 0.0) {
    c = mix(c, meldInk(meldTone(vWorld.xz), meldDab(vWorld.xz)), meldHere);
    earthDeep = mix(earthDeep, MELD_DEEP, meldHere);
    earthRise = MELD_TOP * uMeadowSize.x * meldHere;
  }
  if (uMeadowLod.w > 0.0) c = mix(c, vec3(0.45, 0.68, 0.95) * (0.55 + c.g), uMeadowLod.w);
  return pressed(c);
}
`,
  });

/** 外沿垂草背后的衬底。flow：1 跟着前线往下伸，-1 跟着前线收掉，0 不动 */
export const createBacking = (flow: { value: number }) =>
  createSurface({
    name: "backing",
    vertex,
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { uBackFlow: flow },
    defines: { BACKING: 1, RIM: "3.4" },
    parts: /* glsl */ `
varying vec3 vTint, vRim;
uniform float uBackFlow, uBladeBright;
${groundFlowGlsl}
vec3 surfaceColour() {
  if (uBackFlow != 0.0 && uGroundGo.x < 1.0) {
    vec2 uv = vec2(vRim.x, -vRim.y) / uPlotSize + 0.5;
    float ragged = groundHash(floor(vRim.xy * 34.0)) * 0.16, grow = step(0.0, uBackFlow);
    float k = clamp((uGroundGo.z + mix(0.17, -0.05, grow) - groundOrder(clamp(uv, 0.006, 0.994))) / 0.15, 0.0, 1.0);
    float left = mix(1.0 - k, k, grow);
    if (left <= 0.0 || vRim.z > left * 1.16 - ragged) discard;
  }
  return vTint * uBladeBright;
}
vec3 surfaceNormal(vec3 n, vec3 colour) { return upInView(); }
`,
  });

const plain = (body: string) => /* glsl */ `
varying vec2 vUv;
varying vec3 vTint;
uniform sampler2D uMap;
vec3 surfaceColour() { return ${body}; }
vec3 surfaceNormal(vec3 n, vec3 colour) { return n; }
`;
/**
 * 地块侧面的泥土。最上面一截直接是顶面的颜料折下来的，所以沿口上看不出哪里是顶、哪里是侧：
 * 长着草的地方搭下来一层薄薄的草皮，露着土的地方慢慢变成侧面自己的两层土。
 */
export const createSide = (top: T.Texture, soil: T.Texture) =>
  createSurface({
    name: "side",
    vertex,
    side: T.DoubleSide,
    uniforms: { uMap: { value: top }, uSoil: { value: soil } },
    defines: { EARTH: 1, SIDE: 1, RIM: "1.4 * greenOf(colour)" },
    parts: /* glsl */ `
varying vec2 vUv;
varying vec3 vRim;
uniform sampler2D uMap, uSoil;
uniform vec3 uSoilInk[3];
uniform float uLandDepth;
${groundFlowGlsl}
vec3 surfaceColour() {
  float down = vRim.z, v = vUv.y;
  /* 查的位置绕一圈是连着的，所以哪里都没有接缝 */
  vec2 round = vWorld.xz;
  float wave = texture2D(uPuffMap, round * 0.23 + 0.13).r - 0.5, fine = texture2D(uPuffMap, round * 1.1 + vec2(0.0, vWorld.y * 0.9)).r - 0.5;
  vec3 paint = texture2D(uSoil, vec2(vUv.x, -down / 0.6)).rgb;
  /* 两层土：上面和地面一个颜色，底下深一点。边是一笔一笔的，跟着起伏走，不晕开 */
  float grit = dot(paint, vec3(0.6)) / dot(uSoilInk[0], vec3(0.6)) - 1.0, at = v + wave * 0.44 + fine * 0.16 - grit * 0.12;
  vec3 c = paint * mix(vec3(1.0), vec3(0.9, 0.82, 0.745), smoothstep(0.5, 0.535, at));
  c *= mix(vec3(1.0), vec3(0.95, 0.9, 0.85), smoothstep(0.25, 0.95, v));
  /* 顶面折下来的 */
  vec2 uv = vec2(vRim.x, -vRim.y) / uPlotSize + 0.5;
  vec3 over = groundNow(texture2D(uMap, uv).rgb, uv);
  float turf = greenOf(over);
  if (uLandDepth > 0.0) over *= mix(vec3(1.0), vec3(0.5, 0.62, 0.62), turf);
  c = mix(c, over, (1.0 - turf) * (1.0 - smoothstep(0.0, 0.11, down)));
  /* 草皮的下沿一团一团的 */
  float sod = 0.03 + 0.05 * (texture2D(uPuffMap, round * 1.9 + 0.4).r - 0.3) - down;
  return mix(c, over, turf * smoothstep(-0.002, 0.002, sod));
}
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), greenOf(colour))); }
`,
  });
/** 球 */
export const createBall = (map: T.Texture) =>
  createSurface({
    name: "ball",
    vertex,
    uniforms: { uMap: { value: map }, /* 渲染器看到这一项才会把那张表填上 */ dfgLUT: { value: null } },
    defines: { EVERGREEN: 1, GLOSSY: "0.85" },
    parts: plain("texture2D(uMap, vUv).rgb"),
  });
