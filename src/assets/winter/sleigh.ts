import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Dice, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { WoodInk } from "../../engine/kit/limb";
import { carve, chisel } from "../../engine/kit/stone";
import { num, on, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { along, timber, woodKnobs, woodOf } from "../props/parts";
import { turn } from "../props/turn";
import { cord, looks, pole, stand, wraps } from "../scenes/common";
import { vec } from "./festive";
import { gift, type Gift } from "./gifts";

const SPAN = 0.5,
  LOOKS = 3,
  /** 车厢平常的颜色：跟着木头走 */ BARE = "#a37250";

/**
 * 弯木条：截面是倒了角的方，沿着 xy 平面里的一条弯线走，z 是它横过来的方向。
 * 四道倒角是真的小面，浅一点；滑橇、扶手、船形的底都用它
 */
const batten = (
  into: Solid,
  path: T.Vector3[],
  o: {
    /** 横着多宽、多厚，米。梢头可以收细 */ wide: number;
    thick: number;
    tip?: number;
    bevel: number;
    colours: WoodInk;
    rows: number;
    seed: number;
    detail: Detail;
  },
) => {
  const curve = new Curve(path),
    long = curve.getLength(),
    base = ink(o.colours.base),
    light = ink(o.colours.light),
    shade = ink(o.colours.shade),
    rim = blend(light, ink("#fff1d6"), 0.32),
    b = o.detail === 2 ? 0 : o.bevel,
    /* 截面一圈：n 是沿法线，z 是横着；e 是倒角 */
    [W, H] = [o.wide / 2, o.thick / 2],
    ring: { a: [number, number]; b: [number, number]; n: [number, number]; e: boolean }[] = [],
    corner: [number, number][] = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ];
  corner.forEach(([y, z], i) => {
    const [y2, z2] = corner[(i + 1) % 4],
      flat = y === y2,
      from: [number, number] = [y * (H - (flat ? 0 : b)), z * (W - (flat ? b : 0))],
      to: [number, number] = [y2 * (H - (flat ? 0 : b)), z2 * (W - (flat ? b : 0))];
    ring.push({ a: from, b: to, n: flat ? [y, 0] : [0, z], e: false });
    if (b) {
      const next: [number, number] = [y2 * (H - (flat ? b : 0)), z2 * (W - (flat ? 0 : b))];
      ring.push({ a: to, b: next, n: [y2 * 0.707, z2 * 0.707], e: true });
    }
  });
  const stops = Array.from({ length: o.rows + 1 }, (_, i) => {
      const t = i / o.rows,
        p = curve.getPointAt(t),
        d = curve.getTangentAt(t);
      return { p, n: vec(-d.y, d.x, 0).normalize(), t, k: 1 - (1 - (o.tip ?? 1)) * smooth(0.55, 1, t) };
    }),
    at = (s: (typeof stops)[number], [y, z]: [number, number]) =>
      s.p
        .clone()
        .addScaledVector(s.n, y * s.k)
        .add(vec(0, 0, z)),
    put = (p: T.Vector3, n: T.Vector3, c: T.Color, skin: [number, number], e: boolean) =>
      into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, skin, edge: e ? 1 : 0 }, "wood", o.seed);
  for (const f of ring) {
    const ids = stops.map((s) => {
      const n = s.n
          .clone()
          .multiplyScalar(f.n[0])
          .add(vec(0, 0, f.n[1])),
        c = f.e
          ? blend(rim, base, 0.25)
          : blend(blend(base, light, smooth(0, 1, n.y) * 0.6), shade, smooth(0.1, -0.9, n.y) * 0.6);
      return [f.a, f.b].map((q) => put(at(s, q), n, c, [q[0] + q[1] + (f.n[0] ? 0.4 : 0), s.t * long], f.e));
    });
    for (let i = 0; i < o.rows; i++) into.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]);
  }
  /* 两头封口 */
  for (const end of [0, 1]) {
    const s = stops[end ? o.rows : 0],
      d = curve.getTangentAt(end).multiplyScalar(end ? 1 : -1),
      ids = ring.map((f) => put(at(s, f.a), d, light, [f.a[0], f.a[1]], false));
    if (!end) ids.reverse();
    for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i + 1], ids[i]);
  }
};
/** 软垫：四角圆圆的一块布包 */
const pad = (into: Solid, m: T.Matrix4, size: V3, colour: string, seed: number, detail: Detail) => {
  const c = ink(colour),
    light = blend(c, ink("#ffe9d8"), 0.24),
    deep = blend(c, ink("#6a3048"), 0.3),
    [w, h, d] = size.map((v) => v / 2),
    cuts = [];
  for (const x of [1, -1])
    for (const z of [1, -1])
      cuts.push({ n: vec(x, 0, z).normalize(), d: ((w + d) * 0.707 - Math.min(w, d) * 0.32) as number });
  if (detail < 2)
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      cuts.push({ n: vec(x, 1.25, z).normalize(), d: ((x ? w : d) + h * 1.25) / 1.6 - h * 0.42 });
  into.add(
    chisel(carve([w, h, d], cuts), {
      stuff: "plaster",
      seed,
      bevel: detail === 2 ? 0 : 0.006,
      round: 0.35,
      face: (n) => blend(blend(c, light, smooth(0.1, 1, n.y) * 0.8), deep, smooth(0.2, -0.8, n.y) * 0.7),
      edge: () => blend(c, ink("#ffeede"), 0.36),
    }),
    m,
  );
};

