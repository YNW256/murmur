import { grassAtGlsl } from "../ground/glsl-grass";
import { LAMPS, lampFadeGlsl } from "../material/glsl-lamp";
import { landGlsl } from "../material/glsl-land";
import { poolGlsl } from "../material/glsl-pool";
import { topsGlsl } from "./tops";

/** 过去几次的雨量记几格 */
export const PAST = 12;

/**
 * 往下掉的东西共用的算法，全在显卡里按时间算，主线程一颗都不碰。
 *
 * 每一颗转着圈用：从高处落到地上，溅开，再换个地方从头来。先定好落在哪，再倒推现在该在半空的哪里，
 * 所以雨丝断在哪，水花就开在哪。活动范围跟着镜头走，分近、中、远三层，近的一层窄，远的一层宽，
 * 画面上从近到远才都有。
 *
 * 出不出现看它的“号数”：雨量涨过号数才有它。号数和出发那一刻的雨量比，所以雨停了，
 * 已经在半空的还会落完；雨刚起时又和眼下的雨量比，不用等它从天上落下来。
 */
export const fallGlsl = /* glsl */ `
attribute vec4 aSeed; // xy 落在哪，z 快慢，w 从第几秒开始
attribute vec2 aRank; // x 号数，y 在哪一层
uniform vec4 uBox[3]; // 三层的活动范围：xy 中心，z 半宽
uniform vec4 uFall;   // x 走了几秒，y 每秒落几米，z 从多高开始，w 一轮几秒
uniform vec4 uLean;   // xy 每落一米往哪偏多少，z 阵风多明显，w 草尖多高
uniform vec4 uWave;   // xy 风向，z 两道草浪隔多远，w 风现在走多快
uniform float uPast[${PAST}]; // 过去的雨量，第一格是现在
uniform vec3 uEra;    // x 隔几秒一格，y 一个像素在一米外有多大，z 有没有水
uniform float uWindWent;
uniform sampler2D uMeadow;
uniform vec4 uMeadowAt;
${grassAtGlsl}${landGlsl}${poolGlsl}${topsGlsl}${lampFadeGlsl}
uniform vec4 uLamps[${LAMPS}], uLampHue[${LAMPS}], uLampK;

const vec4 HIDDEN = vec4(2.0, 2.0, 2.0, 1.0);

float amountAt(float ago) {
  float k = clamp(ago / uEra.x, 0.0, ${(PAST - 1.001).toFixed(3)});
  int i = int(k);
  return max(uPast[0], mix(uPast[i], uPast[i + 1], fract(k)));
}
/* 和草浪是同一阵风：浪头经过的地方密，浪谷里疏；再有一层更慢更宽的，整片地一阵一阵 */
float gustAt(vec2 p, float ago) {
  vec2 dir = uWave.xy;
  float phase = (dot(p, dir) - uWindWent + uWave.w * ago) * 6.2831853 / uWave.z + 0.22 * sin(dot(p, vec2(-dir.y, dir.x)) * 2.1);
  float crest = pow(0.5 + 0.5 * sin(phase), 1.6), slow = 0.5 + 0.5 * sin(phase * 0.19 + 1.1);
  return crest * 0.62 + slow * 0.38;
}

struct Drop {
  vec2 at;     // 落在地上的哪里
  float land;  // 落到多高
  float kind;  // 0 草，1 硬的和泥地，2 水，3 树冠，-1 掉到地块外面去了
  float fallen; // 已经落了多少米
  float deep;  // 一共要落多少米
  float speed;
  float age;
  float luck;  // 这一轮的运气
  float show;  // 露出几成
  float gust;
};
/* 落在哪、有多高、是什么 */
void landing(inout Drop d) {
  vec2 p = d.at;
  float solid = topOf(uTops, p), ground = landHeight(p);
  d.kind = 0.0;
  if (uLandWide < 0.5 && landInside(p) < 0.0) {
    d.kind = -1.0;
    ground = -2.6;
  } else if (uEra.z > 0.5) {
    vec2 q = poolUv(p);
    if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
      vec4 pool = textureLod(uPoolA, q, 0.0);
      if (pool.r > 0.012) { ground = pool.a; d.kind = 2.0; }
    }
  }
  d.land = ground;
  if (solid > ground - 0.05) { d.land = solid; d.kind = 1.0; }
  else if (d.kind == 0.0) {
    float green = grassAt(p);
    if (green > 0.5) d.land += uLean.w; else d.kind = 1.0;
  }
  /* 十滴里有七滴半被树冠接住 */
  float crown = d.luck < 0.75 ? topOf(uCrowns, p) : -99.0;
  if (crown > d.land + 0.08) { d.land = crown - 0.05; d.kind = 3.0; }
}
/* 第 aSeed 颗现在怎么样了 */
Drop fall(float hurry) {
  Drop d;
  d.speed = uFall.y * mix(1.0 - hurry, 1.0 + hurry, aSeed.z);
  float turn = uFall.x / uFall.w + aSeed.w, n = floor(turn);
  d.age = (turn - n) * uFall.w;
  d.luck = fract(aSeed.z * 7.31 + n * 0.6180340);
  /* 每一轮换个地方；走出范围的从另一边进来 */
  vec4 B = uBox[int(aRank.y)];
  vec2 q = mod((fract(aSeed.xy + n * vec2(0.7548777, 0.5698403)) * 2.0 - 1.0) * B.z - B.xy + B.z, 2.0 * B.z) - B.z;
  d.at = B.xy + q;
  float rim = clamp((B.z - max(abs(q.x), abs(q.y))) / (0.22 * B.z), 0.0, 1.0);
  d.gust = gustAt(d.at, d.age);
  float amount = amountAt(d.age) * mix(1.0, 0.4 + 1.25 * d.gust, uLean.z);
  d.show = rim * smoothstep(aRank.x, aRank.x + 0.05, amount);
  if (d.show <= 0.0) return d;
  landing(d);
  float base = uLandWide > 0.5 ? landHeight(d.at) : 0.0;
  d.deep = base + uFall.z - d.land;
  d.fallen = d.speed * d.age;
  return d;
}
/* 灯照得到的雨雪会亮：rgb 是被照成什么颜色，a 是照到几成 */
vec4 lampOn(vec3 p) {
  vec3 sum = vec3(0.0);
  if (uLampK.x <= 0.0) return vec4(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 L = uLamps[i];
    if (L.w <= 0.0) break;
    float x = distance(L.xyz, p) / L.w;
    if (x < 1.0) sum += lampHue(uLampHue[i].rgb, x, uLampK.z) * lampFade(x) * uLampHue[i].w;
  }
  float most = max(sum.r, max(sum.g, sum.b));
  return vec4(mix(vec3(1.0), sum / max(most, 1e-3), 0.55), min(1.0, most * uLampK.x * 1.1));
}
`;
