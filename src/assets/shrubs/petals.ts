import * as T from "three";
import { BLOOM, dice, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";

/**
 * 大花的花瓣。blade.ts 里的叶子是一片平的，兜成碗、卷成杯、翻下来的瓣用它拼不出来，
 * 所以这里的瓣都绕着花的轴算：给一条从花心到瓣尖的侧面轮廓，再说每一处多宽。
 */
const UP = new T.Vector3(0, 1, 0);
/** 跟着谁晃、受光朝哪 */
type Hang = { hub: T.Vector3; sway?: number; luck?: number };

export type Ring = Hang & {
  at: T.Vector3;
  /** 花朝哪 */ dir: T.Vector3;
  turn: number;
  count: number;
  /** 侧面轮廓：t 从瓣根到瓣尖，返回离轴多远、多高，米 */ side(t: number): [far: number, high: number];
  /** 半宽，米 */ wide(t: number): number;
  /** 瓣面跟着轴弯过去几成：1 包成杯子，0 是平的一片 */ wrap: number;
  /** 两边比中间高出来多少，占半宽几成 */ cup?: number;
  /** 瓣边一起一伏，米 */ wave?: number;
  /** t 沿长，s 横着 -1 到 1 */ ink(t: number, s: number, k: number): T.Color;
  rows: number;
  /** 横着分几格，2 或 4 */ cols: 2 | 4;
  /** 每片错落多少 */ loose?: number;
  /** 留几成自己的朝向，其余按整朵花受光 */ own?: number;
  /** 受光的朝向再往天上掰多少。脸朝旁边开的浅色花要多一点，不然背光时发灰 */ lift?: number;
  seed: number;
};
/** 一圈花瓣 */
export const petals = (into: Leafy, o: Ring) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    own = o.own ?? 0.35,
    loose = o.loose ?? 0.12;
  for (let k = 0; k < o.count; k++) {
    const a = o.turn + ((k + (r() - 0.5) * loose) / o.count) * Math.PI * 2,
      size = 1 + (r() - 0.5) * loose,
      phase = r() * 6.28,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      side = new T.Vector3(-out.z, 0, out.x),
      grid: T.Vector3[][] = [];
    for (let i = 0; i <= o.rows; i++) {
      const t = i / o.rows,
        [far, high] = o.side(t),
        w = o.wide(t) * size;
      grid.push(
        Array.from({ length: o.cols + 1 }, (_, j) => {
          const s = (j / o.cols) * 2 - 1,
            flat = out
              .clone()
              .multiplyScalar(far * size)
              .addScaledVector(side, s * w),
            /* 包着轴弯：横着走的路变成绕着走的角度 */
            b = a + (s * w) / Math.max(0.3 * w + 1e-4, far * size),
            bent = new T.Vector3(Math.cos(b), 0, Math.sin(b)).multiplyScalar(far * size);
          return flat
            .lerp(bent, o.wrap)
            .setY(
              high * size +
                s * s * w * (o.cup ?? 0) +
                (o.wave ?? 0) * Math.sin(s * 4.2 + phase + t * 2) * smooth(0.4, 1, t),
            );
        }),
      );
    }
    const ids = grid.map((row, i) =>
      row.map((p, j) => {
        const u = grid[Math.min(o.rows, i + 1)][j].clone().sub(grid[Math.max(0, i - 1)][j]),
          v = row[Math.min(o.cols, j + 1)].clone().sub(row[Math.max(0, j - 1)]),
          n = u.cross(v),
          puff = new T.Vector3(p.x, 0, p.z).multiplyScalar(6).setY(0.7);
        if (n.lengthSq() < 1e-14) n.copy(UP);
        n.normalize();
        /* 正反面都要亮：朝着花外面或者天的那一面算正面 */
        if (n.dot(puff) < 0) n.negate();
        n.lerp(puff.normalize(), 1 - own)
          .applyQuaternion(q)
          .add(new T.Vector3(0, o.lift ?? 0.25, 0))
          .normalize();
        const at = p.clone().applyQuaternion(q).add(o.at),
          t = i / o.rows;
        return into.put(
          { p: [at.x, at.y, at.z], n: [n.x, n.y, n.z], ink: o.ink(t, (j / o.cols) * 2 - 1, k), side: BLOOM },
          hub,
          o.sway ?? 1,
          t * 0.25,
          o.luck ?? 0,
        );
      }),
    );
    for (let i = 0; i < o.rows; i++)
      for (let j = 0; j < o.cols; j++) {
        into.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j]);
        into.tri(ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
      }
  }
};

