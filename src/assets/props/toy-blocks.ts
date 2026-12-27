import * as T from "three";
import { blend, dice, ink, place, Solid } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { arch, flat, slab, type XY } from "../houses/slab";
import { LOOKS, looks, stand } from "../scenes/common";
import { hue, metres, pick } from "./dials";
import { rooted } from "./rooted";
import { turn } from "./turn";

/** 积木的样子：方块、长条、拱门、三角、圆柱、半圆 */
type Shape = "cube" | "long" | "arch" | "roof" | "pillar" | "half" | "cone";
/** 每块的宽和高，按一格（一块方块的边长）算 */
const SIZE: Record<Shape, [w: number, h: number]> = {
  cube: [1, 1],
  long: [2, 0.5],
  arch: [2, 1],
  roof: [1, 0.6],
  pillar: [0.8, 1.4],
  half: [1, 0.5],
  cone: [0.86, 1],
};
const orient = (p: XY[]) => {
  let a = 0;
  p.forEach(([x, y], k) => {
    const [u, w] = p[(k + 1) % p.length];
    a += x * w - u * y;
  });
  return a < 0 ? [...p].reverse() : p;
};
/** 一块积木，底面正中在 m 的原点，厚一格。漆面亮亮的，棱是圆的 */
const brick = (
  into: Solid,
  m: T.Matrix4,
  what: Shape,
  U: number,
  colour: string,
  seed: number,
  detail: Detail,
) => {
  const c = ink(colour),
    light = blend(c, ink("#fff8ea"), 0.4),
    edge = blend(c, ink("#fff8ea"), 0.55),
    deep = blend(c, ink("#5c4668"), 0.28),
    plain = detail === 2,
    [w, h] = SIZE[what].map((q) => q * U),
    b = plain ? 0 : U * 0.055,
    D = U * (what === "long" ? 0.96 : 0.92),
    one = new Solid();
  if (what === "pillar" || what === "cone") {
    turn(
      {
        steps:
          what === "cone"
            ? [
                { r: w * 0.46, y: 0 },
                { r: w * 0.5, y: U * 0.05 },
                { r: w * 0.5, y: U * 0.1 },
                { r: w * 0.09, y: h * 0.94, edge: b },
                { r: 0, y: h },
              ]
            : [
                { r: w * 0.46, y: 0 },
                { r: w * 0.5, y: U * 0.05 },
                { r: w * 0.5, y: h - U * 0.05 },
                { r: w * 0.45, y: h, edge: b * 0.5 },
                { r: 0, y: h },
              ],
        sides: plain ? 7 : 12,
        rib: 0,
        wobble: 0.004,
        face: (n) =>
          n.y > 0.8 ? light : n.y < -0.5 ? deep : blend(c, light, Math.max(0, n.x * 0.35 + n.y * 0.4)),
        edge: () => edge,
        stuff: "plaster",
        round: 0.85,
        seed,
        detail,
      },
      one,
    );
    into.add(one, m);
    return;
  }
  const rims: XY[][] = [];
  if (what === "arch") {
    /* 拱门：左右两只脚、上面一道拱。切成几块凸的，拼起来中间空着 */
    const R = U * 0.52,
      n = plain ? 3 : 6;
    rims.push(
      [
        [-w / 2, 0],
        [-R, 0],
        [-R, R * 0.12],
        [-w / 2, R * 0.12],
      ],
      [
        [R, 0],
        [w / 2, 0],
        [w / 2, R * 0.12],
        [R, R * 0.12],
      ],
    );
    for (let k = 0; k < n; k++) {
      const [a0, a1] = [k, k + 1].map((q) => Math.PI * (1 - q / n)),
        inn = (a: number): XY => [Math.cos(a) * R, R * 0.12 + Math.sin(a) * R * 1.02],
        out = (a: number): XY => {
          const x = Math.cos(a),
            y = Math.sin(a),
            f = Math.min(w / 2 / Math.max(1e-5, Math.abs(x)), (h - R * 0.12) / Math.max(1e-5, y));
          return [x * f, R * 0.12 + y * f];
        },
        corner = Math.atan2(h - R * 0.12, w / 2),
        pts = [inn(a0), inn(a1), out(a1)];
      /* 外框的直角落在这一段里，就多一个点 */
      if (a0 > Math.PI - corner && a1 < Math.PI - corner) pts.push([-w / 2, h]);
      if (a0 > corner && a1 < corner) pts.push([w / 2, h]);
      pts.push(out(a0));
      rims.push(pts);
    }
  } else if (what === "roof")
    rims.push([
      [-w / 2, 0],
      [w / 2, 0],
      [0, h],
    ]);
  else if (what === "half")
    rims.push(arch(w, w / 2 + 0.0001, plain ? 4 : 9).filter(([, y], k) => k > 1 || y === 0));
  else
    rims.push([
      [-w / 2, 0],
      [w / 2, 0],
      [w / 2, h],
      [-w / 2, h],
    ]);
  for (const s of [1, -1])
    for (const rim of rims)
      slab(one, flat([0, 0, 0], s > 0 ? 0 : Math.PI), {
        stuff: "plaster",
        face: blend(c, light, 0.12),
        edge,
        side: c,
        rim: orient(s > 0 ? rim : rim.map(([x, y]): XY => [-x, y])),
        from: 0,
        thick: D / 2,
        bevel: what === "arch" ? 0 : b,
        soft: what === "arch" ? 0 : undefined,
        seed,
      });
  /* 方块正面印一个小图：圆、三角、星，两面都有 */
  if (what === "cube" && !detail) {
    const q = U * 0.27,
      kind = seed % 3,
      pts: XY[] =
        kind === 0
          ? Array.from({ length: 12 }, (_, k): XY => [
              Math.cos(k * 0.5236) * q,
              U / 2 + Math.sin(k * 0.5236) * q,
            ])
          : kind === 1
            ? [
                [-q, U / 2 - q * 0.8],
                [q, U / 2 - q * 0.8],
                [0, U / 2 + q],
              ]
            : [
                [-q, U / 2],
                [0, U / 2 - q],
                [q, U / 2],
                [0, U / 2 + q],
              ];
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      slab(one, flat([Math.sin(a) * (a % Math.PI ? w / 2 : D / 2), 0, Math.cos(a) * (D / 2)], a), {
        stuff: "plaster",
        face: ink("#fff3dc"),
        rim: pts,
        from: 0.0008,
        thick: 0.0008,
        bevel: 0,
        thin: true,
      });
  }
  into.add(one, m);
};

