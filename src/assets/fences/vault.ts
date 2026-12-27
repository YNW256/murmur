import * as T from "three";
import { dice, lump, place, Solid } from "../../engine/kit/clay";
import { rock as stone } from "../../engine/kit/rock";
import { clip, type Ring } from "../../engine/kit/rubble";
import type { Detail, Foot, Hole, Piece, Put } from "../../engine/things/types";
import { along as facing, block, filler, pillow, type StoneTone } from "./hew";
import { within } from "./run";

/**
 * 墙底下过水的矮拱：一圈楔形的石头（砖墙是竖着的砖），架在两边的水岸上。
 * 水宽了就并排几孔，中间立一个墩子。石墙、砖墙、城墙共用。
 */
export type Vault = Hole & {
  /** 一孔的半宽；拱脚在多高、拱起多少；拱圈多厚，米 */ bay: number;
  foot: number;
  rise: number;
  ring: number;
  /** 几孔，墩子多宽 */ count: number;
  pier: number;
  /** 顺着墙离正中多远 */ along(x: number, z: number): number;
  /** (x, z) 左右 half 米以内，碰不碰得到它 */ near(x: number, z: number, half: number): boolean;
};
const PIER = 0.17;
/** 照着墙多高、水多宽，定这个洞的样子 */
export const vaultOf = (h: Hole, high: number, s: number): Vault => {
  const pier = PIER * s,
    count = Math.max(1, Math.round((h.half * 2 + pier) / (0.82 * s))),
    bay = (h.half * 2 - pier * (count - 1)) / count / 2,
    ring = within(high * 0.23, 0.055, 0.125 * s),
    along = (x: number, z: number) => (x - h.x) * h.tx + (z - h.z) * h.tz;
  return {
    ...h,
    bay,
    foot: -0.02,
    ring,
    /* 拱顶上面还得压得住一层石头 */
    rise: Math.max(0.07, Math.min(bay * 0.78, 0.34 * s, high * 0.94 - ring - 0.07)),
    count,
    pier,
    along,
    near: (x, z, half) =>
      Math.abs(along(x, z)) < h.half + ring + half + 0.05 &&
      Math.abs((x - h.x) * h.tz - (z - h.z) * h.tx) < 0.45,
  };
};
/** 每一孔的正中，顺着墙离 (x, z) 多远 */
export const centresOf = (v: Vault) =>
  Array.from({ length: v.count }, (_, i) => (i - (v.count - 1) / 2) * (v.bay * 2 + v.pier));
