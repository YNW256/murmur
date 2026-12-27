import { bobGlsl } from "../water/glsl-bob";

/**
 * 摆着的东西被碰到以后怎么动。每件东西一个状态，存在一张小图里（sway.ts 写），一件两格：
 *   左半张  xy 往哪边歪、歪多少，z 叶子抖得多厉害（负的是另外几种动法，见 WAYS），w 转了多少弧度
 *   右半张  xyz 整块挪开多少米，w 压扁几成；挂在灯杆上的 w 是 -1，xyz 是杆子歪过去时钩子挪了多少
 * 编号藏在实例矩阵第一列最下面那一格（things/rack.ts）：余 2048 的是这里的，剩下的归布。
 */
/** 不是“从根上弯”的几种动法，写在 z 里 */
export const WAYS = {
  /** 硬的：整块绕着原点歪、绕着竖轴转、挪开、压扁 */ rigid: -1,
  /** 同上，但是绕着自己的 z 轴转：车轮、跷跷板 */ axle: -2,
  /** 火苗：从根上弯，还会矮下去 */ flame: -3,
  /** 漂在水上，水面正有波：硬的那一套，再跟着水起伏。右半张的 x、z 是自己半长、半宽 */ afloat: -5,
  /** 一头拴着的绳子：越靠那一头挪得越多，w 是绳有多长 */ strand: -4,
} as const;
export const swayGlsl = /* glsl */ `
${bobGlsl}
uniform highp sampler2D uSway;
uniform vec2 uSwayGo; // x 有没有东西在晃，y 走了多久，秒

vec4 swayOf(mat4 M) {
  int i = int(M[0][3] + 0.5) & 2047;
  return i == 0 || uSwayGo.x < 0.5 ? vec4(0.0) : texelFetch(uSway, ivec2(i & 63, i >> 6), 0);
}
vec4 swayMore(mat4 M) {
  int i = int(M[0][3] + 0.5) & 2047;
  return texelFetch(uSway, ivec2(64 + (i & 63), i >> 6), 0);
}
/* 叶子抖多厉害。硬的东西上的叶子（花盆）也抖，藏在 -1 旁边的小数里，见 sway.ts */
float shiverOf(vec4 s) { return s.z > -0.5 ? s.z : s.z > -1.5 ? (s.z + 1.0) * 4.0 : 0.0; }
vec3 spun(vec3 v, vec3 axis, float w) {
  float c = cos(w), s = sin(w);
  return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}
/* 硬的东西：先压扁，再绕自己的轴转，最后整块歪过去 */
vec3 stiff(vec3 r, mat4 M, vec4 s, float squash) {
  if (squash != 0.0) {
    vec3 up = normalize(M[1].xyz), high = up * dot(r, up);
    r += (r - high) * squash * 0.4 - high * squash;
  }
  if (s.w != 0.0) r = spun(r, s.z < -1.5 ? normalize(M[2].xyz) : vec3(0.0, 1.0, 0.0), s.w);
  float m = length(s.xy);
  return m > 1e-5 ? spun(r, vec3(s.y, 0.0, -s.x) / m, m) : r;
}
/*
 * 漂在水上的：量一量船头、船尾、两边船舷下面的水，一高一低，就知道该往哪边歪、浮起来多少。
 * 返回 xy 往哪边歪多少，z 浮起来多少米
 */
vec3 bobbed(mat4 M, vec4 more) {
  vec2 at = M[3].xz, u = normalize(M[0].xz) * more.x, v = normalize(M[2].xz) * more.z;
  float a = bobAt(at + u * 1.15), b = bobAt(at - u * 1.15), c = bobAt(at + v * 1.15), d = bobAt(at - v * 1.15);
  vec2 lean = -(u / more.x * (a - b) / more.x + v / more.z * (c - d) / more.z) * 0.43;
  return vec3(lean / (1.0 + 4.0 * length(lean)), (a + b + c + d) * 0.25);
}
/*
 * 树和灌木，三层各走各的：
 *   杆子  一头埋死在土里。贴着地一点不动、一点不转，越往上偏得越多
 *   树冠  挂在杆子上半截，比杆子慢半拍、幅度大；伸在外面的枝子跟着树冠，不管它垂得多低
 *   叶子  自己抖自己的，见 rustled、patted
 * crown 树冠歪多少，more.xy 杆子梢头偏多少，z 有多高，w 弯的样子：2 正好是悬臂梁那条弯
 */
vec3 wooden(vec3 r, vec2 crown, vec4 more) {
  float H = more.z, k = more.w * H, y = max(r.y, 0.0), b = y + k;
  vec2 off = more.xy * (1.0 + more.w) * y * y / b, slope = more.xy * (1.0 + more.w) * y * (y + 2.0 * k) / (b * b);
  float out_ = length(r.xz) / H, q = clamp((y / H + 0.6 * out_ - 0.24) / 0.76, 0.0, 1.0);
  /* 伸到外面的枝叶、最顶上那一团跟着树冠走；正中间那根主干不跟，不然看着还是树干在晃 */
  crown *= mix(0.22, 1.0, max(smoothstep(0.05, 0.26, out_), smoothstep(0.62, 0.92, y / H)));
  off += crown * H * q * q * (3.0 - 2.0 * q);
  slope += crown * 6.0 * q * (1.0 - q) / 0.76;
  r.y -= dot(r.xz, slope) + 0.5 * dot(off, off) / max(y, 0.05);
  r.xz += off;
  return r;
}
/*
 * 从根上弯：越往上歪得越多，整个梢头跟着转，不是平着错开。
 * 挂着的东西原点在钩子上，身子都在下面，同一个式子就成了绕着钩子荡。
 */
vec3 swayed(vec3 p, mat4 M, vec4 s) {
  vec3 r = p - M[3].xyz, ride = vec3(0.0);
  if (s.z < -0.5) {
    vec4 more = swayMore(M);
    if (s.z < -4.5) {
      vec3 bob = bobbed(M, more);
      return M[3].xyz + stiff(r, M, vec4(s.xy + bob.xy, -1.0, s.w), 0.0) + vec3(0.0, more.y + bob.z, 0.0);
    }
    if (s.z < -3.5) return p + more.xyz * clamp(dot(r, normalize(M[1].xyz)) / more.w, 0.0, 1.0);
    if (s.z > -2.5) return M[3].xyz + stiff(r, M, s, more.w) + more.xyz;
    r *= vec3(1.0 + 0.35 * more.w, 1.0 - more.w, 1.0 + 0.35 * more.w);
  } else if (s.w != 0.0) {
    float c = cos(s.w), n = sin(s.w);
    r.xz = vec2(c * r.x + n * r.z, c * r.z - n * r.x);
  } else if (s.z > 0.0 || s.x != 0.0 || s.y != 0.0) {
    vec4 more = swayMore(M);
    /* 挂在杆子上的：杆子歪，钩子跟着走 */
    if (more.w < -0.5) ride = more.xyz;
    else if (more.z > 0.0) return M[3].xyz + wooden(r, s.xy, more);
  }
  float m = length(s.xy);
  if (m > 1e-5) {
    vec2 dir = s.xy / m;
    float y = r.y, k = 0.22, far, turn;
    if (y > 0.0) {
      far = m * y * y / (y + k);
      turn = m * y * (y + 2.0 * k) / ((y + k) * (y + k));
    } else {
      far = -y * m;
      turn = -m;
    }
    float along = dot(r.xz, dir);
    r.xz += dir * far;
    r.y -= along * turn + 0.5 * far * far / max(abs(y), 0.05) * sign(y);
  }
  return M[3].xyz + r + ride;
}
vec3 swayedNormal(vec3 n, mat4 M, vec4 s) {
  if (s.z < -4.5) return normalize(stiff(n, M, vec4(s.xy + bobbed(M, swayMore(M)).xy, -1.0, s.w), 0.0));
  if (s.z < -0.5) return s.z > -2.5 ? normalize(stiff(n, M, s, -swayMore(M).w)) : n;
  if (s.w == 0.0) return n;
  float c = cos(s.w), k = sin(s.w);
  return vec3(c * n.x + k * n.z, n.y, c * n.z - k * n.x);
}
/*
 * 手碰在哪，哪一簇叶子先让开：往手去的那边一闪，弹回来，过一点，再停。
 * 最近碰过的八下都记着，手划过去，叶子就一簇跟着一簇地让
 */
uniform vec4 uPatAt[8], uPatGo[8]; // at：xyz 碰在哪，w 什么时候；go：xyz 让开多少米，w 碰到多大一圈（一除以半径的平方）
vec3 patted(vec3 hub) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float age = uSwayGo.y - uPatAt[i].w;
    if (uPatGo[i].w <= 0.0 || age < 0.0 || age > 1.6) continue;
    vec3 d = hub - uPatAt[i].xyz;
    /* 离得远的那几簇，晚一点才轮到 */
    float far = dot(d, d) * uPatGo[i].w, t = max(0.0, age - 0.05 * far);
    sum += uPatGo[i].xyz * exp(-far) * sin(t * 11.0) * exp(-t * 4.2) * 1.7;
  }
  return sum;
}
/* 沙沙地抖：一簇一簇各抖各的，叶尖再多抖一点。tip 离叶根多远，luck 错开节奏 */
vec3 rustled(vec3 hub, float tip, float luck, float size, float much) {
  float t = uSwayGo.y * 13.0 + dot(hub, vec3(5.1, 3.7, 4.3)), q = uSwayGo.y * 27.0 + luck * 43.0;
  return (vec3(sin(t), 0.45 * sin(t * 1.31 + 1.7), cos(t * 0.87)) * 0.018
    + vec3(sin(q), 1.3 * cos(q * 1.13), sin(q * 0.9 + 2.0)) * 0.02 * tip * tip) * much * size;
}
/* 长在枝叶上的一朵花、一颗果子：跟着那一处走完，自己再慢慢点两下头。at 是它的簇心，整块一起歪，不变形 */
vec3 nodded(vec3 p, vec3 at, float luck, float much) {
  float t = uSwayGo.y * 8.0 + luck * 43.0 + dot(at, vec3(2.3, 1.7, 1.9)), a = 0.07 * much;
  vec3 r = p - at, w = vec3(sin(t), 0.0, cos(t * 0.83)) * a;
  return at + r + cross(w, r);
}
`;

