import type { ClumpSet, GrassSet } from "../params";
import { toU, toV } from "../plot";
import { hash } from "../random";
import type { Field } from "../ground/field";
import { moundAt, type Blade } from "./layout";

/** 这片草归哪一棵。挑的时候带一点随机，相邻两棵的草就会互相插进去 */
const ownerOf = (b: Blade, k: ClumpSet) => {
  const u = b.x / k.size,
    v = b.z / k.size,
    i = Math.floor(u),
    j = Math.floor(v);
  let near = 1e9,
    best = { x: 0, z: 0, id: 0, big: 1 };
  for (let a = -1; a <= 1; a++)
    for (let d = -1; d <= 1; d++) {
      const x = i + a,
        z = j + d,
        h = (s: number) => hash(x + 900, z + 900, 77 + s),
        px = x + 0.15 + h(0) * 0.7,
        pz = z + 0.15 + h(1) * 0.7,
        big = 0.75 + h(2) * 0.6,
        far = Math.hypot(px - u, pz - v) / big + hash(b.id, x * 31 + z * 17, 991) * k.mix;
      if (far < near) {
        near = far;
        best = { x: px * k.size, z: pz * k.size, id: (x + 900) * 2048 + z + 900, big };
      }
    }
  return best;
};
/** 在平滑起伏和单片随机之间补一层“棵”：同一棵共用高矮和颜色，棵与棵之间跳变 */
export const createClumps = (k: ClumpSet, s: GrassSet, field: Field) => {
  const tone = (x: number, z: number) => field.tone(toU(x), toV(z)) * s.colorVariation,
    spiky = (t: number) => Math.sign(t) * Math.abs(t) ** 1.4;
  /** 这片草要长高几倍，色调换成多少 */
  return (b: Blade) => {
    const o = ownerOf(b, k),
      p = (salt: number) => hash(o.id, salt, 313) * 2 - 1,
      tall = moundAt(o.x, o.z, s) * 2 ** (spiky(p(1)) * k.height) * (0.9 + o.big * 0.1);
    return {
      grow: (tall / moundAt(b.x, b.z, s)) ** k.amount,
      tone: b.tone + (tone(o.x, o.z) + p(2) * k.colour - tone(b.x, b.z)) * k.amount,
    };
  };
};
