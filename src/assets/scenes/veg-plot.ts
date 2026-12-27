import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Lump } from "../../engine/kit/clay";
import { rosette, type LeafInk } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Piece,
  type Put,
} from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { woodKnobs, woodOf } from "../props/parts";
import { OUTLINES } from "../../engine/kit/leaves";
import { berry, cabbage, carrot, cropInk, palm, pumpkin, tendril, VINE_STEM } from "./crops";
import { round } from "../props/round";
import { looks, pole, vec, wraps } from "./common";
import { leaf } from "../../engine/kit/leaves";
import type { WoodInk } from "../../engine/kit/limb";
import { VINE, vine } from "../fences/vine";
import { timber } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { straw } from "./cloth";
import { can, choice, fin, hamper, roam } from "./trinkets";

const SPAN = 0.7,
  /** 每种菜几种长相 */ SORTS = 3,
  CROPS = ["cabbage", "carrot", "tomato", "pumpkin"] as const,
  /** 后来添的几种，零件排在最后面 */
  MORE = ["lettuce", "onion", "beet", "corn", "bean", "sprout"] as const,
  /** 整块地种成什么样，从前往后一垄一种。空的那垄写 bare */
  PLANS: Record<string, (Crop | "bare")[]> = {
    greens: ["lettuce", "cabbage", "onion", "lettuce"],
    roots: ["beet", "carrot", "onion", "beet"],
    beans: ["sprout", "lettuce", "bean", "bean"],
    corn: ["pumpkin", "carrot", "corn", "corn"],
    young: ["sprout", "bare", "sprout", "onion"],
  };
type Crop = (typeof CROPS)[number] | (typeof MORE)[number];
/** 高的排到后面去，不挡着别的 */
const TALL: Partial<Record<Crop, number>> = { tomato: 2, bean: 3, corn: 3 };

