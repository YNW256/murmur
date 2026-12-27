import * as T from "three";
import { zoneAt } from "../kit/clay";
import { allTris, panesOf } from "../kit/glazing";
import { glassMaterials } from "../material/glass";
import { roadPaint } from "../material/road-paint";
import { thingMaterials } from "../material/things";
import { drain } from "../motion/slices";
import { calm as quiet, outBack, outCubic } from "../motion/tween";
import { Sight } from "../sight";
import { paintPatina } from "../material/patina";
import { PLOT } from "../plot";
import type { Stage } from "../stage";
import { inWay } from "./aside";
import { Dye } from "./dye";
import { hullOf } from "./hull";
import { tideOf } from "./lot";
import { lieOn, partsOf, spotOf, type Part } from "./parts";
import { SLIDE, airOf, between, spanOf, stanceOf, stand, type Pose } from "./pose";
import { Rack, TAGS, type Dress } from "./rack";
import { OVER, Recoat } from "./recoat";
import type { Wear } from "./rehearsal";
import { Queue, shapes, type Kind, type Shape } from "./shapes";
import type { Block, Detail, Foot, Laid, Lamp, Piece, Put, Skin, World, Zone } from "./types";

/** 摆好的一样东西：用哪些零件，每个摆在哪 */
export type Placed = {
  id: string;
  pieces: Piece[];
  laid: Laid;
  /** 是哪一样，见 assets */ asset?: string;
  /** 晚多少毫秒再长出来 */ late?: number;
  /** 坡上自己成片长的，不是用户一件件摆的：离得远可以早一点换成粗的 */ mass?: boolean;
  /** 自己长的站在哪、多大、朝哪、第几个样子：点到它要换成摆件时照着写 */
  wild?: { x: number; z: number; r: number; yaw: number; seed: number };
};
/** 刚摆下的一块，交给 life 认领：它会不会动、该怎么动 */
export type Fresh = {
  of: Placed;
  put: Put;
  /** 在世界里的位置 */ m: T.Matrix4;
  /** 这一块的网格（远处那一级），量大小用 */ solid?: T.BufferGeometry;
  leafy?: T.BufferGeometry;
};

/** 场上的一块：属于哪样东西、现在长到几成 */
type Bit = {
  kind: Kind;
  m: T.Matrix4;
  tint: T.Color;
  /** 半径，米。算远近分级用 */ size: number;
  at: T.Vector3;
  reach: number;
  detail: Detail;
  /** 会动的东西在 life/sway 那张图里的编号，0 是不会动 */ tag: number;
  /** 原点离地多高，见 Put.split */ high: number;
  /** 零件加位置，认得出是不是同一块；spot 只有位置 */ sig: string;
  spot: string;
  /** 它在这一件里叫什么，见 Put.as */ as?: string;
  /** 正从哪儿挪过来，什么时候动身的 */ from?: Float32Array;
  moved: number;
  /** 见 Put.skin；coat 是第几次换的，影子用不着重画 */ skin?: Skin;
  coat: number;
  /** 第几块，全场不重样 */ no: number;
  /** 坡上自己长的，见 Placed.mass */ mass: boolean;
  /** 什么时候开始长，什么时候开始收 */ born: number;
  gone: number;
  /** 收走时往哪一点缩。没有就是自己的原点 */ pivot?: T.Vector3;
  /** 铺成一整片的：比第一块晚多少毫秒铺下去，收走时倒着来 */ wave: number;
  /** 正一块块地换料 */ recoat?: Recoat;
};
/** 场上的一件：它的每一块，和罩住它们的一个球 */
type Body = {
  id: string;
  bits: Bit[];
  ball: T.Sphere;
  /** 镜头再走多远，就要重新看一遍用哪级网格，见 step */ due: number;
  /** 上一次挑的时候在不在镜头里 */ seen: boolean;
  /** 什么时候全长完、全收完 */ until: number;
  /** 有树冠的才有：罩住树冠的球，看它挡不挡镜头 */ crown?: T.Sphere;
  /** 是不是长在草里的灌木，站在哪，见 placeOf */ lawn?: boolean;
  place?: "plot" | "wild";
  /** 给镜头让开了几成，1 是整棵缩没了 */ aside: number;
  yields: boolean;
  /** 被指着，亮起来几成 */ lit: number;
  /** 已经铺成了哪一片，见 lot.ts */ lot?: string;
  /** 用着什么料，见 Laid.coat */ coat?: string;
  /** 罩住它的几十个点，问到才算，见 outline */ hull?: T.Vector3[];
  /** 整件正在怎么动，绕着脚底 */ pose?: Pose;
  foot: T.Vector3;
  /** 什么时候换了个样子（按“随机”），编号也是那时候改的 */ turned?: number;
  /** 收走时一块要多久，毫秒 */ ebb: number;
};
/** 怎么换成新的样子 */
type Manner = {
  /** 当场换掉，不缩也不长 */ calm?: boolean;
  /** 场上本来就有它，只是改了 */ again?: boolean;
  /** 正一笔一笔画着 */ draw?: boolean;
  /** 从手里放下来的 */ drop?: Drop;
  /** 换颜色染多久，毫秒 */ dye?: number;
  /** 按“随机”换了个样子：还是那么大、还站在原地，再不像也一块块地换 */ turn?: boolean;
};
/** 从手里放下：手里那件离地多高。small 是手指点的，手里没有东西 */
export type Drop = { lift: number; small?: boolean };
/** 正等着零件造齐的一件。next 是等的时候又改成了什么 */
type Job = {
  p: Placed;
  how: Manner;
  steps: Generator<number | void, Part[]>;
  next?: { p: Placed; how: Manner };
};
/** 正一块接一块铺着的一整片：还没铺下去的，先铺的排在前面 */
type Paving = { body: Body; p: Placed; todo: Tile[] };
type Tile = { put: Put; kind: Kind; m: T.Matrix4; at: T.Vector3; sig: string; born: number };
/** 光标指着的那一点：是谁的、在哪、哪个部位、什么料（叶子没有料） */
export type Hit = { owner: string; at: T.Vector3; zone?: Zone; stuff?: number };
/** 还没轮到搭的一件 */
type Coming = { p: Placed; from: number; again: boolean };

const /** 镜头离墙至少多远，米 */ NOSE = 0.34,
  GROW = 620,
  SHRINK = 240,
  /** 整处换景时，旧东西沉下去慢一点，看得清 */ SINK = 380,
  /** 放下的灯多久亮起来。要比落地弹完（pose.ts 的 spanOf）短 */ LIGHTING = 480,
  /** 一整片收走比铺下去快多少 */ EBBING = 0.6,
  /** 每帧最多花多少毫秒搭东西、造网格 */ BUDGET = 5,
  /** 名字没变的一块，挪这么远以内才从原处挪过去，米 */ NEARBY = 0.9,
  /** 点一下换颜色，染多久；拖着调颜色时只留一点点，跟得上手 */ DYEING = 380,
  P = new T.Vector3(),
  M = new Float32Array(16),
  /** 被指着的那件亮多少，稍微偏暖 */ GLOW = new T.Color(1.36, 1.31, 1.17),
  LIT = new T.Color(),
  VP = new T.Matrix4(),
  FRUSTUM = new T.Frustum(),
  BOX = new T.Box3();
/** 平常用的三种材质。水里的倒影也用它们 */
const SEEN: Dress = {
  solid: () => thingMaterials().solid,
  leafy: () => thingMaterials().crown,
  wheel: () => thingMaterials().wheel(),
  cloth: () => thingMaterials().cloth().solid,
  sail: () => thingMaterials().cloth().crown,
  paint: roadPaint,
  lawn: () => thingMaterials().lawn,
  shadow: () => thingMaterials().lawnDepth,
  room: () => glassMaterials().room(),
  clear: () => glassMaterials().clear(),
};
/** 投影用的几种 */
const CAST: Dress = {
  solid: () => thingMaterials().solidDepth,
  leafy: () => thingMaterials().crownDepth,
  wheel: () => thingMaterials().wheelDepth(),
  cloth: () => thingMaterials().cloth().solidDepth,
  sail: () => thingMaterials().cloth().crownDepth,
  lawn: () => thingMaterials().crownDepth,
};
/** 雨雪落在哪：玻璃挡得住雨，和投影不一样 */
const ROOFED: Dress = {
  ...CAST,
  room: () => thingMaterials().paneDepth(),
  clear: () => thingMaterials().paneDepth(),
};
/** 这两套是投影子用的，见 sky/cast.ts */
const CASTS = new Set(["near", "far"]);
let count = 0;
const soft = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/**
 * 场上所有摆上去的东西。同一种零件不管用了多少次，只存一份网格；穿同一种材质的合成一大批，一次画完（crowd.ts）；
 * 每一块按离镜头多远、有多大，自己挑近、中、远三级网格（shapes.ts）。
 * 只画镜头里的；影子另外挑一遍，因为画面外的树也会把影子投进来（sky/cast.ts）。
 */
