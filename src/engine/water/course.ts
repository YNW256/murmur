import { dice } from "../kit/clay";
import { PLOT } from "../plot";
import { valueNoise } from "../random";
import type { Seam, Site, World } from "../things/types";
import { mix, reaches, trail, type XZ } from "./reach";

/** 接出去的那段，隔多远一个点，米 */
export const STRIDE = 0.16;
/**
 * 铺成草坡以后，画到地块边上的溪水接着往外流一段：先顺着原来的方向，再挑低的地方弯过去，越流越细，没进石头和高草里。
 * 存下来的笔画不变，只是摆的时候接出去；两头都没碰到边的，不管它。
 */
const STEP = STRIDE,
  /** 一头接多长，米 */ LONG = [11, 14],
  /** 画出地块这么远还算“碰到边”；再远就是在草坡上画的，原样照画 */ PAST = 0.75;

export type Arm = {
  /** 从笔迹那一头接着往外走，每隔 STEP 一个点；r 是那里多宽，low 是水边的草矮几成 */
  line: { x: number; z: number; r: number; low: number }[];
  /** 流过去，还是从那边流过来 */ down: boolean;
};
export type Course = {
  /** 地块上的这一段，和小块时一模一样，两头各伸出边沿一点 */ line: XZ[];
  head?: Arm;
  tail?: Arm;
};
/** 离地块的四条直边还有多远，往里为正；和最近那条边朝外的方向 */
export const plotEdge = (x: number, z: number) => {
  const a = PLOT.width / 2 - Math.abs(x),
    b = PLOT.depth / 2 - Math.abs(z);
  return a < b ? { d: a, nx: Math.sign(x), nz: 0 } : { d: b, nx: 0, nz: Math.sign(z) };
};
/** 笔迹上隔多远取一个点 */
export const gapOf = (r: number) => Math.min(0.08, r * 0.3);
/** 离起笔 far 米的地方有多宽 */
export const widthAt = (far: number, r: number, vary: number, seed: number) =>
  r * (1 + vary * (valueNoise(far * 2.1, 0.5, seed + 5) - 0.5) * 1.5);

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** 从 a 出发走一条：lean 是整条往旁边偏多少 */
const wander = (
  a: XZ,
  first: number,
  base: number,
  r: number,
  seed: number,
  down: boolean,
  lean: number,
  world: World,
): Arm => {
  const luck = dice(seed * 41 + 7),
    long = luck.of(LONG[0], LONG[1]),
    n = Math.round(long / STEP),
    wave = luck.of(5.5, 7.5),
    phase = luck() * 6.28,
    amp = luck.of(0.3, 0.45),
    line: Arm["line"] = [];
  let [x, z] = a,
    way = first;
  for (let i = 1; i <= n; i++) {
    const s = i * STEP,
      aim = base + lean + amp * Math.sin((s / wave) * 6.28 + phase) * Math.min(1, s / 1.5),
      here = world.height(x, z);
    /* 一步最多拐这么多，再急就成了折线。几个方向里挑：偏离得少，又往低处（来水的那头往高处）去的 */
    let best = 0,
      least = Infinity;
    for (let k = -3; k <= 3; k++) {
      const turn = k * 0.032,
        q = way + turn,
        rise = (world.height(x + Math.cos(q) * 1.5, z + Math.sin(q) * 1.5) - here) * (down ? 1 : -1),
        cost = turnTo(q, aim) ** 2 + rise * 2.6 + Math.abs(turn) * 0.2;
      if (cost < least) {
        least = cost;
        best = turn;
      }
    }
    way += best;
    x += Math.cos(way) * STEP;
    z += Math.sin(way) * STEP;
    if (world.edge && world.edge(x, z) < 3) break;
    line.push({ x, z, r, low: 0.74 });
  }
  /* 后一半越流越细，最后没进草里：草也不再矮下去 */
  line.forEach((p, i) => {
    const t = Math.max(0, (i / line.length - 0.5) / 0.5);
    p.r = Math.max(0.05, r * mix(1, 0.26, t ** 1.3));
    p.low = 0.74 * (1 - t) ** 0.7;
  });
  return { line, down };
};

