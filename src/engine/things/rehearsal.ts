import * as T from "three";
import { lump, type V3 } from "../kit/clay";
import { glassMaterials } from "../material/glass";
import { createBacking, createSide } from "../material/earth";
import { createLeaf } from "../material/leaf";
import { alive, asPlaced, isPlaced, setPlaced, type Slim } from "../material/surface";
import { roadPaint } from "../material/road-paint";
import { LIFT, roofMaterial, thingMaterials } from "../material/things";
import { brewGaps } from "../sky/gaps";
import type { Program, Stage } from "../stage";
import { LAYOUTS, Seated } from "./crowd";

/** 同时编几份：闲着备的时候少编几份，别和台上抢；等着用的时候多编 */
const FEW = 4,
  MANY = 8,
  /** 闲着的时候隔多久做一样，等着用的时候隔多久，毫秒 */ LEISURE = 40,
  RUSH = 4,
  /** 等了这么久还没齐，就不等了：照平常那样上台，该停就停 */ PATIENCE = 15000;
/** 摆件身上除了硬的、软的，还有哪几种料，见 rack.ts 的 Dress。先后和 samples 里的一一对应 */
const WEARS = ["wheel", "cloth", "sail", "lawn", "paint", "room", "clear"] as const;
export type Wear = (typeof WEARS)[number];
/** 要用到什么：摆东西，铺开草坡，放水，还有哪几样零碎 */
export type Need = { things?: boolean; wide?: boolean; water?: boolean; bits?: Iterable<Bit> };
/** 零碎：herb 脚边的小草，air 花瓣、萤火虫、云、星星，smoke 炊烟，pond 水面、水底和水里的，和摆件身上的几种料 */
export type Bit = Wear | "herb" | "air" | "smoke" | "pond";
/** 一回要画过的一组。草坡上的草，场上摆没摆东西是两种 */
type Round = "things" | "wide" | "wide placed" | "water" | Bit;
/** 台上藏着的零碎里，哪一组要先画哪几种 */
const HIDDEN: Partial<Record<Round, RegExp>> = {
    pond: /^(pool|life-(fish|ring))/,
    herb: /^leaf-herb$/,
    air: /^(life-(bits|sparks)|clouds|stars)$/,
    smoke: /^life-smoke$/,
  },
  /** 瀑布、浪花用到的不多，放水的时候先不备 */ RARE = /^pool-(fall|puffs|spikes)$/,
  /**
   * 头一回来，趁窗还关着先备齐的：引导页前几页、和摆东西一定用得到的。
   * 水、布、转轮只有几处用，等点到那一处、台上静下来再备
   */
  ALL: Round[] = ["things", "wide placed", "herb", "air", "smoke", "room", "clear", "lawn", "paint"],
  /** 加载时一共大约多少步（编一份、画一样各算一步），报进度用 */ WHOLE = 62;
/** 画一样。让出来的是：画了（true），还没编好、先让别人（false） */
type Job = Generator<boolean, void>;
/** 换个样子把一件事做一遍，做完换回来 */
type Wrap = (act: () => void) => void;
/** 台上有哪几种，开着哪几个开关 */
export type Billing = {
  names: string[];
  placed: boolean;
  water: boolean;
  /** 太阳投不投影 */ shade: boolean;
};
type Parts = {
  /** 地面给水让开的那一种，先假装有水 */ water: (on: boolean) => void;
  /** 树冠漏光的那张图。返回画好了没有 */ bake: () => boolean;
  /** 草坡近处、远处的草，和给远处打光的点，各一棵。to 是画在哪张图里，不说就是屏幕上 */ tiles: () => {
    list: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>[];
    to(o: T.Object3D): T.WebGLRenderTarget | undefined;
    done(): void;
  };
  /** 不归显卡的零碎，也趁闲着做掉 */ chores: (() => void)[];
};

/**
 * 开场以后，把以后要用的着色器一份一份备好。分两道，分别对待：
 *
 *   编：交给显卡在后台编，不挡着谁。开场以后就开始，一次交一份，有人在操作、台上正忙就让开。
 *   头一回画：编好的头一回画，显卡还要当场再备一道，一份几十到四百毫秒，整个屏幕都跟着停，拆不开。
 *       只有这台电脑头一次打开这个网页才要，以后系统自己记着。所以平常不做，免得人家正看着就一顿一顿的；
 *       网页切到后台、没人看见的时候做掉，或者真要摆东西了（need）才做，一帧做一份。
 *
 * 摆东西要换掉台上所有的着色器（草、地、花都要认得影子和灯），所以备齐了才换：没齐之前东西先不上台，见 things.ts、cast.ts。
 */
