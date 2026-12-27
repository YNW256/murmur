import * as T from "three";
import { STUFF, zoneAt } from "../kit/clay";
import { allTris, isPane, split } from "../kit/glazing";
import { outBack } from "../motion/tween";
import type { Shape } from "./shapes";

/**
 * 换料：同一座房子，墙从灰泥换成砖、门换个样子。没变的那些块一动不动；
 * 新的从下往上一块块砌上来，盖住了，底下旧的才跟着一块块收走，哪一刻都不露出里头的光板；
 * 只换了颜色的（砖后面的灰缝）跟着染过去。
 * 整件房子是一大块网格，每一块从哪到哪在 Solid.cuts 里记着，这里只挪那几串数，材质不用碰。
 */
/** 新的来了，过这么多毫秒旧的才走。屋顶的草来得慢，多等一会儿 */
export const OVER = 190;
const /** 墙、门窗等多久 */ SWAP = 100,
  /** 一整片的从里头撑开，没撑满之前比原来的矮：几乎撑满了旧的才收 */ SPREAD = 250,
  /** 从最底下铺到最顶上，毫秒 */ CLIMB = 520,
  ARRIVE = 300,
  LEAVE = 170,
  /** 每一块错开一点，不像一刀切 */ RAGGED = 70,
  /** 两边都超过这么大的算一整片（草皮、屋面底板）：不是整个一起长，每个点按自己多高先后铺开 */ BROAD = 0.75,
  /** 至少有几成没变才一块块地换。大半都变了的（房子加宽），轻轻一弹更利落 */ ENOUGH = 0.22,
  /** 墙的四边和顶都差不到这么多，就还是那么大的一座房子：变得再多也一块块地换，米 */ ALIKE = 0.06,
  /** 旧的跟着拉长时再多一点点，弯的地方两间搭着，不露缝 */ LAP = 1.03,
  /** 没有墙的（长廊的一截屋顶）看整块，放宽一点。多高不算：草顶比光板厚一截 */ ROUGHLY = 0.1;

/** 一块：网格里从第几个点到第几个点 */
type Chip = {
  a: number;
  b: number;
  /** 它的三角形 */ tris: number[];
  form: number;
  tone: number;
  /** 从哪一点长出来 */ px: number;
  py: number;
  pz: number;
  /** 那道浪走到多高它才来，走到多高它才走。平常就是正中；竖着的长条从脚下长起，等浪过了头顶才走 */
  low: number;
  high: number;
  /** 多大 */ bulk: number;
  broad: boolean;
  /** 是屋顶上的，或者是叶子 */ roof: boolean;
  /** 是砖石后面垫的灰：砖石砌到一半才来，赶在砖石前头走，不单独露一根光杆 */ core: boolean;
  /** 是石头：正中在哪，三个方向各多大 */ rock?: number[];
  /** 现在长到几成 */ k: number;
  /** 颜色正染到一半 */ wet?: boolean;
};
type Sheet = {
  geo: T.BufferGeometry;
  pos: Float32Array;
  ink: Float32Array;
  /** 每个点怎么上色（aLook）；叶子没有 */ look?: Float32Array;
  chips: Chip[];
  /** 墙从哪到哪：x、y、z 最小的，再是最大的。没有墙就是整块 */ box: number[];
  walled: boolean;
};
/** 正在动的一块。from 到 to 是大小；染色的另记着旧颜色、旧笔触 */
type Act = {
  chip: Chip;
  at: number;
  ms: number;
  from: number;
  to: number;
  was?: Float32Array;
  look?: Float32Array;
  done?: boolean;
  /** 一整片的：rise 是从正中往外铺开、下面的先到（倒着放就是收回去），sink 是下面的先收 */ sheet?:
    "rise" | "sink";
};

