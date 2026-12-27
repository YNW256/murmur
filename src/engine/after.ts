import * as T from "three";
import { shared } from "./material/shared";
import type { Stage } from "./stage";

/** 虚化：转着取这么多个点 */
const SPOTS = 18,
  /** 光束：一条视线上走几步 */ STEPS = 16;

const vertexShader =
  "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const head = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uImage, uDepth, uSoft, uBeam;
uniform vec2 uCell;  // 正在读的那张图，一个像素多大
uniform vec4 uCam;   // x 近，y 远，z 对焦多远，w 画面宽除以高
uniform vec2 uBlur;  // x 最糊有多大（画面高的几成），y 清楚的范围
float spin(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float farOf(vec2 uv) { return uCam.x * uCam.y / (uCam.y - (uCam.y - uCam.x) * texture2D(uDepth, uv).r); }
/* 糊多大：对焦的地方是 0，近处负、远处正，最多 ±1。按“差了几成路”算，所以拉近拉远看着都一样 */
float blurAt(vec2 uv) {
  float d = farOf(uv), c = (d - uCam.z) / max(d, uCam.z * 0.4);
  return sign(c) * smoothstep(uBlur.y, uBlur.y + 0.55, abs(c));
}
`;
/* 缩成一半。亮度先平方再混，灯和高光化开时才是亮的 */
const halfShader = /* glsl */ `
${head}
void main() {
  vec3 sum = vec3(0.0);
  float most = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uCell;
    vec3 c = texture2D(uImage, q).rgb;
    float b = blurAt(q);
    sum += c * c;
    if (abs(b) > abs(most)) most = b;
  }
  gl_FragColor = vec4(sum * 0.25, most * 0.5 + 0.5);
}
`;
const blurShader = /* glsl */ `
${head}
void main() {
  vec4 mid = texture2D(uImage, vUv);
  float own = mid.a * 2.0 - 1.0, turn = spin(gl_FragCoord.xy) * 6.2831853, near = max(0.0, -own);
  vec4 sum = vec4(mid.rgb, 1.0);
  for (int i = 0; i < ${SPOTS}; i++) {
    float r = sqrt((float(i) + 0.5) / ${SPOTS}.0), a = float(i) * 2.399963 + turn;
    vec4 c = texture2D(uImage, vUv + vec2(cos(a) / uCam.w, sin(a)) * r * uBlur.x);
    float b = c.a * 2.0 - 1.0;
    /* 糊的东西才会洒到旁边；对上焦的东西不许渗进背景里 */
    float k = smoothstep(r - 0.12, r + 0.12, b < 0.0 ? -b : min(b, max(own, 0.0) + 0.05));
    sum += vec4(c.rgb, 1.0) * k;
    near = max(near, max(0.0, -b) * k * 0.7);
  }
  gl_FragColor = vec4(sum.rgb / sum.a, near);
}
`;
/* 光束：顺着视线一步步走，看有多少步晒得到太阳。只算树荫、墙影里漏进来的那几道；敞亮的地方不加，画面才不会发白 */
const beamShader = /* glsl */ `
${head}
uniform sampler2DShadow uCastMap;
uniform mat4 uCastNear, uBack;
uniform vec4 uCastTile, uCastK, uRoom; // uRoom：罩住的地方，xyz 中心，w 半宽
uniform vec3 uEye, uSunX, uSunY, uSunTo;
/* at 是投影那张图上的位置 */
float lit(vec3 at) {
  if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at.xy, vec2(1.0)))) return 1.0;
  return texture(uCastMap, vec3(at.xy * vec2(1.0, uCastTile.x), at.z - uCastK.y));
}
void main() {
  vec4 q = uBack * vec4(vec3(vUv, texture2D(uDepth, vUv).r) * 2.0 - 1.0, 1.0);
  vec3 ray = q.xyz / q.w - uEye, one = 1.0 / (ray + 1e-5);
  /* 只走有影子的那一段 */
  vec3 lo = uRoom.xyz - vec3(uRoom.w, 0.6, uRoom.w), hi = uRoom.xyz + vec3(uRoom.w, 3.4, uRoom.w);
  vec3 a = (lo - uEye) * one, b = (hi - uEye) * one, m = min(a, b), n = max(a, b);
  float from = max(0.0, max(m.x, max(m.y, m.z))), to = min(1.0, min(n.x, min(n.y, n.z)));
  if (to <= from) { gl_FragColor = vec4(0.0); return; }
  float j = spin(gl_FragCoord.xy), sum = 0.0, far = length(ray);
  /* 投影是平行的，视线在那张图上也是一条直的：头尾各换算一次，中间匀着走就行 */
  mat3 flat_ = mat3(uCastNear);
  vec3 head = (uCastNear * vec4(uEye + ray * from, 1.0)).xyz, step_ = flat_ * (ray * (to - from)), side = flat_ * (uSunX * 0.24), rise = flat_ * (uSunY * 0.24);
  float low = uEye.y + ray.y * from - uRoom.y, climb = ray.y * (to - from);
  for (int i = 0; i < ${STEPS}; i++) {
    float t = (float(i) + j) / ${STEPS}.0;
    vec3 at = head + step_ * t;
    float here = lit(at);
    if (here < 0.01) continue;
    float round_ = (lit(at + side) + lit(at - side) + lit(at + rise) + lit(at - rise)) * 0.25;
    sum += here * (1.0 - round_) * exp(-max(0.0, low + climb * t) * 0.7);
  }
  float toSun = max(0.0, dot(ray / far, uSunTo));
  gl_FragColor = vec4(1.0 - exp(-sum * (to - from) * far / ${STEPS}.0 * (0.35 + 2.4 * toSun * toSun)));
}
`;
const smoothShader = /* glsl */ `
${head}
void main() {
  float sum = 0.0, all = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    float k = 1.0 - 0.13 * float(x * x + y * y) * 0.8;
    sum += texture2D(uImage, vUv + vec2(x, y) * uCell).r * k;
    all += k;
  }
  gl_FragColor = vec4(sum / all);
}
`;
const lastShader = /* glsl */ `
${head}
uniform vec3 uBeamInk;
void main() {
  vec3 c = texture2D(uImage, vUv).rgb;
  if (uBlur.x > 0.0) {
    /* 半尺寸的图再揉一下，放大时就没有颗粒 */
    vec4 s = texture2D(uSoft, vUv) * 0.28;
    for (int i = 0; i < 4; i++) s += texture2D(uSoft, vUv + vec2(i < 2 ? 1.0 : -1.0, (i & 1) == 0 ? 1.0 : -1.0) * uCell * 1.4) * 0.18;
    c = mix(c, sqrt(max(s.rgb, 0.0)), smoothstep(0.03, 0.35, max(blurAt(vUv), s.a)));
  }
  if (uBeamInk.r > 0.0) c += (1.0 - c) * uBeamInk * texture2D(uBeam, vUv).r;
  gl_FragColor = vec4(c, 1.0);
}
`;
/* 只有光束时：台面已经直接画在屏幕上了，把光叠上去就行。混合的写法和上面那一行算出来一样 */
const addShader = /* glsl */ `
${head}
uniform vec3 uBeamInk;
void main() { gl_FragColor = vec4(uBeamInk * texture2D(uBeam, vUv).r, 0.0); }
`;

/**
 * 画完以后再加工的一步：移轴那样的虚化，和树荫里的光束。
 * 两样都关着时完全不经过这里，和直接画在屏幕上一模一样，也不多花时间。
 */
export class After {
  /** 移轴：多糊（0 是关），清楚的范围，对焦往远处挪几成 */
  readonly tilt = { amount: 0, clear: 0.15, shift: 0 };
  /** 光束多亮 */
  beam = 0;
  /** 镜头看着的地方离镜头多远，米 */
  focus = 4;
  /** 虚化和光束准开几成。0 就当没有；中间的数是正在淡出去、淡回来 */ allowed = 1;
  /** 边上抗锯齿采几次：4、2，0 是不要。画布自己的那一份固定是 4 次，不是 4 就改在这边画好再摆上去 */ smooth = 4;
  /** 影子罩住哪里 */
  readonly room = new T.Vector4();
  /** 影子图重画过了，光束要跟着重算 */ stale = true;
  /** 上次算光束时镜头在哪、朝哪，用了几帧了 */
  private seen = new T.Matrix4();
  private aged = 0;
  private image?: T.WebGLRenderTarget;
  /** 屏幕上那一帧的深浅，只有光束时从画布上拷过来。能不能拷要试过一次才知道 */
  private deep?: T.WebGLRenderTarget;
  private copies?: boolean;
  private half?: T.WebGLRenderTarget;
  private soft?: T.WebGLRenderTarget;
  private beams: T.WebGLRenderTarget[] = [];
  private quad = new T.Mesh(new T.BufferGeometry());
  private scene = new T.Scene();
  private cam = new T.Camera();
  private u = {
    uImage: { value: null as T.Texture | null },
    uDepth: { value: null as T.Texture | null },
    uSoft: { value: null as T.Texture | null },
    uBeam: { value: null as T.Texture | null },
    uCell: { value: new T.Vector2() },
    uCam: { value: new T.Vector4() },
    uBlur: { value: new T.Vector2() },
    uBack: { value: new T.Matrix4() },
    uRoom: { value: this.room },
    uEye: { value: new T.Vector3() },
    uSunTo: { value: new T.Vector3() },
    uBeamInk: { value: new T.Vector3() },
    uCastMap: shared.uCastMap,
    uCastNear: shared.uCastNear,
    uCastTile: shared.uCastTile,
    uCastK: shared.uCastK,
    uSunX: shared.uSunX,
    uSunY: shared.uSunY,
  };
  private steps?: Record<"half" | "blur" | "beam" | "smooth" | "last" | "add", T.ShaderMaterial>;
  constructor(private stage: Stage) {
    stage.spares.push(() => {
      const r = stage.renderer,
        tiny = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
      for (const [name, m] of Object.entries(this.shaders)) {
        r.setRenderTarget(name === "last" || name === "add" ? null : tiny);
        this.quad.material = m;
        r.compile(this.scene, this.cam);
      }
      r.setRenderTarget(null);
      tiny.dispose();
      /* 画布的深浅拷不拷得出来，趁显卡闲着先试好：头一回有光束时再试，得停下来等它把手上的都做完 */
      stage.rest(() => {
        if (this.copies !== undefined) return;
        const { x: w, y: h } = r.getDrawingBufferSize(new T.Vector2());
        this.lift(w, h);
        if (!this.image) this.drop();
      });
    });
    this.quad.geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  private get shaders() {
    const make = (fragmentShader: string, more: T.ShaderMaterialParameters = {}) =>
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        ...more,
      });
    return (this.steps ??= {
      half: make(halfShader),
      blur: make(blurShader),
      beam: make(beamShader),
      smooth: make(smoothShader),
      last: make(lastShader),
      add: make(addShader, {
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.OneMinusDstColorFactor,
        blendDst: T.OneFactor,
      }),
    });
  }
  /**
   * 光束只在太阳低、又有东西挡着光的时候才有。算出来最亮也不到半级的，屏幕上一个数都不会变，就不算：
   * 天黑以后全是这样，白白算一遍要一毫秒多
   */
  private get beaming() {
    if (this.beam * this.allowed <= 0.004 || shared.uCastK.value.x <= 0) return false;
    const { x, y, z } = shared.uRim.value;
    this.u.uBeamInk.value
      .set(x, y, z)
      .multiplyScalar(this.beam * this.allowed * Math.min(1, shared.uSkyK.value.y * 2.2));
    const { x: r, y: g, z: b } = this.u.uBeamInk.value;
    return shared.uRim.value.w > 0.01 && Math.max(r, g, b) > 0.5 / 255;
  }
  /** 开着移轴虚化：颜色会往旁边化开 */
  get tilting() {
    return this.tilt.amount * this.allowed > 0.004;
  }
  /** 这一帧要不要经过这里 */
  get on() {
    const on = this.tilting || this.beaming || this.smooth !== 4;
    if (!on && (this.image || this.deep)) this.drop();
    return on;
  }
  private drop() {
    for (const t of [this.image, this.deep]) t?.depthTexture?.dispose();
    for (const t of [this.image, this.deep, this.half, this.soft, ...this.beams]) t?.dispose();
    this.image = this.deep = this.half = this.soft = undefined;
    this.beams = [];
  }
  private size(w: number, h: number) {
    if (this.image?.width === w && this.image.height === h && this.image.samples === this.smooth) return;
    this.drop();
    const image = (this.image = new T.WebGLRenderTarget(w, h, {
      samples: this.smooth,
      colorSpace: T.SRGBColorSpace,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
    }));
    /* 图里存的就是屏幕上的颜色，读出来不要再换算 */
    image.texture.internalFormat = "RGBA8";
    /* 告诉 three 把它当屏幕看：色调映射照做、着色器不用重新编，画出来和直接画在屏幕上一样 */
    (image as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  }
  /**
   * 把画布上的深浅拷出来。这样只有光束时就不用另开一套抗锯齿的画板：那一套要占八十多兆，画完还得再搬一次，
   * 画进图里的着色器显卡还要另备一遍。
   * 画布的深浅用的是哪种格式，浏览器没有说，格式对不上就拷不成：Chrome 是带模板的那种，Safari 是纯深度的 24 位，
   * 挨个试一遍，记住成的那种；都不成就照老办法
   */
  private lift(w: number, h: number) {
    const gl = this.stage.renderer.getContext() as WebGL2RenderingContext;
    if (this.copies === undefined) while (gl.getError()) /* 别人留下的不算 */ ;
    for (; this.plain < 2; this.plain++) {
      if (this.deep?.width !== w || this.deep.height !== h) this.tray(w, h);
      this.blit(w, h);
      if (this.copies) return true;
      if (gl.getError() === 0) return (this.copies = true);
      this.drop();
    }
    return (this.copies = false);
  }
  /** 试到哪种格式了：0 带模板的，1 纯深度的 */ private plain = 0;
  private tray(w: number, h: number) {
    this.drop();
    const deep = new T.DepthTexture(w, h, this.plain ? T.UnsignedIntType : T.UnsignedInt248Type);
    deep.format = this.plain ? T.DepthFormat : T.DepthStencilFormat;
    this.deep = new T.WebGLRenderTarget(w, h, {
      format: T.RedFormat,
      stencilBuffer: !this.plain,
      depthTexture: deep,
    });
    this.stage.renderer.initRenderTarget(this.deep);
  }
  private blit(w: number, h: number) {
    const r = this.stage.renderer,
      gl = r.getContext() as WebGL2RenderingContext,
      { __webglFramebuffer: to } = r.properties.get(this.deep) as {
        __webglFramebuffer: WebGLFramebuffer;
      },
      bind = (at: number, f: WebGLFramebuffer | null) => r.state.bindFramebuffer(at, f as WebGLFramebuffer);
    bind(gl.READ_FRAMEBUFFER, null);
    bind(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    bind(gl.FRAMEBUFFER, null);
  }
  private pass(shader: T.ShaderMaterial, from: T.WebGLRenderTarget, to: T.WebGLRenderTarget | null) {
    this.quad.material = shader;
    this.u.uImage.value = from.texture;
    this.u.uCell.value.set(1 / from.width, 1 / from.height);
    this.stage.renderer.setRenderTarget(to);
    this.stage.renderer.render(this.scene, this.cam);
  }
  /** 把算好的光叠在已经画在屏幕上的台面上 */
  private lay() {
    const { renderer: r } = this.stage,
      { autoClear } = r;
    r.autoClear = false;
    this.quad.material = this.shaders.add;
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
    r.autoClear = autoClear;
  }
  render() {
    const { stage, u } = this,
      { renderer: r, camera: c, canvas } = stage,
      w = canvas.width,
      h = canvas.height,
      steps = this.shaders,
      beaming = this.beaming;
    if (!beaming) u.uBeamInk.value.set(0, 0, 0);
    /* 只有光束：台面直接画在屏幕上，再把光叠上去 */
    let direct = !this.tilting && this.smooth === 4 && this.copies !== false;
    if (direct) {
      if (this.image) this.drop();
      /*
       * 镜头停着、影子图也没重画，光束就还是上一帧那几道，直接叠上去。省的不光是算它：拷深浅要让显卡
       * 把画到一半的整张画面存下来、再读回来
       */
      const kept =
        this.beams.length > 0 &&
        !this.stale &&
        ++this.aged < 3 &&
        this.seen.equals(c.matrixWorld) &&
        this.deep?.width === w &&
        this.deep.height === h;
      r.setRenderTarget(null);
      r.render(stage.scene, c);
      if (kept) return this.lay();
      direct = this.lift(w, h);
    }
    this.stale = false;
    this.aged = 0;
    this.seen.copy(c.matrixWorld);
    if (!direct) {
      this.size(w, h);
      r.setRenderTarget(this.image!);
      r.render(stage.scene, c);
    }
    const image = (direct ? this.deep : this.image)!,
      small = (k: number, type: T.TextureDataType) =>
        new T.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), { type, depthBuffer: false });
    u.uDepth.value = image.depthTexture;
    u.uCam.value.set(c.near, c.far, this.focus * (1 + this.tilt.shift), w / h);
    u.uBlur.value.set(0, this.tilt.clear);
    if (beaming) {
      if (!this.beams.length) this.beams = [small(4, T.HalfFloatType), small(4, T.HalfFloatType)];
      const [a, b] = this.beams;
      u.uBack.value.copy(c.matrixWorld).multiply(c.projectionMatrixInverse);
      u.uEye.value.copy(c.position);
      u.uSunTo.value.copy(stage.sun.position).normalize();
      this.pass(steps.beam, image, a);
      this.pass(steps.smooth, a, b);
      u.uBeam.value = b.texture;
    }
    if (this.tilting) {
      this.half ??= small(2, T.HalfFloatType);
      this.soft ??= small(2, T.HalfFloatType);
      u.uBlur.value.x = this.tilt.amount * this.allowed * 0.022;
      this.pass(steps.half, image, this.half);
      this.pass(steps.blur, this.half, this.soft);
      u.uSoft.value = this.soft.texture;
    }
    if (direct) return this.lay();
    this.quad.material = steps.last;
    u.uImage.value = image.texture;
    u.uCell.value.set(2 / w, 2 / h);
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
