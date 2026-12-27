import * as T from "three";
import { blend, dice, ink, lump, place, type V3 } from "../../engine/kit/clay";
import { STONE } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { ironInk } from "../fences/iron-fence";
import { pillow, block } from "../fences/hew";
import { stoneInk } from "../houses/wall";
import { stand } from "../scenes/common";
import { bouquet } from "./greens";
import { glassLamp, GLOWS, hoop, lampKnobs, lampOf, rod, scroll, SHADES, type Shade } from "./lanterns";
import { metalLook } from "./parts";
import { loose, rooted } from "./rooted";
import { turn } from "./turn";

const SPAN = 0.45,
  LOOKS = 2;
/** 灯挂在哪、立在哪。up 是灯坐在臂上（朝上），不然就是吊着 */
const plan = (v: Values) => {
  const H = num(v, "tall"),
    k = num(v, "size"),
    n = Math.round(num(v, "heads")),
    arm = num(v, "arm"),
    up = str(v, "way") === "up",
    w = 0.135 * k,
    h = 0.225 * k,
    /** 臂从柱子上哪里伸出去 */ y = H * 0.8,
    lampY = up ? y + 0.034 : y + 0.075 - h - 0.05 * k,
    dirs =
      n === 1 ? [0] : n === 2 ? [0, Math.PI] : Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
  /* 只有一盏的，灯就坐在柱子顶上 */
  return { H, k, n, arm, up, w, h, y, lampY: n === 1 ? H - h * 0.95 : lampY, dirs };
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 53 + 9),
    g = plan(v),
    { H, k } = g,
    iron = ironInk(str(v, "iron")),
    look = metalLook(H, 0.002, i + 2, iron),
    far = detail === 2,
    sides = [12, 9, 6][detail],
    lathe = (line: [number, number][], n = sides, round = 0.85, spin = 0) =>
      turn(
        {
          steps: line.map(([q, y]) => ({ r: q, y, edge: n < 9 && !far ? 0.002 : 0 })),
          sides: n,
          rib: n < 9 ? 0.002 : 0,
          spin,
          wobble: 0.003,
          face: look.face,
          edge: look.edge!,
          stuff: "plaster",
          round,
          seed: i + 5,
          detail,
        },
        into,
      ),
    top = g.n === 1 ? H - g.h * 1.02 : H * 0.94,
    fat = 0.021 * num(v, "thick");
  /* 石头底座 */
  into.add(
    block(
      { half: [0.115, 0.06, 0.115], knocks: [8, 4, 0][detail], depth: 0.008, weigh: pillow, seed: i * 3 + 2 },
      stoneInk(str(v, "stone")),
      { bevel: 0, foot: 0.3 },
    ),
    place([0, 0.0, 0], r.of(-0.04, 0.04)),
  );
  /* 柱脚：八角的一截，再收成细柱；腰上一道箍 */
  lathe(
    [
      [fat * 3.6, 0.05],
      [fat * 3.6, 0.1],
      [fat * 2.7, 0.125],
      [fat * 2.4, 0.26],
      [fat * 2.9, 0.275],
      [fat * 2.9, 0.3],
      [fat * 1.3, 0.335],
    ],
    8,
    0.15,
    Math.PI / 8,
  );
  lathe([
    [fat * 1.25, 0.32],
    [fat, H * 0.46],
    [fat * 1.75, H * 0.475],
    [fat * 1.75, H * 0.495],
    [fat, H * 0.51],
    [fat * 0.86, top * 0.97],
    [fat * 1.5, top * 0.985],
    [fat * 1.5, top],
    [0.0005, top + 0.002],
  ]);
  const lampAt = (m: T.Matrix4, seed: number) =>
    into.add(
      glassLamp({ ...v, metal: v.iron }, { w: g.w, h: g.h, seed, detail, kind: str(v, "shade") as Shade }),
      m,
    );
  if (g.n === 1) {
    /* 灯坐在柱顶的一只小托盘上，两边各一道卷花撑着 */
    lampAt(place([0, H - g.h, 0], 0.4), i + 3);
    if (!far)
      for (const s of [1, -1] as const)
        rod(
          [
            [s * fat, top - 0.13, 0],
            [s * g.w * 0.42, top - 0.115, 0],
            [s * g.w * 0.56, top - 0.03, 0],
            [s * g.w * 0.4, top + 0.004, 0],
          ],
          0.0075,
          iron,
          { detail, seed: 6, rows: 12 },
          into,
        );
  } else {
    /* 顶上一颗长钉 */
    lathe([
      [fat * 0.9, top],
      [fat * 1.8, top + 0.022],
      [fat * 1.5, top + 0.045],
      [fat * 0.6, top + 0.06],
      [fat * 0.8, top + 0.075],
      [0.0005, top + 0.06 + H * 0.05],
    ]);
    for (const [e, a] of g.dirs.entries()) {
      const m = place([0, 0, 0], -a),
        A = g.arm,
        arm = lump();
      if (g.up) {
        /* 往外一弯，再朝上托着灯 */
        rod(
          [
            [fat * 0.6, g.y - 0.12, 0],
            [A * 0.45, g.y - 0.14, 0],
            [A * 0.92, g.y - 0.07, 0],
            [A, g.y + 0.03, 0],
          ],
          0.0115,
          iron,
          { detail, seed: 7, rows: 14 },
          arm.solid,
        );
        /* 臂头上一只小托盘，灯坐在上面 */
        const plate = lump();
        turn(
          {
            steps: [
              { r: 0.012, y: g.y + 0.012 },
              { r: g.w * 0.34, y: g.y + 0.024 },
              { r: g.w * 0.36, y: g.y + 0.036 },
              { r: 0.0005, y: g.y + 0.037 },
            ],
            sides,
            rib: 0,
            wobble: 0,
            face: look.face,
            edge: look.edge!,
            stuff: "plaster",
            round: 0.7,
            seed: 5,
            detail: 2,
          },
          plate.solid,
        );
        arm.solid.add(plate.solid, place([A, 0, 0]));
        if (!far)
          rod(
            scroll(A * 0.2, g.y - 0.05, 0.055, 1, -Math.PI / 2, 1.1),
            0.008,
            iron,
            { detail, seed: 8, rows: 16, tip: 0.7 },
            arm.solid,
          );
      } else {
        /* 往上拱过去，灯吊在弯头底下 */
        rod(
          [
            [fat * 0.6, g.y - 0.05, 0],
            [A * 0.24, g.y + 0.05, 0],
            [A * 0.62, g.y + 0.1, 0],
            [A * 0.94, g.y + 0.085, 0],
            [A * 1.12, g.y + 0.115, 0],
            [A * 1.08, g.y + 0.15, 0],
          ],
          0.0115,
          iron,
          { detail, seed: 7, rows: 18, tip: 0.75 },
          arm.solid,
        );
        if (!far) {
          rod(
            scroll(fat, g.y - 0.055, 0.052, 1, Math.PI, 1.15),
            0.008,
            iron,
            { detail, seed: 8, rows: 16, tip: 0.7 },
            arm.solid,
          );
          rod(
            [
              [fat * 0.8, g.y - 0.15, 0],
              [A * 0.3, g.y - 0.11, 0],
              [A * 0.56, g.y + 0.0, 0],
              [A * 0.62, g.y + 0.095, 0],
            ],
            0.0075,
            iron,
            { detail, seed: 9, rows: 12 },
            arm.solid,
          );
        }
        arm.solid.add(
          hoop(0.017 * k, 0.0052 * k, iron, 2, detail),
          place([A, g.y + 0.075 - 0.01 * k, 0], Math.PI / 2),
        );
        arm.solid.add(hoop(0.015 * k, 0.005 * k, iron, 2, detail), place([A, g.y + 0.075 - 0.036 * k, 0]));
      }
      into.add(arm.solid, m);
      lampAt(m.clone().multiply(place([A, g.lampY, 0], 0.3 + e)), i * 3 + e);
    }
  }
  /* 半腰挂的：花篮，或者一面小旗 */
  const hang = str(v, "hang");
  if (hang === "basket")
    for (const s of [1, -1]) {
      const m = place([0, 0, 0], Math.PI / 2),
        y = H * 0.56,
        A = 0.16,
        one = lump(),
        R = 0.062;
      rod(
        [
          [fat * 0.7, y - 0.03, 0],
          [A * 0.5, y + 0.04, 0],
          [A, y + 0.012, 0],
        ].map(([x, h, z]): V3 => [s * x, h, z]),
        0.0075,
        iron,
        { detail, seed: 5, rows: 10 },
        one.solid,
      );
      const weave = lump();
      turn(
        {
          steps: [
            [R * 0.4, -R * 1.5],
            [R * 0.86, -R * 1.05],
            [R, -R * 0.5],
            [R * 1.06, -R * 0.42],
            [R * 0.7, -R * 0.42],
          ].map(([q, h]) => ({ r: q, y: h, edge: 0 })),
          sides: far ? 6 : 10,
          rib: 0,
          wobble: 0.02,
          face: (_n, _p, luck) => blend(ink("#a97c58"), ink("#d3ad7e"), luck * 0.6),
          edge: () => ink("#e0c090"),
          stuff: "wood",
          round: 0.7,
          seed: 5,
          detail,
        },
        weave.solid,
      );
      bouquet(
        {
          at: new T.Vector3(0, -R * 0.12, 0),
          size: [R * 1.5, R * 0.95, R * 1.5],
          leaf: R * 1.05,
          count: far ? 7 : 13,
          blooms: far ? 3 : 6,
          bloom: str(v, "bloom"),
          seed: i * 5 + s + 2,
          detail,
        },
        weave,
      );
      const at = place([s * A, y - 0.045, 0]);
      one.solid.add(weave.solid, at);
      one.leafy.add(weave.leafy, at);
      into.add(one.solid, m);
      l.leafy.add(one.leafy, m);
    }
  if (hang === "banner") {
    /* 一面燕尾小旗，挂在一根横铁上 */
    const y = H * 0.66,
      w = 0.15,
      h = 0.27,
      c = ink(str(v, "bloom")),
      pale = blend(c, ink("#fff3de"), 0.32);
    rod(
      [
        [0, y, fat * 0.4],
        [0, y + 0.004, 0.115],
        [0, y, w + 0.05],
      ],
      0.0072,
      iron,
      { detail, seed: 5, rows: 6 },
      into,
    );
    const cols = far ? 2 : 4,
      rows = far ? 2 : 5;
    for (const s of [1, -1]) {
      const grid = Array.from({ length: cols + 1 }, (_, a) =>
        Array.from({ length: rows + 1 }, (_, b) => {
          const u = a / cols,
            t = b / rows,
            notch = t === 1 ? (1 - Math.abs(2 * u - 1)) * 0.075 : 0,
            belly = Math.sin(t * 3 + u * 2.4 + i) * 0.012 * t;
          return into.put(
            {
              p: [belly + s * 0.0014, y - 0.006 - h * t + notch, 0.03 + w * u],
              n: [s, 0.1, 0],
              ink: Math.abs(2 * u - 1) > 0.74 || (t > 0.86 && t < 1) ? pale : c,
              skin: [u, t],
            },
            "plaster",
            6,
          );
        }),
      );
      for (let a = 0; a < cols; a++)
        for (let b = 0; b < rows; b++) {
          const q = [grid[a][b], grid[a][b + 1], grid[a + 1][b + 1], grid[a + 1][b]];
          if (s > 0) q.reverse();
          into.quad(q[0], q[1], q[2], q[3]);
        }
    }
  }
  return l;
};

