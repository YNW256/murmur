import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import {
  num,
  on,
  type Block,
  type Foot,
  type Knob,
  type Lamp,
  type Piece,
  type Values,
} from "../../engine/things/types";
import { chimney } from "./bits";
import { footing, plinthed, plinthKnob, PLASTERY, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOOKS,
  LOWER,
  metres,
  PLASTER,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, type CoverSpec } from "./cover";
import { extraKnobs, outfit } from "./extras";
import { fitKnobs, fitOf, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { gateGap, homestead, type Gate } from "./homestead";
import { beside, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { doorSize, share, SURROUND } from "./openings";
import { TILE_KINDS } from "./roof";
import { slab, timber, turned, vec, wooden, type XY } from "./slab";
import { block, SIDES, stoneInk, woodInk } from "./wall";

const SKIN: WallSpec = { at: "timber", tint: { plaster: "wall", stone: "stone" } },
  COVER: CoverSpec = { at: "tile", size: 0.28 },
  WATER = "#8fc4c6";
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.26, d: num(v, "deep") + 0.26, pitch: rad(v, "pitch") });
/** 水轮多大（半径）、轴多高 */
const wheelOf = (v: Values) => {
  const R = num(v, "wheel") / 2;
  return { R, wide: 0.24, axle: R + 0.06 };
};
/** 水轮：两圈木轮辋，十字辐条，中间一格格斗板。原点在轴心，绕自己的 z 轴转 */
const wheel = (v: Values): Piece => {
  const { R, wide } = wheelOf(v),
    key = `watermill-wheel|${R}|${v.wood}|${v.blades}|${v.spin}`;
  return {
    key,
    spin: num(v, "spin") * 0.45,
    make(detail) {
      const l = lump(),
        into = l.solid,
        far = detail === 2,
        wood = woodInk(String(v.wood)),
        pale = woodInk("#" + blend(ink(wood.base), ink("#d8b48a"), 0.45).getHexString()),
        c = wooden(pale, 0.5, 0.3),
        n = far ? 10 : detail ? 16 : 24,
        r = dice(7),
        m = new T.Matrix4().makeRotationX(Math.PI / 2);
      for (const s of [-1, 1]) {
        const z = (s * wide) / 2;
        turned(
          into,
          (
            [
              [R * 0.8, z - 0.02],
              [R * 0.8, z + 0.02],
              [R * 0.99, z + 0.02],
              [R, z + 0.012],
              [R, z - 0.012],
              [R * 0.99, z - 0.02],
              [R * 0.8, z - 0.02],
            ] as XY[]
          ).reverse(),
          n,
          {
            stuff: "wood",
            crisp: true,
            m,
            seed: 3 + s,
            ink: (_, q) => (Math.abs(q.z) > 0.8 ? c.face : Math.abs(q.z) > 0.2 ? c.edge : c.side),
          },
        );
        const arms = 4;
        for (let k = 0; k < arms; k++) {
          const a = (k / arms) * Math.PI + 0.2;
          timber(
            into,
            [
              vec(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, z),
              vec(-Math.cos(a) * R * 0.84, -Math.sin(a) * R * 0.84, z),
            ],
            {
              wide: 0.042,
              tall: 0.05,
              up: vec(0, 0, 1),
              colours: wood,
              seed: k + s * 5 + 9,
              bevel: far ? 0 : undefined,
            },
          );
        }
      }
      const blades = Math.round(num(v, "blades"));
      for (let k = 0; k < blades; k++) {
        const a = (k / blades) * Math.PI * 2,
          out = vec(Math.cos(a), Math.sin(a), 0),
          turn = vec(-Math.sin(a), Math.cos(a), 0),
          mid = out.clone().multiplyScalar(R * 0.93);
        timber(into, [mid.clone().add(vec(0, 0, -wide / 2)), mid.clone().add(vec(0, 0, wide / 2))], {
          wide: 0.018,
          tall: R * 0.26,
          up: out.clone().addScaledVector(turn, 0.32).normalize(),
          colours: r() < 0.5 ? pale : wood,
          seed: k + 30,
          bevel: 0,
        });
      }
      turned(
        into,
        [
          [0, -wide / 2 - 0.06],
          [0.055, -wide / 2 - 0.06],
          [0.055, wide / 2 + 0.06],
          [0, wide / 2 + 0.06],
        ],
        far ? 6 : 10,
        { stuff: "wood", crisp: true, m, ink: (_, q) => ink(Math.abs(q.z) > 0.6 ? wood.light : wood.base) },
      );
      return l;
    },
  };
};
/** 水磨坊：一侧挂着大水轮，木槽从屋后架过来，水顺着轮子落进底下的石渠 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.5, 0.6) : 0,
    way = look % 2 ? -1 : 1,
    { R, wide, axle } = wheelOf(v),
    /* 轮子离墙多远：让开屋檐 */
    wx = way * (W / 2 + 0.19 + wide / 2),
    wz = 0.04,
    { wide: doorW, tall: doorH } = doorSize(fit.door, 0.36, Math.min(0.6, H - 0.06), W * 0.42),
    doorX = -way * Math.max(0, W / 2 - doorW / 2 - SURROUND - 0.08) * num(v, "door-at"),
    gate: Gate = { side: 0, x: doorX, wide: doorW, tall: doorH, kind: fit.door },
    walls = SIDES(W, D).map((s) => s.wrap),
    winY = foot + (H - foot) * 0.56,
    inner =
      way > 0
        ? ([doorX + doorW / 2 + SURROUND, W / 2 - 0.08] as const)
        : ([-W / 2 + 0.08, doorX - doorW / 2 - SURROUND] as const),
    fronts = share(inner[0], inner[1], 1, 0.24),
    pitch = rad(v, "pitch"),
    side = -way,
    panes: Pane[] = [
      ...fronts.map((x) => ({
        on: walls[0],
        side: 0,
        x,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.18,
        seed: look,
        box: on(v, "box") ? 0 : undefined,
      })),
      ...share(-0.3, 0.3, H > 0.9 ? 2 : 1, 0.28).map((x, i) => ({
        on: walls[0],
        side: 0,
        x,
        y: H + (W / 2) * Math.tan(pitch) * 0.24,
        kind: "square" as const,
        size: 0.14,
        seed: look + i + 3,
        lift: 0.009,
      })),
      ...share(-D / 2 + 0.12, D / 2 - 0.12, num(v, "side"), 0.34).map((z, i) => ({
        on: walls[side > 0 ? 1 : 3],
        side: side > 0 ? 1 : 3,
        x: -z * side,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.17,
        seed: look + i + 9,
        roomy: true,
      })),
      {
        on: walls[2],
        side: 2,
        x: way * W * 0.18,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.18,
        seed: look + 19,
        roomy: true,
      },
    ],
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: () => 0,
      ridge: 0,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls,
      door: { x: doorX, wide: doorW, top: doorH + SURROUND },
      wing: way > 0 ? -1 : 1,
      fronts,
    }),
    home = homestead({ w: W, d: D, tall: H, pitch, skin, cover, fit, wood, foot, seed: look, gate, panes }),
    ridge = home.ridge + cover.rise,
    /* 引水的木槽：从屋后一路架到轮子顶上 */
    runY = axle + R + 0.07,
    run0 = -D / 2 - 0.62,
    run1 = wz - R * 0.12,
    /* 底下的石渠 */
    half = wide / 2 + 0.1,
    ditch0 = -R - 0.34 + wz,
    ditch1 = R + 0.42 + wz,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...beside(W + 0.06, D + 0.06, "back", -way * W * 0.2),
            kind: look % 2 ? "sacks" : "barrel",
            wide: 0.46,
          },
          {
            ...beside(W + 0.06, D + 0.06, way > 0 ? "left" : "right", way * D * 0.02),
            kind: "sacks",
            wide: 0.44,
          },
        ]
      : [],
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06), face: Math.atan2(q.N.x, q.N.z) };
      }),
      ...more.lamps,
    ];
  return {
    parts: [
      ...home.tiles,
      {
        piece: LOOKS + TILE_KINDS,
        /* 轴横着（顺 x），一律朝 +x：水从前面落下来，轮子前半边才总是往下走。种子让起手的角度不一样 */
        m: new T.Matrix4()
          .makeTranslation(wx, axle, wz)
          .multiply(new T.Matrix4().makeRotationY(Math.PI / 2))
          .multiply(new T.Matrix4().makeRotationZ(look * 0.23)),
      },
    ],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }),
      ...[ditch0 + 0.3, wz, ditch1 - 0.3].map((z): Foot => ({
        x: wx,
        z,
        rx: half + 0.06,
        rz: 0.36,
        bare: 0.09,
        lush: LOWER,
        dark: 0.35,
      })),
      { x: wx, z: run0 + 0.06, rx: 0.16, rz: 0.07, bare: 0.06, lush: LOWER, dark: 0.3 },
      ...leanFeet(props),
      ...more.feet,
    ],
    blocks: [
      ...fence(W, D, H),
      ...[-0.55, 0, 0.55].map((k): Block => ({
        t: "post",
        x: wx,
        z: wz + k * R,
        r: 0.2,
        top: axle + R * 0.8,
      })),
      ...leanBlocks(props),
      ...more.blocks,
    ],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        gateGap(gate, W, D),
        { x: way * (W / 2), z: wz, r: R },
        ...leanGaps(props),
        ...more.gaps,
      ]),
      hemBox(
        half * 2 + 0.14,
        ditch1 - ditch0 + 0.04,
        [{ x: way * (W / 2 + 0.05), z: wz, r: R * 0.9 }],
        [wx, (ditch0 + ditch1) / 2],
      ),
      ...more.hem,
    ],
    lamps,
    vents: on(v, "stack") ? [{ x: -way * W * 0.24, y: ridge + 0.22, z: -D * 0.2, r: 0.055 }] : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        r = dice(look * 19 + 3),
        water = ink(WATER),
        foam = blend(water, ink("#ffffff"), 0.55),
        rock = stoneInk(String(v.stone));
      yield* home.body(l, detail);
      yield;
      yield* more.body(l, detail, holesOf(fit, panes));
      into.zone = "trim";
      /* 石渠：两排石头夹着一汪水 */
      const n = far ? 3 : Math.max(5, Math.round((ditch1 - ditch0) / 0.2));
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++) {
          const long = (ditch1 - ditch0) / n;
          block(
            into,
            place([wx + s * (half + 0.03), 0.0, ditch0 + long * (i + 0.5)], (r() - 0.5) * 0.1),
            [0.12 * r.of(0.9, 1.15), 0.2 * r.of(0.85, 1.15), long * 0.97],
            rock,
            look * 9 + i + s * 20,
            { detail: far ? 2 : 1, chop: 0.03 },
          );
        }
      for (const e of [ditch0, ditch1])
        block(into, place([wx, -0.02, e]), [half * 2 + 0.16, 0.17, 0.12], rock, look + Math.round(e * 9), {
          detail: far ? 2 : 1,
          chop: 0.03,
        });
      const flatly = (y: number) => (x: number, z: number) => ({
        o: vec(x, y, -z),
        X: vec(1, 0, 0),
        Y: vec(0, 0, -1),
        N: vec(0, 1, 0),
      });
      slab(into, flatly(0.045), {
        stuff: "plaster",
        face: water,
        rim: [
          [wx - half, -ditch1],
          [wx + half, -ditch1],
          [wx + half, -ditch0],
          [wx - half, -ditch0],
        ],
        thick: 0.002,
        bevel: 0,
        thin: true,
      });
      if (!far)
        for (const [a, b] of [
          [0.18, 0.3],
          [0.42, 0.5],
          [0.66, 0.8],
        ])
          slab(into, flatly(0.049), {
            stuff: "plaster",
            face: foam,
            rim: Array.from({ length: 10 }, (_, i): XY => {
              const t = (i / 10) * Math.PI * 2;
              return [
                wx + Math.cos(t) * half * 0.62,
                -(wz + (a + b - 0.9) * R * 1.4) + Math.sin(t) * (b - a) * 0.34,
              ];
            }),
            thick: 0.001,
            bevel: 0,
            thin: true,
          });
      yield;
      /* 轴从墙里伸出来，外头一根柱子托着 */
      timber(into, [vec(way * (W / 2 - 0.05), axle, wz), vec(wx + way * (wide / 2 + 0.16), axle, wz)], {
        wide: 0.075,
        tall: 0.075,
        colours: wood,
        seed: look + 3,
        bevel,
      });
      const px = wx + way * (wide / 2 + 0.12);
      for (const s of [-1, 1])
        timber(into, [vec(px, -0.05, wz + s * 0.2), vec(px, axle - 0.02, wz + s * 0.03)], {
          wide: 0.06,
          tall: 0.065,
          colours: wood,
          seed: look + s + 6,
          bevel,
        });
      /* 木槽：一块底、两块帮，水从里头流过去，前沿挂下来一道 */
      const trough = (x0: number, w: number, y: number, tall: number, k: number) =>
        timber(into, [vec(wx + x0, y, run0), vec(wx + x0, y - 0.015, run1)], {
          wide: w,
          tall,
          colours: wood,
          seed: look + k,
          bevel,
        });
      trough(0, wide + 0.02, runY, 0.024, 21);
      for (const s of [-1, 1]) trough(s * (wide / 2 + 0.012), 0.026, runY + 0.05, 0.12, 22 + s);
      slab(into, flatly(runY + 0.05), {
        stuff: "plaster",
        face: water,
        rim: [
          [wx - wide / 2, -run1],
          [wx + wide / 2, -run1],
          [wx + wide / 2, -run0],
          [wx - wide / 2, -run0],
        ],
        thick: 0.002,
        bevel: 0,
        thin: true,
      });
      /* 落下来的水：从槽口搭到轮子上，一直贴着轮子前半圈滑下去 */
      {
        const w = wide * 0.72,
          path: XY[] = [
            [run1 - 0.02, runY + 0.052],
            [run1 + 0.05, runY + 0.03],
            ...Array.from({ length: far ? 4 : 9 }, (_, i): XY => {
              const a = 1.42 - (i / (far ? 3 : 8)) * 1.75;
              return [wz + Math.cos(a) * (R + 0.035), axle + Math.sin(a) * (R + 0.035)];
            }),
            [wz + R * 1.02, 0.05],
          ];
        for (const way2 of [1, -1])
          for (let i = 0; i + 1 < path.length; i++) {
            if (!i) into.cut();
            const [a, b] = [path[i], path[i + 1]],
              len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
              N = vec(0, (b[0] - a[0]) / len, -(b[1] - a[1]) / len).multiplyScalar(way2),
              put = (x: number, p: XY, t: number) =>
                into.put(
                  {
                    p: [x, p[1], p[0]],
                    n: [N.x, N.y, N.z],
                    ink: blend(water, foam, 0.25 + 0.75 * t),
                    skin: [x, p[1]],
                  },
                  "plaster",
                  4,
                ),
              t0 = i / path.length,
              t1 = (i + 1) / path.length,
              q = [
                put(wx - w / 2, a, t0),
                put(wx - w / 2, b, t1),
                put(wx + w / 2, b, t1),
                put(wx + w / 2, a, t0),
              ] as const;
            if (way2 > 0) into.quad(...q);
            else into.quad(q[3], q[2], q[1], q[0]);
          }
      }
      /* 槽底下的架子：两根柱子一根横担 */
      for (const z of [run0 + 0.06, ...(run1 - run0 > 1.1 ? [run0 + (run1 - run0) * 0.52] : [])]) {
        for (const s of [-1, 1])
          timber(into, [vec(wx + s * 0.17, -0.05, z), vec(wx + s * 0.11, runY - 0.02, z)], {
            wide: 0.05,
            tall: 0.05,
            colours: wood,
            seed: look + s + 31,
            bevel,
          });
        timber(into, [vec(wx - 0.2, runY - 0.035, z), vec(wx + 0.2, runY - 0.035, z)], {
          wide: 0.05,
          tall: 0.045,
          colours: wood,
          seed: look + 34,
          bevel,
        });
      }
      leanOn(l, props, look, detail);
      if (on(v, "stack"))
        chimney(into, {
          x: -way * W * 0.24,
          z: -D * 0.2,
          from: home.right.y(W * 0.24 + 0.1) - 0.08,
          to: ridge + 0.22,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  };
};
export const watermill = house({
  id: "watermill",
  name: "水磨坊",
  staging: { as: ["hero", "far"], mood: ["valley", "farm", "village"], wide: 1.45 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1, 2, 1.26, 0.02), [1.14, 1.56]),
    roams(metres("deep", "多深", 0.9, 2, 1.3, 0.02), [1.14, 1.6]),
    roams(metres("tall", "墙多高", 0.7, 1.5, 0.98, 0.02), [0.84, 1.22]),
    { ...metres("wheel", "水轮多大", 0.7, 1.7, 1.16, 0.02), zone: "trim", roam: [0.98, 1.4] } as Knob,
    { ...count("blades", "几片斗板", 8, 20, 14), zone: "trim", roam: [11, 17] } as Knob,
    {
      t: "num",
      key: "spin",
      name: "转得多快",
      min: 0,
      max: 4,
      step: 0.1,
      at: 1.4,
      u: "倍",
      d: 1,
      zone: "trim",
    },
    ...wallKnobs(SKIN),
    plinthKnob(0.6, 0.36),
    ...coverKnobs(COVER),
    roams(steep(44, 28, 58), [36, 54]),
    { t: "tog", key: "stack", name: "烟囱", at: false, roam: 0.4 },
    {
      t: "num",
      key: "door-at",
      name: "门靠边多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.3, 1],
    },
    { ...count("side", "侧面几扇窗", 0, 3, 2), roam: [1, 2] } as Knob,
    ...fitKnobs({ door: "arch", pane: "square", shutter: false, box: true }),
    CLUTTER,
    ...extraKnobs({ hood: ["none", "none", "board", "gable"], lantern: 0.6 }),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  styles: [
    { name: "石头水磨", values: { skin: "rubble", cover: "shake", pane: "arch" }, wild: 1 },
    { name: "木板水磨", values: { skin: "board", cover: "tile" }, wild: 1 },
    { name: "草顶水磨", values: { skin: "plaster", cover: "straw", pane: "round" }, wild: 1 },
    { name: "砖水磨", values: { skin: "brick", cover: "slate" }, wild: 1 },
  ],
  build,
  parts: (v) => [...coverPieces(roofOf(v), rad(v, "pitch")), wheel(v)],
});

export default watermill;
