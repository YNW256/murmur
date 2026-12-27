import type * as T from "three";
import { blend, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Knob,
  type Lamp,
  type Put,
  type Values,
} from "../../engine/things/types";
import { lantern, railing, steps } from "./bits";
import { BARE, type Build, colour, house, LOWER, metres, plot, rad, roams, steep, STONE } from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { hemBox } from "./hem";
import { dome, seatDome } from "./roof";
import { box, corral, loft, slab, timber, turned, vec, wooden, type Wrap } from "./slab";
import { boards, plinth, SIDES, stoneInk, woodInk } from "./wall";

const PAPER = "#fff0d2";
/** 糊着纸的格子窗：下面一截木板，上面一格一格。夜里纸会透出灯光 */
const screen = (
  into: Solid,
  wrap: Wrap,
  o: {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    skirt: number;
    cell: number;
    wood: WoodInk;
    seed: number;
    detail: Detail;
    plain?: boolean;
  },
) => {
  const { x0, x1, y0, y1, detail, wood } = o,
    far = detail === 2,
    w = x1 - x0;
  if (w < 0.08) return;
  const low = y0 + o.skirt,
    paper = ink(PAPER),
    t = 0.013;
  slab(into, wrap, {
    stuff: "glow",
    face: paper,
    rim: box(x0, x1, low, y1),
    from: -0.004,
    thick: 0.004,
    bevel: 0,
    soft: 0,
    thin: true,
    open: (_, y) => 0.98 - 0.16 * smooth(y1 - 0.12, y1, y),
  });
  if (o.skirt > 0.02) {
    if (far || o.plain)
      slab(into, wrap, {
        ...wooden(wood, 0.4),
        rim: box(x0, x1, y0, low),
        from: -0.004,
        thick: 0.012,
        bevel: 0,
        thin: true,
      });
    else boards(into, wrap, { x0, x1, y0, top: () => low, wide: 0.15, colours: wood, seed: o.seed, detail });
  }
  const bar = (a: number, b: number, c: number, d: number, level: boolean, k: number, thick = 0.014) =>
      slab(into, wrap, {
        ...wooden(wood, 0.4 + ((k * 7) % 5) * 0.08, 0.1),
        rim: box(a, b, c, d),
        level,
        from: -0.002,
        thick,
        bevel: far ? 0 : 0.003,
        thin: far,
        seed: o.seed + k,
      }),
    cols = Math.max(1, Math.round(w / o.cell)),
    rows = Math.max(1, Math.round((y1 - low) / (o.cell * 1.1)));
  if (!far || cols > 1)
    for (let i = 1; i < (far ? 2 : cols); i++) {
      const x = x0 + (w * i) / (far ? 2 : cols);
      bar(x - t / 2, x + t / 2, low, y1, false, i);
    }
  for (let j = 1; j < (far ? 2 : rows); j++) {
    const y = low + ((y1 - low) * j) / (far ? 2 : rows);
    bar(x0, x1, y - t / 2, y + t / 2, true, j + 20, 0.012);
  }
  /* 四边的框 */
  const f = 0.032;
  bar(x0, x0 + f, y0, y1, false, 41, 0.026);
  bar(x1 - f, x1, y0, y1, false, 42, 0.026);
  bar(x0 + f, x1 - f, y1 - f, y1, true, 43, 0.026);
  if (o.skirt > 0.02) bar(x0 + f, x1 - f, low - f / 2, low + f / 2, true, 44, 0.028);
};

const COVER: CoverSpec = { at: "tile", size: 0.25, thick: 0.09, cool: true, dye: { roof: "#8d949d" } };
const roofOf = (v: Values) =>
  coverOf(v, COVER, {
    w: num(v, "wide") + num(v, "over") * 1.5,
    d: num(v, "deep") + num(v, "over") * 1.5,
    pitch: rad(v, "pitch"),
  });
