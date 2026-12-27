import * as T from "three";
import { createSurface, vertexHead, vertexTail } from "../material/surface";
import { hash } from "../random";
import type { Fall, PoolLook, Spill } from "../things/types";
import type { Basin } from "./basin";
import { inkGlsl, pondUniforms } from "./look";

/** 落水冻得最晚：水面冻了一大半，它才从上往下一截截冻住 */
const coldGlsl = /* glsl */ `
uniform vec4 uFrost;
float coldNow() { return smoothstep(0.5, 0.92, uFrost.x); }
`;
const icedGlsl = /* glsl */ `
/* 竖着的冰会映上一层草绿：收掉，换成冰自己的青白 */
vec3 iced(vec3 c) {
  float day = 1.0 - max(uSkyK.y * 0.7, min(1.0, uSkyK.w * 1.6));
  c = mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.9, 1.02, 1.09), 0.75 * day);
#ifdef PLACED
  c *= mix(vec3(1.0), vec3(0.95, 0.82, 1.32), uDusk.x);
#endif
  return c;
}
`;
/* ---------- 水帘 ---------- */
const sheetVertex = /* glsl */ `
${vertexHead}
attribute vec4 aFlow; // x 横着的位置，y 顺着水走了多远（米），z 离两边多远（米），w 落到几成，负的是还没落
attribute vec2 aKind; // x 第几幅（负的是坎上那一片），y 这一股多宽（半边，米；负的是从地块边上挂下去的）
attribute vec3 aPale, aDeep, aLine; // 浅处、深处、水纹的颜色
varying vec4 vFlow;
varying vec2 vKind;
varying vec3 vPale, vDeep, vLine;
void main() {
  vec3 stands = position, shaded = position, viewNormal = mat3(viewMatrix) * normal;
  vFlow = aFlow;
  vKind = aKind;
  vPale = aPale;
  vDeep = aDeep;
  vLine = aLine;
  vWorld = stands;
  ${vertexTail}
}
`;
const createSheet = () => {
  const m = createSurface({
    name: "pool-fall",
    vertex: sheetVertex,
    uniforms: { uFrost: pondUniforms.uFrost },
    side: T.DoubleSide,
    defines: { FLUID: 1 },
    parts: /* glsl */ `
${inkGlsl}${coldGlsl}${icedGlsl}
uniform vec4 uPoolGo;
varying vec4 vFlow;
varying vec2 vKind;
varying vec3 vPale, vDeep, vLine;
float gAlpha, gWhite, gIce;
/* 一条条往下淌的笔触：格子又窄又长，整层往下走，隔列错开 */
vec2 streaks(vec2 p, vec2 cell, float speed, float share, float salt, float px) {
  float col = floor(p.x / cell.x);
  vec2 best = vec2(0.0);
  float top = -1.0;
  for (int k = -1; k <= 1; k++) {
    float c = col + float(k), rush = speed * mix(0.8, 1.25, poolHash(vec2(c, salt)));
    float v = p.y - uPoolGo.x * rush + poolHash(vec2(c, salt + 3.0)) * cell.y, row = floor(v / cell.y);
    for (int j = -1; j <= 0; j++) {
      vec2 id = vec2(c, row + float(j)) + salt;
      if (poolHash(id) > share) continue;
      float luck = poolHash(id + 5.7);
      float u = p.x / cell.x - c - 0.5 - (poolHash(id + 1.3) - 0.5) * 0.7;
      float w = (v / cell.y - (row + float(j))) / mix(1.1, 1.9, luck);
      if (w < 0.0 || w > 1.0) continue;
      /* 上头圆、下头拖尖 */
      float half_ = mix(0.2, 0.44, poolHash(id + 8.8)) * pow(w, 0.5) * pow(1.0 - w, 0.28) * 1.35;
      float a = smoothstep(half_ + px / cell.x, half_ - px / cell.x, abs(u));
      if (a > 0.02 && luck > top) { top = luck; best = vec2(a, luck); }
    }
  }
  return best;
}
float swell(float x) {
  float i = floor(x), f = fract(x);
  return mix(poolHash(vec2(i, 4.2)), poolHash(vec2(i + 1.0, 4.2)), f * f * (3.0 - 2.0 * f));
}
/* 挂在边上的水帘，这一处垂到几成 */
float tongue(float x, float time) {
  return 0.42 + 0.44 * swell(x) + 0.2 * swell(x * 2.3 + 40.0) + 0.02 * sin(time * 1.9 + x * 1.3);
}
vec3 surfaceColour() {
  vec3 pale = vPale, deep = vDeep, line = vLine;
  float fallen = max(vFlow.w, 0.0), px = max(length(dFdx(vWorld)), length(dFdy(vWorld))) * 0.7;
  vec2 p = vFlow.xy + abs(vKind.x) * 1.7;
  /* 越往下落越快，所以把走过的路拉开一点 */
  p.y -= fallen * 0.12;
  vec2 a = streaks(p, vec2(0.15, 0.62), 0.5, 0.8, 3.0, px), b = streaks(p, vec2(0.075, 0.42), 0.62, 0.5, 29.0, px), d = streaks(p, vec2(0.11, 0.55), 0.55, 0.62, 51.0, px);
  vec3 c = mix(pale, deep, mix(0.75, 0.42, fallen));
  c = mix(c, deep, d.x * mix(0.3, 0.6, d.y));
  c = mix(c, line, a.x * mix(0.22, 0.62, a.y));
  c = mix(c, mix(line, vec3(1.0), 0.45), b.x * mix(0.2, 0.85, b.y * b.y) * smoothstep(-0.2, 0.25, vFlow.w + 0.1));
  /* 翻过坎的那一下最亮，落到底下又化成白的 */
  float lip = exp(-pow((vFlow.w - 0.09) / 0.07, 2.0));
  c = mix(c, mix(line, vec3(1.0), 0.35), lip * 0.42);
  bool loose = vKind.y < 0.0;
  gWhite = loose ? smoothstep(0.35, 1.0, vFlow.w) * 0.3 : smoothstep(0.8, 1.05, vFlow.w + (a.x * 0.2 + b.x * 0.12) - 0.08);
  c = mix(c, vec3(0.95, 1.0, 0.985), gWhite * 0.8);
  /* 两边的水薄，碎成一缕一缕 */
  float t = (p.y - uPoolGo.x * 0.55) / 0.13, i = floor(t), f = fract(t), thin = min(0.02, abs(vKind.y) * 0.3);
  float bite = mix(poolHash(vec2(i, 3.1)), poolHash(vec2(i + 1.0, 3.1)), f * f * (3.0 - 2.0 * f));
  gAlpha = smoothstep(-px, px, vFlow.z - thin * (0.15 + bite * min(1.0, fallen * 4.0))) * mix(0.84, 0.94, max(a.x, b.x));
  /* 挂在地块边上的：下沿像一排长短不齐的舌头，底下再滴几滴 */
  if (loose) {
    float x = vFlow.x / 0.05 + vKind.x * 3.1, time = uPoolGo.x;
    float left = tongue(x, time) - vFlow.w;
    gAlpha *= smoothstep(-px / 0.27, px / 0.27, left) * smoothstep(-0.3, -0.08, vFlow.w) * mix(0.72, 1.0, smoothstep(0.0, 0.3, left));
    /* 舌尖亮一点，像聚着水 */
    c = mix(c, mix(line, vec3(1.0), 0.4), smoothstep(0.16, 0.0, left) * 0.55);
    float n = floor(x), t = fract(time * mix(0.7, 1.1, poolHash(vec2(n, 6.1))) + poolHash(vec2(n, 2.7)));
    vec2 e = vec2((fract(x) - 0.5) * 0.05, (vFlow.w - tongue(n + 0.5, time) - 0.02 - t * t * 0.4) * 0.27) / vec2(0.0052, 0.0105);
    float drip = smoothstep(1.0 + px * 120.0, 1.0 - px * 120.0, length(e)) * step(0.35, poolHash(vec2(n, 8.3))) * smoothstep(1.0, 0.8, t) * step(vFlow.w, 1.28);
    c = mix(c, mix(line, vec3(1.0), 0.3), drip);
    gAlpha = max(gAlpha, drip * 0.9);
  }
  gIce = 0.0;
  if (uFrost.x > 0.5) {
    /* 冻住的水帘：一条条竖着的冰棱挨在一起，棱上亮、沟里青，底下冻成长短不齐的尖 */
    float x = vFlow.x + abs(vKind.x) * 0.31, wavy = waver(vec2(x * 16.0, vFlow.y * 4.0));
    float lane = x / 0.042 + 0.22 * wavy, id = floor(lane), luck = 0.0, fat = -9.0, f = 0.0;
    /* 棱有粗有细：几根挤在一起，谁鼓得高看见谁 */
    for (int k = -1; k <= 1; k++) {
      float n = id + float(k), r = poolHash(vec2(n, 7.7)), e = (lane - n - 0.5 - (poolHash(vec2(n, 3.3)) - 0.5) * 0.7) / mix(0.42, 1.0, r);
      float high = (1.0 - e * e) * mix(0.55, 1.0, r) + 0.16 * waver(vec2(n * 3.7, vFlow.y * 11.0));
      if (high > fat) { fat = high; luck = r; f = e; }
    }
    gIce = smoothstep(-0.1, 0.1, coldNow() * 1.75 - 0.25 - vFlow.w * 0.75 - 0.3 * luck - 0.08 * wavy);
    vec3 rib = mix(vec3(0.27, 0.43, 0.54), vec3(0.5, 0.68, 0.77), smoothstep(0.1, 0.2, fat));
    rib = mix(rib, vec3(0.68, 0.82, 0.88), smoothstep(0.4, 0.5, fat));
    rib = mix(rib, vec3(0.9, 0.95, 0.98), smoothstep(0.12 + px * 12.0, 0.02, abs(f + 0.3)) * step(0.35, luck) * 0.9);
    rib = mix(rib, vec3(0.86, 0.92, 0.97), smoothstep(0.16, -0.02, vFlow.w) * 0.8);
    fat = clamp(fat, 0.0, 1.0);
    c = mix(c, rib, gIce);
    gWhite *= 1.0 - gIce;
    float solid = 0.93 * smoothstep(-px, px, vFlow.z - 0.004);
    if (loose) solid *= smoothstep(-0.02, 0.02, mix(0.45, 1.05, luck) * (0.35 + 0.65 * fat) - vFlow.w) * smoothstep(-0.3, -0.08, vFlow.w);
    gAlpha = mix(gAlpha, solid, gIce);
  }
  /* 坎上那一片水：翻过去的地方长短不齐，藏在几股水后面 */
  if (vKind.x < 0.0) {
    float q = vFlow.x / 0.03, n = floor(q), g = fract(q);
    gAlpha *= step(vFlow.w, -0.05 + smoothstep(0.0, 0.05, vFlow.z) * (0.09 + 0.11 * mix(poolHash(vec2(n, 9.0)), poolHash(vec2(n + 1.0, 9.0)), g * g * (3.0 - 2.0 * g))));
  }
  /* 水正在退：从坎上开始断流，一路收到底 */
  gAlpha *= smoothstep(-1.4, -1.1, vFlow.w - uPoolGo.z * 3.0);
  return c;
}
/* 冰不吃草地反上来的绿光，多往上掰一点 */
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), 0.6 + 0.3 * gIce)); }
vec4 fluidOver(vec3 c, float open) {
  float low = uSkyK.y, night = uSkyK.w;
  c = mix(easeBlue(c, max(duskOf(low), min(1.0, night * 2.0))), iced(c), gIce);
  c = mix(c, mix(uSkyTop, uSkyMid, 0.6 * duskOf(low)), clamp(low * 0.22 + night * 0.1, 0.0, 0.5) * (1.0 - 0.5 * gIce));
  c = mix(c, mix(uSkyGlow, uSkyOrbInk, 0.3), low * 0.4 * gWhite * open);
  return vec4(c, gAlpha);
}
`,
  });
  m.transparent = true;
  m.depthWrite = false;
  return m;
};