export class Rehearsal {
  /** 台上这会儿闲不闲，有没有人在操作。由界面接上，见 ui.ts */ free = () => true;
  /** 台上静下来了没有：画面一动不动，停几下也看不出来。由 show.ts 接上 */ quiet = () => true;
  private todo?: Generator<void>;
  private draws?: Generator<boolean, void>;
  /** 交出去、还没编好的 */ private waiting = new Set<Program>();
  /** 数过的，剩下的就是新交出去的 */ private counted = new WeakSet<Program>();
  /** 摆东西、铺草坡一定要用的那些。没交完就是空 */ private core?: Program[];
  /** 多急：0 闲着才做，1 眼看要用了，2 正等着用 */ private haste = 0;
  /** 都交出去了、都编好了 */ private spent = false;
  /** 哪几组都画过一回了 */ private ready = new Set<Round>();
  /** 等着画的几组 */ private asked: Round[] = [];
  /** 正等着显卡画完一样 */ private busy = false;
  private greeted = false;
  private calls: (() => void)[] = [];
  /** 从什么时候开始等的 */ private since = 0;
  private timer = 0;
  /** 编好几份、画过几样：报进度用 */ private made = 0;
  /**
   * 画一样快不快。系统还记着上次备好的（平常再打开都是），一样只要一两毫秒，趁闲着全画过，谁也看不出来；
   * 不记得了（头一回来、换了新版），一样要停几十到几百毫秒，那就等用到再说。还没画过不知道
   */
  private swift?: boolean;
  /** 正在加载，画面还没露出来：不用等下一帧，也不怕停 */ private behind = false;
  /** 加载时要编的都交出去了，剩下的等露面以后 */ private parked = false;
  /** 又往前走了一步，走到几成 */ private tell?: (k: number) => void;
  constructor(
    private stage: Stage,
    private parts: Parts,
  ) {
    document.addEventListener("visibilitychange", () => this.todo && this.soon());
  }
  /** 台上这会儿看得见的都是哪几种，下次开场照着先备 */
  billing(): Billing {
    const names = new Set<string>(),
      { scene, sun } = this.stage;
    for (const x of kinds(scene, true)) {
      if (matOf(x)!.name) names.add(matOf(x)!.name);
      const dark = x.customDepthMaterial?.name;
      /* 摆件投不投影子由另一套管，挂着就算 */
      if (dark && (x.castShadow || !dark.startsWith("leaf-"))) names.add(dark);
    }
    /* 草坡上远处的草换成省着打光的那一种以前，头一帧画的是这一种 */
    if (names.has("leaf-tile-far")) names.add("leaf-tile");
    /* 草坡铺开着的时候，小块的边沿收着 */
    for (const n of names.has("meadow-floor") ? ["leaf-edge", "side", "backing"] : ["clouds"])
      names.delete(n);
    const ground = kinds(scene).find((x) => matOf(x)!.name === "plot-ground");
    return {
      names: [...names],
      placed: isPlaced(),
      water: !!(matOf(ground!) as T.ShaderMaterial).defines.POOLS,
      shade: sun.castShadow,
    };
  }
  /**
   * 开场抢跑：摆景要算好一会儿（慢的手机上好几秒），那时显卡是闲着的。头一帧要用的着色器，摆景之前就先交出去，两边同时干。
   * 要哪些，照上次离开时台上有的来（billing）。这会儿草和东西都还没造出来，用替身去要；替身和真的得一字不差，
   * 差一个开关就白编一份，见 tests/ahead.mjs。返回一个收场的：头一帧画出来以后叫，替身就不要了
   */
  ahead({ names, placed, water, shade }: Billing, shadowFilter: number) {
    const { stage } = this,
      { scene, renderer: r, camera } = stage,
      has = new Set(names),
      still = { top: 1, amplitude: 0, direction: 0, length: 1, width: 1, gust: 0, turbulence: 0 },
      trash: { dispose(): void }[] = [],
      ask = (x: T.Object3D, m = matOf(x)!) => {
        if (has.has(m.name)) void stage.programFor(m, x, camera, scene);
      },
      /* 花、草、草里的灌木投在 three 自己那张影子图上，照台上的灯来认；摆件的影子单独画，那边没有灯 */
      shadow = (x: T.Object3D, m: T.Material, of: T.Object3D = scene) => {
        onTiny(r, () => stage.programFor(m, x, camera, of));
      },
      sheet = (...columns: string[]) => {
        const g = new T.BufferGeometry();
        for (const n of columns) g.setAttribute(n, new T.BufferAttribute(new Float32Array(9), 3));
        trash.push(g);
        return g;
      },
      full = sheet("position", "normal", "color"),
      leaf = (kind: "blade" | "edge" | "flower" | "foliage" | "herb", shadowLimit?: number) => {
        if (!has.has("leaf-" + kind)) return;
        const l = createLeaf({ kind, wind: still, soft: 1, shadowLimit }),
          /* 小草的网格只有“位置”这一列 */
          x =
            kind === "herb"
              ? new T.Mesh(sheet("position"), l.material)
              : new T.InstancedMesh(full, l.material, 1);
        if (x instanceof T.InstancedMesh)
          x.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3), 3);
        x.receiveShadow = true;
        trash.push(l.material, l.depth);
        ask(x);
        if (has.has(l.depth.name)) shadow(x, l.depth);
      };
    stage.sun.castShadow = shade;
    setPlaced(placed);
    if (water) this.parts.water(true);
    for (const x of kinds(scene))
      if (/^(plot-ground|meadow-floor|sky|clouds|pool|pool-bed)$/.test(matOf(x)!.name)) ask(x);
    if (water) this.parts.water(false);
    const { list, done } = samples();
    for (const x of list) ask(x);
    for (const [x, m] of backstage(list))
      if (!/^things-(roof|pane-depth)$/.test(m.name) && x !== list[5] && has.has(matOf(x)!.name))
        shadow(x, m, x);
    if (has.has("things-lawn-depth")) shadow(list[5], thingMaterials().lawnDepth);
    /* 树冠漏光的那张图 */
    if (has.has("things-crown")) brewGaps(stage);
    leaf("blade");
    leaf("flower", shadowFilter);
    leaf("foliage", shadowFilter);
    leaf("herb", 1.5);
    leaf("edge");
    if (has.has("leaf-tile")) {
      const tiles = this.parts.tiles();
      ask(tiles.list[0]);
      trash.push({ dispose: () => tiles.done() });
    }
    if (has.has("side")) {
      const none = new T.Texture();
      for (const m of [createBacking({ value: 0 }), createSide(none, none)]) {
        const x = new T.Mesh(full, m);
        x.receiveShadow = m.name === "side";
        ask(x);
        trash.push(m);
      }
    }
    /* 攒着的都送出去，显卡这就开工 */
    r.getContext().flush();
    return () => {
      stage.keepPrograms();
      done();
      for (const t of trash) t.dispose();
    };
  }
  /** 开场以后叫一次，从此闲着就备 */
  start() {
    if (this.todo) return;
    this.todo = this.compiling();
    for (const p of this.programs) this.counted.add(p);
    this.soon();
  }
  /**
   * 加载的时候一口气全备齐，往后翻页、换景、摆东西都不用再等。画面这会儿还没露出来，怎么停都没人看见。
   * 头一帧那几份还在备的时候就可以叫：先编着。draw 是头一帧好了，可以画了；齐了叫一次 then
   */
  all(tell: (k: number) => void) {
    this.behind = true;
    this.tell = tell;
    this.start();
    this.soon(0);
  }
  draw(then: () => void) {
    this.behind = true;
    this.start();
    this.asked = ALL.filter((k) => !this.ready.has(k));
    this.calls.push(() => {
      this.behind = this.parked = false;
      this.tell = undefined;
      then();
    });
    this.haste = 2;
    this.since = performance.now();
    if (this.brief) this.quit();
    else this.soon(0);
  }
  /** 等不及了：剩下的以后用到再备 */
  enough() {
    if (this.behind && this.haste > 1) this.quit();
    else this.brief = true;
  }
  private brief = false;
  /** 系统不记得这些着色器了：头一回画的都要停一下 */
  get cold() {
    return this.swift === false;
  }
  /** 眼看要用了（进了编辑）：快点编，手停着的时候就画 */
  hurry() {
    if (!this.ready.has("things") && !this.asked.length) this.asked.push("things");
    this.haste = Math.max(this.haste, 1);
    this.start();
    this.soon(0);
  }
  /** 现在就要用。备齐了返回 true；没有就赶紧备，齐了叫一次 then */
  need({ things, wide, water, bits }: Need, then?: () => void) {
    const list: Round[] = things || water ? ["things"] : [];
    if (wide) list.push(list.length || isPlaced() ? "wide placed" : "wide");
    if (water) list.push("water");
    if (bits) list.push(...bits);
    /* 幕还没拉开就在台上的：开场会把它们备齐，见 curtain.ts */
    if (this.stage.hold && !this.behind) for (const k of list) this.ready.add(k);
    const lack = list.filter((k) => !this.ready.has(k));
    if (!lack.length) return true;
    this.start();
    for (const k of lack) if (!this.asked.includes(k)) this.asked.push(k);
    if (then) this.calls.push(then);
    if (this.haste < 2) {
      this.haste = 2;
      this.since = performance.now();
      this.soon(0);
    }
    return false;
  }
  /** 备到几成了：一共大约编二十来份，画十几样 */
  get share() {
    return this.asked.length ? Math.min(0.97, this.made / 40) : 1;
  }
  /** 都交出去编好了 */
  get brewed() {
    return this.spent && !this.waiting.size;
  }
  private get programs() {
    return (this.stage.renderer.info.programs ?? []) as unknown as Program[];
  }
  private soon(ms = this.haste > 1 ? RUSH : LEISURE) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.step(), ms);
  }
  private step() {
    const { waiting, counted, haste, stage } = this,
      hidden = document.hidden || this.behind,
      idle = hidden || this.free();
    for (const p of this.programs)
      if (!counted.has(p)) {
        counted.add(p);
        waiting.add(p);
      }
    for (const p of waiting)
      if (p.isReady()) {
        waiting.delete(p);
        this.count();
      }
    /* 编：交一份。加载的时候一次把空位都占满，不然显卡干等 */
    const most = this.behind ? (haste ? MANY : FEW) : haste || hidden ? MANY : FEW;
    while (!this.spent && !this.parked && (haste || idle) && waiting.size < most) {
      this.spent = !!this.todo!.next().done;
      if (!this.behind) break;
      for (const p of this.programs)
        if (!counted.has(p)) {
          counted.add(p);
          waiting.add(p);
        }
    }
    /* 头一回画：画一样 */
    if (hidden && !this.behind && !this.asked.length)
      this.asked = (["things", "wide placed"] as const).filter((k) => !this.ready.has(k));
    const spare = idle && this.brewed && this.swift !== false && !haste;
    if (spare && !this.asked.length)
      this.asked = ([...ALL, ...WEARS, "water", "pond"] as Round[])
        .filter((k) => !this.ready.has(k) || this.owed.has(k))
        .slice(0, 1);
    if (
      this.asked.length &&
      (hidden || (haste > 1 && this.quiet()) || (haste && idle) || spare) &&
      (this.behind || this.core?.every((p) => p.isReady()))
    )
      this.shoot();
    if (this.haste > 1 && performance.now() - this.since > PATIENCE) this.open();
    if (this.brewed) {
      /* 都备好了，后台可以编省着算的那几份了，见 material/lean.ts */
      stage.warmed = true;
      if (!this.asked.length) this.haste = 0;
      /* 头一回用之前还要和显卡对一遍有哪些数，也要等它答话：显卡歇着的时候一份一份问 */
      if (!this.greeted && idle && !this.busy)
        return stage.rest(() => {
          this.greeted = stage.greet(1);
          this.soon(LEISURE);
        });
    }
    /* 都做完了，或者剩下的要等人用到再说：停下，不空转 */
    if (!this.brewed || !this.greeted || haste || (this.asked.length && (hidden || this.swift !== false)))
      this.soon();
  }
  /** 没备完就不备了。没画过的照实算没备好，以后用到再备 */
  private quit() {
    this.asked = [];
    this.draws?.return();
    this.open();
  }
  /** 等得太久、没画完就放行的：不再叫人等，闲下来补上 */ private owed = new Set<Round>();
  /** 等着的都放行 */
  private open() {
    for (const k of this.asked.splice(0)) {
      this.ready.add(k);
      this.owed.add(k);
    }
    this.draws = undefined;
    this.haste = Math.min(1, this.haste);
    for (const f of this.calls.splice(0)) f();
  }
  private count() {
    this.made++;
    this.tell?.(Math.min(1, this.made / WHOLE));
  }
  /** 悄悄画一样，等显卡歇下来再画下一样 */
  private shoot() {
    if (this.busy) return;
    this.busy = true;
    const { stage, asked } = this,
      /* 加载的时候几组混在一起，谁先编好先画谁；平常一组一组来 */
      group = this.behind ? [...asked] : asked.slice(0, 1),
      go = () => {
        const mine = (this.draws ??= this.drawing(group)),
          t0 = performance.now();
        let { done, value } = mine.next();
        /* 画得快就一帧多画几样。碰上头一回要备的就先歇：连着备六样，画面会僵住整整一秒 */
        for (let n = 1; this.swift && !done && value && n < 5 && performance.now() - t0 < 12; n++)
          ({ done, value } = mine.next());
        /* 都还没编好，什么也没画：不用等显卡 */
        if (!done && !value) return void (this.busy = false);
        stage.rest(() => {
          this.busy = false;
          this.stage.cold = !(this.swift = performance.now() - t0 < 40);
          this.count();
          if (!done || this.draws !== mine) return void (this.behind && this.step());
          this.draws = undefined;
          for (const k of group) {
            this.ready.add(k);
            this.owed.delete(k);
            asked.splice(asked.indexOf(k), 1);
          }
          if (asked.length) return;
          this.open();
          /* 悄悄画的时候画布上只剩一个点，画回正常的 */
          if (document.hidden) stage.render();
        });
      };
    /* 没人看的时候没有下一帧，当场画 */
    if (document.hidden || this.behind) return go();
    stage.prelude = go;
    stage.requestRender();
  }
  /* ---------- 一份一份交出去编 ---------- */
  private *compiling(): Generator<void> {
    const { stage, parts } = this,
      { scene, renderer: r, camera } = stage,
      nameOf = (o: T.Object3D) => matOf(o)!.name,
      brew = (o: T.Object3D, m = matOf(o)!, cam: T.Camera = camera, of: T.Object3D = scene) =>
        void stage.programFor(m, o, cam, of),
      placed = (o: T.Object3D, to: Slim = "") => {
        const m = matOf(o) as T.ShaderMaterial;
        if (alive.has(m)) asPlaced(m, to, () => brew(o));
        else brew(o);
      },
      all = kinds(scene),
      { list, done } = samples(),
      dark = backstage(list),
      cast = ([o, m]: (typeof dark)[number]) => onTiny(r, () => brew(o, m, camera, o)),
      odds = [...stage.spares, ...parts.chores],
      chores = function* () {
        for (const f of odds.splice(0)) {
          f();
          yield;
        }
      };
    try {
      /* 块的侧面：一拉远就露出来 */
      for (const o of all.filter((o) => /^(backing|side)$/.test(nameOf(o)))) {
        brew(o);
        yield;
      }
      /* 摆下第一样东西、铺开草坡，一定要用的 */
      for (const o of [
        ...all.filter((o) => /^(leaf-|plot-ground|meadow-floor|backing|side)/.test(nameOf(o))),
        ...list.slice(0, 2),
      ]) {
        placed(o);
        yield;
      }
      for (const q of dark.filter(([o]) => o === list[0] || o === list[1])) {
        cast(q);
        yield;
      }
      for (const f of stage.staples) {
        f();
        yield;
      }
      this.core = [...this.programs];
      /* 别的料和台上藏着的（水、烟、花瓣）：加载时要备的排在前面，编到那儿为止，剩下的露面以后再说 */
      const jobs = [
        ...list.slice(2).map((o, i) => ({ act: () => placed(o), soon: ALL.includes(WEARS[i]) })),
        ...dark
          .filter(([o]) => o !== list[0] && o !== list[1])
          .map((q) => ({
            act: () => cast(q),
            soon: q[1].name !== "things-roof" && ALL.includes(WEARS[list.indexOf(q[0]) - 2]),
          })),
        ...all.flatMap((o) => {
          const name = nameOf(o),
            soon = ALL.some((k) => HIDDEN[k]?.test(name));
          /* 有水就一定摆了东西，水只用得到“摆了东西”的那一种 */
          return [
            ...(name.startsWith("pool") ? [] : [{ act: () => brew(o), soon: false }]),
            { act: () => placed(o), soon },
          ];
        }),
      ];
      for (const { act } of jobs.filter((q) => q.soon)) {
        act();
        yield;
      }
      /* 光束、泛光、水的波纹这些自己单算的 */
      yield* chores();
      while (this.behind) {
        this.parked = true;
        yield;
      }
      for (const { act } of jobs.filter((q) => !q.soon)) {
        act();
        yield;
      }
      for (const o of all.filter((o) => /^(plot-ground|meadow-floor)$/.test(nameOf(o)))) {
        parts.water(true);
        placed(o);
        parts.water(false);
        yield;
      }
      /* 没有雨雪、没有灯时用的那一份，见 material/lean.ts */
      for (const o of list.slice(0, 2)) {
        placed(o, "FAIR UNLIT");
        yield;
      }
    } finally {
      done();
    }
    yield* chores();
  }
  /* ---------- 一帧画一样 ---------- */
  /**
   * things：摆下第一样东西的那一刻，台上看得见的全都要换一份着色器。先一样一样悄悄画过，换的那一帧才不会停一两秒。
   * wide：草坡铺开时的地和草。water：给水让开的地，和水。别的见 Bit。
   * 一样样轮着问：编好了的就画，没编好的先跳过去
   */
  private *drawing(rounds: Round[]): Generator<boolean, void> {
    const jobs: Job[] = [],
      ends: (() => void)[] = [];
    for (const k of rounds) this.enlist(k, jobs, ends);
    try {
      while (jobs.length) {
        let drew = false;
        /* 平常只盯着头几样：一口气全交出去编，脚本要停一两秒。加载的时候不怕 */
        const near = this.behind ? jobs.length : 3;
        for (let i = 0; i < Math.min(jobs.length, near) && !drew; i++) {
          const { done, value } = jobs[i].next();
          if (done) jobs.splice(i--, 1);
          else drew = value;
        }
        if (jobs.length || drew) yield drew;
      }
    } finally {
      /* 样品一扔，只有它在用的着色器也会跟着扔掉：先都记下来 */
      this.stage.keepPrograms();
      for (const f of ends) f();
    }
  }
  /** 这一组有哪些要画 */
  private enlist(what: Round, jobs: Job[], ends: (() => void)[]) {
    const { scene } = this.stage,
      dressed = (o: T.Mesh) => jobs.push(this.once(o, (act) => this.dressed(o, act))),
      grounds = () => kinds(scene).filter((o) => /^(plot-ground|meadow-floor)$/.test(matOf(o)!.name));
    if (what === "things") {
      const { list, done } = samples(),
        { bake } = this.parts;
      ends.push(done);
      for (const o of [...kinds(scene, true), list[0] as T.Mesh, list[1]])
        if (alive.has(matOf(o) as T.ShaderMaterial)) dressed(o);
      /* 硬的、软的：投影，和挡雨、挡雪、挡光的那张俯视图 */
      for (const [o, m] of backstage(list)) if (o === list[0] || o === list[1]) jobs.push(this.cast(o, m));
      jobs.push(
        (function* () {
          while (!bake()) yield false;
        })(),
      );
    }
    if (what === "water")
      for (const o of grounds())
        jobs.push(
          this.once(o, (act) => {
            this.parts.water(true);
            this.placed(o, act);
            this.parts.water(false);
          }),
        );
    const hidden = HIDDEN[what];
    if (hidden)
      for (const o of kinds(scene)) {
        const { name } = matOf(o)!;
        if (hidden.test(name) && !RARE.test(name)) dressed(o);
      }
    /* 长在地里的小草小花，影子也有自己那一份 */
    if (what === "herb")
      for (const o of kinds(scene))
        if (o.customDepthMaterial && matOf(o)!.name.startsWith("leaf-"))
          jobs.push(this.cast(o as Sample, o.customDepthMaterial));
    const wear = (WEARS as readonly string[]).indexOf(what);
    if (wear >= 0) {
      const { list, done } = samples(),
        mine = list[wear + 2];
      ends.push(done);
      dressed(mine);
      /* 挡雨的那一种，下雨才用 */
      for (const [o, m] of backstage(list))
        if (o === mine && m.name !== "things-roof") jobs.push(this.cast(o, m));
    }
    if (what === "wide" || what === "wide placed") {
      const { list, to, done } = this.parts.tiles();
      ends.push(done);
      for (const o of [...grounds().filter((o) => matOf(o)!.name === "meadow-floor"), ...list])
        /* 远处那一种不管受光，摆没摆东西是同一份 */
        jobs.push(this.once(o, what === "wide" ? (act) => act() : (act) => this.dressed(o, act), to(o)));
    }
  }
  /** 会跟着“摆没摆东西”换着色器的才换，别的就那一份 */
  private dressed(o: T.Object3D, act: () => void) {
    if (alive.has(matOf(o) as T.ShaderMaterial)) this.placed(o, act);
    else act();
  }
  private placed(o: T.Object3D, act: () => void) {
    asPlaced(matOf(o) as T.ShaderMaterial, "", act);
  }
  /** 换上 wrap 说的那一份，悄悄画一下。画过的就不画，没编好的先等着 */
  private *once(o: T.Mesh, wrap: Wrap, to?: T.WebGLRenderTarget): Job {
    const { stage } = this,
      { scene, renderer: r, camera } = stage,
      { shadow } = stage.sun,
      ask = () => {
        let p!: Program;
        wrap(() => stage.upon(!!to, () => (p = stage.programFor(matOf(o)!, o))));
        return p;
      };
    if (stage.hasDrawn(ask(), !!to)) return;
    while (!ask().isReady()) yield false;
    /* 等的时候，同一份着色器可能已经跟着别的画过了 */
    if (stage.hasDrawn(ask(), !!to)) return;
    const stray = !o.parent;
    if (stray) scene.add(o);
    wrap(() =>
      solo(scene, o, () => {
        /* 投影不能在这里重画：台上只剩一种东西，别的影子就全没了 */
        const late = shadow.needsUpdate;
        shadow.needsUpdate = false;
        /* 画一个点就够，备的是同一道 */
        if (to) r.setRenderTarget(to);
        r.setScissor(0, 0, 1, 1);
        r.setScissorTest(true);
        r.render(scene, camera);
        r.setScissorTest(false);
        if (to) r.setRenderTarget(null);
        shadow.needsUpdate = late;
      }),
    );
    if (stray) o.removeFromParent();
    yield true;
  }
  /** 投影用的那一份，画在小图上 */
  private *cast(o: Sample, m: T.Material): Job {
    const { stage } = this,
      { renderer: r, camera } = stage,
      own = o.material;
    while (!onTiny(r, () => stage.programFor(m, o, camera, o)).isReady()) yield false;
    /* 底下挂着的（草叶外沿那一圈）不跟着画：这里没有灯，会替它们编出一份坏的 */
    const under = o.children;
    o.children = [];
    o.material = m;
    onTiny(r, () => r.render(o, camera), m.name === "things-roof");
    o.material = own;
    o.children = under;
    yield true;
  }
}

