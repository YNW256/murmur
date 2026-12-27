import * as T from "three";
import { blend, ink, lump, place, smooth, type Leafy, type Lump, type Solid } from "../../engine/kit/clay";
import {
  num,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Laid,
  type Lamp,
  type Piece,
  type Put,
  type Site,
  type Vent,
  type Values,
} from "../../engine/things/types";
import { drain } from "../../engine/motion/slices";
import { dyed, type Dye } from "./dyes";
import { bedtime } from "./glass";
import { hemmed, wallFoot, type Hem } from "./hem";

/** 每座房子有几种长相：烟囱在哪边、窗户什么样、瓦偏红还是偏褐，跟着种子换 */
export const LOOKS = 5;
/** 房子上的石头是凿平了砌起来的，磨得比野地里的轻，和 assets/rocky.ts 里老房子的数一样 */
export const BUILT = { wear: 0.6, flake: 1.2 };
/** 换种子时备几副：每副的比例、颜色、料都不一样（things/vary.ts）。房子面数大，少备两副 */
export const VARIETY = 6;
export const SPAN = 0.9;
export const GLASS = "#ffd3a0";

/* ---------- 常用的滑块 ---------- */
export const metres = (
  key: string,
  name: string,
  min: number,
  max: number,
  at: number,
  step = 0.05,
): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step,
  at,
  u: "米",
  d: 2,
});
export const count = (key: string, name: string, min: number, max: number, at: number): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step: 1,
  at,
  d: 0,
});
/**
 * 有的数拉到一半就到头了：钟再大就顶着拱，石墙脚再高就埋了窗。most 是真能到的头，max 是滑块的头。
 * 快到头时一点点慢下来，拉到哪都还有反应；knee 是到头的几成开始慢，这以下拉多少就是多少
 */
export const eased = (p: number, most: number, max: number, knee = 0.72) => {
  const k = most * knee;
  return max <= most || p <= k ? Math.min(p, most) : k + (most - k) * Math.min(1, (p - k) / (max - k));
};
export const steep = (at: number, min = 20, max = 60): Knob => ({
  t: "num",
  key: "pitch",
  name: "屋顶多陡",
  min,
  max,
  step: 1,
  at,
  u: "度",
  d: 0,
});
export const tileKnob = (at: number): Knob => ({
  t: "num",
  key: "tile",
  name: "瓦片多大",
  min: 0.16,
  max: 0.36,
  step: 0.01,
  at,
  u: "厘米",
  k: 100,
  d: 0,
});
/** 换种子时这个旋钮从几到几，或者从哪几样里抽 */
export const roams = (k: Knob, roam: Knob["roam"]) => ({ ...k, roam }) as Knob;
export const colour = (key: string, name: string, at: string): Knob => ({ t: "col", key, name, at });
export const TILE = "#df9173",
  PLASTER = "#ffe6c9",
  STONE = "#bca99c",
  WOOD = "#be8663",
  DOOR = "#b07558";

/**
 * 瓦实际用多大：屋顶很大时小瓦会铺出几百片，又碎又费，自动放大到一百七十片以内。
 * w、d 是屋顶在地上的投影
 */
export const tileFor = (v: Values, w: number, d: number, pitch = rad(v, "pitch")) => {
  const least = Math.sqrt((w * d) / Math.cos(pitch) / (170 * 0.78));
  return Math.round(Math.max(num(v, "tile"), least) * 200) / 200;
};

/* ---------- 组装 ---------- */
/** 一座房子算好的样子：墙身一整块，瓦和别的零件另外摆 */
export type Build = {
  /** 写成 generator 的，造一段就 yield 一下：整座房子一口气造完要十几毫秒 */
  body(into: Solid, detail: Detail, leafy: Leafy): void | Generator<void, void>;
  /** 瓦、风车叶片，位置都按房子自己的坐标 */ parts: Put[];
  /** 脚下，按房子自己的坐标 */ feet: Foot[];
  blocks: Block[];
  lamps: Lamp[];
  /** 烟囱口，冒炊烟 */ vents?: Vent[];
  /** 墙脚的几圈，小草沿着它长 */ hem?: Hem[];
};
/** 墙身零件：每种长相一份。真正用到时才会造 */
const bodies = (id: string, v: Values, build: (v: Values, look: number) => Build): Piece[] =>
  Array.from({ length: LOOKS }, (_, i) => {
    const craft = function* (detail: Detail): Generator<void, Lump> {
      const l = lump(),
        house = build(v, i);
      l.solid.asleep = bedtime(house.lamps, i).asleep;
      const steps = house.body(l.solid, detail, l.leafy);
      if (steps) yield* steps;
      return l;
    };
    return {
      key: `${id}|${i}|${JSON.stringify(v)}`,
      make: (detail) => drain(craft(detail)),
      craft,
    };
  });
