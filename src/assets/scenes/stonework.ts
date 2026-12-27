import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { STONE, stone as stoneOf, stoneLook, type StoneInk } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Put,
} from "../../engine/things/types";
import { blossom, bouquet } from "../props/greens";
import { CLAY } from "../props/parts";
import { onTurned, turn, type Step } from "../props/turn";
import { colour, count, metres } from "../houses/common";
import { flat, slab, vec, wooden } from "../houses/slab";
import { limb } from "../../engine/kit/limb";
import { drape, plaid } from "./cloth";
import { stoneInk } from "../houses/wall";
import { fruit, stoneBall } from "../props/round";
import { LOOKS, looks, stand } from "./common";
import { climb } from "./mossing";
import { woodInk } from "../houses/wall";
import {
  bird,
  BLUEBIRD,
  body,
  choice,
  CLOTHS,
  donut,
  fallen,
  fin,
  LEAVES,
  roam,
  SPARROW,
  stones,
} from "./trinkets";
import { pole } from "./common";

/* 石头凿出来的几样：鸟浴盆、日晷、喷泉、石桌石凳。都是多边形的大块，绕着竖轴转一圈 */

const SIDES = (at = 10, r: [number, number] = [at - 3, at + 3]): Knob =>
  roam(count("sides", "几个面", 6, 16, at), r);
/** 水面上漂着的一只小黄鸭 */
const duck = (into: Solid, m: T.Matrix4, k: number, detail: Detail) => {
  const one = new Solid(),
    c = ink("#f6cf62"),
    d = ink("#dda945"),
    tone = (n: T.Vector3) =>
      blend(blend(d, c, smooth(-0.6, 0.2, n.y)), ink("#fff0b4"), smooth(0.4, 1, n.y) * 0.5);
  body(one, place([0, 0.32, 0]), {
    long: 1.15,
    rows: [7, 5, 3][detail],
    around: [9, 7, 5][detail],
    line: (t) => {
      const q = Math.sin(Math.PI * t) ** 0.6;
      return [0.36 * q, 0.4 * q, 0.3 * Math.max(0, 0.32 - t)];
    },
    ink: tone,
  });
  body(one, place([0.3, 0.86, 0]), {
    long: 0.58,
    rows: [6, 5, 3][detail],
    around: [8, 7, 5][detail],
    line: (t) => [0.28 * Math.sin(Math.PI * t) ** 0.55, 0.27 * Math.sin(Math.PI * t) ** 0.55, 0],
    ink: tone,
  });
  const beak = ink("#e8894e");
  fin(
    one,
    undefined,
    [vec(0.52, 0.86, 0.13), vec(0.8, 0.83, 0.07), vec(0.8, 0.83, -0.07), vec(0.52, 0.86, -0.13)],
    beak,
  );
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
/** 一片圆圆的浮叶，缺着一角，躺在水面上 */
const pad = (into: Solid, at: T.Vector3, R: number, a: number, colour: string) => {
  const c = ink(colour),
    pale = blend(c, ink("#e9f0b0"), 0.3),
    n = 11,
    put = (x: number, z: number, k: number, q: T.Color) =>
      into.put({ p: [at.x + x, at.y + k, at.z + z], n: [0, 1, 0], ink: q, skin: [x, z] }, "plaster", 4),
    hub = put(0, 0, 0.002, pale),
    rim = Array.from({ length: n + 1 }, (_, i) => {
      const b = a + 0.3 + ((Math.PI * 2 - 0.6) * i) / n;
      return put(Math.sin(b) * R, Math.cos(b) * R, 0.005, c);
    });
  for (let i = 0; i < n; i++) into.tri(hub, rim[i], rim[i + 1]);
};

/** 一圈多边形的石头。steps 是轮廓，从外面底下往上走 */
export const ringStone = (
  into: Solid,
  steps: Step[],
  o: {
    sides: number;
    stone: StoneInk;
    height: number;
    seed: number;
    detail: Detail;
    m?: T.Matrix4;
    wobble?: number;
    /** 再把每个角推一推：花瓣形的盆 */ bend?(p: T.Vector3): void;
  },
) => {
  const look = stoneLook(o.stone, o.height, 0, o.seed),
    one = new Solid(),
    corners = turn(
      {
        steps,
        sides: o.detail === 2 && !o.bend ? Math.min(8, o.sides) : o.sides,
        /* 四方的：角在斜对面，边才正对着前面 */
        spin: o.sides === 4 ? Math.PI / 4 : 0,
        rib: 0,
        wobble: o.sides === 4 ? 0.008 : (o.wobble ?? 0.02),
        /* 顶面是平的一整块，不能像切好的饼 */
        bend: (p, k) => {
          o.bend?.(p);
          if (steps[k].tag === "top" || steps[k - 1]?.tag === "top") p.y = steps[k].y;
        },
        face: (n, p, luck, tag) =>
          tag === "top"
            ? look.face(vec(0, 1, 0), p, 0.5)
            : tag === "in"
              ? blend(look.face(n, p, luck), ink(o.stone.shade), 0.5)
              : look.face(n, p, luck).multiplyScalar(0.95 + luck * 0.09),
        edge: (n, p, luck) => look.edge!(n, p, luck),
        open: (p, tag) =>
          tag === "in" ? 0.75 : 0.6 + 0.4 * smooth(-0.01, 0.1, p.y + Math.max(0, o.m?.elements[13] ?? 0)),
        stuff: "stone",
        round: 0.16,
        seed: o.seed,
        detail: o.detail,
      },
      one,
    );
  into.add(one, o.m);
  return corners;
};
/** 天然的一整块，坐在 low 这么高的地方 */
const rockOf = (shape: Parameters<typeof stoneOf>[0], c: StoneInk, into: Solid, low: number) =>
  into.add(stoneOf(shape, c), place([0, low, 0]));
/** 四瓣花的轮廓：每个方向上乘几倍 */
const lobe = (a: number) => 0.83 + 0.2 * Math.abs(Math.cos(a * 2)) ** 0.8;
const petalled = (p: T.Vector3) => {
  const k = lobe(Math.atan2(p.z, p.x));
  p.x *= k;
  p.z *= k;
};
/** 池子不是圆的：几边形，或者四瓣花。每个方向上乘几倍 */
const reachOf = (edge: number | "petal" | undefined, a: number) => {
  if (edge === "petal") return lobe(a);
  if (!edge) return 1;
  const w = (Math.PI * 2) / edge,
    q = (((a - (edge === 4 ? Math.PI / 4 : 0)) % w) + w) % w;
  return Math.cos(w / 2) / Math.cos(q - w / 2);
};
/** 一汪水：靠边浅，中间深，上面飘两道弯弯的亮纹 */
export const water = (
  into: Solid,
  o: {
    r: number;
    y: number;
    colour: string;
    seed: number;
    detail: Detail;
    hole?: number;
    /** 池子的边：几边形、花瓣形。不写是圆的 */ edge?: number | "petal";
  },
) => {
  const base = ink(o.colour),
    pale = blend(base, ink("#eafaf6"), 0.55),
    deep = blend(base, ink("#3f7f94"), 0.35),
    n = o.edge ? (o.detail === 2 ? 8 : 24) : o.detail === 2 ? 9 : 20,
    r = dice(o.seed),
    calm = o.edge ? 0.74 : 1,
    rings = [1, 0.93, 0.7, o.hole ?? 0.001],
    inks = [pale, blend(base, pale, 0.3), base, deep],
    ids = rings.map((k, i) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * Math.PI * 2,
          q = o.r * k * reachOf(o.edge, a);
        return into.put(
          {
            p: [Math.sin(a) * q, o.y, Math.cos(a) * q],
            n: [0, 1, 0],
            ink: inks[i],
            skin: [0, 0],
            edge: 0,
          },
          "plaster",
        );
      }),
    );
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < n; j++)
      into.quad(ids[i][j], ids[i][(j + 1) % n], ids[i + 1][(j + 1) % n], ids[i + 1][j]);
  if (o.detail === 2) return;
  const shine = blend(pale, ink("#ffffff"), 0.5);
  for (let k = 0; k < 3; k++) {
    const from = r() * 6.28,
      long = r.of(0.8, 1.5),
      far = o.r * calm * [0.8, 0.56, 0.72][k],
      m = 7,
      line = Array.from({ length: m + 1 }, (_, j) => {
        const t = j / m,
          a = from + t * long,
          w = o.r * 0.035 * Math.sin(Math.PI * t);
        return [far - w, far + w].map((q) =>
          into.put(
            {
              p: [Math.sin(a) * q, o.y + 0.0016, Math.cos(a) * q],
              n: [0, 1, 0],
              ink: shine,
              skin: [0, 0],
              edge: 1,
            },
            "plaster",
          ),
        );
      });
    for (let j = 0; j < m; j++) into.quad(line[j][1], line[j + 1][1], line[j + 1][0], line[j][0]);
  }
};
/** 车出来的石座脚下爬着的苔。a 是朝哪边，size 是半宽 */
const mossOn = (
  into: Solid,
  rows: T.Vector3[][],
  o: { a: number; size: number; seed: number; detail: Detail },
) => {
  const on = onTurned(rows),
    R = Math.max(0.05, Math.hypot(rows[0][0].x, rows[0][0].z));
  climb(into, {
    on: (u, v) => on(v, o.a + u / R),
    wide: o.size,
    high: o.size * 0.9,
    seed: o.seed,
    detail: o.detail,
  });
};
const MOSS: Knob = {
  t: "num",
  key: "moss",
  name: "苔藓",
  min: 0,
  max: 2,
  step: 0.05,
  at: 0.8,
  u: "倍",
  d: 2,
  roam: [-0.5, 1.7],
};

