import * as T from "three";
import { lump, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { drain } from "../../engine/motion/slices";
import type { Detail, Piece, Put, World } from "../../engine/things/types";
import { bracket, ridgeEnds } from "./bits";
import type { Cover } from "./cover";
import {
  capLift,
  deck,
  fired,
  gable,
  seat,
  SHAPES,
  staggers,
  tileLong,
  tilePieces,
  tileStep,
  tileThick,
  type Gable,
  type TileLook,
} from "./roof";
import { timber, vec } from "./slab";
import { arcAt, bayLuck, homeOf, longAt, NOTCH, outOf, slopeSkin, type Bay, type Track } from "./sweep";
import { strawInk, thatch } from "./thatch";
import { turfing } from "./turf";

/**
 * 跟着线弯的人字屋顶。底板一间一块，弯度相同就是同一块；瓦一片是一个零件，照着弧线一片片摆：
 * 里圈的瓦窄、片数少，外圈的宽、片数多，两间之间那一片骑在缝上。
 */
export type RunRoof = {
  /** 墙离中线多远、墙顶多高 */ half: number;
  tall: number;
  /** 檐口伸出墙外多远，山墙那头伸出多远 */ over: number;
  front: number;
  pitch: number;
  flare: number;
  /** 瓦还是茅草 */ straw: boolean;
  /** 茅草多厚 */ thick: number;
  size: number;
  colour: string;
  wood: WoodInk;
  /** 瓦铺得多乱，1 是平常 */ messy?: number;
  /** 换了别的料。不写就是陶瓦，或者 straw 说的茅草 */ cover?: Cover;
};
const BOARD = 0.035;
/** 弯屋顶里圈的瓦，坡上那头反而宽 */
const TAPERS = [2, 1.75, 1.54, 1.36, 1.22, 1.1, 1, 0.9, 0.8, 0.7],
  /** 脊瓦排在最后 */ CAP = TAPERS.length * SHAPES;
const shape = (o: RunRoof): Gable => ({
  half: o.half,
  eave: o.tall + BOARD / Math.cos(o.pitch),
  front: 1,
  back: -1,
  over: o.over,
  pitch: o.pitch,
  flare: o.flare,
  sag: 0,
});
/** 坡面在离中线 z 的地方多高；under 是底板下面 */
export const profile = (o: RunRoof) => {
  const { y } = gable(shape(o), 1),
    drop = BOARD / Math.cos(o.pitch) - 0.006;
  return { y: (z: number) => y(z), under: (z: number) => y(z) - drop, far: o.half + o.over };
};
export const ridgeOf = (o: RunRoof) => profile(o).y(0) + (o.straw || sodden(o) ? o.thick : 0);
const sodden = (o: RunRoof) => o.cover?.kind === "turf",
  /** 是不是一片片摆的 */ tiled = (o: RunRoof) => !o.straw && !sodden(o),
  formOf = (o: RunRoof) => o.cover?.form ?? "clay";

/** 一间多长：放得下整数片瓦，又最接近 want */
export const bayFor = (tile: number, want: number) =>
  Math.round(tile * Math.max(2, Math.round(want / tile)) * 1000) / 1000;
/** 这种料的一片多宽，一间正好铺整数片 */
export const fitTile = (c: Cover, bay: number) =>
  c.size === c.unit ? c.size : Math.round((bay / Math.max(2, Math.round(bay / c.size))) * 1000) / 1000;

/* ---------- 零件 ---------- */
const look = (o: RunRoof): TileLook => ({
    size: o.size,
    colour: o.colour,
    form: formOf(o),
    cool: o.cover?.cool,
  }),
  /** 影响屋顶样子的所有数 */
  keyOf = (o: RunRoof) =>
    [
      o.half,
      o.tall,
      o.over,
      o.front,
      o.pitch.toFixed(3),
      o.flare,
      o.straw ? "草" + o.thick : o.size,
      o.colour,
      o.wood.base,
      ...(tiled(o) ? [formOf(o)] : [o.cover?.kind, o.cover?.tall, o.cover?.bloom, o.cover?.messy]),
    ].join();
/** 所有的瓦，编号从 0 开始。茅草没有 */
export const roofPieces = (o: RunRoof): Piece[] => (tiled(o) ? tilePieces(look(o), o.pitch, TAPERS) : []);

/** 一间的屋顶底板（茅草的话就是一间草顶）。它是这一间带头的那一件，瓦、墙都跟着它 */
export const roofBay = (o: RunRoof, bend: number, long: number, kind: number): Piece => ({
  key: `run-roof|${bend}|${long.toFixed(3)}|${tiled(o) ? 0 : kind}|${keyOf(o)}`,
  zone: "roof",
  make(detail) {
    const l = lump(),
      b = { bend, long },
      p = profile(o),
      far = detail === 2,
      /* 弯得急就多分几格 */
      curve = Math.abs(bend) * NOTCH,
      nu = far ? (curve > 0.2 ? 2 : 1) : Math.max(detail ? 1 : 2, Math.ceil(curve / (detail ? 0.2 : 0.12)));
    for (const side of [1, -1] as const) {
      const skin = slopeSkin(b, side, p.far, p.y),
        /* 底板两头各多出一点，坡上前后两间斜得不一样时也不露缝 */
        wider = slopeSkin(b, side, p.far, p.y, 0.005);
      deck(l.solid, wider, {
        detail: !tiled(o) && far ? 1 : detail,
        thick: BOARD,
        wood: o.wood,
        colour: tiled(o) ? o.colour : "#8a6b4c",
        form: formOf(o),
        cool: o.cover?.cool,
        bare: sodden(o),
        nu,
        nt: far ? 1 : detail ? 3 : 5,
        size: o.size,
        joined: "both",
      });
      if (o.straw) straws(l.solid, o, skin, detail, side, kind, long);
      else if (o.cover && sodden(o))
        /* 接缝两边的草皮厚薄只看自己在坡上哪里，前后两间才接得上 */
        drain(
          turfing(l, {
            ...o.cover,
            thick: o.thick,
            skin,
            seed: 7,
            tone: kind * 7 + side + 3,
            joined: "both",
            detail,
          }),
        );
      if (far) continue;
      /* 檐下伸出来的椽头，一间两根 */
      for (const k of [-0.25, 0.25]) {
        const q = arcAt(bend, long, long * k, side * o.half);
        bracket(
          l.solid,
          [q.x, p.under(o.half + 0.05) - 0.055, q.z],
          (side > 0 ? 0 : Math.PI) - q.a,
          [0.046, 0.06, o.over * 0.82],
          o.wood,
          5 + k * 8,
        );
      }
    }
    const top = p.y(0),
      along = (from: number, to: number, y: number, n: number) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const q = arcAt(bend, long, from + ((to - from) * i) / n, 0);
          return vec(q.x, y, q.z);
        });
    if (o.straw)
      /* 屋脊压一条草辫，两间之间正好接得上 */
      limb(
        {
          path: along(-long / 2, long / 2, top + o.thick * 0.72 + 0.045, far ? 2 : 6),
          radius: () => 0.074,
          lobe: (a, t) => 1 + (far ? 0 : 0.42 * Math.abs(Math.cos(a - t * Math.PI * 6)) - 0.24),
          around: [12, 8, 5][detail],
          rows: [30, 14, 2][detail],
          colours: braidInk(o.colour),
          stuff: "straw",
          seed: 5,
        },
        l.solid,
      );
    /* 筒瓦拱得高，脊瓦底下垫一条，不然一道道空当 */ else if (formOf(o) === "pan" && !far && tiled(o))
      timber(l.solid, along(-long / 2, long / 2, top + o.size * 0.16, Math.max(1, nu)), {
        wide: o.size * 1.25,
        tall: o.size * 0.42,
        bevel: o.size * 0.12,
        colours: { base: o.colour, light: o.colour, shade: o.colour },
        seed: 3,
        open: () => 0.6,
      });
    else if (far && tiled(o))
      timber(l.solid, along(-long / 2, long / 2, top + o.size * 0.1, curve > 0.2 ? 2 : 1), {
        wide: o.size * 0.62,
        tall: o.size * 0.3,
        bevel: o.size * 0.12,
        colours: { base: o.colour, light: o.colour, shade: o.colour },
        seed: 4,
      });
    return l;
  },
});
const braidInk = (straw: string): WoodInk => {
  const c = strawInk(straw),
    hex = (k: T.Color) => "#" + k.getHexString();
  return { base: hex(c.base.clone().lerp(c.light, 0.25)), light: hex(c.light), shade: hex(c.dark) };
};
/** 两层草：底下一层厚，上面一层短，压着它 */
const straws = (
  into: Solid,
  o: RunRoof,
  skin: ReturnType<typeof slopeSkin>,
  detail: Detail,
  side: 1 | -1,
  kind: number,
  long: number,
) => {
  const far = detail === 2,
    { thick } = o,
    raised = {
      closed: false,
      at: (u: number, t: number) => {
        const p = skin.at(u, t);
        p.y += (thick * 0.85) / Math.cos(o.pitch);
        return p;
      },
    },
    locks = Math.max(2, Math.round(long * (far ? 6 : detail ? 13 : 30))),
    layer = {
      ragged: 0.008,
      tooth: 0.004,
      colour: o.colour,
      locks,
      detail,
      rows: far ? 2 : detail ? 4 : 6,
      joined: true,
      seed: 11,
      tone: kind * 7 + side + 3,
    };
  thatch(into, { ...layer, skin, from: 0, to: 0.8, thick, thin: 0.72, under: true });
  thatch(into, {
    ...layer,
    skin: raised,
    from: 0.44,
    to: 1,
    thick: thick * 0.5,
    thin: 0.6,
    seed: 23,
    tone: kind * 5 + side + 9,
  });
};