/** 拱是圆的一截：半径，圆心多高 */
export const circleOf = (v: Vault) => {
  const R = (v.bay ** 2 + v.rise ** 2) / (2 * v.rise);
  return { R, y: v.foot + v.rise - R };
};
/** 顺着墙离正中 u 米：上面的石头，底最低落到多高（进拱圈里头一点），最高垫到多高（拱圈的背）。不在洞上就都是很低 */
export const floorOver = (v: Vault, u: number): [least: number, most: number] => {
  const { R, y } = circleOf(v);
  let [least, most] = [-1, -1];
  for (const c of centresOf(v)) {
    const d = Math.abs(u - c),
      at = (k: number) => {
        const r = R + v.ring * k;
        return d < r ? y + Math.sqrt(r * r - d * d) : -1;
      };
    if (d > v.bay + v.ring) continue;
    least = Math.max(least, at(0.3) > 0 ? at(0.3) : -1);
    most = Math.max(most, at(0.9) > 0 ? at(0.9) : -1);
  }
  return [least, Math.max(least, most)];
};
/** 拱圈、拱脚和墩子，一孔一孔砌好。x 顺着墙，z 朝外，原点在正中的地面上 */
export const vaultPiece = (
  v: Vault,
  o: {
    /** 半个墙厚 */ half: number;
    tone: StoneTone;
    gap: string;
    /** 砖砌的：一块块竖着的窄砖 */ brick?: boolean;
    bevel?: number;
    /** 比墙面多凸出来多少，米 */ out?: number;
    seed: number;
  },
): Piece => ({
  key: `vault|${[v.bay, v.foot, v.rise, v.ring, v.count, v.pier, o.half].map((n) => n.toFixed(3))}|${o.brick ? 1 : 0}|${Object.values(o.tone).join()}|${o.gap}|${o.bevel}|${o.out}|${o.seed % 5}`,
  make(detail) {
    const l = lump();
    centresOf(v).forEach((c, i) => arch(l.solid, v, c, { ...o, seed: (o.seed % 5) * 31 + i * 7 }, detail));
    return l;
  },
});
const arch = (into: Solid, v: Vault, cx: number, o: Parameters<typeof vaultPiece>[1], detail: Detail) => {
  const r = dice(o.seed + 11),
    { R, y } = circleOf(v),
    /** 拱脚那里的半张角 */
    open = Math.acos(within((R - v.rise) / R, -1, 1)),
    mid = R + v.ring / 2,
    each = o.brick ? 0.064 : 0.135,
    /* 单数：正当中有一块拱心石 */
    n = Math.max(5, Math.round((mid * open * 2) / each / 2) * 2 + 1),
    /* 比墙厚一点，拱圈才立得出来 */
    D = o.half * 1.03 + (o.out ?? 0.012),
    rock = (half: [number, number, number], m: T.Matrix4, planes: { n: T.Vector3; d: number }[] = []) => {
      const k = o.brick ? r.of(0.9, 1.08) : r.of(0.95, 1.05);
      if (!o.brick) {
        const one = new Solid();
        stone(
          {
            ring: planes.reduce(
              (g: Ring, k) => clip(g, k.n.x, k.n.y, k.d),
              [
                [-half[0], -half[1]],
                [half[0], -half[1]],
                [half[0], half[1]],
                [-half[0], half[1]],
              ],
            ),
            front: half[2],
            back: half[2],
            worn: 1,
            loose: 0.6,
            bevel: 0,
            /* 朝着圆心的里皮、背上都露着 */
            bare: ([, y]) => Math.abs(y) > 0.9,
            seed: Math.floor(r() * 1e5),
          },
          { ...o.tone, seam: o.gap },
          detail,
          one,
        );
        for (let i = 0; i < one.ink.length; i++) one.ink[i] *= k;
        return void into.add(one, m);
      }
      const shade = (hex: string) => "#" + new T.Color(hex).multiplyScalar(k).getHexString();
      into.add(
        block(
          {
            half,
            planes,
            knocks: [4, 5, 2][detail],
            depth: 0.005,
            weigh: pillow,
            seed: Math.floor(r() * 1e5),
          },
          { base: shade(o.tone.base), light: shade(o.tone.light), shade: o.tone.shade, edge: o.tone.edge },
          {
            bevel: detail === 2 ? 0 : (o.bevel ?? 0.0034),
            round: 0.26,
            foot: 0.34,
            stuff: "tile",
          },
        ),
        m,
      );
    };
  const bits = Array.from({ length: n }, (_, k) => (o.brick ? 1 : k === (n - 1) / 2 ? 1.14 : r.of(0.9, 1.1))),
    sum = bits.reduce((a, b) => a + b, 0);
  let at = -open;
  bits.forEach((b, k) => {
    const wide = (b / sum) * open * 2,
      half = wide / 2,
      a = at + half,
      key = !o.brick && k === (n - 1) / 2,
      tall = v.ring / 2 + (key ? 0.014 : o.brick ? 0 : r.of(-0.004, 0.007)),
      /* 圆心在这块自己坐标里的 (0, -c)，两边都朝着它切斜 */
      c = mid + (key ? 0.012 : 0),
      gap = o.brick ? 0.004 : 0,
      planes = [1, -1].map((q) => ({
        n: new T.Vector3(q * Math.cos(half), -Math.sin(half), 0),
        d: Math.sin(half) * c - gap,
      })),
      m = place(
        [cx + Math.sin(a) * c, y + Math.cos(a) * c, (r() - 0.5) * (o.brick ? 0.005 : 0.01)],
        0,
        1,
        0,
        -a,
      ),
      long = (R + v.ring + 0.06) * Math.tan(half);
    at += wide;
    rock([long, tall, D + (key ? 0.01 : 0)], m, planes);
    /* 石头的缝自己带着土，砖缝要抹灰浆 */
    if (o.brick)
      into.add(
        filler([long, tall - 0.012, D - 0.012], o.gap, o.brick ? 0.86 : 0.55, {
          planes: planes.map((p) => ({ n: p.n, d: p.d + gap })),
          inset: 0.0004,
        }),
        m,
      );
  });
  /* 拱脚：一头踩在岸上（几孔的，中间踩在墩子上），一直伸到水底 */
  const deep = 0.2,
    first = cx <= centresOf(v)[0] + 1e-6,
    last = cx >= centresOf(v)[v.count - 1] - 1e-6;
  for (const q of [-1, 1]) {
    if (q < 0 && !first) continue;
    const pier = q > 0 && !last,
      w = pier ? v.pier + 0.03 : v.ring * 1.15,
      x = cx + q * (v.bay - 0.012 + w / 2);
    rock([w / 2, deep / 2 + 0.012, D + (pier ? 0.02 : 0.004)], place([x, v.foot - deep / 2 + 0.012, 0]));
  }
};
/** 洞口那一片水：墙脚的叶子别长进去 */
export const vaultMouth = (v: Vault, half: number): Foot => ({
  x: v.x,
  z: v.z,
  rx: v.half + 0.02,
  rz: half + 0.2,
  yaw: -Math.atan2(v.tz, v.tx),
});
/** 洞在墙上的位置。墙头不平也不管它，水洞照正中那里的地面摆平 */
export const vaultPut = (v: Vault, piece: number): Put => ({
  piece,
  m: facing([v.x, 0, v.z], v.tx, v.tz),
  wet: "span",
});