/* ---------- 鸟浴盆 ---------- */
export const birdbath: Asset = {
  id: "birdbath",
  name: "鸟浴盆",
  group: "yard",
  place: "point",
  span: 0.35,
  knobs: [
    choice(
      "form",
      "底下是什么",
      "waist",
      [
        ["waist", "细腰的石柱"],
        ["drum", "一截粗石墩"],
        ["stack", "几块石头摞着"],
        ["log", "一段木桩"],
      ],
      ["waist", "waist", "drum", "stack", "log"],
    ),
    choice(
      "bowl",
      "盆的样子",
      "round",
      [
        ["round", "多边的"],
        ["square", "方的"],
        ["petal", "花瓣的"],
      ],
      ["round", "petal", "square", "round"],
    ),
    roam(metres("tall", "多高", 0.24, 0.9, 0.44, 0.01), [0.34, 0.58]),
    roam(metres("wide", "盆多宽", 0.24, 0.9, 0.54, 0.01), [0.42, 0.66]),
    roam(metres("deep", "盆多深", 0.04, 0.2, 0.115, 0.005), [0.08, 0.14]),
    roam(metres("leg", "柱子多粗", 0.05, 0.25, 0.128, 0.005), [0.1, 0.155]),
    SIDES(11),
    { t: "num", key: "full", name: "水多满", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.5, 0.95] },
    roam(count("petals", "水上漂几朵花", 0, 7, 2), [-2, 4]),
    choice(
      "guest",
      "盆边来客",
      "none",
      [
        ["none", "没有"],
        ["one", "一只小鸟"],
        ["two", "两只小鸟"],
        ["leaf", "落着几片叶子"],
      ],
      ["two", "leaf", "none", "one", "one"],
    ),
    MOSS,
    roam(colour("stone", "石头", STONE.base), stones(STONE.base, 1, 3)),
    colour("water", "水", "#8bbcc2"),
    roam(colour("petal", "漂着的花", "#f6b9c4"), ["#f6b9c4", "#fff0dc", "#f3cf74", "#c9a9dc"]),
  ],
  pieces: (v) =>
    looks("birdbath", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 39 + 5),
        H = num(v, "tall"),
        R = num(v, "wide") / 2,
        D = Math.min(num(v, "deep"), H * 0.45),
        q = Math.min(num(v, "leg"), R * 0.8),
        stone = stoneInk(str(v, "stone")),
        form = str(v, "form"),
        shape = str(v, "bowl"),
        base = {
          sides: shape === "square" ? 4 : shape === "petal" ? 16 : num(v, "sides"),
          stone,
          height: H,
          detail,
          bend: shape === "petal" ? petalled : undefined,
        },
        neck = H - D - 0.05,
        around = Math.max(6, num(v, "sides") - 2);
      /* 木桩：树皮一圈，露着年轮的面被盆压住 */
      if (form === "log")
        pole(into, vec(0, -0.06, 0), vec(0, neck + 0.012, 0), {
          from: q * 1.36,
          to: q * 1.12,
          colours: woodInk("#a57a5a"),
          seed: i + 5,
          detail,
          sides: 11,
        });
      /* 摞着的石头：一块比一块小，各歪各的 */
      if (form === "stack")
        for (let k = 0; k < 3; k++) {
          const h = (neck + 0.05) / 3,
            w = q * [1.75, 1.45, 1.2][k];
          ringStone(
            into,
            [
              { r: w * 0.86, y: 0 },
              { r: w, y: h * 0.3 },
              { r: w * 0.98, y: h * 0.72 },
              { r: w * 0.8, y: h * 1.02, tag: "top" },
              { r: 0.001, y: h * 1.03, edge: 0 },
            ],
            {
              ...base,
              bend: undefined,
              sides: 7,
              seed: i * 9 + k,
              wobble: 0.05,
              m: place(
                [r.of(-0.012, 0.012), -0.05 + h * k, r.of(-0.012, 0.012)],
                r() * 6,
                1,
                0,
                r.of(-0.03, 0.03),
              ),
            },
          );
        }
      const steps: Step[] =
          form === "drum"
            ? [
                { r: q * 1.62, y: -0.06 },
                { r: q * 1.6, y: H * 0.1 },
                { r: q * 1.42, y: H * 0.15 },
                { r: q * 1.4, y: neck * 0.9 },
                { r: q * 1.52, y: neck, tag: "top" },
                { r: 0.001, y: neck + 0.002, edge: 0 },
              ]
            : [
                { r: q * 1.42, y: -0.06 },
                { r: q * 1.38, y: H * 0.13 },
                { r: q * 1.08, y: H * 0.2 },
                { r: q * 0.86, y: neck * 0.68, edge: 0.002 },
                { r: q * 1.0, y: neck },
                /* 方盆、花瓣盆的底比柱子窄，柱顶要封上 */
                ...(shape === "round" ? [] : [{ r: 0.001, y: neck + 0.002, edge: 0 }]),
              ],
        leg = ringStone(form === "waist" || form === "drum" ? into : new Solid(), steps, {
          ...base,
          bend: undefined,
          sides: around,
          seed: i * 7 + 1,
        });
      const wall = Math.min(0.055, R * 0.24);
      ringStone(
        into,
        [
          { r: Math.min(R * 0.55, q * (form === "waist" ? 0.8 : 1.15)), y: neck - 0.01 },
          { r: R * 0.62, y: neck + 0.014 },
          { r: R * 0.99, y: H - D * 0.52 },
          { r: R, y: H - 0.006 },
          { r: R - wall, y: H, rib: 0 },
          { r: R - wall * 1.2, y: H - D * 0.4, tag: "in", rib: 0, edge: 0 },
          { r: R * 0.5, y: H - D, tag: "in", rib: 0, edge: 0 },
          { r: 0.001, y: H - D * 1.02, tag: "in", rib: 0, edge: 0 },
        ],
        { ...base, seed: i * 7 + 2 },
      );
      const full = num(v, "full"),
        y = H - D * (0.86 - 0.74 * full);
      if (full > 0.03) {
        water(into, {
          r: (R - wall) * (0.93 - 0.18 * (1 - full)),
          y,
          colour: str(v, "water"),
          seed: i + 3,
          detail,
          edge: shape === "square" ? 4 : shape === "petal" ? "petal" : undefined,
        });
        for (let k = 0; k < num(v, "petals"); k++) {
          const a = r() * 6.28 + k * 2.1,
            far = (R - wall) * r.of(0.25, 0.68);
          blossom(
            {
              at: vec(Math.sin(a) * far, y + 0.004, Math.cos(a) * far),
              dir: vec(r.of(-0.12, 0.12), 1, r.of(-0.12, 0.12)).normalize(),
              size: 0.038 * r.of(0.85, 1.15),
              colour: str(v, "petal"),
              seed: i * 9 + k,
              detail: detail === 0 ? 0 : 1,
            },
            l,
          );
        }
      }
      /* 站在盆沿上的小鸟，都朝着水 */
      const guest = str(v, "guest"),
        lip = (R - wall * 0.45) * (shape === "square" ? 0.72 : shape === "petal" ? 0.97 : 0.97);
      if (guest === "one" || guest === "two")
        for (let k = 0; k < (guest === "two" ? 2 : 1); k++) {
          const a = [0.5, 1.9][k] + r.of(-0.25, 0.25) + (shape === "square" ? 0 : 0.1);
          bird(
            into,
            place([Math.sin(a) * lip, H - 0.001, Math.cos(a) * lip], a + (k ? 0.5 : Math.PI / 2 + 0.35), 1),
            0.155 * (k ? 0.88 : 1),
            { ...((i + k) % 2 ? SPARROW : BLUEBIRD), detail, dip: k ? 0.9 : 0 },
          );
        }
      else if (guest === "leaf" && detail < 2)
        for (let k = 0; k < 4; k++) {
          const a = r() * 6.28,
            far = (R - wall) * r.of(0.2, 0.68);
          fallen(
            into,
            place([Math.sin(a) * far, y + 0.003, Math.cos(a) * far], r() * 6),
            0.085 * r.of(0.85, 1.15),
            LEAVES[k % 3],
          );
        }
      const green = form === "waist" || form === "drum" ? num(v, "moss") : 0;
      if (green > 0.05) {
        mossOn(into, leg.slice(0, 5), { a: r.of(0.6, 1.6), size: 0.125 * green, seed: i + 4, detail });
        if (detail < 2)
          mossOn(into, leg.slice(0, 5), { a: r.of(3.4, 4.6), size: 0.06 * green, seed: i + 6, detail });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 23 + 3),
      q = num(v, "leg") * { waist: 1.38, drum: 1.58, stack: 1.7, log: 1.34 }[str(v, "form") as "waist"],
      H = num(v, "tall"),
      R = num(v, "wide") / 2;
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.02, 0.02), r.of(-0.02, 0.02)),
          tint: r.of(0.96, 1.04),
        },
      ],
      feet: [{ x: 0, z: 0, rx: q, rz: q, bare: 0.09, dark: 0.55 }],
      blocks: [
        { t: "post", x: 0, z: 0, r: q, top: H },
        { t: "ball", x: 0, y: H * 0.86, z: 0, r: R * 0.8 },
      ],
    });
  },
};

