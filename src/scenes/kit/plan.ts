/**
 * 一处场景正在摆的那张台面。配方（src/scenes/*.ts）和布局（kit/layouts）都往它上面放东西，规矩由它守：
 * 不互相穿、树冠不扎进屋里、路上和门前不堵、高的不挡镜头、一处只该有一个的不重样、同一种树和花只穿两三副样子。
 *
 * 招牌（still）：set 照写着的位置放，一点不抖，挑东西总挑写在最前面的，所以配方里写的就是最好看的那一副。
 * 别的种子围着它换：位置、品种、朝向、路弯多少，连左右都可能对调。
 */
import { assetOf } from "../../assets";
import { dice, type Dice } from "../../engine/kit/clay";
import type { Own } from "../../engine/paint/strokes";
import { lookIndex } from "../../engine/things/vary";
import { clone, origin, type Doc } from "../../app/doc";
import { heft, horizon, mostOf, pool, sizeOf, stagingOf, standIn, type Role } from "./cast";
import { brush, curved, dot, line, ring, type Brush, type Pt, type Round } from "./draw";

export type View = [from: number[], to: number[]];
export type Spot = Box & {
  id: string;
  /** 旁边的离它多远 */ r: number;
  crown?: number;
  tall: number;
  /** 是房子：树冠离它再远一点 */ main?: boolean;
};
/** 放好的主角：门在哪、朝哪 */
export type Hero = Spot & { k: number; door: Pt; /** 朝外的方向 */ out: Pt };
export type Put = {
  k?: number;
  /** 朝向，度。0 朝着镜头 */ turn?: number;
  /** 招牌里是第几个样子 */ seed?: number;
  /** 别的种子会挪开多远、多转多少度 */ roam?: number;
  spin?: number;
  /** 别的种子里有几成没有它 */ skip?: number;
  /** 只在别的种子里才有，招牌里没有 */ extra?: boolean;
  /** 能站在铺好的地上、水里、田里 */ on?: "paved" | "water" | "crop";
  /** 一定要放：找不到空位也放在写着的地方 */ must?: boolean;
  /** 会挡着路、挡着门也没关系（灯串、桥头的石头） */ loose?: boolean;
  /** 能和旁边的挤到几成，平常八成。长屋背后的树要靠上去，写小一点 */ tight?: number;
  /** 一处能有好几个：巷子两边的房子 */ many?: boolean;
  own?: Own;
  /** 只要房子；多压得住场面才行（见 heft）。照气氛抽主角的时候用 */ home?: boolean;
  over?: number;
};
export type Pad = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  turn: number;
  kind: "paved" | "water" | "crop";
};
/** 地上的一个方块，转了 turn 度 */
type Box = { x: number; z: number; hx: number; hz: number; turn: number };
/** 两个方块隔多远，负的是插进去多深 */
const between = (a: Box, b: Box) => {
  let gap = -1e9;
  for (const t of [a.turn, a.turn + 90, b.turn, b.turn + 90]) {
    const c = Math.cos(t * DEG),
      s = Math.sin(t * DEG),
      half = (q: Box) => {
        const d = (q.turn - t) * DEG;
        return Math.abs(Math.cos(d)) * q.hx + Math.abs(Math.sin(d)) * q.hz;
      };
    gap = Math.max(gap, Math.abs((b.x - a.x) * c - (b.z - a.z) * s) - half(a) - half(b));
  }
  return gap;
};
/** 一点离方块多远，在里头是 0 */
const apart = (b: Box, x: number, z: number) => {
  const c = Math.cos(b.turn * DEG),
    s = Math.sin(b.turn * DEG),
    [dx, dz] = [x - b.x, z - b.z];
  return Math.hypot(
    Math.max(0, Math.abs(dx * c - dz * s) - b.hx),
    Math.max(0, Math.abs(dx * s + dz * c) - b.hz),
  );
};
type Want = {
  line?: boolean;
  fills?: boolean;
  /** 前面用过的也行 */ again?: boolean;
  /** 不管一处最多几个 */ many?: boolean;
  /** 不高过多少厘米；多压得住场面才行，见 heft */ under?: number;
  over?: number;
  /** 只要房子 */ home?: boolean;
  /** 这里没有水 */ dry?: boolean;
};
type Lane = { id: string; p: Pt[]; r: number; kind: "path" | "water" | "fence" };
/** 挨着的种子也要抽出不相干的数 */
const stir = (a: number, b: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 1;
};
const two = (v: number) => Math.round(v * 100) / 100,
  /** 从画面正中到上沿是十九度，留一点天 */ HALF = 16.4;
const DEG = Math.PI / 180,
  near = (p: Pt[], x: number, z: number) => {
    let best = 1e9;
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]],
        [dx, dz] = [b[0] - a[0], b[1] - a[1]],
        t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
    }
    return best;
  };
