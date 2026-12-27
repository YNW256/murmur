import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { STONE, stoneLook } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail, type Piece, type Values } from "../../engine/things/types";
import { cane } from "../fences/bamboo-fence";
import { stoneInk } from "../houses/wall";
import { drop } from "../scenes/campfire";
import { pole, stand, vec, wraps } from "../scenes/common";
import { ironInk } from "../fences/iron-fence";
import { hoop, lampKnobs, lampOf, rod } from "./lanterns";
import { metalLook, woodKnobs, woodOf } from "./parts";
import { loose, rooted } from "./rooted";
import { turn } from "./turn";

const SPAN = 0.35,
  LOOKS = 3;
/** 火从多高烧起来、火盆多大 */
const plan = (v: Values) => {
  const H = num(v, "tall"),
    k = num(v, "size"),
    form = str(v, "form");
  return {
    H,
    k,
    form,
    R: (form === "bowl" ? 0.15 : form === "bamboo" ? 0.045 : 0.066) * k,
    fire: H - (form === "bowl" ? 0.02 : 0.03),
  };
};
const body = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 47 + 5),
    g = plan(v),
    { H, k, R } = g,
    wood = woodOf(v),
    iron = ironInk(str(v, "iron")),
    metal = metalLook(H, 0, i + 2, iron),
    far = detail === 2,
    soot = ink("#5d5052"),
    many = [12, 9, 6][detail];
  if (g.form === "bowl") {
    /* 火盆：一根石墩托着一只大铁盆 */
    const c = stoneInk(str(v, "stone")),
      look = stoneLook(c, H, 0, i + 3),
      y = H - 0.13 * k;
    turn(
      {
        steps: [
          { r: 0.125, y: -0.06 },
          { r: 0.12, y: 0.07 },
          { r: 0.078, y: 0.11 },
          { r: 0.066, y: y * 0.6 },
          { r: 0.082, y: y - 0.05 },
          { r: 0.108, y: y - 0.01 },
          { r: 0.05, y: y + 0.005 },
        ],
        sides: 8,
        rib: 0,
        wobble: 0.02,
        face: look.face,
        edge: look.edge!,
        stuff: "stone",
        round: 0.2,
        seed: i + 7,
        detail,
      },
      into,
    );
    turn(
      {
        steps: [
          [R * 0.6, y - 0.022],
          [R * 0.56, y + 0.006],
          [R * 0.88, y + R * 0.3],
          [R * 1.04, y + R * 0.76],
          [R * 1.12, y + R * 0.8],
          [R * 1.1, y + R * 0.9],
          [R * 0.94, y + R * 0.88],
          [R * 0.8, y + R * 0.62],
          [0.0005, y + R * 0.6],
        ].map(([q, h]) => ({ r: q, y: h, edge: 0 })),
        sides: [16, 11, 8][detail],
        rib: 0,
        wobble: 0.006,
        face: (n, p, luck) => (Math.hypot(p.x, p.z) < R * 0.9 && n.y > 0.2 ? soot : metal.face(n, p, luck)),
        edge: metal.edge!,
        stuff: "plaster",
        round: 0.8,
        seed: i + 8,
        detail,
      },
      into,
    );
    /* 盆里几截柴 */
    for (let e = 0; e < (far ? 0 : 4); e++) {
      const a = e * 1.7 + i;
      pole(
        into,
        vec(Math.cos(a) * R * 0.72, y + R * 0.72, Math.sin(a) * R * 0.72),
        vec(-Math.cos(a) * R * 0.3, y + R * 1.12, -Math.sin(a) * R * 0.3),
        {
          ...{ from: 0.022 * k, colours: wood, seed: i * 5 + e, detail: 1 as Detail, sides: 6 },
          ends: "both",
        },
      );
    }
    return l;
  }
  if (g.form === "bamboo") {
    /* 竹筒火把：竹竿顶上编一只小篓，篓里一只油盏 */
    cane(into, { long: H - 0.16 * k, r: 0.019, base: "#c4b777", seed: i + 3, detail, sunk: 0.12 });
    const y = H - 0.18 * k,
      hue = ink("#d2b178"),
      pale = ink("#efd8a6"),
      deep = ink("#9b7b55");
    turn(
      {
        steps: [
          [0.018, y],
          [R * 0.95, y + 0.05 * k],
          [R * 1.25, y + 0.11 * k],
          [R * 1.45, y + 0.15 * k],
          [R * 1.12, y + 0.145 * k],
          [0.0005, y + 0.12 * k],
        ].map(([q, h]) => ({ r: q, y: h, edge: far ? 0 : 0.002 })),
        sides: many,
        rib: 0.003,
        wobble: 0.02,
        face: (n, p, luck) =>
          Math.hypot(p.x, p.z) < R && n.y > 0.4
            ? soot
            : blend(blend(hue, pale, luck * 0.5), deep, smooth(0.2, -0.8, n.y) * 0.5),
        edge: () => deep,
        stuff: "wood",
        round: 0.5,
        seed: i + 2,
        detail,
      },
      into,
    );
    wraps(into, { m: place([0, y + 0.012, 0]), r: 0.024, thick: 0.016, count: 3, seed: i, detail });
    return l;
  }
  /* 木柄 */
  pole(into, vec(0, -0.12, 0), vec(r.of(-0.012, 0.012), H - 0.1 * k, r.of(-0.012, 0.012)), {
    ...{ from: 0.031, to: 0.027, colours: wood, seed: i * 7 + 2, detail, sides: 8 },
  });
  if (g.form === "cage") {
    /* 铁篮：一只底箍、一只口箍，六根弯铁条兜着火 */
    const y = H - 0.15 * k,
      n = far ? 4 : 6;
    into.add(hoopFlat(0.034 * k, 0.0085 * k, iron, detail), place([0, y, 0]));
    into.add(hoopFlat(R * 1.35, 0.0085 * k, iron, detail), place([0, y + 0.14 * k, 0]));
    for (let e = 0; e < n; e++) {
      const a = (e / n) * Math.PI * 2,
        P = (q: number, h: number): [number, number, number] => [Math.cos(a) * q, y + h * k, Math.sin(a) * q];
      rod(
        [P(0.032 * k, -0.045), P(0.036 * k, 0), P(R * 1.05, 0.055), P(R * 1.36, 0.13), P(R * 1.52, 0.185)],
        0.0062 * k,
        iron,
        { detail, seed: e, rows: 8, tip: 0.7 },
        into,
      );
    }
    turn(
      {
        steps: [
          [R * 0.85, y + 0.045 * k],
          [R * 1.0, y + 0.075 * k],
          [R * 0.6, y + 0.1 * k],
          [0.0005, y + 0.105 * k],
        ].map(([q, h]) => ({ r: q, y: h, edge: 0 })),
        sides: 7,
        rib: 0,
        wobble: 0.06,
        face: (_n, _p, luck) => blend(soot, ink("#8a6552"), luck * 0.7),
        edge: () => soot,
        stuff: "wood",
        round: 0.2,
        seed: i + 4,
        detail: 2,
      },
      into,
    );
    return l;
  }
  /* 裹布的：头上缠着一圈圈布条，烧得发黑 */
  const y = H - 0.13 * k,
    cloth = ink("#d5b991"),
    burnt = ink("#6b5752");
  turn(
    {
      steps: Array.from({ length: far ? 4 : 9 }, (_, e) => {
        const t = e / (far ? 3 : 8);
        return {
          r: R * (0.72 + 0.34 * Math.sin(Math.PI * (0.12 + t * 0.7))) * (e % 2 && !far ? 0.93 : 1),
          y: y + 0.14 * k * t,
          edge: 0,
        };
      }).concat([{ r: 0.0005, y: y + 0.146 * k, edge: 0 }]),
      sides: many,
      rib: 0,
      wobble: 0.025,
      bend: (p, _k, j) => {
        p.y += Math.sin((j / many) * Math.PI * 2) * 0.006;
      },
      face: (_n, p) => blend(cloth, burnt, smooth(y + 0.03 * k, y + 0.13 * k, p.y)),
      edge: () => burnt,
      stuff: "plaster",
      round: 0.6,
      seed: i + 3,
      detail,
    },
    into,
  );
  /* 垂下来的一截布头，和绑它的绳 */
  wraps(into, { m: place([0, y - 0.002, 0]), r: 0.032, thick: 0.017, count: 2, seed: i + 2, detail });
  return l;
};
/** 平放的铁箍 */
const hoopFlat = (R: number, thick: number, c: ReturnType<typeof ironInk>, detail: Detail) => {
  const l = lump();
  l.solid.add(hoop(R, thick, c, 3, detail), new T.Matrix4().makeRotationX(-Math.PI / 2));
  return l.solid;
};
/** 火：正中一片高的，旁边两三片矮的。原点在火根 */
const flame = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    r = dice(i * 61 + 3),
    g = plan(v),
    tall = num(v, "flame"),
    deep = ink(str(v, "fire")),
    gold = blend(deep, ink("#ffb648"), 0.6),
    wide = g.R * (g.form === "bowl" ? 1.5 : 1.55),
    n = g.form === "bowl" ? 5 : 3,
    flick = i % 2 ? 1 : -1;
  drop(l.solid, {
    at: vec(0, -0.012, 0),
    lean: vec(0.06 * flick, 0, 0.03),
    tall,
    wide: Math.min(tall * 0.62, Math.max(wide, tall * 0.42)),
    low: gold,
    high: deep,
    detail,
    seed: 0,
  });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + i + 0.4,
      h = tall * r.of(0.5, 0.7),
      out = g.R * (g.form === "bowl" ? 0.52 : 0.4);
    drop(l.solid, {
      at: vec(Math.sin(a) * out, -0.012, Math.cos(a) * out),
      lean: vec(-Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1),
      ...{ tall: h, wide: h * 0.58, low: gold, high: deep, detail, seed: k + 1 },
    });
  }
  return l;
};

