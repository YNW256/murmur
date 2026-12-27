import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { stoneLook } from "../../engine/kit/stone";
import {
  core,
  domeSprays,
  leaf,
  lightSprays,
  OUTLINES,
  rosette,
  type LeafInk,
} from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import {
  num,
  str,
  when,
  type Asset,
  type Detail,
  type Knob,
  type Piece,
  type Values,
} from "../../engine/things/types";
import { vine } from "../fences/vine";
import { blossom, bouquet, broadLeaves, swordLeaves } from "./greens";
import { along, CLAY, timber } from "./parts";
import { round } from "./round";
import { turn, type Step } from "./turn";

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z),
  hex = (c: T.Color) => "#" + c.getHexString();
/** 种着什么 */
type Plant = "round" | "sword" | "bloom" | "ball" | "tulip" | "cactus" | "ivy";
const PLANTS: [Plant, string][] = [
  ["round", "圆叶"],
  ["sword", "剑叶"],
  ["bloom", "小花"],
  ["ball", "圆球小树"],
  ["tulip", "郁金香"],
  ["cactus", "仙人球"],
  ["ivy", "垂下来的藤"],
];
/** 盆的样子 */
type Form = "taper" | "bowl" | "urn" | "square" | "tall";
const FORMS: [Form, string][] = [
  ["taper", "上宽下窄"],
  ["bowl", "矮胖的碗"],
  ["urn", "圆肚子"],
  ["square", "方盆"],
  ["tall", "直筒"],
];
type Trim = "plain" | "band" | "dip";
const TRIMS: [Trim, string][] = [
  ["plain", "没有"],
  ["band", "一道彩边"],
  ["dip", "半截上釉"],
];
/** 陶土和几种釉：红陶、豆青、奶白、灰蓝、芥末黄、豆沙 */
export const GLAZES = [CLAY.base, "#9cc3b6", "#e9dbc1", "#93a9bd", "#d8b167", "#cb918a"];

/** 盆的外轮廓，从底往上。最后几圈是盆口、往里、土 */
const outline = (
  form: Form,
  R: number,
  H: number,
  v: Values,
): { steps: Step[]; sides: number; rib: number; mouth: number } => {
  const lip = H * (1 - num(v, "lip")),
    foot = R * (1 - num(v, "taper")),
    /* 盆口以里 */
    inner = (top: number): Step[] => [
      { r: top * 0.87, y: H, edge: 0.0035, tag: "in" },
      { r: top * 0.83, y: H * 0.86, edge: 0, rib: 0, tag: "soil" },
      { r: 0, y: H * 0.89 },
    ];
  if (form === "bowl")
    return {
      steps: [
        { r: R * 0.66, y: -0.01 },
        { r: R * 0.7, y: H * 0.05, edge: 0.003 },
        { r: R * 0.62, y: H * 0.1, edge: 0 },
        { r: R * 1.02, y: H * 0.46, edge: 0, tag: "band" },
        { r: R * 1.1, y: H * 0.72, edge: 0 },
        { r: R * 1.14, y: H, edge: 0.0045 },
        ...inner(R * 1.14),
      ],
      sides: 12,
      rib: 0.003,
      mouth: R * 1.14,
    };
  if (form === "urn")
    return {
      steps: [
        { r: R * 0.62, y: -0.01 },
        { r: R * 0.66, y: H * 0.05, edge: 0 },
        { r: R * 1.08, y: H * 0.34, edge: 0, tag: "band" },
        { r: R * 1.14, y: H * 0.56, edge: 0 },
        { r: R * 0.88, y: H * 0.84, edge: 0.003 },
        { r: R * 1.02, y: H * 0.9, edge: 0.003 },
        { r: R * 1.04, y: H, edge: 0.0045 },
        ...inner(R * 1.04),
      ],
      sides: 12,
      rib: 0.003,
      mouth: R * 1.04,
    };
  if (form === "square")
    return {
      steps: [
        { r: R * 1.0, y: -0.01 },
        { r: R * 1.02, y: 0, edge: 0 },
        { r: R * 1.09, y: H * 0.36, edge: 0, tag: "band" },
        { r: R * 1.16, y: H * 0.62, edge: 0 },
        { r: R * 1.22, y: H * 0.8, edge: 0 },
        { r: R * 1.34, y: H * 0.81, edge: 0.004 },
        { r: R * 1.36, y: H, edge: 0.005 },
        ...inner(R * 1.34),
      ],
      sides: 4,
      rib: 0.007,
      mouth: R * 1.02,
    };
  if (form === "tall")
    return {
      steps: [
        { r: R * 0.84, y: -0.01 },
        { r: R * 0.86, y: 0, edge: 0 },
        { r: R * 0.9, y: H * 0.42, edge: 0, tag: "band" },
        { r: R * 0.94, y: H * 0.64, edge: 0 },
        { r: R * 0.98, y: H, edge: 0.0045 },
        ...inner(R * 0.98),
      ],
      sides: 11,
      rib: 0.003,
      mouth: R * 0.98,
    };
  return {
    steps: [
      { r: foot, y: -0.01 },
      { r: foot, y: 0, edge: 0 },
      { r: foot + (R * 0.94 - foot) * 0.5, y: lip * 0.5, edge: 0, tag: "band" },
      { r: R * 0.92, y: lip, edge: 0 },
      { r: R * 1.06, y: lip + H * 0.02, edge: 0.003 },
      { r: R * 1.1, y: H, edge: 0.0045 },
      { r: R * 0.92, y: H, edge: 0.0035, tag: "in" },
      { r: R * 0.88, y: H * 0.84, edge: 0, rib: 0, tag: "soil" },
      { r: 0, y: H * 0.88 },
    ],
    sides: 11,
    rib: 0.003,
    mouth: R,
  };
};
/** 釉色往亮里、往暗里：陶土往暖里走，青的蓝的往白里亮，不然会发灰 */
const glazeLook = (clay: T.Color, H: number, seed: number) => {
  const { h, s } = clay.getHSL({ h: 0, s: 0, l: 0 }),
    cool = h > 0.15 && h < 0.92 && s > 0.02;
  return stoneLook(
    {
      base: hex(clay),
      light: hex(blend(clay, ink(cool ? "#f4fbf2" : "#ffd9b0"), 0.35)),
      shade: hex(blend(clay, ink(cool ? "#4f5674" : "#7d4a4c"), 0.34)),
      edge: hex(blend(clay, ink(cool ? "#fafdf4" : "#ffe6cc"), 0.4)),
    },
    H,
    0.003,
    seed,
  );
};

