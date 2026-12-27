import * as T from "three";
import { blend, dice, ink, lump, smooth, type Dice, type Solid } from "../../engine/kit/clay";
import { STONE, type StoneInk } from "../../engine/kit/stone";
import { valueNoise } from "../../engine/random";
import type { Detail, Knob, Piece } from "../../engine/things/types";
import { ring } from "../stones/rock";
import { clip, measure } from "./cells";
import { earthed, sheet, type Rung } from "./tread";

/**
 * 在土里躺了很多年的石头。看着像刚放上去，是因为每块一样高、一样平，四周露着一整圈干净的侧面。所以这里先不画石头，
 * 先问土：每块石头各自往一边歪一点（一到四度，大的歪得少），土跟着起伏，低的那头土堆上来、高的那头被水冲走。
 * 土高过石头边的地方，石头就到那里为止；没高过的露出一截侧面，越往下越和土一个颜色。
 * “年头”是 0 就是刚铺好：全平、全露着；1 是埋了很久。
 */
type P = [number, number];
/** 土是哪一种：沙土、壤土、砖缝里的潮土，turf 是草地里的（四周是草，路面颜料不管）。写进网格，着色器才知道露出来的那截该染成什么色。见 material/things.ts 的 sunk */
export type Soil = "sand" | "loam" | "seam" | "turf";
/** 每种路共用的滑块 */
export const YEARS: Knob = {
  t: "num",
  key: "years",
  late: true,
  name: "年头",
  min: 0,
  max: 1,
  step: 0.05,
  at: 0.6,
  d: 2,
  roam: [0.45, 0.85],
};
export type Bedded = {
  /** 石面在 (x, z) 有多高 */ top(x: number, z: number): number;
  /** 土在 (x, z) 有多高 */ soil(x: number, z: number): number;
  /** 削下去的几个斜面，坐标是石头自己的 */ cuts: Cut[];
  /** 顶面往哪边歪、多陡 */ fall: P;
};
const round = (l: P[]) =>
  l.reduce((s, p, i) => {
    const q = l[(i + 1) % l.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) > 0
    ? l.slice().reverse()
    : l;
/** 一圈轮廓上隔一两厘米取一个点 */
const walk = (o: P[], hop = 0.02): P[] =>
  o.flatMap((p, i) => {
    const q = o[(i + 1) % o.length],
      n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / hop));
    return Array.from({ length: n }, (_, k): P => [
      p[0] + ((q[0] - p[0]) * k) / n,
      p[1] + ((q[1] - p[1]) * k) / n,
    ]);
  });
/** 石头边上削下去的一个斜面：朝哪边、从离中心多远的地方开始、多陡 */
type Cut = { n: P; d: number; s: number };
/**
 * high 是刚铺好时一整圈露多高。埋久了就高低不齐：三成的石头还露着八九成，一半的露一半，剩下的快和地一样平；
 * 大石头至少有一头露着一半，看得出有多厚。show 写了就不抽签，直接照它（路两边那溜大的）
 */
