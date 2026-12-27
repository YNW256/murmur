/**
 * 低头看时，草和地融成一片，看着和平视时一样。
 *
 * 平着看，叶子都立在画面里，露出来的是一片片叶面，一层挡一层。从头顶上看，看见的却是叶尖和侧着的边，朝哪边的都有，
 * 根深尖浅、每片差一点的颜色把每一根都圈了出来，缝里还露着地，满眼一粒一粒的。
 * 所以镜头俯角过了四十度，慢慢做三件事：
 *   倒  草顺着风倒一点，露出叶面，又是一层挡一层，缝也盖住了大半
 *   收  草叶的颜色往脚下这一小块地的颜色收，朝向也收成朝天。有的地方收得干净，有的地方留着叶子
 *   融  草缝里的地换成旁边草叶平均的颜色，同一套受光，看不出有洞
 * 成片的深浅、影子、灯光照旧，再添一层十几到三十厘米的笔触，深、平、浅三档，差得很少，边有利有虚。
 *
 * 多少由“成片感”（settings.merge）定。默认那一档，俯视时叶子大小的明暗起伏和平视时一样多，tests/under.mjs 盯着；
 * 平视的样子在默认值时一个像素不动，拉过默认值才跟着收。
 */
/** a 到 b 之间从 0 慢慢到 1 */
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * 这一刻的几个数。merge 是成片感，usual 是它的默认值，down 是镜头俯角的正弦。只看镜头的俯角，不看草在画面哪里。
 *   steep、level  往下看的那些地方、平着看的那些地方，颜色收几成
 *   lay   顺着风倒多少。从四十度一直倒到八十度，慢慢来，抬头低头时才看不出草在动
 *   away  往画面上方再带多少。斜着看时，朝自己倒的草只看得见叶尖；俯到底就用不着了，是 0，转圈时草一动不动
 */
export const meldAt = (merge: number, usual: number, down: number) => {
  const level = (0.8 * Math.max(0, merge - usual)) / (1 - usual),
    /* 越接近正俯，叶尖越多，再多收一点 */
    steep = Math.min(1, 1.5 * merge ** 2.2 * (1 + 0.2 * ease(0.88, 0.985, down))),
    lay = LAY * (1 - (1 - merge) ** 2) * ease(0.643, 0.985, down);
  return {
    steep: level + (steep - level) * ease(0.643, 0.82, down),
    level,
    lay,
    away: AWAY * lay * (1 - ease(0.76, 0.99, down)),
  };
};
const LAY = 0.47,
  AWAY = 0.4;
export const meldGlsl = /* glsl */ `
uniform vec2 uMeld; // 颜色收几成：x 往下看的地方，y 平着看的地方
uniform vec3 uLay; // 草倒多少：x 顺着风，yz 往画面上方
/* 草根的暗收到这么深：从上往下看时，露出来的那几截草叶平均下来的样子 */
#define MELD_DEEP 0.3
/* 影子都照这么高的一层去算，是草高的几成：太阳低的时候差一拃高，影子就差出去半米，一片亮一片暗插在一起又成了一粒一粒的 */
#define MELD_TOP 0.7
float meldShare(vec3 p) {
  vec3 v = p - cameraPosition;
  return mix(uMeld.y, uMeld.x, smoothstep(0.6, 0.9, -v.y / length(v)));
}
/* 有的地方收得干净，有的地方留着叶子：一片草里有歇眼睛的地方，也有细看的地方 */
float meldBlade(float share, vec2 root) {
  return min(1.0, share * mix(0.5, 1.4, textureLod(uPuffMap, root * 0.61 + 0.23, 0.0).r));
}
/* 往哪边倒、倒多少：顺着风，一片一片各偏一点，长在地上就定了，不跟着镜头转 */
vec2 meldLay(vec2 root, vec2 wind) {
  float a = 2.2 * (textureLod(uPuffMap, root * 0.19 + 0.71, 1.0).r - 0.5) + 0.8 * (textureLod(uPuffMap, root * 0.9 + 0.37, 0.0).r - 0.5)
    + 1.1 * (fract(sin(dot(root, vec2(311.7, 127.1))) * 43758.5453) - 0.5);
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c) * wind * uLay.x + uLay.yz;
}
/* 成片的笔触：-1 深，0 平，1 浅，各占三分之一 */
float meldDab(vec2 p) {
  float a = textureLod(uPuffMap, mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(0.86, 1.24) + 0.17, 0.0).r;
  float soft = textureLod(uPuffMap, p * 0.43 + 0.61, 0.0).r;
  soft = mix(0.012, 0.16, soft * soft);
  return smoothstep(0.66 - soft, 0.66 + soft, a) + smoothstep(0.34 - soft, 0.34 + soft, a) - 1.0;
}
vec3 meldInk(vec3 c, float dab) { return c * (1.0 + dab * vec3(0.056, 0.042, 0.012)); }
`;
