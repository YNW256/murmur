import { noteGlsl, readNoteGlsl } from "../kit/glazing";
import { createSurface } from "./surface";
import { instanceHead, lampOn } from "./things";

/**
 * 玻璃。两种，都不打高光、不照镜子，几块利落的颜色说清楚：
 *   room   房子的窗。不透明：顺着视线往里算，窗洞的厚边、窗台上的东西、帘子、屋子的墙一层比一层深，
 *          转镜头时一层比一层错开得多。没有真的屋子
 *   clear  真的透：温室、灯罩、灯塔的灯室。只画朝外的面，一个像素上最多叠一层，所以不用排先后
 * 外面那层反光两种一样：颜色取自这一刻的天空，像映在玻璃背后几步远的地方，所以镜头一转就在面上滑过去；
 * 每一格玻璃歪一点点，太阳低的时候一块块先后亮成金色。
 */
const vertex = /* glsl */ `
${instanceHead}
${noteGlsl}
attribute vec3 aSkin, aLook;
varying vec2 vAt; // 在这块玻璃上的哪里，米
varying vec3 vEye; // 从这一点看镜头：横、竖、离玻璃面多远。单位和 vAt 一样
#ifdef CLEAR
attribute vec3 aGlow; // 灯芯在哪
flat varying vec4 vHeart; // 灯芯在世界里的位置，w 是放大了几倍
#else
flat varying vec4 vLuck, vMore; // 这扇窗自己的八个运气
#endif
${readNoteGlsl}
vec4 lucky(vec4 k) { return fract(sin(aSkin.z * 12.9898 + k * 78.233) * 43758.5453); }
void main() {
  takeSeat();
  mat4 M = instanceMatrix;
  vec4 sway = swayOf(M);
  vec3 stands = swayed((M * vec4(position, 1.0)).xyz, M, sway);
  mat3 R = mat3(M);
  vec3 n = swayedNormal(normalize(R * (normal / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])))), M, sway);
  vec3 up = normalize(vec3(0.0, 1.0, 1e-4) - n * n.y), side = cross(up, n), back = cameraPosition - stands;
  float S = length(M[1].xyz);
  readNote();
  vAt = aSkin.xy;
  vEye = vec3(dot(back, side), dot(back, up), dot(back, n)) / S;
#ifdef CLEAR
  vHeart = vec4(swayed((M * vec4(aGlow, 1.0)).xyz, M, sway), S);
#else
  vLuck = lucky(vec4(1.0, 2.0, 3.0, 4.0));
  vMore = lucky(vec4(5.0, 6.0, 7.0, 8.0));
#endif
  vInk = color * instanceColor;
  vTall = stands.y - M[3].y;
  vGround = 1.0;
  vWorld = stands;
  vNormal = mat3(viewMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * vec4(stands, 1.0);
}
`;

