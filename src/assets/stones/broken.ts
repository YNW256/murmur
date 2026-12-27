import * as T from "three";
import { dice, lump, place, type Dice, type V3 } from "../../engine/kit/clay";
import { carve, stretch, type Cut } from "../../engine/kit/stone";
import { num, type Asset } from "../../engine/things/types";
import { askew, hew, hull, moved, ring, rockInkOf, rockInks, rockLook, shave } from "./rock";
import { pals, RUGGED } from "./settle";

/**
 * 一片板岩：四五条直直的边，顶上斜着断开。m 是它在这一堆里怎么站；
 * 埋进土里的那一截先切掉，土面以下只留一点
 */
const shard = (half: V3, slant: number, m: T.Matrix4, r: Dice, chips: number, seed: number) => {
  const o = ring(6, 1.12, 1.12, 0.12, r),
    box: V3 = [1.05, 1.1, 1.05],
    cuts: Cut[] = o.map((a, i) => {
      const b = o[(i + 1) % o.length],
        n = new T.Vector3(b[1] - a[1], 0, a[0] - b[0]).normalize();
      return { n, d: Math.abs(n.x * a[0] + n.z * a[1]) - r() * 0.06 };
    });
  for (const c of cuts) c.n.setY(r.of(0.02, 0.12)).normalize();
  cuts.push({ n: askew(new T.Vector3(0, 1, 0), slant, r() * 6.28), d: 0.86 });
  const e = m.clone().multiply(new T.Matrix4().makeScale(...half)).elements,
    n = new T.Vector3(-e[1], -e[5], -e[9]),
    long = n.length();
  cuts.push({ n: n.divideScalar(long), d: (e[13] + 0.05) / long });
  return moved(stretch(shave(carve(box, cuts), cuts, box, chips, 0.05, seed), half), m);
};
/** 断石：一片高的斜插着，一片矮的倒向另一边，断口是斜的，旁边散着碎块 */
export const broken: Asset = {
  id: "broken-stone",
  name: "断石",
  group: "stone",
  place: "point",
  span: 0.42,
  knobs: [
    { t: "num", key: "count", name: "几片", min: 1, max: 5, step: 1, at: 2, d: 0, roam: [1.6, 4.4] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.3,
      step: 0.05,
      at: 0.6,
      u: "米",
      d: 2,
      roam: [0.42, 0.85],
    },
    {
      t: "num",
      key: "thick",
      name: "多厚",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.35],
    },
    {
      t: "num",
      key: "tilt",
      name: "斜多少",
      min: 0,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.5, 1.25],
    },
    {
      t: "num",
      key: "slant",
      name: "断口多斜",
      min: 0,
      max: 0.9,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.15, 0.85],
    },
    ...RUGGED({ cuts: 26, chips: 22 }).filter((k) => k.key === "chips"),
    { t: "num", key: "pals", name: "旁边几块碎的", min: 0, max: 4, step: 1, at: 2, d: 0, roam: [0.6, 4] },
    ...rockInks(),
  ],
  staging: { as: ["far"], mood: ["ruin", "valley", "wild"], wide: 0.4, most: 2 },
  sown: { many: 1.4, tall: 1.2 },
  pieces: (v) => [
    /* 前十个是一组断石，后六个是脚边的碎块；再后面是叶子 */
    ...Array.from({ length: 16 }, (_, i) => ({
      key: `broken|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= 10,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 211 + 41),
          chips = detail === 2 ? 0 : num(v, "chips"),
          tall = i < 10 ? num(v, "tall") : 0.3,
          look = (seed: number, height: number) =>
            rockLook(rockInkOf(v), {
              height,
              seed,

              round: 0.16,
            });
        if (i >= 10) {
          const b = hull({
            size: [0.27, tall, 0.2],
            profile: (t) => (1 - Math.max(0, t) ** 3) ** 0.5,
            cuts: 12,
            uneven: 1,
            chips: chips * 0.6,
            seed: i,
          });
          hew(b, look(i, tall), l.solid);
          return l;
        }
        const count = num(v, "count"),
          thick = num(v, "thick"),
          tilt = num(v, "tilt"),
          side = i % 2 ? 1 : -1,
          up = new T.Vector3(0, 1, 0);
        for (let k = 0; k < count; k++) {
          const go = k % 2 ? side : -side,
            /* 主角：高，斜插着，往一边探出去。配角：只有它一半高，厚，几乎躺倒，朝另一边 */
            h = k ? tall * r.of(0.3, 0.38) * (1 - 0.12 * (k - 1)) : (tall / 2) * r.of(0.96, 1.08),
            lean = k
              ? go * tilt * r.of(0.85, 1.08) * (1 - 0.18 * (k > 2 ? 1 : 0))
              : -side * tilt * r.of(0.3, 0.42),
            half: V3 = k
              ? [0.12 * thick * r.of(0.9, 1.1), h * 1.25, 0.16 * r.of(0.9, 1.15)]
              : [0.155 * thick, h * 1.12, 0.17 * r.of(0.92, 1.08)],
            foot = k
              ? new T.Vector3(go * (0.06 - 0.02 * k), 0, (k % 2 ? 0.15 : -0.17) + (k > 2 ? 0.1 : 0))
              : new T.Vector3(side * 0.03, 0, -0.06),
            /* 从插进土里的那一点往上长，斜过去 */
            m = new T.Matrix4()
              .makeTranslation(foot)
              .multiply(new T.Matrix4().makeRotationY(k ? r.of(-0.3, 0.3) : r.of(-0.2, 0.2)))
              .multiply(place([0, 0, 0], 0, 1, k ? r.of(-0.1, 0.1) : r.of(-0.14, 0.02), -lean))
              .multiply(new T.Matrix4().makeTranslation(up.clone().multiplyScalar(h * (k ? 0.62 : 0.88))));
          hew(
            shard(half, num(v, "slant") * r.of(0.75, 1.25), m, r, chips * (k ? 0.7 : 1), i * 5 + k),
            /* 斜躺着的，朝下那一面看得见，只省埋在土里的 */
            { ...look(i * 9 + k, k ? tall * 0.6 : tall), hideBelow: 0.01 },
            l.solid,
          );
        }
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 59 + 29),
      [x, z] = site.points[0],
      s = site.r / 0.36,
      out = pals(site, num(v, "pals"), 6, [0.29 * s, 0.22 * s], s, {
        from: 10,
        small: [0.24, 0.5],
        flat: 0.9,
        /* 和 pieces 里摆的一样：立着的一片，再加上每一片躺倒的在地上占的地方 */
        bodies: Array.from({ length: num(v, "count") }, (_, k): [number, number, number, number] => {
          const side = (site.seed % 10) % 2 ? 1 : -1,
            go = k % 2 ? side : -side,
            lie = Math.sin(Math.min(1.4, num(v, "tilt"))) * num(v, "tall") * 0.36;
          return k
            ? [
                go * (0.04 + lie * 0.85) * s,
                ((k % 2 ? 0.15 : -0.17) + (k > 2 ? 0.1 : 0)) * s,
                (0.1 + lie) * s,
                0.17 * s,
              ]
            : [side * 0.02 * s, -0.06 * s, 0.17 * s, 0.17 * s];
        }),
      });
    out.puts.unshift({ piece: site.seed % 10, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    return {
      ...out,
      blocks: [{ t: "post" as const, x, z, r: 0.24 * s, top: num(v, "tall") * s }, ...out.blocks],
    };
  },
};

export default broken;
