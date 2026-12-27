import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import { carve, chisel } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Site,
  type Values,
} from "../../engine/things/types";
import { looks, stand } from "../scenes/common";
import { round } from "../props/round";
import { turn } from "../props/turn";
import { Curve } from "../../engine/kit/curve";
import { bow, vec } from "./festive";

const SPAN = 0.4;

/** 纸盒子的一块：角上圆一点，棱是浅的。size 是宽、高、深，底在 m 的 y=0 */
const card = (
  into: Solid,
  m: T.Matrix4,
  o: { size: V3; colour: string; bevel: number; seed: number; detail: Detail },
) => {
  const r = dice(o.seed * 17 + 3),
    [w, h, d] = o.size.map((v) => v / 2),
    lean = () => (r() - 0.5) * 0.03,
    c = ink(o.colour),
    light = blend(c, ink("#fff1dc"), 0.26),
    deep = blend(c, ink("#5f4258"), 0.24),
    edge = blend(c, ink("#fff3e0"), 0.4),
    block = carve(
      [w * 1.1, h, d * 1.1],
      [
        [1, 0, w],
        [-1, 0, w],
        [0, 1, d],
        [0, -1, d],
      ].map(([x, z, far]) => ({ n: vec(x || lean(), 0, z || lean()).normalize(), d: far })),
    );
  into.add(
    chisel(block, {
      stuff: "plaster",
      seed: o.seed,
      bevel: o.detail === 2 ? 0 : o.bevel,
      round: 0.14,
      face: (n, _at, luck) =>
        (n.y > 0.7 ? light : blend(c, deep, smooth(0.5, -1, n.x * 0.6 + n.z * 0.4) * 0.55))
          .clone()
          .multiplyScalar(0.97 + luck * 0.05),
      edge: () => edge,
    }),
    m.clone().multiply(new T.Matrix4().makeTranslation(0, h, 0)),
  );
};

