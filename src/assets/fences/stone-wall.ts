import { dice, lump } from "../../engine/kit/clay";
import { rock, rockInk, WALL, type Rock } from "../../engine/kit/rock";
import { middle, rubble, shift, type Tile } from "../../engine/kit/rubble";
import { num, str, type Asset, type Piece, type Values } from "../../engine/things/types";
import { sprout, SPROUTS, sproutPieces } from "./crevice";
import { layRubble, type Cut, type Roll } from "./rubble-wall";
import { runOf, within } from "./run";
import { vaultMouth, vaultOf, vaultPiece, vaultPut } from "./vault";
import { coverWall, underWall, vineKnobs, vineLook } from "./wall-kit";

/** 一卷“墙纸”多长，米。再长样子更不重复，但零件也更多。一共备几卷，每道墙用一卷 */
const LONG = 2.5,
  ROLLS = 3;
/** 影响石头长相的数 */
const LOOK = ["tall", "thick", "stone", "cap", "uneven", "loose", "round", "base"];
const looks = (v: Values) => LOOK.map((k) => v[k]).join();
/**
 * 三卷墙纸接在一起，和它们的零件：前一半是四面都看得见的，后一半是三面埋在缝里的（少画许多）。
 * 拖滑块时来回要，留着最近几份
 */
type Stock = { rolls: Roll[]; tiles: Tile[]; pieces: Piece[] };
const kept = new Map<string, Stock>();
const stockOf = (v: Values): Stock => {
  const key = looks(v);
  let s = kept.get(key);
  if (s) return s;
  const cap = str(v, "cap") as "flat" | "upright" | "none",
    tall = num(v, "tall"),
    size = 0.142 * num(v, "stone") * within(tall / 0.44, 0.82, 1.3),
    capHigh = cap === "none" ? 0 : Math.min(tall * 0.34, size * (cap === "flat" ? 0.7 : 0.95)),
    half = HALF(v),
    rolls = Array.from({ length: ROLLS }, (_, i): Roll => ({
      tiles: rubble({
        wide: LONG,
        high: tall - capHigh,
        size,
        seed: 12 + i * 5,
        loop: true,
        wild: 0.35 + 0.6 * num(v, "loose"),
        cap: cap === "none" ? undefined : cap,
        capHigh,
        uneven: num(v, "uneven"),
      }),
      wide: LONG,
      high: tall,
      size,
    })),
    tiles = rolls.flatMap((r) => r.tiles);
  s = {
    rolls,
    tiles,
    pieces: [false, true].flatMap((snug) =>
      tiles.map((t, i): Piece => {
        const [u, w] = middle(t.ring),
          /* 压顶的比墙身宽出一点点 */
          deep = half + (t.kind === "cap" ? 0.006 : 0);
        return {
          key: `stone-wall|${i}|${snug ? "in|" : ""}${key}`,
          crowd: true,
          make: make(v, {
            ring: shift(t.ring, -u, -w),
            pins: t.pins.map((g) => shift(g, -u, -w)),
            front: deep,
            back: deep,
            bare: t.kind === "cap" ? (n) => n[1] > 0.5 : undefined,
            /* 压顶的：顶面露着，两侧只有旁边那块比它高时才整个挡住 */
            snug: !snug
              ? undefined
              : t.kind === "face"
                ? () => true
                : (n) => n[1] < -0.6 || (n[1] < 0.5 && t.under![n[0] > 0 ? 1 : 0]),
            seed: i * 37 + 5,
          }),
        };
      }),
    ),
  };
  if (kept.size > 8) kept.delete(kept.keys().next().value!);
  kept.set(key, s);
  return s;
};
const HALF = (v: Values) => num(v, "thick") / 2;
const make =
  (
    v: Values,
    one: Pick<Rock, "ring" | "pins" | "cuts" | "bare" | "snug" | "seed" | "front" | "back">,
  ): Piece["make"] =>
  (detail) => {
    const l = lump();
    rock(
      { ...one, lean: 0.06, worn: num(v, "round"), loose: 0.3 + num(v, "loose") * 1.4, bevel: 0 },
      rockInk(str(v, "base")),
      detail,
      l.solid,
    );
    return l;
  };

