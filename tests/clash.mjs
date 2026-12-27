/**
 * 两样东西有没有长到一起：不开浏览器。拿远处那一级的网格，把每个面撒成点，落进四厘米见方的一根根竖条里，
 * 记下每根竖条里从多高到多高有东西。同一根竖条里两样东西的高低碰上了，就是穿过去了。
 */
const CELL = 0.04,
  /** 本来就该挨着、叠着的 */ SOFT = new Set(["path", "plant", "vine", "shrub"]),
  LINES = new Set(["stream", "pond", "lily", "lotus", "reeds", "string-lights", "dock"]);
const cache = new Map();
/** 一块零件的面上，匀着撒的点（自己的坐标） */
const dust = (piece, leafy) => {
  const key = piece.key + (leafy ? "~" : "");
  let l = cache.get(key);
  if (l) return l;
  const m = piece.make(0),
    { pos, idx } = leafy ? m.leafy : m.solid;
  l = [];
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]].map((k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]),
      [a, b, c] = t,
      long = Math.max(...t.map((p, k) => Math.hypot(...p.map((v, n) => v - t[(k + 1) % 3][n])))),
      n = Math.max(1, Math.ceil(long / (CELL * 0.8)));
    for (let u = 0; u <= n; u++)
      for (let v = 0; v <= n - u; v++) l.push(a.map((x, k) => x + ((b[k] - x) * u + (c[k] - x) * v) / n));
  }
  cache.set(key, l);
  return l;
};
/** 一件东西：每根竖条从多高到多高。只看离地一拃以上的，脚边的叶子和石头不算 */
const columns = (p, leafy) => {
  const out = new Map();
  for (const q of p.laid.puts) {
    if (p.pieces[q.piece].sown || q.lie) continue;
    const e = q.m.elements;
    for (const [x, y, z] of dust(p.pieces[q.piece], leafy)) {
      const Y = e[1] * x + e[5] * y + e[9] * z + e[13];
      if (Y < 0.12) continue;
      const X = e[0] * x + e[4] * y + e[8] * z + e[12],
        Z = e[2] * x + e[6] * y + e[10] * z + e[14],
        k = Math.floor(X / CELL) * 4096 + Math.floor(Z / CELL),
        was = out.get(k);
      if (!was) out.set(k, [Y, Y]);
      else if (Y < was[0]) was[0] = Y;
      else if (Y > was[1]) was[1] = Y;
    }
  }
  return out;
};
/**
 * list 是摆好的，groupOf 问它是哪一类。hard 是硬碰硬，soft 是树冠扎进了硬东西，都是几根竖条。
 * 各自多到几根才算
 */
export const clashes = (list, groupOf, { hard: most = 3, soft: leafy = 70 } = {}) => {
  const big = list
      .filter((p) => !SOFT.has(groupOf(p.asset)) && !LINES.has(p.asset))
      .map((p) => ({
        p,
        hard: columns(p, false),
        soft: groupOf(p.asset) === "tree" ? columns(p, true) : new Map(),
      })),
    out = [],
    both = (a, b) => {
      let n = 0;
      for (const [k, [y0, y1]] of a) {
        const q = b.get(k);
        if (q && Math.min(y1, q[1]) - Math.max(y0, q[0]) > 0.02) n++;
      }
      return n;
    };
  big.forEach((a, i) => {
    for (const b of big.slice(i + 1)) {
      const hard = both(a.hard, b.hard),
        soft = both(a.soft, b.hard) + both(b.soft, a.hard);
      if (hard > most || soft > leafy) out.push({ a: a.p.id, b: b.p.id, hard, soft });
    }
  });
  return out.sort((a, b) => b.hard + b.soft / 9 - a.hard - a.soft / 9);
};
