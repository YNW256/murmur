/** 最后一步：调色、起雾、远处化进天里。c 是色调映射之后的颜色，open 是太阳照到几成 */
export const finishGlsl = /* glsl */ `
uniform vec2 uGrade;
uniform vec4 uMood, uMoodDark, uHaze;
uniform vec3 uMoodBright;
uniform float uShadeCool;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

/* 暗部和亮部各乘一个颜色，再调对比和鲜艳 */
vec3 moodGrade(vec3 c, float open) {
  /* 灯照到的地方是另一个世界：不再往蓝里调，暖黄和夜色才对得起来 */
#if defined(PLACED) && !defined(UNLIT)
  float lamp = lampWon;
#else
  const float lamp = 0.0;
#endif
  c *= mix(vec3(1.0), vec3(0.84, 0.99, 1.2), (1.0 - open) * uShadeCool * (1.0 - lamp));
  float dark = 1.0 - smoothstep(0.02, 0.42, dot(c, LUMA));
  c *= mix(mix(uMoodBright, uMoodDark.rgb, dark), vec3(1.06, 0.985, 0.88), lamp);
  c = c * (1.0 - uMoodDark.w) + uMoodDark.w * vec3(0.9, 0.95, 1.0);
  /* 没调对比就不用开方。正午（开关是 1）照旧算，那一刻的画面一个像素都不能动 */
  if (uMood.z != 1.0 || uMood.x < 1.5) c = pow(max(c, 0.0) / 0.3, vec3(uMood.z)) * 0.3;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, 1e-3);
  return clamp(mix(vec3(dot(c, LUMA)), c, uMood.y + uMood.w * (1.0 - sat)), 0.0, 1.0);
}
vec3 finish(vec3 c, vec3 world, float open, vec4 mist) {
  c = mix(vec3(dot(c, LUMA)), c, uGrade.x);
  c = clamp((c - 0.18) * uGrade.y + 0.18, 0.0, 1.0);
  if (uMood.x > 0.5) c = moodGrade(c, open);
#if defined(PLACED) && !defined(UNLIT)
  mist.rgb += lampHere * uLampK.y;
#endif
#ifdef UNLIT
  if (mist.a > 0.0) c = mix(c, mist.rgb, mist.a);
#else
  if (mist.a > 0.0) c = mix(c, mist.rgb + vec3(1.0, 0.8, 0.36) * flyGlow(world.xz) * uMistGo.w, mist.a);
#endif
  if (uHaze.w > 0.0) {
    float far = smoothstep(uHaze.x, uHaze.y, 1.0 / gl_FragCoord.w);
    float out_ = length(world.xz) / uHaze.z;
    far = max(far, smoothstep(0.84, 0.985, out_));
    /* 天色聚拢以后，背着太阳那边的天是灰蓝的：最远那一圈地还晒得发黄，早一点化进去。近处不动 */
    if (uArch.w > 0.0 && out_ > 0.5) {
      vec2 v = world.xz - cameraPosition.xz;
      float away = smoothstep(0.35, -0.35, dot(v, uAfterWay.xy) * inversesqrt(dot(v, v) + 1e-3));
      far = max(far, 0.9 * uArch.w * away * smoothstep(0.5, 0.84, out_) * smoothstep(6.0, 18.0, 1.0 / gl_FragCoord.w));
    }
    if (far > 0.002) c = mix(c, skyColour(gl_FragCoord.xy, world - cameraPosition), uHaze.w * far);
  }
  return c;
}
`;
