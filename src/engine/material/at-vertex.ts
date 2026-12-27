/**
 * 一片草只打一次光：把逐像素的那一整套受光、调色原样搬到顶点着色器里，一片草算一遍，存进图里，画草的时候去取。
 *
 * 草坡上看得见的草叶几万片，每片远看只有几个像素宽。逐像素算的时候，每个点要存二十几个数留给像素用，
 * 光是存这些数就占了一帧的三分之一。后来改成在点上算完，只存一个颜色；可是一片草五到二十一个点，受的光几乎一样，
 * 又白算了好几遍。现在分成两遍，见 meadow/once.ts：
 *   make  一片草画成一两个点，在图上占一格。根那头、尖那头的颜色，草多大、朝哪、被风推到哪，都存下
 *   take  画草。每个点去图里取这片草的数，摆好位置，颜色照离根多高在两头之间过渡
 *
 * 光怎么算只写了一遍，在 surface.ts。这里只是换个地方跑，所以那边改了，这边自动跟着变。只有四样是像素才有的，要另外给：
 *   gl_FragCoord     这个点在屏幕哪里、多远
 *   gl_FrontFacing   这一面朝不朝镜头
 *   dFdx、fwidth     和隔壁像素差多少：当成没有差别
 *   castOdd()        影子采哪几处（glsl-sun.ts）。像素是四个一组轮着来，点是一片草一个样，镜头动了也不变，才不会闪
 */
