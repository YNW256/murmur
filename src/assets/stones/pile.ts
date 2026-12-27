import { dice, lump, place } from "../../engine/kit/clay";
import { stoneBlock } from "../../engine/kit/stone";
import { num, type Asset, type Put } from "../../engine/things/types";
import { hew, PEBBLE_TINTS, rockInkOf, rockInks, rockLook } from "./rock";

/** 碎石堆：一把大大小小的圆石堆在一起，边上滚出去几颗 */
export const pile: Asset = {
  id: "stone-pile",
  name: "碎石堆",
  group: "stone",
  place: "point",
  span: 0.36,
  knobs: [
    { t: "num", key: "count", name: "几颗", min: 4, max: 60, step: 1, at: 17, d: 0, roam: [8, 30] },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.35],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.25, 0.95],
    },
    {
      t: "num",
      key: "heap",
      name: "堆得多高",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.15, 0.95],
    },
    { t: "num", key: "round", name: "多圆", min: 8, max: 30, step: 1, at: 15, d: 0, roam: [10, 25] },
    {
      t: "num",
      key: "hue",
      name: "颜色差多少",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.3, 1.4],
    },
    { t: "num", key: "stray", name: "滚出去几颗", min: 0, max: 12, step: 1, at: 3, d: 0, roam: [0, 7] },
    ...rockInks(),
  ],
  staging: { as: ["far", "near"], mood: ["farm", "camp", "valley", "coast", "ruin"], wide: 0.35, most: 2 },
  sown: { many: 1.1, tall: 0.9 },
  pieces: (v) => [
    ...Array.from({ length: 10 }, (_, i) => ({
      key: `pile|${i}|${JSON.stringify(v)}`,
      /* 都做成半径一分米大小，摆的时候再缩 */
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 113 + 3),
          cuts = num(v, "round");
        hew(
          stoneBlock({
            size: [0.1 * r.of(0.95, 1.12), 0.15 * r.of(0.85, 1.05), 0.09 * r.of(0.92, 1.08)],
            cuts: detail === 2 ? Math.min(cuts, 10) : cuts,
            uneven: 0.12,
            seed: i * 37 + 5,
            sunk: 0.18,
          }),
          {
            ...rockLook(rockInkOf(v), {
              height: 0.17,
              seed: i,

              round: 0.55,
            }),
            /* 码在上头的，从低处看得见底 */ hideBelow: detail < 2 ? undefined : 1,
          },
          l.solid,
        );
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 61 + 31),
      [x, z] = site.points[0],
      s = site.r / 0.36,
      puts: Put[] = [],
      count = num(v, "count"),
      heap = num(v, "heap"),
      vary = num(v, "vary"),
      unit = 0.066 * num(v, "size") * Math.sqrt(18 / Math.max(10, count)),
      balls = Array.from({ length: count }, () => ({
        x: 0,
        y: 0,
        z: 0,
        r: unit * (1 + vary * (r() ** 1.5 * 1.1 - 0.4)),
      })).sort((a, b) => b.r - a.r),
      /* 大的垫底，小的往上码：一层比一层少 */
      left = [...balls],
      layers: (typeof balls)[] = [];
    for (let share = 1 - 0.55 * heap; left.length;) {
      const n = heap < 0.05 ? left.length : Math.max(1, Math.ceil(left.length * share));
      layers.push(left.splice(0, n));
      if (layers.length > 5) layers[5].push(...left.splice(0));
    }
    layers.forEach((l, k) => {
      l.forEach((b, i) => {
        const a = i * 2.4 + r();
        b.x = Math.cos(a) * unit * Math.sqrt(i) * 1.1;
        b.z = Math.sin(a) * unit * Math.sqrt(i) * 1.1;
      });
      /* 同一层里互相推开，再往中间收，收成紧紧的一团 */
      for (let t = 0; t < 40; t++)
        for (const b of l) {
          b.x *= 0.985;
          b.z *= 0.985;
          for (const c of l) {
            if (c === b) continue;
            const dx = b.x - c.x,
              dz = b.z - c.z,
              d = Math.hypot(dx, dz) || 1e-4,
              over = (b.r + c.r) * 0.96 - d;
            if (over > 0) {
              b.x += (dx / d) * over * 0.5;
              b.z += (dz / d) * over * 0.5;
            }
          }
        }
      /* 架在下面一层的哪几颗上 */
      if (k)
        for (const b of l)
          for (const c of layers[k - 1]) {
            const d = Math.hypot(b.x - c.x, b.z - c.z),
              t = (b.r + c.r) * 0.93;
            if (d < t) b.y = Math.max(b.y, c.y + Math.sqrt(t * t - d * d) * 0.7);
          }
    });
    const wide = Math.max(...balls.map((b) => Math.hypot(b.x, b.z) + b.r)),
      hue = num(v, "hue"),
      drop = (b: { x: number; y: number; z: number; r: number }, tip: number) => {
        const t = r.pick(PEBBLE_TINTS),
          k = b.r * s * 10;
        puts.push({
          piece: Math.floor(r() * 10),
          m: place(
            [x + b.x * s, (b.y - b.r * 0.12) * s, z + b.z * s],
            r() * 6.28,
            [k, k * r.of(0.85, 1), k],
            r.of(-tip, tip),
            r.of(-tip, tip),
          ),
          tint: t.map((c) => (1 + (c - 1) * hue) * r.of(0.97, 1.03)) as [number, number, number],
        });
      };
    for (const b of balls) drop(b, b.y ? 0.3 : 0.12);
    for (let i = 0; i < num(v, "stray"); i++) {
      const a = r() * 6.283,
        far = wide * r.of(1.05, 1.35);
      drop({ x: Math.cos(a) * far, y: 0, z: Math.sin(a) * far, r: unit * r.of(0.35, 0.65) }, 0.1);
    }
    const R = wide * s,
      feet = [{ x, z, rx: R * 0.95, rz: R * 0.95, bare: 0.09, trim: 0.6, dark: 0.4 }];
    return {
      puts,
      feet,
      blocks: [{ t: "ball" as const, x, y: 0, z, r: R * 0.9 }],
    };
  },
};

export default pile;