/* ---------- 水花 ---------- */
const puffVertex = /* glsl */ `
${vertexHead}
attribute vec4 aHeart; // xyz 团心，w 节奏错开多少
attribute float aBig; // 多大。负的是坎沿上的雪：天冷了才堆起来
attribute vec3 aPale, aLine;
uniform vec4 uPoolGo;
${coldGlsl}
varying vec3 vPale, vLine;
varying float vUp;
void main() {
  /* 一鼓一鼓的：鼓起来、往外挪一点，再缩回去 */
  float beat = (1.0 - coldNow()) * sin(uPoolGo.x * mix(1.6, 2.4, fract(aHeart.w * 7.3)) + aHeart.w * 6.2831853);
  vec3 stands = aHeart.xyz + position * vec3(1.0, aBig < 0.0 ? 0.6 : 0.42, 1.0) * (aBig < 0.0 ? -aBig * smoothstep(0.1, 0.8, coldNow()) : aBig) * (1.0 + 0.13 * beat) * (1.0 - uPoolGo.z) + vec3(0.0, 0.012 * beat, 0.0), shaded = stands;
  vec3 viewNormal = mat3(viewMatrix) * normal;
  vPale = aPale;
  vLine = aLine;
  vUp = normal.y;
  vWorld = stands;
  ${vertexTail}
}
`;
const createPuffs = () =>
  createSurface({
    name: "pool-puffs",
    vertex: puffVertex,
    uniforms: { uFrost: pondUniforms.uFrost },
    defines: { FLUID: 1 },
    parts: /* glsl */ `
${inkGlsl}
varying vec3 vPale, vLine;
varying float vUp;
${coldGlsl}${icedGlsl}
/* 上面是白的，往下一截一截变青，像剪出来的云 */
vec3 surfaceColour() {
  vec3 c = mix(mix(vPale, vLine, 0.55), vec3(0.93, 0.985, 0.97), smoothstep(-0.05, 0.55, vUp));
  c = mix(c, vec3(1.0), smoothstep(0.55, 0.72, vUp) * 0.6);
  /* 冻住了，成了一堆圆圆的冰疙瘩 */
  return mix(c, mix(vec3(0.5, 0.65, 0.72), vec3(0.84, 0.91, 0.96), smoothstep(0.0, 0.6, vUp)), coldNow());
}
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), 0.65)); }
/* 天暗下来，水花还是全场最亮的白，不能像一堆石子 */
vec4 fluidOver(vec3 c, float open) {
  vec3 pale = mix(mix(uSkyMid, uSkyGlow, 0.35 * uSkyK.y), vec3(1.0), 0.45);
  return vec4(mix(mix(c, iced(c), coldNow()), pale, 0.55 * uSkyK.y + 0.22 * uSkyK.w), 1.0);
}
`,
  });

