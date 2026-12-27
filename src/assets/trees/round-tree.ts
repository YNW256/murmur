import * as T from "three";
import { dice, type Lump } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str, type Detail, type Knob, type Values } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE } from "./parts/bark";
import { Crown, dome, type InkOf, type LeafForm } from "./parts/crown";
import { deepIn, erect, formKnob, frame, perches, shapeKnob, type Blob } from "./parts/form";
import { colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";

/** 圆圆的宽叶：根部细，肩膀圆，叶缘有一点点不齐 */
export const ROUND_LEAF: LeafForm = {
  outline: OUTLINES.spoon,
  half: 0.43,
  rise: -0.2,
  curl: 0.17,
  cup: 0.14,
  ragged: 0.08,
  grain: 1,
};
export const LEAF_GREEN: LeafInk = { light: "#bfd67c", main: "#94bb68", deep: "#629a68" };

/** 圆冠的树共用的几个数：圆冠树、花树、果树、秋树。forms、shapes、extras 是种子会抽到哪几样 */
export const roundKnobs = (
  o: { crown?: number; squash?: number; forms?: string[]; shapes?: string[]; extras?: string[] } = {},
): Knob[] => [
  formKnob(o.forms ?? ["one", "one", "twin", "lean", "clump"]),
  shapeKnob(o.shapes ?? ["one", "one", "two", "three", "stack", "side", "gap"]),
  extraKnob(o.extras ?? ["none", "none", "hollow", "stub", "ivy", "nest", "shelf", "moss"]),
  slider("trunk", "树干多高", 0.3, 1.2, 0.66, { u: "米", roam: [0.5, 1.05] }),
  slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.72, 1.4] }),
  slider("crown", "树冠多大", 0.4, 1.2, o.crown ?? 0.76, { step: 0.02, u: "米", roam: 0.17 }),
  slider("squash", "树冠多扁", 0.5, 1.2, o.squash ?? 0.88, { step: 0.02, roam: 0.2 }),
  slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.82, 1.25] }),
  slider("depth", "簇间深浅", 0, 1.2, 0.68),
];
type RoundLook = {
  inkOf?: InkOf;
  lean?: number;
  /** 底下几片叶子，外面几簇 */ shell: number;
  stars: number;
  /** 叶子换一种样子，多长（占树冠几成） */ form?: LeafForm;
  leaf?: number;
  flare?: number;
  /** 树干粗的那个基数，平常 0.124 米 */ girth?: number;
  /** 从多高开始长：种在盆里的，脚在盆土上 */ lift?: number;
  /** 叶子落了几成：叶子稀下去，垫的那团缩小，枝条露出来 */ bald?: number;
};
/** 独干、一团圆冠：最早的那种，写法一直没动 */
const growPlain = (l: Lump, v: Values, i: number, detail: Detail, o: RoundLook) => {
  const r = dice(i * 97 + 3),
    H = num(v, "trunk"),
    R = num(v, "crown"),
    squash = num(v, "squash"),
    thick = (o.girth ?? 0.124) * num(v, "thick"),
    up = o.lift ?? 0,
    colours = woodInk(v),
    bend = o.lean ?? 0.04,
    a0 = r() * 6.28,
    lean = new T.Vector3(Math.cos(a0) * bend, 0, Math.sin(a0) * bend),
    mid = new T.Vector3(lean.x * 1.5, up + H + R * squash * 0.76, lean.z * 1.5),
    shade = up + H * 1.15,
    path = [
      new T.Vector3(0, up - 0.05, 0),
      new T.Vector3(-lean.x * 0.3, up + H * 0.35, -lean.z * 0.3),
      new T.Vector3(lean.x * 0.7, up + H * 0.8, lean.z * 0.7),
      new T.Vector3(mid.x, up + H * 1.4, mid.z),
    ],
    first = l.solid.idx.length;
  trunk(
    l.solid,
    { path, thick, flare: o.flare, toes: 4 + (i % 2), turn: r() * 6, colours, shade, seed: i + 1 },
    detail,
  );
  const bark = new Bark(l.solid, path, colours, first, detail);
  if (detail < 2)
    for (let k = 0; k < 3; k++) {
      const a = a0 + 0.5 + k * 2.09 + r() * 0.7,
        far = R * r.of(0.4, 0.54);
      branch(
        l.solid,
        {
          from: new T.Vector3(lean.x * 0.6, up + H * r.of(0.6, 0.72), lean.z * 0.6),
          to: new T.Vector3(mid.x + Math.cos(a) * far, up + H + R * 0.36, mid.z + Math.sin(a) * far),
          thick: thick * r.of(0.56, 0.68),
          stem: thick * 0.9,
          sag: 0.12,
          colours,
          shade,
          seed: i * 7 + k + 9,
        },
        detail,
      );
    }
  return { bark, blobs: [{ at: mid, R, squash }] as Blob[] };
};
/** 叶子稀了，里头的枝条就看得见：从树干头上往四面伸到叶子底下 */
const bones = (
  l: Lump,
  blobs: Blob[],
  bark: Bark,
  o: { bald: number; i: number; H: number; thick: number; v: Values; detail: Detail },
) => {
  const r = dice(o.i * 53 + 77);
  blobs.forEach((b, k) => {
    const n = Math.round((3 + 5 * o.bald) * Math.min(1, b.R / 0.6));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 6.2832 + r.of(-0.3, 0.3),
        y = r.of(-0.1, 0.75),
        q = Math.sqrt(1 - y * y) * 0.86,
        from = k ? b.at.clone().setY(b.at.y - b.R * b.squash * 0.3) : bark.core(o.H * r.of(0.92, 1.12));
      branch(
        l.solid,
        {
          from,
          to: b.at
            .clone()
            .add(new T.Vector3(Math.cos(a) * b.R * q, b.R * b.squash * y * 0.9, Math.sin(a) * b.R * q)),
          thick: 0.034 * o.thick * r.of(0.8, 1.2),
          tip: 0.3,
          stem: 0.04 * o.thick,
          sag: 0.08,
          colours: woodInk(o.v),
          shade: 1e6,
          seed: o.i * 5 + j,
        },
        o.detail,
      );
    }
  });
};
/** 树干、枝杈、一团或几团圆冠。perch 能找到树冠外面匀匀的几处，好往上挂花和果子 */
export const growRound = (l: Lump, v: Values, i: number, detail: Detail, o: RoundLook) => {
  const H = num(v, "trunk"),
    R = num(v, "crown"),
    squash = num(v, "squash"),
    form = str(v, "form"),
    shape = str(v, "shape"),
    shade = H * 1.15,
    plain = form === "one" && shape === "one";
  let bark: Bark, blobs: Blob[];
  if (plain) ({ bark, blobs } = growPlain(l, v, i, detail, o));
  else {
    const f = frame({ i, H, R, squash, thick: (o.girth ?? 0.124) * num(v, "thick"), form, shape });
    ({ blobs } = f);
    [bark] = erect(l, f, { i, H, colours: woodInk(v), shade, flare: o.flare, detail });
    /* 缺了的那一角，伸着一根枯枝 */
    if (shape === "gap") {
      const [b] = blobs,
        S = new T.Vector3(Math.cos(f.side), 0, Math.sin(f.side)),
        from = b.at.clone().addScaledVector(S, -b.R * 0.18);
      branch(
        l.solid,
        {
          from,
          to: from
            .clone()
            .addScaledVector(S, -b.R * 0.44)
            .add(new T.Vector3(0, b.R * b.squash * 1.32, 0)),
          thick: 0.05 * num(v, "thick"),
          tip: 0.5,
          stem: 0.05,
          sag: 0.1,
          colours: woodInk(v),
          shade: 1e6,
          seed: i + 40,
          cap: true,
        },
        detail,
      );
    }
  }
  dress(l, bark, str(v, "extra"), { high: H, side: FACE + (i - 2.5) * 0.2, seed: i + 1, shade });
  const bald = o.bald ?? 0;
  if (bald > 0.12) bones(l, blobs, bark, { bald, i, H, thick: num(v, "thick"), v, detail });
  const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
    base = o.form ?? ROUND_LEAF,
    leaf = (o.leaf ?? 0.312) * R * num(v, "leaf") * Math.max(1, 150 / o.shell) ** 0.6,
    domes = blobs.map((b, k) => {
      const part = (b.R / R) ** 2;
      return {
        ...b,
        ...dome(crown, {
          at: b.at,
          R: b.R,
          squash: b.squash,
          /* 叶簇搭在树冠上：叶尖往下弯，从侧面看还是一片片圆叶，不是翘起来的一条线 */
          form: { ...base, rise: base.rise - 0.08, curl: base.curl + 0.01 },
          shellForm: { ...base, grain: base.grain === 1 ? 2 : base.grain },
          /* 叶子少的时候长大一点，补上空当 */
          leaf: leaf * (plain ? 1 : 0.97),
          shell: Math.round(
            (plain ? o.shell : Math.max(24, Math.round(o.shell * part * 0.88))) * (1 - 0.72 * bald),
          ),
          stars: Math.round(
            (plain ? o.stars : Math.max(Math.min(3, o.stars), Math.round(o.stars * part * 0.8))) *
              (1 - 0.6 * bald),
          ),
          seed: i * 13 + 1 + k * 7,
          hem: Math.round((plain ? 20 : 20 * Math.sqrt(part)) * (1 - bald)),
          under: Math.round((plain ? 16 : 16 * part) * (1 - bald)),
          low: -0.46,
          lift: 1.15,
          rear: [-0.06, 0.5],
          snug: 0.03,
          pith: bald ? Math.max(0, 0.82 - bald * 1.1) : undefined,
          inkOf: o.inkOf,
          skip: blobs.length > 1 ? (p) => blobs.some((q, n) => n !== k && deepIn(p, q) < 0.84) : undefined,
        }),
      };
    });
  return {
    crown,
    domes,
    bark,
    perch: (n: number, top: number, low: number, seed: number) => perches(domes, n, top, low, seed),
  };
};
/** 圆冠树最粗的根到哪 */
export const roundFoot = (v: Values) => {
  const k = v.form === "twin" ? 1.15 : v.form === "clump" ? 1.1 : 1;
  return 0.124 * 1.95 * num(v, "thick") * k;
};