/** 火把：木柄裹布、铁篮、竹筒小篓；或者石墩上一只大火盆 */
export const torch: Asset = {
  id: "torch",
  name: "火把",
  group: "lamp",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.4, hz: 3.4, hush: 0.12, rustle: 0 },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "cage",
      options: [
        ["cage", "铁篮"],
        ["cloth", "裹着布"],
        ["bamboo", "竹竿小篓"],
        ["bowl", "石墩火盆"],
      ],
      roam: ["cage", "bowl", "cloth", "cage", "bamboo"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.6,
      step: 0.02,
      at: 0.86,
      u: "米",
      d: 2,
      roam: [0.66, 1.08],
    },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.9, 1.3],
    },
    {
      t: "num",
      key: "flame",
      name: "火多高",
      min: 0.06,
      max: 0.6,
      step: 0.01,
      at: 0.25,
      u: "米",
      d: 2,
      roam: [0.2, 0.33],
    },
    ...lampKnobs(0.6, 1.6),
    {
      t: "col",
      key: "fire",
      name: "火苗",
      at: "#f98f42",
      roam: ["#f98f42", "#f98f42", "#f7a94c", "#ee7a52"],
    },
    { t: "col", key: "iron", name: "铁", at: "#6c6a6d", roam: ["#6c6a6d", "#8a6f5f", "#5f7068"] },
    when("form", ["bowl"], {
      t: "col",
      key: "stone",
      name: "石头",
      at: STONE.base,
      roam: [STONE.base, "#cbb999", "#a9aeb0"],
    }),
    ...woodKnobs(),
  ],
  staging: { as: ["lamp", "pair"], mood: ["camp", "ruin", "coast", "wild", "festival"], wide: 0.18, most: 4 },
  pieces: (v) => [
    ...Array.from({ length: LOOKS }, (_, i): Piece => ({
      key: `torch|${i}|${["form", "tall", "size", "iron", "stone", "wood", "woodShade"].map((k) => v[k]).join("|")}`,
      make: (d) => body(v, i, d),
    })),
    ...Array.from({ length: LOOKS }, (_, i): Piece => ({
      key: `torch|火${i}|${["form", "size", "flame", "fire"].map((k) => v[k]).join("|")}`,
      make: (d) => flame(v, i, d),
    })),
  ],
  lay(site, v) {
    const g = plan(v),
      r = dice(site.seed * 41 + 3),
      look = site.seed % LOOKS,
      tilt = g.form === "bowl" ? 0 : 0.035,
      m = place([0, 0, 0], 0, 1, r.of(-tilt, tilt), r.of(-tilt, tilt)),
      foot = g.form === "bowl" ? 0.125 : 0.034,
      tall = num(v, "flame");
    return stand(site, SPAN, {
      puts: [
        { piece: look, m, tint: r.of(0.96, 1.04) },
        {
          piece: LOOKS + look,
          m: m.clone().multiply(place([0, g.fire, 0])),
          part: true,
          joint: "flame",
          room: tall,
        },
      ],
      feet: [{ x: 0, z: 0, rx: foot, rz: foot, bare: 0.08, dark: 0.5 }],
      blocks: [{ t: "post", x: 0, z: 0, r: Math.max(0.04, foot), top: g.H }],
      lamps: [{ ...lampOf(v, 0, g.fire + tall * 0.4, 0, 1), flame: true }],
    });
  },
};

export default rooted(torch, { at: 1.4, tall: 1.1, bare: 0.1, around: loose(0.085, SPAN) });