/** 两种都用的：量尺寸、窗洞的形状、天空的颜色、外面那层反光、雨和霜 */
const common = /* glsl */ `
${noteGlsl}
varying vec3 vInk;
varying vec2 vAt;
varying vec3 vEye;
uniform float uLampOn;
float wide_ = 0.001; // 一个像素在玻璃上多宽，米
/* 从外到里，正好在边上是一半。d 是往里多深 */
float cut(float d) { return clamp(d / wide_ + 0.5, 0.0, 1.0); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float disc(vec2 p, float r) { return r - length(p); }
float oval(vec2 p, vec2 r) { return (1.0 - length(p / r)) * min(r.x, r.y); }
float slabOf(vec2 p, vec2 r) { vec2 d = r - abs(p); return min(d.x, d.y); }
/* 屋里的灯比照在外头的光先看得出来：傍晚窗子先亮 */
float dusk() { return smoothstep(0.0, 0.3, uLampOn); }
/* 离窗洞的边还有多远，里面是正的 */
float opening(vec2 q) {
  vec2 H = vPane.xy;
  float f = vPane.z, low = q.y + H.y;
  if (abs(f - 2.0) < 0.5) return H.x - length(q);
  if (abs(f - 1.0) < 0.5 || abs(f - 6.0) < 0.5) return min(H.x - length(vec2(q.x, max(q.y - H.y + H.x, 0.0))), low);
  if (abs(f - 3.0) < 0.5) {
    float R = H.x * 1.84, in_ = R - H.x, rise = sqrt(R * R - in_ * in_);
    return min(R - length(vec2(abs(q.x) + in_, max(q.y - H.y + rise, 0.0))), low);
  }
  return min(H.x - abs(q.x), min(H.y - q.y, low));
}
/* 横着那道窗棂有多高 */
float middleBar() {
  float f = vPane.z, H = vPane.y;
  return abs(f - 2.0) < 0.5 ? 0.0 : f < 0.5 || f > 3.5 && f < 5.5 ? 0.08 * H : f > 5.5 ? -0.08 * H : -0.06 * H;
}
/* 这一刻的天，朝 r 看过去是什么颜色。不按屏幕上下算：映在玻璃里的是背后那半边天 */
vec3 skyOf(vec3 r) {
  float t = clamp(0.5 + r.y * 0.75, 0.0, 1.0);
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.5, t));
  c = mix(c, uSkyTop, smoothstep(0.45, 1.0, t));
  float side = dot(normalize(r.xz + 1e-5), normalize(uSkySun.xz + 1e-5));
  return mix(c, uSkyGlow, uSkyK.y * smoothstep(-0.3, 1.0, side) * (1.0 - t * 0.6) * 0.7);
}
/* 太阳照不照得到：摆的东西的投影只查一下，边是利落的 */
float sunHere(vec3 n) {
  float open = sunOpen(vWorld);
  if (uCastK.x > 0.0) {
    vec3 at = (uCastNear * vec4(vWorld + n * 0.02, 1.0)).xyz;
    vec2 rim = abs(at.xy - 0.5);
    if (max(rim.x, rim.y) < 0.495) open *= textureLod(uCastMap, vec3(at.xy * vec2(1.0, uCastTile.x), at.z - 2.0 * uCastK.y), 0.0);
  }
  return open * uSunUp;
}
/*
 * 外面那层反光：xyz 颜色，w 盖住几成。s 是视线往里每走一米横竖错开几米，cell 是第几格（每格歪得不一样），
 * n 朝哪，glint 是里头亮着灯时少映一点
 */
vec4 sheen(vec2 p, vec2 s, float cell, vec3 n, vec3 eye, float shine, float dim) {
  vec2 lean = vec2(hash1(cell + 0.3), hash1(cell + 7.1)) - 0.5;
  float face = clamp(dot(n, eye), 0.0, 1.0), slant = 1.0 - face;
  vec3 up = normalize(vec3(0.0, 1.0, 1e-4) - n * n.y), tilt = normalize(n + 0.13 * (lean.x * cross(up, n) + lean.y * up)), r = reflect(-eye, tilt);
  /* 镜头总在高处，照实算只映得到草：往上抬一点，映天 */
  r.y = abs(r.y) * 0.6 + 0.28;
  vec3 sky = skyOf(normalize(r));
  float size = min(vPane.x, vPane.y), span = vPane.x + vPane.y;
  /* 斜着的两道，一宽一窄，从左上往右下 */
  float t = dot(p + (s + lean * 0.5) * size * 2.2, vec2(0.815, 0.58)) / span * 0.62 + hash1(vPane.w + 3.7), at = fract(t) - 0.02, px = wide_ / span * 0.62;
  float band = clamp(min(at, 0.23 - at) / px + 0.5, 0.0, 1.0), thin = clamp(min(at - 0.285, 0.335 - at) / px + 0.5, 0.0, 1.0);
  #ifdef CLEAR
  float film = mix(0.3, 0.02, sqrt(vNote.x)) + 0.5 * slant * slant * slant,
#else
  float film = mix(0.36, 0.05, vNote.x) + 0.5 * slant * slant * slant,
#endif
    streak = max(band, thin * 0.8);
  vec3 light = mix(sky, vec3(1.0), 0.34 * (1.0 - 0.72 * uSkyK.w));
  float k = 1.0 - (1.0 - clamp(film * shine, 0.0, 0.92)) * (1.0 - 0.4 * streak * min(1.9, shine));
  vec3 c = mix(sky, light, clamp(streak * 0.9, 0.0, 1.0));
  k *= dim;
  /* 太阳低的时候：朝着它的几块整块亮成金的，每块歪得不一样，所以有先有后 */
  float low = uSkyK.y * (1.0 - uSkyK.w);
  if (low > 0.02) {
    vec3 sun = normalize(vec3(uSkySun.x, uSkySun.y * 0.5, uSkySun.z));
    float toward = 0.5 * dot(normalize(n + 0.6 * vec3(lean.x, 0.0, lean.y)), sun) + 0.5 * dot(reflect(-eye, normalize(n + 0.34 * vec3(lean.y, 0.0, lean.x))), sun);
    float gold = smoothstep(0.56, 0.76, toward) * sunHere(n) * min(1.0, low * 2.8) * min(1.0, shine);
    vec3 fire = uSkyOrbInk / max(0.2, max(uSkyOrbInk.r, max(uSkyOrbInk.g, uSkyOrbInk.b)));
    fire = mix(mix(fire, mix(vec3(1.0, 0.50, 0.10), vec3(1.0, 0.70, 0.20), gold), 0.85), vec3(1.0, 0.94, 0.62), 0.75 * streak);
    c = mix(c, fire, gold);
#ifdef CLEAR
    /* 透的那种盖在绿叶上，金色掺了绿会发青：浅一点、白一点 */
    c = mix(c, vec3(1.0, 0.92, 0.66), 0.55 * gold);
    k = max(k, gold * (0.52 + 0.24 * streak));
#else
    k = max(k, gold * (0.84 + 0.14 * streak));
#endif
  }
  return vec4(c, k);
}
/* 雨：几道水痕慢慢往下淌，头上一颗水珠。返回这里有几成水 */
float rainTrail(vec2 p) {
  float cell = 0.034, k = floor(p.x / cell), who = hash1(k + vPane.w * 3.1);
  if (who > 0.25 + 0.5 * uWet.y) return 0.0;
  float pace = mix(0.05, 0.12, hash1(k * 1.7 + 0.4)), path = vPane.y * 2.0 + 0.16, y = p.y + vPane.y, go = fract(uWet.z * pace / path + who * 7.3);
  float head = path * (1.0 - go) - 0.08, x = (fract(p.x / cell) - 0.5) * cell - 0.007 * sin(y * 46.0 + who * 30.0) - 0.004 * (who - 0.5);
  float above = y - head, tail = 0.13 * hash1(k + 9.2) + 0.05;
  float line = 0.0021 * clamp(1.0 - above / tail, 0.0, 1.0) * step(0.0, above) - abs(x);
  return min(uWet.y * 3.0, 1.0) * max(cut(line) * 0.7, cut(oval(vec2(x, above), vec2(0.0042, 0.0062))));
}
/* 冬天：下面两个角结一点霜，越往边上越厚；底边积一小条雪。x 霜，y 雪 */
vec2 frosted(vec2 p) {
  float size = min(min(vPane.x, vPane.y), 0.2), low = p.y + vPane.y, n = seasonNoise(p * 5.2 / size + vPane.w * 3.0) - 0.5;
  vec2 corner = vec2(vPane.x - abs(p.x), low) / size;
  /* 角上两条边之间拉一道往里凹的弧 */
  float reach = uSeason.y * (0.62 + 0.3 * hash1(vPane.w + step(0.0, p.x))), near = length(max(vec2(0.0), reach - corner)) , ice = (near - reach * 0.93 + n * 0.12) * size;
  float bank = uSeason.y * size * (0.13 + 0.07 * sin(p.x * 21.0 + vPane.w) + 0.17 * smoothstep(0.5, 1.0, abs(p.x) / vPane.x));
  return vec2(cut(ice) * (0.45 + 0.55 * smoothstep(0.0, 0.3 * size, ice)) * min(1.0, uSeason.y * 3.0), cut(bank - low) * step(0.02, uSeason.y));
}
`;

