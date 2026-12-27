import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Values,
} from "../../engine/things/types";
import { stovepipe } from "../houses/bits";
import { ironInk } from "../fences/iron-fence";
import { hoop, lampKnobs, lampOf, paper, rod } from "../props/lanterns";
import { metalLook, pane, timber } from "../props/parts";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { cord, pole, stand, vec } from "../scenes/common";

/* 铁皮暖炉：圆肚子的铁炉、方炉、横躺着的油桶炉。炉门里透着火光，烟囱冒烟，炉顶上坐着水壶 */

const SPAN = 0.4,
  LOOKS = 2,
  IRON = "#6a6b70";
/** 炉身多宽、炉面多高、烟囱在哪 */
const plan = (v: Values) => {
  const k = num(v, "size"),
    form = str(v, "form"),
    leg = 0.09 * k,
    R = (form === "drum" ? 0.15 : 0.17) * k,
    body = (form === "pot" ? 0.4 : form === "box" ? 0.27 : 0.3) * k,
    half = (form === "pot" ? 0.17 : form === "box" ? 0.23 : 0.27) * k,
    top = leg + body;
  return {
    k,
    form,
    leg,
    R,
    body,
    half,
    top,
    pipe: { x: form === "pot" ? 0 : -half * 0.62, z: form === "pot" ? -R * 0.42 : 0 },
    tall: num(v, "tall"),
  };
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    d = dice(i * 47 + 3),
    g = plan(v),
    { k, R, leg, top, half, form } = g,
    c = ironInk(str(v, "iron")),
    look = metalLook(top, 0.003, i + 2, c),
    trim = ironInk(str(v, "trim")),
    bright = metalLook(top, 0.002, i + 3, trim),
    far = detail === 2,
    sides = [18, 12, 8][detail],
    lathe = (
      line: [number, number][],
      o: { l?: typeof look; m?: T.Matrix4; n?: number; round?: number } = {},
    ) => {
      const one = new Solid();
      turn(
        {
          steps: line.map(([r, y]) => ({ r, y, edge: far ? 0 : 0.003 })),
          sides: o.n ?? sides,
          rib: 0,
          wobble: 0.003,
          face: (o.l ?? look).face,
          edge: (o.l ?? look).edge!,
          stuff: "plaster",
          round: o.round ?? 0.85,
          seed: i + 4,
          detail,
        },
        one,
      );
      into.add(one, o.m);
    },
    iron = (size: V3, m: T.Matrix4, colours = c, bevel = 0.005) =>
      timber({ size, seed: i * 9 + 3, bevel, wonky: 0, colours, detail }, m, into),
    lit = paper(v),
    glow = {
      mid: "#" + blend(ink("#ffd27a"), ink(lit.mid), 0.3).getHexString(),
      rim: "#" + blend(ink("#f08a3c"), ink(lit.rim), 0.2).getHexString(),
    };
  /* 三种炉身 */
  if (form === "pot") {
    lathe([
      [R * 0.62, leg * 0.9],
      [R * 0.86, leg],
      [R * 0.86, leg + 0.03 * k],
      [R * 0.78, leg + 0.045 * k],
      [R * 1.0, leg + 0.14 * k],
      [R * 1.02, leg + 0.2 * k],
      [R * 0.84, leg + 0.29 * k],
      [R * 0.72, leg + 0.33 * k],
      [R * 0.74, top - 0.05 * k],
      [R * 0.98, top - 0.035 * k],
      [R * 1.0, top - 0.008 * k],
      [0.0005, top],
    ]);
    for (let e = 0; e < 3; e++) {
      const a = (e / 3) * Math.PI * 2 + 0.5;
      rod(
        [
          [Math.cos(a) * R * 0.6, leg + 0.03 * k, Math.sin(a) * R * 0.6],
          [Math.cos(a) * R * 1.05, leg * 0.75, Math.sin(a) * R * 1.05],
          [Math.cos(a) * R * 0.95, leg * 0.2, Math.sin(a) * R * 0.95],
          [Math.cos(a) * R * 1.12, -0.012, Math.sin(a) * R * 1.12],
        ],
        0.015 * k,
        c,
        { detail, seed: e, rows: 8 },
        into,
      );
    }
  } else {
    if (form === "box") {
      /* 方炉：四面平，炉面伸出来一圈 */
      iron(
        [R * 1.7, half * 2, top - leg - 0.02 * k],
        place([0, (top + leg) / 2, 0], 0, 1, 0, Math.PI / 2)
          .multiply(place([0, 0, 0], 0, 1, 0, 0))
          .multiply(new T.Matrix4().makeRotationY(Math.PI / 2)),
      );
      iron(
        [R * 1.98, half * 2.16, 0.026 * k],
        place([0, top - 0.012 * k, 0], 0, 1, 0, Math.PI / 2).multiply(
          new T.Matrix4().makeRotationY(Math.PI / 2),
        ),
      );
    } else {
      /* 横躺着的桶：两道鼓起来的箍，上头焊一块平的炉面 */
      const m = place([0, leg + R, 0], 0, 1, 0, -Math.PI / 2);
      lathe(
        [
          [0.0005, -half],
          [R * 0.94, -half],
          [R, -half + 0.012],
          [R, -half * 0.34],
          [R * 1.045, -half * 0.3],
          [R, -half * 0.26],
          [R, half * 0.26],
          [R * 1.045, half * 0.3],
          [R, half * 0.34],
          [R, half - 0.012],
          [R * 0.94, half],
          [0.0005, half],
        ],
        { m },
      );
      iron(
        [R * 1.2, half * 1.5, 0.022 * k],
        place([0, top - 0.008 * k, 0], 0, 1, 0, Math.PI / 2).multiply(
          new T.Matrix4().makeRotationY(Math.PI / 2),
        ),
      );
    }
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        iron([0.034 * k, leg + 0.05, 0.034 * k], along2(x * half * 0.78, z * R * 0.62, leg, 0.03 * k));
  }
  /* 炉门：在前面。门框、一扇小窗透着火光、门闩 */
  const z0 = form === "pot" ? R * 1.0 : form === "box" ? R * 0.85 : R * 0.99,
    y0 = form === "pot" ? leg + 0.17 * k : (leg + top) / 2 - 0.005,
    w = 0.066 * k,
    h = 0.052 * k,
    door = place([0, y0, z0 - (form === "pot" ? 0.006 : 0.002)], 0, 1, form === "pot" ? 0 : 0);
  iron([w * 2.5, h * 2.7, 0.022 * k], door, trim);
  pane(
    [
      [-w * 0.86, -h * 0.82],
      [w * 0.86, -h * 0.82],
      [w * 0.86, h * 0.82],
      [-w * 0.86, h * 0.82],
    ].map(([x, y]) => new T.Vector3(x, y, 0.0125 * k).applyMatrix4(door)),
    into,
    glow,
  );
  if (!far) {
    for (const x of [-0.5, 0, 0.5])
      iron(
        [0.0085 * k, h * 1.74, 0.0085 * k],
        door.clone().multiply(place([x * w * 0.95, 0, 0.0145 * k])),
        trim,
        0.0015,
      );
    rod(
      (
        [
          [w * 1.1, h * 0.3, 0.012],
          [w * 1.12, h * 0.3, 0.03],
          [w * 1.12, -h * 0.4, 0.034],
        ] as V3[]
      ).map(([x, y, z]) => new T.Vector3(x, y, z * k).applyMatrix4(door).toArray() as V3),
      0.0055 * k,
      trim,
      { detail, seed: 3, rows: 6 },
      into,
    );
    /* 门底下一只接灰的小搁板 */
    iron([w * 2.7, 0.012 * k, 0.06 * k], place([0, y0 - h * 1.55, z0 + 0.018 * k]), trim, 0.0025);
  }
  /* 腰上、口上的亮箍 */
  if (form === "pot") {
    for (const [r, y] of [
      [R * 0.885, leg + 0.018 * k],
      [R * 1.015, top - 0.022 * k],
    ])
      lathe(
        [
          [r, y - 0.007 * k],
          [r + 0.006 * k, y],
          [r, y + 0.007 * k],
        ],
        { l: bright },
      );
  }
  /* 烟囱 */
  stovepipe(into, {
    at: [g.pipe.x, top - 0.004, g.pipe.z],
    r: 0.036 * k,
    tall: g.tall,
    colour: str(v, "iron") === IRON ? undefined : c.light,
    detail,
  });
  /* 炉面上：水壶或者小锅 */
  const on = str(v, "top"),
    kx = form === "pot" ? R * 0.2 : half * 0.34,
    kz = form === "pot" ? R * 0.38 : 0,
    pot = place([kx, top - 0.002, kz], form === "pot" ? 0.5 : 0.35);
  if (on === "kettle") {
    const q = 0.062 * k,
      e = ironInk(str(v, "enamel")),
      shine = metalLook(0.2, 0.002, 5, e);
    lathe(
      [
        [q * 0.85, 0],
        [q * 1.05, q * 0.14],
        [q * 1.02, q * 0.6],
        [q * 0.62, q * 1.12],
        [q * 0.5, q * 1.16],
        [q * 0.44, q * 1.28],
        [0.0005, q * 1.34],
      ],
      { l: shine, m: pot, n: far ? 7 : 13 },
    );
    if (!far) {
      const at = (p: V3[]) => p.map((s) => new T.Vector3(...s).applyMatrix4(pot).toArray() as V3);
      lathe(
        [
          [q * 0.1, q * 1.3],
          [q * 0.17, q * 1.44],
          [0.0005, q * 1.55],
        ],
        { l: bright, m: pot, n: 7 },
      );
      rod(
        at([
          [q * 0.86, q * 0.5, 0],
          [q * 1.34, q * 0.66, 0],
          [q * 1.62, q * 1.12, 0],
        ]),
        q * 0.17,
        e,
        { detail, seed: 2, rows: 7, tip: 0.62 },
        into,
      );
      rod(
        at([
          [q * 0.62, q * 1.05, 0],
          [q * 0.6, q * 1.74, 0],
          [0, q * 2.02, 0],
          [-q * 0.6, q * 1.74, 0],
          [-q * 0.62, q * 1.05, 0],
        ]),
        q * 0.085,
        trim,
        { detail, seed: 2, rows: 14 },
        into,
      );
    }
  } else if (on === "pan") {
    const q = 0.075 * k;
    lathe(
      [
        [q * 0.9, 0],
        [q * 0.98, q * 0.12],
        [q, q * 0.72],
        [q * 1.08, q * 0.78],
        [q * 1.02, q * 0.86],
        [q * 0.5, q * 1.04],
        [0.0005, q * 1.08],
      ],
      { l: metalLook(0.2, 0.002, 5, ironInk(str(v, "enamel"))), m: pot, n: far ? 7 : 14 },
    );
    if (!far) {
      lathe(
        [
          [q * 0.1, q * 1.05],
          [q * 0.2, q * 1.18],
          [0.0005, q * 1.28],
        ],
        { l: bright, m: pot, n: 7 },
      );
      for (const s of [-1, 1])
        into.add(
          hoop(q * 0.2, q * 0.055, trim, 3, detail),
          pot.clone().multiply(place([s * q * 1.16, q * 0.62, 0], 0, 1, Math.PI / 2)),
        );
    }
  }
  /* 旁边：一小堆柴，或者一桶煤 */
  const by = str(v, "by"),
    s = i % 2 ? -1 : 1,
    far2 = half + 0.17 * k;
  if (by === "wood") {
    const wood = { base: "#b48a66", light: "#dbb48a", shade: "#86634f" },
      fat = 0.034 * k;
    for (const [e, n] of [3, 2, 1].entries())
      for (let q = 0; q < n; q++) {
        const x = s * far2 + (q - (n - 1) / 2) * fat * 2.05,
          y = fat * (0.9 + e * 1.74);
        pole(into, vec(x, y, 0.02 - 0.12 * k * d.of(0.9, 1.1)), vec(x, y, 0.02 + 0.12 * k * d.of(0.9, 1.1)), {
          ...{ from: fat * d.of(0.92, 1.05), colours: wood, seed: i * 7 + e * 3 + q, detail, sides: 7 },
          ends: "both",
        });
      }
  }
  if (by === "coal") {
    const q = 0.08 * k,
      m = place([s * far2 * 0.96, 0, 0.05], 0.4);
    lathe(
      [
        [q * 0.72, -0.01],
        [q * 0.74, 0.004],
        [q, q * 1.3],
        [q * 1.07, q * 1.34],
        [q * 1.0, q * 1.42],
        [q * 0.9, q * 1.3],
      ],
      { l: bright, m, n: far ? 7 : 13 },
    );
    const coal = ink("#4d474d"),
      up = ink("#8b828a");
    for (let e = 0; e < (far ? 3 : 8); e++) {
      const a = e * 2.4,
        q2 = e ? q * 0.52 : 0,
        lumpy = new Solid();
      turn(
        {
          steps: [
            { r: 0.0005, y: -q * 0.24, edge: 0 },
            { r: q * 0.3, y: 0, edge: 0 },
            { r: 0.0005, y: q * 0.26, edge: 0 },
          ],
          sides: 5,
          rib: 0,
          wobble: 0.1,
          face: (n) => blend(coal, up, smooth(0, 1, n.y) * 0.6),
          edge: () => up,
          stuff: "plaster",
          round: 0,
          seed: e + 3,
          detail: 2,
        },
        lumpy,
      );
      into.add(
        lumpy,
        m
          .clone()
          .multiply(
            place([Math.cos(a) * q2, q * (1.28 + (e ? 0 : 0.18)), Math.sin(a) * q2], e, 1, d.of(-0.5, 0.5)),
          ),
      );
    }
    if (!far)
      cord(
        into,
        Array.from({ length: 7 }, (_, e) =>
          vec(
            Math.cos((e / 6) * Math.PI) * q * 1.02,
            q * 1.36 + Math.sin((e / 6) * Math.PI) * q * 0.9,
            0,
          ).applyMatrix4(m),
        ),
        { r: 0.0042, colour: "#9b948f", detail, rows: 10, plain: true },
      );
  }
  return l;
};
/** 往外撇一点的短腿 */
const along2 = (x: number, z: number, leg: number, out: number) => {
  const a = new T.Vector3(x + Math.sign(x) * out, -0.02, z + Math.sign(z) * out),
    b = new T.Vector3(x, leg + 0.03, z),
    y = b.clone().sub(a).normalize();
  return new T.Matrix4().compose(
    a.add(b).multiplyScalar(0.5),
    new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), y),
    new T.Vector3(1, 1, 1),
  );
};

