import * as T from "three";
import { finishGlsl } from "../material/glsl-finish";
import { glowGlsl, mistGlsl, skyGlsl } from "../material/glsl-sky";
import { shared, type Uniforms } from "../material/shared";
import type { Stage } from "../stage";

/**
 * 半透明的平色块：炊烟、鱼影、涟漪。不用算影子和高光，只按这一刻的太阳和天光染色，
 * 再走一遍全场共用的调色、雾和远处。
 */
const light = { uSunInk: { value: new T.Color() }, uSkyInk: { value: new T.Color() } };
/** 每帧画之前：把现在的灯换成平色块用的两种颜色 */
export const tintFlat = ({ sun, sky }: Stage) => {
  light.uSunInk.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
  light.uSkyInk.value
    .copy(sky.groundColor)
    .lerp(sky.color, 0.75)
    .multiplyScalar(sky.intensity / Math.PI);
};
export const flatMaterial = (o: {
  name: string;
  vertex: string;
  /** 要给一个 vec4 flatInk()：颜色和有多实 */ parts: string;
  uniforms?: Uniforms;
}) =>
  new T.ShaderMaterial({
    name: o.name,
    uniforms: { ...shared, ...light, ...o.uniforms },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec3 vWorld;\n${o.vertex}`,
    fragmentShader: /* glsl */ `
#include <common>
varying vec3 vWorld;
uniform vec3 uSunInk, uSkyInk;
${mistGlsl}${skyGlsl}${glowGlsl}${finishGlsl}
/* 受光：sun 是晒到几成 */
vec3 lit(vec3 c, float sun) { return c * (uSkyInk + uSunInk * sun); }
${o.parts}
void main() {
  vec4 c = flatInk();
  if (c.a < 0.004) discard;
  gl_FragColor = vec4(c.rgb, 1.0);
  #include <tonemapping_fragment>
  gl_FragColor.rgb = finish(gl_FragColor.rgb, vWorld, 1.0, uMist.x > 0.0 ? mistTo(vWorld) : vec4(0.0));
  gl_FragColor.a = c.a;
  #include <colorspace_fragment>
}
`,
  });
/** 一张从 -1 到 1 的方片，每个实例几组数。返回写数用的 */
export const cards = (
  stage: Stage,
  material: T.ShaderMaterial,
  many: number,
  attrs: Record<string, number>,
  o: { name: string; order: number; shape?: [pos: number[], idx: number[]] },
) => {
  const g = new T.InstancedBufferGeometry(),
    [pos, idx] = o.shape ?? [
      [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
      [0, 1, 2, 0, 2, 3],
    ];
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const data = Object.fromEntries(
    Object.entries(attrs).map(([k, n]) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(many * n), n);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, a);
      return [k, a];
    }),
  );
  g.instanceCount = 0;
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = o.order;
  mesh.name = o.name;
  stage.scene.add(mesh);
  return { mesh, g, data };
};
