import * as T from "three";
import { blend, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { flat, slab, type XY } from "../houses/slab";
import { vec } from "../scenes/common";
import { turn } from "./turn";
import { paintOf } from "./parts";

/* 花园里的几样家什：铲子、耙子、锄头、扫帚、小铲、手套。都是柄朝下、头朝上地做，脚在原点 */

export const TOOLS = ["shovel", "rake", "hoe", "broom", "spade"] as const;
export type Tool = (typeof TOOLS)[number];
const HANDLE: WoodInk = { base: "#c89a6c", light: "#e8c598", shade: "#96704f" },
  STEEL: WoodInk = { base: "#9a9995", light: "#cfccc2", shade: "#6d6b72" };
/** 一样长柄的家什。long 是连头一共多高 */
export const tool = (
  into: Solid,
  m: T.Matrix4,
  what: Tool,
  long: number,
  detail: Detail,
  o: { paint?: string; seed?: number } = {},
) => {
  const plain = detail === 2,
    one = new Solid(),
    head = o.paint ? paintOf(o.paint) : STEEL,
    rod = (path: T.Vector3[], r: number, c: WoodInk, stuff: "wood" | "plaster" = "plaster", rows = 1) =>
      limb(
        { path, radius: () => r, around: plain ? 4 : 6, rows, colours: c, stuff, cap: true, seed: o.seed },
        one,
      ),
    blade = (rim: XY[], y: number, thick = 0.012, bend = -0.1) => {
      const b = new Solid();
      slab(b, flat([0, 0, 0], 0), {
        stuff: "plaster",
        face: ink(head.base),
        edge: ink(head.light),
        side: ink(head.shade),
        rim,
        from: -thick / 2,
        thick,
        bevel: plain ? 0 : 0.0035,
        back: true,
        puff: 0.004,
      });
      one.add(b, place([0, y, 0], 0, 1, bend));
    },
    neck = long - (what === "broom" ? 0.2 : what === "rake" ? 0.05 : what === "hoe" ? 0.06 : 0.19);
  rod([vec(0, 0, 0), vec(0.002, neck * 0.5, 0), vec(0, neck, 0)], 0.0125, HANDLE, "wood", plain ? 1 : 4);
  if (what === "shovel" || what === "spade") {
    rod([vec(0, neck - 0.06, 0), vec(0, neck + 0.02, 0)], 0.0165, head);
    const w = what === "spade" ? 0.06 : 0.066,
      h = 0.175;
    blade(
      what === "spade"
        ? [
            [-w * 0.96, 0],
            [w * 0.96, 0],
            [w, h * 0.7],
            [w * 0.8, h],
            [-w * 0.8, h],
            [-w, h * 0.7],
          ]
        : [
            [-w * 0.72, 0],
            [w * 0.72, 0],
            [w, h * 0.24],
            [w * 0.98, h * 0.56],
            [w * 0.55, h * 0.88],
            [0, h],
            [-w * 0.55, h * 0.88],
            [-w * 0.98, h * 0.56],
            [-w, h * 0.24],
          ],
      neck + 0.012,
    );
  } else if (what === "rake") {
    rod([vec(0, neck - 0.05, 0), vec(0, neck + 0.02, 0)], 0.0155, head);
    rod([vec(-0.115, neck + 0.03, 0), vec(0.115, neck + 0.03, 0)], 0.0105, head);
    const n = plain ? 4 : 7;
    for (let k = 0; k < n; k++) {
      const x = -0.108 + (0.216 * k) / (n - 1);
      rod(
        [vec(x, neck + 0.03, 0), vec(x, neck + 0.028, 0.03), vec(x, neck + 0.012, 0.056)],
        0.0058,
        head,
        "plaster",
        detail ? 1 : 3,
      );
    }
  } else if (what === "hoe") {
    rod(
      [vec(0, neck - 0.04, 0), vec(0, neck + 0.03, 0), vec(0, neck + 0.045, 0.03)],
      0.013,
      head,
      "plaster",
      3,
    );
    const b = new Solid(),
      w = 0.062;
    slab(b, flat([0, 0, 0], 0), {
      stuff: "plaster",
      face: ink(head.base),
      edge: ink(head.light),
      side: ink(head.shade),
      rim: [
        [-w, 0],
        [w, 0],
        [w * 0.62, 0.082],
        [-w * 0.62, 0.082],
      ],
      from: -0.005,
      thick: 0.01,
      bevel: plain ? 0 : 0.003,
      back: true,
    });
    one.add(b, place([0, neck + 0.05, 0.028], 0, 1, Math.PI * 0.56));
  } else {
    /* 扫帚：一把扎紧的草，底下散开（头朝上放，就是上头散开） */
    const straw = ink("#e0b867"),
      light = ink("#f3d993"),
      deep = ink("#a97a45");
    turn(
      {
        steps: [
          { r: 0.018, y: neck - 0.03 },
          { r: 0.03, y: neck, edge: 0, tag: "tie" },
          { r: 0.034, y: neck + 0.022, edge: 0 },
          { r: 0.05, y: neck + 0.08, edge: 0 },
          { r: 0.07, y: neck + 0.2, edge: 0.003 },
          { r: 0.05, y: neck + 0.186, rib: 0 },
          { r: 0, y: neck + 0.19 },
        ],
        sides: plain ? 6 : 13,
        rib: 0.002,
        groove: 0.005,
        seam: deep,
        wobble: 0.05,
        bend: (p, k, j) => {
          p.z *= 0.62;
          if (k === 4) p.y += ((j * 7) % 5) * 0.005;
        },
        face: (n, _p, luck, tag) =>
          tag === "tie"
            ? ink(o.paint ?? "#c4695b")
            : blend(blend(straw, light, luck * 0.6), deep, smooth(0.1, -0.8, n.x) * 0.3),
        edge: () => light,
        stuff: "plaster",
        stave: true,
        round: 0.4,
        seed: o.seed ?? 2,
        detail,
      },
      one,
    );
  }
  into.add(one, m);
};
/** 一把小铲：短柄朝 -y，尖朝 +y，躺着放的时候用 m 放倒 */
export const trowel = (into: Solid, m: T.Matrix4, k: number, colour: string, detail: Detail) => {
  const one = new Solid(),
    grip = paintOf(colour);
  limb(
    {
      path: [vec(0, -0.1, 0), vec(0, -0.05, 0.004), vec(0, -0.01, 0)],
      radius: (t) => 0.0115 + 0.003 * Math.sin(t * 3.1),
      around: detail === 2 ? 4 : 7,
      rows: detail ? 2 : 5,
      colours: grip,
      stuff: "wood",
      cap: true,
    },
    one,
  );
  limb(
    {
      path: [vec(0, -0.012, 0), vec(0, 0.012, 0.01), vec(0, 0.034, 0.004)],
      radius: () => 0.0062,
      around: 5,
      rows: 3,
      colours: STEEL,
      stuff: "plaster",
    },
    one,
  );
  slab(one, flat([0, 0.026, 0], 0), {
    stuff: "plaster",
    face: ink(STEEL.base),
    edge: ink(STEEL.light),
    side: ink(STEEL.shade),
    rim: [
      [-0.024, 0],
      [0.024, 0],
      [0.03, 0.03],
      [0.022, 0.068],
      [0, 0.092],
      [-0.022, 0.068],
      [-0.03, 0.03],
    ],
    from: -0.003,
    thick: 0.007,
    bevel: detail === 2 ? 0 : 0.0022,
    back: true,
    puff: 0.004,
  });
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
/** 一只布手套：胖胖的手掌、四根指头、一只大拇指，手腕上一道彩边。平躺在 xy 面上，指头朝 +y，正面 +z */
export const glove = (
  into: Solid,
  m: T.Matrix4,
  k: number,
  colour: string,
  cuff: string,
  detail: Detail,
  flip = 1,
) => {
  const one = new Solid(),
    c = paintOf(colour),
    fat = (path: T.Vector3[], r0: number, r1: number, col: WoodInk, rows = 4) => {
      const q = new Solid();
      limb(
        {
          path,
          radius: (t) =>
            (r0 + (r1 - r0) * t) * Math.sqrt(Math.max(0.12, 1 - Math.max(0, (t - 0.72) / 0.3) ** 2)),
          around: detail === 2 ? 5 : 8,
          rows: detail ? 3 : rows,
          colours: col,
          stuff: "plaster",
          cap: true,
        },
        q,
      );
      /* 布是扁的 */
      one.add(q, new T.Matrix4().makeScale(1, 1, 0.66));
    };
  fat([vec(0, -0.045, 0), vec(0, 0.0, 0), vec(0, 0.045, 0)], 0.034, 0.04, c, 5);
  for (const [x, len, lean] of [
    [-0.03, 0.036, -0.2],
    [-0.0105, 0.048, -0.05],
    [0.0105, 0.047, 0.06],
    [0.03, 0.038, 0.2],
  ])
    fat(
      [
        vec(x * 0.8, 0.026, 0),
        vec(x + lean * 0.02, 0.05 + len * 0.4, 0.002),
        vec(x + lean * 0.05, 0.05 + len, 0.006),
      ],
      0.0138,
      0.0128,
      c,
    );
  fat(
    [vec(0.024 * flip, -0.012, 0.004), vec(0.05 * flip, 0.012, 0.012), vec(0.06 * flip, 0.036, 0.014)],
    0.0165,
    0.0135,
    c,
  );
  /* 手腕：往外撇的一圈，彩色的边 */
  const w = paintOf(cuff);
  fat([vec(0, -0.076, 0), vec(0, -0.058, 0), vec(0, -0.036, 0)], 0.041, 0.034, w, 2);
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
