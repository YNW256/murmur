import { createCover, type Cover } from "../engine/paint/cover";
import { ORDER, type Order } from "../engine/ground/ground";
import type { Doc, GroundSet } from "../engine/params";
import { PLOT, toU, toV } from "../engine/plot";
import { decode } from "../engine/paint/strokes";
import { Land } from "../engine/land";
import { hillAt } from "../engine/meadow/terrain";
import { drain } from "../engine/motion/slices";
import { feetOf, pastIn, placing, waterIn } from "../engine/things/placing";
import { valueNoise } from "../engine/random";
import type { Placed } from "../engine/things/things";
import type { Foot, Values, World } from "../engine/things/types";
import { nooked, wilding } from "./wild";

const SOLID = /(^|;)@/,
  /** 小块的侧面能挂多长的水帘，米 */ HANG = 0.27,
  landKey = (d: Doc) => JSON.stringify([d.land, d.area.size, d.area.hills, d.area.far]);
/** 照着 d 铺好以后，地有多高、边在哪。只看 d，不看台上现在是什么样，所以换景之前就能先摆 */
let ground: { key: string; land: Land; world: World } | undefined;
const siteOf = (d: Doc) => {
  const key = landKey(d);
  if (ground?.key === key) return ground;
  const land = new Land(true),
    wide = d.area.size === "meadow",
    { hills, far } = d.area,
    height = (x: number, z: number) => hillAt(x, z, hills, far),
    worldFor = (l: Land, hang: number): World => ({
      height: (x, z) => l.rest(x, z),
      inside: (x, z) => l.inside(x, z) > 0,
      edge: (x, z) => l.inside(x, z),
      hang,
    });
  land.set(d.land, wide ? { height, rest: height, slope: () => [0, 0], reach: far } : undefined);
  const world = worldFor(land, wide ? 0 : HANG);
  if (wide) {
    /* 收成小块时是什么样：溪水碰没碰到边，两种地上说法要一致 */
    const plot = new Land(true);
    plot.set(d.land, undefined);
    world.plot = worldFor(plot, HANG);
  }
  return (ground = { key, land, world });
};
export const landOf = (d: Doc) => siteOf(d).land,
  worldOf = (d: Doc) => siteOf(d).world;

/** 每样东西的旋钮加起来有一千多个，拖一步要问十几遍，写成字只写一遍。app 里拿到的都是抄件，不会就地改 */
const kits = new WeakMap<Values, string>(),
  kitKey = (kit: Values) => {
    let k = kits.get(kit);
    if (k === undefined) kits.set(kit, (k = JSON.stringify(kit)));
    return k;
  };
/** 最近两次摆出来的结果：摆一件东西，前后要问十几遍 */
type Set_ = { key: string; list: Placed[]; feet: Foot[] };
let lately: Set_[] = [];
function* recalling(d: Doc): Generator<void, Set_> {
  const { strokes, meet, held, open } = d.paint,
    key = strokes + kitKey(d.kit) + meet + landKey(d) + (d.area.size === "meadow" ? held : "") + "|" + open,
    old = lately.find((q) => q.key === key);
  if (old) return old;
  const list = yield* placing(decode(strokes), d.kit, siteOf(d).world, landKey(d), meet, held, open),
    made = { key, list, feet: feetOf(list) };
  lately = [made, ...lately].slice(0, 2);
  return made;
}
const NONE: Set_ = { key: "", list: [], feet: [] },
  recall = (d: Doc) => (SOLID.test(d.paint.strokes) ? drain(recalling(d)) : NONE);
/** 照着 d 摆出来的东西 */
export const placedIn = (d: Doc): Placed[] => recall(d).list;
/** 其中的水 */
export const poolsIn = (d: Doc) => waterIn(placedIn(d), siteOf(d).world, landKey(d));

/** 溪水在草坡上接出去的那几段 */
export const pastOf = (d: Doc) => pastIn(placedIn(d), siteOf(d).world, landKey(d));

/** 中间那块地上该有的：摆上去的，加上自己长的那一丛灌木 */
let plot: { mine: Set_; nook: Placed[]; list: Placed[]; feet: Foot[] } | undefined;
const plotted = (d: Doc, mine: Set_) => {
  const nook = nooked(d, siteOf(d).world, mine.feet);
  if (plot?.mine === mine && plot.nook === nook) return plot;
  return (plot = {
    mine,
    nook,
    list: [...mine.list, ...nook],
    feet: nook.length ? [...mine.feet, ...feetOf(nook)] : mine.feet,
  });
};
/** 场上该有的全部：再加上草坡上自己长的。连同它们占的地方 */
type Whole = { mine: Placed[]; wild: Placed[]; list: Placed[]; feet: Foot[] };
let whole: Whole | undefined;
export function* settling(d: Doc): Generator<void, Whole> {
  const { list: mine, feet } = plotted(d, SOLID.test(d.paint.strokes) ? yield* recalling(d) : NONE),
    wild = yield* wilding(d, siteOf(d).world, feet);
  if (whole?.mine === mine && whole.wild === wild) return whole;
  return (whole = { mine, wild, list: [...mine, ...wild], feet: [...feet, ...feetOf(wild)] });
}
export const allThings = (d: Doc) => drain(settling(d)).list;
export const allFeet = (d: Doc) => drain(settling(d)).feet;
/** 哪里长草由哪些数决定。大草地里，底下一定是铺满的（除非选了空地） */
export const coverSpec = (d: Doc): Cover => {
  const { base, strokes, ragged, lift, tint, tuft, apron } = d.paint,
    full = base === "full" || d.area.size === "meadow",
    { feet } = plotted(d, recall(d));
  return {
    base: base === "bare" ? base : full ? "full" : "patch",
    strokes,
    ragged,
    lift,
    tint,
    tuft,
    apron,
    ...(feet.length ? { feet } : {}),
  };
};
export const coverOf = (d: Doc, g: GroundSet = d.ground) => createCover(g, coverSpec(d));

