/**
 * 云长什么样、摆在天上哪里。开场算一次，全是数，没有图。
 *
 * 一朵云是一堆圆泡泡：先垫几个大的打底，再沿着轮廓摆一排大小不一的，越往顶上越碎，最后在前面压几个矮的。
 * 天上分几圈：贴着天边一圈小的（远），前面一圈成堆的（中），头顶几朵大的，被画面切掉一半；中间留着空。
 */
import { dice } from "../kit/clay";

/** 云的几族。每一族有多少，跟着时辰和天气走，见 cloud-day.ts */
export const FAMILY = { far: 0, heap: 1, tuft: 2, bar: 3, high: 4, veil: 5, low: 6 } as const;
export type Family = keyof typeof FAMILY;
/** 一个泡泡：在这朵云里的位置和大小，单位是这朵云的高 */
type Puff = {
  x: number;
  y: number;
  r: number;
  /** 轮廓上的亮边有几成；负的是垫底的那几个，边是糊的 */ rim: number;
  /** 比本色深一点点，0 到 1 */ tone: number;
  /** 上半圈从右到左分四段，每段有几成露在整朵云的外头。只有露着的才是云的轮廓 */ bare: number[];
};
type Dice = ReturnType<typeof dice>;
/** 上半圈四段的中间，每段问三个点：方向先算好 */
const ARCS = [16, 68, 112, 164].map((mid) =>
  [-17, 0, 17].map((off) => {
    const a = ((mid + off) * Math.PI) / 180;
    return [Math.cos(a) * 0.97, Math.sin(a) * 0.97];
  }),
);
/** 问每个泡泡：上半圈有哪几段没被别的泡泡盖着。亮边只给那几段，里头的就连成一整团。垫底的本来就没有边，不问 */
const outline = (l: Omit<Puff, "bare">[]): Puff[] =>
  l.map((p) => {
    if (p.rim < 0) return { ...p, bare: [0, 0, 0, 0] };
    /* 只和挨得着的比 */
    const near = l.filter(
      (q) => q !== p && Math.abs(q.x - p.x) < q.r + p.r && Math.abs(q.y - p.y) < q.r + p.r,
    );
    return {
      ...p,
      bare: ARCS.map((arc) => {
        let out = 0;
        for (const [ax, ay] of arc) {
          const x = p.x + ax * p.r,
            y = p.y + ay * p.r;
          if (!near.some((q) => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.97)) out++;
        }
        return out / 3;
      }),
    };
  });

