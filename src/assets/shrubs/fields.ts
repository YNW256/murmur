import * as T from "three";
import {
  BLOOM,
  blend,
  dice,
  ink as dye,
  lump,
  place,
  smooth,
  type Leafy,
  type Lump,
  type Solid,
  type V3,
} from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Knob,
  type Laid,
  type Piece,
  type Put,
  type Site,
  type Values,
  type World,
} from "../../engine/things/types";
import type { Lot } from "../../engine/things/lot";
import { courtOf, FILL, floor, spanIn, spread as spreadOver, type Bar } from "../paths/court";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { luckOf } from "../fences/run";
import { blossom } from "./blossom";
import { dyes, GREENS, inkKnobs, inkOf, KINDS, kinds } from "./common";
import { spun } from "./petals";
import { nearness, trailOf } from "./trail";

/**
 * 成片的庄稼：沿着笔迹铺开，笔多粗就多宽。
 * 几株合成一小丛，全场只有六种，按错开的格子摆过去。一株只有几十个面，铺一大片也不沉；
 * 每株挂在自己的穗上晃，风的浪头从一头滚到另一头。
 */
const SPAN = 0.32,
  /** 一丛占多大一格，米；最多摆几丛 */ CELL = 0.235,
  MOST = 900;
export type Crop = {
  id: string;
  name: string;
  styles?: Asset["styles"];
  plain?: number;
  habit?: Asset["habit"];
  /** 合哪些气氛 */ mood: string[];
  knobs: Knob[];
  /** 在 (x, z) 长一株。order 是这一丛里第几株，bed 是第几种长法 */
  plant?(
    into: Leafy,
    v: Values,
    at: T.Vector3,
    detail: Detail,
    seed: number,
    order: number,
    bed: number,
  ): void;
  /** 不是一株株的，是连成一条的一截：茶垄。i 是第几种长法 */ hump?(
    l: Lump,
    v: Values,
    i: number,
    detail: Detail,
    /** 是一垄的尽头：+x 那边收成圆头 */ end: boolean,
  ): void;
  /** 画一笔的时候也是一垄一垄的，顺着笔走。不写就是随便撒开 */ rowed?: boolean;
  /** 第几垄种哪一种长法（郁金香一垄一个颜色），不写就随便挑 */ bedOf?(row: number, luck: number): number;
  /** 底下不起土垄 */ level?: boolean;
  /** 摆好以后再添点什么：稻田的水 */ after?(
    laid: Laid,
    v: Values,
    seed: number,
    world: World,
    lot?: Lot,
  ): Laid;
  /** 一丛几株、一格多大（比通用的大几倍） */ each: number;
  room?: number;
  /** 铺成一整块田时：两垄隔多远，一垄里两丛隔多远，米；一垄有多胖，0 到 1 */ rows: {
    pitch: number;
    hop: number;
    fat: number;
  };
  /** 那层矮叶子的梢头是圆的 */ blunt?: boolean;
  /** 贴着垄长的那一层矮叶子：根、梢两个颜色 */ low?(v: Values): [root: string, tip: string];
};
/** 一小截土垄：翻过的土堆成矮矮一道，两头搭着下一截 */
const ridge = (into: Solid, long: number, half: number, detail: Detail, seed: number) => {
  const r = dice(seed * 61 + 3),
    [cols, rows] = [
      [6, 6],
      [4, 4],
      [2, 2],
    ][detail],
    high = 0.034,
    /* 和露着的土差不多一个颜色，只靠一道亮脊、两边的暗分出来 */
    [crest, body] = [dye("#f0cfa4"), dye("#d9b288")],
    lumpy = Array.from({ length: (cols + 1) * (rows + 1) }, () => r.of(0.7, 1.25)),
    at = (i: number, j: number) => {
      const u = (i / cols) * 2 - 1,
        w = (j / rows) * 2 - 1,
        l = lumpy[i * (rows + 1) + j],
        /* 两头慢慢低下去、收窄，和下一截搭在一起；四周沉进土里，看不出边 */
        end = 1 - Math.abs(u) ** 2.6,
        k = Math.cos((w * Math.PI) / 2) ** 1.3 * end,
        n = new T.Vector3(u * 0.1, 1, w * 0.5 * end + (l - 1) * 0.35).normalize();
      return into.put(
        {
          p: [u * long, high * k * l - 0.009, w * half * (0.62 + 0.38 * end) * (0.86 + 0.18 * l)],
          n: [n.x, n.y, n.z],
          ink: blend(body, crest, k * 1.1),
          skin: [u * long, w * half],
          open: 0.88 + 0.12 * k,
        },
        "plaster",
        seed,
      );
    },
    grid = Array.from({ length: cols + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, j) => at(i, j)));
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) into.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]);
};
/** 垄上贴着地的一层矮叶：把细秆的下半截遮住，一垄才有根 */
const skirt = (
  into: Leafy,
  half: number,
  root: T.Color,
  tip: T.Color,
  detail: Detail,
  seed: number,
  blunt = false,
) => {
  const r = dice(seed * 67 + 9),
    n = [8, 7, 4][detail];
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1,
      a = side * r.of(0.5, 2.6),
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      up = r.of(0.35, 0.8),
      at = new T.Vector3(((k + 0.5) / n - 0.5) * 2 * half, 0.02, side * r.of(0, 0.03));
    blade(
      into,
      {
        outline: blunt ? SHAPES.ribbon : SHAPES.strap,
        length: 1,
        half: detail === 2 ? 0.17 : blunt ? 0.15 : 0.125,
        rise: -0.35,
        curl: 0.1,
        cup: 0.4,
        rows: detail ? 0 : blunt ? 3 : 2,
        crowd: blunt ? 2.5 : undefined,
        fold: 0.1,
      },
      { root, tip: blend(tip, root, r() * 0.35) },
      facing(
        at,
        out.clone().multiplyScalar(Math.sin(up)).setY(Math.cos(up)),
        out.clone().multiplyScalar(-Math.cos(up)).setY(Math.sin(up)),
        r.of(0.15, 0.25),
      ),
      {
        hub: at,
        puff: new T.Vector3(out.x * 0.35, 0.95, out.z * 0.35).normalize(),
        own: 0.3,
        soft: true,
        luck: r(),
      },
    );
  }
};
/** 铺成一整块田才用得着的几个数 */
const ROWS: Knob[] = [
  {
    lot: true,
    t: "sel",
    key: "run",
    name: "铺满时垄朝哪",
    at: "long",
    options: [
      ["long", "顺着长边"],
      ["cross", "横着"],
      ["slant", "斜着"],
    ],
  },
  {
    lot: true,
    t: "num",
    key: "pitch",
    name: "两垄隔多远",
    min: 0.7,
    max: 1.8,
    step: 0.05,
    at: 1,
    u: "倍",
    d: 2,
  },
];
/** 一垄里的一小截，几种长法 */
const rowPieces = (o: Crop, v: Values): Piece[] => [
  ...rowPiece(o, v, false),
  ...(o.hump ? rowPiece(o, v, true) : []),
];
const rowPiece = (o: Crop, v: Values, end: boolean): Piece[] =>
  kinds((i) => ({
    key: `${o.id}-${end ? "end" : "row"}|${i}|${JSON.stringify(v)}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 173 + 41);
      /* 起垄的那几样一丛一截土，土就切得省一点 */
      if (!o.level)
        ridge(
          l.solid,
          o.rows.hop * 1.05,
          o.rows.pitch * 0.4,
          o.rowed ? (Math.min(2, detail + 1) as Detail) : detail,
          i,
        );
      if (o.hump) {
        o.hump(l, v, i, detail, end);
        return l;
      }
      const n = Math.max(1, Math.round((o.each + 1) * num(v, "dense") * (detail === 2 ? 0.85 : 1)));
      if (o.low) skirt(l.leafy, o.rows.hop * 0.62, dye(o.low(v)[0]), dye(o.low(v)[1]), detail, i, o.blunt);
      /* 一丛排成长长的一小截，前后接起来就是一垄 */
      for (let k = 0; k < n; k++)
        o.plant?.(
          l.leafy,
          v,
          new T.Vector3(
            ((k + 0.5) / n - 0.5) * o.rows.hop * 1.1 + r.of(-0.015, 0.015),
            0.02,
            (k % 2 ? 1 : -1) * r.of(0.25, 1) * o.rows.fat * o.rows.pitch * 0.5,
          ),
          /* 一大片挤在一起，几米外每两株里有一株用远处那种，看不出来，面少三成 */
          detail === 1 && k % 2 ? 2 : detail,
          i * 40 + k + 400,
          k,
          i,
        );
      return l;
    },
  }));
/** 连成一条的那种（茶垄），每一垄头尾两截换成圆头的。row 是这一垄的几截，挨着的隔 hop 米 */
const capped = (row: { put: Put; at: number }[], hop: number) =>
  row.forEach(({ put, at }, k) => {
    const [before, after] = [row[k - 1], row[k + 1]].map((q) => q && Math.abs(q.at - at) < hop * 1.5);
    if (before && after) return;
    put.piece += KINDS;
    /* 圆头朝着没有邻居的那边；两边都没有的，就朝前 */
    if (after) put.m.multiply(new T.Matrix4().makeRotationY(Math.PI));
  });
/**
 * 一笔画出来的几垄：顺着笔迹走，笔多宽就排几垄。垄从起笔数起，接着往前画，前面的不挪。
 * 急弯的里侧挤到一起的几丛不要
 */
const lanes = (o: Crop, site: Site, v: Values, world: World): Laid => {
  const R = site.r,
    s = Math.min(1.3, Math.max(0.8, (R / SPAN) ** 0.3)),
    trail = trailOf(site, Math.max(0.05, R * 0.2), R * 0.7, R * 1.8),
    { points } = trail,
    last = points.length - 1,
    near = nearness(points, R * 1.2),
    pitch = o.rows.pitch * num(v, "pitch") * s,
    room = Math.max(0, R - Math.min(R * 0.5, o.rows.pitch * 0.32 * s)),
    n = Math.max(0, Math.floor((2 * room) / pitch + 0.3)),
    gap = n ? Math.min(pitch * 1.15, (2 * room) / n) : 0,
    hop = Math.max(o.rows.hop * s, (trail.length * (n + 1)) / 1300),
    puts: Put[] = [],
    feet: Foot[] = [],
    taken: [number, number, number][] = [];
  for (let j = 0; j <= n; j++) {
    const b = (j - n / 2) * gap,
      /* 这一垄自己的线：笔迹往旁边挪开 b。急弯里侧拧到一起的那几点不要 */
      row = points
        .map(([x, z], k): [number, number] => {
          const [p, q] = [points[Math.max(0, k - 1)], points[Math.min(last, k + 1)]],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          return [x - ((q[1] - p[1]) / l) * b, z + ((q[0] - p[0]) / l) * b];
        })
        .filter(([x, z]) => near(x, z) >= Math.abs(b) - gap * 0.3);
    /* 沿着自己的线量，外弯也不会拉开缝 */
    const mine: { put: Put; at: number }[] = [];
    let left = (j & 1) * 0.5 * hop,
      i = 0;
    for (let k = 1; k < row.length; k++) {
      const [p, q] = [row[k - 1], row[k]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-5) continue;
      const [tx, tz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      for (; left <= l; left += hop, i++) {
        const x = p[0] + tx * left,
          z = p[1] + tz * left,
          r = luckOf(site.seed + 27, i, j);
        /* 地块的边上：秆子站到边就停，茶垄那么宽的整个往里收，不悬在外面 */
        if ((world.edge?.(x, z) ?? 9) < (o.hump ? o.rows.pitch * 0.42 : 0.03) * s) continue;
        if (
          taken.some(
            ([a, c, m]) => Math.hypot(a - x, c - z) < (m === j ? hop * 0.55 : Math.min(hop, gap) * 0.62),
          )
        )
          continue;
        taken.push([x, z, j]);
        const luck = r(),
          tone = r.of(0.97, 1.03) * (j & 1 ? 1.02 : 0.97),
          high = s * (0.95 + luck * 0.1);
        const put: Put = {
          piece: KINDS + (o.bedOf?.(j, r()) ?? Math.floor(r() * KINDS)),
          m: place([x, 0, z], Math.atan2(-tz, tx) + (!o.hump && r() < 0.5 ? Math.PI : 0), [s, high, s]),
          tint: [tone, tone, tone * r.of(0.98, 1.02)],
        };
        puts.push(put);
        mine.push({ put, at: i * hop });
      }
      left -= l;
    }
    if (o.hump) capped(mine, hop);
  }
  if (!puts.length) puts.push({ piece: KINDS, m: place([points[0][0], 0, points[0][1]], site.yaw, s) });
  const step = Math.max(1, Math.round((R * 0.7) / trail.step));
  for (let i = 0; i <= last; i = i < last ? Math.min(last, i + step) : last + 1) {
    const [x, z] = points[i];
    feet.push({
      x,
      z,
      rx: R * 0.96,
      rz: R * 0.96,
      clear: 1,
      bare: 0.05 * s,
      trim: 0.4,
      lush: -0.4,
      dark: 0.1,
      firm: true,
    });
  }
  return { puts, feet };
};
/** 一整块田：一垄一垄地种，垄和垄之间露着翻过的土，四周留一小圈田边 */
const field = (o: Crop, lot: Lot, seed: number, v: Values, bar?: Bar): Laid => {
  const s = Math.min(1.3, Math.max(0.8, (lot.r / SPAN) ** 0.3)),
    /* 田边留多宽，从垄的正中算起。边是斜的弯的，一垄里靠边的那几丛可以再往外一点 */ side = 0.12,
    least = 0.06,
    way = str(v, "run"),
    face = lot.axis + (way === "cross" ? Math.PI / 2 : way === "slant" ? Math.PI / 4 : 0),
    c = Math.cos(face),
    q = Math.sin(face),
    { mid } = lot,
    puts: Put[] = [],
    room = (x: number, z: number) => Math.min(lot.deep(x, z), bar ? bar(x, z) : 9) - least,
    spot = (a: number, b: number) => [mid.x + a * c + b * q, mid.z - a * q + b * c] as const;
  /* 横着量一遍：最靠边的两垄正好贴着田边，中间匀匀地分 */
  const { a0, a1, ...rows } = spanIn(lot, face, side);
  let { b0, b1 } = rows;
  /* 边上只种得下一两丛的地方不起垄，孤零零的不好看 */
  const longAt = (b: number) => {
    let [run, most] = [0, 0];
    for (let a = a0; a <= a1; a += 0.05) {
      run = room(...spot(a, b)) > 0 ? run + 0.05 : 0;
      most = Math.max(most, run);
    }
    return most;
  };
  const enough = Math.min(0.45, (a1 - a0) * 0.4);
  while (b1 - b0 > 0.3 && longAt(b0 + 0.03) < enough) b0 += 0.03;
  while (b1 - b0 > 0.3 && longAt(b1 - 0.03) < enough) b1 -= 0.03;
  const want = o.rows.pitch * num(v, "pitch") * s,
    n = Math.max(1, Math.round((b1 - b0 - 0.06) / want)),
    pitch = (b1 - b0 - 0.06) / n,
    hop = Math.max(o.rows.hop * s, lot.area / pitch / 1400),
    m = Math.ceil((a1 - a0) / hop);
  for (let j = 0; j <= n; j++) {
    const mine: { put: Put; at: number }[] = [];
    for (let i = 0; i <= m; i++) {
      const r = luckOf(seed + 23, i, j),
        a = a0 + (i + r.of(-0.1, 0.1) + (j & 1) * 0.5) * hop,
        b = b0 + 0.03 + (j + r.of(-0.04, 0.04)) * pitch,
        [x, z] = spot(a, b),
        d = room(x, z);
      if (d < 0) continue;
      const luck = r(),
        /* 田边上的矮一点；一垄深一垄浅，远看也分得出垄 */
        k = s * (0.94 + luck * 0.12) * (1 - 0.12 * (1 - smooth(0, 0.22, d))),
        tone = r.of(0.97, 1.03) * (j & 1 ? 1.03 : 0.96);
      const put: Put = {
        piece: KINDS + (o.bedOf?.(j, r()) ?? Math.floor(r() * KINDS)),
        m: place([x, 0, z], face + (!o.hump && r() < 0.5 ? Math.PI : 0), [s, k, s]),
        tint: [tone, tone, tone * r.of(0.97, 1.03)],
      };
      puts.push(put);
      mine.push({ put, at: i * hop });
    }
    if (o.hump) capped(mine, hop);
  }
  if (!puts.length) puts.push({ piece: KINDS, m: place([mid.x, 0, mid.z], face, s) });
  return {
    puts,
    own: rowPieces(o, v),
    feet: floor(lot, seed, { bare: 0.01, trim: 0.45, dark: 0.1, firm: true }, 0.03, bar),
  };
};
export const spread = (o: Crop): Asset => ({
  id: o.id,
  name: o.name,
  group: "plant",
  place: "line",
  span: SPAN,
  fills: 0.16,
  looks: 6,
  plain: o.plain,
  styles: o.styles,
  habit: o.habit,
  staging: { as: ["far"], mood: o.mood, wide: 0.6 },
  knobs: [
    ...o.knobs.filter((k) => k.t !== "col"),
    FILL,
    /* 画一笔也起垄的，垄距平常就用得着 */
    ...ROWS.map((k) => (o.rowed && k.key === "pitch" ? { ...k, lot: undefined, zone: "whole" as const } : k)),
    ...o.knobs.filter((k) => k.t === "col"),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `${o.id}|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 157 + 59),
          turn = r() * 6.28,
          n = Math.max(1, Math.round(o.each * num(v, "dense") * (detail === 2 ? 0.55 : 1)));
        for (let k = 0; k < n; k++) {
          const a = turn + k * 2.399963 + r.of(-0.3, 0.3),
            d = CELL * (o.room ?? 1) * 0.6 * Math.sqrt((k + 0.4) / n);
          o.plant?.(
            l.leafy,
            v,
            new T.Vector3(Math.cos(a) * d, -0.01, Math.sin(a) * d),
            detail,
            i * 40 + k,
            k,
            i,
          );
        }
        return l;
      },
    })),
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.16);
    if (lot)
      return spreadOver(o.id, site, v, lot, (bar) => {
        const laid = field(o, lot, site.seed, v, bar);
        return o.after?.(laid, v, site.seed, world, lot) ?? laid;
      });
    if (o.rowed) {
      const laid = { ...lanes(o, site, v, world), own: rowPieces(o, v) };
      return o.after?.(laid, v, site.seed, world) ?? laid;
    }
    const R = site.r,
      /* 笔粗了主要是铺得宽，庄稼只跟着长高一点点 */
      s = Math.min(1.35, Math.max(0.75, (R / SPAN) ** 0.4)),
      trail = trailOf(site, Math.max(0.05, R * 0.25), R * 0.5, R * 0.6),
      near = nearness(trail.points, R * 1.2),
      area = trail.length * R * 2 + Math.PI * R * R,
      gap = Math.max(CELL * (o.room ?? 1) * s, Math.sqrt(area / MOST)),
      [ax, az] = trail.points[0],
      [x0, x1, z0, z1] = trail.points.reduce(
        ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)],
        [1e9, -1e9, 1e9, -1e9],
      ),
      puts: Put[] = [],
      deep = gap * 0.87,
      grid = dice(site.seed * 67 + 21)();
    /* 格子从起笔的地方数起，每一格有自己的随机数：田接着往前画，前面种好的不挪 */
    for (let j = Math.floor((z0 - R - az) / deep); j * deep <= z1 + R - az; j++)
      for (let i = Math.floor((x0 - R - ax) / gap) - 1; i * gap <= x1 + R - ax; i++) {
        const r = luckOf(site.seed + 21, i, j),
          px = ax + (i + (j & 1) * 0.5 + r.of(-0.22, 0.22)) * gap,
          pz = az + (j + grid) * deep + r.of(-0.22, 0.22) * gap,
          far = near(px, pz),
          luck = r(),
          yaw = r() * 6.28,
          kind = Math.floor(r() * 6),
          tone = r.of(0.95, 1.05);
        if (far > R * 0.89) continue;
        /* 田边上的矮一点，外形是圆的，不是切出来的 */
        const k = s * (0.94 + luck * 0.1) * (1 - 0.16 * smooth(0.6, 1, far / R));
        puts.push({
          piece: kind,
          m: place([px, 0, pz], yaw, [s, k, s]),
          tint: [tone, tone, tone * r.of(0.96, 1.04)],
        });
      }
    if (!puts.length) puts.push({ piece: site.seed % 6, m: place([ax, 0, az], site.yaw, s) });
    /* 从起笔的地方往外长 */
    puts.sort(
      (p, q) =>
        Math.hypot(p.m.elements[12] - ax, p.m.elements[14] - az) -
        Math.hypot(q.m.elements[12] - ax, q.m.elements[14] - az),
    );
    const feet: Foot[] = [],
      hop = Math.max(1, Math.round((R * 0.8) / trail.step));
    for (let i = 0; i < trail.points.length; i += hop) {
      const [x, z] = trail.points[i];
      /* 底下的草只剪短一点：把细秆的下半截盖住，看上去就是一片穗浮在绿上 */
      feet.push({ x, z, rx: R * 0.92, rz: R * 0.92, clear: 0, trim: 0.25, dark: 0.12 });
    }
    return { puts, feet };
  },
});

