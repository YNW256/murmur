import * as T from "three";
import { dice } from "../kit/clay";
import { shared } from "../material/shared";
import { crownWind } from "../material/things";
import { calm } from "../motion/tween";
import type { GrassSet, LifeSet } from "../params";
import type { Stage } from "../stage";
import { TAGS } from "../things/rack";
import type { Things } from "../things/things";
import type { Block, Values } from "../things/types";
import type { Basin } from "../water/basin";
import { Litter } from "./bits";
import { Bugs, type Head, type Scare } from "./bugs";
import { Cloths } from "./cloth";
import { Cushion } from "./cushion";
import { Fishes } from "./fish";
import { tintFlat } from "./flat";
import { Fire } from "./fire";
import { habitOf, inksOf, stemCode, type Litter as Shed } from "./habits";
import { Hand } from "./hand";
import { Smoke } from "./smoke";
import { Sparks } from "./sparks";
import { BODY, Sway, type Kind, type Unit } from "./sway";
import { GALE, Wade } from "./wade";
import type { Stem, Stir } from "../water/swell";

/** 外面的世界：现在的数、风、球、水、地面。由 app/alive.ts 给 */
export type Around = {
  stage: Stage;
  things: Things;
  /** 现在的数 */ now(): {
    life: LifeSet;
    grass: GrassSet;
    kit: Values;
    blowing: boolean;
    hand: boolean;
    /** 秋意几成 */ autumn: number;
    /** 积雪几成 */ snow: number;
  };
  /** 白天几成 */ day(): number;
  /** 球：没放就是空的 */ ball():
    { x: number; y: number; z: number; r: number; vx: number; vz: number } | undefined;
  hand(): Scare | undefined;
  /** 屏幕上这一点是不是指着球 */ onBall(x: number, y: number): boolean;
  /** 手机上当手用的是哪根手指 */ palm(): number | undefined;
  /** 吊床里兜着球，手推了一把床：球也跟着走，米每秒 */ stir(vx: number, vz: number): void;
  /** 场上有没有站着的秆子（麦子、花） */ stand(some: boolean): void;
  water(): { basin?: Basin; going: boolean };
  /** 从 from 这么高掉下来，(x, z) 这里会落在多高。落到外面去了就是空的。skip 那一件不算 */
  land(x: number, z: number, from: number, skip: string): number | undefined;
  /** 推水一把，见 water/swell.ts */ push?(s: Stir): void;
  /** 站在水里、照着触摸的场倒的秆子换了 */ plant?(l: Stem[]): void;
  /** 它们这一阵都在晃：接下来 s 秒，水去问它们晃得多快 */ rush?(s: number): void;
  /** 落在水上了：接着漂。leaf 是叶子（1）还是花瓣（0）。返回收下了没有 */
  afloat?(x: number, z: number, size: number, ink: T.Color, leaf: 0 | 1): boolean;
  /** 从 from 这么高往下，最先碰到的东西多高 */ top(x: number, z: number, from: number): number | undefined;
  /** 这一点的地面多高 */ floor(x: number, z: number): number;
};
/** 再远就看不清了，不用管，米 */
const FAR = 17,
  M = new T.Matrix4(),
  INK = new T.Color(),
  P = new T.Vector3(),
  NOWAY = new T.Vector3(),
  cell = (x: number, z: number) => Math.round(x * 5) * 4096 + Math.round(z * 5),
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * 让摆着的东西活起来：碰到会晃、会掉花瓣叶子，挂着的会荡，门会让球过去；
 * 空气里有花瓣、炊烟、蝴蝶、蜻蜓，水里有鱼影。
 * 场上什么都没摆时，整段跳过；系统里选了减少动态效果，也整段跳过。
 */
