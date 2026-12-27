import * as T from "three";
import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { potted } from "../scenes/common";
import { finial } from "./bits";
import {
  BUILT,
  colour,
  count,
  house,
  LOWER,
  metres,
  ringPlot,
  roams,
  STONE,
  WOOD,
  type Build,
} from "./common";
import { ceiling, clearGlass } from "./glass";
import { hemRing } from "./hem";
import { easel } from "./signs";
import { box, drum, flat, hoop, loft, slab, timber, turned, vec, wooden, type XY } from "./slab";
import { courses, stoneInk, woodInk } from "./wall";

/** 圆布棚：一瓣一瓣条纹从顶上撑到檐边，边上垂一圈圆角 */
export const canopy = (
  into: Solid,
  o: {
    r: number;
    y: number;
    rise: number;
    flap: number;
    n: number;
    a: string;
    b: string;
    bulge: number;
    detail: Detail;
  },
) => {
  const { r, y, rise, n, detail } = o,
    far = detail === 2,
    rows = far ? 2 : detail ? 4 : 6,
    cols = far ? 1 : detail ? 2 : 3,
    at = (a: number, t: number, puff: number, up = 0) => {
      /* t：0 檐边，1 顶上。棚布中间鼓一点，两根骨之间又陷一点 */
      const k = 1 - t,
        h = y + rise * (t + o.bulge * t * (1 - t)) + up - puff * 0.016 * k;
      return vec(Math.sin(a) * r * k, h, Math.cos(a) * r * k);
    };
  into.as("roof", () => {
    for (let i = 0; i < n; i++) {
      into.cut();
      const c = ink(i % 2 ? o.b : o.a),
        pale = blend(c, ink("#fff6e6"), 0.26),
        under = blend(c.clone().multiplyScalar(0.66), ink("#8a6a78"), 0.2),
        a0 = ((i - 0.5) / n) * Math.PI * 2,
        a1 = ((i + 0.5) / n) * Math.PI * 2,
        sheet = (way: 1 | -1, up: number) => {
          const ids = Array.from({ length: rows + 1 }, (_, j) => {
            const t = (j / rows) * 0.985;
            return Array.from({ length: cols + 1 }, (_, q) => {
              const u = q / cols,
                a = a0 + (a1 - a0) * u,
                puff = Math.sin(u * Math.PI),
                p = at(a, t, 1 - puff, up),
                e = 0.02,
                B = at(a, t + e, 1 - puff, up).sub(p),
                N = vec(Math.cos(a), 0, -Math.sin(a))
                  .cross(B)
                  .normalize()
                  .addScaledVector(vec(Math.cos(a), 0, -Math.sin(a)), (u - 0.5) * 0.5)
                  .normalize()
                  .multiplyScalar(way);
              return into.put(
                {
                  p: [p.x, p.y, p.z],
                  n: [N.x, N.y, N.z],
                  ink: way > 0 ? blend(c, pale, 0.5 * smooth(0.5, 0, t)) : under,
                  skin: [a * r, t],
                  open: way > 0 ? 1 : 0.7,
                },
                "plaster",
                i,
              );
            });
          });
          for (let j = 0; j < rows; j++)
            for (let q = 0; q < cols; q++) {
              const f = [ids[j][q], ids[j][q + 1], ids[j + 1][q + 1], ids[j + 1][q]] as const;
              if (way > 0) into.quad(...f);
              else into.quad(f[3], f[2], f[1], f[0]);
            }
        };
      sheet(1, 0.01);
      if (!far) sheet(-1, 0);
      /* 垂边：半圆的一片 */
      const w = ((r * 2 * Math.PI) / n) * 0.5,
        bits = far ? 3 : detail ? 6 : 9,
        wrap = drum(() => r + 0.002, (i / n) * Math.PI * 2);
      slab(into, wrap, {
        stuff: "plaster",
        face: c,
        edge: pale,
        rim: [
          [w, y + 0.014],
          [-w, y + 0.014],
          ...Array.from({ length: bits + 1 }, (_, k): XY => {
            const q = (k / bits) * Math.PI;
            return [-Math.cos(q) * w, y - o.flap * (0.35 + 0.65 * Math.sin(q))];
          }),
        ],
        from: -0.004,
        thick: 0.01,
        bevel: far ? 0 : 0.003,
        back: true,
        soft: 0.05,
      });
    }
  });
};
/** 棚顶上的大招牌：一只冒着热气的杯子，坐在托盘上 */
const bigCup = (
  into: Solid,
  o: { y: number; s: number; cup: string; band: string; seed: number; detail: Detail },
) => {
  const { y, s, detail } = o,
    far = detail === 2,
    n = far ? 10 : detail ? 18 : 28,
    c = ink(o.cup),
    pale = blend(c, ink("#ffffff"), 0.5),
    shade = blend(c.clone().multiplyScalar(0.84), ink("#a08a96"), 0.15),
    band = ink(o.band),
    brew = ink("#8a5a42"),
    foam = ink("#f0dcbc"),
    m = place([0, y, 0], 0, s);
  into.as("trim", () => {
    turned(
      into,
      [
        [0.1, -0.01],
        [0.27, 0.012],
        [0.29, 0.032],
        [0.27, 0.034],
        [0.12, 0.018],
        [0, 0.018],
      ],
      n,
      { stuff: "tile", m, ink: (_, q) => (q.y > 0.3 ? pale : shade) },
    );
    const line: XY[] = [
      [0.1, 0.02],
      [0.112, 0.036],
      [0.17, 0.1],
      [0.198, 0.17],
      [0.2, 0.2],
      [0.206, 0.245],
      [0.21, 0.3],
      [0.198, 0.302],
      [0.19, 0.282],
      [0, 0.28],
    ];
    turned(into, line, n, {
      stuff: "tile",
      crisp: false,
      m,
      ink: (t, q) => {
        const i = Math.round(t * (line.length - 1));
        return i >= 8
          ? brew
          : i === 4 || i === 5
            ? band
            : blend(c, pale, 0.4 * Math.max(0, q.x) + (i === 6 || i === 7 ? 0.6 : 0));
      },
    });
    /* 奶沫：一圈，画着一片叶子的样子 */
    if (!far) {
      const top = (x: number, z: number) => ({
        o: vec(x, 0.286, -z).applyMatrix4(m),
        X: vec(1, 0, 0),
        Y: vec(0, 0, -1),
        N: vec(0, 1, 0),
      });
      slab(into, (x, q) => ({ ...top(x / s, q / s) }), {
        stuff: "plaster",
        face: foam,
        rim: Array.from({ length: 16 }, (_, i): XY => {
          const a = (i / 16) * Math.PI * 2,
            r = 0.115 * (1 + 0.16 * Math.cos(a * 2));
          return [Math.cos(a) * r * s, Math.sin(a) * r * s];
        }),
        thick: 0.004,
        bevel: 0,
      });
    }
    /* 杯把 */
    const at = (x: number, q: number) => vec(x, q, 0).applyMatrix4(place([0, y, 0], 0.7, s));
    limb(
      {
        path: [at(0.19, 0.25), at(0.27, 0.262), at(0.315, 0.2), at(0.28, 0.13), at(0.175, 0.112)],
        radius: () => 0.026 * s,
        around: far ? 5 : 9,
        rows: far ? 5 : 14,
        colours: { base: o.cup, light: "#" + pale.getHexString(), shade: "#" + shade.getHexString() },
        stuff: "tile",
        seed: 3,
      },
      into,
    );
    /* 热气：两缕弯弯的，越往上越细 */
    if (!far)
      for (const [x, h, k] of [
        [-0.06, 0.3, 1],
        [0.06, 0.24, -1],
      ])
        limb(
          {
            path: Array.from({ length: 6 }, (_, i) => {
              const t = i / 5;
              return vec(
                x + k * 0.045 * Math.sin(t * 6.2),
                0.31 + t * h,
                0.02 * Math.sin(t * 4),
              ).applyMatrix4(m);
            }),
            radius: (t) =>
              0.022 * s * Math.sqrt(Math.max(0.03, Math.sin(Math.PI * Math.min(0.98, t * 0.82 + 0.18)))),
            around: 7,
            rows: 16,
            cap: true,
            colours: { base: "#fdf6ea", light: "#ffffff", shade: "#e9ddd2" },
            stuff: "plaster",
            seed: 4,
          },
          into,
        );
  });
};
/** 高脚凳：一块圆木面，四条腿撑开 */
const stool = (into: Solid, m: T.Matrix4, seat: string, detail: Detail) => {
  const far = detail === 2,
    c = ink(seat),
    pale = blend(c, ink("#fff3de"), 0.4),
    leg = woodInk("#b98a63");
  turned(
    into,
    [
      [0.07, 0.25],
      [0.094, 0.258],
      [0.096, 0.28],
      [0.08, 0.294],
      [0, 0.297],
    ],
    far ? 7 : 14,
    { stuff: "wood", m, ink: (_, n) => (n.y > 0.5 ? pale : c) },
  );
  for (let i = 0; i < (far ? 3 : 4); i++) {
    const a = (i / (far ? 3 : 4)) * Math.PI * 2 + 0.7,
      P = (r: number, y: number) => vec(Math.sin(a) * r, y, Math.cos(a) * r).applyMatrix4(m);
    timber(into, [P(0.1, -0.02), P(0.05, 0.255)], {
      wide: 0.024,
      tall: 0.024,
      colours: leg,
      seed: i,
      bevel: 0,
    });
  }
  if (!far)
    turned(
      into,
      [
        [0.078, 0.1],
        [0.086, 0.1],
        [0.086, 0.114],
        [0.078, 0.114],
      ],
      12,
      { stuff: "wood", crisp: true, m, ink: () => ink(leg.light) },
    );
};
/** 咖啡小亭：圆圆的一座小亭子，正面开着窗口递咖啡，头顶一圈条纹布棚，棚顶坐着一只大杯子 */
const build = (v: Values, look: number): Build => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    sill = Math.min(num(v, "table"), H - 0.3),
    out = R + num(v, "over"),
    way = look % 2 ? -1 : 1,
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    paint = woodInk(str(v, "wall")),
    foot = 0.09,
    cream = "#fff0dc",
    cloth = str(v, "cloth"),
    /* 窗口占正面多大一段（弧度，半边） */
    gap = num(v, "gap"),
    stools = Math.round(num(v, "stools")),
    seats = Array.from({ length: stools }, (_, i) => {
      const a = (i - (stools - 1) / 2) * 0.62 + way * 0.12;
      return { x: Math.sin(a) * (R + 0.36), z: Math.cos(a) * (R + 0.36), a };
    }),
    eave = H + 0.02,
    rise = num(v, "rise"),
    lit = on(v, "lamp"),
    lamps: Lamp[] = [
      { x: 0, y: sill + (H - sill) * 0.55, z: R + 0.08, r: 0.9, colour: "#ffc873", power: 1.2, face: 0 },
      ...(lit
        ? [-1, 1].map((s): Lamp => ({
            x: Math.sin(s * (gap + 0.22)) * (R + 0.09),
            y: H * 0.8,
            z: Math.cos(gap + 0.22) * (R + 0.09),
            r: 0.5,
            colour: "#ffc873",
            power: 0.7,
          }))
        : []),
    ],
    board = { x: way * (R + 0.42), z: R * 0.5 };
  return {
    parts: [],
    feet: [
      ...ringPlot(R + 0.03, 0.13),
      { x: 0, z: R + 0.3, rx: 0.42, rz: 0.24, bare: 0.1, lush: LOWER, dark: 0.08, door: true },
      ...seats.map((s): Foot => ({ x: s.x, z: s.z, rx: 0.1, rz: 0.1, bare: 0.04, lush: LOWER, dark: 0.25 })),
      ...(on(v, "easel")
        ? [{ x: board.x, z: board.z, rx: 0.12, rz: 0.1, bare: 0.05, lush: LOWER, dark: 0.25 }]
        : []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: R + 0.03, top: H },
      ...seats.map((s): Block => ({ t: "post", x: s.x, z: s.z, r: 0.08, top: 0.29 })),
    ],
    hem: [hemRing(R + 0.05, [{ x: 0, z: R + 0.05, r: 0.36 }])],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        r = dice(look * 9 + 2),
        n = far ? 14 : detail ? 22 : 32;
      into.zone = "base";
      if (far)
        loft(
          into,
          [-0.1, foot].map((y) => hoop(R + 0.03, y, 14)),
          { stuff: "stone", ink: () => ink(stone.base) },
        );
      else
        courses(into, {
          wrap: drum(() => R, 0, R),
          x0: 0,
          x1: Math.PI * 2 * R,
          y0: -0.05,
          y1: foot,
          size: 0.15,
          colours: stone,
          seed: look + 2,
          detail,
          lift: 0.03,
          closed: true,
          curl: 0.1,
        });
      /* 桶身：一条条漆过的竖板，正面到窗台为止 */
      into.zone = "wall";
      const dark = blend(ink(paint.shade), ink("#5c4a48"), 0.35),
        /* 窗台以上是空心的，看得进去。远处还是一整个圆筒 */ floor = far ? H : sill - 0.03;
      loft(
        into,
        [-0.02, floor].map((y) => hoop(R - 0.006, y, n)),
        { stuff: "wood", ink: () => (far ? ink(paint.base) : dark), open: () => (far ? 1 : 0.7), lid: true },
      );
      if (!far) {
        /* 窗口以外的那一圈墙，外面里面各一层；里面夜里是亮的 */
        const ring = (r1: number, inward: boolean) => {
          into.cut();
          const m = n - 6,
            rows = [floor - 0.01, (floor + H) / 2, H].map((y, j) =>
              Array.from({ length: m + 1 }, (_, i) => {
                const a = gap + ((Math.PI * 2 - gap * 2) * i) / m,
                  [x, z] = [Math.sin(a), Math.cos(a)],
                  k = inward ? -1 : 1;
                return into.put(
                  {
                    p: [x * r1, y, z * r1],
                    n: [x * k, 0, z * k],
                    ink: inward ? blend(ink("#e2ab75"), ink("#c98a5c"), j * 0.4) : dark,
                    skin: [a * r1, y],
                    open: inward ? 0.9 : 0.7,
                  },
                  inward ? "glow" : "wood",
                  2,
                );
              }),
            );
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < m; i++)
              if (inward) into.quad(rows[j][i + 1], rows[j][i], rows[j + 1][i], rows[j + 1][i + 1]);
              else into.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
        };
        turned(
          into,
          [
            [R - 0.02, floor + 0.004],
            [0, floor + 0.004],
          ],
          n,
          { stuff: "wood", ink: () => ink("#a8774f") },
        );
        ring(R - 0.006, false);
        ring(R - 0.03, true);
        ceiling(into, H, R - 0.02, n, 0, "#b98a63");
      }
      if (!far) {
        const m = Math.round((Math.PI * 2 * R) / 0.115),
          wrap = drum(() => R - 0.006, 0, R - 0.006),
          w = (Math.PI * 2 * (R - 0.006)) / m;
        for (let i = 0; i < m; i++) {
          const x = w * i,
            a = Math.atan2(Math.sin((x + w / 2) / R), Math.cos((x + w / 2) / R)),
            top = Math.abs(a) < gap ? sill - 0.03 : H,
            c = wooden(paint, r(), 0.4);
          slab(into, wrap, {
            ...c,
            rim: [
              [x + 0.002, foot - 0.01],
              [x + w - 0.002, foot - 0.01],
              [x + w - 0.002, top],
              [x + 0.002, top],
            ],
            thick: 0.017 + r() * 0.003,
            bevel: 0.0035,
            seed: i,
            open: (_, y) => 0.7 + 0.3 * smooth(0.05, 0.24, y),
          });
        }
      }
      yield;
      into.zone = "open";
      if (far) {
        /* 远处：窗口就是一片暖光 */
        const inside = drum(() => R + 0.012, 0);
        into.cut();
        const ids = [sill - 0.02, H - 0.04].map((y, j) =>
          Array.from({ length: 7 }, (_, i) => {
            const f = inside(gap * R * (i / 3 - 1), y);
            return into.put(
              {
                p: [f.o.x, f.o.y, f.o.z],
                n: [f.N.x, f.N.y, f.N.z],
                ink: blend(ink("#d9a26d"), ink("#bd8256"), j * 0.7),
                skin: [i, y],
                open: 0.96,
              },
              "glow",
              2,
            );
          }),
        );
        for (let i = 0; i < 6; i++) into.quad(ids[0][i], ids[0][i + 1], ids[1][i + 1], ids[1][i]);
      } else {
        /* 里头：靠后墙两层搁板，摆着杯子和罐子；当中吊一盏灯，台里一台铜咖啡机 */
        const back = drum(() => R - 0.075, Math.PI),
          reach = 0.95 * (R - 0.075);
        for (const [k, t] of [0.34, 0.68].entries()) {
          const y = sill + (H - sill) * t;
          timber(
            into,
            Array.from({ length: 7 }, (_, i) => back(reach * (i / 3 - 1), y).o),
            { wide: 0.075, tall: 0.016, colours: wood, seed: 3 + k, bevel: 0 },
          );
          for (let i = 0; i < 6; i++) {
            const f = back(reach * 0.88 * (i / 2.5 - 1), y + 0.008),
              tone = ["#f7ead6", "#d98770", "#8fae9f", "#e6b65c", "#8fa7c0"][(i * 2 + k * 3 + look) % 5],
              jar = (i + k) % 3 === 1 ? 1.5 : 1;
            turned(
              into,
              [
                [0.018, 0],
                [0.028, 0.018 * jar],
                [0.029, 0.046 * jar],
                [0, 0.048 * jar],
              ],
              detail ? 7 : 9,
              {
                stuff: "tile",
                m: place([f.o.x, f.o.y, f.o.z]),
                ink: (_, q) => blend(ink(tone), ink("#ffffff"), q.y > 0.5 ? 0.4 : 0.1),
              },
            );
          }
        }
        turned(
          into,
          [
            [0.07, 0],
            [0.075, 0.02],
            [0.062, 0.03],
            [0.062, 0.12],
            [0.074, 0.13],
            [0.05, 0.17],
            [0.014, 0.19],
            [0, 0.215],
          ],
          detail ? 9 : 14,
          {
            stuff: "tile",
            m: place([-way * R * 0.34, sill - 0.03, R * 0.32]),
            ink: (t) => blend(ink("#c98f55"), ink("#f0c98a"), t),
          },
        );
        turned(
          into,
          [
            [0, H - 0.13],
            [0.036, H - 0.115],
            [0.036, H - 0.09],
            [0.01, H - 0.06],
            [0.008, H],
          ],
          8,
          { stuff: "glow", ink: () => ink("#ffe6b0") },
        );
        /* 两边的固定窗是真玻璃，中间敞着递咖啡 */
        const chord = R * Math.sin(gap * 0.25);
        for (const s of [-1, 1]) {
          const a = s * gap * 0.75,
            q = R * Math.cos(gap * 0.25);
          clearGlass(into, {
            wrap: flat([Math.sin(a) * q, 0, Math.cos(a) * q], a),
            rim: box(-chord, chord, sill + 0.02, H),
            ink: ink("#cfe6df"),
            look: { clear: 0.82, shine: 0.9 },
            seed: look * 7 + s,
            bulb: [0, H - 0.1, 0],
          });
        }
      }
      yield;
      into.zone = "trim";
      /* 窗口两边的柱子、上面的横头，外面一圈台面 */
      const jamb = (a: number, k: number, low = foot, fat = 0.05) => {
        const q = R + 0.012;
        timber(
          into,
          [vec(Math.sin(a) * q, low, Math.cos(a) * q), vec(Math.sin(a) * q, H + 0.02, Math.cos(a) * q)],
          {
            wide: fat,
            tall: fat,
            up: vec(Math.sin(a), 0, Math.cos(a)),
            colours: wood,
            seed: look + k,
            bevel,
          },
        );
      };
      for (const s of [-1, 1]) {
        jamb(s * gap, s + 5);
        if (!far) jamb(s * gap * 0.5, s + 15, sill, 0.034);
      }
      for (let i = 1; i < 4; i++) jamb(gap + ((Math.PI * 2 - gap * 2) * i) / 4, i + 9);
      const bar = { r0: R - 0.03, r1: R + 0.15, a: gap + 0.12 },
        seg = far ? 5 : 14,
        lid = wooden(woodInk("#d8b48a"), 0.6, 0.4);
      into.cut();
      {
        /* 台面是弯的：上面、前沿、底下 */
        const row = (r1: number, y: number, N: T.Vector3 | undefined, tone: T.Color) =>
            Array.from({ length: seg + 1 }, (_, i) => {
              const a = bar.a * ((2 * i) / seg - 1),
                s = Math.sin(a),
                c = Math.cos(a),
                q = N ?? vec(s, 0, c);
              return into.put(
                { p: [s * r1, y, c * r1], n: [q.x, q.y, q.z], ink: tone, skin: [a * R, r1] },
                "wood",
                3,
              );
            }),
          y1 = sill + 0.02,
          y0 = sill - 0.022,
          up = vec(0, 1, 0),
          down = vec(0, -1, 0);
        for (const [A, B] of [
          [row(bar.r1, y1, up, lid.face), row(bar.r0, y1, up, lid.face)],
          [row(bar.r1 + 0.004, y0, undefined, lid.edge), row(bar.r1 + 0.004, y1, undefined, lid.edge)],
          [row(bar.r0, y0, down, lid.side), row(bar.r1, y0, down, lid.side)],
        ])
          for (let i = 0; i < seg; i++) into.quad(A[i], A[i + 1], B[i + 1], B[i]);
      }
      if (!far) {
        for (const a of [-gap * 0.7, 0, gap * 0.7])
          timber(
            into,
            [
              vec(Math.sin(a) * R, sill - 0.16, Math.cos(a) * R),
              vec(Math.sin(a) * (R + 0.12), sill - 0.024, Math.cos(a) * (R + 0.12)),
            ],
            { wide: 0.03, tall: 0.034, colours: wood, seed: 7 },
          );
        /* 台上：一只咖啡壶、两只杯子、一罐饼干 */
        const put = (a: number, q: number, line: XY[], tone: string) =>
          turned(into, line, 11, {
            stuff: "tile",
            m: place([Math.sin(a) * q, sill + 0.02, Math.cos(a) * q]),
            ink: (_, m) =>
              blend(ink(tone), ink("#ffffff"), 0.35 * Math.max(0, m.y) + 0.12 * Math.max(0, m.x)),
          });
        put(
          way * gap * 0.62,
          R + 0.06,
          [
            [0.04, 0],
            [0.05, 0.03],
            [0.036, 0.09],
            [0.026, 0.11],
            [0.03, 0.13],
            [0, 0.134],
          ],
          "#d98770",
        );
        put(
          -way * gap * 0.2,
          R + 0.08,
          [
            [0.02, 0],
            [0.03, 0.02],
            [0.032, 0.046],
            [0, 0.044],
          ],
          cream,
        );
        put(
          -way * gap * 0.46,
          R + 0.055,
          [
            [0.02, 0],
            [0.03, 0.02],
            [0.032, 0.046],
            [0, 0.044],
          ],
          "#8fae9f",
        );
        put(
          way * gap * 0.16,
          R + 0.055,
          [
            [0.038, 0],
            [0.042, 0.01],
            [0.042, 0.066],
            [0.034, 0.076],
            [0.036, 0.09],
            [0, 0.096],
          ],
          "#e6b65c",
        );
      }
      yield;
      /* 布棚和顶上的杯子 */
      canopy(into, {
        r: out,
        y: eave,
        rise,
        flap: num(v, "flap"),
        n: Math.round(num(v, "stripes")) * 2,
        a: cloth,
        b: cream,
        bulge: num(v, "bulge"),
        detail,
      });
      if (!far)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          timber(
            into,
            [
              vec(Math.sin(a) * R, H - 0.1, Math.cos(a) * R),
              vec(Math.sin(a) * (out - 0.02), eave + 0.002, Math.cos(a) * (out - 0.02)),
            ],
            { wide: 0.018, tall: 0.02, colours: wood, seed: i, bevel: 0 },
          );
        }
      const peak = eave + rise;
      if (str(v, "sign") === "cup")
        bigCup(into, { y: peak - 0.02, s: num(v, "cup"), cup: "#fbf1e2", band: cloth, seed: look, detail });
      else finial(into, [0, peak - 0.02, 0], 0.075, "ball", wood, detail);
      yield;
      for (const [i, s] of seats.entries())
        stool(into, place([s.x, 0, s.z], s.a), i % 2 ? cream : cloth, detail);
      if (lit && !far)
        for (const s of [-1, 1]) {
          const f = drum(() => R + 0.02, s * (gap + 0.22))(0, H * 0.8);
          turned(
            into,
            [
              [0.012, 0.04],
              [0.034, 0.02],
              [0.04, -0.008],
              [0.026, -0.036],
              [0, -0.042],
            ],
            10,
            {
              stuff: "glow",
              m: place([f.o.x + f.N.x * 0.05, f.o.y, f.o.z + f.N.z * 0.05]),
              ink: () => ink("#ffdf9f"),
            },
          );
          timber(
            into,
            [
              f.o.clone().add(vec(0, 0.06, 0)),
              f.o
                .clone()
                .addScaledVector(f.N, 0.05)
                .add(vec(0, 0.045, 0)),
            ],
            { wide: 0.016, tall: 0.016, colours: wood, seed: 3, bevel: 0 },
          );
        }
      if (on(v, "easel"))
        easel(into, place([board.x, 0, board.z], way * 0.7), {
          kind: "cup",
          wood: woodInk("#b98a63"),
          seed: look,
          detail,
        });
      if (on(v, "pots") && !far)
        for (const [a, k] of [
          [-way * (gap + 0.5), 1.35],
          [-way * (gap + 0.85), 1.05],
        ])
          potted(
            l,
            vec(Math.sin(a) * (R + 0.12), 0, Math.cos(a) * (R + 0.12)),
            k,
            ["#ee9fae", "#f0c25c", "#e6806a"][(look + Math.round(k * 9)) % 3],
            look + Math.round(k * 9),
            detail,
          );
    },
  };
};
export const cafe = house({
  id: "cafe",
  name: "咖啡小亭",
  staging: { as: ["near", "mid", "hero"], mood: ["town", "festival", "garden", "coast"], wide: 1 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多粗", 0.7, 1.6, 1.04, 0.02), [0.9, 1.26]),
    roams(metres("tall", "檐口多高", 0.7, 1.3, 0.9, 0.02), [0.84, 1.08]),
    { ...metres("table", "窗台多高", 0.26, 0.6, 0.4, 0.01), zone: "open", roam: [0.36, 0.46] } as Knob,
    {
      t: "num",
      key: "gap",
      name: "窗口开多大",
      min: 0.4,
      max: 1.5,
      step: 0.05,
      at: 0.95,
      d: 2,
      zone: "open",
      roam: [0.75, 1.2],
    },
    { ...metres("over", "棚子伸多远", 0.1, 0.5, 0.26, 0.01), zone: "roof", roam: [0.2, 0.34] } as Knob,
    { ...metres("rise", "棚顶多高", 0.1, 0.7, 0.32, 0.01), zone: "roof", roam: [0.22, 0.48] } as Knob,
    {
      t: "num",
      key: "bulge",
      name: "棚子多鼓",
      min: -0.4,
      max: 0.9,
      step: 0.05,
      at: 0.35,
      d: 2,
      zone: "roof",
      roam: [-0.25, 0.8],
    },
    { ...metres("flap", "垂边多长", 0.02, 0.16, 0.085, 0.005), zone: "roof", roam: [0.05, 0.12] } as Knob,
    { ...count("stripes", "几道条纹", 4, 12, 8), zone: "roof", roam: [6, 10] } as Knob,
    {
      t: "sel",
      key: "sign",
      name: "棚顶上",
      zone: "trim",
      at: "cup",
      options: [
        ["cup", "一只大杯子"],
        ["ball", "一颗木球"],
      ],
      roam: ["cup", "cup", "cup", "ball"],
    },
    {
      t: "num",
      key: "cup",
      name: "杯子多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      zone: "trim",
      needs: { key: "sign", is: ["cup"] },
      roam: [0.8, 1.2],
    },
    { ...count("stools", "几张凳子", 0, 4, 2), zone: "trim", roam: [1, 3] } as Knob,
    { t: "tog", key: "easel", name: "门口的小黑板", zone: "trim", at: true, roam: 0.6 },
    { t: "tog", key: "pots", name: "脚边的花盆", zone: "flower", at: true, roam: 0.65 },
    { t: "tog", key: "lamp", name: "两盏小灯", at: true, roam: 0.7 },
    {
      ...colour("cloth", "布棚", "#d98770"),
      zone: "roof",
      tie: "cafe",
      roam: ["#d98770", "#7f9f98", "#8fa7c0", "#dcae62", "#b98aa2", "#a97f62"],
    } as Knob,
    {
      ...colour("wall", "漆过的木板", "#a9bfb4"),
      zone: "wall",
      tie: "cafe",
      roam: ["#a9bfb4", "#f0e0c6", "#f3e9da", "#b7c6cc", "#efdccf", "#c3cfae"],
    } as Knob,
    colour("wood", "木头", WOOD),
    colour("stone", "石头", STONE),
  ],
  dyes: { wall: null },
  build,
});

export default cafe;
