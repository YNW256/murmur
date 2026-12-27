import type { PaintSet, PlantSet } from "../params";
import { hash, valueNoise } from "../random";
import type { Plant, PlantKind } from "../plants/layout";
import { isHerb } from "./herbage";
import { again, measure, near as spot, press, wornAt } from "./passes";
import { decode, toSegment, type Stroke } from "./strokes";

/** 花和小草的候选位置，隔这么远一个（米）。位置固定，撒密了只会多出新的 */
const CELL = 0.13;
type Seed = {
  i: number;
  j: number;
  tool: Stroke["tool"];
  /** 点了一下，至少要长这一棵 */ sure: boolean;
  /** 多密 */ a: number;
};

const spotOf = (i: number, j: number) => ({
  x: (i + 0.15 + hash(i, j, 501) * 0.7) * CELL,
  z: (j + 0.15 + hash(i, j, 502) * 0.7) * CELL,
});
/** 整整一笔 s 画完，(x, z) 上的这一棵会不会被收走。room 是它自己有多大；抹得轻的地方看运气 */
export const takes = (s: Stroke, x: number, z: number, room = 0) => {
  const luck = hash(Math.round(Math.fround(x) * 50), Math.round(Math.fround(z) * 50), 733),
    p = s.points;
  if (s.soft) return wornAt(s, x, z, room) > luck * 0.98;
  return (
    (s.a >= 1 || luck < s.a) && p.some((b, i) => toSegment(x, z, p[Math.max(0, i - 1)], b) <= s.r + room)
  );
};
/**
 * 画上去的花和小草。后画的说了算：
 * 刷泥土和橡皮都会把下面的收走，再画又会长出来。
 */
export class Planting {
  private seeds = new Map<number, Seed>();
  /** 会收走植物的那几笔，原来就有的花也要问它们 */
  private wipes: Stroke[] = [];
  private done: Stroke[] = [];
  private text = "";
  /** 正在画的这一笔里，每个候选位置刷到第几遍了 */
  private laps = new Map<number, { since: number; seen: number; best: number; from: number }>();
  private walked = 0;