const MAIN = "void main() {";
const halves = (code: string) => {
  const i = code.indexOf(MAIN);
  return [code.slice(0, i), code.slice(i + MAIN.length)];
};
const nameOf = (one: string) => one.trim().replace(/\s*\[.*/, "");

/** 这片草在图上是哪一格。一角草从第几格开始，写在 instanceMatrix 用不上的第四行里；是里头第几片，写在颜色的两个字节里（meadow/tile.ts） */
const spot = /* glsl */ `
uniform vec2 uOnceSize;
ivec2 onceSpot() {
  int id = int(instanceMatrix[2].w + floor((color.g + color.b * 256.0) * 255.0 + 0.5)), wide = int(uOnceSize.x);
  return ivec2(id % wide, id / wide);
}
`;
/** 离根多高的地方，根那头的颜色剩几成。草根的暗（surface.ts 的 ROOTS）也是这条线，两头之间就对得上 */
const climb = /* glsl */ `
uniform vec2 uOnceSpan;
float onceClimb(float y) { return (smoothstep(0.02, 0.84, y) - uOnceSpan.x) * uOnceSpan.y; }
`;
const before = /* glsl */ `
#define AT_VERTEX
vec4 pixelHere, colourHere;
bool frontHere;
vec2 oddHere;
float highHere;
/* 这片草的大小、朝向；被风推到哪，变成下一级的样子变了几成 */
mat4 bladeM;
vec3 bladeAs;
`;
/*
 * 近的两级，一片草两个点，一个管根那头、一个管尖那头，写进同一格的不同几样，叠加起来正好拼全。
 * 不在一个点里打两次光：同一大段代码叫两遍，显卡就不肯把它摊开来算，两次比一次贵五倍。
 * 远的两级只剩几个像素宽，打一次就够，两头的深浅照叶子本来的深浅和草根的暗推出来
 */
const make = /* glsl */ `
out vec4 vLow, vTip, vWide, vTall;
uniform vec4 uOnceRise; // 从正中那一点推两头：xy 根、尖有多亮是它的几倍，zw 根、尖比它在草丛里深多少
uniform vec2 uOnceRim; // 替下一帧算的时候镜头还会动一点，画面外多留一圈：x 转多少，y 挪几米
void main() {
  bool low = color.a < 0.25, tip = color.a > 0.75;
  spotNow = low ? uOnceEnds[0].xyz : tip ? uOnceEnds[2].xyz : uOnceEnds[1].xyz;
  /* 粗的几级整片一个朝向，见 meadow/tile.ts */
  faceNow = normalize(vec3(0.0, instanceMatrix[0].w > 0.5 ? 0.1 : low ? uOnceEnds[0].w : uOnceEnds[2].w, 1.0));
  toneNow = color.r;
  gl_PointSize = 1.0;
  stand();
  if (gl_Position == vec4(2.0, 2.0, 2.0, 1.0)) return;
  float w = gl_Position.w;
  pixelHere = vec4((gl_Position.xy / w * 0.5 + 0.5) * uSkyRes, gl_Position.z / w, 1.0 / w);
  /* 出了画面的不用算。只问根在哪，两个点才答得一样；叶子从根上伸出去一截，得多留一点 */
  vec4 foot = projectionMatrix * viewMatrix * vec4(bladeM[3].xyz, 1.0);
  vec2 lens = abs(vec2(projectionMatrix[0][0], projectionMatrix[1][1]));
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (foot.w <= 0.0 || any(greaterThan(abs(foot.xy), foot.w + (3.0 * uMeadowSize.x + 0.1 + uOnceRim.y + 1.5 * uOnceRim.x * foot.w) * lens))) return;
  frontHere = dot(vNormal, vViewPosition) > 0.0;
  shine();
  vec3 ink = colourHere.rgb;
  vLow = vTip = vWide = vTall = vec4(0.0);
  if (tip) vTip = vec4(ink, bladeAs.z);
  else {
    vLow = vec4(ink, bladeM[3].y);
    vWide = vec4(bladeM[0].xz, bladeAs.xy);
    vTall = vec4(bladeM[1].xyz, length(bladeM[2].xyz));
    if (!low) {
      /* 蒙在上面的雾不跟着变深变浅 */
      vec3 air = min(ink, vMist.rgb * vMist.a), own = ink - air;
      float dark = 0.7 * uRoots * (1.0 - smoothstep(7.0, 20.0, distance(cameraPosition, bladeM[3].xyz)));
      vec2 ends = uOnceRise.xy * (1.0 - dark * uOnceRise.zw);
      vLow.rgb = air + own * ends.x;
      vTip = vec4(air + own * ends.y, bladeAs.z);
    }
  }
  gl_Position = vec4((vec2(onceSpot()) + 0.5) / uOnceSize * 2.0 - 1.0, 0.0, 1.0);
}
`;
const taken = /* glsl */ `
#define AT_VERTEX
uniform highp sampler2D uOnceLow, uOnceTip, uOnceWide, uOnceTall;
float highHere = 1.0;
vec2 oddHere;
mat4 bladeM;
vec3 bladeAs, lowHere, tipHere;
/* 站在哪、多大、朝哪。整片收掉的、画面外的，图上是空的，高是 0 */
mat4 onceMatrix(out float graded, out vec2 push) {
  ivec2 at = onceSpot();
  vec4 low = texelFetch(uOnceLow, at, 0), tip = texelFetch(uOnceTip, at, 0),
    wide = texelFetch(uOnceWide, at, 0), tall = texelFetch(uOnceTall, at, 0);
  lowHere = low.rgb;
  tipHere = tip.rgb;
  graded = tip.w;
  push = wide.zw;
  vec3 root = (instanceMatrix * vec4(aBlade.x, 0.0, aBlade.y, 1.0)).xyz;
  /* 第三边和前两边都垂直。草总是歪着一点的，朝哪从竖着的那边就看得出来 */
  float side = max(length(tall.xz), 1e-6), high = max(length(tall.xyz), 1e-6);
  vec2 way = tall.xz / side * tall.y;
  return mat4(vec4(wide.x, 0.0, wide.y, 0.0), vec4(tall.xyz, 0.0), vec4(vec3(way.x, -side, way.y) * (tall.w / high), 0.0), vec4(root.x, low.w, root.z, 1.0));
}
`;
export const atVertex = {
  /** drop 是顶点着色器里要去掉的几段：受光这边也有的，和用不着的。留着就声明了两遍 */
  make(vertex: string, fragment: string, drop: string[]) {
    let [head, stand] = halves(vertex);
    const [lib, shine] = halves(fragment);
    for (const b of drop) head = head.replace(b, "");
    const had = new Set<string>();
    for (const [, l] of head.matchAll(/^uniform \w+ ([^;]+);/gm))
      l.split(",").forEach((n) => had.add(nameOf(n)));
    const light = lib
      /* 这些顶点那边已经有了，或者本来就是它传过来的 */
      .replace("#include <common>", "")
      .replace("#include <shadowmap_pars_fragment>", "")
      .replace(/^varying [^;]+;/gm, "")
      .replace(/^uniform (\w+) ([^;]+);/gm, (_, type: string, l: string) => {
        const left = l.split(",").filter((n) => !had.has(nameOf(n)));
        for (const n of left) had.add(nameOf(n));
        return left.length ? `uniform ${type} ${left.join(",")};` : "";
      });
    const moved = (code: string) =>
      code
        .replaceAll("gl_FragCoord", "pixelHere")
        .replaceAll("gl_FrontFacing", "frontHere")
        .replaceAll("gl_FragColor", "colourHere");
    return `${head}${before}
#define dFdx(v) ((v) * 0.0)
#define dFdy(v) ((v) * 0.0)
#define fwidth(v) (abs(v) * 0.0 + 1e-3)
#include <tonemapping_pars_fragment>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
float interleavedGradientNoise(vec2 at) { return dot(oddHere, vec2(0.5, 0.25)); }
vec2 vogelDiskSample(int i, int n, float phi) {
  float a = float(i) * 2.399963 + phi;
  return sqrt((float(i) + 0.5) / float(n)) * vec2(cos(a), sin(a));
}
#endif
${moved(light)}
void shine() {${moved(shine)
      .replace("#include <tonemapping_fragment>", "colourHere.rgb = NeutralToneMapping(colourHere.rgb);")
      .replace("#include <colorspace_fragment>", "")}
${spot}
/* 点站在叶子上的哪里由下面说了算 */
uniform vec4 uOnceEnds[3]; // 叶子上靠根的、正中的、靠尖的一点：xyz 在哪，w 往前弯，朝天上抬起多少
vec3 spotNow, faceNow;
float toneNow;
#define position spotNow
#define aTo spotNow
#define normal faceNow
#define color vec4(toneNow)
void stand() {${stand}
#undef color
${make}`;
  },
  store: /* glsl */ `
layout(location = 0) out vec4 a;
layout(location = 1) out vec4 b;
layout(location = 2) out vec4 c;
layout(location = 3) out vec4 d;
in vec4 vLow, vTip, vWide, vTall;
void main() { a = vLow; b = vTip; c = vWide; d = vTall; }
`,
  take(vertex: string) {
    const [head, stand] = halves(vertex);
    return `${head}${spot}${climb}${taken}
varying vec3 vDone;
void stand() {${stand}
void main() {
  stand();
  vDone = max(vec3(0.0), mix(lowHere, tipHere, onceClimb(highHere)));
}
`;
  },
  paint: /* glsl */ `
varying vec3 vDone;
void main() {
  gl_FragColor = vec4(vDone, 1.0);
  #include <colorspace_fragment>
}
`,
};
