import * as T from "three";
import { ink, lump, place, smooth, type Solid, type Stuff } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import { drain } from "../../engine/motion/slices";
import { num, on, str, type Asset, type Detail, type Piece, type Values } from "../../engine/things/types";
import { BLOOMS, bracket, chimney, corbel, finial, planter } from "./bits";
import {
  BARE,
  coatOf,
  colour,
  GLASS,
  lampAt,
  LOWER,
  metres,
  PLASTER,
  plasterInk,
  rad,
  roams,
  seeded,
  steep,
  STONE,
} from "./common";
import {
  backing,
  face as clad,
  plinthed,
  wallKnobs,
  wallOf,
  type Hole,
  type Wall,
  type WallKind,
  type WallSpec,
} from "./clad";
import { peel } from "./peel";
import { coverKnobs, coverOf, domed, spireAt, type CoverSpec } from "./cover";
import { fitKnobs, fitOf, type Fit, type FitSpec } from "./fit";
import { footed, wallFoot } from "./hem";
import { door, doorHole, doorSize, paneHole, paneSize, windowAt, type WindowKind } from "./openings";
import { bakeTiles } from "./rampart";
import { capOver, deck, dome, gable, tileOver } from "./roof";
import { drum, flat, hoop, loft, timber, vec, type Wrap, type XY } from "./slab";
import {
  bayFor,
  fitTile,
  profile,
  ridgeOf,
  roofBay,
  roofEnd,
  roofPieces,
  tiler,
  type RunRoof,
} from "./sweep-roof";
import { aimOf, arcAt, bayLuck, crew, longAt, NOTCH, trackOf, wallWrap, type TrackShape } from "./sweep";
import { thatch } from "./thatch";
import { block, boards, courses, doorInk, mortar, stoneInk, wallShade, woodInk } from "./wall";

const SPAN = 0.5,
  OVER = 0.13,
  JUT = 0.075;
/** 房子有六副脾气，跟着种子换；“混着”的墙，每副脾气是哪一种料 */
const moodOf = (seed: number) => ((seed % 6) + 6) % 6,
  MIXED = ["timber", "block", "timber", "board", "timber", "block"] as const;
const SKIN: WallSpec = {
    at: "mix",
    also: [["mix", "混着"]],
    mixed: { mix: ["timber", "block", "board"] },
    meant: (seed) => MIXED[moodOf(seed)],
    tint: { plaster: "wall", stone: "stone" },
    size: { rock: { at: 0.165 }, board: { at: 0.115 } },
    /* 板子比木架浅一点、暖一点 */
    dye: { board: "#bc8964" },
  },
  COVER: CoverSpec = {
    at: "mix",
    also: [["mix", "混着"]],
    mixed: { mix: ["tile", "straw"] },
    meant: (seed) => (moodOf(seed) === 4 ? "straw" : "tile"),
    size: 0.27,
  },
  /** 石头、砖只砌底下一层，二层还是木架灰泥，轻一点 */ HEAVY: WallKind[] = ["rubble", "block", "brick"];
/** 一面墙上这一间是什么 */
type Fill = "door" | "window" | "box" | "rise" | "fall";
/** 一座长屋从头到尾不变的那些数 */
type House = {
  roof: RunRoof;
  half: number;
  tall: number;
  foot: number;
  style: WallKind;
  skin: Wall;
  fit: Fit;
  bay: number;
  wood: WoodInk;
  wall: string;
  stone: StoneInk;
  board: WoodInk;
  pane: WindowKind;
  shutters: boolean;
  leaf: WoodInk;
  /** 二层挑出多少。有它就是架在下面那层上的，没有石墙脚 */ jut?: number;
  /** 上面还有一层 */ upper?: House;
  /** 同样的数就是同样的房子，零件的名字用它 */ key: string;
};
/** 影响墙和门窗样子的所有数：零件的名字里要有它们 */
const coat = (v: Values) => [...wallKnobs(SKIN), ...fitKnobs(FIT)].map((k) => v[k.key]),
  FIT: FitSpec = { door: "arch", pane: "mix" };
/** 房子有几副脾气，跟着种子换：墙的料、窗的样子、窗板 */
const houseOf = (v: Values, seed: number): House => {
  const look = moodOf(seed),
    kind = str(v, "skin"),
    want = str(v, "cover"),
    style: WallKind = kind === "mix" ? MIXED[look] : (kind as WallKind),
    skin = wallOf(v, SKIN, style),
    cover = coverOf(v, COVER, { kind: want === "mix" ? (look === 4 ? "straw" : "tile") : want }),
    straw = cover.kind === "straw",
    /* 草顶一间多宽都行；瓦要放得下整数片 */
    soft = !cover.form,
    half = num(v, "wide") / 2,
    tall = num(v, "tall"),
    /* 一间正好放得下整数片陶瓦。换成窄的木瓦、筒瓦，一间还是这么宽，瓦自己凑成整数片：墙和窗不用跟着挪 */
    bay = soft ? 0.54 : bayFor(cover.unit, 0.54),
    tile = soft ? cover.size : fitTile(cover, bay),
    wood = woodInk(str(v, "wood")),
    roof: RunRoof = {
      half,
      tall,
      over: OVER + (straw ? 0.04 : 0),
      front: 0.13,
      pitch: rad(v, "pitch"),
      flare: straw ? 0.08 : 0.16,
      straw,
      thick: cover.thick,
      size: tile,
      colour: cover.colour,
      wood,
      messy: cover.messy,
      cover: cover.kind === "tile" || straw ? undefined : { ...cover, size: tile },
    },
    fit = fitOf(v, skin),
    pane = fit.pane ?? (["square", "arch", "arch", "square", "round", "arch"] as const)[look],
    shutters = on(v, "shutter") && pane !== "round" && look % 2 === 1;
  const low: House = {
    roof,
    half,
    tall,
    foot: plinthed(skin) ? Math.min(0.2, tall * 0.4) : 0,
    style,
    skin,
    fit,
    bay,
    wood,
    wall: str(v, "wall"),
    stone: stoneInk(str(v, "stone")),
    board: woodInk(str(v, "boards")),
    pane,
    shutters,
    leaf: doorInk(str(v, "wood")),
    key: [
      ["timber", "stone", "timber", "board", "timber", "stone"][look],
      half,
      tall,
      look === 4,
      roof.pitch.toFixed(3),
      tile,
      pane,
      shutters,
      ...["wood", "wall", "stone"].map((k) => str(v, k)),
      /* 石头磨损的花纹跟着键名的头两段走（assets/rocky.ts）：料写在竖线后面，换料时花纹不变 */
    ]
      .join()
      .concat("|", [style, cover.kind, ...coat(v)].join()),
  };
  if (str(v, "floors") !== "2") return low;
  /* 二层比一层宽一圈。底下是石墙的，上面换成灰泥木架，轻一点 */
  const wider = half + JUT,
    floor = tall + 0.06,
    high = floor + Math.max(0.46, tall * 0.8);
  const light = HEAVY.includes(style) ? "timber" : style,
    over = light === style ? skin : wallOf(v, SKIN, light);
  low.upper = {
    ...low,
    style: light,
    skin: over,
    fit: fitOf(v, over),
    half: wider,
    foot: floor,
    tall: high,
    jut: JUT,
    roof: { ...roof, half: wider, tall: high, front: roof.front + JUT },
    key: `${low.key}|二层`,
  };
  /* 底下这层的山墙是方的，和一层的房子不是同一件 */
  low.key += "|底层";
  return low;
};

