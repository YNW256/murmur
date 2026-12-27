import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { carve, type Cut } from "../../engine/kit/stone";
import { num, str, type Asset, type Values } from "../../engine/things/types";
import { clip } from "../paths/cells";
import { herbInk, TUFTS, tufts } from "./herbs";
import { askew, hew, moved, ring, rockInkOf, rockInks, rockLook } from "./rock";
import { pals } from "./settle";

type P = [number, number];
const KINDS = 8,
  /** 前后比左右窄多少 */ FLAT = 0.62,
  UP = new T.Vector3(0, 1, 0);
/** 一根柱子：中心、截面（绕着中心）、多高，每条边外面挨着的那根有多高（没有就是 0） */
type Column = { x: number; z: number; o: P[]; high: number; next: number[] };
/**
 * 一丛柱子怎么站。先撒一片歪一点点的蜂窝点，再按谁离得近分地盘：
 * 分出来就是大多六条边、偶尔五条七条的格子，一根紧挨一根，和真的柱状玄武岩一样。
 */
const standOf = (i: number, v: Values): { all: Column[]; rx: number; rz: number } => {
  const r = dice(i * 241 + 33),
    wide = num(v, "thick"),
    count = num(v, "count"),
    /* 蜂窝一格占的面积是 0.866 × 宽²，整丛是个横着的椭圆 */
    round = Math.sqrt((count * 0.866 * wide * wide) / (Math.PI * FLAT)),
    [rx, rz] = [round, round * FLAT],
    turn = r.of(-0.2, 0.2),
    seeds: { p: P; luck: number; far: number }[] = [],
    [ox, oz] = [r.of(-0.5, 0.5) * wide, r.of(-0.5, 0.5) * wide];
  for (let a = -9; a <= 9; a++)
    for (let b = -9; b <= 9; b++) {
      const x = (a + (b % 2 ? 0.5 : 0)) * wide + ox + r.of(-0.17, 0.17) * wide,
        z = b * 0.866 * wide + oz + r.of(-0.17, 0.17) * wide,
        p: P = [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)];
      seeds.push({ p, luck: r(), far: Math.hypot(p[0] / rx, p[1] / rz) * r.of(0.94, 1.08) });
    }
  /* 离中间最近的那些才立起来，外面的只拿来定边 */
  const order = [...seeds].sort((a, b) => a.far - b.far).slice(0, count),
    peak = r.of(-0.35, 0.35) * rx,
    highOf = new Map(
      order.map((s) => {
        /* 后面高前面矮，一级一级下来；左右也往两头矮 */
        const front = (s.p[1] / rz + 1) / 2,
          side = Math.abs(s.p[0] - peak) / rx,
          fall =
            (1 - 0.88 * num(v, "steps") * smooth(0.08, 0.98, front)) * (1 - 0.4 * Math.min(1.2, side) ** 2.2);
        return [s, num(v, "tall") * Math.max(0.1, fall * (1 - s.luck * 0.42 * num(v, "vary")))];
      }),
    );
  return {
    rx,
    rz,
    all: order.map((s) => {
      let o: P[] = [
        [-wide, -wide],
        [wide, -wide],
        [wide, wide],
        [-wide, wide],
      ];
      const near = seeds.filter((q) => q !== s && Math.hypot(q.p[0] - s.p[0], q.p[1] - s.p[1]) < wide * 2.2);
      for (const q of near) {
        const [dx, dz] = [q.p[0] - s.p[0], q.p[1] - s.p[1]],
          d = Math.hypot(dx, dz);
        o = clip(o, dx / d, dz / d, d / 2 - 0.0015);
      }
      return {
        x: s.p[0],
        z: s.p[1],
        o,
        high: highOf.get(s)!,
        next: o.map((a, k) => {
          const c = o[(k + 1) % o.length],
            [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2],
            by = near.find((q) => {
              const [dx, dz] = [q.p[0] - s.p[0], q.p[1] - s.p[1]];
              return (
                Math.abs((mx * dx + mz * dz) / Math.hypot(dx, dz) + 0.0015 - Math.hypot(dx, dz) / 2) < 1e-5
              );
            });
          return (by && highOf.get(by)) ?? 0;
        }),
      };
    }),
  };
};
/** 一截柱子：从 low 到 high，顶上歪一点点 */
const drum = (o: P[], low: number, high: number, tip: number, chips: number, r: () => number) => {
  const wide = Math.max(...o.map((p) => Math.hypot(...p))),
    cuts: Cut[] = o.map((a, i) => {
      const b = o[(i + 1) % o.length],
        n = new T.Vector3(b[1] - a[1], 0, a[0] - b[0]);
      if (n.x * a[0] + n.z * a[1] < 0) n.negate();
      n.normalize();
      return { n, d: n.x * a[0] + n.z * a[1] };
    }),
    top = { n: askew(UP, tip, r() * 6.283), d: 0 };
  top.d = high * top.n.y;
  cuts.push(top, { n: new T.Vector3(0, -1, 0), d: -low });
  /* 顶上磕掉一两个角 */
  for (let k = 0; k < chips; k++) {
    const p = o[Math.floor(r() * o.length)],
      n = new T.Vector3(p[0], wide * (0.5 + r() * 0.9), p[1]).normalize();
    cuts.push({ n, d: n.x * p[0] + n.y * high + n.z * p[1] - wide * (0.08 + r() * 0.16) });
  }
  return carve([wide * 1.4, Math.max(high, 1e-3) * 1.2 + 0.2, wide * 1.4], cuts);
};

