import { drapes, type Field } from "../ground/field";
import { STUDY, FRAME } from "../plot";
import type { Foot, Laid } from "./types";

/** 一米折合多少色场的距离，和笔刷的边一样陡 */
const STEEP = 14,
  TILE = 0.4;
/** 水边的草从多远开始慢慢矮下去，米 */
export const LOW = 0.42;
/** 占地的那几只脚里，能让小草围着长的：不算水，也不算只是踩矮了的 */
export const treads = (feet: Foot[]) => feet.filter((f) => f.clear !== 0 && !f.firm);
/** 有一截让路、让橡皮收走了：它脚边的小草也跟着少一截。没写绕着谁长的，最后会照剩下的脚来 */
export const trimFringe = (laid: Laid, keep: (x: number, z: number) => boolean): Laid["fringe"] =>
  laid.fringe?.map((f) => ({
    ...f,
    around: f.around?.filter((h) => !("rx" in h) || keep(h.x, h.z)),
    posts: f.posts?.filter((p) => keep(p.x, p.z)),
    spots: f.spots?.filter((p) => keep(p.x, p.z)),
  }));
/** 离这只脚的边还有几米，里面是负的 */
export const footGap = (f: Foot, x: number, z: number) => {
  const c = Math.cos(f.yaw ?? 0),
    s = Math.sin(f.yaw ?? 0),
    dx = x - f.x,
    dz = z - f.z;
  return (Math.hypot((dx * c - dz * s) / f.rx, (dx * s + dz * c) / f.rz) - 1) * Math.min(f.rx, f.rz);
};
/** 一只脚，连同先算好的几个数 */
type Print = { f: Foot; reach: number; c: number; s: number; least: number };
const printOf = (f: Foot, reach: number): Print => ({
    f,
    reach,
    c: Math.cos(f.yaw ?? 0),
    s: Math.sin(f.yaw ?? 0),
    least: Math.min(f.rx, f.rz),
  }),
  /** 和 footGap 一样，快一些 */
  gapOf = ({ f, c, s, least }: Print, x: number, z: number) => {
    const dx = x - f.x,
      dz = z - f.z,
      p = (dx * c - dz * s) / f.rx,
      q = (dx * s + dz * c) / f.rz;
    return (Math.sqrt(p * p + q * q) - 1) * least;
  },
  tileId = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;
/** 按位置分好格，(x, z) 附近有哪几只脚一查就有。reach 是这只脚管到多远 */
const tiled = (feet: Foot[], reach: (f: Foot) => number) => {
  const tiles = new Map<number, Print[]>();
  for (const f of feet) {
    const r = reach(f),
      p = printOf(f, r);
    for (let i = Math.floor((f.x - r) / TILE); i <= (f.x + r) / TILE; i++)
      for (let j = Math.floor((f.z - r) / TILE); j <= (f.z + r) / TILE; j++) {
        const k = tileId(i, j),
          l = tiles.get(k);
        if (l) l.push(p);
        else tiles.set(k, [p]);
      }
  }
  return (x: number, z: number) => tiles.get(tileId(Math.floor(x / TILE), Math.floor(z / TILE)));
};
/** 两批脚哪些不一样，包括没了的和新来的。大多数还是原来那一只，认得出就不用细比，几千只也快 */
export const changedFeet = (was: Foot[], is: Foot[]) => {
  if (was === is) return [];
  const a = new Set(was),
    b = new Set(is),
    text = (f: Foot) => JSON.stringify(f),
    gone = was.filter((f) => !b.has(f)),
    come = is.filter((f) => !a.has(f));
  if (!gone.length || !come.length) return [...gone, ...come];
  const left = new Set(come.map(text)),
    had = new Set(gone.map(text));
  return [...gone.filter((f) => !left.has(text(f))), ...come.filter((f) => !had.has(text(f)))];
};
/** 离这些脚最近的有多远，按各自的 reach 折算：1 是正好在边上，再远就不管了 */
export const nearFeet = (feet: Foot[], reach: (f: Foot) => number) => {
  const tiles = tiled(feet, reach);
  return (x: number, z: number) => {
    let m = Infinity;
    const l = tiles(x, z);
    if (l)
      for (const { f, reach } of l) {
        const dx = x - f.x,
          dz = z - f.z;
        m = Math.min(m, Math.sqrt(dx * dx + dz * dz) / reach);
      }
    return m;
  };
};
/** (x, z) 离每一只脚的边都有 room 那么远。一片林子要问几十万次 */
export const clearOf = (feet: Foot[]) => {
  const l = feet.map((f) => printOf(f, 0));
  return (x: number, z: number, room: number) => {
    for (const p of l) if (gapOf(p, x, z) <= room) return false;
    return true;
  };
};
/** (x, z) 没被东西压着 */
export const outsideFeet = (feet: Foot[]) => {
  const tiles = tiled(
    feet.filter((f) => f.clear !== 0),
    /* 离边一厘米以内也算压着。椭圆越扁，长的那头往外放得越多 */
    (f) => Math.max(f.rx, f.rz) * (1 + 0.011 / Math.min(f.rx, f.rz)),
  );
  return (x: number, z: number) => (tiles(x, z) ?? []).every((p) => gapOf(p, x, z) > 0.01);
};
/**
 * 东西的脚下怎么改色场：占住的地方不长草，边上露一圈土，再外面一圈草长得高一点。
 * 草、地面的颜料、外沿都问同一个色场，所以石头一放下去，它们一起跟着变。
 */
