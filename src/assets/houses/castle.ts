import { lump, place, smooth } from "../../engine/kit/clay";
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
import { flag, lantern, steps } from "./bits";
import { wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  colour,
  house,
  lampAt,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, spireAt, type CoverSpec } from "./cover";
import { sideHall } from "./crowns";
import { fitKnobs, fitOf } from "./fit";
import { hemBox, hemRing } from "./hem";
import { climb, CLUTTER } from "./lean";
import { door, doorSize, SURROUND, windowAt } from "./openings";
import { girth, keeping, teethKnob, teethOf, type Keep } from "./rampart";
import { flat } from "./slab";
import { doorInk } from "./wall";

const SKIN: WallSpec = {
    at: "block",
    kinds: ["block", "rubble", "brick"],
    tint: { stone: "stone" },
    size: { rock: { min: 0.16, max: 0.36, at: 0.26 }, course: { at: 0.092 } },
  },
  /** 塔顶是垛口的，没有屋顶可调 */ ROOFED = { key: "top", is: ["mix", "tiled"] },
  COVER: CoverSpec = { at: "tile", size: 0.22, thick: 0.08, when: ROOFED };
type Tower = {
  x: number;
  z: number;
  r: number;
  tall: number;
  tiled: boolean;
  flag: boolean;
  eyes: { yaw: number; y: number }[];
};
/** 小城堡：中间一座方方的主楼，前面两座小圆塔夹着门，后面一座高塔，塔尖插着旗 */
const build = (v: Values, look: number): Build => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    t = num(v, "tower") / 2,
    way = look % 2 ? -1 : 1,
    kind = str(v, "top"),
    /* 哪几座塔戴瓦帽 */
    hats = kind === "mix" ? [true, look !== 3] : [kind === "tiled", kind === "tiled"],
    main = { tall: H, batter: 0.06 },
    X = R * 1.02,
    Z = R * 0.94,
    low = H + num(v, "over"),
    lift = look % 5 === 4 ? 0.22 : 0,
    plan = str(v, "plan"),
    /* 主楼自己戴顶的时候，后面的塔往外挪，不从屋顶里钻出来 */
    capped = str(v, "crown") === "roof",
    teeth = teethOf(v),
    spire = num(v, "spire"),
    /** 四角各一座：前矮后高 */
    quad = (): Tower[] =>
      [-1, 1].flatMap((s) => [
        {
          x: s * X,
          z: Z,
          r: t,
          tall: low,
          tiled: hats[1],
          flag: false,
          eyes: [{ yaw: s * 0.35, y: low * 0.72 }],
        },
        {
          x: s * X,
          z: -Z,
          r: t * 1.04,
          tall: H + spire * (s === way ? 0.86 : 0.56),
          tiled: hats[0],
          flag: s === way,
          eyes: [{ yaw: s * 0.5, y: H + spire * 0.34 }],
        },
      ]),
    /** 一高一矮：门边一座粗的高塔，另一边一座细的 */
    pair = (): Tower[] => [
      {
        x: way * X * 1.02,
        z: Z * 0.72,
        r: t * 1.36,
        tall: H + spire,
        tiled: hats[0],
        flag: true,
        eyes: [
          { yaw: way * 0.3, y: H * 0.62 },
          { yaw: way * 0.2, y: H + spire * 0.56 },
        ],
      },
      {
        x: -way * X,
        z: Z * 0.96,
        r: t * 0.82,
        tall: low,
        tiled: hats[1],
        flag: false,
        eyes: [{ yaw: -way * 0.35, y: low * 0.72 }],
      },
    ],
    trio = (): Tower[] => [
      {
        x: -X,
        z: Z,
        r: t,
        tall: low + (way < 0 ? lift : 0),
        tiled: hats[1],
        flag: false,
        eyes: [{ yaw: -0.35, y: low * 0.72 }],
      },
      {
        x: X,
        z: Z,
        r: t,
        tall: low + (way > 0 ? lift : 0),
        tiled: hats[1],
        flag: false,
        eyes: [{ yaw: 0.35, y: low * 0.72 }],
      },
      {
        x: way * X * 0.16,
        z: -Z * (capped ? 1.02 : 0.5),
        r: t * 1.16,
        tall: H + num(v, "spire"),
        tiled: hats[0],
        flag: true,
        eyes: [
          { yaw: 0, y: H + num(v, "spire") * 0.62 },
          { yaw: way * 1.75, y: H + num(v, "spire") * 0.4 },
        ],
      },
      ...(look % 5 === 2 || look % 5 === 4
        ? [
            {
              x: -way * X * 0.96,
              z: -Z * 0.96,
              r: t * 0.94,
              tall: low - 0.08,
              tiled: hats[1],
              flag: false,
              eyes: [{ yaw: Math.PI, y: low * 0.6 }],
            },
          ]
        : []),
    ],
    towers = plan === "quad" ? quad() : plan === "pair" ? pair() : trio(),
    wall = wallOf(v, SKIN),
    cover = coverOf(v, COVER),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    pitch = rad(v, "pitch"),
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.42, (X - t) * 1.0),
      Math.min(0.66, H - 0.2),
      (X - t) * 1.1,
    ),
    face = R * girth(main, doorH * 0.5) + 0.03,
    rise = num(v, "step"),
    winY = Math.min(H - 0.16, rise + doorH + SURROUND + 0.17),
    lit = on(v, "lamp"),
    /* 旁边的一间厅：接在矮塔那边的侧墙上 */
    hallW = R * 1.24,
    hallD = Math.max(0.5, R * 1.1),
    hall =
      str(v, "hall") === "hall"
        ? sideHall({
            side: -way as 1 | -1,
            x: -way * (R + hallD / 2 - 0.06),
            z: -R * 0.24,
            w: hallW,
            d: hallD,
            tall: H * 0.52,
            pitch: 0.72,
            skin: wall,
            cover,
            fit,
            wood,
            unit: 0.2,
            seed: look + 70,
          })
        : undefined,
    lampX = doorW / 2 + SURROUND + 0.075,
    /* 主楼背面和两侧各一扇小窗 */
    slits = [Math.PI, Math.PI / 2, -Math.PI / 2].map((yaw) => ({ yaw, y: H * 0.6 })),
    lamps: Lamp[] = [
      ...slits.map((w) => {
        const d = R * girth(main, w.y) + 0.08;
        return { ...lampAt(Math.sin(w.yaw) * d, w.y, Math.cos(w.yaw) * d), face: w.yaw, power: 0.7 };
      }),
      ...towers.flatMap((k) =>
        k.eyes.map((e) => {
          const d = k.r * girth({ tall: k.tall, batter: 0.13 }, e.y) + 0.08;
          return {
            ...lampAt(k.x + Math.sin(e.yaw) * d, e.y, k.z + Math.cos(e.yaw) * d),
            face: e.yaw,
            power: 0.7,
          };
        }),
      ),
      ...(lit
        ? [-1, 1].map((s) => ({
            x: s * lampX,
            y: rise + doorH * 0.72,
            z: face + 0.1,
            r: 0.8,
            colour: "#ffc873",
            power: 1.1,
          }))
        : []),
      ...(hall?.lamps ?? []),
    ],
    ring = (k: Tower): Foot => ({
      x: k.x,
      z: k.z,
      rx: k.r * 1.16,
      rz: k.r * 1.16,
      bare: BARE,
      lush: LOWER,
      dark: 0.5,
      hull: "round",
    });
  return {
    parts: [],
    feet: [
      ...plot(R * 2.12, R * 2.12, BARE, { x: 0, z: R + 0.3, r: doorW * 0.75 }),
      ...towers.map(ring),
      ...(hall?.feet ?? []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: R * 1.1, top: H },
      ...towers.map((k): Block => ({ t: "post", x: k.x, z: k.z, r: k.r * 1.1, top: k.tall })),
      ...(hall?.blocks ?? []),
    ],
    hem: [
      hemBox(R * 2.16, R * 2.16, [
        { x: 0, z: R, r: doorW / 2 + 0.16 },
        ...towers.map((k) => ({ x: k.x, z: k.z, r: k.r * 1.1 })),
        ...(hall ? [hall.gap] : []),
      ]),
      ...(hall ? [hall.hem] : []),
      ...towers.map((k) =>
        hemRing(
          k.r * 1.17,
          [
            { x: 0, z: 0, r: R * 1.16 },
            { x: 0, z: R + 0.1, r: doorW / 2 + 0.12 },
          ],
          [k.x, k.z],
        ),
      ),
    ],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        common: Pick<Keep, "skin" | "detail"> = { skin: wall, detail };
      yield* keeping(l, {
        ...common,
        ...main,
        square: true,
        r: R,
        teeth,
        roof: capped
          ? { cover: { ...cover, size: cover.size * 1.2 }, pitch: Math.min(0.82, pitch * 0.78), over: 0.1 }
          : undefined,
        windows: hall ? slits.filter((w) => Math.abs(w.yaw + (way * Math.PI) / 2) > 0.1) : slits,
        seed: look * 3 + 1,
      });
      if (hall) yield* hall.body(l, detail);
      yield;
      if (on(v, "clutter")) {
        const back = flat([0, 0, 0], Math.PI);
        climb(
          { solid: into, leafy },
          (x, y) => {
            const f = back(x, y);
            f.o.z = -R * girth(main, Math.max(0, y)) - 0.03;
            return f;
          },
          {
            x: way * R * 0.5,
            wide: R * 0.9,
            tall: H * 0.8,
            seed: look + 4,
            detail,
            edge: R * 0.92,
            avoid: (x, y) => Math.abs(x) < 0.12 && Math.abs(y - slits[0].y) < 0.17,
          },
        );
      }
      for (const [i, k] of towers.entries()) {
        const one = lump(),
          size = wall.size * (wall.kind === "brick" ? 1 : i > 2 ? 1.25 : 1.04);
        yield* keeping(one, {
          ...common,
          /* 塔多的时候，后面几座凑近了也用省一级的石头 */
          detail: i > 1 && plan !== "trio" ? detail || 1 : detail,
          square: false,
          r: k.r,
          tall: k.tall,
          batter: 0.13,
          teeth,
          skin: { ...wall, size },
          roof: k.tiled ? { cover, pitch, over: 0.11 } : undefined,
          windows: k.eyes,
          seed: look * 7 + i * 2 + 1,
        });
        into.add(one.solid, place([k.x, 0, k.z]));
        leafy.add(one.leafy, place([k.x, 0, k.z]));
        into.zone = "trim";
        if (k.flag && on(v, "flag"))
          flag(
            into,
            [
              k.x,
              k.tiled ? spireAt(cover, k.tall + (k.r + 0.11) * Math.tan(pitch) * 0.96) : k.tall + 0.06,
              k.z,
            ],
            {
              tall: k.tiled ? 0.34 : 0.5,
              wide: 0.27,
              cloth: str(v, "cloth"),
              wood,
              seed: look,
              detail,
            },
          );
        yield;
      }
      const up = (y: number) => 0.68 + 0.32 * smooth(rise, rise + 0.18, y + rise);
      door(into, {
        wrap: flat([0, rise, face], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        seed: look + 5,
        detail,
        open: (_, y) => up(y),
      });
      if (rise > 0.03)
        steps(into, {
          x: 0,
          z: face - 0.02,
          wide: doorW + 0.2,
          tall: rise,
          count: detail === 2 ? 1 : Math.max(1, Math.round(rise / 0.075)),
          tread: 0.12,
          colours: stone,
          seed: look + 3,
          detail,
        });
      /* 门上面一扇小圆窗 */
      if (winY > rise + doorH + SURROUND + 0.09)
        windowAt(into, {
          wrap: flat([0, 0, R * girth(main, winY) + 0.03], 0),
          x: 0,
          y: winY,
          kind: "round",
          size: 0.17,
          wood,
          stone,
          glass: "#ffd3a0",
          seed: look + 9,
          detail,
        });
      if (lit)
        for (const s of [-1, 1])
          lantern(into, [s * lampX, rise + doorH * 0.74, face + 0.1], {
            wood,
            seed: look + s,
            detail,
            back: 0.1,
          });
    },
  };
};
/** 旗子跟着屋顶的颜色岔开 */
const CLOTHS = ["#e08a72", "#7f9fb6", "#e6b65c", "#8fae7c", "#b08ab0"];
export const castle = house({
  id: "castle",
  name: "小城堡",
  staging: { as: ["hero"], mood: ["town", "ruin", "valley", "festival"], wide: 1.2 },
  knobs: [
    roams(metres("wide", "多宽", 0.7, 1.5, 1.0, 0.02), [0.84, 1.24]),
    roams(metres("tall", "主楼多高", 0.7, 1.7, 1.04, 0.02), [0.86, 1.4]),
    roams(metres("tower", "塔多粗", 0.3, 0.7, 0.44, 0.02), [0.36, 0.56]),
    roams(metres("over", "塔比墙高多少", 0, 0.8, 0.24, 0.02), [0.06, 0.52]),
    roams(metres("spire", "后面的塔再高多少", 0.2, 1.6, 0.76, 0.02), [0.4, 1.2]),
    roams(metres("step", "台阶多高", 0, 0.3, 0.12, 0.01), [0.05, 0.24]),
    {
      t: "sel",
      key: "top",
      name: "塔顶",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["tiled", "瓦顶"],
        ["open", "垛口"],
      ],
      roam: ["tiled", "tiled", "open", "mix"],
    },
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    { ...steep(54, 30, 66), needs: ROOFED, roam: [42, 65] } as Knob,
    ...fitKnobs({ door: "arch" }),
    { t: "tog", key: "flag", name: "旗子", at: true },
    CLUTTER,
    { t: "tog", key: "lamp", name: "门口两盏灯", at: true },
    colour("stone", "石头", STONE),
    colour("wood", "木头和门", WOOD),
    roams(colour("cloth", "旗子的颜色", "#e08a72"), CLOTHS),
    {
      t: "sel",
      key: "plan",
      name: "塔怎么摆",
      zone: "whole",
      at: "trio",
      options: [
        ["trio", "前二后一"],
        ["quad", "四角各一"],
        ["pair", "一高一矮"],
      ],
      roam: ["trio", "quad", "pair"],
    },
    {
      t: "sel",
      key: "crown",
      name: "主楼顶上",
      zone: "roof",
      at: "teeth",
      options: [
        ["teeth", "垛口"],
        ["roof", "尖屋顶"],
      ],
      roam: ["teeth", "teeth", "roof"],
    },
    {
      t: "sel",
      key: "hall",
      name: "旁边的厅",
      zone: "whole",
      at: "none",
      options: [
        ["none", "没有"],
        ["hall", "接一间"],
      ],
      roam: ["none", "hall"],
    },
    teethKnob(["flat", "flat", "point", "swallow"]),
  ],
  build,
});

export default castle;
