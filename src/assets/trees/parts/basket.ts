import * as T from "three";
import { blend, dice, ink, type Lump } from "../../../engine/kit/clay";
import { limb } from "../../../engine/kit/limb";
import type { Crown } from "./crown";
import { flat } from "./bark";

const WILLOW = { base: "#c9a26c", light: "#e6c791", shade: "#99754f" };
/** 树下的一只柳条篮：一圈圈编上去，口上一道粗边，一根提手，里面冒尖地装着果子 */
export const basket = (
  l: Lump,
  c: Crown,
  o: {
    at: T.Vector3;
    R: number;
    seed: number;
    /** 往里放一颗 */ fill(at: T.Vector3, R: number, seed: number): void;
  },
) => {
  if (c.ground?.(o.at) === false) return;
  const { at, R } = o,
    { detail } = c,
    r = dice(o.seed * 37 + 5),
    n = [16, 10, 7][detail],
    rows = [5, 3, 1][detail],
    H = R * 1.05,
    base = ink(WILLOW.base),
    light = ink(WILLOW.light),
    shade = ink(WILLOW.shade),
    wide = (t: number) => R * (0.78 + 0.24 * t ** 0.8);
  /* 篮身：一格凸一格凹，隔行错开，就是编出来的 */
  const ids = Array.from({ length: rows + 1 }, (_, k) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const t = k / rows,
        up = (j + k) % 2 === 0,
        q = wide(t) * (detail < 2 && up ? 1.035 : 1),
        p = flat((j / n) * 6.2832, q, H * t).add(at),
        m = flat((j / n) * 6.2832);
      return l.solid.put(
        {
          p: [p.x, p.y, p.z],
          n: [m.x, 0.1, m.z],
          ink: blend(blend(base, light, up ? 0.55 : 0), shade, (up ? 0 : 0.45) + 0.25 * (1 - t)),
          skin: [(j / n) * R * 6, p.y],
        },
        "wood",
        7,
      );
    }),
  );
  for (let k = 0; k < rows; k++)
    for (let j = 0; j < n; j++) l.solid.quad(ids[k][j], ids[k + 1][j], ids[k + 1][j + 1], ids[k][j + 1]);
  const loop = Array.from({ length: 13 }, (_, j) => flat(((j % 12) / 12) * 6.2832, wide(1) * 1.0, H).add(at));
  limb(
    {
      path: loop,
      radius: () => R * 0.085,
      around: [5, 4, 3][detail],
      rows: [16, 12, 8][detail],
      colours: WILLOW,
      seed: 4,
    },
    l.solid,
  );
  /* 里头垫一层，果子之间看不到底 */
  const dark = blend(shade, ink("#6b4f3e"), 0.4),
    put = (p: T.Vector3) =>
      l.solid.put({ p: [p.x, p.y, p.z], n: [0, 1, 0], ink: dark, skin: [p.x, p.z], open: 0.7 }, "wood", 5),
    mid = put(at.clone().setY(at.y + H * 0.8)),
    rim = Array.from({ length: 10 }, (_, j) =>
      put(flat(-(j / 10) * 6.2832, wide(0.85) * 0.99, H * 0.8).add(at)),
    );
  for (let j = 0; j < 10; j++) l.solid.tri(mid, rim[j], rim[(j + 1) % 10]);
  if (detail < 2) {
    const turn = r() * 3.14,
      a = flat(turn, wide(1));
    limb(
      {
        path: [0, 0.25, 0.5, 0.75, 1].map((t) =>
          a
            .clone()
            .multiplyScalar(Math.cos(t * Math.PI))
            .setY(H + Math.sin(t * Math.PI) * R * 1.15)
            .add(at),
        ),
        radius: () => R * 0.06,
        around: detail ? 4 : 5,
        rows: detail ? 6 : 9,
        colours: WILLOW,
        seed: 9,
      },
      l.solid,
    );
  }
  const big = R * 0.36;
  for (let k = 0; k < 6; k++)
    o.fill(
      flat(turnOf(k), k ? R * 0.52 : 0, H * (k ? 0.92 : 1.12) + r.of(-0.01, 0.01)).add(at),
      big * r.of(0.92, 1.08),
      o.seed * 5 + k,
    );
};
const turnOf = (k: number) => (k / 5) * 6.2832 + 0.3;
