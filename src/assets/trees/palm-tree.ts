import * as T from "three";
import { blend, dice, ink, smooth, type Lump, type Solid, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { LeafInk } from "../../engine/kit/leaves";
import type { WoodInk } from "../../engine/kit/limb";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import { ball } from "./parts/ball";
import { flat } from "./parts/bark";
import { Crown } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, swatch, tree, woodInk } from "./parts/stand";

/** 叶柄光着的一段，占全长几成：叶根细，几片聚在一起才看得出是一片一片的 */
const FROM = 0.15;
/* 带一点青：换季时按颜色认常青树，太黄了会跟着变橙。造型松、仙人掌、荷叶、冬青也是这样挑的 */
const FROND: LeafInk = { light: "#b2d686", main: "#7cba76", deep: "#4a9168" },
  UP = new T.Vector3(0, 1, 0);
/**
 * 一片大羽叶：中间一根浅色的筋弯弯地搭下去，两边各一排小叶，挨着筋的地方连成一片，
 * 边上一齿一齿地分开。整片算一张网格，比一片片小叶省得多，块面也大
 */
const frond = (
  c: Crown,
  o: {
    at: T.Vector3;
    yaw: number;
    /** 刚长出来时抬多高，弧度 */ up: number;
    long: number;
    wide: number;
    /** 一路往下弯多少，弧度；ease 越大，前半截越直 */ droop: number;
    ease: number;
    lit: number;
    seed: number;
    /** 枯了的：另一套颜色，筋也是褐的 */ dry?: LeafInk;
  },
) => {
  const r = dice(o.seed),
    teeth = [8, 7, 5][c.detail],
    out = new T.Vector3(Math.cos(o.yaw), 0, Math.sin(o.yaw)),
    side = new T.Vector3(-out.z, 0, out.x),
    luck = r(),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    spin = r.of(-0.3, 0.3),
    veer = r.of(-0.22, 0.22),
    /* 先把筋一小步一小步走出来 */
    steps = 24,
    rib: { p: T.Vector3; d: T.Vector3 }[] = [],
    p = o.at.clone();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = o.up - o.droop * t ** o.ease,
      d = out
        .clone()
        .applyAxisAngle(UP, veer * t)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(UP, Math.sin(a));
    rib.push({ p: p.clone(), d });
    p.addScaledVector(d, o.long / steps);
  }
  const at = (t: number) => {
      const k = Math.min(steps - 1e-4, Math.max(0, t * steps)),
        i = Math.floor(k);
      return {
        p: rib[i].p.clone().lerp(rib[i + 1].p, k - i),
        d: rib[i].d
          .clone()
          .lerp(rib[i + 1].d, k - i)
          .normalize(),
      };
    },
    /* 叶柄光着一小段，然后很快变宽，过了一半慢慢收 */
    wide = (t: number) => o.wide * Math.sin(Math.PI * Math.min(1, 0.95 * t ** 0.86)) ** 0.85,
    puffAt = (q: T.Vector3) =>
      q
        .clone()
        .sub(o.at)
        .setY(0)
        .normalize()
        .multiplyScalar(0.6)
        .add(new T.Vector3(0, 0.75, 0))
        .normalize(),
    /** t 沿筋走到几成；s 是哪边、离筋多远（1 是齿尖）；lean 往前探多少 */
    put = (t: number, s: number, lean: number, k: number) => {
      const { p, d } = at(t),
        across = side.clone().applyAxisAngle(d, spin * t),
        face = new T.Vector3().crossVectors(across, d).normalize();
      if (face.y < 0) face.negate();
      const w = wide(t),
        far = Math.abs(s),
        q = p
          .addScaledVector(across, s * w * 0.94)
          /* 两边的小叶往下搭，断面像一个浅浅的屋顶 */
          .addScaledVector(face, -(far ** 1.6) * w * 0.42)
          .addScaledVector(d, lean * w),
        n = face
          .addScaledVector(across, s * 0.35)
          .lerp(puffAt(q), 0.55)
          .normalize();
      return c.into.put(
        {
          p: [q.x, q.y, q.z],
          n: [n.x, n.y, n.z],
          ink: c.colour(k, o.dry).multiplyScalar(1 + s * 0.03),
          side: 0.6 + far * 0.9,
        },
        hub,
        0.9,
        t * 0.8,
        luck,
      );
    },
    tone = (t: number, far: number) => o.lit + 0.26 * (t - 0.4) + 0.2 * (far - 0.4);
  for (const s of [-1, 1])
    for (let j = 0; j < teeth; j++) {
      const t0 = FROM + ((0.97 - FROM) * j) / teeth,
        t1 = FROM + ((0.97 - FROM) * (j + 1)) / teeth,
        /* 一齿深一齿浅地错开一点点，齿才分得清 */
        shade = (j % 2 ? 0.05 : -0.05) + r.of(-0.04, 0.04),
        cut = 0.56,
        A = put(t0, 0, 0, tone(t0, 0) - 0.12),
        B = put(t1, 0, 0, tone(t1, 0) - 0.12),
        A2 = put(t0, s * cut, 0.3, tone(t0, 0.5) + shade - 0.06),
        B2 = put(t1, s * cut, 0.3, tone(t1, 0.5) + shade),
        E1 = put(t0 + (t1 - t0) * 0.42, s * 0.93 * r.of(0.95, 1.03), 0.5, tone(t0, 0.9) + shade),
        E2 = put(t0 + (t1 - t0) * 0.86, s * 1.02 * r.of(0.95, 1.04), 0.74, tone(t1, 1) + shade),
        tri = (a: number, b: number, e: number) => (s < 0 ? c.into.tri(a, e, b) : c.into.tri(a, b, e));
      tri(A, B, A2);
      tri(B, B2, A2);
      tri(A2, B2, E1);
      tri(B2, E2, E1);
    }
  /* 叶尖收成一个圆钝的头 */
  const a = put(0.97, -0.5, 0.3, tone(1, 0.5)),
    b = put(0.97, 0.5, 0.3, tone(1, 0.5)),
    m = put(0.97, 0, 0, tone(1, 0)),
    e = put(0.999, 0, 0.9, tone(1, 1));
  c.into.tri(m, b, e);
  c.into.tri(m, e, a);
  /* 浅色的筋，上下两面都鼓起来一道；远处只画叶柄那一小截，不然叶子是悬着的 */
  const far = c.detail === 2,
    joints = far ? 1 : teeth,
    reach = far ? FROM + 0.12 : 0.99;
  let last: number[] = [];
  for (let j = 0; j <= joints; j++) {
    const t = reach * (j / joints),
      { p, d } = at(t),
      across = side.clone().applyAxisAngle(d, spin * t),
      face = new T.Vector3().crossVectors(across, d).normalize();
    if (face.y < 0) face.negate();
    const w = (far ? 0.02 : 0.011) * (1.15 - 0.8 * t) * (o.long / 0.8),
      n = puffAt(p),
      row = [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ].map(([x, up]) => {
        const q = p
          .clone()
          .addScaledVector(across, x * w)
          .addScaledVector(face, up * w * 0.9);
        return c.into.put(
          { p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c.colour(0.78 + 0.2 * o.lit, o.dry) },
          hub,
          0.9,
          t * 0.8,
          luck,
        );
      });
    if (j)
      for (let k = 0; k < 4; k++) {
        const m = (k + 1) % 4;
        c.into.tri(last[k], row[m], last[m]);
        c.into.tri(last[k], row[k], row[m]);
      }
    last = row;
  }
};