/** 照着一条轮廓线摆泡泡：先填满里面，再沿着线排一圈大小不一的，最后在前面压几个。half 是半宽，top(x) 是 x 处有多高，x 从 -1 到 1 */
const pile = (d: Dice, half: number, line: (x: number) => number, fine: number, lead: number): Puff[] => {
  /* 轮廓线要问几百遍，先记成一张表 */
  const N = 160,
    tab = Array.from({ length: N + 2 }, (_, i) => line((Math.min(i, N) / N) * 2 - 1)),
    top = (x: number) => {
      const t = Math.min(N, Math.max(0, ((x + 1) / 2) * N)),
        i = t | 0;
      return tab[i] + (tab[i + 1] - tab[i]) * (t - i);
    };
  const base: Omit<Puff, "bare">[] = [],
    crown: Omit<Puff, "bare">[] = [],
    front: Omit<Puff, "bare">[] = [];
  /* 垫底：边是糊的，看不出一个个。最多大到碰着轮廓，不露到外面 */
  const pad = (x: number, y: number, r: number) => {
    if (top(x) <= y) return;
    let room = r;
    for (let k = -1; k <= 1; k += 0.05)
      room = Math.min(room, Math.hypot((k - x) * half, Math.max(0, top(k) - y)));
    if (room > 0.04) base.push({ x: x * half, y, r: room, rim: -1, tone: 0 });
  };
  for (let x = -0.9; x < 0.91; x += (0.3 * fine) / half) {
    const y = top(x);
    pad(x, y * 0.42, y * 0.52);
    if (y > 0.5) pad(x, y * 0.68, y * 0.3);
  }
  /* 轮廓：走一步摆一个，一大一小。圆心往里收一点，只露出上半截 */
  let gone = 0,
    need = 0.05,
    big = d() < 0.5;
  const go = 0.008;
  for (let x = -0.985; x < 0.985; x += go) {
    const y = top(x),
      dy = top(x + go) - y;
    gone += Math.hypot(go * half, dy);
    if (gone < need) continue;
    const r = (big ? d.of(0.17, 0.27) : d.of(0.085, 0.14)) * (0.5 + 0.5 * y) * fine,
      l = Math.hypot(go * half, dy),
      sink = r * d.of(0.76, 1.06);
    crown.push({
      x: x * half + (dy / l) * sink,
      y: y - ((go * half) / l) * sink,
      r,
      rim: 1,
      tone: (crown.length * 0.618) % 1,
    });
    gone = 0;
    big = d() < (big ? 0.3 : 0.75);
    need = r * d.of(1.0, 1.35);
  }
  /* 小的躲在大的后面 */
  crown.sort((a, b) => a.r - b.r);
  /* 前面再鼓出来几团：每团一个大的带一两个小的，挤在一起，不孤零零一个圆 */
  const many = Math.max(1, Math.round(half * lead * d.of(0.85, 1.15)));
  for (let i = 0; i < many; i++) {
    const x = (-0.78 + (1.56 * (i + d.of(0.2, 0.8))) / many) * half,
      y = top(x / half),
      r = d.of(0.17, 0.27) * (0.4 + 0.6 * y) * fine,
      up = y * d.of(0.42, 0.72) - r * 0.45,
      side = d.pick([-1, 1]),
      tone = d(),
      rim = d.of(0.6, 0.9);
    front.push({
      x: x + side * r * d.of(0.8, 1.1),
      y: up - r * d.of(0.1, 0.35),
      r: r * d.of(0.6, 0.8),
      rim,
      tone,
    });
    if (d() < 0.6)
      front.push({
        x: x - side * r * d.of(0.85, 1.15),
        y: up - r * d.of(0.2, 0.5),
        r: r * d.of(0.45, 0.7),
        rim,
        tone,
      });
    front.push({ x, y: up, r, rim, tone });
  }
  return outline([...base, ...crown, ...front]);
};
/** 一座云堆。wide 是宽是高的几倍，humps 几个鼓包，fine 泡泡多大 */
const heap = (d: Dice, wide: number, humps: number, fine = 1): Puff[] => {
  /* 一个最高的，旁边挨着矮的 */
  const main = humps > 1 ? d.pick([-1, 1]) * d.of(0.08, 0.36) : d.of(-0.2, 0.2),
    lumps = Array.from({ length: humps }, (_, i) => ({
      c: i ? main + (i % 2 ? -Math.sign(main) : Math.sign(main)) * (0.3 + 0.16 * i) * d.of(0.65, 1.3) : main,
      w: i ? d.of(0.3, 0.42) : d.of(0.42, 0.58),
      h: i ? d.of(0.42, 0.78) : 1,
    })),
    skirt = d.of(0.32, 0.48),
    /* 最靠边的鼓包再往外一点点，就是云的两头 */
    ends = [
      Math.min(...lumps.map((l) => l.c - l.w * 0.98)) - d.of(0.02, 0.12),
      Math.max(...lumps.map((l) => l.c + l.w * 0.98)) + d.of(0.02, 0.12),
    ];
  return pile(
    d,
    wide / 2,
    (t) => {
      const x = ends[0] + ((t + 1) / 2) * (ends[1] - ends[0]);
      let y = skirt * Math.max(0, 1 - t ** 4) ** 0.5;
      for (const l of lumps) y = Math.max(y, l.h * Math.max(0, 1 - Math.abs((x - l.c) / l.w) ** 2.3) ** 0.55);
      return y;
    },
    fine,
    2.1,
  );
};
/** 一条长云：矮矮的一串，两头收尖 */
const bar = (d: Dice, wide: number): Puff[] => {
  const lean = d.of(-0.45, 0.45),
    wave = d.of(0, 6);
  return pile(
    d,
    wide / 2,
    (x) => {
      const u = (x - lean) / (x < lean ? 1 + lean : 1 - lean);
      return Math.max(0, 1 - Math.abs(u) ** 1.5) ** 0.8 * (0.8 + 0.2 * Math.sin(x * 7 + wave));
    },
    1.9,
    0.6,
  );
};
/** 阴天的一段云层：高低差不多，两头搭着旁边的 */
const sheet = (d: Dice, wide: number): Puff[] => {
  const wave = d.of(0, 6);
  return pile(
    d,
    wide / 2,
    (x) =>
      Math.max(0, 1 - x ** 4) ** 0.6 *
      (0.72 + 0.2 * Math.sin(x * 4.5 + wave) + 0.08 * Math.sin(x * 11 + wave * 3)),
    2.2,
    0.35,
  );
};
/** 薄薄一片，没有亮边 */
const veil = (d: Dice): Puff[] =>
  Array.from({ length: 4 }, (_, i) => ({
    x: (i - 1.5) * d.of(1.3, 2),
    y: d.of(-0.25, 0.35),
    r: d.of(0.5, 1),
    rim: -1,
    tone: 0,
    bare: [0, 0, 0, 0],
  }));

