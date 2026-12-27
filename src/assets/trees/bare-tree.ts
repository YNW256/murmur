import * as T from "three";
import { blend, dice, ink, type Lump } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, when, type Detail, type Values } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE, flat, nest } from "./parts/bark";
import { along, leaderOf, skeleton } from "./parts/bough";
import { around, Crown } from "./parts/crown";
import { choose, count, slider, stage, swatch, tree, woodInk } from "./parts/stand";
import { trunk } from "./parts/trunk";
import { ROUND_LEAF } from "./round-tree";

/** 一个颜色配出叶子的深浅 */
const inks = (colour: string): LeafInk => {
  const c = ink(colour),
    hex = (x: T.Color) => "#" + x.getHexString();
  return {
    light: hex(blend(c, ink("#fbe3a6"), 0.4)),
    main: colour,
    deep: hex(blend(c, ink("#7d4a3c"), 0.35)),
  };
};
/** 枯枝树：叶子落光了，粗干分成几根往上弯的枝。积雪盖在枝条朝上的一面 */
export const bareTree = tree({
  id: "bare-tree",
  name: "枯枝树",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["one", "独干"],
        ["lean", "歪脖子"],
        ["twin", "双干"],
      ],
      ["one", "lean", "twin"],
      { zone: "trunk" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("tall", "多高", 0.9, 3, 1.85, { u: "米", roam: [1.4, 2.4] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.75, 1.5] }),
    slider("fork", "多高开始分枝", 0.12, 0.6, 0.27, { step: 0.01, roam: [0.18, 0.46] }),
    slider("boughs", "几根大枝", 2, 9, 5, { step: 1, u: "根", d: 0, roam: [3, 7] }),
    slider("open", "枝条张多开", 0.1, 1, 0.86, { roam: [0.5, 0.98] }),
    slider("rise", "枝梢往上翘", -0.4, 1.8, 1.1, { roam: [0.2, 1.6] }),
    slider("bend", "枝条多弯", 0, 1.8, 1.15, { roam: [0.6, 1.6] }),
    slider("twigs", "小枝多密", 0, 1.6, 1, { u: "倍", roam: [0.7, 1.15] }),
    slider("last", "还挂着几片叶", 0, 40, 0, { step: 1, u: "片", d: 0, roam: [0, 0] }),
    when("last", 0, swatch("leaf", "叶子", "#dd9a58", ["#cf6a52", "#e6bd58"])),
    swatch("bark", "树干", "#a07f66", ["#9a8c82", "#8b6c60", "#b59a7e"]),
  ],
  cast: [
    { form: "one", extra: "none", tall: 1.85, fork: 0.27, boughs: 5, last: 0 },
    {
      form: "one",
      extra: "none",
      tall: 2.4,
      fork: 0.44,
      boughs: 6,
      open: 0.5,
      rise: 1.5,
      last: 0,
      thick: 0.85,
    },
    { form: "lean", extra: "none", tall: 1.8, fork: 0.34, boughs: 4, last: 14, bend: 1.5 },
    { form: "twin", extra: "nest", tall: 2.0, fork: 0.3, boughs: 6, last: 0 },
    {
      form: "one",
      extra: "hollow",
      tall: 1.45,
      fork: 0.34,
      boughs: 7,
      thick: 1.6,
      rise: 0.3,
      last: 0,
      open: 0.95,
    },
    { form: "one", extra: "nest", tall: 2.1, fork: 0.36, boughs: 5, open: 0.7, last: 26, thick: 1.1 },
  ],
  staging: stage("winter ruin wild camp valley", 0.6, { clime: "cool" }),
  foot: (v) => 0.145 * 1.95 * num(v, "thick"),
  bare: 0.16,
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, inks(str(v, "leaf")), 0),
      form = str(v, "form"),
      /* 歪的、分开的都朝左右，正脸看得出来 */
      side = (i % 2 ? 0 : Math.PI) + (dice(i * 71 + 3)() - 0.5) * 0.6;
    if (form === "twin") {
      growBare(l, crown, v, i, detail, { to: flat(side, 0.3), foot: flat(side, 0.05), k: 0.8, boughs: 0.6 });
      growBare(l, crown, v, i + 6, detail, {
        to: flat(side + Math.PI, 0.34),
        foot: flat(side + Math.PI, 0.05),
        k: 0.62,
        boughs: 0.5,
        high: 0.84,
      });
    } else
      growBare(l, crown, v, i, detail, form === "lean" ? { to: flat(side, 0.42), bow: 0.16 } : undefined);
    crown.bake();
  },
});
/** 一根干，连着它的枝；返回每一根枝，好往上挂东西。to 是干头往哪边歪多远，k 是几成粗，high 是几成高 */
export const growBare = (
  l: Lump,
  crown: Crown,
  v: Values,
  i: number,
  detail: Detail,
  o?: { to: T.Vector3; foot?: T.Vector3; bow?: number; k?: number; boughs?: number; high?: number },
) => {
  const r = dice(i * 71 + 19),
    H = num(v, "tall") * (o?.high ?? 1),
    low = H * num(v, "fork"),
    thick = 0.145 * num(v, "thick") * (o?.k ?? 1),
    a0 = r() * 6.28,
    lean = new T.Vector3(Math.cos(a0) * 0.07, 0, Math.sin(a0) * 0.07),
    colours = woodInk(v),
    /* 树干自己走到多高：分枝都长在它的上半截 */
    top = low + H * 0.16,
    path = [
      new T.Vector3(0, -0.05, 0),
      new T.Vector3(-lean.x * 0.5, low * 0.5, -lean.z * 0.5),
      new T.Vector3(lean.x * 0.3, low, lean.z * 0.3),
      new T.Vector3(lean.x, top, lean.z),
    ],
    first = l.solid.idx.length;
  if (o) {
    /* 歪过去：先往反方向让一下，再弯过来 */
    const by = [0, -(o.bow ?? -0.25), 0.55, 1];
    path.forEach((p, k) => p.addScaledVector(o.to, by[k]).add(o.foot ?? new T.Vector3()));
  }
  const reach = H - top,
    leader = leaderOf(path, {
      thick,
      head: thick * 0.54,
      tip: thick * 0.19,
      long: reach * 0.95,
      turn: a0 + 2.6,
      tilt: 0.42,
      bend: num(v, "bend") * 1.1,
      seed: i * 31 + 95,
    });
  trunk(
    l.solid,
    {
      path: leader.path,
      thick,
      fat: leader.fat,
      slim: !!o?.k,
      toes: 4 + (i % 2),
      turn: r() * 6,
      colours,
      /* 没有树冠遮着，枝条都是亮的 */
      shade: 1e6,
      seed: i + 1,
    },
    detail,
  );
  const extra = str(v, "extra");
  if (extra !== "nest" && !(o?.high ?? 0))
    dress(l, new Bark(l.solid, path, colours, first, detail), extra, {
      high: low * 1.5,
      side: FACE + (i - 2.5) * 0.2,
      seed: i + 1,
    });
  const twigs = skeleton(l.solid, {
      trunk: leader.path,
      stem: leader.fat,
      head: leader.head,
      thick: thick * 0.53,
      leader: reach * 0.95,
      boughs: Math.max(2, Math.round(count(v, "boughs") * (o?.boughs ?? 1))),
      from: [low / top - 0.14, 0.94],
      long: reach * 1.12,
      open: num(v, "open"),
      rise: num(v, "rise"),
      bend: num(v, "bend"),
      twigs: num(v, "twigs"),
      colours,
      seed: i + 3,
      detail,
      turn: a0,
    }),
    thin = twigs.filter((t) => t.level > 1),
    last = Math.round(count(v, "last") * (o?.boughs ?? 1));
  /* 鸟巢搁在一根大枝上，挨着树杈：挑伸向侧前方的那根，看得见 */
  if (extra === "nest" && !(o?.high ?? 0)) {
    const way = flat(FACE + 0.8),
      reachTo = (t: (typeof twigs)[number]) => t.path.at(-1)!.dot(way),
      bough = twigs.filter((t) => t.level === 1).sort((a, b) => reachTo(b) - reachTo(a))[0];
    if (bough) {
      const { at } = along(bough.path, 0.42);
      nest(l, { at: at.add(new T.Vector3(0, bough.tip * 0.6, 0)), R: 0.115, seed: i + 1, detail });
    }
  }
  for (let k = 0; k < last && thin.length; k++) {
    const { at, dir } = along(thin[(k * 7 + i) % thin.length].path, r.of(0.55, 0.98)),
      side = around(dir, r() * 6.28).addScaledVector(dir, 0.6);
    side.y -= 0.35;
    side.normalize();
    crown.add({
      form: ROUND_LEAF,
      at,
      along: side,
      face: new T.Vector3(0, 1, 0).addScaledVector(side, -side.y).normalize(),
      length: r.of(0.09, 0.13),
      lit: r.of(0.35, 0.75),
      puff: new T.Vector3(at.x, 0.5, at.z).normalize(),
      sway: 1,
    });
  }
  return twigs;
};

export default bareTree;