/** 生菜：一圈圈皱边的叶子往外摊，中间一簇嫩的 */
const lettuce = (l: Lump, o: { ink: LeafInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    turn = r() * 6.28;
  for (const [k, n, size, up] of [
    [0, 6, 0.135, 0.42],
    [1, 5, 0.115, 0.85],
    [2, 4, 0.085, 1.6],
  ])
    for (let i = 0; i < (o.detail === 2 ? n - 2 : n); i++) {
      const a = turn + k * 0.5 + (i / (o.detail === 2 ? n - 2 : n)) * 6.283 + r.of(-0.15, 0.15),
        dir = vec(Math.sin(a), up, Math.cos(a)).normalize();
      rosette(
        l.leafy,
        {
          at: vec(Math.sin(a) * 0.012, 0.012 + k * 0.012, Math.cos(a) * 0.012),
          dir,
          lit: 0.34 + k * 0.26,
          size: size * r.of(0.9, 1.1),
          seed: o.seed * 7 + k * 10 + i,
        },
        {
          shape: {
            outline: OUTLINES.spoon,
            length: 1,
            half: 0.46,
            rise: 0.05,
            curl: 0.2,
            sweep: 0,
            rows: [4, 3, 2][o.detail],
            cup: 0.34,
          },
          leaves: 1,
          open: 0,
          ink: o.ink,
          puff: vec(Math.sin(a) * 0.45, 0.9, Math.cos(a) * 0.45).normalize(),
          sway: 0.14,
        },
      );
    }
};
/** 大葱：一把直直的长管叶 */
const onion = (l: Lump, o: { ink: LeafInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    n = o.detail === 2 ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.4,
      k = (i + 0.4) / n,
      tall = r.of(0.24, 0.33) * (1.1 - 0.35 * k),
      foot = vec(Math.sin(a) * 0.014, -0.01, Math.cos(a) * 0.014),
      top = foot.clone().add(vec(Math.sin(a) * tall * 0.5 * k, tall, Math.cos(a) * tall * 0.5 * k));
    limb(
      {
        path: [
          foot,
          foot
            .clone()
            .lerp(top, 0.5)
            .add(vec(0, tall * 0.06, 0)),
          top,
        ],
        radius: (t) => 0.0125 * (t < 0.2 ? 0.9 : 1) * (1 - t * 0.72),
        around: o.detail === 2 ? 3 : 5,
        rows: o.detail === 2 ? 2 : 5,
        colours: { base: o.ink.main, light: o.ink.light, shade: o.ink.deep },
        stuff: "plaster",
        seed: o.seed + i,
      },
      l.solid,
    );
  }
  /* 葱白：根上一截浅的 */
  round(
    {
      line: (t) => [t >= 1 ? 0 : 0.024 * Math.cos((t - 0.15) * 1.7), 0.05 * t - 0.008],
      around: o.detail === 2 ? 5 : 8,
      rows: 3,
      ink: () => ink("#f3f0d8"),
    },
    l.solid,
  );
};
/** 甜菜、樱桃萝卜：紫红的圆根露半截，上面一把宽叶子 */
const beet = (l: Lump, o: { ink: LeafInk; red: string; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    c = ink(o.red);
  round(
    {
      line: (t) => {
        const a = (t - 0.35) * 2.4;
        return [t >= 1 ? 0 : 0.052 * Math.max(0, Math.cos(a)) ** 0.8, 0.046 * Math.sin(a)];
      },
      around: [11, 8, 6][o.detail],
      rows: [6, 4, 3][o.detail],
      ink: (n) =>
        blend(
          blend(c, ink("#ffc6c8"), smooth(0.2, 1, n.y) * 0.4),
          ink("#5d2f4c"),
          smooth(0.1, -0.8, n.y) * 0.4,
        ),
      seed: o.seed,
    },
    l.solid,
  );
  const n = o.detail === 2 ? 4 : 6,
    turn = r() * 6;
  for (let i = 0; i < n; i++) {
    const a = turn + i * 2.4,
      k = i / n,
      dir = vec(Math.sin(a) * (0.35 + k * 0.7), 1.1 - k * 0.5, Math.cos(a) * (0.35 + k * 0.7)).normalize(),
      root = vec(0, 0.036, 0),
      hub = root.clone().addScaledVector(dir, 0.075);
    limb(
      {
        path: [root, root.clone().lerp(hub, 0.6), hub],
        radius: () => 0.0065,
        around: 4,
        rows: 2,
        colours: { base: "#c2607a", light: "#e39aa6", shade: "#8f4462" },
        stuff: "plaster",
      },
      l.solid,
    );
    rosette(
      l.leafy,
      { at: hub, dir, lit: 0.8 - k * 0.45, size: 0.125 * r.of(0.88, 1.1), seed: o.seed * 5 + i },
      {
        shape: {
          outline: OUTLINES.oval,
          length: 1,
          half: 0.34,
          rise: 0,
          curl: 0.2,
          sweep: r.of(-0.1, 0.1),
          rows: [4, 3, 2][o.detail],
          cup: 0.25,
        },
        leaves: 1,
        open: 0,
        ink: o.ink,
        puff: vec(dir.x * 0.6, 0.85, dir.z * 0.6).normalize(),
        sway: 0.4,
      },
    );
  }
};
/** 玉米：一根粗秆，长叶子两边分着往下弯，腰上抱着黄棒子，顶上一把穗 */
const corn = (l: Lump, o: { ink: LeafInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    tall = r.of(0.5, 0.58),
    { detail } = o,
    [deep, main, light] = [ink(o.ink.deep), ink(o.ink.main), ink(o.ink.light)];
  limb(
    {
      path: [vec(0, -0.02, 0), vec(r.of(-0.01, 0.01), tall * 0.5, 0), vec(r.of(-0.015, 0.015), tall, 0)],
      radius: (t) => 0.0155 * (1.15 - 0.6 * t),
      around: detail === 2 ? 4 : 6,
      rows: detail === 2 ? 2 : 5,
      colours: { base: o.ink.main, light: o.ink.light, shade: o.ink.deep },
      stuff: "plaster",
      seed: o.seed,
    },
    l.solid,
  );
  const n = detail === 2 ? 5 : 7,
    way = r() * 6;
  for (let i = 0; i < n; i++) {
    const t = 0.16 + (0.72 * i) / n,
      a = way + (i % 2 ? Math.PI : 0) + r.of(-0.4, 0.4),
      size = (0.33 - 0.12 * t) * r.of(0.9, 1.08),
      at = vec(0, tall * t, 0),
      body = blend(main, light, 0.15 + t * 0.6);
    leaf(
      l.leafy,
      {
        outline: OUTLINES.lance,
        length: 1,
        half: 0.12,
        rise: -0.62,
        curl: 0.18,
        sweep: r.of(-0.08, 0.08),
        rows: [5, 4, 3][detail],
        cup: 0.5,
      },
      { root: blend(body, deep, 0.45), tip: blend(body, light, 0.35) },
      new T.Matrix4().compose(
        at,
        new T.Quaternion().setFromEuler(new T.Euler(0, a, r.of(0.95, 1.15), "YXZ")),
        vec(size, size, size),
      ),
      {
        hub: at,
        puff: vec(Math.cos(a) * 0.6, 0.8, -Math.sin(a) * 0.6).normalize(),
        own: 0.4,
        sway: 0.55,
        luck: r(),
      },
    );
  }
  for (const k of detail === 2 ? [0] : [0, 1]) {
    const a = way + 0.9 + k * 2.6,
      foot = vec(Math.cos(a) * 0.014, tall * (0.42 + k * 0.17), -Math.sin(a) * 0.014),
      dir = vec(Math.cos(a) * 0.5, 1, -Math.sin(a) * 0.5).normalize();
    limb(
      {
        path: [foot, foot.clone().addScaledVector(dir, 0.055), foot.clone().addScaledVector(dir, 0.118)],
        radius: (t) => 0.0235 * Math.sqrt(Math.max(0.02, 1 - (t * 1.02 - 0.32) ** 2 * 2)),
        around: detail === 2 ? 5 : 7,
        rows: [5, 4, 3][detail],
        colours: { base: "#f0bf4c", light: "#ffe08a", shade: "#c98d3a" },
        cap: true,
        stuff: "plaster",
        seed: k,
      },
      l.solid,
    );
    /* 裹着的两片苞叶 */
    for (const s of [1, -1])
      leaf(
        l.leafy,
        {
          outline: OUTLINES.oval,
          length: 1,
          half: 0.3,
          rise: 0.05,
          curl: -0.05,
          sweep: 0,
          rows: [4, 3, 2][detail],
          cup: 0.7,
        },
        { root: main, tip: light },
        new T.Matrix4().compose(
          foot.clone().add(vec(Math.cos(a + s) * 0.016, -0.008, -Math.sin(a + s) * 0.016)),
          new T.Quaternion().setFromEuler(new T.Euler(0, a + s * 0.95, 1.15, "YXZ")),
          vec(0.1, 0.1, 0.1),
        ),
        {
          hub: foot,
          puff: vec(Math.cos(a) * 0.7, 0.6, -Math.sin(a) * 0.7).normalize(),
          own: 0.4,
          sway: 0.3,
          luck: r(),
        },
      );
  }
  straw(l.solid, {
    at: vec(0, tall - 0.01, 0),
    dir: vec(0, 1, 0),
    long: 0.11,
    spread: 0.55,
    girth: 0.004,
    thick: 0.009,
    count: detail === 2 ? 4 : 7,
    colour: "#e6c983",
    seed: o.seed,
    detail,
  });
};
/** 豆架：三根竿子头上扎在一起，豆藤绕着往上爬，挂几根豆荚 */
const bean = (l: Lump, o: { ink: LeafInk; wood: WoodInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    { detail } = o,
    tall = 0.62,
    top = vec(0, tall, 0),
    turn = r() * 6;
  for (let k = 0; k < 3; k++) {
    const a = turn + (k / 3) * 6.283,
      foot = vec(Math.sin(a) * 0.105, -0.04, Math.cos(a) * 0.105),
      tip = top.clone().add(vec(-Math.sin(a) * 0.022, 0.05, -Math.cos(a) * 0.022));
    pole(l.solid, foot, tip, { from: 0.011, to: 0.009, colours: o.wood, seed: o.seed + k, detail: 2 });
    const grips = Array.from({ length: 12 }, (_, i) => {
      const t = 0.04 + (i / 11) * 0.84,
        b = i * 0.9 + k * 2,
        n = vec(Math.sin(b), 0.2, Math.cos(b)).normalize();
      return { p: foot.clone().lerp(tip, t).addScaledVector(n, 0.013), n };
    });
    vine(
      l,
      {
        grips,
        seed: o.seed * 3 + k,
        detail: detail === 0 ? 1 : detail,
        dense: 0.75,
        sprig: 0.04,
        shoots: 0.3,
      },
      { ...VINE, ink: o.ink, leaf: 0.086, bloom: 0.2, petal: "#f7ead6", bark: VINE_STEM },
    );
  }
  wraps(l.solid, { m: place([0, tall, 0]), r: 0.02, thick: 0.013, count: 2, seed: o.seed, detail: 2 });
  if (detail < 2)
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4 + turn,
        y = tall * r.of(0.3, 0.72),
        far = 0.1 * (1 - y / tall) + 0.03;
      limb(
        {
          path: [
            vec(Math.sin(a) * far, y, Math.cos(a) * far),
            vec(Math.sin(a) * (far + 0.012), y - 0.04, Math.cos(a) * (far + 0.012)),
            vec(Math.sin(a) * (far + 0.004), y - 0.085, Math.cos(a) * (far + 0.004)),
          ],
          radius: (t) => 0.0085 * Math.sin(Math.PI * (0.12 + t * 0.8)),
          around: 5,
          rows: 4,
          colours: { base: "#8fc15f", light: "#c6e08a", shade: "#5f8f52" },
          stuff: "plaster",
        },
        l.solid,
      );
    }
};
/** 刚冒头的小苗：两片嫩叶 */
const sprout = (l: Lump, o: { ink: LeafInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    a = r() * 6.28,
    top = vec(0, 0.045, 0);
  limb(
    {
      path: [vec(0, -0.01, 0), top.clone().multiplyScalar(0.5), top],
      radius: () => 0.006,
      around: 4,
      rows: 2,
      colours: VINE_STEM,
      stuff: "plaster",
    },
    l.solid,
  );
  for (let k = 0; k < (o.seed % 2 ? 2 : 4); k++)
    rosette(
      l.leafy,
      {
        at: top,
        dir: vec(
          Math.sin(a + k * 3.1416 + (k > 1 ? 1.5 : 0)),
          k > 1 ? 1.5 : 0.7,
          Math.cos(a + k * 3.1416 + (k > 1 ? 1.5 : 0)),
        ).normalize(),
        lit: 0.75,
        size: k > 1 ? 0.06 : 0.078,
        seed: o.seed + k,
      },
      {
        shape: {
          outline: OUTLINES.spoon,
          length: 1,
          half: 0.36,
          rise: 0,
          curl: 0.16,
          sweep: 0,
          rows: [4, 3, 2][o.detail],
          cup: 0.3,
        },
        leaves: 1,
        open: 0,
        ink: o.ink,
        puff: vec(0, 1, 0),
        sway: 0.3,
      },
    );
};

/** 一棵番茄：一根茎往上长，叶子一层层，挂着几颗红果子 */
const tomato = (l: Lump, o: { tall: number; ink: LeafInk; red: string; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    { tall, detail } = o,
    bend = r.of(-0.03, 0.03),
    stem = new T.CatmullRomCurve3([
      vec(0, -0.02, 0.014),
      vec(bend, tall * 0.35, 0.02),
      vec(-bend, tall * 0.7, 0.016),
      vec(bend * 0.5, tall, 0.014),
    ]);
  limb(
    {
      path: stem.points,
      radius: (t) => 0.008 * (1.2 - 0.6 * t),
      around: detail ? 4 : 5,
      rows: [8, 5, 3][detail],
      colours: VINE_STEM,
      stuff: "plaster",
      seed: o.seed,
    },
    l.solid,
  );
  const layers = 6 - (detail >> 1),
    turn = r() * 6.28;
  for (let k = 0; k < layers; k++) {
    const t = 0.24 + (0.76 * (k + 0.3)) / layers,
      a = turn + k * 2.4,
      at = stem.getPoint(Math.min(1, t)).add(vec(Math.sin(a) * 0.03, 0, Math.cos(a) * 0.03)),
      lit = 0.4 + 0.5 * t;
    rosette(
      l.leafy,
      {
        at,
        dir: vec(Math.sin(a) * 0.9, 0.6 + t * 0.5, Math.cos(a) * 0.9).normalize(),
        lit,
        size: (0.132 - 0.035 * t) * r.of(0.92, 1.1),
        seed: o.seed * 9 + k,
      },
      {
        shape: {
          outline: OUTLINES.oval,
          length: 1,
          half: 0.33,
          rise: -0.24,
          curl: 0.12,
          sweep: 0,
          rows: [3, 3, 2][detail],
        },
        leaves: detail === 2 ? 4 : 5,
        open: 0.86,
        ink: o.ink,
        puff: vec(Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6).normalize(),
        sway: 0.25,
      },
    );
  }
  /* 果子挂在两边，高高低低 */
  const n = 4;
  for (let k = 0; k < n; k++) {
    const t = 0.3 + (0.52 * (k + r.of(0, 0.4))) / n,
      a = (k % 2 ? Math.PI : 0) + r.of(-0.75, 0.75),
      p = stem.getPoint(t),
      far = 0.075;
    const at: [number, number, number] = [p.x + Math.sin(a) * far, p.y - 0.045, p.z + Math.cos(a) * far],
      R = 0.038 * r.of(0.86, 1.1);
    berry(l.solid, {
      at,
      r: R,
      colour: k === 3 ? "#f0a04a" : o.red,
      seed: o.seed + k,
      detail,
      squash: 0.86,
      fine: true,
    });
    /* 顶上一圈小绿萼 */
    if (!detail)
      rosette(
        l.leafy,
        { at: vec(at[0], at[1] + R * 0.84, at[2]), dir: vec(0, 1, 0), lit: 0.45, size: R * 0.95, seed: k },
        {
          shape: {
            outline: OUTLINES.lance,
            length: 1,
            half: 0.24,
            rise: -0.3,
            curl: 0.05,
            sweep: 0,
            rows: 1,
          },
          leaves: 5,
          open: 1,
          ink: o.ink,
          puff: vec(0, 1, 0),
          sway: 0.25,
        },
      );
  }
};

/** 菜地：几垄翻过的土，一垄种一种 */
export const vegPlot: Asset = {
  id: "veg-plot",
  name: "菜地",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "plan",
      "种的是",
      "mix",
      [
        ["mix", "什么都种一点"],
        ["greens", "生菜和葱"],
        ["roots", "甜菜和胡萝卜"],
        ["beans", "豆架"],
        ["corn", "玉米和南瓜"],
        ["young", "刚种下的小苗"],
      ],
      ["greens", "mix", "roots", "beans", "corn", "mix", "young"],
    ),
    roam(count("rows", "几垄", 1, 8, 4), [2, 4.7]),
    roam(metres("long", "一垄多长", 0.4, 2.4, 1.1, 0.05), [0.85, 1.28]),
    roam(metres("wide", "一垄多宽", 0.16, 0.45, 0.31, 0.01), [0.27, 0.35]),
    roam(metres("high", "垄多高", 0.02, 0.14, 0.075, 0.005), [0.05, 0.1]),
    metres("gap", "隔多远种一棵", 0.18, 0.7, 0.37, 0.01),
    {
      t: "num",
      key: "grown",
      name: "菜长多大",
      min: 0.4,
      max: 2,
      step: 0.05,
      at: 1.35,
      u: "倍",
      d: 2,
      roam: [1.15, 1.55],
    },
    choice(
      "hem",
      "围着",
      "none",
      [
        ["none", "不围"],
        ["boards", "一圈木板"],
        ["sticks", "矮矮的木篱"],
      ],
      ["none", "boards", "none", "sticks"],
    ),
    choice(
      "beside",
      "旁边放着",
      "none",
      [
        ["none", "没有"],
        ["can", "一把洒水壶"],
        ["basket", "一筐收成"],
        ["sign", "一块小木牌"],
      ],
      ["none", "can", "basket", "sign", "none", "can", "basket", "sign"],
    ),
    { t: "tog", key: "cabbage", name: "种卷心菜", at: true },
    { t: "tog", key: "carrot", name: "种胡萝卜", at: true },
    { t: "tog", key: "tomato", name: "种番茄", at: true },
    { t: "tog", key: "pumpkin", name: "种南瓜", at: true },
    roam(colour("soil", "翻过的土", "#a07b63"), ["#a07b63", "#a07b63", "#8f6c5a", "#b08d6e"]),
    colour("green", "菜叶", "#7fbb5c"),
  ],
  pieces: (v) => {
    const green = cropInk(str(v, "green")),
      cool = cropInk(str(v, "green"), 0.35),
      wood = woodOf(WOODEN);
    return [
      ...looks(
        "veg-cabbage",
        { green: v.green },
        (l, i, detail) => cabbage(l, { at: [0, -0.02, 0], r: 0.125, ink: cool, seed: i * 19 + 4, detail }),
        SORTS,
      ),
      ...looks(
        "veg-carrot",
        { green: v.green },
        (l, i, detail) => {
          carrot(l, { at: [0, 0, 0], r: 0.05, colour: "#ee9450", ink: green, seed: i * 11 + 5, detail });
        },
        SORTS,
      ),
      ...looks(
        "veg-tomato",
        { green: v.green },
        (l, i, detail) => tomato(l, { tall: 0.44, ink: green, red: "#e2604c", seed: i * 29 + 2, detail }),
        SORTS,
      ),
      ...looks(
        "veg-pumpkin",
        { green: v.green },
        (l, i, detail) => {
          const r = dice(i * 41 + 8);
          pumpkin(l.solid, {
            at: [0, -0.014, 0],
            r: 0.098,
            squash: 0.8,
            ribs: 8,
            colour: "#ee9a4c",
            seed: i * 7 + 5,
            detail,
            small: true,
          });
          for (let k = 0; k < 2; k++) {
            const a = r.of(-0.5, 0.5) + (k ? Math.PI : 0),
              foot = vec(Math.sin(a) * 0.075, 0, Math.cos(a) * 0.075),
              head = vec(Math.sin(a) * 0.115, r.of(0.12, 0.165), Math.cos(a) * 0.115);
            limb(
              {
                path: [
                  foot,
                  foot
                    .clone()
                    .lerp(head, 0.6)
                    .add(vec(0, 0.015, 0)),
                  head,
                ],
                radius: () => 0.006,
                around: 4,
                rows: 3,
                colours: VINE_STEM,
                stuff: "plaster",
                seed: i,
              },
              l.solid,
            );
            palm(l.leafy, {
              at: head,
              tip: vec(Math.sin(a + 0.4), -0.95, Math.cos(a + 0.4)),
              face: vec(Math.sin(a), 0.9, Math.cos(a)),
              size: 0.13,
              ink: green,
              lit: k ? 0.5 : 0.7,
              puff: vec(Math.sin(a) * 0.4, 0.9, Math.cos(a) * 0.4).normalize(),
              sway: 0.4,
              luck: r(),
              detail,
              droop: 0.36,
            });
          }
          if (!detail && i < 2) tendril(l.solid, vec(0.07, 0, 0.05), r.of(-0.8, 0.8), 0.07, detail, i);
        },
        SORTS,
      ),
      /* 番茄架：一根桩，横着接两道杆子，绑着绳 */
      ...looks(
        "veg-stake",
        {},
        (l, i, detail) => {
          const r = dice(i * 13 + 6);
          pole(l.solid, vec(0, -0.08, 0), vec(r.of(-0.012, 0.012), 0.52 * r.of(0.96, 1.05), 0), {
            from: 0.021,
            to: 0.018,
            colours: wood,
            seed: i + 3,
            detail: detail ? 2 : 1,
            sides: 6,
          });
          if (detail < 2)
            for (const y of [0.22, 0.43])
              wraps(l.solid, {
                m: place([0, y, 0]),
                r: 0.021,
                thick: 0.013,
                count: 2,
                seed: i + 5,
                detail: 2,
              });
        },
        SORTS,
      ),
      ...looks(
        "veg-rail",
        {},
        (l, i) =>
          pole(l.solid, vec(-0.5, 0, 0), vec(0.5, 0, 0), {
            from: 0.0135,
            to: 0.012,
            colours: wood,
            seed: i + 30,
            detail: 2,
            ends: "both",
          }),
        SORTS,
      ),
      ...looks(
        "veg-lettuce",
        { green: v.green },
        (l, i, detail) =>
          lettuce(l, { ink: i === 1 ? RED_LEAF : cropInk("#a4cf62"), seed: i * 23 + 4, detail }),
        SORTS,
      ),
      ...looks(
        "veg-onion",
        { green: v.green },
        (l, i, detail) => onion(l, { ink: cool, seed: i * 17 + 3, detail }),
        SORTS,
      ),
      ...looks(
        "veg-beet",
        { green: v.green },
        (l, i, detail) =>
          beet(l, { ink: green, red: i === 2 ? "#e0647a" : "#b5486c", seed: i * 13 + 5, detail }),
        SORTS,
      ),
      ...looks(
        "veg-corn",
        { green: v.green },
        (l, i, detail) => corn(l, { ink: green, seed: i * 31 + 7, detail }),
        SORTS,
      ),
      ...looks(
        "veg-bean",
        { green: v.green },
        (l, i, detail) => bean(l, { ink: green, wood, seed: i * 19 + 6, detail }),
        SORTS,
      ),
      ...looks(
        "veg-sprout",
        { green: v.green },
        (l, i, detail) => sprout(l, { ink: green, seed: i * 7 + 2, detail }),
        SORTS,
      ),
      /* 旁边放着的 */
      {
        key: `veg-beside|${v.beside}`,
        make(detail) {
          const l = lump(),
            what = str(v, "beside");
          if (what === "can") can(l.solid, place([0, 0, 0]), 0.1, "#8fb0a6", 3, detail);
          else if (what === "basket") hamper(l, [0, 0, 0], 0.13, { load: "carrots", seed: 2, detail });
          else if (what === "sign") {
            pole(l.solid, vec(0, -0.08, 0), vec(0.006, 0.3, 0), {
              from: 0.017,
              colours: wood,
              seed: 3,
              detail,
              sides: 6,
            });
            timber(l.solid, [vec(-0.11, 0.245, 0.02), vec(0.115, 0.255, 0.02)], {
              wide: 0.022,
              tall: 0.115,
              colours: wood,
              seed: 5,
              bevel: detail === 2 ? 0.002 : 0.006,
            });
            /* 牌子上画着一根胡萝卜 */
            if (detail < 2) {
              fin(
                l.solid,
                undefined,
                [
                  vec(-0.035, 0.27, 0.0335),
                  vec(-0.03, 0.235, 0.0335),
                  vec(0.05, 0.246, 0.0335),
                  vec(0.045, 0.255, 0.0335),
                ],
                ink("#ee8f4c"),
              );
              fin(
                l.solid,
                undefined,
                [vec(-0.033, 0.262, 0.0336), vec(-0.08, 0.288, 0.0336), vec(-0.05, 0.255, 0.0336)],
                ink("#86b75c"),
              );
              fin(
                l.solid,
                undefined,
                [vec(-0.033, 0.246, 0.0336), vec(-0.05, 0.254, 0.0336), vec(-0.082, 0.232, 0.0336)],
                ink("#9cc56a"),
              );
            }
          }
          return l;
        },
      },
    ];
  },
  lay(site, v, world) {
    const r = dice(site.seed * 97 + 13),
      [x, z] = site.points[0],
      s = site.r / SPAN,
      n = num(v, "rows"),
      L = num(v, "long"),
      W = num(v, "wide"),
      H = num(v, "high"),
      c = Math.cos(site.yaw),
      q = Math.sin(site.yaw),
      out = (a: number, b: number): [number, number] => [x + (a * c + b * q) * s, z + (b * c - a * q) * s],
      here = world.height(x, z),
      lane = W * 1.04,
      waves = [r() * 6.28, r() * 6.28],
      /* 每垄长短、歪正差一点 */
      beds = Array.from({ length: n }, (_, i) => ({
        z: (i - (n - 1) / 2) * lane,
        half: (L / 2) * r.of(0.95, 1.03),
        off: r.of(-0.025, 0.025),
        tilt: r.of(-0.018, 0.018),
        seed: Math.floor(r() * 999),
      })),
      /* 垄头离垄尾那半圆有多远：0 还在直的那段，1 到头了 */
      cap = (b: (typeof beds)[number], a: number) =>
        Math.min(1, Math.max(0, (Math.abs(a) - b.half + W * 0.5) / (W * 0.5))),
      /* 土垄表面多高：一条圆滚滚的面包，两头也是圆的，走着走着起一点伏。w 是离中线多远，1 是边 */
      ridge = (b: (typeof beds)[number], a: number, w: number) => {
        const d = Math.min(1, Math.hypot(cap(b, a), w));
        return (
          H *
          (1 - d ** 2.3) ** 0.62 *
          (1 +
            0.1 * Math.sin(a * 9 + waves[0] + b.seed) +
            /* 翻过的土：一团一团的，软软的鼓包 */
            0.2 * Math.sin(a * 31 + w * 2.5 + waves[1]) * Math.sin(w * 5.5 + a * 8 + b.seed) +
            0.12 * Math.sin(a * 47 - w * 4 + b.seed) * Math.cos(w * 8 - a * 13))
        );
      },
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      grown = num(v, "grown"),
      gap = num(v, "gap"),
      want: Crop[] = CROPS.filter((k) => on(v, k));
    const soil: Piece = {
      /* 土垄跟着地势起伏，地势改了就要重做 */
      key: `veg-soil|${JSON.stringify([v.soil, beds, W, H, s, ...beds.flatMap((b) => [-1, 0, 1].map((a) => Math.round((world.height(...out(a * b.half, b.z)) - here) * 500)))])}|${site.yaw}`,
      make(detail) {
        const l = lump(),
          base = ink(str(v, "soil")),
          light = blend(base, ink("#e8bd98"), 0.42),
          deep = blend(base, ink("#5b4650"), 0.42);
        for (const b of beds) {
          const d = dice(b.seed),
            [bits, mids, cols] = [
              [3, Math.max(2, Math.round((b.half * 2) / 0.095)), 7],
              [3, Math.max(2, Math.round((b.half * 2) / 0.12)), 7],
              [2, Math.max(1, Math.round((b.half * 2) / 0.3)), 4],
            ][detail],
            straight = Math.max(0.001, b.half - W * 0.5),
            /* 沿着垄走：两头的圆那里密一点 */
            stops = [
              ...Array.from({ length: bits }, (_, i) => -straight - (W / 2) * Math.cos((i / bits) * 1.5708)),
              ...Array.from({ length: mids + 1 }, (_, i) => -straight + (straight * 2 * i) / mids),
              ...Array.from(
                { length: bits },
                (_, i) => straight + (W / 2) * Math.sin(((i + 1) / bits) * 1.5708),
              ),
            ],
            put = (a: number, k: number) => {
              const e = cap(b, a),
                w = k * Math.sqrt(1 - e * e),
                /* 边上一鼓一收，不是一条直线 */
                side = w * (W / 2) * (1.02 + 0.06 * Math.sin(a * 11 + b.seed + (k > 0 ? 2 : 0))),
                [px, pz] = out(a + b.off, b.z + side + a * b.tilt),
                up = ridge(b, a, w),
                g = 0.012,
                along = (ridge(b, a + g, w) - ridge(b, a - g, w)) / (2 * g),
                over = (ridge(b, a, w + g * 4) - ridge(b, a, w - g * 4)) / (4 * g * W),
                rim = Math.abs(k) > 0.999 || e > 0.999,
                /* 边上那一圈往外朝，才不会黑一道 */
                n = (rim ? vec(e * Math.sign(a), 0.5, w) : vec(-along, 1, -over)).normalize(),
                tone = smooth(0.15, 0.95, up / H),
                patch = Math.sin(a * 17 + k * 3 + b.seed) * Math.sin(a * 6 - k * 5);
              return l.solid.put(
                {
                  p: [px - x, world.height(px, pz) - here + (rim ? -0.014 : up) * s, pz - z],
                  n: [n.x * c + n.z * q, n.y, n.z * c - n.x * q],
                  ink: blend(blend(deep, base, 0.35 + tone * 0.65), light, tone * 0.42 + patch * 0.16),
                  skin: [px - x, pz - z],
                  open: 0.68 + 0.32 * tone,
                },
                "plaster",
                b.seed % 97,
              );
            },
            grid = stops.map((a) =>
              Array.from({ length: cols + 1 }, (_, j) => put(a, -Math.cos((j / cols) * Math.PI))),
            );
          for (let i = 0; i + 1 < grid.length; i++)
            for (let j = 0; j < cols; j++)
              l.solid.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]);
          /* 垄腰上滚着几个小土块 */
          for (let i = 0; i < 2 && detail < 2; i++) {
            const a = d.of(-1, 1) * straight,
              w = (i % 2 ? 1 : -1) * d.of(0.62, 0.95),
              [px, pz] = out(a + b.off, b.z + (w * W) / 2 + a * b.tilt),
              R = d.of(0.022, 0.042) * s,
              tone = d.of(0.25, 0.55);
            round(
              {
                line: (t) => [
                  t >= 1 ? 0 : R * Math.cos((t - 0.2) * 1.96),
                  R * 0.8 * Math.sin((t - 0.2) * 1.96),
                ],
                around: detail ? 5 : 7,
                rows: 3,
                fat: (q) => 1 + 0.12 * Math.sin(q * 2 + i) + 0.07 * Math.sin(q * 3 + b.seed),
                bend: (p) =>
                  p.add(vec(px - x, world.height(px, pz) - here + ridge(b, a, w) * s - R * 0.2, pz - z)),
                ink: (n) => blend(blend(base, deep, 0.3 * (1 - n.y)), light, smooth(0.2, 1, n.y) * tone),
                open: (_, t) => 0.65 + 0.35 * smooth(0.1, 0.5, t),
                seed: i,
              },
              l.solid,
            );
          }
        }
        return l;
      },
    };
    const NEXT = (CROPS.length + 2) * SORTS,
      LAST = NEXT + MORE.length * SORTS + 1,
      plan = PLANS[str(v, "plan")],
      hem = str(v, "hem"),
      own: Piece[] = [soil];
    puts.push({ piece: LAST, m: place([x, 0, z]) });
    /* 围一圈：矮木板，或者一排插在地里的小木桩。四条边各走各的地势 */
    if (hem !== "none") {
      const X = L / 2 + 0.07,
        Z = (lane * n) / 2 + 0.035,
        wood = woodInk("#b98e68"),
        sides: [number, number, number, number][] = [
          [-X, Z, X, Z],
          [X, Z, X, -Z],
          [X, -Z, -X, -Z],
          [-X, -Z, -X, Z],
        ];
      own.push({
        key: `veg-hem|${hem}|${JSON.stringify([L, W, n])}`,
        make(detail) {
          const l = lump();
          sides.forEach(([x0, z0, x1, z1], k) => {
            const a = vec(x0, 0, z0),
              b = vec(x1, 0, z1),
              long = a.distanceTo(b);
            if (hem === "boards") {
              for (const y of [0.028, 0.092])
                timber(l.solid, [a.clone().setY(y), b.clone().setY(y + r.at(k) * 0.006)], {
                  wide: 0.032,
                  tall: 0.06,
                  colours: wood,
                  seed: k * 3 + Math.round(y * 99),
                  bevel: detail === 2 ? 0.002 : 0.007,
                });
              pole(l.solid, a.clone().setY(-0.1), a.clone().setY(0.155), {
                from: 0.03,
                colours: wood,
                seed: k,
                detail,
                sides: 7,
              });
              return;
            }
            const m = Math.max(3, Math.round(long / 0.115));
            for (let i = 0; i < m; i++) {
              const p = a.clone().lerp(b, i / m);
              pole(
                l.solid,
                p.clone().setY(-0.08),
                p.clone().add(vec(0, 0.13 + 0.035 * r.at(k * 50 + i), 0)),
                {
                  from: 0.02,
                  to: 0.017,
                  colours: wood,
                  seed: k * 30 + i,
                  detail: detail === 0 ? 1 : 2,
                  sides: 6,
                },
              );
            }
            timber(l.solid, [a.clone().setY(0.085), b.clone().setY(0.085)], {
              wide: 0.016,
              tall: 0.03,
              colours: wood,
              seed: k + 80,
              bevel: 0.003,
            });
          });
          return l;
        },
      });
      puts.push({ piece: LAST + 1, m: place([x, 0, z], site.yaw, s), lie: true });
      for (const [x0, z0, x1, z1] of sides)
        for (const t of [0.1, 0.36, 0.64, 0.9]) {
          const [px, pz] = out(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
          blocks.push({ t: "post", x: px, z: pz, r: 0.05 * s, top: 0.12 * s });
          feet.push({
            x: px,
            z: pz,
            rx: 0.17 * s,
            rz: 0.05 * s,
            yaw: site.yaw + (x0 === x1 ? Math.PI / 2 : 0),
            dark: 0.4,
          });
        }
    }
    if (str(v, "beside") !== "none") {
      const side = site.seed % 2 ? 1 : -1,
        [px, pz] = out(side * (L / 2 + 0.24), (lane * n) / 2 - 0.12);
      puts.push({
        piece: LAST - 1,
        m: place([px, 0, pz], site.yaw + (side > 0 ? 0.3 : -0.3), s),
        lie: true,
        part: true,
      });
      feet.push({ x: px, z: pz, rx: 0.09 * s, rz: 0.09 * s, bare: 0.05, dark: 0.4 });
      blocks.push({ t: "post", x: px, z: pz, r: 0.1 * s, top: 0.18 * s });
    }
    /* 哪一垄种什么跟着样子换；番茄架最高，排到后面去，不挡着别的 */
    const order = beds
      .map((_, i): Crop | "bare" | undefined =>
        plan
          ? plan[Math.min(3, Math.round((i * 3) / Math.max(1, n - 1)))]
          : want.length
            ? want[(i + site.seed) % want.length]
            : undefined,
      )
      .sort((a, b) => (TALL[b as Crop] ?? 0) - (TALL[a as Crop] ?? 0));
    beds.forEach((b, i) => {
      const crop = order[i],
        plant = (piece: number, a: number, w: number, yaw: number, k: number, sink = 0) => {
          const [px, pz] = out(a + b.off, b.z + w + a * b.tilt);
          puts.push({
            piece,
            m: place([px, (ridge(b, a, w / (W / 2)) - 0.004 - sink) * s, pz], site.yaw + yaw, k * s),
            tint: r.of(0.94, 1.06),
          });
        };
      if (crop && crop !== "bare") {
        const nth = MORE.indexOf(crop as (typeof MORE)[number]),
          base = nth < 0 ? CROPS.indexOf(crop as (typeof CROPS)[number]) * SORTS : NEXT + nth * SORTS,
          /* 都种在垄顶平的那一段，不种到垄头的坡上 */
          room = Math.max(0.03, b.half - W * 0.55),
          every =
            gap *
            {
              cabbage: 1,
              carrot: 0.76,
              tomato: 1,
              pumpkin: 1.05,
              lettuce: 0.82,
              onion: 0.6,
              beet: 0.72,
              corn: 0.82,
              bean: 1.15,
              sprout: 0.62,
            }[crop],
          m = Math.max(1, Math.round((room * 2) / every) + 1),
          step = m > 1 ? (room * 2) / (m - 1) : 0,
          size = grown * Math.min(1.2, Math.max(0.6, W / 0.31));
        for (let k = 0; k < m; k++) {
          const a = m > 1 ? -room + step * k : 0;
          plant(
            base + ((b.seed + k) % SORTS),
            a + r.of(-0.018, 0.018),
            crop === "tomato" ? 0 : r.of(-0.02, 0.02),
            crop === "carrot"
              ? r.of(-0.35, 0.35)
              : crop === "tomato"
                ? (k % 2 ? Math.PI : 0) + r.of(-0.3, 0.3)
                : r() * 6.28,
            size *
              r.of(0.88, 1.1) *
              /* 高的本来就按长成的样子做，不再放大那么多 */ (crop === "corn" || crop === "bean" ? 0.84 : 1),
          );
        }
        if (crop === "tomato") {
          /* 架子：两头和中间立桩，横杆从这头拉到那头。桩立在两棵中间，不挡着 */
          const poles = Math.max(2, Math.round((room * 2) / 0.5) + 1),
            reach = Math.max(room, 0.12) + 0.05,
            stakeAt = Array.from({ length: poles }, (_, k) => -reach + (reach * 2 * k) / (poles - 1)),
            P = 4 * SORTS,
            tall = Math.min(1.3, 0.55 + 0.45 * grown);
          stakeAt.forEach((a, k) => {
            const [px, pz] = out(a + b.off, b.z + a * b.tilt);
            puts.push({
              piece: P + ((k + i) % SORTS),
              m: place([px, 0, pz], site.yaw, [s, s * tall, s]),
              tint: r.of(0.94, 1.05),
            });
            blocks.push({ t: "post", x: px, z: pz, r: 0.03 * s, top: 0.5 * tall * s });
          });
          for (const y of [0.22, 0.43])
            for (let k = 0; k + 1 < poles; k++) {
              const [ax, az] = out(stakeAt[k] - 0.02 + b.off, b.z + stakeAt[k] * b.tilt),
                [bx, bz] = out(stakeAt[k + 1] + 0.02 + b.off, b.z + stakeAt[k + 1] * b.tilt),
                [mx, mz] = [(ax + bx) / 2, (az + bz) / 2],
                [ha, hb, hm] = [world.height(ax, az), world.height(bx, bz), world.height(mx, mz)],
                long = Math.hypot(bx - ax, bz - az);
              puts.push({
                piece: P + SORTS + ((k + i) % SORTS),
                m: place(
                  [mx, (ha + hb) / 2 - hm + y * tall * s, mz],
                  Math.atan2(az - bz, bx - ax),
                  [long, s, s],
                  0,
                  Math.atan2(hb - ha, long),
                ),
              });
            }
        }
      }
      /* 垄底下不长草：一串叠着的圆 */
      const R = W * 0.52,
        far = Math.max(0, b.half - R),
        k = Math.max(1, Math.ceil((far * 2) / (R * 0.95)));
      for (let e = 0; e <= k; e++) {
        const [fx, fz] = out(b.off + (far * 2 * e) / k - far, b.z);
        feet.push({ x: fx, z: fz, rx: R * s, rz: R * s, yaw: site.yaw, dark: 0.3 });
      }
    });
    return { puts, feet, blocks, own };
  },
  staging: { as: ["near", "hero"], mood: ["farm", "village", "garden"], wide: 0.95 },
};
/** 紫红的生菜 */
const RED_LEAF: LeafInk = { deep: "#7d4a5c", main: "#a85f68", light: "#c9c07a" };
/** 番茄架的木头不单占滑块 */
const WOODEN = Object.fromEntries(woodKnobs().map((k) => [k.key, k.at]));

export default rooted(vegPlot, { at: 0.55 });