export const bedded = (
  outline: P[],
  o: {
    high: number;
    years: number;
    seed: number;
    show?: number;
    /** 歪得多厉害，1 是石板那样 */ lean?: number;
  },
): Bedded => {
  const r = dice(o.seed * 61 + 7),
    { years, high } = o,
    m = measure(outline),
    wide = Math.sqrt(m.area / 3.14),
    big = wide > 0.085,
    aged = smooth(0, 0.45, years),
    luck = r(),
    part =
      luck < (big ? 0.42 : 0.3) ? r.of(0.8, 0.95) : big || luck < 0.8 ? r.of(0.42, 0.62) : r.of(0.04, 0.2),
    /* 最高的那头露多少。年头越久埋得越深 */
    show = (o.show ?? high * (1 + (part - 1) * aged)) * (1.2 - 0.33 * Math.max(0.6, years)),
    /* 歪几度、往哪边歪：大的三四度，小的再多一点 */
    steep = Math.tan(aged * r.of(2.2, 4.2) * (big ? 1 : 1.5) * (o.lean ?? 1) * 0.0175),
    way = r() * 6.2832,
    up: P = [Math.cos(way), Math.sin(way)],
    lean = (x: number, z: number) => ((x - m.x) * up[0] + (z - m.z) * up[1]) * steep,
    [u, v] = [r() * 40, r() * 40],
    /* 土的起伏：一两个大包，加上低处堆、高处冲 */
    swell = (x: number, z: number) =>
      (valueNoise(x * 8 + u, z * 8 + v, 3) - 0.5) * 0.016 * aged - 0.9 * lean(x, z),
    /* 离石头边还有多远。土只漫到边上一两厘米，再往里就落下去了 */
    inside = (x: number, z: number) =>
      outline.reduce((d, p, i) => {
        const q = outline[(i + 1) % outline.length],
          [dx, dz] = [q[0] - p[0], q[1] - p[1]],
          t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.min(d, Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t));
      }, 9),
    rim = walk(outline),
    leans = rim.map((p) => lean(...p)),
    level = Math.max(...rim.map((p, i) => leans[i] - swell(...p))) - show,
    /*
     * 最低的那头也比地高七八毫米：路面的颜料画到五毫米，再低就被它盖住了。高的那头要真露得出这么多，
     * 不够就整块抬起来，外头那圈土跟着高，石头跟前就是微微拱起来的
     */
    base = Math.max(0.0078 + 0.003 * aged * r() - Math.min(...leans), show + 0.002 - Math.max(...leans)),
    /* 削下去的斜面：露得够高的才有，一两个，多半在高的那头，往下斜十几二十度 */
    cuts: Cut[] =
      show < 0.009
        ? []
        : Array.from({ length: 1 + +(r() < 0.6) }, (_, k) => {
            const a = way + (k ? r.of(1.3, 2.6) * (r() < 0.5 ? -1 : 1) : r.of(-0.8, 0.8)),
              n: P = [Math.cos(a), Math.sin(a)],
              far = Math.max(...rim.map((p) => (p[0] - m.x) * n[0] + (p[1] - m.z) * n[1])),
              w = far * (big ? r.of(0.3, 0.5) : r.of(0.2, 0.4));
            return { n, d: far - w, s: Math.min(r.of(0.32, 0.55), (show * 0.55) / w) };
          }),
    down = (x: number, z: number) =>
      cuts.reduce((h, c) => h + Math.max(0, (x - m.x) * c.n[0] + (z - m.z) * c.n[1] - c.d) * c.s, 0),
    top = (x: number, z: number) => base + lean(x, z) - down(x, z);
  return {
    top,
    /* 埋得再深，土也只比石头高一点点，不会把半块石头都吃掉 */
    soil: (x, z) =>
      Math.min(base + level + swell(x, z), top(x, z) + 0.009) - Math.min(0.03, inside(x, z) * 0.95),
    cuts: cuts.map((c) => ({ ...c, d: c.d + m.x * c.n[0] + m.z * c.n[1] })),
    fall: [-up[0] * steep, -up[1] * steep],
  };
};

/**
 * 老石头的轮廓：有棱角，边和边差得多。角多半只磨掉一点，偶尔有一个掉了一大块；长边中间弯一点。
 * soft 是角磨得多圆
 */
