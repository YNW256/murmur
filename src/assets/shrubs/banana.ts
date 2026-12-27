import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, on, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora } from "./bed";
import { stalk } from "./arrange";
import { toneOf } from "./blade";
import { GREENS, inkKnobs, inkOf } from "./common";
import { egg, spun } from "./petals";

/**
 * 一片大芭蕉叶：中间一根粗筋沿着弯线走，两边的叶面往下搭成一个屋脊。
 * 风撕开的口子：叶边隔几节断一下，断开的几条各垂各的
 */
const sail = (
  into: Leafy,
  o: {
    path: T.Vector3[];
    half: number;
    /** 两边往下搭多少，弧度 */ fold: number;
    /** 撕开几处 */ tears: number;
    ink: LeafInk;
    lit: number;
    detail: Detail;
    seed: number;
    hub: T.Vector3;
    luck: number;
  },
) => {
  const r = dice(o.seed),
    curve = new Curve(o.path),
    rows = [14, 8, 4][o.detail],
    tone = toneOf(o.ink, o.lit, r, 0.05),
    rib = blend(dye(o.ink.light), dye("#fbf6c8"), 0.35),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    /* 根上圆圆地宽出来，一直宽到头，收成一个钝尖 */
    wide = (t: number) =>
      Math.min(1, smooth(-0.03, 0.22, t) * 1.02) *
      Math.max(0, 1 - Math.max(0, (t - 0.46) / 0.54) ** 2.5) ** 0.72,
    cuts = new Set(
      Array.from(
        { length: o.detail ? 0 : o.tears * 2 },
        () => 3 + Math.floor(r() * (rows - 5)) + (r() < 0.5 ? 100 : 0),
      ),
    ),
    put = (p: T.Vector3, n: T.Vector3, c: T.Color, side: number, t: number) => {
      const m = n
        .clone()
        .lerp(new T.Vector3(0, 1, 0), 0.82)
        .normalize();
      return into.put({ p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: c, side }, hub, 1, t, o.luck);
    };
  for (const s of [-1, 1]) {
    let last: number[] | undefined;
    for (let i = 0; i <= rows; i++) {
      /* 靠叶尖的地方收得急，切得密 */
      const t = 1 - (1 - i / rows) ** 1.35,
        make = (drop: number, back: number) => {
          const at = Math.min(1, Math.max(0, t + back)),
            p = curve.getPointAt(at),
            d = curve.getTangentAt(at),
            side = new T.Vector3()
              .crossVectors(d, new T.Vector3(0, 1, 0))
              .normalize()
              .multiplyScalar(s),
            up = new T.Vector3().crossVectors(side, d).multiplyScalar(s).normalize(),
            w = o.half * wide(t);
          if (up.y < 0) up.negate();
          const lean = o.fold + drop,
            out = side.clone().multiplyScalar(Math.cos(lean)).addScaledVector(up, -Math.sin(lean)),
            n = up.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, Math.sin(lean)),
            tint = blend(tone.root, tone.tip, smooth(0, 0.8, t)),
            /* 侧脉：一深一浅的细条，斜着往叶尖走 */
            band = 1 + (i % 2 ? 0.035 : -0.035) + s * 0.02;
          return [
            put(p, up, blend(tint, rib, 0.3), 0, t),
            put(
              p
                .clone()
                .addScaledVector(out, w * 0.5)
                .addScaledVector(d, w * 0.12)
                .addScaledVector(up, w * 0.06),
              n,
              tint.clone().multiplyScalar(band),
              0.5,
              t,
            ),
            put(
              p
                .clone()
                .addScaledVector(out, w)
                .addScaledVector(d, w * 0.3),
              n,
              blend(tint, tone.tip, 0.3).multiplyScalar(band * 0.99),
              1,
              t,
            ),
          ];
        };
      let ids = make(0, 0);
      if (last) {
        for (const j of [0, 1]) {
          into.tri(last[j], last[j + 1], ids[j]);
          into.tri(last[j + 1], ids[j + 1], ids[j]);
        }
        /* 撕开：下一条从同一处重新起头，垂得更低 */
        if (cuts.has(i + (s > 0 ? 100 : 0))) ids = make(r.of(0.16, 0.4), 0.012);
      }
      last = ids;
    }
  }
};

