import * as T from "three";
import type { TouchSet } from "../params";
import { PLOT } from "../plot";
import type { Stage } from "../stage";
import { landGlsl } from "../material/glsl-land";
import { meadowGlsl } from "../material/glsl-meadow";
import { shared } from "../material/shared";
import { offscreen, screenQuad } from "../offscreen";
import { Stalks } from "./stalks";

/** “多久站起来”到这个秒数，就当作一直留着 */
export const FOREVER = 60;

/** 图本身固定这么多格；它盖住多大一块地可以变：近看盖得小、很细，远看盖得大 */
const BASE = new T.Vector2(PLOT.width + 0.8, PLOT.depth + 0.8),
  PER_METRE = 110;

/*
 * 触摸的场：一张图管一块地，每一格是一小撮草，当成一根弹簧。
 *   A  xy 草往哪倒、倒多少（1 约等于压平），zw 正在往哪晃
 *   B  xy 留下的印子朝哪、多深，z 只记多深（两边方向相反时，插值也不会断），w 印子多老了（0 刚压，1 该站直了）
 */
const step = /* glsl */ `
precision highp float;
precision highp sampler2D;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
in vec2 vUv;
uniform sampler2D uA, uB;
uniform vec2 uSize, uTexel, uAt;
uniform vec4 uMap;                      // 换了一块地管时，旧图上的位置
uniform float uDt, uK, uC;              // 一步多久，弹簧多硬，阻尼
uniform float uWave, uDecay, uKeep;     // 带动旁边多少，印子老得多快，印子留多深
uniform float uGrassH, uSpread, uRate;
uniform vec4 uHand, uHandGo;            // xy 在哪，z 多大，w 多重；xy 从哪来，zw 速度
uniform vec4 uBall, uBallGo;            // xyz 球心，w 半径；xy 从哪来，zw 速度
uniform vec4 uBurst;                    // xy 落在哪，z 多大一圈，w 多猛
${meadowGlsl}${landGlsl}

vec2 unit(vec2 v) { return v / max(length(v), 1e-5); }
/* 离从 a 到 b 这一段路最近的那一点有多远 */
vec2 fromPath(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return p - (a + d * clamp(dot(p - a, d) / max(dot(d, d), 1e-9), 0.0, 1.0));
}
/* 印子先趴着，再慢慢站起来 */
float fade(float age) { return 1.0 - smoothstep(0.12, 1.0, age); }
vec4 grab(sampler2D t, vec2 q) {
  q = q * uMap.xy + uMap.zw;
  return all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))) ? texture(t, q) : vec4(0.0);
}
/* 这一撮草离它该在的位置偏了多少 */
vec2 swing(vec2 q) {
  q = q * uMap.xy + uMap.zw;
  vec4 b = texture(uB, q);
  return texture(uA, q).xy - b.xy * fade(b.w);
}

struct Tuft { vec2 lean, go, mark; float age; vec2 rest; };

/* 被东西压到：只会压得更低，不会把已经更低的拉起来；印子留最深的那一下，一压就重新算时间 */
void press(vec2 to, float weight, float keep, float rate, inout Tuft t) {
  float k = 1.0 - exp(-uDt * rate);
  float push = weight * smoothstep(-0.06, 0.12, length(to) - length(t.lean) * 0.92);
  float hold = weight * smoothstep(-0.04, 0.05, length(to) * uKeep * keep - length(t.rest) * 0.96);
  t.lean = mix(t.lean, to, push * k);
  t.go *= 1.0 - push * 0.8;
  if (hold * k > 0.002) {
    t.mark = mix(t.rest, to * uKeep * keep, hold * k);
    t.age = 0.0;
    t.rest = t.mark;
  }
}
void main() {
  vec2 p = (vUv - 0.5) * uSize + uAt;
  vec4 A = grab(uA, vUv), B = grab(uB, vUv);
  Tuft t = Tuft(A.xy, A.zw, B.xy, min(1.0, B.w + uDt * uDecay), vec2(0.0));
  t.rest = t.mark * fade(t.age);

  /* 弹簧。相邻的草互相带着晃：只传晃动的部分，不去抹平留下的印子 */
  vec2 o = uTexel * 3.0;
  vec2 lap = swing(vUv + vec2(o.x, 0.0)) + swing(vUv - vec2(o.x, 0.0))
    + swing(vUv + vec2(0.0, o.y)) + swing(vUv - vec2(0.0, o.y)) - 4.0 * (t.lean - B.xy * fade(B.w));
  vec2 force = uK * (t.rest - t.lean) - uC * t.go + uWave * lap;

  /* 带起的风：跑得越快，旁边的草晃得越远 */
  float ballSpeed = length(uBallGo.zw), handSpeed = length(uHandGo.zw);
  if (uBall.w > 0.0 && ballSpeed > 0.02) {
    vec2 r = p - uBall.xz;
    float q = length(r) / (uBall.w * 2.6);
    force += (unit(r) * 0.8 * ballSpeed + uBallGo.zw * 0.5) * exp(-q * q) * uSpread * 30.0;
  }
  if (uHand.w > 0.0) {
    vec2 r = p - uHand.xy;
    float q = length(r) / (uHand.z * 2.3);
    force += (unit(r) * 0.3 * handSpeed + uHandGo.zw * 0.6) * exp(-q * q) * uSpread * uHand.w * 11.0;
  }
  /* 球落地那一下，往四周推一圈 */
  if (uBurst.w > 0.0) {
    vec2 r = p - uBurst.xy;
    float q = length(r) / uBurst.z;
    force += unit(r) * q * exp(1.0 - q * q * 1.2) * uBurst.w;
  }
  t.go += force * uDt;
  t.go *= min(1.0, 26.0 / max(length(t.go), 1e-4));
  t.lean += t.go * uDt;
  if (t.age >= 1.0) t.mark = vec2(0.0);

  /* 手：顺着划的方向带倒，也往两边让 */
  if (uHand.w > 0.0) {
    vec2 r = fromPath(p, uHandGo.xy, uHand.xy);
    float w = (1.0 - smoothstep(0.42, 1.0, length(r) / uHand.z)) * min(uHand.w * 1.5, 1.0);
    if (w > 0.001) {
      vec2 along = unit(uHandGo.zw) * min(1.0, 0.18 + handSpeed * 0.68);
      vec2 aside = r / uHand.z * mix(1.0, 0.42, min(handSpeed * 3.0, 1.0));
      press((along + aside) * uHand.w * 1.25 * w, w, 0.8, uRate, t);
    }
  }
  /* 球：球面压到多低，草就得倒多少；往外让，滚过去的那一道顺着滚 */
  if (uBall.w > 0.0) {
    vec2 r = fromPath(p, uBallGo.xy, uBall.xz);
    float L = length(r), R = uBall.w, up = uBall.y - R - landHeight(p);
    float under = L < R ? up + R - sqrt(R * R - L * L) : 9.0;
    float cover = 1.0 - smoothstep(0.0, uGrassH, under);
    float side = (1.0 - smoothstep(1.0, 1.32, L / R)) * 0.34 * step(up, uGrassH) * clamp(1.0 - up / uGrassH, 0.0, 1.0);
    float k = max(cover, side);
    if (k > 0.001) {
      vec2 along = unit(uBallGo.zw) * clamp(ballSpeed * 1.6, 0.35, 1.0) * max(0.0, 1.25 - L / R);
      press(unit(r / R * 1.15 + along + 1e-4) * k * 1.55, smoothstep(0.0, 0.3, k), 1.0, 90.0, t);
    }
  }
  /* 图的四边慢慢归零，免得在边上反弹 */
  vec2 rim = smoothstep(vec2(0.0), vec2(0.06), min(vUv, 1.0 - vUv));
  float calm = mix(0.8, 1.0, rim.x * rim.y);
  t.lean *= min(1.0, 1.9 / max(length(t.lean), 1e-4)) * calm;
  t.go *= calm;
  oA = vec4(t.lean, t.go);
  oB = vec4(t.mark, length(t.mark), t.age);
}
`;