/** 每一格离最近的种子有几格远；一颗种子都没有就返回 undefined */
const spreadFrom = (seed: (k: number) => boolean, w: number, h: number) => {
  const far = new Float32Array(w * h).fill(1e6);
  let any = false;
  for (let k = 0; k < far.length; k++)
    if (seed(k)) {
      far[k] = 0;
      any = true;
    }
  if (!any) return undefined;
  /* 正着扫一遍、倒着扫一遍，斜着走算 1.41 格 */
  for (const s of [1, -1])
    for (let q = 0; q < far.length; q++) {
      const k = s > 0 ? q : far.length - 1 - q,
        i = k % w,
        j = (k - i) / w;
      const pull = (di: number, dj: number, step: number) => {
        const x = i + di * s,
          y = j + dj * s;
        if (x >= 0 && y >= 0 && x < w && y < h) far[k] = Math.min(far[k], far[y * w + x] + step);
      };
      pull(-1, 0, 1);
      pull(0, -1, 1);
      pull(-1, -1, Math.SQRT2);
      pull(1, -1, Math.SQRT2);
    }
  return far;
};

let routed: { key: string; made: { order: Order; cover: number } } | undefined;
/** 换景用的先后图，算一次要一二十毫秒，提前算好就存着 */
export const routeOf = (o: Doc, d: Doc) => {
  const key = JSON.stringify([o.ground, coverSpec(o), d.ground, coverSpec(d)]);
  if (routed?.key !== key) routed = { key, made: makeOrder(o, d) };
  return routed.made;
};
/**
 * 从 o 变到 d，哪里先变、哪里后变。
 * 草多了就从旧的边界往外漫，草少了就从最外面往回收；只是变个样子，就从 from 这一点一圈圈传开。
 * cover 是变了多大一块，草多了为正，少了为负。
 */
export const makeOrder = (
  o: Doc,
  d: Doc,
  from: [number, number] = [0.1, 0.15],
): { order: Order; cover: number } => {
  const { w, h } = ORDER,
    a = coverOf(o),
    b = coverOf(d),
    n = w * h,
    kind = new Int8Array(n),
    away = new Float32Array(n),
    order = new Float32Array(n),
    /* 第 k 格在地上的哪里 */
    spot = (k: number) => [
      (((k % w) + 0.5) / w - 0.5) * PLOT.width,
      ((Math.floor(k / w) + 0.5) / h - 0.5) * PLOT.depth,
    ];
  let grown = 0,
    shrunk = 0;
  for (let k = 0; k < n; k++) {
    const [x, z] = spot(k),
      p = a.material(toU(x), toV(z)),
      q = b.material(toU(x), toV(z));
    if (!p.grass && q.grass) {
      kind[k] = 1;
      away[k] = Math.max(0, -p.distance);
      grown++;
    } else if (p.grass && !q.grass) {
      kind[k] = -1;
      away[k] = Math.max(0, -q.distance);
      shrunk++;
    }
  }
  /* 画过几笔、或者底下是空地时，色场里的远近不准：直接量每一格离剩下的那片草有多远。
     一点草都不剩，就从 from 往外量 */
  if ([o, d].some((q) => q.paint.strokes || q.paint.base === "bare")) {
    const near = (which: number, stays: (k: number) => boolean) => {
      const far = spreadFrom(stays, w, h);
      for (let k = 0; k < n; k++) {
        if (kind[k] !== which) continue;
        const [x, z] = spot(k);
        away[k] = far ? far[k] : Math.hypot(x - from[0], z - from[1]);
      }
    };
    const was = kind.map((v, k) => (v ? +(v < 0) : +a.material(toU(spot(k)[0]), toV(spot(k)[1])).grass));
    near(1, (k) => was[k] === 1);
    near(-1, (k) => was[k] === 1 && kind[k] === 0);
  }
  /* 按“第几个变”排，而不是按离边界多远排：每一刻变的面积差不多，不会一头快一头慢 */
  const rank = (which: number) => {
    const list = away.filter((_, k) => kind[k] === which).sort();
    return (v: number) => {
      let lo = 0,
        hi = list.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (list[m] < v) lo = m + 1;
        else hi = m;
      }
      return list.length ? lo / list.length : 0;
    };
  };
  const up = rank(1),
    down = rank(-1),
    cover = (grown + shrunk) / n,
    more = grown >= shrunk;
  for (let k = 0; k < n; k++) {
    const [x, z] = spot(k),
      ragged = (valueNoise(x * 4.2, z * 4.2, 5) - 0.5) * 0.16 + (valueNoise(x * 13, z * 13, 9) - 0.5) * 0.07,
      when =
        kind[k] > 0
          ? 0.03 + up(away[k]) * 0.92
          : kind[k] < 0
            ? 0.95 - down(away[k]) * 0.92
            : cover > 0.02
              ? more
                ? 0.04
                : 0.82
              : (Math.hypot(x - from[0], z - from[1]) / 3) * 0.9;
    order[k] = Math.min(1, Math.max(0, when + ragged));
  }
  return { order, cover: more ? cover : -cover };
};
