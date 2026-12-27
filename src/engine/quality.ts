import type { After } from "./after";
import { LAMPS } from "./material/glsl-lamp";
import type { Meadow } from "./meadow/meadow";
import type { Cast } from "./sky/cast";
import type { Lamplight } from "./sky/lamplight";
import type { Stars } from "./sky/stars";
import type { Stage } from "./stage";
import type { Things } from "./things/things";
import type { Mirror } from "./water/mirror";

/**
 * 画质：能拿画面换速度的，全在这里。每一样随时能改，当场生效，不用重新打开。
 *
 * 用法（界面只要管这几句）：
 *   quality.pick("smooth")              换一档。smooth、balanced、fine 是手动的，选了什么就老老实实画什么；
 *                                       auto 是自动：盯着目标帧率，撑不住往下，长时间有富余往上
 *   quality.target = 30                 自动档盯着多少帧，30 或 60。30 可以一直升到比精细还好，60 最高到精细
 *   quality.set({ sharp: 1.25 })        只改一样，就成了“自己调的”，哪一档都不是，也不会自己变
 *   quality.mode / quality.dials        现在是哪一档（自己调的是空的） / 每一样该是多少
 *   quality.now / quality.trimmed       这一刻真正用着多少 / 自动档比平常省了哪几样
 *   quality.onChange = () => …          上面哪一样变了都会叫
 *   KNOBS / PRESETS / MODES / TARGETS   每一样的名字、说明、范围；三个手动档取什么值；四档的名字；能选的目标
 */