export const angular = (o: P[], r: Dice, soft: number): P[] => {
  const cut = o.flatMap((p, i): P[] => {
      const a = o[(i + o.length - 1) % o.length],
        b = o[(i + 1) % o.length],
        luck = r(),
        [f, g] =
          luck < 0.62
            ? [r.of(0.05, 0.11), r.of(0.05, 0.11)]
            : luck < 0.86
              ? [r.of(0.08, 0.16), r.of(0.16, 0.28)]
              : [r.of(0.28, 0.4), r.of(0.14, 0.26)],
        k = 0.5 + soft;
      return [
        [p[0] + (a[0] - p[0]) * f * k, p[1] + (a[1] - p[1]) * f * k],
        [p[0] + (b[0] - p[0]) * g * k, p[1] + (b[1] - p[1]) * g * k],
      ];
    }),
    size = Math.max(...cut.map((p) => Math.hypot(...p)));
  return cut
    .filter((p, i) => {
      const q = cut[(i + 1) % cut.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > size * 0.08;
    })
    .flatMap((p, i, l): P[] => {
      const q = l[(i + 1) % l.length],
        [dx, dz] = [q[0] - p[0], q[1] - p[1]],
        d = Math.hypot(dx, dz);
      if (d < 0.09) return [p];
      const t = r.of(0.3, 0.7),
        off = r.of(-0.006, 0.0035) / d;
      return [p, [p[0] + dx * t + dz * off, p[1] + dz * t - dx * off]];
    });
};

export type Sunk = {
  outline: P[];
  bed: Bedded;
  years: number;
  ink: StoneInk;
  soil: Soil;
  seed: number;
  detail: Detail;
  /** 颜色有几成是自己的，剩下的往平常的灰石头靠。砖是 1 */ own?: number;
  /** 偏浅几成、偏暖几成，-1 到 1 */ lit?: number;
  warm?: number;
};
const WORN = 0.5,
  /** 写进网格的号，着色器照着认 */ KIND: Record<Soil, number> = { sand: 1, loam: 2, seam: 3, turf: 4 };
const centre = (l: P[]): P => [
  l.reduce((s, p) => s + p[0], 0) / (l.length || 1),
  l.reduce((s, p) => s + p[1], 0) / (l.length || 1),
];
const wideOf = (l: P[]) => Math.sqrt(measure(l).area / 3.14);
/** 远看：去掉几乎不拐弯的角 */
const plainer = (o: P[]): P[] => {
  const least = measure(o).area * 0.016,
    l = o.filter((p, i) => {
      const [a, b] = [o[(i + o.length - 1) % o.length], o[(i + 1) % o.length]];
      return i % 2 || Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / 2 > least;
    });
  return l.length > 4 ? l : o;
};
/** 顶上的一片：一圈点、朝哪、什么颜色、中间的点 */
type Face = { poly: P[]; nor: T.Vector3; c: T.Color; hub: P };
export const sunk = (into: Solid, o: Sunk) => {
  const r = dice(o.seed * 41 + 3),
    { bed, years } = o,
    far = o.detail === 2,
    /* 削面的线切到边上的地方也要有点，顶和侧面才接得上 */
    l = (far ? [] : bed.cuts).reduce(
      (q, c) =>
        q.flatMap((a, i): P[] => {
          const b = q[(i + 1) % q.length],
            [sa, sb] = [a, b].map((p) => p[0] * c.n[0] + p[1] * c.n[1] - c.d);
          if (sa * sb >= 0 || Math.abs(sa) < 1e-4 || Math.abs(sb) < 1e-4) return [a];
          const t = sa / (sa - sb);
          return [a, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]];
        }),
      far ? plainer(round(o.outline)) : round(o.outline),
    ),
    n = l.length,
    grey = (c: string, usual: string) => blend(ink(usual), ink(c), o.own ?? 0.65),
    [base, light, shade] = [
      grey(o.ink.base, STONE.base),
      grey(o.ink.light, STONE.light),
      grey(o.ink.shade, STONE.shade),
    ],
    /* 比平常的石头冷一点点：土是暖的，靠冷暖分开 */
    top = blend(base, light, 0.24 + 0.24 * (o.lit ?? 0)).multiply(new T.Color(0.955, 0.96, 0.985)),
    leaning = (c: T.Color, w: number, k = 1) =>
      new T.Color(c.r * (1 + 0.035 * w) * k, c.g * k, c.b * (1 - 0.05 * w) * k),
    out = l.map((_, i): P => {
      const a = l[(i + n - 1) % n],
        b = l[(i + 1) % n],
        [x, z] = [b[1] - a[1], a[0] - b[0]],
        d = Math.hypot(x, z) || 1;
      return [-x / d, -z / d];
    }),
    /* 沿口磨圆了，比面上低一点；圆的那一溜有宽有窄 */
    drop = l.map(() => (0.0015 + years * r.of(0.002, 0.0065)) * [1, 0.3, 0.5][o.detail]),
    brow = l.map((p, i) => bed.top(...p) - drop[i]),
    show = l.map((p, i) => brow[i] - bed.soil(...p)),
    inset = l.map(() => r.of(0.012, 0.026)),
    /* 磨白只在高出来的那一侧，还断断续续 */
    bright = show.map((e) => (e < 0.005 || r() < 0.2 + 0.25 * years ? r.of(-0.4, 0.2) : r.of(0.85, 1.2))),
    kind = KIND[o.soil],
    who = (o.seed * 7) % 900,
    put = (p: P, y: number, nor: T.Vector3, c: T.Color, no: number, glow: number, skin: P = p, open = 1) => {
      into.glow.push(glow, y - bed.soil(...p), kind);
      return into.put(
        { p: [p[0], y, p[1]], n: [nor.x, nor.y, nor.z], ink: c, skin, open },
        "slab",
        no + WORN,
      );
    },
    worn = new T.Color(1.045, 1.04, 1.03);
  /** p 在不在石头边上，在就给出是哪一段 */
  const onRim = (p: P) =>
    l.findIndex((a, i) => {
      const b = l[(i + 1) % n],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(p[0] - b[0], p[1] - b[1]) - d < 2e-5;
    });
  /** 把一片面铺上：绕一圈的点，外圈是石头的边就磨白，往里收一小圈，中间一个点 */
  const face = ({ poly, nor, c, hub }: Face) => {
    const mid = put(hub, bed.top(...hub), nor, c.clone().multiply(worn), who, -0.2),
      ring = poly.map((p) => {
        /* 是不是石头的边。是的话照旧磨圆、低一点 */
        const edge = onRim(p);
        if (edge < 0) return [put(p, bed.top(...p), nor, c, who, -0.3)];
        const tilt = nor
            .clone()
            .add(new T.Vector3(out[edge][0] * 0.5, 0, out[edge][1] * 0.5))
            .normalize(),
          /* 落在一条边的半当中，就取两头的中间：侧面的上沿是直的，差一丝就漏缝 */
          e = (edge + 1) % n,
          t =
            Math.hypot(p[0] - l[edge][0], p[1] - l[edge][1]) /
            (Math.hypot(l[e][0] - l[edge][0], l[e][1] - l[edge][1]) || 1),
          y = brow[edge] + (brow[e] - brow[edge]) * t,
          a = put(p, y, far ? nor : tilt, c, who, far ? -1 : bright[edge]);
        if (far) {
          /* 远看只有中间一个点，土线会被拉得很宽：漫上来的收窄些，大小才和近看一样 */
          const at = into.glow.length - 2;
          if (into.glow[at] < 0) into.glow[at] *= 0.35;
          return [a];
        }
        const d = Math.hypot(p[0] - hub[0], p[1] - hub[1]) || 1,
          k = Math.min(0.5, inset[edge] / d),
          s: P = [p[0] + (hub[0] - p[0]) * k, p[1] + (hub[1] - p[1]) * k];
        return [a, put(s, bed.top(...s), nor, c, who, bright[edge] > 0.5 ? 0.62 : -0.3)];
      });
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length],
        [p, q] = [a[a.length - 1], b[b.length - 1]];
      if (a.length > 1 && b.length > 1) into.quad(a[0], b[0], b[1], a[1]);
      else if (a.length > 1) into.tri(a[0], b[0], a[1]);
      else if (b.length > 1) into.tri(a[0], b[0], b[1]);
      into.tri(mid, p, q);
    });
  };
  /* 削下去的斜面先切出来，和顶面差一档明暗；剩下的是顶面，再分成两三大片 */
  let rest: P[] = l;
  const faces: Face[] = [];
  for (const c of far ? [] : bed.cuts) {
    const slope = clip(rest, -c.n[0], -c.n[1], -c.d),
      left = clip(rest, c.n[0], c.n[1], c.d);
    if (slope.length < 3 || left.length < 3) continue;
    rest = left;
    const k = r.of(-1, 1);
    faces.push({
      poly: slope,
      nor: new T.Vector3(bed.fall[0] + c.n[0] * c.s * 1.3, 1, bed.fall[1] + c.n[1] * c.s * 1.3).normalize(),
      c: leaning(blend(top, k > 0 ? light : shade, k > 0 ? 0.45 : 0.34), k * 0.4, k > 0 ? 1.03 : 0.95),
      hub: centre(slope),
    });
  }
  const hub = centre(rest),
    heart: P = ((to: P, k: number): P => [hub[0] + (to[0] - hub[0]) * k, hub[1] + (to[1] - hub[1]) * k])(
      r.pick(rest),
      r.of(0.05, 0.25),
    ),
    many = far ? 1 : wideOf(rest) > 0.07 ? 3 : 2,
    first = r() * 6.2832;
  if (many < 2) faces.push({ poly: rest, nor: new T.Vector3(0, 1, 0), c: top, hub: heart });
  else
    for (let q = 0; q < many; q++) {
      /* 从偏着的一点往外切：每片夹在两条线中间 */
      const [a, b] = [first + (q / many) * 6.2832, first + ((q + 1) / many) * 6.2832],
        side = q % 2 ? 1 : -1;
      let piece = clip(rest, Math.sin(a), -Math.cos(a), heart[0] * Math.sin(a) - heart[1] * Math.cos(a));
      piece = clip(piece, -Math.sin(b), Math.cos(b), -heart[0] * Math.sin(b) + heart[1] * Math.cos(b));
      if (piece.length < 3) continue;
      faces.push({
        poly: piece,
        nor: new T.Vector3(bed.fall[0] + r.of(-0.05, 0.05), 1, bed.fall[1] + r.of(-0.05, 0.05)).normalize(),
        c: leaning(top, side * r.of(0.1, 0.6) + (o.warm ?? 0) * 0.7, 1 + side * r.of(0.006, 0.022)),
        hub: centre(piece),
      });
    }
  const all = [...l, ...faces.flatMap((f) => f.poly)];
  for (const f of faces) {
    /* 几片在同一条棱上切的点，每一片都要有，不然棱上就漏一道缝，透出底下的土 */
    const poly = round(f.poly).flatMap((p, i, q): P[] => {
        const b = q[(i + 1) % q.length],
          [dx, dz] = [b[0] - p[0], b[1] - p[1]],
          d = Math.hypot(dx, dz) || 1,
          on = all
            .map((e) => [((e[0] - p[0]) * dx + (e[1] - p[1]) * dz) / d, e] as const)
            .filter(
              ([t, e]) =>
                t > 5e-4 && t < d - 5e-4 && Math.abs((e[0] - p[0]) * dz - (e[1] - p[1]) * dx) / d < 5e-5,
            )
            .sort((a, c) => a[0] - c[0]);
        return [p, ...on.filter(([t], k) => !k || t - on[k - 1][0] > 5e-4).map(([, e]) => e)];
      }),
      /*
       * 从边上往里走的那几条线（削面的棱、分片的线）：边上磨低了，里头没有。离边一两厘米放一个点，低下去的只是头上那一小截；
       * 不然整条线都跟着低，成了一道沾土的沟。隔远了边上本来就只低一两毫米，不用
       */
      dense = poly.flatMap((p, i): P[] => {
        const q = poly[(i + 1) % poly.length],
          d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (o.detail || d < 0.012 || onRim([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) >= 0) return [p];
        const t = Math.min(0.35, 0.016 / d),
          on = (k: number): P => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        return [p, ...(onRim(p) < 0 ? [] : [on(t)]), ...(onRim(q) < 0 ? [] : [on(1 - t)])];
      });
    face({ ...f, poly: dense });
  }
  /* 年头久的，十来块里有一块在低的那头长着一小片薄苔。一片就是一片，不沿着边走 */
  if (!far && r() < 0.14 * years) {
    const low = l.reduce((b, _, i) => (show[i] < show[b] ? i : b), 0),
      a = r.of(0.013, 0.022),
      deep = Math.min(0.5, (a * 1.25) / (Math.hypot(l[low][0] - hub[0], l[low][1] - hub[1]) || 1)),
      at: P = [l[low][0] + (hub[0] - l[low][0]) * deep, l[low][1] + (hub[1] - l[low][1]) * deep],
      green = blend(top, ink("#8fa661"), 0.48),
      flat = new T.Vector3(bed.fall[0], 1, bed.fall[1]).normalize(),
      blob = Array.from({ length: 11 }, (_, i): P => {
        const t = (i / 11) * -6.2832,
          k = a * (i % 2 ? r.of(0.6, 0.85) : r.of(0.85, 1.15));
        return [at[0] + Math.cos(t) * k * 1.4, at[1] + Math.sin(t) * k];
      }),
      mid = put(at, bed.top(...at) + 0.001, flat, green, who + 7, -0.3),
      ids = blob.map((p) => put(p, bed.top(...p) + 0.0008, flat, green, who + 7, -0.3));
    ids.forEach((p, i) => into.tri(mid, p, ids[(i + 1) % ids.length]));
  }
  /* 侧面：露着的才做。一条边一个小面，脚一直伸到土底下。远看也留着露得多的那几面，不然又成了贴在土上的一片 */
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      [a, b] = [l[i], l[j]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (
      far
        ? Math.max(show[i], show[j]) > 0.008
        : Math.max(show[i], show[j]) > -0.004 || Math.max(brow[i], brow[j]) > 0.004
    ) {
      const flat: P = [-(b[1] - a[1]) / (long || 1), (b[0] - a[0]) / (long || 1)],
        nor = new T.Vector3(flat[0], 0.8, flat[1]).normalize(),
        luck = r.of(-1, 1),
        c = leaning(blend(blend(base, light, 0.1), shade, 0.6), luck * 0.7 - 0.1, 0.9 + luck * 0.05),
        /* 往下微微撇开，像从土里长出来的 */
        foot = (p: P, w: P): P => [p[0] + w[0] * 0.007, p[1] + w[1] * 0.007],
        [fa, fb] = [foot(a, out[i]), foot(b, out[j])];
      into.quad(
        put(fa, -0.012, nor, c, who + 11 + i * 3, -0.6, [run, -0.012], 0.9),
        put(fb, -0.012, nor, c, who + 11 + i * 3, -0.6, [run + long, -0.012], 0.9),
        put(b, brow[j], nor, c, who + 11 + i * 3, bright[j] * 0.8, [run + long, brow[j]]),
        put(a, brow[i], nor, c, who + 11 + i * 3, bright[i] * 0.8, [run, brow[i]]),
      );
    }
    run += long;
  }
};

