import * as T from "three";
import { blend, dice, ink, type Leafy, type V3 } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, eyeball, facing, type Blade } from "./blade";

export type BlossomInk = { petal: string; tip: string; eye: string; calyx: string };
/** 花瓣：窄窄的根，宽圆的头，和地上那些小花是同一种 */
const petalShape = (t: number) => Math.sin(Math.PI * Math.min(1, 0.02 + 0.98 * t)) ** 0.5 * (0.6 + 0.4 * t);
/** 一朵五瓣花：花瓣微微往里兜，中间一个扁扁的黄心，底下一截花托扎进叶子里 */
export const blossom = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    petals?: number;
    ink: BlossomInk;
    detail: Detail;
    /** 花托从哪长出来 */ root: T.Vector3;
    /** 跟着哪片叶子一起晃 */ hub: T.Vector3;
    sway?: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    n = o.petals ?? 5,
    far = o.detail === 2,
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    turn = r() * 6.28,
    tone = r.of(0.94, 1.05),
    base = blend(ink(o.ink.petal), ink(o.ink.eye), 0.1).multiplyScalar(tone),
    tip = blend(ink(o.ink.tip), ink("#fff9e9"), 0.1).multiplyScalar(tone),
    eye = ink(o.ink.eye),
    luck = r(),
    w = o.sway ?? 0.7,
    H: V3 = [o.hub.x, o.hub.y, o.hub.z],
    puff = o.dir
      .clone()
      .multiplyScalar(0.7)
      .add(new T.Vector3(0, 0.5, 0))
      .normalize(),
    put = (x: number, y: number, z: number, c: T.Color, bulge = 0.8) => {
      const d = new T.Vector3(x, y, z).applyQuaternion(q),
        m = new T.Vector3(x * bulge, 0.8, z * bulge).applyQuaternion(q).lerp(puff, 0.5).normalize();
      return into.put(
        {
          p: [o.at.x + d.x * o.size, o.at.y + d.y * o.size, o.at.z + d.z * o.size],
          n: [m.x, m.y, m.z],
          ink: c,
        },
        H,
        w,
        0,
        luck,
      );
    };
  if (far) {
    /* 远处：整朵就是一片带五个角的花，不分瓣，也就不会破。黄心单独垫高一小块 */
    const mid = put(0, 0.1, 0, base),
      ring = (k: number, wide: number, up: number, c: T.Color) => {
        const a = turn + (k / (n * 2)) * 6.283;
        return put(Math.cos(a) * wide, up, Math.sin(a) * wide, c);
      },
      count = n * 2,
      outer = Array.from({ length: count }, (_, k) => ring(k, k % 2 ? 0.78 : 1.02, 0.16, tip));
    for (let k = 0; k < count; k++) {
      const j = (k + 1) % count;
      into.tri(mid, outer[k], outer[j]);
    }
    const [a, b, c, d] = [0, 2.5, 5, 7.5].map((k) => ring(k, 0.27, 0.3, eye));
    into.tri(a, b, c);
    into.tri(a, c, d);
    return;
  }
  stalk(into, {
    path: [o.root, o.root.clone().lerp(o.at, 0.6), o.at],
    radius: (t) => o.size * (0.08 + 0.12 * t ** 2),
    low: o.ink.calyx,
    high: o.ink.calyx,
    rows: 2,
    around: o.detail ? 3 : 4,
    sway: w,
    luck,
    hub: o.hub,
  });
  const shape: Blade = {
    outline: petalShape,
    length: 1,
    half: 0.5,
    rise: 0.16,
    curl: 0.06,
    rows: o.detail ? 3 : 5,
    fold: 0.02,
  };
  for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * 6.283,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q);
    blade(
      into,
      shape,
      { root: base, tip },
      facing(
        o.at.clone().addScaledVector(out, o.size * 0.08),
        out,
        o.dir,
        o.size * (1 + Math.sin(k * 2.7) * 0.055),
      ),
      { hub: o.hub, puff, own: 0.3, sway: w, luck, bloom: true },
    );
  }
  eyeball(into, {
    at: o.at,
    dir: o.dir,
    size: o.size * 0.24,
    high: 0.62,
    colour: eye,
    round: o.detail ? 5 : 9,
    hub: o.hub,
    sway: w,
    luck,
  });
};

/** 脚边落的几片花瓣：平平地躺在土上，离身子有远有近 */
export const fallen = (
  into: Leafy,
  o: { count: number; radius: number; size: number; root: string; tip: string; seed: number },
) => {
  const r = dice(o.seed * 211 + 17),
    [root, tip] = [ink(o.root), ink(o.tip)],
    UP = new T.Vector3(0, 1, 0);
  for (let k = 0; k < o.count; k++) {
    const a = r() * 6.283,
      d = o.radius * r.of(0.92, 1.3),
      at = new T.Vector3(Math.cos(a) * d, 0.012 + k * 0.0004, Math.sin(a) * d),
      way = r() * 6.283,
      tone = r.of(0.95, 1.05);
    blade(
      into,
      { outline: petalShape, length: 1, half: 0.42, rise: 0.12, curl: -0.04, rows: 0 },
      { root: root.clone().multiplyScalar(tone), tip: tip.clone().multiplyScalar(tone) },
      facing(at, new T.Vector3(Math.cos(way), 0.08, Math.sin(way)), UP, o.size * r.of(0.8, 1.15)),
      { hub: at, puff: UP, own: 0.2, sway: 0, luck: r(), bloom: true },
    );
  }
};
