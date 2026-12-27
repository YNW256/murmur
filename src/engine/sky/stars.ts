/**
 * 夜空：一条水彩银河、几千颗星星、偶尔一颗流星。都是贴在天上的小方片，一次画完，排在天空后面、云前面，
 * 所以云、树、山坡自己就把它们挡住。天空的着色器里不再有星星，满屏的像素一点也不多算。
 *
 * 星星按亮暗排好队：亮的只有几十颗，越往后越小、越淡、越多，后面那些大半撒在银河里。
 * 画质、时辰、滑块都只是一道门槛，说“这会儿出来到第几颗”，所以黄昏先冒出最亮的几颗，天亮前最后走的也是它们，
 * 换画质的时候也是一颗颗多起来、少下去。
 * 大小按天上的角度算，再小也有大半个像素；转镜头时每一颗都稳稳钉在天上，不会一格一格地闪。
 */
import * as T from "three";
import { dice } from "../kit/clay";
import { shared } from "../material/shared";
import { ACROSS, REACH, TALL, paintGalaxy } from "./galaxy";
import { AHEAD, MANY, ROUND, scatter } from "./star-field";
import { curve, lerp, soft } from "./track";

/** 画质最低的时候也有最亮的这几成 */
const LEAST = 0.26,
  RAD = Math.PI / 180;

/** 天黑到能看见几成星星。过了零点接着往上数 */
const darkness = [
  [18.7, 0],
  [19.1, 0.1],
  [19.6, 0.3],
  [20.2, 0.62],
  [21, 1],
  [27.2, 1],
  [28.1, 0.6],
  [28.6, 0.3],
  [29, 0.1],
  [29.4, 0],
];
export const darkAt = (hour: number) => curve(darkness, hour < 12 ? hour + 24 : hour);
/**
 * 天怎么转。晚上十点时，银河在画面深处偏左的地方从地平线斜着升起来，往左上走，月亮在它右边；
 * 往后跟着月亮一起慢慢往右转，后半夜就到了另一边
 */
const RISE = 252 * RAD,
  SLOPE = 50 * RAD,
  AXIS = new T.Vector3(-Math.cos(RISE) * 0.5, -0.86, -Math.sin(RISE) * 0.5).normalize(),
  /** 一个钟头转多少度 */ TURN = 1.7;
export const turnAt = (hour: number) => ((hour < 12 ? hour + 24 : hour) - 22) * TURN * RAD;