/** 一根细秆：两片窄窄的三角交叉着，底下插在草里收成一点。跟着穗一起晃 */
export const straw = (
  into: Leafy,
  o: { from: T.Vector3; to: T.Vector3; fat: number; low: T.Color; high: T.Color; luck: number; sway: number },
) => {
  for (const a of [o.luck * 3, o.luck * 3 + 1.5708]) {
    const side = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      n = new T.Vector3(-side.z, 0.8, side.x).normalize(),
      put = (p: T.Vector3, s: number, c: T.Color) =>
        into.put(
          { p: [p.x + side.x * s, p.y, p.z + side.z * s], n: [n.x, n.y, n.z], ink: c },
          [p.x, p.y, p.z],
          o.sway,
          0,
          o.luck,
        );
    into.tri(put(o.from, 0, o.low), put(o.to, o.fat * 0.8, o.high), put(o.to, -o.fat * 0.8, o.high));
  }
};
/**
 * 一颗麦粒：胖胖的小椭圆。正中鼓起来、最亮，边上一圈往后收、暗一点，哪边看都是圆的。
 * 底圆头尖，五个面就够；远一点两个
 */
export const grain = (
  into: Leafy,
  o: {
    at: T.Vector3;
    along: T.Vector3;
    out: T.Vector3;
    long: number;
    fat: number;
    low: T.Color;
    high: T.Color;
    hub: V3;
    luck: number;
    sway: number;
    detail: Detail;
  },
) => {
  const side = new T.Vector3().crossVectors(o.along, o.out).normalize(),
    put = (t: number, s: number, up: number, k: number) => {
      const p = o.at
          .clone()
          .addScaledVector(o.along, o.long * t)
          .addScaledVector(side, o.fat * s)
          .addScaledVector(o.out, o.fat * up),
        /* 受光跟着整根穗走，每颗自己只偏一点：粒和粒靠边上那圈暗色分开，不靠棱角 */
        n = o.out
          .clone()
          .multiplyScalar(0.55)
          .addScaledVector(side, s * 0.28)
          .addScaledVector(o.along, (t - 0.5) * 0.3)
          .add(new T.Vector3(0, 0.8, 0))
          .normalize();
      return into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: blend(o.low, o.high, k), side: BLOOM },
        o.hub,
        o.sway,
        t * 0.4,
        o.luck,
      );
    };
  if (o.detail) {
    const [a, b, c, d] = [
      put(0, 0, 0.1, 0.1),
      put(0.42, 1, 0, 0.6),
      put(1, 0, 0.1, 0.95),
      put(0.42, -1, 0, 0.6),
    ];
    into.tri(a, b, c);
    into.tri(a, c, d);
    return;
  }
  const ridge = put(0.46, 0, 0.72, 1),
    rim = [
      put(0, -0.5, 0.05, 0.12),
      put(0, 0.5, 0.05, 0.12),
      put(0.46, 1, -0.1, 0.5),
      put(1, 0, 0.05, 0.85),
      put(0.46, -1, -0.1, 0.5),
    ];
  rim.forEach((p, i) => into.tri(ridge, p, rim[(i + 1) % rim.length]));
};

