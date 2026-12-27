import * as T from "three";
import type { Detail } from "../things/types";
import { blend, calm, dice, ink, smooth, Solid } from "./clay";
import { Curve } from "./curve";

/**
 * 三股拧成的绳子。股和股之间的细缝、每一股上的深浅、毛丝都是着色器画的（material/things.ts 的 ropeSkin），
 * 这里只给出绕到哪、走了多远；凑近看的那一级，轮廓再跟着股一鼓一鼓。
 */
export const STRANDS = 3,
  /** 一股绕一整圈，走出去几个绳子那么粗 */ LAY = 3.6;
/** 背光的一侧；压着木头的地方那窄窄一圈暖暗 */
export const DEEP = "#8d6a56",
  TUCK = ink("#7d5842");
/** 半股走多远（几个粗细）。一圈六个点、每排走半股：点正好轮流落在股背上和缝里，最省 */
const HALF = LAY / STRANDS / 2;

export type RopeShape = {
  /** 经过哪几点；或者走到几成时在哪 */ path: T.Vector3[] | ((t: number) => T.Vector3);
  /** 半径，米 */ r: number;
  colour: T.ColorRepresentation;
  detail: Detail;
  seed?: number;
  /** 弯的地方至少分几节 */ rows?: number;
  /** 首尾相接 */ closed?: boolean;
  /** 有多敞亮 */ open?(p: T.Vector3): number;
};
class Way extends T.Curve<T.Vector3> {
  constructor(
    private readonly at: (t: number) => T.Vector3,
    private readonly closed = false,
  ) {
    super();
  }
  getPoint(t: number, to = new T.Vector3()) {
    return to.copy(this.at(this.closed ? (t + 1) % 1 : Math.min(1, Math.max(0, t))));
  }
  /* 首尾相接的，接头那里也要顺 */
  getTangent(t: number, to = new T.Vector3()) {
    return to
      .copy(this.getPoint(t + 0.001))
      .sub(this.getPoint(t - 0.001))
      .normalize();
  }
}
/** 最多鼓多少节，比多细还细就不鼓（米）：再长再细的绳子只靠画，不靠造 */
const MOST = 72,
  SLIM = 0.008;
export const rope = (o: RopeShape, into = new Solid()): Solid => {
  const list = Array.isArray(o.path) ? o.path : undefined,
    line = !Array.isArray(o.path)
      ? new Way(o.path, o.closed)
      : o.path.length > 2
        ? new Curve(o.path)
        : new T.LineCurve3(o.path[0], o.path[1]),
    base = ink(o.colour),
    deep = blend(base, ink(DEEP), 0.42),
    pale = blend(base, ink("#fff4de"), 0.3),
    seed = o.seed ?? 4,
    { r, detail } = o,
    bends = Math.max(1, o.rows ?? (list ? (list.length > 2 ? list.length * 3 : 1) : 12)),
    long = line.getLength(),
    /* 首尾相接的，走一圈正好是整数股 */
    halves = o.closed
      ? 2 * Math.max(3, Math.round(long / (2 * r * HALF * 2)))
      : Math.max(1, Math.round(long / (2 * r * HALF))),
    knobbly = !detail && r >= SLIM && halves <= MOST && halves >= bends * 0.6,
    rows = knobbly ? halves : detail === 2 ? Math.max(1, Math.ceil(bends / 2.4)) : bends,
    around = knobbly ? 6 : [6, 5, 3][detail],
    ids: number[][] = [];
  let side = new T.Vector3();
  const spots = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows,
      p = line.getPointAt(t),
      d = line.getTangentAt(t);
    /* 只有头一截挑个朝向，后面顺着上一截转过来：不然拐弯的地方会拧成一根麻花，中间掐细了 */
    if (i) side = side.clone().addScaledVector(d, -side.dot(d)).normalize();
    else
      side.crossVectors(d, Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).normalize();
    return { p, side, up: new T.Vector3().crossVectors(side, d) };
  });
  spots.forEach(({ p, side, up }, i) => {
    const far = (i / rows) * halves * HALF;
    ids.push(
      Array.from({ length: around + 1 }, (_, j) => {
        const a = (j / around) * Math.PI * 2,
          n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)),
          strand = STRANDS * (j / around + far / LAY),
          q = p.clone().addScaledVector(n, knobbly ? r * (1 - 0.13 * Math.cos(strand * Math.PI * 2)) : r),
          y = calm(n).y;
        return into.put(
          {
            p: [q.x, q.y, q.z],
            n: [n.x, n.y, n.z],
            ink: blend(blend(deep, base, smooth(-0.42, 0.05, y)), pale, smooth(0.05, 0.4, y) * 0.35),
            skin: [j / around, far],
            open: o.open?.(q),
            round: 1,
          },
          "rope",
          seed,
        );
      }),
    );
  });
  /* 斜着分成两个三角，折线顺着股走 */
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) into.quad(ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1], ids[i][j]);
  return into;
};