/** 一间间怎么排：最上面那一层说了算 */
const trackIn = (h: House): TrackShape => {
  const { half, roof } = h.upper ?? h;
  return { bay: h.bay, least: 3, half, eave: half + roof.over, tight: half + roof.over + 0.28, span: SPAN };
};

/* ---------- 墙 ---------- */
/** 一片贴着墙走的面：从 y0 到 y1，横着分 nu 格。top 可以是斜的 */
const face = (
  into: Solid,
  wrap: Wrap,
  o: {
    x0: number;
    x1: number;
    y0: number;
    top(x: number): number;
    nu: number;
    ys: number[];
    stuff: Stuff;
    ink(p: T.Vector3): T.Color;
    open(y: number): number;
  },
) => {
  const ids = Array.from({ length: o.nu + 1 }, (_, i) => {
    const x = o.x0 + ((o.x1 - o.x0) * i) / o.nu;
    return [0, ...o.ys, 1].map((t) => {
      const y = o.y0 + (o.top(x) - o.y0) * t,
        f = wrap(x, y);
      return into.put(
        {
          p: [f.o.x, f.o.y, f.o.z],
          n: [f.N.x, f.N.y, f.N.z],
          ink: o.ink(f.o),
          skin: [x, y],
          open: o.open(y),
        },
        o.stuff,
        3,
      );
    });
  });
  for (let i = 0; i < o.nu; i++)
    for (let j = 0; j + 1 < ids[0].length; j++)
      into.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
};
/** 墙的底子：抹灰的、砌石头的、钉木板的 */
const base = (
  into: Solid,
  h: House,
  wrap: Wrap,
  o: {
    x0: number;
    x1: number;
    top(x: number): number;
    nu: number;
    gap?: XY;
    seed: number;
    detail: Detail;
    holes?: Hole[];
    /** 平的山墙：分成几格只是为了照着坡，不用弯 */ flat?: boolean;
    corner?: 0 | 1;
  },
) => {
  const { detail, x0, x1, top } = o,
    far = detail === 2,
    from = h.jut ? h.foot : 0,
    dim = wallShade(h.tall - from, h.jut ? 0.8 : undefined),
    shade = (y: number) => dim(y - from),
    paint = plasterInk(h.wall, h.tall),
    joint = far ? ink(h.stone.base).multiplyScalar(0.96) : mortar(h.stone),
    back = far ? ink(h.board.base) : ink(h.board.shade).multiplyScalar(0.7),
    stony = h.style === "block" || h.style === "rubble",
    /* 原来就有的三种照旧，别的问 clad */
    under =
      h.style === "timber"
        ? { stuff: "plaster" as const, ink: paint }
        : h.style === "block"
          ? { stuff: far ? ("stone" as const) : ("mortar" as const), ink: () => joint }
          : h.style === "board"
            ? { stuff: "wood" as const, ink: () => back }
            : backing(h.skin, h.tall, detail);
  /* 埋在地里的那一截是石头的 */
  const buried = !stony && !far;
  if (buried && !h.jut)
    face(into, wrap, {
      x0,
      x1,
      y0: -0.22,
      top: () => h.foot - 0.02,
      nu: o.nu,
      ys: [],
      stuff: "mortar",
      ink: () => mortar(h.stone),
      open: () => 0.7,
    });
  face(into, wrap, {
    x0,
    x1,
    y0: buried || h.jut ? h.foot - 0.03 : -0.22,
    top,
    nu: o.nu,
    ys: far ? [] : [0.4, 0.7],
    ...under,
    open: shade,
  });
  if (far && h.jut) return;
  if (far && h.foot)
    return face(into, (x, y) => lifted(wrap, 0.02)(x, y), {
      x0,
      x1,
      y0: -0.3,
      top: () => h.foot,
      nu: o.nu,
      ys: [],
      stuff: "stone",
      ink: () => ink(h.stone.base),
      open: () => 0.85,
    });
  if (far) return;
  /* 门洞两边分开砌 */
  const parts: XY[] = o.gap
    ? [
        [x0, o.gap[0]],
        [o.gap[1], x1],
      ]
    : [[x0, x1]];
  if (h.style === "board")
    boards(into, wrap, {
      x0,
      x1,
      y0: h.foot - 0.02,
      top,
      wide: h.skin.size,
      aged: h.skin.aged,
      colours: h.board,
      seed: o.seed + 3,
      detail,
      open: (_, y) => shade(y),
    });
  /* 别的料：砖、毛石、横木板、圆木，交给 clad 照着这面墙砌 */
  if (h.style !== "timber" && h.style !== "block" && h.style !== "board")
    drain(
      clad(into, h.skin, {
        wrap,
        x0,
        x1,
        y0: h.foot ? h.foot - 0.004 : -0.04,
        top,
        eave: Math.min(h.tall + 0.02, top(x0), top(x1)),
        holes: o.holes,
        seed: o.seed,
        detail,
        open: (_, y) => shade(y),
        curl: o.nu > 1 && !o.flat ? 0.12 : undefined,
        corner: o.corner,
      }),
    );
  else if (h.style === "timber" && h.skin.aged > 0.02)
    drain(
      peel(into, h.skin, {
        wrap,
        x0,
        x1,
        y0: h.foot + 0.03,
        top: () => h.tall,
        eave: h.tall,
        holes: o.holes,
        seed: o.seed,
        detail,
        open: (_, y) => shade(y),
      }),
    );
  parts.forEach(([a, b], k) => {
    if (b - a < 0.05 || h.jut || (stony && h.style !== "block")) return;
    const stone = h.style === "block",
      y1 = stone ? Math.min(top(a), top(b)) : h.foot;
    courses(into, {
      wrap,
      x0: a,
      x1: b,
      y0: -0.14,
      y1,
      size: stone ? h.skin.size : 0.145,
      joint: stone ? h.skin.joint : 1,
      colours: h.stone,
      seed: o.seed * 5 + k,
      detail,
      lift: stone ? 0.022 : 0.03,
      curl: 0.16,
      open: (_, y) => 0.6 + 0.4 * smooth(-0.05, 0.16, y),
    });
  });
};
const lifted =
  (wrap: Wrap, by: number): Wrap =>
  (x, y) => {
    const f = wrap(x, y);
    return { ...f, o: f.o.addScaledVector(f.N, by) };
  };
