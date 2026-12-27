/**
 * 全部参数的默认值。改这里，就是改作品打开时的样子。
 * 每一项的中文名、范围和小图在 ui/schema.ts。
 * 键名会存进预设和“复制数值”，改名以后，以前存的那个数就用默认的（1.0 之前不管旧存档）。
 */
export const defaults = {
  /** 草 */
  settings: {
    seed: 3284,
    density: 1,
    height: 0.2, // 米
    heightPatchStrength: 1,
    heightPatchScale: 0.8, // 米
    heightRandom: 0.45,
    width: 0.9,
    bend: 1.5,
    rootWidth: 0.3,
    spread: 1,
    edgeWidth: 1,
    strays: 0.16,
    colorVariation: 0.7,
    colorJitter: 0.18,
    merge: 0.5, // 低头看时，草和地融成一片几成。拉过默认值，平视时也跟着融
    leafLightVariation: 0.1,
    tipLight: 0.18,
    softLight: 0.72,
    wind: 0.135,
    windSpeed: 0.45, // 米每秒
    windDirection: 30, // 度
    windLength: 2.3, // 米
    windWidth: 1.85, // 米
    windGust: 2.25,
    windTurbulence: 0.97,
  },
  /** 地面的颜料，也是草的色场 */
  ground: {
    seed: 71,
    coverage: 0,
    edgeWidth: 1.15,
    edgeRoughness: 1,
    grainSize: 1,
    grainContrast: 0.95,
    patchScale: 1,
    patchContrast: 0.7,
    grass: "#96bc6c",
    grassDark: "#579c70",
    grassLight: "#ccd979",
    soil: "#f3cda1",
  },
  /** 花、圆叶小草 */
  plants: {
    seed: 41,
    flowers: true,
    foliage: true,
    shadows: true,
    avoidance: true,
    avoidRadius: 1.15,
    avoidStrength: 0.95,
    avoidShorten: 0.6,
    headFacing: true,
    headAngle: 15,
    preferShortGrass: true,
    density: 0.75,
    height: 0.27,
    sizeVariation: 0.5,
    flowerSize: 1,
    petalWidth: 1,
    petalCup: 0.12,
    leafSize: 0.95,
    leafBaseHeight: 0.22,
    leafVariation: 0.75,
    leafGradient: 0.6,
    softLight: 0.94,
    shadowFilter: 1.5,
    foliageSize: 0.2,
    clusterSpread: 1.1,
    windResponse: 0.4,
    pink: "#f6a7b7",
    white: "#fff6dc",
    yellow: "#f5d661",
    leaf: "#80b850",
    leafLight: "#b8d86c",
    baseShadow: 0.14,
    baseShadowRadius: 1,
  },
  /** 东西脚边、画笔刷出来的小草：宽叶、圆叶、带小花的 */
  herbs: {
    many: 1, // 疏密，几倍
    tall: 1, // 高矮，几倍
    ink: "#86bb58",
    follow: 0.22, // 颜色跟着脚下的草走几成
  },
  /** 正午的光。其他时辰按“正午的几倍”去乘 */
  lights: {
    sun: 2.6,
    ambient: 2,
    exposure: 1.15,
    shadow: 0.55,
    softness: 10.25,
    angle: 50,
    canopy: true,
    /** 一大片的时候另算一个开关，平常不要：一棵棵树影铺开来像补丁 */ canopyWide: false,
    /** soft 圆叶，fine 细叶 */ canopyStyle: "soft",
    canopySoftness: 0.015,
    clouds: true,
    cloudOpacity: 0.3,
    cloudScale: 2.5,
    cloudCoverage: 0.5,
    cloudSoftness: 0.18,
    cloudSpeed: 0.12,
    cloudDirection: 25,
    cloudPosition: 0,
    canopySway: 0.08,
    canopySpeed: 0.7,
    canopyFlutter: 0.35,
    sunColor: "#fff3df",
    skyColor: "#ccdee4",
    bounceColor: "#76a47b",
    /** 树冠漏下来的光斑：漏多少、多大（米） */ gaps: 0.3,
    gapSize: 0.075,
    foot: 0.75, // 摆的东西脚下有多暗
    /** 摆的东西越靠近地面越暗：多暗、往上多高散完（米） */ ground: 0.5,
    groundReach: 0.22,
    depth: 0.18, // 从上到下整体压暗多少，一整面墙才不是一个颜色
    fill: 0.55, // 石头、木头、墙背光的面提亮多少
    mass: 0.35, // 树叶成片感：树冠、灌木、花穗的叶子收成几大块深浅，0 是一片片分得清
    relief: 0.4, // 摆的东西有多立体：1 照实受光，0 只剩剪影和颜色
    /** 木头：木纹多明显、棱上磨得多旧，平常的几倍 */ grainy: 1,
    rubbed: 1,
  },
  /** 偏色 */
  colours: {
    grassHue: 0,
    grassSaturation: 1,
    grassLightness: 0,
    soilHue: 0,
    soilSaturation: 1,
    soilLightness: 0,
    leafHue: 0,
    leafBrightness: 1,
    saturation: 1.02,
    contrast: 1,
  },
  /** 上色规则（一片一色、影子按整片算、边多利落）和外沿垂下来的草 */
  rules: { flat: 0, whole: 0, crisp: 0, rows: 3, drop: 5, deep: 0.3, lean: 0.5 },
  /** 按棵分 */
  plant: { amount: 0, size: 0.13, mix: 0.5, height: 0.55, colour: 0.34 },
  /** 地块的形状：中间平，到边上弯下去成一段缓坡，四角是圆的 */
  land: { bevel: 0.34, depth: 0.13, corner: 0.26 },
  touch: {
    hand: true,
    /** live 手一移开马上弹起来；trace 留下印子，过一会儿才站起来 */ mode: "live",
    size: 0.16,
    force: 1,
    recover: 9, // 秒
    memory: 0.75,
    spring: 2.2,
    wobble: 0.55,
    spread: 0.6,
    sheen: 0.5,
    contact: 0.5,
    trail: 0.5,
    ballSize: 0.17,
    glide: 0.5,
    flower: 0.8,
  },
  /** 摆着的东西会动：碰到会晃，空气里、水里有东西 */
  life: {
    shake: 1, // 碰到以后晃多大
    fall: 0.5, // 飘落多少花瓣、叶子：摇下来的和自己飘的
    smoke: 0.5, // 烟囱冒多少烟
    bugs: 0.5, // 几只蝴蝶、蜻蜓
    fish: 0.5, // 鱼影和涟漪
  },
  day: {
    time: 10, // 几点
    /** 默认光：不分时辰的一套通用光，适合看颜色、看摆放。关着的时候全按钟点来 */ plain: false,
    haze: 0.5,
    stars: 0.7,
    flies: 0.7,
    glow: 0.7,
    cool: 0.4,
    tree: 0.8,
    mist: 0.5,
    mistHigh: 0.55,
    mistGo: 1,
    puffs: 0.5, // 天上的云有多少
    puffSize: 1, // 云多大，几倍
    puffRim: 0.5, // 云泡泡朝着光的那道亮边，多亮
    rim: 0.7,
    /** 正午没有这几样，离正午越远越明显 */ shade: 1, // 暗部染成天空的颜色，几成
    root: 1, // 草丛里自己挡自己有多暗
    air: 1, // 远处蒙着多少空气，朝着太阳多亮
    moon: 1, // 月光多亮，几倍
    peak: 66, // 正午太阳升到多高，度；上午、下午跟着它
    firm: 0.5, // 太阳高的时候，影子的边清楚到几成
    taper: 1, // 近实远虚：贴着东西的地方清楚，离得远的地方化开
    punch: 0.6, // 正午亮处和影子差多少
    /** 只在清晨：整套掺几成，0 就是别的时辰那一套直接接过去 */ dawn: 1,
    low: 1, // 小块地上贴着草的薄雾
    flush: 1, // 天边、云、雾染上太阳的颜色
    gather: 0.7, // 早晚的天色围着太阳聚成一个拱，几成；0 是一条条横着的
    dew: 0.6,
    beams: 0.35, // 早晚树荫里漏下来的光束
    edge: 0.6, // 逆光时，树和石头轮廓上的亮边
    lamp: 1, // 灯多亮
    lampReach: 1, // 照多远，几倍
    lampWarm: 0.7, // 越远越偏琥珀色
    lampShade: 0.6, // 灯底下的影子
    lampHalo: 0.6, // 灯芯外面的光晕
  },
  /** 天气 */
  weather: {
    rain: 0, // 雨下多大
    snow: 0, // 雪飘多大
    streak: 0.5, // 雨丝长短
    flake: 0.5, // 雪片大小
    wet: 0.7, // 草和石头湿多少
    bow: 0.7, // 雨后的彩虹多浓
    ice: 0, // 水冻到几成。积了雪，水自己也会冻上
    thick: 0.5, // 冰有多厚：里头的东西能沉到多深
    crack: 0.65, // 冰里的裂缝多少
    bubble: 0, // 冻在冰里的气泡多少
    mirror: 1, // 倒影有多清楚
    ripple: 1, // 手、球、船推出来的波多大
    settle: 1, // 波多久平，几倍
  },
  look: {
    style: "plain",
    amount: 1,
    autumn: 0, // 秋意
    snow: 0, // 积雪
    /** 移轴虚化：0 是关 */ blur: 0,
    blurClear: 0.12, // 清楚的范围，离对焦处差几成路以内
    blurShift: 0, // 对焦往远处（正）、近处（负）挪几成
  },
  area: {
    /** plot 一小块，meadow 一大片 */ size: "plot",
    far: 36, // 看到多远，米
    hills: 0.9,
    sharp: 1, // 精细到多远
    blooms: 0.5,
    mass: 0.8, // 大片的颜色
    spots: 0.3, // 远处还留多少小斑纹
    woods: 0, // 草坡上自己长的树林有多密
    /** 树林里是哪些树 */ trees: "mixed",
    rocks: 0, // 草坡上散着多少石头
    shrubs: 0.5, // 自己长的灌木有多少。小块中间那一丛也算，0 就没有
  },
  /** 画上去的 */
  paint: {
    /** 底下是什么：full 铺满草，patch 自然的一小片，bare 空地 */ base: "full",
    /** 每一笔，格式见 paint/strokes.ts */ strokes: "",
    ragged: 0.5, // 画出来的边有多碎
    lift: 0.85, // 长高、割短差几倍
    tint: 0.7, // 画浅、画深差多少
    cap: 1, // 画的时候最多刷到几成。只管以后画的
    tuft: 1, // 画得稀时，一撮草放大几倍
    apron: 0.8, // 画得稀时，几成的草脚下垫着绿
    scatter: 0.5, // 花和小草撒得多密
    /** 路穿过墙就开门、过水就架桥，压着的路面让开 */ meet: true,
    /** 正拖着第几笔，松手就没有了，不存。草坡上的溪水要等松手才往地块外面接 */ held: undefined as
      number | undefined,
    /** 正在画第几笔，松手就没有了，不存。首尾碰上了的，等松手才往里铺满 */ open: undefined as
      number | undefined,
  },
  /** 摆上去的东西的数，键是“东西:数”。有哪些见 src/assets */
  kit: {} as Record<string, number | string | boolean>,
  /** 几个开关 */
  scene: {
    grassShadows: false,
    wind: true,
    shade: false,
    cloud: false,
    ball: false,
    water: true,
  },
};
/** 时间自己走时的几档倍速 */
export const SPEEDS = [1, 4, 16, 64] as const;
export type Doc = typeof defaults;
export type GrassSet = Doc["settings"];
export type GroundSet = Doc["ground"];
export type PlantSet = Doc["plants"];
export type HerbSet = Doc["herbs"];
export type LightSet = Doc["lights"];
export type ColourSet = Doc["colours"];
export type RuleSet = Doc["rules"];
export type ClumpSet = Doc["plant"];
export type LandSet = Doc["land"];
export type TouchSet = Doc["touch"];
export type LifeSet = Doc["life"];
export type DaySet = Doc["day"];
export type WeatherSet = Doc["weather"];
export type LookSet = Doc["look"];
export type AreaSet = Doc["area"];
export type PaintSet = Doc["paint"];
