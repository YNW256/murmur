import * as T from "three";
import { defaults, type DaySet, type LightSet, type LookSet } from "../params";
import { shared } from "../material/shared";
import type { Stage } from "../stage";
import {
  airAt,
  type Air,
  blueAt,
  col,
  dewAt,
  lerp,
  looks,
  mistAt,
  nearTurn,
  noonSun,
  shadesAt,
  wayAt,
  type Who,
  whoAt,
  soft,
  MOON_ASIDE,
} from "./day";
import { afterAt, archAt, cloudSun, moonUp, sunUp } from "./setting";
import { cloudsAt } from "./cloud-day";
import { Clouds } from "./clouds";
import { buildDome } from "./dome";
import { Stars } from "./stars";
import { CLEAR, cover, greySky, softSun, type Cloudy } from "../weather/overcast";

const ONE = new T.Vector3(1, 1, 1),
  /** 太阳落到零、月亮从零升起来，最快也要这么多毫秒：时辰走得再急，也不会一下子换过去 */ SET = 340,
  RISE = 480;
/** 时辰和味道：算出这一刻的光、天空、雾和调色 */
export class Mood {
  air = airAt(12, 50);
  private day: DaySet = { ...defaults.day };
  /** 雾和云已经飘了多远 */
  private went = 0;
  /** 云飘了多久；往哪边：和地上的云影一致，1 是从屋前看过去往右 */ private sailed = 0;
  private along = 1;
  /** 整个画面一步到位，云也不慢慢散 */ private snap = true;
  /** 正在拍照：缺什么当场备好 */ private posed = false;
  /** 小块背后的云出来了几成：它不赶开场，编好了再慢慢浮出来 */ private shown = 0;
  /** 上一帧是什么时候 */ private seen = Infinity;
  /** 这一刻空气有多浓 */
  private thick = 0;
  /** 天阴了几成（weather） */
  private cloudy: Cloudy = CLEAR;
  private dome = buildDome();
  private clouds = new Clouds();
  readonly stars: Stars;
  /** 这会儿照着的是谁，和它亮到几成 */
  private who: Who = "plain";
  /** 默认光掺了几成 */
  private flat = 1;
  private up = 1;
  /** 换班时，要走的那一个停在它最后的样子上，只是暗下去 */
  private last = this.air;
  constructor(private stage: Stage) {
    this.stars = new Stars(stage.camera, () => stage.requestRender());
    stage.scene.add(this.dome.mesh, this.stars.mesh, this.clouds.mesh);
    /* 云只有草坡上才有：开场不等它，闲下来先编好，铺开草坡时才不顿 */
    stage.spares.push(() => {
      this.clouds.grow();
      stage.renderer.compile(this.clouds.mesh, stage.camera, stage.scene);
    });
    /* 星星也是：趁闲着先撒好、编好，天黑下来就有 */
    stage.spares.push(() => {
      this.stars.grow();
      stage.renderer.compile(this.stars.mesh, stage.camera, stage.scene);
    });
  }
  /**
   * 换班：太阳、月亮、默认光。方向、影子、逆光都只能跟着一个走，直接换整张画面会跳一下：
   * 所以先让照着的那一个暗到零，再换成另一个，从零亮起来。返回换完了没有，没换完就要接着叫
   */
  turn(dt: number, hour: number, plain = false) {
    if (dt === Infinity) this.snap = true;
    const who = whoAt(hour, plain),
      full = plain ? 1 : nearTurn(hour),
      goal = who === this.who ? full : 0,
      gap = goal - this.up,
      step = (dt * 1000) / (gap < 0 ? SET : RISE),
      flat = +plain - this.flat,
      pace = (dt * 1000) / (SET + RISE);
    this.up += Math.max(-step, Math.min(step, gap));
    this.flat = Math.abs(flat) <= pace ? +plain : this.flat + Math.sign(flat) * pace;
    if (who !== this.who && this.up <= 0) {
      this.who = who;
      if (dt === Infinity) this.up = full;
    }
    return who === this.who && Math.abs(full - this.up) < 1e-6 && this.flat === +plain;
  }
  /** 照着的那一个亮到几成 */
  get lit() {
    return soft(this.up);
  }
  /** 换班换到哪了：这两个数一变，光就要重算一遍 */
  get phase() {
    return this.up + "," + this.flat;
  }
  /** 按时辰和味道算出这一刻的灯该怎么打。lights 是正午的数，cloudy 是天阴了几成 */
  set(lights: LightSet, day: DaySet, look: LookSet, cloudy = CLEAR): LightSet {
    this.cloudy = { ...cloudy };
    this.along = Math.max(-1, Math.min(1, 2.5 * Math.cos((lights.cloudDirection * Math.PI) / 180)));
    const lit = this.clear(lights, day, look),
      k = cover(cloudy);
    if (k <= 0) return lit;
    /* 阴天：星星、太阳月亮的光晕、逆光都淡下去 */
    shared.uSkyK.value.z *= 1 - k;
    shared.uSkyOrb.value.w *= 1 - k;
    shared.uRim.value.w *= 1 - 0.8 * k;
    /* 云盖着，天光本来就是灰的：暗部少染，朝着太阳也不亮 */
    const ink = shared.uShadeInk.value;
    ink.set(
      lerp(ink.x, 1, 0.3 * k),
      lerp(ink.y, 1, 0.3 * k),
      lerp(ink.z, 1, 0.3 * k),
      ink.w * (1 - 0.3 * k * (1 - this.air.night)),
    );
    shared.uAirSun.value.w *= 1 - 0.8 * k;
    shared.uFlush.value.w *= 1 - k;
    shared.uAfter.value.w *= 1 - 0.75 * k;
    shared.uDawnMist.value.w *= 1 - 0.8 * k;
    return softSun(lit, cloudy, this.air.night);
  }
  private clear(lights: LightSet, day: DaySet, look: LookSet): LightSet {
    const a = (this.air = airAt(day.time, lights.angle, {
        who: this.who,
        plain: soft(this.flat),
        dawn: day.dawn,
        peak: day.peak,
        punch: day.punch,
      })),
      up = this.lit,
      /* 默认光：调好的那一套原样照上去，后面加的几样全是 0 */
      noon = a.plain === 1 && up === 1,
      k = looks[look.style] ?? looks.plain,
      q = look.amount,
      tinted = (v: number[], w: T.Vector3) => new T.Vector3(...v).lerp(ONE, 1 - q).multiply(w);
    this.day = day;
    if (this.who === whoAt(day.time, day.plain)) this.last = a;
    else ({ dir: a.dir, sun: a.sun, sunC: a.sunC } = this.last);
    shared.uSunUp.value = up;

    /* 调色 */
    const on = !noon || (look.style !== "plain" && q > 0.001) || day.cool > 0,
      dark = tinted(k.dark, a.dark);
    shared.uMood.value.set(on ? (noon ? 1 : 2) : 0, lerp(1, k.sat, q) * a.sat, lerp(1, k.con, q), k.vib * q);
    shared.uMoodDark.value.set(dark.x, dark.y, dark.z, k.lift * q);
    shared.uMoodBright.value.copy(tinted(k.bright, a.bright));
    shared.uShadeCool.value = day.cool * 1.2;
    /* 暗部染色、草根阴影、空气感：正午都是 0，那一刻的画面一点不动 */
    const bare = noon ? 0 : 1;
    shared.uShadeInk.value.set(
      a.shade.r,
      a.shade.g,
      a.shade.b,
      Math.min(1, a.dye * day.shade * (1 - 0.35 * look.snow * (1 - a.night))) * bare,
    );
    /* 白天太阳照着的地方几乎不染，叶子还是绿的；月光本来就是蓝的，夜里整片都多染一点 */
    const late = a.moon ? 0.5 + 0.5 * up : 0.5 - 0.5 * up;
    shared.uShadeKeep.value.set(
      lerp(1.25, 0.55, late),
      a.keep,
      lerp(0.9, 0.6, late),
      lerp(lerp(0.2, 0.5, late), 0.34, a.dawn),
    );
    /* 滑块往下，照这一刻该有的往回收；往上，再加一点。夜里本来是 0，也还加得上去 */
    shared.uRoots.value =
      Math.min(1, a.root * Math.min(1, day.root) + Math.max(0, day.root - 1) * 0.6) * bare;
    this.thick = a.thick * day.air * bare;
    shared.uAir.value.set(a.air.r, a.air.g, a.air.b, 0);
    shared.uAirSun.value.set(a.glow.r, a.glow.g, a.glow.b, Math.min(1, a.shine * day.air) * up);

    /* 太阳有多低：早晚的光晕、逆光都看它 */
    const el = Math.asin(a.dir.y),
      low = noon || a.moon ? 0 : Math.max(0, 1 - el / 0.62) * up;
    shared.uSkySun.value.copy(a.dir);
    /* 是不是夜里：换班时从 0 慢慢到 1，正换的那一刻是一半 */
    shared.uSkyK.value.set(
      shared.uSkyK.value.x,
      low,
      /* 滑块平常是 0.7，那时候是 1。天黑到能看见几颗另外算，见 stars.ts */
      (day.stars / 0.7) * (1 - a.plain),
      a.moon ? 0.5 + 0.5 * up : 0.5 - 0.5 * up,
    );
    /* 天上看得见的太阳、月亮压得比真正照下来的低，抬头不多就看得到；早晚真的从地平线升起、落下去，见 setting.ts */
    const way = Math.atan2(a.dir.z, a.dir.x) - (a.moon ? (MOON_ASIDE * Math.PI) / 180 : 0),
      seen = ((a.moon ? moonUp(a.hour) : sunUp(a.hour, ((el * 180) / Math.PI) * 0.3 + 0.23)) * Math.PI) / 180,
      show = a.moon ? Math.min(1, a.sun * 5) * 0.55 * up : low,
      put = (v: T.Vector4, way: number, up: number, w: number) =>
        v.set(Math.cos(way) * Math.cos(up), Math.sin(up), Math.sin(way) * Math.cos(up), w);
    put(shared.uSkyOrb.value, way, seen, show);
    /* 余晖。云先由落下去的太阳从下面照着，余晖散了才轮到月亮 */
    const { k: left, low: ember, high: rose } = afterAt(a.hour),
      byMoon = !cloudSun(a.hour),
      from = (wayAt(a.hour, false) * Math.PI) / 180;
    shared.uAfter.value.set(ember.r, ember.g, ember.b, left * (1 - a.plain));
    shared.uAfterHigh.value.set(rose.r, rose.g, rose.b);
    shared.uAfterWay.value.set(Math.cos(from), Math.sin(from), shared.uAfterWay.value.z);
    this.clouds.by(byMoon, ember);
    put(
      this.clouds.beam,
      byMoon ? (wayAt(a.hour, true) * Math.PI) / 180 : from,
      ((byMoon ? moonUp(a.hour) : sunUp(a.hour, seen * (180 / Math.PI))) * Math.PI) / 180,
      (1 - a.plain) * (byMoon ? 1 : Math.min(1, Math.max(0, 1 - el / 0.62) * 2 + left * 2)),
    );
    const sun = noonSun().multiply(a.sunC);
    shared.uSkyOrbInk.value.set(Math.min(1, sun.r), Math.min(1, sun.g), Math.min(1, sun.b));
    shared.uRim.value.set(
      Math.min(1.2, sun.r),
      Math.min(1.2, sun.g),
      Math.min(1.2, sun.b),
      day.rim * (a.moon ? 0.5 * a.night * up : low ** 1.3 * 2.4),
    );
    shared.uSunWay.value.set(Math.cos(way), Math.sin(way));
    this.early(a, day, up);
    const usual = shadesAt(12, 0),
      [solid, leaf] = shadesAt(a.hour, a.dawn).map((t, i) => t.map((v, k) => lerp(v, usual[i][k], a.plain)));
    shared.uThingShade.value.fromArray(solid);
    shared.uLeafShade.value.fromArray(leaf);
    shared.uMistSun.value.copy(a.dir).y *= 0.3;
    if (noon) return { ...lights };

    /* 灯：颜色按“比正午偏了多少”去乘，超过 1 的部分折成亮度 */
    const tint = (h: string, by: T.Color) => {
        const o = col(h).multiply(by),
          gain = Math.max(o.r, o.g, o.b, 1);
        return { hex: "#" + o.multiplyScalar(1 / gain).getHexString(), gain };
      },
      S = tint(lights.sunColor, a.sunC),
      Y = tint(lights.skyColor, a.skyC);
    return {
      ...lights,
      /* 草叶自己的影子也跟着太阳变利落 */ softness: lights.softness * 0.5625 ** (day.firm * a.high),
      sun: lights.sun * a.sun * S.gain * up * (a.moon ? day.moon : 1),
      sunColor: S.hex,
      /* 换班时少了一盏灯，天光补上一点：看着是影子化开、再从另一边聚起来，不会黑一下 */
      ambient: lights.ambient * a.amb * Y.gain * (1 + 0.28 * (1 - up)),
      skyColor: Y.hex,
      bounceColor: tint(lights.bounceColor, a.bounce).hex,
      shadow: Math.min(1, lights.shadow * a.shadow),
      exposure: lights.exposure * a.expo,
    };
  }
  /** 只在清晨才有的几样，见 dawn.ts。别的时辰全是 0 */
  private early(a: Air, day: DaySet, up: number) {
    const w = a.moon ? 0 : a.dawn * up;
    shared.uDawnWay.value.copy(shared.uSunWay.value).multiplyScalar(Math.sqrt(0.9 * w));
    shared.uDawnMist.value.set(a.mist.r, a.mist.g, a.mist.b, a.dawn * day.flush);
    shared.uFlush.value.set(a.flush.r, a.flush.g, a.flush.b, w * day.flush * a.blaze);
  }
  /** 太阳（或月亮）在哪边。正午用调好的位置 */
  aim(angle: number) {
    const a = (angle * Math.PI) / 180;
    if (this.who === "plain") this.stage.aimSun(new T.Vector3(-Math.cos(a) * 5, Math.sin(a) * 5, 2));
    else this.stage.aimSun(this.air.dir.clone().multiplyScalar(6.2));
    /* 压倒的草，顺着光的亮、背着光的暗 */
    const { x, z } = this.stage.sun.position;
    shared.uTouchSun.value.set(x, z).normalize().multiplyScalar(this.lit);
  }
  /** 雾和云往前飘一步 */
  drift(dt: number) {
    this.went += dt * this.day.mistGo;
  }
  /** 测试用：雾和云停在固定的位置 */
  freeze(at: number) {
    this.went = this.sailed = at;
    this.shown = 1;
    this.snap = this.posed = true;
    this.seen = Infinity;
  }
  /** 每帧画之前。wide 是大草地铺开了多少，far 是它有多大，back 是镜头退了多远，low 是洼地有多低，blowing 是有没有风 */
  frame(time: number, wide: number, far: number, back: number, low: number, blowing = true) {
    const c = this.stage.camera,
      a = this.air,
      D = this.day,
      n = a.night,
      pitch = Math.asin(Math.max(-1, Math.min(1, -c.matrixWorld.elements[9]))),
      { uBack } = this.dome.u,
      grey = cover(this.cloudy);
    /* 天从上到下的渐变是照着整个窗口铺的，画布只露一块时，取它该有的那一段 */
    const { slot } = this.stage;
    shared.uSkySpan.value = 0.46 * slot.share;
    shared.uSkyK.value.x = pitch * 0.16 + 0.06 + 0.46 * slot.mid;
    shared.uSkyRes.value.set(this.stage.canvas.width, this.stage.canvas.height);
    uBack.value.copy(c.matrixWorld).multiply(c.projectionMatrixInverse);
    /* 云有风才走：草坡上一直在飘，小块背后的只跟着别的一起动，不为它多画一帧 */
    const step = Math.min(0.05, Math.max(0, time - this.seen));
    if (blowing || wide > 0.001) this.sailed += step * D.mistGo * this.along;
    this.seen = time;
    this.dome.mesh.visible = a.plain < 1 || wide > 0.001 || grey > 0;

    /* 远处化进天里。镜头退得越远，雾也跟着退，俯看整片时才不会一片白 */
    const b = Math.max(0, back - 7);
    /* 空气只有草坡上看得出来。小块前后才差两三米，关掉，每片草叶少算一步 */
    shared.uAir.value.w = this.thick * wide;
    shared.uAirFrom.value = back * 0.72;
    shared.uSkyWide.value = wide;
    shared.uMistFrom.value = back * 0.62;
    /* 贴着草的薄雾才一拃厚：平着看，视线在里头走很长一段，白茫茫一层；低头看、凑近看只穿过去一下，几乎看不见 */
    const { smoothstep } = T.MathUtils,
      along = (1 - 0.88 * smoothstep(c.matrixWorld.elements[9], 0.3, 0.72)) * smoothstep(back, 0.7, 2.4);
    shared.uLow.value.set(a.dawn * D.low * (1 - wide) * 0.6 * along, 0.15, back * 0.86, this.went * 0.02);
    shared.uHaze.value.set(
      far * (1.05 - D.haze) + b,
      far * (2.3 - D.haze * 1.15) + b * 1.3,
      far * Math.max(0.3, wide),
      wide > 0.001 ? 1 : 0,
    );

    this.stars.frame({
      hour: a.hour,
      bright: shared.uSkyK.value.z,
      time,
      step,
      snap: this.snap,
      posed: this.posed,
      camera: c,
      ready: () => this.stage.brewed(this.stars.mesh),
    });

    /* 小块的白天是一张米色的纸；铺成大草地，头顶才变成蓝天 */
    const blue = this.at(blueAt) * wide * (1 - 0.85 * a.dawn),
      put = (v: T.Vector3, x: T.Color, y: string, high: string) => {
        let q = blue > 0 ? x.clone().lerp(col(y).lerp(col(high), a.noon), blue) : x;
        if (grey > 0) q = greySky(q.clone(), this.cloudy, n, shared.uSkyK.value.y);
        return v.set(q.r, q.g, q.b);
      },
      top = put(shared.uSkyTop.value, a.top, "#8fcbe3", "#72bff0"),
      mid = put(shared.uSkyMid.value, a.mid, "#c3e6ea", "#b4e0f4"),
      down = put(shared.uSkyLow.value, a.low, "#f0f5e2", "#e6f5f4"),
      glow = a.glow;
    shared.uSkyGlow.value.set(glow.r, glow.g, glow.b);
    /* 小块背后只有淡淡几朵。默认光底下是一张空白的纸，不画 */
    const spare = (1 - a.plain) * (1 - wide);
    if (spare <= 0) this.shown = 1;
    else if (this.shown < 1 && this.stage.brewed(this.clouds.mesh))
      this.shown = Math.min(1, this.shown + step / 1.6);
    this.clouds.frame(
      cloudsAt(lerp(a.hour, 12, a.plain), this.cloudy, n, shared.uSkyK.value.y),
      D.puffs * (wide + 0.7 * spare),
      D.puffSize,
      D.puffRim,
      this.sailed,
      wide + 0.55 * spare * soft(this.shown),
      this.snap ? Infinity : step,
      a.hour,
    );
    this.snap = this.posed = false;

    /* 贴地的雾：颜色取自天空，傍晚偏上半边，夜里压暗。过了半夜慢慢换回来，不在零点那一下跳 */
    const late =
      (a.hour > 18 ? Math.min(1, (a.hour - 18) / 1.2) : Math.max(0, 1 - a.hour)) *
      (1 - 0.2 * n) *
      (1 - a.plain);
    shared.uMist.value.set(D.mist * this.at(mistAt) * (1 + 0.7 * a.dawn) * wide * 0.2, D.mistHigh, low, 1);
    shared.uMistGo.value.set(this.went * 0.0062, this.went * 0.0021, shared.uSkyK.value.y * 0.55, 1.1 * n);
    shared.uMistInk.value
      .copy(down)
      .multiplyScalar(0.6)
      .addScaledVector(mid, 0.4)
      .lerp(new T.Vector3(top.x * 1.5 + 0.03, top.y * 1.5 + 0.04, top.z * 1.4 + 0.05), late * 0.75)
      .lerp(new T.Vector3(1, 0.985, 0.95), 0.42 * (1 - n) * (1 - 0.7 * late))
      .multiplyScalar(1 - n * 0.2);
    /* 霞光聚拢。阴天收起来；小块背后只轻轻聚一点 */
    const arch = archAt(a.hour),
      gather = arch.w * D.gather * (1 - a.plain) * (1 - 0.8 * grey) * lerp(0.4, 1, wide),
      /* 从高处往下看，草坡的边在天边下面：拱坐在看得见的那条边上 */
      sunk = (wide * Math.max(0, c.position.y)) / Math.hypot(far, c.position.y);
    shared.uAfterWay.value.z = sunk;
    shared.uArch.value.set(
      1 / arch.wide,
      1 / arch.high,
      Math.max(0, Math.sin((sunUp(a.hour, 6) * Math.PI) / 180)) * 0.7 + sunk,
      gather,
    );
    if (gather > 0)
      arch.ink().forEach((q, i) => {
        if (grey > 0) greySky(q, this.cloudy, n, shared.uSkyK.value.y);
        shared.uArchInk.value[i].set(q.r, q.g, q.b);
      });
    /* 小块才两三米见方，各处朝着太阳的程度差不多，薄雾整片用一个颜色 */
    const { elements: m } = c.matrixWorld,
      { x: wx, y: wz } = shared.uSunWay.value,
      warm = Math.min(1, Math.max(0, 0.5 - 0.6 * (m[8] * wx + m[10] * wz)));
    shared.uLowInk.value.copy(shared.uMistInk.value).lerp(new T.Vector3(a.mist.r, a.mist.g, a.mist.b), warm);
    /* 太阳还没出来，雾只有天光照着：偏蓝，也不会比草亮多少。出了太阳才透亮、才暖 */
    const up = smoothstep(a.hour, 5, 5.9);
    if (up < 1) {
      shared.uLowInk.value.lerp(new T.Vector3(a.air.r, a.air.g, a.air.b).multiplyScalar(0.62), 1 - up);
      shared.uLow.value.x *= 0.6 + 0.4 * up;
    }
  }
  /** 有东西在自己动（雾、云、星星），要一直画下去 */
  awake(wide: number) {
    const D = this.day;
    return (
      (wide > 0.001 && D.mistGo > 0 && (D.mist * mistAt(this.air.hour) > 0.02 || D.puffs > 0.01)) ||
      (this.shown > 0 && this.shown < 1) ||
      this.clouds.busy ||
      this.stars.busy
    );
  }
  /** 按钟点查的数，开着默认光就是 12 点的 */
  private at(f: (h: number) => number) {
    return lerp(f(this.air.hour), f(12), this.air.plain);
  }
  /** 露珠有多少 */
  get dew() {
    return this.at(dewAt) * this.day.dew * (1 + 0.8 * this.air.dawn);
  }
}
