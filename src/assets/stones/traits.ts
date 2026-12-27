import * as T from "three";
import { blend, dice, ink, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { carve, type Block, type Cut } from "../../engine/kit/stone";
import type { Detail, Knob } from "../../engine/things/types";
import { rope } from "../fences/wood";
import { turned } from "../houses/slab";
import { SHAPES, whorl } from "../shrubs/blade";
import { blossom } from "../shrubs/blossom";
import { frond } from "../shrubs/fern";
import { HERB, MOSS, tufts } from "./herbs";
import { moss, topAt } from "./moss";
import { askew, hew, moved, used, type HewLook } from "./rock";

/* 石头各有各的来历：层理、裂缝、斜切的顶，长多少苔，上面冒出点什么。圆石、立石、石板几种共用 */

const UP = new T.Vector3(0, 1, 0);
export const cutsOf = (b: Block): Cut[] => b.faces.map((f) => ({ n: f.n, d: f.n.dot(b.points[f.ring[0]]) }));
/** 装得下它的方块有多大 */
const boxOf = (b: Block): [number, number, number] => {
  const m = used(b).reduce(
    (s, p) => s.max(new T.Vector3(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z))),
    new T.Vector3(),
  );
  return [m.x * 1.1, m.y * 1.1, m.z * 1.1];
};

export type Form = "plain" | "strata" | "split" | "slant";
export const FORMS: [string, string][] = [
  ["plain", "整块"],
  ["strata", "一层层"],
  ["split", "裂开的"],
  ["slant", "斜顶"],
];
export const formKnob = (roam: string[], kinds = FORMS): Knob => ({
  t: "sel",
  key: "form",
  name: "石头的样子",
  at: kinds[0][0],
  options: kinds,
  roam,
});
/**
 * 按样子把一整块变成一块或几块。层理是一层进一层出，一层深一层浅；裂开的是两半往外倒一点，中间垫暗。
 * 返回的每一块自己凿自己的，磨损才各有各的棱
 */
