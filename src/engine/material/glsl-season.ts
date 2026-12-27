/**
 * 换季：秋意和积雪。只改这一点本来的颜色，光照照旧，所以什么时辰都对。
 *   秋意：绿的地方慢慢转黄转红。草是成片的枯黄，夹着几片还绿的；树一棵一个颜色，常青的不变，
 *   一簇一簇地先后变，一簇里不会一半黄一半绿；开在枝上的花先谢（谢在 things.ts 的顶点那边）。
 *   积雪：朝上的地方盖白。草和地面用同一张图决定哪里有雪，薄的时候一撮一撮，厚了连成片。
 * 两个都是 0 时，颜色原样出去。
 */
export const seasonNoiseGlsl = /* glsl */ `
uniform vec4 uSeason; // x 秋意，y 积雪
float seasonHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seasonNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(seasonHash(i), seasonHash(i + vec2(1.0, 0.0)), f.x), mix(seasonHash(i + vec2(0.0, 1.0)), seasonHash(i + 1.0), f.x), f.y);
}
`;
/**
 * 一片叶子托得住多少雪，在顶点里算好。x 是从叶根铺到几成远，y 是头顶敞着、落得进雪的地方大于 0。
 * open 是头顶多敞，puff 是整团在这里朝哪，luck 是哪一片，slip 是滑掉多少（花瓣滑，花的颜色还露着）。
 * 朝天的铺得远；背着风雪的那一边少；每片的本事也不一样，雪薄的时候先白几片
 */
