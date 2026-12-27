import { PLOT } from "../plot";

/** 这里长不长草：中间那块看地上的颜料是绿的还是土色的，外头看草坡上画过什么 */
export const grassAtGlsl = /* glsl */ `
uniform vec4 uPaintAt;
uniform sampler2D uGround, uPaintMap; // 中间那块地的颜料，草坡上画过什么
float grassAt(vec2 p) {
  vec2 uv = vec2(p.x / ${PLOT.width.toFixed(1)} + 0.5, 0.5 - p.y / ${PLOT.depth.toFixed(1)});
  if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
    vec3 c = textureLod(uGround, uv, 2.0).rgb;
    return smoothstep(0.0, 0.05, c.g - c.r);
  }
  return uPaintAt.y > 0.5 ? step(0.5, textureLod(uPaintMap, p * uPaintAt.x + 0.5, 0.0).r) : 1.0;
}
`;