/* ---------- 冰柱 ---------- */
const spikeVertex = /* glsl */ `
${vertexHead}
attribute vec4 aRoot; // xyz 挂在哪，w 这一根的运气
attribute vec2 aSize; // 多粗、多长，米
${coldGlsl}
varying float vDown;
void main() {
  /* 一根根先后长出来：先是一颗水珠那么大，越挂越长 */
  float g = smoothstep(aRoot.w * 0.55, aRoot.w * 0.55 + 0.45, coldNow()), y = -position.y;
  float lump = 1.0 + 0.13 * sin(y * 17.0 + aRoot.w * 40.0) * (1.0 - y);
  vec3 stands = aRoot.xyz + vec3(position.x, 0.0, position.z) * aSize.x * sqrt(g) * lump + vec3(0.0, position.y * aSize.y * pow(g, 1.3), 0.0), shaded = stands;
  vec3 viewNormal = mat3(viewMatrix) * normal;
  vDown = y;
  vWorld = stands;
  ${vertexTail}
}
`;
const createSpikes = () => {
  const m = createSurface({
    name: "pool-spikes",
    vertex: spikeVertex,
    uniforms: { uFrost: pondUniforms.uFrost },
    defines: { FLUID: 1 },
    parts: /* glsl */ `
varying float vDown;
${coldGlsl}${icedGlsl}
float gSide;
/* 根上结着白霜，往下越来越透；侧边亮，正中偏青，像玻璃棍 */
vec3 surfaceColour() {
  gSide = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
  vec3 c = mix(vec3(0.42, 0.6, 0.68), vec3(0.8, 0.9, 0.93), smoothstep(0.35, 0.7, gSide));
  c = mix(c, vec3(0.97), smoothstep(0.93, 0.97, dot(normalize(vNormal), normalize(vec3(-0.45, 0.35, 0.8)))) * 0.8);
  return mix(vec3(0.84, 0.91, 0.95), c, smoothstep(0.0, 0.3, vDown));
}
vec3 surfaceNormal(vec3 n, vec3 colour) { return normalize(mix(n, upInView(), 0.82)); }
vec4 fluidOver(vec3 c, float open) { return vec4(iced(c), mix(0.96, 0.78, smoothstep(0.1, 0.6, vDown) * (1.0 - gSide))); }
`,
  });
  m.transparent = true;
  return m;
};
/** 一根冰柱：上头粗、底下尖，长度和半径都是 1 */
const spike = () => {
  const g = new T.InstancedBufferGeometry(),
    pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [],
    around = 8,
    rows = [0, 0.12, 0.35, 0.62, 0.85, 1];
  rows.forEach((y, j) => {
    const r = (1 - y) ** 0.8;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2,
        [x, z] = [Math.cos(a), Math.sin(a)];
      pos.push(x * r, -y, z * r);
      nor.push(x * 0.98, -0.18, z * 0.98);
      if (!j) continue;
      const p = j * around + i,
        q = j * around + ((i + 1) % around);
      idx.push(p - around, q - around, p, q - around, q, p);
    }
  });
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.instanceCount = 0;
  return g;
};