/** 往指纹里搅进一个数。一座房子前后左右多的是互为镜像的两块，只差正负号，要搅得开才分得清 */
const stir = (h: number, v: number) => {
  h = Math.imul(h ^ v, 0x9e3779b1);
  return h ^ (h >>> 15);
};
/** 没分过块的叶子（树屋的树冠），一片片分开：点挨着点排，面不再连回前面的地方就是下一片 */
const leavesOf = (geo: T.BufferGeometry, n: number) => {
  const ix = geo.index!.array,
    far = new Uint32Array(n),
    out: number[] = [];
  for (let i = 0; i < ix.length; i += 3) {
    const lo = Math.min(ix[i], ix[i + 1], ix[i + 2]);
    far[lo] = Math.max(far[lo], ix[i], ix[i + 1], ix[i + 2]);
  }
  for (let v = 0, end = -1; v < n; v++) {
    if (v > end) out.push(v);
    end = Math.max(end, far[v]);
  }
  return out;
};
/** roof 是整块都算屋顶（长屋、长廊的一截屋顶），不然看每一块自己归哪个部位 */
const sheetOf = (geo: T.BufferGeometry, roof = false): Sheet => {
  const pos = geo.attributes.position.array as Float32Array,
    ink = geo.attributes.color.array as Float32Array,
    look = geo.attributes.aLook?.array as Float32Array | undefined,
    n = pos.length / 3,
    marks = (geo.userData.cuts as number[] | undefined) ?? (look ? [] : leavesOf(geo, n)),
    cuts = [...new Set([0, ...marks])].filter((c) => c < n),
    bits = new Int32Array(pos.buffer, pos.byteOffset, pos.length),
    hues = new Int32Array(ink.buffer, ink.byteOffset, ink.length),
    looks = look && new Int32Array(look.buffer, look.byteOffset, look.length),
    owner = new Uint32Array(n);
  const span = (l: number[], lo: number[], hi: number[]) => {
      lo.forEach((v, c) => (l[c] = Math.min(l[c], v)));
      hi.forEach((v, c) => (l[c + 3] = Math.max(l[c + 3], v)));
    },
    [whole, walls] = [0, 1].map(() => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]),
    chips = cuts.map((a, i): Chip => {
      const b = cuts[i + 1] ?? n,
        lo = [1e9, 1e9, 1e9],
        hi = [-1e9, -1e9, -1e9];
      let form = b - a,
        tone = 7;
      for (let v = a; v < b; v++) {
        owner[v] = i;
        for (let c = 0; c < 3; c++) {
          const j = v * 3 + c;
          form = stir(form, bits[j]);
          tone = stir(tone, hues[j]);
          if (looks) tone = stir(tone, looks[j]);
          lo[c] = Math.min(lo[c], pos[j]);
          hi[c] = Math.max(hi[c], pos[j]);
        }
      }
      const size = [0, 1, 2].map((c) => hi[c] - lo[c]),
        mid = [0, 1, 2].map((c) => (hi[c] + lo[c]) / 2),
        zone = zoneAt(geo, a),
        order = [0, 1, 2].sort((p, q) => size[q] - size[p]),
        long = order[0];
      /* 长条的（木板、圆木）从一头长出来，方的从正中 */
      if (size[long] > 2.6 * size[order[1]]) mid[long] = lo[long];
      span(whole, lo, hi);
      if (zone === "wall") span(walls, lo, hi);
      return {
        a,
        b,
        tris: [],
        form,
        tone,
        px: mid[0],
        py: mid[1],
        pz: mid[2],
        low: mid[1],
        high: mid[1] === lo[1] ? hi[1] : mid[1],
        bulk: Math.hypot(...size) ** 2,
        broad: size[order[1]] > BROAD,
        roof: roof || !look || zone === "roof",
        core: look?.[a * 3] === STUFF.mortar,
        rock: look && look[a * 3] < 0.5 ? lo.flatMap((v, c) => [(v + hi[c]) / 2, hi[c] - v]) : undefined,
        k: 1,
      };
    }),
    ix = allTris(geo);
  for (let i = 0; i < ix.length; i += 3) chips[owner[ix[i]]].tris.push(ix[i], ix[i + 1], ix[i + 2]);
  const walled = walls[0] < walls[3];
  return { geo, pos, ink, look, chips, walled, box: walled ? walls : whole };
};

