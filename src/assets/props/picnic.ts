import * as T from "three";
import { sew } from "../../engine/kit/pane";
import { blend, dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail, type Foot, type Piece } from "../../engine/things/types";
import { turned } from "../houses/slab";
import { cushion } from "./extras";
import { baguette, bottle, cheese, loaf, melon } from "./goods";
import { timber, woodKnobs, woodLook, woodOf } from "./parts";
import { fruit } from "./round";
import { turn, warp } from "./turn";

/** 拼布里另外两块的颜色 */
const PATCH = ["#ecc98a", "#a9bfa8"];
/** 方格子挤进圆里：四角收进去，边上的格子跟着弯 */
const disc = (a: number, b: number): [number, number] => {
  const [u, w] = [a * 2 - 1, b * 2 - 1];
  return [(u * Math.sqrt(1 - (w * w) / 2) + 1) / 2, (w * Math.sqrt(1 - (u * u) / 2) + 1) / 2];
};

/** 藤编篮子：一格一格深浅相间，上面一道弯提手，里面装着果子或者面包 */
const basket = (v: Parameters<Asset["pieces"]>[0], i: number, detail: Detail, bread: boolean): Lump => {
  const l = lump(),
    r = dice(i * 137 + 9),
    plain = detail === 2,
    R = 0.13,
    H = 0.15,
    sides = plain ? 8 : 16,
    rows = plain ? 2 : 4,
    wood = woodOf(v),
    look = woodLook(wood, 0.003, i + 1),
    base = ink("#dcae7c"),
    pale = ink("#eec597"),
    deep = ink("#ba8a60"),
    band = (r0: number, y: number, tall: number, fat: number) =>
      turn(
        {
          steps: [
            { r: r0 - fat, y },
            { r: r0 + fat * 0.7, y },
            { r: r0 + fat, y: y + tall * 0.5, edge: 0 },
            { r: r0 + fat * 0.7, y: y + tall },
            { r: r0 - fat, y: y + tall },
            { r: r0 - fat, y },
          ],
          sides: plain ? 8 : 12,
          rib: 0.002,
          wobble: 0.01,
          face: look.face,
          edge: look.edge,
          stuff: "wood",
          round: 0.5,
          seed: i + 4,
          detail,
        },
        l.solid,
      );
  turn(
    {
      steps: Array.from({ length: rows + 1 }, (_, k) => ({
        r: R * (0.8 + 0.2 * (k / rows)),
        y: (H * k) / rows,
      })),
      sides,
      rib: 0.0035,
      wobble: 0.01,
      /* 编出来的格子：一格压上来，一格压下去 */
      face: (_n, p) => {
        const a = Math.round((Math.atan2(p.z, p.x) / 6.2832) * sides - 0.5),
          k = Math.floor((p.y / H) * rows);
        return (a + k) % 2 ? pale : base;
      },
      edge: () => deep,
      open: (p) => 0.75 + 0.25 * smooth(0, 0.04, p.y),
      stuff: "plaster",
      round: 0.5,
      seed: i + 1,
      detail,
    },
    l.solid,
  );
  band(R * 1.0, H - 0.006, 0.026, 0.013);
  band(R * 0.82, 0, 0.02, 0.01);
  /* 提手 */
  const one = new Solid(),
    path = [
      [-R, H - 0.01, 0],
      [-R * 0.92, H + 0.09, 0],
      [0, H + 0.15, 0],
      [R * 0.92, H + 0.09, 0],
      [R, H - 0.01, 0],
    ].map((p) => new T.Vector3(p[0], p[1], p[2]));
  turn(
    {
      steps: Array.from({ length: 10 }, (_, k) => ({ r: 0.0125, y: (k / 9) * 0.5, edge: 0 })),
      sides: plain ? 4 : 6,
      rib: 0.002,
      wobble: 0.02,
      face: look.face,
      edge: look.edge,
      stuff: "wood",
      stave: true,
      round: 0.4,
      seed: i + 9,
      detail,
    },
    one,
  );
  l.solid.add(warp(one, path, 0.5));
  if (bread) {
    for (let k = 0; k < 2; k++)
      baguette(l.solid, place([(k - 0.5) * 0.06, 0.03, 0.05], 0.3, 1, -0.42 + 0.08 * k, (k ? -1 : 1) * 0.3), {
        long: 0.27,
        r: 0.028,
        seed: i * 3 + k,
        detail,
      });
    for (let k = 0; k < 2; k++)
      loaf(
        l.solid,
        place([(k - 0.5) * 0.1, H - 0.045, 0.052 - k * 0.03], k * 2, 1, 0.25),
        0.055,
        i * 5 + k,
        detail,
      );
    return l;
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.2566 + r() * 0.3,
      far = k < 5 ? R * 0.52 : 0;
    fruit(
      {
        at: [Math.cos(a) * far, H - 0.05 + (k < 5 ? 0 : 0.022), Math.sin(a) * far],
        r: 0.044,
        colour: k % 3 === 1 ? "#ecb052" : str(v, "fruit"),
        seed: i * 7 + k,
        detail,
      },
      l.solid,
    );
  }
  return l;
};