  follow(text: string) {
    if (text === this.text) return;
    if (this.text && !(text.startsWith(this.text) && /[ ;]/.test(text[this.text.length]))) {
      this.seeds.clear();
      this.wipes = [];
      this.done = [];
    }
    this.text = text;
    decode(text).forEach((s, n) => {
      const had = this.done[n]?.points.length ?? 0;
      for (let i = had; i < s.points.length; i++) this.step(s, i);
      if (had !== s.points.length) this.done[n] = s;
    });
    this.wipes = this.done.filter((s) => s.tool === "soil" || s.tool === "eraser");
  }
  /** 画第 n 个点 */
  private step(s: Stroke, n: number) {
    const { tool, r, a: strong, soft } = s,
      b = s.points[n],
      a = s.points[Math.max(0, n - 1)],
      first = n === 0,
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      start = first ? 0 : this.walked;
    this.walked = start + long;
    if (first) this.laps.clear();
    if (tool === "grass" || tool === "thing" || isHerb(tool)) return;
    const wipe = tool === "soil" || tool === "eraser",
      out = wipe || soft ? r : Math.max(r * 0.92, CELL * 0.4);
    let near: { id: number; d: number; i: number; j: number } | undefined;
    for (
      let j = Math.floor((Math.min(a[1], b[1]) - out) / CELL);
      j <= (Math.max(a[1], b[1]) + out) / CELL;
      j++
    )
      for (
        let i = Math.floor((Math.min(a[0], b[0]) - out) / CELL);
        i <= (Math.max(a[0], b[0]) + out) / CELL;
        i++
      ) {
        const { x, z } = spotOf(i, j),
          id = (i + 2048) * 4096 + j + 2048,
          d = measure(x, z, a, b);
        if (!near || d < near.d) near = { id, d, i, j };
        if (d > out) continue;
        const had = this.seeds.get(id);
        if (soft) {
          this.sway(s, id, i, j, start, long);
          continue;
        }
        if (wipe) {
          if (
            strong >= 1 ||
            hash(Math.round(Math.fround(x) * 50), Math.round(Math.fround(z) * 50), 733) < strong
          )
            this.seeds.delete(id);
          continue;
        }
        this.seeds.set(id, { i, j, tool, sure: had?.tool === tool && had.sure, a: strong });
      }
    if (first && !wipe && near)
      this.seeds.set(near.id, {
        i: near.i,
        j: near.j,
        tool,
        sure: true,
        a: soft ? Math.max(soft.flow * soft.cap, this.seeds.get(near.id)?.a ?? 0) : strong,
      });
  }
  /** 带软硬和流量的一段碰到了候选位置 id：撒花是加一点，抹掉是减一点 */
  private sway(s: Stroke, id: number, i: number, j: number, start: number, step: number) {
    const { hard, flow, cap } = s.soft!,
      wipe = s.tool === "soil" || s.tool === "eraser",
      f = press(s.tool, hard, spot.d / s.r),
      at = start + spot.t * step,
      had = this.seeds.get(id);
    let lap = this.laps.get(id);
    if (!lap || again(at, lap.since, lap.seen, step, s.r))
      this.laps.set(id, (lap = { since: at, seen: at, best: 0, from: had?.a ?? 0 }));
    lap.seen = at;
    lap.best = Math.max(lap.best, f);
    const k = flow * lap.best;
    if (wipe) {
      if (!had) return;
      const a = lap.from * (1 - k * cap);
      if (a < 0.02) this.seeds.delete(id);
      else this.seeds.set(id, { ...had, a, sure: had.sure && a > 0.5 });
      return;
    }
    const a = lap.from < cap ? lap.from + (cap - lap.from) * k : lap.from;
    if (a < 0.01) return;
    /* 换一种花盖上去：刷得越重，换得越多 */
    const swap = !had || had.tool === s.tool || k > hash(id, 5, 733);
    this.seeds.set(id, { i, j, tool: swap ? s.tool : had.tool, sure: !!had?.sure, a });
  }
  /** 原来就有的这一棵，还在不在 */
  spares(x: number, z: number, room = 0) {
    return !this.wipes.some((s) => takes(s, x, z, room));
  }
  /** 现在画着哪些 */
  plants(s: PlantSet, paint: PaintSet): Plant[] {
    const out: Plant[] = [];
    for (const [id, q] of this.seeds) {
      const r = (salt: number) => hash(id, salt, s.seed),
        foliage = q.tool === "foliage",
        luck = (0.1 + paint.scatter * 0.95) * (foliage ? 0.55 : 0.8) * q.a;
      if (!q.sure && r(1) > luck) continue;
      const { x, z } = spotOf(q.i, q.j),
        /* 混着开：同一种颜色成片，交界处互相掺一点 */
        drift = valueNoise(x * 1.9 + 7, z * 1.9 + 3, s.seed + 9) + (r(6) - 0.5) * 0.34,
        kind: PlantKind = foliage
          ? "foliage"
          : q.tool === "mixed"
            ? drift < 0.42
              ? "white"
              : drift < 0.62
                ? "pink"
                : "yellow"
            : (q.tool as PlantKind),
        vary = 1 + (r(7) * 0.9 - 0.45 + (r(2) - 0.5) * 0.5) * s.sizeVariation;
      out.push({
        id: 1e6 + id,
        kind,
        x,
        z,
        size: (foliage ? s.foliageSize : s.height * (kind === "yellow" ? 0.7 : 1)) * vary,
        yaw: r(3) * Math.PI * 2,
        tilt: (r(4) - 0.5) * 0.28,
        tint: 0.94 + r(5) * 0.1,
      });
    }
    return out;
  }
}
const planting = new Planting();
/** 这串笔画种下的东西 */
export const planted = (strokes: string) => {
  planting.follow(strokes);
  return planting;
};
