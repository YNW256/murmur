import { rooted } from "../props/rooted";
import * as T from "three";
import { dice, place } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Block, type Foot, type Put } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { cropInk, palm, pumpkin, tendril, VINE_STEM } from "./crops";
import { LOOKS, looks, stand, vec } from "./common";
import { bale, choice, crateBox, hamper, roam, suit } from "./trinkets";

const SPAN = 0.45,
  UNIT = 0.2;

/** 南瓜：一堆大小不一的，旁边爬着藤，举着大叶子 */
export const pumpkins: Asset = {
  id: "pumpkins",
  name: "南瓜",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "base",
      "底下垫着",
      "none",
      [
        ["none", "就在地上"],
        ["bale", "一捆干草"],
        ["crate", "木箱里装着"],
        ["basket", "藤筐里装着"],
      ],
      ["none", "bale", "none", "crate", "basket"],
    ),
    roam(count("many", "几个", 1, 9, 4), [1, 7]),
    roam(metres("big", "最大的多大", 0.08, 0.45, 0.2, 0.01), [0.15, 0.27]),
    { t: "num", key: "vary", name: "大小差多少", min: 0, max: 1, step: 0.05, at: 0.55, d: 2, roam: 0.35 },
    {
      t: "num",
      key: "squash",
      name: "多扁",
      min: 0.5,
      max: 1.2,
      step: 0.02,
      at: 0.8,
      u: "倍",
      d: 2,
      roam: [0.52, 1.14],
    },
    roam(count("ribs", "几瓣", 5, 16, 9), [6, 12]),
    { t: "num", key: "loose", name: "散多开", min: 0, max: 1, step: 0.05, at: 0.1, d: 2, roam: [0, 0.4] },
    roam(count("vines", "几根藤", 0, 7, 3), [0, 5]),
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.4,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: 0.25,
    },
    ...suit(
      "skin:0:3",
      [
        ["#e98a48", "#f0b155"],
        ["#e98a48", "#f0b155"],
        ["#f1e3c6", "#e98a48"],
        ["#9db07f", "#eaa055"],
        ["#d96f47", "#f3e2bd"],
        ["#f0b155", "#8fa87a"],
        ["#b9c6b4", "#e9935a"],
      ],
      colour("skin", "南瓜", "#e98a48"),
      colour("other", "另一种南瓜", "#f0b155"),
    ),
    colour("green", "藤叶", "#74ad58"),
  ],
  pieces: (v) => [
    ...["skin", "other"].flatMap((c) =>
      looks("pumpkin", { squash: v.squash, ribs: v.ribs, c: v[c] }, (l, i, detail) =>
        pumpkin(l.solid, {
          at: [0, -0.012, 0],
          r: UNIT,
          squash: num(v, "squash") * [1, 0.94, 1.08, 0.88][i],
          ribs: Math.max(5, num(v, "ribs") + [0, 1, -1, 0][i]),
          colour: str(v, c),
          seed: i * 17 + 3,
          detail,
        }),
      ),
    ),
    /* 一根藤：贴着地爬一小段，举起两三片大叶子，梢头打个卷 */
    ...looks("pumpkin-vine", { leaf: v.leaf, green: v.green }, (l, i, detail) => {
      const r = dice(i * 53 + 7),
        k = num(v, "leaf"),
        green = cropInk(str(v, "green")),
        bend = r.of(-0.12, 0.12),
        path = [
          vec(-0.02, 0.02, 0),
          vec(0.07, 0.05, bend * 0.4),
          vec(0.17, 0.028, bend),
          vec(0.26, 0.03, bend * 0.7),
        ];
      limb(
        {
          path,
          radius: (t) => 0.0095 * (1.15 - 0.5 * t),
          around: detail ? 4 : 6,
          rows: [10, 6, 4][detail],
          colours: VINE_STEM,
          stuff: "plaster",
          seed: i,
        },
        l.solid,
      );
      if (detail < 2) tendril(l.solid, path[3], r.of(-0.5, 0.5), 0.1, detail, i);
      const n = 2 + (i % 2);
      for (let q = 0; q < n; q++) {
        const t = (q + 0.3) / n,
          foot = new T.CatmullRomCurve3(path).getPoint(t),
          side = (q + i) % 2 ? 1 : -1,
          high = (q ? r.of(0.11, 0.15) : r.of(0.16, 0.2)) * (0.6 + 0.4 * k),
          head = foot.clone().add(vec(r.of(-0.02, 0.05), high, side * r.of(0.04, 0.075))),
          yaw = side * r.of(0.5, 1.1),
          /* 叶尖往下挂，叶面朝外，从旁边看才看得到一整片 */
          tip = vec(Math.cos(yaw), -r.of(0.75, 1.15), Math.sin(yaw)),
          lit = q ? r.of(0.45, 0.65) : 0.8;
        limb(
          {
            path: [
              foot,
              foot
                .clone()
                .lerp(head, 0.55)
                .add(vec(0, 0.02, 0)),
              head,
            ],
            radius: () => 0.0065,
            around: detail ? 3 : 5,
            rows: detail === 2 ? 2 : 4,
            colours: VINE_STEM,
            stuff: "plaster",
            seed: i + q,
          },
          l.solid,
        );
        palm(l.leafy, {
          at: head,
          tip,
          face: vec(tip.x, 0.9, tip.z),
          size: 0.19 * k * r.of(0.88, 1.12),
          ink: green,
          lit,
          puff: vec(tip.x * 0.4, 0.9, tip.z * 0.4).normalize(),
          sway: 0.5,
          luck: r(),
          detail,
          droop: 0.36,
        });
      }
    }),
    ...looks("pumpkin-base", { base: v.base, c: v.skin, o: v.other }, (l, i, detail) => {
      const base = str(v, "base"),
        r = dice(i * 11 + 2);
      if (base === "bale") bale(l.solid, place([0, 0, 0]), [0.46, 0.22, 0.29], i + 2, detail);
      else if (base === "crate") {
        crateBox(l, place([0, 0, 0]), [0.42, 0.17, 0.28], { seed: i + 3, detail });
        for (let k = 0; k < (detail === 2 ? 2 : 4); k++)
          pumpkin(l.solid, {
            at: [
              (k % 2 ? 0.1 : -0.1) + r.of(-0.02, 0.02) + (k > 1 ? 0.03 : 0),
              0.055 + (k > 1 ? 0.01 : 0),
              k > 1 ? 0.06 : -0.06,
            ],
            r: 0.092 * r.of(0.85, 1.12),
            squash: 0.82,
            ribs: 8,
            colour: str(v, k % 3 === 1 ? "other" : "skin"),
            seed: i * 7 + k,
            detail: detail === 0 ? 1 : 2,
            small: true,
          });
      } else if (base === "basket") {
        hamper(l, [0, 0, 0], 0.17, { load: "hay", seed: i + 1, detail, tall: 0.9 });
        for (let k = 0; k < (detail === 2 ? 1 : 3); k++)
          pumpkin(l.solid, {
            at: [Math.sin(k * 2.1 + i) * 0.075, 0.125, Math.cos(k * 2.1 + i) * 0.075],
            r: 0.085 * r.of(0.9, 1.1),
            squash: 0.82,
            ribs: 8,
            colour: str(v, k % 2 ? "other" : "skin"),
            seed: i * 5 + k,
            detail: detail === 0 ? 1 : 2,
            small: true,
          });
      }
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 73 + 9),
      base = str(v, "base"),
      n = num(v, "many"),
      big = num(v, "big"),
      vary = num(v, "vary"),
      squash = num(v, "squash"),
      loose = num(v, "loose"),
      spots: { x: number; z: number; R: number }[] = [],
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [];
    /* 垫着的东西自己占一块地方，南瓜绕着它摆，最大的那个坐在上头 */
    const high = base === "bale" ? 0.22 : base === "crate" ? 0.16 : base === "basket" ? 0.2 : 0,
      wideOf = base === "bale" ? 0.24 : base === "crate" ? 0.2 : 0.17;
    if (base !== "none") {
      puts.push({ piece: LOOKS * 3 + (site.seed % LOOKS), m: place([0, 0, 0], r.of(-0.4, 0.4)), lie: true });
      spots.push({ x: 0, z: 0, R: wideOf });
      feet.push({ x: 0, z: 0, rx: wideOf * 1.05, rz: wideOf * 0.85, dark: 0.5 });
      blocks.push({ t: "post", x: 0, z: 0, r: wideOf, top: high });
      if (base === "bale") {
        const R = Math.min(big, 0.2);
        puts.push({
          piece: site.seed % LOOKS,
          m: place([0, high, 0], r() * 6.28, R / UNIT),
          lie: true,
          part: true,
        });
        blocks.push({ t: "ball", x: 0, y: high + R * squash * 0.9, z: 0, r: R });
      }
    }
    for (let i = base === "none" ? 0 : 1; i < n; i++) {
      /* 大的一个，往后越来越小，不是匀着减 */
      const R = big * (i ? 1 - vary * (0.42 + 0.58 * ((i * 0.618) % 1)) : 1) * r.of(0.95, 1.05);
      let at = { x: 0, z: 0, R },
        least = Infinity;
      /* 挨着已经放好的，挑离中间最近的空位；前面先占满，一堆才有个正面 */
      for (let t = 0; i && t < 60; t++) {
        const s = spots[Math.floor(r() * spots.length)],
          a = r() * Math.PI * 2,
          d = (s.R + R) * (0.94 + loose * r.of(0.2, 1.1)),
          x = s.x + Math.sin(a) * d,
          z = s.z + Math.cos(a) * d,
          far = Math.hypot(x, z - big * 0.6);
        if (far > least || spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q.R + R) * 0.93)) continue;
        least = far;
        at = { x, z, R };
      }
      if (i && least === Infinity) continue;
      spots.push(at);
      /* 只有一个孤零零的时候，也还是第一件 */
      const other = i ? (i % 2 ? 1 : 0) : 0;
      puts.push({
        piece: other * LOOKS + ((site.seed + i * 3) % LOOKS),
        m: place([at.x, 0, at.z], r() * 6.28, at.R / UNIT),
        tint:
          i && !other
            ? [r.of(0.93, 1), r.of(0.8, 0.92), r.of(0.76, 0.9)]
            : [1, r.of(0.95, 1.05), r.of(0.9, 1.05)],
        lie: true,
      });
      feet.push({ x: at.x, z: at.z, rx: at.R * 0.86, rz: at.R * 0.86, dark: 0.5 });
      blocks.push({ t: "ball", x: at.x, y: at.R * squash * 0.9, z: at.z, r: at.R });
    }
    /* 藤从瓜堆边上往外爬 */
    const vines = num(v, "vines"),
      from = r() * 6.28;
    for (let i = 0; i < vines; i++) {
      const s = spots[i % spots.length],
        a = i ? from + (i * Math.PI * 2) / vines + r.of(-0.3, 0.3) : 2.4;
      let x = s.x + Math.sin(a) * s.R * 0.8,
        z = s.z + Math.cos(a) * s.R * 0.8;
      for (let t = 0; t < 12 && spots.some((q) => Math.hypot(q.x - x, q.z - z) < q.R * 0.86); t++) {
        x += Math.sin(a) * 0.02;
        z += Math.cos(a) * 0.02;
      }
      const k = Math.min(1.25, 0.55 + big * 2.3) * r.of(0.9, 1.1);
      puts.push({
        piece: LOOKS * 2 + ((site.seed + i) % LOOKS),
        m: place([x, 0, z], a - Math.PI / 2 + r.of(-0.4, 0.4), k),
        lie: true,
      });
      feet.push({ x: x + Math.sin(a) * 0.05, z: z + Math.cos(a) * 0.05, rx: 0.06, rz: 0.06, dark: 0.2 });
    }
    return stand(site, SPAN, { puts, feet, blocks });
  },
};

pumpkins.staging = { as: ["near", "far"], mood: ["farm", "village", "festival"], wide: 0.45, most: 2 };
export default rooted(pumpkins);
