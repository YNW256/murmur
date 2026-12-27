import * as T from "three";
import type { Rocking } from "../water/brim";
import { Carousel } from "../material/carousel";
import { shared } from "../material/shared";
import type { Fresh, Placed } from "../things/things";
import type { Laid, Put } from "../things/types";
import { WAYS } from "./glsl-sway";
import { habitOf, type Habit } from "./habits";

/** 那张小图多大：一件两格，左半张一格，右半张一格，最多两千来件 */
const WIDE = 64,
  ROWS = 32,
  TAU = Math.PI * 2;

/** 怎么动。没写的是 root，从根上弯；rock 是硬的，闷闷地一颤；boat 浮在水上；别的见 types.ts 的 Put.joint */
export type Kind = "root" | "rock" | "boat" | "swing" | NonNullable<Put["joint"]>;
/**
 * 各种动法的脾气：hz 一秒几个来回，hush 停得多快（同 Habit），most 最多歪到多少。
 * q 开头的是压扁再弹回来的那一下
 */
const NATURE: Partial<
  Record<Kind, { hz: number; hush: number; most: number; qhz?: number; qhush?: number }>
> = {
  root: { hz: 0, hush: 0, most: 0.24 },
  hang: { hz: 0, hush: 0, most: 0.8 },
  /* 船：左右慢慢晃，荡三四下 */ boat: { hz: 0.62, hush: 0.13, most: 0.2, qhz: 1, qhush: 0.18 },
  /* 蘑菇伞：像果冻，颤三四下 */ cap: { hz: 3.1, hush: 0.11, most: 0.4, qhz: 4.6, qhush: 0.12 },
  /* 气球：又大又轻，让开以后飘飘地回来 */ float: { hz: 0.4, hush: 0.17, most: 0.34, qhz: 2.4, qhush: 0.13 },
  /* 蒲棒：秆子细、头沉，荡得开，过了头再回来两三下 */ rod: { hz: 0.98, hush: 0.105, most: 0.5 },
  /* 火：没有重量，手一走就立起来，多窜一下 */ flame: {
    hz: 2.3,
    hush: 0.3,
    most: 1.1,
    qhz: 2.6,
    qhush: 0.33,
  },
};

/** 整块一起晃的，撞一下、划一下就推一把。别的各有各的动法 */
export const BODY = new Set<Kind>(["root", "hang", "rock", "boat", "float"]);

/** 场上会动的一件：一棵树、一丛花、一盏挂着的灯、一扇门 */
export type Unit = {
  i: number;
  key: string;
  owner: string;
  asset: string;
  kind: Kind;
  habit: Habit;
  /** 调过的幅度、晃多久，1 是原样；枝干多硬，0.5 是原样 */ give: number;
  linger: number;
  firm: number;
  /** 根（或者钩子、门轴）在哪 */ x: number;
  y: number;
  z: number;
  /** 枝叶那一团：中心，三个方向的半径。没有叶子的就是整件 */ mid: T.Vector3;
  half: T.Vector3;
  top: number;
  /** 放大了几倍 */ size: number;
  /** 转角：门和秋千用 */ yaw: number;
  /** 只能沿着一个方向荡，along 是朝哪，弧度 */ plane: boolean;
  along: number;
  /** 推一把荡得开几成：1 是灯笼，吊桥的桥面沉，只有一点点 */ light: number;
  /** 现在往哪歪、歪多少，正往哪动 */ dx: number;
  dz: number;
  vx: number;
  vz: number;
  /** 有木头杆子的：上面那两个说的是树冠，这四个是杆子的梢头偏多少、往哪动 */ tx: number;
  tz: number;
  ux: number;
  uz: number;
  /** 被什么东西顶着，要歪到哪才舒服 */ gx: number;
  gz: number;
  /** 叶子在抖 */ shiver: number;
  /** 压扁几成、压得多快、被压在几成。船没有压扁，是一沉一浮，米 */ q: number;
  vq: number;
  gq: number;
  /** 绕着哪根轴转：车轮、跷跷板是自己的 z 轴，别的是自己的 y 轴 */ axis: T.Vector3;
  /** 自己的 x 轴本来翘着多少弧度，最多能翘多少。跷跷板用 */ slope: number;
  reach: number;
  /** Put.room：杆子上的盖子多大、板子多长、绳子多长、火多高 */ room: number;
  /** 不转不歪时的大小，自己的坐标，按放大几倍算好了。盖子、跷跷板用来算球碰到哪 */ own: T.Box3;
  /** 骑在谁身上（唱片骑在匣子上）：它歪，自己跟着歪 */ on?: Unit;
  /** 里头兜着球，正跟着球走，自己的弹簧先不算 */ ridden: boolean;
  /** 浮着的：贴着水的那一截半长、半宽，米。见 wade.ts */ hull: { L: number; B: number };
  /** 站在水里，或者浮在水上；脚边实的那一圈多大，米 */ wet: boolean;
  foot: number;
  /** 谁骑在自己身上 */ load: Unit[];
  /** 门开了多少弧度、转得多快、想开到哪 */ turn: number;
  spin: number;
  wish: number;
  /** 上次摇完身上还剩几成能掉的，那是什么时候。歇一会儿又长回来 */ stock: number;
  shook: number;
  /** 刚被撞过，到这时候才算下一次 */ cool: number;
};
const HANG: Habit = { give: 1, hz: 1, hush: 0.045, rustle: 0 },
  /** 一大张布挂着荡，自己兜着风，停得快一点 */ SLING: Habit = { ...HANG, hush: 0.1 },
  DOOR: Habit = { give: 1, hz: 1, hush: 0.5, rustle: 0 },
  ROD: Habit = { give: 1.7, hz: 1, hush: 0.1, rustle: 0, soft: true };