/** 车厢底的弯线：从后背顶上下来，绕过底，到前面翘起 */
const HULL: [number, number][] = [
    [-0.475, 0.705],
    [-0.44, 0.44],
    [-0.36, 0.255],
    [-0.16, 0.205],
    [0.14, 0.2],
    [0.32, 0.235],
    [0.43, 0.34],
    [0.475, 0.47],
  ],
  /** 两边扶手的弯线：靠背高，中间塌下去好上车，前头卷一个小卷 */
  RAIL: [number, number][] = [
    [-0.55, 0.665],
    [-0.51, 0.715],
    [-0.42, 0.7],
    [-0.31, 0.57],
    [-0.2, 0.425],
    [-0.04, 0.35],
    [0.14, 0.345],
    [0.3, 0.41],
    [0.42, 0.51],
    [0.51, 0.545],
    [0.575, 0.5],
    [0.565, 0.43],
    [0.51, 0.43],
  ],
  /** 滑橇：贴着地走，前头高高卷回来 */
  RUNNER: [number, number][] = [
    [-0.56, 0.055],
    [-0.42, 0.024],
    [0.1, 0.022],
    [0.4, 0.034],
    [0.6, 0.095],
    [0.71, 0.215],
    [0.69, 0.335],
    [0.6, 0.375],
    [0.535, 0.315],
    [0.565, 0.25],
    [0.615, 0.265],
  ];
const lineOf = (l: [number, number][], z: number, k = 1, tall = 1) =>
  l.map(([x, y]) => vec(x * k, y * tall, z));
/** 弯线在 x 这里多高。只问单调的那一段 */
const heightAt = (curve: T.CatmullRomCurve3, n = 90) => {
  const pts = curve.getPoints(n);
  return (x: number, top: boolean) => {
    let best = top ? -1e9 : 1e9;
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      if ((a.x - x) * (b.x - x) > 0) continue;
      const y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1e-9);
      best = top ? Math.max(best, y) : Math.min(best, y);
    }
    return best;
  };
};

