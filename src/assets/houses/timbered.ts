import type * as T from "three";
import { blend, dice, ink, smooth } from "../../engine/kit/clay";
import { num, on, type Values } from "../../engine/things/types";
import { BLOOMS, chimney, corbel, planter, stoop } from "./bits";
import {
  backing,
  boxed,
  footing,
  plinthed,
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
  metres,
  PLASTER,
  plot,
  rad,
  roams,
  steep,
} from "./common";
import { coverKnobs, coverOf, coverPieces, type CoverSpec } from "./cover";
import { extraKnobs, outfit } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { beside, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { lodge } from "./lodge";
import { door, doorHole, doorSize, paneSize, share, SURROUND } from "./openings";
import { corral, flat, loft, timber, vec } from "./slab";
import { doorInk, plinth, SIDES, wallShade } from "./wall";

const SKIN: WallSpec = { at: "timber", tint: { plaster: "wall" } },
  COVER: CoverSpec = { at: "tile", size: 0.31 },
  /** 石头、砖只砌一层，二层挑在外面，还是木架灰泥，轻一点 */ HEAVY: WallKind[] = [
    "rubble",
    "block",
    "brick",
  ];
const roofOf = (v: Values) =>
  coverOf(v, COVER, {
    w: num(v, "wide") + num(v, "jut") * 2 + 0.26,
    d: num(v, "deep") + num(v, "jut") * 2 + 0.3,
    pitch: rad(v, "pitch"),
  });
/** 半木结构的两层小楼：深色的木架露在白墙外面，二层往外挑出一截，窗台下挂着花箱 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 79 + 41),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H1 = num(v, "low"),
    jut = num(v, "jut"),
    /* 二层的地面、二层的墙顶、二层的宽和深 */
    F = H1 + 0.09,
    H2 = F + num(v, "high"),
    w = W + jut * 2,
    d = D + jut * 2,
    pitch = rad(v, "pitch"),
    skin = wallOf(v, SKIN),
    upper = HEAVY.includes(skin.kind) ? wallOf(v, SKIN, "timber") : skin,
    /** 一层、二层是不是露着木架的灰泥墙 */
    framed = [skin.kind === "timber", upper.kind === "timber"],
    cover = roofOf(v),
    fit = fitOf(v, skin),
    fitUp = fitOf(v, upper),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H1 * 0.6, 0.5) : 0,
    beam = num(v, "beam"),
    top = lodge({
      w,
      d,
      tall: H2,
      from: F,
      pitch,
      flare: 0.1,
      cover,
      wood,
      seed: look,
    }),
    way = look % 2 ? -1 : 1,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.36, W * 0.36),
      Math.min(0.58, H1 - 0.07),
      W * 0.42,
    ),
    doorX = -way * Math.max(0, W / 2 - doorW / 2 - SURROUND - 0.07) * num(v, "door-at"),
    side =
      way > 0
        ? ([doorX + doorW / 2 + SURROUND, W / 2 - 0.07] as const)
        : ([-W / 2 + 0.07, doorX - doorW / 2 - SURROUND] as const),
    lowX = (side[0] + side[1]) / 2,
    lowPane = Math.min(0.2, (side[1] - side[0]) * 0.72),
    lowY = foot + (H1 - foot) * 0.58,
    pane = Math.min(0.24, (H2 - F) * 0.44),
    /* 二层的窗，每扇占一格 */
    fronts = share(-w / 2 + beam, w / 2 - beam, num(v, "front"), pane * 1.55),
    upY = F + (H2 - F) * 0.58,
    sideW = share(-d / 2 + beam, d / 2 - beam, num(v, "side"), 0.42),
    /* 背面：二层两扇窗，一层一扇圆窗，墙根下堆着柴或者别的 */
    rears = share(-w / 2 + beam, w / 2 - beam, w > 1.3 ? 2 : 1, 0.4),
    backX = (look % 2 ? 1 : -1) * W * 0.22,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...beside(W + 0.06, D + 0.06, "back", -backX),
            kind: (["wood", "barrel", "sacks", "wood", "pots"] as const)[look],
            wide: W * 0.42,
          },
        ]
      : [],
    boxes = on(v, "box"),
    stackX = way * w * r.of(0.2, 0.26),
    stackZ = -d * r.of(0.14, 0.26),
    low = SIDES(W, D).map((s) => s.wrap),
    high = SIDES(w, d).map((s) => s.wrap),
    more = outfit(v, {
      look,
      w: W,
      d: D,
      tall: H1,
      slope: (x) => top.right.y(x) + cover.rise,
      /* 侧屋搭在二层挑檐的底下 */
      lean: () => H1 - 0.05,
      tuck: 0,
      ridge: top.ridge + cover.rise,
      skin,
      cover,
      fit,
      wood,
      foot,
      walls: low,
      door: { x: doorX, wide: doorW, top: doorH + SURROUND },
      fronts: lowPane > 0.1 ? [lowX] : [],
      wing: way > 0 ? -1 : 1,
      peek: { at: (0.34 * w) / W },
      hoodY: Math.min(doorH + SURROUND + 0.02, F - 0.1),
      hoodWide: 0.24,
      climb: H1 * 0.96,
      lampY: H1 - 0.12,
    }),
    kind = fit.pane ?? (look % 5 === 2 ? ("arch" as const) : ("square" as const)),
    at = { lift: 0.008 },
    panesLow: Pane[] = [
      ...(lowPane > 0.1
        ? [
            {
              ...at,
              on: low[0],
              side: 0,
              x: lowX,
              y: lowY,
              kind: fit.pane ?? ("round" as const),
              size: lowPane,
              seed: look,
            },
          ]
        : []),
      {
        ...at,
        on: low[2],
        side: 2,
        x: backX,
        y: lowY,
        kind: "round",
        size: Math.min(0.17, W * 0.15),
        seed: look + 70,
      },
    ],
    panesUp: Pane[] = [
      ...fronts.map((x, i) => ({
        ...at,
        on: high[0],
        side: 0,
        x,
        y: upY,
        kind,
        size: pane,
        seed: look * 3 + i,
        roomy: w / Math.max(1, fronts.length) > pane * 2.5,
      })),
      ...rears.map((x, i) => ({
        ...at,
        on: high[2],
        side: 2,
        x,
        y: upY,
        kind,
        size: pane * 0.92,
        seed: look * 7 + i,
        roomy: w / rears.length > pane * 2.5,
      })),
      ...[-1, 1].flatMap((s) =>
        sideW
          .filter((z) => !(more.big && s === way && Math.abs(z) < 0.12 + pane / 2))
          .map((z, i) => ({
            ...at,
            on: high[s > 0 ? 1 : 3],
            side: s > 0 ? 1 : 3,
            x: -z * s,
            y: upY,
            kind: fit.pane ?? ("square" as const),
            size: pane * 0.92,
            seed: look * 5 + i + s,
            roomy: d / sideW.length > pane * 2.5,
          })),
      ),
      ...(look % 5 === 1 || look % 5 === 4
        ? [
            {
              ...at,
              on: high[0],
              side: 0,
              x: 0,
              y: H2 + (top.ridge - H2) * 0.25,
              kind: "round" as const,
              size: 0.15,
              seed: look + 60,
            },
          ]
        : []),
    ];
  return {
    parts: [...top.tiles, ...more.parts],
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE, { x: doorX, z: D / 2 + 0.2, r: doorW * 0.62 }),
      ...leanFeet(props),
      ...more.feet,
    ],
    blocks: [...fence(W, D, H2), ...leanBlocks(props), ...more.blocks],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        { x: doorX, z: D / 2, r: doorW / 2 + SURROUND + 0.03 },
        ...leanGaps(props),
        ...more.gaps,
      ]),
      ...more.hem,
    ],
    vents: more.vent
      ? [more.vent]
      : on(v, "stack")
        ? [{ x: stackX, y: top.ridge + cover.rise + 0.2, z: stackZ, r: 0.055 }]
        : undefined,
    lamps: [
      ...more.lamps,
      ...(lowPane > 0.1 ? [lampAt(lowX, lowY, D / 2 + 0.07)] : []),
      ...fronts.map((x) => lampAt(x, upY, d / 2 + 0.07)),
      ...rears.map((x) => ({ ...lampAt(-x, upY, -d / 2 - 0.07), face: Math.PI })),
      { ...lampAt(-backX, lowY, -D / 2 - 0.07), face: Math.PI },
      ...sideW.flatMap((z) => [-1, 1].map((s) => lampAt(s * (w / 2 + 0.07), upY, z))),
    ],
    *body(into, detail, leafy) {
      const far = detail === 2,
        l = { solid: into, leafy },
        shade = wallShade(H1),
        /* 贴着墙面的一根木料：在墙面上从 a 到 b */
        strip = (
          wrap: ReturnType<typeof flat>,
          a: [number, number],
          b: [number, number],
          k: number,
          wide = beam,
        ) => {
          const p = wrap(a[0], a[1]),
            q = wrap(b[0], b[1]);
          timber(into, [p.o.addScaledVector(p.N, 0.004), q.o.addScaledVector(q.N, 0.004)], {
            /* 竖着的料，up 给成朝外，宽窄才对得上 */
            wide,
            tall: 0.042,
            up: p.N,
            colours: wood,
            bevel: far ? 0 : undefined,
            seed: look * 7 + k,
            open: (z: T.Vector3) => 0.72 + 0.28 * smooth(0, 0.2, z.y),
          });
        };
      /* 一层 */
      into.zone = "wall";
      loft(
        into,
        [-0.2, 0, H1 * 0.5, H1 + 0.02].map((y) => corral(W, D, 0.03, y, far ? 1 : 2)),
        { ...backing(skin, H1, detail), open: (p) => shade(p.y), seed: look },
      );
      const old = !far && skin.aged > 0.02;
      if (!framed[0] || old)
        yield* boxed(into, skin, {
          worn: framed[0],
          w: W,
          d: D,
          y0: foot > 0.04 ? foot - 0.004 : -0.04,
          foot: Math.max(0, foot - 0.02),
          top: () => H1 + 0.03,
          eave: H1 + 0.03,
          holes: holesOf(fit, panesLow, doorHole(doorX, { wide: doorW, tall: doorH }, fit.door, !!fit.stone)),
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
      yield;
      /* 二层和山墙。底下露出来的一圈是楼板 */
      top.walls(into, detail, backing(upper, H2, detail), 0.004);
      if (!framed[1] || (old && upper.kind === "timber"))
        yield* boxed(into, upper, {
          worn: framed[1],
          w,
          d,
          y0: F + 0.01,
          foot: F,
          top: top.under,
          eave: H2,
          holes: holesOf(fitUp, panesUp),
          seed: look + 7,
          detail,
          open: (y) => wallShade(H2 - F)(y - F),
        });
      loft(
        into,
        [F + 0.012, F + 0.011].map((y) => corral(w, d, 0.02, y, 1)),
        { stuff: "wood", ink: () => blend(ink(wood.shade), ink(wood.base), 0.3), lid: true, inward: true },
      );
      timber(into, [vec(-w / 2 + 0.01, F - 0.012, 0), vec(w / 2 - 0.01, F - 0.012, 0)], {
        wide: d - 0.02,
        tall: 0.05,
        bevel: 0.004,
        colours: wood,
        seed: look + 2,
        open: () => 0.8,
      });
      into.zone = "trim";
      /* 木架：每面墙四周一圈，中间几根立柱，再加斜撑 */
      SIDES(w, d).forEach(({ wrap, long }, k) => {
        const L = long / 2 - beam * 0.42,
          y0 = F + 0.02,
          y1 = H2 - (k % 2 ? 0.05 : 0.0);
        /* 楼板那根最粗，挑在外面 */
        const p = wrap(-long / 2 - 0.03, F),
          q = wrap(long / 2 + 0.03, F);
        timber(into, [p.o, q.o], {
          wide: 0.08,
          tall: 0.095,
          bevel: far ? 0 : undefined,
          colours: wood,
          seed: look + k + 20,
        });
        if (!framed[1]) return;
        strip(wrap, [-L, y0], [-L, y1], k * 20 + 1);
        strip(wrap, [L, y0], [L, y1], k * 20 + 2);
        if (k % 2 === 0) strip(wrap, [-long / 2, H2], [long / 2, H2], k * 20 + 3, beam * 1.05);
        else if (!far) strip(wrap, [-L, y1 - beam * 0.2], [L, y1 - beam * 0.2], k * 20 + 3, beam * 0.9);
        if (far) {
          /* 远处只留最要紧的几根，木架的样子还在 */
          const wins = k === 0 ? fronts : k === 2 ? rears : sideW;
          if (wins.every((x) => Math.abs(x) > pane * 0.6)) strip(wrap, [0, y0], [0, y1], k * 20 + 5);
          return;
        }
        const spots = k === 0 ? fronts : k === 2 ? rears : sideW.map((z) => (k === 1 ? -z : z)),
          half = pane * 0.5 + 0.03,
          /* 窗和窗之间立一根，窗两边的空当里斜撑 */
          cuts = [-L, ...spots.flatMap((x) => [x - half - beam * 0.5, x + half + beam * 0.5]), L];
        if (!spots.length) {
          /* 没有窗的墙：中间一根立柱，两边各一根大斜撑 */
          strip(wrap, [0, y0], [0, y1], k * 20 + 5);
          for (const s of [-1, 1])
            strip(wrap, [s * L * 0.9, y0 + 0.02], [s * beam, y1 - 0.03], k * 20 + 6 + s, beam * 0.86);
          return;
        }
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const a = cuts[i],
            b = cuts[i + 1],
            room = b - a,
            edge = i === 0 ? 1 : i + 2 === cuts.length ? -1 : 0;
          if (edge && room > 0.16) {
            strip(wrap, [edge > 0 ? b : a, y0], [edge > 0 ? b : a, y1], k * 20 + 9 + i, beam * 0.86);
            /* 斜撑从外脚斜到里顶 */
            strip(
              wrap,
              [edge > 0 ? a + beam * 0.3 : b - beam * 0.3, y0 + 0.03],
              [edge > 0 ? b - beam * 0.2 : a + beam * 0.2, y1 - 0.05],
              k * 20 + 10 + i,
              beam * 0.8,
            );
          } else if (!edge && room > beam * 0.8)
            strip(wrap, [(a + b) / 2, y0], [(a + b) / 2, y1], k * 20 + 9 + i, Math.min(beam, room));
          else if (!edge) continue;
        }
      });
      /* 一层：四角立柱，托着上面的木托 */
      for (const a of framed[0] || skin.kind === "plaster" ? [-1, 1] : [])
        for (const b of [-1, 1])
          timber(
            into,
            [
              vec(a * (W / 2 - 0.02), foot - 0.02, b * (D / 2 - 0.02)),
              vec(a * (W / 2 - 0.02), H1 + 0.03, b * (D / 2 - 0.02)),
            ],
            {
              wide: beam * 1.1,
              tall: beam * 1.1,
              bevel: far ? 0 : undefined,
              colours: wood,
              seed: look + a + b * 3 + 30,
              open: (p) => 0.7 + 0.3 * smooth(H1, H1 - 0.15, p.y),
            },
          );
      if (!far && jut > 0.03)
        SIDES(W, D).forEach(({ yaw, long, wrap }, k) => {
          const n = Math.max(2, Math.round(long / 0.36));
          for (let i = 0; i <= n; i++) {
            const x = (long / 2 - 0.05) * ((2 * i) / n - 1),
              p = wrap(x, H1 - 0.045).o;
            /* 正顶着门拱、压着圆窗的那只不要 */
            if (k === 0 && Math.abs(x - doorX) < 0.06 && doorH + SURROUND > H1 - 0.1) continue;
            if (k === 0 && Math.abs(x - lowX) < lowPane * 0.6 && lowY + lowPane * 0.6 > H1 - 0.12) continue;
            corbel(into, [p.x, p.y + 0.095, p.z], yaw, {
              out: jut * 0.96,
              drop: 0.13,
              wide: 0.058,
              wood,
              seed: look + k * 9 + i,
              detail,
            });
          }
        });
      yield;
      if (!far && framed[0])
        for (const s of [-1, 1]) {
          /* 一层侧墙的斜撑 */
          const wrap = flat([s * (W / 2), 0, 0], (s * Math.PI) / 2),
            L = D / 2 - 0.05;
          for (const q of [-1, 1])
            strip(wrap, [q * L * 0.94, H1 - 0.06], [q * L * 0.36, foot + 0.03], 70 + s + q * 3, beam * 0.8);
          strip(wrap, [0, foot], [0, H1], 80 + s, beam * 0.9);
        }
      /* 一层背面：两根斜撑夹着一根立柱，和侧墙一样 */
      const behind = flat([0, 0, -D / 2], Math.PI);
      if (framed[0]) strip(behind, [0, foot], [0, H1], 84, beam * 0.9);
      if (!far && framed[0])
        for (const q of [-1, 1])
          if (q * backX < 0)
            strip(behind, [q * (W / 2 - 0.07), H1 - 0.06], [q * 0.07, foot + 0.03], 85 + q, beam * 0.8);
      leanOn(l, props, look, detail);
      yield;
      /* 山墙：中间一根立柱，一道横梁；有的再加两根斜撑 */
      for (const s of framed[1] ? [1, -1] : []) {
        const wrap = flat([0, 0, s * (d / 2)], s > 0 ? 0 : Math.PI),
          y = H2 + (top.ridge - H2) * 0.46,
          x = top.reach(y) - 0.02,
          attic = look % 5 === 1 || look % 5 === 4;
        strip(wrap, [-x, y], [x, y], 90 + s, beam * 0.9);
        if (attic && s > 0) {
          for (const q of [-1, 1]) strip(wrap, [q * 0.13, H2], [q * 0.13, y], 92 + q, beam * 0.8);
        } else {
          strip(wrap, [0, H2], [0, top.under(0) - 0.03], 94 + s, beam);
          if (!far && (look % 5 === 0 || look % 5 === 3))
            for (const q of [-1, 1])
              strip(wrap, [q * (w / 2 - 0.16), H2 + 0.03], [q * 0.05, y - 0.02], 96 + q, beam * 0.75);
        }
      }
      yield* top.roof(l, detail);
      yield;
      /* 门窗 */
      door(into, {
        wrap: flat([doorX, 0, D / 2 + (fit.deep ?? 0.008)], 0),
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
      stoop(into, doorX, D / 2, doorW, stone, look, detail);
      glaze(l, fit, panesLow, { wood, detail });
      yield;
      glaze(l, fitUp, panesUp, { wood, detail });
      if (boxes)
        fronts.forEach((x, i) =>
          planter(l, {
            /* 花箱的上沿贴着窗台底下 */
            at: [x, upY - (fit.pane ? paneSize(kind, pane).h / 2 + 0.034 : pane * 0.6 + 0.05), d / 2 + 0.03],
            yaw: 0,
            wide: Math.max(paneSize(kind, pane).w * 1.2, pane * 1.45),
            wood,
            legs: false,
            sparse: fronts.length > 2 ? 0.62 : 1,
            bloom: BLOOMS[(look + (look % 2 ? i : 0)) % BLOOMS.length],
            seed: look * 9 + i,
            detail,
          }),
        );
      yield;
      yield* more.body(l, detail, holesOf(fit, panesLow));
      if (on(v, "stack") && !more.big)
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: top.right.y(Math.abs(stackX) + 0.1) - 0.08,
          to: top.ridge + cover.rise + 0.2,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  };
};
export const timbered = house({
  id: "timbered-house",
  name: "木架小楼",
  staging: { as: ["hero", "far"], mood: ["village", "town", "winter", "festival"], wide: 1.1 },
  knobs: [
    roams(metres("wide", "多宽", 0.9, 1.9, 1.3, 0.02), [1.08, 1.66]),
    roams(metres("deep", "多深", 0.8, 1.8, 1.14, 0.02), [0.96, 1.42]),
    roams(metres("low", "一层多高", 0.55, 1, 0.64, 0.02), [0.62, 0.84]),
    roams(metres("high", "二层多高", 0.4, 0.9, 0.5, 0.02), [0.44, 0.74]),
    roams(metres("jut", "二层挑出多少", 0, 0.2, 0.09, 0.01), [0.03, 0.17]),
    ...wallKnobs(SKIN).filter((k) => k.key !== "frame" && k.key !== "frames"),
    { ...metres("beam", "木架粗细", 0.03, 0.1, 0.066, 0.002), zone: "wall" },
    plinthKnob(0.5, 0.2),
    ...coverKnobs(COVER),
    roams(steep(45, 30, 60), [35, 57]),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.85 },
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
    roams(count("front", "二层几扇窗", 0, 3, 2), [1, 3]),
    count("side", "侧面几扇窗", 0, 3, 1),
    ...fitKnobs({ door: "arch", pane: "mix", shutter: false, box: true, boxed: 0.5 }),
    CLUTTER,
    ...extraKnobs({
      wash: 0.34,
      hood: ["none", "none", "board", "cloth"],
      annex: ["none", "none", "shed", "room"],
      ivy: ["none", "none", "none", "green", "rose"],
      dormer: 0.3,
      hearth: 0.35,
      lantern: 0.5,
      mend: 0.2,
    }),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("wood", "木架", "#94684f"),
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default timbered;
