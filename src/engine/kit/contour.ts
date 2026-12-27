/** 等高线：一张格子图上，沿着某个数走一圈。选中时脚边那圈虚线、画成一圈的那块地都用它 */
type P = [x: number, z: number];
export type Sheet = {
  /** 每一格的数，一行 w 个 */ v: ArrayLike<number>;
  w: number;
  h: number;
  /** 第一格在哪、一格多大，米 */ x0: number;
  z0: number;
  cell: number;
};
/** 数等于 level 的地方连成的一圈一圈。大的那边总在右手边 */
export const contours = ({ v: far, w, h, x0, z0, cell }: Sheet, level: number): P[][] => {
  const v = (i: number, j: number) => far[j * w + i] - level,
    next = new Map<number, { to: number; x: number; z: number }>(),
    /* 横边的编号是双数，竖边是单数 */
    edge = (i: number, j: number, up: 0 | 1) => (j * w + i) * 2 + up,
    cut = (a: number, b: number) => a / (a - b);
  /* 每一格的四条边，等高线从哪条进、从哪条出，接成一圈 */
  for (let j = 0; j < h - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = v(i, j) > 0,
        b = v(i + 1, j) > 0,
        c = v(i + 1, j + 1) > 0,
        d = v(i, j + 1) > 0;
      if (a === b && b === c && c === d) continue;
      const q = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)],
        inside = [a, b, c, d],
        sides = [
          { id: edge(i, j, 0), x: i + cut(q[0], q[1]), z: j },
          { id: edge(i + 1, j, 1), x: i + 1, z: j + cut(q[1], q[2]) },
          { id: edge(i, j + 1, 0), x: i + cut(q[3], q[2]), z: j + 1 },
          { id: edge(i, j, 1), x: i, z: j + cut(q[0], q[3]) },
        ],
        /* 里面总在右手边：从外进到里的那条边走到从里出到外的那条边 */
        into: number[] = [],
        out: number[] = [];
      for (let k = 0; k < 4; k++) {
        if (inside[k] === inside[(k + 1) % 4]) continue;
        (inside[k] ? out : into).push(k);
      }
      into.forEach((a, n) => {
        const from = sides[a],
          b = into.length > 1 ? out[(n + (out[0] > into[0] ? 0 : 1)) % 2] : out[0];
        next.set(from.id, { to: sides[b].id, x: from.x, z: from.z });
      });
    }
  const loops: P[][] = [];
  while (next.size) {
    const [start] = next.keys(),
      raw: P[] = [];
    for (let id = start; next.has(id);) {
      const e = next.get(id)!;
      next.delete(id);
      raw.push([x0 + e.x * cell, z0 + e.z * cell]);
      id = e.to;
    }
    if (raw.length >= 6) loops.push(raw);
  }
  return loops;
};
/** 首尾相接的一圈：抹匀小锯齿，再按差不多 gap 的间隔重新取点。at 是走到几成的地方都有的 */
export const evenly = (raw: P[], gap: number, least = 12): { at: P[]; long: number } => {
  let p = raw;
  for (let t = 0; t < 3; t++)
    p = p.map(([x, z], i) => {
      const a = p[(i + p.length - 1) % p.length],
        b = p[(i + 1) % p.length];
      return [x * 0.5 + (a[0] + b[0]) * 0.25, z * 0.5 + (a[1] + b[1]) * 0.25];
    });
  const step = p.map(([x, z], i) => {
      const b = p[(i + 1) % p.length];
      return Math.hypot(b[0] - x, b[1] - z);
    }),
    long = step.reduce((a, b) => a + b, 0),
    n = Math.max(least, Math.round(long / gap)),
    at: P[] = [];
  for (let i = 0, k = 0, gone = 0; i < n; i++) {
    const s = (i / n) * long;
    while (k < p.length - 1 && gone + step[k] < s) gone += step[k++];
    const f = step[k] > 1e-9 ? (s - gone) / step[k] : 0,
      b = p[(k + 1) % p.length];
    at.push([p[k][0] + (b[0] - p[k][0]) * f, p[k][1] + (b[1] - p[k][1]) * f]);
  }
  return { at, long };
};
/** 一圈围住多大，带正负：正负说明是顺着走还是倒着走 */
export const areaOf = (l: P[]) =>
  l.reduce((s, a, i) => {
    const b = l[(i + 1) % l.length];
    return s + (a[0] * b[1] - b[0] * a[1]) / 2;
  }, 0);
