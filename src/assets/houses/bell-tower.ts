import { blend, ink, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Knob, type Values } from "../../engine/things/types";
import { belfry, bell } from "./bell";
import { finial, flag, stoop } from "./bits";
import { wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  colour,
  eased,
  house,
  lampAt,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, spireAt, type CoverSpec } from "./cover";
import { dial, sideHall } from "./crowns";
import { fitKnobs, fitOf } from "./fit";
import { hemBox } from "./hem";
import { beside, climb, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { door, doorSize, SURROUND } from "./openings";
import { BAND, girth, keeping, parapet, teethKnob, teethOf } from "./rampart";
import { dome } from "./roof";
import { flat, turned } from "./slab";
import { block, doorInk, rockPaint } from "./wall";

const SKIN: WallSpec = {
    at: "block",
    kinds: ["block", "rubble", "brick", "plaster"],
    tint: { stone: "stone" },
    size: { rock: { min: 0.12, max: 0.34, at: 0.2 } },
  },
  /** 顶上是平台的，没有屋顶可调 */ ROOFED = { key: "crown", is: ["tiled", "spire"] },
  COVER: CoverSpec = { at: "tile", size: 0.24, thick: 0.09, when: ROOFED };
/** 钟亭平常多高，米 */
const LOFT = 0.46;
/** 石钟塔：下面一截厚实的方石塔，上面四根石柱撑着瓦顶，中间挂一口大钟 */
const build = (v: Values, look: number): Build => {
  const r = num(v, "wide") / 2,
    H = num(v, "tall"),
    k = { tall: H, batter: num(v, "spread") },
    cover = coverOf(v, COVER),
    wall = wallOf(v, SKIN),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    /* 腰上一圈压檐石，钟亭立在它上面 */
    band = 0.1,
    L = r * 0.98,
    from = H + band - 0.01,
    big = num(v, "bell"),
    /* 平常的钟亭，拱洞正好顶到头。往高里拉，墩子接着长；往矮里拉，拱洞跟着收窄，不然拱脚没地方落 */
    tall = num(v, "loft") - LOFT,
    hole = L * 1.24 * (1 + 1.2 * Math.min(0, tall)),
    arch = hole * 0.98,
    top = from + 0.05 + arch + Math.max(0, tall) * Math.max(0.5, (0.9 - arch) / (0.9 - LOFT)),
    eave = top + 0.09,
    over = num(v, "over"),
    skirt = dome({
      eave,
      wide: L + over,
      deep: L + over,
      square: look % 2 ? 5 : 3.2,
      /* 有两座的顶特别尖 */
      rise: (L + over) * Math.tan(rad(v, "pitch") + (look === 1 || look === 4 ? 0.26 : 0)),
      round: look % 5 === 2 ? 0.3 : -0.14,
    }),
    roof = domed(cover, {
      skin: skirt,
      seed: look + 2,
      wood,
      nu: [28, 20, look % 2 ? 8 : 16],
      nt: [4, 4, 3],
      ribs: look % 2 ? { from: 0.96 } : undefined,
    }),
    /* 顶上：平常是瓦顶；也有平台一圈垛口，或者垛口中间再冒一座尖顶、四角各一根小尖柱 */
    crown = str(v, "crown"),
    needle =
      crown === "spire"
        ? domed(cover, {
            skin: dome({
              eave: eave + BAND + 0.02,
              wide: L * 0.8,
              deep: L * 0.8,
              square: 3.4,
              rise: L * 0.8 * Math.tan(Math.min(1.2, rad(v, "pitch") + 0.34)) + over * 0.6,
              round: -0.1,
            }),
            seed: look + 2,
            wood,
            nu: [24, 16, 8],
            nt: [4, 4, 3],
            ribs: { from: 0.96 },
          })
        : undefined,
    way = look % 2 ? -1 : 1,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.32, r * 0.86),
      Math.min(0.54, H * 0.68),
      r * 0.98,
    ),
    foot = r * girth(k, 0),
    slit = H * 0.62,
    sides = [Math.PI / 2, -Math.PI / 2, Math.PI, ...(H > 1.15 && !on(v, "dial") ? [0] : [])],
    /* 背面：一片爬山虎，或者靠着东西 */
    rear = look % 2 ? 1 : -1,
    ivy = on(v, "clutter") && look % 2 === 0,
    hallD = Math.max(0.56, r * 1.5),
    hall =
      str(v, "hall") === "hall"
        ? sideHall({
            side: way,
            x: way * (r * girth(k, H * 0.2) + hallD / 2 - 0.08),
            z: -r * 0.14,
            w: r * 1.5,
            d: hallD,
            tall: Math.min(0.52, H * 0.56),
            pitch: 0.74,
            skin: wall,
            cover,
            fit,
            wood,
            unit: 0.19,
            seed: look + 70,
          })
        : undefined,
    /* 塔往下撑开，门板上下拉一条直线贴着它 */
    lean = (y: number) => r * girth(k, y);
  const props: Lean[] =
    on(v, "clutter") && !ivy
      ? [
          {
            ...beside(foot * 2 + 0.05, foot * 2 + 0.05, "back", rear * foot * 0.42),
            kind: look === 1 ? "wood" : "barrel",
            wide: foot * 0.9,
          },
        ]
      : [];
  return {
    parts: crown === "tiled" ? roof.puts : needle ? needle.puts : [],
    feet: [
      ...plot(foot * 2 + 0.03, foot * 2 + 0.03, BARE, { x: 0, z: foot + 0.2, r: doorW * 0.62 }),
      ...leanFeet(props),
      ...(hall?.feet ?? []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: foot * 1.08, top: H },
      ...leanBlocks(props),
      ...(hall?.blocks ?? []),
    ],
    hem: [
      hemBox(foot * 2 + 0.06, foot * 2 + 0.06, [
        { x: 0, z: foot, r: doorW / 2 + 0.11 },
        ...leanGaps(props),
        ...(hall ? [hall.gap] : []),
      ]),
      ...(hall ? [hall.hem] : []),
    ],
    lamps: [
      ...sides.map((a) => {
        const d = lean(slit) + 0.08,
          y = a ? slit : H * 0.86;
        return { ...lampAt(Math.sin(a) * d, y, Math.cos(a) * d), power: 0.8 };
      }),
      ...(hall?.lamps ?? []),
    ],
    *body(into, detail, leafy) {
      const far = detail === 2,
        paint = rockPaint(stone, 0.6, 0.12);
      const l = { solid: into, leafy };
      yield* keeping(l, {
        ...k,
        square: true,
        r,
        skin: wall,
        open: true,
        windows: sides.map((yaw) => ({ yaw, y: yaw ? slit : H * 0.86 })),
        seed: look * 3 + 2,
        detail,
      });
      yield;
      into.zone = "trim";
      leanOn(l, props, look, detail);
      if (ivy) {
        const back = flat([0, 0, 0], Math.PI);
        climb(
          l,
          (x, y) => {
            const f = back(x, y);
            f.o.z = -lean(Math.max(0, y)) - 0.03;
            return f;
          },
          {
            x: rear * foot * 0.36,
            wide: foot * 1.1,
            tall: H * 0.92,
            seed: look + 4,
            detail,
            edge: r * 0.95,
            avoid: (x, y) => Math.abs(x) < 0.12 && Math.abs(y - slit) < 0.17,
          },
        );
      }
      const mid = (lean(doorH) + lean(0.02)) / 2,
        tilt = (lean(0.02) - lean(doorH)) / doorH,
        wrap = flat([0, 0, 0], 0);
      door(into, {
        wrap: (x, y) => {
          const f = wrap(x, y);
          f.o.z = mid + tilt * (doorH / 2 - y) + 0.034;
          return f;
        },
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        seed: look + 25,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      yield;
      if (on(v, "dial") && H > doorH + 0.34) {
        const R = Math.min(r * 0.46, (H - doorH - 0.12) * 0.42),
          y = doorH + SURROUND + (H - doorH - SURROUND) * 0.52;
        dial(into, flat([0, 0, lean(y) + 0.05], 0), { y, r: R, stone, wood, seed: look, detail });
      }
      stoop(into, 0, foot + 0.02, doorW, stone, look, detail);
      /* 压檐石：四边各两块，像风车那样咬着 */
      const R = r + 0.05,
        w = 0.15,
        long = (R * 2 - w) / 2;
      for (let q = 0; q < 4; q++)
        for (let i = 0; i < 2; i++) {
          const yaw = (q * Math.PI) / 2,
            s = Math.sin(yaw),
            c = Math.cos(yaw),
            x = -R + long * (i + 0.5),
            z = R - w / 2;
          block(
            into,
            place([c * x + s * z, H + band / 2 - 0.01, -s * x + c * z], yaw),
            [long - 0.007, band, w],
            stone,
            look * 5 + q * 2 + i,
            { detail, chop: 0.018, bevel: 0.01 },
          );
        }
      yield;
      belfry(into, {
        half: L,
        thick: Math.min(0.1, L * 0.34),
        from,
        to: eave + 0.05,
        hole,
        sill: 0.05,
        top,
        paint: { stuff: "stone", face: paint.face, side: blend(paint.face, ink(stone.shade), 0.55) },
        stone,
        seed: look + 3,
        detail,
      });
      /* 四根墩子外面包一圈方石，一层一整块 */
      const pier = L - hole / 2 + 0.012,
        rows = far ? 1 : Math.max(2, Math.round((eave - from) / 0.17)),
        h = (eave - 0.034 - from - 0.03) / rows;
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (let i = 0; i < rows; i++) {
            const more = (i % 2 ? 0.006 : -0.002) + (i === rows - 1 ? 0.01 : 0);
            block(
              into,
              place(
                [a * (L - pier / 2 + 0.014), from + 0.03 + h * (i + 0.5), b * (L - pier / 2 + 0.014)],
                (i % 2) * 0.03 - 0.015,
              ),
              [pier + 0.03 + more, h - 0.006, pier + 0.03 + more],
              stone,
              look * 11 + a + b * 3 + i * 7 + 60,
              { detail: far ? 2 : 1, bevel: 0.01 },
            );
          }
      yield;
      bell(into, {
        y: top - 0.03,
        size: eased(big, Math.min(hole * 0.86, (top - from) * 0.74), 0.5, 0.8),
        colour: str(v, "brass"),
        span: L * 1.8,
        wood,
        seed: look,
        detail,
      });
      if (hall) yield* hall.body(l, detail);
      if (crown !== "tiled") {
        parapet(into, {
          square: true,
          r: L + 0.03,
          y: eave - 0.02,
          stone,
          seed: look + 6,
          detail,
          teeth: needle ? "flat" : teethOf(v),
        });
        yield;
        if (!needle) {
          flag(into, [0, eave + 0.02, 0], {
            tall: 0.6,
            wide: 0.28,
            cloth: "#e08a72",
            wood,
            seed: look,
            detail,
          });
          return;
        }
        yield* needle.body(l, detail);
        const tip = eave + BAND,
          e = L - 0.02,
          tone = cover.form ? ink(cover.colour) : ink(stone.base);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            turned(
              into,
              [
                [0.062, tip + 0.13],
                [0.082, tip + 0.15],
                [0.04, tip + 0.3],
                [0, tip + 0.44],
              ],
              far ? 5 : 9,
              {
                stuff: "tile",
                m: place([a * e, 0, b * e]),
                ink: (t) => tone.clone().multiplyScalar(0.86 + t * 0.2),
              },
            );
      } else yield* roof.body(l, detail);
      finial(
        into,
        [0, needle ? needle.top - 0.02 : spireAt(cover, skirt.at(0, 0.999).y - 0.02), 0],
        0.07,
        look % 5 === 3 ? "drop" : "ball",
        wood,
        detail,
      );
    },
  };
};
export const bellTower = house({
  id: "bell-tower",
  name: "石钟塔",
  staging: { as: ["hero", "far"], mood: ["town", "village", "ruin", "valley"], wide: 0.8 },
  knobs: [
    roams(metres("tall", "塔身多高", 0.5, 2, 0.82, 0.02), [0.7, 1.6]),
    roams(metres("wide", "多宽", 0.56, 1.3, 0.84, 0.02), [0.74, 1.08]),
    {
      t: "num",
      key: "spread",
      name: "往上收多少",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.16,
      d: 2,
      roam: [0.04, 0.28],
    },
    roams(metres("loft", "钟亭多高", 0.24, 0.9, LOFT, 0.02), [0.42, 0.64]),
    roams(metres("bell", "钟多大", 0.12, 0.5, 0.31, 0.01), [0.24, 0.38]),
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    { ...steep(36, 20, 58), needs: ROOFED, roam: [27, 54] } as Knob,
    { ...metres("over", "屋檐伸多远", 0.06, 0.3, 0.16, 0.01), needs: ROOFED, roam: [0.1, 0.24] } as Knob,
    ...fitKnobs({ door: "arch" }),
    { t: "tog", key: "dial", name: "钟面", zone: "trim", at: false, roam: 0.6 },
    CLUTTER,
    colour("stone", "石头", STONE),
    colour("brass", "钟的颜色", "#dba84f"),
    colour("wood", "木头和门", WOOD),
    {
      t: "sel",
      key: "crown",
      name: "塔尖",
      zone: "roof",
      at: "tiled",
      options: [
        ["tiled", "瓦顶"],
        ["teeth", "垛口平台"],
        ["spire", "尖塔"],
      ],
      roam: ["tiled", "tiled", "teeth", "spire"],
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
    { ...teethKnob(["flat", "point", "swallow"]), needs: { key: "crown", is: ["teeth"] } } as Knob,
  ],
  build,
  parts: (v) => coverPieces(coverOf(v, COVER), 0.6),
});

export default bellTower;
