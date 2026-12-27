import * as T from "three";
import { blend, dice, ink, smooth, type Solid, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import { limb } from "../../engine/kit/limb";
import { num, str, type Detail } from "../../engine/things/types";
import type { LeafInk } from "../../engine/kit/leaves";
import { Crown, type LeafForm } from "./parts/crown";
import { flat } from "./parts/bark";
import { choose, count, leafInk, slider, stage, swatch, tree } from "./parts/stand";

const BLADE: LeafForm = {
  /* 长长的，头是圆钝的，和草叶一家 */
  outline: (t) => Math.sin(Math.PI * Math.min(1, 0.05 + 0.905 * t)) ** 0.62,
  half: 0.17,
  rise: -0.26,
  curl: 0.1,
  cup: 0.2,
  ragged: 0,
  fade: 0.4,
  grain: 3,
};
const BAMBOO: LeafInk = { light: "#c0d77c", main: "#8fbd68", deep: "#5d9a68" };
/** 一根竹竿：每一节是一段直筒，竹节鼓出来一圈，浅一道、下面压一道暗 */
const culm = (
  into: Solid,
  curve: T.CatmullRomCurve3,
  nodes: number,
  thick: number,
  c: { base: string; light: string; shade: string },
  detail: Detail,
  seed: number,
  /** 砍过的：口是平的，看得见一圈白 */ open = false,
) => {
  const around = [7, 5, 4][detail],
    [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
    /* 每个竹节切三刀：下面、正中、上面。远处一节都不分 */
    cuts: [t: number, fat: number, tone: number][] = [[0, 1, 0]];
  for (let n = 1; n < nodes; n += detail === 2 ? 3 : 1)
    cuts.push(
      ...((detail
        ? [[n, 1.12, 0.35]]
        : [
            [n - 0.13, 0.98, -0.3],
            [n, 1.16, 0.55],
            [n + 0.08, 1, 0.1],
          ]) as typeof cuts),
    );
  cuts.push([nodes, open ? 1 : 0.6, 0]);
  let last: number[] = [];
  cuts.forEach(([at, fat, tone], row) => {
    const t = at / nodes,
      p = curve.getPointAt(t),
      R = thick * fat * (1 - 0.55 * t ** 1.6),
      ring = Array.from({ length: around + 1 }, (_, j) => {
        const a = (j / around) * Math.PI * 2,
          n: V3 = [Math.cos(a), 0, Math.sin(a)],
          lit = blend(base, light, smooth(-0.4, 1, n[0] * 0.2 + 0.2) * 0.6 + 0.25 * t);
        return into.put(
          {
            p: [p.x + n[0] * R, p.y, p.z + n[2] * R],
            n,
            ink: tone > 0 ? blend(lit, light, tone * 0.85) : blend(lit, shade, -tone),
            skin: [a * R, p.y],
            open: 0.5 + 0.5 * smooth(-0.02, 0.2, p.y),
            round: 1,
          },
          "cane",
          seed,
        );
      });
    if (row) for (let j = 0; j < around; j++) into.quad(last[j], ring[j], ring[j + 1], last[j + 1]);
    last = ring;
  });
  if (!open) return;
  const p = curve.getPointAt(1),
    R = thick * 0.45,
    pale = ink("#f3e8bd"),
    put = (q: number, a: number) =>
      into.put(
        {
          p: [p.x + Math.cos(a) * R * q, p.y + 0.001, p.z + Math.sin(a) * R * q],
          n: [0, 1, 0],
          ink: q ? pale : blend(pale, shade, 0.7),
          skin: [q, a],
        },
        "plaster",
        seed,
      ),
    mid = put(0, 0),
    rim = Array.from({ length: around }, (_, j) => put(1, (j / around) * 6.2832));
  for (let j = 0; j < around; j++) into.tri(mid, rim[(j + 1) % around], rim[j]);
};
/** 竹笋：一片裹一片的褐色笋壳，尖上冒一点青 */
const SHEATH: LeafForm = {
  outline: (t) => (t < 0.25 ? 0.82 + 0.18 * (t / 0.25) : (1 - ((t - 0.25) / 0.75) ** 1.6) ** 0.8),
  half: 0.42,
  rise: 0.06,
  curl: 0.05,
  cup: -0.5,
  ragged: 0,
  fade: 0.7,
  grain: 3,
};
const HUSK: LeafInk = { light: "#d9c088", main: "#c29a6c", deep: "#94705a" },
  TIP: LeafInk = { light: "#c3d583", main: "#a0b566", deep: "#a07d58" };
const shoot = (c: Crown, at: T.Vector3, tall: number, seed: number) => {
  const r = dice(seed),
    turn = r() * 6.28,
    rows = c.detail === 2 ? 2 : 4;
  for (let k = 0; k < rows; k++) {
    const t = k / rows,
      n = 3;
    for (let j = 0; j < n; j++) {
      const a = turn + k * 1.1 + (j / n) * 6.2832,
        out = flat(a),
        along = new T.Vector3(0, 1, 0).addScaledVector(out, -0.12 - 0.05 * k).normalize();
      c.add({
        form: SHEATH,
        at: at
          .clone()
          .addScaledVector(out, tall * 0.25 * (1 - t * 0.74))
          .setY(at.y + tall * t * 0.62 - 0.02),
        along,
        face: out.clone().addScaledVector(along, -out.dot(along)).normalize(),
        length: tall * (0.62 - 0.1 * t),
        lit: 0.3 + 0.3 * t + r.of(-0.06, 0.06),
        puff: out.clone().setY(0.5).normalize(),
        sway: 0,
        ink: k === rows - 1 ? TIP : HUSK,
        bright: true,
      });
    }
  }
};
/** 竹子：一丛青竹，一节一节的，梢头微微低下去，叶子细长 */
export const bamboo = tree({
  id: "bamboo-tree",
  name: "竹子",
  knobs: [
    choose(
      "shape",
      "怎么长",
      [
        ["round", "一丛"],
        ["row", "一排"],
        ["sweep", "都往一边低头"],
      ],
      ["round", "row", "sweep"],
      { zone: "whole" },
    ),
    slider("tall", "多高", 1, 3.2, 2.1, { u: "米", roam: [1.5, 2.8] }),
    slider("culms", "几根", 1, 16, 8, { step: 1, u: "根", d: 0, roam: [4, 11] }),
    slider("thick", "多粗", 0.5, 2, 1, { u: "倍", roam: [0.8, 1.7] }),
    slider("room", "散多开", 0.06, 0.5, 0.21, { step: 0.01, u: "米", roam: [0.14, 0.32] }),
    slider("node", "一节多长", 0.1, 0.4, 0.2, { step: 0.01, u: "米", roam: [0.16, 0.28] }),
    slider("nod", "梢头低多少", 0, 0.8, 0.26, { step: 0.02, u: "米", roam: [0.1, 0.5] }),
    slider("sprays", "叶子多密", 1, 9, 5, { step: 1, d: 0, roam: [4, 6] }),
    slider("leaf", "叶子多长", 0.6, 1.6, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("cut", "砍掉几根", 0, 6, 0, { step: 1, u: "根", d: 0, roam: [0, 0] }),
    slider("shoots", "冒几根笋", 0, 6, 0, { step: 1, u: "根", d: 0, roam: [0, 0] }),
    swatch("light", "外层嫩叶", BAMBOO.light, ["#cfdc7e", "#b3d08a", "#b6d58c"], "leaf"),
    swatch("main", "叶子", BAMBOO.main, ["#a6c466", "#83b377", "#88bd7a"], "leaf"),
    swatch("deep", "里层", BAMBOO.deep, ["#749f62", "#548d70", "#589a74"], "leaf"),
    swatch("culm", "竹竿", "#a3c070", ["#e3c565", "#7a6670", "#a9c4a0"], "leaf"),
    swatch("culmShade", "竹竿暗处", "#6f9a68", ["#b39a4e", "#54475a", "#6f9a8a"], "leaf"),
  ],
  cast: [
    { shape: "round", tall: 2.1, culms: 8, thick: 1, cut: 0, shoots: 0, nod: 0.26 },
    { shape: "round", tall: 2.7, culms: 5, thick: 1.7, cut: 1, shoots: 2, nod: 0.16, node: 0.26, sprays: 6 },
    { shape: "sweep", tall: 2.2, culms: 8, thick: 0.9, cut: 0, shoots: 0, nod: 0.62 },
    { shape: "row", tall: 2.0, culms: 7, thick: 1.15, cut: 0, shoots: 1, nod: 0.2 },
    {
      shape: "round",
      tall: 1.55,
      culms: 11,
      thick: 0.75,
      cut: 0,
      shoots: 0,
      nod: 0.46,
      room: 0.28,
      sprays: 3,
    },
    { shape: "round", tall: 2.3, culms: 6, thick: 1.35, cut: 2, shoots: 3, nod: 0.3, room: 0.3 },
  ],
  staging: stage("east garden valley water wild", 0.5, { as: ["tree", "far", "near"], most: 5 }),
  foot: (v) => num(v, "room") + 0.05,
  leaves: 0.8,
  bare: 0.09,
  top: 1.2,
  grow(l, v, i, detail) {
    const n = count(v, "culms"),
      room = num(v, "room"),
      far = detail === 2,
      green = { base: str(v, "culm"), light: "#cfdd98", shade: str(v, "culmShade") },
      crown = new Crown(l.leafy, detail, leafInk(v), 0.5),
      size = 0.27 * num(v, "leaf"),
      shape = str(v, "shape"),
      /* 一排、低头都顺着左右，正脸看得出来 */
      side = (i % 2 ? 0 : Math.PI) + (dice(i * 47 + 5)() - 0.5) * 0.6,
      cut = Math.min(n - 1, count(v, "cut"));
    const sprouts = count(v, "shoots");
    for (let k = 0; k < sprouts; k++) {
      const r = dice(i * 47 + k * 19 + 900),
        a = 1.63 + (k - (sprouts - 1) / 2) * 1.1 + r.of(-0.3, 0.3);
      shoot(crown, flat(a, room * 1.05 + r.of(0.03, 0.09)), r.of(0.24, 0.4), i * 9 + k);
    }
    for (let k = 0; k < n; k++) {
      /* 一根一串随机数，换远近级别时竹竿不会挪位置 */
      const r = dice(i * 47 + k * 131 + 13),
        a = k * 2.399963 + i,
        q = room * Math.sqrt((k + 0.2) / n),
        /* 低头的：都朝一边，稍稍散开 */
        out =
          shape === "sweep" ? flat(side + Math.cos(a) * 0.55) : new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        stump = k >= n - cut,
        tall =
          num(v, "tall") *
          r.of(0.72, 1.04) *
          (1 - 0.12 * (q / Math.max(0.01, room))) *
          (stump ? 0.14 + 0.08 * (k % 2) : 1),
        foot =
          shape === "row"
            ? flat(side, (((k * 0.618) % 1) - 0.5) * 3.4 * room).add(
                flat(side + 1.57, Math.sin(k * 2.3) * room * 0.2),
              )
            : flat(a, q),
        nod = num(v, "nod") * r.of(0.5, 1.2) * (stump ? 0.1 : 1),
        thick = 0.027 * num(v, "thick") * r.of(0.8, 1.15),
        path = [
          foot.clone().setY(-0.04),
          foot
            .clone()
            .addScaledVector(out, nod * 0.12)
            .setY(tall * 0.4),
          foot
            .clone()
            .addScaledVector(out, nod * 0.42)
            .setY(tall * 0.76),
          foot.clone().addScaledVector(out, nod).setY(tall),
        ],
        curve = new Curve(path),
        nodes = Math.max(3, Math.round(curve.getLength() / num(v, "node")));
      culm(l.solid, curve, nodes, thick, green, detail, i * 20 + k, stump);
      if (stump) continue;
      const sprays = count(v, "sprays") + 1;
      for (let j = 0; j < sprays; j++) {
        const t = 0.36 + (0.64 * (j + 0.4)) / sprays,
          p = curve.getPointAt(Math.min(1, j === sprays - 1 ? 1 : Math.round(t * nodes) / nodes)),
          b = a + j * 2.4 + r(),
          arm = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
          end = p
            .clone()
            .addScaledVector(arm, j === sprays - 1 ? 0.01 : size * r.of(0.4, 0.8))
            .add(new T.Vector3(0, size * 0.2, 0)),
          lid = crown.lid(end, new T.Vector3(0, 1, 0), size * 0.8),
          puff = arm
            .clone()
            .multiplyScalar(0.6)
            .add(shape === "round" ? out : flat(a))
            .add(new T.Vector3(0, 0.8, 0))
            .normalize(),
          leaves = far ? 3 : 5,
          luck = r();
        if (!detail)
          limb(
            {
              path: [p, p.clone().lerp(end, 0.5), end],
              radius: () => 0.005,
              around: 4,
              rows: 2,
              colours: green,
              seed: j,
            },
            l.solid,
          );
        for (let m = 0; m < leaves; m++) {
          /* 像张开的手指，都往下搭 */
          const fan = ((m + 0.5) / leaves - 0.5) * 2.9 + (r() - 0.5) * 0.4,
            side = arm.clone().applyAxisAngle(new T.Vector3(0, 1, 0), fan),
            along = side
              .multiplyScalar(0.85)
              .add(new T.Vector3(0, r.of(-0.6, 0.12), 0))
              .normalize(),
            face = new T.Vector3(0, 1, 0).addScaledVector(along, -along.y).normalize();
          crown.add({
            form: far ? { ...BLADE, half: 0.22 } : BLADE,
            at: end,
            along,
            face: face.applyAxisAngle(along, (r() - 0.5) * 1.1),
            length: size * r.of(0.8, 1.2) * (far ? 1.2 : 1),
            lit: 0.34 + 0.34 * t + (r() - 0.5) * 0.24,
            puff,
            hub: end,
            sway: 1.3,
            luck,
            lid,
          });
        }
      }
    }
    crown.bake();
  },
});

export default bamboo;