/** 铁艺路灯：石头底座、细铁柱，两条弯臂各挑一盏灯。也有一盏的、三盏的 */
export const ironLamp: Asset = {
  id: "iron-lamp",
  name: "铁艺路灯",
  group: "lamp",
  place: "point",
  span: SPAN,
  rock: {},
  sways: true,
  habit: { give: 0.18, hz: 2.8, hush: 0.09, rustle: 0.4 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.9,
      max: 2.8,
      step: 0.05,
      at: 1.7,
      u: "米",
      d: 2,
      roam: [1.4, 2.05],
    },
    { t: "num", key: "heads", name: "几盏", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [0.7, 3.6] },
    {
      t: "sel",
      key: "way",
      name: "灯臂",
      at: "down",
      options: [
        ["down", "弯过来吊着"],
        ["up", "往上托着"],
      ],
      roam: ["down", "down", "up"],
    },
    {
      t: "sel",
      key: "shade",
      name: "灯罩",
      at: "box",
      options: SHADES.filter(([k]) => k !== "paper"),
      roam: ["globe", "box", "six", "globe", "bell"],
    },
    {
      t: "num",
      key: "size",
      name: "灯多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.9, 1.2],
    },
    {
      t: "num",
      key: "arm",
      name: "钩伸多远",
      min: 0.16,
      max: 0.6,
      step: 0.01,
      at: 0.28,
      u: "米",
      d: 2,
      roam: [0.24, 0.35],
    },
    {
      t: "num",
      key: "thick",
      name: "杆多粗",
      min: 0.7,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "sel",
      key: "hang",
      name: "杆上挂着",
      at: "none",
      options: [
        ["none", "没有"],
        ["basket", "两只花篮"],
        ["banner", "一面小旗"],
      ],
      roam: ["banner", "none", "none", "basket"],
    },
    ...lampKnobs(0.9, 1.6, GLOWS),
    {
      t: "col",
      key: "iron",
      name: "铁杆",
      at: "#55665f",
      roam: ["#5e6169", "#8a5f55", "#55665f", "#e2dbcc", "#60788a", "#55665f"],
    },
    when("hang", ["basket", "banner"], {
      t: "col",
      key: "bloom",
      name: "花和旗子",
      at: "#e39184",
      roam: ["#e39184", "#f0c878", "#b9a3d8", "#f3e8d6", "#8fb3c4"],
    }),
    { t: "col", key: "stone", name: "石头", at: STONE.base, roam: [STONE.base, "#a9aeb0", "#c9b797"] },
  ],
  staging: { as: ["lamp", "pair", "mid"], mood: ["town", "garden", "festival"], wide: 0.3, most: 4 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `iron-lamp|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const g = plan(v),
      r = dice(site.seed * 31 + 7),
      mid = g.lampY + g.h * 0.4;
    return stand(site, SPAN, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.008, 0.008), r.of(-0.008, 0.008)),
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: [{ x: 0, z: 0, rx: 0.12, rz: 0.12, bare: 0.08, dark: 0.5 }],
      blocks: [
        { t: "post", x: 0, z: 0, r: 0.12, top: 0.1 },
        { t: "post", x: 0, z: 0, r: 0.055, top: g.H },
      ],
      lamps: (g.n === 1 ? [[0, 0]] : g.dirs.map((a) => [Math.cos(a) * g.arm, Math.sin(a) * g.arm])).map(
        ([x, z]) => lampOf(v, x, mid, z, 1, g.w * 0.95),
      ),
    });
  },
};

export default rooted(ironLamp, { at: 1.2, tall: 1.1, bare: 0.1, around: loose(0.13, SPAN) });
