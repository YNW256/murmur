import { TREE_TILE } from "../sky/tree-map";

/** 太阳照不照得到这里：树影、云影、球的影子、草坡外围灌木的影子，最后是投影。要放在 uPuffMap 声明之后 */
export const sunGlsl = /* glsl */ `
uniform vec2 uSunSlope, uTreeSway, uCloudEdge, uFootAt;
uniform sampler2D uTreeMap, uFootMap;
uniform vec4 uTreeAt, uTreeSun, uCloudAt, uBallShade, uBallSun;
uniform float uTreeWide;
uniform vec3 uRules;

/* 影子的边要多利落：把由浅到深的一段压窄 */
float crisp(float lit, float depth) {
#ifdef RULES
  float k = depth > 0.0 ? clamp((1.0 - lit) / depth, 0.0, 1.0) : 0.0;
  return 1.0 - depth * mix(k, smoothstep(0.44, 0.56, k), uRules.z);
#else
  return lit;
#endif
}
/* 查树影的图。像素自己知道该查多小的一号，点不知道，按离镜头多远估 */
vec4 treeAt(vec2 uv) {
#ifdef AT_VERTEX
  return textureLod(uTreeMap, uv, uTreeSun.w + max(0.0, log2(110.0 / (uSkyRes.y * gl_FragCoord.w))));
#else
  return texture2D(uTreeMap, uv, uTreeSun.w);
#endif
}
/* s 是顺着阳光落到地上的位置 */
float treeShade(vec2 s) {
  float t = uTreeAt.w, sway = uTreeSway.x, flutter = sway * uTreeSway.y;
  vec2 q = s - uTreeAt.xy, d = uTreeSun.xy;
  q += d * dot(q, d) * (1.0 / uTreeSun.z - 1.0);
  /* 整枝慢慢晃，梢头快一点，高处的树冠晃得更大更慢 */
  vec2 slow = vec2(sin(t * 0.65 + q.y * 0.5), sin(t * 0.47 + q.x * 0.6) * 0.6) * sway;
  vec2 quick = vec2(
    sin(q.y * 5.3 + t * 1.7) + sin(q.y * 9.1 - t * 2.6) * 0.5,
    sin(q.x * 4.7 + t * 1.4) + sin(q.x * 8.3 + t * 2.9) * 0.5
  ) * flutter * 0.34;
  vec2 a = (q + slow + quick) / ${TREE_TILE.toFixed(1)} + 0.5;
  vec2 b = (q + slow * 1.8 + vec2(0.31, -0.22)) / ${TREE_TILE.toFixed(1)} + 0.5;
  /* uTreeSun.w：影子要更软时，查小一号的图 */
  float near = treeAt(a).r, far = treeAt(b).g;
#ifdef RULES
  /* 按整片草算影子时，碎树荫先并成片，免得零散的深色叶子插在亮处 */
  if (uRules.y > 0.001) near = mix(near, min(1.0, textureLod(uTreeMap, a, 3.6).r * 1.5), uRules.y);
#endif
  float k = min(1.0, near + far * 0.42 * (1.0 - near));
  /* 大草地上不能到处是树：中间一片，远处零星几片林子 */
  if (uTreeWide > 0.0) {
    float middle = 1.0 - smoothstep(3.4, 6.2, length(s));
    float groves = smoothstep(0.7, 0.8, texture2D(uPuffMap, s * 0.017 + 0.37).r) * 0.85;
    k *= mix(1.0, max(middle, groves), uTreeWide);
  }
  return k;
}
float cloudShade(vec2 s) {
  vec2 c = (s - uCloudAt.xy) * uCloudAt.w + vec2(0.31, 0.43);
  float f = texture2D(uPuffMap, c).r * 0.82
    + texture2D(uPuffMap, c * 2.3 + uCloudAt.xy * uCloudAt.w * 0.7).r * 0.18;
  return smoothstep(-uCloudEdge.y, uCloudEdge.y, f - (1.0 - uCloudEdge.x));
}
/* 大草地里，球的影子直接按球和太阳的位置算，走到哪都有 */
float ballShade(vec3 p) {
  vec3 r = uBallShade.xyz - p;
  float R = uBallShade.w, along = dot(r, uBallSun.xyz);
  if (along <= R * 0.15) return 0.0;
  return 1.0 - smoothstep(R * 0.62, R * 1.18 + along * 0.05, length(r - uBallSun.xyz * along));
}
float sunOpen(vec3 p) {
  vec2 s = p.xz - p.y * uSunSlope;
  float open = 1.0;
  if (uTreeAt.z > 0.0) open *= crisp(1.0 - uTreeAt.z * treeShade(s), uTreeAt.z);
  if (uCloudAt.z > 0.0) open *= 1.0 - uCloudAt.z * cloudShade(s);
  if (uBallShade.w > 0.0) open *= 1.0 - uBallSun.w * ballShade(p);
  if (uFootAt.x > 0.0) open *= 1.0 - uFootAt.x * texture2D(uFootMap, (p.xz + uSunSlope * 0.2) * uFootAt.y + 0.5).r;
  return open;
}

#ifdef PLACED
uniform sampler2DShadow uCastMap;
uniform mat4 uCastNear, uCastFar;
uniform vec4 uCastTile, uCastK, uCastFarK, uCastTaper;
/* 四个一组里排在哪：像素看自己在屏幕上的位置，在顶点上打光的草一片一个样（material/at-vertex.ts） */
vec2 castOdd() {
#ifdef AT_VERTEX
  return oddHere;
#else
  return mod(gl_FragCoord.xy - 0.5, 2.0);
#endif
}
/*
 * 圆盘上均匀撒的 n 个点里的第 i 个。每四个相邻的像素凑成一组，各取四分之一，最后四个取平均：
 * 每个像素只多花几个点的钱，影子的边却像取了二十个点那么顺。
 * 从前是每个像素转一个角度，浅色的花瓣上会看得见一格一格的网纹
 */
vec2 castSpot(int i, float n) {
  float a = float(i) * 2.399963;
  return sqrt((float(i) + 0.5) / n) * vec2(cos(a), sin(a));
}
/* 摆上去的东西的投影，见 sky/cast.ts。返回太阳照到几成。图外面都晒得到。mine 是这个像素在一组里排第几 */
float castFar(vec3 p, int mine) {
  vec3 at = (uCastFar * vec4(p, 1.0)).xyz;
  if (any(lessThan(at, vec3(0.002, 0.002, 0.0))) || any(greaterThan(at, vec3(0.998, 0.998, 1.0)))) return 1.0;
  float lit = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = clamp(at.xy + castSpot(i * 4 + mine, 16.0) * uCastFarK.yz, 0.001, 0.999);
    lit += texture(uCastMap, vec3(q * uCastTile.zw + vec2(0.0, uCastTile.y), at.z - uCastFarK.x));
  }
  return lit * 0.25;
}
/* 同一处量三次：x 用利落的边；y 还是利落的边，只算离得远的东西；z 只算离得远的，边化开 */
vec3 castTwin(vec3 at, int i, float deep) {
  vec2 spot = castSpot(i, 12.0) * uCastK.z, k = vec2(1.0, uCastTile.x);
  vec2 a = clamp(at.xy + spot * uCastTaper.y, 0.0, 0.9995) * k, b = clamp(at.xy + spot * uCastTaper.z, 0.0, 0.9995) * k;
  float far = at.z - deep * uCastTaper.w;
  return vec3(texture(uCastMap, vec3(a, at.z)), texture(uCastMap, vec3(a, far)), texture(uCastMap, vec3(b, far)));
}
float castNear(vec3 at, int mine) {
#ifdef THING
  /* 斜对着太阳的面，图上一格之内深浅就差不少：差多少就多让多少，不然自己的影子落在自己身上会变成细条纹 */
  vec3 u = dFdx(at), v = dFdy(at);
  float det = u.x * v.y - u.y * v.x;
  vec2 tilt = abs(det) > 1e-12 ? vec2(v.y * u.z - u.y * v.z, u.x * v.z - v.x * u.z) / det : vec2(0.0);
  at.z -= min((abs(tilt.x) + abs(tilt.y)) * (uCastK.w + uCastK.z), uCastK.y * 5.0);
#endif
#ifdef EARTH
  /* 地自己不在这张图里，不会挡着自己，用不着往外让：一让，贴着石脚就漏出一条亮线。反过来往里收一点，正好盖住 */
  float back = -1.6 * uCastK.y;
#else
  float back = uCastK.y;
#endif
  /*
   * 近实远虚：全用利落的边量一遍，再把离得远的那一份换成化开的。多远算远，三次各取一个数，交界处才看不出来
   */
  if (uCastTaper.x > 0.0) {
    at.z -= back;
    vec3 s = castTwin(at, mine, 0.12) + castTwin(at, 4 + mine, 0.3) + castTwin(at, 8 + mine, 0.55);
    return clamp((s.x - s.y + s.z) / 3.0, 0.0, 1.0);
  }
  float lit = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 q = clamp(at.xy + castSpot(i * 4 + mine, 20.0) * uCastK.z, 0.0, 0.9995);
    lit += texture(uCastMap, vec3(q * vec2(1.0, uCastTile.x), at.z - back));
  }
  return lit * 0.2;
}
float thingShade(vec3 p) {
  vec3 at = (uCastNear * vec4(p, 1.0)).xyz;
  vec2 rim = abs(at.xy - 0.5) * 2.0, odd = castOdd();
  float out_ = max(rim.x, rim.y), lit = 1.0;
  int mine = int(odd.x + odd.y * 2.0 + 0.5);
  if (out_ <= 0.99) lit = castNear(at, mine);
  if (uCastK.x > 1.5 && out_ > 0.82) lit = mix(lit, castFar(p, mine), smoothstep(0.82, 0.98, out_));
  /* 和同一组的另外三个像素取平均 */
  lit -= dFdx(lit) * (odd.x - 0.5);
  return clamp(lit - dFdy(lit) * (odd.y - 0.5), 0.0, 1.0);
}
#endif

/* 投影：五个点转着采样。limit 限住柔和的范围，叶子身上的影子才不会糊成一片 */
float castOpen(float limit) {
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (!receiveShadow) return 1.0;
  DirectionalLightShadow light = directionalLightShadows[0];
#ifdef SHADE_FROM
  vec3 at = (directionalShadowMatrix[0] * vec4(SHADE_FROM, 1.0)).xyz;
#else
  vec3 at = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
#endif
  at.z += light.shadowBias;
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0) return 1.0;
  float radius = min(light.shadowRadius, limit) / light.shadowMapSize.x, lit = 0.0;
#if defined(EARTH) && defined(PLACED)
  /* 光秃秃的沙地藏不住抖动，会看出一层织布似的网纹。照 thingShade 的办法：同一组四个像素各采五处，合起来是二十处，再取平均 */
  vec2 odd = mod(gl_FragCoord.xy - 0.5, 2.0);
  int mine = int(odd.x + odd.y * 2.0 + 0.5);
  for (int i = 0; i < 5; i++) lit += texture(directionalShadowMap[0], vec3(at.xy + vogelDiskSample(i * 4 + mine, 20, 2.3) * radius, at.z));
  lit -= dFdx(lit) * (odd.x - 0.5);
  lit = clamp(lit - dFdy(lit) * (odd.y - 0.5), 0.0, 5.0);
#else
  float turn = interleavedGradientNoise(gl_FragCoord.xy);
#ifdef RULES
  if (uRules.y > 0.001) turn = 0.37;
#endif
  for (int i = 0; i < 5; i++) lit += texture(directionalShadowMap[0], vec3(at.xy + vogelDiskSample(i, 5, turn * PI2) * radius, at.z));
#endif
  return crisp(mix(1.0, lit * 0.2, light.shadowIntensity), light.shadowIntensity);
#else
  return 1.0;
#endif
}
`;
