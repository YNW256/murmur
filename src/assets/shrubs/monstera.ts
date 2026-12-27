import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora } from "./bed";
import { stalk } from "./arrange";
import { facing, toneOf } from "./blade";
import { GREENS, inkKnobs, inkOf } from "./common";

/** 整片叶子的外沿：心形，肩膀比叶柄还靠后一点。t 沿长 0 到 1，返回半宽 */
const heart = (t: number) =>
  t < 0.24 ? 0.62 + 0.38 * smooth(-0.1, 0.24, t) : Math.sqrt(Math.max(0, 1 - ((t - 0.24) / 0.78) ** 2.3));
/**
 * 一片龟背竹叶：中间一条实的，两边各伸出几根宽宽的手指，手指和手指之间是一道深口子。
 * cut 是口子多深：0 是整片的嫩叶，1 一直切到中筋旁边
 */
const split = (
  into: Leafy,
  o: {
    m: T.Matrix4;
    fingers: number;
    cut: number;
    half: number;
    ink: LeafInk;
    lit: number;
    droop: number;
    hub: T.Vector3;
    puff: T.Vector3;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    tone = toneOf(o.ink, o.lit, r, 0.06),
    rib = blend(dye(o.ink.light), dye("#f4f3c2"), 0.3),
    N3 = new T.Matrix3().getNormalMatrix(o.m),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    p = new T.Vector3(),
    n = new T.Vector3(),
    /* x 沿中筋，z 往两边。叶面中间拱、边上垂 */
    put = (x: number, z: number, c: T.Color, across: number) => {
      const y = 0.1 * Math.sin(Math.PI * Math.min(1, x + 0.1)) - o.droop * x * x - z * z * 0.42 + 0.03;
      p.set(x, y, z).applyMatrix4(o.m);
      n.set(o.droop * 1.6 * x - 0.1, 1, z * 0.8)
        .normalize()
        .applyMatrix3(N3)
        .normalize();
      if (n.dot(o.puff) < 0) n.negate();
      n.lerp(o.puff, 0.85).normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, side: across }, hub, 1, x, o.luck);
    },
    shade = (x: number, w: number) => blend(tone.root, tone.tip, Math.min(1, 0.2 + 0.6 * x + 0.35 * w)),
    F = o.detail === 2 ? 3 : o.fingers,
    /* 实的那一条有多宽：口子切得越深，它越窄 */ inner = 0.62 - 0.3 * o.cut,
    w = (x: number) => o.half * heart(Math.min(1, Math.max(0, x)));
  for (const s of [-1, 1]) {
    let mid = put(0.03, 0, blend(shade(0, 0), rib, 0.4), 0);
    for (let k = 0; k < F; k++) {
      const last = k === F - 1,
        x0 = k / F,
        x1 = (k + 1) / F,
        /* 口子像水滴：里头宽，到叶边几乎合上，整片的外沿才还是一颗心 */
        /* 叶尖那一片连着的，口子浅 */
        wideIn = o.detail === 2 ? 0 : (0.3 * o.cut * (last ? 0.4 : 1)) / F,
        wideOut = (o.detail === 2 ? 0.1 : 0.16 * o.cut) / F,
        /* 裂片斜斜地朝前伸 */
        slant = 0.09 + 0.05 * x0,
        ia = x0 + (k ? wideIn * 0.5 : -0.02),
        ib = last ? 0.93 : x1 - wideIn * 0.5,
        oa = x0 + (k ? wideOut * 0.5 : -0.1),
        ob = last ? 0.985 : x1 - wideOut * 0.5,
        reach = r.of(0.96, 1.04),
        next = put(last ? 1 : x1, 0, blend(shade(x1, 0), rib, 0.25), 0),
        i0 = put(ia + slant * inner, s * w(ia) * inner, shade(ia, inner), 0.4),
        i1 = last ? next : put(ib + slant * inner, s * w(ib) * inner, shade(ib, inner), 0.4),
        out = (x: number, k2: number) =>
          put(Math.min(1, x + slant * k2), s * w(x + slant * 0.4) * k2 * reach, shade(x, k2), 1);
      into.tri(mid, i0, next);
      if (!last) into.tri(i0, i1, next);
      /* 裂片的头是圆的：外沿上走几个点 */
      const steps = [4, 2, 1][o.detail],
        rim = Array.from({ length: steps + 1 }, (_, j) => {
          const u = j / steps,
            edge = Math.sin(Math.PI * (0.12 + 0.76 * u));
          return out(oa + (ob - oa) * u, last ? 1 : 0.86 + 0.14 * edge);
        });
      into.tri(i0, rim[0], i1);
      for (let j = 0; j < steps; j++) into.tri(rim[j], rim[j + 1], i1);
      mid = next;
    }
  }
};

