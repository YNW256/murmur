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
import { arch, band, disc, flat, slab, type Frame, type Wrap, type XY } from "../houses/slab";
import { GLOWS, lampKnobs, lampOf, paper } from "../props/lanterns";
import { rooted } from "../props/rooted";
import { round } from "../props/round";
import { berry } from "../scenes/crops";
import { stand } from "../scenes/common";
import { vec } from "./festive";
import { cane } from "./gifts";

/* 姜饼屋：饼干墙，糖霜描边，屋顶挂着奶油，门口两根拐杖糖。齐膝高的一座小点心房子 */

const SPAN = 0.5,
  LOOKS = 3,
  COOKIE = "#cd9464",
  CREAM = "#fdf6e8";
/** 糖果的几套颜色 */
const CANDY: [string, string, string, string][] = [
  ["#dd6a5c", "#7fae78", "#f1c45f", "#f5e9d4"],
  ["#dd6a5c", "#7fae78", "#f1c45f", "#f5e9d4"],
  ["#ea9aa2", "#a6c8dc", "#f6dfa0", "#c9b4e0"],
  ["#c9594f", "#f5e9d4", "#8a5b45", "#e8a75c"],
  ["#7fb0b4", "#f0b7a2", "#f1d27c", "#fdf6e8"],
];
type Plan = { W: number; D: number; H: number; eave: number; rise: number; k: number };
const plan = (v: Values): Plan => {
  const k = num(v, "size"),
    W = 0.4 * k,
    D = 0.44 * k * num(v, "deep"),
    eave = 0.21 * k * num(v, "wall"),
    rise = (W / 2) * num(v, "steep");
  return { W, D, eave, rise, H: eave + rise, k };
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    d = dice(i * 43 + 9),
    g = plan(v),
    { W, D, eave, rise, H, k } = g,
    far = detail === 2,
    dough = ink(str(v, "dough")),
    toast = blend(dough, ink("#fff0cc"), 0.32),
    brown = blend(dough, ink("#7a4d3c"), 0.4),
    cream = ink(str(v, "cream")),
    shadow = blend(cream, ink("#c9b9c8"), 0.4),
    sweets = (["one", "two", "three", "four"] as const).map((q) => str(v, q)),
    t = 0.022 * k,
    b = far ? 0 : 0.004,
    cookie = { stuff: "plaster" as const, face: dough, edge: toast, side: brown },
    icing = { stuff: "plaster" as const, face: cream, edge: blend(cream, ink("#ffffff"), 0.6), side: shadow },
    line = (wrap: Wrap, pts: XY[], wide = 0.016, closed = false, from = 0, thick = 0.009) =>
      band(into, wrap, pts, {
        ...icing,
        wide: wide * k,
        thick: thick * k,
        from,
        bevel: far ? 0 : 0.0032 * k,
        closed,
        seed: 3,
      }),
    drop = (p: V3, r: number, hue: string, squash = 0.8, fine = false) =>
      berry(into, {
        at: p,
        r: r * k,
        colour: hue,
        seed: Math.round(p[0] * 900 + p[1] * 400) & 63,
        detail: detail === 0 ? 1 : 2,
        /* 门前、墙边的凑得近，切圆一点；屋顶上的一大片省着来 */ fine: fine && detail === 0,
        squash,
      });
  /* 底座：一大片圆角饼干，边上一圈奶油 */
  const P = (x: number, z: number, y: number): Frame => ({
      o: vec(x, y, -z),
      X: vec(1, 0, 0),
      Y: vec(0, 0, -1),
      N: vec(0, 1, 0),
    }),
    ground: Wrap = (x, z) => P(x, z, 0),
    [bx, bz] = [W / 2 + 0.105 * k, D / 2 + 0.115 * k],
    plate: XY[] = Array.from({ length: far ? 12 : 24 }, (_, e) => {
      const a = (e / (far ? 12 : 24)) * Math.PI * 2,
        [c, s] = [Math.cos(a), Math.sin(a)],
        q = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25;
      return [c * q * bx, s * q * bz];
    });
  slab(into, ground, { ...cookie, rim: plate, from: -0.02, thick: 0.02 + 0.024 * k, bevel: b, seed: 2 });
  const F = 0.024 * k,
    up: Wrap = (x, z) => P(x, z, F);
  if (!far)
    line(
      up,
      plate.map(([x, z]): XY => [x * 0.95, z * 0.95]),
      0.02,
      true,
      -0.002,
    );
  /* 四面墙。前后是带尖的山墙 */
  const gable = (s: number): XY[] =>
      [
        [-W / 2, 0],
        [W / 2, 0],
        [W / 2, eave],
        [0, eave + rise],
        [-W / 2, eave],
      ].map(([x, y]) => [x * s, y] as XY),
    front = flat([0, F, D / 2], 0),
    back = flat([0, F, -D / 2], Math.PI),
    side = [flat([W / 2 - t * 0.4, F, 0], Math.PI / 2), flat([-W / 2 + t * 0.4, F, 0], -Math.PI / 2)];
  for (const w of [front, back])
    slab(into, w, { ...cookie, rim: gable(1), from: -t, thick: t, bevel: b, seed: i + 5 });
  for (const w of side)
    slab(into, w, {
      ...cookie,
      rim: [
        [-D / 2 + t * 0.5, 0],
        [D / 2 - t * 0.5, 0],
        [D / 2 - t * 0.5, eave + 0.01 * k],
        [-D / 2 + t * 0.5, eave + 0.01 * k],
      ],
      from: -t,
      thick: t,
      bevel: b,
      seed: i + 6,
    });
  /* 墙角的糖霜、墙脚一道波浪 */
  for (const w of [front, back]) {
    for (const s of [-1, 1])
      line(
        w,
        [
          [s * (W / 2 - 0.004 * k), 0],
          [s * (W / 2 - 0.004 * k), eave * 0.94],
        ],
        0.024,
        false,
        -0.002,
        0.012,
      );
    /* 正面的波浪在门的两边断开，不从门上横过去 */
    if (w === back)
      line(w, wave(-W / 2 + 0.02 * k, W / 2 - 0.02 * k, 0.012 * k, 0.006 * k, far ? 4 : 18), 0.017);
    else
      for (const s of [-1, 1])
        line(
          w,
          wave(s * (0.105 / 2 + 0.013) * k, s * (W / 2 - 0.02 * k), 0.012 * k, 0.006 * k, far ? 2 : 10, 4),
          0.017,
        );
  }
  for (const w of side)
    line(w, wave(-D / 2 + 0.03 * k, D / 2 - 0.03 * k, 0.012 * k, 0.006 * k, far ? 4 : 18), 0.017);
  /* 门：巧克力的圆顶门，糖霜描一圈，一颗糖做把手 */
  const dw = 0.105 * k,
    dh = 0.165 * k * Math.min(1.1, num(v, "wall")),
    choco = ink("#8b5a45"),
    door = arch(dw, dh, far ? 4 : 9);
  slab(into, front, {
    stuff: "plaster",
    face: choco,
    edge: blend(choco, ink("#ffdcb8"), 0.4),
    side: choco,
    rim: door,
    thick: 0.008 * k,
    bevel: far ? 0 : 0.002,
    seed: 7,
  });
  line(front, door.slice(1).concat([door[0]]), 0.0165);
  if (!far) {
    drop([dw * 0.26, F + dh * 0.46, D / 2 + 0.012 * k], 0.0085, sweets[2], 1);
    /* 门上两道格子 */
    for (const y of [0.36, 0.66])
      band(
        into,
        front,
        [
          [-dw * 0.32, dh * y],
          [dw * 0.32, dh * y],
        ],
        {
          stuff: "plaster",
          face: blend(choco, ink("#ffdcb8"), 0.22),
          wide: 0.03 * k,
          thick: 0.004 * k,
          from: 0.008 * k,
          bevel: 0.0012,
          seed: 3,
        },
      );
  }
  /* 窗：发亮的糖片，糖霜十字格 */
  const lit = paper(v),
    warm = blend(ink(lit.mid), ink("#ffe6b0"), 0.3),
    window = (w: Wrap, x: number, y: number, q: number, round2: boolean) => {
      const rim: XY[] = round2
        ? disc(q, far ? 7 : 14, [x, y])
        : [
            [x - q, y - q],
            [x + q, y - q],
            [x + q, y + q],
            [x - q, y + q],
          ];
      slab(into, w, {
        stuff: "glow",
        face: warm,
        edge: ink(lit.rim),
        side: ink(lit.rim),
        rim,
        thick: 0.004 * k,
        bevel: 0,
        thin: true,
        seed: 4,
      });
      line(w, rim, 0.0145, true, 0, 0.01);
      if (!far) {
        line(
          w,
          [
            [x - q, y],
            [x + q, y],
          ],
          0.0085,
          false,
          0.002,
          0.007,
        );
        line(
          w,
          [
            [x, y - q],
            [x, y + q],
          ],
          0.0085,
          false,
          0.002,
          0.007,
        );
      }
    };
  window(front, 0, eave + rise * 0.36, 0.032 * k, true);
  window(back, 0, eave * 0.62, 0.038 * k, false);
  for (const w of side) {
    const n = D > 0.4 * k ? 2 : 1;
    for (let e = 0; e < n; e++) window(w, (e - (n - 1) / 2) * D * 0.46, eave * 0.55, 0.033 * k, false);
  }
  /* 屋顶：两大片饼干，出檐一截；檐口挂着奶油，一滴长一滴短 */
  const out = 0.052 * k,
    slope = Math.hypot(W / 2, rise),
    long = slope + out,
    a = Math.atan2(rise, W / 2),
    wide = D / 2 + 0.045 * k,
    kind = str(v, "roof");
  for (const s of [1, -1]) {
    const X = vec(0, 0, -s),
      Y = vec(-s * Math.cos(a), Math.sin(a), 0),
      N = vec(s * Math.sin(a), Math.cos(a), 0),
      o = vec(s * (W / 2 + out * Math.cos(a)), F + eave - out * Math.sin(a) + 0.012 * k, 0),
      on: Wrap = (x, y) => ({ o: o.clone().addScaledVector(X, x).addScaledVector(Y, y), X, Y, N }),
      tr = 0.024 * k;
    slab(into, on, {
      ...cookie,
      rim: [
        [-wide, 0],
        [wide, 0],
        [wide, long],
        [-wide, long],
      ],
      thick: tr,
      bevel: b,
      back: true,
      seed: i + 8,
    });
    /* 奶油：顶上一整片，下沿是一个个圆圆的垂头 */
    const lobes = far ? 5 : 8,
      step = (wide * 2) / lobes,
      deep = long * (kind === "snow" ? 0.8 : 0.3);
    for (let e = 0; e < lobes; e++) {
      const x0 = -wide + step * e,
        low = long - deep - d.of(0, long * (kind === "snow" ? 0.14 : 0.1)),
        q = step / 2,
        n = far ? 3 : 6,
        rim: XY[] = [
          ...Array.from({ length: n + 1 }, (_, m): XY => {
            const h = Math.PI + (m / n) * Math.PI;
            return [x0 + q + Math.cos(h) * q * 1.02, low + q * 0.9 + Math.sin(h) * q * 0.9];
          }),
          [x0 + step + 0.0005, long - 0.001],
          [x0 - 0.0005, long - 0.001],
        ];
      slab(into, on, {
        ...icing,
        rim,
        from: tr - 0.001,
        thick: 0.0095 * k,
        bevel: far ? 0 : 0.0036 * k,
        seed: 5,
      });
    }
    /* 檐口垂下来的几滴 */
    for (let e = 0; e < (far ? 0 : 9); e++) {
      const x = -wide + (wide * 2 * (e + 0.5)) / 9,
        h = (e % 2 ? 0.022 : 0.036) * k * d.of(0.8, 1.2),
        q = (wide / 9) * 0.86,
        at = on(x, 0).o.addScaledVector(N, tr * 0.5),
        w: Wrap = (xx, yy) => ({
          o: at
            .clone()
            .addScaledVector(X, xx)
            .add(vec(0, yy, 0)),
          X,
          Y: vec(0, 1, 0),
          N: vec(s, 0, 0),
        });
      slab(into, w, {
        ...icing,
        rim: [
          [-q, tr * 0.7],
          ...Array.from({ length: 6 }, (_, m): XY => [
            Math.cos(Math.PI + (m / 5) * Math.PI) * q,
            -h + q + Math.sin(Math.PI + (m / 5) * Math.PI) * q,
          ]),
          [q, tr * 0.7],
        ],
        from: -0.001,
        thick: 0.009 * k,
        bevel: 0.0028 * k,
        seed: 5,
      });
    }
    /* 屋顶上的糖 */
    if (kind === "drops") {
      const rows = far ? 2 : 3,
        cols = far ? 3 : 5;
      for (let m = 0; m < rows; m++)
        for (let e = 0; e < cols - (m % 2); e++) {
          const p = on(
            -wide + (wide * 2 * (e + 0.5 + (m % 2) * 0.5)) / cols,
            long * (0.15 + m * 0.2),
          ).o.addScaledVector(N, tr + 0.004 * k);
          drop(p.toArray() as V3, 0.0185, sweets[(m + e) % 4], 0.86);
        }
    } else if (kind === "wafer") {
      /* 一片片薄饼瓦，一排压一排 */
      const rows = far ? 3 : 5,
        cols = far ? 4 : 6;
      for (let m = 0; m < rows; m++)
        for (let e = 0; e < cols; e++) {
          const w0 = (wide * 2) / cols,
            x0 = -wide + w0 * e,
            y0 = long * (0.02 + m * 0.165),
            c = blend(m % 2 ? toast : dough, e % 2 ? toast : brown, 0.22 * d()),
            hh = long * 0.215;
          slab(into, on, {
            stuff: "plaster",
            face: c,
            edge: toast,
            side: brown,
            rim: [
              [x0 + 0.002, y0 + hh * 0.22],
              [x0 + w0 * 0.28, y0],
              [x0 + w0 * 0.72, y0],
              [x0 + w0 - 0.002, y0 + hh * 0.22],
              [x0 + w0 - 0.002, y0 + hh],
              [x0 + 0.002, y0 + hh],
            ],
            from: tr + (rows - m) * 0.0012 * k,
            thick: 0.0075 * k,
            bevel: far ? 0 : 0.0022 * k,
            seed: 6,
          });
        }
    }
    /* 山墙边上的一道糖霜 */
    for (const z of [-wide, wide])
      line(
        on,
        [
          [z * 0.985, 0],
          [z * 0.985, long],
        ],
        0.021,
        false,
        tr - 0.002,
        0.011,
      );
  }
  /* 屋脊：一道奶油，上头一排糖 */
  const ridge = F + H + 0.034 * k,
    n = far ? 3 : 7;
  for (let e = 0; e < n; e++) {
    const z = -wide + (wide * 2 * (e + 0.5)) / n;
    const q = new Solid();
    round(
      {
        line: (h) => [h <= 0 || h >= 1 ? 0 : Math.sin(Math.PI * h), -Math.cos(Math.PI * h)],
        around: far ? 5 : 9,
        rows: far ? 3 : 5,
        ink: (m) => blend(cream, shadow, smooth(0.2, -0.8, m.y) * 0.8),
        stuff: "plaster",
      },
      q,
    );
    into.add(q, place([0, ridge - 0.004 * k, z], 0, [0.027 * k, 0.021 * k, (wide / n) * 1.16]));
    if (!far && e % 2 === 0) drop([0, ridge + 0.02 * k, z], 0.0165, sweets[(e / 2) % 4], 1);
  }
  /* 烟囱：一小截，顶上一团奶油 */
  if (str(v, "stack") === "yes") {
    const [cx, cz] = [W * 0.27, -D * 0.2],
      cy = F + eave + rise * 0.34,
      ch = rise * 0.62 + 0.05 * k,
      s = 0.034 * k;
    for (const [w, x, z] of [
      [0, 0, 1],
      [Math.PI / 2, 1, 0],
      [Math.PI, 0, -1],
      [-Math.PI / 2, -1, 0],
    ] as const)
      slab(into, flat([cx + x * s, cy, cz + z * s], w), {
        ...cookie,
        rim: [
          [-s, 0],
          [s, 0],
          [s, ch],
          [-s, ch],
        ],
        from: -0.004,
        thick: 0.004,
        bevel: b * 0.6,
        seed: 3,
      });
    const q = new Solid();
    round(
      {
        line: (h) => [h <= 0 || h >= 1 ? 0 : Math.sin(Math.PI * h), -Math.cos(Math.PI * h)],
        around: far ? 6 : 10,
        rows: far ? 3 : 6,
        ink: (m) => blend(cream, shadow, smooth(0.2, -0.8, m.y) * 0.8),
        stuff: "plaster",
      },
      q,
    );
    into.add(q, place([cx, cy + ch + 0.004 * k, cz], 0, [s * 1.55, s * 0.72, s * 1.55]));
  }
  /* 门口两根拐杖糖，门前一条糖豆小路 */
  if (str(v, "canes") === "yes")
    for (const s of [-1, 1])
      cane(
        into,
        place([s * (dw * 0.5 + 0.052 * k), F - 0.01, D / 2 + 0.035 * k], s > 0 ? 0 : Math.PI, 1, 0, -0.02),
        0.19 * k,
        sweets[0],
        detail,
      );
  if (!far)
    for (let e = 0; e < 4; e++)
      for (const s of [-1, 1])
        drop(
          [s * 0.048 * k, F + 0.005 * k, D / 2 + (0.032 + e * 0.026) * k],
          0.0105,
          sweets[(e + (s > 0 ? 1 : 0)) % 4],
          0.8,
          true,
        );
  /* 四周：软糖墩、棒棒糖树 */
  const m = far ? 5 : 11;
  for (let e = 0; e < m; e++) {
    const q = 0.42 + (e / m) * (Math.PI * 2 - 0.84) + Math.PI / 2,
      [c, s] = [Math.cos(q), Math.sin(q)],
      f = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25;
    drop(
      [c * f * (bx - 0.03 * k), F + 0.012 * k, s * f * (bz - 0.03 * k)],
      0.0205,
      sweets[e % 4],
      1.12,
      true,
    );
  }
  if (str(v, "pops") === "yes")
    for (const [x, z, h, e] of [
      [-W / 2 - 0.058 * k, D * 0.3, 0.19, 0],
      [W / 2 + 0.06 * k, -D * 0.12, 0.23, 2],
      [W / 2 + 0.05 * k, D * 0.36, 0.15, 3],
    ]) {
      /* 棒棒糖：一根白棍，顶上一片圆糖，画着一圈螺旋 */
      const R = 0.046 * k * (0.7 + h * 1.6),
        y = F + h * k,
        w: Wrap = (xx, yy) => ({
          o: vec(x + xx * 0.9 + 0, y + yy, z + xx * 0.43 * Math.sign(-x)),
          X: vec(0.9, 0, 0.43 * Math.sign(-x)),
          Y: vec(0, 1, 0),
          N: vec(-0.43 * Math.sign(-x), 0, 0.9),
        }),
        hue = ink(sweets[e]);
      band(
        into,
        w,
        [
          [0, -h * k],
          [0, -R * 0.8],
        ],
        { ...icing, wide: 0.0095 * k, thick: 0.0095 * k, from: -0.0047 * k, bevel: 0, seed: 2 },
      );
      slab(into, w, {
        stuff: "plaster",
        face: hue,
        edge: blend(hue, ink("#fff4e2"), 0.45),
        side: hue,
        rim: disc(R, far ? 8 : 16),
        from: -0.009 * k,
        thick: 0.018 * k,
        bevel: far ? 0 : 0.0035 * k,
        back: true,
        seed: 4,
      });
      if (!far)
        for (const q of [1, -1]) {
          const f: Wrap = (xx, yy) => {
            const p = w(xx * q, yy);
            return q > 0 ? p : { o: p.o, X: p.X.negate(), Y: p.Y, N: p.N.negate() };
          };
          band(
            into,
            f,
            Array.from({ length: 18 }, (_, u): XY => {
              const r2 = R * 0.1 + R * 0.72 * (u / 17),
                h2 = (u / 17) * 2.1 * Math.PI * 2;
              return [Math.cos(h2) * r2, Math.sin(h2) * r2];
            }),
            { ...icing, wide: 0.0085 * k, thick: 0.002 * k, from: 0.0088 * k, bevel: 0, seed: 2 },
          );
        }
    }
  return l;
};
/** 一道波浪线 */
const wave = (x0: number, x1: number, y: number, amp: number, n: number, humps = 10): XY[] =>
  Array.from({ length: n + 1 }, (_, e): XY => [
    x0 + ((x1 - x0) * e) / n,
    y + Math.sin((e / n) * Math.PI * humps) * amp,
  ]);

