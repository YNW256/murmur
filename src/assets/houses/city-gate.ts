import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import {
  type Knob,
  num,
  on,
  str,
  type Block,
  type Foot,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { bracket, flag, lantern } from "./bits";
import { cabin } from "./crowns";
import { fitOf } from "./fit";
import { backing, face, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  colour,
  house,
  lampAt,
  LOOKS,
  LOWER,
  metres,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, spireAt, type CoverSpec } from "./cover";
import { hemRing } from "./hem";
import { BAND, crest, girth, keeping, teethKnob, teethOf } from "./rampart";
import { flat, loft, slab, timber, trim, vec, wooden, type XY } from "./slab";
import { courses, doorInk, mortar, plankInk, rockPaint, woodInk } from "./wall";

/** 门洞外面那圈拱石有多宽 */
const RING = 0.13,
  SKIN: WallSpec = {
    at: "block",
    kinds: ["block", "rubble", "brick"],
    tint: { stone: "stone" },
    size: { rock: { min: 0.12, max: 0.32, at: 0.2 }, course: { at: 0.1 } },
  },
  /** 塔顶是垛口的，没有屋顶可调 */ ROOFED = { key: "top", is: ["mix", "tiled"] },
  COVER: CoverSpec = { at: "tile", size: 0.22, thick: 0.08, when: ROOFED };
/**
 * 城门：两座塔夹着一道厚墙，中间一个真的能走过去的拱洞，两扇木门朝外半开。
 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 47 + 13),
    w = num(v, "wide"),
    R = w / 2,
    /* 墙矮到盖不住门洞时，两边各让一半：门洞低一点，墙高一点。两根滑块拉到哪都有反应 */
    want = Math.max(0.12, num(v, "tall") - R) + R,
    short = Math.max(0, want + RING + 0.05 - num(v, "wall")),
    /* 拱从多高开始弯 */
    h0 = Math.max(0.12, want - short / 2 - R),
    crown = h0 + R,
    T0 = Math.max(crown + RING + 0.05, num(v, "wall")),
    deep = num(v, "deep") / 2,
    kind = str(v, "kind"),
    square = kind === "mix" ? look === 1 || look === 3 : kind === "square",
    top = str(v, "top"),
    tiled = top === "mix" ? look !== 2 && look !== 3 : top === "tiled",
    tr = num(v, "tower") / 2,
    k = { tall: T0 + num(v, "over"), batter: 0.16 },
    /* 两座塔差多高：一边的往上长 */
    more = num(v, "uneven"),
    taller = look % 2 ? -1 : 1,
    highOf = (s: number) => k.tall + (s === taller ? more : 0),
    teeth = teethOf(v),
    /* 塔挨着拱石，门洞两边各露一点墙 */
    X = R + RING + 0.02 + tr * 0.9,
    wall = wallOf(v, SKIN),
    cover = coverOf(v, COVER),
    blocky = wall.kind === "block",
    { stone, wood } = wall,
    leaf = doorInk(str(v, "wood")),
    open = (num(v, "open") * Math.PI) / 180,
    foot = tr * girth(k, 0),
    winY = k.tall * 0.66,
    lamps: Lamp[] = [],
    lit = on(v, "lamp"),
    /* 灯挂在塔身靠门的那一侧，比窗低，不挡窗 */
    lampY = Math.min(crown * 0.72, winY - 0.26),
    lampA = square ? 0 : 0.62,
    lampR = tr * girth(k, lampY) + 0.1,
    lampX = X - (square ? tr * 0.62 : Math.sin(lampA) * lampR),
    lampZ = Math.cos(lampA) * lampR,
    /* 门洞顶上的木楼：架在墙头，两头插进塔里 */
    loftOn = str(v, "above") === "room",
    loftW = deep * 2 + 0.2,
    loftD = (X - tr * 0.72) * 2,
    loftH = Math.max(0.34, Math.min(0.5, num(v, "over") + 0.2));
  if (loftOn)
    for (const q of [1, -1])
      lamps.push({
        ...lampAt(0, T0 + BAND + loftH * 0.56, q * (loftW / 2 + 0.07)),
        face: q > 0 ? 0 : Math.PI,
        power: 0.8,
      });
  for (const s of [-1, 1])
    for (const q of [1, -1])
      lamps.push({
        ...lampAt(s * X, winY, q * (tr * girth(k, winY) + 0.09)),
        face: q > 0 ? 0 : Math.PI,
        power: 0.8,
      });
  if (lit)
    for (const s of [-1, 1])
      lamps.push({ x: s * lampX, y: lampY - 0.02, z: lampZ, r: 0.8, colour: "#ffc873", power: 1.2 });
  const feet: Foot[] = [-1, 1].map((s) => ({
    x: s * X,
    z: 0,
    rx: foot * (square ? 1.12 : 1.03),
    rz: foot * (square ? 1.12 : 1.03),
    bare: BARE,
    lush: LOWER,
    dark: 0.5,
  }));
  /* 门洞和门前后踩出来的路 */
  feet.push(
    { x: 0, z: 0, rx: R + RING, rz: deep + 0.12, bare: 0.1, lush: LOWER, dark: 0.15 },
    { x: 0, z: deep + 0.34, rx: R * 1.05, rz: 0.36, bare: 0.1, lush: LOWER, dark: 0 },
    { x: 0, z: -deep - 0.2, rx: R * 0.9, rz: 0.26, bare: 0.08, lush: LOWER, dark: 0 },
  );
  const leafAt = (s: number, d: number) => ({
      x: s * (R - 0.01) - s * Math.cos(open) * d,
      z: deep * 0.55 + Math.sin(open) * d,
    }),
    blocks: Block[] = [
      ...[-1, 1].flatMap((s): Block[] => [
        { t: "post", x: s * X, z: 0, r: foot * 1.02, top: highOf(s) },
        { t: "post", x: s * (R + RING * 0.5), z: 0, r: deep, top: h0 },
        ...[0.3, 0.75].map((d): Block => ({ t: "post", ...leafAt(s, R * d), r: 0.06, top: h0 })),
      ]),
    ];
  return {
    parts: [],
    feet,
    blocks,
    lamps,
    hem: [-1, 1].map((s) =>
      hemRing(foot + (square ? 0.08 : 0.03), [{ x: 0, z: 0, r: R + RING * 0.6 }], [s * X, 0]),
    ),
    *body(into, detail, leafy) {
      into.zone = "wall";
      const far = detail === 2,
        base = ink(stone.base).multiplyScalar(0.94),
        joint = mortar(stone);
      for (const s of [-1, 1]) {
        const one = lump(),
          high = highOf(s);
        yield* keeping(one, {
          ...k,
          tall: high,
          teeth,
          square,
          r: tr,
          skin: wall,
          roof: tiled ? { cover, pitch: rad(v, "pitch"), over: 0.14 } : undefined,
          windows: [
            ...[0, Math.PI].map((yaw) => ({ yaw, y: winY })),
            /* 外侧的窗开在最上面，接上城墙也挡不住 */
            { yaw: (s * Math.PI) / 2, y: high - 0.2 },
          ],
          seed: look * 5 + (s > 0 ? 1 : 3),
          detail,
        });
        into.add(one.solid, place([s * X, 0, 0]));
        leafy.add(one.leafy, place([s * X, 0, 0]));
        yield;
        if (on(v, "flag") && (look % 5 !== 0 || str(v, "top") === "open")) {
          const y = tiled
            ? spireAt(cover, high + (tr + 0.14) * Math.tan(rad(v, "pitch")) * 0.96)
            : high + 0.06;
          flag(into, [s * X, y, 0], {
            tall: tiled ? 0.34 : 0.52,
            wide: 0.27,
            cloth: str(v, "cloth"),
            wood,
            seed: look + s,
            detail,
          });
        }
      }
      yield;
      const L = X - tr * 0.75;
      /* 拱洞上面的墙：前后两张面，中间是拱顶 */
      const n = far ? 8 : 16,
        under = (x: number) => (Math.abs(x) < R ? h0 + Math.sqrt(R * R - x * x) : -0.2),
        xs = [
          -L,
          -R - 0.001,
          ...Array.from({ length: n + 1 }, (_, i) => -Math.cos((i / n) * Math.PI) * R * 0.9999),
          R + 0.001,
          L,
        ];
      for (const s of [1, -1]) {
        const z = s * (deep - 0.006),
          face = xs.map((x) => [vec(x * s, under(x), z), vec(x * s, T0 + 0.03, z)]);
        loft(into, [face.map((p) => p[0]), face.map((p) => p[1])], {
          ...(blocky
            ? { stuff: far ? ("stone" as const) : ("mortar" as const), ink: () => (far ? base : joint) }
            : backing(wall, T0, detail)),
          open: (p) => 0.6 + 0.4 * smooth(0, 0.2, p.y),
          gap: true,
        });
      }
      loft(
        into,
        [-1, 1].map((q) => [vec(L, T0 + 0.03, q * deep), vec(-L, T0 + 0.03, q * deep)].reverse()),
        { stuff: "stone", ink: () => base, gap: true, inward: true },
      );
      /* 洞里：两边直墙接一个拱，朝里看 */
      const arc: XY[] = [
          [R, -0.1],
          [R, h0],
          ...Array.from({ length: n - 1 }, (_, i): XY => {
            const a = ((i + 1) / n) * Math.PI;
            return [Math.cos(a) * R, h0 + Math.sin(a) * R];
          }),
          [-R, h0],
          [-R, -0.1],
        ],
        dim = ink(stone.shade);
      loft(
        into,
        [deep, -deep].map((z) => arc.map(([x, y]) => vec(x, y, z))),
        {
          stuff: "stone",
          ink: () => (far ? base : dim),
          gap: true,
          open: (p) => 0.75 - 0.3 * smooth(h0, crown, p.y),
        },
      );
      const centre: XY = [0, h0],
        /* 挨着拱的石块切掉一角，切口藏在拱石后面 */
        clip = (p: XY[]): XY[] => {
          let x = 0,
            y = 0;
          for (const q of p) {
            x += q[0] / p.length;
            y += q[1] / p.length;
          }
          const c = R + RING * 0.45;
          if (y < h0) return trim(p, -Math.sign(x || 1), 0, -c);
          const l = Math.hypot(x, y - centre[1]) || 1,
            nx = x / l,
            ny = (y - centre[1]) / l;
          return trim(p, -nx, -ny, -(c + ny * centre[1]));
        };
      for (const s of [1, -1]) {
        const wrap = flat([0, 0, s * deep], s > 0 ? 0 : Math.PI);
        if (!far && !blocky)
          yield* face(into, wall, {
            wrap,
            x0: -L,
            x1: L,
            y0: -0.04,
            top: () => T0,
            eave: T0,
            seed: look * 7 + s + 2,
            detail,
            clip,
            /* 整块都在洞里的不砌 */
            skip: (x, y) => y < under(x) - 0.01,
            open: (_, y) => (0.62 + 0.38 * smooth(0, 0.2, y)) * (1 - 0.25 * smooth(T0 - 0.12, T0, y)),
          });
        else if (!far)
          courses(into, {
            wrap,
            x0: -L,
            x1: L,
            y0: -0.04,
            y1: T0,
            size: num(v, "rock"),
            joint: wall.joint,
            colours: stone,
            seed: look * 7 + s + 2,
            detail,
            clip,
            open: (_, y) => (0.62 + 0.38 * smooth(0, 0.2, y)) * (1 - 0.25 * smooth(T0 - 0.12, T0, y)),
          });
        /* 拱石一圈：洞口那一面也看得见，所以往里伸得深 */
        const put = (rim: XY[], i: number, more = 0) =>
            slab(into, wrap, {
              ...rockPaint(stone, r.at(i * 3 + 200 + s), 0.3),
              rim,
              from: -deep * 0.7,
              thick: deep * 0.7 + 0.045 + more,
              bevel: far ? 0 : 0.009,
              puff: 0.004,
              soft: 0.2,
              seed: look * 17 + i,
              open: (_, y) => 0.68 + 0.32 * smooth(0, 0.2, y),
            }),
          rows = far ? 1 : Math.max(1, Math.round(h0 / 0.17)),
          m = far ? 5 : Math.max(5, Math.round((Math.PI * (R + RING / 2)) / 0.17) | 1),
          gap = far ? 0 : 0.003,
          inner = R - 0.006;
        for (const q of [-1, 1])
          for (let i = 0; i < rows; i++) {
            const out = R + RING * (far ? 1 : r.of(0.9, 1.14)),
              [a, b] = q > 0 ? [inner, out] : [-out, -inner];
            put(
              [
                [a, (h0 * i) / rows + gap - (i ? 0 : 0.05)],
                [b, (h0 * i) / rows + gap - (i ? 0 : 0.05)],
                [b, (h0 * (i + 1)) / rows - gap],
                [a, (h0 * (i + 1)) / rows - gap],
              ],
              i + (q > 0 ? 10 : 30),
            );
          }
        for (let i = 0; i < m; i++) {
          const key = i === (m - 1) / 2,
            a = (Math.PI * i) / m + gap / R,
            b = (Math.PI * (i + 1)) / m - gap / R,
            out = R + RING * (key ? 1.22 : far ? 1 : r.of(0.95, 1.08)),
            P = (t: number, d: number): XY => [Math.cos(t) * d, h0 + Math.sin(t) * d],
            mid = (a + b) / 2;
          put(
            [P(a, inner), P(a, out), P(mid, out * 1.012), P(b, out), P(b, inner), P(mid, inner)],
            i + 50,
            key ? 0.012 : 0,
          );
        }
      }
      /* 墙头 */
      const row = new Solid();
      crest(row, {
        long: L * 2,
        half: deep,
        tall: T0,
        rock: 0.18,
        stone,
        pitch: 0.34,
        seed: look + 4,
        detail,
        teeth: loftOn ? "none" : teeth,
      });
      yield;
      into.add(row, place([-L, 0, 0]));
      if (loftOn) {
        /* 底下两排挑出来的木头托着 */
        if (!far)
          for (const q of [1, -1])
            for (const x of [-0.72, -0.24, 0.24, 0.72])
              bracket(
                into,
                [x * R, T0 + BAND - 0.03, q * deep],
                q > 0 ? 0 : Math.PI,
                [0.06, 0.1, 0.12],
                wood,
                look + x * 9,
              );
        yield* cabin(
          { solid: into, leafy },
          place([0, T0 + BAND - 0.012, 0], Math.PI / 2),
          {
            w: loftW,
            d: loftD,
            tall: loftH,
            pitch: 0.74,
            skin: wallOf(v, SKIN, "timber"),
            cover,
            fit: { ...fitOf(v, wallOf(v, SKIN, "timber")), pane: "square" },
            wood,
            front: 0,
            side: R > 0.38 ? 2 : 1,
            unit: 0.2,
            seed: look + 40,
          },
          detail || 1,
        );
      }
      into.zone = "open";
      /* 两扇门：一条条竖板，顶上跟着拱走，两道横档 */
      const one = new Solid(),
        W = R - 0.012,
        high = (x: number) => h0 + Math.sqrt(Math.max(0, R * R - (R - x) * (R - x))) - 0.012,
        planks = far ? 1 : 4,
        iron = woodInk("#8d8178");
      for (let i = 0; i < planks; i++) {
        const a = 0.006 + (W * i) / planks + 0.0015,
          b = 0.006 + (W * (i + 1)) / planks - 0.0015,
          bits = far ? 4 : 3;
        slab(one, flat([0, 0, 0], 0), {
          ...plankInk(leaf, r.at(300 + i)),
          rim: [
            [a, 0.012],
            [b, 0.012],
            ...Array.from({ length: bits + 1 }, (_, j): XY => {
              const x = b + ((a - b) * j) / bits;
              return [x, high(x)];
            }),
          ],
          from: -0.018,
          thick: 0.036,
          bevel: far ? 0 : 0.005,
          soft: 0.1,
          back: true,
          seed: look * 9 + i,
          open: (_, y) => 0.7 + 0.3 * smooth(0, 0.18, y),
        });
      }
      if (!far)
        for (const y of [h0 * 0.28, h0 * 0.95])
          for (const z of [0.024, -0.024])
            timber(one, [vec(0.01, y, z), vec(W * 0.93, y, z)], {
              wide: 0.014,
              tall: 0.05,
              bevel: 0.004,
              colours: iron,
              seed: 5,
            });
      if (!far) {
        const w1 = wooden(iron, 0.8, 0.5);
        for (const z of [1, -1]) {
          const hoopy = new T.TorusGeometry(0.03, 0.0075, 5, 10),
            g = hoopy.attributes.position,
            q = hoopy.attributes.normal,
            m = vec(W * 0.82, h0 * 0.62, z * 0.028),
            ids = Array.from({ length: g.count }, (_, i) =>
              one.put(
                {
                  p: [g.getX(i) + m.x, g.getY(i) + m.y, g.getZ(i) + m.z],
                  n: [q.getX(i), q.getY(i), q.getZ(i)],
                  ink: blend(w1.face, w1.edge, 0.4),
                  skin: [0, 0],
                },
                "wood",
              ),
            ),
            ix = hoopy.index!;
          for (let i = 0; i < ix.count; i += 3)
            one.tri(ids[ix.getX(i)], ids[ix.getX(i + 1)], ids[ix.getX(i + 2)]);
          hoopy.dispose();
        }
      }
      for (const s of [-1, 1])
        into.add(
          one,
          new T.Matrix4()
            .makeTranslation(s * (R - 0.008), 0, deep * 0.55)
            .multiply(new T.Matrix4().makeScale(-s, 1, 1))
            .multiply(new T.Matrix4().makeRotationY(-open)),
        );
      into.zone = "trim";
      if (lit)
        for (const s of [-1, 1])
          lantern(into, [s * lampX, lampY, lampZ], {
            wood,
            seed: look + s,
            detail,
            back: 0.1,
            yaw: -s * lampA,
          });
    },
  };
};
export const cityGate = house({
  id: "city-gate",
  name: "城门",
  staging: { as: ["hero"], mood: ["town", "ruin", "festival"], wide: 1.25 },
  knobs: [
    roams(metres("wide", "门洞多宽", 0.4, 1.3, 0.72, 0.02), [0.6, 1]),
    roams(metres("tall", "门洞多高", 0.5, 1.4, 0.82, 0.02), [0.72, 1.02]),
    roams(metres("wall", "墙多高", 0.6, 1.8, 1.02, 0.02), [0.9, 1.4]),
    roams(metres("deep", "墙多厚", 0.2, 0.7, 0.36, 0.02), [0.28, 0.5]),
    roams(metres("tower", "塔多粗", 0.36, 1, 0.66, 0.02), [0.54, 0.84]),
    roams(metres("over", "塔比墙高多少", 0, 0.9, 0.26, 0.02), [0.08, 0.56]),
    {
      t: "num",
      key: "open",
      name: "门开多大",
      min: 0,
      max: 110,
      step: 5,
      at: 46,
      u: "度",
      d: 0,
      roam: [10, 100],
    },
    {
      t: "sel",
      key: "kind",
      name: "塔的样子",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["round", "圆塔"],
        ["square", "方塔"],
      ],
      roam: ["round", "square"],
    },
    {
      t: "sel",
      key: "top",
      name: "塔顶",
      at: "mix",
      meant: (seed) => (seed % LOOKS === 2 || seed % LOOKS === 3 ? "open" : "tiled"),
      options: [
        ["mix", "混着"],
        ["tiled", "瓦顶"],
        ["open", "垛口"],
      ],
      roam: ["tiled", "tiled", "open"],
    },
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    { ...steep(42), needs: ROOFED, roam: [32, 56] } as Knob,
    { t: "tog", key: "flag", name: "旗子", at: true },
    { t: "tog", key: "lamp", name: "门口两盏灯", at: true },
    colour("stone", "石头", STONE),
    colour("wood", "木头和门", WOOD),
    roams(colour("cloth", "旗子的颜色", "#e08a72"), ["#e08a72", "#7f9fb6", "#e6b65c", "#8fae7c", "#b08ab0"]),
    {
      t: "sel",
      key: "above",
      name: "门洞上面",
      zone: "whole",
      at: "teeth",
      options: [
        ["teeth", "垛口"],
        ["room", "木楼"],
      ],
      roam: ["teeth", "room"],
    },
    { ...metres("uneven", "两座塔差多高", 0, 0.7, 0, 0.02), zone: "whole", roam: [-0.3, 0.6] } as Knob,
    teethKnob(["flat", "flat", "point", "swallow"]),
  ],
  build,
});

export default cityGate;
