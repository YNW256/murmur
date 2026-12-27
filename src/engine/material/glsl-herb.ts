import { BLOOMS } from "../grass/herbs/shape";

/** 最远处留下几成的丛 */
export const KEEP = 0.42;
/**
 * 小草：一丛里每片叶子朝哪、多长、怎么弯，都从这一丛自己的随机数现算。
 * 网格里只有“第几片、沿长几成、离中线多远”（grass/herbs/shape.ts），一种小草一份，却没有两丛一样的。
 * 坐标按丛自己的来：x 往旁边，y 朝上，z 朝外（背后是石头的话），宽叶长一米就是 1。
 */
export const herbGlsl = /* glsl */ `
attribute vec3 aTo;    // 退到下一级时该站在哪
attribute vec4 aPart;  // x 第几片，y 是什么（0 叶，1 花茎，2 花瓣，3 花心），z 第几圈，加上两倍的第几级，w 第几朵花
attribute vec4 aSpot;  // 根在哪，w 长到几成
attribute vec4 aForm;  // x 朝哪，y 一份长多少米，z 叶子拉长几倍，w 背后靠着东西几成
attribute vec4 aHue;   // 主色，w 这一丛的随机数
attribute vec3 aLay;   // xy 坡往哪斜，z 是哪一种
uniform vec3 uEye;
uniform vec3 uSunX, uSunY;
uniform vec4 uHerbLod; // xy 两次换级各在多远，zw 从多远开始收、收到多远没有
uniform vec4 uGrounded, uSeason;
#ifndef DEPTH_PASS
varying vec3 vHerb; // 见 glsl-season.ts
#endif

float herbKeep(float far) { return mix(1.0, ${KEEP}, smoothstep(uHerbLod.y * 0.9, uHerbLod.y * 2.4, far)); }
float herbDice(float n) { return fract(sin(aHue.w * 91.7 + n * 12.9898 + 4.1) * 43758.5453); }
/* 一片叶子：从 base 往 along 长，叶面朝 face，cross 是宽的那一边 */
struct Blade { vec3 base, along, face, cross; float len, wide, lift, droop, lit, luck; };

/* 立着的宽叶。背后靠着石头，就在一个竖面里张开，像一把扇子；空地上的朝四面长 */
Blade broadLeaf(float k, float back) {
  float n = 3.0 + floor(herbDice(1.0) * 2.6), i = k * 5.0, s = k / (n - 1.0) - 0.5;
  /* 每两片之间隔得开，剪影才是一只张开的手；整丛再歪一点 */
  float a = s * (n - 1.0) * (0.5 + 0.16 * herbDice(2.0)) + (herbDice(i + 3.0) - 0.5) * 0.3 + (herbDice(9.0) - 0.5) * 0.5, mid = 1.0 - abs(s) * 1.1;
  float side = mod(k, 2.0) < 0.5 ? 1.0 : -1.0, o = 0.1 + 0.3 * herbDice(i + 4.0) + 0.24 * abs(s);
  o = mix(side * o, o, back);
  Blade b;
  b.luck = herbDice(i + 5.0);
  b.along = normalize(vec3(sin(a), cos(a), o));
  b.face = vec3(-sin(a) * 0.3, 0.3, o < 0.0 ? -1.0 : 1.0);
  b.len = (0.5 + 0.6 * mid) * (0.86 + 0.28 * b.luck) * aForm.z * step(k, n - 0.5);
  b.wide = b.len * (0.162 + 0.036 * herbDice(i + 6.0)) / sqrt(max(aForm.z, 0.5));
  b.base = vec3(s * 0.16, 0.0, o * 0.1);
  b.lift = 0.1;
  b.droop = 0.02 + 0.1 * abs(o);
  b.lit = 0.5 + mid * 0.26 + (b.luck - 0.5) * 0.34;
  return b;
}
/* 贴地的圆叶：外面一圈摊平，中间几片嫩的抬起来 */
Blade roundLeaf(float k, float ring, float back) {
  bool top = ring > 0.5;
  float n = top ? 3.0 : 5.0 + floor(herbDice(8.0) * 1.7), i = (k + ring * 8.0) * 5.0 + 20.0;
  float a = (k + (herbDice(i) - 0.5) * 0.5) / n * 6.2832 + aHue.w * 6.2832 + ring * 0.6, up = top ? 0.5 + 0.35 * herbDice(i + 1.0) : 0.1 + 0.24 * herbDice(i + 1.0);
  Blade b;
  b.luck = herbDice(i + 2.0);
  vec2 way = vec2(cos(a), sin(a));
  b.along = vec3(way.x * cos(up), sin(up), way.y * cos(up));
  b.face = vec3(-way.x * sin(up), cos(up), -way.y * sin(up));
  /* 靠着石头的整丛往外倾一点，从旁边看也看得到叶面 */
  float t = 0.3 * back, c = cos(t), s = sin(t);
  mat2 tip = mat2(c, s, -s, c);
  b.along.yz = tip * b.along.yz;
  b.face.yz = tip * b.face.yz;
  b.len = (top ? 0.72 : 1.05) * (0.82 + 0.36 * b.luck) * step(k, n - 0.5);
  b.wide = b.len * (0.43 + 0.05 * herbDice(i + 3.0));
  b.base = vec3(0.0, top ? 0.16 : 0.09, 0.0);
  b.lift = 0.13;
  b.droop = top ? 0.1 : 0.14;
  b.lit = (top ? 0.92 : 0.46) + (b.luck - 0.5) * 0.3;
  return b;
}
/* 叶子上的一点：p 是沿长几成、离中线多远 */
vec3 onBlade(Blade b, vec3 p) {
  return b.base + b.along * (b.len * p.x) + b.cross * (b.wide * p.y)
    + b.face * b.len * (b.lift * sin(3.14159 * p.x) - b.droop * p.x * p.x);
}
`;
/** 每种小草一份有多长，米。宽叶是一片叶子的长，圆叶是一朵的半径 */
export const UNIT = [0.195, 0.077, 0.068] as const;
/** 写在 main 里：算出 at（丛自己的坐标）、朝向、颜色，和这片叶子的根 */
export const herbMain = /* glsl */ `
  float herbLevel = floor(aPart.z * 0.5), herbRing = aPart.z - herbLevel * 2.0;
  vec3 herbFace, herbBase, herbWide = vec3(1.0, 0.0, 0.0);
  float herbTall, herbLuck;
  {
    vec3 root = aSpot.xyz;
    vec2 tilt = aLay.xy;
    if (uMeadowAt.y > 0.0) {
      float h = meadowAt(root.xz).b;
      vec3 up = meadowUpFast(root.xz, h);
      root.y += h - meadowSunk() * step(2.75, max(abs(root.x), abs(root.z) + 0.9));
      tilt += up.xz / up.y;
    }
    /* 小的一丛，走近了才看得清，提早换成粗的。grass/herbs/herbs.ts 里挑级用的是同样的算法 */
    float far = distance(uEye, root) / clamp(aForm.y * (aLay.z < 0.5 ? ${(1 / 0.195).toFixed(2)} : ${(1 / 0.077).toFixed(2)}), 0.45, 1.0), near = herbLevel < 0.5 ? uHerbLod.x : uHerbLod.y;
    float morph = herbLevel < 1.5 ? smoothstep(near * 0.62, near * 0.9, far) : 0.0;
    /* 远了慢慢少留几丛，要走的先缩下去，留下的大一点：和草坡上的草一样 */
    float keep = herbKeep(far), stays = smoothstep(0.0, 0.1, keep - aHue.w * 0.92);
    float S = aForm.y * aSpot.w * stays * pow(keep, -0.22) * (1.0 - smoothstep(uHerbLod.z, uHerbLod.w, far));
    /* 草坡铺开、收回时，地块外面的跟着前沿长 */
    if (uMeadowAt.y > 0.0 && uMeadowAt.y < 1.0 && max(abs(root.x), abs(root.z) + 0.9) > 2.7) S *= smoothstep(0.0, 1.0, meadowIn(root.xz) / 2.5);
    if (S < 1e-4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p = mix(position, aTo, morph), up = normalize(vec3(tilt.x * 0.8, 1.0, tilt.y * 0.8));
    vec3 z = vec3(sin(aForm.x), 0.0, cos(aForm.x));
    z = normalize(z - up * dot(z, up));
    M = mat4(vec4(cross(up, z) * S, 0.0), vec4(up * S, 0.0), vec4(z * S, 0.0), vec4(root - up * 0.02 * (1.0 - min(1.0, aSpot.w)), 1.0));

    vec3 main = aHue.rgb, deep = main * vec3(0.42, 0.7, 1.08), light = main * vec3(1.66, 1.36, 1.4);
    herbBase = vec3(0.0);
    herbTall = 1.0;
    if (aPart.y < 0.5) {
      Blade b;
      if (aLay.z < 0.5) b = broadLeaf(aPart.x, aForm.w);
      else b = roundLeaf(aPart.x, herbRing, aForm.w);
      b.face = normalize(b.face - b.along * dot(b.face, b.along));
      b.cross = cross(b.face, b.along);
      if (b.len < 1e-3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      /* 叶面往镜头这边转一点，宽叶才总是饱满的；远处的更不许侧着细成一根刺 */
      if (aLay.z < 0.5) {
        vec3 see = normalize(transpose(mat3(M)) * (uEye - root)), wide = cross(b.along, see);
        float l = length(wide);
        if (l > 0.1) {
          wide *= (dot(wide, b.cross) < 0.0 ? -1.0 : 1.0) / l;
          b.cross = normalize(mix(b.cross, wide, 0.4 + 0.4 * smoothstep(2.5, 9.0, far)));
          b.face = cross(b.along, b.cross);
        }
      }
      at = onBlade(b, p);
      herbBase = b.base;
      herbWide = b.cross;
      herbTall = b.len;
      herbLuck = b.luck;
      float slope = b.lift * 3.14159 * cos(3.14159 * p.x) - 2.0 * b.droop * p.x;
      herbFace = normalize(b.face - b.along * slope - b.cross * p.y * 0.4);
      /* 正反面整片一起定：一个点一个点地定，叶子当中会翻出一道横杠 */
      if (b.face.y < 0.0) herbFace = -herbFace;
      vec3 puff = normalize(vec3(b.along.x * 0.4, 1.0, b.along.z * 0.4 + 0.15 * aForm.w));
      herbFace = normalize(mix(puff, herbFace, 0.34));
      /* 一片一个主色：根深、尖浅；上层亮，压在底下的暗 */
      vec3 body = b.lit < 0.5 ? mix(deep, main, b.lit * 2.0) : mix(main, light, b.lit * 2.0 - 1.0);
      float t = smoothstep(0.0, 1.0, p.x);
      ink = mix(mix(body, deep, aLay.z < 0.5 ? 0.66 : 0.5), mix(body, light, 0.25 + b.lit * 0.3), t);
    } else {
      /* 小花：细细的茎往外斜着长，顶上五瓣 */
      float f = aPart.w, many = 1.0 + floor(herbDice(60.0) * ${(BLOOMS - 0.01).toFixed(2)}), a = aHue.w * 6.2832 + f * 2.3 + herbDice(61.0 + f), tall = 1.9 + 0.9 * herbDice(64.0 + f);
      if (f > many - 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec3 way = vec3(cos(a), 0.0, sin(a) * mix(1.0, 0.6, aForm.w) + 0.4 * aForm.w), top = way * 0.62 + vec3(0.0, tall, 0.0);
      vec3 n = normalize(vec3(0.0, 1.0, 0.0) + way * 0.5 + vec3(0.0, 0.0, 0.35 * aForm.w)), u = normalize(cross(n, vec3(0.3, 0.1, 1.0))), v = cross(n, u);
      float big = 1.0 + 0.3 * herbDice(67.0 + f);
      herbTall = tall;
      herbLuck = herbDice(70.0 + f);
      if (aPart.y < 1.5) {
        vec3 see = transpose(mat3(M)) * (uEye - root), side = normalize(vec3(see.z, 0.0, -see.x) + 1e-5);
        at = vec3(way.x * 0.62 * p.x * p.x, tall * p.x + 0.05, way.z * 0.62 * p.x * p.x) + side * p.y * 0.036 * (1.0 - morph * step(0.5, herbLevel));
        herbFace = vec3(0.0, 1.0, 0.0);
        ink = mix(deep, main, 0.3 + 0.7 * p.x);
      } else if (aPart.y < 2.5) {
        float c = (aPart.x + 0.3 * f) / 5.0 * 6.2832;
        vec3 d = u * cos(c) + v * sin(c), e = cross(n, d);
        at = top + (d * (0.07 + 0.42 * p.x) + e * p.y * 0.215 + n * (0.1 * p.x * p.x + 0.05 * p.z * p.x + 0.03)) * big;
        herbFace = normalize(n + d * 0.25);
        ink = mix(vec3(0.9, 0.83, 0.66), vec3(0.97, 0.94, 0.84), p.x);
        herbLuck = -1.0;
      } else {
        at = top + (u * p.x + v * p.y) * 0.13 * big * (1.0 - 0.6 * morph * step(0.5, herbLevel)) + n * (0.03 + 0.09 * p.z) * big;
        herbFace = normalize(n + (u * p.x + v * p.y) * 0.5);
        ink = vec3(0.92, 0.62, 0.12);
      }
      herbWide = u;
    }
#ifndef DEPTH_PASS
    /* 躺着的叶子托得住雪，花瓣上的滑掉 */
    vHerb = vec3(p.x, p.y, aPart.y > 0.5 ? -1.0 : uSeason.y * 1.25 - 0.62 + 0.75 * (aLay.z < 0.5 ? 0.0 : 0.55) + 0.55 * (fract(herbLuck * 17.3) - 0.35));
#endif
    /* 挨着东西的根部跟着它一起沉下去（贴地阴影，和 surface.ts 的 grounded 是同一层）；空地上的只沉一点 */
    float h = max(at.y, 0.0) * S, shut = uGrounded.x * mix(0.25, 0.7, aForm.w) * exp(-h / max(0.45 * uGrounded.y, 0.01));
    ink *= 1.0 - shut * vec3(0.86, 0.72, 0.6);
  }
`;
