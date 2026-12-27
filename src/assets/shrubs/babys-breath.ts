import * as T from "three";
import { BLOOM, blend, dice, ink as dye, type V3 } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { basal, flat, flora, sway } from "./bed";
import { stalk } from "./arrange";
import { SHAPES } from "./blade";
import { dyes, inkKnobs, inkOf } from "./common";
import { spun } from "./petals";

/** 满天星：细得快看不见的枝子一分再分，枝头撒着上百点小白花，远看是一团轻轻的雾 */
export const babysBreath = flora({
  id: "babys-breath",
  name: "满天星",
  staging: { as: ["flower"], mood: ["garden", "festival", "village", "valley"], wide: 0.3, most: 5 },
  habit: sway(0.62, 0.6, 0.25, { keys: ["one", "one"], size: 0.02, many: 5 }),
  knobs: [
    slider("dots", "几朵花", 30, 480, 110, { step: 2, d: 0, roam: [92, 130] }),
    slider("high", "多高", 0.24, 0.7, 0.42, { step: 0.02, u: "米", roam: [0.32, 0.54] }),
    slider("wide", "多宽", 0.1, 0.44, 0.24, { step: 0.01, u: "米", roam: [0.17, 0.31] }),
    slider("bloom", "花多大", 0.6, 2.2, 1, { u: "倍", roam: [0.86, 1.4] }),
    slider("lumpy", "几团错开多少", 0, 1, 0.6, { roam: [0.3, 1] }),
    slider("mix", "第二种颜色占几成", 0, 1, 0, { roam: [0, 0.45] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花", "mix"],
      ],
      ["#fffaf2", "#f9d6e0"],
      [
        /* 粉、淡蓝、藕紫 */
        ["#f8c6d5", "#fffaf2"],
        ["#c4d6f6", "#fffaf2"],
        ["#dccaf2", "#f9e6f2"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#5a8a6c", main: "#8cb283", light: "#c2d7a8" }),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 223 + 61),
      ink = inkOf(v),
      turn = r() * 6.28,
      far = detail === 2,
      H = num(v, "high"),
      W = num(v, "wide"),
      /* 七八根主枝，每根顶上一团云 */
      n = 8,
      clouds = Array.from({ length: n }, (_, k) => {
        const q = k ? 0.56 + 0.34 * ((k * 0.618) % 1) : 0,
          out = flat(turn + k * 0.8976 + r.of(-0.2, 0.2)),
          lump = num(v, "lumpy");
        return {
          at: out
            .clone()
            .multiplyScalar(W * q)
            .setY(H * (0.84 - (k ? 0.08 + 0.3 * lump * ((k * 0.38) % 1) : 0))),
          R: W * (k ? 0.34 : 0.42) * (1 - 0.2 * lump * r()),
          luck: r(),
        };
      }),
      dots = Math.round(num(v, "dots") * [1, 0.66, 0.3][detail]),
      S = 0.0185 * num(v, "bloom") * [1, 1.25, 2][detail],
      [one, two] = [dye(str(v, "one")), dye(str(v, "two"))],
      shade = blend(one, dye("#b9c8b0"), 0.42);
    for (const c of clouds) {
      const curve = stalk(l.leafy, {
        path: [
          new T.Vector3(c.at.x * 0.06, 0, c.at.z * 0.06),
          c.at
            .clone()
            .multiplyScalar(0.45)
            .setY(c.at.y * 0.5),
          c.at,
        ],
        radius: () => 0.0058,
        low: ink.deep,
        high: ink.main,
        rows: far ? 2 : 4,
        around: 3,
        luck: c.luck,
      });
      /* 分出去的细枝：一根一个面 */
      if (!far)
        for (let k = 0; k < (detail ? 3 : 5); k++) {
          const from = curve.getPointAt(0.45 + 0.1 * k),
            out = flat(k * 2.39996 + c.luck * 6),
            to = c.at
              .clone()
              .addScaledVector(out, c.R * 0.8)
              .add(new T.Vector3(0, c.R * r.of(-0.2, 0.8), 0)),
            side = new T.Vector3(-out.z, 0, out.x).multiplyScalar(0.0036),
            tone = dye(ink.main),
            put = (p: T.Vector3) =>
              l.leafy.put({ p: [p.x, p.y, p.z], n: [0, 1, 0], ink: tone }, [p.x, p.y, p.z], 1, 0, c.luck);
          l.leafy.tri(put(from.clone().add(side)), put(from.clone().sub(side)), put(to));
        }
    }
    /* 小花：一朵就是一个小小的六角星帽，跟着自己那一团晃 */
    for (let k = 0; k < dots; k++) {
      const c = clouds[k % n],
        y = 1 - ((Math.floor(k / n) + 0.5) / Math.ceil(dots / n)) * 1.5,
        a = k * 2.39996 + r.of(-0.3, 0.3),
        e = Math.sqrt(Math.max(0, 1 - y * y)),
        d = new T.Vector3(Math.cos(a) * e, y * 0.82, Math.sin(a) * e),
        at = c.at.clone().addScaledVector(d, c.R * (0.4 + 0.68 * Math.sqrt(r()))),
        dir = d
          .clone()
          .add(new T.Vector3(0, 0.7, 0))
          .normalize(),
        /* 受光多半朝天：背着光的那几朵也是白的，不发灰 */
        m = dir
          .clone()
          .add(new T.Vector3(0, 1.4, 0))
          .normalize(),
        x = new T.Vector3()
          .crossVectors(dir, Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
          .normalize(),
        z = new T.Vector3().crossVectors(dir, x),
        size = S * r.of(0.8, 1.2),
        colour = (k * 0.618 + turn) % 1 < num(v, "mix") ? two : one,
        /* 压在底下、里头的灰一点，团才有深浅 */
        body = blend(colour, shade, Math.max(0, 0.42 - 0.6 * y) * 0.7 + r.of(0, 0.12)),
        hub: V3 = [c.at.x, c.at.y, c.at.z],
        put = (p: T.Vector3, ink2: T.Color) =>
          l.leafy.put(
            { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: ink2, side: BLOOM },
            hub,
            1.1,
            0.6,
            (c.luck + k * 0.013) % 1,
          ),
        /* 一朵就是一颗圆鼓鼓的小白点：瓣画不出来，画了反而碎 */
        petals = far ? 3 : detail ? 4 : 7,
        near = detail === 0,
        top = put(
          at.clone().addScaledVector(dir, size * (near ? 0.86 : 0.4)),
          blend(body, dye("#fffdf6"), 0.5),
        ),
        ring = (wide: number, up: number, ink2: T.Color) =>
          Array.from({ length: petals }, (_, j) => {
            const b = (j / petals) * 6.2832;
            return put(
              at
                .clone()
                .addScaledVector(x, Math.cos(b) * size * wide)
                .addScaledVector(z, Math.sin(b) * size * wide)
                .addScaledVector(dir, size * up),
              ink2,
            );
          }),
        rim = near ? ring(0.72, 0.5, body) : ring(1, 0, body),
        low = near ? ring(1, -0.18, blend(body, shade, 0.3)) : [];
      rim.forEach((_, j) => {
        const k = (j + 1) % rim.length;
        l.leafy.tri(top, rim[k], rim[j]);
        if (!near) return;
        l.leafy.tri(rim[j], rim[k], low[j]);
        l.leafy.tri(rim[k], low[k], low[j]);
      });
    }
    /* 远处：每团云里垫一颗淡淡的软球，小点少了也还是一团 */
    if (far)
      for (const c of clouds)
        spun(l.leafy, {
          at: c.at.clone().add(new T.Vector3(0, -c.R * 0.5, 0)),
          dir: new T.Vector3(0, 1, 0),
          hub: c.at,
          luck: c.luck,
          line: [
            [0, 0],
            [c.R * 0.62, c.R * 0.45],
            [0, c.R * 1.05],
          ],
          around: 5,
          ink: (row) => blend(shade, one, row * 0.4),
        });
    basal(l.leafy, {
      n: 9,
      outline: SHAPES.spindle,
      long: H * 0.28,
      half: 0.17,
      lean: [0.2, 1.1],
      bow: 0.2,
      wide: 0.05,
      ink,
      detail,
      turn,
      seed: i + 59,
      rows: 4,
    });
  },
});

export default babysBreath;
