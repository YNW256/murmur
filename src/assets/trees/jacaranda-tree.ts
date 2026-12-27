import * as T from "three";
import { dice, TURNS } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { dress, extraKnob, FACE, flat } from "./parts/bark";
import { fallen, floret, PETAL, petalInk } from "./parts/blossom";
import { cloudKnobs, cloudStems, reshape, type Cloud } from "./parts/clouds";
import { Crown, type LeafForm } from "./parts/crown";
import { count, sheds, slider, stage, swatch, tree, treeHabit, woodInk } from "./parts/stand";
import { branch } from "./parts/trunk";

const SPROUT: LeafForm = {
  outline: OUTLINES.lance,
  half: 0.17,
  rise: -0.3,
  curl: 0.14,
  cup: 0.14,
  ragged: 0,
  fade: 0.4,
  grain: 4,
};
const GREEN: LeafInk = { light: "#bcd683", main: "#8fba6c", deep: "#5f9566" };
/** 蓝花楹：一穗一穗的蓝紫色小花立在枝头，撑成一把疏疏的大伞，地上也铺一圈紫 */
export const jacarandaTree = tree({
  id: "jacaranda-tree",
  name: "蓝花楹",
  knobs: [
    ...cloudKnobs(),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "moss"]),
    slider("trunk", "树干多高", 0.4, 1.4, 0.86, { u: "米", roam: [0.68, 1.1] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.3] }),
    slider("wide", "树冠多宽", 0.5, 1.5, 1, { step: 0.02, u: "米", roam: [0.84, 1.16] }),
    slider("clouds", "几团花", 2, 10, 7, { step: 1, u: "团", d: 0, roam: [5, 8] }),
    slider("cloud", "每团多大", 0.2, 0.6, 0.36, { step: 0.02, u: "米", roam: [0.32, 0.42] }),
    slider("spikes", "一团几穗花", 4, 18, 11, { step: 1, u: "穗", d: 0, roam: [9, 12] }),
    slider("petal", "小花多大", 0.6, 1.6, 1, { u: "倍", roam: [0.95, 1.15] }),
    slider("sprout", "夹着几成嫩叶", 0, 1, 0.3, { roam: [0, 0.8] }),
    slider("depth", "里外深浅", 0, 1.2, 0.55),
    swatch("light", "外层花瓣", "#d9ccf4", ["#cfd3f6", "#ead0f0"], "leaf"),
    swatch("main", "花瓣", "#ab98dc", ["#94a0dc", "#c49adb"], "leaf"),
    swatch("deep", "里层", "#7a6ab8", ["#6676ba", "#9268b2"], "leaf"),
    swatch("bark", "树干", "#9a8272", ["#8a766a", "#a98e7a"]),
  ],
  cast: [
    { form: "one", shape: "flat", extra: "none", wide: 1.04 },
    { form: "lean", shape: "side", extra: "none", clouds: 7 },
    { form: "twin", shape: "flat", extra: "none", trunk: 1, wide: 1.14, clouds: 8 },
    { form: "one", shape: "round", extra: "none", trunk: 0.78, sprout: 0.7 },
    { form: "one", shape: "tall", extra: "none", trunk: 0.8, wide: 0.8, clouds: 6, cloud: 0.42 },
    { form: "one", shape: "flat", extra: "moss", trunk: 1.1, wide: 0.92, clouds: 6, thick: 1.25 },
  ],
  staging: stage("garden town coast festival village", 0.85, {
    as: ["tree", "hero", "far"],
    k: 1.2,
    most: 2,
  }),
  habit: treeHabit({ litter: [sheds("petal", 22, 0.08, ["light", "main", "main"], { every: 1.8 })] }),
  foot: (v) => 0.115 * 1.95 * num(v, "thick"),
  leaves: 0.7,
  bare: 0.18,
  grow(l, v, i, detail) {
    const r = dice(i * 113 + 29),
      H = num(v, "trunk"),
      R = num(v, "cloud"),
      wide = num(v, "wide"),
      n = count(v, "clouds"),
      thick = 0.115 * num(v, "thick"),
      form = str(v, "form"),
      far = detail === 2,
      side = (i % 2 ? 0 : Math.PI) + (r.at(80) - 0.5) * 0.7,
      a0 = r() * 6.28,
      lean = form === "lean" ? flat(side, 0.34 * H) : flat(a0, 0.05),
      shade = H * 1.9,
      colours = woodInk(v),
      ink: LeafInk = { deep: str(v, "deep"), main: str(v, "main"), light: str(v, "light") },
      crown = new Crown(l.leafy, detail, ink, num(v, "depth")),
      { bark, from } = cloudStems(
        l,
        {
          form,
          lean,
          side,
          high: H,
          top: H + R * 1.4,
          wide,
          thick,
          taper: 0.42,
          toes: 4 + (i % 2),
          turn: r() * 6,
          colours,
          shade,
          seed: i,
        },
        detail,
      );
    crown.fate = TURNS;
    if (form !== "twin")
      dress(l, bark, str(v, "extra"), { high: H, side: FACE + (i - 2.5) * 0.2, seed: i + 1, shade });
    const low = Math.ceil((n - 1) * 0.66),
      clouds = Array.from({ length: n }, (_, k): Cloud => {
        const r = dice(i * 113 + k * 7 + 170),
          under = k > 0 && k <= low,
          many = under ? low : n - 1 - low,
          a = a0 + (((under ? k : k + 0.5) + r.of(-0.14, 0.14)) / Math.max(1, many)) * 6.2832,
          out = k ? (wide - R * 0.7) * (under ? r.of(0.92, 1.06) : r.of(0.4, 0.52)) : 0;
        return reshape(
          {
            at: new T.Vector3(
              lean.x + Math.cos(a) * out,
              H + R * (k ? (under ? r.of(0.75, 1.1) : r.of(1.55, 1.8)) : 2.05),
              lean.z + Math.sin(a) * out,
            ),
            R: R * (k ? r.of(0.88, 1.04) : 1.1),
          },
          str(v, "shape"),
          { k, n, under, head: lean, low: H, unit: R, wide, side, turn: a0, luck: r() },
        );
      }),
      lids = clouds.map((o) =>
        crown.lid(o.at.clone().add(new T.Vector3(0, o.R * 0.3, 0)), new T.Vector3(0, 1, 0), o.R),
      ),
      sprout = num(v, "sprout"),
      /* 花穗总数有上限：团多、团大的时候，每团分到的就少一点 */
      weigh = (o: Cloud) => count(v, "spikes") * (o.R / 0.36) ** 1.4,
      share = Math.min(1, 58 / clouds.reduce((s, o) => s + weigh(o), 0));
    clouds.forEach((o, k) => {
      const r = dice(i * 113 + k * 11 + 400),
        base = k ? from(H * (k <= low ? r.of(0.6, 0.8) : r.of(0.86, 1)), o.at) : undefined;
      if (base)
        branch(
          l.solid,
          {
            from: base.at,
            to: o.at.clone().add(new T.Vector3(0, -o.R * 0.16, 0)),
            thick: thick * (k <= low ? r.of(0.42, 0.52) : 0.36),
            stem: base.stem ?? thick * 0.86,
            sag: 0.05,
            colours,
            shade,
            seed: i * 7 + k,
          },
          detail,
        );
      crown.pith(o.at.clone().setY(o.at.y + o.R * 0.12), o.R * 0.52, o.R * 0.34, i * 60 + k, -0.3, 0.6);
      /* 花穗：从团心往四面、往上伸，每穗是一个小尖塔，小花绕着往上收 */
      const spikes = Math.max(3, Math.round(weigh(o) * share * (far ? 0.8 : 1))),
        size = 0.074 * num(v, "petal") * [1, 1.24, 1.65][detail],
        turn = r() * 6.28;
      for (let j = 0; j < spikes; j++) {
        const y = 0.98 - ((j + 0.4) / spikes) * 1.32,
          q = Math.sqrt(Math.max(0, 1 - y * y)),
          a = turn + j * 2.399963,
          dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
          up = dir
            .clone()
            .add(new T.Vector3(0, 0.75, 0))
            .normalize(),
          root = o.at.clone().add(new T.Vector3(dir.x * o.R * 0.66, dir.y * o.R * 0.44, dir.z * o.R * 0.66)),
          x = new T.Vector3(0, 0, 1).cross(up).normalize(),
          z = new T.Vector3().crossVectors(up, x),
          long = o.R * r.of(0.62, 0.84),
          fat = o.R * 0.27,
          m = [7, 5, 4][detail];
        for (let f = 0; f < m; f++) {
          const t = f / (m - 1),
            b = f * 2.399963 + j,
            wide = fat * (1 - t) ** 0.8,
            side = x.clone().multiplyScalar(Math.cos(b)).addScaledVector(z, Math.sin(b)),
            at = root
              .clone()
              .addScaledVector(up, long * t)
              .addScaledVector(side, wide);
          floret(crown, {
            at,
            dir: side
              .clone()
              .multiplyScalar(1 - 0.6 * t)
              .addScaledVector(up, 0.35 + t)
              .normalize(),
            puff: new T.Vector3(dir.x, dir.y + 0.5, dir.z).normalize(),
            size: size * (1.08 - 0.42 * t) * r.of(0.9, 1.12),
            lit:
              0.42 +
              0.26 * dir.y +
              0.26 * t +
              (o.at.y - H - R) * 0.1 +
              r.of(-0.08, 0.08) -
              crown.depth * crown.shut(at, lids[k]),
            hub: root,
            seed: i * 9000 + k * 900 + j * 20 + f,
            /* 朝下、压在里头的省一点 */
            plain: dir.y < -0.05,
            notch: 0.62,
          });
        }
        if (r.at(j + 500) < sprout * 0.8 && !far)
          for (const s of [-1, 1]) {
            const along = new T.Vector3(-dir.z, 0.15, dir.x)
              .multiplyScalar(s * 0.6)
              .add(new T.Vector3(dir.x, 0.1, dir.z))
              .normalize();
            crown.add({
              form: SPROUT,
              at: root,
              along,
              face: new T.Vector3(0, 1, 0).addScaledVector(along, -along.y).normalize(),
              length: o.R * 0.72,
              lit: 0.5 + 0.2 * dir.y,
              puff: new T.Vector3(dir.x, dir.y + 0.5, dir.z).normalize(),
              hub: root,
              fate: 0,
              ink: GREEN,
            });
          }
      }
    });
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.115 * 1.95 * num(v, "thick");
    fallen(c, {
      petals: true,
      form: PETAL,
      ink: petalInk(str(v, "main"), "#c4b1ea"),
      n: 46,
      from: foot + 0.02,
      to: foot + 0.42,
      size: 0.05,
      seed: i + 3,
    });
  },
});

export default jacarandaTree;
