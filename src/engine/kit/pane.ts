import * as T from "three";
import type { Leafy, Solid } from "./clay";

/** 一块布量成几乘几个点。和着色器里的 11 要一样，见 life/glsl-sway.ts */
export const WEAVE = 11;

/** 一块布的脾气 */
export type Cloth = {
  /** 碰一下凹多深，1 是帐篷那样绷着的帆布，2 是晾着的薄衣服 */ give?: number;
  /** 凹下去以后多快弹回来，一秒几个来回 */ hz?: number;
  /** 停得多快：0.08 荡很久，0.3 一两下就停 */ hush?: number;
  /** 大风里鼓起来多少米。没有就不鼓 */ belly?: number;
  /** 球碰上来，顶得住多少。绷紧的帐篷是 1，晾着的衣服 0.15（球一钻就过去了），0 是不挡球 */ firm?: number;
  /** 球搁得上去、拎得到上面去的 */ perch?: boolean;
  /** 小而轻的（晾着的衣服）：手一碰整件荡起来，不是凹一个坑 */ light?: boolean;
  /** 后面多远就有东西挡着（幕布后面那层布），米：最多凹这么深 */ deep?: number;
};
/** 一块布不动时的样子：11×11 个点在哪、朝哪、松不松。坐标是零件自己的，米 */
export class Pane {
  readonly at = new Float32Array(WEAVE * WEAVE * 3);
  readonly face = new Float32Array(WEAVE * WEAVE * 3);
  /** 0 是钉死的，1 是完全松着的 */ readonly free = new Float32Array(WEAVE * WEAVE);
  constructor(readonly how: Cloth) {}
  /** 整块搬到 m 的位置上 */
  moved(m: T.Matrix4) {
    const p = new Pane(this.how),
      v = new T.Vector3();
    p.free.set(this.free);
    for (let i = 0; i < this.at.length; i += 3) {
      v.fromArray(this.at, i).applyMatrix4(m).toArray(p.at, i);
      v.fromArray(this.face, i).transformDirection(m).toArray(p.face, i);
    }
    return p;
  }
}
/**
 * 把 into 里从 from 起的这些点缝成一块布，会凹、会鼓、会起波。
 * at(u, v) 是布面，u 横着 v 竖着，都是 0 到 1；free 是这一点松不松；where 说第 k 个点在布上哪里。
 * 返回一个函数：搁在布上的枕头、系在布上的绳子加进去以后叫它一声，就跟着布上那一点走。
 */
export const sew = (
  into: Solid | Leafy,
  from: number,
  o: Cloth & {
    at(u: number, v: number): T.Vector3;
    free(u: number, v: number): number;
    where(k: number, p: T.Vector3): [u: number, v: number];
    /** 从哪边看是正面：布往这边鼓。不写就按 u 往右、v 往上算 */ out?: T.Vector3;
  },
) => {
  const e = 0.02,
    clamp = (v: number) => Math.min(1, Math.max(0, v)),
    { seams } = into,
    pane = new Pane(o),
    /* 布面在这里往两边各走多少米，和朝外的方向 */
    feel = (u: number, v: number) => {
      const [u0, u1, v0, v1] = [clamp(u - e), clamp(u + e), clamp(v - e), clamp(v + e)],
        x = o
          .at(u1, v)
          .sub(o.at(u0, v))
          .divideScalar(u1 - u0),
        y = o
          .at(u, v1)
          .sub(o.at(u, v0))
          .divideScalar(v1 - v0),
        n = x.clone().cross(y);
      if (n.lengthSq() < 1e-12) n.copy(o.out ?? new T.Vector3(0, 0, 1));
      n.normalize();
      if (o.out && n.dot(o.out) < 0) n.negate();
      /* 整件荡的：每一点往同一边走。照各自的朝向走，衣服的褶子会把两个角甩成一把伞 */
      if (o.light && o.out) n.copy(o.out).normalize();
      return { x, y, n };
    };
  for (let j = 0; j < WEAVE; j++)
    for (let i = 0; i < WEAVE; i++) {
      const [u, v, k] = [i / (WEAVE - 1), j / (WEAVE - 1), j * WEAVE + i];
      o.at(u, v).toArray(pane.at, k * 3);
      feel(u, v).n.toArray(pane.face, k * 3);
      pane.free[k] = clamp(o.free(u, v));
    }
  seams.panes.push(pane);
  const p = new T.Vector3(),
    own = new T.Vector3(),
    id = seams.panes.length,
    ride = (since: number, where: (p: T.Vector3) => [u: number, v: number]) => {
      for (let k = since; k < into.pos.length / 3; k++) {
        const [u, v] = where(p.fromArray(into.pos, k * 3)).map(clamp),
          { n } = feel(u, v);
        seams.k.push(k);
        seams.data.push(id, u, v, clamp(o.free(u, v)), n.x, n.y, n.z, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    };
  for (let k = from; k < into.pos.length / 3; k++) {
    const w = o.where(k, p.fromArray(into.pos, k * 3)),
      [u, v] = [clamp(w[0]), clamp(w[1])],
      { x, y, n } = feel(u, v),
      /* 反面的点朝里，坡度要倒过来算 */
      side = own.fromArray(into.nor, k * 3).dot(n) < 0 ? -1 : 1,
      wide = Math.max(1e-6, x.lengthSq()),
      tall = Math.max(1e-6, y.lengthSq()),
      [ua, ub, va, vb] = [clamp(u - e), clamp(u + e), clamp(v - e), clamp(v + e)];
    seams.k.push(k);
    seams.data.push(
      id,
      u,
      v,
      clamp(o.free(u, v)),
      n.x,
      n.y,
      n.z,
      (side * x.x) / wide,
      (side * x.y) / wide,
      (side * x.z) / wide,
      (o.free(ub, v) - o.free(ua, v)) / (ub - ua),
      (side * y.x) / tall,
      (side * y.y) / tall,
      (side * y.z) / tall,
      (o.free(u, vb) - o.free(u, va)) / (vb - va),
    );
  }
  return ride;
};
/** 从 0 边和 1 边各离多远：钉住的边写上去，松着的不写。soft 是离边多远才松开，占整块布的几成 */
export const nailed =
  (edges: { left?: boolean; right?: boolean; low?: boolean; high?: boolean }, soft = 0.3) =>
  (u: number, v: number) => {
    const ease = (t: number) => {
      const k = Math.min(1, t / soft);
      return k * k * (3 - 2 * k);
    };
    return (
      (edges.left ? ease(u) : 1) *
      (edges.right ? ease(1 - u) : 1) *
      (edges.low ? ease(v) : 1) *
      (edges.high ? ease(1 - v) : 1)
    );
  };
