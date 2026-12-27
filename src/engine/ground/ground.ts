import * as T from "three";
import type { GroundSet } from "../params";
import { PLOT, PLOT_WINDOW } from "../plot";
import type { Stage } from "../stage";
import { createPlotGround } from "../material/earth";
import { groundFlowGlsl } from "../material/glsl-land";
import { DRAWN, shared } from "../material/shared";
import { bakeMap, type MapJob } from "../meadow/terrain";
import { createCover, type Cover } from "../paint/cover";
import { FINE, paintGround, patchGround, type Rect } from "./paint";
import type { WorkerDone, WorkerJob } from "./worker";
import { offscreen, screenQuad } from "../offscreen";

/** 先后图：哪一块先变、哪一块后变（0 最先，1 最后）。草和地面看同一张，所以前线是齐的 */
export type Order = Float32Array;
export const ORDER = { w: 96, h: 64 };
export const orderAt = (o: Order, x: number, z: number) => {
  const { w, h } = ORDER,
    u = Math.min(w - 1.001, Math.max(0, (x / PLOT.width + 0.5) * w - 0.5)),
    v = Math.min(h - 1.001, Math.max(0, (z / PLOT.depth + 0.5) * h - 0.5)),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * w + i;
  return (o[k] * (1 - a) + o[k + 1] * a) * (1 - b) + (o[k + w] * (1 - a) + o[k + w + 1] * a) * b;
};
/** 中间那块地面：颜料在后台画，画好后按先后图从旧的翻成新的。翻到一半又改，就从眼前这一刻接着翻 */
export class Ground {
  readonly mesh: T.Mesh;
  private canvas = document.createElement("canvas");
  private texture = new T.CanvasTexture(this.canvas);
  private worker?: Worker;
  private last = 0;
  private painting = false;
  private next?: { surface: GroundSet; cover: Cover; done: (image: ImageBitmap) => void };
  private waits = new Map<number, (done: WorkerDone) => void>();
  private a = target();
  private b = target();
  private order = new T.DataTexture(
    new Float32Array(ORDER.w * ORDER.h),
    ORDER.w,
    ORDER.h,
    T.RedFormat,
    T.FloatType,
  );
  private span: [number, number] = [0, 1];
  private world = new T.Scene();
  private copy = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    blending: T.NoBlending,
    toneMapped: false,
    uniforms: {
      uGroundOld: shared.uGroundOld,
      uGroundOrder: shared.uGroundOrder,
      uGroundGo: shared.uGroundGo,
      uNew: { value: this.texture },
      uBlank: { value: new T.Vector4() },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uNew; uniform vec4 uBlank;
${groundFlowGlsl}
void main() { gl_FragColor = vec4(uBlank.w > 0.5 ? uBlank.rgb : groundNow(texture2D(uNew, vUv).rgb, vUv), 1.0); }`,
  });
  private eye = new T.Camera();

  constructor(private stage: Stage) {
    /* 开不了后台线程，就在前台画 */
    this.worker = window.painter;
    if (this.worker) {
      this.worker.onmessage = (e: MessageEvent<WorkerDone>) => {
        const f = this.waits.get(e.data.id);
        this.waits.delete(e.data.id);
        f?.(e.data);
      };
      this.worker.onerror = () => {
        this.worker = undefined;
      };
    }
    /* 还没画就先别传：显卡里的大小头一次传就定死了，开场时画布还是空的一小块 */
    this.texture.version = 0;
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, stage.renderer.capabilities.getMaxAnisotropy());
    this.order.minFilter = this.order.magFilter = stage.renderer.extensions.has("OES_texture_float_linear")
      ? T.LinearFilter
      : T.NearestFilter;
    shared.uGroundOrder.value = this.order;
    shared.uGroundMap.value = this.texture;
    this.world.add(screenQuad(this.copy));
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(PLOT.width, PLOT.depth).rotateX(-Math.PI / 2),
      createPlotGround(this.texture),
    );
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = DRAWN.ground;
    stage.scene.add(this.mesh);
    stage.early.push(() => stage.brew(this.world, this.eye, this.b));
  }
  /** 地面的颜料那张图：侧面接着它往下画 */
  get paints(): T.Texture {
    return this.texture;
  }
  /** 后台正在画一整张 */
  get repainting() {
    return this.painting;
  }
  /** 后台还有没画完的 */
  get waiting() {
    return this.waits.size > 0;
  }
  get threaded() {
    return !!this.worker;
  }
  private ask(
    m:
      | { kind: "map"; job: MapJob }
      | { kind: "paint"; surface: GroundSet; cover: Cover }
      | { kind: "patch"; surface: GroundSet; cover: Cover; rect: Rect },
    done: (d: WorkerDone) => void,
  ) {
    const id = ++this.last;
    this.waits.set(id, done);
    this.worker!.postMessage({ id, ...m } satisfies WorkerJob);
  }
  /** 后台画一张。正忙就只记住最新的那一张 */
  paint(surface: GroundSet, cover: Cover, done: (image: ImageBitmap) => void) {
    if (this.painting) {
      this.next = { surface, cover, done };
      return;
    }
    this.painting = true;
    this.ask({ kind: "paint", surface, cover }, (d) => {
      this.painting = false;
      const n = this.next;
      this.next = undefined;
      if (n) this.paint(n.surface, n.cover, n.done);
      if (d.kind === "paint") done(d.image);
    });
  }
  /** 大草地的地图，也在后台算 */
  bake(job: MapJob, done: (map: Uint16Array) => void) {
    if (!this.worker) done(bakeMap(job));
    else this.ask({ kind: "map", job }, (d) => d.kind === "map" && done(d.data));
  }
  /** 当场画，会卡一下 */
  paintNow(surface: GroundSet, cover: Cover) {
    this.fresh();
    paintGround(this.canvas, surface, createCover(surface, cover), PLOT_WINDOW);
    this.texture.needsUpdate = true;
  }
  private fresh() {
    this.round++;
    this.more = undefined;
  }
  /** 换上后台画好的 */
  put(image: ImageBitmap) {
    this.fresh();
    this.canvas.width = image.width;
    this.canvas.height = image.height;
    this.canvas.getContext("2d")!.drawImage(image, 0, 0);
    image.close();
    this.texture.needsUpdate = true;
  }
  /** 把眼前的地面（可能正翻到一半）存成“旧的”。给了 blank 就存成一整片这个颜色 */
  keep(blank?: T.Color) {
    clearTimeout(this.leaving);
    this.leaving = 0;
    const { renderer: r } = this.stage;
    this.copy.uniforms.uBlank.value.set(blank?.r ?? 0, blank?.g ?? 0, blank?.b ?? 0, blank ? 1 : 0);
    offscreen(r, (onto) => {
      onto(this.b);
      r.render(this.world, this.eye);
    });
    [this.a, this.b] = [this.b, this.a];
    shared.uGroundOld.value = this.a.texture;
  }
  /** 准备翻：order 是谁先谁后，width 是每一笔先后差多少，前线从 span[0] 推到 span[1] */
  flow(order: Order | undefined, width: number, span: [number, number]) {
    this.stroke = undefined;
    shared.uGroundOrder.value = this.order;
    const px = this.order.image.data as Float32Array;
    if (order) px.set(order);
    else px.fill(0);
    this.order.needsUpdate = true;
    this.span = span;
    shared.uGroundGo.value.set(0, width, span[0], 0);
  }
  private leaving = 0;
  /** 翻完了，“旧的”那两张大图一会儿就还给显卡：平时用不着，占四十兆。再要翻的时候 keep 自己会重新开 */
  private rest() {
    shared.uGroundGo.value.x = 1;
    this.leaving ||= window.setTimeout(() => {
      this.leaving = 0;
      if (shared.uGroundGo.value.x < 1 || this.stroke) return;
      this.a.dispose();
      this.b.dispose();
    }, 6000);
  }
  /** 翻到第几成 */
  at(t: number) {
    if (this.stroke) return;
    const g = shared.uGroundGo.value;
    g.x = 0;
    if (t >= 1) this.rest();
    g.z = this.span[0] + (this.span[1] - this.span[0]) * t;
  }

  /* ---------- 笔刷：笔到哪，哪里才翻 ---------- */
  /** 每一格什么时候翻，单位是秒，从这一笔开始算 */
  private dues = new T.DataTexture(new Float32Array(DUE.w * DUE.h), DUE.w, DUE.h, T.RedFormat, T.FloatType);
  private stroke?: { from: number; last: number };
  private patching = false;
  /** 整张换过几次：换之前要的小块，画好也不要了 */
  private round = 0;
  private more?: { surface: GroundSet; cover: Cover; rect: Rect };
  /**
   * 起笔：眼前的样子记成旧的，之后笔到哪、哪里才翻成新的。
   * unfinished 是上一次整片翻面还没翻完：走到了几成、一共多少毫秒。没翻完的地方照原来的快慢接着翻
   */
  beginStroke(now: number, unfinished?: { t: number; ms: number }) {
    this.keep();
    const px = this.dues.image.data as Float32Array,
      was = this.stroke,
      [s0, s1] = this.span;
    let last = 0;
    for (let j = 0; j < DUE.h; j++)
      for (let i = 0; i < DUE.w; i++) {
        const k = j * DUE.w + i;
        let left = -FLIPPED;
        if (was) left = px[k] - (now - was.from) / 1000;
        else if (unfinished && s1 > s0) {
          const o = orderAt(this.order.image.data as Float32Array, ...DUE.at(i, j));
          left = (((o - s0) / (s1 - s0) - unfinished.t) * unfinished.ms) / 1000;
        }
        px[k] = left > 0 ? left : -FLIPPED;
        last = Math.max(last, px[k]);
      }
    this.stroke = { from: now, last };
    this.dues.minFilter = this.dues.magFilter = this.order.minFilter as T.MinificationTextureFilter &
      T.MagnificationTextureFilter;
    this.dues.needsUpdate = true;
    shared.uGroundOrder.value = this.dues;
    shared.uGroundGo.value.set(0, 0.1, 0, 0);
  }
  /** (x, z) 这一格到时候翻。这一笔里已经定过的就不改 */
  flipAt(i: number, j: number, time: number) {
    const px = this.dues.image.data as Float32Array,
      k = j * DUE.w + i,
      s = this.stroke;
    /* 画到一半整片地在翻新：不用一格格翻了，收笔以后会整个再摆一次 */
    if (!s || px[k] > -FLIPPED) return;
    px[k] = (time - s.from) / 1000;
    s.last = Math.max(s.last, px[k]);
    this.dues.needsUpdate = true;
  }
  /** 重画一小块颜料。后台正忙就先攒着，几块并成一块 */
  patch(surface: GroundSet, cover: Cover, rect: Rect) {
    const W = PLOT_WINDOW,
      x = Math.max(W.x, Math.floor(rect.x)),
      y = Math.max(W.y, Math.floor(rect.y)),
      width = Math.min(W.x + W.width, Math.ceil(rect.x + rect.width)) - x,
      height = Math.min(W.y + W.height, Math.ceil(rect.y + rect.height)) - y;
    if (width <= 0 || height <= 0) return;
    const m = this.more?.rect ?? { x, y, width, height },
      x0 = Math.min(m.x, x),
      y0 = Math.min(m.y, y);
    this.more = {
      surface,
      cover,
      rect: {
        x: x0,
        y: y0,
        width: Math.max(m.x + m.width, x + width) - x0,
        height: Math.max(m.y + m.height, y + height) - y0,
      },
    };
    this.pump();
  }
  private pump() {
    const m = this.more;
    if (!m || this.patching) return;
    this.more = undefined;
    if (!this.worker)
      return this.stick(m.rect, patchGround(m.surface, createCover(m.surface, m.cover), m.rect));
    this.patching = true;
    const { round } = this;
    this.ask({ kind: "patch", ...m }, (d) => {
      this.patching = false;
      if (d.kind === "patch" && round === this.round) this.stick(d.rect, d.pixels);
      this.pump();
    });
  }
  /** 把画好的一小块贴上去，只上传这一块 */
  private stick(rect: Rect, pixels: ImageData) {
    const x = (rect.x - PLOT_WINDOW.x) * FINE,
      y = (rect.y - PLOT_WINDOW.y) * FINE,
      piece = new T.DataTexture(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height);
    this.canvas.getContext("2d")!.putImageData(pixels, x, y);
    /* 贴图的 v 朝上，画布的 y 朝下 */
    this.stage.renderer.copyTextureToTexture(
      piece,
      this.texture,
      null,
      new T.Vector2(x, this.canvas.height - y - pixels.height),
    );
    this.stage.requestRender();
  }
  get stroking() {
    return !!this.stroke;
  }
  /** 推到这一刻。返回还有没有要翻的。down 是笔还没抬起来 */
  tickStroke(now: number, down: boolean) {
    const s = this.stroke,
      g = shared.uGroundGo.value;
    if (!s) return false;
    g.z = (now - s.from) / 1000;
    if (down || g.z < s.last + 0.16 || this.patching || this.more) return true;
    this.stroke = undefined;
    this.rest();
    return false;
  }
}
/** 笔刷翻面用的图，一格两厘米半 */
export const DUE = {
  w: Math.round(PLOT.width / 0.025),
  h: Math.round(PLOT.depth / 0.025),
  /** (x, z) 在第几格，出界就贴着边 */
  cell: (x: number, z: number): [number, number] => [
    Math.min(DUE.w - 1, Math.max(0, Math.floor((x / PLOT.width + 0.5) * DUE.w))),
    Math.min(DUE.h - 1, Math.max(0, Math.floor((z / PLOT.depth + 0.5) * DUE.h))),
  ],
  at: (i: number, j: number): [number, number] => [
    ((i + 0.5) / DUE.w - 0.5) * PLOT.width,
    ((j + 0.5) / DUE.h - 0.5) * PLOT.depth,
  ],
};
const FLIPPED = 1000;
const target = () =>
  new T.WebGLRenderTarget(1728, 1152, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
  });
