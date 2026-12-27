import { lump, place, Solid, type Lump } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Lamp,
  type Need,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { luckOf, runOf, within, type Leg } from "../fences/run";
import { vaultMouth, vaultOf, vaultPiece, vaultPut } from "../fences/vault";
import { wallKnobs, wallOf, type WallSpec } from "./clad";
import { coatOf, colour, lampAt, metres, roams, seeded, STONE, WOOD } from "./common";
import { coverKnobs, coverOf, type CoverSpec } from "./cover";
import { cap } from "./extras";
import { wallFoot } from "./hem";
import { BAND, bend, curtain, girth, keep, teethKnob, teethOf } from "./rampart";
import { timber, vec } from "./slab";
import { mortar, woodInk } from "./wall";

/** 笔的半径是这么多时，城墙是原来的大小 */
const SPAN = 0.32,
  /** 墙高，近处的草要压得更矮，墙脚才看得见 */ FOOT = { bare: 0.15, lush: -0.55 } as const,
  /** 塔的零件：方瓦顶、方垛口、圆瓦顶、圆垛口，各两座 */ TOWERS = 8;
const SKIN: WallSpec = {
    at: "block",
    kinds: ["block", "rubble", "brick"],
    tint: { stone: "stone" },
    size: { rock: { min: 0.12, max: 0.32, at: 0.18 }, course: { at: 0.1 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.2, thick: 0.075 };
/** 影响料的所有数 */
/** 混着的塔顶照种子分三种：清一色瓦顶、全是垛口、一座隔一座 */
const MOODS = ["tiled", "open", "mix"],
  /** 塔顶铺了瓦，或者墙头盖了木廊，屋顶那几个数才用得着；垛口那两个反过来 */
  TILED: Need = { key: "top", is: ["tiled", "mix"], or: { key: "ridge", is: ["walk"] } },
  TOOTHED: Need = { key: "ridge", is: ["teeth"], or: { key: "top", is: ["open", "mix"] } };
const coatKey = (v: Values) => [...wallKnobs(SKIN), ...coverKnobs(COVER)].map((k) => v[k.key]).join();
const spec = (v: Values, i: number) => {
  const square = i % 4 < 2,
    tall = num(v, "tall") + num(v, "over") + (i % 4 === 0 ? 0.04 : i % 4 === 2 ? 0.08 : 0);
  return { square, tiled: i % 2 === 0, tall, batter: 0.17, r: (num(v, "tower") / 2) * (square ? 0.92 : 1) };
};
const tower = (v: Values, i: number): Piece => ({
  key: `city-wall|${i}|${["tall", "over", "tower", "pitch", "stone", "wood", "teeth"].map((k) => v[k]).join("|")}|${coatKey(v)}`,
  make(detail: Detail) {
    const l = lump(),
      { square, tiled, tall, batter, r } = spec(v, i);
    keep(l, {
      square,
      r,
      tall,
      batter,
      skin: wallOf(v, SKIN),
      roof: tiled
        ? { cover: coverOf(v, COVER), pitch: (num(v, "pitch") * Math.PI) / 180, over: 0.13 }
        : undefined,
      windows: [0, Math.PI].map((yaw) => ({ yaw, y: tall * 0.7 })),
      seed: i * 13 + 3,
      detail,
      teeth: teethOf(v),
    });
    return l;
  },
});

/** 墙头的木廊：两排矮柱撑着一条长长的双坡顶。沿 x 从 0 到 long，和墙一起弯 */
const walkway = (
  l: Lump,
  o: { long: number; half: number; tall: number; s: number; v: Values; seed: number; detail: Detail },
) => {
  const { long, half, tall, s, v, seed, detail } = o,
    far = detail === 2,
    wood = woodInk(str(v, "wood")),
    y0 = tall + BAND * s,
    up = 0.34 * s,
    n = Math.max(1, Math.round(long / (0.42 * s))),
    z = half - 0.01 * s,
    K = 0.05 * s,
    bar = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>, fat: number, k: number, cuts = 1) =>
      timber(
        l.solid,
        Array.from({ length: cuts + 1 }, (_, i) => a.clone().lerp(b, i / cuts)),
        { wide: fat, tall: fat, bevel: far ? 0 : undefined, colours: wood, seed: seed + k },
      ),
    bits = Math.max(1, Math.round(long / 0.16));
  l.solid.zone = "trim";
  for (const q of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const x = (long * (i + 0.5)) / n;
      bar(vec(x, y0 - 0.01, q * z), vec(x, y0 + up, q * z), K, i + q * 20);
    }
    bar(vec(0, y0 + up * 0.45, q * z), vec(long, y0 + up * 0.45, q * z), K * 0.66, 5 + q, bits);
    bar(vec(0, y0 + up, q * z), vec(long, y0 + up, q * z), K, 9 + q, bits);
  }
  /* 顶一节一节地盖，弯墙上才跟得住 */
  const cover = coverOf(v, COVER),
    parts = Math.max(1, Math.round(long / (0.5 * s)));
  l.solid.zone = "roof";
  for (let i = 0; i < parts; i++) {
    const w = long / parts;
    cap(l, cover, {
      wide: half * 2 + 0.06 * s,
      front: w / 2 + 0.006,
      back: -w / 2 - 0.006,
      y: y0 + up,
      pitch: 0.7,
      over: 0.09 * s,
      unit: 0.17 * s,
      flare: 0,
      wood,
      seed: seed + i * 3,
      detail,
      barge: false,
      m: place([w * (i + 0.5), 0, 0], Math.PI / 2),
    });
  }
};
/** 城墙：高大厚实的方石墙，墙头一排垛口，隔一段一座塔，两头也由塔收住 */
export const cityWall: Asset = {
  id: "city-wall",
  name: "城墙",
  staging: { as: ["fence"], mood: ["town", "ruin"], wide: 1.6 },
  group: "fence",
  place: "line",
  span: SPAN,
  knobs: [
    roams(metres("tall", "墙多高", 0.4, 1.6, 0.74, 0.02), [0.6, 1.02]),
    roams(metres("thick", "墙多厚", 0.16, 0.6, 0.3, 0.01), [0.24, 0.42]),
    roams(metres("apart", "隔多远一座塔", 0.9, 5, 1.8, 0.1), [1.5, 2.8]),
    roams(metres("tower", "塔多粗", 0.36, 0.9, 0.6, 0.02), [0.5, 0.76]),
    roams(metres("over", "塔比墙高多少", 0, 0.9, 0.42, 0.02), [0.2, 0.7]),
    {
      t: "sel",
      key: "kind",
      name: "塔的样子",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["square", "方塔"],
        ["round", "圆塔"],
      ],
      roam: ["mix", "square", "round"],
    },
    {
      t: "sel",
      key: "top",
      name: "塔顶",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["tiled", "瓦顶"],
        ["open", "垛口"],
      ],
      meant: (seed) => MOODS[Math.floor(seed / 2) % 3],
      roam: ["mix", "tiled", "open"],
    },
    ...wallKnobs(SKIN),
    ...coverKnobs({ ...COVER, when: TILED }),
    {
      t: "num",
      key: "pitch",
      name: "屋顶多陡",
      needs: TILED,
      min: 20,
      max: 60,
      step: 1,
      at: 40,
      u: "度",
      d: 0,
      roam: [30, 54],
    },
    { ...roams(metres("tooth", "垛口多宽", 0.2, 0.7, 0.36, 0.02), [0.28, 0.46]), needs: TOOTHED } as Knob,
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
    {
      t: "sel",
      key: "ridge",
      name: "墙头上",
      zone: "whole",
      at: "teeth",
      options: [
        ["teeth", "垛口"],
        ["walk", "木廊"],
      ],
      roam: ["teeth", "teeth", "walk"],
    },
    { ...teethKnob(["flat", "point", "swallow"]), needs: TOOTHED } as Knob,
  ],
  sown: { ...wallFoot, tall: 1.2, boxy: true },
  pieces: (v) => Array.from({ length: TOWERS }, (_, i) => tower(v, i)),
  lay(site, v, world) {
    const s = within(site.r / SPAN, 0.55, 2),
      half = (num(v, "thick") / 2) * s,
      tall = num(v, "tall") * s,
      wide = num(v, "tower") * s,
      /* 路穿过来的地方装着城门，见 engine/things/meet.ts：接着门的那一头不砌塔，墙直接插进门的塔里 */
      first = site.points[0],
      last = site.points[site.points.length - 1],
      doors = [v.joinStart === true ? first : undefined, v.joinEnd === true ? last : undefined],
      joined = doors.some(Boolean),
      drawn = site.points.reduce(
        (l, q, i, all) => l + (i ? Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) : 0),
        0,
      ),
      run = runOf(site, world, { least: joined ? 0 : Math.max(1.9 * s, wide * 2.4), apart: wide * 1.3 }),
      /** 这个节点是不是接着门 */
      atDoor = (n: { x: number; z: number; kind: string }) =>
        n.kind === "end" && doors.some((d) => d && Math.hypot(d[0] - n.x, d[1] - n.z) < 0.06),
      kind = str(v, "kind"),
      square = kind === "mix" ? site.seed % 2 === 0 : kind === "square",
      top = str(v, "top"),
      /* 混着的时候：有的墙清一色瓦顶，有的全是垛口，有的一座隔一座 */
      mood = Math.floor(site.seed / 2) % 3,
      skin = wallOf(v, SKIN),
      { stone } = skin,
      roofed = str(v, "ridge") === "walk",
      puts: Put[] = [],
      own: Piece[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      lamps: Lamp[] = [],
      stands: { x: number; z: number }[] = [],
      vaults = (site.holes ?? []).map((q) => vaultOf(q, tall, s)),
      /** 塔别立在水里，也别长进屋里 */
      awkward = (p: { x: number; z: number; tx: number; tz: number }) =>
        vaults.some((q) => q.near(p.x, p.z, wide * 0.5)) || !!site.gone?.(p.x, p.z, p.tx, p.tz),
      raise = (x: number, z: number, yaw: number) => {
        const n = stands.length,
          r = luckOf(site.seed + 61, n),
          tiled = top === "mix" ? mood === 0 || (mood === 2 && n % 2 === 0) : top === "tiled",
          i = (square ? 0 : 2) + (tiled ? 0 : 1) + (r() < 0.5 ? 4 : 0),
          k = spec(v, i),
          foot = k.r * girth(k, 0) * s,
          tone = r.of(0.97, 1.04);
        stands.push({ x, z });
        puts.push({ piece: i, m: place([x, 0, z], yaw, s), tint: tone });
        feet.push({
          x,
          z,
          rx: foot * (square ? 1.12 : 1.02),
          rz: foot * (square ? 1.12 : 1.02),
          yaw,
          ...FOOT,
          dark: 0.5,
        });
        blocks.push({ t: "post", x, z, r: foot, top: k.tall * s });
        for (const q of [0, Math.PI]) {
          const d = (k.r * girth(k, k.tall * 0.7) + 0.09) * s,
            a = yaw + q,
            l = lampAt(x + Math.sin(a) * d, k.tall * 0.7 * s, z + Math.cos(a) * d);
          lamps.push({ ...l, face: a, r: 0.45 * s, power: 0.8 });
        }
      };
    /* 门外只剩一小截，再立一座塔就和门的塔挤成一团：不砌了，由门的塔收住 */
    if (joined && !(doors[0] && doors[1]) && drawn < wide * 0.62) return { puts, feet };
    const wall = (leg: Leg, a: number, end: number) => {
      if (end - a < 0.06 * s) return;
      const r = luckOf(site.seed + 7, own.length),
        /* 往塔肚子里多伸一点，凑成整的：边画边变的时候，不用每走一步就重砌这一段 */
        grid = 0.2 * s,
        b = joined ? end : a + Math.ceil((end - a) / grid - 0.01) * grid,
        long = b - a,
        mid = leg.at((a + b) / 2),
        ground = world.height(mid.x, mid.z),
        seed = Math.floor(r() * 7),
        at = (x: number) => {
          const p = leg.at(a + x);
          return { x: p.x - mid.x, z: p.z - mid.z, y: leg.level(a + x) - ground, tx: p.tx, tz: p.tz };
        },
        shape = Array.from({ length: Math.ceil(long / 0.12) + 1 }, (_, i) => at(Math.min(long, i * 0.12))),
        /* 落在这一段上的水洞：在第几米 */
        mine = vaults.flatMap((v) => {
          let best = [9, 0];
          for (let x = 0; x <= long; x += 0.01) {
            const p = leg.at(a + x),
              d = Math.hypot(p.x - v.x, p.z - v.z);
            if (d < best[0]) best = [d, x];
          }
          return best[0] < 0.2 ? [{ x: Math.round(best[1] * 1000) / 1000, v }] : [];
        });
      own.push({
        key: `city-wall-run|${[half, tall, long, num(v, "rock"), num(v, "tooth"), s].map((n) => n.toFixed(3))}|${str(v, "stone")}|${skin.kind}|${coatKey(v)}|${v.teeth}|${roofed ? "廊" + str(v, "wood") : ""}|${seed}|${shape.map((p) => [p.x, p.y, p.z].map((n) => n.toFixed(3))).join(" ")}${mine.map(({ x, v }) => `|${x},${v.half},${v.count}`).join("")}`,
        make(detail) {
          const l = lump(),
            flat = new Solid();
          curtain(flat, {
            long,
            half,
            tall,
            rock: num(v, "rock") * s,
            skin: { ...skin, size: skin.size * s },
            pitch: num(v, "tooth") * s,
            stone,
            seed: seed + 1,
            detail,
            s,
            vaults: mine,
            teeth: roofed ? "none" : teethOf(v),
          });
          if (roofed) {
            const top = lump();
            walkway(top, { long, half, tall, s, v, seed: seed + 3, detail });
            flat.add(top.solid);
            for (let i = 0; i < top.leafy.pos.length; i += 3) {
              const p = at(top.leafy.pos[i]),
                z = top.leafy.pos[i + 2];
              top.leafy.pos[i] = p.x - p.tz * z;
              top.leafy.pos[i + 1] += p.y;
              top.leafy.pos[i + 2] = p.z + p.tx * z;
            }
            l.leafy.add(top.leafy);
          }
          l.solid.add(bend(flat, at));
          return l;
        },
      });
      puts.push({
        piece: TOWERS + own.length - 1,
        m: place([mid.x, 0, mid.z]),
        tint: r.of(0.98, 1.03),
      });
      const hop = half * 1.5,
        n = Math.max(1, Math.round((end - a) / hop));
      for (let i = 0; i < n; i++) {
        const p = leg.at(Math.min(end - Math.min(hop, end - a) * 0.4, a + (i + 0.5) * hop));
        /* 水洞底下没有墙脚 */
        if (vaults.some((q) => q.near(p.x, p.z, -q.ring - 0.05))) continue;
        feet.push({
          x: p.x,
          z: p.z,
          rx: hop * 0.72,
          rz: half * 1.02,
          yaw: -Math.atan2(p.tz, p.tx),
          ...FOOT,
          dark: 0.5,
        });
        blocks.push({ t: "post", x: p.x, z: p.z, r: half * 1.05, top: tall + 0.2 * s });
      }
    };
    /* 沿着墙走：两头、拐角、交叉的地方立塔，中间隔一段再来一座。塔从头数起，墙接着往前砌，前面的不变 */
    const built = new Set<number>(),
      apart = num(v, "apart") * s,
      corner = (k: number) => {
        const n = run.nodes[k],
          leg = run.legs.find((l) => l.from === k || l.to === k);
        if (!leg || built.has(k) || atDoor(n)) return;
        built.add(k);
        const p = leg.at(leg.from === k ? 0 : leg.length);
        raise(n.x, n.z, -Math.atan2(p.tz, p.tx) - n.turn / 2);
      };
    for (const leg of run.legs) {
      const cut = [0],
        /* 墙从塔心往外一点开始；接着门的那一头一直砌到头 */
        inner = [leg.from, leg.to].map((k) => (atDoor(run.nodes[k]) ? 0 : wide * 0.36));
      corner(leg.from);
      while (leg.length - cut[cut.length - 1] > apart * 1.5) {
        const plain = cut[cut.length - 1] + apart;
        let at = plain;
        while (at < leg.length && awkward(leg.at(at))) at += 0.1 * s;
        if (at > plain && at > leg.length - wide * 0.7) break;
        const p = leg.at(at);
        cut.push(at);
        raise(p.x, p.z, -Math.atan2(p.tz, p.tx));
      }
      corner(leg.to);
      const gaps = cut.push(leg.length) - 1;
      for (let i = 0; i < gaps; i++)
        wall(
          leg,
          cut[i] + (i ? wide * 0.36 : inner[0]),
          cut[i + 1] - (i + 1 < gaps ? wide * 0.36 : inner[1]),
        );
    }
    puts.push(...vaults.map((q, i) => vaultPut(q, TOWERS + own.length + i)));
    own.push(
      ...vaults.map((q) =>
        vaultPiece(q, {
          half,
          tone: stone,
          gap: "#" + mortar(stone).getHexString(),
          bevel: 0.006 * s,
          out: 0.034,
          seed: site.seed,
        }),
      ),
    );
    return {
      puts,
      own,
      feet,
      blocks,
      lamps,
      coat: coatOf(cityWall.knobs, v),
      skirt: { posts: stands, gaps: vaults.map((q) => vaultMouth(q, half)) },
    };
  },
};

export default seeded(cityWall);
