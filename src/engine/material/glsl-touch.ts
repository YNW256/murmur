/** 触摸：读场、弯草、躲球。弯曲是先在根部走一段弧，再伸直，长度不变 */
export const touchGlsl = /* glsl */ `
uniform sampler2D uTouchA, uTouchB;
uniform vec4 uTouch, uTouchBall, uTouchLook;
uniform float uTouchTall;
uniform vec2 uTouchSize, uTouchSun, uTouchAt;

vec2 touchUV(vec2 p) { return (p - uTouchAt) / uTouchSize + 0.5; }
float touchHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/* root 根，bend 往哪倒、倒多少，H 草多高，arc 弧占草高的几成 */
vec3 touchArc(vec3 p, vec3 root, vec2 bend, float H, float arc) {
  float m = length(bend);
  if (m < 1e-4) return p;
  vec2 dir = bend / m;
  float th = 1.5 * tanh(m * 1.15), h0 = H * arc, y = p.y - root.y, k = th / h0;
  float a = k * clamp(y, 0.0, h0), over = max(0.0, y - h0);
  vec2 rest = p.xz - root.xz;
  float along = dot(rest, dir);
  rest -= dir * along;
  float X = (1.0 - cos(a)) / k + over * sin(th) + along * cos(a);
  float Y = sin(a) / k + over * cos(th) - along * sin(a) * 0.6 + min(y, 0.0);
  return vec3(root.x + rest.x + dir.x * X, root.y + Y, root.z + rest.y + dir.y * X);
}
/* 草倒下时顺势翻平：让叶面的宽边转到和倒的方向垂直，免得侧着立成一条线 */
vec3 touchRoll(vec3 p, vec3 root, vec2 bend, vec2 wide, float H) {
  float m = length(bend);
  if (m < 1e-4) return p;
  vec2 dir = bend / m, across = vec2(-dir.y, dir.x), w = normalize(wide);
  float c = dot(w, across), s = dot(w, dir);
  if (c < 0.0) { c = -c; s = -s; }
  float turn = atan(s, max(c, 1e-4)) * smoothstep(0.15, 0.8, m) * smoothstep(0.0, 0.3, (p.y - root.y) / H);
  vec2 q = p.xz - root.xz;
  float along = dot(q, dir), side = dot(q, across), cs = cos(turn), sn = sin(turn);
  q = dir * (along * cs - side * sn) + across * (along * sn + side * cs);
  return vec3(root.x + q.x, p.y, root.z + q.y);
}
/* 落进球里的点水平推到球面外 */
vec3 touchDodge(vec3 p, float grow) {
  if (uTouchBall.w <= 0.0) return p;
  float R = uTouchBall.w * grow, dy = p.y - uTouchBall.y;
  if (abs(dy) >= R) return p;
  float need = sqrt(R * R - dy * dy);
  vec2 r = p.xz - uTouchBall.xz;
  float l = length(r);
  if (l < need) p.xz = uTouchBall.xz + (l > 1e-4 ? r / l : vec2(1.0, 0.0)) * need;
  return p;
}
/* 像绒布：倒向远处或背着太阳的一面亮，朝你倒的一面暗；压平的地方整体再沉一点；球边上垫一点暗 */
vec3 touchInk(vec3 p, vec3 root, vec2 bend) {
  float lay = 1.0 - exp(-2.2 * dot(bend, bend));
  vec2 look = normalize(root.xz - cameraPosition.xz + 1e-4), lie = bend / max(length(bend), 1e-4);
  float side = clamp(dot(lie, look) * 0.75 - dot(lie, uTouchSun) * 0.7, -1.0, 1.0) * lay * uTouchLook.x;
  vec3 ink = side > 0.0 ? mix(vec3(1.0), vec3(1.55, 1.42, 1.1), side) : mix(vec3(1.0), vec3(0.42, 0.66, 0.72), -side);
  ink *= mix(vec3(1.0), vec3(0.64, 0.8, 0.78), lay * uTouchLook.x);
  if (uTouchBall.w > 0.0) {
    float R = uTouchBall.w, gap = distance(p, uTouchBall.xyz) - R;
    float k = exp(-pow(max(gap, 0.0) / (R * 0.42), 2.0)) * smoothstep(R * 1.1, -R * 0.6, p.y - uTouchBall.y);
    ink *= mix(vec3(1.0), vec3(0.42, 0.56, 0.58), k * uTouchLook.y);
  }
  return ink;
}
`;

/** 草浪：一道一道的风从地上走过，算出叶片在自己的坐标里被推到哪 */
export const windGlsl = /* glsl */ `
uniform float uWindWent;
uniform vec2 uWind;      // x 到多高算梢头，y 摆多大
uniform vec4 uWindField; // xy 方向，z 两道浪隔多远，w 阵风
uniform vec2 uWindBand;  // x 一道浪多宽，y 细碎摆动

struct Wind { vec2 push; float weight; float slope; float gust; }; // gust 正好在一道浪里是 1

Wind windAt(mat4 M, float y) {
  vec2 dir = uWindField.xy, side = vec2(-dir.y, dir.x), root = M[3].xz;
  float across = dot(root, side);
  float phase = (dot(root, dir) - uWindWent) * 6.28318530718 / uWindField.z + 0.22 * sin(across * 2.1);
  /* 离最近一道浪的中线有多远 */
  float gap = abs(fract(phase / 6.28318530718 - 0.25 + 0.5) - 0.5) * uWindField.z;
  float halfWide = min(uWindBand.x * 0.5, uWindField.z * 0.5);
  float pulse = 1.0 - smoothstep(halfWide * 0.3, halfWide, gap);
  pulse = mix(pulse, 1.0, smoothstep(1.0, 2.0, uWindBand.x / uWindField.z));
  Wind w;
  w.gust = pulse;
  float force = 0.18 + uWindField.w * pulse;
  float flutter = sin(phase * 1.7 + across * 4.1) * uWindBand.y * 0.25;
  vec3 push = vec3(dir.x * force + side.x * flutter, 0.0, dir.y * force + side.y * flutter) * uWind.y * uWind.x;
  /* 换到叶片自己的坐标：只留和茎垂直的那部分，茎不会被拉长 */
  push *= length(M[1].xyz);
  w.push = vec2(
    dot(M[0].xyz, push) / max(dot(M[0].xyz, M[0].xyz), 1e-10),
    dot(M[2].xyz, push) / max(dot(M[2].xyz, M[2].xyz), 1e-10)
  );
  float h = clamp(y / uWind.x, 0.0, 1.0);
  w.weight = h * h * (3.0 - 2.0 * h);
  w.slope = 6.0 * h * (1.0 - h) / uWind.x;
  return w;
}
`;