/** 布的花色 */
type Pattern = "check" | "stripe" | "border" | "patch";
/** 摆的几样东西里，单独一份网格的：盘子里的吃食、瓶子杯子 */
const DISHES = {
  /** 一牙牙西瓜，躺着一片、立着两片 */ melon: (l: Lump, d: Detail) => {
    plate(l.solid, 0.1, d);
    melon(l.solid, place([-0.012, 0.088, 0.0], 0.35, 1, -0.16), 0.078, d);
    melon(l.solid, place([0.02, 0.086, -0.045], 0.1, 1, -0.3), 0.074, d);
    if (d < 2) melon(l.solid, place([0.03, 0.028, 0.055], 0.5, 1, Math.PI / 2 - 0.16), 0.066, d);
  },
  /** 奶酪和一只小面包 */ cheese: (l: Lump, d: Detail) => {
    /* 木砧板 */
    timber(
      {
        size: [0.15, 0.25, 0.016],
        seed: 5,
        bevel: 0.004,
        colours: { base: "#c99e72", light: "#e4c094", shade: "#96724f" },
        detail: d,
      },
      place([0, 0.012, 0], 0.2, 1, Math.PI / 2),
      l.solid,
    );
    cheese(l.solid, place([0.0, 0.02, -0.075], 0.55), 0.105, d);
    loaf(l.solid, place([-0.03, 0.034, 0.075], 1.2), 0.046, 3, d);
  },
  /** 一只圆蛋糕，切走了一块 */ cake: (l: Lump, d: Detail) => {
    plate(l.solid, 0.1, d);
    cakeOf(l.solid, d);
    for (let k = 0; k < (d === 2 ? 3 : 5); k++) {
      const a = -0.75 - k * 1.02;
      fruit(
        {
          at: [Math.sin(a) * 0.045, 0.086, Math.cos(a) * 0.045],
          r: 0.014,
          colour: "#e0604f",
          seed: k,
          detail: 2,
        },
        l.solid,
      );
    }
  },
  /** 一瓶果汁、两只杯子 */ drink: (l: Lump, d: Detail) => {
    bottle(l.solid, place([-0.03, 0, -0.03], 0.4), {
      tall: 0.21,
      r: 0.036,
      colour: "#dd9152",
      seed: 2,
      detail: d,
    });
    for (const [x, z] of [
      [0.055, 0.015],
      [0.0, 0.065],
    ])
      cupOf(l.solid, place([x, 0, z]), d);
  },
  /** 一顶草帽 */ hat: (l: Lump, d: Detail) => {
    hat(l.solid, place([0, 0.002, 0], 0.4), 0.125, "#d98b76", d);
  },
  /** 一只软垫 */ cushion: (l: Lump, d: Detail) => {
    cushion(l.solid, place([0, 0, 0], 0.2), {
      w: 0.25,
      d: 0.25,
      h: 0.075,
      colour: "#f6e7cc",
      stripe: "#8fb0a6",
      detail: d,
    });
  },
} as const;
type Dish = keyof typeof DISHES;
/** 摆什么：各是哪几样、摆在布的哪儿（布的半长、半宽算 1） */
const SPREADS: Record<string, [Dish, number, number][]> = {
  fruit: [],
  melon: [
    ["melon", -0.32, 0.22],
    ["drink", 0.45, 0.42],
  ],
  bread: [
    ["cheese", -0.34, 0.26],
    ["drink", 0.5, 0.36],
  ],
  cake: [
    ["cake", -0.3, 0.22],
    ["cushion", 0.42, 0.42],
  ],
  nap: [
    ["hat", -0.4, 0.3],
    ["cushion", 0.42, 0.34],
  ],
};
/** 白盘子 */
const plate = (into: Solid, r: number, d: Detail) => {
  const c = ink("#fbf1de");
  turned(
    into,
    [
      [r * 0.6, 0],
      [r, 0.012],
      [r * 0.98, 0.016],
      [r * 0.66, 0.007],
      [0, 0.007],
    ],
    [16, 11, 7][d],
    {
      stuff: "plaster",
      ink: (t, n) =>
        t > 0.6
          ? blend(c, ink("#e3cdb4"), 0.25)
          : blend(blend(c, ink("#8fb0a6"), t > 0.2 && t < 0.4 ? 0.5 : 0), ink("#d5bda6"), n.y < 0 ? 0.4 : 0),
      crisp: true,
    },
  );
};
/** 小玻璃杯，杯里有果汁 */
const cupOf = (into: Solid, m: T.Matrix4, d: Detail) =>
  turned(
    into,
    [
      [0.016, 0],
      [0.021, 0.042],
      [0.0212, 0.0424],
      [0.0225, 0.056],
      [0.019, 0.056],
      [0.018, 0.044],
      [0, 0.044],
    ],
    [9, 7, 5][d],
    {
      stuff: "plaster",
      m,
      ink: (t, n) =>
        t < 0.25
          ? blend(ink("#eba868"), ink("#fbdcae"), smooth(0.3, 1, n.x))
          : t < 0.8
            ? ink("#f2ecdf")
            : ink("#e59a55"),
    },
  );
