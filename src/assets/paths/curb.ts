import { dice, lump, place, smooth } from "../../engine/kit/clay";
import type { Block, Foot, Laid, Piece, Put, Values } from "../../engine/things/types";
import { num, on, str, type Asset } from "../../engine/things/types";
import { valueNoise } from "../../engine/random";
import { PEBBLE_TINTS, ring, rockInkOf, rockInks } from "../stones/rock";
import { brimKnob, brimmed, curbStone } from "./brim";
import { brinks } from "./brink";
import { strayFeet, strays } from "../../engine/things/fray";
import { angular, bedded, setting, sunk, type Soil } from "./sunk";
import { verge } from "./sprout";
import { bed, fits, luckOf, Shelf, track } from "../../engine/things/track";
import { tread } from "./tread";

const KINDS = 10,
  FLATS = 6,
  /** 公用的零件一共几种 */ ALL = KINDS + FLATS * 2;
const soilOf = (v: Values): Extract<Soil, "sand" | "loam"> => (str(v, "earth") === "sand" ? "sand" : "loam");
/** 埋在路上的扁石头从上往下看的样子：横着长，像被踩平了 */
const flatOf = (i: number) => {
  const r = dice(i * 59 + 21);
  return angular(ring(7 + (i % 3), 0.1 * r.of(1, 1.2), 0.066 * r.of(0.85, 1.15), 0.2, r), r, 0.5);
};
/** 埋得深，露出来的不到一半，多半一头和土一样平 */
const flatBed = (i: number) =>
  bedded(flatOf(i), {
    high: 0.026,
    years: 0.7,
    seed: i * 17 + 3,
    show: 0.009 + 0.006 * ((i * 0.618) % 1),
    lean: 1.1,
  });
/**
 * 泥土路：踩出来的土路，偶尔埋着一块踩平的扁石头，挨着它长一撮草；草一撮一撮地从两边伸到土上来。
 * 有的有两道车轮印，有的两边零零落落压着几溜矮石头
 */
