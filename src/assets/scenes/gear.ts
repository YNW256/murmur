import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, on, str, when, type Asset, type Block, type Foot } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { box, disc, flat, slab, timber, vec, wooden, type XY } from "../houses/slab";
import { STONE, stoneLook } from "../../engine/kit/stone";
import { stoneInk, woodInk } from "../houses/wall";
import { METAL, metalLook, woodLook } from "../props/parts";
import { turn } from "../props/turn";
import { cord, LOOKS, looks, pole, stand } from "./common";
import { besideFoot } from "./prop";
import { choice, crateBox, keg, pail, roam, woods } from "./trinkets";
import { knob } from "./posts";

/* 出门带的：画架、望远镜 */

/* ---------- 画架 ---------- */
const SQUARE: XY[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  ROUND = (x: number, y: number, r: number, n = 10): XY[] =>
    Array.from({ length: n }, (_, i): XY => [
      x + Math.cos((i / n) * 6.283) * r,
      y + Math.sin((i / n) * 6.283) * r * 1.12,
    ]);
/** 画布上画的：几块大颜色，都是这片草地上看得见的。坐标是占画布的几成，左下角是 (0, 0) */
const PICTURES: Record<string, { ink: string; rim: XY[] }[]> = {
  hill: [
    {
      ink: "#cfe6ea",
      rim: [
        [0, 0.4],
        [1, 0.4],
        [1, 1],
        [0, 1],
      ],
    },
    {
      ink: "#f7d98a",
      rim: Array.from({ length: 10 }, (_, i): XY => [
        0.72 + Math.cos(i * 0.628) * 0.09,
        0.76 + Math.sin(i * 0.628) * 0.105,
      ]),
    },
    {
      ink: "#a9cf7a",
      rim: [
        [0, 0.2],
        [1, 0.2],
        [1, 0.42],
        [0.8, 0.53],
        [0.56, 0.55],
        [0.3, 0.47],
        [0, 0.5],
      ],
    },
    {
      ink: "#86bb5e",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.3],
        [0.72, 0.27],
        [0.42, 0.35],
        [0.16, 0.33],
        [0, 0.26],
      ],
    },
    {
      ink: "#a3785c",
      rim: [
        [0.255, 0.3],
        [0.295, 0.3],
        [0.29, 0.5],
        [0.26, 0.5],
      ],
    },
    {
      ink: "#5f9e62",
      rim: Array.from({ length: 9 }, (_, i): XY => [
        0.275 + Math.cos(i * 0.698) * 0.115,
        0.56 + Math.sin(i * 0.698) * 0.13,
      ]),
    },
  ],
  flower: [
    {
      ink: "#fbe3c9",
      rim: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      ink: "#7fae62",
      rim: [
        [0.48, 0.08],
        [0.525, 0.08],
        [0.52, 0.56],
        [0.485, 0.56],
      ],
    },
    {
      ink: "#8fc06a",
      rim: [
        [0.51, 0.2],
        [0.68, 0.26],
        [0.78, 0.4],
        [0.6, 0.36],
      ],
    },
    ...Array.from({ length: 5 }, (_, k) => {
      const a = k * 1.2566 + 0.3,
        [x, y] = [0.5 + Math.cos(a) * 0.135, 0.66 + Math.sin(a) * 0.15];
      return {
        ink: k % 2 ? "#e8857c" : "#ee9a8c",
        rim: Array.from({ length: 8 }, (_, i): XY => [
          x + Math.cos(i * 0.785) * 0.105,
          y + Math.sin(i * 0.785) * 0.115,
        ]),
      };
    }),
    {
      ink: "#f4c65f",
      rim: Array.from({ length: 8 }, (_, i): XY => [
        0.5 + Math.cos(i * 0.785) * 0.066,
        0.66 + Math.sin(i * 0.785) * 0.073,
      ]),
    },
  ],
  sea: [
    { ink: "#f6dcc0", rim: SQUARE },
    { ink: "#f2a477", rim: ROUND(0.3, 0.62, 0.12) },
    {
      ink: "#8fbcc4",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.46],
        [0, 0.46],
      ],
    },
    {
      ink: "#6fa3b2",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.2],
        [0.7, 0.25],
        [0.4, 0.18],
        [0, 0.26],
      ],
    },
    {
      ink: "#a9684f",
      rim: [
        [0.52, 0.34],
        [0.8, 0.34],
        [0.86, 0.44],
        [0.47, 0.44],
      ],
    },
    {
      ink: "#fff6e6",
      rim: [
        [0.67, 0.47],
        [0.87, 0.47],
        [0.67, 0.88],
      ],
    },
    {
      ink: "#e58a74",
      rim: [
        [0.5, 0.47],
        [0.65, 0.47],
        [0.65, 0.78],
      ],
    },
  ],
  night: [
    { ink: "#5b6c94", rim: SQUARE },
    { ink: "#f7e2a4", rim: ROUND(0.68, 0.72, 0.13) },
    { ink: "#5b6c94", rim: ROUND(0.75, 0.76, 0.105) },
    ...[
      [0.2, 0.84],
      [0.38, 0.62],
      [0.12, 0.6],
      [0.5, 0.88],
      [0.88, 0.5],
    ].map(([x, y]) => ({ ink: "#fdf0c4", rim: ROUND(x, y, 0.022, 5) })),
    {
      ink: "#4b7a78",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.3],
        [0.7, 0.4],
        [0.35, 0.28],
        [0, 0.38],
      ],
    },
    {
      ink: "#3d6468",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.16],
        [0.6, 0.2],
        [0.3, 0.13],
        [0, 0.2],
      ],
    },
  ],
  house: [
    { ink: "#d4e6e2", rim: SQUARE },
    { ink: "#ffffff", rim: ROUND(0.24, 0.82, 0.07) },
    { ink: "#ffffff", rim: ROUND(0.35, 0.8, 0.055) },
    {
      ink: "#9cc673",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.32],
        [0.6, 0.4],
        [0.25, 0.34],
        [0, 0.4],
      ],
    },
    {
      ink: "#fff1d8",
      rim: [
        [0.4, 0.26],
        [0.78, 0.26],
        [0.78, 0.54],
        [0.4, 0.54],
      ],
    },
    {
      ink: "#d9775e",
      rim: [
        [0.33, 0.53],
        [0.85, 0.53],
        [0.7, 0.8],
        [0.48, 0.8],
      ],
    },
    {
      ink: "#8a6350",
      rim: [
        [0.54, 0.26],
        [0.65, 0.26],
        [0.65, 0.43],
        [0.54, 0.43],
      ],
    },
  ],
  fruit: [
    { ink: "#f3d9a8", rim: SQUARE },
    {
      ink: "#a9c0b4",
      rim: [
        [0, 0],
        [1, 0],
        [1, 0.32],
        [0, 0.32],
      ],
    },
    { ink: "#d95f4d", rim: ROUND(0.4, 0.52, 0.13) },
    { ink: "#eaa94c", rim: ROUND(0.6, 0.53, 0.125) },
    { ink: "#9cbc62", rim: ROUND(0.5, 0.68, 0.115) },
    {
      ink: "#7f97b4",
      rim: [
        [0.38, 0.16],
        [0.62, 0.16],
        [0.8, 0.46],
        [0.2, 0.46],
      ],
    },
  ],
  blank: [],
};
export const easel: Asset = {
  id: "easel",
  name: "画架",
  group: "yard",
  place: "point",
  span: 0.4,
  knobs: [
    roam(metres("tall", "多高", 0.5, 1.5, 0.88, 0.02), [0.8, 1.04]),
    roam(metres("wide", "画布多宽", 0.2, 0.9, 0.46, 0.01), [0.32, 0.64]),
    roam(metres("high", "画布多高", 0.2, 0.9, 0.46, 0.01), [0.34, 0.6]),
    roam(metres("low", "画布离地多高", 0.1, 0.6, 0.27, 0.01), [0.22, 0.32]),
    {
      t: "num",
      key: "tilt",
      name: "往后仰多少",
      min: 3,
      max: 28,
      step: 1,
      at: 12,
      u: "度",
      d: 0,
      roam: [7, 17],
    },
    roam(metres("thick", "木头多粗", 0.024, 0.08, 0.046, 0.002), [0.038, 0.056]),
    {
      t: "sel",
      key: "picture",
      name: "画的是什么",
      at: "hill",
      options: [
        ["hill", "山坡和树"],
        ["flower", "一朵花"],
        ["sea", "海上的小船"],
        ["night", "夜里的月亮"],
        ["house", "红顶小屋"],
        ["fruit", "一盘果子"],
        ["blank", "还没画"],
      ],
      roam: [
        "hill",
        "flower",
        "sea",
        "night",
        "house",
        "fruit",
        "blank",
        "night",
        "house",
        "fruit",
        "blank",
        "hill",
        "flower",
        "sea",
      ],
    },
    choice(
      "border",
      "画框",
      "none",
      [
        ["none", "就是画布"],
        ["frame", "镶着木框"],
      ],
      ["none", "none", "frame"],
    ),
    { t: "tog", key: "paints", name: "托板上放着颜料", at: true, roam: 0.7 },
    choice(
      "beside",
      "旁边放着",
      "none",
      [
        ["none", "没有"],
        ["stool", "小凳和一桶画笔"],
        ["pail", "一桶水"],
        ["stack", "靠着两幅画"],
      ],
      ["none", "stool", "pail", "stack", "stack", "none", "stool", "pail"],
    ),
    colour("canvas", "画布", "#fff3e0"),
    when(
      "border",
      ["frame"],
      roam(colour("gilt", "画框的颜色", "#d9a95e"), [
        "#d9a95e",
        "#8a6350",
        "#7fa39a",
        "#f3e6cf",
        "#8a6350",
        "#7fa39a",
        "#f3e6cf",
        "#d9a95e",
      ]),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 5)),
  ],
  pieces: (v) =>
    looks("easel", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 43 + 13),
        plain = detail === 2,
        W = num(v, "wide") / 2,
        h = num(v, "high"),
        low = num(v, "low"),
        /* 画布再大也不高过架子 */ H = Math.max(num(v, "tall"), low + h + 0.14),
        K = num(v, "thick"),
        a = (num(v, "tilt") * Math.PI) / 180,
        wood = woodInk(str(v, "wood")),
        bevel = plain ? 0.002 : 0.007,
        /* 斜面上的一点：横着 x、往上 y、朝外 z */
        at = (x: number, y: number, z = 0) =>
          vec(
            x,
            y * Math.cos(a) + z * Math.sin(a),
            H * Math.tan(a) * 0.5 - y * Math.sin(a) + z * Math.cos(a),
          ),
        up = vec(0, Math.sin(a), Math.cos(a)),
        spread = Math.max(W * 0.86, H * 0.2);
      /* 前面两条腿往上收，后面一条撑着 */
      for (const s of [1, -1])
        timber(into, [at(s * spread, -0.07), at(s * W * 0.24, H * 1.0)], {
          wide: K,
          tall: K * 0.9,
          up,
          colours: wood,
          seed: i * 4 + s + 2,
          bevel,
        });
      timber(into, [vec(r.of(-0.02, 0.02), -0.07, -H * 0.36), at(0, H * 0.93, -K * 0.7)], {
        wide: K * 0.95,
        tall: K * 0.9,
        up: vec(0, 0, 1),
        colours: wood,
        seed: i * 4 + 5,
        bevel,
      });
      timber(into, [at(-spread * 0.86, low * 0.45, K * 0.1), at(spread * 0.86, low * 0.45, K * 0.1)], {
        wide: K * 0.72,
        tall: K * 0.6,
        up,
        colours: wood,
        seed: i * 4 + 6,
        bevel,
      });
      timber(into, [at(-W * 0.42, low + h + K * 1.1), at(W * 0.42, low + h + K * 1.1)], {
        wide: K * 0.8,
        tall: K * 0.7,
        up,
        colours: wood,
        seed: i * 4 + 7,
        bevel,
      });
      /* 中间一根竖条，顶上卡着画布 */
      timber(into, [at(0, low - 0.02, K * 0.2), at(0, H * 1.06, K * 0.2)], {
        wide: K * 0.95,
        tall: K * 0.6,
        up,
        colours: wood,
        seed: i * 4 + 8,
        bevel,
      });
      timber(into, [at(-K * 0.95, low + h + 0.004, K * 1.05), at(K * 0.95, low + h + 0.004, K * 1.05)], {
        wide: K * 0.72,
        tall: K * 0.8,
        up,
        colours: wood,
        seed: i * 4 + 9,
        bevel,
      });
      /* 托板 */
      timber(into, [at(-W - 0.055, low - K * 0.4, K * 1.0), at(W + 0.055, low - K * 0.4, K * 1.0)], {
        wide: K * 0.8,
        tall: K * 1.9,
        up,
        colours: wood,
        seed: i * 4 + 10,
        bevel,
      });
      /* 画布 */
      const m = new T.Matrix4()
          .makeBasis(vec(1, 0, 0), vec(0, Math.cos(a), -Math.sin(a)), up)
          .setPosition(at(0, low, K * 0.55)),
        one = new Solid(),
        cloth = ink(str(v, "canvas")),
        frame = flat([0, 0, 0], r.of(-0.008, 0.008));
      slab(one, frame, {
        stuff: "plaster",
        face: cloth,
        edge: blend(cloth, ink("#ffffff"), 0.6),
        side: blend(cloth, ink("#c39c7c"), 0.35),
        rim: [
          [-W, 0],
          [W, 0],
          [W, h],
          [-W, h],
        ],
        thick: 0.034,
        bevel: plain ? 0 : 0.0065,
        back: true,
        seed: 5,
      });
      /* 画：四周留一圈白 */
      const pad = 0.055 * Math.min(1, W / 0.23),
        pic = PICTURES[str(v, "picture")];
      pic.forEach((p, k) =>
        slab(one, frame, {
          stuff: "plaster",
          face: blend(ink(p.ink), cloth, 0.08),
          rim: p.rim.map(([x, y]): XY => [-W + pad + x * (W - pad) * 2, pad + y * (h - pad * 2)]),
          from: 0.034,
          thick: 0.0008 + k * 0.0006,
          bevel: 0,
          thin: true,
          seed: k + 20,
        }),
      );
      if (str(v, "border") === "frame") {
        const gilt = wooden(woodInk(str(v, "gilt")), 0.5),
          K0 = 0.026;
        for (const [x0, x1, y0, y1] of [
          [-W - K0, W + K0, h - 0.004, h + K0],
          [-W - K0, W + K0, -0.004, K0],
          [-W - K0, -W + 0.008, K0, h],
          [W - 0.008, W + K0, K0, h],
        ])
          slab(one, frame, {
            ...gilt,
            rim: box(x0, x1, y0, y1),
            from: -0.004,
            thick: 0.05,
            bevel: plain ? 0 : 0.007,
            level: x1 - x0 > y1 - y0,
            seed: 9,
          });
      }
      into.add(one, m);
      /* 脚边的 */
      const beside = str(v, "beside"),
        side = i % 2 ? 1 : -1,
        bx = side * (spread + 0.2);
      if (beside === "pail")
        pail(l, [bx, 0, H * 0.12], 0.075, { load: "water", metal: true, seed: i + 1, detail });
      else if (beside === "stool") {
        const y = 0.24;
        pole(into, vec(bx, y - 0.034, 0.2), vec(bx, y, 0.2), {
          from: 0.105,
          to: 0.1,
          colours: wood,
          seed: i + 5,
          detail,
          sides: 10,
          crowd: true,
        });
        for (let k = 0; k < 3; k++) {
          const q = k * 2.094 + 0.5;
          timber(
            into,
            [
              vec(bx + Math.sin(q) * 0.105, -0.05, 0.2 + Math.cos(q) * 0.105),
              vec(bx + Math.sin(q) * 0.062, y - 0.03, 0.2 + Math.cos(q) * 0.062),
            ],
            { wide: 0.032, tall: 0.032, colours: wood, seed: i + k, bevel },
          );
        }
        /* 罐子里插着几支画笔 */
        turn(
          {
            steps: [
              { r: 0.034, y },
              { r: 0.037, y: y + 0.075 },
              { r: 0.031, y: y + 0.075 },
              { r: 0.001, y: y + 0.05, edge: 0 },
            ],
            sides: plain ? 6 : 10,
            rib: 0,
            bend: (p) => p.add(vec(bx - 0.03, 0, 0.21)),
            face: (n) => blend(ink("#8fb2b4"), ink("#eaf3ee"), smooth(-0.2, 1, n.y) * 0.5),
            edge: () => ink("#dfeae6"),
            stuff: "plaster",
            round: 0.8,
            seed: 3,
            detail,
          },
          into,
        );
        ["#d9705c", "#e9b250", "#6f97b0"].forEach((c, k) => {
          const a_ = k * 2.1,
            foot = vec(bx - 0.03 + Math.sin(a_) * 0.01, y + 0.03, 0.21 + Math.cos(a_) * 0.01),
            tip = foot.clone().add(vec(Math.sin(a_) * 0.045, 0.13 + k * 0.012, Math.cos(a_) * 0.045));
          cord(into, [foot, tip], { r: 0.005, colour: "#d6a873", detail: 2, plain: true });
          cord(into, [tip, tip.clone().lerp(foot, -0.24)], { r: 0.009, colour: c, detail: 2, plain: true });
        });
      } else if (beside === "stack")
        /* 靠在腿上的两幅小画 */
        for (const k of [0, 1]) {
          const list = PICTURES[["hill", "sea", "house", "flower", "night"][(i * 2 + k) % 5]],
            q = new Solid(),
            w = 0.13 - k * 0.02,
            tall = 0.28 - k * 0.05,
            f0 = flat([0, 0, 0], 0);
          slab(q, f0, {
            stuff: "plaster",
            face: cloth,
            edge: blend(cloth, ink("#ffffff"), 0.6),
            side: blend(cloth, ink("#c39c7c"), 0.35),
            rim: box(-w, w, 0, tall),
            thick: 0.026,
            bevel: plain ? 0 : 0.005,
            back: true,
            seed: k,
          });
          if (!plain)
            list.forEach((p, n) =>
              slab(q, f0, {
                stuff: "plaster",
                face: blend(ink(p.ink), cloth, 0.08),
                rim: p.rim.map(([x, y]): XY => [-w + 0.02 + x * (w - 0.02) * 2, 0.02 + y * (tall - 0.04)]),
                from: 0.026,
                thick: 0.0008 + n * 0.0006,
                bevel: 0,
                thin: true,
                seed: n,
              }),
            );
          into.add(
            q,
            place(
              [side * (spread * 0.72 + k * 0.13), 0, H * Math.tan(a) * 0.5 + 0.03 + k * 0.055],
              side * (0.2 + k * 0.25),
              1,
              -0.2 - k * 0.04,
            ),
          );
        }
      /* 托板上的几管颜料 */
      if (on(v, "paints") && !plain)
        ["#e8857c", "#f4c65f", "#84a9bd", "#86bb5e"].forEach((c, k) => {
          const p = at(W * (0.5 - k * 0.26) + (k > 1 ? -0.1 : 0.04), low - K * 0.4, K * 1.45),
            tube = new Solid();
          turn(
            {
              steps: [
                { r: 0.001, y: 0 },
                { r: 0.014, y: 0.001 },
                { r: 0.014, y: 0.028 },
                { r: 0.012, y: 0.03 },
                { r: 0.001, y: 0.026 },
              ],
              sides: 7,
              rib: 0.001,
              face: (n) => blend(ink(c), ink("#fff2e0"), n.y > 0.5 ? 0.45 : 0.05),
              edge: () => blend(ink(c), ink("#fff2e0"), 0.5),
              stuff: "plaster",
              round: 0.6,
              seed: k,
              detail: 1,
            },
            tube,
          );
          into.add(tube, place([p.x, p.y + K * 0.4, p.z]));
        });
    }),
  lay(site, v) {
    const r = dice(site.seed * 73 + 5),
      H = Math.max(num(v, "tall"), num(v, "low") + num(v, "high") + 0.14),
      W = Math.max((num(v, "wide") / 2) * 0.86, H * 0.2),
      K = num(v, "thick"),
      front = H * Math.tan((num(v, "tilt") * Math.PI) / 180) * 0.5,
      feet: Foot[] = [
        { x: W, z: front, rx: K * 0.95, rz: K * 0.95, bare: 0.08, dark: 0.45 },
        { x: -W, z: front, rx: K * 0.95, rz: K * 0.95, bare: 0.08, dark: 0.45 },
        { x: 0, z: -H * 0.36, rx: K * 0.9, rz: K * 0.9, bare: 0.08, dark: 0.45 },
        { x: 0, z: front + 0.02, rx: W * 0.6, rz: 0.07, bare: 0.05, dark: 0.15 },
        ...(str(v, "beside") === "none"
          ? []
          : [
              besideFoot(
                ((site.seed % LOOKS) % 2 ? 1 : -1) * (W + (str(v, "beside") === "stack" ? 0.02 : 0.2)),
                str(v, "beside") === "stool" ? 0.2 : H * 0.12,
                0.12,
                0.1,
              ),
            ]),
      ],
      blocks: Block[] = [-0.6, 0, 0.6].map((t) => ({
        t: "post" as const,
        x: t * W,
        z: 0,
        r: 0.1,
        top: H * 0.8,
      }));
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.97, 1.03) }],
      feet,
      blocks,
    });
  },
};

