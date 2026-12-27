import * as T from "three";
import { dice, type Solid } from "./clay";

/**
 * 锯开的面：年轮。只造一圈外沿加一个芯子，年轮、裂口、外圈那道树皮都是着色器画的（material/things.ts 的 ringSkin）。
 * 芯子不在正中；里头的圈是圆的，越往外越跟着外沿的形状走。圈数、深浅并在 aSkin.z 里：种子 61 个，几圈，年轮多深，外沿的点多半个
 */
export const sawn = (
  o: {
    /** 外沿一圈点，从外面看逆时针 */ rim: T.Vector3[];
    n: T.Vector3;
    pale: T.Color;
    /** 年轮的颜色，只取它比 pale 深多少 */ line: T.Color;
    years: number;
    seed: number;
    open?: number;
  },
  into: Solid,
) => {
  const { rim, n } = o,
    r = dice(o.seed),
    mid = rim.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / rim.length),
    u = rim[0].clone().sub(mid).normalize(),
    v = new T.Vector3().crossVectors(n, u).normalize(),
    lum = (c: T.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b,
    deep = Math.min(1, Math.max(0, 1 - lum(o.line) / Math.max(lum(o.pale), 1e-3))),
    code =
      (Math.abs(Math.round(o.seed)) % 61) +
      64 * Math.min(15, Math.round(o.years)) +
      1024 * Math.round(deep * 31),
    far = rim.reduce((a, p) => a + p.distanceTo(mid), 0) / rim.length,
    put = (p: T.Vector3, x: number, y: number, edge = 0) =>
      into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: o.pale, skin: [x, y], open: o.open, round: 0 },
        "rings",
        code + edge,
      ),
    hub = put(
      mid
        .clone()
        .addScaledVector(rim[0].clone().sub(mid), 0.2 * (r() - 0.5))
        .addScaledVector(v, 0.1 * (r() - 0.5) * rim[0].distanceTo(mid)),
      0,
      0,
    ),
    ids = rim.map((p) => {
      const d = p.clone().sub(mid),
        [x, y] = [d.dot(u), d.dot(v)];
      return put(p, x / far, y / far, 0.5);
    });
  for (let j = 0; j < rim.length; j++) into.tri(hub, ids[j], ids[(j + 1) % rim.length]);
};
