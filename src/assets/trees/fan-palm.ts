import * as T from "three";
import { dice, type Lump, type V3 } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import { cups, DRY } from "./palm-tree";
import { flat } from "./parts/bark";
import { ball } from "./parts/ball";
import { Crown } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";

const FAN: LeafInk = { light: "#b9d889", main: "#84bb78", deep: "#4c9068" };
const UP = new T.Vector3(0, 1, 0);
/**
 * 一把蒲扇：一根长柄挑着，扇面打着褶，边上裂成一条条圆头的指头，往下耷拉。
 * 整把算一张网格：每条褶一根指头，褶脊亮、褶沟暗
 */
const fan = (
  c: Crown,
  o: {
    at: T.Vector3;
    yaw: number;
    /** 柄抬多高，弧度 */ up: number;
    /** 柄多长、扇面多大，米 */ stalk: number;
    R: number;
    /** 几条褶 */ ribs: number;
    /** 尖儿往下耷拉多少 */ droop: number;
    /** 张开多大，弧度 */ open: number;
    lit: number;
    seed: number;
    dry?: boolean;
  },
) => {
  const r = dice(o.seed),
    out = flat(o.yaw),
    dir = out.clone().multiplyScalar(Math.cos(o.up)).addScaledVector(UP, Math.sin(o.up)),
    /* 柄先直着出去，再被扇面坠弯一点 */
    hub3 = o.at
      .clone()
      .addScaledVector(dir, o.stalk)
      .add(new T.Vector3(0, -o.stalk * 0.12, 0)),
    tip = dir.clone().addScaledVector(UP, -0.42).normalize(),
    side = new T.Vector3(-out.z, 0, out.x).applyAxisAngle(tip, r.of(-0.25, 0.25)),
    face = new T.Vector3().crossVectors(side, tip).normalize();
  if (face.y < 0) face.negate();
  const own = o.dry ? DRY : undefined,
    ink = o.dry ? DRY : c.ink,
    luck = r(),
    hub: V3 = [hub3.x, hub3.y, hub3.z],
    puff = out
      .clone()
      .multiplyScalar(0.6)
      .add(new T.Vector3(0, 0.8, 0))
      .normalize(),
    /* 扇面自己是个浅碗：越往边上越往下弯 */
    put = (a: number, far: number, lift: number, k: number, sideways = 0) => {
      const p = hub3
          .clone()
          .addScaledVector(tip, Math.cos(a) * far * o.R)
          .addScaledVector(side, Math.sin(a) * far * o.R)
          .addScaledVector(face, (lift - 0.16 * far * far) * o.R)
          .add(new T.Vector3(0, -o.droop * far ** 3 * o.R, 0)),
        n = face.clone().addScaledVector(side, sideways).lerp(puff, 0.78).normalize();
      return c.into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c.colour(k, own), side: 0.5 + far * 0.8 },
        hub,
        o.dry ? 0.3 : 0.9,
        far * 0.8,
        luck,
      );
    },
    n = o.ribs,
    mid = put(0, 0, 0.02, o.lit + 0.36),
    step = (o.open * 2) / n;
  for (let j = 0; j < n; j++) {
    const a = -o.open + (j + 0.5) * step,
      /* 中间的褶长，两边的短 */
      long = (1 - 0.2 * (Math.abs(a) / o.open) ** 2) * r.of(0.94, 1.05),
      shade = (j % 2 ? 0.04 : -0.04) + r.of(-0.03, 0.03),
      root = 0.62 * long,
      A = put(a - step / 2, root, -0.035, o.lit - 0.12 + shade, -0.35),
      B = put(a + step / 2, root, -0.035, o.lit - 0.12 + shade, 0.35),
      M = put(a, root * 1.02, 0.05, o.lit + 0.16 + shade),
      /* 指头是圆钝的，不是一根根刺 */
      lean = r.of(-0.05, 0.05),
      [E, G] = [-0.13, 0.13].map((q) => put(a + lean + step * q, long, 0, o.lit + 0.32 + shade));
    c.into.tri(mid, A, M);
    c.into.tri(mid, M, B);
    c.into.tri(A, E, M);
    c.into.tri(E, G, M);
    c.into.tri(M, G, B);
  }
  /* 柄：三棱的一根，浅绿 */
  const green = c.colour(0.72, ink),
    w = 0.011 * (o.R / 0.45) + 0.003,
    bend = o.at
      .clone()
      .lerp(hub3, 0.55)
      .addScaledVector(UP, o.stalk * 0.05);
  let last: number[] | undefined;
  for (const [q, k] of [
    [o.at, 1.2],
    [bend, 1],
    [hub3, 0.8],
  ] as [T.Vector3, number][]) {
    const row = [0, 1, 2].map((j) => {
      const b = j * 2.094,
        m = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(face, Math.sin(b));
      return c.into.put(
        {
          p: [q.x + m.x * w * k, q.y + m.y * w * k, q.z + m.z * w * k],
          n: [puff.x, puff.y, puff.z],
          ink: green,
        },
        hub,
        0.4,
        0,
        luck,
      );
    });
    if (last)
      for (let j = 0; j < 3; j++) {
        const m = (j + 1) % 3;
        c.into.tri(last[j], last[m], row[m]);
        c.into.tri(last[j], row[m], row[j]);
      }
    last = row;
  }
};
/** 蒲葵：叶子是一把把打着褶的大蒲扇，长柄挑着，从树头上往四面伸；底下的老叶枯了，贴着树干垂着 */
export const fanPalm = tree({
  id: "fan-palm",
  name: "蒲葵",
  knobs: [
    choose(
      "form",
      "几棵",
      [
        ["one", "一棵"],
        ["twin", "一高一矮"],
        ["low", "没有干，贴地一丛"],
      ],
      ["one", "twin", "low"],
      { zone: "whole" },
    ),
    slider("tall", "树干多高", 0.4, 2.4, 1.15, { u: "米", roam: [0.8, 1.8] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.25] }),
    slider("curve", "树干多弯", 0, 1, 0.1, { step: 0.02, u: "米", roam: [0, 0.36] }),
    slider("fans", "几片大叶", 5, 24, 15, { step: 1, u: "片", d: 0, roam: [12, 18] }),
    slider("size", "扇面多大", 0.2, 0.8, 0.44, { step: 0.02, u: "米", roam: [0.38, 0.52] }),
    slider("stalk", "叶柄多长", 0.1, 0.8, 0.38, { step: 0.02, u: "米", roam: [0.3, 0.48] }),
    slider("ribs", "一把几条褶", 6, 18, 12, { step: 1, u: "条", d: 0, roam: [10, 14] }),
    slider("droop", "叶子往下弯", 0, 1, 0.3, { roam: [0.12, 0.55] }),
    slider("skirt", "几片枯叶", 0, 14, 6, { step: 1, u: "片", d: 0, roam: [0, 11] }),
    slider("berries", "几串小果", 0, 5, 0, { step: 1, u: "串", d: 0, roam: [0, 3] }),
    ...colourKnobs(
      FAN,
      "#a98a70",
      [
        { light: "#cbdc92", main: "#9cc274", deep: "#5f9964" },
        { light: "#b4d3ad", main: "#82b391", deep: "#52897a" },
      ],
      ["#97806f", "#b89a7c"],
    ),
  ],
  cast: [
    { form: "one", tall: 1.15, skirt: 6 },
    { form: "one", tall: 1.8, skirt: 11, curve: 0.3, thick: 0.85 },
    { form: "low", tall: 0.4, skirt: 0, fans: 16, stalk: 0.48, size: 0.46 },
    { form: "twin", tall: 1.5, skirt: 5, fans: 13 },
    { form: "one", tall: 0.8, skirt: 3, thick: 1.25, size: 0.54, fans: 14 },
    { form: "twin", tall: 1.1, skirt: 0, curve: 0.3, fans: 12, berries: 3 },
  ],
  turns: false,
  staging: stage("coast water garden camp village", 0.7, {
    as: ["tree", "far", "near"],
    most: 4,
    clime: "hot",
  }),
  habit: treeHabit({ give: 0.7, rustle: 1.5, litter: undefined }),
  foot: (v) => (v.form === "low" ? 0.16 : 0.125 * 1.4 * num(v, "thick") * (v.form === "twin" ? 1.6 : 1)),
  leaves: 1.1,
  bare: 0.16,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), 0),
      turn = (i % 2 ? 0 : Math.PI) + 0.3;
    if (v.form === "twin") {
      one(l, crown, v, i, detail, { k: 1, yaw: turn, at: flat(turn, 0.1) });
      one(l, crown, v, i + 6, detail, { k: 0.62, yaw: turn + Math.PI, at: flat(turn + Math.PI, 0.13) });
    } else one(l, crown, v, i, detail, { k: 1, yaw: dice(i * 7 + 1)() * 6.28 });
    crown.bake();
  },
});
/** 一棵。k 是几成大，yaw 往哪歪 */
const one = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o: { k: number; yaw: number; at?: T.Vector3 },
) => {
  const r = dice(i * 151 + 43),
    low = str(v, "form") === "low",
    H = low ? 0.1 : num(v, "tall") * o.k,
    small = 0.5 + 0.5 * o.k,
    thick = 0.125 * num(v, "thick") * small,
    bow = num(v, "curve") * o.k + (o.at ? 0.12 : 0),
    on = (k: number, y: number) => flat(o.yaw, bow * k, y).add(o.at ?? new T.Vector3()),
    path = [on(0, -0.06), on(0.3, H * 0.28), on(0.7, H * 0.62), on(1, H)],
    top = path[3];
  /* 树干：一圈挨一圈的老叶柄印子，比椰子树密 */
  if (!low)
    cups(l.solid, {
      path,
      thick: (t) => thick * (0.3 * Math.exp(-t * 8) + 1.02 - 0.14 * t),
      rings: detail === 2 ? 3 : Math.max(4, Math.round(H * 9)),
      around: [11, 7, 5][detail],
      colours: woodInk(v),
      detail,
      seed: i + 1,
    });
  const n = Math.max(5, Math.round(count(v, "fans") * (0.55 + 0.45 * o.k))),
    ribs = detail === 0 ? count(v, "ribs") : Math.round(count(v, "ribs") * (detail === 1 ? 0.75 : 0.5)),
    a0 = r() * 6.28;
  for (let k = 0; k < n; k++) {
    const r = dice(i * 151 + k * 13 + 300),
      /* 从正中往外：越外圈越平，最外面一圈垂下来 */
      t = (k + 0.5) / n,
      up = (low ? 1.25 : 1.32) - (low ? 0.95 : 1.5) * t ** 0.9 + r.of(-0.1, 0.1);
    fan(crown, {
      at: top.clone().add(flat(a0 + k * 2.399963, thick * 0.5, -0.05 * t)),
      yaw: a0 + k * 2.399963 + r.of(-0.2, 0.2),
      up,
      stalk: num(v, "stalk") * small * (0.72 + 0.42 * t) * r.of(0.9, 1.1),
      R: num(v, "size") * small * r.of(0.9, 1.08) * (1 - 0.14 * (1 - t)),
      ribs,
      droop: num(v, "droop") * (0.6 + 0.8 * t),
      open: 1.95 + r.of(-0.12, 0.12),
      lit: 0.52 - 0.3 * t + r.of(-0.05, 0.05),
      seed: i * 70 + k,
    });
  }
  const skirt = low ? 0 : Math.round(count(v, "skirt") * small);
  for (let k = 0; k < skirt; k++) {
    const r = dice(i * 151 + k * 9 + 700);
    fan(crown, {
      at: top.clone().add(flat(a0 + 1 + k * 2.399963, thick * 0.8, -0.06 - 0.05 * (k % 3))),
      yaw: a0 + 1 + k * 2.399963,
      up: r.of(-1.15, -0.85),
      stalk: num(v, "stalk") * small * 0.34,
      R: num(v, "size") * small * r.of(0.6, 0.74),
      ribs: Math.max(5, Math.round(ribs * 0.7)),
      droop: 0.3,
      open: 1.1,
      lit: r.of(0.3, 0.6),
      seed: i * 70 + k + 40,
      dry: true,
    });
  }
  crown.pith(top.clone().setY(top.y + 0.02), thick * 0.92, thick * 0.9, i + 5, -0.6);
  /* 一串串蓝黑的小果 */
  for (let k = 0; k < count(v, "berries") * (o.k < 1 ? 0 : 1); k++) {
    const a = a0 + 0.8 + k * 1.9;
    for (let j = 0; j < (detail === 2 ? 3 : 8); j++) {
      const t = (j + 0.5) / (detail === 2 ? 3 : 8);
      ball(crown.into, {
        at: top
          .clone()
          .add(flat(a, thick + 0.16 * Math.sin(t * 2.2) + (j % 2) * 0.02, 0.02 - 0.34 * t * t))
          .add(flat(a + 1.57, (j % 3) * 0.022 - 0.022)),
        size: (detail === 2 ? 0.04 : 0.028) * (1 - 0.25 * t),
        colour: j % 3 ? "#5f6f9a" : "#7d8bb0",
        shine: UP,
        detail: detail === 0 ? 1 : 2,
        hub: top,
        sway: 0.4,
        seed: k * 9 + j,
      });
    }
  }
};

export default fanPalm;