/** 矮石墙：不用灰浆，大大小小的石头互相咬着垒起来，顶上压一排，两头一级级矮下去 */
export const stoneWall: Asset = {
  id: "stone-wall",
  name: "矮石墙",
  group: "fence",
  place: "line",
  span: 0.2,
  /* 平常那副是定过稿的：八成还是它，偶尔才换成别的砌法 */
  plain: 5,
  styles: [
    { name: "竖石压顶", values: { cap: "upright", step: 0.35, moss: 0.45 }, wild: 1 },
    {
      name: "老苔墙",
      values: { loose: 0.85, uneven: 0.95, step: 0.85, round: 1.35, moss: 1, climb: 0.5, base: "#b7aea0" },
      wild: 1,
    },
    {
      name: "料石墙",
      values: { loose: 0, stone: 0.9, uneven: 0.1, step: 0.2, round: 0.6, moss: 0.1, base: "#c9bdac" },
    },
    {
      name: "大石矮墙",
      values: { tall: 0.32, thick: 0.26, stone: 1.6, loose: 0.7, cap: "none", climb: 0.1 },
    },
  ],
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "墙多高",
      min: 0.22,
      max: 0.95,
      step: 0.01,
      at: 0.46,
      u: "米",
      d: 2,
      zone: "whole",
    },
    {
      t: "num",
      key: "thick",
      name: "墙多厚",
      min: 0.12,
      max: 0.36,
      step: 0.01,
      at: 0.2,
      u: "米",
      d: 2,
      zone: "whole",
    },
    { t: "num", key: "step", name: "两头矮下去", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, zone: "whole" },
    {
      t: "num",
      key: "stone",
      name: "石块多大",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      zone: "wall",
    },
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.45, d: 2, zone: "wall" },
    {
      t: "sel",
      key: "cap",
      name: "压顶",
      at: "flat",
      options: [
        ["flat", "平压"],
        ["upright", "竖排"],
        ["none", "不压"],
      ],
      zone: "wall",
    },
    {
      t: "num",
      key: "uneven",
      name: "墙头高低",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      zone: "wall",
      more: true,
    },
    { t: "num", key: "round", name: "棱角磨圆", min: 0, max: 1.6, step: 0.05, at: 1, d: 2, zone: "surface" },
    {
      t: "col",
      key: "base",
      name: "石头",
      at: WALL,
      zone: "surface",
      roam: [WALL, WALL, WALL, WALL, "#c6b69d", "#aeaaa4"],
    },
    SPROUTS,
    ...vineKnobs(0.25, 0, { climbs: [0, 0.55], blooms: [-0.5, 0.6] }),
  ],
  sown: { tall: 0.85, wide: 0.13, boxy: true },
  staging: { as: ["fence"], mood: ["farm", "ruin", "valley", "village", "coast"], wide: 0.2 },
  pieces: (v) => [...stockOf(v).pieces, ...sproutPieces()],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      { rolls, tiles } = stockOf(v),
      which = Math.abs(site.seed) % ROLLS,
      roll = rolls[which],
      half = HALF(v),
      high = roll.high * s,
      moss = tiles.length * 2,
      kinds = moss + sproutPieces().length,
      run = runOf(site, world, { least: 0.95 * s, apart: Math.max(0.22, half * s * 3.4) }),
      vaults = (site.holes ?? []).map((q) => vaultOf(q, high, s)),
      { stones, cells, tops } = layRubble({
        run,
        world,
        roll,
        first: rolls.slice(0, which).reduce((n, r) => n + r.tiles.length, 0),
        scale: s,
        half,
        seed: site.seed * 131 + 7,
        step: num(v, "step"),
        gone: site.gone,
        doors: site.doors,
        vaults,
      }),
      own: Piece[] = [],
      single = (c: Cut) => {
        own.push({ key: `stone-wall|cut|${c.key}|${c.seed}|${looks(v)}`, crowd: true, make: make(v, c) });
        return kinds + own.length - 1;
      },
      puts = stones.map((q) => {
        const r = dice(q.luck),
          tone = (0.95 + 0.07 * q.high) * r.of(0.91, 1.07),
          /* 多半是灰褐，七八块里有一块明显偏赭、一块偏青 */
          sort = r(),
          warm = r.of(-0.025, 0.03) + (sort < 0.14 ? 0.085 : sort > 0.87 ? -0.05 : 0);
        return {
          piece: q.cut ? single(q.cut) : q.tile! + (q.snug ? tiles.length : 0),
          as: q.as,
          fitted: true,
          m: q.m,
          tint: [tone * (1 + warm * 0.8), tone, tone * (1 - warm * 1.5)] as [number, number, number],
        };
      }),
      green = coverWall(
        {
          run,
          cells: tops,
          world,
          h: half * s * 1.02,
          amount: num(v, "climb"),
          look: vineLook(v, 0.088 * within(s, 0.85, 1.3)),
          seed: site.seed,
          vaults,
        },
        kinds + own.length,
      ),
      under = underWall(cells, half * s),
      ink = rockInk(str(v, "base")),
      arches = vaults.map((q) =>
        vaultPiece(q, { half: half * s, tone: ink, gap: ink.seam, seed: site.seed }),
      ),
      first = kinds + own.length + green.own!.length;
    return {
      puts: [
        ...puts,
        ...green.puts,
        ...vaults.map((q, i) => vaultPut(q, first + i)),
        ...sprout(
          stones.map((q) => {
            const t = q.tile === undefined ? undefined : tiles[q.tile],
              c = t && middle(t.ring);
            return { ring: q.cut?.ring ?? shift(t!.ring, -c![0], -c![1]), m: q.m, cap: q.cap, luck: q.luck };
          }),
          world,
          { many: num(v, "moss"), half, first: moss, seed: site.seed },
        ),
      ],
      own: [...own, ...green.own!, ...arches],
      skirt: { posts: run.nodes, gaps: vaults.map((q) => vaultMouth(q, half * s)) },
      ...under,
    };
  },
};

export default stoneWall;
