import * as T from "three";
import { blend, dice, ink, type Leafy, type Lump, type V3 } from "../../engine/kit/clay";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { Crown, type LeafForm } from "./parts/crown";
import { Bark, FACE, stub } from "./parts/bark";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { trunk } from "./parts/trunk";

const FIR: LeafInk = { light: "#96c078", main: "#689f6e", deep: "#4b8265" };
/** 每一层上面那圈叶子的叶尖落在哪：多高、离轴多远。从下到上，最后一个是树尖。圣诞树往上挂东西要用 */
export const firTips = (v: Values): { y: number; far: number }[] => {
  const tall = num(v, "tall"),
    low = Math.min(num(v, "trunk"), tall * 0.34),
    wide = num(v, "wide"),
    tiers = count(v, "tiers"),
    span = tall - low,
    flick = num(v, "flick");
  return [
    ...Array.from({ length: tiers }, (_, k) => {
      const { reach, root, long, hang } = tier(k, tiers, low, span, wide, num(v, "droop")),
        L = long * 0.94;
      return {
        y: root - L * (Math.sin(hang) - flick * Math.cos(hang)),
        far: Math.max(0.01, reach - long * Math.cos(hang)) + L * (Math.cos(hang) + flick * Math.sin(hang)),
      };
    }),
    { y: tall, far: 0 },
  ];
};
/** 第 k 层：伸多远、叶根多高、叶子多长、垂得多直 */
const tier = (k: number, tiers: number, low: number, span: number, wide: number, droop: number) => {
  /* t：0 最下面一层，1 最上面 */
  const t = tiers > 1 ? k / (tiers - 1) : 0,
    reach = wide * (1 - t) ** 0.86 + 0.13 * wide * t + 0.05,
    step = span / (tiers + 0.6),
    /* 叶根有多高。叶尖落在它下面 */
    root = low + step * (k + 1.4),
    long = step * (2.45 - 0.55 * t);
  return {
    t,
    reach,
    root,
    long,
    /* 越往上越贴着树干垂，最上面像收起来的伞 */
    hang: Math.max(droop * (0.92 + 0.3 * t), Math.acos(Math.min(1, reach / long))),
  };
};
/** 杉树：一层层垂下来的宽扇叶，上小下大，每层边上一圈圆钝的叶尖 */
export const firTree = tree({
  id: "fir-tree",
  name: "杉树",
  knobs: [
    choose(
      "shape",
      "树冠样子",
      [
        ["cone", "塔形"],
        ["open", "一层层空开"],
        ["bent", "尖儿歪着"],
        ["pair", "一大一小"],
      ],
      ["cone", "open", "bent", "pair"],
      { zone: "crown" },
    ),
    slider("tall", "多高", 1, 3.2, 2.1, { u: "米", roam: [1.6, 2.7] }),
    slider("trunk", "树干露多高", 0.1, 0.9, 0.42, { u: "米", roam: [0.22, 0.75] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.35] }),
    slider("wide", "底下多宽", 0.35, 1.2, 0.76, { step: 0.02, u: "米", roam: [0.5, 0.92] }),
    slider("tiers", "几层", 3, 11, 6, { step: 1, u: "层", d: 0, roam: [4, 8] }),
    slider("fans", "一圈几片", 6, 22, 12, { step: 1, u: "片", d: 0, roam: [10, 14] }),
    slider("droop", "往下垂", 0.3, 1.3, 0.8, { roam: [0.55, 1.05] }),
    slider("flick", "叶尖翘起", -0.1, 0.4, 0.2, { roam: [0.05, 0.36] }),
    slider("cones", "挂几颗松果", 0, 30, 0, { step: 1, u: "颗", d: 0, roam: [0, 0] }),
    slider("depth", "层间深浅", 0, 1.2, 0.75),
    ...colourKnobs(
      FIR,
      undefined,
      [
        { light: "#bdd6c4", main: "#8db5a6", deep: "#5d8a86" },
        { light: "#b8cc76", main: "#88ab63", deep: "#5b8a5f" },
        { light: "#86b17c", main: "#5b906b", deep: "#427563" },
        { light: "#96c078", main: "#689f6e", deep: "#4b8265" },
      ],
      ["#97806a", "#8f7263"],
    ),
  ],
  cast: [
    { shape: "cone", tall: 2.1, wide: 0.78, tiers: 6, trunk: 0.42, cones: 0 },
    { shape: "cone", tall: 2.75, wide: 0.52, tiers: 9, trunk: 0.3, cones: 0, droop: 1 },
    { shape: "open", tall: 2.4, wide: 0.84, tiers: 5, trunk: 0.5, cones: 0, droop: 0.62, thick: 1.15 },
    { shape: "pair", tall: 2.2, wide: 0.62, tiers: 6, trunk: 0.3, cones: 0 },
    { shape: "bent", tall: 2.3, wide: 0.72, tiers: 7, trunk: 0.72, cones: 0, thick: 1.3 },
    { shape: "cone", tall: 1.65, wide: 0.9, tiers: 5, trunk: 0.26, cones: 14, droop: 0.74 },
  ],
  turns: false,
  staging: stage("winter wild valley village camp", 0.7, {
    as: ["tree", "far", "hero"],
    k: 1.2,
    most: 5,
    clime: "cool",
  }),
  foot: (v) => 0.1 * 1.95 * num(v, "thick"),
  top: 1,
  grow(l, v, i, detail) {
    const { crown } = growFir(l, v, i, detail);
    crown.bake();
    if (v.shape !== "pair") return;
    /* 脚边跟着一棵小的 */
    const a = FACE + (i % 2 ? 1 : -1) * 1.25;
    growFir(l, v, i + 6, detail, undefined, {
      at: new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(num(v, "wide") * 1.14),
      k: 0.5,
    }).crown.bake();
  },
});
/** 一颗松果：几圈鳞片错开叠着，圆头朝下挂 */
const cone = (into: Leafy, at: T.Vector3, R: number, seed: number, detail: Detail) => {
  const rows = [7, 5, 3][detail],
    n = [8, 6, 5][detail],
    dark = ink("#8a6148"),
    pale = ink("#d2a676"),
    luck = dice(seed)(),
    hub: V3 = [at.x, at.y + R, at.z],
    ids = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows,
        q = Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.7 * (1 - 0.18 * t),
        y = R * (0.95 - 2.5 * t);
      return Array.from({ length: n }, (_, j) => {
        const a = ((j + (i % 2) * 0.5) / n) * 6.2832,
          /* 一圈深一圈浅，就是一层层的鳞 */
          up = i % 2 ? 1.1 : 0.9;
        return into.put(
          {
            p: [at.x + Math.cos(a) * q * R * up, at.y + y, at.z + Math.sin(a) * q * R * up],
            n: [Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8],
            ink: blend(dark, pale, (i % 2 ? 0.85 : 0.15) + 0.15 * (1 - t)),
          },
          hub,
          0.5,
          0,
          luck,
        );
      });
    });
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n,
        [a, b] = [ids[i], ids[i + 1]];
      if (i % 2) {
        into.tri(a[j], a[k], b[k]);
        into.tri(a[j], b[k], b[j]);
      } else {
        into.tri(a[j], a[k], b[j]);
        into.tri(a[k], b[k], b[j]);
      }
    }
};
/** 长一棵杉树，先不上色：别的树还能再往上挂东西 */
export const growFir = (
  l: Lump,
  v: Values,
  i: number,
  detail: Detail,
  /** 叶子切多细，见 LeafForm */ grain?: LeafForm["grain"],
  /** 旁边再长一棵小的：站在哪、是几成大 */ by?: { at: T.Vector3; k: number },
  /** 别的树借它的骨架：叶子换个样子，根部撑开多少 */ own: { leaf?: Partial<LeafForm>; flare?: number } = {},
) => {
  const r = dice(i * 67 + 31),
    size = by?.k ?? 1,
    shape = str(v, "shape"),
    /* 一层层空开的：每层叶子短，从树干边上平平地伸出去，层和层之间看得见干 */
    open = shape === "open",
    tall = num(v, "tall") * size,
    /* 树矮的时候，露出来的树干也跟着短，枝叶才有地方长 */
    low = Math.min(num(v, "trunk") * size, tall * 0.34),
    wide = num(v, "wide") * size,
    thick = 0.1 * num(v, "thick") * size,
    tiers = by ? Math.max(3, Math.round(count(v, "tiers") * 0.7)) : count(v, "tiers"),
    droop = num(v, "droop"),
    depth = num(v, "depth"),
    far = detail === 2,
    a0 = r() * 6.28,
    /* 尖儿歪着的：上半截让风吹偏了 */
    tip = shape === "bent" && !by ? 0.17 * tall : 0.05,
    way = tip > 0.05 ? (i % 2 ? 0.1 : 3.2) + (r.at(60) - 0.5) * 0.8 : a0,
    foot = by?.at ?? new T.Vector3(),
    axis = (y: number) =>
      new T.Vector3(Math.cos(way) * tip, 0, Math.sin(way) * tip)
        .multiplyScalar((y / tall) ** (tip > 0.05 ? 2.6 : 2))
        .add(foot)
        .setY(y),
    form: LeafForm = {
      /* 根部就有些宽，往外越来越宽，收成一个圆头 */
      outline: (t) =>
        t < 0.64 ? 0.34 + 0.66 * (t / 0.64) ** 0.9 : Math.sqrt(Math.max(0, 1 - ((t - 0.64) / 0.36) ** 2.1)),
      half: 0.3,
      rise: num(v, "flick"),
      curl: 0.05,
      cup: -0.14,
      ragged: 0.05,
      fade: 0.42 + depth * 0.42,
      grain,
      ...own.leaf,
    },
    crown = new Crown(l.leafy, detail, leafInk(v), 0);
  const path = [axis(0).setY(-0.05), axis(low * 0.7), axis(low * 1.5), axis(low + (tall - low) * 0.6)],
    first = l.solid.idx.length;
  if (open) path.push(axis(tall * 0.94));
  trunk(
    l.solid,
    {
      path,
      thick,
      slim: !!by,
      flare: own.flare,
      taper: open ? 0.2 : 0.4,
      toes: 5,
      turn: r() * 6,
      colours: woodInk(v),
      shade: low * 1.25,
      seed: i + 1,
    },
    detail,
  );
  const span = tall - low;
  /* 树干露得高的：底下几层掉光了，留着几截枯枝 */
  if (low > 0.55 && !by) {
    const bark = new Bark(l.solid, path, woodInk(v), first, detail);
    for (let k = 0; k < 4; k++)
      stub(bark, {
        y: low * (0.42 + 0.17 * k),
        a: FACE + k * 2.1 - 1.2,
        long: 0.06 + 0.05 * r.at(70 + k),
        thick: thick * 0.2,
        up: 0.15,
        seed: k + i,
      });
  }
  /* 里面一根暗的锥子，层和层之间看进去是它 */
  if (!open) crown.spike(axis, low + span * 0.05, tall - span * 0.03, wide * 0.6);
  for (let k = 0; k < tiers; k++) {
    /* t：0 最下面一层，1 最上面 */
    const r = dice(i * 67 + k * 11 + 310),
      t = tiers > 1 ? k / (tiers - 1) : 0,
      reach = wide * (1 - t) ** 0.86 + 0.13 * wide * t + 0.05,
      step = span / (tiers + 0.6),
      /* 叶根有多高。叶尖落在它下面 */
      root = low + step * (k + 1.4),
      /* 越往上越贴着树干垂，最上面像收起来的伞 */
      lay = droop * (0.92 + 0.3 * t),
      long = open ? Math.max(step * 1.35, (reach * 0.98) / Math.cos(lay)) : step * (2.45 - 0.55 * t),
      hang = Math.max(lay, Math.acos(Math.min(1, reach / long))),
      n = Math.max(5, Math.round(count(v, "fans") * (1 - 0.52 * t) * (far ? 0.8 : 1))),
      turn = r() * 6.28;
    /* 每层两圈：底下一圈长而暗，上面一圈短一点、亮一点，错开半片 */
    for (const upper of [0, 1])
      for (let j = 0; j < n; j++) {
        const a = turn + ((j + upper * 0.5 + (r() - 0.5) * 0.34) / n) * Math.PI * 2,
          out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
          down = hang + (r() - 0.5) * 0.16 - upper * 0.05,
          along = out
            .clone()
            .multiplyScalar(Math.cos(down))
            .add(new T.Vector3(0, -Math.sin(down), 0))
            .normalize(),
          face = out
            .clone()
            .multiplyScalar(Math.sin(down))
            .add(new T.Vector3(0, Math.cos(down), 0)),
          length = long * (upper ? 0.94 : 1.08) * r.of(0.93, 1.07),
          /* 一圈的叶子刚好互相搭住 */
          half = (Math.PI * reach * (far ? 1.22 : 0.98)) / n / length;
        crown.add({
          form: { ...form, half: Math.min(0.46, half) },
          /* 叶根不在树干上，在里面那根锥子的面上，叶子才立得起来 */
          at: axis(root + (upper ? 0.015 : -0.03)).addScaledVector(
            out,
            Math.max(0.01, reach - long * Math.cos(hang)),
          ),
          along,
          face: face.applyAxisAngle(along, (r() - 0.5) * 0.5).normalize(),
          length,
          lit: 0.38 + 0.22 * t + (upper ? 0.1 : -0.2) + (r() - 0.5) * 0.24,
          puff: out
            .clone()
            .multiplyScalar(0.8)
            .add(new T.Vector3(0, 0.62, 0))
            .normalize(),
          hub: axis(root).addScaledVector(out, reach * 0.6),
          sway: 0.6,
        });
      }
  }
  /* 树尖：几片贴拢的，收成一个尖 */
  for (let k = 0; k < 5; k++) {
    const a = a0 + k * 1.2566,
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      down = 1.22,
      length = Math.min(0.34, span * 0.17);
    crown.add({
      form: { ...form, half: 0.26, rise: 0.12, outline: OUTLINES.oval, rim: undefined },
      at: axis(tall).addScaledVector(out, 0.004),
      along: out
        .clone()
        .multiplyScalar(Math.cos(down))
        .add(new T.Vector3(0, -Math.sin(down), 0)),
      face: out
        .clone()
        .multiplyScalar(Math.sin(down))
        .add(new T.Vector3(0, Math.cos(down), 0)),
      length,
      lit: 0.72,
      puff: out
        .clone()
        .add(new T.Vector3(0, 0.6, 0))
        .normalize(),
      sway: 0.6,
    });
  }
  /* 松果挂在叶尖底下，下面几层多 */
  const cones = by ? 0 : count(v, "cones"),
    tips = cones ? firTips(v) : [];
  for (let k = 0; k < cones; k++) {
    const at =
        tips[Math.min(tips.length - 3, Math.floor(((k + 0.5) / cones) ** 1.3 * (tips.length - 2)))] ??
        tips[0],
      a = a0 + k * 2.399963,
      R = 0.052 * r.of(0.88, 1.12);
    cone(
      l.leafy,
      axis(at.y - R * 1.1).add(new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(at.far * 0.93)),
      R,
      i * 40 + k,
      detail,
    );
  }
  return { crown, axis };
};

export default firTree;