export const shaped = (
  into: Solid,
  whole: Block,
  form: string,
  o: {
    h: number;
    seed: number;
    detail: Detail;
    look: HewLook;
    /** 几层 */ layers?: number;
    /** 缩进去的那几层缩多少，米 */ inn?: number;
    /** 最底下那层缩进去还是探出来 */ flip?: boolean;
  },
): Block => {
  const { h, seed, detail, look } = o,
    r = dice(seed * 37 + 5),
    box = boxOf(whole);
  if (form === "slant") {
    /* 当年从崖上崩下来的那一面：一大块平的，斜着朝前 */
    const n = askew(UP, r.of(0.5, 0.75), r.of(-0.7, 0.7) + (seed % 2 ? 0 : Math.PI)),
      far = used(whole).reduce((m, p) => Math.max(m, p.dot(n)), 0),
      cut = carve(box, [...cutsOf(whole), { n, d: far * r.of(0.68, 0.76) }]);
    hew(cut, look, into);
    return cut;
  }
  if (form === "strata") {
    const n = o.layers ?? 3 + Math.floor(r() * 2),
      tip = askew(UP, r.of(0.05, 0.2), r() * 6.283),
      stops = Array.from({ length: n - 1 }, (_, k) => h * tip.y * ((k + 1) / n + r.of(-0.05, 0.05)));
    let last = whole;
    for (let k = 0; k < n; k++) {
      const back = k % 2 === (o.flip ? 0 : 1),
        /* 最上面那层探出来的话只探一点点：探多了像扣了顶帽子 */
        inn = (o.inn ?? 0.024) * (back ? 1 : k && k === n - 1 ? 0.72 : 0),
        tone = back ? 0.9 : 1.03,
        b = carve(box, [
          ...cutsOf(whole).map((c) => ({ n: c.n, d: c.d - (Math.abs(c.n.y) < 0.86 ? inn : inn * 0.3) })),
          /* 缩进去的多往下埋一点：下面那层磨圆的边会低下去一截，埋浅了露缝 */
          ...(k ? [{ n: tip.clone().negate(), d: -stops[k - 1] + (back ? 0.022 : 0.004) }] : []),
          ...(k < n - 1 ? [{ n: tip, d: stops[k] }] : []),
        ]);
      if (b.faces.length < 4) continue;
      hew(
        b,
        {
          ...look,
          seed: look.seed * 5 + k,
          hideBelow: k ? undefined : look.hideBelow,
          /* 缩进去的那层，底面全压在下一层上，不用画。探出来的要画，不然从低处看，缝里一眼看穿 */
          hide: k && back ? (f) => f.y < -0.9 : undefined,
          face: (f, p, luck) => look.face(f, p, luck).multiplyScalar(tone),
          /* 往里缩的那层压在下面，暗一点 */
          open: (p) => (look.open?.(p) ?? 1) * (back ? 0.86 : 1),
        },
        into,
      );
      last = b;
    }
    /* 上面长的苔、草踩在最上面那层 */
    return last;
  }
  if (form === "split") {
    const n = askew(new T.Vector3(1, 0, 0), r.of(0.1, 0.32), r() * 6.283),
      gap = r.of(0.013, 0.022),
      d = r.of(-0.045, 0.045);
    let big = whole;
    for (const q of [-1, 1]) {
      const face = n.clone().multiplyScalar(-q),
        half = carve(box, [
          ...cutsOf(whole),
          { n: face, d: -q * d },
          /* 沿着裂口崩掉几片，缝才忽宽忽窄 */
          ...Array.from({ length: detail === 2 ? 1 : 3 }, (): Cut => {
            const c = askew(face, r.of(0.35, 0.8), r() * 6.283);
            if (c.y < 0) c.y = -c.y;
            const far = used(whole).reduce((m, p) => Math.max(m, p.dot(c)), 0);
            return { n: c, d: Math.max(far * 0.4, c.dot(new T.Vector3(n.x * d, h * 0.86, 0)) + 0.02) };
          }),
        ]),
        m = new T.Matrix4()
          .makeTranslation(q * gap * 0.5, q === 1 ? -h * 0.045 : 0, 0)
          /* 高的石头歪一点点，顶上就错开老远 */
          .multiply(new T.Matrix4().makeRotationZ(-q * r.of(0.02, 0.05) * Math.min(1, 0.4 / h)));
      hew(moved(half, m), { ...look, seed: look.seed * 3 + q }, into);
      if (q < 0) big = moved(half, m);
    }
    /* 缝里填着土，缩在深处。不填的话一眼看穿 */
    const soil = ink("#7d675a");
    hew(
      carve(box, [
        ...cutsOf(whole).map((c) => ({ n: c.n, d: c.d - (c.n.y > -0.5 ? 0.055 : 0) })),
        { n, d: d + gap },
        { n: n.clone().negate(), d: -d + gap },
        { n: UP.clone(), d: h * 0.78 },
      ]),
      {
        stuff: "moss",
        seed,
        bevel: 0,
        worn: 0,
        parts: 1,
        lift: 0.4,
        face: () => soil.clone(),
        edge: () => soil,
        open: () => 0.62,
      },
      into,
    );
    return big;
  }
  hew(whole, look, into);
  return whole;
};

/** 苔盖住多少。平常没有；种子抽到的有一半是没有的 */
export const coverKnob = (most = 0.42, least = -0.42, at = 0): Knob => ({
  t: "num",
  key: "cover",
  name: "苔盖住多少",
  min: 0,
  max: 1,
  step: 0.05,
  at,
  d: 2,
  roam: [least, most],
});
/** 顺手铺一层苔。省着点用：近处也只用中间那一级的点数 */
export const mossOver = (into: Solid, b: Block, cover: number, h: number, seed: number, detail: Detail) => {
  if (cover < 0.04) return;
  /* 从石头自己的正中往外铺。裂开的半块，正中不在原点上 */
  const points = used(b),
    heart = points.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(points.length),
    low = points.reduce((m, p) => Math.min(m, p.y), Infinity);
  moss(
    b,
    {
      cover,
      drip: 0.5 + cover * 0.5,
      scallop: 1.05,
      thick: 0.007,
      specks: detail ? 0 : 3,
      height: h,
      heart: [heart.x, low + (heart.y - low) * 0.8, heart.z],
      seed,
      detail: detail === 2 ? 2 : 1,
    },
    MOSS,
    into,
  );
};

