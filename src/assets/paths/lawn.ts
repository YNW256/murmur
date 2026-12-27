import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import type { Lot } from "../../engine/things/lot";
import {
  num,
  str,
  type Asset,
  type Foot,
  type Laid,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { blossom } from "../shrubs/blossom";
import { rockInkOf, rockInks } from "../stones/rock";
import { cellAt, measure, trimTo } from "./cells";
import { courtOf, edging, FILL, floor, plates, spanIn, spread, type Bar } from "./court";
import { bedded, setting, sunk, YEARS } from "./sunk";
import { lighter, scatterSprouts, SPROUT, sprouts, verge } from "./sprout";
import { deck, fits, heading, luckOf, paces, track } from "../../engine/things/track";

type P = [number, number];
const FLOWERS = 4;
/** 缝里的小白花：一小丛叶子上面顶着两三朵。和小草一样做成一分米大，摆的时候再缩 */
export const flowerets = (petal: string): Piece[] =>
  sprouts(FLOWERS).map((s, i) => ({
    ...s,
    key: `floweret|${i}|${petal}`,
    make(detail) {
      const l = s.make(detail),
        r = dice(i * 59 + 37);
      for (let k = 0; k < 2 + (i % 2); k++) {
        const a = k * 2.3 + r() * 1.2,
          far = r.of(0.02, 0.055),
          root = new T.Vector3(Math.cos(a) * far * 0.3, 0.01, Math.sin(a) * far * 0.3),
          at = new T.Vector3(Math.cos(a) * far, r.of(0.075, 0.11), Math.sin(a) * far);
        blossom(l.leafy, {
          at,
          dir: new T.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(),
          size: 0.03 * r.of(0.85, 1.15),
          petals: 6,
          ink: { petal: "#f1dfe0", tip: petal, eye: "#f4c445", calyx: SPROUT.main },
          detail: detail ? 2 : 1,
          root,
          hub: root,
          sway: 0.4,
          seed: i * 7 + k,
        });
      }
      return l;
    },
  }));

/** 斜着断掉一个角 */
const chipped = (o: P[], seed: number): P[] =>
  o.flatMap((p, k): P[] => {
    if (k !== seed % 4) return [p];
    const [a, b] = [o[(k + 3) % 4], o[(k + 1) % 4]],
      [f, g] = [0.2 + (seed % 7) * 0.025, 0.2 + (seed % 5) * 0.035];
    return [
      [p[0] + (a[0] - p[0]) * f, p[1] + (a[1] - p[1]) * f],
      [p[0] + (b[0] - p[0]) * g, p[1] + (b[1] - p[1]) * g],
    ];
  });
/** 切好的石板角也磨掉了一点，边不全是直的 */
const squared = (o: P[], seed: number): P[] => {
  const r = dice(seed * 23 + 1);
  return o
    .flatMap((p, i, l): P[] =>
      [l[(i + l.length - 1) % l.length], l[(i + 1) % l.length]].map((q): P => {
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          cut = Math.min(0.3, r.of(0.006, 0.02) / long);
        return [p[0] + (q[0] - p[0]) * cut, p[1] + (q[1] - p[1]) * cut];
      }),
    )
    .map((p): P => [p[0] + r.of(-0.002, 0.002), p[1] + r.of(-0.002, 0.002)]);
};
/** 一块切好的方石板，嵌得和地差不多平 */
const tile = (worn: P[], up: number, seed: number, broken: boolean, ink: StoneInk, years: number): Piece => ({
  key: `lawn|${seed}|${years}|${up.toFixed(3)}|${broken}|${Object.values(ink).join()}|${worn.join(" ")}`,
  flat: true,
  alone: true,
  make(detail) {
    const l = lump(),
      r = dice(seed * 17 + 3);
    sunk(l.solid, {
      outline: worn,
      /* 切得方方正正的，歪得少 */
      bed: bedded(worn, { high: up, years, seed, lean: 0.8 }),
      years,
      ink,
      soil: "turf",
      seed,
      detail,
      lit: r.of(-0.6, 0.9),
      warm: r.of(-0.8, 0.8),
    });
    return l;
  },
});
/** 高出来的那侧，背着太阳的脚边有一点暗 */
const ground = (worn: P[], up: number, seed: number, years: number): Piece => ({
  ...setting(
    `lawn|${seed}|${up.toFixed(3)}|${years}|${worn[0].join()}`,
    worn,
    bedded(worn, { high: up, years, seed, lean: 0.8 }),
  ),
  alone: true,
});
/** 草缝石板：切得方方正正的石板一格格铺开，缝留得宽，短短的草从缝里长满，像一张绿格子。画成一圈就铺成一整片 */
export const lawnSlabs: Asset = {
  id: "lawn-slabs",
  name: "草缝石板",
  group: "path",
  place: "line",
  span: 0.36,
  fills: 0.3,
  knobs: [
    {
      t: "sel",
      key: "way",
      name: "怎么排",
      at: "grid",
      options: [
        ["grid", "一格一块"],
        ["brick", "错开半块"],
        ["checker", "隔一块空一块"],
      ],
      roam: ["grid", "grid", "brick", "checker"],
    },
    {
      t: "num",
      key: "size",
      name: "一块多大",
      min: 0.12,
      max: 0.6,
      step: 0.01,
      at: 0.24,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.18, 0.36],
    },
    {
      t: "num",
      key: "gap",
      name: "缝多宽",
      min: 0.01,
      max: 0.14,
      step: 0.005,
      at: 0.045,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.025, 0.08],
    },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.008,
      max: 0.06,
      step: 0.001,
      at: 0.034,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.028, 0.042],
    },
    {
      t: "num",
      key: "crooked",
      name: "摆得多歪",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.1, 0.7],
    },
    { t: "num", key: "chips", name: "缺角的", min: 0, max: 1, step: 0.05, at: 0.22, d: 2, roam: [0.05, 0.5] },
    { t: "num", key: "lost", name: "缺几块", min: 0, max: 0.6, step: 0.02, at: 0, d: 2, roam: [0, 0.12] },
    {
      t: "num",
      key: "grass",
      name: "缝里冒草",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.55,
      d: 2,
      roam: [0.25, 0.9],
    },
    { t: "num", key: "bloom", name: "缝里开小花", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0, 0.8] },
    FILL,
    {
      lot: true,
      t: "num",
      key: "rim",
      name: "压边多宽",
      min: 0,
      max: 0.24,
      step: 0.01,
      at: 0.09,
      u: "厘米",
      k: 100,
      d: 0,
    },
    {
      t: "col",
      key: "petal",
      name: "花瓣",
      at: "#fffaf0",
      roam: ["#fffaf0", "#fffaf0", "#f8c3cf", "#f6dc8c", "#cdbdea"],
    },
    ...rockInks(),
  ],
  staging: { as: ["path"], mood: ["garden", "village", "east", "town"], wide: 0.4 },
  /* 一块块石板之间本来就是草，只在整条路的两边长 */
  sown: {
    ...verge,
    around: (site, v, laid) =>
      laid.lot ? verge.around!(site, v, laid) : [{ line: site.points, r: site.r * 1.02 }],
  },
  pieces: (v) => flowerets(str(v, "petal")),
  lay(site, v, world) {
    const lot = courtOf(site, v, world, 0.3);
    if (lot) {
      /* 草坡外围的草剪不到那么短，石板的四个角也得拦住，不然草会从石板上穿出来 */
      const tall = (world.plot?.edge?.(...lot.out(lot.mid.x, lot.mid.z)) ?? 9) < 0.4;
      return spread("lawn-slabs" + (tall ? "+" : ""), site, v, lot, (bar) =>
        court(lot, site.seed, v, tall, bar),
      );
    }
    const t = track(site, { round: site.r * 0.85, least: 0 }),
      way = str(v, "way"),
      gap = num(v, "gap"),
      h = num(v, "thick"),
      ink = rockInkOf(v),
      years = num(v, "years"),
      crooked = num(v, "crooked"),
      /* 摆得歪的，也就高高低低 */
      uneven = crooked * 1.15,
      /* 横着正好排整数块。隔一空一的要单数，左右才对称 */
      fit = Math.max(1, Math.round((site.r * 2) / num(v, "size"))),
      cols = way === "checker" && fit % 2 === 0 ? fit + (fit * num(v, "size") > site.r * 2 ? -1 : 1) : fit,
      W = (site.r * 2) / Math.max(1, cols),
      puts: Put[] = [],
      own: Piece[] = [],
      feet: Foot[] = [],
      spots: P[] = [],
      rows = Math.max(1, Math.round(t.length / W)),
      done: P[][] = [];
    for (let i = 0; i < rows; i++)
      for (let j = way === "brick" && i % 2 ? -1 : 0; j < cols; j++) {
        if (way === "checker" && (i + j) % 2) continue;
        const r = luckOf(site.seed + 101, i, j + 2),
          half = way === "brick" && i % 2 ? 0.5 : 0,
          lo = Math.max(0, j + half) * W - site.r + gap / 2,
          hi = Math.min(cols, j + 1 + half) * W - site.r - gap / 2,
          s0 = i * W + gap / 2,
          s1 = (i + 1) * W - gap / 2,
          luck = r(),
          tip = 0.012 * uneven,
          tilt = [r.of(-tip, tip), r.of(-tip, tip)],
          up = h * (1 + (r() - 0.5) * 0.6 * uneven),
          hue = (r() - 0.5) * 0.45,
          seed = Math.floor(r() * 9973),
          broken = r() < num(v, "chips"),
          turn = (r() - 0.5) * 0.16 * crooked,
          mid = t.at((s0 + s1) / 2, (lo + hi) / 2),
          yaw = heading(mid.dx, mid.dz),
          [c, q] = [Math.cos(yaw), Math.sin(yaw)],
          /* 四个角沿着路弯过来，弯道外侧宽、里侧窄 */
          o = (
            [
              [s0, lo],
              [s1, lo],
              [s1, hi],
              [s0, hi],
            ] as P[]
          ).map(([s, d]): P => {
            const p = t.at(s, d),
              x = p.x - mid.x,
              z = p.z - mid.z,
              k = 1 - r() * 0.03 * crooked,
              [u, w] = [(x * c - z * q) * k, (x * q + z * c) * k];
            return [
              Math.round((u * Math.cos(turn) - w * Math.sin(turn)) * 500) / 500,
              Math.round((u * Math.sin(turn) + w * Math.cos(turn)) * 500) / 500,
            ];
          }),
          wide = Math.min(o[1][0] - o[0][0], o[2][0] - o[3][0], o[3][1] - o[0][1], o[2][1] - o[1][1]);
        if (hi - lo < W * 0.3 || wide < W * 0.25) continue;
        /* 铺到广场、水边了：照着那里切齐，剩得多的才留 */
        if (site.keep && site.keep(mid.x, mid.z) < W * 0.75) {
          const left = trimTo(
              o.map(([x, z]): P => [mid.x + x * c + z * q, mid.z - x * q + z * c]),
              site.keep,
            ),
            m = left.length > 2 ? measure(left) : undefined;
          if (!m || m.area < W * W * 0.28 || !fits(world, m.x, m.z, 0.02)) continue;
          const cut = cellAt(left, m, 0).o.map(([x, z]): P => [
            Math.round((x * c - z * q) * 500) / 500,
            Math.round((x * q + z * c) * 500) / 500,
          ]);
          own.push(tile(cut, up, seed, false, ink, years));
          puts.push({
            piece: FLOWERS + own.length - 1,
            m: place([m.x, 0, m.z], yaw, 1, tilt[0], tilt[1]),
            lie: true,
            tint: [1 + hue * 0.12, 1 + hue * 0.05, 1 - hue * 0.12],
          });
          own.push(ground(cut, up, seed, years));
          puts.push({ piece: FLOWERS + own.length - 1, m: puts[puts.length - 1].m, lie: true });
          const [rx, rz] = [0, 1].map((k) => Math.max(...cut.map((p) => Math.abs(p[k]))) * 0.86 - 0.02);
          if (rx > 0.02 && rz > 0.02) feet.push({ x: m.x, z: m.z, rx, rz, yaw, bare: 0, dark: 0.25 });
          continue;
        }
        if (!fits(world, mid.x, mid.z, W * 0.42)) continue;
        /* 自己绕回来的地方，后来的让 */
        if (done.some((l) => l.some(([x, z]) => Math.hypot(x - mid.x, z - mid.z) < W * 0.52))) continue;
        if (luck < num(v, "lost")) {
          for (let k = 0; k < 4; k++) spots.push([mid.x + r.of(-0.3, 0.3) * W, mid.z + r.of(-0.3, 0.3) * W]);
          continue;
        }
        done.push([[mid.x, mid.z]]);
        /* 缺角的：真的斜着断掉一个角 */
        const worn = squared(broken ? chipped(o, seed) : o, seed);
        own.push(tile(worn, up, seed, broken, ink, years));
        puts.push({
          piece: FLOWERS + own.length - 1,
          m: place([mid.x, 0, mid.z], yaw, 1, tilt[0], tilt[1]),
          lie: true,
          tint: [1 + hue * 0.12, 1 + hue * 0.05, 1 - hue * 0.12],
        });
        own.push(ground(worn, up, seed, years));
        puts.push({ piece: FLOWERS + own.length - 1, m: puts[puts.length - 1].m, lie: true });
        /* 方的占地用几个椭圆拼：中间一个大的，四个角各一个小的，草才不会从石板里穿出来 */
        const a = (hi - lo) / 2,
          b = (s1 - s0) / 2,
          foot = (x: number, z: number, rx: number, rz: number): Foot => ({
            x: mid.x + x * c + z * q,
            z: mid.z - x * q + z * c,
            rx,
            rz,
            yaw,
            bare: 0,
            dark: 0.25,
            firm: true,
          });
        /* 比石板小一圈：土边是毛的，会往外渗，缝里就不绿了 */
        feet.push(foot(0, 0, Math.max(b * 0.5, b - 0.014), Math.max(a * 0.5, a - 0.014)));
        for (const [x, z] of o) feet.push(foot(x * 0.66, z * 0.66, b * 0.2, a * 0.2));
        /* 缝里能长草的地方：角上和边上 */
        o.forEach(([x, z], k) => {
          const [x1, z1] = o[(k + 1) % 4],
            f = r(),
            out = 1 + gap / W;
          for (const [u, w] of [
            [x * out, z * out],
            [(x + (x1 - x) * f) * out, (z + (z1 - z) * f) * out],
          ])
            if (r() < 0.42) spots.push([mid.x + u * c + w * q, mid.z - u * q + w * c]);
        });
      }
    const free = spots.filter(([x, z]) => fits(world, x, z, 0.02)),
      bloom = num(v, "bloom") * 0.42;
    const green = scatterSprouts(free, { many: num(v, "grass"), size: 0.42, seed: site.seed });
    for (const [x, z] of free) {
      const r = luckOf(site.seed + 5, Math.round(x * 40), Math.round(z * 40));
      if (r() > bloom) continue;
      puts.push({
        piece: Math.floor(r() * FLOWERS),
        m: place([x, 0, z], r() * 6.283, r.of(0.5, 0.78)),
        lie: true,
        tint: r.of(0.96, 1.05),
      });
    }
    /* 整条路上的草都剪短，石板才露得出来 */
    for (const d of paces(rows * W, site.r * 0.7)) {
      const p = t.at(d);
      feet.push({ x: p.x, z: p.z, rx: site.r * 1.02, rz: site.r * 1.02, clear: 0, trim: 0.94 });
    }
    return { puts, own, feet, skirt: { spots: green }, blocks: deck({ ...t, length: rows * W }, site.r, h) };
  },
};