export type Dials = {
  /** 清晰度上限：按屏幕的几倍画 */ sharp: number;
  /** 抗锯齿，采几次 */ smooth: number;
  /** 帧率上限，0 是不限 */ fps: number;
  /** 草坡远处的草留几成 */ grass: number;
  /** 草按远近换粗的距离，再乘几倍 */ blades: number;
  /** 跟前多少米的草逐像素打光 */ close: number;
  /** 摆件按远近换粗的距离，再乘几倍 */ things: number;
  /** 木纹、墙面的笔触画几成 */ grain: number;
  /** 摆件影子的图多大，像素 */ shadow: number;
  /** 叶子晃的时候，影子隔几帧跟一次 */ sway: number;
  /** 倒影的清晰度，平常的几倍 */ mirror: number;
  /** 倒影隔几帧画一次 */ ripple: number;
  /** 墙和树最多同时被几盏灯照亮 */ lamps: number;
  /** 虚化和光束 */ glow: boolean;
  /** 星空画几成：小星星多少，有没有银河 */ stars: number;
};
export type Knob = {
  key: keyof Dials;
  name: string;
  hint: string;
  /** 拉低以后画面少了什么 */ loses: string;
  /** 滑块的两头和一格 */ range?: [min: number, max: number, step: number];
  /** 只能取这几个值的 */ picks?: [value: number | boolean, label: string][];
  unit?: string;
};
export const KNOBS: Knob[] = [
  {
    key: "sharp",
    name: "清晰度",
    hint: "画面最多按屏幕的几倍画。屏幕本身只有一倍的，调高也没用",
    loses: "整个画面变软，草尖、木纹先糊",
    range: [0.75, 2, 0.25],
    unit: "倍",
  },
  {
    key: "smooth",
    name: "抗锯齿",
    hint: "草尖、屋檐这些斜边磨得多顺",
    loses: "斜边出现锯齿，动起来草尖会闪",
    picks: [
      [0, "关"],
      [2, "一般"],
      [4, "细腻"],
    ],
  },
  {
    key: "fps",
    name: "帧率上限",
    hint: "一秒最多画几张。省电、不想让电脑发热时用，东西动得一样快",
    loses: "30 时转镜头没那么顺",
    picks: [
      [30, "30"],
      [60, "60"],
      [0, "不限"],
    ],
  },
  {
    key: "grass",
    name: "远处草量",
    hint: "草坡上两米开外的草留几成。少了的那些由留下的变宽补上",
    loses: "远处的草一片片更大，没那么细密",
    range: [0.4, 1, 0.05],
  },
  {
    key: "blades",
    name: "草叶细节距离",
    hint: "草坡的草越远面越少，这是换粗的距离再乘几倍",
    loses: "中景的草叶轮廓变方一点，草也早一点收光",
    range: [0.5, 1.6, 0.1],
    unit: "倍",
  },
  {
    key: "close",
    name: "草叶光影距离",
    hint: "多少米以内的草逐像素算光影，再远的一片草只算几个点",
    loses: "近处草叶上影子的边变软",
    range: [0, 20, 1],
    unit: "米",
  },
  {
    key: "things",
    name: "摆件细节距离",
    hint: "房子、树、石头离远了换成面少的，这是距离再乘几倍",
    loses: "中景的树叶变少、石头的棱变钝，走近时看得见换样子",
    range: [0.3, 1.6, 0.1],
    unit: "倍",
  },
  {
    key: "grain",
    name: "材质笔触",
    hint: "木头、灰泥、瓦上一笔一笔的深浅",
    loses: "墙和木头变成平涂",
    range: [0, 1, 0.1],
  },
  {
    key: "shadow",
    name: "影子精度",
    hint: "摆件投下的影子画得多细",
    loses: "影子的边变糊，细枝条的影子断开",
    picks: [
      [1024, "低"],
      [1536, "中"],
      [2048, "高"],
      [3072, "很高"],
    ],
  },
  {
    key: "sway",
    name: "叶影更新间隔",
    hint: "风吹树叶时，地上的影子隔几帧跟着动一次",
    loses: "叶影一顿一顿的",
    range: [1, 8, 1],
    unit: "帧",
  },
  {
    key: "mirror",
    name: "倒影清晰度",
    hint: "水里的倒影画得多细",
    loses: "倒影变糊。白天本来就是软的，夜里才看得出",
    range: [0.4, 1.6, 0.1],
    unit: "倍",
  },
  {
    key: "ripple",
    name: "倒影更新间隔",
    hint: "倒影隔几帧重画一次",
    loses: "转镜头时倒影慢半拍",
    range: [1, 6, 1],
    unit: "帧",
  },
  {
    key: "lamps",
    name: "灯光数量上限",
    hint: "墙、石头、树最多同时被几盏灯照亮，先算离镜头近的。草和地面不受影响",
    loses: "远一点的窗、灯笼照不亮旁边的墙",
    range: [0, LAMPS, 1],
    unit: "盏",
  },
  {
    key: "stars",
    name: "星空",
    hint: "夜里的小星星画多少，银河画几成。0 只剩大一点的那些",
    loses: "没有银河，天上的星星少一些",
    range: [0, 1, 0.05],
  },
  {
    key: "glow",
    name: "虚化和光束",
    hint: "移轴虚化，和树荫里漏下来的光束",
    loses: "早晚树荫里没有一道道光，也没有虚化",
    picks: [
      [false, "关"],
      [true, "开"],
    ],
  },
];
/** 平常的样子，就是一直以来的画面 */
const USUAL: Dials = {
  sharp: 1.5,
  smooth: 4,
  fps: 0,
  grass: 1,
  blades: 1,
  close: 3,
  things: 1,
  grain: 1,
  shadow: 2048,
  sway: 2,
  mirror: 1,
  ripple: 2,
  lamps: LAMPS,
  glow: true,
  stars: 0.5,
};
const FINE: Dials = {
  ...USUAL,
  sharp: 2,
  blades: 1.3,
  close: 12,
  things: 1.5,
  shadow: 3072,
  sway: 1,
  mirror: 1.4,
  ripple: 1,
  stars: 1,
};
export type PresetId = "smooth" | "balanced" | "fine";
export type Mode = PresetId | "auto";
export const PRESETS: { id: PresetId; name: string; hint: string; dials: Dials }[] = [
  {
    id: "smooth",
    name: "流畅",
    hint: "先保证顺，远处的草和树粗一点",
    dials: {
      ...USUAL,
      sharp: 1.25,
      grass: 0.7,
      blades: 0.8,
      close: 1,
      things: 0.55,
      shadow: 1536,
      sway: 4,
      mirror: 0.8,
      ripple: 3,
      lamps: 10,
      stars: 0,
    },
  },
  { id: "balanced", name: "均衡", hint: "平常的样子", dials: USUAL },
  { id: "fine", name: "精细", hint: "给好一点的显卡，或者拍照用", dials: FINE },
];
export const MODES: { id: Mode; name: string; hint: string }[] = [
  ...PRESETS.map(({ id, name, hint }) => ({ id, name, hint })),
  { id: "auto", name: "自动", hint: "盯着目标帧率，撑不住就省一点，有富余就画细一点" },
];
/** 自动档能盯着的帧率 */
export const TARGETS = [30, 60] as const;
export type Target = (typeof TARGETS)[number];

