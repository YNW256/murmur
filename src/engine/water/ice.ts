import * as T from "three";
import { GROWN, LEAN, NET, SLANT } from "./frost";

/** 冰自己的数，由 waters.ts 填。所有水面共用一份 */
export const iceUniforms = {
  /** 冷：x 冻到几成，y 冰上积了几成雪，zw 太阳从哪边来（雪檐的影子往哪落） */ uFrost: {
    value: new T.Vector4(),
  },
  /** x 冰最厚的地方多厚（米），y 裂到几成，z 气泡多少 */ uIce: { value: new T.Vector3(0.3, 1, 0) },
};
/** 隔着冰看水底：石头不在直直看过去的地方，在光折过以后落到的地方。冻上了才有，慢慢错过去。接在河床的着色器里 */
export const seenGlsl = /* glsl */ `
#ifdef UNDER_ICE
uniform vec4 uFrost;
vec2 seenAside(vec3 at, float deep) {
  vec3 eye = normalize(cameraPosition - at);
  vec2 b = eye.xz / 1.31;
  return (eye.xz / max(eye.y, 0.2) - b / sqrt(1.0 - dot(b, b))) * deep * smoothstep(0.3, 0.92, uFrost.x);
}
#endif
`;
/**
 * 冰。接在水面的着色器里（look.ts），要用到那边的 poolA、poolHash、waver。
 *   一块块从岸边往中间冻，冻多少看 uFrost；雪从岸上压过来。
 * 冰有厚度，靠的是里外两层走得不一样快：
 *   面上的（缝口的线、薄霜、划痕、雪、影子、倒影）钉在冰面上；
 *   里头的（墙、雾、气泡、落叶、冰底的深浅）顺着折过的视线往下找，沉得越深，转镜头时错开越多。
 */
