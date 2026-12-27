import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { dyes, GREENS, inkKnobs, kinds, settle } from "./common";
import { egg, petals, spun } from "./petals";
import { bodyPair, roundFoot, roundKnobs } from "./round-bush";

/** 一朵大玫瑰：中间卷成一个小筒，外面一层层松开，瓣沿往外翻 */
export const rose = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    open: number;
    colour: T.Color;
    detail: Detail;
    hub: T.Vector3;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    r = dice(o.seed),
    far = o.detail === 2,
    /* 芯里深一点。白的、黄的花深处是暖的，不是酒红 */
    pale = smooth(0.42, 0.72, o.colour.g),
    deep = blend(o.colour, blend(dye("#8c2f4d"), dye("#d08a52"), pale), 0.42),
    light = blend(o.colour, dye("#ffeadf"), 0.42),
    /* 从里到外：几片、离轴多远、多高、多宽、多亮 */
    layers: [count: number, far: number, high: number, wide: number, tone: number][] = far
      ? [
          [3, 0.4, 0.78, 0.5, 0.2],
          [5, 1, 0.42, 0.62, 0.6],
        ]
      : [
          [3, 0.17, 0.86, 0.26, 0],
          [3, 0.36, 0.84, 0.42, 0.2],
          [4, 0.6, 0.7, 0.5, 0.42],
          [5, 0.98, 0.44, 0.58, 0.66],
        ];
  layers.forEach(([count, out, high, wide, tone], k) => {
    const body = blend(deep, o.colour, 0.35 + tone * 0.9),
      loose = 0.55 + 0.45 * o.open + (k === 0 ? 0.2 : 0);
    petals(into, {
      at: o.at,
      dir: o.dir,
      hub: o.hub,
      luck: o.luck,
      sway: 0.7,
      turn: r() * 6.28,
      count,
      /* 先鼓出去，再立起来，最后一小段往外翻 */
      side: (t) => [
        S *
          out *
          loose *
          (0.16 + 0.8 * Math.sin(Math.min(1.5708, t * 2)) + 0.24 * smooth(0.72, 1, t) * (k ? 1 : 0.3)),
        S * high * (t ** 0.85 - 0.14 * smooth(0.8, 1, t) * (k ? 1 : 0)),
      ],
      wide: (t) =>
        S *
        wide *
        (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.62 * t))) *
        (1 - 0.34 * smooth(0.82, 1, t)),
      wrap: 0.92,
      cup: -0.05,
      ink: (t) =>
        blend(
          blend(body, deep, (1 - smooth(0, 0.6, t)) * 0.5),
          light,
          smooth(0.66, 1, t) * (0.4 + 0.4 * tone),
        ),
      rows: o.detail ? 3 : 4,
      /* 里面两层挤着，看不清，切粗一点 */
      cols: o.detail || k < 2 ? 2 : 4,
      loose: 0.16,
      own: 0.55,
      seed: o.seed + k,
    });
  });
  /* 筒芯里垫一颗深色的，从上看不漏 */
  spun(into, {
    at: o.at,
    dir: o.dir,
    hub: o.hub,
    luck: o.luck,
    sway: 0.7,
    line: [
      [S * 0.3, 0.02 * S],
      [S * 0.2, S * 0.62],
      [0, S * 0.7],
    ],
    around: far ? 4 : 6,
    ink: (i) => blend(deep, o.colour, i ? 0.35 : 0),
  });
};

const bodyKnobs = roundKnobs(
    { wide: 0.38, high: 1.12, lobes: 4, lumpy: 0.6, leaf: 0.85 },
    { wide: [0.3, 0.44], high: [0.9, 1.5], leaf: [0.85, 1.2] },
  ),
  shown = ["wide", "high", "leaf"];
