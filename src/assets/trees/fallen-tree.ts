import * as T from "three";
import { blend, dice, ink, smooth } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, type Values } from "../../engine/things/types";
import { moss } from "../props/parts";
import { Bark, flat, shelf } from "./parts/bark";
import { Crown, star, type LeafForm } from "./parts/crown";
import {
  choose,
  colourKnobs,
  count,
  leafInk,
  slider,
  stage,
  swatch,
  tree,
  treeHabit,
  woodInk,
} from "./parts/stand";
import { branch } from "./parts/trunk";
import { ROUND_LEAF } from "./round-tree";

const YOUNG: LeafInk = { light: "#cbe08a", main: "#a0c86c", deep: "#639d68" },
  LEAF: LeafForm = { ...ROUND_LEAF, grain: 1 };
const UP = new T.Vector3(0, 1, 0);
/** 倒木：躺了很多年的一棵大树，一头翘着根盘，一头断得参差不齐；背上长满青苔，又冒出几棵新芽 */
export const fallenTree = tree({
  id: "fallen-tree",
  name: "倒木",
  knobs: [
    choose(
      "end",
      "根那头",
      [
        ["roots", "翘着根盘"],
        ["sawn", "锯平了"],
      ],
      ["roots", "sawn"],
      { zone: "trunk" },
    ),
    slider("long", "多长", 0.9, 2.8, 1.9, { step: 0.05, u: "米", roam: [1.5, 2.3] }),
    slider("thick", "树干多粗", 0.5, 1.7, 1, { u: "倍", roam: [0.82, 1.25] }),
    slider("bend", "树干多弯", 0, 0.5, 0.12, { step: 0.01, u: "米", roam: [0.02, 0.26] }),
    slider("stubs", "几根断枝", 0, 7, 3, { step: 1, u: "根", d: 0, roam: [2, 5] }),
    slider("moss", "苔藓", 0, 1.6, 1, { u: "倍", roam: [0.6, 1.4] }),
    slider("sprouts", "冒几棵新芽", 0, 8, 3, { step: 1, u: "棵", d: 0, roam: [2, 5] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.9, 1.15] }),
    slider("shelves", "几朵蘑菇", 0, 14, 5, { step: 1, u: "朵", d: 0, roam: [0, 9] }),
    swatch("green", "苔", "#a4c56a", ["#93bb70", "#b5c968"]),
    swatch("cap", "蘑菇", "#e2a873", ["#d98570", "#efd9b4"]),
    swatch("pale", "断开的面", "#ecc99c"),
    ...colourKnobs(
      YOUNG,
      "#94796a",
      [{ light: "#b9dc98", main: "#88bd80", deep: "#569272" }],
      ["#84706a", "#a58a72"],
    ),
  ],
  cast: [
    { end: "roots", long: 1.9, sprouts: 3 },
    { end: "roots", long: 2.3, sprouts: 5, thick: 0.9, bend: 0.24 },
    { end: "sawn", long: 1.6, sprouts: 2, thick: 1.25, shelves: 9 },
    { end: "roots", long: 1.5, sprouts: 2, thick: 1.2, moss: 1.4, shelves: 0 },
    { end: "sawn", long: 2.1, sprouts: 4, thick: 0.85, stubs: 5 },
    { end: "roots", long: 2, sprouts: 0, shelves: 8, moss: 0.7, stubs: 4 },
  ],
  staging: stage("wild valley ruin camp water", 0.95, { as: ["near", "far", "mid"], most: 1 }),
  habit: treeHabit({ give: 0.12, hz: 3, litter: undefined }),
  foot: (v) => girth(v) * 1.1,
  lying: (v) => ({ half: num(v, "long") / 2, wide: girth(v) * 0.92, tall: girth(v) * 2 }),
  leaves: 1.1,
  bare: 0.12,
  look: "broad",
  grow(l, v, i, detail) {
    const L = num(v, "long"),
      R = girth(v),
      bend = num(v, "bend") * (i % 2 ? 1 : -1),
      colours = woodInk(v),
      /* 顺着 x 躺，根在左边；半截陷在土里一点 */
      way = i % 3 === 1 ? -1 : 1,
      at = (t: number, up = 0) =>
        new T.Vector3(
          way * L * (t - 0.5),
          R * (0.86 - 0.16 * t) + up + 0.03 * Math.sin(t * 5 + i),
          bend * Math.sin(t * Math.PI) - bend * 0.4,
        ),
      path = [at(0), at(0.26), at(0.52), at(0.78), at(1)],
      first = l.solid.idx.length,
      fat = (t: number) => R * (1.06 - 0.3 * t + 0.34 * Math.exp(-t * 9) * (v.end === "roots" ? 1 : 0.35));
    limb(
      {
        path,
        radius: fat,
        lobe: (a, t) => 1 + 0.05 * Math.cos(a * 5 + i + t * 2) + 0.03 * Math.cos(a * 3 + t * 6),
        around: [20, 11, 7][detail],
        rows: [16, 8, 4][detail],
        colours,
        open: (p) => 0.55 + 0.45 * smooth(-0.02, R * 0.7, p.y),
        stuff: "bark",
        seed: i + 1,
      },
      l.solid,
    );
    const bark = new Bark(l.solid, path, colours, first, detail),
      /* 从树心往斜上方看：b 是偏离正上方多少，朝正脸为正 */
      skin = (t: number, b: number) => {
        const d = bark.curve.getTangentAt(Math.min(0.999, Math.max(0.001, t))),
          side = new T.Vector3().crossVectors(d, UP).normalize();
        if (side.z < 0) side.negate();
        const top = new T.Vector3().crossVectors(side, d).normalize();
        if (top.y < 0) top.negate();
        return bark.hit(
          bark.curve.getPointAt(Math.min(0.999, Math.max(0.001, t))),
          top.multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b)),
        );
      };
    /* 断开的面：一圈参差的木茬，里头浅，心里深一点。锯平的那头是平的，看得见年轮 */
    const face = (t: number, jag: number) => {
      const n = [16, 10, 7][detail],
        r = dice(i * 157 + Math.round(t * 50) + 9),
        p = bark.curve.getPointAt(t),
        d = bark.curve.getTangentAt(t).multiplyScalar(t > 0.5 ? 1 : -1),
        x = new T.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(),
        y = new T.Vector3().crossVectors(d, x),
        pale = ink(String(v.pale)),
        line = blend(pale, ink("#a8785a"), 0.45),
        put = (k: number, q: number, out: number, c: T.Color) => {
          const s = p
            .clone()
            .addScaledVector(x, Math.cos(q) * fat(t) * k)
            .addScaledVector(y, Math.sin(q) * fat(t) * k)
            .addScaledVector(d, out);
          return l.solid.put(
            { p: [s.x, s.y, s.z], n: [d.x, d.y + 0.15, d.z], ink: c, skin: [k * R, q * R] },
            "wood",
            6,
          );
        },
        teeth = Array.from({ length: n }, () => r.of(0.15, 1) * jag),
        rings: [k: number, tone: T.Color][] = [
          [1.0, line],
          [0.93, pale],
          [0.62, pale],
          [0.56, line],
          [0.5, pale],
          [0.24, line],
        ],
        ids = rings.map(([k, tone], m) =>
          Array.from({ length: n }, (_, j) =>
            put(k, (j / n) * 6.2832, m ? teeth[j] * (0.35 + 0.65 * k) : -0.01, tone),
          ),
        ),
        mid = put(0, 0, jag * 0.2, blend(line, pale, 0.4));
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        for (let m = 0; m + 1 < ids.length; m++)
          l.solid.quad(ids[m][j], ids[m][k], ids[m + 1][k], ids[m + 1][j]);
        l.solid.tri(mid, ids.at(-1)![j], ids.at(-1)![k]);
      }
    };
    face(1, 0.13);
    if (v.end === "sawn") face(0, 0.004);
    else {
      /* 根盘：一把粗根从断口往四面张开，抓着一团土 */
      const p = bark.curve.getPointAt(0),
        d = bark.curve.getTangentAt(0).negate(),
        x = new T.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(),
        y = new T.Vector3().crossVectors(d, x).normalize(),
        n = 9,
        soil = ink("#8d6a54"),
        m = [14, 9, 6][detail],
        clod = [
          [1.35, -0.1, 0.1],
          [1.2, 0.12, 0.5],
          [0.7, 0.24, 0.85],
        ].map(([k, out, lit], q) =>
          Array.from({ length: m }, (_, j) => {
            const a = (j / m) * 6.2832,
              rough = 1 + 0.12 * Math.sin(a * 3 + i + q),
              s = p
                .clone()
                .addScaledVector(x, Math.cos(a) * R * k * rough)
                .addScaledVector(y, Math.sin(a) * R * k * rough)
                .addScaledVector(d, R * out),
              N = d
                .clone()
                .multiplyScalar(lit)
                .addScaledVector(x, Math.cos(a) * (1 - lit))
                .addScaledVector(y, Math.sin(a) * (1 - lit))
                .normalize();
            s.y = Math.max(-0.04, s.y);
            return l.solid.put(
              {
                p: [s.x, s.y, s.z],
                n: [N.x, N.y, N.z],
                ink: blend(soil, ink("#b18f72"), lit * 0.4 + (j % 2) * 0.1),
                skin: [s.z, s.y],
              },
              "mortar",
              7,
            );
          }),
        ),
        hub = p.clone().addScaledVector(d, R * 0.3),
        mid = l.solid.put(
          {
            p: [hub.x, hub.y, hub.z],
            n: [d.x, d.y, d.z],
            ink: blend(soil, ink("#b18f72"), 0.4),
            skin: [0, 0],
          },
          "mortar",
          7,
        );
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        for (let q = 0; q < 2; q++) l.solid.quad(clod[q][j], clod[q][k], clod[q + 1][k], clod[q + 1][j]);
        l.solid.tri(mid, clod[2][j], clod[2][k]);
      }
      for (let k = 0; k < n; k++) {
        const r = dice(i * 157 + k * 7 + 90),
          a = (k / n) * 6.2832 + r.of(-0.2, 0.2),
          out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)),
          /* 朝下的那几根扎进土里，短一点 */
          long = R * r.of(1.5, 2.5) * (out.y < -0.3 ? 0.6 : 1),
          spin = new T.Vector3().crossVectors(d, out).multiplyScalar(r.of(-0.5, 0.5)),
          q = (s: number, f: number, w = 0) =>
            p.clone().addScaledVector(out, s).addScaledVector(d, f).addScaledVector(spin, w);
        limb(
          {
            path: [
              q(R * 0.5, -R * 0.5),
              q(R * 1.0, -R * 0.02),
              q(R + long * 0.4, R * 0.12, long * 0.3),
              q(R + long * 0.8, -R * 0.02, long * 0.8),
            ],
            radius: (t) => R * r.at(40) * 0.06 + R * (0.34 - 0.27 * t),
            around: [7, 5, 3][detail],
            rows: [8, 5, 3][detail],
            cap: true,
            colours,
            seed: k + 2,
          },
          l.solid,
        );
      }
    }
    /* 断枝：朝天、朝正脸的几截 */
    for (let k = 0; k < count(v, "stubs"); k++) {
      const r = dice(i * 157 + k * 11 + 200),
        t = 0.2 + 0.66 * ((k + r.of(0.2, 0.8)) / Math.max(1, count(v, "stubs"))),
        g = skin(t, (k % 2 ? 1 : -1) * r.of(0.35, 1.0));
      if (!g) continue;
      const from = bark.curve.getPointAt(t),
        out = g.p.clone().sub(from).normalize().addScaledVector(bark.curve.getTangentAt(t), 0.45).normalize();
      branch(
        l.solid,
        {
          from,
          to: from.clone().addScaledVector(out, g.far + r.of(0.09, 0.26)),
          thick: R * r.of(0.24, 0.34),
          tip: 0.72,
          stem: R * 0.6,
          sag: 0.02,
          colours,
          shade: 1e6,
          seed: k + i,
          cap: true,
        },
        detail,
      );
    }
    /* 青苔铺在背上，往两边垂下来 */
    const green = ink(String(v.green)),
      hex = (c: T.Color) => "#" + c.getHexString(),
      much = num(v, "moss");
    if (much > 0.04)
      for (let k = 0; k < (detail === 2 ? 2 : 5); k++) {
        const r = dice(i * 157 + k * 13 + 400),
          t0 = [0.4, 0.74, 0.16, 0.57, 0.9][k],
          b0 = [0.05, 0.3, -0.2, 0.75, -0.1][k] + r.of(-0.12, 0.12),
          big = [1, 0.72, 0.6, 0.4, 0.42][k] * much;
        let last = { p: at(t0, R), n: UP };
        moss(
          {
            on: (u, w) => (last = skin(t0 + u / L, b0 + w / R) ?? last),
            size: [0.24 * big, Math.min(R * 1.25, 0.17 * big)],
            thick: 0.013,
            seed: i * 11 + k,
            light: hex(blend(green, ink("#d6e79a"), 0.55)),
            deep: hex(blend(green, ink("#6fa253"), 0.55)),
            around: [k ? 13 : 22, k ? 7 : 11, 5][detail],
          },
          l.solid,
        );
      }
    /* 蘑菇：贴着正脸这一侧，一层层 */
    for (let k = 0; k < count(v, "shelves"); k++) {
      const r = dice(i * 157 + k * 5 + 600),
        bunch = k % 2 ? 0.66 : 0.3,
        g = skin(bunch + ((k >> 1) - 1.4) * 0.042 + r.of(-0.012, 0.012), r.of(0.85, 1.35));
      if (g) shelf(l.solid, g, { R: R * r.of(0.28, 0.46), colour: String(v.cap), seed: k, detail });
    }
    /* 新芽：细细一根，顶着两三层圆叶 */
    const crown = new Crown(l.leafy, detail, leafInk(v), 0.4);
    for (let k = 0; k < count(v, "sprouts"); k++) {
      const r = dice(i * 157 + k * 17 + 800),
        n = count(v, "sprouts"),
        g = skin(0.14 + (0.76 * (k + r.of(0.25, 0.75))) / n, r.of(-0.25, 0.25));
      if (!g) continue;
      const tall = r.of(0.2, 0.46) * (k % 2 ? 0.7 : 1),
        tip = g.p.clone().add(new T.Vector3(r.of(-0.06, 0.06), tall, r.of(-0.05, 0.05))),
        size = 0.15 * num(v, "leaf") * (0.6 + tall);
      limb(
        {
          path: [
            g.p.clone().addScaledVector(g.n, -0.02),
            g.p
              .clone()
              .lerp(tip, 0.5)
              .add(flat(r() * 6.28, 0.02)),
            tip,
          ],
          radius: (t) => 0.0125 * (1 - 0.5 * t),
          around: detail ? 4 : 6,
          rows: detail ? 2 : 5,
          colours: { base: "#a3a466", light: "#c9cc88", shade: "#7a7a55" },
          seed: k,
        },
        l.solid,
      );
      const floors = tall > 0.3 ? 3 : 2;
      for (let f = 0; f < floors; f++) {
        const u = 1 - (f / floors) * 0.62;
        star(
          crown,
          {
            at: g.p.clone().lerp(tip, u),
            dir: new T.Vector3(r.of(-0.15, 0.15), 1, r.of(-0.15, 0.15)).normalize(),
            size: size * (f ? 1.08 : 0.86),
            lit: 0.78 - f * 0.2,
            puff: UP,
          },
          { form: LEAF, leaves: f ? 4 : 5, seed: i * 40 + k * 5 + f, up: f ? [-0.05, 0.25] : [0.25, 0.7] },
        );
      }
    }
    crown.bake();
  },
});
/** 树干最粗的地方，半径，米 */
const girth = (v: Values) => 0.165 * num(v, "thick");

export default fallenTree;