const roomParts = /* glsl */ `
${common}
flat varying vec4 vLuck, vMore;
/* 帘子的几种颜色：奶白、藕粉、豆绿、灰蓝、姜黄 */
vec3 cloth(float k) {
  return k < 0.36 ? vec3(0.90, 0.80, 0.64) : k < 0.54 ? vec3(0.78, 0.46, 0.38) : k < 0.7 ? vec3(0.50, 0.60, 0.38) : k < 0.85 ? vec3(0.42, 0.56, 0.64) : vec3(0.84, 0.60, 0.26);
}
/* 帘子。x 盖住几成，y 褶子的明暗 0 到 1。q 是在帘子那一层上的位置 */
vec2 curtain(vec2 q) {
  float u = abs(q.x) / vPane.x, v = q.y / vPane.y, kind = vLuck.x, open = mix(0.36, 0.78, vLuck.y), px = wide_ / vPane.x, g = 2.0, t;
  vec2 made = vec2(0.0);
  if (kind < 0.40) {
    /* 两边束起来的：腰上最窄，上面兜着弧，下面散开 */
    float tie = -0.22, up = clamp((v - tie) / (1.0 - tie), 0.0, 1.0), down = clamp((tie - v) / (1.0 + tie), 0.0, 1.0);
    g = v > tie ? mix(0.80, 1.0 - open * 1.05, up * up * (1.6 - 0.6 * up)) : mix(0.80, 0.64, smoothstep(0.0, 0.7, down));
  } else if (kind < 0.72) {
    /* 直直垂下来的 */
    g = 1.0 - open * 0.62 + 0.025 * sin(v * 5.0 + vLuck.z * 6.0);
  } else if (kind < 0.86) {
    /* 半截的：挂在中间一根杆上，遮住下半扇 */
    float hem = 0.02 + 0.035 * abs(sin(q.x / vPane.x * 7.85));
    t = fract(q.x / vPane.x * 2.5 + 0.25);
    return vec2(clamp((hem - v) * vPane.y / wide_ + 0.5, 0.0, 1.0), smoothstep(0.62 - px * 2.5, 0.62 + px * 2.5, t) * 0.8 + 0.2 * t);
  }
  t = (u - g) / max(0.06, 1.25 - g);
  made.x = clamp((u - g) / px + 0.5, 0.0, 1.0);
  float f = fract(t * 3.0 + 0.1), w = px * 3.0 / max(0.06, 1.25 - g);
  made.y = smoothstep(0.42 - w, 0.42 + w, f) * 0.85 + 0.15 * f;
  /* 有的上面还有一道荷叶边 */
  if (vLuck.w > 0.55 && kind < 0.72) {
    float hem = 0.70 - 0.09 * abs(sin(q.x / vPane.x * 6.28 + 0.6));
    float over = clamp((v - hem) * vPane.y / wide_ + 0.5, 0.0, 1.0);
    made = mix(made, vec2(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.25, v - hem)), over);
  }
  return made;
}
/* 窗台上摆的东西。o 的原点在它脚下，单位是窗子的半高。w 盖住几成；自己发光的写进 hot */
vec4 onSill(vec2 o, float who, out float hot) {
  hot = 0.0;
  vec4 c = vec4(0.0);
  float keep = wide_;
  wide_ /= vPane.y; // 尺子换成半高
  if (who < 0.30) {
    /* 一瓶花 */
    float stem = max(0.022 - abs(o.x - (o.y - 0.35) * 0.28), max(0.022 - abs(o.x + (o.y - 0.35) * 0.34), 0.022 - abs(o.x)));
    c = vec4(0.22, 0.36, 0.16, cut(min(stem, min(o.y - 0.3, 0.78 - o.y))));
    vec3 petal = vMore.x < 0.4 ? vec3(0.86, 0.42, 0.40) : vMore.x < 0.7 ? vec3(0.90, 0.68, 0.24) : vec3(0.82, 0.76, 0.78);
    float bloom = max(disc(o - vec2(0.02, 0.86), 0.14), max(disc(o - vec2(0.18, 0.68), 0.115), disc(o - vec2(-0.19, 0.66), 0.12)));
    c = mix(c, vec4(petal, 1.0), cut(bloom));
    float jar = max(oval(o - vec2(0.0, 0.19), vec2(0.17, 0.20)), slabOf(o - vec2(0.0, 0.36), vec2(0.075, 0.09)));
    c = mix(c, vec4(vMore.y < 0.5 ? vec3(0.34, 0.50, 0.56) : vec3(0.74, 0.66, 0.54), 1.0), cut(jar));
  } else if (who < 0.62) {
    /* 一盆小绿植 */
    float leaf = max(max(oval(o - vec2(0.0, 0.62), vec2(0.13, 0.27)), oval(o - vec2(-0.19, 0.53), vec2(0.15, 0.17))), oval(o - vec2(0.19, 0.50), vec2(0.15, 0.16)));
    c = vec4(mix(vec3(0.16, 0.32, 0.14), vec3(0.36, 0.52, 0.20), cut(leaf - 0.05 + 0.18 * (o.x + o.y - 0.6))), cut(leaf));
    c = mix(c, vec4(0.62, 0.30, 0.18, 1.0), cut(min(0.15 + 0.12 * o.y - abs(o.x), min(o.y, 0.30 - o.y))));
    c = mix(c, vec4(0.74, 0.40, 0.25, 1.0), cut(slabOf(o - vec2(0.0, 0.32), vec2(0.215, 0.045))));
  } else if (who < 0.76) {
    /* 一只猫，背对着屋子坐着看外面 */
    float body = max(oval(o - vec2(0.0, 0.26), vec2(0.23, 0.30)), disc(o - vec2(0.0, 0.63), 0.185));
    vec2 e = vec2(abs(o.x) - 0.115, o.y - 0.80);
    body = max(body, min(0.085 - e.y - abs(e.x) * 1.7, e.y + 0.1) * 0.6);
    body = max(body, 0.045 - abs(length(o - vec2(0.20, 0.17)) - 0.16) - step(o.x, 0.18));
    vec3 fur = vMore.x < 0.4 ? vec3(0.78, 0.44, 0.19) : vMore.x < 0.7 ? vec3(0.30, 0.29, 0.33) : vec3(0.84, 0.77, 0.67);
    c = vec4(fur, cut(body));
    c.rgb = mix(c.rgb, fur * 0.25, cut(disc(vec2(abs(o.x) - 0.075, o.y - 0.64), 0.024)));
  } else if (who < 0.9) {
    /* 一支蜡烛 */
    c = vec4(0.80, 0.72, 0.58, cut(slabOf(o - vec2(0.0, 0.22), vec2(0.065, 0.22))));
    c = mix(c, vec4(0.52, 0.36, 0.22, 1.0), cut(slabOf(o - vec2(0.0, 0.035), vec2(0.16, 0.035))));
    float f = cut(oval(o - vec2(0.0, 0.56), vec2(0.048, 0.11)));
    hot = f;
    c = mix(c, vec4(0.9, 0.72, 0.4, 1.0), f);
  } else {
    /* 几本书 */
    c = vec4(0.52, 0.24, 0.20, cut(slabOf(o - vec2(-0.14, 0.24), vec2(0.06, 0.24))));
    c = mix(c, vec4(0.28, 0.42, 0.40, 1.0), cut(slabOf(o - vec2(-0.015, 0.20), vec2(0.055, 0.20))));
    c = mix(c, vec4(0.78, 0.60, 0.30, 1.0), cut(slabOf(o - vec2(0.105, 0.26), vec2(0.055, 0.26))));
  }
  wide_ = keep;
  return c;
}
`;
const roomMain = /* glsl */ `
void main() {
  readRuler();
  vec2 p = vAt, H = vPane.xy;
  float h = min(H.x, H.y), away = max(length(vEye), 1e-4);
  /* 往里每走一米，横竖错开几米。贴着墙斜看时别错得没边 */
  vec2 s = clamp(-vEye.xy / max(vEye.z, 0.02), -2.6, 2.6);
  vec3 n = normalize(vNormal) * mat3(viewMatrix), eye = normalize(cameraPosition - vWorld), up = normalize(vec3(0.0, 1.0, 1e-4) - n * n.y), side = cross(up, n);
  bool far_ = vNote.w > 1.5;
  float on = dusk() * (far_ ? vNote.w - 2.0 : vNote.w), over = max(1.0, uLampOn);

  /* 屋里白天有多亮：只剩一点天光。晒得到太阳的帘子另算 */
  vec3 air = shadeInk(mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.7), uThingShade) * RECIPROCAL_PI;
  vec3 sunAt = vec3(dot(directionalLights[0].direction * mat3(viewMatrix), side), dot(directionalLights[0].direction * mat3(viewMatrix), up), dot(directionalLights[0].direction * mat3(viewMatrix), n));
  float beam = sunAt.z > 0.04 ? sunHere(n) : 0.0;
  vec3 sun = directionalLights[0].color * RECIPROCAL_PI * max(sunAt.z, 0.0) * beam;
  /* 灯光：中间亮、边上暖，跟着这盏灯自己的颜色 */
  vec3 tint = far_ ? vec3(1.0, 0.83, 0.67) : mix(vec3(1.0), vInk / max(0.05, max(vInk.r, max(vInk.g, vInk.b))), 0.5), hot = tint * vec3(1.0, 0.70, 0.27) * 1.12, ember = tint * vec3(0.80, 0.36, 0.085);

  /* 最里头：一间屋子，四面墙和后墙 */
  float deep = 3.4 * h;
  vec2 half_ = H * vec2(1.45, 1.3), t2 = (half_ * sign(s) - p) / (s + sign(s) * 1e-4 + 1e-6);
  float t = min(min(t2.x, t2.y), deep);
  vec2 q = p + s * t;
  bool wall = t2.x < deep && t2.x < t2.y, flat_ = t2.y < deep && !wall;
  vec3 ink = vLuck.z < 0.5 ? vec3(0.50, 0.36, 0.26) : vLuck.z < 0.78 ? vec3(0.34, 0.42, 0.40) : vec3(0.52, 0.42, 0.40);
  float face = wall ? 0.74 : flat_ ? (s.y > 0.0 ? 0.92 : 0.58) : 1.0;
  /* 屋顶吊着一盏灯：离它越近越亮，分成两圈，不是糊成一片 */
  vec2 bulb = vec2((vMore.z - 0.5) * 0.7 * H.x, H.y * 0.42);
  float far = length(vec3(q - bulb, t - 1.7 * h)) / h, pool = 1.0 / (1.0 + 0.2 * far * far);
  pool = mix(pool, smoothstep(0.38, 0.46, pool) * 0.3 + pool * 0.8, 0.6);
  vec3 day = ink * air * 0.6 * face, night = mix(ember * 0.62, hot, pool) * mix(1.0, dot(ink, LUMA) * 2.3, 0.4) * (0.72 + 0.28 * face);
  if (!wall && !flat_ && vNote.z > 0.2) {
    /* 后墙上挂一幅画，或者一层搁板摆着几个罐子 */
    vec2 o = q / h - vec2((vMore.w - 0.5) * 1.1, 0.12);
    float r = wide_ / h, d;
    if (vMore.x < 0.5) d = clamp(slabOf(o, vec2(0.36, 0.28)) / r + 0.5, 0.0, 1.0) - 0.75 * clamp(slabOf(o, vec2(0.28, 0.20)) / r + 0.5, 0.0, 1.0);
    else {
      float jars = max(oval(o - vec2(-0.32, 0.16), vec2(0.12, 0.16)), max(slabOf(o - vec2(0.0, 0.15), vec2(0.09, 0.15)), oval(o - vec2(0.33, 0.12), vec2(0.15, 0.12))));
      d = clamp(max(jars, slabOf(o + vec2(0.0, 0.03), vec2(0.62, 0.035))) / r + 0.5, 0.0, 1.0);
    }
    day *= 1.0 - 0.34 * d;
    night *= 1.0 - 0.42 * d;
  }
  if (on > 0.0 && vMore.y > 0.35) {
    /* 那盏灯自己：灯罩和一颗亮的 */
    vec2 o = (p + s * 1.7 * h - bulb) / h;
    float r = wide_ / h, shade_ = min(0.12 - o.y * 0.9 - abs(o.x) * 0.75, o.y + 0.02);
    night = mix(night, ember * 0.55, clamp(min(0.014 - abs(o.x), o.y) / r + 0.5, 0.0, 1.0));
    night = mix(night, vec3(1.25, 1.02, 0.62) * tint, clamp(disc(o - vec2(0.0, -0.02), 0.10) / r + 0.5, 0.0, 1.0));
    night = mix(night, ember * 0.8, clamp(shade_ / r + 0.5, 0.0, 1.0));
  }

  /* 帘子：在窗后面一点。晒得到太阳的地方亮，窗框和窗棂的影子落在上面 */
  float want = vNote.z;
  if (vMore.w < want * 1.12) {
    q = p + s * 0.62 * h;
    vec2 c = curtain(q);
    if (c.x > 0.0) {
      vec3 dye = cloth(vLuck.z < 0.5 ? vLuck.w : vMore.x);
      vec2 from = q - sunAt.xy / max(sunAt.z, 0.12) * -0.62 * h;
      float lit = cut(min(opening(from), max(abs(from.x), 0.0) - 0.009)) * cut(abs(from.y - middleBar()) - 0.009);
      vec3 dayC = dye * (air * mix(1.02, 1.4, c.y) + sun * lit * mix(0.5, 0.68, c.y));
      /* 点着灯：光从背后透过来，褶子厚的地方暗 */
      vec3 nightC = mix(ember, hot, 0.30 + 0.32 * c.y) * mix(vec3(1.0), dye * 1.25, 0.55) * mix(0.86, 1.0, c.y);
      day = mix(day, dayC, c.x);
      night = mix(night, nightC, c.x);
    }
  }
  /* 窗台上摆的 */
  if (vPane.z < 5.5 && vLuck.w < want * 0.86) {
    float size = min(1.2, H.x / H.y * 1.4), glowing;
    vec2 o = p + s * 0.34 * h - vec2((vMore.y < 0.5 ? -0.62 + 0.5 * vMore.y : 0.12 + 0.5 * vMore.y) * H.x, -H.y * (abs(vPane.z - 2.0) < 0.5 ? 0.80 : 0.97));
    vec4 c = onSill(o / (H.y * size), vMore.z, glowing);
    day = mix(day, c.rgb * (air * 1.4 + sun * 0.5), c.a);
    night = mix(night, mix(ember * (0.16 + c.rgb * 0.62), vec3(1.3, 1.05, 0.6), glowing), c.a);
  }
  /* 窗洞的厚边：斜着看才露出来的那一侧 */
  q = p + s * 0.2 * h;
  float rim = 1.0 - cut(opening(q));
  if (rim > 0.0) {
    float top = step(H.y * 0.6, q.y);
    day = mix(day, vec3(0.62, 0.52, 0.42) * (air * mix(0.72, 0.42, top) + sun * 0.4 * (1.0 - top)), rim);
    night = mix(night, mix(ember, hot, 0.38) * 0.86, rim);
  }
  /* 窗框落在玻璃后面的一道暗，窗才是凹进去的 */
  float under = 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.16 * h, opening(p + vec2(-0.03, 0.07) * h)));
  float barred = 0.0;
  if (far_) {
    /* 远处的窗棂：和近处那一级钉在同一个地方，换级时颜色才接得上 */
    vec2 b = abs(p - vec2(0.0, middleBar()));
    float d = 0.0075 - min(b.x, b.y);
    if (abs(vPane.z - 5.0) < 0.5) d = max(d, 0.0045 - abs(b.x - 0.5 * H.x));
    if (abs(vPane.z - 4.0) < 0.5) d = 0.0045 - 0.5 * min(abs(fract((p.x * 1.2 + p.y) / 0.13) - 0.5), abs(fract((p.x * 1.2 - p.y) / 0.13) - 0.5)) * 0.13;
    barred = cut(d);
    vec3 wood = vInk * (air + sun);
    day = mix(day, wood / under, barred);
    night = mix(night, wood + vInk * ember * 0.8, barred);
  }
  vec3 light = mix(day * under, night * mix(1.0, under, 0.5) * over, on);
  light *= mix(vec3(1.0), duskInk(vec3(0.5), uDusk.x, 0.4), 1.0 - on);

  gl_FragColor = vec4(light, 1.0);
  #include <tonemapping_fragment>
  vec4 mist = mistHere();
  lampWon = on;
  gl_FragColor.rgb = finish(gl_FragColor.rgb, vWorld, mix(max(beam, 0.5), 1.0, on), vec4(0.0));

  /* 外面那层。每一格玻璃各歪各的 */
  float cell = vPane.w * 7.0 + step(0.0, p.x) + 2.0 * step(middleBar(), p.y);
  vec4 shine = sheen(p, s, cell, n, eye, vNote.y, 1.0 - 0.72 * on);
  shine.a *= 1.0 - barred;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, shine.rgb, shine.a);
  weathered(p);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mist.rgb, mist.a);
  #include <colorspace_fragment>
}
`;
/** 两种 main 前头都要的几句 */
const tools = /* glsl */ `
void readRuler() { wide_ = max(length(dFdx(vAt)), length(dFdy(vAt))) * 0.9 + 1e-6; }
vec4 mistHere() {
  vec4 mist = uMist.x + uAir.w > 0.0 ? mistTo(vWorld) : vec4(0.0);
  if (uLow.x > 0.0 && 1.0 / gl_FragCoord.w > uLow.z) {
    vec4 low = lowMist(vWorld, 1.0 / gl_FragCoord.w);
    float all = low.a + mist.a * (1.0 - low.a);
    mist = vec4((low.rgb * low.a + mist.rgb * mist.a * (1.0 - low.a)) / max(all, 1e-4), all);
  }
  /* 草坡上，远处化进天里 */
  if (uHaze.w > 0.0) {
    float far = max(smoothstep(uHaze.x, uHaze.y, 1.0 / gl_FragCoord.w), smoothstep(uHaze.z * 0.84, uHaze.z * 0.985, length(vWorld.xz))) * uHaze.w;
    if (far > 0.002) mist = vec4(mix(mist.rgb * mist.a, skyColour(gl_FragCoord.xy, vWorld - cameraPosition), far), 1.0 - (1.0 - mist.a) * (1.0 - far));
    if (far > 0.002) mist.rgb /= max(mist.a, 1e-4);
  }
  return mist;
}
vec3 snowInk() { return mix(vec3(0.86, 0.91, 0.97), uSkyMid * 0.75 + 0.12, 0.25 + 0.6 * uSkyK.w); }
/* 盖上雨和霜，调完色以后 */
void weathered(vec2 p) {
  if (uWet.y > 0.0) {
    float wet = rainTrail(p);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uSkyMid, vec3(1.0), 0.45 - 0.3 * uSkyK.w), wet * 0.6);
  }
  if (uSeason.y > 0.0) {
    vec2 ice = frosted(p);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, snowInk(), max(ice.x * 0.8, ice.y));
  }
}
`;