/** 搭成什么：每块是什么、在第几格（x、y 按格子算）、第几种颜色、转多少度、往前往后几格 */
type Piece = [what: Shape, x: number, y: number, hue: number, turn?: number, z?: number];
const BUILDS: Record<string, Piece[]> = {
  /** 一座小城门：两根柱子夹着拱门，顶上几只尖角 */ castle: [
    ["cube", -1.55, 0, 0, 3],
    ["cube", 1.55, 0, 2, -4],
    ["arch", 0, 0, 3],
    ["cube", -1.52, 1, 1, -5],
    ["cube", 1.54, 1, 4, 4],
    ["long", 0, 1, 0, 1],
    ["cone", -1.54, 2, 2],
    ["cone", 1.53, 2, 0],
    ["half", 0, 1.5, 4, 0],
    ["pillar", 2.6, 0, 3, 0, 0.7],
  ],
  /** 歪歪的一摞，越高越小心 */ tower: [
    ["long", 0, 0, 2, 6],
    ["cube", -0.42, 0.5, 0, -6],
    ["cube", 0.6, 0.5, 3, 8],
    ["long", 0.06, 1.5, 1, -8],
    ["cube", 0.1, 2, 4, 14],
    ["pillar", 0.1, 3, 0],
    ["roof", 0.1, 4.4, 2, 10],
    ["half", 1.75, 0, 3, 20, 0.5],
    ["cube", -1.7, 0, 4, -24, 0.55],
  ],
  /** 一座小房子，门口一棵树 */ cottage: [
    ["cube", -0.52, 0, 1, 1],
    ["cube", 0.52, 0, 1, -1],
    ["roof", -0.52, 1, 0, 1],
    ["roof", 0.52, 1, 0, -1],
    ["pillar", -1.75, 0, 2, 0, 0.2],
    ["cone", -1.75, 1.4, 3, 0, 0.2],
    ["cube", 1.95, 0, 4, 22, 0.3],
    ["half", 1.95, 1, 2, 12, 0.3],
  ],
  /** 刚推倒的，散了一地 */ scatter: [
    ["cube", -0.9, 0, 0, 24],
    ["cube", 0.3, 0, 2, -12, -0.35],
    ["roof", 0.34, 1, 4, -16, -0.35],
    ["arch", 0.6, 0, 3, 16, 0.95],
    ["cone", -1.0, 1, 1, 0],
    ["half", -0.35, 0, 4, 40, 1.05],
    ["pillar", 1.9, 0, 1, 0, 0.1],
    ["long", -1.9, 0, 3, 62, 0.8],
  ],
};
/** 几套颜色：柔和的彩漆、偏暖的、木头本色夹一点漆 */
const SETS: string[][] = [
  ["#e0786a", "#f0c869", "#7fae9c", "#7fa3c6", "#f3dfc0"],
  ["#d99a7c", "#edcf98", "#a9bf8c", "#c98a86", "#f6ead2"],
  ["#d9b384", "#c4925f", "#e9cfa4", "#8fb0a6", "#d98b76"],
  ["#c9a7d0", "#8fb8c9", "#f3c6b6", "#efd894", "#a5c7a0"],
];

