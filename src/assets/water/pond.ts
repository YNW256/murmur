import { dice } from "../../engine/kit/clay";
import { num, str, type Asset, type Foot, type Pool, type Put } from "../../engine/things/types";
import { RIM } from "../../engine/water/basin";
import { rockInkOf, rockInks } from "../stones/rock";
import { woodInk } from "../houses/wall";
import { BANKS, dressBank, guest, outline } from "./banks";
import { bag, choice } from "./bridgework";
import { lily } from "./lily";
import { lotus } from "./lotus";
import { banks, bedKnobs, cobble, cobbles, lookKnobs, lookOf, poolFeet, tuckIn } from "./shore";

/** 几种形状：一串圆的中心和大小，中心按半径 1 算 */
const SHAPES: [string, string][] = [
  ["bean", "豆子"],
  ["round", "圆的"],
  ["gourd", "葫芦"],
  ["moon", "月牙"],
  ["clover", "三瓣"],
];
type Bead = { x: number; z: number; r: number };
/** 从 a 到 b 匀匀地排几个圆 */
const chain = (a: Bead, b: Bead, n: number): Bead[] =>
  Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, r: a.r + (b.r - a.r) * t };
  });
/** 除了豆子以外的几种。半径 1 是和豆子差不多大的一塘水；k 是多长 */
const shaped = (kind: string, k: number, r: ReturnType<typeof dice>): Bead[] => {
  if (kind === "round")
    return [{ x: 0, z: 0, r: 1 }, ...chain({ x: -0.07, z: 0.03, r: 0.96 }, { x: 0.08, z: 0, r: 0.97 }, 3)];
  if (kind === "gourd") {
    const far = 0.62 * k;
    return [
      ...chain({ x: -0.42, z: 0, r: 0.78 }, { x: -0.3, z: 0, r: 0.74 }, 2),
      ...chain({ x: -0.1, z: 0.02, r: 0.5 }, { x: far * 0.6, z: 0.08, r: 0.4 }, 4),
      { x: far + 0.08, z: 0.12, r: 0.52 },
    ];
  }
  if (kind === "moon") {
    const wide = 0.86 * Math.sqrt(k),
      n = 11;
    return Array.from({ length: n }, (_, i) => {
      const t = (i / (n - 1)) * 2 - 1,
        a = t * 1.32;
      return { x: Math.sin(a) * wide, z: (Math.cos(a) - 0.62) * wide, r: 0.5 * (1 - 0.52 * t * t) };
    });
  }
  /* 三瓣：三个大小不一的圆，从中间连出去 */
  return [0, 1, 2].flatMap((i) => {
    const a = i * 2.094 + r.of(-0.15, 0.15),
      far = [0.52, 0.46, 0.5][i],
      R = [0.6, 0.48, 0.54][i];
    return chain({ x: 0, z: 0, r: 0.52 }, { x: Math.cos(a) * far, z: Math.sin(a) * far, r: R }, 4);
  });
};

