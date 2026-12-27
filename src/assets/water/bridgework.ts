import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { domeSprays, lightSprays, OUTLINES, rosette } from "../../engine/kit/leaves";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { STONE, type StoneInk } from "../../engine/kit/stone";
import type { Block, Detail, Foot, Knob, Lamp, Piece, Put, Values } from "../../engine/things/types";
import { str } from "../../engine/things/types";
import { log, rope } from "../fences/wood";
import { BLOOMS, lantern, planter } from "../houses/bits";
import { timber, turned } from "../houses/slab";
import { blossom } from "../props/greens";
import { pole, potted } from "../scenes/common";
import { hew, moved, rockLook, slabBlock, soften } from "../stones/rock";
import { cobble, cobbles } from "./shore";
import { beam, seat, stake, stakeFoot, type Deck } from "./span";

/* 几座木桥共用的花样：两边的栏杆、桥面怎么铺、桥头立什么、挂什么。每一样都有几种做法，由种子去配 */

type Pick = [value: string, name: string][];
export const RAILS: Pick = [
  ["none", "没有"],
  ["curve", "弯栏"],
  ["bars", "直栏"],
  ["cross", "斜撑"],
  ["rope", "绳子"],
  ["branch", "树枝"],
];
export const DECKS: Pick = [
  ["boards", "横板"],
  ["logs", "圆木"],
  ["long", "顺板"],
];
export const AGES: Pick = [
  ["new", "完好"],
  ["patched", "补过几块"],
  ["gappy", "缺了一块"],
];
export const ENDS: Pick = [
  ["stake", "圆木桩"],
  ["square", "方柱"],
  ["stone", "石墩"],
  ["rock", "圆石"],
];
export const HANGS: Pick = [
  ["none", "没有"],
  ["lamp", "灯笼"],
  ["flower", "花箱"],
  ["vine", "花藤"],
];
export const choice = (key: string, name: string, options: Pick, at: string, roam: string[]): Knob => ({
  t: "sel",
  key,
  name,
  at,
  options,
  roam,
  zone: "whole",
});

/** 桥用的木头：一半还是平常那种暖木色，另外有蜜色、红棕、深棕、晒灰的 */
const BRIDGE_WOODS: [base: string, light: string, shade: string][] = [
  ["#be9570", "#deb78d", "#906f5e"],
  ["#be9570", "#deb78d", "#906f5e"],
  ["#be9570", "#deb78d", "#906f5e"],
  ["#cda679", "#e8c795", "#977660"],
  ["#aa7a5a", "#cc9c76", "#75504a"],
  ["#93735a", "#b69677", "#634c49"],
  ["#aaa091", "#c9bfae", "#7a757c"],
];
/** 给木头的三个颜色配上会换的几套 */
export const woodsOn = (knobs: Knob[]): Knob[] =>
  knobs.map((k) => {
    const i = ["base", "light", "shade"].indexOf(k.key);
    return k.t === "col" && i >= 0 ? { ...k, roam: BRIDGE_WOODS.map((w) => w[i]), tie: "wood" } : k;
  });
/** 朱漆的木头：不是大红，是褪了一点的 */
export const LACQUER = { base: "#c5745a", light: "#e09a7b", shade: "#8d4f4c" };

/** 桥上临时登记零件：同一种只登记一次，两副样子里一样的零件就共用一份 */
export const bag = (from = 0) => {
  const own: Piece[] = [],
    known = new Map<string, number>();
  return {
    own,
    use(p: Piece) {
      let k = known.get(p.key);
      if (k === undefined) known.set(p.key, (k = from + own.push(p) - 1));
      return k;
    },
  };
};

