import { blend, ink } from "../../engine/kit/clay";
import { num, on, str } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { flat, slab, timber, vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { pole } from "./common";
import { heavy, prop } from "./prop";
import { bunting, choice, roam, suit, toggle, woods } from "./trinkets";
import type { Values } from "../../engine/things/types";
import { flutter } from "./cloth";

/** 滑道从顶上到地上走的线：坐标是（往前多远，多高） */
const run = (v: Values) => {
  const H = num(v, "high"),
    L = num(v, "long"),
    shape = str(v, "shape"),
    x0 = 0.16;
  return Array.from({ length: 15 }, (_, k): [number, number] => {
    const t = k / 14,
      /* 上头平一小段，中间陡，到底又平出去 */
      ease = t < 0.08 ? 0 : t > 0.86 ? 1 : (1 - Math.cos(((t - 0.08) / 0.78) * Math.PI)) / 2,
      drop = 0.35 * t + 0.65 * ease,
      bump = shape === "wave" ? 0.055 * Math.sin(Math.PI * 2 * t * 1.02) * Math.sin(Math.PI * t) : 0;
    return [x0 + L * t, 0.075 + (H - 0.075) * (1 - drop) + bump];
  });
};
/** 滑梯：一座小木台，前面一道滑道，后面一架梯子 */
const slide = prop({
  id: "slide",
  name: "滑梯",
  span: 0.8,
  habit: heavy(0.3, 4.6, 0.26),
  staging: { as: ["hero", "near"], mood: ["town", "garden", "village", "festival"], wide: 0.95 },
  knobs: [
    choice(
      "shape",
      "滑道",
      "smooth",
      [
        ["smooth", "一溜到底"],
        ["wave", "起伏的"],
      ],
      ["smooth", "wave"],
    ),
    choice(
      "roof",
      "台子上头",
      "none",
      [
        ["none", "敞着"],
        ["gable", "小尖顶"],
        ["flag", "插一面旗"],
        ["bunting", "拉着小旗"],
      ],
      ["none", "gable", "flag", "bunting", "flag", "bunting", "none", "gable"],
    ),
    roam(metres("high", "台子多高", 0.35, 1.1, 0.62, 0.02), [0.5, 0.78]),
    roam(metres("long", "滑道多长", 0.6, 1.8, 1.02, 0.02), [0.88, 1.24]),
    roam(metres("wide", "多宽", 0.24, 0.6, 0.34, 0.01), [0.3, 0.42]),
    roam(count("rungs", "几级", 2, 8, 4), [3, 5]),
    metres("thick", "木头多粗", 0.03, 0.09, 0.056, 0.002),
    toggle("rail", "台子有栏杆", true),
    ...suit(
      "paint:0:0",
      [
        ["#e0866f", "#f0c36c"],
        ["#e0866f", "#f0c36c"],
        ["#7fb0a4", "#f3e3bf"],
        ["#e9ba5c", "#7f9fc0"],
        ["#8aa6cc", "#f0b48c"],
        ["#c4d08a", "#e0866f"],
      ],
      colour("paint", "滑道的颜色", "#e0866f"),
      colour("trim", "滑道的边和顶", "#f0c36c"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 1, 0)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      H = num(v, "high"),
      W = num(v, "wide") / 2,
      T = num(v, "thick"),
      wood = woodInk(str(v, "wood")),
      paint = woodInk(str(v, "paint")),
      trim = woodInk(str(v, "trim")),
      bevel = plain ? 0.002 : 0.008,
      roof = str(v, "roof"),
      D = 0.17,
      line = run(v).filter((_, k) => !plain || k % 2 === 0),
      up = (W + T * 0.5) as number,
      tall = H + (roof === "gable" ? 0.52 : roof === "bunting" ? 0.46 : 0.24);
    /* 四根柱子，外撇一点 */
    for (const x of [-D, D])
      for (const s of [1, -1])
        timber(
          into,
          [vec(x * 1.12, -0.09, s * up * 1.08), vec(x, x > 0 && roof === "none" ? H + 0.2 : tall, s * up)],
          {
            wide: T,
            tall: T,
            colours: wood,
            seed: i * 7 + s + x * 10 + 3,
            bevel,
          },
        );
    /* 台面 */
    const n = plain ? 1 : 3;
    for (let k = 0; k < n; k++)
      timber(
        into,
        [
          vec(-D - 0.03 + ((D * 2 + 0.06) * (k + 0.5)) / n, H - 0.016, -up - 0.015),
          vec(-D - 0.03 + ((D * 2 + 0.06) * (k + 0.5)) / n, H - 0.016, up + 0.015),
        ],
        {
          wide: ((D * 2 + 0.06) / n) * 0.96,
          tall: 0.034,
          colours: wood,
          seed: i * 5 + k + 20,
          bevel: plain ? 0.002 : 0.006,
        },
      );
    for (const s of [1, -1]) {
      timber(into, [vec(-D, H * 0.42, s * up * 1.04), vec(D, H * 0.42, s * up * 1.04)], {
        wide: T * 0.7,
        tall: T * 0.7,
        colours: wood,
        seed: i + s + 30,
        bevel,
      });
      if (on(v, "rail"))
        for (const y of plain ? [0.19] : [0.1, 0.19])
          timber(into, [vec(-D - 0.02, H + y, s * up), vec(D + 0.02, H + y, s * up)], {
            wide: T * 0.62,
            tall: T * 0.78,
            colours: y > 0.15 ? trim : wood,
            seed: i + s + 33 + Math.round(y * 90),
            bevel,
          });
    }
    /* 滑道：一条弯木板，两边立着圆滚滚的边 */
    timber(
      into,
      line.map(([x, y]) => vec(x, y, 0)),
      { wide: W * 2, tall: 0.034, colours: paint, seed: i + 41, bevel: plain ? 0.002 : 0.007 },
    );
    for (const s of [1, -1])
      timber(
        into,
        line.map(([x, y]) => vec(x, y + 0.034, s * (W + 0.012))),
        { wide: 0.044, tall: 0.098, colours: trim, seed: i + 42 + s, bevel: plain ? 0.002 : 0.012 },
      );
    /* 滑道半腰一副撑脚 */
    const [mx, my] = line[Math.floor(line.length * 0.52)];
    for (const s of [1, -1])
      timber(into, [vec(mx + 0.02, -0.07, s * W * 0.95), vec(mx, my - 0.02, s * W * 0.72)], {
        wide: T * 0.72,
        tall: T * 0.72,
        colours: wood,
        seed: i + s + 50,
        bevel,
      });
    /* 梯子：斜靠在台子后面，两根扶手高出台面 */
    const rungs = num(v, "rungs"),
      foot = -D - 0.2 - H * 0.22,
      at = (t: number) => vec(foot + (-D - 0.03 - foot) * t, H * t, 0);
    for (const s of [1, -1])
      pole(into, at(-0.1).setZ(s * W * 0.82), at(1.06).setZ(s * W * 0.82), {
        from: T * 0.44,
        to: T * 0.4,
        colours: wood,
        seed: i * 3 + s + 60,
        detail,
        sides: 7,
      });
    for (let k = 0; k < rungs; k++) {
      const p = at((k + 0.75) / (rungs + 0.35));
      timber(into, [p.clone().setZ(-W * 0.92), p.clone().setZ(W * 0.92)], {
        wide: 0.07,
        tall: 0.028,
        colours: k % 2 ? wood : trim,
        seed: i * 3 + k + 70,
        bevel: plain ? 0.002 : 0.006,
      });
    }
    if (roof === "gable") {
      const y = tall - 0.01,
        peak = 0.17;
      for (const s of [1, -1])
        timber(
          into,
          [
            vec(-D - 0.09, y + peak * 0.5, s * (up * 0.56 + 0.028)),
            vec(D + 0.09, y + peak * 0.5, s * (up * 0.56 + 0.028)),
          ],
          {
            wide: Math.hypot(up + 0.09, peak) * 1.02,
            tall: 0.032,
            up: vec(0, up + 0.09, s * peak).normalize(),
            colours: paint,
            seed: i + s + 80,
            bevel: plain ? 0.002 : 0.009,
          },
        );
      timber(into, [vec(-D - 0.1, y + peak + 0.012, 0), vec(D + 0.1, y + peak + 0.012, 0)], {
        wide: 0.06,
        tall: 0.05,
        colours: trim,
        seed: i + 83,
        bevel: plain ? 0.002 : 0.01,
      });
      /* 山墙上一颗星 */
      if (!plain)
        slab(into, flat([D + 0.028, y + 0.012, 0], Math.PI / 2), {
          stuff: "plaster",
          face: ink("#fff0cf"),
          edge: ink("#fffaf0"),
          rim: Array.from({ length: 10 }, (_, k): [number, number] => {
            const a = (k / 10) * 6.283,
              q = k % 2 ? 0.02 : 0.042;
            return [-Math.sin(-a) * q, 0.035 + Math.cos(a) * q];
          }),
          thick: 0.012,
          bevel: 0.003,
          back: true,
          seed: 2,
        });
    } else if (roof === "flag") {
      const c = ink(str(v, "paint"));
      pole(into, vec(-D, tall - 0.02, up), vec(-D, tall + 0.3, up), {
        from: 0.013,
        colours: wood,
        seed: 4,
        detail: 2,
      });
      flutter(
        l.leafy,
        (u, q) =>
          vec(
            -D + 0.01 + u * 0.22,
            tall + 0.285 - q * 0.13 * (1 - u) - u * 0.065,
            up + 0.016 * Math.sin(u * 6),
          ),
        {
          nu: plain ? 1 : 4,
          nv: 1,
          colour: (u) => blend(c, ink("#fff0da"), u * 0.25),
          sway: 3,
          luck: 0.3,
          face: vec(0, 0.2, 1),
        },
      );
    } else if (roof === "bunting")
      for (const s of [1, -1])
        bunting(l, vec(-D, tall - 0.02, s * up), vec(D, tall - 0.02, s * up), {
          sag: 0.03,
          flags: 3,
          size: 0.1,
          inks: [str(v, "paint"), str(v, "trim"), "#fff1dc"],
          detail,
          seed: i + s,
        });
  },
  feet(v) {
    const H = num(v, "high"),
      W = num(v, "wide") / 2,
      L = num(v, "long"),
      foot = -0.37 - H * 0.22;
    return [
      ...[-0.19, 0.19].flatMap((x) =>
        [1, -1].map((s) => ({ x, z: s * (W + 0.05), rx: 0.05, rz: 0.05, bare: 0.08, dark: 0.45 })),
      ),
      { x: foot * 0.95, z: 0, rx: 0.08, rz: W, bare: 0.08, dark: 0.35 },
      /* 滑下来落脚的地方：踩秃了 */
      { x: 0.2 + L, z: 0, rx: 0.17, rz: W * 1.15, bare: 0.1, dark: 0.2 },
      { x: 0.16 + L * 0.72, z: 0, rx: L * 0.22, rz: W, clear: 0, trim: 0.7, dark: 0.35 },
      { x: 0, z: 0, rx: 0.2, rz: W, clear: 0, trim: 0.6, dark: 0.35 },
    ];
  },
  blocks(v) {
    const H = num(v, "high"),
      W = num(v, "wide") / 2,
      line = run(v),
      out: ReturnType<Parameters<typeof prop>[0]["blocks"]> = [
        { t: "slab", x: 0, z: 0, rx: 0.19, rz: W, yaw: 0, top: H },
        { t: "post", x: 0, z: 0, r: 0.15, top: H * 0.9 },
      ];
    /* 滑道分几段斜面，球放上去会滚下来 */
    for (let k = 0; k + 2 < line.length; k += 2) {
      const [a, b] = [line[k], line[k + 2]];
      out.push({
        t: "slab",
        x: (a[0] + b[0]) / 2,
        z: 0,
        rx: (b[0] - a[0]) / 2 + 0.01,
        rz: W,
        yaw: 0,
        top: (a[1] + b[1]) / 2 + 0.02,
        lean: (b[1] - a[1]) / (b[0] - a[0]),
      });
    }
    return out;
  },
});
export default rooted(slide, { at: 0.8 });
