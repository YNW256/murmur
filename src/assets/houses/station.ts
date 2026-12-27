import { blend, ink, lump, place, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { potted } from "../scenes/common";
import { lantern, steps } from "./bits";
import { housed, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  BUILT,
  colour,
  house,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
  type Build,
} from "./common";
import { coverKnobs, coverOf, coverPieces, gabled, type CoverSpec } from "./cover";
import { dial } from "./crowns";
import { dormer } from "./extras";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { quarter } from "./homestead";
import { box, disc, flat, slab, timber, vec, wooden, type XY } from "./slab";
import { block, boards, SIDES, woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    name: "候车棚的墙",
    kinds: ["board", "lap", "brick", "plaster"],
    tint: { board: "wall", stone: "stone" },
    size: { board: { at: 0.12 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.24, thick: 0.08 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "deep") + 0.5, d: num(v, "wide") + 0.3, pitch: rad(v, "pitch") });
/** 站牌：不写字。一道色带、一个圆点，两根柱子撑着；或者一根高杆挑着圆牌 */
const nameplate = (
  into: Solid,
  o: {
    x: number;
    z: number;
    floor: number;
    yaw: number;
    wide: number;
    colour: string;
    kind: string;
    wood: WoodInk;
    seed: number;
    detail: Detail;
  },
) =>
  into.as("trim", () => {
    const { detail, wide: w } = o,
      far = detail === 2,
      one = lump().solid,
      cream = ink("#fbf1df"),
      band = ink(o.colour),
      bevel = far ? 0 : undefined;
    if (o.kind === "round") {
      timber(one, [vec(0, -0.02, 0), vec(0, 0.92, 0)], {
        wide: 0.042,
        tall: 0.042,
        colours: o.wood,
        seed: o.seed,
        bevel,
      });
      for (const s of [1, -1]) {
        const wrap = flat([0, 0.86, s * 0.014], s > 0 ? 0 : Math.PI),
          n = far ? 10 : 24;
        slab(one, wrap, {
          stuff: "plaster",
          face: band,
          edge: blend(band, cream, 0.4),
          rim: disc(0.15, n),
          thick: 0.018,
          bevel: far ? 0 : 0.005,
        });
        slab(one, wrap, {
          stuff: "plaster",
          face: cream,
          rim: disc(0.112, n),
          from: 0.014,
          thick: 0.007,
          bevel: 0,
          thin: true,
        });
        slab(one, wrap, {
          stuff: "plaster",
          face: band,
          rim: disc(0.052, far ? 8 : 18),
          from: 0.02,
          thick: 0.008,
          bevel: 0,
        });
      }
    } else {
      for (const s of [-1, 1])
        timber(one, [vec(s * w * 0.42, -0.02, 0), vec(s * w * 0.42, 0.72, 0)], {
          wide: 0.044,
          tall: 0.044,
          colours: o.wood,
          seed: o.seed + s,
          bevel,
        });
      timber(one, [vec(-w / 2, 0.55, 0), vec(w / 2, 0.55, 0)], {
        wide: 0.03,
        tall: 0.25,
        colours: o.wood,
        seed: o.seed + 3,
        bevel,
      });
      timber(one, [vec(-w / 2 - 0.03, 0.7, 0), vec(w / 2 + 0.03, 0.7, 0)], {
        wide: 0.075,
        tall: 0.03,
        colours: o.wood,
        seed: o.seed + 4,
        bevel,
      });
      for (const s of [1, -1]) {
        const wrap = flat([0, 0, s * 0.015], s > 0 ? 0 : Math.PI),
          e = 0.024;
        slab(one, wrap, {
          stuff: "plaster",
          face: cream,
          rim: box(-w / 2 + e, w / 2 - e, 0.45, 0.652),
          thick: 0.006,
          bevel: 0,
        });
        slab(one, wrap, {
          stuff: "plaster",
          face: band,
          rim: box(-w / 2 + e, w / 2 - e, 0.478, 0.518),
          from: 0.005,
          thick: 0.004,
          bevel: 0,
        });
        if (!far) {
          slab(one, wrap, {
            stuff: "plaster",
            face: cream,
            rim: disc(0.03, 16, [0, 0.498]),
            from: 0.008,
            thick: 0.004,
            bevel: 0,
          });
          slab(one, wrap, {
            stuff: "plaster",
            face: band,
            rim: disc(0.018, 14, [0, 0.498]),
            from: 0.011,
            thick: 0.004,
            bevel: 0,
          });
          /* 站名：三个圆点，不写字 */
          for (const x of [-0.07, 0, 0.07])
            slab(one, wrap, {
              stuff: "plaster",
              face: ink("#7b6257"),
              rim: disc(0.019, 12, [x, 0.592]),
              from: 0.005,
              thick: 0.004,
              bevel: 0,
            });
        }
      }
    }
    into.add(one, place([o.x, o.floor, o.z], o.yaw));
  });
/** 小车站：石头砌边的站台，一座三面有墙的候车棚，前檐伸出来遮雨；棚里一条长凳，外头立着站牌、挂着钟 */
const build = (v: Values, look: number): Build => {
  /* 先按屋脊朝前搭：x 是进深（+x 朝着铁轨那边），z 是站台多长，最后转过来 */
  const D = num(v, "wide"),
    W = num(v, "deep"),
    floor = num(v, "floor"),
    H = floor + num(v, "tall"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin),
    { stone, wood } = skin,
    boardy = skin.kind === "board",
    pitch = rad(v, "pitch"),
    way = look % 2 ? -1 : 1,
    /* 站台比棚子长，多出来的一头立站牌 */
    ends = 0.5,
    slabL = D + 0.24 + ends,
    slabW = W + 0.5,
    sx = 0.1,
    sz = -way * (ends / 2),
    /* 候车棚的墙：背后一整面，两侧各一截 */
    bw = W * 0.62,
    bx = -W / 2 + bw / 2,
    walls = SIDES(bw, D).map((s) => s.wrap),
    winY = floor + (H - floor) * 0.6,
    panes: Pane[] = on(v, "window")
      ? [
          ...[-1, 1].map((s) => ({
            on: walls[3],
            side: 3,
            x: s * D * 0.22,
            y: winY,
            kind: fit.pane ?? ("square" as const),
            size: 0.2,
            seed: look + s,
            lift: boardy ? 0.02 : 0.011,
            bare: boardy,
          })),
        ]
      : [],
    over = num(v, "over"),
    roof = gabled(cover, {
      g: {
        half: W / 2,
        eave: H + 0.05,
        front: D / 2 + 0.17,
        back: -D / 2 - 0.17,
        over,
        pitch,
        flare: 0.14,
        sag: 0.02,
      },
      seed: look,
      board: 0.03,
      wood,
      nu: [6, 2, 2],
      nt: [5, 3, 2],
      barge: {
        face: D / 2,
        out: 0.158,
        drop: 0.055 / Math.cos(pitch),
        wide: 0.04,
        tall: 0.07,
        bends: [4, 2],
        seed: look + 63,
      },
    }),
    post = 0.075,
    px = W / 2 - 0.05,
    lit = on(v, "lamp"),
    lamps: Lamp[] = [
      ...(lit ? [{ x: W * 0.1, y: H - 0.2, z: 0, r: 1, colour: "#ffc873", power: 1.3 } as Lamp] : []),
    ],
    signZ = -way * (D / 2 + 0.36);
  return quarter({
    parts: roof.puts,
    feet: [
      ...plot(slabW, slabL, BARE).map((f) => ({ ...f, x: f.x + sx, z: f.z + sz })),
      {
        x: sx + slabW / 2 + 0.2,
        z: way * D * 0.18,
        rx: 0.3,
        rz: 0.17,
        yaw: Math.PI / 2,
        bare: 0.09,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
    ],
    blocks: [
      { t: "slab", x: sx, z: sz, rx: slabW / 2, rz: slabL / 2, yaw: 0, top: floor },
      ...[-0.36, -0.12, 0.12, 0.36].map((k): Block => ({
        t: "post",
        x: -W / 2 + 0.05,
        z: D * k,
        r: 0.14,
        top: H,
      })),
      ...[-1, 1].map((s): Block => ({ t: "post", x: px, z: s * (D / 2 - 0.05), r: 0.06, top: H })),
      { t: "post", x: W * 0.3, z: signZ, r: 0.08, top: floor + 0.7 },
    ],
    hem: [hemBox(slabW + 0.04, slabL + 0.04, [{ x: sx + slabW / 2, z: way * D * 0.18, r: 0.32 }], [sx, sz])],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        seed = look * 11;
      /* 站台：四周一圈石条，中间铺木板 */
      into.zone = "base";
      const edge = 0.15;
      for (const [yaw, long, off] of [
        [0, slabW, slabL / 2],
        [Math.PI, slabW, slabL / 2],
        [Math.PI / 2, slabL - edge * 2, slabW / 2],
        [-Math.PI / 2, slabL - edge * 2, slabW / 2],
      ] as const) {
        const n = far ? 1 : Math.max(2, Math.round(long / 0.42)),
          s = Math.sin(yaw),
          c = Math.cos(yaw);
        for (let i = 0; i < n; i++) {
          const x = long * ((i + 0.5) / n - 0.5),
            d = off - edge / 2;
          block(
            into,
            place([sx + s * d + c * x, floor / 2 - 0.04, sz + c * d - s * x], yaw),
            [(long / n) * 0.992, floor + 0.09, edge],
            stone,
            seed + i + Math.round(yaw * 9),
            {
              detail: far ? 2 : 1,
              chop: 0.02,
            },
          );
        }
      }
      if (far)
        timber(
          into,
          [vec(sx, floor - 0.03, sz - slabL / 2 + edge), vec(sx, floor - 0.03, sz + slabL / 2 - edge)],
          { wide: slabW - edge * 2, tall: 0.05, bevel: 0, colours: wood, seed },
        );
      else
        boards(
          into,
          (x, q) => ({
            o: vec(sx + q, floor - 0.022, sz + x),
            X: vec(0, 0, 1),
            Y: vec(1, 0, 0),
            N: vec(0, 1, 0),
          }),
          {
            x0: -slabL / 2 + edge,
            x1: slabL / 2 - edge,
            y0: -slabW / 2 + edge,
            top: () => slabW / 2 - edge,
            wide: 0.14,
            colours: wood,
            seed: seed + 4,
            detail,
          },
        );
      yield;
      into.zone = "wall";
      const one = lump();
      yield* housed(one.solid, skin, {
        w: bw,
        d: D,
        from: floor - 0.004,
        top: (x) => roof.right.y(Math.abs(x + bx)) - 0.04,
        eave: H,
        holes: holesOf(fit, panes),
        thick: 0.07,
        seed: look + 2,
        detail,
      });
      /* 朝着铁轨的那面敞着：盖一块深色，像往里凹进去 */
      const open = flat([bw / 2 + 0.034, 0, 0], Math.PI / 2),
        shadow = wooden(woodInk("#8a6c58"), 0.4);
      slab(one.solid, open, {
        stuff: "wood",
        face: blend(shadow.face, ink("#5c4a48"), 0.35),
        rim: box(-D / 2 + 0.1, D / 2 - 0.1, floor, H - 0.05),
        thick: 0.006,
        bevel: 0,
        thin: true,
        open: (_, y) => 0.5 + 0.2 * (1 - (y - floor) / (H - floor)),
      });
      glaze(one, { ...fit, stone: undefined }, panes, { wood, detail, seed: look });
      into.add(one.solid, place([bx, 0, 0]));
      leafy.add(one.leafy, place([bx, 0, 0]));
      yield;
      yield* roof.body(l, detail);
      into.zone = "trim";
      /* 前面几根柱子、一道梁、斜撑 */
      const cols = D > 1.5 ? [-1, 0, 1] : [-1, 1];
      for (const s of cols) {
        const z = s * (D / 2 - 0.05);
        timber(into, [vec(px, floor - 0.02, z), vec(px, H + 0.02, z)], {
          wide: post,
          tall: post,
          colours: wood,
          seed: seed + s + 5,
          bevel,
        });
        if (far) continue;
        block(into, place([px, floor + 0.03, z]), [0.13, 0.09, 0.13], stone, seed + s + 9, {
          detail: 1,
          chop: 0.014,
        });
        for (const q of [-1, 1])
          if (Math.abs(z + q * 0.16) < D / 2)
            timber(into, [vec(px, H - 0.17, z), vec(px, H - 0.01, z + q * 0.15)], {
              wide: 0.036,
              tall: 0.042,
              up: vec(1, 0, 0),
              colours: wood,
              seed: seed + s * 2 + q + 12,
            });
        timber(into, [vec(px, H - 0.17, z), vec(px + over * 0.7, roof.right.y(px + over * 0.7) - 0.06, z)], {
          wide: 0.036,
          tall: 0.042,
          up: vec(0, 0, 1),
          colours: wood,
          seed: seed + s + 16,
        });
      }
      timber(into, [vec(px, H + 0.025, -D / 2 - 0.1), vec(px, H + 0.025, D / 2 + 0.1)], {
        wide: 0.06,
        tall: 0.075,
        colours: wood,
        seed: seed + 20,
        bevel,
      });
      for (const s of [-1, 1])
        timber(into, [vec(-W / 2, H + 0.02, s * (D / 2 - 0.05)), vec(px, H + 0.02, s * (D / 2 - 0.05))], {
          wide: 0.05,
          tall: 0.06,
          colours: wood,
          seed: seed + s + 22,
          bevel,
        });
      /* 长凳：靠着棚里的墙 */
      const seat = bx + bw / 2 + 0.175,
        long = D * 0.62;
      timber(into, [vec(seat, floor + 0.2, -long / 2), vec(seat, floor + 0.2, long / 2)], {
        wide: 0.2,
        tall: 0.036,
        colours: wood,
        seed: seed + 30,
        bevel,
      });
      timber(into, [vec(seat - 0.105, floor + 0.36, -long / 2), vec(seat - 0.105, floor + 0.36, long / 2)], {
        wide: 0.026,
        tall: 0.1,
        colours: wood,
        seed: seed + 31,
        bevel,
      });
      if (!far)
        for (const s of [-1, 0, 1]) {
          timber(
            into,
            [
              vec(seat + 0.02, floor - 0.01, s * long * 0.42),
              vec(seat + 0.02, floor + 0.19, s * long * 0.42),
            ],
            { wide: 0.13, tall: 0.04, up: vec(0, 0, 1), colours: wood, seed: seed + s + 33 },
          );
          timber(
            into,
            [
              vec(seat - 0.1, floor + 0.18, s * long * 0.42),
              vec(seat - 0.105, floor + 0.42, s * long * 0.42),
            ],
            { wide: 0.03, tall: 0.036, colours: wood, seed: seed + s + 36 },
          );
        }
      yield;
      nameplate(into, {
        x: W * 0.3,
        z: signZ,
        floor,
        yaw: Math.PI / 2,
        wide: 0.52,
        colour: str(v, "band"),
        kind: str(v, "sign"),
        wood,
        seed: look,
        detail,
      });
      /* 钟：前坡正中开一个小山花，里头嵌着钟面 */
      if (on(v, "clock"))
        dormer(l, {
          y: (q) => roof.right.y(q) + cover.rise,
          at: W * 0.36,
          wide: 0.42,
          tall: 0.3,
          m: place([0, 0, 0], Math.PI / 2),
          wall: skin,
          cover,
          wood,
          glass: "",
          seed: look + 1,
          detail,
          face: (one, wrap, y, room) =>
            dial(one, wrap, { y, r: room * 0.36, stone, wood, seed: look, detail }),
        });
      yield;
      if (lit) {
        lantern(into, [W * 0.1, H - 0.2, 0], { wood, seed: look, detail, s: 1.15 });
        if (!far)
          timber(into, [vec(W * 0.1, H - 0.1, 0), vec(W * 0.1, roof.right.y(W * 0.1) - 0.05, 0)], {
            wide: 0.012,
            tall: 0.012,
            bevel: 0,
            colours: woodInk("#d3a57a"),
            seed: 4,
          });
      }
      if (on(v, "pots") && !far)
        for (const [z, k] of [
          [way * (D / 2 + 0.02), 1.5],
          [way * (D / 2 - 0.2), 1.15],
        ] as XY[])
          potted(
            l,
            vec(W / 2 + 0.12, floor - 0.005, z),
            k,
            ["#ee9fae", "#f0c25c", "#e6806a"][(look + Math.round(k * 9)) % 3],
            look + Math.round(k * 9),
            detail,
          );
      yield;
      if (floor > 0.09) {
        const s = lump().solid;
        steps(s, {
          x: 0,
          z: 0,
          wide: 0.5,
          tall: floor - 0.02,
          count: Math.max(1, Math.round(floor / 0.11)),
          tread: 0.12,
          colours: stone,
          seed: look + 3,
          detail,
        });
        into.add(s, place([sx + slabW / 2 - 0.02, 0, way * D * 0.18], Math.PI / 2));
      }
    },
  });
};
export const station = house({
  id: "station",
  name: "小车站",
  staging: { as: ["hero", "near"], mood: ["town", "village", "valley", "coast"], wide: 1.35 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1, 2.6, 1.56), [1.3, 2]),
    roams(metres("deep", "多深", 0.6, 1.4, 0.84, 0.02), [0.76, 1]),
    roams(metres("tall", "柱子多高", 0.6, 1.2, 0.84, 0.02), [0.78, 1]),
    roams(metres("floor", "台子多高", 0.06, 0.4, 0.17, 0.01), [0.12, 0.26]),
    ...wallKnobs(SKIN),
    { t: "tog", key: "window", name: "背面的窗", zone: "open", at: true, roam: 0.7 },
    ...coverKnobs(COVER),
    roams(steep(30, 18, 48), [23, 42]),
    { ...metres("over", "屋檐伸多远", 0.1, 0.5, 0.3, 0.01), roam: [0.2, 0.38] } as Knob,
    ...fitKnobs({ pane: "square" }),
    {
      t: "sel",
      key: "sign",
      name: "站牌",
      zone: "trim",
      at: "board",
      options: [
        ["board", "长牌"],
        ["round", "圆牌"],
      ],
      roam: ["board", "round"],
    },
    { t: "tog", key: "clock", name: "屋顶上的钟", zone: "trim", at: true, roam: 0.7 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.75 },
    { t: "tog", key: "pots", name: "台上的花盆", zone: "flower", at: true, roam: 0.6 },
    roams(colour("band", "站牌的色带", "#7f9fb6"), ["#7f9fb6", "#d28a74", "#8fae8c", "#d9ab5e"]),
    { ...colour("wall", "墙板", "#c79a74"), needs: { key: "skin", is: ["board"] } },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  dyes: { wall: "boards" },
  styles: [
    { name: "白板小站", values: { skin: "lap", cover: "slate" }, wild: 1 },
    { name: "红砖小站", values: { skin: "brick", cover: "tile" }, wild: 1 },
    { name: "草顶小站", values: { cover: "straw" }, wild: 1 },
    { name: "木瓦小站", values: { cover: "shake" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default station;
