import * as T from "three";
import { blend, dice, ink } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { inkKnobs, kinds, settle } from "../shrubs/common";
import { bodyPair, roundFoot, roundKnobs } from "../shrubs/round-bush";
import { ball } from "../trees/parts/ball";

const knobs = roundKnobs(
    { wide: 0.38, high: 1.15, lobes: 4, lumpy: 0.6, leaf: 0.85 },
    { wide: [0.32, 0.44], high: [0.86, 1.6], lobes: [2, 6], lumpy: [0.3, 0.95], leaf: [0.85, 1.2] },
  ),
  shown = ["wide", "high", "lobes", "lumpy", "leaf"];
/** 冬青：一小团深绿的亮叶，叶间一簇簇红果，雪地里最显眼 */
export const holly: Asset = {
  id: "holly-bush",
  name: "冬青",
  group: "shrub",
  place: "point",
  span: 0.4,
  looks: 6,
  plain: 45,
  styles: [
    { name: "小树形", values: { bare: 0.32, wide: 0.32, high: 1.1, lobes: 2 }, wild: 30 },
    { name: "尖塔", values: { wide: 0.32, high: 1.75, lobes: 3, lumpy: 0.35 }, wild: 25 },
  ],
  staging: {
    clime: "cool",
    as: ["far", "near", "pair"],
    mood: ["winter", "town", "village", "garden"],
    wide: 0.42,
    most: 3,
  },
  knobs: [
    {
      t: "num",
      key: "bunches",
      name: "几簇红果",
      min: 0,
      max: 40,
      step: 1,
      at: 17,
      u: "簇",
      d: 0,
      roam: [8, 20],
    },
    {
      t: "num",
      key: "each",
      name: "一簇几颗",
      min: 1,
      max: 6,
      step: 1,
      at: 3,
      u: "颗",
      d: 0,
      roam: [1, 5],
    },
    {
      t: "num",
      key: "berry",
      name: "果子多大",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.35],
    },
    {
      t: "col",
      key: "red",
      name: "果子",
      at: "#d4574b",
      roam: ["#d4574b", "#e58a45", "#d4574b", "#c74a58", "#eccb5c", "#d4574b"],
    },
    ...knobs.filter((k) => shown.includes(k.key)),
    {
      t: "num",
      key: "bare",
      name: "露出多高的枝干",
      min: 0,
      max: 0.5,
      step: 0.02,
      at: 0,
      u: "米",
      d: 2,
      zone: "trunk",
    },
    ...inkKnobs({ deep: "#2c6e58", main: "#518e66", light: "#8bba7e" }, [
      /* 金边的、偏黄的 */
      { deep: "#4d7f55", main: "#8fb06a", light: "#efe7ac" },
      { deep: "#3b7650", main: "#6ea058", light: "#afcf74" },
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `holly-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const whole = {
            ...Object.fromEntries(knobs.map((k) => [k.key, k.at])),
            thick: 0.68,
            stars: 0.8,
            ...v,
          },
          /* 花的位置三级都照最细那一级的叶子定，换级时才不会跳 */
          { l, body } = bodyPair(whole, i + 61, detail),
          r = dice(i * 163 + 61),
          size = 0.027 * num(v, "berry"),
          red = str(v, "red"),
          warm = "#" + blend(ink(red), ink("#ee8f58"), 0.4).getHexString(),
          put: T.Vector3[] = [];
        body.around(num(v, "bunches"), 0.02, i * 37 + 11).forEach((dir, k) => {
          const root = body.sit(dir, size * 2);
          /* 挤到一起的不要 */
          if (put.some((p) => p.distanceTo(root) < size * 2.6)) return;
          put.push(root);
          /* 坐在叶面上，几颗挤成一小团 */
          const mid = root.clone().addScaledVector(dir, size * (detail === 2 ? 1.2 : 0.2)),
            side = new T.Vector3(-dir.z, 0, dir.x).normalize(),
            along = new T.Vector3().crossVectors(side, dir),
            many = num(v, "each"),
            turn = r() * 6.28;
          for (let j = 0; j < many; j++) {
            const a = turn + (j / Math.max(1, many - (many > 4 ? 1 : 0))) * 6.2832,
              d = many > 1 && !(many > 4 && j === many - 1) ? size * (many > 3 ? 1.25 : 1.06) : 0;
            /* 远处一簇并成一颗大的 */
            if (detail === 2 && j) break;
            ball(l.leafy, {
              at: mid
                .clone()
                .addScaledVector(side, detail === 2 ? 0 : Math.cos(a) * d)
                .addScaledVector(along, detail === 2 ? 0 : Math.sin(a) * d)
                .addScaledVector(dir, d ? 0 : size * 0.7),
              size: size * r.of(0.9, 1.1) * (detail === 2 ? 1.2 + many * 0.1 : 1),
              colour: r() < 0.25 ? warm : red,
              shine: dir
                .clone()
                .add(new T.Vector3(0.2, 0.8, 0.3))
                .normalize(),
              detail: detail === 0 ? 1 : 2,
              hub: root,
              sway: 0.7,
              seed: i * 40 + k * 7 + j,
            });
          }
        });
        return l;
      },
    })),
  lay: (site, v) => settle(site, { ...roundFoot(v), span: 0.4 }),
};

export default holly;