/** 这一步里手从哪到哪。on 是按得多实，still 是停着没动 */
export type HandMove = {
  x: number;
  z: number;
  px: number;
  pz: number;
  vx: number;
  vz: number;
  on: number;
  r: number;
  still: boolean;
};
/** 这一步里球从哪到哪。up 是离地多高，busy 是还在动 */
export type BallMove = {
  x: number;
  y: number;
  z: number;
  px: number;
  pz: number;
  vx: number;
  vz: number;
  r: number;
  up: number;
  busy: boolean;
};
export type Burst = { x: number; z: number; r: number; k: number };

/** 触摸的场：在显卡上一步一步推，草、花、地面都来读。没有动静时停下来，不占电脑 */
export class Touch {
  /** 场里还有动静或印子 */
  on = false;
  /** 显卡支不支持 */
  readonly ok: boolean;
  /** 这张图现在管着哪一块地：中心和大小 */
  readonly at = shared.uTouchAt.value;
  readonly size = shared.uTouchSize.value.copy(BASE);
  private a: T.WebGLRenderTarget;
  private b: T.WebGLRenderTarget;
  private world = new T.Scene();
  private eye = new T.Camera();
  private s!: TouchSet;
  private quiet = 0;
  /** 草是平常的几倍高 */ private tall = 1;
  /** 地里站着秆子（麦子、花）时才有 */ private stalks?: Stalks;
  /** 手或球压过，留下了印子。只是被震了一下的没有印子，晃完就停，不用等它慢慢站起来 */
  private marked = false;
  private u = {
    uA: { value: null as T.Texture | null },
    uB: { value: null as T.Texture | null },
    uSize: shared.uTouchSize,
    uAt: shared.uTouchAt,
    uMap: { value: new T.Vector4(1, 1, 0, 0) },
    uTexel: { value: new T.Vector2() },
    uDt: { value: 0 },
    uK: { value: 0 },
    uC: { value: 0 },
    uWave: { value: 0 },
    uDecay: { value: 0 },
    uKeep: { value: 0 },
    uGrassH: { value: 0 },
    uSpread: { value: 0 },
    uRate: { value: 34 },
    uHand: { value: new T.Vector4() },
    uHandGo: { value: new T.Vector4() },
    uBall: { value: new T.Vector4() },
    uBallGo: { value: new T.Vector4() },
    uBurst: { value: new T.Vector4() },
  };