/** 每种长相的瓦：刚烧好的、晒旧的、偏黄的、偏红的 */
const AGE: [number, number, number][] = [
  [1, 1, 1],
  [0.92, 0.94, 0.98],
  [1.04, 1.02, 0.95],
  [0.98, 0.93, 0.92],
  [1.05, 1.05, 1.05],
];
/** 把算好的房子放到地上：转向、缩放，瓦跟着墙身走 */
const settle = (site: Site, b: Build): Laid => {
  const [x, z] = site.points[0],
    s = site.r / SPAN,
    { yaw } = site,
    age = AGE[site.seed % LOOKS],
    home = place([x, 0, z], yaw, s),
    c = Math.cos(yaw),
    n = Math.sin(yaw),
    at = (p: { x: number; z: number }) => ({
      x: x + (p.x * c + p.z * n) * s,
      z: z + (p.z * c - p.x * n) * s,
    }),
    feet = b.feet.map((f) => ({
      ...f,
      ...at(f),
      rx: f.rx * s,
      rz: f.rz * s,
      yaw: yaw + (f.yaw ?? 0),
      bare: (f.bare ?? 0) * s,
    }));
  return {
    puts: [
      { piece: site.seed % LOOKS, m: home },
      ...b.parts.map((p) => ({
        ...p,
        m: home.clone().multiply(p.m),
        tint: Array.isArray(p.tint) ? (p.tint.map((k, i) => k * age[i]) as [number, number, number]) : p.tint,
        part: true,
      })),
    ],
    feet,
    skirt: b.hem && hemmed(b.hem, feet, at, s),
    blocks: b.blocks.map((k) => {
      const q = { ...k, ...at(k) };
      if (q.t === "post") return { ...q, r: q.r * s, top: q.top * s };
      if (q.t === "ball") return { ...q, r: q.r * s, y: q.y * s };
      return { ...q, rx: q.rx * s, rz: q.rz * s, yaw: q.yaw + yaw, top: q.top * s };
    }),
    lamps: bedtime(b.lamps, ((site.seed % LOOKS) + LOOKS) % LOOKS).lamps.map((l) => ({
      ...l,
      ...at(l),
      y: l.y * s,
      r: l.r * s,
      ...(l.face === undefined ? {} : { face: l.face + yaw }),
    })),
    vents: b.vents?.map((q) => ({ ...at(q), y: q.y * s, r: q.r * s })),
  };
};
/**
 * 一座房子：build 把一种长相算好，parts 是墙身以外的零件（瓦、风车），编号从 LOOKS 开始。
 * 每座的墙脚都长一圈小草。
 */
export const house = (
  a: Pick<Asset, "id" | "name" | "knobs" | "styles" | "looks" | "plain" | "staging" | "rock"> & {
    build(v: Values, look: number): Build;
    parts?(v: Values): Piece[];
    /** 颜色旋钮归哪一种，见 dyes.ts。键名对得上的不用写 */ dyes?: Record<string, Dye | null>;
  },
): Asset => {
  const knobs = dyed(a.knobs, a.dyes),
    pieces = (v: Values) => [...bodies(a.id, v, a.build), ...(a.parts?.(v) ?? [])];
  return {
    id: a.id,
    name: a.name,
    group: "build",
    place: "point",
    span: SPAN,
    knobs,
    styles: a.styles,
    looks: a.looks ?? VARIETY,
    dealt: true,
    plain: a.plain ?? 2,
    staging: a.staging,
    rock: a.rock,
    sown: wallFoot,
    pieces,
    lay: (site, v) => ({
      ...settle(site, a.build(v, ((site.seed % LOOKS) + LOOKS) % LOOKS)),
      coat: coatOf(knobs, v),
    }),
  };
};
/** 画出来的房子（长屋、长廊、城墙）也一样：颜色成套换，备六副 */
export const seeded = (a: Asset, o: { dyes?: Record<string, Dye | null>; plain?: number } = {}): Asset => ({
  ...a,
  knobs: dyed(a.knobs, o.dyes),
  looks: a.looks ?? VARIETY,
  dealt: true,
  plain: o.plain ?? 2,
});
/** 用的什么料、什么门窗，写成一个字：只有它变了，才一块块地换过去。改大小的不算 */
export const coatOf = (knobs: Knob[], v: Values) =>
  knobs.flatMap((k) => (k.t === "sel" || k.t === "tog" ? [v[k.key]] : [])).join();