export const GROWS: Record<string, string> = {
  none: "没有",
  tuft: "一丛圆叶",
  fern: "蕨",
  bloom: "小花",
  shroom: "蘑菇",
  sprout: "小树苗",
  rope: "一圈草绳",
};
export const growKnob = (kinds: string[], roam: string[]): Knob => ({
  t: "sel",
  key: "grow",
  name: "上面长什么",
  at: "none",
  options: kinds.map((k) => [k, GROWS[k]]),
  roam,
});
/** 石头顶上积了点土，冒出来的东西。b 是它长在哪块石头上，k 是多大 */
export const growOn = (
  l: Lump,
  kind: string,
  b: Block,
  o: { seed: number; detail: Detail; k?: number; /** 长在偏哪边 */ off?: number },
) => {
  if (kind === "none" || kind === "rope") return;
  const r = dice(o.seed * 47 + 9),
    { detail } = o,
    K = o.k ?? 1,
    /* 从顶上最高的那点附近挑：立石的顶很小，走远了就掉到旁边去了 */
    points = used(b),
    peak = points.reduce((a, p) => (p.y > a.y ? p : a)),
    mid = points
      .reduce((s, p) => s.add(new T.Vector3(p.x, 0, p.z)), new T.Vector3())
      .divideScalar(points.length),
    big = points.reduce((m, p) => Math.max(m, Math.hypot(p.x - mid.x, p.z - mid.z)), 0),
    /* 单独摆在旁边的一块（水钵边上的小石头）围着它自己长；立在正中的照旧围着原点 */
    aside = Math.hypot(mid.x, mid.z) > big,
    [cx, cz] = aside ? [mid.x, mid.z] : [0, 0],
    wide = aside ? big : points.reduce((m, p) => Math.max(m, Math.hypot(p.x, p.z)), 0),
    a = r() * 6.283,
    at = new T.Vector3();
  let far = wide * (o.off ?? 0.22) * r.of(0.6, 1);
  /* 走到边外头去了，就往回收 */
  for (let k = 0; k < 6; k++, far *= 0.6) {
    const [x, z] = [
      cx + (peak.x - cx) * 0.6 + Math.cos(a) * far,
      cz + (peak.z - cz) * 0.6 + Math.sin(a) * far,
    ];
    at.set(x, topAt(b, x, z) - 0.006, z);
    if (at.y > peak.y * 0.72) break;
  }
  if (!(at.y > 0)) return;
  const tuft = (p: T.Vector3, size: number, n: number) => {
    const t = tufts(HERB)[n % 5].make(detail);
    l.leafy.add(
      t.leafy,
      new T.Matrix4()
        .makeRotationY(r() * 6.283)
        .scale(new T.Vector3(size, size, size))
        .setPosition(p),
    );
  };
  if (kind === "tuft" || kind === "bloom") tuft(at, 1.25 * K, o.seed);
  if (kind === "bloom")
    for (let i = 0; i < 4; i++) {
      const t = r() * 6.283,
        dir = new T.Vector3(Math.cos(t) * 0.55, 1, Math.sin(t) * 0.55).normalize(),
        petal = ["#fff6ec", "#f7c1cc", "#f5d98a", "#cdbdea"][o.seed % 4];
      blossom(l.leafy, {
        at: at.clone().addScaledVector(dir, r.of(0.07, 0.115) * K),
        dir,
        size: 0.034 * K * r.of(0.85, 1.15),
        ink: { petal, tip: petal, eye: "#f4c955", calyx: HERB.main },
        detail: detail === 0 ? 1 : 2,
        root: at,
        hub: at,
        sway: 0.4,
        seed: o.seed * 9 + i,
      });
    }
  if (kind === "fern") {
    const n = detail === 2 ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const t = a + (i / n) * 6.283 + r.of(-0.25, 0.25),
        way = new T.Vector3(Math.cos(t), 0, Math.sin(t)),
        long = r.of(0.13, 0.19) * K,
        up = r.of(0.1, 0.15) * K;
      frond(l.leafy, {
        path: [
          [0, 0],
          [0.25, 0.75],
          [0.65, 1],
          [1, 0.66],
        ].map(([f, u]) =>
          at
            .clone()
            .addScaledVector(way, long * f)
            .addScaledVector(UP, up * u),
        ),
        lobes: [6, 5, 3][detail],
        width: 0.07 * K,
        plump: 1.3,
        ink: { deep: "#3f8a5a", main: "#7cb85f", light: "#c3e07c" },
        lit: r.of(0.6, 0.95),
        detail: detail ? 2 : 1,
        seed: o.seed * 11 + i,
      });
    }
  }
  if (kind === "shroom") {
    tuft(at, 0.85 * K, o.seed + 1);
    const caps = [ink("#cf7358"), ink("#e6b07a"), ink("#c9a68c")],
      cap = caps[o.seed % 3],
      stem = ink("#f1e4cf");
    for (let i = 0; i < 3; i++) {
      const t = a + i * 2.2,
        d = i ? 0.045 * K : 0.012 * K,
        size = (i ? r.of(0.026, 0.034) : 0.044) * K,
        px = at.x + Math.cos(t) * d,
        pz = at.z + Math.sin(t) * d,
        py = topAt(b, px, pz) - 0.008,
        high = size * r.of(1, 1.45);
      turned(
        l.solid,
        [
          [size * 0.3, 0],
          [size * 0.24, high],
          [size * 0.97, high * 0.92],
          [size, high + size * 0.16],
          [size * 0.7, high + size * 0.62],
          [0, high + size * 0.82],
        ],
        [10, 8, 5][detail],
        {
          stuff: "plaster",
          seed: i,
          m: new T.Matrix4()
            .makeTranslation(px, py, pz)
            .multiply(new T.Matrix4().makeRotationZ(r.of(-0.14, 0.14))),
          ink: (k, n) =>
            k < 0.3
              ? stem.clone()
              : blend(cap, ink("#fff1dc"), k < 0.5 ? 0.55 : 0.08 + 0.2 * Math.max(0, n.y)),
        },
      );
    }
  }
  if (kind === "sprout") {
    /* 石缝里钻出来的一棵小苗：细秆子，顶上几片大叶 */
    const top = at.clone().add(new T.Vector3(r.of(-0.03, 0.03), 0.115, r.of(-0.03, 0.03)).multiplyScalar(K));
    turned(
      l.solid,
      [
        [0.008 * K, 0],
        [0.0055 * K, top.y - at.y],
      ],
      detail === 2 ? 3 : 5,
      { stuff: "wood", m: new T.Matrix4().makeTranslation(at.x, at.y, at.z), ink: () => ink("#a98a66") },
    );
    top.setX(at.x).setZ(at.z);
    for (const [y, n, size, open] of [
      [0.5, 3, 0.08, 0.6],
      [1, 5, 0.105, 0.44],
    ])
      whorl(
        l.leafy,
        { at: at.clone().lerp(top, y), dir: UP, lit: 0.45 + y * 0.35, size: size * K, seed: o.seed * 5 + n },
        {
          shape: {
            outline: SHAPES.ovate,
            length: 1,
            half: 0.32,
            rise: -0.18,
            curl: 0.14,
            cup: 0.18,
            rows: [4, 3, 0][detail],
          },
          leaves: n,
          open,
          ink: { deep: "#4d9a55", main: "#86c25a", light: "#c6e47e" },
          puff: UP,
          own: 0.45,
          sway: 0.6,
          vary: 0.1,
        },
      );
    tuft(at, 0.7 * K, o.seed + 2);
  }
};
/** 拦腰缠一圈粗草绳，正前面垂两条纸垂似的草穗。b 是立石 */
export const girdle = (into: Solid, b: Block, y: number, detail: Detail, seed: number) => {
  const planes = cutsOf(b),
    r = dice(seed * 13 + 3),
    edge = (a: number, up: number) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      let far = Infinity;
      for (const { n, d } of planes) {
        const k = n.x * c + n.z * s;
        if (k > 1e-4) far = Math.min(far, (d - n.y * up) / k);
      }
      return new T.Vector3(c * far, up, s * far);
    },
    n = 24,
    ring = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.283;
      return edge(a, y + 0.012 * Math.sin(a + seed));
    }),
    /* 绳子绷直了，不会贴进石头的凹处：前后各看一眼，取平均 */
    soft = ring.map((p, i) =>
      p
        .clone()
        .multiplyScalar(2)
        .add(ring[(i + 1) % n])
        .add(ring[(i + n - 1) % n])
        .multiplyScalar(0.25 * 1.03)
        .setY(p.y),
    ),
    at = (t: number) => {
      const k = (((t % 1) + 1) % 1) * n,
        i = Math.floor(k);
      return soft[i % n].clone().lerp(soft[(i + 1) % n], k - i);
    };
  rope({ path: at, fat: 0.017, rows: [30, 18, 9][detail], closed: true, detail }, into);
  if (detail === 2) return;
  const straw = ink("#e6cf9d"),
    deep = ink("#b8965f");
  for (const t of [0.17, 0.25, 0.33]) {
    const p = at(t),
      out = new T.Vector3(p.x, 0, p.z).normalize();
    turned(
      into,
      [
        [0.002, 0],
        [0.013, -0.02],
        [0.016, -0.075 * r.of(0.85, 1.15)],
        [0, -0.078],
      ].toReversed() as [number, number][],
      6,
      {
        stuff: "wood",
        m: new T.Matrix4().makeTranslation(p.x + out.x * 0.018, p.y - 0.008, p.z + out.z * 0.018),
        ink: (k) => blend(straw, deep, 0.15 + (1 - smooth(0, 1, k)) * 0.35),
      },
    );
  }
};