/**
 * 高出来的那几段，背着太阳的一侧，土上有一点软软的暗：贴着石头，往外一两厘米化掉，露得越高越宽。
 * 被土盖住的边上什么也没有，所以不会有一道缝
 */
export const shaded = (outline: P[], bed: Bedded, at: { x: number; z: number }): Rung[][] => {
  const l = walk(round(outline), 0.03),
    n = l.length,
    ink = new T.Color(0.84, 0.775, 0.71),
    lines: Rung[][] = [];
  let line: Rung[] = [];
  for (let i = 0; i <= n; i++) {
    const p = l[i % n],
      [a, b] = [l[(i + n - 1) % n], l[(i + 1) % n]],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      way: P = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d],
      show = bed.top(...p) - bed.soil(...p) - 0.004,
      w = Math.min(0.026, show * 1.5);
    if (show < 0.002) {
      lines.push(line);
      line = [];
      continue;
    }
    line.push({
      a: [at.x + p[0] - way[0] * 0.002, at.z + p[1] - way[1] * 0.002],
      b: [at.x + p[0] + way[0] * (0.004 + w), at.z + p[1] + way[1] * (0.004 + w)],
      ink: ink.clone().lerp(new T.Color(1, 1, 1), 1 - smooth(0.002, 0.012, show)),
      fade: true,
      way,
    });
  }
  lines.push(line);
  return lines.filter((q) => q.length > 1);
};
/** 土堆上来的那几段：草从这里长，草叶搭到石头上。返回石头边上的点和朝外的方向，坐标是石头自己的 */
export const lowSides = (outline: P[], bed: Bedded): { p: P; way: P; deep: number }[] => {
  const l = walk(round(outline), 0.03),
    n = l.length;
  return l.flatMap((p, i) => {
    const [a, b] = [l[(i + n - 1) % n], l[(i + 1) % n]],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      deep = bed.soil(...p) - bed.top(...p);
    return deep > -0.001 ? [{ p, way: [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] as P, deep }] : [];
  });
};
/** 好几块共用一个样子的石头，脚边的暗也做成一件，摆在同一个地方。around 是四周露着的土也染深一档，放大几倍 */
export const setting = (key: string, outline: P[], bed: Bedded, around = 0): Piece => ({
  ...sheet(
    `setting|${key}|${around}`,
    { x: 0, z: 0 },
    around ? [earthed(outline, around)] : [],
    shaded(outline, bed, { x: 0, z: 0 }),
  ),
  alone: false,
});
/** 埋在土里的一颗大石子，半径做成一分米，露出来的不到一半。碎石路、铁轨的道砟都用它 */
const nuggetOf = (i: number, up: number, years: number) => {
  const r = dice(i * 103 + 7),
    outline = angular(ring(6 + (i % 3), 0.1 * r.of(1, 1.35), 0.09 * r.of(0.8, 1.02), 0.2, r), r, 0.4);
  return {
    outline,
    bed: bedded(outline, { high: up, years, seed: i * 31 + 5, show: up * r.of(0.3, 0.52), lean: 1.4 }),
  };
};
export const nugget = (i: number, c: StoneInk, up: number, years: number, soil: Soil = "loam"): Piece => ({
  key: `nugget|${i}|${Object.values(c).join()}|${up.toFixed(3)}|${years}|${soil}`,
  flat: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 71 + 5);
    sunk(l.solid, {
      ...nuggetOf(i, up, years),
      years,
      ink: c,
      soil,
      seed: i + 3,
      detail: detail ? 2 : 1,
      lit: r.of(-0.6, 0.9),
      warm: r.of(-1, 1),
    });
    return l;
  },
});
export const nuggetFoot = (i: number, up: number, years: number): Piece => {
  const { outline, bed } = nuggetOf(i, up, years);
  return setting(`nugget|${i}|${up.toFixed(3)}|${years}`, outline, bed);
};

