import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Values, type Knob } from "../../engine/things/types";
import { limb } from "../../engine/kit/limb";
import { hoop, rope } from "../../engine/kit/rope";
import { bracket, lantern } from "./bits";
import { plinthed, housed, wallKnobs, wallOf, type WallSpec, bedded } from "./clad";
import {
  BARE,
  type Build,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, gabled, type CoverSpec } from "./cover";
import { cupola, extraKnobs, outfit, weathercock } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { glassTube } from "./glass";
import { hemBox } from "./hem";
import { beside, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { barnDoor, hatch, share } from "./openings";
import { gable } from "./roof";
import { flat, slab, timber, turned, vec, box } from "./slab";
import { block, plinth, SIDES, stoneInk, woodInk } from "./wall";

/* ---------- 小仓房 ---------- */
const BARN: WallSpec = {
    at: "board",
    tint: { board: "wall", stone: "stone" },
  },
  BARN_TOP: CoverSpec = { at: "tile", size: 0.27, dye: { roof: "#a2a9ac" } };
const barnRoof = (v: Values) =>
  coverOf(v, BARN_TOP, { w: num(v, "wide") + 0.3, d: num(v, "deep") + 0.26, pitch: rad(v, "pitch") * 1.12 });
/** 圆鼓鼓的弧顶，对开的大门，门上头一扇装草料的小门 */
const buildBarn = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    pitch = rad(v, "pitch"),
    cover = barnRoof(v),
    { size } = cover,
    thick = 0.035,
    g = {
      half: W / 2,
      eave: H + thick / Math.cos(pitch),
      front: D / 2 + 0.13,
      back: -D / 2 - 0.13,
      over: 0.12,
      pitch,
      flare: -num(v, "bulge"),
      sag: 0.02,
    },
    right = gable(g, 1),
    under = (x: number) => right.y(x, D / 2) - thick / Math.cos(pitch) + 0.014,
    skin = wallOf(v, BARN),
    fit = fitOf(v, skin),
    boardy = skin.kind === "board",
    wall = woodInk(str(v, "wall")),
    trim = woodInk(str(v, "wood")),
    { stone } = skin,
    foot = plinthed(skin) ? 0.13 : 0,
    doorW = Math.min(0.68, W * 0.5),
    doorH = Math.min(0.66, H - 0.06),
    winY = Math.max(0.31, H * 0.58),
    sides = share(-D / 2 + 0.12, D / 2 - 0.12, num(v, "side"), 0.32),
    rear = look % 2 ? 1 : -1,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...beside(W + 0.08, D + 0.08, "back", rear * W * 0.2),
            kind: (["bales", "wood", "bales", "ladder", "sacks"] as const)[look],
            wide: W * 0.42,
            tall: H * 1.25,
          },
        ]
      : [],
    /* 屋脊附近的坡很平，脊瓦也放平一点 */
    lean = Math.atan(-(right.y(size * 0.5) - right.y(0)) / (size * 0.5)),
    roof = gabled(cover, {
      g,
      seed: look,
      lean,
      wood: trim,
      nu: [5, 2, 2],
      nt: [7, 7, 5],
      /* 弯弯的檐板 */
      barge: {
        face: D / 2,
        out: 0.118,
        drop: 0.062 / Math.cos(pitch * 0.8),
        wide: 0.045,
        tall: 0.075,
        bends: [7, 3],
        seed: look + 63,
      },
    }),
    walls = SIDES(W, D).map((s) => s.wrap),
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: (x) => right.y(x) + cover.rise,
      lean: (x) => right.y(x) + (cover.form ? 0.03 : 0),
      ridge: right.y(0) + cover.rise,
      skin,
      cover,
      fit,
      wood: trim,
      foot,
      walls,
      door: { x: 0, wide: doorW, top: doorH + 0.06 },
      wing: look % 2 ? -1 : 1,
      lampY: H - 0.14,
    }),
    panes: Pane[] = [-1, 1].flatMap((s) =>
      sides
        .filter((z) => more.clear(s, z))
        .map((z, i) => ({
          on: walls[s > 0 ? 1 : 3],
          side: s > 0 ? 1 : 3,
          x: -z * s,
          y: winY,
          kind: fit.pane ?? "arch",
          size: 0.16,
          seed: look * 5 + i + s,
          lift: boardy ? 0.02 : 0.011,
          bare: boardy,
          roomy: (D - 0.24) / sides.length > 0.42,
          box: on(v, "box") ? i : undefined,
        })),
    );
  return {
    parts: [...roof.puts, ...more.parts],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: 0, z: D / 2 + 0.24, r: doorW * 0.55 }),
      ...leanFeet(props),
      ...more.feet,
    ],
    blocks: [...fence(W, D, H), ...leanBlocks(props), ...more.blocks],
    hem: [
      hemBox(W + 0.09, D + 0.09, [{ x: 0, z: D / 2, r: doorW / 2 + 0.07 }, ...leanGaps(props), ...more.gaps]),
      ...more.hem,
    ],
    lamps: [
      ...sides.flatMap((z) =>
        [-1, 1].filter((s) => more.clear(s, z)).map((s) => lampAt(s * (W / 2 + 0.07), winY, z)),
      ),
      ...more.lamps,
    ],
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      into.zone = "wall";
      yield* housed(into, skin, {
        w: W,
        d: D,
        from: 0,
        foot,
        top: (x) => under(x),
        eave: H,
        holes: holesOf(fit, panes, { x: 0, half: doorW / 2 + 0.03, y0: -1, y1: doorH + 0.03 }),
        thick: 0.1,
        seed: look + 1,
        detail,
      });
      plinth(into, {
        w: W + 0.03,
        d: D + 0.03,
        top: foot,
        gap: [-doorW / 2 - 0.03, doorW / 2 + 0.03],
        colours: stone,
        bed: bedded(skin, "board"),
        seed: look + 4,
        detail,
      });
      yield;
      yield* roof.body(l, detail);
      yield;
      into.zone = "open";
      const out = boardy ? 0.018 : fit.lift,
        face = flat([0, 0, D / 2 + out], 0),
        shade = (_: number, y: number) => 0.68 + 0.32 * smooth(0, 0.18, y);
      barnDoor(into, {
        wrap: face,
        x: 0,
        y: 0,
        wide: doorW,
        tall: doorH,
        leaves: 2,
        wood: wall,
        trim,
        seed: look + 5,
        detail,
        open: shade,
      });
      /* 上面的草料门，再伸出一根吊东西的木梁 */
      const y0 = Math.max(H + 0.02, doorH + 0.12),
        room = under(0.12) - y0,
        up = Math.min(0.26, room - 0.05);
      if (up > 0.13) {
        barnDoor(into, {
          wrap: face,
          x: 0,
          y: y0,
          wide: Math.min(0.24, up),
          tall: up,
          leaves: 1,
          wood: wall,
          trim,
          seed: look + 8,
          detail,
        });
        if (detail < 2 && room > 0.3) {
          const y = Math.min(under(0) - 0.05, y0 + up + 0.1);
          timber(into, [vec(0, y, D / 2 - 0.02), vec(0, y, D / 2 + 0.24)], {
            wide: 0.05,
            tall: 0.055,
            colours: trim,
            seed: look + 17,
          });
          turned(
            into,
            [
              [0.012, -0.012],
              [0.03, -0.01],
              [0.022, 0],
              [0.03, 0.01],
              [0.012, 0.012],
            ],
            9,
            {
              stuff: "wood",
              m: place([0, y - 0.052, D / 2 + 0.2], 0, 1, 0, Math.PI / 2),
              ink: () => ink(trim.base),
            },
          );
          rope(
            {
              path: [vec(0.026, y - 0.05, D / 2 + 0.2), vec(0.024, y - 0.2, D / 2 + 0.2)],
              r: 0.006,
              colour: ROPE,
              detail,
            },
            into,
          );
        }
      }
      /* 背面：腰上一道梁，底下两根大斜撑交叉着，山尖上也有一扇草料门 */
      into.zone = "trim";
      const behind = flat([0, 0, -D / 2 - out - 0.008], Math.PI),
        bar = (a: [number, number], b: [number, number], wide: number, k: number) => {
          const p = behind(...a),
            q = behind(...b);
          timber(into, [p.o, q.o], {
            wide,
            tall: 0.04,
            up: p.N,
            colours: trim,
            bevel: detail === 2 ? 0 : undefined,
            seed: look * 5 + k,
          });
        },
        half = W / 2 - 0.045;
      /* 木头墙、灰泥墙才钉大斜撑；一块块砌的墙自己就有样子 */
      if (boardy || skin.kind === "lap" || skin.kind === "plaster") {
        for (const s of [-1, 1]) bar([-half * s, 0.18], [half * s, H - 0.03], 0.058, 60 + s);
        bar([-half, 0.16], [half, 0.16], 0.06, 64);
        bar([-half - 0.02, H + 0.005], [half + 0.02, H + 0.005], 0.07, 65);
      }
      into.zone = "open";
      if (up > 0.13)
        barnDoor(into, {
          wrap: flat([0, 0, -D / 2 - out], Math.PI),
          x: 0,
          y: Math.max(y0, H + 0.05),
          wide: Math.min(0.26, up),
          tall: Math.min(up, under(0.13) - Math.max(y0, H + 0.05) - 0.04),
          leaves: 1,
          wood: wall,
          trim,
          seed: look + 28,
          detail,
        });
      into.zone = "trim";
      leanOn(l, props, look, detail);
      glaze(l, fit, panes, { wood: trim, detail, seed: look });
      yield* more.body(l, detail, holesOf(fit, panes));
      if (on(v, "cupola"))
        cupola(l, {
          y: right.y(0) + cover.rise + 0.03,
          z: 0,
          size: Math.min(0.26, W * 0.17),
          cover,
          wood: trim,
          wall,
          vane: look % 2 === 0,
          seed: look + 90,
          detail,
        });
      if (detail === 2) return;
      yield;
      for (const s of [-1, 1])
        for (const z of share(-D / 2, D / 2, sides.length + 1, 0.2))
          bracket(
            into,
            [s * (W / 2), right.y(W / 2 + 0.05) - 0.09, z],
            (s * Math.PI) / 2,
            [0.05, 0.06, 0.11],
            trim,
            look + 70,
          );
    },
  };
};
const ROPE = "#ecd0a2";
export const barn = house({
  id: "barn",
  name: "小仓房",
  staging: { as: ["hero", "far"], mood: ["farm"], wide: 1.25 },
  knobs: [
    roams(metres("wide", "多宽", 1, 2.4, 1.5), [1.2, 1.86]),
    roams(metres("deep", "多深", 1, 2.4, 1.5), [1.5, 2]),
    roams(metres("tall", "墙多高", 0.6, 1.4, 0.8, 0.02), [0.7, 1.06]),
    roams(steep(40, 25, 50), [31, 48]),
    {
      t: "num",
      key: "bulge",
      name: "屋顶多鼓",
      min: 0,
      max: 0.44,
      step: 0.02,
      at: 0.32,
      d: 2,
      roam: [0.02, 0.44],
    },
    ...wallKnobs(BARN),
    ...coverKnobs(BARN_TOP),
    roams(count("side", "侧面几扇窗", 0, 4, 2), [1, 2]),
    ...fitKnobs({ pane: "arch", shutter: false, box: false, boxed: 0.25 }),
    CLUTTER,
    { t: "tog", key: "cupola", name: "屋脊上的小气楼", zone: "roof", at: false, roam: 0.5 },
    ...extraKnobs({
      annex: ["none", "none", "shed", "shed", "room"],
      ivy: ["none", "none", "none", "none", "none", "green"],
      lantern: 0.5,
      mend: 0.4,
    }),
    colour("wall", "墙板和门", "#b8735e"),
    colour("wood", "木框", "#ecc4a2"),
    colour("stone", "石头", STONE),
  ],
  dyes: { wall: "boards", wood: null },
  build: buildBarn,
  parts: (v) => {
    const c = barnRoof(v),
      p = rad(v, "pitch"),
      half = num(v, "wide") / 2,
      y = gable(
        { half, eave: 0, front: 1, back: -1, over: 0.1, pitch: p, flare: -num(v, "bulge"), sag: 0 },
        1,
      ).y;
    return coverPieces(c, Math.atan((y(0) - y(c.size * 0.5)) / (c.size * 0.5)));
  },
});