type Mood = "open" | "half" | "shut";
/** 小茶亭：木台上四根柱，灰蓝的瓦顶往四角微微翘起，格子窗糊着纸，里头摆一张矮桌 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    floor = num(v, "floor"),
    H = floor + num(v, "tall"),
    over = num(v, "over"),
    post = 0.085,
    lift = num(v, "curl"),
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(STONE),
    cover = roofOf(v),
    slate = cover.colour,
    { size } = cover,
    /* 筒瓦拱得高，垂脊也要粗一点才压得住 */
    unit = cover.unit * (cover.form === "pan" ? 1.5 : 1),
    X = W / 2 - post / 2,
    Z = D / 2 - post / 2,
    kind = str(v, "kind"),
    mood: Mood = kind === "mix" ? (["half", "shut", "open", "half", "shut"] as const)[look] : (kind as Mood),
    way = look % 2 ? -1 : 1,
    two = on(v, "double") || look === 3,
    ridge = Math.max(0, (W - D) / 2),
    peak = (Math.min(W, D) / 2 + over) * Math.tan(rad(v, "pitch")),
    /* 坡面正好压在檐梁上，檐口垂在梁外面 */
    plan = {
      wide: W / 2 + over,
      deep: D / 2 + over,
      square: 9,
      rise: peak,
      round: -0.34,
      ridge,
      droop: -lift,
    },
    skin = seatDome(plan, X, 0, H + 0.03 + 0.034),
    crest = skin.at(0, 0.999).y + (cover.form ? 0 : cover.thick * 0.5),
    /* 两层顶：上面那层坐在一圈矮墙上，矮墙从下面的坡上长出来 */
    neck = Math.min(W, D) * 0.23,
    base2 = skin.under(neck, neck) - 0.03,
    small = dome({
      eave: skin.under(neck, 0) + 0.12 + (cover.form ? 0 : cover.thick * 0.8),
      wide: neck + 0.17,
      deep: neck + 0.17,
      square: 9,
      rise: peak * 0.62,
      round: -0.34,
      droop: -lift * 0.7,
    }),
    /** 上层那圈矮墙里头的瓦看不见，不铺 */
    seen = (p: Put) => !two || Math.max(Math.abs(p.m.elements[12]), Math.abs(p.m.elements[14])) > neck - 0.07,
    head = two ? small.at(0, 0.999).y : crest,
    /** 上层那顶瓦小一点，草薄一点 */
    less = { ...cover, size: Math.min(size, 0.21), thick: cover.thick * 0.8 },
    ribbed = { curl: 0.105 },
    roof = domed(cover, {
      skin,
      seed: look + 2,
      wood,
      nu: [44, 32, 8],
      nt: [5, 5, 3],
      ridge: two ? 0 : ridge,
      ribs: { from: two ? 0.68 : 0.95, thick: unit * 0.2, ...ribbed },
    }),
    upper = domed(less, {
      skin: small,
      seed: look + 12,
      wood,
      nu: [44, 28, 8],
      nt: [4, 4, 2],
      ribs: { from: 0.95, thick: unit * 0.16, ...ribbed },
    }),
    gapW = mood === "half" ? W * 0.5 : W * 0.9,
    gapX = mood === "half" ? way * (X - post / 2 - gapW / 2) : 0,
    lamps: Lamp[] = [];
  if (mood !== "open") {
    lamps.push({ x: 0, y: floor + 0.3, z: D / 2 + 0.1, r: 0.7, colour: "#ffce85", power: 0.8 });
    for (const s of [-1, 1])
      lamps.push({ x: s * (W / 2 + 0.09), y: floor + 0.34, z: 0, r: 0.6, colour: "#ffce85", power: 0.7 });
  }
  const lit = on(v, "lamp"),
    hang = [-1, 1].map((s) => ({ x: s * (W / 2 + over * 0.42), y: H - 0.1, z: D / 2 + over * 0.42 }));
  if (lit) for (const h of hang) lamps.push({ ...h, r: 0.7, colour: "#ffc06a", power: 1 });
  return {
    parts: [...roof.puts.filter(seen), ...(two ? upper.puts : [])],
    feet: [
      ...plot(W + 0.06, D + 0.06, BARE),
      { x: gapX, z: D / 2 + 0.22, rx: 0.26, rz: 0.24, bare: 0.09, lush: LOWER, dark: 0.15, door: true },
    ],
    blocks: [
      { t: "slab", x: 0, z: 0, rx: W / 2, rz: D / 2, yaw: 0, top: floor },
      ...[-1, 1].flatMap((a) =>
        [-1, 1].map((b): Block => ({ t: "post", x: a * X, z: b * Z, r: post * 0.7, top: H })),
      ),
      ...(mood === "shut" ? [{ t: "post" as const, x: 0, z: 0, r: Math.min(W, D) * 0.48, top: H }] : []),
    ],
    hem: [hemBox(W + 0.08, D + 0.08, [{ x: gapX, z: D / 2 + 0.05, r: 0.27 }])],
    lamps,
    *body(into, detail, leafy) {
      into.zone = "trim";
      const far = detail === 2,
        l = { solid: into, leafy },
        seed = look * 13,
        bar = (a: T.Vector3, b: T.Vector3, wide: number, tall: number, k: number) =>
          timber(into, [a, b], { wide, tall, colours: wood, seed: seed + k, bevel: far ? 0 : undefined });
      /* 台基：石头墩，上面一圈木梁，铺着地板 */
      plinth(into, {
        w: W - 0.02,
        d: D - 0.02,
        top: Math.max(0.05, floor - 0.06),
        colours: stone,
        seed: look + 3,
        detail,
      });
      yield;
      loft(
        into,
        [-0.2, floor - 0.012].map((y) => corral(W - 0.05, D - 0.05, 0.01, y, 1)),
        { stuff: "wood", ink: () => (far ? ink(wood.base) : ink(wood.shade).multiplyScalar(0.8)), lid: true },
      );
      for (const s of [-1, 1]) {
        bar(
          vec(-W / 2 - 0.05, floor - 0.03, s * (D / 2)),
          vec(W / 2 + 0.05, floor - 0.03, s * (D / 2)),
          0.08,
          0.075,
          s + 2,
        );
        bar(
          vec(s * (W / 2), floor - 0.031, -D / 2),
          vec(s * (W / 2), floor - 0.031, D / 2),
          0.08,
          0.073,
          s + 6,
        );
      }
      if (!far)
        boards(
          into,
          (x, y) => ({ o: vec(x, floor - 0.018, -y), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
          {
            x0: -W / 2 + 0.05,
            x1: W / 2 - 0.05,
            y0: -D / 2 + 0.05,
            top: () => D / 2 - 0.05,
            wide: 0.14,
            colours: wood,
            seed: look + 4,
            detail,
          },
        );
      steps(into, {
        x: gapX,
        z: D / 2 + 0.02,
        wide: 0.4,
        tall: Math.max(0.05, floor - 0.03),
        count: far ? 1 : Math.min(3, Math.max(1, Math.round(floor / 0.085))),
        tread: 0.12,
        colours: stone,
        seed: look + 3,
        detail,
      });
      /* 柱子、柱顶的梁 */
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          bar(vec(a * X, floor - 0.01, b * Z), vec(a * X, H + 0.02, b * Z), post, post, a + b * 3 + 20);
      for (const s of [-1, 1]) {
        bar(vec(-W / 2 - 0.05, H - 0.005, s * Z), vec(W / 2 + 0.05, H - 0.005, s * Z), 0.065, 0.075, s + 30);
        bar(vec(s * X, H - 0.012, -D / 2 - 0.05), vec(s * X, H - 0.012, D / 2 + 0.05), 0.065, 0.075, s + 34);
      }
      /* 四面：前面开着，或者一半是格子窗，或者两扇推拉门 */
      const y0 = floor + 0.006,
        y1 = H - 0.045,
        cell = num(v, "cell"),
        skirt = Math.min(0.17, (y1 - y0) * 0.32),
        both = (wrap: Wrap, x0: number, x1: number, seed: number, skirtH = skirt) => {
          const one = { x0, x1, y0, y1, skirt: skirtH, cell, wood, seed, detail };
          screen(into, wrap, one);
          if (far) return;
          /* 里面那一面：敞着的时候看得见 */
          screen(
            into,
            (x, y) => {
              const f = wrap(-x, y);
              return {
                o: f.o.addScaledVector(f.N, -0.02),
                X: f.X.clone().negate(),
                Y: f.Y,
                N: f.N.clone().negate(),
              };
            },
            { ...one, x0: -x1, x1: -x0, plain: true, detail: 1, cell: cell * 1.6 },
          );
        };
      SIDES(W - post, D - post).forEach(({ wrap, long }, k) => {
        const L = long / 2 - post / 2;
        if (k === 0) {
          if (mood === "half") {
            const edge = gapX - (way * gapW) / 2;
            both(wrap, Math.min(-way * L, edge), Math.max(-way * L, edge), seed + 50);
            bar(vec(edge, floor, Z), vec(edge, H, Z), post * 0.8, post * 0.8, 51);
          } else if (mood === "shut") {
            /* 两扇推拉门，一扇在前一扇在后，中间叠着一点 */
            both(wrap, -L, 0.02, seed + 52, skirt * 0.8);
            both(
              (x, y) => {
                const f = wrap(x, y);
                return { ...f, o: f.o.addScaledVector(f.N, 0.026) };
              },
              -0.02,
              L,
              seed + 54,
              skirt * 0.8,
            );
          }
          return;
        }
        if (mood === "open" && k !== 2) {
          const a = wrap(-L, 0).o,
            b = wrap(L, 0).o;
          if (far) bar(a.setY(floor + 0.2), b.setY(floor + 0.2), 0.04, 0.07, k);
          else
            railing(into, a, b, {
              low: floor + 0.06,
              high: floor + 0.22,
              posts: Math.max(2, Math.round(long / 0.16)),
              wood,
              seed: seed + k * 9,
              detail,
            });
          return;
        }
        both(wrap, -L, L, seed + k * 7 + 60);
      });
      yield;
      /* 里头：矮桌、茶壶、两只坐垫 */
      if (mood !== "shut" && !far) {
        const tx = mood === "half" ? way * W * 0.12 : 0,
          tz = -D * 0.1;
        bar(vec(tx - 0.15, floor + 0.12, tz), vec(tx + 0.15, floor + 0.12, tz), 0.2, 0.026, 80);
        for (const a of [-1, 1])
          bar(vec(tx + a * 0.11, floor, tz), vec(tx + a * 0.11, floor + 0.11, tz), 0.14, 0.03, 82 + a);
        const pot = ink("#8fb0a4"),
          shine = blend(pot, ink("#fff6e0"), 0.45);
        turned(
          into,
          [
            [0.024, 0],
            [0.043, 0.016],
            [0.046, 0.034],
            [0.03, 0.054],
            [0.012, 0.058],
            [0.014, 0.07],
            [0, 0.074],
          ],
          12,
          {
            stuff: "tile",
            m: place([tx - 0.02, floor + 0.133, tz - 0.01]),
            ink: (_, n) => blend(pot, shine, Math.max(0, n.y)),
          },
        );
        for (const a of [-1, 1])
          turned(
            into,
            [
              [0.012, 0],
              [0.021, 0.024],
              [0.015, 0.024],
              [0, 0.012],
            ],
            9,
            { stuff: "tile", m: place([tx + a * 0.09, floor + 0.133, tz + 0.045]), ink: () => shine },
          );
        for (const a of [-1, 1]) {
          const cloth = ink(a > 0 ? "#d98a76" : "#93a98f");
          turned(
            into,
            [
              [0, 0],
              [0.075, 0.004],
              [0.092, 0.02],
              [0.08, 0.038],
              [0, 0.044],
            ],
            12,
            {
              stuff: "plaster",
              m: place([tx + a * 0.26, floor + 0.002, tz + 0.02], 0.4),
              ink: (_, n) => blend(cloth, ink("#fff0dc"), Math.max(0, n.y) * 0.22),
            },
          );
        }
      }
      /* 屋顶 */
      yield* roof.body(l, detail);
      if (!far) {
        /* 檐下一排椽头 */
        for (let k = 0; k < 4; k++) {
          const yaw = (k * Math.PI) / 2,
            s = Math.sin(yaw),
            c = Math.cos(yaw),
            long = k % 2 ? D : W,
            deep = k % 2 ? W : D,
            n = Math.max(3, Math.round(long / 0.17));
          for (let i = 0; i < n; i++) {
            const x = (long * 0.94 * (i + 0.5)) / n - long * 0.47,
              P = (out: number) => {
                const px = s * out + c * x,
                  pz = c * out - s * x;
                return vec(px, skin.under(px, pz) - 0.052, pz);
              };
            timber(into, [P(deep / 2 - 0.02), P(deep / 2 + over * 0.45), P(deep / 2 + over * 0.86)], {
              wide: 0.034,
              tall: 0.036,
              colours: wood,
              seed: seed + k * 9 + i,
              open: () => 0.8,
            });
          }
        }
      }
      yield;
      const tone = {
        base: slate,
        light: "#" + blend(ink(slate), ink("#fff2e0"), 0.32).getHexString(),
        shade: slate,
      };
      if (ridge > 0.05 && !two && cover.form)
        timber(into, [vec(-ridge - 0.02, crest + 0.02, 0), vec(ridge + 0.02, crest + 0.02, 0)], {
          wide: size * 0.36,
          tall: size * 0.4,
          bevel: size * 0.1,
          colours: tone,
          seed: 4,
        });
      /* 檐梁和坡底之间的空当，拿一圈木板补上 */
      loft(
        into,
        [
          corral(W - post, D - post, 0.004, H, 2),
          corral(W - post, D - post, 0.004, H, 2).map((p) => p.setY(skin.under(p.x, p.z) - 0.022)),
        ],
        { stuff: "wood", ink: () => blend(ink(wood.base), ink(wood.shade), 0.25), open: () => 0.75 },
      );
      if (two) {
        loft(
          into,
          [
            corral(neck * 2, neck * 2, 0.006, base2 - 0.12, 2),
            corral(neck * 2, neck * 2, 0.006, 0, 2).map((p) => p.setY(small.under(p.x, p.z) - 0.02)),
          ],
          { stuff: "wood", ink: () => ink(wood.base), open: () => 0.8 },
        );
        yield* upper.body(l, detail);
      }
      /* 宝顶：一个方座，一颗圆球 */
      for (const x of ridge > 0.05 && !two ? [-ridge, ridge] : cover.kind === "turf" ? [] : [0]) {
        const b = ink(slate),
          pale = ink(tone.light);
        turned(
          into,
          [
            [0.078, -0.03],
            [0.084, 0.012],
            [0.07, 0.03],
            [0.034, 0.036],
            [0.04, 0.052],
            [0.058, 0.082],
            [0.056, 0.112],
            [0.036, 0.138],
            [0, 0.148],
          ],
          far ? 6 : 14,
          {
            stuff: "tile",
            m: place([x, head + 0.01, 0]),
            ink: (_, n) => blend(b, pale, Math.max(0, n.y) * 0.8),
          },
        );
      }
      if (lit)
        for (const h of hang) {
          lantern(into, [h.x, h.y, h.z], { wood, seed: look, detail });
          if (!far)
            bar(vec(h.x, h.y + 0.08, h.z), vec(h.x, skin.under(h.x, h.z) - 0.02, h.z), 0.01, 0.01, 90);
        }
    },
  };
};
export const teahouse = house({
  id: "tea-house",
  name: "小茶亭",
  staging: { as: ["hero", "mid"], mood: ["east"], wide: 1.05 },
  knobs: [
    roams(metres("wide", "多宽", 0.8, 1.9, 1.12, 0.02), [0.96, 1.66]),
    roams(metres("deep", "多深", 0.8, 1.7, 1.06, 0.02), [0.94, 1.3]),
    roams(metres("tall", "柱子多高", 0.5, 1.1, 0.74, 0.02), [0.66, 0.92]),
    roams(metres("floor", "台子多高", 0.06, 0.4, 0.17, 0.01), [0.1, 0.32]),
    roams(metres("over", "屋檐伸多远", 0.1, 0.4, 0.24, 0.01), [0.18, 0.33]),
    roams(metres("curl", "檐角翘多高", 0, 0.24, 0.1, 0.01), [0.02, 0.2]),
    ...coverKnobs(COVER),
    roams(steep(38, 24, 54), [29, 48]),
    roams(metres("cell", "窗格多大", 0.06, 0.2, 0.105, 0.005), [0.08, 0.16]),
    {
      t: "sel",
      key: "kind",
      name: "四面怎么围",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["half", "半开"],
        ["open", "敞着"],
        ["shut", "关着门"],
      ],
      roam: ["mix", "half", "open", "shut"],
    },
    { t: "tog", key: "double", name: "都是两层顶", at: false, roam: 0.35 },
    { t: "tog", key: "lamp", name: "檐下两盏灯", at: true, roam: 0.7 },
    {
      ...colour("wood", "木头", "#a9755a"),
      roam: ["#a9755a", "#a9755a", "#8b6352", "#bd6f55", "#c39a74", "#94786a"],
    } as Knob,
  ],
  /* 青瓦那一路：偏灰，最多带一点红褐 */
  dyes: { roof: null, wood: null },
  build,
  parts: (v) => coverPieces(roofOf(v), 0.55),
});

export default teahouse;