/**
 * 自动档的梯子，从省到细。cost 是画一帧要平常的几倍，五处重的景量下来平均的：
 * 用它估“加一级还撑不撑得住”，不用真的加上去试。
 * 省的时候越靠前越看不出来的先动：先是摆件和影子，再是清晰度降一小截，草的疏密和远近最后才动
 */
type Rung = [cost: number, change: Partial<Dials>];
/** 平常的样子和比它更细的几级，哪种屏幕都一样 */
const UP: Rung[] = [
  [1, {}],
  [1.35, { sharp: 1.75, blades: 1.15, close: 7, things: 1.25, sway: 1, mirror: 1.2, ripple: 1, stars: 1 }],
  [1.7, FINE],
  /* 只有三十帧的才上得来 */
  [1.9, { ...FINE, blades: 1.6, close: 20, things: 2, mirror: 1.6 }],
];
const DOWN: Rung[] = [
  [
    0.5,
    {
      sharp: 0.85,
      grass: 0.5,
      blades: 0.6,
      close: 0,
      things: 0.3,
      grain: 0.6,
      shadow: 1024,
      sway: 6,
      mirror: 0.5,
      ripple: 5,
      lamps: 8,
      glow: false,
      stars: 0,
    },
  ],
  [
    0.6,
    {
      sharp: 1,
      grass: 0.62,
      blades: 0.75,
      close: 0,
      things: 0.4,
      shadow: 1024,
      sway: 5,
      mirror: 0.7,
      ripple: 3,
      lamps: 10,
      stars: 0,
    },
  ],
  [
    0.68,
    {
      sharp: 1.1,
      grass: 0.72,
      blades: 0.85,
      close: 1,
      things: 0.45,
      shadow: 1536,
      sway: 4,
      mirror: 0.8,
      ripple: 3,
      lamps: 10,
      stars: 0,
    },
  ],
  [
    0.73,
    {
      sharp: 1.2,
      grass: 0.8,
      blades: 0.92,
      close: 2,
      things: 0.55,
      shadow: 1536,
      sway: 4,
      ripple: 3,
      stars: 0.25,
    },
  ],
  [0.86, { sharp: 1.35, grass: 0.9, blades: 1, close: 2, things: 0.6, sway: 4, ripple: 3 }],
  [0.95, { things: 0.6, sway: 4, ripple: 3 }],
];
/**
 * 手机的。屏幕小、又密，慢多半是面多，不是像素多。可也不能只砍草：草一稀、叶子一粗，毛茸茸的感觉先没了，比糊一点更难看。
 * 所以清晰度早一点跟着降一小截，草留到最后两级才明显变少；换粗的先挑摆件和影子。抗锯齿少采两次试过，几乎不省
 */
const PHONE: Rung[] = [
  [
    0.61,
    {
      sharp: 1,
      grass: 0.5,
      blades: 0.6,
      close: 0,
      things: 0.3,
      grain: 0.6,
      shadow: 1024,
      sway: 6,
      mirror: 0.5,
      ripple: 5,
      lamps: 8,
      glow: false,
      stars: 0,
    },
  ],
  [
    0.64,
    {
      sharp: 1,
      grass: 0.62,
      blades: 0.75,
      close: 0,
      things: 0.34,
      shadow: 1024,
      sway: 6,
      mirror: 0.6,
      ripple: 4,
      lamps: 10,
      stars: 0,
    },
  ],
  [
    0.69,
    {
      sharp: 1.15,
      grass: 0.72,
      blades: 0.85,
      close: 1,
      things: 0.4,
      shadow: 1024,
      sway: 5,
      mirror: 0.7,
      ripple: 4,
      lamps: 10,
      stars: 0.25,
    },
  ],
  [
    0.75,
    {
      sharp: 1.25,
      grass: 0.8,
      blades: 0.92,
      close: 2,
      things: 0.48,
      shadow: 1024,
      sway: 4,
      mirror: 0.8,
      ripple: 3,
      lamps: 12,
      stars: 0.25,
    },
  ],
  [0.86, { sharp: 1.35, grass: 0.9, blades: 1, close: 2, things: 0.56, shadow: 1536, sway: 4, ripple: 3 }],
  [0.93, { things: 0.6, sway: 4, ripple: 3 }],
];
/** 手机。平板和电脑的屏幕最多两倍 */
const PALM = globalThis.devicePixelRatio > 2.5;
const LADDER = [...(PALM ? PHONE : DOWN), ...UP].map(([cost, change]) => ({
  cost,
  dials: { ...USUAL, ...change } as Dials,
}));
const PLAIN = LADDER.findIndex((l) => l.cost === 1),
  BEST = { 30: LADDER.length - 1, 60: LADDER.length - 2 } as const;

