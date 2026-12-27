import * as T from "three";
import { dice, lump, place, Solid, type Lump, type V3 } from "../../engine/kit/clay";
import { rock, rockInk } from "../../engine/kit/rock";
import { boxOf, clip, middle, rubble, shift, type P2, type Ring } from "../../engine/kit/rubble";
import type { Cut } from "../../engine/kit/stone";
import { drain } from "../../engine/motion/slices";
import { num, str, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { BARE } from "./edging";
import { within } from "./run";
import { onSite, FEW } from "./spot";
import { creep, vine, type Face } from "./vine";
import { STONES } from "./pillar";
import { vineKnobs, vineLook } from "./wall-kit";

const slab = (x: number, y: number): Ring => [
  [-x, -y],
  [x, -y],
  [x, y],
  [-x, y],
];
const BASES: [string, string][] = [["#c0b3a5", "#d0c4b4"], ["#c0b3a5", "#d0c4b4"], ...STONES.slice(2, 5)];
/** 石拱门：两边石柱，中间一圈楔形的拱石，最上面一块拱心石；两侧的矮墙一级级下去 */
export const stoneArch: Asset = {
  id: "stone-arch",
  name: "石拱门",
  group: "fence",
  place: "point",
  span: 0.5,
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "门洞多宽",
      min: 0.3,
      max: 1,
      step: 0.01,
      at: 0.5,
      u: "米",
      d: 2,
      roam: [0.42, 0.64],
    },
    {
      t: "num",
      key: "tall",
      name: "石柱多高",
      min: 0.2,
      max: 0.9,
      step: 0.01,
      at: 0.44,
      u: "米",
      d: 2,
      roam: [0.34, 0.6],
    },
    {
      t: "sel",
      key: "shape",
      name: "拱顶",
      at: "round",
      options: [
        ["round", "圆拱"],
        ["point", "尖拱"],
        ["flat", "一整条石梁"],
        ["ruin", "塌了半边"],
      ],
      roam: ["round", "ruin", "flat", "point", "round", "round"],
    },
    {
      t: "num",
      key: "ring",
      name: "拱圈多厚",
      min: 0.08,
      max: 0.24,
      step: 0.01,
      at: 0.15,
      u: "米",
      d: 2,
      roam: [0.12, 0.19],
    },
    { t: "num", key: "deep", name: "多深", min: 0.12, max: 0.45, step: 0.01, at: 0.22, u: "米", d: 2 },
    { t: "num", key: "wedges", name: "几块拱石", min: 5, max: 15, step: 2, at: 9, d: 0, roam: [7, 12] },
    {
      t: "num",
      key: "wing",
      name: "两侧的矮墙",
      min: 0,
      max: 0.7,
      step: 0.05,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [-0.05, 0.6],
    },
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.15, 0.8] },
    { t: "num", key: "round", name: "棱角磨圆", min: 0, max: 1.6, step: 0.05, at: 1, d: 2 },
    ...vineKnobs(0.25, 0, { climbs: [0, 0.8], blooms: [-0.3, 0.8], kinds: ["five", "rose", "bell"] }),
    { t: "col", key: "base", name: "石头", at: "#c0b3a5", roam: BASES.map((c) => c[0]), tie: "stone" },
    { t: "col", key: "light", name: "朝上的面", at: "#d0c4b4", roam: BASES.map((c) => c[1]), tie: "stone" },
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["hero", "near", "far"], mood: ["ruin", "garden", "valley", "village"], wide: 0.6, k: 1.3 },
  pieces: (v) =>
    Array.from({ length: FEW }, (_, i) => {
      /* 几十块石头加一身藤，做一段歇一下 */
      const craft = function* (detail: Detail): Generator<void, Lump> {
        const l = lump(),
          r = dice(i * 67 + 21),
          a = num(v, "wide") / 2,
          H = num(v, "tall"),
          ring = num(v, "ring"),
          D = num(v, "deep") / 2,
          loose = num(v, "loose"),
          look = rockInk(str(v, "base"), str(v, "light")),
          /** 一块石头：half 是半长、半高、半深，planes 再切几刀（拱石两边朝着圆心） */
          put = (
            half: V3,
            at: V3,
            o: { turn?: number; planes?: Cut[]; out?: number; bare?: (n: P2) => boolean } = {},
          ) => {
            const tone = 0.95 + r() * 0.1,
              deep = half[2] * (1 + (r() - 0.35) * 0.1 * loose) + (o.out ?? 0),
              one = new Solid();
            rock(
              {
                ring: (o.planes ?? []).reduce((g, k) => clip(g, k.n.x, k.n.y, k.d), slab(half[0], half[1])),
                front: deep,
                back: deep,
                worn: num(v, "round"),
                loose: 0.3 + loose,
                bevel: 0,
                bare: o.bare ?? (([x]) => Math.abs(x) > 0.6),
                seed: Math.floor(r() * 1e5),
              },
              look,
              detail,
              one,
            );
            for (let k = 0; k < one.ink.length; k++) one.ink[k] *= tone;
            l.solid.add(
              one,
              place(
                [at[0], at[1], at[2] + (r() - 0.5) * 0.014 * loose],
                (r() - 0.5) * 0.05 * loose,
                1,
                0,
                o.turn ?? 0,
              ),
            );
          },
          /* 石柱：三四块摞起来，宽窄略有出入 */
          n = Math.max(2, Math.round(H / 0.145)),
          shape = str(v, "shape"),
          ruin = shape === "ruin",
          /** 塌的是哪一边 */ down = i % 2 ? 1 : -1,
          sunk = 0.07;
        for (const q of [-1, 1]) {
          yield;
          let y = -sunk;
          for (let k = 0; k < n; k++) {
            const top = (H * (k + 1)) / n,
              h = (top - y) / 2,
              w = ring * r.of(0.96, 1.1);
            /* 塌了的那一边，柱子只剩半截 */
            if (!(ruin && q === down && k >= Math.max(1, Math.round(n * 0.62))))
              put([w / 2, h, D], [q * (a + w / 2), y + h, 0]);
            y = top;
          }
          /* 旁边接的矮墙：和矮石墙一样的砌法，往外一级级矮下去 */
          const wing = num(v, "wing") * r.of(0.78, 1.15),
            high = H * 0.92,
            size = within(H * 0.31, 0.1, 0.15);
          if (wing < 0.07) continue;
          const list = rubble({
            wide: wing + 0.05,
            high: high + 0.02,
            size,
            seed: i * 13 + (q > 0 ? 2 : 7),
            wild: 0.35 + 0.6 * loose,
            uneven: 0.5,
          }).map((t) => ({ ...t, box: boxOf(t.ring), mid: middle(t.ring) }));
          list.sort((p, c) => p.slab.v0 - c.slab.v0);
          const kept: typeof list = [];
          for (const t of list) {
            const lid = high * (1.05 - 0.72 * (t.mid[0] / wing));
            if (t.slab.v0 > 0.01) {
              const held = kept.reduce(
                (m, k) =>
                  Math.abs(k.slab.v1 - t.slab.v0) < 1e-6
                    ? m + Math.max(0, Math.min(k.slab.u1, t.slab.u1) - Math.max(k.slab.u0, t.slab.u0))
                    : m,
                0,
              );
              if (t.mid[1] > lid || held < (t.slab.u1 - t.slab.u0) * 0.6) continue;
            }
            kept.push(t);
          }
          yield;
          for (const t of kept) {
            const [u, w] = t.mid,
              one = new Solid(),
              /* 左边那截是右边的镜像：从柱子往外数 */
              flip = (g: Ring): Ring => (q > 0 ? g : g.map((p): P2 => [-p[0], p[1]]).reverse());
            rock(
              {
                ring: flip(shift(t.ring, -u, -w)),
                pins: t.pins.map((g) => flip(shift(g, -u, -w))),
                front: D * 0.92,
                back: D * 0.92,
                worn: num(v, "round"),
                loose: 0.3 + loose * 1.4,
                bevel: 0,
                bare: ([x]) => x * q > 0.7 && t.box.u1 > wing,
                seed: t.luck % 9973,
              },
              look,
              detail,
              one,
            );
            const tone = r.of(0.93, 1.05);
            for (let k = 0; k < one.ink.length; k++) one.ink[k] *= tone;
            l.solid.add(one, place([q * (a + ring - 0.03 + u), w - 0.02, 0]));
          }
        }
        /* 拱石：每块两边都朝着圆心切斜，正中间那块大一圈、往外凸一点 */
        yield;
        const wedges = num(v, "wedges"),
          mid = a + ring / 2,
          bits = Array.from({ length: wedges }, (_, k) => (k === (wedges - 1) / 2 ? 1.16 : r.of(0.92, 1.08))),
          sum = bits.reduce((p, c) => p + c, 0);
        let at = 0;
        if (shape === "flat") {
          /* 一整条厚石梁架在两根柱子上，上面再压一条窄的 */
          put([a + ring * 1.22, ring * 0.52, D * 1.04], [0, H + ring * 0.52, 0], {
            turn: r.of(-0.012, 0.012),
          });
          put(
            [(a + ring) * r.of(0.62, 0.74), ring * 0.24, D * 0.86],
            [r.of(-0.03, 0.03), H + ring * 1.26, 0],
          );
        }
        if (shape === "point") {
          /* 尖拱：左右各一段弧，圆心挪到对面去，在正中碰头 */
          const c = a * 0.62,
            R = a + c + ring / 2,
            whole = Math.acos(c / (R + ring / 2)),
            m = Math.max(2, Math.ceil(wedges / 2));
          for (const q of [-1, 1])
            for (let k = 0; k < m; k++) {
              const half = whole / m / 2,
                angle = half * (2 * k + 1),
                far = R + r.of(-0.003, 0.006),
                turn = q * (angle - Math.PI / 2),
                at2: V3 = [q * (Math.cos(angle) * far - c), H + Math.sin(angle) * far, 0],
                /* 正中那一刀：竖直的，两边的石头贴着它 */
                nx = Math.cos(turn),
                ny = -Math.sin(turn);
              put([(R + ring) * Math.tan(half) + 0.02, ring / 2, D], at2, {
                turn,
                bare: ([, y]) => Math.abs(y) > 0.9,
                planes: [
                  ...[1, -1].map((e) => ({
                    n: new T.Vector3(e * Math.cos(half), -Math.sin(half), 0),
                    d: Math.sin(half) * far,
                  })),
                  { n: new T.Vector3(-q * nx, -q * ny, 0), d: q * at2[0] - 0.002 },
                ],
              });
            }
        }
        if (ruin)
          /* 掉在地上的两三块 */
          for (let k = 0; k < 3; k++)
            put(
              [ring * r.of(0.42, 0.6), ring * r.of(0.32, 0.42), D * r.of(0.6, 0.85)],
              [down * (a * (0.1 + k * 0.62)), ring * 0.26, (k % 2 ? 1 : -1) * D * r.of(1.5, 2.1)],
              { turn: r.of(-0.25, 0.25) },
            );
        if (shape === "round" || ruin)
          bits.forEach((b, k) => {
            const wide = (b / sum) * Math.PI,
              half = wide / 2,
              angle = Math.PI - (at + half),
              key = k === (wedges - 1) / 2,
              tall = ring / 2 + (key ? 0.02 : r.of(-0.004, 0.008)),
              /* 圆心在这块石头自己坐标里的 (0, -c) */
              c = mid + (key ? 0.02 : 0) * 0.8;
            at += wide;
            /* 塌了的：只剩站得住的那一头 */
            if (ruin && (down > 0 ? k : wedges - 1 - k) >= Math.round(wedges * 0.36)) return;
            put(
              [(a + ring + 0.07) * Math.tan(half), tall, D],
              [Math.cos(angle) * c, H + Math.sin(angle) * c, 0],
              {
                turn: angle - Math.PI / 2,
                out: key ? 0.012 : 0,
                bare: ([, y]) => Math.abs(y) > 0.9,
                planes: [1, -1].map((q) => {
                  const nn = new T.Vector3(q * Math.cos(half), -Math.sin(half), 0);
                  return { n: nn, d: Math.sin(half) * c };
                }),
              },
            );
          });
        /* 藤：顺着石柱往上，再沿着拱圈走 */
        const climb = num(v, "climb"),
          arc = Math.PI * mid,
          face =
            (q: number, back: number): Face =>
            (u, w) => {
              const side = Math.tanh(w / (ring * 0.42)) * ring * 0.42,
                z = back * (D + 0.006),
                n = new T.Vector3(0, 0, back);
              if (u < 0 || u > H * 2 + arc) return undefined;
              if (u < H) return { p: new T.Vector3(q * (mid - side), u, z), n };
              if (u > H + arc) return { p: new T.Vector3(-q * (mid - side), 2 * H + arc - u, z), n };
              const t = (u - H) / mid;
              if (shape === "flat") {
                /* 顺着石梁横过去 */
                const w = Math.min(1, (u - H) / (ring * 0.6));
                return {
                  p: new T.Vector3(
                    q * (mid - side * 0.6 - Math.max(0, u - H - ring * 0.6)),
                    H + ring * 0.55 * w,
                    back * (D * 1.04 + 0.008),
                  ),
                  n,
                };
              }
              if (shape === "point") {
                const c = a * 0.62,
                  far = a + c + ring / 2,
                  e = Math.min(Math.acos(c / far), (u - H) / far);
                return {
                  p: new T.Vector3(q * (Math.cos(e) * (far - side) - c), H + Math.sin(e) * (far - side), z),
                  n,
                };
              }
              return {
                p: new T.Vector3(q * Math.cos(t) * (mid - side), H + Math.sin(t) * (mid - side), z),
                n,
              };
            },
          grown = lump(),
          leaf = vineLook(v, 0.092),
          runs = climb <= 0 ? 0 : 1 + Math.floor(climb * 5.2),
          first = ruin ? -down : r() < 0.5 ? 1 : -1;
        for (let k = 0; k < runs; k++) {
          yield;
          const q = k % 3 === 0 ? first : -first,
            back = k % 2 ? -1 : 1,
            reach = ruin
              ? q === down
                ? H * 0.5
                : H + arc * 0.3
              : shape === "flat"
                ? H + ring + a
                : H + arc * 0.5,
            long = reach * Math.min(1.5, (0.5 + climb * 1.1) * (k ? r.of(0.6, 1) : 1));
          vine(
            grown,
            {
              grips: creep(face(q, back), {
                u: 0,
                v: ring * r.of(-0.3, 0.3),
                heading: 0,
                length: long,
                wander: 0.6,
                seed: i * 50 + k + 3,
              }),
              seed: i * 50 + k,
              detail,
              dense: 0.8 + climb * 0.6,
              shoots: 2 + climb * 2,
              thick: 0.009,
            },
            leaf,
          );
        }
        l.solid.add(grown.solid);
        l.leafy.add(grown.leafy);
        return l;
      };
      return { key: `stone-arch|${i}|${JSON.stringify(v)}`, make: (d: Detail) => drain(craft(d)), craft };
    }),
  lay(site, v) {
    const s = site.r / 0.5,
      r = dice(site.seed * 23 + 5),
      [x, z] = site.points[0],
      at = onSite(site, s),
      a = num(v, "wide") / 2,
      ring = num(v, "ring"),
      D = (num(v, "deep") / 2) * s,
      wing = num(v, "wing") * 0.9,
      long = ring + wing,
      blocks: Block[] = [];
    for (const q of [-1, 1])
      for (let d = 0; d <= long; d += D / s)
        blocks.push({
          t: "post",
          ...at(q * (a + Math.min(long, d + D / s)), 0),
          r: D,
          top: num(v, "tall") * s * (d < ring ? 1.4 : 0.8),
        });
    const legs: Foot[] = [-1, 1].flatMap((q) =>
        [0.25, 0.75].map((f) => ({
          ...at(q * (a + long * f), 0),
          rx: long * 0.32 * s,
          rz: D * 0.97,
          yaw: site.yaw,
          ...BARE,
          dark: 0.5,
        })),
      ),
      /* 门洞里踩出来的路，前后各多出来一截 */
      way: Foot = { ...at(0, 0), rx: a * s, rz: D * 1.5, yaw: site.yaw, ...BARE, dark: 0.2 };
    return {
      puts: [{ piece: site.seed % FEW, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.04) }],
      feet: [...legs, way],
      skirt: {
        around: legs,
        posts: [-1, 1].flatMap((q) => [at(q * (a + long), 0), at(q * (a + 0.02), D / s)]),
        gaps: [{ ...way, rx: way.rx * 0.8 }],
      },
      blocks,
    };
  },
};

export default stoneArch;