export const stove: Asset = {
  id: "tin-stove",
  name: "铁皮暖炉",
  group: "lamp",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.22, hz: 5.4, hush: 0.3, rustle: 0, stiff: true },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "炉子",
      at: "pot",
      options: [
        ["pot", "圆肚子"],
        ["box", "方的"],
        ["drum", "横着的桶"],
      ],
      roam: ["drum", "pot", "box", "pot"],
    },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.7,
      max: 1.7,
      step: 0.05,
      at: 1.1,
      u: "倍",
      d: 2,
      roam: [0.95, 1.3],
    },
    {
      t: "num",
      key: "tall",
      name: "烟囱多高",
      min: 0.2,
      max: 1.2,
      step: 0.02,
      at: 0.58,
      u: "米",
      d: 2,
      roam: [0.42, 0.78],
    },
    {
      t: "sel",
      key: "top",
      name: "炉面上",
      at: "kettle",
      options: [
        ["kettle", "坐着水壶"],
        ["pan", "炖着小锅"],
        ["none", "空着"],
      ],
      roam: ["kettle", "kettle", "pan"],
    },
    {
      t: "sel",
      key: "by",
      name: "旁边",
      at: "wood",
      options: [
        ["none", "没有"],
        ["wood", "码着柴"],
        ["coal", "一桶煤"],
      ],
      roam: ["wood", "none", "coal", "wood"],
    },
    {
      t: "col",
      key: "iron",
      name: "铁皮",
      at: IRON,
      roam: [IRON, IRON, "#7fa19d", "#b9705e", "#e3dac8", "#7f8f6f"],
    },
    { t: "col", key: "trim", name: "炉门和箍", at: "#a1917c", roam: ["#a1917c", "#b98f5c", "#77787d"] },
    {
      t: "col",
      key: "enamel",
      name: "水壶",
      at: "#d07a62",
      roam: ["#d07a62", "#8fb3b0", "#efe6d2", "#dcb25f"],
    },
    ...lampKnobs(0.45, 1.1),
  ],
  staging: { as: ["near", "lamp"], mood: ["winter", "camp", "village"], wide: 0.4 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `stove|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const g = plan(v),
      i = site.seed % LOOKS,
      s = i % 2 ? -1 : 1,
      by = str(v, "by"),
      deep = g.form === "pot" ? g.R : g.R * 0.9,
      feet: Foot[] = [
        { x: 0, z: 0, rx: g.half * 1.02, rz: deep, bare: 0.09, dark: 0.5 },
        ...(by === "none"
          ? []
          : [
              {
                x: s * (g.half + 0.17 * g.k),
                z: 0.02,
                rx: 0.09 * g.k,
                rz: (by === "wood" ? 0.12 : 0.08) * g.k,
                bare: 0.06,
                dark: 0.4,
              },
            ]),
      ],
      blocks: Block[] = [
        { t: "slab", x: 0, z: 0, rx: g.half * 1.05, rz: deep * 1.05, yaw: 0, top: g.top },
        { t: "post", x: g.pipe.x, z: g.pipe.z, r: 0.045 * g.k, top: g.top + g.tall },
      ],
      laid = stand(site, SPAN, {
        puts: [{ piece: i, m: place([0, 0, 0]), tint: dice(site.seed * 13 + 3).of(0.97, 1.03) }],
        feet,
        blocks,
        lamps: [{ ...lampOf(v, 0, g.leg + 0.16 * g.k, deep + 0.09, 1, 0.07), face: 0 }],
      }),
      q = site.r / SPAN,
      [x, z] = site.points[0],
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw);
    /* 灯照的是炉门前面：转到背后就看不见火光 */
    laid.lamps = laid.lamps?.map((e) => ({ ...e, face: site.yaw }));
    return {
      ...laid,
      vents: [
        {
          x: x + (g.pipe.x * c + g.pipe.z * n) * q,
          z: z + (g.pipe.z * c - g.pipe.x * n) * q,
          y: (g.top + g.tall + 0.03) * q,
          r: 0.03 * g.k * q,
        },
      ],
    };
  },
};

export default rooted(stove, { tall: 0.85 });
