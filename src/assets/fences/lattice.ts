import * as T from "three";
import { lump, place, Solid, type V3 } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { bouquet } from "../props/greens";
import { climbOf, paintKnob, paintOf, tones, woodPair } from "./dress";
import { BARE } from "./edging";
import { board, nick } from "./hew";
import { pillarsAt, postsAlong, spanOf, underBay } from "./posts";
import { luckOf, within } from "./run";
import { creep, type Face } from "./vine";
import { vineKnobs, vineLook, vinePiece } from "./wall-kit";
import { turned } from "./wood";

/* 木格屏：方木柱子中间一扇扇木格子，花爬在上面。比栅栏高，用来隔开一块地方 */

const TALL = 0.95,
  /** 一扇按这么宽做 */ WIDE = 0.72,
  LOW = 0.12,
  T0 = 0.011;
const wood = (v: Values) => paintOf(v) ?? tones(str(v, "wood"), str(v, "light"));
/** 一根细方木，从 a 到 b */
const lath = (
  into: Solid,
  a: [number, number],
  b: [number, number],
  w: number,
  d: number,
  z: number,
  c: WoodInk,
  seed: number,
  detail: Detail,
) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  into.add(
    board({ half: [w, long / 2, d], knocks: 0, depth: 0, weigh: nick, seed }, c, {
      bevel: detail === 0 && w > 0.012 ? 0.004 : 0,
      foot: 0,
    }),
    place(
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z],
      0,
      1,
      0,
      Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2,
    ),
  );
};
/** 一扇格子：四边的框，中间斜格、方格、竖条，或者当中开一扇圆窗 */
const panel = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    c = wood(v),
    kind = str(v, "grid"),
    top = str(v, "top"),
    cell = num(v, "cell") * (detail === 2 ? 1.7 : 1),
    hw = WIDE / 2,
    y0 = LOW,
    y1 = TALL,
    rise = 0.13,
    /** 上沿在这里多高 */
    lid = (x: number) =>
      top === "arch"
        ? y1 - rise + rise * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2))
        : top === "dip"
          ? y1 - rise * (1 - (x / hw) ** 2)
          : y1,
    into = l.solid;
  let n = i * 50;
  const one = (a: [number, number], b: [number, number], w: number, d: number, z: number) =>
    lath(into, a, b, w, d, z, c, ++n, detail);
  if (kind === "cross") {
    /* 斜格：两层，一层往左一层往右，各剪到框里 */
    for (const way of [1, -1])
      for (let k = -30; k < 30; k++) {
        const pts: [number, number][] = [],
          b0 = k * cell * Math.SQRT2 + (way > 0 ? 0 : cell * 0.0);
        /* 线：y - y0 = way * x + b0，沿 x 走一遍，留在框里的那一截 */
        const m = 48;
        for (let e = 0; e <= m; e++) {
          const x = -hw + (WIDE * e) / m,
            y = y0 + way * x + b0;
          if (y >= y0 && y <= lid(x)) pts.push([x, y]);
        }
        if (pts.length < 3) continue;
        one(pts[0], pts[pts.length - 1], T0, 0.0055, way * 0.0056);
      }
  } else if (kind === "square") {
    const nx = Math.max(2, Math.round(WIDE / cell)),
      ny = Math.max(3, Math.round((y1 - y0) / cell));
    for (let k = 1; k < nx; k++) {
      const x = -hw + (WIDE * k) / nx;
      one([x, y0], [x, lid(x)], T0, 0.0055, 0.0056);
    }
    for (let k = 1; k < ny; k++) {
      const y = y0 + ((y1 - y0) * k) / ny;
      let e = hw;
      while (e > 0.05 && lid(e) < y) e -= 0.02;
      if (top !== "dip" || y < y1 - rise) one([-e, y], [e, y], T0, 0.0055, -0.0056);
    }
  } else {
    /* 竖条：上头密密一排，中间横过两道 */
    const nx = Math.max(3, Math.round(WIDE / (cell * 0.72)));
    for (let k = 1; k < nx; k++) {
      const x = -hw + (WIDE * k) / nx;
      one([x, y0], [x, lid(x)], T0 * 1.3, 0.007, 0);
    }
    for (const f of [0.34, 0.68]) one([-hw, y0 + (y1 - y0) * f], [hw, y0 + (y1 - y0) * f], 0.02, 0.013, 0);
  }
  /* 框：两边、底下、顶上。顶是弯的就分几截 */
  for (const s of [-1, 1])
    one([s * (hw - 0.012), y0 - 0.02], [s * (hw - 0.012), lid(s * hw)], 0.017, 0.016, 0);
  one([-hw, y0], [hw, y0], 0.02, 0.018, 0);
  const m = top === "flat" ? 1 : [10, 6, 4][detail];
  for (let k = 0; k < m; k++) {
    const [a, b] = [-hw + (WIDE * k) / m, -hw + (WIDE * (k + 1)) / m];
    one([a, lid(a)], [b, lid(b)], 0.021, 0.021, 0);
  }
  return l;
};
const post = (v: Values, detail: Detail) => {
  const l = lump(),
    c = wood(v),
    H = TALL * 1.07,
    w = 0.03;
  board(
    { half: [w, (H + 0.1) / 2, w], knocks: detail ? 0 : 3, depth: 0.006, weigh: nick, seed: 5 },
    c,
    { bevel: detail === 2 ? 0 : 0.0045, foot: 0.3 },
    l.solid,
  );
  const all = new Solid();
  all.add(l.solid, place([0, H / 2 - 0.05, 0]));
  all.add(
    board({ half: [w * 1.42, 0.012, w * 1.42], knocks: 0, depth: 0, seed: 6 }, c, {
      bevel: detail === 2 ? 0 : 0.004,
      foot: 0,
    }),
    place([0, H + 0.01, 0]),
  );
  turned(
    {
      profile:
        str(v, "knob") === "ball"
          ? [
              [0.014, 0],
              [0.014, 0.01],
              [0.029, 0.02],
              [0.037, 0.04],
              [0.03, 0.062],
              [0, 0.076],
            ]
          : [
              [w * 1.3, 0],
              [0.006, 0.032],
              [0, 0.033],
            ],
      around: str(v, "knob") === "ball" ? [11, 8, 5][detail] : 4,
      stuff: "wood",
      base: c.base,
      light: c.light,
      m: place([0, H + 0.021, 0], str(v, "knob") === "ball" ? 0 : Math.PI / 4),
    },
    all,
  );
  return { ...lump(), solid: all };
};
/** 屏脚下的木花槽，里头一溜花 */
const trough = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    c = wood(v),
    hw = WIDE / 2 - 0.05,
    d = 0.075,
    h = 0.07,
    slab = (half: V3, at: V3, seed: number) =>
      l.solid.add(
        board(
          { half: [half[1], half[0], half[2]], knocks: detail ? 0 : 2, depth: 0.005, weigh: nick, seed },
          c,
          { bevel: detail === 2 ? 0 : 0.0045, foot: 0 },
        ),
        place(at, 0, 1, 0, Math.PI / 2),
      );
  for (const s of [-1, 1]) slab([hw, h, 0.009], [0, h, s * d], i * 5 + s + 3);
  for (const s of [-1, 1])
    l.solid.add(
      board({ half: [d, h, 0.009], knocks: 0, depth: 0, seed: 8 }, c, {
        bevel: detail === 2 ? 0 : 0.004,
        foot: 0,
      }),
      place([s * hw, h, 0], Math.PI / 2),
    );
  for (const [k, x] of [-0.68, 0, 0.68].entries())
    bouquet(
      {
        at: new T.Vector3(x * hw, h * 2 + 0.025, 0),
        size: [0.13, 0.07, 0.085],
        leaf: 0.085,
        count: detail === 2 ? 6 : 11,
        blooms: detail === 2 ? 2 : 4,
        bloom: str(v, "petal"),
        seed: i * 9 + k + 2,
        detail: detail === 0 ? 1 : detail,
      },
      l,
    );
  return l;
};