const known = new WeakMap<World, Map<string, Course | undefined>>();
/** 这一笔在草坡上怎么流。busy 是草坡上摆着的大件，要绕开 */
export const courseOf = (site: Site, world: World, busy: { x: number; z: number; r: number }[] = []) => {
  const { plot } = world;
  if (!plot?.edge || site.points.length < 2) return undefined;
  let mine = known.get(world);
  if (!mine) known.set(world, (mine = new Map()));
  const key = JSON.stringify([site.points, site.r, site.seed, busy, site.around?.key]);
  if (mine.has(key)) return mine.get(key);
  if (mine.size > 60) mine.clear();
  const made = plan(site, world, plot, busy);
  mine.set(key, made);
  return made;
};
const plan = (
  { points, r, seed, around }: Site,
  world: World,
  plot: World,
  busy: { x: number; z: number; r: number }[],
): Course | undefined => {
  const smooth = trail(points, gapOf(r)),
    drawn = around ? around.bend(smooth) : smooth;
  if (drawn.some(([x, z]) => plotEdge(x, z).d < -PAST)) return undefined;
  const runs = reaches(drawn, r, plot),
    last = runs.length - 1,
    head = runs[0]?.head,
    tail = runs[last]?.tail;
  if (!head && !tail) return undefined;
  /* 中途出去又回来的：在草坡上不用断开，照着画的连起来 */
  let line = runs[0].line;
  if (last > 0) {
    const near = (p: XZ) =>
      drawn.reduce(
        (b, q, i) => {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          return d < b[0] ? [d, i] : b;
        },
        [9, 0],
      )[1];
    const a = runs[0].line,
      b = runs[last].line;
    line = [...a, ...drawn.slice(near(a[a.length - 1]) + 1, near(b[0])), ...b];
  }
  const end = (at: "head" | "tail") => {
      const l = at === "tail" ? line : [...line].reverse(),
        n = l.length,
        a = l[n - 1],
        near = l[Math.max(0, n - 4)],
        /* 画的时候朝哪走：看边沿以里半米那一段 */
        rim = l.findIndex(([x, z]) => plotEdge(x, z).d < 0.05),
        q = l[Math.max(1, rim < 0 ? n - 1 : rim)],
        p = l[Math.max(0, (rim < 0 ? n - 1 : rim) - Math.round(0.6 / gapOf(r)))],
        e = plotEdge(a[0], a[1]),
        d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return {
        a,
        first: Math.atan2(a[1] - near[1], a[0] - near[0]),
        base: Math.atan2((q[1] - p[1]) / d + e.nz * 0.5, (q[0] - p[0]) / d + e.nx * 0.5),
      };
    },
    ends = { head: head ? end("head") : undefined, tail: tail ? end("tail") : undefined },
    /* 两头都接出去的，哪头外面地势低就往哪头流；只有一头的，朝那一头流 */
    far = (e: ReturnType<typeof end>) =>
      [3, 5, 7].reduce(
        (s, k) => s + world.height(e.a[0] + Math.cos(e.base) * k, e.a[1] + Math.sin(e.base) * k),
        0,
      ),
    toTail = ends.head && ends.tail ? far(ends.tail) <= far(ends.head) : !!ends.tail,
    arm = (e: ReturnType<typeof end> | undefined, down: boolean, salt: number) => {
      if (!e) return undefined;
      let arm: Arm | undefined;
      /* 路上有人摆了房子：换个方向绕过去。都绕不开就在它跟前收住 */
      const clash = (q: Arm) =>
        q.line.findIndex((p) => busy.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + p.r + 0.3));
      for (const lean of [0, 0.45, -0.45, 0.9, -0.9]) {
        const q = wander(e.a, e.first, e.base, r, seed + salt, down, lean, world);
        arm ??= q;
        if (clash(q) >= 0) continue;
        arm = q;
        break;
      }
      const stop = clash(arm!);
      if (stop >= 0) {
        const n = Math.max(0, stop - 2);
        arm!.line.length = n;
        arm!.line.forEach((p, i) => {
          const t = Math.max(0, (i / n - 0.5) / 0.5);
          p.r = Math.max(0.05, r * mix(1, 0.26, t ** 1.3));
          p.low = 0.74 * (1 - t) ** 0.7;
        });
      }
      return arm!.line.length > 6 ? arm : undefined;
    };
  return { line, head: arm(ends.head, !toTail, 3), tail: arm(ends.tail, toTail, 8) };
};
/** 从里往外走，最后一次出地块是在哪，缝就开在那条边上 */
export const seamOn = (l: { x: number; z: number; r: number }[]): { seam: Seam; at: number } | undefined => {
  let at = l.length;
  while (at > 0 && plotEdge(l[at - 1].x, l[at - 1].z).d < 0) at--;
  if (!at || at === l.length) return undefined;
  const { nx, nz } = plotEdge(l[at].x, l[at].z),
    a = l[at - 1],
    b = l[at],
    side = nx ? (PLOT.width / 2) * nx : (PLOT.depth / 2) * nz,
    t = nx ? (side - a.x) / (b.x - a.x || 1) : (side - a.z) / (b.z - a.z || 1);
  return {
    seam: { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), nx, nz, r: b.r * 1.8 + 0.4 },
    at,
  };
};
