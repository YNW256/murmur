import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Foot,
  type Knob,
  type Piece,
  type Pool,
  type Put,
} from "../../engine/things/types";
import { turned, timber, vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { cloth as folded } from "./towel";
import { rockInkOf, rockInks } from "../stones/rock";
import { dressBank, outline } from "./banks";
import { bag, choice } from "./bridgework";
import { bamboo, trickle as pour } from "./bowl";
import { banks, cobble, cobbles, lookKnobs, lookOf, poolFeet, tuckIn } from "./shore";

/** 小木桶、小木盆：一片片木条箍起来的 */
const tub = (i: number, wood: string): Piece => ({
  key: `spring-tub|${i}|${wood}`,
  make(detail) {
    const l = lump(),
      c = woodInk(wood),
      [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
      n = [14, 10, 7][detail],
      R = i ? 0.085 : 0.066,
      H = i ? 0.055 : 0.105,
      wall = 0.011,
      hoop = ink("#c79a63");
    turned(
      l.solid,
      [
        [R * 0.9, 0],
        [R, H],
        [R - wall, H],
        [R * 0.9 - wall, 0.014],
        [0, 0.014],
      ],
      n,
      {
        stuff: "wood",
        crisp: true,
        seed: i + 3,
        ink: (t, q) => blend(t > 0.6 ? blend(base, shade, 0.4) : base, light, Math.max(0, q.y) * 0.7),
      },
    );
    if (detail < 2)
      for (const y of [H * 0.22, H * 0.74]) {
        const q = R * (0.9 + (0.1 * y) / H);
        turned(
          l.solid,
          [
            [q, y - 0.005],
            [q + 0.004, y - 0.004],
            [q + 0.004, y + 0.004],
            [q, y + 0.005],
          ],
          n,
          { stuff: "plaster", crisp: true, ink: () => hoop.clone() },
        );
      }
    if (!i)
      /* 提桶的横把手 */
      timber(l.solid, [vec(-R * 1.02, H + 0.045, 0), vec(R * 1.02, H + 0.045, 0)], {
        wide: 0.016,
        tall: 0.013,
        colours: c,
        seed: 4,
        bevel: 0.002,
      });
    if (!i)
      for (const s of [-1, 1])
        timber(l.solid, [vec(s * R * 0.97, H * 0.7, 0), vec(s * R * 0.97, H + 0.052, 0)], {
          wide: 0.018,
          tall: 0.013,
          colours: c,
          seed: 5 + s,
          bevel: 0.002,
        });
    return l;
  },
});
/** 几种泉水：奶蓝、青绿、乳白 */
const WATERS: [string, string][] = [
  ["#bfe0dc", "#84c0c4"],
  ["#bfe0dc", "#84c0c4"],
  ["#b9dfcb", "#7dbba4"],
  ["#dbe9e6", "#aecfd2"],
];
/** 温泉池：大石头围着一汪热水，水面上飘着热气；岸边搁着木桶、叠好的毛巾，竹筒里还在往里添水 */
export const hotSpring: Asset = {
  id: "hot-spring",
  name: "温泉池",
  group: "water",
  place: "point",
  span: 0.55,
  knobs: [
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 1,
      max: 1.8,
      step: 0.05,
      at: 1.25,
      u: "倍",
      d: 2,
      roam: [1, 1.55],
    },
    choice(
      "rim",
      "池边",
      [
        ["ring", "石头一圈"],
        ["stakes", "木桩"],
        ["kerb", "砌石"],
      ],
      "ring",
      ["ring", "ring", "ring", "stakes", "kerb"],
    ),
    {
      t: "num",
      key: "steam",
      name: "热气多大",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.4],
    },
    choice(
      "beside",
      "岸边搁着",
      [
        ["none", "没有"],
        ["tub", "木桶"],
        ["towel", "木桶和毛巾"],
      ],
      "towel",
      ["none", "tub", "towel", "towel"],
    ),
    choice(
      "feed",
      "竹筒添水",
      [
        ["none", "没有"],
        ["pipe", "有"],
      ],
      "pipe",
      ["none", "pipe", "pipe"],
    ),
    {
      t: "num",
      key: "rocks",
      name: "水里的石头",
      min: 0,
      max: 4,
      step: 1,
      at: 1,
      u: "块",
      d: 0,
      zone: "whole",
      roam: [0, 2.8],
    },
    {
      t: "col",
      key: "wood",
      name: "木桶的颜色",
      at: "#c79c70",
      roam: ["#c79c70", "#c79c70", "#b07f5c"],
      zone: "whole",
    },
    {
      t: "col",
      key: "towel",
      name: "毛巾",
      at: "#f2ebe0",
      roam: ["#f2ebe0", "#f2ebe0", "#e9b0a6", "#a9c7cf", "#efd08d"],
      zone: "whole",
    },
    ...rockInks(undefined, ["warm", "blue", "blue", "dark", "dark", "rose"]).map((k): Knob => ({
      ...k,
      zone: "whole",
      more: true,
    })),
    ...lookKnobs(0).map((k): Knob => {
      if (k.t === "col" && (k.key === "shallow" || k.key === "blue")) {
        const i = k.key === "blue" ? 1 : 0;
        return { ...k, at: WATERS[0][i], roam: WATERS.map((w) => w[i]), tie: "spring" };
      }
      if (k.t === "num" && k.key === "clear") return { ...k, at: 0.25 };
      if (k.t === "num" && k.key === "ripple") return { ...k, at: 0.35 };
      return k;
    }),
  ],
  rock: { mud: 0 },
  sown: banks,
  staging: { as: ["water", "hero"], mood: ["east", "winter", "valley"], wide: 0.75 },
  pieces: () => [],
  lay(site, v, world) {
    const r = dice(site.seed * 49 + 19),
      [ax, az] = site.points[0],
      s = site.r / 0.55,
      long = num(v, "long"),
      R0 = (site.r * 0.86) / Math.sqrt(long),
      half = R0 * (long - 1) * 1.1,
      [c, q] = [Math.cos(site.yaw), Math.sin(site.yaw)],
      drawn = Array.from({ length: 6 }, (_, i) => {
        const t = (i / 5) * 2 - 1,
          x = t * half,
          z = 0.06 * s * Math.sin(t * 2.4 + site.seed);
        return {
          x: ax + x * c + z * q,
          z: az - x * q + z * c,
          r: R0 * (1 + 0.1 * Math.sin(t * 2 + site.seed * 1.7)),
        };
      }),
      tuck = tuckIn(drawn, ax, az, world),
      [cx, cz] = [ax + tuck.dx, az + tuck.dz],
      beads = drawn.map((b) => ({
        x: cx + (b.x - ax) * tuck.k,
        z: cz + (b.z - az) * tuck.k,
        r: b.r * tuck.k,
      })),
      R = R0 * tuck.k,
      { own, use } = bag(),
      stone = rockInkOf(v),
      rocks = cobbles("spring", stone),
      puts: Put[] = [],
      feet: Foot[] = poolFeet(beads, 0.05, 0.012, world),
      shores = outline(beads),
      made = dressBank({
        kind: str(v, "rim"),
        shores,
        seed: site.seed,
        k: 1.15 * Math.min(1.2, Math.max(0.75, s)),
        stone,
        wood: woodInk("#a98763"),
        world,
        use,
      }),
      /** 从池子正中朝 a 走到岸上，再往外 out 米 */
      shore = (a: number, out: number) => {
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        let far = 0;
        for (const b of beads) {
          const along = (b.x - cx) * dx + (b.z - cz) * dz,
            off = (b.x - cx) * dz - (b.z - cz) * dx;
          if (Math.abs(off) < b.r) far = Math.max(far, along + Math.sqrt(b.r * b.r - off * off));
        }
        return { x: cx + dx * (far + out), z: cz + dz * (far + out) };
      },
      turn = r() * 6.283;
    puts.push(...made.puts);
    feet.push(...made.feet);
    for (let i = 0; i < num(v, "rocks"); i++) {
      const a = turn + 2.2 + i * 1.9,
        p = shore(a, -R * r.of(0.3, 0.5)),
        o = cobble(p.x, p.z, r.of(0.07, 0.105) * s, site.seed * 97 + i, 0.12);
      puts.push({ ...o.put, piece: use(rocks[o.put.piece]) });
      feet.push(o.foot);
    }
    const beside = str(v, "beside"),
      wood = str(v, "wood"),
      stand = (p: { x: number; z: number }, piece: Piece, size: number, y = 0, foot = 0.08) => {
        if ((world.edge?.(p.x, p.z) ?? 9) < 0.12) return;
        puts.push({
          piece: use(piece),
          m: place([p.x, y, p.z], r() * 6.283, size * s),
          tint: r.of(0.96, 1.04),
        });
        if (foot) feet.push({ x: p.x, z: p.z, rx: foot * s, rz: foot * s, bare: 0.04, trim: 0.5, dark: 0.4 });
      };
    /* 岸边的小东西摆在同一侧，站在一小片踩出来的土上 */
    if (beside !== "none") {
      stand(shore(turn, 0.21 * s), tub(0, wood), 1.15);
      if (beside === "towel") {
        const p = shore(turn + 0.32 / long, 0.22 * s);
        stand(p, tub(1, wood), 1.1, 0, 0.1);
        /* 毛巾叠好了，搁在木盆上 */
        puts.push({
          piece: use(folded(str(v, "towel"))),
          m: place([p.x, 0.056 * 1.1 * s, p.z], r() * 6, 1.05 * s),
        });
      }
    }
    if (str(v, "feed") === "pipe") {
      const a = turn + 3.3,
        [p, e] = [shore(a, 0.2 * s), shore(a, -0.1 * s)],
        yaw = Math.atan2(-(e.z - p.z), e.x - p.x),
        d = Math.hypot(e.x - p.x, e.z - p.z) / s;
      if ((world.edge?.(p.x, p.z) ?? 9) > 0.15)
        puts.push({
          piece: use(feeder(Math.round(d * 100) / 100, str(v, "shallow"))),
          m: place([p.x, 0, p.z], yaw, s),
          wet: "span",
        });
    }
    const steam = num(v, "steam"),
      pool: Pool = { beads, flow: 0, deep: 0.15, low: 0.02, ragged: 0.012, look: lookOf(v), seed: site.seed };
    return {
      puts,
      feet,
      blocks: made.blocks,
      skirt: { spots: made.spots },
      pools: [pool],
      own,
      /* 热气从水面上几处冒出来 */
      vents:
        steam > 0.04
          ? [0, 1, 2].map((i) => {
              const b = beads[[1, 4, 2][i]],
                k = i * 2.1 + site.seed;
              return {
                x: b.x + Math.cos(k) * R * 0.4,
                y: 0.0,
                z: b.z + Math.sin(k) * R * 0.4,
                r: 0.021 * steam * s * [1.15, 0.9, 0.75][i],
              };
            })
          : undefined,
    };
  },
};
/** 添水的竹筒：搁在一截矮木桩上，水从口里流进池子。原点在桩脚，朝 +x 流，d 是水落在多远 */
const feeder = (d: number, colour: string): Piece => ({
  key: `spring-feed|${d}|${colour}`,
  make(detail) {
    const l = lump();
    bamboo(l.solid, new T.Vector3(-0.2, 0.235, 0), new T.Vector3(d - 0.1, 0.165, 0), {
      r: 0.03,
      seed: 3,
      detail,
    });
    for (const s of [-1, 1])
      bamboo(l.solid, new T.Vector3(-0.02, -0.12, s * 0.075), new T.Vector3(-0.02, 0.29, -s * 0.03), {
        r: 0.0145,
        seed: 5 + s,
        detail,
      });
    pour(
      l.solid,
      new T.Vector3(d - 0.094, 0.152, 0),
      new T.Vector3(d - 0.02, -0.02, 0),
      0.0135,
      colour,
      detail,
    );
    return l;
  },
});
export default hotSpring;
