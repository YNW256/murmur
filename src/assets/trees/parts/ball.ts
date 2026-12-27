import * as T from "three";
import { blend, dice, ink, smooth, type Leafy, type V3 } from "../../../engine/kit/clay";
import type { Detail } from "../../../engine/things/types";

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z),
  UP = vec(0, 1, 0);
/** 挂在树上的一颗圆球：上半边亮，侧面点一小块高光。彩球顶上还有一个小金帽。跟着叶子一起晃 */
export const ball = (
  into: Leafy,
  o: {
    at: T.Vector3;
    size: number;
    colour: string;
    /** 腰上一道浅色的圈 */ belt?: string;
    /** 顶上有个小金帽 */ cap?: boolean;
    /** 高光朝哪 */ shine: T.Vector3;
    detail: Detail;
    hub: T.Vector3;
    sway: number;
    seed: number;
  },
) => {
  const [around, rows] = [
      [10, 6],
      [8, 4],
      [5, 3],
    ][o.detail],
    luck = dice(o.seed)(),
    c = ink(o.colour),
    pale = blend(c, ink("#fff1dc"), 0.32),
    deep = blend(c, ink("#5d3b52"), 0.32),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    belt = o.belt && o.detail < 2 ? ink(o.belt) : undefined,
    put = (n: T.Vector3, R: number, y: number, colour: T.Color) =>
      into.put(
        {
          p: [o.at.x + n.x * R, o.at.y + y, o.at.z + n.z * R],
          n: o.detail === 2 ? [n.x * 0.7, n.y * 0.7 + 0.4, n.z * 0.7] : [n.x, n.y, n.z],
          ink: colour,
        },
        hub,
        o.sway,
        0,
        luck,
      ),
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const a = (i / rows) * Math.PI;
    ids.push(
      Array.from({ length: around }, (_, j) => {
        const b = ((j + (i % 2) * 0.5) / around) * Math.PI * 2,
          n = vec(Math.cos(b) * Math.sin(a), Math.cos(a), Math.sin(b) * Math.sin(a)),
          body = blend(blend(c, pale, smooth(-0.1, 1, n.y)), deep, smooth(0.15, -0.95, n.y) * 0.8);
        if (belt && Math.abs(i - rows / 2) < 0.6) body.lerp(belt, 0.85);
        return put(
          n,
          o.size,
          n.y * o.size,
          blend(body, ink("#fff8ea"), smooth(0.8, 0.98, n.dot(o.shine)) * (o.cap ? 0.36 : 0.16)),
        );
      }),
    );
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around,
        [a, b] = [ids[i], ids[i + 1]];
      /* 上下两圈错开半格 */
      if (i % 2) {
        into.tri(a[j], a[k], b[k]);
        into.tri(a[j], b[k], b[j]);
      } else {
        into.tri(a[j], a[k], b[j]);
        into.tri(a[k], b[k], b[j]);
      }
    }
  if (o.detail === 2 || !o.cap) return;
  const gold = ink("#dfb469"),
    bright = ink("#f5dba0"),
    ring = (R: number, y: number, colour: T.Color) =>
      Array.from({ length: 6 }, (_, j) =>
        put(vec(Math.cos((j / 6) * 6.2832), 0.5, Math.sin((j / 6) * 6.2832)), o.size * R, o.size * y, colour),
      ),
    a = ring(0.3, 0.92, gold),
    b = ring(0.26, 1.16, bright),
    top = put(UP, 0, o.size * 1.2, bright);
  for (let j = 0; j < 6; j++) {
    const k = (j + 1) % 6;
    into.tri(a[j], a[k], b[j]);
    into.tri(a[k], b[k], b[j]);
    into.tri(top, b[j], b[k]);
  }
};
