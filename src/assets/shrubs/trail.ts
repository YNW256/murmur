import type { Site } from "../../engine/things/types";

/** 笔迹：点距不匀，手也会抖。取成匀的，再抹圆。从头开始量，笔迹接着往前画，前面的点不动 */
export type Trail = {
  points: [x: number, z: number][];
  /** 相邻两点的距离，米。最后一步长短不定 */ step: number;
  length: number;
  /** 走到 t 米时，在第几个点（带小数） */ index(t: number): number;
};
export const trailOf = (site: Site, step: number, round: number, least: number): Trail => {
  const raw = site.points.filter(
      (p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-4,
    ),
    total = (l: [number, number][]) =>
      l.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
  let line = raw as [number, number][];
  /* 只点了一下，或者拖得太短：朝着笔的方向给一小段 */
  if (total(line) < least) {
    const [a, b] = [line[0], line[line.length - 1]],
      /* 拖出了方向就从起笔的地方往前接，只点了一下就往两头接 */
      from = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05 ? 0 : -0.5,
      yaw = line.length > 1 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : -site.yaw,
      c = Math.cos(yaw) * least,
      s = Math.sin(yaw) * least;
    line = [from, from + 1].map((k): [number, number] => [a[0] + c * k, a[1] + s * k]);
  }
  const even = (l: [number, number][]) => {
    const all = total(l),
      out: [number, number][] = [l[0]];
    let i = 1,
      done = 0;
    for (let want = step; want < all - step * 0.4; want += step) {
      for (;;) {
        const [a, b] = [l[i - 1], l[i]],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (done + d >= want || i === l.length - 1) {
          const t = d ? Math.min(1, (want - done) / d) : 0;
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          break;
        }
        done += d;
        i++;
      }
    }
    out.push(l[l.length - 1]);
    return out;
  };
  line = even(line);
  /* 每个点换成前后一段的平均，再短短地来一遍：抹得多远跟着粗细走，急弯才不会折出尖角。两头不动 */
  for (const wide of [1.65, 0.4]) {
    const w = Math.round((round * wide) / step);
    line = line.map((p, i, l) => {
      const k = Math.min(w, i, l.length - 1 - i);
      if (!k) return p;
      let x = 0,
        z = 0;
      for (let j = i - k; j <= i + k; j++) {
        x += l[j][0];
        z += l[j][1];
      }
      return [x / (2 * k + 1), z / (2 * k + 1)];
    });
  }
  line = even(line);
  const last = line.length - 1,
    end = Math.hypot(line[last][0] - line[last - 1][0], line[last][1] - line[last - 1][1]),
    length = (last - 1) * step + end;
  return {
    points: line,
    step,
    length,
    index: (t) => (t < (last - 1) * step ? Math.max(0, t) / step : last - 1 + (t - (last - 1) * step) / end),
  };
};
/** 问一条折线离得多近。先按格子分好，几百个点也快 */
export const nearness = (points: [number, number][], reach: number) => {
  const cells = new Map<string, number[]>(),
    at = (v: number) => Math.floor(v / reach);
  points.forEach(([x, z], i) => {
    const k = at(x) + "," + at(z),
      l = cells.get(k);
    if (l) l.push(i);
    else cells.set(k, [i]);
  });
  return (x: number, z: number) => {
    let least = Infinity;
    for (let i = at(x) - 1; i <= at(x) + 1; i++)
      for (let j = at(z) - 1; j <= at(z) + 1; j++)
        for (const k of cells.get(i + "," + j) ?? []) {
          const [ax, az] = points[k];
          for (const m of [k - 1, k + 1]) {
            const b = points[m];
            if (!b) continue;
            const ex = b[0] - ax,
              ez = b[1] - az,
              t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
            least = Math.min(least, Math.hypot(x - ax - ex * t, z - az - ez * t));
          }
        }
    return least;
  };
};
