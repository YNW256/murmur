import { smooth } from "../kit/clay";
import type { World } from "../things/types";
import { RIM } from "./basin";

/* 一笔画出来的水怎么走：顺一顺笔迹，再收拾成地块装得下的几段 */

export type XZ = [x: number, z: number];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 把手画的一笔顺一顺，再按 step 一个点重新走一遍 */
export const trail = (points: XZ[], step: number, soft = 6): XZ[] => {
  const walk = (l: XZ[], gap: number) => {
    const out: XZ[] = [l[0]];
    let left = gap;
    for (let i = 1; i < l.length; i++) {
      let [x, z] = l[i - 1];
      const [bx, bz] = l[i];
      for (let d = Math.hypot(bx - x, bz - z); d >= left; d = Math.hypot(bx - x, bz - z)) {
        x += ((bx - x) / d) * left;
        z += ((bz - z) / d) * left;
        out.push([x, z]);
        left = gap;
      }
      left -= Math.hypot(bx - x, bz - z);
    }
    const end = l[l.length - 1],
      last = out[out.length - 1];
    if (Math.hypot(end[0] - last[0], end[1] - last[1]) > gap * 0.4) out.push(end);
    return out;
  };
  let l = walk(points, 0.04);
  for (let n = 0; n < soft; n++)
    l = l.map((p, i) => {
      if (!i || i === l.length - 1) return p;
      const a = l[i - 1],
        b = l[i + 1];
      return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
    });
  return walk(l, step);
};

/** 溪水在地块上的一段。head、tail 是那一头要不要从地块边上流下去 */
export type Reach = { line: XZ[]; head: boolean; tail: boolean };
/**
 * 把画的一笔收拾成地块装得下的几段：
 *   画出边沿的那一头，一直铺到边外一点，好从边上流下去；
 *   没画出去的那一头，圆圆地收在里面；
 *   中间擦着边走的，往里推，不让水从侧面漏掉。
 * 草坡没有边，只把太远的去掉。
 */
export const reaches = (drawn: XZ[], r: number, world: World): Reach[] => {
  const edge = (p: XZ) => world.edge?.(...p) ?? 9,
    keep = RIM + r * 0.85,
    /* 往里的方向 */
    inward = ([x, z]: XZ): XZ => {
      const e = 0.01,
        gx = edge([x + e, z]) - edge([x - e, z]),
        gz = edge([x, z + e]) - edge([x, z - e]),
        l = Math.hypot(gx, gz) || 1;
      return [gx / l, gz / l];
    },
    runs: Reach[] = [];
  let from = -1;
  for (let i = 0; i <= drawn.length; i++) {
    const inside = i < drawn.length && edge(drawn[i]) > (world.hang ? 0 : keep);
    if (inside && from < 0) from = i;
    if (inside || from < 0) continue;
    const line = drawn.slice(from, i),
      out = (end: XZ, more: boolean) => !!world.hang && (more || edge(end) < 0.14);
    if (line.length > 2) {
      const head = out(line[0], from > 0),
        tail = out(line[line.length - 1], i < drawn.length);
      while (!head && line.length && edge(line[0]) < keep) line.shift();
      while (!tail && line.length && edge(line[line.length - 1]) < keep) line.pop();
      if (line.length > 2) runs.push({ line, head, tail });
    }
    from = -1;
  }
  if (!world.hang) return runs;
  for (const q of runs) {
    const step = Math.hypot(q.line[1][0] - q.line[0][0], q.line[1][1] - q.line[0][1]) || 0.05,
      n = q.line.length,
      free = r + 0.45;
    q.line = q.line.map((p, i): XZ => {
      const far = Math.min(q.head ? i * step : 9, q.tail ? (n - 1 - i) * step : 9),
        short = Math.max(0, keep - edge(p)) * smooth(free * 0.7, free * 1.2, far),
        [x, z] = inward(p);
      return [p[0] + x * short, p[1] + z * short];
    });
    /* 流出去的那一头再往外接几步，水才铺得满整个口子 */
    const reach = (end: XZ): XZ[] => {
      const [x, z] = inward(end),
        d = edge(end) + r + 0.08,
        k = Math.ceil(d / step);
      return Array.from({ length: k }, (_, i): XZ => {
        const t = ((i + 1) / k) * d;
        return [end[0] - x * t, end[1] - z * t];
      });
    };
    if (q.tail) q.line.push(...reach(q.line[q.line.length - 1]));
    if (q.head) q.line.unshift(...reach(q.line[0]).reverse());
  }
  return runs;
};
