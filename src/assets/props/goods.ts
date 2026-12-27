import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { leaf, OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import type { Detail } from "../../engine/things/types";
import { glassTube } from "../houses/glass";
import { turned, type XY } from "../houses/slab";
import { cabbage, pumpkin } from "../scenes/crops";
import { pole } from "../scenes/common";
import { bouquet, FRESH, hay } from "./greens";
import { fruit, round } from "./round";

/* 装在箱子里、车上、篮子里的东西：都是一眼认得出的大块面。箱子、推车、面包架、篮子、野餐布都从这里拿 */

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 单独捏好，再摆到 m 的位置上 */
const set = (into: Solid, m: T.Matrix4, build: (one: Solid) => void) => {
  const one = new Solid();
  build(one);
  into.add(one, m);
};

/** 一颗土豆：长圆的，不匀称，躺着 */
export const potato = (
  into: Solid,
  m: T.Matrix4,
  r: number,
  seed: number,
  detail: Detail,
  tint = "#cda671",
) => {
  const q = dice(seed),
    c = ink(tint).multiplyScalar(q.of(0.93, 1.05)),
    light = blend(c, ink("#f3dcae"), 0.5),
    deep = blend(c, ink("#7d5650"), 0.4),
    [w1, w2] = [q() * 6, q() * 6],
    long = q.of(1.2, 1.45);
  set(into, m, (one) =>
    round(
      {
        line: (t) => {
          const a = Math.PI * (1 - t);
          return [t <= 0 || t >= 1 ? 0 : r * Math.sin(a) ** 0.86, r * long * Math.cos(a)];
        },
        around: [9, 7, 5][detail],
        rows: [6, 5, 3][detail],
        fat: (a, t) => 1 + 0.09 * Math.sin(a * 2 + w1) + 0.07 * Math.sin(a + t * 5 + w2),
        ink: (n) => blend(blend(c, light, smooth(0, 1, n.x) * 0.6), deep, smooth(0.1, -1, n.x) * 0.5),
        seed: seed % 97,
      },
      one,
    ),
  );
};
/**
 * 一根根茎（胡萝卜、白萝卜）：站着做，尖朝下、头朝上，头上一把缨子。原点在尖上，摆的时候放倒
 */
export const root = (
  l: Lump,
  m: T.Matrix4,
  o: { r: number; long: number; colour: string; leaf?: LeafInk; tuft?: number; seed: number; detail: Detail },
) => {
  const q = dice(o.seed),
    c = ink(o.colour).multiplyScalar(q.of(0.95, 1.05)),
    light = blend(c, ink("#ffdf9f"), 0.42),
    deep = blend(c, ink("#a4513f"), 0.36),
    { r, long, detail } = o,
    green = o.leaf ?? FRESH,
    [d, g, li] = [ink(green.deep), ink(green.main), ink(green.light)],
    /* 头是圆的，往尖上慢慢收 */
    far = (t: number) =>
      t < 0.82
        ? r * (0.1 + 0.9 * (t / 0.82) ** 0.62)
        : r * Math.sqrt(Math.max(0, 1 - ((t - 0.82) / 0.2) ** 2));
  set(l.solid, m, (one) =>
    round(
      {
        line: (t) => [t <= 0 || t >= 1 ? 0 : far(t), long * t],
        around: [9, 7, 5][detail],
        rows: [7, 5, 3][detail],
        bend: (p) => {
          p.x += Math.sin((p.y / long) * 3) * r * 0.14;
        },
        ink: (n, _p, t) =>
          blend(
            blend(c, light, smooth(0.1, 0.9, Math.abs(n.z)) * 0.5),
            deep,
            smooth(0.18, 0, t) * 0.4 + smooth(0.93, 1, t) * 0.6,
          ),
        seed: o.seed % 97,
      },
      one,
    ),
  );
  const hub = vec(0, long * 0.97, 0),
    at = hub.clone().applyMatrix4(m),
    n = detail === 2 ? 4 : 6,
    turnBy = q() * 6;
  for (let i = 0; i < n; i++) {
    const yaw = turnBy + (i / n) * 6.283,
      size = (o.tuft ?? r * 4.4) * q.of(0.8, 1.15),
      lit = q.of(0.35, 0.95),
      body = lit < 0.5 ? blend(d, g, lit * 2) : blend(g, li, lit * 2 - 1);
    leaf(
      l.leafy,
      {
        outline: OUTLINES.spoon,
        length: 1,
        half: 0.2,
        rise: -0.3,
        curl: 0.1,
        sweep: q.of(-0.1, 0.1),
        rows: [4, 3, 2][detail],
        cup: 0.2,
      },
      { root: blend(body, d, 0.5), tip: blend(body, li, 0.35) },
      m.clone().multiply(place([0, long * 0.96, 0], yaw, size, 0, q.of(0.65, 1.3))),
      { hub: at, puff: vec(0, 1, 0), own: 0.35, sway: 0.25, luck: q() },
    );
  }
};
/** 瓶子的几种颜色：鼠尾草绿、琥珀、灰蓝、奶白 */
export const GLASSES = ["#86ab8f", "#cf9a5a", "#8fb2bf", "#f2e6cf", "#a9b877"];
/** 一只瓶子：站在原点，圆肩细脖，塞着软木，贴一张标签。里头装到肩膀，外面一层透的玻璃 */
export const bottle = (
  into: Solid,
  m: T.Matrix4,
  o: { tall: number; r: number; colour: string; label?: string; seed: number; detail: Detail },
) => {
  const c = ink(o.colour),
    light = blend(c, ink("#ffffff"), 0.34),
    deep = blend(c, ink("#4d4a5c"), 0.32),
    cork = ink("#cfa273"),
    tag = ink(o.label ?? "#fbeed7"),
    { tall: H, r: R, detail } = o,
    around = [10, 7, 5][detail],
    shell = (line: XY[], own: T.Color, pale: T.Color, dark: T.Color) =>
      turned(into, line, around, {
        stuff: "plaster",
        m,
        seed: o.seed % 97,
        ink: (_t, n) =>
          blend(
            blend(own, pale, smooth(0.45, 0.95, n.x * 0.75 + n.z * 0.5 + n.y * 0.3) * 0.75),
            dark,
            smooth(0.1, -0.9, n.x * 0.7 + n.z * 0.4) * 0.6,
          ),
      });
  shell(
    [
      [R * 0.84, H * 0.015],
      [R * 0.94, H * 0.05],
      [R * 0.94, H * 0.5],
      [R * 0.62, H * 0.62],
      [0, H * 0.62],
    ],
    c,
    light,
    deep,
  );
  if (detail < 2)
    shell(
      [
        [R * 1.035, H * 0.16],
        [R * 1.035, H * 0.42],
      ],
      tag,
      blend(tag, ink("#fff8e6"), 0.4),
      blend(tag, deep, 0.4),
    );
  shell(
    [
      [R * 0.27, H * 0.86],
      [R * 0.29, H],
      [0, H],
    ],
    cork,
    blend(cork, ink("#fff8e6"), 0.4),
    blend(cork, deep, 0.4),
  );
  glassTube(
    into,
    [
      [R * 0.86, 0],
      [R, H * 0.04],
      [R, H * 0.52],
      [R * 0.74, H * 0.64],
      [R * 0.36, H * 0.72],
      [R * 0.33, H * 0.885],
      ...(detail === 2
        ? []
        : ([
            [R * 0.44, H * 0.89],
            [R * 0.42, H * 0.935],
          ] as XY[])),
    ],
    around,
    {
      m,
      heart: vec(0, H * 0.4, 0),
      kind: "none",
      ink: light,
      look: { clear: 0.55, shine: 0.9 },
      seed: o.seed % 31,
    },
  );
};
const CRUST = "#dba868";
/** 面包皮的颜色：上面烤得深一点，底下浅 */
const crust = (c: T.Color) => {
  const light = blend(c, ink("#f6cf8e"), 0.5),
    deep = blend(c, ink("#9c5a3b"), 0.45);
  return (up: number) => blend(blend(c, deep, smooth(0.2, 1, up) * 0.35), light, smooth(0.1, -0.8, up) * 0.6);
};
/** 面包上划开的一道口子：细长的一片，露出里头的白 */
const slash = (into: Solid, m: T.Matrix4, long: number, wide: number, detail: Detail) => {
  const pale = ink("#f8dfae"),
    n = detail ? 3 : 5,
    put = (x: number, y: number, z: number) => {
      const p = vec(x, y, z).applyMatrix4(m),
        q = vec(0, 1, 0).transformDirection(m);
      return into.put({ p: [p.x, p.y, p.z], n: [q.x, q.y, q.z], ink: pale, skin: [x, z] }, "plaster", 5);
    },
    rows = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        w = wide * Math.sin(Math.PI * (0.06 + 0.88 * t));
      return [put((t - 0.5) * long, 0, -w), put((t - 0.5) * long, 0, w)];
    });
  for (let i = 0; i < n; i++) into.quad(rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]);
};
/** 一根法棍：站着做，从 0 到 long，朝 +z 那面划几道口子 */
export const baguette = (
  into: Solid,
  m: T.Matrix4,
  o: { long: number; r: number; seed: number; detail: Detail },
) => {
  const q = dice(o.seed),
    { long, r, detail } = o,
    skin = crust(ink(CRUST).multiplyScalar(q.of(0.94, 1.06)));
  set(into, m, (one) => {
    round(
      {
        line: (t) => [t <= 0 || t >= 1 ? 0 : r * Math.sin(Math.PI * t) ** 0.24, long * t],
        around: [9, 7, 5][detail],
        rows: [9, 7, 4][detail],
        ink: (n) => skin(n.z),
        seed: o.seed % 97,
      },
      one,
    );
    if (detail < 2)
      for (let k = 0; k < 4; k++)
        slash(
          one,
          place([0, long * (0.2 + 0.2 * k), r * 0.985], 0, 1, Math.PI / 2).multiply(place([0, 0, 0], 0.62)),
          r * 2.3,
          r * 0.24,
          detail,
        );
  });
};
/** 一只圆面包，坐在原点：鼓鼓的，顶上划两三道 */
export const loaf = (into: Solid, m: T.Matrix4, r: number, seed: number, detail: Detail) => {
  const q = dice(seed),
    H = r * q.of(0.86, 1.02),
    skin = crust(ink(CRUST).multiplyScalar(q.of(0.94, 1.06))),
    top = (x: number) => H * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) ** 1.0;
  set(into, m, (one) => {
    round(
      {
        line: (t) => {
          const a = (1 - t) * 1.85;
          return [t >= 1 ? 0 : r * Math.sin(Math.min(1.85, a)) ** 0.85, H * Math.cos(a) + H * 0.28];
        },
        around: [12, 9, 6][detail],
        rows: [6, 4, 3][detail],
        ink: (n) => skin(n.y),
        seed: seed % 97,
      },
      one,
    );
    if (detail < 2)
      for (const k of [-1, 0, 1]) {
        const x = k * r * 0.42;
        slash(
          one,
          place([x, top(x) + H * 0.285, 0], 0, 1, 0, -Math.asin((x / r) * 0.95)).multiply(
            place([0, 0, 0], Math.PI / 2),
          ),
          r * (k ? 0.95 : 1.25),
          r * 0.085,
          detail,
        );
      }
  });
};
/** 一块三角奶酪：两个平面、一道圆背，侧面几个洞 */
export const cheese = (into: Solid, m: T.Matrix4, r: number, detail: Detail) => {
  const c = ink("#f1c566"),
    light = ink("#fbe09a"),
    deep = ink("#dba94e"),
    H = r * 0.62,
    half = 0.42,
    n = detail === 2 ? 2 : 5,
    put = (p: T.Vector3, N: T.Vector3, colour: T.Color, edge = 0) => {
      p.applyMatrix4(m);
      N.transformDirection(m);
      return into.put(
        { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: colour, skin: [p.x, p.z], edge },
        "plaster",
        4,
      );
    },
    rim = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n - 0.5) * 2 * half;
      return vec(Math.sin(a) * r, 0, Math.cos(a) * r);
    });
  /* 顶面 */
  const top = [vec(0, H, 0), ...rim.map((p) => p.clone().setY(H))].map((p) => put(p, vec(0, 1, 0), light));
  for (let i = 1; i < top.length - 1; i++) into.tri(top[0], top[i], top[i + 1]);
  /* 圆背：蜡皮，颜色深一点 */
  for (let i = 0; i < n; i++) {
    const [a, b] = [rim[i], rim[i + 1]],
      N = a.clone().add(b).normalize(),
      q = [a, b, b.clone().setY(H), a.clone().setY(H)].map((p) => put(p.clone(), N.clone(), ink("#d9774f")));
    into.quad(q[0], q[1], q[2], q[3]);
  }
  /* 两个切面，各几个圆洞 */
  for (const s of [1, -1]) {
    const e = rim[s > 0 ? n : 0],
      N = vec(e.z * s, 0, -e.x * s).normalize(),
      q = [vec(0, 0, 0), e.clone(), e.clone().setY(H), vec(0, H, 0)].map((p) => put(p, N.clone(), c));
    if (s > 0) into.quad(q[1], q[0], q[3], q[2]);
    else into.quad(q[0], q[1], q[2], q[3]);
    if (detail) continue;
    for (const [t, y, k] of [
      [0.42, 0.62, 0.1],
      [0.7, 0.34, 0.13],
      [0.82, 0.76, 0.08],
    ]) {
      const o = e
          .clone()
          .multiplyScalar(t)
          .setY(H * y)
          .addScaledVector(N, 0.0006),
        U = e.clone().normalize(),
        hole = Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * 6.283 * -s;
          return put(
            o
              .clone()
              .addScaledVector(U, Math.cos(a) * r * k)
              .add(vec(0, Math.sin(a) * r * k, 0)),
            N.clone(),
            deep,
          );
        });
      for (let i = 1; i < 6; i++) into.tri(hole[0], hole[i], hole[i + 1]);
    }
  }
};
/** 一牙西瓜：半圆的一片，红瓤、白边、绿皮，几颗籽。躺在 xz 面上时用 m 放倒；圆边朝下（-y），正面朝 ±z */
export const melon = (into: Solid, m: T.Matrix4, r: number, detail: Detail) => {
  const bands: [number, string][] = [
      [0, "#ee7a68"],
      [0.8, "#ee7a68"],
      [0.8, "#f8ecc6"],
      [0.88, "#dfe9ae"],
      [0.88, "#6fa562"],
      [1, "#568f59"],
    ],
    n = [12, 8, 5][detail],
    thick = r * 0.16,
    put = (x: number, y: number, z: number, N: T.Vector3, colour: T.Color) => {
      const p = vec(x, y, z).applyMatrix4(m),
        q = N.clone().transformDirection(m);
      return into.put({ p: [p.x, p.y, p.z], n: [q.x, q.y, q.z], ink: colour, skin: [x, y] }, "plaster", 6);
    },
    at = (k: number, i: number) => {
      const a = Math.PI + (i / n) * Math.PI;
      return [Math.cos(a) * r * k, Math.sin(a) * r * k] as const;
    };
  for (const s of [1, -1])
    for (let b = 0; b < bands.length; b += 2)
      for (let i = 0; i < n; i++) {
        const [k0, c0] = bands[b],
          [k1, c1] = bands[b + 1],
          N = vec(0, 0, s),
          z = s * thick,
          p = [
            put(...at(k0, i), z, N, ink(c0)),
            put(...at(k1, i), z, N, ink(c1)),
            put(...at(k1, i + 1), z, N, ink(c1)),
            put(...at(k0, i + 1), z, N, ink(c0)),
          ];
        if (s < 0) p.reverse();
        into.quad(p[0], p[1], p[2], p[3]);
      }
  const skin = ink("#568f59"),
    flesh = ink("#f59a83");
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(1, i),
      [x1, y1] = at(1, i + 1),
      N = (x: number, y: number) => vec(x, y, 0).normalize(),
      p = [
        put(x0, y0, thick, N(x0, y0), skin),
        put(x0, y0, -thick, N(x0, y0), skin),
        put(x1, y1, -thick, N(x1, y1), skin),
        put(x1, y1, thick, N(x1, y1), skin),
      ];
    into.quad(p[0], p[1], p[2], p[3]);
  }
  const up = vec(0, 1, 0),
    t = [
      put(-r, 0, thick, up, flesh),
      put(r, 0, thick, up, flesh),
      put(r, 0, -thick, up, flesh),
      put(-r, 0, -thick, up, flesh),
    ];
  into.quad(t[0], t[1], t[2], t[3]);
  if (detail === 2) return;
  const seed = ink("#5a3d3a");
  for (const s of [1, -1])
    for (const [a, k] of [
      [0.5, 0.36],
      [0.24, 0.5],
      [0.76, 0.52],
      [0.4, 0.62],
      [0.62, 0.64],
    ]) {
      const q = Math.PI * (1 + a),
        [x, y] = [Math.cos(q) * r * k, Math.sin(q) * r * k],
        N = vec(0, 0, s),
        w = r * 0.035,
        p = [
          put(x - w, y, s * (thick + 0.0008), N, seed),
          put(x, y - w * 1.7, s * (thick + 0.0008), N, seed),
          put(x + w, y, s * (thick + 0.0008), N, seed),
          put(x, y + w * 1.7, s * (thick + 0.0008), N, seed),
        ];
      if (s < 0) p.reverse();
      into.quad(p[0], p[1], p[2], p[3]);
    }
};

