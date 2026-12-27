import * as T from "three";
import { dice, lump } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { Crown, dome } from "../trees/parts/crown";
import { hemLeaves, SPOON, tuft, TWIG, twig, wider } from "./bushy";
import { blossom } from "./blossom";
import { BLOOMS, dyes, GREENS, inkKnobs, inkOf, kinds, LOW, settle } from "./common";

/** 矮丛：低低的一片，几朵大叶挨着，偶尔冒出一枝 */
export const lowBush: Asset = {
  id: "low-bush",
  name: "矮丛",
  group: "shrub",
  place: "point",
  span: 0.4,
  looks: 6,
  plain: 25,
  styles: [
    { name: "铺开", values: { wide: 0.46, high: 0.2, tufts: 11, leaf: 0.85, arms: 0 }, wild: 11.5 },
    { name: "开小花", values: { blooms: 7, arms: 0 }, wild: 20 },
    { name: "大叶", values: { leaf: 1.25, tufts: 6, plump: 1.1 }, wild: 43.5 },
  ],
  staging: { as: ["far", "near"], mood: ["valley", "wild", "ruin", "garden", "camp"], wide: 0.35, most: 4 },
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "铺多宽",
      min: 0.16,
      max: 0.6,
      step: 0.02,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.24, 0.46],
    },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.16,
      max: 0.6,
      step: 0.02,
      at: 0.3,
      u: "米",
      d: 2,
      roam: [0.2, 0.38],
    },
    { t: "num", key: "tufts", name: "几朵", min: 2, max: 20, step: 1, at: 8, d: 0, roam: [5, 11] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.36],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.5,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.62, 1.2],
    },
    { t: "num", key: "arms", name: "冒出几枝", min: 0, max: 6, step: 1, at: 1, d: 0, roam: [0, 4] },
    {
      t: "num",
      key: "reach",
      name: "枝冒多高",
      min: 0.1,
      max: 0.7,
      step: 0.02,
      at: 0.22,
      u: "米",
      d: 2,
      roam: [0.14, 0.4],
    },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 0.6, d: 2 },
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 14, step: 1, at: 0, d: 0 },
    ...dyes(
      "bloom",
      [
        ["petal", "花瓣根部", "blooms"],
        ["tip", "花瓣", "blooms"],
        ["eye", "花心", "blooms"],
      ],
      BLOOMS[0],
      BLOOMS.slice(1, 5),
    ),
    ...inkKnobs(LOW, [GREENS.fresh, GREENS.sage, GREENS.dark, GREENS.gold, GREENS.cool]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `low-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 43 + 59),
          ink = inkOf(v),
          W = num(v, "wide"),
          H = num(v, "high"),
          size = 0.18 * num(v, "leaf"),
          form = wider(SPOON, v),
          mid = new T.Vector3(0, H * 0.24, 0),
          crown = new Crown(l.leafy, detail, ink, num(v, "depth")),
          n = num(v, "tufts"),
          turn = r() * 6.28;
        dome(crown, {
          at: mid,
          R: W * 0.8,
          squash: (H * 0.62) / (W * 0.8),
          form,
          shellForm: { ...form, grain: 2 },
          leaf: size * 0.92,
          shell: Math.round(30 + 80 * W),
          stars: 0,
          low: -0.4,
          seed: i * 47 + 5,
          hem: 10,
          pith: 0.7,
          lit: -0.02,
        });
        for (let k = 0; k < n; k++) {
          /* 中间几朵大而高，越往外越小越低 */
          const q = Math.sqrt((k + 0.25) / n),
            a = turn + k * 2.39996 + (r() - 0.5) * 0.5,
            d = W * q * r.of(0.88, 1.06),
            c = Math.cos(a),
            s = Math.sin(a);
          tuft(crown, {
            at: new T.Vector3(c * d, H * (1 - 0.62 * q ** 1.6) * r.of(0.9, 1.1), s * d),
            dir: new T.Vector3(c * q * 1.3 + r.of(-0.2, 0.2), 1, s * q * 1.3 + r.of(-0.2, 0.2)),
            size: size * (1.16 - 0.32 * q) * r.of(0.92, 1.08),
            lit: 0.7 - 0.12 * q,
            mid,
            form,
            seed: i * 71 + k,
          });
        }
        for (let k = 0; k < num(v, "arms"); k++) {
          const a = turn + 0.7 + k * 2.6 + r() * 0.8,
            d = W * r.of(0.35, 0.7),
            y = H * 0.8 + num(v, "reach") * r.of(0.7, 1.05) * (k ? 0.72 : 1),
            c = Math.cos(a),
            s = Math.sin(a);
          twig(crown, {
            path: [
              new T.Vector3(c * d * 0.5, H * 0.3, s * d * 0.5),
              new T.Vector3(c * d * 0.8, y * 0.72, s * d * 0.8),
              new T.Vector3(c * (d + 0.05), y, s * (d + 0.05)),
            ],
            pairs: 2,
            from: 0.64,
            size: size * 0.86,
            form: wider(TWIG, v),
            lit: [0.6, 0.86],
            face: new T.Vector3(c * 0.8, 0.8, s * 0.8).normalize(),
            mid,
            thick: 0.008,
            ink,
            seed: i * 23 + k,
          });
        }
        /* 小花坐在叶子最外面，朝天开 */
        const blooms = num(v, "blooms");
        for (let k = 0; k < blooms; k++) {
          const r = dice(i * 43 + k * 11 + 600),
            q = Math.sqrt((k + 0.4) / blooms) * 0.8,
            a = turn + 1.1 + k * 2.39996,
            dir = new T.Vector3(Math.cos(a) * q, 0.9, Math.sin(a) * q).normalize(),
            root = mid.clone().addScaledVector(dir, crown.reach(mid, dir, 0.05));
          blossom(l.leafy, {
            at: root.clone().addScaledVector(dir, 0.012),
            dir: dir
              .clone()
              .add(new T.Vector3(0, 0.5, 0))
              .normalize(),
            root: root.clone().addScaledVector(dir, -0.05),
            hub: root,
            size: 0.052 * r.of(0.85, 1.15),
            ink: { petal: str(v, "petal"), tip: str(v, "tip"), eye: str(v, "eye"), calyx: ink.main },
            detail,
            seed: i * 19 + k,
          });
        }
        crown.bake();
        hemLeaves(crown, W * 1.12, i * 5 + 2, ink);
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.4,
      foot: num(v, "wide") * 0.84,
      bare: 0.06,
      lush: -0.5,
      stem: { r: 0.05, top: num(v, "high") * 0.7 },
    }),
};

export default lowBush;