/**
 * 还是那块石头，只是磨出来的花纹不一样了：石头一多一少，每块分到几处碎面要重新算（kit/wear.ts）。
 * 位置、大小差不到几毫米的算同一块，当场换面，不收了再长。返回新的那块是由哪块旧的来的
 */
const twinsOf = (was: Sheet | undefined, next: Sheet | undefined) => {
  const twins = new Map<Chip, Chip>();
  if (!was || !next) return twins;
  const stay = new Set(next.chips.map((c) => c.form)),
    had = new Set(was.chips.map((c) => c.form)),
    left = was.chips.filter((c) => c.rock && c.k === 1 && !stay.has(c.form));
  for (const c of next.chips) {
    if (!c.rock || had.has(c.form)) continue;
    const i = left.findIndex((q) =>
      q.rock!.every((v, j) => Math.abs(v - c.rock![j]) < (j % 2 ? 0.02 : 0.01)),
    );
    if (i >= 0) twins.set(c, left.splice(i, 1)[0]);
  }
  return twins;
};

/** 一块零件换料的这一小会儿，拿它顶替新网格 */
export class Recoat {
  readonly shape: Shape;
  /** 什么时候换完 */ readonly until: number;
  /** 旧的那几块顺着 x 拉长了几倍，见 begin 的 fit */ stretch = 1;
  private skins: (Skin | undefined)[];
  private wave: { low: number; tall: number; span: number; long: number };

