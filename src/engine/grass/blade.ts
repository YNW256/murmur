import * as T from "three";
import type { GrassSet } from "../params";

/* 一片草的轮廓：上部饱满、根部收细、头是圆的。y 朝上，长度按 1 算 */
const LENGTH = 0.92,
  WIDTH = 0.2,
  LEAN = -0.045;

/** 一片草。先画出圆头的轮廓，再往前弯成一片薄片。slim 是边缘草簇用的，根更细 */
export const bladeGeometry = (s: GrassSet, slim = false) => {
  const h = LENGTH,
    w = WIDTH * s.width,
    b = LEAN * s.bend,
    root = w * Math.max(0, Math.min(1, slim ? 0.02 : s.rootWidth));
  /* 两边在顶上都是水平接上的，所以是圆帽，不是尖刺 */
  const shape = new T.Shape()
    .moveTo(-root, 0)
    .bezierCurveTo(
      -Math.max(root, w * 0.25),
      -h * 0.18,
      b * 0.2 - w * 0.95,
      -h * 0.42,
      b * 0.5 - w * 0.82,
      -h * 0.66,
    )
    .bezierCurveTo(b * 0.7 - w, -h * 0.84, b - w * 0.5, -h, b, -h)
    .bezierCurveTo(b + w * 0.55, -h, b * 0.8 + w * 0.93, -h * 0.83, b * 0.48 + w * 0.72, -h * 0.61)
    .bezierCurveTo(b * 0.22 + w * 0.5, -h * 0.34, Math.max(root, w * 0.07), -h * 0.08, root, 0);
  shape.closePath();
  const g = new T.ShapeGeometry(shape, 5),
    p = g.attributes.position,
    ink: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = -p.getY(i),
      t = y / h,
      k = 0.88 + s.tipLight * t;
    p.setXYZ(i, x, y - 0.035, -t * t * s.bend * 0.18 + x * x * 0.7);
    ink.push(k, k, k);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(ink, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
};