/** 船和水里长的：整个都得在水里。香蒲、码头这些能站在水边的不算 */
export const floats = (id: string) => {
  const a = assetOf(id);
  return !!a?.wet || (a?.group === "yard" && a.place === "point" && stagingOf(id)?.as[0] === "water");
};

/** 明火，和怕火的布棚 */
const FIRES = new Set(["campfire", "grill"]),
  TENTS = new Set(["tent", "tarp"]);

export class Plan {
  readonly still: boolean;
  /** 左右对调了没有。台面上的坐标都是没对调的，写成笔画时才翻 */ readonly side: 1 | -1;
  readonly doc: Doc = clone(origin);
  /** 合哪些气氛：挑“*near”这种角色时照它找 */ mood: string[] = ["village"];
  /** 指定是热的地方。不写就看气氛：海边热，别处凉快 */ hot?: boolean;
  /** 这一处的气候：抽树、抽花草时，只长在另一种气候里的不要 */
  get clime() {
    return (this.hot ?? this.mood.includes("coast")) ? "hot" : "cool";
  }
  /** 从哪看、看着哪，米 */ view: View;
  readonly taken: Spot[] = [];
  readonly lanes: Lane[] = [];
  readonly pads: Pad[] = [];
  hero?: Hero;
  /** 整处最抢眼的那一个，镜头要装得下它。巷子、集市里 hero 会空着，它还在 */ private lead?: Hero;
  /** 这一处有水。水车、瀑布这些离不开水的，有水才当得了主角 */ wet = false;
  /** 路。灯、成对的、花都沿着它找地方 */ road?: Pt[];
  private readonly out: string[] = [];
  /** 画笔刷的，垫在最底下 */ private readonly under: string[] = [];
  private readonly used = new Map<string, number>();
  private readonly looks = new Map<string, number[]>();
  /** 一格多少厘米；东西再放大几倍 */ private S = 1;
  private B = 1;
  private n = 0;
  /** 用了布局：镜头照主角的高矮再退一退。写死镜头的不动 */ private fitted = false;
  private salt = 0;
  constructor(
    readonly seed: number,
    /** 摆在草坡上 */ readonly wide: boolean,
    /** 是哪一处、招牌的第几种样子，0 就是招牌。随机生成的没有 */ readonly take?: {
      id: string;
      nth: number;
      flip?: boolean;
      /** 招牌里房子和树都穿平常那一副 */ plain?: boolean;
    },
  ) {
    const { id: salt, nth, flip } = take ?? { id: "", nth: -1 };
    this.still = nth === 0;
    for (const c of salt) this.salt = Math.imul(this.salt ^ c.charCodeAt(0), 16777619);
    const r = dice(stir(seed, this.salt));
    /* 一次对调、一次不对调：点一下就看得出换了 */
    this.side = nth < 0 ? (r() < 0.5 ? -1 : 1) : !!flip === (nth % 2 === 0) ? -1 : 1;
    this.view = wide
      ? [
          [1.6, 2.5, 8.6],
          [0, 0.62, -0.5],
        ]
      : [
          [1.6, 2.75, 6.3],
          [0, 0.36, -0.12],
        ];
    this.doc.scene.ball = false;
    this.doc.area.shrubs = 0;
    if (wide) this.doc.area.size = "meadow";
    if (!this.still) {
      this.doc.plants.seed = 1 + Math.floor(r() * 90);
      this.doc.settings.seed = 1 + Math.floor(r() * 9000);
    }
  }
  /** 布局按小块的尺寸写（左右各 215，前 150，后 120）。草坡上地方大：铺开一些，东西也放大一些 */
  spread(space = 1.55, big = 1.3) {
    this.fitted = true;
    if (this.wide) [this.S, this.B] = [space, big];
  }

  /* ---------- 骰子 ---------- */
  /** 每一步自己的骰子：前面哪一步多试了几次，后面的不跟着变 */
  roll(): Dice {
    return dice(stir(this.seed, this.salt + ++this.n));
  }
  of(a: number, b: number) {
    return this.roll().of(a, b);
  }
  odds(p: number) {
    return this.roll()() < p;
  }
  /** 招牌总是第一个，别的种子随便挑 */
  choose<V>(l: readonly V[]): V {
    const v = this.roll().pick(l);
    return this.still ? l[0] : v;
  }
  /** 几样轮着来：挨着的两种样子一定不同。随机生成的就随便挑 */
  turn<V>(l: readonly V[]): V {
    const n = this.take?.nth ?? Math.floor(this.of(0, 1e4));
    return l[(n + (n >> 1)) % l.length];
  }
  /** 招牌是 v，别的种子上下差这么多 */
  about(v: number, by: number) {
    const r = this.roll(),
      d = r() + r() - 1;
    return this.still ? v : v + d * by;
  }