export class Things {
  private bodies = new Map<string, Body>();
  private has = new Map<string, Placed>();
  private coming: Coming[] = [];
  /** 刚换了一处景，这一帧草和地面已经够忙了，下一帧再开始搭 */ private rest = false;
  private moving = new Set<Body>();
  private paving: Paving[] = [];
  /** 改了样子的，零件齐了才换上去：没齐之前台上还是旧的，不会露出半成品 */
  private jobs = new Map<string, Job>();
  private dye = new Dye();
  /** 手里要拿的那一件，零件还没齐 */ private reach?: Pick<Job, "p" | "steps">;
  /** 一会儿多半要拿到手里的，先造着 */ private early?: Generator<number | void, Part[]>;
  /** 从手里落下来的碰到了地：在哪、多大 */ onLand?: (id: string, foot: T.Vector3, size: number) => void;
  private queue = new Queue();
  /** 细网格连着让了几帧没造 */ private gave = 0;
  private view: Rack;
  private shades = new Map<string, Rack>();
  private roof?: Rack;
  /** 画面里的都在这下面 */ readonly group: T.Group;
  /** 合在一起画的那些，一种零件一个，见 Rack.parts */ readonly parts: T.Group;
  private eye = new T.Vector3(1e9, 0, 0);
  /** 镜头一共走了多远 */ private went = 0;
  private sight = new Sight();
  private dirty = true;
  /** 多省：2 就是走到一半远就换粗的 */ private thrift = 1;
  private fixed?: Detail;
  /** 样子每变一次加一（摆上、拿走、正在长），投影和灯光据此重画 */
  changes = 0;
  /** 有哪一块换了一级网格就加一 */
  looks = 0;
  /** 整体抬高多少，还没放下的东西用 */ private lift = 0;
  /** 镜头正看着哪一点。给了，挡在镜头跟前的树才会让开 */ aim?: () => T.Vector3;
  /** 让开、回来推到哪一刻了 */ private partedAt = 0;
  /** 光标上还没放下的那一套。它也投影子，放下的那一刻影子才不会忽然冒出来 */ guest?: Things;
  /** 摆东西要用的着色器备好了没有。没备好就问，也是催它快一点，见 rehearsal.ts */ stocked = () => true;
  /**
   * 要不要单独给东西投影子，连手里拿着的也算。只有草里自己长的那几丛灌木时不用：
   * 小块上的和花投在同一张图里，草坡上的影子画成一团（meadow/blooms.ts），那一整套就都不开，草地和空着时一样省
   */
  get casting(): boolean {
    if (this.coming.some(({ p }) => !placeOf(p)) || this.guest?.casting) return true;
    for (const b of this.bodies.values()) if (!b.place) return true;
    return false;
  }
  /** 有没有树之类会挡光的，投影才要开 */
  get any() {
    return this.bodies.size > 0 || this.coming.length > 0;
  }
  /** 台上一共几件 */
  get many() {
    return this.has.size;
  }
  constructor(
    private stage: Stage,
    private world: World,
  ) {
    this.view = new Rack(SEEN, false, stage.renderer);
    this.group = this.view.group;
    this.parts = this.view.parts;
    stage.scene.add(this.group);
    stage.movers.push(() => this.tick());
    stage.framing.push(() => this.frame());
  }
  /** 固定用哪一级，试验台和拍小图时用 */
  get force() {
    return this.fixed;
  }
  set force(d: Detail | undefined) {
    this.fixed = d;
    this.again();
  }
  /** 电脑吃力时省一点，1 是不省 */
  set frugal(k: number) {
    if (k === this.thrift) return;
    this.thrift = k;
    this.again();
  }
  private again() {
    for (const b of this.bodies.values()) b.due = 0;
    this.dirty = true;
  }
  /**
   * 还没放下的样子：直接换成这一件，抬高一点。空着就是收起来。
   * 零件没齐就先不换：还是同一样东西的，旧的先拿着；换了一样，手里先空着
   */
  hold(p: Placed | undefined, lift = 0) {
    this.reach?.steps.return([]);
    this.reach = undefined;
    if (!p) return this.bodies.size ? this.empty() : undefined;
    this.lift = lift;
    const steps = this.fit(p),
      q = steps.next();
    if (q.done) return this.grip(p, q.value);
    this.reach = { p, steps };
    if (!this.bodies.has(p.id)) this.empty();
    this.stage.requestRender();
  }
  /** 一会儿要拿到手里的那一件，先把零件造着 */
  prepare(p: Placed | undefined) {
    this.early?.return([]);
    this.early = p && this.fit(p);
    this.stage.requestRender();
  }
  private grip(p: Placed, parts: Part[]) {
    const was = this.bodies.get(p.id);
    this.empty();
    this.raise(p, parts, 0, { calm: true });
    const body = this.bodies.get(p.id)!;
    /* 刚拿到手里：从小一点弹到这么大，不是一下子冒出来 */
    body.pose =
      was || quiet ? was?.pose : { how: "show", at: performance.now(), lift: 0, small: false, size: 0 };
    this.measure(body);
    this.has.set(p.id, p);
  }
  private empty() {
    this.changes++;
    for (const b of this.bodies.values()) b.bits.forEach(quit);
    this.bodies.clear();
    this.moving.clear();
    this.paving = [];
    this.has.clear();
    this.dirty = true;
    this.stage.requestRender();
  }
  /** 还有在长、在收的，或者网格还没造完 */
  get busy() {
    return (
      this.dirty ||
      this.moving.size > 0 ||
      this.coming.length > 0 ||
      this.paving.length > 0 ||
      this.jobs.size > 0 ||
      this.dye.busy ||
      this.queue.waiting
    );
  }
  /** (x, z) 落在谁的水面上。水不是零件，光标要单独问 */
  poolAt(x: number, z: number) {
    let owner: string | undefined;
    for (const p of this.has.values())
      if (p.laid.pools?.some((q) => q.beads.some((b) => Math.hypot(b.x - x, b.z - z) < b.r))) owner = p.id;
    return owner;
  }
  placed(id: string) {
    return this.has.get(id);
  }
  /** 这一件在不在场上 */
  holds(id: string) {
    return this.has.has(id);
  }
  /** 现在站着哪些 */
  get standing() {
    return [...this.has.keys()];
  }
  private seconds?: { of: Map<string, Placed>; blocks: Block[]; lamps: Lamp[] };
  /** 全场的灯和会挡球的，东西没变就不重新数 */
  private get sums() {
    if (this.seconds?.of !== this.has)
      this.seconds = {
        of: this.has,
        blocks: [...this.has.values()].flatMap((p) => p.laid.blocks ?? []),
        lamps: [...this.has.values()].flatMap((p) => p.laid.lamps ?? []),
      };
    return this.seconds;
  }
  get blocks(): Block[] {
    return this.sums.blocks;
  }
  get lamps(): Lamp[] {
    return this.sums.lamps;
  }
  /**
   * 这一件上，离 at 最近的那一块长到几成了，返回一个随时能问的函数：灯跟着它亮起来，也跟着它暗下去。
   * 这一件还没轮到搭，就先没有
   */
  follow(id: string, at: T.Vector3) {
    const body = this.bodies.get(id);
    let near: Bit | undefined,
      far = Infinity;
    for (const b of body?.bits ?? []) {
      /* 窗里的灯不跟着檐口的瓦：换瓦的时候灯会暗一下 */
      if (tiled(b)) continue;
      const d = b.gone === Infinity ? P.setFromMatrixPosition(b.m).distanceToSquared(at) : Infinity;
      if (d < far) [near, far] = [b, d];
    }
    if (!body || !near) return undefined;
    const b = near,
      /* 按“随机”换了样子的，窗户换了地方：旧的那几盏暗下去，新的亮起来 */
      stale = () => body.id !== id,
      leaving = () => b.gone !== Infinity || stale(),
      /* 从手里放下的整座当场就在，灯等它落了地再亮起来 */
      landed = (now: number) =>
        body.pose?.how === "drop" ? soft((now - body.pose.at - airOf(body.pose)) / LIGHTING) : 1;
    return {
      /** 正在收，或者已经收完了 */ leaving,
      grown: (now: number) => {
        /* 灯光那边还要乘方一下（sky/lamplight.ts），先开回去：旧的暗多少，新的就亮多少，中间不会黑一下 */
        const went = body.turned === undefined ? 1 : soft((now - body.turned) / GROW),
          turned = went ** (1 / 2.2);
        if (stale()) return (1 - went) ** (1 / 2.2);
        if (!this.moving.has(body)) return leaving() ? 0 : turned;
        return (
          soft((now - b.born) / GROW) *
          landed(now) *
          (leaving() ? 1 - soft((now - b.gone) / body.ebb) : 1) *
          turned
        );
      },
    };
  }
  /** 东西换了以后要告诉谁：球 */ onChange?: () => void;
  /** 是不是一根根秆子站着的（花、麦子）。是的话返回一个负数，见 life/habits.ts 的 stemCode */
  stemOf?: (p: Placed, m: T.Matrix4, leafy?: T.BufferGeometry) => number;
  /** 场上每一丛站着的秆子：根在哪，多高 */
  *stems(): Generator<[x: number, y: number, z: number, tall: number]> {
    for (const { bits } of this.bodies.values())
      for (const { m, high, gone } of bits)
        if (high < 0 && gone === Infinity)
          yield [m.elements[12], m.elements[13], m.elements[14], (-high % 1000) / 100];
  }
  /** 这一片里站着的每一块：用哪级网格、摆在哪、会动的编号是几。正在收走的不算 */
  *about(x0: number, z0: number, x1: number, z1: number) {
    for (const { bits, ball } of this.bodies.values()) {
      const { center: c, radius: r } = ball;
      if (c.x + r < x0 || c.x - r > x1 || c.z + r < z0 || c.z - r > z1) continue;
      for (const b of bits)
        if (b.gone === Infinity)
          yield { kind: b.kind, m: b.m, no: b.no, detail: b.detail, reach: b.reach, tag: b.tag % TAGS };
    }
  }
  /** 刚摆下一块时问一句：它会动吗？返回编号，0 是不会 */ onFresh?: (f: Fresh) => number;
  /** 现在摆着的 */
  get list() {
    return [...this.has.values()];
  }
  /**
   * 换成这些。原来就有、没变过的不动；新来的长出来，没了的缩回去。calm 是不要动画，swap 是正拖着滑块调样子：
   * 改过的那些当场换掉。draw 是正一笔一笔画着；drop 是新来的那一件从手里放下来
   */
  set(list: Placed[], calm = false, swap = false, { draw, drop }: Pick<Manner, "draw" | "drop"> = {}) {
    const next = new Map(list.map((p) => [p.id, p])),
      now = performance.now(),
      turned = calm ? undefined : this.turn(list, next, now);
    for (const [id, was] of this.has) {
      if (next.has(id)) continue;
      /* 换样子：同一块地重铺一遍，旧的在新的前头一路收走。拿走、撤销是倒着收 */
      const { lot } = was.laid,
        again =
          !!lot &&
          list.some((p) => p.asset === was.asset && p.laid.lot?.key === lot.key && !this.has.has(p.id));
      this.drop(id, now, calm, again);
    }
    this.coming = this.coming.filter((c) => next.get(c.p.id)?.laid === c.p.laid);
    const waits = new Set(this.coming.map((c) => c.p.id));
    for (const p of list) {
      const again = this.has.has(p.id),
        still = calm || (swap && again);
      if (again && (waits.has(p.id) || this.has.get(p.id)!.laid === p.laid)) continue;
      /* 每一块都有名字的（长屋、桥），认得出谁是谁，画的时候也整件一起换 */
      const named = p.laid.puts[0]?.as !== undefined,
        fresh = !again && !calm;
      if (fresh && drop) this.change(p, { calm: true, drop });
      else if (fresh && draw && named) this.change(p, { draw });
      else if (
        again &&
        (this.bodies.has(p.id) || this.jobs.has(p.id)) &&
        /* 没有名字的（路、墙），画的时候照旧：新的长出来，旧的缩回去 */
        (still || (!p.laid.lot && (!draw || named)))
      )
        this.change(p, {
          calm: still,
          again,
          draw,
          dye: still ? 90 : DYEING,
          turn: turned?.has(p.id),
        });
      else if (still) this.raise(p, drain(this.rough(p)), now, { calm: true });
      /* 一次来很多，搭起来要好一会儿：按谁先长排好队，一帧搭几件 */ else
        this.coming.push({ p, from: now, again });
    }
    /* 一下子换了好多件（整套配色）：离得近的、大的先换，眼睛先看见它们 */
    if (this.jobs.size > 1)
      this.jobs = new Map(
        [...this.jobs]
          .map(([id, j]) => ({ id, j, big: this.looms(id) }))
          .sort((a, b) => b.big - a.big)
          .map(({ id, j }) => [id, j]),
      );
    this.coming.sort((a, b) => a.from + (a.p.late ?? 0) - b.from - (b.p.late ?? 0));
    this.has = next;
    this.dirty = true;
    this.changes++;
    /* 只来一两件的（刚放下、正拖着画）马上搭；一次来一大批的，从下一帧开始排队 */
    if (this.coming.length < 4) this.arrive(performance.now() + BUDGET);
    else this.rest = true;
    this.onChange?.();
    this.stage.sun.shadow.needsUpdate = true;
    this.stage.requestRender();
  }
  /**
   * 按了“随机”：编号变了，其实还是站在原地的那座房子。认回来，接着它现在的样子换过去，
   * 不然旧的整座缩掉、新的从地里长出来，屋顶的瓦又比墙晚到，会秃上一阵。返回认回来的那几件
   */
  private turn(list: Placed[], next: Map<string, Placed>, now: number) {
    const back = new Set<string>();
    for (const [id, was] of [...this.has]) {
      const body = this.bodies.get(id);
      if (next.has(id) || !body || was.laid.coat === undefined) continue;
      const p = list.find(
        (q) =>
          q.asset === was.asset &&
          !this.has.has(q.id) &&
          q.laid.puts.length > 0 &&
          apart(q.laid.puts[0].m.elements, was.laid.puts[0].m.elements) < 0.02,
      );
      if (!p) continue;
      this.cancel(id);
      this.bodies.delete(id);
      this.has.delete(id);
      body.id = p.id;
      body.turned = now;
      this.bodies.set(p.id, body);
      this.has.set(p.id, was);
      back.add(p.id);
    }
    return back;
  }
  /**
   * 换成 p 的样子。零件都是现成的就当场换；不齐就排着队造，造齐了整件一起换。
   * 拖着滑块时一格接一格地来：手上这一格先造完换上去，再直接跳到最新的那一格，不会永远追不上
   */
  private change(p: Placed, how: Manner) {
    const job = this.jobs.get(p.id);
    /* 刚放下、还没露面就又转了个方向：落还是要落的 */
    if (job?.how.drop && !this.bodies.has(p.id)) how = { ...how, drop: job.how.drop };
    const steps = this.fit(p),
      q = steps.next();
    if (q.done) {
      this.cancel(p.id);
      this.raise(p, q.value, performance.now(), how);
    } else if (job) {
      steps.return([]);
      job.next = { p, how };
    } else this.jobs.set(p.id, { p, how, steps });
  }
  /** 这一件在画面上有多大 */
  private looms(id: string) {
    const b = this.bodies.get(id)?.ball;
    return b ? b.radius / Math.max(0.5, b.center.distanceTo(this.stage.camera.position)) : 9;
  }
  private cancel(id: string) {
    this.jobs.get(id)?.steps.return([]);
    this.jobs.delete(id);
  }
  /** 造排着队的那几件的零件，到点就停，至少做一段 */
  private forge(until: number) {
    let did = false,
      /* 下一段大概要多久：剩下的时间装不下就留给下一帧，不然超出去一大截 */
      ahead = 0;
    for (const [id, j] of this.jobs)
      for (;;) {
        if (did && performance.now() + ahead >= until) return;
        did = true;
        const q = j.steps.next();
        ahead = q.done ? 0 : (q.value ?? 0);
        if (!q.done) continue;
        this.jobs.delete(id);
        this.raise(j.p, q.value, performance.now(), j.how);
        this.dirty = true;
        /* 等的时候又改过，接着追 */
        if (j.next) this.change(j.next.p, j.next.how);
        break;
      }
  }
  /**
   * 换景之前，先把远处那一级网格都造出来：东西一上台就要用它，一棵柳树要十几毫秒，
   * 等草和地面都在动的时候再造，画面就会顿一下。更细的几级照旧排队，粗的先顶着。
   * eyes 是到时候镜头会在哪（要走一路的，就给沿路几处）：给了，那里看得出来的细的一级也一起造好，先传给显卡。
   * 细的不是非有不可：到了 until 那一刻就不造了，不让人多等
   */
  *stock(list: Placed[], eyes?: T.Vector3[], until = Infinity): Generator<void> {
    const fine = new Map<Kind, Detail>();
    /* 上回备了没用上的，不再占着 */
    if (!eyes) this.release();
    for (const p of list) {
      if (this.has.get(p.id)?.laid === p.laid) continue;
      for (const { piece } of p.laid.puts) {
        const k = shapes.of(p.pieces[piece]);
        if (!this.kept.has(k)) {
          shapes.take(k);
          this.kept.add(k);
        }
        /* 一段一段造：有的一样就要二十多毫秒 */
        if (k.levels[2]) continue;
        yield* shapes.craft(k, 2);
        yield;
      }
      if (!eyes) continue;
      for (const q of partsOf(p, this.world, 0)) {
        const near = eyes.reduce((n, e) => Math.min(n, q.at.distanceTo(e)), Infinity),
          d = this.pick(q.size / this.savesOf(!!p.mass, q.kind), near, 0);
        fine.set(q.kind, Math.min(d, fine.get(q.kind) ?? 2) as Detail);
      }
      yield;
    }
    /* 占画面大的先造 */
    for (const [k, d] of [...fine].sort((a, b) => a[1] - b[1])) {
      if (performance.now() > until) return;
      if (!k.levels[d]) yield* shapes.craft(k, d);
      const s = k.near(d);
      if (!s || this.sent.has(s)) continue;
      this.sent.add(s);
      this.view.send(s, (g) => this.stage.send(g));
      yield;
    }
  }
  /** 这些东西身上有哪几种料，要先用 stock 备过。和 rack.ts 的 widen 是同一套分法 */
  wears(list: Placed[]) {
    const out = new Set<Wear>();
    for (const p of list)
      for (const { piece } of p.laid.puts) {
        const q = p.pieces[piece],
          s = shapes.of(q).levels[2],
          { solid, leafy } = s ?? {},
          { room, clear } = panesOf(solid);
        if (q.paint) out.add("paint");
        else if (q.spin) out.add("wheel");
        else if (solid?.userData.panes) out.add("cloth");
        if (room) out.add("room");
        if (clear) out.add("clear");
        if (leafy && q.lawn) out.add("lawn");
        else if (leafy?.userData.panes) out.add("sail");
      }
    return out;
  }
  /** 先备着、还没上台的零件：占着，不然没人用会被扔掉（shapes.tidy） */
  private kept = new Set<Kind>();
  private sent = new WeakSet<Shape>();
  /** 备的那一处已经上台了 */
  private release() {
    for (const k of this.kept) shapes.leave(k);
    this.kept.clear();
  }
  /** 排着队的搭几件，到点就停 */
  private arrive(until: number) {
    /* 着色器还没备好，先等着，好了再长出来 */
    if (this.coming.some(({ p }) => !placeOf(p)) && !this.stocked()) return;
    let n = 0;
    while (n < this.coming.length && (!n || performance.now() < until)) {
      const { p, from, again } = this.coming[n];
      /* 一栋房子几十个零件，远处那一级也要造一二十毫秒：造到点就停，下一帧接着造，齐了才搭 */
      if (this.coming.length > 3 && !this.ready(p, until)) break;
      n++;
      const parts = drain(this.rough(p));
      this.raise(p, parts, Math.max(from, performance.now() - (p.late ?? 0)), { again });
    }
    if (!n) return;
    this.coming.splice(0, n);
    if (!this.coming.length) this.release();
    this.dirty = true;
  }
  /** 每个零件都有了没有。没有的接着造，到点就停，至少造一个 */
  private ready(p: Placed, until: number) {
    for (const { piece } of p.laid.puts) {
      const k = shapes.of(p.pieces[piece]);
      if (k.levels[2]) continue;
      shapes.make(k, 2);
      if (performance.now() >= until) return p.laid.puts.every((q) => shapes.of(p.pieces[q.piece]).levels[2]);
    }
    return true;
  }
  /** 远处那一级都备好，再算每一块摆在哪、多大：大小是照着网格量的 */
  private *rough(p: Placed): Generator<number | void, Part[]> {
    for (const i of new Set(p.laid.puts.map((q) => q.piece))) {
      const k = shapes.of(p.pieces[i]);
      if (k.levels[2]) continue;
      yield shapes.guess(k, 2);
      yield* shapes.craft(k, 2);
    }
    return partsOf(p, this.world, this.lift);
  }
  /** 同上，再把镜头这么远看得出来的那一级也备好。只有真要造东西时才 yield */
  private *fit(p: Placed): Generator<number | void, Part[]> {
    /* 没人用的网格会被扔掉（shapes.tidy），造的这一会儿先占着 */
    const held = new Set(p.laid.puts.map((q) => shapes.of(p.pieces[q.piece])));
    for (const k of held) shapes.take(k);
    try {
      const parts = yield* this.rough(p),
        eye = this.stage.camera.position,
        old = this.bodies.get(p.id)?.bits ?? [],
        /* 原来那块用着哪一级，换过去还从那一级看起，不然刚好在界线上的会换粗一下又换回来 */
        was = new Map(old.map((b) => [b.as ?? b.spot, b.detail])),
        usual = old[0]?.detail ?? 0;
      for (const q of parts) {
        q.detail = this.pick(
          q.size / this.savesOf(!!p.mass, q.kind),
          q.at.distanceTo(eye),
          was.get(q.put.as ?? q.spot) ?? usual,
        );
        if (q.kind.levels[q.detail]) continue;
        yield shapes.guess(q.kind, q.detail);
        yield* shapes.craft(q.kind, q.detail);
      }
      return parts;
    } finally {
      for (const k of held) shapes.leave(k);
    }
  }
  /**
   * 换成算好的这些。一模一样的那几块原地不动；名字没变、或者站的地方没变的，还是那一块，接着它现在的样子；
   * 剩下的，新的长出来，旧的缩回去
   */
  private raise(p: Placed, parts: Part[], start: number, how: Manner) {
    paintPatina(this.redraw);
    const { calm = false, draw, drop } = how,
      now = performance.now(),
      kept = new Map<string, Bit>();
    let body = this.bodies.get(p.id);
    if (!body)
      this.bodies.set(
        p.id,
        (body = {
          id: p.id,
          bits: [],
          ball: new T.Sphere(),
          due: 0,
          seen: false,
          until: -1e9,
          aside: 0,
          yields: false,
          lit: 0,
          foot: new T.Vector3(),
          ebb: SHRINK,
        }),
      );
    for (const b of body.bits) if (b.gone === Infinity) kept.set(b.sig, b);
    /* 还没露面就又往前画了一截的，也算新来的 */
    /* 只调了软硬、晃动幅度：一块都不用换，这个数要跟着改 */
    if (this.stemOf)
      for (const b of kept.values())
        if (b.high < 0) b.high = this.stemOf(p, b.m, shapes.make(b.kind, 2).leafy) || b.high;
    const again = !!how.again && kept.size > 0;
    this.paving = this.paving.filter((q) => q.body !== body);
    if (p.laid.lot && !calm) return this.pave(p, body, start, kept);
    body.lot = p.laid.lot?.key;
    const fresh = parts.filter((q) => !this.stays(kept, q.sig, q.put)),
      names = new Map<string, Bit>(),
      spots = new Map<string, Bit>();
    for (const b of kept.values()) (b.as === undefined ? spots : names).set(b.as ?? b.spot, b);
    const pairs = fresh.map((q) => {
      const { as } = q.put,
        was = as === undefined ? spots.get(q.spot) : names.get(as),
        /* 从屋前换到屋后的门阶：名字一样，可是隔着一座房子，不能穿墙飞过去 */
        old = was && apart(was.m.elements, q.m.elements) < NEARBY ? was : undefined;
      if (old) kept.delete(old.sig);
      return { q, old };
    });
    /* 站着没动、只是换了颜色的，染过去。形状也变了的染不了：换了料的一块块地换，别的整件一起换 */
    this.dye.now = now;
    const recoat = again && !calm && !draw && !!p.laid.coat && (!!how.turn || body.coat !== p.laid.coat),
      coats = new Map<Part, Recoat>(),
      /* 瓦是一片片另外摆的，茅草、草皮长在房子的网格里：两边跟着同一道浪从檐口往上走 */
      tiles = recoat ? [...fresh, ...kept.values()].filter(tiled).map((q) => q.m.elements[13]) : [],
      rows = tiles.length ? [Math.min(...tiles), Math.max(...tiles)] : [];
    body.coat = p.laid.coat;
    body.lawn = isLawn(p);
    body.place = placeOf(p);
    let reshaped = false;
    pairs.forEach(({ q, old }, i) => {
      /* 长廊换了料，一间的长短会差几厘米：边挪边换 */
      const still = old?.spot === q.spot;
      if (!old || (!still && !recoat) || q.kind === old.kind) return;
      const [a, b] = [old.kind, q.kind].map((k) => k.levels[old.detail]);
      if (still && a && b && !old.recoat && this.dye.start(a, b, how.dye ?? 0, q.kind.users > 0)) return;
      const coat =
        recoat &&
        a &&
        b &&
        Recoat.begin(old.recoat ?? a, b, now + ripple(q), {
          any: how.turn,
          roof: q.kind.piece.zone === "roof",
          fit: !still,
          tiles: rows.map((y) => under(q.m, y)),
        });
      if (coat) coats.set(q, coat);
      else if (!i) reshaped = true;
    });
    /* 整件换了形状（窗户换圆的、多一层楼）：原地换成新的，轻轻一弹，不用拆了从头盖 */
    const whole = again && !calm && !draw && reshaped && fresh[0] === parts[0],
      sudden = calm || whole,
      /* 换屋顶：旧瓦从檐口往上一排排收，新的跟着一排排铺 */
      lead = coats.get(parts[0]),
      climb =
        recoat && !whole
          ? lead
            ? (m: T.Matrix4) => ripple(nearest(coats, m)) + lead.reaches(under(parts[0].m, m.elements[13]))
            : climbing(p.laid.puts, parts)
          : undefined,
      /* 任何一刻屋顶都是盖着的：新瓦长大了旧瓦才走；瓦换草，草来得慢，再多等一会儿 */
      stay = fresh.some(tiled) ? 40 : OVER;
    for (const { q, old } of pairs) {
      const { put, kind, m } = q,
        tint = put.tint ?? 1,
        /* 有名字的换了地方：从现在的样子挪过去。接着画、新盖出来的一间：从前一间的尾巴上抽出来 */
        from = sudden
          ? undefined
          : old
            ? old.spot === q.spot
              ? undefined
              : this.whereIs(old, now)
            : again && draw
              ? q.bud
              : undefined;
      shapes.take(kind);
      body.bits.push({
        kind,
        m,
        at: q.at,
        tint: typeof tint === "number" ? new T.Color(tint, tint, tint) : new T.Color(...tint),
        size: q.size,
        reach: q.reach,
        pivot: q.pivot,
        detail: q.detail,
        tag: this.onFresh?.({ of: p, put, m, ...shapes.make(kind, 2) }) ?? 0,
        high: q.high || (this.stemOf?.(p, m, shapes.make(kind, 2).leafy) ?? 0),
        sig: q.sig,
        spot: q.spot,
        as: put.as,
        from,
        moved: now,
        skin: put.skin,
        coat: 0,
        no: ++count,
        mass: !!p.mass,
        /* 从起笔的地方一路长过去；接着画的，新的那一头马上长 */
        born: old
          ? old.born
          : sudden || from
            ? -1e9
            : start +
              (climb ? climb(m) : (again ? 0 : Math.min(900, q.far * 260)) + (put.late ?? 0)) +
              (p.late ?? 0),
        gone: Infinity,
        wave: p.laid.lot ? (put.late ?? 0) : 0,
        recoat: coats.get(q),
      });
      /* 旧的那几块已经照新的长短拉长了，刚动身时先缩回原来那么长 */
      const long = coats.get(q)?.stretch;
      if (from && long) for (const c of [0, 1, 2]) from[c] /= long;
      if (old) old.gone = -1e9;
    }
    for (const b of kept.values()) {
      b.gone = sudden ? -1e9 : now + (climb ? climb(b.m) + (tiled(b) ? stay : 0) : 0);
      /* 换料时旧瓦就地缩掉，不往屋子正中收 */
      if (climb) b.pivot = undefined;
    }
    /* 当场换掉的马上收走：正拖着画，这一件会一直忙着，等它歇下来再收就越积越多 */
    body.bits = body.bits.filter((b) => b.gone > 0 || quit(b));
    const e = parts[0]?.m.elements;
    if (e) body.foot.set(e[12], this.world.height(e[12], e[14]), e[14]);
    const size = parts[0]?.size ?? 0;
    if (drop) body.pose = { how: "drop", at: now, lift: drop.lift, small: !!drop.small, size };
    this.measure(body);
    /* 一长条的（墙、绿篱）绕着一头弹，那一头会甩出去，就不弹了 */
    if (whole && !body.pose && body.ball.radius < 1.6) {
      body.pose = { how: "nudge", at: now, lift: 0, small: false, size };
      body.until = Math.max(body.until, now + spanOf(body.pose));
    }
  }
  /** 旧痕图画好了：场上有东西才重画一帧，空着就不吵醒它 */
  private redraw = () => {
    if (this.any) this.stage.requestRender();
  };
  /** 原来就在那儿的一块：留着，只换石面的两个数。拖“磨损”那几个滑块时，整件都走这里 */
  private stays(kept: Map<string, Bit>, sig: string, { skin }: Put) {
    const b = kept.get(sig);
    if (!b) return false;
    kept.delete(sig);
    if (skin && String(skin) !== String(b.skin)) {
      b.skin = skin;
      b.coat = ++count;
      this.dirty = true;
    }
    return true;
  }
  /** 这一块此刻的矩阵：可能还在半路上 */
  private whereIs(b: Bit, now: number) {
    const out = new Float32Array(16),
      k = b.from ? Math.min(1, (now - b.moved) / SLIDE) : 1;
    if (k < 1) between(b.from!, b.m.elements, outCubic(k), out);
    else out.set(b.m.elements);
    return out;
  }
  /**
   * 铺成一整片的：从边往中间，一块接一块。先只算好每一块在哪，网格等快轮到它了再造，
   * 几百块分到几十帧里，松手那一下就不会顿
   */
  private pave(p: Placed, body: Body, start: number, kept: Map<string, Bit>) {
    const lot = p.laid.lot!,
      todo: Tile[] = [],
      seen = new Set<string>(),
      /* 早就铺好了，只是搬走了上头的树、擦掉了一角：缺的那几块马上补，不用从边上再来一遍 */
      fresh = body.lot !== lot.key;
    body.lot = lot.key;
    for (const put of p.laid.puts) {
      const kind = shapes.of(p.pieces[put.piece]),
        at = new T.Vector3().setFromMatrixPosition(put.m),
        m = put.lie ? lieOn(put.m, this.world, at.x, at.z, at) : put.m.clone();
      m.elements[13] += this.world.height(at.x, at.z) + this.lift;
      let sig = kind.no + "|" + spotOf(m);
      while (seen.has(sig)) sig += "'";
      seen.add(sig);
      if (this.stays(kept, sig, put)) continue;
      todo.push({
        put,
        kind,
        m,
        at: at.setFromMatrixPosition(m),
        sig,
        born: start + (p.late ?? 0) + (fresh ? (put.late ?? 0) : 0),
      });
    }
    todo.sort((a, b) => a.born - b.born);
    /* 带子原来的那几块：新的铺到哪，它们才让到哪，中间不会露出一整圈土 */
    const tide = tideOf(lot),
      now = performance.now();
    for (const b of kept.values()) {
      const [x, z] = lot.into(b.m.elements[12], b.m.elements[14]);
      b.gone = fresh ? Math.max(now, start + tide(x, z) + 60) : now;
    }
    this.paving.push({ body, p, todo });
    this.measure(body);
  }
  /** 快轮到的那几块：造好网格，铺下去。到点就停，剩下的下一帧接着来 */
  private lay(until: number) {
    const now = performance.now();
    for (const q of this.paving) {
      const { body, p, todo } = q;
      let n = 0;
      for (; n < todo.length; n++) {
        const { put, kind, m, at, sig, born } = todo[n];
        if (n && performance.now() >= until) break;
        if (born > now + 160 && until !== Infinity) break;
        shapes.make(kind, 2);
        shapes.take(kind);
        const tint = put.tint ?? 1,
          scale = m.getMaxScaleOnAxis();
        body.bits.push({
          kind,
          m,
          at,
          tint: typeof tint === "number" ? new T.Color(tint, tint, tint) : new T.Color(...tint),
          size: kind.size * scale,
          reach: kind.reach * scale,
          detail: 0,
          tag: this.onFresh?.({ of: p, put, m, ...shapes.make(kind, 2) }) ?? 0,
          high: this.stemOf?.(p, m, shapes.make(kind, 2).leafy) ?? 0,
          sig,
          spot: spotOf(m),
          moved: 0,
          skin: put.skin,
          coat: 0,
          no: ++count,
          mass: !!p.mass,
          /* 机器慢、没赶上的，从现在开始长，不会一下子冒出来 */ born: Math.max(born, now),
          gone: Infinity,
          wave: put.late ?? 0,
        });
      }
      if (!n) continue;
      todo.splice(0, n);
      this.measure(body);
      this.dirty = true;
    }
    this.paving = this.paving.filter((q) => q.todo.length);
  }
  /** 罩住每一块的球：树冠会晃、长出来时会鼓一下，多留一点 */
  private measure(body: Body) {
    body.hull = undefined;
    BOX.makeEmpty();
    for (const b of body.bits) {
      P.setFromMatrixPosition(b.m);
      const r = b.reach * 1.1;
      BOX.min.min(P.subScalar(r));
      BOX.max.max(P.addScalar(r * 2));
      if (b.from) BOX.expandByPoint(P.set(b.from[12], b.from[13], b.from[14]));
    }
    const { center } = body.ball;
    BOX.getCenter(center);
    let far = 0;
    for (const b of body.bits)
      far = Math.max(far, P.setFromMatrixPosition(b.m).distanceTo(center) + b.reach * 1.1);
    body.ball.radius = far + 0.12;
    body.crown = this.crownOf(body);
    body.due = 0;
    body.until = body.bits.reduce(
      (t, b) =>
        Math.max(
          t,
          b.gone === Infinity ? b.born + GROW : b.gone + body.ebb,
          b.from ? b.moved + SLIDE : 0,
          b.recoat?.until ?? 0,
        ),
      body.pose ? body.pose.at + spanOf(body.pose) : -1e9,
    );
    this.moving.add(body);
  }
  /** 罩住叶子的球。整件主要是叶子的才算（树、灌木、蕨），墙上爬了藤的房子、排成一长条的不算 */
  private crownOf(body: Body) {
    if (body.bits.length > 16) return undefined;
    const all = new T.Box3(),
      size = (b: T.Box3) => {
        const { x, y, z } = b.getSize(P);
        return (x + y + z) / 6;
      };
    let best: T.Sphere | undefined;
    for (const b of body.bits) {
      const { solid, leafy } = b.kind.levels[2] ?? {};
      for (const g of [solid, leafy]) {
        if (!g) continue;
        if (!g.boundingBox) g.computeBoundingBox();
        BOX.copy(g.boundingBox!).applyMatrix4(b.m);
        all.union(BOX);
        const r = size(BOX);
        if (g === leafy && r > (best?.radius ?? 0)) best = new T.Sphere(BOX.getCenter(new T.Vector3()), r);
      }
    }
    return best && best.radius > size(all) * 0.55 ? best : undefined;
  }
  /** 光标指着的是哪一样：离射线最近、最靠前的那块。返回主人的编号。skip 那一件不算 */
  under(ray: T.Ray, skip?: string): Hit | undefined {
    let best: (Hit & { far: number }) | undefined;
    const local = new T.Ray(),
      back = new T.Matrix4(),
      hit = new T.Vector3(),
      ball = new T.Sphere(),
      tri = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    for (const { id, bits, ball: whole, aside } of this.bodies.values()) {
      if (id === skip || aside > 0.5 || !ray.intersectsSphere(whole)) continue;
      for (const b of bits) {
        if (b.gone !== Infinity) continue;
        ball.set(b.at, b.size * 1.6);
        if (!ray.intersectsSphere(ball)) continue;
        /* 先用包围球筛，再拿远处那一级的面细看，够准也够快 */
        back.copy(b.m).invert();
        local.copy(ray).applyMatrix4(back);
        const { solid, leafy } = shapes.make(b.kind, 2);
        for (const g of [solid, leafy]) {
          if (!g) continue;
          const pos = g.attributes.position,
            ix = allTris(g);
          for (let i = 0; i < ix.length; i += 3) {
            for (let k = 0; k < 3; k++) tri[k].fromBufferAttribute(pos as T.BufferAttribute, ix[i + k]);
            if (!local.intersectTriangle(tri[0], tri[1], tri[2], false, hit)) continue;
            hit.applyMatrix4(b.m);
            const far = hit.distanceTo(ray.origin);
            if (best && far >= best.far) continue;
            best = {
              owner: id,
              at: hit.clone(),
              far,
              zone: zoneAt(g, ix[i]) ?? b.kind.piece.zone,
              stuff: g === leafy ? undefined : g.attributes.aLook?.getX(ix[i]),
            };
          }
        }
      }
    }
    return best;
  }
  private hulls?: { of: number; list: { feet: Foot[]; top: number }[] };
  /**
   * (x, y, z) 在不在哪座房子、哪块大石头里面，近到贴着墙也算。镜头用它来躲。
   * 照脚印和高矮估，树和花草不算：挡住了它们自己会让开
   */
  within(x: number, y: number, z: number) {
    if (this.hulls?.of !== this.changes)
      this.hulls = {
        of: this.changes,
        list: [...this.has.values()].flatMap((p) => {
          if (this.bodies.get(p.id)?.crown) return [];
          const walls = p.laid.feet.filter((f) => f.hull),
            feet = walls.length
              ? walls
              : p.laid.feet.filter((f) => f.clear !== 0 && !f.through && f.rx > 0.2 && f.rz > 0.2),
            top = feet.length ? this.topOf(p.id) : 0;
          return top > this.world.height(feet[0]?.x ?? 0, feet[0]?.z ?? 0) + 0.45 ? [{ feet, top }] : [];
        }),
      };
    return this.hulls.list.some(
      ({ feet, top }) =>
        y < top + NOSE &&
        feet.some((f) => {
          const c = Math.cos(f.yaw ?? 0),
            s = Math.sin(f.yaw ?? 0),
            dx = x - f.x,
            dz = z - f.z;
          const u = Math.abs(dx * c - dz * s) / (f.rx + NOSE),
            w = Math.abs(dx * s + dz * c) / (f.rz + NOSE);
          return f.hull === "box" ? u < 1 && w < 1 : u * u + w * w < 1;
        }),
    );
  }
  /** 这一件最高到哪 */
  topOf(owner: string) {
    let y = -Infinity;
    for (const b of this.bodies.get(owner)?.bits ?? []) y = Math.max(y, b.at.y + b.size * 0.8);
    return Number.isFinite(y) ? y : 0;
  }
  /** 罩住这一件的几十个点，投到屏幕上就知道它从哪到哪，见 hull.ts */
  outline(owner: string): T.Vector3[] {
    const b = this.bodies.get(owner);
    return b ? (b.hull ??= hullOf(b.bits.filter((q) => q.gone === Infinity))) : [];
  }
  /** 这一件从哪到哪。水不是零件，照着水面算 */
  boxOf(owner: string) {
    const box = new T.Box3();
    for (const b of this.bodies.get(owner)?.bits ?? []) {
      if (b.gone !== Infinity) continue;
      const { solid, leafy } = shapes.make(b.kind, 2);
      for (const g of [solid, leafy]) {
        if (!g) continue;
        if (!g.boundingBox) g.computeBoundingBox();
        box.union(BOX.copy(g.boundingBox!).applyMatrix4(b.m));
      }
    }
    for (const q of this.has.get(owner)?.laid.pools ?? [])
      for (const { x, z, r } of q.beads) {
        const y = this.world.height(x, z);
        box.expandByPoint(P.set(x - r, y, z - r)).expandByPoint(P.set(x + r, y, z + r));
      }
    return box.isEmpty() ? undefined : box;
  }
  private drop(id: string, now: number, calm: boolean, along = false) {
    const body = this.bodies.get(id);
    this.cancel(id);
    if (!body) return;
    this.paving = this.paving.filter((q) => q.body !== body);
    /* 铺成一整片的，怎么铺的就怎么收：最后铺下去的先走。along 是顺着来 */
    const last = body.bits.reduce((m, b) => Math.max(m, b.wave), 0);
    for (const b of body.bits) {
      if (b.gone !== Infinity) continue;
      /* 还没冒头的直接不要了 */
      b.gone = calm || b.born > now ? -1e9 : now + (along ? b.wave : (last - b.wave) * EBBING);
    }
    body.until = calm ? -1e9 : Math.max(...body.bits.map((b) => b.gone + body.ebb));
    this.moving.add(body);
  }
  /**
   * 整处换景开场：keep 以外的一件件沉下去，新的随后由 set 摆上来。late 是站在 (x, z) 的晚多少毫秒动身。
   * 一长条的路、墙从头到尾一块块走；房子、树整件一起走，不然墙先没了，瓦还悬着
   */
  leave(keep: Set<string>, late: (x: number, z: number) => number) {
    const now = performance.now(),
      going = [...this.has.keys()].filter((id) => !keep.has(id));
    if (!going.length && this.coming.every((c) => keep.has(c.p.id))) return;
    for (const id of going) {
      const body = this.bodies.get(id);
      if (body) body.ebb = SINK;
      this.drop(id, now, false);
      if (!body) continue;
      const { x, z } = body.foot,
        whole = body.ball.radius < 1.3 || body.bits.some((b) => b.pivot),
        all = late(x, z);
      for (const b of body.bits)
        if (b.gone > 0) b.gone += whole ? all : late(b.m.elements[12], b.m.elements[14]);
      body.until = Math.max(...body.bits.map((b) => b.gone + body.ebb));
    }
    this.has = new Map([...this.has].filter(([id]) => keep.has(id)));
    this.coming = this.coming.filter((c) => keep.has(c.p.id));
    this.dirty = true;
    this.changes++;
    this.onChange?.();
    this.stage.sun.shadow.needsUpdate = true;
    this.stage.requestRender();
  }