/** 龟背竹：几片大心形叶，两边深深裂开成手指，长柄从一处往四面撑开，嫩叶是整片的 */
export const monstera = flora({
  id: "monstera",
  name: "龟背竹",
  span: 0.42,
  staging: {
    clime: "hot",
    as: ["near", "far"],
    mood: ["garden", "camp", "town", "coast"],
    wide: 0.42,
    most: 3,
  },
  habit: {
    give: 1.4,
    hz: 1.9,
    hush: 0.11,
    rustle: 0.7,
    soft: true,
    stem: { most: 0.42, arc: 0.8, head: 0.1 },
  },
  foot: 0.12,
  knobs: [
    slider("leaves", "几片叶子", 3, 18, 10, { step: 1, d: 0, roam: [7, 14] }),
    slider("high", "多高", 0.24, 0.95, 0.52, { step: 0.02, u: "米", roam: [0.38, 0.7] }),
    slider("wide", "张得多开", 0.1, 0.6, 0.32, { step: 0.02, u: "米", roam: [0.24, 0.42] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.82, 1.28] }),
    slider("plump", "叶子多宽", 0.6, 1.4, 1, { u: "倍", roam: [0.84, 1.16] }),
    slider("cut", "裂口多深", 0, 1, 0.8, { roam: [0.6, 1] }),
    slider("fingers", "一边几个裂片", 3, 7, 5, { step: 1, d: 0, roam: [4, 6] }),
    slider("droop", "叶尖往下垂", 0, 0.8, 0.26, { roam: [0.1, 0.5] }),
    ...inkKnobs({ deep: "#2f7a5a", main: "#5aa364", light: "#a3d07c" }, [
      GREENS.dark,
      GREENS.fresh,
      GREENS.cool,
      /* 斑叶的，发白 */ { deep: "#5d9a74", main: "#9cc593", light: "#e6edc4" },
    ]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 239 + 79),
      ink = inkOf(v),
      turn = r() * 6.28,
      n = num(v, "leaves"),
      H = num(v, "high"),
      W = num(v, "wide");
    for (let k = 0; k < n; k++) {
      const r = dice(i * 239 + k * 17 + 500),
        q = Math.sqrt((k + 0.25) / n),
        a = turn + k * 2.39996 + r.of(-0.25, 0.25),
        out = flat(a),
        young = k === 0,
        size = 0.25 * num(v, "leaf") * (young ? 0.62 : r.of(0.86, 1.1)) * (0.86 + 0.2 * q),
        at = out
          .clone()
          .multiplyScalar(W * q)
          .setY(H * (1 - 0.62 * q ** 1.5) * r.of(0.92, 1.08)),
        up = 0.5 - 0.62 * q + r.of(-0.12, 0.12),
        along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
        face = out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)),
        luck = r();
      stalk(l.leafy, {
        path: [
          out.clone().multiplyScalar(0.03),
          at
            .clone()
            .multiplyScalar(0.42)
            .setY(at.y * 0.68),
          at,
        ],
        radius: () => 0.0092,
        low: ink.deep,
        high: ink.light,
        rows: [5, 3, 1][detail],
        around: [5, 4, 3][detail],
        luck,
      });
      split(l.leafy, {
        m: facing(at, along, face.applyAxisAngle(along, r.of(-0.3, 0.3)), size),
        fingers: num(v, "fingers"),
        cut: young ? 0.1 : num(v, "cut"),
        half: 0.44 * num(v, "plump"),
        ink,
        lit: young ? 0.95 : 0.82 - 0.42 * q,
        droop: num(v, "droop"),
        hub: at,
        puff: new T.Vector3(out.x * q * 0.6, 1, out.z * q * 0.6).normalize(),
        detail,
        luck,
        seed: i * 61 + k,
      });
    }
  },
});

export default monstera;
