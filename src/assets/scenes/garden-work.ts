import type * as T from "three";
import { blend, dice, ink, place, smooth, type Lump } from "../../engine/kit/clay";
import { OUTLINES, rosette } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, str, when, type Detail, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { clearGlass, glassKnobs, glassOf } from "../houses/glass";
import { box, slab, timber, trim as cutOff, vec, wooden, type Wrap, type XY } from "../houses/slab";
import { rockPaint, stoneInk, woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { cord, pole, potted } from "./common";
import { cabbage, cropInk, pumpkin } from "./crops";
import { besideFoot, prop, squareFeet, squareHem } from "./prop";
import { can, choice, donut, fallen, fin, hamper, LEAVES, roam, woods } from "./trinkets";

/* 菜园边上干活用的两样：温床、堆肥箱 */

/* ---------- 温床 ---------- */
/** 箱子前沿低、后沿高，玻璃盖斜斜地晒着太阳 */
const walls = (v: Values) => {
  const low = num(v, "high"),
    back = low + num(v, "deep") * Math.tan((num(v, "slant") * Math.PI) / 180);
  return { low, back };
};
const frame = prop({
  id: "cold-frame",
  name: "温床",
  span: 0.6,
  staging: { as: ["near"], mood: ["farm", "garden", "village"], wide: 0.65 },
  knobs: [
    choice(
      "box",
      "箱子",
      "wood",
      [
        ["wood", "木板钉的"],
        ["brick", "砖砌的"],
      ],
      ["wood", "brick", "wood"],
    ),
    choice(
      "lid",
      "玻璃盖",
      "half",
      [
        ["shut", "都盖着"],
        ["half", "支开一扇"],
        ["open", "全掀开"],
      ],
      ["shut", "open", "half", "half"],
    ),
    choice(
      "crop",
      "育的苗",
      "green",
      [
        ["green", "一排排小青菜"],
        ["pots", "一盆盆的花苗"],
        ["mix", "菜苗和花苗"],
      ],
      ["green", "pots", "mix", "pots", "mix", "green"],
    ),
    roam(metres("wide", "多宽", 0.5, 2, 1.06, 0.02), [0.9, 1.3]),
    roam(metres("deep", "多深", 0.36, 1, 0.6, 0.02), [0.52, 0.7]),
    roam(metres("high", "多高", 0.1, 0.4, 0.17, 0.01), [0.14, 0.22]),
    roam(
      { t: "num", key: "slant", name: "盖子多斜", min: 6, max: 34, step: 1, at: 17, u: "度", d: 0 },
      [12, 24],
    ),
    roam(count("panes", "几扇玻璃", 1, 4, 2), [2, 3]),
    choice(
      "beside",
      "旁边放着",
      "none",
      [
        ["none", "没有"],
        ["can", "一把洒水壶"],
        ["pots", "几只花盆"],
      ],
      ["can", "pots", "none", "pots", "can", "none"],
    ),
    roam(colour("frameInk", "盖子的木框", "#f3e6cd"), [
      "#f3e6cd",
      "#f3e6cd",
      "#a9c4b8",
      "#d99a7c",
      "#c9a077",
    ]),
    colour("glass", "玻璃", "#cfe6e2"),
    ...glassKnobs({ clear: 0.75, shine: 1 }),
    when(
      "crop",
      ["pots", "mix"],
      roam(colour("bloom", "花苗", "#f2a6ae"), [
        "#f2a6ae",
        "#f5cb6a",
        "#fff0dc",
        "#c3a2dc",
        "#f2a6ae",
        "#f5cb6a",
        "#fff0dc",
        "#c3a2dc",
      ]),
      { key: "beside", is: ["pots"] },
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 5)),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 43 + 9),
      plain = detail === 2,
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      { low, back } = walls(v),
      wood = woodInk(str(v, "wood")),
      trim = woodInk(str(v, "frameInk")),
      brick = str(v, "box") === "brick",
      T_ = brick ? 0.06 : 0.034,
      bevel = plain ? 0 : 0.006,
      /* 一面墙：贴着它画好轮廓，再切成木板或砖 */
      wall = (wrap: Wrap, half: number, h0: number, h1: number, seed: number) => {
        /* 从左边高 h0 到右边高 h1 */
        const high = Math.max(h0, h1),
          rows = plain ? 1 : Math.max(2, Math.round(high / (brick ? 0.066 : 0.09)));
        for (let k = 0; k < rows; k++) {
          const y0 = (high * k) / rows - (k ? 0 : 0.05),
            y1 = (high * (k + 1)) / rows,
            cut = brick && !plain ? Math.max(3, Math.round((half * 2) / 0.15)) : 1;
          for (let q = 0; q < cut + (cut > 1 && k % 2 ? 1 : 0); q++) {
            const w = (half * 2) / cut,
              off = cut > 1 && k % 2 ? w / 2 : 0,
              x0 = Math.max(-half, -half + w * q - off) + 0.002,
              x1 = Math.min(half, -half + w * (q + 1) - off) - 0.002,
              /* 上沿是斜的：斜线以上的削掉 */
              slope = (h1 - h0) / (half * 2),
              rim = cutOff(box(x0, x1, y0 + 0.002, y1 - 0.002), -slope, 1, h0 + slope * half);
            if (x1 - x0 < 0.01 || rim.length < 3 || Math.max(...rim.map((q) => q[1])) < y0 + 0.012) continue;
            const luck = r();
            slab(into, wrap, {
              ...(brick
                ? { ...rockPaint(stoneInk("#cf8d6c"), luck), stuff: "plaster" as const }
                : wooden(wood, luck)),
              rim,
              from: 0,
              thick: T_,
              bevel,
              level: true,
              back: true,
              seed: seed + k * 7 + q,
            });
          }
        }
      };
    const flatTo = (x: number, z: number, yaw: number): Wrap => {
      const X = vec(Math.cos(yaw), 0, -Math.sin(yaw)),
        N = vec(Math.sin(yaw), 0, Math.cos(yaw));
      return (a, b) => ({ o: vec(x, b, z).addScaledVector(X, a), X, Y: vec(0, 1, 0), N });
    };
    wall(flatTo(0, D - T_, 0), W, low, low, 3);
    wall(flatTo(0, -D + T_, Math.PI), W, back, back, 40);
    wall(flatTo(W - T_, 0, Math.PI / 2), D, low, back, 80);
    wall(flatTo(-W + T_, 0, -Math.PI / 2), D, back, low, 120);
    if (!brick)
      for (const x of [1, -1])
        for (const z of [1, -1])
          timber(
            into,
            [
              vec(x * (W - 0.012), -0.07, z * (D - 0.012)),
              vec(x * (W - 0.012), (z > 0 ? low : back) + 0.004, z * (D - 0.012)),
            ],
            { wide: 0.05, tall: 0.05, colours: wood, seed: i + x + z * 2 + 7, bevel: plain ? 0.002 : 0.008 },
          );
    yield;
    /* 里头的土 */
    const earth = low - 0.045,
      soil = ink("#8d6852"),
      put = (x: number, z: number) => {
        const y = earth + 0.008 * Math.sin(x * 23 + i) * Math.cos(z * 27);
        return into.put(
          {
            p: [x, y, z],
            n: [0, 1, 0],
            ink: blend(soil, ink("#b48a6c"), 0.25 + 0.25 * Math.sin(x * 31 + z * 17)),
            skin: [x, z],
            open: 0.72,
          },
          "plaster",
          4,
        );
      },
      [gx, gz] = plain ? [2, 1] : [8, 4],
      grid = Array.from({ length: gx + 1 }, (_, a) =>
        Array.from({ length: gz + 1 }, (_, b) =>
          put((a / gx - 0.5) * 2 * (W - T_), (b / gz - 0.5) * 2 * (D - T_)),
        ),
      );
    for (let a = 0; a < gx; a++)
      for (let b = 0; b < gz; b++) into.quad(grid[a][b], grid[a][b + 1], grid[a + 1][b + 1], grid[a + 1][b]);
    /* 苗 */
    const crop = str(v, "crop"),
      cols = Math.max(3, Math.round((W * 2) / 0.21)),
      rows = plain ? 2 : 3,
      green = cropInk("#8cc15e"),
      n = num(v, "panes"),
      lid = str(v, "lid"),
      /* 盖着的那几扇底下，苗要矮一截，才不会顶穿玻璃 */
      closed = (x: number) => {
        const k = Math.min(n - 1, Math.floor(((x + W) / (W * 2)) * n));
        return lid === "shut" || (lid === "half" && k !== i % n);
      };
    for (let a = 0; a < cols; a++)
      for (let b = 0; b < rows; b++) {
        const x = -W * 0.84 + (W * 1.68 * a) / (cols - 1) + r.of(-0.012, 0.012),
          z = -D * 0.66 + (D * 1.32 * b) / (rows - 1);
        const under = closed(x);
        if ((crop === "pots" || (crop === "mix" && a % 2)) && !(under && b)) {
          if (b === 1 || (plain && b)) continue;
          potted(
            l,
            vec(x, earth - 0.012, z),
            under ? 0.56 : 0.82,
            str(v, "bloom"),
            i * 20 + a * 3 + b,
            /* 前排的凑近看得见，后排、玻璃底下的省一点 */ b || under || detail ? 2 : 1,
          );
        } else if (b % 2 === 0 || !plain) {
          if ((a + b) % 4 === 3)
            cabbage(l, {
              at: [x, earth - 0.01, z],
              r: under ? 0.042 : 0.06,
              ink: green,
              seed: a * 7 + b,
              detail: detail === 0 ? 1 : 2,
            });
          else
            rosette(
              l.leafy,
              {
                at: vec(x, earth, z),
                dir: vec(0, 1, 0),
                lit: 0.55 + 0.3 * r(),
                size: (under ? 0.066 : 0.095) * r.of(0.85, 1.15),
                seed: a * 9 + b,
              },
              {
                shape: {
                  outline: OUTLINES.spoon,
                  length: 1,
                  half: 0.38,
                  rise: 0.1,
                  curl: 0.15,
                  sweep: 0,
                  rows: [4, 3, 2][detail],
                  cup: 0.3,
                },
                leaves: plain ? 4 : 6,
                open: 0.72,
                ink: green,
                puff: vec(0, 1, 0),
                sway: 0.12,
              },
            );
        }
      }
    yield;
    /* 玻璃盖：一扇扇木框，铰在后沿上 */
    const long = Math.hypot(D * 2, back - low) + 0.05,
      rest = Math.atan2(back - low, D * 2),
      w = (W * 2 + 0.02) / n,
      glass = ink(str(v, "glass")),
      look = glassOf(v);
    for (let k = 0; k < n; k++) {
      const open = lid === "open" ? 1.95 : lid === "half" && k === i % n ? 0.62 : 0,
        /* 盖着的时候顺着坡往下，掀开就往上抬 */
        a = rest - open,
        x0 = -W - 0.01 + w * (k + 0.5),
        hinge = vec(x0, back + 0.012, -D - 0.012),
        Y = vec(0, Math.sin(a), -Math.cos(a)),
        N = vec(0, Math.cos(a), Math.sin(a)),
        /* 从铰链往外量：y=0 在前沿 */
        wrap =
          (up: number): Wrap =>
          (x, y) => ({
            o: hinge
              .clone()
              .addScaledVector(Y, -(long - y))
              .addScaledVector(N, up)
              .add(vec(x, 0, 0)),
            X: vec(1, 0, 0),
            Y,
            N: N.clone(),
          }),
        half = w / 2 - 0.004,
        K = 0.036,
        rim: XY[] = [
          [-half + K * 0.6, K * 0.6],
          [half - K * 0.6, K * 0.6],
          [half - K * 0.6, long - K * 0.6],
          [-half + K * 0.6, long - K * 0.6],
        ];
      /* 真的透：底下种的什么，隔着玻璃就看见什么 */
      clearGlass(into, { wrap: wrap(0.013), rim, ink: glass, look, seed: i * 9 + k });
      const bar = (p: XY, q: XY, wide: number, seed: number) => {
        const f = wrap(0.012),
          [a_, b_] = [f(...p), f(...q)];
        timber(into, [a_.o, b_.o], {
          wide,
          tall: 0.032,
          up: N,
          colours: trim,
          seed,
          bevel: plain ? 0.001 : 0.006,
        });
      };
      bar([-half + K / 2, 0], [-half + K / 2, long], K, i + k * 5 + 1);
      bar([half - K / 2, 0], [half - K / 2, long], K, i + k * 5 + 2);
      bar([-half, K / 2], [half, K / 2], K, i + k * 5 + 3);
      bar([-half, long - K / 2], [half, long - K / 2], K, i + k * 5 + 4);
      if (!plain) bar([-half, long * 0.5], [half, long * 0.5], K * 0.6, i + k * 5 + 5);
      if (open === 0.62) {
        /* 支着它的一根小木棍 */
        const tip = wrap(-0.004)(half * 0.6, K).o;
        pole(into, vec(tip.x + 0.01, low - 0.01, D - 0.02), tip, {
          from: 0.011,
          colours: wood,
          seed: 5,
          detail: detail === 0 ? 1 : 2,
          sides: 6,
        });
      }
    }
    const beside = str(v, "beside"),
      side = i % 2 ? 1 : -1;
    if (beside === "can")
      can(into, place([side * (W + 0.2), 0, D * 0.6], side > 0 ? 2.6 : 0.5), 0.088, "#8fb0a6", 3, detail);
    else if (beside === "pots")
      for (const [x, z, k] of [
        [0.16, 0.5, 1.25],
        [0.29, 0.1, 0.95],
      ])
        potted(l, vec(side * (W + x), 0, D * z), k, str(v, "bloom"), i + Math.round(x * 50), detail);
  },
  feet: (v, i) => {
    const side = i % 2 ? 1 : -1,
      [W, D] = [num(v, "wide") / 2, num(v, "deep") / 2],
      beside = str(v, "beside");
    return [
      ...squareFeet(W, D),
      ...(beside === "none"
        ? []
        : [besideFoot(side * (W + 0.21), D * (beside === "can" ? 0.6 : 0.3), 0.13, 0.12)]),
    ];
  },
  hem: (v) => squareHem(num(v, "wide") / 2 + 0.02, num(v, "deep") / 2 + 0.02),
  blocks: (v) => {
    const W = num(v, "wide") / 2,
      { low, back } = walls(v),
      n = Math.max(2, Math.round((W * 2) / num(v, "deep")));
    return Array.from({ length: n }, (_, k) => ({
      t: "post" as const,
      x: -W + (W * 2 * (k + 0.5)) / n,
      z: 0,
      r: num(v, "deep") * 0.52,
      top: (low + back) / 2,
    }));
  },
});

