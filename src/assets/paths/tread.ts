import * as T from "three";
import { lump, smooth, type Dice } from "../../engine/kit/clay";
import { valueNoise } from "../../engine/random";
import type { Lot } from "../../engine/things/lot";
import type { Piece, Put, Site, World } from "../../engine/things/types";
import type { Bar } from "./court";
import { ring } from "../stones/rock";
import { luckOf, type Track } from "../../engine/things/track";

/**
 * 画在路面上的：车辙、踩深踩浅的一片片、砂砾。没有厚度，也不算光，只把底下的地调深调浅一点
 * （material/road-paint.ts）。一截路画成一张，前面画好的不动，路变长只多一张
 */
type P = [number, number];
type RGB = [number, number, number];
/** 一张管多长的路，米 */
const LONG = 0.5,
  STEP = 0.05,
  RUT: RGB = [0.83, 0.795, 0.765],
  /** 车轮压出来的小棱，在印子外沿 */ RIDGE: RGB = [1.035, 1.042, 1.05],
  /** 路上的土：赭一点、深一点 */ EARTH: RGB = [0.955, 0.88, 0.8],
  /** 壤土：再深一点、灰一点 */ LOAM: RGB = [0.87, 0.828, 0.782],
  /** 缝里潮，长了一层苔 */ MOSS: RGB = [0.74, 0.88, 0.56],
  /** 缝里潮，没有苔 */ WET: RGB = [0.8, 0.76, 0.72],
  /** 踩深踩浅的三档 */ DEEP: RGB = [0.95, 0.935, 0.92],
  DEEPER: RGB = [0.91, 0.885, 0.865],
  PALE: RGB = [1.055, 1.07, 1.085];
/** 一颗河滩石的轮廓：a、b 是两个半径，一头大一头小 */
export const egg = (n: number, a: number, b: number, r: Dice, rough = 0.12): P[] => {
  const fat = r.of(0.05, 0.22) * (r() < 0.5 ? -1 : 1);
  return ring(n, a, b, rough, r).map(([x, z]): P => [x, z * (1 + (fat * x) / a)]);
};
/** 石子脚边的暗 */
const FOOT = new T.Color(0.76, 0.69, 0.62);
/** 不深也不浅 */
const NONE = new T.Color(1, 1, 1);
const toward = (c: RGB, k: number) => new T.Color(...(c.map((v) => 1 + (v - 1) * k) as RGB));

export type Tread = {
  /** 半宽，米 */ half: number;
  /** 路头是齐的（砖、木板），不是半圆的 */ square?: boolean;
  /** 土是哪一种：赭色的沙土（石板路），还是深一点、灰一点的壤土 */ earth?: "sand" | "loam";
  /** 土比外头深一档、暖一档：路和草、石头和土才一眼分得开。0 是不变 */ soil?: number;
  /** 车辙多明显，0 就没有 */ ruts?: number;
  /** 踩深踩浅的有多少，0 到 1 */ worn?: number;
  /** 砖缝里那样的潮土：深褐色，发一点绿，0 到 1 */ moss?: number;
  /** 砂砾多密，0 到 1 */ grit?: number;
  /** 砂砾撒得满的地方有多满，1 是平常 */ much?: number;
  /** 一颗砂砾多大，米 */ grain?: number;
  /** 拇指大的浅石子，一窝一窝的，隔远了也看得见，0 到 1 */ chips?: number;
};
/** 一张颜料上的一片：绕一圈的点，乘上几。tiny 是远了看不见、可以不画的 */
export type Patch = {
  o: P[];
  ink: T.Color;
  tiny?: boolean;
  /** 每个点各有各的颜色，写了就不看 ink */ inks?: T.Color[];
  /** 铺满整条路的底色，见 Rung.base */ base?: boolean;
};
export type Rung = {
  a: P;
  b: P;
  ink: T.Color;
  /** 两边各留几成宽过渡，0 是平涂 */ soft?: number;
  /** 一笔：a 那边是利的，往 b 那边化掉 */ fade?: boolean;
  /** 远了看不见，可以不画 */ tiny?: boolean;
  /** 石头脚边的暗：朝石头外面的方向，只画背着太阳的那半边，见 material/road-paint.ts */ way?: P;
  /** 铺满整条路的底色 */ base?: boolean;
};
/** 绕着 (x, z) 的一圈，长的一头顺着 (dx, dz) */
const spot = (p: { x: number; z: number; dx: number; dz: number }, ringed: P[], ink: T.Color): Patch => ({
  o: ringed.map(([u, w]): P => [p.x + u * p.dx - w * p.dz, p.z + u * p.dz + w * p.dx]),
  ink,
});
/**
 * 一颗颗砂砾。大多浅浅的，两三成米白；大小差得开，一窝一窝的，有的地方干干净净。
 * at 返回第 i 颗想落在哪，落不下就不返回
 */
