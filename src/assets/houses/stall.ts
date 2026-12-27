import * as T from "three";
import { sew } from "../../engine/kit/pane";
import { blend, dice, ink, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import { num, on, str, type Detail, type Lamp, type Values } from "../../engine/things/types";
import { bouquet } from "../props/greens";
import { finial, lantern } from "./bits";
import { canopy } from "./cafe";
import { BARE, type Build, colour, count, house, LOWER, metres, roams, WOOD } from "./common";
import { hemBox } from "./hem";
import { leanBlocks, leanFeet, leanOn, type Lean } from "./lean";
import { flat, slab, timber, turned, vec, wooden, type XY } from "./slab";
import { boards, woodInk } from "./wall";

const STRAW = woodInk("#d6a768"),
  CREAM = "#fff0dc";
/** 布棚的颜色：第一种由人挑，另外几种跟着种子换 */
const DYES = ["#7fae9f", "#e0b060", "#8fa8c9", "#b98aa6"];

/** 一条布：顺着 line（z、y）从屋脊铺到檐口，前沿垂下一个圆边 */
export const awning = (
  into: Solid,
  o: {
    line: XY[];
    x0: number;
    x1: number;
    colour: T.Color;
    flap: number;
    first: boolean;
    last: boolean;
    seed: number;
    detail: Detail;
  },
) => {
  const { line, x0, x1, detail } = o,
    cols = detail === 2 ? 1 : detail ? 2 : 4,
    pale = blend(o.colour, ink("#fff4e0"), 0.3),
    under = blend(o.colour.clone().multiplyScalar(0.62), ink("#8a6a78"), 0.25),
    thick = 0.012,
    run = [0];
  line.forEach(
    (p, i) => i && run.push(run[i - 1] + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])),
  );
  const at = (i: number, q: number, up: number) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        /* 顺着布往下是 +z、-y，朝外就是往上 */
        way = b[0] > a[0] ? 1 : -1,
        n: XY = [(-(b[1] - a[1]) / l) * way, ((b[0] - a[0]) / l) * way],
        /* 布在两根缝线之间微微鼓起来 */
        puff =
          Math.sin(q * Math.PI) *
          0.013 *
          smooth(0, 0.3, i / (line.length - 1)) *
          smooth(1, 0.7, i / (line.length - 1));
      return {
        p: vec(x0 + (x1 - x0) * q, line[i][1] + n[1] * (up + puff), line[i][0] + n[0] * (up + puff)),
        n: vec((q - 0.5) * -0.25, n[1], n[0]).normalize(),
        way,
      };
    },
    sheet = (up: number, face: 1 | -1, tone: (t: number) => T.Color, open: number) => {
      const ids = line.map((_, i) =>
        Array.from({ length: cols + 1 }, (_, j) => {
          const s = at(i, j / cols, up);
          return into.put(
            {
              p: [s.p.x, s.p.y, s.p.z],
              n: [s.n.x * face, s.n.y * face, s.n.z * face],
              ink: tone(i / (line.length - 1)),
              skin: [s.p.x, run[i]],
              open,
            },
            "plaster",
            o.seed,
          );
        }),
      );
      for (let i = 0; i + 1 < line.length; i++)
        for (let j = 0; j < cols; j++) {
          const q = [ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]] as const,
            turn = at(i, 0, 0).way * face > 0;
          if (turn) into.quad(...q);
          else into.quad(q[3], q[2], q[1], q[0]);
        }
    };
  sheet(thick, 1, (t) => blend(o.colour, pale, 0.25 * smooth(0.75, 1, t)), 1);
  sheet(0, -1, () => under, 0.7);
  /* 棚子两头的布边 */
  for (const [edge, q, s] of [
    [o.first, 0, -1],
    [o.last, 1, 1],
  ] as const) {
    if (!edge) continue;
    for (let i = 0; i + 1 < line.length; i++) {
      const c = [at(i, q, 0), at(i + 1, q, 0), at(i + 1, q, thick), at(i, q, thick)].map(({ p }) =>
        into.put({ p: [p.x, p.y, p.z], n: [s, 0, 0], ink: pale, skin: [p.y, p.z], edge: 1 }, "plaster"),
      );
      if (s * at(i, 0, 0).way > 0) into.quad(c[3], c[2], c[1], c[0]);
      else into.quad(c[0], c[1], c[2], c[3]);
    }
  }
  if (o.flap <= 0) return;
  /* 垂下来的圆边 */
  const end = line[line.length - 1],
    way = end[0] > 0 ? 1 : -1,
    w = x1 - x0,
    m = (x0 + x1) / 2,
    h = o.flap,
    round = Math.min(h * 0.8, w * 0.5),
    bits = detail === 2 ? 3 : detail ? 5 : 9;
  slab(into, flat([way * m, end[1] + thick, end[0]], way > 0 ? 0 : Math.PI), {
    stuff: "plaster",
    face: blend(o.colour, pale, 0.12),
    edge: pale,
    side: pale,
    rim: [
      [w / 2, 0],
      [-w / 2, 0],
      ...Array.from({ length: bits + 1 }, (_, i): XY => {
        const a = Math.PI + (i / bits) * Math.PI;
        return [(Math.cos(a) * w) / 2, -(h - round) + Math.sin(a) * round];
      }),
    ],
    from: -0.004,
    thick: 0.016,
    bevel: detail === 2 ? 0 : 0.004,
    soft: 0.12,
    back: true,
    seed: o.seed,
  });
};

