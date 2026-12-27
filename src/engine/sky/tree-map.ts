import * as T from "three";
import { hash } from "../random";

/** 树影图铺一遍有多大（米）。大草地上会重复，所以左右上下都接得上 */
export const TREE_TILE = 9.6,
  TREE_PX = 1536;
const P = TREE_TILE,
  PX = TREE_PX;
/** 画一张树影：红 = 近处的枝叶，边缘清楚；绿 = 高处的树冠，成片、很糊 */
export const drawTrees = (fine: boolean) => {
  const mk = () => {
      const c = document.createElement("canvas");
      c.width = c.height = PX;
      return c;
    },
    near = mk(),
    far = mk(),
    px = PX / P,
    a = near.getContext("2d")!,
    b = far.getContext("2d")!;
  for (const c of [a, b]) {
    c.fillStyle = "#000";
    c.fillRect(0, 0, PX, PX);
  }
  /* 每样东西画九遍，跨过边的部分从对面接回来 */
  const wrap = (c: CanvasRenderingContext2D, x: number, z: number, r: number, f: () => void) => {
    for (const dx of [-P, 0, P])
      for (const dz of [-P, 0, P]) {
        const X = x + dx + P / 2,
          Z = z + dz + P / 2;
        if (X < -r || Z < -r || X > P + r || Z > P + r) continue;
        c.save();
        c.scale(px, px);
        c.translate(dx + P / 2, dz + P / 2);
        f();
        c.restore();
      }
  };
  /* 几棵树的位置：主要一棵从左后方探进来，右前方搭一小枝，中间留出一大片太阳 */
  const trees = [
    [-1.75, -1.0, 2.05],
    [2.45, 1.35, 1.0],
    [4.3, -3.6, 1.7],
    [-3.9, 3.95, 1.45],
  ];
  const leaf = (
    c: CanvasRenderingContext2D,
    x: number,
    z: number,
    ang: number,
    l: number,
    w: number,
    k: number,
  ) =>
    wrap(c, x, z, l, () => {
      c.translate(x, z);
      c.rotate(ang);
      c.fillStyle = `rgb(${Math.round(k * 255)} 0 0)`;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(l * 0.2, w * 0.7, l * 0.8, w * 0.78, l, 0);
      c.bezierCurveTo(l * 0.8, -w * 0.78, l * 0.2, -w * 0.7, 0, 0);
      c.fill();
    });
  trees.forEach(([cx, cz, R], t) => {
    /* 树冠是一团团叶簇叠起来的：每簇一个实心的底，外圈一圈圆头叶子，簇和簇之间漏光 */
    const n = Math.round((R / 0.3) ** 2 * (fine ? 1.5 : 1.35)),
      spots: number[][] = [];
    for (let i = 0; i < n; i++) {
      const h = (s: number) => hash(t * 131 + i, s, 41),
        q = (i + 0.5) / n,
        d = R * Math.sqrt(q) * (0.92 + h(1) * 0.2),
        ang = i * 2.39996 + h(2) * 0.5,
        x = cx + Math.cos(ang) * d,
        z = cz + Math.sin(ang) * d * 0.88;
      if (h(3) < 0.1 + q ** 2.4 * 0.45) {
        spots.push([x, z]);
        continue;
      }
      const r = (0.15 + h(4) * 0.13) * (1.1 - q * 0.35),
        m = fine ? 15 : 8,
        turn = h(5) * 6;
      wrap(a, x, z, r, () => {
        a.fillStyle = "rgb(225 0 0)";
        a.beginPath();
        a.ellipse(x, z, r * (fine ? 0.6 : 0.82), r * (fine ? 0.5 : 0.68), turn, 0, 7);
        a.fill();
      });
      for (let j = 0; j < m; j++) {
        const g = (s: number) => hash(t * 977 + i * 17 + j, s, 43),
          b1 = turn + (j / m) * Math.PI * 2 + (g(1) - 0.5) * 0.5,
          l = (fine ? 0.17 : 0.145) * (0.8 + g(2) * 0.5) * (r / 0.21),
          o = r * 0.5;
        leaf(
          a,
          x + Math.cos(b1) * o,
          z + Math.sin(b1) * o * 0.85,
          b1 + (g(3) - 0.5) * 0.5,
          l,
          l * (fine ? 0.26 : 0.68),
          0.9 + g(4) * 0.1,
        );
      }
    }
    /* 从缝里漏下来的光斑，圆圆的 */
    a.globalCompositeOperation = "destination-out";
    for (let i = 0; i < n * 1.1; i++) {
      const h = (s: number) => hash(t * 71 + i, s, 59),
        d = R * Math.sqrt(h(1)) * 0.95,
        ang = h(2) * 6.283,
        r = 0.025 + h(3) ** 2 * 0.075;
      wrap(a, cx + Math.cos(ang) * d, cz + Math.sin(ang) * d, r, () => {
        a.fillStyle = "#000";
        a.beginPath();
        a.ellipse(cx + Math.cos(ang) * d, cz + Math.sin(ang) * d * 0.88, r, r * 0.8, h(4) * 3, 0, 7);
        a.fill();
      });
    }
    a.globalCompositeOperation = "source-over";
    b.filter = "blur(30px)";
    for (let i = 0; i < 22; i++) {
      const h = (s: number) => hash(t * 53 + i, s, 67),
        ang = i * 2.4 + h(1),
        d = R * Math.sqrt(h(2)) * 0.8,
        r = 0.18 + h(3) * 0.3,
        x = cx + Math.cos(ang) * d,
        z = cz + Math.sin(ang) * d * 0.88;
      wrap(b, x, z, r + 0.4, () => {
        b.fillStyle = `rgba(0,255,0,${0.3 + h(4) * 0.35})`;
        b.beginPath();
        b.ellipse(x, z, r, r * 0.75, h(5) * 3, 0, 7);
        b.fill();
      });
    }
    b.filter = "none";
  });
  return { near, far };
};
/** 一团一团的花纹，云影和雾共用：一团团圆边叠起来的，四边接得上；再按面积排好序，“云量 50%”就真的盖住一半 */
export const drawPuffs = () => {
  const N = 256,
    sum = new Float64Array(N * N),
    /* 每层：横竖几格、多重、撒的种子 */
    layers = [
      [3, 1, 11],
      [6, 0.52, 23],
      [12, 0.26, 37],
      [24, 0.12, 51],
    ],
    X = new Float64Array(9),
    Y = new Float64Array(9);
  for (const [n, k, salt] of layers) {
    const from = (i: number) => Math.ceil((i * N) / n),
      wrap = (i: number) => (i + n) % n;
    /* 一格一格来：同一格里的点，问的都是那九个圆心 */
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 9; c++) {
          const p = i + (c % 3) - 1,
            q = j + Math.floor(c / 3) - 1;
          X[c] = p + 0.15 + hash(wrap(p), wrap(q), salt) * 0.7;
          Y[c] = q + 0.15 + hash(wrap(p), wrap(q), salt + 5) * 0.7;
        }
        for (let y = from(j); y < from(j + 1); y++)
          for (let x = from(i); x < from(i + 1); x++) {
            const u = (x / N) * n,
              w = (y / N) * n;
            let near = 9;
            for (let c = 0; c < 9; c++) {
              const dx = X[c] - u,
                dy = Y[c] - w,
                r = dx * dx + dy * dy;
              if (r < near) near = r;
            }
            sum[y * N + x] += k * (1 - Math.min(1, near));
          }
      }
  }
  const v = Float32Array.from(sum);
  /* 按大小排队：数和它的位置拼成一个数一起排，比叫排序函数来问快十倍。正的小数，它的二进制当整数看也是越大越大 */
  const bits = new Uint32Array(v.buffer),
    many = N * N,
    order = new Float64Array(many),
    data = new Uint8Array(many * 4).fill(255);
  for (let p = 0; p < many; p++) order[p] = bits[p] * many + p;
  order.sort();
  for (let i = 0; i < many; i++) {
    const o = (order[i] % many) * 4;
    data[o] = data[o + 1] = data[o + 2] = Math.round((i / many) * 255);
  }
  const t = new T.DataTexture(data, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
};
