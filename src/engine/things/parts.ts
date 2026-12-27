import * as T from "three";
import { shapes, type Kind } from "./shapes";
import type { Placed } from "./things";
import type { Detail, Piece, Put, World } from "./types";

/** 算好了摆在哪、还没上场的一块 */
export type Part = {
  put: Put;
  kind: Kind;
  m: T.Matrix4;
  /** 算远近看哪一点：零件跟着它的主人 */ at: T.Vector3;
  /** 收走时往哪一点缩 */ pivot?: T.Vector3;
  size: number;
  reach: number;
  sig: string;
  spot: string;
  /** 离头一块多远 */ far: number;
  /** 原点离地多高，见 Put.split */ high: number;
  /** 刚冒头时的样子，见 Put.bud */ bud?: Float32Array;
  detail: Detail;
};
/** 一件东西的每一块摆在哪、多大。远处那一级网格要先造好，大小是照着它量的。lift 是整件抬高多少 */
export const partsOf = (p: Placed, world: World, lift: number): Part[] => {
  const first = new T.Vector3(),
    seen = new Set<string>(),
    own = (k: string) => {
      while (seen.has(k)) k += "'";
      seen.add(k);
      return k;
    };
  const sinks = sinksOf(p, world);
  let whole = 0,
    floor = 0,
    /* 最近的一件整的：在哪、多大 */
    lead = first,
    bulk = 0;
  return p.laid.puts.map((put, i) => {
    const kind = shapes.of(p.pieces[put.piece]),
      at = new T.Vector3().setFromMatrixPosition(put.m),
      /* 挂在第一件上的零件，跟着第一件一起歪 */
      root =
        put.part === "last" ? lead : put.part ? new T.Vector3().setFromMatrixPosition(p.laid.puts[0].m) : at,
      m = put.lie ? lieOn(put.m, world, root.x, root.z, root) : put.m.clone();
    if (!put.part) floor = world.height(at.x, at.z) - (sinks?.[i] ?? 0);
    m.elements[13] += floor + lift;
    at.setFromMatrixPosition(m);
    const bud = put.bud && new Float32Array(put.bud.elements);
    if (bud) bud[13] += floor + lift;
    const scale = m.getMaxScaleOnAxis(),
      size = kind.size * scale;
    if (!i) {
      first.copy(at);
      whole = size;
    }
    if (!put.part) {
      lead = at.clone();
      bulk = size;
    }
    const near = put.part === "last",
      /* 零件跟着谁：第一件，或者前面最近的那件 */
      boss = near ? lead : first,
      far = first.distanceTo(at),
      spot = spotOf(m);
    if (put.part) at.copy(boss);
    return {
      put,
      kind,
      m,
      at,
      size: put.part ? (near ? bulk : whole) : size,
      reach: kind.reach * scale,
      /* 屋顶上的瓦：收走时跟着整座房子往同一点缩，不会挂在半空 */
      pivot: put.part && put.joint !== "door" ? boss : undefined,
      /* 认零件本身，不认它排第几号：前面多塞了一块，后面的不用跟着重长 */
      sig: own(kind.no + "|" + spot),
      spot: own(spot),
      far,
      high: put.split ? m.elements[13] - floor - lift : 0,
      bud,
      detail: 0 as Detail,
    };
  });
};
/**
 * 石头各要往下多埋多少。地面高低是在石头正中量的，坡一陡，低的那一侧就悬在半空：
 * 看底下那一圈点，哪一点离地最高就沉下去多少。平地上、缓坡上本来就都埋着，一点不沉
 */
const sinksOf = (p: Placed, world: World) => {
  if (!p.laid.puts.some((q) => q.sinks)) return;
  const at = new T.Vector3(),
    list = p.laid.puts.map((q) => {
      const { sole } = shapes.of(p.pieces[q.piece]);
      if (!q.sinks || q.part || q.lie || q.wet || !sole.length) return;
      const floor = world.height(q.m.elements[12], q.m.elements[14]);
      let hung = 0;
      for (const v of sole) {
        at.copy(v).applyMatrix4(q.m);
        /* 底在地面以上的是叠在别人身上的 */
        if (at.y > 0) return;
        hung = Math.max(hung, floor + at.y - world.height(at.x, at.z));
      }
      return hung;
    });
  return list.map((own, i) => {
    if (own !== undefined || !p.laid.puts[i].sinks) return own ?? 0;
    let near = Infinity,
      with_ = 0;
    list.forEach((down, k) => {
      if (down === undefined) return;
      const [a, b] = [p.laid.puts[i].m.elements, p.laid.puts[k].m.elements],
        d = Math.hypot(a[12] - b[12], a[14] - b[14]);
      if (d < near) [near, with_] = [d, down];
    });
    return with_;
  });
};
/** 摆在哪：矩阵化成整数，差不到两毫米的算同一个地方 */
export const spotOf = (m: T.Matrix4) => m.elements.map((v) => Math.round(v * 500)).join();
const UP = new T.Vector3(0, 1, 0);
/** 顺着地势躺下：矩阵的 y 轴对准这里的地面 */
export const lieOn = (
  m: T.Matrix4,
  world: World,
  x: number,
  z: number,
  /** 绕着哪一点歪，不写就是自己站的地方 */ at = new T.Vector3().setFromMatrixPosition(m),
) => {
  const e = 0.05,
    n = new T.Vector3(
      world.height(x - e, z) - world.height(x + e, z),
      2 * e,
      world.height(x, z - e) - world.height(x, z + e),
    ).normalize(),
    q = new T.Quaternion().setFromUnitVectors(UP, n);
  return new T.Matrix4()
    .makeTranslation(at.x, at.y, at.z)
    .multiply(new T.Matrix4().makeRotationFromQuaternion(q))
    .multiply(new T.Matrix4().makeTranslation(-at.x, -at.y, -at.z))
    .multiply(m);
};
/** 给一块块起名字：哪种零件的第几个，见 Put.as */
export const nameAll = (puts: Put[], pieces: Piece[]) => {
  const many = new Map<string, number>();
  for (const p of puts) {
    if (p.as !== undefined) continue;
    const kind = pieces[p.piece].key.split("|")[0],
      n = many.get(kind) ?? 0;
    many.set(kind, n + 1);
    p.as = `${kind}|${n}`;
  }
};