/**
 * 山墙外面伸出去的那一截屋顶，直的。自己的坐标：山墙在 z=0，朝 +z，和别的房子一样；
 * 用的时候再转到两头。fill 把山墙、木架画在同一件里
 */
export const roofEnd = (l: Lump, o: RunRoof, detail: Detail) => {
  const into = l.solid,
    p = profile(o),
    far = detail === 2,
    g = { ...shape(o), front: o.front, back: -0.004 },
    ends = [gable(g, 1), gable(g, -1)] as const,
    slope = (n: number, drop: number, z: number, side: number, from = 0.985, to = 0.02) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const x = (to + ((from - to) * i) / n) * p.far;
        return vec(side * x, p.y(x) - drop, z);
      });
  ends.forEach((s, k) =>
    deck(into, s, {
      detail: !tiled(o) && far ? 1 : detail,
      thick: BOARD,
      wood: o.wood,
      colour: tiled(o) ? o.colour : "#8a6b4c",
      form: formOf(o),
      cool: o.cover?.cool,
      bare: sodden(o),
      nu: 1,
      nt: far ? 1 : detail ? 3 : 5,
      size: o.size,
      /* 里头那一侧接着第一间 */
      joined: k ? 0 : 1,
    }),
  );
  if (o.straw) {
    ends.forEach((s, k) =>
      straws(into, o, { closed: false, at: s.at }, detail, k ? -1 : 1, 7, o.front * 1.2),
    );
    /* 草顶的侧边：一圈厚厚的草卷，顺着坡包住剪口，中间接着草辫的头 */
    for (const side of [-1, 1])
      limb(
        {
          path: slope(far ? 3 : 7, -o.thick * 0.58, o.front - 0.012, side, 1.035, 0),
          /* 檐口那一头收成圆的，像扎紧了的草把 */
          radius: (t) =>
            o.thick * (0.58 + 0.12 * Math.sin(t * Math.PI)) * Math.sqrt(1 - 0.85 * smooth(0.88, 1, t) ** 2),
          around: [10, 7, 5][detail],
          rows: [22, 10, 3][detail],
          cap: true,
          colours: braidInk(o.colour),
          stuff: "straw",
          seed: 9 + side,
        },
        into,
      );
    limb(
      {
        path: [0, 0.4, 0.8, 1].map((t) =>
          vec(0, p.y(0) + o.thick * 0.72 + 0.045 - t * t * 0.02, (o.front + 0.05) * t - 0.01),
        ),
        radius: (t) => 0.074 * (1 - 0.18 * t),
        around: [12, 8, 5][detail],
        rows: [8, 4, 1][detail],
        cap: true,
        colours: braidInk(o.colour),
        stuff: "straw",
        seed: 5,
      },
      into,
    );
  } else if (o.cover && sodden(o)) {
    ends.forEach((s, k) =>
      drain(
        turfing(l, {
          ...o.cover!,
          thick: o.thick,
          skin: { closed: false, at: s.at },
          seed: 7,
          tone: 31 + k,
          /* 里头那一侧接着第一间 */
          joined: k ? 0 : 1,
          detail,
        }),
      ),
    );
    timber(into, [vec(0, p.y(0) - 0.045, -0.05), vec(0, p.y(0) - 0.045, o.front + 0.006)], {
      wide: 0.085,
      tall: 0.1,
      bevel: far ? 0 : undefined,
      colours: o.wood,
      seed: 91,
    });
  } else
    ridgeEnds(into, {
      y: p.y(0),
      front: o.front - 0.01,
      back: -0.05,
      pitch: o.pitch,
      tile: o.colour,
      size: o.size,
      wood: o.wood,
      seed: 90,
      detail,
      form: formOf(o),
    });
  if (far) return;
  /* 檐板：顺着坡走 */
  for (const side of [-1, 1])
    timber(into, slope(detail ? 2 : 5, 0.06 / Math.cos(o.pitch), o.front - 0.014, side), {
      wide: 0.045,
      tall: 0.078,
      colours: o.wood,
      seed: 63 + side,
      open: () => 0.9,
    });
};

