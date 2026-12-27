/** 雾：贴着低处，离地越高越薄；两层花纹往不同方向飘，所以一团一团地变。朝着太阳看会发亮 */
export const mistGlsl = /* glsl */ `
uniform vec4 uMist, uMistGo;
uniform vec3 uMistInk, uMistSun;
uniform vec4 uAir, uAirSun;
uniform float uAirFrom;
uniform vec4 uDawnMist, uLow;
uniform vec2 uSunWay;
uniform vec3 uLowInk;
uniform float uMistFrom;
#ifndef PUFF_MAP
#define PUFF_MAP
uniform sampler2D uPuffMap;
#endif

uniform vec3 uAfterWay; // xy 太阳落在哪边，z 镜头升高以后草坡的边沉下去多少
uniform vec4 uArch; // 霞光聚拢：xy 拱横着、竖着多大的倒数，z 中心多高，w 有几成
uniform vec3 uArchInk[5]; // 太阳跟前、橙、玫瑰；背对太阳贴着天边的灰蓝、它上面那道粉
uniform vec4 uSkyOrb;
float toSunFlat(vec3 v) { return max(dot(v, uSkyOrb.xyz), 0.0); }
/* 小块地上的薄雾：贴着草，一缕一缕，越靠里越看得见 */
vec4 lowMist(vec3 p, float away) {
  float n = texture2D(uPuffMap, p.xz * vec2(0.11, 0.19) + vec2(uLow.w, 0.31)).r;
  float deep = clamp((away - uLow.z) * 0.36, 0.0, 1.0), high = exp(-max(p.y - 0.06, 0.0) / uLow.y) * clamp(p.y * 6.7 + 0.8, 0.0, 1.0);
  return vec4(uLowInk, min(0.8, uLow.x * deep * high * (0.25 + 1.5 * smoothstep(0.38, 0.66, n))));
}
/* 从镜头到 p 之间有多少雾：rgb 雾的颜色，a 盖住几成 */
vec4 mistTo(vec3 p) {
  vec3 v = p - cameraPosition;
  float L = length(v), H = uMist.y, dy = p.y - cameraPosition.y;
  float a = exp(-max(cameraPosition.y - uMist.z, 0.0) / H), b = exp(-max(p.y - uMist.z, 0.0) / H);
  float mean = abs(dy) < 0.02 ? b : clamp((a - b) * H / dy, 0.0, 1.0);
  vec2 g = uMistGo.xy, under = mix(cameraPosition.xz, p.xz, 0.8);
  float n = texture2D(uPuffMap, p.xz * vec2(0.021, 0.034) + g).r * 0.62
    + texture2D(uPuffMap, under * vec2(0.061, 0.088) - g * 1.9 + 0.37).r * 0.38;
  float thick = uMist.x * mean * L * smoothstep(1.0, 8.0, L) * (0.16 + 2.1 * smoothstep(0.36, 0.7, n));
  float toSun = max(dot(v / max(L, 1e-3), normalize(uMistSun + 1e-5)), 0.0);
  vec3 ink = uMistInk * (1.0 + 0.12 * n) + uMistGo.z * pow(toSun, 4.0) * vec3(1.0, 0.78, 0.5);
  if (uDawnMist.w > 0.0) {
    /* 清晨：近处不蒙，一缕一缕地分层，朝着太阳的那边染上光的颜色 */
    float bands = uMist.x * mean * max(0.0, L - uMistFrom) * (0.12 + 4.2 * smoothstep(0.4, 0.64, n));
    thick = mix(thick, bands, uDawnMist.w);
    ink = mix(ink, uDawnMist.rgb * (1.0 + 0.1 * n), uDawnMist.w * clamp(0.5 + 0.6 * dot(v.xz, uSunWay) / max(L, 1e-3), 0.0, 1.0));
  }
  /* 天色聚拢以后，背着太阳那边的雾和空气也凉下来，远处的地才接得上天 */
  float cool = 0.0;
  vec3 ash;
  if (uArch.w > 0.0) {
    cool = uArch.w * 0.8 * clamp(0.5 - dot(v.xz, uAfterWay.xy) / max(L, 1e-3), 0.0, 1.0);
    ash = (uArchInk[3] + uArchInk[4]) * 0.5;
    ink = mix(ink, ash, cool);
  }
  vec4 mist = vec4(ink, (1.0 - exp(-thick)) * 0.94);
  /*
   * 空气感：越远越往天色里化一点；朝着太阳那边，空气自己是亮的。它在雾的后面，两层先并成一层再交出去。
   * 草坡的草一个顶点只算一次；小块没有雾，根本走不到这里
   */
  if (uAir.w > 0.0) {
    float far = max(0.0, L - uAirFrom) * uAir.w, glow = toSunFlat(v) / max(L, 1e-3);
    glow *= glow * uAirSun.w;
    float veil = 0.42 * far / (0.8 + far) * (1.0 + glow) * (1.0 - mist.a), all = mist.a + veil;
    vec3 air = mix(uAir.rgb, uAirSun.rgb, glow);
    if (cool > 0.0) air = mix(air, ash, cool);
    mist = vec4((mist.rgb * mist.a + air * veil) / max(all, 1e-4), all);
  }
  return mist;
}
`;