/**
 * 箍在圆木上的一圈绳：只造露在外面的大半圈。上下各压出一圈窄窄的暗，绳子才是勒在木头上的。
 * 绕着 y 轴，圆木半径 R
 */
export const hoop = (
  o: {
    R: number;
    r: number;
    colour: T.ColorRepresentation;
    seed: number;
    detail: Detail;
    /** 上下哪边压着木头 */ tuck?: [boolean, boolean];
  },
  into = new Solid(),
): Solid => {
  const { R, r, detail } = o,
    dc = dice(o.seed * 5 + 1),
    base = ink(o.colour),
    deep = blend(base, ink(DEEP), 0.42),
    pale = blend(base, ink("#fff4de"), 0.3),
    n = [16, 11, 7][detail],
    m = [5, 3, 2][detail],
    span = 2,
    mid = R + r * 0.5,
    many = Math.max(3, Math.round((Math.PI * 2 * mid) / ((2 * r * LAY) / STRANDS))),
    far = (many * LAY) / STRANDS,
    rows = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2,
        k = 1 + (dc.at(20 + (i % n)) - 0.5) * 0.1,
        [c, s] = [Math.cos(a), Math.sin(a)];
      return Array.from({ length: m + 1 }, (_, j) => {
        const b = (j / m - 0.5) * 2 * span,
          [x, y] = [mid + Math.cos(b) * r * k, Math.sin(b) * r * k];
        return into.put(
          {
            p: [c * x, y, s * x],
            n: [c * Math.cos(b), Math.sin(b), s * Math.cos(b)],
            ink: blend(
              blend(deep, base, smooth(-0.95, -0.1, Math.sin(b))),
              pale,
              smooth(0.1, 0.9, Math.sin(b)) * 0.4,
            ),
            skin: [b / 6.2832 + 0.5, (i / n) * far],
            round: 1,
          },
          "rope",
          o.seed,
        );
      });
    });
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) into.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
  /* 箍在细绳上的结，不用再压一圈暗 */
  if (detail || R < r * 2.4) return into;
  ([-1, 1] as const).forEach((q, e) => {
    if (o.tuck && !o.tuck[e]) return;
    const ring = [0, 1].map((out) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI * 2,
          y = q * r * (out ? 1 + 0.4 * dc.at(60 + e * 40 + (i % n)) : 0.6),
          x = R * (out ? 0.99 : 1.01);
        return into.put(
          {
            p: [Math.cos(a) * x, y, Math.sin(a) * x],
            n: [Math.cos(a), 0, Math.sin(a)],
            ink: TUCK,
            skin: [0, 0],
            round: 1,
            open: 0.8,
          },
          "plaster",
        );
      }),
    );
    for (let i = 0; i < n; i++)
      if (q > 0) into.quad(ring[0][i], ring[1][i], ring[1][i + 1], ring[0][i + 1]);
      else into.quad(ring[1][i], ring[0][i], ring[0][i + 1], ring[1][i + 1]);
  });
  return into;
};
