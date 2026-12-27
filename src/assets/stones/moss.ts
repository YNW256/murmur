import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Dice, type V3 } from "../../engine/kit/clay";
import type { Block } from "../../engine/kit/stone";

/** 从里面一点往外看，石头表面在哪 */
export const surfaceOf = (b: Block, heart: T.Vector3) => {
  const planes = b.faces.map((f) => ({ n: f.n, d: b.points[f.ring[0]].clone().sub(heart).dot(f.n) }));
  return (dir: T.Vector3) => {
    let far = Infinity;
    for (const { n, d } of planes) {
      const k = n.dot(dir);
      if (k > 1e-5) far = Math.min(far, d / k);
    }
    return heart.clone().addScaledVector(dir, far);
  };
};
/** 站在石头顶上 (x, z) 这一点，有多高 */
export const topAt = (b: Block, x: number, z: number) =>
  b.faces.reduce((y, { n, ring }) => {
    if (n.y < 0.05) return y;
    const p = b.points[ring[0]];
    return Math.min(y, (n.dot(p) - n.x * x - n.z * z) / n.y);
  }, Infinity);

export type MossShape = {
  /** 盖住多少，0 到 1 */ cover: number;
  /** 往下淌得多长 */ drip: number;
  /** 圆齿多大，1 是平常 */ scallop: number;
  /** 多厚，米 */ thick: number;
  /** 旁边零星几小片 */ specks: number;
  /** 最高长到哪、最低长到哪都按它算 */ height: number;
  /** 从石头里的哪一点往外铺。不写就在正中偏下；拱门中间是空的，得写在拱顶里 */ heart?: V3;
  seed: number;
  detail: number;
};
/**
 * 苔的边：沿着一条弯弯的线（edge：每个方向上走多远）摆一串大大小小的圆，外轮廓就是这串圆的外沿。
 * tooth 是圆有多大，单位和 edge 一样。返回每个方向上真正的边在哪
 */
export const scallops = (r: Dice, edge: (a: number) => number, tooth: number) => {
  const beads: { x: number; y: number; r: number }[] = [];
  for (let a = 0; a < 6.283;) {
    const far = edge(a),
      size = tooth * r.of(0.55, 1.35),
      out = far + size * r.of(-0.5, 0.4);
    beads.push({ x: Math.cos(a) * out, y: Math.sin(a) * out, r: size });
    a += (size * 1.5) / Math.max(far, size);
  }
  return (a: number) => {
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    let far = edge(a) * 0.9;
    for (const q of beads) {
      const along = q.x * cx + q.y * cy,
        off = q.r ** 2 - (q.x ** 2 + q.y ** 2 - along ** 2);
      if (along > 0 && off > 0) far = Math.max(far, along + Math.sqrt(off));
    }
    return far;
  };
};
export type MossInk = { light: string; main: string; deep: string };
/**
 * 一层薄薄的苔：贴着石头表面铺开的一张皮，外缘是一圈大大小小的圆齿。
 * 做法是在石头上画一条弯弯的边，沿着边摆一串小圆，外轮廓就是这串圆的外沿；
 * 边上鼓起来再落回石头，所以有厚度，有自己的影子。
 */