export const lattice: Asset = {
  id: "lattice-screen",
  name: "木格屏",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.5,
      max: 1.6,
      step: 0.02,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.78, 1.16],
    },
    {
      t: "num",
      key: "gap",
      name: "立柱隔多远",
      min: 0.45,
      max: 1.2,
      step: 0.05,
      at: 0.8,
      u: "米",
      d: 2,
      roam: [0.65, 0.92],
    },
    {
      t: "sel",
      key: "grid",
      name: "格子",
      at: "cross",
      options: [
        ["cross", "斜格"],
        ["square", "方格"],
        ["bars", "竖条"],
      ],
      roam: ["cross", "square", "bars", "cross"],
    },
    {
      t: "num",
      key: "cell",
      name: "窗格多大",
      min: 0.06,
      max: 0.2,
      step: 0.005,
      at: 0.105,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.085, 0.135],
    },
    {
      t: "sel",
      key: "top",
      name: "上沿",
      at: "flat",
      options: [
        ["flat", "平"],
        ["arch", "拱起来"],
        ["dip", "往下弯"],
      ],
      roam: ["arch", "flat", "dip", "arch"],
    },
    {
      t: "sel",
      key: "knob",
      name: "柱头",
      at: "cap",
      options: [
        ["cap", "小尖帽"],
        ["ball", "圆球"],
      ],
      roam: ["cap", "ball"],
    },
    {
      t: "sel",
      key: "foot",
      name: "脚下",
      at: "none",
      options: [
        ["none", "空着"],
        ["trough", "一溜花槽"],
      ],
      roam: ["none", "trough", "none"],
    },
    paintKnob(["none", "none", "white", "white", "green", "blue"]),
    ...vineKnobs(0.45, 0.5, {
      climbs: [0.05, 0.85],
      blooms: [0.2, 0.95],
      kinds: ["five", "rose", "rose", "bell", "star"],
    }),
    ...woodPair("light", "朝上的面"),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence", "near"], mood: ["garden", "village", "festival"], wide: 0.14 },
  pieces: (v) => {
    const tag = ["wood", "light", "paint"].map((k) => v[k]).join("|");
    return [
      { key: `lattice|post|${str(v, "knob")}|${tag}`, make: (d) => post(v, d) },
      {
        key: `lattice|panel|${["grid", "cell", "top"].map((k) => v[k]).join("|")}|${tag}`,
        make: (d) => panel(v, 0, d),
      },
      ...[0, 1].map((i) => ({
        key: `lattice|trough|${i}|${str(v, "petal")}|${tag}`,
        make: (d: Detail) => trough(v, i, d),
      })),
    ];
  },
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      tall = num(v, "tall") * s,
      gap = num(v, "gap") * s,
      { run, stands, bays } = postsAlong(site, world, {
        gap,
        off: 0.03,
        least: gap * 0.95,
        apart: gap * 0.5,
        short: gap * 1.2,
        tight: 0.3 * s,
      }),
      up = pillarsAt({ stands, bays }, gap * 0.6),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      own: NonNullable<ReturnType<Asset["lay"]>["own"]> = [],
      climb = climbOf(v),
      look = vineLook(v, 0.092 * within(s, 0.85, 1.3)),
      k = tall / TALL;
    stands.forEach((p, i) => {
      if (!up[i]) return;
      const r = luckOf(site.seed + 5, i);
      puts.push({
        piece: 0,
        m: place([p.x, 0, p.z], p.yaw, [s, k + p.lift / TALL, s]),
        tint: r.of(0.95, 1.05),
      });
      feet.push({ x: p.x, z: p.z, rx: 0.036 * s, rz: 0.036 * s, yaw: p.yaw, ...BARE, dark: 0.5 });
      blocks.push({ t: "post", x: p.x, z: p.z, r: 0.04 * s, top: tall });
    });
    for (const [nth, { a, b }] of bays.entries()) {
      const q = spanOf(world, stands[a], stands[b]),
        r = luckOf(site.seed + 31, nth),
        w = 0.026 * s,
        wide = q.flat - (up[a] ? w : 0) - (up[b] ? w : 0),
        m = q.at(((up[a] ? w : 0) + wide / 2) / q.flat),
        rise = Math.atan2(q.yb - q.ya, q.flat);
      puts.push({
        piece: 1,
        m: place([m.x, m.level - m.ground, m.z], q.yaw, [wide / WIDE, k, s], 0, rise * 0.4),
        tint: r.of(0.95, 1.05),
      });
      const side = 1;
      if (str(v, "foot") === "trough")
        puts.push({
          piece: 2 + (nth % 2),
          m: place(
            [m.x - q.tz * 0.1 * s * side, m.level - m.ground, m.z + q.tx * 0.1 * s * side],
            q.yaw,
            [wide / WIDE, s, s],
            0,
            rise,
          ),
          tint: r.of(0.96, 1.05),
        });
      /* 藤：从脚下爬上来，前后两面都有。只属于这一档 */
      const many = Math.round(climb * 4.4 * (0.75 + r() * 0.5));
      for (let e = 0; e < many; e++) {
        const d = luckOf(site.seed + 61, nth, e),
          face = e % 3 === 2 ? -1 : 1,
          high = tall * d.of(0.55, 1) * within(0.55 + climb * 0.6, 0.5, 1),
          grid: Face = (u, y) => {
            if (u < 0.03 || u > q.flat - 0.03 || y < -0.02 || y > tall * 0.98) return undefined;
            const p = q.at(u / q.flat);
            return {
              p: new T.Vector3(p.x - q.tz * face * 0.018 * s, p.level + y, p.z + q.tx * face * 0.018 * s),
              n: new T.Vector3(-q.tz * face, 0.12, q.tx * face).normalize(),
            };
          },
          grips = creep(grid, {
            u: q.flat * d.of(0.14, 0.86),
            v: 0,
            heading: Math.PI / 2 + d.of(-0.5, 0.5),
            length: high,
            wander: 0.62,
            seed: Math.floor(d() * 1e6),
          });
        if (grips.length < 5) continue;
        const root = new T.Vector3(grips[0].p.x, world.height(grips[0].p.x, grips[0].p.z), grips[0].p.z);
        own.push(
          vinePiece(
            "lattice",
            grips,
            root,
            {
              seed: Math.floor(d() * 1e6),
              dense: 0.95 + climb * 0.35,
              shoots: 2.4 + climb * 1.6,
              sprig: 0.15,
            },
            look,
          ),
        );
        puts.push({ piece: 3 + own.length, m: new T.Matrix4().makeTranslation(root.x, 0, root.z) });
      }
      const under = underBay(q, {
        half: str(v, "foot") === "trough" ? 0.09 * s : 0.03 * s,
        top: tall * 0.95,
        dark: 0.3,
      });
      feet.push(...under.feet);
      blocks.push(...under.blocks);
    }
    return { puts, feet, blocks, own, skirt: { posts: run.nodes } };
  },
};

export default lattice;