/** 圆球小树：细细一根干，顶上剪成一个球 */
const topiary = (
  l: Lump,
  o: { at: T.Vector3; tall: number; R: number; ink: LeafInk; seed: number; detail: Detail; bloom?: string },
) => {
  const mid = o.at.clone().add(vec(0, o.tall, 0)),
    { detail, R } = o;
  limb(
    {
      path: [o.at.clone().add(vec(0, -0.02, 0)), o.at.clone().add(vec(R * 0.05, o.tall * 0.5, 0)), mid],
      radius: (t) => R * (0.13 - 0.03 * t),
      around: detail === 2 ? 4 : 6,
      rows: detail === 2 ? 1 : 4,
      seed: o.seed,
    },
    l.solid,
  );
  const list = domeSprays({
    at: mid,
    radius: R,
    squash: 0.96,
    count: [34, 26, 14][detail],
    from: -0.86,
    size: R * 0.62,
    seed: o.seed,
    loose: 0.6,
    lift: 0.1,
  });
  lightSprays(list, { strength: 0.6, reach: 1.2 });
  core(l.leafy, mid, [R * 0.9, R * 0.88, R * 0.9], o.ink.deep, o.seed, 0.25);
  for (const s of list)
    rosette(l.leafy, s, {
      shape: {
        outline: OUTLINES.spoon,
        length: 1,
        half: 0.42,
        rise: -0.1,
        curl: 0.12,
        sweep: 0,
        rows: [4, 3, 2][detail],
      },
      leaves: detail === 2 ? 4 : 5,
      open: 0.84,
      ink: o.ink,
      puff: s.dir,
      sway: 0.35,
    });
  if (o.bloom)
    list
      .filter((s, i) => i % 5 === 1 && s.dir.z > -0.4)
      .slice(0, 6)
      .forEach((s, i) =>
        blossom(
          {
            at: s.at.clone().addScaledVector(s.dir, R * 0.2),
            dir: s.dir,
            size: R * 0.36,
            colour: o.bloom!,
            seed: o.seed + i,
            detail: detail === 0 ? 1 : detail,
          },
          l,
        ),
      );
};
/** 几枝郁金香：杯子一样的花，两三片长叶抱着茎 */
const tulips = (
  l: Lump,
  o: {
    at: T.Vector3;
    size: number;
    count: number;
    bloom: string;
    ink: LeafInk;
    seed: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed),
    { detail, size } = o,
    base = ink(o.bloom);
  swordLeaves(
    { at: o.at, size: size * 0.82, count: detail === 2 ? 4 : 7, ink: o.ink, seed: o.seed, detail },
    l,
  );
  for (let k = 0; k < o.count; k++) {
    const a = k * 2.4 + r() * 0.5,
      lean = k ? r.of(0.16, 0.3) : 0.05,
      high = size * (k ? r.of(0.78, 0.98) : 1.12),
      tip = o.at.clone().add(vec(Math.cos(a) * lean * size, high, Math.sin(a) * lean * size)),
      dir = vec(Math.cos(a) * lean * 0.9, 1, Math.sin(a) * lean * 0.9).normalize(),
      c = base.clone().multiplyScalar(r.of(0.94, 1.06)),
      low = blend(c, ink("#f3dfa0"), 0.45),
      light = blend(c, ink("#fff3e2"), 0.4),
      R = size * 0.13,
      T0 = size * 0.27,
      one = new Solid();
    limb(
      {
        path: [
          o.at.clone(),
          o.at
            .clone()
            .lerp(tip, 0.55)
            .add(vec(0, size * 0.04, 0)),
          tip,
        ],
        radius: () => size * 0.017,
        around: detail === 2 ? 3 : 5,
        rows: detail === 2 ? 2 : 5,
        colours: { base: o.ink.main, light: o.ink.light, shade: o.ink.deep },
        stuff: "plaster",
      },
      l.solid,
    );
    round(
      {
        line: (t) =>
          t < 0.8
            ? [
                R * Math.sin(Math.PI * (0.02 + 0.76 * (t / 0.8) ** 0.9)) ** 0.7 * (1 - 0.12 * (t / 0.8)),
                T0 * (t / 0.8),
              ]
            : [Math.max(0, R * 0.62 * (1 - (t - 0.8) / 0.2)), T0 * (0.98 - 0.35 * ((t - 0.8) / 0.2))],
        around: [12, 9, 6][detail],
        rows: [8, 5, 4][detail],
        /* 三片瓣：瓣尖高、瓣缝低 */
        fat: (b, t) => 1 + 0.07 * Math.cos(b * 3) * (1 - t),
        bend: (p) => {
          const e = smooth(T0 * 0.55, T0, p.y);
          p.y += e * R * 0.42 * Math.cos(Math.atan2(p.x, p.z) * 3);
        },
        ink: (n, p, t) =>
          t > 0.82
            ? blend(c, ink("#8a3f56"), 0.35)
            : blend(
                blend(low, c, smooth(0, T0 * 0.4, p.y)),
                light,
                smooth(T0 * 0.5, T0, p.y) * 0.5 + smooth(0.3, 1, n.y) * 0.2,
              ),
        seed: o.seed + k,
      },
      one,
    );
    l.solid.add(
      one,
      new T.Matrix4().compose(
        tip.clone().addScaledVector(dir, -size * 0.02),
        new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir),
        vec(1, 1, 1),
      ),
    );
  }
};
/** 仙人球：一道道棱，顶上开一朵小花，旁边可能再抱一只小的 */
const prickly = (
  l: Lump,
  o: { at: T.Vector3; R: number; bloom: string; seed: number; detail: Detail; pup: boolean },
) => {
  const ball = (at: T.Vector3, R: number, tall: number, seed: number, flower: boolean) => {
    const { detail } = o,
      ribs = R > o.R * 0.7 ? 10 : 8,
      main = ink("#7fae6c"),
      deep = ink("#4f8460"),
      light = ink("#b9d58a"),
      one = new Solid(),
      ridge = (a: number) => Math.abs(Math.cos((a * ribs) / 2));
    round(
      {
        line: (t) => {
          const a = Math.PI * (1 - 0.86 * t - 0.14);
          return [t >= 1 ? 0 : R * Math.sin(a) ** 0.8, R * tall * (Math.cos(a) + 0.72)];
        },
        around: [ribs * 2, ribs * 2, ribs][detail],
        rows: [8, 5, 3][detail],
        fat: (a) => (detail === 2 ? 1 : 0.86 + 0.18 * ridge(a)),
        ink: (n, p) => {
          const k = detail === 2 ? 0.6 : ridge(Math.atan2(p.x, p.z));
          return blend(
            blend(deep, main, 0.25 + 0.75 * k),
            light,
            k * 0.45 * smooth(-0.2, 1, n.y) + smooth(0.5, 1, n.y) * 0.2,
          );
        },
        seed,
      },
      one,
    );
    /* 棱上一颗颗的小刺座 */
    if (!detail)
      for (let k = 0; k < ribs; k++)
        for (const e of [0.25, 0.75, 1.15]) {
          const a = (k / ribs) * 6.2832,
            q = R * 1.045 * Math.cos(e) ** 0.8,
            y = R * tall * (Math.sin(e) + 0.72),
            s = R * 0.05,
            n = vec(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)),
            u = vec(Math.cos(a), 0, -Math.sin(a)),
            w = n.clone().cross(u),
            m = vec(Math.sin(a) * q, y, Math.cos(a) * q).addScaledVector(n, R * 0.012),
            ids = [
              [1, 0],
              [0, -1],
              [-1, 0],
              [0, 1],
            ].map(([i, j]) => {
              const p = m
                .clone()
                .addScaledVector(u, i * s)
                .addScaledVector(w, j * s);
              return one.put(
                { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: ink("#fdf3d6"), skin: [0, 0] },
                "plaster",
              );
            });
          one.quad(ids[0], ids[1], ids[2], ids[3]);
          one.quad(ids[3], ids[2], ids[1], ids[0]);
        }
    l.solid.add(one, new T.Matrix4().makeTranslation(at));
    if (flower)
      for (let k = 0; k < 2; k++)
        leafRing(
          l,
          at.clone().add(vec(0, R * tall * 1.7, 0)),
          R * (k ? 0.42 : 0.62),
          o.bloom,
          k * 0.4 + seed,
          k ? 0.8 : 0.35,
          detail,
        );
  };
  ball(o.at, o.R, 1.12, o.seed, true);
  if (o.pup)
    ball(
      o.at.clone().add(vec(o.R * 0.92, -o.R * 0.06, o.R * 0.42)),
      o.R * 0.52,
      1,
      o.seed + 1,
      o.seed % 2 > 0,
    );
};
/** 一圈尖尖的小花瓣 */
const leafRing = (
  l: Lump,
  at: T.Vector3,
  size: number,
  colour: string,
  turnBy: number,
  up: number,
  detail: Detail,
) => {
  const c = ink(colour),
    light = blend(c, ink("#fff3e6"), 0.5);
  for (let k = 0; k < 7; k++)
    leaf(
      l.leafy,
      {
        outline: OUTLINES.oval,
        length: 1,
        half: 0.24,
        rise: 0.1,
        curl: 0.1,
        sweep: 0,
        rows: detail === 0 ? 3 : 2,
      },
      { root: blend(c, ink("#c9607a"), 0.2), tip: light },
      place([at.x, at.y, at.z], turnBy + (k / 7) * 6.2832, size, 0, up),
      { hub: at, puff: vec(0, 1, 0), own: 0.25, sway: 0.1, bloom: true },
    );
};

