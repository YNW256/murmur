import { dice, lump, place } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { hew, moved, ring, rockInkOf, rockInks, rockLook, slabBlock } from "./rock";
import { pals } from "./settle";
import { coverKnob, formKnob, growKnob, growOn, mossOver, shaped } from "./traits";

/** 石板：一块扁平的大石头，顶上能站，旁边散着几块小的 */
export const flatStone: Asset = {
  id: "flat-stone",
  name: "石板",
  group: "stone",
  place: "point",
  span: 0.45,
  knobs: [
    {
      t: "num",
      key: "thick",
      name: "多厚",
      min: 0.05,
      max: 0.4,
      step: 0.01,
      at: 0.15,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.09, 0.23],
    },
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.7,
      max: 1.8,
      step: 0.05,
      at: 1.15,
      u: "倍",
      d: 2,
      roam: [0.85, 1.55],
    },
    { t: "num", key: "sides", name: "几条边", min: 5, max: 13, step: 1, at: 8, d: 0, roam: [5.6, 11.4] },
    {
      t: "num",
      key: "rough",
      name: "边有多不齐",
      min: 0,
      max: 0.4,
      step: 0.02,
      at: 0.16,
      d: 2,
      roam: [0.06, 0.28],
    },
    {
      t: "num",
      key: "slope",
      name: "侧面往里收",
      min: 0,
      max: 0.8,
      step: 0.02,
      at: 0.24,
      d: 2,
      roam: [0.08, 0.45],
    },
    { t: "num", key: "facets", name: "顶上几块碎面", min: 0, max: 8, step: 1, at: 5, d: 0 },
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 2, d: 0, roam: [-0.4, 3.4] },
    formKnob(
      ["plain", "plain", "steps", "steps", "split"],
      [
        ["plain", "整块"],
        ["steps", "叠着两块"],
        ["split", "裂开的"],
      ],
    ),
    coverKnob(0.4, -0.4),
    growKnob(["none", "tuft", "bloom", "shroom", "sprout"], ["none", "none", "tuft", "shroom", "bloom"]),
    ...rockInks(),
  ],
  staging: {
    as: ["near", "far"],
    mood: ["valley", "wild", "garden", "ruin", "coast", "camp"],
    wide: 0.45,
    most: 2,
  },
  sown: { many: 1.2, tall: 0.85 },
  pieces: (v) => [
    /* 十二块扁石，再后面是脚边的叶子 */
    ...Array.from({ length: 12 }, (_, i) => ({
      key: `slab|${i}|${JSON.stringify(v)}`,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 139 + 15),
          h = num(v, "thick") * r.of(0.88, 1.12);
        const form = str(v, "form"),
          whole = slabBlock({
            outline: ring(num(v, "sides"), 0.34 * num(v, "long"), 0.31, num(v, "rough"), r),
            height: h,
            slope: num(v, "slope"),
            facets: detail === 2 ? 0 : num(v, "facets"),
            worn: detail === 2 ? 0 : 0.009,
            chips: detail === 2 ? 0 : 5,
            deep: 0.06,
            seed: i,
          }),
          look = rockLook(rockInkOf(v), { height: h, seed: i, round: 0.18 });
        let top = shaped(l.solid, whole, form === "split" ? "split" : "plain", { h, seed: i, detail, look });
        if (form === "steps") {
          /* 上面再压一块小的，偏到一边，露出一级台阶 */
          const small = moved(
              slabBlock({
                outline: ring(num(v, "sides"), 0.24 * num(v, "long"), 0.2, num(v, "rough"), r),
                height: h * r.of(0.6, 0.85),
                slope: num(v, "slope"),
                facets: detail === 2 ? 0 : 3,
                worn: detail === 2 ? 0 : 0.008,
                chips: detail === 2 ? 0 : 3,
                deep: 0.012,
                seed: i + 60,
              }),
              place([(i % 2 ? 1 : -1) * 0.07 * num(v, "long"), h * 0.97, -0.035], r.of(-0.5, 0.5)),
            ),
            up = rockLook(rockInkOf(v), { height: h * 2, seed: i + 60, round: 0.18 });
          hew(small, { ...up, hideBelow: undefined }, l.solid);
          top = small;
        }
        mossOver(l.solid, top, num(v, "cover") * 0.7, h * 1.6, i, detail);
        growOn(l, str(v, "grow"), top, { seed: i, detail, k: 0.95, off: 0.55 });
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 47 + 23),
      [x, z] = site.points[0],
      s = site.r / 0.34,
      a = 0.33 * s * num(v, "long"),
      b = 0.3 * s,
      out = pals(site, num(v, "pals"), 12, [a, b], s, {
        small: [0.3, 0.48],
        flat: 0.95,
        lie: true,
      });
    out.puts.unshift({
      piece: site.seed % 12,
      m: place([x, 0, z], site.yaw, s),
      tint: r.of(0.97, 1.04),
      lie: true,
    });
    out.feet[0] = { ...out.feet[0], rx: a * 0.95, rz: b * 0.95 };
    /* 小的也是扁的，球能滚上去 */
    return {
      ...out,
      blocks: [
        { t: "slab" as const, x, z, rx: a, rz: b, yaw: site.yaw, top: num(v, "thick") * s },
        ...out.feet.slice(1).map((f, i) => ({
          t: "slab" as const,
          x: f.x,
          z: f.z,
          rx: f.rx,
          rz: f.rz,
          yaw: f.yaw ?? 0,
          top: num(v, "thick") * out.puts[i + 1].m.getMaxScaleOnAxis(),
        })),
      ],
    };
  },
};

export default flatStone;
