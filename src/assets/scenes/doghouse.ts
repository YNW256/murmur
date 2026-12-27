import { blend, ink, place, smooth } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { arch, band, flat, slab, timber, vec, wooden, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { heavy, prop, squareFeet, squareHem } from "./prop";
import { body, choice, cushion, donut, roam, suit, woods } from "./trinkets";

/** 一根骨头：中间细，两头各鼓出两个疙瘩。平着画好的轮廓 */
const boneRim = (k: number): XY[] => {
  const right: XY[] = [[0.42, -0.17]];
  for (const [cx, cy, from, to] of [
    [0.8, -0.27, -2.9, 0.5],
    [0.8, 0.27, -0.5, 2.9],
  ])
    for (let i = 0; i <= 5; i++) {
      const a = from + ((to - from) * i) / 5;
      right.push([cx + Math.cos(a) * 0.29, cy + Math.sin(a) * 0.29]);
    }
  right.push([0.42, 0.17]);
  return [...right, ...right.map(([x, y]): XY => [-x, -y])].map(([x, y]): XY => [x * k, y * k]);
};

/** 狗屋：矮矮胖胖一间小木屋，圆拱门洞，门上一块骨头牌子 */
const doghouse = prop({
  id: "doghouse",
  name: "狗屋",
  span: 0.5,
  habit: heavy(0.35, 5, 0.3),
  staging: { as: ["near"], mood: ["village", "farm", "town"], wide: 0.5 },
  knobs: [
    choice(
      "roof",
      "屋顶",
      "boards",
      [
        ["boards", "木板的"],
        ["shake", "一排排木瓦"],
        ["straw", "厚厚的草顶"],
        ["round", "圆拱的"],
      ],
      ["boards", "shake", "straw", "round"],
    ),
    choice(
      "wall",
      "墙",
      "level",
      [
        ["level", "横着的木板"],
        ["upright", "竖着的木板"],
      ],
      ["level", "upright"],
    ),
    roam(metres("wide", "多宽", 0.34, 0.9, 0.54, 0.02), [0.48, 0.66]),
    roam(metres("deep", "多深", 0.34, 1.1, 0.6, 0.02), [0.52, 0.76]),
    roam(metres("tall", "墙多高", 0.2, 0.6, 0.33, 0.01), [0.28, 0.38]),
    roam(
      { t: "num", key: "pitch", name: "屋顶多陡", min: 15, max: 60, step: 1, at: 38, u: "度", d: 0 },
      [30, 48],
    ),
    roam(metres("eave", "屋檐多宽", 0.02, 0.2, 0.09, 0.005), [0.06, 0.12]),
    choice(
      "sign",
      "门上",
      "bone",
      [
        ["bone", "一块骨头牌"],
        ["none", "没有"],
      ],
      ["none", "bone", "bone"],
    ),
    choice(
      "yard",
      "门口放着",
      "bowl",
      [
        ["bowl", "食盆和骨头"],
        ["ball", "一只皮球"],
        ["mat", "晒着的小垫子"],
        ["none", "空着"],
      ],
      ["ball", "bowl", "bowl", "mat"],
    ),
    ...suit(
      "paint:0:4",
      [
        ["#d97f68", "#f4e4c8"],
        ["#d97f68", "#f4e4c8"],
        ["#7fa9a0", "#f6ecd4"],
        ["#7f97bd", "#f3e9d8"],
        ["#c99a5c", "#e8d3ae"],
        ["#8fa873", "#f5ebcf"],
      ],
      colour("roofInk", "屋顶的颜色", "#d97f68"),
      colour("trim", "门框和封边", "#f4e4c8"),
    ),
    roam(colour("wood", "木头", "#c4916a"), woods("#c4916a", 0, 4)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      H = num(v, "tall"),
      E = num(v, "eave"),
      wood = woodInk(str(v, "wood")),
      trim = woodInk(str(v, "trim")),
      top = woodInk(str(v, "roofInk")),
      dark = ink("#5a433d"),
      roof = str(v, "roof"),
      round = roof === "round",
      rise = round ? W * 0.92 : W * Math.tan((num(v, "pitch") * Math.PI) / 180),
      floor = 0.045,
      /* 屋顶的横截面上走到几成：0 是左檐，1 是右檐 */
      crest = (t: number): XY => {
        if (round) {
          const a = Math.PI * (1 - t);
          return [Math.cos(a) * W, H + Math.sin(a) * rise];
        }
        const x = (t * 2 - 1) * W;
        return [x, H + rise * (1 - Math.abs(x) / W)];
      },
      bits = round ? (plain ? 6 : 12) : 2,
      /* 前后山墙的轮廓 */
      gable: XY[] = [
        [-W, floor],
        [W, floor],
        ...Array.from({ length: bits + 1 }, (_, k): XY => {
          const [x, y] = crest(1 - k / bits);
          return [x, y];
        }),
      ];
    /* 底下两根垫木 */
    for (const s of [1, -1])
      timber(into, [vec(s * W * 0.72, 0.008, -D * 0.98), vec(s * W * 0.72, 0.008, D * 1.02)], {
        wide: 0.075,
        tall: 0.085,
        colours: wood,
        seed: i + s + 3,
        bevel: plain ? 0.002 : 0.009,
      });
    /* 前后两面墙，再贴上一条条木板 */
    for (const z of [1, -1]) {
      const wrap = flat([0, 0, z * (D - 0.02)], z > 0 ? 0 : Math.PI);
      slab(into, wrap, { ...wooden(wood, 0.3), rim: gable, thick: 0.02, bevel: 0, seed: i + z + 5 });
      if (plain) continue;
      const step = 0.088,
        level = str(v, "wall") === "level";
      if (level)
        for (let y = floor; y < H + rise - 0.02; y += step) {
          const y1 = Math.min(y + step, H + rise - 0.012),
            half = (q: number) =>
              q <= H
                ? W
                : round
                  ? W * Math.sqrt(Math.max(0, 1 - ((q - H) / rise) ** 2))
                  : W * (1 - (q - H) / rise),
            [a, b] = [half(y), Math.max(0.004, half(y1))];
          slab(into, wrap, {
            ...wooden(wood, ((Math.round(y * 100) * 7 + i) % 10) / 10),
            rim: [
              [-a, y + 0.002],
              [a, y + 0.002],
              [b, y1 - 0.002],
              [-b, y1 - 0.002],
            ],
            from: 0.02,
            thick: 0.016,
            bevel: 0.0045,
            level: true,
            seed: Math.round(y * 100) + i,
          });
        }
      else {
        const m = Math.round((W * 2) / 0.09),
          w = (W * 2) / m;
        for (let k = 0; k < m; k++) {
          const [a, b] = [-W + w * k + 0.002, -W + w * (k + 1) - 0.002],
            y = (x: number) =>
              (round
                ? H + rise * Math.sqrt(Math.max(0, 1 - (x / W) ** 2))
                : H + rise * (1 - Math.abs(x) / W)) - 0.006;
          slab(into, wrap, {
            ...wooden(wood, ((k * 7 + i * 3) % 10) / 10),
            rim:
              a < 0 && b > 0
                ? [
                    [a, floor],
                    [b, floor],
                    [b, y(b)],
                    [0, y(0)],
                    [a, y(a)],
                  ]
                : [
                    [a, floor],
                    [b, floor],
                    [b, y(b)],
                    [a, y(a)],
                  ],
            from: 0.02,
            thick: 0.016,
            bevel: 0.0045,
            seed: k + i,
          });
        }
      }
    }
    /* 两边的墙 */
    for (const s of [1, -1]) {
      const m = plain ? 1 : Math.max(2, Math.round((H - floor) / 0.088));
      for (let k = 0; k < m; k++) {
        const h = (H - floor) / m;
        timber(
          into,
          [vec(s * (W - 0.004), floor + h * (k + 0.5), -D), vec(s * (W - 0.004), floor + h * (k + 0.5), D)],
          {
            wide: 0.032,
            tall: h * 0.97,
            colours: wood,
            seed: i * 5 + k + s * 9 + 20,
            bevel: plain ? 0.001 : 0.005,
          },
        );
      }
      for (const z of [1, -1])
        timber(
          into,
          [
            vec(s * (W + 0.004), floor - 0.02, z * (D + 0.004)),
            vec(s * (W + 0.004), H + 0.01, z * (D + 0.004)),
          ],
          {
            wide: 0.052,
            tall: 0.052,
            colours: trim,
            seed: i + s + z + 40,
            bevel: plain ? 0.002 : 0.008,
          },
        );
    }
    /* 门洞：圆拱，里面黑黑的，外面一圈浅色门框 */
    const dw = Math.min(W * 1.02, 0.31),
      dh = Math.min(H * 0.98 + rise * 0.12, dw * 1.35),
      front = flat([0, floor - 0.004, D + 0.0175], 0),
      hole = arch(dw, dh, plain ? 5 : 10);
    slab(into, front, {
      stuff: "plaster",
      face: dark,
      edge: dark,
      side: dark,
      rim: hole,
      from: 0,
      thick: 0.001,
      bevel: 0,
      thin: true,
      open: (_, y) => 0.35 + 0.25 * smooth(dh, 0, y),
    });
    /* 门洞里露出来的一角垫子 */
    if (!plain)
      slab(into, front, {
        stuff: "plaster",
        face: ink(str(v, "roofInk")).multiplyScalar(0.62),
        rim: [
          [-dw * 0.46, 0],
          [dw * 0.46, 0],
          [dw * 0.42, dh * 0.13],
          [0, dh * 0.17],
          [-dw * 0.42, dh * 0.13],
        ],
        from: 0.001,
        thick: 0.001,
        bevel: 0,
        thin: true,
      });
    band(into, front, [...hole.slice(1), hole[0]], {
      ...wooden(trim, 0.6),
      wide: 0.034,
      thick: 0.024,
      bevel: plain ? 0 : 0.006,
      seed: 7,
    });
    /* 屋顶 */
    const [z0, z1] = [-D - E, D + E];
    if (round) {
      /* 圆拱顶：一条条木板弯着排过去 */
      const m = plain ? 6 : 9;
      for (let k = 0; k < m; k++) {
        const a = Math.PI * (1.06 - (1.12 * (k + 0.5)) / m),
          n = vec(Math.cos(a), Math.sin(a) * (rise / W), 0).normalize(),
          p = vec(Math.cos(a) * (W + 0.016), H + Math.sin(a) * (rise + 0.016), 0);
        timber(into, [p.clone().setZ(z0), p.clone().setZ(z1)], {
          wide: ((Math.PI * W * 1.12) / m) * 1.06,
          tall: 0.034,
          up: n,
          colours: top,
          seed: i * 3 + k + 50,
          bevel: plain ? 0.002 : 0.008,
        });
      }
    } else {
      const long = Math.hypot(W + E * 0.8, rise + (E * 0.8 * rise) / W),
        dir = (s: number) => vec(s * W, -rise, 0).normalize(),
        up = (s: number) => vec(s * rise, W, 0).normalize(),
        peak = vec(0, H + rise, 0);
      for (const s of [1, -1]) {
        if (roof === "boards" || plain) {
          const m = plain ? 1 : 4;
          for (let k = 0; k < m; k++) {
            /* 从檐口往上，一块压着一块 */
            const t = long * (1 - (k + 0.5) / m),
              p = peak
                .clone()
                .addScaledVector(dir(s), t)
                .addScaledVector(up(s), 0.026 + (roof === "straw" ? 0.02 : 0));
            timber(into, [p.clone().setZ(z0), p.clone().setZ(z1)], {
              wide: (long / m) * 1.12,
              tall: roof === "straw" ? 0.075 : 0.032,
              up: up(s)
                .addScaledVector(dir(s), plain ? 0 : -0.1)
                .normalize(),
              colours: roof === "straw" ? woodInk("#dcb568") : top,
              seed: i * 3 + k + s * 7 + 50,
              bevel: plain ? 0.002 : 0.008,
            });
          }
        } else if (roof === "shake") {
          const rows = 4,
            each = Math.round((z1 - z0) / 0.115);
          for (let k = 0; k < rows; k++)
            for (let j = 0; j < each; j++) {
              const w = (z1 - z0) / each,
                t = long * (1 - (k + 0.5) / rows),
                z = z0 + w * (j + 0.5 + (k % 2 ? 0.18 : -0.18)),
                luck = ((k * 5 + j * 3 + i) % 7) / 7,
                p = peak
                  .clone()
                  .addScaledVector(dir(s), t + (luck - 0.5) * 0.014)
                  .addScaledVector(up(s), 0.022 + k * 0.001);
              timber(
                into,
                [
                  p
                    .clone()
                    .addScaledVector(dir(s), (-long / rows) * 0.66)
                    .setZ(z),
                  p
                    .clone()
                    .addScaledVector(dir(s), (long / rows) * 0.58)
                    .addScaledVector(up(s), 0.014)
                    .setZ(z),
                ],
                {
                  wide: w * 0.95,
                  tall: 0.024,
                  up: up(s),
                  colours: {
                    ...top,
                    base:
                      "#" +
                      blend(ink(top.base), ink(luck > 0.5 ? top.light : top.shade), 0.22).getHexString(),
                  },
                  seed: k * 9 + j + s,
                  bevel: 0.0055,
                },
              );
            }
        } else {
          /* 草顶：两大片厚厚的，檐口齐齐剪平，压着几道绳 */
          const m = 3;
          for (let k = 0; k < m; k++) {
            const t = long * (1 - (k + 0.5) / m),
              p = peak
                .clone()
                .addScaledVector(dir(s), t)
                .addScaledVector(up(s), 0.045 + k * 0.004);
            timber(into, [p.clone().setZ(z0 - 0.01), p.clone().setZ(0), p.clone().setZ(z1 + 0.01)], {
              wide: (long / m) * 1.24,
              tall: 0.088,
              up: up(s).addScaledVector(dir(s), -0.13).normalize(),
              colours: { base: k % 2 ? "#e2bd70" : "#d6ac5c", light: "#f4dc9c", shade: "#a97b40" },
              seed: i * 3 + k + s * 7 + 50,
              bevel: 0.022,
            });
          }
        }
      }
      /* 屋脊 */
      const straw = roof === "straw";
      timber(
        into,
        [
          vec(0, H + rise + (straw ? 0.085 : 0.042), z0 - 0.012),
          vec(0, H + rise + (straw ? 0.085 : 0.042), z1 + 0.012),
        ],
        {
          wide: straw ? 0.14 : 0.075,
          tall: straw ? 0.07 : 0.045,
          colours: straw ? woodInk("#c99a55") : trim,
          seed: i + 80,
          bevel: plain ? 0.002 : straw ? 0.02 : 0.01,
        },
      );
      /* 山墙上的封檐板 */
      if (!plain && !straw)
        for (const s of [1, -1])
          timber(
            into,
            [
              peak
                .clone()
                .addScaledVector(up(s), 0.004)
                .setZ(z1 - 0.004),
              peak
                .clone()
                .addScaledVector(dir(s), long)
                .addScaledVector(up(s), 0.004)
                .setZ(z1 - 0.004),
            ],
            {
              wide: 0.026,
              tall: 0.05,
              up: up(s),
              colours: trim,
              seed: i + s + 85,
              bevel: 0.006,
            },
          );
    }
    if (str(v, "sign") === "bone") {
      const y = Math.min(floor + dh + 0.052, H + rise * 0.62);
      slab(into, flat([0, y, D + 0.036], 0.0), {
        stuff: "plaster",
        face: ink("#fff6e4"),
        edge: ink("#ffffff"),
        side: ink("#d8c3a6"),
        rim: boneRim(Math.min(0.075, W * 0.24)),
        thick: 0.016,
        bevel: plain ? 0 : 0.004,
        seed: 3,
      });
    }
    /* 门口的 */
    const yard = str(v, "yard"),
      side = i % 2 ? 1 : -1,
      fx = side * (W * 0.85),
      fz = D + E + 0.13;
    if (yard === "bowl") {
      const c = ink(str(v, "roofInk"));
      turn(
        {
          steps: [
            { r: 0.088, y: 0 },
            { r: 0.074, y: 0.05, edge: 0.004 },
            { r: 0.06, y: 0.05 },
            { r: 0.05, y: 0.03, tag: "in", edge: 0 },
            { r: 0.001, y: 0.036, tag: "food", edge: 0 },
          ],
          sides: plain ? 7 : 14,
          rib: 0,
          wobble: 0.01,
          bend: (p) => p.add(vec(fx, 0, fz)),
          face: (n, _p, luck, tag) =>
            tag === "in" || tag === "food"
              ? ink("#a5714f").multiplyScalar(0.9 + luck * 0.25)
              : blend(c, ink("#fff4e4"), smooth(0, 1, n.y) * 0.4),
          edge: () => blend(c, ink("#fff4e4"), 0.55),
          stuff: "plaster",
          round: 0.8,
          seed: 4,
          detail,
        },
        into,
      );
      if (!plain)
        slab(
          into,
          (x, y) => ({
            o: vec(fx - side * 0.2 + x, 0.012, fz + 0.05 - y),
            X: vec(1, 0, 0),
            Y: vec(0, 0, -1),
            N: vec(0, 1, 0),
          }),
          {
            stuff: "plaster",
            face: ink("#fdf2dd"),
            edge: ink("#ffffff"),
            side: ink("#d8c3a6"),
            rim: boneRim(0.062),
            thick: 0.02,
            bevel: 0.006,
            seed: 3,
          },
        );
    } else if (yard === "ball") {
      const c = [ink(str(v, "roofInk")), ink("#fff2dc")];
      body(into, place([fx, 0.066, fz], 0.4, 1, 0.3, 0.4), {
        long: 0.14,
        rows: plain ? 4 : 8,
        around: plain ? 6 : 10,
        line: (t) => [0.07 * Math.sin(Math.PI * t) ** 0.5, 0.07 * Math.sin(Math.PI * t) ** 0.5, 0],
        ink: (n, t) => blend(c[t > 0.36 && t < 0.64 ? 1 : 0], ink("#fff8ea"), smooth(0.2, 1, n.y) * 0.3),
      });
      donut(into, place([fx, 0.066, fz], 0.4, 1, 0.3, 0.4 + Math.PI / 2), {
        R: 0.066,
        r: 0.005,
        bits: plain ? 6 : 12,
        around: 3,
        ink: () => c[1],
      });
    } else if (yard === "mat")
      cushion(
        into,
        place([fx * 0.7, 0.028, fz + 0.03], 0.2 * side),
        [0.3, 0.06, 0.2],
        str(v, "roofInk"),
        detail,
        "#fff1dc",
      );
  },
  feet(v) {
    const W = num(v, "wide") / 2,
      D = num(v, "deep") / 2;
    return [
      ...squareFeet(W * 0.98, D * 0.98, { hull: "box" }),
      { x: 0, z: D + 0.14, rx: W * 0.75, rz: 0.12, bare: 0.1, dark: 0.15, door: true },
    ];
  },
  hem: (v) => ({
    ...squareHem(num(v, "wide") / 2 + 0.03, num(v, "deep") / 2 + 0.03)!,
    gaps: [{ x: 0, z: num(v, "deep") / 2 + 0.06, rx: num(v, "wide") * 0.36, rz: 0.14 }],
  }),
  blocks(v) {
    const W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      H = num(v, "tall");
    return [-0.5, 0.5].map((t) => ({
      t: "post" as const,
      x: 0,
      z: t * D,
      r: Math.max(W, D * 0.6),
      top: H * 1.35,
    }));
  },
});
export default rooted(doghouse, { at: 0.9 });
