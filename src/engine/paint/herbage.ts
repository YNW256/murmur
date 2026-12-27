import { GRID, TILE, cellKey, cellsIn, rootAt, tileKey, type Box } from "../grass/herbs/grid";
import type { Drawn } from "../grass/herbs/sow";
import type { HerbLook } from "../things/types";
import { again, measure, near, press } from "./passes";
import { decode, type Stroke, type Tool } from "./strokes";

/** 小草的四种笔，各刷哪种 */
export const HERB_TOOLS: Partial<Record<Tool, HerbLook>> = {
  herb: "mix",
  broad: "broad",
  round: "round",
  bloom: "bloom",
};
export const isHerb = (t: Tool) => t in HERB_TOOLS;
const WIPES = new Set<Tool>(["soil", "eraser"]);
/** 这一笔动不动小草 */
export const touchesHerbs = (t: Tool) => isHerb(t) || WIPES.has(t);
type Spot = {
  /** 几成密 */ a: number;
  look: HerbLook;
  /** 点了一下，至少要长这一丛 */ sure?: boolean;
};
type Lap = { since: number; seen: number; best: number; from: number };

/**
 * 画笔刷出来的小草：每一格刷到几成密、刷的是哪种。格子和小草自己的是同一套（grass/herbs/sow.ts），
 * 刷几遍、多软、多重，规矩和撒花一样（planting.ts）。泥土和橡皮会把它收走。
 */
