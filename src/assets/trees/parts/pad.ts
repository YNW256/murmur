import * as T from "three";
import { dice } from "../../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../../engine/kit/leaves";
import type { Crown, LeafForm } from "./crown";

/** 松树的云片：造型松、高脚松、雪松都用它 */
/** 松针一簇簇画成短胖的圆瓣，一片压一片，像云的边 */
export const TUFT: LeafForm = {
  outline: OUTLINES.fan,
  half: 0.4,
  rise: -0.16,
  curl: 0.14,
  cup: 0.1,
  ragged: 0.03,
  fade: 0.5,
  grain: 3,
  round: true,
};
export const PINE: LeafInk = { light: "#aed189", main: "#74af74", deep: "#4a8867" };
const UP = new T.Vector3(0, 1, 0);
/** 一片云里的一个小鼓包：椭圆的，长短两个半径，朝哪 */
type Lump = { at: T.Vector3; long: number; wide: number; tall: number; yaw: number };
/** p 在这个鼓包里多深：1 正好在表面 */
const deep = (p: T.Vector3, o: Lump) => {
  const x = p.x - o.at.x,
    z = p.z - o.at.z,
    c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return Math.hypot((x * c + z * s) / o.long, (p.y - o.at.y) / o.tall, (z * c - x * s) / o.wide);
};
/**
 * 一片云：扁扁的，顺着枝条的方向长一点，由三个高低大小不同的鼓包拼成，最高的地方不在正中。
 * 圆瓣从边上往顶上一片压一片，大大小小、歪歪斜斜；边沿有的垂得低、有的翘着，不是一把撑开的伞
 */
export const pad = (
  c: Crown,
  o: {
    at: T.Vector3;
    /** 枝条往哪伸 */ out: T.Vector3;
    R: number;
    tall: number;
    leaf: number;
    lit: number;
    seed: number;
    /** 顺着枝条拉长多少倍，1.12 是平常 */ stretch?: number;
  },
) => {
  const r = dice(o.seed * 5 + 9),
    far = c.detail === 2,
    yaw = Math.atan2(o.out.z, o.out.x) + r.of(-0.5, 0.5),
    side = new T.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)),
    way = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
    /* 最大的一个偏在一头，另外两个补在别处 */
    lean = r() < 0.5 ? 1 : -1,
    lumps: Lump[] = [
      { k: 0.8, x: 0.17 * lean, z: r.of(-0.08, 0.08), y: 1 },
      { k: r.of(0.6, 0.68), x: -0.44 * lean, z: r.of(0.02, 0.18), y: r.of(0.7, 0.84) },
      { k: r.of(0.5, 0.6), x: r.of(-0.1, 0.2) * lean, z: -r.of(0.3, 0.4), y: r.of(0.62, 0.76) },
    ].map((q) => ({
      at: o.at
        .clone()
        .addScaledVector(way, q.x * o.R)
        .addScaledVector(side, q.z * o.R)
        .add(new T.Vector3(0, r.of(-0.05, 0.05) * o.tall, 0)),
      long: q.k * o.R * (o.stretch ?? 1.12),
      wide: q.k * o.R * r.of(0.84, 0.94),
      tall: q.y * o.tall,
      yaw: yaw + r.of(-0.4, 0.4),
    })),
    lid = c.lid(o.at.clone().addScaledVector(UP, o.tall * 0.4), UP, o.R);
  lumps.forEach((m, n) => {
    c.pith(m.at, Math.min(m.long, m.wide) * 0.86, m.tall * 0.84, o.seed * 3 + n, 0.12);
    const turn = r() * 6.28,
      cs = Math.cos(m.yaw),
      sn = Math.sin(m.yaw),
      /** 鼓包表面上的一点：lat 是从边沿往顶上走了多少（弧度） */
      on = (lat: number, a: number, k = 1) => {
        const x = Math.cos(a) * Math.cos(lat) * m.long * k,
          z = Math.sin(a) * Math.cos(lat) * m.wide * k;
        return new T.Vector3(
          m.at.x + x * cs - z * sn,
          m.at.y + Math.sin(lat) * m.tall * k,
          m.at.z + x * sn + z * cs,
        );
      },
      mean = (m.long + m.wide) / 2,
      rings = Math.max(2, Math.round((mean * 1.5) / (o.leaf * (far ? 0.9 : 0.6))));
    for (let q = 0; q < rings; q++) {
      const t = q / (rings - 1),
        lat = -0.16 + 1.36 * t ** 0.94,
        round = 2 * Math.PI * mean * Math.cos(lat),
        many = Math.max(4, Math.round(round / (o.leaf * (far ? 1.05 : 0.74))));
      for (let j = 0; j < many; j++) {
        const a = turn + ((j + (q % 2) * 0.5 + r.of(-0.2, 0.2)) / many) * 6.2832,
          /* 边沿一起一伏，再各自高低一点 */
          low =
            lat +
            (1 - t) * (0.16 * Math.sin(a * 2 + turn) + 0.1 * Math.sin(a * 5 - turn)) +
            r.of(-0.07, 0.07),
          size = o.leaf * r.of(0.78, 1.24) * (1 + 0.14 * (1 - t)),
          tip = on(low, a, r.of(1.0, 1.05)),
          root = on(Math.min(1.5, low + (size * 1.02) / (mean * 0.74)), a, 0.97),
          along = tip.clone().sub(root).normalize(),
          out = tip.clone().sub(m.at).setY(0).normalize(),
          norm = out
            .clone()
            .multiplyScalar(Math.cos(low) / mean)
            .setY(Math.max(0.2, Math.sin(low + 0.3)) / m.tall)
            .normalize();
        along.applyAxisAngle(norm, r.of(-0.24, 0.24)).normalize();
        if (lumps.some((q2) => q2 !== m && deep(root.clone().lerp(tip, 0.6), q2) < (q ? 0.9 : 0.62)))
          continue;
        c.add({
          form: TUFT,
          at: root,
          along,
          face: norm
            .addScaledVector(along, -norm.dot(along))
            .normalize()
            .applyAxisAngle(along, r.of(-0.24, 0.24)),
          length: size * (far ? 1.2 : 1),
          lit: o.lit + 0.4 + 0.5 * t * (0.7 + 0.3 * (m.tall / o.tall)) + r.of(-0.08, 0.08),
          puff: out
            .clone()
            .multiplyScalar(0.55 * (1 - t * 0.6))
            .setY(0.55 + 0.4 * t)
            .normalize(),
          hub: o.at,
          sway: 0.7,
          lid,
        });
      }
    }
  });
};
