import * as T from "three";
import { PLOT } from "../plot";
import { meadowGlsl } from "./glsl-meadow";
import { shared } from "./shared";

/**
 * 黄昏、清晨的路，全场只有这一个办法。路平躺着正对天，低太阳的金光一照，红的那一份顶到头：
 * 石头、砖、木板、土全成了一片橙，分不出来。颜色先往冷里收一点，留出高低，暖光照上来四样还分得开。
 * 石板、砖、木板在 things.ts 里收，土在下面收。uRim.w 是太阳有多低，0 到 1
 */
export const lowSunGlsl = /* glsl */ `
float lowSun() { return min(1.0, uRim.w); }
vec3 underLowSun(vec3 c) {
  /* 本来就红艳的（砖）再褪一点、暗一点，像晒旧的陶；石头、木头、土够不着这道门槛 */
  float red = smoothstep(0.52, 0.7, (c.r - c.b) / max(c.r, 1e-3)) * lowSun();
  c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(1.12, 1.0, 0.92), 0.78 * red) * (1.0 - 0.2 * red);
  return c * mix(vec3(1.0), vec3(0.72, 0.83, 0.95), lowSun());
}
`;
/**
 * 画在路面上的颜料：车辙、踩深踩浅的一片、砂砾。它不是一层东西，是把底下已经画好的地调深、调浅一点，
 * 所以土的颜色、影子、灯光、早晚都自动跟着，也看得见底下的笔触。不算光，几乎不花钱。
 * 只落在露着的土上，草根底下绿的那一层不染。颜色写的是“乘上几”：1 是不变，最多两倍。积了雪就盖住了，远了慢慢淡掉
 */
let made: T.ShaderMaterial | undefined;
export const roadPaint = () =>
  (made ??= new T.ShaderMaterial({
    name: "road-paint",
    uniforms: {
      uSeason: shared.uSeason,
      uSunWay: shared.uSunWay,
      uRim: shared.uRim,
      uGroundMap: shared.uGroundMap,
      uLandWide: shared.uLandWide,
      uSoilInk: shared.uSoilInk,
      uMeadow: shared.uMeadow,
      uMeadowAt: shared.uMeadowAt,
      uMeadowInk: shared.uMeadowInk,
      uPaintMap: shared.uPaintMap,
      uPaintTuft: shared.uPaintTuft,
      uPuffMap: shared.uPuffMap,
      uPaintAt: shared.uPaintAt,
      uPaintLean: shared.uPaintLean,
    },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.CustomBlending,
    blendSrc: T.DstColorFactor,
    blendDst: T.SrcColorFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: /* glsl */ `
varying vec3 vInk;
varying vec2 vAt;
uniform vec4 uSeason;
uniform vec2 uSunWay;
uniform vec4 uRim;
${lowSunGlsl}void main() {
  /* 矩阵最下面一行藏着别的数，见 things/rack.ts，所以只取 xyz */
  vec3 here = (instanceMatrix * vec4(position, 1.0)).xyz;
  vAt = here.xz;
  vec4 at = viewMatrix * vec4(here, 1.0);
  gl_Position = projectionMatrix * at;
  /*
   * 贴着地，深度要往镜头这边让一点，才不和地面抢。让多少按“算它抬高了三毫米”来，斜着看、离得远都是三毫米：
   * 路上最矮的东西露出六毫米，永远压得住颜料。用 polygonOffset 或者按远近让，几米外的矮砖就被土盖住了
   */
  float far = length(at.xyz), up = abs(dot(at.xyz / far, mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)));
  vec4 near = projectionMatrix * vec4(at.xyz * (1.0 - 0.003 / (max(up, 0.04) * far)), 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w;
  /* 脚边的暗：法线放平了，写的是朝石头外面的方向。只画背着太阳的那半边，朝着太阳的半边没有，不然就成了描边 */
  vec3 way = mat3(instanceMatrix) * normal;
  float side = abs(way.y) < 0.5 ? 1.2 * smoothstep(0.3, -0.55, dot(normalize(way.xz + 1e-5), uSunWay)) : 1.0;
  float shown = side * (1.0 - smoothstep(9.0, 18.0, -at.z)) * (1.0 - smoothstep(0.1, 0.6, uSeason.y));
  /* 法线朝下的是铺满整条路的那层土色：只有它要在低太阳底下收颜色，叠在上面的笔触、石子不再收第二遍 */
  vec3 ink = color * instanceColor;
  if (way.y < -0.5) ink = underLowSun(ink);
  vInk = mix(vec3(1.0), ink, shown);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vInk;
varying vec2 vAt;
uniform sampler2D uGroundMap;
uniform vec3 uSoilInk[3];
uniform float uLandWide;
${meadowGlsl}
void main() {
  /* 这一点露着土没有：大草地问画了什么，地块看那张颜料像土还是像草 */
  float soil;
  if (uLandWide > 0.5) soil = smoothstep(0.12, 0.0, paintAt(vAt).w);
  else {
    vec3 c = texture2D(uGroundMap, vec2(0.5) + vec2(vAt.x, -vAt.y) / vec2(${PLOT.width.toFixed(1)}, ${PLOT.depth.toFixed(1)})).rgb;
    soil = smoothstep(-0.16, -0.02, distance(c, uMeadowInk[0]) - distance(c, uSoilInk[0]));
  }
  gl_FragColor = vec4(mix(vec3(1.0), vInk, soil) * 0.5, 1.0);
}`,
  }));