/** 一只盆连同里面的植物，站在原点。R 是盆口半径，H 是盆高 */
export const potted = (
  v: Values,
  o: {
    plant: Plant;
    form?: Form;
    trim?: Trim;
    R: number;
    H: number;
    seed: number;
    detail: Detail;
    glaze?: string;
    band?: string;
  },
  l: Lump,
) => {
  const { R, H, detail } = o,
    r = dice(o.seed * 7 + 3),
    plain = detail === 2,
    clay = ink(o.glaze ?? str(v, "clay")),
    look = glazeLook(clay, H, o.seed),
    other = glazeLook(ink(o.trim === "dip" ? "#d3a27e" : (o.band ?? "#fbeed8")), H, o.seed),
    shape = outline(o.form ?? "taper", R, H, v),
    trim = o.trim ?? "plain",
    /* 彩边和半截釉从哪条线分开：正好在轮廓的拐点上，分界是齐的 */
    split = shape.steps[shape.steps.findIndex((s) => s.tag === "band")].y,
    upper = shape.steps[shape.steps.findIndex((s) => s.tag === "band") + 1].y,
    own = (p: T.Vector3, tag: string) =>
      (trim === "band" && tag === "band") || (trim === "dip" && p.y < split) ? other : look;
  turn(
    {
      steps: shape.steps,
      sides: plain && shape.sides > 4 ? 8 : shape.sides,
      rib: shape.sides > 6 ? 0 : shape.rib,
      thrown: shape.sides > 6,
      wobble: 0.018,
      face: (n, p, luck, tag) =>
        tag === "soil"
          ? ink("#8a6552").multiplyScalar(0.92 + luck * 0.14)
          : tag === "in"
            ? look.face(n, p, luck).multiplyScalar(0.8)
            : own(p, tag).face(n, p, luck),
      edge: (n, p, luck) =>
        trim === "dip" && p.y < split - 0.002
          ? other.edge!(n, p, luck)
          : trim === "band" && p.y > split + 0.002 && p.y < upper - 0.002
            ? other.edge!(n, p, luck)
            : look.edge!(n, p, luck),
      open: (p, tag) => (tag === "soil" || tag === "in" ? 0.6 : (look.open?.(p) ?? 1)),
      stuff: "plaster",
      round: shape.sides === 4 ? 0.12 : 0.42,
      seed: o.seed + 1,
      detail,
    },
    l.solid,
  );
  const at = vec(0, H * 0.86, 0),
    leafInk: LeafInk = { deep: str(v, "deep"), main: str(v, "main"), light: str(v, "light") },
    big = num(v, "leaf"),
    tall = num(v, "grow"),
    M = shape.mouth,
    bloom = str(v, "bloom");
  if (o.plant === "round")
    broadLeaves(
      {
        at,
        size: R * 1.42 * tall,
        count: Math.round(num(v, "leaves") * (plain ? 0.8 : 1)),
        leaf: R * 1.24 * big,
        ink: leafInk,
        seed: o.seed,
        detail,
      },
      l,
    );
  else if (o.plant === "sword")
    swordLeaves(
      {
        at,
        size: R * 2.5 * tall,
        count: plain ? 6 : 10,
        ink: { ...leafInk, deep: hex(blend(ink(leafInk.deep), ink("#3d8574"), 0.4)) },
        seed: o.seed,
        detail,
      },
      l,
    );
  else if (o.plant === "ball")
    topiary(l, {
      at,
      tall: R * 1.9 * tall,
      R: R * 1.02 * (0.7 + 0.3 * big),
      ink: leafInk,
      seed: o.seed,
      detail,
      bloom: o.seed % 2 ? bloom : undefined,
    });
  else if (o.plant === "tulip")
    tulips(l, { at, size: R * 2.3 * tall, count: plain ? 3 : 5, bloom, ink: leafInk, seed: o.seed, detail });
  else if (o.plant === "cactus")
    prickly(l, {
      at: at.clone().setY(H * 0.87),
      R: M * 0.62 * (0.8 + 0.2 * tall),
      bloom,
      seed: o.seed,
      detail,
      pup: M > 0.1,
    });
  else {
    bouquet(
      {
        at: at.clone().setY(H * 0.95),
        size: [M * 1.05, M * (o.plant === "ivy" ? 0.6 : 0.95) * tall, M * 1.05],
        leaf: M * 0.62 * big,
        count: plain ? 12 : 20,
        blooms: o.plant === "ivy" ? 3 : 7,
        bloom,
        seed: o.seed + Math.floor(r() * 90),
        detail,
        ink: leafInk,
      },
      l,
    );
    if (o.plant === "ivy")
      /* 从盆口翻出来，顺着盆身往下垂几绺 */
      for (let k = 0; k < (plain ? 3 : 5); k++) {
        const a = k * 1.32 + r.of(-0.2, 0.2) + 0.1,
          long = H * r.of(0.5, 0.86),
          out = vec(Math.sin(a), 0, Math.cos(a)),
          grips = Array.from({ length: 6 }, (_, i) => {
            const t = i / 5;
            return t < 0.25
              ? {
                  p: out
                    .clone()
                    .multiplyScalar(M * (0.86 + 0.8 * t))
                    .setY(H + 0.012 * Math.sin(t * 12)),
                  n: vec(out.x * 0.4, 1, out.z * 0.4).normalize(),
                }
              : {
                  p: out
                    .clone()
                    .multiplyScalar(M * 1.1 + 0.012)
                    .setY(H - (long * (t - 0.25)) / 0.75),
                  n: out.clone(),
                };
          });
        vine(
          l,
          { grips, hang: true, dense: 0.95, shoots: 0, thick: 0.006, seed: o.seed * 3 + k, detail },
          {
            leaf: 0.058 * big,
            ink: leafInk,
            bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
            bloom: 0,
            petal: bloom,
          },
        );
      }
  }
};
const shared: Knob[] = [
  {
    t: "num",
    key: "lip",
    name: "盆口的边多宽",
    min: 0.08,
    max: 0.5,
    step: 0.01,
    at: 0.27,
    d: 2,
    roam: [0.18, 0.36],
  },
  {
    t: "num",
    key: "taper",
    name: "往下收多少",
    min: 0,
    max: 0.6,
    step: 0.01,
    at: 0.3,
    d: 2,
    roam: [0.16, 0.4],
  },
  {
    t: "num",
    key: "grow",
    name: "植物多高",
    min: 0.5,
    max: 1.8,
    step: 0.05,
    at: 1,
    u: "倍",
    d: 2,
    roam: [0.85, 1.25],
  },
  {
    t: "num",
    key: "leaf",
    name: "叶子多大",
    min: 0.5,
    max: 1.6,
    step: 0.05,
    at: 1,
    u: "倍",
    d: 2,
    roam: [0.85, 1.15],
  },
  { t: "num", key: "leaves", name: "几片圆叶", min: 4, max: 22, step: 1, at: 14, d: 0, roam: [9, 15] },
];
/** 几套叶色：黄绿、青绿、灰绿、嫩黄 */
const LEAVES: [light: string, main: string, deep: string][] = [
  ["#bcdc72", "#84ba54", "#478f58"],
  ["#bcdc72", "#84ba54", "#478f58"],
  ["#a5d08c", "#66aa72", "#397f66"],
  ["#c3d6a0", "#8cb07c", "#5b8a6c"],
  ["#dbe07c", "#a9c155", "#6c9550"],
];
const colours = (clays: string[]): Knob[] => [
  { t: "col", key: "clay", name: "陶土", at: CLAY.base, roam: clays },
  {
    t: "col",
    key: "light",
    name: "上面的叶子",
    at: LEAVES[0][0],
    roam: LEAVES.map((c) => c[0]),
    tie: "leaf",
  },
  { t: "col", key: "main", name: "叶子", at: LEAVES[0][1], roam: LEAVES.map((c) => c[1]), tie: "leaf" },
  { t: "col", key: "deep", name: "底下的叶子", at: LEAVES[0][2], roam: LEAVES.map((c) => c[2]), tie: "leaf" },
];
const BLOOMS = ["#f0a7b4", "#f3cf7a", "#ec8a72", "#c9a7dc", "#fff1e0"];
const LOOKS = 4;

