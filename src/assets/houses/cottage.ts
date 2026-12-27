import { dice, smooth } from "../../engine/kit/clay";
import { num, on, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { bracket, chimney, steps, stoop } from "./bits";
import {
  backing,
  bedded,
  boxed,
  footing,
  plinthed,
  plinthKnob,
  PLASTERY,
  wallKnobs,
  wallOf,
  type WallSpec,
} from "./clad";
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
  PLASTER,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, gabled, type CoverSpec } from "./cover";
import { extraKnobs, outfit } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { beside, climb, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { door, doorHole, doorSize, share, SURROUND, type WindowKind } from "./openings";
import { corral, flat, loft, timber, vec } from "./slab";
import { doorInk, plinth, SIDES, wallShade } from "./wall";

const SKIN: WallSpec = { at: "plaster", tint: { plaster: "wall", stone: "stone" } },
  COVER: CoverSpec = { at: "tile", size: 0.29 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.26, d: num(v, "deep") + 0.26, pitch: rad(v, "pitch") });
/** 灰泥小屋：奶白的墙、石勒脚、木山墙。门开在山墙这一面 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 57 + 21),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    pitch = rad(v, "pitch"),
    thick = 0.035,
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    plain = skin.kind === "plaster",
    /* 坡面抬高一个木板的厚度，板底正好压在墙顶上 */
    roof = gabled(cover, {
      g: {
        half: W / 2,
        eave: H + thick / Math.cos(pitch),
        front: D / 2 + 0.13,
        back: -D / 2 - 0.13,
        over: 0.13,
        pitch,
        flare: 0.16,
        sag: 0.03,
      },
      seed: look,
      wood,
      nu: [6, 2, 2],
      nt: [6, 3, 3],
      barge: {
        face: D / 2,
        out: 0.118,
        drop: 0.06 / Math.cos(pitch),
        wide: 0.045,
        tall: 0.075,
        bends: [5, 2],
        seed: look + 63,
      },
    }),
    { right, ridge } = roof,
    /* 屋脊两头略高，墙顶也要跟着高，不然山墙和屋顶之间会漏光 */
    under = (x: number) => right.y(x, D / 2) - thick / Math.cos(pitch) + 0.006,
    foot = plinthed(skin) ? footing(v, Math.min(H * 0.6, H - 0.27), 0.6) : 0,
    /* 门口有几级台阶，门就抬高多少 */
    climbs = num(v, "steps"),
    rise = Math.min(climbs * 0.07, Math.max(0, H - 0.52)),
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.37, W * 0.4),
      Math.min(0.6, H - 0.06 + W * 0.05 - rise),
      W * 0.42,
    ),
    doorX = num(v, "door-at") * Math.max(0, W / 2 - doorW / 2 - SURROUND - 0.06),
    kindOf = (i: number): WindowKind => fit.pane ?? ((look + i) % 2 ? "arch" : "round"),
    lamps: Lamp[] = [],
    /* 正面：门两边各剩多宽，宽的先放窗 */
    gapL = [-W / 2 + 0.07, doorX - doorW / 2 - SURROUND - 0.02] as const,
    gapR = [doorX + doorW / 2 + SURROUND + 0.02, W / 2 - 0.07] as const,
    want = num(v, "front"),
    /* 墙高了窗也跟着大一点 */
    pane = Math.min(1.45, Math.max(0.85, (H - foot) / 0.47)),
    need = 0.24 * pane,
    roomL = Math.max(0, gapL[1] - gapL[0]),
    roomR = Math.max(0, gapR[1] - gapR[0]),
    /* 一扇一扇地分，每次给剩得最宽的那一边 */
    split = Array.from({ length: want }).reduce<[number, number]>(
      ([a, b]) => (roomL / (a + 1) > roomR / (b + 1) + 1e-6 ? [a + 1, b] : [a, b + 1]),
      [0, 0],
    ),
    fronts = [...share(...gapL, split[0], need), ...share(...gapR, split[1], need)],
    /* 每扇窗分到多宽的墙，够宽才装窗板 */
    frontRoom = Math.min(roomL / Math.max(1, split[0]), roomR / Math.max(1, split[1])),
    winY = foot + (H - foot) * 0.5 + 0.02,
    sides = share(-D / 2 + 0.1, D / 2 - 0.1, num(v, "side"), 0.32 * pane),
    /* 木托站在窗户之间，不会压在窗顶上 */
    struts = Array.from(
      { length: Math.max(2, sides.length) + 1 },
      (_, i) => (D - 0.16) * (i / Math.max(2, sides.length) - 0.5),
    ),
    /* 山墙上开一扇小圆窗，还是立一根短柱 */
    attic = look % 5 === 1 || look % 5 === 3,
    /* 横梁架在山墙的腰上；开了小窗的那几种，横梁让低一点 */
    cross = Math.max(H + (ridge - H) * (attic ? 0.08 : 0.3), doorH + rise + SURROUND + 0.05),
    peak = under(0) - cross,
    /* 背面：窗偏在一边，另一边靠着东西；有的种一丛爬藤蔷薇 */
    rear = look % 2 ? 1 : -1,
    backs =
      num(v, "back") === 1 ? [rear * W * 0.2] : share(-W / 2 + 0.1, W / 2 - 0.1, num(v, "back"), 0.34 * pane),
    props: Lean[] =
      on(v, "clutter") && look !== 2
        ? [
            {
              ...beside(W + 0.06, D + 0.06, "back", -rear * W * 0.23),
              kind: (["wood", "ladder", "pots", "barrel", "wood"] as const)[look],
              wide: W * 0.42,
              tall: H + (ridge - H) * 0.34,
            },
          ]
        : [],
    stackX = (look % 2 ? -1 : 1) * W * r.of(0.2, 0.27),
    stackZ = -D * r.of(0.12, 0.28),
    walls = SIDES(W, D).map((s) => s.wrap),
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: (x) => right.y(x) + cover.rise,
      lean: (x) => right.y(x) + (cover.form ? 0.03 : 0),
      ridge: ridge + cover.rise,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls,
      door: { x: doorX, wide: doorW, top: doorH + rise + SURROUND },
      fronts,
      wing: look % 2 ? 1 : -1,
    }),
    clear = (s: number, z: number) => more.clear(s, z, 0.1 * pane),
    box = (i: number) => (on(v, "box") ? i : undefined),
    panes: Pane[] = [
      ...fronts.map((x, i) => ({
        on: walls[0],
        side: 0,
        x,
        y: winY,
        kind: kindOf(0),
        size: (kindOf(0) === "round" ? 0.17 : 0.15) * pane,
        roomy: frontRoom > 0.35 * pane,
        seed: look * 3 + i,
        box: box(i),
      })),
      ...[-1, 1].flatMap((s) =>
        sides
          .filter((z) => clear(s, z))
          .map((z, i) => ({
            on: walls[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            y: winY,
            kind: kindOf(1),
            size: (kindOf(1) === "round" ? 0.18 : 0.17) * pane,
            roomy: (D - 0.2) / sides.length > 0.4 * pane && !more.big,
            seed: look * 5 + i + s,
          })),
      ),
      ...backs.map((x, i) => ({
        on: walls[2],
        side: 2,
        x,
        y: winY,
        kind: kindOf(0),
        size: (kindOf(0) === "round" ? 0.19 : 0.17) * pane,
        roomy: true,
        seed: look * 7 + i + 40,
      })),
    ],
    /* 山墙上的小窗 */
    eyes: Pane[] =
      attic && peak > 0.42
        ? [0, 2].map((side) => ({
            on: walls[side],
            side,
            x: 0,
            y: cross + peak * 0.38,
            kind: "round" as const,
            size: Math.min(0.15, peak * 0.3),
            seed: look + 77,
            lift: 0.008,
          }))
        : [];
  for (const x of fronts) lamps.push(lampAt(x, winY, D / 2 + 0.06));
  for (const s of [-1, 1])
    for (const z of sides) if (clear(s, z)) lamps.push(lampAt(s * (W / 2 + 0.06), winY, z));
  for (const x of backs) lamps.push({ ...lampAt(-x, winY, -D / 2 - 0.06), face: Math.PI });
  lamps.push(...more.lamps);
  return {
    parts: [...roof.puts, ...more.parts],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }),
      ...leanFeet(props),
      ...more.feet,
      /* 台阶脚下 */
      ...(climbs
        ? [
            {
              x: doorX,
              z: D / 2 + climbs * 0.06,
              rx: doorW * 0.66,
              rz: climbs * 0.065,
              bare: 0.08,
              lush: LOWER,
              dark: 0.35,
            },
          ]
        : []),
    ],
    blocks: [...fence(W, D, H), ...leanBlocks(props), ...more.blocks],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        { x: doorX, z: D / 2 + climbs * 0.06, r: doorW / 2 + SURROUND + 0.03 + climbs * 0.03 },
        ...leanGaps(props),
        ...more.gaps,
      ]),
      ...more.hem,
    ],
    lamps,
    vents: more.vent
      ? [more.vent]
      : on(v, "stack")
        ? [{ x: stackX, y: ridge + cover.rise + 0.24, z: stackZ, r: 0.055 }]
        : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        shade = wallShade(H),
        turns = far ? 1 : 3,
        /* 墙中间微微鼓出来 */
        belly = (y: number) => 0.022 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / H))),
        ring = (y: number) => corral(W + belly(y), D + belly(y), 0.055, y, turns),
        shell = [-0.2, 0, H * 0.5, H - 0.02].map(ring);
      /* 山墙：顺着坡一圈圈收窄，两侧藏在屋顶里 */
      for (const t of far ? [1] : [0.34, 0.67, 1]) {
        const x = (W / 2) * (1 - t) + 0.004;
        shell.push(corral(x * 2, D, 0.055, Math.max(H, under(x)), turns));
      }
      into.zone = "wall";
      loft(into, shell, { ...backing(skin, H, detail), open: (p) => shade(p.y), seed: look + 3 });
      yield* boxed(into, skin, {
        w: W,
        d: D,
        y0: foot > 0.04 ? foot - 0.004 : -0.04,
        foot: Math.max(0, foot - 0.02),
        top: under,
        eave: H,
        holes: holesOf(
          fit,
          [...panes, ...eyes],
          doorHole(doorX, { wide: doorW, tall: doorH + rise }, fit.door, !!fit.stone),
        ),
        seed: look,
        detail,
        open: (y) => shade(y),
        bulge: (y) => belly(y) / 2,
      });
      plinth(into, {
        w: W,
        d: D,
        top: foot,
        gap: [doorX - doorW / 2 - 0.04, doorX + doorW / 2 + 0.04],
        colours: stone,
        bed: bedded(skin),
        seed: look,
        detail,
      });
      yield;
      yield* roof.body(l, detail);
      yield;
      door(into, {
        wrap: flat([doorX, rise, D / 2 + (fit.deep ?? 0.008)], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        deep: fit.deep,
        seed: look + 5,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      if (climbs)
        steps(into, {
          x: doorX,
          z: D / 2,
          wide: doorW * 1.2,
          tall: rise,
          count: climbs,
          tread: 0.11,
          colours: stone,
          seed: look + 40,
          detail,
        });
      else stoop(into, doorX, D / 2, doorW, stone, look, detail);
      glaze(l, fit, panes, { wood, detail, seed: look });
      yield;
      leanOn(l, props, look, detail);
      yield* more.body(l, detail, holesOf(fit, panes));
      if (on(v, "clutter") && look === 2)
        climb(l, flat([0, 0, -D / 2 - 0.035], Math.PI), {
          x: -rear * W * 0.24,
          wide: W * 0.46,
          tall: H * 0.98,
          seed: look + 5,
          detail,
          bloom: "#f0a3b4",
          avoid: (x, y) =>
            backs.some((q) => Math.abs(x - q) < 0.17 * pane && Math.abs(y - winY) < 0.2 * pane),
        });
      if (on(v, "stack") && !more.big)
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: far ? right.y(stackX) - 0.1 : right.y(Math.abs(stackX) + 0.1) - 0.08,
          to: ridge + cover.rise + (far ? 0.22 : 0.24),
          wide: 0.17,
          colours: stone,
          seed: far ? look : look + 2,
          detail,
        });
      if (far) return;
      yield;
      glaze(l, fit, eyes, { wood, detail });
      /* 木山墙：一根横梁、一根短柱。墙自己有木架、有一块块的料，就不另外钉 */
      into.zone = "trim";
      if (plain)
        for (const face of [1, -1]) {
          const z = face * (D / 2 + 0.012);
          let reach = W / 2;
          while (reach > 0.02 && under(reach) < cross) reach -= 0.01;
          reach -= 0.005;
          if (reach < 0.12) continue;
          timber(into, [vec(-reach, cross, z), vec(reach, cross, z)], {
            wide: 0.055,
            tall: 0.07,
            colours: wood,
            seed: look + 60,
          });
          if (!eyes.length)
            timber(into, [vec(0, cross, z), vec(0, under(0) - 0.02, z)], {
              wide: 0.055,
              tall: 0.05,
              up: vec(0, 0, 1),
              colours: wood,
              seed: look + 61,
            });
        }
      /* 檐下的木托 */
      for (const s of [-1, 1])
        for (const z of struts)
          bracket(
            into,
            [s * (W / 2), right.y(W / 2 + 0.05) - 0.085, z],
            (s * Math.PI) / 2,
            [0.05, 0.065, 0.12],
            wood,
            look + 70,
          );
    },
  };
};
export const cottage = house({
  id: "cottage",
  name: "灰泥小屋",
  staging: { as: ["hero", "far"], mood: ["village", "farm", "garden", "town", "winter"], wide: 1.15 },
  knobs: [
    roams(metres("wide", "多宽", 1, 2.4, 1.5), [1.25, 1.7]),
    roams(metres("deep", "多深", 0.8, 2.4, 1.3), [1.02, 1.62]),
    roams(metres("tall", "墙多高", 0.55, 1.4, 0.74, 0.02), [0.64, 1.02]),
    ...wallKnobs(SKIN),
    plinthKnob(0.6, 0.27),
    ...coverKnobs(COVER),
    roams(steep(40), [30, 54]),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.8 },
    {
      t: "num",
      key: "door-at",
      name: "门靠哪边",
      min: -1,
      max: 1,
      step: 0.05,
      at: 0,
      d: 2,
      roam: [-1.2, 1.2],
    },
    { ...count("steps", "门口几级台阶", 0, 3, 0), roam: [0, 3], zone: "open" } as Knob,
    roams(count("front", "正面几扇窗", 0, 4, 2), [1, 3]),
    roams(count("side", "侧面几扇窗", 0, 4, 2), [1, 3]),
    count("back", "背面几扇窗", 0, 3, 1),
    ...fitKnobs({ door: "arch", pane: "mix", shutter: true, box: false }),
    CLUTTER,
    ...extraKnobs({
      wash: 0.34,
      hood: ["none", "none", "board", "gable", "cloth"],
      annex: ["none", "none", "shed", "room"],
      ivy: ["none", "none", "green", "rose"],
      dormer: 0.35,
      hearth: 0.4,
      lantern: 0.5,
      mend: 0.3,
    }),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default cottage;
