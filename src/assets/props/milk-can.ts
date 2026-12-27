import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { turned } from "../houses/slab";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { bouquet } from "./greens";
import { hue, metres, pick } from "./dials";
import { along, paintOf, timber } from "./parts";
import { rooted } from "./rooted";
import { turn } from "./turn";

type Churn = {
  R: number;
  H: number;
  paint: string;
  band: string;
  open: boolean;
  seed: number;
  detail: Detail;
};
/** 一只奶桶：直身子、圆肩膀、细脖子，盖一顶蘑菇一样的盖，两边各一只耳朵 */
const churn = (into: Solid, o: Churn) => {
  const { R, H, detail } = o,
    plain = detail === 2,
    c = ink(o.paint),
    light = blend(c, ink("#fffaf2"), 0.45),
    deep = blend(c, ink("#4c4a62"), 0.32),
    b = ink(o.band),
    shade = (own: T.Color, n: T.Vector3) =>
      blend(
        blend(own, blend(own, ink("#fffaf2"), 0.45), smooth(0.1, 1, n.y * 0.7 + n.x * 0.45) * 0.8),
        blend(own, ink("#4c4a62"), 0.32),
        smooth(0.1, -0.9, n.y * 0.6 + n.x * 0.5) * 0.55,
      ),
    neck = H * 0.76;
  turn(
    {
      steps: [
        { r: R * 0.97, y: -0.01 },
        { r: R * 1.03, y: 0.004 },
        { r: R * 1.03, y: H * 0.05 },
        { r: R * 0.98, y: H * 0.06, edge: 0 },
        ...(plain
          ? []
          : [
              { r: R, y: H * 0.3, edge: 0, tag: "band" },
              { r: R, y: H * 0.42, edge: 0 },
            ]),
        { r: R, y: H * 0.55, edge: 0 },
        { r: R * 0.92, y: H * 0.64, edge: 0 },
        { r: R * 0.58, y: neck, edge: 0 },
        { r: R * 0.55, y: H * 0.86, edge: 0 },
        ...(o.open
          ? [
              { r: R * 0.66, y: H * 0.93, edge: 0.003 },
              { r: R * 0.6, y: H * 0.94, edge: 0.002, tag: "in" },
              { r: R * 0.5, y: H * 0.84, edge: 0, rib: 0, tag: "in" },
              { r: 0, y: H * 0.84 },
            ]
          : [
              { r: R * 0.72, y: H * 0.87 },
              { r: R * 0.74, y: H * 0.91, edge: 0 },
              { r: R * 0.56, y: H * 0.96, edge: 0 },
              { r: R * 0.24, y: H * 0.985, edge: 0, rib: 0 },
              { r: 0, y: H * 0.99 },
            ]),
      ],
      sides: plain ? 8 : 14,
      rib: 0,
      thrown: true,
      wobble: 0.006,
      face: (n, _p, luck, tag) =>
        tag === "in"
          ? blend(deep, ink("#4b4450"), 0.4)
          : shade(tag === "band" ? b : c, n).multiplyScalar(0.98 + luck * 0.04),
      edge: (_n, _p, _l, tag) => (tag === "band" ? blend(b, ink("#fff8ea"), 0.45) : light),
      open: (p) => 0.65 + 0.35 * smooth(0, 0.08, p.y),
      stuff: "plaster",
      round: 0.92,
      seed: o.seed,
      detail,
    },
    into,
  );
  const rail = paintOf(o.paint);
  if (!plain)
    for (const s of [1, -1])
      limb(
        {
          path: [
            vec(s * R * 0.72, H * 0.74, 0),
            vec(s * R * 1.12, H * 0.78, 0),
            vec(s * R * 1.1, H * 0.62, 0),
            vec(s * R * 0.94, H * 0.6, 0),
          ],
          radius: () => R * 0.075,
          around: detail ? 4 : 6,
          rows: detail ? 5 : 9,
          colours: rail,
          stuff: "plaster",
        },
        into,
      );
  if (!o.open && !plain)
    /* 盖子上的提环 */
    limb(
      {
        path: [
          vec(-R * 0.2, H * 0.97, 0),
          vec(-R * 0.14, H * 1.05, 0),
          vec(R * 0.14, H * 1.05, 0),
          vec(R * 0.2, H * 0.97, 0),
        ],
        radius: () => R * 0.05,
        around: 5,
        rows: 6,
        colours: rail,
        stuff: "plaster",
      },
      into,
    );
};
/** 一瓶牛奶：奶白的身子，红盖或蓝盖 */
export const milk = (into: Solid, m: T.Matrix4, tall: number, cap: string, detail: Detail) => {
  const H = tall,
    R = tall * 0.21,
    e = 0.0004,
    white = ink("#fdf6e8"),
    dim = ink("#d8cfd0"),
    line: [number, number, number][] = [
      [R * 0.9, 0, 0],
      [R, H * 0.05, 0],
      [R, H * 0.52, 0],
      [R * 0.62, H * 0.7, 0],
      [R * 0.5, H * 0.86, 0],
      [R * 0.58, H * 0.86 + e, 1],
      [R * 0.6, H * 0.97, 1],
      [0, H, 1],
    ];
  turned(
    into,
    line.map(([r, y]) => [r, y]),
    [10, 7, 5][detail],
    {
      stuff: "plaster",
      m,
      ink: (t, n) =>
        line[Math.round(t * (line.length - 1))][2]
          ? blend(ink(cap), ink("#fff3e2"), smooth(0.3, 1, n.y) * 0.4)
          : blend(white, dim, smooth(0.1, -0.9, n.x * 0.7 + n.z * 0.3 + n.y * 0.4)),
    },
  );
};
/** 一格一格的小奶箱，插着几瓶奶 */
const caddy = (l: Lump, m: T.Matrix4, cap: string, wood: string, seed: number, detail: Detail) => {
  const one = new Solid(),
    c = paintOf(wood),
    [W, D, H] = [0.1, 0.068, 0.075];
  let n = seed * 9;
  const bar = (
    w: number,
    d: number,
    a: [number, number, number],
    b: [number, number, number],
    f: [number, number, number],
  ) =>
    timber(
      { size: [w, vec(...a).distanceTo(vec(...b)), d], seed: ++n, bevel: 0.003, colours: c, detail },
      along(a, b, f),
      one,
    );
  for (const s of [1, -1]) {
    for (const y of [0.02, 0.058]) {
      bar(0.026, 0.01, [-W, y, s * D], [W, y, s * D], [0, 0, s]);
      bar(0.026, 0.01, [s * W, y, -D], [s * W, y, D], [s, 0, 0]);
    }
    /* 两头的立板，中间穿一根提手 */
    bar(0.04, 0.012, [s * W, 0.05, 0], [s * W, H * 2.5, 0], [s, 0, 0]);
  }
  bar(0.018, 0.018, [-W - 0.012, H * 2.32, 0], [W + 0.012, H * 2.32, 0], [0, 0, 1]);
  bar(D * 2 - 0.01, 0.01, [-W, 0.006, 0], [W, 0.006, 0], [0, 1, 0]);
  for (const x of [-0.062, 0, 0.062])
    for (const z of [-0.032, 0.032])
      if (!(seed % 3 === 0 && x > 0 && z > 0))
        milk(one, place([x, 0.012, z]), 0.135, cap, detail === 0 ? 1 : detail);
  l.solid.add(one, m);
};