/* ---------- 铺瓦 ---------- */
/** 坡上每一排瓦的上头和下头，按离中线多远说 */
const rowsOf = (o: RunRoof) => {
  const p = profile(o),
    form = formOf(o),
    long = tileLong(o.size, form),
    N = 48,
    at = (t: number) => (1 - t) * p.far,
    run = [0];
  for (let i = 1; i <= N; i++)
    run.push(run[i - 1] + Math.hypot(at(i / N) - at((i - 1) / N), p.y(at(i / N)) - p.y(at((i - 1) / N))));
  const whole = run[N],
    zOf = (d: number) => {
      let i = 1;
      while (i < N && run[i] < d) i++;
      return at(Math.min(1, (i - 1 + (d - run[i - 1]) / Math.max(1e-9, run[i] - run[i - 1])) / N));
    },
    rows = Math.max(2, Math.round(whole / (long * tileStep(form)))),
    step = whole / rows;
  return Array.from({ length: rows }, (_, k) => [
    zOf(k * step),
    zOf(Math.min(whole * 0.999, k * step + step + long * (0.96 - tileStep(form)))),
  ]);
};
/** 屋顶上开的一个洞（小窗从这里长出来）：哪一侧，最远离中线多远，离中线 z 的地方半宽多少 */
export type Hole = { side: 1 | -1; far: number; half(z: number): number };
/** 屋顶上的一处：哪一间，离那一间正中多远 */
type Seam = { b: Bay; s: number };
/** 一片瓦从哪到哪，叫什么（Put.as） */
type Span = { a: Seam; c: Seam; as: string };
/**
 * 一间一间铺：返回第 i 间的瓦。base 是瓦从第几号零件开始。
 * 每一片只看自己这一间和前一间，后面怎么画它都不动
 */
