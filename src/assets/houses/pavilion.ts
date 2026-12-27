import type * as T from "three";
import { ink, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import { num, on, str, type Block, type Detail, type Values } from "../../engine/things/types";
import { finial, lantern, railing, steps } from "./bits";
import {
  BARE,
  type Build,
  colour,
  house,
  LOOKS,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, gabled, spireAt, type CoverSpec } from "./cover";
import { hemBox } from "./hem";
import { capOver, seatDome } from "./roof";
import { corral, loft, timber, vec, type Wrap } from "./slab";
import { boards, stoneInk, woodInk } from "./wall";

/** 叉形栏杆：上下两道横木，中间一格格交叉 */
const crossRail = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  o: { low: number; high: number; wood: WoodInk; seed: number },
) => {
  const at = (t: number, y: number) => a.clone().lerp(b, t).setY(y),
    n = Math.max(1, Math.round(a.distanceTo(b) / 0.3)),
    up = b.clone().sub(a).normalize();
  for (const [y, k] of [
    [o.high, 0.058],
    [o.low, 0.042],
  ])
    timber(into, [at(0, y), at(1, y)], { wide: k, tall: k * 0.9, colours: o.wood, seed: o.seed + k * 90 });
  for (let i = 0; i < n; i++)
    for (const s of [0, 1])
      timber(into, [at((i + s) / n, o.low), at((i + 1 - s) / n, o.high)], {
        wide: 0.032,
        tall: 0.028,
        up,
        colours: o.wood,
        seed: o.seed + i * 2 + s,
      });
};
const COVER: CoverSpec = { at: "tile", size: 0.27 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.4, d: num(v, "deep") + 0.4, pitch: rad(v, "pitch") });
/** 亭子里靠着后面、一侧的长凳 */
const sitting = (
  into: Solid,
  o: { x: number; z: number; floor: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const { x, z, floor, wood, seed } = o,
    y = floor + 0.17,
    bevel = o.detail === 2 ? 0 : undefined,
    seat = (a: T.Vector3, b: T.Vector3, k: number) => {
      timber(into, [a, b], { wide: 0.17, tall: 0.034, colours: wood, seed: seed + k, bevel });
      if (o.detail === 2) return;
      for (const t of [0.12, 0.5, 0.88]) {
        const p = a.clone().lerp(b, t);
        timber(into, [p.clone().setY(floor - 0.01), p.clone().setY(y - 0.01)], {
          wide: 0.05,
          tall: 0.09,
          colours: wood,
          seed: seed + k * 5 + Math.round(t * 9),
        });
      }
    };
  seat(vec(-x + 0.08, y, 0.12 - z), vec(x - 0.08, y, 0.12 - z), 1);
  seat(vec(0.12 - x, y, 0.22 - z), vec(0.12 - x, y, z - 0.08), 2);
};
/** 四柱小凉亭：木台子、三面栏杆、四角尖顶 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    floor = num(v, "floor"),
    H = floor + num(v, "tall"),
    cover = roofOf(v),
    over = 0.2,
    pitch = rad(v, "pitch"),
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    post = num(v, "post"),
    X = W / 2 - post / 2 - 0.02,
    Z = D / 2 - post / 2 - 0.02,
    short = Math.min(W, D) / 2 + over,
    thick = 0.03,
    /** 四坡尖顶、鼓顶、双坡 */ shape = str(v, "shape"),
    tent = shape === "gable",
    /* 不是正方的，顶上就是一条短屋脊，两头各立一个木球 */
    ridge = Math.max(0, (W - D) / 2),
    long = ridge > 0.06,
    skin = seatDome(
      {
        wide: W / 2 + over,
        deep: D / 2 + over,
        square: 3.4,
        rise: short * Math.tan(pitch),
        round: shape === "dome" ? 0.78 : -0.1,
        ridge,
        droop: 0.03,
      },
      X,
      Z,
      H + 0.075 + thick,
    ),
    top = skin.at(0, 0.999).y,
    roof = domed(cover, {
      skin,
      seed: look + 2,
      board: thick,
      wood,
      nu: [32, 20, 12],
      nt: [5, 5, 3],
      ridge: long ? ridge : 0,
    }),
    pent = gabled(cover, {
      g: {
        half: W / 2,
        eave: H + 0.075 + thick / Math.cos(pitch),
        front: D / 2 + 0.17,
        back: -D / 2 - 0.17,
        over: 0.17,
        pitch,
        flare: 0.14,
        sag: 0.025,
      },
      seed: look + 2,
      board: thick,
      wood,
      nu: [5, 2, 2],
      nt: [5, 2, 2],
      barge: {
        face: D / 2,
        out: 0.158,
        drop: 0.055 / Math.cos(pitch),
        wide: 0.042,
        tall: 0.072,
        bends: [5, 2],
        seed: look + 63,
      },
    }),
    lampY = H - 0.2,
    corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const,
    out = 0.15;
  return {
    parts: [
      ...(tent ? pent.puts : roof.puts),
      ...(!tent && long && cover.form
        ? capOver([vec(-ridge - 0.05, top, 0), vec(ridge + 0.05, top, 0)], {
            size: cover.size,
            form: cover.form,
            seed: look + 6,
            base: LOOKS,
            pitch,
          })
        : []),
    ],
    feet: [
      ...plot(W, D, BARE * 0.8),
      { x: 0, z: D / 2 + out, rx: W * 0.26, rz: out * 1.1, bare: 0.05, lush: LOWER, dark: 0.3, door: true },
    ],
    blocks: [
      { t: "slab", x: 0, z: 0, rx: W / 2, rz: D / 2, yaw: 0, top: floor },
      ...corners.map(([a, b]): Block => ({ t: "post", x: a * X, z: b * Z, r: post * 0.7, top: H })),
    ],
    hem: [hemBox(W + 0.03, D + 0.03, [{ x: 0, z: D / 2 + 0.1, r: W * 0.2 + 0.05 }])],
    lamps: on(v, "lamp") ? [{ x: 0, y: lampY, z: 0, r: 0.9, colour: "#ffc873", power: 1.3 }] : [],
    *body(into, detail, leafy) {
      into.zone = "trim";
      const far = detail === 2,
        seed = look * 13;
      /* 台子：四周一圈厚木梁，中间铺板 */
      loft(
        into,
        [corral(W - 0.03, D - 0.03, 0.01, -0.2, 1), corral(W - 0.03, D - 0.03, 0.01, floor - 0.012, 1)],
        {
          stuff: "wood",
          ink: () => (far ? ink(wood.base) : ink(wood.shade).multiplyScalar(0.7)),
          lid: true,
        },
      );
      if (!far) {
        /* 地板的“墙面”是朝上的：x 往右，y 往里 */
        const lay: Wrap = (x, y) => ({
          o: vec(x, floor - 0.018, -y),
          X: vec(1, 0, 0),
          Y: vec(0, 0, -1),
          N: vec(0, 1, 0),
        });
        boards(into, lay, {
          x0: -W / 2 + 0.05,
          x1: W / 2 - 0.05,
          y0: -D / 2 + 0.05,
          top: () => D / 2 - 0.05,
          wide: 0.13,
          colours: wood,
          seed: look + 4,
          detail,
        });
        /* 台子高的，围板多钉几道，不露出底下黑黑的一截 */
        for (let y = floor - 0.168; floor > 0.22 && y > -0.03; y -= 0.114)
          for (const s of [-1, 1]) {
            timber(
              into,
              [vec(0.035 - W / 2, y, s * (D / 2 - 0.045)), vec(W / 2 - 0.035, y, s * (D / 2 - 0.045))],
              {
                wide: 0.055,
                tall: 0.108,
                colours: wood,
                seed: seed + s + Math.round(y * 90),
                open: () => 0.8,
              },
            );
            timber(
              into,
              [vec(s * (W / 2 - 0.045), y, 0.035 - D / 2), vec(s * (W / 2 - 0.045), y, D / 2 - 0.035)],
              {
                wide: 0.05,
                tall: 0.108,
                colours: wood,
                seed: seed + s * 3 + Math.round(y * 90),
                open: () => 0.8,
              },
            );
          }
        for (const s of [-1, 1]) {
          timber(
            into,
            [vec(-W / 2, floor - 0.05, s * (D / 2 - 0.03)), vec(W / 2, floor - 0.05, s * (D / 2 - 0.03))],
            { wide: 0.075, tall: 0.12, colours: wood, seed: seed + s + 2 },
          );
          timber(
            into,
            [
              vec(s * (W / 2 - 0.03), floor - 0.05, -D / 2 + 0.05),
              vec(s * (W / 2 - 0.03), floor - 0.05, D / 2 - 0.05),
            ],
            { wide: 0.07, tall: 0.118, colours: wood, seed: seed + s + 6 },
          );
        }
      }
      for (const [a, b] of corners)
        timber(into, [vec(a * X, floor - 0.01, b * Z), vec(a * X, H + 0.02, b * Z)], {
          wide: post,
          tall: post,
          bevel: post * 0.16,
          colours: wood,
          seed: seed + a + b * 3 + 20,
        });
      /* 柱顶一圈梁，角上斜撑 */
      for (const s of [-1, 1]) {
        timber(into, [vec(-W / 2 - 0.03, H + 0.03, s * Z), vec(W / 2 + 0.03, H + 0.03, s * Z)], {
          wide: 0.07,
          tall: 0.085,
          colours: wood,
          seed: seed + s + 30,
        });
        timber(into, [vec(s * X, H + 0.022, -D / 2 - 0.03), vec(s * X, H + 0.022, D / 2 + 0.03)], {
          wide: 0.07,
          tall: 0.085,
          colours: wood,
          seed: seed + s + 34,
        });
      }
      if (!far)
        for (const [a, b] of corners) {
          const k = Math.min(0.17, W * 0.2, (H - floor) * 0.3),
            brace = { wide: 0.045, tall: 0.05, colours: wood };
          timber(into, [vec(a * X, H - k, b * Z), vec(a * (X - k), H + 0.005, b * Z)], {
            ...brace,
            seed: seed + a + b + 40,
          });
          timber(into, [vec(a * X, H - k, b * Z), vec(a * X, H + 0.005, b * (Z - k))], {
            ...brace,
            seed: seed + a + b + 50,
          });
        }
      if (on(v, "rail") && far)
        for (const [a, b, c, d] of [
          [-1, 1, -1, -1],
          [-1, -1, 1, -1],
          [1, -1, 1, 1],
        ])
          timber(into, [vec(a * X, floor + 0.2, b * Z), vec(c * X, floor + 0.2, d * Z)], {
            wide: 0.04,
            tall: 0.09,
            colours: wood,
            seed,
          });
      if (on(v, "rail") && !far) {
        const rail = { low: floor + 0.065, high: floor + 0.27, wood, detail },
          bars = (l: number) => Math.max(2, Math.round((l - post) / 0.145)),
          p = (a: number, b: number) => vec(a * X, 0, b * Z);
        if (str(v, "rails") === "cross") {
          crossRail(into, p(-1, 1), p(-1, -1), { ...rail, seed: seed + 60 });
          crossRail(into, p(-1, -1), p(1, -1), { ...rail, seed: seed + 70 });
          crossRail(into, p(1, -1), p(1, 1), { ...rail, seed: seed + 80 });
        } else {
          railing(into, p(-1, 1), p(-1, -1), { ...rail, posts: bars(Z * 2), seed: seed + 60 });
          railing(into, p(-1, -1), p(1, -1), { ...rail, posts: bars(X * 2), seed: seed + 70 });
          railing(into, p(1, -1), p(1, 1), { ...rail, posts: bars(Z * 2), seed: seed + 80 });
        }
      }
      if (on(v, "seat")) sitting(into, { x: X, z: Z, floor, wood, seed: seed + 90, detail });
      if (on(v, "lamp")) {
        lantern(into, [0, lampY, 0], { wood, seed: look, detail, s: 1.25 });
        if (!far)
          timber(into, [vec(0, lampY + 0.1, 0), vec(0, H + 0.05, 0)], {
            wide: 0.012,
            tall: 0.012,
            colours: woodInk("#d3a57a"),
            seed: 4,
          });
      }
      if (tent && !far)
        for (const s of [-1, 1]) {
          /* 山墙露着：中间一根短柱，两边斜撑 */
          const z = s * Z,
            peak = pent.ridge - 0.07;
          timber(into, [vec(0, H + 0.04, z), vec(0, peak, z)], {
            wide: 0.065,
            tall: 0.06,
            up: vec(0, 0, 1),
            colours: wood,
            seed: seed + s + 100,
          });
          for (const q of [-1, 1])
            timber(into, [vec(q * X * 0.62, H + 0.06, z), vec(q * 0.03, H + (peak - H) * 0.62, z)], {
              wide: 0.045,
              tall: 0.045,
              colours: wood,
              seed: seed + s * 2 + q + 104,
            });
        }
      yield* (tent ? pent : roof).body({ solid: into, leafy }, detail);
      yield;
      const n = Math.max(1, Math.round(floor / 0.1));
      if (!far && floor > 0.06)
        steps(into, {
          x: 0,
          z: D / 2,
          wide: Math.min(0.46, W * 0.4),
          tall: floor - 0.03,
          count: Math.min(3, n),
          tread: 0.13,
          colours: stone,
          seed: look + 3,
          detail,
        });
      if (tent) return;
      for (const x of long ? [-ridge, ridge] : [0])
        finial(into, [x, spireAt(cover, top + (long ? 0.04 : -0.015)), 0], 0.088, "ball", wood, detail);
    },
  };
};
export const pavilion = house({
  id: "pavilion",
  name: "四柱凉亭",
  staging: { as: ["hero", "mid", "near"], mood: ["garden", "valley", "east"], wide: 1.0 },
  knobs: [
    roams(metres("wide", "多宽", 0.8, 2.2, 1.2), [1, 1.8]),
    roams(metres("deep", "多深", 0.8, 2.2, 1.2), [1, 1.4]),
    roams(metres("tall", "柱子多高", 0.6, 1.5, 0.92, 0.02), [0.8, 1.14]),
    roams(metres("floor", "台子多高", 0.06, 0.4, 0.2, 0.01), [0.09, 0.32]),
    roams(metres("post", "柱子多粗", 0.06, 0.2, 0.13, 0.005), [0.09, 0.16]),
    ...coverKnobs(COVER),
    roams(steep(36), [27, 48]),
    {
      t: "sel",
      key: "shape",
      name: "顶的样子",
      zone: "roof",
      at: "hip",
      options: [
        ["hip", "四角尖顶"],
        ["dome", "鼓鼓的圆顶"],
        ["gable", "双坡"],
      ],
      roam: ["hip", "gable", "dome"],
    },
    { t: "tog", key: "rail", name: "栏杆", at: true, roam: 0.75 },
    {
      t: "sel",
      key: "rails",
      name: "栏杆的样子",
      zone: "trim",
      at: "bars",
      options: [
        ["bars", "竖条"],
        ["cross", "交叉"],
      ],
      roam: ["bars", "cross"],
    },
    { t: "tog", key: "seat", name: "里面的长凳", zone: "trim", at: false, roam: 0.5 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: false, roam: 0.6 },
    colour("wood", "木头", WOOD),
    colour("stone", "台阶", STONE),
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default pavilion;
