import * as T from "three";
import { blend, ink, lump, type Dice, type Lump } from "../../engine/kit/clay";
import { leaf, OUTLINES } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { stone, STONE, type StoneInk } from "../../engine/kit/stone";
import type { Piece, World } from "../../engine/things/types";
import { luckOf, type Track } from "../../engine/things/track";

/**
 * 路一直铺到地块边上，草帘在那里断开，露出一截土的断面。
 * 断面上嵌几块小石头，沿口垂下几缕草根，两边的草往缺口里探一点：像从地里切出来的一块，不像光溜溜的土台。
 * 东西跟着路走：没有路就什么都没有，路擦掉了它也没了。
 */
type Spot = { x: number; z: number; /** 朝外 */ nx: number; nz: number; /** 从断口正中走了多远 */ u: number };
const STEP = 0.02,
  /** 露出来的一段最多装点多长，米 */ MOST = 3,
  /** 和旁边垂着的草帘接得上的绿 */ CURTAIN = { deep: "#578050", main: "#7da55b", light: "#a0c26e" },
  ROOT = { base: "#b3906e", light: "#d6b792", shade: "#8b6b55" };

/** 路把沿口的哪几段草断开了 */
const gapsOf = (t: Track, r: number, world: World): Spot[][] => {
  const edge = world.edge;
  if (!edge || !world.hang) return [];
  const out = (x: number, z: number) => {
      const e = 0.01,
        gx = edge(x - e, z) - edge(x + e, z),
        gz = edge(x, z - e) - edge(x, z + e),
        l = Math.hypot(gx, gz) || 1;
      return { nx: gx / l, nz: gz / l };
    },
    /** 挪到沿口上 */
    land = (x: number, z: number, u: number): Spot => {
      for (let k = 0; k < 5; k++) {
        const o = out(x, z),
          d = edge(x, z);
        x += o.nx * d;
        z += o.nz * d;
      }
      return { x, z, u, ...out(x, z) };
    },
    open = (p: Spot) => t.away(p.x, p.z).d < r * 0.96,
    gaps: Spot[][] = [];
  let best = -1;
  t.steps.forEach((p, i) => {
    const far = Math.abs(edge(p.x, p.z)),
      near = far < r * 0.95;
    if (near && (best < 0 || far < Math.abs(edge(t.steps[best].x, t.steps[best].z)))) best = i;
    if ((near && i < t.steps.length - 1) || best < 0) return;
    const mid = land(t.steps[best].x, t.steps[best].z, 0);
    best = -1;
    if (!open(mid) || gaps.some((g) => g.some((q) => Math.hypot(q.x - mid.x, q.z - mid.z) < STEP))) return;
    const run = [mid];
    for (const way of [-1, 1])
      for (let q = mid; run.length < MOST / STEP;) {
        q = land(q.x - q.nz * way * STEP, q.z + q.nx * way * STEP, q.u + way * STEP);
        if (!open(q)) break;
        if (way < 0) run.unshift(q);
        else run.push(q);
      }
    if (run.length * STEP > 0.12) gaps.push(run);
  });
  return gaps;
};