/** 慢慢变过去的几样 */
const EASED = ["grass", "blades", "close", "things", "grain", "stars"] as const,
  /** 换的那一下看得出来的几样：最好趁镜头动的时候换。镜头一直停着，等一会儿就把旧画面盖在上面化过去 */
  HELD = ["sharp", "shadow", "mirror", "lamps"] as const,
  /** 变过去要多少秒 */ EASE = 1.2,
  /** 镜头停着时最多等多少秒：往省的换，正卡着，少等一会儿；往细的换不急 */ HOLD = 1.2,
  LINGER = 3;
const /** 攒够多少秒才下结论 */ LOOK = 1.6,
  /** 晚了几成的帧算撑不住；只晚了几帧的，要显卡或者脚本真的占满了，而且连着两回，才算 */ LATE = 0.3,
  LATISH = 0.05,
  /** 一次最多降几级、升几级 */ DROP = 3,
  RISE = 2,
  /** 往上加：估出来不超过该有时间的几成才加。留出这一截，加上去就不用再退回来 */ ROOM = 0.78,
  /** 安稳多少秒才往上加。刚换了景的头几秒快一点；看不到显卡花多久的，只能加上去试，等久一点 */ CALM = 4,
  BLIND = 5,
  /** 加上去又撑不住的那一级，多久以后再试，毫秒。一回比一回久 */ AGAIN = 30000,
  PATIENCE = 300000,
  /** 刚换了景，新旧两处都在画，这么久之内快慢不算数，毫秒 */ SWAP = 1500,
  /** 隔几帧问一次显卡花了多久 */ ASK = 8;

type Parts = {
  stage: Stage;
  things: Things;
  meadow: Meadow;
  cast: Cast;
  mirror?: Mirror;
  lamplight: Lamplight;
  grain: { value: number };
  stars: Stars;
};
/** 打开时最低从第几级起步。上次停在更低的，多半是哪处重的景逼的，不带过来。手机头一回就从这里开始 */
export const START = 3;
/** 清晰度再省也留着这么多。手机的屏幕密，只画 0.8 倍就糊成一片，况且手机慢多半不是因为像素多 */
const FLOOR = PALM ? 1 : 0;
/** 屏幕本身只有一倍的，再高也没用 */
const real = (sharp: number) => Math.min(devicePixelRatio, sharp);
/** 从小到大排在 k 成的那个数。偶尔一帧特别久的不算 */
const high = (l: number[], k = 0.8) =>
  [...l].sort((a, b) => a - b)[Math.min(l.length - 1, (l.length * k) | 0)];

