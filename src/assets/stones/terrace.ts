import * as T from "three";
import { dice, place, type Dice } from "../../engine/kit/clay";
import type { Block as Chunk } from "../../engine/kit/stone";
import { num, str, type Asset, type Block, type Values } from "../../engine/things/types";
import { looks, stand } from "../scenes/common";
import { hew, moved, rockInkOf, rockInks, rockLook, slabBlock } from "./rock";
import { coverKnob, growKnob, growOn, mossOver } from "./traits";

const KINDS = 5;
/** 一层：从上往下看的轮廓中心、两个半径，顶和底多高 */
type Tier = { x: number; z: number; a: number; b: number; low: number; high: number };
/** 第 i 个样子每一层多大、偏到哪。摆的时候球要能踩上去，所以单独算 */
const tiersOf = (v: Values, i: number): Tier[] => {
  const r = dice(i * 263 + 47),
    n = num(v, "count"),
    tall = num(v, "tall"),
    wide = num(v, "wide"),
    all: Tier[] = [];
  let [x, z, a, b, y] = [0, 0, wide / 2, (wide / 2) * r.of(0.68, 0.8), 0];
  /* 一层比一层薄，也一层比一层小；都往后面一个角上靠：那一侧是直直的崖壁，另一侧和前面露出一级级台子 */
  const way = str(v, "kind") === "mesa" ? r.of(-0.2, 0.2) : (i % 2 ? 1 : -1) * r.of(0.55, 0.95),
    lean = str(v, "kind") === "mesa" ? 0.25 : 0.95;
  for (let k = 0; k < n; k++) {
    const h = (tall / n) * (1.2 - (0.4 * k) / Math.max(1, n - 1)) * r.of(0.85, 1.15);
    all.push({ x, z, a, b, low: k ? y - 0.03 : 0, high: y + h });
    y += h;
    const k2 = 1 - num(v, "step") * r.of(0.75, 1.2),
      [na, nb] = [a * k2, b * k2];
    x += way * (a - na);
    z -= lean * (b - nb);
    [a, b] = [na, nb];
  }
  return all;
};
/** 一层里并排的几块：各占哪一段、往前探多少、比这一层高多少 */
type Lump = { t: Tier; k: number };
const chunksOf = (tiers: Tier[], i: number): Lump[] =>
  tiers.flatMap((t, k) => {
    const r = dice(i * 71 + k * 13 + 5),
      n = k === tiers.length - 1 ? (t.a > 0.34 ? 2 : 1) : t.a > 0.42 ? 3 : 2,
      cuts = Array.from({ length: n + 1 }, (_, q) =>
        q && q < n ? (q / n) * 2 - 1 + r.of(-0.22, 0.22) : q ? 1 : -1,
      ),
      h = t.high - t.low;
    return Array.from({ length: n }, (_, q): Lump => {
      const [x0, x1] = [cuts[q], cuts[q + 1]],
        /* 两块挨着的互相插进去一点，不留缝 */
        a = ((x1 - x0) / 2) * t.a + 0.035,
        front = r.of(-0.02, 0.1) * (n > 1 ? 1 : 0.3),
        /* 两边的往后让一让，整层才有弧度 */
        back = Math.abs((x0 + x1) / 2) * t.b * 0.24;
      return {
        k,
        t: {
          x: t.x + ((x0 + x1) / 2) * t.a,
          z: t.z + front - back,
          a,
          b: t.b * r.of(0.9, 1.05),
          low: t.low,
          high: t.high + (n > 1 ? h * r.of(-0.26, 0.12) : 0),
        },
      };
    });
  });
