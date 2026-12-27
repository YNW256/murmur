import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { rope } from "../../engine/kit/rope";
import { num, on, str, type Piece, type Values } from "../../engine/things/types";
import { backing, ringed, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  colour,
  house,
  LOOKS,
  metres,
  rad,
  ringPlot,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, gabled, spireAt, type CoverSpec } from "./cover";
import { finial } from "./bits";
import { hemRing } from "./hem";
import { dome } from "./roof";
import { potted } from "../scenes/common";
import { drum, hoop, loft, nick, rim, slab, timber, turned, vec, type XY } from "./slab";
import { courses, mortar, rockPaint, woodInk } from "./wall";

const ROPE = "#ecd0a2";
/** 石头水井。先按屋脊朝前搭好，最后整个转过来，正面看到的是长的那一面 */
const TURN = new T.Matrix4().makeRotationY(-Math.PI / 2);
/** 辘轳多高、桶底停在哪。放绳子能一直放下去，但不会高过辘轳 */
const ropeOf = (v: Values) => {
  const H = num(v, "ring"),
    half = num(v, "roof-wide") / 2 - 0.12,
    rise = half * Math.tan(rad(v, "pitch")),
    /* 檐口和井沿之间总要留出吊桶的地方 */
    top = Math.max(H + 0.4 + rise, num(v, "tall")),
    beam = H + (top - rise - H) * 0.64;
  return { half, rise, top, beam, bucket: Math.min(beam - 0.24, H + 0.02 - num(v, "rope")) };
};
/** 吊桶：绳子、提梁、竖着的木片箍起来的桶。单独一件，原点在辘轳上，碰到、刮风会荡 */
const pail = (v: Values): Piece => ({
  key: `well|桶|${JSON.stringify(v)}`,
  make(detail) {
    const l = lump(),
      s = l.solid,
      { beam, bucket } = ropeOf(v),
      low = bucket - beam,
      bh = 0.125,
      wood = woodInk(str(v, "wood"));
    if (detail === 2) {
      /* 远处只剩一个小桶影 */
      turned(
        s,
        [
          [0.058, low],
          [0.078, low + bh],
          [0, low + bh],
        ],
        6,
        { stuff: "wood", m: new T.Matrix4(), ink: () => ink(wood.base) },
      );
      return l;
    }
    rope({ path: [vec(0, low + bh + 0.075, 0), vec(0.012, 0, 0)], r: 0.0065, colour: ROPE, detail }, s);
    rope(
      {
        path: Array.from({ length: 7 }, (_, i) => {
          const a = (i / 6) * Math.PI;
          return vec(0, low + bh - 0.012 + Math.sin(a) * 0.085, Math.cos(a) * 0.076);
        }),
        r: 0.007,
        rows: 10,
        colour: ROPE,
        detail,
      },
      s,
    );
    const at = new T.Matrix4().makeTranslation(0, low, 0),
      stave = ink(wood.base),
      pale = ink(wood.light),
      shade = ink(wood.shade),
      iron = ink("#8d8c93"),
      line = (d: number, a: number, b: number): XY[] => [
        [0.058 + 0.02 * a + d, bh * a],
        [0.058 + 0.02 * b + d, bh * b],
      ];
    turned(
      s,
      [
        [0, 0],
        [0.058, 0],
      ],
      12,
      { stuff: "wood", m: at, ink: () => shade },
    );
    turned(s, line(0, 0, 1), 12, {
      stuff: "wood",
      m: at,
      ink: (_, n) => blend(stave, pale, 0.25 + 0.25 * Math.sin(Math.atan2(n.x, n.z) * 6)),
    });
    turned(
      s,
      [
        [0.078, bh],
        [0.066, bh + 0.001],
        [0.056, 0.02],
        [0, 0.02],
      ],
      12,
      {
        stuff: "wood",
        crisp: true,
        m: at,
        ink: (t) => (t < 0.4 ? pale : blend(shade, stave, 0.2)),
      },
    );
    for (const [a, b] of [
      [0.16, 0.3],
      [0.66, 0.82],
    ])
      turned(s, line(0.0045, a, b), 12, { stuff: "stone", m: at, ink: () => iron });
    return l;
  },
});
/** 井沿只有石头、砖几种砌法 */
const SKIN: WallSpec = {
    at: "block",
    name: "井沿的料",
    kinds: ["block", "rubble", "brick"],
    tint: { stone: "stone" },
    size: { rock: { min: 0.1, max: 0.3, at: 0.18 }, course: { at: 0.082 } },
  },
  COVER: CoverSpec = {
    at: "tile",
    size: 0.24,
    thick: 0.085,
    range: [0.16, 0.36],
    when: { key: "frame", is: ["roof", "cone"] },
  };