/** 一只草编的筐，y 是筐底 */
const basket = (into: Solid, m: T.Matrix4, r: number, h: number, detail: Detail) => {
  const c = wooden(STRAW, 0.5),
    dark = ink(STRAW.shade);
  turned(
    into,
    [
      [r * 0.74, 0],
      [r * 0.86, h * 0.34],
      [r * 0.95, h * 0.36],
      [r * 0.97, h * 0.5],
      [r * 0.9, h * 0.52],
      [r * 0.96, h * 0.8],
      [r * 1.08, h * 0.84],
      [r * 1.08, h],
      [r * 0.9, h * 1.02],
      [r * 0.86, h * 0.7],
      [0, h * 0.7],
    ],
    detail === 2 ? 7 : 14,
    { stuff: "wood", m, ink: (t, n) => (t > 0.86 ? dark : n.y > 0.5 ? c.edge : c.face) },
  );
};
/** 一颗果子：圆圆的，顶上凹下去一点，插一截梗。朝上的一面晒得浅 */
const berry = (into: Solid, at: V3, r: number, colour: string, seed: number, detail: Detail) => {
  const q = dice(seed),
    c = ink(colour).multiplyScalar(q.of(0.94, 1.05)),
    light = blend(c, ink("#ffe0a8"), 0.45),
    deep = blend(c, ink("#7a3f58"), 0.34),
    m = place(at, q() * 6.28, 1, q.of(-0.35, 0.35), q.of(-0.35, 0.35)),
    line: XY[] =
      detail === 2
        ? [
            [0, 0],
            [0.95, 0.75],
            [0.7, 1.7],
            [0, 1.75],
          ]
        : [
            [0, 0.04],
            [0.55, 0.1],
            [0.93, 0.5],
            [1, 0.98],
            [0.84, 1.48],
            [0.48, 1.78],
            [0.2, 1.78],
            [0, 1.66],
          ];
  turned(
    into,
    line.map(([x, y]): XY => [x * r, y * r]),
    detail === 2 ? 5 : detail ? 7 : 11,
    {
      stuff: "plaster",
      m,
      ink: (t, n) => blend(blend(c, light, smooth(0.1, 1, n.y) * 0.8), deep, smooth(0.5, 0.05, t) * 0.6),
    },
  );
  if (detail === 2) return;
  const a = new T.Vector3(0, r * 1.62, 0).applyMatrix4(m),
    b = new T.Vector3(r * 0.12, r * 2.12, 0).applyMatrix4(m);
  timber(into, [a, b], { wide: r * 0.17, tall: r * 0.17, colours: woodInk("#8a6a4c"), seed });
};
/** 圆面包、长面包：烤得上面深、底下浅，背上划了几刀 */
export const bread = (into: Solid, m: T.Matrix4, long: number, r: number, detail: Detail) => {
  const s = new Solid(),
    crust = ink("#cf8f52"),
    pale = ink("#f0cb92"),
    n = detail === 2 ? 4 : 8;
  turned(
    s,
    Array.from({ length: n + 1 }, (_, i): XY => {
      const a = (i / n) * Math.PI - Math.PI / 2;
      return [Math.cos(a) ** 0.8 * r || 0, Math.sin(a) * long];
    }).map(([x, y]): XY => [Math.max(0, Number.isFinite(x) ? x : 0), y]),
    detail === 2 ? 6 : 12,
    { stuff: "plaster", ink: () => crust },
  );
  /* 躺下来、压扁 */
  const lie = new Solid().add(
    s,
    new T.Matrix4().makeScale(1, 0.8, 1).multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
  );
  for (let i = 0; i < lie.pos.length; i += 3) {
    const k = smooth(r * 0.45, -r * 0.5, lie.pos[i + 1]),
      c = blend(crust, pale, k * 0.85);
    lie.ink[i] = c.r;
    lie.ink[i + 1] = c.g;
    lie.ink[i + 2] = c.b;
  }
  if (detail < 2)
    for (let i = 0; i < (long > r * 1.3 ? 3 : 1); i++) {
      const x = long > r * 1.3 ? (i - 1) * long * 0.5 : 0,
        q = Math.sqrt(Math.max(0, 1 - (x / long) ** 2)) * r * 0.8;
      slab(
        lie,
        (a, b) => {
          const z = b,
            y = Math.sqrt(Math.max(0.05, 1 - (z / Math.max(q, 0.01)) ** 2 * 0.64)) * q;
          return { o: vec(x + a + z * 0.45, y, -z), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) };
        },
        {
          stuff: "plaster",
          face: pale,
          rim: [
            [-0.006, -r * 0.56],
            [0.006, -r * 0.56],
            [0.015, 0],
            [0.006, r * 0.56],
            [-0.006, r * 0.56],
            [-0.015, 0],
          ],
          from: 0,
          thick: 0.006,
          bevel: 0,
          thin: true,
        },
      );
    }
  into.add(lie, m.clone().multiply(place([0, r * 0.72, 0])));
};
/** 一整轮奶酪，切掉一角 */
const cheese = (into: Solid, m: T.Matrix4, r: number, h: number, detail: Detail) => {
  const rind = ink("#e9b95c"),
    flesh = ink("#fbe2a0"),
    n = detail === 2 ? 7 : 16,
    gap = 0.95,
    rim: XY[] = [
      [0, 0],
      ...Array.from({ length: n + 1 }, (_, i): XY => {
        const a = gap / 2 + (i / n) * (Math.PI * 2 - gap);
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
    ];
  /* 平放：厚片的“墙面”朝上。中间那个角是凹的，分两半铺 */
  const half = Math.floor(rim.length / 2);
  for (const part of [
    [rim[0], ...rim.slice(1, half + 1)],
    [rim[0], ...rim.slice(half)],
  ]) {
    const s = new Solid();
    slab(s, (x, y) => ({ o: vec(x, 0, -y), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }), {
      stuff: "plaster",
      face: blend(flesh, rind, 0.25),
      edge: blend(flesh, ink("#fff6dc"), 0.4),
      side: rind,
      rim: part,
      thick: h,
      bevel: detail === 2 ? 0 : 0.006,
    });
    into.add(s, m);
  }
};

export type Goods =
  | "apple"
  | "lemon"
  | "bread"
  | "loaf"
  | "cabbage"
  | "pumpkin"
  | "cheese"
  | "jar"
  | "flower"
  | "plum"
  | "pear"
  | "melon";
/** 每一摊卖什么，从左到右 */
const TRADES: Goods[][] = [
  ["apple", "lemon", "loaf"],
  ["pumpkin", "cabbage", "pear"],
  ["cheese", "bread", "jar"],
  ["flower", "flower", "flower"],
  ["plum", "melon", "lemon"],
];
const FRUIT: Partial<Record<Goods, [string, number]>> = {
  apple: ["#dc5f4c", 0.042],
  lemon: ["#f0c653", 0.038],
  plum: ["#8f6a9c", 0.034],
  pear: ["#c3cd62", 0.04],
};
/** 摊上的一样东西，at 是台面上的位置，w 是它占多宽 */
export const display = (
  l: { solid: Solid; leafy: Parameters<typeof bouquet>[1]["leafy"] },
  kind: Goods,
  at: V3,
  w: number,
  seed: number,
  detail: Detail,
) => {
  const r = dice(seed * 7 + 5),
    into = l.solid,
    m = (x: number, y: number, z: number, yaw = 0) => place([at[0] + x, at[1] + y, at[2] + z], yaw),
    far = detail === 2,
    heap = FRUIT[kind];
  if (heap) {
    /* 一筐果子：底下一圈，上面叠几颗 */
    const R = Math.min(0.13, w * 0.42),
      h = 0.085,
      [c, k] = heap;
    basket(into, m(0, 0, 0), R, h, detail);
    const ring = far ? 4 : 6;
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * 6.283 + r() * 0.4;
      berry(
        into,
        [at[0] + Math.cos(a) * R * 0.6, at[1] + h * 0.72 + r() * 0.006, at[2] + Math.sin(a) * R * 0.6],
        k * r.of(0.94, 1.06),
        c,
        seed + i,
        detail,
      );
    }
    for (let i = 0; i < (far ? 1 : 3); i++) {
      const a = i * 2.094 + 0.5,
        q = far ? 0 : R * 0.27;
      berry(
        into,
        [at[0] + Math.cos(a) * q, at[1] + h * 0.72 + k * 1.25, at[2] + Math.sin(a) * q],
        k * r.of(0.96, 1.08),
        c,
        seed + i + 20,
        detail,
      );
    }
    return;
  }
  if (kind === "bread" || kind === "loaf") {
    const long = kind === "loaf" ? 0.098 : 0.066,
      q = kind === "loaf" ? 0.052 : 0.06,
      flatM = (x: number, y: number, z: number) =>
        m(x, y, z, r.of(-0.25, 0.25) + (kind === "loaf" ? 0.5 : 0));
    bread(into, flatM(-w * 0.2, 0, 0.04), long, q, detail);
    bread(into, flatM(w * 0.2, 0, 0.03), long, q, detail);
    bread(into, flatM(0, 0, -0.085), long, q, detail);
    if (!far) bread(into, flatM(0, q * 1.25, -0.01), long, q, detail);
    return;
  }
  if (kind === "cheese") {
    cheese(into, m(0, 0, 0, -1.9), Math.min(0.12, w * 0.4), 0.075, detail);
    cheese(into, m(0.012, 0.075, -0.012, -1.2), Math.min(0.09, w * 0.3), 0.06, detail);
    return;
  }
  if (kind === "pumpkin" || kind === "melon") {
    const pump = kind === "pumpkin",
      c = ink(pump ? "#e79a4e" : "#7fae62"),
      dark = blend(c, ink(pump ? "#b8653a" : "#3f7a52"), 0.75);
    for (const [x, z, k] of pump
      ? [
          [-w * 0.16, 0, 0.1],
          [w * 0.24, 0.05, 0.07],
        ]
      : [
          [-w * 0.18, 0.02, 0.092],
          [w * 0.2, -0.03, 0.088],
        ]) {
      const s = new Solid(),
        n = far ? 8 : 24,
        rows = far ? 3 : 7,
        ids: number[][] = [];
      for (let i = 0; i <= rows; i++) {
        const p = (i / rows) * Math.PI - Math.PI / 2;
        ids.push(
          Array.from({ length: n + 1 }, (_, j) => {
            const a = (j / n) * Math.PI * 2,
              rib = pump ? 0.5 + 0.5 * Math.cos(a * 8) : 0.5 + 0.5 * Math.cos(a * 6 + Math.sin(p * 6) * 0.3),
              q = Math.cos(p) * k * (pump ? 0.9 + 0.13 * rib : 1),
              y =
                Math.sin(p) *
                k *
                (pump ? 0.74 : 0.96) *
                (1 - (pump ? 0.16 * Math.exp(-((Math.cos(p) / 0.3) ** 2)) : 0)),
              N = vec(Math.cos(a) * Math.cos(p), Math.sin(p) * 1.2, Math.sin(a) * Math.cos(p)).normalize();
            return s.put(
              {
                p: [Math.cos(a) * q, y, Math.sin(a) * q],
                n: [N.x, N.y, N.z],
                ink: blend(dark, c, smooth(0.05, pump ? 0.6 : 0.5, rib)),
                skin: [a * k, y],
              },
              "plaster",
            );
          }),
        );
      }
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < n; j++) s.quad(ids[i][j + 1], ids[i][j], ids[i + 1][j], ids[i + 1][j + 1]);
      if (!far)
        timber(s, [vec(0, k * 0.55, 0), vec(0.006, k * 0.8, 0.004), vec(0.022, k * 0.98, 0.008)], {
          wide: 0.018,
          tall: 0.018,
          colours: woodInk("#8f9a5a"),
          seed: 3,
        });
      into.add(s, m(x, k * (pump ? 0.7 : 0.92), z, r() * 6));
    }
    return;
  }
  if (kind === "cabbage") {
    for (const [x, z] of far
      ? [[0, 0]]
      : [
          [-w * 0.2, 0.04],
          [w * 0.2, 0.03],
          [0, -0.09],
        ])
      bouquet(
        {
          at: vec(at[0] + x, at[1] + 0.012, at[2] + z),
          size: [0.055, 0.075, 0.055],
          leaf: 0.075,
          count: far ? 5 : 9,
          blooms: 0,
          bloom: CREAM,
          seed: seed + Math.round(x * 90),
          detail,
          ink: { deep: "#6fa370", main: "#a5cd80", light: "#d3e6a4" },
        },
        l,
      );
    return;
  }
  if (kind === "jar") {
    const honey = ink("#e8a53f"),
      glass = blend(honey, ink("#fff0c8"), 0.35),
      lid = wooden(woodInk("#dcc3a0"), 0.6);
    for (const [x, z, k] of [
      [-w * 0.24, 0.05, 1],
      [0.0, -0.05, 1.12],
      [w * 0.24, 0.045, 0.95],
    ])
      turned(
        into,
        [
          [0.036, 0],
          [0.041, 0.008],
          [0.041, 0.056],
          [0.03, 0.07],
          [0.03, 0.074],
          [0.036, 0.075],
          [0.036, 0.09],
          [0.03, 0.094],
          [0, 0.095],
        ],
        far ? 6 : 12,
        {
          stuff: "tile",
          m: place([at[0] + x, at[1], at[2] + z], 0, k),
          ink: (t) => (t > 0.6 ? lid.face : t > 0.3 ? glass : honey),
        },
      );
    return;
  }
  /* 一桶花 */
  const tub = 0.062,
    c = wooden(woodInk("#a9bdb6"), 0.5, 0.3);
  turned(
    into,
    [
      [tub * 0.8, 0],
      [tub, 0.1],
      [tub * 1.08, 0.1],
      [tub * 1.08, 0.115],
      [tub * 0.9, 0.115],
      [0, 0.1],
    ],
    far ? 7 : 12,
    { stuff: "tile", crisp: true, m: m(0, 0, 0), ink: (_, n) => (n.y > 0.5 ? c.edge : c.face) },
  );
  bouquet(
    {
      at: vec(at[0], at[1] + 0.115, at[2]),
      size: [Math.min(0.095, w * 0.34), 0.075, 0.088],
      leaf: 0.062,
      count: far ? 6 : 14,
      blooms: far ? 5 : 9,
      bloom: ["#e8786f", "#f0bb4a", "#b57fc9", "#ef93a8"][Math.floor(seed / 9) % 4],
      seed,
      detail,
    },
    l,
  );
};