const clearParts = /* glsl */ `
${common}
flat varying vec4 vHeart;
`;
/*
 * 透的：先算好玻璃自己有几层东西（颜色乘过了不透明度），再一起交出去，后面的画面透过来多少由 a 说了算。
 * veil 是玻璃本身那一点颜色，灯芯、灯光、反光、雨、霜一层层盖上去
 */
const clearMain = /* glsl */ `
void over_(inout vec4 a, vec3 c, float k) { a = vec4(mix(a.rgb, c, k), a.a + (1.0 - a.a) * k); }
void main() {
  readRuler();
  vec2 p = vAt, H = vPane.xy, s = clamp(-vEye.xy / max(vEye.z, 0.02), -2.6, 2.6);
  vec3 n = normalize(vNormal) * mat3(viewMatrix), eye = normalize(cameraPosition - vWorld);
  float face = clamp(dot(n, eye), 0.0, 1.0), kind = floor(vNote.z * 31.0 + 0.5), lamp = dusk();
  bool holds = kind > 0.5 && kind < 3.5, milky = kind > 2.5 && kind < 3.5;
  vec4 mist = mistHere();
  vec3 day = shadeInk(hemisphereLights[0].skyColor, uThingShade) * RECIPROCAL_PI + directionalLights[0].color * 0.12 * uSunUp;

  /* 玻璃自己的颜色：薄薄一层，斜着看厚一点 */
  gl_FragColor = vec4(vInk * day, 1.0);
  #include <tonemapping_fragment>
  vec3 body = finish(gl_FragColor.rgb, vWorld, 1.0, vec4(0.0));
  vec4 sum = vec4(0.0);
  over_(sum, body, clamp(mix(0.6, 0.015, sqrt(vNote.x)) + 0.2 * pow(1.0 - face, 3.0) + (milky ? 0.42 : 0.0), 0.0, 0.94));

  float on = 0.0;
  if (holds) {
    /* 灯芯在世界里有一个准位置，四面的玻璃看进去都是同一朵火 */
    on = lamp;
    vec3 look = -eye, to = vHeart.xyz - cameraPosition, off = look * dot(to, look) - to, across = normalize(cross(look, vec3(0.0, 1.0, 0.0)));
    float size = max(H.x, 0.03) * vHeart.w, px = 0.6 * length(fwidth(off)) / size + 1e-4;
    vec2 q = vec2(dot(off, across), dot(off, cross(across, look))) / size;
    vec3 tint = vInk / max(0.05, max(vInk.r, max(vInk.g, vInk.b)));
    vec3 mid = mix(vec3(1.0, 0.76, 0.36), tint, 0.2), rim = mix(vec3(0.94, 0.40, 0.08), tint, 0.10);
    /* 内壁被照亮：越靠近火越亮，分两圈；四边薄薄暗下去 */
    float r = length(q * vec2(1.0, 0.8)), near = exp(-r * r * 0.8), ring = clamp((0.95 - r) / (px * 2.0) + 0.5, 0.0, 1.0);
    float edge = smoothstep(0.0, 0.32 * H.x, opening(p));
    vec3 wall = mix(rim * 0.86, mid, clamp(near * 0.75 + ring * 0.25, 0.0, 1.0)) * mix(0.86, 1.0, edge);
    over_(sum, wall, lamp * mix(0.66, 0.9, max(near, milky ? 0.85 : 0.0)));
    if (kind > 1.5 && kind < 2.5) {
      /* 灯塔的透镜：一只鼓肚子的玻璃桶，正中一圈套一圈的靶心，上下是一道道横棱，两头箍着铜圈 */
      vec2 o = q * vec2(1.42, 1.10), k = abs(o), m = k * k * sqrt(k);
      float in_ = (1.0 - pow(m.x + m.y, 0.4)), body_ = clamp(in_ / (px * 1.5) + 0.5, 0.0, 1.0), eye_ = length(o * vec2(1.0, 1.15)), w = px * 1.6;
      float ring_ = smoothstep(0.055 + w, 0.055 - w, abs(eye_ - 0.36)) + smoothstep(0.05 + w, 0.05 - w, abs(eye_ - 0.17));
      float belt = smoothstep(0.42, 0.42 + w, eye_), rib = smoothstep(0.62 - w * 4.0, 0.62 + w * 4.0, abs(fract(o.y * 3.4) - 0.5) * 2.0) * belt;
      float cap = smoothstep(0.86 - w, 0.86 + w, k.y), lift = smoothstep(0.9, -0.7, o.x * 0.9 - o.y * 0.5);
      vec3 cold = mix(vec3(0.16, 0.40, 0.44), vec3(0.40, 0.68, 0.70), lift);
      cold = mix(cold * (0.35 + 0.9 * dot(uSkyMid, LUMA)) , mix(uSkyMid, vec3(1.0), 0.45), 0.55 * max(rib, min(1.0, ring_)));
      vec3 hot = mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.95, 0.74), smoothstep(0.95, 0.1, eye_));
      hot = mix(hot, vec3(1.0, 0.98, 0.86), 0.6 * max(rib, min(1.0, ring_)));
      vec3 brass = mix(finish(vec3(0.62, 0.38, 0.17) * day, vWorld, 1.0, vec4(0.0)), vec3(0.86, 0.46, 0.14), 0.7 * lamp);
      over_(sum, mix(mix(cold, hot, lamp), brass, cap), body_ * mix(0.96, 1.0, lamp));
    } else {
      /* 一支短蜡烛，火是两层：橙的外皮，里头浅黄 */
      float wax = slabOf(q - vec2(0.0, -0.62), vec2(0.17, 0.34)), flame;
      vec2 f = q - vec2(0.0, 0.02);
      f.x *= 1.0 + 0.9 * max(0.0, f.y) / 0.42;
      /* 糊纸的（几乎不透）看不见里头那截蜡烛，只看得见火 */
      float milk = milky ? 0.45 * step(0.1, vNote.x) : 1.0, fire = milky ? 0.75 : 1.0;
      vec3 candle = finish(vec3(0.80, 0.70, 0.55) * day * 1.4, vWorld, 1.0, vec4(0.0));
      over_(sum, mix(candle, rim * 0.95, lamp * 0.8), clamp(wax / px + 0.5, 0.0, 1.0) * milk * mix(0.92, 0.55, lamp));
      /* 没点的时候看得见一截烛芯 */
      over_(sum, vec3(0.16, 0.12, 0.11), clamp(slabOf(q - vec2(0.0, -0.21), vec2(0.022, 0.085)) / px + 0.5, 0.0, 1.0) * (1.0 - lamp) * milk);
      flame = oval(f, vec2(0.25, 0.44));
      over_(sum, vec3(1.0, 0.70, 0.30), clamp(flame / px + 0.5, 0.0, 1.0) * lamp * fire);
      over_(sum, vec3(1.0, 0.97, 0.80), clamp(oval(f + vec2(0.0, 0.10), vec2(0.13, 0.25)) / px + 0.5, 0.0, 1.0) * lamp * fire);
    }
  } else if (kind > 3.5 && lamp > 0.0) {
    /* 温室里点着灯：看过去离灯越近，玻璃上那层暖光越浓。四面的玻璃看进去是同一团 */
    on = lamp;
    vec3 to = vHeart.xyz - cameraPosition;
    float r = length(to + eye * dot(to, -eye)) / (0.85 * vHeart.w), near = exp(-r * r * 1.5);
    over_(sum, mix(vec3(0.98, 0.56, 0.18), vec3(1.0, 0.84, 0.44), near), lamp * (0.12 + 0.38 * near));
  }
  /* 外面那层反光 */
  float cell = vPane.w * 7.0;
  vec4 shine = sheen(p, s, cell, n, eye, vNote.y, 1.0 - (holds ? 0.62 : 0.4) * on);
  over_(sum, shine.rgb, shine.a);
  if (uWet.y > 0.0) over_(sum, mix(uSkyMid, vec3(1.0), 0.45 - 0.3 * uSkyK.w), rainTrail(p) * 0.62);
  if (uSeason.y > 0.0) {
    vec2 ice = frosted(p);
    /* 斜着的顶：雪从檐口往上积，边是一团团的，上半截还露着玻璃 */
    float pile = 0.0;
    if (n.y > 0.35) {
      float room = uSeason.y * 1.15 - (p.y + H.y) / (2.0 * H.y) - 0.16 + 0.24 * (seasonNoise(p * 6.0 + vPane.w) - 0.5) + 0.08 * (seasonNoise(p * 17.0) - 0.5);
      pile = clamp(room * 2.0 * H.y / wide_ + 0.5, 0.0, 1.0) * min(1.0, uSeason.y * 5.0);
    }
    over_(sum, snowInk(), max(max(ice.x * 0.75, ice.y), pile));
  }
  over_(sum, mist.rgb, mist.a * sum.a);
  gl_FragColor = vec4(sum.rgb / max(sum.a, 1e-4), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * sum.a, sum.a);
}
`;
const defines = {
  THING: 1,
  PLACED: 1,
  LAMP_WRAP: "0.25",
  LAMP_MOST: 1,
  CAST_LIFT: "0.02",
  SHADE_FROM: "vWorld",
  SHADOW_LIMIT: "3.0",
};
const once = <V>(make: () => V) => {
  let made: V | undefined;
  return () => (made ??= make());
};
const room = once(() =>
    createSurface({
      name: "things-window",
      vertex,
      parts: roomParts,
      main: tools + roomMain,
      uniforms: { uLampOn: lampOn },
      vertexColors: true,
      defines,
    }),
  ),
  clear = once(() => {
    const m = createSurface({
      name: "things-glass",
      vertex,
      parts: clearParts,
      main: tools + clearMain,
      uniforms: { uLampOn: lampOn },
      vertexColors: true,
      defines: { ...defines, CLEAR: 1 },
    });
    /* 不透明的和水都画完了才轮到它，光晕、萤火虫、雨再往后 */
    m.transparent = true;
    m.depthWrite = false;
    m.premultipliedAlpha = true;
    return m;
  });
/** 两种玻璃，场上有了才造 */
export const glassMaterials = () => ({ room, clear });