/** 贴着墙的一根木料，墙是弯的它就弯 */
const strip = (
  into: Solid,
  wrap: Wrap,
  a: XY,
  b: XY,
  o: {
    wide: number;
    fat?: number;
    tall?: number;
    wood: WoodInk;
    seed: number;
    bits?: number;
    detail: Detail;
  },
) => {
  const n = o.bits ?? 1;
  timber(
    into,
    Array.from({ length: n + 1 }, (_, i) => {
      const f = wrap(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
      return f.o.addScaledVector(f.N, 0.004);
    }),
    {
      wide: o.wide * (o.fat ?? 1),
      tall: o.tall ?? 0.042,
      up: wrap((a[0] + b[0]) / 2, 0).N,
      bevel: o.detail === 2 ? 0 : undefined,
      colours: o.wood,
      seed: o.seed,
      open: (p) => 0.72 + 0.28 * smooth(0, 0.2, p.y),
    },
  );
};
/** “木架粗细”拉到平常的几倍。只管露着木架的墙 */
const fatOf = (h: House) => (h.style === "timber" ? h.skin.beam / 0.056 : 1),
  stonyOf = (h: House) => h.style === "block" || h.style === "rubble",
  /** 自己有墙角、一块块接得上的料：不立木柱，也不压石墙脚上的木条 */
  whole = (h: House) => stonyOf(h) || h.style === "brick",
  glassAt = (h: House) => h.foot + (h.tall - h.foot) * (stonyOf(h) ? 0.58 : 0.54),
  /** 窗多宽。墙矮了、里圈窄了，窗也小一点 */
  paneOf = (h: House, long: number) =>
    Math.min(0.18, (h.tall - h.foot) * 0.32, long * 0.5) *
    (h.pane === "round" ? 1.12 : h.pane === "wide" ? 0.92 : h.pane === "gothic" ? 0.86 : 1),
  doorOf = (h: House) => doorSize(h.fit.door, 0.34, Math.min(0.56, h.tall - 0.08), 0.4),
  /** 门窗离墙多远，后面垫多厚。原来那三种照旧 */
  liftAt = (h: House) =>
    h.style === "block" || h.style === "rubble"
      ? 0.03
      : h.style === "board"
        ? 0.02
        : h.style === "timber" || h.style === "plaster"
          ? 0.008
          : h.fit.lift,
  deepOf = (h: House) =>
    h.style === "brick" || h.style === "lap" || h.style === "log" ? h.fit.lift : undefined;

/** 左手边的一间墙：底子、木架、门或者窗 */
const wallPiece = (h: House, bend: number, long: number, fill: Fill, kind: number): Piece => ({
  key: `long-wall|${fill}|${kind}|${bend}|${long.toFixed(3)}|${h.key}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      L = longAt({ bend, long }, h.half),
      wrap = wallWrap(bend, long, h.half),
      curve = Math.abs(bend) * NOTCH,
      nu = far ? (curve > 0.2 ? 2 : 1) : Math.max(1, Math.ceil(curve / (detail ? 0.16 : 0.1))),
      X = L / 2,
      { wide: dw, tall: dh } = doorOf(h),
      /* 石头门套宽，木门框窄：墙脚砌到它们底下为止 */
      jamb = dw / 2 + (h.fit.stone ? 0.05 : 0.03),
      gap: XY | undefined = fill === "door" ? [-jamb, jamb] : undefined,
      seed = kind * 13 + 7,
      stick = { wood: h.wood, fat: fatOf(h), detail, seed },
      top = h.tall,
      size = paneOf(h, L),
      hole =
        fill === "door"
          ? doorHole(0, { wide: dw, tall: dh }, h.fit.door, !!h.fit.stone)
          : fill === "window" || fill === "box"
            ? paneHole(0, glassAt(h), h.pane, size)
            : undefined;
    into.zone = "wall";
    base(into, h, wrap, {
      x0: -X,
      x1: X,
      top: () => top + 0.02,
      nu,
      gap,
      seed,
      detail,
      holes: hole && [hole],
    });
    /* 墙顶一根通长的梁，石墙脚上再压一根 */
    strip(into, wrap, [-X, top - 0.032], [X, top - 0.032], { ...stick, wide: 0.066, tall: 0.05, bits: nu });
    if (h.jut) {
      strip(into, wrap, [-X, h.foot - 0.01], [X, h.foot - 0.01], {
        ...stick,
        wide: 0.085,
        tall: 0.085,
        seed: seed + 1,
        bits: nu,
      });
      const under = h.half - h.jut / 2;
      timber(
        into,
        Array.from({ length: nu + 1 }, (_, i) => {
          const q = arcAt(bend, long, (i / nu - 0.5) * long, under);
          return vec(q.x, h.foot - 0.035, q.z);
        }),
        { wide: h.jut + 0.03, tall: 0.03, bevel: 0, colours: h.wood, seed: seed + 2, open: () => 0.6 },
      );
    } else if (!whole(h) && !far)
      for (const [a, b] of gap
        ? [
            [-X, gap[0]],
            [gap[1], X],
          ]
        : [[-X, X]])
        if (b - a > 0.03)
          strip(into, wrap, [a, h.foot + 0.014], [b, h.foot + 0.014], {
            ...stick,
            wide: 0.046,
            seed: seed + 1,
            bits: nu,
          });
    if (h.style === "timber" && (fill === "rise" || fill === "fall") && L > 0.3) {
      /* 没有窗的一间：一根斜撑 */
      const s = fill === "rise" ? 1 : -1,
        x = X - 0.055;
      strip(into, wrap, [-s * x, h.foot + 0.05], [s * x, top - 0.075], {
        ...stick,
        wide: 0.05,
        seed: seed + 3,
        bits: far ? 1 : nu,
      });
    }
    const lift = liftAt(h);
    if (fill === "door")
      door(into, {
        wrap: lifted(wrap, lift),
        kind: h.fit.door,
        wide: dw,
        tall: dh,
        wood: h.leaf,
        stone: h.fit.stone,
        deep: deepOf(h),
        frame: h.wood,
        seed: seed + 5,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
    if (fill !== "window" && fill !== "box") return l;
    const y = glassAt(h);
    windowAt(into, {
      wrap: lifted(wrap, lift),
      x: 0,
      y,
      kind: h.pane,
      size,
      wood: h.wood,
      glass: GLASS,
      look: h.fit.look,
      stone: h.fit.sill,
      deep: deepOf(h),
      shutter: h.shutters && L > size * 2.35 + 0.05 ? woodInk(["#98ac9d", "#8fa7b5"][kind % 2]) : undefined,
      seed,
      detail,
    });
    if (fill === "box") {
      const tall = paneSize(h.pane, size).h,
        f = wrap(0, y - tall / 2 - 0.045);
      planter(
        { solid: into, leafy: l.leafy },
        {
          at: [f.o.x, f.o.y, f.o.z + lift],
          yaw: 0,
          wide: Math.min(size * 1.5, L - 0.12),
          wood: h.wood,
          bloom: BLOOMS[kind % BLOOMS.length],
          seed: kind * 9 + 2,
          detail,
        },
      );
    }
    return l;
  },
});
/** 两间之间的柱子，盖住接缝。石墙是一摞长短交错的方石 */
const postPiece = (h: House): Piece => ({
  key: `long-post|${h.key}`,
  zone: "wall",
  make(detail) {
    const l = lump(),
      top = h.tall - 0.01;
    for (const side of [1, -1]) {
      const z = side * (h.half + 0.004);
      if (h.jut && detail < 2)
        corbel(l.solid, [0, h.foot - 0.045, side * (h.half - h.jut)], side > 0 ? 0 : Math.PI, {
          out: h.jut * 0.98,
          drop: 0.13,
          wide: 0.062,
          wood: h.wood,
          seed: 40 + side,
          detail,
        });
      if (whole(h)) {
        const rows = detail === 2 ? 1 : Math.max(2, Math.round((top + 0.14) / 0.165)),
          k = (top + 0.14 - 0.05) / rows;
        for (let i = 0; i < rows; i++)
          block(
            l.solid,
            place([0, -0.14 + k * (i + 0.5), z], 0),
            [detail === 2 ? 0.13 : (i + (side > 0 ? 0 : 1)) % 2 ? 0.17 : 0.115, k - 0.006, 0.085],
            h.stone,
            i * 7 + side + 30,
            {
              detail: detail === 0 ? 1 : detail,
              bevel: 0.009,
              open: () => 0.7 + 0.3 * smooth(0, 0.2, k * i),
            },
          );
      } else
        timber(l.solid, [vec(0, h.foot - 0.02, z), vec(0, top, z)], {
          wide: 0.074 * fatOf(h),
          /* 圆木、横板凸出来，柱子要厚一点才盖得住接头 */
          tall: 0.064 + Math.max(0, liftAt(h) - 0.02) * 2,
          bevel: detail === 2 ? 0 : undefined,
          colours: h.wood,
          seed: 20 + side,
          open: (p) => 0.7 + 0.3 * smooth(0, 0.2, p.y),
        });
    }
    return l;
  },
});

/* ---------- 山墙 ---------- */
/** 一头的山墙，连着伸出来的那截屋顶。山墙朝 +z，一层的在 z=0，二层的往外挑 */
const gablePiece = (h: House, kind: number): Piece => ({
  key: `long-gable|${kind}|${h.key}|${h.roof.colour}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      { half: W, tall: H, foot } = h,
      p = profile(h.roof),
      top = p.under(0),
      /* 上面还有一层：只砌到楼板，没有屋顶 */
      plain = !!h.upper,
      out = h.jut ?? 0,
      wrap = flat([0, 0, out], 0),
      seed = kind * 17 + 3,
      stick = { wood: h.wood, fat: fatOf(h), detail, seed },
      under = (x: number) => p.under(Math.abs(x)),
      lift = liftAt(h),
      reach = (y: number) => {
        let x = W;
        while (x > 0.02 && under(x) < y) x -= 0.01;
        return x;
      };
    into.zone = "roof";
    if (!plain) roofEnd(l, h.roof, detail);
    into.zone = "wall";
    const low = kind % 4 < 2,
      solidly = h.style !== "timber",
      /** 一块块的料一直砌到山尖，上面不再钉木架 */ filled =
        h.style !== "timber" && h.style !== "block" && h.style !== "board" && h.style !== "plaster",
      holes = low
        ? [paneHole(0, glassAt(h), h.pane, paneOf(h, 0.6))]
        : solidly
          ? [paneHole(0, glassAt(h), "round", 0.17)]
          : [];
    if (out) {
      /* 挑出来的那一截，两侧和底下 */
      for (const s of [-1, 1])
        base(into, h, flat([s * W, 0, out / 2], (s * Math.PI) / 2), {
          x0: -out / 2 - 0.01,
          x1: out / 2 + 0.01,
          top: () => H,
          nu: 1,
          seed,
          detail: 2,
        });
      /* 侧面的楼板梁接着往前走到墙角 */
      for (const s of [-1, 1])
        timber(into, [vec(s * (W + 0.004), foot - 0.01, -0.02), vec(s * (W + 0.004), foot - 0.01, out)], {
          wide: 0.085,
          tall: 0.085,
          bevel: far ? 0 : undefined,
          colours: h.wood,
          seed: seed + 3 + s,
        });
      timber(into, [vec(-W, foot - 0.035, out / 2), vec(W, foot - 0.035, out / 2)], {
        wide: out + 0.03,
        tall: 0.03,
        bevel: 0,
        colours: h.wood,
        seed,
        open: () => 0.6,
      });
      strip(into, wrap, [-W - 0.04, foot - 0.01], [W + 0.04, foot - 0.01], {
        ...stick,
        wide: 0.085,
        tall: 0.085,
        seed: seed + 1,
      });
      if (!far)
        for (const x of [-W + 0.12, 0, W - 0.12])
          corbel(into, [x, foot - 0.045, 0], 0, {
            out: out * 0.98,
            drop: 0.13,
            wide: 0.062,
            wood: h.wood,
            seed: seed + Math.round(x * 9),
            detail,
          });
    }
    /* 石头只砌到檐口，上面的三角是灰泥或者木板 */
    if (h.style === "block") {
      base(into, h, wrap, { x0: -W, x1: W, top: () => H, nu: 1, seed, detail });
      if (!plain)
        base(into, { ...h, style: "timber", foot: H }, lifted(wrap, -0.004), {
          x0: -W,
          x1: W,
          top: under,
          nu: far ? 2 : 6,
          seed,
          detail: 2,
        });
    } else
      base(into, h, wrap, {
        x0: -W,
        x1: W,
        top: plain ? () => H : under,
        nu: plain ? 1 : far ? 2 : 6,
        seed,
        detail,
        holes,
        flat: true,
        corner: h.style === "log" ? 0 : undefined,
      });
    /* 墙角 */
    for (const s of [-1, 1])
      if (whole(h)) {
        const rows = far ? 1 : Math.max(2, Math.round((H + 0.14) / 0.165)),
          k = (H + 0.14 - 0.04) / rows;
        for (let i = 0; i < rows; i++) {
          const a = (i + (s > 0 ? 0 : 1)) % 2 ? 0.19 : 0.125,
            b = a > 0.15 ? 0.125 : 0.19;
          block(
            into,
            place([s * (W + 0.028 - a / 2), -0.14 + k * (i + 0.5), 0.028 - b / 2]),
            [a, k - 0.006, b],
            h.stone,
            i * 5 + s + 60,
            {
              detail: detail === 0 ? 1 : detail,
              bevel: 0.009,
              open: () => 0.7 + 0.3 * smooth(0, 0.2, k * i),
            },
          );
        }
      } else
        timber(
          into,
          [vec(s * (W - 0.018), foot - 0.02, out - 0.016), vec(s * (W - 0.018), H + 0.01, out - 0.016)],
          {
            wide: 0.088,
            tall: 0.088,
            bevel: far ? 0 : undefined,
            colours: h.wood,
            seed: seed + s + 20,
            open: (q) => 0.7 + 0.3 * smooth(0, 0.2, q.y),
          },
        );
    /* 木架：腰上一根大梁，中间一根立柱，有的再斜着两根 */
    const attic = !plain && kind % 2 === 1 && top - H > 0.34,
      collar = H + (top - H) * (attic ? 0.62 : 0.5);
    if (!filled) strip(into, wrap, [-W, H], [W, H], { ...stick, wide: 0.075, tall: 0.05 });
    if (!plain && !filled && (h.style !== "board" || !far)) {
      const x = reach(collar) - 0.02;
      strip(into, wrap, [-x, collar], [x, collar], { ...stick, wide: 0.055, seed: seed + 2 });
      if (attic)
        for (const s of [-1, 1])
          strip(into, wrap, [s * 0.125, H], [s * 0.125, collar], {
            ...stick,
            wide: 0.046,
            seed: seed + 3 + s,
          });
      else {
        strip(into, wrap, [0, H], [0, top - 0.03], { ...stick, wide: 0.06, seed: seed + 5 });
        if (!far)
          for (const s of [-1, 1])
            strip(into, wrap, [s * (W - 0.17), H + 0.03], [s * 0.045, collar - 0.015], {
              ...stick,
              wide: 0.046,
              seed: seed + 7 + s,
            });
      }
    }
    if (!whole(h) && !far && !out)
      strip(into, wrap, [-W, foot + 0.014], [W, foot + 0.014], { ...stick, wide: 0.046, seed: seed + 9 });
    /* 下半截：一扇窗，或者中间一根柱、两边斜撑 */
    const pane = {
      wood: h.wood,
      glass: GLASS,
      look: h.fit.look,
      stone: h.fit.sill,
      deep: deepOf(h),
      seed,
      detail,
    };
    if (low) {
      windowAt(into, {
        ...pane,
        wrap: lifted(wrap, lift),
        x: 0,
        y: glassAt(h),
        kind: h.pane,
        size: paneOf(h, 0.6),
      });
      if (h.style === "timber" && !far)
        for (const s of [-1, 1])
          strip(into, wrap, [s * 0.2, foot], [s * 0.2, H], { ...stick, wide: 0.055, seed: seed + 11 + s });
    } else if (h.style === "timber") {
      strip(into, wrap, [0, foot], [0, H], { ...stick, wide: 0.06, seed: seed + 13 });
      for (const s of far ? [] : [-1, 1])
        strip(into, wrap, [s * (W - 0.07), foot + 0.05], [s * 0.05, H - 0.06], {
          ...stick,
          wide: 0.05,
          seed: seed + 15 + s,
        });
    } else
      windowAt(into, { ...pane, wrap: lifted(wrap, lift), x: 0, y: glassAt(h), kind: "round", size: 0.17 });
    if (attic && !filled)
      windowAt(into, {
        ...pane,
        stone: undefined,
        deep: undefined,
        wrap: lifted(wrap, 0.008),
        x: 0,
        y: H + (collar - H) * 0.52,
        kind: "round",
        size: Math.min(0.15, (collar - H) * 0.62),
      });
    return l;
  },
});
const stackPiece = (h: House): Piece => ({
  key: `long-stack|${h.key}`,
  zone: "roof",
  make(detail) {
    const l = lump(),
      x = h.half * 0.46;
    chimney(l.solid, {
      x: 0,
      z: x,
      from: profile(h.roof).under(x + 0.1) - 0.04,
      to: ridgeOf(h.roof) + 0.24,
      wide: 0.17,
      colours: h.stone,
      seed: 5,
      detail,
    });
    return l;
  },
});