  constructor(private stage: Stage) {
    /* 头一回摆上麦子、花丛这些有秆子的，才用得着这一份：趁闲先编好 */
    stage.spares.push(() => this.ok && !this.stalks && new Stalks(stage.renderer, this.a).brew(stage));
    const gl = stage.renderer.getContext() as WebGL2RenderingContext;
    this.ok =
      !!gl.getExtension("EXT_color_buffer_float") && gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) >= 2;
    /* 慢慢站起来要靠很小的步子累积，半精度会卡住不动，所以用全精度；不能插值的显卡退回半精度 */
    const type = gl.getExtension("OES_texture_float_linear") ? T.FloatType : T.HalfFloatType,
      w = Math.round(BASE.x * PER_METRE),
      h = Math.round(BASE.y * PER_METRE),
      make = () =>
        new T.WebGLRenderTarget(w, h, {
          count: 2,
          type,
          format: T.RGBAFormat,
          minFilter: T.LinearFilter,
          magFilter: T.LinearFilter,
          depthBuffer: false,
          generateMipmaps: false,
        });
    this.a = make();
    this.b = make();
    this.u.uTexel.value.set(1 / w, 1 / h);
    this.world.add(
      screenQuad(
        new T.ShaderMaterial({
          glslVersion: T.GLSL3,
          depthTest: false,
          depthWrite: false,
          blending: T.NoBlending,
          vertexShader: `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
          fragmentShader: step,
          uniforms: { ...shared, ...this.u },
        }),
      ),
    );
    stage.early.push(() => stage.brew(this.world, this.eye, this.b));
  }
  set(s: TouchSet, grassHeight: number) {
    this.s = { ...s };
    this.u.uGrassH.value = grassHeight * 0.95;
    /* 草越高，力臂越长：同样一碰倒得更开，回来也慢一点。平常二十厘米高的正好是 1，和从前一样 */
    this.tall = grassHeight / 0.2;
    shared.uTouchTall.value = Math.min(1.6, Math.max(0.7, this.tall ** 0.45));
    /* 梢头要走的路长了，也就倒得没那么急，不然看着是一下子跳过去的 */
    this.u.uRate.value = 34 * Math.min(1, Math.max(0.45, this.tall ** -0.9));
    shared.uTouchLook.value.set(s.sheen, s.contact, s.trail, s.flower);
  }
  /** 场上有没有秆子。没有就不算那一张 */
  stand(some: boolean) {
    if (!this.ok || some === !!this.stalks) return;
    for (const t of this.stalks?.both ?? []) t.dispose();
    this.stalks = some ? new Stalks(this.stage.renderer, this.a) : undefined;
    this.wipe(this.stalks?.both ?? []);
    shared.uStalk.value = this.stalks?.texture ?? null;
    shared.uStalkGo.value = this.stalks?.going ?? null;
  }
  /** 换一块地管，也可以换大小：图里已有的印子搬到新位置，不会跑掉。真的换了才返回 true */
  focus(x: number, z: number, scale = 1) {
    const S = this.size,
      w = BASE.x * scale,
      h = BASE.y * scale,
      cell = w / Math.round(BASE.x * PER_METRE),
      X = Math.round(x / cell) * cell,
      Z = Math.round(z / cell) * cell;
    if (Math.abs(X - this.at.x) < 1e-6 && Math.abs(Z - this.at.y) < 1e-6 && Math.abs(w - S.x) < 1e-6)
      return false;
    /* 新图上的一点，在旧图的哪里 */
    this.u.uMap.value.set(
      w / S.x,
      h / S.y,
      (X - this.at.x - w / 2) / S.x + 0.5,
      (Z - this.at.y - h / 2) / S.y + 0.5,
    );
    this.at.set(X, Z);
    S.set(w, h);
    /* 当场就搬，不能等下一步，不然会错位闪一帧 */
    if (this.on) {
      const u = this.u;
      u.uDt.value = u.uWave.value = u.uHand.value.w = u.uBall.value.w = u.uBurst.value.w = 0;
      this.run();
      this.sway(0);
    }
    this.u.uMap.value.set(1, 1, 0, 0);
    return true;
  }
  /** 这一点在不在管的范围里，留 edge 米的边 */
  covers(x: number, z: number, edge = 0.4) {
    return (
      Math.abs(x - this.at.x) < this.size.x / 2 - edge && Math.abs(z - this.at.y) < this.size.y / 2 - edge
    );
  }
  private run() {
    const { renderer: r } = this.stage;
    this.u.uA.value = this.a.textures[0];
    this.u.uB.value = this.a.textures[1];
    offscreen(r, (onto) => {
      onto(this.b);
      r.render(this.world, this.eye);
    });
    [this.a, this.b] = [this.b, this.a];
    shared.uTouchA.value = this.a.textures[0];
    shared.uTouchB.value = this.a.textures[1];
  }
  /** 秆子追着草走 dt 秒 */
  private sway(dt: number) {
    if (!this.stalks) return;
    this.stalks.run(this.a.textures[0], dt, this.u.uMap.value);
    shared.uStalk.value = this.stalks.texture;
    shared.uStalkGo.value = this.stalks.going;
  }
  /** 往前推 dt 秒。返回还有没有动静 */
  tick(dt: number, hand?: HandMove, ball?: BallMove, burst?: Burst) {
    if (!this.ok) return false;
    const { s, u } = this,
      live = s.mode === "live",
      touching = (!!hand && !hand.still) || !!ball?.busy || !!burst;
    shared.uTouchBall.value.set(ball?.x ?? 0, ball?.y ?? 0, ball?.z ?? 0, ball?.r ?? 0);
    shared.uTouch.value.y = ball?.up ?? 0;
    if (hand?.still === false || ball?.busy) this.marked = true;
    if (touching) {
      this.quiet = 0;
      if (!this.on) {
        this.on = true;
        this.wipe([this.a, this.b, ...(this.stalks?.both ?? [])]);
      }
    } else this.quiet += dt;
    if (!this.on) return false;

    const w = Math.PI * 2 * s.spring * Math.min(1.25, Math.max(0.7, this.tall ** -0.35)),
      forever = !live && s.recover >= FOREVER,
      damp = 0.95 * (1 - s.wobble) ** 1.6 + 0.05;
    this.stalks?.tune(s.spring, damp);
    const calmAfter = Math.max(1.2, 6 / (damp * w), this.stalks?.calm ?? 0),
      cell = (3 * this.size.x) / Math.round(BASE.x * PER_METRE);
    u.uK.value = w * w;
    u.uC.value = 2 * w * damp;
    u.uWave.value = s.spread > 0 ? ((0.25 + s.spread * 0.9) / cell) ** 2 : 0;
    u.uDecay.value = live ? 4 : forever ? 0 : 1 / s.recover;
    u.uKeep.value = live ? 0 : s.memory;
    u.uSpread.value = s.spread;

    /* 分成几小步走，滚得快时印子才是连着的 */
    const n = Math.min(5, Math.ceil(dt / 0.0075)),
      mix = (p: number, q: number, t: number) => p + (q - p) * t;
    u.uDt.value = dt / n;
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n;
      if (hand) {
        u.uHand.value.set(
          mix(hand.px, hand.x, b),
          mix(hand.pz, hand.z, b),
          s.size * hand.r,
          hand.on * s.force,
        );
        u.uHandGo.value.set(mix(hand.px, hand.x, a), mix(hand.pz, hand.z, a), hand.vx, hand.vz);
      } else u.uHand.value.w = 0;
      if (ball) {
        u.uBall.value.set(mix(ball.px, ball.x, b), ball.y, mix(ball.pz, ball.z, b), ball.r);
        u.uBallGo.value.set(mix(ball.px, ball.x, a), mix(ball.pz, ball.z, a), ball.vx, ball.vz);
      } else u.uBall.value.w = 0;
      if (burst) u.uBurst.value.set(burst.x, burst.z, burst.r, burst.k * s.spread);
      else u.uBurst.value.w = 0;
      this.run();
    }
    this.sway(dt);
    shared.uTouch.value.x = 1;
    /* 静下来以后：一直留着的停在原地不再算；会恢复的等全站起来再关掉 */
    const still = forever && this.quiet > calmAfter,
      gone = !forever && this.quiet > (live || !this.marked ? 0 : s.recover) + calmAfter;
    if (gone && !ball && !hand) this.clear();
    return !(still || gone);
  }
  private wipe(all: T.WebGLRenderTarget[]) {
    offscreen(this.stage.renderer, (onto) => all.forEach((t) => onto(t, "colour")));
  }
  /** 抚平：全部回到没碰过的样子，着色器里也跳过 */
  clear() {
    this.on = this.marked = false;
    this.quiet = 0;
    shared.uTouch.value.x = 0;
    shared.uTouchBall.value.w = 0;
    this.stage.sun.shadow.needsUpdate = true;
    this.stage.requestRender();
  }
}