  /* ---------- 远近分级 ---------- */
  /** 这一块换粗的要提早多少 */
  private savesOf(mass: boolean, kind: Kind) {
    return this.thrift * (mass ? kind.thrift : 1);
  }
  /** 在画面上有多高，占屏幕的几成。换过去和换回来的线错开一点，免得来回跳 */
  private pick(size: number, far: number, now: Detail): Detail {
    if (this.fixed !== undefined) return this.fixed;
    const seen = size / Math.max(0.05, far);
    return seen > edge(0, now) ? 0 : seen > edge(1, now) ? 1 : 2;
  }
  /**
   * 看看这一件的每一块要不要换级。顺手算出镜头至少再走多远才可能有哪一块要换，
   * 走不到那么远就不用再看：几千件东西，每帧真正要看的只有几件。
   */
  private step(body: Body) {
    let changed = false,
      spare = Infinity;
    for (const b of body.bits) {
      const far = b.at.distanceTo(this.eye),
        size = b.size / this.savesOf(b.mass, b.kind),
        d = this.pick(size, far, b.detail);
      if (d !== b.detail) {
        b.detail = d;
        changed = true;
      }
      for (const k of [0, 1]) spare = Math.min(spare, Math.abs(far - size / edge(k, d)));
    }
    body.due = this.fixed === undefined ? this.went + spare : Infinity;
    if (changed) this.looks++;
    return changed;
  }