/** 屋顶上开的小窗：正面一堵小墙，自己戴着一顶小瓦帽，后面没进大坡里。长在左手边的坡上 */
const DORMER = 0.31;
const dormerOf = (h: House) => {
  const p = profile(h.roof),
    z = h.half,
    low = p.y(z),
    pitch = 0.62,
    eave = low + 0.24,
    top = eave + (DORMER / 2) * Math.tan(pitch);
  /* 小屋脊往后平着走，走到大坡上为止 */
  let back = z;
  while (back > 0 && p.y(back) < top + 0.05) back -= 0.01;
  return {
    z,
    low,
    eave,
    top,
    pitch,
    back,
    fits: back > 0.02,
    /** 往上走，小屋顶和大坡的交线越收越窄 */
    gap: (z: number) => Math.min(DORMER / 2, (top - p.y(z)) / Math.tan(pitch) - 0.02),
  };
};
const dormerPiece = (h: House): Piece => ({
  key: `long-dormer|${h.key}|${h.roof.colour}`,
  zone: "roof",
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      p = profile(h.roof),
      { z, low, eave, top, pitch, back } = dormerOf(h),
      W = DORMER / 2,
      boardy = h.style === "board" || h.style === "log",
      paint = boardy
        ? ink(h.style === "log" ? h.skin.colour : h.board.base)
        : ink(h.style === "lap" ? h.skin.colour : h.wall),
      side = paint.clone().multiplyScalar(0.94),
      stuff = boardy ? ("wood" as const) : ("plaster" as const),
      stick = { colours: h.wood, bevel: far ? 0 : undefined },
      roof = {
        half: W,
        eave: eave + 0.022,
        front: z + 0.075,
        back: back - 0.03,
        over: 0.055,
        pitch,
        flare: 0.12,
        sag: 0,
      },
      form = h.roof.cover?.form,
      size = form === "shake" ? 0.1 : form === "pan" ? 0.085 : 0.15,
      tile = { size, colour: h.roof.colour, form, cool: h.roof.cover?.cool },
      cap = { ...tile, size: form ? size * 0.9 : 0.12 },
      poly = (list: T.Vector3[], n: T.Vector3, c: T.Color) => {
        const ids = list.map((q) =>
          into.put({ p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c, skin: [q.x + q.z, q.y] }, stuff, 5),
        );
        for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
      };
    /* 正面，和两边的三角 */
    poly(
      [vec(-W, low - 0.06, z), vec(W, low - 0.06, z), vec(W, eave, z), vec(0, top, z), vec(-W, eave, z)],
      vec(0, 0, 1),
      paint,
    );
    let end = z;
    while (end > 0 && p.y(end) < eave + 0.03) end -= 0.01;
    for (const s of [-1, 1]) {
      const list = [
        vec(s * W, low - 0.06, z),
        vec(s * W, p.y(end) - 0.06, end),
        vec(s * W, eave + 0.01, end),
        vec(s * W, eave + 0.01, z),
      ];
      poly(s > 0 ? list : list.reverse(), vec(s, 0, 0), side);
      timber(into, [vec(s * (W - 0.012), low - 0.03, z), vec(s * (W - 0.012), eave + 0.01, z)], {
        ...stick,
        wide: 0.044,
        tall: 0.05,
        seed: 4 + s,
      });
    }
    timber(into, [vec(-W - 0.02, low + 0.065, z + 0.004), vec(W + 0.02, low + 0.065, z + 0.004)], {
      ...stick,
      wide: 0.05,
      tall: 0.036,
      seed: 7,
    });
    windowAt(into, {
      wrap: flat([0, 0, z + 0.004], 0),
      x: 0,
      y: (low + eave) / 2 + 0.04,
      kind: "square",
      size: 0.13,
      wood: h.wood,
      glass: GLASS,
      look: h.fit.look,
      seed: 3,
      detail,
    });
    for (const s of [1, -1] as const) {
      const skin = gable(roof, s);
      deck(into, skin, {
        detail,
        thick: 0.022,
        wood: h.wood,
        nu: 1,
        nt: far ? 1 : 2,
        ...tile,
      });
      bakeTiles(into, tileOver(skin, { size, seed: 3 + s, base: 0, form }), tile, pitch, far ? 2 : 1);
    }
    bakeTiles(
      into,
      capOver([vec(0, gable(roof, 1).y(0), roof.front), vec(0, gable(roof, 1).y(0), roof.back)], {
        size: cap.size,
        seed: 4,
        base: 0,
        pitch,
        form,
      }),
      cap,
      pitch,
      far ? 2 : 1,
    );
    return l;
  },
});

