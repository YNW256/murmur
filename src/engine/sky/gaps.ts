import * as T from "three";
import { offscreen, screenQuad } from "../offscreen";
import { GAP_CELLS, gapMap } from "../material/things";
import type { Program, Stage } from "../stage";

/** 图多少像素。一格十二个：一格是一个洞的地盘，再大的树从中间往外也就三四十格 */
const PX = 1024;
/**
 * 树冠漏光的洞，先画成一张图。
 * 投影里每一层叶子的每一个像素都要问“这里是不是洞”，从前是当场掷二十几次骰子，一片林子的影子一半时间花在这上面。
 * 洞在哪只跟骰子有关，所以画一次就够：每一点存“漏到几成时这里开始是洞”，用的时候比一下大小，漏多漏少、光斑大小照样随时能调。
 *   r 大的那层洞，g 小的那层，b 叶子一窝一窝的疏密。三样各用各的格子
 */
const fragmentShader = /* glsl */ `
varying vec2 vAt;
vec3 gapDice(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
float gapDrift(vec2 p) {
  vec2 i = floor(p), f = fract(p), k = f * f * (3.0 - 2.0 * f);
  return mix(mix(gapDice(i).x, gapDice(i + vec2(1.0, 0.0)).x, k.x), mix(gapDice(i + vec2(0.0, 1.0)).x, gapDice(i + 1.0).x, k.x), k.y);
}
/* 一格一个圆洞，骰子点数小的先开，开得越久越大，从半径两成长到六成。返回这一点漏到几成时被哪个洞盖住 */
float gapFrom(vec2 q, float salt) {
  vec2 i = floor(q), f = fract(q);
  float least = 2.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec3 h = gapDice(i + g + salt);
    float s = (0.62 - length(g + 0.1 + h.xy * 0.8 - f)) / 0.42;
    if (s > 0.0) least = min(least, h.z / min(1.0, s * s));
  }
  return least;
}
void main() { gl_FragColor = vec4(vec3(gapFrom(vAt, 17.0), gapFrom(vAt, 53.0), gapDrift(vAt + 31.0)) / 1.25, 1.0); }
`;
const sheet = new T.WebGLRenderTarget(PX, PX, {
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
  }),
  eye = new T.Camera();
let quad: T.Mesh<T.BufferGeometry, T.Material> | undefined;
const board = () =>
  (quad ??= screenQuad(
    new T.ShaderMaterial({
      name: "crown-gaps",
      vertexShader: `varying vec2 vAt; void main() { vAt = position.xy * ${(GAP_CELLS / 2).toFixed(1)}; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  ));
/** 画在那张图上做一件事 */
const onSheet = <V>(r: T.WebGLRenderer, act: () => V) =>
  offscreen(r, (onto) => {
    onto(sheet);
    return act();
  });
/** 它的着色器。没编过就交给显卡编，不等 */
export const brewGaps = (stage: Stage): Program =>
  onSheet(stage.renderer, () => stage.programFor(board().material, board(), eye, board()));
export const bakeGaps = (r: T.WebGLRenderer) => {
  onSheet(r, () => r.render(board(), eye));
  gapMap.value = sheet.texture;
};