/** 圆蛋糕，朝 +z 缺一角，看得见里头的夹心 */
const cakeOf = (into: Solid, d: Detail) => {
  const R = 0.07,
    y0 = 0.012,
    H = 0.066,
    open = 0.62,
    n = [15, 10, 6][d],
    cream = ink("#fff3e0"),
    sponge = ink("#eec07e"),
    pink = ink("#efb1a6"),
    put = (a: number, k: number, y: number, N: T.Vector3, c: T.Color) =>
      into.put(
        { p: [Math.sin(a) * R * k, y, Math.cos(a) * R * k], n: [N.x, N.y, N.z], ink: c, skin: [a, y] },
        "plaster",
        8,
      ),
    at = (i: number) => open / 2 - 0.35 + ((6.2832 - open) * i) / n,
    up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)],
      A = new T.Vector3(Math.sin(a), 0, Math.cos(a)),
      B = new T.Vector3(Math.sin(b), 0, Math.cos(b));
    /* 顶上淋一层粉的，往下淌出一圈齿 */
    const drip = H * (i % 2 ? 0.42 : 0.24);
    into.quad(
      put(a, 1, y0, A, cream),
      put(b, 1, y0, B, cream),
      put(b, 1, y0 + H - drip, B, cream),
      put(a, 1, y0 + H - drip, A, cream),
    );
    into.quad(
      put(a, 1.015, y0 + H - drip, A, pink),
      put(b, 1.015, y0 + H - drip, B, pink),
      put(b, 1.0, y0 + H, B, pink),
      put(a, 1.0, y0 + H, A, pink),
    );
    into.tri(
      put(0, 0, y0 + H, up, blend(pink, cream, 0.35)),
      put(a, 1, y0 + H, up, pink),
      put(b, 1, y0 + H, up, pink),
    );
  }
  /* 切面：两层坯子夹奶油 */
  for (const [a, s] of [
    [at(0), 1],
    [at(n), -1],
  ]) {
    const N = new T.Vector3(-Math.cos(a) * s, 0, Math.sin(a) * s);
    for (const [y, h, c] of [
      [0, 0.4, sponge],
      [0.4, 0.14, cream],
      [0.54, 0.34, sponge],
      [0.88, 0.12, pink],
    ] as [number, number, T.Color][]) {
      const q = [
        put(a, 0, y0 + H * y, N, c),
        put(a, 1, y0 + H * y, N, c),
        put(a, 1, y0 + H * (y + h), N, c),
        put(a, 0, y0 + H * (y + h), N, c),
      ];
      if (s > 0) q.reverse();
      into.quad(q[0], q[1], q[2], q[3]);
    }
  }
};
/** 一顶草帽：宽宽的檐，圆圆的顶，围一圈布带 */
export const hat = (into: Solid, m: T.Matrix4, R: number, band: string, d: Detail) => {
  const straw = ink("#ecc986"),
    pale = ink("#f8e2b0"),
    deep = ink("#bf9355"),
    e = 0.0004,
    line: [number, number, number][] = [
      [R * 0.98, 0.006, 0],
      [R, 0.012, 0],
      [R * 0.78, 0.009, 0],
      [R * 0.56, 0.013, 0],
      [R * 0.56, 0.013 + e, 1],
      [R * 0.545, R * 0.24, 1],
      [R * 0.54, R * 0.24 + e, 0],
      [R * 0.47, R * 0.46, 0],
      [R * 0.3, R * 0.56, 0],
      [0, R * 0.56, 0],
    ],
    one = new Solid(),
    cloth = ink(band);
  turned(
    one,
    line.map(([r, y]) => [r, y]),
    [20, 13, 8][d],
    {
      stuff: "plaster",
      seed: 5,
      ink: (t, n) => {
        const k = line[Math.round(t * (line.length - 1))][2];
        return k
          ? blend(cloth, ink("#fff3e2"), smooth(0.4, 1, n.x) * 0.3)
          : blend(blend(straw, pale, smooth(0.5, 1, n.y) * 0.6), deep, smooth(0.35, -0.6, n.y) * 0.5);
      },
    },
  );
  /* 帽檐一边高一边低，不是一张圆饼 */
  for (let i = 0; i < one.pos.length; i += 3) {
    const far = Math.hypot(one.pos[i], one.pos[i + 2]) / R;
    if (far > 0.6)
      one.pos[i + 1] +=
        (far - 0.6) * R * 0.22 * (0.6 + Math.sin(Math.atan2(one.pos[i + 2], one.pos[i]) * 2 + 0.6));
  }
  into.add(one, m);
};
/** 布的几对颜色：红、鼠尾草绿、灰蓝、芥末黄、丁香紫 */
const CLOTHS: [cloth: string, ground: string][] = [
  ["#e58f80", "#fff3e2"],
  ["#93b79f", "#fdf4df"],
  ["#8fafc4", "#fbf3e4"],
  ["#e5b660", "#fff5dd"],
  ["#b7a0c4", "#fdf2e6"],
  ["#e58f80", "#fff3e2"],
  ["#93b79f", "#f8e6c4"],
  ["#c98a6c", "#f6e7cc"],
];

