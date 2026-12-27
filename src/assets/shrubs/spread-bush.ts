import * as T from "three";
import { dice, lump } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import { num, str, when, type Asset } from "../../engine/things/types";
import { ball } from "../trees/parts/ball";
import { Crown, dome } from "../trees/parts/crown";
import { hemLeaves, SPOON, tuft, TWIG, twig, wider } from "./bushy";
import { GREENS, inkKnobs, inkOf, kinds, LEAF, settle } from "./common";

/** 舒展灌木：中间一朵大叶，四周伸出几根长枝，枝上对着长叶子 */
export const spreadBush: Asset = {
  id: "spread-bush",
  name: "舒展灌木",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  plain: 48,
  styles: [
    { name: "结小果", values: { berries: 4, leaf: 0.9 }, wild: 14 },
    { name: "喷泉", values: { arms: 9, high: 0.8, wide: 0.6, heart: 0.8, plump: 0.75 }, wild: 6 },
    { name: "直立", values: { wide: 0.26, high: 0.95 }, wild: 32 },
  ],
  staging: { as: ["far"], mood: ["valley", "wild", "garden", "village"], wide: 0.45, most: 3 },
  knobs: [
    { t: "num", key: "arms", name: "几根长枝", min: 2, max: 12, step: 1, at: 6, d: 0, roam: [3, 9] },
    {
      t: "num",
      key: "high",
      name: "长枝多高",
      min: 0.4,
      max: 1.3,
      step: 0.05,
      at: 0.68,
      u: "米",
      d: 2,
      roam: [0.46, 0.98],
    },
    {
      t: "num",
      key: "wide",
      name: "张得多开",
      min: 0.1,
      max: 0.8,
      step: 0.02,
      at: 0.46,
      u: "米",
      d: 2,
      roam: [0.3, 0.6],
    },
    { t: "num", key: "pairs", name: "一枝几对叶", min: 1, max: 7, step: 1, at: 3, d: 0, roam: [2, 4] },
    {
      t: "num",
      key: "leaf",
      name: "枝上叶子多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "num",
      key: "heart",
      name: "中间那朵多大",
      min: 0.5,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.25],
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
      roam: [0.66, 1.24],
    },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 0.55, d: 2 },
    { t: "num", key: "berries", name: "一枝几颗果子", min: 0, max: 8, step: 1, at: 0, d: 0 },
    when("berries", 0, {
      t: "col",
      key: "berry",
      name: "果子",
      at: "#e0695a",
      roam: ["#e0695a", "#6f7fc4", "#f3e6cf", "#eda04c"],
    }),
    ...inkKnobs(LEAF, [GREENS.cool, GREENS.sage, GREENS.fresh, GREENS.plum, GREENS.dark]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `spread-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 53 + 37),
          ink = inkOf(v),
          H = num(v, "high"),
          W = num(v, "wide"),
          heart = num(v, "heart"),
          size = 0.2 * heart,
          form = wider(SPOON, v),
          leafy = wider(TWIG, v),
          mid = new T.Vector3(0, 0.15, 0),
          crown = new Crown(l.leafy, detail, ink, num(v, "depth")),
          turn = r() * 6.28;
        /* 身子：矮矮一团 */
        dome(crown, {
          at: mid,
          R: 0.24 * (0.5 + 0.5 * heart),
          squash: 0.85,
          form,
          shellForm: { ...form, grain: 2 },
          leaf: size * 0.9,
          shell: 48,
          stars: 0,
          low: -0.6,
          seed: i * 41 + 9,
          hem: 11,
          pith: 0.7,
          lit: -0.04,
        });
        /* 几朵摊开的大叶，朝着四面八方，哪边看都有一朵正的 */
        for (let k = 0; k < 5; k++) {
          const a = turn + (k / 5) * 6.283 + r.of(-0.25, 0.25),
            up = k % 2 ? 0.55 : 0.95;
          tuft(crown, {
            at: new T.Vector3(Math.cos(a) * 0.2, 0.2 + 0.13 * up, Math.sin(a) * 0.2),
            dir: new T.Vector3(Math.cos(a), up, Math.sin(a)),
            size: size * r.of(0.95, 1.12),
            lit: 0.62 + 0.1 * up,
            mid,
            form,
            seed: i * 61 + k,
          });
        }
        const arms = num(v, "arms"),
          canes: T.Vector3[][] = [];
        for (let k = 0; k < arms; k++) {
          const a = turn + ((k + (r() - 0.5) * 0.5) / arms) * 6.283,
            /* 第一根几乎直着往上，最高；别的往外弯，高高低低 */
            lead = k === 0,
            d = W * (lead ? 0.24 : r.of(0.78, 1.08)),
            y = H * (lead ? r.of(1, 1.12) : r.of(0.56, 0.92)),
            c = Math.cos(a),
            s = Math.sin(a),
            path = [
              new T.Vector3(c * 0.07, 0.02, s * 0.07),
              new T.Vector3(c * d * 0.5, y * 0.46, s * d * 0.5),
              new T.Vector3(c * d * 0.82, y * 0.84, s * d * 0.82),
              new T.Vector3(c * d, y, s * d),
            ];
          canes.push(path);
          twig(crown, {
            path,
            pairs: num(v, "pairs"),
            from: lead ? 0.5 : 0.42,
            size: 0.2 * num(v, "leaf"),
            form: leafy,
            lit: [0.42, 0.84],
            face: new T.Vector3(c, 0.6, s).normalize(),
            mid,
            thick: 0.011,
            angle: 0.9,
            ink,
            seed: i * 19 + k,
          });
        }
        crown.bake();
        /* 小果子：贴着枝条，一颗左一颗右 */
        const berries = num(v, "berries"),
          red = str(v, "berry");
        for (const [k, path] of canes.entries()) {
          const curve = new Curve(path),
            r = dice(i * 23 + k * 5 + 400);
          for (let j = 0; j < berries; j++) {
            /* 远处两颗并成一颗 */
            if (detail === 2 && j % 2) continue;
            const t = 0.5 + (0.46 * (j + 0.5)) / berries,
              p = curve.getPointAt(t),
              a = j * 2.4 + r() * 1.2,
              size = 0.0205 * r.of(0.88, 1.12) * (detail === 2 ? 1.5 : 1),
              out = new T.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize();
            ball(l.leafy, {
              at: p.clone().addScaledVector(out, size * 1.5),
              size,
              colour: red,
              shine: new T.Vector3(0.25, 0.9, 0.35).normalize(),
              detail: 2,
              hub: path[path.length - 1].clone().multiplyScalar(0.7),
              sway: 0.9,
              seed: i * 60 + k * 9 + j,
            });
          }
        }
        hemLeaves(crown, 0.38, i * 5 + 2, ink);
        return l;
      },
    })),
  lay: (site) =>
    settle(site, { span: 0.45, foot: 0.29, bare: 0.07, lush: -0.5, stem: { r: 0.06, top: 0.4 } }),
};

export default spreadBush;