/* ---------- 把一个方口子装满 ---------- */
export type Load =
  | "none"
  | "fruit"
  | "pumpkin"
  | "carrot"
  | "potato"
  | "cabbage"
  | "bottle"
  | "bread"
  | "flowers"
  | "hay"
  | "logs";
export const LOADS: Record<Exclude<Load, "none">, string> = {
  fruit: "果子",
  pumpkin: "南瓜",
  carrot: "胡萝卜",
  potato: "土豆",
  cabbage: "卷心菜",
  bottle: "瓶子",
  bread: "面包",
  flowers: "花",
  hay: "干草",
  logs: "柴火",
};
export const loadOptions = (keys: Exclude<Load, "none">[]): [string, string][] =>
  keys.map((k) => [k, LOADS[k]]);
const GOURDS = ["#e58c42", "#ecab54", "#dfc890"];
/** 装到离口沿多深的地方垫底，米。底下放一块板或者一层草，才不会望穿 */
export const floorOf = (kind: Load, tall: number) =>
  kind === "none"
    ? 0.03
    : kind === "bottle"
      ? Math.max(0.03, tall - 0.12)
      : kind === "bread"
        ? tall * 0.35
        : tall * 0.55;
/**
 * L、W 是口子里头的长（x）和宽（z），y 是口沿多高。东西堆得冒尖，从旁边也看得见
 */
