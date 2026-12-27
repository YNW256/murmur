import * as T from "three";
import { shared } from "../material/shared";
import { calm } from "../motion/tween";
import type { GrassSet, WeatherSet } from "../params";
import type { Stage } from "../stage";
import type { Things } from "../things/things";
import { Bow } from "./bow";
import { Fall, type FallBox } from "./fall";
import { cover, type Cloudy } from "./overcast";
import { Tops } from "./tops";

/** 最多多少滴雨、多少片雪、多少颗水珠 */
const DROPS = 3600,
  FLAKES = 5200,
  BEADS = 2200,
  /** 整个换景时，原来的雨雪这么多秒收干净 */ SWEEP = 1.3,
  KINDS = ["rain", "snow"] as const,
  clamp = (v: number) => Math.min(1, Math.max(0, v)),
  smooth = (t: number) => t * t * (3 - 2 * t),
  /** a 朝 b 走，一秒最多涨 up、落 down */
  toward = (a: number, b: number, up: number, down: number) =>
    b > a ? Math.min(b, a + up) : Math.max(b, a - down);

/** 雨雪的颜色随时辰变：[几点, 雨, 雪]。白天偏白偏青，黄昏偏暖，夜里偏蓝 */
const INKS: [number, string, string][] = [
  [0, "#98b2e8", "#b4c6f0"],
  [4.6, "#a0b6e8", "#bccbef"],
  [6.2, "#fbeadb", "#fff3e6"],
  [8.6, "#f4faf6", "#ffffff"],
  [15, "#f4fafa", "#ffffff"],
  [17.4, "#fff0da", "#fff6e8"],
  [18.4, "#fbdccb", "#fdeadf"],
  [19.4, "#b9c3ee", "#cfd7f6"],
  [21, "#98b2e8", "#b4c6f0"],
  [24, "#98b2e8", "#b4c6f0"],
];
const inkAt = (h: number, i: 1 | 2) => {
  let k = 1;
  while (INKS[k][0] < h) k++;
  const a = INKS[k - 1],
    b = INKS[k];
  return new T.Color(a[i]).lerp(new T.Color(b[i]), (h - a[0]) / (b[0] - a[0]));
};

export type WeatherNow = {
  wide: boolean;
  hour: number;
  /** 天黑了几成 */ night: number;
  /** 太阳的颜色比正午偏了多少 */ sun: T.Color;
  grass: GrassSet;
  /** 吹到几成：关着风就是 0 */ blowing: number;
  /** 地上积了几成雪 */ white: number;
  /** 镜头看着哪、多远 */ spot: { x: number; z: number; dist: number };
  water: boolean;
};

/**
 * 天气。滑块说要下多大（set），这里慢慢下起来、慢慢停：
 *   level  现在下多大；cloudy 天阴了几成（光和天空照它变，见 overcast.ts）
 *   wet    地上湿了几成，雨停以后慢慢干；bead 叶尖上还挂着几成水珠
 * 白天的雨停了，天边出一道彩虹（bow.ts）。
 * 全都落定以后什么都不画，页面能停下来，画面和没下过一样。
 */