/* ---------- 堆肥箱 ---------- */
/** 一堆沤着的草叶：底下是黑土，上面是新扔进去的 */
const heap = (
  l: Lump,
  at: T.Vector3,
  [a, b]: [number, number],
  high: number,
  seed: number,
  detail: Detail,
  square = true,
) => {
  const into = l.solid,
    r = dice(seed),
    n = detail === 2 ? 8 : 18,
    rows = detail === 2 ? 2 : 5,
    soil = ink("#7d5c48"),
    pale = ink("#a98465"),
    edge = (w: number) =>
      square
        ? Math.min(1 / Math.max(1e-6, Math.abs(Math.sin(w))), 1 / Math.max(1e-6, Math.abs(Math.cos(w)))) *
          0.98
        : 1,
    bump = (x: number, z: number) =>
      0.12 * Math.sin(x * 5 + seed) * Math.cos(z * 6 + seed) + 0.06 * Math.sin(x * 11 - z * 9),
    grid = Array.from({ length: rows + 1 }, (_, j) =>
      Array.from({ length: n }, (_, k) => {
        const w = (k / n) * 6.283,
          q = j / rows,
          x = Math.sin(w) * edge(w) * q,
          z = Math.cos(w) * edge(w) * q,
          y = (x_: number, z_: number) =>
            high * (Math.cos(Math.min(1, Math.hypot(x_, z_) * 0.8) * 1.57) * 0.8 + bump(x_, z_)),
          e = 0.05,
          N = vec((y(x - e, z) - y(x + e, z)) / a, e * 2, (y(x, z - e) - y(x, z + e)) / b).normalize();
        return into.put(
          {
            p: [at.x + x * a, at.y + y(x, z), at.z + z * b],
            n: [N.x, N.y, N.z],
            ink: blend(soil, pale, 0.25 + 0.4 * smooth(0, 1, bump(x, z) * 5 + 0.5)),
            skin: [x * a, z * b],
            open: 0.75 + 0.25 * (1 - q),
          },
          "plaster",
          4,
        );
      }),
    );
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < n; k++)
      into.quad(grid[j][k], grid[j + 1][k], grid[j + 1][(k + 1) % n], grid[j][(k + 1) % n]);
  const top = (x: number, z: number) =>
    at.y + high * (Math.cos(Math.min(1, Math.hypot(x, z) * 0.8) * 1.57) * 0.8 + bump(x, z));
  if (detail === 2) return top;
  /* 新扔进去的：落叶、菜叶、果皮 */
  for (let k = 0; k < 13; k++) {
    const w = k * 2.4 + seed,
      q = 0.85 * Math.sqrt((k + 0.5) / 13),
      [x, z] = [Math.sin(w) * q, Math.cos(w) * q];
    fallen(
      into,
      place([at.x + x * a, top(x, z) + 0.006, at.z + z * b], r() * 6, 1, r.of(-0.3, 0.3), r.of(-0.3, 0.3)),
      r.of(0.075, 0.12),
      [...LEAVES, "#8fbb5e", "#a5c86a"][k % 5],
    );
  }
  return top;
};
const compost = prop({
  id: "compost-bin",
  name: "堆肥箱",
  span: 0.55,
  staging: { as: ["near", "far"], mood: ["farm", "garden", "village"], wide: 0.6 },
  knobs: [
    choice(
      "form",
      "什么箱子",
      "slats",
      [
        ["slats", "横木条搭的"],
        ["logs", "圆木垒的"],
        ["wire", "铁丝网围的"],
      ],
      ["slats", "logs", "slats", "wire"],
    ),
    roam(count("bays", "几格", 1, 3, 1), [0.6, 2.4]),
    roam(metres("wide", "一格多宽", 0.4, 1, 0.62, 0.02), [0.54, 0.72]),
    roam(metres("tall", "多高", 0.24, 0.9, 0.46, 0.02), [0.38, 0.56]),
    roam(
      { t: "num", key: "full", name: "堆多满", min: 0.2, max: 1.3, step: 0.05, at: 0.85, u: "倍", d: 2 },
      [0.6, 1.1],
    ),
    choice(
      "tool",
      "插着",
      "fork",
      [
        ["fork", "一把草叉"],
        ["spade", "一把铁锹"],
        ["none", "没有"],
      ],
      ["fork", "spade", "fork", "none"],
    ),
    choice(
      "extra",
      "旁边",
      "none",
      [
        ["none", "没有"],
        ["pumpkin", "长出一只南瓜"],
        ["basket", "一筐菜叶"],
      ],
      ["none", "pumpkin", "basket"],
    ),
    roam(colour("wood", "木头", "#b08262"), woods("#b08262", 4, 4)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 53 + 1),
      plain = detail === 2,
      n = num(v, "bays"),
      w = num(v, "wide"),
      H = num(v, "tall"),
      D = w * 0.46,
      form = str(v, "form"),
      wood = woodInk(str(v, "wood")),
      X = (w * n) / 2,
      bevel = plain ? 0.002 : 0.007,
      tops: ((x: number, z: number) => number)[] = [];
    if (form === "wire") {
      /* 铁丝网围成的圆筒，几根木桩撑着 */
      const R = Math.min(X, w * 0.56),
        wire = "#a3a7a2",
        rows = plain ? 2 : 6,
        m = plain ? 8 : 26;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * 6.283 + 0.5;
        pole(
          into,
          vec(Math.sin(a) * R, -0.09, Math.cos(a) * R),
          vec(Math.sin(a) * (R + 0.006), H * 1.1, Math.cos(a) * (R + 0.006)),
          { from: 0.024, to: 0.02, colours: wood, seed: i + k, detail, sides: 7 },
        );
      }
      for (let q = 0; q <= rows; q++) {
        const y = 0.015 + ((H - 0.02) * q) / rows;
        donut(into, place([0, y, 0]), {
          R,
          r: q === rows || !q ? 0.0075 : 0.0042,
          bits: plain ? 9 : 22,
          around: 3,
          ink: (_a, nn) => blend(ink(wire), ink("#d9dcd4"), smooth(0, 1, nn.y) * 0.5),
        });
      }
      for (let k = 0; k < m; k++) {
        const a = (k / m) * 6.283;
        cord(into, [vec(Math.sin(a) * R, 0.01, Math.cos(a) * R), vec(Math.sin(a) * R, H, Math.cos(a) * R)], {
          r: 0.0042,
          colour: wire,
          plain: true,
          detail: 2,
        });
      }
      tops.push(
        heap(l, vec(0, H * num(v, "full") * 0.66, 0), [R * 0.97, R * 0.97], H * 0.3, i + 3, detail, false),
      );
      /* 缝里看得见的那一筒 */
      const side = Array.from({ length: plain ? 9 : 17 }, (_, k, all = plain ? 8 : 16) =>
        [0, 1].map((q) => {
          const a = (k / all) * 6.283,
            y = q ? H * num(v, "full") * 0.66 + H * 0.12 : -0.02;
          return into.put(
            {
              p: [Math.sin(a) * R * 0.965, y, Math.cos(a) * R * 0.965],
              n: [Math.sin(a), 0.2, Math.cos(a)],
              ink: blend(ink("#7d5c48"), ink("#a98465"), 0.3 + 0.3 * Math.sin(k * 5 + q * 3)),
              skin: [a * R, y],
              open: 0.7,
            },
            "plaster",
            6,
          );
        }),
      );
      for (let k = 0; k + 1 < side.length; k++)
        into.quad(side[k][0], side[k + 1][0], side[k + 1][1], side[k][1]);
    } else {
      const rows = plain
          ? 2
          : form === "logs"
            ? Math.max(3, Math.round(H / 0.11))
            : Math.max(3, Math.round(H / 0.12)),
        h = H / rows;
      for (let k = 0; k < rows; k++) {
        const y = h * (k + 0.5);
        if (form === "logs") {
          /* 圆木一横一竖垒起来，头伸出去 */
          const a = y - h * 0.24,
            b = y + h * 0.24;
          for (const z of [1, -1])
            if (z < 0 || k < rows - 1)
              pole(into, vec(-X - 0.07 - r.of(0, 0.02), a, z * D), vec(X + 0.07 + r.of(0, 0.02), a, z * D), {
                from: h * 0.46,
                to: h * 0.43,
                colours: wood,
                seed: i * 30 + k * 4 + z,
                detail: detail === 0 ? 1 : 2,
                sides: 8,
                ends: "both",
              });
          for (let q = 0; q <= n; q++)
            pole(
              into,
              vec(-X + w * q, b, -D - 0.07 - r.of(0, 0.02)),
              vec(-X + w * q, b, D + 0.07 + r.of(0, 0.02)),
              {
                from: h * 0.45,
                to: h * 0.42,
                colours: wood,
                seed: i * 30 + k * 4 + q + 60,
                detail: detail === 0 ? 1 : 2,
                sides: 8,
                ends: "both",
              },
            );
        } else {
          for (const z of [1, -1]) {
            /* 前面少两条，好往外铲 */
            if (z > 0 && k >= rows - 1) continue;
            timber(
              into,
              [vec(-X - 0.03, y, z * (D + 0.016)), vec(X + 0.03, y + r.of(-0.006, 0.006), z * (D + 0.016))],
              { wide: 0.028, tall: h * 0.7, colours: wood, seed: i * 30 + k * 4 + z, bevel },
            );
          }
          for (let q = 0; q <= n; q++)
            timber(into, [vec(-X + w * q, y, -D), vec(-X + w * q, y + r.of(-0.005, 0.005), D)], {
              wide: 0.028,
              tall: h * 0.7,
              colours: wood,
              seed: i * 30 + k * 4 + q + 60,
              bevel,
            });
        }
      }
      if (form === "slats")
        for (let q = 0; q <= n; q++)
          for (const z of [1, -1])
            timber(into, [vec(-X + w * q, -0.09, z * D), vec(-X + w * q, H + 0.035, z * D)], {
              wide: 0.055,
              tall: 0.055,
              colours: wood,
              seed: i + q * 3 + z + 90,
              bevel,
            });
      for (let q = 0; q < n; q++) {
        const f = num(v, "full") * (q ? [0.55, 0.8][q % 2] : 1);
        tops.push(
          heap(
            l,
            vec(-X + w * (q + 0.5), H * f * 0.62, 0),
            [w * 0.48, D * 0.98],
            H * 0.34,
            i * 3 + q,
            detail,
          ),
        );
        /* 木条缝里看得见的那一堆 */
        for (const z of [1, -1]) {
          const c = blend(ink("#7d5c48"), ink("#a98465"), 0.25),
            ids = [
              [-1, -0.02],
              [1, -0.02],
              [1, H * f * 0.62 + H * 0.13],
              [-1, H * f * 0.62 + H * 0.13],
            ].map(([x, y]) =>
              into.put(
                {
                  p: [-X + w * (q + 0.5) + x * w * 0.48, y, z * D * 0.94],
                  n: [0, 0.2, z],
                  ink: c,
                  skin: [x, y],
                  open: 0.6,
                },
                "plaster",
                5,
              ),
            );
          if (z > 0) into.quad(ids[0], ids[1], ids[2], ids[3]);
          else into.quad(ids[1], ids[0], ids[3], ids[2]);
        }
      }
    }
    /* 插在堆上的家伙 */
    const tool = str(v, "tool");
    if (tool !== "none") {
      const x = form === "wire" ? 0.05 : -X + w * 0.6,
        y = tops[0](0.15, 0),
        foot = vec(x, y - 0.05, 0.02),
        tip = vec(x + 0.17, y + 0.66, -0.12),
        go = tip.clone().sub(foot).normalize();
      pole(into, foot.clone().addScaledVector(go, 0.12), tip, {
        from: 0.0145,
        colours: woodInk("#cf9f69"),
        seed: 3,
        detail,
        sides: 6,
      });
      pole(into, tip.clone().add(vec(-0.05, -0.005, -0.015)), tip.clone().add(vec(0.05, 0.005, 0.015)), {
        from: 0.0145,
        colours: woodInk("#cf9f69"),
        seed: 4,
        detail: 2,
      });
      const side = vec(0, 0, 1).cross(go).normalize(),
        iron = { base: "#8e9498", light: "#c9cdca", shade: "#666b74" };
      if (tool === "fork")
        for (const k of [-1, 0, 1])
          limb(
            {
              path: [
                foot.clone().addScaledVector(go, 0.15),
                foot
                  .clone()
                  .addScaledVector(go, 0.1)
                  .addScaledVector(side, k * 0.052),
                foot.clone().addScaledVector(side, k * 0.056),
              ],
              radius: () => 0.008,
              around: 4,
              rows: 4,
              colours: iron,
              stuff: "plaster",
            },
            into,
          );
      else {
        const p = (a: number, b: number) => foot.clone().addScaledVector(side, a).addScaledVector(go, b);
        fin(
          into,
          undefined,
          [p(-0.055, 0.01), p(0.055, 0.01), p(0.062, 0.16), p(-0.062, 0.16)],
          ink(iron.base),
          ink(iron.light),
        );
      }
    }
    const extra = str(v, "extra"),
      side = i % 2 ? 1 : -1;
    if (extra === "pumpkin")
      pumpkin(into, {
        at: [side * (X * 0.5), 0, D + 0.17],
        r: 0.12,
        squash: 0.8,
        ribs: 8,
        colour: "#ec9548",
        seed: i + 3,
        detail,
        small: true,
      });
    else if (extra === "basket")
      hamper(l, [side * (X + 0.2), 0, D * 0.5], 0.115, { load: "carrots", seed: i + 1, detail });
  },
  feet: (v, i) => {
    const w = num(v, "wide"),
      n = num(v, "bays"),
      side = i % 2 ? 1 : -1,
      extra = str(v, "extra");
    return [
      ...(str(v, "form") === "wire"
        ? [{ x: 0, z: 0, rx: w * 0.54, rz: w * 0.54, bare: 0.09, dark: 0.55 }]
        : squareFeet((w * n) / 2 + 0.02, w * 0.48)),
      ...(extra === "pumpkin"
        ? [besideFoot((side * w * n) / 4, w * 0.46 + 0.17, 0.1)]
        : extra === "basket"
          ? [besideFoot(side * ((w * n) / 2 + 0.2), w * 0.23, 0.1)]
          : []),
    ];
  },
  blocks: (v) => {
    const n = str(v, "form") === "wire" ? 1 : num(v, "bays"),
      w = num(v, "wide");
    return Array.from({ length: n }, (_, k) => ({
      t: "post" as const,
      x: (k - (n - 1) / 2) * w,
      z: 0,
      r: w * 0.54,
      top: num(v, "tall"),
    }));
  },
});
export default [rooted(frame, { at: 0.8 }), rooted(compost, { at: 0.9 })];
