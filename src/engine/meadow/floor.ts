import * as T from "three";
import { createMeadowFloor } from "../material/earth";

/** 草底下的地：一张圆盘，越靠外圈越稀。真正多大、多高，在着色器里算 */
export const buildFloor = () => {
  /* 坡最窄的一道起伏也有四米，格子一米以内就够贴住它 */
  const rings = 64,
    n = 120,
    pos = [0, 0, 0],
    idx: number[] = [];
  for (let i = 1; i <= rings; i++)
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      pos.push(Math.cos(a), i / rings, Math.sin(a));
    }
  for (let j = 0; j < n; j++) idx.push(0, 1 + ((j + 1) % n), 1 + j);
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = 1 + i * n + j,
        b = 1 + i * n + ((j + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  /* 朝向在着色器里算，但网格得有这一项，投影才接得上 */
  g.setAttribute("normal", new T.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  const m = new T.Mesh(g, createMeadowFloor());
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.name = "meadow-floor";
  m.renderOrder = 4;
  return m;
};
