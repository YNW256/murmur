import { dice, lump, place } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { moss } from "./moss";
import { dome, hew, hull, rockInkOf, rockInks, rockLook } from "./rock";
import { pals } from "./settle";
import { growKnob, growOn } from "./traits";

/** 苔石：圆石顶上铺着一片亮绿的苔，边上一圈圆齿，往下淌几道，旁边零星几点 */
export const mossy: Asset = {
  id: "mossy-stone",
  name: "苔石",
  group: "stone",
  place: "point",
  span: 0.42,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.8,
      step: 0.05,
      at: 0.95,
      u: "倍",
      d: 2,
      roam: [0.7, 1.35],
    },
    {
      t: "num",
      key: "cover",
      name: "苔盖住多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.12, 0.75],
    },
    {
      t: "num",
      key: "drip",
      name: "往下淌多长",
      min: 0,
      max: 1.5,
      step: 0.05,
      at: 0.85,
      d: 2,
      roam: [0.3, 1.4],
    },
    {
      t: "num",
      key: "scallop",
      name: "边上的圆齿",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.6],
    },
    { t: "num", key: "specks", name: "零星几点", min: 0, max: 16, step: 1, at: 7, d: 0, roam: [2, 12] },
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.4, 3.2] },
    {
      t: "col",
      key: "mossLight",
      name: "苔的亮处",
      at: "#c3da80",
      roam: ["#c3da80", "#c3da80", "#d3d88c", "#b4dba0"],
      tie: "moss",
    },
    {
      t: "col",
      key: "moss",
      name: "苔",
      at: "#a3c566",
      roam: ["#a3c566", "#a3c566", "#b3bb69", "#86bd84"],
      tie: "moss",
    },
    {
      t: "col",
      key: "mossDeep",
      name: "苔的暗处",
      at: "#84b05e",
      roam: ["#84b05e", "#84b05e", "#8f9b53", "#639f78"],
      tie: "moss",
    },
    growKnob(["none", "tuft", "fern", "bloom", "shroom"], ["none", "none", "fern", "shroom", "bloom"]),
    ...rockInks(),
  ],
  staging: { as: ["far", "near"], mood: ["valley", "wild", "garden", "east", "ruin"], wide: 0.4, most: 3 },
  sown: { many: 1.4, tall: 1.1 },
  pieces: (v) => [
    /* 前十个有苔，后六个是脚边的光石头；再后面是叶子 */
    ...Array.from({ length: 16 }, (_, i) => ({
      key: `mossy|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= 10,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 173 + 21),
          h = 0.4 * num(v, "tall") * r.of(0.9, 1.1),
          block = hull({
            size: [0.3 * r.of(0.94, 1.1), h, 0.27 * r.of(0.94, 1.1)],
            profile: dome(2.2, 0.56),
            cuts: i < 10 ? 28 : 16,
            uneven: 0.45,
            chips: detail === 2 ? 0 : i < 10 ? 10 : 4,
            seed: i * 91 + 47,
          });
        hew(block, rockLook(rockInkOf(v), { height: h, seed: i }), l.solid);
        if (i < 10) growOn(l, str(v, "grow"), block, { seed: i, detail, off: 0.3 });
        if (i < 10)
          moss(
            block,
            {
              cover: num(v, "cover"),
              drip: num(v, "drip"),
              scallop: num(v, "scallop"),
              thick: 0.007,
              specks: num(v, "specks"),
              height: h,
              seed: i,
              detail,
            },
            { light: str(v, "mossLight"), main: str(v, "moss"), deep: str(v, "mossDeep") },
            l.solid,
          );
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 41 + 13),
      [x, z] = site.points[0],
      s = site.r / 0.3,
      out = pals(site, num(v, "pals"), 6, [0.29 * s, 0.26 * s], s, { from: 10 });
    out.puts.unshift({ piece: site.seed % 10, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    return { ...out, blocks: [{ t: "ball" as const, x, y: 0.1 * s, z, r: 0.28 * s }, ...out.blocks] };
  },
};

export default mossy;
