import { PLOT } from "../plot";

/** 地块的坡：坡上走到哪了、地面有多高。大草地里改从地图上读 */
export const landGlsl = /* glsl */ `
uniform vec4 uLand;
uniform float uLandDepth, uLandWide;

/* 离外沿还有多远，往里为正 */
float landInside(vec2 p) {
  vec2 q = abs(p) - (uLand.xy - uLand.z);
  return uLand.z - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}
/* 坡顶 0，沿口 1 */
float landSlope(vec2 p) {
  return uLandDepth <= 0.0 ? 0.0 : clamp(1.0 - landInside(p) / uLand.w, 0.0, 1.0);
}
/* 草坡收回来时，地块外面的水面跟着往回退：p 这里还有没有。边弯弯曲曲的，不是一段圆弧。不在收就都有 */
bool lakeStays(vec2 p) {
  if (uLandWide > 0.5) return true;
  float turn = atan(p.y, p.x), reach = max(0.0, uMeadowAt.y - 0.13) * (uMeadowAt.z + 9.0);
  return length(p) + 0.34 * sin(turn * 5.0 + 1.0) + 0.2 * sin(turn * 13.0) < reach;
}
float landHeight(vec2 p) {
  if (uLandWide > 0.5) return textureLod(uMeadow, p * uMeadowAt.x + 0.5, 0.0).b * uMeadowAt.y;
  return -uLandDepth * (1.0 - cos(landSlope(p) * 1.5707963));
}
`;

/** 地面换颜料时的前线：一笔一笔地翻过去，每一笔有自己的先后，所以前线是碎的草边，不会晕开 */
export const groundFlowGlsl = /* glsl */ `
uniform sampler2D uGroundOld, uGroundOrder;
uniform vec4 uGroundGo;

float groundOrder(vec2 uv) { return texture2D(uGroundOrder, vec2(uv.x, 1.0 - uv.y)).r; }
float groundHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/* 这一点翻过来几成 */
float groundTurned(vec2 uv) {
  const vec2 size = vec2(${PLOT.width.toFixed(1)}, ${PLOT.depth.toFixed(1)}) / 0.055;
  vec2 q = uv * size, i = floor(q), f = fract(q), at = uv;
  float top = -1.0, h = 0.5;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = i + g, d = g + vec2(groundHash(c), groundHash(c + 5.3)) - f;
    float r = groundHash(c + 9.7), a = (groundHash(c + 2.9) - 0.5) * 1.6 + 1.57;
    d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d * vec2(0.85, 1.9);
    if (dot(d, d) < 0.8 && r > top) { top = r; at = (c + 0.5) / size; h = groundHash(c + 4.1); }
  }
  return smoothstep(0.0, 0.035, uGroundGo.z - groundOrder(at) - (h - 0.5) * uGroundGo.y);
}
vec3 groundNow(vec3 fresh, vec2 uv) {
  return uGroundGo.x >= 1.0 ? fresh : mix(texture2D(uGroundOld, uv).rgb, fresh, groundTurned(uv));
}
`;
