import * as T from "three";
import { landGlsl } from "../material/glsl-land";
import { meadowGlsl } from "../material/glsl-meadow";
import { shared } from "../material/shared";
import type { Stage } from "../stage";
import type { Loop } from "./outline";

/**
 * 选中的那一件，沿着它脚边亮一圈虚线。线在屏幕上总是一样粗，跟着坡起伏。
 * 前面那半圈盖在草上，后面那半圈让东西自己挡住，看着才是绕在它脚下，不是贴在它脸上。
 */
const vertex = /* glsl */ `
${meadowGlsl}${landGlsl}
attribute vec4 aAt; // xy 在哪，zw 往外的方向
attribute vec4 aGo; // x 走了几成，y 这一圈多长，z 线的哪一边，w 是 0 就不画（地块外面）
uniform vec4 uMove; // xy 整个挪了多少，z 往外冒多少，w 一个像素在一米外有多宽
uniform float uFlat, uDash;
varying vec2 vGo;
varying float vSide, vPart;
void main() {
  vec2 p = aAt.xy + aAt.zw * uMove.z + uMove.xy;
  float y = uLandWide < 0.5 ? max(landHeight(p), -0.03) : landHeight(p);
  vec3 eye = cameraPosition - vec3(p.x, y, p.y);
  float far = length(eye), steep = max(eye.y / far, 0.22), wide = uMove.w * far * 6.0 / steep;
  p += aAt.zw * aGo.z * wide;
  vSide = aGo.z * wide;
  float n = max(3.0, floor(aGo.y / uDash + 0.5));
  vPart = aGo.y / n;
  vGo = vec2(aGo.x * n, aGo.w);
  vec4 mv = viewMatrix * vec4(p.x, y + 0.03, p.y, 1.0);
  /* 往镜头这边拉近一点再比前后，挡在前面的那几丛草就不算；背着镜头的那半圈少拉一点 */
  float front = max(uFlat, smoothstep(-0.25, 0.3, dot(aAt.zw, normalize(eye.xz + 1e-4))));
  float near = mix(0.05, min(0.24 / steep, 0.75), front);
  mv.xyz *= max(0.05, far - near) / far;
  gl_Position = projectionMatrix * mv;
}
`;
const fragment = /* glsl */ `
uniform vec3 uInk, uEdge;
uniform float uShow, uPixel;
varying vec2 vGo;
varying float vSide, vPart;
void main() {
  float across = max(length(vec2(dFdx(vSide), dFdy(vSide))), 1e-6), s = vGo.x * vPart,
    along = max(length(vec2(dFdx(s), dFdy(s))), 1e-6);
  vec2 q = vec2(max(abs(fract(vGo.x) - 0.5) * vPart - vPart * 0.24, 0.0) / along, vSide / across) / uPixel;
  float d = length(q), px = 1.0 / uPixel;
  float line = 1.0 - smoothstep(1.7 - px, 1.7 + px, d);
  float halo = 1.0 - smoothstep(2.1, 4.4, d);
  float a = max(line, halo * 0.36) * uShow * vGo.y;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(uEdge, uInk, line), a);
  #include <colorspace_fragment>
}
`;
export class Halo {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private u = {
    uMove: { value: new T.Vector4() },
    uInk: { value: new T.Color("#fff3c4") },
    uEdge: { value: new T.Color("#2c4229") },
    uShow: { value: 0 },
    uPixel: { value: 1 },
    uDash: { value: 0.2 },
    uFlat: { value: 0 },
  };
  private goal = 0;
  /** 往外冒的那一下：弹簧 */ private out = 0;
  private speed = 0;
  private mid = new T.Vector3();
  /** 现在圈着谁 */ owner = "";
  constructor(
    private stage: Stage,
    /** 地在不在这底下。伸到地块外面的那一段不画，免得悬在空中 */
    private inside: (x: number, z: number) => boolean,
    /** 亮到几成 */ private bright = 1,
  ) {
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: T.DoubleSide,
        uniforms: { ...shared, ...this.u },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 119;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
    stage.movers.push((dt) => this.tick(dt));
    stage.framing.push(() => this.fit());
  }
  /** 圈住 owner。flat 是它趴在地上（路、水），哪边都挡不住线 */
  show(owner: string, loops: Loop[], flat: boolean) {
    const at: number[] = [],
      go: number[] = [],
      ix: number[] = [];
    this.mid.set(0, 0, 0);
    let n = 0;
    for (const l of loops) {
      const m = l.at.length;
      for (let i = 0; i <= m; i++) {
        const [x, z, nx, nz] = l.at[i % m],
          on = +this.inside(x, z);
        at.push(x, z, nx, nz, x, z, nx, nz);
        go.push(i / m, l.long, -1, on, i / m, l.long, 1, on);
        if (i < m) ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        n += 2;
        this.mid.x += x;
        this.mid.z += z;
      }
    }
    if (!n) return this.hide();
    this.mid.multiplyScalar(2 / n);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array((at.length / 4) * 3), 3));
    g.setAttribute("aAt", new T.Float32BufferAttribute(at, 4));
    g.setAttribute("aGo", new T.Float32BufferAttribute(go, 4));
    g.setIndex(ix);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.u.uFlat.value = +flat;
    this.u.uMove.value.setX(0).setY(0);
    /* 换了一件，从里往外冒出来 */
    if (owner !== this.owner || !this.goal) {
      this.out = -0.07;
      this.speed = 0;
      this.u.uShow.value = 0;
    }
    this.owner = owner;
    this.goal = this.bright;
    this.mesh.visible = true;
    this.stage.requestRender();
  }
  hide() {
    if (!this.goal) return;
    this.goal = 0;
    this.owner = "";
    this.stage.requestRender();
  }
  ink(c: string) {
    this.u.uInk.value.set(c);
  }
  /** 画之前：一个像素有多宽，虚线一节多长 */
  private fit() {
    if (!this.mesh.visible) return;
    const { camera, box, renderer } = this.stage,
      one = (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / box.height,
      want = one * camera.position.distanceTo(this.mid) * 15;
    this.u.uMove.value.w = one;
    /* 镜头远近一点点变，节数不跟着跳 */
    this.u.uDash.value = 1.4 ** Math.round(Math.log(want) / Math.log(1.4));
    this.u.uPixel.value = renderer.getPixelRatio();
  }
  private tick(dt: number) {
    if (!this.mesh.visible) return false;
    const { u, goal } = this,
      k = 1 - Math.exp(-dt * 16);
    this.speed += (-this.out * 380 - this.speed * 24) * dt;
    this.out += this.speed * dt;
    u.uShow.value += (goal - u.uShow.value) * k;
    u.uMove.value.z = this.out;
    if (!goal && u.uShow.value < 0.02) {
      u.uShow.value = 0;
      return (this.mesh.visible = false);
    }
    return (
      Math.abs(goal - u.uShow.value) > 0.004 || Math.abs(this.out) > 2e-4 || Math.abs(this.speed) > 0.004
    );
  }
}
