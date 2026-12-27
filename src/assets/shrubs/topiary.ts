import * as T from "three";
import { dice, ink, lump, place, type Lump } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { limb, plank, TIMBER, type WoodInk } from "../../engine/kit/limb";
import { num, on, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { Crown } from "../trees/parts/crown";
import { slider } from "../trees/parts/stand";
import { footlings } from "./arrange";
import { clipped, CLIPPED, smoothBall } from "./clip";
import { FOOT, GREENS, inkKnobs, inkOf, kinds, settle, STEM } from "./common";

/** 顺着一条线贴叶子：尾巴、螺旋、鸟嘴这些不是圆球的地方 */
const along = (
  c: Crown,
  path: T.Vector3[],
  radius: (t: number) => number,
  leaf: number,
  thick: number,
  seed: number,
  ink: LeafInk | undefined,
  lit = 0,
) => {
  const curve = new T.CatmullRomCurve3(path, false, "centripetal"),
    long = curve.getLength(),
    far = c.detail === 2,
    r = dice(seed),
    size = leaf * (far ? 1.45 : 1);
  let k = 0;
  /* 里面垫几颗连着的球 */
  const beads = Math.max(2, Math.round((long / Math.max(0.03, radius(0.4))) * (far ? 0.5 : 1.1)));
  for (let i = 0; i < beads; i++) {
    const t = (i + 0.5) / beads,
      R = radius(t) * 0.92;
    if (R > 0.012) smoothBall(c, curve.getPointAt(t), R, R, 1);
  }
  for (let s = 0; s < long;) {
    const t = s / long,
      R = radius(t),
      n = Math.max(3, Math.round(((6.2832 * R) / (size * 0.62)) * thick)),
      p = curve.getPointAt(t),
      go = curve.getTangentAt(t),
      u = new T.Vector3()
        .crossVectors(go, Math.abs(go.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
        .normalize(),
      w = new T.Vector3().crossVectors(go, u);
    for (let j = 0; j < n; j++, k++) {
      const a = ((j + (k % 2) * 0.5 + r.of(-0.2, 0.2)) / n) * 6.2832,
        out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)),
        /* 叶尖顺着往下搭 */
        down = new T.Vector3(0, -1, 0)
          .addScaledVector(out, out.y)
          .addScaledVector(go, r.of(-0.5, 0.5))
          .normalize(),
        lift = r.of(0.2, 0.5);
      c.add({
        form: CLIPPED,
        at: p
          .clone()
          .addScaledVector(out, R * 0.96)
          .addScaledVector(down, -size * 0.35),
        along: down.clone().multiplyScalar(Math.cos(lift)).addScaledVector(out, Math.sin(lift)).normalize(),
        face: out,
        length: size * r.of(0.86, 1.14),
        lit: 0.56 + 0.3 * out.y + lit + r.of(-0.1, 0.1),
        puff: out
          .clone()
          .add(new T.Vector3(0, 0.35, 0))
          .normalize(),
        hub: p,
        sway: 0.4,
        ink,
      });
    }
    s += size * 0.52;
  }
};

const trunk = (l: Lump, from: number, to: number, fat: number, detail: Detail, seed: number, lean = 0) => {
  limb(
    {
      path: [
        new T.Vector3(0, from, 0),
        new T.Vector3(lean, (from + to) / 2, lean * 0.4),
        new T.Vector3(0, to, 0),
      ],
      radius: (t) => fat * (1.2 - 0.35 * t),
      around: [8, 6, 4][detail],
      rows: [5, 3, 1][detail],
      colours: STEM,
      seed,
    },
    l.solid,
  );
};
const WHITE: WoodInk = { base: "#efe7d6", light: "#fbf6ea", shade: "#c9c0b0" };
/** 木头方箱：四块板、四根角柱，柱头各顶一个小方帽。plank 总在原点，所以先做好再搬过去 */
const planter = (l: Lump, wide: number, high: number, colours: WoodInk, detail: Detail, seed: number) => {
  const post = wide * 0.13,
    lay = (size: [number, number, number], m: T.Matrix4, k: number) => {
      const s = lump();
      plank({ size, seed: seed * 17 + k, bevel: 0.006, wonky: 0.03, colours, plain: detail === 2 }, s.solid);
      l.solid.add(s.solid, m);
    },
    UP90 = Math.PI / 2;
  for (let k = 0; k < 4; k++) {
    const a = k * UP90,
      c = Math.cos(a),
      s = Math.sin(a),
      half = wide / 2;
    lay([wide * 0.94, high * 0.8, 0.02], place([s * half * 0.94, high * 0.52, c * half * 0.94], a), k);
    lay(
      [high * 1.06, post, post],
      place([(c + s) * half * 0.94, high * 0.5, (c - s) * half * 0.94], a, 1, 0, UP90),
      k + 4,
    );
    if (detail < 2)
      lay(
        [post * 1.35, 0.018, post * 1.35],
        place([(c + s) * half * 0.94, high * 1.045, (c - s) * half * 0.94], a),
        k + 8,
      );
  }
  /* 里面的土，上面盖几丛小叶 */
  const s = lump(),
    y = high * 0.86,
    soil = ink("#a57f60"),
    put = (x: number, z: number) =>
      s.solid.put({ p: [x, 0, z], n: [0, 1, 0], ink: soil, skin: [x, z], open: 0.8 }, "plaster", seed),
    w = wide * 0.46;
  s.solid.quad(put(-w, -w), put(-w, w), put(w, w), put(w, -w));
  l.solid.add(s.solid, place([0, y, 0]));
  if (detail < 2) {
    const g = lump();
    footlings(g.leafy, {
      radius: wide * 0.36,
      count: 9,
      size: 0.075,
      ink: FOOT,
      under: FOOT,
      seed,
      rows: detail ? 3 : 4,
    });
    l.leafy.add(g.leafy, place([0, y, 0]));
  }
};

const FORMS = ["ball", "double", "cone", "spiral", "bird", "bear"] as const;
type Form = (typeof FORMS)[number];
/** 修剪造型：圆球、两层球、尖塔、螺旋、小鸟、小熊 */
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    r = dice(i * 269 + 107),
    green = inkOf(v),
    form = str(v, "form") as Form,
    S = num(v, "big") * r.of(0.96, 1.04),
    boxed = on(v, "box"),
    floor = boxed ? 0.2 : 0,
    leaf = [0.056, 0.08, 0.08][detail] * num(v, "leaf"),
    thick = num(v, "thick"),
    stem = num(v, "stem"),
    /* 近处也用几米外那种四个面的叶子：叶子小，看不出来，省下来的都拿去多铺几片 */
    c = new Crown(l.leafy, detail === 2 ? 2 : 1, green, 0.42),
    at = (x: number, y: number, z: number) => new T.Vector3(x * S, floor + y * S, z * S),
    seed = i * 47 + 5;
  if (form === "ball") {
    trunk(l, floor - 0.03, floor + stem + 0.1 * S, 0.026, detail, seed, 0.012);
    clipped(c, { at: new T.Vector3(0, floor + stem + 0.2 * S, 0), R: 0.24 * S }, leaf, thick, seed);
  } else if (form === "double") {
    trunk(l, floor - 0.03, floor + stem * 0.6 + 0.62 * S, 0.026, detail, seed);
    clipped(
      c,
      { at: new T.Vector3(0, floor + stem * 0.6 + 0.19 * S, 0), R: 0.23 * S, squash: 0.9 },
      leaf,
      thick,
      seed,
    );
    clipped(
      c,
      { at: new T.Vector3(0, floor + stem * 0.6 + 0.66 * S, 0), R: 0.165 * S, squash: 0.94 },
      leaf,
      thick,
      seed + 1,
    );
  } else if (form === "cone") {
    trunk(l, floor - 0.03, floor + 0.1, 0.03, detail, seed);
    along(
      c,
      [at(0, 0.05, 0), at(0, 0.42, 0), at(0, 0.98, 0)],
      (t) => 0.25 * S * (1 - t) ** 0.86 * Math.min(1, 0.72 + t * 3) + 0.012,
      leaf,
      thick,
      seed,
      undefined,
    );
  } else if (form === "spiral") {
    trunk(l, floor - 0.03, floor + 0.9 * S, 0.02, detail, seed);
    /* 一条胖带子绕着杆往上盘，越高越细越紧 */
    const n = 22;
    along(
      c,
      Array.from({ length: n + 1 }, (_, k) => {
        const t = k / n,
          a = t * 3.3 * 6.2832 + i,
          R = 0.165 * (1 - t) ** 0.8;
        return at(Math.cos(a) * R, 0.1 + 0.88 * t, Math.sin(a) * R);
      }),
      (t) => (0.082 * (1 - t) ** 0.55 + 0.022) * S,
      leaf * 0.9,
      thick * 0.86,
      seed,
      undefined,
    );
  } else if (form === "bird") {
    /* 小鸟：胖身子、圆脑袋、高高翘起来的尾巴、一张小嘴。侧着站，从前面看也认得出 */
    trunk(l, floor - 0.03, floor + stem + 0.1 * S, 0.024, detail, seed);
    const y = stem / S,
      way = 1.15,
      [c1, s1] = [Math.cos(way), Math.sin(way)],
      /** f 往前、u 往上、w 往旁边 */
      on3 = (f: number, u: number, w = 0) => at(f * s1 + w * c1, y + u, f * c1 - w * s1);
    clipped(c, { at: on3(0, 0.2), R: 0.2 * S, squash: 0.88 }, leaf, thick, seed);
    clipped(c, { at: on3(0.16, 0.42), R: 0.13 * S }, leaf * 0.9, thick, seed + 1);
    along(
      c,
      [on3(-0.08, 0.2), on3(-0.26, 0.3), on3(-0.4, 0.5), on3(-0.46, 0.68)],
      (t) => (0.125 - 0.05 * t) * S,
      leaf * 0.94,
      thick,
      seed + 2,
      undefined,
      0.06,
    );
    along(
      c,
      [on3(0.26, 0.42), on3(0.38, 0.4)],
      (t) => (0.05 - 0.036 * t) * S,
      leaf * 0.6,
      thick,
      seed + 3,
      undefined,
      0.24,
    );
    for (const w of [-1, 1])
      clipped(
        c,
        { at: on3(-0.04, 0.22, w * 0.15), R: 0.1 * S, squash: 0.8 },
        leaf * 0.86,
        thick,
        seed + 4 + w,
      );
  } else {
    /* 小熊：坐着，圆肚子、圆脑袋、两只圆耳朵，两条胖腿伸在前面 */
    trunk(l, floor - 0.03, floor + 0.1, 0.03, detail, seed);
    clipped(c, { at: at(0, 0.2, 0), R: 0.21 * S, squash: 1 }, leaf, thick, seed);
    clipped(c, { at: at(0, 0.52, 0.03), R: 0.16 * S, squash: 0.92 }, leaf * 0.92, thick, seed + 1);
    for (const s of [-1, 1]) {
      clipped(c, { at: at(s * 0.12, 0.66, 0.01), R: 0.06 * S }, leaf * 0.7, thick, seed + 2 + s);
      clipped(c, { at: at(s * 0.13, 0.08, 0.16), R: 0.085 * S }, leaf * 0.8, thick, seed + 5 + s);
      clipped(c, { at: at(s * 0.2, 0.32, 0.07), R: 0.075 * S }, leaf * 0.8, thick, seed + 8 + s);
    }
    clipped(c, { at: at(0, 0.48, 0.17), R: 0.055 * S }, leaf * 0.7, thick, seed + 11);
  }
  c.bake();
  if (boxed) planter(l, 0.34, 0.24, str(v, "wood") === "white" ? WHITE : TIMBER, detail, i + 3);
  else
    footlings(l.leafy, {
      radius: form === "bear" || form === "cone" || form === "spiral" ? 0.27 * S : 0.16,
      count: detail === 2 ? 4 : 10,
      size: 0.09,
      ink: FOOT,
      under: green,
      seed: i * 5 + 2,
      rows: [4, 3, 0][detail],
    });
  return l;
};
export const topiary: Asset = {
  id: "topiary",
  name: "修剪造型",
  group: "shrub",
  place: "point",
  span: 0.4,
  looks: 6,
  /* 几份是照着骰子配的：六副正好六种造型 */
  plain: 11.5,
  styles: [
    { name: "两层球", values: { form: "double" }, wild: 18.5 },
    { name: "螺旋", values: { form: "spiral" }, wild: 30 },
    { name: "小鸟", values: { form: "bird", stem: 0.2 }, wild: 31.5 },
    { name: "尖塔", values: { form: "cone", box: true }, wild: 1.5 },
    { name: "小熊", values: { form: "bear" }, wild: 7 },
  ],
  staging: {
    as: ["pair", "near", "mid", "far"],
    mood: ["garden", "town", "festival", "village"],
    wide: 0.36,
    most: 4,
  },
  habit: {
    give: 1.6,
    hz: 1.9,
    hush: 0.16,
    rustle: 0.5,
    soft: true,
    wood: { flex: 0.06, hz: 3.8, hush: 0.24, take: 0.3, shape: 1.6 },
    litter: [{ kind: "leaf", many: 2, size: 0.045, inks: (v) => [str(v, "main"), str(v, "light")] }],
  },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "剪成什么样",
      at: "ball",
      options: [
        ["ball", "圆球"],
        ["double", "两层球"],
        ["cone", "尖塔"],
        ["spiral", "螺旋"],
        ["bird", "小鸟"],
        ["bear", "小熊"],
      ],
    },
    slider("big", "多大", 0.6, 1.6, 1, { u: "倍", roam: [0.88, 1.18] }),
    {
      ...slider("stem", "露出多高的枝干", 0.1, 0.8, 0.34, { step: 0.02, u: "米", roam: [0.24, 0.48] }),
      needs: { key: "form", is: ["ball", "double", "bird"] },
    },
    slider("leaf", "叶子多大", 0.7, 1.5, 1, { u: "倍", roam: [0.95, 1.2] }),
    slider("thick", "叶子多密", 0.7, 1.3, 1, { u: "倍" }),
    { t: "tog", key: "box", name: "种在木箱里", at: false, roam: 0.4 },
    when("box", ["true"], {
      t: "sel",
      key: "wood",
      name: "木箱",
      at: "white",
      options: [
        ["white", "白漆"],
        ["plain", "原木"],
      ],
      roam: ["white", "white", "plain"],
    }),
    ...inkKnobs({ deep: "#397c58", main: "#66a45a", light: "#a9d070" }, [
      GREENS.dark,
      GREENS.cool,
      GREENS.fresh,
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({ key: `topiary|${i}|${JSON.stringify(v)}`, make: (detail) => build(v, i, detail) })),
  lay: (site, v) =>
    settle(site, {
      span: 0.4,
      foot: on(v, "box") ? 0.2 : 0.16 * num(v, "big"),
      bare: 0.06,
      lush: -0.5,
      stem: { r: 0.1, top: 0.7 * num(v, "big") },
    }),
};

export default topiary;