export const grits = (
  many: number,
  o: { grit: number; grain: number; seed: number; no: number },
  at: (r: Dice, room: number) => { x: number; z: number } | undefined,
  /** 已经画了的，不往它们身上叠 */ done: { x: number; z: number; r: number }[] = [],
): { patches: Patch[]; lines: Rung[][] } => {
  const out = { patches: [] as Patch[], lines: [] as Rung[][] };
  for (let i = 0; i < many; i++) {
    const r = luckOf(o.seed + 145, o.no, i),
      a = o.grain * (0.4 + 1.7 * r() ** 3),
      p = at(r, a);
    if (!p) continue;
    const much = valueNoise(p.x * 2.6 + 3, p.z * 2.6 + 9, o.seed + 41);
    if (r() > o.grit * smooth(0.74 - o.grit * 0.7, 0.98 - o.grit * 0.6, much)) continue;
    /* 颜料叠颜料会透出底下那颗，所以不许挨着 */
    if (done.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.r + a) * 1.3)) continue;
    done.push({ ...p, r: a });
    /* 颜色是跟土比的：土偏赭，石子要把绿和蓝补回来，才是石头不是亮片。米白的把路提亮 */
    const luck = r(),
      l = r.of(0.95, 1.04),
      [x, y, z] =
        luck < 0.34
          ? [1.17, 1.33, 1.64]
          : luck < 0.66
            ? [1.02, 1.13, 1.34]
            : luck < 0.88
              ? [1.07, 1.1, 1.16]
              : [0.84, 0.87, 0.93],
      turn = r() * 3.14,
      way = { ...p, dx: Math.cos(turn), dz: Math.sin(turn) },
      stone = spot(
        way,
        egg(a > o.grain ? 7 : 5, a * r.of(1, 1.4), a * r.of(0.66, 0.95), r),
        new T.Color(x * l, y * l, z * l),
      );
    out.patches.push({ ...stone, tiny: a < o.grain * 0.9 });
    /* 脚边的暗，只露在背着太阳的那一侧。太小的就不画了 */
    if (a < o.grain * 0.95) continue;
    const ring = stone.o.map((q): Rung => {
      const d = Math.hypot(q[0] - p.x, q[1] - p.z) || 1,
        out: P = [(q[0] - p.x) / d, (q[1] - p.z) / d],
        w = 0.0015 + a * 0.4;
      return { a: q, b: [q[0] + out[0] * w, q[1] + out[1] * w], ink: FOOT, soft: 0, way: out, tiny: true };
    });
    out.lines.push([...ring, ring[0]]);
  }
  return out;
};
/** 一块石头四周的土：外头的轮廓放大 k 倍，全染成路上那种壤土。只落在露着的土上，所以大一点没关系 */
export const earthed = (outline: P[], k: number): Patch => {
  const n = outline.length,
    [x, z] = outline.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
  return {
    o: outline.map((p): P => [x + (p[0] - x) * k, z + (p[1] - z) * k]),
    ink: toward(LOAM, 1),
    base: true,
  };
};
/** 画的是不是同一张：让开水、让开别的路以后，少了几片、挪了几片都认得出 */
const sumOf = (patches: Patch[], lines: Rung[][]) => {
  let h = patches.length;
  const add = ([x, z]: P, fine = 500) =>
    (h = (Math.imul(h, 31) + Math.round(x * fine) * 7 + Math.round(z * fine)) | 0);
  for (const p of patches) {
    add(p.o[0]);
    /* 一格一格铺的土，靠边的几格只有颜色不一样 */
    for (const c of p.inks ?? []) add([c.r, c.b], 200);
  }
  for (const l of lines) for (const q of l) add(q.a, q.base ? 90 : 160);
  return h;
};
/** 把画好的几片并成一张网格。mid 是这一张的正中，high 是地面比正中高多少 */
export const sheet = (
  key: string,
  mid: { x: number; z: number },
  patches: Patch[],
  lines: Rung[][] = [],
  high: (x: number, z: number) => number = () => 0,
): Piece => ({
  key: `tread|${key}|${sumOf(patches, lines)}`,
  paint: true,
  alone: true,
  make(detail) {
    const l = lump(),
      put = ([x, z]: P, ink: T.Color, way?: P, base?: boolean) =>
        l.solid.put(
          {
            p: [x - mid.x, high(x, z) + 0.002, z - mid.z],
            n: way ? [way[0], 0, way[1]] : [0, base ? -1 : 1, 0],
            ink,
            skin: [0, 0],
          },
          "laid",
        );
    for (const { o, ink, tiny, inks, base } of patches) {
      if (tiny && detail) continue;
      const area = o.reduce((s, p, i) => {
          const q = o[(i + 1) % o.length];
          return s + p[0] * q[1] - q[0] * p[1];
        }, 0),
        ids = o.map((p, i) => put(p, inks?.[i] ?? ink, undefined, base));
      if (area > 0) ids.reverse();
      for (let i = 1; i + 1 < ids.length; i++) l.solid.tri(ids[0], ids[i], ids[i + 1]);
    }
    for (const line of lines) {
      if (line[0].tiny && detail) continue;
      let last: number[] | undefined;
      for (const [nth, { a, b, ink, soft = 0.22, way, fade, base }] of line.entries()) {
        /* 远了隔几个点取一个 */
        if (
          detail &&
          nth &&
          nth < line.length - 1 &&
          nth % (soft === 0 ? detail * 2 : fade ? detail * 2 - 1 : 1)
        )
          continue;
        const across = fade ? [0, 1] : soft ? [0, soft, 1 - soft, 1] : [0, 1],
          now = across.map((k) =>
            put(
              [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k],
              (fade ? k === 1 : soft && !(k % 1)) ? NONE : ink,
              way,
              base,
            ),
          );
        if (last)
          for (let i = 0; i + 1 < across.length; i++) l.solid.quad(last[i], last[i + 1], now[i + 1], now[i]);
        last = now;
      }
    }
    return l;
  },
});