export type Gift = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 宽、高、深 */ size: V3;
  round?: boolean;
  paper: string;
  ribbon: string;
  seed: number;
  /** 纸上印的：素的、竖条、圆点 */ print?: "plain" | "stripe" | "dots";
};
/** 一个礼物：盒身、大一圈的盒盖、十字丝带、蝴蝶结 */
export const gift = (
  into: Solid,
  g: Gift,
  o: { strap: number; bow: number; detail: Detail; m?: T.Matrix4 },
) => {
  const { detail } = o,
    [w, h, d] = g.size,
    m = (o.m ?? new T.Matrix4()).clone().multiply(place([g.x, g.y, g.z], g.yaw)),
    lid = Math.min(0.075, h * 0.3),
    body = h - lid,
    /* 盒身比盖子缩进去多少，丝带又比纸高出来多少 */
    thin = 0.93,
    e = 0.009,
    bevel = Math.min(0.0065, w * 0.03),
    strap = Math.min(w, d) * 0.2 * o.strap,
    at = (y: number) => m.clone().multiply(new T.Matrix4().makeTranslation(0, y, 0)),
    one = (size: V3, y: number, colour: string, seed: number, soft = 1) =>
      card(into, at(y), { size, colour, bevel: bevel * soft, seed: g.seed * 9 + seed, detail });
  if (g.round) {
    /* 圆盒子：车出来的 */
    const c = ink(g.paper),
      light = blend(c, ink("#fff1dc"), 0.26),
      deep = blend(c, ink("#5f4258"), 0.24),
      edge = blend(c, ink("#fff3e0"), 0.4),
      R = w / 2,
      drum = new Solid();
    turn(
      {
        steps: [
          { r: R * thin, y: 0 },
          { r: R * thin, y: body + 0.002, edge: 0 },
          { r: R, y: body },
          { r: R, y: h, edge: bevel },
          { r: 0, y: h + 0.001 },
        ],
        sides: detail === 2 ? 8 : 16,
        rib: 0,
        wobble: 0.003,
        face: (n) =>
          n.y > 0.7 ? light.clone() : blend(c, deep, smooth(0.5, -1, n.x * 0.6 + n.z * 0.4) * 0.55),
        edge: () => edge,
        stuff: "plaster",
        round: 0.95,
        seed: g.seed,
        detail,
      },
      drum,
    );
    into.add(drum, m);
  } else {
    one([w * thin, body + 0.004, d * thin], 0, g.paper, 1);
    one([w, lid, d], body, g.paper, 2);
  }
  /* 印花：竖条是薄薄一层，圆点贴在四面和盖子上。凑近才看得清，远处不画 */
  const print = detail < 2 ? (g.print ?? "plain") : "plain",
    pale = "#" + blend(ink(g.paper), ink("#fff6e6"), 0.55).getHexString();
  if (print === "stripe" && !g.round)
    for (const t of [-0.36, -0.18, 0.18, 0.36]) {
      const s = w * 0.055,
        at2 = (x: number, z: number, size: V3) =>
          card(into, m.clone().multiply(new T.Matrix4().makeTranslation(x, 0, z)), {
            size,
            colour: pale,
            bevel: 0,
            seed: g.seed,
            detail: 2,
          });
      at2(w * t, 0, [s, h + 0.0022, d + 0.0022]);
      at2(0, d * t, [w + 0.0022, h + 0.0021, s]);
    }
  if (print === "dots") {
    const r = dice(g.seed * 5 + 1),
      c = ink(pale),
      dot = (p: T.Vector3, n: T.Vector3, size: number) => {
        const u = new T.Vector3()
            .crossVectors(Math.abs(n.y) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0), n)
            .normalize(),
          q = new T.Vector3().crossVectors(n, u),
          N = n.clone().transformDirection(m),
          put = (e: T.Vector3) => {
            e.applyMatrix4(m);
            return into.put({ p: [e.x, e.y, e.z], n: [N.x, N.y, N.z], ink: c, skin: [0, 0] }, "plaster", 3);
          },
          mid = put(p.clone().addScaledVector(n, 0.0016)),
          rim = Array.from({ length: 7 }, (_, k) =>
            put(
              p
                .clone()
                .addScaledVector(n, 0.0016)
                .addScaledVector(u, Math.cos((k / 7) * 6.283) * size)
                .addScaledVector(q, Math.sin((k / 7) * 6.283) * size),
            ),
          );
        rim.forEach((k, j) => into.tri(mid, k, rim[(j + 1) % 7]));
      },
      size = w * 0.052;
    for (const [nx, nz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ])
      for (const a of [-0.31, 0.31])
        for (const b of [0.2, 0.52]) {
          const u = a + r.of(-0.05, 0.05),
            y = body * (b + r.of(-0.04, 0.04)) + (a > 0 ? body * 0.14 : 0);
          if (g.round) {
            const t = Math.atan2(nx, nz) + u * 1.4;
            dot(
              vec(Math.sin(t) * (w / 2) * thin, y, Math.cos(t) * (w / 2) * thin),
              vec(Math.sin(t), 0, Math.cos(t)),
              size,
            );
          } else
            dot(
              vec(nx ? (nx * w * thin) / 2 : u * w, y, nz ? (nz * d * thin) / 2 : u * d),
              vec(nx, 0, nz),
              size,
            );
        }
    for (const [a, b] of [
      [-0.3, -0.28],
      [0.3, -0.3],
      [-0.29, 0.3],
      [0.31, 0.29],
    ])
      dot(vec(a * w * (g.round ? 0.8 : 1), h, b * d * (g.round ? 0.8 : 1)), vec(0, 1, 0), size);
  }
  /* 十字丝带：盒身一层、盒盖一层，跟着盖子的边拐出来 */
  for (const [x, z, k] of [
    [w, strap, 0],
    [strap, d, 1],
  ]) {
    const long = (v: number, t: number) => (v === strap ? v : v * t + e * 2);
    if (detail < 2) one([long(x, thin), body, long(z, thin)], 0, g.ribbon, 3 + k, 0.5);
    /* 远处盒身和盒盖上的丝带合成一条 */
    const from = detail < 2 ? body - 0.001 : 0;
    one([long(x, 1), h - from + e + k * 0.001, long(z, 1)], from, g.ribbon, 5 + k, 0.5);
  }
  if (o.bow > 0)
    bow(into, at(h + e * 0.6).multiply(new T.Matrix4().makeRotationY(0.5 + (g.seed % 3) * 0.35)), {
      size: Math.min(0.17, 0.05 + Math.min(w, d) * 0.4) * o.bow,
      colour: g.ribbon,
      detail,
      seed: g.seed,
    });
};

