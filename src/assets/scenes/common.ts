import * as T from "three";
import { blend, calm, dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { DEEP, hoop, rope } from "../../engine/kit/rope";
import { drain } from "../../engine/motion/slices";
import { limb, type WoodInk } from "../../engine/kit/limb";
import {
  type Block,
  type Detail,
  type Foot,
  type Laid,
  type Lamp,
  type Oval,
  type Piece,
  type Put,
  type Site,
  type Values,
} from "../../engine/things/types";
import { stoneLook } from "../../engine/kit/stone";
import { bouquet } from "../props/greens";
import { CLAY, rings, woodLook } from "../props/parts";
import { turn } from "../props/turn";

/* 小景共用的几件小事：几种长相、怎么摆到地上、圆木、绳子、布 */

/** 每样有几种长相，跟着种子换 */
export const LOOKS = 4;
/** 同一样东西的几种长相。i 是第几种，build 往 l 里捏。面多的写成 generator，捏一段 yield 一下，分几帧做完 */
export const looks = (
  id: string,
  v: Values,
  build: (l: Lump, i: number, detail: Detail) => void | Generator<void, void>,
  count = LOOKS,
): Piece[] =>
  Array.from({ length: count }, (_, i) => {
    const craft = function* (detail: Detail): Generator<void, Lump> {
      const l = lump(),
        steps = build(l, i, detail);
      if (steps) yield* steps;
      return l;
    };
    return { key: `${id}|${i}|${JSON.stringify(v)}`, make: (detail) => drain(craft(detail)), craft };
  });

/** 一件东西按自己的坐标算好的样子，还没放到地上 */
export type Local = {
  puts: Put[];
  feet: Foot[];
  blocks?: Block[];
  lamps?: Lamp[];
  own?: Piece[];
  /** 小草沿着哪一圈长（首尾相接，里头不长）、哪里让开。不写就绕着占地的椭圆长：方方的、有布有里子的要写，
   * 几个椭圆拼不满一个方块，草会长到布里头，再从布面上穿出来 */
  hem?: { line: [x: number, z: number][]; gaps?: Oval[] };
};
/** 放到地上：转向、放大，脚下、球撞的地方、灯都跟着走 */
export const stand = (site: Site, span: number, b: Local): Laid => {
  const [x, z] = site.points[0],
    s = site.r / span,
    { yaw } = site,
    home = place([x, 0, z], yaw, s),
    c = Math.cos(yaw),
    n = Math.sin(yaw),
    at = (p: { x: number; z: number }) => ({
      x: x + (p.x * c + p.z * n) * s,
      z: z + (p.z * c - p.x * n) * s,
    });
  return {
    puts: b.puts.map((p) => ({ ...p, m: home.clone().multiply(p.m) })),
    feet: b.feet.map((f) => ({
      ...f,
      ...at(f),
      rx: f.rx * s,
      rz: f.rz * s,
      yaw: yaw + (f.yaw ?? 0),
      bare: (f.bare ?? 0) * s,
    })),
    blocks: b.blocks?.map((k) => {
      const q = { ...k, ...at(k) };
      if (q.t === "post") return { ...q, r: q.r * s, top: q.top * s };
      if (q.t === "ball") return { ...q, r: q.r * s, y: q.y * s };
      return { ...q, rx: q.rx * s, rz: q.rz * s, yaw: q.yaw + yaw, top: q.top * s };
    }),
    lamps: b.lamps?.map((l) => ({ ...l, ...at(l), y: l.y * s, r: l.r * s })),
    own: b.own,
    ...(b.hem && {
      skirt: {
        around: [
          {
            line: b.hem.line.map(([x, z]): [number, number] => {
              const p = at({ x, z });
              return [p.x, p.z];
            }),
            close: true,
          },
        ],
        gaps: b.hem.gaps?.map((g) => ({
          ...g,
          ...at(g),
          rx: g.rx * s,
          rz: g.rz * s,
          yaw: yaw + (g.yaw ?? 0),
        })),
      },
    }),
  };
};

export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 一根从 a 到 b 的圆木：几个大面，两头锯得平平的，看得见年轮 */
export const pole = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  o: {
    /** 头上、尾上多粗 */ from: number;
    to?: number;
    colours: WoodInk;
    /** 锯面的颜色 */ pale?: string;
    seed: number;
    detail: Detail;
    sides?: number;
    /** 两头都要锯面，还是只要尾上那头 */ ends?: "both" | "top";
    /** 弯多少，米 */ bend?: number;
    /** 一大排里的一根：棱不削，中间不分节，年轮少画一圈，省面 */ crowd?: boolean;
    /** 锯面上几圈年轮，不写就看粗细 */ years?: number;
    /** 一根挨着一根排的（木筏）：两边贴着邻居的地方压暗，看得出是一根根圆木，不是一块板 */ snug?: boolean;
  },
) => {
  const plain = o.detail === 2,
    light = o.detail > 0 || !!o.crowd,
    long = a.distanceTo(b),
    q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), b.clone().sub(a).normalize()),
    look = woodLook(o.colours, 0.003, o.seed, q),
    sky = vec(0, 1, 0).applyQuaternion(q.clone().invert()),
    r0 = o.from,
    r1 = o.to ?? o.from,
    one = new Solid(),
    cut = Math.min(0.006, r0 * 0.16),
    pale = o.pale ?? "#" + blend(ink(o.colours.light), ink("#fff1d6"), 0.25).getHexString(),
    steps = [
      { r: r0 * 0.9, y: 0 },
      { r: r0, y: cut, edge: light ? 0 : cut * 0.7 },
      ...(light && !o.bend ? [] : [{ r: r0 + (r1 - r0) * 0.5, y: long * 0.5, edge: 0 }]),
      { r: r1, y: long - cut, edge: light ? 0 : cut * 0.7 },
      { r: r1 * 0.9, y: long },
    ],
    corners = turn(
      {
        steps,
        sides: plain ? 5 : (o.sides ?? 8),
        rib: Math.min(0.0035, r0 * 0.08),
        wobble: 0.03,
        bend: (p) => {
          if (o.bend) p.x += o.bend * Math.sin((Math.PI * p.y) / long);
        },
        face: (n, p, luck) => look.face(calm(n), p, luck).multiplyScalar(0.94 + luck * 0.1),
        edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(o.colours.base), 0.35),
        /* 竖棱上的浅边收淡：一根圆木身上七八道亮线，看着像一把筷子 */
        ribInk: (_side, c) => blend(c, ink(o.colours.base), 0.62),
        open: o.snug
          ? (p) => 0.4 + 0.6 * smooth(-0.35, 0.62, (p.x * sky.x + p.z * sky.z) / Math.max(r0, 1e-4))
          : undefined,
        stuff: "wood",
        stave: true,
        round: 0.35,
        seed: o.seed * 3 + 1,
        detail: o.detail,
      },
      one,
    ),
    line = "#" + blend(ink(pale), ink(o.colours.base), 0.55).getHexString(),
    count = o.years ?? (plain || r0 < 0.02 ? 0 : r0 > 0.05 && !light ? 2 : 1);
  rings(corners.at(-1)!.toReversed(), vec(0, 1, 0), { pale, line, count, seed: o.seed }, one);
  if (o.ends === "both") rings(corners[0], vec(0, -1, 0), { pale, line, count, seed: o.seed + 1 }, one);
  into.add(one, new T.Matrix4().compose(a, q, vec(1, 1, 1)));
};

