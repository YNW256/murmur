import * as T from "three";
import { dice, type Dice, type Solid } from "../../engine/kit/clay";
import { stoneLook, type StoneInk } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { turn, type Step } from "../props/turn";
import { looks, stand } from "../scenes/common";
import { dome, hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { coverKnob, growKnob, growOn, mossOver } from "./traits";

const KINDS = 6;
/** 第 i 丛里每一根站在哪、多大。主的在中间偏后，别的挨着它往前、往两边矮下去 */
const crewOf = (i: number, count: number, spread: number): { x: number; z: number; k: number; r: Dice }[] => {
  const r = dice(i * 229 + 61);
  return Array.from({ length: count }, (_, k) => {
    const a = 0.5 + k * 2.399963 + i,
      far = k ? (0.12 + 0.052 * Math.sqrt(k) * 1.8) * spread : 0;
    return {
      x: Math.cos(a) * far * 1.25,
      z: Math.sin(a) * far * 0.8 - 0.03,
      k: k ? Math.max(0.24, 0.82 - 0.12 * k) * r.of(0.78, 1.12) : 1,
      r: dice(i * 41 + k * 17 + 3),
    };
  });
};
/** 一根石笋：一滴滴石灰水堆起来的，一节粗一节细，越往上越尖 */
const shoot = (
  into: Solid,
  o: {
    x: number;
    z: number;
    tall: number;
    fat: number;
    knobby: number;
    blunt: number;
    c: StoneInk;
    seed: number;
    detail: Detail;
  },
  r: Dice,
) => {
  const { tall, fat, detail } = o,
    look = stoneLook(o.c, tall, 0, o.seed),
    n = Math.max(3, Math.round(tall / (detail === 2 ? 0.22 : 0.125))),
    lean: [number, number] = [r.of(-0.06, 0.06), r.of(-0.05, 0.05)],
    steps: Step[] = [{ r: fat * 1.35, y: -0.06 }];
  for (let k = 0; k <= n; k++) {
    const t = k / n,
      /* 粗细：脚下撑开，往上慢慢收，收到头圆圆的 */
      body = fat * (1.22 - 0.3 * Math.min(1, t * 5)) * (1 - t ** (1.1 + o.blunt)) ** 0.75;
    if (t < 1) {
      steps.push({
        r: Math.max(0.012, body * (1 + 0.16 * o.knobby * r.of(0.5, 1.2))),
        y: tall * (t + 0.35 / n),
      });
      if (k < n - 1)
        steps.push({
          r: Math.max(0.011, body * (1 - 0.13 * o.knobby)),
          y: tall * (t + r.of(0.72, 0.98) / n),
        });
    }
  }
  steps.push({ r: 0.004, y: tall });
  turn(
    {
      steps,
      sides: [8, 7, 5][detail],
      rib: 0,
      wobble: 0.055,
      bend: (p) => {
        p.x += o.x + lean[0] * p.y + Math.sin(p.y * 7 + o.seed) * 0.012;
        p.z += o.z + lean[1] * p.y;
      },
      face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(0.93 + luck * 0.14),
      edge: (n, p, luck) => look.edge!(n, p, luck),
      open: (p) => 0.6 + 0.4 * Math.min(1, Math.max(0, p.y / 0.14)),
      stuff: "stone",
      round: 0.2,
      seed: o.seed,
      detail,
    },
    into,
  );
};
/** 石笋：从地里冒出来的一丛尖石头，一根高的带着几根矮的，身上一节一节 */
export const stoneShoots: Asset = {
  id: "stone-shoots",
  name: "石笋",
  group: "stone",
  place: "point",
  span: 0.42,
  knobs: [
    { t: "num", key: "count", name: "几根", min: 1, max: 9, step: 1, at: 5, d: 0, roam: [2.6, 8] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.8,
      step: 0.05,
      at: 0.85,
      u: "米",
      d: 2,
      roam: [0.6, 1.2],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.4],
    },
    { t: "num", key: "knobby", name: "一节一节", min: 0, max: 2, step: 0.05, at: 1, d: 2, roam: [0.35, 1.6] },
    { t: "num", key: "blunt", name: "头多圆", min: 0, max: 2.5, step: 0.05, at: 0.7, d: 2, roam: [0.1, 1.6] },
    {
      t: "num",
      key: "spread",
      name: "散多开",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.35],
    },
    coverKnob(0.4, -0.3),
    growKnob(["none", "tuft", "fern", "bloom", "shroom"], ["none", "fern", "tuft", "shroom", "bloom"]),
    ...rockInks(undefined, ["warm", "warm", "blue", "pale", "pale", "ochre", "rose"]),
  ],
  rock: { wear: 0.6 },
  sown: { many: 1.3, tall: 1.15 },
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "east", "ruin"], wide: 0.4 },
  pieces: (v) =>
    looks(
      "stone-shoots",
      v,
      (l, i, detail) => {
        const c = rockInkOf(v),
          r = dice(i * 53 + 7);
        crewOf(i, num(v, "count"), num(v, "spread")).forEach((q, k) => {
          const tall = num(v, "tall") * q.k;
          shoot(
            l.solid,
            {
              x: q.x,
              z: q.z,
              tall,
              fat: (0.036 + 0.07 * q.k) * num(v, "thick"),
              knobby: num(v, "knobby"),
              blunt: num(v, "blunt"),
              c,
              seed: i * 17 + k,
              detail,
            },
            q.r,
          );
        });
        /* 脚下趴着一块矮石头，苔和草长在它上面 */
        const h = 0.1,
          b = moved(
            hull({
              size: [0.17, h, 0.13],
              profile: dome(2.6, 0.5),
              cuts: detail === 2 ? 10 : 17,
              uneven: 0.4,
              chips: detail === 2 ? 0 : 4,
              seed: i * 31 + 5,
            }),
            new T.Matrix4().makeTranslation(r.of(-0.12, 0.12), 0, 0.12 * num(v, "spread")),
          );
        hew(b, rockLook(c, { height: h, seed: i }), l.solid);
        mossOver(l.solid, b, num(v, "cover"), h, i, detail);
        growOn(l, str(v, "grow"), b, { seed: i, detail, k: 0.85 });
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 79 + 31),
      i = site.seed % KINDS,
      crew = crewOf(i, num(v, "count"), num(v, "spread")),
      R = Math.max(0.17, ...crew.map((q) => Math.abs(q.x) + 0.08)),
      D = Math.max(0.16, ...crew.map((q) => Math.abs(q.z) + 0.08));
    return stand(site, 0.42, {
      puts: [{ piece: i, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: [{ x: 0, z: 0, rx: R, rz: D, bare: 0.09, trim: 0.6, dark: 0.5 }],
      blocks: crew.map((q) => ({
        t: "post" as const,
        x: q.x,
        z: q.z,
        r: (0.04 + 0.07 * q.k) * num(v, "thick"),
        top: num(v, "tall") * q.k * 0.8,
      })),
    });
  },
};

export default stoneShoots;