/* ---------- 桥面 ---------- */
/** 圆木桥面的一根，六种。长 wide，粗细和木板的宽一样，用的时候照桥宽拉长 */
export const billets = (wide: number, thick: number, colours: WoodInk): Piece[] =>
  Array.from({ length: 6 }, (_, i) => ({
    key: `bridge-billet|${i}|${JSON.stringify([wide, thick, colours])}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 37 + 11),
        q = (thick / 2) * r.of(0.9, 1.04);
      pole(l.solid, new T.Vector3(-wide / 2, 0, 0), new T.Vector3(wide / 2, 0, 0), {
        from: q,
        to: q * r.of(0.88, 1),
        colours,
        seed: i * 13 + 5,
        detail,
        sides: 9,
        ends: "both",
        bend: r.of(-0.006, 0.006),
      });
      return l;
    },
  }));
/** 旧一点：换过一两块新板，颜色浅、钉得歪；再旧就少了一块，看得见底下的梁和水 */
export const aged = (puts: Put[], age: string, seed: number): Put[] => {
  if (age === "new" || puts.length < 5) return puts;
  const r = dice(seed * 7 + 41),
    n = puts.length,
    at = 1 + Math.floor(r() * (n - 2)),
    gone = age === "gappy" ? 2 + Math.floor(r() * (n - 4)) : -1,
    fresh = new Set([at, ...(n > 8 ? [(at + 3 + Math.floor(r() * (n - 6))) % n] : [])]);
  return puts.flatMap((p, i): Put[] => {
    if (i === gone) return [];
    if (!fresh.has(i)) return [p];
    const lift = new T.Matrix4().makeTranslation(0, 0.006, 0),
      skew = place([0, 0, 0], r.of(0.03, 0.07) * (r() < 0.5 ? -1 : 1));
    return [{ ...p, m: lift.multiply(p.m).multiply(skew), tint: [1.2, 1.17, 1.12] }];
  });
};
/** 顺着桥铺的几块长板 */
export const longBoards = (
  into: Solid,
  d: Deck,
  floor: (x: number) => number,
  thick: number,
  c: WoodInk,
  seed: number,
  detail: Detail,
) => {
  const n = Math.max(2, Math.round(d.wide / 0.15)),
    r = dice(seed * 11 + 3),
    rows = d.arch(0) > 0.01 ? [12, 8, 4][detail] : 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-1, 1].map((e) => e * (d.long / 2 + r.of(-0.03, 0.012)));
    beam(
      {
        path: Array.from({ length: rows + 1 }, (_, k): [number, number] => {
          const x = a + ((b - a) * k) / rows;
          return [x, floor(x) - thick / 2 + (i % 2 ? 0.003 : -0.002)];
        }),
        z: ((i + 0.5) / n - 0.5) * d.wide,
        wide: d.wide / n - 0.009,
        tall: thick,
        bevel: 0.006,
        colours: c,
        seed: seed + i * 7,
        tone: r.of(0.92, 1.08),
      },
      into,
    );
  }
};

/* ---------- 栏杆 ---------- */
export type Rail = {
  kind: string;
  /** 两头的柱子各离正中多远 */ half: number;
  /** 栏杆离桥的中线多远 */ z: number;
  /** 桥面在 x 处有多高 */ floor(x: number): number;
  /** 离桥面多高、多粗，中间几根柱子 */ tall: number;
  bar: number;
  posts: number;
  post: number;
  wood: WoodInk;
};
/** 一小段竖着的方木 */
export const upright = (
  into: Solid,
  x: number,
  low: number,
  high: number,
  z: number,
  wide: number,
  colours: WoodInk,
  seed: number,
) =>
  beam(
    {
      path: [
        [x, low],
        [x + 1e-4, high],
      ],
      z,
      wide,
      tall: wide,
      bevel: 0.007,
      colours,
      seed,
      plain: true,
    },
    into,
  );
const at3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 桥两边的栏杆，从这头的柱子到那头的柱子 */
export const railing = (into: Solid, o: Rail, detail: Detail) => {
  if (o.kind === "none") return;
  const far = detail === 2,
    { floor, tall, bar, wood: c, half } = o,
    n = [20, 12, 5][detail],
    arc = (up: (t: number) => number): [number, number][] =>
      Array.from({ length: n + 1 }, (_, i) => {
        const t = (i / n) * 2 - 1;
        return [t * half, floor(t * half) + up(t)];
      }),
    /** 中间立几根：给了数照数，不够密的自己补 */
    stops = (gap: number) => {
      const m = Math.max(o.posts, Math.round((half * 2) / gap) - 1);
      return Array.from({ length: m }, (_, i) => ((i + 1) / (m + 1)) * 2 - 1);
    };
  for (const k of [-1, 1]) {
    const z = k * o.z;
    if (o.kind === "curve" || o.kind === "bars" || o.kind === "cross")
      /* 扶手比桥面更弯一点，两头落进柱子里 */
      beam(
        {
          path: arc((t) => tall - 0.02 * t * t),
          z,
          wide: bar * 1.1,
          tall: bar,
          bevel: 0.008,
          colours: c,
          seed: 21 + k,
          tone: 1.02,
        },
        into,
      );
    if (o.kind === "curve") {
      for (let i = 0; i < o.posts; i++) {
        const x = ((i + 1) / (o.posts + 1) - 0.5) * 2 * half;
        upright(into, x, floor(x) - 0.07, floor(x) + tall - bar * 0.4, z, bar * 0.9, c, 31 + i * 2 + k);
      }
    } else if (o.kind === "bars" || o.kind === "cross") {
      beam(
        {
          path: arc(() => 0.05),
          z,
          wide: bar * 0.8,
          tall: bar * 0.62,
          bevel: 0.006,
          colours: c,
          seed: 41 + k,
          tone: 0.98,
        },
        into,
      );
      const mids = o.kind === "bars" ? stops(0.95) : stops(0.5);
      for (const [i, t] of mids.entries())
        upright(
          into,
          t * half,
          floor(t * half) - 0.07,
          floor(t * half) + tall - bar * 0.3,
          z,
          bar * 0.86,
          c,
          31 + i * 2 + k,
        );
      if (o.kind === "bars") {
        const m = Math.max(3, Math.round((half * 2) / (far ? 0.2 : 0.1)));
        for (let i = 0; i < m; i++) {
          const t = ((i + 0.5) / m) * 2 - 1,
            x = t * half;
          if (mids.some((q) => Math.abs(q - t) * half < bar * 0.7)) continue;
          upright(into, x, floor(x) + 0.05, floor(x) + tall - bar * 0.4, z, bar * 0.46, c, 51 + i + k);
        }
      } else {
        /* 两根柱子中间一个叉 */
        const cells = [-1, ...mids, 1];
        for (let i = 0; i + 1 < cells.length; i++) {
          const [a, b] = [cells[i] * half + bar * 0.3, cells[i + 1] * half - bar * 0.3],
            low = 0.055,
            high = tall - bar * 0.45;
          [
            [low, high],
            [high, low],
          ].forEach(([p, q], j) => {
            if (far && j) return;
            timber(
              into,
              [
                at3(a, floor(a) + p, z + (j ? 0.006 : -0.006)),
                at3(b, floor(b) + q, z + (j ? 0.006 : -0.006)),
              ],
              {
                wide: bar * 0.42,
                tall: bar * 0.5,
                bevel: far ? 0 : 0.004,
                colours: c,
                seed: 61 + i * 2 + j,
              },
            );
          });
        }
      }
    } else if (o.kind === "rope") {
      const mids = stops(0.55),
        cells = [-1, ...mids, 1],
        r = dice(Math.round(half * 100) + k);
      for (const [i, t] of mids.entries()) {
        const one = log({
          r: o.post * 0.62,
          h: tall + 0.12,
          sunk: 0,
          seed: 71 + i * 3 + k,
          detail,
          colours: c,
        });
        into.add(one, place([t * half, floor(t * half) - 0.07, z], i));
      }
      for (const up of [tall, tall * 0.46])
        for (let i = 0; i + 1 < cells.length; i++) {
          const [a, b] = [cells[i] * half, cells[i + 1] * half],
            sag = (b - a) * r.of(0.09, 0.13);
          rope(
            {
              path: (t) =>
                at3(
                  a + (b - a) * t,
                  floor(a) + (floor(b) - floor(a)) * t + up - 0.015 - sag * 4 * t * (1 - t),
                  z,
                ),
              fat: 0.0125,
              rows: [9, 6, 3][detail],
              detail: detail ? 2 : 1,
            },
            into,
          );
        }
    } else if (o.kind === "branch") {
      const r = dice(Math.round(half * 90) + 17 + k),
        bark: WoodInk = {
          base: "#" + blend(ink(c.base), ink(c.shade), 0.45).getHexString(),
          light: "#" + blend(ink(c.light), ink(c.base), 0.5).getHexString(),
          shade: c.shade,
        },
        twig = (path: T.Vector3[], fat: number, seed: number, slim = 0.7) =>
          limb(
            {
              path,
              radius: (t) => fat * (1 - (1 - slim) * t) * (1 + 0.1 * Math.sin(t * 17 + seed)),
              around: [7, 6, 4][detail],
              rows: Math.min([10, 7, 3][detail], path.length * 3),
              colours: bark,
              seed,
              cap: true,
            },
            into,
          ),
        way = k > 0 ? 1 : -1;
      /* 扶手是一根弯弯的树枝，粗的一头朝外；底下几根立着的歪一点，再斜着搭两根细的 */
      twig(
        [-1.04, -0.62, -0.2, 0.22, 0.64, 1.04].map((t) =>
          at3(way * t * half, floor(way * t * half) + tall + r.of(-0.022, 0.022), z + r.of(-0.012, 0.012)),
        ),
        bar * 0.5,
        81 + k,
      );
      const mids = [-1, ...stops(0.42), 1];
      mids.slice(1, -1).forEach((t, i) => {
        const x = t * half,
          lean = r.of(-0.05, 0.05);
        twig(
          [
            at3(x, floor(x) - 0.06, z),
            at3(x + lean * 0.7, floor(x) + tall * 0.5, z + r.of(-0.01, 0.01)),
            at3(x + lean, floor(x) + tall + bar * 0.6, z),
          ],
          bar * 0.4,
          91 + i,
          0.8,
        );
      });
      if (!far)
        for (let i = 0; i + 1 < mids.length; i++) {
          const [a, b] = [mids[i] * half, mids[i + 1] * half],
            up = (i + (k > 0 ? 1 : 0)) % 2;
          twig(
            [
              at3(a, floor(a) + (up ? 0.04 : tall * 0.86), z),
              at3((a + b) / 2, floor((a + b) / 2) + tall * 0.45 + r.of(-0.02, 0.02), z + 0.008),
              at3(b, floor(b) + (up ? tall * 0.86 : 0.04), z),
            ],
            bar * 0.25,
            101 + i,
          );
        }
    }
  }
};

/* ---------- 桥头 ---------- */
/** 方柱：四面平，顶上压一块方帽、一颗圆头 */
const newel = (i: number, tall: number, wide: number, c: WoodInk): Piece => ({
  key: `bridge-newel|${i}|${JSON.stringify([tall, wide, c])}`,
  make(detail) {
    const l = lump(),
      far = detail === 2,
      body = { colours: c, bevel: far ? 0 : 0.008, seed: i * 7 + 3 };
    upright(l.solid, 0, -0.32, tall - 0.03, 0, wide, c, i * 5 + 1);
    timber(l.solid, [at3(-wide * 0.66, tall - 0.018, 0), at3(wide * 0.66, tall - 0.018, 0)], {
      ...body,
      wide: wide * 1.32,
      tall: 0.026,
    });
    const [base, light] = [ink(c.base), ink(c.light)],
      R = wide * 0.44;
    turned(
      l.solid,
      [
        [R * 0.62, tall - 0.008],
        [R * 0.95, tall + R * 0.45],
        [R, tall + R * 0.95],
        [R * 0.72, tall + R * 1.6],
        [0, tall + R * 1.9],
      ],
      far ? 5 : 9,
      { stuff: "wood", ink: (_, n) => blend(base, light, 0.25 + 0.75 * Math.max(0, n.y)) },
    );
    return l;
  },
});
/** 石墩：两块方石头垒成一根矮柱子，顶上一块扁的压着 */
export const pier = (i: number, tall: number, wide: number, c: StoneInk): Piece => ({
  key: `bridge-pier|${i}|${JSON.stringify([tall, wide, c])}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 59 + 13),
      cap = Math.min(0.05, tall * 0.2),
      parts = tall > 0.24 ? 2 : 1,
      far = detail === 2,
      put = (y: number, h: number, w: number, seed: number, slope: number, worn: number) => {
        const j = () => w * r.of(0.94, 1.05),
          o = soften(
            [
              [-j(), -j()],
              [j(), -j()],
              [j(), j()],
              [-j(), j()],
            ],
            far ? 0.3 : 0.5,
            r,
          );
        hew(
          moved(
            slabBlock({
              outline: o,
              height: h,
              slope,
              facets: far ? 0 : 2,
              facet: 0.05,
              worn: far ? 0 : worn,
              chips: far ? 0 : 2,
              deep: 0.004,
              seed,
            }),
            place([r.of(-0.004, 0.004), y, r.of(-0.004, 0.004)], r.of(-0.12, 0.12)),
          ),
          {
            ...rockLook(c, { height: tall * 1.25, seed, round: 0.12 }),
            hideBelow: undefined,
            /* 帽子底下暗一点，石头才是一块压着一块 */
            open: (p) =>
              (0.6 + 0.4 * smooth(-0.02, 0.1, p.y)) *
              (y < tall - cap - 0.001 ? 1 - 0.35 * smooth(tall - cap - 0.05, tall - cap, p.y) : 1),
          },
          l.solid,
        );
      };
    let y = -0.3;
    for (let k = 0; k < parts; k++) {
      const top = ((tall - cap) * (k + 1)) / parts;
      put(y, top - y, wide * (1 - k * 0.07), i * 17 + k * 5 + 2, 0.05, 0.007);
      y = top;
    }
    put(tall - cap, cap, wide * 1.2, i * 17 + 41, 0.02, 0.009);
    return l;
  },
});
/** 桥头挂灯的那根高柱子：一只弯臂伸出来，底下吊着小灯笼 */
const lampPost = (tall: number, thick: number, c: WoodInk): Piece => ({
  key: `bridge-lamp|${JSON.stringify([tall, thick, c])}`,
  make(detail) {
    const l = lump();
    l.solid.add(stake("bridge", 1, tall, thick, c).make(detail).solid);
    lantern(l.solid, [thick + 0.085, tall - 0.12, 0], {
      wood: c,
      back: thick * 0.4 + 0.085,
      yaw: Math.PI / 2,
      seed: 5,
      detail,
      s: 1.12,
    });
    return l;
  },
});
/** 搁在石墩顶上、桥板上的小灯笼 */
export const sittingLamp = (c: WoodInk): Piece => ({
  key: `bridge-lantern|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump();
    lantern(l.solid, [0, 0.068, 0], { wood: c, seed: 5, detail, s: 1.2 });
    return l;
  },
});
const pot = (i: number, bloom: string): Piece => ({
  key: `bridge-pot|${i}|${bloom}`,
  make(detail) {
    const l = lump();
    potted(l, at3(0, 0, 0), 1.25, bloom, i * 7 + 3, detail);
    return l;
  },
});

export type Dress = {
  d: Deck;
  seed: number;
  ends: string;
  hang: string;
  rail: string;
  wood: WoodInk;
  /** 柱子多粗，顶离脚下的地多高 */ post: number;
  top: number;
  /** 柱子的中线离桥头、离桥的中线多远 */ x: number;
  z: number;
  /** 桥面、扶手离桥面多高 */ floor(x: number): number;
  tall: number;
  bloom: string;
  /** 石墩用什么石头 */ stone?: StoneInk;
  use(p: Piece): number;
};
/** 桥头的四根柱子，还有挂着的灯、摆着的花 */
export const dressEnds = (o: Dress): { puts: Put[]; feet: Foot[]; blocks: Block[]; lamps: Lamp[] } => {
  const { d, use, wood, post, top } = o,
    puts: Put[] = [],
    feet: Foot[] = [],
    blocks: Block[] = [],
    lamps: Lamp[] = [],
    r = dice(o.seed * 61 + 7),
    glow = (x: number, y: number, z: number) => {
      const [px, pz] = d.spot(x, z);
      lamps.push({ x: px, y: y + d.over(x, z), z: pz, r: 0.9, colour: "#ffc873", power: 1.1, body: 0.08 });
    },
    /* 灯挂在斜对着的两个角上 */
    lit = (i: number, j: number) => o.hang === "lamp" && (i + j + o.seed) % 2 === 0 && (d.long > 1 || !i);
  [-1, 1].forEach((a, i) =>
    [-1, 1].forEach((b, j) => {
      const n = (i * 2 + j + o.seed) % 4,
        fat = o.ends === "stone" ? post * 1.75 : post,
        x = a * (o.x + (fat - post) * 0.4),
        z = b * (o.z + (fat - post) * 0.8),
        [px, pz] = d.spot(x, z);
      if (o.ends === "rock") {
        const size = r.of(0.1, 0.15),
          c = cobble(px, pz, size, o.seed * 31 + i * 4 + j, 0.05, false),
          k = use(cobbles("bridge")[c.put.piece]);
        puts.push({ ...c.put, piece: k, shy: false, wet: "span" });
        feet.push({ ...c.foot, shy: false, clear: 1, bare: 0.03 });
        blocks.push({ t: "ball", x: px, y: 0, z: pz, r: size });
        if (lit(i, j)) {
          const inx = a * (d.long / 2 - 0.09),
            inz = b * (d.wide / 2 - 0.08);
          puts.push({ piece: use(sittingLamp(wood)), m: seat(d, inx, o.floor(inx), inz), wet: "span" });
          glow(inx, o.floor(inx) + 0.08, inz);
        }
        return;
      }
      if (lit(i, j) && o.ends !== "stone") {
        const high = Math.max(top + 0.16, 0.52);
        puts.push({
          piece: use(lampPost(Math.round(high * 100) / 100, post, wood)),
          /* 灯朝桥外伸，不碍着走路 */
          m: seat(d, x, 0, z, { turn: a > 0 ? 0 : Math.PI }),
          wet: "span",
        });
        glow(x + a * (post + 0.085), high - 0.13, z);
        blocks.push({ t: "post", x: px, z: pz, r: post, top: high });
      } else {
        puts.push({
          piece: use(
            o.ends === "stone"
              ? pier(n, top, fat, o.stone ?? STONE)
              : o.ends === "square"
                ? newel(n, top, post * 1.75, wood)
                : stake("bridge", n, top, post, wood),
          ),
          m: seat(d, x, 0, z),
          wet: "span",
        });
        blocks.push({ t: "post", x: px, z: pz, r: fat, top });
        if (lit(i, j)) {
          puts.push({ piece: use(sittingLamp(wood)), m: seat(d, x, top - 0.004, z), wet: "span" });
          glow(x, top + 0.07, z);
        }
      }
      feet.push(stakeFoot(px, pz, fat));
      /* 没有栏杆挂花，就在桥头摆一盆 */
      if (o.hang === "flower" && o.rail === "none" && (i + j + o.seed) % 2) {
        const inx = a * (d.long / 2 - 0.13),
          inz = b * (d.wide / 2 - 0.095);
        puts.push({ piece: use(pot(n, o.bloom)), m: seat(d, inx, o.floor(inx), inz), wet: "span" });
      }
    }),
  );
  return { puts, feet, blocks, lamps };
};
/** 攀在细杆子上的一团叶子：四面都长，中间不垫暗芯，不然从底下看是一个绿疙瘩 */
const VINE = { deep: "#5b9a58", main: "#86bb5a", light: "#bcd975" };
export const clump = (
  l: Lump,
  at: T.Vector3,
  size: [number, number, number],
  leaf: number,
  blooms: number,
  bloom: string,
  seed: number,
  detail: Detail,
) => {
  const list = domeSprays({
    at: new T.Vector3(),
    radius: 1,
    squash: 1,
    count: [9, 7, 4][detail],
    from: -0.75,
    size: leaf,
    seed,
    loose: 0.8,
    lift: 0.5,
  });
  for (const s of list) s.at.set(s.at.x * size[0], s.at.y * size[1], s.at.z * size[2]).add(at);
  lightSprays(list, { strength: 0.6, reach: 1.1 });
  for (const s of list)
    rosette(l.leafy, s, {
      shape: {
        outline: OUTLINES.heart,
        length: 1,
        half: 0.44,
        rise: -0.25,
        curl: 0.12,
        sweep: 0,
        rows: detail ? 2 : 3,
      },
      leaves: detail === 2 ? 3 : 4,
      open: 0.85,
      ink: VINE,
      puff: s.dir
        .clone()
        .add(new T.Vector3(0, 0.5, 0))
        .normalize(),
      sway: 0.3,
    });
  const tops = list.filter((s) => s.dir.y > 0.1);
  for (let k = 0; k < Math.min(blooms, tops.length); k++) {
    const s = tops[(k * 2 + seed) % tops.length];
    blossom(
      {
        at: s.at.clone().addScaledVector(s.dir, leaf * 0.5),
        dir: s.dir,
        size: leaf * 0.52,
        colour: bloom,
        seed: seed + k,
        detail,
      },
      l,
    );
  }
};
/** 栏杆外面挂的花箱、顺着扶手爬过来的花藤。坐标和栏杆同一套 */
export const greenery = (
  o: { hang: string; rail: Rail; bloom: string; wood: WoodInk; seed: number },
  detail: Detail,
  l = lump(),
) => {
  const { rail: q } = o,
    r = dice(o.seed * 23 + 5);
  if (q.kind === "none") return l;
  if (o.hang === "flower") {
    const n = q.half > 0.75 ? 2 : 1;
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const x = n > 1 ? (i ? 0.44 : -0.44) * q.half : 0;
        planter(l, {
          at: [x, q.floor(x) + q.tall * 0.72, s * (q.z + q.bar * 0.55)],
          yaw: s > 0 ? 0 : Math.PI,
          wide: Math.min(0.34, q.half * 0.62),
          wood: o.wood,
          bloom: o.bloom,
          seed: o.seed * 3 + i + s + 9,
          legs: false,
          detail,
        });
      }
  }
  if (o.hang === "vine")
    /* 从一头爬上来，那一头最密，越往前越细 */
    for (const s of [-1, 1]) {
      const way = s * (o.seed % 2 ? 1 : -1),
        n = Math.round((q.half * 2 * (s > 0 ? 0.82 : 0.5)) / 0.13);
      for (let i = 0; i < n; i++) {
        const t = i / n,
          x = way * q.half * (-0.93 + (i * 0.13) / q.half),
          k = (1 - t * 0.55) * r.of(0.85, 1.12);
        clump(
          l,
          at3(x, q.floor(x) + q.tall * (i ? 1 : 0.8), s * q.z + r.of(-0.008, 0.012) * s),
          [0.078 * k, 0.048 * k, 0.05 * k],
          0.066 * k,
          i % 2 ? 2 : 0,
          o.bloom,
          o.seed * 9 + i * 5 + (s > 0 ? 100 : 0),
          detail,
        );
      }
    }
  return l;
};
export const bloomOf = (seed: number) => BLOOMS[(seed * 3) % BLOOMS.length];
/** 桥头、栏杆、挂的东西：三个选项 */
export const dressKnobs = (at: {
  rail: string;
  rails: string[];
  ends: string[];
  hangs: string[];
}): Knob[] => [
  choice("railing", "栏杆", RAILS, at.rail, at.rails),
  choice("ends", "桥头", ENDS, "stake", at.ends),
  choice("hang", "挂什么", HANGS, "none", at.hangs),
];
export const dressOf = (v: Values) => ({
  rail: str(v, "railing"),
  ends: str(v, "ends"),
  hang: str(v, "hang"),
});