/** 顺着路画。零件从第 from 号编起 */
export const tread = (
  t: Track,
  site: Site,
  world: World,
  from: number,
  o: Tread,
): { puts: Put[]; own: Piece[] } => {
  const { half } = o,
    /** 两头多出去多长 */ cap = o.square ? 0.07 : half * 1.2,
    more = 1 + (2 * cap) / LONG,
    { seed } = site,
    out: { puts: Put[]; own: Piece[] } = { puts: [], own: [] },
    ok = (x: number, z: number, r: number) =>
      world.inside(x, z) && (world.edge?.(x, z) ?? 9) > r + 0.02 && (!site.keep || site.keep(x, z) > r);
  /** 这一点在不在露着的土上：中间一直到边，两头是半个圆 */
  const inside = (s: number, q: number) => {
    const over = Math.max(0, -s, s - t.length);
    return over <= 0 || (!o.square && Math.hypot(over, q) < half * 0.94);
  };
  for (let j = 0; j * LONG < t.length; j++) {
    const s0 = j * LONG,
      s1 = Math.min(t.length, s0 + LONG),
      patches: Patch[] = [],
      strips: Rung[][] = [],
      last = t.length - s1 < 0.04,
      /** 归这一张管的：头一张、末一张连两头的半圆一起管 */
      mine = (s: number, q: number) => (!j || s >= s0) && (last || s <= s1) && inside(s, q);
    if (s1 - s0 < 0.04) break;
    if (o.soil) {
      const strip: Rung[] = [],
        /* 露着的土在两头还要多出半个圆，土色跟着铺到头，不然齐刷刷断掉，剩一截浅沙 */
        [a0, a1] = [j ? s0 : -cap, last ? t.length + cap : s1],
        many = Math.max(1, Math.round((a1 - a0) / (STEP * 2)));
      for (let i = 0; i <= many; i++) {
        const s = a0 + ((a1 - a0) * i) / many,
          over = Math.max(0, -s, s - t.length),
          wide = half * 1.3 * (o.square ? 1 : Math.sqrt(Math.max(0, 1 - (over / cap) ** 2))),
          [a, b] = [t.at(s, -wide), t.at(s, wide)],
          /* 有的地方踩得实，深一点 */
          k = o.soil * (0.8 + 0.4 * valueNoise(s * 1.7, seed * 0.51, 13)),
          ink = toward(o.earth === "loam" ? LOAM : EARTH, k);
        /* 砖缝：多半是潮土的颜色，隔一段才长着苔 */
        if (o.moss)
          ink
            .multiply(toward(WET, 1))
            .multiply(toward(MOSS, 0.35 * o.moss * smooth(0.55, 0.85, valueNoise(s * 3.4, seed * 0.77, 17))));
        strip.push({ a: [a.x, a.z], b: [b.x, b.z], ink, soft: 0.08, base: true });
      }
      strips.push(strip);
    }
    /* 缝里的苔：一小片一小片的，几处连成堆，别处还是土 */
    for (let i = 0; i < Math.round(34 * (o.moss ?? 0) * Math.min(1.4, half / 0.3)); i++) {
      const r = luckOf(seed + 149, j, i),
        p = t.at(s0 + r() * LONG, r.of(-1, 1) * half),
        a = r.of(0.02, 0.05);
      if (valueNoise(p.x * 4.1 + 3, p.z * 4.1 + 8, seed + 67) > 0.55 && ok(p.x, p.z, 0.01))
        patches.push(spot(p, egg(9, a * 1.5, a, r, 0.2), toward(MOSS, r.of(0.5, 0.9))));
    }
    /*
     * 踩深踩浅：顺着路走的一笔一笔，两三档深浅，一边利、一边化进土里。一簇一簇的，不是满地均匀
     */
    for (let i = 0; i < Math.round(56 * more * (o.worn ?? 0) * Math.min(1.4, half / 0.3)); i++) {
      const r = luckOf(seed + 141, j, i),
        s = s0 - cap + r() * LONG * more,
        q = r.of(-0.95, 0.95) * half,
        p = t.at(s, q),
        long = 0.03 + 0.09 * r() ** 1.5,
        w = long * r.of(0.3, 0.55) * (r() < 0.5 ? -1 : 1),
        luck = r(),
        tilt = r.of(-0.35, 0.35),
        ink = toward(luck < 0.4 ? DEEP : luck < 0.66 ? DEEPER : PALE, r.of(0.6, 1));
      if (!mine(s, q) || valueNoise(p.x * 3.7 + 11, p.z * 3.7 + 5, seed + 61) < 0.32 || !ok(p.x, p.z, 0.02))
        continue;
      const strip: Rung[] = [];
      for (let k = 0; k <= 4; k++) {
        const u = k / 4,
          /* 两头都是圆的：起头鼓得快，收笔慢 */
          fat = w * Math.max(0.02, Math.sqrt(Math.max(0, 1 - (1 - 2 * u ** 0.85) ** 2))),
          at = s + (u - 0.5) * long,
          off = q + tilt * (u - 0.5) * long;
        if (!inside(at, off)) continue;
        const [a, b] = [t.at(at, off - fat * 0.5), t.at(at, off + fat * 0.5)];
        strip.push({ a: [a.x, a.z], b: [b.x, b.z], ink, fade: true, tiny: long < 0.07 });
      }
      strips.push(strip);
    }
    /*
     * 车轮印：两道宽宽的，用笔一下一下刷出来的。每一笔从窄到宽再收住，所以边上是一截一截的，不是喷出来的；
     * 刷两遍，里头一遍窄一点深一点。外沿断断续续有一道压出来的小棱
     */
    if (o.ruts)
      for (const side of [-1, 1])
        for (const layer of [0, 1, 2]) {
          let strip: Rung[] = [];
          for (let i = Math.round(s0 / STEP); i * STEP <= s1 + 1e-6; i++) {
            const s = i * STEP,
              much = valueNoise(s * 1.1 + side * 7.3, seed * 0.37, 5),
              ends = smooth(0, 0.35, s) * smooth(0, 0.22, t.length - s),
              q = side * half * 0.44 + (valueNoise(s * 1.3, side + 3, seed + 9) - 0.5) * half * 0.14,
              on = t.at(s, q),
              /* 急弯里侧、自己绕回来的地方会挤到一起，那里淡掉 */
              [p0, p1] = [t.at(s - 0.06, q), t.at(s + 0.06, q)],
              apart =
                smooth(0.6, 0.95, t.away(on.x, on.z).d / Math.abs(q)) *
                smooth(0.45, 0.85, Math.hypot(p1.x - p0.x, p1.z - p0.z) / 0.12),
              k = ends * apart * o.ruts * (0.55 + 0.6 * smooth(0.2, 0.7, much)),
              /** 这一边的一笔走到几成。每一笔长短不一样 */
              stroke = (edge: number) => {
                const long = 0.13 + 0.05 * edge,
                  n = Math.floor(s / long + layer * 0.53),
                  l = luckOf(seed + 143, n, layer * 4 + edge * 2 + side + 1),
                  u = s / long + layer * 0.53 - n;
                return 0.7 + l.of(0, 0.62) * (u < 0.25 ? u * 4 : 1 - 0.35 * (u - 0.25));
              },
              w = half * 0.165 * [1, 0.62, 1][layer];
            if (
              k < 0.05 ||
              !ok(on.x, on.z, w) ||
              (layer === 2 && valueNoise(s * 3.1 + side * 5, seed * 0.7, 23) < 0.62)
            ) {
              strips.push(strip);
              strip = [];
              continue;
            }
            const [e0, e1] = [w * stroke(0), w * stroke(1)],
              [a, b] =
                layer < 2
                  ? [t.at(s, q - e0), t.at(s, q + e1)]
                  : side < 0
                    ? [t.at(s, q - w * 1.36), t.at(s, q - w * 1.2)]
                    : [t.at(s, q + w * 1.2), t.at(s, q + w * 1.36)];
            strip.push({
              a: [a.x, a.z],
              b: [b.x, b.z],
              ink: layer < 2 ? toward(RUT, k * 0.62) : toward(RIDGE, k),
              soft: layer < 2 ? 0.03 : 0.3,
            });
          }
          strips.push(strip);
        }
    const laid: { x: number; z: number; r: number }[] = [];
    for (const [grit, grain, much] of [
      [o.chips ?? 0, 0.0165, 1.5],
      [o.grit ?? 0, o.grain ?? 0.011, o.much ?? 1],
    ]) {
      if (!grit) continue;
      const l = grits(
        Math.min(720, Math.round((more * LONG * half * 2 * 0.016 * much) / (grain * grain))),
        { grit, grain, seed, no: j },
        (r, room) => {
          const s = s0 - cap + r() * LONG * more,
            q = r.of(-0.94, 0.94) * half,
            p = t.at(s, q);
          return mine(s, q) && ok(p.x, p.z, room) ? p : undefined;
        },
        laid,
      );
      patches.push(...l.patches);
      strips.push(...l.lines);
    }
    const lines = strips.filter((l) => l.length > 1);
    if (!patches.length && !lines.length) continue;
    /* 高低照着地面走，坡上才贴得住 */
    const mid = t.at((s0 + s1) / 2),
      home = world.height(mid.x, mid.z),
      known = [s0, (s0 + s1) / 2, s1]
        .map((s) => t.at(s))
        .map((p) => [p.x, p.z, world.height(p.x, p.z)].map((v) => Math.round(v * 200)).join())
        .join(" ");
    out.own.push(
      sheet(
        `${seed}|${j}|${JSON.stringify([half, o.earth, o.soil, o.ruts, o.worn, o.moss, o.grit, o.grain, o.much, o.chips])}|${known}`,
        mid,
        patches,
        lines,
        (x, z) => world.height(x, z) - home,
      ),
    );
    out.puts.push({ piece: from + out.own.length - 1, m: new T.Matrix4().makeTranslation(mid.x, 0, mid.z) });
  }
  return out;
};

