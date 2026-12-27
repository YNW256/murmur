import type { Stroke, Tool } from "./strokes";

/** 笔走了自己半径的这么多倍，就算又刷了一遍。直直走过去最多是两倍，所以一趟永远只算一遍 */
const LAP = 2.3,
  /** 离开过这么久再回来，也算又一遍 */ AWAY = 0.3;

/** 这几样是平滑的坡，别的是撒开的点 */
const SLOPES = new Set<Tool>(["tall", "short", "light", "deep", "eraser"]);
/**
 * 笔力从笔尖到笔边怎么减。far 0 是正中，1 是笔边；hard 以内都是满的。
 * 高矮和深浅要圆滑，不能有尖；草、泥土和花要一路稀到边上，零星几撮飘得远一点才自然。
 */
export const press = (tool: Tool, hard: number, far: number) => {
  const core = Math.min(hard, 0.9),
    t = Math.min(1, Math.max(0, (far - core) / (1 - core)));
  return SLOPES.has(tool) ? 1 - t * t * (3 - 2 * t) : (1 - t) ** 1.15;
};
/** 一点离从 a 到 b 这一段多远，写进 near：d 是距离，t 是最近处在这段的几成 */
export const near = { d: 0, t: 0 };
export const measure = (x: number, z: number, a: [number, number], b: [number, number]) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = dx * dx + dz * dz,
    t = l ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
  near.t = t;
  near.d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  return near.d;
};
/** 是不是又一遍了：at 是笔走到了第几米，since 是这一遍从哪开始，seen 是上次碰到在哪，step 是这一段多长 */
export const again = (at: number, since: number, seen: number, step: number, r: number) =>
  at - seen > step + AWAY * r || at - since > LAP * r;

/**
 * 一格一格地记：这一笔里，这里正被刷第几遍。
 * 同一遍里只认最重的那一下，所以画得快慢、点得疏密都不影响结果；
 * 又刷一遍，就从上一遍的结果接着加。
 */
export class Passes {
  private stroke = 1;
  private walked = 0;
  private readonly owner: Uint16Array;
  private readonly since: Float32Array;
  private readonly seen: Float32Array;
  /** 这一遍里最重的那一下 */ readonly best: Float32Array;
  /** 这一遍开始时是多少。最多两样东西一起变 */ readonly from: [Float32Array, Float32Array];
  constructor(private n: number) {
    this.owner = new Uint16Array(n);
    this.since = new Float32Array(n);
    this.seen = new Float32Array(n);
    this.best = new Float32Array(n);
    this.from = [new Float32Array(n), new Float32Array(n)];
  }
  /** 起笔 */
  begin() {
    this.stroke = (this.stroke % 65535) + 1;
    this.walked = 0;
  }
  /** 往前走一段。返回这一段是从第几米开始的 */
  walk(step: number) {
    const at = this.walked;
    this.walked += step;
    return at;
  }
  /** 第 n 格被碰到，笔力是 f。返回是不是新的一遍（那就要先记下现在是多少） */
  visit(n: number, at: number, step: number, r: number, f: number) {
    const fresh = this.owner[n] !== this.stroke || again(at, this.since[n], this.seen[n], step, r);
    if (fresh) {
      this.owner[n] = this.stroke;
      this.since[n] = at;
      this.best[n] = 0;
    }
    this.seen[n] = at;
    if (f > this.best[n]) this.best[n] = f;
    return fresh;
  }
  copy() {
    const p = new Passes(this.n);
    p.stroke = this.stroke;
    p.walked = this.walked;
    p.owner.set(this.owner);
    for (const k of ["since", "seen", "best"] as const) p[k].set(this[k]);
    p.from[0].set(this.from[0]);
    p.from[1].set(this.from[1]);
    return p;
  }
}

/** 每样笔把一个量带到哪去。k 是这一下有几成力 */
export const carry = (tool: Stroke["tool"], v: number, k: number, cap: number) => {
  const up = (to: number) => (v < to ? v + (to - v) * k : v),
    down = (to: number) => (v > to ? v + (to - v) * k : v);
  if (tool === "grass" || tool === "tall" || tool === "light") return up(cap);
  if (tool === "soil") return down(1 - cap);
  if (tool === "short" || tool === "deep") return down(-cap);
  return v * (1 - k * cap);
};

/** 一整笔画完，(x, z) 上被抹掉了几成。room 是这东西自己有多大 */
export const wornAt = (s: Stroke, x: number, z: number, room = 0) => {
  const { hard, flow, cap } = s.soft!,
    { r, points } = s;
  let left = 1,
    best = 0,
    since = -1e9,
    seen = -1e9,
    walked = 0;
  points.forEach((b, i) => {
    const a = points[Math.max(0, i - 1)],
      step = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d = Math.max(0, measure(x, z, a, b) - room);
    if (d <= r) {
      const at = walked + near.t * step;
      if (again(at, since, seen, step, r)) {
        left *= 1 - flow * cap * best;
        best = 0;
        since = at;
      }
      seen = at;
      best = Math.max(best, press(s.tool, hard, d / r));
    }
    walked += step;
  });
  return 1 - left * (1 - flow * cap * best);
};
