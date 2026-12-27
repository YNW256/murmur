import * as T from "three";
import { OUTLINES } from "../../engine/kit/leaves";
import { dome, type Crown, type LeafForm } from "../trees/parts/crown";

/** 剪得圆圆的一团：修剪造型、绿篱顶上的小球 */
/** 修剪过的叶子又小又密，贴着身子，不往外翘 */
export const CLIPPED: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.42,
  rise: -0.22,
  curl: 0.16,
  cup: 0.14,
  ragged: 0.05,
  fade: 0.4,
  grain: 3,
  round: true,
};
export type Ball = { at: T.Vector3; R: number; squash?: number };
/** 叶子底下的底子：一颗光滑的球，颜色和叶子接近，叶子不用铺满，剪出来的边也是干净的 */
export const smoothBall = (c: Crown, at: T.Vector3, R: number, tall: number, fine = R > 0.1 ? 3 : 2) => {
  const g = new T.IcosahedronGeometry(1, c.detail === 2 ? 0 : fine),
    p = g.attributes.position,
    n = new T.Vector3(),
    ids: number[] = [];
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p as T.BufferAttribute, i).normalize();
    const up = n
      .clone()
      .add(new T.Vector3(0, 0.3, 0))
      .normalize();
    ids.push(
      c.into.put(
        {
          p: [at.x + n.x * R, at.y + n.y * tall, at.z + n.z * R],
          n: [up.x, up.y, up.z],
          ink: c.colour(0.3 + 0.24 * n.y),
        },
        [at.x, at.y, at.z],
        0.4,
        0,
        0,
      ),
    );
  }
  for (let i = 0; i < ids.length; i += 3) c.into.tri(ids[i], ids[i + 1], ids[i + 2]);
  g.dispose();
};
/** 一团剪圆了的叶子 */
export const clipped = (c: Crown, b: Ball, leaf: number, thick: number, seed: number) => {
  const squash = b.squash ?? 1,
    area = (b.R * b.R * (1 + squash) * 0.5) / (leaf * leaf);
  smoothBall(c, b.at, b.R * 0.95, b.R * squash * 0.95);
  dome(c, {
    at: b.at,
    R: b.R * 1.05,
    squash,
    form: CLIPPED,
    shellForm: CLIPPED,
    leaf,
    shell: Math.round(area * 20 * thick),
    stars: 0,
    low: -0.9,
    seed,
    pith: 0,
    lift: 0.42,
    lit: 0.2,
  });
};