/** 浮着的里头，船以外的：一片叶子、一朵睡莲 */
export const slight = ({ hull: { L, B }, own }: Unit) => Math.max(L, B) < 0.3 && own.max.y - own.min.y < 0.12;
/** 浮着的 (x, z) 那一截，往下压得多快，米每秒。原地打转也搅得动水 */
export const sinking = (u: Unit, x: number, z: number) => {
  const [a, b] = [x - u.x, z - u.z];
  return u.vx * a + u.vz * b + u.vq + Math.abs(u.spin) * Math.hypot(a, b) * 0.4;
};
/** 摊平在水面上的一片，不到五厘米高 */
const flat = (g: T.BufferGeometry) =>
    (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!)).max.y < 0.05,
  pads = new Map<Habit, Habit>(),
  padOf = (h: Habit) => {
    if (!pads.has(h)) pads.set(h, { ...h, stem: undefined, soft: false, boat: true });
    return pads.get(h)!;
  };
const keyOf = (owner: string, q: Put) =>
  `${owner}|${Math.round(q.m.elements[12] * 1000)},${Math.round(q.m.elements[14] * 1000)}|${q.joint === "rod" ? "rod" + q.as : ""}${q.joint ?? (q.m.elements[13] > 0.12 && !q.part ? Math.round(q.m.elements[13] * 20) : "")}`;

/** 秆子顶上那个头（最上面三成），在场上占多大一块 */
const crown = (g: T.BufferGeometry, m: T.Matrix4) => {
  const at = g.attributes.position,
    { min, max } = g.boundingBox!,
    low = max.y - (max.y - min.y) * 0.33,
    box = new T.Box3(),
    p = new T.Vector3();
  for (let i = 0; i < at.count; i++)
    if (at.getY(i) >= low) box.expandByPoint(p.fromBufferAttribute(at, i).applyMatrix4(m));
  return box;
};
/** 蘑菇杆弯得没有伞歪得多 */
const STALK = 0.5,
  TIP = { pull: 7, drag: 1.9 },
  /**
   * 转起来的：drag 空转时停得多快，grip 快停下来时咬得多紧，slow 转到多慢（弧度每秒）才开始咬，
   * pull 停下来以前往原处拉多大劲
   */
  SPIN: Partial<Record<Kind, { drag: number; grip: number; slow: number; pull: number }>> = {
    vane: { drag: 0.5, grip: 1.5, slow: 5, pull: 9 },
    disc: { drag: 0.55, grip: 1.9, slow: 3, pull: 3.2 },
    wheel: { drag: 0.32, grip: 1.7, slow: 4, pull: 6 },
    /* 船头被撞歪了，慢慢转回来 */ boat: { drag: 0.9, grip: 0, slow: 1, pull: 1.3 },
  },
  texel = (i: number) => ((i >> 6) * WIDE * 2 + (i & 63)) * 4,
  mostOf = (u: Unit) =>
    (u.habit.wood
      ? 0.13
      : u.kind === "rock"
        ? u.habit.rocks
          ? 0.2
          : 0.08
        : /* 吊桥是一整块绕着绳结转的，歪多了绳头就离开桩子 */ u.light < 1
          ? 0.07
          : (NATURE[u.kind]?.most ?? 0.24)) * Math.max(0.6, Math.min(1.6, u.give)),
  /** 整块歪 (x, z) 弧度，离原点 (a, b, c) 的那一点挪了多少。和着色器里 stiff 一样算 */
  tilted = (x: number, z: number, a: number, b: number, c: number): [number, number, number] => {
    const m = Math.hypot(x, z);
    if (m < 1e-6) return [0, 0, 0];
    const p = new T.Vector3(a, b, c).applyAxisAngle(new T.Vector3(z / m, 0, -x / m), m);
    return [p.x - a, p.y - b, p.z - c];
  },
  /** 从根上弯的（灯杆），歪了 (x, z)，它身上离根 (a, b, c) 的那一点挪了多少。和着色器里 swayed 一样算 */
  bent = (x: number, z: number, a: number, b: number, c: number): [number, number, number] => {
    const y = Math.max(0, b),
      far = (y * y) / (y + 0.22),
      turn = (y * (y + 0.44)) / (y + 0.22) ** 2;
    return [
      x * far,
      -(a * x + c * z) * turn - (0.5 * (x * x + z * z) * far * far) / Math.max(y, 0.05),
      z * far,
    ];
  },
  /** 身上挂着、插着别的东西的那几种：灯杆、架子、柜子 */
  bears = (u: Unit) => u.kind === "rock" || (u.kind === "root" && !u.habit.wood && !u.habit.stem),
  /** 气球歪的时候整个飘开多少 */
  driftOf = (u: Unit): [number, number, number] => {
    const k = 0.55 * u.size;
    return [u.dx * k, -0.4 * (u.dx * u.dx + u.dz * u.dz) * k, u.dz * k];
  };

