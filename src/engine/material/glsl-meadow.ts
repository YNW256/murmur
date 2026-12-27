/** 大草地的地图：读出一点的草高、色调、地势，换成颜色。顶点和片元都用 */
export const meadowGlsl = /* glsl */ `
uniform sampler2D uMeadow;
uniform vec4 uMeadowAt, uMeadowLod, uMeadowSize;
uniform vec3 uMeadowInk[3];
uniform vec2 uMeadowMass;
uniform vec3 uPaintLean;
uniform sampler2D uPaintMap, uPaintTuft;
/* 边怎么碎，用的就是云影那张花纹。同一张图只占一个位置：一种材质最多只能查十六张 */
#ifndef PUFF_MAP
#define PUFF_MAP
uniform sampler2D uPuffMap;
#endif
uniform vec4 uPaintAt;

/* r 草高（以 2 为底的对数），g 小块色调，b 地有多高，a 大片色调 */
vec4 meadowAt(vec2 p) {
  vec4 m = textureLod(uMeadow, p * uMeadowAt.x + 0.5, 0.0);
  m.b *= uMeadowAt.y;
  return m;
}
/* 离草坡的前沿还有多远，往里为正。正在铺开、收回的时候前沿有进有出，不是一道整齐的圆。
 * 进出多少只看朝哪个方向，前沿外面才不会漂着一块块的岛 */
float meadowIn(vec2 p) {
  float front = uMeadowAt.y * (uMeadowAt.z + 9.0), far = length(p), d = front - far;
  if (uMeadowAt.y >= 1.0) return d;
  vec2 way = p / max(far, 0.01);
  return d - textureLod(uPuffMap, way * 0.34 + 0.5, 0.0).r * min(2.4, front * 0.18);
}
/* 刚冒出来、快收完的那一小段，整片沉在地块底下：不会有一张光板盖在垂下来的草上 */
float meadowSunk() { return 0.55 * (1.0 - smoothstep(0.05, 0.13, uMeadowAt.y)); }
/* 笔刷画了什么：x 大于 0 是草、小于 0 是泥土，y 高矮，z 深浅，w 大于 0 地面是草色。边界上的碎和中间那块地一样，大块套小块 */
vec4 paintAt(vec2 p) {
  if (uPaintAt.y < 0.5) return vec4(9.0, 0.0, 0.0, 9.0);
  vec4 m = textureLod(uPaintMap, p * uPaintAt.x + 0.5, 0.0);
  float d = m.r * 12.0 - 6.0;
  if (abs(d) < 5.9) d += (textureLod(uPuffMap, p * 0.83, 0.0).r * 2.0 - 1.0) * uPaintAt.z * 1.25;
  /* 画得稀的地方：看这一点的运气够不够，算法和 paint/tufts.ts 里一样 */
  float green = d, s = (m.a * 255.0 - 128.0) / 127.0;
  if (abs(s) > 0.006) {
    vec2 tuft = textureLod(uPaintTuft, p * uPaintAt.w, 0.0).rg;
    float dense = s > 0.0 ? s : 1.0 + s, t = dense < 0.015 ? -6.0 : (dense * 1.22 - 0.03 - tuft.r) * 6.0;
    if (s * d < 0.0) {
      d = s > 0.0 ? max(d, t) : min(d, t);
      /* 脚下的绿比那撮草大一圈，少数几撮没有 */
      green = tuft.g < mix(uPaintLean.z, 1.0, smoothstep(0.75, 1.0, dense)) ? t + 0.75 * smoothstep(0.02, 0.1, dense) : -1.0;
    }
  }
  return vec4(d, (m.gb * 255.0 - 128.0) / 127.0, green);
}
/* 地面朝哪 */
vec3 meadowUp(vec2 p) {
  float e = 0.12;
  return normalize(vec3(
    meadowAt(p - vec2(e, 0.0)).b - meadowAt(p + vec2(e, 0.0)).b,
    2.0 * e,
    meadowAt(p - vec2(0.0, e)).b - meadowAt(p + vec2(0.0, e)).b
  ));
}
/* 已经知道这一点多高时，再取两点就够了 */
vec3 meadowUpFast(vec2 p, float h) {
  float e = 0.16;
  return normalize(vec3(h - meadowAt(p + vec2(e, 0.0)).b, e, h - meadowAt(p + vec2(0.0, e)).b));
}
/* 小块的斑纹离远了就淡下去（近处的分布是凑近看着调的，挤在一起会很花），大片的颜色一直都在 */
float meadowTone(vec4 m, float far, float k) {
  return m.g * k * mix(1.0, uMeadowMass.y, smoothstep(5.0, 21.0, far)) + m.a * uMeadowMass.x;
}
vec3 meadowInk(float t) {
  return mix(uMeadowInk[0], t < 0.0 ? uMeadowInk[1] : uMeadowInk[2], min(1.0, abs(t)));
}
/* 侧着的叶子在远处会细成一根刺：保证它在画面上至少有八成宽 */
vec3 meadowThick(vec3 wide, vec2 at, float far) {
  float l = length(wide), least = 0.82 * smoothstep(2.5, 9.0, far);
  if (l < 1e-5) return wide;
  vec2 v = normalize(at - cameraPosition.xz + 1e-4), r = vec2(-v.y, v.x);
  float c = dot(wide.xz, r) / l;
  wide.xz += r * (c < 0.0 ? -1.0 : 1.0) * max(0.0, least - abs(c)) * l;
  return wide;
}
`;

