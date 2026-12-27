import * as T from "three";
import { blend, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, on, str, type Detail, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { plinthed, ROUND_WALLS, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOWER,
  metres,
  plot,
  ringPlot,
  roams,
  STONE,
} from "./common";
import { coverKnobs, coverOf, type CoverSpec } from "./cover";
import { cabin, rotunda } from "./crowns";
import { lesser, weathercock } from "./extras";
import { fitOf, type Fit } from "./fit";
import { hemBox, hemRing } from "./hem";
import { leanBlocks, leanFeet, leanOn, type Lean } from "./lean";
import { barnDoor } from "./openings";
import { box, drum, slab, timber, turned, vec, wooden } from "./slab";
import { woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    kinds: ROUND_WALLS.filter((k) => k !== "timber"),
    tint: { board: "wall", stone: "stone" },
    size: { board: { at: 0.13 } },
  },
  COVER: CoverSpec = {
    at: "shake",
    size: 0.22,
    thick: 0.08,
    range: [0.14, 0.34],
    when: { key: "cap", is: ["cone", "dome"] },
  };
const IRON = "#8f8a88";
/** 一圈圈铁箍，接口处一只扣 */
const hoops = (
  into: Solid,
  radius: (y: number) => number,
  o: { from: number; to: number; n: number; lift: number; colour: string; detail: Detail },
) => {
  const c = ink(o.colour),
    pale = blend(c, ink("#efe6da"), 0.4),
    bits = o.detail === 2 ? 14 : o.detail ? 22 : 30;
  for (let i = 0; i < o.n; i++) {
    const y = o.from + ((o.to - o.from) * (i + 0.5)) / o.n,
      r = radius(y) + o.lift,
      h = 0.017;
    turned(
      into,
      [
        [r - 0.01, y - h],
        [r + 0.009, y - h],
        [r + 0.009, y + h],
        [r - 0.01, y + h],
      ],
      bits,
      { stuff: "stone", crisp: true, ink: (_, n) => (Math.abs(n.y) > 0.5 ? pale : c) },
    );
    if (o.detail === 2) continue;
    const a = 0.9 + (i % 2) * 0.22,
      f = drum(() => r, a)(0, y);
    timber(
      into,
      [
        f.o.clone().addScaledVector(f.X, -0.03).addScaledVector(f.N, 0.014),
        f.o.clone().addScaledVector(f.X, 0.03).addScaledVector(f.N, 0.014),
      ],
      {
        wide: 0.022,
        tall: 0.044,
        up: vec(0, 1, 0),
        bevel: 0,
        colours: { base: o.colour, light: "#" + pale.getHexString(), shade: o.colour },
        seed: i,
      },
    );
  }
};
/** 铁皮的半圆盖：一瓣一瓣拼的，顶上一只小通风帽 */
const tinCap = (into: Solid, o: { r: number; y: number; rise: number; colour: string; detail: Detail }) => {
  const { r, y, rise, detail } = o,
    c = ink(o.colour),
    pale = blend(c, ink("#fff6e8"), 0.5),
    far = detail === 2,
    n = far ? 12 : 24,
    rows = far ? 3 : 7,
    R = r + 0.045;
  into.as("roof", () => {
    into.cut();
    /* 一瓣两列，瓣和瓣之间深浅差一点 */
    for (let k = 0; k < n; k += 2) {
      const tone = blend(c, pale, (k / 2) % 2 ? 0.32 : 0.08),
        ids = Array.from({ length: rows + 1 }, (_, j) => {
          const b = (j / rows) * (Math.PI / 2);
          return [0, 1, 2].map((i) => {
            const a = ((k + i) / n) * Math.PI * 2,
              q = Math.cos(b) * R,
              N = vec(Math.sin(a) * Math.cos(b), Math.sin(b) * 1.1, Math.cos(a) * Math.cos(b)).normalize();
            return into.put(
              {
                p: [Math.sin(a) * q, y + Math.sin(b) * rise, Math.cos(a) * q],
                n: [N.x, N.y, N.z],
                ink: tone,
                skin: [a * R, b * R],
              },
              "plaster",
              6,
            );
          });
        });
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < 2; i++) into.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
    }
    turned(
      into,
      [
        [r - 0.02, y - 0.03],
        [R + 0.016, y - 0.026],
        [R + 0.018, y + 0.016],
        [R - 0.01, y + 0.03],
      ],
      n,
      { stuff: "plaster", crisp: true, ink: (_, q) => (Math.abs(q.y) > 0.5 ? pale : blend(c, pale, 0.3)) },
    );
    const t = y + rise;
    turned(
      into,
      [
        [0.05, t - 0.02],
        [0.05, t + 0.05],
        [0.088, t + 0.052],
        [0.088, t + 0.066],
        [0.03, t + 0.1],
        [0, t + 0.104],
      ],
      far ? 7 : 12,
      { stuff: "plaster", crisp: true, ink: (_, q) => (q.y > 0.3 ? pale : c) },
    );
  });
};
/** 圆筒谷仓：高高一只圆桶，箍着几道铁箍，扣着半圆的铁皮盖；身上一架直梯，脚边常常挨着矮一点的一只 */
const build = (v: Values, look: number): Build => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    skin = wallOf(v, SKIN),
    fit: Fit = { ...fitOf(v, skin), stone: undefined },
    { wood } = skin,
    foot = plinthed(skin) ? 0.16 : 0,
    cover = coverOf(v, COVER),
    capKind = str(v, "cap"),
    way = look % 2 ? -1 : 1,
    lift = fit.lift,
    beside = str(v, "beside"),
    twin = beside === "twin",
    shed = beside === "shed",
    r2 = R * 0.78,
    H2 = H * num(v, "step"),
    x2 = way * (R + r2 + 0.02),
    z2 = -R * 0.16,
    tanks = [
      { x: 0, z: 0, r: R, h: H, seed: look },
      ...(twin ? [{ x: x2, z: z2, r: r2, h: H2, seed: look + 40 }] : []),
    ],
    hut = shed
      ? { w: R * 1.7, d: 0.9, tall: Math.min(0.62, H * 0.42), x: way * (R * 0.62 + 0.45), z: -R * 0.08 }
      : undefined,
    bodies = tanks.map((t) =>
      rotunda({
        low: t.r,
        high: t.r,
        tall: t.h,
        roof:
          capKind === "tin"
            ? undefined
            : {
                pitch: capKind === "dome" ? 0.78 : 0.68,
                over: 0.1,
                round: capKind === "dome" ? 0.85 : undefined,
                cover: lesser(cover, Math.min(cover.unit, t.r * 0.5)),
              },
        skin,
        wood,
        fit,
        foot,
        windows: [],
        seed: t.seed,
      }),
    ),
    paint = woodInk(str(v, "door")),
    props: Lean[] = on(v, "clutter")
      ? [
          { kind: "bales", x: -way * (R * 0.92), z: R * 0.52, yaw: -way * 1.02, wide: 0.56 },
          { kind: "sacks", x: -way * (R * 0.86), z: -R * 0.56, yaw: -way * 2.15, wide: 0.46 },
        ]
      : [],
    lamps: Lamp[] = hut ? [lampAt(hut.x + (way * hut.d) / 2 + way * 0.06, hut.tall * 0.6, hut.z)] : [];
  return {
    parts: [],
    feet: [
      ...ringPlot(R + 0.02, BARE, { z: R + 0.18, r: 0.22 }),
      ...(twin
        ? [
            {
              x: x2,
              z: z2,
              rx: r2 + 0.02,
              rz: r2 + 0.02,
              bare: BARE,
              lush: LOWER,
              dark: 0.5,
              hull: "round" as const,
            },
          ]
        : []),
      ...(hut ? plot(hut.d, hut.w, 0.1).map((f) => ({ ...f, x: f.x + hut.x, z: f.z + hut.z })) : []),
      ...leanFeet(props),
    ],
    blocks: [
      ...tanks.map((t) => ({ t: "post" as const, x: t.x, z: t.z, r: t.r + 0.02, top: t.h })),
      ...(hut ? fence(hut.d, hut.w, hut.tall).map((b) => ({ ...b, x: b.x + hut.x, z: b.z + hut.z })) : []),
      ...leanBlocks(props),
    ],
    hem: [
      hemRing(R + 0.05, [
        { x: 0, z: R, r: 0.24 },
        ...(twin ? [{ x: way * R, z: z2 * 0.5, r: R * 0.6 }] : []),
        ...(hut ? [{ x: way * R, z: hut.z, r: hut.w * 0.5 }] : []),
      ]),
      ...(twin ? [hemRing(r2 + 0.05, [{ x: way * R, z: z2 * 0.5, r: R * 0.6 }], [x2, z2])] : []),
      ...(hut ? [hemBox(hut.d + 0.05, hut.w + 0.05, [], [hut.x, hut.z])] : []),
    ],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2;
      for (const [k, t] of tanks.entries()) {
        const m = new T.Matrix4().makeTranslation(t.x, 0, t.z);
        yield* bodies[k].body(l, m, detail);
        yield;
        const one = new Solid();
        one.zone = "trim";
        hoops(one, bodies[k].radius, {
          from: foot + 0.06,
          to: t.h - 0.04,
          n: Math.max(2, Math.round(num(v, "rings") * (t.h / H))),
          lift,
          colour: IRON,
          detail,
        });
        yield;
        if (capKind === "tin")
          tinCap(one, { r: t.r + lift, y: t.h, rise: t.r * num(v, "bulge"), colour: str(v, "tin"), detail });
        /* 直梯：两根长杆贴着桶身，一直到檐口 */
        const a = k ? way * 0.5 : -way * 0.62,
          at = (x: number, y: number, out: number) => {
            const f = drum(() => t.r + lift, a)(x, y);
            return f.o.addScaledVector(f.N, out);
          };
        for (const s of [-1, 1])
          timber(one, [at(s * 0.085, 0.24, 0.055), at(s * 0.085, t.h + 0.02, 0.055)], {
            wide: 0.028,
            tall: 0.03,
            colours: wood,
            seed: look + s + k * 9,
            bevel: far ? 0 : undefined,
          });
        const n = far ? 0 : Math.round((t.h - 0.3) / 0.15);
        for (let i = 0; i < n; i++)
          timber(one, [at(-0.1, 0.34 + i * 0.15, 0.055), at(0.1, 0.34 + i * 0.15, 0.055)], {
            wide: 0.024,
            tall: 0.02,
            colours: wood,
            seed: look + i,
            bevel: 0,
          });
        into.add(one, m);
      }
      yield;
      /* 底下一扇小门，上面一扇出粮的小方门，挂着滑槽 */
      const face = drum((y) => bodies[0].radius(y) + lift + 0.004, 0),
        flatly = (x: number, y: number) => {
          const f = face(0, y);
          return { ...f, o: f.o.addScaledVector(f.X, x) };
        };
      barnDoor(into, {
        wrap: flatly,
        x: 0,
        y: 0,
        wide: 0.32,
        tall: 0.5,
        leaves: 1,
        wood: paint,
        trim: woodInk("#ecd2ac"),
        seed: look + 5,
        detail,
        open: (_, y) => 0.7 + 0.3 * smooth(0, 0.18, y),
      });
      if (H > 1.1) {
        const y = H * 0.62;
        barnDoor(into, {
          wrap: flatly,
          x: 0,
          y,
          wide: 0.2,
          tall: 0.2,
          leaves: 1,
          wood: paint,
          trim: woodInk("#ecd2ac"),
          seed: look + 8,
          detail,
        });
        if (!far) {
          const c = { ...wooden(woodInk(IRON), 0.6, 0.4), stuff: "stone" as const },
            f = face(0, y);
          /* 滑槽：一片折边的铁皮，斜着伸出去 */
          const tilt = 0.75,
            chute = (x: number, q: number) => ({
              o: f.o.clone().add(vec(x, -0.02 - q * Math.sin(tilt), 0.01 + q * Math.cos(tilt))),
              X: vec(1, 0, 0),
              Y: vec(0, -Math.sin(tilt), Math.cos(tilt)).negate(),
              N: vec(0, Math.cos(tilt), Math.sin(tilt)),
            });
          slab(into, (x, q) => chute(x, -q), {
            ...c,
            rim: box(-0.07, 0.07, -0.3, 0),
            thick: 0.012,
            bevel: 0.003,
            back: true,
          });
          for (const s of [-1, 1])
            timber(
              into,
              [
                f.o.clone().add(vec(s * 0.07, 0.01, 0.01)),
                f.o.clone().add(vec(s * 0.07, 0.01 - 0.3 * Math.sin(tilt), 0.01 + 0.3 * Math.cos(tilt))),
              ],
              {
                wide: 0.014,
                tall: 0.05,
                bevel: 0,
                colours: woodInk(IRON),
                seed: 3,
              },
            );
        }
      }
      if (hut)
        yield* cabin(
          l,
          place([hut.x, 0, hut.z], (way * Math.PI) / 2),
          {
            w: hut.w,
            d: hut.d,
            tall: hut.tall,
            pitch: 0.66,
            skin,
            cover,
            fit,
            wood,
            foot: foot ? 0.12 : 0,
            front: 1,
            side: 1,
            seed: look + 90,
          },
          detail,
        );
      if (on(v, "vane"))
        weathercock(
          into,
          vec(0, capKind === "tin" ? H + R * num(v, "bulge") + 0.1 : bodies[0].top + 0.1, 0),
          { seed: look, detail, tall: 0.26 },
        );
      yield;
      leanOn(l, props, look, detail);
    },
  };
};
export const silo = house({
  id: "silo",
  name: "圆筒谷仓",
  staging: { as: ["hero", "far"], mood: ["farm"], wide: 0.95 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多粗", 0.5, 1.4, 0.84, 0.02), [0.72, 1.04]),
    roams(metres("tall", "桶身多高", 0.8, 2.6, 1.5, 0.02), [1.16, 1.95]),
    {
      t: "sel",
      key: "beside",
      name: "旁边挨着",
      zone: "whole",
      at: "twin",
      options: [
        ["none", "没有"],
        ["twin", "矮一点的一只"],
        ["shed", "一间小屋"],
      ],
      roam: ["none", "twin", "shed"],
    },
    {
      t: "num",
      key: "step",
      name: "矮的有几成高",
      min: 0.4,
      max: 1,
      step: 0.02,
      at: 0.7,
      d: 2,
      zone: "whole",
      needs: { key: "beside", is: ["twin"] },
      roam: [0.56, 0.84],
    },
    { ...count("rings", "几道铁箍", 1, 9, 5), zone: "trim", roam: [3, 7] } as Knob,
    ...wallKnobs(SKIN),
    {
      t: "sel",
      key: "cap",
      name: "帽子",
      zone: "roof",
      at: "tin",
      options: [
        ["tin", "铁皮圆盖"],
        ["cone", "尖帽"],
        ["dome", "圆帽"],
      ],
      roam: ["tin", "cone", "tin", "dome"],
    },
    {
      t: "num",
      key: "bulge",
      name: "圆盖多鼓",
      min: 0.3,
      max: 1.2,
      step: 0.05,
      at: 0.8,
      d: 2,
      zone: "roof",
      needs: { key: "cap", is: ["tin"] },
      roam: [0.55, 1.05],
    },
    ...coverKnobs(COVER),
    { t: "tog", key: "vane", name: "风向标", zone: "roof", at: true, roam: 0.6 },
    { t: "tog", key: "clutter", name: "旁边堆着的东西", at: true, roam: 0.75 },
    {
      ...colour("tin", "铁皮盖", "#a9b4b6"),
      zone: "roof",
      needs: { key: "cap", is: ["tin"] },
      tie: "dye",
      roam: [
        "#a9b4b6",
        "#c4806c",
        "#a9b4b6",
        "#8ea3b4",
        "#a9b4b6",
        "#a3b08a",
        "#b3a3b0",
        "#d9bd8c",
        "#b9998a",
      ],
    } as Knob,
    roams(colour("door", "门", "#b3664f"), ["#b3664f", "#b98465", "#98ac9d", "#8fa7b5"]),
    { ...colour("wall", "桶板", "#c99a72"), needs: { key: "skin", is: ["board"] } },
    colour("stone", "石头", STONE),
    colour("wood", "木头", "#b98a63"),
  ],
  dyes: { wall: "boards", door: null },
  styles: [
    { name: "红板谷仓", values: { skin: "lap", paint: "#b3664f", tin: "#b9c0c0" }, wild: 1 },
    { name: "砖谷仓", values: { skin: "brick" }, wild: 1 },
    { name: "石头谷仓", values: { skin: "rubble", cap: "cone" }, wild: 1 },
    { name: "白谷仓", values: { skin: "plaster", plaster: "#f6eddd" }, wild: 1 },
  ],
  build,
});

export default silo;