/**
 * 水花落在哪、多大：贴着水帘脚下排成弯弯的三道，越往外越小、越稀。
 * 每一道都从左到右匀着排（再各自错开一点），不然几个大的会挤在一头，糊成一团。水面照着它画涟漪
 */
export const puffsOf = (f: Fall) => {
  const n = [0.42, 0.34].map((k) => Math.ceil(f.puffs * k)),
    rows = [n[0], Math.min(n[1], f.puffs - n[0]), Math.max(0, f.puffs - n[0] - n[1])],
    c = Math.cos(f.yaw),
    s = Math.sin(f.yaw);
  return rows.flatMap((many, row) =>
    Array.from({ length: many }, (_, i) => {
      const h = (k: number) => hash(i + row * 97, k, f.seed + 31),
        u = ((i + 0.5 + (h(1) - 0.5) * 0.8) / many) * 2 - 1,
        /* 大小差得开：多数是小的，隔几个鼓一个大的 */
        r = f.puff * [0.95, 0.72, 0.3][row] * (0.68 + 0.85 * h(0) ** 1.8),
        x = u * f.half * [1.06, 1.12, 1.2][row],
        z =
          f.reach +
          /* 帘子中间往前鼓，水花也得跟着往前，不然被它盖住 */
          (1 - u * u) * (0.055 + f.puff * [0.1, 0.4, 0.7][row]) +
          f.puff * [-0.1, 0.6, 1.4][row] +
          (h(3) - 0.5) * f.puff * [0.3, 0.6, 0.7][row];
      return { x: f.x + x * c + z * s, z: f.z - x * s + z * c, r, up: [0.3, 0.12, 0.05][row] };
    }),
  );
};

