import { blend, ink, place } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  type Block,
  type Foot,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { lantern, railing } from "./bits";
import { housed, wallKnobs, wallOf, type WallSpec } from "./clad";
import { BARE, colour, house, lampAt, LOOKS, LOWER, metres, rad, roams, steep, type Build } from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { weathercock } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { footed } from "./hem";
import { lifebuoy } from "./lean";
import { lodge } from "./lodge";
import { door, doorHole, doorSize } from "./openings";
import { capOver, dome } from "./roof";
import { flat, timber, turned, vec } from "./slab";
import { boards, doorInk, SIDES } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    kinds: ["board", "lap", "log", "plaster"],
    tint: { board: "wall" },
    size: { board: { at: 0.115 }, log: { at: 0.1 } },
  },
  COVER: CoverSpec = { at: "straw", size: 0.26, thick: 0.11 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.5, d: num(v, "deep") + 0.5, pitch: rad(v, "pitch") });
/** 高脚屋：几排木桩把屋子架在半空，前面留一片带栏杆的露台，厚厚的草顶伸出去老远；一道木梯斜着上来 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    F = num(v, "legs"),
    H = F + num(v, "tall"),
    deckZ = num(v, "deck"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin),
    { wood } = skin,
    boardy = skin.kind === "board",
    pitch = rad(v, "pitch"),
    over = num(v, "over"),
    way = look % 2 ? -1 : 1,
    tent = str(v, "shape") === "gable",
    /* 屋子靠后，露台在前；整个台子比屋子宽一圈 */
    lip = 0.13,
    X = W / 2 + lip,
    Z1 = D / 2 + deckZ,
    Z0 = -D / 2 - lip,
    short = Math.min(W, D) / 2 + over,
    ridge = Math.max(0.1, W / 2 + over - short * 0.8),
    skirt = dome({
      eave: H - 0.03,
      wide: W / 2 + over,
      deep: D / 2 + over,
      square: 4,
      rise: short * Math.tan(pitch),
      round: 0.22,
      ridge,
      droop: 0.05,
    }),
    hip = domed(cover, {
      skin: skirt,
      seed: look + 5,
      board: 0.03,
      wood,
      nu: [44, 28, 18],
      nt: [5, 4, 3],
      ridge,
    }),
    hall = lodge({
      w: W,
      d: D,
      tall: H,
      from: F,
      pitch,
      over: over * 0.8,
      front: over * 0.8,
      flare: 0.16,
      sag: 0.03,
      cover,
      wood,
      seed: look,
    }),
    { wide: doorW, tall: doorH } = doorSize(fit.door, 0.33, Math.min(0.54, H - F - 0.05), W * 0.4),
    doorX = -way * (W / 2 - doorW / 2 - 0.12) * num(v, "door-at"),
    winX = way * (W / 4 + 0.02),
    winY = F + (H - F) * 0.56,
    walls = SIDES(W, D).map((s) => s.wrap),
    base = { y: winY, kind: fit.pane ?? ("square" as const), bare: boardy, lift: boardy ? 0.02 : 0.009 },
    panes: Pane[] = [
      {
        ...base,
        on: walls[0],
        side: 0,
        x: winX,
        size: 0.18,
        seed: look,
        roomy: true,
        box: on(v, "box") ? 1 : undefined,
      },
      ...[1, 3].map((side) => ({
        ...base,
        on: walls[side],
        side,
        x: 0,
        size: 0.18,
        seed: look + side,
        roomy: true,
      })),
      { ...base, on: walls[2], side: 2, x: way * W * 0.18, size: 0.18, seed: look + 7, roomy: true },
    ],
    /* 桩：横三列，竖三排 */
    cols = X > 0.74 ? [-1, 0, 1] : [-1, 1],
    piles = [Z0 + 0.09, (Z0 + Z1) / 2, Z1 - 0.08].flatMap((z) => cols.map((c) => ({ x: c * (X - 0.09), z }))),
    ladX = doorX,
    ladder = F * 0.62 + 0.1,
    lit = on(v, "lamp"),
    lampX = way * (X - 0.06),
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06), face: Math.atan2(q.N.x, q.N.z) };
      }),
      ...(lit ? [{ x: lampX, y: F + 0.5, z: Z1 - 0.02, r: 0.9, colour: "#ffc873", power: 1.2 }] : []),
    ],
    peak = tent ? hall.ridge : skirt.at(0, 0.999).y;
  return {
    parts: tent
      ? hall.tiles
      : [
          ...hip.puts,
          /* 顶上那条短屋脊盖脊瓦 */
          ...(cover.form
            ? capOver([vec(-ridge - 0.04, peak, 0), vec(ridge + 0.04, peak, 0)], {
                size: cover.size,
                form: cover.form,
                seed: look + 6,
                base: LOOKS,
                pitch: 0.7,
              })
            : []),
        ],
    feet: [
      ...piles.map((p): Foot => ({ ...p, rx: 0.06, rz: 0.06, bare: 0.06, lush: LOWER, dark: 0.35 })),
      { x: 0, z: (Z0 + Z1) / 2, rx: X * 0.9, rz: (Z1 - Z0) * 0.46, clear: 0, trim: 0.5, dark: 0.2 },
      {
        x: ladX,
        z: Z1 + ladder * 0.86,
        rx: 0.22,
        rz: 0.2,
        bare: BARE * 0.8,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
    ],
    blocks: [
      ...piles.map((p): Block => ({ t: "post", ...p, r: 0.06, top: F })),
      { t: "post", x: ladX, z: Z1 + ladder * 0.6, r: 0.1, top: 0.24 },
    ],
    hem: [],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        seed = look * 13;
      into.zone = "trim";
      /* 桩：圆木，往下扎进土里。摆在水边也够长 */
      for (const [i, p] of piles.entries())
        turned(
          into,
          [
            [0.052, -0.4],
            [0.05, 0.05],
            [0.046, F - 0.05],
          ],
          far ? 5 : 9,
          {
            stuff: "wood",
            m: place([p.x, 0, p.z]),
            seed: seed + i,
            ink: (t, n) =>
              blend(ink(wood.base), ink(t < 0.4 ? wood.shade : wood.light), 0.2 + 0.25 * Math.max(0, n.x)),
          },
        );
      /* 桩之间的斜撑，只在外圈打 */
      if (!far && F > 0.34)
        for (const s of [-1, 1]) {
          for (const [a, b] of [
            [Z0 + 0.09, (Z0 + Z1) / 2],
            [(Z0 + Z1) / 2, Z1 - 0.08],
          ])
            timber(into, [vec(s * (X - 0.05), F * 0.2, a), vec(s * (X - 0.05), F - 0.1, b)], {
              wide: 0.03,
              tall: 0.036,
              up: vec(1, 0, 0),
              colours: wood,
              seed: seed + s + 21,
            });
          timber(into, [vec(s * (X - 0.12), F * 0.24, Z0 + 0.05), vec(s * 0.04, F - 0.1, Z0 + 0.05)], {
            wide: 0.03,
            tall: 0.036,
            up: vec(0, 0, 1),
            colours: wood,
            seed: seed + s + 25,
          });
        }
      /* 台面 */
      const mid = (Z0 + Z1) / 2;
      if (far)
        timber(into, [vec(-X, F - 0.035, mid), vec(X, F - 0.035, mid)], {
          wide: Z1 - Z0,
          tall: 0.07,
          bevel: 0,
          colours: wood,
          seed,
        });
      else {
        boards(
          into,
          (x, q) => ({ o: vec(x, F - 0.016, -q), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
          {
            x0: -X + 0.02,
            x1: X - 0.02,
            y0: -Z1 + 0.02,
            top: () => -Z0 - 0.02,
            wide: 0.13,
            colours: wood,
            seed: seed + 4,
            detail,
          },
        );
        timber(into, [vec(-X + 0.03, F - 0.034, mid), vec(X - 0.03, F - 0.034, mid)], {
          colours: { ...wood, base: wood.shade, light: wood.shade },
          seed: 3,
          wide: Z1 - Z0 - 0.06,
          tall: 0.02,
          bevel: 0.002,
        });
        for (const z of [Z0 + 0.02, Z1 - 0.02])
          timber(into, [vec(-X - 0.03, F - 0.055, z), vec(X + 0.03, F - 0.055, z)], {
            wide: 0.055,
            tall: 0.09,
            colours: wood,
            seed: seed + 8,
          });
        for (const s of [-1, 1])
          timber(
            into,
            [vec(s * (X - 0.01), F - 0.055, Z0 + 0.02), vec(s * (X - 0.01), F - 0.055, Z1 - 0.02)],
            { wide: 0.05, tall: 0.084, colours: wood, seed: seed + s + 11 },
          );
      }
      yield;
      /* 屋子 */
      into.zone = "wall";
      yield* housed(into, skin, {
        w: W,
        d: D,
        from: F - 0.004,
        top: tent ? (x) => hall.under(x) + 0.008 : (x, z) => skirt.under(x, z) - 0.02,
        eave: H,
        holes: holesOf(fit, panes, {
          ...doorHole(doorX, { wide: doorW, tall: F + doorH }, fit.door, !!fit.stone),
        }),
        thick: 0.076,
        seed: look + 2,
        detail,
      });
      yield* tent ? hall.roof(l, detail) : hip.body(l, detail);
      into.zone = "trim";
      door(into, {
        wrap: flat([doorX, F, D / 2 + (boardy ? 0.018 : (fit.deep ?? 0.008))], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(str(v, "wall")),
        frame: wood,
        deep: boardy ? undefined : fit.deep,
        seed: look + 5,
        detail,
      });
      glaze(l, { ...fit, stone: undefined }, panes, { wood, detail, seed: look });
      yield;
      /* 露台：前檐下两根柱子，三面栏杆，正对着门的地方留口 */
      const e = X - 0.04,
        zf = Z1 - 0.04,
        rail = { low: F + 0.055, high: F + 0.25, wood, detail },
        gap = 0.17,
        fence = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>, k: number) => {
          const long = a.distanceTo(b);
          if (long < 0.1) return;
          if (far)
            timber(into, [a.setY(rail.high), b.setY(rail.high)], {
              wide: 0.04,
              tall: 0.05,
              colours: wood,
              seed: k,
              bevel: 0,
            });
          else railing(into, a, b, { ...rail, posts: Math.max(1, Math.round(long / 0.17)), seed: seed + k });
        };
      if (on(v, "rail"))
        for (const s of [-1, 1]) {
          fence(vec(s * e, 0, D / 2 + 0.04), vec(s * e, 0, zf), 60 + s);
          fence(vec(s * e, 0, zf), vec(ladX + s * gap, 0, zf), 66 + s);
          for (const [x, z] of [
            [s * e, zf],
            [ladX + s * gap, zf],
          ])
            timber(into, [vec(x, F - 0.02, z), vec(x, F + 0.29, z)], {
              wide: 0.045,
              tall: 0.045,
              colours: wood,
              seed: seed + s + 70,
              bevel,
            });
        }
      /* 梯子 */
      const z0 = Z1 + ladder,
        n = Math.max(3, Math.round(F / 0.125));
      for (const s of [-1, 1])
        timber(into, [vec(ladX + s * 0.14, -0.05, z0 + 0.03), vec(ladX + s * 0.14, F - 0.02, Z1 - 0.02)], {
          wide: 0.04,
          tall: 0.085,
          colours: wood,
          seed: seed + s + 30,
          bevel,
        });
      for (let i = 0; i < (far ? 3 : n); i++) {
        const t = (i + 0.8) / ((far ? 3 : n) + 0.25);
        timber(
          into,
          [vec(ladX - 0.155, F * t, z0 + (Z1 - z0) * t), vec(ladX + 0.155, F * t, z0 + (Z1 - z0) * t)],
          {
            wide: 0.1,
            tall: 0.028,
            colours: {
              base: wood.light,
              light: "#" + blend(ink(wood.light), ink("#fff0d6"), 0.3).getHexString(),
              shade: wood.base,
            },
            seed: seed + i + 34,
            bevel,
          },
        );
      }
      if (lit) {
        timber(into, [vec(lampX, F - 0.02, Z1 - 0.04), vec(lampX, F + 0.62, Z1 - 0.04)], {
          wide: 0.036,
          tall: 0.036,
          colours: wood,
          seed: seed + 80,
          bevel,
        });
        lantern(into, [lampX, F + 0.5, Z1 + 0.05], { wood, seed: look, detail, back: 0.09 });
      }
      if (on(v, "buoy")) {
        const one = place([(W / 2 + 0.05) * way, F + (H - F) * 0.36, -D * 0.28], (way * Math.PI) / 2);
        lifebuoy(into, one, 0.1, detail);
      }
      if (on(v, "vane"))
        weathercock(into, vec(0, peak + cover.rise + 0.05, 0), { seed: look, detail, tall: 0.24 });
    },
  };
};
const cabin = house({
  id: "stilt-house",
  name: "高脚屋",
  staging: { as: ["hero", "far"], mood: ["coast", "wild", "valley", "camp"], wide: 1.25 },
  knobs: [
    roams(metres("wide", "多宽", 0.8, 2, 1.26, 0.02), [1.08, 1.6]),
    roams(metres("deep", "多深", 0.7, 1.6, 0.96, 0.02), [0.84, 1.2]),
    roams(metres("tall", "墙多高", 0.44, 0.9, 0.6, 0.02), [0.54, 0.72]),
    roams(metres("legs", "架多高", 0.2, 1.2, 0.52, 0.02), [0.36, 0.86]),
    { ...metres("deck", "露台多深", 0.2, 0.9, 0.5, 0.02), zone: "whole", roam: [0.38, 0.66] } as Knob,
    ...wallKnobs(SKIN),
    {
      t: "sel",
      key: "shape",
      name: "顶的样子",
      zone: "roof",
      at: "hip",
      options: [
        ["hip", "四面坡"],
        ["gable", "双坡"],
      ],
      roam: ["hip", "gable"],
    },
    ...coverKnobs(COVER),
    roams(steep(46, 28, 60), [37, 56]),
    { ...metres("over", "屋檐伸多远", 0.1, 0.4, 0.26, 0.01), roam: [0.2, 0.32] } as Knob,
    {
      t: "num",
      key: "door-at",
      name: "门靠边多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.5, 1],
    },
    ...fitKnobs({
      door: "flat",
      pane: "square",
      shutter: true,
      box: true,
      doors: ["flat", "flat", "arch", "dutch", "glass"],
      panes: ["square", "square", "wide", "round", "arch"],
    }),
    { t: "tog", key: "rail", name: "栏杆", at: true, roam: 0.9 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.75 },
    { t: "tog", key: "buoy", name: "墙上的救生圈", zone: "trim", at: false, roam: 0.4 },
    { t: "tog", key: "vane", name: "风向标", zone: "roof", at: false, roam: 0.3 },
    { ...colour("wall", "墙板", "#c39570"), needs: { key: "skin", is: ["board"] } },
    colour("wood", "木桩和露台", "#ad7f60"),
  ],
  dyes: { wall: "boards" },
  styles: [
    { name: "海边白屋", values: { skin: "lap", cover: "shake" }, wild: 1 },
    { name: "瓦顶高屋", values: { cover: "tile" }, wild: 1 },
    { name: "圆木高屋", values: { skin: "log", cover: "turf" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), str(v, "shape") === "gable" ? rad(v, "pitch") : 0.7),
});
/* 脚是一根根桩，小草各围着一根长 */
export const stiltHouse: typeof cabin = {
  ...cabin,
  lay(site, v, world) {
    const laid = cabin.lay(site, v, world);
    return { ...laid, skirt: footed(laid.feet, []) };
  },
};

export default stiltHouse;