/** 每件东西一根弹簧。静下来的不算，也不占显卡 */
export class Sway {
  readonly units = new Map<string, Unit>();
  /** 正在动的 */ private awake = new Set<Unit>();
  private free: number[] = [];
  private data = new Float32Array(WIDE * 2 * ROWS * 4);
  private map = new Carousel(shared.uSway, this.data, WIDE * 2, ROWS);
  /**
   * 晃动走了多远，影子据此重画：两帧一次，看不出来。
   * 刮着风时影子本来就在重画，只补不够的那一点。
   */
  moved = 0;
  private blown = 0;
  private settled = false;
  constructor() {
    for (let i = WIDE * ROWS - 1; i > 0; i--) this.free.push(i);
  }
  /** 刚摆下一块：会动的给它一个编号。同一个根上的几块（树和脚边的叶子）共用一个 */
  claim({ of, put, m, solid, leafy }: Fresh): number {
    const plane = put.joint === "swing",
      its = habitOf(of.asset),
      /* 荷花贴着水面的那几片叶子：一株一株的秆子里，只有它们是漂着的，和睡莲一样晃 */
      own_ = its?.stem && put.wet === "float" && !solid && leafy && flat(leafy) ? padOf(its) : its,
      kind: Kind = plane
        ? "hang"
        : (put.joint ?? (own_?.boat && put.wet === "float" ? "boat" : own_?.stiff ? "rock" : "root")),
      habit =
        kind === "door"
          ? DOOR
          : kind === "rod"
            ? ROD
            : put.joint
              ? solid?.userData.panes
                ? SLING
                : HANG
              : own_,
      feel = of.laid.feel;
    /* 硬东西脚边的叶子不算它身上的 */
    if (!habit || habit.crop || (habit.leaves && !leafy) || (kind === "rock" && !solid)) return 0;
    const key = keyOf(of.id, put),
      old = this.units.get(key),
      g = leafy ?? solid;
    if (!g) return 0;
    const size = (q: T.BufferGeometry) => q.boundingBox ?? (q.computeBoundingBox(), q.boundingBox!),
      /* 硬东西上带着花、小旗的（篮子里的花、船头的旗），连硬的那块一起量，不然手只碰得着那几朵花 */
      own =
        solid && leafy && (put.joint || own_?.boat || own_?.stiff)
          ? size(leafy).clone().union(size(solid))
          : size(g),
      box = own.clone().applyMatrix4(m),
      e = m.elements,
      half = box.getSize(new T.Vector3()).multiplyScalar(0.5),
      /* 蒲棒：手碰的是顶上那个头，下面的细秆藏在叶子里 */
      head = kind === "rod" ? crown(g, m) : undefined,
      round = (own.max.x - own.min.x) / Math.max(0.01, own.max.z - own.min.z);
    if (head) head.getSize(half).multiplyScalar(0.5);
    /* 差不多是圆的一团：转个角度，方盒子会虚胖一圈，按原来的宽度算 */
    if (!head && round > 0.6 && round < 1.6)
      half.x = half.z = ((own.max.x - own.min.x + own.max.z - own.min.z) / 4) * m.getMaxScaleOnAxis();
    if (old) {
      old.give = feel?.give ?? 1;
      old.linger = feel?.linger ?? 1;
      old.habit = habit;
      /* 大的那一块说了算：先来的可能是脚边的叶子 */
      if (half.y > old.half.y) {
        old.half.copy(half);
        box.getCenter(old.mid);
        old.top = box.max.y;
      }
      return old.i;
    }
    const i = this.free.pop();
    if (!i) return 0;
    const u: Unit = {
      i,
      key,
      owner: of.id,
      asset: of.asset ?? "",
      kind,
      habit,
      give: feel?.give ?? 1,
      linger: feel?.linger ?? 1,
      firm: feel?.firm ?? 0.5,
      x: e[12],
      y: e[13],
      z: e[14],
      mid: (head ?? box).getCenter(new T.Vector3()),
      half,
      top: box.max.y,
      size: m.getMaxScaleOnAxis(),
      yaw: Math.atan2(e[8], e[10]),
      plane: plane || !!habit.rocks,
      light: 1 / (put.heavy ?? 1),
      along: habit.rocks ? Math.atan2(e[0], e[2]) : Math.atan2(e[8], e[10]),
      axis: (kind === "wheel" || kind === "tip"
        ? new T.Vector3(e[8], e[9], e[10])
        : new T.Vector3(e[4], e[5], e[6])
      ).normalize(),
      slope: Math.asin(Math.max(-1, Math.min(1, e[1] / Math.hypot(e[0], e[1], e[2])))),
      reach: 9,
      room: (put.room ?? 0.3) * m.getMaxScaleOnAxis(),
      own: new T.Box3(
        own.min.clone().multiplyScalar(m.getMaxScaleOnAxis()),
        own.max.clone().multiplyScalar(m.getMaxScaleOnAxis()),
      ),
      ridden: false,
      hull: { L: half.x, B: half.z },
      wet: false,
      foot: 0,
      load: [],
      q: 0,
      vq: 0,
      gq: 0,
      dx: 0,
      dz: 0,
      vx: 0,
      vz: 0,
      tx: 0,
      tz: 0,
      ux: 0,
      uz: 0,
      gx: 0,
      gz: 0,
      shiver: 0,
      turn: 0,
      spin: 0,
      wish: 0,
      stock: 1,
      shook: 0,
      cool: 0,
    };
    this.units.set(key, u);
    return i;
  }
  private keys = new WeakMap<Laid, Set<string>>();
  /** 场上换了东西：不在了的，编号收回来 */
  settle(list: Placed[]) {
    if (!this.units.size) return;
    const by = new Map(list.map((p) => [p.id, p]));
    for (const u of this.units.values()) {
      const p = by.get(u.owner);
      if (p) {
        let k = this.keys.get(p.laid);
        if (!k) this.keys.set(p.laid, (k = new Set(p.laid.puts.map((q) => keyOf(p.id, q)))));
        if (k.has(u.key)) continue;
      }
      this.units.delete(u.key);
      this.awake.delete(u);
      this.blank(u);
      this.free.push(u.i);
      this.map.send();
    }
  }
  /** 推一把：vx、vz 是一下子加上去的速度 */
  kick(u: Unit, vx: number, vz: number, shiver = 0) {
    u.vx += vx * u.give * u.light;
    u.vz += vz * u.give * u.light;
    const top = mostOf(u) * this.speedOf(u),
      v = Math.hypot(u.vx, u.vz);
    if (v > top) {
      u.vx *= top / v;
      u.vz *= top / v;
    }
    u.shiver = Math.min(1.6, Math.max(u.shiver, shiver));
    this.awake.add(u);
  }
  /** 压一下：vq 是一下子加上去的速度，正的是往下压 */
  squash(u: Unit, vq: number) {
    u.vq += vq * u.give;
    this.awake.add(u);
  }
  /** 压着它，停在那么扁 */
  press(u: Unit, q: number) {
    if (u.gq === q) return;
    u.gq = q;
    this.awake.add(u);
  }
  /** 拨一下，让它转起来：弧度每秒 */
  twirl(u: Unit, spin: number) {
    u.spin += spin;
    this.awake.add(u);
  }
  /** 顶着它，让它歪在那里；松开就是 (0, 0) */
  lean(u: Unit, x: number, z: number) {
    if (u.gx === x && u.gz === z) return;
    u.gx = x;
    u.gz = z;
    this.awake.add(u);
  }
  /** 门想开到哪 */
  open(u: Unit, wish: number) {
    if (u.wish === wish) return;
    u.wish = wish;
    this.awake.add(u);
  }
  wake(u: Unit) {
    this.awake.add(u);
  }
  /** 晃得多快，弧度每秒：越高越慢；挂着的就是个摆，绳子越长越慢 */
  speedOf(u: Unit) {
    const soft = u.give ** -0.25;
    if (u.kind === "hang") return Math.sqrt(9.8 / Math.max(0.12, u.y - u.mid.y)) * 0.8;
    if (u.kind === "rock") return TAU * u.habit.hz * soft;
    if (u.kind === "boat")
      /* 小的荷叶晃得快，大船晃得慢 */
      return (
        TAU *
        NATURE.boat!.hz *
        Math.min(2.6, Math.max(0.8, Math.sqrt(0.5 / Math.max(0.05, u.half.x, u.half.z)))) *
        soft
      );
    if (u.kind === "rod")
      return ((TAU * NATURE.rod!.hz) / Math.sqrt(Math.max(0.4, (u.top - u.y) / 0.6))) * soft;
    if (u.kind === "root")
      return (
        ((2 ** (0.8 * (u.firm - 0.5)) * TAU * u.habit.hz) / Math.sqrt(Math.max(0.35, (u.top - u.y) / 1.4))) *
        soft
      );
    return TAU * (NATURE[u.kind]?.hz ?? 1) * soft;
  }
  /** 往前推一步。返回还有没有在动的 */
  tick(dt: number) {
    if (!this.awake.size) {
      shared.uSwayGo.value.x = this.bent || this.rough ? 1 : 0;
      return false;
    }
    shared.uSwayGo.value.y += dt;
    let most = 0;
    for (const u of this.awake) {
      const n = Math.ceil(dt / 0.008),
        h = dt / n,
        w = this.speedOf(u),
        nature = NATURE[u.kind],
        hush = (nature?.hush || u.habit.hush) / Math.max(0.2, u.linger),
        c = 2 * hush * w;
      for (let k = 0; k < n && !u.ridden; k++) {
        u.vx += (w * w * (u.gx - u.dx) - c * u.vx) * h;
        u.vz += (w * w * (u.gz - u.dz) - c * u.vz) * h;
        u.dx += u.vx * h;
        u.dz += u.vz * h;
      }
      const stem = u.kind === "root" ? this.stem(u, n, h) : 0;
      if (u.plane) {
        const s = Math.sin(u.along),
          k = Math.cos(u.along),
          far = u.dx * s + u.dz * k,
          go = u.vx * s + u.vz * k;
        u.dx = far * s;
        u.dz = far * k;
        u.vx = go * s;
        u.vz = go * k;
      }
      if (nature?.qhz && (u.q || u.vq || u.gq)) {
        const s = TAU * nature.qhz;
        for (let k = 0; k < n; k++) {
          u.vq += (s * s * (u.gq - u.q) - ((2 * nature.qhush!) / Math.max(0.2, u.linger)) * s * u.vq) * h;
          u.q += u.vq * h;
        }
      }
      const spins = this.whirl(u, n, h);
      const top = mostOf(u),
        far = Math.hypot(u.dx, u.dz);
      if (far > top) {
        u.dx *= top / far;
        u.dz *= top / far;
      }
      /* 树叶碰过以后抖得最久，树干早停了它还在沙沙响 */
      u.shiver *= Math.exp(-dt * (u.habit.wood ? 1.25 : 1.7));
      if (u.shiver < 0.02) u.shiver = 0;
      if (u.kind === "door") {
        /* 推开时快，合上时慢慢的，合上还会轻轻磕一下 */
        const s = u.wish ? 8 : 3.4;
        for (let k = 0; k < n; k++) {
          u.spin += (s * s * (u.wish - u.turn) - 2 * 0.5 * s * u.spin) * h;
          u.turn += u.spin * h;
        }
      }
      const off = u.ridden
          ? 0
          : u.plane
            ? Math.abs(Math.hypot(u.dx, u.dz) - Math.abs(u.gx * Math.sin(u.along) + u.gz * Math.cos(u.along)))
            : Math.hypot(u.dx - u.gx, u.dz - u.gz),
        go = Math.hypot(u.vx, u.vz);
      most = Math.max(most, go, Math.abs(u.spin), u.shiver, Math.abs(u.vq), stem);
      if (
        !stem &&
        off < 5e-4 &&
        go < 6e-3 &&
        !spins &&
        Math.abs(u.q - u.gq) < 4e-4 &&
        Math.abs(u.vq) < 6e-3 &&
        !u.shiver &&
        (u.kind !== "door" || (Math.abs(u.wish - u.turn) < 3e-3 && Math.abs(u.spin) < 0.01))
      ) {
        if (u.ridden) {
          /* 球坐在里头，歪着的那一点就是它停下来的样子 */
        } else if (!u.plane) {
          u.dx = u.gx;
          u.dz = u.gz;
        } else if (!u.gx && !u.gz) u.dx = u.dz = 0;
        u.turn = u.wish;
        u.q = u.gq;
        u.vx = u.vz = u.vq = u.spin = 0;
        /* 树冠站定了，杆子跟它对齐，不剩那一点点零头 */
        if (u.habit.wood) [u.tx, u.tz] = [u.dx * u.habit.wood.take, u.dz * u.habit.wood.take];
        this.awake.delete(u);
      }
      this.write(u);
      for (const r of u.load) if (!this.awake.has(r)) this.write(r);
    }
    this.map.send();
    shared.uSwayGo.value.x = 1;
    const wind = shared.uWindWent.value,
      went = Math.abs(wind - this.blown);
    this.blown = wind;
    if (most > 0.02) this.moved += Math.max(0, dt * 0.4 - went);
    this.settled = true;
    return this.awake.size > 0;
  }
  /**
   * 能一直转的那几样。没人碰就慢慢停，停的时候总回到原来那个方向：
   * 轮子总有一边重一点，最后来回摆两下就停在那。返回还在不在转
   */
  private whirl(u: Unit, n: number, h: number) {
    const spin = SPIN[u.kind];
    if (u.kind === "tip") {
      /* 跷跷板：两头差不多重，慢慢落回原来着地的那一头，磕到地弹一下 */
      const [low, high] = [-u.reach - u.slope, u.reach - u.slope];
      for (let k = 0; k < n; k++) {
        u.spin += (TIP.pull * (u.wish - u.turn) - (TIP.drag / Math.max(0.2, u.linger)) * u.spin) * h;
        u.turn += u.spin * h;
        if (u.turn < low || u.turn > high) {
          u.turn = Math.min(high, Math.max(low, u.turn));
          u.spin *= Math.abs(u.spin) > 0.25 ? -0.28 : 0;
        }
      }
      if (Math.abs(u.wish - u.turn) > 1.5e-3 || Math.abs(u.spin) > 0.01) return true;
      u.turn = u.wish;
      u.spin = 0;
      return false;
    }
    if (!spin || (!u.spin && u.turn === u.wish)) return false;
    for (let k = 0; k < n; k++) {
      const gap = Math.atan2(Math.sin(u.wish - u.turn), Math.cos(u.wish - u.turn)),
        calm = Math.exp(-((u.spin / spin.slow) ** 2));
      u.spin +=
        (spin.pull * (0.2 + 0.8 * calm) * Math.sin(gap * 0.5) * 2 -
          (spin.drag / Math.max(0.2, u.linger) + spin.grip * calm) * u.spin) *
        h;
      u.turn += u.spin * h;
    }
    const gap = Math.atan2(Math.sin(u.wish - u.turn), Math.cos(u.wish - u.turn));
    if (Math.abs(gap) > 2e-3 || Math.abs(u.spin) > 0.012) return true;
    u.turn = u.wish;
    u.spin = 0;
    return false;
  }
  /** 树干、主枝：树冠歪过去就拽着它走一点，自己再快快地颤两下。返回还动得多快，0 是停了 */
  private stem(u: Unit, n: number, h: number) {
    const { wood } = u.habit;
    if (!wood) return 0;
    const w = (TAU * wood.hz * 2 ** (u.firm - 0.5)) / Math.sqrt(Math.max(0.35, (u.top - u.y) / 1.4)),
      c = 2 * (wood.hush / Math.max(0.2, u.linger)) * w,
      [gx, gz] = [u.dx * wood.take, u.dz * wood.take];
    for (let k = 0; k < n; k++) {
      u.ux += (w * w * (gx - u.tx) - c * u.ux) * h;
      u.uz += (w * w * (gz - u.tz) - c * u.uz) * h;
      u.tx += u.ux * h;
      u.tz += u.uz * h;
    }
    const top = wood.flex * Math.max(0.3, Math.min(1.8, u.give)) * 2 ** (1 - 2 * u.firm),
      far = Math.hypot(u.tx, u.tz);
    if (far > top) {
      u.tx *= top / far;
      u.tz *= top / far;
    }
    const go = Math.hypot(u.ux, u.uz);
    if (go < 4e-3 && Math.hypot(u.tx - gx, u.tz - gz) < 3e-4) {
      [u.tx, u.tz] = [gx, gz];
      u.ux = u.uz = 0;
      return 0;
    }
    return go + 1e-3;
  }
  /** 在杆子上推一把。树冠那一份用 kick */
  bump(u: Unit, vx: number, vz: number) {
    if (!u.habit.wood) return;
    u.ux += vx * u.give;
    u.uz += vz * u.give;
    this.awake.add(u);
  }
  /** 编号是这个的船，现在晃成什么样。没在晃、不是船、只是一片小叶子，就是空的 */
  posed(i: number): Rocking | undefined {
    for (const u of this.units.values()) {
      if (u.i !== i) continue;
      if (u.kind !== "boat" || slight(u) || !(u.dx || u.dz || u.turn || u.q)) return;
      const lean = Math.hypot(u.dx, u.dz),
        m = new T.Matrix4().makeRotationY(u.turn),
        axis = new T.Vector3(u.dz, 0, -u.dx).normalize();
      if (lean > 1e-5) m.premultiply(new T.Matrix4().makeRotationAxis(axis, lean));
      m.multiply(new T.Matrix4().makeTranslation(-u.x, -u.y, -u.z));
      m.premultiply(new T.Matrix4().makeTranslation(u.x, u.y - u.q, u.z));
      return { m, push: (x, z) => sinking(u, x, z) };
    }
    return undefined;
  }
  private rough = false;
  /** 水上起波了，或者平了：浮着的跟着起伏。平了就写回零，和没有波时一个像素都不差 */
  float(rough: boolean) {
    if (this.rough === rough) return;
    this.rough = rough;
    let some = false;
    for (const u of this.units.values())
      if (u.kind === "boat") {
        some = true;
        this.write(u);
      }
    if (some) this.map.send();
    this.settled = true;
  }
  private blank(u: Unit) {
    this.data.fill(0, texel(u.i), texel(u.i) + 4);
    this.data.fill(0, texel(u.i) + WIDE * 4, texel(u.i) + WIDE * 4 + 4);
  }
  /** 这一件现在的样子，写进图里 */
  write(u: Unit) {
    const o = texel(u.i),
      m = o + WIDE * 4,
      { data } = this;
    let [x, z, way, turn] = [u.dx, u.dz, u.shiver, u.turn],
      [ox, oy, oz, more] = [0, 0, 0, 0];
    switch (u.kind) {
      case "root":
        if (u.habit.wood) {
          /* 一头埋死的杆子，见 glsl-sway.ts 的 wooden */
          [ox, oy, oz, more] = [u.tx, u.tz, u.top - u.y, u.habit.wood.shape];
          /* 杆子还在颤、叶子已经不抖了：留一点点，着色器才知道要来读 */
          if (!x && !z && !way && (ox || oy)) way = 1e-4;
        }
        break;
      case "rock":
        way = WAYS.rigid + u.shiver / 4;
        if (u.on) {
          /* 摞在上面的箱子，跟着底下那只歪 */
          [ox, oy, oz] = tilted(u.on.dx, u.on.dz, u.x - u.on.x, u.y - u.on.y, u.z - u.on.z);
          x += u.on.dx;
          z += u.on.dz;
        }
        break;
      case "boat":
        way = WAYS.rigid;
        oy = -u.q;
        /* 水上有波：跟着起伏。告诉着色器自己多长、多宽，它去问船头船尾、两边船舷下面的水有多高 */
        if (this.rough) {
          way = WAYS.afloat;
          [ox, oz] = [Math.max(0.05, u.hull.L), Math.max(0.05, u.hull.B)];
        }
        break;
      case "float":
        /* 歪的时候整个飘开一点，也低一点 */
        way = WAYS.rigid;
        [ox, oy, oz] = driftOf(u);
        more = u.q;
        break;
      case "vane":
      case "disc":
      case "wheel":
      case "tip": {
        way = u.kind === "wheel" || u.kind === "tip" ? WAYS.axle : WAYS.rigid;
        x = z = 0;
        if (u.on) {
          x = u.on.dx;
          z = u.on.dz;
          [ox, oy, oz] = tilted(x, z, u.x - u.on.x, u.y - u.on.y, u.z - u.on.z);
        }
        break;
      }
      case "hang":
        if (u.on) {
          /* 灯杆歪了，钩子跟着杆子走，灯才还挂在上面 */
          const by = u.on.kind === "rock" ? tilted : bent;
          [ox, oy, oz] = by(u.on.dx, u.on.dz, u.x - u.on.x, u.y - u.on.y, u.z - u.on.z);
          if (ox || oy || oz) {
            more = -1;
            way ||= 1e-4;
          }
        }
        break;
      case "cap":
        way = WAYS.rigid;
        more = u.q;
        if (u.on) {
          /* 杆子弯了多少，伞就跟着挪多少 */
          const y = u.y - u.on.y,
            far = (STALK * y * y) / (y + 0.22);
          [ox, oy, oz] = [x * far, -0.5 * (x * x + z * z) * STALK * far, z * far];
        }
        break;
      case "stalk":
        if (u.on) [x, z] = [u.on.dx * STALK, u.on.dz * STALK];
        break;
      case "flame":
        way = WAYS.flame;
        more = u.q;
        break;
      case "strand":
        way = WAYS.strand;
        more = u.room;
        if (u.on) {
          const [dx, dy, dz] = driftOf(u.on),
            e = u.axis,
            r = tilted(
              u.on.dx,
              u.on.dz,
              u.x + e.x * u.room - u.on.x,
              u.y + e.y * u.room - u.on.y,
              u.z + e.z * u.room - u.on.z,
            );
          [ox, oy, oz] = [dx + r[0], dy + r[1], dz + r[2]];
        }
        break;
    }
    /* 站好了的，一格全写成零：着色器走的就是从没碰过的那条路，一个像素都不差 */
    if (
      !x &&
      !z &&
      !turn &&
      !ox &&
      !oy &&
      !u.shiver &&
      (u.habit.wood || (!oz && (!more || way === WAYS.strand)))
    )
      way = more = oz = 0;
    data[o] = x;
    data[o + 1] = z;
    data[o + 2] = way;
    data[o + 3] = turn;
    data[m] = ox;
    data[m + 1] = oy;
    data[m + 2] = oz;
    data[m + 3] = more;
  }
  /** 谁骑在谁身上：盖子和杆子、绳子和气球、唱片和匣子、上面的箱子和底下的、灯和灯杆 */
  pair() {
    const by = new Map<string, Unit[]>();
    for (const u of this.units.values()) {
      u.on = undefined;
      u.load = [];
      const l = by.get(u.owner);
      if (l) l.push(u);
      else by.set(u.owner, [u]);
    }
    for (const l of by.values()) {
      if (l.length < 2) continue;
      const near = (u: Unit, kind: Kind) =>
          l
            .filter((q) => q !== u && q.kind === kind)
            .sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0] as
            Unit | undefined,
        base = l
          .filter((q) => q.kind === "rock")
          .sort((a, b) => a.y - b.y || b.half.length() - a.half.length())[0] as Unit | undefined;
      for (const u of l) {
        if (u.kind === "cap") {
          u.on = near(u, "stalk");
          if (!u.on) continue;
          u.on.on = u;
          u.load.push(u.on);
        } else if (u.kind === "strand") u.on = near(u, "float");
        else if (u.kind === "rod") u.on = near(u, "root");
        else if (u.kind === "vane" || u.kind === "disc" || u.kind === "wheel" || u.kind === "tip")
          u.on = base;
        else if (u.kind === "hang")
          /* 钩子在谁身上。隔得远的不算：一排架子各挂各的 */
          u.on = l
            .filter(
              (q) =>
                bears(q) &&
                Math.abs(u.x - q.mid.x) < q.half.x + 0.08 &&
                Math.abs(u.z - q.mid.z) < q.half.z + 0.08 &&
                Math.abs(u.y - q.mid.y) < q.half.y + 0.08,
            )
            .sort((a, b) => b.half.length() - a.half.length())[0];
        else if (
          u.kind === "rock" &&
          base &&
          u !== base &&
          u.y > base.y + 0.05 &&
          Math.hypot(u.x - base.x, u.z - base.z) < 0.15
        )
          u.on = base;
        if (u.on && u.kind !== "cap") u.on.load.push(u);
      }
    }
  }
  /** 有没有停着、但还歪着的：球还顶着的那一丛，开着的门 */
  private get bent() {
    /* 只在刚静下来的那一刻数一遍 */
    if (!this.settled) return !!shared.uSwayGo.value.x;
    this.settled = false;
    for (const u of this.units.values()) if (u.dx || u.dz || u.turn || u.q || u.tx || u.tz) return true;
    return false;
  }
  /** 全部站直 */
  still() {
    for (const u of this.units.values())
      u.dx =
        u.dz =
        u.vx =
        u.vz =
        u.tx =
        u.tz =
        u.ux =
        u.uz =
        u.gx =
        u.gz =
        u.shiver =
        u.turn =
        u.spin =
        u.wish =
        u.q =
        u.vq =
        u.gq =
          0;
    this.awake.clear();
    this.data.fill(0);
    this.map.send();
    shared.uSwayGo.value.x = 0;
  }
}