const vertex = /* glsl */ `
/* 星星：aSpot 在天上哪儿，w 排第几（0 最亮，1 最后）；aLook 半径（度）、多亮、冷暖、自己的种子。
 * 银河：aSpot 是绕过去第几片、上下第几片，和一片占多大；流星只有一片。aKind 0 星星，1 银河，2 流星 */
attribute vec4 aSpot, aLook;
attribute float aKind;
uniform mat3 uTurn; // 银河那条带子横过来，再跟着钟点转
uniform vec4 uNight; // x 出来到第几颗，y 多亮，z 银河几成，w 走了几秒
uniform vec4 uHead, uTail; // 流星的头、尾在哪边；w 半宽（度）、多亮
uniform vec4 uHaze, uSkyK, uSkyOrb, uAfter;
uniform vec3 uAfterWay;
uniform vec2 uSkyRes;
uniform float uSkySpan;
uniform float uUnder; // 正在画水里的倒影
varying vec4 vInk; // 颜色，和盖住几成
varying vec4 vAt; // 星星：xy 离正中几个半径，z 光晕，w 一个像素是几个半径。流星：xy 离头多少像素，z 多长，w 半宽
varying vec3 vWay;
varying vec2 vUv;
flat varying float vKind;

/* 离草坡的地平线还有多高。远处的地已经淡成天色，却仍是实心的，贴着它的星星会被挡掉半颗 */
float aboveLand(vec3 d) {
  if (uHaze.w <= 0.0) return 1.0;
  vec2 way = normalize(d.xz + 1e-5), from = cameraPosition.xz;
  float along = dot(from, way), far = -along + sqrt(max(0.0, along * along - dot(from, from) + uHaze.z * uHaze.z));
  return d.y + max(cameraPosition.y, 0.0) / length(vec2(max(far, 1.0), cameraPosition.y));
}
/* 画面里多高。小块没有地平线，天色是照着画面从上到下排的，星星也跟着：下半边亮，看不见 */
float highAt(float y) { return max(uUnder, smoothstep(0.25, 0.75, 0.5 + y * uSkySpan + uSkyK.x)); }
/* 月亮近旁的天是亮的，星星淡；落日那边也是 */
float dimAt(vec3 d, float land) {
  float moon = min(1.0, uSkyOrb.w * 1.8) * exp((dot(d, uSkyOrb.xyz) - 1.0) * 48.0);
  float dusk = uAfter.w * (0.3 + 0.7 * smoothstep(-0.5, 1.0, dot(normalize(d.xz + 1e-5), uAfterWay.xy))) * exp(-max(land, 0.0) * 3.0);
  return (1.0 - 0.85 * moon) * max(0.0, 1.0 - 0.95 * dusk);
}
void main() {
  vec2 corner = position.xy;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vKind = aKind;
  vInk = vAt = vec4(0.0);
  vWay = vec3(0.0);
  vUv = vec2(0.0);
  float px = projectionMatrix[1][1] * uSkyRes.y * 0.5; // 一弧度是多少像素
  mat3 look = mat3(viewMatrix);
  if (aKind > 1.5) {
    if (uTail.w <= 0.0) return;
    vec4 a = projectionMatrix * vec4(look * uHead.xyz, 1.0), b = projectionMatrix * vec4(look * uTail.xyz, 1.0);
    if (min(a.w, b.w) < 0.05) return;
    vec2 head = a.xy / a.w * uSkyRes * 0.5, tail = b.xy / b.w * uSkyRes * 0.5, go = tail - head;
    float len = max(length(go), 1.0), wide = max(uHead.w * 0.01745 * px, 0.8), room = wide * 7.0;
    go /= len;
    float x = corner.x > 0.0 ? len : -room;
    vec2 at = head + go * x + vec2(-go.y, go.x) * corner.y * room;
    gl_Position = vec4(at / uSkyRes * 2.0, 1.0, 1.0);
    vAt = vec4(x, corner.y * room, len, wide);
    vInk = vec4(0.93, 0.96, 1.0, uTail.w);
    return;
  }
  if (aKind > 0.5) {
    if (uNight.z <= 0.0) return;
    /* 相邻的两片共用一条边，两边要算出一模一样的数，不然会露出一丝丝缝 */
    vec2 cell = aSpot.xy + step(0.0, corner);
    float a = mod(cell.x, ${ROUND}.0) * aSpot.z * 6.2831853, b = (cell.y * aSpot.w - 0.5) * ${((2 * REACH * Math.PI) / 180).toFixed(6)};
    vec3 d = uTurn * vec3(cos(a) * cos(b), sin(a) * cos(b), sin(b)), eye = look * d;
    gl_Position = projectionMatrix * vec4(eye, 1.0);
    gl_Position.z = gl_Position.w;
    vWay = d;
    vUv = cell * aSpot.zw;
    return;
  }
  /* 这一颗出来了没有 */
  float here = clamp((uNight.x - aSpot.w) * 14.0, 0.0, 1.0);
  if (here <= 0.0 || uNight.y <= 0.0) return;
  vec3 d = uTurn * aSpot.xyz, eye = look * d;
  if (eye.z > -0.05) return;
  vec4 at = projectionMatrix * vec4(eye, 1.0);
  vec2 spot = at.xy / at.w;
  if (max(abs(spot.x), abs(spot.y)) > 1.1) return;
  float land = aboveLand(d), k = here * uNight.y * highAt(spot.y) * smoothstep(0.03, 0.12, land) * dimAt(d, land);
  /* 眨眼：各眨各的，慢慢暗一点又亮回来；七颗里有一颗隔十几秒亮一下。贴着地平线空气晃，再叠一层快一点的。
   * 快慢只能是这颗星自己定死的数：跟着高低变的话，镜头一动，几百秒乘上去就全乱闪了。倒影里不眨，水自己会晃 */
  float seed = aLook.w * 6.2831853, low = uHaze.w * (1.0 - smoothstep(0.08, 0.35, land)), t = uNight.w * (1.0 - uUnder) * (0.7 + 0.6 * fract(aLook.w * 7.0));
  float calm = sin(t * 0.9 + seed) * sin(t * 0.53 + seed * 3.0), quick = sin(t * 2.3 + seed * 7.0) * sin(t * 1.37 + seed * 11.0);
  float wink = step(0.86, fract(aLook.w * 13.0)) * pow(0.5 + 0.5 * sin(t * 0.42 + seed * 5.0), 40.0);
  k *= 1.0 - 0.24 * (0.5 + 0.5 * calm) - 0.2 * low * (0.5 + 0.5 * quick);
  k *= 1.0 + 0.5 * wink;
  /* 半径几个像素。小过大半个像素的就停在那里，只是更淡 */
  float r = aLook.x * 0.01745 * px * (1.0 + 0.18 * wink), least = 0.72;
  if (r < least) {
    k *= mix(1.0, r / least, 0.8);
    r = least;
  }
  if (k < 0.012) return;
  float halo = smoothstep(0.13, 0.155, aLook.x), room = max(r + 1.5, r * (1.0 + 6.0 * halo));
  gl_Position = vec4(spot + corner * room * 2.0 / uSkyRes, 1.0, 1.0);
  vAt = vec4(corner * room / r, halo, 1.0 / r);
  vec3 ink = aLook.z > 0.0 ? mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.86, 0.72), aLook.z) : mix(vec3(0.92, 0.95, 1.0), vec3(0.66, 0.82, 1.0), -aLook.z);
  vInk = vec4(ink, min(1.0, k * aLook.y));
}
`;
const fragment = /* glsl */ `
uniform sampler2D uGalaxy;
uniform vec4 uNight, uHaze, uSkyK, uSkyOrb;
uniform vec2 uSkyRes;
uniform float uSkySpan;
uniform float uUnder;
varying vec4 vInk, vAt;
varying vec3 vWay;
varying vec2 vUv;
flat varying float vKind;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = vInk.rgb;
  float a;
  if (vKind < 0.5) {
    /* 一颗：平平的小圆点，边软一点点；最亮的几颗外面有一圈淡淡的光 */
    float r = length(vAt.xy), edge = max(vAt.w * 0.75, 0.3);
    a = smoothstep(1.0 + edge, 1.0 - edge, r);
    float glow = max(0.0, 1.0 - r / 7.0);
    a = max(a, vAt.z * 0.34 * glow * glow * glow) * vInk.a;
  } else if (vKind < 1.5) {
    vec4 t = texture2D(uGalaxy, vUv);
    vec3 d = normalize(vWay);
    float high = max(uUnder, smoothstep(0.28, 0.8, 0.5 + (gl_FragCoord.y / uSkyRes.y * 2.0 - 1.0) * uSkySpan + uSkyK.x)), land = 1.0;
    if (uHaze.w > 0.0) land = smoothstep(0.02, 0.16, d.y + max(cameraPosition.y, 0.0) / length(vec2(uHaze.z, cameraPosition.y)));
    float moon = min(1.0, uSkyOrb.w * 1.8) * exp((dot(d, uSkyOrb.xyz) - 1.0) * 30.0);
    c = t.rgb;
    a = t.a * uNight.z * high * land * (1.0 - 0.8 * moon);
    /* 撒一点点噪点，淡淡的渐变才不会一条一条的 */
    a += (grain(gl_FragCoord.xy) - 0.5) / 90.0 * smoothstep(0.0, 0.05, a);
  } else {
    /* 流星：头圆圆的，亮；尾巴越来越细、越来越淡 */
    float along = clamp(vAt.x / vAt.z, 0.0, 1.0), wide = vAt.w * pow(1.0 - along, 0.7), left = 1.0 - along;
    float body = smoothstep(wide + 0.8, max(wide - 0.8, 0.0), vAt.x < 0.0 ? length(vAt.xy) : abs(vAt.y)) * left * left;
    float glow = max(0.0, 1.0 - length(vAt.xy) / (vAt.w * 7.0));
    a = max(body, 0.4 * glow * glow * glow) * vInk.a;
    c = mix(vec3(0.62, 0.8, 1.0), c, left);
  }
  if (a <= 0.002) discard;
  /* 颜色直接写屏幕上的，连同盖住几成一起交出去；映进水里的那张小图也照这个存 */
  gl_FragColor = vec4(c * a, a);
}
`;