/** 树干：一节套一节，像一摞杯子。每节下窄上宽，口沿一道浅边，下一节从口里缩着长出来，接缝是暗的 */
export const cups = (
  into: Solid,
  o: {
    path: T.Vector3[];
    thick(t: number): number;
    rings: number;
    around: number;
    colours: WoodInk;
    detail: Detail;
    seed: number;
  },
) => {
  const curve = new Curve(o.path),
    long = curve.getLength(),
    frames = curve.computeFrenetFrames(o.rings * 8, false),
    [base, light, shade] = [ink(o.colours.base), ink(o.colours.light), ink(o.colours.shade)],
    /* 一节里切几刀：走到几成、多胖、朝上几成、深浅 */
    cuts: [at: number, fat: number, lift: number, tone: number][] =
      o.detail === 2
        ? [[0, 1, 0, 0]]
        : [
            [0, 0.92, 0, -0.62],
            [0.2, 0.96, -0.05, 0],
            [0.84, 1.06, -0.1, 0.12],
            [0.97, 1.07, 0.35, 0.7],
            [0.999, 0.93, 0.9, -0.2],
          ],
    rows = Array.from({ length: o.rings }, (_, k) =>
      cuts.map(([at, ...c]) => [(k + at) / o.rings, ...c] as (typeof cuts)[number]),
    ).flat();
  rows.push([1, 0.8, 0.5, 0]);
  let last: number[] = [];
  rows.forEach(([t, fat, lift, tone], i) => {
    const p = curve.getPointAt(t),
      f = Math.round(t * o.rings * 8),
      R = o.thick(t) * fat,
      ring = Array.from({ length: o.around + 1 }, (_, j) => {
        const a = (j / o.around) * Math.PI * 2,
          n = frames.normals[f]
            .clone()
            .multiplyScalar(Math.cos(a))
            .addScaledVector(frames.binormals[f], Math.sin(a)),
          at = p.clone().addScaledVector(n, R),
          m = n.addScaledVector(frames.tangents[f], lift).normalize(),
          c = blend(base, light, smooth(-0.3, 1, m.x * 0.5 + m.y * 0.4 + 0.1) * 0.6);
        return into.put(
          {
            p: [at.x, at.y, at.z],
            n: [m.x, m.y, m.z],
            ink: tone > 0 ? blend(c, light, tone) : blend(c, shade, -tone),
            skin: [a * R, t * long],
            open: (0.55 + 0.45 * smooth(-0.02, 0.12, at.y)) * (1 - 0.3 * smooth(0.88, 1, t)),
          },
          "wood",
          o.seed,
        );
      });
    if (i) for (let j = 0; j < o.around; j++) into.quad(last[j], last[j + 1], ring[j + 1], ring[j]);
    last = ring;
  });
};
/** 椰子树：歪着长的一根干，一节一节的环纹，顶上散开一把大羽叶，叶根底下挂几颗椰子 */
export const palmTree = tree({
  id: "palm-tree",
  name: "椰子树",
  knobs: [
    choose(
      "form",
      "几棵",
      [
        ["one", "一棵"],
        ["twin", "一高一矮"],
        ["three", "三棵一丛"],
      ],
      ["one", "twin", "three"],
      { zone: "whole" },
    ),
    choose(
      "extra",
      "树头底下",
      [
        ["none", "干净"],
        ["dry", "挂着枯叶"],
        ["bloom", "垂着花穗"],
      ],
      ["none", "dry", "bloom"],
      { zone: "crown" },
    ),
    slider("tall", "树干多高", 0.5, 2.6, 1.08, { u: "米", roam: [0.8, 2] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.75, 1.25] }),
    slider("curve", "树干多弯", 0, 1.2, 0.42, { step: 0.02, u: "米", roam: [0.05, 0.8] }),
    slider("rings", "几道环纹", 3, 20, 7, { step: 1, u: "道", d: 0, roam: [6, 12] }),
    slider("fronds", "几片大叶", 4, 18, 11, { step: 1, u: "片", d: 0, roam: [8, 14] }),
    slider("long", "叶子多长", 0.4, 1.4, 0.94, { step: 0.02, u: "米", roam: [0.76, 1.12] }),
    slider("fat", "叶子多宽", 0.08, 0.4, 0.25, { step: 0.005, u: "米", roam: [0.18, 0.3] }),
    slider("droop", "叶子往下弯", 0.4, 3, 2.15, { roam: [1.4, 2.6] }),
    slider("nuts", "几颗椰子", 0, 8, 3, { step: 1, u: "颗", d: 0, roam: [0, 6] }),
    swatch("nut", "椰子", "#a96f4c", ["#a8b85c", "#e0a44c"]),
    ...colourKnobs(
      FROND,
      "#b8926d",
      [
        { light: "#c4d99a", main: "#8fbd84", deep: "#559472" },
        { light: "#9fcf8e", main: "#66ab74", deep: "#3f8468" },
        { light: "#b3d6b4", main: "#7fb698", deep: "#4f8d80" },
      ],
      ["#a8917a", "#c49e78"],
    ),
  ],
  cast: [
    { form: "one", extra: "none", tall: 1.08, curve: 0.42, nuts: 3 },
    { form: "one", extra: "none", tall: 1.9, curve: 0.8, nuts: 5, thick: 0.82, rings: 12, long: 1.0 },
    { form: "twin", extra: "none", tall: 1.5, curve: 0.5, nuts: 2, thick: 0.85, fronds: 9, rings: 9 },
    { form: "one", extra: "dry", tall: 1.4, curve: 0.08, nuts: 0, thick: 1.2, fronds: 13, rings: 9 },
    {
      form: "one",
      extra: "bloom",
      tall: 0.88,
      curve: 0.2,
      nuts: 0,
      thick: 1.25,
      long: 1.14,
      fronds: 12,
      rings: 5,
    },
    {
      form: "three",
      extra: "none",
      tall: 1.7,
      curve: 0.46,
      nuts: 0,
      thick: 0.72,
      fronds: 7,
      rings: 10,
      long: 0.86,
    },
  ],
  turns: false,
  staging: stage("coast water camp festival", 0.8, { as: ["tree", "far", "hero"], k: 1.2, clime: "hot" }),
  foot: (v) => 0.138 * 1.35 * num(v, "thick") * (v.form === "one" ? 1 : 1.7),
  leaves: 1.2,
  bare: 0.17,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), 0),
      a0 = dice(i * 83 + 29)() * 6.28,
      n = { one: 1, twin: 2, three: 3 }[str(v, "form")] ?? 1;
    if (n === 1) grow(l, crown, v, i, detail, { yaw: a0, k: 1 });
    else {
      /* 几棵挨着脚长，各往各的方向歪，高矮差得开 */
      const turn = (i % 2 ? 0 : Math.PI) + 0.3;
      for (let k = 0; k < n; k++) {
        const yaw = turn + (k * 6.2832) / n;
        grow(l, crown, v, i + k * 6, detail, { yaw, k: [1, 0.68, 0.5][k], at: flat(yaw, 0.1) });
      }
    }
    crown.bake();
  },
});
export const DRY: LeafInk = { light: "#dcc294", main: "#bb9668", deep: "#8d6c52" };
/** 一棵。yaw 往哪歪，k 是几成大，at 是脚站在哪 */
const grow = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o: { yaw: number; k: number; at?: T.Vector3 },
) => {
  const r = dice(i * 83 + 29),
    H = num(v, "tall") * o.k,
    far = detail === 2,
    small = 0.45 + 0.55 * o.k,
    thick = 0.138 * num(v, "thick") * small,
    bow = num(v, "curve") * o.k,
    /* 第一个随机数从前用来挑往哪歪，现在从外面给；照旧抽掉它，后面的才和从前一样 */
    a0 = r() * 0 + o.yaw,
    dir = new T.Vector3(Math.cos(a0), 0, Math.sin(a0)),
    on = (k: number, y: number) =>
      dir
        .clone()
        .multiplyScalar(bow * k)
        .add(o.at ?? new T.Vector3())
        .setY(y),
    /* 先斜着出去，再慢慢直起来 */
    path = [on(-0.1, -0.06), on(0.36, H * 0.24), on(0.78, H * 0.58), on(0.94, H * 0.88), on(0.94, H)],
    top = path.at(-1)!,
    rings = far ? 3 : Math.max(3, Math.round(count(v, "rings") * (0.4 + 0.6 * o.k))),
    wood = woodInk(v);
  cups(l.solid, {
    path,
    thick: (t) => thick * (0.34 * Math.exp(-t * 7) + 1.06 - 0.4 * t),
    rings,
    around: [12, 8, 5][detail],
    colours: wood,
    detail,
    seed: i + 1,
  });
  const n = Math.max(5, Math.round(count(v, "fronds") * (0.6 + 0.4 * o.k))),
    long = num(v, "long") * (0.5 + 0.5 * o.k),
    fat = num(v, "fat") * (0.6 + 0.4 * o.k),
    /* 上面几片往天上扬，下面一圈平着出去再垂下来 */
    high = Math.max(1, Math.round(n * 0.32));
  for (let k = 0; k < n; k++) {
    const r = dice(i * 83 + k * 17 + 300),
      upper = k < high,
      m = upper ? high : n - high,
      j = upper ? k : k - high,
      yaw = a0 + ((j + (upper ? 0.35 : 0) + r.of(-0.14, 0.14)) / m) * 6.2832;
    frond(crown, {
      at: top
        .clone()
        .add(new T.Vector3(Math.cos(yaw) * thick * 0.3, upper ? 0.02 : -0.02, Math.sin(yaw) * thick * 0.3)),
      yaw,
      up: upper ? r.of(1.12, 1.36) : r.of(0.5, 0.72),
      long: long * r.of(0.92, 1.08) * (upper ? 0.94 : 1),
      wide: fat * r.of(0.93, 1.07) * (upper ? 0.74 : 1),
      droop: num(v, "droop") * (upper ? r.of(0.98, 1.12) : r.of(0.86, 1)),
      ease: upper ? 1.5 : 1.25,
      lit: upper ? r.of(0.56, 0.7) : r.of(0.26, 0.42),
      seed: i * 50 + k,
    });
  }
  /* 枯了的几片，贴着树干垂下来，像一条草裙 */
  if (v.extra === "dry")
    for (let k = 0; k < 7; k++) {
      const r = dice(i * 83 + k * 13 + 700),
        yaw = a0 + 0.3 + ((k + r.of(-0.2, 0.2)) / 7) * 6.2832;
      frond(crown, {
        at: top.clone().add(flat(yaw, thick * 0.5, -0.03)),
        yaw,
        up: r.of(-0.5, -0.2),
        long: long * r.of(0.52, 0.68),
        wide: fat * r.of(0.6, 0.72),
        droop: 1.15,
        ease: 0.6,
        lit: r.of(0.3, 0.6),
        seed: i * 50 + k + 30,
        dry: DRY,
      });
    }
  /* 花穗：几串米黄的小珠子，从叶根底下垂出来 */
  if (v.extra === "bloom")
    for (let k = 0; k < 4; k++) {
      const yaw = a0 + 0.9 + k * 1.571,
        out = flat(yaw);
      for (let j = 0; j < (far ? 3 : 7); j++) {
        const t = (j + 0.5) / (far ? 3 : 7);
        ball(crown.into, {
          at: top
            .clone()
            .addScaledVector(out, thick * 0.9 + 0.15 * Math.sin(t * 2))
            .add(new T.Vector3(0, -0.02 - 0.3 * t * t, 0)),
          size: (far ? 0.044 : 0.034) * (1 - 0.45 * t),
          colour: j % 2 ? "#f3dfa0" : "#e8c877",
          shine: UP,
          detail: detail === 0 ? 1 : 2,
          hub: top,
          sway: 0.4,
          seed: k * 9 + j,
        });
      }
    }
  /* 树心：一小簇嫩芽，把叶根遮住 */
  crown.pith(top.clone().add(new T.Vector3(0, 0.01, 0)), thick * 0.86, thick * 0.8, i + 5, -0.7);
  const nuts = o.k < 0.6 ? 0 : count(v, "nuts"),
    R = 0.1 * Math.min(1.3, 0.6 + num(v, "thick") * 0.4) * small;
  for (let k = 0; k < nuts; k++) {
    const a = a0 + 0.8 + (k / nuts) * 6.2832 + r.of(-0.2, 0.2),
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      at = top
        .clone()
        .addScaledVector(out, thick * 0.7 + R * 0.62)
        .add(new T.Vector3(0, -R * r.of(1.15, 1.6), 0));
    ball(crown.into, {
      at,
      size: R * r.of(0.92, 1.08),
      colour: "#" + blend(ink(str(v, "nut")), ink("#c08a58"), r() * 0.4).getHexString(),
      shine: out
        .clone()
        .add(new T.Vector3(0.3, 0.9, 0.3))
        .normalize(),
      detail,
      hub: top,
      sway: 0.3,
      seed: k,
    });
  }
};

export default palmTree;