export class Quality {
  /** 每一样该是多少。自动档里是眼下这一级的数 */ dials: Dials = { ...USUAL };
  /** 这一刻真正用着什么：有几样还在慢慢变、还在等镜头动 */ now: Dials = { ...USUAL };
  onChange?: () => void;
  /** 把这一刻的画面盖在上面，慢慢化掉。底下趁机换清晰度，就看不出跳了一下。由 show.ts 接上 */ veil?: () => void;
  /** 自动档在第几级：0 最省，LADDER.length - 1 最细 */ level = PLAIN;
  private after: After;
  private picked: Mode | undefined = "auto";
  private goalFps: Target = 60;
  /** 有几样在等镜头动，和等了多少秒 */ private due = false;
  private waited = 0;
  /** 清晰度至少留着多少：试过降了也不见快的，就不白糊着 */ private least = FLOOR;
  /** 开始往下降之前有多清楚 */ private before?: number;
  /** 正试着把清晰度还回去：还之前画一帧要多久 */ private trial?: { mean: number; least: number };
  /** 这处景试过了 */ private tried = false;
  /** 有几样还没变到位 */ private live = false;
  private glow = 1;
  /** 这一段里：几帧、几帧晚了、一共多久、脚本和显卡各花多久 */
  private seen = 0;
  private late = 0;
  private sum = 0;
  private script: number[] = [];
  private card: number[] = [];
  /** 上一段是不是也晚了一点点 */ private wary = false;
  /** 安稳了多少秒 */ private calm = 0;
  /** 试过撑不住的最低那一级，和什么时候可以再试 */ private lid = { level: Infinity, until: 0, wait: AGAIN };
  /** 上次往上加是什么时候 */ private rose = -1e9;
  /** 上次换景是什么时候 */ private changed = -1e9;
  private deaf?: () => void;
  constructor(private parts: Parts) {
    this.after = parts.stage.after;
    parts.stage.movers.push((dt) => this.step(dt));
    this.forget();
    this.aim(true);
  }
  /** 是哪一档。自己调过的是空的 */
  get mode() {
    return this.picked;
  }
  /** 换一档 */
  pick(mode: Mode) {
    this.picked = mode;
    if (mode !== "auto") this.dials = { ...PRESETS.find((p) => p.id === mode)!.dials };
    this.forget();
    this.aim(true);
  }
  /** 自动档盯着多少帧 */
  get target() {
    return this.goalFps;
  }
  set target(fps: Target) {
    if (fps === this.goalFps) return;
    this.goalFps = fps;
    this.forget();
    let k: number = BEST[fps];
    /* 刚才花多少心里有数，就一步到位，不用先卡几秒、再等几秒 */
    if (this.load) while (k && this.load * this.ratio(k) > (1000 / fps) * ROOM) k--;
    else k = Math.min(k, this.level);
    this.level = k;
    if (this.picked === "auto") this.aim(true);
  }
  /** 只改几样，别的照眼前的样子不动。改成和眼前一样的不算改 */
  set(change: Partial<Dials>) {
    if ((Object.keys(change) as (keyof Dials)[]).every((k) => change[k] === this.dials[k])) return;
    this.dials = { ...this.dials, ...change };
    this.picked = PRESETS.find((p) =>
      (Object.keys(p.dials) as (keyof Dials)[]).every((k) => p.dials[k] === this.dials[k]),
    )?.id;
    this.forget();
    this.aim(true);
  }
  /** 上次关掉的时候停在第几级，这次从那里开始：不用每回打开都先卡一会儿 */
  resume(level: number) {
    this.level = Math.max(START, Math.min(BEST[this.goalFps], Math.round(level) || 0));
    if (this.picked === "auto") this.aim(true);
  }
  /** 自动档这一刻比平常省了哪几样 */
  get trimmed(): Knob[] {
    if (this.picked !== "auto") return [];
    return KNOBS.filter(({ key }) => {
      const a = +this.now[key],
        b = +USUAL[key];
      /* 隔几帧那两样是越大越省；限帧不算降画质 */
      return key !== "fps" && (key === "sway" || key === "ripple" ? a > b : a < b);
    });
  }
  /** 换了一处景。lighter：从大草坡回到了小块，轻松多了 */
  fresh(lighter = false) {
    this.forget();
    this.load = undefined;
    this.changed = performance.now();
    this.least = FLOOR;
    this.before = this.trial = undefined;
    this.tried = false;
    if (this.picked !== "auto" || !lighter || this.level >= PLAIN) return;
    this.level = PLAIN;
    this.aim(false);
  }
  /**
   * 要换去重的地方了：轻的场景里升得比平常细，先退回平常那一级，不等卡了再退。
   */
  brace() {
    if (this.picked !== "auto" || this.level <= PLAIN) return;
    this.level = PLAIN;
    this.load = undefined;
    this.aim(false);
  }
  /** 正拖着滑块：每一帧都在重算东西，慢不慢不算数 */
  skip() {
    this.clear();
  }
  /** 镜头动了：等着换的趁现在换 */
  moved() {
    if (this.due) this.swap();
  }
  /** 以前量到的都不算了，从头看。只有自动档才要看显卡花多久 */
  private forget() {
    this.deaf?.();
    this.deaf =
      this.picked === "auto" ? this.parts.stage.gpu.listen(ASK, (ms) => this.card.push(ms)) : undefined;
    this.clear();
    this.calm = 0;
    this.wary = false;
    this.lid = { level: Infinity, until: 0, wait: AGAIN };
  }
  private clear() {
    this.seen = this.late = this.sum = 0;
    this.script = [];
    this.card = [];
  }

