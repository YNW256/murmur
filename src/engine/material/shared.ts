import * as T from "three";
import { PLOT } from "../plot";
import { LAMPS } from "./glsl-lamp";
import { SEAMS } from "./glsl-pool";

const num = (v = 0) => ({ value: v });
const v2 = (x = 0, y = 0) => ({ value: new T.Vector2(x, y) });
const v3 = (x = 0, y = 0, z = 0) => ({ value: new T.Vector3(x, y, z) });
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new T.Vector4(x, y, z, w) });
/** 比深浅用的图。显卡要求一直有一张，没东西时垫一个点的 */
export const blankDepth = new T.DepthTexture(1, 1);
blankDepth.compareFunction = T.LessEqualCompare;
blankDepth.needsUpdate = true;
const tex = () => ({ value: null as T.Texture | null });

/**
 * 全场共用的数值。每种材质拿到的都是同一份对象，改一处，所有东西一起变。
 * 谁负责改写，写在每一组的开头。
 */
export const shared = {
  /* 风（stage）：草浪已经走了多远，米 */
  uWindWent: num(),

  /* 花头朝着镜头微微转（plants/plants） */
  uEye: v3(), // 镜头在哪。画投影时 cameraPosition 是太阳的，所以另存一份
  uHeadTurn: num(), // 最多转多少，弧度

  /* 太阳落下的影子（sky/shade） */
  uSunSlope: v2(), // 影子每升高一米，水平错开多少
  uTreeMap: tex(), // 红：近处枝叶；绿：高处树冠
  uTreeAt: v4(), // xy 错开多少，z 浓淡，w 时间
  uTreeSun: v4(1, 0, 1, 0), // xy 太阳在哪边，z 影子拉长几倍
  uTreeSway: v2(), // x 摆多大，y 叶隙变化
  uTreeWide: num(), // 大草地铺开了多少，树影要收拢
  uPuffMap: tex(), // 一团一团的花纹，云影和雾共用
  uCloudAt: v4(), // xy 飘到哪，z 浓淡，w 每米几格
  uCloudEdge: v2(), // x 云量，y 边缘多柔
  uBallShade: v4(), // 大草地里球的影子：xyz 球心，w 半径（0 是不用）
  uBallSun: v4(0, 1, 0, 0), // xyz 太阳方向，w 浓淡
  uSunX: v3(1, 0, 0), // 正对着太阳看，哪边是右、哪边是上
  uSunY: v3(0, 0, -1),
  uFootMap: tex(), // 草坡上脚下的暗：红是灌木的影子，绿是摆的东西。见 meadow/blooms
  uFootAt: v2(), // x 灌木的影子多浓，y 每米几格；没铺成草坡是 0

  /* 摆上去的东西（things/crowd）：眼下画的这一批的名册，每一块的矩阵和颜色 */
  uWho: tex(),

  /* 摆上去的东西的投影（sky/cast） */
  uCastMap: { value: blankDepth },
  uCastTile: v4(), // 近处那块占图上几成高；远处那块从哪里开始、多宽、多高
  uCastNear: { value: new T.Matrix4() }, // 世界里的一点在近处那块的哪里
  uCastFar: { value: new T.Matrix4() },
  uCastTaper: v4(0, 1, 1, 0), // 近实远虚：x 有没有，y 贴着的边、z 离远的边是平常的几倍宽，w 一米是多少深
  uCastK: v4(), // x 0 没有，1 只有近处，2 都有；y 近处让多少，z 近处边缘多柔
  uCastFarK: v4(), // x 远处让多少，yz 边缘多柔

  /* 花和灌木根部的暗（plants/contact-shade） */
  uContactMap: tex(),
  uContactDark: num(0.14),
  uPlotSize: v2(PLOT.width, PLOT.depth),

  /* 上色规则（grass/rules） */
  uRules: v3(), // x 一片一色，y 影子按整片算，z 影子边多利落

  /* 调色（sky/mood） */
  uGrade: v2(1, 1), // x 鲜艳，y 对比
  uBladeBright: num(1), // 草叶单独亮多少
  uSeason: v4(), // 换季：x 秋意，y 积雪
  uWet: v4(), // 天气（weather/weather）：x 地上多湿，y 正在下多大的雨，z 走了几秒，w 薄水映出来多亮
  uMood: v4(0, 1, 1, 0), // x 开关（正午 1，别的时辰 2），y 鲜艳，z 对比，w 只提不鲜艳的
  uMoodDark: v4(1, 1, 1, 0), // rgb 暗部，w 暗部抬多少
  uMoodBright: v3(1, 1, 1),
  uShadeCool: num(), // 影子偏冷
  uShadeInk: v4(1, 1, 1, 0), // 暗部染色：rgb 这一刻天空的颜色（亮度折成 1），w 染几成。正午是 0
  uShadeKeep: v4(1.2, 0.5, 0.85, 0.3), // x 晒得到的地方少染几成，yz 草、树叶留住多少自己的颜色，w 石头木头染几成
  uDawnWay: v2(), // 清晨的逆光：天上那个太阳在哪边（地面上看），长短是多强。别的时辰是 0
  uDawnMist: v4(1, 0.9, 0.7, 0), // 清晨的雾朝着太阳那边是什么颜色，w 染几成
  uSunWay: v2(1, 0), // 天上那个太阳在哪边（地面上看）
  uMistFrom: num(5), // 清晨的雾从多远开始，近处不蒙
  uLow: v4(0, 0.15, 5, 0), // 小块地上贴着草的薄雾：x 多浓，y 多厚，z 从多远开始，w 飘到哪
  uLowInk: v3(1, 1, 1),
  uFlush: v4(1, 0.8, 0.5, 0), // 清晨太阳旁边的天：rgb 颜色，w 多亮
  uAfter: v4(1, 0.6, 0.4, 0), // 余晖（sky/setting）：贴着天边的颜色，w 有几成
  uAfterHigh: v3(1, 0.5, 0.6),
  uAfterWay: v3(1, 0, 0), // xy 太阳落在哪边，z 镜头升高以后草坡的边沉下去多少
  uArch: v4(1, 1, 0, 0), // 霞光聚拢（sky/setting）：xy 拱横着、竖着多大的倒数，z 中心多高，w 有几成
  uArchInk: { value: Array.from({ length: 5 }, () => new T.Vector3()) },
  uSkyWide: num(), // 草坡铺开了多少：小块没有地平线
  uMeld: v2(), // 低头看时草和地融成一片（app/light 每帧算）：颜色收几成，x 往下看的地方，y 平着看的地方。见 glsl-meld.ts
  uLay: v3(), // 低头看时草倒多少：x 顺着风，yz 往画面上方
  uRoots: num(), // 草根阴影：草丛里自己挡自己有多暗。正午是 0
  uAir: v4(1, 1, 1, 0), // 空气感：rgb 远处蒙着的颜色，w 每米多浓。正午是 0
  uAirSun: v4(1, 0.8, 0.5, 0), // 朝着太阳那边亮一片：rgb 颜色，w 多亮
  uAirFrom: num(), // 从离镜头多远开始算，米
  uSunUp: num(1), // 太阳或月亮亮到几成：只有昼夜换班那一会儿不是 1

  /* 天空（sky/mood） */
  uSkyTop: v3(),
  uSkyMid: v3(),
  uSkyLow: v3(),
  uSkyGlow: v3(),
  uSkySun: v3(1, 0, 0),
  uSkyK: v4(), // x 俯仰，y 太阳有多低，z 星星多亮，w 是不是夜里
  uSkyRes: v2(1, 1),
  uSkySpan: num(0.46), // 画面从正中到上边，天的渐变走多少
  uSkyOrb: v4(0, 1, 0, 0), // 太阳或月亮在天上的方向，w 光晕
  uSkyOrbInk: v3(1, 0.8, 0.5),
  uRim: v4(1, 0.8, 0.5, 0), // 逆光透亮：rgb 颜色，w 多亮
  uHaze: v4(8, 30, 36, 0), // 远处化进天里：x 起点，y 终点，z 草坡半径，w 开关

  /* 雾（sky/mood） */
  uMist: v4(0, 0.55, 0, 0), // x 浓度，y 厚度，z 洼地有多低
  uMistGo: v4(), // xy 飘移，z 逆光，w 萤火虫照亮
  uMistInk: v3(1, 1, 1),
  uMistSun: v3(0, 1, 0),

  /* 萤火虫照亮的地方（sky/fireflies） */
  uGlowMap: tex(),
  uGlowAt: v4(0, 0, 1, 1),
  uGlowInk: v4(1, 0.72, 0.3, 0),
  uGlowTile: v4(0, 0, 1, 1), // 萤火虫占图上哪一块。有灯时和灯光合用一张

  /* 灯（sky/lamplight） */
  uLampAt: v4(0, 0, 1, 1), // 俯看的光照图罩住哪里：xy 中心，zw 每米几张
  uLampTile: v4(0, 0, 1, 1), // 灯光占图上哪一块
  uLampK: v4(), // x 多亮（0 是没开），y 照亮雾多少，z 越远越暖
  uLamps: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) }, // 最近的几盏：xyz 在哪，w 照多远
  uLampOut: { value: Array.from({ length: LAMPS }, () => new T.Vector2()) }, // 窗户朝哪；灯笼是 0、0；火的长度大于 2
  uLampHue: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) }, // rgb 颜色，w 多亮

  /* 摆上去的东西（sky/mood） */
  uThingShade: v4(1, 1, 1, 0), // 硬东西的暗部染成什么颜色，w 染几成
  uLeafShade: v4(1, 1, 1, 0), // 树冠的暗部
  uFill: num(), // 硬东西背光的面提亮多少
  uEdge: num(), // 逆光时轮廓上的亮边
  uRelief: num(1), // 立体感：1 照实受光，0 一样东西一个颜色。见 things.ts 的 FLATTER
  uFootDark: num(), // 脚下的暗
  uPatinaStone: tex(), // 石头的旧痕图（patina）
  uPatinaWood: tex(), // 木头的旧痕图
  uPatinaOn: num(), // 图画好了没有，0 到 1 淡进来
  uGrounded: v4(0, 0.25, 0, 0), // x 贴着地多暗，y 往上多高散完，z 整体压暗多少
  uThingDark: num(), // 影子多浓
  uDusk: v2(), // 夜里不绿的东西往青灰拉：x 摆的东西和水，y 它们脚下的泥土

  /* 触摸（touch/field） */
  uTouchA: tex(), // xy 草往哪倒、倒多少，zw 正在往哪晃
  uTouchB: tex(), // xy 印子朝向，z 多深，w 多老
  uStalk: tex(), // xy 秆子（麦子、花）往哪倒，zw 梢头往哪倒，见 touch/stalks
  uStalkGo: tex(), // xy 秆子正往哪荡，多快
  uTouch: v4(), // x 开关，y 球离地多高
  uTouchBall: v4(), // xyz 球心，w 半径（0 是没有球）
  uTouchTall: num(1), // 草长高了，倒得更开几倍。平常高的是 1
  uTouchLook: v4(), // x 顺逆明暗，y 球脚下的暗，z 泥地印子，w 花跟着倒多少
  uTouchSize: v2(1, 1),
  uTouchAt: v2(),
  uTouchSun: v2(-1, 0),

  /* 水面上的波（water/swell）。水面、漂着的船和叶子都读 */
  uSwell: tex(), // x 高低，y 正往上还是往下，zw 往哪边高
  uSwellAt: v4(), // xy 图的中心，z 每米几张，w 有没有波

  /* 摆着的东西被碰到以后怎么晃（life/sway） */
  uSway: tex(), // 每件东西一格，见 life/glsl-sway.ts
  uSwayGo: v2(), // x 有没有东西在晃，y 走了多久
  uPatAt: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, // 手最近碰过树冠的八下：在哪、什么时候
  uPatGo: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, // 让开多少、碰到多大一圈
  uCloth: tex(), // 每块布凹成什么样，见 life/cloth.ts

  /* 水（water/waters）。没有水时谁也不读 */
  uPoolA: tex(), // 离岸多远（水里为正），流向 x、z，水面多高
  uPoolB: tex(), // 离水里的石头多远，水纹画几成，空着，河床多高
  uPoolAt: v4(), // xy 图的一角在哪，zw 每米几张；全是 0 就是没有水
  uPoolGo: v4(0, 0.025), // x 水流了多久，y 一格多大，z 落水收掉了几成
  uPoolSeams: { value: Array.from({ length: SEAMS }, () => new T.Vector4()) }, // 和接出去的那张在哪碰头：xy 在哪，zw 朝外的方向除以管多大一圈
  uPastA: tex(), // 溪水在草坡上接出去的那段，和 uPoolA 一样
  uPastAt: v4(0, 0, 0, 0),

  /* 地块的形状（land） */
  uLand: v4(), // 半宽、半深、圆角、坡宽
  uLandDepth: num(),
  uLandWide: num(),
  uLandPull: num(), // 坡太陡时，查颜料往里挪多少米（land.pull）

  /* 地面颜料的过渡（ground/ground） */
  uGroundMap: tex(), // 刚画好的那张
  uGroundOld: tex(),
  uGroundOrder: tex(),
  uGroundGo: v4(1, 0.2, 0, 0), // x 1 是停着，y 每一笔先后差多少，z 前线推到第几位

  /* 大草地（meadow） */
  uMeadow: tex(), // 草高、小色调、地势、大色调
  uMeadowAt: v4(1 / 72, 0, 1, 0), // x 每米几格，y 铺开多少，z 半径
  uMeadowLod: v4(5.2, 12, 23, 0), // xyz 三级各到多远，w 给每一级涂色
  uMeadowInk: { value: [new T.Color(), new T.Color(), new T.Color()] },
  uMeadowClose: v4(1e9, 1e9, 1e9, 1e9), // xy 从多远到多远，草从逐像素打光换成在顶点上打光；zw 手在哪，手边的不换
  uMeadowThick: num(1), // 远处的草再留几成
  uMeadowMass: v2(0.8, 0.3), // x 大片的颜色，y 远处留多少小斑纹
  uPaintMap: tex(), // 草坡上画了什么：离草皮边界多远、高矮、深浅
  uPaintTuft: tex(), // 画得稀时，草长在哪：每一点的运气，和它属于哪一撮
  uPaintAt: v4(1 / 72, 0, 1.15, 0.2), // x 每米几格，y 画没画过，z 边有多碎，w 运气那张图每米几格
  uPaintLean: { value: new T.Vector3(0.85, 0.7, 0.8) }, // x 长高割短差几倍，y 画浅画深差多少，z 几成稀草脚下垫绿
  uSoilInk: { value: [new T.Color(), new T.Color(), new T.Color()] },
  uMeadowSize: v4(0.2, 0.9, 0.7, 0.18), // x 草高，y 亮度，z 成片色差，w 单片色差
};
export type Uniforms = Record<string, T.IUniform>;

/**
 * 不透明的东西谁先画（renderOrder），摆件最先。大块的先画，它们身后的草和地就被挡掉，不用再算颜色，
 * 城堡这样的场面一帧省两毫秒。地面垫在最底下，几乎处处有草盖着，所以留到最后。
 * 摆件里头叶子、布是 0，硬的排在它们后面：量了十几处，树多的几处一帧省 0.7 到 1.1 毫秒，别的不变
 */
export const DRAWN = {
  /** 石头、木头、墙 */ solid: 0.05,
  /** 中间那块地上长的：草、花、小草 */ plants: 0.1,
  /** 草坡的草，从近到远一级加 0.1 */ meadow: 0.2,
  /** 中间那块地的地面。河床是 3，草坡的地面是 4 */ ground: 3.5,
};
