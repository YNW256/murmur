import { SEAMS } from "../material/glsl-pool";

/**
 * 水面上会动的画法。一笔也不是贴上去的形状：线都是从真的在走的几列波上取下来的，
 * 所以自己会滑、会伸缩、会断开、会并到一起，没有固定的轮廓。
 *   zephyr   风纹：和草浪同一阵风，吹到哪哪里起一片细碎的横纹，过去了又是干净的镜面
 *   threads  水丝：溪水里顺着水走的细线，绕开石头又合拢
 *   skirt    水碰到东西的那道边：照着水线真正的轮廓（brim.ts），一呼一吸，隔一会儿往外送一圈
 *   waveInk  手、球、船推出来的波（swell.ts）
 */
export const liveGlsl = /* glsl */ `
uniform float uWindWent;
uniform vec3 uGusty;          // 草浪：x 两道隔多远，y 一道多宽，z 阵风

/*
 * 几列波叠在一起，取浪头那一线。z 是叠起来的波：长短是这里有多大劲，方向是走到第几拍。
 * 劲过了门槛 least 才露出线来，劲小就细、就断。几列波快慢不一，断口一直在挪；叠出来正好抵消的那一点上，
 * 一条线会分成两条、两条会并成一条。len 是波长，返回盖住几成
 */
float crest(vec2 z, float least, float len, float thick, float px) {
  float much = length(z), on = smoothstep(least, least + 0.45, much);
  if (on <= 0.0 || z.x < 0.0) return 0.0;
  float far = abs(z.y) / much * len / 6.2832, w = thick * on;
  return smoothstep(w + px, max(0.0, w - px), far) * min(1.0, w / px);
}
vec2 beat(float a) { return vec2(cos(a), sin(a)); }

/* r 是坐标：x 横着风，y 顺着风。len 是平常一道纹隔多远 */
float wavelets(vec2 r, float len, float gust, float time, float px) {
  float k = 6.2832 / len, go = time * 0.15 * k * sqrt(len / 0.055);
  /* 自己弯弯扭扭的，疏密也不匀，不是拿尺子打的排线。每一道弯得不一样：弯的样子顺着风慢慢变 */
  float bend = 3.10 * sin(r.x * 3.7 + 1.5 * sin(r.y * 2.9 - time * 0.2) + time * 0.37)
    + 2.20 * sin(r.x * 9.1 - r.y * 7.3 - time * 0.8 + 1.2 * sin(r.x * 2.7))
    + 0.85 * sin(r.x * 21.0 + r.y * 13.0 + time * 1.3);
  vec2 z = beat(r.y * k - go + bend)
    + 0.8 * beat(r.y * k * 0.83 + r.x * k * 0.10 - go * 0.9 + 0.7 * bend + 1.9)
    + 0.6 * beat(r.y * k * 1.19 - r.x * k * 0.16 - go * 1.12 + 1.25 * bend + 4.1);
  return crest(z, mix(1.35, 0.3, gust), len, len * 0.042, px);
}
/*
 * 风纹。brim 是离水线多远。没有风、没轮到的地方是 0：大片都是干净的镜面
 */
float zephyr(vec2 p, float ripple, float shore, float brim, float time, float px) {
  float wind = min(1.4, uBreeze.w);
  if (wind < 0.03 || ripple <= 0.0) return 0.0;
  vec2 dir = uBreeze.xy, r = vec2(dot(p, vec2(-dir.y, dir.x)), dot(p, dir));
  /* 和草浪是同一道：草弯下去的时候，水上正好起纹 */
  float gap = abs(fract((r.y - uWindWent) / uGusty.x + 0.035 * sin(r.x * 2.1) + 0.25) - 0.5) * uGusty.x, half_ = 0.5 * min(uGusty.x, uGusty.y);
  float pulse = 1.0 - smoothstep(half_ * 0.15, half_ * 1.15, gap);
  /* 一道浪里也不是处处都有，一片一片的，跟着风一起往前走 */
  vec2 q = vec2(r.x, r.y - uWindWent * 0.85);
  float patch_ = 0.62 * waver(q * vec2(1.25, 1.0) + 3.1) + 0.38 * waver(q * vec2(4.1, 2.9) + 9.7);
  float gust = smoothstep(0.1, 0.62, pulse * smoothstep(-0.5, 0.32, patch_)) * smoothstep(0.0, 0.5, uGusty.z) * wind * min(1.0, ripple * 1.8);
  if (gust < 0.04) return 0.0;
  /* 石头、岸的背后吹不着：那里有一小块安静的水 */
  gust *= smoothstep(0.0, 0.09, brimOnly(p - dir * 0.1)) * smoothstep(0.02, 0.18, brimOnly(p - dir * 0.24)) * smoothstep(-0.02, 0.12, poolA(p - dir * 0.26).r);
  gust *= smoothstep(0.015, 0.06, min(shore, brim));
  if (gust < 0.04) return 0.0;
  gust = min(1.0, gust);
  /* 远了，线比一个像素还细就会闪：换成宽一倍的一档，两档之间慢慢换；再远只剩淡淡一片 */
  float n = max(0.0, log2(px * 13.0 / 0.090)), step_ = floor(n), mix_ = smoothstep(0.55, 1.0, n - step_), len = 0.090 * exp2(step_);
  float line = mix_ < 1.0 ? wavelets(r, len, gust, time, px) * (1.0 - mix_) : 0.0;
  if (mix_ > 0.0) line += wavelets(r, len * 2.0, gust, time, px) * mix_;
  return mix(line * smoothstep(0.05, 0.6, gust) * 0.6, gust * 0.08, smoothstep(1.6, 2.6, n));
}

/* 溪水。返回 x 亮的一线，y 旁边暗的一线，z 水面顺着流往哪歪 */
vec3 threads(vec2 p, vec2 flow, float ripple, float shore, float brim, float time, float px) {
  vec2 k = course(p);
  /* 坐标在这里拧成一团（溪水拐急弯、自己碰上自己）：不画 */
  float quiet = smoothstep(3.2, 1.8, length(vec2(dFdx(k.x), dFdy(k.x))) / max(length(vec2(length(dFdx(p)), length(dFdy(p)))), 1e-6));
  /* 地块上的水和接出去的那段各数各的，在缝上对不齐：到这里淡一下 */
  for (int i = 0; i < ${SEAMS}; i++) {
    vec4 s = uPoolSeams[i];
    float c = dot(s.zw, s.zw);
    if (c == 0.0) break;
    vec2 v = p - s.xy;
    if (dot(v, v) * c < 1.4) quiet *= smoothstep(0.0, 0.16, abs(dot(v, s.zw)) / sqrt(c));
  }
  if (quiet <= 0.0 || ripple <= 0.0) return vec3(0.0);
  float n = max(0.0, log2(px * 11.0 / 0.085)), len = 0.085 * exp2(floor(n + 0.5)), K = 6.2832 / len, go = vGo.x * time, x = k.x - go;
  /* 线顺着水躺着，一路扭着往下漂。三列的快慢差一点，断口就一直在挪 */
  float bend = 1.1 * sin(x * 3.3 + 1.2 * sin(x * 1.4)) + 0.5 * sin(x * 8.1 + k.y * 9.0);
  vec2 z = beat(k.y * K + bend)
    + 0.85 * beat(k.y * K * 0.8 + (k.x - go * 1.18) * 7.3 + 0.6 * bend + 2.2)
    + 0.6 * beat(k.y * K * 1.24 - (k.x - go * 0.86) * 9.7 + 4.4);
  /* 挨着石头、浅滩上水急，线多一点；水当中稀稀几根 */
  float busy = 0.55 * smoothstep(0.16, 0.03, brim) + 0.2 * smoothstep(0.14, 0.04, shore) + 0.35 * waver(vec2(x * 1.1, k.y * 3.0) + 5.0);
  float least = 2.35 - 1.25 * clamp(ripple * 0.9 + busy * 0.5, 0.0, 1.0);
  float edge = smoothstep(0.004, 0.03, min(shore, brim)) * quiet * smoothstep(0.075, 0.03, px);
  float light = crest(z, least, len, len * 0.055, px), dark = crest(beat(1.15) * mat2(z.x, z.y, -z.y, z.x), least + 0.1, len, len * 0.085, px);
  return vec3(light * 0.62, dark * 0.5 * (1.0 - light), z.y * 0.02 * smoothstep(least, least + 0.6, length(z))) * edge;
}

/*
 * 水碰到东西的那道边，石头、桥桩、桨叶、苇秆、船舷、浮叶、岸，一套画法。
 * brim：x 离水线多远，y 这一样东西的运气，z 那一圈多大。wake 是波推到这里还有多大劲
 */
float skirt(vec2 p, float shore, vec4 brim, vec2 flow, float flowing, float foam, float wake, float time, float px) {
  float thing = brim.x, luck = brim.y, size = abs(brim.z);
  /* 球浮着：水线就是球被水面切出来的那个圆，一沉一浮，时大时小 */
  if (uTouchBall.w > 0.0) {
    float up = uTouchBall.y - vWorld.y, R2 = uTouchBall.w * uTouchBall.w - up * up;
    if (R2 > 0.0) {
      float ball = distance(p, uTouchBall.xz) - sqrt(R2);
      if (ball < thing) { thing = ball; luck = 0.37; size = 0.8; }
    }
  }
  /* 离岸近还是离东西近，两边的脾气慢慢换；两道边也平滑地并成一道，石头半在岸上时才接得上 */
  float bank = smoothstep(-0.05, 0.05, thing - shore), h = max(0.045 - abs(thing - shore), 0.0) / 0.045, d = min(thing, shore) - h * h * 0.045 * 0.25;
  if (d > 0.23 || min(thing, shore) < -0.03) return 0.0;
  /* 溪水里：迎水那面顶着水堆起来，背水那面往下游拖出一条尾巴 */
  if (flowing > 0.5 && bank < 1.0) {
    /* 隔开三厘米量往哪边远：贴着量会照出图上一格一格的毛边 */
    vec2 out_ = vec2(brimOnly(p + vec2(0.03, 0.0)) - brimOnly(p - vec2(0.03, 0.0)), brimOnly(p + vec2(0.0, 0.03)) - brimOnly(p - vec2(0.0, 0.03)));
    out_ /= max(length(out_), 1e-4);
    float face = dot(out_, flow / max(length(flow), 1e-4)) * (1.0 - bank);
    d *= 1.0 - 0.55 * smoothstep(0.25, 1.0, face) + 0.35 * smoothstep(0.2, 1.0, -face);
    wake += 0.12 * smoothstep(0.3, 1.0, -face);
  }
  /* 波推过来：先被挤亮、挤宽 */
  float squeeze = min(1.0, wake * 1.6);
  float slow = waver(p * 2.3 + vec2(time * 0.11, luck * 31.0)), fine = waver(p * 9.0 + vec2(luck * 17.0, -time * 0.24));
  /* 贴着的那一道：一呼一吸，沿着一圈宽窄不一，有几处断开 */
  float breath = 0.5 + 0.5 * sin(time * 1.55 + luck * 6.2832 + slow * 2.6);
  /* 苇叶、荷梗只有一点点粗，脚边那道跟着细 */
  float fat = mix(mix(0.3, 1.0, size), 1.0, bank);
  float wide = (foam * (0.007 + 0.021 * breath * (0.65 + 0.35 * fine)) + 0.022 * squeeze) * fat;
  wide *= mix(smoothstep(-0.78, -0.3, fine + 0.75 * slow + 0.25), 1.0, squeeze);
  /* 图上一格八毫米，比这还细的一道会断成虚线：细到这份上就整道淡掉。最里面垫进去一点，不留缝 */
  float cover = smoothstep(px + 0.0008, -px - 0.0008, d - 0.0035 - wide) * smoothstep(0.0015, 0.006, wide) * mix(0.62, 0.85, max(breath * 0.6, squeeze));
  /* 隔一会儿送出去一圈：越走越细，断成几截，没了。岸边的倒过来，是一进一退地舔上来 */
  for (int i = 0; i < 2; i++) {
    float age = fract(time / mix(4.6, 6.4, luck) + luck * 3.7 + 0.5 * float(i) + 0.1 * slow);
    float lap = 0.034 + 0.026 * sin(time * 0.95 + slow * 3.4 + float(i) * 2.6) + 0.045 * float(i);
    float R = mix(0.012 + 0.15 * (1.0 - pow(1.0 - age, 1.7)), lap, bank), old = mix(age, 0.36 + 0.3 * float(i), bank);
    float thick = foam * 0.0088 * mix(0.6, 1.0, fat) * pow(1.0 - old, 0.8) * (0.55 + 0.6 * smoothstep(-0.6, 0.8, fine));
    float whole = smoothstep(1.75 * old - 0.85, 1.75 * old - 0.35, waver(p * 5.3 + vec2(luck * 41.0 + float(i) * 7.0, time * 0.13)));
    thick *= whole * smoothstep(0.0, 0.06, old);
    cover = max(cover, smoothstep(thick + px, max(0.0, thick - px), abs(d - R)) * min(1.0, thick / max(px, 1e-4)) * mix(0.6, 0.34, old));
  }
  return cover * smoothstep(0.05, 0.02, px * 0.6) * smoothstep(-0.004, 0.0, shore);
}

/*
 * 波怎么画。不看有多高，看走到第几拍：浪头前沿一道亮线，浪头上一块浅的，浪底一块深的，边都是利落的。
 * 还剩多大劲，线就有多粗；劲小了先断成几截，再细到没有，所以越传越淡越细，不是一圈等宽的白边。
 * 返回 x 亮线，y 浪底，z 浪头，各盖住几成
 */
vec4 waveInk(vec2 p, vec4 w, float w2) {
  float much = length(w.xy), q = w.y / max(much, 1e-3), up = w.x / max(much, 1e-3);
  /* 在水面上走一米，拍子变多少。屏幕上量的，换算回地上，斜着看也不变 */
  vec2 dx = dFdx(p), dy = dFdy(p), dq = vec2(dFdx(q), dFdy(q));
  float fast = length(vec2(dq.x * dy.y - dq.y * dx.y, dq.y * dx.x - dq.x * dy.x)) / max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12);
  float e = min(0.6, fwidth(q)) + 0.02, eu = min(0.6, fwidth(up)) + 0.02;
  if (much < 0.008) return vec4(0.0);
  /* 最外头那一圈前面还是平的，照拍子分不出边：劲到了这么大才算有，边也是利的 */
  float em = fwidth(much) + 0.002, show = smoothstep(0.026 - em, 0.026 + em, much), strong = much / (much + 0.2);
  /* 忽粗忽细、断断续续：劲大的连着，劲小的只剩几截 */
  float lack = 0.5 + 0.5 * waver(p * 5.1 + 31.0) + 0.2 * w2, hold = smoothstep(0.1, 0.62, lack + strong * 1.5 - 0.12);
  float wide = mix(0.07, 0.42, strong) * hold * mix(0.45, 1.2, smoothstep(0.1, 0.95, lack));
  /* fast 是拍子一米里走多少弧度。再粗也就两三厘米：最前沿的拍子变得慢，不拦着就摊成一条肥带子 */
  /* 可是远看不能比一个半像素还细，不然平常的镜头里什么也看不见 */
  float px = max(length(dx), length(dy)) * 0.75;
  wide = min(wide, max(mix(0.009, 0.034, strong * lack), px * 1.6 * smoothstep(0.03, 0.15, much)) * fast);
  /* 两边一高一低正好抵消的那条缝上，拍子一下子翻过去：那不是浪，不画 */
  float edge = smoothstep(wide + e, wide - e, abs(q - 0.4)) * smoothstep(-0.05, 0.25, up) * min(1.0, wide / e) * smoothstep(150.0, 80.0, fast);
  float top = smoothstep(0.3 - eu, 0.3 + eu, up) * smoothstep(0.4 + e, 0.4 - e, q);
  float low = smoothstep(eu, -eu, up + mix(0.92, 0.5, strong * (0.35 + 0.65 * lack)));
  return vec4(edge * mix(0.62, 0.95, strong) * show, low * mix(0.2, 0.4, strong) * show, top * mix(0.1, 0.3, strong) * show, 0.0);
}
`;