/** 装的东西：礼物、一只大布袋、一捆柴。floor 是搁在多高，back 是往后挪多少 */
const cargo = (
  into: Solid,
  v: Values,
  i: number,
  detail: Detail,
  r: Dice,
  floor: number,
  K: number,
  W: number,
  back: number,
) => {
  const kind = str(v, "cargo"),
    many = num(v, "load");
  if (!many) return;
  if (kind === "sack") {
    /* 大布袋：底下坐得圆圆鼓鼓的，口上扎一道绳，袋口撒开一圈褶 */
    const k = Math.min(0.3, W * 0.62) * (0.82 + 0.09 * many),
      cloth = ink("#d8b98f"),
      light = blend(cloth, ink("#fff2d8"), 0.42),
      deep = blend(cloth, ink("#6d5260"), 0.34),
      m = place([(0.08 + back) * K, floor - 0.012, 0], i, 1, 0.05, -0.06),
      one = new Solid();
    turn(
      {
        steps: [
          [0.001, 0],
          [0.44, 0.015],
          [0.58, 0.16],
          [0.6, 0.42],
          [0.47, 0.72],
          [0.2, 0.94],
          [0.15, 0.99],
          [0.27, 1.13],
          [0.2, 1.1],
          [0.08, 0.98],
        ].map(([a, y]) => ({ r: a * k, y: y * k, edge: 0 })),
        sides: detail === 2 ? 8 : 16,
        rib: 0,
        wobble: 0.02,
        bend: (p, s, j) => {
          /* 褶子：越靠近扎口越深 */
          const f = 1 + (j % 2 ? -1 : 1) * [0, 0.01, 0.015, 0.02, 0.05, 0.1, 0.08, 0.14, 0.12, 0][s];
          p.x *= f;
          p.z *= f;
        },
        face: (n) => blend(blend(cloth, light, smooth(0, 1, n.y) * 0.7), deep, smooth(0.1, -0.9, n.y) * 0.7),
        edge: () => light,
        stuff: "plaster",
        round: 0.55,
        seed: i + 3,
        detail,
      },
      one,
    );
    into.add(one, m);
    if (detail < 2)
      wraps(into, {
        m: m.clone().multiply(place([0, 0.965 * k, 0])),
        r: 0.165 * k,
        thick: 0.055 * k,
        count: 2,
        colour: str(v, "cloth"),
        seed: i,
        detail,
      });
    /* 袋口旁边冒出来一两件 */
    if (many > 1 && detail < 2)
      gift(
        into,
        {
          x: (-0.15 + back) * K,
          y: floor,
          z: W * 0.16,
          yaw: 0.4,
          size: [W * 0.27, W * 0.24, W * 0.25],
          paper: str(v, "paper"),
          ribbon: str(v, "ribbon"),
          seed: i * 9 + 1,
        },
        { strap: 1, bow: 0.95, detail },
      );
    return;
  }
  if (kind === "wood") {
    /* 一捆柴：顺着放的圆木，摞成三角，中间捆两道绳 */
    const fat = 0.036,
      long = 0.24 * K,
      rows = many > 2 ? [4, 3, 2] : many > 1 ? [3, 2] : [3],
      ink2: WoodInk = { base: "#a97c5c", light: "#d3aa80", shade: "#7a5846" };
    for (const [y, n] of rows.entries())
      for (let k = 0; k < n; k++) {
        const z = (k - (n - 1) / 2) * fat * 2.02,
          h = floor + fat + y * fat * 1.75;
        pole(
          into,
          vec((0.02 + back) * K - long * r.of(0.94, 1.06), h, z),
          vec((0.02 + back) * K + long * r.of(0.94, 1.06), h, z),
          {
            ...{ from: fat * r.of(0.92, 1.04), colours: ink2, seed: i * 13 + y * 5 + k, detail, sides: 7 },
            ends: "both",
          },
        );
      }
    if (detail < 2)
      for (const x of [-0.55, 0.5]) {
        const high = floor + fat * (rows.length * 1.75 + 0.12),
          w = rows[0] * fat * 1.04;
        cord(
          into,
          [
            vec((0.02 + back) * K + long * x, floor + 0.004, -w - 0.004),
            vec((0.02 + back) * K + long * x, floor + fat * 1.7, -w - 0.002),
            vec((0.02 + back) * K + long * x, high, -rows[rows.length - 1] * fat * 0.7),
            vec((0.02 + back) * K + long * x, high, rows[rows.length - 1] * fat * 0.7),
            vec((0.02 + back) * K + long * x, floor + fat * 1.7, w + 0.002),
            vec((0.02 + back) * K + long * x, floor + 0.004, w + 0.004),
          ],
          { r: 0.0075, detail, rows: 14 },
        );
      }
    return;
  }
  /* 座上的礼物：前头一个大的，旁边和上面再放小的 */
  const S = Math.min(0.24, W * 0.5),
    at: [number, number, number, number][] = [
      [0.11, 0, S * 0.14, 1],
      [-0.12, 0, -S * 0.36, 0.72],
      [0.09, 1, S * 0.12, 0.66],
      [-0.13, 0, S * 0.5, 0.52],
    ];
  for (let k = 0; k < many; k++) {
    const [x, top, z, size] = at[k],
      w = S * size,
      cream = str(v, "ribbon"),
      g: Gift = {
        x: (x + back) * K,
        y: floor + (top ? S * 0.95 : 0),
        z,
        yaw: r.of(-0.4, 0.4) + k * 0.3,
        size: [w, w * [0.95, 1.1, 0.7, 0.8][k], w * 0.94],
        paper: k % 2 ? cream : str(v, "paper"),
        ribbon: k % 2 ? str(v, "cloth") : cream,
        seed: i * 9 + k,
      };
    gift(into, g, { strap: 1, bow: 0.95, detail });
  }
};
/** 平板小雪橇、方木箱雪橇：两条滑橇上几块横板，前头一根绳子拉着 */
const plainSled = (
  into: Solid,
  v: Values,
  i: number,
  detail: Detail,
  c: { wood: WoodInk; panel: WoodInk; pale: WoodInk; curl: number },
) => {
  const K = num(v, "long"),
    W = num(v, "wide"),
    fat = num(v, "thick"),
    lift = num(v, "lift"),
    deck = 0.15 + lift,
    box = str(v, "form") === "box",
    r = dice(i * 53 + 7);
  let n = i * 40;
  const one = (size: V3, m: T.Matrix4, colours: WoodInk) =>
    timber({ size, seed: ++n, bevel: 0.005, colours, detail }, m, into);
  for (const s of [1, -1]) {
    const z = s * W * 0.4;
    /* 滑橇：贴着地走，前头翘起来，一直弯到板子的高度 */
    batten(
      into,
      (
        [
          [-0.5, 0.045],
          [-0.4, 0.022],
          [0.12, 0.022],
          [0.36, 0.034],
          [0.5, 0.09],
          [0.575, 0.18],
          [0.56, 0.27],
          [0.49, 0.29],
        ] as [number, number][]
      ).map(([x, y]) => vec(x * K, y + (y > 0.05 ? lift * smooth(0.05, 0.2, y) : 0), z)),
      {
        wide: 0.04 * fat,
        thick: 0.042 * fat,
        tip: 0.8,
        bevel: 0.0055,
        colours: c.pale,
        rows: c.curl,
        seed: i * 7 + s,
        detail,
      },
    );
    for (const x of [-0.32, 0.02, 0.32])
      one([0.044 * fat, deck, 0.036 * fat], place([x * K, deck / 2 + 0.02, z]), c.wood);
  }
  if (box) {
    /* 方木箱：底板、四面各两块横板，四角立柱。前面矮、后面高 */
    const x0 = -0.44 * K,
      x1 = 0.36 * K,
      t = 0.02;
    one(
      [W * 0.94, (x1 - x0) * 0.98, t],
      along([x0, deck + 0.02, 0], [x1, deck + 0.02, 0], [0, 1, 0]),
      c.wood,
    );
    for (const s of [1, -1])
      for (const [k, h] of [0.085, 0.085].entries())
        one(
          [h * 0.96, x1 - x0, t],
          along(
            [x0, deck + 0.07 + k * 0.088, s * W * 0.47],
            [x1, deck + 0.07 + k * 0.088, s * W * 0.47],
            [0, 0, 1],
          ),
          c.panel,
        );
    for (const [x, rows] of [
      [x0, 3],
      [x1, 2],
    ])
      for (let k = 0; k < rows; k++)
        one(
          [0.085 * 0.96, W * 0.96, t],
          along([x, deck + 0.07 + k * 0.088, -W * 0.48], [x, deck + 0.07 + k * 0.088, W * 0.48], [1, 0, 0]),
          c.panel,
        );
    for (const s of [1, -1])
      for (const [x, h] of [
        [x0, 0.32],
        [x1, 0.225],
      ])
        one([0.036 * fat, h, 0.036 * fat], place([x, deck + h / 2 - 0.01, s * W * 0.47]), c.pale);
  } else {
    /* 平板：五块长条木板，中间高出来的那块刷了颜色 */
    const many = 5;
    for (let k = 0; k < many; k++) {
      const z = (k - (many - 1) / 2) * W * 0.19,
        mid = k === 2;
      one(
        [W * 0.17, K * (mid ? 0.98 : 0.86) * r.of(0.98, 1.02), 0.024],
        along([-0.46 * K, deck + 0.022, z], [(mid ? 0.5 : 0.4) * K, deck + 0.022, z], [0, 1, 0]),
        k % 2 ? c.pale : c.panel,
      );
    }
    for (const x of [-0.32, 0.3])
      one(
        [0.05 * fat, W * 0.9, 0.028],
        along([x * K, deck, -W * 0.45], [x * K, deck, W * 0.45], [0, 1, 0]),
        c.wood,
      );
  }
  /* 前头一根横木，两边拴着拉绳，绳子耷拉在地上 */
  const y = 0.27 + lift * 0.9;
  one(
    [0.03 * fat, W * 0.92, 0.03 * fat],
    along([0.53 * K, y, -W * 0.46], [0.53 * K, y, W * 0.46], [0, 1, 0]),
    c.wood,
  );
  cord(
    into,
    [
      vec(0.54 * K, y, -W * 0.34),
      vec(0.66 * K, y - 0.09, -W * 0.36),
      vec(0.8 * K, 0.016, -W * 0.2),
      vec(0.9 * K, 0.012, W * 0.06),
      vec(0.8 * K, 0.016, W * 0.26),
      vec(0.66 * K, y - 0.09, W * 0.36),
      vec(0.54 * K, y, W * 0.34),
    ],
    { r: 0.0085, detail, rows: 22 },
  );
};

