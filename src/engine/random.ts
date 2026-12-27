/** 整个作品的随机都从这里来：同样的数进去，永远是同样的数出来，所以每一棵草都可以重现 */
export const hash = (x: number, y: number, seed: number) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
/** 平滑起伏的噪声，0 到 1 */
export const valueNoise = (x: number, y: number, seed: number) => {
  const smooth = (t: number) => t * t * (3 - 2 * t),
    i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(x - i),
    v = smooth(y - j),
    a = hash(i, j, seed),
    b = hash(i + 1, j, seed),
    c = hash(i, j + 1, seed),
    d = hash(i + 1, j + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
};
