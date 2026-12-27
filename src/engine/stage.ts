import * as T from "three";
import { After } from "./after";
import { GpuClock } from "./gpu-clock";
import { Ledger } from "./ledger";
import type { LightSet } from "./params";
import { SHADOW_EXTENT } from "./plot";
import { shared } from "./material/shared";
import type { Seated } from "./things/crowd";

/** 看不见的材质：three 会把网格传上去，但不画 */
const NOTHING = new T.MeshBasicMaterial({ visible: false });
/** 一份编好的着色器 */
export type Program = { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
/** three 给每种材质记的账：这会儿用着哪一份着色器、那是材质改到第几次时定的 */
type Note = { currentProgram?: Program; __version?: number };
type Draw = T.WebGLRenderer["renderBufferDirect"];
/**
 * 后来才上台的：摆的东西、水、雨雪、远处的草坡、块的侧面。着色器还没备好就先不画，晚几帧露面看不出来。
 * 一直在台上的（草、花、地面、天）不能这样，少画一帧就是一闪
 */
const GUEST =
    /^(things-|road-paint|pool|life-|weather-|leaf-herb|leaf-tile|meadow-floor|clouds|stars|backing|side|ball)/,
  /** 画在屏幕上、画在图上（影子），显卡各要备一道 */ SCREEN = 1,
  IMAGE = 2;
/** 舞台：渲染器、镜头、两盏灯，和一个“需要时才画”的循环。什么都不动时，一帧也不画 */
/** 八个角的一块平板，直接按屏幕上的位置画 */
const lidMesh = () => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(24), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      name: "lid",
      vertexShader: "void main() { gl_Position = vec4(position.xy, -1.0, 1.0); }",
      fragmentShader: "void main() { gl_FragColor = vec4(0.0); }",
      colorWrite: false,
      /* 不能关掉远近测试：一关，远近也不记了，就挡不住后面的 */ depthFunc: T.AlwaysDepth,
      side: T.DoubleSide,
    }),
  );
  m.renderOrder = -1e9;
  m.frustumCulled = m.visible = false;
  return m;
};
export class Stage {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(38, 1, 0.015, 30);
  readonly sun = new T.DirectionalLight();
  readonly sky = new T.HemisphereLight();
  /** 会自己动的东西：每画一帧推一步，还要接着动就返回 true */
  readonly movers: ((dt: number) => boolean)[] = [];
  /** 现在用不着、以后才用的画法（夜里的灯、光束），趁闲着先编好 */
  readonly spares: (() => void)[] = [];
  /** 同上，但一铺草坡、一摆东西就要用的：排在前头编 */
  readonly staples: (() => void)[] = [];
  /** 开场就要用、又不在台面上的画法：先交给显卡编，见 curtain.ts */
  readonly early: (() => void)[] = [];
  /** 画一次就存着的图（影子、灯影），叫它们下一帧重画 */
  readonly redo: (() => void)[] = [];
  /** 幕还没拉开：东西先别动，也不画 */
  hold = false;
  /** 幕是第几毫秒拉开的 */ opened = -1e9;
  /** 这一帧画完，紧接着还有下一帧。只画一帧就停的、拍图的，不算 */ rolling = false;
  /** 接连着画的时候，每帧最先做的：替下一帧备东西，见 meadow/once.ts */
  readonly ahead: (() => void)[] = [];
  /** 画之前先挑一遍：哪些在镜头里、用哪级网格。镜头不管怎么动过，画的时候都是对的 */
  readonly framing: (() => void)[] = [];
  /** 不在台面上、自己画进图里的几摊东西。它们的材质也要跟着换省着算的着色器 */ readonly wings: T.Scene[] =
    [];
  /** 画之前再做的事：把这一刻的数交给着色器 */
  before?: () => void;
  /** 台面画完了再盖一层。平时是空的，见 xray.ts */
  over?: () => void;
  /** 画完以后的加工：虚化、光束。都关着时不经过它 */
  readonly after = new After(this);
  /** 每一帧实际隔了多久，秒 */
  onFrame?: (gap: number) => void;
  /** 上一帧画完就说好了还要接着画。不是的话，两帧隔得久是因为没事可做，不是卡 */ flowing = false;
  /** 上一帧脚本一共花了多少毫秒，别处（拖滑块、界面）在同一帧里花的也算 */ spent = 0;
  /** 这一帧和上一帧实际隔了多少秒 */ gap = 0;
  /** 显存的账 */ readonly ledger: Ledger;
  /** 显卡一帧花多久。想知道的去报名，见 quality.ts、gauge.ts */
  readonly gpu: GpuClock;
  /** 镜头动了 */
  onEye?: () => void;
  private pending = 0;
  private last = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    performance.mark("set-stage");
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "low-power",
    }));
    r.setDrawingBufferSize(
      Math.max(1, canvas.clientWidth),
      Math.max(1, canvas.clientHeight),
      Math.min(devicePixelRatio, 1.5),
    );
    this.gpu = new GpuClock(r);
    performance.mark("set-gl");
    this.guard();
    this.ledger = new Ledger(r.getContext() as WebGL2RenderingContext);
    r.toneMapping = T.NeutralToneMapping;
    /* 着色器编坏了没有，three 编一份就停下来问一遍，每次都要等显卡腾出手。改成闲下来自己问，见 vet */
    r.debug.checkShaderErrors = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    this.scene.background = new T.Color("#edf0e0");
    /* 贴一小块图之前，three 要先问显卡这几个数。没设过就得停下来等显卡答话，一等几十毫秒；先设一遍，以后它自己记得 */
    const gl = r.getContext() as WebGL2RenderingContext;
    /* 顶点和像素两边都要读图，合起来能用 32 张。three 拿一边的上限 16 去比，每帧都会白白警告一次 */
    r.capabilities.maxTextures = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    const { pixelStorei } = r.state as unknown as { pixelStorei(name: number, value: number): void };
    for (const k of [
      gl.UNPACK_ROW_LENGTH,
      gl.UNPACK_IMAGE_HEIGHT,
      gl.UNPACK_SKIP_PIXELS,
      gl.UNPACK_SKIP_ROWS,
      gl.UNPACK_SKIP_IMAGES,
    ])
      pixelStorei(k, 0);

    const s = this.sun.shadow;
    s.mapSize.set(1024, 1024);
    Object.assign(s.camera, {
      left: -SHADOW_EXTENT,
      right: SHADOW_EXTENT,
      top: SHADOW_EXTENT,
      bottom: -SHADOW_EXTENT,
      near: 0.1,
      far: 15,
    });
    s.camera.updateProjectionMatrix();
    /* 投影只在东西动了以后才重画：谁动了，谁把 needsUpdate 设成 true */
    s.autoUpdate = false;
    s.bias = -0.0001;
    s.normalBias = 0.002;
    this.scene.add(this.sky, this.sun, this.sun.target, this.lid);

    /* 趁网页上还没几样东西，先量好，头一帧就是对的大小 */
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    document.addEventListener("visibilitychange", () => {
      this.last = 0;
      this.requestRender();
    });
  }
  /** 画面最多按屏幕的几倍画。随时能改，当场重画 */
  set sharp(k: number) {
    const to = Math.min(devicePixelRatio, k);
    if (to === this.renderer.getPixelRatio()) return;
    this.renderer.setPixelRatio(to);
    this.requestRender();
  }
  /** 一秒最多画几帧，0 是不限。少画的那几帧东西照样动，一步跨得大一点，快慢不变 */ fps = 0;
  /** 画布在网页上的位置和大小。它铺满窗口，只有窗口变了才会变。随时拿来用，不用再量：一量，浏览器就得把整个网页重新排一遍 */
  box = { left: 0, top: 0, width: 1, height: 1 };
  /**
   * 画面有多高，平常的窗口（860）当 1，手机竖着拿八成左右，横过来不到一半。
   * 同样远的一片草，画面矮的上面它占的像素就少，早一点换成粗的也看不出来，见 meadow.ts 的 frame
   */
  get tall() {
    return Math.min(1, Math.max(0.45, this.high / 860));
  }
  /**
   * 画布平常铺满窗口。只露出一块的时候（简介里那扇窗），画布就只有那么大：露不出来的不画。
   * 镜头还是照着整个窗口摆的，露出来的这一块和原来一模一样，见 ui/panel.ts 的 lay
   */
  private part?: { x: number; y: number; w: number; h: number };
  /** 画布换成窗口里的这一块，不给就是铺满。大小变了返回 true：画布会空掉，要当场补画一张 */
  crop(q?: { x: number; y: number; w: number; h: number }) {
    const p = this.part;
    if (p === q || (p && q && p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h)) return false;
    this.part = q;
    const { style } = this.canvas;
    for (const [k, v] of [
      ["left", q?.x],
      ["top", q?.y],
      ["width", q?.w],
      ["height", q?.h],
    ] as const)
      style[k] = v === undefined ? "" : v + "px";
    style.borderRadius = q ? "0" : "";
    this.resize();
    return true;
  }
  /** 整个窗口有多高、多宽，像素。画布只露一块的时候，算远近大小还是照整个窗口 */
  get high() {
    return this.part ? innerHeight : this.box.height;
  }
  get wide() {
    return this.part ? innerWidth : this.box.width;
  }
  /** 整个窗口高多少个画布上的点 */
  get dots() {
    return (this.canvas.height * this.high) / Math.max(1, this.box.height);
  }
  /** 露出来的这一块占窗口多高，正中在哪（-1 到 1，往上是正的） */
  get slot() {
    const { part: q, high } = this;
    return q ? { share: q.h / high, mid: 1 - (2 * q.y + q.h) / high } : { share: 1, mid: 0 };
  }
  private resize() {
    this.box = this.canvas.getBoundingClientRect();
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight);
    /* 大小没变就别动它：一设，浏览器就把整张画布扔掉重开 */
    const now = this.renderer.getSize(new T.Vector2());
    if (now.x !== w || now.y !== h) this.renderer.setSize(w, h, false);
    this.camera.aspect = this.part ? this.wide / this.high : w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }
  /** 打灯 */
  light(l: LightSet) {
    this.sun.color.set(l.sunColor);
    this.sun.intensity = l.sun;
    this.sun.shadow.intensity = l.shadow;
    this.sun.shadow.radius = l.softness;
    this.sky.color.set(l.skyColor);
    this.sky.groundColor.set(l.bounceColor);
    this.sky.intensity = l.ambient;
    this.renderer.toneMappingExposure = l.exposure;
  }
  aimSun(at: T.Vector3) {
    this.sun.position.copy(at);
    this.sun.shadow.needsUpdate = true;
  }
  /** 立刻画一帧 */
  render() {
    this.prepare();
    this.show();
    this.keepPrograms();
  }
  /** 画之前的准备：挑出看得见的，把这一刻的数交给着色器，影子图、倒影也先画好 */
  prepare() {
    this.camera.updateMatrixWorld();
    if (!shared.uEye.value.equals(this.camera.position)) {
      shared.uEye.value.copy(this.camera.position);
      this.onEye?.();
    }
    if (this.rolling) for (const f of this.ahead) f();
    for (const f of this.framing) f();
    this.before?.();
  }
  /** 把台面画出来 */
  show() {
    /* 虚化会把旁边的颜色化开，挡板的边就露馅了 */
    this.lid.visible = this.easy && this.lidded && !this.after.tilting;
    if (this.after.on) this.after.render();
    else this.renderer.render(this.scene, this.camera);
    this.lid.visible = false;
    this.over?.();
  }
  /* ---------- 界面盖住的那一块，不涂 ---------- */
  private lidded = false;
  /** 一块看不见的挡板，贴在镜头跟前、头一个画：它后面的像素就都不用算颜色了 */
  private readonly lid = lidMesh();
  /** 界面盖住了窗口里的哪一块，像素；round 是四角圆多大。只管平常的一帧，拍图、倒影照旧画全。不给就是没有 */
  cover(q?: { x: number; y: number; w: number; h: number; round: number }) {
    this.lidded = !!q;
    if (q) {
      const { width: W, height: H } = this.box,
        /* 边上留几像素，光束化开那一点不露馅；圆角斜着切掉，切到弧的里头 */
        x0 = q.x + 6,
        y0 = q.y + 6,
        x1 = q.x + q.w - 6,
        y1 = q.y + q.h - 6,
        c = q.round * 0.5,
        at = this.lid.geometry.attributes.position as T.BufferAttribute;
      [
        [x0 + c, y0],
        [x1 - c, y0],
        [x1, y0 + c],
        [x1, y1 - c],
        [x1 - c, y1],
        [x0 + c, y1],
        [x0, y1 - c],
        [x0, y0 + c],
      ].forEach(([x, y], i) => at.setXY(i, (x / W) * 2 - 1, 1 - (y / H) * 2));
      at.needsUpdate = true;
    }
    this.requestRender();
  }
  /* ---------- 头一回画 ---------- */
  /** 每份着色器在哪儿画过了 */ private drawn = new WeakMap<object, number>();
  /** 每种材质在哪儿画过了 */ private known = new WeakMap<T.Material, number>();
  /** 正在画的是不是平常的一帧。拍图、换景那种要当场画全的不算 */ private easy = false;
  /** 这一帧还能头一回画几种 */ private fresh = 0;
  /** 上一种还没备完：这时候再问显卡话，脚本要停下来等它 */ private clogged = false;
  /** 这一帧有没有还没备好、先没画的：在哪儿 */ private lack = 0;
  /** 刚刚头一回画了什么，这几帧慢不能怪台上东西多 */ hiccup = 0;
  /**
   * 编好的着色器头一回画，显卡还要当场再备一道，几十到四百毫秒，整个屏幕都跟着停，拆不开也挪不走
   * （只有这台电脑头一次打开才要，以后系统自己记着）。能做的是别攒在一帧里：后来才上台的，一帧最多头一回画一种；
   * 着色器还没编好的先不画，不停下来等
   */
  private guard() {
    const r = this.renderer,
      draw = r.renderBufferDirect;
    r.renderBufferDirect = ((camera, of, geometry, material, object, group) => {
      const at = this.placeNow;
      if (this.easy && !this.sure(camera, of as unknown as T.Object3D | null, material, object, at)) return;
      /* 摆的东西一大批一次画完，每一块摆在哪另记在一张图里，画它们之前之后各有一件事要做，见 things/crowd.ts */
      const crowd = object as unknown as Partial<Seated>;
      crowd.ready?.(material);
      draw.call(r, camera, of, geometry, material, object, group);
      crowd.pour?.(r);
      const p = this.noteOf(material).currentProgram;
      if (!p) return;
      const had = this.drawn.get(p) ?? 0;
      if (!(had & at)) {
        this.drawn.set(p, had | at);
        if (this.easy && !this.clogged) {
          this.clogged = true;
          this.rest(() => (this.clogged = false));
        }
        this.hiccup = 3;
      }
      const seen = this.known.get(material) ?? 0;
      if (!(seen & at)) this.known.set(material, seen | at);
    }) as Draw;
  }
  /** 这会儿画在哪儿。加工用的那张图和屏幕一样，见 after.ts */
  private get placeNow() {
    const t = this.renderer.getRenderTarget() as
      (T.WebGLRenderTarget & { isXRRenderTarget?: boolean }) | null;
    return t && !t.isXRRenderTarget ? IMAGE : SCREEN;
  }
  private noteOf(m: T.Material) {
    return (this.renderer.properties as unknown as { get(m: T.Material): Note }).get(m);
  }
  /** 现在就能画，不会停住 */
  private sure(camera: T.Camera, of: T.Object3D | null, m: T.Material, o: T.Object3D, at: number) {
    if ((this.known.get(m) ?? 0) & at) return true;
    /* 没起名字的：台上的是萤火虫、光晕这些，也算后来的；别处的是一步步算的图，少一步就不对 */
    if (m.name ? !GUEST.test(m.name) : of !== this.scene) return true;
    const p = this.programFor(m, o, camera, of);
    if ((this.drawn.get(p) ?? 0) & at) return true;
    if (p.isReady() && this.fresh > 0) {
      this.fresh--;
      return true;
    }
    this.lack |= at;
    return false;
  }
  /** o 穿着 m 画出来用哪一份着色器。没编过就交给显卡去编，不等它 */
  programFor(m: T.Material, o: T.Object3D, camera: T.Camera = this.camera, of?: T.Object3D | null): Program {
    /*
     * 投影用的材质不是东西自己那份，所以找个替身穿上它，去问 three。of 要和真画的时候一样：
     * 正画到一半来问的，three 会把这一场的灯换成 of 里的，给错了，后面画的就全没有灯
     */
    const stand = Object.create(o, { material: { value: m } }) as T.Object3D,
      only = { traverse: (f: (o: T.Object3D) => void) => f(stand), traverseVisible() {} };
    this.renderer.compile(only as unknown as T.Object3D, camera, (of ?? this.scene) as T.Scene);
    return this.noteOf(m).currentProgram!;
  }
  /** 这一份在屏幕上（或者图上）画过没有：画过的再画就不停了 */
  hasDrawn(p: Program, image = this.placeNow === IMAGE) {
    return !!((this.drawn.get(p) ?? 0) & (image ? IMAGE : SCREEN));
  }
  /** 画这一帧之前先悄悄画一下别的，紧接着就画正常的，屏幕上看不到。做一次就清掉，见 things/rehearsal.ts */
  prelude?: () => void;
  /** 显卡手上的活都做完了，叫一次 f。它忙着的时候去问它话，脚本就得停在那儿干等 */
  rest(f: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext,
      s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const ask = () => {
      if (s && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.UNSIGNALED)
        return void setTimeout(ask, 4);
      gl.deleteSync(s);
      f();
    };
    setTimeout(ask);
  }
  private met = new WeakSet<object>();
  /** 挑 n 个编好了、还没问过的着色器，趁闲着先问好它们有哪些数。没编好的不问：一问就得原地等它编完，要停几百毫秒。都问过了就返回 true */
  greet(n: number) {
    for (const p of this.renderer.info.programs ?? []) {
      const q = p as typeof p & { isReady?(): boolean };
      if (this.met.has(p) || q.isReady?.() === false) continue;
      this.met.add(p);
      p.getUniforms();
      p.getAttributes();
      if (!--n) return false;
    }
    return true;
  }
  /** 开场要备的都备好了，后台可以编别的了 */ warmed = false;
  /** 系统不记得这些着色器了，头一回画哪一份都要停一下：不要紧的就先不换。见 things/rehearsal.ts */ cold = false;
  /** 后台正在编几份 */ brewing = 0;
  private brews = new WeakMap<T.Material, { key: string; done: boolean }>();
  /**
   * 这个网格的着色器编好了没有。没编过就交给显卡在后台编，不停下来等：好几种画法画出来一样、只是快慢不同的，
   * 先用编好了的那种，这边一好就换过来
   */
  brewed(m: T.Mesh) {
    const r = this.renderer,
      of = m.material as T.ShaderMaterial,
      key = Object.keys(of.defines).join() + this.sun.castShadow;
    const it = this.brews.get(of);
    if (it?.key === key) return it.done;
    /* 开场的时候显卡已经在赶头一帧要的那几份，别去添乱 */
    if (this.hold || performance.now() - this.opened < 2500) return false;
    const mine = { key, done: false };
    this.brews.set(of, mine);
    this.brewing++;
    this.upon(this.offstage(m), () => r.compile(m, this.camera, this.scene));
    const { currentProgram: p } = r.properties.get(of) as {
        currentProgram: { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
      },
      ask = () => {
        if (this.brews.get(of) === mine && !p.isReady()) return void setTimeout(ask, 40);
        this.brewing--;
        if (this.brews.get(of) !== mine) return;
        /* 编好的第一次用之前，还要和显卡对一遍有哪些数：先对好，用的那一帧才不顿 */
        p.getUniforms();
        p.getAttributes();
        /* 下一次画的时候自然就换上，不为它多画一帧 */
        mine.done = true;
      };
    ask();
    return mine.done;
  }
  /** o 不在台面上、是画进图里的 */
  offstage(o: T.Object3D) {
    return this.wings.some((w) => w.children.includes(o));
  }
  /** 做一件事，image 是当作正画在图里。画在屏幕上和画在图里，同一种材质编出来的不是同一份 */
  upon(image: boolean, act: () => void) {
    const r = this.renderer,
      was = r.getRenderTarget();
    if (image) r.setRenderTarget(this.speck);
    act();
    if (image) r.setRenderTarget(was);
  }
  /** 先把这个网格传给显卡，不画出来。大网格分几帧传，换上去的那一帧才不会停住 */
  upload(m: T.InstancedMesh) {
    const { material } = m,
      r = this.renderer,
      was = r.getRenderTarget();
    m.material = NOTHING;
    r.setRenderTarget(this.speck);
    r.render(m, this.camera);
    r.setRenderTarget(was);
    m.material = material;
  }
  /** 只把一份网格的点传给显卡，不画 */
  send(g: T.BufferGeometry) {
    const r = this.renderer,
      was = r.getRenderTarget(),
      m = new T.Mesh(g, NOTHING);
    m.frustumCulled = false;
    r.setRenderTarget(this.speck);
    r.render(m, this.camera);
    r.setRenderTarget(was);
  }
  /** 先编好、不画：以后要把 what 画进 to 这样的图里 */
  brew(what: T.Object3D, camera: T.Camera, to: T.WebGLRenderTarget | null) {
    const r = this.renderer,
      was = r.getRenderTarget();
    r.setRenderTarget(to);
    r.compile(what, camera);
    r.setRenderTarget(was);
  }
  /** 台上的材质，挑 keep 认得的那些名字，先交给显卡编 */
  brewSome(keep: (name: string) => boolean) {
    const { scene } = this,
      some = {
        traverse: (f: (o: T.Object3D) => void) =>
          scene.traverse((o) => {
            const m = (o as T.Mesh).material as T.Material | undefined;
            if (m && keep(m.name)) f(o);
          }),
        traverseVisible() {},
      };
    this.renderer.compile(some as unknown as T.Object3D, this.camera, scene);
  }
  private speck = new T.WebGLRenderTarget(1, 1);
  private kept = new WeakSet<object>();
  private many = 0;
  private counted = 0;
  /**
   * 编好的着色器一直留着。three 会在最后一个用它的材质释放时把它扔掉，
   * 下次再摆东西、再换回来，又要停下来重编一百多毫秒。一共就几十种，留着不占多少地方
   */
  keepPrograms() {
    const l = this.renderer.info.programs as unknown as { usedTimes: number }[];
    /* 不能只记数到第几个：three 扔掉一份时拿末一个来补空位，先后就乱了 */
    if (l.length === this.counted || this.many >= 240) return;
    this.counted = l.length;
    for (const p of l) {
      if (this.kept.has(p)) continue;
      this.kept.add(p);
      this.many++;
      p.usedTimes++;
      this.vetting ||= window.setTimeout(() => this.vet(), 1200);
    }
  }
  private vetting = 0;
  private vetted = new WeakSet<object>();
  /** 新编的着色器有没有编坏的，坏了就报出来 */
  private vet() {
    const gl = this.renderer.getContext();
    this.vetting = 0;
    for (const q of this.renderer.info.programs ?? []) {
      const p = q as typeof q & { isReady(): boolean; program: WebGLProgram };
      if (this.vetted.has(p)) continue;
      if (!p.isReady()) {
        this.vetting ||= window.setTimeout(() => this.vet(), 1200);
        continue;
      }
      this.vetted.add(p);
      if (gl.isContextLost() || gl.getProgramParameter(p.program, gl.LINK_STATUS)) continue;
      const logs = (gl.getAttachedShaders(p.program) ?? []).map((s) => gl.getShaderInfoLog(s));
      console.error("着色器没编成：" + p.name, gl.getProgramInfoLog(p.program), ...logs);
    }
  }
  /** 一帧里算东西最多到第几毫秒，剩下的留给画。台上动得多的时候（整处换景）画也费，就少算一点 */ room = 7.5;
  /** 画这一帧之前，别处（拖滑块、拖着画）已经花掉多少毫秒 */ used = 0;
  private began = 0;
  private tick = 0;
  /** 每一帧里谁先动手谁就叫一声，t 是 requestAnimationFrame 给的那一刻：这一帧从这时候算起，后来的人才知道前面花了多少 */
  enter(t: number) {
    if (t === this.tick) return;
    this.tick = t;
    this.began = performance.now() - this.used;
    this.used = 0;
  }
  /** 能分到几帧里做的活，这一帧做到什么时候为止：自己最多 most 毫秒，前面的人用得多就少做一点，但至少 least */
  until(most: number, least = 1) {
    const now = performance.now();
    return Math.max(now + least, Math.min(now + most, this.began + this.room));
  }
  /** 下一次刷新时画一帧。一帧里叫多少次都只画一次 */
  requestRender() {
    if (this.pending || this.hold || document.hidden) return;
    this.pending = requestAnimationFrame((now) => {
      this.pending = 0;
      if (this.hold) return;
      /* 还没到点：这一次刷新不画，也不走。留三毫秒的余地，免得差一点点又多等一整次 */
      if (this.fps && this.last && now - this.last < 1000 / this.fps - 3) return this.requestRender();
      const gap = this.last ? (now - this.last) / 1000 : 0,
        dt = Math.min(0.05, gap);
      this.last = now;
      this.gap = gap;
      this.enter(now);
      this.onFrame?.(gap);
      this.gpu.start();
      let more = false;
      for (const m of this.movers) if (m(dt)) more = true;
      const { prelude } = this;
      this.prelude = undefined;
      prelude?.();
      /* 影子图画一次就存着：上一帧影子里少画了谁，这一帧就重画一遍 */
      if (this.lack & IMAGE) {
        for (const f of this.redo) f();
        this.sun.shadow.needsUpdate = true;
      }
      this.easy = true;
      this.fresh = prelude || this.clogged ? 0 : 1;
      this.lack = 0;
      this.rolling = more;
      this.render();
      this.easy = this.rolling = false;
      this.gpu.stop();
      if (more || this.lack) this.requestRender();
      this.flowing = !!this.pending;
      this.spent = performance.now() - this.began;
    });
  }
}
