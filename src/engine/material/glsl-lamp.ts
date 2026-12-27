/** 灯最多同时照亮几处石头和墙：离镜头最近的这么多盏。一栋房子就有四五扇窗，所以要留宽一点。草和地面查图，多少盏都一样快 */
export const LAMPS = 20;

/**
 * 灯光。两种查法，亮度是同一条曲线：
 *   草、花、地面  查一张俯看的图（sky/lamplight.ts 画好的，灯脚下的影子也在里面）
 *   石头、墙、树  挨个问最近的几盏灯，因为要知道光从哪边来
 */
export const lampGlsl = /* glsl */ `
#ifdef PLACED
uniform vec4 uLampAt, uLampTile, uLampK;
/* 这一点被灯照到多少，最后调色时还要用 */
vec3 lampHere = vec3(0.0);
/* 灯光压过夜色几成，调色时看它 */
float lampWon = 0.0;

/* 几盏灯叠在一起、或者贴着墙的时候压一压：越亮压得越多，颜色不变，墙还是墙的颜色 */
vec3 lampEase(vec3 c) { return c / (1.0 + 0.9 * dot(c, vec3(0.2126, 0.7152, 0.0722))); }
vec3 lampPool(vec2 p) {
  vec2 q = (p - uLampAt.xy) * uLampAt.zw + 0.5;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) return vec3(0.0);
  return texture2D(uGlowMap, q * uLampTile.zw + uLampTile.xy).rgb;
}
#ifdef THING
uniform vec4 uLamps[${LAMPS}], uLampHue[${LAMPS}];
uniform vec2 uLampOut[${LAMPS}];
#endif
#endif
`;
/** 离灯多远、有多亮、什么颜色。x 是“走了几成路” */
export const lampFadeGlsl = /* glsl */ `
/* 近处压平，远处慢慢收，收到零的那一头特别缓，看不出光圈的边 */
float lampFade(float x) {
  float k = max(0.0, 1.0 - x * x);
  return k * k * k / (1.0 + 1.6 * x * x);
}
/* 越远越偏琥珀色 */
vec3 lampHue(vec3 c, float x, float warm) {
  return c * mix(vec3(1.0), vec3(1.0, 0.66, 0.3), warm * smoothstep(0.0, 0.85, x));
}
`;
export const lampThingGlsl = /* glsl */ `
#ifdef THING
/* n 是世界里的朝向，wrap 是光能绕到背面多少，rest 是背着灯的面还剩几成 */
vec3 lampOnThing(vec3 p, vec3 n, float wrap, float rest) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < LAMP_MOST; i++) {
    vec4 L = uLamps[i];
    if (L.w <= 0.0) break;
    vec3 v = L.xyz - p;
    float d = length(v), x = d / L.w;
    if (x >= 1.0) continue;
    /* 背着灯的面也不是全黑：地和墙会把光弹回来一点 */
    float back = rest, front = 1.0;
    vec2 way = uLampOut[i];
    float kind = dot(way, way), high = -v.y / max(d, 0.02); // high 是比灯高多少：正上方是 1
    if (kind < 0.5) {
      /* 灯笼、路灯头上有盖：往上的光少一半多，屋顶和树冠不会整片发橙 */
      front = 1.0 - 0.62 * smoothstep(0.08, 0.75, high);
    } else if (kind < 2.0) {
      /* 窗户的光往外、往下走：窗子后面照不到，往上越来越弱。窗子离墙几厘米，墙面自己要留住 */
      front = smoothstep(-0.3, -0.08, -dot(v.xz, way)) * (1.0 - 0.65 * smoothstep(0.2, 0.85, high));
      if (front <= 0.0) continue;
      /* 窗子两边的墙几乎和光平着，按朝向算就全暗了：和窗子朝一边的多留一点 */
      back = mix(0.05, 0.3, clamp(dot(n.xz, way), 0.0, 1.0));
    }
    float face = mix(back, 1.0, clamp((dot(n, v) / max(d, 0.02) + wrap) / (1.0 + wrap), 0.0, 1.0));
    sum += lampHue(uLampHue[i].rgb, x, uLampK.z) * lampFade(x) * face * front * uLampHue[i].w;
  }
  return sum;
}
#endif
`;