  /* ---------- 自动 ---------- */
  /** 第 k 级要花眼下的几倍 */
  private ratio(k: number) {
    return LADDER[k].cost / LADDER[this.level].cost;
  }
  /** 眼下画一帧，显卡大约花多少毫秒。不知道就是空的 */
  private load?: number;
  /** 每一帧叫一次。gap 是和上一帧隔了多少秒 */
  watch(gap: number) {
    const { stage } = this.parts;
    if (this.picked !== "auto" || document.hidden) return;
    /* 没事可做才歇着的、切走又回来的，不算慢 */
    if (!stage.flowing || gap <= 0 || gap > 0.3) return;
    if (this.due) {
      this.waited += gap;
      if (this.waited > (real(this.dials.sharp) > real(this.now.sharp) ? LINGER : HOLD)) this.swap(true);
    }
    if (performance.now() - this.changed < SWAP) return this.clear();
    const should = 1 / this.goalFps;
    this.seen++;
    this.sum += gap;
    this.script.push(stage.spent);
    if (gap > should * 1.3) this.late++;
    const share = this.late / this.seen,
      dire = this.sum > LOOK / 2 && this.seen > 9 && share > 0.8;
    if (!dire && (this.sum < LOOK || this.seen < 12)) return;
    const mean = (this.sum / this.seen) * 1000,
      most = should * 1000,
      script = high(this.script),
      /* 排不过来的时候前后两帧叠着，会多报：最多当它占满了 */
      card = this.card.length > 2 ? Math.min(high(this.card), Math.max(mean, most)) : undefined;
    this.load = card;
    const spell = this.sum;
    this.clear();
    if (this.doubt(mean)) return;
    if (share > LATISH) {
      this.calm = 0;
      /* 脚本和显卡都闲着还是慢，那是浏览器在限（省电模式）、或者别的程序占着：糊了也不会快，不动 */
      const busy = card === undefined ? 1 : Math.max(card, script) / most,
        far = share > LATE;
      if (busy < (far ? 0.6 : 0.9)) return;
      if (!far && !this.wary) {
        this.wary = true;
        return;
      }
      this.before ??= real(this.now.sharp);
      return this.lower((most * 0.9) / Math.max(mean, most * 1.02));
    }
    this.wary = false;
    this.calm = share < 0.05 ? this.calm + spell : 0;
    this.raise(most, script, card);
  }
  /**
   * 清晰度是不是白降了。降的时候好几样一起降，分不出是谁的功劳，所以等都换好、稳住了，单把清晰度还回去试一回：
   * 没变慢，慢的就不是像素（面多、影子多，或者脚本慢），留着；变慢了再放下。一处景只试一回。返回这一段还算不算数
   */
  private doubt(mean: number) {
    if (this.due || this.live) return false;
    const { trial, before } = this;
    if (trial) {
      this.trial = undefined;
      if (mean <= trial.mean * 1.07) return false;
      this.least = trial.least;
      this.aim(false);
      return true;
    }
    if (!before || this.tried || (real(this.now.sharp) / before) ** 2 > 0.7) return false;
    this.tried = true;
    this.trial = { mean, least: this.least };
    this.least = before;
    this.aim(false);
    return true;
  }
  /** 撑不住：降到大约只花 share 倍的那一级 */
  private lower(share: number) {
    const from = this.level;
    /* 刚加上来就撑不住：这一级先别再试了 */
    if (performance.now() - this.rose < 12000) {
      const { level, wait } = this.lid,
        next = level === from ? Math.min(PATIENCE, wait * 2) : AGAIN;
      this.lid = { level: from, until: performance.now() + next, wait: next };
    }
    let k = this.below(from);
    while (k > 0 && from - k < DROP && this.ratio(k) > share) k = this.below(k);
    if (k === from) return;
    this.level = k;
    this.calm = 0;
    this.load = undefined;
    this.aim(false);
  }
  /** 有富余：加上去估着还撑得住，才加 */
  private raise(most: number, script: number, card?: number) {
    const at = performance.now(),
      top = Math.min(
        BEST[this.goalFps],
        this.level + (card === undefined ? 1 : RISE),
        at < this.lid.until ? this.lid.level - 1 : Infinity,
      );
    /* 上一回要加的清晰度还在等镜头动，现在花多少不算数 */
    if (this.level >= top || script > most * 0.7) return;
    if (this.due && real(this.dials.sharp) > real(this.now.sharp)) return;
    if (this.calm < (card === undefined ? BLIND : at - this.changed < 10000 ? CALM / 2 : CALM)) return;
    let k = this.level;
    for (let q = this.above(k); q > k && q <= top; q = this.above(q)) {
      if (card !== undefined && card * this.ratio(q) > most * ROOM) break;
      k = q;
    }
    if (k === this.level) return;
    this.level = k;
    this.calm = 0;
    this.load = undefined;
    this.rose = at;
    this.aim(false);
  }
  /** 往下、往上的第一个真有区别的级：小块上没有远处的草，屏幕只有一倍的调清晰度也没用 */
  private below(k: number) {
    for (let q = k - 1; q >= 0; q--) if (this.differs(q, k)) return q;
    return k;
  }
  private above(k: number) {
    for (let q = k + 1; q < LADDER.length; q++) if (this.differs(q, k)) return q;
    return k;
  }
  private differs(p: number, q: number) {
    const { things, meadow } = this.parts,
      a = LADDER[p].dials,
      b = LADDER[q].dials;
    return (
      real(a.sharp) !== real(b.sharp) ||
      (things.any && a.things !== b.things) ||
      (meadow.wide > 0 && (a.grass !== b.grass || a.blades !== b.blades))
    );
  }

