import * as T from "three";
import { blend, dice, ink, smooth, type Leafy, type Solid } from "../../engine/kit/clay";
import { sew, type Cloth } from "../../engine/kit/pane";
import type { Detail } from "../../engine/things/types";
import { vec } from "./common";

/** 布的一格什么颜色：i、j 是第几格 */
export type Weave = (i: number, j: number) => T.Color;
/** 格子布：两个方向的条子叠出深、中、浅三种。和野餐布一个织法 */
export const plaid = (strong: string, ground: string): Weave => {
  const s = ink(strong),
    g = ink(ground),
    half = blend(g, s, 0.52);
  return (i, j) => ((i % 2 ? 0 : 1) + (j % 2 ? 0 : 1) === 2 ? s : i % 2 && j % 2 ? g : half);
};

/** 会动的布：脾气，加上哪里钉住、哪里松着 */
export type Loose = Cloth & {
  free(u: number, v: number): number;
  /** 每一小格再分几份，凹下去才圆。样子不变，只是多几个点。凑近看才要 */ fine?: [number, number];
};
/**
 * 帐篷、吊床、幕布。写了 loose 就会凹、会鼓，不写就是硬的。at(u, v) 给出布面上的点，u 横着、v 竖着，都是 0 到 1。
 * 一格一种颜色，边是利落的。从外面看，u 往右、v 往上
 */
export const drape = (
  into: Solid,
  at: (u: number, v: number) => T.Vector3,
  o: {
    nu: number;
    nv: number;
    /** 一格再分几份，弯的地方才圆 */ split?: number;
    colour: Weave;
    /** 里面也看得见。写 same 就是两面同一个花色，里面暗一点 */ lining?: T.Color | "same";
    /** 有多敞亮 */ open?(p: T.Vector3): number;
    seed?: number;
    loose?: Loose;
  },
) => {
  const k = o.split ?? 1,
    e = 0.012,
    from = into.pos.length / 3,
    spots: [number, number][] = [],
    [fu, fv] = o.loose?.fine ?? [1, 1],
    look = (u: number, v: number, back: boolean) => {
      const p = at(u, v),
        du = at(Math.min(1, u + e), v).sub(at(Math.max(0, u - e), v)),
        dv = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e))),
        n = du.cross(dv).normalize();
      if (back) n.negate();
      return { p, n, open: o.open?.(p) ?? 1, u, v };
    },
    put = ({ p, n, open, u, v }: ReturnType<typeof look>, c: T.Color) => {
      spots.push([u, v]);
      return into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, skin: [u, v], open },
        "plaster",
        o.seed ?? 3,
      );
    };
  for (const back of o.lining ? [false, true] : [false])
    for (let i = 0; i < o.nu; i++)
      for (let j = 0; j < o.nv; j++) {
        const c = !back
            ? o.colour(i, j)
            : o.lining === "same"
              ? o.colour(i, j).clone().multiplyScalar(0.86)
              : (o.lining as T.Color),
          wide = k * fu + 1,
          coarse = Array.from({ length: (k + 1) ** 2 }, (_, q) =>
            look((i + (q % (k + 1)) / k) / o.nu, (j + Math.floor(q / (k + 1)) / k) / o.nv, back),
          ),
          ids = Array.from({ length: wide * (k * fv + 1) }, (_, q) => {
            const [x, y] = [(q % wide) / fu, Math.floor(q / wide) / fv],
              [a, b] = [Math.min(k - 1, Math.floor(x)), Math.min(k - 1, Math.floor(y))];
            return put(between(coarse, b * (k + 1) + a, k + 1, x - a, y - b), c);
          });
        for (let a = 0; a < k * fu; a++)
          for (let b = 0; b < k * fv; b++) {
            const q = b * wide + a;
            if (back) into.quad(ids[q], ids[q + wide], ids[q + wide + 1], ids[q + 1]);
            else into.quad(ids[q], ids[q + 1], ids[q + wide + 1], ids[q + wide]);
          }
      }
  /* 返回的函数见 pane.ts：搁在布上的东西跟着布走 */
  return o.loose && sew(into, from, { ...o.loose, at, where: (n) => spots[n - from] });
};
/** 四个角中间的一点。沿着画出来的那两个三角形直直地分，所以分得再细，样子也和原来一样 */
const between = <V extends { p: T.Vector3; n: T.Vector3; open: number; u: number; v: number }>(
  l: V[],
  q: number,
  wide: number,
  s: number,
  t: number,
): V => {
  const [a, b, c, d] = [l[q], l[q + 1], l[q + wide + 1], l[q + wide]];
  if (!s && !t) return a;
  if (s === 1 && t === 1) return c;
  const [m, k, n] = s >= t ? [b, s - t, t] : [d, t - s, s],
    mix = (x: number, y: number, z: number) => x + (y - x) * k + (z - x) * n,
    vec3 = (x: T.Vector3, y: T.Vector3, z: T.Vector3) =>
      new T.Vector3(mix(x.x, y.x, z.x), mix(x.y, y.y, z.y), mix(x.z, y.z, z.z));
  return {
    ...a,
    p: vec3(a.p, m.p, c.p),
    n: vec3(a.n, m.n, c.n),
    open: mix(a.open, m.open, c.open),
    u: mix(a.u, m.u, c.u),
    v: mix(a.v, m.v, c.v),
  };
};