/** 贴着墙长出来的小圆塔：从地上一直高过屋檐，戴一顶尖帽。原点在塔心，+z 朝外 */
const TURRET = 0.265;
const turretTop = (h: House) => (h.upper ?? h).tall + 0.44;
const turretPiece = (h: House): Piece => ({
  key: `long-turret|${h.key}|${h.upper ? 2 : 1}|${h.roof.colour}|${Object.values(h.roof.cover ?? {}).join()}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      R = TURRET,
      T = turretTop(h),
      under = (h.upper ?? h).tall,
      foot = Math.max(0.2, h.foot),
      stone = h.style === "block",
      /* 圆塔细：圆木弯不过来，换成竖板；毛石照方石砌 */
      style: WallKind = h.style === "log" ? "board" : h.style,
      skin2: Wall = {
        ...h.skin,
        kind: style,
        size: h.style === "log" ? 0.1 : Math.min(h.skin.size, R * 0.6),
      },
      known = style === "timber" || style === "block" || style === "board",
      planks = h.style === "log" ? woodInk(h.skin.colour) : h.board,
      radius = (y: number) => R + 0.022 * Math.exp(-Math.max(0, y) / 0.12),
      around = far ? 12 : detail ? 18 : 28,
      wrap = drum(radius, 0, R),
      shade = wallShade(T),
      paint = plasterInk(h.wall, T),
      core = far ? ink(h.stone.base).multiplyScalar(0.96) : mortar(h.stone),
      plank = far ? ink(planks.base) : ink(planks.shade).multiplyScalar(0.7),
      /* 朝着屋里的那半圈看不见，屋檐以下就不砌了 */
      seen = 2.05 * R,
      whole = Math.PI * R;
    loft(
      into,
      [-0.2, 0, 0.12, T * 0.5, T + 0.05].map((y) => hoop(radius(y), y, around)),
      {
        ...(known
          ? {
              stuff: stone
                ? ("stone" as const)
                : style === "board"
                  ? ("wood" as const)
                  : ("plaster" as const),
              ink: stone ? () => core : style === "board" ? () => plank : paint,
            }
          : backing(skin2, T, detail)),
        open: (p) => shade(p.y),
      },
    );
    const rocky = stone || style === "rubble";
    if (far && !rocky)
      loft(
        into,
        [-0.1, foot].map((y) => hoop(radius(y) + 0.02, y, around)),
        { stuff: "stone", ink: () => ink(h.stone.base) },
      );
    if (!far)
      for (const [x, y0, y1] of stone
        ? [
            [seen, -0.12, under],
            [whole, under, T + 0.02],
          ]
        : style === "rubble"
          ? []
          : [[seen, -0.12, foot]])
        courses(into, {
          wrap,
          x0: -x,
          x1: x,
          y0,
          y1,
          size: 0.15,
          colours: h.stone,
          seed: 7 + Math.round(y0 * 9),
          detail,
          lift: 0.024,
          curl: 0.2,
          open: (_, y) => shade(y),
        });
    if (!known && style !== "plaster" && !far)
      for (const [x, y0, y1, k] of [
        [seen, rocky ? -0.04 : foot - 0.004, under, 0],
        [whole, under, T + 0.02, 1],
      ])
        drain(
          clad(into, skin2, {
            wrap,
            x0: -x,
            x1: x,
            y0,
            top: () => y1,
            eave: y1,
            seed: 7 + k,
            detail: 1,
            open: (_, y) => shade(y),
            curl: 0.12,
          }),
        );
    if (style === "board" && !far)
      boards(into, wrap, {
        x0: -whole,
        x1: whole,
        y0: foot - 0.02,
        top: () => T + 0.03,
        wide: 0.15,
        colours: planks,
        seed: 5,
        detail,
        open: (_, y) => shade(y),
      });
    /* 箍在外面的几圈梁，和窗与窗之间的立柱 */
    const lift = stone || !known ? 0.026 : 0.014,
      out =
        stone || style === "rubble"
          ? 0.03
          : style === "board"
            ? 0.02
            : known || style === "plaster"
              ? 0.006
              : 0.024,
      belt = (y: number, wide: number, tall: number, seed: number) => {
        for (let k = 0; k < 3; k++)
          timber(
            into,
            Array.from({ length: (far ? 3 : 7) + 1 }, (_, i) => {
              const a = ((k + i / (far ? 3 : 7)) / 3) * Math.PI * 2 + Math.PI / 3;
              return vec(Math.sin(a) * (radius(y) + lift), y, Math.cos(a) * (radius(y) + lift));
            }),
            { wide, tall, bevel: far ? 0 : undefined, colours: h.wood, seed: seed + k },
          );
      };
    belt(T - 0.015, 0.05, 0.07, 11);
    belt(under + 0.02, 0.045, 0.06, 21);
    if (h.style === "timber" && !far)
      for (const [a, y0] of [
        [0.52, foot],
        [-0.52, foot],
        [1.6, foot],
        [-1.6, foot],
        [2.5, under],
        [-2.5, under],
      ]) {
        const at = (y: number) =>
          vec(Math.sin(a) * (radius(y) + 0.006), y, Math.cos(a) * (radius(y) + 0.006));
        timber(into, [at(y0 - 0.01), at(T - 0.03)], {
          wide: 0.046,
          tall: 0.04,
          up: vec(Math.sin(a), 0, Math.cos(a)),
          colours: h.wood,
          seed: 31 + Math.round(a * 9),
        });
      }
    const pane = {
      wood: h.wood,
      glass: GLASS,
      look: h.fit.look,
      stone: h.fit.sill,
      deep: known || style === "plaster" || rocky ? undefined : out,
      x: 0,
      detail,
    };
    for (const a of [0, 1.06, -1.06])
      windowAt(into, {
        ...pane,
        wrap: drum((y) => radius(y) + out, a),
        y: T - 0.235,
        kind: h.fit.pane ?? "arch",
        size: (h.fit.pane ?? "arch") === "wide" ? 0.11 : 0.13,
        seed: 50 + Math.round(a * 9),
      });
    windowAt(into, {
      ...pane,
      wrap: drum((y) => radius(y) + out, 0),
      y: h.upper ? h.tall * 0.62 : Math.max(foot + 0.13, h.tall * 0.62),
      kind: "round",
      size: 0.15,
      seed: 61,
    });
    /* 尖帽 */
    const wide = R + 0.11,
      size = 0.17,
      skin = dome({ eave: T + 0.025, wide, deep: wide, square: 2, rise: wide * 1.42, round: -0.1 });
    const { cover } = h.roof,
      hat = cover && {
        ...cover,
        size: cover.form === "shake" || cover.form === "pan" ? 0.1 : size,
        thick: 0.07,
      };
    into.zone = "roof";
    if (hat) {
      const top = domed(hat, {
        skin,
        seed: 9,
        base: 0,
        board: 0.026,
        wood: h.wood,
        nu: [20, 14, 12],
        nt: [3, 3, 3],
      });
      drain(top.body(l, far ? 2 : 1));
      bakeTiles(into, top.puts, hat, 0.6, far ? 2 : 1);
    } else
      deck(into, skin, {
        detail,
        thick: 0.026,
        wood: h.wood,
        colour: h.roof.straw ? "#8a6b4c" : h.roof.colour,
        nu: far ? 12 : detail ? 14 : 20,
        nt: 3,
        size,
      });
    if (h.roof.straw) {
      const layer = {
        ragged: 0.008,
        tooth: 0.004,
        colour: h.roof.colour,
        locks: far ? 12 : detail ? 20 : 34,
        rows: far ? 2 : 5,
        detail,
      };
      thatch(into, { ...layer, skin, from: 0, to: 0.99, thick: 0.075, thin: 0.6, seed: 5, under: true });
    } else if (!hat)
      bakeTiles(
        into,
        tileOver(skin, { size, seed: 9, base: 0 }),
        { size, colour: h.roof.colour },
        0.6,
        far ? 2 : 1,
      );
    if (!far)
      for (let k = 0; k < 7; k++) {
        const a = ((k + 0.5) / 7) * Math.PI * 2;
        bracket(into, [Math.sin(a) * R, T - 0.04, Math.cos(a) * R], a, [0.045, 0.06, 0.095], h.wood, 70 + k);
      }
    const tip = skin.at(0, 0.999).y + (h.roof.straw ? 0.03 : -0.01);
    finial(into, [0, hat ? spireAt(hat, tip) : tip, 0], 0.052, "drop", h.wood, detail);
    return l;
  },
});

/** 门口一块踏脚石 */
const stepPiece = (h: House): Piece => ({
  key: `long-step|${h.stone.base}`,
  make(detail) {
    const l = lump();
    if (detail < 2)
      block(l.solid, place([0, -0.03, 0.105]), [0.43, 0.15, 0.2], h.stone, 200, { detail, chop: 0.03 });
    return l;
  },
});

/** 长屋：画一条线，沿着它一间一间盖过去。画弯了，墙和瓦跟着弯；画成一圈，就围成一个院子 */
export const longHouse: Asset = {
  id: "long-house",
  name: "长屋",
  staging: { as: ["hero"], mood: ["village", "farm", "town", "winter"], wide: 1.6 },
  group: "build",
  place: "line",
  span: SPAN,
  knobs: [
    /* 再宽一点，弯道里圈的那一间就放不下门了 */ roams(
      metres("wide", "多宽", 0.76, 1.5, 0.98, 0.02),
      [0.84, 1.03],
    ),
    roams(metres("tall", "墙多高", 0.52, 1.2, 0.7, 0.02), [0.62, 0.92]),
    roams(steep(43, 25, 58), [34, 55]),
    {
      t: "sel",
      key: "floors",
      name: "几层",
      at: "1",
      options: [
        ["1", "一层"],
        ["2", "两层"],
      ],
      roam: ["1", "1", "1", "2"],
    },
    /* 一间才半米宽，一扇窗、一根斜撑就满了，没有疏密可调 */
    ...wallKnobs(SKIN).filter((k) => k.key !== "frames"),
    ...coverKnobs(COVER),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.85 },
    { t: "tog", key: "turret", name: "小塔楼", at: true, roam: 0.6 },
    { t: "tog", key: "dormer", name: "屋顶小窗", at: true, roam: 0.7 },
    {
      t: "num",
      key: "windows",
      name: "窗有多密",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.7,
      d: 2,
      roam: [0.45, 0.8],
    },
    ...fitKnobs(FIT),
    { t: "tog", key: "box", name: "窗台花箱", at: true, roam: 0.5 },
    { t: "tog", key: "shutter", name: "窗板", at: true, roam: 0.6 },
    colour("wall", "墙", PLASTER),
    colour("stone", "石头", STONE),
    colour("wood", "木架", "#a5745a"),
  ],
  /* 零件跟着弯度走，用到哪几种弯度画的时候才知道，所以都放在 own 里 */
  sown: wallFoot,
  pieces: () => [],
  aim: (site, v, world) => aimOf(site, world, trackIn(houseOf(v, site.seed))),
  lay(site, v, world) {
    const h = houseOf(v, site.seed),
      /* 最上面那一层：屋顶、烟囱、小窗都长在它上面 */
      u = h.upper ?? h,
      t = trackOf(site, world, trackIn(h)),
      { s, bays } = t,
      job = crew(t, world),
      { use, laid } = job,
      { puts, feet, blocks, lamps, vents } = laid,
      { wide: dw } = doorOf(h),
      dense = num(v, "windows"),
      tiles = job.own.length;
    job.own.push(...roofPieces(u.roof));
    const roof = tiler(u.roof, t, world, site.seed, tiles),
      /** 前一间两边是不是都没窗：左手边、右手边 */
      bare = [false, false],
      bareUp = [false, false],
      /* 墙都按左手边造，右手边的转半圈 */
      plain = new T.Matrix4(),
      half = new T.Matrix4().makeRotationY(Math.PI);
    /* 有的房子直着也长一座塔，有的只在急弯处长 */
    const keen = bayLuck(site.seed, 0, 87)() < 0.65,
      /** 哪一边是正面：点着放的朝着 yaw，画出来的朝着镜头（+z）那边 */
      frontOf = (b: { way: number }) => (t.dot || Math.cos(b.way) >= 0 ? 1 : -1),
      /** 平常哪几间是门：第二间，再往后每六间一扇 */
      usual = (i: number) =>
        i === 1 || (i > 5 && i % 6 === 1 + Math.floor(bayLuck(site.seed, Math.floor(i / 6), 77)() * 3)),
      /* 里圈太窄、放不下一扇门的，换到旁边一间 */
      gates = (site.gates ?? []).flatMap(([i, side]) => {
        const k = [i, i - 1, i + 1].find((k) => bays[k] && longAt(bays[k], side * h.half) > dw + 0.12);
        return k === undefined ? [] : [[k, side]];
      }),
      /* 开在正面的，把最近的那扇门挪过来，不多开；从背后来的另开一扇 */
      moved = new Set(
        gates
          .filter(([i, side]) => side === frontOf(bays[i]))
          .map(([i]) =>
            bays.reduce((best, _, k) => (usual(k) && Math.abs(k - i) < Math.abs(best - i) ? k : best), i + 5),
          ),
      );
    let tower = -2;
    bays.forEach((b, i) => {
      const { put, spot, station, tuft } = job.on(b),
        end = !t.ring && i === bays.length - 1,
        start = !t.ring && i === 0;
      put(use(roofBay(u.roof, b.bend, b.long, Math.floor(bayLuck(site.seed, i)() * 3))), undefined);
      const front = frontOf(b),
        room = (side: number) => longAt(b, side * h.half),
        gate = usual(i),
        /* 路通到了这一间，门就开在路来的那一侧 */
        asked = gates.filter((g) => g[0] === i).map((g) => g[1]),
        entries = asked.length
          ? asked
          : !gate || moved.has(i)
            ? []
            : [front, -front].filter((side) => room(side) > dw + 0.12).slice(0, 1),
        /* 塔楼：弯得急的地方长在外圈，直的地方隔五六间在正面来一座。只看前面，画下去不会挪 */
        sharp = Math.abs(b.bend) >= 7,
        flank = sharp ? (b.bend > 0 ? -1 : 1) : front,
        brow = spot(0, 0, flank * (u.half + TURRET + 0.06)),
        towered =
          on(v, "turret") &&
          i >= 3 &&
          !end &&
          !gate &&
          !asked.length &&
          (sharp || keen) &&
          i - tower >= (sharp ? 5 : 6 + Math.floor(bayLuck(site.seed, i, 88)() * 1.6)) &&
          world.inside(brow.x, brow.z);
      if (towered) tower = i;
      for (const side of [1, -1]) {
        const r = bayLuck(site.seed, i, side + 20),
          bend = b.bend * side,
          L = room(side),
          /* 不让两间挨着都没窗，一长条白墙太秃。只看前一间，后面怎么画都不变 */
          open = r() < dense || (dense > 0.3 && bare[side > 0 ? 0 : 1]),
          glazed = open && L > 0.27,
          hidden = towered && side === flank,
          fill: Fill = entries.includes(side)
            ? "door"
            : hidden
              ? "rise"
              : glazed
                ? on(v, "box") && r() < 0.42 && L > 0.32
                  ? "box"
                  : "window"
                : (i + (side > 0 ? 0 : 1)) % 2
                  ? "rise"
                  : "fall",
          turned = side > 0 ? plain : half,
          q = arcAt(b.bend, b.long, 0, side * h.half),
          face = -b.way + (side > 0 ? 0 : Math.PI);
        bare[side > 0 ? 0 : 1] = !open && !entries.includes(side) && !hidden;
        put(use(wallPiece(h, bend, b.long, fill, Math.floor(r() * (fill === "box" ? 5 : 3)))), turned);
        if (fill === "window" || fill === "box") {
          const p = spot(q.x, glassAt(h), side * (h.half + 0.06));
          lamps.push({ ...lampAt(p.x, p.y, p.z), face, r: 0.5 * s });
        }
        if (fill === "door") {
          put(use(stepPiece(h)), turned.clone().multiply(place([0, 0, h.half])));
          for (const [far, rx, rz] of [
            [0.2, 0.72, 0.45],
            [0.4, 0.5, 0.42],
          ]) {
            const p = spot(0.02, 0, side * (h.half + far)),
              k = dw * s;
            feet.push({
              x: p.x,
              z: p.z,
              rx: rx * k,
              rz: rz * k,
              yaw: face,
              bare: 0.08 * s,
              lush: LOWER,
              dark: 0,
              door: far < 0.3,
            });
          }
        }
        if (h.upper) {
          /* 二层：窗比一层密，没有门 */
          const c = bayLuck(site.seed, i, side + 30),
            K = longAt(b, side * u.half),
            lit = !hidden && K > 0.27 && (c() < dense + 0.12 || (dense > 0.3 && bareUp[side > 0 ? 0 : 1])),
            what: Fill = lit
              ? on(v, "box") && c() < 0.35 && K > 0.32
                ? "box"
                : "window"
              : (i + (side > 0 ? 1 : 0)) % 2
                ? "rise"
                : "fall";
          bareUp[side > 0 ? 0 : 1] = !lit && !hidden;
          put(use(wallPiece(u, bend, b.long, what, Math.floor(c() * (what === "box" ? 5 : 3)))), turned, {
            late: 60,
          });
          if (lit) {
            const p = spot(q.x, glassAt(u), side * (u.half + 0.06));
            lamps.push({ ...lampAt(p.x, p.y, p.z), face, r: 0.5 * s });
          }
        }
        /* 墙脚哪里爱长小草：每一间自己掷。门边总有一丛 */
        const tufts = (fill === "door" ? 1 : 0) + (r() < 0.8 ? 1 : 0) + (r() < 0.35 ? 1 : 0);
        for (let k = 0; !hidden && k < tufts; k++) {
          const c = [r(), r(), r(), r()],
            tall = c[0] < 0.22 && fill !== "door",
            x = fill === "door" ? (k % 2 ? 1 : -1) * (dw / 2 + 0.13) : (c[1] - 0.5) * (L - 0.1),
            a = arcAt(bend, b.long, (x * b.long) / L, h.half + (tall ? 0.05 : 0.09)),
            p = vec(a.x, 0, a.z).applyMatrix4(turned);
          tuft(p.x, p.z);
        }
      }
      if (i || t.ring) {
        put(use(postPiece(h)), station(-1));
        if (h.upper) put(use(postPiece(u)), station(-1), { late: 60 });
      }
      if (towered) {
        const z = u.half - 0.02,
          turned = flank > 0 ? plain : half,
          c = spot(0, 0, flank * z),
          face = -b.way + (flank > 0 ? 0 : Math.PI),
          T = turretTop(h),
          eye = spot(0, T - 0.235, flank * (z + TURRET + 0.07)),
          low = spot(0, h.tall * 0.62, flank * (z + TURRET + 0.07)),
          r = bayLuck(site.seed, i, 90);
        put(use(turretPiece(h)), turned.clone().multiply(place([0, 0, z])), { late: 120, bud: undefined });
        feet.push({
          x: c.x,
          z: c.z,
          rx: (TURRET + 0.035) * s,
          rz: (TURRET + 0.035) * s,
          bare: BARE * s,
          lush: LOWER,
          dark: 0.5,
          hull: "round",
        });
        blocks.push({ t: "post", x: c.x, z: c.z, r: TURRET * s, top: T * s });
        for (const p of [eye, low]) lamps.push({ ...lampAt(p.x, p.y, p.z), face, r: 0.5 * s });
        for (const a of [-1.15, 0.35, 1.2])
          if (r() < 0.9) {
            const g = vec(Math.sin(a) * (TURRET + 0.07), 0, z + Math.cos(a) * (TURRET + 0.07)).applyMatrix4(
              turned,
            );
            tuft(g.x, g.z);
          }
      }
      for (const [is, k] of [
        [start, -1],
        [end, 1],
      ] as const) {
        if (!is) continue;
        const q = arcAt(b.bend, b.long, (k * b.long) / 2, 0),
          kind = Math.floor(bayLuck(site.seed, k > 0 ? 991 : 0, 5)() * 4),
          /* 山墙自己朝 +z，转过去朝着外头 */
          yaw = (k * Math.PI) / 2 - q.a;
        /* 尾巴那头的山墙叫 tail：再盖一间，它往前挪一间，不用拆了重砌 */
        const as = k > 0 ? "tail" : "head";
        put(use(gablePiece(h, kind)), station(k).multiply(place([0, 0, 0], (k * Math.PI) / 2)), { as });
        if (h.upper)
          put(use(gablePiece(u, (kind + 1) % 4)), station(k).multiply(place([0, 0, 0], (k * Math.PI) / 2)), {
            late: 60,
            as: as + "|2",
          });
        if (kind % 4 < 2 || h.style !== "timber") {
          const p = spot(q.x + Math.cos(q.a) * k * 0.06, glassAt(h), q.z + Math.sin(q.a) * k * 0.06);
          lamps.push({ ...lampAt(p.x, p.y, p.z), face: yaw - b.way, r: 0.5 * s });
        }
        /* 脚印补到墙角，角上各一丛高的叶子 */
        for (const side of [-1, 1]) {
          const c = arcAt(b.bend, b.long, k * (b.long / 2 - 0.17), side * (h.half - 0.17)),
            p = spot(c.x, 0, c.z);
          feet.push({ x: p.x, z: p.z, rx: 0.19 * s, rz: 0.19 * s, bare: BARE * s, lush: LOWER, dark: 0.5 });
          const r = bayLuck(site.seed, k > 0 ? 992 : 1, side + 3),
            e = arcAt(b.bend, b.long, k * (b.long / 2 + 0.035), side * (h.half + 0.035));
          if (r() < 0.95) tuft(e.x, e.z);
        }
      }
      if (i === 0 && on(v, "stack")) {
        const p = spot(0, ridgeOf(u.roof) + 0.24, -front * u.half * 0.46);
        put(use(stackPiece(u)), front < 0 ? plain : half, { late: 260, bud: undefined });
        /* 炊烟的高低从第一件脚下的地面算起 */
        vents.push({ x: p.x, y: p.up, z: p.z, r: 0.055 * s });
      }
      /* 屋顶小窗：开在正面的坡上，隔着一间来。底下的瓦让开 */
      const d = dormerOf(u),
        nook =
          !(towered && flank === front) &&
          on(v, "dormer") &&
          !h.roof.straw &&
          (!h.roof.cover || !!h.roof.cover.form) &&
          i >= 2 &&
          !end &&
          i % 2 === 0 &&
          d.fits &&
          bayLuck(site.seed, i, 60)() < 0.55 &&
          longAt(b, front * u.half) > DORMER + 0.06;
      if (nook) {
        const p = spot(0, (d.low + d.eave) / 2, front * (d.z + 0.07));
        put(use(dormerPiece(u)), front > 0 ? plain : half, { late: 300, bud: undefined });
        lamps.push({
          ...lampAt(p.x, p.y, p.z),
          face: -b.way + (front > 0 ? 0 : Math.PI),
          r: 0.4 * s,
          power: 0.8,
        });
      }
      const hole = nook ? { side: front as 1 | -1, far: d.z + 0.075, half: d.gap } : undefined;
      for (const q of roof(i, hole)) puts.push({ ...q, wet: "span" });
      const c = spot(0, 0, 0);
      feet.push({
        x: c.x,
        z: c.z,
        rx: b.long * 0.62 * s,
        rz: (h.half + 0.02) * s,
        yaw: -b.way,
        bare: BARE * s,
        lush: LOWER,
        dark: 0.5,
        hull: "box",
      });
      blocks.push({ t: "post", x: c.x, z: c.z, r: h.half * s, top: u.tall * s });
    });
    return { ...laid, own: job.own, coat: coatOf(longHouse.knobs, v), skirt: footed(laid.feet, job.posts) };
  },
};

export default seeded(longHouse);
