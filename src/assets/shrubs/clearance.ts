import * as T from "three";

type Face = {
  triangle: T.Triangle;
  bounds: T.Box3;
  normal: T.Vector3;
  constant: number;
};
type Surface = { faces: Face[]; bounds: T.Box3 };
export type Leaf = {
  geometry: T.BufferGeometry;
  root: T.Vector3;
  orientation: T.Quaternion;
};

function surface(geometry: T.BufferGeometry): Surface {
  const position = geometry.getAttribute("position"),
    index = geometry.index!;
  const faces: Face[] = [],
    bounds = new T.Box3();
  /* 靠近叶柄的两成不算，同一簇的叶子本来就长在一起 */
  for (let i = 18; i < index.count; i += 3) {
    const triangle = new T.Triangle(
      ...([0, 1, 2].map((j) => new T.Vector3().fromBufferAttribute(position, index.getX(i + j))) as [
        T.Vector3,
        T.Vector3,
        T.Vector3,
      ]),
    );
    const box = new T.Box3().setFromPoints([triangle.a, triangle.b, triangle.c]);
    const normal = triangle.getNormal(new T.Vector3());
    faces.push({
      triangle,
      bounds: box,
      normal,
      constant: -normal.dot(triangle.a),
    });
    bounds.union(box);
  }
  return { faces, bounds };
}

/** 两片叶子有没有互相穿过去 */
class LeafCrossings {
  private ray = new T.Ray();
  private hit = new T.Vector3();
  private direction = new T.Vector3();
  private crossesPlane(a: T.Triangle, b: Face) {
    const x = b.normal.dot(a.a) + b.constant,
      y = b.normal.dot(a.b) + b.constant,
      z = b.normal.dot(a.c) + b.constant;
    return Math.min(x, y, z) < -1e-7 && Math.max(x, y, z) > 1e-7;
  }
  private edge(from: T.Vector3, to: T.Vector3, target: T.Triangle) {
    this.direction.subVectors(to, from);
    const length = this.direction.length();
    this.ray.set(from, this.direction.multiplyScalar(1 / length));
    return (
      this.ray.intersectTriangle(target.a, target.b, target.c, false, this.hit) !== null &&
      this.hit.distanceToSquared(from) > 1e-12 &&
      this.hit.distanceToSquared(from) < length * length - 1e-12
    );
  }
  intersects(a: Surface, b: Surface) {
    if (!a.bounds.intersectsBox(b.bounds)) return false;
    for (const x of a.faces)
      for (const y of b.faces) {
        if (
          !x.bounds.intersectsBox(y.bounds) ||
          !this.crossesPlane(x.triangle, y) ||
          !this.crossesPlane(y.triangle, x)
        )
          continue;
        const u = x.triangle,
          v = y.triangle;
        if (
          this.edge(u.a, u.b, v) ||
          this.edge(u.b, u.c, v) ||
          this.edge(u.c, u.a, v) ||
          this.edge(v.a, v.b, u) ||
          this.edge(v.b, v.c, u) ||
          this.edge(v.c, v.a, u)
        )
          return true;
      }
    return false;
  }
}

/** 互相穿插时可以怎么挪：偏一点、抬一点、缩小一点，从改得少的试起 */
const MOVES = [
  [0, 0.18, 1],
  [0.16, 0.12, 1],
  [-0.16, 0.12, 1],
  [0, -0.16, 0.96],
  [0.2, 0.3, 0.9],
  [-0.2, 0.3, 0.82],
];
const moved = ({ geometry, root, orientation }: Leaf, n: number, strength: number) => {
  const [yaw, pitch, size] = MOVES[n],
    k = 1 - (1 - size) * strength;
  return geometry
    .clone()
    .translate(-root.x, -root.y, -root.z)
    .applyQuaternion(orientation.clone().invert())
    .scale(k, k, k)
    .rotateZ(pitch * strength)
    .rotateY(yaw * strength)
    .applyQuaternion(orientation)
    .translate(root.x, root.y, root.z);
};
const swap = (leaf: Leaf, g: T.BufferGeometry) => {
  leaf.geometry.dispose();
  leaf.geometry = g;
};
/**
 * 叶子互相穿插时，换个朝向、抬一抬，实在不行缩小一点。返回每一片挪了哪一下，-1 是没动。
 * 只有最细那一级要一片片比；粗的几级照着挪（replay），远近换级时叶子才不会换个姿势
 */
export function separateLeaves(leaves: Leaf[], strength: number): number[] {
  const accepted: Surface[] = [],
    check = new LeafCrossings();
  return leaves.map((leaf) => {
    let best = leaf.geometry,
      bestSurface = surface(best),
      pick = -1;
    const score = (candidate: Surface, limit = Infinity) => {
      let n = 0;
      for (const other of accepted) if (check.intersects(candidate, other) && ++n >= limit) break;
      return n;
    };
    let bestScore = score(bestSurface);
    if (strength > 0)
      for (let k = 0; k < MOVES.length && bestScore > 0; k++) {
        const g = moved(leaf, k, strength),
          candidate = surface(g),
          n = score(candidate, bestScore);
        if (n >= bestScore) {
          g.dispose();
          continue;
        }
        if (best !== leaf.geometry) best.dispose();
        [best, bestSurface, bestScore, pick] = [g, candidate, n, k];
      }
    if (best !== leaf.geometry) swap(leaf, best);
    accepted.push(bestSurface);
    return pick;
  });
}
/** 照着算好的那一套挪 */
export const replay = (leaves: Leaf[], strength: number, picks: number[]) =>
  leaves.forEach((leaf, i) => picks[i] >= 0 && swap(leaf, moved(leaf, picks[i], strength)));