  /* ---------- 挑出要画的 ---------- */
  /** 每画一次之前：镜头动了就看看哪些进来了、哪些要换级 */
  private frame() {
    const cam = this.stage.camera;
    if (!this.bodies.size && !this.view.triangles) {
      this.dirty = false;
      return;
    }
    const step = this.eye.distanceTo(cam.position);
    this.went += step;
    this.eye.copy(cam.position);
    if (this.aim) this.part(this.aim(), step > 1.5);
    if (this.sight.moved(cam) || this.dirty) {
      this.dirty = true;
      for (const b of this.bodies.values()) {
        const { center: c, radius } = b.ball;
        /* 小块上长在草里的，影子就由画面里的这一份来投，所以镜头外的也留着 */
        b.seen = b.place === "plot" || this.sight.sees(c.x, c.y, c.z, radius);
      }
    }
    for (const b of this.bodies.values()) if (b.seen && this.went >= b.due && this.step(b)) this.dirty = true;
    if (this.dirty) this.fill(performance.now());
    /* 有网格要等下一帧才造，就得有下一帧 */
    if (this.queue.waiting) this.stage.requestRender();
  }
  /** 挡着镜头的让开，不挡了的回来。jump 是镜头直接跳过来的，那就当场让 */
  private part(aim: T.Vector3, jump: boolean) {
    const now = performance.now(),
      dt = Math.min(40, now - this.partedAt);
    this.partedAt = now;
    let live = false;
    for (const b of this.bodies.values()) {
      if (!b.crown) continue;
      /*
       * 造景、画画的时候不让：刚放下的树要是缩没了，会以为没放成。只有镜头真钻进树冠里才让。
       * 长在草里的灌木矮，挡不住多少，也是钻进去了才让
       */
      b.yields =
        ((this.parting && !b.lawn) || this.eye.distanceTo(b.crown.center) < b.crown.radius) &&
        inWay(this.eye, aim, b.crown, b.yields);
      const goal = b.yields ? 1 : 0;
      if (b.aside === goal) continue;
      b.aside = jump ? goal : goal ? Math.min(1, b.aside + dt / 260) : Math.max(0, b.aside - dt / 520);
      if (b.seen) this.dirty = true;
      live = true;
    }
    if (live) this.stage.requestRender();
  }
  /** 挡着镜头的树要不要让开。玩的时候才让，由 ui/mode 管 */ parting = true;
  private glowing = new Set<string>();
  private glowed = 0;
  /** 光标指着这几件：整件亮一点。返回里面有没有台上真有的，没有就得另想办法标出来 */
  glow(ids: string[]) {
    if (ids.length === this.glowing.size && ids.every((id) => this.glowing.has(id)))
      return ids.some((id) => this.bodies.has(id));
    this.glowing = new Set(ids);
    this.glowed = performance.now();
    this.stage.requestRender();
    return ids.some((id) => this.bodies.has(id));
  }
  /** 这一件现在亮到几成 */
  litOf(id: string) {
    return this.bodies.get(id)?.lit ?? 0;
  }
  /** 亮起来快一点，暗下去慢一点。返回还有没有没到位的 */
  private light(now: number) {
    const dt = Math.min(40, now - this.glowed);
    this.glowed = now;
    let live = false;
    for (const b of this.bodies.values()) {
      const goal = this.glowing.has(b.id) ? 1 : 0;
      if (b.lit === goal) continue;
      b.lit = goal ? Math.min(1, b.lit + dt / 130) : Math.max(0, b.lit - dt / 220);
      if (b.seen) this.dirty = true;
      live ||= b.lit !== goal;
    }
    return live;
  }
  /** 把一件的每一块放进 rack。level 是用哪级；least 是比这还小的不要 */
  private put(rack: Rack, body: Body, now: number, level = own, least = 0) {
    const still = !this.moving.has(body),
      /* 只是镜头里看不见它，影子还在 */
      left = rack === this.view && body.aside ? body.aside : 0;
    if (left === 1) return;
    const lit = rack === this.view ? soft(body.lit) : 0;
    const pose = still || !body.pose ? undefined : stanceOf(body.pose, now);
    for (const b of body.bits) {
      if (b.reach < least || ((b.kind.piece.flat || b.kind.piece.paint) && rack.dark)) continue;
      let g = 1,
        mark = b.no + Math.round(b.high * 1000) * 7 + (rack === this.view ? b.coat * 7919 : 0);
      if (!still) {
        if (now < b.born) continue;
        if (now < b.born + GROW) g = Math.max(0.001, outBack((now - b.born) / GROW, 1.15));
        if (b.gone <= now) {
          if (now >= b.gone + body.ebb) continue;
          /* 先鼓一下再缩 */
          const t = (now - b.gone) / body.ebb;
          g *= Math.max(0.001, 1 - t * t * (2.6 * t - 1.6));
        }
      }
      if (left)
        g *= Math.max(0.001, body.yields ? 1 - left * left * (2.6 * left - 1.6) : outBack(1 - left, 1.1));
      if (g !== 1) mark = Math.imul(mark, 31) + Math.round(g * 1e6);
      let m: ArrayLike<number> = b.m.elements;
      if (b.from && !still) {
        const k = Math.min(1, (now - b.moved) / SLIDE);
        between(b.from, m, outCubic(k), M);
        m = M;
        mark = Math.imul(mark, 31) + Math.round(k * 1e6);
      }
      if (pose) {
        if (m !== M) M.set(m);
        m = M;
        stand(M, pose, body.foot);
        mark = Math.imul(mark, 31) + Math.round((pose.up + pose.tall * 7) * 1e5);
      }
      const d = level(b),
        s = b.recoat?.shape ?? b.kind.near(d)!;
      if (!b.kind.levels[d]) this.queue.add(b.kind, d);
      if (b.recoat) mark = Math.imul(mark, 31) + Math.round(now * 8);
      if (lit) mark = Math.imul(mark, 31) + Math.round(lit * 1e4);
      const away = b.gone !== Infinity ? b.pivot : undefined,
        tint = lit
          ? LIT.copy(b.tint)
              .multiply(GLOW)
              .lerp(b.tint, 1 - lit)
          : b.tint;
      rack.add(s, m, tint, g, mark, b.tag, away, b.skin, b.high);
    }
  }
  /** 按每一块现在的样子重填画面里的实例 */
  private fill(now: number) {
    this.dirty = false;
    this.view.begin();
    for (const b of this.bodies.values()) if (b.seen) this.put(this.view, b, now);
    this.view.end();
  }
  /**
   * 换一个镜头看（太阳、灯）：cam 罩得住的都要，不管它在不在画面里。
   * name 是给谁备的，每一家留一套；rough 是最细只用到第几级；seen 是用平常的材质，不是投影。
   * 返回要画的那一组，和它跟上次比有没有变
   */
  shade(name: string, cam: T.Camera, rough: Detail = 0, least = 0, seen = false) {
    let rack = this.shades.get(name);
    if (!rack) {
      const dress = seen ? SEEN : name === "rain" ? ROOFED : CAST;
      rack = new Rack(dress, !seen, this.stage.renderer);
      this.shades.set(name, rack);
    }
    /* 坡上成片的树，影子比看见的那棵粗一级：影子的边本来就是化开的，叶子边上少几个点看不出来 */
    const level = (b: Bit) => Math.min(2, Math.max(b.mass ? b.detail + 1 : b.detail, rough)) as Detail;
    /* 手里拿着的那件每动一下就要重画，只画进近处那张；别的图隔好久才画一次，会留下它的影子 */
    return {
      group: rack.group,
      changed: this.cover(rack, cam, level, least, name === "near", CASTS.has(name)),
    };
  }
  /** 上次给这一家备好的那一组 */
  shadeOf(name: string) {
    return this.shades.get(name)!.group;
  }
  private cover(rack: Rack, cam: T.Camera, level = own, least = 0, held = false, casts = false) {
    const now = performance.now();
    FRUSTUM.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    rack.begin();
    for (const of of held && this.guest ? [this, this.guest] : [this])
      for (const b of of.bodies.values()) {
        /* 小块上长在草里的，影子已经和花投在一起了 */
        if ((casts && b.place === "plot") || !FRUSTUM.intersectsSphere(b.ball)) continue;
        if (of.went >= b.due) of.step(b);
        of.put(rack, b, now, level, least);
      }
    if (this.queue.waiting) this.stage.requestRender();
    return rack.end();
  }
  /** 只画石头、木头，全用这一种材质，画 cam 罩得住的 */
  asSolid(material: T.Material, cam: T.Camera, draw: (what: T.Group) => void) {
    this.roof ??= new Rack(
      { solid: () => material, wheel: () => material, cloth: () => material },
      true,
      this.stage.renderer,
    );
    this.cover(this.roof, cam);
    draw(this.roof.group);
  }
  /** 影子不用了，把那几套收掉 */
  bright() {
    for (const r of this.shades.values()) r.clear();
    this.shades.clear();
  }
  /** 顺着三个方向看，全场从哪到哪。算远处的影子图罩多大 */
  bounds(axes: T.Vector3[]) {
    const lo = axes.map(() => 1e9),
      hi = axes.map(() => -1e9);
    for (const { bits } of this.bodies.values())
      for (const { at, reach } of bits)
        axes.forEach((axis, i) => {
          const v = at.dot(axis);
          lo[i] = Math.min(lo[i], v - reach);
          hi[i] = Math.max(hi[i], v + reach);
        });
    return { lo, hi };
  }