/** 流星：隔一阵一颗，长短快慢都不一样。时间没到就什么都没有 */
class Falling {
  private r = dice(977);
  private next = 6;
  private from = -1;
  private secs = 1;
  private bright = 1;
  private a = new T.Vector3();
  private b = new T.Vector3();
  private last = -1;
  constructor(
    private head: T.Vector4,
    private tail: T.Vector4,
  ) {}
  /** t 是走了几秒。aim 问画面上这一点朝哪边看，天太低就不给 */
  tick(t: number, bright: number, aim: (x: number, y: number) => T.Vector3 | undefined) {
    const { r, head, tail } = this;
    /* 停了很久、钟被拨过：重新等，不补 */
    if (t < this.last || t - this.last > 3) {
      this.next = t + r.of(3, 14);
      this.from = -1;
    }
    this.last = t;
    if (this.from < 0 && t >= this.next) {
      /* 多半短短一道，偶尔一道长的 */
      const long = r() ** 1.6,
        way = (r() < 0.62 ? 1 : -1) * r.of(0.85, 1),
        drop = -r.of(0.28, 0.75),
        size = lerp(0.4, 1.25, long) / Math.hypot(way, drop),
        x = r.of(-0.75, 0.75) - way * size * 0.4,
        y = r.of(0.45, 1);
      const a = aim(x, y),
        b = aim(x + way * size * 0.7, y + drop * size);
      if (a && b) {
        this.a.copy(a);
        this.b.copy(b);
        this.from = t;
        this.secs = lerp(0.75, 1.5, long) * r.of(0.85, 1.15);
        this.bright = lerp(0.7, 1, long) * r.of(0.85, 1);
      }
      this.next = t + (a && b ? 7 + 22 * r() ** 1.6 : 2);
    }
    const k = this.from < 0 ? 2 : (t - this.from) / this.secs;
    if (k >= 1 || bright <= 0) {
      if (k >= 1) this.from = -1;
      return void (tail.w = 0);
    }
    /* 头先冲出去再慢下来，尾巴跟在后面追上它；亮得快，散得慢 */
    const at = new T.Vector3(),
      ahead = 1 - (1 - k) ** 1.7,
      behind = Math.max(0, (k - 0.3) / 0.7) ** 1.7 * 0.96;
    at.lerpVectors(this.a, this.b, ahead).normalize();
    head.set(at.x, at.y, at.z, 0.066 * this.bright);
    at.lerpVectors(this.a, this.b, behind).normalize();
    tail.set(
      at.x,
      at.y,
      at.z,
      bright * this.bright * Math.min(1, k / 0.12) * soft(Math.min(1, (1 - k) / 0.4)),
    );
  }
}

