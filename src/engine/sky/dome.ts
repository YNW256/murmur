import * as T from "three";
import { mistGlsl, skyGlsl } from "../material/glsl-sky";
import { shared } from "../material/shared";

/** 天空：底色由 skyColour 给，这里再往上加太阳月亮。星星、云另外画在它前面，见 stars.ts、clouds.ts */
const fragment = /* glsl */ `
#define ARCH_BAKED
varying vec2 vP;
varying vec3 vArch;
uniform mat4 uBack; // 从屏幕回到世界
${mistGlsl}${skyGlsl}

float h2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/* 太阳、月亮：一个平平的圆，月亮缺一块。返回盖住几成 */
float orb(vec3 d) {
  float night = step(0.5, uSkyK.w), R = mix(0.021, 0.02, night);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uSkyOrb.xyz)), up = cross(uSkyOrb.xyz, right);
  vec2 z = vec2(dot(d, right), dot(d, up));
  float aa = fwidth(z.x) * 1.2, disc = dot(d, uSkyOrb.xyz) > 0.0 ? smoothstep(R + aa, R - aa, length(z)) : 0.0;
  float bite = smoothstep(R * 0.94 - aa, R * 0.94 + aa, length(z - vec2(0.42, 0.3) * R));
  return disc * mix(1.0, bite, night);
}
void main() {
  vec4 q = uBack * vec4(vP, 1.0, 1.0);
  vec3 d = normalize(q.xyz / q.w - cameraPosition), c = skyColour(gl_FragCoord.xy, d);
  if (uSkyOrb.w > 0.0) {
    vec3 ink = mix(mix(uSkyOrbInk, vec3(1.0, 0.98, 0.86), 0.72), vec3(1.0, 0.94, 0.78), step(0.5, uSkyK.w));
    c = mix(c, ink, orb(d) * smoothstep(0.0, 0.35, uSkyOrb.w));
  }
  /* 撒一点点噪点，渐变才不会一条一条的 */
  c += (h2(gl_FragCoord.xy * 0.731) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;
/* 围着太阳的那个拱是大块的、慢慢变的：画面切成几十格，只在格子角上算，中间连过去 */
const vertex = /* glsl */ `
varying vec2 vP;
varying vec3 vArch;
uniform mat4 uBack;
${mistGlsl}${skyGlsl}
void main() {
  vP = position.xy;
  vArch = vec3(0.0);
  if (uArch.w > 0.0) {
    vec4 q = uBack * vec4(vP, 1.0, 1.0);
    vArch = archAt(clamp(0.5 + vP.y * uSkySpan + uSkyK.x, 0.0, 1.0), normalize(q.xyz / q.w - cameraPosition));
  }
  gl_Position = vec4(vP, 1.0, 1.0);
}
`;
export const buildDome = () => {
  const own = {
      uBack: { value: new T.Matrix4() },
    },
    mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2, 72, 44),
      new T.ShaderMaterial({
        name: "sky",
        depthWrite: false,
        toneMapped: false,
        uniforms: { ...shared, ...own },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
  mesh.frustumCulled = false;
  /* 最后画，被草挡住的地方就不用算了 */
  mesh.renderOrder = 90;
  mesh.visible = false;
  return { mesh, u: own };
};
