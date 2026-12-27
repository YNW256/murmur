import * as T from "three";
import { blend, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, on, str, type Detail, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { stoop } from "./bits";
import {
  footing,
  plinthed,
  plinthKnob,
  PLASTERY,
  ROUND_WALLS,
  wallKnobs,
  wallOf,
  type WallSpec,
} from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  count,
  fence,
  house,
  lampAt,
  metres,
  PLASTER,
  plot,
  ringPlot,
  roams,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, type CoverSpec } from "./cover";
import { cabin, gallery, rotunda } from "./crowns";
import { doorGlow, doorLamp } from "./extras";
import { fitKnobs, fitOf } from "./fit";
import { hemBox, hemRing } from "./hem";
import { door, doorSize } from "./openings";
import { drum, timber, turned, vec, type XY } from "./slab";
import { doorInk } from "./wall";

const SKIN: WallSpec = { at: "plaster", kinds: ROUND_WALLS, tint: { plaster: "wall", stone: "stone" } },
  /** 只有旁边的小屋才盖瓦 */ COVER: CoverSpec = {
    at: "tile",
    size: 0.2,
    range: [0.14, 0.3],
    thick: 0.075,
    when: { key: "home", is: ["room"] },
  };
/** 圆顶：半球顺着左右切成一条条，正中留一道从前沿一直开到头顶后面的缝，里头伸出望远镜 */
const cupolaOf = (
  into: Solid,
  o: {
    R: number;
    y: number;
    slit: number;
    reach: number;
    long: number;
    colour: string;
    brass: string;
    detail: Detail;
  },
) => {
  const { R, y, slit, detail } = o,
    far = detail === 2,
    base = ink(o.colour),
    pale = blend(base, ink("#fff6e6"), 0.42),
    deep = blend(base.clone().multiplyScalar(0.72), ink("#6c5f78"), 0.2),
    /* 缝从前面多高开始，过了头顶再往后多少（弧度，0 是正前的地平） */
    b0 = 0.34,
    b1 = Math.PI / 2 + o.reach,
    at = (a: number, b: number, r = R) =>
      vec(Math.sin(a) * r, y + Math.cos(a) * Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r),
    sheet = (
      a0: number,
      a1: number,
      na: number,
      c0: number,
      c1: number,
      nb: number,
      tone: T.Color,
      r = R,
      open = 1,
      way = 1,
    ) => {
      into.cut();
      const ids = Array.from({ length: nb + 1 }, (_, j) => {
        const b = c0 + ((c1 - c0) * j) / nb;
        return Array.from({ length: na + 1 }, (_, i) => {
          const a = a0 + ((a1 - a0) * i) / na,
            p = at(a, b, r),
            n = at(a, b, 1)
              .sub(vec(0, y, 0))
              .multiplyScalar(way);
          return into.put(
            {
              p: [p.x, p.y, p.z],
              n: [n.x, n.y, n.z],
              ink: tone,
              skin: [a * R, b * R],
              open: open * (0.82 + 0.18 * smooth(y, y + 0.14, p.y)),
            },
            "plaster",
            3,
          );
        });
      });
      for (let j = 0; j < nb; j++)
        for (let i = 0; i < na; i++) {
          const q = [ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]] as const;
          if (way > 0) into.quad(...q);
          else into.quad(q[3], q[2], q[1], q[0]);
        }
    };
  into.as("roof", () => {
    /* 左右各三片，片和片之间颜色差一点点，看得出是一块块拼的 */
    const bits = far ? 7 : detail ? 12 : 20,
      panels = far ? 1 : 3;
    for (const s of [-1, 1])
      for (let k = 0; k < panels; k++) {
        const a = slit + ((Math.PI / 2 - slit) * k) / panels,
          b = slit + ((Math.PI / 2 - slit) * (k + 1)) / panels,
          tone = blend(base, k % 2 ? pale : deep, k % 2 ? 0.16 : 0.07);
        sheet(s > 0 ? a : -b, s > 0 ? b : -a, far ? 3 : 4, 0, Math.PI, bits, tone);
      }
    /* 缝的下面和后面补上的两截 */
    sheet(-slit, slit, 2, 0, b0, 3, blend(base, pale, 0.12));
    sheet(-slit, slit, 2, b1, Math.PI, far ? 3 : 6, blend(base, pale, 0.12));
    /* 里头：深蓝的一片 */
    sheet(-slit * 1.7, slit * 1.7, 2, b0 - 0.3, b1 + 0.62, far ? 5 : 10, ink("#4b5670"), R * 0.88, 0.75);
    /* 缝两边的轨：圆圆的一道棱 */
    for (const s of [-1, 1])
      limb(
        {
          path: Array.from({ length: 9 }, (_, i) =>
            at(s * slit, b0 - 0.05 + ((b1 - b0 + 0.1) * i) / 8, R + 0.006),
          ),
          radius: () => 0.024,
          around: far ? 4 : 7,
          rows: far ? 5 : 14,
          cap: true,
          colours: {
            base: "#" + pale.getHexString(),
            light: "#" + blend(pale, ink("#ffffff"), 0.4).getHexString(),
            shade: o.colour,
          },
          stuff: "plaster",
          seed: 4,
        },
        into,
      );
    for (const b of [b0, b1])
      timber(into, [at(-slit, b, R + 0.004), at(slit, b, R + 0.004)], {
        wide: 0.045,
        tall: 0.04,
        up: at(0, b, 1).sub(vec(0, y, 0)),
        colours: { base: "#" + pale.getHexString(), light: "#" + pale.getHexString(), shade: o.colour },
        seed: 5,
        bevel: far ? 0 : undefined,
      });
    /* 圆顶底下的一圈 */
    turned(
      into,
      [
        [R - 0.01, y - 0.05],
        [R + 0.03, y - 0.045],
        [R + 0.036, y + 0.02],
        [R + 0.014, y + 0.036],
        [R - 0.02, y + 0.036],
      ],
      far ? 14 : 30,
      {
        stuff: "plaster",
        crisp: true,
        ink: (_, n) => (n.y > 0.4 ? pale : n.y < -0.5 ? deep : blend(base, pale, 0.4)),
      },
    );
  });
  /* 望远镜：一节粗一节细，镜筒口一圈黄铜 */
  into.as("trim", () => {
    const tilt = 0.86,
      brass = ink(o.brass),
      shine = blend(brass, ink("#fff0c4"), 0.45),
      tube = ink("#f1e4cf"),
      line: XY[] = [
        [0, 0],
        [0.066, 0],
        [0.066, R * 0.6],
        [0.078, R * 0.6 + 0.004],
        [0.078, R * 0.6 + 0.034],
        [0.066, R * 0.6 + 0.038],
        [0.066, R + o.long - 0.05],
        [0.084, R + o.long - 0.046],
        [0.084, R + o.long],
        [0.066, R + o.long + 0.002],
        [0.06, R + o.long - 0.02],
        [0, R + o.long - 0.02],
      ];
    turned(into, line, far ? 7 : detail ? 12 : 18, {
      stuff: "tile",
      crisp: true,
      m: new T.Matrix4()
        .makeTranslation(0, y + 0.02, 0)
        .multiply(new T.Matrix4().makeRotationX(Math.PI / 2 - tilt)),
      ink: (t) => {
        const i = Math.round(t * (line.length - 1));
        return i >= 10
          ? ink("#5e6a80")
          : (i >= 3 && i <= 5) || i >= 7
            ? i === 4 || i === 8
              ? shine
              : brass
            : tube;
      },
    });
  });
};
/** 天文台：矮矮一座圆房子，扣着半圆的顶，顶上开一道缝，望远镜从里头探出来 */
const build = (v: Values, look: number): Build => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    skin = wallOf(v, SKIN),
    fit = fitOf(v, skin),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.32, 0.5) : 0,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.34, R * 0.68),
      Math.min(0.58, H - 0.12),
      R * 0.84,
    ),
    way = look % 2 ? -1 : 1,
    n = Math.round(num(v, "windows")),
    /* 头顶挑着一圈回廊，窗要开低一点才不被压住 */
    winY = foot + (H - foot) * (on(v, "stage") ? 0.45 : 0.56),
    body = rotunda({
      low: R * 1.03,
      high: R,
      tall: H,
      skin,
      wood,
      fit,
      foot,
      gate: { wide: doorW, tall: doorH },
      windows: Array.from({ length: n }, (_, i) => ({
        a: way * (1.05 + (i * 4.2) / Math.max(1, n - 1 || 1)),
        y: winY,
        size: 0.15,
      })),
      seed: look,
    }),
    ring = on(v, "stage"),
    home =
      str(v, "home") === "room"
        ? {
            side: way,
            w: Math.min(0.84, R * 1.5),
            d: 0.78,
            tall: Math.min(0.56, H * 0.72),
            x: way * (R * 0.6 + 0.39),
            z: -R * 0.16,
          }
        : undefined,
    glow = on(v, "porch-lamp")
      ? { x: -way * (doorW / 2 + 0.15), y: Math.min(doorH * 0.95, H - 0.16), z: R * 0.93 }
      : undefined,
    lamps: Lamp[] = [
      ...body.panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.07, p.y, q.o.z + q.N.z * 0.07), face: Math.atan2(q.N.x, q.N.z) };
      }),
      ...(glow ? [doorGlow(glow)] : []),
      ...(home
        ? [lampAt(home.x + (home.side * home.d) / 2 + home.side * 0.06, home.tall * 0.6, home.z)]
        : []),
    ],
    turn = num(v, "face") * way;
  return {
    parts: [],
    feet: [
      ...ringPlot(R * 1.05, BARE, { z: R + 0.2, r: doorW * 0.65 }),
      ...(home ? plot(home.d, home.w, 0.1).map((f) => ({ ...f, x: f.x + home.x, z: f.z + home.z })) : []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: R * 1.04, top: H + R * 0.5 },
      ...(home
        ? fence(home.d, home.w, home.tall).map((b) => ({ ...b, x: b.x + home.x, z: b.z + home.z }))
        : []),
    ],
    hem: [
      hemRing(R * 1.05 + 0.03, [
        { x: 0, z: R, r: doorW / 2 + 0.11 },
        ...(home ? [{ x: home.side * R, z: home.z, r: home.w * 0.52 }] : []),
      ]),
      ...(home ? [hemBox(home.d + 0.05, home.w + 0.05, [], [home.x, home.z])] : []),
    ],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      yield* body.body(l, new T.Matrix4(), detail);
      yield;
      door(into, {
        wrap: drum((y) => body.radius(y) + 0.03, 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        deep: fit.deep && 0.03,
        seed: look + 35,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, 0, R * 1.04, doorW, stone, look, detail);
      if (glow) doorLamp(into, glow, wood, look + 80, detail);
      if (home) {
        const brick = coverOf(v, COVER);
        yield* cabin(
          l,
          place([home.x, 0, home.z], (home.side * Math.PI) / 2),
          {
            w: home.w,
            d: home.d,
            tall: home.tall,
            pitch: 0.7,
            skin,
            cover: brick,
            unit: brick.unit * 0.85,
            fit,
            wood,
            foot,
            front: 1,
            side: 1,
            seed: look + 90,
          },
          detail,
        );
      }
      yield;
      if (ring) gallery(into, { r: R, out: 0.17, y: H - 0.03, wood, seed: look + 60, detail });
      /* 圆顶单独造好再转：缝朝哪边，每座不一样 */
      const top = new Solid();
      cupolaOf(top, {
        R: R + (ring ? -0.02 : 0.02),
        y: H + 0.02,
        slit: num(v, "slit"),
        reach: 0.32,
        long: num(v, "scope"),
        colour: String(v.dome),
        brass: "#d3a052",
        detail,
      });
      into.add(top, place([0, 0, 0], turn));
    },
  };
};
export const observatory = house({
  id: "observatory",
  name: "天文台",
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "town", "winter"], wide: 1 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多粗", 0.8, 1.8, 1.16, 0.02), [1, 1.42]),
    roams(metres("tall", "墙多高", 0.6, 1.6, 0.82, 0.02), [0.72, 1.2]),
    { ...metres("slit", "天窗多宽", 0.1, 0.42, 0.24, 0.01), zone: "roof", roam: [0.18, 0.32] } as Knob,
    {
      t: "num",
      key: "face",
      name: "天窗朝哪边",
      min: -3.14,
      max: 3.14,
      step: 0.02,
      at: 0.42,
      d: 2,
      zone: "roof",
      roam: [-0.5, 0.9],
    },
    { ...metres("scope", "望远镜伸多长", 0.02, 0.5, 0.2, 0.01), zone: "trim", roam: [0.1, 0.34] } as Knob,
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.18),
    { t: "tog", key: "stage", name: "腰上的回廊", zone: "trim", at: true, roam: 0.6 },
    {
      t: "sel",
      key: "home",
      name: "旁边的小屋",
      zone: "whole",
      at: "none",
      options: [
        ["none", "没有"],
        ["room", "接一间"],
      ],
      roam: ["none", "room"],
    },
    ...coverKnobs(COVER),
    { ...count("windows", "几扇窗", 0, 5, 3), roam: [2, 4] } as Knob,
    ...fitKnobs({ door: "arch", pane: "arch" }),
    { t: "tog", key: "porch-lamp", name: "门口的灯", zone: "lamp", at: true, roam: 0.7 },
    {
      ...colour("dome", "圆顶", "#8fb3a6"),
      zone: "roof",
      tie: "dye",
      roam: [
        "#8fb3a6",
        "#c98a76",
        "#d8b277",
        "#8da2b4",
        "#8fb3a6",
        "#a9b38c",
        "#ab98ac",
        "#dcc090",
        "#93a9b0",
      ],
    } as Knob,
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  styles: [
    { name: "石头台", values: { skin: "rubble" }, wild: 1 },
    { name: "红砖台", values: { skin: "brick" }, wild: 1 },
    { name: "白板台", values: { skin: "lap" }, wild: 1 },
  ],
  build,
});

export default observatory;