/** 再怎么沉，顶面最低的地方也留这么高，米。路面颜料管到离地五毫米，更低的会被它盖上，边上直直一道线 */
export const LOW = 0.0066;
/**
 * 土从一条边上漫进来：返回这一点比土线高多少米，负的就在土底下。写进网格，土线由着色器画（material/things.ts 的 sunk），
 * 和石板那道是一回事：和缝里的土连着，边是碎的，往里越来越薄。只从边上来，板子正中不会凭空有一摊。
 * n 是朝哪条边，at 是那条边离中心多远，deep 漫进来多深，米；skew 是一头深一头浅，顺着边每走一米差多少米
 */
export type Lap = { n: P; at: number; deep: number; skew: number };
export const lapAt = (l: Lap, x: number, z: number) =>
  0.42 * (l.at - (x * l.n[0] + z * l.n[1]) - l.deep + l.skew * (x * -l.n[1] + z * l.n[0]));
/** 木板、木桩的 glow 前两格写着别的，土线并在第三格里：1 是土线，二十分之一米一格；0 是没有土 */
export const muddy = (l: Lap | undefined, x: number, z: number) => (l ? 1 + 20 * lapAt(l, x, z) : 0);
/** 每种路里有这么几个零件带着土，和同号的干净零件是同一个样子 */
export const LAPS = 3;
