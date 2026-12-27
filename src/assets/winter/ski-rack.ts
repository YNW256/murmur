import * as T from "three";
import { blend, dice, ink, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Values,
} from "../../engine/things/types";
import { timber, woodKnobs, woodOf } from "../props/parts";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { cord, pole, stand, vec, wraps } from "../scenes/common";
import { snowball } from "./snowman";

/* 雪板架：木头架子上靠着几副滑雪板、一两块单板，几根雪杖；也有直接插在雪堆里、交叉着的 */

const SPAN = 0.45,
  LOOKS = 2;
/** 板子的颜色：一副一套，三道 */
const SETS: [string, string, string][] = [
  ["#d56f5c", "#f4ead6", "#5f8d92"],
  ["#6f9bb8", "#f4ead6", "#e3b25c"],
  ["#e0ae58", "#5f6f7f", "#f4ead6"],
  ["#7fa27a", "#f4ead6", "#d58468"],
  ["#a88bb4", "#f4ead6", "#6f8fa8"],
];
/** 一块板子：立着，底在 y=0，前头翘起来的尖朝上、往 z 正的那边弯。wide 是半宽 */
const ski = (o: {
  long: number;
  wide: number;
  tint: [string, string, string];
  board: boolean;
  detail: Detail;
  seed: number;
}) => {
  const into = new Solid(),
    n = [16, 10, 5][o.detail],
    thick = o.board ? 0.011 : 0.0095,
    curl = o.board ? 0.05 : 0.075,
    [a, b, c] = o.tint.map((q) => ink(q)),
    at = (t: number) => {
      /* 顶上一截翘起来；单板两头都翘一点 */
      const up = Math.max(0, (t - 0.84) / 0.16),
        low = o.board ? Math.max(0, (0.1 - t) / 0.1) : 0,
        z = curl * up * up + curl * 0.6 * low * low,
        /* 两头圆，中间腰细一点 */
        end = Math.min(1, Math.min(t * o.long, (1 - t) * o.long) / (o.wide * (o.board ? 1.05 : 1.35))),
        tip = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2)),
        w = o.wide * (0.16 + 0.84 * tip) * (1 - 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.05)));
      return { y: t * o.long, z, w };
    },
    paint = (t: number) => {
      /* 几段颜色，边是斜着利落切开的：靠分段来做 */
      if (o.board) return t < 0.24 || t > 0.8 ? a : t < 0.32 || (t > 0.72 && t <= 0.8) ? b : c;
      return t < 0.42 ? a : t < 0.5 ? b : t < 0.7 ? a : t < 0.76 ? b : c;
    },
    stops = Array.from({ length: n + 1 }, (_, i) => i / n);
  /* 换颜色的地方正好有一道点 */
  for (const t of o.board ? [0.24, 0.32, 0.72, 0.8] : [0.42, 0.5, 0.7, 0.76]) stops.push(t);
  /* 两头是圆的：那里多切几刀，不然就削成了铅笔 */
  for (const q of o.detail < 2 ? [0.12, 0.35, 0.7, 1.2] : [0.3]) {
    const t = (q * o.wide) / o.long;
    stops.push(t, 1 - t);
  }
  stops.sort((p, q) => p - q);
  for (let i = 0; i + 1 < stops.length; i++) {
    if (stops[i + 1] - stops[i] < 1e-4) continue;
    const [p, q] = [at(stops[i]), at(stops[i + 1])],
      col = paint((stops[i] + stops[i + 1]) / 2),
      light = blend(col, ink("#fff6e6"), 0.3),
      dark = blend(col, ink("#4d4456"), 0.28),
      slope = Math.atan2(q.z - p.z, q.y - p.y),
      put = (x: number, y: number, z: number, nn: V3, k: T.Color, edge = 0) =>
        into.put({ p: [x, y, z], n: nn, ink: k, skin: [x, y], edge }, "plaster", o.seed);
    for (const s of [1, -1]) {
      const nn: V3 = [0, -Math.sin(slope) * s, Math.cos(slope) * s],
        z = (s * thick) / 2,
        f = [
          put(-p.w, p.y, p.z + z, nn, s > 0 ? col : dark),
          put(p.w, p.y, p.z + z, nn, s > 0 ? col : dark),
          put(q.w, q.y, q.z + z, nn, s > 0 ? col : dark),
          put(-q.w, q.y, q.z + z, nn, s > 0 ? col : dark),
        ];
      if (s < 0) f.reverse();
      into.quad(f[0], f[1], f[2], f[3]);
      const e = [
        put(s * p.w, p.y, p.z + thick / 2, [s, 0, 0], light, 1),
        put(s * p.w, p.y, p.z - thick / 2, [s, 0, 0], light, 1),
        put(s * q.w, q.y, q.z - thick / 2, [s, 0, 0], light, 1),
        put(s * q.w, q.y, q.z + thick / 2, [s, 0, 0], light, 1),
      ];
      if (s < 0) e.reverse();
      into.quad(e[0], e[1], e[2], e[3]);
    }
  }
  /* 固定器 */
  if (o.detail < 2) {
    const dark: WoodInk = { base: "#5e5a62", light: "#8f8a90", shade: "#46424b" };
    for (const t of o.board ? [0.36, 0.64] : [0.44, 0.53]) {
      const q = at(t);
      timber(
        {
          size: [q.w * (o.board ? 1.5 : 1.75), o.board ? 0.06 : 0.036, 0.022],
          seed: 5,
          bevel: 0.003,
          wonky: 0,
          colours: dark,
          detail: o.detail,
        },
        place([0, q.y, q.z + thick / 2 + 0.01]),
        into,
      );
    }
  }
  return into;
};
/** 一根雪杖：立着，尖朝下，底在 y=0 */
const stick = (into: Solid, m: T.Matrix4, long: number, hue: string, detail: Detail, seed: number) => {
  const c = ink(hue),
    pale = blend(c, ink("#fff6e6"), 0.45),
    dark = ink("#5b5660"),
    one = new Solid();
  turn(
    {
      steps: [
        [0.001, 0],
        [0.0058, 0.03],
        [0.0062, long * 0.82],
        [0.0125, long * 0.835],
        [0.0135, long * 0.96],
        [0.0155, long * 0.985],
        [0.0005, long],
      ].map(([r, y]) => ({ r, y, edge: 0 })),
      sides: detail === 2 ? 4 : 6,
      rib: 0,
      wobble: 0,
      face: (_n, p) => (p.y > long * 0.83 ? dark : c),
      edge: () => pale,
      stuff: "plaster",
      round: 0.8,
      seed,
      detail: detail === 2 ? 2 : 1,
    },
    one,
  );
  if (detail < 2)
    turn(
      {
        steps: [
          [0.006, 0.052],
          [0.034, 0.05],
          [0.036, 0.056],
          [0.006, 0.066],
        ].map(([r, y]) => ({ r, y, edge: 0 })),
        sides: 9,
        rib: 0,
        wobble: 0,
        face: () => dark,
        edge: () => pale,
        stuff: "plaster",
        round: 0.6,
        seed,
        detail: 2,
      },
      one,
    );
  into.add(one, m);
};
const plan = (v: Values) => {
  const n = Math.round(num(v, "pairs")),
    b = Math.round(num(v, "boards")),
    H = num(v, "tall"),
    gap = 0.17,
    half = Math.max(0.24, ((n + b * 1.25) * gap) / 2 + 0.05);
  return { n, b, H, gap, half, rack: str(v, "form") === "rack" };
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    d = dice(i * 59 + 11),
    g = plan(v),
    wood = woodOf(v),
    first = Math.round(num(v, "hues") * 4.99) % 5,
    set = (k: number) => SETS[(first + k + i) % 5];
  if (!g.rack) {
    /* 插在雪堆里：两副板子交叉着，旁边立着雪杖 */
    snowball(into, [0, 0, 0], [0.3, 0.16, 0.24], i + 5, detail);
    snowball(into, [0.23, 0, 0.09], [0.17, 0.09, 0.15], i + 6, detail);
    snowball(into, [-0.21, 0, 0.05], [0.18, 0.1, 0.15], i + 7, detail);
    for (let k = 0; k < Math.max(1, g.n); k++)
      for (const s of [-1, 1])
        into.add(
          ski({
            long: g.H * 1.12 * d.of(0.97, 1.04),
            wide: 0.031,
            tint: set(k),
            board: false,
            detail,
            seed: k + 2,
          }),
          place(
            [s * -0.045 + (k - (g.n - 1) / 2) * 0.24, -0.06, 0.012 * s - k * 0.05],
            0,
            1,
            -0.04,
            s * -0.17,
          ),
        );
    if (g.b)
      into.add(
        ski({ long: g.H * 0.98, wide: 0.098, tint: set(3), board: true, detail, seed: 9 }),
        place([0.3, -0.05, -0.07], -0.3, 1, -0.07, -0.13),
      );
    for (const s of [-1, 1])
      stick(
        into,
        place([-0.27 + s * 0.022, -0.02, 0.07 + s * 0.02], 0, 1, 0.03, 0.06 + s * 0.05),
        g.H * 0.8,
        set(1)[0],
        detail,
        3,
      );
    return l;
  }
  /* 架子：两头各一副人字脚，上下两道横杆，上面那道刻着槽 */
  const bar = g.H * 0.7,
    lean = 0.2,
    fat = 0.021;
  for (const s of [-1, 1]) {
    const x = s * g.half;
    pole(into, vec(x, -0.05, 0.1), vec(x, bar + 0.06, -0.012), {
      from: fat,
      to: fat * 0.92,
      colours: wood,
      seed: i + s + 3,
      detail,
      sides: 7,
    });
    pole(into, vec(x, -0.05, -0.2), vec(x, bar + 0.05, 0.004), {
      from: fat * 0.92,
      colours: wood,
      seed: i + s + 6,
      detail,
      sides: 7,
    });
    wraps(into, {
      m: place([x, bar + 0.005, -0.002]),
      r: 0.032,
      thick: 0.017,
      count: 2,
      seed: i + s,
      detail,
    });
  }
  pole(into, vec(-g.half - 0.07, bar, 0), vec(g.half + 0.07, bar, 0), {
    from: fat * 0.95,
    colours: wood,
    seed: i + 12,
    detail,
    sides: 7,
    ends: "both",
  });
  pole(into, vec(-g.half - 0.04, bar * 0.28, 0.068), vec(g.half + 0.04, bar * 0.28, 0.068), {
    from: fat * 0.8,
    colours: wood,
    seed: i + 13,
    detail,
    sides: 6,
    ends: "both",
  });
  /* 靠在上面的：先滑雪板，再单板 */
  let x = -g.half + 0.05 + g.gap * 0.5;
  const list = [...Array.from({ length: g.n }, () => false), ...Array.from({ length: g.b }, () => true)];
  if (i % 2) list.reverse();
  for (const [k, board] of list.entries()) {
    const wide = board ? g.gap * 1.25 : g.gap,
      mid = x + wide / 2 - g.gap * 0.5;
    if (board)
      into.add(
        ski({ long: g.H * d.of(0.94, 1.02), wide: 0.088, tint: set(k), board, detail, seed: k + 20 }),
        place([mid, 0.0, bar * lean + 0.032], d.of(-0.06, 0.06), 1, -lean, d.of(-0.04, 0.04)),
      );
    else
      for (const s of [-1, 1])
        into.add(
          ski({
            long: g.H * d.of(1.08, 1.16),
            wide: 0.029,
            tint: set(k),
            board,
            detail,
            seed: k * 2 + s + 4,
          }),
          place(
            [mid + s * 0.036, 0.0, bar * lean + 0.03],
            d.of(-0.05, 0.05),
            1,
            -lean + d.of(-0.012, 0.012),
            s * d.of(-0.012, 0.03),
          ),
        );
    x += wide;
  }
  /* 雪杖挂在一头 */
  for (const s of [0, 1])
    stick(
      into,
      place([g.half + 0.035 + s * 0.036, 0.0, bar * 0.12 + 0.05], 0, 1, -0.13, -0.03 - s * 0.05),
      g.H * 0.82,
      set(2)[0],
      detail,
      3 + s,
    );
  if (detail === 0)
    cord(
      into,
      [
        vec(g.half + 0.035, bar * 1.12, 0.02),
        vec(g.half + 0.06, bar * 1.0, 0.055),
        vec(g.half + 0.075, bar * 1.1, 0.02),
      ],
      { r: 0.0035, colour: "#5b5660", detail, rows: 6, plain: true },
    );
  return l;
};

