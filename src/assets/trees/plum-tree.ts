import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE } from "./parts/bark";
import { along, leaderOf, skeleton } from "./parts/bough";
import { bud, fallen, flower, PETAL, petalInk } from "./parts/blossom";
import { around, Crown, type LeafForm } from "./parts/crown";
import { choose, count, slider, stage, swatch, tree, woodInk } from "./parts/stand";
import { trunk } from "./parts/trunk";

/** 梅花的瓣：圆圆的，几乎和长一样宽，往里兜 */
const ROUND: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.955)) ** 0.42 * (0.72 + 0.28 * t),
  half: 0.5,
  rise: 0.16,
  curl: 0.05,
  cup: 0.26,
  ragged: 0.02,
  fade: 0.46,
  grain: 3,
  round: true,
};
/** 梅树：老干弯两道弯，枝条疏疏的，花直接开在枝上，梢头是花苞，没有叶子 */
export const plumTree = tree({
  id: "plum-tree",
  name: "梅树",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["bend", "弯两道"],
        ["lie", "斜卧着"],
        ["twin", "双干"],
      ],
      ["bend", "lie", "twin"],
      { zone: "trunk" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("tall", "多高", 0.8, 2.6, 1.55, { u: "米", roam: [1.2, 2] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.35] }),
    slider("curve", "树干多弯", 0, 2, 1, { u: "倍", roam: [0.4, 1.6] }),
    slider("boughs", "几根大枝", 2, 8, 5, { step: 1, u: "根", d: 0, roam: [4, 6] }),
    slider("open", "枝条张多开", 0.1, 1, 0.84, { roam: [0.6, 0.95] }),
    slider("twigs", "小枝多密", 0, 1.4, 0.7, { u: "倍", roam: [0.6, 0.85] }),
    slider("blooms", "几朵花", 0, 90, 30, { step: 1, u: "朵", d: 0, roam: [20, 46] }),
    slider("bloom", "花多大", 0.5, 1.8, 1, { u: "倍", roam: [0.9, 1.25] }),
    slider("buds", "几颗花苞", 0, 80, 26, { step: 1, u: "颗", d: 0, roam: [18, 44] }),
    swatch("petal", "花瓣", "#f0929f", ["#fdece6", "#d95f6e", "#f3d06c", "#f9c6cc", "#e87f98"]),
    { t: "col", key: "heart", name: "花心", at: "#f3cf7a" },
    swatch("bark", "树干", "#8d6f62", ["#7f6860", "#9b7c69"]),
  ],
  cast: [
    { form: "bend", extra: "none", tall: 1.55, curve: 1, blooms: 32 },
    { form: "lie", extra: "none", tall: 1.4, curve: 1.2, blooms: 36, thick: 1.15 },
    { form: "bend", extra: "hollow", tall: 1.42, curve: 0.7, blooms: 30, thick: 1.45, boughs: 6 },
    { form: "twin", extra: "none", tall: 1.8, curve: 1, blooms: 40, thick: 0.95, boughs: 6 },
    { form: "bend", extra: "stub", tall: 2.0, curve: 1.5, blooms: 14, buds: 56 },
    { form: "bend", extra: "moss", tall: 1.6, curve: 0.3, blooms: 44, buds: 20, open: 0.62 },
  ],
  staging: stage("east garden winter ruin village", 0.65, {
    as: ["tree", "far", "hero", "near"],
    k: 1.2,
    clime: "cool",
  }),
  foot: (v) => 0.115 * 1.95 * num(v, "thick"),
  leaves: 0.8,
  bare: 0.17,
  grow(l, v, i, detail) {
    const r = dice(i * 73 + 41),
      H = num(v, "tall"),
      thick = 0.115 * num(v, "thick"),
      far = detail === 2,
      a0 = r() * 6.28,
      w = 0.13 * num(v, "curve") * (H / 1.55),
      colours = woodInk(v),
      top = H * 0.56,
      /* 两道弯：先往一边倒，再折回来 */
      on = (k: number, y: number) => new T.Vector3(Math.cos(a0) * w * k, y, Math.sin(a0) * w * k),
      form = v.form as string,
      /* 斜卧：先往一边躺过去，再抬起头来。朝左右躺，正脸看得出来 */
      side = (i % 2 ? 0 : Math.PI) + (r.at(70) - 0.5) * 0.6,
      lie = (k: number, y: number) => new T.Vector3(Math.cos(side) * H * k, y, Math.sin(side) * H * k),
      path =
        form === "lie"
          ? [lie(0, -0.05), lie(0.07, H * 0.1), lie(0.23, H * 0.2), lie(0.4, H * 0.3), lie(0.46, H * 0.46)]
          : [on(0, -0.05), on(-0.75, H * 0.13), on(-0.6, H * 0.27), on(0.75, H * 0.42), on(0.55, top)],
      first = l.solid.idx.length;
    const reach = H - top,
      leader = leaderOf(path, {
        thick,
        head: thick * 0.5,
        tip: thick * 0.18,
        long: reach * 1.02,
        turn: a0 + 3.6,
        tilt: 0.75,
        bend: 1.35,
        seed: i * 31 + 343,
      });
    trunk(
      l.solid,
      { path: leader.path, thick, fat: leader.fat, toes: 4, turn: r() * 6, colours, shade: 1e6, seed: i + 1 },
      detail,
    );
    dress(l, new Bark(l.solid, path, colours, first, detail), str(v, "extra"), {
      high: H * 0.5,
      side: FACE + (i - 2.5) * 0.2,
      seed: i + 1,
    });
    /* 双干：旁边再斜着起一根，自己也分枝 */
    const more =
      form === "twin"
        ? (() => {
            const t = thick * 0.7,
              path = [lie(-0.02, -0.05), lie(-0.12, H * 0.12), lie(-0.25, H * 0.27), lie(-0.27, H * 0.42)],
              leader = leaderOf(path, {
                thick: t,
                head: t * 0.55,
                tip: t * 0.2,
                long: reach * 0.8,
                turn: side + 2.4,
                tilt: 0.5,
                bend: 1.2,
                seed: i * 31 + 77,
              });
            trunk(
              l.solid,
              {
                path: leader.path,
                thick: t,
                fat: leader.fat,
                slim: true,
                toes: 4,
                turn: 1,
                colours,
                shade: 1e6,
                seed: i + 8,
              },
              detail,
            );
            return skeleton(l.solid, {
              trunk: leader.path,
              stem: leader.fat,
              head: leader.head,
              thick: t * 0.55,
              leader: reach * 0.8,
              boughs: 2,
              from: [0.6, 0.93],
              long: H * 0.34,
              open: num(v, "open"),
              rise: 0.62,
              bend: 1.2,
              twigs: num(v, "twigs") * 0.8,
              colours,
              seed: i + 51,
              detail,
              turn: side + 2.6,
            });
          })()
        : [];
    const twigs = skeleton(l.solid, {
        trunk: leader.path,
        stem: leader.fat,
        head: leader.head,
        thick: thick * 0.5,
        leader: reach * 1.02,
        boughs: count(v, "boughs") - (form === "twin" ? 2 : 0),
        from: form === "lie" ? [0.6, 0.95] : [0.42, 0.93],
        long: H * 0.46,
        open: num(v, "open"),
        rise: 0.62,
        bend: 1.25,
        twigs: num(v, "twigs"),
        colours,
        seed: i + 11,
        detail,
        turn: a0 + 1,
      }).concat(more),
      crown = new Crown(l.leafy, detail, petalInk(str(v, "petal"), str(v, "heart")), 0),
      petals = petalInk(str(v, "petal"), str(v, "heart")),
      size = 0.086 * num(v, "bloom"),
      n = Math.round(count(v, "blooms") * (far ? 0.75 : 1)),
      /* 花贴着枝开：一朵朵往朝外、朝上的那一侧长 */
      seat = (k: number, t: number, lift: number) => {
        const { at, dir } = along(twigs[k % twigs.length].path, t),
          away = new T.Vector3(at.x, (at.y - H * 0.5) * 0.7, at.z).normalize(),
          out = around(dir, r() * 6.28)
            .addScaledVector(away, 0.85)
            .add(new T.Vector3(0, 0.25, 0))
            .normalize();
        return { at: at.addScaledVector(out, lift), dir: out };
      };
    /* 一朵一朵分开开，不叠在一起：挤着的换个地方 */
    const taken: T.Vector3[] = [];
    for (let k = 0; k < n; k++) {
      let spot = seat(k * 5 + (i % 3), r.of(0.35, 0.98), size * 0.24);
      for (let t = 0; t < 14 && taken.some((p) => p.distanceTo(spot.at) < size * 2.1); t++)
        spot = seat(k * 5 + t * 3 + 1, r.of(0.35, 0.98), size * 0.24);
      if (taken.some((p) => p.distanceTo(spot.at) < size * 1.5)) continue;
      const { at, dir } = spot;
      taken.push(at);
      flower(crown, {
        at,
        dir,
        size: size * r.of(0.86, 1.14) * (far ? 1.1 : 1),
        petals,
        heart: str(v, "heart"),
        seed: i * 90 + k,
        form: ROUND,
        sway: 0,
        puff: dir
          .clone()
          .add(new T.Vector3(0, 0.5, 0))
          .normalize(),
      });
    }
    /* 花苞：梢头一颗，枝上零星几颗 */
    const buds = Math.round(count(v, "buds") * (far ? 0.5 : 1));
    for (let k = 0; k < buds; k++) {
      const tip = k < twigs.length,
        { at, dir } = tip ? along(twigs[k].path, 0.99) : seat(k * 3 + 1, r.of(0.4, 0.95), 0.004);
      bud(crown, {
        at,
        dir: dir
          .clone()
          .add(new T.Vector3(0, 0.2, 0))
          .normalize(),
        size: size * r.of(0.27, 0.4),
        petals,
        calyx: "#a8606a",
        seed: k,
      });
    }
    crown.bake();
  },
  litter(c, v, i) {
    if (!count(v, "blooms")) return;
    const foot = 0.115 * 1.95 * num(v, "thick");
    fallen(c, {
      petals: true,
      form: PETAL,
      ink: petalInk(str(v, "petal"), str(v, "heart")),
      n: 12,
      from: foot + 0.02,
      to: foot + 0.22,
      size: 0.05,
      seed: i + 5,
    });
  },
});

export default plumTree;