/* ---------- 日晷 ---------- */
export const sundial: Asset = {
  id: "sundial",
  name: "日晷",
  group: "yard",
  place: "point",
  span: 0.35,
  knobs: [
    choice(
      "form",
      "什么样的",
      "table",
      [
        ["table", "平放的石盘"],
        ["tilted", "斜立的石盘"],
        ["low", "矮矮一块大石盘"],
        ["ring", "铜圈的"],
      ],
      ["tilted", "table", "table", "low", "ring"],
    ),
    roam(metres("tall", "多高", 0.2, 0.9, 0.42, 0.01), [0.34, 0.54]),
    roam(metres("wide", "石盘多宽", 0.24, 0.9, 0.5, 0.01), [0.42, 0.6]),
    roam(metres("thick", "石盘多厚", 0.03, 0.16, 0.085, 0.005), [0.06, 0.105]),
    roam(metres("leg", "柱子多粗", 0.06, 0.28, 0.17, 0.005), [0.11, 0.2]),
    SIDES(12, [6, 15]),
    roam(count("marks", "几道刻度", 0, 24, 12), [8, 16]),
    {
      t: "num",
      key: "needle",
      name: "指针多高",
      min: 0.3,
      max: 1.4,
      step: 0.02,
      at: 0.8,
      u: "倍",
      d: 2,
      roam: [0.6, 1.05],
    },
    choice(
      "dress",
      "盘上",
      "none",
      [
        ["none", "空着"],
        ["bird", "停着小鸟"],
        ["leaf", "落着叶子"],
        ["rose", "柱子爬着花"],
      ],
      ["none", "bird", "leaf", "rose", "none", "bird", "leaf", "rose"],
    ),
    MOSS,
    roam(colour("stone", "石头", STONE.base), stones(STONE.base, 0, 0)),
    roam(colour("metal", "指针", "#c98a5e"), ["#7fa79c", "#c98a5e", "#c98a5e", "#a7a19c"]),
  ],
  pieces: (v) =>
    looks("sundial", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 47 + 15),
        H = num(v, "tall"),
        R = num(v, "wide") / 2,
        th = num(v, "thick"),
        q = Math.min(num(v, "leg"), R * 0.86),
        stone = stoneInk(str(v, "stone")),
        form = str(v, "form"),
        base = { sides: num(v, "sides"), stone, height: H, detail },
        /* 斜立的和铜圈的，柱子矮一点，上面还要架东西 */
        top = form === "low" ? th * 1.25 : form === "table" ? H : H * 0.82,
        neck = Math.max(0.03, top - th),
        w = form === "low" ? R * 0.86 : q,
        copper = ink(str(v, "metal")),
        metal = {
          stuff: "plaster" as const,
          face: copper,
          edge: blend(copper, ink("#ffe3bd"), 0.55),
          side: blend(copper, ink("#7a4a3c"), 0.25),
        };
      const leg = ringStone(
        into,
        [
          { r: w * 1.2, y: -0.06 },
          { r: w * 1.17, y: neck * 0.25 },
          { r: w, y: neck * 0.34 },
          { r: w * 0.88, y: neck },
        ],
        { ...base, sides: Math.max(6, num(v, "sides") - 3), seed: i * 5 + 1 },
      );
      /* 石盘先平着做好：中心在原点，面朝上 */
      const dial = new Solid(),
        rr = form === "low" ? R * 1.12 : R,
        /* 石头按离地多高定深浅：在它该在的高度上捏好，再挪回原点 */
        cap = (into: Solid, k: number) =>
          ringStone(
            into,
            [
              { r: Math.min(q * 0.7, rr * 0.6), y: top - th - 0.004 },
              { r: rr * 0.93 * k, y: top - th },
              { r: rr * k, y: top - th * 0.75 },
              { r: rr * 0.995 * k, y: top - th * 0.08 },
              { r: rr * 0.95 * k, y: top, rib: 0, tag: "top" },
              { r: 0.001, y: top + 0.002, rib: 0, edge: 0 },
            ],
            {
              ...base,
              height: Math.min(H, top * 1.05),
              seed: i * 5 + 2,
              wobble: 0.014,
              m: place([0, -top, 0]),
            },
          );
      if (form === "ring") cap(dial, Math.max(0.62, (w * 0.96) / rr));
      else {
        cap(dial, 1);
        /* 刻度：浅浅的凹槽，一道深色，下沿一线亮 */
        const n = num(v, "marks"),
          dark = blend(ink(stone.shade), ink("#5d5560"), 0.45),
          pale = ink(stone.edge);
        if (detail < 2)
          for (let k = 0; k < n; k++) {
            const a = ((k + 0.5) / n) * Math.PI * 2,
              big = k % 3 === 1,
              long = rr * (big ? 0.24 : 0.16),
              w = rr * (big ? 0.03 : 0.022),
              m = place([Math.sin(a) * rr * 0.86, 0.0028, Math.cos(a) * rr * 0.86], a),
              strip = (x0: number, x1: number, y: number, c: T.Color, edge: number) => {
                const ids = [
                  [x0, -long],
                  [x0, 0],
                  [x1, 0],
                  [x1, -long],
                ].map(([x, z]) => {
                  const p = vec(x, y, z).applyMatrix4(m);
                  return dial.put(
                    { p: [p.x, p.y, p.z], n: [0, 1, 0], ink: c, skin: [0, 0], edge, open: edge ? 1 : 0.8 },
                    "stone",
                  );
                });
                dial.quad(ids[0], ids[1], ids[2], ids[3]);
              };
            strip(-w, w, 0, dark, 0);
            strip(w, w * 1.6, 0.0004, pale, 1);
          }
        /* 指针：一片三角铜板；斜立的盘子上是一根直直的铜针 */
        const tall = rr * num(v, "needle"),
          long = rr * 0.66;
        if (form === "tilted")
          turn(
            {
              steps: [
                { r: rr * 0.1, y: 0 },
                { r: rr * 0.1, y: 0.012 },
                { r: rr * 0.045, y: 0.02 },
                { r: rr * 0.035, y: tall * 0.8 },
                { r: 0.001, y: tall * 0.92 },
              ],
              sides: detail === 2 ? 5 : 8,
              rib: 0,
              wobble: 0,
              face: () => copper,
              edge: () => metal.edge,
              stuff: "plaster",
              round: 0.8,
              seed: 2,
              detail,
            },
            dial,
          );
        else
          slab(dial, flat([0, 0, -rr * 0.12], Math.PI / 2 + r.of(-0.05, 0.05)), {
            ...metal,
            rim: [
              [-long * 0.62, -0.004],
              [long * 0.62, -0.004],
              [long * 0.62, tall * 0.94],
              [long * 0.55, tall],
              [long * 0.44, tall * 0.98],
              [-long * 0.62, 0.012],
            ],
            from: -0.013,
            thick: 0.026,
            bevel: detail === 2 ? 0 : 0.005,
            back: true,
            seed: i,
          });
      }
      const tip = 0.72;
      if (form === "tilted") {
        /* 斜立着：背后一块三角石托住 */
        ringStone(
          into,
          [
            { r: q * 1.25, y: neck - 0.01 },
            { r: q * 1.2, y: neck + 0.05 },
            { r: q * 0.7, y: neck + 0.05 + rr * 0.42 },
            { r: 0.001, y: neck + 0.05 + rr * 0.44, edge: 0 },
          ],
          { ...base, sides: 4, seed: i + 8, m: place([0, 0, -q * 0.12]) },
        );
        into.add(dial, place([0, neck + rr * 0.66, q * 0.36], 0, 1, tip));
      } else into.add(dial, place([0, form === "low" ? top : top, 0]));
      if (form === "ring") {
        /* 两只套着的铜圈，中间一支斜箭 */
        const c = vec(0, top + rr * 0.72, 0),
          rows = { R: rr * 0.68, bits: [22, 14, 9][detail], around: detail === 2 ? 3 : 5, flat: 1.6 },
          shade = (_: number, n: T.Vector3) => blend(metal.side, metal.edge, smooth(-0.7, 0.9, n.y));
        for (const [yaw, pitch, k] of [
          [0.5, 1.45, 1],
          [-0.35, 0.55, 0.9],
          [1.2, 1.5, 0.82],
        ])
          donut(into, place([c.x, c.y, c.z], yaw, 1, pitch), {
            ...rows,
            R: rows.R * k,
            r: rr * 0.036,
            ink: shade,
          });
        pole(into, vec(0, top - 0.01, 0), vec(0, c.y - rr * 0.6, 0), {
          from: rr * 0.09,
          to: rr * 0.05,
          colours: {
            base: str(v, "metal"),
            light: "#" + metal.edge.getHexString(),
            shade: "#" + metal.side.getHexString(),
          },
          seed: 4,
          detail: 2,
        });
        const d = vec(0.62, 0.66, 0.35)
          .normalize()
          .multiplyScalar(rr * 0.92);
        pole(into, c.clone().sub(d), c.clone().add(d), {
          from: rr * 0.03,
          colours: {
            base: str(v, "metal"),
            light: "#" + metal.edge.getHexString(),
            shade: "#" + metal.side.getHexString(),
          },
          seed: 5,
          detail: 2,
        });
        body(
          into,
          new T.Matrix4().compose(
            c.clone().addScaledVector(d, 1.05),
            new T.Quaternion().setFromUnitVectors(vec(1, 0, 0), d.clone().normalize()),
            vec(1, 1, 1),
          ),
          {
            long: rr * 0.3,
            rows: 3,
            around: 4,
            line: (t) => [
              rr * 0.1 * (1 - t) * (t > 0.05 ? 1 : 0.1),
              rr * 0.1 * (1 - t) * (t > 0.05 ? 1 : 0.1),
              0,
            ],
            ink: () => copper,
          },
        );
      }
      /* 停着的、落着的、爬着的 */
      const dress = str(v, "dress"),
        flatTop = form === "table" || form === "low";
      if (dress === "bird")
        bird(
          into,
          flatTop
            ? place([rr * 0.6, top + 0.002, rr * 0.34], 2.6)
            : place(
                [
                  form === "tilted" ? 0.01 : 0,
                  form === "tilted" ? neck + rr * 0.66 + rr * 0.66 : top + rr * 1.4,
                  form === "tilted" ? -rr * 0.5 : 0,
                ],
                0.4,
              ),
          0.17,
          { ...(i % 2 ? SPARROW : BLUEBIRD), detail },
        );
      else if (dress === "leaf" && detail < 2) {
        for (let k = 0; k < 3; k++) {
          const a = r() * 6.28,
            far = rr * r.of(0.3, 0.72);
          if (flatTop)
            fallen(
              into,
              place([Math.sin(a) * far, top + 0.004, Math.cos(a) * far], r() * 6),
              0.09,
              LEAVES[k],
            );
        }
      } else if (dress === "rose" && form !== "low")
        for (let k = 0; k < (detail === 2 ? 3 : 6); k++) {
          const a = 0.5 + k * 0.42,
            y = neck * (0.12 + k * 0.16),
            far = w * 1.08;
          bouquet(
            {
              at: vec(Math.sin(a) * far, y, Math.cos(a) * far),
              size: [0.05, 0.045, 0.05],
              leaf: 0.062,
              count: detail === 2 ? 3 : 5,
              blooms: detail === 2 ? 1 : 1 + (k % 2),
              bloom: ["#f3a3ae", "#fff0dc", "#f2c66a", "#e58a74"][i],
              seed: i * 5 + k,
              detail: detail === 0 ? 1 : 2,
            },
            l,
          );
        }
      const green = num(v, "moss");
      if (green > 0.05 && form !== "low")
        mossOn(into, leg.slice(0, 4), { a: r.of(0.5, 1.7), size: 0.14 * green, seed: i + 4, detail });
    }),
  lay(site, v) {
    const r = dice(site.seed * 19 + 9),
      low = str(v, "form") === "low",
      q = low ? num(v, "wide") * 0.52 : num(v, "leg") * 1.17,
      H = low ? num(v, "thick") * 1.25 : num(v, "tall");
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.02, 0.02), r.of(-0.02, 0.02)),
          tint: r.of(0.96, 1.04),
        },
      ],
      feet: [{ x: 0, z: 0, rx: q, rz: q, bare: 0.09, dark: 0.55 }],
      blocks: [
        { t: "post", x: 0, z: 0, r: q, top: H },
        { t: "slab", x: 0, z: 0, rx: num(v, "wide") / 2, rz: num(v, "wide") / 2, yaw: 0, top: H },
      ],
    });
  },
};

