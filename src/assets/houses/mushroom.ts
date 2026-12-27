import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, on, str, type Detail, type Knob, type Values } from "../../engine/things/types";
import { chimney, stoop } from "./bits";
import { footing, wallOf } from "./clad";
import { BARE, type Build, colour, count, house, lampAt, metres, ringPlot, roams, WOOD } from "./common";
import { doorGlow, doorLamp, extraKnobs } from "./extras";
import { fitKnobs, fitOf, glaze, onRing } from "./fit";
import { hemRing } from "./hem";
import { door, doorSize } from "./openings";
import { disc, drum, hoop, loft, slab, vec, type XY } from "./slab";
import { courses, doorInk, ringBed, wallShade } from "./wall";

/** 伞盖的颜色：第一种由人挑，另外几种跟着种子换 */
const DYES = ["#d9975c", "#c98aa0", "#8fae9c", "#b98467"];
type Cap = {
  /** 伞多宽（半径）、从伞沿到伞顶多高、伞沿离地多高 */ R: number;
  rise: number;
  y: number;
  /** 伞柄多粗，菌褶收到那里 */ stem: number;
  /** 有多扁：0 尖一点，1 平顶 */ flat: number;
  colour: string;
  seed: number;
};
/** 伞面的轮廓：t 从伞沿 0 到伞顶 1，返回半径和高 */
const arc = (c: Cap, t: number): XY => {
  const a = -0.5 + t * (Math.PI / 2 + 0.5),
    /* 下沿往里卷一圈，上面是压扁的半球 */
    q = Math.cos(a),
    s = Math.sin(a),
    flat = 1 + 0.32 * c.flat;
  return [
    c.R * (a < 0 ? q : Math.max(0, q) ** (1 / flat)) * (a < 0 ? 1 - 0.02 * a : 1),
    c.y + (a < 0 ? s * c.rise * 0.42 : c.rise * s ** (1 + 0.08 * c.flat)),
  ];
};
/** 伞沿不是平的：前后掀起来一点，露出门窗，两边垂下去 */
const wave = (c: Cap, a: number) => c.R * (0.085 * Math.cos(a * 2) + 0.012 * Math.sin(a * 3 + c.seed));
/** 伞面上的一点：正面、朝外的方向 */
const onCap = (c: Cap, u: number, t: number) => {
  const [r, y] = arc(c, t),
    [r1, y1] = arc(c, Math.min(1, t + 0.01)),
    [r0, y0] = arc(c, Math.max(0, t - 0.01)),
    a = u * Math.PI * 2,
    /* 不是正圆：几处微微鼓一点 */
    lump = 1 + 0.018 * Math.sin(a * 3 + c.seed) + 0.012 * Math.sin(a * 2 - c.seed * 2),
    l = Math.hypot(r1 - r0, y1 - y0) || 1,
    nr = (y1 - y0) / l,
    ny = -(r1 - r0) / l;
  return {
    p: vec(Math.sin(a) * r * lump, y + wave(c, a) * Math.max(0, 1 - t * 1.2), Math.cos(a) * r * lump),
    N: vec(Math.sin(a) * nr, ny, Math.cos(a) * nr).normalize(),
    X: vec(Math.cos(a), 0, -Math.sin(a)),
  };
};
const cap = (
  into: Solid,
  c: Cap,
  spots: { u: number; t: number; r: number }[],
  cream: string,
  detail: Detail,
) => {
  const far = detail === 2,
    nu = far ? 14 : detail ? 24 : 44,
    nt = far ? 5 : detail ? 9 : 16,
    base = ink(c.colour),
    light = blend(base, ink("#ffe0c4"), 0.3),
    deep = blend(base.clone().multiplyScalar(0.7), ink("#7a3f58"), 0.2),
    pale = ink(cream),
    gill = blend(pale, ink("#c79a86"), 0.45),
    ids = Array.from({ length: nt + 1 }, (_, j) => {
      const t = j / nt;
      return Array.from({ length: nu + 1 }, (_, i) => {
        const { p, N } = onCap(c, i / nu, t);
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [N.x, N.y, N.z],
            ink: blend(blend(base, light, smooth(0.45, 1, t) * 0.7), deep, smooth(0.3, 0.02, t) * 0.55),
            skin: [(i / nu) * c.R * 5, t * c.R * 1.5],
          },
          "plaster",
          c.seed,
        );
      });
    });
  for (let j = 0; j < nt; j++)
    for (let i = 0; i < nu; i++) into.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  /* 伞沿底下：一圈浅边，再往里是一条条菌褶，收到伞柄上 */
  const [r0, y0] = arc(c, 0),
    n = far ? 14 : detail ? 28 : 56,
    ring = (r: number, y: number, i: number, k: number) => {
      const a = (i / n) * Math.PI * 2,
        lump = 1 + (0.018 * Math.sin(a * 3 + c.seed) + 0.012 * Math.sin(a * 2 - c.seed * 2)) * k;
      return vec(Math.sin(a) * r * lump, y + wave(c, a) * k, Math.cos(a) * r * lump);
    },
    put = (p: T.Vector3, N: T.Vector3, col: T.Color, open: number, edge = 0) =>
      into.put(
        { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: col, skin: [p.x, p.z], open, edge },
        "plaster",
        c.seed + 1,
      );
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2,
      way = i % 2 && !far ? 0.24 : -0.24,
      down = vec(
        -Math.sin(a) * 0.3 + Math.cos(a) * way,
        -1,
        -Math.cos(a) * 0.3 - Math.sin(a) * way,
      ).normalize(),
      tone = blend(gill, pale, i % 2 ? 0.55 : 0.1),
      steps: [number, number, number, number][] = [
        [r0, y0, 1, 0.95],
        [r0 * 0.955, y0 + 0.004, 1, 0.9],
        [(r0 + c.stem) * 0.52, y0 + c.rise * 0.12, 0.5, 0.72],
        [c.stem * 0.92, y0 + c.rise * 0.2, 0, 0.5],
      ];
    for (let k = 0; k < 3; k++) {
      const [ra, ya, la, oa] = steps[k],
        [rb, yb, lb, ob] = steps[k + 1],
        col = k ? tone : pale,
        m = k ? down : vec(0, -1, 0);
      into.quad(
        put(ring(ra, ya, i + 1, la), m, col, oa, k ? 0 : 1),
        put(ring(ra, ya, i, la), m, col, oa, k ? 0 : 1),
        put(ring(rb, yb, i, lb), m, col, ob),
        put(ring(rb, yb, i + 1, lb), m, col, ob),
      );
    }
  }
  /* 白点：圆圆的一小片，贴着伞面鼓起来 */
  for (const [k, s] of spots.entries()) {
    const rings = Math.min(3, Math.floor(s.r / (far ? 0.12 : 0.06))),
      f = onCap(c, s.u, s.t),
      up = new T.Vector3().crossVectors(f.N, f.X),
      whole = arc(c, s.t)[0],
      /* 从这一点往横、往上走几厘米，落回伞面上 */
      wrap = (x: number, y: number) => {
        const g = onCap(
          c,
          s.u + x / (Math.PI * 2 * Math.max(0.06, whole)),
          Math.min(1, s.t + y / (c.R * 1.45)),
        );
        return { o: g.p, X: g.X, Y: up, N: g.N };
      };
    if (s.t > 0.9) {
      /* 伞顶那一颗：经纬线在这儿挤成一点，改用平放的圆片 */
      const [, y] = arc(c, 1);
      slab(
        into,
        (x, q) => ({
          o: vec(x, y - ((x * x + q * q) / (c.R * c.R)) * c.rise * 0.42, -q),
          X: vec(1, 0, 0),
          Y: vec(0, 0, -1),
          N: vec(0, 1, 0),
        }),
        {
          stuff: "plaster",
          face: pale,
          edge: blend(pale, ink("#ffffff"), 0.3),
          side: gill,
          rim: disc(s.r, far ? 8 : 18),
          from: -0.012,
          thick: 0.024,
          bevel: far ? 0 : 0.01,
          puff: 0.006,
          soft: 0.3,
          rings,
        },
      );
      continue;
    }
    slab(into, wrap, {
      stuff: "plaster",
      face: pale,
      edge: blend(pale, ink("#ffffff"), 0.3),
      side: gill,
      rim: disc(s.r, far ? 8 : 18).map(([x, y]): XY => [x, y * 0.94]),
      from: -0.012,
      thick: 0.024,
      bevel: far ? 0 : 0.01,
      puff: 0.006,
      soft: 0.3,
      rings,
      seed: k + 3,
    });
  }
};

