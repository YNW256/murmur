import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Dice, type Leafy, type V3 } from "../../engine/kit/clay";
import { OUTLINES, type Spray } from "../../engine/kit/leaves";
import { num, str, type Asset, type Block, type Foot, type Piece, type Put } from "../../engine/things/types";
import { luckOf } from "../fences/run";
import { Crown, star, type LeafForm } from "../trees/parts/crown";
import { SHAPES, whorl, type Blade, type Seat } from "./blade";
import { blossom } from "./blossom";
import { clipped } from "./clip";
import { TWIG, twig } from "./bushy";
import { BLOOMS, dyes, FOOT, GREENS, inkKnobs, inkOf, pit, FLUSH } from "./common";
import { nearness, trailOf } from "./trail";

/**
 * 绿篱：修剪过的圆角长条，沿着笔迹走。
 * 表面上每一处都由“离笔迹多远”和“多高”定下来：叶簇一圈圈排在离笔迹一样远的线上，
 * 每簇三四片小叶，和圆冠树、圆球灌木是同一种（trees/parts/crown.ts）。
 * 自己交叉、急转弯时，凡是钻进别处身子里的叶子都不要，所以接起来是一整块。
 */
const SPAN = 0.2,
  /** 沿路几个点算一截（一个点 3.5 厘米）。分成一截一截，远近能分级，橡皮也能擦掉一截，接着画也只换最后一截 */
  PART = 10,
  STEP = 0.035;
type Row = {
  d: number;
  y: number;
  out: number;
  up: number;
  lit: number;
  /** 下半截，叫草挡着，叶子稀一点、省一点 */ low: boolean;
};
/** 贴在侧面上的一片：在第几排的哪里，高低、深浅、大小各差多少 */
type Tile = {
  row: Row;
  p: Spot;
  up: number;
  lit: number;
  size: number;
  tilt: number;
  /** 收着长，不掀起来 */ calm: boolean;
  seed: number;
};
type Spot = { x: number; z: number; nx: number; nz: number; /** 笔迹上第几点 */ on: number };

