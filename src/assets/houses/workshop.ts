import * as T from "three";
import { blend, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { lantern } from "./bits";
import {
  boxed,
  footing,
  plinthed,
  plinthKnob,
  PLASTERY,
  wallKnobs,
  wallOf,
  type Hole,
  type Wall,
  type WallSpec,
} from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  count,
  fence,
  house,
  lampAt,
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
import { fitKnobs, fitOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { homestead, quarter } from "./homestead";
import { leanBlocks, leanFeet, leanOn, type Lean } from "./lean";
import { barnDoor, share } from "./openings";
import { hangingSign, type Emblem } from "./signs";
import { arch, corral, flat, loft, slab, timber, turned, vec, type XY } from "./slab";
import { block, SIDES, woodInk } from "./wall";

const SKIN: WallSpec = { at: "brick", tint: { plaster: "wall", stone: "stone" } },
  COVER: CoverSpec = { at: "slate", size: 0.3 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "deep") + 0.26, d: num(v, "wide") + 0.26, pitch: rad(v, "pitch") });

/** 高烟囱：一圈圈砖往上收，肩上、口上各挑出两道 */
const tallStack = function* (
  into: Solid,
  o: { x: number; z: number; to: number; wide: number; skin: Wall; seed: number; detail: Detail },
): Generator<void, void> {
  const { x, z, to, wide: w, skin, detail, seed } = o,
    one = new Solid(),
    far = detail === 2,
    base = to * 0.3,
    k = (y: number) => (y < base ? 1.42 : 1.06 - 0.2 * smooth(base, to, y)),
    /* 墙不是砖的，烟囱照样用砖砌 */
    clay = skin.kind === "brick" ? skin.colour : skin.brick,
    tone = ink(clay);
  one.zone = "roof";
  loft(
    one,
    [-0.15, base - 0.002, base + 0.03, to].map((y) =>
      corral(w * k(y) * (far ? 1 : 0.9), w * k(y) * (far ? 1 : 0.9), 0.01, y, 1),
    ),
    { stuff: far ? "tile" : "mortar", ink: () => (far ? tone : blend(tone, ink("#f3e2cd"), 0.45)), seed },
  );
  if (!far) {
    const brick: Wall =
        skin.kind === "brick"
          ? { ...skin, size: Math.max(0.1, skin.size) }
          : { ...skin, kind: "brick", size: 0.1, colour: clay },
      part = (y0: number, y1: number, wide: number) =>
        boxed(one, brick, {
          w: wide,
          d: wide,
          y0,
          top: () => y1,
          eave: y1,
          seed: seed + y0 * 10,
          detail: 1,
          open: (y) => 0.7 + 0.3 * smooth(0, 0.2, y),
        });
    yield* part(-0.04, base, w * 1.36);
    const steps = Math.max(2, Math.round((to - base) / 0.6));
    for (let i = 0; i < steps; i++) {
      const a = base + 0.05 + ((to - base - 0.05) * i) / steps,
        b = base + 0.05 + ((to - base - 0.05) * (i + 1)) / steps;
      yield* part(a, b, w * (k((a + b) / 2) - 0.05));
      yield;
    }
  }
  const ring = (y: number, wide: number, tall: number, n: number) =>
    block(one, place([0, y, 0]), [wide, tall, wide], skin.stone, seed + n, {
      detail: far ? 2 : 1,
      chop: 0.018,
    });
  ring(base + 0.022, w * 1.56, 0.06, 1);
  ring(to - 0.09, w * 1.04, 0.05, 2);
  ring(to - 0.02, w * 1.18, 0.075, 3);
  loft(
    one,
    [to + 0.0185, to + 0.019].map((y) => corral(w * 0.56, w * 0.56, 0.01, y, 1)),
    { stuff: "stone", ink: () => ink("#4a4348"), lid: true, open: () => 0.4 },
  );
  into.add(one, place([x, 0, z]));
};
/** 铁砧搁在木墩上，旁边立一把锤子 */
const anvil = (into: Solid, m: T.Matrix4, detail: Detail) => {
  const one = new Solid(),
    far = detail === 2,
    iron = { base: "#77747a", light: "#a9a5a6", shade: "#5a585f" },
    log = woodInk("#b98a63");
  turned(
    one,
    [
      [0.105, -0.04],
      [0.1, 0.17],
      [0.09, 0.18],
      [0, 0.181],
    ],
    far ? 7 : 12,
    { stuff: "wood", crisp: true, ink: (_, n) => ink(n.y > 0.5 ? log.light : log.base) },
  );
  timber(one, [vec(-0.07, 0.2, 0), vec(0.07, 0.2, 0)], {
    wide: 0.09,
    tall: 0.036,
    colours: iron,
    seed: 2,
    bevel: far ? 0 : 0.006,
  });
  timber(one, [vec(-0.035, 0.235, 0), vec(0.035, 0.235, 0)], {
    wide: 0.05,
    tall: 0.05,
    colours: iron,
    seed: 3,
    bevel: far ? 0 : 0.006,
  });
  timber(one, [vec(-0.09, 0.28, 0), vec(0.075, 0.28, 0)], {
    wide: 0.085,
    tall: 0.046,
    colours: iron,
    seed: 4,
    bevel: far ? 0 : 0.007,
  });
  limb(
    {
      path: [vec(0.06, 0.282, 0), vec(0.12, 0.286, 0), vec(0.175, 0.294, 0)],
      radius: (t) => 0.032 * (1 - 0.82 * t),
      around: far ? 5 : 8,
      rows: 5,
      cap: true,
      colours: iron,
      stuff: "stone",
    },
    one,
  );
  if (!far) {
    timber(one, [vec(-0.17, -0.02, 0.05), vec(-0.115, 0.24, 0.02)], {
      wide: 0.018,
      tall: 0.018,
      colours: woodInk("#cfa67a"),
      seed: 5,
    });
    timber(one, [vec(-0.165, 0.235, 0.02), vec(-0.062, 0.255, 0.02)], {
      wide: 0.042,
      tall: 0.046,
      colours: iron,
      seed: 6,
    });
  }
  into.add(one, m);
};
/** 工坊：砖墙石片顶，一根高高的烟囱，拱起来的大炉口透着火光，旁边两扇大木门，门前搁着铁砧 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "deep"),
    D = num(v, "wide"),
    H = num(v, "tall"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.4, 0.5) : 0,
    way = look % 2 ? -1 : 1,
    face = W / 2,
    /* 炉口在烟囱那一头，大门在另一头 */
    fireW = Math.min(0.56, D * 0.3),
    fireH = Math.min(0.62, H - 0.1),
    fireX = way * (D / 2 - 0.16 - fireW / 2),
    gateW = Math.min(0.66, D * 0.36),
    gateH = Math.min(0.68, H - 0.08),
    gateX = -way * (D / 2 - 0.16 - gateW / 2),
    walls = SIDES(W, D).map((s) => s.wrap),
    holes: Hole[][] = [
      [],
      [
        { x: fireX, half: fireW / 2 + 0.05, y0: -1, y1: fireH + 0.05, round: "top" },
        { x: gateX, half: gateW / 2 + 0.03, y0: -1, y1: gateH + 0.03 },
      ],
      [],
      [],
    ],
    winY = foot + (H - foot) * 0.58,
    panes: Pane[] = [
      ...[0, 2].map((side) => ({
        on: walls[side],
        side,
        x: 0,
        y: winY,
        kind: fit.pane ?? ("square" as const),
        size: 0.2,
        seed: look + side,
      })),
      ...share(-D / 2 + 0.2, D / 2 - 0.2, num(v, "windows"), 0.36).map((x, i) => ({
        on: walls[3],
        side: 3,
        x,
        y: winY,
        kind: fit.pane ?? ("square" as const),
        size: 0.19,
        seed: look + i + 9,
      })),
    ],
    home = homestead({
      w: W,
      d: D,
      tall: H,
      pitch: rad(v, "pitch"),
      skin,
      cover,
      fit,
      wood,
      foot,
      seed: look,
      panes,
      holes,
    }),
    /* 烟囱贴着炉口那头的山墙 */
    stackW = 0.3,
    stack = { x: -W * 0.08, z: -way * (D / 2 + stackW * 0.6), to: home.ridge + num(v, "stack-tall") },
    props: Lean[] = on(v, "clutter")
      ? [
          {
            kind: (["wood", "barrel", "wood", "sacks", "barrel"] as const)[look],
            x: -W / 2 - 0.03,
            z: way * D * 0.2,
            yaw: -Math.PI / 2,
            wide: 0.6,
          },
          { kind: "wood", x: 0.05, z: way * (D / 2 + 0.03), yaw: way > 0 ? 0 : Math.PI, wide: W * 0.6 },
        ]
      : [],
    lit = on(v, "lamp"),
    lampX = (fireX + gateX) / 2,
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06), face: Math.atan2(q.N.x, q.N.z) };
      }),
      {
        x: face + 0.12,
        y: 0.24,
        z: -fireX,
        r: 0.9,
        colour: "#ffad5e",
        power: 1.5,
        face: Math.PI / 2,
        body: 0.12,
      },
      ...(lit ? [{ x: face + 0.13, y: H * 0.86, z: -lampX, r: 0.7, colour: "#ffc873", power: 1 }] : []),
    ],
    iron = { x: face + 0.42, z: -(fireX + gateX * 0.12) };
  return quarter({
    parts: home.tiles,
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE),
      {
        x: face + 0.24,
        z: -gateX,
        rx: gateW * 0.5,
        rz: 0.2,
        yaw: Math.PI / 2,
        bare: 0.09,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
      {
        x: face + 0.22,
        z: -fireX,
        rx: fireW * 0.6,
        rz: 0.24,
        yaw: Math.PI / 2,
        bare: 0.1,
        lush: LOWER,
        dark: 0.12,
        door: true,
      },
      { x: stack.x, z: stack.z, rx: stackW * 0.8, rz: stackW * 0.8, bare: 0.1, lush: LOWER, dark: 0.45 },
      ...(on(v, "anvil")
        ? [{ ...iron, rx: 0.11, rz: 0.11, bare: 0.08, lush: LOWER, dark: 0.35 } as Foot]
        : []),
      ...leanFeet(props),
    ],
    blocks: [
      ...fence(W, D, H),
      { t: "post", x: stack.x, z: stack.z, r: stackW * 0.8, top: stack.to },
      ...(on(v, "anvil") ? [{ t: "post", ...iron, r: 0.1, top: 0.28 } as Block] : []),
      ...leanBlocks(props),
    ],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        { x: face, z: -fireX, r: fireW / 2 + 0.08 },
        { x: face, z: -gateX, r: gateW / 2 + 0.06 },
        { x: stack.x, z: stack.z, r: stackW },
      ]),
    ],
    lamps,
    vents: [{ x: stack.x, y: stack.to + 0.04, z: stack.z, r: 0.08 }],
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        front = flat([face + fit.lift + 0.002, 0, 0], Math.PI / 2);
      yield* home.body(l, detail);
      yield;
      yield* tallStack(into, { ...stack, wide: stackW, skin, seed: look, detail });
      yield;
      /* 炉口：一圈楔形石拱，里头一层比一层亮 */
      into.one("open", () => {
        const at = (p: XY[]): XY[] => p.map(([x, y]) => [x + fireX, y]);
        slab(into, front, {
          stuff: "mortar",
          face: ink("#54403c"),
          rim: at(arch(fireW, fireH, far ? 5 : 10)),
          from: -0.01,
          thick: 0.016,
          bevel: 0,
          thin: true,
          open: () => 0.6,
        });
        for (const [k, c, from] of [
          [0.86, "#c8683e", 0.004],
          [0.62, "#eb9a4c", 0.007],
          [0.36, "#ffd98a", 0.01],
        ] as const)
          slab(into, front, {
            stuff: "glow",
            face: ink(c),
            rim: at(arch(fireW * k, fireH * k * 0.94, far ? 4 : 8)),
            from,
            thick: 0.004,
            bevel: 0,
            thin: true,
            open: () => 0.98,
          });
        const R = fireW / 2,
          h0 = fireH - R,
          t = 0.1,
          n = far ? 5 : 9,
          put = (cx: number, cy: number, a: number, w: number, k: number) => {
            const q = front(fireX + cx, cy);
            block(
              into,
              new T.Matrix4()
                .makeBasis(q.X, q.Y, q.N)
                .setPosition(q.o.addScaledVector(q.N, 0.012))
                .multiply(new T.Matrix4().makeRotationZ(a)),
              [w, t, 0.1],
              stone,
              look * 7 + k,
              { detail: far ? 2 : 1, chop: 0.018 },
            );
          };
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * Math.PI;
          put(
            Math.cos(a) * (R + t * 0.42),
            h0 + Math.sin(a) * (R + t * 0.42),
            a - Math.PI / 2,
            ((Math.PI * (R + t / 2)) / n) * 1.02,
            i,
          );
        }
        const rows = far ? 1 : Math.max(1, Math.round(h0 / 0.13));
        for (const s of [-1, 1])
          for (let i = 0; i < rows; i++)
            put(s * (R + t * 0.42), (h0 * (i + 0.5)) / rows, Math.PI / 2, h0 / rows - 0.005, 20 + i + s * 5);
        /* 炉沿：一条厚石板 */
        const q = front(fireX, 0.05);
        block(
          into,
          new T.Matrix4().makeBasis(q.X, q.Y, q.N).setPosition(q.o.addScaledVector(q.N, 0.05)),
          [fireW + 0.3, 0.14, 0.2],
          stone,
          look + 60,
          {
            detail: far ? 2 : 1,
            chop: 0.025,
          },
        );
      });
      yield;
      barnDoor(into, {
        wrap: front,
        x: gateX,
        y: 0,
        wide: gateW,
        tall: gateH,
        leaves: 2,
        wood: fit.paint ?? woodInk("#b98465"),
        trim: woodInk("#e6c7a0"),
        seed: look + 5,
        detail,
        open: (_, y) => 0.7 + 0.3 * smooth(0, 0.18, y),
      });
      into.zone = "trim";
      if (on(v, "anvil")) anvil(into, place([iron.x, 0, iron.z], Math.PI / 2 + way * 0.5), detail);
      if (lit)
        lantern(into, [face + 0.13, H * 0.86, -lampX], {
          wood,
          seed: look,
          detail,
          back: 0.12,
          yaw: Math.PI / 2,
        });
      const sign = str(v, "sign");
      if (sign !== "none")
        hangingSign(into, [face + 0.01, H - 0.03, -(gateX - way * (gateW / 2 + 0.07))], Math.PI / 2, {
          kind: sign as Emblem,
          board: "#8c6a52",
          wood,
          seed: look,
          detail,
        });
      yield;
      leanOn(l, props, look, detail);
    },
  });
};
export const workshop = house({
  id: "workshop",
  name: "工坊",
  staging: { as: ["hero", "far"], mood: ["town", "village", "farm"], wide: 1.4 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1.4, 2.8, 1.86), [1.6, 2.2]),
    roams(metres("deep", "多深", 0.8, 1.8, 1.14, 0.02), [1, 1.32]),
    roams(metres("tall", "墙多高", 0.7, 1.3, 0.86, 0.02), [0.8, 1.04]),
    {
      ...metres("stack-tall", "烟囱高出多少", 0.2, 1.4, 0.72, 0.02),
      zone: "roof",
      roam: [0.45, 1.05],
    } as Knob,
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.14),
    ...coverKnobs(COVER),
    roams(steep(38), [30, 48]),
    { ...count("windows", "背面几扇窗", 0, 4, 2), zone: "open", roam: [1, 3] } as Knob,
    ...fitKnobs({ pane: "square" }),
    { t: "tog", key: "door-paint", name: "门刷了漆", zone: "open", at: false, roam: 0.5 },
    colour("shutters", "门的漆", "#98ac9d"),
    { t: "tog", key: "anvil", name: "门前的铁砧", zone: "trim", at: true, roam: 0.7 },
    {
      t: "sel",
      key: "sign",
      name: "招牌",
      zone: "trim",
      at: "hammer",
      options: [
        ["hammer", "锤子"],
        ["horseshoe", "马蹄铁"],
        ["none", "不挂"],
      ],
      roam: ["hammer", "hammer", "horseshoe", "none"],
    },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.7 },
    { t: "tog", key: "clutter", name: "靠墙的东西", at: true },
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  styles: [
    { name: "石头工坊", values: { skin: "rubble", cover: "tile" }, wild: 1 },
    { name: "木架工坊", values: { skin: "timber", cover: "shake" }, wild: 1 },
    { name: "板房工坊", values: { skin: "board", cover: "tile" }, wild: 1 },
    { name: "灰泥工坊", values: { skin: "plaster", cover: "tile" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default workshop;