/** 蘑菇屋：胖胖的奶白菌柄当墙，一顶大红伞盖当屋顶，伞上几个白点，侧面有时再长出一朵小的 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 59 + 43),
    low = num(v, "wide") / 2,
    H = num(v, "tall"),
    top = low * 0.86,
    foot = footing(v, H * 0.5, 0.4),
    /* 菌柄是它自己的料，不换；门窗照样能换 */
    skin = wallOf(v, { at: "plaster" }, "plaster"),
    fit = fitOf(v, skin),
    { stone, wood } = skin,
    dye = on(v, "vary") && look ? DYES[look - 1] : str(v, "cap"),
    cream = str(v, "wall"),
    /* 菌柄：底下撑开，腰里微微鼓 */
    radius = (y: number) => {
      const t = Math.min(1.1, Math.max(0, y / H));
      return (
        low +
        (top - low) * t ** 1.3 +
        0.045 * Math.sin(Math.PI * Math.min(1, t)) +
        0.05 * Math.exp(-Math.max(0, y) / 0.12)
      );
    },
    main: Cap = {
      R: low + num(v, "over"),
      rise: num(v, "rise"),
      y: H + 0.05 + num(v, "rise") * 0.16,
      stem: radius(H),
      flat: num(v, "flat"),
      colour: dye,
      seed: look + 1,
    },
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.35, low * 0.6),
      Math.min(0.56, H - 0.06),
      low * 0.84,
    ),
    n = num(v, "windows"),
    windows = Array.from({ length: n }, (_, i) => ({
      a: (look % 2 ? -1 : 1) * (0.98 + i * (n > 1 ? 4.3 / n : 0)) + r.of(-0.06, 0.06),
      y: foot + (H - foot) * 0.6,
    })),
    many = num(v, "spots"),
    /* 白点绕着伞撒开，大小岔开，前面总有一颗大的 */
    turn = r.of(-0.1, 0.1),
    spots = Array.from({ length: many }, (_, i) => {
      const t = i === many - 1 && many > 4 ? 1 : 0.36 + 0.34 * ((i * 0.618 + 0.35) % 1);
      return {
        u: turn + 0.055 + ((i * 0.382) % 1),
        t,
        r:
          main.R * (i % 3 === 0 ? 0.17 : i % 3 === 1 ? 0.105 : 0.135) * num(v, "spot") * (t > 0.6 ? 0.92 : 1),
      };
    }).reduce<{ u: number; t: number; r: number; p: T.Vector3 }[]>((l, s) => {
      /* 和前面的叠上了就不要了 */
      const { p } = onCap(main, s.u, s.t);
      if (l.every((q) => q.p.distanceTo(p) > (q.r + s.r) * 1.06)) l.push({ ...s, p });
      return l;
    }, []),
    pal = on(v, "pal") && look % 5 !== 0 && look % 5 !== 3,
    way = look % 2 ? 1 : -1,
    /* 旁边的小蘑菇：不住人，长在墙角 */
    kid = { x: way * (low + 0.2), z: low * 0.42, r: 0.085, tall: 0.3 },
    /* 伞顶上又冒出来的一朵：楼上的小阁楼 */
    bud = on(v, "bud") ? { x: way * main.R * 0.2, R: main.R * 0.44, tall: main.rise * 0.34 } : undefined,
    glow = on(v, "porch-lamp")
      ? { x: -way * (doorW / 2 + 0.15), y: Math.min(doorH * 0.9, H - 0.12), z: radius(doorH * 0.8) * 0.94 }
      : undefined,
    stackX = -way * main.R * 0.34,
    stackZ = -main.R * 0.3;
  return {
    parts: [],
    feet: [
      ...ringPlot(radius(0) + 0.02, BARE, { z: radius(0) + 0.18, r: doorW * 0.65 }),
      ...(pal
        ? [{ x: kid.x, z: kid.z, rx: kid.r * 1.2, rz: kid.r * 1.2, bare: 0.08, lush: -0.42, dark: 0.35 }]
        : []),
    ],
    blocks: [{ t: "post", x: 0, z: 0, r: radius(0.1), top: H + main.rise * 0.6 }],
    hem: [
      hemRing(radius(0) + 0.03, [
        { x: 0, z: radius(0), r: doorW / 2 + 0.11 },
        ...(pal ? [{ x: kid.x, z: kid.z, r: kid.r }] : []),
      ]),
    ],
    vents: on(v, "stack") ? [{ x: stackX, y: main.y + main.rise + 0.13, z: stackZ, r: 0.055 }] : undefined,
    lamps: [
      ...windows.map((w) => {
        const d = radius(w.y) + 0.08;
        return lampAt(Math.sin(w.a) * d, w.y, Math.cos(w.a) * d);
      }),
      ...(glow ? [doorGlow(glow)] : []),
    ],
    *body(into, detail, leafy) {
      into.zone = "wall";
      const far = detail === 2,
        around = far ? 14 : 28,
        shade = wallShade(H, 0.62),
        white = ink(cream),
        warm = blend(white, ink("#d9a878"), 0.34);
      loft(
        into,
        (far
          ? [-0.2, 0, H * 0.5, H + main.rise * 0.25]
          : [-0.2, 0, 0.1, H * 0.3, H * 0.55, H * 0.8, H + main.rise * 0.25]
        ).map((y) => hoop(radius(y), y, around)),
        {
          stuff: "plaster",
          ink: (p) => blend(white, warm, 0.5 * (1 - smooth(0.1, 0.5, p.y)) + 0.4 * smooth(H * 0.7, H, p.y)),
          open: (p) => shade(p.y),
        },
      );
      if (foot > 0.04) {
        if (far)
          loft(
            into,
            [0, foot].map((y) => hoop(radius(y) + 0.02, y, around)),
            { stuff: "stone", ink: () => ink(stone.base) },
          );
        else {
          const wrap = drum(radius, Math.PI, low);
          ringBed(into, wrap, { low, foot, door: doorW, stone, detail });
          courses(into, {
            wrap,
            x0: -Math.PI * low,
            x1: Math.PI * low,
            y0: -0.04,
            y1: foot,
            size: 0.14,
            colours: stone,
            seed: look + 12,
            detail,
            lift: 0.028,
            curl: 0.12,
            skip: (x, y) => Math.PI * low - Math.abs(x) < doorW / 2 + 0.05 && y < doorH,
            open: (_, y) => 0.6 + 0.4 * smooth(0, 0.16, y),
          });
        }
      }
      door(into, {
        /* 墙是鼓的，门板却是直的：上下拉一条直线，门板才不会陷进墙里 */
        wrap: drum(
          (y) => radius(0.03) + ((radius(doorH * 0.9) - radius(0.03)) * y) / (doorH * 0.9) + 0.045,
          0,
        ),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: v.surround === "auto" && look % 5 === 2 ? undefined : fit.stone,
        frame: wood,
        seed: look + 35,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      yield;
      stoop(into, 0, radius(0) + 0.02, doorW, stone, look, detail);
      glaze(
        { solid: into, leafy },
        fit,
        windows.map((w, i) => ({
          ...onRing(radius, w.a),
          x: 0,
          y: w.y,
          kind: fit.pane ?? "round",
          size: Math.min(0.23, (H - foot) * 0.48) * ((fit.pane ?? "round") === "round" ? 1 : 0.78),
          seed: look * 4 + i,
          lift: 0.008,
          box: on(v, "box") ? i : undefined,
        })),
        { wood, detail, seed: look },
      );
      into.zone = "roof";
      cap(into, main, spots, cream, detail);
      if (glow) doorLamp(into, glow, wood, look + 80, detail);
      if (bud) {
        const k = new Solid(),
          stem = bud.R * 0.58,
          y0 = main.y + main.rise * 0.8,
          y1 = main.y + main.rise + bud.tall,
          small: Cap = { R: bud.R, rise: bud.R * 0.92, y: y1, stem, flat: 0.35, colour: dye, seed: look + 9 };
        loft(
          k,
          [y0, (y0 + y1) / 2, y1 + small.rise * 0.2].map((y) => hoop(stem, y, far ? 9 : 18)),
          { stuff: "plaster", ink: () => white, open: (p) => 0.7 + 0.3 * smooth(y0, y0 + 0.2, p.y) },
        );
        cap(
          k,
          small,
          [0.06, 0.4, 0.74].map((u, i) => ({ u, t: 0.46 + 0.12 * (i % 2), r: small.R * 0.19 })),
          cream,
          far ? 2 : 1,
        );
        into.add(k, place([bud.x, 0, 0], 0));
        glaze(
          { solid: into, leafy },
          fit,
          [
            {
              on: (x, y) => {
                const q = drum(() => stem, 0)(x, y);
                q.o.x += bud.x;
                return q;
              },
              x: 0,
              y: main.y + main.rise + bud.tall * 0.5 + 0.01,
              kind: "round",
              size: Math.min(0.14, bud.tall * 0.8),
              seed: look + 3,
              lift: 0.01,
            },
          ],
          { wood, detail: far ? 2 : 1 },
        );
      }
      yield;
      if (on(v, "stack")) {
        /* 烟囱从伞面里长出来 */
        const far0 = Math.hypot(stackX, stackZ) + 0.1;
        let t = 1;
        while (t > 0.2 && arc(main, t)[0] < far0) t -= 0.02;
        chimney(into, {
          x: stackX,
          z: stackZ,
          from: arc(main, t)[1] - 0.06,
          to: main.y + main.rise + 0.13,
          wide: 0.17,
          colours: stone,
          seed: look + 2,
          detail,
        });
      }
      if (pal) {
        const k = new Solid(),
          small: Cap = {
            R: kid.r * 2.1,
            rise: kid.r * 1.5,
            y: kid.tall,
            stem: kid.r * 0.8,
            flat: 0.5,
            colour: dye,
            seed: look + 5,
          };
        loft(
          k,
          [-0.1, 0, kid.tall * 0.5, kid.tall + kid.r * 0.3].map((y) =>
            hoop(kid.r * (1.15 - 0.35 * smooth(0, kid.tall, y)), y, far ? 7 : 14),
          ),
          {
            stuff: "plaster",
            ink: (p) => blend(warm, white, smooth(0, 0.2, p.y)),
            open: (p) => 0.62 + 0.38 * smooth(0, 0.14, p.y),
          },
        );
        cap(
          k,
          small,
          [0.12, 0.45, 0.8].map((u, i) => ({ u, t: 0.5 + 0.1 * (i % 2), r: small.R * 0.2 })),
          cream,
          detail === 0 ? 1 : detail,
        );
        into.add(k, place([kid.x, 0, kid.z], 0, 1, 0.05, way * -0.08));
      }
    },
  };
};
export const mushroom = house({
  id: "mushroom-house",
  name: "蘑菇屋",
  staging: { as: ["hero"], mood: ["garden", "wild", "festival"], wide: 1.0 },
  knobs: [
    roams(metres("wide", "多粗", 0.8, 1.8, 1.16, 0.02), [0.92, 1.5]),
    roams(metres("tall", "墙多高", 0.5, 1.2, 0.66, 0.02), [0.6, 1]),
    roams(metres("over", "伞伸多远", 0.1, 0.6, 0.37, 0.01), [0.24, 0.5]),
    roams(metres("rise", "伞多高", 0.25, 1.1, 0.72, 0.02), [0.44, 1]),
    { t: "num", key: "flat", name: "伞多平", min: 0, max: 1, step: 0.05, at: 0.25, d: 2, roam: [0, 0.95] },
    roams(count("spots", "几个白点", 0, 14, 8), [4, 13]),
    {
      t: "num",
      key: "spot",
      name: "白点多大",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 1.15,
      u: "倍",
      d: 2,
      roam: [0.7, 1.5],
    },
    roams(metres("plinth", "石墙脚多高", 0, 0.4, 0.17, 0.01), [0.05, 0.26]),
    roams(count("windows", "几扇窗", 0, 4, 2), [2, 3]),
    ...fitKnobs({ door: "arch", pane: "round", box: false }),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.7 },
    { t: "tog", key: "pal", name: "旁边长一朵小的", at: true },
    { t: "tog", key: "bud", name: "顶上再长一朵", zone: "roof", at: false, roam: 0.35 },
    ...extraKnobs({ lantern: 0.5 }),
    { t: "tog", key: "vary", name: "伞的颜色换着来", at: true },
    colour("cap", "伞盖", "#d4705a"),
    {
      ...colour("wall", "菌柄和白点", "#fff0d8"),
      roam: ["#fff0d8", "#fdf5ea", "#fbe7d2", "#f4ecd2", "#f3e6de"],
    } as Knob,
    colour("wood", "木头", WOOD),
  ],
  dyes: { cap: null },
  build,
});

export default mushroom;