export const hedge: Asset = {
  id: "hedge",
  name: "绿篱",
  group: "shrub",
  place: "line",
  span: SPAN,
  looks: 6,
  plain: 10,
  styles: [
    { name: "平顶", values: { round: 0.12, sprout: 0, flare: 0.1 }, wild: 12 },
    { name: "波浪", values: { wave: 0.8, round: 0.75, sprout: 0.1 }, wild: 6 },
    { name: "带小球", values: { balls: 1, round: 0.25, sprout: 0, high: 0.5 }, wild: 10 },
    { name: "开花", values: { blooms: 0.6, high: 0.66, round: 0.8, leaf: 1.15, sprout: 0.25 }, wild: 7 },
    { name: "圆顶", values: { round: 1, high: 0.5, wide: 1.2 }, wild: 10 },
    { name: "嫩叶发红", values: { flush: 0.8, high: 0.7 }, wild: 45 },
  ],
  staging: { as: ["fence"], mood: ["garden", "town", "village", "festival"], wide: 0.25 },
  knobs: [
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.3,
      max: 1.4,
      step: 0.02,
      at: 0.62,
      u: "米",
      d: 2,
      roam: [0.44, 0.84],
    },
    {
      t: "num",
      key: "wide",
      name: "多厚",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.24],
    },
    {
      t: "num",
      key: "round",
      name: "上面多圆",
      min: 0.1,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.3, 0.9],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.96, 1.36],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.75,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.82, 1.15],
    },
    { t: "num", key: "thick", name: "叶子多密", min: 0.8, max: 1.5, step: 0.05, at: 1, u: "倍", d: 2 },
    {
      t: "num",
      key: "flare",
      name: "叶子掀起来",
      min: 0,
      max: 0.9,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.1, 0.6],
    },
    {
      t: "num",
      key: "sprout",
      name: "顶上冒的嫩芽",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0, 0.8],
    },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 1, d: 2 },
    { t: "num", key: "flush", name: "嫩叶发红", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "num", key: "wave", name: "上沿一起一伏", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "num", key: "balls", name: "顶上的小球多大", min: 0, max: 1.6, step: 0.05, at: 0, u: "倍", d: 2 },
    { t: "num", key: "blooms", name: "开多少花", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    ...dyes(
      "bloom",
      [
        ["petal", "花瓣根部", "blooms"],
        ["tip", "花瓣", "blooms"],
        ["eye", "花心", "blooms"],
      ],
      BLOOMS[0],
      [["#ec8fae", "#fac4d2", "#f3c750"], ...BLOOMS.slice(1)],
    ),
    ...inkKnobs({ deep: "#438659", main: "#74ad58", light: "#b4d66e" }, [
      GREENS.dark,
      GREENS.cool,
      GREENS.gold,
      GREENS.fresh,
    ]),
  ],
  pieces: () => [],
  lay(site, v, world) {
    const s = site.r / SPAN,
      w = site.r * num(v, "wide"),
      h = num(v, "high") * s,
      trail = trailOf(site, STEP * s, w * 0.75, w * 1.4),
      { points } = trail,
      whole = nearness(points, w * 1.3),
      colours = inkOf(v),
      leaf = 0.146 * num(v, "leaf") * s,
      half = 0.42 * num(v, "plump"),
      depth = num(v, "depth"),
      flare = num(v, "flare"),
      wave = num(v, "wave"),
      swing = luckOf(site.seed + 16, 0)() * 6.28,
      /** 走到笔迹第几点，这里比平常高几成：一个浪一米来长 */
      swell = (on: number) =>
        wave ? 1 + wave * 0.24 * Math.sin((on * STEP * s * 6.28) / (1.05 * s) + swing) : 1,
      /* 叶子掀起来会往外多出一点，身子先收进去一些，外沿才正好是笔的宽度 */
      W = Math.max(w * 0.5, w - leaf * 0.22),
      bend = Math.min(W, h * 0.5) * num(v, "round"),
      /* 叶子比参考里的绿篱叶不大，一片压着一片 */
      rowGap = (leaf * 0.54) / num(v, "thick"),
      gap = (leaf * 0.84) / num(v, "thick"),
      side = Math.max(0.01, h - bend - 0.07 * s),
      arc = (Math.PI / 2) * bend,
      flat = W - bend,
      /* 顶上不排瓦片，铺一丛丛的叶子；瓦片从肩膀往下排 */
      crown = flat + arc * 0.4,
      total = side + arc + flat,
      count = Math.max(3, Math.round((total - crown) / rowGap)),
      /** 从顶上正中往外、再往下走 k 米：离笔迹多远、多高、朝哪 */
      profile = (k: number): Row => {
        let d = k,
          y = h,
          out = 0,
          up = 1;
        if (k > flat + arc) {
          d = W;
          y = h - bend - (k - flat - arc);
          [out, up] = [1, 0];
        } else if (k > flat) {
          const a = (k - flat) / bend;
          d = flat + Math.sin(a) * bend;
          y = h - bend + Math.cos(a) * bend;
          [out, up] = [Math.sin(a), Math.cos(a)];
        }
        const t = y / h;
        return {
          d,
          y,
          out,
          up,
          low: t < 0.46,
          lit: 0.6 + (0.2 + 0.46 * smooth(0.1, 1, t) + 0.16 * up - 0.6) * depth,
        };
      },
      rows = Array.from({ length: count }, (_, i) =>
        profile(crown * 0.86 + ((i + 0.3) / count) * (total - crown * 0.86)),
      ),
      last = points.length - 1,
      parts = Math.max(1, Math.round(last / PART)),
      partOf = (on: number) => Math.min(parts - 1, Math.floor(on / PART)),
      /** 这一头接着花拱门：叶子收着长，不伸进门洞里 */
      shut = [v.joinStart === true, v.joinEnd === true],
      taken = new Map<string, [number, number, number, number][]>(),
      /* 来回刷过同一个地方时，同一排上挨得太近的不要 */
      crowded = (row: number, { x, z, nx, nz }: Spot, c: number) => {
        const i = Math.floor(x / c),
          j = Math.floor(z / c);
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (const [px, pz, mx, mz] of taken.get(`${row},${i + a},${j + b}`) ?? [])
              /* 朝着反方向长的不算挤：靠近正中的两排就是背靠背的 */
              if (mx * nx + mz * nz > -0.2 && Math.hypot(px - x, pz - z) < c) return true;
        const k = `${row},${i},${j}`,
          l = taken.get(k);
        if (l) l.push([x, z, nx, nz]);
        else taken.set(k, [[x, z, nx, nz]]);
        return false;
      },
      own: Piece[] = [],
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      /** 沿整条走到 t 米，往 sign 那一侧退开 d：在哪、朝哪、落在笔迹第几点 */
      beside = (t: number, sign: number, d: number): Spot => {
        const f = Math.min(last - 0.001, trail.index(t)),
          i = Math.floor(f),
          [p, o] = [points[i], points[i + 1]],
          dx = o[0] - p[0],
          dz = o[1] - p[1],
          l = Math.hypot(dx, dz) || 1,
          nx = (-dz / l) * sign,
          nz = (dx / l) * sign;
        return { x: p[0] + dx * (f - i) + nx * d, z: p[1] + dz * (f - i) + nz * d, nx, nz, on: f };
      },
      /** 绕第 i 点的头转过去：turn 从左边转到右边，0 到半圈 */
      around = (i: number, turn: number, d: number): Spot => {
        const { nx, nz } = beside(i * trail.step, 1, 0),
          c = Math.cos(turn),
          u = Math.sin(turn),
          x = nx * c - nz * u,
          z = nx * u + nz * c;
        return { x: points[i][0] + x * d, z: points[i][1] + z * d, nx: x, nz: z, on: i };
      };
    /* 每一截上长的：贴着侧面的瓦片、顶上的一丛丛、冒出来的嫩芽、脚边的小叶 */
    const tiles: Tile[][] = Array.from({ length: parts }, () => []),
      tufts: Spray[][] = Array.from({ length: parts }, () => []);
    rows.forEach((q, row) => {
      const pitch = gap * (q.low ? 1.7 : 0.98),
        shift = luckOf(site.seed + 9, row)(),
        phase = luckOf(site.seed + 10, row)() * 6.28,
        /* 每片叶子有自己的随机数：离起笔多远、在哪一侧、第几排，路变长也不会换 */
        grow = (p: Spot, r: Dice, end: number) => {
          if (whole(p.x, p.z) < q.d - 0.012 * s || crowded(row, p, pitch * 0.5)) return;
          const calm = end >= 0 && shut[end];
          tiles[partOf(p.on)].push({
            row: q,
            p,
            /* 同一排不在一条水平线上：慢慢起伏，再各自高低一点，免得像鱼鳞 */
            up:
              (Math.sin((p.on * trail.step) / (0.17 * s) + phase + p.nx) * 0.022 + (r() - 0.5) * 0.09) *
              s *
              (0.35 + 0.65 * q.out),
            lit: q.lit + (r() - 0.5) * 0.2,
            size: r.of(0.82, 1.24) * (calm ? 0.8 : 1),
            tilt: (r() - 0.5) * 0.5,
            calm,
            seed: Math.floor(r() * 1e6),
          });
        };
      for (let j = 0; j * pitch < trail.length + pitch; j++)
        for (const sign of [1, -1]) {
          const r = luckOf(site.seed + 11, row, j, sign),
            t = (j + shift + sign * 0.25 + (r() - 0.5) * 0.6) * pitch;
          if (t >= 0 && t <= trail.length) grow(beside(t, sign, q.d), r, -1);
        }
      /* 两头圆圆地绕过去 */
      const n = Math.max(3, Math.ceil((Math.PI * q.d) / (pitch * 0.82)));
      for (const end of [0, 1])
        for (let j = 0; j < n; j++) {
          const r = luckOf(site.seed + 12, row, j, end),
            turn = ((j + 0.2 + r() * 0.6) / n) * Math.PI;
          grow(end ? around(last, -turn, q.d) : around(0, turn, q.d), r, end);
        }
    });
    /* 顶上：一丛一丛的圆叶子，左一下右一下，一丛压着一丛 */
    const hop = (leaf * 0.6) / num(v, "thick"),
      reach = crown * 0.95;
    for (let j = 0; j * hop < trail.length + reach; j++) {
      const r = luckOf(site.seed + 13, j),
        t = (j + r() * 0.7) * hop - reach * 0.6,
        across = (j % 2 ? 1 : -1) * r.of(0.12, 1) * reach,
        over = t < 0 ? -t : Math.max(0, t - trail.length),
        end = t < 0 ? 0 : 1,
        k = Math.hypot(over, across);
      if (k > reach || (over && shut[end])) continue;
      /* 走出两头的，绕着那一点摆 */
      const b = beside(Math.min(trail.length, Math.max(0, t)), Math.sign(across), Math.abs(across)),
        along = [points[Math.min(last, 1)], points[0], points[last], points[last - 1]],
        [from, to] = end ? [along[3], along[2]] : [along[0], along[1]],
        l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        x = b.x + ((to[0] - from[0]) / l) * over,
        z = b.z + ((to[1] - from[1]) / l) * over,
        q = profile(k),
        spot = { ...b, x, z };
      if (whole(x, z) < k - 0.03 * s || crowded(-1, { ...spot, nx: 1, nz: 0 }, leaf * 0.78)) continue;
      const lean = 0.25 + q.out * 0.95,
        nearEnd = Math.min(shut[0] ? t : 9, shut[1] ? trail.length - t : 9);
      tufts[partOf(b.on)].push({
        at: new T.Vector3(x, q.y * swell(b.on) - 0.006 * s, z),
        dir: new T.Vector3(b.nx * lean + r.of(-0.2, 0.2), 1, b.nz * lean + r.of(-0.2, 0.2)).normalize(),
        lit: Math.min(1, 0.6 + (0.3 + 0.12 * q.up) * depth + (r() - 0.5) * 0.16),
        size: leaf * r.of(0.8, 1.12) * (nearEnd < leaf * 1.6 ? 0.75 : 1),
        seed: Math.floor(r() * 1e6),
      });
    }
    /* 小球从起笔那头数起，隔一段一个：接着往前画，前面的不挪 */
    const orb = W * 1.02 * num(v, "balls"),
      balls: Spot[] = [];
    if (orb > 0.01)
      for (let t = w * 0.95; t < Math.max(w, trail.length - w * 0.7); t += Math.max(orb * 3.2, 0.72 * s))
        balls.push(beside(Math.min(t, trail.length), 1, 0));
    const blooms = num(v, "blooms"),
      flush = num(v, "flush"),
      petal = { petal: str(v, "petal"), tip: str(v, "tip"), eye: str(v, "eye"), calyx: str(v, "main") };
    for (let n = 0; n < parts; n++) {
      const r = luckOf(site.seed + 14, n),
        a = n * PART,
        b = n === parts - 1 ? last : a + PART,
        line = points.slice(a, b + 1),
        long = (b - a) * trail.step,
        [ox, oz] = line[Math.min(PART / 2, line.length >> 1)],
        ground = world.height(ox, oz),
        tall = (x: number, z: number) => world.height(x, z) - ground,
        seats: (Seat & { rows: number; calm: boolean })[] = tiles[n].map(
          ({ row: q, p, up, lit, size, tilt, calm, seed }) => {
            const dir = new T.Vector3(p.nx * q.out, q.up, p.nz * q.out),
              along = new T.Vector3(p.nx * q.up, -q.out, p.nz * q.up);
            dir.addScaledVector(along, tilt).normalize();
            return {
              at: new T.Vector3(p.x - ox, q.y * swell(p.on) + tall(p.x, p.z) + up, p.z - oz),
              dir,
              along,
              lit: Math.min(1, Math.max(0.02, lit)),
              size: leaf * size * (q.low ? 1.12 : 1),
              seed,
              calm,
              /* 一簇几片：底下叫草挡着，省一片 */ rows: q.low ? 3 : 4,
            };
          },
        ),
        tops = tufts[n].map((q) => ({
          ...q,
          at: new T.Vector3(q.at.x - ox, q.at.y + tall(q.at.x, q.at.z), q.at.z - oz),
        })),
        sprouts: Seat[] = [],
        feetAt: Seat[] = [];
      /* 两截相接的地方，身子里也埋几片暗的：隔壁那截被橡皮擦掉时，断口不是光的 */
      rows.forEach((q, row) => {
        if (!(row % 2)) return;
        for (const [end, inner] of [
          [a, a > 0],
          [b, b < last],
        ] as const)
          if (inner)
            for (const turn of [0.95, 2.2]) {
              const p = around(end, end === a ? turn : -turn, q.d * 0.94),
                own = luckOf(site.seed + 15, end, row, Math.round(turn));
              seats.push({
                at: new T.Vector3(p.x - ox, q.y * swell(p.on) + tall(p.x, p.z), p.z - oz),
                dir: new T.Vector3(p.nx * q.out, q.up, p.nz * q.out).normalize(),
                along: new T.Vector3(p.nx * q.up, -q.out, p.nz * q.up),
                lit: 0,
                size: leaf * own.of(0.8, 1.24),
                seed: Math.floor(own() * 1e6),
                calm: false,
                rows: 2,
              });
            }
      });
      /* 修剪过也压不住的几根嫩枝：从顶边探出来，高矮不一 */
      const shoots = Math.round(num(v, "sprout") * long * (19 / s) + r() * 0.8);
      for (let k = 0; k < shoots; k++) {
        const nth = Math.floor(r() * line.length),
          p = line[nth],
          a2 = r() * 6.28,
          d = (0.35 + 0.65 * Math.sqrt(r())) * W * 0.86,
          x = p[0] + Math.cos(a2) * d,
          z = p[1] + Math.sin(a2) * d;
        if (whole(x, z) < d * 0.6) continue;
        sprouts.push({
          at: new T.Vector3(x - ox, h * swell(a + nth) * (0.99 - 0.12 * (d / W) ** 3) + tall(x, z), z - oz),
          dir: new T.Vector3(
            Math.cos(a2) * (0.1 + 0.5 * (d / W)),
            1,
            Math.sin(a2) * (0.1 + 0.5 * (d / W)),
          ).normalize(),
          along: new T.Vector3(1, 0, 0),
          lit: 0.8,
          size: leaf * r.of(0.95, 1.4),
          seed: Math.floor(r() * 1e6),
        });
      }
      for (let k = 0; k < Math.round(long / (0.24 * s)); k++) {
        const p = beside((a + r() * (b - a)) * trail.step, r() < 0.5 ? 1 : -1, w * r.of(0.92, 1.18)),
          size = 0.1 * s * r.of(0.7, 1.25),
          lit = r.of(0.6, 0.9),
          seed = Math.floor(r() * 1e6);
        if (whole(p.x, p.z) < w * 0.88 || !world.inside(p.x, p.z)) continue;
        feetAt.push({
          at: new T.Vector3(p.x - ox, tall(p.x, p.z) + 0.01, p.z - oz),
          dir: new T.Vector3(p.nx * 0.3, 1, p.nz * 0.3).normalize(),
          along: new T.Vector3(1, 0, 0),
          lit,
          size,
          seed,
        });
      }
      const orbs = balls
        .filter((q) => partOf(q.on) === n)
        .map(({ x, z, on }) => new T.Vector3(x - ox, h * swell(on) + orb * 0.72 + tall(x, z), z - oz));
      own.push({
        /* 造网格用到的数全在里面：哪一截没变，哪一截就不用重做 */
        key: `hedge|${stamp([
          ...line.flatMap(([x, z]) => [x - ox, tall(x, z), z - oz]),
          ...[...seats, ...tops, ...sprouts, ...feetAt].flatMap((q) => [
            ...q.at.toArray(),
            ...q.dir.toArray(),
            q.lit,
            q.size,
            q.seed,
          ]),
          ...orbs.flatMap((q) => q.toArray()),
        ])}|${site.r}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            far = detail === 2,
            form: LeafForm = {
              outline: OUTLINES.oval,
              half,
              rise: -0.2,
              curl: 0.16,
              cup: 0.14,
              ragged: 0.06,
              fade: 0.46,
              grain: 3,
              round: true,
            },
            cheap: LeafForm = { ...form, grain: 4 },
            wide: LeafForm = { ...form, outline: OUTLINES.spoon, half: half * 1.05 },
            crown = new Crown(l.leafy, detail, colours, 0.34),
            puff = (d: T.Vector3) =>
              d
                .clone()
                .add(new T.Vector3(0, 0.3, 0))
                .normalize();
          body(l.leafy, line, [ox, oz], tall, (k) => swell(a + k), {
            W: W * 0.89,
            /* 远处叶子少，身子高一点，顶上才不露缝 */ h: h - leaf * (far ? 0.06 : 0.12),
            bend,
            dark: pit(colours),
            far,
            fine: wave > 0,
          });
          /* 顶上的小球：和修剪造型一样搭，用几米外那种省的叶子，小而密。坐进身子里一截 */
          if (orbs.length) {
            const caps = new Crown(l.leafy, far ? 2 : 1, colours, 0.4),
              size = [0.056, 0.08, 0.08][detail] * num(v, "leaf") * s;
            for (const q of orbs)
              clipped(caps, { at: q, R: orb }, size, 1, site.seed * 7 + Math.round(q.x * 100));
            caps.bake();
          }
          /* 一片片往下搭，左右歪多少、掀起来多少都不一样，隔几片夹一小簇摊开的：看不出一排一排 */
          for (const q of far ? seats.filter((_, k) => k % 3) : seats) {
            const own = dice(q.seed),
              size = q.size * (far ? 1.42 : 1);
            /* 花占一片叶子的位置：只开在露出来的地方 */
            if (blooms && !q.calm && q.rows > 3 && q.seed % 100 < blooms * 13) {
              const at = q.at.clone().addScaledVector(q.dir, leaf * 0.34);
              blossom(l.leafy, {
                at,
                dir: q.dir
                  .clone()
                  .add(new T.Vector3(0, 0.25, 0))
                  .normalize(),
                root: q.at.clone().addScaledVector(q.dir, -leaf * 0.2),
                hub: q.at,
                size: 0.068 * s * own.of(0.85, 1.15),
                ink: petal,
                detail: far ? 2 : 1,
                sway: 0.35,
                seed: q.seed,
              });
              continue;
            }
            if (!q.calm && q.rows > 3 && own() < 0.08) {
              star(
                crown,
                {
                  at: q.at.clone().addScaledVector(q.dir, leaf * 0.08),
                  dir: q.dir.clone().addScaledVector(q.along, own.of(-0.3, 0.3)).normalize(),
                  size: size * 0.76,
                  lit: q.lit + 0.16,
                  puff: puff(q.dir),
                },
                { form: wide, leaves: far ? 3 : 4, seed: q.seed, up: [0.05, 0.55], sway: 0.35 },
              );
              continue;
            }
            const roll = (own() - 0.5) * (q.calm ? 0.6 : 1.9),
              lift = q.calm ? 0.08 : own.of(0.06, 0.26) + flare * own.of(0.2, 1.1),
              along = q.along
                .clone()
                .applyAxisAngle(q.dir, roll)
                .multiplyScalar(Math.cos(lift))
                .addScaledVector(q.dir, Math.sin(lift))
                .normalize(),
              face = q.dir.clone().addScaledVector(along, -q.dir.dot(along)).normalize();
            crown.add({
              form: q.rows > 3 ? form : cheap,
              at: q.at
                .clone()
                .addScaledVector(along, -size * 0.4)
                .addScaledVector(q.dir, -leaf * 0.02),
              along,
              face: face.applyAxisAngle(along, (own() - 0.5) * 0.9),
              length: size,
              lit: q.lit,
              puff: puff(q.dir),
              hub: q.at,
              sway: 0.35,
            });
          }
          for (const q of far ? tops.filter((_, k) => k % 2) : tops)
            star(
              crown,
              { at: q.at, dir: q.dir, size: q.size * (far ? 1.45 : 1), lit: q.lit, puff: puff(q.dir) },
              {
                form: wide,
                leaves: far ? 3 : 4,
                seed: q.seed,
                up: [0.05, 0.75],
                sway: 0.4,
                ink: q.seed % 100 < flush * 100 ? FLUSH : undefined,
              },
            );
          if (!far)
            for (const q of sprouts) {
              const own = dice(q.seed);
              /* 多半是立着的两三片，偶尔一根带对叶的细枝 */
              if (own() < 0.72) {
                star(
                  crown,
                  {
                    at: q.at.clone().addScaledVector(q.dir, -leaf * 0.05),
                    dir: q.dir,
                    size: q.size,
                    lit: q.lit,
                    puff: puff(q.dir),
                  },
                  { form: cheap, leaves: 3, seed: q.seed, up: [0.95, 1.4], sway: 0.5 },
                );
                continue;
              }
              const long = leaf * own.of(1.0, 1.6),
                lean = new T.Vector3(own.of(-0.3, 0.3), 0, own.of(-0.3, 0.3));
              twig(crown, {
                path: [
                  q.at.clone().addScaledVector(q.dir, -leaf * 0.3),
                  q.at
                    .clone()
                    .addScaledVector(q.dir, long * 0.5)
                    .addScaledVector(lean, long * 0.2),
                  q.at
                    .clone()
                    .addScaledVector(q.dir, long)
                    .addScaledVector(lean, long * 0.7),
                ],
                pairs: detail ? 1 : 2,
                from: 0.35,
                size: q.size * 0.86,
                form: { ...TWIG, half: 0.36, grain: 3 },
                lit: [0.55, 0.85],
                face: q.dir
                  .clone()
                  .cross(new T.Vector3(own.of(-1, 1), 0.1, own.of(-1, 1)))
                  .normalize(),
                mid: q.at.clone().setY(q.at.y - h * 0.6),
                thick: 0.0045 * s,
                ink: colours,
                seed: q.seed,
              });
            }
          crown.bake();
          const shape: Blade = {
            outline: SHAPES.paddle,
            length: 1,
            half: 0.3,
            rise: -0.14,
            curl: 0.09,
            cup: 0.1,
            rows: detail ? 3 : 4,
            fold: 0.06,
          };
          /* 两边脚下贴地的小叶 */
          if (detail < 2)
            for (const f of feetAt)
              whorl(l.leafy, f, {
                shape,
                leaves: 4,
                open: 0.5,
                ink: FOOT,
                puff: new T.Vector3(0, 1, 0),
                soft: true,
              });
          return l;
        },
      });
      puts.push({ piece: n, m: place([ox, 0, oz]) });
    }
    /* 脚下和球：沿路每隔大半个身子一个 */
    const pace = Math.max(1, Math.round((w * 0.8) / trail.step));
    for (let i = 0; i < points.length; i += pace) {
      const [x, z] = points[i];
      feet.push({ x, z, rx: w * 0.84, rz: w * 0.84, clear: 1, bare: 0.05 * s, lush: -0.45, dark: 0.55 });
      blocks.push({ t: "post", x, z, r: w * 0.78, top: h * 0.95 });
    }
    return { puts, feet, blocks, own };
  },
};
/** 一串数的指纹，写进零件的 key */
const stamp = (l: number[]) => {
  let n = 7;
  for (const v of l) n = (Math.imul(n, 31) + Math.round(v * 1000)) | 0;
  return n >>> 0;
};
/** 叶子底下垫的暗身子：一截圆角长条，两头是圆的 */
const body = (
  into: Leafy,
  line: [number, number][],
  [ox, oz]: [number, number],
  tall: (x: number, z: number) => number,
  /** 第几点那里高几成 */ swell: (k: number) => number,
  o: {
    W: number;
    h: number;
    bend: number;
    dark: string;
    far: boolean;
    /** 有起伏，远处也得多几站 */ fine: boolean;
  },
) => {
  const top = ink(o.dark),
    low = blend(top, ink("#2c4f3c"), 0.6),
    bend = Math.min(o.bend, o.W),
    /* 截面从地面到顶：[离笔迹多远, 多高] */
    ring: [number, number][] = [
      [o.W * 0.94, 0.0],
      [o.W, o.h * 0.4],
      [o.W, o.h - bend],
      [o.W - bend * 0.3, o.h - bend * 0.3],
      [o.W - bend, o.h],
      /* 正中鼓起来一点，托住顶上那层叶子 */
      [0, o.h + Math.min(0.03, bend * 0.3)],
    ].filter((_, k) => !o.far || k % 2 === 0 || k === 5) as [number, number][],
    hop = Math.max(1, o.far && !o.fine ? line.length - 1 : Math.round(line.length / 3)),
    stops = line.map((_, i) => i).filter((i) => i % hop === 0 || i === line.length - 1),
    spine = stops.map((i) => line[i]),
    /* 一圈站点：先左边一溜，再绕过头，再右边回来，再绕过尾 */
    posts: { x: number; z: number; nx: number; nz: number; k: number }[] = [],
    normal = (i: number) => {
      const a = spine[Math.max(0, i - 1)],
        b = spine[Math.min(spine.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    },
    fan = (i: number, from: number) => {
      const [nx, nz] = normal(i);
      for (const k of o.far ? [2] : [1, 2, 3]) {
        const a = from - (k * Math.PI) / 4,
          c = Math.cos(a),
          u = Math.sin(a);
        posts.push({
          x: spine[i][0],
          z: spine[i][1],
          nx: nx * c - nz * u,
          nz: nx * u + nz * c,
          k: swell(stops[i]),
        });
      }
    };
  spine.forEach((p, i) =>
    posts.push({ x: p[0], z: p[1], nx: normal(i)[0], nz: normal(i)[1], k: swell(stops[i]) }),
  );
  fan(spine.length - 1, 0);
  for (let i = spine.length - 1; i >= 0; i--)
    posts.push({
      x: spine[i][0],
      z: spine[i][1],
      nx: -normal(i)[0],
      nz: -normal(i)[1],
      k: swell(stops[i]),
    });
  fan(0, Math.PI);
  const ids = posts.map((p) =>
    ring.map(([d, y], k) => {
      const x = p.x + p.nx * d,
        z = p.z + p.nz * d,
        up = k / (ring.length - 1),
        n = new T.Vector3(p.nx * (1 - up), up + 0.1, p.nz * (1 - up)).normalize(),
        at: V3 = [x - ox, y * p.k + tall(x, z), z - oz];
      return into.put(
        { p: at, n: [n.x, n.y, n.z], ink: blend(low, top, smooth(0, 0.8, y / o.h)) },
        at,
        0.2,
        0,
        0,
      );
    }),
  );
  ids.forEach((a, i) => {
    const b = ids[(i + 1) % ids.length];
    for (let k = 0; k < ring.length - 1; k++) {
      into.tri(a[k], b[k], a[k + 1]);
      into.tri(b[k], b[k + 1], a[k + 1]);
    }
  });
};

export default hedge;
