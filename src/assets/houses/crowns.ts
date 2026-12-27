import * as T from "three";
import { blend, dice, ink, lump, place, type Lump, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import type { Detail } from "../../engine/things/types";
import { bracket, finial } from "./bits";
import { backing, boxed, coarser, ringed, type Wall } from "./clad";
import { domed, spireAt, type Cover } from "./cover";
import { fence, lampAt, plot } from "./common";
import { cap } from "./extras";
import { glaze, holeOf, holesOf, onRing, type Fit, type Pane } from "./fit";
import { hemBox } from "./hem";
import { doorHole, type WindowKind } from "./openings";
import { bakeTiles } from "./rampart";
import { dome } from "./roof";
import {
  corral,
  disc,
  drum,
  hoop,
  loft,
  slab,
  timber,
  turned,
  vec,
  wooden,
  type Wrap,
  type XY,
} from "./slab";
import { block, courses, SIDES, wallShade } from "./wall";

/** 圆塔身上添的东西：垛口、挑出来的回廊、脚边接的小屋。塔、灯塔、磨坊、瞭望塔共用 */

/** 一圈垛口：压檐石挑出来一道，上面隔开立着石墩，中间铺平 */
export const battlement = (
  into: Solid,
  o: { r: number; y: number; stone: StoneInk; seed: number; detail: Detail; out?: number },
) => {
  const { r, y, stone, seed, detail } = o,
    far = detail === 2,
    R = r + (o.out ?? 0.075),
    n = Math.max(6, Math.round((R * 6.28) / 0.31)),
    bits = far ? 14 : 28,
    c = ink(stone.base),
    pale = blend(c, ink(stone.light), 0.5);
  into.as("trim", () => {
    turned(
      into,
      [
        [r - 0.01, y - 0.13],
        [r + 0.012, y - 0.1],
        [R, y - 0.045],
        [R, y + 0.05],
        [R - 0.012, y + 0.062],
        [0, y + 0.062],
      ],
      bits,
      { stuff: "stone", crisp: true, seed, ink: (_, m) => (m.y > 0.8 ? pale : c) },
    );
    if (!far) {
      courses(into, {
        wrap: drum(() => R, 0, R),
        x0: 0,
        x1: Math.PI * 2 * R,
        y0: y - 0.045,
        y1: y + 0.066,
        size: 0.11,
        colours: stone,
        seed: seed + 3,
        detail,
        lift: 0.016,
        closed: true,
        curl: 0.1,
      });
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        block(
          into,
          place([Math.sin(a) * (r + 0.025), y - 0.085, Math.cos(a) * (r + 0.025)], a),
          [0.07, 0.075, 0.09],
          stone,
          seed + i + 40,
          { detail: 1, chop: 0.016 },
        );
      }
    }
    for (let i = 0; i < n; i++) {
      const a = ((i + (i % 2 ? 0.02 : -0.02)) / n) * Math.PI * 2;
      block(
        into,
        place([Math.sin(a) * (R - 0.05), y + 0.135, Math.cos(a) * (R - 0.05)], a),
        [((R * 6.28) / n) * 0.58, 0.17, 0.1],
        stone,
        seed + i + 70,
        { detail: far ? 2 : 1, chop: 0.024 },
      );
    }
  });
};