/** 崖石的轮廓：方墩墩的，四个角各削掉一截，削得不一样 */
const cliff = (t: Tier, r: Dice): [number, number][] => {
  const bite = () => r.of(0.14, 0.44) * Math.min(t.a, t.b),
    j = () => r.of(-0.05, 0.05) * Math.min(t.a, t.b);
  return (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).flatMap(([p, q], k): [number, number][] => {
    const [u, w] = [bite(), bite()],
      one: [number, number] = [t.x + p * (t.a - u) + j(), t.z + q * t.b + j()],
      two: [number, number] = [t.x + p * t.a + j(), t.z + q * (t.b - w) + j()];
    return k % 2 ? [one, two] : [two, one];
  });
};
/** 岩壁台子：一层层崖石摞上去，每层往后退一截，台沿上长着苔和草 */
export const terrace: Asset = {
  id: "rock-terrace",
  name: "岩壁台子",
  group: "stone",
  place: "point",
  span: 0.7,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "往哪收",
      at: "cliff",
      options: [
        ["cliff", "靠着后面"],
        ["mesa", "四面都收"],
      ],
      roam: ["cliff", "cliff", "mesa"],
    },
    { t: "num", key: "count", name: "几层", min: 1, max: 6, step: 1, at: 3, d: 0, roam: [1.7, 4.3] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.8,
      step: 0.05,
      at: 0.75,
      u: "米",
      d: 2,
      roam: [0.5, 1.05],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1.2,
      u: "米",
      d: 2,
      roam: [0.95, 1.45],
    },
    {
      t: "num",
      key: "step",
      name: "每层退多少",
      min: 0.05,
      max: 0.5,
      step: 0.01,
      at: 0.24,
      d: 2,
      roam: [0.16, 0.34],
    },
    coverKnob(0.75, -0.15, 0.3),
    { t: "num", key: "ledge", name: "台沿上几丛草", min: 0, max: 8, step: 1, at: 3, d: 0, roam: [1, 6] },
    growKnob(["none", "sprout", "fern", "bloom", "tuft"], ["none", "sprout", "sprout", "fern", "bloom"]),
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 2, d: 0, roam: [0, 4] },
    ...rockInks(),
  ],
  rock: { mud: 0.8 },
  sown: { many: 1.1, tall: 1.15 },
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "coast", "ruin"], wide: 0.75 },
  pieces: (v) =>
    looks(
      "rock-terrace",
      v,
      (l, i, detail) => {
        const r = dice(i * 137 + 53),
          c = rockInkOf(v),
          far = detail === 2,
          tall = num(v, "tall"),
          tiers = tiersOf(v, i),
          chunks = chunksOf(tiers, i),
          made: Chunk[] = chunks.map(({ t, k }, no) => {
            const o = cliff(t, r),
              h = t.high - t.low,
              b = moved(
                slabBlock({
                  outline: o,
                  height: h,
                  slope: 0.12,
                  facets: far ? 0 : 3,
                  facet: 0.05,
                  worn: far ? 0 : 0.012,
                  chips: far ? 1 : 5,
                  deep: k ? 0 : 0.07,
                  seed: i * 19 + no * 3 + 1,
                }),
                new T.Matrix4().makeTranslation(0, t.low, 0),
              ),
              look = rockLook(c, { height: tall, seed: i * 7 + no, round: 0.1 }),
              /* 一层偏暖一层偏冷：不同年头积下来的 */
              tone = [1.03, 0.94, 1][k % 3] * r.of(0.96, 1.04);
            hew(
              b,
              {
                ...look,
                hideBelow: k ? undefined : look.hideBelow,
                face: (n, p, luck) =>
                  look
                    .face(n, new T.Vector3(p.x, (p.y - t.low) * 0.7 + t.low * 0.5, p.z), luck)
                    .multiplyScalar(tone),
              },
              l.solid,
            );
            return b;
          });
        const last = made.length - 1;
        chunks.forEach(({ t }, no) => {
          /* 上头还压着一层的，只在一半的石头上长 */
          if (no !== last && (no + i) % 2) return;
          mossOver(
            l.solid,
            made[no],
            num(v, "cover") * r.of(0.6, 1),
            t.high * 1.05,
            i * 5 + no,
            no === last ? detail : detail === 0 ? 1 : 2,
          );
        });
        growOn(l, str(v, "grow"), made[last], { seed: i, detail, k: 1.25, off: 0.25 });
        /* 台沿上的几丛：长在露出来的那一截上，靠前 */
        const open = chunks.filter((q) => q.k < tiers.length - 1);
        for (let k = 0; k < num(v, "ledge") && open.length; k++) {
          const { t } = open[(k * 2 + i) % open.length],
            x = t.x + r.of(-0.6, 0.6) * t.a,
            z = t.z + t.b * r.of(0.72, 0.86),
            ledge = slabBlock({
              outline: [
                [-0.05, -0.05],
                [0.05, -0.05],
                [0.05, 0.05],
                [-0.05, 0.05],
              ],
              height: 0.01,
              seed: 1,
            });
          growOn(
            l,
            k % 3 === 1 ? "fern" : k % 3 === 2 ? "bloom" : "tuft",
            moved(ledge, new T.Matrix4().makeTranslation(x, t.high - 0.02, z)),
            { seed: i * 9 + k, detail, k: r.of(0.75, 1), off: 0 },
          );
        }
        for (let k = 0; k < num(v, "pals"); k++) {
          const t = tiers[0],
            a = 0.35 + k * 0.85 + r.of(-0.2, 0.2),
            q = r.of(0.09, 0.16),
            b = slabBlock({
              outline: cliff({ x: 0, z: 0, a: q, b: q * 0.8, low: 0, high: 0 }, r),
              height: q * r.of(0.7, 1.1),
              slope: 0.12,
              facets: far ? 0 : 2,
              worn: far ? 0 : 0.008,
              chips: far ? 0 : 3,
              deep: 0.05,
              seed: i * 11 + k + 70,
            });
          hew(
            moved(
              b,
              place([t.x + Math.cos(a) * (t.a + q * 0.5), 0, t.z + Math.sin(a) * (t.b + q * 0.5)], r() * 3),
            ),
            rockLook(c, { height: q, seed: i * 3 + k + 50 }),
            l.solid,
          );
        }
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 91 + 17),
      i = site.seed % KINDS,
      tiers = tiersOf(v, i),
      [t] = tiers;
    return stand(site, 0.7, {
      puts: [{ piece: i, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: [
        { x: t.x, z: t.z, rx: t.a * 0.98, rz: t.b * 0.98, bare: 0.11, trim: 0.6, dark: 0.5 },
        /* 四角比椭圆方，各补一小块 */
        ...[-1, 1].flatMap((p) =>
          [-1, 1].map((q) => ({
            x: t.x + p * t.a * 0.62,
            z: t.z + q * t.b * 0.62,
            rx: t.a * 0.3,
            rz: t.b * 0.3,
            bare: 0.1,
            trim: 0.6,
            dark: 0.45,
          })),
        ),
      ],
      blocks: chunksOf(tiers, i).map(({ t: q }): Block => ({
        t: "slab",
        x: q.x,
        z: q.z,
        rx: q.a,
        rz: q.b,
        yaw: 0,
        top: q.high,
      })),
    });
  },
};

export default terrace;