/* ---------- 喷泉 ---------- */
/** 一股水：从盆沿翻出来，弯下去落到下面的水里。上头清，落到底发白 */
const spout = (
  into: Solid,
  o: {
    a: number;
    from: number;
    y: number;
    reach: number;
    low: number;
    wide: number;
    colour: string;
    detail: Detail;
    seed: number;
  },
) => {
  const base = ink(o.colour),
    pale = blend(base, ink("#f2fcfa"), 0.62),
    white = ink("#f7fffd"),
    rows = [7, 5, 3][o.detail],
    cols = o.detail === 2 ? [-1, 1] : [-1, 0, 1],
    c = Math.cos(o.a),
    s = Math.sin(o.a),
    drop = o.y - o.low,
    line = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows,
        /* 先平着漫过沿，再越落越直 */
        q = Math.max(0, (t - 0.18) / 0.82),
        out = o.from + (t < 0.18 ? (t / 0.18) * o.reach * 0.5 : o.reach * (0.5 + 0.5 * Math.sqrt(q))),
        y = o.y + 0.006 * Math.sin(Math.min(1, t / 0.2) * 1.57) - drop * q ** 1.7,
        w = o.wide * 0.5 * (1.1 - 0.28 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.25 * t ** 4);
      return { out, y, w, t };
    });
  const ids = line.map(({ out, y, w, t }) =>
    cols.map((k) => {
      const bulge = (1 - k * k) * o.wide * 0.16,
        p = vec(s * (out + bulge) + c * k * w, y, c * (out + bulge) - s * k * w),
        n = vec(s + c * k * 0.5, 0.35, c - s * k * 0.5).normalize(),
        rim = Math.abs(k) > 0.9;
      return into.put(
        {
          p: [p.x, p.y, p.z],
          n: [n.x, n.y, n.z],
          ink: blend(
            rim ? pale : blend(base, pale, 0.45),
            white,
            smooth(0.72, 1, t) * 0.8 + (rim ? 0.25 : 0),
          ),
          skin: [k * w, t],
          edge: 1,
        },
        "plaster",
      );
    }),
  );
  for (let i = 0; i < rows; i++)
    for (let k = 0; k + 1 < cols.length; k++) {
      into.quad(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]);
      into.quad(ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k]);
    }
  /* 落到水面上：一小片白沫，边是一瓣一瓣的，外头再套一圈涟漪 */
  if (o.detail < 2) {
    const r = dice(o.seed),
      end = line[rows].out + o.wide * 0.05,
      at = vec(s * end, o.low, c * end),
      n = 14,
      turnBy = r() * 6.28,
      ring = (far: number, wave: number, y: number, ink_: T.Color) =>
        Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2,
            w = far * (1 + wave * Math.sin(a * 5 + turnBy));
          return into.put(
            {
              p: [at.x + Math.sin(a) * w, at.y + y, at.z + Math.cos(a) * w],
              n: [0, 1, 0],
              ink: ink_,
              skin: [0, 0],
              edge: 1,
            },
            "plaster",
          );
        }),
      join = (a: number[], b: number[]) => {
        for (let k = 0; k < n; k++) into.quad(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]);
      };
    join(ring(o.wide * 0.72, 0.12, 0.0022, white), ring(0.0005, 0, 0.004, white));
    join(ring(o.wide * 1.12, 0.05, 0.0018, pale), ring(o.wide * 0.98, 0.05, 0.0018, pale));
  }
};
export const fountain: Asset = {
  id: "fountain",
  name: "喷泉",
  group: "water",
  place: "point",
  span: 0.6,
  knobs: [
    choice(
      "basin",
      "池子的样子",
      "round",
      [
        ["round", "多边的"],
        ["square", "方的"],
        ["petal", "花瓣的"],
      ],
      ["round", "round", "petal", "square"],
    ),
    roam(count("tiers", "几层", 1, 3, 3), [1, 3]),
    choice(
      "crown",
      "顶上",
      "ball",
      [
        ["ball", "石球"],
        ["urn", "石瓶"],
        ["bud", "花苞"],
        ["flowers", "一捧花"],
      ],
      ["ball", "ball", "urn", "bud", "flowers"],
    ),
    roam(metres("tall", "多高", 0.4, 1.5, 0.86, 0.02), [0.68, 1.04]),
    roam(metres("wide", "池子多大", 0.5, 1.8, 0.98, 0.02), [0.86, 1.18]),
    roam(metres("wall", "池壁多高", 0.08, 0.4, 0.2, 0.01), [0.13, 0.26]),
    roam(count("spouts", "几股水", 2, 9, 5), [3, 7]),
    metres("stream", "水多粗", 0.02, 0.14, 0.062, 0.002),
    SIDES(14, [8, 16]),
    choice(
      "afloat",
      "池子里漂着",
      "none",
      [
        ["none", "没有"],
        ["pads", "浮叶和花"],
        ["duck", "小黄鸭"],
        ["petals", "落花"],
      ],
      ["pads", "duck", "petals", "none", "pads", "duck", "petals", "none"],
    ),
    MOSS,
    roam(colour("stone", "石头", STONE.base), stones(STONE.base, 3, 1)),
    roam(colour("water", "水", "#9cc3ca"), ["#9cc3ca", "#9cc3ca", "#8fc6b8", "#a2bfdc"]),
  ],
  pieces: (v) =>
    looks("fountain", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 53 + 25),
        H = num(v, "tall"),
        R = num(v, "wide") / 2,
        W = num(v, "wall"),
        tiers = num(v, "tiers"),
        n = num(v, "spouts"),
        stone = stoneInk(str(v, "stone")),
        basin = str(v, "basin"),
        sides = basin === "square" ? 4 : basin === "petal" ? 16 : num(v, "sides"),
        edge = basin === "square" ? 4 : basin === "petal" ? ("petal" as const) : undefined,
        base = { stone, height: H, detail, bend: basin === "petal" ? petalled : undefined },
        /* 盘子跟着池子的样子走，柱子都是多边的 */
        plate = (k: number) => (edge ? sides : Math.max(7, sides - k * 3)),
        /* 方池、花瓣池的水往里收的那几处近，水柱要落在里面 */
        inner = edge === 4 ? 0.72 : edge ? 0.86 : 1,
        wall = Math.min(0.085, R * 0.2),
        wet = str(v, "water");
      const pool = ringStone(
        into,
        [
          { r: R * 0.9, y: -0.07 },
          { r: R * 0.93, y: 0.02 },
          { r: R, y: W * 0.78 },
          { r: R * 0.995, y: W * 0.97 },
          { r: R - wall * 0.12, y: W, rib: 0.003 },
          { r: R - wall, y: W * 0.985, rib: 0.003 },
          { r: R - wall * 1.15, y: 0.01, tag: "in", rib: 0, edge: 0 },
        ],
        { ...base, sides, seed: i * 6 + 1, wobble: 0.012 },
      );
      let level = W * 0.74;
      water(into, { r: R - wall * 1.02, y: level, colour: wet, seed: i + 1, detail, hole: 0.02, edge });
      /* 一层一层往上：柱子托着盘子，越往上越小 */
      const top = H - 0.085 * (H / 0.86),
        gap = (top - W) / (tiers - 0.8);
      let foot = 0,
        last = R - wall;
      for (let k = 1; k < tiers; k++) {
        const y = W + gap * k,
          bowl = R * [0, 0.63, 0.37][k],
          deep = Math.min(0.11, gap * 0.4),
          leg = bowl * [0, 0.3, 0.32][k];
        ringStone(
          into,
          [
            { r: leg * 1.35, y: foot },
            { r: leg * 1.3, y: level + 0.03 },
            { r: leg * 0.86, y: level + 0.05 + (y - deep - level) * 0.3, edge: 0.003 },
            { r: leg * 0.95, y: y - deep * 1.15 },
            { r: bowl * 0.62, y: y - deep },
            { r: bowl * 0.98, y: y - deep * 0.42 },
            { r: bowl, y: y - 0.004 },
            { r: bowl * 0.86, y, rib: 0.003 },
            { r: bowl * 0.8, y: y - deep * 0.5, tag: "in", rib: 0, edge: 0 },
          ],
          { ...base, sides: plate(k), seed: i * 6 + k + 2 },
        );
        const up = y - deep * 0.12;
        water(into, { r: bowl * 0.86, y: up, colour: wet, seed: i + k + 4, detail, hole: 0.02, edge });
        for (let q = 0; q < n; q++) {
          const a = ((q + (k % 2) * 0.5 + r.of(-0.05, 0.05)) / n) * Math.PI * 2;
          spout(into, {
            a,
            from: bowl * 0.84 * reachOf(edge, a),
            y: y + 0.006,
            reach: bowl * 0.17 + Math.min(0.07, (last - bowl) * 0.35),
            low: level,
            wide: num(v, "stream") * (k > 1 ? 0.72 : 1),
            colour: wet,
            detail,
            seed: i * 30 + k * 10 + q,
          });
        }
        foot = up - 0.02;
        level = up;
        last = bowl * 0.8;
      }
      /* 顶上一截柱子、一颗石球 */
      const ball = Math.min(0.075, last * 0.42) * Math.max(0.8, H / 0.86),
        high = Math.max(level + 0.05, H - ball * 1.75),
        cap = Math.min(ball * 0.85, last * 0.35);
      ringStone(
        into,
        [
          { r: cap * 1.2, y: foot },
          { r: cap, y: level + (high - level) * 0.4, edge: 0.003 },
          { r: cap * 1.25, y: high - 0.012 },
          { r: cap * 1.2, y: high + 0.006 },
          { r: 0.001, y: high + 0.008, rib: 0, edge: 0 },
        ],
        { ...base, sides: 8, seed: i * 6 + 9 },
      );
      const crown = str(v, "crown"),
        grey = (n: T.Vector3) =>
          blend(
            blend(ink(stone.base), ink(stone.light), smooth(0, 1, n.y) * 0.8),
            ink(stone.shade),
            smooth(0.1, -0.9, n.y) * 0.6,
          );
      if (crown === "ball")
        stoneBall({ at: [0, high - 0.004, 0], r: ball, colours: stone, seed: i + 3, detail }, into);
      else if (crown === "bud") {
        /* 花苞：五片石瓣抱着，一点尖 */
        turn(
          {
            steps: [
              { r: ball * 0.5, y: high },
              { r: ball * 1.12, y: high + ball * 0.7 },
              { r: ball * 1.0, y: high + ball * 1.25 },
              { r: ball * 0.42, y: high + ball * 2.1 },
              { r: 0.001, y: high + ball * 2.7, edge: 0 },
            ],
            sides: detail === 2 ? 6 : 10,
            rib: 0,
            wobble: 0.01,
            bend: (p, _k, j) => {
              const q = j % 2 ? 0.8 : 1.06;
              p.x *= q;
              p.z *= q;
            },
            face: grey,
            edge: grey,
            stuff: "stone",
            round: 0.3,
            seed: i,
            detail,
          },
          into,
        );
      } else if (crown === "flowers")
        bouquet(
          {
            at: vec(0, high + ball * 0.5, 0),
            size: [ball * 1.5, ball * 1.15, ball * 1.5],
            leaf: ball * 1.25,
            count: detail === 2 ? 7 : 13,
            blooms: detail === 2 ? 3 : 6,
            bloom: ["#f3a3ae", "#f5cb6a", "#fff0dc", "#e98f78"][i],
            seed: i + 5,
            detail: detail === 0 ? 1 : detail,
          },
          l,
        );
      else
        /* 石瓶：细脚、鼓肚、撇口，水从口上漫出来 */
        ringStone(
          into,
          [
            { r: ball * 0.62, y: high },
            { r: ball * 0.5, y: high + ball * 0.22 },
            { r: ball * 1.12, y: high + ball * 1.0 },
            { r: ball * 1.05, y: high + ball * 1.5 },
            { r: ball * 0.56, y: high + ball * 2.05 },
            { r: ball * 0.86, y: high + ball * 2.4 },
            { r: ball * 0.6, y: high + ball * 2.4, edge: 0 },
            { r: 0.001, y: high + ball * 2.1, tag: "in", edge: 0 },
          ],
          { ...base, bend: undefined, sides: 10, seed: i * 6 + 17, wobble: 0.01 },
        );
      const mouth = high + ball * { ball: 1.8, bud: 2.5, flowers: 1.2, urn: 2.36 }[crown as "ball"];
      if (tiers === 1)
        for (let q = 0; q < n; q++)
          spout(into, {
            a: ((q + 0.5) / n) * Math.PI * 2,
            from: ball * (crown === "urn" ? 0.75 : 0.5),
            y: mouth,
            reach: Math.max(0.02, Math.min(R * 0.36, (R - wall) * inner - ball * 0.5 - num(v, "stream"))),
            low: level,
            wide: num(v, "stream") * 0.8,
            colour: wet,
            detail,
            seed: i * 30 + q,
          });
      /* 石瓶口上也漫出两小股 */
      if (tiers > 1 && crown === "urn")
        for (const a of [0.6, 0.6 + Math.PI])
          spout(into, {
            a,
            from: ball * 0.75,
            y: mouth,
            reach: last * 0.55,
            low: level,
            wide: num(v, "stream") * 0.5,
            colour: wet,
            detail,
            seed: i,
          });
      /* 池子里漂着的：在最外面一圈，绕开水柱 */
      const afloat = str(v, "afloat"),
        pool0 = W * 0.74 + 0.003,
        drift = (a: number, k: number) =>
          vec(Math.sin(a) * (R - wall) * inner * k, pool0, Math.cos(a) * (R - wall) * inner * k);
      if (afloat === "duck")
        duck(into, place([...drift(0.35, 0.83).toArray()] as [number, number, number], 0.6), 0.115, detail);
      else if (afloat === "pads")
        for (let k = 0; k < 5; k++) {
          const a = 0.2 + k * 1.21 + r.of(-0.2, 0.2),
            at = drift(a, r.of(0.76, 0.86)),
            size = 0.062 * r.of(0.75, 1.15);
          pad(into, at, size, r() * 6, k % 2 ? "#8dbb67" : "#a5c974");
          if (k % 2 === 0 && detail < 2)
            blossom(
              {
                at: at.clone().add(vec(0, 0.012, 0)),
                dir: vec(0, 1, 0),
                size: 0.05,
                colour: k ? "#fff0e4" : "#f4adbb",
                seed: i + k,
                detail,
              },
              l,
            );
        }
      else if (afloat === "petals" && detail < 2)
        for (let k = 0; k < 9; k++) {
          const at = drift(k * 0.7 + r.of(-0.2, 0.2), r.of(0.62, 0.9));
          fallen(into, place([at.x, at.y, at.z], r() * 6), 0.042, k % 3 ? "#f6b9c4" : "#fff0e4");
        }
      const green = num(v, "moss");
      if (green > 0.05)
        for (let k = 0; k < (detail === 2 ? 1 : 3); k++)
          mossOn(into, pool.slice(0, 3), {
            a: k * 2.2 + r.of(0.2, 1),
            size: Math.min(0.13 * green * r.of(0.7, 1.1), W * 1.1),
            seed: i * 3 + k,
            detail,
          });
    }),
  lay(site, v) {
    const r = dice(site.seed * 13 + 1),
      R = num(v, "wide") / 2,
      H = num(v, "tall");
    return stand(site, 0.6, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), tint: r.of(0.97, 1.03) }],
      feet: [{ x: 0, z: 0, rx: R * 0.94, rz: R * 0.94, bare: 0.11, dark: 0.55 }],
      blocks: [
        { t: "post", x: 0, z: 0, r: R, top: num(v, "wall") },
        { t: "post", x: 0, z: 0, r: R * 0.45, top: H },
      ],
    });
  },
};