/** 塔腰上挑出来的一圈木回廊：木托、地板、栏杆 */
export const gallery = (
  into: Solid,
  o: {
    /** 塔身在这里的半径，挑出多远 */ r: number;
    out: number;
    y: number;
    wood: WoodInk;
    seed: number;
    detail: Detail;
    rail?: boolean;
  },
) => {
  const { r, out, y, wood, seed, detail } = o,
    far = detail === 2,
    R = r + out,
    c = wooden(wood, 0.45),
    lid = blend(c.face, ink(wood.light), 0.4);
  into.as("trim", () => {
    turned(
      into,
      [
        [r * 0.92, y - 0.034],
        [R - 0.01, y - 0.034],
        [R, y - 0.022],
        [R, y - 0.008],
        [R - 0.01, y],
        [r * 0.9, y],
      ],
      far ? 12 : 28,
      { stuff: "wood", crisp: true, seed, ink: (_, m) => (m.y > 0.9 ? lid : m.y < -0.9 ? c.side : c.edge) },
    );
    if (!far) {
      const m = Math.max(6, Math.round((r * 6.28) / 0.34));
      for (let i = 0; i < m; i++) {
        const a = ((i + 0.5) / m) * Math.PI * 2;
        bracket(
          into,
          [Math.sin(a) * r, y - 0.072, Math.cos(a) * r],
          a,
          [0.05, 0.08, out * 0.88],
          wood,
          seed + i,
        );
      }
    }
    if (o.rail === false) return;
    const q = R - 0.026,
      posts = far ? 0 : Math.max(8, Math.round((q * 6.28) / 0.22)),
      h = 0.18;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * Math.PI * 2 + 0.2,
        x = Math.sin(a) * q,
        z = Math.cos(a) * q;
      timber(into, [vec(x, y - 0.01, z), vec(x, y + h, z)], {
        wide: 0.03,
        tall: 0.03,
        colours: wood,
        seed: seed * 3 + i,
      });
    }
    for (let k = 0; k < 4; k++)
      timber(
        into,
        Array.from({ length: (far ? 3 : 7) + 1 }, (_, i) => {
          const a = ((k + i / (far ? 3 : 7)) / 4) * Math.PI * 2 + 0.4;
          return vec(Math.sin(a) * q, y + h, Math.cos(a) * q);
        }),
        { wide: 0.042, tall: 0.034, colours: wood, seed: seed + 50 + k },
      );
  });
};