export class Life {
  readonly sway = new Sway();
  readonly cloths = new Cloths();
  /** 球碰上布、蘑菇、跷跷板。touch/play.ts 每走一小步来问一次 */ readonly cushion = new Cushion(
    this.cloths,
    this.sway,
  );
  readonly sparks: Sparks;
  readonly fire = new Fire(this);
  readonly hand: Hand;
  /** 正在摆东西的时候，手从上面划过不理。界面用 */ handsOff = false;
  readonly litter: Litter;
  readonly smoke: Smoke;
  readonly bugs: Bugs;
  readonly fish: Fishes;
  /** 水里会晃的东西怎么带动水 */ readonly wade = new Wade(this);
  private owned = new Map<string, Unit[]>();
  private blocks = new Map<Block, string>();
  /** 软的、会自己掉东西的，各列一份：草坡上有上千件，不能每帧都从头翻 */ private soft: Unit[] = [];
  private shedders: Unit[] = [];
  /** 走了多久，秒 */ time = 0;
  private doors: Unit[] = [];
  private hung: Unit[] = [];
  /** 会跟着风转的、火苗、浮着的、气球、躺着转的盘子 */ private vanes: Unit[] = [];
  private boats: Unit[] = [];
  private airs: Unit[] = [];
  private plates: Unit[] = [];
  private basin?: Basin;
  private pads: Head[] = [];
  private heads: Head[] = [];
  /** 等着放出去的，一帧只放几片，免得一下子算太多 */ private queue: (() => void)[] = [];
  readonly luck = dice(20261224);
  /** 风吹到几成：开关时慢慢起、慢慢停 */ private pace = 0;
  private live = false;
  /** 这一刻的数，每帧问一次 */ n: ReturnType<Around["now"]>;
  /** 当场再问一次 */
  ask() {
    return (this.n = this.o.now());
  }
  /** 着色器备好了没有 */ private ready = false;
  private frustum = new T.Frustum();
  private ball0 = new T.Sphere();
  constructor(readonly o: Around) {
    this.n = o.now();
    this.sparks = new Sparks(o.stage);
    this.litter = new Litter(o.stage);
    this.smoke = new Smoke(o.stage);
    this.bugs = new Bugs(o.stage);
    this.fish = new Fishes(o.stage);
    this.bugs.perch = o.top;
    this.bugs.onDip = (x, z) => this.fish.ripple(x, z, 0.11);
    this.hand = new Hand(this);
    if (calm) return;
    this.hand.listen();
    o.things.stemOf = (p, m, leafy) => {
      if (!leafy || !habitOf(p.asset)?.stem) return 0;
      const b = leafy.boundingBox ?? (leafy.computeBoundingBox(), leafy.boundingBox!);
      return stemCode(p.asset, b.max.y * m.elements[5], p.laid.feel);
    };
    o.things.onFresh = (f) => {
      this.stale = true;
      /* 两个编号挤在一个数里，things/rack.ts 再分开 */
      return this.sway.claim(f) + TAGS * this.cloths.claim(f);
    };
    o.stage.movers.push((dt) => this.tick(dt));
  }
  /** 场上换了东西。真正重新数一遍等到下一次要用的时候：东西可能分几帧才搭完 */
  settle() {
    this.stale = !calm;
  }
  private stale = false;
  /** 每个炉子：房子几时盖好，几时点着（按烟的钟） */
  private hearths = new Map<string, { built: number; lit?: number }>();
  private count() {
    if (!this.stale) return;
    this.stale = false;
    const { sway } = this,
      { list } = this.o.things;
    sway.settle(list);
    this.float();
    this.o.plant?.(this.wade.settle(sway.units.values(), list));
    sway.pair();
    this.cloths.settle(list, sway.units.values());
    this.cushion.settle();
    const ball = this.o.ball();
    if (ball && this.cushion.scorched(ball)) this.o.stir(0, 0);
    const of = (k: Kind) => [...sway.units.values()].filter((u) => u.kind === k);
    this.vanes = of("vane");
    this.fire.list = of("flame");
    this.boats = of("boat");
    this.airs = of("float");
    this.plates = of("wheel").filter((u) => Math.abs(u.axis.y) > 0.7);
    /* 调过的软硬、晃多久：一块都没换时没人来认领，在这里跟上 */
    const feel = new Map(list.map((p) => [p.id, p.laid.feel]));
    for (const l of [sway.units.values(), this.cloths.all])
      for (const u of l) {
        const f = feel.get(u.owner);
        u.give = f?.give ?? 1;
        u.linger = f?.linger ?? 1;
        if ("firm" in u) u.firm = f?.firm ?? 0.5;
      }
    this.beds.clear();
    this.brim = -Infinity;
    for (const [x, y, z, h] of this.o.things.stems()) {
      for (const dx of [-0.16, 0, 0.16])
        for (const dz of [-0.16, 0, 0.16]) {
          const k = cell(x + dx, z + dz);
          this.beds.set(k, Math.max(this.beds.get(k) ?? -Infinity, y + h));
        }
      this.brim = Math.max(this.brim, y + h);
    }
    this.o.stand(this.beds.size > 0);
    this.owned.clear();
    this.doors = [];
    this.hung = [];
    this.heads = [];
    this.soft = [];
    this.shedders = [];
    for (const u of sway.units.values()) {
      const l = this.owned.get(u.owner);
      if (l) l.push(u);
      else this.owned.set(u.owner, [u]);
      if (u.habit.soft) this.soft.push(u);
      if (u.habit.litter?.some((l) => l.every || l.kind === "leaf")) this.shedders.push(u);
      if (u.kind === "door") this.doors.push(u);
      if (u.kind === "hang") this.hung.push(u);
      if (u.habit.bloom && u.half.y > 0.05)
        this.heads.push({
          x: u.mid.x,
          y: u.top - 0.03,
          z: u.mid.z,
          r: Math.min(u.half.x, u.half.z) * 0.75,
          leafy: true,
        });
    }
    this.blocks.clear();
    const vents: T.Vector4[] = [],
      since: number[] = [],
      now = performance.now();
    let waiting = false;
    for (const p of list) {
      if (this.owned.has(p.id)) for (const b of p.laid.blocks ?? []) this.blocks.set(b, p.id);
      const e = p.laid.puts[0]?.m.elements;
      if (!p.laid.vents?.length || !e) continue;
      /* 房子长好了才生火：刚摆下的先等一等，不然烟比房子先到 */
      let h = this.hearths.get(p.id);
      if (!h) this.hearths.set(p.id, (h = { built: now + (p.late ?? 0) + 1100 }));
      if (h.built > now) {
        waiting = true;
        continue;
      }
      h.lit ??= this.smoke.time;
      for (const v of p.laid.vents) {
        vents.push(new T.Vector4(v.x, this.o.floor(e[12], e[14]) + v.y, v.z, v.r));
        since.push(h.lit);
      }
    }
    for (const id of this.hearths.keys()) if (!list.some((p) => p.id === id)) this.hearths.delete(id);
    this.smoke.set(vents, since);
    if (waiting)
      setTimeout(() => {
        this.stale = true;
        this.o.stage.requestRender();
      }, 1150);
    this.bugs.set(this.heads, this.pads);
    /* 第一次摆东西：趁还没有花瓣飘下来，先让显卡在后台把着色器备好，到时候才不会顿 */
    if (list.length && !this.ready) {
      this.ready = true;
      const { stage } = this.o;
      /* 只备这几样自己的。刚打开网页时让一让，别和开场抢显卡 */
      setTimeout(
        () => stage.brewSome((name) => name.startsWith("life")),
        Math.max(300, stage.opened + 2400 - performance.now()),
      );
    }
  }