const yes = (key: string, name: string, at: "yes" | "no", roam: string[]) => ({
  t: "sel" as const,
  key,
  name,
  at,
  options: [
    ["no", "没有"],
    ["yes", "有"],
  ] as [string, string][],
  roam,
});
export const gingerbread: Asset = {
  id: "gingerbread-house",
  name: "姜饼屋",
  group: "prop",
  place: "point",
  span: SPAN,
  looks: 6,
  knobs: [
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.7,
      max: 2,
      step: 0.05,
      at: 1.2,
      u: "倍",
      d: 2,
      roam: [1.05, 1.4],
    },
    {
      t: "num",
      key: "steep",
      name: "屋顶多高",
      min: 0.7,
      max: 1.8,
      step: 0.05,
      at: 1.15,
      d: 2,
      roam: [0.95, 1.5],
    },
    {
      t: "num",
      key: "wall",
      name: "多高",
      min: 0.75,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.88, 1.28],
    },
    {
      t: "num",
      key: "deep",
      name: "多深",
      min: 0.75,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.2],
    },
    {
      t: "sel",
      key: "roof",
      name: "屋顶上",
      at: "drops",
      options: [
        ["drops", "一颗颗糖"],
        ["wafer", "薄饼瓦"],
        ["snow", "厚厚一层奶油"],
      ],
      roam: ["drops", "wafer", "snow"],
    },
    yes("canes", "门口的拐杖糖", "yes", ["yes", "yes", "no"]),
    yes("pops", "棒棒糖", "yes", ["yes", "no", "yes"]),
    yes("stack", "小烟囱", "yes", ["yes", "no"]),
    {
      t: "col",
      key: "cream",
      name: "糖霜",
      at: CREAM,
      roam: ["#f8cfd0", CREAM, CREAM, "#cfe4de", "#f7e3b8"],
    },
    { t: "col", key: "dough", name: "饼干", at: COOKIE, roam: [COOKIE, COOKIE, "#b87e5a", "#deb07a"] },
    ...(["one", "two", "three", "four"] as const).map((key, i) => ({
      t: "col" as const,
      key,
      name: `第${"一二三四"[i]}种糖`,
      at: CANDY[0][i],
      roam: CANDY.map((c) => c[i]),
      tie: "candy",
    })),
    ...lampKnobs(0.35, 0.8, GLOWS),
  ],
  staging: { as: ["hero", "near"], mood: ["winter", "festival"], wide: 0.42 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `gingerbread|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const g = plan(v),
      r = dice(site.seed * 11 + 5),
      [bx, bz] = [g.W / 2 + 0.1 * g.k, g.D / 2 + 0.11 * g.k],
      feet: Foot[] = [
        { x: 0, z: 0, rx: bx * 1.02, rz: bz * 1.02, bare: 0.07, dark: 0.45 },
        { x: 0, z: 0, rx: bx * 0.86, rz: bz * 1.06, bare: 0.05, dark: 0.45 },
      ],
      blocks: Block[] = [
        { t: "slab", x: 0, z: 0, rx: g.W * 0.62, rz: g.D * 0.62, yaw: 0, top: g.eave },
        { t: "slab", x: 0, z: 0, rx: g.W * 0.3, rz: g.D * 0.6, yaw: 0, top: g.H },
        { t: "post", x: 0, z: 0, r: g.W * 0.55, top: g.eave },
      ];
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.02) }],
      feet,
      blocks,
      lamps: [lampOf(v, 0, g.eave * 0.55, g.D / 2 + 0.07, 1)],
    });
  },
};

export default rooted(gingerbread, {
  tall: 0.8,
  bare: 0.09,
  box: (v) => [plan(v).W / 2 + 0.11 * num(v, "size"), plan(v).D / 2 + 0.12 * num(v, "size")],
});