/** 绳子的颜色 */
export const ROPE = "#ecd0a2";
/** 缠在杆子上的几圈绳 */
export const wraps = (
  into: Solid,
  o: {
    m: T.Matrix4;
    r: number;
    thick: number;
    count: number;
    colour?: string;
    seed: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed);
  for (let k = 0; k < o.count; k++)
    into.add(
      hoop({
        R: o.r,
        r: o.thick / 2,
        colour: o.colour ?? ROPE,
        seed: o.seed + k,
        detail: o.detail,
        tuck: [k === 0, k === o.count - 1],
      }),
      o.m
        .clone()
        .multiply(
          place(
            [0, (k - (o.count - 1) / 2) * o.thick * 0.88, 0],
            r() * 6,
            1,
            r.of(-0.07, 0.07),
            r.of(-0.07, 0.07),
          ),
        ),
    );
};
/** 一根细绳，经过这几点 */
export const cord = (
  into: Solid,
  path: T.Vector3[],
  o: {
    r: number;
    colour?: string;
    detail: Detail;
    seed?: number;
    rows?: number;
    /** 不是绳子，是铁丝、把手、水柱、细树枝：光溜溜的一根 */ plain?: boolean;
  },
) => {
  if (o.plain) {
    const c = ink(o.colour ?? ROPE),
      hex = (k: T.Color) => "#" + k.getHexString();
    limb(
      {
        path,
        radius: () => o.r,
        around: o.detail === 2 ? 3 : 5,
        rows: o.detail === 2 ? Math.min(4, path.length) : (o.rows ?? (path.length > 2 ? path.length * 3 : 1)),
        colours: {
          base: hex(c),
          light: hex(blend(c, ink("#fff4de"), 0.3)),
          shade: hex(blend(c, ink(DEEP), 0.5)),
        },
        stuff: "plaster",
        seed: o.seed ?? 4,
      },
      into,
    );
    return;
  }
  rope({ path, r: o.r, colour: o.colour ?? ROPE, detail: o.detail, seed: o.seed, rows: o.rows }, into);
};
/** 一小盆花：陶盆里一捧叶子，开几朵。搁在梯子上、桌上 */
export const potted = (l: Lump, at: T.Vector3, k: number, bloom: string, seed: number, detail: Detail) => {
  const one = new Solid(),
    look = stoneLook(CLAY, 0.2, 0.003, seed);
  turn(
    {
      steps: [
        { r: 0.04 * k, y: 0 },
        { r: 0.056 * k, y: 0.066 * k },
        { r: 0.066 * k, y: 0.068 * k },
        { r: 0.068 * k, y: 0.094 * k, edge: 0.0028 },
        { r: 0.054 * k, y: 0.095 * k },
        { r: 0.05 * k, y: 0.08 * k, tag: "in", rib: 0 },
      ],
      sides: detail === 2 ? 6 : 9,
      rib: 0,
      thrown: true,
      wobble: 0.01,
      face: look.face,
      edge: look.edge!,
      stuff: "plaster",
      round: 0.4,
      seed,
      detail,
    },
    one,
  );
  l.solid.add(one, place([at.x, at.y, at.z], seed));
  bouquet(
    {
      at: vec(at.x, at.y + 0.108 * k, at.z),
      size: [0.072 * k, 0.066 * k, 0.072 * k],
      leaf: 0.075 * k,
      count: [11, 8, 6][detail],
      blooms: [4, 3, 3][detail],
      bloom,
      seed: seed * 3 + 2,
      detail: detail === 0 ? 1 : detail,
    },
    l,
  );
};
