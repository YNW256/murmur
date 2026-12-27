/**
 * 一个数从早到晚怎么走：经过每个关键时刻都不停顿、也不冲过头的三次曲线。
 * 从前两个时刻之间各自先慢后快再慢，拖着太阳走就是一顿一顿的。
 * 单独一个文件，不带 three：开场那一小段脚本（ui/first）也要用它算颜色
 */
export const spline = <K extends { h: number }>(keys: K[], pick: (k: K) => number) => {
  const v = keys.map(pick),
    n = keys.length,
    step = keys.slice(1).map((k, i) => (v[i + 1] - v[i]) / (k.h - keys[i].h)),
    go = v.map((_, i) => {
      const a = step[i - 1],
        b = step[i];
      /* 头尾是半夜，和到顶、到底的地方一样是平的 */
      if (i === 0 || i === n - 1 || a * b <= 0) return 0;
      const p = keys[i].h - keys[i - 1].h,
        q = keys[i + 1].h - keys[i].h;
      return (3 * (p + q)) / ((2 * q + p) / a + (q + 2 * p) / b);
    });
  return (h: number) => {
    let i = 1;
    while (i < n - 1 && keys[i].h < h) i++;
    const w = keys[i].h - keys[i - 1].h,
      t = Math.min(1, Math.max(0, (h - keys[i - 1].h) / w)),
      u = 1 - t;
    return (
      v[i - 1] * (1 + 2 * t) * u * u +
      go[i - 1] * w * t * u * u +
      v[i] * (1 + 2 * u) * t * t -
      go[i] * w * u * t * t
    );
  };
};