export const iceGlsl = /* glsl */ `
#ifndef ICE
const float gIce = 0.0, gSnow = 0.0;
vec3 iceDusk(vec3 c, float night) { return c; }
#else
uniform sampler2D uFrostMap;
uniform vec3 uFrostAt; // 见 frost.ts 的 frostMap：xy 找裂缝的格子横竖几格，z 从第几行开始
uniform vec4 uFrost;
uniform vec3 uIce;
/* 冰盖住几成、雪盖住几成 */
float gIce, gSnow;

/* 冰有多厚的雪：岸上压过来的一圈雪檐，边是大波浪，外面掉了几个小岛。大于 0 是有雪，数是离雪边多远（米） */
float drift(vec2 p, float shore) {
  float wide = uFrost.y * (0.15 + 0.17 * waver(p * 1.25 + vec2(17.0, 4.0)) + 0.075 * waver(p * 5.1 + 2.0));
  /* 冰中间漂着的小岛，和薄霜是同一处 */
  wide = max(wide, shore + 0.2 * (waver(p * 1.55 + 31.0) - 1.12 + 0.42 * uFrost.y));
  return wide - shore + uFrost.y * 0.03 * waver(p * 10.0);
}
/* 离石头、木桩多远。那张图只记两拃以内，再远就当很远：直接用的话，雪边会齐刷刷地断在那儿 */
float clearOf(float near) { return near + 0.03 + 3.0 * smoothstep(0.08, 0.2, near); }
/*
 * 面上的薄霜：从岸上往里伸几处大的，有的地方伸进去很深，有的地方一点没有，中间漂一两个小岛。
 * 大于 0 是有霜，数大约是离霜边多远（米）
 */
float rimeAt(vec2 p, float shore) {
  float reach = 0.05 + 0.46 * waver(p * 1.25 + vec2(17.0, 4.0)) + 0.09 * waver(p * 3.1 + 9.0);
  float isle = 0.2 * (waver(p * 1.55 + 31.0) + 0.3 * waver(p * 4.3 + 3.0) - 0.62);
  return max(reach - shore, isle);
}
/*
 * 这一格的冰：x 离冰的边多远（负的是水），y 冻了多久（1 是刚长满），z 离冰块的边多远。
 * 先从心里长出来，长到碰着旁边的。旁边还是水，就留一道圆圆的边；旁边也冻上了才合拢
 */
vec3 floeAt(ivec2 a) {
  vec3 k = texelFetch(uFrostMap, a, 0).rgb;
  vec2 age = (uFrost.x - k.yz) / ${GROWN};
  vec2 grown = smoothstep(0.0, 1.0, age);
  float own = k.x - mix(0.2, mix(0.014, -0.03, smoothstep(0.55, 1.0, age.y)), grown.x);
  /* 自己还是水、隔壁冻上了：接着隔壁的边往这边数，越过去越负，边才是顺的，不会照着格子一齿一齿 */
  return vec3(max(age.x < 0.0 ? -0.2 : own, -k.x - mix(0.2, 0.014, grown.y)), age.x, k.x);
}
/* 快冻实了没有：裂缝这时候才长 */
float coldness() { return smoothstep(0.6, 0.92, uFrost.x); }
/*
 * 从缝口垂下去的那堵墙，视线撞在 z 米深的地方。返回颜色和盖住几成。
 *   tall 这里垂多深；at 是它正上方冰面上的位置；face 视线正对着它几成
 * 缝口那一段最亮，自己就有宽度，平着走一小截，再一路匀匀地化进冰里，没有下边沿。
 * 斜着擦过去时视线在里头走得长，所以越侧着看越实
 */
vec4 wallAt(bool small, bool sunk, vec2 at, float z, float tall, float deep, float face) {
  float h = clamp((sunk ? z - deep * 0.3 : z) / max(tall, 1e-4), 0.0, 1.0);
  /* 到底时别成了负的一丁点：开方会算出一条黑边 */
  float fade = clamp(1.0 - (h - 0.05) / 0.95, 0.0, 1.0);
  fade *= sqrt(sqrt(fade));
  /* 埋着的没有缝口，上沿也是软的；沉在底下，颜色离冰近 */
  if (sunk) fade *= 0.8 * smoothstep(0.0, 0.4, h);
  float much = fade * (small ? 0.5 : sunk ? 0.62 : 0.94);
  /* 墙上隔一大截有一块霜，手刷上去似的一大笔，钉在墙上跟着一起透视；多数地方是干净的 */
  if (!small && !sunk) much += 0.2 * smoothstep(0.36, 0.5, waver(at * 2.6 + z * vec2(7.0, -6.0))) * fade * smoothstep(0.1, 0.3, h);
  much = 1.0 - pow(1.0 - min(much, 0.96), clamp(0.55 / face, 0.9, 2.4));
  return vec4(mix(vec3(0.15, 0.4, 0.48), vec3(0.58, 0.81, 0.82), fade), much);
}
/*
 * 冰里的裂缝。面上是一条线；底下垂着一堵墙，斜斜的：从侧面看得见一整片，正对着它的边就收成一条线。
 * 顺着视线从冰面走到冰底，路过的每一格都问一遍里头有哪几段缝（见 frost.ts 的 cells）。
 * 视线和墙都是直的，撞在多深的地方一步就解出来，不用一层层去试，所以没有断层，缝碰头的地方也接得严。
 *   w 每往下一米，视线相对墙走了几米。墙都往一边斜一点点，减掉它，就只要在冰面上走一条直线、看它碰到哪几段缝
 *   deep 冰多厚；ripe 裂到几成；long_ 是视线每往下一米一共走多长
 * 返回颜色和盖住几成，先碰到的盖在前面。line 是面上的线
 */
vec4 cracks(vec2 p, vec2 w, float deep, float ripe, float px, float long_, out float line) {
  vec4 sum = vec4(0.0);
  line = 0.0;
  vec2 g = (p - uPoolAt.xy) / ${NET.toFixed(2)}, run = w / ${NET.toFixed(2)}, way = sign(run), each = 1.0 / max(abs(run), 1e-5);
  vec2 at = floor(g), next = (max(way, 0.0) - way * (g - at)) * each;
  float from = 0.0;
  for (int i = 0; i < 12; i++) {
    if (any(lessThan(at, vec2(0.0))) || any(greaterThanEqual(at, uFrostAt.xy))) break;
    vec4 cell = texelFetch(uFrostMap, ivec2(at + vec2(0.5, uFrostAt.z + 0.5)), 0);
    if (cell.x < 0.0) {
      /* 空的：周围这么多格都不用问 */
      vec2 skip = next + (-cell.x - 1.0) * each;
      from = min(skip.x, skip.y);
      if (from >= deep) break;
      at = floor(g + run * (from + 1e-4));
      next = (max(way, 0.0) + way * (at - g)) * each;
      continue;
    }
    float to = min(min(next.x, next.y), deep);
    /* 细缝都浅，走到这么深就不用再问，它们排在后头 */
    int big = int(cell.z), many = from > deep * 0.27 ? big : int(cell.w);
    ivec2 o = ivec2(cell.xy);
    for (int j = 0; j < many; j++, o.x += 2) {
      vec4 ends = texelFetch(uFrostMap, o, 0);
      vec2 e = ends.zw - ends.xy, a = ends.xy - p;
      float over = w.x * e.y - w.y * e.x, z = (a.x * e.y - a.y * e.x) / over, t = (a.x * w.y - a.y * w.x) / over;
      /* 顺着缝看过去时 over 是零，z 和 t 算不出来：这样写，算不出来的也当没撞上 */
      bool hit = t >= 0.0 && t < 1.0 && z >= from && z < to;
      float u = 0.0, d = 1.0;
      if (from <= 0.0) {
        u = clamp(-dot(a, e) / dot(e, e), 0.0, 1.0);
        d = length(a + e * u);
      }
      if (!hit && d > 0.015) continue;
      vec4 k = texelFetch(uFrostMap, o + ivec2(1, 0), 0);
      vec2 heavy = floor(k.zw) / 255.0;
      bool small = j >= big, sunk = k.x < -0.5;
      if (sunk) k.xy = -1.0 - k.xy;
      if (d < 0.015 && !sunk) {
        /* 墙收成一条边的时候也看得见缝：和墙顶一个颜色，有轻有重。比一个像素还细就变淡，不变粗 */
        float bold = mix(heavy.x, heavy.y, u) * smoothstep(0.0, 0.25, ripe - mix(k.x, k.y, u));
        float wide = 0.0006 + (small ? 0.0006 : 0.0016) * bold, broad = clamp(px * 0.75, wide, 0.009);
        line = max(line, smoothstep(broad + px * 0.6, broad - px * 0.6, d) * wide / broad * (small ? 0.4 : 0.8) * smoothstep(0.0, 0.8, bold));
      }
      float open_ = ripe - mix(k.x, k.y, t);
      if (!hit || open_ <= 0.0) continue;
      float tall = deep * mix(fract(k.z), fract(k.w), t) * (small ? 0.27 : sunk ? 0.6 : 1.0) * smoothstep(0.0, 0.3, open_);
      if (z > (sunk ? deep * 0.3 + tall : tall)) continue;
      float cut_ = abs(over) / length(e);
      vec4 v = wallAt(small, sunk, p + w * z, z, tall, deep, cut_ / long_);
      /* 缝重的地方，底下那片也实；贴着缝口的那一像素按盖住多少淡进来，不起锯齿 */
      v.a *= (0.55 + 0.45 * mix(heavy.x, heavy.y, t)) * min(1.0, z * cut_ / px + 0.1);
      sum += vec4(v.rgb, 1.0) * v.a * (1.0 - sum.a);
    }
    if (to >= deep || sum.a > 0.96) break;
    from = to;
    if (next.x < next.y) { next.x += each.x; at.x += way.x; }
    else { next.y += each.y; at.y += way.y; }
  }
  return sum;
}
/*
 * 气泡：冻住的时候从水底一个接一个往上冒，停在半路上，成了歪歪扭扭的一串。多数地方一颗也没有，隔一两米才有一处。
 * 每一颗有自己的深浅，所以俯看挤在一起，斜着看拉成一串；越深越淡，边是软的
 */
vec3 bubbles(vec3 c, vec2 p, vec2 go, float deep, float px) {
  /* 两层格子错开放：头一层隔一米多一处，“气泡”拉过一半，第二层才慢慢添上 */
  for (int g = 0; g < 2; g++) {
    float herd = g == 0 ? 1.05 : 0.8, some = g == 0 ? uIce.z * 1.3 : uIce.z * 1.8 - 0.9, salt = float(g) * 31.7;
    vec2 mid = p + go * deep * 0.45, lot = floor(mid / herd) + salt;
    float luck = poolHash(lot + 8.1);
    if (luck > some) continue;
    vec2 heart = (lot - salt + 0.3 + 0.4 * vec2(poolHash(lot + 0.7), poolHash(lot + 5.9))) * herd;
    if (distance(mid, heart) > 0.13 + deep * 0.55) continue;
    /* 从最底下一颗往上盖 */
    for (int n = 0; n < 9; n++) {
      float k = float(n), one = poolHash(lot + k * 3.7 + 1.1), two = poolHash(lot + k * 5.3 + 2.9), up = (k + one) / 9.0;
      /* 两串：一串长的，旁边跟着几颗零星的 */
      float stray = step(0.68, two);
      vec2 o = heart + 0.022 * vec2(sin(up * 5.0 + luck * 40.0), cos(up * 4.0 + luck * 90.0)) + (0.016 + 0.08 * stray) * (vec2(one, fract(two * 7.0)) - 0.5) * 2.0;
      /* 多数很小，偶尔一颗大的 */
      float r = (0.0035 + 0.022 * pow(fract(one * 13.0), 3.0) * (1.0 - 0.6 * stray)) * (0.8 + 0.6 * uIce.z), d = distance(p + go * deep * mix(0.86, 0.06, up), o);
      c = mix(c, vec3(0.62, 0.8, 0.81), smoothstep(r + max(px, r * 0.3), r - max(px, r * 0.3), d) * min(1.0, r / px) * mix(0.14, 0.66, up * up));
    }
  }
  return c;
}
/* 冻在里面的落叶：隔一两米才有一片，两头尖，中间一道叶脉 */
vec3 frozenLeaf(vec3 c, vec2 p, vec2 go, float deep, float px) {
  const float cell = 0.95;
  vec2 q = p + go * deep * 0.3, id = floor(q / cell + 0.37);
  if (poolHash(id + 3.1) > 0.24) return c;
  float a = poolHash(id + 8.8) * 6.28, tilt = poolHash(id + 4.4) - 0.5;
  vec2 o = (id - 0.37 + 0.5 + (vec2(poolHash(id), poolHash(id + 5.3)) - 0.5) * 0.6) * cell, along = vec2(cos(a), sin(a)), across = vec2(-along.y, along.x);
  /* 叶子歪着：一头深一头浅 */
  vec2 v = q - o;
  v += go * dot(v, along) * tilt * 0.9;
  float u = dot(v, along) / 0.062;
  if (abs(u) > 1.2) return c;
  float s = dot(v, across) + 0.007 * u * u, w = 0.027 * (1.0 - u * u) * (1.0 + 0.35 * u);
  float body = smoothstep(px, -px, abs(s) - w) * step(abs(u), 1.0), stem = smoothstep(px, -px, abs(s) - 0.0014) * step(-1.2, u) * step(u, 0.8);
  vec3 ink = mix(vec3(0.62, 0.36, 0.16), vec3(0.7, 0.24, 0.13), poolHash(id + 2.2)) * mix(0.82, 1.08, step(0.0, s));
  /* 太远了只剩一两个像素，会一闪一闪：淡掉 */
  return mix(c, mix(mix(c, mix(ink, c, 0.3), body), mix(c, vec3(0.4, 0.27, 0.17), 0.65), stem), smoothstep(0.03, 0.014, px));
}
/* 面上的划痕：几道又长又细、微微弯的浅线，钉在冰面上不动。它不动，里头的动，两层才分得开 */
float scuffs(vec2 p, float px) {
  float lit = 0.0;
  for (int n = 0; n < 2; n++) {
    vec2 way = n == 0 ? vec2(0.94, 0.34) : vec2(0.5, -0.866), q = vec2(dot(p, way), dot(p, vec2(-way.y, way.x))) + float(n) * 5.7;
    const vec2 cell = vec2(0.7, 0.3);
    float row = floor(q.y / cell.y), x = q.x / cell.x + poolHash(vec2(row, 3.3)) * 7.0;
    vec2 id = vec2(floor(x), row) + float(n) * 17.0;
    if (poolHash(id + 6.1) > 0.17) continue;
    float u = (fract(x) - 0.5) * 2.0 / mix(0.35, 0.95, poolHash(id)), s = q.y - (row + 0.5 + (poolHash(id + 5.3) - 0.5) * 0.5) * cell.y - (poolHash(id + 3.3) - 0.5) * 0.13 * u * u;
    float w = 0.0013 * (1.0 - u * u), broad = max(w, px * 0.7);
    if (w > 0.0) lit = max(lit, smoothstep(broad + px * 0.5, broad - px * 0.5, abs(s)) * w / broad);
  }
  return lit;
}
/* 这一点的冰，见 floeAt。四格各算各的再调匀：先调匀再算的话，两块冰交界的地方会冒出一条假的 */
vec3 floesAt(vec2 p) {
  vec2 at = poolUv(p) * vec2(textureSize(uPoolA, 0)) - 0.5, i = floor(at), f = at - i;
  ivec2 a = ivec2(i);
  return mix(mix(floeAt(a), floeAt(a + ivec2(1, 0)), f.x), mix(floeAt(a + ivec2(0, 1)), floeAt(a + ivec2(1, 1)), f.x), f.y);
}
/* x 大缝隔开的这一大块比别的深还是浅，-1 到 1；y 缝边上的雾多浓。见 frost.ts 的 slabs */
vec2 slabAt(vec2 p) {
  vec2 at = poolUv(p) * vec2(textureSize(uPoolA, 0)) - 0.5, i = floor(at), f = at - i;
  ivec2 a = ivec2(i);
  vec4 k = vec4(texelFetch(uFrostMap, a, 0).a, texelFetch(uFrostMap, a + ivec2(1, 0), 0).a, texelFetch(uFrostMap, a + ivec2(0, 1), 0).a, texelFetch(uFrostMap, a + ivec2(1, 1), 0).a);
  vec4 fog = floor(k * 0.25), tone = k - fog * 4.0 - 1.0, w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  return vec2(dot(tone, w), dot(fog, w) / 63.0);
}
/*
 * 每往下一米，视线横着走几米：进了冰先折一下（折射率 1.31）。折过以后最斜也就五十度，贴着冰面看，里头的东西也不会拉丝。
 * 冰面不是绝对的平，折进去的方向跟着歪一点点：越深的东西，边越有一点扭
 */
vec2 bentBy(vec3 eye, vec2 p) {
  vec2 b = eye.xz / 1.31;
  return -b / sqrt(1.0 - dot(b, b)) + lean(p * 3.6) * 0.03;
}
/* 冰有多厚，米：岸边薄，中间厚 */
float deepAt(float shore) { return max(uIce.x, 0.004) * (1.0 - exp(-max(shore, 0.0) / 0.13)) * mix(0.35, 1.0, coldness()); }
/* 裂缝盖住什么颜色、盖住几成；面上那条线有多亮 */
vec4 gVeil;
float gLine;
/*
 * 裂缝要最先算，算完只记住五个数。放在后面算，画面一样，可那时手上记着一大把别的数，
 * 显卡能并排算的像素就少了，整片冰每帧要多两毫秒
 */
void iceFirst(vec2 p, float shore, vec3 eye, float px) {
  gVeil = vec4(0.0);
  gLine = 0.0;
  float cold = coldness();
  if (cold <= 0.0 || uIce.y <= 0.0 || shore < -0.03) return;
  float deep = deepAt(shore);
  vec2 go = bentBy(eye, p);
  gVeil = cracks(p, go - vec2(${SLANT.join(", ")}) * min(1.0, ${LEAN.toFixed(2)} / deep), deep, cold * uIce.y, px, length(vec3(go, 1.0)), gLine);
  gVeil.rgb /= max(gVeil.a, 1e-4);
}
/* 冰块的侧面，隔着一层水看 */
const vec3 SIDE = vec3(0.31, 0.56, 0.6);
/* 冰盖住几成放进 gIce，雪盖住几成放进 gSnow。返回冰的颜色，w 是有多实 */
vec4 iceAt(vec2 p, float shore, float near, vec3 eye, float w1, float w2, float w3, float px) {
  vec3 k = floesAt(p);
  float wobble = w2 * 0.008 + w3 * 0.003, rim = k.x + wobble, age = max(k.y, 0.0);
  gIce = smoothstep(-px - 0.001, px + 0.001, rim);
  gSnow = 0.0;
  vec2 go = bentBy(eye, p);
  float cold = coldness(), thick = mix(clamp(age * 0.3, 0.0, 1.0), 1.0, cold), side = 0.0, face = 0.0;
  /* 还没冻合：隔着水看得见对面那块冰的侧面；自己这一块，也看得出挨着水的那条边有多厚 */
  if (uFrost.x < 0.95 && abs(rim) < 0.07) {
    float in_ = floesAt(p + go * uIce.x * 0.28).x + wobble;
    side = smoothstep(-px, px + 0.004, in_) * (1.0 - gIce) * 0.8;
    face = smoothstep(0.002, -0.012 - px, in_);
  }
  if (gIce < 0.004) {
    gIce = side;
    return vec4(SIDE, 0.9);
  }
  float deep = deepAt(shore);
  /* 冰自己的颜色：看它走到冰底时离岸多远。岸边薄、透着绿，中间厚、发蓝。镜头一转，深浅的界线跟着挪，就看得出底在下面 */
  vec2 sole = p + go * deep;
  /* 岸边浅的那一圈有宽有窄，不然像浴缸的边 */
  float under = poolA(sole).r * mix(0.75, 2.6, smoothstep(-0.5, 0.6, waver(sole * 1.35 + 50.0)));
  vec2 slab = slabAt(p + go * deep * 0.12);
  vec3 c = mix(vec3(0.44, 0.67, 0.68), vec3(0.13, 0.32, 0.4), smoothstep(0.02, 0.17, under));
  /* 越冻越厚，才越往下暗 */
  c = mix(c, vec3(0.062, 0.2, 0.28), smoothstep(0.12, 0.4, under) * mix(0.35, 1.0, cold));
  /* 大缝隔开的几大块，一块深一块浅，像几块厚板拼起来的 */
  c *= 1.0 + vec3(0.36, 0.29, 0.25) * slab.x * cold * smoothstep(0.0, 0.7, uIce.y);
  /* 半深的地方隐隐约约几片拉长的乳白，很大、很淡，夜里多一点。它在自己的深度上走 */
  vec2 q = p + go * deep * 0.5;
  float cloud = waver(vec2(dot(q, vec2(0.86, 0.5)) * 0.7 + 3.0, dot(q, vec2(-0.5, 0.86)) * 1.7));
  c = mix(c, vec3(0.3, 0.52, 0.58), smoothstep(0.1, 0.9, cloud) * mix(0.16, 0.34, min(1.0, uSkyK.w * 1.6)) * smoothstep(0.08, 0.25, under));
  c = mix(c, vec3(0.45, 0.72, 0.77), 0.75 * (1.0 - thick));
  /* 岸边薄，透得见沙子和石头；中间也还透一点 */
  float solid = mix(0.62, 0.92, mix(0.6, 1.0, thick) * smoothstep(0.01, 0.2, under));
  if (thick > 0.0) {
    if (uIce.z > 0.0) c = mix(c, bubbles(c, p, go, deep, px), thick);
    c = mix(c, frozenLeaf(c, p, go, deep, px), thick);
  }
  /* 裂缝：先是缝边上散开的雾，再是墙，再是缝口 */
  if (cold > 0.0 && uIce.y > 0.0) {
    c = mix(c, vec3(0.5, 0.74, 0.78), slab.y * 0.4 * smoothstep(0.5, 1.0, cold * uIce.y));
    c = mix(c, gVeil.rgb, gVeil.a);
    c = mix(c, vec3(0.66, 0.85, 0.86), gLine);
  }
  /* 薄霜盖在面上：外沿薄，里头厚一点，两块颜色，边是干净的 */
  float rime = rimeAt(p, min(shore, clearOf(near))) + 0.008 * w3, dust = smoothstep(-px, px + 0.002, rime) * cold;
  c *= 1.0 - 0.16 * smoothstep(-0.03, 0.0, rime) * (cold - dust);
  c = mix(c, vec3(0.5, 0.74, 0.78), dust * 0.6);
  c = mix(c, vec3(0.72, 0.87, 0.89), smoothstep(0.024 - px, 0.026 + px, rime) * cold * 0.72);
  solid = mix(solid, 0.96, dust);
  c = mix(c, vec3(0.8, 0.89, 0.89), scuffs(p, px) * 0.15 * thick);
  /* 刚冻上的边和冻合了的缝，都亮一点。冻实以后就看不出了，不然整片冰像铺了一层格子纸 */
  float seam = smoothstep(0.016 + px, 0.004, k.z + w3 * 0.003);
  c = mix(c, vec3(0.5, 0.72, 0.74), face * 0.5);
  c = mix(c, vec3(0.74, 0.85, 0.85), max(smoothstep(0.012, 0.004, rim) * 0.85, seam * 0.26) * (1.0 - cold));
  /* 雪：先是边上一圈影子，再是雪 */
  if (uFrost.y > 0.0) {
    float s = drift(p, min(shore, clearOf(near))), high = drift(p + uFrost.zw * 0.022, min(poolA(p + uFrost.zw * 0.022).r, clearOf(near)));
    gSnow = smoothstep(-px - 0.001, px + 0.001, s);
    c *= 1.0 - 0.42 * smoothstep(-0.006, 0.004, high) * (1.0 - gSnow) * vec3(1.0, 0.86, 0.6);
    c = mix(c, mix(vec3(0.66, 0.75, 0.86), vec3(0.86, 0.91, 0.97), smoothstep(0.0, 0.016, s)) * (0.97 + 0.03 * w2), gSnow);
    solid = mix(solid, 1.0, gSnow);
  }
  if (side > 0.0) {
    c = mix(SIDE, c, gIce / (gIce + side));
    gIce += side;
  }
  return vec4(c, solid);
}
/* 冻实了的地方：水纹、波、岸上草的倒影都看不见了，那一大段不用算，直接定好倒影往哪看。water 是冰底下水的颜色 */
vec3 iceOnly(vec4 ice, vec3 water, float alpha, vec2 p, vec3 eye, float shore, float s1, float s2) {
  float night = min(1.0, uSkyK.w * 1.6), slant = pow(1.0 - clamp(eye.y, 0.0, 1.0), 1.7);
  gFoam = gBank = gStroke = 0.0;
  gAway = 2.0;
  /* 冰面不动，只有一点点不平 */
  gTilt = gCast = lean(p * 6.0 + 9.1) * 0.022;
  gRay = reflect(-eye, normalize(vec3(-gTilt.x, 1.0, -gTilt.y)));
  gRay.y = max(gRay.y, 0.03);
  /* 映得比水弱；越贴着冰面看越亮 */
  gShow = clamp(0.03 + 1.12 * slant, 0.0, 1.0) * mix(0.36, 0.6, slant) * min(1.0, vKind.r * 1.55) * uShow * mix(mix(0.1, 0.42, night), mix(0.8, 1.0, max(night, s2)), s1) * smoothstep(0.0, 0.03, shore) * (1.0 - gSnow);
  gAlpha = max(ice.a, alpha * 0.8) * smoothstep(-0.03, -0.012, shore);
  return mix(water, ice.rgb, mix(0.94, 1.0, gSnow));
}
#ifdef PLACED
vec3 iceDusk(vec3 c, float night) {
  /* 夜里水收掉的那一份蓝，冰和雪不用收：和岸上的雪是一个颜色 */
  c *= mix(vec3(1.0), vec3(1.0, 0.8, 1.32), uDusk.x * gIce * mix(0.75, 1.0, gSnow));
  /* 傍晚的金光照在青灰的冰上是褐的，像脏了：往玫瑰紫带一点，和水里的影子一家 */
  c = mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.12, 0.84, 1.75), 0.55 * rosyOf(uSkyK.y) * gIce * (1.0 - gSnow));
  /* 夜里的雪是蓝的，冰得跟上，不然中间一块灰褐 */
  c *= mix(vec3(1.0), vec3(0.5, 0.88, 1.55), min(1.0, night * 1.3) * gIce * mix(0.8, 0.35, gSnow));
  return c;
}
#endif
#endif
`;