/**
 * 布：每块布是一张 11×11 的小网，哪一格凹下去多深由主线程算（cloth.ts），这里照着挪。
 *   前 16 行  每块布一格：x 那张网在第几行（0 是没人碰），y 被风鼓起来多少米，z 风吹的皱有多深，w 错开节奏
 *   往后每行  一张网：x 凹多深，yz 往两边各有多陡（乘过格子宽）
 * 布的编号和上面的并在同一格里。前面要先有 uWindWent。
 */
export const PANES = 128 * 16;
export const clothGlsl = /* glsl */ `
attribute vec4 aPane; // x 第几块布（0 不是布），yz 在布上的位置，w 风能鼓起来几成
attribute vec3 aPush; // 往外是哪边
attribute vec4 aWeft, aWarp; // xyz 横着、竖着走一米，位置变多少；w 鼓起来的那份变多少
uniform highp sampler2D uCloth;

/* 返回：凹多深，横着、竖着各有多陡 */
vec3 clothAt(mat4 M) {
  int no = int(M[0][3] + 0.5) >> 11;
  if (aPane.x < 0.5 || no == 0) return vec3(0.0);
  int k = no + int(aPane.x + 0.5) - 2;
  vec4 head = texelFetch(uCloth, ivec2(k & 127, k >> 7), 0);
  vec3 out_ = vec3(head.y * aPane.w, head.y * aWeft.w, head.y * aWarp.w);
  if (head.z != 0.0) {
    /* 风一道一道地从布上走过去 */
    vec2 go = vec2(7.5, 4.0);
    float at = dot(aPane.yz, go) - uWindWent * 6.0 + head.w, s = sin(at), c = cos(at);
    out_ += head.z * vec3(s * aPane.w, c * go.x * aPane.w + s * aWeft.w, c * go.y * aPane.w + s * aWarp.w);
  }
  if (head.x > 0.5) {
    int row = int(head.x + 0.5);
    vec2 g = clamp(aPane.yz, 0.0, 1.0) * 10.0, i = min(floor(g), 9.0), f = g - i;
    ivec2 b = ivec2(i);
    int o = b.y * 11 + b.x;
    vec3 p = texelFetch(uCloth, ivec2(o, row), 0).xyz, q = texelFetch(uCloth, ivec2(o + 1, row), 0).xyz;
    vec3 r = texelFetch(uCloth, ivec2(o + 11, row), 0).xyz, t = texelFetch(uCloth, ivec2(o + 12, row), 0).xyz;
    /* 四角的高低和坡度都知道，中间就能接成一整片光滑的 */
    vec2 h = f * f * (3.0 - 2.0 * f), a = f * (1.0 - f) * (1.0 - f), e = f * f * (1.0 - f);
    float low = mix(p.x, q.x, h.x) + p.y * a.x - q.y * e.x, high = mix(r.x, t.x, h.x) + r.y * a.x - t.y * e.x;
    float d = mix(low, high, h.y) + mix(p.z, q.z, h.x) * a.y - mix(r.z, t.z, h.x) * e.y;
    vec3 slope = mix(mix(p, q, h.x), mix(r, t, h.x), h.y);
    out_ += vec3(d, slope.yz * 10.0);
  }
  return out_;
}
vec3 clothNormal(vec3 n, vec3 cloth) { return normalize(n - cloth.y * aWeft.xyz - cloth.z * aWarp.xyz); }
/*
 * 我们的光很柔，布凹下去一点几乎看不出来，要自己画上去：转朝上的那一侧亮，转朝下的那一侧暗，
 * 一明一暗挨着，才看得出是个坑。was、now 是动之前、动之后朝哪（世界里）；没动就正好是 1
 */
float clothInk(vec3 was, vec3 now) {
  return was == now ? 1.0 : 1.0 + 0.5 * clamp(dot(now - was, vec3(-0.36, 0.86, 0.36)), -0.5, 0.42);
}
`;
/**
 * 花、麦子、芦苇：手和球压过来，一株株跟着触摸的场倒，和草是同一片动静，所以手从草上划进麦田接得上，
 * 波也一路传过去。前面要先有 touchGlsl。
 * 硬不是摸不动：硬秆整根从根上直直地倒；软的弯成一道弧。松开以后它们按自己的弹簧荡（touch/stalks），
 * 梢头越沉越慢半拍，跟在秆子后头。往哪倒全程是带方向的，荡过正中间时不会折一下
 */