export const curb: Asset = {
  id: "curb-stones",
  name: "泥土路",
  group: "path",
  place: "line",
  span: 0.34,
  knobs: [
    {
      t: "sel",
      key: "side",
      name: "摆在哪",
      at: "both",
      options: [
        ["both", "两边"],
        ["left", "左边"],
        ["right", "右边"],
        ["middle", "就沿着笔迹"],
      ],
    },
    {
      ...brimKnob(
        ["none", "cobble", "stone", "log", "teeth"],
        ["none", "none", "none", "cobble", "cobble", "stone"],
        "cobble",
      ),
      name: "用什么围",
    },
    {
      t: "num",
      key: "size",
      name: "石头多大",
      min: 0.03,
      max: 0.18,
      step: 0.005,
      at: 0.075,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.055, 0.1],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.2, 0.8],
    },
    {
      t: "num",
      key: "gap",
      name: "隔多远",
      min: 0,
      max: 3,
      step: 0.05,
      at: 0.05,
      u: "倍",
      d: 2,
      roam: [0, 0.5],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.8,
      step: 0.05,
      at: 0.85,
      u: "倍",
      d: 2,
      roam: [0.65, 1.3],
    },
    {
      t: "num",
      key: "messy",
      name: "摆得多歪",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [0.15, 0.7],
    },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.2, 0.9],
    },
    {
      t: "num",
      key: "broken",
      late: true,
      name: "断开多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.3, 0.7],
    },
    {
      t: "sel",
      key: "earth",
      late: true,
      name: "什么土",
      at: "loam",
      options: [
        ["loam", "泥土"],
        ["sand", "沙土"],
      ],
      roam: ["loam", "loam", "loam", "sand"],
    },
    {
      t: "num",
      key: "flats",
      late: true,
      name: "埋着的扁石",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0.2, 0.8],
    },
    {
      t: "num",
      key: "ruts",
      late: true,
      name: "车轮印",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0,
      d: 2,
      roam: [-0.7, 1],
    },
    {
      t: "num",
      key: "grit",
      late: true,
      name: "细沙粒",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.2, 0.4],
    },
    { t: "tog", key: "soil", name: "中间露土", at: true },
    { t: "tog", key: "ends", name: "两头也围上", at: false },
    ...rockInks(),
  ],
  sown: verge,
  staging: { as: ["path"], mood: ["garden", "village", "farm", "camp", "valley"], wide: 0.4 },
  pieces: (v) => [
    ...Array.from({ length: KINDS }, (_, i): Piece => ({
      key: `curb|${i}|${num(v, "tall")}|${soilOf(v)}|${JSON.stringify(rockInkOf(v))}`,
      flat: true,
      make: (detail) => curbStone(i, num(v, "tall"), rockInkOf(v), detail, soilOf(v)),
    })),
    /* 埋在路上的几块扁石头：半长做成一分米，多半在土里 */
    ...Array.from({ length: FLATS }, (_, i): Piece => ({
      key: `curb-flat|${i}|${soilOf(v)}|${JSON.stringify(rockInkOf(v))}`,
      flat: true,
      make(detail) {
        const l = lump(),
          r = dice(i * 77 + 9);
        sunk(l.solid, {
          outline: flatOf(i),
          bed: flatBed(i),
          years: 0.7,
          ink: rockInkOf(v),
          soil: soilOf(v),
          seed: i + 31,
          detail,
          lit: r.of(-0.9, 0.3),
          warm: r.of(-0.6, 1),
        });
        return l;
      },
    })),
    ...Array.from({ length: FLATS }, (_, i) => setting(`curb|${i}`, flatOf(i), flatBed(i))),
  ],
  lay(site, v, world) {
    const t = track(site, { round: site.r * 0.5, least: 0 }),
      side = str(v, "side"),
      size = num(v, "size"),
      puts: Put[] = [],
      feet: Foot[] =
        on(v, "soil") && side !== "middle" ? bed(t, site.r * 0.97, site.seed, { ragged: 0.3 }) : [],
      blocks: Block[] = [],
      shelf = new Shelf<{ x: number; z: number; r: number }>(size * 4),
      messy = num(v, "messy"),
      hue = num(v, "hue"),
      /** 收了尾的那一头，再散几颗小石头 */
      scatter = () => {
        if (!on(v, "soil") || side === "middle") return;
        for (const p of strays(t, site.r, site.seed, world, { many: 6, size: size * 0.95 })) {
          puts.push({
            piece: Math.floor(p.luck() * KINDS),
            m: place([p.x, -0.012 * p.far, p.z], p.yaw, p.size * 10),
            lie: true,
            tint: p.luck.of(0.94, 1.05),
          });
          feet.push(...strayFeet([p]));
          blocks.push({ t: "ball", x: p.x, y: 0, z: p.z, r: p.size * 0.9 });
        }
      },
      /** 中间的土路：车辙、踩深踩浅的一片片、砂砾；断在地块边上的那一头，露出来的断面 */
      earth = (): Pick<Laid, "puts" | "own" | "skirt"> => {
        if (!on(v, "soil") || side === "middle") return { puts: [], own: [] };
        const cut = brinks(t, site.r * 0.97, site.seed, world, rockInkOf(v)),
          paint = tread(t, site, world, ALL + cut.length, {
            half: site.r,
            soil: 1,
            earth: soilOf(v),
            ruts: num(v, "ruts"),
            worn: 0.6,
            grit: num(v, "grit"),
            chips: 2.2 * num(v, "grit"),
          }),
          flats: Put[] = [],
          tufts: { x: number; z: number; k: number }[] = [],
          ruts = num(v, "ruts");
        /* 偶尔一块扁石头半埋在土里，挨着它长一小撮草 */
        for (let i = 0; (i + 0.5) * 0.2 < t.length; i++) {
          const r = luckOf(site.seed + 71, i),
            /* 三五块挤在一处，隔一大截再有 */ here = smooth(
              0.38,
              0.62,
              valueNoise(i * 0.31, site.seed * 0.7, 37),
            );
          if (r() > num(v, "flats") * 1.5 * here) continue;
          const p = t.at((i + r()) * 0.2, r.of(-0.62, 0.62) * site.r),
            k = r.of(0.55, 1.5),
            yaw = Math.atan2(-p.dz, p.dx) + Math.PI / 2 + r.of(-0.5, 0.5),
            /* 只放大缩小占地，高矮不动：缩矮了会被路面的颜料盖上一圈 */ m = place([p.x, 0, p.z], yaw, [
              k,
              1,
              k,
            ]),
            n = Math.floor(r() * FLATS);
          if (p.s > t.length || !fits(world, p.x, p.z, 0.12)) continue;
          /* 挤在一处也不叠着 */
          if (tufts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.15 * k + 0.05)) continue;
          flats.push(
            { piece: KINDS + n, m, lie: true, tint: r.of(0.96, 1.04) },
            { piece: KINDS + FLATS + n, m, lie: true },
          );
          const a = r() * 6.28;
          tufts.push({
            x: p.x + Math.cos(a) * 0.105 * k,
            z: p.z + Math.sin(a) * 0.09 * k,
            k: r.of(0.32, 0.6),
          });
        }
        /* 两道车轮印中间没人踩，零星冒几撮草；路边的草也一撮一撮地伸到土上来 */
        for (let i = 0; i * 0.09 < t.length; i++) {
          const r = luckOf(site.seed + 72, i),
            middle = t.at((i + r()) * 0.09, r.of(-0.12, 0.12) * site.r);
          if (middle.s < t.length && ruts > 0.15 && r() < 0.34 && fits(world, middle.x, middle.z, 0.02))
            tufts.push({ x: middle.x, z: middle.z, k: r.of(0.22, 0.5) });
          for (const side of [-1, 1]) {
            const p = t.at((i + r()) * 0.09, side * site.r * r.of(0.8, 1.08)),
              thick = valueNoise((i * 0.09) / 0.4 + side * 9, site.seed * 0.7, 21);
            if (p.s < t.length && r() < smooth(0.35, 0.75, thick) * 0.8 && fits(world, p.x, p.z, 0.02))
              tufts.push({ x: p.x, z: p.z, k: r.of(0.3, 0.75) });
          }
        }
        return {
          puts: [...cut.map((b, i) => ({ piece: ALL + i, m: b.m })), ...paint.puts, ...flats],
          own: [...cut.map((b) => b.piece), ...paint.own],
          skirt: { spots: tufts },
        };
      },
      dot = t.length < 0.05,
      step = 0.012,
      /* 要摆石头的线，一条一条来：每条都从起笔那头往前排，各有各的随机数，路变长只在头上添石头 */
      rims: { x: number; z: number; yaw: number; /** 朝外 */ nx: number; nz: number }[][] = [],
      cap = (x: number, z: number, from: number, sweep: number) => {
        const n = Math.ceil((site.r * Math.abs(sweep)) / step);
        rims.push(
          Array.from({ length: n + 1 }, (_, i) => {
            const a = from + (sweep * i) / n;
            return {
              x: x + Math.cos(a) * site.r,
              z: z + Math.sin(a) * site.r,
              yaw: -a + Math.PI / 2,
              nx: Math.cos(a),
              nz: Math.sin(a),
            };
          }),
        );
      },
      edge = (q: number) =>
        rims.push(
          Array.from({ length: Math.floor(t.length / step) + 1 }, (_, i) => {
            const p = t.at(i * step, q),
              k = Math.sign(q);
            return { x: p.x, z: p.z, yaw: Math.atan2(-p.dz, p.dx), nx: -p.dz * k, nz: p.dx * k };
          }),
        );
    /* 不是圆石的：一截一截照着路排，用的是几种路共用的那套 */
    const kind = str(v, "brim");
    if (kind !== "cobble" && !dot) {
      scatter();
      const dirt = earth();
      return brimmed({ puts: [...puts, ...dirt.puts], own: dirt.own, feet, blocks, skirt: dirt.skirt }, ALL, {
        kind,
        t,
        half: site.r,
        site,
        world,
        stone: rockInkOf(v),
        lines: { both: undefined, left: [-site.r], right: [site.r], middle: [0] }[side],
      });
    }
    /* 路的两边；只点了一下就是一圈 */
    const [first, last] = [t.steps[0], t.steps[t.steps.length - 1]];
    if (side === "middle") edge(0);
    else if (dot) cap(first.x, first.z, 0, 6.2832);
    else {
      if (side !== "left") edge(site.r);
      if (side !== "right") edge(-site.r);
      if (on(v, "ends") && side === "both") {
        cap(first.x, first.z, Math.atan2(-first.dx, first.dz), -Math.PI);
        cap(last.x, last.z, Math.atan2(last.dx, -last.dz), -Math.PI);
      }
    }
    /* 一溜一溜的：有的地方挤着三五颗，有的地方一颗也没有，让给草 */
    const gone = num(v, "broken"),
      here = (x: number, z: number) => valueNoise(x * 2.7 + 5, z * 2.7 + 2, site.seed + 67);
    rims.forEach((rim, line) => {
      /* 有大有小：多半是小的，隔几颗一块大的 */
      const next = (n: number) =>
        size * (1 + (luckOf(site.seed + 61, line, n)() ** 1.6 * 1.7 - 0.7) * num(v, "vary"));
      let n = 0,
        wide = next(0);
      rim.forEach((p, i) => {
        const luck = luckOf(site.seed + 62, line, i),
          /* 往草里挪一点：外侧那半边让草盖着 */
          off = size * (0.12 + (luck() - 0.4) * 0.7 * messy),
          x = p.x + p.nx * off,
          z = p.z + p.nz * off;
        /* 落进路面里的不摆：自己交叉的地方、急弯的里侧，两条边会伸进路中间 */
        if (side !== "middle" && t.away(x, z).d < site.r - size * 0.4) return;
        if (
          shelf.near(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < (q.r + wide) * (1.04 + num(v, "gap")))
        )
          return;
        if (!fits(world, x, z, wide)) return;
        shelf.add({ x, z, r: wide });
        const r = luckOf(site.seed + 63, line, n),
          k = wide * 10 * smooth(gone * 0.62 - 0.12, gone * 0.62 + 0.1, here(x, z)) ** 0.5;
        wide = next(++n);
        if (k < size * 5.5) return;
        const yaw = p.yaw + (r() - 0.5) * 0.9 * messy,
          c = r.pick(PEBBLE_TINTS),
          far = k / 10;
        puts.push({
          piece: Math.floor(r() * KINDS),
          m: place([x, 0, z], yaw + (r() < 0.5 ? Math.PI : 0), [k, Math.min(1, k) * r.of(0.85, 1.12), k]),
          lie: true,
          tint: c.map((w) => (1 + (w - 1) * hue) * r.of(0.97, 1.03)) as [number, number, number],
        });
        /* 只占住朝路的那大半边，外侧的草照样长到石头跟前 */
        feet.push({
          x: x - p.nx * far * 0.2,
          z: z - p.nz * far * 0.2,
          rx: far * 0.95,
          rz: far * 0.7,
          yaw,
          /* 石头上不许戳出草尖，草从旁边搭上来 */ firm: true,
          bare: 0.004,
          trim: 0.3,
          dark: 0.2,
        });
        blocks.push({ t: "ball", x, y: -far * 0.6, z, r: far * 0.95 });
      });
    });
    scatter();
    const dirt = earth();
    return { puts: [...puts, ...dirt.puts], own: dirt.own, feet, blocks, skirt: dirt.skirt };
  },
};

export default curb;
