import * as T from "three";
import { blend, ink, lump, place, smooth, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import { num, on, str, type Asset, type Detail, type Piece, type Values } from "../../engine/things/types";
import { lantern } from "./bits";
import { coatOf, colour, count, LOWER, metres, rad, roams, seeded, steep, STONE } from "./common";
import { coverKnobs, coverOf, type CoverSpec } from "./cover";
import { footed, wallFoot } from "./hem";
import { slab, timber, turned, vec, type Wrap, type XY } from "./slab";
import { bayFor, fitTile, profile, roofBay, roofEnd, roofPieces, tiler, type RunRoof } from "./sweep-roof";
import { aimOf, bayLuck, crew, longAt, NOTCH, trackOf, wallWrap, type TrackShape } from "./sweep";
import { block, rockPaint, stoneInk, woodInk } from "./wall";

const SPAN = 0.5,
  /** 石拱两边的墩子，半宽 */ PIER = 0.072;
const COVER: CoverSpec = { at: "tile", size: 0.24, thick: 0.1 };
type Walk = {
  roof: RunRoof;
  half: number;
  tall: number;
  bay: number;
  /** 石柱石拱，还是木柱木梁 */ rock: boolean;
  /** 石拱从多高开始弯，也就是柱头的高度 */ spring: number;
  /** 拱多高 */ rise: number;
  wood: WoodInk;
  stone: StoneInk;
  key: string;
};
export const walkOf = (v: Values, seed: number): Walk => {
  const kind = str(v, "kind"),
    cover = coverOf(v, COVER),
    look = ((seed % 4) + 4) % 4,
    rock = kind === "mix" ? look === 1 || look === 3 : kind === "stone",
    straw = cover.kind === "straw",
    half = num(v, "wide") / 2,
    tall = num(v, "tall"),
    gap = num(v, "gap"),
    /* 一间正好放得下整数片陶瓦；别的瓦自己凑成整数片 */
    bay = cover.form ? bayFor(cover.unit, gap) : gap,
    tile = cover.form ? fitTile(cover, bay) : cover.size,
    wood = woodInk(str(v, "wood")),
    roof: RunRoof = {
      half,
      tall,
      over: 0.17,
      front: 0.15,
      pitch: rad(v, "pitch"),
      flare: straw ? 0.08 : 0.2,
      straw,
      thick: cover.thick,
      size: tile,
      colour: cover.colour,
      wood,
      messy: cover.messy,
      cover: cover.kind === "tile" || straw ? undefined : { ...cover, size: tile },
    };
  const rise = Math.min(bay / 2 - PIER, tall * 0.36);
  return {
    roof,
    half,
    tall,
    bay,
    rock,
    rise,
    spring: tall - 0.14 - rise,
    wood,
    stone: stoneInk(str(v, "stone")),
    key: [rock, half, tall, straw, rise.toFixed(3), str(v, "wood"), str(v, "stone")].join(),
  };
};
/** 左手边柱子之间的一道拱。木的是一对弯撑顶着檐梁，石的是一圈拱石托着一段墙 */
export const archPiece = (w: Walk, bend: number, long: number): Piece => ({
  key: `walk-arch|${bend}|${long.toFixed(3)}|${w.key}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      L = longAt({ bend, long }, w.half),
      wrap = wallWrap(bend, long, w.half),
      curve = Math.abs(bend) * NOTCH,
      bits = far ? (curve > 0.2 ? 2 : 1) : Math.max(1, Math.ceil(curve / 0.12)),
      top = w.tall,
      beam = (y: number, wide: number, tall: number, seed: number) =>
        timber(
          into,
          Array.from({ length: bits + 1 }, (_, i) => wrap((L * i) / bits - L / 2, y).o),
          { wide, tall, bevel: far ? 0 : undefined, colours: w.wood, seed },
        );
    if (!w.rock) {
      beam(top - 0.045, 0.085, 0.09, 3);
      /* 弯撑：从柱子上弯出来，在当中碰头，合起来是一道浅拱 */
      const from = L / 2 - 0.03,
        low = top - Math.min(0.34, L * 0.52),
        n = far ? 2 : detail ? 4 : 7;
      for (const s of [-1, 1])
        timber(
          into,
          Array.from({ length: n + 1 }, (_, i) => {
            const a = ((i / n) * Math.PI) / 2;
            return wrap(s * from * (1 - (1 - Math.cos(a)) * 0.96), low + (top - 0.11 - low) * Math.sin(a)).o;
          }),
          {
            wide: 0.05,
            tall: 0.052,
            up: vec(0, 0, 1),
            bevel: far ? 0 : undefined,
            colours: w.wood,
            seed: 7 + s,
            slim: 0.05,
          },
        );
      return l;
    }
    stoneArch(into, w, wrap, L, detail);
    beam(top - 0.012, 0.13, 0.05, 5);
    return l;
  },
});
/** 石拱：两面都看得见，洞是真的 */
const stoneArch = (into: Solid, w: Walk, wrap: Wrap, L: number, detail: Detail) => {
  const far = detail === 2,
    deep = 0.055,
    top = w.tall - 0.03,
    /* 拱脚落在柱头上。里圈的拱窄，就矮一点 */
    R = Math.max(0.04, L / 2 - PIER),
    rise = Math.min(R * 1.1, w.rise),
    h0 = w.spring,
    n = far ? 4 : detail ? 8 : 12,
    arc = Array.from({ length: n + 1 }, (_, i): XY => {
      const a = Math.PI * (1 - i / n);
      return [Math.cos(a) * R, h0 + Math.sin(a) * rise];
    }),
    low: XY[] = [
      [-L / 2, h0 - 0.02],
      [-R - 0.0005, h0 - 0.02],
      ...arc,
      [R + 0.0005, h0 - 0.02],
      [L / 2, h0 - 0.02],
    ],
    paint = rockPaint(w.stone, 0.6, 0.1),
    ids = [1, -1].map((s) =>
      low.map(([x, y]) =>
        [y, top].map((q) => {
          const f = wrap(x, q),
            p = f.o.addScaledVector(f.N, s * deep);
          return into.put(
            {
              p: [p.x, p.y, p.z],
              n: [f.N.x * s, 0, f.N.z * s],
              ink: paint.face,
              skin: [x, q],
              open: 0.8 + 0.2 * smooth(top, top - 0.12, q),
            },
            "stone",
            5,
          );
        }),
      ),
    );
  for (let i = 0; i + 1 < low.length; i++) {
    const [a, b] = ids;
    into.quad(a[i][0], a[i + 1][0], a[i + 1][1], a[i][1]);
    into.quad(b[i + 1][0], b[i][0], b[i][1], b[i + 1][1]);
  }
  /* 拱石：一块块包着洞口，前后都露出来 */
  const m = far ? 3 : Math.max(5, Math.round((Math.PI * (R + rise) * 0.5) / 0.115) | 1),
    ring = 0.082;
  for (let i = 0; i < m; i++) {
    const a = Math.PI * (1 - i / m) - (far ? 0 : 0.012),
      b = Math.PI * (1 - (i + 1) / m) + (far ? 0 : 0.012),
      key = i === (m - 1) / 2,
      c = (a + b) / 2,
      P = (t: number, d: number): XY => [
        Math.cos(t) * (R - 0.004 + d),
        h0 + Math.sin(t) * (rise - 0.004 + d),
      ],
      out = ring * (key ? 1.25 : 1),
      rim: XY[] = [P(b, 0), P(b, out), P(c, out * 1.02), P(a, out), P(a, 0), P(c, 0)];
    for (const s of [1, -1])
      slab(
        into,
        (x, y) => {
          const f = wrap(s * x, y);
          return s > 0 ? f : { o: f.o, X: f.X.clone().negate(), Y: f.Y, N: f.N.clone().negate() };
        },
        {
          ...rockPaint(w.stone, ((i * 7 + 3) % 11) / 11, 0.3),
          rim: s > 0 ? rim : rim.map(([x, y]): XY => [-x, y]).reverse(),
          from: 0,
          thick: deep + (key ? 0.028 : 0.016),
          bevel: far ? 0 : 0.008,
          soft: 0.2,
          seed: i + 9,
        },
      );
  }
};
/** 一道门架：左右两根柱子，顶上一根横梁，托着屋脊 */
export const framePiece = (w: Walk): Piece => ({
  key: `walk-frame|${w.key}|${w.roof.pitch.toFixed(3)}|${w.roof.flare}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      { half: h, tall: H } = w,
      p = profile(w.roof),
      wood = { colours: w.wood, bevel: far ? 0 : undefined },
      shade = (q: T.Vector3) => 0.7 + 0.3 * smooth(0, 0.2, q.y);
    for (const side of [-1, 1]) {
      const z = side * h;
      if (w.rock) {
        const S = w.spring,
          c = ink(w.stone.base),
          light = ink(w.stone.light),
          line: XY[] = [
            [0.115, -0.2],
            [0.115, 0.06],
            [0.1, 0.075],
            [0.088, 0.1],
            [0.076, 0.12],
            [0.074, S * 0.4],
            [0.066, S * 0.78],
            [0.072, S * 0.81],
            [0.095, S - 0.075],
            [0.095, S - 0.055],
          ];
        turned(
          into,
          far ? line.filter((_, i) => [0, 1, 4, 7, 9].includes(i)) : line,
          far ? 6 : detail ? 10 : 16,
          {
            stuff: "stone",
            m: place([0, 0, z]),
            ink: (_, n) => blend(c, light, Math.max(0, n.y) * 0.8 + 0.1),
          },
        );
        /* 柱头上一块方石，拱脚落在它上面 */
        block(into, place([0, S - 0.028, z]), [0.2, 0.06, 0.2], w.stone, 7 + side, {
          detail,
          chop: 0.014,
          bevel: 0.009,
        });
        block(
          into,
          place([0, (S + H) / 2 - 0.015, z]),
          [PIER * 2 - 0.01, H - S - 0.03, 0.125],
          w.stone,
          17 + side,
          { detail: far ? 2 : 1, bevel: 0.008 },
        );
        if (!far)
          block(into, place([0, 0.03, z], 0.04 * side), [0.25, 0.12, 0.25], w.stone, 27 + side, {
            detail,
            chop: 0.026,
            bevel: 0.009,
          });
      } else {
        block(into, place([0, 0.02, z], 0.05 * side), [0.19, 0.2, 0.19], w.stone, 7 + side, {
          detail,
          chop: 0.024,
          bevel: 0.009,
        });
        timber(into, [vec(0, 0.1, z), vec(0, H - 0.03, z)], {
          ...wood,
          wide: 0.098,
          tall: 0.098,
          seed: 5 + side,
          open: shade,
        });
        /* 往里撑着横梁的斜撑 */
        if (!far)
          timber(
            into,
            [0, 0.5, 1].map((t) => {
              const a = (t * Math.PI) / 2;
              return vec(0, H - 0.27 + 0.19 * Math.sin(a), side * (h - 0.03 - 0.21 * (1 - Math.cos(a))));
            }),
            { ...wood, wide: 0.045, tall: 0.05, seed: 9 + side },
          );
      }
    }
    timber(into, [vec(0, H - 0.05, -h - 0.075), vec(0, H - 0.05, h + 0.075)], {
      ...wood,
      wide: 0.07,
      tall: 0.085,
      seed: 13,
    });
    if (far) return l;
    /* 横梁上立一根短柱顶着脊檩，两边两根椽子 */
    const top = p.under(0);
    timber(into, [vec(0, H - 0.02, 0), vec(0, top - 0.02, 0)], { ...wood, wide: 0.06, tall: 0.06, seed: 15 });
    for (const side of [-1, 1])
      timber(
        into,
        [0, 0.4, 0.75, 1].map((t) => vec(0, p.under(h * t) - 0.032, side * h * t)),
        { ...wood, wide: 0.048, tall: 0.05, seed: 17 + side },
      );
    return l;
  },
});
/** 一头伸出去的那截屋顶。自己朝 +z，山墙是空的 */
export const mouthPiece = (w: Walk): Piece => ({
  key: `walk-mouth|${w.key}|${w.roof.colour}|${w.roof.size}|${w.roof.pitch.toFixed(3)}|${w.roof.thick}|${Object.values(w.roof.cover ?? {}).join()}`,
  make(detail) {
    const l = lump();
    l.solid.zone = "roof";
    roofEnd(l, w.roof, detail);
    return l;
  },
});
/** 挂着的灯，原点在钩子上，风一吹会晃 */
export const hangPiece = (w: WoodInk, drop: number): Piece => ({
  key: `walk-lamp|${w.base}|${drop}`,
  make(detail) {
    const l = lump();
    lantern(l.solid, [0, -drop, 0], { wood: w, seed: 3, detail });
    if (detail < 2)
      timber(l.solid, [vec(0, -drop + 0.08, 0), vec(0, 0.01, 0)], {
        wide: 0.011,
        tall: 0.011,
        bevel: 0,
        colours: woodInk("#d3a57a"),
        seed: 4,
      });
    return l;
  },
});

