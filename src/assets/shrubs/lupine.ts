import * as T from "three";
import { blend, dice, ink as dye } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora, hex, stand, sway } from "./bed";
import { SHAPES, whorl } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { stalk } from "./arrange";
import { drop, ear, upright } from "./plump";

/** 鲁冰花：一根根彩色的花柱，底下深、尖上浅，叶子像撑开的小手掌 */
export const lupine = flora({
  id: "lupine",
  name: "鲁冰花",
  span: 0.36,
  staging: {
    as: ["flower"],
    mood: ["valley", "garden", "village", "festival", "coast"],
    wide: 0.32,
    most: 6,
  },
  habit: sway(0.4, 0.25, 0.5, { keys: ["one", "two"], size: 0.035, many: 4 }),
  knobs: [
    slider("stems", "几根花穗", 1, 12, 5, { step: 1, d: 0, roam: [3, 8] }),
    slider("high", "多高", 0.36, 1.05, 0.66, { step: 0.02, u: "米", roam: [0.48, 0.84] }),
    slider("wide", "一丛多宽", 0.06, 0.4, 0.21, { step: 0.01, u: "米", roam: [0.15, 0.28] }),
    slider("spike", "花穗多长", 0.5, 1.7, 1, { u: "倍", roam: [0.76, 1.24] }),
    slider("fat", "花穗多胖", 0.6, 1.7, 1, { u: "倍", roam: [0.82, 1.25] }),
    slider("mix", "第二种颜色占几成", 0, 1, 0, { roam: [0, 0.7] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.84, 1.24] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花", "mix"],
        ["top", "穗尖"],
      ],
      ["#7a74d2", "#e88fb6", "#e6ddf6"],
      [
        /* 粉和黄、红和橙、蓝和白、藕紫和粉 */
        ["#ea86ae", "#f6d471", "#fde6ec"],
        ["#db6262", "#f4a862", "#fbd9b0"],
        ["#6d92e0", "#f4f0ec", "#e2ecfb"],
        ["#b088d6", "#f2b2cb", "#f1e2f8"],
      ],
    ),
    ...inkKnobs({ deep: "#3a8058", main: "#6bab5e", light: "#aed67a" }, [GREENS.cool]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 211 + 59),
      ink = inkOf(v),
      turn = r() * 6.28,
      far = detail === 2,
      W = num(v, "wide"),
      H = num(v, "high"),
      n = num(v, "stems");
    for (const s of stand(l.leafy, {
      n,
      wide: W,
      high: H * 0.6,
      slope: 0.24,
      uneven: 0.2,
      splay: 0.22,
      fat: 0.0088,
      ink,
      detail,
      turn,
      seed: i + 53,
    })) {
      const colour = dye(str(v, (s.k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "one")),
        top = blend(colour, dye(str(v, "top")), 0.66),
        long = H * 0.44 * num(v, "spike") * s.r.of(0.84, 1.1),
        wide = 0.039 * num(v, "fat");
      ear(l.leafy, {
        curve: upright(s.top, s.dir, long),
        fat: drop(wide * 0.8, 0.2),
        rings: Math.max(4, Math.round(long / 0.037)),
        around: 5,
        long: 0.03 + wide * 1.1,
        half: 0.46,
        flare: [0.62, 0.36],
        taper: 0.45,
        ink: (t, luck) => {
          const c = blend(colour, top, Math.min(1, Math.max(0, t * 1.25 - 0.3 + luck * 0.2)));
          return { root: blend(c, colour, 0.5).multiplyScalar(0.92), tip: blend(c, dye("#fffaf0"), 0.2) };
        },
        core: hex(colour),
        hub: s.top,
        detail,
        luck: s.luck,
        seed: i * 47 + s.k,
      });
    }
    /* 手掌叶：一根柄顶着一圈窄叶，正中凹下去一点 */
    const hands = far ? 6 : 9;
    for (let k = 0; k < hands; k++) {
      const q = Math.sqrt((k + 0.5) / hands),
        out = flat(turn + 0.8 + k * 2.39996),
        y = H * (0.42 - 0.24 * q) * r.of(0.88, 1.14),
        at = out
          .clone()
          .multiplyScalar(W * (0.2 + 0.95 * q))
          .setY(y),
        luck = r();
      if (!far)
        stalk(l.leafy, {
          path: [
            out.clone().multiplyScalar(0.03),
            at
              .clone()
              .multiplyScalar(0.55)
              .setY(y * 0.62),
            at,
          ],
          radius: () => 0.0056,
          low: ink.deep,
          high: ink.main,
          rows: detail ? 2 : 3,
          around: 3,
          luck,
        });
      whorl(
        l.leafy,
        {
          at,
          dir: new T.Vector3(out.x * 0.55 * q, 1, out.z * 0.55 * q).normalize(),
          lit: 0.72 - 0.34 * q + r.of(-0.1, 0.1),
          size: 0.105 * num(v, "leaf") * r.of(0.88, 1.12) * (far ? 1.15 : 1),
          seed: i * 19 + k,
        },
        {
          shape: {
            outline: SHAPES.paddle,
            length: 1,
            half: far ? 0.32 : 0.25,
            rise: -0.12,
            curl: 0.1,
            cup: 0.3,
            rows: [4, 2, 0][detail],
            fold: 0.03,
          },
          leaves: far ? 5 : 6,
          open: 0.86,
          ink,
          puff: new T.Vector3(out.x * 0.4, 0.9, out.z * 0.4).normalize(),
          luck,
        },
      );
    }
  },
});

export default lupine;