/** 野餐布：铺在草上，放一只篮子、几样吃的。布有四种花色、方的圆的 */
export const picnic: Asset = {
  id: "picnic",
  name: "野餐布",
  group: "prop",
  place: "point",
  span: 0.65,
  deal: 24,
  staging: {
    as: ["hero", "near"],
    mood: ["garden", "camp", "valley", "village", "festival", "coast"],
    wide: 0.65,
  },
  knobs: [
    {
      t: "num",
      key: "long",
      name: "布多长",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1.05,
      u: "米",
      d: 2,
      roam: [0.95, 1.25],
    },
    {
      t: "num",
      key: "wide",
      name: "布多宽",
      min: 0.4,
      max: 1.4,
      step: 0.05,
      at: 0.8,
      u: "米",
      d: 2,
      roam: [0.75, 0.95],
    },
    {
      t: "sel",
      key: "cut",
      name: "布的形状",
      at: "square",
      options: [
        ["square", "方的"],
        ["round", "圆的"],
      ],
      roam: ["square", "square", "square", "round"],
    },
    {
      t: "sel",
      key: "pattern",
      name: "花色",
      at: "check",
      options: [
        ["check", "格子"],
        ["stripe", "条纹"],
        ["border", "素的，镶一道边"],
        ["patch", "拼布"],
      ],
      roam: ["check", "stripe", "border", "patch"],
    },
    {
      t: "num",
      key: "check",
      name: "格子多大",
      min: 0.04,
      max: 0.2,
      step: 0.005,
      at: 0.085,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.065, 0.12],
    },
    {
      t: "num",
      key: "rumple",
      name: "多皱",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.5],
    },
    { t: "tog", key: "basket", name: "放着篮子", at: true, roam: 0.9 },
    {
      t: "sel",
      key: "food",
      name: "摆着什么",
      at: "fruit",
      options: [
        ["fruit", "几颗果子"],
        ["melon", "西瓜和果汁"],
        ["bread", "面包和奶酪"],
        ["cake", "一只蛋糕"],
        ["nap", "草帽和软垫"],
      ],
      roam: ["fruit", "melon", "bread", "cake", "nap"],
    },
    { t: "num", key: "fruits", name: "几颗果子", min: 0, max: 6, step: 1, at: 3, d: 0, roam: [1, 5] },
    {
      t: "col",
      key: "cloth",
      name: "布的格子",
      at: CLOTHS[0][0],
      roam: CLOTHS.map((c) => c[0]),
      tie: "cloth",
    },
    {
      t: "col",
      key: "ground",
      name: "布的底色",
      at: CLOTHS[0][1],
      roam: CLOTHS.map((c) => c[1]),
      tie: "cloth",
    },
    { t: "col", key: "fruit", name: "果子", at: "#de6350", roam: ["#de6350", "#e9a13f", "#a9bf55"] },
    ...woodKnobs(),
  ],
  /* 三种装果子的篮子、三种装面包的、三种果子，再是一样样吃食 */
  pieces: (v) => [
    ...[false, true].flatMap((bread) =>
      Array.from({ length: 3 }, (_, i): Piece => ({
        key: `picnic-basket|${bread}|${i}|${str(v, "wood")}|${str(v, "woodShade")}|${bread ? "" : str(v, "fruit")}`,
        make: (d) => basket(v, i, d, bread),
      })),
    ),
    ...Array.from({ length: 3 }, (_, i): Piece => ({
      key: `picnic-fruit|${i}|${str(v, "fruit")}`,
      make(detail) {
        const l = lump();
        fruit(
          {
            at: [0, 0, 0],
            r: 0.045,
            colour: str(v, "fruit"),
            seed: i * 5 + 2,
            /* 果子小，离得不远就轮到“远处”那一级了，还是要看得出圆 */
            detail: detail ? 1 : 0,
          },
          l.solid,
        );
        return l;
      },
    })),
    ...(Object.keys(DISHES) as Dish[]).map((k): Piece => ({
      key: `picnic-${k}`,
      make(detail) {
        const l = lump();
        DISHES[k](l, detail);
        return l;
      },
    })),
  ],
  lay(site, v, world) {
    const r = dice(site.seed * 139 + 5),
      [x, z] = site.points[0],
      s = site.r / 0.65,
      L = num(v, "long") * s,
      W = num(v, "wide") * s,
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw),
      out = (a: number, b: number): [number, number] => [x + c * a + n * b, z - n * a + c * b],
      here = world.height(x, z),
      waves = [r() * 6.28, r() * 6.28, r() * 6.28],
      round = str(v, "cut") === "round",
      food = SPREADS[str(v, "food")],
      rumple = num(v, "rumple") * s,
      /* 布离地多高：底下压着草，微微拱起来；边和角垂一点 */
      rise = (a: number, b: number) => {
        const edge = Math.max(Math.abs(a) / L, Math.abs(b) / W) * 2;
        return (
          0.03 * s +
          0.011 *
            rumple *
            (Math.sin((a / s) * 9 + waves[0]) * Math.cos((b / s) * 7 + waves[1]) +
              0.6 * Math.sin(((a + b) / s) * 14 + waves[2])) -
          0.012 * s * smooth(0.82, 1, edge)
        );
      },
      cloth: Piece = {
        /* 布跟着地势起伏，地势改了就要重做 */
        key: `picnic-cloth|${JSON.stringify([{ ...v, fruit: 0, wood: 0, woodShade: 0 }, site, here, ...[-0.4, 0, 0.4].flatMap((a) => [-0.4, 0.4].map((b) => world.height(...out(a * L, b * W))))])}`,
        make(detail) {
          const l = lump(),
            size = num(v, "check") * s,
            odd = (q: number) => Math.max(3, Math.round(q / size / 2) * 2 + 1),
            nx = odd(L),
            nz = odd(W),
            white = ink(str(v, "ground")),
            strong = ink(str(v, "cloth")),
            half = blend(white, strong, 0.5),
            split = detail === 0 ? 2 : 1,
            pattern = str(v, "pattern") as Pattern,
            pale = blend(white, strong, 0.22),
            patches = [strong, half, white, ink(PATCH[0]), ink(PATCH[1])],
            /* 第几格是什么颜色 */
            hue = (i: number, j: number) => {
              const rim = Math.min(i, j, nx - 1 - i, nz - 1 - j);
              if (pattern === "stripe") return i % 2 ? white : i % 4 ? strong : half;
              if (pattern === "border") return rim === 1 ? strong : rim ? pale : white;
              if (pattern === "patch")
                return patches[Math.floor(r.at(400 + (i >> 1) * 13 + (j >> 1) * 7) * 5)];
              const kind = (i % 2 ? 0 : 1) + (j % 2 ? 0 : 1);
              return kind === 2 ? strong : kind ? half : white;
            },
            point = (a0: number, b0: number) => {
              /* 圆的：把方格子挤进圆里，花色跟着弯 */
              const [a, b] = round ? disc(a0, b0) : [a0, b0];
              /* 边不是笔直的 */
              const wob = 1 + 0.012 * rumple * Math.sin(b * 11 + waves[1]),
                wob2 = 1 + 0.014 * rumple * Math.sin(a * 9 + waves[0]),
                p = [(a - 0.5) * L * wob, (b - 0.5) * W * wob2] as const,
                [px, pz] = out(...p);
              return new T.Vector3(px - x, world.height(px, pz) - here + rise(...p), pz - z);
            },
            put = (a: number, b: number, colour: T.Color) => {
              const p = point(a, b),
                e = 0.02,
                q = point(a + e, b).sub(point(a - e, b)),
                w = point(a, b + e).sub(point(a, b - e)),
                m = w.cross(q).normalize();
              return l.solid.put(
                { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: colour, skin: [a * L, b * W] },
                "plaster",
                3,
              );
            };
          for (let i = 0; i < nx; i++)
            for (let j = 0; j < nz; j++) {
              const colour = hue(i, j),
                ids = Array.from({ length: (split + 1) ** 2 }, (_, k) =>
                  put(
                    (i + (k % (split + 1)) / split) / nx,
                    (j + Math.floor(k / (split + 1)) / split) / nz,
                    colour,
                  ),
                );
              for (let a = 0; a < split; a++)
                for (let b = 0; b < split; b++) {
                  const k = b * (split + 1) + a;
                  l.solid.quad(ids[k], ids[k + split + 1], ids[k + split + 2], ids[k + 1]);
                }
            }
          /* 布边：往下折一小条，看得出厚度 */
          const hem = blend(strong, white, 0.2),
            around: [number, number][] = [];
          for (let i = 0; i < nx; i++) around.push([i / nx, 0]);
          for (let j = 0; j < nz; j++) around.push([1, j / nz]);
          for (let i = nx; i > 0; i--) around.push([i / nx, 1]);
          for (let j = nz; j > 0; j--) around.push([0, j / nz]);
          around.forEach(([a, b], k) => {
            const [a1, b1] = around[(k + 1) % around.length],
              A = point(a, b),
              B = point(a1, b1),
              m = new T.Vector3((a + a1) / 2 - 0.5, 0, (b + b1) / 2 - 0.5),
              side = new T.Vector3(c * m.x + n * m.z, 0.3, -n * m.x + c * m.z).normalize(),
              low = 0.03 * s,
              q = [A, B, B.clone().setY(B.y - low), A.clone().setY(A.y - low)].map((p) =>
                l.solid.put(
                  { p: [p.x, p.y, p.z], n: [side.x, side.y, side.z], ink: hem, skin: [0, 0], edge: 1 },
                  "plaster",
                ),
              );
            l.solid.quad(q[0], q[1], q[2], q[3]);
          });
          /* 铺在草上，底下是软的：手抹过去拱起一道褶，球滚过压下去一点。压着篮子和果子的地方不动 */
          const side = site.seed % 2 ? 1 : -1,
            still = (a: number, b: number, wide: number) =>
              1 - Math.exp(-((a * a + b * b) / (wide * s) ** 2));
          sew(l.solid, 0, {
            /* 布面还是按方的量，圆边以外的角落用不上 */
            at: (a, b) => {
              const p = [(a - 0.5) * L, (b - 0.5) * W] as const,
                [px, pz] = out(...p);
              return new T.Vector3(px - x, world.height(px, pz) - here + rise(...p), pz - z);
            },
            free: (a, b) => {
              const [p, q] = [(a - 0.5) * L, (b - 0.5) * W];
              if (round && Math.hypot(a - 0.5, b - 0.5) > 0.5) return 0;
              return (
                (v.basket ? still(p - side * L * 0.17, q + W * 0.14, 0.17) : 1) *
                (num(v, "fruits") ? still(p + side * L * 0.17, q - W * 0.12, 0.15) : 1)
              );
            },
            where: (_, p) => [(c * p.x - n * p.z) / L + 0.5, (n * p.x + c * p.z) / W + 0.5],
            out: new T.Vector3(0, 1, 0),
            give: 0.8,
            deep: 0.02 * s,
            hz: 2.2,
            hush: 0.3,
            firm: 0.5,
          });
          return l;
        },
      },
      puts = [{ piece: 9 + Object.keys(DISHES).length, m: place([x, 0, z]) }],
      side = site.seed % 2 ? 1 : -1,
      set = (piece: number, a: number, b: number, size: number, sink: number) => {
        const [px, pz] = out(a, b);
        puts.push({ piece, m: place([px, rise(a, b) - sink, pz], r() * 6.28, size) });
      };
    if (v.basket)
      set((site.seed % 3) + (str(v, "food") === "bread" ? 3 : 0), side * L * 0.17, -W * 0.14, s, 0.004);
    for (const [dish, a, b] of food) {
      const [px, pz] = out((side * a * L) / 2, (b * W) / 2),
        p = [(side * a * L) / 2, (b * W) / 2] as const;
      puts.push({
        piece: 9 + (Object.keys(DISHES) as Dish[]).indexOf(dish),
        m: place([px, rise(...p) - 0.003, pz], site.yaw + r.of(-0.5, 0.5), s * 1.25),
      });
    }
    /* 摆了别的吃的，果子就少一点、挪到边上 */
    for (let k = 0; k < (food.length ? Math.min(2, num(v, "fruits")) : num(v, "fruits")); k++) {
      const a = 2.2 + k * 1.15 + r() * 0.5;
      set(
        6 + (k % 3),
        side * (food.length ? L * 0.02 : -L * 0.17) + Math.cos(a) * 0.085 * s * (1 + (k > 2 ? 1 : 0)),
        W * (food.length ? -0.24 : 0.12) + Math.sin(a) * 0.085 * s * (1 + (k > 2 ? 1 : 0)),
        s * r.of(0.9, 1.05),
        0.003,
      );
    }
    /* 布底下不长草：用一排排小圆拼出一个长方形，圆和圆要叠得够多，缝里才不会冒草 */
    const feet: Foot[] = [],
      R = 0.22 * s,
      [spanX, spanZ] = [L, W].map((q) => Math.max(0, q / 2 - R * 0.8)),
      [nx, nz] = [spanX, spanZ].map((q) => Math.max(1, Math.ceil((q * 2) / (R * 0.85))));
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const [u, w] = [(i / nx) * 2 - 1, (j / nz) * 2 - 1];
        if (round && Math.hypot(u, w) > 1.04) continue;
        const [fx, fz] = out(u * spanX, w * spanZ);
        feet.push({ x: fx, z: fz, rx: R, rz: R, lush: 0, bare: 0.015, dark: 0.3 });
      }
    const [bx, bz] = out(side * L * 0.17, -W * 0.14);
    return {
      puts,
      feet,
      blocks: v.basket ? [{ t: "post", x: bx, z: bz, r: 0.14 * s, top: 0.17 * s }] : [],
      own: [cloth],
    };
  },
};

export default picnic;
