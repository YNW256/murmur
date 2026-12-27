import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flora, stand, sway, tufts } from "./bed";
import { eyeball, SHAPES, whorl } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";
import { egg, petals, spun } from "./petals";

/**
 * 一朵芍药：外面一圈大碗瓣托着，里面一层层皱边的小瓣堆成一个球。
 * full 是重瓣几成：0 是单瓣，看得见一大团黄蕊；1 是满满一球
 */
const bloom = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    full: number;
    petal: T.Color;
    heart: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    deep = blend(o.petal, blend(dye("#a83a63"), dye("#d9a05c"), smooth(0.45, 0.75, o.petal.g)), 0.36),
    light = blend(o.petal, dye("#fff6ec"), 0.45),
    both = { at: o.at, dir: o.dir, hub: o.at, luck: o.luck } as const,
    ring = (count: number, out: number, high: number, wide: number, tone: number, n: number, wave: number) =>
      petals(into, {
        ...both,
        turn: o.seed * 1.7 + n * 0.55,
        count,
        side: (t) => [
          S * out * (0.12 + 0.88 * Math.sin(Math.min(1.5, t * 1.75))),
          S * high * t ** 1.35 - S * 0.06 * (1 - t),
        ],
        wide: (t) => S * wide * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.66 * t))),
        wrap: 0.7,
        cup: 0.06,
        wave: S * wave,
        ink: (t) =>
          blend(
            blend(deep, o.petal, smooth(0, 0.55, t) * 0.8 + tone * 0.2),
            light,
            smooth(0.45, 1, t) * (0.35 + 0.5 * tone),
          ),
        /* 里面几圈挤着，切粗一点 */
        rows: far ? 2 : o.detail || n > 1 ? 3 : 4,
        cols: 2,
        loose: 0.2,
        own: 0.5,
        seed: o.seed + n,
      });
  ring(far ? 5 : 7, 1, 0.42, 0.56, 0.35, 0, 0.05);
  if (!far) ring(5, 0.86, 0.6, 0.5, 0.55, 1, 0.06);
  if (o.full > 0.3) {
    /* 里面的瓣又短又多，皱皱地挤成球；垫一颗芯，缝里不漏 */
    spun(into, {
      ...both,
      line: egg(S * (0.75 + 0.18 * o.full), S * (far ? 0.66 : 0.44), far ? 3 : 4, 0.55),
      around: far ? 5 : 6,
      ink: (i) => blend(deep, o.petal, far ? 0.4 + i * 0.25 : i * 0.2),
    });
    if (!far) {
      ring(8, 0.62, 0.8, 0.32, 0.75, 2, 0.07);
      ring(o.detail ? 5 : 7, 0.36, 0.98 * (0.85 + 0.15 * o.full), 0.26, 1, 3, 0.07);
    }
    return;
  }
  /* 单瓣的：一团细细的黄蕊 */
  eyeball(into, {
    ...both,
    size: S * 0.3,
    high: 0.9,
    colour: blend(o.heart, dye("#8fae54"), 0.2),
    round: far ? 5 : 8,
  });
  if (!o.detail)
    petals(into, {
      ...both,
      turn: o.seed,
      count: 14,
      side: (t) => [S * (0.1 + 0.3 * t), S * (0.06 + 0.36 * t)],
      wide: (t) => S * 0.045 * (0.6 + 0.8 * t),
      wrap: 0,
      ink: (t) => blend(o.heart, dye("#fff0b0"), t * 0.6),
      rows: 2,
      cols: 2,
      seed: o.seed + 5,
    });
};