const tiles = (v: Values) => coverPieces(coverOf(v, COVER), rad(v, "pitch"));
const build = (v: Values, look: number): Build => {
  const r = dice(look * 43 + 3),
    R = num(v, "wide") / 2,
    H = num(v, "ring"),
    pitch = rad(v, "pitch"),
    skin = wallOf(v, SKIN),
    { half, rise, top, beam } = ropeOf(v),
    thick = 0.028,
    g = {
      half,
      eave: top - rise,
      front: R + 0.17,
      back: -R - 0.17,
      over: 0.12,
      pitch,
      flare: 0.12,
      sag: 0.018,
    },
    wood = woodInk(str(v, "wood")),
    { stone } = skin,
    roof = gabled(coverOf(v, COVER), {
      g,
      seed: look,
      left: 21,
      board: thick,
      wood,
      nu: [5, 2, 2],
      nt: [4, 2, 2],
    }),
    { right, ridge } = roof,
    /** 井架：双坡、圆锥小顶、只有一道弯梁 */ frame = str(v, "frame"),
    hoopR = R + 0.2,
    skirt = dome({
      eave: Math.max(top - rise - 0.02, H + 0.46),
      wide: hoopR,
      deep: hoopR,
      square: 2,
      rise: hoopR * Math.tan(pitch) * 0.92,
      round: -0.1,
    }),
    cone = domed(coverOf(v, COVER), {
      skin: skirt,
      seed: look,
      board: thick,
      wood,
      nu: [26, 16, 12],
      nt: [4, 3, 3],
    }),
    wall = 0.115,
    way = look % 2 ? 1 : -1;
  return {
    parts: [
      ...(frame === "roof" ? roof.puts : frame === "cone" ? cone.puts : []),
      /* 桶排在瓦后面 */
      { piece: LOOKS + tiles(v).length, m: place([0.03, beam, 0]), joint: "hang" as const },
    ].map((p) => ({ ...p, m: TURN.clone().multiply(p.m) })),
    feet: ringPlot(R + 0.03, BARE),
    blocks: [{ t: "post", x: 0, z: 0, r: R + 0.03, top: H + 0.07 }],
    hem: [hemRing(R + 0.05)],
    lamps: [],
    *body(into, detail, leafy) {
      const l = lump(),
        s = l.solid,
        dark = mortar(stone),
        far = detail === 2;
      s.zone = "wall";
      loft(
        s,
        [-0.2, 0, H].map((y) => hoop(R - 0.006, y, far ? 10 : 24)),
        {
          ...(skin.kind === "block"
            ? {
                stuff: far ? ("stone" as const) : ("mortar" as const),
                ink: () => (far ? ink(stone.base) : dark),
              }
            : backing(skin, H, detail)),
          lid: far,
        },
      );
      if (far) {
        const c = blend(ink(stone.base), ink(stone.light), 0.4);
        loft(
          s,
          [H, H + 0.07].map((y) => hoop(R + 0.05, y, 10)),
          { stuff: "stone", ink: () => c, lid: true },
        );
        loft(
          s,
          [H + 0.071, H + 0.072].map((y) => hoop(R - wall, y, 8)),
          { stuff: "stone", ink: () => dark, lid: true, open: () => 0.3 },
        );
      } else {
        if (skin.kind !== "block")
          yield* ringed(s, skin, {
            radius: (y) => R + 0.02 * (1 - y / H),
            even: R,
            y0: -0.04,
            top: H,
            seed: look + 9,
            detail,
            open: (y) => 0.6 + 0.4 * smooth(0, 0.18, y),
          });
        else
          courses(s, {
            wrap: drum((y) => R + 0.02 * (1 - y / H), 0),
            x0: 0,
            x1: Math.PI * 2 * R,
            y0: -0.04,
            y1: H,
            size: num(v, "rock"),
            joint: skin.joint,
            colours: stone,
            seed: look + 9,
            detail,
            lift: 0.028,
            open: (_, y) => 0.6 + 0.4 * smooth(0, 0.18, y),
          });
        /* 压顶：一圈扇形的大石块 */
        const out = R + 0.05,
          n = Math.max(7, Math.round((Math.PI * 2 * out) / 0.23)),
          lay = rim(out, H - 0.005, out);
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * out * (i + (r() - 0.5) * 0.16)) / n + 0.003,
            b = (Math.PI * 2 * out * (i + 1 + (r() - 0.5) * 0.02)) / n - 0.003,
            m = (a + b) / 2,
            deep = wall + 0.065,
            p: XY[] = [
              [a, 0],
              [m, -0.006],
              [b, 0],
              [b, deep],
              [m, deep],
              [a, deep],
            ];
          slab(s, lay, {
            ...rockPaint(stone, r(), 0.35),
            rim: detail ? p : nick(p, 0.02),
            thick: 0.075 + r() * 0.008,
            bevel: 0.0075,
            puff: 0.004,
            soft: 0.16,
            seed: i + 60,
          });
        }
        /* 井里：一圈暗石头，底下一汪水 */
        const inner = R - wall;
        loft(
          s,
          [0.03, H * 0.5, H + 0.03].map((y) => hoop(inner, y, 20)),
          {
            stuff: "stone",
            inward: true,
            ink: () => ink(stone.shade).multiplyScalar(0.85),
            open: (p) => 0.15 + 0.6 * smooth(0, H, p.y),
          },
        );
        loft(s, [hoop(inner, H * 0.42, 16), hoop(inner * 0.99, H * 0.42 + 0.001, 16)], {
          stuff: "plaster",
          lid: true,
          ink: () => ink("#5f97a0"),
          open: () => 0.7,
        });
      }
      if (frame === "roof") yield* roof.body(l, detail);
      else if (frame === "cone") {
        yield* cone.body(l, detail);
        finial(
          s,
          [0, spireAt(coverOf(v, COVER), skirt.at(0, 0.999).y - 0.015), 0],
          0.055,
          "ball",
          wood,
          detail,
        );
      }
      s.zone = "trim";
      const P = R - 0.03;
      if (frame === "arch")
        /* 一根弯木头跨在井口上，桶就挂在弯梁底下 */
        limb(
          {
            path: Array.from({ length: 9 }, (_, i) => {
              const a = (i / 8) * Math.PI;
              return vec(0, H + 0.02 + (beam + 0.03 - H) * Math.sin(a) ** 0.62, -Math.cos(a) * P);
            }),
            radius: (t) => 0.042 - 0.008 * Math.sin(t * Math.PI),
            around: far ? 5 : 8,
            rows: far ? 8 : 20,
            cap: true,
            colours: wood,
            seed: look + 5,
          },
          s,
        );
      if (frame === "cone") {
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2,
            [x, z] = [Math.sin(a) * P, Math.cos(a) * P];
          timber(s, [vec(x, H + 0.02, z), vec(x, skirt.under(x, z) - 0.02, z)], {
            wide: 0.082,
            tall: 0.082,
            colours: wood,
            seed: look + k + 5,
            bevel: far ? 0 : undefined,
          });
        }
        if (!far)
          for (const q of [0, 1])
            timber(
              s,
              [-1, 1].map((e) => {
                const [x, z] = q ? [e * P, 0] : [0, e * P];
                return vec(x * 1.12, skirt.under(x, z) - 0.06, z * 1.12);
              }),
              { wide: 0.05, tall: 0.055, colours: wood, seed: look + q + 9 },
            );
      }
      if (on(v, "pots") && !far)
        for (const a of [0.7, 2.5, 5.2])
          potted(
            l,
            vec(Math.sin(a) * (R - 0.02), H + 0.072, Math.cos(a) * (R - 0.02)),
            0.95,
            ["#ee9fae", "#f0c25c", "#e6806a"][(look + Math.round(a)) % 3],
            look + Math.round(a * 9),
            detail,
          );
      for (const e of frame === "roof" ? [1, -1] : []) {
        const z = e * P;
        timber(s, [vec(0, H + 0.02, z), vec(0, ridge - 0.05, z)], {
          wide: 0.105,
          tall: 0.1,
          colours: wood,
          seed: look + e + 5,
        });
        if (far) continue;
        /* 横担和两根斜撑，托住两边的坡 */
        const y = right.y(half) - 0.055;
        timber(s, [vec(-half - 0.03, y, z), vec(half + 0.03, y, z)], {
          wide: 0.055,
          tall: 0.05,
          colours: wood,
          seed: look + e + 8,
        });
        for (const x of [1, -1])
          timber(s, [vec(x * 0.03, y - 0.13, z), vec(x * half * 0.72, y - 0.01, z)], {
            wide: 0.04,
            tall: 0.04,
            colours: wood,
            seed: look + e * 2 + x + 12,
          });
      }
      if (far) {
        into.add(s, TURN);
        leafy.add(l.leafy, TURN);
        return;
      }
      if (frame === "arch") {
        into.add(s, TURN);
        leafy.add(l.leafy, TURN);
        return;
      }
      /* 辘轳：一根圆木横在两柱之间，中间缠着绳子，一头伸出去是摇把 */
      const round = (
          z0: number,
          z1: number,
          line: XY[],
          colours: { base: T.Color; light: T.Color },
          stuff: "wood" | "plaster",
          around: number,
        ) =>
          turned(
            s,
            line.map(([a, t]) => [a, z0 + (z1 - z0) * t]),
            around,
            {
              stuff,
              m: new T.Matrix4()
                .makeTranslation(0, beam, 0)
                .multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
              ink: (_, n) => blend(colours.base, colours.light, smooth(-0.4, 0.8, n.z * -1)),
            },
          ),
        log = { base: ink(wood.base), light: ink(wood.light) };
      round(
        -P - 0.07,
        P + 0.07,
        [
          [0, 0],
          [0.026, 0],
          [0.026, 1],
          [0, 1],
        ],
        log,
        "wood",
        9,
      );
      /* 绳子一圈挨一圈地绕着 */
      rope(
        {
          path: (t) => vec(Math.cos(t * 31.4) * 0.041, beam + Math.sin(t * 31.4) * 0.041, (t - 0.5) * 0.15),
          r: 0.0165,
          rows: 60,
          colour: ROPE,
          detail: detail ? 2 : 1,
        },
        s,
      );
      const zc = way * (P + 0.075);
      limb(
        {
          path: [
            vec(0, beam, zc),
            vec(0.02, beam - 0.05, zc),
            vec(0.05, beam - 0.105, zc),
            vec(0.055, beam - 0.115, zc + way * 0.03),
            vec(0.055, beam - 0.115, zc + way * 0.09),
          ],
          radius: () => 0.013,
          around: 6,
          rows: 9,
          cap: true,
          colours: wood,
        },
        s,
      );
      into.add(s, TURN);
      leafy.add(l.leafy, TURN);
    },
  };
};
export const well = house({
  id: "well",
  name: "石头水井",
  staging: { as: ["near", "mid"], mood: ["village", "farm", "town", "ruin"], wide: 0.6 },
  knobs: [
    roams(metres("wide", "井口多宽", 0.5, 1.2, 0.72, 0.02), [0.6, 0.98]),
    roams(metres("ring", "井沿多高", 0.2, 0.7, 0.38, 0.01), [0.27, 0.56]),
    {
      t: "sel",
      key: "frame",
      name: "井架",
      zone: "trim",
      at: "roof",
      options: [
        ["roof", "双坡小顶"],
        ["cone", "圆锥小顶"],
        ["arch", "一道弯梁"],
      ],
      roam: ["roof", "cone", "arch", "roof", "cone"],
    },
    roams(metres("tall", "屋脊多高", 0.8, 1.7, 1.08, 0.02), [0.98, 1.4]),
    roams(metres("roof-wide", "屋顶多深", 0.5, 1.2, 0.8, 0.02), [0.68, 1.02]),
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    roams(steep(37), [28, 52]),
    roams(metres("rope", "桶放下去多少", -0.15, 0.3, 0, 0.01), [-0.12, 0.12]),
    { t: "tog", key: "pots", name: "井沿上的花盆", zone: "flower", at: false, roam: 0.4 },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => [...tiles(v), pail(v)],
});

export default well;