/** 天空的颜色：天自己画它，远处的草也往它里面化。要放在 mistGlsl 后面 */
export const skyGlsl = /* glsl */ `
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uSkyGlow, uSkySun, uSkyOrbInk;
uniform vec4 uSkyK, uFlush;
uniform vec2 uSkyRes;
uniform float uSkySpan;
uniform float uSkyWide; // 草坡铺开了多少：小块没有地平线
uniform vec4 uAfter; // 余晖：贴着天边的颜色，w 有几成
uniform vec3 uAfterHigh; // 往上一点的颜色

/*
 * 早晚的天围着太阳：一个压扁的大拱，坐在地平线上。q 是离太阳有多远，横着按方位算、竖着按高低算；
 * 太阳以下都算一样高，所以是拱，不是一圈圈的靶子。颜色的边轻轻起伏，几大块软软地叠着。
 * d 是往哪看，e 是有多高。全用乘的和一个 sin：远处的草每个顶点都要问
 */
vec3 skyArch(vec3 d, float e) {
  vec2 h = normalize(d.xz + 1e-5);
  float s = dot(h, uAfterWay.xy), turn = h.x * uAfterWay.y - h.y * uAfterWay.x, a = sqrt(max(2.0 - 2.0 * s, 0.0));
  vec2 o = vec2(a, max(e - uArch.z, 0.0)) * uArch.xy;
  /* 掺一点横竖直接相加的：拱的两肩是斜着下来的，侧面看才不是一道竖线 */
  float q = mix(length(o), o.x + o.y, 0.32);
  q += 0.065 * sin(turn * 4.0 + e * 7.0 + 0.9) * min(1.0, q * 2.0);
  vec3 c = mix(uArchInk[0], uArchInk[1], smoothstep(0.0, 0.34, q));
  c = mix(c, uArchInk[2], smoothstep(0.26, 0.7, q));
  c = mix(c, uSkyTop, smoothstep(0.55, 1.25, q));
  /* 转过身去：贴着天边是灰蓝，上面一道淡粉，再上面就是头顶的蓝 */
  float back = smoothstep(0.7, 1.5, a);
  if (back > 0.0) {
    vec3 b = mix(uArchInk[3], uArchInk[4], smoothstep(0.0, 0.11, e));
    c = mix(c, mix(b, uSkyTop, smoothstep(0.1, 0.4, e)), back);
  }
  return c;
}

/* 小块没有地平线，高低还是照着画面算。t 是在画面里多高，0 到 1 */
vec3 archAt(float t, vec3 d) {
  return skyArch(d, mix(max(t - 0.3, 0.0) * 0.6, max(d.y + uAfterWay.z, 0.0), uSkyWide));
}
/* 光是天色，日月的光晕、天边的雾还没加。at 是屏幕上的像素，d 是往哪看（长度是 1）。云也拿它来调颜色 */
vec3 skyBare(vec2 at, vec3 d) {
  float t = clamp(0.5 + (at.y / uSkyRes.y * 2.0 - 1.0) * uSkySpan + uSkyK.x, 0.0, 1.0);
  float up = t * 2.0 - 1.0;
  /* 太阳低的时候，天边那道颜色铺得更高，头顶的蓝往上让 */
  if (uSkyK.y > 0.0) up = mix(up, up * abs(up), min(0.75, 1.4 * uSkyK.y));
  vec3 c = t < 0.5
    ? mix(uSkyLow, uSkyMid, smoothstep(0.0, 1.0, t * 2.0))
    : mix(uSkyMid, uSkyTop, smoothstep(0.0, 1.0, up));
  /* 太阳那一侧更暖 */
  float side = dot(normalize(d.xz + 1e-5), normalize(uSkySun.xz + 1e-5));
  c = mix(c, uSkyGlow, uSkyK.y * smoothstep(-0.2, 1.0, side) * (1.0 - t * 0.75) * 0.6);
  /* 太阳落到地平线下面以后，那一边的天还亮着 */
  if (uAfter.w > 0.0) {
    float near = smoothstep(-0.5, 1.0, dot(normalize(d.xz + 1e-5), uAfterWay.xy)), up_ = max(d.y, 0.0), k = uAfter.w * (0.4 + 0.6 * uSkyWide);
    c = mix(c, uAfterHigh, k * near * 0.6 * exp(-up_ * 3.4));
    c = mix(c, uAfter.rgb, k * (0.12 + 0.88 * near * near) * 0.9 * exp(-up_ * 9.0));
  }
#ifdef ARCH_BAKED
  if (uArch.w > 0.0) c = mix(c, vArch, uArch.w); // 天空自己：在一格一格的顶点上先算好了，见 dome.ts
#else
  if (uArch.w > 0.0) c = mix(c, archAt(t, d), uArch.w);
#endif
  return c;
}
/* 雾在地平线上堆起一道，盖住几成 */
float skyMist(vec3 d) {
  float n = texture2D(uPuffMap, vec2(atan(d.z, d.x) / 6.2831853 * 4.0, 0.3) + uMistGo.xy * 1.3).r;
  return clamp(uMist.x * 5.5, 0.0, 0.7) * exp(-max(d.y, 0.0) * mix(30.0, 12.0, n));
}
/* 天空：dir 是往哪看 */
vec3 skyColour(vec2 at, vec3 dir) {
  vec3 d = normalize(dir), bare = skyBare(at, d), c = bare;
  /* 太阳、月亮的光晕 */
  if (uSkyOrb.w > 0.0) {
    float k = max(dot(d, uSkyOrb.xyz), 0.0);
    float halo = clamp(pow(k, 160.0) * 0.55 + pow(k, 22.0) * 0.42 + pow(k, 5.0) * 0.12, 0.0, 1.0);
    c = mix(c, uSkyOrbInk, uSkyOrb.w * halo * mix(1.0, 0.35, uSkyK.w));
  }
  /* 清晨：太阳旁边一大片是亮的，贴着天边最浓 */
  if (uFlush.w > 0.0) {
    /* 远处每一片化进天里的草都要走这几步，所以全用乘的，不用 pow */
    float k = max(dot(d, uSkyOrb.xyz), 0.0), k2 = k * k, k8 = k2 * k2 * k2 * k2, k32 = k8 * k8 * k8 * k8, k64 = k32 * k32;
    float low = exp(-max(d.y, 0.0) * 5.5) * uSkyWide, side = dot(normalize(d.xz + 1e-5), normalize(uSkySun.xz + 1e-5));
    c = mix(c, uFlush.rgb, uFlush.w * min(0.85, low * max(side, 0.0) * 0.6 + k8 * 0.36));
    c = mix(c, vec3(1.0, 0.95, 0.74), uFlush.w * min(0.92, k32 * 0.34 + k64 * k64 * k64 * k64 * 0.6));
  }
  if (uMist.x > 0.0) {
    /* 天色聚拢以后各边不一样，天边的雾也跟着各染各的 */
    vec3 fog = uMistInk;
    if (uArch.w > 0.0) fog = mix(fog, bare, 0.6 * uArch.w);
    c = mix(c, fog, skyMist(d));
  }
  return c;
}
`;

/** 萤火虫照在地上的光：一张小图里存着每一块地有多亮，几百只也只查一次 */
export const glowGlsl = /* glsl */ `
uniform sampler2D uGlowMap;
/* 有灯时，灯光和它合用一张图，uGlowTile 是它占的那一块。没摆东西的那份着色器也要认：换场景时它会先顶一会儿 */
uniform vec4 uGlowAt, uGlowInk, uGlowTile;

float flyGlow(vec2 p) {
  vec2 q = (p - uGlowAt.xy) * uGlowAt.zw + 0.5;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) return 0.0;
  return texture2D(uGlowMap, q * uGlowTile.zw + uGlowTile.xy).r;
}
`;
