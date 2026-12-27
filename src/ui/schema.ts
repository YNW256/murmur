import { named } from "./lang/lang";
import { KNOBS, MODES, type Dials } from "../engine/quality";

/** 界面上的全部参数。path 指向数值的位置（见 engine/params.ts），k 是显示时乘几倍，u 是单位，d 是留几位小数 */
export type Num = {
  t: "num";
  path: string;
  name: string;
  min: number;
  max: number;
  step: number;
  u?: string;
  k?: number;
  d?: number;
  /** 单位是米的：这一件眼下放大了几倍，显示时一起乘上，写的就是真有多大 */ real?: () => number;
};
export type Col = { t: "col"; path: string; name: string };
export type Tog = { t: "tog"; path: string; name: string };
export type Sel = {
  t: "sel";
  path: string;
  name: string;
  options: [string, string][];
  /** 有图的预设，图在 assets/looks.json；那里没有的用 ui/art 里画的 */ looks?: string;
};
export type Dice = { t: "dice"; path: string; name: string };
/** 一个动作按钮，不存数值 */
export type Act = { t: "act"; path: string; name: string };
/** 时辰：一条能拖着太阳走的天空 */
export type Clock = { t: "clock"; path: string; name: string };
/** 一条前提。or：满足这一条，或者满足那一条 */
export type Only = { path: string; fits(now: string): boolean; or?: Only };
export type Item = (Num | Col | Tog | Sel | Dice | Act | Clock) & {
  /** 只有那一项选了这几样时才用得着（选了砖，才有“砖的大小”），别的时候收起来 */
  only?: Only[];
};
/** when：只有某个选项选中时才出现的一组 */
/** open：默认展开（每页第一组总是展开的） */
export type Group = {
  name: string;
  items: Item[];
  open?: boolean;
  /** 不要标题、不能收起：参数卡上的几组直接排下来 */ plain?: boolean;
  when?: [path: string, value: string];
};
/** 一页里再分的一节：设置里的一页太长，一次只看一节 */
export type Part = { name: string; groups: Group[] };
/** groups 是这一页的全部；分了节的，parts 里各有各的 */
export type Page = { id: string; name: string; groups: Group[]; parts?: Part[] };

const n = (
  path: string,
  name: string,
  min: number,
  max: number,
  step: number,
  o: Partial<Num> = {},
): Num => ({ t: "num", path, name, min, max, step, ...o });
const c = (path: string, name: string): Col => ({ t: "col", path, name });
const g = (path: string, name: string): Tog => ({ t: "tog", path, name });
const dice = (path: string, name: string): Dice => ({ t: "dice", path, name });
const cm = { u: "厘米", k: 100, d: 1 },
  m = { u: "米", d: 2 },
  deg = { u: "度", d: 0 },
  pc = { u: "%", k: 100, d: 0 },
  x = { u: "倍", d: 2 };

/* ---------- 画质：只管这台电脑，存取见 device.ts ---------- */
const dial = (k: keyof Dials): Item => {
    const { name, range, picks, unit } = KNOBS.find((q) => q.key === k)!,
      path = "quality." + k;
    return picks
      ? { t: "sel", path, name, options: picks.map(([v, l]) => [String(v), l]) }
      : {
          t: "num",
          path,
          name,
          min: range![0],
          max: range![1],
          step: range![2],
          ...(unit ? { u: unit, d: range![2] < 1 ? 2 : 0 } : { u: "%", k: 100, d: 0 }),
        };
  },
  some = (...k: (keyof Dials)[]) => k.map(dial);
/** 一组参数。more 是平时收着的 */
const grp = (name: string, ...items: Item[]): Group => ({ name, open: true, items }),
  more = (name: string, ...items: Item[]): Group => ({ name, items });
/** 设置里的一页，里面再分几节 */
const page = (id: string, name: string, parts: [string, Group[]][]): Page => ({
  id,
  name,
  parts: parts.map(([name, groups]) => ({ name, groups })),
  groups: parts.flatMap(([, groups]) => groups),
});

