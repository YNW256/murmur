import * as T from "three";
import { lump, place } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  type Asset,
  type Block,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { BARE } from "./edging";
import { postsAlong } from "./posts";
import { climbOf, garlands, RARE, tones, windBar, windPost, woodPair } from "./dress";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";
import { log, rope, type Head } from "./wood";

const R = 0.07,
  TALL = 0.42,
  LOGS = 9,
  FAT = 0.018,
  /** 垂着的绳子按这么长做，摆的时候拉长压短 */ SWAG = 0.12;
const wood = (v: Values) => tones(str(v, "wood"), str(v, "cut"));
/** 桩头的几种做法，栅栏和木门都用 */
export const HEADS: [Head, string][] = [
  ["flat", "锯平"],
  ["slant", "斜着锯"],
  ["point", "削尖"],
  ["round", "磨圆"],
];

/** 木桩栅栏：高低不齐的圆木桩，顶上看得见年轮，一道麻绳绕过每根桩，中间垂着 */
export const stakes: Asset = {
  id: "stake-fence",
  name: "木桩栅栏",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.2,
      max: 0.9,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.32, 0.56],
    },
    {
      t: "sel",
      key: "head",
      name: "桩头",
      at: "flat",
      options: HEADS,
      roam: ["slant", "flat", "point", "flat", "round", "point"],
    },
    {
      t: "num",
      key: "thick",
      name: "桩子多粗",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.72, 1.4],
    },
    {
      t: "num",
      key: "gap",
      name: "隔多远",
      min: 0.15,
      max: 0.6,
      step: 0.01,
      at: 0.225,
      u: "米",
      d: 2,
      roam: [0.15, 0.34],
    },
    { t: "num", key: "uneven", name: "高低不齐", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: [0.1, 1] },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2 },
    { t: "tog", key: "rope", name: "麻绳", at: true, roam: 0.72 },
    { t: "num", key: "high", name: "绳子绑多高", min: 0.35, max: 0.85, step: 0.01, at: 0.66, d: 2 },
    {
      t: "num",
      key: "sag",
      name: "绳子垂多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.05, 0.9],
    },
    ...vineKnobs(0, 0.5, RARE),
    ...woodPair("cut", "锯口"),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["farm", "camp", "village", "wild", "valley"], wide: 0.12 },
  pieces: (v) => [
    ...Array.from({ length: LOGS }, (_, i) => ({
      key: `stakes|${i}|${str(v, "head")}|${str(v, "wood")}|${str(v, "cut")}`,
      make(detail: 0 | 1 | 2) {
        const l = lump();
        log(
          {
            r: R,
            h: TALL,
            seed: i * 17 + 3,
            detail,
            colours: wood(v),
            sunk: 0.12,
            head: str(v, "head") as Head,
          },
          l.solid,
        );
        return l;
      },
    })),
    {
      key: "stakes|ring",
      make(detail) {
        const l = lump(),
          k = R + FAT * 0.35;
        rope(
          {
            path: (t) => new T.Vector3(Math.cos(t * Math.PI * 2) * k, 0, Math.sin(t * Math.PI * 2) * k),
            fat: FAT,
            rows: [18, 12, 8][detail],
            closed: true,
            detail,
          },
          l.solid,
        );
        return l;
      },
    },
    {
      key: `stakes|swag|${num(v, "sag")}`,
      make(detail) {
        const l = lump(),
          sag = num(v, "sag") * 0.09;
        rope(
          {
            path: (t) => new T.Vector3((t - 0.5) * SWAG, -sag * (1 - (2 * t - 1) ** 2), 0),
            fat: FAT * 0.86,
            rows: [8, 5, 3][detail],
            detail,
          },
          l.solid,
        );
        return l;
      },
    },
    ...garlands(v),
  ],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.8),
      thick = num(v, "thick") * s,
      gap = Math.max(num(v, "gap") * s, R * thick * 2.15),
      { run, stands, bays } = postsAlong(site, world, {
        gap,
        off: 0.03,
        least: gap * 3,
        apart: gap * 0.7,
        tight: R * thick * 2.1,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      tied = stands.map((p, i) => {
        const r = luckOf(site.seed + 5, i),
          h = num(v, "tall") * s * (1 + (r() - 0.5) * 0.66 * num(v, "uneven")) + p.lift,
          k = thick * r.of(0.9, 1.12),
          /* 歪只歪一点点，绳子还能对上 */
          lean = [(r() - 0.5) * 0.16 * num(v, "lean"), (r() - 0.5) * 0.16 * num(v, "lean")],
          y = num(v, "high") * h * r.of(0.94, 1.06),
          tint = r.of(0.92, 1.07);
        puts.push({
          piece: Math.floor(r() * LOGS),
          m: place([p.x, 0, p.z], r() * 6.28, [k, h / TALL, k], lean[0], lean[1]),
          tint: [tint * r.of(0.98, 1.03), tint, tint * r.of(0.96, 1.02)],
        });
        feet.push({ x: p.x, z: p.z, rx: R * k * 1.02, rz: R * k * 1.02, ...BARE, dark: 0.55 });
        blocks.push({ t: "post", x: p.x, z: p.z, r: R * k, top: h });
        return { ...p, k, y, turn: r() * 6.28, tilt: [(r() - 0.5) * 0.22, (r() - 0.5) * 0.22] };
      });
    const climb = climbOf(v),
      VINES = LOGS + 2;
    if (climb > 0)
      tied.forEach((p, i) =>
        puts.push(
          ...windPost(VINES, {
            seed: site.seed,
            i,
            amount: climb,
            x: p.x,
            z: p.z,
            r: R * p.k,
            h: p.y * 1.25,
          }),
        ),
      );
    if (on(v, "rope")) {
      const fat = within(thick, 0.7, 1.5);
      for (const [i, p] of tied.entries())
        puts.push({
          piece: LOGS,
          m: place([p.x, p.y, p.z], p.turn, [p.k * 1.01, fat, p.k * 1.01], p.tilt[0], p.tilt[1]),
          tint: luckOf(site.seed + 6, i).of(0.95, 1.05),
        });
      for (const [i, { a, b }] of bays.entries()) {
        const [A, B] = [tied[a], tied[b]],
          p = new T.Vector3(A.x, world.height(A.x, A.z) + A.y, A.z),
          q = new T.Vector3(B.x, world.height(B.x, B.z) + B.y, B.z),
          d = q.clone().sub(p),
          flat = Math.hypot(d.x, d.z),
          from = (R * A.k * 0.9) / flat,
          to = 1 - (R * B.k * 0.9) / flat;
        if (to - from < 0.05) continue;
        const mid = p.clone().addScaledVector(d, (from + to) / 2),
          long = d.length() * (to - from);
        puts.push({
          piece: LOGS + 1,
          m: place(
            [mid.x, mid.y - world.height(mid.x, mid.z), mid.z],
            -Math.atan2(d.z, d.x),
            [long / SWAG, fat * within(long / SWAG, 0.7, 2.4), fat],
            0,
            Math.atan2(d.y, flat),
          ),
          tint: luckOf(site.seed + 7, i).of(0.95, 1.05),
        });
        puts.push(
          ...windBar(VINES, {
            ...{ seed: site.seed, i, amount: climb * 0.9, ground: world.height },
            a: [A.x, p.y, A.z],
            b: [B.x, q.y, B.z],
          }),
        );
      }
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};

export default stakes;
