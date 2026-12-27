import * as T from "three";
import { shared } from "../material/shared";
import type { Stage } from "../stage";
import type { Things } from "../things/things";
import { offscreen } from "../offscreen";

/** 只给倒影看的那一层：主镜头看不见 */
const LAYER = 3,
  /** 图是画面的几成大。水里的影子本来就是几块软软的颜色，粗一点正好。
      白天反正要化成几块软的，用小的那张；夜里像镜子，用大的 */ SHARE = 0.3,
  SOFT = 0.17,
  WIDER = 1.16,
  UP = new T.Vector3(0, 1, 0),
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** 着色器里叫这几个名字 */
export const mirrorUniforms = {
  uMirror: { value: null as T.Texture | null },
  /** 世界里的一点落在图上哪里 */ uMirrorVP: { value: new T.Matrix4() },
  /** x 有没有图，y 照着多高的水面画的 */ uMirrorK: { value: new T.Vector2() },
};

/**
 * 倒影。把镜头翻到水面底下，对着同一批摆件再画一遍：小图、远处那一级网格、本来的材质，
 * 所以树变了颜色、窗户亮了灯，水里自己就跟着变。草太多，不画，水面着色器自己描一条（look.ts）。
 */
export class Mirror {
  private map?: T.WebGLRenderTarget;
  private cam = new T.PerspectiveCamera();
  /** 和 cam 站在一处，只用来挑哪些要画 */ private sight = new T.PerspectiveCamera();
  private group?: T.Group;
  private high?: number;
  private at = -1e9;
  private plane = new T.Plane();
  private clip = new T.Vector4();
  private q = new T.Vector4();
  /** 上一帧的镜头和场面，和已经歇了几帧 */ private key = "";
  private rests = 0;
  /** 歇着的时候镜头动过，下次要重新挑哪些要画 */ private stale = false;
  /** 图的长宽是平常的几倍；镜头停着时隔几帧画一次（动着的时候少隔一帧）。随时能改 */ sharp = 1;
  pace = 2;
  /** 正换着景：再多歇几帧。镜头、草、摆件都在动，每帧重画一遍倒影，正好把那两秒压得最重 */ rest = 0;
  /** 除了摆件，还有谁要映在水里（球） */ readonly more: T.Object3D[] = [];
  constructor(
    private stage: Stage,
    private things: Things,
  ) {
    for (const l of [stage.sun, stage.sky]) l.layers.enable(LAYER);
  }
  /** 收掉。场上没水、不要倒影的时候一点也不占 */
  drop() {
    this.map?.dispose();
    this.map = undefined;
    this.high = undefined;
    this.group?.removeFromParent();
    this.group = undefined;
    this.key = "";
    mirrorUniforms.uMirrorK.value.set(0, 0);
    mirrorUniforms.uMirror.value = null;
  }
  /** 画一遍。level 是镜头正看着的那片水有多高，far 是它离镜头多远，soft 是映出来反正要糊 */
  frame(level: number, far: number, soft: boolean) {
    const { stage, cam } = this,
      { renderer: r, scene, camera: eye, canvas } = stage,
      now = performance.now(),
      /* 从一片水看到另一片，高低慢慢换过去，倒影不会跳 */
      k = this.high === undefined ? 1 : 1 - Math.exp(-Math.min(0.1, (now - this.at) / 1000) * 9);
    this.at = now;
    /* 镜头这一帧挪到了哪，要等主画面画的时候才算；倒影画在它前头，自己先算好，不然慢一帧 */
    eye.updateMatrixWorld();
    this.high = (this.high ?? level) + (level - (this.high ?? level)) * k;
    if (Math.abs(this.high - level) < 1e-4) this.high = level;
    const y = this.high,
      e = eye.matrixWorld.elements;
    if (e[13] <= y + 0.02) return mirrorUniforms.uMirrorK.value.set(0, y);
    /* 镜头没动、东西没换：只是叶子在风里晃，隔一帧画一次，水里看不出来。
       图钉在世界里，镜头动了还用上一张，倒影也只是差一点点 */
    const key = [...e, eye.aspect, y, this.things.changes, this.things.looks, canvas.width, soft].join(),
      same = key === this.key;
    this.key = key;
    this.stale ||= !same;
    if (this.map && ++this.rests < (same ? this.pace : this.pace - 1) + this.rest) return;
    this.rests = 0;
    const share = (soft ? SOFT : SHARE) * this.sharp;
    this.size(Math.ceil(canvas.width * share), Math.ceil(canvas.height * share));
    /* 镜头翻到水面底下，朝上看 */
    const at = new T.Vector3(e[12], 2 * y - e[13], e[14]),
      to = new T.Vector3(-e[8], e[9], -e[10]).add(at);
    cam.up.set(e[4], -e[5], e[6]);
    cam.position.copy(at);
    cam.lookAt(to);
    cam.updateMatrixWorld(true);
    cam.near = eye.near;
    cam.far = eye.far;
    /* 比画面多看一圈：水纹把影子往外掰的时候，边上才有东西可取 */
    cam.projectionMatrix.copy(eye.projectionMatrix);
    cam.projectionMatrix.elements[0] /= WIDER;
    cam.projectionMatrix.elements[5] /= WIDER;
    mirrorUniforms.uMirrorVP.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);
    this.cut(y - 0.012);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    if (this.stale || !this.group?.parent) {
      this.stale = false;
      /* 草坡上的小东西、水那边太远的树，映在水里也看不清，不画 */
      const wide = shared.uMeadowAt.value.y > 0.5,
        { sight } = this;
      sight.copy(cam, false);
      sight.fov = eye.fov * WIDER;
      sight.aspect = eye.aspect;
      sight.near = eye.near;
      sight.far = wide ? far + 9 : eye.far;
      sight.updateProjectionMatrix();
      const { group } = this.things.shade("mirror", sight, 2, wide ? 0.2 : 0.025, true);
      if (group !== this.group) this.group?.removeFromParent();
      scene.add((this.group = group));
    }
    const group = this.group!;
    for (const m of [...group.children, ...this.more]) {
      if (m.parent === group) m.layers.set(LAYER);
      else m.layers.enable(LAYER);
    }
    cam.layers.set(LAYER);