  /* ---------- 换过去 ---------- */
  /** now 是当场换；不然慢慢变，换的那一下看得出来的等镜头动起来 */
  private aim(now: boolean) {
    if (this.picked === "auto") {
      const { dials } = LADDER[this.level];
      this.dials = { ...dials, sharp: Math.max(dials.sharp, this.least), fps: this.goalFps };
    }
    if (now) {
      this.due = this.live = false;
      this.glow = +this.dials.glow;
      this.now = { ...this.dials };
    } else {
      const was = this.now;
      this.now = { ...this.dials };
      for (const k of [...EASED, ...HELD]) this.now[k] = was[k];
      this.due = HELD.some((k) => this.now[k] !== this.dials[k]);
      this.waited = 0;
      this.live = true;
    }
    this.write();
    this.onChange?.();
  }
  private swap(veil = false) {
    if (veil && real(this.dials.sharp) !== real(this.now.sharp)) this.veil?.();
    /* 清楚了才知道撑不撑得住：从这一刻起算 */
    if (this.dials.sharp > this.now.sharp) {
      this.rose = performance.now();
      this.calm = 0;
    }
    this.clear();
    for (const k of HELD) this.now[k] = this.dials[k];
    this.due = false;
    this.write();
  }
  /** 往该有的样子挪一步。返回还要不要接着挪 */
  private step(dt: number) {
    if (!this.live) return false;
    this.live = false;
    for (const k of EASED) {
      const to = this.dials[k],
        gap = to - this.now[k],
        most = (dt / EASE) * (k === "close" ? 4 : 0.6);
      this.now[k] = Math.abs(gap) <= most ? to : this.now[k] + Math.sign(gap) * most;
      this.live ||= this.now[k] !== to;
    }
    const lit = +this.dials.glow;
    this.glow += Math.max(-dt / EASE, Math.min(dt / EASE, lit - this.glow));
    this.live ||= this.glow !== lit;
    this.write();
    return this.live;
  }
  /** 把这一刻的数交给各处。只在变的时候叫 */
  private write() {
    const { stage, things, meadow, cast, mirror, lamplight, grain, stars } = this.parts,
      d = this.now;
    stage.sharp = d.sharp;
    stage.fps = d.fps;
    this.after.smooth = d.smooth;
    this.after.allowed = this.glow;
    meadow.thick = d.grass;
    meadow.fine = d.blades;
    meadow.close = [d.close, d.close * 1.35 + 0.55];
    /* 换一次就要把全场看一遍谁该换粗，慢慢变过去的时候一小格一小格地走 */
    things.frugal = 1 / (this.live ? Math.round(d.things * 20) / 20 : d.things);
    grain.value = d.grain;
    cast.px = d.shadow;
    cast.pace = d.sway;
    if (mirror) {
      mirror.sharp = d.mirror;
      mirror.pace = d.ripple;
    }
    lamplight.most = d.lamps;
    stars.rich = d.stars;
    stage.requestRender();
  }
}