/** 旁边的草压矮几成：脚边的叶子只有一拃高，高草会把它们埋掉 */
export const LOWER = -0.42;
/** 门口踩出来的一小片土，往外渐渐变窄 */
const yard = (x: number, z: number, r: number): Foot[] => [
  { x, z, rx: r * 1.15, rz: r * 0.7, bare: 0.09, lush: LOWER, dark: 0.1, door: true },
  { x: x + r * 0.12, z: z + r * 0.85, rx: r * 0.8, rz: r * 0.7, bare: 0.07, lush: LOWER, dark: 0 },
];
/** 土圈多宽：草有二十厘米高，挨得太近会把墙脚和门都埋掉 */
export const BARE = 0.13;
/**
 * 方房子的脚下：几个椭圆拼成一个方形。一个大椭圆够不到墙角，草会长进屋里；
 * 门口再多踩出一小块土。
 */
export const plot = (
  w: number,
  d: number,
  bare: number,
  door?: { x: number; z: number; r: number },
): Foot[] => {
  const base = { lush: LOWER, bare, dark: 0.5 },
    out: Foot[] = [{ x: 0, z: 0, rx: w * 0.5, rz: d * 0.5, ...base, hull: "box" }],
    X = w / 2,
    Z = d / 2;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      out.push({ x: sx * X * 0.6, z: sz * Z * 0.6, rx: X * 0.42, rz: Z * 0.42, ...base });
  out.push(
    { x: 0, z: 0, rx: X * 0.99, rz: Z * 0.72, ...base },
    { x: 0, z: 0, rx: X * 0.72, rz: Z * 0.99, ...base },
  );
  if (door) out.push(...yard(door.x, door.z, door.r));
  return out;
};
/** 方房子围一圈柱子当墙，球滚过来会弹开 */
export const fence = (w: number, d: number, top: number): Block[] => {
  const r = Math.min(w, d) * 0.28,
    X = w / 2 - r,
    Z = d / 2 - r,
    out: Block[] = [{ t: "post", x: 0, z: 0, r: Math.min(w, d) / 2, top }];
  for (const sx of [-1, 0, 1])
    for (const sz of [-1, 0, 1]) if (sx || sz) out.push({ t: "post", x: sx * X, z: sz * Z, r, top });
  return out;
};
export const rad = (v: Values, k: string) => (num(v, k) * Math.PI) / 180;

/** 灰泥墙的颜色：墙脚和檐下泛一点旧黄 */
export const plasterInk = (wall: string, top: number) => {
  const white = ink(wall),
    warm = blend(white, ink("#d9a878"), 0.32);
  return (p: T.Vector3) =>
    blend(white, warm, 0.5 * (1 - smooth(0.1, 0.5, p.y)) + 0.35 * smooth(top * 0.8, top, p.y));
};
/** 圆房子的脚下和外墙 */
export const ringPlot = (r: number, bare: number, door?: { z: number; r: number }): Foot[] => [
  { x: 0, z: 0, rx: r, rz: r, bare, lush: LOWER, dark: 0.5, hull: "round" },
  ...(door ? yard(0, door.z, door.r) : []),
];
/** 屋里点着灯，从窗口透出来 */
export const lampAt = (x: number, y: number, z: number): Lamp => ({
  x,
  y,
  z,
  r: 0.5,
  colour: "#ffc873",
  power: 1,
  /* 多数窗户背对着屋子中间；朝别处的自己再写 */ face: Math.atan2(x, z),
});