export type Cabin = {
  /** 屋脊沿着 z，山墙朝 +z；m 摆到哪 */ w: number;
  d: number;
  tall: number;
  pitch: number;
  skin: Wall;
  cover: Cover;
  fit: Fit;
  wood: WoodInk;
  foot?: number;
  /** 瓦多大 */ unit?: number;
  /** 前面、右边、左边各开几扇窗 */ front?: number;
  side?: number;
  seed: number;
};
/** 接在大塔脚边的一间双坡小屋：守塔人住的、放粮食的。瓦烧在网格里，不另占零件 */
export function* cabin(l: Lump, m: T.Matrix4, o: Cabin, detail: Detail): Generator<void, void> {
  const { w, d, tall: H, pitch, skin, fit, wood, seed } = o,
    far = detail === 2,
    one = lump(),
    into = one.solid,
    walls = SIDES(w, d).map((s) => s.wrap),
    foot = o.foot ?? 0,
    shade = wallShade(H),
    rise = (w / 2) * Math.tan(pitch),
    top = (x: number) => H + rise * (1 - Math.abs(x) / (w / 2)) + 0.004,
    y = foot + (H - foot) * 0.56,
    size = Math.min(0.16, (H - foot) * 0.36),
    pane = (side: number, x: number, k: number): Pane => ({
      on: walls[side],
      side,
      x,
      y,
      kind: fit.pane ?? "square",
      size,
      seed: seed + k,
    }),
    spread = (n: number, long: number) =>
      Array.from({ length: n }, (_, i) => -long / 2 + 0.08 + ((long - 0.16) * (i + 0.5)) / n),
    panes = [
      ...spread(o.front ?? 1, w).map((x, i) => pane(0, x, i)),
      ...[1, 3].flatMap((s) => spread(o.side ?? 1, d).map((x, i) => pane(s, x, s * 7 + i))),
    ];
  into.zone = "wall";
  loft(
    into,
    [
      ...[-0.2, 0, H - 0.01].map((q) => corral(w, d, 0.04, q, 1)),
      ...(far ? [1] : [0.5, 1]).map((t) => corral(w * (1 - t) + 0.008, d, 0.04, H + rise * t - 0.012, 1)),
    ],
    { ...backing(skin, H, detail), open: (p) => shade(p.y), seed },
  );
  yield* boxed(into, skin, {
    w,
    d,
    y0: foot > 0.04 ? foot - 0.004 : -0.04,
    foot: Math.max(0, foot - 0.02),
    top,
    eave: H,
    holes: holesOf(fit, panes),
    seed: seed + 3,
    detail,
    open: (q) => shade(q),
    post: 0.066,
  });
  if (foot > 0.04)
    for (const [k, s] of SIDES(w, d).entries())
      if (!far)
        courses(into, {
          wrap: s.wrap,
          x0: -s.long / 2 - 0.022,
          x1: s.long / 2 + 0.022,
          y0: -0.03,
          y1: foot,
          size: 0.13,
          colours: skin.stone,
          seed: seed * 7 + k,
          detail,
          lift: 0.024,
        });
  yield;
  cap(one, o.cover, {
    wide: w,
    front: d / 2 + 0.08,
    back: -d / 2 - 0.08,
    y: H,
    pitch,
    over: 0.09,
    unit: o.unit ?? 0.17,
    wood,
    seed: seed + 9,
    detail,
  });
  yield;
  glaze(one, fit, panes, { wood, detail: far ? 2 : 1, seed });
  l.solid.add(one.solid, m);
  l.leafy.add(one.leafy, m);
}
/** 圆塔上段挑出来的一圈木板房底下那片楼板 */
export const overhang = (
  into: Solid,
  o: { r: number; R: number; y: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const c = wooden(o.wood, 0.4),
    far = o.detail === 2;
  into.as("trim", () => {
    loft(into, [hoop(o.r * 0.8, o.y, far ? 14 : 26), hoop(o.R, o.y + 0.001, far ? 14 : 26)], {
      stuff: "wood",
      inward: false,
      ink: () => c.side,
      open: () => 0.6,
    });
    turned(
      into,
      [
        [o.R + 0.002, o.y - 0.004],
        [o.R + 0.026, o.y + 0.006],
        [o.R + 0.026, o.y + 0.052],
        [o.R + 0.002, o.y + 0.062],
      ],
      far ? 14 : 28,
      { stuff: "wood", crisp: true, seed: o.seed, ink: (_, m) => (Math.abs(m.y) > 0.3 ? c.edge : c.face) },
    );
    if (far) return;
    const n = Math.max(7, Math.round((o.r * 6.28) / 0.3));
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2,
        s = Math.sin(a),
        q = Math.cos(a);
      timber(
        into,
        [vec(s * o.r, o.y - 0.15, q * o.r), vec(s * (o.R - 0.01), o.y - 0.012, q * (o.R - 0.01))],
        {
          wide: 0.046,
          tall: 0.05,
          colours: o.wood,
          seed: o.seed + i,
        },
      );
    }
  });
};
/** 塔上的钟面：一圈石头，奶白的盘，十二道短杠，两根针 */
export const dial = (
  into: Solid,
  wrap: Wrap,
  o: { y: number; r: number; stone: StoneInk; wood: WoodInk; seed: number; detail: Detail },
) =>
  into.one("trim", () => {
    const { y, r, detail } = o,
      far = detail === 2,
      n = far ? 10 : detail ? 16 : 26,
      cream = ink("#fff3df"),
      hand = wooden(o.wood, 0.2, 0),
      p = dice(o.seed * 7 + 3),
      ray = (a: number, r0: number, r1: number, w: number, from: number) => {
        const [s, c] = [Math.sin(a), Math.cos(a)],
          at = (x: number, q: number): XY => [q * s + x * c, y + q * c - x * s];
        slab(into, wrap, {
          ...hand,
          face: hand.face.clone().multiplyScalar(0.72),
          rim: [at(-w, r0), at(w, r0), at(w * 0.7, r1), at(-w * 0.7, r1)],
          from,
          thick: 0.008,
          bevel: 0,
          thin: true,
          flat: true,
        });
      };
    slab(into, wrap, {
      stuff: "stone",
      face: blend(ink(o.stone.base), ink(o.stone.light), 0.55),
      side: ink(o.stone.shade),
      rim: disc(r * 1.17, n, [0, y]),
      from: -0.04,
      thick: 0.075,
      bevel: 0.008,
    });
    slab(into, wrap, {
      stuff: "plaster",
      face: cream,
      edge: blend(cream, ink("#ffffff"), 0.4),
      rim: disc(r, n, [0, y]),
      from: 0.03,
      thick: 0.013,
      bevel: far ? 0 : 0.004,
      thin: true,
    });
    if (far) return;
    for (let k = 0; k < 12; k++)
      ray((k * Math.PI) / 6, r * (k % 3 ? 0.8 : 0.7), r * 0.92, k % 3 ? 0.004 : 0.007, 0.041);
    const hour = p.of(0.6, 5.6);
    ray(hour, -r * 0.1, r * 0.48, 0.01, 0.046);
    ray((hour * 12) % (Math.PI * 2), -r * 0.12, r * 0.74, 0.0075, 0.05);
  });

