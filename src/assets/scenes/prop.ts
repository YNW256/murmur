import * as T from "three";
import { dice, type Lump } from "../../engine/kit/clay";
import type { Habit } from "../../engine/life/habit-types";
import type {
  Asset,
  Block,
  Detail,
  Foot,
  Group,
  Knob,
  Lamp,
  Piece,
  Put,
  Staging,
  Values,
  Vent,
} from "../../engine/things/types";
import { looks, LOOKS, stand, type Local } from "./common";

/* 点一下放一个的小东西，写法都一样：几种长相、脚下、球撞的地方。写在这里，每样只剩“怎么捏” */

/** 又硬又重的：不弯，整块闷闷地一颤就停。give 是轻重 */
export const heavy = (give: number, hz = 5, hush = 0.3, rustle = 0): Habit => ({
  give,
  hz,
  hush,
  rustle,
  stiff: true,
});
/** 单独会动的一件：吊椅、手柄、转盘 */
export type Moving = {
  id: string;
  build(l: Lump, i: number, detail: Detail, v: Values): void | Generator<void, void>;
  /** 摆在哪，按这件东西自己的坐标。原点就是它绕着动的那一点 */ at(v: Values, i: number): T.Matrix4;
  joint?: Put["joint"];
  room?(v: Values): number;
  spin?(v: Values): number;
  /** 这几个数变了它才要重做 */ keys: string[];
  /** 有时候没有它 */ when?(v: Values): boolean;
};
export const prop = (o: {
  id: string;
  name: string;
  group?: Group;
  span: number;
  knobs: Knob[];
  build(l: Lump, i: number, detail: Detail, v: Values): void | Generator<void, void>;
  moving?: Moving[];
  feet(v: Values, i: number): Foot[];
  blocks(v: Values, i: number): Block[];
  hem?(v: Values, i: number): Local["hem"];
  lamps?(v: Values, i: number): Lamp[];
  /** 冒烟的地方，按自己的坐标 */ vents?(v: Values, i: number): Vent[];
  habit?: Habit;
  staging: Staging;
  looks?: number;
  /** 浮在水上；往下埋多少 */ floats?(v: Values): number;
  /** 歪多少：前后、左右，弧度 */ tilt?(v: Values, i: number, r: ReturnType<typeof dice>): [number, number];
  /** 只管亮不亮、不管形状的数，不进零件的 key */ quiet?: string[];
}): Asset => {
  const still = (v: Values) => ({ ...v, ...Object.fromEntries((o.quiet ?? []).map((k) => [k, 0])) }),
    parts = o.moving ?? [];
  return {
    id: o.id,
    name: o.name,
    group: o.group ?? "yard",
    place: "point",
    span: o.span,
    knobs: o.knobs,
    sways: !!o.habit,
    habit: o.habit,
    staging: o.staging,
    looks: o.looks,
    pieces: (v) => [
      ...looks(o.id, still(v), (l, i, detail) => o.build(l, i, detail, v)),
      ...parts.flatMap((m): Piece[] => {
        const spin = m.spin?.(v);
        return looks(`${o.id}-${m.id}`, Object.fromEntries(m.keys.map((k) => [k, v[k]])), (l, i, detail) =>
          m.build(l, i, detail, v),
        ).map((p) => ({ ...p, key: `${p.key}|${spin ?? ""}`, ...(spin && { spin }) }));
      }),
    ],
    lay(site, v) {
      const r = dice(site.seed * 47 + 11),
        i = site.seed % LOOKS,
        low = o.floats?.(v),
        [pitch, roll] = o.tilt?.(v, i, r) ?? [0, 0],
        home = new T.Matrix4()
          .makeTranslation(0, -(low ?? 0), 0)
          .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, 0, roll))),
        tint = r.of(0.97, 1.04),
        laid = stand(site, o.span, {
          puts: [
            { piece: i, m: home, lie: true, tint, ...(low !== undefined && { wet: "float" as const }) },
            ...parts.flatMap((m, k): Put[] =>
              m.when && !m.when(v)
                ? []
                : [
                    {
                      piece: LOOKS * (k + 1) + i,
                      m: home.clone().multiply(m.at(v, i)),
                      lie: true,
                      part: true,
                      split: true,
                      tint,
                      joint: m.joint,
                      room: m.room?.(v),
                    },
                  ],
            ),
          ],
          feet: o.feet(v, i),
          blocks: o.blocks(v, i),
          lamps: o.lamps?.(v, i),
          hem: o.hem?.(v, i),
        }),
        vents = o.vents?.(v, i);
      if (vents?.length) {
        const [x, z] = site.points[0],
          s = site.r / o.span,
          [c, n] = [Math.cos(site.yaw), Math.sin(site.yaw)];
        laid.vents = vents.map((p) => ({
          x: x + (p.x * c + p.z * n) * s,
          z: z + (p.z * c - p.x * n) * s,
          y: p.y * s,
          r: p.r * s,
        }));
      }
      return laid;
    },
  };
};
/** 一圈方的边：小草沿着它长。半长、半宽 */
export const squareHem = (a: number, b: number): Local["hem"] => ({
  line: [
    [a, b],
    [a, -b],
    [-a, -b],
    [-a, b],
  ],
});
/** 方方的一块地：几个椭圆拼起来 */
export const squareFeet = (a: number, b: number, more: Partial<Foot> = {}): Foot[] => {
  const out: Foot[] = [],
    nx = Math.max(1, Math.round(a / Math.min(a, b))),
    nz = Math.max(1, Math.round(b / Math.min(a, b)));
  for (let i = 0; i < nx * 2 - 1 || i === 0; i++)
    for (let j = 0; j < nz * 2 - 1 || j === 0; j++)
      out.push({
        x: nx > 1 ? -a + (a * 2 * (i + 1)) / (nx * 2) : 0,
        z: nz > 1 ? -b + (b * 2 * (j + 1)) / (nz * 2) : 0,
        rx: a / nx,
        rz: b / nz,
        bare: 0.07,
        dark: 0.5,
        ...more,
      });
  return out;
};
/** 旁边搁着的小东西：脚下也让出一小块，不然桶、柴、筐都埋在草里 */
export const besideFoot = (x: number, z: number, rx: number, rz = rx): Foot => ({
  x,
  z,
  rx,
  rz,
  bare: 0.05,
  dark: 0.4,
});