type SheetData = {
  pos: number[];
  nor: number[];
  flow: number[];
  kind: number[];
  inks: number[];
  idx: number[];
};
/** 浅处、深处、水纹三个颜色，排成九个数 */
const inksOf = (l: PoolLook) => [l.shallow, l.deep, l.line].flatMap((c) => new T.Color(c).toArray());
/**
 * 地块边上挂下去的水帘：贴着沿口外面，和垂下来的草一样长。
 * 一整幅垫底，前面叠两三股窄的；下沿长短不齐，一缕一缕收成尖。
 */
const hang = (s: Spill, sheet: SheetData) => {
  const last = s.rim.length - 1,
    luck = (n: number) => hash(n, 11, s.seed + 3),
    inks = inksOf(s.look),
    lean = Math.atan(s.steep),
    bow = 0.03,
    /* 沿口上第 u 处（-1 到 1） */
    at = (u: number) => {
      const q = Math.min(1, Math.max(0, u * 0.5 + 0.5)) * last,
        i = Math.min(last - 1, Math.floor(q)),
        [a, b] = [s.rim[i], s.rim[i + 1]],
        k = q - i,
        m = (n: "x" | "y" | "z" | "nx" | "nz") => a[n] + (b[n] - a[n]) * k;
      return { x: m("x"), y: m("y"), z: m("z"), nx: m("nx"), nz: m("nz") };
    },
    /* 走到 t：先顺着坡出来一点，绕过沿口弯下去，再直直垂着。返回往外多远、往下多深 */
    course = (t: number): [out: number, down: number] => {
      if (t <= 0) return [t * 0.09, t * 0.09 * s.steep];
      const turn = Math.PI / 2 - lean,
        a = Math.min(1, t / 0.24) * turn,
        out = bow * (Math.sin(lean + a) - Math.sin(lean)),
        down = bow * (Math.cos(lean) - Math.cos(lean + a));
      return t <= 0.24
        ? [out, down]
        : [out + (t - 0.24) * 0.012, down + ((t - 0.24) / 0.76) * (s.long - down)];
    },
    curtains = [
      { mid: 0, half: 1, out: 0, n: 16 },
      { mid: (luck(0) - 0.5) * 0.5, half: 0.42 + luck(1) * 0.12, out: 0.008, n: 8 },
      { mid: luck(2) < 0.5 ? -0.62 : 0.62, half: 0.16 + luck(3) * 0.1, out: 0.012, n: 4 },
    ];
  curtains.forEach((q, k) => {
    const from = sheet.pos.length / 3,
      steps = 20;
    let far = 0,
      was: [number, number] | undefined;
    for (let i = 0; i <= steps; i++) {
      const t = -0.3 + (1.6 * i) / steps,
        [o, y] = course(t),
        [o2, y2] = course(t + 0.02),
        l = Math.hypot(o2 - o, y2 - y) || 1;
      if (was) far += Math.hypot(o - was[0], y - was[1]);
      was = [o, y];
      for (let j = 0; j <= q.n; j++) {
        const v = (j / q.n) * 2 - 1,
          u = q.mid + v * q.half,
          p = at(u),
          out =
            o + 0.006 + q.out * Math.min(1, Math.max(0, t) * 4) + 0.004 * Math.sin(u * 9 + s.seed + t * 3),
          up = (o2 - o) / l,
          off = (y2 - y) / l;
        sheet.pos.push(p.x + p.nx * out, p.y - y + 0.005 + k * 0.001, p.z + p.nz * out);
        sheet.nor.push(p.nx * off, up, p.nz * off);
        sheet.flow.push(u * s.half, far, (1 - Math.abs(v)) * q.half * s.half, t);
        /* 半宽记成负的，着色器就知道底下是散开的，不是落进水里 */
        sheet.kind.push(s.seed * 0.37 + k * 5.3 + 1, -q.half * s.half);
        sheet.inks.push(...inks);
      }
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < q.n; j++) {
        const a = from + i * (q.n + 1) + j,
          b = a + q.n + 1;
        sheet.idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  });
};

const round = () => {
  const ball = new T.SphereGeometry(1, 16, 9),
    g = new T.InstancedBufferGeometry();
  g.index = ball.index;
  g.setAttribute("position", ball.attributes.position);
  g.setAttribute("normal", ball.attributes.normal);
  g.instanceCount = 0;
  return g;
};
/** 还没有水时的空网格。朝向也要有，预先备好的着色器才对得上 */
const blank = () => {
  const g = new T.BufferGeometry();
  for (const name of ["position", "normal"])
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(9), 3));
  return g;
};
/** 几道落水的网格：水帘和水花 */
export class Falls {
  readonly group = new T.Group();
  private sheet = new T.Mesh(blank(), createSheet());
  private puffs = new T.Mesh(round(), createPuffs());
  private spikes = new T.Mesh(spike(), createSpikes());
  private key = "";
  constructor() {
    this.sheet.name = "pool-fall";
    this.puffs.name = "pool-puffs";
    this.spikes.name = "pool-spikes";
    this.sheet.renderOrder = 3;
    this.spikes.renderOrder = 3.5;
    this.spikes.visible = false;
    this.sheet.receiveShadow = this.puffs.receiveShadow = true;
    for (const m of [this.sheet, this.puffs, this.spikes]) m.frustumCulled = false;
    this.group.add(this.sheet, this.puffs, this.spikes);
  }
  /** 冻到几成了：冷够了冰柱才挂出来 */
  chill(frozen: number) {
    this.spikes.visible =
      frozen > 0.5 && (this.spikes.geometry as T.InstancedBufferGeometry).instanceCount > 0;
  }
  set(list: Fall[], spills: Spill[], basin: Basin | undefined) {
    /* 底下的水面多高：水往前冲到哪，就看哪里 */
    const lows = list.map(
        (f) => basin?.at(f.x + Math.sin(f.yaw) * f.reach, f.z + Math.cos(f.yaw) * f.reach)?.level ?? f.foot,
      ),
      key = JSON.stringify([list, lows, spills]);
    if (key === this.key) return;
    this.key = key;
    this.group.visible = list.length + spills.length > 0;
    this.puffs.visible = list.length > 0;
    const sheet = {
        pos: [] as number[],
        nor: [] as number[],
        flow: [] as number[],
        kind: [] as number[],
        inks: [] as number[],
        idx: [] as number[],
      },
      hearts: number[] = [],
      bigs: number[] = [],
      pales: number[] = [],
      lines: number[] = [],
      roots: number[] = [],
      sizes: number[] = [],
      /* 挂一根冰柱。粗细跟着长短走，长短差得开：多数短，隔几根一根长的 */
      hangOne = (x: number, y: number, z: number, long: number, n: number, seed: number) => {
        const k = 0.28 + 0.72 * hash(n, 21, seed) ** 1.6;
        roots.push(x, y, z, hash(n, 22, seed));
        sizes.push(0.007 + 0.042 * long * k, long * k);
      };
    for (const s of spills) {
      hang(s, sheet);
      const n = Math.max(4, Math.round((s.half * 2) / 0.034)),
        last = s.rim.length - 1;
      for (let i = 0; i < n; i++) {
        const q = ((i + 0.3 + 0.4 * hash(i, 20, s.seed)) / n) * last,
          a = s.rim[Math.floor(q)],
          b = s.rim[Math.min(last, Math.floor(q) + 1)],
          t = q % 1,
          out = 0.024 + 0.018 * hash(i, 23, s.seed);
        hangOne(
          a.x + (b.x - a.x) * t + a.nx * out,
          a.y + (b.y - a.y) * t - 0.012,
          a.z + (b.z - a.z) * t + a.nz * out,
          s.long * 1.05,
          i,
          s.seed,
        );
      }
    }
    list.forEach((f, nth) => {
      const c = Math.cos(f.yaw),
        s = Math.sin(f.yaw),
        /* 局部：x 横着，z 朝着水冲出去的方向 */
        put = (x: number, z: number): [number, number] => [f.x + x * c + z * s, f.z - x * s + z * c],
        low = lows[nth],
        lip = f.ground + f.top,
        inks = inksOf(f.look),
        drop = lip - low;
      /* 水走的路：平着过来，绕着坎的边弯下去（不能折一下），再直直落到底 */
      const bow = Math.min(f.half * 0.27, drop * 0.3),
        turn = 1.2,
        BENT = 0.2,
        course = (t: number): [y: number, z: number] => {
          if (t <= 0) return [lip, f.back * t];
          const a = Math.min(1, t / BENT) * turn,
            y = lip - bow * (1 - Math.cos(a)),
            z = bow * Math.sin(a);
          if (t <= BENT) return [y, z];
          const u = (t - BENT) / (1 - BENT),
            far = Math.max(f.reach, z + 0.012),
            /* 顺着弯完那一刻的方向接下去 */
            [cy, cz] = [y - Math.sin(turn) * drop * 0.2, z + Math.cos(turn) * drop * 0.2];
          return [
            (1 - u) ** 2 * y + 2 * u * (1 - u) * cy + u * u * (low - 0.01),
            (1 - u) ** 2 * z + 2 * u * (1 - u) * Math.min(cz, far) + u * u * far,
          ];
        };
      const luck = (n: number) => hash(n, 7, f.seed + 5),
        /* 上面一片水连着坎；翻过去以后分成几股：中间一股宽的，两边粗细不等，有的还没到底就贴着石头 */
        curtains = [
          { mid: 0, half: f.half * 0.94, out: 0, n: 14, from: -1, to: 0.16 },
          {
            mid: (luck(0) - 0.5) * 0.24 * f.half,
            half: f.half * (0.52 + luck(1) * 0.12),
            out: 0.03,
            n: 10,
            from: -0.12,
            to: 1,
          },
          { mid: (luck(2) - 0.5) * 0.5 * f.half, half: f.half * 0.3, out: 0.045, n: 6, from: -0.06, to: 1 },
          ...Array.from({ length: f.strands }, (_, i) => {
            const side = i % 2 ? 1 : -1,
              thin = 0.07 + luck(10 + i) * 0.13;
            return {
              mid: side * f.half * (0.93 - thin - Math.floor(i / 2) * 0.22 - luck(20 + i) * 0.05),
              half: f.half * thin,
              out: -0.02 - 0.025 * luck(30 + i),
              n: 3,
              from: -0.1,
              to: 1,
            };
          }),
        ];
      curtains.forEach((q, k) => {
        const rows: [y: number, z: number, fallen: number][] = [];
        const steps = k ? 18 : 12;
        for (let i = 0; i <= steps; i++) {
          const t = q.from + ((q.to - q.from) * i) / steps,
            [y, z] = course(t);
          rows.push([y + (k ? 0.003 : 0), z + q.out * Math.min(1, Math.max(0, t) * 3), t]);
        }
        const from = sheet.pos.length / 3;
        let far = 0;
        rows.forEach(([y, z, t], i) => {
          const [py, pz] = rows[Math.max(0, i - 1)],
            [ny, nz] = rows[Math.min(rows.length - 1, i + 1)],
            l = Math.hypot(ny - py, nz - pz) || 1,
            [up, out] = [(nz - pz) / l, (py - ny) / l];
          if (i) far += Math.hypot(y - py, z - pz);
          for (let j = 0; j <= q.n; j++) {
            const u = (j / q.n) * 2 - 1,
              /* 往下散开一点，边上不直 */
              half =
                q.half *
                (1 + 0.16 * Math.max(0, t) + 0.12 * Math.sin(t * 7 + k * 2.1 + f.seed) * Math.max(0, t)),
              x = q.mid + u * half + f.bend * f.back * Math.min(0, t) ** 2 * 0.6,
              /* 帘子有一点鼓，中间往前 */
              belly = Math.max(0, t) * 0.03 * (1 - u * u) + 0.01 * Math.sin(x * 21 + f.seed),
              [wx, wz] = put(x, z + belly);
            sheet.pos.push(wx, y, wz);
            const side = -u * 0.12;
            sheet.nor.push(side * c + out * s, up, -side * s + out * c);
            sheet.flow.push(x, far, (1 - Math.abs(u)) * half, t);
            sheet.kind.push((f.seed * 0.37 + k * 5.3 + 1) * (k ? 1 : -1), q.half);
            sheet.inks.push(...inks);
          }
        });
        for (let i = 0; i + 1 < rows.length; i++)
          for (let j = 0; j < q.n; j++) {
            const a = from + i * (q.n + 1) + j,
              b = a + q.n + 1;
            sheet.idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
      });
      /* 冰柱：沿着坎的边挂一排，前面错开着再挂几根 */
      const spikes = Math.round((f.half * 2.1) / 0.046);
      for (let i = 0; i < spikes; i++) {
        const u = ((i + 0.25 + 0.5 * luck(60 + i)) / spikes) * 2 - 1,
          front = 0.5 + 0.7 * luck(90 + i),
          [y, z] = course(BENT * front),
          [wx, wz] = put(u * f.half * 0.95, z + 0.02 + 0.03 * front);
        hangOne(wx, y + 0.012, wz, drop * 0.74, i, f.seed + 77);
      }
      /* 坎沿上堆着的一溜雪，正好盖住冰柱的根。平时缩着看不见 */
      const caps = Math.round((f.half * 2.2) / 0.062);
      for (let i = 0; i < caps; i++) {
        const u = ((i + 0.5 + (luck(120 + i) - 0.5) * 0.5) / caps) * 2 - 1,
          [y, z] = course(BENT * 0.45),
          [wx, wz] = put(u * f.half * 0.99, z + 0.012),
          r = 0.036 + 0.052 * luck(150 + i) ** 1.4;
        hearts.push(wx, y - 0.004 + r * 0.12, wz + 0.01 * luck(170 + i), luck(180 + i));
        bigs.push(-r);
        pales.push(...inks.slice(0, 3));
        lines.push(...inks.slice(6));
      }
      /* 水花：扁扁的一圈，贴着水面 */
      puffsOf(f).forEach(({ x, z, r, up }, i) => {
        hearts.push(x, low + r * up, z, hash(i, 4, f.seed + 31));
        bigs.push(r);
        pales.push(...inks.slice(0, 3));
        lines.push(...inks.slice(6));
      });
    });
    const fill = (m: T.Mesh, o: Record<string, [number[], number]>, idx: number[]) => {
      m.geometry.dispose();
      m.geometry = new T.BufferGeometry();
      for (const [k, [a, n]] of Object.entries(o))
        m.geometry.setAttribute(k, new T.Float32BufferAttribute(a, n));
      m.geometry.setIndex(idx);
    };
    fill(
      this.sheet,
      { position: [sheet.pos, 3], normal: [sheet.nor, 3], aFlow: [sheet.flow, 4], aKind: [sheet.kind, 2] },
      sheet.idx,
    );
    /* 三个颜色排在一起放，一次传给显卡 */
    const inks = new T.InterleavedBuffer(new Float32Array(sheet.inks), 9);
    for (const [i, k] of ["aPale", "aDeep", "aLine"].entries())
      this.sheet.geometry.setAttribute(k, new T.InterleavedBufferAttribute(inks, 3, i * 3));
    /* 每一团都是同一个圆球，只换位置和大小 */
    const g = this.puffs.geometry as T.InstancedBufferGeometry;
    g.dispose();
    g.setAttribute("aHeart", new T.InstancedBufferAttribute(new Float32Array(hearts), 4));
    g.setAttribute("aBig", new T.InstancedBufferAttribute(new Float32Array(bigs), 1));
    g.setAttribute("aPale", new T.InstancedBufferAttribute(new Float32Array(pales), 3));
    g.setAttribute("aLine", new T.InstancedBufferAttribute(new Float32Array(lines), 3));
    g.instanceCount = hearts.length / 4;
    const q = this.spikes.geometry as T.InstancedBufferGeometry;
    q.dispose();
    q.setAttribute("aRoot", new T.InstancedBufferAttribute(new Float32Array(roots), 4));
    q.setAttribute("aSize", new T.InstancedBufferAttribute(new Float32Array(sizes), 2));
    q.instanceCount = roots.length / 4;
  }
  get triangles() {
    if (!this.group.visible) return 0;
    const { index, instanceCount } = this.puffs.geometry as T.InstancedBufferGeometry;
    return (this.sheet.geometry.index!.count + (this.puffs.visible ? index!.count * instanceCount : 0)) / 3;
  }
}