/** 铺成一整片的（见 court.ts），石头缝里的土也是同一种：一格一张，靠边化掉。零件从第 from 号编起 */
export const carpet = (
  lot: Lot,
  seed: number,
  from: number,
  o: {
    earth?: "sand" | "loam";
    moss?: number;
    /** 每块石头脚边的暗（slab.ts 的 damp），石头在哪就归哪一张 */ feet?: {
      x: number;
      z: number;
      lines: Rung[][];
    }[];
  },
  bar?: Bar,
): { puts: Put[]; own: Piece[] } => {
  const out: { puts: Put[]; own: Piece[] } = { puts: [], own: [] },
    CELL = 0.72,
    HOP = CELL / 5,
    [x0, z0, x1, z1] = lot.box,
    /* 伸到圈外的点收回到边上 */
    back = ([x, z]: P): P => {
      const d = lot.deep(x, z) + 0.02;
      if (d >= 0) return [x, z];
      const [u, v] = [
          lot.deep(x + 0.01, z) - lot.deep(x - 0.01, z),
          lot.deep(x, z + 0.01) - lot.deep(x, z - 0.01),
        ],
        long = Math.hypot(u, v) || 1;
      return [x - (u / long) * d, z - (v / long) * d];
    },
    ink = (x: number, z: number) => {
      const deep = Math.min(lot.deep(x, z), bar ? bar(x, z) : 9),
        k = smooth(-0.03, 0.05, deep) * (0.8 + 0.4 * valueNoise(x * 1.9, z * 1.9, seed + 13)),
        c = toward(o.earth === "loam" ? LOAM : EARTH, k);
      return o.moss && k > 0
        ? c
            .multiply(toward(WET, Math.min(1, k)))
            .multiply(
              toward(
                MOSS,
                Math.min(1, k) * o.moss * smooth(0.5, 0.78, valueNoise(x * 3.4, z * 3.4, seed + 17)),
              ),
            )
        : c;
    };
  for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++)
    for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) {
      const mid = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL },
        patches: Patch[] = [];
      for (let a = 0; a < 5; a++)
        for (let b = 0; b < 5; b++) {
          const [x, z] = [i * CELL + a * HOP, j * CELL + b * HOP],
            quad: P[] = [
              [x, z],
              [x + HOP, z],
              [x + HOP, z + HOP],
              [x, z + HOP],
            ],
            inks = quad.map((p) => ink(p[0], p[1]));
          if (inks.some((c) => c.r + c.g + c.b < 2.995))
            patches.push({ o: quad.map(back), ink: NONE, inks, base: true });
        }
      if (!patches.length) continue;
      const lines = (o.feet ?? []).flatMap((f) =>
        Math.floor(f.x / CELL) === i && Math.floor(f.z / CELL) === j ? f.lines : [],
      );
      out.own.push(
        sheet(
          `carpet|${seed}|${i}|${j}|${o.earth}|${o.moss}|${bar ? bar(mid.x, mid.z).toFixed(3) : ""}`,
          mid,
          patches,
          lines,
        ),
      );
      out.puts.push({
        piece: from + out.own.length - 1,
        m: new T.Matrix4().makeTranslation(mid.x, 0, mid.z),
        lie: true,
      });
    }
  return out;
};
