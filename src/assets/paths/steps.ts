import { dice, lump, place, Solid } from "../../engine/kit/clay";
import type { Block, Foot, Piece, Put } from "../../engine/things/types";
import { num, str, type Asset } from "../../engine/things/types";
import { disc, TREES } from "./logs";
import { ring, rockInkOf, rockInks } from "../stones/rock";
import { angular, bedded, setting, sunk, YEARS } from "./sunk";
import { fits, heading, luckOf, overlap, paces, track, type Box } from "../../engine/things/track";

const KINDS = 12;
/** 踏脚石：一步一块扁石，左右错着走，中间照常长草，只是踩得矮一些 */
export const steppingStones: Asset = {
  id: "stepping-stones",
  name: "踏脚石",
  group: "path",
  place: "line",
  span: 0.26,
  knobs: [
    {
      t: "sel",
      key: "shape",
      name: "什么石头",
      at: "natural",
      options: [
        ["natural", "天然石"],
        ["round", "圆石盘"],
        ["square", "方石板"],
        ["wood", "木头饼"],
      ],
      roam: ["natural", "natural", "round", "round", "square", "square", "wood"],
    },
    {
      t: "num",
      key: "pace",
      name: "一步多远",
      min: 0.8,
      max: 2.5,
      step: 0.05,
      at: 1.25,
      u: "倍",
      d: 2,
      roam: [1.05, 1.6],
    },
    {
      t: "num",
      key: "wide",
      name: "石头多宽",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.3,
      u: "倍",
      d: 2,
      roam: [1, 1.55],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0.2,
      d: 2,
      roam: [0.08, 0.42],
    },
    { t: "num", key: "sway", name: "左右错开", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0.1, 0.65] },
    { t: "num", key: "turn", name: "摆得多歪", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0.1, 0.55] },
    YEARS,
    {
      t: "num",
      key: "thick",
      name: "露出多高",
      min: 0.008,
      max: 0.08,
      step: 0.002,
      at: 0.036,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.028, 0.044],
    },
    {
      t: "num",
      key: "rough",
      name: "边有多不齐",
      min: 0,
      max: 0.4,
      step: 0.02,
      at: 0.14,
      d: 2,
      roam: [0.04, 0.24],
    },
    {
      t: "num",
      key: "bare",
      gone: 1,
      name: "石边露多少土",
      min: 0,
      max: 0.12,
      step: 0.005,
      at: 0,
      u: "厘米",
      k: 100,
      d: 1,
    },
    { t: "num", key: "trim", name: "旁边的草剪短", min: 0, max: 0.9, step: 0.05, at: 0.7, d: 2 },
    ...rockInks(),
  ],
  staging: { as: ["path"], mood: ["garden", "east", "valley", "wild", "village", "camp"], wide: 0.3 },
  pieces: (v) => {
    /* 都做成横着的一块，半长一成零点二六米 */
    const shapeOf = (i: number): [number, number][] => {
        const r = dice(i * 127 + 19),
          rough = num(v, "rough"),
          j = () => r.of(-0.12, 0.12) * rough,
          shape = str(v, "shape");
        if (shape === "wood") return ring(14, 0.176, 0.162, 0.03, r);
        return shape === "round"
          ? angular(ring(9, 0.178, 0.17, rough * 0.3, r), r, 0.5)
          : shape === "square"
            ? angular(
                [
                  [-0.185 + j(), -0.145 + j()],
                  [0.185 + j(), -0.145 + j()],
                  [0.185 + j(), 0.145 + j()],
                  [-0.185 + j(), 0.145 + j()],
                ],
                r,
                0.5,
              )
            : angular(ring(6 + (i % 3), 0.21, 0.16, 0.06 + rough, r), r, 0.6);
      },
      years = num(v, "years"),
      bedOf = (i: number) =>
        bedded(shapeOf(i), { high: num(v, "thick"), years: wood ? 0 : years, seed: i * 13 + 40 }),
      wood = str(v, "shape") === "wood",
      key = JSON.stringify(v);
    return [
      ...Array.from({ length: KINDS }, (_, i): Piece => ({
        key: `step|${i}|${key}`,
        flat: true,
        make(detail) {
          const l = lump(),
            r = dice(i * 131 + 23),
            h = num(v, "thick") * r.of(0.85, 1.15);
          if (wood) {
            /* 半径做成一分米的一截圆木，放大到一脚宽 */
            const [pale, line, bark] = TREES[1 + (rockInkOf(v).base.charCodeAt(2) % 4)];
            disc(l.solid, { thick: h, rings: 3, crack: 0.4, pale, line, bark }, i % 10, detail);
            return { ...l, solid: new Solid().add(l.solid, place([0, 0, 0], 0, [1.75, 1, 1.6])) };
          }
          sunk(l.solid, {
            outline: shapeOf(i),
            bed: bedOf(i),
            years,
            ink: rockInkOf(v),
            soil: "turf",
            seed: i + 40,
            detail,
            lit: r.of(-0.6, 0.8),
            warm: r.of(-0.8, 0.8),
          });
          return l;
        },
      })),
      ...Array.from({ length: KINDS }, (_, i) => setting(`step|${i}|${key}`, shapeOf(i), bedOf(i))),
    ];
  },
  lay(site, v, world) {
    const s = site.r / 0.26,
      t = track(site, { round: site.r * 0.8, least: 0 }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      done: Box[] = [],
      /* 圆的不按“多宽”拉长，拉长就成了椭圆 */
      wood = str(v, "shape") === "wood",
      even = str(v, "shape") === "round" || str(v, "shape") === "wood",
      pace = 0.31 * s * num(v, "pace"),
      n = Math.max(0, Math.round(t.length / pace));
    /* 一步就是一步，不去凑全长：收笔的地方差半步没关系 */
    for (let i = 0, late = 0; i <= n; i++) {
      const r = luckOf(site.seed + 37, i),
        k = s * (1 + (r() - 0.5) * 2 * num(v, "vary")),
        side = (i % 2 ? 1 : -1) * site.r * 0.45 * num(v, "sway") * r.of(0.6, 1.3),
        turn = Math.PI / 2 + (r() - 0.5) * 1.6 * num(v, "turn"),
        [a, b] = [0.185 * k * (even ? 1.12 : num(v, "wide")), (even ? 0.17 : 0.145) * k],
        /* 长的一边横在路上，脚才好踩 */
        at = (more: number) => {
          const p = t.at(i * pace + late + more, side);
          return { x: p.x, z: p.z, yaw: heading(p.dx, p.dz) + turn, a: a * 0.86, b: b * 0.86 };
        },
        clash = (q: Box) => done.some((o) => overlap(o, q) > 0);
      /* 急弯里侧会碰上前面那块，往前再迈一点；交叉的地方实在躲不开，就不摆 */
      let box = at(0);
      for (let more = 1; more < 4 && clash(box); more++) {
        box = at(more * pace * 0.16);
        if (!clash(box)) late += more * pace * 0.16;
      }
      if (i * pace + late > t.length + pace * 0.5) break;
      if (clash(box) || !fits(world, box.x, box.z, Math.max(a, b))) continue;
      const { x, z, yaw } = box;
      done.push(box);
      const put: Put = {
        piece: Math.floor(r() * KINDS),
        m: place(
          [x, 0, z],
          yaw,
          [k * (even ? 1.12 : num(v, "wide")), k, k],
          r.of(-0.008, 0.008),
          r.of(-0.008, 0.008) + (wood ? (r() < 0.5 ? -1 : 1) * 0.035 * num(v, "years") : 0),
        ),
        lie: true,
        tint: r.of(0.95, 1.05),
      };
      puts.push(put, { piece: put.piece + KINDS, m: put.m, lie: true });
      feet.push({
        x,
        z,
        /* firm 会往外多空出两厘米，先收进来，草才一直长到石头边上 */
        rx: Math.max(0.03, a * 0.92 - 0.028),
        rz: Math.max(0.03, b * 0.94 - 0.016),
        yaw,
        bare: num(v, "bare"),
        lush: 0,
        dark: 0.35,
        firm: true,
      });
      blocks.push({ t: "slab", x, z, rx: a, rz: b, yaw, top: num(v, "thick") * k });
    }
    /* 一路上的草踩矮一些，石头才露得出来 */
    if (num(v, "trim") > 0)
      for (const d of paces(t.length, site.r * 0.8)) {
        const p = t.at(d);
        feet.push({ x: p.x, z: p.z, rx: site.r, rz: site.r, clear: 0, trim: num(v, "trim") });
      }
    return { puts, feet, blocks };
  },
};

export default steppingStones;
