import * as T from "three";
import { dice, lump, place, type Dice, type Lump } from "../../engine/kit/clay";
import type { Block as Chunk, Cut } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail, type Piece } from "../../engine/things/types";
import { drain } from "../../engine/motion/slices";
import { stand } from "../scenes/common";
import { bore } from "./bore";
import { hew, hull, moved, ring, rockInkOf, rockInks, rockLook, slabBlock } from "./rock";
import { coverKnob, growKnob, growOn, mossOver } from "./traits";

const KINDS = 6;
/** 一个前后穿透的圆洞：中间最窄，朝外越来越大。前后各挖一次，合起来就是喇叭口 */
const eye = (x: number, y: number, rx: number, ry: number, flare: number, turn: number, r: Dice): Cut[] =>
  Array.from({ length: 7 }, (_, k) => {
    const a = turn + (k / 7) * 6.283 + r.of(-0.14, 0.14),
      [c, s] = [Math.cos(a), Math.sin(a)],
      n = new T.Vector3(c, s, -flare * r.of(0.7, 1.3)),
      far = (rx * ry) / Math.hypot(ry * c, rx * s);
    return { n: n.clone().normalize(), d: (c * x + s * y + far * r.of(0.92, 1.06)) / n.length() };
  });
/** 太湖石：瘦、皱、漏、透。几块掏空了的石头摞成一座，站在石座上 */
export const scholarRock: Asset = {
  id: "scholar-rock",
  name: "太湖石",
  group: "stone",
  place: "point",
  span: 0.42,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "米",
      d: 2,
      roam: [0.75, 1.3],
    },
    { t: "num", key: "count", name: "几个洞", min: 1, max: 4, step: 1, at: 3, d: 0, roam: [1.6, 4.4] },
    {
      t: "num",
      key: "eye",
      name: "洞多宽",
      min: 0.5,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.2],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.25],
    },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [0.15, 0.95] },
    {
      t: "sel",
      key: "foot",
      name: "底座",
      at: "rough",
      options: [
        ["rough", "几块碎石"],
        ["tray", "石台"],
        ["none", "没有"],
      ],
      roam: ["rough", "rough", "tray", "tray", "none"],
    },
    coverKnob(0.4, -0.35),
    growKnob(["none", "tuft", "fern", "sprout", "bloom"], ["none", "none", "fern", "sprout", "tuft"]),
    ...rockInks(undefined, ["pale", "pale", "warm", "blue", "blue", "dark"]),
  ],
  rock: {},
  sown: { many: 1.2, tall: 1.1 },
  staging: { as: ["hero", "far"], mood: ["east", "garden"], wide: 0.42 },
  pieces: (v) =>
    Array.from({ length: KINDS }, (_, i): Piece => {
      /* 掏洞最费工夫，做完一大块歇一下 */
      const craft = function* (detail: Detail): Generator<void, Lump> {
        const l = lump();
        const r = dice(i * 251 + 73),
          c = rockInkOf(v),
          far = detail === 2,
          H = num(v, "tall"),
          n = num(v, "count"),
          foot = str(v, "foot"),
          base = foot === "tray" ? 0.13 : 0,
          lean = num(v, "lean"),
          thick = num(v, "thick"),
          made: Chunk[] = [],
          q = i % 2 ? 1 : -1,
          /* 两大块咬在一起：下面瘦，上面大，往一边探出去。身上再鼓出几个小疙瘩，轮廓才坑坑洼洼 */
          bodies = [
            { x: 0, y: base, w: 0.2, h: 0.62, holes: Math.floor(n / 2) },
            { x: q * 0.075 * lean, y: base + (H - base) * 0.45, w: 0.255, h: 0.6, holes: Math.ceil(n / 2) },
          ],
          put = (whole: Chunk, holes: Cut[][], set: T.Matrix4, seed: number) => {
            const look = rockLook(c, { height: H * 1.05, seed, round: 0.1 });
            hew(
              moved(holes.length ? bore(whole, holes) : whole, set),
              { ...look, hideBelow: undefined },
              l.solid,
            );
            made.push(moved(whole, set));
          };
        for (const [k, b] of bodies.entries()) {
          const w = b.w * thick * r.of(0.92, 1.1),
            h = (H - base) * b.h * r.of(0.97, 1.04),
            deep = w * r.of(0.6, 0.72),
            whole = hull({
              size: [w, h, deep],
              profile: k
                ? (t) => Math.max(0, 1 - Math.max(0, t) ** 3) ** 0.45 * (0.72 + 0.28 * Math.min(1, t * 2.2))
                : (t) => Math.max(0, 1 - Math.max(0, t) ** 5) ** 0.4 * (1 - 0.14 * Math.max(0, t)),
              cuts: far ? 14 : 24,
              uneven: 0.7,
              chips: far ? 0 : 7,
              deep: k ? 0.01 : 0.06,
              seed: i * 37 + k * 11 + 3,
            }),
            holes: Cut[][] = [];
          for (let m = 0; m < b.holes; m++) {
            /* 洞上下错开，一个偏左一个偏右，不排成一串 */
            const size = w * r.of(0.25, 0.32) * num(v, "eye") * (b.holes > 1 ? 0.88 : 1.1),
              side = (m + k) % 2 ? 1 : -1,
              hx = side * w * r.of(0.1, 0.24),
              hy = h * (b.holes > 1 ? 0.27 + 0.4 * m + r.of(-0.03, 0.03) : r.of(0.42, 0.52)),
              tall = size * r.of(1, 1.45),
              turn = r() * 6.283,
              no = i * 17 + k * 5 + m;
            holes.push(
              ...(far
                ? [eye(hx, hy, size, tall, 0, turn, dice(no))]
                : [1, -1].map((f) => eye(hx, hy, size * 0.9, tall * 0.9, 0.4 * f, turn, dice(no)))),
            );
          }
          put(
            whole,
            holes,
            place([b.x, b.y, 0], r.of(-0.3, 0.3), 1, 0, -q * r.of(0.02, 0.12) * lean * (k ? 1 : -0.6)),
            i * 5 + k,
          );
          yield;
        }
        /* 小疙瘩：贴着腰、肩膀、头顶 */
        for (let k = 0; k < 4; k++) {
          const t = [0.2, 0.46, 0.7, 0.9][k],
            side = (k % 2 ? 1 : -1) * q,
            w = [0.125, 0.13, 0.13, 0.12][k] * thick * r.of(0.85, 1.15),
            h = w * r.of(1.3, 2);
          put(
            hull({
              size: [w, h, w * 0.85],
              profile: (u) => Math.max(0, 1 - Math.abs(2 * u - 0.9) ** 2.6) ** 0.5,
              cuts: far ? 9 : 14,
              uneven: 0.6,
              chips: far ? 0 : 3,
              deep: 0.005,
              seed: i * 23 + k * 7 + 90,
            }),
            [],
            place(
              [
                side * (t > 0.4 ? 0.155 : 0.12) * thick + (t > 0.4 ? q * 0.075 * lean : 0),
                base + (H - base) * t - h * 0.5,
                r.of(-0.03, 0.03),
              ],
              r() * 3,
              1,
              0,
              r.of(-0.3, 0.3),
            ),
            i * 9 + k + 20,
          );
        }
        const top = made[1];
        mossOver(l.solid, top, num(v, "cover") * 0.6, H * 1.02, i, detail);
        growOn(l, str(v, "grow"), top, { seed: i, detail, k: 0.95, off: 0.12 });
        if (foot === "tray")
          hew(
            slabBlock({
              outline: ring(8, 0.31, 0.24, 0.03, r),
              height: base + 0.02,
              slope: 0.06,
              facets: far ? 0 : 2,
              facet: 0.02,
              worn: far ? 0 : 0.01,
              chips: far ? 0 : 2,
              deep: 0.06,
              seed: i + 3,
            }),
            rockLook(rockInkOf({ ...v }), { height: 0.2, seed: i + 40, round: 0.1 }),
            l.solid,
          );
        if (foot === "rough")
          for (let k = 0; k < 3; k++) {
            const a = 0.4 + k * 1.9 + i,
              q = r.of(0.075, 0.12),
              h = q * r.of(0.9, 1.3);
            hew(
              moved(
                hull({
                  size: [q, h, q * 0.85],
                  profile: (t) => Math.max(0, 1 - Math.max(0, t) ** 2.6) ** 0.5,
                  cuts: far ? 9 : 15,
                  uneven: 0.5,
                  chips: far ? 0 : 3,
                  seed: i * 13 + k + 60,
                }),
                place([Math.cos(a) * 0.19, 0, Math.sin(a) * 0.15], r() * 6),
              ),
              rockLook(c, { height: h, seed: i * 3 + k + 60 }),
              l.solid,
            );
          }
        return l;
      };
      return { key: `scholar-rock|${i}|${JSON.stringify(v)}`, craft, make: (d) => drain(craft(d)) };
    }),
  lay(site, v) {
    const r = dice(site.seed * 87 + 19),
      foot = str(v, "foot"),
      [a, b] = foot === "tray" ? [0.31, 0.24] : foot === "rough" ? [0.26, 0.21] : [0.17, 0.12];
    return stand(site, 0.42, {
      puts: [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: [{ x: 0, z: 0, rx: a, rz: b, bare: 0.09, trim: 0.6, dark: 0.5 }],
      blocks: [{ t: "post", x: 0, z: 0, r: 0.18, top: num(v, "tall") }],
    });
  },
};

export default scholarRock;