/**
 * 一整片草缝石板：格子顺着地的长边摆正，横竖都正好排整数块；
 * 碰到边的照着边切齐，剩不到小半块的就空着长草。全用自己的坐标，见 court.ts
 */
const court = (lot: Lot, seed: number, v: Values, tall: boolean, bar?: Bar): Laid => {
  const way = str(v, "way"),
    gap = num(v, "gap"),
    h = num(v, "thick"),
    ink = rockInkOf(v),
    years = num(v, "years"),
    crooked = num(v, "crooked"),
    uneven = crooked * 1.15,
    rim = Math.min(num(v, "rim"), lot.most * 0.3),
    inner = rim > 0.03 ? rim + gap * 0.7 : 0,
    face = lot.axis,
    c = Math.cos(face),
    s = Math.sin(face),
    { mid } = lot,
    size = spanIn(lot, face, inner),
    /** 横着、竖着各排几块。隔一空一的要单数，左右才对称 */
    count = (long: number) => {
      const n = Math.max(1, Math.round((long + gap) / Math.min(num(v, "size") + gap * 0.3, lot.most * 1.2)));
      return way === "checker" && n % 2 === 0 ? n + 1 : n;
    },
    [na, nb] = [count(size.a1 - size.a0), count(size.b1 - size.b0)],
    /* 最外面那两排的外边正好贴着边，缝只留在中间 */
    [A, B] = [(size.a1 - size.a0 + gap) / na, (size.b1 - size.b0 + gap) / nb],
    out = (a: number, b: number): P => [mid.x + a * c + b * s, mid.z - a * s + b * c],
    deep = (x: number, z: number) => {
      const d = lot.deep(x, z) - inner;
      return bar ? Math.min(d, bar(x, z)) : d;
    },
    puts: Put[] = [],
    tiles: Piece[] = [],
    feet: Foot[] = [],
    spots: P[] = [],
    MORE = FLOWERS,
    mm = (o: P[]) => o.map((p): P => [Math.round(p[0] * 500) / 500, Math.round(p[1] * 500) / 500]),
    known = new Map<string, number>(),
    /** 放一块：o 是绕着自己中心、转正了的轮廓。整块的只备几种，挑着用：一大片几百块也不沉 */
    lay = (
      o: P[],
      x: number,
      z: number,
      yaw: number,
      r: ReturnType<typeof luckOf>,
      whole: boolean,
      low = 1,
    ) => {
      const tip = 0.01 * uneven,
        tilt = [r.of(-tip, tip), r.of(-tip, tip)],
        rise = (r() - 0.5) * 0.5 * uneven,
        hue = (r() - 0.5) * 0.45,
        broken = whole && r() < num(v, "chips"),
        kind = Math.floor(r() * (broken ? 8 : 12)),
        /* 错开半块的那种，两头的半块单算 */
        name = whole ? `${broken}${kind}|${Math.max(...o.map((p) => p[0])).toFixed(2)}` : "",
        flip = whole && r() < 0.5 ? Math.PI : 0;
      let piece = known.get(name);
      if (piece === undefined) {
        const own = whole ? luckOf(seed + 107, kind, +broken) : r,
          seedOf = Math.floor(own() * 9973),
          shape = mm(
            whole
              ? o.map(([a, b]): P => [a * (1 - own() * 0.035 * crooked), b * (1 - own() * 0.035 * crooked)])
              : o,
          );
        piece = MORE * 2 + tiles.length;
        tiles.push(
          tile(squared(broken ? chipped(shape, seedOf) : shape, seedOf), h * low, seedOf, broken, ink, years),
        );
        if (whole) known.set(name, piece);
      }
      puts.push({
        piece,
        m: place(
          [x, h * rise, z],
          yaw + flip + (r() - 0.5) * 0.1 * crooked * (whole ? 1 : 0.3),
          1,
          tilt[0],
          tilt[1],
        ),
        lie: true,
        tint: [1 + hue * 0.12, 1 + hue * 0.05, 1 - hue * 0.12],
      });
      const [rx, rz] = [0, 1].map((k) => Math.max(...o.map((p) => Math.abs(p[k]))));
      /* 比石板小一圈，土边才不会渗到缝里。切过的不是方的，再小一点 */
      const k = whole ? 1 : 0.86,
        foot = { x, z, dark: 0.25, ...(tall ? { trim: 0.94 } : {}) };
      if (rx < 0.035 || rz < 0.02) return;
      /* 草坡外围：两条对角各一道细长的，四个角就都拦住了 */
      if (tall && whole) {
        for (const q of [1, -1])
          feet.push({
            ...foot,
            rx: Math.hypot(rx, rz) - 0.03,
            rz: 0.03,
            yaw: yaw + q * Math.atan2(rz, rx),
            bare: 0.025,
          });
        return;
      }
      feet.push({
        ...foot,
        rx: Math.max(0.02, rx * k - 0.02),
        rz: Math.max(0.015, rz * k - 0.02),
        yaw,
        bare: 0,
      });
      /* 地块上的草剪得矮，角上露不出来；可野花高，块数不多的时候角上也占住 */
      if (!whole || na * nb > 72) return;
      const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)];
      for (const [u, w] of [
        [0.7, 0.7],
        [-0.7, 0.7],
        [0.7, -0.7],
        [-0.7, -0.7],
      ])
        feet.push({
          ...foot,
          x: x + u * rx * cs + w * rz * sn,
          z: z - u * rx * sn + w * rz * cs,
          rx: rx * 0.2,
          rz: rz * 0.2,
          yaw,
          bare: 0,
        });
    };
  if (inner)
    for (const e of edging(
      lot,
      rim,
      gap * 0.35,
      (i) => num(v, "size") * (0.86 + 0.3 * luckOf(seed + 17, i)()),
      {
        out: 0.004,
        turn: 0.36,
      },
    )) {
      if (bar && bar(e.x, e.z) < rim * 0.6) continue;
      const yaw = heading(-e.nz, e.nx),
        [q, w] = [Math.cos(yaw), Math.sin(yaw)];
      lay(
        e.o.map(([x, z]): P => [x * q - z * w, x * w + z * q]),
        e.x,
        e.z,
        yaw,
        luckOf(seed + 18, e.no),
        false,
        0.92,
      );
    }
  for (let j = 0; j < nb; j++)
    for (let i = way === "brick" && j % 2 ? -1 : 0; i < na; i++) {
      if (way === "checker" && (i + j) % 2) continue;
      const r = luckOf(seed + 101, i, j),
        half = way === "brick" && j % 2 ? 0.5 : 0,
        a0 = size.a0 + Math.max(0, i + half) * A,
        a1 = size.a0 + Math.min(na, i + 1 + half) * A - gap,
        b0 = size.b0 + j * B,
        b1 = b0 + B - gap;
      if (a1 - a0 < A * 0.25) continue;
      const full = [out(a0, b0), out(a1, b0), out(a1, b1), out(a0, b1)],
        whole = full.every(([x, z]) => deep(x, z) > -0.006),
        left = whole ? full : trimTo(full, deep);
      if (left.length < 3) continue;
      const m = measure(left),
        share = m.area / ((A - gap) * (B - gap));
      /* 剩不到小半块、又细又长的不要，那里就让给草 */
      if (share < 0.3) continue;
      if (r() < num(v, "lost")) {
        for (let k = 0; k < 4; k++) spots.push([m.x + r.of(-0.3, 0.3) * A, m.z + r.of(-0.3, 0.3) * B]);
        continue;
      }
      const o = cellAt(left, m, 0).o.map(([x, z]): P => [x * c - z * s, x * s + z * c]);
      if (
        Math.min(...[0, 1].map((k) => Math.max(...o.map((p) => p[k])) - Math.min(...o.map((p) => p[k])))) <
        0.05
      )
        continue;
      lay(o, m.x, m.z, face, r, whole);
      /* 缝里能长草的地方：格子的角上，和边的中间 */
      for (const [a, b] of [
        [a1 + gap / 2, b1 + gap / 2],
        [a0 + (a1 - a0) * r(), b1 + gap / 2],
        [a1 + gap / 2, b0 + (b1 - b0) * r()],
      ])
        if (r() < 0.62) spots.push(out(a, b));
    }
  if (way === "checker")
    for (let j = 0; j < nb; j++)
      for (let i = 0; i < na; i++) {
        if ((i + j) % 2 === 0) continue;
        const r = luckOf(seed + 103, i, j);
        for (let k = 0; k < 2; k++)
          spots.push(out(size.a0 + (i + r.of(0.2, 0.75)) * A, size.b0 + (j + r.of(0.2, 0.75)) * B));
      }
  const free = spots.filter(([x, z]) => deep(x, z) > 0.012),
    bloom = num(v, "bloom") * 0.4;
  const green = scatterSprouts(free, { many: num(v, "grass") * 1.15, size: 0.44, seed });
  for (const [x, z] of free) {
    const r = luckOf(seed + 5, Math.round(x * 40), Math.round(z * 40));
    if (r() > bloom) continue;
    puts.push({
      piece: MORE + Math.floor(r() * FLOWERS),
      m: place([x, 0, z], r() * 6.283, r.of(0.5, 0.78)),
      lie: true,
      tint: r.of(0.96, 1.05),
    });
  }
  return {
    puts,
    own: [...lighter(flowerets(str(v, "petal"))), ...tiles],
    /* 整片的草都剪短，石板才露得出来 */
    skirt: { spots: green },
    feet: tall ? feet : [...feet, ...floor(lot, seed, { clear: 0, trim: 0.94 }, 0.012, bar)],
    blocks: plates(lot, h, 0.02),
  };
};

export default lawnSlabs;
