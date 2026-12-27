import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Lamp, type Values } from "../../engine/things/types";
import { belfry, bell } from "./bell";
import { bracket, finial, stoop } from "./bits";
import {
  backing,
  boxed,
  footing,
  plinthed,
  plinthKnob,
  rocky,
  wallKnobs,
  wallOf,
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
  LOWER,
  metres,
  PLASTER,
  plot,
  rad,
  roams,
  steep,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, spireAt, type CoverSpec } from "./cover";
import { extraKnobs, outfit } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { beside, climb, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { lodge } from "./lodge";
import { door, doorHole, doorSize, share, SURROUND } from "./openings";
import { dome, TILE_KINDS } from "./roof";
import { corral, flat, loft } from "./slab";
import { doorInk, plinth, rockPaint, SIDES, wallShade } from "./wall";

const SKIN: WallSpec = { at: "plaster", tint: { plaster: "wall" } },
  COVER: CoverSpec = { at: "tile", size: 0.29 };
const roofOf = (v: Values) =>
    coverOf(v, COVER, { w: num(v, "wide") + 0.3, d: num(v, "deep") + 0.5, pitch: rad(v, "pitch") }),
  /** 尖顶上的瓦小一号，草也薄一点 */
  spireOf = (v: Values) => {
    const c = coverOf(v, COVER, { size: Math.max(0.13, Math.min(num(v, "tile"), num(v, "turret") * 0.46)) }),
      thick = Math.min(c.thick, 0.075);
    return {
      ...c,
      thick,
      rise: c.form ? 0 : thick,
      bloom: c.bloom * 0.4,
      sparse: 1.35,
      tall: Math.min(0.1, c.tall),
    };
  };
/** 小教堂：奶白的小屋，背上（或者身边）站着一座尖顶钟楼，四面开着拱洞，里头挂一口钟 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 67 + 11),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    pitch = rad(v, "pitch"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.6, 0.5) : 0,
    hall = lodge({
      w: W,
      d: D,
      tall: H,
      pitch,
      flare: 0.1,
      cover,
      wood,
      seed: look,
    }),
    spot = str(v, "where"),
    aside = spot === "mix" ? look === 2 || look === 4 : spot === "side",
    way = look % 2 ? 1 : -1,
    /* 钟楼：半宽、中心、钟亭从多高开始 */
    q = num(v, "turret") / 2,
    tx = aside ? way * (W / 2 + q * 0.72) : 0,
    tz = aside ? D / 2 - q * 0.9 : D / 2 - q - 0.12 - r.of(0, 0.12),
    from = hall.ridge + (aside ? 0.02 : -0.04),
    sill = aside ? 0.05 : 0.13,
    hole = q * 1.22,
    top = from + sill + Math.max(hole * 1.12, num(v, "bell") * 1.45),
    eave = top + 0.075,
    out = 0.085,
    needle = dome({
      eave,
      wide: q + out,
      deep: q + out,
      square: 5,
      rise: num(v, "spire"),
      round: -0.16,
    }),
    small = spireOf(v),
    spire = domed(small, {
      skin: needle,
      seed: look + 41,
      base: LOOKS + TILE_KINDS,
      board: 0.026,
      wood,
      nu: [24, 16, 8],
      nt: [5, 5, 3],
      ribs: { from: 0.97 },
    }),
    home = place([tx, 0, tz]),
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.38, W * 0.36),
      Math.min(0.62, H - 0.04 + W * 0.05),
      W * 0.44,
    ),
    winY = foot + (H - foot) * 0.52,
    sides = share(-D / 2 + 0.12, D / 2 - (aside ? q * 2 : 0.12), num(v, "side"), 0.26),
    rose = doorH + SURROUND + (hall.under(0) - doorH - SURROUND) * 0.42,
    roseR = Math.min(0.24, (hall.under(0) - doorH - SURROUND) * 0.52),
    /* 背面：正中一扇高高的石拱窗，两边花盆、木桶，或者一片爬藤 */
    apse = Math.min(0.24, W * 0.2),
    apseY = foot + (hall.under(0) - foot) * 0.48,
    rear = look % 2 ? 1 : -1,
    ivy = look === 1 || look === 3,
    props: Lean[] =
      on(v, "clutter") && !ivy
        ? [
            {
              ...beside(W + 0.06, D + 0.06, "back", rear * W * 0.31),
              kind: (["pots", "pots", "barrel", "pots", "barrel"] as const)[look],
              wide: W * 0.32,
            },
          ]
        : [],
    walls = SIDES(W, D).map((s) => s.wrap),
    /* 钟楼站在旁边时，侧屋到另一边去，藤也不爬它那面墙 */
    more = outfit(aside ? { ...v, ivy: "none" } : v, {
      look,
      w: W,
      d: D,
      tall: H,
      slope: (x) => hall.right.y(x) + cover.rise,
      lean: (x) => hall.right.y(x) + (cover.form ? 0.03 : 0),
      ridge: hall.ridge + cover.rise,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls,
      door: { x: 0, wide: doorW, top: doorH + SURROUND },
      wing: way > 0 ? -1 : 1,
    }),
    /* 背后那扇大拱窗一直是石套；两侧的，有两种长相也是 */
    rock = look % 5 === 1 || look % 5 === 4 ? stone : undefined,
    panes: Pane[] = [
      ...(roseR > 0.1
        ? [
            {
              on: walls[0],
              side: 0,
              x: 0,
              y: rose,
              kind: "round" as const,
              size: roseR,
              seed: look + 9,
              lift: 0.008,
            },
          ]
        : []),
      { on: walls[2], side: 2, x: 0, y: apseY, kind: fit.pane ?? "arch", size: apse, seed: look + 29, stone },
      ...[-1, 1].flatMap((s) =>
        sides
          .filter((z) => more.clear(s, z))
          .map((z, i) => ({
            on: walls[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            y: winY,
            kind: fit.pane ?? ("arch" as const),
            size: Math.min(0.15, (H - foot) * 0.3),
            seed: look * 5 + i + s,
            stone: rock,
            roomy: D / sides.length > 0.5,
            box: on(v, "box") ? i : undefined,
          })),
      ),
    ],
    lamps: Lamp[] = [
      { ...lampAt(0, apseY, -D / 2 - 0.07), face: Math.PI },
      ...sides.flatMap((z) =>
        [-1, 1].filter((s) => more.clear(s, z)).map((s) => lampAt(s * (W / 2 + 0.06), winY, z)),
      ),
      ...more.lamps,
      ...(roseR > 0.1 ? [lampAt(0, rose, D / 2 + 0.06)] : []),
    ];
  return {
    parts: [
      ...hall.tiles,
      ...spire.puts.map((p) => ({
        ...p,
        m: home.clone().multiply(p.m),
      })),
      ...more.parts,
    ],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: 0, z: D / 2 + 0.2, r: doorW * 0.62 }),
      ...leanFeet(props),
      ...more.feet,
      ...(aside ? [{ x: tx, z: tz, rx: q * 1.15, rz: q * 1.15, bare: BARE, lush: LOWER, dark: 0.5 }] : []),
    ],
    blocks: [
      ...fence(W, D, H),
      ...leanBlocks(props),
      ...more.blocks,
      ...(aside ? [{ t: "post" as const, x: tx, z: tz, r: q * 1.1, top: eave }] : []),
    ],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        { x: 0, z: D / 2, r: doorW / 2 + SURROUND + 0.03 },
        ...leanGaps(props),
        ...more.gaps,
        ...(aside ? [{ x: tx, z: tz, r: q * 1.25 }] : []),
      ]),
      ...(aside
        ? [hemBox(q * 2 + 0.06, q * 2 + 0.06, [{ x: tx - way * q, z: tz - q * 0.4, r: q }], [tx, tz])]
        : []),
      ...more.hem,
    ],
    lamps,
    *body(into, detail, leafy) {
      const far = detail === 2,
        l = { solid: into, leafy },
        paint = backing(skin, H, detail),
        shade = wallShade(H),
        belly = (y: number) => 0.011 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / H)));
      into.zone = "wall";
      hall.walls(into, detail, paint);
      yield* boxed(into, skin, {
        w: W,
        d: D,
        y0: foot > 0.04 ? foot - 0.004 : -0.04,
        foot: Math.max(0, foot - 0.02),
        top: hall.under,
        eave: H,
        holes: holesOf(fit, panes, doorHole(0, { wide: doorW, tall: doorH }, fit.door, !!fit.stone)),
        seed: look,
        detail,
        open: (y) => shade(y),
        bulge: belly,
      });
      plinth(into, {
        w: W,
        d: D,
        top: foot,
        gap: [-doorW / 2 - 0.04, doorW / 2 + 0.04],
        colours: stone,
        bed: bedded(skin),
        seed: look,
        detail,
      });
      yield;
      yield* hall.roof(l, detail);
      yield;
      door(into, {
        wrap: flat([0, 0, D / 2 + (fit.deep ?? 0.008)], 0),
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
      stoop(into, 0, D / 2, doorW, stone, look, detail);
      /* 门上一扇大圆窗，两侧是细长的拱窗 */
      const front = panes.filter((p) => p.side === 0 || p.side === 2);
      glaze(l, fit, front, { wood, detail, seed: look });
      leanOn(l, props, look, detail);
      yield* more.body(l, detail, holesOf(fit, panes));
      if (on(v, "clutter") && ivy)
        climb(l, flat([0, 0, -D / 2 - 0.03], Math.PI), {
          x: rear * W * 0.32,
          wide: W * 0.34,
          edge: W / 2 - 0.05,
          tall: H * 1.02,
          seed: look + 3,
          detail,
          avoid: (x, y) => Math.abs(x) < apse * 0.64 && y > foot,
        });
      yield;
      glaze(
        l,
        fit,
        panes.filter((p) => !front.includes(p)),
        { wood, detail, seed: look },
      );
      into.zone = "trim";
      if (!far)
        for (const s of [-1, 1])
          for (const z of share(-D / 2 + 0.05, D / 2 - 0.05, sides.length + 1, 0.2))
            bracket(
              into,
              [s * (W / 2), hall.right.y(W / 2 + 0.05) - 0.085, z],
              (s * Math.PI) / 2,
              [0.05, 0.065, 0.12],
              wood,
              look + 70,
            );
      /* 钟楼：先在原点搭好，再挪过去 */
      const t = lump(),
        /* 钟亭那几根柱子总是抹灰的，石头教堂的是石头的 */
        smoothly = backing(wallOf(v, SKIN, rocky(skin) ? "rubble" : "plaster"), H, 2),
        low = aside ? -0.2 : hall.right.y(q) - 0.16,
        plain = rocky(skin) ? rockPaint(stone, 0.6, 0.12).face : ink(str(v, "wall")),
        dim = wallShade(9);
      t.solid.zone = "wall";
      loft(
        t.solid,
        (aside
          ? [low, 0, from * 0.5, from + 0.001].map((y) => [y, 0])
          : /* 骑在屋脊上的，脚下放宽一圈，瓦碰到它的地方才干净 */
            [
              [low, 0.035],
              [from - 0.035, 0.035],
              [from - 0.01, 0.026],
              [from + 0.001, 0],
            ]
        ).map(([y, more]) => corral((q + more) * 2, (q + more) * 2, 0.012, y, 1)),
        {
          ...(aside ? paint : smoothly),
          open: (p) => (aside ? dim(p.y) : 0.72 + 0.28 * smooth(low + 0.1, from, p.y)),
        },
      );
      if (aside) {
        const eye: Pane = {
          on: flat([0, 0, q], 0),
          side: 0,
          x: 0,
          y: from * 0.62,
          kind: "arch",
          size: Math.min(0.12, q * 0.6),
          seed: look + 19,
          stone,
          lift: 0.006,
        };
        /* 钟楼瘦瘦一条，圆木咬不住，换成竖板；一块块的也省一级 */
        yield* boxed(t.solid, skin.kind === "log" ? { ...skin, kind: "board", size: 0.11 } : skin, {
          w: q * 2,
          d: q * 2,
          y0: foot > 0.04 ? foot - 0.004 : -0.04,
          foot: Math.max(0, foot - 0.02),
          top: () => from,
          eave: from,
          holes: holesOf(fit, [eye]),
          seed: look + 17,
          detail: far ? 2 : 1,
          open: (y) => dim(y),
        });
        plinth(t.solid, { w: q * 2, d: q * 2, top: foot, colours: stone, seed: look + 7, detail });
        glaze(t, fit, [eye], { wood, detail });
      }
      belfry(t.solid, {
        half: q,
        thick: Math.min(0.06, q * 0.3),
        from,
        to: eave + 0.03,
        hole,
        sill,
        top,
        paint: {
          stuff: rocky(skin) ? "stone" : "plaster",
          face: plain,
          side: blend(plain, ink("#a98f86"), 0.5),
        },
        stone,
        seed: look + 3,
        detail,
      });
      yield;
      t.solid.zone = "trim";
      bell(t.solid, {
        y: top - 0.035,
        size: Math.min(num(v, "bell"), hole * 0.92),
        colour: str(v, "brass"),
        span: q * 1.8,
        wood,
        seed: look,
        detail,
      });
      yield* spire.body(t, detail);
      if (!far)
        for (let k = 0; k < 8; k++) {
          const yaw = (Math.floor(k / 2) * Math.PI) / 2,
            side = (k % 2 ? 1 : -1) * q * 0.64,
            s = Math.sin(yaw),
            c = Math.cos(yaw);
          bracket(
            t.solid,
            [s * q + c * side, needle.under(q + out * 0.6, 0) - 0.062, c * q - s * side],
            yaw,
            [0.042, 0.055, out * 0.8],
            wood,
            look + k,
          );
        }
      finial(
        t.solid,
        [0, spireAt(small, needle.at(0, 0.999).y - 0.015), 0],
        0.05,
        look % 2 ? "ball" : "drop",
        wood,
        detail,
      );
      into.add(t.solid, home);
      leafy.add(t.leafy, home);
    },
  };
};
export const chapel = house({
  id: "chapel",
  name: "小教堂",
  staging: { as: ["hero", "far"], mood: ["village", "town", "winter", "valley"], wide: 1.25 },
  knobs: [
    roams(metres("wide", "多宽", 0.9, 1.8, 1.16, 0.02), [1, 1.46]),
    roams(metres("deep", "多深", 1, 2.4, 1.5), [1.25, 2]),
    roams(metres("tall", "墙多高", 0.55, 1.2, 0.74, 0.02), [0.66, 1]),
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.2),
    ...coverKnobs(COVER),
    roams(steep(46, 30, 58), [38, 57]),
    {
      t: "sel",
      key: "where",
      name: "钟楼在哪",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["ridge", "屋脊上"],
        ["side", "旁边"],
      ],
      roam: ["ridge", "side"],
    },
    roams(metres("turret", "钟楼多宽", 0.26, 0.64, 0.46, 0.01), [0.38, 0.56]),
    roams(metres("spire", "尖顶多高", 0.2, 1.2, 0.62, 0.02), [0.36, 1]),
    roams(metres("bell", "钟多大", 0.1, 0.32, 0.22, 0.01), [0.17, 0.27]),
    roams(count("side", "侧面几扇窗", 0, 5, 2), [2, 3]),
    ...fitKnobs({ door: "arch", pane: "mix", shutter: false, box: false, boxed: 0.2 }),
    CLUTTER,
    ...extraKnobs({
      hood: ["none", "none", "none", "gable"],
      annex: ["none", "none", "none", "room"],
      ivy: ["none", "none", "none", "green", "rose"],
      lantern: 0.5,
    }),
    colour("wall", "墙", PLASTER),
    colour("brass", "钟的颜色", "#e3b154"),
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => [...coverPieces(roofOf(v), rad(v, "pitch")), ...coverPieces(spireOf(v), 0.6)],
});

export default chapel;