export type Rotunda = {
  /** 脚下、檐下的半径，墙多高 */ low: number;
  high: number;
  tall: number;
  /** 屋顶：多陡、伸多远、多鼓。不写就是平顶封住 */ roof?: {
    pitch: number;
    over: number;
    round?: number;
    cover: Cover;
  };
  skin: Wall;
  wood: WoodInk;
  fit: Fit;
  foot: number;
  /** 窗：a 转到几度，y 多高 */ windows: { a: number; y: number; size: number; kind?: WindowKind }[];
  /** 门洞那里不砌 */ gate?: { wide: number; tall: number };
  seed: number;
};
/** 一座圆塔楼：接在小楼角上的、天文台的塔身、谷仓，都是它。瓦烧在网格里。返回塔尖多高 */
export const rotunda = (o: Rotunda) => {
  const { low, high, tall: H, roof, skin, wood, fit, foot, seed, gate } = o,
    radius = (y: number) => {
      const t = Math.min(1, Math.max(0, y / H));
      return low + (high - low) * t ** 0.9 + 0.02 * Math.exp(-Math.max(0, y) / 0.12) * (low > high ? 1 : 0);
    },
    wide = high + (roof?.over ?? 0),
    cone =
      roof &&
      dome({
        eave: H + 0.02,
        wide,
        deep: wide,
        square: 2,
        rise: wide * Math.tan(roof.pitch),
        round: roof.round ?? -0.13,
      }),
    crest = cone ? cone.under(high, 0) - 0.02 : H,
    top = cone ? cone.at(0, 0.999).y + roof!.cover.rise : H,
    panes: Pane[] = o.windows.map((w, i) => ({
      ...onRing(radius, w.a),
      x: 0,
      y: w.y,
      kind: w.kind ?? fit.pane ?? "arch",
      size: w.size,
      seed: seed + i,
      lift: 0.006,
    }));
  return {
    radius,
    top,
    panes,
    *body(l: Lump, m: T.Matrix4, detail: Detail): Generator<void, void> {
      const one = lump(),
        into = one.solid,
        far = detail === 2,
        shade = wallShade(H, 0.62),
        around = far ? 14 : 26;
      into.zone = "wall";
      loft(
        into,
        (far ? [-0.2, 0, crest] : [-0.2, 0, 0.12, H * 0.35, H * 0.7, crest]).map((y) =>
          hoop(radius(y), y, around),
        ),
        { ...backing(skin, H, detail), open: (p) => shade(p.y), lid: true, seed },
      );
      yield* ringed(into, skin, {
        radius,
        even: low,
        y0: foot > 0.04 ? foot - 0.004 : -0.04,
        top: crest - 0.01,
        holes: [
          ...(gate ? [{ a: 0, hole: doorHole(0, gate, "arch", !!fit.stone) }] : []),
          ...panes.map((p, i) => ({ a: o.windows[i].a, hole: holeOf(fit, p) })),
        ],
        seed: seed + 11,
        detail,
        open: (y) => shade(y),
      });
      if (foot > 0.04) {
        if (far)
          loft(
            into,
            [0, foot].map((y) => hoop(radius(y) + 0.02, y, around)),
            { stuff: "stone", ink: () => ink(skin.stone.base) },
          );
        else
          courses(into, {
            wrap: drum(radius, Math.PI, low),
            x0: -Math.PI * low,
            x1: Math.PI * low,
            y0: -0.04,
            y1: foot,
            size: 0.135,
            colours: skin.stone,
            seed: seed + 12,
            detail,
            lift: 0.026,
            curl: 0.12,
            skip: gate && ((x, y) => Math.PI * low - Math.abs(x) < gate.wide / 2 + 0.05 && y < gate.tall),
          });
      }
      yield;
      if (cone) {
        const c = roof!.cover,
          hat = domed(c, {
            skin: cone,
            seed: seed + 2,
            base: 0,
            board: 0.026,
            wood,
            nu: [24, 16, 12],
            nt: [4, 4, 3],
          });
        yield* hat.body(one, detail);
        yield;
        if (c.form)
          into.as("roof", () =>
            bakeTiles(
              into,
              hat.puts,
              { size: c.size, colour: c.colour, cool: c.cool, form: c.form },
              0.6,
              far ? 2 : 1,
            ),
          );
        yield;
        finial(into, [0, spireAt(c, cone.at(0, 0.999).y - 0.02), 0], 0.05, "drop", wood, detail);
        if (!far) {
          const n = Math.max(6, Math.round((high * 6.28) / 0.3));
          into.as("trim", () => {
            for (let i = 0; i < n; i++) {
              const a = ((i + 0.5) / n) * Math.PI * 2;
              bracket(
                into,
                [Math.sin(a) * high, cone.under(high + 0.08, 0) - 0.045, Math.cos(a) * high],
                a,
                [0.05, 0.07, roof!.over * 0.8],
                wood,
                seed + i,
              );
            }
          });
        }
      }
      yield;
      glaze(one, fit, panes, { wood, detail: far ? 2 : 1, seed });
      l.solid.add(into, m);
      l.leafy.add(one.leafy, m);
    },
  };
};

