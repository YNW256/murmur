/** 漂着的东西读波：这里的水面比平时高多少米。波的图见 water/swell.ts。没有波就是 0 */
export const bobGlsl = /* glsl */ `
uniform sampler2D uSwell;
uniform vec4 uSwellAt; // xy 图的中心，z 每米几张，w 有没有波
float bobAt(vec2 p) {
  if (uSwellAt.w <= 0.0) return 0.0;
  vec2 q = (p - uSwellAt.xy) * uSwellAt.z + 0.5;
  return all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))) ? textureLod(uSwell, q, 0.0).x * 0.026 : 0.0;
}
`;
