import * as T from "three";
import { dice, type Leafy } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { blade, facing, SHAPES, type Blade } from "./blade";

/**
 * 胖穗：薰衣草、鲁冰花、狗尾草、蒲苇、芦苇的花穗都是它。
 * 不拿几十片尖尖的小瓣去堆，那样又碎又扎，和圆头圆脑的草不是一家。
 * 一根软芯外面叠几圈圆圆的大片，一片一个颜色，根上深、尖上浅，像松果，也像一把圆叶子拢起来
 */
export type Ear = {
  /** 穗子的骨头：从底到头。直的弯的都行 */ curve: T.Curve<T.Vector3>;
  /** 离骨头多远，米。t 从底 0 到头 1 */ fat(t: number): number;
  /** 近处叠几圈、一圈几片 */ rings: number;
  around: number;
  /** 一片多长，米；多宽，半宽占长度的几成 */ long: number;
  half?: number;
  outline?: Blade["outline"];
  /** 底下那圈张开多少弧度，顶上那圈多少 */ flare?: [low: number, high: number];
  /** 顶上那圈比底下小几成 */ taper?: number;
  /** 这一片根上和尖上什么颜色。t 是高低，luck 是它自己的运气 */
  ink(t: number, luck: number): { root: T.Color; tip: T.Color };
  /** 芯的颜色：片和片的缝里看见的是它 */ core: string;
  /** 整穗跟着哪一点晃。不写就各挂在自己长着的地方 */ hub?: T.Vector3;
  detail: Detail;
  sway?: number;
  luck: number;
  seed: number;
  /** 是绒穗、叶子，不是花瓣：积雪照叶子积 */ green?: boolean;
};
export const ear = (into: Leafy, o: Ear) => {
  const r = dice(o.seed),
    far = o.detail === 2,
    [low, high] = o.flare ?? [0.7, 0.3],
    /* 远一点就少几圈、每片大一点，合起来的胖瘦不变 */
    rings = far
      ? Math.max(2, Math.round(o.rings * 0.4))
      : Math.max(2, Math.round(o.rings * [1, 0.7][o.detail])),
    around = far ? 3 : o.around,
    grow = Math.min(1.9, o.rings / rings) ** 0.8,
    taper = o.taper ?? 0.3,
    turn = r() * 6.28;
  stalk(into, {
    path: [0, 0.5, 0.94].map((t) => o.curve.getPointAt(t)),
    radius: (t) => o.fat(t) * 0.72 * (1 - 0.5 * t * t),
    low: o.core,
    high: o.core,
    rows: [4, 3, 1][o.detail],
    around: far ? 3 : 5,
    sway: o.sway,
    luck: o.luck,
    hub: o.hub,
    even: true,
  });
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 0.45),
      last = i === rings - 1,
      at = o.curve.getPointAt(Math.min(0.97, t)),
      go = o.curve.getTangentAt(Math.min(1, t)),
      u = new T.Vector3().crossVectors(go, new T.Vector3(0.31, 0.12, 0.94)).normalize(),
      w = new T.Vector3().crossVectors(go, u),
      f = o.fat(t),
      n = last ? Math.min(3, around) : around;
    for (let j = 0; j < n; j++) {
      const a = turn + ((j + (i % 2) * 0.5 + r.of(-0.12, 0.12)) / n) * 6.2832,
        out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)),
        /* 最顶上那圈收拢，抱成一个圆头 */
        open = (last ? 0.12 : low + (high - low) * t) + r.of(-0.08, 0.08),
        along = go.clone().multiplyScalar(Math.cos(open)).addScaledVector(out, Math.sin(open)).normalize(),
        size = o.long * grow * (1 - taper * t) * r.of(0.92, 1.08);
      blade(
        into,
        {
          outline: o.outline ?? SHAPES.round,
          length: 1,
          half: (o.half ?? 0.5) * (far ? 1.15 : 1),
          rise: 0.02,
          curl: 0.1,
          cup: -0.25,
          rows: o.detail ? 0 : 3,
          crowd: 2.4,
          fold: 0.02,
        },
        o.ink(t, r()),
        facing(
          at.clone().addScaledVector(out, f * (last ? 0.25 : 0.55)),
          along,
          out.clone().addScaledVector(go, -0.2),
          size,
        ),
        {
          hub: o.hub ?? at,
          puff: out
            .clone()
            .multiplyScalar(0.55)
            .add(new T.Vector3(0, 1, 0))
            .normalize(),
          own: 0.12,
          sway: o.sway,
          luck: o.luck,
          bloom: !o.green,
        },
      );
    }
  }
};
/** 胖瘦：底下圆圆地鼓起来，慢慢收到头 */
export const drop =
  (wide: number, belly = 0.3) =>
  (t: number) =>
    wide *
    (t < belly
      ? 0.72 + 0.28 * Math.sin((Math.PI / 2) * (t / belly))
      : 1 - 0.55 * ((t - belly) / (1 - belly)) ** 1.6);
/** 直着的骨头 */
export const upright = (at: T.Vector3, dir: T.Vector3, long: number) =>
  new T.LineCurve3(at.clone(), at.clone().addScaledVector(dir, long));
