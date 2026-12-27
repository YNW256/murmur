import { BANK } from "../water/basin";

/** 最多几处接缝。一条溪水两头各一处 */
export const SEAMS = 8;
const HOLE = (0.004 - BANK).toFixed(4);
/** 水的图怎么读。图里有什么见 shared.ts 的“水”那一组 */
export const poolGlsl = /* glsl */ `
uniform sampler2D uPoolA, uPoolB;
uniform vec4 uPoolAt, uPoolGo;
uniform vec4 uPoolSeams[${SEAMS}];
/* 溪水在草坡上接出去的那段是另一张图，两张在地块边上碰头：过了缝归哪一张。side 1 问的是地块上的这张，-1 是接出去的那张 */
bool pastSeam(vec2 p, float side) {
  for (int i = 0; i < ${SEAMS}; i++) {
    vec4 s = uPoolSeams[i];
    float k = dot(s.zw, s.zw);
    if (k == 0.0) return false;
    vec2 v = p - s.xy;
    if (dot(v, v) * k < 1.0 && dot(v, s.zw) * side > 0.0) return true;
  }
  return false;
}
vec2 poolUv(vec2 p) { return (p - uPoolAt.xy) * uPoolAt.zw; }
/* 网格上只记第几格，换成在地上的位置 */
vec2 poolSpot(vec2 ij) { return uPoolAt.xy + (ij + 0.5) * uPoolGo.y; }
/* 这里归水管：水面，加上岸坡 */
bool poolHole(vec2 p) {
  vec2 q = poolUv(p);
  return all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))) && textureLod(uPoolA, q, 0.0).r > ${HOLE} && !pastSeam(p, 1.0);
}
#ifdef FLOOR
/* 接出去的那段只在地块外面，所以只有草坡的地面要问 */
uniform sampler2D uPastA;
uniform vec4 uPastAt;
bool pastHole(vec2 p) {
  vec2 q = (p - uPastAt.xy) * uPastAt.zw;
  return all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))) && textureLod(uPastA, q, 0.0).r > ${HOLE} && !pastSeam(p, -1.0);
}
#endif
`;