export class Herbage implements Drawn {
  private spots = new Map<number, Spot>();
  readonly tiles = new Set<number>();
  /** 正在画的这一笔里，每一格刷到第几遍了 */
  private laps = new Map<number, Lap>();
  private walked = 0;
  at(key: number) {
    return this.spots.get(key);
  }
  get any() {
    return this.spots.size > 0;
  }
  copy() {
    const h = new Herbage();
    h.spots = new Map([...this.spots].map(([k, v]) => [k, { ...v }]));
    for (const t of this.tiles) h.tiles.add(t);
    h.laps = new Map([...this.laps].map(([k, v]) => [k, { ...v }]));
    h.walked = this.walked;
    return h;
  }
  /** 画第 n 个点。返回动了哪一块，没动就没有 */
  add(s: Stroke, n: number): Box | undefined {
    if (!touchesHerbs(s.tool)) return undefined;
    const { r, a: strong, soft, tool, points } = s,
      look = HERB_TOOLS[tool],
      b = points[n],
      a = points[Math.max(0, n - 1)],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      start = n ? this.walked : 0,
      box = {
        x0: Math.min(a[0], b[0]) - r,
        x1: Math.max(a[0], b[0]) + r,
        z0: Math.min(a[1], b[1]) - r,
        z1: Math.max(a[1], b[1]) + r,
      };
    this.walked = start + long;
    if (!n) this.laps.clear();
    if (!look && !this.spots.size) return undefined;
    let moved = false,
      nearest: { key: number; d: number; x: number; z: number } | undefined;
    for (const c of cellsIn(box)) {
      const { x, z } = rootAt(c),
        d = measure(x, z, a, b),
        key = cellKey(c),
        /* 点一下至少长一丛：带宽叶的长宽叶，不带的长圆叶 */ main =
          c.layer === (look === "round" || look === "bloom" ? 1 : 0);
      if (main && (!nearest || d < nearest.d)) nearest = { key, d, x, z };
      if (d > r) continue;
      const had = this.spots.get(key);
      let to: number,
        f = 1;
      if (soft) {
        const at = start + near.t * long;
        let lap = this.laps.get(key);
        if (!lap || again(at, lap.since, lap.seen, long, r))
          this.laps.set(key, (lap = { since: at, seen: at, best: 0, from: had?.a ?? 0 }));
        lap.seen = at;
        lap.best = Math.max(lap.best, press(look ? "foliage" : tool, soft.hard, d / r));
        f = soft.flow * lap.best;
        to = look ? Math.max(lap.from, lap.from + (soft.cap - lap.from) * f) : lap.from * (1 - f * soft.cap);
      } else {
        f = strong;
        to = look ? Math.max(strong, had?.a ?? 0) : (had?.a ?? 0) * (1 - strong);
      }
      moved = this.put(key, x, z, had, to, look, f) || moved;
    }
    if (!n && look && nearest) {
      const had = this.spots.get(nearest.key);
      this.spots.set(nearest.key, {
        a: Math.max(had?.a ?? 0, soft ? soft.flow * soft.cap : strong),
        look,
        sure: true,
      });
      this.tiles.add(tileKey(Math.floor(nearest.x / TILE), Math.floor(nearest.z / TILE)));
      const { x, z } = nearest;
      Object.assign(box, {
        x0: Math.min(box.x0, x),
        x1: Math.max(box.x1, x),
        z0: Math.min(box.z0, z),
        z1: Math.max(box.z1, z),
      });
      moved = true;
    }
    return moved ? box : undefined;
  }
  private put(
    key: number,
    x: number,
    z: number,
    had: Spot | undefined,
    a: number,
    look: HerbLook | undefined,
    f: number,
  ) {
    if (a < 0.02) return this.spots.delete(key);
    if (!look) {
      if (!had) return false;
      this.spots.set(key, { ...had, a, sure: had.sure && a > 0.5 });
      return true;
    }
    if (had && had.look === look && Math.abs(had.a - a) < 1e-3) return false;
    /* 换一种盖上去：刷得越重，换得越多 */
    const swap = !had || had.look === look || f > 0.5;
    this.spots.set(key, { a, look: swap ? look : had.look, sure: had?.sure });
    this.tiles.add(tileKey(Math.floor(x / TILE), Math.floor(z / TILE)));
    return true;
  }
  /** (x, z) 这里小草有几成密：长草的地方照它让开 */
  dense(x: number, z: number) {
    if (!this.tiles.has(tileKey(Math.floor(x / TILE), Math.floor(z / TILE)))) return 0;
    const u = x / GRID - 0.5,
      v = z / GRID - 0.5,
      i = Math.floor(u),
      j = Math.floor(v),
      p = u - i,
      q = v - j,
      at = (di: number, dj: number) => this.spots.get(cellKey({ layer: 1, i: i + di, j: j + dj }))?.a ?? 0;
    return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q;
  }
}
const HAS = /(^|;)[hvon]\d/;
/** 最近用过的几份。多画一笔就从上一份接着画，撤销就直接拿出来。拿到以后不要改它 */
const kept: { text: string; made: Herbage }[] = [];
export const herbed = (text: string): Herbage | undefined => {
  if (!HAS.test(text)) return undefined;
  const at = kept.findIndex((k) => k.text === text);
  if (at >= 0) {
    const [k] = kept.splice(at, 1);
    kept.unshift(k);
    return k.made;
  }
  /* 前面几笔原样都在的，挑最长的那一份接着画 */
  const from = kept.reduce<(typeof kept)[number] | undefined>(
      (best, k) => (text.startsWith(k.text + ";") && k.text.length > (best?.text.length ?? 0) ? k : best),
      undefined,
    ),
    made = from?.made.copy() ?? new Herbage(),
    rest = from ? text.slice(from.text.length + 1) : text;
  for (const s of decode(rest)) if (touchesHerbs(s.tool)) s.points.forEach((_, n) => made.add(s, n));
  kept.unshift({ text, made });
  kept.length = Math.min(kept.length, 8);
  return made;
};
/** 两串笔画里，哪几块地上的小草可能不一样 */
export const herbBoxes = (a: string, b: string): Box[] => {
  if (a === b) return [];
  const [p, q] = [a.split(";"), b.split(";")];
  let n = 0;
  while (n < p.length && n < q.length && p[n] === q[n]) n++;
  return [...p.slice(n), ...q.slice(n)].flatMap((t) =>
    decode(t)
      .filter((s) => touchesHerbs(s.tool) || s.tool === "light" || s.tool === "deep")
      .map((s) => {
        const xs = s.points.map((v) => v[0]),
          zs = s.points.map((v) => v[1]),
          r = s.r + TILE / 2;
        return {
          x0: Math.min(...xs) - r,
          x1: Math.max(...xs) + r,
          z0: Math.min(...zs) - r,
          z1: Math.max(...zs) + r,
        };
      }),
  );
};
