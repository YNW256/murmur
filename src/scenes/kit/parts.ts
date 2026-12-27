/**
 * 每种布局都用得着的几步：后面的树、门前的路、手边的东西、灯、成对的、一堆堆的花、围一段。
 * 位置都按小块的尺寸写：左右各 215，前 150，后 120。主角平常在左边靠后，右边对调由台面去管。
 */
import type { Pt } from "./draw";
import type { Hero, Plan, Put } from "./plan";

/** 每个位置上想要谁。不写就照气氛找 */
export type Cast = {
  hero?: string;
  /** 主角再大几成 */ grand?: number;
  trees?: string;
  near?: string;
  far?: string;
  flowers?: string;
  path?: string;
  fence?: string;
  lamp?: string;
  pair?: string;
  mid?: string;
};
export const castOf = (c: Cast): Required<Cast> => ({
  hero: "*hero",
  grand: 1,
  trees: "*tree",
  near: "*near",
  far: "*far",
  flowers: "*flower",
  path: "*path",
  fence: "*fence",
  lamp: "*lamp",
  pair: "*pair",
  mid: "*mid",
  ...c,
});

/** 种一棵：放不下就换小一号、再远一点；主角太宽、还是挤着，就往外让 */
export const tree = (s: Plan, who: string, x: number, z: number, reach: number, k: number) =>
  s.seek(who, x, z, reach, { k, again: true }) ??
  s.seek(who, x, z, reach * 1.6, { k: k * 0.8, again: true }) ??
  s.seek(who, x * 1.2, z - 8, reach * 1.6, { k: k * 0.86, again: true });

/** 后面有树撑着：主角对面一棵大的，主角背后一棵矮的；有时一边挤一小片林子，有时一棵站到侧前面来当画框 */
export const backing = (s: Plan, who: string, much = 1) => {
  tree(s, who, s.of(128, 168), s.of(-104, -78), 20, s.of(0.96, 1.12));
  const way = s.of(0, 1);
  if (way < 0.45) tree(s, who, s.of(-205, -178), s.of(-116, -84), 18, s.of(0.84, 1));
  else if (way < 0.75) {
    tree(s, who, s.of(178, 210), s.of(-52, -18), 18, s.of(0.7, 0.86));
    tree(s, who, s.of(46, 80), s.of(-128, -110), 16, s.of(0.7, 0.84));
  } else tree(s, who, s.of(-212, -190), s.of(6, 50), 16, s.of(0.74, 0.9));
  /* 一棵都没站下，画面就塌了：换几个地方再试 */
  for (const [x, z] of [
    [190, -100],
    [-200, -100],
    [206, -20],
    [-208, 0],
  ])
    if (!s.taken.some((q) => q.crown)) tree(s, who, x, z, 26, 0.84);
  if (s.wide)
    for (let i = 0; i < Math.round(3 * much); i++)
      tree(s, who, s.of(-270, 270), s.of(-190, -140), 40, s.of(0.95, 1.15));
};

/** 从门口弯到前面的路。aside 是从旁边进来 */
export const walk = (
  s: Plan,
  who: string,
  {
    bend = 34,
    aside = false,
    k = 0.8,
    from,
  }: { bend?: number; aside?: boolean; k?: number; from?: Hero } = {},
) => {
  const h = from ?? s.hero,
    [x, z] = h?.door ?? [0, -20],
    [ox, oz] = h?.out ?? [0, 1],
    F = s.wide ? 235 : 168,
    b = bend * s.of(0.7, 1.3),
    p: Pt[] = aside
      ? [
          [x, z],
          [x + ox * 34 + 8, z + oz * 34 + 4],
          [x + 78, Math.max(z + 52, 40)],
          [148, s.of(60, 84)],
          [s.wide ? 330 : 236, s.of(52, 86)],
        ]
      : [
          [x, z],
          [x + ox * 20 + b * 0.45, z + (F - z) * 0.36],
          [x + b * 1.25, z + (F - z) * 0.7],
          [x + b * 0.9, F],
        ];
  return s.draw(who, p, { k, roam: 7 });
};

