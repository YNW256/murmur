import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import { valueNoise } from "../../engine/random";
import { num, str, type Asset, type Piece, type Values } from "../../engine/things/types";
import { along, block, filler, pillow, without, type StoneTone } from "./hew";
import { layWall, type Cell } from "./masonry";
import { runOf, within } from "./run";
import { vaultMouth, vaultOf, vaultPiece, vaultPut } from "./vault";
import { coverWall, underWall, vineKnobs, vineLook } from "./wall-kit";

/** 一块砖占的地方（连着灰缝）：长、高、半个墙厚，米 */
const L = 0.19,
  H = 0.088,
  HALF = 0.08,
  /** 灰缝多宽 */ JOINT = 0.009;
/** 每种长度做几块：整砖、半砖。后面几块是“露头的”，灰浆不能抹到外面去 */
const KINDS = [
  ...[0, 1, 2, 3, 4].map((i) => ({ w: L, i, bare: false })),
  ...[0, 1, 2].map((i) => ({ w: L / 2, i, bare: false })),
  ...[0, 1].map((i) => ({ w: L, i, bare: true })),
  ...[0, 1].map((i) => ({ w: L / 2, i, bare: true })),
];
const CAP = KINDS.length,
  /** 墙头压的石板、竖着的砖 */ LID = CAP + 1,
  /** 再后面是这一笔自己的 */ FIRST = LID + 3;
/** 朝上的面跟着砖的颜色走，亮一截 */
const lit = (base: string) => {
  const c = new T.Color(base),
    [was, up] = [new T.Color("#c38b73"), new T.Color("#d8a68c")];
  return "#" + c.setRGB((c.r * up.r) / was.r, (c.g * up.g) / was.g, (c.b * up.b) / was.b).getHexString();
};
const toneOf = (v: Values): StoneTone => {
  const base = str(v, "base"),
    c = new T.Color(base),
    mix = (to: string, k: number) => "#" + c.clone().lerp(new T.Color(to), k).getHexString();
  return {
    base,
    light: base === RED ? lit(base) : mix("#fff2de", 0.3),
    shade: base === RED ? "#8f6a68" : mix("#66566a", 0.42),
    edge: base === RED ? "#e0b8a4" : mix("#fff4e2", 0.45),
  };
};
/** 砖和灰缝：旧红、沙黄、青灰、刷白的、深红 */
const RED = "#c38b73",
  GROUT = "#d0b3a1",
  COLOURS: [string, string][] = [
    [RED, GROUT],
    [RED, GROUT],
    ["#d2b087", "#e3d1b3"],
    ["#b5afa8", "#d3ccc0"],
    ["#e0d6c6", "#c9bdac"],
    ["#ad7767", "#cfb2a1"],
  ];
const looks = (v: Values) => [num(v, "worn"), str(v, "base"), str(v, "mortar")].join("|");

const brick = (
  v: Values,
  /** 整块地方的一半，连着灰缝 */ slot: [number, number, number],
  seed: number,
  detail: 0 | 1 | 2,
  o: { bare?: boolean; planes?: Parameters<typeof block>[0]["planes"] } = {},
) => {
  const l = lump(),
    worn = num(v, "worn"),
    planes = o.planes ?? [],
    /* 每四块里有一块缺了个角 */
    broken = seed % 4 === 1,
    gap = JOINT / 2;
  block(
    {
      half: [slot[0] - gap, slot[1] - gap, slot[2]],
      planes: planes.map((p) => ({ n: p.n, d: p.d - (p.d < 0 ? gap : 0) })),
      knocks: worn > 0 ? [broken ? 6 : 4, broken ? 3 : 2, 0][detail] : 0,
      depth: 0.0052 * worn,
      weigh: (n, kind) => (kind === "corner" ? (broken ? 2.6 : 0) : pillow(n, kind)),
      seed,
    },
    toneOf(v),
    { bevel: 0.0038, round: 0.26, foot: 0.26, stuff: "tile" },
    l.solid,
  );
  /* 远处：夹在邻居中间的两头、底下、八个小角都看不见，去掉；正面的浅边留着 */
  const buried = detail === 2 && !o.bare && !planes.length;
  if (buried)
    l.solid = without(
      l.solid,
      (n) => n.y < -0.4 || Math.abs(n.x) > 0.8 || (Math.abs(n.x) > 0.4 && Math.abs(n.y) > 0.3),
    );
  /* 灰浆：比砖面凹进去一点，往下、往两边都多抹一点，和邻居的接上 */
  const side = o.bare ? -gap - 0.004 : gap;
  const mortar = filler(
    [slot[0] + side - (planes.length ? 0.006 : 0), slot[1] - 0.002, slot[2] - 0.0055],
    str(v, "mortar"),
    0.86,
    { planes, inset: 0.006 },
  );
  /* 灰浆只去掉底：转弯处砖缝张开，四面和顶少一面都会透光 */
  l.solid.add(buried ? without(mortar, (n) => n.y < -0.5) : mortar, place([0, -gap * 1.6, 0]));
  return l;
};
const kindFor = (c: Cell) => {
  const half = c.w < L * 0.72,
    bare = c.free[0] || c.free[1],
    fit = KINDS.map((k, i) => ({ ...k, at: i })).filter((k) => k.w < L * 0.72 === half && k.bare === bare);
  return fit[c.luck % fit.length].at;
};

