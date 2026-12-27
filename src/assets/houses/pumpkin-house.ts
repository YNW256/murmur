import * as T from "three";
import { blend, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, on, type Detail, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { broadLeaves, FRESH } from "../props/greens";
import { stoop, stovepipe } from "./bits";
import { wallOf } from "./clad";
import {
  BARE,
  BUILT,
  colour,
  count,
  house,
  lampAt,
  LOWER,
  metres,
  ringPlot,
  roams,
  STONE,
  WOOD,
  type Build,
} from "./common";
import type { Cover } from "./cover";
import { cap, doorGlow, doorLamp } from "./extras";
import { fitKnobs, fitOf, glaze, type Pane } from "./fit";
import { hemRing } from "./hem";
import { door, doorSize, SURROUND } from "./openings";
import { corral, flat, loft, vec, type Wrap } from "./slab";
import { doorInk, wallShade } from "./wall";

type Gourd = {
  R: number;
  H: number;
  ribs: number;
  /** 棱有多深 */ deep: number;
  colour: string;
  /** 门窗那几处，棱压平一点：转到几度、多宽 */ calm: { a: number; w: number }[];
};
/** 南瓜皮上的一点：a 绕到几度，b 从地面切口 0 到顶 1 */
const skinOf = (g: Gourd) => {
  const yc = g.H * 0.45,
    h0 = g.H * 0.62,
    h1 = g.H * 0.57,
    b0 = -Math.asin(yc / h0),
    calm = (a: number) =>
      g.calm.reduce((k, c) => {
        const d = Math.abs(Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)));
        return Math.min(k, 0.22 + 0.78 * smooth(c.w, c.w * 1.9, d));
      }, 1),
    /** 0 在沟里，1 在棱背上 */
    rib = (a: number) => Math.abs(Math.sin((a * g.ribs) / 2)) ** 0.62,
    at = (a: number, t: number) => {
      const b = b0 + (Math.PI / 2 - b0) * t,
        s = Math.sin(b),
        r = g.R * Math.max(0, Math.cos(b)) ** 0.82 * (1 - g.deep * (1 - rib(a)) * calm(a)),
        y = yc + (s < 0 ? h0 : h1) * s - g.H * 0.13 * Math.exp(-((r / (g.R * 0.36)) ** 2));
      return vec(Math.sin(a) * r, y, Math.cos(a) * r);
    };
  return {
    at,
    rib,
    /** 离地 y 高的地方，在第几成 */
    level: (y: number) => {
      const k = (y - yc) / (y < yc ? h0 : h1);
      return (Math.asin(Math.max(-1, Math.min(1, k))) - b0) / (Math.PI / 2 - b0);
    },
  };
};
const gourd = (into: Solid, g: Gourd, seed: number, detail: Detail) => {
  const s = skinOf(g),
    per = detail === 2 ? 2 : detail ? 4 : 6,
    n = g.ribs * per,
    rows = detail === 2 ? 5 : detail ? 9 : 15,
    base = ink(g.colour),
    light = blend(base, ink("#ffeabf"), 0.34),
    deep = blend(base.clone().multiplyScalar(0.74), ink("#8a4a4c"), 0.22);
  into.cut();
  const ids = Array.from({ length: rows + 1 }, (_, j) => {
    const t = j / rows;
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2,
        e = 0.02,
        p = s.at(a, t),
        A = s.at(a + e, t).sub(s.at(a - e, t)),
        B = s.at(a, Math.min(0.995, t + e)).sub(s.at(a, Math.max(0, t - e))),
        N = A.cross(B).normalize(),
        k = s.rib(a);
      if (t > 0.985) N.set(0, 1, 0);
      return into.put(
        {
          p: [p.x, p.y - (j ? 0 : 0.06), p.z],
          n: [N.x, N.y, N.z],
          ink: blend(blend(deep, base, smooth(0.05, 0.6, k)), light, smooth(0.35, 1, t) * 0.55 * k),
          skin: [a * g.R, t * g.H * 1.6],
          open: (0.66 + 0.34 * smooth(0.05, 0.6, k)) * (0.72 + 0.28 * smooth(0, 0.18, p.y)),
        },
        "plaster",
        seed,
      );
    });
  });
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) into.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
};
/** 瓜蒂：五道棱，往一边弯，顶上斜斜一个切口 */
const stem = (
  into: Solid,
  o: { at: T.Vector3; r: number; long: number; lean: number; seed: number; detail: Detail },
) => {
  const { at, r, long, lean, detail } = o;
  limb(
    {
      path: [
        at.clone().add(vec(0, -r * 0.5, 0)),
        at.clone().add(vec(lean * 0.1, long * 0.45, 0)),
        at.clone().add(vec(lean * 0.55, long * 0.86, 0.02)),
        at.clone().add(vec(lean * 1.1, long, 0.03)),
      ],
      radius: (t) => r * (1.5 - 0.95 * smooth(0, 0.35, t) + 0.16 * smooth(0.8, 1, t)),
      lobe: (a) => 1 + 0.14 * Math.cos(a * 5),
      around: detail === 2 ? 6 : detail ? 10 : 20,
      rows: detail === 2 ? 3 : 10,
      cap: true,
      colours: { base: "#8f9a62", light: "#c3c88b", shade: "#69754f" },
      seed: o.seed,
    },
    into,
  );
};
/** 南瓜屋：一只大南瓜掏空了住人。门开在一截小门廊里，瓜蒂弯弯地翘着，脚边铺着大叶子 */
const build = (v: Values, look: number): Build => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    wall = wallOf(v, { at: "plaster" }, "plaster"),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    way = look % 2 ? -1 : 1,
    n = Math.round(num(v, "windows")),
    { wide: doorW, tall: doorH } = doorSize(fit.door, 0.32, Math.min(0.54, H * 0.62), 0.42),
    /* 窗错开着放，不和门凑成一张脸：第一扇偏在一侧，别的绕到后面 */
    windows = Array.from({ length: n }, (_, i) => ({
      a: way * (0.98 + (i * 4.3) / Math.max(1, n)),
      y: H * (0.5 + (i % 2 ? 0.1 : 0)),
    })),
    main: Gourd = {
      R,
      H,
      ribs: Math.round(num(v, "ribs")),
      deep: num(v, "deep"),
      colour: String(v.skin),
      calm: windows.map((w) => ({ a: w.a, w: 0.2 / R })),
    },
    s = skinOf(main),
    /* 门廊：从瓜肚子里伸出来一截 */
    pw = doorW + SURROUND * 2 + 0.05,
    front = R * 0.98 + 0.08,
    ph = doorH + SURROUND + 0.05,
    size = Math.min(0.24, H * 0.24),
    panes: Pane[] = windows.map((w, i) => {
      const t = s.level(w.y),
        p = s.at(w.a, t),
        e = 0.03,
        N = s
          .at(w.a + e, t)
          .sub(s.at(w.a - e, t))
          .cross(s.at(w.a, t + e).sub(s.at(w.a, t - e)))
          .normalize(),
        X = vec(Math.cos(w.a), 0, -Math.sin(w.a)),
        Y = N.clone().cross(X).normalize(),
        on: Wrap = (x, y) => ({ o: p.clone().addScaledVector(X, x).addScaledVector(Y, y), X, Y, N });
      return { on, x: 0, y: 0, kind: fit.pane ?? "round", size, seed: look + i, lift: 0.016 };
    }),
    glow = on(v, "porch-lamp") ? { x: way * (pw / 2 + 0.07), y: ph * 0.86, z: front - 0.06 } : undefined,
    kid = on(v, "kid") ? { x: -way * (R + 0.26), z: R * 0.46, r: 0.2 } : undefined,
    top = s.at(0, 1).y,
    pipe = { x: -way * R * 0.42, z: -R * 0.3 },
    pipeY = s.at(Math.atan2(pipe.x, pipe.z), 0.78).y,
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(0, 0);
        return {
          ...lampAt(q.o.x + q.N.x * 0.08, q.o.y, q.o.z + q.N.z * 0.08),
          face: Math.atan2(q.N.x, q.N.z),
        };
      }),
      ...(glow ? [doorGlow(glow)] : []),
    ],
    r0 = s.at(0.3, 0).length(),
    shake: Cover = {
      kind: "shake",
      form: "shake",
      size: 0.1,
      unit: 0.16,
      colour: String(v.shake),
      cool: false,
      messy: 1,
      thick: 0.05,
      tall: 0,
      bloom: 0,
      rise: 0,
    };
  return {
    parts: [],
    feet: [
      ...ringPlot(r0 * 1.12, BARE * 1.3, { z: front + 0.2, r: doorW * 0.65 }),
      { x: 0, z: front - 0.16, rx: pw * 0.5, rz: 0.17, bare: 0.09, lush: LOWER, dark: 0.45 },
      ...(kid
        ? [{ x: kid.x, z: kid.z, rx: kid.r * 0.8, rz: kid.r * 0.8, bare: 0.08, lush: LOWER, dark: 0.4 }]
        : []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: R * 0.92, top: H * 0.8 },
      { t: "post", x: 0, z: front - 0.18, r: pw * 0.46, top: ph },
      ...(kid ? [{ t: "ball" as const, x: kid.x, y: kid.r * 0.7, z: kid.z, r: kid.r }] : []),
    ],
    hem: [
      hemRing(r0 * 1.14, [
        { x: 0, z: front - 0.05, r: pw * 0.62 },
        ...(kid ? [{ x: kid.x, z: kid.z, r: kid.r }] : []),
      ]),
    ],
    lamps,
    vents: on(v, "stack") ? [{ x: pipe.x, y: pipeY + 0.42, z: pipe.z, r: 0.035 }] : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2;
      into.zone = "wall";
      gourd(into, main, look + 3, detail);
      yield;
      into.zone = "trim";
      stem(into, {
        at: vec(0, top, 0),
        r: R * 0.125,
        long: num(v, "stem"),
        lean: way * 0.16,
        seed: look,
        detail,
      });
      /* 一根卷须从蒂根上绕出来，搭在瓜背上 */
      if (!far)
        limb(
          {
            path: Array.from({ length: 22 }, (_, i) => {
              const t = i / 21,
                a = way * (0.7 + t * 0.7),
                p = s.at(a, 0.97 - t * 0.34),
                k = 0.05 * smooth(0.45, 1, t),
                q = t * 17;
              return p.add(
                vec(
                  Math.cos(q) * k,
                  0.022 + 0.03 * smooth(0.4, 0.7, t) + Math.sin(q) * k,
                  Math.sin(q) * k * 0.4,
                ),
              );
            }),
            radius: (t) => 0.012 * (1 - 0.55 * t),
            around: 5,
            rows: 44,
            cap: true,
            colours: { base: "#7fa056", light: "#b5cb7c", shade: "#5b7f4c" },
            seed: 4,
          },
          into,
        );
      yield;
      if (on(v, "leaves")) {
        broadLeaves(
          {
            at: vec(-way * 0.04, top - 0.07, -0.03),
            size: 0.2,
            count: far ? 3 : 4,
            leaf: 0.2,
            ink: FRESH,
            seed: look + 5,
            detail: far ? 2 : 1,
          },
          l,
        );
        for (const [a, k] of [
          [way * 2.1, 0.24],
          [-way * 0.8, 0.2],
          [way * 3.7, 0.22],
        ]) {
          yield;
          broadLeaves(
            {
              at: vec(Math.sin(a) * r0 * 1.12, 0, Math.cos(a) * r0 * 1.12),
              size: k,
              count: far ? 4 : 8,
              leaf: 0.2,
              ink: FRESH,
              seed: look + Math.round(k * 90),
              detail: far ? 2 : 1,
            },
            l,
          );
        }
      }
      yield;
      /* 门廊 */
      into.zone = "wall";
      const cream = ink(String(v.wall)),
        shade = wallShade(ph);
      loft(
        into,
        [-0.1, 0, 0.2, ph].map((y) =>
          corral(pw, 0.44, 0.02, y, 1).map((p) => p.add(vec(0, 0, front - 0.22))),
        ),
        { stuff: "plaster", ink: () => cream, open: (p) => shade(p.y), seed: 2 },
      );
      cap(l, shake, {
        wide: pw,
        front: front + 0.09,
        back: front - 0.6,
        y: ph - 0.01,
        pitch: 0.72,
        over: 0.075,
        wood,
        seed: look + 9,
        detail,
      });
      /* 山墙尖上的三角：灰泥补上 */
      into.cut();
      const rise = (pw / 2) * Math.tan(0.72),
        tri = [
          vec(-pw / 2, ph - 0.01, front - 0.001),
          vec(pw / 2, ph - 0.01, front - 0.001),
          vec(0, ph + rise, front - 0.001),
        ].map((p) =>
          into.put(
            { p: [p.x, p.y, p.z], n: [0, 0, 1], ink: cream, skin: [p.x, p.y], open: 0.8 },
            "plaster",
            2,
          ),
        );
      into.tri(tri[0], tri[1], tri[2]);
      door(into, {
        wrap: flat([0, 0, front + 0.006], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        seed: look + 35,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, 0, front + 0.01, doorW, stone, look, detail);
      if (glow) doorLamp(into, glow, wood, look + 80, detail);
      /* 瓜皮是鼓的，窗是平的：后面垫厚一点，侧着看不透光 */
      glaze(l, { ...fit, lift: 0.014, deep: 0.055 }, panes, { wood, detail, seed: look });
      yield;
      if (on(v, "stack"))
        stovepipe(into, { at: [pipe.x, pipeY - 0.04, pipe.z], r: 0.048, tall: 0.42, detail });
      if (kid) {
        const one = new Solid(),
          g: Gourd = { R: kid.r, H: kid.r * 1.5, ribs: 9, deep: main.deep, colour: main.colour, calm: [] };
        gourd(one, g, look + 7, far ? 2 : 1);
        stem(one, {
          at: vec(0, skinOf(g).at(0, 1).y, 0),
          r: kid.r * 0.15,
          long: kid.r * 0.6,
          lean: way * 0.05,
          seed: 3,
          detail: far ? 2 : 1,
        });
        into.add(one, place([kid.x, 0, kid.z], 0.4));
      }
    },
  };
};
export const pumpkinHouse = house({
  id: "pumpkin-house",
  name: "南瓜屋",
  staging: { as: ["hero"], mood: ["garden", "farm", "festival", "wild"], wide: 1.05 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多粗", 0.9, 2, 1.4, 0.02), [1.16, 1.68]),
    roams(metres("tall", "多高", 0.7, 1.6, 1.02, 0.02), [0.86, 1.3]),
    { ...count("ribs", "几瓣", 6, 18, 11), zone: "wall", roam: [8, 15] } as Knob,
    {
      t: "num",
      key: "deep",
      name: "瓣间多深",
      min: 0,
      max: 0.26,
      step: 0.01,
      at: 0.13,
      d: 2,
      zone: "wall",
      roam: [0.09, 0.19],
    },
    { ...metres("stem", "瓜蒂多长", 0.08, 0.5, 0.26, 0.01), zone: "roof", roam: [0.18, 0.38] } as Knob,
    { ...count("windows", "几扇窗", 0, 5, 3), roam: [2, 4] } as Knob,
    ...fitKnobs({ door: "arch", pane: "round", panes: ["round", "round", "arch", "lattice"] }),
    { t: "tog", key: "stack", name: "铁皮烟筒", zone: "roof", at: true, roam: 0.6 },
    { t: "tog", key: "leaves", name: "大叶子", zone: "flower", at: true, roam: 0.85 },
    { t: "tog", key: "kid", name: "旁边一只小的", zone: "whole", at: true, roam: 0.65 },
    { t: "tog", key: "porch-lamp", name: "门口的灯", zone: "lamp", at: true, roam: 0.7 },
    {
      ...colour("skin", "瓜皮", "#e29a5c"),
      zone: "wall",
      tie: "gourd",
      roam: ["#e29a5c", "#e29a5c", "#efdcb8", "#9db59a", "#e8bd6c", "#d98566"],
    } as Knob,
    { ...colour("shake", "门廊的瓦", "#a98467"), zone: "roof" } as Knob,
    roams(colour("wall", "门廊的墙", "#fff0d8"), ["#fff0d8", "#fbe7d2", "#eef0e2"]),
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  dyes: { skin: null, wall: null },
  build,
});

export default pumpkinHouse;
