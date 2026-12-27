import * as T from "three";
import { blend, ink, lump, smooth, type Lump } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, on, str, type Detail, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { chimney, finial, stoop } from "./bits";
import { wallOf } from "./clad";
import {
  BARE,
  BUILT,
  colour,
  count,
  house,
  lampAt,
  LOWER,
  metres,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
  type Build,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, spireAt, type CoverSpec } from "./cover";
import { doorGlow, doorLamp } from "./extras";
import { fitKnobs, fitOf, glaze, type Pane } from "./fit";
import { door, doorSize, SURROUND } from "./openings";
import { dome } from "./roof";
import { flat, loft, slab, turned, vec, type Wrap, type XY } from "./slab";
import { doorInk, stoneInk } from "./wall";

const COVER: CoverSpec = { at: "tile", size: 0.2, thick: 0.1, range: [0.14, 0.32] };
const roofOf = (v: Values) => coverOf(v, COVER);
type Boot = {
  /** 靴筒的半宽（左右）、半深（前后），多高 */ a: number;
  b: number;
  tall: number;
  /** 脚背多高，鞋头伸出多远 */ foot: number;
  toe: number;
};
/** 靴子在 y 这么高的一圈：鞋头朝 +x。从上往下看逆时针，n 个点 */
const ringOf = (g: Boot, y: number, n: number, grow = 0): T.Vector3[] => {
  const h = Math.min(1, Math.max(0, y / g.foot)),
    /* 鞋头：贴地最长，到脚背收回到靴筒 */
    out =
      y < g.foot * 1.25
        ? g.toe *
          Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / (g.foot * 1.25)) ** 2.6)) *
          (1 - 0.1 * smooth(0.1, 0, y))
        : 0,
    ankle = 1 - 0.1 * Math.exp(-(((y - g.foot * 1.2) / 0.16) ** 2)) + 0.12 * smooth(g.foot * 1.4, g.tall, y),
    x0 = -g.a * ankle - 0.035 * smooth(0.3, 0, y),
    x1 = g.a * ankle + out,
    cx = (x0 + x1) / 2,
    ax = (x1 - x0) / 2 + grow,
    bz = g.b * ankle * (1 + 0.1 * (1 - h)) + grow;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2,
      s = Math.sin(t),
      c = Math.cos(t),
      k = 2.5,
      q = 1 / (Math.abs(s) ** k + Math.abs(c) ** k) ** (1 / k),
      /* 鞋头那边宽一点、圆一点，鞋腰收进去 */
      along = s * q,
      waist =
        out > 0.1 ? 1 + 0.1 * smooth(0.2, 0.9, along) - 0.13 * Math.exp(-(((along - 0.02) / 0.3) ** 2)) : 1;
    return vec(cx + along * ax, y, c * q * bz * waist);
  });
};
/** 靴面上某一处：朝 +z 那一面，x 是左右，y 是离地多高 */
const faceZ =
  (g: Boot, side: 1 | -1): Wrap =>
  (x, y) => {
    const near = (yy: number, xx: number) => {
        const l = ringOf(g, yy, 72);
        let z = 0;
        for (let i = 0; i < l.length; i++) {
          const p = l[i],
            q = l[(i + 1) % l.length];
          if (p.z * side < 0 || (p.x - xx) * (q.x - xx) > 0 || Math.abs(p.x - q.x) < 1e-6) continue;
          z = Math.max(z, Math.abs(p.z + ((q.z - p.z) * (xx - p.x)) / (q.x - p.x)));
        }
        return z;
      },
      X = x * side,
      z = near(y, X),
      dy = (near(y + 0.03, X) - near(y - 0.03, X)) / 0.06,
      dx = (near(y, X + 0.03) - near(y, X - 0.03)) / 0.06,
      N = vec(-dx, -dy, side).normalize(),
      Y = vec(0, 1, side * dy).normalize();
    return { o: vec(X, y, side * z), X: Y.clone().cross(N).normalize(), Y, N };
  };
