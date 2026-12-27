import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str, type Asset, type Knob } from "../../engine/things/types";
import { blossom, fallen, type BlossomInk } from "./blossom";
import { BLOOMS, dyes, GREENS, inkKnobs, kinds, LEAF, settle } from "./common";
import { bodyPair, roundFoot, roundKnobs } from "./round-bush";

const flowerKnobs: Knob[] = [
  { t: "num", key: "blooms", name: "几朵花", min: 1, max: 40, step: 1, at: 15, d: 0, roam: [8, 24] },
  { t: "num", key: "bunch", name: "几朵一簇", min: 1, max: 6, step: 1, at: 2, d: 0, roam: [1, 5] },
  {
    t: "num",
    key: "bloom",
    name: "花多大",
    min: 0.5,
    max: 1.8,
    step: 0.05,
    at: 1,
    u: "倍",
    d: 2,
    roam: [0.85, 1.35],
  },
  { t: "num", key: "petals", name: "几片花瓣", min: 4, max: 10, step: 1, at: 5, d: 0, roam: [4, 7] },
  { t: "num", key: "fallen", name: "脚边落几瓣", min: 0, max: 24, step: 1, at: 0, d: 0, roam: [0, 16] },
  ...dyes(
    "bloom",
    [
      ["petal", "花瓣根部"],
      ["tip", "花瓣"],
      ["eye", "花心"],
    ],
    ["#ec8fae", "#fac4d2", "#f3c750"],
    BLOOMS,
  ),
];
/* 花占掉几个数，身子就少给几个，免得一长串 */
const bodyKnobs = roundKnobs(
    { wide: 0.5, high: 1.3, lobes: 5, lumpy: 0.6 },
    { wide: [0.42, 0.56], high: [1, 1.6], lobes: [3, 6], lumpy: [0.4, 0.9], leaf: [0.95, 1.3] },
  ),
  shown = ["wide", "high", "lobes", "lumpy", "leaf"];
/** 花灌木：比圆球灌木高，几团叶子挤着，花三两朵一簇贴在叶子上 */
export const flowerBush: Asset = {
  id: "flower-bush",
  name: "花灌木",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  staging: {
    as: ["far", "flower", "pair"],
    mood: ["garden", "village", "town", "valley"],
    wide: 0.5,
    most: 4,
  },
  knobs: [
    ...flowerKnobs,
    ...bodyKnobs.filter((k) => shown.includes(k.key)),
    ...inkKnobs(LEAF, [GREENS.dark, GREENS.cool, GREENS.fresh]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `flower-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        /* 花占掉不少面，叶子就少铺几片 */
        const whole = {
            ...Object.fromEntries(bodyKnobs.map((k) => [k.key, k.at])),
            thick: 0.8,
            stars: 0.8,
            ...v,
          },
          /* 花的位置三级都照最细那一级的叶子定，换级时才不会跳 */
          { l, body } = bodyPair(whole, i + 1, detail),
          r = dice(i * 37 + 71),
          size = 0.07 * num(v, "bloom"),
          ink: BlossomInk = {
            petal: str(v, "petal"),
            tip: str(v, "tip"),
            eye: str(v, "eye"),
            calyx: str(v, "main"),
          },
          n = num(v, "blooms"),
          bunch = num(v, "bunch"),
          put: T.Vector3[] = [];
        /* 先匀匀地挑几处当簇心，再在每处旁边开上几朵 */
        const hearts = body.around(
          Math.max(1, Math.ceil((n / (0.5 + bunch * 0.5)) * 1.15)),
          0.02,
          i * 19 + 7,
        );
        for (let round = 0; round < 3 && put.length < n; round++)
          for (const heart of hearts) {
            const many = round ? 1 : 1 + Math.floor(r() * bunch);
            for (let k = 0; k < many && put.length < n; k++) {
              const dir = heart
                .clone()
                .add(
                  new T.Vector3(r.of(-1, 1), r.of(-0.5, 0.8), r.of(-1, 1)).multiplyScalar(
                    k || round ? 0.3 : 0.06,
                  ),
                )
                .normalize();
              if (dir.y < -0.05) continue;
              const face = dir
                  .clone()
                  .add(new T.Vector3(r.of(-0.28, 0.28), 0.2, r.of(-0.28, 0.28)))
                  .normalize(),
                root = body.sit(dir, size * 0.8),
                /* 远处的叶子更大更糙，花再往外一点才不会被它切开 */
                at = root.clone().addScaledVector(dir, size * 0.3 + (detail === 2 ? 0.03 : 0));
              if (put.some((q) => q.distanceTo(root) < size * 1.8)) continue;
              put.push(root);
              blossom(l.leafy, {
                at,
                dir: face,
                root: root.clone().addScaledVector(dir, -body.leaf * 0.4),
                hub: root,
                size: size * r.of(0.82, 1.18),
                ink,
                petals: num(v, "petals"),
                detail,
                seed: i * 11 + put.length,
              });
            }
          }
        if (detail < 2)
          fallen(l.leafy, {
            count: num(v, "fallen"),
            radius: num(v, "wide"),
            size: size * 0.62,
            root: ink.petal,
            tip: ink.tip,
            seed: i,
          });
        return l;
      },
    })),
  lay: (site, v) => settle(site, roundFoot(v)),
};

export default flowerBush;