export const underFeet = (under: Field, all: Foot[], edge: number): Field => {
  /* 长在草里的灌木不归这里管：草照着让花的办法让它，见 grass/avoid.ts */
  const feet = all.filter((f) => !f.leafy);
  if (!feet.length) return under;
  /* 种一遍草要问两三万次，所以先按位置分好格，朝向的正弦余弦也先算好 */
  const near = tiled(feet, (f) => Math.max(f.rx, f.rz) + (f.bare ?? 0) + (f.low ? LOW * 1.9 : 0.42)),
    X = (u: number) => (u / FRAME.width - 0.5) * STUDY.width,
    Z = (v: number) => (v / FRAME.height - 0.5) * STUDY.depth;
  /** 最近的那只脚让不让长草：正的是草，负的是土。wide 是只看一直铺到地块外面去的 */
  const tread = (x: number, z: number, u: number, v: number, wide = false) => {
    const l = near(x, z);
    if (!l) return Infinity;
    let least = Infinity,
      never = Infinity;
    for (const p of l) {
      const { f } = p;
      if (f.clear === 0 || f.turfed || (wide && !f.through)) continue;
      const d = gapOf(p, x, z);
      least = Math.min(least, (d - (f.bare ?? 0)) * STEEP);
      /* 1.2 是零星的草能长到多远，见 grass/layout.ts */
      if (f.firm) never = Math.min(never, d * 60 - 1.2);
    }
    return least === Infinity ? least : Math.min(never, least + under.broken(u, v) * edge * 0.8);
  };
  return {
    ...under,
    material(u, v) {
      const now = under.material(u, v),
        t = tread(X(u), Z(v), u, v);
      if (t >= now.signed) return now;
      return {
        grass: now.grass && t >= 0,
        signed: Math.min(now.signed, t),
        distance: Math.min(now.distance, t),
      };
    },
    green(u, v) {
      return under.green(u, v) && tread(X(u), Z(v), u, v) >= 0;
    },
    /*
     * 石头、树摆在边上，脚边露的那圈土只在上面，侧面的草帘照样垂下去；
     * 沿口以上被它压住的那几片不长，免得从石头里穿出来
     */
    hangs(u, v, low) {
      const x = X(u),
        z = Z(v);
      return (
        drapes(under, u, v, low) &&
        tread(x, z, u, v, true) >= 0 &&
        (low || (near(x, z) ?? []).every((p) => p.f.clear === 0 || p.f.turfed || gapOf(p, x, z) > -0.02))
      );
    },
    crosses: (u, v) => tread(X(u), Z(v), u, v, true) < 0,
    trod: (u, v) => tread(X(u), Z(v), u, v) < 0,
    lift(u, v) {
      const x = X(u),
        z = Z(v),
        l = near(x, z);
      if (!l) return under.lift(u, v);
      let more = 0,
        trim = 0,
        low = 0;
      for (const p of l) {
        const { f } = p,
          lush = f.lush ?? 0;
        if (!lush && !f.trim && !f.low) continue;
        const d = Math.max(0, gapOf(p, x, z) - (f.bare ?? 0)),
          k = Math.exp(-((d / 0.13) ** 2));
        if (lush > 0) more = Math.max(more, lush * k);
        /* 负的是矮下去：脚边贴地的小叶才露得出来。矮的一圈要宽一点，不然前面的高草照样挡住 */ else
          low = Math.max(low, -lush * Math.exp(-((d / 0.22) ** 2)));
        if (f.low) low = Math.max(low, f.low * Math.exp(-((d / LOW) ** 2)));
        trim = Math.max(trim, (f.trim ?? 0) * k);
      }
      return under.lift(u, v) * (1 + more) * (1 - Math.max(low, trim));
    },
  };
};