/** 麦田：密密的金黄麦穗，一颗颗麦粒斜着包上去，顶上几根芒，都往一边微微低着头 */
export const wheat = spread({
  id: "wheat-field",
  name: "麦田",
  mood: ["farm", "village", "valley"],
  plain: 45,
  styles: [
    { name: "青麦", values: { ripe: 0.12, nod: 0.12 }, wild: 33 },
    { name: "大麦", values: { awn: 2.2, nod: 0.7, ear: 0.9 }, wild: 10 },
    { name: "夹着花", values: { blooms: 0.5 }, wild: 12 },
  ],
  each: 5,
  room: 1.07,
  rows: { pitch: 0.31, hop: 0.16, fat: 0.26 },
  low: (v) => {
    const mix = (a: string, b: string, k: number) =>
      "#" + blend(dye(a), dye(b), k * num(v, "ripe")).getHexString();
    return [mix("#5f9a50", "#8fae58", 0.7), mix("#9cc764", str(v, "straw"), 0.62)];
  },
  knobs: [
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.26,
      max: 0.9,
      step: 0.02,
      at: 0.5,
      u: "米",
      d: 2,
      roam: [0.38, 0.66],
    },
    {
      t: "num",
      key: "dense",
      name: "多密",
      min: 0.4,
      max: 2,
      step: 0.1,
      at: 1,
      u: "倍",
      d: 1,
      roam: [0.8, 1.1],
    },
    {
      t: "num",
      key: "ear",
      name: "麦穗多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.3],
    },
    {
      t: "num",
      key: "uneven",
      name: "高矮差多少",
      min: 0,
      max: 0.5,
      step: 0.02,
      at: 0.16,
      d: 2,
      roam: [0.05, 0.34],
    },
    { t: "num", key: "nod", name: "低头多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.15, 0.8] },
    { t: "num", key: "leaf", name: "叶子多长", min: 0, max: 1.6, step: 0.05, at: 0.9, u: "倍", d: 2 },
    { t: "num", key: "ripe", name: "熟了几成", min: 0, max: 1, step: 0.05, at: 1, d: 2, roam: [0.7, 1.3] },
    {
      t: "num",
      key: "awn",
      name: "麦芒多长",
      min: 0,
      max: 3,
      step: 0.1,
      at: 0.5,
      u: "倍",
      d: 1,
      roam: [0.3, 0.8],
    },
    { t: "num", key: "blooms", name: "夹着几朵花", min: 0, max: 1, step: 0.05, at: 0, d: 2 },
    { t: "col", key: "wild", name: "野花", at: "#ea6a4f", roam: ["#ea6a4f", "#7a92e0"] },
    ...dyes(
      "ripe",
      [
        ["gold", "熟的麦穗"],
        ["straw", "熟的秆和叶"],
      ],
      ["#f5cd68", "#dcc06c"],
      [
        /* 浅一点、红一点 */
        ["#f9e09a", "#e6d38e"],
        ["#eab35e", "#cfa963"],
      ],
      2,
    ),
    { t: "col", key: "green", name: "没熟的绿", at: "#96bd62" },
  ],
  plant(into, v, at, detail, seed, order) {
    const r = dice(seed * 13 + 5),
      ripe = num(v, "ripe"),
      green = dye(str(v, "green")),
      gold = blend(green, dye(str(v, "gold")), ripe),
      stem = blend(green, dye(str(v, "straw")), ripe),
      deep = blend(gold, dye(ripe > 0.5 ? "#cf8636" : "#4f8d52"), 0.6),
      light = blend(gold, dye("#fff0b4"), 0.42),
      H = num(v, "high") * (1 - num(v, "uneven") * r()),
      L = 0.18 * num(v, "ear") * r.of(0.9, 1.1),
      nod = num(v, "nod"),
      /* 大致往一个方向低头，一片田才齐 */
      a = 0.6 + r.of(-0.7, 0.7),
      lean = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      top = at
        .clone()
        .addScaledVector(lean, 0.05 * nod)
        .setY(Math.max(0.1, H - L * 0.8)),
      dir = lean
        .clone()
        .multiplyScalar(0.12 + 0.75 * nod)
        .add(new T.Vector3(0, 1, 0))
        .normalize(),
      luck = r(),
      far = detail === 2;
    straw(into, {
      from: at,
      to: top.clone().addScaledVector(dir, L * 0.1),
      fat: far ? 0.008 : 0.0068,
      low: blend(stem, dye("#7fae58"), 0.6),
      high: stem,
      luck,
      sway: 1.15,
    });
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir),
      hub: V3 = [top.x, top.y, top.z],
      turn = r() * 6.28;
    if (far) {
      /* 远处一根穗就是一颗胖梭子 */
      spun(into, {
        at: top,
        dir,
        hub: top,
        luck,
        sway: 1.15,
        line: [
          [0, 0],
          [L * 0.2, L * 0.42],
          [0, L * 1.1],
        ],
        around: 4,
        ink: (row, _a, up) =>
          blend(blend(deep, gold, 0.35 + row * 0.3), light, row * 0.3 + Math.max(0, up) * 0.2),
        own: 0.75,
      });
    } else {
      /* 麦粒一层两颗，层和层之间转一直角：从哪边看都是左一颗、右一颗，中间再压一颗 */
      const n = 7;
      for (let k = 0; k < n; k++) {
        const last = k === n - 1,
          t = last ? 1 : Math.floor(k / 2) / 3,
          b = turn + Math.floor(k / 2) * 1.5708 + (k % 2) * 3.1416 + r.of(-0.14, 0.14),
          out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
          /* 中间的胖，往顶上收 */
          fat = 1 - 0.34 * t ** 1.6,
          tilt = last ? 0.06 : 0.42 - 0.14 * t,
          along = out.clone().multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt)).applyQuaternion(q),
          face = out.clone().multiplyScalar(Math.cos(tilt)).setY(-Math.sin(tilt)).applyQuaternion(q);
        grain(into, {
          at: top
            .clone()
            .addScaledVector(dir, L * 0.6 * t)
            .addScaledVector(out.clone().applyQuaternion(q), last ? 0 : L * 0.05),
          along,
          out: face,
          long: L * 0.36 * (0.78 + 0.22 * fat),
          fat: L * 0.126 * fat * (detail ? 1.1 : 1),
          low: deep,
          high: blend(gold, light, 0.3 + 0.55 * t + r.of(-0.12, 0.12)),
          hub,
          luck,
          sway: 1.15,
          detail,
        });
      }
      /* 芒：顶上散开的几根细须，一根一个面 */
      const awn = num(v, "awn"),
        hairs = awn > 1.7 ? 4 : awn < 0.05 ? 0 : 2;
      for (let k = 0; k < hairs; k++) {
        const b = turn + k * 2.4,
          out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
          root = top
            .clone()
            .addScaledVector(dir, L * (0.62 + 0.1 * k))
            .addScaledVector(out.clone().applyQuaternion(q), L * 0.06),
          tip = root
            .clone()
            .addScaledVector(
              out.clone().multiplyScalar(0.3).setY(1).applyQuaternion(q).normalize(),
              L * r.of(0.6, 0.8) * awn,
            ),
          wide = new T.Vector3(-out.z, 0, out.x).multiplyScalar(0.0062),
          put = (p: T.Vector3, c: T.Color, t: number) =>
            into.put({ p: [p.x, p.y, p.z], n: [out.x * 0.3, 0.95, out.z * 0.3], ink: c }, hub, 1.15, t, luck);
        into.tri(
          put(root.clone().add(wide), gold, 0.3),
          put(root.sub(wide), gold, 0.3),
          put(tip, light, 0.6),
        );
      }
    }
    /* 麦子里夹着的野花：红的是虞美人，蓝的是矢车菊。几丛里才有一朵，比麦穗矮一点点 */
    if (order === 1 && r.at(33) < num(v, "blooms")) {
      const a2 = r.at(34) * 6.28,
        up = H * r.of(0.82, 1),
        head = at
          .clone()
          .add(new T.Vector3(Math.cos(a2) * 0.06, 0, Math.sin(a2) * 0.06))
          .setY(up),
        wild = str(v, "wild");
      straw(into, {
        from: at,
        to: head,
        fat: 0.006,
        low: dye("#5f9a50"),
        high: dye("#8fb862"),
        luck,
        sway: 1.15,
      });
      blossom(into, {
        at: head,
        dir: new T.Vector3(Math.cos(a2) * 0.45, 1, Math.sin(a2) * 0.45).normalize(),
        root: head.clone().setY(up - 0.03),
        hub: head,
        size: 0.062,
        petals: 5,
        ink: {
          petal: "#" + blend(dye(wild), dye("#8f2f4a"), 0.25).getHexString(),
          tip: wild,
          eye: "#f0cf62",
          calyx: "#7fae58",
        },
        detail: far ? 2 : 1,
        sway: 1.15,
        seed: seed + 7,
      });
    }
    const long = num(v, "leaf");
    if (long < 0.05 || order % 5 || far) return;
    const b = r() * 6.28,
      out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
      up = r.of(0.35, 0.7),
      along = out.clone().multiplyScalar(Math.sin(up)).setY(Math.cos(up));
    blade(
      into,
      {
        outline: SHAPES.strap,
        length: 1,
        half: 0.15,
        rise: -0.5,
        curl: 0.06,
        cup: 0.1,
        rows: 0,
        fold: 0.03,
      },
      { root: blend(stem, dye("#6b8f4c"), 0.3), tip: blend(stem, light, 0.3) },
      facing(
        at.clone().setY(H * r.of(0.1, 0.3)),
        along,
        out.clone().multiplyScalar(-Math.cos(up)).setY(Math.sin(up)),
        0.27 * long * r.of(0.85, 1.15),
      ),
      { hub: at, puff: new T.Vector3(out.x * 0.4, 0.9, out.z * 0.4).normalize(), own: 0.4, soft: true, luck },
    );
  },
});