  /* ---------- 每帧推一步 ---------- */
  /** 都歇下来了，没人用的网格还没扔完 */ private messy = false;
  private tick() {
    const waiting = () => this.jobs.size > 0 || !!this.reach || !!this.early;
    if (this.messy) this.messy = shapes.tidy(this.stage.until(2, 0.5));
    if (!this.bodies.size && !this.coming.length && !this.paving.length && !waiting()) return this.messy;
    if (this.rest) {
      this.rest = false;
      return true;
    }
    const now = performance.now(),
      until = this.stage.until(BUDGET);
    if (this.jobs.size) this.forge(until);
    this.fetch(until);
    if (this.coming.length) this.arrive(until);
    if (this.paving.length) this.lay(until);
    /* 场上用得到的细网格还没造好，先拿粗的顶着，造好一个换一个。这一帧别处已经用满了就不凑热闹，连着让五帧总要做一回 */
    if (this.queue.waiting && (performance.now() < this.stage.until(BUDGET, 0) || ++this.gave > 5)) {
      this.gave = 0;
      this.queue.work(until);
      this.dirty = true;
      this.looks++;
    }
    if (this.moving.size) this.grow(now);
    /* 颜色改在网格上，照画面这一套重填的时候才抄过去 */
    if (this.dye.busy) this.dirty = true;
    const dyeing = this.dye.busy && this.dye.tick(now),
      lighting = this.light(now);
    return (
      dyeing ||
      lighting ||
      waiting() ||
      this.messy ||
      this.moving.size > 0 ||
      this.coming.length > 0 ||
      this.paving.length > 0 ||
      this.queue.waiting
    );
  }
  /** 手里要拿的那一件，和一会儿多半要拿的：接着造零件 */
  private fetch(until: number) {
    while (this.reach) {
      const { p, steps } = this.reach,
        q = steps.next();
      if (q.done) {
        this.reach = undefined;
        this.grip(p, q.value);
      } else if (performance.now() >= until) return;
    }
    while (this.early && performance.now() < until) if (this.early.next().done) this.early = undefined;
  }
  /** 正在长、正在收的，往前推一步；到头的收拾掉 */
  private grow(now: number) {
    let live = false;
    for (const b of this.moving) {
      live = true;
      if (b.seen) this.dirty = true;
      if (b.place === "plot") this.stage.sun.shadow.needsUpdate = true;
      for (const q of b.bits) {
        if (!q.recoat) continue;
        if (now < q.recoat.until) q.recoat.step(now);
        else {
          q.recoat.drop();
          q.recoat = undefined;
        }
      }
      const { pose } = b;
      if (pose?.how === "drop" && !pose.hit && now >= pose.at + airOf(pose)) {
        pose.hit = true;
        this.onLand?.(b.id, b.foot, pose.size);
      }
      if (now < b.until) continue;
      this.moving.delete(b);
      b.pose = undefined;
      for (const q of b.bits) q.from = undefined;
      if (!b.bits.some((q) => q.gone !== Infinity)) continue;
      b.bits = b.bits.filter((q) => q.gone === Infinity || quit(q));
      if (b.bits.length || this.paving.some((q) => q.body === b)) this.measure(b);
      else this.bodies.delete(b.id);
      /* 全收完以后镜头里可能一件都不剩，也要重填一次 */
      this.dirty = true;
    }
    if (live) this.changes++;
    if (!this.moving.size) this.messy = true;
  }
  /** 长在草里的灌木投不投影 */
  set shady(on: boolean) {
    if (on === this.view.casts) return;
    this.view.casts = on;
    this.dirty = true;
  }
  /** 开场：坡上自己长的跟着草一起从地里长出来 */
  sprout(late: (x: number, z: number) => number) {
    const now = performance.now();
    for (const b of this.bodies.values()) {
      const w = this.has.get(b.id)?.wild;
      if (!w) continue;
      for (const q of b.bits) q.born = now + late(w.x, w.z);
      this.measure(b);
    }
    this.dirty = true;
    this.stage.requestRender();
  }
  /** 立刻全部摆好，不等下一帧：排队的都搭起来，要用的网格都造好 */
  flush() {
    while (this.jobs.size) this.forge(Infinity);
    this.arrive(Infinity);
    this.lay(Infinity);
    this.grow(performance.now());
    for (let i = 0; i < 3; i++) {
      this.dirty = true;
      this.frame();
      if (!this.queue.waiting) break;
      this.queue.work(Infinity);
      this.looks++;
    }
  }
  /** 石头木头上的旧痕图，趁空先画好 */
  touchUp() {
    paintPatina(this.redraw);
  }
  /** 画面里一共多少个面 */
  get triangles() {
    return this.view.triangles;
  }
}
/** 全由长在草里的灌木组成 */
const isLawn = ({ pieces, laid: { puts } }: Placed) =>
  puts.length > 0 && puts.every((q) => pieces[q.piece].lawn);
