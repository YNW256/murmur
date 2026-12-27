import * as T from "three";
import { shapes } from "../things/shapes";
import type { Placed } from "../things/things";
import type { Foot, Put } from "../things/types";
import type { Basin } from "./basin";

const A = new T.Vector3(),
  B = new T.Vector3(),
  /** 脚印照着石头画得稍小一点，出去这么多的也算它的 */ LOOSE = 1.25;
/** 水面在这一块上切一刀，切口上的点：x、z 排成一串。没碰到水面就是空的 */
const cutBy = (g: T.BufferGeometry, m: T.Matrix4, level: number) => {
  const { position } = g.attributes,
    ix = g.index!,
    out: number[] = [];
  for (let i = 0; i < ix.count; i++) {
    A.fromBufferAttribute(position as T.BufferAttribute, ix.getX(i)).applyMatrix4(m);
    B.fromBufferAttribute(position as T.BufferAttribute, ix.getX(i % 3 === 2 ? i - 2 : i + 1)).applyMatrix4(
      m,
    );
    if (A.y > level === B.y > level) continue;
    A.lerp(B, (level - A.y) / (B.y - A.y));
    out.push(A.x, A.z);
  }
  return out;
};
/** 切口在脚印里伸到几成。脚印里没有切口就是 0 */
const filled = (f: Foot, cut: number[]) => {
  const c = Math.cos(f.yaw ?? 0),
    s = Math.sin(f.yaw ?? 0);
  let most = 0;
  for (let i = 0; i < cut.length; i += 2) {
    const dx = cut[i] - f.x,
      dz = cut[i + 1] - f.z,
      k = Math.hypot((dx * c - dz * s) / f.rx, (dx * s + dz * c) / f.rz);
    if (k < LOOSE) most = Math.max(most, k);
  }
  return most;
};
/**
 * 水面上该画圈的脚：只有露出水面的才有圈，圈按石头在水面上的那一截收小。
 * 整个沉在水底的小石头没有；只是给草踩矮的那种脚（石拱的洞底）里头没有东西，也没有
 */
export const standing = (p: Placed, feet: Foot[], basin: Basin): Foot[] => {
  const cuts = new Map<Put, number[]>();
  let solids = 0;
  const cutOf = (q: Put, level: number) => {
    let cut = cuts.get(q);
    if (!cut) {
      const { solid } = q.part ? {} : shapes.make(shapes.of(p.pieces[q.piece]), 2);
      if (solid) solids++;
      cuts.set(q, (cut = solid ? cutBy(solid, q.m, level) : []));
    }
    return cut;
  };
  return feet.flatMap((f) => {
    if (f.firm || f.over || (f.clear === 0 && f.trim !== undefined && !f.shy)) return [];
    const s = basin.at(f.x, f.z);
    if (!s || s.d <= 0) return [f];
    /* 正中有一块的只量那一块，不然挨着的大石头也算进来；拱的两条腿正中没有，整件都量 */
    const own = p.laid.puts.filter(
      ({ part, m: { elements: e } }) => !part && Math.hypot(e[12] - f.x, e[14] - f.z) < 0.01,
    );
    let most = 0;
    for (const q of own.length ? own : p.laid.puts)
      most = Math.max(most, filled(f, cutOf(q, s.level - s.ground)));
    /* 只有叶子的（芦苇）量不出切口，照旧 */
    if (!solids) return [f];
    const k = Math.min(1, most);
    return k > 0.05 ? [{ ...f, rx: f.rx * k, rz: f.rz * k }] : [];
  });
};