/** 手边用得着的，两三样，左右错开挨着主角。大件靠边站 */
export const around = (s: Plan, who: string, n: number, k = 0.84) => {
  const h = s.hero;
  if (!h) return;
  for (let i = 0; i < n; i++) {
    const q = i % 2 ? -1 : 1,
      off = h.r * 1.18 + s.of(16, 46) + Math.floor(i / 2) * 34;
    s.seek(who, h.x + q * off, h.door[1] + s.of(-14, 22), 34, { k: k * s.of(0.94, 1.06) });
  }
};
/** 散着的：一大带两小，旁边配一丛花 */
export const scatter = (s: Plan, who: string, flowers: string, n: number) => {
  for (let i = 0; i < n; i++) {
    const at = s.seek(who, (i % 2 ? 1 : -1) * s.of(92, 196), s.of(-26, 96), 38, { k: s.of(0.6, 0.86) });
    if (at && s.odds(0.75)) s.seek(flowers, at.x, at.z, at.r + 20, { k: s.of(0.7, 0.9), again: true });
  }
};
/** 前面两角压一压，画面才稳。只放矮的 */
export const corners = (s: Plan, who: string, flowers: string) => {
  for (const q of [-1, 1]) {
    const at = s.seek(who, q * s.of(142, 186), s.of(104, 134), 18, { k: s.of(0.48, 0.64) });
    if (at) s.seek(flowers, at.x - q * 26, at.z, at.r + 16, { k: s.of(0.66, 0.84), again: true });
  }
};
/** 花：同一种凑一堆，一大两小 */
export const posy = (s: Plan, who: string, x: number, z: number, n = 3, k = 0.9) => {
  const id = s.cast(who, { again: true });
  if (!id) return;
  const at = s.seek(id, x, z, 22, { k, again: true });
  if (at)
    for (let i = 1; i < n; i++) s.seek(id, at.x, at.z, 24 + i * 5, { k: k * s.of(0.74, 0.94), again: true });
};
export const posies = (s: Plan, who: string, n: number) => {
  for (let i = 0; i < n; i++)
    posy(
      s,
      who,
      (i % 2 ? 1 : -1) * s.of(34, 176),
      s.of(-14, 96),
      2 + Math.floor(s.of(0, 2)),
      s.of(0.78, 0.96),
    );
};
/** 路边一盏灯，站在路的外侧 */
export const lamp = (s: Plan, who: string, t = 0.3, k = 0.84) => {
  if (!s.road) return s.seek(who, 40, 40, 60, { k });
  for (const [q, u] of [
    [1, 0],
    [-1, 0.06],
    [1, 0.16],
    [-1, 0.26],
  ]) {
    const id = s.cast(who);
    if (!id) return undefined;
    const p = s.along(s.road, t + u, q * (18 + s.roomOf(id, k) + 6)),
      at = s.seek(id, p.x, p.z, 9, { k, turn: s.of(-12, 12) });
    if (at) return at;
  }
  return undefined;
};
/** 夜里至少亮着三盏：不够就再沿着路点几盏 */
export const glow = (s: Plan, who: string, enough = 3) => {
  const t = s.doc.day.time;
  if (t > 5.6 && t < 18.8) return;
  for (const at of [0.2, 0.44, 0.66])
    if (s.lit() < enough && !lamp(s, who, at))
      s.seek(who, s.of(-150, 150), s.of(20, 80), 30, { k: 0.84, again: true });
};
/** 灯串横在路上头，两根杆子一边一根 */
export const lights = (s: Plan, t: number, half = 44, who = "string-lights") => {
  if (!s.road) return;
  const a = s.along(s.road, t, half),
    b = s.along(s.road, t, -half);
  if (
    [a, b].every(
      (p) =>
        s.offRoad(p.x, p.z) > half * 0.8 && s.taken.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + 7),
    )
  )
    s.draw(
      who,
      [
        [a.x, a.z],
        [b.x, b.z],
      ],
      { k: 0.92, roam: 0 },
    );
};
/** 成对的分站在路两边，像一道门 */
export const twins = (s: Plan, who: string, t: number, k = 0.76) => {
  const id = s.road && s.cast(who);
  if (!id || !s.road) return;
  const off = 22 + s.roomOf(id, k),
    seed = 1 + Math.floor(s.of(0, 900)),
    l = [1, -1].map((q) => s.along(s.road!, t, q * off));
  if (l.every((p) => s.fits(id, p.x, p.z, k * 0.94)))
    for (const p of l) s.seek(id, p.x, p.z, 0, { k, turn: 0, seed, again: true, loose: true });
};
/** 矮的围一段：从主角旁边绕到前面，在路口收住，或者跨过路去（路上自己会开一道门） */
export const hem = (
  s: Plan,
  who: string,
  {
    from,
    front,
    round,
    ...o
  }: Put & {
    /** 从左边哪里围起，不写就挨着主角 */ from?: number;
    /** 正面那一道在前后哪里 */ front?: number;
    /** 三面都围上：跨过路去，再从右边绕回后面 */ round?: boolean;
  } = {},
) => {
  const h = s.hero,
    x = from ?? (h ? h.x - h.r - 30 : -150),
    z = h ? h.z + 14 : -40,
    road = s.road,
    /* 门开着的时候往里转，离屋门得够远 */
    F = front ?? Math.min(140, Math.max(106, (h?.door[1] ?? 0) + 92)),
    /** 路走到这么靠前时在左右哪里 */ lane = road
      ? (road.find((p) => p[1] > F)?.[0] ?? road[road.length - 1][0])
      : 0,
    /* 屋门离路口太近，门扇会顶着屋门，就不跨过去 */
    cross = s.odds(0.5) && (h?.door[1] ?? 0) < 30,
    /* 路从旁边进来的，正面敞着，不然看着像进不去 */
    side = Math.abs(road?.at(-1)?.[0] ?? 0) > 200,
    end = side ? -70 : cross ? Math.min(206, lane + s.of(70, 130)) : lane - 44,
    /* 屋子在当中、又跨过了路的，索性围完整：只围半边，看着像没修完 */
    all = round ?? (cross && !side && Math.abs(h?.x ?? 99) < 70);
  s.draw(
    who,
    [
      [Math.max(-214, x - 34), z],
      [Math.max(-210, x - 26), 66],
      [Math.max(-168, (x + lane) / 2 - 40), F - 4],
      ...(all
        ? ([
            [lane, F],
            [172, F - 6],
            [212, 58],
            [214, -26],
          ] as Pt[])
        : [[end, F] as Pt]),
    ],
    { k: 0.92, roam: 7, ...o },
  );
};
/** 高的只在最后面走一道，不把主角挡在里头 */
export const wall = (s: Plan, who: string, z = -112, o: Put = {}) =>
  s.draw(
    who,
    [
      [-214, z * s.of(0.5, 0.75)],
      [-70, z],
      [80, z * 0.98],
      [214, z * s.of(0.5, 0.75)],
    ],
    { k: 0.95, roam: 6, ...o },
  );