/** 长在草里的灌木，投影子不用另开一套的两种：站在中间小块上的，和草坡上自己长的。别的都是空的 */
const placeOf = (p: Placed): Body["place"] => {
  if (!isLawn(p)) return undefined;
  const { x, z } = p.laid.feet[0];
  return Math.abs(x) <= PLOT.width / 2 && Math.abs(z) <= PLOT.depth / 2 ? "plot" : p.wild && "wild";
};
/** 这一块不要了。返回 false，过滤时顺手用 */
const quit = (b: Bit) => {
  shapes.leave(b.kind);
  b.recoat?.drop();
  return false;
};
/** 是不是屋顶上的一片瓦 */
const tiled = (q: { kind: Kind }) => q.kind.piece.zone === "roof";
/** 离地 y 这么高，在这一块自己的坐标里是多高 */
const under = (m: T.Matrix4, y: number) => (y - m.elements[13]) / (m.elements[5] || 1);
/** 一长条的房子换料，离头一间越远越晚，毫秒 */
const ripple = (q: Part) => Math.min(400, q.far * 110);
/** 这片瓦底下是哪一间 */
const nearest = (coats: Map<Part, Recoat>, m: T.Matrix4) => {
  let best: Part | undefined,
    near = Infinity;
  for (const q of coats.keys()) {
    const d = apart(q.m.elements, m.elements);
    if (d < near) [best, near] = [q, d];
  }
  return best!;
};
/** 换屋顶时，多高的瓦晚多少毫秒：从檐口往上 */
const climbing = (puts: Put[], parts: Part[]) => {
  const ys = parts.filter((_, i) => puts[i]?.part).map((q) => q.m.elements[13]),
    low = Math.min(...ys),
    tall = Math.max(...ys) - low;
  return (m: T.Matrix4) =>
    ys.length > 1 ? 420 * Math.min(1, Math.max(0, (m.elements[13] - low) / Math.max(0.05, tall))) : 0;
};
/** 两个矩阵的位置隔多远 */
const apart = (a: number[], b: number[]) => Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
/** 用它自己挑好的那一级 */
const own = (b: Bit): Detail => b.detail;
/** 占屏幕多少才用第 k 级。now 是现在用着哪级 */
const LINES = [0.1, 0.036],
  edge = (k: number, now: Detail) => LINES[k] * (now > k ? 1.12 : 0.9);
