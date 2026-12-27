import { hash } from "../random";

/**
 * 稀疏的草长在哪：一张能无缝平铺的图，每一点记着它的“运气”，0 到 1，各种运气一样多。
 * 画得有多密，就有多少成的地方长草。运气好的地方聚成一撮一撮，越密，每一撮越大，直到连成一片。
 * 草叶、地面的笔触、草坡都读这一张，所以草长在哪，哪里的地就是绿的。
 * 每一点还记着它属于哪一撮（一个随机数）：少数几撮脚下不垫绿，直接长在土里。
 */
const N = 256,
  /** 多少米重复一次 */ PERIOD = 5.12,
  /** 一边有多少撮 */ TUFTS = 46;
let tile: { luck: Uint8Array; who: Uint8Array } | undefined;

const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** 首尾相接的噪声，n 是一边几格 */
const noise = (x: number, y: number, n: number, salt: number) => {
  const u = x * n,
    v = y * n,
    i = Math.floor(u),
    j = Math.floor(v),
    s = (t: number) => t * t * (3 - 2 * t),
    p = s(u - i),
    q = s(v - j),
    at = (a: number, b: number) => hash(wrap(i + a, n), wrap(j + b, n), salt);
  return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q;
};
const grow = () => {
  const raw = new Float32Array(N * N),
    who = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N,
        y = (j + 0.5) / N,
        u = x * TUFTS,
        v = y * TUFTS;
      let best = 9;
      /* 每一撮有自己的运气，离它中心越远越差；取最好的那一撮 */
      for (let b = Math.floor(v) - 1; b <= v + 1; b++)
        for (let a = Math.floor(u) - 1; a <= u + 1; a++) {
          const p = wrap(a, TUFTS),
            q = wrap(b, TUFTS),
            d = Math.hypot(a + 0.15 + hash(p, q, 811) * 0.7 - u, b + 0.15 + hash(p, q, 812) * 0.7 - v);
          const is = hash(p, q, 813) * 0.7 + d * 0.72;
          if (is >= best) continue;
          best = is;
          who[j * N + i] = hash(p, q, 816) * 255;
        }
      /* 大片地有疏有密，边上再碎一点 */
      raw[j * N + i] = best + noise(x, y, 9, 814) * 0.2 + (noise(x, y, 80, 815) - 0.5) * 0.3;
    }
  /* 排个名次，运气就均匀了：要四成，正好四成 */
  const order = Uint32Array.from(raw.keys()).sort((a, b) => raw[a] - raw[b]),
    luck = new Uint8Array(N * N);
  order.forEach((k, n) => (luck[k] = Math.round((n / (N * N - 1)) * 255)));
  return { luck, who };
};
/** 地上这一点的运气。size 是一撮草放大几倍 */
export const luckAt = (x: number, z: number, size: number) => {
  tile ??= grow();
  const u = (x / (PERIOD * size)) * N - 0.5,
    v = (z / (PERIOD * size)) * N - 0.5,
    i = Math.floor(u),
    j = Math.floor(v),
    p = u - i,
    q = v - j,
    at = (a: number, b: number) => tile!.luck[wrap(j + b, N) * N + wrap(i + a, N)];
  return ((at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q) / 255;
};
/** 这一点属于哪一撮，0 到 1 的随机数 */
export const whoAt = (x: number, z: number, size: number) => {
  tile ??= grow();
  const at = (v: number) => wrap(Math.floor((v / (PERIOD * size)) * N), N);
  return tile.who[at(z) * N + at(x)] / 255;
};
/** 脚下垫的绿比那撮草大出多少 */
const APRON = 0.75;
/** 稀到这个份上，就当一棵都没有 */
const NONE = 0.015;
/** 有多密、运气多好，合起来离“刚好能长草”多远，单位和离草皮边界的距离一样。着色器里有同样的一行 */
export const marginOf = (dense: number, luck: number) =>
  dense < NONE ? -6 : (dense * 1.22 - 0.03 - luck) * 6;
const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 脚下要不要垫绿。很密的地方全都垫，稀得快没有了的地方只垫草那么大 */
export const apronOf = (dense: number, margin: number, who: number, share: number) =>
  margin >= -APRON * step(0.02, 0.1, dense) && who < share + (1 - share) * step(0.75, 1, dense);

/** 整张图，给显卡用 */
export const tuftTile = () => {
  tile ??= grow();
  const data = new Uint8Array(N * N * 2);
  for (let k = 0; k < N * N; k++) {
    data[k * 2] = tile.luck[k];
    data[k * 2 + 1] = tile.who[k];
  }
  return { size: N, data };
};
/** 每米几张 */
export const tuftScale = (size: number) => 1 / (PERIOD * size);