/** 塔脚边接出来的一间厅，连同它占的地、墙脚的小草、窗里的灯，一次给齐。山墙朝外 */
export const sideHall = (
  o: Omit<Cabin, "w" | "d"> & {
    side: 1 | -1;
    /** 正中在哪 */ x: number;
    z: number;
    /** 山墙多宽，往外伸多长 */ w: number;
    d: number;
  },
) => {
  const { side, x, z, w, d, tall } = o,
    move = <P extends { x: number; z: number }>(p: P): P => ({ ...p, x: p.x + x, z: p.z + z });
  return {
    feet: plot(d, w, 0.1).map(move),
    blocks: fence(d, w, tall).map(move),
    hem: hemBox(d + 0.05, w + 0.05, [], [x, z]),
    /** 塔脚那一圈草在这里断开 */ gap: { x: x - side * d * 0.5, z, r: w * 0.52 },
    lamps: [{ ...lampAt(x + side * (d / 2 + 0.06), tall * 0.6, z), face: (side * Math.PI) / 2 }],
    /* 陪衬的一间，凑近了也用省一级的做法 */
    body: (l: Lump, detail: Detail) =>
      cabin(l, place([x, 0, z], (side * Math.PI) / 2), { ...o, skin: coarser(o.skin, 1.2) }, detail || 1),
  };
};
