import * as T from "three";
import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Lamp, type Values } from "../../engine/things/types";
import { stoop } from "./bits";
import { footing } from "./clad";
import {
  BARE,
  type Build,
  colour,
  fence,
  house,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { clearGlass, glassKnobs, glassOf } from "./glass";
import { indoors } from "./greenery";
import { hemBox } from "./hem";
import { door, knob } from "./openings";
import { arch, band, box, flat, slab, timber, turned, vec, wooden, type Wrap, type XY } from "./slab";
import { doorInk, plinth, stoneInk, woodInk } from "./wall";

/** 玻璃温室：石头墙脚，奶白的木框，一格一格透亮的玻璃，里面两排花架，种着东西 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 43 + 19),
    W = num(v, "wide"),
    D = num(v, "deep"),
    H = num(v, "tall"),
    pitch = rad(v, "pitch"),
    foot = footing(v, H - 0.25, 0.5),
    thick = num(v, "bar"),
    cell = num(v, "cell"),
    lush = num(v, "plants"),
    kind = str(v, "timber"),
    raw = kind === "wood" || (kind === "mix" && (look === 2 || look === 4)),
    frame = woodInk(raw ? WOOD : str(v, "frame")),
    /* 门有两种：圆拱的木门，或者两扇玻璃门 */
    clear = look === 1 || look === 4,
    stone = stoneInk(STONE),
    glass = ink(str(v, "glass")),
    look_ = glassOf(v),
    lit = on(v, "lamp"),
    over = 0.05,
    slope = Math.tan(pitch),
    crest = H + (W / 2) * slope,
    doorW = Math.min(clear ? 0.42 : 0.36, W * (clear ? 0.42 : 0.36)),
    doorH = Math.min(0.6, H - 0.05),
    jamb = doorW / 2 + (clear ? thick * 0.4 : 0.1),
    /* 侧墙和屋顶分几格 */
    bays = Math.max(2, Math.round(D / cell)),
    zs = Array.from({ length: bays + 1 }, (_, i) => D / 2 - (D * i) / bays),
    half = Math.max(1, Math.round((W / 2 - jamb) / cell)),
    rise = (W / 2 + over) / Math.cos(pitch),
    /* 开着的那扇天窗在哪一格，有的温室没有 */
    vent = look % 5 === 1 || look % 5 === 3 ? Math.min(bays - 1, 1 + (look % 2)) : -1,
    side = look % 2 ? 1 : -1,
    /* 屋脊下面吊着一盏，照着里头的叶子，也透过玻璃照到外面的草 */
    bulb = Math.min(crest - 0.16, H + 0.16),
    lamps: Lamp[] = lit
      ? [
          {
            x: 0,
            y: bulb,
            z: 0,
            r: Math.max(1.6, Math.hypot(W, D)),
            colour: "#ffcf80",
            power: 2.4,
            body: 0.2,
          },
        ]
      : [];
  return {
    parts: [],
    feet: plot(W + 0.05, D + 0.05, BARE, { x: 0, z: D / 2 + 0.2, r: doorW * 0.62 }),
    blocks: fence(W, D, H),
    hem: [hemBox(W + 0.06, D + 0.06, [{ x: 0, z: D / 2, r: doorW / 2 + 0.1 }])],
    lamps,
    *body(into, detail, leafy) {
      const far = detail === 2,
        bar = (a: T.Vector3, b: T.Vector3, wide: number, tall: number, seed: number, up?: T.Vector3) =>
          timber(into, [a, b], {
            wide,
            tall,
            up,
            colours: frame,
            seed: look * 9 + seed,
            bevel: far ? 0 : Math.min(wide, tall) * 0.24,
          }),
        glaze = (wrap: Wrap, rim: XY[], seed: number) =>
          clearGlass(into, {
            wrap,
            rim,
            ink: glass,
            look: look_,
            bulb: lit ? [0, bulb, 0] : undefined,
            seed: look * 50 + seed,
          }),
        /* 玻璃比木框靠里一点，框才压得住它 */
        back = thick * 0.18;
      plinth(into, {
        w: W,
        d: D,
        top: foot,
        gap: [-doorW / 2 - 0.05, doorW / 2 + 0.05],
        colours: stone,
        seed: look + 3,
        detail,
      });
      /* 四面的玻璃 */
      for (const s of [1, -1]) {
        const wrap = flat([s * (W / 2 - back), 0, 0], (s * Math.PI) / 2);
        for (let i = 0; i < (far ? 1 : bays); i++) {
          const a = far ? -D / 2 : -D / 2 + (D * i) / bays,
            b = far ? D / 2 : a + D / bays;
          glaze(
            wrap,
            [
              [a, foot - 0.02],
              [b, foot - 0.02],
              [b, H],
              [a, H],
            ],
            i + (s > 0 ? 0 : 10),
          );
        }
        const end = flat([0, 0, s * (D / 2 - back)], s > 0 ? 0 : Math.PI),
          low = s > 0 ? 0 : foot - 0.02,
          cuts = far ? [-W / 2, W / 2] : [-W / 2, ...(s > 0 || half > 1 ? [-jamb, jamb] : [0]), W / 2];
        for (let i = 0; i + 1 < cuts.length; i++)
          glaze(
            end,
            [
              [cuts[i], low],
              [cuts[i + 1], low],
              [cuts[i + 1], H],
              [cuts[i], H],
            ],
            i + (s > 0 ? 20 : 24),
          );
        /* 山墙的三角：中间一根立柱分成两半 */
        const top = (x: number) => H + (W / 2 - Math.abs(x)) * slope;
        for (const [a, b] of far
          ? [[-W / 2, W / 2]]
          : [
              [-W / 2, 0],
              [0, W / 2],
            ])
          glaze(
            end,
            far
              ? [
                  [a, H],
                  [b, H],
                  [0, top(0)],
                ]
              : a < 0
                ? [
                    [a, H],
                    [0, H],
                    [0, top(0)],
                  ]
                : [
                    [0, H],
                    [b, H],
                    [0, top(0)],
                  ],
            30 + s + (a < 0 ? 0 : 3),
          );
      }
      yield;
      /* 屋顶的玻璃：y 顺着坡从檐口往上 */
      const roof = (s: number): Wrap => {
        const up = vec(-s * Math.cos(pitch), Math.sin(pitch), 0),
          n = vec(s * Math.sin(pitch), Math.cos(pitch), 0),
          X = vec(0, 0, -s),
          o = vec(s * (W / 2 + over), H - over * slope, 0).addScaledVector(n, 0.012);
        return (x, y) => ({
          o: o.clone().addScaledVector(X, x).addScaledVector(up, y),
          X,
          Y: up,
          N: n.clone(),
        });
      };
      for (const s of [1, -1]) {
        const wrap = roof(s);
        for (let i = 0; i < (far ? 1 : bays); i++) {
          const a = far ? -D / 2 : -D / 2 + (D * i) / bays,
            b = far ? D / 2 : a + D / bays,
            open = !far && s === side && i === vent;
          if (open) {
            const m = rise * 0.5;
            glaze(
              wrap,
              [
                [a, 0],
                [b, 0],
                [b, m],
                [a, m],
              ],
              40 + i,
            );
            /* 掀起来的那一扇：绕着上边转开 */
            const lift = 0.5,
              hinge = wrap(0, rise - 0.03),
              Y = hinge.Y.clone().multiplyScalar(Math.cos(lift)).addScaledVector(hinge.N, -Math.sin(lift)),
              N = hinge.N.clone().multiplyScalar(Math.cos(lift)).addScaledVector(hinge.Y, Math.sin(lift)),
              long = rise * 0.5,
              flap: Wrap = (x, y) => ({
                o: hinge.o
                  .clone()
                  .addScaledVector(hinge.X, x)
                  .addScaledVector(Y, y - long)
                  .addScaledVector(hinge.N, 0.03),
                X: hinge.X,
                Y,
                N: N.clone(),
              }),
              A = a + 0.03,
              B = b - 0.03;
            /* 掀开的那个口就空着，看得进去。掀起来的一扇两面都有玻璃 */
            glaze(
              flap,
              [
                [A, 0],
                [B, 0],
                [B, long],
                [A, long],
              ],
              8,
            );
            glaze(
              (x, y) => {
                const f = flap(-x, y);
                return { ...f, X: f.X.clone().negate(), N: f.N.negate() };
              },
              [
                [-B, 0],
                [-A, 0],
                [-A, long],
                [-B, long],
              ],
              9,
            );
            const P = (x: number, y: number) => {
              const f = flap(x, y);
              return f.o;
            };
            for (const [p, q] of [
              [P(A, 0), P(B, 0)],
              [P(A, 0), P(A, long)],
              [P(B, 0), P(B, long)],
            ])
              bar(p, q, thick * 0.62, thick * 0.6, 77, hinge.N);
            /* 撑杆 */
            bar(wrap((A + B) / 2, m + 0.01).o, P((A + B) / 2, 0.01), 0.018, 0.018, 78);
            continue;
          }
          glaze(
            wrap,
            [
              [a, 0],
              [b, 0],
              [b, rise],
              [a, rise],
            ],
            40 + i + (s > 0 ? 0 : 10),
          );
        }
        /* 椽子：每格一根，两头的粗 */
        const n = wrap(0, 0).N,
          rafters = far ? [-D / 2, 0, D / 2] : zs.map((z) => -s * z);
        rafters.forEach((x, i) => {
          const edge = i === 0 || i === rafters.length - 1,
            k = edge ? 1.1 : 0.74,
            p = wrap(x, 0.015).o.addScaledVector(n, thick * 0.12),
            q = wrap(x, rise - 0.01).o.addScaledVector(n, thick * 0.12);
          bar(p, q, thick * k, thick * (edge ? 1 : 0.8), i + 3 + s, n);
        });
        /* 檐口和坡中间的横条 */
        for (const [y, k] of far ? [[0.01, 1]] : [[0.012, 0.95], ...(look % 2 ? [] : [[rise * 0.5, 0.5]])])
          bar(
            wrap(-D / 2 - 0.02, y).o.addScaledVector(n, thick * 0.08),
            wrap(D / 2 + 0.02, y).o.addScaledVector(n, thick * 0.08),
            thick * k,
            thick * (k > 0.9 ? 0.9 : 0.66),
            20 + s + k * 9,
            n,
          );
      }
      /* 屋脊：一根粗的，两头各一个圆球 */
      const crown = crest + 0.012;
      bar(vec(0, crown, -D / 2 - 0.05), vec(0, crown, D / 2 + 0.05), thick * 1.35, thick * 1.2, 31);
      const w = wooden(frame, 0.6, 0.3);
      for (const s of far ? [1] : [1, -1])
        turned(
          into,
          [
            [thick * 0.6, -thick * 0.2],
            [thick * 1.02, thick * 0.12],
            [thick * 1.02, thick * 0.5],
            [thick * 0.66, thick * 0.86],
            [0, thick * 0.98],
          ],
          far ? 6 : 12,
          {
            stuff: "wood",
            m: place([0, crown, s * (D / 2 + 0.05)], s > 0 ? 0 : Math.PI, 1, Math.PI / 2),
            ink: (t) => blend(w.face, w.edge, t * 0.8),
          },
        );
      /* 墙上的立柱和横梁 */
      const X = W / 2 - thick * 0.12,
        Z = D / 2 - thick * 0.12,
        post = (x: number, z: number, k: number, seed: number, low = foot - 0.02) =>
          bar(vec(x, low, z), vec(x, H + 0.01, z), thick * k, thick * k, seed);
      for (const a of [-1, 1]) for (const b of [-1, 1]) post(a * X, b * Z, 1.25, 40 + a + b * 3);
      for (const s of [-1, 1]) {
        if (!far) for (let i = 1; i < bays; i++) post(s * X, zs[i], 0.78, 50 + i + s);
        bar(vec(s * X, H, -D / 2), vec(s * X, H, D / 2), thick * 1.1, thick * 1.05, 60 + s);
        bar(vec(-W / 2, H + 0.002, s * Z), vec(W / 2, H + 0.002, s * Z), thick * 1.08, thick * 1.05, 64 + s);
        if (far) {
          if (s > 0) for (const q of [-1, 1]) post(q * jamb, Z, 0.85, 79 + q, -0.04);
          continue;
        }
        bar(
          vec(s * X, foot + 0.018, -D / 2),
          vec(s * X, foot + 0.018, D / 2),
          thick * 1.2,
          thick * 0.8,
          68 + s,
        );
        /* 山墙：斜边两根、中间一根 */
        for (const q of [-1, 1])
          bar(vec(q * W * 0.5, H, s * Z), vec(0, crest - 0.01, s * Z), thick * 0.95, thick * 0.9, 72 + q + s);
        bar(vec(0, H, s * Z), vec(0, crest, s * Z), thick * 0.72, thick * 0.72, 76 + s);
        if (s < 0 && half < 2) post(0, s * Z, 0.78, 78);
        else for (const q of [-1, 1]) post(q * jamb, s * Z, 0.85, 79 + q, s > 0 ? -0.04 : foot);
      }
      yield;
      leafy.indoors = true;
      indoors(
        { solid: into, leafy },
        {
          wide: W,
          deep: D,
          /* 花架比石墙脚高一点，盆才露得出来 */ bench: Math.max(foot + 0.09, 0.22),
          eaves: H,
          crest,
          pitch,
          bulb: lit ? bulb : undefined,
          aisle: doorW,
          amount: lush,
          green: str(v, "green"),
          seed: look,
          detail,
        },
      );
      yield;
      if (!far) {
        const sill = (x0: number, x1: number, z: number, seed: number) =>
          bar(vec(x0, foot + 0.018, z), vec(x1, foot + 0.018, z), thick * 1.2, thick * 0.8, seed);
        sill(-W / 2, W / 2, -Z, 81);
        sill(-W / 2, -jamb, Z, 82);
        sill(jamb, W / 2, Z, 83);
      }
      const face = flat([0, 0, D / 2 + 0.014], 0);
      if (clear) {
        /* 两扇玻璃门：下面一截木板，上面两格玻璃 */
        const z = D / 2 + 0.02,
          k = thick * 0.66,
          kick = doorH * 0.3;
        for (const s of far ? [0] : [-1, 1]) {
          const a = s ? (s < 0 ? -doorW / 2 : 0.004) : -doorW / 2,
            b = s ? (s < 0 ? -0.004 : doorW / 2) : doorW / 2;
          slab(into, face, {
            ...wooden(raw ? frame : woodInk("#93b3a4"), 0.3 + r.at(90 + s) * 0.3),
            rim: box(a, b, 0, kick),
            from: -0.01,
            thick: 0.022,
            bevel: far ? 0 : 0.004,
            seed: 7 + s,
          });
          glaze(face, box(a, b, kick, doorH), 92 + s);
          if (far) continue;
          for (const x of [a + k / 2, b - k / 2]) bar(vec(x, 0, z), vec(x, doorH, z), k, k * 0.8, 93 + s);
          for (const y of [k / 2, kick, (kick + doorH) / 2 + 0.01, doorH - k / 2])
            bar(vec(a, y, z), vec(b, y, z), k * 0.78, k * (y < k || y > doorH - k ? 1 : 0.7), 95 + s);
          knob(into, face, s * 0.035, kick + 0.07, 0.017, woodInk(WOOD), detail);
        }
        bar(
          vec(-jamb - 0.03, doorH + thick * 0.4, z),
          vec(jamb + 0.03, doorH + thick * 0.4, z),
          thick * 0.9,
          thick * 0.8,
          98,
        );
      } else {
        /* 圆拱的木门，外面一圈框 */
        door(into, {
          wrap: face,
          wide: doorW,
          tall: doorH,
          wood: doorInk(WOOD),
          frame,
          seed: look + 5,
          detail,
          open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
        });
        /* 门的里面：隔着玻璃看得见 */
        slab(into, flat([0, 0, D / 2 - 0.004], Math.PI), {
          ...wooden(doorInk(WOOD), 0.3),
          rim: arch(doorW + 0.15, doorH + 0.075, far ? 5 : 10),
          thick: 0.01,
          bevel: 0,
          thin: true,
          open: () => 0.44,
        });
        if (!far) {
          const line = arch(doorW + 0.13, doorH + 0.065, detail ? 7 : 12);
          band(into, face, [...line.slice(1), line[0]], {
            ...wooden(frame, 0.5, 0.2),
            wide: 0.075,
            thick: 0.034,
            from: -0.03,
            bevel: 0.009,
            seed: look + 7,
          });
        }
      }
      stoop(into, 0, D / 2 + 0.01, doorW, stone, look, detail);
    },
  };
};
export const greenhouse = house({
  id: "greenhouse",
  name: "玻璃温室",
  staging: { as: ["hero", "near"], mood: ["garden", "farm"], wide: 1.15 },
  knobs: [
    roams(metres("wide", "多宽", 0.9, 2.2, 1.3), [1, 1.75]),
    roams(metres("deep", "多深", 0.8, 2.4, 1.5), [1.1, 2]),
    roams(metres("tall", "墙多高", 0.55, 1.3, 0.76, 0.02), [0.66, 1.02]),
    roams(steep(36, 20, 55), [26, 52]),
    roams(metres("plinth", "石墙脚多高", 0, 0.5, 0.2, 0.01), [0.08, 0.38]),
    roams(metres("cell", "格子多宽", 0.25, 0.7, 0.56, 0.01), [0.36, 0.64]),
    roams(metres("bar", "木框多粗", 0.03, 0.11, 0.074, 0.002), [0.056, 0.088]),
    {
      t: "num",
      key: "plants",
      name: "里面的绿植",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.75,
      d: 2,
      roam: [0.5, 1],
    },
    ...glassKnobs({ clear: 0.75, shine: 1 }),
    { t: "tog", key: "lamp", name: "夜里亮灯", at: true },
    {
      t: "sel",
      key: "timber",
      name: "木框的料",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["white", "刷过漆"],
        ["wood", "原木"],
      ],
      roam: ["mix", "white", "white", "wood"],
    },
    colour("glass", "玻璃", "#b3dfd2"),
    roams(colour("frame", "木框的漆", "#f7e7cd"), [
      "#f7e7cd",
      "#fbf4e8",
      "#c7d8cd",
      "#b9ccd6",
      "#e6d1b4",
      "#dcc8cf",
      "#c9d3b0",
    ]),
    roams(colour("green", "绿植", "#6aa85a"), ["#6aa85a", "#6aa85a", "#86b45a", "#5f9f78"]),
  ],
  build,
});

export default greenhouse;