/**
 * 会飘的布：挂在绳上的。和叶子用同一种风：上沿不动，越往下摆得越大。
 * at(u, v)：v 从 0（挂着的上沿）到 1（下摆）
 */
export const flutter = (
  into: Leafy,
  at: (u: number, v: number) => T.Vector3,
  o: {
    nu: number;
    nv: number;
    colour(u: number, v: number): T.Color;
    sway: number;
    luck: number;
    face: T.Vector3;
    /** 碰到会凹、会荡。上沿本来就挂着，不用写哪里松 */ loose?: Cloth;
  },
) => {
  const ids: number[][] = [],
    e = 0.02,
    from = into.pos.length / 3;
  for (let j = 0; j <= o.nv; j++)
    ids.push(
      Array.from({ length: o.nu + 1 }, (_, i) => {
        const u = i / o.nu,
          v = j / o.nv,
          p = at(u, v),
          n = at(Math.min(1, u + e), v)
            .sub(at(Math.max(0, u - e), v))
            .cross(at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e))))
            .normalize();
        if (n.dot(o.face) < 0) n.negate();
        n.lerp(vec(0, 1, 0), 0.25).normalize();
        /* 簇心压在 0.28 米高：树冠漏光的圆洞只打高处的叶子，布的影子要是实的 */
        return into.put(
          { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: o.colour(u, v) },
          [p.x, 0.28, p.z],
          o.sway * v ** 1.6,
          /* 细碎的抖动只要一点点，不然布会一伸一缩 */ v * 0.35,
          /* 负的：告诉着色器这是布，雪不能糊满 */ -1 - o.luck,
        );
      }),
    );
  for (let j = 0; j < o.nv; j++)
    for (let i = 0; i < o.nu; i++) {
      into.tri(ids[j][i], ids[j + 1][i], ids[j][i + 1]);
      into.tri(ids[j][i + 1], ids[j + 1][i], ids[j + 1][i + 1]);
    }
  if (o.loose)
    sew(into, from, {
      ...o.loose,
      at,
      /* 像一块板子似的从绳上荡：越往下走得越多。中间不鼓包，不然自己给自己投一块影子，像沾了脏 */
      free: (_, v) => v,
      where: (k) => [((k - from) % (o.nu + 1)) / o.nu, Math.floor((k - from) / (o.nu + 1)) / o.nv],
      out: o.face,
    });
};

/** 稻草：一把粗粗的草秆从一点张开，头是钝的 */
export const straw = (
  into: Solid,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    long: number;
    /** 张多开 */ spread: number;
    /** 根部那一束多粗 */ girth: number;
    thick: number;
    count: number;
    colour?: string;
    seed: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed),
    base = ink(o.colour ?? "#e8bd68"),
    pale = blend(base, ink("#fff0bf"), 0.45),
    deep = blend(base, ink("#a9713f"), 0.45),
    y = o.dir.clone().normalize(),
    x = new T.Vector3().crossVectors(Math.abs(y.y) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0), y).normalize(),
    z = new T.Vector3().crossVectors(x, y),
    n = o.detail === 2 ? Math.ceil(o.count * 0.6) : o.count,
    around = o.detail ? 3 : 4;
  for (let k = 0; k < n; k++) {
    const a = k * 2.399963 + r() * 0.5,
      q = Math.sqrt((k + 0.5) / n),
      from = o.at
        .clone()
        .addScaledVector(x, Math.cos(a) * q * o.girth)
        .addScaledVector(z, Math.sin(a) * q * o.girth),
      way = y
        .clone()
        .addScaledVector(x, Math.cos(a) * q * o.spread)
        .addScaledVector(z, Math.sin(a) * q * o.spread)
        .normalize(),
      long = o.long * r.of(0.75, 1.1) * (1 - 0.18 * q),
      fat = (o.thick / 2) * r.of(0.85, 1.15) * (o.detail === 2 ? 1.35 : 1),
      sx = new T.Vector3().crossVectors(way, z).normalize(),
      sz = new T.Vector3().crossVectors(sx, way),
      tone = r.of(0.94, 1.06),
      rings = [
        [0, 0.9, 0.35],
        [0.55, 1.1, 0.05],
        [0.93, 0.9, 0],
        [1, 0.45, 0],
      ].map(([t, w, dark]) =>
        Array.from({ length: around + 1 }, (_, j) => {
          const b = (j / around) * Math.PI * 2 + 0.6,
            nn = sx.clone().multiplyScalar(Math.cos(b)).addScaledVector(sz, Math.sin(b)),
            p = from
              .clone()
              .addScaledVector(way, long * t - o.long * 0.12)
              .addScaledVector(nn, fat * w);
          return into.put(
            {
              p: [p.x, p.y, p.z],
              n: [nn.x, nn.y, nn.z],
              ink: blend(
                blend(base, deep, dark + smooth(0.2, -0.9, nn.y) * 0.35),
                pale,
                smooth(-0.1, 1, nn.y) * 0.7 + (t > 0.9 ? 0.2 : 0),
              ).multiplyScalar(tone),
              skin: [b * fat, t * long],
            },
            "plaster",
            o.seed + k,
          );
        }),
      );
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < around; j++)
        into.quad(rings[i][j + 1], rings[i][j], rings[i + 1][j], rings[i + 1][j + 1]);
    const last = rings[3];
    for (let j = 1; j + 1 < around; j++) into.tri(last[0], last[j + 1], last[j]);
  }
};