  /* ---------- 选角 ---------- */
  /** 还能不能再放一个 */
  private left(id: string) {
    return (this.used.get(id) ?? 0) < mostOf(id);
  }

  /** 有没有这样摆件（文件还在不在） */
  knows(id: string) {
    return !!assetOf(id);
  }
  /** 摆了几盏灯 */
  lit() {
    let n = 0;
    for (const [id, k] of this.used) if (assetOf(id)!.group === "lamp") n += k;
    return n;
  }
  /**
   * who 是空格隔开的几个编号，写在前面的更合适；“*near”是照气氛找能当 near 的，“*near:farm”指定气氛。
   * 编号已经没有了的，换一样同类的；一样都没有，就空着
   */
  cast(who: string, want: Want = {}): string | undefined {
    const r = this.roll(),
      size = (id: string) => sizeOf(id).tall * (stagingOf(id)?.k ?? 1),
      ok = (id: string) => {
        const a = assetOf(id)!;
        return (
          (want.many || this.left(id)) && !want.line === (a.place === "point") && (!want.fills || !!a.fills)
        );
      },
      /* 照气氛抽来的再挑一道：别比主角还抢眼；当主角的，也别小得看不见。点了名的不管 */
      apt = (id: string) => {
        const a = assetOf(id)!;
        return (
          (!want.under || size(id) <= want.under) &&
          (!want.over || heft(id) >= want.over) &&
          (!want.home || a.group === "build") &&
          (!want.dry || a.group !== "water" || !!stagingOf(id)?.as.includes("mid"))
        );
      },
      asked: string[] = [],
      crowd: string[] = [];
    for (const w of who.split(" ")) {
      if (w[0] === "*") {
        const [name, mood] = w.slice(1).split(":"),
          role = name as Role,
          l = pool(role, mood ? [mood] : this.mood, this.clime);
        /* 这种气氛里没有能铺路、能照亮的，就用村子里的 */
        crowd.push(...(l.length || role === "hero" ? l : pool(role, ["village"], this.clime)));
      } else {
        asked.push(w);
      }
    }
    /* 点名的几样里有在的就用在的；一样都不在，才找同类顶上 */
    const there = asked.filter(
        (w) =>
          assetOf(w) &&
          /* 随机生成的，布局里写着的名字也要合气候。配方里点名的不管 */
          (this.hot === undefined || (stagingOf(w)?.clime ?? this.clime) === this.clime),
      ),
      names = there.length ? there : asked.flatMap((w) => standIn(w) ?? []);
    let first = names.filter(ok);
    /* 点名要摆好几个的（一排灯笼、四张长椅），不受“一处最多几个”管 */
    if (!first.length && !crowd.length) {
      want = { ...want, many: true };
      first = names.filter(ok);
    }
    if (this.still && first.length) return first[0];
    const rest = [...new Set(crowd)].filter((id) => ok(id) && apt(id)),
      /* 同一处别老是同一样 */
      fresh = (l: string[]) => {
        const l2 = want.again ? l : l.filter((id) => !this.used.has(id));
        return l2.length ? l2 : l;
      },
      a = fresh(first),
      b = fresh(rest);
    if (!a.length) return b.length ? r.pick(b) : undefined;
    if (!b.length) return r.pick(a);
    /* 点了名的多半还是它们，偶尔换一样别的 */
    return r() < a.length / (a.length + Math.min(3, b.length)) ? r.pick(a) : r.pick(b);
  }
  /** 第几个样子。成片的树和花只穿两三副，网格才共用得上 */
  private lookFor(id: string) {
    const r = this.roll(),
      a = assetOf(id)!,
      l = this.looks.get(id) ?? [],
      most = { tree: 2, shrub: 2, plant: 2, stone: 3 }[a.group as string] ?? 4;
    this.looks.set(id, l);
    let seed = 1 + Math.floor(r() * 900);
    if (l.length < most) {
      const i = lookIndex(a, seed);
      if (!l.includes(i)) l.push(i);
      return seed;
    }
    for (let i = 0; i < 80 && !l.includes(lookIndex(a, seed)); i++) seed = 1 + Math.floor(r() * 900);
    return seed;
  }
  /** 这样东西当主角时几倍大，和写在最前面的那样比 */
  private kin(id: string, who: string) {
    const first = who.split(" ").find((w) => w[0] !== "*"),
      of = (q?: string) => (q && stagingOf(q)?.k) || 1;
    return first && first !== id ? of(id) / of(first) : 1;
  }

