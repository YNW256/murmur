import * as T from "three";
import { blend, dice, ink as dye, lump } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { Crown, dome } from "../trees/parts/crown";
import { hemLeaves, SPOON, tuft, twig, wider } from "./bushy";
import { stalk } from "./arrange";
import { cluster, cone } from "./cluster";
import { dyes, GREENS, inkKnobs, inkOf, kinds, LEAF, settle, stubs } from "./common";

/** 高灌木：几簇大叶往上窜，顶上一簇最高，叶子一层层往下垂 */
export const tallBush: Asset = {
  id: "tall-bush",
  name: "高灌木",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  plain: 33,
  styles: [
    { name: "开花穗", values: { spikes: 5, arms: 0, droop: 0.35, wide: 0.9 }, wild: 27 },
    { name: "细高", values: { high: 1.35, wide: 0.72, stems: 7, plump: 0.8 }, wild: 40 },
  ],
  staging: { as: ["far"], mood: ["garden", "valley", "wild", "village"], wide: 0.45, most: 3 },
  knobs: [
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1.02,
      u: "米",
      d: 2,
      roam: [0.78, 1.36],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.5,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.74, 1.24],
    },
    { t: "num", key: "stems", name: "旁边几簇", min: 3, max: 14, step: 1, at: 9, d: 0, roam: [6, 12] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.86, 1.28],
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
      roam: [0.72, 1.16],
    },
    {
      t: "num",
      key: "droop",
      name: "叶尖往下垂",
      min: 0,
      max: 0.7,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [0.06, 0.6],
    },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 0.62, d: 2 },
    { t: "num", key: "arms", name: "伸出去的枝", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [0, 4] },
    { t: "num", key: "spikes", name: "几根花穗", min: 0, max: 9, step: 1, at: 0, d: 0 },
    when("spikes", 0, {
      t: "num",
      key: "spike",
      name: "花穗多长",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
    }),
    ...dyes(
      "bloom",
      [
        ["one", "花穗", "spikes"],
        ["two", "花穗尖", "spikes"],
      ],
      ["#a98bd6", "#d9c6f2"],
      [
        ["#e58fb4", "#f9cfdd"],
        ["#efe2c4", "#fffaf0"],
        ["#8496dc", "#c3cff3"],
      ],
    ),
    ...inkKnobs(LEAF, [GREENS.cool, GREENS.dark, GREENS.fresh, GREENS.plum]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `tall-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 89 + 17),
          far = detail === 2,
          H = num(v, "high") * r.of(0.94, 1.06),
          W = 0.36 * num(v, "wide"),
          size = 0.225 * num(v, "leaf"),
          ink = inkOf(v),
          form = { ...wider(SPOON, v), rise: -0.08 - 0.5 * num(v, "droop") },
          mid = new T.Vector3(r.of(-0.03, 0.03), H * 0.36, r.of(-0.03, 0.03)),
          crown = new Crown(l.leafy, detail, ink, num(v, "depth")),
          turn = r() * 6.28,
          stems = num(v, "stems");
        /* 身子：一团立着的椭球，大叶一层层往下搭 */
        dome(crown, {
          at: mid,
          R: W,
          squash: (H * 0.34) / W,
          form,
          shellForm: { ...form, grain: 2 },
          leaf: size,
          shell: Math.round(36 + 40 * num(v, "wide")),
          stars: 0,
          low: -0.72,
          seed: i * 31 + 3,
          hem: 14,
          hang: 0.75,
          pith: 0.72,
          lit: -0.04,
        });
        /* 旁边几簇：两圈，越往下越往外倒 */
        for (let k = 0; k < stems; k++) {
          const a = turn + ((k + (r() - 0.5) * 0.35) / stems) * 6.283,
            y = k % 2 ? r.of(0.3, 0.38) : r.of(0.48, 0.56),
            d = W * (k % 2 ? 0.98 : 0.8);
          tuft(crown, {
            at: new T.Vector3(mid.x + Math.cos(a) * d, H * y, mid.z + Math.sin(a) * d),
            dir: new T.Vector3(Math.cos(a), k % 2 ? 0.3 : 0.62, Math.sin(a)),
            size: size * r.of(0.96, 1.12),
            lit: k % 2 ? 0.52 : 0.66,
            mid,
            form,
            seed: i * 57 + k,
          });
        }
        /* 顶上：一圈往外搭的托着几片竖起来的 */
        const top = new T.Vector3(mid.x, H * 0.69, mid.z),
          lean = new T.Vector3(r.of(-0.2, 0.2), 1, r.of(-0.2, 0.2));
        tuft(crown, {
          at: top,
          dir: lean,
          size: size * 1.05,
          lit: 0.72,
          mid,
          form,
          up: [0.1, 0.45],
          leaves: 6,
          seed: i * 31 + 5,
        });
        for (let k = 0; k < (num(v, "spikes") ? 0 : 2); k++) {
          const a = turn + 0.6 + k * 2.9,
            [c, q] = [Math.cos(a), Math.sin(a)],
            [d, y] = k ? [W * 0.62, H * 0.9] : [W * 0.12, H * 1.02];
          twig(crown, {
            path: [
              new T.Vector3(mid.x, H * 0.5, mid.z),
              new T.Vector3(mid.x + c * d * 0.5, H * 0.7, mid.z + q * d * 0.5),
              new T.Vector3(mid.x + c * d, y - size * 0.55, mid.z + q * d),
            ],
            pairs: k ? 1 : 2,
            from: k ? 0.8 : 0.6,
            size: size * (k ? 0.95 : 1.05),
            form: { ...form, half: form.half * 0.92, rise: -0.08 },
            lit: [0.66, 0.9],
            face: new T.Vector3(c, 0.5, q).normalize(),
            mid,
            thick: 0.012,
            angle: 0.8,
            ink,
            seed: i * 13 + k + 3,
          });
        }
        for (let k = 0; k < num(v, "arms"); k++) {
          const a = turn + 1.1 + k * 2.3 + r() * 0.6,
            d = W * r.of(1.45, 1.7),
            c = Math.cos(a),
            s = Math.sin(a),
            y = H * r.of(0.6, 0.78);
          twig(crown, {
            path: [
              new T.Vector3(c * W * 0.3, H * 0.32, s * W * 0.3),
              new T.Vector3(c * d * 0.72, y * 0.78, s * d * 0.72),
              new T.Vector3(c * d, y, s * d),
            ],
            pairs: 1,
            from: 0.72,
            size: size * 0.95,
            form,
            lit: [0.55, 0.78],
            face: new T.Vector3(c * 0.5, 1, s * 0.5).normalize(),
            mid,
            thick: 0.009,
            ink,
            seed: i * 7 + k,
          });
        }
        /* 花穗：从叶子里抽出来，顶上一根最直，旁边的往外斜 */
        const spikes = num(v, "spikes"),
          [one, two] = [dye(str(v, "one")), dye(str(v, "two"))];
        for (let k = 0; k < spikes; k++) {
          const r = dice(i * 89 + k * 7 + 300),
            a = turn + 0.4 + k * 2.39996,
            q = Math.sqrt((k + 0.1) / Math.max(1, spikes)),
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
            long = 0.27 * num(v, "spike") * r.of(0.86, 1.12),
            root = new T.Vector3(mid.x, 0, mid.z)
              .addScaledVector(out, W * q * 0.78)
              .setY(H * (0.9 - 0.27 * q ** 1.6)),
            dir = out
              .clone()
              .multiplyScalar(0.62 * q + r.of(-0.08, 0.08))
              .setY(1)
              .normalize(),
            luck = r();
          stalk(l.leafy, {
            path: [root.clone().addScaledVector(dir, -0.26), root, root.clone().addScaledVector(dir, 0.05)],
            radius: () => 0.007,
            low: ink.deep,
            high: ink.main,
            rows: 2,
            around: 3,
            hub: root,
            sway: 0.9,
            luck,
          });
          cluster(l.leafy, {
            at: root.clone().addScaledVector(dir, 0.045),
            dir,
            long,
            fat: cone(0.054 * num(v, "spike") ** 0.5),
            florets: 20,
            size: 0.025,
            ink: (t, luck) => blend(one, two, Math.min(1, 0.1 + 0.7 * t + 0.3 * luck)),
            detail,
            hub: root,
            sway: 0.9,
            luck,
            seed: i * 71 + k,
          });
        }
        crown.bake();
        if (!far) stubs(l.solid, { reach: W * 0.8, high: H * 0.36, thick: 0.02, count: 4, seed: i + 5 });
        hemLeaves(crown, W * 1.25, i * 5 + 2, ink);
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.45,
      foot: 0.38 * num(v, "wide"),
      bare: 0.05,
      lush: -0.5,
      stem: { r: 0.07, top: num(v, "high") * 0.6 },
    }),
};

export default tallBush;