export const heap = (
  l: Lump,
  kind: Load,
  box: { L: number; W: number; y: number; deep?: number },
  o: { seed: number; detail: Detail; fruit?: string; bloom?: string },
) => {
  const { L, W, y } = box,
    { seed, detail } = o,
    r = dice(seed * 7 + 5),
    into = l.solid,
    grid = (
      R: number,
      tight: number,
      put: (x: number, z: number, mid: number, k: number) => void,
      least = 2,
    ) => {
      const nx = Math.max(least, Math.floor(L / (R * tight))),
        nz = Math.max(Math.min(2, least), Math.floor(W / (R * tight)));
      let k = 0;
      for (let a = 0; a < nx; a++)
        for (let b = 0; b < nz; b++)
          put(
            ((a + 0.5) / nx - 0.5) * (L - R * 0.2),
            ((b + 0.5) / nz - 0.5) * (W - R * 0.2),
            1 - Math.hypot((a + 0.5) / nx - 0.5, (b + 0.5) / nz - 0.5) * 1.6,
            k++,
          );
    };
  if (kind === "fruit") {
    /* 箱子大，果子也大一点：总在十来个 */
    const R = Math.max(Math.min(0.045, W * 0.18), Math.sqrt((L * W) / 14) / 1.95),
      base = o.fruit ?? "#de6350",
      /* 堆在一起只看得见上半边，多了就省一点面 */
      fine = detail || L * W < 0.05 ? detail : 1;
    grid(R, 1.95, (x, z, mid, k) =>
      fruit(
        {
          at: [
            x + r.of(-0.006, 0.006),
            y - R * 1.35 + mid * R * 1.1 + r.of(-0.006, 0.006),
            z + r.of(-0.006, 0.006),
          ],
          r: R * r.of(0.95, 1.08),
          colour: "#" + blend(ink(base), ink("#eeb25c"), r() ** 2 * 0.6).getHexString(),
          seed: seed * 31 + k,
          detail: fine,
        },
        into,
      ),
    );
  } else if (kind === "potato") {
    const R = Math.min(0.04, W * 0.16);
    grid(R, 2.15, (x, z, mid, k) =>
      potato(
        into,
        place(
          [x + r.of(-0.008, 0.008), y - R * 0.55 + mid * R * 1.35, z + r.of(-0.008, 0.008)],
          r() * 6.28,
          1,
          0,
          Math.PI / 2 + r.of(-0.4, 0.4),
        ),
        R * r.of(0.88, 1.12),
        seed * 17 + k,
        detail,
      ),
    );
  } else if (kind === "pumpkin") {
    /* 两三只大的，缝里塞一只小的 */
    const R = Math.min(W * 0.4, L * 0.25),
      n = Math.max(2, Math.floor(L / (R * 1.75)));
    for (let k = 0; k < n; k++)
      pumpkin(into, {
        at: [((k + 0.5) / n - 0.5) * (L - R * 0.1), y - R * 0.72, (k % 2 ? 1 : -1) * (W / 2 - R) * 0.6],
        r: R * r.of(0.92, 1.04),
        squash: r.of(0.74, 0.88),
        ribs: 8,
        colour: GOURDS[(k + seed) % 3],
        seed: seed * 5 + k,
        detail,
        small: true,
      });
    pumpkin(into, {
      at: [r.of(-0.03, 0.03), y + R * 0.52, 0],
      r: R * 0.66,
      squash: 0.86,
      ribs: 7,
      colour: GOURDS[(seed + 1) % 3],
      seed: seed * 5 + 9,
      detail,
      small: true,
    });
  } else if (kind === "carrot") {
    /* 横着码两层，缨子一左一右搭在箱沿外头 */
    const R = Math.min(0.034, W * 0.12),
      long = Math.min(L * 0.74, 0.3),
      row = (n: number, up: number) => {
        for (let k = 0; k < n; k++) {
          const way = (k + (up ? 1 : 0)) % 2 ? 1 : -1;
          root(
            l,
            place(
              [
                -way * (long * 0.5 - (L / 2 - long * 0.5) * 0.7),
                y - R * 0.6 + up,
                ((k + 0.5) / n - 0.5) * (W - R),
              ],
              r.of(-0.1, 0.1),
              1,
              0,
              -way * (Math.PI / 2 - r.of(0.02, 0.12)),
            ),
            {
              r: R * r.of(0.92, 1.1),
              long: long * r.of(0.92, 1.05),
              colour: "#ec8a48",
              tuft: 0.12,
              seed: seed * 13 + k + (up ? 40 : 0),
              detail,
            },
          );
        }
      };
    const n = Math.max(3, Math.floor(W / (R * 1.95)));
    row(n, 0);
    row(n - 1, R * 1.5);
  } else if (kind === "cabbage") {
    const R = Math.min(W * 0.4, L * 0.25, 0.135),
      n = Math.max(2, Math.floor(L / (R * 1.8)));
    for (let k = 0; k < n; k++)
      cabbage(l, {
        at: [((k + 0.5) / n - 0.5) * (L - R * 0.3), y - R * 0.32, (k % 2 ? 1 : -1) * (W / 2 - R) * 0.5],
        r: R * r.of(0.95, 1.06),
        ink: k % 3 === 1 ? { deep: "#6d9f66", main: "#a3c670", light: "#d6e59c" } : FRESH,
        seed: seed * 3 + k,
        detail: detail === 0 ? 1 : detail,
      });
  } else if (kind === "bottle") {
    const R = Math.min(0.044, W * 0.15),
      H = 0.235;
    grid(
      R,
      2.45,
      (x, z, _m, k) =>
        bottle(into, place([x, y - 0.115, z], r() * 6, 1, r.of(-0.05, 0.05), r.of(-0.05, 0.05)), {
          tall: H * r.of(0.9, 1.08),
          r: R * r.of(0.94, 1.06),
          colour: GLASSES[(k * 2 + seed) % GLASSES.length],
          seed: seed + k,
          detail: detail === 0 && L * W > 0.1 ? 1 : detail,
        }),
      2,
    );
  } else if (kind === "bread") {
    /* 后面插三根法棍，前面堆几只圆的 */
    const R = Math.min(W * 0.25, 0.075),
      n = Math.max(2, Math.floor(L / (R * 2.0)));
    for (let k = 0; k < 3; k++)
      baguette(
        into,
        place(
          [(k - 1) * L * 0.23 + L * 0.02, y - 0.15, -W * 0.22],
          0,
          1,
          r.of(-0.2, -0.1),
          -(k - 1) * 0.22 + r.of(-0.1, 0.1),
        ),
        { long: r.of(0.31, 0.36), r: 0.034, seed: seed * 3 + k, detail },
      );
    for (let k = 0; k < n; k++)
      loaf(
        into,
        place(
          [((k + 0.5) / n - 0.5) * (L - R * 0.2), y - R * 0.62, W * 0.24],
          r() * 6,
          1,
          0.12,
          r.of(-0.12, 0.12),
        ),
        R * r.of(0.94, 1.05),
        seed * 5 + k,
        detail,
      );
  } else if (kind === "flowers")
    bouquet(
      {
        at: vec(0, y - Math.min(0.02, W * 0.05), 0),
        size: [L * 0.46, Math.min(0.13, W * 0.36), W * 0.44],
        leaf: Math.min(0.13, W * 0.34),
        count: detail === 2 ? 12 : 20,
        blooms: 9,
        bloom: o.bloom ?? "#f0a7b4",
        seed: seed * 7 + 3,
        detail,
      },
      l,
    );
  else if (kind === "hay")
    hay(
      {
        at: vec(0, y - 0.03, 0),
        size: [L * 0.48, Math.min(0.15, W * 0.42), W * 0.44],
        seed: seed * 7 + 5,
        detail,
      },
      l,
    );
  else if (kind === "logs") {
    const R = Math.min(0.055, W * 0.15),
      n = Math.max(3, Math.floor(W / (R * 2.02)));
    for (let up = 0; up < 2; up++)
      for (let k = 0; k < n - up; k++) {
        const z = (k - (n - up - 1) / 2) * R * 2.02,
          long = L * r.of(0.94, 1.04),
          slip = r.of(-0.03, 0.03),
          h = y - R * 0.35 + up * R * 1.72;
        pole(into, vec(-long / 2 + slip, h, z), vec(long / 2 + slip, h, z), {
          from: R * r.of(0.92, 1.03),
          colours: { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" },
          pale: "#f3cfa3",
          ends: "both",
          seed: seed * 9 + k + up * 20,
          detail: detail === 0 ? 1 : detail,
          sides: 7,
        });
      }
  }
};
