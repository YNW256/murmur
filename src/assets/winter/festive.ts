import * as T from "three";
import { blend, dice, ink, smooth, type Solid, type Stuff } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { Detail } from "../../engine/things/types";

/* 过节的几样小零件：鼓鼓的星星、彩球、丝带、蝴蝶结 */

export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const UP = vec(0, 1, 0);

/** 圆角的五角星，一圈点。半径 1，尖朝上 */
const starRim = (deep: number, soft: number) => {
  let rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2,
      R = i % 2 ? deep : 1;
    return new T.Vector2(Math.cos(a) * R, Math.sin(a) * R);
  });
  /* 一遍遍把角切掉，尖就圆了 */
  for (let k = 0; k < soft; k++)
    rim = rim.flatMap((p, i) => {
      const q = rim[(i + 1) % rim.length];
      return [p.clone().lerp(q, 0.22), p.clone().lerp(q, 0.78)];
    });
  return rim;
};
/** 一颗鼓鼓的星星，两面一样，立在 m 的 xy 平面里 */
export const star = (
  into: Solid,
  m: T.Matrix4,
  o: { size: number; thick: number; colour: string; stuff?: Stuff; detail: Detail; seed: number },
) => {
  const rim = starRim(0.56, o.detail === 2 ? 1 : 2),
    n = rim.length,
    base = ink(o.colour),
    light = blend(base, ink("#fff4cf"), 0.5),
    deep = blend(base, ink("#b8743f"), 0.35),
    N3 = new T.Matrix3().getNormalMatrix(m),
    /* 从边到中间几圈：走到几成、鼓到几成、朝外几成 */
    rows: [number, number, number][] =
      o.detail === 2
        ? [[1, 0, 1]]
        : [
            [1, 0, 1],
            [0.88, 0.52, 0.75],
            [0.6, 0.86, 0.36],
          ],
    put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: T.Color) => {
      const p = vec(x * o.size, y * o.size, z * o.thick).applyMatrix4(m),
        q = vec(nx, ny, nz).applyMatrix3(N3).normalize();
      return into.put(
        { p: [p.x, p.y, p.z], n: [q.x, q.y, q.z], ink: c, skin: [x * o.size, y * o.size] },
        o.stuff ?? "plaster",
        o.seed,
      );
    };
  for (const side of [1, -1]) {
    const hub = put(0, 0, side, 0, 0.1, side, light);
    let last: number[] | undefined;
    for (const [k, up, out] of [...rows].reverse()) {
      const ring = rim.map((p) => {
        const L = p.length();
        return put(
          p.x * k,
          p.y * k,
          side * up,
          (p.x / L) * out,
          (p.y / L) * out,
          side * (1.05 - out * 0.7),
          /* 中间亮，边上深一点，上半边又比下半边亮 */
          blend(blend(light, base, smooth(0.2, 0.95, k)), deep, smooth(0.3, -1, p.y) * 0.5 * k),
        );
      });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          q = last ? [last[i], ring[i], ring[j], last[j]] : [hub, ring[i], ring[j]];
        if (side < 0) q.reverse();
        if (q.length === 3) into.tri(q[0], q[1], q[2]);
        else into.quad(q[0], q[1], q[2], q[3]);
      }
      last = ring;
    }
  }
};

/** 丝带的三个颜色：迎光的一面浅，里面深 */
const silk = (colour: string) => {
  const c = ink(colour);
  return {
    base: c,
    light: blend(c, ink("#fff3e2"), 0.3),
    deep: blend(c, ink("#6b3f56"), 0.3),
    edge: blend(c, ink("#fff6e8"), 0.45),
  };
};
/**
 * 一条有厚度的丝带，沿着 path 走，across 是带子横过来的方向。
 * 两个面、两道边都是真的，边上浅一道，从哪边看都不会变成一条线
 */
