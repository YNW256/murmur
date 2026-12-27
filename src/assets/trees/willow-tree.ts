import * as T from "three";
import { blend, dice, ink, smooth, type Lump } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import type { LeafInk } from "../../engine/kit/leaves";
import { Crown, type LeafForm } from "./parts/crown";
import { Bark, dress, extraKnob, FACE } from "./parts/bark";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

const WILLOW: LeafInk = { light: "#bcd573", main: "#98c062", deep: "#669c61" };
const LEAF: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, t ** 0.86 * 0.985 + 0.01)) ** 0.66,
  half: 0.25,
  rise: -0.06,
  curl: 0.07,
  cup: 0.14,
  ragged: 0,
  fade: 0.52,
  grain: 4,
};
/** 柳树：弯弯的树干，垂枝从树顶四面披下来，长短不一，像一把伞，底下露着树干 */
export const willowTree = tree({
  id: "willow-tree",
  name: "柳树",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["one", "独干"],
        ["twin", "双干"],
      ],
      ["one", "twin"],
      { zone: "trunk" },
    ),
    choose(
      "shape",
      "树冠样子",
      [
        ["round", "四面垂"],
        ["side", "往一边披"],
      ],
      ["round", "side"],
      { zone: "crown" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("tall", "多高", 1, 2.8, 1.98, { u: "米", roam: [1.6, 2.5] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.4] }),
    slider("bend", "树干多弯", 0, 0.45, 0.26, { step: 0.01, u: "米", roam: [0.12, 0.4] }),
    slider("wide", "大枝伸多远", 0.4, 1.4, 0.94, { step: 0.02, u: "米", roam: [0.74, 1.14] }),
    slider("boughs", "几股大枝", 3, 9, 7, { step: 1, u: "股", d: 0 }),
    slider("strands", "一股几条", 1, 9, 5, { step: 1, u: "条", d: 0, roam: [4, 5] }),
    slider("hang", "垂多长", 0.2, 1, 0.72, { roam: [0.5, 0.95] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("swing", "风里摆多大", 0, 3, 1, { u: "倍" }),
    ...colourKnobs(
      WILLOW,
      undefined,
      [
        { light: "#c9dcaa", main: "#9cbf90", deep: "#6d9a80" },
        { light: "#e6dd84", main: "#cbc163", deep: "#97a05c" },
        { light: "#a8cc7c", main: "#7fb06a", deep: "#558c62" },
      ],
      ["#97806a", "#8f7768"],
    ),
  ],
  cast: [
    { form: "one", shape: "round", extra: "none", tall: 1.98, wide: 0.94, hang: 0.72 },
    { form: "one", shape: "round", extra: "none", tall: 2.6, wide: 0.86, hang: 0.94, strands: 4, leaf: 1.1 },
    {
      form: "one",
      shape: "round",
      extra: "hollow",
      tall: 1.62,
      wide: 1.1,
      hang: 0.46,
      thick: 1.5,
      bend: 0.12,
    },
    { form: "one", shape: "side", extra: "none", tall: 2.0, wide: 1.0, hang: 0.8, bend: 0.42, strands: 5 },
    { form: "twin", shape: "round", extra: "none", tall: 2.2, wide: 1.1, hang: 0.62, bend: 0.3 },
    { form: "one", shape: "round", extra: "moss", tall: 1.8, wide: 0.72, hang: 0.9, strands: 4, thick: 1.2 },
  ],
  turns: true,
  staging: stage("water village valley east garden", 0.85, {
    as: ["tree", "far", "hero"],
    most: 2,
    clime: "cool",
  }),
  foot: (v) => 0.12 * 1.95 * num(v, "thick") * (v.form === "twin" ? 1.2 : 1),
  top: 0.8,
  grow: (l, v, i, detail) => growWeeping(l, v, i, detail),
});
/** 垂枝上的一处：在哪、朝外的方向、走到几成、多亮 */
export type Drop = {
  at: T.Vector3;
  out: T.Vector3;
  t: number;
  lit: number;
  sway: number;
  luck: number;
  seed: number;
};
/** 长一棵垂枝的树。hang 不写就长柳叶；垂枝樱在这里换成一朵朵小花，gap 是隔多远一朵 */
export const growWeeping = (
  l: Lump,
  v: Values,
  i: number,
  detail: Detail,
  hang?: {
    gap: number;
    put(c: Crown, d: Drop): void;
    ink: LeafInk;
    fate: number;
    /** 树顶上盖着的一层 */ crest(c: Crown, at: T.Vector3, R: number, tall: number): void;
  },
) => {
  const r = dice(i * 59 + 41),
    tall = num(v, "tall"),
    thick = 0.12 * num(v, "thick"),
    bend = num(v, "bend"),
    wide = num(v, "wide"),
    swing = num(v, "swing"),
    colours = woodInk(v),
    far = detail === 2,
    size = 0.215 * num(v, "leaf"),
    a0 = i * 1.9 + 0.4,
    /* 树干往 a0 那边弯出去，再弯回来；大枝也往一边偏，左右才不一样 */
    side = (k: number, y: number) => new T.Vector3(Math.cos(a0) * bend * k, y, Math.sin(a0) * bend * k),
    fork = side(-0.1, tall * 0.6),
    top = side(-0.3, tall * 0.82),
    shade = tall * 0.74,
    crown = new Crown(l.leafy, detail, hang?.ink ?? leafInk(v), 0.6),
    stem = hang ? ink("#9a7565") : blend(ink(leafInk(v).main), ink("#857a48"), 0.6),
    twin = v.form === "twin",
    /* 往一边披：弯过去的那边伸得远、垂得长 */
    lop = str(v, "shape") === "side",
    path = [
      new T.Vector3(0, -0.05, 0),
      side(0.4, tall * 0.1),
      side(1, tall * 0.27),
      side(0.55, tall * 0.44),
      fork,
      top,
    ],
    first = l.solid.idx.length;
  /* 花云换季怎么过，要在挂第一条垂枝之前说好 */
  if (hang) crown.fate = hang.fate;
  if (twin)
    trunk(
      l.solid,
      {
        path: [
          side(-0.2, -0.05),
          side(-0.6, tall * 0.1),
          side(-1.15, tall * 0.28),
          side(-1.05, tall * 0.48),
          side(-0.7, tall * 0.76),
        ],
        thick: thick * 0.72,
        slim: true,
        taper: 0.42,
        toes: 4,
        turn: 1,
        colours,
        shade,
        seed: i + 5,
      },
      detail,
    );
  const from2 = l.solid.idx.length;
  trunk(
    l.solid,
    {
      path,
      thick,
      slim: twin,
      taper: 0.42,
      toes: 5,
      turn: r() * 6,
      colours,
      shade,
      seed: i + 1,
    },
    detail,
  );
  dress(l, new Bark(l.solid, path, colours, twin ? from2 : first, detail), str(v, "extra"), {
    high: tall * 0.5,
    side: FACE + (i - 2.5) * 0.2,
    seed: i + 1,
    shade,
  });
  /**
   * 一条垂枝：从树顶披过来，翻过肩膀再直直垂下去，叶子一左一右错开着长。
   * lit 是整条多亮：外面的亮、里面的暗，相邻两条再差一点，才分得出一条一条
   */
  let hung = 0;
  const strand = (path: T.Vector3[], out: T.Vector3, lit: number, thin = 1) => {
    /* 一条一串随机数：远处叶子少，别的枝条也不会跟着变 */
    const r = dice(i * 500 + ++hung),
      curve = new Curve(path),
      across = new T.Vector3(-out.z, 0, out.x),
      length = curve.getLength(),
      luck = r(),
      /* 越靠下晃得越开。着色器里低处本来晃得少，这里要补回来 */
      sway = (t: number, y: number) => (swing * (0.4 + 2.1 * t * t)) / Math.max(0.2, Math.min(1.4, y / 1.2)),
      /** 枝条在这里的外侧：顶上朝天，垂下来以后朝外 */
      skin = (d: T.Vector3) => {
        const flat = d.dot(out);
        return out
          .clone()
          .multiplyScalar(Math.max(0, -d.y))
          .add(new T.Vector3(0, Math.max(0.12, flat), 0))
          .normalize();
      };
    if (!far) {
      const segs = detail ? 4 : 8,
        half = 0.008;
      let last: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const t = j / segs,
          p = curve.getPointAt(t),
          n = skin(curve.getTangentAt(t)),
          /* 枝条的带子斜着放，正面侧面都看得见 */
          slant = across.clone().addScaledVector(out, t).normalize(),
          row = [-1, 1].map((s) =>
            crown.into.put(
              {
                p: [p.x + slant.x * half * s, p.y, p.z + slant.z * half * s],
                n: [n.x, n.y, n.z],
                ink: stem.clone().multiplyScalar(0.72 + 0.4 * lit),
              },
              [p.x, p.y, p.z],
              sway(t, p.y),
              0,
              luck,
            ),
          );
        if (j) {
          crown.into.tri(last[0], last[1], row[0]);
          crown.into.tri(last[1], row[1], row[0]);
        }
        last = row;
      }
    }
    if (hang) {
      const n = Math.max(4, Math.round(length / (hang.gap * (far ? 1.8 : 1))));
      for (let j = 0; j <= n; j++) {
        const t = Math.min(1, 0.03 + (0.97 * (j + r.of(-0.25, 0.25))) / n),
          p = curve.getPointAt(Math.max(0, t)),
          n2 = skin(curve.getTangentAt(Math.max(0, t)));
        hang.put(crown, {
          at: p
            .addScaledVector(n2, r.of(0.004, 0.022))
            .addScaledVector(across, (j % 2 ? 1 : -1) * r.of(0, 0.026)),
          out: n2,
          t,
          lit: lit + 0.16 * (0.5 - t) + (r() - 0.5) * 0.2,
          sway: sway(t, p.y),
          luck,
          seed: i * 9000 + hung * 60 + j,
        });
      }
      return;
    }
    const leaves = Math.max(4, Math.round((length * 1.9) / (size * (far ? 1.75 : 1))));
    for (let j = 0; j <= leaves; j++) {
      const t = Math.min(1, 0.05 + (0.95 * j) / leaves),
        s = j === leaves ? 0 : j % 2 ? 1 : -1,
        p = curve.getPointAt(t),
        down = curve.getTangentAt(t),
        n = skin(down),
        along = down
          .clone()
          .addScaledVector(across, s * r.of(0.34, 0.6))
          .addScaledVector(n, r.of(0.02, 0.24))
          .normalize(),
        face = n.clone().addScaledVector(across, r.of(-0.75, 0.75));
      crown.add({
        form: LEAF,
        at: p.clone().addScaledVector(n, 0.004),
        along,
        face: face.addScaledVector(along, -face.dot(along)).normalize(),
        length: size * thin * r.of(0.88, 1.14) * (far ? 1.35 : 1) * (1 - 0.2 * smooth(0.7, 1, t)),
        lit: lit + 0.2 * (0.5 - t) + (r() - 0.5) * 0.2,
        puff: n
          .clone()
          .add(new T.Vector3(0, 0.38, 0))
          .normalize(),
        hub: p,
        sway: sway(t, p.y),
        luck,
        bright: lit > 0.3,
      });
    }
  };
  const n = count(v, "boughs"),
    per = count(v, "strands");
  for (let k = 0; k < n; k++) {
    /* 大枝：从树杈拱出去，一圈匀匀地分，四面都有。它藏在叶子底下，只有从下往上看才见得着 */
    const a = a0 + 0.55 + ((k + (r() - 0.5) * 0.26) / n) * 6.2832,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      reach =
        wide * (lop ? 0.86 + 0.4 * Math.cos(a - a0) : 0.93 + 0.1 * Math.cos(a - a0 - 2.2)) * r.of(0.93, 1.07),
      from = fork.clone().lerp(top, r.of(0, 0.6));
    if (!far)
      branch(
        l.solid,
        {
          from,
          to: top
            .clone()
            .addScaledVector(out, reach * 0.6)
            .setY(tall * 0.8),
          thick: thick * 0.42,
          stem: thick * 0.7,
          tip: 0.3,
          sag: -0.16,
          colours,
          shade,
          seed: i * 7 + k,
        },
        detail,
      );
    for (let j = 0; j < per; j++) {
      const r = dice(i * 900 + k * 40 + j),
        /* 三条里有一条挂在里面：短一点、暗一点，外面几条之间看进去是它 */
        inner = j % 3 === 2,
        /* 几条匀匀地分掉这一股管的那一片，合起来四面都垂到，像一把伞 */
        b = a + ((((j * 2 + 1) % per) + 0.5) / per - 0.5 + r.of(-0.07, 0.07)) * (6.2832 / n) * 1.04,
        way = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
        far2 = reach * (inner ? r.of(0.62, 0.76) : r.of(0.9, 1.05)),
        crest = tall * (inner ? 0.9 : r.of(0.97, 1.0)),
        drop =
          num(v, "hang") *
          (inner ? r.of(0.5, 0.85) : r.of(0.56, 1.1)) *
          (lop ? 0.84 + 0.22 * Math.cos(a - a0) : 1),
        end = Math.max(0.22, crest * (1 - drop)),
        turn = crest * (inner ? 0.86 : 0.83),
        at = (q: number, y: number) =>
          top
            .clone()
            .addScaledVector(way, far2 * q)
            .setY(y);
      strand(
        inner
          ? [at(0.45, crest * 0.97), at(0.85, turn), at(1, turn - (turn - end) * 0.45), at(1, end)]
          : [
              at(r.of(0.12, 0.3), crest),
              at(0.6, crest * 0.965),
              at(0.92, turn),
              at(1.02, turn - (turn - end) * 0.45),
              at(1, end),
            ],
        way,
        inner ? 0.1 : 0.5 + (j % 2 ? 0.1 : -0.06) + r.of(-0.05, 0.05),
      );
    }
  }
  /* 树顶正中：几条短短的往四面披，盖住枝条起头的地方 */
  for (let k = 0; k < 7; k++) {
    const a = a0 + k * 2.4,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      y = tall * r.of(1.0, 1.03),
      q = wide * r.of(0.42, 0.62),
      at = (g: number, h: number) =>
        top
          .clone()
          .addScaledVector(out, q * g)
          .setY(h);
    strand([at(0.02, y), at(0.5, y * 0.985), at(0.86, y * 0.94), at(1.02, y * r.of(0.8, 0.86))], out, 0.62);
  }
  /* 里面垫一团暗的，从枝条缝里看进去是叶子的深色，不是天空 */
  if (hang) {
    hang.crest(crown, top.clone().setY(tall * 0.86), wide * 0.66, tall * 0.135);
  } else crown.pith(top.clone().setY(tall * 0.85), wide * 0.62, tall * 0.115, i + 77, -1, 0.75);
  crown.bake();
};

export default willowTree;