/** 水塘：一汪静水。形状有豆子、葫芦、月牙，岸有石头围的、砌的、打木桩的、铺木栈的，水里还能长睡莲 */
export const pond: Asset = {
  id: "pond",
  name: "水塘",
  group: "water",
  place: "point",
  span: 0.6,
  knobs: [
    choice("shape", "形状", SHAPES, "bean", ["bean", "round", "gourd", "moon", "clover"]),
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 1,
      max: 2.4,
      step: 0.05,
      at: 1.35,
      u: "倍",
      d: 2,
      roam: [1.05, 1.75],
    },
    { t: "num", key: "bend", name: "多弯", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: [0.05, 0.75] },
    choice("bank", "岸", [...BANKS, ["deck", "半边木栈"]], "few", [
      "few",
      "ring",
      "ring",
      "sand",
      "grass",
      "stakes",
      "kerb",
      "deck",
    ]),
    choice(
      "inside",
      "水里长什么",
      [
        ["none", "没有"],
        ["lily", "睡莲"],
        ["lotus", "荷花"],
        ["rocks", "露头的石头"],
      ],
      "none",
      ["none", "lily", "lily", "lotus", "rocks"],
    ),
    ...bedKnobs(0.16, 0.02),
    {
      zone: "whole",
      t: "num",
      key: "sides",
      name: "岸边的石头",
      min: 0,
      max: 10,
      step: 1,
      at: 4,
      u: "块",
      d: 0,
    },
    ...rockInks().map((k) => ({ ...k, zone: "whole" as const, more: true })),
    ...lookKnobs(),
  ],
  sown: banks,
  staging: {
    as: ["water"],
    mood: ["garden", "valley", "farm", "village", "wild", "east", "camp"],
    wide: 0.75,
  },
  pieces: () => [],
  lay(site, v, world) {
    const r = dice(site.seed * 53 + 3),
      [ax, az] = site.points[0],
      long = num(v, "long"),
      n = 9,
      /* 总面积不变：越长越窄 */
      R0 = site.r / Math.sqrt(long),
      half = R0 * (long - 1) * 1.4,
      bend = (r() < 0.5 ? -1 : 1) * num(v, "bend") * half * r.of(0.7, 1.2),
      fat = [r.of(0.82, 1.12), r.of(0.9, 1.08), r.of(0.78, 1.1)],
      c = Math.cos(site.yaw),
      s = Math.sin(site.yaw),
      shape = str(v, "shape"),
      flip = r.at(77) < 0.5 ? -1 : 1,
      beans = Array.from({ length: n }, (_, i) => {
        const t = (i / (n - 1)) * 2 - 1,
          x = t * half,
          z = bend * (0.4 - t * t),
          k = t < 0 ? fat[1] + (fat[0] - fat[1]) * -t : fat[1] + (fat[2] - fat[1]) * t;
        return { x: ax + x * c + z * s, z: az - x * s + z * c, r: R0 * k };
      }),
      drawn =
        shape === "bean"
          ? beans
          : shaped(shape, long / 1.35, dice(site.seed * 7 + 1)).map((b) => {
              const [x, z] = [b.x * site.r * 0.98 * flip, b.z * site.r * 0.98];
              return { x: ax + x * c + z * s, z: az - x * s + z * c, r: b.r * site.r * 0.98 };
            }),
      tuck = tuckIn(drawn, ax, az, world),
      [cx, cz] = [ax + tuck.dx, az + tuck.dz],
      R = R0 * tuck.k,
      beads = drawn.map((b) => ({
        x: cx + (b.x - ax) * tuck.k,
        z: cz + (b.z - az) * tuck.k,
        r: b.r * tuck.k,
      })),
      ragged = num(v, "ragged"),
      pool: Pool = {
        beads,
        flow: 0,
        deep: num(v, "deep"),
        low: num(v, "low"),
        ragged,
        look: lookOf(v),
        seed: site.seed,
      },
      bank = str(v, "bank"),
      stone = rockInkOf(v),
      { own, use } = bag(),
      rocks = cobbles("pond", stone),
      feet: Foot[] = poolFeet(beads, Math.max(num(v, "bare"), bank === "sand" ? 0.15 : 0), ragged, world),
      puts: Put[] = [],
      sides = bank === "few" ? num(v, "sides") : 0;
    /* 石头两三块一堆，压在岸线上，不是匀匀地围一圈 */
    const turn = r() * Math.PI * 2;
    let a = turn;
    for (let i = 0; i < sides; i++) {
      const lead = i % 3 === 0;
      a += lead ? r.of(1.6, 2.4) : r.of(0.3, 0.42);
      /* 从中心往外走到岸 */
      const dx = Math.cos(a),
        dz = Math.sin(a);
      let far = 0;
      for (const b of beads) {
        const along = (b.x - cx) * dx + (b.z - cz) * dz,
          off = (b.x - cx) * dz - (b.z - cz) * dx;
        if (Math.abs(off) < b.r) far = Math.max(far, along + Math.sqrt(b.r * b.r - off * off));
      }
      if ((world.edge?.(cx + dx * far, cz + dz * far) ?? 9) < RIM) continue;
      const size = Math.min(0.24, R * (lead ? r.of(0.34, 0.44) : r.of(0.14, 0.24))),
        o = cobble(
          cx + dx * (far + size * 0.1),
          cz + dz * (far + size * 0.1),
          size,
          site.seed * 61 + i,
          0.07,
          false,
        );
      puts.push({ ...o.put, piece: use(rocks[o.put.piece]) });
      feet.push({ ...o.foot, clear: 1, bare: 0.02 });
    }
    const made = dressBank({
        kind: bank,
        shores: bank === "few" ? [] : outline(beads),
        seed: site.seed,
        k: Math.min(1.25, Math.max(0.75, Math.sqrt(R / 0.52))),
        stone,
        wood: woodInk("#b08a68"),
        world,
        use,
      }),
      inside = str(v, "inside"),
      /* 水里最宽敞的地方：长在它的一侧，别的地方留给水 */
      open = beads.reduce((a, b) => (b.r > a.r ? b : a)),
      q = r.at(90) * 6.283,
      at = (far: number, turn: number): [number, number] => [
        open.x + Math.cos(q + turn) * open.r * far,
        open.z + Math.sin(q + turn) * open.r * far,
      ];
    puts.push(...made.puts);
    feet.push(...made.feet);
    if (inside === "lily" || inside === "lotus") {
      const g = guest(
        inside === "lily" ? lily : lotus,
        { points: [at(0.42, 0)], r: open.r * (inside === "lily" ? 0.44 : 0.62), seed: site.seed + 5, yaw: q },
        inside === "lily"
          ? { pads: 6, blooms: 2, petal: ["#fff3ee", "#f7b9c6", "#fbe6a2"][site.seed % 3] }
          : { floats: 2, stands: 3 },
        world,
        use,
      );
      puts.push(...g.puts);
    }
    if (inside === "rocks")
      for (const [i, [far, turn, size]] of [
        [0.4, 0, 0.115],
        [0.62, 0.42, 0.07],
        [0.45, 2.7, 0.085],
      ].entries()) {
        const [x, z] = at(far, turn),
          o = cobble(x, z, size * Math.sqrt(open.r / 0.5), site.seed * 97 + i, num(v, "deep") * 0.85);
        puts.push({ ...o.put, piece: use(rocks[o.put.piece]) });
        feet.push(o.foot);
      }
    return { puts, feet, blocks: made.blocks, skirt: { spots: made.spots }, pools: [pool], own };
  },
};

export default pond;
