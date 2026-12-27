import { dice, smooth } from "../../engine/kit/clay";
import { num, str, type Knob, type Values } from "../../engine/things/types";
import { bracket, chimney, stoop } from "./bits";
import {
  backing,
  boxed,
  footing,
  plinthKnob,
  PLASTERY,
  wallKnobs,
  wallOf,
  type WallKind,
  type WallSpec,
  bedded,
} from "./clad";
import {
  BARE,
  type Build,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOOKS,
  metres,
  PLASTER,
  plot,
  rad,
  roams,
  steep,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { extraKnobs, outfit } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { door, doorHole, doorSize, share, SURROUND } from "./openings";
import { capOver, dome, type Skin } from "./roof";
import { corral, flat, loft, timber, vec } from "./slab";
import { braid, thatching } from "./thatch";
import { doorInk, plinth, rubble, SIDES, wallShade, woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "mix",
    also: [["mix", "混着"]],
    mixed: { mix: ["plaster", "rubble"] },
    meant: (seed) => (seed % LOOKS === 2 ? "rubble" : "plaster"),
    tint: { plaster: "wall" },
    size: { rock: { at: 0.19 } },
  },
  COVER: CoverSpec = { at: "straw", size: 0.26, deep: "thick", own: ["thick"] };
/** 只有盖着茅草才用得着的数 */
const STRAW = { needs: { key: "cover", is: ["straw"] }, more: true };
const roofOf = (v: Values) =>
  coverOf(v, COVER, {
    w: num(v, "wide") + num(v, "over") * 2,
    d: num(v, "deep") + num(v, "over") * 2,
    pitch: rad(v, "pitch"),
  });
/** 茅草小屋：矮墙，又厚又圆的草顶盖下来，檐口剪得齐齐的，屋脊压一条草辫 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 53 + 31),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    thick = num(v, "thick"),
    over = num(v, "over"),
    pitch = rad(v, "pitch"),
    straw = str(v, "straw"),
    kind = str(v, "skin"),
    skin = wallOf(v, SKIN, kind === "mix" ? (look === 2 ? "rubble" : "plaster") : (kind as WallKind)),
    { wood, stone } = skin,
    cover = roofOf(v),
    thatch = cover.kind === "straw",
    fit = fitOf(v, skin),
    rocky = skin.kind === "rubble",
    foot = rocky || skin.kind === "block" ? 0 : footing(v, H * 0.6, 0.5),
    short = Math.min(W, D) / 2 + over,
    ridge = Math.max(0.12, W / 2 + over - short * 0.72),
    /* 屋檐伸得短的时候，圆角收小一点，四个墙角才盖得住 */
    square =
      [3.2, 4, 5, 6.5, 8, 11].find((n) => (W / (W + over * 2)) ** n + (D / (D + over * 2)) ** n < 0.93) ?? 14,
    plain = dome({
      eave: H - 0.02,
      wide: W / 2 + over,
      deep: D / 2 + over,
      square,
      rise: short * Math.tan(pitch),
      round: 0.36,
      ridge,
      /* 四角低，中间拱起来，门才露得出来 */
      droop: num(v, "droop"),
    }),
    way = look % 2 ? -1 : 1,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.36, W * 0.34),
      Math.min(0.58, H - 0.06),
      W * 0.4,
    ),
    doorX = -way * num(v, "door-at") * Math.max(0, W / 2 - doorW / 2 - SURROUND - 0.1),
    /* 门头上的檐口像眉毛一样拱起来，露出整个门套 */
    brow = num(v, "brow"),
    lift = (x: number, z: number) =>
      z <= 0
        ? 0
        : brow * Math.exp(-(((x - doorX) / (doorW * 0.95)) ** 2)) * smooth(0.45, 1, z / (D / 2 + over)),
    skirt = brow
      ? {
          closed: true,
          at: (u: number, t: number) => {
            const p = plain.at(u, t);
            p.y += lift(p.x, p.z);
            return p;
          },
          under: (x: number, z: number) => plain.under(x, z) + lift(x, z),
        }
      : plain,
    roof = domed(cover, {
      skin: skirt,
      seed: look + 11,
      board: 0.012,
      wood,
      nu: [52, 28, 20],
      nt: [6, 4, 3],
      ridge,
    }),
    under = (x: number, z: number) => skirt.under(x, z) - 0.012,
    crest = skirt.at(0, 0.999).y,
    top = crest + (thatch ? thick : cover.rise),
    side =
      way > 0
        ? ([doorX + doorW / 2 + SURROUND + 0.03, W / 2 - 0.12] as const)
        : ([-W / 2 + 0.12, doorX - doorW / 2 - SURROUND - 0.03] as const),
    fronts = share(side[0], side[1], num(v, "front"), 0.3),
    sides = share(-D / 2 + 0.14, D / 2 - 0.14, num(v, "side"), 0.32),
    winY = foot + (H - foot) * 0.56,
    want = str(v, "box"),
    box = want === "mix" ? look % 5 === 1 || look % 5 === 3 : want === "yes",
    stack = str(v, "stack") === "mix" ? look % 5 !== 1 && look % 5 !== 4 : str(v, "stack") === "yes",
    stackX = way * W * r.of(0.2, 0.28),
    stackZ = -D * r.of(0.12, 0.2),
    walls = SIDES(W, D).map((s) => s.wrap),
    more = outfit(stack ? v : { ...v, hearth: false }, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: (x) => skirt.under(x, 0),
      lean: () => under(W / 2, D * 0.3) - 0.05,
      tuck: 0,
      ridge: top,
      skin,
      cover,
      fit: rocky ? { ...fit, deep: undefined } : fit,
      wood,
      foot,
      walls,
      door: { x: doorX, wide: doorW, top: doorH + SURROUND },
      fronts,
      wing: way > 0 ? -1 : 1,
      climb: H * 0.92,
    }),
    shape = fit.pane ?? (look % 5 === 3 ? ("arch" as const) : ("round" as const)),
    panes: Pane[] = [
      ...fronts.map((x, i) => ({
        on: walls[0],
        side: 0,
        x,
        y: winY,
        kind: shape,
        size: shape === "round" ? 0.21 : 0.17,
        seed: look * 3 + i,
        roomy: (side[1] - side[0]) / fronts.length > 0.42,
        box: box ? i : undefined,
        wide: fit.pane ? undefined : 0.27,
        low: fit.pane ? undefined : 0.15,
      })),
      ...[-1, 1].flatMap((s) =>
        sides
          .filter((z) => more.clear(s, z))
          .map((z, i) => ({
            on: walls[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            y: winY,
            kind: fit.pane ?? ("round" as const),
            size: (fit.pane ?? "round") === "round" ? 0.2 : 0.17,
            seed: look * 5 + i + s,
            roomy: (D - 0.28) / sides.length > 0.42,
          })),
      ),
    ];
  return {
    parts: [
      ...roof.puts,
      /* 顶上那条短屋脊盖脊瓦 */
      ...(cover.form
        ? capOver([vec(-ridge - 0.04, crest, 0), vec(ridge + 0.04, crest, 0)], {
            size: cover.size,
            form: cover.form,
            seed: look + 6,
            base: LOOKS,
            pitch: 0.7,
          })
        : []),
      ...more.parts,
    ],
    feet: [...plot(W + 0.04, D + 0.04, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }), ...more.feet],
    blocks: [...fence(W, D, H), ...more.blocks],
    hem: [
      hemBox(W + 0.06, D + 0.06, [{ x: doorX, z: D / 2, r: doorW / 2 + SURROUND + 0.03 }, ...more.gaps]),
      ...more.hem,
    ],
    vents: more.vent ? [more.vent] : stack ? [{ x: stackX, y: top + 0.16, z: stackZ, r: 0.055 }] : undefined,
    lamps: [
      ...fronts.map((x) => lampAt(x, winY, D / 2 + 0.07)),
      ...more.lamps,
      ...sides.flatMap((z) =>
        [-1, 1].filter((s) => more.clear(s, z)).map((s) => lampAt(s * (W / 2 + 0.07), winY, z)),
      ),
    ],
    *body(into, detail, leafy) {
      const far = detail === 2,
        l = { solid: into, leafy },
        shade = wallShade(H, 0.62),
        ring = (y: number) => corral(W, D, 0.06, y, far ? 1 : 3);
      into.zone = "wall";
      loft(into, [...[-0.2, 0, H * 0.6].map(ring), ring(0).map((p) => p.setY(under(p.x, p.z)))], {
        ...backing(skin, H, detail),
        open: (p) => shade(p.y),
        seed: look + 3,
      });
      if (rocky) {
        if (!far)
          SIDES(W, D).forEach(({ wrap, long }, k) =>
            rubble(into, {
              wrap,
              x0: -long / 2 + 0.02,
              x1: long / 2 - 0.02,
              y0: -0.04,
              y1: H + 0.05,
              size: skin.size,
              joint: skin.joint,
              colours: stone,
              seed: look * 7 + k,
              detail,
              skip: (x, y) => k === 0 && Math.abs(x - doorX) < doorW / 2 + 0.05 && y < doorH,
              open: (_, y) => shade(y),
            }),
          );
      } else {
        yield* boxed(into, skin, {
          w: W,
          d: D,
          y0: foot > 0.04 ? foot - 0.004 : -0.04,
          foot: Math.max(0, foot - 0.02),
          top: under,
          eave: H,
          holes: holesOf(fit, panes, doorHole(doorX, { wide: doorW, tall: doorH }, fit.door, !!fit.stone)),
          seed: look,
          detail,
          open: (y) => shade(y),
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
        /* 四角的木柱，立在石墙脚上。别的料自己有墙角 */
        if (skin.kind === "plaster")
          for (const a of [-1, 1])
            for (const b of [-1, 1]) {
              const x = a * (W / 2 - 0.022),
                z = b * (D / 2 - 0.022);
              timber(into, [vec(x, foot - 0.02, z), vec(x, under(x, z) + 0.02, z)], {
                wide: 0.085,
                tall: 0.085,
                colours: wood,
                seed: look + a + b * 3,
                open: (p) => shade(p.y),
              });
            }
      }
      yield;
      door(into, {
        wrap: flat([doorX, 0, D / 2 + (rocky ? 0.026 : (fit.deep ?? 0.008))], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? (look === 4 ? woodInk("#8fa9a6") : doorInk(str(v, "wood"))),
        stone: fit.stone,
        frame: wood,
        deep: rocky ? undefined : fit.deep,
        seed: look + 5,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, doorX, D / 2, doorW, stone, look, detail);
      glaze(
        l,
        rocky ? { ...fit, deep: undefined } : fit,
        rocky ? panes.map((p) => ({ ...p, lift: 0.03 })) : panes,
        {
          wood,
          detail,
          seed: look,
        },
      );
      yield;
      if (!far)
        for (const x of share(-W / 2 + 0.1, W / 2 - 0.1, 3, 0.2))
          if (Math.abs(x - doorX) > doorW * 0.7)
            for (const s of [1, -1])
              bracket(
                into,
                [x, under(x, D / 2 + 0.08) - 0.055, s * (D / 2)],
                s > 0 ? 0 : Math.PI,
                [0.055, 0.075, over * 0.6],
                wood,
                look + 9,
              );
      into.zone = "roof";
      if (!thatch) yield* roof.body(l, detail);
      /* 草顶两层：底下一层厚，上面一层短，压着它 */
      const raised: Skin = {
          closed: true,
          at: (u, t) => {
            const p = skirt.at(u, t),
              e = 0.004,
              U = skirt.at(u + e, Math.min(0.985, t)).sub(skirt.at(u - e, Math.min(0.985, t))),
              V = skirt.at(u, Math.min(0.999, t + e)).sub(skirt.at(u, Math.max(0, t - e)));
            return p.addScaledVector(U.cross(V).normalize(), thick * 0.6 * smooth(1, 0.8, t) + thick * 0.4);
          },
        },
        locks = Math.round((far ? 24 : detail ? 48 : 112) * num(v, "locks")),
        layer = { ragged: num(v, "ragged"), colour: straw, locks, detail, rows: far ? 3 : detail ? 5 : 7 };
      if (thatch) {
        yield* thatching(into, {
          ...layer,
          skin: skirt,
          from: 0,
          to: 0.8,
          thick,
          thin: 0.6,
          seed: look + 11,
          under: true,
        });
        yield;
        yield* thatching(into, {
          ...layer,
          skin: raised,
          from: 0.38,
          to: 0.999,
          thick: thick * 0.52,
          thin: 0.6,
          seed: look + 23,
          ragged: layer.ragged * 1.8,
        });
        yield;
        const y = crest + thick * 0.72 + num(v, "braid") * 0.62,
          end = ridge + short * 0.1;
        braid(
          into,
          [
            vec(-end, y - 0.055, 0),
            vec(-ridge * 0.6, y, 0),
            vec(0, y - 0.008, 0),
            vec(ridge * 0.6, y, 0),
            vec(end, y - 0.055, 0),
          ],
          {
            thick: num(v, "braid"),
            colour: straw,
            seed: look + 5,
            detail,
            twists: Math.max(4, Math.round(end * 13)),
          },
        );
      }
      yield* more.body(l, detail, holesOf(fit, panes));
      if (stack && !more.big)
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: skirt.under(Math.abs(stackX) + 0.08, stackZ - 0.08) - 0.04,
          to: top + 0.16,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  };
};
export const thatched = house({
  id: "thatched-cottage",
  name: "茅草小屋",
  staging: { as: ["hero", "far"], mood: ["farm", "village", "valley", "garden"], wide: 1.2 },
  knobs: [
    roams(metres("wide", "多宽", 1, 2.2, 1.56, 0.02), [1.24, 1.96]),
    roams(metres("deep", "多深", 0.8, 1.9, 1.16, 0.02), [1, 1.5]),
    roams(metres("tall", "墙多高", 0.55, 1.1, 0.68, 0.02), [0.62, 0.9]),
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.18),
    ...coverKnobs(COVER),
    roams(steep(44, 25, 58), [32, 56]),
    roams(metres("over", "屋檐伸多远", 0.08, 0.35, 0.21, 0.01), [0.15, 0.3]),
    roams(metres("droop", "檐角垂多低", 0, 0.25, 0.06, 0.01), [0, 0.16]),
    { ...metres("brow", "门头檐口拱多高", 0, 0.24, 0, 0.01), zone: "roof", roam: [-0.06, 0.2] } as Knob,
    {
      ...metres("thick", "草顶多厚", 0.06, 0.28, 0.15, 0.01),
      roam: [0.11, 0.2],
      needs: { key: "cover", is: ["straw", "turf"] },
    } as Knob,
    { ...metres("ragged", "草边多不齐", 0, 0.08, 0.016, 0.002), ...STRAW },
    {
      t: "num",
      key: "locks",
      name: "草分多细",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      ...STRAW,
    },
    { ...metres("braid", "屋脊的草辫多粗", 0.03, 0.13, 0.085, 0.005), ...STRAW },
    {
      t: "sel",
      key: "stack",
      name: "烟囱",
      at: "mix",
      options: [
        ["mix", "有的有"],
        ["yes", "都有"],
        ["no", "不要"],
      ],
      roam: ["mix", "yes", "yes", "no"],
    },
    { t: "num", key: "door-at", name: "门靠边多少", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0, 1] },
    roams(count("front", "正面几扇窗", 0, 3, 1), [1, 2]),
    roams(count("side", "侧面几扇窗", 0, 3, 1), [1, 2]),
    ...fitKnobs({ door: "arch", pane: "mix", shutter: false, box: "mix" }),
    ...extraKnobs({
      wash: 0.34,
      annex: ["none", "none", "shed", "room"],
      ivy: ["none", "none", "green", "rose"],
      hearth: 0.3,
      lantern: 0.5,
      mend: 0.25,
    }),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), 0.7),
});

export default thatched;