/** 雪橇：两条卷头的滑橇托着船形的座厢，红垫子；座上还能放两件礼物 */
export const sleigh: Asset = {
  id: "sleigh",
  name: "雪橇",
  group: "prop",
  place: "point",
  span: SPAN,
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "swan",
      options: [
        ["swan", "船形座厢"],
        ["box", "方木箱"],
        ["flat", "平板小雪橇"],
      ],
      roam: ["flat", "swan", "swan", "swan", "box", "flat"],
    },
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.75,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.84, 1.2],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.26,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.36, 0.52],
    },
    {
      t: "num",
      key: "lift",
      name: "离地多高",
      min: 0,
      max: 0.3,
      step: 0.01,
      at: 0.07,
      u: "米",
      d: 2,
      roam: [0.02, 0.13],
    },
    {
      t: "num",
      key: "thick",
      name: "木条多粗",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.35],
    },
    {
      t: "sel",
      key: "cargo",
      name: "装着什么",
      at: "gifts",
      options: [
        ["gifts", "礼物"],
        ["sack", "一只大布袋"],
        ["wood", "一捆柴"],
      ],
      roam: ["gifts", "wood", "gifts", "sack"],
    },
    {
      t: "num",
      key: "load",
      name: "座上几件礼物",
      min: 0,
      max: 4,
      step: 1,
      at: 2,
      u: "件",
      d: 0,
      roam: [0.7, 4],
    },
    { t: "tog", key: "back", name: "有靠垫", at: true, roam: 0.7 },
    {
      t: "col",
      key: "hull",
      name: "车厢的面",
      at: BARE,
      roam: [BARE, BARE, "#c4705f", "#7b9c80", "#7f9dbb", "#e3d6bd"],
    },
    {
      t: "col",
      key: "cloth",
      name: "垫子",
      at: "#d3685a",
      roam: ["#d3685a", "#6f9384", "#d9a95c", "#d3685a", "#7f94bd"],
    },
    {
      t: "col",
      key: "paper",
      name: "礼物",
      at: "#6f9f70",
      roam: ["#6f9f70", "#87a7c9", "#d8795f", "#e3bb6a"],
    },
    { t: "col", key: "ribbon", name: "丝带", at: "#f3dcb2" },
    ...woodKnobs({ base: "#c0895c", light: "#e0b184", shade: "#8e5f47" }),
  ],
  staging: { as: ["hero", "near"], mood: ["winter", "festival"], wide: 0.7 },
  pieces: (v) =>
    looks(
      "sleigh",
      v,
      (l, i, detail) => {
        const into = l.solid,
          r = dice(i * 61 + 3),
          K = num(v, "long"),
          W = num(v, "wide"),
          fat = num(v, "thick"),
          lift = num(v, "lift"),
          wood = woodOf(v),
          /* 座厢的板深一点，扶手和滑橇浅一点，轮廓就跳出来了 */
          hue = str(v, "hull"),
          form = str(v, "form"),
          panel: WoodInk =
            hue === BARE
              ? {
                  base: "#" + blend(ink(wood.base), ink(wood.shade), 0.42).getHexString(),
                  light: "#" + blend(ink(wood.light), ink(wood.base), 0.5).getHexString(),
                  shade: wood.shade,
                }
              : {
                  base: hue,
                  light: "#" + blend(ink(hue), ink("#fff2dc"), 0.32).getHexString(),
                  shade: "#" + blend(ink(hue), ink("#5b4660"), 0.4).getHexString(),
                },
          pale: WoodInk = {
            base: "#" + blend(ink(wood.base), ink(wood.light), 0.32).getHexString(),
            light: wood.light,
            shade: wood.base,
          },
          rows = (n: number) => [n, Math.round(n * 0.6), Math.round(n * 0.34)][detail],
          /* 带卷头的两样，远处也要多切几段，不然卷儿会折成锯齿 */
          curl = [40, 30, 24][detail],
          up = (p: T.Vector3[]) => p.map((q) => q.add(vec(0, lift, 0))),
          hull = new Curve(up(lineOf(HULL, 0, K))),
          rail = new Curve(up(lineOf(RAIL, 0, K))),
          low = heightAt(hull),
          high = heightAt(rail);
        if (form !== "swan") {
          plainSled(into, v, i, detail, { wood, panel, pale, curl });
          cargo(
            into,
            v,
            i,
            detail,
            r,
            form === "box" ? 0.2 + lift : 0.185 + lift,
            K,
            W,
            form === "flat" ? -0.08 : -0.1,
          );
          into.tone((p) => ({ open: 0.6 + 0.4 * smooth(0, 0.12, p[1]) }));
          return;
        }
        for (const s of [1, -1]) {
          const z = (s * W) / 2;
          batten(into, lineOf(RUNNER, z * 0.86, K), {
            wide: 0.042 * fat,
            thick: 0.044 * fat,
            tip: 0.62,
            bevel: 0.0055,
            colours: pale,
            rows: curl,
            seed: i * 7 + s + 2,
            detail,
          });
          batten(into, up(lineOf(RAIL, z, K)), {
            wide: 0.044 * fat,
            thick: 0.04 * fat,
            tip: 0.66,
            bevel: 0.0055,
            colours: pale,
            rows: curl,
            seed: i * 7 + s + 12,
            detail,
          });
          /* 侧板：上沿跟着扶手，下沿跟着底，肚子往外鼓一点 */
          const n = rows(20),
            thin = 0.012,
            x0 = -0.475 * K,
            x1 = 0.462 * K,
            tall = detail === 2 ? 1 : 3;
          for (const side of [1, -1]) {
            const grid = Array.from({ length: n + 1 }, (_, a) => {
              const x = x0 + ((x1 - x0) * a) / n,
                [y0, y1] = [low(x, false), Math.max(low(x, false) + 0.004, high(x, true) + 0.006)];
              return Array.from({ length: tall + 1 }, (_, b) => {
                const t = b / tall,
                  y = y0 + (y1 - y0) * t,
                  out = s * side,
                  /* 前后两头收平，和弯板的边对得上，中间才不漏缝 */
                  belly = Math.sin(Math.PI * t) * 0.014 * smooth(0, 0.18, Math.min(a, n - a) / n),
                  c = blend(ink(panel.base), ink(panel.light), t * 0.75).multiplyScalar(side > 0 ? 1 : 0.86);
                return into.put(
                  {
                    p: [x, y, z + s * (belly + side * thin)],
                    n: [0, 0.18, out * 0.98],
                    ink: c,
                    skin: [y + side * 0.3, x],
                    open: side > 0 ? 1 : 0.55 + 0.45 * t,
                  },
                  "wood",
                  i * 3 + side + 5,
                );
              });
            });
            for (let a = 0; a < n; a++)
              for (let b = 0; b < tall; b++) {
                const q = [grid[a][b], grid[a + 1][b], grid[a + 1][b + 1], grid[a][b + 1]];
                if (s * side < 0) q.reverse();
                into.quad(q[0], q[1], q[2], q[3]);
              }
          }
          /* 撑脚：前后各一根，稍稍往外撇 */
          for (const x of [-0.27, 0.2])
            timber(
              {
                size: [0.05 * fat, 0.16 + lift, 0.036 * fat],
                seed: i * 11 + Math.round(x * 100) + s,
                bevel: 0.004,
                colours: wood,
                detail,
              },
              along([x * K, 0.03, z * 0.86], [(x + 0.02) * K, 0.235 + lift, z * 0.8], [0, 0, 1]),
              into,
            );
        }
        /* 船形的底：一整块弯板。两边顶到侧板里，后背和侧板之间不留缝 */
        batten(into, up(lineOf(HULL, 0, K)), {
          wide: W + 0.02,
          thick: 0.024,
          bevel: 0.003,
          colours: panel,
          rows: rows(20),
          seed: i * 5 + 40,
          detail,
        });
        /* 前后两根横木，压住弯板的上沿 */
        for (const [x, y] of [
          [-0.475, 0.7],
          [0.478, 0.5],
        ])
          timber(
            {
              size: [0.036 * fat, W + 0.02, 0.036 * fat],
              seed: i * 13 + Math.round(y * 10),
              bevel: 0.005,
              colours: pale,
              detail,
            },
            along([x * K, y + lift, -W / 2 - 0.01], [x * K, y + lift, W / 2 + 0.01], [1, 0, 0]),
            into,
          );
        /* 垫子：坐垫后沿停在靠垫底下，不能伸到弯板外头去 */
        const seat = 0.3 + lift;
        pad(
          into,
          place([-0.085 * K, seat, 0], 0, 1, 0, 0.02),
          [0.37 * K, 0.1, W - 0.07],
          str(v, "cloth"),
          i + 1,
          detail,
        );
        if (on(v, "back"))
          pad(
            into,
            place([Math.max(-0.352 * K, 0.052 - 0.4 * K), seat + 0.175, 0], 0, 1, 0, Math.PI / 2 + 0.16),
            [0.27, 0.085, W - 0.08],
            str(v, "cloth"),
            i + 2,
            detail,
          );
        cargo(into, v, i, detail, r, seat + 0.045, K, W, 0);
        into.tone((p) => ({ open: 0.6 + 0.4 * smooth(0, 0.12, p[1]) }));
      },
      LOOKS,
    ),
  lay(site, v) {
    const K = num(v, "long"),
      W = num(v, "wide"),
      lift = num(v, "lift");
    return stand(site, SPAN, {
      puts: [{ piece: ((site.seed % LOOKS) + LOOKS) % LOOKS, m: new T.Matrix4() }],
      feet: [{ x: 0.04 * K, z: 0, rx: 0.62 * K, rz: W * 0.56, bare: 0.05, dark: 0.4 }],
      blocks:
        str(v, "form") === "swan"
          ? [
              { t: "slab", x: 0, z: 0, rx: 0.5 * K, rz: W * 0.5, yaw: 0, top: 0.4 + lift },
              { t: "slab", x: -0.42 * K, z: 0, rx: 0.1, rz: W * 0.5, yaw: 0, top: 0.7 + lift },
            ]
          : [{ t: "slab", x: -0.03 * K, z: 0, rx: 0.48 * K, rz: W * 0.5, yaw: 0, top: 0.2 + lift }],
    });
  },
};

export default rooted(sleigh, { box: (v) => [num(v, "long") * 0.62, num(v, "wide") / 2 + 0.02] });