export const pages: Page[] = [
  page("env", "环境", [
    [
      "时间",
      [
        grp(
          "时间",
          { t: "clock", path: "day.time", name: "时间" },
          n("time.minutes", "一天时长", 4, 60, 1, { u: "分钟", d: 0 }),
        ),
        more(
          "清晨和黄昏",
          n("day.gather", "霞光聚拢", 0, 1, 0.01, pc),
          n("day.dawn", "清晨光线", 0, 1, 0.01, pc),
          n("day.flush", "霞光", 0, 1, 0.01, pc),
          n("day.low", "贴地薄雾", 0, 2, 0.01, pc),
          n("day.dew", "露珠", 0, 1, 0.01, pc),
        ),
        more(
          "正午",
          n("day.peak", "正午太阳高度", 45, 80, 1, deg),
          n("day.punch", "正午反差", 0, 1.5, 0.01, pc),
          n("day.firm", "影子清晰度", 0, 1.5, 0.01, pc),
          n("day.taper", "影子远端柔化", 0, 1.5, 0.01, pc),
        ),
        more(
          "夜晚",
          n("day.moon", "月光", 0, 2, 0.05, x),
          n("day.stars", "星星", 0, 1, 0.01, pc),
          n("day.flies", "萤火虫数量", 0, 1, 0.01, pc),
          n("day.glow", "萤火虫亮度", 0, 1.5, 0.01, pc),
        ),
        more("默认光", g("day.plain", "默认光"), n("lights.angle", "默认光高度", 10, 89, 1, deg)),
      ],
    ],
    [
      "天气",
      [
        grp(
          "天气",
          n("weather.rain", "雨", 0, 1, 0.01, pc),
          n("weather.streak", "雨丝长度", 0, 1, 0.01, pc),
          n("weather.wet", "地面湿润", 0, 1, 0.01, pc),
          n("weather.snow", "飘雪", 0, 1, 0.01, pc),
          n("weather.flake", "雪片大小", 0, 1, 0.01, pc),
          n("weather.bow", "彩虹", 0, 1, 0.01, pc),
        ),
        grp("季节", n("look.autumn", "秋意", 0, 1, 0.01, pc), n("look.snow", "积雪", 0, 1, 0.01, pc)),
        more(
          "点缀",
          n("life.fall", "落花落叶", 0, 1, 0.01, pc),
          n("life.smoke", "炊烟", 0, 1, 0.01, pc),
          n("life.bugs", "蝴蝶和蜻蜓", 0, 1, 0.01, pc),
          n("life.fish", "鱼影涟漪", 0, 1, 0.01, pc),
        ),
      ],
    ],
    [
      "风",
      [
        grp(
          "风",
          g("scene.wind", "吹风"),
          n("settings.wind", "风力", 0, 0.4, 0.005, { d: 3 }),
          n("settings.windGust", "阵风", 0, 3, 0.05, { d: 2 }),
          n("settings.windDirection", "风向", -180, 180, 5, deg),
          n("plants.windResponse", "花草摆动", 0, 1.5, 0.05, x),
        ),
        more(
          "草浪",
          n("settings.windSpeed", "草浪速度", 0, 3, 0.05, { u: "米/秒", d: 2 }),
          n("settings.windLength", "草浪间距", 0.2, 4, 0.05, m),
          n("settings.windWidth", "草浪宽度", 0.05, 4, 0.05, m),
          n("settings.windTurbulence", "细碎扰动", 0, 1, 0.01, pc),
        ),
      ],
    ],
    [
      "光影",
      [
        grp(
          "光照",
          n("lights.sun", "阳光强度", 0, 10, 0.05, { d: 2 }),
          n("lights.ambient", "天光强度", 0, 8, 0.05, { d: 2 }),
          n("lights.exposure", "曝光", 0.1, 4, 0.05, x),
          c("lights.sunColor", "阳光颜色"),
          c("lights.skyColor", "天光颜色"),
          c("lights.bounceColor", "地面反光颜色"),
        ),
        grp(
          "影子",
          n("lights.shadow", "浓淡", 0, 1, 0.05, pc),
          n("lights.softness", "柔和", 0.25, 12, 0.25, { d: 2 }),
          n("day.cool", "影子偏冷", 0, 1, 0.01, pc),
          n("day.shade", "暗部染色", 0, 1.5, 0.01, pc),
          n("day.root", "草根阴影", 0, 1.6, 0.01, pc),
          n("rules.whole", "整叶明暗", 0, 1, 0.01, pc),
          n("rules.crisp", "明暗边界锐度", 0, 1, 0.01, pc),
          g("scene.grassShadows", "草的投影"),
        ),
        more(
          "树影",
          { ...g("lights.canopy", "树影"), only: [{ path: "area.size", fits: (now) => now === "plot" }] },
          {
            ...g("lights.canopyWide", "树影"),
            only: [{ path: "area.size", fits: (now) => now === "meadow" }],
          },
          g("scene.shade", "树影晃动"),
          {
            t: "sel",
            path: "lights.canopyStyle",
            name: "树种",
            options: [
              ["soft", "圆叶"],
              ["fine", "羽叶"],
            ],
          },
          n("day.tree", "浓淡", 0, 1, 0.01, pc),
          n("lights.canopySoftness", "边缘柔和", 0.005, 0.2, 0.005, cm),
          n("lights.canopySway", "晃动幅度", 0, 0.35, 0.005, cm),
          n("lights.canopySpeed", "晃动速度", 0, 3, 0.05, { d: 2 }),
          n("lights.canopyFlutter", "叶隙变化", 0, 1.5, 0.05, { d: 2 }),
        ),
        more(
          "云影",
          g("lights.clouds", "云影"),
          g("scene.cloud", "云影飘动"),
          n("lights.cloudOpacity", "浓淡", 0, 0.95, 0.01, pc),
          n("lights.cloudScale", "云的大小", 2, 100, 0.5, { u: "米", d: 1 }),
          n("lights.cloudCoverage", "云量", 0.05, 0.95, 0.01, pc),
          n("lights.cloudSoftness", "边缘柔和", 0.01, 0.45, 0.01, { d: 2 }),
          n("lights.cloudSpeed", "飘动速度", 0, 5, 0.01, { u: "米/秒", d: 2 }),
          n("lights.cloudDirection", "飘动方向", -180, 180, 5, deg),
          n("lights.cloudPosition", "云影位置", -200, 200, 1, { u: "米", d: 0 }),
        ),
        more(
          "摆件光影",
          n("lights.relief", "立体感", 0, 1, 0.01, pc),
          n("lights.grainy", "木纹", 0, 2, 0.05, { u: "倍", d: 2 }),
          n("lights.rubbed", "磨旧", 0, 2, 0.05, { u: "倍", d: 2 }),
          n("lights.fill", "背光补光", 0, 1.5, 0.01, pc),
          n("day.edge", "轮廓光", 0, 1.5, 0.01, pc),
          n("lights.foot", "接触阴影", 0, 1, 0.01, pc),
          n("lights.ground", "底部压暗", 0, 1, 0.01, pc),
          n("lights.groundReach", "压暗高度", 0.05, 0.8, 0.01, m),
          n("lights.depth", "上下渐暗", 0, 0.6, 0.01, pc),
          n("lights.gaps", "树冠透光", 0, 1, 0.01, pc),
          n("lights.gapSize", "光斑大小", 0.03, 0.16, 0.005, cm),
          n("day.beams", "树荫里的光束", 0, 1.5, 0.01, pc),
        ),
        more(
          "灯",
          n("day.lamp", "灯光亮度", 0, 2.5, 0.05, x),
          n("day.lampReach", "照射范围", 0.4, 2.5, 0.05, x),
          n("day.lampWarm", "远处偏暖", 0, 1, 0.01, pc),
          n("day.lampShade", "灯影", 0, 1, 0.01, pc),
          n("day.lampHalo", "光晕", 0, 1.5, 0.01, pc),
        ),
      ],
    ],
    [
      "天空",
      [
        grp(
          "天空",
          n("day.puffs", "天空云朵", 0, 1, 0.01, pc),
          n("day.puffSize", "云朵大小", 0.5, 1.8, 0.05, x),
          n("day.puffRim", "云朵轮廓光", 0, 1, 0.01, pc),
          n("day.air", "空气透视", 0, 2, 0.01, pc),
        ),
        grp(
          "雾",
          n("day.mist", "雾的浓度", 0, 1.5, 0.01, pc),
          n("day.mistHigh", "雾的厚度", 0.15, 2, 0.05, m),
          n("day.mistGo", "飘动速度", 0, 4, 0.05, x),
          n("day.haze", "远景雾", 0, 1, 0.01, pc),
        ),
      ],
    ],
    [
      "水面",
      [
        grp(
          "水面",
          g("scene.water", "水流"),
          n("weather.mirror", "倒影", 0, 1, 0.01, pc),
          n("weather.ripple", "波纹", 0, 2, 0.05, { u: "倍", d: 2 }),
          n("weather.settle", "平复时长", 0.4, 3, 0.05, { u: "倍", d: 2 }),
        ),
        grp(
          "冰",
          n("weather.ice", "结冰", 0, 1, 0.01, pc),
          n("weather.thick", "冰层厚度", 0, 1, 0.01, pc),
          n("weather.crack", "裂缝", 0, 1, 0.01, pc),
          n("weather.bubble", "气泡", 0, 1, 0.01, pc),
        ),
      ],
    ],
  ]),
  page("plants", "植被", [
    [
      "草地",
      [
        grp(
          "常用",
          n("settings.height", "草高", 0.03, 0.4, 0.005, cm),
          n("settings.density", "疏密", 0.15, 1.5, 0.05, x),
          n("settings.width", "叶片宽度", 0.6, 1.8, 0.05, x),
          n("settings.heightPatchStrength", "高低起伏", 0, 3, 0.05, { d: 2 }),
          n("settings.merge", "成片感", 0, 1, 0.01, pc),
        ),
        grp(
          "成丛",
          n("plant.amount", "成丛程度", 0, 1, 0.01, pc),
          n("plant.size", "草丛大小", 0.06, 0.4, 0.01, cm),
          n("plant.height", "草丛高低差异", 0, 1.5, 0.05, { d: 2 }),
          n("plant.mix", "草丛交错", 0, 1.2, 0.05, { d: 2 }),
        ),
        more(
          "叶片",
          n("settings.bend", "叶片弯曲", 0, 1.8, 0.05, { d: 2 }),
          n("settings.rootWidth", "根部宽度", 0.05, 0.6, 0.05, { d: 2 }),
          n("settings.heightPatchScale", "起伏范围", 0.08, 2.4, 0.01, m),
          n("settings.heightRandom", "每片高低差异", 0, 1.5, 0.05, { d: 2 }),
        ),
        more(
          "边缘垂草",
          n("rules.rows", "垂草层数", 0, 5, 1, { u: "层", d: 0 }),
          n("rules.drop", "每层长度", 1, 15, 0.5, { u: "厘米", d: 1 }),
          n("rules.deep", "向下变深", 0, 0.8, 0.01, pc),
          n("rules.lean", "外翻角度", 0, 1.5, 0.01, pc),
        ),
        more(
          "草与泥土交界",
          n("settings.edgeWidth", "草叶过渡宽度", 0.3, 2, 0.05, { d: 2 }),
          n("settings.spread", "边缘草叶外张", 0.3, 1.5, 0.05, { d: 2 }),
          n("settings.strays", "零散的草", 0, 0.4, 0.01, pc),
          n("ground.edgeWidth", "颜色过渡宽度", 0.25, 2.5, 0.05, { d: 2 }),
          n("ground.edgeRoughness", "轮廓起伏", 0, 2, 0.05, { d: 2 }),
        ),
        more("随机种子", dice("settings.seed", "草的分布")),
      ],
    ],
    [
      "草色",
      [
        grp(
          "颜色",
          c("ground.grass", "草"),
          c("ground.grassDark", "深草"),
          c("ground.grassLight", "浅草"),
          n("settings.colorVariation", "成片深浅", 0, 3, 0.05, { d: 2 }),
          n("rules.flat", "单叶纯色", 0, 1, 0.01, pc),
          n("settings.colorJitter", "单叶颜色差异", 0, 1, 0.02, { d: 2 }),
          n("plant.colour", "草丛颜色差异", 0, 1, 0.02, { d: 2 }),
        ),
        grp(
          "光泽",
          n("settings.tipLight", "叶尖亮度", 0, 0.45, 0.01, pc),
          n("settings.leafLightVariation", "朝向明暗", 0, 1, 0.05, pc),
          n("settings.softLight", "柔光", 0, 0.9, 0.05, pc),
          n("day.rim", "草叶透光", 0, 1.5, 0.01, pc),
        ),
        more(
          "整体调色",
          n("colours.grassHue", "色相", -120, 120, 1, deg),
          n("colours.grassSaturation", "饱和度", 0, 3, 0.05, x),
          n("colours.grassLightness", "明暗", -0.5, 0.5, 0.01, pc),
          n("colours.leafHue", "仅草叶色相", -90, 90, 1, deg),
          n("colours.leafBrightness", "仅草叶亮度", 0.1, 3, 0.05, x),
        ),
      ],
    ],
    [
      "野花",
      [
        grp(
          "野花",
          g("plants.flowers", "开花"),
          n("plants.density", "数量", 0.25, 2.5, 0.25, x),
          n("plants.height", "花茎高度", 0.15, 1.1, 0.01, cm),
          n("plants.flowerSize", "花朵大小", 0.4, 2.5, 0.05, x),
          c("plants.pink", "粉花"),
          c("plants.white", "白花"),
          c("plants.yellow", "黄花"),
          c("plants.leaf", "叶子"),
          c("plants.leafLight", "嫩叶"),
        ),
        more(
          "花形",
          n("plants.petalWidth", "花瓣宽窄", 0.5, 1.6, 0.05, x),
          n("plants.petalCup", "花瓣弯曲", -0.3, 0.7, 0.01, { d: 2 }),
          g("plants.headFacing", "花头朝向镜头"),
          n("plants.headAngle", "最大转角", 0, 15, 1, deg),
        ),
        more(
          "叶形",
          n("plants.leafSize", "基部叶片大小", 0.4, 2, 0.05, x),
          n("plants.leafBaseHeight", "叶片高度", 0.08, 0.55, 0.01, pc),
          n("plants.leafVariation", "叶形差异", 0, 1.5, 0.05, { d: 2 }),
          n("plants.leafGradient", "叶片渐变", 0, 1.5, 0.05, { d: 2 }),
        ),
        more(
          "分布",
          g("plants.preferShortGrass", "长在矮草处"),
          n("plants.clusterSpread", "花簇范围", 0.5, 1.8, 0.05, x),
          n("plants.sizeVariation", "高低差异", 0, 0.8, 0.05, { d: 2 }),
          dice("plants.seed", "花的分布"),
        ),
        more(
          "草的避让",
          g("plants.avoidance", "避让"),
          n("plants.avoidRadius", "避让范围", 0.5, 2, 0.05, x),
          n("plants.avoidStrength", "周围变疏", 0, 0.95, 0.05, pc),
          n("plants.avoidShorten", "周围变矮", 0, 0.85, 0.05, pc),
        ),
        more(
          "花的光影",
          g("plants.shadows", "投影"),
          n("plants.shadowFilter", "影子柔和", 0.5, 4, 0.25, { d: 2 }),
          n("plants.softLight", "柔光", 0, 1, 0.01, pc),
          n("plants.baseShadow", "根部阴影", 0, 0.4, 0.01, pc),
          n("plants.baseShadowRadius", "阴影范围", 0.5, 2, 0.05, x),
        ),
      ],
    ],
    [
      "小草",
      [
        grp(
          "小草",
          n("herbs.many", "密度", 0, 2, 0.05, x),
          n("herbs.tall", "高度", 0.4, 2, 0.05, x),
          c("herbs.ink", "颜色"),
          n("herbs.follow", "跟随草色", 0, 1, 0.01, pc),
        ),
        grp(
          "圆叶小草",
          g("plants.foliage", "圆叶小草"),
          n("plants.foliageSize", "圆叶小草大小", 0.15, 0.8, 0.01, cm),
        ),
      ],
    ],
    [
      "树木",
      [
        grp(
          "灌木和树林",
          n("area.shrubs", "灌木", 0, 1, 0.01, pc),
          n("area.woods", "树林", 0, 1, 0.01, pc),
          {
            t: "sel",
            path: "area.trees",
            name: "树种",
            options: [
              ["mixed", "混合"],
              ["pine", "杉树"],
              ["autumn", "秋色"],
              ["blossom", "花树"],
            ],
          },
          n("area.blooms", "远处的花丛", 0, 1, 0.01, pc),
        ),
        grp("树叶", n("lights.mass", "树叶成片感", 0, 1, 0.01, pc)),
      ],
    ],
  ]),
  page("ground", "地形", [
    [
      "大小",
      [
        grp(
          "草地大小",
          {
            t: "sel",
            path: "area.size",
            name: "草地大小",
            options: [
              ["plot", "一小块"],
              ["meadow", "一大片"],
            ],
          },
          n("area.far", "可见范围", 14, 60, 1, { u: "米", d: 0 }),
          n("area.hills", "坡高", 0, 2, 0.05, m),
          n("area.rocks", "散石", 0, 1, 0.01, pc),
          n("area.mass", "远景色块", 0, 1.6, 0.05, { d: 2 }),
          n("area.spots", "远景斑纹", 0, 1, 0.01, pc),
        ),
      ],
    ],
    [
      "地面",
      [
        grp(
          "地面",
          {
            t: "sel",
            path: "paint.base",
            name: "草地覆盖",
            options: [
              ["bare", "空地"],
              ["patch", "一小片"],
              ["full", "铺满"],
            ],
          },
          n("ground.coverage", "覆盖范围", -2, 2, 0.1, { d: 1 }),
          n("ground.patchContrast", "色块浓淡", 0, 1.6, 0.05, { d: 2 }),
          n("ground.patchScale", "色块大小", 0.5, 1.8, 0.05, x),
          n("ground.grainSize", "笔触大小", 0.6, 1.8, 0.05, x),
          n("ground.grainContrast", "笔触颜色差异", 0, 1.5, 0.05, { d: 2 }),
        ),
        grp(
          "泥土",
          c("ground.soil", "泥土"),
          n("colours.soilHue", "色相", -90, 90, 1, deg),
          n("colours.soilSaturation", "饱和度", 0, 3, 0.05, x),
          n("colours.soilLightness", "明暗", -0.5, 0.5, 0.01, pc),
        ),
        more("随机种子", dice("ground.seed", "地面纹理")),
      ],
    ],
    [
      "边坡",
      [
        grp(
          "边坡",
          n("land.bevel", "边坡宽度", 0, 0.9, 0.01, cm),
          n("land.depth", "边坡高度", 0, 0.45, 0.005, cm),
          n("land.corner", "圆角", 0, 1.2, 0.02, cm),
        ),
      ],
    ],
    [
      "画笔",
      [
        grp(
          "画笔",
          n("paint.cap", "最大密度", 0.1, 1, 0.01, pc),
          n("paint.ragged", "硬边破碎", 0, 1, 0.01, pc),
          n("paint.tuft", "草簇大小", 0.5, 2.5, 0.05, x),
          n("paint.apron", "草根底色", 0, 1, 0.01, pc),
          n("paint.lift", "高矮幅度", 0, 1.4, 0.05, { d: 2 }),
          n("paint.tint", "深浅幅度", 0, 1.4, 0.05, { d: 2 }),
          n("paint.scatter", "撒花密度", 0, 1, 0.01, pc),
          { t: "act", path: "paint.clear", name: "清除画笔" },
        ),
      ],
    ],
    [
      "摆件",
      [
        grp("摆件", n("kit.all:vary", "样式差异", 0, 1, 0.01, pc), g("paint.meet", "自动衔接"), {
          t: "act",
          path: "kit.clear",
          name: "清空摆件",
        }),
      ],
    ],
  ]),
  page("touch", "手感", [
    [
      "触摸",
      [
        grp(
          "触摸",
          g("touch.hand", "触摸草地"),
          n("touch.size", "触摸范围", 0.05, 0.4, 0.01, cm),
          n("touch.force", "触摸力度", 0, 2, 0.05, { d: 2 }),
          {
            t: "sel",
            path: "touch.mode",
            name: "松手后",
            options: [
              ["live", "立即恢复"],
              ["trace", "保留印痕"],
            ],
          },
        ),
        {
          name: "印痕",
          open: true,
          when: ["touch.mode", "trace"],
          items: [
            n("touch.memory", "印痕深度", 0, 1, 0.01, pc),
            n("touch.recover", "恢复时间", 0.5, 60, 0.5, { u: "秒", d: 1 }),
            n("touch.trail", "泥地印痕", 0, 1, 0.01, pc),
            { t: "act", path: "touch.smooth", name: "抚平草地" },
          ],
        },
      ],
    ],
    [
      "回弹",
      [
        grp(
          "草",
          n("touch.spring", "回弹速度", 0.8, 5, 0.1, { u: "次/秒", d: 1 }),
          n("touch.wobble", "回弹时长", 0, 1, 0.01, pc),
          n("touch.spread", "带动范围", 0, 1.5, 0.05, { d: 2 }),
          n("touch.sheen", "倒伏明暗", 0, 1, 0.01, pc),
        ),
        grp(
          "花和摆件",
          n("touch.flower", "花的倒伏", 0, 1.5, 0.05, x),
          n("life.shake", "晃动幅度", 0, 2, 0.05, x),
        ),
      ],
    ],
    [
      "球",
      [
        grp(
          "球",
          g("scene.ball", "放球"),
          n("touch.ballSize", "球的大小", 0.07, 0.34, 0.01, { u: "厘米", k: 200, d: 0 }),
          n("touch.glide", "滚动距离", 0, 1, 0.01, pc),
          n("touch.contact", "球底阴影", 0, 1, 0.01, pc),
        ),
      ],
    ],
  ]),
  page("picture", "画面", [
    [
      "画质",
      [
        grp(
          "画质",
          {
            t: "sel",
            path: "quality.mode",
            name: "画质",
            options: MODES.map((q) => [q.id, named("画质", q.name)]),
          },
          {
            t: "sel",
            path: "quality.target",
            name: "目标帧率",
            options: [
              ["30", "30"],
              ["60", "60"],
            ],
            only: [{ path: "quality.mode", fits: (now) => now === "auto" }],
          },
          g("quality.gauge", "性能面板"),
          {
            t: "sel",
            path: "quality.curve",
            name: "曲线",
            options: [
              ["fps", "帧率"],
              ["ms", "延迟"],
            ],
            only: [{ path: "quality.gauge", fits: (now) => !!now }],
          },
        ),
        more("清晰和流畅", ...some("sharp", "smooth", "fps", "glow", "grain", "stars")),
        more("远近分级", ...some("grass", "blades", "close", "things")),
        more("影子和倒影", ...some("shadow", "sway", "mirror", "ripple", "lamps")),
      ],
    ],
    [
      "滤镜",
      [
        grp(
          "滤镜",
          {
            t: "sel",
            path: "look.style",
            name: "滤镜",
            options: [
              ["plain", "原色"],
              ["clear", "清透"],
              ["film", "胶片"],
              ["water", "水彩"],
              ["sunny", "暖阳"],
            ],
          },
          n("look.amount", "强度", 0, 1, 0.01, pc),
          n("colours.saturation", "饱和度", 0, 3, 0.01, x),
          n("colours.contrast", "明暗对比", 0.25, 2.5, 0.05, x),
        ),
        grp(
          "移轴虚化",
          n("look.blur", "虚化", 0, 1, 0.01, pc),
          n("look.blurClear", "清晰范围", 0.02, 0.6, 0.01, pc),
          n("look.blurShift", "对焦距离", -0.6, 0.6, 0.01, pc),
        ),
      ],
    ],
    ["配色", [grp("整套配色", { t: "act", path: "kit.palette", name: "整套配色" })]],
    [
      "语言",
      [
        grp("语言", {
          t: "sel",
          path: "page.lang",
          name: "语言",
          options: [
            ["auto", "自动"],
            ["zh", "中文"],
            ["en", "English"],
          ],
        }),
      ],
    ],
  ]),
];