export const ribbon = (
  into: Solid,
  path: T.Vector3[],
  across: T.Vector3,
  o: {
    /** 多宽，t 是走到几成 */ wide(t: number): number;
    thick: number;
    colour: string;
    rows: number;
    seed: number;
    /** 尾巴剪成燕尾，凹进去几米 */ notch?: number;
    /** 绕成圈的：法线那一面在圈里，颜色深一点 */ loop?: boolean;
    m?: T.Matrix4;
  },
) => {
  const curve = new Curve(path),
    c = silk(o.colour),
    m = o.m ?? new T.Matrix4(),
    N3 = new T.Matrix3().getNormalMatrix(m),
    side = across.clone().normalize(),
    stops = Array.from({ length: o.rows + 1 }, (_, i) => {
      const t = i / o.rows,
        p = curve.getPoint(t),
        d = curve.getTangent(t),
        z = side.clone().addScaledVector(d, -side.dot(d)).normalize(),
        n = new T.Vector3().crossVectors(d, z).normalize();
      return { p, d, z, n, w: o.wide(t) / 2, t };
    }),
    put = (p: T.Vector3, n: T.Vector3, colour: T.Color, skin: [number, number], edge = 0) => {
      const q = p.applyMatrix4(m),
        N = n.applyMatrix3(N3).normalize();
      return into.put(
        {
          p: [q.x, q.y, q.z],
          n: [N.x, N.y, N.z],
          ink: colour,
          skin,
          edge,
        },
        "plaster",
        o.seed,
      );
    },
    at = (s: (typeof stops)[number], z: number, y: number) =>
      s.p
        .clone()
        .addScaledVector(s.z, z * s.w)
        .addScaledVector(s.n, (y * o.thick) / 2)
        .addScaledVector(s.d, o.notch && s.t === 1 && z === 0 ? -o.notch : 0);
  for (let i = 0; i < o.rows; i++) {
    const a = stops[i],
      b = stops[i + 1];
    for (const y of [1, -1]) {
      const inner = o.loop && y > 0,
        colour = (s: typeof a) =>
          inner
            ? blend(c.deep, c.base, smooth(-0.6, 1, s.n.y) * 0.7)
            : blend(c.base, c.light, smooth(-0.2, 1, s.n.y * y)),
        q = (s: typeof a, z: number) =>
          put(
            at(s, z, y),
            s.n
              .clone()
              .multiplyScalar(y)
              .addScaledVector(s.z, z * 0.3),
            colour(s),
            [z * s.w, s.t],
          ),
        /* 中间多一道，尾巴才剪得出燕尾 */
        A = [-1, 0, 1].map((z) => q(a, z)),
        B = [-1, 0, 1].map((z) => q(b, z));
      for (const k of [0, 1])
        if (y > 0) into.quad(A[k], B[k], B[k + 1], A[k + 1]);
        else into.quad(A[k], A[k + 1], B[k + 1], B[k]);
    }
    for (const z of [1, -1]) {
      const q = (s: typeof a, y: number) =>
          put(at(s, z, y), s.z.clone().multiplyScalar(z), c.edge, [0, 0], 1),
        ids = [q(a, 1), q(a, -1), q(b, -1), q(b, 1)];
      if (z > 0) ids.reverse();
      into.quad(ids[0], ids[1], ids[2], ids[3]);
    }
  }
};

/** 蝴蝶结：左右两个鼓起来的圈，中间一个结，下面两条尾巴。结在原点，y 朝上，尾巴搭在 xz 平面上 */
export const bow = (
  into: Solid,
  m: T.Matrix4,
  o: {
    size: number;
    colour: string;
    detail: Detail;
    seed: number;
    /** 挂着的：尾巴直直垂下去，不是搭在面上 */ hang?: boolean;
  },
) => {
  const r = dice(o.seed),
    S = o.size,
    c = silk(o.colour),
    rows = [9, 6, 3][o.detail];

  for (const s of [1, -1]) {
    const k = r.of(0.94, 1.06),
      lift = r.of(-0.04, 0.05),
      loop = [
        [0.02, 0.1],
        [0.3, 0.44 + lift],
        [0.72, 0.62 + lift],
        [1.0, 0.42 + lift],
        [0.86, 0.12 + lift * 0.5],
        [0.4, 0.05],
        [0.02, 0.06],
      ].map(([x, y]) => vec(s * x * S * k, y * S, 0));
    ribbon(into, s > 0 ? loop : loop.reverse(), vec(0, 0, 1).applyAxisAngle(UP, s * r.of(-0.12, 0.12)), {
      wide: (t) => S * (0.26 + 0.3 * Math.sin(Math.PI * t) ** 0.8),
      thick: S * 0.05,
      colour: o.colour,
      rows,
      seed: o.seed,
      loop: true,
      m,
    });
    if (o.detail === 2) continue;
    /* 尾巴往前撇，或者垂下去 */
    const tail = (
      o.hang
        ? [
            [0.03, 0.04, 0.12],
            [0.2, -0.16, 0.2],
            [0.36, -0.52, 0.2],
            [0.46, -0.9, 0.14],
          ]
        : [
            [0.04, 0.08, 0.06],
            [0.26, 0.09, 0.32],
            [0.5, 0.04, 0.62],
            [0.66, 0.02, 0.92],
          ]
    ).map(([x, y, z]) => vec(s * x * S, y * S, z * S));
    ribbon(into, tail, o.hang ? vec(1, s * 0.45, 0) : vec(1, 0, -s * 0.6), {
      wide: (t) => S * (0.22 + 0.14 * t),
      thick: S * 0.04,
      colour: o.colour,
      rows: o.detail ? 2 : 4,
      seed: o.seed + 1,
      notch: S * 0.13,
      m,
    });
  }
  if (o.detail === 2) return;
  /* 中间的结：一颗压扁的小圆枕头 */
  const [around, rings] = o.detail ? [6, 3] : [8, 5],
    N3 = new T.Matrix3().getNormalMatrix(m),
    ids: number[][] = [];
  for (let i = 0; i <= rings; i++) {
    const a = (i / rings) * Math.PI;
    ids.push(
      Array.from({ length: around + 1 }, (_, j) => {
        const b = (j / around) * Math.PI * 2,
          n = vec(Math.cos(b) * Math.sin(a), Math.cos(a), Math.sin(b) * Math.sin(a)),
          p = vec(n.x * S * 0.17, S * (0.12 + n.y * 0.16), n.z * S * 0.21).applyMatrix4(m),
          N = n.clone().applyMatrix3(N3).normalize();
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [N.x, N.y, N.z],
            ink: blend(blend(c.base, c.light, smooth(0, 1, n.y)), c.deep, smooth(0, -0.9, n.y) * 0.7),
            skin: [b * 0.02, a * 0.02],
          },
          "plaster",
          o.seed,
        );
      }),
    );
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < around; j++) into.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
};
