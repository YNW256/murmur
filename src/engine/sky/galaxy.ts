/**
 * 银河的颜料：一条绕天一圈的色带，像湿的纸上抹开的几层水彩。开场以后趁闲着一小段一小段画好，着色器只管查，没有图片文件。
 *
 * 竖着是离色带正中多少度，横着绕一圈，首尾相接。叠三层：外面一大片淡蓝，中间一层，里头零星几块暖的；
 * 每一层都是同一片起伏上切一刀，切得高低不同，所以边是不规则的，有的地方利一点、有的地方化开，还会甩出去几小块。
 * 中间断断续续一道暗的，是没涂到的天。
 */
import { dice } from "../kit/clay";
import { soft } from "./track";

/** 图多大；上下各盖到离正中多少度 */
export const ACROSS = 1280,
  TALL = 160,
  REACH = 26;

const TAU = Math.PI * 2,
  /** 打乱的 0 到 255，起伏都从这里来 */ mixed = (() => {
    const r = dice(41),
      l = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return Uint8Array.from(l);
  })(),
  step = (a: number, b: number, v: number) => soft(Math.min(1, Math.max(0, (v - a) / (b - a)))),
  mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 八个方向 */
const WAYS = Float32Array.from({ length: 16 }, (_, i) => {
  const a = ((i >> 1) * Math.PI) / 4 + 0.35;
  return i & 1 ? Math.sin(a) : Math.cos(a);
});
/** 平滑的起伏，-1 到 1 上下。横着 round 格绕回原处。每个格子角上记的是往哪边斜，不是高低，起伏才不会一格一格地方 */
const wave = (x: number, y: number, round: number, seed: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j,
    a = ((i % round) + round) % round,
    b = (a + 1) % round,
    slope = (p: number, q: number, dx: number, dy: number) => {
      const k =
        (mixed[(mixed[(p + seed * 7) & 255] + (p >> 8) * 31 + mixed[(q + seed * 29) & 255]) & 255] & 7) * 2;
      return WAYS[k] * dx + WAYS[k + 1] * dy;
    },
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return (
    1.6 *
    mix(
      mix(slope(a, j, fx, fy), slope(b, j, fx - 1, fy), u),
      mix(slope(a, j + 1, fx, fy - 1), slope(b, j + 1, fx - 1, fy - 1), u),
      v,
    )
  );
};
/** u 绕天几成，lat 离正中几度。round 是一圈几格，格子是方的 */
const rough = (u: number, lat: number, round: number, seed: number) =>
  wave(u * round, (lat * round) / 360, round, seed);

/** 色带弯弯的：走到 u 的地方，正中偏多少度、半边有多宽 */
const river = (u: number) => ({
  mid: 2.4 * Math.sin(TAU * (u * 2 + 0.13)) + 1.3 * Math.sin(TAU * (u * 5 + 0.36)),
  wide: 6.6 + 1.3 * Math.sin(TAU * (u * 3 + 0.12)) + 0.8 * Math.sin(TAU * (u * 7 + 0.4)),
});
export type Wash = {
  /** 三层各涂了几成 */ outer: number;
  inner: number;
  heart: number;
  /** 偏冷还是偏暖，-1 到 1 */ warm: number;
};
/** 这一点上颜料有多厚。星星也照着它撒：涂得厚的地方多 */
export const washAt = (u: number, lat: number): Wash => {
  const { mid, wide } = river(u),
    bent = lat - mid + 3 * rough(u, lat, 30, 1) + 1.3 * rough(u, lat, 92, 2),
    d = bent / wide;
  if (Math.abs(d) > 2.2) return NONE;
  /* 正中高、两边低，外面是负的；再起伏几层 */
  const high =
      1.2 -
      1.2 * Math.sqrt(d * d + 0.05) +
      0.46 * rough(u, lat, 46, 3) +
      0.3 * rough(u, lat, 104, 4) +
      0.12 * rough(u, lat, 210, 13),
    /* 边有多软，一段一段不一样 */ loose = Math.max(0.07, 0.18 + 0.14 * rough(u, lat, 26, 6)),
    /* 没涂到的那一道：断断续续，两头收尖 */
    gap = (bent + 0.7 + 1.9 * rough(u, lat, 58, 7)) / Math.max(0.9, 1.5 + 0.9 * rough(u, lat, 70, 9)),
    bare = step(-0.3, 0.3, rough(u, 0, 21, 8)) * Math.exp(-gap * gap * 1.5);
  return {
    outer: step(-0.02 - loose, 0.2 + loose, high) * (1 - 0.35 * bare),
    inner:
      step(0.44 - loose * 0.8, 0.56 + loose * 0.8, high + 0.16 * rough(u, lat, 76, 5)) * (1 - 0.8 * bare),
    heart: step(0.78, 1 + loose * 0.5, high + 0.3 * rough(u, lat, 88, 10)) * (1 - 0.9 * bare),
    warm: Math.max(-1, Math.min(1, 1.6 * rough(u, lat, 17, 11) + 0.6 * rough(u, lat, 50, 12))),
  };
};
const NONE: Wash = { outer: 0, inner: 0, heart: 0, warm: 0 };
const ink = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  /** 每一层偏冷、不冷不暖、偏暖时各是什么颜色。中间另给一个淡紫：冷的和暖的直接兑，是灰的 */
  INKS = [
    ["#3088dc", "#4672e0", "#6a5fdc"],
    ["#66b6f2", "#8a9cf4", "#b48cec"],
    ["#b4e2ff", "#ccc4ff", "#ffcfd6"],
  ].map((l) => l.map(ink)),
  /** 每一层最多盖住几成 */ COVER = [0.34, 0.4, 0.5];
/** 画一段歇一下。画完返回整张图：rgb 颜色，a 盖住几成 */
export function* paintGalaxy(): Generator<void, Uint8Array<ArrayBuffer>> {
  const px = new Uint8Array(ACROSS * TALL * 4);
  for (let y = 0; y < TALL; y++) {
    const lat = ((y + 0.5) / TALL) * 2 * REACH - REACH,
      /* 图的上下边一定是空的 */ edge = step(REACH, REACH * 0.8, Math.abs(lat));
    for (let x = 0; x < ACROSS; x++) {
      const w = washAt((x + 0.5) / ACROSS, lat),
        t = Math.abs(w.warm),
        side = w.warm < 0 ? 0 : 2,
        i = (y * ACROSS + x) * 4,
        cover = [w.outer, w.inner, w.heart].map((k, n) => k * COVER[n] * edge);
      /* 一层盖一层，从底下往上 */
      let left = 1;
      for (const k of cover) left *= 1 - k;
      const all = 1 - left;
      for (let c = 0; c < 3; c++) {
        let sum = 0,
          under = 1;
        for (let n = 2; n >= 0; n--) {
          sum += mix(INKS[n][1][c], INKS[n][side][c], t) * cover[n] * under;
          under *= 1 - cover[n];
        }
        px[i + c] = all > 0.002 ? sum / all : mix(INKS[0][1][c], INKS[0][side][c], t);
      }
      px[i + 3] = Math.round(all * 255);
    }
    if (y % 2) yield;
  }
  return px;
}
