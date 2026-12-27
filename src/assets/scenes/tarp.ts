import type * as T from "three";
import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import { num, on, str, when, type Detail, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { timber, vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { lampKnobs, lampOf } from "../props/lanterns";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { drape } from "./cloth";
import { berry } from "./crops";
import { cord, pole, potted, wraps } from "./common";
import { prop, squareFeet, squareHem } from "./prop";
import {
  bunting,
  choice,
  CLOTHS,
  crateBox,
  cushion,
  donut,
  hamper,
  pail,
  roam,
  suit,
  toggle,
  woods,
} from "./trinkets";

/* 能歇脚的两样：天幕、木平台 */

/** 折叠小凳：两副交叉的木腿，中间一块布兜着 */
const campStool = (into: Solid, m: T.Matrix4, k: number, cloth: string, wood: string, detail: Detail) => {
  const w = 0.13 * k,
    h = 0.23 * k,
    d = 0.11 * k,
    c = woodInk(wood),
    P = (x: number, y: number, z: number) => vec(x, y, z).applyMatrix4(m);
  for (const x of [1, -1])
    for (const z of [1, -1])
      pole(into, P(x * w, -0.02, z * d * 1.15), P(x * w, h, -z * d), {
        from: 0.0125 * k,
        colours: c,
        seed: x + z * 3 + 5,
        detail: detail === 0 ? 1 : 2,
        sides: 6,
      });
  for (const z of [1, -1])
    pole(into, P(-w * 1.12, h, z * d), P(w * 1.12, h, z * d), {
      from: 0.014 * k,
      colours: c,
      seed: z + 9,
      detail: detail === 0 ? 1 : 2,
      sides: 6,
    });
  const a = ink(cloth),
    b = blend(a, ink("#fff6e4"), 0.6);
  drape(
    into,
    (u, t) =>
      P((u - 0.5) * 2 * w * 0.86, h + 0.012 - 0.045 * k * Math.sin(Math.PI * t), (0.5 - t) * 2 * d * 1.02),
    { nu: 3, nv: 1, split: detail === 2 ? 2 : 4, colour: (q) => (q === 1 ? b : a), lining: "same", seed: 4 },
  );
};
/** 一盏提灯：木头顶、木头底，中间亮的 */
const lantern = (into: Solid, at: T.Vector3, k: number, v: Values, detail: Detail) => {
  const glow = ink(str(v, "glow") ?? "#ffd08a");
  turn(
    {
      steps: [
        { r: 0.034 * k, y: 0, tag: "w" },
        { r: 0.04 * k, y: 0.014 * k, tag: "g" },
        { r: 0.043 * k, y: 0.05 * k, edge: 0, tag: "g" },
        { r: 0.036 * k, y: 0.084 * k, tag: "w" },
        { r: 0.05 * k, y: 0.09 * k, tag: "w" },
        { r: 0.012 * k, y: 0.12 * k, tag: "w", edge: 0 },
        { r: 0.001, y: 0.122 * k, edge: 0 },
      ],
      sides: detail === 2 ? 6 : 9,
      rib: 0,
      wobble: 0,
      bend: (p) => p.add(at),
      face: (_n, _p, _l, tag) => (tag === "g" ? blend(glow, ink("#fff3cc"), 0.35) : ink("#8a6350")),
      edge: () => ink("#c39a72"),
      stuff: "glow",
      round: 0.9,
      seed: 3,
      detail,
    },
    into,
  );
  if (detail < 2)
    cord(
      into,
      [-1, -0.6, 0, 0.6, 1].map((q) =>
        at.clone().add(vec(q * 0.03 * k, 0.105 * k + Math.sqrt(1 - q * q) * 0.055 * k, 0)),
      ),
      { r: 0.0035 * k, colour: "#7f7a78", detail: 2, rows: 8, plain: true },
    );
};

/* ---------- 天幕 ---------- */
type Point = [x: number, y: number, z: number];
/** 布的四个角（左后、右后、右前、左前）和撑着它的杆子 */
const rigOf = (v: Values) => {
  const W = num(v, "wide") / 2,
    D = num(v, "deep") / 2,
    H = num(v, "tall"),
    form = str(v, "form");
  if (form === "lean")
    return {
      corners: [
        [-W, 0.16, -D],
        [W, 0.16, -D],
        [W, H, D],
        [-W, H, D],
      ] as Point[],
      posts: [
        [-W, D],
        [W, D],
      ],
      ridge: 0,
    };
  if (form === "square")
    return {
      corners: [
        [-W, H * 0.94, -D],
        [W, H, -D],
        [W, H * 0.94, D],
        [-W, H, D],
      ] as Point[],
      posts: [
        [-W, -D],
        [W, -D],
        [W, D],
        [-W, D],
      ],
      ridge: 0.1,
    };
  /* 蝶形：中间一道脊，前沿挑高，后沿压低，四条边都往里收成弧 */
  return {
    corners: [
      [-W * 0.94, H * 0.34, -D],
      [W * 0.94, H * 0.34, -D],
      [W * 1.02, H * 0.8, D * 1.04],
      [-W * 1.02, H * 0.8, D * 1.04],
    ] as Point[],
    posts: [
      [-W * 1.06, 0],
      [W * 1.06, 0],
    ],
    ridge: H * 0.43,
  };
};
const tarp = prop({
  id: "tarp",
  name: "天幕",
  span: 0.9,
  habit: { give: 0.1, hz: 3, hush: 0.2, rustle: 0.5, stiff: true },
  staging: { as: ["hero", "near"], mood: ["camp", "coast", "valley", "festival"], wide: 1.05 },
  quiet: ["power", "reach"],
  looks: 8,
  knobs: [
    choice(
      "form",
      "怎么搭",
      "wing",
      [
        ["wing", "蝶形，两根杆"],
        ["square", "四四方方，四根杆"],
        ["lean", "一头落地，斜着搭"],
      ],
      ["square", "wing", "wing", "lean"],
    ),
    choice(
      "print",
      "布的花样",
      "plain",
      [
        ["plain", "一色"],
        ["bars", "宽条"],
        ["hem", "镶边"],
      ],
      ["plain", "bars", "hem", "bars", "hem", "plain"],
    ),
    roam(metres("wide", "多宽", 1, 3, 1.7, 0.05), [1.5, 1.95]),
    roam(metres("deep", "多深", 0.8, 2.4, 1.3, 0.05), [1.15, 1.5]),
    roam(metres("tall", "多高", 0.6, 1.6, 1, 0.02), [0.92, 1.12]),
    { t: "num", key: "slack", name: "布多松", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: 0.25 },
    choice(
      "under",
      "底下摆着",
      "stools",
      [
        ["stools", "小桌和两只折凳"],
        ["mat", "垫子和靠枕"],
        ["crates", "木箱和水桶"],
        ["none", "空着"],
      ],
      ["stools", "mat", "crates"],
    ),
    choice(
      "hung",
      "挂着",
      "lamp",
      [
        ["lamp", "一盏提灯"],
        ["flags", "一串小旗"],
        ["none", "没有"],
      ],
      ["flags", "none", "lamp", "lamp"],
    ),
    ...lampKnobs(0.9, 1.2),
    ...suit(
      "cloth:7:2",
      [["#e9d3ab", "#fbf1dc"], ["#e9d3ab", "#fbf1dc"], ...CLOTHS],
      colour("cloth", "布", "#e9d3ab"),
      when("print", ["bars", "hem"], colour("pale", "布的另一种颜色", "#fbf1dc"), {
        key: "under",
        is: ["mat"],
      }),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 5, 0)),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      { corners, posts, ridge } = rigOf(v),
      form = str(v, "form"),
      slack = num(v, "slack"),
      wood = woodInk(str(v, "wood")),
      a = ink(str(v, "cloth")),
      b = ink(str(v, "pale")),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      H = num(v, "tall"),
      C = corners.map((p) => vec(...p)),
      /* 布面：u 从左到右，t 从前到后 */
      sheet = (u: number, t: number) => {
        const p = C[3].clone().lerp(C[2], u).lerp(C[0].clone().lerp(C[1], u), t),
          su = Math.sin(Math.PI * u),
          st = Math.sin(Math.PI * t);
        if (form === "wing") {
          /* 脊在正中，从两头的杆顶绷过来，中间坠一点；布边往里收成弧 */
          const q = 1 - Math.abs(t * 2 - 1);
          p.y += ridge * q ** 1.08 - slack * 0.1 * su * q - 0.03 * su * (1 - q);
          p.x *= 1 + 0.1 * q - 0.13 * st * (1 - q);
          p.z *= 1 - 0.3 * su * (1 - q);
        } else {
          p.y += ridge * su * st - slack * 0.13 * su * st;
          p.z -= Math.sign(0.5 - t) * 0.07 * su * Math.abs(t * 2 - 1) ** 3;
          p.x -= Math.sign(u - 0.5) * 0.06 * st * Math.abs(u * 2 - 1) ** 3;
        }
        return p;
      },
      print = str(v, "print"),
      n = print === "bars" ? 7 : print === "hem" ? 9 : 1,
      m = print === "hem" ? 7 : 1;
    drape(into, sheet, {
      nu: n,
      nv: m,
      split: plain
        ? Math.max(1, Math.ceil(5 / Math.max(n, m)))
        : Math.max(2, Math.ceil((detail ? 10 : 14) / Math.max(n, m))),
      colour: (x, y) =>
        print === "bars"
          ? x % 2
            ? b
            : a
          : print === "hem"
            ? x === 0 || x === n - 1 || y === 0 || y === m - 1
              ? a
              : b
            : a,
      lining: "same",
      seed: i,
      loose: {
        free: (u, t) =>
          smooth(0, 0.22, u) *
          smooth(1, 0.78, u) *
          smooth(0, 0.16, t) *
          smooth(1, 0.84, t) *
          (form === "wing" ? 0.35 + 0.65 * smooth(0, 0.22, Math.abs(t - 0.5)) : 1),
        give: 0.9 + slack * 0.5,
        hz: 2.1 - slack * 0.7,
        hush: 0.14,
        belly: 0.03 + slack * 0.05,
        firm: 0.9,
        perch: true,
      },
    });
    yield;
    /* 杆子、拉绳、地钉 */
    const peg = (p: T.Vector3, at: T.Vector3) => {
      cord(into, [at, p], { r: 0.006, detail: detail === 0 ? 1 : 2 });
      if (!plain)
        pole(
          into,
          p.clone().add(vec(Math.sign(p.x) * -0.012, -0.07, 0)),
          p.clone().add(vec(Math.sign(p.x) * 0.02, 0.05, 0)),
          { from: 0.013, colours: wood, seed: 3, detail: 2 },
        );
    };
    posts.forEach(([x, z], k) => {
      const top = form === "wing" ? vec(x, H * 1.0, z) : sheet(x > 0 ? 1 : 0, z > 0 ? 0 : 1);
      pole(into, vec(x * 1.0, -0.09, z), top.clone().add(vec(0, 0.07, 0)), {
        from: 0.026,
        to: 0.021,
        colours: wood,
        seed: i * 5 + k,
        detail,
        sides: 7,
      });
      wraps(into, {
        m: place([top.x, top.y + 0.004, top.z]),
        r: 0.024,
        thick: 0.018,
        count: 2,
        seed: k,
        detail,
      });
      peg(
        vec(
          x + Math.sign(x) * (form === "wing" ? 0.42 : 0.3),
          0.03,
          form === "wing" ? 0 : z + Math.sign(z) * 0.22,
        ),
        top,
      );
    });
    if (form === "wing") C.forEach((p) => peg(vec(p.x * 1.2, 0.03, p.z * (p.z > 0 ? 1.62 : 1.3)), p));
    else if (form === "lean") for (const s of [0, 1]) peg(vec(C[s].x * 1.06, 0.02, C[s].z - 0.16), C[s]);
    yield;
    /* 底下摆着的 */
    const under = str(v, "under"),
      z0 = form === "lean" ? 0.12 : 0;
    if (under === "stools") {
      const y = 0.25;
      for (const s of [1, -1])
        timber(into, [vec(s * 0.19, -0.04, z0 - 0.1), vec(s * 0.19, y, z0 + 0.1)], {
          wide: 0.026,
          tall: 0.026,
          up: vec(1, 0, 0),
          colours: wood,
          seed: i + s,
          bevel: 0.004,
        });
      for (const s of [1, -1])
        timber(into, [vec(s * 0.19, -0.04, z0 + 0.1), vec(s * 0.19, y, z0 - 0.1)], {
          wide: 0.026,
          tall: 0.026,
          up: vec(1, 0, 0),
          colours: wood,
          seed: i + s + 4,
          bevel: 0.004,
        });
      for (let k = 0; k < (plain ? 1 : 4); k++) {
        const w = 0.29 / (plain ? 1 : 4);
        timber(
          into,
          [
            vec(-0.26, y + 0.012, z0 - 0.145 + w * (k + 0.5)),
            vec(0.26, y + 0.012, z0 - 0.145 + w * (k + 0.5)),
          ],
          { wide: w * 0.92, tall: 0.024, colours: wood, seed: i + k + 9, bevel: plain ? 0.002 : 0.005 },
        );
      }
      campStool(into, place([-0.47, 0, z0 + 0.06], 1.35), 1, str(v, "cloth"), str(v, "wood"), detail);
      campStool(into, place([0.47, 0, z0 + 0.02], -1.75), 1, str(v, "cloth"), str(v, "wood"), detail);
      /* 桌上一只壶、一碟果子 */
      donut(into, place([0.12, y + 0.036, z0]), {
        R: 0.05,
        r: 0.012,
        bits: plain ? 7 : 12,
        around: 4,
        flat: 0.8,
        ink: (_q, nn) => blend(ink("#8fb7ae"), ink("#fffaf0"), smooth(0, 1, nn.y) * 0.4),
      });
      for (const k of [0, 1, 2])
        berry(into, {
          at: [0.12 + Math.sin(k * 2.1) * 0.024, y + 0.05, z0 + Math.cos(k * 2.1) * 0.024],
          r: 0.024,
          colour: k ? "#dd6a55" : "#ecb052",
          seed: k,
          detail: detail === 0 ? 1 : 2,
        });
      turn(
        {
          steps: [
            { r: 0.03, y: y + 0.025 },
            { r: 0.044, y: y + 0.045, edge: 0 },
            { r: 0.04, y: y + 0.085 },
            { r: 0.018, y: y + 0.105 },
            { r: 0.001, y: y + 0.12, edge: 0 },
          ],
          sides: plain ? 6 : 10,
          rib: 0,
          bend: (p) => p.add(vec(-0.12, 0, z0)),
          face: (nn) => blend(ink("#d9805f"), ink("#ffe4cf"), smooth(-0.1, 1, nn.y) * 0.5),
          edge: () => ink("#f0b79c"),
          stuff: "plaster",
          round: 0.9,
          seed: 2,
          detail,
        },
        into,
      );
    } else if (under === "mat") {
      const c = ink(str(v, "cloth"));
      drape(
        into,
        (u, t) =>
          vec((u - 0.5) * W * 1.35, 0.035 + 0.006 * Math.sin(u * 9 + t * 5), z0 + (0.5 - t) * D * 1.1),
        {
          nu: plain ? 1 : 7,
          nv: 1,
          split: plain ? 1 : 2,
          colour: (q) => (q % 2 ? b : blend(c, ink("#d98a70"), 0.45)),
          seed: 4,
        },
      );
      cushion(
        into,
        place([-W * 0.34, 0.1, z0 - D * 0.2], 0.3),
        [0.34, 0.12, 0.3],
        "#e08a74",
        detail,
        "#fff1dc",
      );
      cushion(
        into,
        place([W * 0.3, 0.1, z0 - D * 0.12], -0.4),
        [0.34, 0.12, 0.3],
        "#7fb0a4",
        detail,
        "#fff1dc",
      );
      cushion(
        into,
        place([-W * 0.04, 0.15, z0 - D * 0.4], 0.1, 1, 1.0),
        [0.3, 0.1, 0.26],
        "#f0c26e",
        detail,
        "#fff1dc",
      );
      hamper(l, [W * 0.05, 0.04, z0 + D * 0.22], 0.1, { load: "apples", seed: i + 1, detail });
    } else if (under === "crates") {
      crateBox(l, place([-W * 0.36, 0, z0 - 0.02], 0.15), [0.34, 0.19, 0.25], {
        lid: true,
        seed: i + 1,
        detail,
        wood: str(v, "wood"),
      });
      crateBox(l, place([-W * 0.36 + 0.02, 0.206, z0 - 0.02], -0.2), [0.24, 0.14, 0.19], {
        load: "carrots",
        seed: i + 2,
        detail,
      });
      pail(l, [W * 0.12, 0, z0 + 0.12], 0.085, { load: "water", metal: true, seed: i, detail });
      campStool(into, place([W * 0.46, 0, z0 - 0.05], 0.4), 1.05, str(v, "cloth"), str(v, "wood"), detail);
    }
    const hung = str(v, "hung");
    if (hung === "lamp") {
      const p = lampAt(v);
      cord(into, [sheet(0.5, form === "wing" ? 0.5 : 0.42), p.clone().add(vec(0, 0.2, 0))], {
        r: 0.0045,
        detail: 2,
      });
      lantern(into, p, 1.25, v, detail);
    } else if (hung === "flags") {
      const [p, q] =
        form === "wing"
          ? [vec(-W * 1.05, H * 0.86, 0.02), vec(W * 1.05, H * 0.86, 0.02)]
          : [sheet(0, 0).add(vec(0, -0.03, 0.02)), sheet(1, 0).add(vec(0, -0.03, 0.02))];
      bunting(l, p, q, {
        sag: 0.09,
        flags: Math.round(W * 11),
        size: 0.1,
        inks: ["#e08a74", "#f1c56e", "#fff1dc", "#8fb7ae"],
        detail,
        seed: i,
      });
    }
  },
  lamps: (v) => {
    if (str(v, "hung") !== "lamp") return [];
    const p = lampAt(v);
    return [lampOf(v, p.x, p.y + 0.06, p.z, 1)];
  },
  feet: (v) => {
    const { posts } = rigOf(v),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2;
    return [
      ...posts.map(([x, z]) => ({ x, z, rx: 0.04, rz: 0.04, bare: 0.08, dark: 0.45 })),
      { x: 0, z: 0, rx: W * 0.75, rz: D * 0.72, clear: 0.55, trim: 0.7, bare: 0.05, dark: 0.3 },
    ];
  },
  blocks: (v) =>
    rigOf(v).posts.map(([x, z]) => ({ t: "post" as const, x, z, r: 0.035, top: num(v, "tall") })),
});
/** 提灯挂在哪 */
const lampAt = (v: Values) => {
  const H = num(v, "tall"),
    form = str(v, "form");
  return vec(
    0,
    form === "wing" ? H * 0.62 : form === "square" ? H * 0.62 : H * 0.36,
    form === "lean" ? 0.12 : 0,
  );
};

/* ---------- 木平台 ---------- */
const deck = prop({
  id: "wood-deck",
  name: "木平台",
  span: 0.8,
  looks: 8,
  staging: { as: ["hero", "near", "water"], mood: ["garden", "coast", "camp", "east", "valley"], wide: 1 },
  knobs: [
    choice(
      "form",
      "形状",
      "square",
      [
        ["square", "四方的"],
        ["round", "圆的"],
        ["two", "高低两层"],
      ],
      ["square", "round", "two", "square", "round", "two", "square", "square"],
    ),
    roam(metres("wide", "多宽", 0.7, 2.6, 1.5, 0.05), [1.3, 1.75]),
    roam(metres("deep", "多深", 0.6, 2.2, 1.15, 0.05), [1.0, 1.35]),
    roam(metres("high", "多高", 0.06, 0.5, 0.17, 0.01), [0.12, 0.26]),
    roam(count("boards", "几块木板", 4, 18, 10), [7, 13]),
    choice(
      "rail",
      "栏杆",
      "none",
      [
        ["none", "没有"],
        ["rope", "几根柱子拉着绳"],
        ["wood", "矮木栏"],
      ],
      ["none", "none", "rope", "wood"],
    ),
    choice(
      "set",
      "上头摆着",
      "table",
      [
        ["table", "小矮桌和坐垫"],
        ["pots", "几盆花"],
        ["lounge", "一张躺椅"],
        ["none", "空着"],
      ],
      ["pots", "lounge", "table", "table"],
    ),
    toggle("steps", "有台阶", true),
    ...suit(
      "pad:0:1",
      [
        ["#e08a74", "#fff0df"],
        ["#e08a74", "#fff0df"],
        ["#7fb0a4", "#f7f1dd"],
        ["#7f9fc0", "#f6f0e4"],
        ["#e6bb62", "#fff4d9"],
      ],
      colour("pad", "垫子", "#e08a74"),
      colour("pale", "垫子的底色", "#fff0df"),
    ),
    roam(colour("bloom", "花", "#f3a3ae"), ["#f3a3ae", "#f5cb6a", "#fff0dc", "#c3a2dc"]),
    roam(colour("wood", "木头", "#bd9066"), woods("#bd9066", 4, 5)),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 61 + 4),
      plain = detail === 2,
      form = str(v, "form"),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      H = num(v, "high"),
      wood = woodInk(str(v, "wood")),
      n = plain ? 4 : num(v, "boards"),
      bevel = plain ? 0.002 : 0.0075,
      /* 第 z 处的木板该多长：圆的两头短 */
      half = (z: number) => (form === "round" ? W * Math.sqrt(Math.max(0.02, 1 - (z / D) ** 2)) : W),
      level = (y: number, X0: number, X1: number, z0: number, z1: number, count_: number, seed: number) => {
        for (let k = 0; k < count_; k++) {
          const w = (z1 - z0) / count_,
            z = z0 + w * (k + 0.5),
            q = form === "round" ? half(z) : 0,
            [a, b] = form === "round" ? [-q, q] : [X0, X1];
          timber(
            into,
            [
              vec(a - r.of(0, 0.014), y - 0.018 + r.of(-0.002, 0.002), z),
              vec(b + r.of(0, 0.014), y - 0.018, z),
            ],
            { wide: w * 0.955, tall: 0.036, colours: wood, seed: seed + k, bevel },
          );
        }
      };
    if (form === "two") {
      /* 后面高一层，前面低一层 */
      level(H, -W, W, -D * 0.1, D, Math.ceil(n * 0.55), i * 20);
      level(H + 0.13, -W, W * 0.35, -D, -D * 0.1, Math.ceil(n * 0.45), i * 20 + 40);
      timber(into, [vec(-W, H + 0.06, -D * 0.1 + 0.004), vec(W * 0.35, H + 0.06, -D * 0.1 + 0.004)], {
        wide: 0.03,
        tall: 0.12,
        colours: wood,
        seed: i + 3,
        bevel,
      });
      for (const [x, z] of [
        [-W * 0.92, -D * 0.92],
        [W * 0.28, -D * 0.92],
        [W * 0.28, -D * 0.2],
        [-W * 0.92, -D * 0.2],
      ])
        pole(into, vec(x, -0.1, z), vec(x, H + 0.1, z), {
          from: 0.042,
          colours: wood,
          seed: i + Math.round(x * 9),
          detail: detail === 0 ? 1 : 2,
          sides: 7,
          /* 顶在台板底下，看不见锯面 */ years: 0,
        });
      timber(into, [vec(W * 0.35 - 0.02, H + 0.075, -D), vec(W * 0.35 - 0.02, H + 0.075, -D * 0.12)], {
        wide: 0.03,
        tall: 0.075,
        colours: wood,
        seed: i + 5,
        bevel,
      });
    } else level(H, -W, W, -D, D, n, i * 20);
    yield;
    /* 底下的梁和墩子 */
    const zs =
      form === "round"
        ? [-D * 0.62, 0, D * 0.62]
        : form === "two"
          ? [0.02, D * 0.88]
          : [-D * 0.88, 0, D * 0.88];
    for (const z of zs) {
      const x = half(z) * 0.95;
      for (const s of [1, -1, 0])
        pole(into, vec(s * x, -0.1, z), vec(s * x, H - 0.05, z), {
          from: 0.045,
          colours: wood,
          seed: i + s * 3 + Math.round(z * 9) + 40,
          detail: detail === 0 ? 1 : 2,
          sides: 8,
        });
    }
    if (form !== "round") {
      for (const s of [1, -1])
        timber(
          into,
          [
            vec(s * (W - 0.035), H - 0.068, form === "two" ? -D * 0.05 : -D),
            vec(s * (W - 0.035), H - 0.068, D),
          ],
          { wide: 0.042, tall: 0.066, colours: wood, seed: i + s + 60, bevel },
        );
      timber(into, [vec(-W, H - 0.068, D - 0.03), vec(W, H - 0.068, D - 0.03)], {
        wide: 0.042,
        tall: 0.066,
        colours: wood,
        seed: i + 63,
        bevel,
      });
    } else {
      /* 圆的外沿一圈弯木条 */
      const m = plain ? 10 : 22;
      timber(
        into,
        Array.from({ length: m + 1 }, (_, k) =>
          vec(Math.sin((k / m) * 6.283) * W * 0.985, H - 0.066, Math.cos((k / m) * 6.283) * D * 0.985),
        ),
        { wide: 0.032, tall: 0.068, colours: wood, seed: i + 63, bevel },
      );
    }
    /* 台阶：在正前面 */
    if (on(v, "steps") && H > 0.09) {
      const m = H > 0.24 ? 2 : 1;
      for (let k = 0; k < m; k++) {
        const y = (H * (m - k)) / (m + 1),
          z = D + 0.08 + k * 0.13;
        timber(into, [vec(-0.24, y - 0.016, z), vec(0.24, y - 0.016, z)], {
          wide: 0.13,
          tall: 0.034,
          colours: wood,
          seed: i + k + 70,
          bevel,
        });
        for (const s of [1, -1])
          timber(into, [vec(s * 0.19, -0.06, z), vec(s * 0.19, y - 0.02, z)], {
            wide: 0.05,
            tall: 0.1,
            colours: wood,
            seed: i + k + s + 75,
            bevel,
          });
      }
    }
    yield;
    /* 栏杆：绕着后面和两边 */
    const rail = str(v, "rail"),
      base = (x: number, z: number) => (form === "two" && z < -D * 0.1 && x < W * 0.36 ? H + 0.13 : H);
    if (rail !== "none") {
      const path: T.Vector3[] = [];
      if (form === "round")
        for (let k = 0; k <= 8; k++)
          path.push(
            vec(Math.sin(0.75 + (k / 8) * 4.78) * W * 0.95, 0, Math.cos(0.75 + (k / 8) * 4.78) * D * 0.95),
          );
      else {
        const [x, z] = [W - 0.045, D - 0.045],
          right = form === "two" ? W * 0.35 - 0.045 : x;
        path.push(
          vec(-x, 0, z),
          vec(-x, 0, z * 0.33),
          vec(-x, 0, -z * 0.33),
          vec(-x, 0, -z),
          vec(-x + (right + x) * 0.36, 0, -z),
          vec(-x + (right + x) * 0.68, 0, -z),
          vec(right, 0, -z),
        );
        if (form !== "two") path.push(vec(x, 0, -z * 0.33), vec(x, 0, z * 0.33), vec(x, 0, z));
      }
      const tall = rail === "rope" ? 0.27 : 0.3;
      path.forEach((p, k) => {
        const y = base(p.x, p.z);
        pole(into, p.clone().setY(y - 0.03), p.clone().setY(y + tall), {
          from: 0.026,
          to: 0.023,
          colours: wood,
          seed: i + k + 80,
          detail: detail === 0 ? 1 : 2,
          sides: 7,
        });
        if (rail === "rope" && !plain)
          wraps(into, {
            m: place([p.x, y + tall * 0.84, p.z]),
            r: 0.025,
            thick: 0.014,
            count: 2,
            seed: k,
            detail: 2,
          });
        if (!k) return;
        const q = path[k - 1],
          y0 = base(q.x, q.z);
        if (rail === "rope") {
          const sag = 0.055;
          for (const t of [0.84])
            cord(
              into,
              [0, 0.25, 0.5, 0.75, 1].map((s) =>
                q
                  .clone()
                  .lerp(p, s)
                  .setY(y0 + (y - y0) * s + tall * t - sag * 4 * s * (1 - s)),
              ),
              { r: 0.0095, detail: detail === 0 ? 1 : 2, rows: plain ? 3 : 6 },
            );
        } else
          for (const t of plain ? [1] : [1, 0.52])
            timber(into, [q.clone().setY(y0 + tall * t), p.clone().setY(y + tall * t)], {
              wide: t === 1 ? 0.06 : 0.026,
              tall: t === 1 ? 0.03 : 0.045,
              colours: wood,
              seed: i + k + 95,
              bevel: plain ? 0.002 : 0.006,
            });
      });
    }
    yield;
    /* 摆着的 */
    const set = str(v, "set"),
      [cx, cz, cy] = form === "two" ? [0, D * 0.42, H] : [0, -0.02, H];
    if (set === "table") {
      pole(into, vec(cx, cy, cz), vec(cx, cy + 0.12, cz), {
        from: 0.07,
        to: 0.06,
        colours: woodInk("#a9774f"),
        seed: i,
        detail,
        sides: 8,
      });
      pole(into, vec(cx, cy + 0.115, cz), vec(cx, cy + 0.15, cz), {
        from: 0.21,
        to: 0.205,
        colours: woodInk("#c49568"),
        seed: i + 1,
        detail,
        sides: 13,
      });
      for (const [x, z, y, c] of [
        [-0.38, 0.05, 0.2, str(v, "pad")],
        [0.38, -0.02, -0.3, str(v, "pale")],
        ...(form === "two" ? [] : [[0.02, -0.33, 0.1, str(v, "pad")] as const]),
      ] as const)
        cushion(
          into,
          place([cx + x, cy + 0.038, cz + z], y),
          [0.27, 0.075, 0.27],
          c,
          detail,
          c === str(v, "pad") ? str(v, "pale") : str(v, "pad"),
        );
      potted(l, vec(cx + 0.03, cy + 0.15, cz - 0.02), 0.85, str(v, "bloom"), i + 3, detail);
    } else if (set === "pots") {
      for (const [x, z, k] of [
        [-0.72, -0.55, 1.9],
        [-0.42, -0.68, 1.35],
        [0.72, 0.2, 1.6],
      ])
        potted(
          l,
          vec(half(z * D) * x, base(half(z * D) * x, z * D), z * D),
          k,
          k > 1.5 ? str(v, "bloom") : "#fff0dc",
          i * 3 + Math.round(k * 10),
          detail,
        );
    } else if (set === "lounge") {
      /* 躺椅：木框上铺一长条软垫，靠背支起来 */
      const y = cy + 0.13,
        yaw = 0.2,
        m = place([cx - 0.05, 0, cz], yaw),
        P = (a: number, b: number, c: number) => vec(a, b, c).applyMatrix4(m),
        c = woodInk("#c49568");
      for (const z of [1, -1]) {
        timber(into, [P(-0.2, y, z * 0.13), P(0.44, y, z * 0.13)], {
          wide: 0.03,
          tall: 0.045,
          colours: c,
          seed: i + z,
          bevel,
        });
        for (const x of [-0.16, 0.4])
          timber(into, [P(x, cy, z * 0.13), P(x, y, z * 0.13)], {
            wide: 0.032,
            tall: 0.032,
            colours: c,
            seed: i + z + x * 9,
            bevel,
          });
        timber(into, [P(-0.18, y + 0.01, z * 0.13), P(-0.43, y + 0.24, z * 0.13)], {
          wide: 0.03,
          tall: 0.034,
          colours: c,
          seed: i + z + 9,
          bevel,
        });
      }
      cushion(
        into,
        place([0, 0, 0])
          .multiply(m)
          .multiply(place([0.13, y + 0.052, 0])),
        [0.62, 0.072, 0.27],
        str(v, "pad"),
        detail,
        str(v, "pale"),
      );
      cushion(
        into,
        m.clone().multiply(place([-0.32, y + 0.165, 0], 0, 1, 0, -0.75)),
        [0.36, 0.075, 0.27],
        str(v, "pad"),
        detail,
        str(v, "pale"),
      );
      cushion(
        into,
        m.clone().multiply(place([-0.345, y + 0.245, 0], 0, 1, 0, -0.75)),
        [0.13, 0.07, 0.2],
        str(v, "pale"),
        detail,
      );
    }
  },
  feet: (v) => {
    const W = num(v, "wide") / 2,
      D = num(v, "deep") / 2;
    return [
      ...(str(v, "form") === "round"
        ? [{ x: 0, z: 0, rx: W, rz: D, bare: 0.09, dark: 0.55 }]
        : squareFeet(W, D)),
      ...(on(v, "steps") ? [{ x: 0, z: D + 0.16, rx: 0.27, rz: 0.12, bare: 0.09, dark: 0.3 }] : []),
    ];
  },
  hem: (v) =>
    str(v, "form") === "round" ? undefined : squareHem(num(v, "wide") / 2 + 0.02, num(v, "deep") / 2 + 0.02),
  blocks: (v) => {
    const W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      H = num(v, "high");
    return [
      { t: "slab", x: 0, z: 0, rx: W, rz: D, yaw: 0, top: H },
      ...(str(v, "form") === "two"
        ? [
            {
              t: "slab" as const,
              x: -W * 0.32,
              z: -D * 0.55,
              rx: W * 0.68,
              rz: D * 0.45,
              yaw: 0,
              top: H + 0.13,
            },
          ]
        : []),
      ...[-0.7, 0, 0.7].map((t) => ({ t: "post" as const, x: t * W, z: 0, r: D * 0.6, top: H * 0.95 })),
    ];
  },
});
export default [rooted(tarp, { at: 0.9 }), rooted(deck, { at: 0.9 })];