/** 一堆礼物怎么摆：最大的在后面，其余围着它往前排，多出来的摞上去 */
const pile = (v: Values, i: number): Gift[] => {
  const r = dice(i * 83 + 11),
    n = num(v, "count"),
    S = num(v, "size"),
    vary = num(v, "vary"),
    tall = num(v, "tall"),
    cream = str(v, "ribbon"),
    papers = [str(v, "one"), str(v, "two"), str(v, "three"), str(v, "four")],
    out: Gift[] = [],
    print = str(v, "print"),
    /* 转角以后占多大的圆，稍微松一点，允许盒角挨着 */
    room = (g: Gift) => Math.hypot(g.size[0], g.size[2]) * 0.385;
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? Math.min(1, k / 4) : 0,
      w = S * (1 - vary * 0.62 * t) * r.of(0.93, 1.07),
      deep = w * r.of(0.86, 1.06),
      /* 高的、方的、扁的都有 */
      h = w * tall * [1.2, 0.92, 0.72, 0.84, 0.7, 0.62][k % 6] * r.of(0.94, 1.08),
      paper = papers[[0, 1, 2, 3, 0, 2, 3, 1, 0][k]],
      round = (k + i) % 5 === 3,
      g: Gift = {
        x: 0,
        y: 0,
        z: 0,
        yaw: r.of(-0.5, 0.5) + (k ? 0 : 0.2),
        size: [w, h, round ? w : deep],
        round,
        paper,
        /* 米色的纸配红丝带，不然看不见 */
        ribbon: paper === papers[2] ? papers[0] : k === 4 ? papers[1] : cream,
        seed: i * 20 + k,
        /* 混着的：三个里头一个素的、一个条纹、一个圆点 */
        print: (print === "mix"
          ? (["plain", "stripe", "dots"] as const)[(k + i) % 3]
          : print) as Gift["print"],
      };
    if (k === 0) {
      g.z = -S * 0.28;
    } else if (k > 4 && out[k - 5]) {
      /* 摞在底下那个的盖子上，盖住它的蝴蝶结 */
      const under = out[k - 5];
      Object.assign(g, {
        x: under.x,
        z: under.z,
        y: under.y + under.size[1],
        yaw: under.yaw + r.of(0.3, 0.7),
      });
      const fit = Math.min(1, (under.size[0] * 0.84) / w);
      g.size = [w * fit, h * fit, g.size[2] * fit];
    } else {
      /* 左、右、左前、右前，挨着往外推到不撞为止 */
      const a = [0, -1.25, 1.2, -0.42, 0.5][k] + r.of(-0.12, 0.12) + (i % 2 ? 0.1 : 0),
        dir = [Math.sin(a), Math.cos(a)];
      for (let far = 0.02; far < 3; far += 0.01) {
        g.x = dir[0] * far;
        g.z = -S * 0.28 + dir[1] * far;
        if (out.every((o) => Math.hypot(o.x - g.x, o.z - g.z) > room(o) + room(g))) break;
      }
    }
    out.push(g);
  }
  /* 整堆的中心挪回原点 */
  const low = out.filter((g) => !g.y),
    mid = (k: "x" | "z") => low.reduce((s, g) => s + g[k], 0) / low.length,
    [mx, mz] = [mid("x"), mid("z")];
  for (const g of out) {
    g.x -= mx;
    g.z -= mz;
  }
  return out;
};

