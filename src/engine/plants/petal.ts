import * as T from "three";

/** 一片弯着的薄片：花瓣、基部的长叶、圆叶都用它。只有一层，没有厚度。rows 是沿长分几段，远看的少分几段 */
export function petalGeometry(
  length: number,
  width: number,
  rise: number,
  arch: number,
  sweep = 0,
  twist = 0,
  roundness = 0.65,
  rows = 10,
) {
  const p: number[] = [0, 0, 0],
    faces: number[] = [];
  for (let i = 1; i < rows; i++) {
    const t = i / rows;
    const profile = Math.pow(Math.sin(Math.PI * t), roundness) * (0.65 + 0.35 * t);
    for (const across of [-1, 0, 1]) {
      p.push(
        length * t,
        rise * t +
          arch * Math.sin(Math.PI * t) +
          (1 - across * across) * width * 0.07 * profile +
          across * twist * t * profile,
        sweep * t * t + across * width * profile * (1 + across * sweep * 0.8),
      );
    }
  }
  const tip = p.length / 3;
  p.push(length, rise, sweep);
  faces.push(0, 2, 1, 0, 3, 2);
  for (let row = 0; row < rows - 2; row++) {
    for (let col = 0; col < 2; col++) {
      const a = 1 + row * 3 + col,
        b = a + 3;
      faces.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  faces.push(tip - 3, tip - 2, tip, tip - 2, tip - 1, tip);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
