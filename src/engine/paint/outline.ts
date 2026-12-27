/** 一件东西的脚边一圈：把它占的地合起来，往外放一点，描出边 */
import { areaOf, contours, evenly } from "../kit/contour";

/** 占的一块地：椭圆，两个半径，米 */
export type Patch = { x: number; z: number; rx: number; rz: number; yaw?: number };
/** 一圈线。每一点往外的方向和走了几成；long 是一圈多长，米 */
export type Loop = { at: [x: number, z: number, nx: number, nz: number][]; long: number };

const MOST = 26000;
/** 离每一块地多远（里面是正的）铺成一张小网，沿着 -margin 那条等高线走一圈 */
export const outline = (patches: Patch[], margin: number): Loop[] => {
  if (!patches.length) return [];
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const p of patches) {
    const r = Math.max(p.rx, p.rz) + margin;
    x0 = Math.min(x0, p.x - r);
    x1 = Math.max(x1, p.x + r);
    z0 = Math.min(z0, p.z - r);
    z1 = Math.max(z1, p.z + r);
  }
  const area = (x1 - x0) * (z1 - z0),
    cell = Math.max(0.03, Math.min(0.06, (x1 - x0) / 24), Math.sqrt(area / MOST));
  x0 -= cell * 2;
  z0 -= cell * 2;
  const w = Math.ceil((x1 - x0) / cell) + 3,
    h = Math.ceil((z1 - z0) / cell) + 3,
    far = new Float32Array(w * h).fill(-9);
  for (const p of patches) {
    const c = Math.cos(p.yaw ?? 0),
      s = Math.sin(p.yaw ?? 0),
      small = Math.min(p.rx, p.rz),
      r = Math.max(p.rx, p.rz) + margin + cell * 2,
      i0 = Math.max(0, Math.floor((p.x - r - x0) / cell)),
      i1 = Math.min(w - 1, Math.ceil((p.x + r - x0) / cell)),
      j0 = Math.max(0, Math.floor((p.z - r - z0) / cell)),
      j1 = Math.min(h - 1, Math.ceil((p.z + r - z0) / cell));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dx = x0 + i * cell - p.x,
          dz = z0 + j * cell - p.z,
          a = dx * c - dz * s,
          b = dx * s + dz * c,
          k = Math.hypot(a / p.rx, b / p.rz),
          /* 椭圆外面差多少，照着那个方向上的半径算 */
          d = k < 1e-4 ? small : (Math.hypot(a, b) / k) * (1 - k);
        if (d > far[j * w + i]) far[j * w + i] = d;
      }
  }
  const loops = contours({ v: far, w, h, x0, z0, cell }, -margin).map((raw) => even(raw, cell * 1.6));
  if (!loops.length) return [];
  /* 圈里头的小洞不描 */
  const longest = Math.max(...loops.map((l) => l.long));
  return loops.filter((l) => l.long > Math.min(0.6, longest * 0.5));
};
/** 往外的方向：转一圈的面积是正是负，说明了哪边是外 */
const even = (raw: [number, number][], gap: number): Loop => {
  const { at: spots, long } = evenly(raw, gap),
    n = spots.length,
    way = Math.sign(areaOf(spots)) || 1;
  return {
    long,
    at: spots.map(([x, z], i) => {
      const a = spots[(i + n - 1) % n],
        b = spots[(i + 1) % n],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz) || 1;
      return [x, z, (dz / l) * way, (-dx / l) * way];
    }),
  };
};