/** 旁边那样东西放在哪：右前方，挨着最外面的盒子 */
const asideOf = (v: Values, i: number): [x: number, z: number] => {
  const low = pile(v, i).filter((g) => !g.y),
    a = (i % 2 ? -1 : 1) * 1.05,
    [dx, dz] = [Math.sin(a), Math.cos(a)],
    far = Math.max(...low.map((g) => g.x * dx + g.z * dz + Math.max(g.size[0], g.size[2]) * 0.62));
  return [dx * (far + 0.06), dz * (far + 0.06)];
};
const LOOKS = 3;
/** 纸和丝带的几套颜色：红绿蓝、浅粉浅绿、牛皮纸、银蓝、酒红和金 */
const PAPERS: [one: string, two: string, three: string, four: string, ribbon: string][] = [
  ["#d87466", "#7dab78", "#efd9b4", "#83a3c6", "#f3dcb2"],
  ["#d87466", "#7dab78", "#efd9b4", "#83a3c6", "#f3dcb2"],
  ["#eeb1a6", "#b5cfa6", "#f7ead2", "#b9cbe0", "#fdf6ea"],
  ["#cfa87d", "#b98d68", "#e6cfa8", "#a5b594", "#d0685a"],
  ["#8fb0cf", "#dfe5e6", "#bcd3dc", "#6f8fb8", "#f7f1e2"],
  ["#a85a5c", "#d9ae62", "#f1dfbf", "#6f8a77", "#ecc983"],
];
/** 旁边坐着一只小熊：几个圆球，圆耳朵，脖子上一个蝴蝶结 */
const bear = (into: Solid, m: T.Matrix4, k: number, scarf: string, seed: number, detail: Detail) => {
  const fur = ink(["#c69a72", "#e0c39c", "#a98a78"][seed % 3]),
    light = blend(fur, ink("#fff0d6"), 0.5),
    deep = blend(fur, ink("#6a4a52"), 0.35),
    one = new Solid(),
    puff = (at: V3, size: V3, c = fur) => {
      const s = new Solid(),
        up = blend(c, ink("#fff0d6"), 0.35);
      round(
        {
          line: (t) => [t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t), -Math.cos(Math.PI * t)],
          around: [12, 8, 6][detail],
          rows: [8, 5, 4][detail],
          ink: (n) => blend(blend(c, up, smooth(0, 1, n.y) * 0.8), deep, smooth(0, -0.9, n.y) * 0.6),
          stuff: "plaster",
          seed,
        },
        s,
      );
      one.add(s, place(at, 0, size));
    };
  puff([0, 0.34, 0], [0.3, 0.33, 0.27]);
  puff([0, 0.33, 0.08], [0.2, 0.23, 0.21], light);
  puff([0, 0.84, 0.03], [0.27, 0.245, 0.24]);
  puff([0, 0.78, 0.22], [0.115, 0.09, 0.09], light);
  for (const s of [-1, 1]) {
    puff([s * 0.2, 1.04, 0], [0.095, 0.095, 0.055]);
    puff([s * 0.31, 0.42, 0.13], [0.085, 0.19, 0.095]);
    puff([s * 0.2, 0.09, 0.3], [0.105, 0.1, 0.2]);
    if (detail < 2) {
      puff([s * 0.095, 0.885, 0.245], [0.026, 0.03, 0.02], ink("#54433f"));
      puff([s * 0.2, 0.09, 0.48], [0.068, 0.068, 0.024], light);
    }
  }
  if (detail < 2) puff([0, 0.815, 0.305], [0.036, 0.026, 0.02], ink("#54433f"));
  into.add(one, m.clone().multiply(new T.Matrix4().makeScale(k, k, k)));
  if (detail < 2)
    bow(into, m.clone().multiply(place([0, 0.6 * k, 0.25 * k], 0, 1, 0.9)), {
      size: 0.2 * k,
      colour: scarf,
      detail,
      seed,
    });
};
/** 一根拐杖糖：弯头朝前，红白斜纹 */
export const cane = (into: Solid, m: T.Matrix4, k: number, hue: string, detail: Detail) => {
  const one = new Solid(),
    R = 0.2,
    path = [
      vec(0, 0, 0),
      vec(0, 0.4, 0),
      vec(0, 0.78, 0),
      vec(0.05, 0.93, 0),
      vec(R, 1, 0),
      vec(R * 1.75, 0.92, 0),
      vec(R * 2, 0.76, 0),
    ],
    curve = new Curve(path),
    /* 一圈四瓣，红白相间；一节只拧三十来度，边才顺，不会起锯齿 */
    rows = [32, 20, 10][detail],
    around = [12, 8, 4][detail],
    red = ink(hue),
    white = ink("#fdf6e8"),
    fr = curve.computeFrenetFrames(rows, false),
    twist = detail === 2 ? 1.6 : 3.2,
    ids: number[][][] = [];
  for (let e = 0; e <= rows; e++) {
    const t = e / rows,
      p = curve.getPointAt(t);
    ids.push([]);
    for (let j = 0; j < around; j++)
      ids[e].push(
        [j, j + 1].map((q) => {
          const a = (q / around + t * twist) * Math.PI * 2,
            n = fr.normals[e]
              .clone()
              .multiplyScalar(Math.cos(a))
              .addScaledVector(fr.binormals[e], Math.sin(a)),
            at = p.clone().addScaledVector(n, 0.062),
            /* 一瓣一种颜色，跟着拧上去 */
            c = Math.floor((j / around) * 4) % 2 ? white : red;
          return one.put({ p: at.toArray(), n: n.toArray(), ink: c, skin: [q, t] }, "plaster", j);
        }),
      );
  }
  for (let e = 0; e < rows; e++)
    for (let j = 0; j < around; j++) one.quad(ids[e][j][0], ids[e][j][1], ids[e + 1][j][1], ids[e + 1][j][0]);
  for (const end of [0, rows]) {
    const n = fr.tangents[end].clone().multiplyScalar(end ? 1 : -1),
      ring = ids[end].map((q) =>
        one.put(
          {
            p: [one.pos[q[0] * 3], one.pos[q[0] * 3 + 1], one.pos[q[0] * 3 + 2]],
            n: n.toArray(),
            ink: white,
            skin: [0, 0],
          },
          "plaster",
        ),
      );
    for (let j = 1; j + 1 < around; j++)
      if (end) one.tri(ring[0], ring[j], ring[j + 1]);
      else one.tri(ring[0], ring[j + 1], ring[j]);
  }
  into.add(one, m.clone().multiply(new T.Matrix4().makeScale(k, k, k)));
};
/** 礼物堆：几个大小不一的盒子，丝带打着大蝴蝶结 */
export const gifts: Asset = {
  id: "gift-pile",
  name: "礼物堆",
  group: "prop",
  place: "point",
  span: SPAN,
  knobs: [
    {
      t: "num",
      key: "count",
      name: "几个盒子",
      min: 1,
      max: 9,
      step: 1,
      at: 5,
      u: "个",
      d: 0,
      roam: [2.4, 8],
    },
    {
      t: "num",
      key: "size",
      name: "盒子多大",
      min: 0.14,
      max: 0.5,
      step: 0.01,
      at: 0.31,
      u: "米",
      d: 2,
      roam: [0.26, 0.37],
    },
    {
      t: "num",
      key: "tall",
      name: "盒子多高",
      min: 0.4,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.35],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.75,
      d: 2,
      roam: [0.35, 1],
    },
    {
      t: "num",
      key: "strap",
      name: "丝带多宽",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.4],
    },
    {
      t: "num",
      key: "bow",
      name: "蝴蝶结多大",
      min: 0,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.3],
    },
    {
      t: "sel",
      key: "print",
      name: "包装纸",
      at: "plain",
      options: [
        ["plain", "素的"],
        ["stripe", "竖条"],
        ["dots", "圆点"],
        ["mix", "混着"],
      ],
      roam: ["mix", "plain", "dots", "mix", "plain"],
    },
    {
      t: "sel",
      key: "extra",
      name: "旁边",
      at: "none",
      options: [
        ["none", "没有"],
        ["bear", "坐着小熊"],
        ["cane", "靠着拐杖糖"],
      ],
      roam: ["none", "bear", "cane"],
    },
    ...(["one", "two", "three", "four"] as const).map((key, i): Knob => ({
      t: "col",
      key,
      name: `第${"一二三四"[i]}种纸`,
      at: PAPERS[0][i],
      roam: PAPERS.map((c) => c[i]),
      tie: "paper",
    })),
    { t: "col", key: "ribbon", name: "丝带", at: "#f3dcb2", roam: PAPERS.map((c) => c[4]), tie: "paper" },
  ],
  staging: { as: ["near", "mid"], mood: ["winter", "festival"], wide: 0.45, most: 2 },
  pieces: (v) =>
    looks(
      "gift-pile",
      v,
      (l, i, detail) => {
        for (const g of pile(v, i)) gift(l.solid, g, { strap: num(v, "strap"), bow: num(v, "bow"), detail });
        const extra = str(v, "extra"),
          [x, z] = asideOf(v, i);
        if (extra === "bear")
          bear(l.solid, place([x, 0, z], Math.atan2(x, z) * 0.5), 0.3, str(v, "one"), i, detail);
        if (extra === "cane")
          for (const s of [0, 1])
            cane(
              l.solid,
              place([x * (0.92 + s * 0.16), -0.02, z * (1 - s * 0.3)], s ? 2.7 : 0.4, 1, 0, s ? -0.16 : 0.14),
              0.36 - s * 0.06,
              s ? str(v, "two") : "#d9685c",
              detail,
            );
        /* 贴着地的一圈暗一点，像真的放在地上 */
        l.solid.tone((p) => ({ open: 0.6 + 0.4 * smooth(0, 0.07, p[1]) }));
      },
      LOOKS,
    ),
  lay(site, v) {
    const kind = ((site.seed % LOOKS) + LOOKS) % LOOKS,
      all = pile(v, kind),
      low = all.filter((g) => !g.y);
    return stand(site, SPAN, {
      puts: [{ piece: kind, m: new T.Matrix4() }],
      feet: [
        ...low.map((g): Foot => ({
          x: g.x,
          z: g.z,
          rx: g.size[0] * 0.47,
          rz: g.size[2] * 0.47,
          yaw: g.yaw,
          bare: 0.05,
          dark: 0.5,
        })),
        ...(str(v, "extra") === "bear"
          ? [asideOf(v, kind)].map(([x, z]): Foot => ({ x, z, rx: 0.09, rz: 0.1, bare: 0.05, dark: 0.45 }))
          : []),
      ],
      blocks: all.map((g): Block => ({
        t: "slab",
        x: g.x,
        z: g.z,
        rx: g.size[0] * 0.5,
        rz: g.size[2] * 0.5,
        yaw: g.yaw,
        top: g.y + g.size[1],
      })),
    });
  },
};
/** 脚边的叶子围着整堆长一圈，不往盒子缝里钻 */
export const aroundPile = (site: Site, v: Values, feet: Foot[]): Foot[] => {
  const s = site.r / SPAN,
    reach = (g: Gift) => Math.max(g.size[0], g.size[2]) * 0.46,
    low = pile(v, ((site.seed % LOOKS) + LOOKS) % LOOKS).filter((g) => !g.y),
    rx = Math.max(...low.map((g) => Math.abs(g.x) + reach(g))),
    rz = Math.max(...low.map((g) => Math.abs(g.z) + reach(g)));
  return [{ ...feet[0], x: site.points[0][0], z: site.points[0][1], rx: rx * s, rz: rz * s, yaw: site.yaw }];
};

export default rooted(gifts, { around: aroundPile });
