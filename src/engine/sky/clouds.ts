/**
 * 天上的云：两三千个圆泡泡，一个泡泡一张小方片，从远到近、从后到前叠起来，一次画完。
 *
 * 受光的是整朵云，不是一个个泡泡：明暗照着这一点在整朵云里的哪儿来算，朝光的一头亮，背光的一头暗，一路连着。
 * 鼓起来的样子靠轮廓上那道光，只给露在云外头的那几段弧（cloud-shapes.ts 的 bare）；里头的弧化开，只留一点点影子，
 * 看得出是一团团堆的，又不会一圈一圈像气球。日月在云后面时，整条轮廓都亮。
 *
 * 云在日月前面。每个泡泡看自己离日月有多近来定颜色，所以挨着的那一堆先亮，日月走开，亮就跟着传过去；
 * 边上薄，透得多，中间厚，透得少。
 * 泡泡各自慢慢挪、慢慢胀缩，云就一直在变形，不用另外算什么。
 */
import * as T from "three";
import { mistGlsl, skyGlsl } from "../material/glsl-sky";
import { shared } from "../material/shared";
import { FAMILY, layout } from "./cloud-shapes";
import type { CloudNow } from "./cloud-day";

const vertex = /* glsl */ `
attribute vec4 aSpot; // 这朵云：x 朝哪边，y 底有多高，z 有多大，w 第几层
attribute vec4 aPuff; // 这个泡泡：xy 在云里哪儿，z 半径，w 比本色深几成
attribute vec4 aKind; // x 哪一族，y 多容易出来，z 亮边几成（负的是垫底的），w 横着拉长几倍
attribute vec4 aBare; // 上半圈从右到左四段，各有几成露在云的外头
attribute vec2 aSeed; // x 这朵云的种子，y 半宽是高的几倍
uniform float uMany[7];
uniform vec4 uHaze;
uniform vec4 uForm; // x 堆多高，y 拉多长，z 多大，w 天光照出来的亮边有几成
uniform float uHalo; // 轮廓光拉到多少
uniform vec4 uGo; // x 飘到哪，y 变形变到哪，z 有多明显，w 时辰走到哪（一天一圈）
uniform vec4 uBeam; // 照着云的太阳或月亮在哪边（落到地平线下面也算），w 光有多斜
uniform float uReach; // 日月照得有多开
uniform vec3 uTint; // 离日月远一点的地方染成什么颜色
uniform vec4 uLit, uDim, uSunny; // 云的本色、暗面、挨着日月的颜色；w 各靠过去几成
varying vec2 vP;
varying vec4 vLit, vDim; // rgb 颜色；w 亮边多亮、化开以后剩几成
varying vec3 vGlow, vDir;
varying vec4 vSide; // xy 光从哪边来，z 离云底多高，w 边有多糊
varying vec4 vBare;
varying vec2 vBody; // 在整朵云里的哪儿：x 左右 -1 到 1，y 上下 -1 到 1
${mistGlsl}${skyGlsl}

/* 草坡的边在天上多高：镜头升高，它就沉下去，天边那圈云跟着沉 */
float landEdge(vec2 way) {
  vec2 from = cameraPosition.xz;
  float along = dot(from, way), far = -along + sqrt(max(0.0, along * along - dot(from, from) + uHaze.z * uHaze.z));
  return -cameraPosition.y / length(vec2(max(far, 1.0), cameraPosition.y));
}
void main() {
  float layer = aSpot.w, rim = max(aKind.z, 0.0), under = step(aKind.z, 0.0), t = uGo.y;
  float low = step(5.5, aKind.x), pale = step(4.5, aKind.x) * (1.0 - low);
  /* 这一族有几成，就出来几成；每朵自己再慢慢多一点、少一点，隔几分钟就有的散、有的聚 */
  float much = uMany[int(aKind.x + 0.5)] + 0.05 * sin(t * 0.021 + aSeed.x * 40.0) * step(0.01, uMany[int(aKind.x + 0.5)]);
  float here = clamp((much - aKind.y) * 5.0, 0.0, 1.0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (here <= 0.0 || uGo.z <= 0.0) return;

  /* 近的飘得快一点，镜头走动时也错开得多一点 */
  float way = aSpot.x + uGo.x * (0.55 + 0.45 * layer);
  vec2 flat_ = vec2(cos(way), sin(way));
  way -= dot(cameraPosition.xz, vec2(-flat_.y, flat_.x)) / (layer < 0.5 ? 700.0 : layer < 1.5 ? 240.0 : 130.0);
  flat_ = vec2(cos(way), sin(way));
  float size = aSpot.z * uForm.z, up = aSpot.y * mix(1.0, uForm.z, 0.35 * step(0.02, aSpot.y)) + landEdge(flat_) * (1.0 - smoothstep(0.0, 0.4, aSpot.y));
  vec3 eye = mat3(viewMatrix) * vec3(flat_.x * cos(up), sin(up), flat_.y * cos(up));
  if (eye.z > -0.1) return;

  /* 泡泡自己：高矮、长短跟着时辰，再各自慢慢挪、慢慢胀缩 */
  float tall = mix(uForm.x, 1.0, max(pale, low)), long_ = uForm.y * (1.0 - low), own = aSeed.x * 6.2831853, s = own + aPuff.x * 2.3;
  /* 鼓包此起彼伏：跟着时间慢慢变，也跟着钟点变，隔几个钟头再看就是另一副样子 */
  float swell = 1.0 + (sin(t * 0.017 + uGo.w * 3.0 + own + aPuff.x * 1.5) * 0.2 + sin(uGo.w * 5.0 - own * 2.0 + aPuff.x * 2.6) * 0.12) * (1.0 - max(pale, low));
  vec2 q = vec2(aPuff.x * (1.0 + 0.55 * long_), aPuff.y * tall * swell * (1.0 - 0.3 * long_));
  q += aPuff.z * vec2(sin(t * 0.11 + s * 5.0) * 0.2, sin(t * 0.083 + s * 3.0) * 0.13);
  float r = aPuff.z * (1.0 + 0.06 * sin(t * 0.13 + s * 7.0)) * mix(0.9 + 0.1 * tall, 0.92 * min(1.0, tall * swell) * (1.0 - 0.25 * long_), under * (1.0 - max(low, pale)));
  vec2 wide = r * vec2(mix(1.0, aKind.w, 0.75) * (1.0 + 0.4 * long_), (1.0 - 0.16 * long_) / mix(1.0, aKind.w, 0.25));
  vP = position.xy * 1.03;
  vec2 at = q + vP * wide;
  /* 散开、聚起来：从底下往上化，剩下的顶越来越矮。不靠泡泡变透明，不然一个个圈叠着，像一摞玻璃 */
  float gone = 1.0 - here, lift = at.y / max(tall, 0.5) - gone * 0.8;
  vBare = aBare;
  vBody = vec2(at.x / (aSeed.y * (1.0 + 0.55 * long_)), clamp(at.y / max(tall * swell, 0.4), 0.0, 1.1) * 2.0 - 1.0);
  at.y -= gone * 0.35;
  eye.xy += at * size;
  gl_Position = projectionMatrix * vec4(eye, 1.0);
  vec2 dot_ = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uSkyRes;
  gl_Position.z = gl_Position.w; // 贴在最远处，什么都能挡住它
  vDir = eye * mat3(viewMatrix);
  vec3 d = normalize(vDir);

  /* 日月在哪边，离它多近 */
  vec3 orb = mat3(viewMatrix) * uBeam.xyz;
  vec2 gap = orb.xy - eye.xy;
  float k = dot(d, uBeam.xyz), shine = uSunny.w * uBeam.w;
  float broad = exp((k - 1.0) * uReach) * shine, close = exp((k - 1.0) * 55.0) * shine;
  /* 太阳高的时候光从上面来；低了，就从它那边来，头顶的云是从下面照亮的 */
  float slant = uBeam.w * (1.0 - low);
  vec2 from = mix(vec2(0.12, 1.0), gap / (length(gap) + 0.05), slant * 0.65);
  vSide = vec4(from / max(length(from), 0.2), lift, mix(0.015, mix(0.2, 0.7, pale), max(under, pale)));

  /* 颜色：底子是云背后的天 */
  vec3 sky = skyBare(dot_, d);
  /* 远的、快散的，是整朵往天色里靠；泡泡自己一直是实的 */
  float far = 1.0 - min(layer, 1.0), body = uGo.z * (0.35 + 0.65 * here) * mix(1.0, 0.68, far) * mix(1.0, 0.5, pale);
  /* 起雾就化在雾里 */
  if (uMist.x > 0.0) {
    float fog = skyMist(d);
    sky = mix(sky, uMistInk, fog);
    body *= 1.0 - min(1.0, fog * 1.25);
  }
  vec3 lit = mix(sky, uLit.rgb, uLit.w), dim = mix(sky, uDim.rgb, uDim.w);
  /* 近着日月的一头染上它的颜色，远的一头还是自己的：一朵大云从这头到那头就有一道渐变 */
  vec3 warm = mix(uSunny.rgb, uTint, 0.3 * (1.0 - close));
  lit = mix(lit, warm, broad * 0.62);
  dim = mix(dim, warm, broad * 0.34 + close * 0.2);
  /* 每个泡泡深浅差一点点 */
  lit = mix(lit, dim, 0.07 * aPuff.w);
  vGlow = mix(sky, mix(lit, uSunny.rgb, 0.82), body);
  /* 只有刚冒头、快散完的那一下，才真的变透 */
  float open = smoothstep(0.0, 0.25, here * uGo.z);
  /* 没有日月的时候顶上一道；有了，亮边都让给挨着它的那几团 */
  vLit = vec4(mix(sky, lit, body), rim * uHalo * (uForm.w * mix(1.0, 0.5, slant) + 1.5 * broad) * mix(1.0, 0.65, far) * (0.25 + 0.75 * here));
  vDim = vec4(mix(sky, dim, body), open);
}
`;
const fragment = /* glsl */ `
uniform vec4 uBeam, uSunny;
uniform float uHalo;
varying vec2 vP;
varying vec4 vLit, vDim, vSide, vBare;
varying vec2 vBody;
varying vec3 vGlow, vDir;
void main() {
  float r = length(vP), aa = fwidth(r);
  /* 这一段弧露在云外头几成。底下半圈总是埋着的 */
  float t = (1.0 - vP.x / max(r, 1e-3)) * 1.5;
  vec4 w = max(vec4(0.0), 1.0 - abs(vec4(t, t - 1.0, t - 2.0, t - 3.0)));
  float bare = dot(vBare, w) * smoothstep(-0.25, 0.15, vP.y);
  /* 埋在里头的弧化开，不留一圈边 */
  float soft = mix(max(vSide.w, 0.5), vSide.w, smoothstep(0.02, 0.4, bare));
  float edge = 1.0 - smoothstep(1.0 - soft - aa, 1.0 + aa * 0.5, r);
  if (edge <= 0.0) discard;
  /* 明暗按整朵云走，泡泡自己只轻轻带一点 */
  float face = smoothstep(-1.05, 0.85, dot(vBody, vSide.xy) + 0.34 * dot(vP, vSide.xy));
  vec3 c = mix(vDim.rgb, vLit.rgb, 0.12 + 0.88 * face);
  float a = edge * vDim.w * smoothstep(-0.95, 0.05, vP.y) * smoothstep(-0.03, 0.36, vSide.z);
  /* 轮廓光：朝着光的那一段，从边往里很快收掉。挨着日月时整条轮廓都亮。里头的弧只留一点点 */
  vec3 d = normalize(vDir);
  float k = dot(d, uBeam.xyz), near = exp((k - 1.0) * 90.0) * uSunny.w * uBeam.w;
  float band = smoothstep(0.62 - 0.2 * uHalo, 1.0, r);
  band *= band;
  float facing = smoothstep(-0.1, 0.9, dot(vP / max(r, 1e-3), vSide.xy));
  float rim = min(1.0, band * max(facing, near) * vLit.w * (1.0 + near)) * mix(0.13, 1.0, smoothstep(0.0, 0.6, bare));
  c = mix(c, vGlow, rim);
  /* 透过来的光：边上薄，透得多 */
  c = mix(c, uSunny.rgb, near * (0.3 + 0.4 * r * r));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;
export class Clouds {
  readonly mesh: T.Mesh;
  private u = {
    uMany: { value: [0, 0, 0, 0, 0, 0, 0] },
    uForm: { value: new T.Vector4(1, 0, 1, 1) },
    uHalo: { value: 1 },
    uGo: { value: new T.Vector4() },
    uBeam: { value: new T.Vector4(0, 1, 0, 0) },
    uReach: { value: 6 },
    uTint: { value: new T.Vector3(1, 1, 1) },
    uLit: { value: new T.Vector4() },
    uDim: { value: new T.Vector4() },
    uSunny: { value: new T.Vector4() },
  };
  constructor() {
    const g = new T.InstancedBufferGeometry(),
      /* 天色是在顶点上问的，竖着变得快：方片竖着切四段，大泡泡的颜色才和背后的天对得上 */
      card = new T.PlaneGeometry(2, 2, 1, 4);
    g.setAttribute("position", card.getAttribute("position"));
    g.setIndex(card.getIndex());
    g.instanceCount = 0;
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        name: "clouds",
        depthWrite: false,
        toneMapped: false,
        /* 不排进透明的那一队：要紧跟在天空后面画，彩虹、雨丝、萤火虫都在它前面 */
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { ...shared, ...this.u },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 91;
    this.mesh.visible = false;
  }
  /** 谁照着云，见 mood.ts */ readonly beam = this.u.uBeam.value;
  /** 太阳照得开，月亮只照亮挨着它的那几团。glow 是余晖的颜色。换的那一刻两边都不亮，见 cloud-day.ts */
  by(moon: boolean, glow: T.Color) {
    this.u.uReach.value = moon ? 13 : 6;
    if (moon) this.u.uTint.value.set(0.212, 0.434, 0.871);
    else this.u.uTint.value.set(glow.r, glow.g, glow.b);
  }
  /** 云还在散开、聚起来 */ busy = false;
  /** 平时要画几张方片；阴天的低云排在最后，用得着才接着画 */ private fair = 0;
  private all = 0;
  /** 把云摆好。开场不急着做，第一次要画，或者闲下来的时候才做 */
  grow() {
    if (this.all) return;
    const spot: number[] = [],
      puff: number[] = [],
      kind: number[] = [],
      bare: number[] = [],
      seed: number[] = [];
    for (const c of layout()) {
      if (c.family !== "low") this.fair += c.puffs.length;
      const half = Math.max(...c.puffs.map((p) => Math.abs(p.x) + p.r));
      for (const p of c.puffs) {
        spot.push(c.way, c.up, c.size, c.layer);
        puff.push(p.x, p.y, p.r, p.tone);
        kind.push(FAMILY[c.family], c.rank, p.rim, c.flat);
        bare.push(...p.bare);
        seed.push(c.seed, half);
      }
    }
    const g = this.mesh.geometry as T.InstancedBufferGeometry;
    for (const [name, v, n] of [
      ["aSpot", spot, 4],
      ["aPuff", puff, 4],
      ["aKind", kind, 4],
      ["aBare", bare, 4],
      ["aSeed", seed, 2],
    ] as const)
      g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(v), n));
    this.all = seed.length / 2;
  }
  /** 每帧画之前。amount 是滑块要的多少（0.5 是平常），size 多大，rim 轮廓光，went 飘了多久，wide 有多明显，step 过了几秒，hour 几点 */
  frame(
    c: CloudNow,
    amount: number,
    size: number,
    rim: number,
    went: number,
    wide: number,
    step: number,
    hour: number,
  ) {
    const u = this.u,
      /* 滑块往上拉，本来没有的那几族也慢慢出来一点 */
      more = Math.max(0, amount - 0.5) * 2,
      most = step * 0.6;
    this.busy = false;
    c.many.forEach((v, i) => {
      const goal =
          i > 5
            ? v * 1.15 * Math.min(1, amount / 0.3)
            : Math.min(amount, 0.5) * 2 * v + more * (1.15 - v) * (i === 5 ? 0.3 : 1),
        gap = goal - u.uMany.value[i];
      /* 滑块一下拉到头、钟点一下跳过去，云也是一朵一朵散开、聚起来 */
      if (Math.abs(gap) > most) this.busy = true;
      u.uMany.value[i] += Math.max(-most, Math.min(most, gap));
    });
    this.mesh.visible = wide > 0.001 && u.uMany.value.some((v) => v > 0.001);
    if (this.mesh.visible) {
      this.grow();
      (this.mesh.geometry as T.InstancedBufferGeometry).instanceCount =
        u.uMany.value[6] > 0 ? this.all : this.fair;
    }
    u.uForm.value.set(c.tall, c.long, size, c.rim);
    u.uHalo.value = rim * 1.7;
    u.uGo.value.set(went * 0.0022, went, wide, (hour / 12) * Math.PI);
    u.uLit.value.set(c.lit.r, c.lit.g, c.lit.b, c.litK);
    u.uDim.value.set(c.dim.r, c.dim.g, c.dim.b, c.dimK);
    u.uSunny.value.set(c.sun.r, c.sun.g, c.sun.b, c.sunK);
  }
}