/** 芭蕉：几片比伞还大的长叶从一根绿茎上往外弯，叶边让风撕开几道口子，有的挂着一串小芭蕉 */
export const banana = flora({
  id: "banana",
  name: "芭蕉",
  span: 0.5,
  plain: 71.5,
  styles: [{ name: "结了果", values: { fruit: true, stems: 1 }, wild: 28.5 }],
  staging: {
    clime: "hot",
    as: ["far", "near"],
    mood: ["east", "coast", "garden", "camp"],
    wide: 0.6,
    most: 2,
  },
  habit: { give: 1.1, hz: 1.4, hush: 0.09, rustle: 1, soft: true, stem: { most: 0.24, arc: 0.5, head: 0.2 } },
  foot: 0.14,
  stem: (v) => ({ r: 0.07, top: num(v, "high") * 0.6 }),
  root: { tall: 1 },
  knobs: [
    slider("stems", "几棵", 1, 4, 2, { step: 1, d: 0, roam: [1, 3] }),
    slider("leaves", "一棵几片叶子", 3, 11, 7, { step: 1, d: 0, roam: [5, 8] }),
    slider("high", "多高", 0.6, 2, 1.2, { u: "米", roam: [0.86, 1.5] }),
    slider("long", "叶子多长", 0.4, 1.2, 0.76, { step: 0.02, u: "米", roam: [0.62, 0.9] }),
    slider("plump", "叶子多宽", 0.5, 1.6, 1, { u: "倍", roam: [0.82, 1.2] }),
    slider("droop", "叶尖往下垂", 0, 1, 0.45, { roam: [0.2, 0.75] }),
    slider("tears", "风撕开几道口子", 0, 6, 2, { step: 1, d: 0, roam: [0, 5] }),
    { t: "tog", key: "fruit", name: "结一串果子", at: false },
    ...inkKnobs({ deep: "#3c8558", main: "#74b25c", light: "#bfdc7c" }, [
      GREENS.cool,
      GREENS.fresh,
      GREENS.dark,
    ]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 233 + 73),
      ink = inkOf(v),
      far = detail === 2,
      turn = r() * 6.28,
      n = num(v, "stems");
    for (let k = 0; k < n; k++) {
      const a0 = turn + k * 2.3,
        base = flat(a0).multiplyScalar(k ? 0.16 : n > 1 ? 0.05 : 0),
        lean = flat(a0).multiplyScalar(k ? 0.14 : 0.03),
        H = num(v, "high") * (k ? r.of(0.52, 0.76) : 1),
        long = num(v, "long") * (k ? r.of(0.66, 0.84) : 1),
        trunk = H * 0.46,
        top = base.clone().add(lean).setY(trunk),
        luck = r();
      /* 假茎：一层层叶鞘裹成的，底下粗、带一点褐 */
      stalk(l.leafy, {
        path: [
          base.clone().setY(-0.02),
          base
            .clone()
            .addScaledVector(lean, 0.3)
            .setY(trunk * 0.5),
          top,
          top
            .clone()
            .addScaledVector(lean, 0.2)
            .setY(trunk * 1.12),
        ],
        radius: (t) => (k ? 0.034 : 0.044) * (1.15 - 0.6 * t),
        low: "#" + blend(dye(ink.deep), dye("#a98a5c"), 0.45).getHexString(),
        high: ink.light,
        rows: [6, 4, 2][detail],
        around: [8, 6, 4][detail],
        sway: 0.5,
        luck,
      });
      const m = Math.max(3, Math.round(num(v, "leaves") * (k ? 0.72 : 1)));
      for (let j = 0; j < m; j++) {
        const q = j / Math.max(1, m - 1),
          a = a0 + j * 2.39996 + r.of(-0.25, 0.25),
          out = flat(a),
          /* 第一片是还卷着、立着的新叶，越往后越往外倒 */
          rise = 1 - 0.62 * q,
          size = long * r.of(0.86, 1.08) * (j ? 1 : 0.86),
          droop = j ? num(v, "droop") * (0.4 + 0.8 * q) : 0,
          root = top
            .clone()
            .addScaledVector(out, 0.012)
            .add(new T.Vector3(0, -trunk * 0.12 * q, 0)),
          stem = size * 0.24,
          spot = (d: number, y: number) =>
            root
              .clone()
              .addScaledVector(out, d * size)
              .add(new T.Vector3(0, y * size, 0)),
          reach = 0.22 + 0.62 * q,
          tip = [
            spot(reach * 0.26, 0.28 * rise + 0.12),
            spot(reach * 0.62, 0.72 * rise + 0.1),
            spot(reach * 1.02, 0.96 * rise + 0.04 - 0.16 * droop),
            spot(reach * 1.36, 1.06 * rise - 0.06 - 0.56 * droop),
          ];
        stalk(l.leafy, {
          path: [
            root,
            root
              .clone()
              .lerp(tip[0], 0.55)
              .add(new T.Vector3(0, stem * 0.16, 0)),
            tip[0],
          ],
          radius: (t) => 0.015 * (1 - 0.35 * t),
          low: ink.main,
          high: ink.light,
          rows: far ? 1 : 3,
          around: far ? 3 : 5,
          hub: root,
          luck,
        });
        sail(l.leafy, {
          path: tip,
          half: size * 0.17 * num(v, "plump") * (j ? 1 : 0.7),
          fold: 0.3 + 0.24 * q,
          tears: j ? num(v, "tears") : 0,
          ink,
          lit: 0.86 - 0.36 * q,
          detail,
          seed: i * 71 + k * 13 + j,
          hub: root,
          luck,
        });
      }
      if (on(v, "fruit") && !k) {
        /* 一串小芭蕉：弯下来的梗，三四层手指一样的果，梢头垂一颗紫红的花苞 */
        const out = flat(a0 + 1.9),
          p = (d: number, y: number) =>
            top
              .clone()
              .addScaledVector(out, d)
              .add(new T.Vector3(0, y, 0)),
          rope = stalk(l.leafy, {
            path: [top, p(0.1, 0.09), p(0.17, 0.02), p(0.185, -0.13), p(0.18, -0.24)],
            radius: () => 0.0105,
            low: ink.main,
            high: ink.light,
            rows: far ? 3 : 7,
            around: far ? 3 : 4,
            sway: 0.5,
            hub: top,
            luck,
          }),
          tiers = far ? 2 : 4,
          around = far ? 4 : 7;
        for (let j = 0; j < tiers; j++) {
          const c = rope.getPointAt(0.52 + 0.105 * j * (far ? 2 : 1)),
            S = 0.07 * (1.1 - 0.1 * j) * (far ? 1.3 : 1);
          for (let h = 0; h < around; h++) {
            const b = (h / around) * 6.2832 + j * 0.5,
              d = flat(b).multiplyScalar(0.8).setY(0.62).normalize(),
              ripe = blend(dye("#c9d46a"), dye("#f3d667"), 0.4 + 0.5 * (1 - j / tiers));
            spun(l.leafy, {
              at: c.clone().addScaledVector(d, 0.008),
              dir: d,
              hub: top,
              sway: 0.5,
              luck,
              line: egg(S, S * 0.2, far ? 2 : 3, 0.5),
              around: far ? 3 : 5,
              ink: (row, _a, up) => blend(ripe, dye("#fff3b8"), 0.12 * row + 0.2 * Math.max(0, up)),
            });
          }
        }
        const end = rope.getPointAt(1);
        spun(l.leafy, {
          at: end.clone().add(new T.Vector3(0, 0.02, 0)),
          dir: new T.Vector3(0, -1, 0),
          hub: top,
          sway: 0.5,
          luck,
          line: egg(0.13, 0.042, far ? 3 : 5, 0.4),
          around: far ? 4 : 7,
          ink: (_row, _a, up) => blend(dye("#a04a6a"), dye("#d98a9c"), 0.2 + 0.5 * Math.max(0, up + 0.4)),
        });
      }
    }
  },
});

export default banana;