  /**
   * 从 was（可以是正换到一半的）换成 next。差得太多、或者其实没变，就不换，返回空。
   * any 是差得再多也换（同一座房子换个样子）；roof 是整块都算屋顶；fit 是长短变了一点（长廊的一间），旧的跟着拉长，两间之间才不会裂开；tiles 是另外摆的瓦最低、最高在哪：两边跟着同一道浪往上走
   */
  static begin(
    was: Shape | Recoat,
    next: Shape,
    at: number,
    {
      any = false,
      roof = false,
      fit = false,
      tiles = [],
    }: { any?: boolean; roof?: boolean; fit?: boolean; tiles?: number[] } = {},
  ): Recoat | undefined {
    const from = was instanceof Recoat ? was.skins.map((s) => s?.rest) : sheets(was, roof),
      to = sheets(next, roof),
      long = fit && from[0] && to[0] ? (reachOf(to[0]) / reachOf(from[0])) * LAP : 1;
    if (Math.abs(long - 1) > 0.002) for (const s of from) if (s) stretch(s, long);
    const twins = to.map((s, i) => twinsOf(from[i], s)),
      forms = (l: (Sheet | undefined)[]) => new Set(l.flatMap((s) => s?.chips.map((c) => c.form) ?? [])),
      [had, has] = [forms(from), forms(to)];
    let same = 0,
      all = 0,
      moved = [...had].some((f) => !has.has(f));
    to.forEach((s, i) => {
      for (const c of s?.chips ?? []) {
        all += c.bulk;
        if (had.has(c.form) || twins[i].has(c)) same += c.bulk;
        if (!had.has(c.form)) moved = true;
      }
    });
    const [a, b] = [from[0], to[0]],
      near = a?.walled ? ALIKE : ROUGHLY,
      alike =
        any ||
        same > all * ENOUGH ||
        (!!a &&
          !!b &&
          a.walled === b.walled &&
          a.box.every((v, i) => (i === 4 && !a.walled) || Math.abs(v - b.box[i]) < near));
    if (!moved || !alike) return undefined;
    const made = new Recoat(from, to, twins, at, tiles);
    made.stretch = long;
    return made;
  }
  private constructor(
    from: (Sheet | undefined)[],
    to: (Sheet | undefined)[],
    twins: Map<Chip, Chip>[],
    at: number,
    tiles: number[],
  ) {
    const plans = to.map((next, i) => {
        const was = from[i],
          old = new Map(was?.chips.map((c) => [c.form, c])),
          stay = new Set(next?.chips.map((c) => c.form));
        return {
          next,
          was,
          old,
          come: next?.chips.filter((c) => !old.has(c.form)) ?? [],
          go: was?.chips.filter((c) => !stay.has(c.form) && c.k > 0.002) ?? [],
        };
      }),
      highs = plans.flatMap((p) => [...p.come, ...p.go].flatMap((c) => [c.low, c.high])).concat(tiles),
      low = Math.min(...highs, 1e9),
      tall = Math.max(0, Math.max(...highs, -1e9) - low),
      /* 只换了一扇门的，不用等 */
      span = CLIMB * Math.min(1, tall / 0.5),
      /** 一整片从最底下动到最顶上多久 */ long = span + ARRIVE,
      when = (c: Chip, y: number) =>
        at +
        span * Math.min(1, Math.max(0, (y - low) / Math.max(0.01, tall))) +
        (((c.form >>> 3) % 97) / 97) * RAGGED * Math.min(1, span / 200),
      stays = (c: Chip) => (c.roof ? OVER : SWAP);
    this.wave = { low, tall: Math.max(0.01, tall), span, long };
    this.skins = plans.map(({ next, was, old, go }, which) => {
      if (!next && !go.length) return undefined;
      const rest = merge(next, was, go),
        { chips } = rest,
        n = next?.chips.length ?? 0,
        /* 同一块石头，旧的面撤下和新的面换上是同一刻 */
        turn = new Map<Chip, number>(),
        fresh = new Map((next?.chips ?? []).map((c, i) => [chips[i], twins[which].get(c)]));
      for (const q of fresh.values()) if (q) turn.set(q, when(q, q.low) + SWAP);
      const acts: Act[] = go.map((c, i) => {
        const chip = chips[n + i],
          swap = turn.get(c);
        if (swap !== undefined) return { chip, at: swap, ms: 1, from: 1, to: 0 };
        if (!c.broad)
          return {
            chip,
            at: c.core ? when(c, c.low) + SWAP : when(c, c.high) + stays(c),
            ms: LEAVE,
            from: c.k,
            to: 0,
          };
        /* 还没浮完就不要了的，原路退回去 */
        return c.k < 1
          ? { chip, at, ms: long * c.k, from: c.k, to: 0, sheet: "rise" }
          : { chip, at: at + SPREAD, ms: long, from: 0, to: 1, sheet: "sink" };
      });
      for (const chip of chips.slice(0, n)) {
        const q = old.get(chip.form),
          t = when(chip, chip.core ? (chip.low + chip.high) / 2 : chip.low),
          twin = fresh.get(chip);
        if (twin) {
          acts.push({ chip, at: turn.get(twin)!, ms: 1, from: 0, to: 1 });
          continue;
        }
        if (chip.broad && (!q || q.k < 1)) {
          const k = q?.k ?? 0;
          acts.push({ chip, at, ms: long * (1 - k), from: k, to: 1, sheet: "rise" });
        } else if (!q) acts.push({ chip, at: t, ms: ARRIVE, from: 0, to: 1 });
        else if (q.k < 1) acts.push({ chip, at, ms: ARRIVE * (1 - q.k) + 1, from: q.k, to: 1 });
        if (q && (q.tone !== chip.tone || q.wet))
          acts.push({
            chip,
            /* 一整面墙的底：跟着砖往上砌的那条线，从下往上染过去 */
            at: chip.broad ? at : t,
            ms: chip.broad ? long : ARRIVE,
            from: 1,
            to: 1,
            was: hueOf(was!).slice(q.a * 3, q.b * 3),
            look: lookOf(was!)?.slice(q.a * 3, q.b * 3),
          });
      }
      return { rest, acts };
    });
    this.until = Math.max(...this.skins.flatMap((s) => s?.acts.map((a) => a.at + a.ms) ?? [at]));
    this.shape = {
      solid: this.skins[0]?.rest.geo,
      leafy: this.skins[1]?.rest.geo,
      spins: false,
      lawn: false,
      paint: false,
      alone: false,
      level: 0,
    };
    this.step(at, true);
  }
  /** 那道浪走到这么高（网格自己的坐标）要多久，毫秒 */
  reaches(y: number) {
    const { low, tall, span } = this.wave;
    return span * Math.min(1, Math.max(0, (y - low) / tall));
  }
  /** 推到 now 这一刻 */
  step(now: number, first = false) {
    for (const s of this.skins) {
      if (!s) continue;
      const { rest, acts } = s,
        P = rest.geo.attributes.position as T.BufferAttribute,
        C = rest.geo.attributes.color as T.BufferAttribute,
        pos = P.array as Float32Array,
        ink = C.array as Float32Array;
      for (const q of acts) {
        const { chip: c, was } = q,
          t = Math.min(1, Math.max(0, (now - q.at) / q.ms));
        if (q.done || (!t && !first)) continue;
        q.done = t >= 1;
        if (was) {
          c.wet = t < 1;
          const L = rest.look && q.look && (rest.geo.attributes.aLook as T.BufferAttribute),
            look = L && (L.array as Float32Array);
          for (let i = 0, o = c.a * 3; i < was.length; i += 3, o += 3) {
            const u = c.broad ? this.reach(rest.pos[o + 1], t) : t,
              k = u * u * (3 - 2 * u);
            for (let j = 0; j < 3; j++) {
              ink[o + j] = was[i + j] + (rest.ink[o + j] - was[i + j]) * k;
              /* 头一个数是什么料，没有半种的 */
              if (look)
                look[o + j] =
                  j && !isPane(rest.look![o])
                    ? q.look![i + j] + (rest.look![o + j] - q.look![i + j]) * k
                    : (k < 0.5 ? q.look! : rest.look!)[(k < 0.5 ? i : o) + j];
            }
          }
          C.needsUpdate = true;
          if (L) L.needsUpdate = true;
          continue;
        }
        if (q.sheet) {
          const p = q.from + (q.to - q.from) * t;
          this.slide(rest, pos, c, p, q.sheet);
          c.k = q.sheet === "rise" ? p : 1 - p;
          P.needsUpdate = true;
          continue;
        }
        const k = q.to ? q.from + (q.to - q.from) * outBack(t, 1.25) : q.from * (1 - t * t);
        c.k = Math.max(0, k);
        for (let o = c.a * 3; o < c.b * 3; o += 3) {
          pos[o] = c.px + (rest.pos[o] - c.px) * k;
          pos[o + 1] = c.py + (rest.pos[o + 1] - c.py) * k;
          pos[o + 2] = c.pz + (rest.pos[o + 2] - c.pz) * k;
        }
        P.needsUpdate = true;
      }
    }
  }
  /** 一整片的，每个点按自己多高先后动：从正中铺到自己的位置上。p 是走了几成 */
  private slide(rest: Sheet, pos: Float32Array, c: Chip, p: number, how: "rise" | "sink") {
    for (let o = c.a * 3; o < c.b * 3; o += 3) {
      const t = this.reach(rest.pos[o + 1], p),
        s = t * t * (3 - 2 * t),
        k = how === "rise" ? s : 1 - s;
      pos[o] = c.px + (rest.pos[o] - c.px) * k;
      pos[o + 1] = c.py + (rest.pos[o + 1] - c.py) * k;
      pos[o + 2] = c.pz + (rest.pos[o + 2] - c.pz) * k;
    }
  }
  /** 一整片走了 p 成的时候，这么高的地方走了几成 */
  private reach(y: number, p: number) {
    return Math.min(1, Math.max(0, (p * this.wave.long - this.reaches(y)) / ARRIVE));
  }
  /** 用完了，或者这一件拿走了 */
  drop() {
    this.shape.solid?.dispose();
    this.shape.leafy?.dispose();
  }
}
/** 顺着 x 有多长 */
const reachOf = (s: Sheet) => Math.max(0.01, s.box[3] - s.box[0]);
/** 整块顺着 x 拉长 k 倍。原来的网格别处还在用，拉的是抄出来的一份 */
const stretch = (s: Sheet, k: number) => {
  s.pos = s.pos.slice();
  for (let i = 0; i < s.pos.length; i += 3) s.pos[i] *= k;
  for (const c of s.chips) {
    c.px *= k;
    c.form = stir(c.form, 1);
  }
  s.box = s.box.map((v, i) => (i % 3 ? v : v * k));
};
/** 眼前的颜色 */
const hueOf = (s: Sheet) => s.geo.attributes.color.array as Float32Array;
const lookOf = (s: Sheet) => s.geo.attributes.aLook?.array as Float32Array | undefined;
type Skin = { rest: Sheet; acts: Act[] };
const sheets = (s: Shape, roof?: boolean) => [s.solid, s.leafy].map((g) => g && sheetOf(g, roof));
/** 新的整个，后面接上要收走的那几块 */
const merge = (next: Sheet | undefined, was: Sheet | undefined, go: Chip[]): Sheet => {
  const geo = new T.BufferGeometry(),
    like = (next ?? was)!.geo,
    base = next ? next.pos.length / 3 : 0,
    more = go.reduce((s, c) => s + c.b - c.a, 0),
    /* 正换到一半的，拿它本来的样子，不拿缩着的 */
    from = (s: Sheet, name: string) =>
      name === "position" ? s.pos : (s.geo.attributes[name]?.array as Float32Array | undefined);
  /* 有的数只有一边有：磨过的石头带着离棱多近（aGlow，没有就是 -1），旗子带着布（没有就是 0） */
  const names = new Set([next, was].flatMap((s) => Object.keys(s?.geo.attributes ?? {})));
  for (const name of names) {
    const n = (like.attributes[name] ?? was!.geo.attributes[name]).itemSize,
      out = new Float32Array((base + more) * n).fill(name === "aGlow" ? -1 : 0),
      [mine, theirs] = [next && from(next, name), was && from(was, name)];
    if (mine) out.set(mine);
    let o = base * n;
    for (const c of go) {
      if (theirs) out.set(theirs.subarray(c.a * n, c.b * n), o);
      o += (c.b - c.a) * n;
    }
    geo.setAttribute(name, new T.BufferAttribute(out, n));
  }
  const panes = like.userData.panes ?? was?.geo.userData.panes;
  if (panes) geo.userData.panes = panes;
  const chips = next?.chips.map((c) => ({ ...c })) ?? [],
    idx = next ? Array.from(allTris(next.geo)) : [];
  let o = base;
  for (const c of go) {
    const by = o - c.a,
      tris = c.tris.map((v) => v + by);
    for (const v of tris) idx.push(v);
    chips.push({ ...c, a: o, b: (o += c.b - c.a), tris });
  }
  if (!split(geo, idx)) geo.setIndex(idx);
  return {
    geo,
    pos: (geo.attributes.position.array as Float32Array).slice(),
    ink: (geo.attributes.color.array as Float32Array).slice(),
    look: (geo.attributes.aLook?.array as Float32Array | undefined)?.slice(),
    chips,
    box: (next ?? was)!.box,
    walled: (next ?? was)!.walled,
  };
};