/** 积木：搭成城门、歪歪的塔、小房子，或者散了一地 */
const toyBlocks: Asset = {
  id: "toy-blocks",
  name: "积木",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 1,
  sways: true,
  habit: { give: 0.8, hz: 5.6, hush: 0.24, rustle: 0, stiff: true },
  staging: { as: ["near"], mood: ["garden", "festival", "village", "town"], wide: 0.38 },
  knobs: [
    pick("build", "搭成什么", {
      castle: "小城门",
      tower: "歪歪的塔",
      cottage: "小房子",
      scatter: "散了一地",
    }),
    metres("unit", "一块多大", [0.06, 0.18], 0.11, [0.095, 0.125], 0.005),
    ...["第一种漆", "第二种漆", "第三种漆", "第四种漆", "第五种漆"].map((name, k) =>
      hue(
        "abcde"[k],
        name,
        SETS.map((s) => s[k]),
        "paint",
      ),
    ),
  ],
  pieces: (v) =>
    looks("toy-blocks", v, (l, i, detail) => {
      const U = num(v, "unit"),
        r = dice(i * 53 + 7),
        list = BUILDS[str(v, "build")],
        flip = i % 2 ? -1 : 1;
      list.forEach(([what, x, y, tone, deg = 0, z = 0], k) => {
        const colour = str(v, "abcde"[(tone + (i >> 1)) % 5]),
          p: [number, number, number] = [x * U * flip, y * U - (y ? 0 : 0.003), z * U];
        brick(
          l.solid,
          place(p, ((deg * flip + r.of(-3, 3)) * Math.PI) / 180),
          what,
          U,
          colour,
          k + i,
          detail,
        );
      });
    }),
  lay(site, v) {
    const r = dice(site.seed * 73 + 3),
      U = num(v, "unit"),
      flip = (site.seed % LOOKS) % 2 ? -1 : 1,
      feet: Foot[] = [],
      blocks: Block[] = [];
    for (const [what, x, y, , , z = 0] of BUILDS[str(v, "build")]) {
      const [w, h] = SIZE[what];
      if (!y) feet.push({ x: x * U * flip, z: z * U, rx: w * U * 0.52, rz: U * 0.5, bare: 0.05, dark: 0.45 });
      blocks.push({ t: "post", x: x * U * flip, z: z * U, r: Math.min(w, 1.1) * U * 0.55, top: (y + h) * U });
    }
    return stand(site, 0.4, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], r.of(-0.15, 0.15)),
          lie: true,
          tint: r.of(0.97, 1.03),
        },
      ],
      feet,
      blocks,
    });
  },
};

export default rooted(toyBlocks);