/** 靴子屋：一只大皮靴立在草里，靴口上扣着一顶小屋顶；鞋跟这边开门，鞋头上开一扇圆窗，鞋带松松地系着 */
const build = (v: Values, look: number): Build => {
  const g: Boot = {
      a: num(v, "wide") / 2,
      b: num(v, "wide") * 0.5,
      tall: num(v, "tall"),
      foot: num(v, "foot"),
      toe: num(v, "toe"),
    },
    way = look % 2 ? -1 : 1,
    skin = wallOf(v, { at: "plaster" }, "plaster"),
    fit = fitOf(v, skin),
    { stone, wood } = skin,
    leather = ink(str(v, "leather")),
    sole = 0.075,
    H = g.tall,
    cover = roofOf(v),
    over = 0.17,
    top = g.a * 1.02,
    skirt = dome({
      eave: H + 0.05,
      wide: top + over,
      deep: g.b * 1.02 + over,
      square: 2,
      rise: (top + over) * Math.tan(rad(v, "pitch")),
      round: -0.1,
    }),
    roof = domed(cover, { skin: skirt, seed: look + 2, wood, nu: [26, 16, 12], nt: [4, 4, 3] }),
    { wide: doorW, tall: doorH } = doorSize(fit.door, 0.3, Math.min(0.52, H * 0.46), 0.38),
    front = faceZ(g, 1),
    back = faceZ(g, -1),
    /* 门在鞋跟这边：直直地立着，后面垫实 */
    doorX = -g.a * 0.1,
    doorZ = Math.max(front(doorX, 0.1).o.z, front(doorX, doorH).o.z) + 0.012,
    /* 靴筒上的窗：在脚背上面、翻边下面的正中 */
    c0 = H - num(v, "cuff-tall"),
    upY = (Math.max(g.foot * 1.36, doorH + SURROUND) + c0) / 2,
    upSize = Math.min(0.17, (c0 - Math.max(g.foot * 1.3, doorH + 0.06)) * 0.66),
    toeX = g.a + g.toe * 0.4,
    pane = (
      on: Wrap,
      x: number,
      y: number,
      size: number,
      k: number,
      kind = fit.pane ?? ("round" as const),
    ): Pane => {
      const q = on(x, y),
        /* 靴筒上的立着放，鞋头上的跟着皮面往后仰 */
        N = kind === "round" && y < g.foot ? q.N : q.N.clone().setY(0).normalize(),
        p = y < g.foot ? q : { o: q.o, N, Y: vec(0, 1, 0), X: vec(N.z, 0, -N.x) },
        plane: Wrap = (u, w) => ({ ...p, o: p.o.clone().addScaledVector(p.X, u).addScaledVector(p.Y, w) });
      return { on: plane, x: 0, y: 0, kind, size, seed: look + k };
    },
    panes: Pane[] = [
      pane(front, toeX, g.foot * 0.5, Math.min(0.17, g.foot * 0.42), 1, "round"),
      ...(upSize > 0.08 ? [pane(front, g.a * 0.08, upY, upSize, 2)] : []),
      ...(upSize > 0.08 ? [pane(back, g.a * 0.1, upY, upSize, 3)] : []),
      ...(num(v, "windows") > 3 ? [pane(back, -toeX, g.foot * 0.5, 0.15, 4, "round")] : []),
    ].slice(0, Math.max(0, Math.round(num(v, "windows")))),
    flip = way < 0,
    glow = on(v, "porch-lamp")
      ? { x: doorX - doorW / 2 - 0.12, y: doorH * 0.98, z: doorZ - 0.05 }
      : undefined,
    stack = { x: -g.a * 0.34, z: -g.b * 0.36 },
    peak = skirt.at(0, 0.999).y + cover.rise,
    turnX = (x: number) => (flip ? -x : x),
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(0, 0),
          x = q.o.x + q.N.x * 0.07,
          face = Math.atan2(q.N.x, q.N.z);
        return { ...lampAt(turnX(x), q.o.y, q.o.z + q.N.z * 0.07), face: flip ? -face : face };
      }),
      ...(glow ? [{ ...doorGlow(glow), x: turnX(glow.x) }] : []),
    ],
    long = g.a + g.toe,
    /* 左右两种朝向：镜像一下，鞋头就朝另一边 */
    mirror = new T.Matrix4().makeScale(flip ? -1 : 1, 1, 1);
  return {
    parts: roof.puts.map((p) =>
      flip
        ? {
            ...p,
            m: new T.Matrix4()
              .makeScale(-1, 1, 1)
              .multiply(p.m)
              .multiply(new T.Matrix4().makeScale(-1, 1, 1)),
          }
        : p,
    ),
    feet: [
      {
        x: turnX((long - g.a) / 2),
        z: 0,
        rx: (long + g.a) / 2,
        rz: g.b * 1.04,
        bare: BARE,
        lush: LOWER,
        dark: 0.5,
        hull: "box",
      },
      {
        x: turnX(doorX),
        z: doorZ + 0.18,
        rx: doorW * 0.72,
        rz: doorW * 0.44,
        bare: 0.09,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: g.b, top: H },
      { t: "post", x: turnX(g.a + g.toe * 0.45), z: 0, r: g.b * 0.96, top: g.foot },
      { t: "post", x: turnX((g.a + g.toe * 0.45) / 2), z: 0, r: g.b * 0.9, top: g.foot },
    ],
    hem: [
      {
        line: ringOf(g, 0.02, 20, 0.05).map((p): XY => [turnX(p.x), p.z]),
        gaps: [{ x: turnX(doorX), z: doorZ, r: doorW / 2 + SURROUND + 0.02 }],
      },
    ],
    lamps,
    vents: on(v, "stack") ? [{ x: turnX(stack.x), y: peak + 0.12, z: stack.z, r: 0.05 }] : undefined,
    *body(into, detail, leafy) {
      const { solid, leafy: soft } = yield* craft(detail);
      into.add(solid, flip ? mirror : undefined);
      leafy.add(soft, flip ? mirror : undefined);
    },
  };
  function* craft(detail: Detail): Generator<void, Lump> {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      n = far ? 16 : detail ? 28 : 44,
      pale = blend(leather, ink("#ffe9cc"), 0.3),
      deep = blend(leather.clone().multiplyScalar(0.72), ink("#6d4a56"), 0.22),
      hide = (p: T.Vector3) =>
        blend(
          blend(leather, deep, 0.5 * smooth(0.22, 0.05, p.y)),
          pale,
          0.4 * smooth(g.foot * 0.7, g.foot, p.y) * smooth(g.a, g.a + 0.12, p.x),
        );
    into.zone = "wall";
    /* 靴身 */
    const ys = far
      ? [sole, g.foot * 0.55, g.foot, g.foot * 1.2, H * 0.7, H + 0.08]
      : [
          sole,
          0.14,
          g.foot * 0.42,
          g.foot * 0.66,
          g.foot * 0.84,
          g.foot * 0.98,
          g.foot * 1.1,
          g.foot * 1.2,
          g.foot * 1.27,
          g.foot * 1.5,
          H * 0.66,
          H * 0.84,
          H + 0.08,
        ];
    loft(
      into,
      ys.map((y) => ringOf(g, y, n)),
      { stuff: "plaster", ink: hide, open: (p) => 0.7 + 0.3 * smooth(0.02, 0.3, p.y), seed: 3 },
    );
    yield;
    /* 鞋底：深色一圈，鞋跟再厚一截 */
    into.zone = "base";
    const rubber = ink("#7a5d50"),
      edge = blend(rubber, ink("#e7cba6"), 0.5);
    loft(
      into,
      [ringOf(g, -0.1, n, 0.02), ringOf(g, 0.0, n, 0.036), ringOf(g, sole - 0.012, n, 0.036)].map((r, k) =>
        r.map((p) => p.setY([-0.1, 0, sole - 0.012][k])),
      ),
      {
        stuff: "wood",
        ink: () => rubber,
        open: () => 0.86,
      },
    );
    loft(
      into,
      [ringOf(g, sole, n, 0.036), ringOf(g, sole, n, 0.024), ringOf(g, sole, n, 0.0)].map((r, k) =>
        r.map((p) => p.setY([sole - 0.012, sole + 0.006, sole + 0.007][k])),
      ),
      {
        stuff: "wood",
        ink: () => edge,
      },
    );
    /* 靴口：翻下来一圈毛边 */
    into.zone = "wall";
    const wool = ink(str(v, "cuff")),
      cuff = (y: number, k: number, grow: number) =>
        ringOf(g, y, n, grow).map((p) => p.setY(y + 0.008 * Math.sin(k)));
    loft(
      into,
      [
        cuff(c0, 0, 0.004),
        cuff(c0 + 0.004, 1, 0.03),
        cuff(c0 + 0.03, 2, 0.042),
        cuff(H - 0.03, 3, 0.042),
        cuff(H + 0.01, 0, 0.03),
        cuff(H + 0.02, 0, -0.02),
      ],
      {
        stuff: "plaster",
        ink: (p) => blend(wool, ink("#fffaf0"), 0.35 * smooth(c0, H, p.y)),
        seed: 5,
      },
    );
    yield;
    /* 鞋带：脚背上几道交叉，两边一排铜扣 */
    if (!far) {
      into.zone = "trim";
      const rope = { base: str(v, "lace"), light: "#fff6e2", shade: str(v, "lace") },
        rows = Math.round(num(v, "laces")),
        /* 沿着脚背往上走的一条线：从鞋头后面到靴筒正前 */
        ridge = (t: number) => {
          const y = g.foot * 0.9 + (c0 - 0.06 - g.foot * 0.9) * t,
            l = ringOf(g, y, 64),
            tip = l.reduce((a, b) => (b.x > a.x ? b : a));
          return vec(tip.x, y, 0);
        },
        half = g.b * 0.34,
        spot = (t: number, s: number) => {
          const y = ridge(t).y,
            l = ringOf(g, y, 96),
            p = l
              .filter((q) => q.x > 0)
              .reduce((a, b) => (Math.abs(b.z - s * half) < Math.abs(a.z - s * half) ? b : a));
          return p.clone().add(vec(0.012, 0.006, s * 0.004));
        };
      for (let i = 0; i < rows; i++) {
        const t0 = i / rows,
          t1 = (i + 1) / rows;
        for (const s of [-1, 1]) {
          const a = spot(t0, s),
            b = spot(t1, -s),
            m = ridge((t0 + t1) / 2).add(vec(0.022 + (s > 0 ? 0.006 : 0), 0.004, 0));
          limb(
            {
              path: [a, m, b],
              radius: () => 0.013,
              around: 6,
              rows: 7,
              colours: rope,
              stuff: "plaster",
              seed: i,
            },
            into,
          );
        }
        for (const s of [-1, 1]) {
          const p = spot(t0, s);
          turned(
            into,
            [
              [0.024, -0.004],
              [0.024, 0.008],
              [0.014, 0.012],
              [0, 0.013],
            ],
            10,
            {
              stuff: "stone",
              crisp: true,
              m: new T.Matrix4()
                .makeTranslation(p.x - 0.006, p.y, p.z)
                .multiply(new T.Matrix4().makeRotationZ(-Math.PI / 2 + 0.35)),
              ink: () => ink("#d3a052"),
            },
          );
        }
      }
      yield;
      /* 顶上打一个蝴蝶结 */
      const k = ridge(1).add(vec(0.03, 0, 0));
      for (const s of [-1, 1]) {
        limb(
          {
            path: [
              k,
              k.clone().add(vec(0.03, 0.04, s * 0.07)),
              k.clone().add(vec(0.035, 0.0, s * 0.13)),
              k.clone().add(vec(0.025, -0.03, s * 0.07)),
              k,
            ],
            radius: () => 0.012,
            around: 6,
            rows: 14,
            colours: rope,
            stuff: "plaster",
          },
          into,
        );
        limb(
          {
            path: [k, k.clone().add(vec(0.035, -0.06, s * 0.035)), k.clone().add(vec(0.03, -0.14, s * 0.06))],
            radius: () => 0.011,
            around: 6,
            rows: 7,
            cap: true,
            colours: rope,
            stuff: "plaster",
          },
          into,
        );
      }
      yield;
      /* 鞋头上补过的一块：颜色不一样，四边几针 */
      if (on(v, "patch")) {
        const wrap = faceZ(g, 1),
          cx = g.a + g.toe * 0.02,
          cy = g.foot * 0.42,
          s = 0.085,
          on2: Wrap = (x, y) => wrap(cx + x, cy + y);
        slab(into, on2, {
          stuff: "plaster",
          face: ink(str(v, "cuff")),
          rim: [
            [-s, -s * 0.8],
            [s * 0.9, -s],
            [s, s * 0.85],
            [-s * 0.85, s],
          ],
          from: 0,
          thick: 0.012,
          bevel: 0.004,
          rings: 2,
        });
        for (const [x, y] of [
          [-s, 0],
          [s * 0.95, 0],
          [0, -s * 0.9],
          [0, s * 0.92],
        ] as XY[])
          slab(into, on2, {
            stuff: "plaster",
            face: ink("#8a5b48"),
            rim: (Math.abs(x) > Math.abs(y)
              ? [
                  [x - 0.022, y - 0.005],
                  [x + 0.022, y - 0.005],
                  [x + 0.022, y + 0.005],
                  [x - 0.022, y + 0.005],
                ]
              : [
                  [x - 0.005, y - 0.022],
                  [x + 0.005, y - 0.022],
                  [x + 0.005, y + 0.022],
                  [x - 0.005, y + 0.022],
                ]) as XY[],
            from: 0.01,
            thick: 0.006,
            bevel: 0,
          });
      }
    }
    yield;
    yield* roof.body(l, detail);
    finial(into, [0, spireAt(cover, skirt.at(0, 0.999).y - 0.02), 0], 0.055, "ball", wood, detail);
    door(into, {
      wrap: flat([doorX, 0, doorZ], 0),
      kind: fit.door,
      wide: doorW,
      tall: doorH,
      wood: fit.paint ?? doorInk(wood.base),
      stone: fit.stone,
      frame: wood,
      deep: 0.09,
      seed: look + 35,
      detail,
      open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
    });
    const step = lump();
    stoop(step.solid, doorX, doorZ, doorW, stoneInk(str(v, "stone")), look, detail);
    into.add(step.solid);
    yield;
    glaze(l, { ...fit, lift: 0.014, deep: 0.05 }, panes, { wood, detail, seed: look });
    if (glow) doorLamp(into, glow, wood, look + 80, detail);
    if (on(v, "stack"))
      chimney(into, {
        x: stack.x,
        z: stack.z,
        from: skirt.under(Math.abs(stack.x) + 0.08, stack.z - 0.08) - 0.05,
        to: peak + 0.12,
        wide: 0.15,
        colours: stone,
        seed: look + 2,
        detail,
      });
    return l;
  }
};
export const bootHouse = house({
  id: "boot-house",
  name: "靴子屋",
  staging: { as: ["hero"], mood: ["garden", "festival", "wild", "village"], wide: 1.05 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "靴筒多粗", 0.6, 1.1, 0.8, 0.02), [0.7, 0.94]),
    roams(metres("tall", "靴筒多高", 0.8, 1.9, 1.26, 0.02), [1.06, 1.56]),
    { ...metres("foot", "脚背多高", 0.34, 0.7, 0.5, 0.02), zone: "wall", roam: [0.44, 0.6] } as Knob,
    { ...metres("toe", "鞋头伸多远", 0.3, 0.9, 0.62, 0.02), zone: "wall", roam: [0.5, 0.76] } as Knob,
    { ...metres("cuff-tall", "翻边多宽", 0.06, 0.4, 0.18, 0.01), zone: "wall", roam: [0.11, 0.28] } as Knob,
    { ...count("laces", "几道鞋带", 1, 6, 4), zone: "trim", roam: [3, 5] } as Knob,
    ...coverKnobs(COVER),
    roams(steep(46, 28, 62), [36, 58]),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.7 },
    { ...count("windows", "几扇窗", 0, 4, 3), roam: [3, 4] } as Knob,
    ...fitKnobs({ door: "arch", pane: "round", panes: ["round", "arch", "square"] }),
    { t: "tog", key: "patch", name: "补过的一块", zone: "wall", at: true, roam: 0.6 },
    { t: "tog", key: "porch-lamp", name: "门口的灯", zone: "lamp", at: true, roam: 0.7 },
    {
      ...colour("leather", "皮面", "#b9805a"),
      zone: "wall",
      tie: "dye",
      roam: [
        "#b9805a",
        "#9c7a62",
        "#8fa79c",
        "#c98672",
        "#b9805a",
        "#c99f68",
        "#a48a9c",
        "#a3a878",
        "#8fa3ae",
      ],
    } as Knob,
    roams({ ...colour("cuff", "翻边", "#f2e2c8"), zone: "wall" }, ["#f2e2c8", "#f7efe2", "#e3cfae"]),
    roams({ ...colour("lace", "鞋带", "#f0dcb8"), zone: "trim" }, ["#f0dcb8", "#e2b36a", "#f4ece0"]),
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), 0.6),
});

export default bootHouse;
