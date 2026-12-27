import * as T from "three";
import { BLOOM, blend, dice, ink as dye, type V3 } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { spread, straw } from "./fields";
import { dyes, inkKnobs, inkOf } from "./common";
import { spun } from "./petals";

/** 薰衣草田：一垄垄圆滚滚的紫，垄和垄之间露着一道土，风从垄头推到垄尾 */
export const lavenderField = spread({
  id: "lavender-field",
  name: "薰衣草田",
  mood: ["farm", "garden", "coast", "valley"],
  each: 5,
  rowed: true,
  habit: {
    give: 1.6,
    hz: 2.3,
    hush: 0.12,
    rustle: 0.6,
    soft: true,
    bloom: true,
    crop: true,
    stem: { most: 0.5, arc: 0.4, head: 0.35 },
  },
  rows: { pitch: 0.35, hop: 0.21, fat: 0.2 },
  low: (v) => [str(v, "deep"), str(v, "light")],
  knobs: [
    slider("high", "多高", 0.22, 0.75, 0.42, { step: 0.02, u: "米", roam: [0.34, 0.52] }),
    slider("dense", "多密", 0.5, 1.7, 1, { step: 0.1, u: "倍", d: 1, roam: [0.85, 1.15] }),
    slider("open", "张得多开", 0, 1, 0.55, { roam: [0.35, 0.75] }),
    slider("spike", "花穗多长", 0.5, 1.8, 1, { u: "倍", roam: [0.82, 1.24] }),
    slider("fat", "花穗多胖", 0.6, 1.8, 1, { u: "倍", roam: [0.85, 1.25] }),
    ...dyes(
      "bloom",
      [
        ["purple", "花穗"],
        ["pale", "花尖"],
      ],
      ["#8c78cc", "#cbb9f0"],
      [
        /* 蓝紫、深紫、粉紫 */
        ["#7480d2", "#b9c6f3"],
        ["#74549f", "#b192d6"],
        ["#c084c4", "#edcbe9"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#5f8f6c", main: "#8ab07c", light: "#b9d090" }),
  ],
  plant(into, v, at, detail, seed) {
    const r = dice(seed * 19 + 3),
      ink = inkOf(v),
      far = detail === 2,
      one = dye(str(v, "purple")),
      two = dye(str(v, "pale")),
      deep = blend(one, dye("#54478a"), 0.3),
      open = num(v, "open"),
      /* 从一处往四面散开：离垄心越远，往外倒得越多 */
      lean = new T.Vector3(at.x * 2.2 + r.of(-0.12, 0.12), 0, at.z * 5 + r.of(-0.14, 0.14)).multiplyScalar(
        open,
      ),
      H = num(v, "high") * r.of(0.82, 1.06) * (1 - 0.18 * Math.min(1, lean.length())),
      L = 0.13 * num(v, "spike") * r.of(0.88, 1.12),
      dir = lean.clone().setY(1).normalize(),
      foot = at.clone().multiplyScalar(0.55).setY(at.y),
      top = foot.clone().addScaledVector(dir, Math.max(0.06, H - L)),
      luck = r(),
      hub: V3 = [top.x, top.y, top.z],
      F = 0.02 * num(v, "fat") * (far ? 1.25 : 1);
    straw(into, {
      from: foot,
      to: top.clone().addScaledVector(dir, L * 0.1),
      fat: far ? 0.0072 : 0.0064,
      low: dye(ink.deep),
      high: dye(ink.main),
      luck,
      sway: 1.1,
    });
    /* 穗：一根圆头的芯，外面叠几圈圆圆的小片，和单丛的薰衣草一个样子，只是省 */
    spun(into, {
      at: top,
      dir,
      hub: top,
      luck,
      sway: 1.1,
      /* 近处芯藏在小片底下，一个锥子就够，尖从最上面那圈里露出来 */
      line: far
        ? [
            [F * 1.5, L * 0.1],
            [F * 1.25, L * 0.74],
            [0, L * 1.06],
          ]
        : [
            [F * 1.15, L * 0.06],
            [0, L * 1.12],
          ],
      around: 3,
      ink: (row) => blend(blend(deep, one, 0.5 + 0.2 * row), two, (far ? 0.25 : 0.4) * row),
      own: 0.25,
    });
    if (far) return;
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir),
      rings = detail ? 2 : 3,
      each = 3;
    for (let j = 0; j < rings; j++) {
      const t = j / rings,
        long = L * (detail ? 0.52 : 0.4) * (1 - 0.2 * t),
        c = blend(one, two, 0.12 + 0.5 * t);
      for (let k = 0; k < each; k++) {
        const a = ((k + (j % 2) * 0.5) / each) * 6.2832 + luck * 6,
          out = new T.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q),
          side = new T.Vector3().crossVectors(dir, out),
          wide = F * 1.2 * (1 - 0.3 * t),
          root = top
            .clone()
            .addScaledVector(dir, L * 0.96 * t)
            .addScaledVector(out, F * 0.4),
          go = dir
            .clone()
            .addScaledVector(out, 0.5 - 0.2 * t)
            .normalize(),
          m = out
            .clone()
            .multiplyScalar(0.5)
            .add(new T.Vector3(0, 1, 0))
            .normalize(),
          put = (along: number, across: number, ink2: T.Color) => {
            const p = root
              .clone()
              .addScaledVector(go, long * along)
              .addScaledVector(side, wide * across);
            return into.put(
              { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: ink2, side: BLOOM },
              hub,
              1.1,
              0.4,
              luck,
            );
          },
          tip = blend(c, two, 0.4),
          [r0, l1, r1, l2, r2] = [
            put(0, 0, blend(c, deep, 0.4)),
            put(0.55, 1, c),
            put(0.55, -1, c),
            put(0.98, 0.55, tip),
            put(0.98, -0.55, tip),
          ];
        into.tri(r0, l1, r1);
        into.tri(l1, l2, r1);
        into.tri(l2, r2, r1);
      }
    }
  },
});

export default lavenderField;