/** 花盆：一只盆，种着一样东西。盆有五种样子，种的有七种 */
export const pot: Asset = {
  id: "pot",
  name: "花盆",
  group: "prop",
  place: "point",
  span: 0.3,
  deal: 4,
  staging: {
    as: ["near", "pair", "far"],
    mood: ["village", "garden", "town", "festival", "coast", "east"],
    wide: 0.2,
    most: 4,
  },
  knobs: [
    {
      t: "num",
      key: "fat",
      name: "盆多粗",
      min: 0.08,
      max: 0.3,
      step: 0.01,
      at: 0.135,
      u: "米",
      d: 2,
      roam: [0.11, 0.165],
    },
    {
      t: "num",
      key: "tall",
      name: "盆多高",
      min: 0.1,
      max: 0.45,
      step: 0.01,
      at: 0.22,
      u: "米",
      d: 2,
      roam: [0.16, 0.3],
    },
    {
      t: "sel",
      key: "form",
      name: "盆的样子",
      at: "taper",
      options: FORMS,
      roam: ["taper", "bowl", "urn", "square", "tall"],
    },
    {
      t: "sel",
      key: "trim",
      name: "盆上的花边",
      at: "plain",
      options: TRIMS,
      roam: ["plain", "band", "dip"],
    },
    ...shared,
    {
      t: "sel",
      key: "plant",
      name: "种着什么",
      at: "round",
      options: PLANTS,
      roam: PLANTS.map((p) => p[0]),
    },
    ...colours(GLAZES),
    when("plant", ["bloom", "ball", "tulip", "cactus", "ivy"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: BLOOMS[0],
      roam: BLOOMS,
    }),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `pot|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump();
        potted(
          v,
          {
            plant: str(v, "plant") as Plant,
            form: str(v, "form") as Form,
            trim: str(v, "trim") as Trim,
            band: bandOf(str(v, "clay")),
            R: num(v, "fat"),
            H: num(v, "tall") * (str(v, "form") === "bowl" ? 0.78 : str(v, "form") === "tall" ? 1.18 : 1),
            seed: i * 5 + 2,
            detail,
          },
          l,
        );
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 67 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.3,
      R = num(v, "fat") * s;
    return {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place(
            [x, 0, z],
            site.yaw + (str(v, "form") === "square" ? (r() - 0.5) * 0.4 : r() * 6.28),
            s,
            r.of(-0.02, 0.02),
            r.of(-0.02, 0.02),
          ),
          tint: r.of(0.96, 1.05),
        },
      ],
      feet: [{ x, z, rx: R * 0.8, rz: R * 0.8, lush: 0, bare: 0.08 * s, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: R * 1.08, top: num(v, "tall") * s }],
    };
  },
};
/** 彩边配什么颜色：深盆配奶白，浅盆配红陶 */
const bandOf = (clay: string) =>
  clay === "#e9dbc1" ? "#c98a6c" : clay === CLAY.base ? "#f3dfc0" : "#fbf0da";

/** 三只花盆：高的、胖的、矮的，各种一样 */
type One = {
  plant: Plant;
  form: Form;
  trim: Trim;
  R: number;
  H: number;
  at: [number, number];
  clay: "clay" | "glaze" | "second";
};
const TRIOS: Record<string, One[]> = {
  classic: [
    { plant: "sword", form: "taper", trim: "plain", R: 0.115, H: 0.27, at: [-0.1, -0.13], clay: "clay" },
    { plant: "round", form: "taper", trim: "plain", R: 0.14, H: 0.2, at: [0.18, -0.02], clay: "clay" },
    { plant: "bloom", form: "taper", trim: "plain", R: 0.11, H: 0.14, at: [-0.08, 0.17], clay: "glaze" },
  ],
  topiary: [
    { plant: "ball", form: "square", trim: "plain", R: 0.115, H: 0.22, at: [-0.11, -0.13], clay: "second" },
    { plant: "ivy", form: "tall", trim: "dip", R: 0.12, H: 0.26, at: [0.18, -0.03], clay: "glaze" },
    { plant: "tulip", form: "bowl", trim: "plain", R: 0.105, H: 0.13, at: [-0.06, 0.18], clay: "clay" },
  ],
  desert: [
    { plant: "cactus", form: "urn", trim: "band", R: 0.13, H: 0.21, at: [-0.12, -0.1], clay: "clay" },
    { plant: "cactus", form: "bowl", trim: "plain", R: 0.12, H: 0.12, at: [0.16, 0.04], clay: "glaze" },
    { plant: "sword", form: "tall", trim: "plain", R: 0.095, H: 0.17, at: [-0.05, 0.18], clay: "second" },
  ],
  bulbs: [
    { plant: "tulip", form: "taper", trim: "band", R: 0.125, H: 0.24, at: [-0.11, -0.12], clay: "clay" },
    { plant: "bloom", form: "urn", trim: "plain", R: 0.13, H: 0.19, at: [0.18, -0.01], clay: "glaze" },
    { plant: "ball", form: "bowl", trim: "plain", R: 0.095, H: 0.12, at: [-0.06, 0.18], clay: "second" },
  ],
  green: [
    { plant: "round", form: "urn", trim: "plain", R: 0.13, H: 0.27, at: [-0.11, -0.12], clay: "glaze" },
    { plant: "ivy", form: "bowl", trim: "band", R: 0.13, H: 0.17, at: [0.18, 0.0], clay: "clay" },
    { plant: "cactus", form: "square", trim: "plain", R: 0.085, H: 0.11, at: [-0.05, 0.18], clay: "second" },
  ],
};
/** 垫在一只盆底下的小木箱多高 */
const LIFT = 0.115;
export const pots: Asset = {
  id: "pots",
  name: "三只花盆",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 2,
  staging: {
    as: ["near", "pair", "far"],
    mood: ["village", "garden", "town", "festival", "coast"],
    wide: 0.35,
    most: 2,
  },
  knobs: [
    {
      t: "num",
      key: "apart",
      name: "隔多开",
      min: 0.9,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [1, 1.2],
    },
    {
      t: "sel",
      key: "set",
      name: "哪三样",
      at: "classic",
      options: [
        ["classic", "剑叶、圆叶、小花"],
        ["topiary", "小树、垂藤、郁金香"],
        ["desert", "仙人球"],
        ["bulbs", "郁金香、小花、小树"],
        ["green", "圆叶、垂藤、仙人球"],
      ],
      roam: ["classic", "topiary", "desert", "bulbs", "green"],
    },
    {
      t: "sel",
      key: "stage",
      name: "高低错开",
      at: "ground",
      options: [
        ["ground", "都在地上"],
        ["box", "一只垫着小木箱"],
      ],
      roam: ["ground", "box"],
    },
    ...(shared.map((k) => (k.key === "leaves" ? { ...k, roam: [8, 13] as [number, number] } : k)) as Knob[]),
    ...colours([CLAY.base, CLAY.base, "#d8b167", "#cb918a"]),
    {
      t: "col",
      key: "glaze",
      name: "小盆的釉",
      at: "#9cc3b6",
      roam: ["#9cc3b6", "#e9dbc1", "#93a9bd", "#d8b167"],
    },
    when("set", ["topiary", "desert", "bulbs", "green"], {
      t: "col",
      key: "second",
      name: "另一只的釉",
      at: "#e9dbc1",
      roam: ["#e9dbc1", "#93a9bd", "#cb918a", "#9cc3b6"],
    }),
    { t: "col", key: "bloom", name: "花", at: BLOOMS[0], roam: BLOOMS },
  ],
  /* 三样各两种长相，最后是小木箱 */
  pieces: (v): Piece[] => [
    ...Array.from({ length: 6 }, (_, i) => ({
      key: `pots|${i}|${JSON.stringify({ ...v, apart: 0, stage: 0 })}`,
      make(detail: Detail) {
        const l = lump(),
          one = TRIOS[str(v, "set")][i % 3],
          glaze = str(v, one.clay);
        potted(v, { ...one, seed: i * 11 + 4, detail, glaze, band: bandOf(glaze) }, l);
        return l;
      },
    })),
    {
      key: "pots-box",
      make(detail: Detail) {
        const l = lump(),
          W = 0.13;
        let n = 60;
        const bar = (
          w: number,
          d: number,
          a: [number, number, number],
          b: [number, number, number],
          f: [number, number, number],
        ) =>
          timber(
            { size: [w, vec(...a).distanceTo(vec(...b)), d], seed: ++n, bevel: 0.004, detail },
            along(a, b, f),
            l.solid,
          );
        for (let k = 0; k < 3; k++)
          bar(
            (W * 2) / 3 - 0.004,
            0.018,
            [-W, LIFT - 0.009, (k - 1) * ((W * 2) / 3)],
            [W, LIFT - 0.009, (k - 1) * ((W * 2) / 3)],
            [0, 1, 0],
          );
        for (const s of [1, -1]) {
          for (const y of [0.022, LIFT - 0.044]) {
            bar(0.04, 0.016, [-W + 0.004, y, s * (W - 0.01)], [W - 0.004, y, s * (W - 0.01)], [0, 0, s]);
            bar(0.04, 0.016, [s * (W - 0.01), y, -W + 0.02], [s * (W - 0.01), y, W - 0.02], [s, 0, 0]);
          }
          for (const e of [1, -1])
            bar(
              0.03,
              0.03,
              [e * (W - 0.03), -0.03, s * (W - 0.03)],
              [e * (W - 0.03), LIFT - 0.02, s * (W - 0.03)],
              [0, 0, 1],
            );
        }
        return l;
      },
    },
  ],
  lay(site, v) {
    const r = dice(site.seed * 73 + 1),
      [x, z] = site.points[0],
      s = site.r / 0.45,
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw),
      flip = site.seed % 2 ? 1 : -1,
      raised = str(v, "stage") === "box",
      each = TRIOS[str(v, "set")].map((t, k) => {
        const [a, b] = t.at.map((q) => q * s * num(v, "apart")),
          q = a * flip;
        return {
          ...t,
          k,
          x: x + c * q + n * b,
          z: z - n * q + c * b,
          R: t.R * s,
          up: raised && !k ? LIFT * s : 0,
          size: s * r.of(0.94, 1.08),
        };
      });
    return {
      puts: [
        ...(raised
          ? [
              {
                piece: 6,
                m: place([each[0].x, 0, each[0].z], site.yaw + r.of(-0.25, 0.25), s),
                tint: r.of(0.94, 1.05),
              },
            ]
          : []),
        ...each.map((e) => ({
          piece: e.k + 3 * (site.seed % 2),
          m: place(
            [e.x, e.up, e.z],
            e.form === "square" ? site.yaw + r.of(-0.3, 0.3) : r() * 6.28,
            e.size,
            r.of(-0.02, 0.02),
            r.of(-0.02, 0.02),
          ),
          tint: r.of(0.94, 1.06),
          ...(e.up ? { part: true } : {}),
        })),
      ],
      feet: each.map((e) => ({
        x: e.x,
        z: e.z,
        rx: e.up ? 0.125 * s : e.R * 0.85,
        rz: e.up ? 0.125 * s : e.R * 0.85,
        lush: 0,
        bare: 0.09 * s,
        dark: 0.5,
      })),
      blocks: each.map((e) => ({ t: "post" as const, x: e.x, z: e.z, r: e.R * 1.08, top: e.H * s + e.up })),
    };
  },
};

export default [rooted(pot, { tall: 0.83 }), rooted(pots, { tall: 0.83 })];
