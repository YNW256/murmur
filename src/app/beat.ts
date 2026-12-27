/**
 * 换一处景的拍子。备好了才开场（show.ts），从开场那一刻起所有东西看同一只钟：
 * 旧东西一件件沉下去，光、钟点、天气、季节跟着转，草和地面翻过去，新东西再一件件长出来，镜头一路走到新的地方。
 * 同时起、差不多同时到。数都是毫秒，从开场算起
 */
import { land, meadow } from "./world";

type Span = readonly [from: number, to: number];
export const PLAY = {
  /** 一共多久 */ all: 2700,
  /** 光、钟点、天气、季节、调色 */ light: [60, 2450],
  /** 旧东西什么时候动身往下沉 */ sink: [0, 420],
  /** 草和地面 */ grass: [120, 2250],
  /** 新东西什么时候冒头，长满还要六百毫秒 */ rise: [640, 1960],
  /** 镜头 */ lens: [0, 2500],
  /** 草坡铺开、收回 */ spread: 2350,
  fold: 1500,
  /** 收回的时候，外面的草退到台子跟前以前，台子自己的草和边要长齐，不然露出光板 */ rim: 1650,
} as const;

let began = -1e9;
export const beat = {
  /** 眼下这一次是整处换景。只改了一两样的不算，照平常的快慢走 */ on: false,
  start(on: boolean) {
    this.on = on;
    began = performance.now();
  },
  /** 开场多久了 */
  get went() {
    return performance.now() - began;
  },
  /** 离 at 还有多久，至少 least */
  left(at: number, least = 0) {
    return Math.max(least, at - this.went);
  },
};
/** 走到 t（0 到 1，一共 PLAY.all）时，span 这一段走了几成。两头都缓 */
export const along = (t: number, [a, b]: Span = PLAY.light) => {
  const k = Math.min(1, Math.max(0, (t * PLAY.all - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** 草坡铺开：走到 t 时铺了几成。起步慢一点，从地块底下抬上来那一下看得清 */
export const spreading = (t: number, from = 0) => {
  const s = (t * t * 1.1) / (t + 0.1);
  return from + (1 - from) * (1 - (1 - s) ** 2.2);
};
/** 收回：走到 t 时还剩几成 */
export const folding = (t: number, from = 1) => from * (1 - t * t * (3 - 2 * t));
/** 草坡的边走到离正中 r 米，是第几成 */
const passes = (r: number, wide: (t: number) => number, past: (edge: number) => boolean) => {
  for (let t = 0; t < 1; t += 0.025) if (past(wide(t) * (meadow.reach + 9) + 1.3 - r)) return t;
  return 1;
};
const near = (x: number, z: number) => Math.min(1, Math.hypot(x, z) / 2.8);
/** 站在 (x, z) 的旧东西什么时候动身：从中间往外一圈圈沉；草坡正收回来的，赶在边退到跟前之前 */
export const sinkAt = (folds: boolean) => {
  const [a, b] = PLAY.sink,
    from = meadow.wide;
  return (x: number, z: number) => {
    const r = Math.hypot(x, z),
      soon = a + (b - a) * near(x, z);
    if (!folds || r < 3) return soon;
    return Math.min(
      soon,
      Math.max(
        0,
        passes(
          r,
          (t) => folding(t, from),
          (gap) => gap < 2.5,
        ) *
          PLAY.fold -
          420,
      ),
    );
  };
};
/** 坡上自己长的什么时候冒头：正铺着的，边过去了再长；本来就铺着的，从近到远 */
export const wildAt = (x: number, z: number) => {
  const r = Math.hypot(x, z),
    from = meadow.wide;
  if (from < 0.98 && land.wide)
    return (
      passes(
        r,
        (t) => spreading(t, from),
        (gap) => gap > 3,
      ) * PLAY.spread
    );
  return PLAY.rise[0] + Math.min(1, r / 26) * (PLAY.rise[1] - PLAY.rise[0]);
};