/** 圆冠树：矮胖的树干，一大团宽圆叶。外层嫩绿，里层深青 */
export const roundTree = tree({
  id: "round-tree",
  name: "圆冠树",
  knobs: [
    ...roundKnobs({ squash: 0.94 }),
    slider("shell", "叶子多密", 90, 300, 190, { step: 2, u: "片", d: 0 }),
    slider("stars", "外面几簇", 0, 30, 21, { step: 1, u: "簇", d: 0 }),
    ...colourKnobs(
      LEAF_GREEN,
      undefined,
      [
        { light: "#d3dc7c", main: "#acc05c", deep: "#739a5e" },
        { light: "#a9d08a", main: "#7db07a", deep: "#4f8a70" },
      ],
      ["#97806a", "#b08d62"],
    ),
  ],
  cast: [
    { form: "one", shape: "one", extra: "roots", trunk: 0.68, crown: 0.82, thick: 1.15 },
    { form: "twin", shape: "two", extra: "none", trunk: 0.84, crown: 0.76 },
    { form: "lean", shape: "side", extra: "hollow", trunk: 0.92, thick: 1.25, squash: 0.84 },
    { form: "one", shape: "stack", extra: "ivy", trunk: 0.8, crown: 0.7, thick: 1 },
    { form: "clump", shape: "three", extra: "none", trunk: 0.86, crown: 0.78 },
    { form: "one", shape: "gap", extra: "shelf", trunk: 0.72, crown: 0.84, thick: 1.5, squash: 0.86 },
  ],
  turns: true,
  staging: stage("village farm garden valley wild town", 0.75, { as: ["tree", "far", "hero"], k: 1.25 }),
  foot: roundFoot,
  grow(l, v, i, detail) {
    growRound(l, v, i, detail, { shell: count(v, "shell"), stars: count(v, "stars") }).crown.bake();
  },
});

export default roundTree;