export type Placed = {
  /** 朝哪边（弧度）、底有多高（弧度）、这朵云多高（弧度） */ way: number;
  up: number;
  size: number;
  family: Family;
  /** 第几层：0 天边，1 中间，2 头顶。越近的飘得越快 */ layer: number;
  /** 多容易出来：这一族有 0.3 成，就是 rank 小于 0.3 的那几朵 */ rank: number;
  /** 泡泡横着拉长几倍 */ flat: number;
  seed: number;
  puffs: Puff[];
};
const DEG = Math.PI / 180;
/** 一圈摆 many 朵，错开一点，谁先出来是打乱的 */
const round = (
  d: Dice,
  many: number,
  loose: number,
  make: (i: number, way: number, rank: number) => Omit<Placed, "way" | "rank" | "seed">,
): Placed[] => {
  const from = d() * 360,
    /* 每隔几朵挑一朵，先出来的那几朵才不会挤在一边 */
    hop = many % 3 ? 3 : many % 2 ? 2 : many % 5 ? 5 : 7,
    rank = Array.from({ length: many }, () => 0);
  for (let i = 0; i < many; i++) rank[(i * hop) % many] = (i + 0.5) / many;
  return Array.from({ length: many }, (_, i) => {
    const way = (from + ((i + d.of(-loose, loose)) * 360) / many) * DEG;
    return { ...make(i, way, rank[i]), way, rank: rank[i], seed: d() };
  });
};
/** 整个天空的云，从远到近 */
export const layout = (): Placed[] => {
  const d = dice(15);
  return [
    ...round(d, 7, 0.35, () => ({
      up: d.of(9, 24) * DEG,
      size: d.of(1.2, 2.2) * DEG,
      family: "veil",
      layer: 1,
      flat: 3.2,
      puffs: veil(d),
    })),
    ...round(d, 24, 0.36, () => ({
      up: d.of(0.4, 1.2) * DEG,
      size: d.of(2.6, 5) * DEG,
      family: "far",
      layer: 0,
      flat: 1.05,
      puffs: heap(d, d.of(3, 5), d.pick([1, 2, 3, 3]), 1.5),
    })),
    ...round(d, 9, 0.3, () => ({
      up: d.of(4.5, 12) * DEG,
      size: d.of(1.9, 3.3) * DEG,
      family: "bar",
      layer: 1,
      flat: 1.35,
      puffs: bar(d, d.of(5.5, 8.5)),
    })),
    ...round(d, 14, 0.44, () => ({
      up: d.of(0, 1.2) * DEG,
      size: d.of(4.8, 10.8) * DEG,
      family: "heap",
      layer: 1,
      flat: 1,
      puffs: heap(d, d.of(2.5, 3.9), d.pick([2, 3, 3, 4])),
    })),
    ...round(d, 9, 0.4, () => ({
      up: d.of(7.5, 13) * DEG,
      size: d.of(1.5, 2.8) * DEG,
      family: "tuft",
      layer: 1,
      flat: 1.08,
      puffs: heap(d, d.of(2.4, 4), d.pick([1, 2, 3]), 1.25),
    })),
    ...round(d, 7, 0.4, () => ({
      up: d.of(14, 19) * DEG,
      size: d.of(6, 10) * DEG,
      family: "high",
      layer: 2,
      flat: 1,
      puffs: heap(d, d.of(2.5, 3.7), d.pick([2, 3, 4])),
    })),
    ...round(d, 5, 0.3, () => ({
      up: d.of(32, 46) * DEG,
      size: d.of(8.5, 13) * DEG,
      family: "high",
      layer: 2,
      flat: 1,
      puffs: heap(d, d.of(2.5, 3.6), d.pick([2, 3])),
    })),
    /* 阴天的低云：一排压着一排，铺到头顶。排在最后，平时不下雨就整段不画 */
    ...(
      [
        [27, 14, 9, 2],
        [17.5, 10.5, 12, 2],
        [11, 8, 15, 1],
        [6, 6, 18, 1],
        [2.4, 4.4, 22, 0],
      ] as const
    ).flatMap(([up, high, many, layer]) =>
      round(d, many, 0.25, () => ({
        up: (up + d.of(-0.12, 0.12) * high) * DEG,
        size: high * d.of(0.85, 1.2) * DEG,
        family: "low",
        layer,
        flat: 1.12,
        puffs: sheet(d, ((360 / many) * 1.45) / high),
      })),
    ),
  ];
};