const matOf = (o: T.Object3D) => (o as T.Mesh).material as T.Material | undefined;
/** 台上有哪几种材质，每种挑一个穿着它的。seen 是只要这会儿看得见的 */
const kinds = (scene: T.Scene, seen = false) => {
  const all = new Map<T.Material, T.Mesh>();
  scene[seen ? "traverseVisible" : "traverse"]((o) => {
    const m = matOf(o);
    if (!m || all.has(m)) return;
    if (seen && ((o as T.InstancedMesh).count === 0 || !(o.layers.mask & 1))) return;
    all.set(m, o as T.Mesh);
  });
  return [...all.values()];
};
/** 九样最小的东西：硬的、软的、会转的、两种布、长在草里的、路面上的颜料、两种玻璃 */
const samples = () => {
  const { solid, crown, wheel, cloth, lawn } = thingMaterials(),
    l = lump(),
    p = { p: [0, -99, 0] as V3, n: [0, 1, 0] as V3, ink: new T.Color() };
  for (let i = 0; i < 3; i++) {
    l.solid.put({ ...p, skin: [0, 0] }, "stone");
    l.leafy.put(p, [0, -99, 0], 0, 0, 0);
  }
  l.solid.tri(0, 1, 2);
  l.leafy.tri(0, 1, 2);
  /* 平常合在一起画的（crowd.ts），着色器和单独画的不是同一份，每个点存的数也要一样 */
  const joined = (layout: keyof typeof LAYOUTS, m: T.Material) => {
    const { solid: hard, leafy: soft } = l,
      g = (layout === "leafy" || layout === "sail" ? soft : hard).geometry();
    for (const [name, n] of [["aWho", 1], ...Object.entries(LAYOUTS[layout])] as [string, number][])
      if (!g.attributes[name]) g.setAttribute(name, new T.Float32BufferAttribute(new Float32Array(3 * n), n));
    return new Seated(g, m, 0);
  };
  const list = [
    joined("solid", solid),
    joined("leafy", crown),
    joined("wheel", wheel()),
    joined("cloth", cloth().solid),
    joined("sail", cloth().crown),
    joined("leafy", lawn),
    new T.InstancedMesh(l.solid.geometry(), roadPaint(), 1),
    joined("solid", glassMaterials().room()),
    joined("solid", glassMaterials().clear()),
  ] as T.Mesh<T.BufferGeometry, T.Material>[];
  for (const m of list) {
    if (m instanceof T.InstancedMesh)
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3), 3);
    m.receiveShadow = true;
    m.frustumCulled = false;
  }
  return {
    list,
    done() {
      for (const m of list) {
        m.removeFromParent();
        m.geometry.dispose();
        if (m instanceof T.InstancedMesh) m.dispose();
      }
    },
  };
};
type Sample = ReturnType<typeof samples>["list"][number];
/** 画投影、灯影、挡雨用的那几种，和谁穿。先后和 samples 里的一一对应；空着的是不用画的 */
const backstage = (list: Sample[]) => {
  const { solidDepth, crownDepth, wheelDepth, cloth, paneDepth } = thingMaterials(),
    roof = roofMaterial(LIFT);
  return [
    /* 玻璃不投影子，只在下雨时挡雨；路面上的颜料没有厚度，投影、灯影、挡雨都没有它 */
    [
      solidDepth,
      crownDepth,
      wheelDepth(),
      cloth().solidDepth,
      cloth().crownDepth,
      crownDepth,
      undefined,
      paneDepth(),
      paneDepth(),
    ],
    [roof, crownDepth, roof, roof, cloth().crownDepth, crownDepth, undefined, roof, roof],
  ].flatMap((as) => list.flatMap((o, i) => (as[i] ? [[o, as[i]] as [Sample, T.Material]] : [])));
};
const tiny: { cast?: T.WebGLRenderTarget; lamp?: T.WebGLRenderTarget } = {};
/**
 * 不画在屏幕上，所以画在一张小图上试。格式要和真的那张一样，备好的才用得上：
 * 影子图见 sky/cast.ts，灯底下记东西多高多低的那张见 sky/lamplight.ts
 */