/** 有些参数要靠别的开关才有用。拖到它时顺手把开关打开，并且说一声。
 *  ok：条件满足了没有；fix：不满足时设成什么；say：怎么说 */
export type Need = {
  path: string;
  ok: (v: never) => boolean;
  /** 没有就是不能顺手设好，得自己动手画 */ fix?: unknown;
  /** 只在一小块，或者只在一大片的时候才算数 */ where?: "plot" | "meadow";
  say: string;
};
const on = (path: string, say: string): Need => ({
    path,
    ok: (v: boolean) => v,
    fix: true,
    say: `打开${say}`,
  }),
  raise = (path: string, fix: number, say: string, least = 0): Need => ({
    path,
    ok: (v: number) => v > least,
    fix,
    say: `调高${say}`,
  }),
  pick = (path: string, fix: string, say: string): Need => ({
    path,
    ok: (v: string) => v === fix,
    fix,
    say: `换成${say}`,
  });
const bare = pick("paint.base", "patch", "一小片"),
  full = pick("paint.base", "full", "铺满"),
  plot = pick("area.size", "plot", "一小块"),
  blow = on("scene.wind", "吹风"),
  tree: Need[] = [
    { ...on("lights.canopy", "树影"), where: "plot" },
    { ...on("lights.canopyWide", "树影"), where: "meadow" },
  ],
  sky = on("lights.clouds", "云影"),
  bloom = on("plants.flowers", "开花"),
  give = on("plants.avoidance", "避让"),
  hand = on("touch.hand", "触摸草地"),
  trace = pick("touch.mode", "trace", "保留印痕"),
  ball = on("scene.ball", "放球");