  /** 船、荷叶：底下有水才浮着晃，搁在岸上就是一件沉东西。跷跷板量一下最多能翘多少 */
  private float() {
    const { basin } = this.o.water();
    for (const u of this.sway.units.values()) {
      if (u.habit.boat && (u.kind === "boat" || u.kind === "rock" || u.kind === "root")) {
        const w = basin?.at(u.x, u.z);
        u.kind = w && w.d > 0 ? "boat" : u.habit.stiff ? "rock" : "root";
      }
      if (u.kind === "tip")
        u.reach = Math.max(
          Math.abs(u.slope),
          Math.asin(Math.min(0.9, (u.y - this.o.floor(u.x, u.z)) / Math.max(0.1, u.room))),
        );
    }
  }

  /* ---------- 风 ---------- */
  /** (x, z) 这里此刻风多大。和草浪是同一道浪，走到哪哪就动 */
  gust(x: number, z: number) {
    const s = this.n.grass,
      a = (s.windDirection * Math.PI) / 180,
      c = Math.cos(a),
      n = Math.sin(a),
      across = -x * n + z * c,
      phase = (x * c + z * n - shared.uWindWent.value) / s.windLength + 0.035 * Math.sin(across * 2.1),
      gap = Math.abs(((((phase - 0.25 + 0.5) % 1) + 1) % 1) - 0.5) * s.windLength,
      half = Math.min(s.windWidth, s.windLength) / 2,
      t = clamp((gap - half * 0.3) / (half * 0.7));
    return s.wind * (0.18 + s.windGust * (1 - t * t * (3 - 2 * t))) * this.pace;
  }
  /** 最大的那一阵风比“大风”还大多少。微风是 0 */
  get gale() {
    const s = this.n.grass;
    return Math.max(0, s.wind * (0.18 + s.windGust) * this.pace - GALE);
  }
  get way(): [number, number] {
    const a = (this.n.grass.windDirection * Math.PI) / 180;
    return [Math.cos(a), Math.sin(a)];
  }

