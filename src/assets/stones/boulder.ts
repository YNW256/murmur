import { dice, lump, place } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { dome, hew, hull, rockInkOf, rockInks, rockLook } from "./rock";
import { pals, RUGGED } from "./settle";
import { coverKnob, formKnob, growKnob, growOn, mossOver, shaped } from "./traits";

/** 圆石：几个大块面，旁边常带一两块小的 */
export const boulder: Asset = {
  id: "boulder",
  name: "圆石",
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
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.72, 1.4],
    },
    { t: "num", key: "square", name: "多方", min: 0, max: 1, step: 0.05, at: 0.3, d: 2, roam: [0, 0.75] },
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.7,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.45],
    },
    ...RUGGED({ cuts: 34, chips: 20 }),
    formKnob(["plain", "plain", "strata", "strata", "split", "slant"]),
    coverKnob(),
    growKnob(
      ["none", "tuft", "fern", "bloom", "shroom", "sprout"],
      ["none", "none", "tuft", "fern", "shroom", "sprout"],
    ),
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 2, d: 0, roam: [-0.4, 3.4] },
    ...rockInks(),
  ],
  staging: {
    as: ["far", "near"],
    mood: ["valley", "wild", "garden", "ruin", "coast", "east", "camp", "farm", "village"],
    wide: 0.4,
    most: 3,
  },
  sown: { many: 1.5, tall: 1.15 },
  pieces: (v) => [
    /* 前十二个是大的，后六个是旁边的小石头，面少一些 */
    ...Array.from({ length: 18 }, (_, i) => ({
      key: `boulder|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= 12,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 131 + 5),
          h = 0.4 * num(v, "tall") * r.of(0.88, 1.12);
        const big = i < 12,
          whole = hull({
            size: [0.3 * r.of(0.92, 1.1) * (big ? num(v, "long") : 1), h, 0.27 * r.of(0.92, 1.1)],
            profile: dome(1.9 + num(v, "square") * 2.4, 0.56),
            cuts: Math.round(num(v, "cuts") * (i < 12 ? 1 : 0.55)),
            uneven: num(v, "uneven"),
            chips: detail === 2 ? 0 : num(v, "chips") * (i < 12 ? 1 : 0.4),
            seed: i * 77 + 11,
          }),
          look = rockLook(rockInkOf(v), {
            height: h,
            seed: i,
          });
        if (!big) {
          hew(whole, look, l.solid);
          return l;
        }
        const top = shaped(l.solid, whole, str(v, "form"), { h, seed: i, detail, look });
        mossOver(l.solid, top, num(v, "cover"), h, i, detail);
        growOn(l, str(v, "grow"), top, { seed: i, detail });
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 31 + 7),
      [x, z] = site.points[0],
      s = site.r / 0.3,
      out = pals(site, num(v, "pals"), 6, [0.29 * s * num(v, "long"), 0.26 * s], s, { from: 12 });
    out.puts.unshift({ piece: site.seed % 12, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.05) });
    return { ...out, blocks: [{ t: "ball" as const, x, y: 0.1 * s, z, r: 0.28 * s }, ...out.blocks] };
  },
};

export default boulder;
