import * as T from "three";
import { LAMPS, lampFadeGlsl } from "../material/glsl-lamp";
import { shared } from "../material/shared";
import { LIFT, lampOn, roofMaterial } from "../material/things";
import type { DaySet } from "../params";
import { PLOT } from "../plot";
import type { Stage } from "../stage";
import type { Things } from "../things/things";
import type { Lamp } from "../things/types";
import { lampAt } from "./day";
import type { Fireflies } from "./fireflies";
import { FLY_PX } from "./fireflies";
import { offscreen, type Onto } from "../offscreen";

/** 光照图：每像素想要多细（米），最多多少像素，最多多少盏灯 */
const CELL = 0.03,
  MOST = 1024,
  MANY = 256,
  /** 东西正在长、正在收：挡光的图隔这么多毫秒重看一遍。光照图本身很快，灯在亮、在灭的时候每帧都画 */ REST = 90,
  /** 灯的“照多远”是亮度掉到一半的地方；全暗下来要走这么多倍 */ FULL = 2.45;

type Bulb = {
  x: number;
  y: number;
  z: number;
  r: number;
  hue: T.Color;
  power: number;
  body: number;
  /** 窗户朝外的方向，不是窗户就是 0、0 */ out: [number, number];
  flame: number;
  /** 这一刻亮到几成 */ up: number;
  /** 跟着哪一块长、哪一块收，见 things.follow。还没搭起来就先没有 */ on?: ReturnType<Things["follow"]>;
};

