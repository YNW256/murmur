import * as T from "three";
import { blend, dice, ink as dye } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { spread } from "./fields";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { inkKnobs, inkOf } from "./common";
import { egg, spun } from "./petals";

/** 玉米地：比人高的秆子一垄垄站着，长叶弯弯地搭下来，腰上别着一两个棒子，顶上一把穗 */
export const cornField = spread({
  id: "corn-field",
  name: "玉米地",
  mood: ["farm", "village", "wild"],
  /* 一截只站一棵 */ each: 0,
  rowed: true,
  plain: 3,
  styles: [
    { name: "秋天的", values: { ripe: 0.9 }, wild: 1.5 },
    { name: "青苗", values: { high: 0.56, ears: 0, tassel: 0, leaves: 6 }, wild: 1 },
  ],
  habit: {
    give: 1.6,
    hz: 1.6,
    hush: 0.1,
    rustle: 1.1,
    soft: true,
    crop: true,
    stem: { most: 0.34, arc: 0.25, head: 0.4 },
  },
  rows: { pitch: 0.4, hop: 0.25, fat: 0.12 },
  blunt: true,
  low: (v) => [str(v, "deep"), str(v, "main")],
  knobs: [
    slider("high", "多高", 0.4, 1.7, 1.06, { u: "米", roam: [0.86, 1.3] }),
    slider("dense", "多密", 0.5, 2.5, 1, { step: 0.5, u: "倍", d: 1 }),
    slider("leaves", "一棵几片叶子", 4, 13, 8, { step: 1, d: 0, roam: [7, 9] }),
    slider("leaf", "叶子多长", 0.6, 1.5, 1, { u: "倍", roam: [0.85, 1.18] }),
    slider("ears", "一棵几个棒子", 0, 3, 1, { step: 1, d: 0, roam: [0, 3] }),
    slider("tassel", "顶上的穗多大", 0, 1.8, 1, { u: "倍", roam: [0.8, 1.2] }),
    slider("ripe", "熟了几成", 0, 1, 0.15, { roam: [0, 0.35] }),
    {
      t: "col",
      key: "cob",
      name: "玉米棒",
      at: "#f6cf5a",
      roam: ["#f6cf5a", "#f6cf5a", "#f8e6a0", "#c9705a"],
    },
    { t: "col", key: "silk", name: "玉米须", at: "#d99a66" },
    ...inkKnobs({ deep: "#41864f", main: "#79b454", light: "#bfdb72" }),
  ],
  plant(into, v, at, detail, seed) {
    const r = dice(seed * 29 + 11),
      far = detail === 2,
      ripe = num(v, "ripe"),
      straw = dye("#d6b974"),
      green = inkOf(v),
      dry = (c: string, k = ripe) => "#" + blend(dye(c), straw, k * 0.86).getHexString(),
      ink = { deep: dry(green.deep, ripe * 0.8), main: dry(green.main), light: dry(green.light) },
      H = num(v, "high") * r.of(0.86, 1.06),
      a0 = r() * 6.28,
      lean = new T.Vector3(r.of(-0.05, 0.05), 0, r.of(-0.05, 0.05)),
      top = at
        .clone()
        .add(lean)
        .setY(H * 0.9),
      dir = top.clone().sub(at).normalize(),
      luck = r(),
      on = (t: number) => at.clone().lerp(top, t),
      stem = H * 0.9,
      /* 苗小，秆也细 */ thin = Math.min(1, 0.35 + 0.65 * H);
    spun(into, {
      at,
      dir,
      hub: top,
      soft: true,
      luck,
      line: far
        ? [
            [0.014 * thin, 0],
            [0.006 * thin, stem],
          ]
        : [
            [0.0145 * thin, 0],
            [0.0135 * thin, stem * 0.4],
            [0.007 * thin, stem],
          ],
      around: far ? 3 : 5,
      ink: (row) => blend(dye(ink.deep), dye(ink.light), 0.25 + row * 0.25),
    });
    /* 叶子左一片右一片，差不多在一个面里：玉米就是这样长的 */
    const n = Math.max(2, Math.round(num(v, "leaves") * (far ? 0.7 : 1)));
    for (let k = 0; k < n; k++) {
      const t = 0.12 + (0.76 * k) / n,
        b = a0 + (k % 2) * Math.PI + r.of(-0.45, 0.45),
        out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        up = 0.95 - 0.2 * Math.abs(t - 0.6) + r.of(-0.1, 0.1),
        along = out.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)),
        long =
          0.44 *
          num(v, "leaf") *
          (1.05 - 1.1 * (t - 0.45) ** 2) *
          r.of(0.88, 1.1) *
          Math.min(1, 0.36 + 0.68 * H);
      blade(
        into,
        {
          outline: SHAPES.ribbon,
          length: 1,
          half: (far ? 0.13 : 0.115) * (1.05 - 0.1 * ripe),
          /* 先往上，再弯成一道弧搭下来；干了的垂得更多 */
          rise: -0.76 - 0.16 * ripe,
          curl: 0.12,
          cup: 0.15,
          rows: far ? 0 : detail ? 3 : 5,
          crowd: 2,
          fold: 0.035,
        },
        toneOf(ink, 0.35 + 0.5 * t + r.of(-0.08, 0.08), r),
        facing(on(t), along, out.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)), long),
        { hub: on(t), puff: new T.Vector3(out.x * 0.35, 0.94, out.z * 0.35).normalize(), own: 0.2, luck },
      );
    }
    /* 棒子：青苞叶裹着，顶上咧开露出一截黄，挑着一撮须 */
    const ears = Math.min(num(v, "ears"), far ? 1 : 3);
    for (let k = 0; k < ears; k++) {
      const t = 0.5 - 0.13 * k,
        b = a0 + 0.6 + k * 2.6,
        out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        d = out.clone().multiplyScalar(0.42).setY(1).normalize(),
        L = 0.17 * r.of(0.88, 1.1) * Math.min(1.1, H),
        p = on(t).addScaledVector(out, 0.012),
        cob = dye(str(v, "cob"));
      spun(into, {
        at: p,
        dir: d,
        hub: p,
        luck,
        line: egg(L, L * 0.17, far ? 2 : 4, 0.45),
        around: far ? 4 : 7,
        ink: (row, _a, y) =>
          blend(blend(cob, dye("#e0953a"), 0.2), dye("#fff0b4"), 0.15 * row + 0.25 * Math.max(0, y)),
      });
      if (far) continue;
      for (let h = 0; h < 3; h++) {
        const c = b + h * 2.094,
          o2 = new T.Vector3(Math.cos(c), 0, Math.sin(c))
            .addScaledVector(d, -(Math.cos(c) * d.x + Math.sin(c) * d.z))
            .normalize();
        blade(
          into,
          {
            outline: SHAPES.spindle,
            length: 1,
            half: 0.24,
            rise: 0.12,
            curl: 0.13,
            cup: -0.4,
            rows: detail ? 0 : 2,
            fold: 0.05,
          },
          { root: dye(ink.main), tip: dye(ink.light) },
          facing(
            p
              .clone()
              .addScaledVector(o2, L * 0.03)
              .addScaledVector(d, -L * 0.04),
            d.clone().addScaledVector(o2, 0.08),
            o2,
            L * (h ? 0.9 : 0.74),
          ),
          { hub: p, puff: o2.clone().setY(0.8).normalize(), own: 0.4, luck },
        );
      }
      const silk = dye(str(v, "silk")),
        tip = p.clone().addScaledVector(d, L * 0.94);
      for (let h = 0; h < 3; h++) {
        const c = h * 2.1 + luck * 6,
          e = tip
            .clone()
            .add(new T.Vector3(Math.cos(c) * 0.026, -0.012, Math.sin(c) * 0.026))
            .addScaledVector(d, 0.03),
          put = (q: T.Vector3, x: number) =>
            into.put({ p: [q.x + x, q.y, q.z], n: [0, 1, 0], ink: silk }, [p.x, p.y, p.z], 1, 0.6, luck);
        into.tri(put(tip, 0.005), put(tip, -0.005), put(e, 0));
      }
    }
    /* 顶上的雄穗：一把细条往上散开 */
    const T0 = num(v, "tassel");
    if (T0 < 0.05) return;
    const gold = blend(dye("#e2c670"), dye("#c99c58"), ripe * 0.6),
      m = far ? 2 : 5;
    for (let k = 0; k < m; k++) {
      const c = a0 + k * 2.39996,
        out = new T.Vector3(Math.cos(c), 0, Math.sin(c)),
        d = out
          .clone()
          .multiplyScalar(k ? 0.42 : 0.04)
          .setY(1)
          .normalize();
      blade(
        into,
        {
          outline: SHAPES.strap,
          length: 1,
          half: far ? 0.12 : 0.09,
          rise: k ? -0.16 : 0,
          curl: 0.05,
          rows: 0,
          fold: 0.1,
        },
        { root: blend(gold, dye(ink.light), 0.5), tip: gold },
        facing(top, d, out, 0.17 * T0 * (k ? r.of(0.8, 1) : 1.15)),
        { hub: top, puff: new T.Vector3(0, 1, 0), own: 0.3, luck, bloom: true },
      );
    }
  },
});

export default cornField;