/** 石柱丛：六棱的柱子一根挨一根，后面高前面矮，像一架石头做的管风琴 */
export const columns: Asset = {
  id: "stone-columns",
  name: "六棱石柱",
  group: "stone",
  place: "point",
  span: 0.5,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 2,
      step: 0.05,
      at: 1.1,
      u: "米",
      d: 2,
      roam: [0.75, 1.45],
    },
    { t: "num", key: "count", name: "几根", min: 3, max: 40, step: 1, at: 21, d: 0, roam: [11, 31] },
    {
      t: "num",
      key: "thick",
      name: "一根多粗",
      min: 0.1,
      max: 0.3,
      step: 0.01,
      at: 0.155,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.13, 0.2],
    },
    {
      t: "num",
      key: "steps",
      name: "往前矮下去",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.85,
      d: 2,
      roam: [0.45, 1],
    },
    {
      t: "num",
      key: "vary",
      name: "高低不齐",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.7,
      d: 2,
      roam: [0.3, 1.25],
    },
    {
      t: "num",
      key: "joint",
      name: "断成一节一节",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.1, 0.9],
    },
    { t: "num", key: "pals", name: "倒下几截", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [0, 4] },
    ...rockInks(undefined, ["warm", "warm", "dark", "dark", "blue", "rose"]),
  ],
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "coast", "ruin"], wide: 0.6, most: 1 },
  sown: { many: 1.1, tall: 1.15, inner: true },
  pieces: (v) => [
    /* 前八个是一丛，后四个是倒在脚边的一截；再后面是叶子 */
    ...Array.from({ length: KINDS + 4 }, (_, i) => ({
      key: `stone-columns|${i}|${JSON.stringify(v)}`,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 167 + 81),
          light = ink(str(v, "light")),
          look = (seed: number, height: number) => {
            const l = rockLook(rockInkOf(v), {
              height,
              seed,

              round: 0.12,
              odd: 0.8,
            });
            /* 截面再亮一点，一根根才数得清 */
            return {
              ...l,
              face: (n: T.Vector3, p: T.Vector3, luck: number) =>
                blend(l.face(n, p, luck), light, smooth(0.7, 0.95, n.y) * 0.4),
            };
          };
        if (i >= KINDS) {
          /* 躺着的一截，小半个埋在土里。做成半长 0.3 米，摆的时候再缩 */
          const long = 0.3 * r.of(0.8, 1.15),
            b = drum(ring(6, 0.17, 0.17, 0.08, r), -long, long, 0.12, detail ? 0 : 1, r);
          hew(
            moved(
              b,
              place([0, 0.1, 0], r.of(-0.4, 0.4), 1, r.of(-0.3, 0.3), Math.PI / 2 + r.of(-0.12, 0.12)),
            ),
            { ...look(i, 0.3), hideBelow: undefined },
            l.solid,
          );
          return l;
        }
        const tall = num(v, "tall");
        standOf(i, v).all.forEach((c, n) => {
          const own = dice(i * 311 + n * 17 + 5),
            /* 高的断成两三截，每一截错开一点点，接缝处才有一道细细的影子 */
            cuts =
              detail === 2
                ? 0
                : (detail ? Math.floor : Math.round)((c.high / 0.34) * num(v, "joint") * own.of(0.5, 1.5)),
            stops = [
              -0.12,
              ...Array.from({ length: cuts }, (_, k) => (c.high * (k + own.of(0.7, 1.2))) / (cuts + 1)),
              c.high,
            ],
            seed = i * 50 + n;
          for (let k = 0; k + 1 < stops.length; k++) {
            const top = k + 2 === stops.length,
              /* 上面一截比下面的细一圈，露出一道窄窄的台沿 */
              slip: P = k ? [own.of(-0.002, 0.002), own.of(-0.002, 0.002)] : [0, 0],
              thin = k ? 0.978 : 1,
              o = c.o.map((p): P => [p[0] * thin + slip[0], p[1] * thin + slip[1]]),
              up = stops[k + 1];
            hew(
              moved(
                drum(o, stops[k], up, top ? own.of(0.025, 0.105) : 0, top && !detail ? 1 : 0, own),
                new T.Matrix4().makeTranslation(c.x, 0, c.z),
              ),
              {
                ...look(seed * 3 + k, tall),
                /* 一根柱子从下到上是同一种深浅 */
                hideBelow: undefined,
                hide: (n, at) => {
                  if (n.y < -0.5) return !k || detail === 2;
                  /* 近处两边都画：柱子之间有一线缝，都藏起来就透光 */
                  if (n.y > 0.3 || detail < 2) return false;
                  /* 旁边那根比我整根还高，这一面就看不见。只比整根，不比这一截：两边都藏起来就透光了 */
                  const [x, z] = [at.x - c.x, at.z - c.z];
                  let best = 0,
                    far = Infinity;
                  c.o.forEach((a, e) => {
                    const b = c.o[(e + 1) % c.o.length],
                      d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z);
                    if (d < far) [far, best] = [d, e];
                  });
                  return c.next[best] > c.high;
                },
              },
              l.solid,
            );
          }
        });
        return l;
      },
    })),
    /* 只给柱顶上积了土、冒出来的那一小丛用；脚边的归草场长 */
    ...tufts(herbInk(str(v, "herb"))),
  ],
  lay(site, v) {
    const r = dice(site.seed * 71 + 9),
      [x, z] = site.points[0],
      i = site.seed % KINDS,
      s = site.r / 0.5,
      { all, rx, rz } = standOf(i, v),
      out = pals(site, num(v, "pals"), 4, [rx * 0.98 * s, rz * 0.98 * s], s, {
        from: KINDS,
        small: [0.42, 0.62],
        flat: 1,
        /* 都倒在前面和两边，后面看不见 */
        toward: (k, luck) => 0.5 + k * 1.15 + luck * 0.8,
      }),
      [c, q] = [Math.cos(site.yaw), Math.sin(site.yaw)],
      at = (p: Column) => [x + (p.x * c + p.z * q) * s, z + (-p.x * q + p.z * c) * s];
    out.puts.unshift({ piece: i, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    /* 矮的那几根顶上积了土，长出一小丛 */
    all.forEach((p, n) => {
      const own = dice(site.seed * 13 + n * 7);
      if (own() > num(v, "herbs") * 0.2 || p.high > num(v, "tall") * 0.62) return;
      const [px, pz] = at(p);
      out.puts.push({
        piece: KINDS + 4 + Math.floor(own() * TUFTS),
        m: place([px, p.high * s - 0.004, pz], own() * 6.283, num(v, "thick") * 5.6 * s * own.of(0.8, 1.1)),
        tint: own.of(0.95, 1.08),
        part: true,
      });
    });
    return {
      ...out,
      blocks: [
        ...all.map((p) => ({
          t: "post" as const,
          x: at(p)[0],
          z: at(p)[1],
          r: num(v, "thick") * 0.52 * s,
          top: p.high * s,
        })),
        ...out.blocks,
      ],
    };
  },
};

export default columns;
