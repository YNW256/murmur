import * as T from "three";
import { blend, dice, ink, lump, place, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import {
  num,
  on,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { lantern, steps } from "./bits";
import { housed, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  colour,
  fence,
  house,
  lampAt,
  LOOKS,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  type Build,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox, hemRing } from "./hem";
import { capOver, dome } from "./roof";
import { flat, slab, timber, turned, vec, type XY } from "./slab";
import { block, boards, SIDES, woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    kinds: ["board", "lap", "plaster", "timber"],
    tint: { board: "wall", stone: "stone" },
    size: { board: { at: 0.11 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.24, thick: 0.1, cool: true, dye: { roof: "#8a97a0" } };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "wide") + 0.5, d: num(v, "deep") + 0.5, pitch: rad(v, "pitch") });
/** 暖帘：门口挂着的布，下半截分成几片，中间那片画着三道热气 */
const noren = (
  into: Solid,
  o: {
    x: number;
    z: number;
    y: number;
    wide: number;
    drop: number;
    colour: string;
    seed: number;
    detail: Detail;
  },
) => {
  const { x, z, y, wide: w, drop, detail } = o,
    far = detail === 2,
    c = ink(o.colour),
    pale = blend(c, ink("#fff6e6"), 0.4),
    cream = ink("#fbf1df"),
    n = 3,
    wrap = flat([x, 0, z], 0),
    r = dice(o.seed + 3);
  into.as("open", () => {
    timber(into, [vec(x - w / 2 - 0.05, y + 0.012, z), vec(x + w / 2 + 0.05, y + 0.012, z)], {
      wide: 0.024,
      tall: 0.024,
      colours: woodInk("#c39a74"),
      seed: 2,
      bevel: far ? 0 : undefined,
    });
    for (let i = 0; i < n; i++) {
      const a = -w / 2 + (w * i) / n + 0.006,
        b = -w / 2 + (w * (i + 1)) / n - 0.006,
        low = y - drop * r.of(0.94, 1.03),
        sway = (i - 1) * 0.012;
      slab(into, wrap, {
        stuff: "plaster",
        face: blend(c, pale, r() * 0.14),
        edge: pale,
        rim: [
          [a + sway, low],
          [b + sway, low + 0.008],
          [b, y],
          [a, y],
        ],
        from: -0.004,
        thick: 0.01,
        bevel: 0,
        back: true,
        puff: 0.006,
      });
    }
    if (far) return;
    /* 一汪水上三道热气，白的 */
    const stroke = (line: XY[], k: number) => {
        for (let i = 0; i + 1 < line.length; i++) {
          const [p, q] = [line[i], line[i + 1]],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
            nx = (-(q[1] - p[1]) / l) * k,
            ny = ((q[0] - p[0]) / l) * k;
          slab(into, wrap, {
            stuff: "plaster",
            face: cream,
            rim: [
              [p[0] - nx, p[1] - ny],
              [q[0] - nx, q[1] - ny],
              [q[0] + nx, q[1] + ny],
              [p[0] + nx, p[1] + ny],
            ],
            from: 0.01,
            thick: 0.004,
            bevel: 0,
            flat: true,
          });
        }
      },
      m = y - drop * 0.56,
      s = drop * 0.32;
    stroke(
      Array.from({ length: 9 }, (_, i): XY => [
        Math.cos(Math.PI * (1 + i / 8)) * s,
        m - s * 0.2 + Math.sin(Math.PI * (1 + i / 8)) * s * 0.5,
      ]),
      s * 0.11,
    );
    for (const k of [-0.44, 0, 0.44])
      stroke(
        Array.from({ length: 6 }, (_, i): XY => [
          s * (k + 0.1 * Math.sin((i / 5) * 6.3)),
          m + s * (-0.16 + (i / 5) * (k ? 0.72 : 0.94)),
        ]),
        s * 0.075,
      );
  });
};
/** 温泉小屋：青瓦木墙的矮屋子，门口垂着暖帘；屋边一池冒着热气的水，围着一圈大石头，竹筒里淌着泉水 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "wide"),
    D = num(v, "deep"),
    floor = num(v, "floor"),
    H = floor + num(v, "tall"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = { ...fitOf(v, skin), stone: undefined, sill: undefined },
    { stone, wood } = skin,
    boardy = skin.kind === "board",
    over = num(v, "over"),
    pitch = rad(v, "pitch"),
    way = look % 2 ? -1 : 1,
    /* 池子在屋子的一侧，屋子往另一边挪，合起来还在正中 */
    pool = num(v, "pool") / 2,
    long = pool * 1.18,
    hx = -way * (pool * 0.92),
    px = hx + way * (W / 2 + pool + 0.18),
    pz = 0.12,
    short = Math.min(W, D) / 2 + over,
    ridge = Math.max(0.1, W / 2 + over - short * 0.9),
    skirt = dome({
      eave: H + 0.02,
      wide: W / 2 + over,
      deep: D / 2 + over,
      square: 8,
      rise: short * Math.tan(pitch),
      round: -0.22,
      ridge,
      droop: -num(v, "curl"),
    }),
    roof = domed(cover, {
      skin: skirt,
      seed: look + 5,
      board: 0.03,
      wood,
      nu: [44, 28, 12],
      nt: [5, 4, 3],
      ridge,
      ribs: { from: 0.94, curl: 0.05, thick: cover.unit * 0.23 },
    }),
    crest = skirt.at(0, 0.999).y,
    walls = SIDES(W, D).map((s) => s.wrap),
    doorW = Math.min(0.46, W * 0.36),
    doorH = Math.min(0.54, H - floor - 0.05),
    doorX = way * W * 0.14,
    winY = floor + (H - floor) * 0.58,
    base = { y: winY, kind: fit.pane ?? ("wide" as const), bare: boardy, lift: boardy ? 0.02 : 0.009 },
    panes: Pane[] = [
      { ...base, on: walls[0], side: 0, x: -way * W * 0.27, size: 0.2, seed: look },
      ...[1, 3].map((side) => ({ ...base, on: walls[side], side, x: 0, size: 0.2, seed: look + side })),
      { ...base, on: walls[2], side: 2, x: way * W * 0.1, size: 0.2, seed: look + 7 },
    ],
    lit = on(v, "lamp"),
    lampP = { x: hx + doorX - way * (doorW / 2 + 0.13), y: floor + doorH * 0.9, z: D / 2 + 0.11 },
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return {
          ...lampAt(hx + q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06),
          face: Math.atan2(q.N.x, q.N.z),
        };
      }),
      ...(lit ? [{ ...lampP, r: 0.7, colour: "#ffc06a", power: 1 }] : []),
    ],
    rocks = Array.from({ length: Math.round(num(v, "rocks")) }, (_, i) => {
      const all = Math.round(num(v, "rocks")),
        r = dice(look * 31 + i * 7 + 3),
        a = ((i + r.of(-0.16, 0.16)) / all) * Math.PI * 2;
      return {
        a,
        x: px + Math.sin(a) * (pool + 0.06),
        z: pz + Math.cos(a) * (long + 0.06),
        s: r.of(0.82, 1.24),
        seed: look * 40 + i,
      };
    }),
    yardZ = pz - long - 0.2;
  return {
    parts: [
      ...roof.puts,
      ...(cover.form
        ? capOver([vec(-ridge - 0.04, crest, 0), vec(ridge + 0.04, crest, 0)], {
            size: cover.size,
            form: cover.form,
            seed: look + 6,
            base: LOOKS,
            pitch: 0.7,
          })
        : []),
    ].map((p) => ({ ...p, m: new T.Matrix4().makeTranslation(hx, 0, 0).multiply(p.m) })),
    feet: [
      ...plot(W + 0.06, D + 0.06, BARE, { x: doorX, z: D / 2 + 0.24, r: doorW * 0.6 }).map((f) => ({
        ...f,
        x: f.x + hx,
      })),
      {
        x: px,
        z: pz,
        rx: pool + 0.16,
        rz: long + 0.16,
        bare: 0.14,
        lush: LOWER,
        dark: 0.4,
        hull: "round" as const,
      },
      { x: px, z: pz, rx: pool * 0.9, rz: long * 0.9, bare: 0, dark: 0.3 } as Foot,
    ],
    blocks: [
      ...fence(W, D, H).map((b) => ({ ...b, x: b.x + hx })),
      ...rocks.map((r): Block => ({ t: "ball", x: r.x, y: 0.06, z: r.z, r: 0.13 })),
    ],
    hem: [
      hemBox(W + 0.07, D + 0.07, [{ x: hx + doorX, z: D / 2, r: doorW / 2 + 0.12 }], [hx, 0]),
      hemRing(Math.max(pool, long) + 0.22, [{ x: hx + (way * W) / 2, z: pz, r: long * 0.9 }], [px, pz]),
    ],
    lamps,
    /* 池面上几缕热气 */
    vents: on(v, "steam")
      ? [
          { x: px - pool * 0.3, y: 0.14, z: pz + long * 0.24, r: 0.1 },
          { x: px + pool * 0.32, y: 0.14, z: pz - long * 0.3, r: 0.1 },
        ]
      : undefined,
    *body(into, detail, leafy) {
      const far = detail === 2,
        bevel = far ? 0 : undefined,
        one = lump(),
        s = one.solid;
      /* 屋子：矮矮的石基、木墙 */
      s.zone = "base";
      for (const { yaw, long: L, wrap } of SIDES(W + 0.08, D + 0.08)) {
        const n = far ? 1 : Math.max(2, Math.round(L / 0.36));
        for (let i = 0; i < n; i++) {
          const f = wrap(L * ((i + 0.5) / n - 0.5), 0);
          block(
            s,
            place([f.o.x - f.N.x * 0.06, floor / 2 - 0.05, f.o.z - f.N.z * 0.06], yaw),
            [(L / n) * 0.985, floor + 0.1, 0.16],
            stone,
            look * 5 + i + Math.round(yaw * 7),
            {
              detail: far ? 2 : 1,
              chop: 0.03,
            },
          );
        }
      }
      s.zone = "wall";
      yield* housed(s, skin, {
        w: W,
        d: D,
        from: floor - 0.01,
        top: (x, z) => skirt.under(x, z) - 0.03,
        eave: H,
        holes: holesOf(fit, panes, { x: doorX, half: doorW / 2 + 0.03, y0: 0, y1: floor + doorH + 0.02 }),
        thick: 0.076,
        seed: look + 2,
        detail,
      });
      yield;
      yield* roof.body(one, detail);
      /* 门洞：里头暗暗的，上半截挂着暖帘 */
      s.zone = "open";
      const lift = boardy ? 0.02 : fit.lift,
        front = flat([doorX, floor, D / 2 + lift], 0);
      slab(s, front, {
        stuff: "wood",
        face: ink("#6a5146"),
        rim: [
          [-doorW / 2, 0],
          [doorW / 2, 0],
          [doorW / 2, doorH],
          [-doorW / 2, doorH],
        ],
        from: 0.001,
        thick: 0.006,
        bevel: 0,
        thin: true,
        open: (_, y) => 0.75 - 0.3 * (y / doorH),
      });
      for (const q of [-1, 1])
        timber(
          s,
          [
            vec(doorX + q * (doorW / 2 + 0.02), floor - 0.02, D / 2 + lift + 0.012),
            vec(doorX + q * (doorW / 2 + 0.02), floor + doorH + 0.02, D / 2 + lift + 0.012),
          ],
          { wide: 0.05, tall: 0.05, colours: wood, seed: look + q, bevel },
        );
      timber(
        s,
        [
          vec(doorX - doorW / 2 - 0.08, floor + doorH + 0.03, D / 2 + lift + 0.014),
          vec(doorX + doorW / 2 + 0.08, floor + doorH + 0.03, D / 2 + lift + 0.014),
        ],
        { wide: 0.055, tall: 0.056, colours: wood, seed: look + 4, bevel },
      );
      noren(s, {
        x: doorX,
        z: D / 2 + lift + 0.05,
        y: floor + doorH - 0.02,
        wide: doorW - 0.02,
        drop: doorH * 0.5,
        colour: String(v.cloth),
        seed: look,
        detail,
      });
      glaze(one, fit, panes, { wood, detail, seed: look });
      into.add(s, place([hx, 0, 0]));
      leafy.add(one.leafy, place([hx, 0, 0]));
      yield;
      steps(into, {
        x: hx + doorX,
        z: D / 2 + 0.03,
        wide: doorW + 0.12,
        tall: Math.max(0.07, floor - 0.01),
        count: Math.max(1, Math.round(floor / 0.1)),
        tread: 0.13,
        colours: stone,
        seed: look + 3,
        detail,
      });
      if (lit) lantern(into, [lampP.x, lampP.y, lampP.z], { wood, seed: look, detail, back: 0.1, s: 1.05 });
      /* 池子：一圈大石头，水面比地高一点 */
      into.zone = "water";
      const water = ink(String(v.water)),
        rim = blend(water, ink("#ffffff"), 0.5),
        deep = blend(water, ink("#4f8f96"), 0.4),
        n = far ? 12 : 28,
        level = 0.075,
        ringAt = (k: number, tone: T.Color, up = 0) =>
          Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            return into.put(
              {
                p: [px + Math.sin(a) * pool * k, level + up, pz + Math.cos(a) * long * k],
                n: [0, 1, 0],
                ink: tone,
                skin: [Math.sin(a) * k, Math.cos(a) * k],
              },
              "plaster",
              6,
            );
          });
      into.cut();
      const hub = into.put({ p: [px, level, pz], n: [0, 1, 0], ink: deep, skin: [0, 0] }, "plaster", 6),
        a0 = ringAt(0.55, blend(deep, water, 0.5)),
        a1 = ringAt(0.84, water),
        a2 = ringAt(0.9, rim),
        a3 = ringAt(1.06, rim);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        into.tri(hub, a0[i], a0[j]);
        into.quad(a0[i], a1[i], a1[j], a0[j]);
        into.quad(a1[i], a2[i], a2[j], a1[j]);
        into.quad(a2[i], a3[i], a3[j], a2[j]);
      }
      /* 几圈水纹 */
      if (!far)
        for (const [x, z, r0] of [
          [-0.2, 0.32, 0.12],
          [0.28, -0.24, 0.16],
        ])
          turned(
            into,
            [
              [r0, level + 0.002],
              [r0 - 0.012, level + 0.0025],
            ],
            18,
            { stuff: "plaster", m: place([px + x * pool, 0, pz + z * long]), ink: () => rim },
          );
      yield;
      into.zone = "base";
      for (const [i, q] of rocks.entries())
        block(
          into,
          place([q.x, 0.03, q.z], q.a + 0.2, 1, 0, (dice(q.seed)() - 0.5) * 0.24),
          [((Math.PI * 2 * (pool + long)) / 2 / rocks.length) * 1.06, 0.24 * q.s, 0.2 * q.s],
          stone,
          q.seed,
          { detail: far ? 2 : i % 2 ? 1 : 0, chop: 0.055 },
        );
      yield;
      into.zone = "trim";
      /* 竹筒引水：一根斜插的竹子，水从口上挂下来 */
      if (on(v, "spout")) {
        const a = way > 0 ? 2.5 : -2.5,
          P = (r: number, y: number) => vec(px + Math.sin(a) * (pool + r), y, pz + Math.cos(a) * (long + r)),
          bamboo = { base: "#a9b069", light: "#d3d79a", shade: "#7d8a55" };
        limb(
          {
            path: [P(0.14, -0.05), P(0.14, 0.24), P(0.14, 0.44)],
            radius: () => 0.034,
            around: far ? 5 : 10,
            rows: far ? 1 : 4,
            cap: true,
            colours: bamboo,
            seed: 3,
          },
          into,
        );
        limb(
          {
            path: [P(0.24, 0.4), P(0.06, 0.35), P(-0.14, 0.3)],
            radius: () => 0.028,
            around: far ? 5 : 10,
            rows: far ? 1 : 4,
            cap: true,
            colours: bamboo,
            seed: 4,
          },
          into,
        );
        if (!far) {
          for (const [r, y] of [
            [0.14, 0.12],
            [0.14, 0.3],
          ])
            turned(
              into,
              [
                [0.034, y - 0.008],
                [0.041, y],
                [0.034, y + 0.008],
              ],
              10,
              { stuff: "wood", m: place([P(r, 0).x, 0, P(r, 0).z]), ink: () => ink("#c4ca8a") },
            );
          const e = P(-0.15, 0.29);
          limb(
            {
              path: [e, e.clone().add(vec(0, -0.08, 0)), vec(e.x, level - 0.01, e.z)],
              radius: (t) => 0.014 + 0.008 * t,
              around: 6,
              rows: 5,
              colours: { base: "#cfe9ea", light: "#f4fbfb", shade: "#a9d3d6" },
              stuff: "plaster",
            },
            into,
          );
        }
      }
      /* 池边一只木盆，搭着一条毛巾 */
      if (on(v, "tub") && !far) {
        const a = way * 0.5,
          at: [number, number, number] = [
            px + Math.sin(a) * (pool + 0.34),
            0,
            pz + Math.cos(a) * (long + 0.3),
          ],
          pale = woodInk("#d8b48a");
        turned(
          into,
          [
            [0.066, 0],
            [0.084, 0.07],
            [0.074, 0.071],
            [0.062, 0.02],
            [0, 0.018],
          ],
          16,
          {
            stuff: "wood",
            crisp: true,
            m: place(at),
            ink: (_, q) => blend(ink(pale.base), ink(pale.light), 0.3 + 0.5 * Math.max(0, q.y)),
          },
        );
        turned(
          into,
          [
            [0.0755, 0.026],
            [0.079, 0.026],
            [0.081, 0.038],
            [0.0775, 0.038],
          ],
          16,
          { stuff: "wood", crisp: true, m: place(at), ink: () => ink("#b98a63") },
        );
        timber(
          into,
          [
            vec(at[0] - 0.09, 0.076, at[2] + 0.03),
            vec(at[0], 0.088, at[2] + 0.02),
            vec(at[0] + 0.09, 0.076, at[2] + 0.01),
          ],
          {
            wide: 0.06,
            tall: 0.014,
            bevel: 0.003,
            colours: { base: "#f4ece0", light: "#ffffff", shade: "#ddd0c4" },
            seed: 3,
          },
        );
      }
      /* 后面一道竹篱挡着：竖着一排竹竿，两道横的 */
      if (on(v, "screen")) {
        const w = pool * 2 + 0.3,
          m = far ? 1 : Math.round(w / 0.075),
          tall = 0.56;
        if (far)
          timber(into, [vec(px - w / 2, tall / 2, yardZ), vec(px + w / 2, tall / 2, yardZ)], {
            wide: 0.03,
            tall,
            bevel: 0,
            colours: { base: "#c2b67c", light: "#c2b67c", shade: "#c2b67c" },
            seed: 3,
          });
        else
          boards(into, flat([px, 0, yardZ], 0), {
            x0: -w / 2,
            x1: w / 2,
            y0: -0.05,
            top: (x) => tall + 0.02 * Math.sin(x * 21),
            wide: w / m,
            colours: { base: "#c5b87e", light: "#e2d6a2", shade: "#9a9464" },
            seed: look + 5,
            detail,
          });
        if (!far)
          boards(into, flat([px, 0, yardZ - 0.004], Math.PI), {
            x0: -w / 2,
            x1: w / 2,
            y0: -0.05,
            top: (x) => tall + 0.02 * Math.sin(-x * 21),
            wide: w / m,
            colours: { base: "#c5b87e", light: "#e2d6a2", shade: "#9a9464" },
            seed: look + 6,
            detail,
          });
        for (const y of [0.16, 0.44])
          timber(into, [vec(px - w / 2 - 0.03, y, yardZ + 0.03), vec(px + w / 2 + 0.03, y, yardZ + 0.03)], {
            wide: 0.03,
            tall: 0.036,
            colours: wood,
            seed: look + 8,
            bevel,
          });
        for (const q of [-1, 1])
          timber(
            into,
            [vec(px + q * (w / 2 + 0.01), -0.05, yardZ), vec(px + q * (w / 2 + 0.01), tall + 0.08, yardZ)],
            { wide: 0.055, tall: 0.055, colours: wood, seed: look + q + 11, bevel },
          );
      }
    },
  };
};
export const onsen = house({
  id: "onsen",
  name: "温泉小屋",
  staging: { as: ["hero"], mood: ["east", "winter", "valley"], wide: 1.5 },
  rock: { wear: 0.8, flake: 1.1 },
  knobs: [
    roams(metres("wide", "多宽", 0.9, 2, 1.3, 0.02), [1.14, 1.6]),
    roams(metres("deep", "多深", 0.7, 1.6, 1.02, 0.02), [0.9, 1.24]),
    roams(metres("tall", "墙多高", 0.5, 1, 0.66, 0.02), [0.6, 0.8]),
    roams(metres("floor", "台子多高", 0.04, 0.3, 0.12, 0.01), [0.08, 0.2]),
    { ...metres("pool", "池子多大", 0.6, 1.6, 0.96, 0.02), zone: "water", roam: [0.82, 1.2] } as Knob,
    {
      ...metres("rocks", "池边几块石头", 7, 18, 11, 1),
      u: undefined,
      d: 0,
      zone: "base",
      roam: [9, 14],
    } as Knob,
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    roams(steep(34, 24, 50), [28, 44]),
    { ...metres("over", "屋檐伸多远", 0.1, 0.4, 0.24, 0.01), roam: [0.19, 0.31] } as Knob,
    { ...metres("curl", "檐角翘多高", 0, 0.24, 0.07, 0.01), zone: "roof", roam: [0.02, 0.15] } as Knob,
    ...fitKnobs({ pane: "wide", panes: ["wide", "wide", "square", "round"] }),
    { t: "tog", key: "steam", name: "池上的热气", zone: "water", at: true },
    { t: "tog", key: "spout", name: "竹筒引水", zone: "water", at: true, roam: 0.8 },
    { t: "tog", key: "screen", name: "池后的竹篱", zone: "trim", at: true, roam: 0.7 },
    { t: "tog", key: "tub", name: "池边的木盆", zone: "trim", at: true, roam: 0.75 },
    { t: "tog", key: "lamp", name: "门口的灯", at: true, roam: 0.85 },
    roams({ ...colour("water", "池水", "#9fd4cf"), zone: "water" }, [
      "#9fd4cf",
      "#9fd4cf",
      "#a9d6e0",
      "#c6dfd0",
      "#d9dcc0",
    ]),
    roams({ ...colour("cloth", "暖帘", "#5f7f96"), zone: "open" }, [
      "#5f7f96",
      "#b5695a",
      "#6f8f7c",
      "#8a6f8c",
    ]),
    { ...colour("wall", "墙板", "#b08263"), needs: { key: "skin", is: ["board"] } },
    colour("stone", "石头", STONE),
    colour("wood", "木头", "#9a6d53"),
  ],
  dyes: { wall: "boards", roof: null },
  styles: [
    { name: "草顶汤屋", values: { cover: "straw" }, wild: 1 },
    { name: "筒瓦汤屋", values: { cover: "pan", skin: "plaster" }, wild: 1 },
    { name: "木瓦汤屋", values: { cover: "shake", skin: "timber" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), 0.7),
});

export default onsen;