  /* ---------- 地方够不够 ---------- */
  roomOf(id: string, k: number) {
    return (sizeOf(id).room * k * this.B) / this.S;
  }
  crownOf(id: string, k: number) {
    const c = sizeOf(id).crown;
    return c && (c * k * this.B) / this.S;
  }
  /** 离路中间多远 */
  offRoad(x: number, z: number) {
    return this.road ? near(this.road, x, z) : 1e9;
  }
  private inPad(p: Pad, x: number, z: number, more: number) {
    const c = Math.cos(p.turn * DEG),
      s = Math.sin(p.turn * DEG),
      [dx, dz] = [x - p.x, z - p.z];
    return Math.hypot((dx * c - dz * s) / (p.rx + more), (dx * s + dz * c) / (p.rz + more)) < 1;
  }
  /** 高的东西挡没挡住从镜头看主角的那一道 */
  private hides(x: number, z: number, wide: number, tall: number) {
    if (tall < 100) return false;
    const [from, to] = this.view,
      k = 100 / this.S,
      [cx, cz] = [from[0] * k, from[2] * k],
      [hx, hz] = this.hero ? [this.hero.x, this.hero.z] : [to[0] * k, to[2] * k],
      l = Math.hypot(hx - cx, hz - cz) || 1,
      along = ((x - cx) * (hx - cx) + (z - cz) * (hz - cz)) / l;
    /* 在主角身后的随便；贴着镜头的不行 */
    if (along > l - 10) return false;
    if (along < 0.34 * l && Math.hypot(x - cx, z - cz) < 0.34 * l + wide) return true;
    const off = Math.abs((x - cx) * (hz - cz) - (z - cz) * (hx - cx)) / l;
    /* 灯杆这样细的，不正对着就行 */
    const spare = wide < 24 ? 0.3 : 1;
    return off < wide * 0.92 + spare * (this.hero ? this.hero.r * 0.5 : 26) * Math.min(1, along / l + 0.1);
  }
  /** 正好站在镜头和屋门之间，又高得把门遮住：灯、路牌、木桶都往旁边让一让 */
  private blocks(id: string, x: number, z: number, k: number) {
    const h = this.hero,
      { group } = assetOf(id)!;
    if (!h || h.id === id || group === "tree" || group === "plant" || group === "shrub") return false;
    const q = 100 / this.S,
      [cx, eye, cz] = this.view[0].map((v) => v * q),
      [dx, dz] = [h.door[0] - cx, h.door[1] - cz],
      l = Math.hypot(dx, dz) || 1,
      along = ((x - cx) * dx + (z - cz) * dz) / l,
      high = (sizeOf(id).tall * k * this.B) / this.S;
    if (along <= 0 || along > l - 4) return false;
    /* 从上往下看，它能遮住身后多长一截地。灯不管多矮，正对着门就像立在路中间 */
    const lamp = group === "lamp" && along > l * 0.6;
    if (!lamp && high < eye && (high * along) / (eye - high) < l - along) return false;
    const door = ((lamp ? 24 : 15) * h.k * this.B) / this.S;
    return Math.abs((x - cx) * dz - (z - cz) * dx) / l < this.roomOf(id, k) * 0.8 + (door * along) / l;
  }
  /**
   * 离别人够不够远：1 是刚好，小于 1 是挤了几成。
   * 硬的东西照各自转过去以后的方块量；树冠别扎进房子里，两棵树也别长成一团
   */
  private clear(id: string, x: number, z: number, k: number, turn = 0) {
    const crown = this.crownOf(id, k),
      high = sizeOf(id).tall * k,
      me = this.boxOf(id, x, z, k, turn),
      house = assetOf(id)!.group === "build" || TENTS.has(id);
    let least = 9;
    for (const s of this.taken) {
      /* 火离屋子、帐篷远一点 */
      const off = (FIRES.has(id) && (s.main || TENTS.has(s.id))) || (house && FIRES.has(s.id)) ? 30 : 4;
      const got =
        crown && s.crown
          ? Math.hypot(s.x - x, s.z - z) / ((s.crown + crown) * 0.62)
          : crown
            ? apart(s, x, z) / Math.max(me.hx, crown * (s.main ? 0.84 : s.tall > 90 ? 0.5 : 0.14))
            : s.crown
              ? apart(me, s.x, s.z) / Math.max(s.hx, s.crown * (high > 120 ? 0.8 : high > 80 ? 0.42 : 0.12))
              : /* 矮的能搁在屋檐底下 */ 1 +
                (between(me, high < 70 && s.tall > 100 ? { ...s, hx: s.hx * 0.86, hz: s.hz * 0.86 } : s) -
                  off) /
                  Math.max(12, Math.min(me.hx + me.hz, s.hx + s.hz) / 2);
      least = Math.min(least, got);
    }
    return least;
  }
  private boxOf(id: string, x: number, z: number, k: number, turn: number): Box {
    const { hx, hz } = sizeOf(id),
      q = (k * this.B) / this.S;
    return { x, z, hx: hx * q, hz: hz * q, turn };
  }
  /** slack 是能挤到几成 */
  fits(id: string, x: number, z: number, k: number, { on, loose, turn = 0 }: Put = {}, slack = 1): boolean {
    const { tall } = sizeOf(id),
      room = this.roomOf(id, k),
      crown = this.crownOf(id, k),
      high = tall * k;
    if (!this.wide) {
      /* 小块：整个都得站在地上 */
      const { hx, hz } = this.boxOf(id, x, z, k, turn),
        [c, s] = [Math.abs(Math.cos(turn * DEG)), Math.abs(Math.sin(turn * DEG))];
      if (Math.abs(x) > Math.min(236, 262 - hx * c - hz * s)) return false;
      if (z > Math.min(160, 174 - hx * s - hz * c) || z < -134) return false;
    }
    if (this.hides(x, z, crown ?? room, high)) return false;
    if (this.blocks(id, x, z, k)) return false;
    if (this.clear(id, x, z, k, turn) < slack) return false;
    if (!loose)
      for (const l of this.lanes)
        if (
          near(l.p, x, z) < l.r + room * (l.kind === "fence" ? 0.72 : 0.84) &&
          !(on === "water" && l.kind === "water")
        )
          return false;
    /* 漂在水上的整个都得在水里，湖岸歪进来的那一点也算上；香蒲站在水边也行 */
    const mine = this.pads.filter((p) => p.kind === on),
      into = (p: Pad) =>
        on !== "water"
          ? room * -0.3
          : floats(id)
            ? room * (assetOf(id)?.wet ? -0.85 : -1.2) - p.rz * 0.1
            : room * 0.5;
    if (mine.length && !mine.some((p) => this.inPad(p, x, z, into(p)))) return false;
    for (const p of this.pads) {
      if (p.kind === on) continue;
      if (this.inPad(p, x, z, room * (p.kind === "water" ? 0.8 : 0.5) + (p.kind === "water" ? 10 : 0)))
        return false;
    }
    return true;
  }
  /** 这一圈空出来，别放东西 */
  keep(x: number, z: number, r: number) {
    this.taken.push({ id: "", x, z, r, hx: r * 0.9, hz: r * 0.9, turn: 0, tall: 0 });
  }

