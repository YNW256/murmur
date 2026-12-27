import * as T from "three";
import { Carousel } from "../material/carousel";
import { shared } from "../material/shared";
import { setPools, warmPlaced } from "../material/surface";
import { calm } from "../motion/tween";
import { PLOT } from "../plot";
import type { Stage } from "../stage";
import type { Placed } from "../things/things";
import type { Foot } from "../things/types";
import { BANK, bedAt, FAR, INKS, TINT, tintsIn, type Basin } from "./basin";
import { Falls, puffsOf } from "./falls";
import { createBed, createPool, pondUniforms } from "./look";
import { Adrift } from "./adrift";
import { frostMap, frosting, GROWN, type Frost } from "./frost";
import { Brim, type Rocking } from "./brim";
import { Splash } from "./splash";
import { standing } from "./standing";
import { Swell } from "./swell";
import { Mirror } from "./mirror";
import type { Things } from "../things/things";

/** 从头漫到尾要多久，每一处从中间张开又要多久，毫秒 */
const RUN = 700,
  OPEN = 620,
  /** 退掉要多久：岸从两边往中间收，草跟在后面长回来 */ EBB = 680,
  /** 正拖着画：新的这一截多久追上光标。只够把一步一步抹顺，看不出在等 */ FOLLOW = 90,
  /** 图的边长凑成它的整数倍：拖着画时水一点点变长，不用每一步都换一张新图 */ ROUND = 32,
  /** 水面是平的，几格并成一格 */ COARSE = 4,
  /** 水底离岸这么远就快到最深处了（basin.ts 的 bedAt），几乎是平的，这么多格并成一格 */ FLAT = 0.34,
  SLAB = 8,
  clamp = (v: number) => Math.min(1, Math.max(0, v));

/** 半精度的数组。浏览器自己有就用它的，快得多；没有就一个个转 */
type Halves = { [k: number]: number };
type HalfArray = new (b: ArrayBufferLike) => Halves;
const Native = (globalThis as { Float16Array?: HalfArray }).Float16Array;
const halves = (raw: Uint16Array): Halves =>
  Native
    ? new Native(raw.buffer)
    : new Proxy(raw as unknown as Halves, {
        set(_, k, v) {
          raw[Number(k as string)] = T.DataUtils.toHalfFloat(v as number);
          return true;
        },
      });

/** 水怎么换过去：true 直接换好；false 从头漫到尾；follow 正拖着画，一步一步紧跟着光标 */
export type Flood = boolean | "follow";

/** 谁在动水：球（多快也要说）、贴着水划过去的手。由 app/alive.ts 给 */
export type Guests = {
  ball?: { x: number; y: number; z: number; r: number; vx: number; vy: number; vz: number };
  hand?: { x: number; z: number };
  /** 几成秋 */ autumn: number;
  /** 风往哪推水上的叶子，米每秒 */ push: [number, number];
};
/** 图和它在哪，着色器里叫这几个名字 */
type Maps = {
  uPoolA: T.IUniform<T.Texture | null>;
  uPoolB: T.IUniform<T.Texture | null>;
  uPoolAt: T.IUniform<T.Vector4>;
  uPoolGo: T.IUniform<T.Vector4>;
};
/** 一张图和它的网格，大小够用就一直用下去。c 是水纹的坐标，ink 是颜色 */
type Sheet = {
  W: number;
  H: number;
  /** 水漫开时每一帧都在改，备几张轮着用 */ a: Carousel;
  b: Carousel;
  c: T.DataTexture;
  ink: T.DataTexture;
  A: Halves;
  B: Halves;
  C: Float32Array;
};

/**
 * 水。所有的水合成一张图（basin.ts），图上有水的地方：
 *   原来的地面让开，底下垫一张河床的网格，上面盖一张半透明的水面。
 * 两张网格都只有平面上的格子，高低从图里读，所以水漫开、收掉时只要改图。
 */
export class Waters {
  readonly group = new T.Group();
  /** 水在流。关掉就停在这一刻，页面也不用一直重画 */
  going = true;
  basin?: Basin;
  /** 图上现在画着的水。多半就是 basin；有水正在退的时候，把还没退干净的也罩在里面 */ private shown?: Basin;
  private sheet?: Sheet;
  private bed: T.Mesh;
  private top: T.Mesh;
  /** 河床和水面各有两份材质：没冻的，和带冰的 */ private looks: T.ShaderMaterial[][];
  private falls = new Falls();
  /** 眼前每一格离岸多远，和它从哪变来 */ private now = new Float32Array(0);
  private from?: Float32Array;
  /** 要变成离岸多远。只有要干掉的地方和 basin 里的不一样 */ private to?: Float32Array;
  /** 有水的是哪几格 */ private cells: number[] = [];
  /** 漫开时按先后分成一批批：还没轮到的、已经漫完的都不用再碰，一大片湖每帧才不费 */
  private waves?: { from: number; to: number; cells: number[] }[];
  private began = 0;
  private quick = false;
  /** 地块外面的水晚这么多毫秒再来 */ private wait = 0;
  private kept: Set<number> | undefined;
  private stones = "";
  private sphere = new T.Sphere();
  private frustum = new T.Frustum();
  private m = new T.Matrix4();
  private yielding: T.ShaderMaterial[];
  /** 溪水在草坡上接出去的那段，自己一张图：近处的水怎么拖，它都不用重算 */ private past?: Waters;
  /** 图放在哪几个着色器变量里 */ private maps: Maps;
  /** 只有水面自己要读的：水纹的坐标、颜色、冰块、裂缝 */ private inner = {
    uPoolC: { value: null as T.Texture | null },
    uPoolInk: { value: null as T.Texture | null },
    uFrostMap: { value: null as T.Texture | null },
    uFrostAt: { value: new T.Vector3() },
  };
  /** 碰水的东西在水面上的那一圈轮廓 */ readonly brim?: Brim;
  /** 编号是这个的船，现在晃成什么样 */ posed: (unit: number) => Rocking | undefined = () => undefined;
  /** 冰是照着哪片水算的 */ private iced?: Basin;
  /** 往哪冻：冻到几成、冰上几成雪 */ private cold = { ice: 0, snow: 0 };
  /** 倒影、波、溅起来的水珠、漂着的叶子：只有管事的那张水面有 */ readonly mirror?: Mirror;
  readonly swell?: Swell;
  readonly splash?: Splash;
  readonly adrift?: Adrift;
  /** 谁在动水 */ guests?: () => Guests;
  /** 起了一道波：从哪、多大（1 是球从半空砸下来）。浮着的东西跟着晃 */ onWave?: (
    x: number,
    z: number,
    k: number,
  ) => void;
  private was: {
    ball?: { x: number; z: number; in: boolean; vy: number };
    hand?: { x: number; z: number };
    at: number;
    /** 球、手后面留漩：走了多远、下一个在哪边 */ wake: { gone: number; way: 1 | -1 };
    track: { gone: number; way: 1 | -1 };
  } = { at: 0, wake: { gone: 0, way: 1 }, track: { gone: 0, way: 1 } };
  private frost?: Frost;