const UP = new T.Vector3(0, 1, 0);
/** 垂下来的一小撮草：根在沿口上，叶子往外、往下搭 */
const tuft = (
  l: Lump,
  at: T.Vector3,
  out: T.Vector3,
  side: T.Vector3,
  o: {
    blades: number;
    long: number;
    /** 往哪边歪 */ lean: number;
    /** 压在底下的那几层深一点 */ dim: number;
    detail: number;
  },
  r: Dice,
) => {
  const [deep, main, light] = [ink(CURTAIN.deep), ink(CURTAIN.main), ink(CURTAIN.light)];
  for (let k = 0; k < o.blades; k++) {
    const t = o.blades > 1 ? k / (o.blades - 1) - 0.5 : 0,
      drop = r.of(0.1, 1.05),
      x = out
        .clone()
        .multiplyScalar(Math.cos(drop))
        .addScaledVector(UP, -Math.sin(drop))
        .addScaledVector(side, t * 1.3 + o.lean * 0.5 + r.of(-0.15, 0.15))
        .normalize(),
      face = UP.clone().addScaledVector(out, 0.9),
      z = new T.Vector3().crossVectors(x, face).normalize(),
      y = new T.Vector3().crossVectors(z, x),
      long = o.long * r.of(0.75, 1.2),
      /* 垂得低的在阴影里，深一点 */
      body = blend(blend(main, light, r.of(0, 0.45)), deep, 0.1 + 0.3 * drop + o.dim);
    leaf(
      l.leafy,
      {
        outline: OUTLINES.spoon,
        length: long,
        half: long * r.of(0.17, 0.22),
        rise: -0.24,
        curl: 0.12,
        sweep: r.of(-0.08, 0.08),
        rows: [5, 4, 2][o.detail],
        cup: 0.16,
      },
      { root: blend(body, deep, 0.6), tip: blend(body, light, 0.35) },
      new T.Matrix4().makeBasis(x, y, z).setPosition(
        at
          .clone()
          .addScaledVector(side, t * 0.05)
          .addScaledVector(out, -0.012),
      ),
      { hub: at, puff: out.clone().add(UP).normalize(), own: 0.4, sway: 0.5, luck: r() },
    );
  }
};
/** 每个断口一件。rock 是嵌在土里的石头用什么颜色，跟着路面走 */
export const brinks = (
  t: Track,
  r: number,
  seed: number,
  world: World,
  rock: StoneInk = STONE,
): { piece: Piece; m: T.Matrix4 }[] =>
  gapsOf(t, r, world).map((run) => {
    const mid = run[run.length >> 1],
      home = world.height(mid.x, mid.z),
      long = run.length * STEP,
      own = Math.round(mid.x * 50) * 31 + Math.round(mid.z * 50);
    return {
      m: new T.Matrix4().makeTranslation(mid.x, 0, mid.z),
      piece: {
        key: `brink|${seed}|${Object.values(rock).join()}|${run
          .filter((_, i) => i % 6 === 0 || i === run.length - 1)
          .map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`)
          .join(" ")}`,
        make(detail) {
          const l = lump(),
            dice = luckOf(seed + 71, own),
            /** 沿口上走到几成的地方：点、朝外、顺着沿口 */
            at = (k: number) => {
              const p = run[Math.min(run.length - 1, Math.max(0, Math.round(k * (run.length - 1))))];
              return {
                p: new T.Vector3(p.x - mid.x, world.height(p.x, p.z) - home, p.z - mid.z),
                out: new T.Vector3(p.nx, 0, p.nz),
                side: new T.Vector3(-p.nz, 0, p.nx),
              };
            },
            stones = Math.max(3, Math.round(long / 0.08));
          for (let i = 0; i < stones; i++) {
            const { p, out, side } = at((i + dice.of(0.15, 0.85)) / stones),
              big = i % 3 === 1 || dice() < 0.2,
              a = big ? dice.of(0.042, 0.06) : dice.of(0.02, 0.034),
              high = a * dice.of(1.05, 1.45),
              deep = a * 0.8,
              down = 0.03 + high + dice() * (big ? 0.06 : 0.11),
              tip = dice.of(-0.25, 0.25),
              kind = Math.floor(dice() * 999);
            /* 远了只留大的 */
            if (detail === 2 && !big) continue;
            l.solid.add(
              stone(
                {
                  size: [a, high, deep],
                  cuts: [18, 14, 9][detail],
                  uneven: 0.45,
                  sunk: 0,
                  seed: kind,
                },
                rock,
                /* 在沿口的阴影里，暗一点 */
              ).tone(() => ({ ink: 0.9, open: 0.7 })),
              /* 小半个身子埋在土里 */
              new T.Matrix4()
                .makeBasis(side, UP, out)
                .setPosition(
                  p
                    .clone()
                    .addScaledVector(out, -deep * 0.25)
                    .addScaledVector(UP, -down),
                )
                .multiply(new T.Matrix4().makeRotationZ(tip)),
            );
          }
          /* 草根：贴着土往下爬，梢头翘出来一点 */
          if (detail < 2)
            for (let i = 0; i < Math.round(long / 0.12); i++) {
              const { p, out, side } = at(dice.of(0.05, 0.95)),
                deep = dice.of(0.07, 0.17),
                sway = dice.of(-0.05, 0.05),
                turn = dice() * 6;
              limb(
                {
                  path: Array.from({ length: 5 }, (_, k) => {
                    const q = k / 4;
                    return p
                      .clone()
                      .addScaledVector(out, 0.002 + 0.022 * q ** 3)
                      .addScaledVector(side, sway * q + 0.012 * Math.sin(turn + q * 5))
                      .addScaledVector(UP, 0.004 - deep * q);
                  }),
                  radius: (q) => 0.0052 * (1 - 0.72 * q),
                  around: detail ? 3 : 5,
                  rows: detail ? 4 : 7,
                  colours: ROOT,
                  seed: i + 1,
                },
                l.solid,
              );
            }
          /* 缺口两边各探进来一片：上面一排伸得远，底下几层往回收，斜斜地盖住草帘的断头 */
          for (const end of [0, 1])
            for (let row = 0; row < 3; row++)
              for (let i = 0; i < 4 - row; i++) {
                const step = (i * 0.045 + dice.of(0, 0.015)) / long,
                  { p, out, side } = at(end ? 1 - step : step);
                tuft(
                  l,
                  p.addScaledVector(UP, -row * 0.05 - dice.of(0, 0.012)).addScaledVector(out, -row * 0.002),
                  out,
                  side,
                  {
                    blades: 4 - (i >> 1),
                    long: (0.135 - i * 0.017) * dice.of(0.9, 1.1),
                    lean: (end ? 1 : -1) * 0.8,
                    dim: row * 0.16,
                    detail,
                  },
                  dice,
                );
              }
          /* 中间偶尔一小撮，不要排成一排 */
          for (let i = 1; i < long / 0.2; i++) {
            const { p, out, side } = at((i + dice.of(-0.4, 0.4)) / (long / 0.2)),
              blades = 3 + Math.floor(dice() * 3),
              lean = dice.of(-0.6, 0.6),
              tall = dice.of(0.055, 0.12);
            if (dice() < 0.6) tuft(l, p, out, side, { blades, long: tall, lean, dim: 0, detail }, dice);
          }
          return l;
        },
      },
    };
  });