  /* ---------- 放 ---------- */
  /** 照着平常那一副调出来的场景，招牌里大件不换样子：房子、树、城墙、整块的田 */
  private homely(group: string, id: string) {
    return (
      this.still &&
      !!this.take?.plain &&
      (group === "build" ||
        group === "tree" ||
        (group === "fence" && sizeOf(id).tall > 120) ||
        (group === "plant" && assetOf(id)!.place === "line"))
    );
  }
  private lay(id: string, x: number, z: number, k: number, turn: number, seed: number, own?: Own): Spot {
    const { group } = assetOf(id)!;
    if (this.homely(group, id)) own = { vary: 0, ...own };
    const spot: Spot = {
      id,
      ...this.boxOf(id, x, z, k, turn),
      r: this.roomOf(id, k),
      crown: this.crownOf(id, k),
      tall: sizeOf(id).tall * k,
      main: group === "build",
    };
    this.out.push(
      dot(id, x * this.S * this.side, z * this.S, { k: k * this.B, turn: turn * this.side, seed, own }),
    );
    this.taken.push(spot);
    this.used.set(id, (this.used.get(id) ?? 0) + 1);
    /* 有门的，门前空出能站几个人的地方 */
    if (group === "build") {
      const far = (sizeOf(id).front * k * this.B) / this.S + 24;
      this.keep(x + Math.sin(turn * DEG) * far, z + Math.cos(turn * DEG) * far, this.take ? 32 : 42);
    }
    return spot;
  }
  /** 照着 (x, z) 放：招牌里就在这儿；别的种子在旁边找个空位，换个样子 */
  set(who: string, x: number, z: number, o: Put = {}): Spot | undefined {
    const r = this.roll(),
      skipped = r() < (o.skip ?? 0),
      id = this.cast(who, { again: true, home: o.home, over: o.over, many: o.many }),
      { k: size = 1, turn = 0 } = o;
    if (this.still ? o.extra : skipped) return undefined;
    if (!id) return undefined;
    const k = size * this.kin(id, who);
    if (this.still) {
      const seed = o.seed ?? this.lookFor(id),
        /* 花草挨着谁都没关系 */
        soft = ["plant", "shrub"].includes(assetOf(id)!.group),
        tight = soft || o.must ? -99 : Math.min(o.tight ?? 9, this.take?.plain ? -1.5 : 0.8);
      /* 写着的位置站得下就站那儿；旁边那样换大了、站不下，就往外让一让 */
      for (let i = 0; i < 40 && this.clear(id, x, z, k, turn) < tight; i++) {
        const a = i * 2.4,
          q = 5 + i * 1.6,
          [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q];
        if (this.fits(id, px, pz, k, { ...o, turn }, Math.min(1, tight + 0.1)))
          return this.lay(id, px, pz, k, turn, seed, o.own);
      }
      return this.lay(id, x, z, k, turn, seed, o.own);
    }
    const tree = assetOf(id)!.group === "tree",
      roam = o.roam ?? (tree ? 30 : 16),
      spin = o.spin ?? 16,
      /* 招牌里本来就挨得近的，别的种子也能挨那么近 */
      first = who.split(" ").find((w) => assetOf(w)) ?? id,
      slack = Math.max(o.tight ?? 0.85, Math.min(1, this.clear(first, x, z, size, turn)));
    /* 先在跟前找；找不到，一圈圈往外、一回回缩小 */
    for (let i = 0; i < 54; i++) {
      const a = r() * 6.283,
        q = Math.sqrt(r()) * roam * (0.4 + 0.6 * Math.min(1, i / 6)) * (1 + Math.max(0, i - 12) * 0.08),
        small = i < 22 ? 1 : i < 38 ? 0.86 : 0.74,
        [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q * 0.8],
        kk = k * small * (o.must ? 1 : r.of(0.93, 1.07)),
        way = turn + (r() * 2 - 1) * spin;
      if (this.fits(id, px, pz, kk, { ...o, turn: way }, slack))
        return this.lay(id, px, pz, kk, way, this.lookFor(id), o.own);
    }
    return o.must ? this.lay(id, x, z, k, turn, this.lookFor(id), o.own) : undefined;
  }
  /** 照气氛抽来的小件，不许高过主角 */
  private shade(who: string) {
    return who.includes("*near") && this.hero && this.hero.tall < 150 ? this.hero.tall * 0.8 : undefined;
  }
  /** 在 (x, z) 附近找个空位放下，找不到就算了 */
  seek(
    who: string,
    x: number,
    z: number,
    reach: number,
    o: Put & { again?: boolean } = {},
  ): Spot | undefined {
    const r = this.roll(),
      id = this.cast(who, { again: o.again, under: this.shade(who) }),
      { k: size = 1 } = o;
    if (!id) return undefined;
    const base = size * this.kin(id, who);
    for (let i = 0; i < 36; i++) {
      const a = r() * 6.283,
        q = reach * (0.3 + 0.7 * r()) * (0.5 + i / 30),
        k = base * (i < 24 ? 1 : 0.82),
        [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q * 0.75],
        way = o.turn ?? r.of(-32, 32) + (assetOf(id)!.turn ?? 0);
      if (this.fits(id, px, pz, k, { ...o, turn: way }))
        return this.lay(id, px, pz, k, way, o.seed ?? this.lookFor(id), o.own);
    }
    return undefined;
  }
  /** 门旁边：side 是左手（1）还是右手（-1），off 是离门多远。花盆、木桶贴着墙根放 */
  porch({ x, z, hz, turn }: Spot, side: number, off = 50): { x: number; z: number; turn: number } {
    const [s, c] = [Math.sin(turn * DEG), Math.cos(turn * DEG)],
      far = hz + 9;
    return { x: x + s * far + c * off * side, z: z + c * far - s * off * side, turn };
  }
  /** 主角。门前空出能站几个人的地方 */
  star(who: string, x: number, z: number, o: Put = {}): Hero | undefined {
    const id = this.cast(who, { again: true, over: o.over ?? 140, home: o.home, dry: !this.wet });
    if (!id) return undefined;
    const r = this.roll(),
      /* 太高的收一收，不然镜头得退得老远，一整块地都小了 */
      most = this.fitted ? (this.wide ? 250 : 188) : 1e9,
      size = (o.k ?? 1) * this.kin(id, who) * (this.still ? 1 : r.of(0.96, 1.05)),
      k = size * Math.max(0.76, Math.min(1, most / (sizeOf(id).tall * size * this.B))),
      [px, pz] = this.still
        ? [x, z]
        : [x + (r() * 2 - 1) * (o.roam ?? 12), z + (r() * 2 - 1) * (o.roam ?? 12) * 0.6],
      turn = (o.turn ?? 0) + (this.still ? 0 : (r() * 2 - 1) * (o.spin ?? 8)),
      spot = this.lay(id, px, pz, k, turn, (this.still ? o.seed : undefined) ?? this.lookFor(id), o.own),
      out: Pt = [Math.sin(turn * DEG), Math.cos(turn * DEG)],
      front = (sizeOf(id).front * k * this.B) / this.S;
    const door: Pt = [px + out[0] * front, pz + out[1] * front],
      hero: Hero = Object.assign(spot, { k, turn, door, out });
    this.lead ??= hero;
    return (this.hero ??= hero);
  }
  /** 几个点顺成的那条线上，走到 t 成、往左手边 off 远的地方，和线在那里朝哪（度） */
  along(p: Pt[], t: number, off = 0): { x: number; z: number; way: number } {
    const long = p.map((b, i) => (i ? Math.hypot(b[0] - p[i - 1][0], b[1] - p[i - 1][1]) : 0)),
      all = long.reduce((a, b) => a + b, 0);
    let left = Math.min(0.9999, Math.max(0, t)) * all,
      i = 1;
    while (i < p.length - 1 && left > long[i]) left -= long[i++];
    const [a, b] = [p[i - 1], p[i]],
      l = long[i] || 1,
      [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return { x: a[0] + dx * left + dz * off, z: a[1] + dz * left - dx * off, way: Math.atan2(dx, dz) / DEG };
  }
  /**
   * 画一道：路、篱笆、溪水、灯串、长屋。返回抹圆以后的线，沿着它找地方用 along。
   * roam 是别的种子里中间那几个点挪多远；ends 是两头挪多远
   */
  draw(who: string, points: Pt[], o: Put & { ends?: number } = {}): Pt[] | undefined {
    const r = this.roll(),
      skipped = r() < (o.skip ?? 0),
      id = this.cast(who, { line: true, again: true });
    if (!id || (this.still ? o.extra : skipped)) return undefined;
    const { group, span } = assetOf(id)!,
      k = o.k ?? 1,
      roam = o.roam ?? 14,
      p = points.map(([x, z], i): Pt => {
        const q = this.still ? 0 : i && i < points.length - 1 ? roam : (o.ends ?? roam * 0.4),
          at = Math.hypot(points[0][0] - x, points[0][1] - z) < 2 && i ? 0 : q;
        return [x + (r() * 2 - 1) * at, z + (r() * 2 - 1) * at * 0.8];
      }),
      seed = (this.still ? o.seed : undefined) ?? this.lookFor(id),
      real = p.map(([x, z]): Pt => [x * this.S * this.side, z * this.S]),
      pen = (span * k * 100 * this.B) / this.S,
      smooth = curved(p);
    /* 长屋、长廊的正面在笔迹的一侧：左右对调了，就从另一头画起，正面还是朝着人 */
    if (group === "build" && this.side < 0) real.reverse();
    const own = this.homely(group, id) ? { vary: 0, ...o.own } : o.own;
    this.out.push(line(id, real, { k: k * this.B, seed, own }));
    this.used.set(id, (this.used.get(id) ?? 0) + 1);
    if (group === "build")
      for (let i = 0, n = Math.max(2, smooth.length); i <= n; i++) {
        const q = this.along(smooth, i / n);
        this.taken.push({
          id,
          x: q.x,
          z: q.z,
          r: pen,
          /* 沿着墙走的一节节 */
          hx: pen * 1.16,
          hz: Math.max(10, 60 / n),
          turn: q.way,
          tall: 130,
          main: true,
        });
      }
    else if (group === "lamp") for (const [x, z] of p) this.keep(x, z, 9);
    else {
      const kind = group === "path" ? "path" : group === "water" ? "water" : "fence";
      this.lanes.push({
        id,
        p: smooth,
        r:
          kind === "path"
            ? pen * 0.76
            : kind === "water"
              ? pen * 1.2
              : (sizeOf(id).hz * k * this.B) / this.S + 3,
        kind,
      });
      if (kind === "path") this.road ??= smooth;
    }
    return smooth;
  }
  /** 画一圈，里头铺满：广场、湖、田 */
  fill(
    who: string,
    x: number,
    z: number,
    rx: number,
    rz: number,
    o: Round & { roam?: number } = {},
  ): Pad | undefined {
    const r = this.roll(),
      id = this.cast(who, { line: true, fills: true, again: true });
    if (!id) return undefined;
    const { S, B, side } = this,
      free = this.still ? 0 : (o.roam ?? 10),
      size = this.still || !free ? 1 : r.of(0.94, 1.08),
      group = assetOf(id)!.group,
      pad: Pad = {
        x: x + (r() * 2 - 1) * free,
        z: z + (r() * 2 - 1) * free * 0.6,
        rx: rx * size,
        rz: rz * size,
        turn: o.turn ?? 0,
        kind: group === "water" ? "water" : group === "path" ? "paved" : "crop",
      };
    this.out.push(
      ring(id, pad.x * S * side, pad.z * S, pad.rx * S, pad.rz * S, {
        ...o,
        r: (o.r ?? 20) * B,
        turn: pad.turn * side,
        seed: (this.still ? o.seed : undefined) ?? this.lookFor(id),
      }),
    );
    this.used.set(id, (this.used.get(id) ?? 0) + 1);
    this.pads.push(pad);
    return pad;
  }
  /** 水塘这种点着放的水：台面上记成一片水 */
  pool(x: number, z: number, o: Put & { rx: number; rz: number }): Pad | undefined {
    const spot = this.set("pond", x, z, { ...o, must: true });
    if (!spot) return undefined;
    this.taken.pop();
    const pad: Pad = { x: spot.x, z: spot.z, rx: o.rx, rz: o.rz, turn: 0, kind: "water" };
    this.pads.push(pad);
    return pad;
  }
  /** 飘在天上的（天灯）：底下是什么都没关系，也不占地方 */
  aloft(who: string, x: number, z: number, o: Put = {}) {
    const id = this.cast(who, { again: true }),
      r = this.roll();
    if (!id) return;
    const far = this.still ? 0 : (o.roam ?? 40);
    this.lay(
      id,
      x + (r() * 2 - 1) * far,
      z + (r() * 2 - 1) * far,
      o.k ?? 1,
      0,
      o.seed ?? this.lookFor(id),
      o.own,
    );
    this.taken.pop();
  }
  /** 天边上远远一座房子，从林子缝里露出来。只在草坡上 */
  distant() {
    const r = this.roll(),
      l = horizon(this.mood).filter((id) => !this.used.has(id));
    if (!this.wide || !l.length) return;
    const id = r.pick(l),
      q = this.hero && this.hero.x > 0 ? -1 : 1,
      x = q * r.of(190, 330),
      z = r.of(-450, -390);
    if (this.fits(id, x, z, 1)) this.lay(id, x, z, 1, -q * r.of(10, 34), this.lookFor(id));
  }
  /** 画笔：泥土、花、高草。垫在最底下，不然会把摆着的收走 */
  paint(tool: Brush, r: number, points: Pt[], hard?: number, flow?: number) {
    this.under.push(
      brush(
        tool,
        r * this.S,
        points.map(([x, z]) => [x * this.S * this.side, z * this.S]),
        hard,
        flow,
      ),
    );
  }
  /**
   * 还空着的地方补几丛：在看得见的地面上找离谁都最远的一点，放一样矮的。
   * 凑够 enough 样为止；路、门前、水里本来就该空，不去填
   */
  settle(who: string, flowers: string, enough: number) {
    const r = this.roll();
    for (let tries = 0; this.taken.filter((s) => s.id).length < enough && tries < 24; tries++) {
      let best: Pt | undefined,
        most = 0;
      for (let i = 0; i < 34; i++) {
        const [x, z] = [r.of(-190, 190), r.of(-40, 118)],
          d = Math.min(
            this.offRoad(x, z) - 14,
            ...this.taken.map((s) => apart(s, x, z) - (s.id ? 0 : s.r * 0.9)),
          );
        if (d > most && !this.pads.some((p) => this.inPad(p, x, z, 16))) [best, most] = [[x, z], d];
      }
      if (!best) return;
      this.seek(tries % 3 ? flowers : who, ...best, 14, { k: r.of(0.66, 0.88), again: true });
    }
  }
  /** 主角太高，头顶出了画面：镜头退一点、抬一点 */
  private back(): View {
    const [from, to] = this.view,
      h = this.lead;
    if (!h || (!this.fitted && this.still)) return this.view;
    const top = [(h.x * this.S) / 100, (h.tall * this.B) / 100, (h.z * this.S) / 100];
    let k = 1,
      up = 0;
    const over = () => {
      const eye = from.map((q, i) => to[i] + (q - to[i]) * k + (i === 1 ? up : 0)),
        aim = [to[0], to[1] + up, to[2]],
        pitch = (p: number[]) => Math.atan2(p[1] - eye[1], Math.hypot(p[0] - eye[0], p[2] - eye[2]));
      return (pitch(top) - pitch(aim)) / DEG;
    };
    while (over() > HALF && k < 1.3) {
      k += 0.02;
      up += 0.022;
    }
    return [
      from.map((q, i) => two(to[i] + (q - to[i]) * k + (i === 1 ? up : 0))),
      [to[0], two(to[1] + up), to[2]],
    ];
  }
  finish(): { doc: Doc; look: View } {
    this.doc.paint.strokes = [...this.under, ...this.out].join(";");
    const [[x, y, z], [u, v, w]] = this.back();
    return {
      doc: this.doc,
      look: [
        [x * this.side, y, z],
        [u * this.side, v, w],
      ],
    };
  }
}