  /** ground 是中间那块地的材质，floor 是草坡的：有水时它们要让开。main 是它接着谁往外流 */
  constructor(
    private stage: Stage,
    ground: T.ShaderMaterial,
    floor: T.ShaderMaterial,
    things: Things | undefined,
    main?: Waters,
  ) {
    this.yielding = main ? [] : [ground, floor];
    this.maps = main
      ? {
          uPoolA: shared.uPastA,
          uPoolB: { value: null },
          uPoolAt: shared.uPastAt,
          uPoolGo: { value: new T.Vector4(0, 0.04) },
        }
      : shared;
    if (things) this.brim = new Brim(stage, things, (i) => (main ?? this).posed(i));
    const own = {
      ...(main ? this.maps : {}),
      ...this.inner,
      ...this.brim?.maps,
      uPoolSide: { value: main ? -1 : 1 },
    };
    if (things && !main) this.mirror = new Mirror(stage, things);
    const speck = () => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3));
      /* 和真的网格一样要有朝向，不然预先备好的着色器对不上 */
      g.setAttribute("normal", new T.BufferAttribute(new Float32Array(9), 3));
      return g.setIndex([0, 1, 2]);
    };
    const soil = ground.uniforms.uMap.value as T.Texture;
    this.looks = [
      [createBed(soil, own), createBed(soil, own, true)],
      [createPool(own), createPool(own, true)],
    ];
    this.bed = new T.Mesh(speck(), this.looks[0][0]);
    this.top = new T.Mesh(speck(), this.looks[1][0]);
    this.bed.receiveShadow = this.top.receiveShadow = true;
    this.bed.name = "pool-bed";
    this.top.name = "pool";
    /* 草、石头、桥都不透明，先画好；水盖在后面，萤火虫再盖在水上 */
    this.top.renderOrder = 2;
    this.bed.renderOrder = 3;
    for (const m of [this.bed, this.top]) m.frustumCulled = false;
    this.group.add(this.bed, this.top, this.falls.group);
    this.group.visible = false;
    if (main) return;
    this.swell = new Swell(stage, this.brim);
    this.splash = new Splash(stage);
    this.adrift = new Adrift(stage);
    stage.spares.push(() => {
      /* 有水就一定摆了东西，只备“摆了东西”的那一种 */
      warmPlaced(() => this.brew());
      this.brim?.brew();
    });
    stage.scene.add(this.group);
    stage.movers.push((dt) => this.tick(dt));
    this.past = new Waters(stage, ground, floor, things, this);
    this.group.add(this.past.group);
  }
  /** 草坡正从中间铺出去：地块外面的水晚这么多毫秒再来，不然会悬在半空 */
  set hold(ms: number) {
    this.wait = ms;
  }
  /**
   * 草坡正在收回来：水先不动，接出去的那段由着色器跟着草坡的边一起收，收完了再换成小块的样子。
   * 马上换的话，地块边上的水弯下去了，外面的还是平的，两边错开一道缝
   */
  set folding(on: boolean) {
    this.fold = on;
    const { next } = this;
    this.next = undefined;
    if (!on && next) next();
  }
  private fold = false;
  private next?: () => void;
  /** (x, z) 上有没有水，多高，往哪流 */
  at(x: number, z: number) {
    return this.basin?.at(x, z) ?? this.past?.basin?.at(x, z);
  }
  /** (x, z) 冻实了没有：站得住球 */
  solid(x: number, z: number): boolean {
    const { frozen, frost, iced: b } = this;
    if (frozen <= 0 || !frost || !b) return false;
    const i = Math.round((x - b.x0) / b.cell),
      j = Math.round((z - b.z0) / b.cell);
    if (i < 0 || j < 0 || i >= b.w || j >= b.h || b.dist[j * b.w + i] < -BANK)
      return !!this.past?.solid(x, z);
    return frozen - frost.floes[(j * b.w + i) * 3 + 1] > GROWN * 0.8;
  }
  /** 动一动水：球掉进去溅起来，漂着走、上下晃都送波；手划过去拖出一道 V 字，后面留几个小漩；球在冰上留下细痕 */
  private stir(dt: number) {
    const { was, swell, splash } = this,
      g = this.guests?.();
    if (!g || !swell || !splash) return;
    const { ball: b, hand: h } = g,
      wave = (x: number, z: number, k: number) => {
        /* 一道接一道地划，浮叶不用每一帧都推 */
        const now = performance.now();
        if (k < 0.3 && now - was.at < 140) return;
        was.at = now;
        this.onWave?.(x, z, k);
      };
    if (b) {
      const w = this.at(b.x, b.z),
        old = was.ball,
        wet = !!w && w.d > 0 && b.y - b.r < w.level + 0.004,
        far = old ? Math.hypot(b.x - old.x, b.z - old.z) : 9;
      if (w && wet && old && far < 0.5) {
        if (this.solid(b.x, b.z)) {
          if (far > 0.004 && Math.hypot(b.vx, b.vz) > 0.12)
            splash.scratch(old.x, old.z, b.x, b.z, w.level, 0.0055, 0.85);
          else if (far <= 0.004) [b.x, b.z] = [old.x, old.z];
        } else {
          const fell = Math.min(1.6, Math.max(0, -old.vy) / 3.4),
            /* 顺水漂着的不算，只有比水快的那一份才推得起波 */
            go = Math.hypot(b.vx - w.flow[0], b.vz - w.flow[1]);
          if (!old.in && fell > 0.1) {
            swell.drop(b.x, b.z, b.r * 1.15, 0.5 + 0.6 * fell, true);
            splash.burst(b.x, w.level, b.z, b.r, fell, b.vx, b.vz);
            wave(b.x, b.z, 0.4 + fell);
          } else {
            /* 往下沉就往外挤，浮起来又吸回去：一上一下，圈就一道接一道地送出去 */
            if (Math.abs(b.vy) > 0.02) swell.drop(b.x, b.z, b.r * 1.05, -b.vy * dt * 7, true);
            if (go > 0.06 && far > 1e-4) {
              const fast = Math.min(1, go / 1.8);
              swell.sweep(old.x, old.z, b.x, b.z, b.r * 0.72, 0.2 + 0.42 * fast, true);
              this.trail(was.wake, old, b, go, b.r * 0.62, fast);
              wave(b.x, b.z, Math.min(0.29, go * 0.2));
              if (!old.in && go > 0.8) splash.burst(b.x, w.level, b.z, b.r, 0.25 + go * 0.12, b.vx, b.vz);
            }
          }
        }
      }
      was.ball = { x: b.x, z: b.z, in: wet, vy: b.vy };
    } else was.ball = undefined;
    if (h) {
      const w = this.at(h.x, h.z),
        old = was.hand,
        far = old ? Math.hypot(h.x - old.x, h.z - old.z) : 0;
      if (w && w.d > 0.01 && old && far > 0.0008 && far < 0.8 && !this.solid(h.x, h.z)) {
        const speed = far / Math.max(dt, 0.004),
          fast = Math.min(1, speed / 2.2);
        swell.sweep(old.x, old.z, h.x, h.z, 0.05 + 0.02 * fast, 0.34 + 0.3 * fast, true);
        this.trail(was.track, old, h, speed, 0.036, fast);
        wave(h.x, h.z, Math.min(0.2, 0.03 + speed * 0.05));
      }
      was.hand = { x: h.x, z: h.z };
    } else was.hand = undefined;
  }
  /** 划过去的后面，左一个右一个留下小漩。太慢了带不出来。side 是离正中多远 */
  private trail(
    t: { gone: number; way: 1 | -1 },
    from: { x: number; z: number },
    to: { x: number; z: number },
    speed: number,
    side: number,
    fast: number,
  ) {
    const [dx, dz] = [to.x - from.x, to.z - from.z],
      far = Math.hypot(dx, dz) || 1;
    t.gone += far;
    if (speed < 0.35) t.gone = Math.min(t.gone, 0.06);
    const gap = side * (6 + 3.4 * fast);
    if (t.gone < gap) return;
    t.gone = Math.min(gap * 0.5, t.gone - gap);
    t.way = t.way > 0 ? -1 : 1;
    const x = to.x - (dx / far) * side * 1.6 - (dz / far) * side * t.way,
      z = to.z - (dz / far) * side * 1.6 + (dx / far) * side * t.way;
    if ((this.at(x, z)?.d ?? -1) > side)
      this.swell!.curl(x, z, side * (2.1 + 0.6 * fast), t.way, 0.3 + 0.2 * fast);
  }

  /** 换成这些水，返回有没有变。list 是场上所有东西：站在水里的，脚边要有水圈；past 是接出去的那几段 */
  set(basin: Basin | undefined, list: Placed[], still: Flood = false, past?: Basin) {
    if (this.fold && this.basin && still !== true) {
      this.next = () => {
        this.past!.set(undefined, [], true);
        this.set(basin, list, still, past);
      };
      return false;
    }
    this.past?.set(past, list, still);
    if (this.past && basin) this.sew(basin);
    const old = this.shown,
      feet: Foot[] = [];
    if (basin) {
      const falls = list.flatMap((p) => p.laid.falls ?? []);
      for (const p of list)
        feet.push(
          ...standing(
            p,
            p.laid.feet.filter((f) => inside(basin, f)),
            basin,
          ),
        );
      /* 水花外面也要有一圈涟漪 */
      for (const f of falls)
        for (const { x, z, r } of puffsOf(f)) feet.push({ x, z, rx: r * 1.02, rz: r * 1.02 });
      this.falls.set(
        falls,
        list.flatMap((p) => p.laid.spills ?? []),
        basin,
      );
    }
    if (basin !== this.basin) this.adrift?.set(basin);
    if (basin === this.basin) {
      if (basin) this.rings(this.shown!, feet);
      return false;
    }
    this.basin = basin;
    const sudden = still === true || calm;
    if (!basin) {
      /* 收掉最后一处：岸往中间收，退干净了才把水面藏起来 */
      if (sudden || !old) this.dry();
      else {
        this.rings(old, []);
        this.waves = undefined;
        this.from = this.now.slice();
        this.to = this.from.map((d) => shut(d, old.reach));
        this.quick = false;
        this.began = performance.now();
      }
      this.stage.requestRender();
      return true;
    }
    if (!this.fold) this.maps.uPoolGo.value.z = 0;
    const follow = still === "follow",
      shown = !sudden && old && this.loses(basin, old) ? spread(basin, old) : basin,
      { w, h, cell, x0, z0, dist } = shown,
      from = sudden ? undefined : this.before(shown, old);
    this.shown = shown;
    if (this.now.length !== w * h) this.now = new Float32Array(w * h);
    this.now.fill(-1);
    this.ready(shown);
    /* 只有水和岸附近的格子要写 */
    const { A, B, W } = this.sheet!,
      { flow, level, way } = shown,
      wet: number[] = [],
      least = -BANK - cell * 4;
    for (let j = 0, k = 0; j < h; j++)
      for (let i = 0; i < w; i++, k++) {
        const o = (j * W + i) * 4;
        if (dist[k] <= least && !(from && from[k] > least)) {
          A[o] = -1;
          continue;
        }
        wet.push(k);
        A[o + 1] = flow[k * 2];
        A[o + 2] = flow[k * 2 + 1];
        A[o + 3] = level[k];
        B[o + 1] = way[k * 3 + 2];
        B[o + 2] = 0;
      }
    this.tint(shown);
    this.cells = wet;
    this.stones = "-";
    this.rings(shown, feet);
    this.freeze();
    this.sphere.center.set(x0 + (w * cell) / 2, level[wet[wet.length >> 1] ?? 0] ?? 0, z0 + (h * cell) / 2);
    this.sphere.radius = (Math.hypot(w, h) * cell) / 2 + 0.3;
    this.group.visible = true;
    this.give(true);
    this.from = from;
    this.quick = follow;
    /* 原来有水、往后没水的地方：也是往中间收，不能一下子就没了 */
    this.to = undefined;
    if (from && old) {
      const reach = Math.max(old.reach, basin.reach);
      this.to = dist.slice();
      for (const k of wet) if (from[k] > -BANK && dist[k] <= -BANK) this.to[k] = shut(from[k], reach);
    }
    this.kept = this.wait
      ? new Set(
          wet.filter(
            (k) =>
              Math.abs(x0 + (k % w) * cell) > PLOT.width / 2 - 0.1 ||
              Math.abs(z0 + ((k / w) | 0) * cell) > PLOT.depth / 2 - 0.1,
          ),
        )
      : undefined;
    this.waves = undefined;
    this.began = performance.now();
    this.fill(shown, follow ? 16 : 0);
    if (from && !follow) this.waves = this.queue(shown);
    this.weave(shown, from);
    this.stage.requestRender();
    return true;
  }
  /** 告诉着色器两张水面在哪碰头 */
  private sew(basin: Basin) {
    const seams = basin.pools.flatMap((p) => p.seams ?? []);
    /* 接出去的还没退干净，缝先留着 */
    if (!seams.length && this.past!.wet) return;
    shared.uPoolSeams.value.forEach((v, i) => {
      const s = seams[i];
      if (s) v.set(s.x, s.z, s.nx / s.r, s.nz / s.r);
      else v.set(0, 0, 0, 0);
    });
  }
  /** 有没有哪里原来有水、换过去就没了 */
  private loses(b: Basin, old: Basin) {
    const { now } = this,
      u = Math.round((old.x0 - b.x0) / b.cell),
      v = Math.round((old.z0 - b.z0) / b.cell);
    for (let j = 0, k = 0; j < old.h; j++)
      for (let i = 0; i < old.w; i++, k++) {
        if (now[k] < -BANK) continue;
        const [x, z] = [i + u, j + v];
        if (x < 0 || z < 0 || x >= b.w || z >= b.h || b.dist[z * b.w + x] <= FAR) return true;
      }
    return false;
  }
  /** 从哪变过来：原来有水的地方从原来的岸接着变；新的从中间张开 */
  private before({ w, h, cell, x0, z0, dist, reach }: Basin, old?: Basin) {
    const from = new Float32Array(w * h),
      was = this.now;
    for (let j = 0, k = 0; j < h; j++)
      for (let i = 0; i < w; i++, k++) {
        from[k] = shut(dist[k], reach);
        if (!old) continue;
        const u = Math.round((x0 + i * cell - old.x0) / old.cell),
          v = Math.round((z0 + j * cell - old.z0) / old.cell);
        if (u >= 0 && v >= 0 && u < old.w && v < old.h) from[k] = Math.max(from[k], was[v * old.w + u]);
      }
    return from;
  }
  /** 备好图和网格。大小没变就接着用原来的 */
  private ready({ w, h, cell, x0, z0 }: Basin) {
    const W = Math.ceil(w / ROUND) * ROUND,
      H = Math.ceil(h / ROUND) * ROUND,
      s = this.sheet;
    if (s?.W !== W || s.H !== H) {
      for (const t of [s?.a, s?.b]) t?.drop();
      for (const t of [s?.c, s?.ink]) t?.dispose();
      const [rawA, rawB] = [0, 1].map(() => new Uint16Array(W * H * 4)),
        a = new Carousel(this.maps.uPoolA, rawA, W, H),
        b = new Carousel(this.maps.uPoolB, rawB, W, H),
        C = new Float32Array(W * H * 2),
        [u, v] = [tintsIn(W), tintsIn(H)],
        c = new T.DataTexture(C, W, H, T.RGFormat, T.FloatType),
        ink = new T.DataTexture(new Float32Array(u * v * INKS), u, (v * INKS) / 4, T.RGBAFormat, T.FloatType);
      this.sheet = { W, H, a, b, c, ink, A: halves(rawA), B: halves(rawB), C };
      this.inner.uPoolC.value = c;
      this.inner.uPoolInk.value = ink;
      /* 网格上只记第几格，真正在哪由 uPoolAt 和 uPoolGo 算 */
      const pos = new Float32Array(W * H * 3);
      for (let j = 0, k = 0; j < H; j++)
        for (let i = 0; i < W; i++, k += 3) {
          pos[k] = i;
          pos[k + 2] = j;
        }
      const at = new T.BufferAttribute(pos, 3);
      for (const [m, n] of [
        [this.bed, W * H * 6],
        [this.top, Math.ceil(W / COARSE) * Math.ceil(H / COARSE) * 6],
      ] as const) {
        m.geometry.dispose();
        m.geometry = new T.BufferGeometry();
        m.geometry.setAttribute("position", at);
        /* 朝向在着色器里算，但网格得有这一项，投影才接得上 */
        m.geometry.setAttribute("normal", at);
        const idx = new T.BufferAttribute(new Uint32Array(n), 1);
        idx.setUsage(T.DynamicDrawUsage);
        m.geometry.setIndex(idx);
      }
    }
    /* 图比水大的那一条要抹干净 */
    const { A } = this.sheet!;
    for (let j = 0; j < H; j++) for (let i = j < h ? w : 0; i < W; i++) A[(j * W + i) * 4] = -1;
    this.maps.uPoolAt.value.set(x0 - cell / 2, z0 - cell / 2, 1 / (W * cell), 1 / (H * cell));
    this.maps.uPoolGo.value.y = cell;
  }
  /** 颜色和脾气写进图里，一行行叠着放 */
  private tint({ w, h, ink }: Basin) {
    const { ink: t } = this.sheet!,
      { width: u, height, data } = t.image as { width: number; height: number; data: Float32Array },
      v = (height * 4) / INKS,
      [cols, rows] = [tintsIn(w), tintsIn(h)];
    for (let j = 0; j < v; j++)
      for (let i = 0; i < u; i++) {
        const o = (Math.min(j, rows - 1) * cols + Math.min(i, cols - 1)) * INKS;
        for (let r = 0; r < INKS / 4; r++)
          for (let q = 0; q < 4; q++) data[((r * v + j) * u + i) * 4 + q] = ink[o + r * 4 + q];
      }
    t.needsUpdate = true;
  }
  /** 还没有水时，假装有：让显卡先把水和河床的着色器备好。三个点叠在一起，画不出东西 */
  rehearse(on: boolean) {
    if (this.shown) return;
    this.give(on);
    this.group.visible = on;
  }
  /** 地面的材质让不让开。没有水时着色器里根本没有这一段 */
  private give(on: boolean) {
    for (const m of this.yielding) setPools(m, on);
  }
  /** 每一格离水里的石头、木桩多远。石头没动就不用重算 */
  private rings({ w, h, cell, x0, z0 }: Basin, feet: Foot[]) {
    const key = feet.map((f) => `${f.x.toFixed(3)},${f.z.toFixed(3)},${f.rx},${f.rz},${f.yaw ?? 0}`).join();
    if (key === this.stones) return;
    this.stones = key;
    const { B, C, W, b, c: course } = this.sheet!,
      { way, flow } = this.shown!,
      far = new Float32Array(w * h).fill(1);
    for (const k of this.cells) {
      const o = ((k / w) | 0) * W + (k % w);
      B[o * 4] = 1;
      C[o * 2] = way[k * 3];
      C[o * 2 + 1] = way[k * 3 + 1];
    }
    for (const f of feet) {
      this.part(f, { w, h, cell, x0, z0 }, flow);
      const R = Math.max(f.rx, f.rz) + 0.22,
        least = Math.min(f.rx, f.rz),
        c = Math.cos(f.yaw ?? 0),
        s = Math.sin(f.yaw ?? 0),
        j1 = Math.min(h - 1, (f.z + R - z0) / cell),
        i1 = Math.min(w - 1, (f.x + R - x0) / cell);
      for (let j = Math.max(0, Math.ceil((f.z - R - z0) / cell)); j <= j1; j++)
        for (let i = Math.max(0, Math.ceil((f.x - R - x0) / cell)); i <= i1; i++) {
          const dx = x0 + i * cell - f.x,
            dz = z0 + j * cell - f.z,
            p = (dx * c - dz * s) / f.rx,
            q = (dx * s + dz * c) / f.rz,
            gap = (Math.sqrt(p * p + q * q) - 1) * least,
            k = j * w + i;
          if (gap >= far[k]) continue;
          far[k] = gap;
          B[(j * W + i) * 4] = gap;
        }
    }
    b.send();
    course.needsUpdate = true;
    this.stage.requestRender();
  }
  /**
   * 流水绕过一块石头。照着水绕圆柱子的那个公式，把水纹的坐标推开一点：
   * 迎面的分到两边，挨着石头挤密，过了石头再合拢。几块石头各推各的，加起来就行
   */
  private part(
    f: Foot,
    { w, h, cell, x0, z0 }: Pick<Basin, "w" | "h" | "cell" | "x0" | "z0">,
    flow: Float32Array,
  ) {
    const { C, W } = this.sheet!,
      a = Math.sqrt(f.rx * f.rz) * 1.05,
      R = Math.min(0.9, a * 5),
      i = Math.round((f.x - x0) / cell),
      j = Math.round((f.z - z0) / cell);
    if (i < 0 || j < 0 || i >= w || j >= h) return;
    const [fx, fz] = [flow[(j * w + i) * 2], flow[(j * w + i) * 2 + 1]],
      speed = Math.hypot(fx, fz);
    /* 静水不用绕 */
    if (speed < 0.018) return;
    const [ux, uz] = [fx / speed, fz / speed],
      n = Math.ceil(R / cell);
    for (let v = Math.max(0, j - n); v <= Math.min(h - 1, j + n); v++)
      for (let u = Math.max(0, i - n); u <= Math.min(w - 1, i + n); u++) {
        const dx = x0 + u * cell - f.x,
          dz = z0 + v * cell - f.z,
          r = Math.hypot(dx, dz);
        if (r >= R) continue;
        const k = ((a * a) / Math.max(r, a) ** 2) * (1 - smooth(R * 0.6, R, r)),
          o = (v * W + u) * 2;
        C[o] += (dx * ux + dz * uz) * k;
        C[o + 1] -= (dz * ux - dx * uz) * k;
      }
  }
  /** 每一批什么时候开始动、什么时候停 */
  private queue({ along, dist }: Basin) {
    const { from, kept } = this,
      to = this.to ?? dist,
      waves = Array.from({ length: 49 }, (_, i) => ({
        from: i === 48 ? 0 : ((i % 24) / 24) * this.run + (i > 23 ? this.wait : 0),
        to: 0,
        cells: [] as number[],
      }));
    for (const k of this.cells)
      waves[
        to[k] < from![k] ? 48 : Math.min(23, Math.floor(along[k] * 24)) + (kept?.has(k) ? 24 : 0)
      ].cells.push(k);
    /* 最后一下多留两帧，好落到准确的位置上 */
    waves.forEach((w, i) => (w.to = i === 48 ? EBB + 60 : w.from + this.run / 24 + OPEN + 60));
    return waves.filter((w) => w.cells.length);
  }
  /** 漫到 ms 毫秒时的样子写进图里。返回还要不要接着漫 */
  private fill({ w, dist, along, ground, level, deep }: Basin, ms: number) {
    const { A, B, W, a, b } = this.sheet!,
      { now, from, quick, kept } = this,
      to = this.to ?? dist,
      near = 1 - (1 - clamp(ms / FOLLOW)) ** 3,
      back = easeIn(clamp(ms / EBB));
    const more =
        !!from && ms < (quick ? FOLLOW : this.basin ? this.run + OPEN + (kept ? this.wait : 0) : EBB),
      lists =
        this.waves && more ? this.waves.filter((w) => ms >= w.from && ms <= w.to) : [{ cells: this.cells }];
    for (const { cells } of lists)
      for (const k of cells) {
        let d = to[k];
        if (from)
          d =
            from[k] +
            (d - from[k]) *
              (quick
                ? near
                : d < from[k]
                  ? back
                  : 1 - (1 - clamp((ms - along[k] * this.run - (kept?.has(k) ? this.wait : 0)) / OPEN)) ** 3);
        now[k] = d;
        const o = (((k / w) | 0) * W + (k % w)) * 4;
        A[o] = d;
        /* 岸坡外面那一圈垫在地面底下，差一点点，免得和地面打架 */
        B[o + 3] = d <= -BANK ? ground[k] - 0.002 : bedAt(d, ground[k], level[k], deep[k]);
      }
    a.send();
    b.send();
    return more;
  }
  /** 从头漫到尾多久：接出去的那段长，流得久一点 */
  private get run() {
    return this.past ? RUN : RUN * 1.3;
  }
  /** 画面上还有没有水，正在退的也算 */
  get wet() {
    return !!this.shown;
  }
  /**
   * 岸上是什么样：草的三个颜色、多高（没有草就是 0），风往哪吹（弧度）、多大（1 是平常的风）。
   * 倒影里的草、塘水上的波纹都看它
   */
  around(o: {
    inks: string[];
    tall: number;
    way: number;
    wind: number;
    mirror: number;
    /** 草浪：两道隔多远，一道多宽，阵风 */ gusty: [number, number, number];
  }) {
    const { uBankInk, uBankTall, uBreeze, uGusty } = pondUniforms;
    uGusty.value.set(...o.gusty);
    o.inks.forEach((c, i) => uBankInk.value[i].set(c));
    uBankTall.value = o.tall;
    const b = uBreeze.value;
    b.set(Math.cos(o.way), Math.sin(o.way), b.z, b.w);
    const { x, z } = this.stage.sun.position,
      l = Math.hypot(x, z) || 1;
    Object.assign(pondUniforms.uFrost.value, { z: x / l, w: z / l });
    this.blow = o.wind;
    pondUniforms.uShow.value = o.mirror;
  }
  private blow = 0;
  /**
   * 天有多冷：ice 冻到几成，snow 冰上积几成雪。不会一下子冻上：从岸边一块块往中间长，化的时候倒着来。
   * now 是当场到位；quick 是正拖着滑块，跟得紧一点
   */
  chill(ice: number, snow: number, now = false, quick = false) {
    const { cold } = this,
      f = pondUniforms.uFrost.value;
    if (cold.ice === ice && cold.snow === snow && !now) return;
    this.cold = { ice, snow };
    this.pace = quick ? 1.6 : 0.2;
    const sudden = now || calm || !this.wet;
    if (sudden) f.set(ice, snow, f.z, f.w);
    this.freeze(sudden);
    this.stage.requestRender();
  }
  /** 冰长什么样：多厚、裂缝多少、气泡多少，都是 0 到 1。now 是当场换好，不然慢慢变过去 */
  glaze(thick: number, crack: number, bubble: number, now: boolean) {
    const v = pondUniforms.uIce.value;
    this.ice.set(thick * 0.6, crack * 1.54, bubble);
    if (v.equals(this.ice)) return;
    if (now || calm || !this.frozen) v.copy(this.ice);
    this.stage.requestRender();
  }
  private ice = new T.Vector3();
  private pace = 0.2;
  /** 往前冻一步，返回还要不要接着冻 */
  private freezing(dt: number) {
    const f = pondUniforms.uFrost.value,
      g = pondUniforms.uIce.value,
      { ice, snow } = this.cold,
      turning = !g.equals(this.ice);
    if (turning) {
      g.lerp(this.ice, 1 - Math.exp(-dt * 5));
      if (g.distanceTo(this.ice) < 0.004) g.copy(this.ice);
    }
    if (f.x === ice && f.y === snow) return turning;
    /* 刚冷下来，冰块还没算好：先算，每帧算一点 */
    if (!f.x) {
      const done = [this, this.past!].map((w) => w.bake(this.stage.until(4)));
      if (this.brewed === "yet") {
        this.brewed = false;
        void this.brew().then(() => (this.brewed = true));
      }
      if (done.includes(false) || !this.brewed) return true;
    }
    const to = (a: number, b: number, k: number) => (Math.abs(b - a) <= k ? b : a + Math.sign(b - a) * k);
    f.x = to(f.x, ice, dt * this.pace);
    f.y = to(f.y, snow, dt * this.pace * 1.4);
    this.freeze();
    return true;
  }
  /** 让显卡在后台把带冰的那一份着色器编好。返回编好了没有 */
  private brew() {
    const { renderer, camera, scene } = this.stage,
      both = new T.Group();
    for (const [, icy] of this.looks) {
      const m = new T.Mesh(this.top.geometry, icy);
      m.receiveShadow = true;
      both.add(m);
    }
    return renderer.compileAsync(both, camera, scene);
  }
  private brewed: boolean | "yet" = "yet";
  /** 冻到几成了 */
  get frozen() {
    return pondUniforms.uFrost.value.x;
  }
  /** 从头到尾都冻实了：水面上没有会动的，不用一直画 */
  private get still(): boolean {
    const { frozen, frost, past } = this;
    return !!frost && frozen >= frost.last && (!past?.wet || past.still);
  }
  /** 冷了才去算冰块和裂纹，水没变就不重算 */
  private freeze(sudden = false) {
    this.past?.freeze(sudden);
    [this.bed, this.top].forEach((m, i) => (m.material = this.looks[i][this.frozen > 0 ? 1 : 0]));
    this.falls.chill(this.frozen);
    /* 已经冻着的时候水变了：冰和水要对得上，当场算好 */
    if (sudden || this.frozen > 0) this.bake(Infinity);
  }
  private baking?: { of: Basin; steps: Generator<void, Frost> };
  /** 算到点就停。返回算好了没有 */
  private bake(until: number) {
    const b = this.shown,
      { inner } = this;
    if (!b || this.iced === b || !(this.cold.ice || this.frozen || until !== Infinity)) return true;
    if (this.baking?.of !== b) this.baking = { of: b, steps: frosting(b) };
    let q = this.baking.steps.next();
    while (!q.done && performance.now() < until) q = this.baking.steps.next();
    if (!q.done) return false;
    this.baking = undefined;
    this.iced = b;
    const f = (this.frost = q.value),
      { map, at } = frostMap(f, b.w, b.h, this.sheet!);
    inner.uFrostMap.value?.dispose();
    inner.uFrostMap.value = map;
    inner.uFrostAt.value.copy(at);
    return true;
  }
  /** 每帧画之前：把倒影画好。镜头里看不见水就不画 */
  reflect() {
    const { mirror, past } = this;
    if (!mirror) return;
    if (!this.wet && !past?.wet) return mirror.drop();
    /* 谁都不要倒影，就不多画那一遍 */
    if (pondUniforms.uShow.value <= 0.01 || !this.reflects) return mirror.drop();
    if (!this.seen) return;
    const at = this.watched();
    if (!at) return;
    const soft = [this.basin ?? this.shown, this.past?.basin].every(
      (b) => !b || b.pools.every((p) => p.look.blur >= 0.35),
    );
    mirror.frame(at.level, at.far, soft && shared.uSkyK.value.w < 0.02);
  }
  private get reflects() {
    return [this.basin ?? this.shown, this.past?.basin].some((b) =>
      b?.pools.some((p) => p.look.mirror > 0.01),
    );
  }
  /** 镜头里有没有水 */
  private get seen(): boolean {
    const c = this.stage.camera;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    return [this, this.past!].some((w) => w.wet && this.frustum.intersectsSphere(w.sphere));
  }
  /** 镜头正看着的那片水多高、离镜头多远：挑画面正中偏下最近的那一处 */
  private watched() {
    const e = this.stage.camera.matrixWorld.elements,
      far = Math.max(0.6, Math.min(9, e[13] / Math.max(0.12, e[9] + 0.12))),
      [x, z] = [e[12] - e[8] * far, e[14] - e[10] * far];
    let least = Infinity,
      found: { level: number; far: number } | undefined;
    for (const b of [this.basin ?? this.shown, this.past?.basin ?? this.past?.shown])
      for (const p of b?.pools ?? [])
        for (let i = 0; i < p.beads.length; i += p.shore ? 7 : 3) {
          const q = p.beads[i],
            d = Math.hypot(q.x - x, q.z - z) - q.r;
          if (d >= least) continue;
          const level = b!.at(q.x, q.z)?.level;
          if (level === undefined) continue;
          least = d;
          found = { level, far: Math.hypot(q.x - e[12], q.z - e[14], level - e[13]) + q.r };
        }
    return found;
  }
  /** 水全没了：地面整块接回来 */
  private dry() {
    this.swell?.calm();
    this.group.visible = false;
    this.from = this.to = this.shown = undefined;
    /* 接出去的收干净了：草坡的地面不用再给它让 */
    if (!this.past) this.maps.uPoolAt.value.set(0, 0, 0, 0);
    this.maps.uPoolGo.value.z = 0;
    this.give(false);
  }
  /** (x, z) 上的水再过多少毫秒才退掉。没有水、或者水还在，就是 0：草和地面照着它晚一点长回来 */
  leaves(x: number, z: number): number {
    const later = this.past?.leaves(x, z);
    if (later) return later;
    const s = this.shown;
    if (!s || !this.from || !this.to || this.quick) return 0;
    const i = Math.round((x - s.x0) / s.cell),
      j = Math.round((z - s.z0) / s.cell),
      k = j * s.w + i;
    if (i < 0 || j < 0 || i >= s.w || j >= s.h || this.from[k] <= -BANK || this.to[k] > -BANK) return 0;
    const share = clamp((this.from[k] + BANK) / (this.from[k] - this.to[k]));
    return Math.max(0, this.began + easeOutOf(share) * EBB - performance.now());
  }
  /** 织网：只留水和岸坡用得到的格子 */
  private weave({ w, h, cell, dist }: Basin, from?: Float32Array) {
    const { W } = this.sheet!,
      bed = this.bed.geometry.index!,
      top = this.top.geometry.index!,
      I = bed.array as Uint32Array,
      J = top.array as Uint32Array,
      least = -BANK - cell * 1.5,
      wide = Math.ceil(w / COARSE),
      wet = new Uint8Array(wide * Math.ceil(h / COARSE)),
      quad = (l: Uint32Array, n: number, k: number, x: number, z: number) => {
        l[n] = k;
        l[n + 1] = l[n + 4] = k + z;
        l[n + 2] = l[n + 3] = k + x;
        l[n + 5] = k + z + x;
      };
    /* 哪几大块离岸够远。还在变的时候，原来的岸和要去的岸都得离得远 */
    const [cols, rows] = [Math.floor((w - 1) / SLAB), Math.floor((h - 1) / SLAB)],
      flat = new Uint8Array(cols * rows).fill(1),
      isFlat = (u: number, v: number) => u >= 0 && v >= 0 && u < cols && v < rows && !!flat[v * cols + u];
    for (let v = 0; v < rows; v++)
      for (let u = 0; u < cols; u++)
        for (let j = v * SLAB; flat[v * cols + u] && j <= (v + 1) * SLAB; j++)
          for (let i = u * SLAB; i <= (u + 1) * SLAB; i++)
            if (dist[j * w + i] < FLAT || (from && from[j * w + i] < FLAT)) flat[v * cols + u] = 0;
    let n = 0;
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        if (isFlat((i / SLAB) | 0, (j / SLAB) | 0)) {
          wet[((j / COARSE) | 0) * wide + ((i / COARSE) | 0)] = 1;
          continue;
        }
        const k = j * w + i;
        let most = Math.max(dist[k], dist[k + 1], dist[k + w], dist[k + w + 1]);
        if (from) most = Math.max(most, from[k], from[k + 1], from[k + w], from[k + w + 1]);
        if (most <= least) continue;
        quad(I, n, j * W + i, 1, W);
        n += 6;
        if (most > -BANK * 0.6) wet[((j / COARSE) | 0) * wide + ((i / COARSE) | 0)] = 1;
      }
    /* 大块从正中往四边铺成扇子。挨着密格子的那条边，一格一格都要踩到，不然中间会裂开细缝 */
    for (let v = 0; v < rows; v++)
      for (let u = 0; u < cols; u++) {
        if (!isFlat(u, v)) continue;
        const [x, z] = [u * SLAB, v * SLAB],
          mid = (z + SLAB / 2) * W + x + SLAB / 2;
        for (const [near, k, step] of [
          [isFlat(u, v + 1), (z + SLAB) * W + x, 1],
          [isFlat(u + 1, v), (z + SLAB) * W + x + SLAB, -W],
          [isFlat(u, v - 1), z * W + x + SLAB, -1],
          [isFlat(u - 1, v), z * W + x, W],
        ] as const) {
          const wideStep = near ? SLAB : 1;
          for (let q = 0; q < SLAB; q += wideStep) {
            I[n++] = mid;
            I[n++] = k + q * step;
            I[n++] = k + (q + wideStep) * step;
          }
        }
      }
    const show = (m: T.Mesh, idx: T.BufferAttribute, count: number) => {
      m.geometry.setDrawRange(0, count);
      idx.clearUpdateRanges();
      idx.addUpdateRange(0, count);
      idx.needsUpdate = true;
    };
    show(this.bed, bed as T.BufferAttribute, n);
    n = 0;
    for (let j = 0; j < h - 1; j += COARSE)
      for (let i = 0; i < w - 1; i += COARSE) {
        if (!wet[(j / COARSE) * wide + i / COARSE]) continue;
        quad(J, n, j * W + i, Math.min(COARSE, w - 1 - i), Math.min(COARSE, h - 1 - j) * W);
        n += 6;
      }
    show(this.top, top as T.BufferAttribute, n);
  }
  private tick(dt: number) {
    const { past } = this,
      was = past!.wet;
    let more = [past!.step(), this.step()].some((v) => v);
    if (was && !past!.wet && this.basin) this.sew(this.basin);
    /* 草坡收回来的时候，边上的水帘等外面的水走完了再挂下来 */
    const go = this.maps.uPoolGo.value,
      want = this.fold ? 1 : 0;
    if (this.basin && go.z !== want) {
      go.z = want ? 1 : Math.max(0, go.z - dt * 4);
      if (go.z !== want) return true;
    }
    if (this.wet && this.freezing(dt)) more = true;
    for (const w of [this, past!]) if (w.brim?.tick(w.basin)) more = true;
    if (this.wet) {
      this.stir(dt);
      this.splash!.melt(this.frozen);
      if (this.swell!.tick(dt)) more = true;
    }
    if (this.splash!.tick(dt)) more = true;
    if (!this.going || !this.wet || this.still) return more;
    /* 镜头里看不见水，就不用一直画 */
    if (!this.seen) return more;
    /* 两张水面走同一个钟，缝两边的水纹才接得上 */
    past!.maps.uPoolGo.value.x = this.maps.uPoolGo.value.x += dt;
    const b = pondUniforms.uBreeze.value;
    b.w += (this.blow - b.w) * (1 - Math.exp(-dt * 0.8));
    b.z += dt * 0.022 * b.w;
    const g = this.guests?.();
    if (g) {
      this.adrift!.fall(g.autumn);
      this.adrift!.tick(dt, g.push, (x, z) => this.solid(x, z));
    }
    return true;
  }
  /** 正在漫开、退掉的，往前推一步。返回还要不要接着画 */
  private step() {
    const s = this.shown;
    if (!s || !this.from) return false;
    const ms = performance.now() - this.began,
      more = this.fill(s, ms);
    if (!this.basin) this.maps.uPoolGo.value.z = clamp(ms / 180);
    if (more) return true;
    if (!this.basin) {
      this.dry();
      return true;
    }
    this.from = this.to = undefined;
    for (const t of [this.sheet!.a, this.sheet!.b]) t.rest();
    this.weave(s);
    return false;
  }
  get triangles(): number {
    return this.group.visible
      ? [this.bed, this.top].reduce((n, m) => n + m.geometry.drawRange.count / 3, this.falls.triangles) +
          (this.past?.triangles ?? 0)
      : 0;
  }
}
/**
 * 把新图 b 撑大，也罩得住原来的水 old：退水时旧的那一片才看得见。
 * 新图上没有水的地方，高低、颜色都照旧的填，只是已经不算有水了
 */