export const tiler = (o: RunRoof, t: Track, world: World, seed: number, base: number) => {
  if (!tiled(o)) return () => [];
  const rows = rowsOf(o),
    p = profile(o),
    { bays, ring } = t,
    { size } = o,
    form = formOf(o),
    messy = (o.cover?.messy ?? o.messy ?? 1) * (form === "clay" || form === "pan" ? 1 : 2),
    /* 换了料的瓦另起名字：不是同一片挪过去，是旧的收、新的铺 */
    name = form === "clay" ? "tile" : form,
    long = tileLong(size, form),
    thick = tileThick(size, form),
    /* 两头伸出山墙的那一截，当成一间很短的直屋子 */
    stub = (b: Bay, end: 1 | -1): Bay => {
      const q = arcAt(b.bend, b.long, (end * b.long) / 2, 0),
        way = b.way + q.a,
        m = new T.Vector3(q.x, 0, q.z).applyMatrix4(homeOf(b));
      return {
        i: b.i,
        bend: 0,
        long: o.front,
        way,
        x: m.x + (Math.cos(way) * end * o.front) / 2,
        z: m.z + (Math.sin(way) * end * o.front) / 2,
        floor: m.y,
        slope: 0,
      };
    },
    head = stub(bays[0], -1),
    tail = stub(bays[bays.length - 1], 1),
    homes = new Map<Bay, T.Matrix4>(),
    home = (b: Bay) => homes.get(b) ?? (homes.set(b, homeOf(b)), homes.get(b)!),
    /** 屋顶上的一点，绝对的位置 */
    spot = ({ b, s }: Seam, z: number, side: number) => {
      const q = arcAt(b.bend, b.long, s, z * side);
      return vec(q.x, p.y(z), q.z).applyMatrix4(home(b));
    },
    /** 两处正中间 */
    mid = (a: Seam, c: Seam): Seam => {
      if (a.b === c.b) return { b: a.b, s: (a.s + c.s) / 2 };
      const la = a.b.long / 2 - a.s,
        lc = c.s + c.b.long / 2,
        half = (la + lc) / 2;
      return la > half ? { b: a.b, s: a.s + half } : { b: c.b, s: -c.b.long / 2 + half - la };
    },
    count = (b: Bay, z: number) => Math.max(1, Math.round(longAt(b, z) / size));
  return (i: number, hole?: Hole): Put[] => {
    const b = bays[i],
      out = outOf(t, b, world),
      prev = i ? bays[i - 1] : ring ? bays[bays.length - 1] : undefined,
      last = !ring && i === bays.length - 1,
      at = (q: Bay, k: number): Seam => ({ b: q, s: (k - 0.5) * q.long }),
      puts: Put[] = [],
      /** 洞里的瓦不铺，压着洞边的瓦切掉一截 */
      cut = (list: Span[], h: number): Span[] =>
        list.flatMap(({ a, c, as }) => {
          const x0 = a.b === b ? a.s : -Infinity,
            x1 = c.b === b ? c.s : Infinity;
          if (x1 <= -h || x0 >= h) return [{ a, c, as }];
          const kept: Span[] = [];
          if (x0 < -h - 0.02) kept.push({ a, c: { b, s: -h }, as });
          if (x1 > h + 0.02) kept.push({ a: { b, s: h }, c, as: as + "+" });
          return kept;
        });
    for (const side of [1, -1])
      rows.forEach(([z0, z1], k) => {
        const n = count(b, z0 * side),
          odd = k % 2 === 1 && staggers(form),
          seams: Span[] = [],
          /* 伸出山墙的那一片叫 tail：再盖一间，它跟着山墙往前挪 */
          add = (a: Seam, c: Seam, who: string) => seams.push({ a, c, as: `${who}|${name}|${side}|${k}` }),
          mine = (m: number) => `${b.i}|${m}`;
        if (!odd) {
          if (!prev) add(at(head, 0), at(head, 1), "head");
          for (let m = 0; m < n; m++) add(at(b, m / n), at(b, (m + 1) / n), mine(m));
          if (last) add(at(tail, 0), at(tail, 1), "tail");
        } else {
          /* 骑在两间缝上的那一片，算后一间的 */
          const from = prev ? at(prev, 1 - 0.5 / count(prev, z0 * side)) : at(head, 0);
          add(from, at(b, 0.5 / n), mine(0));
          for (let m = 0; m + 1 < n; m++) add(at(b, (m + 0.5) / n), at(b, (m + 1.5) / n), mine(m + 1));
          if (last) add(at(b, 1 - 0.5 / n), at(tail, 1), "tail");
        }
        const wide = hole && hole.side === side && z0 < hole.far ? hole.half(z1) : 0;
        (wide > 0.03 ? cut(seams, wide) : seams).forEach(({ a, c, as }, m) => {
          const r = bayLuck(seed, i, (side > 0 ? 0 : 5000) + k * 100 + m),
            q = mid(a, c),
            low = spot(q, z0, side),
            top = spot(q, z1, side),
            a0 = spot(a, z0, side),
            c0 = spot(c, z0, side),
            wide = a0.distanceTo(c0),
            narrow = spot(a, z1, side).distanceTo(spot(c, z1, side)) / wide,
            across = c0.sub(a0).multiplyScalar(side).normalize(),
            down = low.clone().sub(top).normalize(),
            n0 = new T.Vector3().crossVectors(down, across).normalize();
          let kind = 0;
          TAPERS.forEach((x, j) => x >= narrow - 0.03 && (kind = j));
          low.addScaledVector(down, (r() - 0.35) * long * (k ? 0.05 * messy : 0.09));
          top.addScaledVector(n0, 0.004);
          low.addScaledVector(n0, 0.004 + thick * (k ? 1.02 : 0.75) + (r() - 0.5) * thick * 0.18);
          across.addScaledVector(down, (r() - 0.5) * 0.05 * messy);
          puts.push({
            piece: base + kind * SHAPES + Math.floor(r() * SHAPES),
            m: out(seat(top, low, across, [(wide / size) * 0.985, 1, low.distanceTo(top) / long])),
            tint: fired(r(), r(), form),
            part: "last",
            late: 90 + k * 45,
            as,
          });
        });
      });
    /* 脊瓦：一片压一片，下沿朝着起笔那头 */
    const from = prev ? -b.long / 2 : -b.long / 2 - o.front,
      to = b.long / 2 + (last ? o.front : 0),
      n = Math.max(1, Math.round((to - from) / (long * 0.8))),
      next = ring ? bays[(i + 1) % bays.length] : bays[i + 1],
      lift = capLift(size, o.pitch, form),
      top = (s: number) =>
        s > b.long / 2 + 1e-6
          ? spot({ b: next ?? tail, s: s - b.long / 2 - (next ?? tail).long / 2 }, 0, 1)
          : s < -b.long / 2 - 1e-6
            ? spot({ b: head, s: s + b.long / 2 + head.long / 2 }, 0, 1)
            : spot({ b, s }, 0, 1);
    for (let k = 0; k < n; k++) {
      const r = bayLuck(seed, i, 9000 + k),
        s0 = from + ((to - from) * k) / n,
        done = last && k === n - 1,
        s1 = Math.min(done ? to : Infinity, from + ((to - from) * (k + 1.18)) / n),
        a = top(s0),
        c = top(s1),
        dir = c.clone().sub(a),
        reach = Math.hypot(dir.x, dir.z);
      /* 第一片底下没有别的，平着贴下去 */
      a.y += lift + thick * (k || prev ? 0.55 : 0) + (r() - 0.5) * 0.004;
      c.y += lift - thick * 0.05;
      puts.push({
        piece: base + CAP,
        m: out(seat(c, a, vec(-dir.z, 0, dir.x).normalize(), [r.of(0.96, 1.05), 1, reach / long])),
        tint: fired(r(), r(), form),
        part: "last",
        late: 90 + rows.length * 45,
        as: (done ? "tail|cap" : `${b.i}|cap|${k}`) + (form === "clay" ? "" : "|" + form),
      });
    }
    return puts;
  };
};
