import { rooted } from "./rooted";
import * as T from "three";
import { dice, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { carve, chisel, STONE, stoneLook } from "../../engine/kit/stone";
import { num, on, str, when, type Asset } from "../../engine/things/types";
import { slab, flat, wooden, type XY } from "../houses/slab";
import { pole } from "../scenes/common";
import { cushion, fallen, mossy, runner } from "./extras";
import { along, nails, timber, woodKnobs, woodOf } from "./parts";

const LOOKS = 4,
  IRON: WoodInk = { base: "#767a78", light: "#a4a69f", shade: "#565862" },
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 垫在底下的一块方石：底大头小，四角磕掉。坐在 (x, 0, z) 上，h 是露出地面多高 */
const footstone = (into: Solid, x: number, size: V3, seed: number) => {
  const r = dice(seed),
    [w, h, d] = [size[0] / 2, size[1], size[2] / 2],
    lean = () => r.of(-0.05, 0.05),
    far = 0.71,
    b = carve(
      [w * 1.3, h, d * 1.3],
      [
        { n: vec(1, 0.09, lean()).normalize(), d: w },
        { n: vec(-1, 0.09, lean()).normalize(), d: w },
        { n: vec(lean(), 0.07, 1).normalize(), d },
        { n: vec(lean(), 0.07, -1).normalize(), d },
        { n: vec(0, 1, 0), d: h / 2 + 0.03 },
        { n: vec(0, -1, 0), d: h / 2 + 0.03 },
        ...[1, -1].flatMap((a) =>
          [1, -1].map((c) => ({
            n: vec(a, r.of(-0.1, 0.25), c).normalize(),
            d: (w + d) * far - r.of(0.012, 0.03),
          })),
        ),
      ],
    );
  for (const p of b.points) p.y += h / 2 - 0.03;
  into.add(chisel(b, { ...stoneLook(STONE, h, 0, seed), hideBelow: 0 }), place([x, 0, 0]));
};

/** 长椅：两块坐板、一块靠背，四条粗腿。换着来的有靠背、腿、扶手，和谁在上面搁过什么 */
export const bench: Asset = {
  id: "bench",
  name: "长椅",
  group: "prop",
  place: "point",
  span: 0.55,
  deal: 5,
  staging: {
    as: ["near", "far"],
    mood: ["village", "farm", "garden", "valley", "town", "coast", "camp"],
    wide: 0.55,
    most: 2,
  },
  knobs: [
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.45,
      max: 1.8,
      step: 0.05,
      at: 0.9,
      u: "米",
      d: 2,
      roam: [0.65, 1.2],
    },
    {
      t: "num",
      key: "seat",
      name: "坐多高",
      min: 0.14,
      max: 0.5,
      step: 0.01,
      at: 0.29,
      u: "米",
      d: 2,
      roam: [0.24, 0.33],
    },
    {
      t: "num",
      key: "deep",
      name: "坐多深",
      min: 0.16,
      max: 0.5,
      step: 0.01,
      at: 0.29,
      u: "米",
      d: 2,
      roam: [0.25, 0.34],
    },
    { t: "num", key: "slats", name: "几块坐板", min: 1, max: 5, step: 1, at: 2, d: 0, roam: [1, 4] },
    {
      t: "num",
      key: "thick",
      name: "木头多厚",
      min: 0.03,
      max: 0.12,
      step: 0.005,
      at: 0.07,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.045, 0.08],
    },
    { t: "tog", key: "back", name: "有靠背", at: true, roam: 0.92 },
    {
      t: "sel",
      key: "backing",
      name: "靠背样式",
      at: "board",
      options: [
        ["board", "一块宽板"],
        ["rails", "两道横板"],
        ["bars", "竖条"],
        ["arch", "弧形"],
      ],
      roam: ["board", "rails", "bars", "bars", "arch", "arch"],
    },
    {
      t: "num",
      key: "tall",
      name: "靠背多高",
      min: 0.12,
      max: 0.5,
      step: 0.01,
      at: 0.27,
      u: "米",
      d: 2,
      roam: [0.22, 0.36],
    },
    {
      t: "sel",
      key: "legs",
      name: "椅腿",
      at: "wood",
      options: [
        ["wood", "方木"],
        ["stone", "石墩"],
        ["log", "圆木"],
        ["iron", "铁艺"],
      ],
      roam: ["wood", "stone", "log", "iron"],
    },
    {
      t: "sel",
      key: "arms",
      name: "扶手",
      at: "none",
      options: [
        ["none", "没有"],
        ["board", "两边都有"],
      ],
      roam: ["none", "board"],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["cushion", "软垫"],
        ["blanket", "毯子"],
        ["leaf", "落叶"],
        ["moss", "青苔"],
      ],
      roam: ["none", "cushion", "blanket", "leaf", "moss"],
    },
    {
      t: "sel",
      key: "age",
      name: "新旧",
      at: "new",
      options: [
        ["new", "好好的"],
        ["chip", "缺了一角"],
        ["patch", "补过一块"],
      ],
      roam: ["new", "new", "chip", "patch"],
    },
    when("extra", ["cushion", "blanket"], {
      t: "col",
      key: "fabric",
      name: "软垫和毯子的布",
      at: "#d98b76",
      roam: ["#d98b76", "#8fb0a6", "#e2b766", "#92a9c0"],
    }),
    { t: "num", key: "wonky", name: "手工味", min: 0, max: 2.5, step: 0.1, at: 1, d: 1 },
    ...woodKnobs(undefined, ["sage", "cream", "blue"]),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `bench|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          into = l.solid,
          r = dice(i * 89 + 3),
          L = num(v, "long"),
          D = num(v, "deep"),
          S = num(v, "seat"),
          t = num(v, "thick"),
          back = on(v, "back") ? num(v, "tall") : 0,
          slats = num(v, "slats"),
          colours = woodOf(v),
          wonky = num(v, "wonky"),
          legs = str(v, "legs"),
          age = str(v, "age"),
          backing = str(v, "backing"),
          LAID = Math.PI / 2,
          leg = Math.max(0.05, t * 1.25);
        let n = i * 20;
        const wood = (
          size: V3,
          m: ReturnType<typeof place>,
          bevel = 0.006,
          cuts?: { n: T.Vector3; d: number }[],
        ) => timber({ size, seed: ++n, bevel, wonky, colours, detail, cuts }, m, into);
        /* 坐板。旧了的那种，最前面一块缺一角 */
        const wide = D / slats;
        for (let k = 0; k < slats; k++)
          wood(
            [wide - 0.007, L * r.of(0.985, 1.01), t],
            place([r.of(-0.004, 0.004), S - t / 2 + r.of(-0.003, 0.003), (k + 0.5) * wide - D / 2], 0, 1)
              .multiply(place([0, 0, 0], 0, 1, -LAID))
              .multiply(place([0, 0, 0], 0, 1, 0, LAID)),
            0.007,
            age === "chip" && k === slats - 1 && detail < 2
              ? [{ n: vec(-0.62, i % 2 ? 0.78 : -0.78, 0.05).normalize(), d: L * 0.39 + wide * 0.31 - 0.035 }]
              : undefined,
          );
        /* 腿 */
        const under = S - t,
          hind = -D / 2 - leg * 0.36,
          low = 0.06;
        for (const side of [-1, 1]) {
          const x = side * (L / 2 - leg * 1.15);
          if (legs === "wood") {
            /* 前面两条短，后面两条接上去撑着靠背 */
            wood(
              [leg * 1.1, under + low, leg],
              place([x, (under - low) / 2, D / 2 - leg * 0.72], 0, 1, 0, side * 0.03),
            );
            if (!back)
              wood([leg * 1.1, under + low, leg], place([x, (under - low) / 2, -D / 2 + leg * 0.72]));
          } else if (legs === "stone")
            footstone(into, side * (L / 2 - 0.13), [0.13, under, D * 0.86], i * 7 + side + 3);
          else if (legs === "log")
            /* 立着的短木墩，一头一只 */
            pole(into, vec(side * (L / 2 - 0.13), -0.04, 0), vec(side * (L / 2 - 0.13), under + 0.004, 0), {
              from: D * 0.4,
              to: D * 0.36,
              colours: { base: "#9c7d63", light: "#bb9c7c", shade: "#735c50" },
              seed: i * 5 + side + 2,
              detail,
              sides: 10,
            });
          else {
            /* 铁艺：前腿往外撇，后腿一路弯上去托着靠背 */
            const X = side * (L / 2 - 0.075),
              rod = (path: [number, number][], fat = 0.0165) =>
                limb(
                  {
                    path: path.map(([z, y]) => vec(X, y, z)),
                    radius: () => fat,
                    around: detail === 2 ? 4 : 6,
                    rows: detail ? 4 : 9,
                    colours: IRON,
                    stuff: "plaster",
                    cap: true,
                  },
                  into,
                );
            rod([
              [D / 2 + 0.03, -0.03],
              [D / 2 - 0.045, S * 0.36],
              [D / 2 - 0.035, under * 0.8],
              [D / 2 - 0.01, under + 0.004],
            ]);
            rod([
              [-D / 2 - 0.06, -0.03],
              [-D / 2 + 0.03, S * 0.4],
              [-D / 2 - 0.004, under],
              ...(back
                ? ([
                    [-D / 2 - 0.03, S + back * 0.4],
                    [-D / 2 - 0.05, S + back * 0.86],
                  ] as [number, number][])
                : []),
            ]);
            rod(
              [
                [D / 2 - 0.02, under - 0.009],
                [-D / 2, under - 0.009],
              ],
              0.011,
            );
          }
          /* 后面的立柱：腿不是方木的，就从坐板后面接一截 */
          if (back && legs !== "iron")
            if (legs === "wood")
              wood(
                [leg, S + back * 0.93 + low, leg * 0.85],
                place([x, (S + back * 0.93 - low) / 2, hind], 0, 1, -0.07),
              );
            else
              wood(
                [leg, back * 0.93 + t + 0.05, leg * 0.8],
                place([x, S + (back * 0.93 - t - 0.05) / 2, hind - 0.07 * (S / 2 + back * 0.2)], 0, 1, -0.07),
              );
          if (back && str(v, "arms") === "board") {
            const h = S + Math.min(0.17, back * 0.62);
            if (legs === "iron")
              limb(
                {
                  path: [
                    vec(side * (L / 2 - 0.055), under, D / 2 - 0.03),
                    vec(side * (L / 2 - 0.045), h - 0.03, D / 2 + 0.012),
                    vec(side * (L / 2 - 0.045), h, D / 2 - 0.03),
                    vec(side * (L / 2 - 0.05), h + 0.004, 0),
                    vec(side * (L / 2 - 0.07), h, hind - 0.01),
                  ],
                  radius: () => 0.0165,
                  around: detail === 2 ? 4 : 6,
                  rows: detail ? 5 : 11,
                  colours: IRON,
                  stuff: "plaster",
                },
                into,
              );
            else {
              const X = side * (L / 2 - leg * 0.62);
              wood([leg * 0.8, h - S + 0.02, leg * 0.8], place([X, (h + S) / 2 - 0.01, D / 2 - leg * 0.75]));
              wood(
                [leg * 1.25, D + leg * 0.75, t * 0.55],
                along([X, h + t * 0.2, hind], [X, h + t * 0.2, D / 2 + 0.012], [0, 1, 0]),
              );
            }
          }
        }
        if (legs === "iron")
          limb(
            {
              path: [vec(-L / 2 + 0.075, S * 0.4, -D * 0.42), vec(L / 2 - 0.075, S * 0.4, -D * 0.42)],
              radius: () => 0.009,
              around: 4,
              rows: 1,
              colours: IRON,
              stuff: "plaster",
            },
            into,
          );
        /* 靠背。at(up) 是贴着立柱前面、离坐板 up 高的地方 */
        const at = (up: number, x = 0) =>
          place(
            [x, S + up, -D / 2 - leg * 0.36 - (S / 2 + up - back * 0.265) * 0.07 + leg * 0.42 + t * 0.36],
            0,
            1,
            -0.07,
          );
        let crest = S;
        const across = (up: number, w: number, k = 1) => {
          crest = S + up + w / 2;
          wood(
            [w, L * k, t * 0.8],
            at(up).multiply(place([0, 0, 0], 0, 1, 0, LAID + r.of(-0.012, 0.012))),
            0.007,
          );
        };
        if (back && backing === "board") {
          const w = Math.min(back * 0.72, 0.26);
          wood(
            [w, L * 1.0, t * 0.8],
            place(
              [
                0,
                S + back * 0.62,
                -D / 2 - leg * 0.36 - (S * 0.5 + back * 0.2) * 0.07 + leg * 0.42 + t * 0.36,
              ],
              0,
              1,
              -0.07,
            ).multiply(place([0, 0, 0], 0, 1, 0, LAID + r.of(-0.012, 0.012))),
            0.007,
          );
          crest = S + back * 0.62 + w / 2;
        } else if (back && backing === "rails") {
          across(back * 0.36, back * 0.3);
          across(back * 0.79, back * 0.34);
        } else if (back && backing === "bars") {
          across(back * 0.17, back * 0.19, 0.98);
          const m = Math.max(3, Math.round(L / (detail === 2 ? 0.2 : 0.135)));
          for (let k = 0; k < m; k++)
            wood(
              [Math.min(0.05, (L / m) * 0.42), back * 0.62, t * 0.42],
              at(back * 0.5, ((k + 0.5) / m - 0.5) * (L - leg * 2.4)).multiply(
                place([0, 0, 0], 0, 1, 0, r.of(-0.03, 0.03)),
              ),
              0.004,
            );
          across(back * 0.87, back * 0.25, 1.03);
        } else if (back) {
          /* 弧形：一整块板，上沿拱起来 */
          const one = new Solid(),
            m = detail === 2 ? 5 : 10,
            half = L / 2 + 0.01,
            rim: XY[] = [
              [-half, back * 0.24],
              [half, back * 0.24],
            ];
          for (let k = 0; k <= m; k++) {
            const x = 1 - (2 * k) / m;
            rim.push([x * half, back * (0.66 + 0.46 * Math.sqrt(Math.max(0, 1 - x * x * 0.98)))]);
          }
          slab(one, flat([0, 0, 0], 0), {
            ...wooden(colours, 0.4),
            rim,
            from: -t * 0.4,
            thick: t * 0.8,
            bevel: detail === 2 ? 0 : 0.009,
            back: true,
            level: true,
            seed: i + 5,
          });
          into.add(one, at(0));
          crest = S + back * 1.02;
        }
        /* 补过的一块：短短的，颜色浅，两头钉着钉子 */
        const lean = -D / 2 - leg * 0.36 - (S * 0.5 + back * 0.2) * 0.07 + leg * 0.42 + t * 0.78;
        if (age === "patch" && detail < 2) {
          const x = (i % 2 ? -1 : 1) * L * 0.24,
            new_: WoodInk = { base: "#d9b889", light: "#efd6ab", shade: "#a98764" };
          timber(
            { size: [0.085, D * 0.94, 0.02], seed: ++n, bevel: 0.004, wonky: 1.4, colours: new_, detail },
            along([x + 0.012, S + 0.009, -D * 0.45], [x - 0.008, S + 0.009, D * 0.48], [0, 1, 0]),
            into,
          );
          for (const z of [-0.36, 0.38])
            nails(into, vec(x, S + 0.0195, z * D), vec(0, 1, 0), vec(0.022, 0, 0));
        }
        /* 搁着的 */
        const extra = str(v, "extra"),
          fabric = str(v, "fabric"),
          X = (i % 2 ? 1 : -1) * L * 0.23;
        if (extra === "cushion") {
          const w = Math.min(0.27, D * 0.92);
          cushion(into, place([X, S - 0.002, 0.005], 0.1), {
            w: w * 1.08,
            d: w,
            h: 0.078,
            colour: fabric,
            detail,
            seed: i,
          });
          if (back && detail < 2)
            cushion(
              into,
              place([-X * 1.15, S + w * 0.42, lean + 0.05], -0.06, 1, Math.PI / 2 - 0.3, 0).multiply(
                place([0, -0.03, 0], 0.12),
              ),
              {
                w: w * 0.86,
                d: w * 0.8,
                h: 0.07,
                colour: "#f6e7cc",
                stripe: fabric,
                detail,
                seed: i + 4,
              },
            );
        } else if (extra === "blanket") {
          const z1 = D / 2 + 0.012,
            path = back
              ? [
                  vec(X, crest - 0.12, lean - t * 0.8 - 0.012),
                  vec(X, crest - 0.004, lean - t * 0.8 - 0.012),
                  vec(X, crest + 0.006, lean - t * 0.4),
                  vec(X, crest - 0.004, lean + 0.006),
                  vec(X, S + 0.045, lean + 0.02),
                  vec(X, S + 0.007, lean + 0.055),
                  vec(X, S + 0.006, z1 - 0.02),
                  vec(X, S - 0.006, z1),
                  vec(X, S - 0.13, z1 + 0.008),
                ]
              : [
                  vec(X, S - 0.1, -z1 - 0.006),
                  vec(X, S - 0.006, -z1),
                  vec(X, S + 0.006, -z1 + 0.02),
                  vec(X, S + 0.006, z1 - 0.02),
                  vec(X, S - 0.006, z1),
                  vec(X, S - 0.13, z1 + 0.008),
                ];
          runner(into, path, vec(-1, 0, 0.02), {
            wide: Math.min(0.27, L * 0.36),
            colour: fabric,
            stripe: "#fbefda",
            detail,
          });
        } else if (extra === "leaf") {
          fallen(l, place([X, S, D * 0.1], 0.7 + i), 0.09, i, detail);
          if (detail < 2) {
            fallen(l, place([-X * 0.5, S, -D * 0.16], 2.6 + i), 0.075, i + 1, detail);
            fallen(l, place([X * 1.5, S, -D * 0.2], 4.4 + i), 0.065, i + 2, detail);
          }
        } else if (extra === "moss") {
          mossy(into, { at: [X, S, D * 0.3], front: D / 2, size: [0.105, 0.075], seed: i + 11, detail });
          if (detail < 2)
            mossy(into, {
              at: [-X * 1.45, S, D * 0.36],
              front: D / 2,
              size: [0.055, 0.05],
              seed: i + 17,
              detail,
            });
        }
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 53 + 1),
      [x, z] = site.points[0],
      s = site.r / 0.55,
      half = (num(v, "long") / 2) * s,
      D = num(v, "deep") * s,
      S = num(v, "seat") * s,
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw);
    return {
      puts: [
        { piece: site.seed % LOOKS, m: place([x, 0, z], site.yaw, s), lie: true, tint: r.of(0.95, 1.05) },
      ],
      feet: [{ x, z, rx: half * 0.97, rz: D * 0.62, yaw: site.yaw, lush: 0, bare: 0.05 * s, dark: 0.35 }],
      blocks: [
        { t: "slab", x, z, rx: half, rz: D / 2, yaw: site.yaw, top: S },
        ...[-0.8, -0.27, 0.27, 0.8].map((t) => ({
          t: "post" as const,
          x: x + c * half * t,
          z: z - n * half * t,
          r: D * 0.42,
          top: S * 0.9,
        })),
      ],
    };
  },
};

export default rooted(bench);
