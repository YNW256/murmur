import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { stoneLook } from "../../engine/kit/stone";
import { num, str, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { LOOKS, looks, stand, vec, wraps } from "../scenes/common";
import { bouquet, swordLeaves, FRESH } from "./greens";
import { dial, hue, metres, pick } from "./dials";
import { mossy, toadstools } from "./extras";
import { along, CLAY, paintOf, timber } from "./parts";
import { rooted } from "./rooted";
import { turn, type Step } from "./turn";

/** 罐子的样子：半径、高都按 1 算。band 那一段换花边的颜色 */
type Form = "urn" | "tall" | "squat" | "bottle" | "amphora";
const FORMS: Record<Form, { line: [r: number, y: number, tag?: string][]; mouth: number }> = {
  /** 圆肚子小口 */ urn: {
    line: [
      [0.56, 0],
      [0.62, 0.04],
      [0.98, 0.34, "band"],
      [1.02, 0.5],
      [0.86, 0.72],
      [0.56, 0.86],
      [0.52, 0.92],
      [0.66, 0.97],
      [0.66, 1],
    ],
    mouth: 0.54,
  },
  /** 高高的直筒 */ tall: {
    line: [
      [0.62, 0],
      [0.66, 0.03],
      [0.78, 0.34, "band"],
      [0.8, 0.52],
      [0.78, 0.76],
      [0.62, 0.88],
      [0.6, 0.92],
      [0.7, 0.96],
      [0.7, 1],
    ],
    mouth: 0.58,
  },
  /** 矮胖大口 */ squat: {
    line: [
      [0.66, 0],
      [0.72, 0.05],
      [1.06, 0.36, "band"],
      [1.1, 0.58],
      [0.98, 0.8],
      [0.86, 0.88],
      [0.98, 0.94],
      [0.98, 1],
    ],
    mouth: 0.84,
  },
  /** 长脖子 */ bottle: {
    line: [
      [0.52, 0],
      [0.58, 0.03],
      [0.88, 0.24, "band"],
      [0.92, 0.38],
      [0.7, 0.56],
      [0.32, 0.7],
      [0.27, 0.88],
      [0.4, 0.97],
      [0.4, 1],
    ],
    mouth: 0.28,
  },
  /** 双耳尖底，底下垫个座 */ amphora: {
    line: [
      [0.44, 0],
      [0.48, 0.05],
      [0.34, 0.09],
      [0.78, 0.36, "band"],
      [0.9, 0.58],
      [0.72, 0.76],
      [0.36, 0.86],
      [0.34, 0.94],
      [0.5, 0.975],
      [0.5, 1],
    ],
    mouth: 0.36,
  },
};
type Jar = {
  form: Form;
  R: number;
  H: number;
  clay: string;
  band: string;
  trim: "plain" | "band" | "dip";
  seed: number;
  detail: Detail;
};
/** 一只陶罐，站在原点 */
export const jar = (into: Solid, o: Jar) => {
  const { R, H, detail } = o,
    plain = detail === 2,
    f = FORMS[o.form],
    lookOf = (base: string) => {
      const c = ink(base),
        { h, s } = c.getHSL({ h: 0, s: 0, l: 0 }),
        cool = h > 0.15 && h < 0.92 && s > 0.02,
        hex = (q: T.Color) => "#" + q.getHexString();
      return stoneLook(
        {
          base,
          light: hex(blend(c, ink(cool ? "#f4fbf2" : "#ffd9b0"), 0.35)),
          shade: hex(blend(c, ink(cool ? "#4f5674" : "#7d4a4c"), 0.34)),
          edge: hex(blend(c, ink(cool ? "#fafdf4" : "#ffe6cc"), 0.4)),
        },
        H,
        0.003,
        o.seed,
      );
    },
    main = lookOf(o.clay),
    other = lookOf(o.trim === "dip" ? "#d3a27e" : o.band),
    at = f.line.findIndex((p) => p[2] === "band"),
    split = f.line[at][1] * H,
    steps: Step[] = f.line.map(([r, y, tag], k) => ({
      r: r * R,
      y: k ? y * H : -0.01,
      /* 只有口沿和底边磨得亮 */ edge: k === 1 || k > f.line.length - 3 ? 0.003 : 0,
      tag,
    }));
  turn(
    {
      steps: [
        ...steps,
        { r: f.mouth * R, y: H, edge: 0.003, tag: "in" },
        { r: f.mouth * R * 0.94, y: H * 0.86, edge: 0, rib: 0, tag: "in" },
        { r: 0, y: H * 0.86 },
      ],
      sides: plain ? 8 : 12,
      rib: 0,
      thrown: true,
      wobble: 0.01,
      face: (n, p, luck, tag) =>
        tag === "in"
          ? blend(main.face(n, p, luck), ink("#5b4650"), 0.6)
          : (o.trim === "band" && tag === "band") || (o.trim === "dip" && p.y < split)
            ? other.face(n, p, luck)
            : main.face(n, p, luck),
      edge: (n, p, luck) => (o.trim === "dip" && p.y < split - 0.002 ? other : main).edge!(n, p, luck),
      open: (p, tag) => (tag === "in" ? 0.5 : (main.open?.(p) ?? 1)),
      stuff: "plaster",
      round: 0.45,
      seed: o.seed,
      detail,
    },
    into,
  );
  if (o.form === "amphora" || o.form === "bottle") {
    if (plain) return;
    const c = paintOf(o.clay),
      amp = o.form === "amphora";
    for (const s of amp ? [1, -1] : [1])
      limb(
        {
          path: amp
            ? [
                vec(s * R * 0.36, H * 0.92, 0),
                vec(s * R * 0.86, H * 0.94, 0),
                vec(s * R * 0.98, H * 0.78, 0),
                vec(s * R * 0.76, H * 0.66, 0),
              ]
            : [
                vec(s * R * 0.3, H * 0.86, 0),
                vec(s * R * 0.76, H * 0.88, 0),
                vec(s * R * 0.9, H * 0.64, 0),
                vec(s * R * 0.76, H * 0.5, 0),
              ],
          radius: (t) => R * (0.085 - 0.02 * Math.sin(Math.PI * t)),
          around: detail ? 5 : 7,
          rows: detail ? 5 : 10,
          colours: c,
          stuff: "plaster",
        },
        into,
      );
  }
};
/** 封口的布：一块圆布蒙着，脖子上扎一道绳 */
const bonnet = (
  into: Solid,
  form: Form,
  R: number,
  H: number,
  cloth: string,
  seed: number,
  detail: Detail,
) => {
  const c = ink(cloth),
    light = blend(c, ink("#fff6e6"), 0.45),
    deep = blend(c, ink("#7a4e5a"), 0.35),
    w = FORMS[form].line.at(-1)![0] * R * 1.04,
    n = detail === 2 ? 9 : 24,
    rows: [number, number, number][] = [
      [0, H + w * 0.1, 0],
      [w * 0.8, H + w * 0.07, 0],
      [w * 1.02, H - w * 0.02, 0.1],
      [w * 0.98, H - w * 0.22, 0.25],
      [w * 1.3, H - w * 0.55, 1],
    ];
  let last: number[] = [];
  rows.forEach(([r, y, loose], k) => {
    const row = Array.from({ length: n + 1 }, (_, j) => {
      const a = (j / n) * Math.PI * 2,
        wave = Math.cos(a * 8 + seed) * loose,
        far = r * (1 + wave * 0.07),
        up = k < 2;
      return into.put(
        {
          p: [Math.sin(a) * far, y - wave * w * 0.05, Math.cos(a) * far],
          n: up
            ? [0, 1, 0]
            : (vec(Math.sin(a), 0.35, Math.cos(a)).normalize().toArray() as [number, number, number]),
          ink: up
            ? light
            : blend(
                blend(c, light, smooth(0, 1, wave) * 0.6),
                deep,
                smooth(0, -1, wave) * 0.7 + (k === 3 ? 0.3 : 0),
              ),
          skin: [a * r, y],
        },
        "plaster",
        4,
      );
    });
    if (k) for (let j = 0; j < n; j++) into.quad(row[j], row[j + 1], last[j + 1], last[j]);
    last = row;
  });
  wraps(into, {
    m: place([0, H - w * 0.2, 0]),
    r: w * 0.97,
    thick: w * 0.13,
    count: 1,
    colour: "#f0dcb4",
    seed,
    detail,
  });
};
const SETS: Record<string, [Form, x: number, z: number, k: number][]> = {
  row: [
    ["urn", -0.26, 0, 1],
    ["tall", 0.0, -0.03, 1.12],
    ["squat", 0.27, 0.02, 0.84],
  ],
  many: [
    ["bottle", -0.35, 0.02, 0.98],
    ["squat", -0.115, -0.02, 0.74],
    ["amphora", 0.13, 0.0, 1.16],
    ["urn", 0.36, 0.03, 0.7],
  ],
  pair: [
    ["amphora", -0.13, -0.04, 1.32],
    ["urn", 0.15, 0.05, 0.92],
  ],
  shelf: [
    ["urn", -0.28, 0, 0.82],
    ["bottle", -0.08, 0, 0.92],
    ["squat", 0.12, 0, 0.66],
    ["tall", 0.31, 0, 0.84],
  ],
};
/** 搁板多高 */
const BOARD = 0.13;

/** 一排陶罐：高的矮的挨着站，有的蒙着布，有的插着枝 */
const jars: Asset = {
  id: "clay-jars",
  name: "陶罐",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 18,
  sways: true,
  habit: { give: 0.34, hz: 5.4, hush: 0.26, rustle: 0.5, stiff: true },
  staging: { as: ["near", "far"], mood: ["village", "town", "east", "garden", "coast"], wide: 0.42, most: 2 },
  knobs: [
    pick("set", "怎么摆", { row: "三只一排", many: "四只一排", pair: "一高一矮", shelf: "搁在长木板上" }),
    metres("tall", "罐子多高", [0.16, 0.46], 0.27, [0.23, 0.32]),
    dial("fat", "罐子多胖", [0.6, 1.5], 1, [0.85, 1.15]),
    pick("trim", "花边", { band: "一道彩边", plain: "没有", dip: "半截上釉" }),
    pick("top", "罐口", { mix: "蒙布和插枝都有", open: "都敞着", cloth: "蒙着布", flowers: "插着花" }),
    pick("extra", "旁边有", { none: "什么都没有", wild: "长了蘑菇、青苔" }),
    hue("a", "第一种陶", [CLAY.base, CLAY.base, "#d8b167", "#93a9bd", "#b98a72"], "clay"),
    hue("b", "第二种陶", ["#e9dbc1", "#9cc3b6", "#c9805c", "#e9dbc1", "#9fb596"], "clay"),
    hue("c", "第三种陶", ["#9cc3b6", "#d8b167", "#e9dbc1", "#c98a78", "#e9dbc1"], "clay"),
    hue("cloth", "蒙的布", ["#d98b76", "#8fb0a6", "#e2b766", "#f6ead2"]),
    hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"]),
  ],
  pieces: (v) =>
    looks("clay-jars", v, (l, i, detail) => {
      const set = str(v, "set"),
        r = dice(i * 29 + 7),
        H0 = num(v, "tall"),
        fat = num(v, "fat"),
        top = str(v, "top"),
        trim = str(v, "trim") as Jar["trim"],
        inks = ["a", "b", "c"].map((k) => str(v, k)),
        up = set === "shelf" ? BOARD : 0,
        flip = i % 2 ? -1 : 1;
      if (set === "shelf") {
        /* 一条长木板，两头垫着石头或木块 */
        const wood = paintOf("#b08a68");
        timber(
          { size: [0.2, 0.86, 0.032], seed: i + 3, bevel: 0.006, wonky: 1.3, colours: wood, detail },
          along([-0.43, BOARD - 0.016, 0], [0.43, BOARD - 0.016, 0], [0, 1, 0]),
          l.solid,
        );
        for (const s of [1, -1])
          timber(
            {
              size: [0.09, 0.17, BOARD + 0.02],
              seed: i + 5 + s,
              bevel: 0.008,
              wonky: 1.4,
              colours: wood,
              detail,
            },
            along([s * 0.31, BOARD / 2 - 0.028, -0.085], [s * 0.31, BOARD / 2 - 0.028, 0.085], [0, 1, 0]),
            l.solid,
          );
      }
      SETS[set].forEach(([form, x0, z, k], j) => {
        const H = H0 * k * (form === "squat" ? 0.86 : 1),
          R =
            H0 *
            k *
            fat *
            (form === "tall" ? 0.44 : form === "squat" ? 0.52 : form === "bottle" ? 0.4 : 0.46),
          x = x0 * flip,
          one = new Solid(),
          clay = inks[j % 3],
          m = place([x, up - 0.002, z], r() * 6, 1, r.of(-0.03, 0.03), r.of(-0.03, 0.03)),
          wide = form === "squat" || form === "urn" || form === "tall",
          what = top === "mix" ? ["cloth", "open", "flowers", "open"][(j + i) % 4] : top;
        jar(one, { form, R, H, clay, band: inks[(j + 1) % 3], trim, seed: i * 7 + j, detail });
        if (what === "cloth" && wide) bonnet(one, form, R, H, str(v, "cloth"), i + j, detail);
        l.solid.add(one, m);
        if (what === "flowers" && (j + i) % 2 === 0)
          bouquet(
            {
              at: vec(x, up + H * 0.98, z),
              size: [R * 0.95, R * 0.95, R * 0.95],
              leaf: R * 0.72,
              count: detail === 2 ? 7 : 12,
              blooms: 5,
              bloom: str(v, "bloom"),
              seed: i * 5 + j,
              detail: detail === 0 ? 1 : detail,
            },
            l,
          );
        else if (what === "flowers")
          swordLeaves(
            {
              at: vec(x, up + H * 0.9, z),
              size: R * 1.9,
              count: detail === 2 ? 5 : 8,
              ink: FRESH,
              seed: i + j,
              detail,
            },
            l,
          );

        if (!j && str(v, "extra") === "wild" && set !== "shelf")
          toadstools(l.solid, place([x - flip * R * 0.75, -0.004, z + R * 1.15]), {
            tall: 0.13,
            colour: ["#d9735c", "#e8b45c", "#b98a66", "#cf8f86"][i],
            count: 3,
            seed: i + 2,
            detail,
            spots: i % 2 === 0,
          });
      });
      if (set === "shelf" && str(v, "extra") === "wild")
        mossy(l.solid, {
          at: [0.36 * flip, BOARD + 0.001, 0.05],
          front: 0.1,
          size: [0.075, 0.05],
          seed: i + 3,
          detail,
        });
    }),
  lay(site, v) {
    const r = dice(site.seed * 59 + 5),
      set = str(v, "set"),
      flip = (site.seed % LOOKS) % 2 ? -1 : 1,
      R = num(v, "tall") * num(v, "fat") * 0.46,
      H = num(v, "tall"),
      feet: Foot[] = [],
      blocks: Block[] = [];
    if (set === "shelf") {
      feet.push({ x: 0, z: 0, rx: 0.42, rz: 0.095, bare: 0.07, dark: 0.45 });
      for (const t of [-0.3, -0.1, 0.1, 0.3])
        blocks.push({ t: "post", x: t, z: 0, r: 0.11, top: BOARD + H * 0.8 });
    } else
      for (const [, x, z, k] of SETS[set]) {
        feet.push({ x: x * flip, z, rx: R * k * 0.86, rz: R * k * 0.86, bare: 0.08, dark: 0.5 });
        blocks.push({ t: "post", x: x * flip, z, r: R * k, top: H * k });
      }
    return stand(site, 0.45, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.97, 1.04) }],
      feet,
      blocks,
    });
  },
};

export default rooted(jars);