export class Weather {
  readonly level = { rain: 0, snow: 0 };
  readonly cloudy: Cloudy = { rain: 0, snow: 0 };
  private s: Pick<WeatherSet, "rain" | "snow" | "streak" | "flake" | "wet" | "bow"> = {
    rain: 0,
    snow: 0,
    streak: 0.5,
    flake: 0.5,
    wet: 0,
    bow: 0,
  };
  private wet = 0;
  private bead = 0;
  /** 攒了几秒像样的雨，够久才有彩虹 */ private soaked = 0;
  /** 半空里还有，再过几秒才落完 */ private airborne = { rain: 0, snow: 0 };
  /** 整个换了一处景，新的里不下：半空里的、地上湿的都赶快收掉，不等它自己落完、晾干 */
  private sweep = { rain: false, snow: false };
  /** 收得还剩几成，平时是 1 */ private left = { rain: 1, snow: 1 };
  /** 跟着换景走：不照自己的快慢来，走了几成由外面说（ride） */
  private riding?: { level: Cloudy; cloudy: Cloudy; left: Cloudy; wet: number; bead: number; k: number };
  private tops: Tops;
  private bow: Bow;
  private made?: { rain: Fall; snow: Fall; bead: Fall };
  private since = 0;
  /** 风吹到几成：开关风的时候雨丝慢慢歪过去，不是一下子 */ private breeze = 1;
  private ahead = new T.Vector2();
  constructor(
    private stage: Stage,
    things: Things,
    /** 中间那块地的颜料 */ private ground: T.IUniform<T.Texture | null>,
    private now: () => WeatherNow,
  ) {
    this.tops = new Tops(stage, things);
    this.bow = new Bow(stage);
  }
  /** 第一次下的时候才备好，平时一点不占 */
  private get falls() {
    if (this.made) return this.made;
    const { stage, tops } = this,
      make = (kind: "rain" | "snow" | "bead", many: number, cycle: number, speed: number, high: number) => {
        const f = new Fall(stage, tops, kind, many, this.ground);
        f.u.uFall.value.set(0, speed, high, cycle);
        return f;
      };
    return (this.made = {
      rain: make("rain", DROPS, 2.05, 5.2, 5.2),
      snow: make("snow", FLAKES, 10.5, 0.66, 4.4),
      bead: make("bead", BEADS, 60, 1, 1),
    });
  }
  /** 滑块变了。jump 是直接到位，不慢慢下起来；away 是整个换了一处景，不只是拉了天气的滑块 */
  set(s: WeatherSet, jump: boolean, away = false) {
    const o = this.s;
    this.riding = undefined;
    for (const k of KINDS) this.sweep[k] = !s[k] && (away || this.sweep[k]);
    if (!this.awake) this.breeze = this.now().blowing;
    this.s = { ...s };
    /* 白天、天晴着，拖一下彩虹那一条就先看一眼 */
    if (
      !jump &&
      !calm &&
      s.bow !== o.bow &&
      s.bow > 0 &&
      !s.rain &&
      !s.snow &&
      !this.level.rain &&
      !this.bow.on &&
      this.daytime
    )
      this.arch();
    if (jump || calm) this.settle();
    else if (this.awake) this.stage.requestRender();
  }
  /**
   * 整个换一处景：从眼前这一刻到 set 说的样子，雨雪、天色、地上的湿都跟着换景的进度走（k 从 0 到 1），
   * 不自己先变完，也不拖在后面。中间又动了天气的滑块，就照平常的快慢接着走
   */
  ride(k: number) {
    const { level, cloudy, left, wet, bead } = this;
    if (k <= 0 && this.awake)
      this.riding = { level: { ...level }, cloudy: { ...cloudy }, left: { ...left }, wet, bead, k };
    if (this.riding) this.riding.k = k;
  }
  /** 直接到位 */
  settle() {
    this.riding = undefined;
    const { rain, snow } = this.s;
    Object.assign(this.level, { rain, snow });
    this.wet = rain > 0 ? clamp(0.35 + rain) : 0;
    this.bead = calm ? 0 : clamp(rain * 3);
    this.soaked = 0;
    Object.assign(this.airborne, { rain: 0, snow: 0 });
    Object.assign(this.sweep, { rain: false, snow: false });
    Object.assign(this.left, { rain: 1, snow: 1 });
    this.bow.clear();
    if (!calm && (rain || snow || this.made)) for (const k of KINDS) this.falls[k].freeze(31, this.amount(k));
    this.breeze = this.now().blowing;
    this.weigh(Infinity);
    this.stage.requestRender();
  }
  /** 趁空闲先把网格和着色器备着，第一次下雨才不会顿一下。备着的时候什么都不画 */
  warm() {
    if (!calm) void this.falls;
  }
  /** 测试用：停在固定的一刻 */
  freeze(at: number) {
    this.since = at;
    if (this.made)
      for (const k of ["rain", "snow", "bead"] as const)
        this.made[k].freeze(at, k === "bead" ? 1 : this.amount(k));
  }
  /** 有多密。刚开始稀，越往上越密 */
  private amount(k: "rain" | "snow") {
    return this.level[k] ** 1.5 * 1.05;
  }
  /** 彩虹只在白天、没积雪的时候出 */
  private get daytime() {
    const { night, hour, white } = this.now();
    return night < 0.25 && hour > 5.6 && hour < 18.9 && white < 0.15;
  }
  private arch() {
    this.bow.rise(this.now().wide, this.stage.sun.position);
  }
  /** 还有什么没落定 */
  get awake() {
    const { level: l, s, airborne: a, cloudy: c } = this,
      moving = l.rain !== s.rain || l.snow !== s.snow || this.wet !== this.wetGoal;
    if (calm) return false;
    return (
      !!this.riding ||
      moving ||
      l.rain > 0 ||
      l.snow > 0 ||
      a.rain > 0 ||
      a.snow > 0 ||
      cover(c) > 0 ||
      this.bead > 0 ||
      this.bow.on
    );
  }
  private get wetGoal() {
    return this.s.rain > 0 ? clamp(0.35 + this.s.rain) : 0;
  }
  /** 往前走一步。返回还要不要接着画 */
  tick(dt: number) {
    if (!this.awake) return false;
    const { level: l, s, airborne: a, cloudy: c, sweep, left, riding: r } = this,
      /** 从换景之前的样子走到 to，走了几成 */
      mix = (from: number, to: number) => from + (to - from) * r!.k;
    this.since += dt;
    if (r) {
      for (const k of KINDS) l[k] = mix(r.level[k], s[k]);
      this.wet = mix(r.wet, this.wetGoal);
      this.bead = mix(r.bead, s.rain > 0.06 ? 1 : 0);
    } else {
      l.rain = toward(l.rain, s.rain, dt / 2.6, dt / (sweep.rain ? SWEEP : 2.4));
      l.snow = toward(l.snow, s.snow, dt / 3, dt / (sweep.snow ? SWEEP : 3));
      this.wet = toward(this.wet, this.wetGoal, dt / 4, dt / (sweep.rain ? SWEEP : l.rain > 0 ? 6 : 17));
      this.bead =
        l.rain > 0.06 && !sweep.rain
          ? toward(this.bead, 1, dt / 2.5, 0)
          : toward(this.bead, 0, 0, dt / (sweep.rain ? SWEEP : 18));
    }
    if (sweep.rain) this.soaked = 0;
    for (const k of KINDS) {
      const fall = this.falls[k];
      left[k] = r ? mix(r.left[k], +!sweep[k]) : toward(left[k], +!sweep[k], dt / 0.6, dt / SWEEP);
      a[k] = !left[k] ? 0 : l[k] > 0 ? fall.u.uFall.value.w : Math.max(0, a[k] - dt);
      if (a[k] > 0) fall.step(dt, this.amount(k), left[k]);
      else if (!l[k] && !c[k] && (k === "snow" || !(this.wet || this.bead))) sweep[k] = false;
      if (!a[k] && !sweep[k]) left[k] = 1;
    }
    if (this.bead > 0) this.falls.bead.u.uFall.value.x += dt;
    this.weigh(dt);
    if (r && r.k >= 1) this.riding = undefined;
    /* 像样地下过一阵，停了，天亮起来大半，又是白天：出彩虹 */
    if (l.rain > 0.08) this.soaked = Math.min(3, this.soaked + dt);
    if (s.rain > 0 || s.snow > 0 || sweep.rain || !this.daytime) this.bow.leave();
    if (!s.rain && !l.rain && c.rain < 0.42 && this.soaked > 0) {
      if (this.soaked > 1.2 && s.bow > 0 && !s.snow && this.daytime) this.arch();
      this.soaked = 0;
    }
    const { wide, sun, night, blowing } = this.now(),
      warm = new T.Color(1, 1, 1).lerp(sun, 0.5).multiplyScalar(1 - 0.4 * night);
    this.breeze = toward(this.breeze, blowing, dt / 1.2, dt / 1.2);
    this.bow.tick(dt, s.bow * 0.95, wide, warm);
    return true;
  }
  /** 天阴几成、地上多湿。阴得快，雨停了以后慢慢才放晴 */
  private weigh(dt: number) {
    const { level: l, cloudy: c, s, riding: r } = this,
      grey = (v: number) => smooth(clamp(v * 2.2)) * (0.72 + 0.28 * v);
    for (const k of KINDS)
      c[k] = r
        ? r.cloudy[k] + (grey(s[k]) - r.cloudy[k]) * r.k
        : toward(c[k], grey(l[k]), dt, dt / (this.sweep[k] ? SWEEP * 0.8 : 4.5));
    const w = smooth(clamp(this.wet));
    shared.uWet.value.set(w * s.wet, l.rain, this.since % 4096, Math.min(1, s.wet) * (1 - 0.25 * cover(c)));
  }
  /** 每帧画之前：活动范围跟上镜头，颜色跟上时辰 */
  frame() {
    const { made, level: l, airborne: a, stage } = this;
    if (!made) return;
    const raining = !calm && (l.rain > 0 || a.rain > 0),
      snowing = !calm && (l.snow > 0 || a.snow > 0),
      beads = !calm && this.bead > 0;
    made.rain.visible = raining;
    made.snow.visible = snowing;
    made.bead.visible = beads;
    if (!raining && !snowing && !beads) return this.tops.drop();
    const n = this.now(),
      { s } = this,
      c = stage.camera,
      e = c.position,
      dir = c.getWorldDirection(new T.Vector3()),
      flat = Math.hypot(dir.x, dir.z) || 1,
      fx = dir.x / flat,
      fz = dir.z / flat,
      D = Math.hypot(n.spot.x - e.x, n.spot.z - e.z),
      ahead = (k: number, half: number): FallBox => [e.x + fx * k, e.z + fz * k, half],
      /* 近的一层就在眼前，中间一层罩着正在看的地方，远的一层铺到天边 */
      boxes = [
        ahead(Math.min(2, D * 0.5 + 0.4), 2.3),
        ahead(Math.min(11, Math.max(3.4, D)), 5),
        ahead(Math.max(11, D), D > 26 ? D * 0.62 : 13),
      ],
      wind = (n.grass.windDirection * Math.PI) / 180,
      /* 平时的风是 0.135，阵风 2.25 */
      power = Math.min(2, n.grass.wind / 0.135) * this.breeze,
      gusty = Math.min(1, power) * Math.min(1, n.grass.windGust / 2.25),
      px = (2 * Math.tan((c.fov * Math.PI) / 360)) / stage.dots,
      reach = boxes[1];
    /* 顶的图跟着中间那层走 */
    this.ahead.set(reach[0] + fx * 4, reach[1] + fz * 4);
    this.tops.frame(this.ahead.x, this.ahead.y, n.wide);
    for (const [kind, f, lean] of [
      ["rain", made.rain, 0.1 + 0.2 * power],
      ["snow", made.snow, 0.05 + 0.42 * power],
      ["bead", made.bead, 0],
    ] as const) {
      const u = f.u;
      boxes.forEach((b, i) => u.uBox.value[i].set(b[0], b[1], b[2], 0));
      u.uLean.value.set(
        -Math.cos(wind) * lean,
        -Math.sin(wind) * lean,
        gusty * 0.85,
        n.grass.height * (kind === "bead" ? 0.92 : 0.7),
      );
      u.uWave.value.set(Math.cos(wind), Math.sin(wind), n.grass.windLength, n.grass.windSpeed * this.breeze);
      u.uEra.value.y = px;
      u.uEra.value.z = n.water ? 1 : 0;
      const ink = inkAt(n.hour, kind === "snow" ? 2 : 1);
      u.uInk.value.set(
        ink.r,
        ink.g,
        ink.b,
        kind === "rain" ? 0.82 - 0.34 * n.night : kind === "snow" ? 0.96 : 0.95,
      );
    }
    made.rain.u.uSize.value.set(0.05 + 0.2 * s.streak, 0.0052);
    made.snow.u.uSize.value.set(0.007 + 0.017 * s.flake, 0.08 + 0.06 * s.flake);
    made.bead.u.uSize.value.set(0.0062, this.bead);
  }
}
