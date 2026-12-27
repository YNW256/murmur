import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { OUTLINES } from "../../engine/kit/leaves";
import type { Values } from "../../engine/things/types";
import { star, type Crown, type LeafForm } from "../trees/parts/crown";
import { stalk } from "./arrange";
import { FOOT, STEM } from "./common";
import { footlings } from "./arrange";
import type { LeafInk } from "../../engine/kit/leaves";

/** 几种散着长的灌木共用的零件：长一点的勺叶、从身子里探出来的枝、脚边的小叶 */
export const SPOON: LeafForm = {
  outline: OUTLINES.spoon,
  half: 0.38,
  rise: -0.22,
  curl: 0.16,
  cup: 0.13,
  ragged: 0.07,
  grain: 1,
};
/** 枝上的叶子：两头收，平一点 */
export const TWIG: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.3,
  rise: -0.1,
  curl: 0.09,
  cup: 0.16,
  ragged: 0.05,
  grain: 1,
};
/** 从 mid 往外的方向，稍微往上抬：整丛按它受光 */
export const outOf = (p: T.Vector3, mid: T.Vector3, lift = 0.35) => {
  const d = p.clone().sub(mid).normalize();
  d.y += lift;
  return d.normalize();
};

/** 一根枝：两边对着长叶子，梢头再来一片。叶子和身子一起算明暗 */
export const twig = (
  c: Crown,
  o: {
    path: T.Vector3[];
    /** 几对叶子 */ pairs: number;
    /** 从走到几成开始长叶 */ from: number;
    /** 叶子多长 */ size: number;
    form: LeafForm;
    /** 根上和梢头多亮 */ lit: [number, number];
    /** 叶面朝哪边 */ face: T.Vector3;
    mid: T.Vector3;
    thick: number;
    /** 叶子和枝的夹角 */ angle?: number;
    ink: LeafInk;
    seed: number;
  },
) => {
  const r = dice(o.seed),
    luck = r(),
    hub = o.path[o.path.length - 1].clone().multiplyScalar(0.7),
    curve = stalk(c.into, {
      path: o.path,
      radius: (t) => o.thick * (1 - 0.6 * t),
      low: STEM.base,
      high: o.ink.main,
      rows: c.detail === 2 ? 2 : 6,
      sway: 0.9,
      luck,
      hub,
    }),
    grow = (t: number, side: number, turn: number) => {
      const at = curve.getPointAt(t),
        dir = curve.getTangentAt(t),
        face = o.face.clone().addScaledVector(dir, -o.face.dot(dir)).normalize().applyAxisAngle(dir, turn),
        across = new T.Vector3().crossVectors(dir, face),
        a = side * ((o.angle ?? 0.85) * (1.12 - 0.42 * t) + (r() - 0.5) * 0.24),
        k = (t - o.from) / (1 - o.from);
      c.add({
        form: o.form,
        at,
        along: dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a)),
        /* 两片各往里合一点，像翻开的书 */
        face: face.addScaledVector(across, -side * 0.3).addScaledVector(dir, (r() - 0.5) * 0.3),
        length: o.size * (side ? 1 - 0.28 * k : 0.94) * r.of(0.9, 1.1),
        lit: o.lit[0] + (o.lit[1] - o.lit[0]) * k + (r() - 0.5) * 0.12,
        puff: outOf(at, o.mid),
        hub,
        sway: 0.9,
        luck,
      });
    };
  for (let i = 0; i < o.pairs; i++) {
    const t = o.from + (0.9 - o.from) * (o.pairs > 1 ? i / (o.pairs - 1) : 0.4),
      turn = (i % 2 ? 0.4 : -0.4) + (r() - 0.5) * 0.3;
    grow(t - 0.012, -1, turn);
    grow(t + 0.012, 1, turn);
  }
  /* 梢头两片错开着长：从哪边看都有一片是正的，不会只剩一条线 */
  grow(1, 0, 0);
  grow(0.985, 0, 1.45);
};

/** 修不住的几根嫩枝：从身子顶上探出来，高高低低 */
export const sprigs = (
  c: Crown,
  o: {
    count: number;
    /** 身子多宽、多高、中心在哪 */ R: number;
    H: number;
    mid: T.Vector3;
    /** 叶子多长 */ size: number;
    ink: LeafInk;
    seed: number;
  },
) => {
  const r = dice(o.seed * 67 + 5),
    turn = r() * 6.28;
  for (let k = 0; k < o.count; k++) {
    const a = turn + k * 2.39996 + r.of(-0.3, 0.3),
      q = o.R * r.of(0.2, 0.72),
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      top = o.mid.y + o.H * 0.62 * Math.sqrt(Math.max(0, 1 - (q / o.R) ** 2)),
      rise = o.R * r.of(0.34, 0.62);
    twig(c, {
      path: [
        out
          .clone()
          .multiplyScalar(q * 0.7)
          .setY(top - o.H * 0.24),
        out
          .clone()
          .multiplyScalar(q)
          .setY(top + rise * 0.3),
        out
          .clone()
          .multiplyScalar(q + rise * 0.3)
          .setY(top + rise),
      ],
      pairs: 2,
      from: 0.45,
      size: o.size,
      form: { ...TWIG, half: 0.34, grain: 2 },
      lit: [0.62, 0.95],
      face: out.clone().setY(0.6).normalize(),
      mid: o.mid,
      thick: 0.0075,
      ink: o.ink,
      seed: o.seed * 17 + k,
    });
  }
};

/** 一朵摊开的大叶 */
export const tuft = (
  c: Crown,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    lit: number;
    mid: T.Vector3;
    form: LeafForm;
    leaves?: number;
    up?: number | [number, number];
    seed: number;
  },
) =>
  star(
    c,
    { at: o.at, dir: o.dir.clone().normalize(), size: o.size, lit: o.lit, puff: outOf(o.at, o.mid) },
    { form: o.form, leaves: o.leaves ?? 5, seed: o.seed, up: o.up ?? [0.08, 0.6] },
  );

/** 脚边一圈小叶，三种灌木都一样 */
export const hemLeaves = (c: Crown, radius: number, seed: number, ink: LeafInk) =>
  footlings(c.into, {
    radius,
    count: c.detail === 2 ? 6 : 22,
    size: 0.1,
    ink: FOOT,
    under: ink,
    seed,
    rows: [5, 3, 0][c.detail],
  });
/** 改叶子的宽窄 */
export const wider = (f: LeafForm, v: Values): LeafForm => ({ ...f, half: f.half * Number(v.plump ?? 1) });