const onTiny = <V>(r: T.WebGLRenderer, act: () => V, lamp = false) => {
  const was = r.getRenderTarget();
  r.setRenderTarget(
    lamp
      ? (tiny.lamp ??= new T.WebGLRenderTarget(4, 4, {
          type: T.HalfFloatType,
          format: T.RGFormat,
          depthBuffer: false,
        }))
      : (tiny.cast ??= new T.WebGLRenderTarget(4, 4, {
          format: T.RedFormat,
          depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType),
        })),
  );
  const v = act();
  r.setRenderTarget(was);
  return v;
};
/** 台面上只留这一样，做 act，做完摆回来 */
const solo = (scene: T.Scene, one: T.Mesh, act: () => void) => {
  const hid: T.Object3D[] = [],
    lit: T.Object3D[] = [],
    /** 它自己和它在的那几组 */ line = new Set<T.Object3D>();
  /*
   * 它可能正藏在哪一组里：先把那几组露出来，再把别的都藏起来。先后不能反，组一露面，同组的别的也跟着看得见了：
   * 从前画河床，水面、瀑布、水花就这么被连带着画，穿的还是没备过的那份，当场编，整页停两秒多
   */
  for (let o: T.Object3D | null = one; o; o = o.parent) {
    line.add(o);
    if (o.visible) continue;
    o.visible = true;
    lit.push(o);
  }
  scene.traverseVisible((o) => {
    if (matOf(o) && !line.has(o)) hid.push(o);
  });
  const { frustumCulled } = one,
    { mask } = one.layers,
    { count } = one as T.InstancedMesh,
    /* 烟、鱼、花瓣平时一片都没有，数量是零就等于没画，也就没备上 */
    cards = one.geometry as T.InstancedBufferGeometry,
    none = cards.isInstancedBufferGeometry && !cards.instanceCount;
  if (none) cards.instanceCount = 1;
  for (const m of hid) m.visible = false;
  one.frustumCulled = false;
  one.layers.enable(0);
  if (count === 0) (one as T.InstancedMesh).count = 1;
  act();
  if (count === 0) (one as T.InstancedMesh).count = 0;
  if (none) cards.instanceCount = 0;
  one.layers.mask = mask;
  one.frustumCulled = frustumCulled;
  for (const m of hid) m.visible = true;
  for (const m of lit) m.visible = false;
};
