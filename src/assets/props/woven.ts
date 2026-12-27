import * as T from "three";
import { blend, ink, smooth, Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { woodLook } from "./parts";
import { turn, warp } from "./turn";

/* 藤和竹编的：一格压上来、一格压下去，上下各一道粗边。篮子、筐、花盆套都从这里拿 */

/** 编的筐身，站在原点。line 是轮廓：[半径, 高]，从底到口；long 是横着拉长几倍（椭圆的筐） */
export const woven = (
  into: Solid,
  o: {
    line: [r: number, y: number][];
    /** 上下编几道、一圈几格 */ rows: number;
    sides: number;
    base: string;
    rim: WoodInk;
    long?: number;
    seed: number;
    detail: Detail;
    /** 底下、口上那道边多粗 */ fat?: number;
    /** 里头也看得见（空的、开着的） */ inside?: boolean;
  },
) => {
  const { detail, seed } = o,
    plain = detail === 2,
    one = new Solid(),
    base = ink(o.base),
    pale = blend(base, ink("#fff0cf"), 0.42),
    deep = blend(base, ink("#6f4b3c"), 0.42),
    H = o.line.at(-1)![1],
    at = (y: number) => {
      let k = 1;
      while (k < o.line.length - 1 && o.line[k][1] < y) k++;
      const [a, b] = [o.line[k - 1], o.line[k]];
      return a[0] + (b[0] - a[0]) * smooth(0, 1, (y - a[1]) / Math.max(1e-6, b[1] - a[1]));
    },
    rows = plain ? 2 : o.rows,
    sides = plain ? 8 : o.sides,
    fat = o.fat ?? 0.012,
    skin = (far: number, dim: number, flip: boolean) =>
      turn(
        {
          steps: (flip
            ? Array.from({ length: rows + 1 }, (_, k) => rows - k)
            : Array.from({ length: rows + 1 }, (_, k) => k)
          ).map((k) => ({ r: at((H * k) / rows) - far, y: (H * k) / rows })),
          sides,
          rib: flip ? 0 : 0.0035,
          wobble: 0.01,
          face: (_n, p) => {
            const a = Math.round((Math.atan2(p.z, p.x) / 6.2832) * sides - 0.5),
              k = Math.floor((p.y / H) * rows);
            return ((a + k) % 2 ? pale : base).clone().multiplyScalar(dim);
          },
          edge: () => deep.clone().multiplyScalar(dim),
          open: (p) => (flip ? 0.6 : 0.75 + 0.25 * smooth(0, 0.05, p.y)),
          stuff: "plaster",
          round: 0.5,
          seed: seed + 1,
          detail: flip ? 2 : detail,
        },
        one,
      ),
    look = woodLook(o.rim, 0.003, seed + 1),
    band = (r0: number, y: number, tall: number, f: number) =>
      turn(
        {
          steps: [
            { r: r0 - f, y },
            { r: r0 + f * 0.7, y },
            { r: r0 + f, y: y + tall * 0.5, edge: 0 },
            { r: r0 + f * 0.7, y: y + tall },
            { r: r0 - f, y: y + tall },
            { r: r0 - f, y },
          ],
          sides: plain ? 8 : 14,
          rib: 0.002,
          wobble: 0.01,
          face: look.face,
          edge: look.edge,
          stuff: "straw",
          round: 0.5,
          seed: seed + 4,
          detail,
        },
        one,
      );
  skin(0, 1, false);
  if (o.inside) skin(0.008, 0.72, true);
  band(at(H), H - fat * 0.6, fat * 2.1, fat);
  band(at(0) * 1.01, 0, fat * 1.6, fat * 0.8);
  into.add(one, new T.Matrix4().makeScale(o.long ?? 1, 1, 1));
  return { mouth: at(H) - fat, high: H + fat * 1.5 };
};

/** 弯提手：一根藤条弯过去，两头插在 (±r, y)。up 是拱多高 */
export const bail = (
  into: Solid,
  o: { r: number; y: number; up: number; thick?: number; colours: WoodInk; seed: number; detail: Detail },
  m?: T.Matrix4,
) => {
  const { r, y, up, detail } = o,
    one = new Solid(),
    look = woodLook(o.colours, 0.002, o.seed),
    path = [
      [-r, y, 0],
      [-r * 0.93, y + up * 0.62, 0],
      [0, y + up, 0],
      [r * 0.93, y + up * 0.62, 0],
      [r, y, 0],
    ].map((p) => new T.Vector3(p[0], p[1], p[2])),
    rows = detail === 2 ? 5 : 11;
  turn(
    {
      steps: Array.from({ length: rows }, (_, k) => ({
        r: o.thick ?? 0.0125,
        y: (k / (rows - 1)) * 0.5,
        edge: 0,
      })),
      sides: detail === 2 ? 4 : 6,
      rib: 0.002,
      wobble: 0.02,
      face: look.face,
      edge: look.edge,
      stuff: "straw",
      stave: true,
      round: 0.4,
      seed: o.seed + 9,
      detail,
    },
    one,
  );
  into.add(warp(one, path, 0.5), m);
};
