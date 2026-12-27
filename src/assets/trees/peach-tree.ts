import * as T from "three";
import { blend, dice, ink } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { num, str, when } from "../../engine/things/types";
import { growBare } from "./bare-tree";
import { basket } from "./parts/basket";
import { flat } from "./parts/bark";
import { fallen, floret, flower, PETAL, petalInk } from "./parts/blossom";
import { along } from "./parts/bough";
import { growClouds } from "./parts/clouds";
import { around, Crown, type LeafForm } from "./parts/crown";
import { fruit } from "./parts/fruit";
import {
  choose,
  colourKnobs,
  count,
  leafInk,
  sheds,
  slider,
  stage,
  swatch,
  tree,
  treeHabit,
  woodInk,
} from "./parts/stand";

/** 桃叶：长长的，中间宽，往下弯着垂 */
const LANCE: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, 0.05 + 0.905 * t)) ** 0.62,
  half: 0.23,
  rise: -0.36,
  curl: 0.18,
  cup: 0.24,
  ragged: 0.02,
  fade: 0.5,
  grain: 2,
};
const PEACH: LeafInk = { light: "#bdd77c", main: "#8bb966", deep: "#578f62" };
const foot = (v: Parameters<typeof num>[0]) => 0.112 * 1.95 * num(v, "thick");
/** 桃树：矮矮的树干很早就分开，几团长叶子垂着，挂着粉扑扑的大桃子；开花的时候一根根枝子裹满了桃花 */
export const peachTree = tree({
  id: "peach-tree",
  name: "桃树",
  knobs: [
    choose(
      "season",
      "什么时候",
      [
        ["fruit", "结桃"],
        ["bloom", "开花"],
      ],
      ["fruit", "bloom"],
      { zone: "flower" },
    ),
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
    slider("trunk", "树干多高", 0.3, 1.1, 0.52, { u: "米", roam: [0.42, 0.72] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.3] }),
    slider("wide", "树冠多宽", 0.5, 1.4, 0.94, { step: 0.02, u: "米", roam: [0.8, 1.06] }),
    when(
      "season",
      ["fruit"],
      slider("clouds", "几团叶子", 2, 9, 6, { step: 1, u: "团", d: 0, roam: [5, 7] }),
    ),
    when(
      "season",
      ["fruit"],
      slider("cloud", "每团多大", 0.2, 0.6, 0.38, { step: 0.01, u: "米", roam: [0.34, 0.42] }),
    ),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.12] }),
    when(
      "season",
      ["fruit"],
      slider("fruits", "结几颗果", 0, 24, 10, { step: 1, u: "颗", d: 0, roam: [7, 14] }),
    ),
    when("season", ["fruit"], slider("fruit", "果子多大", 0.5, 1.8, 1, { u: "倍", roam: [0.92, 1.2] })),
    when(
      "season",
      ["bloom"],
      slider("blooms", "几朵花", 0, 90, 60, { step: 1, u: "朵", d: 0, roam: [42, 52] }),
    ),
    slider("depth", "簇间深浅", 0, 1.2, 0.7),
    when("season", ["fruit"], { t: "tog", key: "basket", name: "树下一篮果子", at: false, zone: "base" }),
    when("season", ["fruit"], swatch("red", "果子", "#ee8f86", ["#e8787e", "#f3a98a"])),
    when("season", ["bloom"], swatch("petal", "花瓣", "#f2849f", ["#f7aebb", "#e5637f"])),
    ...colourKnobs(
      PEACH,
      "#987a68",
      [
        { light: "#a9cf84", main: "#75ae6b", deep: "#478663" },
        { light: "#d0da7a", main: "#a5bf60", deep: "#6c955c" },
      ],
      ["#866e63", "#a98a74"],
    ),
  ],
  cast: [
    { season: "fruit", form: "one", basket: false },
    { season: "bloom", form: "one", basket: false, trunk: 0.5 },
    { season: "fruit", form: "twin", basket: true, trunk: 0.7, wide: 1.04 },
    { season: "fruit", form: "lean", basket: false, trunk: 0.66, clouds: 5 },
    { season: "bloom", form: "twin", basket: false, trunk: 0.62 },
    { season: "fruit", form: "one", basket: true, trunk: 0.46, clouds: 5, cloud: 0.44, thick: 1.25 },
  ],
  turns: true,
  staging: stage("village farm garden east valley", 0.75, { clime: "cool" }),
  habit: treeHabit({
    litter: [
      sheds("petal", 12, 0.07, ["petal"], { need: "blooms", every: 5 }),
      sheds("fruit", 1, 0.08, ["red"], { need: "fruits" }),
      sheds("thin", 3, 0.12, ["light", "main"]),
    ],
  }),
  foot,
  bare: 0.16,
  room: (v, i) => (v.basket && v.season === "fruit" ? [{ ...beside(v, i), r: 0.13 }] : []),
  grow(l, v, i, detail) {
    const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      form = str(v, "form"),
      r = dice(i * 149 + 5);
    if (v.season === "bloom") {
      const own = {
          ...v,
          extra: "none",
          tall: num(v, "trunk") * 2.2 + 0.5,
          thick: num(v, "thick") * 0.78,
          fork: 0.24,
          boughs: 8,
          open: 0.95,
          rise: 0.8,
          bend: 1.1,
          twigs: 0.85,
          last: 0,
          leaf: "#9cc06c",
        },
        side = (i % 2 ? 0 : Math.PI) + (dice(i * 71 + 3)() - 0.5) * 0.6,
        twigs =
          form === "twin"
            ? [
                ...growBare(l, crown, own, i, detail, {
                  to: flat(side, 0.28),
                  foot: flat(side, 0.05),
                  k: 0.82,
                  boughs: 0.5,
                }),
                ...growBare(l, crown, own, i + 6, detail, {
                  to: flat(side + Math.PI, 0.3),
                  foot: flat(side + Math.PI, 0.05),
                  k: 0.68,
                  boughs: 0.5,
                  high: 0.86,
                }),
              ]
            : growBare(
                l,
                crown,
                own,
                i,
                detail,
                form === "lean" ? { to: flat(side, 0.4), bow: 0.16 } : undefined,
              ),
        petals = petalInk(str(v, "petal"), "#c9546e"),
        /* 垫在底下的小朵只差一点点深浅，整条枝子才是一片粉 */
        soft: LeafInk = {
          light: petals.light,
          main: str(v, "petal"),
          deep: "#" + blend(ink(str(v, "petal")), ink("#c9546e"), 0.45).getHexString(),
        },
        taken: T.Vector3[] = [],
        /* 桃花一朵挨一朵，贴着枝子开成一条条花串；花还没谢，枝梢已经冒出细长的嫩叶。梅花才是疏疏几朵开在光枝上 */
        n = Math.round(count(v, "blooms") * [3.4, 2.6, 1.9][detail]),
        grow = [1, 1.24, 1.5][detail],
        out = (at: T.Vector3) =>
          new T.Vector3(at.x, 0, at.z)
            .normalize()
            .multiplyScalar(0.35)
            .add(new T.Vector3(0, 0.3, 0));
      crown.fate = 0;
      for (let k = 0, got = 0; got < n && k < n * 6; k++) {
        const { at, dir } = along(twigs[k % twigs.length].path, r.of(0.2, 1)),
          way = around(dir, r() * 6.28)
            .add(out(at))
            .normalize(),
          size = 0.092 * grow * r.of(0.82, 1.16);
        at.addScaledVector(way, size * 0.3);
        if (taken.some((p) => p.distanceTo(at) < size * 0.62)) continue;
        taken.push(at);
        got++;
        const puff = way
          .clone()
          .add(new T.Vector3(0, 1.1, 0))
          .normalize();
        /* 四朵里一朵看得见花心，别的是省着画的小朵，垫在底下把枝子裹住 */
        if (got % 4 === 0 && detail < 2)
          flower(crown, { at, dir: way, size, petals, heart: "#f2c76a", seed: i * 90 + k, sway: 0, puff });
        else
          floret(crown, {
            at,
            dir: way,
            puff,
            size: size * 0.94,
            lit: 0.6 + 0.26 * way.y + r.of(-0.12, 0.12),
            hub: at.clone().addScaledVector(way, -0.2),
            ink: soft,
            seed: i * 900 + k,
            sway: 0.4,
            plain: detail > 0,
            notch: 0.62,
          });
      }
      /* 枝梢一撮嫩叶 */
      for (const [k, t] of twigs.entries()) {
        const { at, dir } = along(t.path, 0.97),
          many = detail === 2 ? 2 : 3;
        for (let j = 0; j < many; j++) {
          const way = around(dir, (j / many) * 6.28 + k)
            .multiplyScalar(0.62)
            .add(dir)
            .normalize();
          crown.add({
            form: { ...LANCE, grain: 4 },
            at,
            along: way,
            face: new T.Vector3(0, 1, 0),
            length: 0.17 * r.of(0.8, 1.2) * num(v, "leaf"),
            lit: 0.72 + r.of(-0.12, 0.12),
            puff: way,
            sway: 0.8,
          });
        }
      }
      crown.bake();
      return;
    }
    const { mids } = growClouds(
        l,
        crown,
        {
          stems: form,
          shape: "round",
          high: num(v, "trunk"),
          thick: 0.112 * num(v, "thick"),
          wide: num(v, "wide"),
          clouds: count(v, "clouds"),
          size: num(v, "cloud"),
          squash: 0.8,
          rise: 0.86,
          form: LANCE,
          leaf: 0.325 * num(v, "leaf") * (0.55 + num(v, "cloud") * 1.1),
          shell: 46,
          lit: 0.08,
          colours: woodInk(v),
          seed: i,
        },
        detail,
      ),
      fruits = count(v, "fruits");
    /* 桃子挂在每团的外侧、偏下，一小半藏在叶子里 */
    for (let k = 0; k < fruits; k++) {
      const m = mids[(k * 2 + 1) % mids.length],
        far = Math.atan2(m.at.z, m.at.x),
        a = (k * 5) % mids.length === 0 ? r() * 6.28 : far + r.of(-1.2, 1.2),
        y = r.of(-0.42, 0.3),
        q = Math.sqrt(1 - y * y),
        out = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
        R = 0.078 * num(v, "fruit") * r.of(0.9, 1.1);
      fruit(crown, "peach", {
        at: m.at.clone().addScaledVector(out, crown.reach(m.at, out, R * 0.5) + R * r.of(0, 0.35)),
        R,
        red: str(v, "red"),
        seed: i * 90 + k,
        sway: 1,
        leaf: leafInk(v),
      });
    }
    crown.bake();
  },
  litter(c, v, i) {
    const r = dice(i * 3 + 8);
    if (v.season === "bloom") {
      fallen(c, {
        petals: true,
        form: PETAL,
        ink: petalInk(str(v, "petal"), "#c9546e"),
        n: 24,
        from: foot(v) + 0.02,
        to: foot(v) + 0.3,
        size: 0.052,
        seed: i + 3,
      });
      return;
    }
    if (count(v, "fruits"))
      fruit(c, "peach", {
        at: flat(1.63 + r.of(-1.2, 1.2), foot(v) + 0.09, 0.062),
        R: 0.07 * num(v, "fruit"),
        red: str(v, "red"),
        seed: i,
        sway: 0,
        leaf: leafInk(v),
      });
  },
  yard(l, c, v, i) {
    if (!v.basket || v.season === "bloom") return;
    basket(l, c, {
      at: beside(v, i),
      R: 0.13,
      seed: i + 2,
      fill: (at, R, seed) =>
        fruit(c, "peach", {
          at,
          R: R * 1.05,
          red: str(v, "red"),
          seed,
          sway: 0,
          leaf: leafInk(v),
          plain: true,
        }),
    });
  },
});
const beside = (v: Parameters<typeof num>[0], i: number) =>
  flat((i % 2 ? 2.5 : 0.7) + (i % 3) * 0.2, foot(v) + 0.2);

export default peachTree;