/** 集市小摊：四根木柱撑着一张条纹布棚，前沿垂一排圆边；木台上摆着今天要卖的 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 61 + 23),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    table = num(v, "table"),
    wood = woodInk(str(v, "wood")),
    post = 0.092,
    X = W / 2 - post / 2,
    /* 柱子前后在哪，台子从哪到哪，布棚往前伸到哪 */
    zf = D * 0.2,
    zb = -D * 0.5,
    t0 = zf + post * 0.5,
    t1 = t0 + D * 0.46,
    eave = t1 + num(v, "over"),
    rise = num(v, "rise"),
    /** 两面坡的棚，还是后高前低一整片 */ lean = str(v, "tent") === "lean",
    /** 一把大圆伞，当中一根柱子 */ umb = str(v, "tent") === "umbrella",
    mid = (t0 + zb) / 2 + 0.06,
    zr = lean ? zb - 0.02 : (zf + zb) / 2 - D * 0.04,
    ridge = H + rise,
    span = W + 0.2,
    n = num(v, "stripes"),
    dye = on(v, "vary") && look ? DYES[look - 1] : str(v, "cloth"),
    lit = on(v, "lamp"),
    lampX = umb ? 0 : (look % 2 ? 1 : -1) * (X - 0.02),
    lampZ = umb ? mid + 0.14 : eave - 0.16,
    droop = (a: number, b: number, z0: number, z1: number, sag: number, bits: number): XY[] =>
      Array.from({ length: bits + 1 }, (_, i): XY => {
        const t = i / bits;
        return [z0 + (z1 - z0) * t, a + (b - a) * t - sag * Math.sin(t * Math.PI) * (1.1 - 0.4 * t)];
      }),
    lamps: Lamp[] = lit ? [{ x: lampX, y: H - 0.2, z: lampZ, r: 0.9, colour: "#ffc873", power: 1.3 }] : [];
  /* 摊子旁边堆着的：麻袋、木桶、草捆 */
  const props: Lean[] = on(v, "clutter")
    ? [
        {
          kind: (["sacks", "barrel", "bales", "barrel", "sacks"] as const)[look],
          x: (look % 2 ? -1 : 1) * (W / 2 + (on(v, "wheels") ? 0.34 : 0.24)),
          z: zb + 0.02,
          yaw: 0,
          wide: 0.44,
        },
      ]
    : [];
  return {
    parts: [],
    feet: [
      ...leanFeet(props),
      {
        x: 0,
        z: (t1 + zb) / 2,
        rx: W * 0.52,
        rz: (t1 - zb) * 0.5,
        bare: BARE,
        lush: LOWER,
        dark: 0.32,
        hull: "box",
      },
      { x: 0, z: (t1 + t0) / 2, rx: W * 0.52, rz: 0.2, bare: BARE, lush: LOWER, dark: 0.4 },
      { x: 0, z: t1 + 0.2, rx: W * 0.36, rz: 0.2, bare: 0.1, lush: LOWER, dark: 0, door: true },
    ],
    blocks: [
      ...leanBlocks(props),
      ...[-0.36, -0.12, 0.12, 0.36].map((k) => ({
        t: "post" as const,
        x: W * k,
        z: (t0 + t1) / 2,
        r: Math.max(0.12, (t1 - t0) / 2),
        top: table,
      })),
      ...(umb ? [0] : [-1, 1]).map((s) => ({
        t: "post" as const,
        x: s * X,
        z: umb ? mid : zb,
        r: post * 0.7,
        top: H,
      })),
    ],
    hem: [
      hemBox(
        W,
        t1 - zb,
        [
          { x: 0, z: t1 + 0.05, r: W * 0.24 },
          { x: 0, z: zb, r: W * 0.3 },
        ],
        [0, (t1 + zb) / 2],
      ),
    ],
    lamps,
    *body(into, detail, leafy) {
      const far = detail === 2,
        bar = (a: T.Vector3, b: T.Vector3, wide: number, tall: number, k: number, colours = wood) =>
          timber(into, [a, b], { wide, tall, colours, seed: look * 11 + k, bevel: far ? 0 : undefined });
      /* 布棚 */
      const front = droop(ridge, H - 0.03, zr, eave, 0.055, far ? 2 : detail ? 5 : 8),
        back = droop(ridge, H + 0.02, zr, zb - 0.14, 0.03, far ? 1 : detail ? 3 : 5),
        dyed = ink(dye),
        plain = ink(CREAM);
      if (umb) {
        /* 伞比台子宽一圈，伞骨从柱子上斜着撑出去 */
        const R = Math.max(W * 0.52, (t1 - zb) * 0.6) + num(v, "over"),
          peak = H + rise + 0.08,
          one = new Solid();
        canopy(one, {
          r: R,
          y: H - 0.02,
          rise: rise + 0.1,
          flap: num(v, "flap"),
          n: n + (n % 2),
          a: dye,
          b: CREAM,
          bulge: 0.35,
          detail,
        });
        into.add(one, place([0, 0, mid]));
        bar(vec(0, -0.06, mid), vec(0, peak, mid), 0.07, 0.07, 2);
        finial(into, [0, peak - 0.02, mid], 0.055, "ball", wood, detail);
        if (!far)
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            bar(
              vec(0, H - 0.16, mid),
              vec(Math.sin(a) * R * 0.62, H + rise * 0.34, mid + Math.cos(a) * R * 0.62),
              0.022,
              0.022,
              60 + i,
            );
          }
      }
      for (const [line, flap] of umb
        ? []
        : lean
          ? ([[front, num(v, "flap")]] as const)
          : ([
              [front, num(v, "flap")],
              [back, num(v, "flap") * 0.7],
            ] as const)) {
        const from = into.pos.length / 3,
          [z0, z1] = [line[0][0], line[line.length - 1][0]];
        for (let i = 0; i < n; i++) {
          const x0 = -span / 2 + (span * i) / n;
          awning(into, {
            x0,
            x1: x0 + span / n,
            colour: i % 2 ? plain : dyed,
            first: i === 0,
            last: i === n - 1,
            seed: look * 5 + i,
            detail,
            line,
            flap,
          });
        }
        /* 前后两面各缝成一整块：屋脊上绷着，棚沿搭在横杆上，中间兜风，垂边跟着抖 */
        sew(into, from, {
          at: (u, t) => {
            const x = t * (line.length - 1),
              k = Math.min(line.length - 2, Math.floor(x)),
              [a, b] = [line[k], line[k + 1]];
            return vec((u - 0.5) * span, a[1] + (b[1] - a[1]) * (x - k), a[0] + (b[0] - a[0]) * (x - k));
          },
          free: (u, t) =>
            Math.max(0.3 * smooth(0.75, 1, t), Math.sin(Math.PI * t)) *
            (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) ** 0.6),
          where: (_, p) => [p.x / span + 0.5, (p.z - z0) / (z1 - z0)],
          out: vec(0, 1, 0),
          give: 1,
          hz: 2,
          hush: 0.14,
          belly: 0.022,
        });
      }
      /* 屋脊是一根圆木，两头露出来 */
      const log = woodInk(str(v, "wood"));
      if (!umb)
        turned(
          into,
          [
            [0, -span / 2 - 0.075],
            [0.034, -span / 2 - 0.075],
            [0.042, -span / 2 - 0.066],
            [0.042, span / 2 + 0.066],
            [0.034, span / 2 + 0.075],
            [0, span / 2 + 0.075],
          ],
          far ? 6 : 12,
          {
            stuff: "wood",
            crisp: true,
            m: place([0, ridge - 0.026, zr], 0, 1, 0, -Math.PI / 2),
            ink: (_, m) => (Math.abs(m.x) > 0.8 ? ink(log.light) : ink(log.base)),
          },
        );
      /* 架子 */
      for (const s of umb ? [] : [-1, 1]) {
        bar(vec(s * X, -0.06, zf), vec(s * X, H + 0.0, zf), post, post, s + 2);
        bar(vec(s * X, -0.06, zb), vec(s * X, lean ? ridge - 0.05 : H + 0.02, zb), post, post, s + 5);
        bar(vec(s * X, H - 0.03, zb - 0.06), vec(s * X, H - 0.03, zf + 0.06), 0.055, 0.065, s + 8);
        if (!lean) bar(vec(s * X, H - 0.02, zr), vec(s * X, ridge - 0.05, zr), 0.055, 0.055, s + 11);
        if (far) continue;
        /* 从前柱斜着挑出去，托住前面的棚沿 */
        bar(vec(s * X, H - 0.26, zf + 0.02), vec(s * X, H - 0.045, eave - 0.05), 0.045, 0.05, s + 14);
        for (const z of [zf, zb])
          bar(vec(s * X, H - 0.17, z), vec(s * (X - 0.15), H - 0.03, z), 0.04, 0.045, s + z * 9 + 17);
      }
      if (!umb) {
        bar(vec(-X - 0.05, H - 0.02, zf), vec(X + 0.05, H - 0.02, zf), 0.055, 0.065, 21);
        bar(vec(-X - 0.05, H - 0.01, zb), vec(X + 0.05, H - 0.01, zb), 0.055, 0.065, 22);
      }
      if (!far && !umb)
        bar(
          vec(-span / 2 + 0.03, H - 0.05, eave - 0.02),
          vec(span / 2 - 0.03, H - 0.05, eave - 0.02),
          0.028,
          0.028,
          23,
        );
      /* 木台：前面一排竖板，上面一块厚台面 */
      const L = W + 0.04;
      for (const [yaw, long, off, at] of [
        [0, L - 0.06, t1 - 0.03, 0],
        [Math.PI / 2, t1 - t0 - 0.05, L / 2 - 0.03, (t0 + t1) / 2],
        [-Math.PI / 2, t1 - t0 - 0.05, L / 2 - 0.03, (t0 + t1) / 2],
      ] as const) {
        const wrap = flat([Math.sin(yaw) * off, 0, yaw ? at : off], yaw);
        if (far)
          slab(into, wrap, {
            ...wooden(wood, 0.4),
            rim: [
              [-long / 2, -0.05],
              [long / 2, -0.05],
              [long / 2, table - 0.03],
              [-long / 2, table - 0.03],
            ],
            from: -0.02,
            thick: 0.03,
            bevel: 0,
          });
        else
          boards(into, wrap, {
            x0: -long / 2,
            x1: long / 2,
            y0: -0.05,
            top: () => table - 0.03,
            wide: 0.21,
            colours: wood,
            seed: look + yaw * 3 + 7,
            detail,
            open: (_, y) => 0.62 + 0.38 * smooth(0, 0.2, y),
          });
      }
      if (!far) {
        /* 台子里头垫一块深色，板缝里才不透光 */
        bar(
          vec(-L / 2 + 0.05, table / 2, (t0 + t1) / 2),
          vec(L / 2 - 0.05, table / 2, (t0 + t1) / 2),
          t1 - t0 - 0.08,
          table - 0.06,
          31,
          {
            ...wood,
            base: wood.shade,
            light: wood.shade,
          },
        );
        for (const s of [-1, 1])
          bar(
            vec(s * (L / 2 - 0.035), -0.05, t1 - 0.025),
            vec(s * (L / 2 - 0.035), table - 0.02, t1 - 0.025),
            0.06,
            0.06,
            33 + s,
          );
        bar(vec(-L / 2 + 0.03, 0.06, t1 - 0.012), vec(L / 2 - 0.03, 0.06, t1 - 0.012), 0.03, 0.05, 36);
      }
      yield;
      bar(
        vec(-L / 2 - 0.025, table, (t0 + t1) / 2),
        vec(L / 2 + 0.025, table, (t0 + t1) / 2),
        t1 - t0 + 0.05,
        0.05,
        37,
        woodInk("#" + blend(ink(str(v, "wood")), ink("#ffe2b8"), 0.22).getHexString()),
      );
      /* 货：按台面多宽摆几堆 */
      const goods = TRADES[look],
        many = num(v, "goods"),
        each = (L - 0.12) / Math.max(1, many);
      for (let i = 0; i < many; i++)
        display(
          { solid: into, leafy },
          goods[i % goods.length],
          [
            -L / 2 + 0.06 + each * (i + 0.5) + r.at(70 + i) * 0.02,
            table + 0.024,
            (t0 + t1) / 2 + (i % 2 ? -0.012 : 0.012),
          ],
          each,
          look * 40 + i * 9 + 1,
          detail,
        );
      yield;
      if (on(v, "wheels")) {
        /* 推着走的摊子：两侧各一只大轮，后面伸出两根车把 */
        const R = table * 0.5,
          pale = woodInk("#cfa67a");
        for (const s of [-1, 1]) {
          turned(
            into,
            [
              [0, -0.02],
              [R, -0.02],
              [R, 0.02],
              [R * 0.86, 0.022],
              [R * 0.84, 0.004],
              [R * 0.26, 0.004],
              [R * 0.24, 0.034],
              [0, 0.036],
            ],
            far ? 9 : 20,
            {
              stuff: "wood",
              crisp: true,
              m: place([s * (L / 2 + 0.035), R, (t0 + t1) / 2], 0, 1, 0, (-s * Math.PI) / 2),
              ink: (t) => ink(t > 0.5 && t < 0.75 ? wood.shade : t > 0.2 && t < 0.5 ? pale.light : pale.base),
            },
          );
          if (!far)
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI + 0.3,
                [y, z] = [Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86],
                x = s * (L / 2 + 0.05),
                m = (t0 + t1) / 2;
              bar(vec(x, R - y, m - z), vec(x, R + y, m + z), 0.03, 0.022, 60 + k + s * 4, pale);
            }
          bar(
            vec(s * (X - 0.06), table - 0.1, t0),
            vec(s * (X - 0.06), table - 0.02, zb - 0.3),
            0.045,
            0.05,
            70 + s,
          );
        }
      }
      if (!umb && on(v, "bunting") && !far) {
        /* 棚沿下拉一串小三角旗 */
        const tri = Math.max(5, Math.round(span / 0.15)),
          z = eave + 0.012,
          y = (x: number) => H - num(v, "flap") - 0.035 - 0.05 * (1 - ((2 * x) / span) ** 2),
          tones = ["#e6b65c", "#8fae9c", "#d9826c", "#8fa7c0", "#f0dcc0"];
        for (let i = 0; i < tri; i++) {
          const x = -span / 2 + (span * (i + 0.5)) / tri,
            w = (span / tri) * 0.42;
          slab(into, flat([0, 0, z], 0), {
            stuff: "plaster",
            face: ink(tones[(i + look) % tones.length]),
            rim: [
              [x, y(x) - w * 2.1],
              [x + w, y(x + w)],
              [x - w, y(x - w)],
            ],
            from: -0.002,
            thick: 0.004,
            bevel: 0,
            back: true,
            thin: true,
            flat: true,
          });
        }
        timber(
          into,
          Array.from({ length: 9 }, (_, i) => {
            const x = span * (i / 8 - 0.5);
            return vec(x, y(x) + 0.002, z);
          }),
          { wide: 0.009, tall: 0.009, bevel: 0, colours: woodInk("#d3a57a"), seed: 3 },
        );
      }
      if (on(v, "clutter")) leanOn({ solid: into, leafy }, props, look, detail);
      if (lit)
        lantern(into, [lampX, H - 0.2, lampZ], { wood, seed: look, detail, back: umb ? 0.1 : undefined });
      if (lit && !far && !umb)
        bar(vec(lampX, H - 0.12, lampZ), vec(lampX, H - 0.045, lampZ), 0.01, 0.01, 41, woodInk("#d3a57a"));
    },
  };
};
export const stall = house({
  id: "market-stall",
  name: "集市小摊",
  staging: { as: ["near", "mid"], mood: ["town", "festival", "village", "farm"], wide: 0.95, most: 2 },
  knobs: [
    roams(metres("wide", "多宽", 0.8, 2.2, 1.24, 0.02), [0.94, 1.8]),
    roams(metres("deep", "多深", 0.5, 1.2, 0.84, 0.02), [0.7, 1]),
    roams(metres("tall", "柱子多高", 0.7, 1.4, 0.92, 0.02), [0.82, 1.1]),
    roams(metres("table", "台子多高", 0.25, 0.6, 0.41, 0.01), [0.36, 0.48]),
    roams(metres("rise", "棚顶多高", 0.05, 0.5, 0.26, 0.01), [0.14, 0.42]),
    {
      t: "sel",
      key: "tent",
      name: "棚子的样子",
      zone: "roof",
      at: "tent",
      options: [
        ["tent", "两面坡"],
        ["lean", "后高前低"],
        ["umbrella", "一把大伞"],
      ],
      roam: ["tent", "lean", "umbrella"],
    },
    roams(metres("over", "棚子伸多远", 0.04, 0.4, 0.16, 0.01), [0.08, 0.28]),
    roams(metres("flap", "垂边多长", 0, 0.2, 0.12, 0.005), [0.05, 0.17]),
    roams(count("stripes", "几道条纹", 3, 13, 7), [5, 11]),
    roams(count("goods", "摆几堆货", 0, 6, 3), [2, 5]),
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.6 },
    { t: "tog", key: "wheels", name: "带轮子", zone: "whole", at: false, roam: 0.4 },
    {
      t: "tog",
      key: "bunting",
      name: "一串小旗",
      zone: "roof",
      at: false,
      roam: 0.4,
      needs: { key: "tent", is: ["tent", "lean"] },
    },
    { t: "tog", key: "clutter", name: "旁边堆着的东西", at: false, roam: 0.6 },
    { t: "tog", key: "vary", name: "布的颜色换着来", at: true },
    colour("cloth", "布棚", "#e07f69"),
    colour("wood", "木头", WOOD),
  ],
  build,
});

export default stall;