/** 玫瑰丛：一小团圆叶灌木，开着几朵层层卷起的大花，旁边探出两枝花苞 */
export const roseBush: Asset = {
  id: "rose-bush",
  name: "玫瑰丛",
  group: "shrub",
  place: "point",
  span: 0.4,
  looks: 6,
  plain: 25,
  styles: [
    { name: "树状", values: { bare: 0.42, wide: 0.3, high: 1.1, buds: 1, blooms: 7 }, wild: 25 },
    { name: "大花", values: { bloom: 1.5, blooms: 5, open: 0.9, buds: 2 }, wild: 40 },
    { name: "小花", values: { bloom: 0.72, blooms: 13, buds: 5 }, wild: 10 },
  ],
  staging: {
    as: ["flower", "near", "pair"],
    mood: ["garden", "village", "town", "festival"],
    wide: 0.42,
    most: 4,
  },
  knobs: [
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 22, step: 1, at: 8, d: 0, roam: [5, 11] },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.88, 1.18],
    },
    { t: "num", key: "open", name: "花开几成", min: 0, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.35, 1] },
    { t: "num", key: "buds", name: "几枝花苞", min: 0, max: 8, step: 1, at: 3, d: 0, roam: [1, 5] },
    {
      t: "num",
      key: "mix",
      name: "第二种颜色占几成",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0,
      d: 2,
      roam: [0, 0.4],
    },
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花", "mix"],
      ],
      ["#ee8f9d", "#fbe3c4"],
      [
        /* 奶白、杏黄、酒红、藕紫、柠黄 */
        ["#fbeedb", "#f3b9bd"],
        ["#f5b27e", "#fbdca2"],
        ["#d5606c", "#f0a0a6"],
        ["#c79bd2", "#ecd5ee"],
        ["#f6d877", "#fbeec2"],
      ],
    ),
    ...bodyKnobs.filter((k) => shown.includes(k.key)),
    {
      t: "num",
      key: "bare",
      name: "露出多高的枝干",
      min: 0,
      max: 0.6,
      step: 0.02,
      at: 0,
      u: "米",
      d: 2,
      zone: "trunk",
    },
    ...inkKnobs({ deep: "#3f7f57", main: "#6ca45a", light: "#a9cd72" }, [GREENS.dark, GREENS.cool]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `rose-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        /* 花占掉不少面，叶子就少铺几片 */
        const whole = {
            ...Object.fromEntries(bodyKnobs.map((k) => [k.key, k.at])),
            thick: 0.7,
            stars: 0.6,
            ...v,
          },
          /* 花的位置三级都照最细那一级的叶子定，换级时才不会跳 */
          { l, body } = bodyPair(whole, i + 41, detail),
          r = dice(i * 139 + 43),
          size = 0.1 * num(v, "bloom"),
          turn = r() * 6.28,
          put: T.Vector3[] = [],
          colourOf = (k: number) => dye(str(v, (k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "one")),
          n = num(v, "blooms");
        body.around(n, 0.22, i * 23 + 5).forEach((out, k) => {
          const dir = out
              .clone()
              .add(new T.Vector3(r.of(-0.15, 0.15), 0.35, r.of(-0.15, 0.15)))
              .normalize(),
            root = body.sit(out, size * 0.8);
          if (put.some((q) => q.distanceTo(root) < size * 1.5)) return;
          put.push(root);
          const at = root.clone().addScaledVector(out, size * 0.12);
          rose(l.leafy, {
            at: detail === 2 ? at.addScaledVector(dir, 0.03) : at,
            dir,
            size: size * r.of(0.84, 1.14),
            open: num(v, "open"),
            colour: colourOf(k),
            /* 小朵的切粗一点，一丛开得多，看不出来 */
            detail: size < 0.088 ? (Math.max(1, detail) as Detail) : detail,
            hub: root,
            luck: r(),
            seed: i * 17 + k,
          });
        });
        /* 花苞：细枝从叶子里探出来，苞底托着几片绿萼 */
        const buds = num(v, "buds"),
          tall = body.around(Math.max(buds, 1), 0.5, i * 29 + 3);
        for (let k = 0; k < buds; k++) {
          const out = tall[k],
            root = body.sit(out, 0.03).addScaledVector(out, -0.03),
            up = out
              .clone()
              .add(new T.Vector3(0, 0.9, 0))
              .normalize(),
            long = r.of(0.13, 0.2),
            top = root.clone().addScaledVector(up, long),
            luck = r(),
            S = size * 0.72,
            c = colourOf(k + 5),
            green = dye(str(v, "main")),
            pale = dye(str(v, "light"));
          stalk(l.leafy, {
            path: [
              root.clone().addScaledVector(up, -0.03),
              root.clone().addScaledVector(up, long * 0.5),
              top,
            ],
            radius: () => 0.0068,
            low: str(v, "deep"),
            high: str(v, "light"),
            rows: detail ? 1 : 3,
            around: detail ? 3 : 5,
            hub: root,
            sway: 0.7,
            luck,
          });
          spun(l.leafy, {
            at: top,
            dir: up,
            hub: root,
            sway: 0.7,
            luck,
            line: egg(S * 1.25, S * 0.46, detail === 2 ? 3 : 5, 0.36),
            around: [8, 6, 4][detail],
            ink: (row, _a, y) =>
              row < (detail === 2 ? 1 : 2)
                ? blend(green, pale, 0.4 + 0.4 * y)
                : blend(c, dye("#ffeadf"), 0.15 + 0.3 * Math.max(0, y)),
          });
        }
        return l;
      },
    })),
  lay: (site, v) => ({ ...settle(site, { ...roundFoot(v), span: 0.4 }) }),
};

export default roseBush;