/** 芍药：一丛深绿的叶子上顶着几朵大花球，旁边几个圆鼓鼓的花苞 */
export const peony = flora({
  id: "peony",
  name: "芍药",
  span: 0.4,
  plain: 56,
  styles: [
    { name: "单瓣", values: { full: 0, bloom: 1.05 }, wild: 13 },
    { name: "一朵大的", values: { stems: 2, bloom: 1.45, buds: 2, full: 1 }, wild: 31 },
  ],
  staging: { as: ["flower", "near"], mood: ["garden", "east", "village", "town"], wide: 0.36, most: 5 },
  habit: sway(0.42, 0.4, 0.8, { keys: ["petal", "petal"], size: 0.065, many: 4 }),
  foot: 0.13,
  knobs: [
    slider("stems", "几朵花", 1, 10, 5, { step: 1, d: 0, roam: [3, 6] }),
    slider("buds", "几个花苞", 0, 7, 2, { step: 1, d: 0, roam: [0, 5] }),
    slider("high", "多高", 0.3, 0.8, 0.48, { step: 0.02, u: "米", roam: [0.38, 0.6] }),
    slider("wide", "一丛多宽", 0.1, 0.4, 0.22, { step: 0.01, u: "米", roam: [0.17, 0.28] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("full", "花瓣几层", 0, 1, 0.8, { roam: [0.6, 1] }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.85, 1.2] }),
    ...dyes(
      "bloom",
      [
        ["petal", "花"],
        ["heart", "花蕊"],
      ],
      ["#f2a0b9", "#f4cf62"],
      [
        /* 奶白、玫红、珊瑚、淡黄、浅粉 */
        ["#fbefe4", "#f2c95e"],
        ["#d9638d", "#f6d877"],
        ["#f29a82", "#f6d676"],
        ["#f9e6a6", "#e9b24e"],
        ["#f8cdd8", "#f3cb60"],
      ],
    ),
    ...inkKnobs({ deep: "#2f7458", main: "#57995c", light: "#9fca74" }, [
      GREENS.cool,
      { deep: "#4a7a58", main: "#7a9d60", light: "#c7b884" },
    ]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 163 + 41),
      ink = inkOf(v),
      W = num(v, "wide"),
      H = num(v, "high"),
      turn = r() * 6.28,
      n = num(v, "stems"),
      buds = num(v, "buds"),
      petal = dye(str(v, "petal")),
      size = 0.1 * num(v, "bloom") * (n > 6 ? 0.9 : 1);
    /* 叶子：每根茎上几层掌状的复叶，合起来一大蓬 */
    const layers = detail === 2 ? 7 : 13;
    for (let k = 0; k < layers; k++) {
      const q = Math.sqrt((k + 0.3) / layers),
        a = turn + 0.6 + k * 2.39996,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        at = out
          .clone()
          .multiplyScalar(W * q * 1.05)
          .setY(H * (0.72 - 0.52 * q ** 1.6) * r.of(0.9, 1.08));
      whorl(
        l.leafy,
        {
          at,
          dir: new T.Vector3(out.x * q, 0.9, out.z * q).normalize(),
          lit: 0.78 - 0.45 * q + r.of(-0.08, 0.08),
          size: 0.17 * num(v, "leaf") * r.of(0.88, 1.12) * (detail === 2 ? 1.25 : 1),
          seed: i * 31 + k,
        },
        {
          shape: {
            outline: SHAPES.spindle,
            length: 1,
            half: 0.25,
            rise: -0.22,
            curl: 0.12,
            cup: 0.2,
            rows: [4, 3, 0][detail],
            fold: 0.07,
          },
          leaves: detail === 2 ? 4 : 6,
          open: 0.92,
          ink,
          puff: new T.Vector3(out.x * q, 0.9, out.z * q).normalize(),
          sway: 0.8,
          luck: r(),
        },
      );
    }
    tufts(l.leafy, {
      n: 5,
      wide: W * 1.1,
      size: 0.13,
      ink,
      detail,
      turn,
      seed: i + 3,
      lit: [0.15, 0.4],
      rows: 4,
    });
    for (const s of stand(l.leafy, {
      n: n + buds,
      wide: W * 1.05,
      high: H * 1.16,
      slope: 0.34,
      splay: 0.8,
      fat: 0.0085,
      ink,
      detail,
      turn,
      seed: i + 7,
    })) {
      const luck = s.luck;
      if (s.k >= n) {
        /* 花苞：一颗圆球，绿萼托着，顶上裹着花色 */
        const S = size * 0.34;
        spun(l.leafy, {
          at: s.top.clone().addScaledVector(s.dir, -S * 0.2),
          dir: s.dir,
          hub: s.top,
          luck,
          line: egg(S * 2.1, S, detail === 2 ? 3 : 5, 0.5),
          around: [8, 7, 5][detail],
          ink: (row, _a, up) =>
            row < (detail === 2 ? 1 : 3)
              ? blend(dye(ink.main), dye(ink.light), 0.3 + 0.4 * Math.max(0, up))
              : blend(petal, dye("#fff2ea"), 0.12 + 0.3 * Math.max(0, up)),
        });
        continue;
      }
      bloom(l.leafy, {
        at: s.top,
        dir: s.dir,
        size: size * s.r.of(0.86, 1.1),
        full: num(v, "full"),
        petal,
        heart: dye(str(v, "heart")),
        detail,
        luck,
        seed: i * 23 + s.k,
      });
    }
  },
});

export default peony;