export const skiRack: Asset = {
  id: "ski-rack",
  name: "雪板架",
  group: "prop",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.35, hz: 3.8, hush: 0.18, rustle: 0, stiff: true },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "怎么放",
      at: "rack",
      options: [
        ["rack", "靠在木架上"],
        ["pile", "插在雪堆里"],
      ],
      roam: ["rack", "rack", "pile"],
    },
    { t: "num", key: "pairs", name: "几副雪板", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [0.7, 3.6] },
    { t: "num", key: "boards", name: "几块单板", min: 0, max: 2, step: 1, at: 1, d: 0, roam: [-0.4, 2.3] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.6,
      max: 1.4,
      step: 0.02,
      at: 0.94,
      u: "米",
      d: 2,
      roam: [0.82, 1.08],
    },
    { t: "num", key: "hues", name: "换一套颜色", min: 0, max: 1, step: 0.2, at: 0, d: 1, roam: [0, 1] },
    ...woodKnobs(),
  ],
  staging: { as: ["near", "far"], mood: ["winter"], wide: 0.42 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `ski-rack|${i}|${JSON.stringify(v)}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const g = plan(v),
      r = dice(site.seed * 17 + 3),
      feet: Foot[] = g.rack
        ? [-1, 1]
            .flatMap((s) =>
              [0.1, -0.2].map((z) => ({ x: s * g.half, z, rx: 0.035, rz: 0.035, bare: 0.06, dark: 0.45 })),
            )
            .concat([{ x: 0, z: 0.2, rx: g.half * 0.9, rz: 0.05, bare: 0.04, dark: 0.3 }])
        : [{ x: 0, z: 0.02, rx: 0.36, rz: 0.24, bare: 0.04, dark: 0.35 }],
      blocks: Block[] = g.rack
        ? [-0.9, -0.45, 0, 0.45, 0.9].map((t) => ({
            t: "post",
            x: t * g.half,
            z: 0.05,
            r: 0.09,
            top: g.H * 0.8,
          }))
        : [{ t: "post", x: 0, z: 0, r: 0.2, top: g.H }];
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), tint: r.of(0.97, 1.03) }],
      feet,
      blocks,
    });
  },
};

export default rooted(skiRack, { at: 0.8, tall: 0.9, bare: 0.07 });