    const { background } = scene,
      { shadow } = stage.sun,
      late = shadow.needsUpdate,
      { x: w, y: h } = shared.uSkyRes.value;
    /* 投影不能在这里重画：它会照着这一层挑东西，草和花的影子就没了 */
    shadow.needsUpdate = false;
    scene.background = null;
    shared.uSkyRes.value.set(this.map!.width, this.map!.height);
    offscreen(r, (onto) => {
      onto(this.map!);
      r.render(scene, cam);
    });
    shared.uSkyRes.value.set(w, h);
    scene.background = background;
    shadow.needsUpdate = late;
    mirrorUniforms.uMirrorK.value.set(1, y);
  }
  /** 水面以下的不画：把近处那个裁切面换成水面 */
  private cut(y: number) {
    const { cam, plane, clip, q } = this,
      p = cam.projectionMatrix.elements;
    plane.setFromNormalAndCoplanarPoint(UP, new T.Vector3(0, y, 0)).applyMatrix4(cam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1;
    p[14] = clip.w;
  }
  private size(w: number, h: number) {
    w = clamp(w, 64, 1024);
    h = clamp(h, 64, 1024);
    if (this.map?.width === w && this.map.height === h) return;
    this.map?.dispose();
    const map = (this.map = new T.WebGLRenderTarget(w, h, {
      samples: 4,
      colorSpace: T.SRGBColorSpace,
      /* 取粗一级的，影子就化成一块块颜色 */
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    }));
    /* 和 after.ts 一样：告诉 three 把它当屏幕看，着色器就不用另编一套；图里存的就是屏幕上的颜色 */
    map.texture.internalFormat = "RGBA8";
    (map as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    mirrorUniforms.uMirror.value = map.texture;
  }
}