/* ---------- 鸡舍 ---------- */
const COOP: WallSpec = {
    at: "board",
    kinds: ["board", "lap", "log"],
    tint: { board: "wall" },
    size: { board: { at: 0.105 }, plank: { at: 0.08 }, log: { at: 0.09 } },
  },
  COOP_TOP: CoverSpec = { at: "tile", size: 0.19, thick: 0.08, range: [0.12, 0.3] };
/** 架在四条腿上的小木屋，一块搭着横条的斜板通到门口，侧面挂一个下蛋的箱子 */
const buildCoop = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    floor = num(v, "legs"),
    H = floor + num(v, "tall"),
    pitch = rad(v, "pitch"),
    cover = coverOf(v, COOP_TOP),
    skin = wallOf(v, COOP),
    fit = fitOf(v, skin),
    boardy = skin.kind === "board",
    thick = 0.026,
    g = {
      half: W / 2,
      eave: H + thick / Math.cos(pitch),
      front: D / 2 + 0.1,
      back: -D / 2 - 0.1,
      over: 0.1,
      pitch,
      flare: 0.18,
      sag: 0.018,
    },
    right = gable(g, 1),
    under = (x: number) => right.y(x, D / 2) - thick / Math.cos(pitch) + 0.014,
    wall = woodInk(str(v, "wall")),
    trim = woodInk(str(v, "wood")),
    way = look % 2 ? 1 : -1,
    doorW = Math.min(0.19, W * 0.34),
    doorH = Math.min(0.27, H - floor - 0.04),
    doorX = way * W * 0.2,
    reach = Math.max(0.2, floor * 1.35),
    winX = -way * W * 0.24,
    winY = floor + (H - floor) * 0.6,
    roof = gabled(cover, {
      g,
      seed: look,
      board: thick,
      tuck: 0.008,
      wood: trim,
      nu: [4, 2, 2],
      nt: [4, 2, 2],
      barge: {
        face: D / 2,
        out: 0.092,
        drop: 0.045 / Math.cos(pitch),
        wide: 0.032,
        tall: 0.055,
        bends: [4, 2],
        seed: look + 53,
      },
    }),
    walls = SIDES(W, D).map((s) => s.wrap),
    hole = { y: winY, bare: boardy, lift: 0.018 },
    small = fit.pane ?? "round",
    panes: Pane[] = [
      { ...hole, on: walls[0], side: 0, x: winX, kind: small, size: Math.min(0.15, W * 0.2), seed: look },
      { ...hole, on: walls[2], side: 2, x: 0, kind: small, size: Math.min(0.16, W * 0.22), seed: look + 7 },
      {
        ...hole,
        on: walls[way > 0 ? 1 : 3],
        side: way > 0 ? 1 : 3,
        x: 0,
        kind: fit.pane ?? "square",
        size: Math.min(0.16, D * 0.26),
        seed: look + 9,
        roomy: true,
        box: on(v, "box") ? 0 : undefined,
      },
    ];
  return {
    parts: roof.puts,
    feet: [
      ...plot(W, D, 0.06),
      {
        x: doorX,
        z: D / 2 + reach * 0.6,
        rx: doorW * 0.7,
        rz: reach * 0.55,
        bare: 0.08,
        lush: LOWER,
        dark: 0.15,
        door: true,
      },
    ],
    blocks: fence(W, D, H),
    hem: [hemBox(W, D, [{ x: doorX, z: D / 2 + reach * 0.3, r: doorW * 0.9 }])],
    lamps: [
      lampAt(winX, winY, D / 2 + 0.06),
      lampAt(0, winY, -D / 2 - 0.06),
      lampAt(way * (W / 2 + 0.06), winY, 0),
    ],
    *body(into, detail, leafy) {
      const far = detail === 2,
        l = { solid: into, leafy };
      into.zone = "wall";
      yield* housed(into, skin, {
        w: W,
        d: D,
        from: floor,
        top: (x) => under(x),
        eave: H,
        holes: holesOf(fit, panes, {
          x: doorX,
          half: doorW / 2 + 0.01,
          y0: 0,
          y1: floor + doorH,
          round: "top",
        }),
        thick: 0.062,
        seed: look + 2,
        detail,
      });
      yield* roof.body(l, detail);
      into.zone = "trim";
      /* 轮子：四只实心的小木轮，轴横在底下，能推着换地方 */
      if (str(v, "stand") === "wheels") {
        const R = Math.min(floor * 0.52, 0.15),
          pale = woodInk("#c79a6e");
        for (const b of [-1, 1]) {
          const z = b * (D / 2 - R * 0.9);
          timber(into, [vec(-W / 2 - 0.05, R, z), vec(W / 2 + 0.05, R, z)], {
            wide: 0.036,
            tall: 0.036,
            colours: trim,
            seed: look + b + 81,
            bevel: far ? 0 : undefined,
          });
          for (const a of [-1, 1]) {
            timber(into, [vec(a * (W / 2 - 0.06), R, z), vec(a * (W / 2 - 0.06), floor, z)], {
              wide: 0.05,
              tall: 0.07,
              colours: trim,
              seed: look + a + 85,
              bevel: far ? 0 : undefined,
            });
            turned(
              into,
              [
                [0, -0.026],
                [R, -0.026],
                [R, 0.02],
                [R * 0.88, 0.026],
                [R * 0.8, 0.014],
                [R * 0.34, 0.014],
                [R * 0.3, 0.034],
                [0, 0.036],
              ],
              far ? 8 : detail ? 12 : 18,
              {
                stuff: "wood",
                crisp: true,
                m: place([a * (W / 2 + 0.035), R - 0.004, z], 0, 1, 0, (-a * Math.PI) / 2),
                ink: (t) => ink(t > 0.2 && t < 0.62 ? pale.light : pale.base),
              },
            );
          }
        }
      }
      /* 腿和底下的托梁 */
      for (const a of str(v, "stand") === "wheels" ? [] : [-1, 1])
        for (const b of [-1, 1])
          timber(
            into,
            [
              vec(a * (W / 2 - 0.005), -0.12, b * (D / 2 - 0.01)),
              vec(a * (W / 2 - 0.03), floor + 0.01, b * (D / 2 - 0.035)),
            ],
            { wide: 0.066, tall: 0.066, colours: trim, seed: look + a + b * 2 + 5 },
          );
      for (const b of [-1, 1])
        timber(
          into,
          [
            vec(-W / 2 - 0.035, floor + 0.005, b * (D / 2 + 0.004)),
            vec(W / 2 + 0.035, floor + 0.005, b * (D / 2 + 0.004)),
          ],
          { wide: 0.06, tall: 0.06, colours: trim, seed: look + b + 11 },
        );
      for (const a of [-1, 1])
        timber(
          into,
          [vec(a * (W / 2 + 0.004), floor + 0.004, -D / 2), vec(a * (W / 2 + 0.004), floor + 0.004, D / 2)],
          { wide: 0.058, tall: 0.058, colours: trim, seed: look + a + 15 },
        );
      slab(into, (x, y) => ({ o: vec(x, floor, y), X: vec(1, 0, 0), Y: vec(0, 0, 1), N: vec(0, -1, 0) }), {
        stuff: "wood",
        face: ink(wall.shade).multiplyScalar(0.7),
        rim: box(-W / 2, W / 2, -D / 2, D / 2),
        thick: 0.01,
        bevel: 0,
        thin: true,
        open: () => 0.5,
      });
      hatch(into, {
        wrap: flat([doorX, floor + 0.034, D / 2 + (boardy ? 0.012 : fit.lift - 0.006)], 0),
        wide: doorW,
        tall: doorH,
        frame: trim,
        seed: look + 5,
        detail,
      });
      glaze(l, fit, panes, { wood: trim, detail, seed: look });
      if (on(v, "vane"))
        weathercock(into, vec(0, right.y(0) + cover.rise + 0.05, D * 0.3), {
          seed: look,
          detail,
          tall: 0.22,
        });
      if (far) return;
      /* 斜板 */
      const a = vec(doorX, floor + 0.022, D / 2 + 0.03),
        b = vec(doorX, 0.02, D / 2 + reach + 0.05);
      timber(into, [a, b], { wide: doorW * 0.98, tall: 0.022, bevel: 0.005, colours: wall, seed: look + 21 });
      const bars = Math.max(3, Math.round(a.distanceTo(b) / 0.07));
      for (let i = 0; i < bars; i++) {
        const p = a
          .clone()
          .lerp(b, (i + 0.6) / bars)
          .add(vec(0, 0.017, 0.006));
        timber(into, [vec(p.x - doorW * 0.5, p.y, p.z), vec(p.x + doorW * 0.5, p.y, p.z)], {
          wide: 0.022,
          tall: 0.018,
          colours: trim,
          seed: look + 30 + i,
        });
      }
      /* 下蛋的箱子：挂在侧墙上，盖子斜着 */
      if (on(v, "nest")) {
        const x = -way * (W / 2 + 0.075),
          h = Math.min(0.16, (H - floor) * 0.5),
          deep = D * 0.62,
          y = floor + 0.045 + h / 2,
          out = -way;
        timber(into, [vec(x, y, -deep / 2), vec(x, y, deep / 2)], {
          wide: 0.15,
          tall: h,
          bevel: 0.008,
          colours: wall,
          seed: look + 41,
        });
        timber(
          into,
          [
            vec(x + out * 0.012, y + h / 2 + 0.016, -deep / 2 - 0.025),
            vec(x + out * 0.012, y + h / 2 + 0.016, deep / 2 + 0.025),
          ],
          {
            wide: 0.2,
            tall: 0.026,
            up: vec(out * 0.32, 0.95, 0).normalize(),
            colours: trim,
            seed: look + 42,
          },
        );
      }
    },
  };
};
export const coop = house({
  id: "coop",
  name: "鸡舍",
  staging: { as: ["near", "far"], mood: ["farm", "village"], wide: 0.75 },
  knobs: [
    roams(metres("wide", "多宽", 0.55, 1.3, 0.82, 0.02), [0.68, 1.1]),
    roams(metres("deep", "多深", 0.45, 1.2, 0.66, 0.02), [0.54, 0.9]),
    roams(metres("tall", "墙多高", 0.26, 0.6, 0.36, 0.02), [0.32, 0.5]),
    roams(metres("legs", "架多高", 0.12, 0.5, 0.26, 0.01), [0.17, 0.42]),
    ...wallKnobs(COOP),
    ...coverKnobs(COOP_TOP),
    roams(steep(42), [30, 55]),
    ...fitKnobs({ pane: "mix", shutter: false, box: false }),
    { t: "tog", key: "nest", name: "下蛋的箱子", at: true, roam: 0.6 },
    {
      t: "sel",
      key: "stand",
      name: "架在什么上",
      zone: "trim",
      at: "legs",
      options: [
        ["legs", "四条腿"],
        ["wheels", "轮子"],
      ],
      roam: ["legs", "legs", "wheels"],
    },
    { t: "tog", key: "vane", name: "风向标", zone: "roof", at: false, roam: 0.35 },
    colour("wall", "墙板", "#e2aa82"),
    colour("wood", "木框和腿", "#b37d5e"),
  ],
  dyes: { wall: "boards", wood: null },
  build: buildCoop,
  parts: (v) => coverPieces(coverOf(v, COOP_TOP), rad(v, "pitch")),
});