/** 画过几笔才看得出变化 */
const DRAW = "先用画笔画几笔",
  drawn = (tools: string, say = DRAW): Need => ({
    path: "paint.strokes",
    ok: (v: string) => v.split(";").some((s) => s && tools.includes(s[0])),
    say,
  });
/** 画过几笔稀的 */
const sparse: Need = {
  path: "paint.strokes",
  ok: (v: string) => /(^|;)[gs]\d+[:/]/.test(v),
  say: DRAW,
};
/** 摆过东西 */
const thing: Need = {
  path: "paint.strokes",
  ok: (v: string) => /(^|;)@/.test(v),
  say: "添加摆件",
};
const pool: Need = {
  path: "paint.strokes",
  ok: (v: string) => /(^|;)@(pond|stream|cascade)~/.test(v),
  say: "添加水塘或溪水",
};
/** 开着默认光的时候，时辰不起作用 */
const timed: Need = { path: "day.plain", ok: (v: boolean) => !v, fix: false, say: "关闭默认光" };
/** 正午最淡、离正午越远越明显的 */
const away: Need = {
  path: "day.time",
  ok: (v: number) => v < 10.4 || v > 13.8,
  fix: 17.6,
  say: "切到黄昏",
};
const dawn: Need = { path: "day.time", ok: (v: number) => v > 5 && v < 8.6, fix: 6.3, say: "切到清晨" };
/** 太阳高的那一段，影子的边才有清楚的时候 */
const midday: Need = { path: "day.time", ok: (v: number) => v > 9.8 && v < 14.7, fix: 12, say: "切到正午" };
const all = (list: string[], ...need: Need[]) => Object.fromEntries(list.map((p) => [p, need]));
export const needs: Record<string, Need[]> = {
  "paint.ragged": [
    {
      path: "paint.strokes",
      ok: (v: string) => /(^|;)[gs]\d+( |$)/.test(v),
      say: DRAW,
    },
  ],
  "paint.tuft": [sparse],
  "paint.apron": [sparse],
  "paint.lift": [drawn("tc")],
  "paint.tint": [drawn("ld")],
  "paint.scatter": [drawn("mwpyf")],
  ...all(["herbs.many", "herbs.tall", "herbs.ink", "herbs.follow"], drawn("@hvon", "先刷点小草")),
  ...all(["plant.size", "plant.height", "plant.mix", "plant.colour"], raise("plant.amount", 0.6, "成丛程度")),
  ...all(
    [
      "settings.edgeWidth",
      "settings.spread",
      "settings.strays",
      "ground.coverage",
      "ground.edgeWidth",
      "ground.edgeRoughness",
    ],
    bare,
  ),
  "settings.softLight": [raise("settings.leafLightVariation", 0.6, "朝向明暗", 0.15)],
  "rules.rows": [plot, full],
  ...all(["land.bevel", "land.depth", "land.corner"], plot),
  ...all(["rules.drop", "rules.deep", "rules.lean"], plot, full, raise("rules.rows", 3, "垂草层数")),
  "rules.crisp": [raise("rules.whole", 1, "整叶明暗")],
  ...all(
    [
      "plants.density",
      "plants.height",
      "plants.flowerSize",
      "plants.petalWidth",
      "plants.petalCup",
      "plants.headFacing",
      "plants.leafSize",
      "plants.leafBaseHeight",
      "plants.leafVariation",
      "plants.leafGradient",
      "plants.preferShortGrass",
      "plants.clusterSpread",
      "plants.sizeVariation",
      "plants.pink",
      "plants.white",
      "plants.yellow",
    ],
    bloom,
  ),
  "plants.headAngle": [bloom, on("plants.headFacing", "花头朝向镜头")],
  "plants.foliageSize": [on("plants.foliage", "圆叶小草")],
  ...all(["plants.avoidRadius", "plants.avoidStrength", "plants.avoidShorten"], give),
  "plants.shadowFilter": [on("plants.shadows", "投影")],
  ...all(
    ["lights.canopyStyle", "lights.canopySway", "lights.canopyFlutter", "lights.canopySoftness", "day.tree"],
    ...tree,
  ),
  "lights.angle": [on("day.plain", "默认光")],
  ...all(["day.shade", "day.root"], timed, away),
  ...all(["day.peak", "day.punch"], timed, midday),
  "day.firm": [timed, midday],
  "day.taper": [timed, thing, midday],
  "day.dawn": [timed, dawn],
  "day.flush": [timed, dawn, raise("day.dawn", 1, "清晨光线", 0.02)],
  "day.gather": [
    timed,
    {
      path: "day.time",
      ok: (v: number) => (v > 4.3 && v < 7.2) || (v > 17.4 && v < 20.6),
      fix: 18.3,
      say: "切到黄昏",
    },
  ],
  "day.low": [plot, timed, dawn, raise("day.dawn", 1, "清晨光线", 0.02)],
  "day.air": [pick("area.size", "meadow", "一大片"), timed, away],
  ...all(["day.moon", "day.stars", "day.flies", "day.glow"], timed, {
    path: "day.time",
    ok: (v: number) => v > 19.4 || v < 4.6,
    fix: 21,
    say: "切到夜里",
  }),
  ...all(
    [
      "lights.relief",
      "lights.mass",
      "lights.grainy",
      "lights.rubbed",
      "lights.fill",
      "lights.foot",
      "lights.ground",
      "lights.groundReach",
      "lights.depth",
    ],
    thing,
  ),
  ...all(["lights.gaps", "lights.gapSize"], thing, raise("lights.gaps", 0.3, "树冠透光", 0.02)),
  ...all(["day.edge", "day.beams"], thing, timed, {
    path: "day.time",
    ok: (v: number) => (v > 5 && v < 8.4) || (v > 15.6 && v < 18.9),
    fix: 17.6,
    say: "切到黄昏",
  }),
  ...all(["day.lamp", "day.lampReach", "day.lampWarm", "day.lampShade", "day.lampHalo"], thing, timed, {
    path: "day.time",
    ok: (v: number) => v > 18 || v < 5.2,
    fix: 21,
    say: "切到夜里",
  }),
  ...all(["look.blurClear", "look.blurShift"], raise("look.blur", 0.6, "虚化", 0.02)),
  ...all(
    [
      "area.far",
      "area.hills",
      "area.blooms",
      "area.woods",
      "area.trees",
      "area.rocks",
      "area.mass",
      "area.spots",
      "day.haze",
      "day.mist",
      "day.mistHigh",
      "day.mistGo",
      "day.puffs",
    ],
    pick("area.size", "meadow", "一大片"),
  ),
  ...all(
    ["day.puffSize", "day.puffRim"],
    pick("area.size", "meadow", "一大片"),
    raise("day.puffs", 0.5, "天空云朵"),
  ),
  ...all(["weather.streak", "weather.wet"], raise("weather.rain", 0.7, "雨")),
  ...all(["weather.ice", "weather.mirror", "weather.ripple", "weather.settle"], pool),
  ...all(["weather.thick", "weather.crack", "weather.bubble"], pool, raise("weather.ice", 1, "结冰", 0.6)),
  "weather.flake": [raise("weather.snow", 0.7, "飘雪")],
  "weather.bow": [
    timed,
    { path: "day.time", ok: (v: number) => v > 5.7 && v < 18.8, fix: 9, say: "切到白天" },
  ],
  "day.dew": [timed, { path: "day.time", ok: (v: number) => v > 5.4 && v < 9.2, fix: 6.6, say: "切到清晨" }],
  "day.rim": [
    {
      path: "day.time",
      ok: (v: number) => (v > 5 && v < 8.4) || (v > 15.6 && v < 18.9),
      fix: 17.8,
      say: "切到黄昏",
    },
  ],
  "look.amount": [{ path: "look.style", ok: (v: string) => v !== "plain", fix: "clear", say: "选一种滤镜" }],
  "lights.canopySpeed": [...tree, on("scene.shade", "树影")],
  ...all(
    [
      "lights.cloudOpacity",
      "lights.cloudScale",
      "lights.cloudCoverage",
      "lights.cloudSoftness",
      "lights.cloudPosition",
    ],
    sky,
  ),
  "lights.cloudSpeed": [sky, on("scene.cloud", "云影")],
  "lights.cloudDirection": [sky, on("scene.cloud", "云影")],
  ...all(["colours.soilHue", "colours.soilSaturation", "colours.soilLightness", "ground.soil"], bare),
  "land.depth": [plot, raise("land.bevel", 0.34, "边坡宽度", 0.004)],
  "settings.wind": [blow],
  ...all(
    [
      "settings.windGust",
      "settings.windSpeed",
      "settings.windDirection",
      "settings.windLength",
      "settings.windWidth",
      "settings.windTurbulence",
      "plants.windResponse",
    ],
    blow,
    raise("settings.wind", 0.135, "风力"),
  ),
  ...all(["touch.size", "touch.force"], hand),
  ...all(["touch.memory", "touch.recover", "touch.trail"], trace),
  ...all(["touch.ballSize", "touch.glide", "touch.contact"], ball),
};
