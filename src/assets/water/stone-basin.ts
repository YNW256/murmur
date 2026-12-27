import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, on, str, type Asset } from "../../engine/things/types";
import { hew, rockInkOf, rockInks, rockLook, slabBlock, ring, moved } from "../stones/rock";
import { coverKnob, growKnob, growOn } from "../stones/traits";
import { looks, stand } from "../scenes/common";
import { afloat, bowl, BOWLS, ladle } from "./bowl";

const KINDS = 5;
/** 石水钵：石头上掏一个坑，盛一汪清水，横搁着一只竹勺；脚边几块小扁石 */
export const stoneBasin: Asset = {
  id: "stone-basin",
  name: "石水钵",
  group: "water",
  place: "point",
  span: 0.32,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "什么钵",
      at: "rock",
      options: BOWLS,
      roam: ["rock", "round", "square", "rock", "lotus", "square", "round", "lotus"],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.2,
      max: 0.7,
      step: 0.01,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.34, 0.52],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.12,
      max: 0.6,
      step: 0.01,
      at: 0.29,
      u: "米",
      d: 2,
      roam: [0.2, 0.38],
    },
    {
      t: "num",
      key: "hole",
      name: "口多大",
      min: 0.35,
      max: 0.85,
      step: 0.01,
      at: 0.62,
      u: "倍",
      d: 2,
      roam: [0.5, 0.74],
    },
    { t: "tog", key: "ladle", name: "搁一只竹勺", at: true, roam: 0.6 },
    { t: "num", key: "petals", name: "水上漂几朵花", min: 0, max: 7, step: 1, at: 1, d: 0, roam: [-0.6, 5] },
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 5, step: 1, at: 3, d: 0, roam: [0.6, 5] },
    coverKnob(0.6, -0.15, 0.2),
    growKnob(["none", "fern", "tuft", "bloom"], ["none", "fern", "fern", "tuft", "bloom"]),
    {
      t: "col",
      key: "petal",
      name: "漂着的花",
      at: "#f6b9c4",
      roam: ["#f6b9c4", "#f3e3cf", "#e88b6c", "#f2cf72"],
    },
    { t: "col", key: "water", name: "水", at: "#8bbcc2" },
    ...rockInks(undefined, ["warm", "warm", "blue", "blue", "pale", "dark"]),
  ],
  rock: { mud: 0.7 },
  sown: { many: 1.3, tall: 1 },
  staging: { as: ["near", "hero"], mood: ["east", "garden"], wide: 0.35 },
  pieces: (v) =>
    looks(
      "stone-basin",
      v,
      (l, i, detail) => {
        const r = dice(i * 113 + 17),
          R = num(v, "wide") / 2,
          H = num(v, "tall"),
          hole = R * num(v, "hole"),
          c = rockInkOf(v),
          y = bowl(l, {
            kind: str(v, "kind"),
            R,
            H,
            hole,
            stone: c,
            water: str(v, "water"),
            cover: num(v, "cover"),
            seed: i + 1,
            detail,
          });
        afloat(l, y, hole, num(v, "petals"), str(v, "petal"), i + 3, detail);
        if (on(v, "ladle")) ladle(l.solid, H, hole * 1.05, r.of(-0.9, 0.5), i + 2, detail);
        /* 前面一溜扁石，好站着舀水；草长在石头缝里 */
        for (let k = 0; k < num(v, "pals"); k++) {
          const a = 1.57 + (k - (num(v, "pals") - 1) / 2) * 0.72 + r.of(-0.12, 0.12),
            q = r.of(0.07, 0.11),
            far = R * 1.12 + q * 0.9,
            b = moved(
              slabBlock({
                outline: ring(7, q, q * 0.8, 0.15, r),
                height: 0.035 * r.of(0.8, 1.4),
                slope: 0.25,
                facets: detail === 2 ? 0 : 2,
                worn: detail === 2 ? 0 : 0.005,
                chips: detail === 2 ? 0 : 2,
                deep: 0.04,
                seed: i * 11 + k,
              }),
              new T.Matrix4().makeTranslation(Math.cos(a) * far, 0, Math.sin(a) * far),
            );
          hew(b, rockLook(c, { height: 0.06, seed: i * 5 + k, round: 0.15 }), l.solid);
        }
        const at = moved(
          slabBlock({ outline: ring(6, 0.05, 0.05, 0, r), height: 0.01, seed: 2 }),
          new T.Matrix4().makeTranslation(-R * 1.08, 0, -R * 0.5),
        );
        growOn(l, str(v, "grow"), at, { seed: i, detail, k: 1.05, off: 0 });
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 51 + 7),
      R = num(v, "wide") / 2,
      n = num(v, "pals");
    return stand(site, 0.32, {
      puts: [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: [
        { x: 0, z: 0, rx: R * 1.02, rz: R * 1.02, bare: 0.09, trim: 0.6, dark: 0.55 },
        ...(n
          ? [
              {
                x: 0,
                z: R * 1.42,
                rx: Math.min(0.3, 0.07 + n * 0.05),
                rz: 0.09,
                bare: 0.06,
                trim: 0.6,
                dark: 0.3,
              },
            ]
          : []),
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: R, top: num(v, "tall") }],
    });
  },
};

export default stoneBasin;
