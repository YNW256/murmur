import * as T from "three";

/**
 * 穿过一串点的弯线，和 three 自带的那条（centripetal）一模一样，只是快：
 * 它每问一个点都把整段的系数重算一遍，量一次长度要问两百多个点，一栋爬满藤的房子有一成时间花在这上面。
 * 这里一段只算一次。
 */
export class Curve extends T.CatmullRomCurve3 {
  private bits: Float64Array[] = [];
  constructor(path: T.Vector3[]) {
    super(path, false, "centripetal");
  }
  getPoint(t: number, to = new T.Vector3()) {
    const last = this.points.length - 1,
      at = last * t,
      whole = Math.floor(at),
      i = Math.min(whole, last - 1),
      u = at - i,
      c = (this.bits[i] ??= this.bit(i));
    return to.set(
      c[0] + (c[1] + (c[2] + c[3] * u) * u) * u,
      c[4] + (c[5] + (c[6] + c[7] * u) * u) * u,
      c[8] + (c[9] + (c[10] + c[11] * u) * u) * u,
    );
  }
  private bit(i: number) {
    const l = this.points,
      p1 = l[i],
      p2 = l[i + 1],
      /* 两头没有邻居，就顺着伸出去一个 */
      p0 = l[i - 1] ?? p1.clone().multiplyScalar(2).sub(p2),
      p3 = l[i + 2] ?? p2.clone().multiplyScalar(2).sub(p1),
      gap = (a: T.Vector3, b: T.Vector3) => Math.pow(a.distanceToSquared(b), 0.25),
      out = new Float64Array(12);
    let [d0, d1, d2] = [gap(p0, p1), gap(p1, p2), gap(p2, p3)];
    if (d1 < 1e-4) d1 = 1;
    if (d0 < 1e-4) d0 = d1;
    if (d2 < 1e-4) d2 = d1;
    (["x", "y", "z"] as const).forEach((k, n) => {
      const [a, b, c, d] = [p0[k], p1[k], p2[k], p3[k]],
        s = ((b - a) / d0 - (c - a) / (d0 + d1) + (c - b) / d1) * d1,
        e = ((c - b) / d1 - (d - b) / (d1 + d2) + (d - c) / d2) * d1;
      out.set([b, s, -3 * b + 3 * c - 2 * s - e, 2 * b - 2 * c + s + e], n * 4);
    });
    return out;
  }
}