const spread = (b: Basin, old: Basin): Basin => {
  const { cell } = b;
  if (cell !== old.cell) return b;
  const x0 = Math.min(b.x0, old.x0),
    z0 = Math.min(b.z0, old.z0),
    w = Math.round((Math.max(b.x0 + b.w * cell, old.x0 + old.w * cell) - x0) / cell),
    h = Math.round((Math.max(b.z0 + b.h * cell, old.z0 + old.h * cell) - z0) / cell),
    out = { ...b, x0, z0, w, h, dist: new Float32Array(w * h).fill(FAR), along: new Float32Array(w * h) },
    layers = [old, b].map(
      (s) => [s, Math.round((s.x0 - x0) / cell), Math.round((s.z0 - z0) / cell)] as const,
    );
  for (const [key, n] of [
    ["level", 1],
    ["ground", 1],
    ["deep", 1],
    ["flow", 2],
    ["way", 3],
    ["along", 1],
    ["dist", 1],
  ] as const) {
    const a = key === "dist" || key === "along" ? out[key] : (out[key] = new Float32Array(w * h * n));
    for (const [s, u, v] of layers) {
      if (s === old && (key === "dist" || key === "along")) continue;
      for (let j = 0, k = 0; j < s.h; j++)
        for (let i = 0; i < s.w; i++, k++) {
          if (s === b && b.dist[k] <= FAR) continue;
          const o = ((j + v) * w + i + u) * n;
          for (let q = 0; q < n; q++) a[o + q] = s[key][k * n + q];
        }
    }
  }
  /* 颜色隔几格一份：新水的地方照新的，别处照旧的 */
  const [cols, rows] = [tintsIn(w), tintsIn(h)];
  out.ink = new Float32Array(cols * rows * INKS);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      for (const [s, u, v] of layers) {
        const x = (i * TINT - u) / TINT,
          z = (j * TINT - v) / TINT,
          [n, m] = [tintsIn(s.w), tintsIn(s.h)];
        if (s === b && (x < -1 || z < -1 || x > n || z > m)) continue;
        const o = (within(z, m) * n + within(x, n)) * INKS;
        out.ink.set(s.ink.subarray(o, o + INKS), (j * cols + i) * INKS);
      }
  return out;
};
const within = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(v)));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 离岸 d 的地方关上时是多少：最宽的那里也正好收拢 */
const shut = (d: number, reach: number) => Math.min(-BANK - 0.01, d - reach - BANK - 0.02),
  easeIn = (t: number) => t * t * (3 - 2 * t),
  /** easeIn 反过来：走到这么多，用掉了几成时间 */
  easeOutOf = (e: number) => 0.5 - Math.sin(Math.asin(1 - 2 * e) / 3);
/** 这只脚够不够得着水的图 */
const inside = ({ x0, z0, w, h, cell }: Basin, f: Foot) => {
  const R = Math.max(f.rx, f.rz) + 0.22;
  return f.x + R > x0 && f.z + R > z0 && f.x - R < x0 + w * cell && f.z - R < z0 + h * cell;
};