export const snowLoadGlsl = /* glsl */ `
vec2 snowLoad(float open, vec3 puff, float luck, float slip) {
  float who = fract(luck * 17.31 + 0.37) - 0.5, lee = dot(puff.xz, vec2(-0.45, 0.6));
  return vec2(0.9 * uSeason.y + 0.32 * puff.y + 0.16 * lee + 0.3 * who + 0.3 * open - slip - 0.42, open - 0.57 + 0.55 * uSeason.y - 0.2 * who);
}
`;
export const seasonGlsl = /* glsl */ `
#ifdef LEAFY
varying vec4 vLeaf; // x 离叶根多远（0 到 1），y 哪一片，z 离中线多远，w 攒得住多少雪
varying vec4 vTurn; // x 这一簇第几个变色（0 到 1），y 秋天怎么过（-1 布，0 会变，1 常青，2 花，3 花云，4 草），z 这棵树偏黄还是偏红，w 雪落不落得进来
#endif
#ifdef HERB
varying vec3 vHerb; // x 沿叶子走到几成，y 离中线多远，z 雪从叶根铺到几成
#endif
${seasonNoiseGlsl}
/* c 是颜色，at 是在哪，up 是朝上几成 */
vec3 seasonInk(vec3 c, vec3 at, float up) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722)), green = smoothstep(0.015, 0.09, c.g - c.r);
  vec2 p = at.xz;
#ifdef LEAFY
  if (uSeason.x > 0.0 && vTurn.y > 3.5) {
    /* 屋顶上的草：枯黄的样子和地上的草一样，见下面 */
    float k = clamp(uSeason.x * 1.5 - seasonNoise(p * 3.1 + 3.1) * 0.75, 0.0, 1.0);
    c = mix(c, mix(vec3(0.2, 0.19, 0.06), vec3(0.6, 0.46, 0.13), smoothstep(0.06, 0.5, luma)), green * k * 0.86);
  } else if (uSeason.x > 0.0) {
    /* 深浅不论，只看是不是绿的：暗处的叶子和亮处的一起变 */
    float leaf = vTurn.y > 2.5 ? 1.0 : vTurn.y < -0.5 || abs(vTurn.y - 1.0) < 0.5 ? 0.0
      : smoothstep(0.04, 0.16, (c.g - c.r) / max(c.g, 0.001)) * step(c.b, c.g);
    float wait = vTurn.y > 2.5 ? 0.12 + vTurn.x * 0.24 : vTurn.x * 0.68, /* 花云早一点：秋意过半就没有花了 */
      k = smoothstep(wait, wait + (vTurn.y > 2.5 ? 0.14 : 0.3), uSeason.x), n = vTurn.z;
    vec3 fall = mix(vec3(0.86, 0.47, 0.06), vec3(0.76, 0.24, 0.045), smoothstep(0.25, 0.6, n));
    fall = mix(fall, vec3(0.5, 0.085, 0.045), smoothstep(0.66, 0.92, n));
    /* 晚变的几簇还偏黄 */
    fall = mix(fall, vec3(0.84, 0.56, 0.09), 0.6 * smoothstep(0.35, 0.9, vTurn.x));
    /* 花瓣比叶子浅得多，变成叶子要先压下来 */
    c = mix(c, fall * pow(luma * (vTurn.y > 2.5 ? 0.6 : 1.0) / 0.34, 0.72), leaf * k);
  }
#else
  if (uSeason.x > 0.0 && green > 0.0) {
#if defined(THING) && !defined(SOLID)
    /* 一两米一个颜色，挨着的树就不一样；偏青的是常青树，留着 */
    float n = seasonNoise(p / 1.9 + 7.3), blue = 0.51 - 0.5 * min(luma, 0.4), stay = smoothstep(blue - 0.02, blue + 0.03, c.b / c.g);
    vec3 fall = mix(vec3(0.86, 0.47, 0.06), vec3(0.76, 0.24, 0.045), smoothstep(0.25, 0.6, n));
    fall = mix(fall, vec3(0.5, 0.085, 0.045), smoothstep(0.66, 0.92, n));
    c = mix(c, fall * pow(luma / 0.34, 0.72), green * uSeason.x * (1.0 - stay));
#else
    float n = seasonNoise(p / 2.3 + 3.1) * 0.65 + seasonNoise(p * 9.0) * 0.35,
      k = clamp(uSeason.x * 1.5 - n * 0.75, 0.0, 1.0);
    vec3 straw = mix(vec3(0.2, 0.19, 0.06), vec3(0.6, 0.46, 0.13), smoothstep(0.06, 0.5, luma));
    c = mix(c, straw, green * k * 0.86);
#endif
  }
#endif
  if (uSeason.y > 0.0) {
    float k;
    vec3 snow = vec3(0.8, 0.87, 0.97);
#ifndef LEAFY
    float fine = seasonNoise(p * 13.0);
  #ifndef THING
    /* 夜里月光偏蓝，照在雪地上会成宝蓝：雪自己先收掉一点蓝。摆件那边另有一道，不用再收 */
    snow = mix(snow, vec3(0.86, 0.86, 0.74), 0.8 * uSkyK.w);
  #endif
    snow *= 0.9 + 0.14 * fine;
#endif
#if defined(THING) || defined(LEAFY)
  #ifdef SOLID
    /* 边是一个个圆疙瘩，利落地断开。高低也要算进去，不然陡的面上会拉成一道道竖条 */
    vec2 q = p + at.y * vec2(0.8, -0.6);
    float bank = up - 0.72 + uSeason.y * 0.46 + (seasonNoise(q * 9.0) - 0.5) * 0.2 + (seasonNoise(q * 26.0) - 0.5) * 0.06, crisp = min(fwidth(bank), 0.04) + 0.006;
    k = smoothstep(-crisp, crisp, bank);
  #else
    #ifdef LEAFY
    /* 露出来的叶子冻得沉一点、冷一点；越是嫩黄的收得越多，本来就青的杉树还是深绿 */
    float young = vTurn.y < -0.5 ? 0.0 : clamp((c.g - c.b) / max(c.g, 0.01) * 2.2 - 0.75, 0.0, 1.0);
    c = mix(c, luma * vec3(0.52, 0.96, 0.74), green * young * 0.8 * smoothstep(0.15, 0.7, uSeason.y));
    if (vTurn.y < -0.5) {
      /* 布、彩球：朝天的那一面盖白 */
      float who = fract(vLeaf.y * 17.31 + 0.37), gate = 0.58 - uSeason.y * 0.8;
      k = smoothstep(gate, gate + 0.04, up * 0.62 - who * 0.5);
    } else {
      /*
       * 叶子托着雪：雪从叶根往外铺，铺到哪见 snowLoad。雪边是圆圆的一舌，
       * 叶尖留一道绿，两侧不留；攒得少的，绿就宽；头顶被盖着的那一截没有雪。
       */
      float z = vLeaf.z, line = vLeaf.x + 0.2 * z * z + 0.03 * sin(dot(at, vec3(34.0, 23.0, 31.0)) + vLeaf.y * 40.0),
        room = min(min(vLeaf.w, 0.86) - line, vTurn.w * 0.8), thin = fwidth(room) + 0.004;
      k = smoothstep(-thin, thin, room);
      snow = mix(vec3(0.74, 0.83, 0.93), vec3(0.83, 0.89, 0.96), smoothstep(0.0, 0.16, room));
    #ifndef THING
      /* 长在草里的灌木：雪和旁边草地上的一样，夜里收掉一点蓝 */
      snow = mix(snow, vec3(0.86, 0.86, 0.74), 0.8 * uSkyK.w);
    #endif
    }
    #else
    float edge = 0.86 - uSeason.y * 0.5;
    k = smoothstep(edge, edge + 0.06, up * 0.46 + smoothstep(0.05, 0.42, luma) * 0.34);
    #endif
  #endif
    k *= min(1.0, uSeason.y * 4.0);
#else
    /* 垂在外沿的草从上到下是同一个位置，得把高低也算进去，不然雪会化成一道道竖条 */
    p += min(at.y + 0.03, 0.0) * vec2(1.7, 1.1);
    float cover = seasonNoise(p / 0.9 + 1.7) * 0.46 + seasonNoise(p * 4.1) * 0.24 + fine * 0.3, edge = 0.98 - uSeason.y * 1.02;
    k = smoothstep(edge, edge + 0.08, cover);
    /* 雪地里露出来的草冻得发灰，不是夏天那种亮绿 */
    c = mix(c, vec3(0.86, 1.0, 0.84) * luma * 0.95 + 0.03, green * 0.62 * smoothstep(0.25, 0.75, uSeason.y));
  #ifdef BACKING
    /* 垂草后面垫的那层：缝里露出来也是雪影，不是一溜棕 */
    k = 0.8 * smoothstep(0.2, 0.7, uSeason.y);
  #elif defined(HERB)
    /* 小草一片叶子一片叶子地盖：贴地的盖得满，立着的只托住下半截，露着绿的叶尖 */
    {
      float room = vHerb.z - vHerb.x - 0.2 * vHerb.y * vHerb.y, thin = fwidth(room) + 0.004;
      k = smoothstep(-thin, thin, room);
      snow *= mix(0.9, 1.0, smoothstep(0.0, 0.2, room));
    }
  #elif defined(SIDE)
    /* 地块的侧面：沿口上搭着一溜雪，下沿一团一团的，利落地断开 */
    k *= smoothstep(-0.05, 0.05, up - 0.24 + (seasonNoise(at.xz * 6.0) - 0.5) * 0.5);
  #elif !defined(FLAT_INK)
    k *= smoothstep(0.1, 0.5, up);
  #endif
#endif
    c = mix(c, snow, k * 0.95);
  }
  return c;
}
`;
