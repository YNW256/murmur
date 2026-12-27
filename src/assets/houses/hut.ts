import { dice, smooth } from "../../engine/kit/clay";
import { num, on, str, type Values } from "../../engine/things/types";
import { chimney, stoop, stovepipe } from "./bits";
import { bedded, footing, housed, plinthed, plinthKnob, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  colour,
  count,
  fence,
  house,
  lampAt,
  metres,
  plot,
  rad,
  roams,
  steep,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { extraKnobs, FLUE, outfit } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { beside, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { door, doorHole, doorSize, share } from "./openings";
import { dome } from "./roof";
import { flat } from "./slab";
import { doorInk, plinth, SIDES } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    tint: { board: "wall" },
    size: { board: { min: 0.08, max: 0.3, at: 0.15 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.29, thick: 0.13 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.34, d: num(v, "deep") + 0.34, pitch: rad(v, "pitch") });
/** 小木屋：木板墙，厚厚的蘑菇顶，四角垂下来，中间的檐口拱起来露出门 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 71 + 5),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    pitch = rad(v, "pitch"),
    thick = 0.035,
    over = 0.17,
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin),
    { wood, stone } = skin,
    short = Math.min(W, D) / 2 + over,
    ridge = Math.max(0.02, W / 2 + over - short * 0.98),
    skirt = dome({
      /* 墙高说的是门口檐口的高度；墙自己一直往上长到屋顶底下 */
      eave: H,
      wide: W / 2 + over,
      deep: D / 2 + over,
      square: 3,
      rise: short * Math.tan(pitch),
      round: num(v, "puff"),
      ridge,
      droop: num(v, "droop"),
    }),
    roof = domed(cover, {
      skin: skirt,
      seed: look + 5,
      board: thick,
      wood,
      nu: [52, 28, 20],
      nt: [6, 4, 3],
      ridge,
      hat: true,
    }),
    under = (x: number, z: number) => skirt.under(x, z) - thick - 0.004,
    top = skirt.at(0, 0.999).y + cover.rise,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.36, W * 0.36),
      Math.min(0.58, H - 0.1),
      W * 0.4,
    ),
    way = look % 2 ? -1 : 1,
    room = Math.max(0, W / 2 - doorW / 2 - 0.14),
    doorX = num(v, "door-at") * way * room,
    /* 门让开的那一边放窗 */
    side =
      doorX > 0
        ? ([-W / 2 + 0.1, doorX - doorW / 2 - 0.06] as const)
        : ([doorX + doorW / 2 + 0.06, W / 2 - 0.1] as const),
    fronts = share(...side, num(v, "front"), 0.27),
    sides = share(-D / 2 + 0.12, D / 2 - 0.12, num(v, "side"), 0.32),
    winY = Math.min(0.42, H - 0.24),
    kind = fit.pane ?? "round",
    size = kind === "round" ? 0.21 : 0.18,
    /* 檐角垂得低，窗没法再往上挪：石墙脚最高砌到窗框底下 */
    foot = plinthed(skin) ? footing(v, winY - size / 2 - 0.04, 0.4) : 0,
    rear = look % 2 ? 1 : -1,
    backs =
      num(v, "back") === 1 ? [rear * W * 0.21] : share(-W / 2 + 0.14, W / 2 - 0.14, num(v, "back"), 0.3),
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...beside(W + 0.04, D + 0.04, "back", -rear * W * 0.2),
            kind: (["wood", "barrel", "wood", "pots", "sacks"] as const)[look],
            wide: W * 0.4,
          },
        ]
      : [],
    stackX = -way * W * r.of(0.2, 0.28),
    stackZ = -D * r.of(0.14, 0.26),
    walls = SIDES(W, D).map((s) => s.wrap),
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: (x) => skirt.under(x, 0) + thick + cover.rise,
      /* 蘑菇顶垂得低，侧屋另搭一片坡，塞在它的檐口底下 */
      lean: () => under(W / 2, D * 0.3) - 0.03,
      tuck: 0,
      ridge: top,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls,
      door: { x: doorX, wide: doorW, top: doorH + 0.05 },
      fronts,
      wing: rear > 0 ? -1 : 1,
      climb: H * 0.9,
    }),
    pane = {
      y: winY,
      kind,
      size,
      lift: skin.kind === "board" ? 0.02 : 0.009,
      bare: skin.kind === "board",
    },
    panes: Pane[] = [
      ...fronts.map((x, i) => ({
        ...pane,
        on: walls[0],
        side: 0,
        x,
        seed: look * 3 + i,
        roomy: (side[1] - side[0]) / fronts.length > 0.44,
        box: on(v, "box") ? i : undefined,
      })),
      ...backs.map((x, i) => ({ ...pane, on: walls[2], side: 2, x, seed: look * 7 + i, roomy: true })),
      ...[-1, 1].flatMap((s) =>
        sides
          .filter((z) => more.clear(s, z))
          .map((z, i) => ({
            ...pane,
            on: walls[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            seed: look * 5 + i + s,
            roomy: (D - 0.24) / sides.length > 0.44,
          })),
      ),
    ];
  return {
    parts: [...roof.puts, ...more.parts],
    feet: [
      ...plot(W + 0.06, D + 0.06, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }),
      ...leanFeet(props),
      ...more.feet,
    ],
    blocks: [...fence(W, D, H), ...leanBlocks(props), ...more.blocks],
    hem: [
      hemBox(W + 0.05, D + 0.05, [
        { x: doorX, z: D / 2, r: doorW / 2 + 0.08 },
        ...leanGaps(props),
        ...more.gaps,
      ]),
      ...more.hem,
    ],
    lamps: [
      ...fronts.map((x) => lampAt(x, winY, D / 2 + 0.07)),
      ...more.lamps,
      ...sides.flatMap((z) =>
        [-1, 1].filter((s) => more.clear(s, z)).map((s) => lampAt(s * (W / 2 + 0.07), winY, z)),
      ),
      ...backs.map((x) => ({ ...lampAt(-x, winY, -D / 2 - 0.07), face: Math.PI })),
    ],
    vents: more.vent
      ? [more.vent]
      : on(v, "stack")
        ? [{ x: stackX, y: top + 0.26, z: stackZ, r: 0.055 }]
        : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      into.zone = "wall";
      yield* housed(into, skin, {
        w: W,
        d: D,
        from: 0,
        foot,
        top: under,
        eave: H,
        holes: holesOf(fit, panes, doorHole(doorX, { wide: doorW, tall: doorH }, fit.door, !!fit.stone)),
        thick: 0.1,
        seed: look,
        detail,
      });
      if (foot > 0.04)
        plinth(into, {
          w: W + 0.02,
          d: D + 0.02,
          top: foot,
          gap: [doorX - doorW / 2 - 0.03, doorX + doorW / 2 + 0.03],
          colours: stone,
          bed: bedded(skin),
          seed: look,
          detail,
        });
      yield;
      yield* roof.body(l, detail);
      yield;
      door(into, {
        wrap: flat([doorX, 0, D / 2 + (skin.kind === "board" ? 0.018 : (fit.deep ?? 0.008))], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(skin.kind === "board" ? skin.colour : wood.base),
        stone: fit.stone,
        frame: wood,
        deep: skin.kind === "board" ? undefined : fit.deep,
        seed: look + 15,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, doorX, D / 2, doorW, stone, look, detail);
      yield;
      glaze(l, fit, panes, { wood, detail, seed: look });
      leanOn(l, props, look, detail);
      yield* more.body(l, detail, holesOf(fit, panes));
      if (on(v, "stack") && !more.big && str(v, "flue") === "iron") {
        const y = skirt.under(Math.abs(stackX), stackZ) + cover.rise;
        stovepipe(into, { at: [stackX, y, stackZ], r: 0.05, tall: top + 0.22 - y, detail });
      } else if (on(v, "stack") && !more.big)
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: skirt.under(Math.abs(stackX) + 0.08, stackZ - 0.08) - 0.06,
          to: top + 0.26,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  };
};
export const hut = house({
  id: "hut",
  name: "小木屋",
  staging: { as: ["hero", "far"], mood: ["village", "wild", "camp", "winter", "valley"], wide: 1.15 },
  knobs: [
    roams(metres("wide", "多宽", 1, 2.4, 1.5), [1.2, 1.9]),
    roams(metres("deep", "多深", 0.8, 2, 1.2), [1, 1.56]),
    roams(metres("tall", "墙多高", 0.6, 1.3, 0.74, 0.02), [0.68, 0.98]),
    ...wallKnobs(SKIN),
    plinthKnob(0.4, 0),
    ...coverKnobs(COVER),
    roams(steep(35, 22, 52), [25, 50]),
    {
      t: "num",
      key: "puff",
      name: "屋顶多鼓",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.8,
      d: 2,
      zone: "roof",
      roam: [0.1, 1],
    },
    roams(metres("droop", "檐角垂多低", 0, 0.3, 0.2, 0.01), [0.03, 0.27]),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.85 },
    FLUE,
    {
      t: "num",
      key: "door-at",
      name: "门靠边多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.75,
      d: 2,
      roam: [0, 1],
    },
    roams(count("front", "正面几扇窗", 0, 3, 1), [1, 2]),
    roams(count("side", "侧面几扇窗", 0, 4, 1), [1, 2]),
    count("back", "背面几扇窗", 0, 3, 1),
    ...fitKnobs({ door: "arch", pane: "round", shutter: false, box: false }),
    CLUTTER,
    ...extraKnobs({
      wash: 0.34,
      annex: ["none", "none", "shed", "room"],
      ivy: ["none", "none", "green", "rose"],
      hearth: 0.3,
      lantern: 0.5,
      mend: 0.3,
    }),
    { ...colour("wall", "墙板", "#b98465"), needs: { key: "skin", is: ["board"] } },
    colour("wood", "柱子和窗框", "#cc9670"),
  ],
  dyes: { wall: "boards" },
  build,
  parts: (v) => coverPieces(roofOf(v), 0.3),
});

export default hut;