/* 每盏灯往图上洒一团光。往灯那边走几十步，碰到石头、柱子就挡掉，灯下才有影子。离灯三十厘米以内不算，不然灯笼自己的顶和座会把光全挡住 */
const poolVertex = /* glsl */ `
attribute vec4 aLamp, aHue;
uniform vec4 uAt;
varying vec2 vP;
varying vec4 vLamp, vHue;
void main() {
  vLamp = aLamp;
  vHue = aHue;
  vP = aLamp.xz + position.xy * aLamp.w;
  gl_Position = vec4((vP - uAt.xy) * uAt.zw * 2.0, 0.0, 1.0);
}
`;
const poolFragment = /* glsl */ `
uniform vec4 uAt;
uniform vec3 uK; // x 影子多浓，y 多暖，z 是不是草坡
uniform sampler2D uRoof, uMeadow;
uniform vec4 uMeadowAt;
varying vec2 vP;
varying vec4 vLamp, vHue;
${lampFadeGlsl}
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float blocked(vec3 a, vec3 b, float j) {
  float D = max(distance(a.xz, b.xz), 1e-3), end = 1.0 - min(0.95, 0.3 / D), most = 0.0;
  for (int i = 0; i < 26; i++) {
    float t = (float(i) + j) / 26.0 * end;
    vec3 s = mix(a, b, t);
    vec2 g = texture2D(uRoof, (s.xz - uAt.xy) * uAt.zw + 0.5).rg;
    if (g.r <= 0.0) continue;
    float top = g.r - ${LIFT}.0, low = ${LIFT}.0 - g.g;
    most = max(most, smoothstep(-0.05, 0.02, s.y - low) * smoothstep(-0.03, 0.05, top - s.y));
  }
  return most;
}
void main() {
  float ground = uK.z > 0.5 ? texture2D(uMeadow, vP * uMeadowAt.x + 0.5).b * uMeadowAt.y : 0.0;
  vec3 p = vec3(vP.x, ground + 0.07, vP.y), v = vLamp.xyz - p;
  float d = length(v), x = d / vLamp.w;
  if (x >= 1.0) discard;
  float face = mix(clamp(v.y / d, 0.0, 1.0), 1.0, 0.55), dark = 0.0;
  if (uK.x > 0.0) {
    float n = noise(gl_FragCoord.xy);
    /* 灯不是一个点：取三处，影子的边就是软的 */
    for (int i = 0; i < 3; i++) {
      float a = 6.2831853 * (float(i) + n) / 3.0;
      dark += blocked(p, vLamp.xyz + vec3(cos(a), 0.0, sin(a)) * 0.07, fract(n + float(i) * 0.618));
    }
    dark *= uK.x / 3.0;
  }
  gl_FragColor = vec4(lampHue(vHue.rgb, x, uK.y) * lampFade(x) * face * vHue.w * (1.0 - dark), 0.0);
}
`;
/* 灯芯外面那一圈光晕 */
const haloVertex = /* glsl */ `
attribute vec4 aLamp, aHue;
attribute vec4 aBody; // x 灯罩多大，yz 窗户朝哪，w 是不是火
uniform float uSize;
varying vec2 vQ;
varying vec4 vHue;
varying float vCore;
void main() {
  vQ = position.xy;
  vHue = aHue;
  vCore = 1.0 - aBody.w;
  /* 窗户只有正面看得见光晕，快转到侧面时就淡掉 */
  if (dot(aBody.yz, aBody.yz) > 0.5) vHue.w *= smoothstep(0.22, 0.7, dot(normalize(cameraPosition.xz - aLamp.xz), aBody.yz));
  vec4 m = viewMatrix * vec4(aLamp.xyz, 1.0);
  /* 往镜头这边挪一点，灯罩的框才不会把它切开 */
  float far = max(0.2, -m.z), near = 1.0 - min(0.5, max(0.14, aBody.x + 0.03) / far);
  m.xyz *= near;
  /* 挪近了会显得大，缩回来 */
  m.xy += position.xy * uSize * clamp(aLamp.w * 0.17, 0.14, 0.6) * near / (1.0 - min(0.5, 0.14 / far));
  gl_Position = projectionMatrix * m;
}
`;
const haloFragment = /* glsl */ `
uniform vec2 uBright;
varying vec2 vQ;
varying vec4 vHue;
varying float vCore;
void main() {
  float r = length(vQ);
  if (r >= 1.0) discard;
  float wide = pow(1.0 - r, 2.8) * 0.3, core = exp(-r * r * 46.0) * 0.55 * vCore;
  gl_FragColor = vec4((vHue.rgb * vec3(1.0, 0.72, 0.42) * wide + mix(vHue.rgb, vec3(1.0, 0.86, 0.5), 0.4) * core) * uBright.x * vHue.w, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * 一圈几十扇窗的大房子，会把最近的那几盏全占满，门口的石灯笼就轮不上了。所以窗户往后让：
 * 平常让半米；背对镜头的让三米，它照亮的墙这会儿看不见
 */
const yields = ({ x, z, out: [a, b] }: Bulb, eye: T.Vector3) => {
  if (!a && !b) return 0;
  const [u, v] = [eye.x - x, eye.z - z],
    facing = (a * u + b * v) / Math.max(0.01, Math.hypot(u, v)),
    t = Math.min(1, Math.max(0, (0.15 - facing) / 0.5));
  return 0.5 + 2.5 * t * t * (3 - 2 * t);
};
/** 会发光的东西：灯笼、路灯、窗户。天黑前慢慢亮起来，照亮周围的草、地、石头和墙 */
export class Lamplight {
  /** 石头、墙和树最多同时被几盏灯照着。草和地面查图，多少盏都一样快 */ most = LAMPS;
  private bulbs = new Map<Lamp, Bulb>();
  /** 正跟着东西一起收掉的 */ private going: Bulb[] = [];
  private level = 0;
  private s?: DaySet;
  private made = "";
  private drawnAt = -1e9;
  private map?: T.WebGLRenderTarget;
  private roof?: T.WebGLRenderTarget;
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pools = new T.Scene();
  private halo: T.Mesh;
  private lamp = new T.InstancedBufferAttribute(new Float32Array(MANY * 4), 4);
  private hue = new T.InstancedBufferAttribute(new Float32Array(MANY * 4), 4);
  private body = new T.InstancedBufferAttribute(new Float32Array(MANY * 4), 4);
  private u = {
    uAt: { value: new T.Vector4() },
    uK: { value: new T.Vector3() },
    uRoof: { value: null as T.Texture | null },
    uMeadow: shared.uMeadow,
    uMeadowAt: shared.uMeadowAt,
    uSize: { value: 1 },
    uBright: { value: new T.Vector2() },
  };
  private seen = -1;

  constructor(
    private stage: Stage,
    private things: Things,
    /** 东西站的地方有多高：和摆它们时问的是同一个 */ private high: (x: number, z: number) => number,
    private flies: Fireflies,
  ) {
    const g = new T.InstancedBufferGeometry(),
      q = new T.PlaneGeometry(2, 2);
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    g.setAttribute("aLamp", this.lamp);
    g.setAttribute("aHue", this.hue);
    g.setAttribute("aBody", this.body);
    g.instanceCount = 0;
    const make = (
      vertexShader: string,
      fragmentShader: string,
      depthTest: boolean,
      blendSrc: T.BlendingSrcFactor,
    ) => {
      const m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms: this.u,
          transparent: true,
          depthWrite: false,
          depthTest,
          blending: T.CustomBlending,
          blendSrc,
          blendDst: T.OneFactor,
          toneMapped: false,
          side: T.DoubleSide,
        }),
      );
      m.frustumCulled = false;
      return m;
    };
    this.pools.add(make(poolVertex, poolFragment, false, T.OneFactor));
    /* 光晕叠在亮的地方就少加一点，墙不会被它冲成白的 */
    this.halo = make(haloVertex, haloFragment, true, T.OneMinusDstColorFactor);
    this.halo.renderOrder = 7;
    this.halo.visible = false;
    stage.scene.add(this.halo);
    stage.redo.push(() => (this.made = ""));
    stage.spares.push(() => {
      const r = stage.renderer,
        tiny = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
      offscreen(r, (onto) => {
        onto(tiny);
        r.compile(this.pools, this.cam);
      });
      tiny.dispose();
    });
  }
  /** 几点了、灯怎么调 */
  /** plain 是默认光掺了几成：那时候灯是不亮的 */
  set(day: DaySet, hour: number, plain = 0) {
    this.s = day;
    this.level = lampAt(hour) * (1 - plain);
    lampOn.value = this.level * Math.min(1.4, 0.5 + 0.5 * day.lamp);
  }
  /** 火苗正歪着、矮着：光也跟着挪多少、亮几成。由 app/alive.ts 接上 */
  glow?: (l: Lamp) => { x: number; z: number; k: number } | undefined;
  private flick = false;
  private flicked = false;
  /** 场上的灯变了就重新数一遍。新来的跟着它那一件一起亮，走掉的留到那一件收完。返回这一刻的每一盏 */
  private gather(now: number) {
    if (this.seen !== this.things.changes) {
      this.seen = this.things.changes;
      const old = this.bulbs;
      this.bulbs = new Map();
      for (const p of this.things.list)
        for (const l of p.laid.lamps ?? []) {
          const was = old.get(l),
            /* 那一件正在原地重长：旧的那盏跟着旧的收，新的从头亮 */
            b = was?.on?.leaving() ? this.bulb(l) : (was ?? this.bulb(l));
          b.on ??= this.things.follow(p.id, new T.Vector3(b.x, b.y, b.z));
          this.bulbs.set(l, b);
          if (b === was) old.delete(l);
        }
      for (const b of old.values()) if (b.on?.leaving()) this.going.push(b);
    }
    const all = [...this.bulbs.values(), ...this.going].slice(0, MANY);
    /* 眼睛看暗处最灵：亮度匀着减，看上去是最后几帧一下子灭掉。乘方一下，亮和灭才都是匀的 */
    for (const b of all) b.up = (b.on?.grown(now) ?? 0) ** 2.2;
    const was = this.flick;
    this.flick = false;
    if (this.glow)
      for (const [l, b] of this.bulbs) {
        if (!l.flame) continue;
        const q = this.glow(l);
        b.x = l.x + (q?.x ?? 0);
        b.z = l.z + (q?.z ?? 0);
        b.power = l.power * (q?.k ?? 1);
        if (q) this.flick = true;
      }
    /* 火苗刚站稳的那一帧还要再画一遍，光才回到原处 */
    this.flicked = was || this.flick;
    this.going = this.going.filter((b) => b.up > 0);
    return all.filter((b) => b.up > 0 || !b.on?.leaving());
  }
  private bulb(l: Lamp): Bulb {
    return {
      x: l.x,
      y: l.y + this.high(l.x, l.z),
      z: l.z,
      r: l.r,
      hue: new T.Color(l.colour),
      power: l.power,
      body: l.body ?? 0,
      out: l.face === undefined ? [0, 0] : [Math.sin(l.face), Math.cos(l.face)],
      flame: l.flame ? 1 : 0,
      up: 0,
    };
  }
  /** 每帧画之前。spot 是镜头看着哪；wide 是草坡开着，正在收的也算 */
  frame(spot: { x: number; z: number }, wide: boolean) {
    const s = this.s!,
      now = performance.now(),
      bulbs = this.gather(now),
      on = this.level > 0.004 && s.lamp > 0 && bulbs.length > 0;
    this.halo.visible = on && s.lampHalo > 0;
    if (!on) {
      shared.uLampK.value.x = 0;
      if (this.map && !bulbs.length) this.drop();
      return;
    }
    const reach = (b: Bulb) => b.r * FULL * s.lampReach;
    bulbs.forEach((b, i) => {
      this.lamp.setXYZW(i, b.x, b.y, b.z, reach(b));
      this.hue.setXYZW(i, b.hue.r, b.hue.g, b.hue.b, b.power * b.up);
      this.body.setXYZW(i, b.body, ...b.out, b.flame);
    });
    (this.halo.geometry as T.InstancedBufferGeometry).instanceCount = bulbs.length;

    /* 离镜头最近的几盏，直接照石头、墙和树。排在末尾的淡一点，换灯时不会一闪 */
    const eye = this.stage.camera.position,
      near = bulbs
        .filter((b) => b.up > 0)
        .map((b) => ({
          b,
          d: Math.max(0, Math.hypot(b.x - spot.x, b.z - spot.z) - reach(b) * 0.5) + yields(b, eye),
        }))
        .sort((p, q) => p.d - q.d),
      most = Math.min(LAMPS, Math.round(this.most)),
      last = near[most]?.d ?? Infinity;
    shared.uLamps.value.forEach((v, i) => {
      const n = i < most ? near[i] : undefined;
      if (!n) {
        v.set(0, 0, 0, 0);
        return;
      }
      const { b, d } = n,
        k = last === Infinity ? 1 : Math.min(1, (last - d) / Math.max(0.4, last * 0.25));
      v.set(b.x, b.y, b.z, reach(b));
      shared.uLampHue.value[i].set(b.hue.r, b.hue.g, b.hue.b, b.power * b.up * k);
      /* 火头上没有盖，四面八方都照 */
      shared.uLampOut.value[i].set(b.flame ? 9 : b.out[0], b.flame ? 0 : b.out[1]);
    });
    const key = JSON.stringify([
      this.things.changes,
      s.lampReach,
      s.lampWarm,
      s.lampShade,
      wide,
      /* 草坡正在起伏：地高了低了，光落的地方也跟着变 */ wide ? shared.uMeadowAt.value.y : 0,
    ]);
    if (key !== this.made && (this.made === "" || !this.things.busy || now - this.drawnAt > REST)) {
      this.made = key;
      this.drawnAt = now;
      this.draw(bulbs, wide, true);
    } else if (this.flicked || bulbs.some((b) => b.up > 0 && b.up < 1)) this.draw(bulbs, wide, false);
    shared.uLampK.value.set(this.level * s.lamp * 1.5, 0.34, s.lampWarm, 0);
    this.u.uBright.value.set(this.level * s.lampHalo * Math.min(1.5, s.lamp), 0);
    this.halo.updateMatrixWorld();
    this.send(this.lamp, this.hue, this.body);
  }
  /** 只传真有灯的那几格：图是照最多二百多盏留的地方，整份传一遍要二十几 KB，每帧都传 */
  private send(...list: T.InstancedBufferAttribute[]) {
    for (const a of list) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, (this.halo.geometry as T.InstancedBufferGeometry).instanceCount * 4);
      a.needsUpdate = true;
    }
  }
  private drop() {
    this.map?.dispose();
    this.roof?.dispose();
    this.map = this.roof = undefined;
    this.made = "";
    this.flies.paper = undefined;
  }
  /** shade 是要不要把挡光的东西也重看一遍；只是灯亮了一点暗了一点，就接着用上次的 */
  private draw(bulbs: Bulb[], wide: boolean, shade: boolean) {
    const s = this.s!,
      r = this.stage.renderer;
    /* 图正好罩住所有灯照得到的地方 */
    let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
    for (const b of bulbs) {
      const R = b.r * FULL * s.lampReach;
      x0 = Math.min(x0, b.x - R);
      x1 = Math.max(x1, b.x + R);
      z0 = Math.min(z0, b.z - R);
      z1 = Math.max(z1, b.z + R);
    }
    if (!wide) {
      const w = PLOT.width / 2 + 0.4,
        d = PLOT.depth / 2 + 0.4;
      x0 = Math.max(x0, -w);
      x1 = Math.min(x1, w);
      z0 = Math.max(z0, -d);
      z1 = Math.min(z1, d);
    }
    const W = Math.max(0.5, x1 - x0),
      H = Math.max(0.5, z1 - z0),
      px = (v: number) => Math.min(MOST, Math.max(FLY_PX, Math.ceil(v / CELL / 64) * 64)),
      w = px(W),
      h = px(H),
      all = h + 2 + FLY_PX;
    if (!this.map || this.map.width !== w || this.map.height !== all) {
      this.map?.dispose();
      this.roof?.dispose();
      const o = { type: T.HalfFloatType, depthBuffer: false } as const;
      this.map = new T.WebGLRenderTarget(w, all, o);
      this.roof = new T.WebGLRenderTarget(w, h, { ...o, format: T.RGFormat });
      this.u.uRoof.value = this.roof.texture;
      this.flies.paper = { map: this.map, y: h + 2 };
      shade = true;
    }
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      at = new T.Vector4(cx, cz, 1 / W, 1 / H);
    /* 罩的地方变了，挡光的图也得跟着换 */
    shade ||= !at.equals(this.u.uAt.value);
    this.u.uAt.value.copy(at);
    this.u.uK.value.set(s.lampShade, s.lampWarm, wide ? 1 : 0);
    shared.uLampAt.value.copy(this.u.uAt.value);
    shared.uLampTile.value.set(0, 0, 1, h / all);
    offscreen(r, (onto) => this.pour(onto, { cx, cz, W, H, w, h, shade }));
  }
  private pour(
    onto: Onto,
    o: { cx: number; cz: number; W: number; H: number; w: number; h: number; shade: boolean },
  ) {
    const { cx, cz, W, H, w, h } = o,
      r = this.stage.renderer;
    /* 从下往上看，记下每一处东西的底有多低、顶有多高 */
    if (o.shade && this.s!.lampShade > 0) {
      const { cam } = this;
      Object.assign(cam, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2, near: 0, far: 200 });
      cam.matrixAutoUpdate = false;
      cam.matrix
        .makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, -1, 0))
        .setPosition(cx, -100, cz);
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();
      onto(this.roof!, "colour");
      this.things.asSolid(roofMaterial(LIFT), cam, (what) => r.render(what, cam));
    }
    const m = this.map!;
    m.viewport.set(0, 0, w, h);
    m.scissor.set(0, 0, w, h);
    m.scissorTest = true;
    onto(m, "colour");
    /* 刚写进去的亮度这就要用：不说一声，画的还是上一帧的。刚打开时卡一下，上一帧就是全黑的 */
    this.send(this.lamp, this.hue);
    r.render(this.pools, this.cam);
  }
}