export const stemGlsl = /* glsl */ `
uniform sampler2D uStalk;
/* hub 是这一簇长在秆子的哪里。花盘、麦穗、半腰的叶子整个跟着那一点走、跟着转，自己不变形；从根上长出来的长叶子才自己弯 */
vec3 stemmed(vec3 p, vec3 hub, mat4 M, float code) {
  float head = floor(code / 1e6);
  code -= head * 1e6;
  float arc = floor(code / 1e5);
  code -= arc * 1e5;
  float most = floor(code / 1e3), H = (code - most * 1e3) * 0.01;
  arc = max(0.12, arc / 9.0);
  /* 一丛里挨着的几株差不多一起倒，秆子和花盘才不会各走各的。贴地的大叶子没有梢头，和草一样 */
  vec2 uv = touchUV(mix(M[3].xz, hub.xz, 0.45));
  vec4 f = head < 1.5 ? textureLod(uTouchA, uv, 0.0).xyxy : textureLod(uStalk, uv, 0.0);
  vec3 root = vec3(hub.x, M[3].y, hub.z);
  float own = smoothstep(0.3, 0.5, (hub.y - root.y) / H);
  vec3 on = vec3(hub.x, mix(p.y, hub.y, own), hub.z), rest = p - on;
  vec2 lean = mix(f.xy, f.zw, min(1.0, head / 7.0) * smoothstep(0.2, 1.0, (on.y - root.y) / H));
  float m = length(lean);
  if (m < 1e-4) return p;
  vec2 dir = lean / m;
  float th = most * 0.0116 * tanh(m * 1.5), h0 = H * arc, y = on.y - root.y, k = max(th, 1e-5) / h0;
  float a = k * clamp(y, 0.0, h0), over = max(0.0, y - h0), c = cos(a), s = sin(a), along = dot(rest.xz, dir);
  /* 弧走多长还是多长，秆子不会被拉长 */
  on.xz += dir * ((1.0 - c) / k + over * sin(th));
  on.y = root.y + s / k + over * cos(th) + min(y, 0.0);
  rest.xz += dir * (along * (c - 1.0) + rest.y * s);
  rest.y = rest.y * c - along * s;
  return on + rest;
}
`;