const trackIn = ({ bay, half, roof }: Walk): TrackShape => ({
  bay,
  least: 2,
  half,
  eave: half + roof.over,
  tight: half + roof.over + 0.22,
  span: SPAN,
});
/** 长廊：两排柱子托着一条瓦顶，画到哪走到哪。底下是空的，人和路都从里面过 */
export const arcade: Asset = {
  id: "arcade",
  name: "长廊",
  staging: { as: ["far"], mood: ["garden", "town", "ruin"], wide: 1.5 },
  group: "build",
  place: "line",
  span: SPAN,
  knobs: [
    roams(metres("wide", "多宽", 0.7, 1.4, 0.94, 0.02), [0.82, 1.02]),
    roams(metres("tall", "柱子多高", 0.7, 1.3, 0.92, 0.02), [0.82, 1.12]),
    roams(metres("gap", "柱子隔多远", 0.5, 1.1, 0.68, 0.02), [0.64, 0.92]),
    ...coverKnobs(COVER),
    roams(steep(36, 20, 55), [26, 42]),
    {
      t: "sel",
      key: "kind",
      name: "柱子的料",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["wood", "木柱"],
        ["stone", "石拱"],
      ],
      roam: ["wood", "stone"],
    },
    { t: "tog", key: "lamp", name: "挂灯", at: true },
    count("every", "隔几间一盏灯", 1, 6, 2),
    colour("wood", "木头", "#b07c5d"),
    colour("stone", "石头", STONE),
  ],
  sown: wallFoot,
  pieces: () => [],
  aim: (site, v, world) => aimOf(site, world, trackIn(walkOf(v, site.seed))),
  lay(site, v, world) {
    const w = walkOf(v, site.seed),
      t = trackOf(site, world, trackIn(w)),
      { s, bays } = t,
      job = crew(t, world),
      { use, laid } = job,
      tiles = job.own.length,
      every = num(v, "every"),
      drop = 0.17;
    job.own.push(...roofPieces(w.roof));
    const roof = tiler(w.roof, t, world, site.seed, tiles),
      plain = new T.Matrix4(),
      half = new T.Matrix4().makeRotationY(Math.PI);
    bays.forEach((b, i) => {
      const { put, spot, station, tuft } = job.on(b),
        last = !t.ring && i === bays.length - 1,
        /** 一道门架：柱子、脚印、挡球的、灯 */
        frame = (k: -1 | 1, no: number) => {
          const at = station(k);
          put(use(framePiece(w)), at, { as: `frame|${no}` });
          for (const side of [-1, 1]) {
            const q = vec(0, 0, side * w.half).applyMatrix4(at),
              p = spot(q.x, 0, q.z),
              r = bayLuck(site.seed, no, side + 40);
            laid.feet.push({
              x: p.x,
              z: p.z,
              rx: 0.1 * s,
              rz: 0.1 * s,
              bare: 0.08 * s,
              lush: LOWER,
              dark: 0.45,
            });
            laid.blocks.push({ t: "post", x: p.x, z: p.z, r: (w.rock ? 0.09 : 0.07) * s, top: w.tall * s });
            if (r() < 0.62) {
              const e = vec((r() - 0.5) * 0.18, 0, side * (w.half + 0.13)).applyMatrix4(at);
              tuft(e.x, e.z);
            }
          }
          if (on(v, "lamp") && (no - 1) % every === 0) {
            const q = vec(0, 0, 0).applyMatrix4(at),
              p = spot(q.x, w.tall - 0.09 - drop, q.z);
            put(use(hangPiece(w.wood, drop)), at.clone().multiply(place([0, w.tall - 0.095, 0])), {
              joint: "hang",
              as: `lamp|${no}`,
            });
            laid.lamps.push({ x: p.x, y: p.y, z: p.z, r: 0.95 * s, colour: "#ffc873", power: 1.2 });
          }
        };
      put(use(roofBay(w.roof, b.bend, b.long, Math.floor(bayLuck(site.seed, i)() * 3))), undefined);
      put(use(archPiece(w, b.bend, b.long)), plain);
      put(use(archPiece(w, -b.bend, b.long)), half);
      frame(-1, i);
      if (last) frame(1, i + 1);
      if (!i && !t.ring)
        put(use(mouthPiece(w)), station(-1).multiply(place([0, 0, 0], -Math.PI / 2)), { as: "head" });
      if (last) put(use(mouthPiece(w)), station(1).multiply(place([0, 0, 0], Math.PI / 2)), { as: "tail" });
      for (const q of roof(i)) laid.puts.push({ ...q, wet: "span" });
      /* 廊子底下常有人走：草矮、地暗。不挡路，路从里面照样过 */
      const c = spot(0, 0, 0);
      laid.feet.push({
        x: c.x,
        z: c.z,
        rx: b.long * 0.66 * s,
        rz: (w.half - 0.06) * s,
        yaw: -b.way,
        clear: 0,
        trim: 0.62,
        dark: 0.22,
        over: true,
      });
    });
    return { ...laid, own: job.own, coat: coatOf(arcade.knobs, v), skirt: footed(laid.feet, job.posts) };
  },
};

export default seeded(arcade);