export const moss = (b: Block, s: MossShape, c: MossInk, into = new Solid()): Solid => {
  const r = dice(s.seed * 17 + 9),
    /* 远处点少，石头的棱会从苔里戳出来，就铺厚一点 */
    thick = s.thick * [1, 1.15, 2.2][s.detail],
    heart = new T.Vector3(...(s.heart ?? [0, s.height * 0.38, 0])),
    on = surfaceOf(b, heart),
    light = ink(c.light),
    main = ink(c.main),
    deep = ink(c.deep),
    unit = on(new T.Vector3(0, 1, 0)).distanceTo(heart),
    patch = (axis: T.Vector3, edge: (a: number) => number, tooth: number, small: boolean) => {
      const u = new T.Vector3().crossVectors(axis, new T.Vector3(0.31, 0.1, 0.95)).normalize(),
        v = new T.Vector3().crossVectors(axis, u),
        dir = (a: number, far: number) =>
          axis
            .clone()
            .multiplyScalar(Math.cos(far))
            .addScaledVector(u, Math.sin(far) * Math.cos(a))
            .addScaledVector(v, Math.sin(far) * Math.sin(a)),
        out = scallops(r, edge, tooth),
        n = [small ? 12 : 120, small ? 9 : 64, small ? 6 : 32][s.detail],
        rim = Array.from({ length: n }, (_, i) => out((i / n) * 6.2832)),
        lip = thick / unit,
        /* 从外往里一圈圈：先贴着石头，再鼓起来，里面平平地铺着。里面的几圈点少一半 */
        rows: { k: number; back: number; up: number; every: number }[] = [
          { k: 1, back: 0, up: -0.2, every: 1 },
          { k: 1, back: lip * 0.5, up: 1, every: 1 },
          ...(small
            ? [0.45]
            : s.detail === 2
              ? [0.72, 0.4]
              : s.cover > 0.5
                ? [0.88, 0.74, 0.58, 0.4, 0.2]
                : [0.82, 0.56, 0.28]
          ).map((k) => ({
            k,
            back: 0,
            up: 1.15,
            every: small ? 1 : 2,
          })),
        ],
        pos = rows.map((q) =>
          Array.from({ length: n / q.every }, (_, i) => {
            const far = rim[i * q.every],
              d = dir(((i * q.every) / n) * 6.2832, Math.max(far * 0.12, far * q.k - q.back));
            return on(d).addScaledVector(d, thick * q.up);
          }),
        ),
        top = on(axis).addScaledVector(axis, thick * 1.15),
        put = (p: T.Vector3, row: number) => {
          /* 苔是软的，明暗跟着整块石头走，不跟着石头的小面走，也不发亮 */
          const q = p.clone().sub(heart).normalize(),
            high = smooth(s.height * 0.2, s.height * 0.95, p.y),
            mottle =
              Math.sin(p.x * 38 + p.z * 21 + s.seed) * Math.sin(p.z * 34 - p.y * 27) * 0.16 +
              Math.sin(p.x * 11 - p.z * 9) * 0.1,
            colour = row
              ? blend(blend(deep, main, 0.4 + high * 0.75 + mottle), light, (high - 0.35) * 0.75 + mottle)
              : blend(deep, main, 0.12);
          q.y += 0.85;
          q.normalize();
          return into.put(
            {
              p: [p.x, p.y, p.z],
              n: [q.x, q.y, q.z],
              ink: colour,
              skin: [p.x + p.y * 0.5, p.z + p.y * 0.5],
              open: row ? 1 : 0.75,
            },
            "moss",
            3,
          );
        },
        ids = pos.map((l, j) => l.map((p) => put(p, j))),
        mid = put(top, 9),
        tri = (a: number, d: number, e: number) => into.tri(a, d, e);
      for (let j = 0; j + 1 < rows.length; j++) {
        const [a, c] = [ids[j], ids[j + 1]],
          m = a.length;
        for (let i = 0; i < c.length; i++) {
          const i1 = (i + 1) % c.length;
          if (m === c.length) into.quad(a[i], a[i1], c[i1], c[i]);
          else {
            tri(a[i * 2], a[i * 2 + 1], c[i]);
            tri(a[i * 2 + 1], c[i1], c[i]);
            tri(a[i * 2 + 1], a[(i * 2 + 2) % m], c[i1]);
          }
        }
      }
      const last = ids[rows.length - 1];
      last.forEach((a, i) => tri(a, last[(i + 1) % last.length], mid));
      return { rim, dir };
    };
  const waves = (deep: number) => {
      const w = [r() * 6.28, r() * 6.28, r() * 6.28];
      return (a: number) =>
        1 +
        deep * (0.5 * Math.sin(a * 2 + w[0]) + 0.35 * Math.sin(a * 3 + w[1]) + 0.3 * Math.sin(a * 5 + w[2]));
    },
    drips = Array.from({ length: 5 }, (_, i) => ({
      a: i * 1.256 + r() * 0.9,
      far: r.of(0.05, 0.8) * s.drip,
      wide: r.of(0.16, 0.36),
    })),
    base = 0.3 + s.cover * 0.95,
    axis = new T.Vector3(r.of(-0.4, 0.4), 1, r.of(-0.4, 0.4)).normalize(),
    ripple = waves(0.42),
    cap = patch(
      axis,
      (a) => {
        let far = base * ripple(a);
        for (const d of drips) {
          const off = Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a));
          far += d.far * Math.exp(-((off / d.wide) ** 2));
        }
        return Math.min(1.7, Math.max(0.12, far));
      },
      0.068 * s.scallop,
      false,
    ),
    beside = (gap: number, size: number, k: number) => {
      const i = Math.floor(k * cap.rim.length) % cap.rim.length,
        far = cap.rim[i] + size + gap;
      if (far > 1.65) return;
      const wavy = waves(0.5);
      patch(
        cap.dir((i / cap.rim.length) * 6.2832, far),
        (q) => size * wavy(q),
        Math.min(size * 0.6, 0.06 * s.scallop),
        size < 0.16,
      );
    };
  /* 旁边另起一片大的，再零星几点。远处只留大的 */
  if (s.specks) beside(0.12, 0.2 + s.cover * 0.3, r());
  for (let i = 0; i < s.specks && s.detail < 2; i++)
    beside(r.of(0.03, 0.26), r.of(0.022, 0.075) * (0.6 + s.scallop * 0.4), r());
  return into;
};