/** 花格：靠上的一排，隔一块抽掉一块，透光。两头、拐角不抽 */
const pierce = (cells: Cell[], n: number) => {
  let row = -9,
    k = 0;
  return cells.filter((c, i) => {
    const before = cells[i - 1];
    if (c.row !== row || !before || Math.hypot(before.x - c.x, before.z - c.z) > c.w * 1.6) k = 0;
    row = c.row;
    k++;
    return c.row !== n - 2 || c.top || c.skew || c.free[0] || c.free[1] || k % 2 === 1;
  });
};
/** 砖墙：错缝的旧砖，有的凸出来一点，有的缺了角，墙头参差 */
export const brickWall: Asset = {
  id: "brick-wall",
  name: "砖墙",
  group: "fence",
  place: "line",
  span: 0.2,
  plain: 5,
  styles: [
    { name: "爬满花藤", values: { climb: 0.95, bloom: 0.5, tall: 0.62, ragged: 0.2, step: 0.3 }, wild: 1 },
    {
      name: "白墙石板帽",
      values: { base: "#e6ddcf", mortar: "#d3c8b7", lid: "slab", ragged: 0, step: 0, loose: 0.1 },
      wild: 1,
    },
    { name: "残墙", values: { ragged: 1, step: 1, worn: 1.6, loose: 0.7, climb: 0.45 }, wild: 1 },
  ],
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "墙多高",
      min: 0.22,
      max: 1.1,
      step: 0.01,
      at: 0.52,
      u: "米",
      d: 2,
      roam: [0.38, 0.72],
    },
    { t: "num", key: "thick", name: "墙多厚", min: 0.1, max: 0.3, step: 0.01, at: 0.16, u: "米", d: 2 },
    {
      t: "num",
      key: "size",
      name: "砖多大",
      min: 0.7,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "sel",
      key: "lid",
      name: "墙头",
      at: "none",
      options: [
        ["none", "光着"],
        ["slab", "压石板"],
        ["stand", "竖砖一排"],
      ],
      roam: ["none", "slab", "stand", "none", "none"],
    },
    {
      t: "sel",
      key: "lace",
      name: "砌法",
      at: "solid",
      options: [
        ["solid", "实心"],
        ["lace", "一排花格"],
      ],
      roam: ["lace", "solid", "solid", "solid"],
    },
    { t: "num", key: "ragged", name: "墙头参差", min: 0, max: 1, step: 0.05, at: 0.45, d: 2, roam: [0, 0.9] },
    { t: "num", key: "step", name: "两头塌下去", min: 0, max: 1, step: 0.05, at: 0.55, d: 2, roam: [0, 1] },
    { t: "num", key: "loose", name: "凸出来的", min: 0, max: 1, step: 0.05, at: 0.35, d: 2 },
    { t: "num", key: "worn", name: "磕碰", min: 0, max: 1.8, step: 0.05, at: 1, d: 2 },
    { t: "num", key: "mixed", name: "颜色深浅", min: 0, max: 1, step: 0.05, at: 0.5, d: 2 },
    ...vineKnobs(0.25, 0, { climbs: [-0.1, 0.75], blooms: [-0.6, 0.8] }),
    { t: "col", key: "base", name: "砖", at: RED, roam: COLOURS.map((c) => c[0]), tie: "brick" },
    { t: "col", key: "mortar", name: "灰缝", at: GROUT, roam: COLOURS.map((c) => c[1]), tie: "brick" },
  ],
  sown: { tall: 0.85, wide: 0.13, boxy: true },
  staging: { as: ["fence"], mood: ["town", "garden", "village"], wide: 0.16 },
  pieces: (v) => [
    ...KINDS.map((k, i) => ({
      key: `brick-wall|${i}|${looks(v)}`,
      make: (detail: 0 | 1 | 2) =>
        brick(v, [k.w / 2, H / 2, HALF], i * 5 + k.i + (k.bare ? 2 : 0), detail, { bare: k.bare }),
    })),
    /* 垛子上盖的石板 */
    {
      key: "brick-wall|cap",
      make(detail) {
        const l = lump();
        block(
          { half: [0.12, 0.022, 0.12], knocks: [12, 6, 0][detail], depth: 0.008, weigh: pillow, seed: 4 },
          { base: "#bcb2a7", light: "#cdc2b4", shade: "#928e96", edge: "#d6ccbf" },
          { bevel: 0.003, foot: 0.2 },
          l.solid,
        );
        return l;
      },
    },
    ...[0, 1].map((i) => ({
      key: `brick-wall|lid|${i}`,
      make(detail: 0 | 1 | 2) {
        const l = lump();
        block(
          {
            half: [L / 2 - 0.0015, 0.02, HALF + 0.018],
            knocks: [7, 4, 0][detail],
            depth: 0.007,
            weigh: pillow,
            seed: i * 7 + 11,
          },
          { base: "#bcb2a7", light: "#d3c8ba", shade: "#928e96", edge: "#d6ccbf" },
          { bevel: 0.003, foot: 0.2 },
          l.solid,
        );
        return l;
      },
    })),
    {
      key: `brick-wall|stand|${looks(v)}`,
      make: (detail: 0 | 1 | 2) => {
        /* 一块砖的地方竖着排两块，转半圈躺下来看就是它的侧面 */
        const l = lump();
        for (const q of [-1, 1]) {
          const one = brick(v, [L / 4, L * 0.24, HALF + 0.004], q + 6, detail, { bare: true });
          l.solid.add(one.solid, place([(q * L) / 4, 0, 0]));
        }
        return l;
      },
    },
  ],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.6),
      h = (num(v, "thick") / 2) * s,
      big = num(v, "size") * s,
      n = Math.max(2, Math.round((num(v, "tall") * s) / (H * big))),
      high = n * H * big,
      unit = Math.max(L * big, h * 2.1),
      r = dice(site.seed * 41 + 3),
      run = runOf(site, world, { least: unit * 5.5, apart: Math.max(0.22, unit * 1.4) }),
      lid = str(v, "lid"),
      ragged = lid === "none" ? num(v, "ragged") : 0,
      step = num(v, "step"),
      /* 一边塌得多，一边塌得少，才像旧墙 */
      ends = r() < 0.5 ? [1.25, 0.5] : [0.5, 1.25],
      vaults = (site.holes ?? []).map((q) => vaultOf(q, high, s)),
      all = layWall({
        run,
        world,
        h,
        high,
        rows: Array.from({ length: n }, (_, i) => (i + 1) / n),
        width: () => unit,
        bond: true,
        uneven: 0,
        top: (d, at, leg) => {
          const long = run.legs[leg].length,
            fall = ends[at < long / 2 ? 0 : 1] * step * n * 0.62,
            /* 掉砖的地方：一段一段的，不是到处都是豁口 */
            hole = Math.max(0, valueNoise(at / (unit * 2.6) + 7, leg * 3.3, site.seed + 5) - 0.47) * 6.4;
          return Math.max(
            Math.min(n, 1.6),
            n + 0.3 - Math.max(0, fall * (1 - d / (unit * (1.2 + fall * 0.62)))) - hole * ragged,
          );
        },
        seed: site.seed * 131 + 7,
        gone: site.gone,
        vaults,
      }),
      cells = str(v, "lace") === "lace" && n > 3 ? pierce(all, n) : all,
      own: Piece[] = [],
      loose = num(v, "loose"),
      mixed = num(v, "mixed"),
      puts = cells.map((c) => {
        const q = dice(c.luck),
          tall = c.y1 - c.y0,
          y = (c.y0 + c.y1) / 2 - world.height(c.x, c.z),
          /* 大多数差不多，偶尔一块焦的、一块粉的 */
          odd = q(),
          k = (0.95 + 0.07 * c.high) * (1 + (q() - 0.5) * 0.16 * mixed) * (odd < 0.12 * mixed ? 0.86 : 1),
          warm = (q() - 0.5) * 0.12 * mixed,
          tint: [number, number, number] = [k * (1 + warm * 0.4), k * (1 - warm * 0.3), k * (1 - warm)];
        if (c.row < 0)
          return {
            piece: CAP,
            m: along([c.x, y, c.z], c.tx, c.tz, { scale: [c.w / 0.24, tall / 0.044, c.w / 0.24] }),
            tint: q.of(0.96, 1.04),
          };
        if (c.skew) {
          const { cuts, key } = c.skew,
            half: [number, number, number] = [c.w / 2, (H * big) / 2, h],
            seed = (c.luck % 3) + 2;
          own.push({
            key: `brick-wall|${key}|${half.map((x) => x.toFixed(3))}|${seed}|${looks(v)}`,
            make: (detail) => brick(v, half, seed, detail, { planes: cuts }),
          });
          /* 拐角在墙头上高出来的那一点不要，砖都一样厚 */
          return {
            piece: FIRST + own.length - 1,
            m: along([c.x, y - (tall - H * big) / 2, c.z], c.tx, c.tz, { scale: [1, 1, 1] }),
            tint,
          };
        }
        const i = kindFor(c),
          out = q() < loose * 0.3 ? q.of(0.004, 0.013) * (q() < 0.5 ? -1 : 1) * big : 0;
        return {
          piece: i,
          m: along([c.x - c.tz * out, y, c.z + c.tx * out], c.tx, c.tz, {
            rise: c.rise + (c.top || c.free[0] || c.free[1] ? (q() - 0.5) * 0.05 * loose : 0),
            yaw: (q() - 0.5) * 0.03 * loose,
            scale: [c.w / KINDS[i].w, tall / H, (h * c.thick) / HALF],
          }),
          tint,
        };
      }),
      green = coverWall(
        {
          run,
          cells,
          world,
          h,
          amount: num(v, "climb"),
          look: vineLook(v, 0.09 * within(s, 0.85, 1.3)),
          seed: site.seed,
          vaults,
        },
        FIRST + own.length,
      );
    /* 墙头：每一块没有东西压着的砖上，盖一截石板或者两块竖砖，跟着台阶一级级走 */
    const lids =
      lid === "none"
        ? []
        : cells
            .filter((c) => c.top && c.row >= 0)
            .map((c) => {
              const q = dice(c.luck + 5),
                up = lid === "slab" ? 0.02 * big : L * 0.24 * big;
              return {
                piece: lid === "slab" ? LID + (c.luck % 2) : LID + 2,
                m: along([c.x, c.y1 + up - 0.002 - world.height(c.x, c.z), c.z], c.tx, c.tz, {
                  rise: c.rise,
                  scale: [(c.w * (c.skew ? 1.02 : 1)) / L, big, (h * c.thick) / HALF],
                }),
                tint: q.of(0.95, 1.05),
              };
            });
    const under = underWall(all, h),
      arches = vaults.map((q) =>
        vaultPiece(q, { half: h, tone: toneOf(v), gap: str(v, "mortar"), brick: true, seed: site.seed }),
      ),
      first = FIRST + own.length + green.own!.length;
    return {
      puts: [...puts, ...lids, ...green.puts, ...vaults.map((q, i) => vaultPut(q, first + i))],
      own: [...own, ...green.own!, ...arches],
      skirt: { posts: run.nodes, gaps: vaults.map((q) => vaultMouth(q, h)) },
      ...under,
    };
  },
};

export default brickWall;