/** 后台的活：一段最多几毫秒，歇一会儿再接着 */
const EACH = 2.5,
  PAUSE = 12;
/** 不急的一件事，趁闲着一小段一小段做。go(true) 是当场做完，拍照用 */
class Slowly<V> {
  private it?: Generator<void, V>;
  /** 做完了没有 */ over = false;
  constructor(
    private make: () => Generator<void, V>,
    private done: (v: V) => void,
  ) {}
  go(now = false) {
    if (this.over || (this.it && !now)) return;
    const it = (this.it ??= this.make()),
      work = () => {
        if (this.over) return;
        const until = now ? Infinity : performance.now() + EACH;
        do {
          const q = it.next();
          if (!q.done) continue;
          this.over = true;
          return this.done(q.value);
        } while (performance.now() < until);
        setTimeout(work, PAUSE);
      };
    work();
  }
}

export class Stars {
  readonly mesh: T.Mesh;
  /** 画质给几成：0 只有大一点的星星，1 是满天的，加上整条银河 */ rich = 0.5;
  private u = {
    uTurn: { value: new T.Matrix3() },
    uNight: { value: new T.Vector4() },
    uHead: { value: new T.Vector4() },
    uTail: { value: new T.Vector4() },
    uGalaxy: { value: null as T.Texture | null },
    uUnder: { value: 0 },
  };
  private fall = new Falling(this.u.uHead.value, this.u.uTail.value);
  private sow = new Slowly(scatter, ({ spot, look, kind }) => {
    const g = this.mesh.geometry as T.InstancedBufferGeometry;
    g.setAttribute("aSpot", new T.InstancedBufferAttribute(spot, 4));
    g.setAttribute("aLook", new T.InstancedBufferAttribute(look, 4));
    g.setAttribute("aKind", new T.InstancedBufferAttribute(kind, 1));
    /* 白天只是先备着，没人等它：不用为它多画一帧 */
    if (this.busy) this.redraw();
  });
  private brush = new Slowly(paintGalaxy, (px) => {
    const t = new T.DataTexture(px, ACROSS, TALL);
    t.wrapS = T.RepeatWrapping;
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    this.u.uGalaxy.value = t;
    this.redraw();
  });
  /** 星星、银河各浮出来几成：都不赶开场，备好了再慢慢出来 */ private shown = 0;
  private inked = 0;
  /** 天转到哪了，弧度 */ private turned?: number;
  private probe = new T.Vector3();
  constructor(
    eye: T.Camera,
    private redraw: () => void,
  ) {
    const g = new T.InstancedBufferGeometry(),
      card = new T.PlaneGeometry(2, 2);
    g.setAttribute("position", card.getAttribute("position"));
    g.setIndex(card.getIndex());
    g.instanceCount = 0;
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        name: "stars",
        depthWrite: false,
        toneMapped: false,
        /* 银河是从里头看的 */ side: T.DoubleSide,
        /* 和云一样，紧跟在天空后面画 */
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { ...shared, ...this.u },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 90.5;
    /* 水里的倒影是另一个镜头画的，倒着看，画面里高低不作数 */
    this.mesh.onBeforeRender = (_r, _s, camera) => void (this.u.uUnder.value = +(camera !== eye));
    this.mesh.visible = false;
  }
  /** 还在浮出来，要接着画 */ busy = false;
  /** 撒星星，趁闲着一点一点来 */
  grow(now = false) {
    this.sow.go(now);
  }
  /**
   * 每帧画之前。hour 几点，bright 有多亮（滑块、阴晴都算在里面，平常是 1），time 走了几秒，step 离上一帧几秒。
   * snap 是一步到位；posed 是正在拍照，缺什么当场备好；ready 问着色器编好了没有
   */
  frame(o: {
    hour: number;
    bright: number;
    time: number;
    step: number;
    snap: boolean;
    posed: boolean;
    camera: T.PerspectiveCamera;
    ready: () => boolean;
  }) {
    const { u } = this,
      dark = darkAt(o.hour),
      on = dark > 0 && o.bright > 0.002;
    /* 开场就是夜里：先让别的都露面，这边在后台编着色器、撒星星，备好了再慢慢浮出来 */
    const able = on && (o.posed || this.shown > 0 || o.ready());
    if (able) this.grow(o.posed);
    const set = able && this.sow.over;
    this.mesh.visible = set;
    this.busy = on && !set;
    if (!set) return;
    const snap = o.posed || (o.snap && this.shown > 0);
    this.shown = snap ? 1 : Math.min(1, this.shown + o.step / 1.4);
    /* 滑块往下拉，先少的是小星星；往上，都亮一点 */
    const most = lerp(LEAST, 1, this.rich) * Math.min(1, 0.4 + 0.6 * o.bright),
      /* 门槛留出一截，最后几颗也能全亮 */ many = Math.min(most, dark ** 1.6) * 1.075,
      river = Math.min(1, this.rich * 1.25) * soft(Math.min(1, Math.max(0, (dark - 0.55) / 0.45))) * o.bright;
    if (river > 0) this.brush.go(o.posed);
    const inked = u.uGalaxy.value && this.shown > 0;
    if (inked) this.inked = snap ? 1 : Math.min(1, this.inked + o.step / 2.4);
    this.busy = (this.shown > 0 && this.shown < 1) || (!!inked && this.inked < 1);
    u.uNight.value.set(
      many,
      Math.min(1.15, o.bright) * soft(Math.min(1, dark / 0.12)) * soft(this.shown),
      river * 0.8 * soft(this.inked),
      o.time,
    );
    (this.mesh.geometry as T.InstancedBufferGeometry).instanceCount =
      AHEAD + Math.min(MANY, Math.ceil(many * MANY));

    /* 天慢慢地转。钟点是一小格一小格走的，这里再匀一匀 */
    const to = turnAt(o.hour);
    this.turned = o.snap || this.turned === undefined ? to : to + (this.turned - to) * Math.exp(-o.step * 5);
    this.busy ||= Math.abs(this.turned - to) > 2e-4;
    u.uTurn.value.setFromMatrix4(new T.Matrix4().makeRotationAxis(AXIS, this.turned).multiply(LAID));

    const land = o.camera.position.y;
    this.fall.tick(o.time, dark > 0.5 ? Math.min(1, o.bright) * soft(this.shown) : 0, (x, y) => {
      const d = this.probe.set(x, y, 0.5).unproject(o.camera).sub(o.camera.position).normalize(),
        { x: tilt } = shared.uSkyK.value,
        { z: reach, w: wide } = shared.uHaze.value;
      if (wide > 0 && d.y + land / Math.hypot(reach, land) < 0.07) return undefined;
      return 0.5 + y * 0.46 + tilt > 0.5 ? d.clone() : undefined;
    });
  }
}
/** 银河躺平的那张图，怎么立到天上去 */
const LAID = (() => {
  const x = new T.Vector3(Math.cos(RISE), 0, Math.sin(RISE)),
    y = new T.Vector3(Math.sin(RISE), 0, -Math.cos(RISE)).multiplyScalar(Math.cos(SLOPE));
  y.y = Math.sin(SLOPE);
  return new T.Matrix4().makeBasis(x, y, new T.Vector3().crossVectors(x, y));
})();
