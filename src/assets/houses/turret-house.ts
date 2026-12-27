import { place } from "../../engine/kit/clay";
import { num, on, str, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { chimney } from "./bits";
import {
  footing,
  plinthed,
  plinthKnob,
  PLASTERY,
  wallKnobs,
  wallOf,
  type Wall,
  type WallSpec,
  coarser,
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
import { rotunda } from "./crowns";
import { extraKnobs, lesser, outfit } from "./extras";
import { fitKnobs, fitOf, holesOf, type Pane } from "./fit";
import { hemBox, hemRing } from "./hem";
import { gateGap, homestead, type Gate } from "./homestead";
import { beside, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { doorSize, share, SURROUND } from "./openings";
import { gable } from "./roof";
import { SIDES } from "./wall";

const SKIN: WallSpec = { at: "plaster", tint: { plaster: "wall", stone: "stone" } },
  COVER: CoverSpec = { at: "tile", size: 0.31 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.26, d: num(v, "deep") + 0.26, pitch: rad(v, "pitch") });
/** 塔身上的竖板钉宽一点，省些面 */
const wider = (w: Wall): Wall => ({ ...w, size: w.size * 1.25 });
/** 塔楼小宅：一座小屋，屋角上长着一座圆塔楼，戴一顶尖帽，比屋脊高出一头 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    skin = coarser(wallOf(v, SKIN), 1.38),
    /* 圆木弯不过去，圆塔改用竖板 */
    round: Wall = skin.kind === "log" ? wider(wallOf(v, SKIN, "board")) : skin,
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.4, 0.5) : 0,
    way = look % 2 ? -1 : 1,
    R = num(v, "turret") / 2,
    T = H + num(v, "over"),
    /* 塔心在屋角上，往外探出大半个身子 */
    tx = way * (W / 2 - R * 0.08),
    tz = D / 2 - R * 0.2,
    left = way > 0 ? -W / 2 + 0.07 : tx + R + 0.05,
    right = way > 0 ? tx - R - 0.05 : W / 2 - 0.07,
    room = right - left,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.35, room * 0.5),
      Math.min(0.6, H - 0.06),
      room * 0.62,
    ),
    slack = Math.max(0, room - doorW - SURROUND * 2 - 0.04),
    /* 门靠塔那边，另一边够宽就开一扇窗 */
    doorX = (left + right) / 2 + way * (slack / 2) * num(v, "door-at"),
    gate: Gate = { side: 0, x: doorX, wide: doorW, tall: doorH, kind: fit.door },
    walls = SIDES(W, D).map((s) => s.wrap),
    winY = foot + (H - foot) * 0.55,
    outer =
      way > 0
        ? ([left, doorX - doorW / 2 - SURROUND - 0.02] as const)
        : ([doorX + doorW / 2 + SURROUND + 0.02, right] as const),
    fronts = share(outer[0], outer[1], 1, 0.24),
    top0 = coverOf(v, COVER),
    pitch = rad(v, "pitch"),
    panes: Pane[] = [
      ...fronts.map((x) => ({
        on: walls[0],
        side: 0,
        x,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.17,
        seed: look,
        box: on(v, "box") ? 1 : undefined,
      })),
      {
        on: walls[0],
        side: 0,
        x: 0,
        y: H + (W / 2) * Math.tan(pitch) * 0.4,
        kind: "round" as const,
        size: 0.16,
        seed: look + 5,
        lift: 0.009,
      },
      ...share(-D / 2 + 0.12, D / 2 - 0.12, num(v, "side"), 0.32).flatMap((z, i) => {
        const s = -way;
        return [
          {
            on: walls[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            y: winY,
            kind: fit.pane ?? ("arch" as const),
            size: 0.17,
            seed: look + i + 11,
            roomy: true,
          },
        ];
      }),
      {
        on: walls[way > 0 ? 1 : 3],
        side: way > 0 ? 1 : 3,
        x: way * D * 0.22,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.17,
        seed: look + 21,
        roomy: true,
      },
      ...share(-W / 2 + 0.14, W / 2 - 0.14, W > 1.5 ? 2 : 1, 0.36).map((x, i) => ({
        on: walls[2],
        side: 2,
        x,
        y: winY,
        kind: fit.pane ?? ("arch" as const),
        size: 0.17,
        seed: look + i + 31,
        roomy: true,
      })),
    ],
    /* 和 homestead 里那面坡一样：侧屋要接在它上面 */
    side = gable(
      {
        half: W / 2,
        eave: H + 0.035 / Math.cos(pitch),
        front: D / 2 + 0.13,
        back: -D / 2 - 0.13,
        over: 0.13,
        pitch,
        flare: 0.12,
        sag: 0.03,
      },
      1,
    ),
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: () => 0,
      lean: (x) => side.y(x) + (cover.form ? 0.03 : 0),
      ridge: 0,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls,
      door: { x: doorX, wide: doorW, top: doorH + SURROUND },
      hoodWide: 0.24,
      wing: way > 0 ? -1 : 1,
      fronts,
    }),
    kept = panes.filter((p) => !(more.annex && p.side === (way > 0 ? 3 : 1))),
    home = homestead({
      w: W,
      d: D,
      tall: H,
      pitch,
      skin,
      cover,
      fit,
      wood,
      foot,
      seed: look,
      gate,
      panes: kept,
    }),
    /* 塔楼的窗朝外转着往上走 */
    spin = way * 0.32,
    levels = Math.max(1, Math.round(num(v, "eyes"))),
    tower = rotunda({
      low: R,
      high: R * 0.94,
      tall: T,
      roof: {
        pitch: rad(v, "cone"),
        over: 0.12,
        round: str(v, "cap") === "dome" ? 0.8 : undefined,
        cover: {
          ...lesser(top0, Math.max(0.14, Math.min(top0.unit * 0.74, R * 0.48))),
          thick: Math.min(top0.thick, 0.09),
          rise: top0.rise * 0.7,
        },
      },
      skin: round,
      wood,
      fit: fitOf(v, round),
      foot,
      windows: Array.from({ length: levels }, (_, i) => ({
        a: spin + way * (i % 2 ? 0.95 : 0) + (i > 1 ? way * 0.3 : 0),
        y: T - 0.3 - ((T - foot - 0.62) * i) / Math.max(1, levels - 1 || 1),
        size: 0.14,
        kind: fit.pane === "round" ? ("round" as const) : undefined,
      })),
      seed: look + 40,
    }),
    ridge = home.ridge + cover.rise,
    stackX = -way * W * 0.24,
    stackZ = -D * 0.24,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...beside(W + 0.06, D + 0.06, "back", way * W * 0.05),
            kind: (["wood", "pots", "barrel", "wood", "pots"] as const)[look],
            wide: W * 0.34,
          },
        ]
      : [],
    lamps: Lamp[] = [
      ...kept
        .filter((p) => p.y < H)
        .map((p) => {
          const q = p.on(p.x, p.y);
          return {
            ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06),
            face: Math.atan2(q.N.x, q.N.z),
          };
        }),
      ...tower.panes.map((p) => {
        const q = p.on(p.x, p.y);
        return {
          ...lampAt(tx + q.o.x + q.N.x * 0.07, p.y, tz + q.o.z + q.N.z * 0.07),
          face: Math.atan2(q.N.x, q.N.z),
        };
      }),
      ...more.lamps,
    ];
  return {
    /* 塔楼占着的那一角不铺瓦，不然瓦从塔身里冒出来 */
    parts: [
      ...home.tiles.filter((p) => Math.hypot(p.m.elements[12] - tx, p.m.elements[14] - tz) > R * 0.96),
      ...more.parts,
    ],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }),
      { x: tx, z: tz, rx: R * 1.04, rz: R * 1.04, bare: BARE, lush: LOWER, dark: 0.5, hull: "round" },
      ...leanFeet(props),
      ...more.feet,
    ],
    blocks: [
      ...fence(W, D, H),
      { t: "post", x: tx, z: tz, r: R + 0.02, top: T },
      ...leanBlocks(props),
      ...more.blocks,
    ],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        gateGap(gate, W, D),
        { x: tx, z: tz, r: R * 1.1 },
        ...leanGaps(props),
        ...more.gaps,
      ]),
      hemRing(R + 0.04, [{ x: tx - way * R * 0.6, z: tz - R * 0.6, r: R * 1.05 }], [tx, tz]),
      ...more.hem,
    ],
    lamps,
    vents: on(v, "stack") ? [{ x: stackX, y: ridge + 0.22, z: stackZ, r: 0.055 }] : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      yield* home.body(l, detail);
      yield;
      yield* tower.body(l, place([tx, 0, tz]), detail);
      yield;
      yield* more.body(l, detail, holesOf(fit, kept));
      leanOn(l, props, look, detail);
      if (on(v, "stack"))
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: home.right.y(Math.abs(stackX) + 0.1) - 0.08,
          to: ridge + 0.22,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  };
};
export const turretHouse = house({
  id: "turret-house",
  name: "塔楼小宅",
  staging: { as: ["hero", "far"], mood: ["village", "town", "valley", "garden"], wide: 1.25 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1.1, 2.2, 1.44, 0.02), [1.3, 1.64]),
    roams(metres("deep", "多深", 0.9, 1.9, 1.2, 0.02), [1.04, 1.36]),
    roams(metres("tall", "墙多高", 0.64, 1.3, 0.8, 0.02), [0.74, 1]),
    { ...metres("turret", "塔楼多粗", 0.56, 0.96, 0.66, 0.02), zone: "whole", roam: [0.6, 0.78] } as Knob,
    { ...metres("over", "塔楼高出多少", 0.2, 1.4, 0.62, 0.02), zone: "whole", roam: [0.42, 0.94] } as Knob,
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.2),
    ...coverKnobs(COVER),
    roams(steep(46, 28, 60), [38, 56]),
    {
      t: "num",
      key: "cone",
      name: "塔帽多尖",
      min: 30,
      max: 68,
      step: 1,
      at: 56,
      u: "度",
      d: 0,
      zone: "roof",
      roam: [44, 65],
    },
    {
      t: "sel",
      key: "cap",
      name: "塔帽的样子",
      zone: "roof",
      at: "cone",
      options: [
        ["cone", "尖帽"],
        ["dome", "圆帽"],
      ],
      roam: ["cone", "cone", "dome"],
    },
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.8 },
    { t: "num", key: "door-at", name: "门靠哪边", min: -1, max: 1, step: 0.05, at: 1, d: 2, roam: [-0.4, 1] },
    { ...count("eyes", "塔楼几扇窗", 1, 4, 2), zone: "open", roam: [2, 3] } as Knob,
    /* 接了侧屋，那面墙就没地方开窗 */
    { ...count("side", "侧面几扇窗", 0, 3, 1), needs: { key: "annex", is: ["none"] } },
    ...fitKnobs({ door: "arch", pane: "arch", shutter: false, box: true, boxed: 0.5 }),
    CLUTTER,
    ...extraKnobs({
      hood: ["none", "none", "board", "cloth"],
      annex: ["none", "none", "shed", "room"],
      lantern: 0.6,
    }),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  styles: [
    { name: "石头塔楼", values: { skin: "rubble", cover: "slate" }, wild: 1 },
    { name: "木架塔楼", values: { skin: "timber", cover: "tile", pane: "lattice" }, wild: 1 },
    { name: "红砖塔楼", values: { skin: "brick", cover: "tile" }, wild: 0.7 },
    { name: "白板塔楼", values: { skin: "lap", cover: "shake", shutter: true, pane: "square" }, wild: 1 },
    { name: "草顶塔楼", values: { cover: "straw", pane: "round" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default turretHouse;