/** 地面的笔触：一笔一笔的短草痕，太远看不清时几笔并成一笔。只能在片元里用 */
export const strokesGlsl = /* glsl */ `
uniform vec3 uSoilInk[3];
float strokeHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/* 每一笔只有一个颜色，取自它中心那一点，所以大色块的边是碎的，不会晕开 */
vec3 stroke(vec2 p, float cell, float amp) {
  vec2 q = p / cell, i = floor(q), f = fract(q), at = p;
  float top = -1.0, h = 0.5;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = i + g, o = vec2(strokeHash(c), strokeHash(c + 5.3));
    float r = strokeHash(c + 9.7), a = (strokeHash(c + 2.9) - 0.5) * 0.9;
    vec2 d = mat2(cos(a), sin(a), -sin(a), cos(a)) * (g + o - f) * vec2(1.0, 1.5);
    if (dot(d, d) < 0.55 && r > top) { top = r; at = (c + o) * cell; h = strokeHash(c + 4.1); }
  }
  vec4 m = meadowAt(at);
  m.a = meadowAt(at + (vec2(h, strokeHash(at * 7.7)) - 0.5) * 1.5).a;
  vec4 drawn = paintAt(at);
  float grain = (h * 2.0 - 1.0) * amp;
  if (drawn.w < 0.0) {
    float t = m.g * 0.7 + grain;
    return mix(uSoilInk[0], t < 0.0 ? uSoilInk[1] : uSoilInk[2], min(1.0, abs(t))) / uMeadowSize.y;
  }
  float tone = meadowTone(m, 1.0 / gl_FragCoord.w, uMeadowSize.z) + drawn.z * uPaintLean.y;
  return meadowInk(tone + grain) * mix(0.93, 1.05, h);
}
/* p 落在哪一笔上，返回那一笔的中心：前沿一笔一笔地走 */
vec2 strokeSpot(vec2 p, float cell) {
  vec2 q = p / cell, i = floor(q), f = fract(q), at = p;
  float least = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y), o = vec2(strokeHash(c), strokeHash(c + 5.3)), d = c + o - q;
    if (dot(d, d) < least) { least = dot(d, d); at = (c + o) * cell; }
  }
  return at;
}
/* px 是一个像素有多宽。只在一部分像素里算的，要在外面先量好传进来：和隔壁像素比，得大家都在算才行 */
vec3 strokesAt(vec2 p, float px) {
  float level = max(0.0, log2(px * 5.0 / 0.07)), n = floor(level), k = smoothstep(0.25, 0.75, fract(level));
  float amp = uMeadowSize.w + 0.12;
  /* 只有正在换粗细的那一段才要画两遍 */
  vec3 c = vec3(0.0);
  if (k < 1.0) c += stroke(p, 0.07 * exp2(n), amp) * (1.0 - k);
  if (k > 0.0) c += stroke(p, 0.07 * exp2(n + 1.0), amp) * k;
  return c * uMeadowSize.y * 0.98;
}
float strokePx(vec2 p) { return max(length(dFdx(p)), length(dFdy(p))); }
vec3 strokes(vec2 p) { return strokesAt(p, strokePx(p)); }
`;