/* ---------- 门楼 ---------- */
/** 两根石墩托着一片小瓦顶，中间走路，横梁下挂一盏灯。先按屋脊朝前搭，再转过来 */
const TURN = new T.Matrix4().makeRotationY(-Math.PI / 2),
  TILED = { key: "kind", is: ["roof"] },
  GATE_TOP: CoverSpec = { at: "tile", size: 0.23, thick: 0.09, range: [0.14, 0.34], when: TILED };
/** 不盖瓦的两种门：一道石拱；两根圆木架一根横梁，底下吊一块牌子 */
const plainGate = (v: Values, look: number, kind: string): Build => {
  const wide = num(v, "wide"),
    pier = num(v, "pier"),
    tall = num(v, "tall"),
    at = wide / 2 + pier / 2,
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    arch = kind === "arch",
    deep = Math.min(0.42, pier * 1.1),
    r = dice(look * 31 + 7),
    /* 拱：从墩子上面起，绕半圈。拱心离地多高 */
    spring = Math.max(0.3, Math.min(num(v, "stand") + 0.1, tall - wide * 0.32)),
    post = Math.min(0.085, pier * 0.3),
    lampY = arch ? spring + wide / 2 - 0.24 : tall - 0.34;
  return {
    parts: [],
    feet: [
      ...[-1, 1].map((s) => ({
        x: s * at,
        z: 0,
        rx: arch ? pier * 0.6 : 0.13,
        rz: arch ? deep * 0.6 : 0.13,
        bare: 0.09,
        lush: LOWER,
        dark: 0.5,
      })),
      { x: 0, z: 0, rx: wide * 0.42, rz: pier * 1.1, bare: 0.08, lush: LOWER, dark: 0.12 },
    ],
    blocks: [-1, 1].map((s) => ({ t: "post", x: s * at, z: 0, r: arch ? pier * 0.55 : 0.1, top: tall })),
    hem: [-1, 1].map((s) =>
      hemBox(
        /* 圆木脚下垒着一圈石头，小草绕着石头长 */
        arch ? pier * 1.16 : 0.4,
        arch ? deep * 1.16 : 0.4,
        [{ x: 0, z: 0, r: wide * 0.45 }],
        [s * at, 0],
      ),
    ),
    lamps: on(v, "lamp") ? [{ x: 0, y: lampY, z: 0, r: 0.9, colour: "#ffc873", power: 1.4 }] : [],
    *body(into, detail) {
      const far = detail === 2;
      if (arch) {
        const rows = far ? 1 : Math.max(2, Math.round((spring + 0.1) / 0.16)),
          R = wide / 2 + pier * 0.42,
          n = far ? 7 : 11;
        for (const s of [-1, 1])
          for (let i = 0; i < rows; i++) {
            const h = (spring + 0.1) / rows,
              k = 1.02 + (r() - 0.5) * 0.08 + (i ? 0 : 0.1);
            block(
              into,
              place([s * at, h * (i + 0.5) - 0.1, 0], (r() - 0.5) * 0.05),
              [pier * k, h - 0.006, deep * k],
              stone,
              look * 5 + i + s * 3 + 20,
              { detail, chop: 0.028 },
            );
          }
        /* 拱石：一块块楔着，拱顶那块大一点 */
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * Math.PI,
            top = i === (n - 1) / 2;
          block(
            into,
            place([Math.cos(a) * R, spring + Math.sin(a) * R, 0], 0, 1, 0, a - Math.PI / 2),
            [
              ((Math.PI * R) / n) * (top ? 1.16 : 1.08),
              pier * (top ? 1.06 : 0.84),
              deep * (top ? 1.12 : 0.98),
            ],
            stone,
            look * 7 + i + 60,
            { detail, chop: 0.024 },
          );
        }
      } else {
        for (const s of [-1, 1]) {
          limb(
            {
              path: [
                vec(s * at, -0.08, 0),
                vec(s * (at + 0.012), tall * 0.5, 0.01),
                vec(s * at, tall + 0.1, 0),
              ],
              radius: (t) => post * (1.12 - 0.2 * t),
              around: far ? 6 : 11,
              rows: far ? 2 : 6,
              cap: true,
              colours: wood,
              seed: look + s + 5,
            },
            into,
          );
          for (let i = 0; i < (far ? 1 : 5); i++) {
            const a = (i / 5) * 6.283 + r();
            block(
              into,
              place([s * at + Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12], a),
              [0.13, 0.13, 0.12],
              stone,
              look + i + s * 9 + 30,
              { detail, chop: 0.03 },
            );
          }
        }
        limb(
          {
            path: [vec(-at - 0.24, tall - 0.01, 0), vec(0, tall + 0.035, 0), vec(at + 0.24, tall - 0.015, 0)],
            radius: (t) => post * (0.98 - 0.06 * Math.sin(t * Math.PI)),
            around: far ? 6 : 11,
            rows: far ? 3 : 9,
            cap: true,
            colours: wood,
            seed: look + 9,
          },
          into,
        );
        if (!far)
          for (const s of [-1, 1]) {
            /* 横梁和柱子交叉的地方缠几圈绳 */
            for (let i = 0; i < 3; i++)
              into.add(
                hoop({
                  R: post * 1.02,
                  r: 0.0165,
                  colour: ROPE,
                  seed: i + s,
                  detail,
                  tuck: [i === 0, i === 2],
                }),
                place([s * at, tall - 0.03 + i * 0.03, 0], i * 2),
              );
            timber(into, [vec(s * at, tall - 0.3, 0), vec(s * (at - 0.24), tall - 0.02, 0)], {
              wide: 0.045,
              tall: 0.05,
              colours: wood,
              seed: look + s + 12,
            });
          }
        /* 吊着的牌子 */
        const w = Math.min(0.5, wide * 0.56),
          y = tall - 0.2;
        if (!on(v, "lamp") || !far) {
          timber(into, [vec(-w / 2, y - 0.055, 0), vec(w / 2, y - 0.055, 0)], {
            wide: 0.036,
            tall: 0.15,
            colours: woodInk("#d2ab7c"),
            seed: look + 14,
            bevel: far ? 0 : 0.01,
          });
          for (const s of far ? [] : [-1, 1])
            rope(
              {
                path: [vec(s * w * 0.38, y, 0), vec(s * w * 0.38, tall, 0)],
                r: 0.0065,
                colour: ROPE,
                detail,
              },
              into,
            );
        }
      }
      if (on(v, "lamp"))
        lantern(into, [arch ? 0 : at - 0.02, arch ? lampY : tall - 0.42, arch ? 0 : 0.17], {
          wood,
          seed: look,
          detail,
          s: arch ? 1.2 : 1,
          back: arch ? undefined : 0.17,
        });
      if (arch && on(v, "lamp") && !far)
        rope(
          {
            path: [vec(0, lampY + 0.12, 0), vec(0, spring + wide / 2 + 0.02, 0)],
            r: 0.0065,
            colour: ROPE,
            detail,
          },
          into,
        );
    },
  };
};
const buildGate = (v: Values, look: number): Build => {
  const r = dice(look * 29 + 17),
    wide = num(v, "wide"),
    pier = num(v, "pier"),
    base = num(v, "stand"),
    top = Math.max(base + 0.3, num(v, "tall")),
    pitch = rad(v, "pitch"),
    thick = 0.03,
    half = pier * 0.62,
    at = wide / 2 + pier / 2,
    g = {
      half,
      eave: top,
      front: at + pier / 2 + 0.16,
      back: -at - pier / 2 - 0.16,
      over: 0.14,
      pitch,
      flare: 0.16,
      sag: 0.03,
    },
    right = gable(g, 1),
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    post = Math.min(0.12, pier * 0.4),
    beam = top - 0.075,
    lampY = beam - 0.05 - 0.17,
    roof = gabled(coverOf(v, GATE_TOP), {
      g,
      seed: look,
      left: 21,
      board: thick,
      wood,
      nu: [6, 2, 2],
      nt: [4, 2, 2],
    });
  const kind = str(v, "kind");
  if (kind !== "roof") return plainGate(v, look, kind);
  return {
    parts: roof.puts.map((p) => ({ ...p, m: TURN.clone().multiply(p.m) })),
    /* 中间是路，草不长；两墩脚下各一块土 */
    feet: [
      ...[-1, 1].map((s) => ({
        x: s * at,
        z: 0,
        rx: pier * 0.6,
        rz: pier * 0.6,
        bare: 0.09,
        lush: LOWER,
        dark: 0.5,
      })),
      { x: 0, z: 0, rx: wide * 0.42, rz: pier * 1.1, bare: 0.08, lush: LOWER, dark: 0.12 },
    ],
    blocks: [-1, 1].map((s) => ({ t: "post", x: s * at, z: 0, r: pier * 0.6, top })),
    hem: [-1, 1].map((s) => hemBox(pier * 1.08, pier * 1.08, [{ x: 0, z: 0, r: wide * 0.45 }], [s * at, 0])),
    lamps: on(v, "lamp") ? [{ x: 0, y: lampY + 0.06, z: 0, r: 0.9, colour: "#ffc873", power: 1.4 }] : [],
    *body(into, detail, leafy) {
      const s = into,
        far = detail === 2,
        span = Math.max(2, Math.round((base + 0.1) / 0.17));
      for (const side of [-1, 1]) {
        /* 石墩：一层一整块，大小错开；最上面压一块宽的 */
        for (let i = 0; i < (far ? 1 : span); i++) {
          const h = (base + 0.1) / (far ? 1 : span),
            k = 1 + (r() - 0.5) * 0.09 + (i === 0 ? 0.06 : 0),
            split = !far && i % 2 === 1,
            y = -0.1 + h * (i + 0.5);
          if (split)
            for (const p of [-1, 1])
              block(
                s,
                place([side * at + p * pier * 0.25 * k, y, 0], (r() - 0.5) * 0.04),
                [pier * 0.5 * k - 0.006, h - 0.006, pier * k],
                stone,
                look * 5 + i + p + side * 3 + 40,
                { detail, chop: 0.024 },
              );
          else
            block(
              s,
              place([side * at, y, 0], (r() - 0.5) * 0.05),
              [pier * k, h - 0.006, pier * k],
              stone,
              look * 5 + i + side * 3 + 20,
              { detail, chop: 0.026 },
            );
        }
        block(
          s,
          place([side * at, base + 0.035, 0], (r() - 0.5) * 0.04),
          [pier * 1.2, 0.075, pier * 1.2],
          stone,
          look + side + 80,
          { detail, chop: 0.02 },
        );
        timber(s, [vec(side * at, base + 0.06, 0), vec(side * at, right.y(0) - 0.05, 0)], {
          wide: post,
          tall: post,
          colours: wood,
          seed: look + side + 5,
        });
        if (far) continue;
        const y = right.y(half) - 0.06;
        timber(s, [vec(side * at, y, -half - 0.05), vec(side * at, y, half + 0.05)], {
          wide: 0.065,
          tall: 0.06,
          colours: wood,
          seed: look + side + 8,
        });
        /* 门洞两边的弯撑：合起来像一道浅浅的拱 */
        const k = Math.min(wide * 0.36, 0.3),
          x = side * (at - post * 0.4);
        timber(
          s,
          [
            vec(x, beam - k * 0.85, 0),
            vec(x - side * k * 0.36, beam - k * 0.34, 0),
            vec(x - side * k, beam - 0.02, 0),
          ],
          { wide: 0.055, tall: 0.06, up: vec(0, 0, 1), colours: wood, seed: look + side + 12 },
        );
        for (const z of [1, -1])
          timber(s, [vec(side * at, y - 0.15, z * 0.03), vec(side * at, y - 0.01, z * half * 0.8)], {
            wide: 0.042,
            tall: 0.045,
            colours: wood,
            seed: look + side + z * 2 + 15,
          });
      }
      yield;
      timber(s, [vec(-at - 0.13, beam, 0), vec(at + 0.13, beam, 0)], {
        wide: 0.085,
        tall: 0.1,
        colours: wood,
        seed: look + 3,
      });
      const top = lump();
      yield* roof.body(top, detail);
      s.add(top.solid, TURN);
      leafy.add(top.leafy, TURN);
      if (!on(v, "lamp")) return;
      /* 小灯笼：木顶木底，中间一圈会亮的 */
      const m = place([0, lampY, 0]),
        w = { base: ink(wood.base), light: ink(wood.light) },
        glow = ink("#ffdf9f");
      if (!far)
        rope({ path: [vec(0, lampY + 0.13, 0), vec(0, beam - 0.03, 0)], r: 0.0065, colour: ROPE, detail }, s);
      glassTube(
        s,
        [
          [0.034, 0.012],
          [0.05, 0.05],
          [0.044, 0.1],
        ],
        far ? 6 : 10,
        { m, heart: vec(0, 0.052, 0), kind: "flame", ink: glow, seed: 3 },
      );
      turned(
        s,
        [
          [0, -0.006],
          [0.036, -0.006],
          [0.042, 0.006],
          [0.036, 0.018],
        ],
        far ? 6 : 10,
        { stuff: "wood", m, ink: () => w.base },
      );
      turned(
        s,
        [
          [0.04, 0.092],
          [0.064, 0.096],
          [0.05, 0.116],
          [0.018, 0.14],
          [0, 0.142],
        ],
        far ? 6 : 10,
        { stuff: "wood", m, ink: (_, n) => blend(w.base, w.light, Math.max(0, n.y)) },
      );
    },
  };
};
export const gate = house({
  id: "gatehouse",
  name: "门楼",
  staging: { as: ["near"], mood: ["village", "garden", "east", "farm"], wide: 0.85 },
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "门的做法",
      zone: "whole",
      at: "roof",
      options: [
        ["roof", "带瓦顶"],
        ["arch", "一道石拱"],
        ["logs", "圆木横梁"],
      ],
      roam: ["roof", "roof", "arch", "logs"],
    },
    roams(metres("wide", "门洞多宽", 0.5, 1.6, 0.84, 0.02), [0.74, 1.14]),
    roams(metres("tall", "檐口多高", 0.8, 1.8, 1.16, 0.02), [1.04, 1.4]),
    roams(metres("pier", "石墩多粗", 0.2, 0.5, 0.31, 0.01), [0.25, 0.39]),
    {
      ...metres("stand", "石墩多高", 0.15, 1.2, 0.56, 0.02),
      roam: [0.26, 0.86],
      needs: { key: "kind", is: ["roof", "arch"] },
    } as Knob,
    ...coverKnobs(GATE_TOP),
    { ...steep(38), roam: [28, 50], needs: TILED } as Knob,
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.7 },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  build: buildGate,
  parts: (v) => coverPieces(coverOf(v, GATE_TOP), rad(v, "pitch")),
});

export default [barn, coop, gate];
