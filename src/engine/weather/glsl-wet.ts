/**
 * 淋湿。只改这一点本来的颜色，光照照旧：草和叶子深一点、鲜一点；泥土、石头、木头吃水更明显。
 * 湿了首先是颜色变深。亮的只有两处：棱上的浅边，和瓦那样的弧面上细细一道，一片瓦归一片瓦，见 wetGlint。
 * uWet.x 是 0 时，颜色原样出去。
 */
export const wetGlsl = /* glsl */ `
uniform vec4 uWet; // x 多湿，y 正在下多大的雨，z 走了几秒，w 薄水映出来多亮
#ifdef SOLID
/* 这一点该亮几成，由材质自己说 */
float wetGlint();
#endif
/* c 是颜色，at 是在哪，up 是朝上几成。火苗的 up 是 -1，不沾水 */
vec3 wetInk(vec3 c, vec3 at, float up) {
  if (up < -0.999) return c;
  float green = smoothstep(0.0, 0.06, c.g - c.r);
#ifdef SOLID
  vec3 soaked = c * mix(vec3(0.5, 0.53, 0.6), vec3(0.72, 0.84, 0.82), green);
#else
  vec3 soaked = c * mix(vec3(0.6, 0.62, 0.67), vec3(0.76, 0.87, 0.84), green);
#endif
  soaked = max(vec3(0.0), mix(vec3(dot(soaked, vec3(0.2126, 0.7152, 0.0722))), soaked, 1.1));
  c = mix(c, soaked, uWet.x);
#ifdef SOLID
  /* 平躺的面斜着看才映一点天，整面一样，不留斑 */
  float slant = 1.0 - clamp(normalize(cameraPosition - at).y, 0.0, 1.0), film = 0.24 * slant * slant * smoothstep(0.88, 0.98, up);
  c = mix(c, vec3(0.68, 0.8, 0.86), uWet.x * uWet.w * (1.0 - green) * max(film, wetGlint() * smoothstep(-0.1, 0.35, up)));
#endif
  return c;
}
`;

/** 雨点在水面上打出来的圈：每一格隔一会儿换个地方冒一圈，慢慢张开、变细、没掉。返回 x 圈上多亮，yz 水面往哪歪（倒影跟着被掰一下）。要放在 poolHash 后面 */
export const ringsGlsl = /* glsl */ `
vec3 rainRings(vec2 p, float px) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 0.19 : 0.3;
    vec2 q = p / cell + float(k) * 17.3, i = floor(q);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y);
      float t = uWet.z / mix(0.75, 1.25, poolHash(c + 2.3)) + poolHash(c + 4.1), age = fract(t);
      vec2 a = c + floor(t) * vec2(0.71, 0.37);
      if (poolHash(a + 6.1) > uWet.y * 0.8) continue;
      vec2 v = (q - c - 0.5 - (vec2(poolHash(a), poolHash(a + 5.3)) - 0.5) * 0.7) * cell;
      float d = length(v);
      float open = 1.0 - (1.0 - age) * (1.0 - age), R = cell * mix(0.34, 0.62, poolHash(a + 1.9)), w = 0.0068 * (1.0 - age) + 0.0012;
      if (d > R * open + w * 1.6 + px + 0.04) continue;
      /* 一边粗一边细，不是一圈等宽的白线。圈这么小，断开了只剩几个小弯，所以一直是整圈，到头细没了 */
      float thick = w * (0.95 + 0.4 * sin(atan(v.y, v.x) + poolHash(a + 3.7) * 40.0));
      float ring = smoothstep(thick + px, max(0.0, thick - px), abs(d - R * open));
      /* 里头跟着一圈小的 */
      if (k > 0 && open > 0.36) ring = max(ring, 0.7 * smoothstep(thick + px, max(0.0, thick - px), abs(d - R * 0.6 * (open - 0.35))));
      float left = smoothstep(1.0, 0.45, age), off = (d - R * open) / 0.02;
      sum.x = max(sum.x, ring * min(1.0, w / px) * left);
      if (abs(off) < 2.0) sum.yz += v / max(d, 1e-3) * off * exp(-off * off) * left;
    }
  }
  return sum;
}
`;
