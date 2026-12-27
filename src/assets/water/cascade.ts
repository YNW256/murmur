import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import { carve, chisel, stoneLook, stretch, type Cut, type StoneInk } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Fall,
  type Foot,
  type Piece,
  type Pool,
  type Put,
} from "../../engine/things/types";
import { rockInkOf, rockInks } from "../stones/rock";
import { coverKnob, growKnob, growOn, mossOver } from "../stones/traits";
import { seatOn } from "./span";
import { cobble, cobbles, lookKnobs, lookOf, poolFeet, tuckIn } from "./shore";

const CRAGS = 6;
/** 崖上的石头：方墩墩的，顶是平的，肩膀一刀深一刀浅，身子上再斜着削几刀。宽高都是 1 */
const crags = (c: StoneInk, cover: number): Piece[] =>
  Array.from({ length: CRAGS }, (_, i) => ({
    key: `cascade-crag|${i}|${JSON.stringify([c, cover])}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 97 + 41),
        sides = detail === 2 ? 6 : 8,
        turn = r() * 6,
        cuts: Cut[] = [];
      for (let k = 0; k < sides; k++) {
        const a = turn + ((k + (r() - 0.5) * 0.55) / sides) * Math.PI * 2,
          [x, z] = [Math.cos(a), Math.sin(a)],
          far = r.of(0.84, 1);
        /* 上面比下面还宽一点点，才像岩壁，不像馒头 */
        cuts.push({ n: new T.Vector3(x, r.of(-0.16, 0.06), z).normalize(), d: far });
        cuts.push({ n: new T.Vector3(x, r.of(0.7, 1.3), z).normalize(), d: r.of(1.12, 1.28) });
        if (detail < 2 && r() < 0.55) {
          const b = a + r.of(-0.4, 0.4);
          cuts.push({
            n: new T.Vector3(Math.cos(b), r.of(-0.75, 0.35), Math.sin(b)).normalize(),
            d: r.of(0.9, 1.02),
          });
        }
      }
      cuts.push({
        n: new T.Vector3((r() - 0.5) * 0.14, 1, (r() - 0.5) * 0.14).normalize(),
        d: r.of(0.86, 0.94),
      });
      const raw = carve([1.1, 1.1, 1.1], cuts),
        top = Math.max(...raw.points.map((p) => p.y)),
        low = Math.min(...raw.points.map((p) => p.y)),
        block = stretch(raw, [0.52, 1 / (top - low), 0.52]);
      for (const p of block.points) p.y -= low / (top - low);
      chisel(block, { ...stoneLook(c, 1, detail === 2 ? 0 : 0.012, i + 3), round: 0.2 }, l.solid);
      if (cover > 0.04) mossOver(l.solid, block, cover * 0.7, 1, i, detail === 0 ? 1 : detail);
      return l;
    },
  }));
/** 崖顶上长的东西，长在一小块平地上 */
const GREENS = 3,
  greens = (grow: string): Piece[] =>
    Array.from({ length: GREENS }, (_, i) => ({
      key: `cascade-green|${i}|${grow}`,
      make(detail) {
        const l = lump();
        growOn(l, grow, carve([0.12, 0.01, 0.12], []), { seed: i + 2, detail, k: 1.1, off: 0.2 });
        return l;
      },
    }));
/** 小瀑布：两堆高低错落的石头夹着一道坎，上面的水从石头后面漫过来，分成粗细几股落下去 */
export const cascade: Asset = {
  id: "cascade",
  name: "小瀑布",
  group: "water",
  place: "point",
  span: 0.5,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "坎多高",
      min: 0.2,
      max: 1,
      step: 0.02,
      at: 0.44,
      u: "倍",
      d: 2,
      roam: [0.34, 0.62],
    },
    {
      t: "num",
      key: "wide",
      name: "水多宽",
      min: 0.15,
      max: 1,
      step: 0.02,
      at: 0.46,
      u: "倍",
      d: 2,
      roam: [0.3, 0.62],
    },
    {
      t: "num",
      key: "reach",
      name: "往前冲多远",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.12,
      u: "倍",
      d: 2,
      roam: [0.07, 0.2],
    },
    { t: "num", key: "strands", name: "旁边几股细的", min: 0, max: 6, step: 1, at: 3, d: 0, roam: [0, 5] },
    { t: "num", key: "puffs", name: "几团水花", min: 0, max: 40, step: 1, at: 34, d: 0, roam: [22, 40] },
    { t: "num", key: "puff", name: "水花多大", min: 0.02, max: 0.16, step: 0.005, at: 0.05, u: "倍", d: 2 },
    {
      t: "num",
      key: "pool",
      name: "底下的潭多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 0.9,
      u: "倍",
      d: 2,
      roam: [0.75, 1.15],
    },
    {
      zone: "whole",
      t: "num",
      key: "sides",
      name: "潭边的石头",
      min: 0,
      max: 8,
      step: 1,
      at: 4,
      u: "块",
      d: 0,
      roam: [1.6, 7],
    },
    {
      t: "sel",
      key: "cliff",
      name: "崖的样子",
      at: "stout",
      zone: "whole",
      options: [
        ["stout", "敦实"],
        ["tall", "高耸"],
        ["ledge", "宽台"],
      ],
      roam: ["stout", "tall", "tall", "ledge"],
    },
    {
      ...growKnob(
        ["none", "tuft", "fern", "bloom", "sprout"],
        ["none", "fern", "fern", "tuft", "bloom", "sprout"],
      ),
      zone: "whole",
    },
    { ...coverKnob(0.5, -0.2), zone: "whole" },
    ...rockInks().map((k) => ({ ...k, zone: "whole" as const, more: true })),
    ...lookKnobs(0.8),
  ],
  staging: { as: ["water", "hero"], mood: ["valley", "wild", "garden", "east"], wide: 0.7 },
  pieces: (v) => [
    ...cobbles("cascade", rockInkOf(v)),
    ...crags(rockInkOf(v), 0),
    ...crags(rockInkOf(v), num(v, "cover")),
    ...greens(str(v, "grow")),
  ],
  lay(site, v, world) {
    const r = dice(site.seed * 29 + 17),
      [ax, az] = site.points[0],
      S = site.r / 0.5,
      c = Math.cos(site.yaw),
      s = Math.sin(site.yaw),
      basin = num(v, "pool") * S,
      /* 潭：贴着坎往前铺开 */
      drawn = Array.from({ length: 7 }, (_, i) => {
        const t = i / 6,
          x = Math.sin(t * 3 + site.seed) * 0.05 * S,
          z = (0.14 + t * 0.42 * num(v, "pool")) * S;
        return {
          x: ax + x * c + z * s,
          z: az - x * s + z * c,
          r: basin * (0.42 + 0.12 * Math.sin(t * 3.1)) * (t > 0.9 ? 0.86 : 1),
        };
      }),
      /* 潭压着地块的边，就连石头一起往里挪 */
      tuck = tuckIn(drawn, ax, az, world),
      [cx, cz] = [ax + tuck.dx, az + tuck.dz],
      beads = drawn.map((b) => ({ ...b, x: b.x + tuck.dx, z: b.z + tuck.dz })),
      /* 局部：x 横着，z 朝着水流出去的方向 */
      spot = (x: number, z: number): [number, number] => [cx + x * c + z * s, cz - x * s + z * c],
      tall = num(v, "tall") * S,
      half = (num(v, "wide") * S) / 2,
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [];
    let nth = site.seed;
    /* 一块崖石：中心、宽、高、深，都是米。dig 是底下埋多深 */
    const rock = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      turn = 0,
      tint = r.of(0.95, 1.06),
      /** 顶上长不长东西 */ green = false,
    ) => {
      const [px, pz] = spot(x, z),
        dig = 0.17;
      puts.push({
        piece: 12 + (green ? CRAGS : 0) + (nth++ % CRAGS),
        m: place([px, -dig + seatOn(world, cx, cz, px, pz), pz], site.yaw + turn, [w, h + dig, d]),
        tint,
        wet: "span",
      });
      if (green && str(v, "grow") !== "none")
        puts.push({
          piece: 12 + CRAGS * 2 + (nth % GREENS),
          m: place([px, h * 0.94 + seatOn(world, cx, cz, px, pz), pz], site.yaw + turn, S),
          part: "last",
          wet: "span",
        });
      feet.push({
        x: px,
        z: pz,
        rx: w * 0.5,
        rz: d * 0.5,
        yaw: site.yaw + turn,
        bare: 0.02,
        lush: 0.15,
        dark: 0.5,
      });
      blocks.push({ t: "post", x: px, z: pz, r: Math.min(w, d) * 0.46, top: h });
    };
    /* 坎：水贴着它的顶流过来。湿的，颜色深一点 */
    rock(0, -0.2 * S, half * 2 + 0.3 * S, tall - 0.006, 0.46 * S, 0, 0.84);
    /* 两边各一堆：主的一块、靠外矮一截的、前面更矮的。哪边高由种子定 */
    const high = r() < 0.5 ? -1 : 1,
      cliff = str(v, "cliff"),
      peak = cliff === "tall" ? 1.42 : cliff === "ledge" ? 0.92 : 1;
    for (const k of [-1, 1]) {
      const main = k === high ? 1 : 0;
      rock(
        k * (half + 0.17 * S),
        -0.13 * S,
        (0.42 + 0.06 * main) * S * r.of(0.95, 1.08),
        tall * (main ? r.of(1.22, 1.34) : r.of(1.08, 1.15)) * (main ? peak : 1),
        0.46 * S,
        r.of(-0.4, 0.4),
        undefined,
        true,
      );
      rock(
        k * (half + 0.42 * S),
        -0.2 * S + r.of(-0.05, 0.05) * S,
        0.34 * S * r.of(0.9, 1.15) * (cliff === "ledge" ? 1.3 : 1),
        tall *
          (main ? r.of(0.6, 0.74) : r.of(0.46, 0.6)) *
          (cliff === "ledge" ? 0.85 : cliff === "tall" ? 1.25 : 1),
        0.36 * S,
        r.of(-0.6, 0.6),
        undefined,
        !main,
      );
      const [x, z] = spot(k * (half + (main ? 0.24 : 0.2) * S), 0.15 * S),
        o = cobble(x, z, (main ? 0.17 : 0.14) * S * r.of(0.9, 1.1), site.seed * 47 + k, 0.1, false);
      puts.push({ ...o.put, shy: false });
      feet.push({ ...o.foot, shy: false, clear: 1, bare: 0.02 });
    }
    /* 后面横着一块扁的，水从它旁边绕出来 */
    rock(-high * half * 0.55, -0.46 * S, half * 1.5 + 0.16 * S, tall * 1.1, 0.24 * S, r.of(-0.12, 0.12));
    rock(high * (half * 0.95 + 0.06 * S), -0.44 * S, 0.3 * S, tall * 1.2, 0.26 * S, r.of(-0.3, 0.3));

    const pool: Pool = {
        beads,
        flow: 0.05,
        deep: 0.13,
        low: 0.02,
        ragged: 0.018,
        look: lookOf(v),
        seed: site.seed,
      },
      n = num(v, "sides");
    feet.push(...poolFeet(beads, 0.02, 0.018, world));
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? 1 : -1,
        a = 0.35 + (Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2))) * 1.1 + r.of(-0.14, 0.14),
        far = basin * 0.53 * r.of(0.98, 1.1),
        [x, z] = spot(k * Math.cos(a) * far, 0.32 * S * num(v, "pool") + Math.sin(a) * far),
        o = cobble(x, z, (i < 2 ? r.of(0.11, 0.15) : r.of(0.06, 0.1)) * S, site.seed * 83 + i, 0.09, false);
      if ((world.edge?.(x, z) ?? 9) < 0.28) continue;
      puts.push(o.put);
      feet.push({ ...o.foot, clear: 1, bare: 0.02 });
    }
    const [fx, fz] = spot(0, 0.02 * S),
      fall: Fall = {
        x: fx,
        z: fz,
        yaw: site.yaw,
        ground: world.height(cx, cz),
        half,
        top: tall + 0.004,
        foot: world.height(cx, cz) - 0.03,
        reach: num(v, "reach") * S,
        back: 0.36 * S,
        bend: high * 0.5,
        strands: num(v, "strands"),
        puffs: num(v, "puffs"),
        puff: num(v, "puff") * S,
        look: lookOf(v),
        seed: site.seed,
      };
    return { puts, feet, blocks, pools: [pool], falls: [fall] };
  },
};

export default cascade;