/** 一朵四瓣小黄花：四个圆瓣，瓣和瓣之间凹进去、深一点；瓣边往上翘，花心陷下去 */
const four = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    low: T.Color;
    high: T.Color;
    hub: V3;
    luck: number;
    turn: number;
    detail: Detail;
  },
) => {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    put = (a: number, d: number, y: number, c: T.Color) => {
      const p = new T.Vector3(Math.cos(a) * d, y, Math.sin(a) * d)
          .multiplyScalar(o.size)
          .applyQuaternion(q)
          .add(o.at),
        /* 受光的朝向跟着整团走，再往瓣尖那边偏一点：每瓣自己有明有暗 */
        n = new T.Vector3(Math.cos(a) * d * 0.5, 1, Math.sin(a) * d * 0.5)
          .applyQuaternion(q)
          .add(new T.Vector3(0, 0.75, 0))
          .normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, o.hub, 1.1, 0.2, o.luck);
    },
    mid = put(0, 0, -0.06, o.low);
  /* 四瓣各是一个圆片，瓣和瓣之间一道缝直开到花心旁边：几米外、再远一点，一瓣少几个点 */
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + o.turn,
      tone = o.high.clone().multiplyScalar(k % 2 ? 1.03 : 0.95),
      neck = blend(o.low, tone, 0.6),
      rim =
        o.detail === 2
          ? [put(a + 0.62, 0.74, 0.1, tone), put(a, 1.08, 0.18, tone), put(a - 0.62, 0.74, 0.1, tone)]
          : [
              put(a + 0.64, 0.5, 0.02, neck),
              put(a + 0.42, 0.92, 0.1, tone),
              ...(o.detail ? [] : [put(a, 1.06, 0.14, tone)]),
              put(a - 0.42, 0.92, 0.1, tone),
              put(a - 0.64, 0.5, 0.02, neck),
            ];
    for (let j = 0; j + 1 < rim.length; j++) into.tri(mid, rim[j], rim[j + 1]);
  }
};
/** 油菜花田：一片黄，每枝顶上小黄花挤成圆圆的一团，底下几片宽叶 */
export const rapeseed = spread({
  id: "rapeseed-field",
  name: "油菜花田",
  mood: ["farm", "village", "valley", "festival"],
  each: 4,
  room: 1.38,
  rows: { pitch: 0.36, hop: 0.19, fat: 0.36 },
  low: (v) => [str(v, "main"), str(v, "light")],
  knobs: [
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.26,
      max: 0.9,
      step: 0.02,
      at: 0.48,
      u: "米",
      d: 2,
      roam: [0.36, 0.62],
    },
    {
      t: "num",
      key: "dense",
      name: "多密",
      min: 0.4,
      max: 2,
      step: 0.1,
      at: 1,
      u: "倍",
      d: 1,
      roam: [0.7, 1.1],
    },
    {
      t: "num",
      key: "head",
      name: "花团多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    { t: "num", key: "blooms", name: "一枝几朵花", min: 2, max: 10, step: 1, at: 4, d: 0, roam: [3, 5] },
    {
      t: "num",
      key: "uneven",
      name: "高矮差多少",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0.24,
      d: 2,
      roam: [0.08, 0.45],
    },
    { t: "num", key: "leaf", name: "叶子多大", min: 0, max: 1.8, step: 0.05, at: 1, u: "倍", d: 2 },
    ...dyes(
      "bloom",
      [
        ["yellow", "花"],
        ["bud", "顶上的花苞"],
      ],
      ["#fbdc4a", "#c3cf5b"],
      [
        /* 彩色油菜花：奶白、粉、橙黄、柠黄 */
        ["#fdf3d8", "#cbd58a"],
        ["#f5b3bd", "#c9b387"],
        ["#f9b95c", "#cfc25c"],
        ["#fbe880", "#c8d670"],
      ],
      7,
    ),
    ...inkKnobs({ deep: "#4b8c5a", main: "#7fb45e", light: "#b5d676" }, [GREENS.cool]),
  ],
  plant(into, v, at, detail, seed, order) {
    const r = dice(seed * 17 + 11),
      far = detail === 2,
      ink = inkOf(v),
      yellow = dye(str(v, "yellow")),
      low = blend(yellow, dye("#d99a2e"), 0.36),
      light = blend(yellow, dye("#fff6b8"), 0.36),
      H = num(v, "high") * (1 - num(v, "uneven") * r()),
      S = 0.05 * num(v, "head"),
      a = r() * 6.28,
      /** 花团的正中 */ top = at
        .clone()
        .add(new T.Vector3(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03))
        .setY(Math.max(0.1, H - S * 1.3)),
      luck = r(),
      hub: V3 = [top.x, top.y, top.z],
      n = Math.max(2, Math.round(num(v, "blooms") * (far ? 0.6 : 1))),
      put = (p: T.Vector3, up: number, c: T.Color) => {
        const m = p
          .clone()
          .sub(top)
          .multiplyScalar(0.5 / S)
          .add(new T.Vector3(0, up, 0))
          .normalize();
        return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c }, hub, 1.1, 0.1, luck);
      };
    straw(into, {
      from: at,
      to: top.clone(),
      fat: far ? 0.0085 : 0.007,
      low: dye(ink.deep),
      high: dye(ink.main),
      luck,
      sway: 1.1,
    });
    /* 花和花之间看进去是暗一点的黄，一团才是一团 */
    const crown = put(top.clone().add(new T.Vector3(0, S * 0.95, 0)), 1, blend(low, yellow, 0.4)),
      belt = [0, 1, 2, 3].map((j) =>
        put(
          top
            .clone()
            .add(new T.Vector3(Math.cos(j * 1.5708) * S * 0.72, S * 0.1, Math.sin(j * 1.5708) * S * 0.72)),
          0.7,
          blend(low, yellow, 0.35),
        ),
      );
    if (!far) belt.forEach((p, j) => into.tri(crown, belt[(j + 1) % 4], p));
    /* 一朵朝天，其余围着它一圈，朝外斜着：合起来是圆圆的一团。花多了就再往下围 */
    for (let k = 0; k < n; k++) {
      const ring = Math.max(1, Math.min(n - 1, 5)),
        row = k ? 1 + Math.floor((k - 1) / ring) : 0,
        b = a + ((k - 1 + (row % 2) * 0.5) / ring) * 6.2832 + (k ? r.of(-0.16, 0.16) : 0),
        tilt = row === 0 ? 0.12 : row === 1 ? r.of(0.98, 1.22) : 1.75,
        out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        dir = out.clone().multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt));
      four(into, {
        at: top.clone().addScaledVector(dir, S * r.of(1.0, 1.14)),
        dir,
        size: S * r.of(1.0, 1.14) * (far ? 1.35 : 1),
        low: blend(low, yellow, 0.1),
        high: blend(yellow, light, 0.15 + 0.55 * Math.max(0, Math.cos(tilt)) + r.of(0, 0.2)),
        hub,
        luck,
        turn: r() * 6.28,
        detail,
      });
    }
    /* 顶上还没开的一颗小花苞 */
    if (!far)
      for (const side of [0]) {
        const b = a + 0.6 + side * 3.1416,
          out = new T.Vector3(Math.cos(b), 0, Math.sin(b));
        grain(into, {
          at: top
            .clone()
            .addScaledVector(out, S * 0.12)
            .add(new T.Vector3(0, S * 0.95, 0)),
          along: out
            .clone()
            .multiplyScalar(-0.1)
            .add(new T.Vector3(0, 1, 0))
            .normalize(),
          out,
          long: S * 0.82,
          fat: S * 0.3,
          low: dye(ink.main),
          high: dye(str(v, "bud")),
          hub,
          luck,
          sway: 1.1,
          detail: 1,
        });
      }
    /* 半腰以下的宽叶 */
    const size = num(v, "leaf");
    if (size < 0.05 || order % 4) return;
    for (let k = 0; k < 1; k++) {
      const b = a + 1 + k * 2.7 + r.of(-0.4, 0.4),
        out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        up = r.of(0.1, 0.55),
        along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up));
      blade(
        into,
        {
          outline: SHAPES.ovate,
          length: 1,
          half: 0.3,
          rise: -0.3,
          curl: 0.16,
          cup: 0.2,
          rows: 0,
          fold: 0.06,
        },
        toneOf(ink, r.of(0.35, 0.7), r),
        facing(
          at.clone().setY(H * r.of(0.24, 0.5)),
          along,
          out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
          0.19 * size * r.of(0.85, 1.15),
        ),
        {
          hub: at,
          puff: new T.Vector3(out.x * 0.35, 0.9, out.z * 0.35).normalize(),
          own: 0.35,
          soft: true,
          luck,
        },
      );
    }
  },
});

export default [wheat, rapeseed];
