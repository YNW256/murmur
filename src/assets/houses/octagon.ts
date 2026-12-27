import * as T from "three";
import { blend, ink, place, type Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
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
import { lantern, steps } from "./bits";
import {
  BARE,
  BUILT,
  colour,
  house,
  LOWER,
  metres,
  rad,
  ringPlot,
  roams,
  steep,
  STONE,
  type Build,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, type CoverSpec } from "./cover";
import { hemRing } from "./hem";
import type { Skin } from "./roof";
import { loft, timber, turned, vec, type XY } from "./slab";
import { block, stoneInk, woodInk } from "./wall";

const COVER: CoverSpec = {
  at: "tile",
  size: 0.22,
  thick: 0.08,
  cool: true,
  dye: { roof: "#8c9aa3" },
  range: [0.14, 0.32],
};
type Umbrella = {
  n: number;
  /** 角上离中心多远 */ R: number;
  eave: number;
  rise: number;
  /** 檐角翘多高 */ curl: number;
  /** 坡面往下凹多少 */ dip: number;
};
/** 多边形的伞顶：平面是正 n 边形，坡面往下凹，到檐角又翘起来 */
const umbrella = (o: Umbrella): Skin & { y(a: number, k: number): number; edge(a: number): number } => {
  const half = Math.PI / o.n,
    /* 这个方向上，边离中心是角的几成 */
    edge = (a: number) => {
      const d = ((((a + half) % (half * 2)) + half * 2) % (half * 2)) - half;
      return Math.cos(half) / Math.cos(d);
    },
    corner = (a: number) => {
      const d = Math.abs(((((a + half) % (half * 2)) + half * 2) % (half * 2)) - half) / half;
      return d ** 3;
    },
    y = (a: number, k: number) =>
      o.eave + o.rise * (1 - k - o.dip * 1.7 * k * (1 - k)) + o.curl * corner(a) * k ** 5;
  return {
    closed: true,
    y,
    edge,
    at(u, t) {
      /* 角朝着柱子：a 是从正面的边正中量起 */
      const a = u * Math.PI * 2,
        k = 1 - t,
        r = o.R * edge(a) * k;
      return vec(Math.sin(a) * r, y(a, k), Math.cos(a) * r);
    },
  };
};
/** 每条棱上压一道垂脊，到檐角勾起来 */
const ridges = (
  into: Solid,
  s: ReturnType<typeof umbrella>,
  o: Umbrella & { from: number; thick: number; colour: string; detail: Detail },
) => {
  const c = ink(o.colour),
    hex = (q: T.Color) => "#" + q.getHexString(),
    tone = {
      base: o.colour,
      light: hex(blend(c, ink("#fff2e0"), 0.34)),
      shade: hex(c.clone().multiplyScalar(0.66)),
    };
  for (let i = 0; i < o.n; i++) {
    const u = (i + 0.5) / o.n,
      line = [o.from, o.from * 0.7, o.from * 0.44, o.from * 0.2, 0.02].map((t) =>
        s.at(u, t).add(vec(0, o.thick * 0.95, 0)),
      ),
      end = line[line.length - 1],
      out = vec(Math.sin(u * Math.PI * 2), 0, Math.cos(u * Math.PI * 2)),
      hook = [
        [0.035, 0.022],
        [0.062, 0.062],
        [0.06, 0.1],
      ].map(([d, h]) =>
        end
          .clone()
          .addScaledVector(out, d)
          .add(vec(0, h, 0)),
      );
    limb(
      {
        path: [...line, ...hook],
        radius: (t) =>
          o.thick * (0.8 + 0.26 * t) * Math.sqrt(Math.max(0.05, 1 - Math.max(0, (t - 0.94) / 0.07) ** 2)),
        around: [8, 6, 4][o.detail],
        rows: [13, 8, 5][o.detail],
        cap: true,
        colours: tone,
        stuff: "tile",
        seed: 5,
      },
      into,
    );
  }
};
/** 靠栏：两柱之间一条坐板，外面斜着一排弯弯的靠背 */
const lounge = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  o: { floor: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const { floor, wood, detail, seed } = o,
    far = detail === 2,
    bevel = far ? 0 : undefined,
    mid = a.clone().add(b).multiplyScalar(0.5),
    out = mid.clone().setY(0).normalize(),
    up = (p: T.Vector3, y: number, d = 0) =>
      p
        .clone()
        .setY(floor + y)
        .addScaledVector(out, d);
  timber(into, [up(a, 0.17, -0.02), up(b, 0.17, -0.02)], {
    wide: 0.13,
    tall: 0.032,
    colours: wood,
    seed,
    bevel,
  });
  timber(into, [up(a, 0.085, 0.01), up(b, 0.085, 0.01)], {
    wide: 0.028,
    tall: 0.12,
    colours: wood,
    seed: seed + 1,
    bevel,
  });
  timber(into, [up(a, 0.34, 0.09), up(b, 0.34, 0.09)], {
    wide: 0.036,
    tall: 0.032,
    colours: wood,
    seed: seed + 2,
    bevel,
  });
  if (far) return;
  const n = Math.max(2, Math.round(a.distanceTo(b) / 0.085));
  for (let i = 0; i < n; i++) {
    const p = a.clone().lerp(b, (i + 0.5) / n);
    timber(into, [up(p, 0.18, 0.04), up(p, 0.25, 0.082), up(p, 0.335, 0.09)], {
      wide: 0.018,
      tall: 0.018,
      up: out,
      bevel: 0,
      colours: wood,
      seed: seed + 5 + i,
    });
  }
};
/** 八角亭：石台上八根红木柱，伞一样的顶，八条脊到檐角都勾起来；四面设着靠栏，正面空着上人 */
const build = (v: Values, look: number): Build => {
  const n = +str(v, "sides"),
    R = num(v, "wide") / 2,
    floor = num(v, "floor"),
    H = floor + num(v, "tall"),
    over = num(v, "over"),
    curl = num(v, "curl"),
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    cover = coverOf(v, COVER),
    two = on(v, "double"),
    pitch = rad(v, "pitch"),
    big: Umbrella = { n, R: R + over, eave: H + 0.075, rise: (R + over) * Math.tan(pitch), curl, dip: 0.34 },
    skin = umbrella(big),
    neck = R * 0.52,
    kNeck = neck / big.R,
    small: Umbrella = {
      n,
      R: neck + over * 0.72,
      eave: skin.y(0, kNeck) + 0.15 + cover.rise * 0.5,
      rise: (neck + over * 0.72) * Math.tan(pitch) * 1.08,
      curl: curl * 0.72,
      dip: 0.34,
    },
    cap = umbrella(small),
    less = { ...cover, size: Math.min(cover.size, 0.18), thick: cover.thick * 0.8 },
    roof = domed(cover, { skin, seed: look + 2, wood, nu: [n * 5, n * 3, n], nt: [5, 4, 3] }),
    upper = domed(less, { skin: cap, seed: look + 12, wood, nu: [n * 4, n * 2, n], nt: [4, 3, 2] }),
    post = num(v, "post"),
    /* 柱子站在角上。角在两条边的中间 */
    q = R - post * 0.9,
    corners = Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return { a, x: Math.sin(a) * q, z: Math.cos(a) * q };
    }),
    crest = (two ? cap.y(0, 0) : skin.y(0, 0)) + cover.rise * 0.8,
    count = Math.max(1, Math.round(floor / 0.1)),
    lit = on(v, "lamp"),
    lampY = H - 0.22,
    front = R * Math.cos(Math.PI / n) + 0.05,
    lamps: Lamp[] = lit ? [{ x: 0, y: lampY, z: 0, r: 1.1, colour: "#ffc06a", power: 1.4 }] : [],
    baseR = R + 0.09;
  return {
    parts: [
      ...roof.puts.filter((p) => !two || Math.hypot(p.m.elements[12], p.m.elements[14]) > neck * 0.82),
      ...(two ? upper.puts : []),
    ],
    feet: [
      ...ringPlot(baseR, BARE),
      {
        x: 0,
        z: front + 0.14 + count * 0.06,
        rx: 0.3,
        rz: 0.2,
        bare: 0.09,
        lush: LOWER,
        dark: 0.12,
        door: true,
      },
    ],
    blocks: [
      { t: "slab", x: 0, z: 0, rx: R * 0.96, rz: R * 0.96, yaw: 0, top: floor },
      ...corners.map((c): Block => ({ t: "post", x: c.x, z: c.z, r: post * 0.7, top: H })),
    ],
    hem: [hemRing(baseR + 0.03, [{ x: 0, z: front + 0.05, r: 0.34 }])],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        poly = (r: number, y: number) =>
          Array.from({ length: n }, (_, i) => {
            const a = ((i + 0.5) / n) * Math.PI * 2;
            return vec(Math.sin(a) * r, y, Math.cos(a) * r);
          });
      into.zone = "base";
      /* 石台：每条边一块长条石，角上拼着 */
      const rows = Math.max(1, Math.round(floor / 0.14)),
        rowH = floor / rows,
        side = 2 * baseR * Math.sin(Math.PI / n),
        ap = baseR * Math.cos(Math.PI / n);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            grow = (rows - 1 - j) * 0.03,
            parts = far ? 1 : side > 0.62 ? 2 : 1;
          for (let k = 0; k < parts; k++) {
            const x = (side + grow) * ((k + 0.5) / parts - 0.5),
              d = ap + grow - 0.09;
            block(
              into,
              place(
                [
                  Math.sin(a) * d + Math.cos(a) * x,
                  rowH * (j + 0.5) - 0.02,
                  Math.cos(a) * d - Math.sin(a) * x,
                ],
                a,
              ),
              [((side + grow) / parts) * 0.995, rowH + 0.036, 0.2],
              stone,
              look * 7 + j * 20 + i * 2 + k,
              { detail: far ? 2 : 1, chop: 0.018 },
            );
          }
        }
      /* 地面：一圈圈石板的颜色 */
      const tone = blend(ink(stone.base), ink(stone.light), 0.55);
      loft(into, [poly(baseR - 0.17, floor - 0.02), poly(baseR - 0.18, floor - 0.004)], {
        stuff: "stone",
        ink: () => tone,
        lid: true,
        open: () => 0.86,
      });
      yield;
      into.zone = "trim";
      for (const [i, c] of corners.entries()) {
        /* 圆柱，脚下一只石鼓 */
        turned(
          into,
          [
            [post * 0.62, floor + 0.03],
            [post * 0.56, floor + (H - floor) * 0.5],
            [post * 0.52, H + 0.02],
          ],
          far ? 6 : 12,
          {
            stuff: "wood",
            m: place([c.x, 0, c.z]),
            seed: look + i,
            ink: (_, m) => blend(ink(wood.base), ink(wood.light), 0.3 + 0.3 * m.x + 0.2 * m.z),
          },
        );
        if (!far)
          turned(
            into,
            [
              [post * 0.8, floor - 0.02],
              [post * 1.02, floor + 0.03],
              [post * 0.82, floor + 0.07],
              [post * 0.5, floor + 0.072],
            ],
            12,
            {
              stuff: "stone",
              m: place([c.x, 0, c.z]),
              seed: look + i,
              ink: (_, m) => blend(ink(stone.base), ink(stone.light), 0.3 + 0.4 * Math.max(0, m.y)),
            },
          );
      }
      /* 柱顶一圈梁，梁下一道细细的花格 */
      for (let i = 0; i < n; i++) {
        const a = corners[i],
          b = corners[(i + 1) % n],
          A = vec(a.x, H, a.z),
          B = vec(b.x, H, b.z),
          k = 0.05;
        const dir = B.clone().sub(A).normalize();
        timber(
          into,
          [
            A.clone()
              .addScaledVector(dir, -k)
              .setY(H + 0.03),
            B.clone()
              .addScaledVector(dir, k)
              .setY(H + 0.03),
          ],
          {
            wide: 0.062,
            tall: 0.09,
            colours: wood,
            seed: look + i + 30,
            bevel,
          },
        );
        /* 坡底和梁之间补一道板 */
        if (!far) {
          timber(into, [A.clone().setY(H - 0.105), B.clone().setY(H - 0.105)], {
            wide: 0.026,
            tall: 0.022,
            colours: wood,
            seed: look + i + 40,
            bevel: 0,
          });
          const m = Math.max(2, Math.round(A.distanceTo(B) / 0.1));
          for (let j = 1; j < m; j++) {
            const p = A.clone().lerp(B, j / m);
            timber(into, [p.clone().setY(H - 0.1), p.clone().setY(H - 0.01)], {
              wide: 0.016,
              tall: 0.018,
              colours: wood,
              seed: j,
              bevel: 0,
            });
          }
          /* 两头的雀替：两块小三角 */
          for (const s of [0, 1]) {
            const p = s ? B : A,
              w = s ? -1 : 1;
            timber(
              into,
              [
                p
                  .clone()
                  .setY(H - 0.25)
                  .addScaledVector(dir, w * 0.02),
                p
                  .clone()
                  .setY(H - 0.115)
                  .addScaledVector(dir, w * 0.12),
              ],
              {
                wide: 0.022,
                tall: 0.036,
                colours: wood,
                seed: look + i + s + 50,
                bevel: 0,
              },
            );
          }
        }
        /* 靠栏：正面那一边不设，背着正面的那边看人挑 */
        if (on(v, "rail") && i !== n - 1 && !(i === n / 2 - 1 && on(v, "through")))
          lounge(into, vec(a.x, 0, a.z), vec(b.x, 0, b.z), { floor, wood, seed: look * 5 + i * 20, detail });
      }
      yield;
      /* 檐底下的椽子 */
      if (!far)
        for (let i = 0; i < n; i++)
          for (const t of [0.5, 0.27, 0.73]) {
            const u = (i - 0.5 + t) / n,
              p = skin.at(u, 0.02),
              w = skin.at(u, 0.3);
            timber(into, [w.add(vec(0, -0.05, 0)), p.add(vec(0, -0.052, 0))], {
              wide: 0.03,
              tall: 0.034,
              colours: wood,
              seed: i,
              bevel: 0,
            });
          }
      yield* roof.body(l, detail);
      if (cover.form)
        ridges(into, skin, {
          ...big,
          from: two ? 1 - kNeck * 0.9 : 0.96,
          thick: cover.form === "clay" ? 0.044 : 0.034,
          colour: cover.colour,
          detail,
        });
      if (two) {
        into.zone = "trim";
        loft(into, [poly(neck, skin.y(0, kNeck) - 0.05), poly(neck, small.eave + 0.05)], {
          stuff: "wood",
          ink: () => ink(wood.base),
          open: () => 0.8,
        });
        if (!far)
          for (const c of corners)
            timber(
              into,
              [
                vec(Math.sin(c.a) * neck, skin.y(0, kNeck) - 0.05, Math.cos(c.a) * neck),
                vec(Math.sin(c.a) * neck, small.eave + 0.05, Math.cos(c.a) * neck),
              ],
              {
                wide: 0.045,
                tall: 0.045,
                colours: wood,
                seed: 3,
              },
            );
        yield* upper.body(l, detail);
        if (less.form)
          ridges(into, cap, {
            ...small,
            from: 0.95,
            thick: cover.form === "clay" ? 0.036 : 0.028,
            colour: cover.colour,
            detail,
          });
      }
      /* 宝顶：葫芦两节 */
      const b = ink(cover.form ? cover.colour : wood.base),
        gold = blend(b, ink("#fff2e0"), 0.42),
        k = two ? 0.82 : 1;
      into.zone = "roof";
      turned(
        into,
        (
          [
            [0.075, -0.05],
            [0.082, 0.01],
            [0.05, 0.03],
            [0.07, 0.07],
            [0.066, 0.11],
            [0.03, 0.142],
            [0.046, 0.17],
            [0.036, 0.205],
            [0, 0.235],
          ] as XY[]
        ).map(([x, y]): XY => [x * k, y * k]),
        far ? 6 : 14,
        {
          stuff: "tile",
          m: place([0, crest, 0]),
          ink: (_, m) => blend(b, gold, 0.3 + Math.max(0, m.y) * 0.7),
        },
      );
      yield;
      if (floor > 0.06)
        steps(into, {
          x: 0,
          z: front - 0.03,
          wide: Math.min(0.62, side * 0.72),
          tall: floor - 0.02,
          count,
          tread: 0.12,
          colours: stone,
          seed: look + 3,
          detail,
        });
      if (on(v, "table")) {
        /* 石桌：一只圆鼓墩托着一块圆面，旁边几只小鼓凳 */
        const drumAt = (x: number, z: number, r: number, h: number, s: number) =>
          turned(
            into,
            [
              [r * 0.78, floor - 0.01],
              [r, floor + h * 0.45],
              [r * 0.84, floor + h],
              [0, floor + h + 0.002],
            ],
            far ? 7 : 12,
            {
              stuff: "stone",
              m: place([x, 0, z]),
              seed: s,
              ink: (_, m) => blend(ink(stone.base), ink(stone.light), 0.25 + 0.5 * Math.max(0, m.y)),
            },
          );
        drumAt(0, 0, 0.085, 0.2, 1);
        turned(
          into,
          [
            [0.17, floor + 0.2],
            [0.19, floor + 0.212],
            [0.19, floor + 0.232],
            [0.176, floor + 0.244],
            [0, floor + 0.245],
          ],
          far ? 9 : 20,
          {
            stuff: "stone",
            crisp: true,
            seed: 2,
            ink: (_, m) => blend(ink(stone.base), ink(stone.light), m.y > 0.5 ? 0.6 : 0.2),
          },
        );
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.6;
          drumAt(Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.066, 0.13, 3 + i);
        }
      }
      if (lit) {
        lantern(into, [0, lampY, 0], { wood, seed: look, detail, s: 1.3 });
        if (!far)
          timber(into, [vec(0, lampY + 0.1, 0), vec(0, skin.y(0, 0) - 0.1, 0)], {
            wide: 0.012,
            tall: 0.012,
            bevel: 0,
            colours: woodInk("#d3a57a"),
            seed: 4,
          });
      }
    },
  };
};
export const octagon = house({
  id: "octagon-pavilion",
  name: "八角亭",
  staging: { as: ["hero", "mid"], mood: ["east", "garden", "valley"], wide: 1.05 },
  rock: BUILT,
  knobs: [
    {
      t: "sel",
      key: "sides",
      name: "几个角",
      zone: "whole",
      at: "8",
      options: [
        ["6", "六角"],
        ["8", "八角"],
      ],
      roam: ["8", "8", "6"],
    },
    roams(metres("wide", "多宽", 1, 2.4, 1.5, 0.02), [1.3, 1.8]),
    roams(metres("tall", "柱子多高", 0.6, 1.3, 0.86, 0.02), [0.76, 1.04]),
    roams(metres("floor", "台子多高", 0.08, 0.5, 0.2, 0.01), [0.12, 0.34]),
    { ...metres("post", "柱子多粗", 0.05, 0.16, 0.092, 0.002), roam: [0.075, 0.11] } as Knob,
    roams(metres("over", "屋檐伸多远", 0.12, 0.44, 0.27, 0.01), [0.2, 0.34]),
    { ...metres("curl", "檐角翘多高", 0, 0.3, 0.14, 0.01), zone: "roof", roam: [0.06, 0.22] } as Knob,
    ...coverKnobs(COVER),
    roams(steep(38, 26, 52), [31, 46]),
    { t: "tog", key: "double", name: "两层顶", zone: "roof", at: false, roam: 0.5 },
    { t: "tog", key: "rail", name: "靠栏", zone: "trim", at: true, roam: 0.85 },
    { t: "tog", key: "through", name: "后面也能上", zone: "trim", at: false, roam: 0.3 },
    { t: "tog", key: "table", name: "里头的石桌", zone: "trim", at: true, roam: 0.7 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: false, roam: 0.5 },
    roams(colour("wood", "木头", "#b0644f"), [
      "#b0644f",
      "#b0644f",
      "#8b6352",
      "#a9755a",
      "#6f8a80",
      "#c39a74",
    ]),
    colour("stone", "石头", STONE),
  ],
  dyes: { roof: null, wood: null },
  styles: [
    { name: "筒瓦亭", values: { cover: "pan" }, wild: 1 },
    { name: "茅草亭", values: { cover: "straw" }, wild: 1 },
    { name: "木瓦亭", values: { cover: "shake", shake: "#a08470" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(coverOf(v, COVER), 0.55),
});

export default octagon;