  /* ---------- 碰到 ---------- */
  /** 球撞上了一块，speed 是撞上去的速度，(nx, nz) 从那一块指向球 */
  hit(b: Block, speed: number, nx: number, nz: number) {
    this.count();
    const owner = this.blocks.get(b),
      much = (this.n = this.o.now()).life.shake;
    if (!owner || speed < 0.12 || much <= 0) return;
    const x = "x" in b ? b.x : 0,
      z = b.z,
      all = this.owned.get(owner)!;
    for (const u of all) {
      if (!BODY.has(u.kind) && u.kind !== "rod") continue;
      /* 绿篱是一截一截的：离得近的晃得厉害 */
      const near = Math.exp(-((Math.hypot(u.x - x, u.z - z) / 0.7) ** 2));
      if (near < 0.05) continue;
      if (u.cool > this.time && speed < 1) continue;
      u.cool = this.time + 0.16;
      const k = near * much * u.habit.give * 1.15 * Math.min(2.4, speed ** 0.85);
      this.sway.kick(u, -nx * k, -nz * k, clamp(speed * 0.55) * u.habit.rustle * near * Math.min(1.4, much));
      /* 球撞在树干底下：杆子闷闷地一震，震到树冠上才晃开 */
      this.sway.bump(u, -nx * k * 0.5, -nz * k * 0.5);
      if (u.kind === "boat") {
        /* 撞在船头，船头就让开 */
        this.sway.twirl(u, clamp((-(z - u.z) * nx + (x - u.x) * nz) * speed * 1.4, -0.8, 0.8) * much);
      }
      if (u.kind === "float") this.sway.squash(u, clamp(speed * 0.3) * much);
      if (speed > 0.35) {
        this.shed(u, clamp(speed / 2.4) * near, -nx, -nz);
        this.flurry(
          u.mid.x,
          u.top - u.half.y * 0.3,
          u.mid.z,
          Math.max(u.half.x, u.half.z) * 0.8,
          clamp(speed / 2.4) * near,
          u.owner,
        );
      }
    }
    this.o.stage.requestRender();
  }
  /** 站着秆子的地方：每二十厘米一格，梢头多高；全场最高的在哪 */ private beds = new Map<number, number>();
  private brim = -Infinity;
  /**
   * 视线先碰到哪一株的梢头：麦子半米高，光标点在穗上，手就该在穗那里，不在它背后的地上。
   * 没碰到就是空的
   */
  tall(ray: T.Ray): T.Vector3 | undefined {
    const { origin: o, direction: d } = ray;
    if (!this.beds.size || d.y > -0.02) return undefined;
    let t = Math.max(0, (this.brim - o.y) / d.y);
    const step = 0.08 / Math.max(0.25, Math.hypot(d.x, d.z));
    for (let n = 0; n < 60; n++, t += step) {
      const [x, y, z] = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t],
        top = this.beds.get(cell(x, z));
      /* 从顶上往下三成以内算碰到了梢头；再低就是钻到秆子中间去了，也算 */
      if (top !== undefined && y <= top) return new T.Vector3(x, y, z);
      if (y < this.brim - 3) return undefined;
    }
    return undefined;
  }
  /** 门会自己推开，球过得去 */
  passes(b: Block) {
    return !calm && b.t === "post" && !!b.door && this.o.now().life.shake > 0;
  }
  /** 摇下来几片。power 是多使劲，(x, z) 往哪甩 */
  shed(u: Unit, power: number, x: number, z: number) {
    const { life, kit } = this.n;
    if (!u.habit.litter || life.fall <= 0) return;
    const stock = Math.min(1, u.stock + (this.time - u.shook) * 0.12),
      some = Math.min(2, life.fall * 2) * stock;
    for (const l of u.habit.litter) {
      const want = l.many * power ** 1.2 * some,
        n = Math.floor(want + this.luck());
      if (n < 1) continue;
      const inks = inksOf(u.asset, l, kit, undefined, +u.owner.split("~")[1] || undefined);
      if (inks.length) for (let i = 0; i < n; i++) this.queue.push(() => this.let(u, l, inks, power, x, z));
    }
    /* 摇一次少一点，歇一会儿又长回来 */
    u.stock = stock * (1 - 0.38 * power);
    u.shook = this.time;
  }
  /** 积着雪的一抖，掉下一小片来。(x, y, z) 是抖的地方，wide 是多大一片 */
  flurry(x: number, y: number, z: number, wide: number, power: number, owner: string) {
    const { snow } = this.n;
    if (snow < 0.2 || power < 0.15) return;
    const r = this.luck,
      n = Math.round(2 + 7 * power * Math.min(1, snow * 1.4));
    for (let i = 0; i < n; i++)
      this.queue.push(() => {
        const a = r() * 6.283,
          q = Math.sqrt(r()) * wide,
          at = new T.Vector3(x + Math.cos(a) * q, y + r.of(-0.02, 0.05), z + Math.sin(a) * q),
          dx = Math.cos(a) * r.of(0.02, 0.14),
          dz = Math.sin(a) * r.of(0.02, 0.14),
          down = Math.max(0.08, at.y - this.o.floor(at.x, at.z));
        this.litter.add({
          kind: "petal",
          at,
          wait: r() * 0.25,
          dx,
          dz,
          fall: down / r.of(0.7, 1.1) + 0.2,
          stay: r.of(0.4, 1.2),
          land: this.o.land(at.x + dx, at.z + dz, at.y, owner) ?? at.y - down,
          size: r.of(0.018, 0.04),
          ink: INK.set("#f4f8ff"),
          seed: r(),
        });
      });
  }
  /** 放一片下来。power 是 0 就是自己飘落的 */
  private let(u: Unit, l: Shed, inks: string[], power: number, x: number, z: number) {
    const r = this.luck,
      { mid, half } = u,
      fruit = l.kind === "fruit",
      fluff = l.kind === "fluff",
      a = r() * 6.283,
      /* 多半从外面和下半边掉：里面的看不见，上面的要掉很久 */
      y = fluff ? r.of(0.55, 0.95) : fruit ? r.of(-0.6, -0.25) : r.of(-0.6, 0.45),
      q = Math.sqrt(1 - y * y) * (fruit ? 0.86 : r.of(0.86, 1.02)),
      at = new T.Vector3(
        mid.x + Math.cos(a) * half.x * q,
        mid.y + y * half.y,
        mid.z + Math.sin(a) * half.z * q,
      ),
      wind = this.gust(at.x, at.z),
      [wx, wz] = this.way,
      size = l.size * r.of(0.8, 1.15) * clamp(u.size, 0.6, 1.5),
      /* 一秒掉多少米 */
      sink = { petal: 0.4, leaf: 0.55, thin: 0.68, fluff: 0.2, fruit: 1 }[l.kind] * r.of(0.85, 1.2),
      drift = { petal: 1.5, leaf: 1.05, thin: 0.95, fluff: 2.1, fruit: 0 }[l.kind] * wind,
      far = fruit ? r.of(0.16, 0.34) : r.of(0.02, 0.16) + power * r.of(0.05, 0.3),
      push = power * (fruit ? 0.12 : r.of(0.05, 0.3)),
      down = Math.max(0.1, at.y - this.o.floor(at.x, at.z));
    let fall = fluff ? r.of(4.5, 7) : fruit ? 1.05 : down / sink + 0.35;
    const dx = Math.cos(a) * far + x * push + wx * drift * fall + (fluff ? r.of(-0.2, 0.2) : 0),
      dz = Math.sin(a) * far + z * push + wz * drift * fall + (fluff ? r.of(-0.2, 0.2) : 0);
    let land = fluff ? at.y + r.of(0.35, 0.9) : this.o.land(at.x + dx, at.z + dz, at.y, u.owner),
      stay = fluff ? 0 : fruit ? r.of(3, 5) : r.of(2.5, 6);
    if (land === undefined) {
      /* 飘出地块了：接着往下掉，掉着掉着没了 */
      land = at.y - down - 0.8;
      fall += 0.9 / sink;
      stay = 0;
    } else if (fruit) land += size * 0.72;
    INK.set(r.pick(inks));
    const wait = power ? r() ** 1.7 * 0.6 : 0,
      pool = this.o.water().basin?.at(at.x + dx, at.z + dz);
    if (this.o.afloat && stay && !fruit && pool && pool.d > 0.01 && land < pool.level + 0.02) {
      /* 落到水上的，接着在水上漂 */
      const ink = INK.clone(),
        [x, z, leaf] = [at.x + dx, at.z + dz, l.kind === "petal" ? 0 : 1] as const;
      stay = 0;
      setTimeout(() => this.o.afloat!(x, z, size, ink, leaf), (wait + fall) * 1000 - 150);
    }
    this.litter.add({
      kind: l.kind,
      at,
      wait,
      dx,
      dz,
      fall,
      stay,
      land,
      size: fruit ? size : size * 1.05,
      ink: INK,
      seed: r(),
    });
  }
  /** 水里的谁在动：晃着的自己推水；手、球从秆子边上过，它们照着触摸的场倒，让水去问 */
  private stirred(dt: number, ball: ReturnType<Around["ball"]>, hand: Scare | undefined) {
    const { o, wade } = this;
    if (o.push) wade.tick(dt, (s) => o.push!(s));
    const was = this.passing,
      by = (p: { x: number; z: number } | undefined, q: { x: number; z: number } | undefined, r: number) =>
        !!p && !!q && Math.hypot(p.x - q.x, p.z - q.z) > 1e-3 && wade.near(p.x, p.z, r);
    if (by(hand, was.hand, 0.3) || by(ball, was.ball, (ball?.r ?? 0) + 0.12)) was.until = this.time + 3.2;
    was.hand = hand && { x: hand.x, z: hand.z };
    was.ball = ball && { x: ball.x, z: ball.z };
    if (this.time < was.until) o.rush?.(0.05);
  }
  private passing: {
    hand?: { x: number; z: number };
    ball?: { x: number; z: number };
    until: number;
  } = { until: -1 };
  /** 球挤进软的枝叶里：顺着让开，球走了弹回来 */
  private brush(ball: ReturnType<Around["ball"]>) {
    const much = Math.min(1.5, this.n.life.shake);
    for (const u of this.soft) {
      if (!ball || u.habit.stem) {
        /* 秆子站着的，球压过去照着触摸的场倒，这里只管掉花瓣 */
        if (ball && u.habit.stem) this.pass(u, ball);
        this.sway.lean(u, 0, 0);
        continue;
      }
      const dx = u.x - ball.x,
        dz = u.z - ball.z,
        R = ball.r + Math.max(u.half.x, u.half.z) * 0.75,
        d = Math.sqrt(dx * dx + dz * dz);
      if (d >= R || ball.y - ball.r > u.top || much <= 0) {
        this.sway.lean(u, 0, 0);
        continue;
      }
      const go = Math.hypot(ball.vx, ball.vz),
        deep = 1 - d / R,
        fast = clamp(go / 1.2),
        /* 停着的球往四周顶，滚着的球顺着滚的方向带 */
        ax = d > 0.01 ? dx / d : 0,
        az = d > 0.01 ? dz / d : 0,
        x = ax * (1 - fast * 0.5) + (go > 0.01 ? (ball.vx / go) * fast * 0.8 : 0),
        z = az * (1 - fast * 0.5) + (go > 0.01 ? (ball.vz / go) * fast * 0.8 : 0),
        k = Math.min(1, deep * 1.8) * 0.17 * Math.min(1.3, u.habit.give) * much;
      /* 滚过去的一路上，碰着的那几簇弹一下，走过了还在颤 */
      if (go > 0.3 && u.habit.wood)
        this.hand.pat(
          u,
          P.set(ball.x, Math.max(ball.y, u.y + u.half.y * 0.6), ball.z),
          ball.vx,
          ball.vz,
          0,
          fast,
          much,
          NOWAY,
        );
      if (!u.gx && !u.gz && go > 0.3) {
        u.shiver = Math.max(u.shiver, clamp(go * 0.6) * u.habit.rustle);
        if (u.cool <= this.time) {
          u.cool = this.time + 0.4;
          this.shed(u, clamp(go / 2.2), ball.vx / go, ball.vz / go);
        }
      }
      /* 小数点后面抖来抖去的不算动，不然停着的球会让页面一直画 */
      this.sway.lean(u, Math.round(x * k * 500) / 500, Math.round(z * k * 500) / 500);
    }
  }
  /** 球从花丛里挤过去：沙沙响几声，掉几片 */
  private pass(u: Unit, ball: NonNullable<ReturnType<Around["ball"]>>) {
    const go = Math.hypot(ball.vx, ball.vz);
    if (go < 0.3 || u.cool > this.time) return;
    const R = ball.r + Math.max(u.half.x, u.half.z) * 0.75;
    if ((u.x - ball.x) ** 2 + (u.z - ball.z) ** 2 > R * R || ball.y - ball.r > u.top) return;
    u.cool = this.time + 0.4;
    this.sway.kick(u, 0, 0, clamp(go * 0.6) * u.habit.rustle);
    this.shed(u, clamp(go / 2.2), ball.vx / go, ball.vz / go);
  }
  /** 门：球快到跟前就让开，人走了自己慢慢合上；真碰到门扇，门扇就贴着球转 */
  private hinge(u: Unit, ball: ReturnType<Around["ball"]>, on: boolean) {
    if (!ball || !on) return this.sway.open(u, 0);
    const c = Math.cos(u.yaw),
      s = Math.sin(u.yaw),
      rx = ball.x - u.x,
      rz = ball.z - u.z,
      lx = c * rx - s * rz,
      lz = s * rx + c * rz,
      long = Math.min(1.2, Math.hypot(u.half.x, u.half.z) * 2),
      far = Math.hypot(lx - clamp(lx, 0, long), lz),
      /* 正往门这边来 */
      come = -(lz * (s * ball.vx + c * ball.vz)) / Math.max(0.05, Math.abs(lz));
    if (ball.y - ball.r > u.top) return this.sway.open(u, 0);
    if (!u.wish) {
      if (far < ball.r + 0.1 + Math.max(0, come) * 0.32 && (come > 0.08 || far < ball.r + 0.03))
        this.sway.open(u, lz > 0 ? 1.75 : -1.75);
    } else if (far > ball.r + 0.42) this.sway.open(u, 0);
    /* 门扇贴着球 */
    const at = Math.atan2(-lz, lx),
      d = Math.hypot(lx, lz);
    if (d < long + ball.r) {
      const room = Math.asin(Math.min(1, (ball.r * 1.04) / Math.max(d, 0.01))),
        gap = Math.atan2(Math.sin(u.turn - at), Math.cos(u.turn - at));
      if (Math.abs(gap) < room && d > ball.r * 0.5) {
        const side = Math.abs(gap) < 0.02 ? Math.sign(u.wish || -at) : Math.sign(gap),
          to = at + side * room;
        if (Math.abs(to) < 2.1) {
          u.spin += (to - u.turn) * 6;
          u.turn = to;
          this.sway.wake(u);
        }
      }
    }
  }

  /* ---------- 每一帧 ---------- */
  sees = (x: number, y: number, z: number, r: number) => {
    const e = this.o.stage.camera.position;
    if ((x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2 > (FAR + r) ** 2) return false;
    this.ball0.center.set(x, y, z);
    this.ball0.radius = r;
    return this.frustum.intersectsSphere(this.ball0);
  };
  /** 往前走一步。返回还有没有在动的，没有的话页面就停下来不画 */
  tick(dt: number) {
    const { o, sway, litter } = this,
      water = o.water();
    if (water.basin !== this.basin) {
      this.basin = water.basin;
      this.pads = this.fish.set(water.basin);
      this.bugs.set(this.heads, this.pads);
    }
    this.count();
    if (!o.things.any && !this.live) return false;
    const n = (this.n = o.now()),
      { life, grass } = n,
      cam = o.stage.camera,
      ball = o.ball(),
      hand = o.hand();
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.pace += ((n.blowing ? 1 : 0) - this.pace) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs((n.blowing ? 1 : 0) - this.pace) < 0.01) this.pace = n.blowing ? 1 : 0;
    const [wx, wz] = this.way;
    /* 树冠的风和草是同一阵：往哪吹、多大，都跟着草的滑块走 */
    crownWind.uGust.value.set(wx, wz, 2.3, (0.02 * grass.wind) / 0.135);

    /* 碰到的 */
    this.time += dt;
    this.brush(ball);
    for (const u of this.doors) this.hinge(u, ball, life.shake > 0);
    for (const u of this.hung)
      this.dangle(u, this.cloths.all.some((s) => s.hang === u) ? undefined : ball, life.shake, wx, wz);
    this.stirs(dt, ball, life.shake, wx, wz);
    let more = sway.tick(dt);
    if (this.wade.some) this.stirred(dt, ball, hand);
    const rush = this.cloths.tick(dt);
    if (rush) {
      more = true;
      /* 影子跟着布走。布动得快时每帧都要重画：晚一帧，布就落进自己刚才的影子里，脏一块 */
      if (rush > 0.02) sway.moved += rush > 0.2 ? 0.013 : dt * 0.4;
    }
    if (this.sparks.tick(dt)) more = true;

    /* 自己飘落的。没有风就不飘，页面才停得下来 */
    if (this.pace > 0 && life.fall > 0 && grass.wind > 0) this.breeze(dt, life.fall);
    for (let i = 0; i < 2 && this.queue.length; i++) this.queue.shift()!();
    if (litter.tick(dt) || this.queue.length) more = true;

    /* 空气里、水里的 */
    const near: Scare[] = [];
    if (ball) near.push(ball);
    if (hand) near.push(hand);
    const force = grass.wind * (0.4 + grass.windGust * 0.45) * this.pace;
    if (this.smoke.tick(dt, life.smoke, [wx * force * 2.4, wz * force * 2.4], this.sees)) more = true;
    if (this.bugs.tick(dt, life.bugs, o.day(), near, [wx * force, wz * force], this.sees)) more = true;
    if (this.fish.tick(dt, water.going ? life.fish : 0, this.sees)) more = true;
    if (more) tintFlat(o.stage);
    /* 刚静下来：影子还停在晃着的某一刻，照站好的样子再画一遍 */ else if (this.live) sway.moved += 1;
    this.live = more;
    return more;
  }
  /** 布鼓起来，风向标跟着风，火让着手，船和荷叶让着球 */
  private stirs(dt: number, ball: ReturnType<Around["ball"]>, much: number, wx: number, wz: number) {
    const { n } = this,
      near = (v: number) => Math.round(v * 500) / 500;
    if (!ball) this.cushion.gone();
    this.hand.tick(dt, much);
    /* 压着雪的布鼓不起来 */
    const light = this.pace * Math.min(1.3, much) * Math.max(0, 1 - n.snow * 1.6);
    for (const s of this.cloths.all) {
      if (!s.how.belly) continue;
      const { x, y, z } = s.ball.center;
      if (this.pace > 0 && !this.sees(x, y, z, s.ball.radius)) continue;
      this.cloths.billow(s, dt, light > 0 ? (this.gust(x, z) / 0.1) * light : 0, wx, wz);
    }
    for (const u of this.vanes) {
      if (this.pace <= 0 || !this.sees(u.x, u.y, u.z, u.half.x)) {
        if (this.pace <= 0 && u.wish) this.sway.open(u, 0);
        continue;
      }
      /* 箭头迎着风来的那边，阵风一来左右摆一摆 */
      const t = shared.uWindWent.value,
        g = this.gust(u.x, u.z),
        a =
          Math.atan2(wz, -wx) -
          u.yaw +
          (0.22 * Math.sin(t * 1.7 + u.x * 3) + 0.16 * Math.sin(t * 4.1)) * Math.min(1, g * 5);
      this.sway.open(u, Math.atan2(Math.sin(a), Math.cos(a)));
    }
    for (const u of this.airs) {
      const g = this.gust(u.x, u.z) * 0.36 * much;
      this.sway.lean(u, near(wx * g), near(wz * g));
    }
    for (const u of this.boats) this.bob(u, ball, much, near);
    for (const u of this.fire.list) this.fire.lick(u, ball, much, wx, wz, dt, near);
    for (const u of this.plates) this.shoulder(u, ball, dt, much);
    this.hand.done();
  }
  /** 躺着转的大盘子（旋转木马）：球在台面上滚、擦着边过去，就带着它转起来 */
  private shoulder(u: Unit, ball: ReturnType<Around["ball"]>, dt: number, much: number) {
    if (!ball || much <= 0) return;
    const x = ball.x - u.x,
      z = ball.z - u.z,
      far = Math.hypot(x, z),
      low = ball.y - ball.r;
    if (far > u.half.x + ball.r * 0.6 || low > u.y + 0.2 || Math.hypot(ball.vx, ball.vz) < 0.15) return;
    /* 只有绕着圆心的那一份使得上劲 */
    const go = ((ball.vx * z - ball.vz * x) / Math.max(0.12, far * far)) * Math.sign(u.axis.y) * much,
      want = clamp(go, -4, 4);
    if (Math.abs(want) < 0.15 || (want * u.spin > 0 && Math.abs(want) < Math.abs(u.spin))) return;
    this.sway.twirl(u, (want - u.spin) * (1 - Math.exp(-dt * 7)));
  }
  /** 水上：球挨过来，荷叶往球那边一沉；球搁在木筏上，木筏歪过去一点 */
  private bob(u: Unit, ball: ReturnType<Around["ball"]>, much: number, near: (v: number) => number) {
    if (!ball || much <= 0) {
      this.sway.lean(u, 0, 0);
      return this.sway.press(u, 0);
    }
    const dx = ball.x - u.x,
      dz = ball.z - u.z,
      r = Math.max(u.half.x, u.half.z),
      d = Math.hypot(dx, dz),
      small = r < 0.3,
      k = clamp((r + (small ? ball.r * 0.8 : 0) - d) / Math.max(0.05, small ? ball.r : r * 0.4)),
      on = k > 0 && ball.y - ball.r < u.top + 0.1 && ball.y > u.y;
    this.sway.lean(
      u,
      on ? near((dx / (d || 1)) * k * (small ? 0.2 : (0.05 * d) / r)) : 0,
      on ? near((dz / (d || 1)) * k * (small ? 0.2 : (0.05 * d) / r)) : 0,
    );
    this.sway.press(u, on ? near(k * (small ? 0.012 : 0.01)) : 0);
  }
  /** 挂着的：风一阵一阵地推，球碰到也荡 */
  private dangle(u: Unit, ball: ReturnType<Around["ball"]>, much: number, wx: number, wz: number) {
    if (much <= 0) return this.sway.lean(u, 0, 0);
    const w = this.gust(u.x, u.z) * u.light;
    let x = wx * w * 0.42 * much,
      z = wz * w * 0.42 * much;
    if (u.light < 1) {
      if (ball) {
        /* 球在桥面上走偏了，那一边往下沉 */
        const [s, c] = [Math.sin(u.along), Math.cos(u.along)],
          [px, pz] = [ball.x - u.x, ball.z - u.z],
          across = px * s + pz * c,
          low = u.mid.y - u.half.y;
        if (
          Math.abs(px * c - pz * s) < Math.max(u.half.x, u.half.z) &&
          Math.abs(across) < 0.4 &&
          ball.y > low &&
          ball.y < u.y + ball.r
        ) {
          const k = Math.max(-0.07, Math.min(0.07, across * 0.55)) * much;
          x -= s * k;
          z -= c * k;
        }
      }
      return this.sway.lean(u, Math.round(x * 2000) / 2000, Math.round(z * 2000) / 2000);
    }
    if (ball) {
      const bx = u.x + u.dx * (u.y - u.mid.y),
        bz = u.z + u.dz * (u.y - u.mid.y),
        dx = bx - ball.x,
        dz = bz - ball.z,
        dy = u.mid.y - ball.y,
        d = Math.hypot(dx, dy, dz),
        R = ball.r + Math.min(u.half.x, u.half.z);
      if (d < R) {
        const k = ((R - d) / Math.max(0.1, u.y - u.mid.y)) * 1.1,
          l = Math.hypot(dx, dz) || 1;
        x += (dx / l) * k;
        z += (dz / l) * k;
      }
    }
    this.sway.lean(u, Math.round(x * 2000) / 2000, Math.round(z * 2000) / 2000);
  }
  /** 花树、秋树平时也飘几片：风越大越勤 */
  private breeze(dt: number, fall: number) {
    const { kit, autumn } = this.n;
    let sum = 0;
    const list: [Unit, Shed, number][] = [];
    for (const u of this.shedders) {
      for (const l of u.habit.litter!) {
        /* 入了秋，别的树也跟着落叶 */
        const every = l.every ?? (l.kind === "leaf" && autumn > 0.2 && !u.habit.soft ? 2.4 / autumn : 0);
        if (!every || !this.sees(u.mid.x, u.mid.y, u.mid.z, u.half.y + 0.5)) continue;
        const rate = ((fall * 2) / every) * (0.25 + this.gust(u.x, u.z) * 6) * 0.9;
        sum += rate;
        list.push([u, l, rate]);
      }
    }
    /* 一整片樱花林也只飘这么多，不然满屏都是 */
    const most = Math.min(1, 26 / Math.max(1, sum));
    for (const [u, l, rate] of list) {
      if (this.luck() >= rate * most * dt) continue;
      const inks = inksOf(u.asset, l, kit, undefined, +u.owner.split("~")[1] || undefined);
      if (inks.length) this.let(u, l, inks, 0, 0, 0);
    }
  }
  /** 光标停到一件东西上，它轻轻应一下：歪一点再回正，叶子抖一抖 */
  greet(owner: string) {
    const much = this.n.life.shake;
    if (much <= 0) return;
    const e = this.o.stage.camera.matrixWorld.elements,
      side = this.luck() < 0.5 ? -1 : 1;
    for (const u of this.sway.units.values()) {
      if (
        u.owner !== owner ||
        !(BODY.has(u.kind) || u.kind === "cap" || u.kind === "rod") ||
        Math.hypot(u.vx, u.vz) > 0.1
      )
        continue;
      const k =
        (u.kind === "hang" || u.kind === "cap" ? 1.3 : 0.34) * u.habit.give * Math.min(1.4, much) * side;
      this.sway.kick(u, e[0] * k, e[2] * k, 0.3 * u.habit.rustle);
    }
    this.o.stage.requestRender();
  }
  /** 水上过来一道波：从 (x, z) 往外传，浮着的叶子一片片跟着晃。k 是多大，1 是球从半空砸下来 */
  heave(x: number, z: number, k: number) {
    const { basin } = this.o.water(),
      much = this.n.life.shake;
    if (!basin || much <= 0) return;
    for (const u of this.sway.units.values()) {
      const dx = u.x - x,
        dz = u.z - z,
        d = Math.hypot(dx, dz);
      if (d > 1.6 || !u.wet || u.kind !== "boat") continue;
      /* 起伏由水面自己带着（glsl-sway.ts 的 bobbed），这里只给一点点：波过去了，船还会自己荡两下 */
      const push = k * much * Math.exp(-d * 1.7) * 0.4,
        /* 波走到那里要一会儿 */
        go = () => {
          this.sway.kick(u, (dx / (d || 1)) * push, (dz / (d || 1)) * push, 0);
          this.o.stage.requestRender();
        };
      if (d < 0.12) go();
      else setTimeout(go, (d / 0.75) * 1000);
    }
  }
  /** 刚从手里落到地上：枝叶跟着一颤，挂着的荡一下 */
  settled(owner: string) {
    this.count();
    const much = this.n.life.shake,
      a = this.luck() * 6.283;
    if (much > 0)
      for (const u of this.owned.get(owner) ?? []) {
        if (!BODY.has(u.kind) && u.kind !== "cap" && u.kind !== "rod") continue;
        const k =
          (u.kind === "hang" ? 1.1 : u.kind === "cap" ? 1.8 : 0.3) * u.habit.give * Math.min(1.4, much);
        this.sway.kick(u, Math.cos(a) * k, Math.sin(a) * k, 0.75 * u.habit.rustle);
      }
  }
  /** 测试用：全部站好，什么都不飘 */
  still() {
    this.hand.still();
    this.cushion.gone();
    this.sway.still();
    this.cloths.still();
    this.sparks.clear();
    this.litter.clear();
    this.queue = [];
  }
}