/* ---------- 望远镜 ---------- */
export const spyglass: Asset = {
  id: "spyglass",
  name: "望远镜",
  group: "yard",
  place: "point",
  span: 0.4,
  knobs: [
    choice(
      "body",
      "镜筒的样子",
      "wood",
      [
        ["wood", "木筒铁箍"],
        ["brass", "一节节抽出来的铜管"],
        ["paint", "刷漆的铁皮筒"],
      ],
      ["wood", "brass", "paint", "brass", "paint", "wood"],
    ),
    choice(
      "stand",
      "架在哪",
      "legs",
      [
        ["legs", "三脚架"],
        ["pillar", "石墩"],
        ["keg", "一只木桶"],
      ],
      ["pillar", "legs", "legs", "keg"],
    ),
    roam(metres("tall", "支架多高", 0.2, 0.9, 0.4, 0.01), [0.34, 0.5]),
    roam(metres("long", "镜筒多长", 0.24, 1, 0.56, 0.02), [0.48, 0.74]),
    roam(metres("fat", "镜筒多粗", 0.04, 0.18, 0.1, 0.002), [0.07, 0.112]),
    {
      t: "num",
      key: "aim",
      name: "抬多高",
      min: -10,
      max: 70,
      step: 1,
      at: 26,
      u: "度",
      d: 0,
      roam: [10, 50],
    },
    {
      t: "num",
      key: "flare",
      name: "前头多粗",
      min: 1,
      max: 1.8,
      step: 0.02,
      at: 1.24,
      u: "倍",
      d: 2,
      roam: [1.08, 1.45],
    },
    {
      t: "num",
      key: "splay",
      name: "腿张多开",
      min: 0.2,
      max: 0.8,
      step: 0.01,
      at: 0.44,
      d: 2,
      roam: [0.36, 0.56],
    },
    metres("leg", "腿多粗", 0.024, 0.08, 0.05, 0.002),
    choice(
      "beside",
      "旁边放着",
      "none",
      [
        ["none", "没有"],
        ["step", "垫脚的小木箱"],
        ["map", "一卷星图"],
      ],
      ["none", "step", "map", "none", "step", "map"],
    ),
    roam(colour("tube", "镜筒", "#c08a5e"), ["#c08a5e", "#c08a5e", "#a06a4e", "#d2a673"]),
    when(
      "body",
      ["paint"],
      roam(colour("paint", "漆", "#7fa8a0"), ["#7fa8a0", "#cf7a66", "#7c93b8", "#e0b05a"]),
    ),
    colour("metal", "铁箍", METAL.base),
    colour("glass", "镜片", "#9fd0da"),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462")),
  ],
  pieces: (v) =>
    looks("spyglass", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        H = num(v, "tall"),
        L = num(v, "long"),
        R = num(v, "fat"),
        flare = num(v, "flare"),
        a = (num(v, "aim") * Math.PI) / 180,
        wood = woodInk(str(v, "wood")),
        tube = woodInk(str(v, "tube")),
        iron = stoneInk(str(v, "metal")),
        K = num(v, "leg"),
        bevel = plain ? 0.002 : 0.0075,
        spread = H * num(v, "splay");
      const stand_ = str(v, "stand"),
        shape = str(v, "body"),
        brass = stoneInk("#d3a558");
      if (stand_ === "keg") keg(into, place([0, -0.02, 0]), (H * 0.88) / 2.5, "#b07c58", i + 2, detail);
      else if (stand_ === "pillar") {
        /* 石墩：一块方座，一截多边的柱子 */
        const st = STONE,
          look = stoneLook(st, H, 0, i),
          q = 0.105;
        turn(
          {
            steps: [
              { r: q * 1.55, y: -0.06 },
              { r: q * 1.5, y: H * 0.12 },
              { r: q * 1.1, y: H * 0.18 },
              { r: q * 0.96, y: H * 0.76 },
              { r: q * 1.25, y: H * 0.82 },
              { r: q * 1.25, y: H * 0.86 },
              { r: 0.001, y: H * 0.862, edge: 0 },
            ],
            sides: plain ? 6 : 8,
            rib: 0,
            wobble: 0.02,
            face: look.face,
            edge: look.edge!,
            open: look.open,
            stuff: "stone",
            round: 0.16,
            seed: i,
            detail,
          },
          into,
        );
      }
      const beside = str(v, "beside"),
        side = i % 2 ? 1 : -1;
      if (beside === "step")
        crateBox(l, place([side * 0.12, 0, -L * 0.62 - 0.1], 0.2 * side), [0.26, 0.12, 0.19], {
          seed: i + 1,
          detail,
          lid: true,
        });
      else if (beside === "map") {
        /* 摊开半卷的星图，压在草上 */
        const x = side * (spread + 0.16),
          sheet_ = ink("#6d7ea6"),
          m = place([x, 0.028, 0.08], side * 0.4);
        const q = new Solid();
        slab(q, (a_, b_) => ({ o: vec(a_, 0, -b_), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }), {
          stuff: "plaster",
          face: sheet_,
          edge: ink("#f3e6cf"),
          side: ink("#f3e6cf"),
          rim: box(-0.13, 0.12, -0.09, 0.09),
          thick: 0.007,
          bevel: 0.004,
          seed: 4,
        });
        for (const [a_, b_, k] of [
          [-0.07, 0.03, 0.007],
          [0.01, 0.055, 0.005],
          [0.05, -0.02, 0.008],
          [-0.03, -0.05, 0.005],
          [0.08, 0.04, 0.005],
        ])
          slab(
            q,
            (e, f_) => ({
              o: vec(a_ + e, 0.008, b_ - f_),
              X: vec(1, 0, 0),
              Y: vec(0, 0, -1),
              N: vec(0, 1, 0),
            }),
            { stuff: "plaster", face: ink("#fdf0c4"), rim: disc(k, 6), thick: 0.001, bevel: 0, thin: true },
          );
        pole(q, vec(0.125, 0.012, -0.096), vec(0.125, 0.012, 0.096), {
          from: 0.019,
          colours: woodInk("#efdcb8"),
          seed: 2,
          detail: detail === 0 ? 1 : 2,
          sides: 8,
          ends: "both",
        });
        into.add(q, m);
      }
      /* 三条腿，顶着一块托 */
      for (let k = 0; k < (stand_ === "legs" ? 3 : 0); k++) {
        const b = (k / 3) * Math.PI * 2 + 0.35,
          d = vec(Math.sin(b), 0, Math.cos(b));
        timber(
          into,
          [
            d
              .clone()
              .multiplyScalar(spread * 1.12)
              .setY(-0.06),
            d
              .clone()
              .multiplyScalar(0.045)
              .setY(H * 0.9),
          ],
          { wide: K, tall: K, up: d, colours: wood, seed: i * 3 + k + 2, bevel },
        );
      }
      turn(
        {
          steps: [
            { r: 0.075, y: H * 0.84 },
            { r: 0.095, y: H * 0.87 },
            { r: 0.095, y: H * 0.95 },
            { r: 0.08, y: H * 0.97 },
            { r: 0.001, y: H * 0.975, rib: 0, edge: 0 },
          ],
          sides: 8,
          rib: 0.003,
          wobble: 0.016,
          face: woodLook(wood, 0.004, i).face,
          edge: woodLook(wood, 0.004, i).edge,
          stuff: "wood",
          round: 0.2,
          seed: i + 4,
          detail,
        },
        into,
      );
      /* 叉：两片夹着镜筒，一颗铜钮 */
      const pivot = H + R * 0.95;
      for (const s of [1, -1]) {
        timber(into, [vec(s * (R + 0.012), H * 0.93, 0), vec(s * (R + 0.012), pivot + R * 0.35, 0)], {
          wide: 0.024,
          tall: 0.075,
          up: vec(0, 0, 1),
          colours: wood,
          seed: i * 3 + s + 12,
          bevel,
        });
        knob(into, [s * (R + 0.032), pivot, 0], 0.0205, "#dba866", "plaster", detail, i + s);
      }
      /* 镜筒：躺着做，再抬起来。前头粗，后头细，三道铁箍 */
      const one = new Solid(),
        rad = (t: number) =>
          shape === "brass"
            ? /* 一节套一节：后头细，前头粗，接头那里跳一级 */
              R * flare * (t < 0.34 ? 0.56 : t < 0.56 ? 0.74 : 0.92)
            : R * (0.78 + (flare - 0.78) * smooth(0, 1, t) ** 1.1),
        sides = plain ? 7 : 10,
        look = woodLook(
          tube,
          0.003,
          i + 6,
          new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2 - a),
        ),
        iron2 = metalLook(0.3, 0.003, i, shape === "wood" ? iron : brass),
        coat = metalLook(0.3, 0.003, i, stoneInk(str(v, "paint"))),
        gold = metalLook(0.3, 0.003, i, stoneInk(str(v, "tube"))),
        /* 木筒走木纹，铜管、铁皮是光的 */
        skin = shape === "wood" ? undefined : shape === "brass" ? gold : coat,
        barrel = (t0: number, t1: number, more: number, metal: boolean, seed: number) =>
          turn(
            {
              steps: [
                { r: rad(t0) + more - 0.004, y: L * t0 },
                { r: rad(t0) + more, y: L * t0 + 0.004 },
                { r: rad(t1) + more, y: L * t1 - 0.004 },
                { r: rad(t1) + more - 0.004, y: L * t1 },
              ],
              sides,
              rib: 0.0032,
              wobble: 0.008,
              face: metal
                ? (n, p, k) => iron2.face(n, p, k)
                : skin
                  ? (n, p, k) => skin.face(n, p, k * 0.3)
                  : (n, p, k) => look.face(n, p, k),
              edge: metal
                ? (n, p, k) => iron2.edge!(n, p, k)
                : skin
                  ? (n, p, k) => skin.edge!(n, p, k)
                  : (n, p, k) => look.edge(n, p, k),
              stuff: metal || skin ? "plaster" : "wood",
              stave: true,
              round: skin ? 0.85 : 0.35,
              seed,
              detail,
            },
            one,
          );
      if (shape === "brass") {
        for (const [q0, q1, at_] of [
          [0.05, 0.34, 0.2],
          [0.33, 0.56, 0.45],
          [0.55, 0.94, 0.7],
        ]) {
          const r_ = rad(at_);
          turn(
            {
              steps: [
                { r: r_ - 0.004, y: L * q0 },
                { r: r_, y: L * q0 + 0.004 },
                { r: r_, y: L * q1 - 0.004 },
                { r: r_ - 0.004, y: L * q1 },
              ],
              sides: sides + 2,
              rib: 0,
              wobble: 0.004,
              face: (n, p, k) => gold.face(n, p, k * 0.3),
              edge: (n, p, k) => gold.edge!(n, p, k),
              stuff: "plaster",
              round: 0.9,
              seed: i,
              detail,
            },
            one,
          );
        }
        for (const [q0, q1, at_] of [
          [0, 0.07, 0.1],
          [0.31, 0.36, 0.45],
          [0.53, 0.58, 0.7],
          [0.9, 1, 0.95],
        ]) {
          const r_ = rad(at_) + 0.007;
          turn(
            {
              steps: [
                { r: r_ - 0.012, y: L * q0 },
                { r: r_, y: L * q0 + 0.003 },
                { r: r_, y: L * q1 - 0.003 },
                { r: r_ - 0.012, y: L * q1 },
              ],
              sides: sides + 2,
              rib: 0,
              wobble: 0.004,
              face: (n, p, k) => iron2.face(n, p, k * 0.3),
              edge: (n, p, k) => iron2.edge!(n, p, k),
              stuff: "plaster",
              round: 0.9,
              seed: i + 3,
              detail,
            },
            one,
          );
        }
      } else {
        barrel(0.1, 0.94, 0, false, i + 7);
        barrel(0, 0.13, 0.008, true, i + 8);
        barrel(0.5, 0.58, 0.01, true, i + 9);
        barrel(0.86, 1, 0.013, true, i + 10);
      }
      /* 镜片：两头各一片，前面那片有一弯亮光 */
      const glass = ink(str(v, "glass")),
        lens = (y: number, w: number, dir: 1 | -1) => {
          const n = plain ? 7 : 14,
            hub = one.put(
              {
                p: [0, y + dir * 0.006, 0],
                n: [0, dir, 0],
                ink: blend(glass, ink("#5f93a8"), 0.35),
                skin: [0, 0],
                edge: 1,
              },
              "plaster",
            ),
            rim = Array.from({ length: n }, (_, k) => {
              const b = (k / n) * 6.283;
              return one.put(
                {
                  p: [Math.sin(b) * w, y, Math.cos(b) * w],
                  n: [Math.sin(b) * 0.3, dir, Math.cos(b) * 0.3],
                  ink: blend(glass, ink("#ffffff"), Math.sin(b - 0.6) > 0.55 ? 0.6 : 0.08),
                  skin: [0, 0],
                  edge: 1,
                },
                "plaster",
              );
            });
          for (let k = 0; k < n; k++)
            if (dir > 0) one.tri(hub, rim[k], rim[(k + 1) % n]);
            else one.tri(hub, rim[(k + 1) % n], rim[k]);
        };
      lens(L * 0.988, rad(1) + 0.006, 1);
      lens(0.006, rad(0) + 0.002, -1);
      /* 重心在中间偏后，架在叉上 */
      into.add(
        one,
        new T.Matrix4()
          .makeTranslation(0, pivot, 0)
          .multiply(new T.Matrix4().makeRotationX(Math.PI / 2 - a))
          .multiply(new T.Matrix4().makeTranslation(0, -L * 0.46, 0)),
      );
    }),
  lay(site, v) {
    const r = dice(site.seed * 57 + 11),
      H = num(v, "tall"),
      K = num(v, "leg"),
      spread = H * num(v, "splay") * 1.08,
      feet: Foot[] = [0, 1, 2].map((k) => {
        const b = (k / 3) * Math.PI * 2 + 0.35;
        return {
          x: Math.sin(b) * spread,
          z: Math.cos(b) * spread,
          rx: K * 0.9,
          rz: K * 0.9,
          bare: 0.09,
          dark: 0.45,
        };
      });
    if (str(v, "beside") === "step")
      feet.push(
        besideFoot(((site.seed % LOOKS) % 2 ? 1 : -1) * 0.12, -num(v, "long") * 0.62 - 0.1, 0.14, 0.1),
      );
    else if (str(v, "beside") === "map")
      feet.push(
        besideFoot(((site.seed % LOOKS) % 2 ? 1 : -1) * (H * num(v, "splay") + 0.16), 0.08, 0.14, 0.12),
      );
    const solid = str(v, "stand") !== "legs",
      foot = str(v, "stand") === "keg" ? H * 0.32 : 0.15;
    if (solid) feet.splice(0, 3, { x: 0, z: 0, rx: foot, rz: foot, bare: 0.09, dark: 0.5 });
    else feet.push({ x: 0, z: 0, rx: spread * 0.6, rz: spread * 0.6, bare: 0.04, dark: 0.2 });
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.97, 1.03) }],
      feet,
      blocks: [
        { t: "post", x: 0, z: 0, r: spread * 0.8, top: H },
        { t: "ball", x: 0, y: H + 0.08, z: 0, r: num(v, "fat") * 1.6 },
      ],
    });
  },
};

easel.staging = { as: ["near"], mood: ["garden", "valley", "coast", "wild"], wide: 0.45 };
spyglass.staging = { as: ["near", "hero"], mood: ["camp", "coast", "wild"], wide: 0.4 };
export default [rooted(easel), rooted(spyglass)];