/** 转出来的小东西：花苞、铃铛、莲蓬、花心。轮廓从底到头，绕着 dir 转一圈 */
export const spun = (
  into: Leafy,
  o: Hang & {
    at: T.Vector3;
    dir: T.Vector3;
    /** 离轴多远、多高，米 */ line: [far: number, high: number][];
    around: number;
    /** i 是第几圈，a 是角度 */ ink(i: number, a: number, up: number): T.Color;
    /** 每个点挂在自己身上：立在地上的秆子用，脚不会跟着梢头跑 */ soft?: boolean;
    /** 把某一圈推成花边：返回半径乘几倍、再抬高多少米 */ frill?(i: number, a: number): [number, number];
    own?: number;
  },
) => {
  const q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    n = o.around,
    pts = o.line.map(([far, high], i) =>
      Array.from({ length: n }, (_, j) => {
        const a = ((j + (i % 2) * 0.5) / n) * Math.PI * 2,
          [k, up] = o.frill?.(i, a) ?? [1, 0];
        return new T.Vector3(Math.cos(a) * far * k, high + up, Math.sin(a) * far * k);
      }),
    ),
    ids = pts.map((row, i) =>
      row.map((p, j) => {
        const [f0, h0] = o.line[Math.max(0, i - 1)],
          [f1, h1] = o.line[Math.min(o.line.length - 1, i + 1)],
          a = ((j + (i % 2) * 0.5) / n) * Math.PI * 2,
          m = new T.Vector3(Math.cos(a) * (h1 - h0), f0 - f1, Math.sin(a) * (h1 - h0));
        if (m.lengthSq() < 1e-12) m.copy(UP);
        m.normalize().applyQuaternion(q);
        const up = m.y;
        m.lerp(UP, 1 - (o.own ?? 0.4)).normalize();
        const at = p.clone().applyQuaternion(q).add(o.at);
        return into.put(
          { p: [at.x, at.y, at.z], n: [m.x, m.y, m.z], ink: o.ink(i, a, up) },
          o.soft ? [at.x, at.y, at.z] : hub,
          o.sway ?? 1,
          0,
          o.luck ?? 0,
        );
      }),
    );
  for (let i = 0; i + 1 < ids.length; i++)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n,
        [a, b] = [ids[i], ids[i + 1]],
        point0 = o.line[i][0] < 1e-5,
        point1 = o.line[i + 1][0] < 1e-5;
      /* 上下两圈错开半格，收成一点的那头只要一半的面 */
      if (i % 2) {
        if (!point0) into.tri(a[j], b[k], a[k]);
        if (!point1) into.tri(a[j], b[j], b[k]);
        else if (point0) continue;
      } else {
        if (!point0) into.tri(a[j], b[j], a[k]);
        if (!point1) into.tri(a[k], b[j], b[k]);
      }
    }
};
/** 蛋形的一颗，从 at 往 dir 长。用来做花苞和小圆果 */
export const egg = (long: number, fat: number, rows: number, low = 0.42): [number, number][] =>
  Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows,
      s = t < low ? 1 - (1 - t / low) ** 2 : 1 - ((t - low) / (1 - low)) ** 2;
    return [i && i < rows ? fat * Math.sqrt(Math.max(0, s)) : 0, long * t];
  });

/** 带棱的软管：仙人掌的柱和胳膊。沿着 path 走，头上收圆 */
export const tube = (
  into: Leafy,
  o: Hang & {
    path: T.Vector3[];
    radius(t: number): number;
    /** 几道棱、棱间凹进去几成 */ ribs: number;
    groove: number;
    /** 一道棱分几格 */ per: number;
    rows: number;
    /** t 沿长，ridge 是 1 在棱上、0 在沟里 */ ink(t: number, ridge: number, up: number): T.Color;
  },
) => {
  const curve = new Curve(o.path),
    /* 越靠头上切得越密，头才圆；弯线的朝向另外多取几份 */
    fine = o.rows * 3,
    stop = (i: number) => 1 - (1 - i / o.rows) ** 1.55,
    frames = curve.computeFrenetFrames(fine, false),
    around = o.ribs * o.per,
    ids: number[][] = [];
  /** 棱上的一点，插刺、开花时用 */
  const on = (t: number, a: number) => {
    const i = Math.min(fine, Math.max(0, Math.round(t * fine))),
      ridge = 0.5 + 0.5 * Math.cos(a * o.ribs),
      n = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(frames.binormals[i], Math.sin(a));
    return {
      p: curve.getPointAt(t).addScaledVector(n, o.radius(t) * (1 - o.groove * (1 - ridge))),
      n,
      ridge,
    };
  };
  for (let i = 0; i <= o.rows; i++) {
    const t = stop(i),
      d = frames.tangents[Math.round(t * fine)],
      slope =
        (o.radius(Math.max(0, t - 0.03)) - o.radius(Math.min(1, t + 0.03))) / (0.06 * curve.getLength());
    ids.push(
      Array.from({ length: around }, (_, j) => {
        const a = (j / around) * Math.PI * 2,
          { p, n, ridge } = on(t, a),
          /* 棱的两侧朝着两边 */
          lean = o.groove * o.ribs * 0.42 * Math.sin(a * o.ribs),
          m = n
            .clone()
            .addScaledVector(new T.Vector3().crossVectors(d, n), lean)
            .addScaledVector(d, slope)
            .normalize(),
          up = m.y;
        m.multiplyScalar(0.7).y += 0.45;
        m.normalize();
        return into.put(
          { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: o.ink(t, ridge, up) },
          [o.hub.x, o.hub.y, o.hub.z],
          o.sway ?? 0,
          0,
          o.luck ?? 0,
        );
      }),
    );
  }
  for (let i = 0; i < o.rows; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around;
      into.tri(ids[i][j], ids[i][k], ids[i + 1][j]);
      into.tri(ids[i][k], ids[i + 1][k], ids[i + 1][j]);
    }
  return on;
};