/** 牛奶桶：一两只大奶桶，旁边搁一箱瓶装的 */
const milkCan: Asset = {
  id: "milk-can",
  name: "牛奶桶",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 15,
  sways: true,
  habit: { give: 0.5, hz: 5, hush: 0.22, rustle: 0.4, stiff: true },
  staging: { as: ["near", "pair"], mood: ["farm", "village", "town"], wide: 0.25, most: 2 },
  knobs: [
    metres("tall", "奶桶多高", [0.22, 0.7], 0.4, [0.34, 0.5]),
    metres("fat", "奶桶多粗", [0.07, 0.2], 0.115, [0.1, 0.135]),
    pick("set", "几只", { one: "一只", two: "一大一小", three: "三只" }),
    pick("with", "旁边有", { bottles: "一箱瓶装奶", none: "什么都没有", glass: "两瓶奶" }, [
      "bottles",
      "none",
      "glass",
    ]),
    pick("top", "大的那只", { lid: "盖着盖", flowers: "插着花" }, ["lid", "lid", "flowers"]),
    hue(
      "paint",
      "桶身",
      ["#b3b3af", "#f1e7d3", "#8fae9b", "#93aec2", "#b3b3af", "#d8a08c", "#ecd49a"],
      "can",
    ),
    hue(
      "band",
      "桶上那道边",
      ["#8aa6bf", "#7f9fbd", "#f3e6c8", "#fdf3e0", "#d0705f", "#fbeedb", "#b9805f"],
      "can",
    ),
    hue("cap", "瓶盖", ["#d0705f", "#7f9fbd", "#8aa87f"]),
    hue("wood", "奶箱", ["#c2926a", "#9fb596", "#e4b563", "#d08a74"]),
    when("top", ["flowers"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"])),
  ],
  pieces: (v) =>
    looks("milk-can", v, (l, i, detail) => {
      const R = num(v, "fat"),
        H = num(v, "tall"),
        set = str(v, "set"),
        open = str(v, "top") === "flowers",
        side = i % 2 ? 1 : -1,
        o = { paint: str(v, "paint"), band: str(v, "band"), detail },
        put = (x: number, z: number, k: number, seed: number, gape = false, swap = false, tip = 0) => {
          const one = new Solid();
          churn(one, {
            ...o,
            ...(swap ? { paint: o.band, band: o.paint } : {}),
            R: R * k,
            H: H * k,
            open: gape,
            seed,
          });
          l.solid.add(one, place([x, 0, z], seed * 0.7, 1, 0, tip));
        };
      put(0, 0, 1, i + 1, open);
      if (set !== "one") put(side * R * 1.75, R * 0.75, 0.72, i + 3, false, i % 4 > 1);
      if (set === "three") put(-side * R * 1.5, R * 0.95, 0.52, i + 5);
      if (open)
        bouquet(
          {
            at: vec(0, H * 0.92, 0),
            size: [R * 1.15, R * 1.0, R * 1.15],
            leaf: R * 0.72,
            count: detail === 2 ? 10 : 16,
            blooms: 7,
            bloom: str(v, "bloom"),
            seed: i * 3 + 1,
            detail,
          },
          l,
        );
      const kind = str(v, "with"),
        gx = set === "three" ? 0 : -side * (R * 1.1 + 0.09);
      if (kind === "bottles")
        caddy(
          l,
          place([gx, 0.0, set === "three" ? R * 2.5 : R * 0.75], -side * 0.3),
          str(v, "cap"),
          str(v, "wood"),
          i + 1,
          detail,
        );
      else if (kind === "glass")
        for (const [x, z, k] of [
          [0, 0, 1],
          [0.062, 0.03, 0.92],
        ])
          milk(
            l.solid,
            place([gx * 0.92 - side * x, -0.004, (set === "three" ? R * 2.1 : R * 0.8) + z]),
            0.185 * k,
            str(v, "cap"),
            detail,
          );
    }),
  lay(site, v) {
    const r = dice(site.seed * 53 + 7),
      R = num(v, "fat"),
      H = num(v, "tall"),
      set = str(v, "set"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      feet: Foot[] = [],
      blocks: Block[] = [],
      spot = (x: number, z: number, k: number) => {
        feet.push({ x, z, rx: R * k, rz: R * k, bare: 0.075, dark: 0.5 });
        blocks.push({ t: "post", x, z, r: R * k * 1.04, top: H * k });
      };
    spot(0, 0, 1);
    if (set !== "one") spot(side * R * 1.75, R * 0.75, 0.72);
    if (set === "three") spot(-side * R * 1.5, R * 0.95, 0.52);
    if (str(v, "with") === "bottles") {
      const x = set === "three" ? 0 : -side * (R * 1.1 + 0.09),
        z = set === "three" ? R * 2.5 : R * 0.75;
      feet.push({ x, z, rx: 0.1, rz: 0.075, bare: 0.06, dark: 0.45 });
      blocks.push({ t: "post", x, z, r: 0.09, top: 0.14 });
    }
    return stand(site, 0.35, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.97, 1.04) }],
      feet,
      blocks,
    });
  },
};

export default rooted(milkCan);