/* ---------- 石桌石凳 ---------- */
export const stoneTable: Asset = {
  id: "stone-table",
  name: "石桌石凳",
  group: "yard",
  place: "point",
  span: 0.6,
  knobs: [
    choice(
      "form",
      "桌子的样子",
      "round",
      [
        ["round", "一根粗柱"],
        ["slab", "两块石墩架一块长板"],
        ["rough", "一整块天然石"],
      ],
      ["round", "slab", "rough", "round"],
    ),
    roam(metres("wide", "桌面多大", 0.4, 1.3, 0.76, 0.02), [0.64, 0.92]),
    roam(metres("tall", "桌子多高", 0.24, 0.8, 0.42, 0.01), [0.34, 0.48]),
    roam(metres("thick", "桌面多厚", 0.04, 0.16, 0.09, 0.005), [0.065, 0.12]),
    roam(count("stools", "几个石凳", 0, 6, 3), [1, 5]),
    choice(
      "chair",
      "凳子的样子",
      "waist",
      [
        ["waist", "细腰石凳"],
        ["drum", "鼓凳"],
        ["cube", "方墩"],
        ["stump", "木桩"],
      ],
      ["waist", "drum", "cube", "stump"],
    ),
    roam(metres("seat", "石凳多大", 0.14, 0.4, 0.24, 0.01), [0.2, 0.28]),
    roam(metres("far", "离桌子多远", 0.02, 0.6, 0.16, 0.01), [0.08, 0.24]),
    SIDES(11),
    {
      t: "sel",
      key: "top",
      name: "桌上放着",
      at: "vase",
      options: [
        ["vase", "一瓶花"],
        ["fruit", "几颗果子"],
        ["tea", "一套茶具"],
        ["chess", "一盘棋"],
        ["cloth", "铺着格子布"],
        ["none", "空着"],
      ],
      roam: [
        "vase",
        "fruit",
        "tea",
        "chess",
        "cloth",
        "none",
        "chess",
        "cloth",
        "none",
        "vase",
        "fruit",
        "tea",
      ],
    },
    MOSS,
    roam(colour("stone", "石头", STONE.base), stones(STONE.base, 4, 0)),
    roam(colour("bloom", "瓶里的花", "#f4b2bd"), ["#f4b2bd", "#f5cb6a", "#fff0dc", "#c3a2dc"]),
  ],
  pieces: (v) => [
    ...looks("stone-table", { ...v, stools: 0, seat: 0, far: 0 }, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 67 + 35),
        H = num(v, "tall"),
        R = num(v, "wide") / 2,
        th = num(v, "thick"),
        stone = stoneInk(str(v, "stone")),
        base = { sides: num(v, "sides"), stone, height: H, detail },
        neck = H - th;
      const form = str(v, "form"),
        lane: Step[] = [
          { r: R * 0.45, y: -0.06 },
          { r: R * 0.43, y: neck * 0.12 },
          { r: R * 0.33, y: neck * 0.72, edge: 0.003 },
          { r: R * 0.38, y: neck },
        ],
        slabOf = (sides: number, m?: T.Matrix4) =>
          ringStone(
            into,
            [
              { r: R * (form === "slab" ? 0.9 : 0.3), y: neck - 0.004 },
              { r: R * 0.93, y: neck },
              { r: R, y: neck + th * 0.3 },
              { r: R * 0.99, y: H - th * 0.12 },
              { r: R * 0.94, y: H, rib: 0, tag: "top" },
              { r: 0.001, y: H + 0.003, rib: 0, edge: 0 },
            ],
            { ...base, sides, seed: i * 4 + 2, wobble: 0.026, m },
          );
      let leg: T.Vector3[][] | undefined;
      if (form === "rough")
        rockOf(
          {
            size: [R * 0.96, H + 0.05, R * 0.8],
            cuts: detail === 2 ? 9 : 15,
            uneven: 0.42,
            seed: i * 13 + 5,
            flatTop: 0.3,
            sunk: 0.16,
          },
          stone,
          into,
          -0.05,
        );
      else if (form === "slab") {
        for (const x of [1, -1])
          ringStone(
            into,
            [
              { r: R * 0.42, y: -0.06 },
              { r: R * 0.4, y: neck * 0.5 },
              { r: R * 0.36, y: neck },
            ],
            { ...base, sides: 4, seed: i * 4 + x, m: place([x * R * 0.62, 0, 0], 0, [0.75, 1, 1.45]) },
          );
        slabOf(4, place([0, 0, 0], 0, [1.5, 1, 0.98]));
      } else {
        leg = ringStone(into, lane, { ...base, sides: 8, seed: i * 4 + 1 });
        slabOf(num(v, "sides"));
      }
      const on = str(v, "top"),
        off = vec(r.of(-0.05, 0.05), H + 0.002, r.of(-0.05, 0.05));
      if (on === "vase") {
        const jug = new Solid(),
          k = 0.9,
          look = stoneLook(CLAY, 0.2, 0.003, i);
        turn(
          {
            steps: [
              { r: 0.036 * k, y: 0 },
              { r: 0.06 * k, y: 0.04 * k },
              { r: 0.062 * k, y: 0.07 * k, edge: 0 },
              { r: 0.034 * k, y: 0.115 * k },
              { r: 0.044 * k, y: 0.14 * k },
              { r: 0.03 * k, y: 0.138 * k, tag: "in", rib: 0 },
            ],
            sides: detail === 2 ? 6 : 9,
            rib: 0.003,
            wobble: 0.012,
            face: (m, p, luck) => look.face(m, p, luck),
            edge: look.edge!,
            stuff: "plaster",
            round: 0.45,
            seed: i,
            detail,
          },
          jug,
        );
        into.add(jug, place([off.x, off.y, off.z]));
        bouquet(
          {
            at: off.clone().add(vec(0, 0.165, 0)),
            size: [0.078, 0.07, 0.078],
            leaf: 0.075,
            count: detail === 2 ? 8 : 12,
            blooms: 5,
            bloom: str(v, "bloom"),
            seed: i * 3 + 2,
            detail,
          },
          l,
        );
      } else if (on === "fruit")
        for (let k = 0; k < 4; k++) {
          const a = k * 1.57 + r(),
            far = k < 3 ? 0.048 : 0.002;
          fruit(
            {
              at: [
                off.x + Math.sin(a * 1.33) * far,
                H - 0.002 + (k < 3 ? 0 : 0.058),
                off.z + Math.cos(a * 1.33) * far,
              ],
              r: 0.042,
              colour: k === 1 ? "#ecb052" : "#df6d55",
              seed: i * 3 + k,
              detail,
            },
            into,
          );
        }
      else if (on === "tea") {
        /* 茶壶和两只杯子，都放在一块木托盘上 */
        const glaze = ink(["#8fb7ae", "#e6e0cf", "#d99a78", "#a5b8cc"][i]),
          pot = new Solid(),
          fired = (steps: Step[], into: Solid) =>
            turn(
              {
                steps,
                sides: detail === 2 ? 6 : 11,
                rib: 0,
                wobble: 0.006,
                face: (n) =>
                  blend(
                    glaze.clone().multiplyScalar(0.84),
                    blend(glaze, ink("#fffaf0"), 0.35),
                    smooth(-0.5, 0.9, n.y),
                  ),
                edge: () => blend(glaze, ink("#fffaf0"), 0.5),
                stuff: "plaster",
                round: 0.85,
                seed: i,
                detail,
              },
              into,
            );
        fired(
          [
            { r: 0.04, y: 0 },
            { r: 0.066, y: 0.03 },
            { r: 0.064, y: 0.062 },
            { r: 0.036, y: 0.088 },
            { r: 0.038, y: 0.094, edge: 0.002 },
            { r: 0.012, y: 0.106 },
            { r: 0.014, y: 0.12 },
            { r: 0.001, y: 0.127, edge: 0 },
          ],
          pot,
        );
        limb(
          {
            path: [vec(0.05, 0.035, 0), vec(0.09, 0.055, 0), vec(0.108, 0.096, 0)],
            radius: (t) => 0.014 - 0.006 * t,
            around: 6,
            rows: 4,
            colours: {
              base: "#" + glaze.getHexString(),
              light: "#fffaf0",
              shade: "#" + glaze.clone().multiplyScalar(0.8).getHexString(),
            },
            stuff: "plaster",
          },
          pot,
        );
        limb(
          {
            path: [vec(-0.052, 0.074, 0), vec(-0.1, 0.082, 0), vec(-0.104, 0.04, 0), vec(-0.058, 0.026, 0)],
            radius: () => 0.0075,
            around: 5,
            rows: 8,
            colours: { base: "#c79a63", light: "#e6c18d", shade: "#9a7350" },
          },
          pot,
        );
        slab(
          into,
          (x, y) => ({
            o: vec(off.x + x, H + 0.002, off.z - y),
            X: vec(1, 0, 0),
            Y: vec(0, 0, -1),
            N: vec(0, 1, 0),
          }),
          {
            ...wooden(woodInk("#b07c5b"), 0.4),
            rim: [
              [-0.17, -0.1],
              [0.17, -0.1],
              [0.17, 0.1],
              [-0.17, 0.1],
            ],
            thick: 0.014,
            bevel: detail === 2 ? 0 : 0.004,
            seed: i,
          },
        );
        into.add(pot, place([off.x - 0.05, H + 0.016, off.z - 0.01], 0.5));
        for (const k of [0, 1])
          into.add(
            (() => {
              const cup = new Solid();
              fired(
                [
                  { r: 0.018, y: 0 },
                  { r: 0.03, y: 0.034 },
                  { r: 0.024, y: 0.034 },
                  { r: 0.001, y: 0.026, edge: 0, tag: "in" },
                ],
                cup,
              );
              return cup;
            })(),
            place([off.x + 0.075 + k * 0.045, H + 0.016, off.z + 0.05 - k * 0.085]),
          );
      } else if (on === "chess") {
        /* 棋盘：六乘六的大格子，几枚棋子 */
        const q = 0.034,
          [a, b] = [ink("#f0dcb8"), ink("#a5704f")],
          put = (x: number, z: number, y: number, c: T.Color) =>
            into.put({ p: [off.x + x, H + y, off.z + z], n: [0, 1, 0], ink: c, skin: [x, z] }, "plaster", 3);
        slab(
          into,
          (x, y) => ({
            o: vec(off.x + x, H + 0.002, off.z - y),
            X: vec(1, 0, 0),
            Y: vec(0, 0, -1),
            N: vec(0, 1, 0),
          }),
          {
            ...wooden(woodInk("#8f6248"), 0.4),
            rim: [
              [-q * 3.4, -q * 3.4],
              [q * 3.4, -q * 3.4],
              [q * 3.4, q * 3.4],
              [-q * 3.4, q * 3.4],
            ],
            thick: 0.018,
            bevel: detail === 2 ? 0 : 0.004,
            seed: i,
          },
        );
        const cells = detail === 2 ? 2 : 6;
        for (let x = 0; x < cells; x++)
          for (let z = 0; z < cells; z++) {
            const w = (q * 6) / cells,
              [x0, z0] = [x * w - q * 3, z * w - q * 3],
              c = (x + z) % 2 ? b : a,
              ids = [
                put(x0, z0, 0.0215, c),
                put(x0, z0 + w, 0.0215, c),
                put(x0 + w, z0 + w, 0.0215, c),
                put(x0 + w, z0, 0.0215, c),
              ];
            into.quad(ids[0], ids[1], ids[2], ids[3]);
          }
        for (let k = 0; k < (detail === 2 ? 4 : 9); k++) {
          const c = k % 2 ? ink("#fff1d9") : ink("#6d5148"),
            tall = [0.05, 0.038, 0.062][k % 3];
          turn(
            {
              steps: [
                { r: 0.012, y: 0 },
                { r: 0.0065, y: tall * 0.4 },
                { r: 0.0105, y: tall * 0.72 },
                { r: 0.001, y: tall, edge: 0 },
              ],
              sides: 6,
              rib: 0,
              wobble: 0,
              bend: (p) =>
                p.add(
                  vec(
                    off.x + (((k * 5) % 6) - 2.5) * q,
                    H + 0.021,
                    off.z + (((k * 3 + (k >> 1)) % 6) - 2.5) * q,
                  ),
                ),
              face: (n) => blend(c, ink("#fff6e6"), smooth(0, 1, n.y) * 0.3),
              edge: () => c,
              stuff: "plaster",
              round: 0.7,
              seed: k,
              detail: 2,
            },
            into,
          );
        }
      } else if (on === "cloth") {
        /* 格子布：垂下来的边一浪一浪的 */
        const [strong, pale] = CLOTHS[(i * 2 + 1) % CLOTHS.length],
          half = R * (form === "rough" ? 0.94 : 1.01),
          drop = 0.13,
          span = half + drop,
          cells = detail === 2 ? 7 : 13;
        drape(
          into,
          (u, t) => {
            const [x, z] = [(u - 0.5) * 2 * span * 0.93, (0.5 - t) * 2 * span * 0.93],
              q = Math.hypot(x, z),
              lim = form === "slab" ? half * 0.71 : half,
              over = Math.max(0, q - lim),
              a = Math.atan2(x, z),
              out =
                Math.min(q, lim) + (over ? 0.024 + 0.014 * Math.sin(a * 11) * Math.min(1, over / 0.06) : 0);
            return vec(
              (x / (q || 1)) * out * (form === "slab" ? 1.25 : 1),
              H + 0.007 - over,
              (z / (q || 1)) * out,
            );
          },
          { nu: cells, nv: cells, colour: plaid(strong, pale), seed: 3 },
        );
        for (let k = 0; k < 3; k++)
          fruit(
            {
              at: [off.x + Math.sin(k * 2.1) * 0.05, H + 0.006, off.z + Math.cos(k * 2.1) * 0.05],
              r: 0.042,
              colour: k ? "#df6d55" : "#ecb052",
              seed: i * 3 + k,
              detail,
            },
            into,
          );
      }
      const green = num(v, "moss");
      if (green > 0.05 && leg)
        mossOn(into, leg.slice(0, 3), {
          a: r.of(0.4, 1.8),
          size: 0.11 * green,
          seed: i + 4,
          detail,
        });
    }),
    ...looks("stone-stool", { seat: v.seat, stone: v.stone, chair: v.chair }, (l, i, detail) => {
      const R = num(v, "seat") / 2,
        H = num(v, "seat") * 0.94,
        stone = stoneInk(str(v, "stone")),
        chair = str(v, "chair"),
        base = { sides: 8, stone, height: H, detail };
      if (chair === "stump") {
        pole(l.solid, vec(0, -0.05, 0), vec(0, H, 0), {
          from: R * 0.98,
          to: R * 0.88,
          colours: woodInk("#a57a5a"),
          seed: i + 5,
          detail,
          sides: 10,
        });
        return;
      }
      if (chair !== "waist") {
        const cube = chair === "cube";
        ringStone(
          l.solid,
          [
            { r: R * (cube ? 1.22 : 0.78), y: -0.05 },
            { r: R * (cube ? 1.24 : 0.84), y: H * 0.08 },
            { r: R * (cube ? 1.2 : 1.08), y: H * 0.5 },
            { r: R * (cube ? 1.18 : 0.86), y: H * 0.92 },
            { r: R * (cube ? 1.06 : 0.76), y: H, rib: 0, tag: "top" },
            { r: 0.001, y: H + 0.004, rib: 0, edge: 0 },
          ],
          { ...base, sides: cube ? 4 : 11, seed: i * 9 + 40, wobble: 0.02 },
        );
        return;
      }
      ringStone(
        l.solid,
        [
          { r: R * 0.9, y: -0.05 },
          { r: R * 0.92, y: H * 0.1 },
          { r: R * 0.8, y: H * 0.64 },
          { r: R * 0.98, y: H * 0.68 },
          { r: R, y: H * 0.94 },
          { r: R * 0.9, y: H, rib: 0, tag: "top" },
          { r: 0.001, y: H + 0.004, rib: 0, edge: 0 },
        ],
        { ...base, seed: i * 9 + 40, wobble: 0.03 },
      );
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 31 + 21),
      R = num(v, "wide") / 2,
      H = num(v, "tall"),
      q = num(v, "seat") / 2,
      n = num(v, "stools"),
      long = str(v, "form") === "slab",
      rough = str(v, "form") === "rough",
      turnBy = r.of(-0.3, 0.3) + (long ? 0 : 0.5),
      spun = r() * 6.28,
      puts: Put[] = [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], long ? 0 : rough ? 0.3 : spun),
          lie: true,
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: Foot[] = [
        {
          x: 0,
          z: 0,
          rx: R * (long ? 0.95 : rough ? 0.86 : 0.46),
          rz: R * (rough ? 0.72 : 0.46),
          bare: 0.13,
          dark: 0.6,
        },
      ],
      blocks: Block[] = [
        { t: "post", x: 0, z: 0, r: R * (rough ? 0.8 : 0.5), top: H },
        { t: "slab", x: 0, z: 0, rx: R * (long ? 1.06 : 1), rz: R * (long ? 0.72 : 1), yaw: 0, top: H },
      ];
    for (let k = 0; k < n; k++) {
      const a = turnBy + ((k + r.of(-0.07, 0.07)) / n) * Math.PI * 2,
        far = R + num(v, "far") + q * 0.4,
        [x, z] = [Math.sin(a) * far * (long ? 1.12 : 1), Math.cos(a) * far * (long ? 0.86 : 1)];
      puts.push({
        piece: LOOKS + ((site.seed + k) % LOOKS),
        m: place([x, 0, z], str(v, "chair") === "cube" && long ? r.of(-0.12, 0.12) : r() * 6.28),
        lie: true,
        tint: r.of(0.93, 1.06),
      });
      feet.push({ x, z, rx: q * 0.92, rz: q * 0.92, bare: 0.08, dark: 0.55 });
      blocks.push({ t: "post", x, z, r: q, top: q * 1.88 });
    }
    return stand(site, 0.6, { puts, feet, blocks });
  },
};

birdbath.staging = { as: ["near", "mid", "hero"], mood: ["garden", "village", "ruin"], wide: 0.32 };
sundial.staging = { as: ["near", "mid", "hero"], mood: ["garden", "ruin", "town"], wide: 0.32 };
fountain.staging = { as: ["mid", "hero"], mood: ["town", "garden", "village"], wide: 0.55, k: 1.2 };
stoneTable.staging = { as: ["near", "hero"], mood: ["garden", "ruin", "east", "valley"], wide: 0.75 };
export default [rooted(birdbath), rooted(fountain), rooted(sundial), rooted(stoneTable)];
