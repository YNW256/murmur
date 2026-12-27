import * as T from "three";
import { dice, TURNS } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { num, str } from "../../engine/things/types";
import { fallen, floret, flower, PETAL, petalInk } from "./parts/blossom";
import { Crown, scatter, type LeafForm } from "./parts/crown";
import { dress, extraKnob, FACE, flat } from "./parts/bark";
import { cloudKnobs, cloudStems, reshape, type Cloud } from "./parts/clouds";
import { choose, count, slider, stage, swatch, tree, woodInk } from "./parts/stand";
import { branch } from "./parts/trunk";

/** 花云压扁多少 */
const SQUASH = 0.84;
/** 花里夹着的小嫩叶 */
const SPROUT: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.26,
  rise: -0.16,
  curl: 0.12,
  cup: 0.14,
  ragged: 0,
  fade: 0.4,
  grain: 4,
};
const YOUNG: LeafInk = { light: "#cfd98a", main: "#a9c06c", deep: "#7f9c62" };
/** 樱树：几团花云叠在一起，每团都是一朵朵小花挤出来的，叶子几乎看不见，脚下一圈落花 */
export const cherryTree = tree({
  id: "cherry-tree",
  name: "樱树",
  knobs: [
    ...cloudKnobs(),
    choose(
      "stage",
      "开到几成",
      [
        ["full", "盛开"],
        ["bud", "含苞"],
        ["fall", "半落"],
      ],
      ["full", "bud", "fall"],
      { zone: "flower" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "nest", "shelf", "moss", "roots"]),
    slider("trunk", "树干多高", 0.3, 1.2, 0.6, { u: "米", roam: [0.45, 0.95] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.4] }),
    slider("wide", "树冠多宽", 0.4, 1.3, 0.8, { step: 0.02, u: "米", roam: [0.62, 1.04] }),
    slider("clouds", "几团花", 2, 12, 8, { step: 1, u: "团", d: 0, roam: [4, 9] }),
    slider("cloud", "每团多大", 0.2, 0.7, 0.36, { step: 0.02, u: "米", roam: [0.3, 0.46] }),
    slider("petal", "小花多大", 0.6, 1.6, 1, { u: "倍", roam: [0.9, 1.25] }),
    slider("blooms", "看得清的花", 0, 60, 14, { step: 1, u: "朵", d: 0 }),
    slider("depth", "里外深浅", 0, 1.2, 0.5),
    swatch("light", "外层花瓣", "#fff0e9", ["#fffaf7", "#fcd0d4", "#fdecf3", "#ffeef0"], "leaf"),
    swatch("main", "花瓣", "#fbc9cb", ["#fdeaea", "#f29dac", "#f0c6dc", "#f8b7c2"], "leaf"),
    swatch("deep", "里层", "#ee93a0", ["#f3b9bd", "#da6e86", "#d296ba", "#e27f94"], "leaf"),
    { t: "col", key: "heart", name: "花心", at: "#eeb964" },
    swatch("bark", "树干", "#97796a", ["#8c7468", "#a5836d"]),
  ],
  cast: [
    {
      form: "one",
      shape: "round",
      stage: "full",
      extra: "none",
      trunk: 0.6,
      wide: 0.8,
      clouds: 8,
      cloud: 0.36,
    },
    {
      form: "lean",
      shape: "side",
      stage: "full",
      extra: "none",
      trunk: 0.8,
      wide: 0.86,
      clouds: 7,
      cloud: 0.36,
    },
    {
      form: "twin",
      shape: "flat",
      stage: "fall",
      extra: "none",
      trunk: 0.84,
      wide: 1.06,
      clouds: 8,
      cloud: 0.36,
    },
    {
      form: "one",
      shape: "tall",
      stage: "full",
      extra: "moss",
      trunk: 0.7,
      wide: 0.66,
      clouds: 6,
      cloud: 0.4,
    },
    {
      form: "one",
      shape: "round",
      stage: "bud",
      extra: "nest",
      trunk: 0.94,
      wide: 0.72,
      clouds: 7,
      cloud: 0.32,
    },
    {
      form: "one",
      shape: "flat",
      stage: "full",
      extra: "hollow",
      trunk: 0.74,
      wide: 1.0,
      clouds: 9,
      thick: 1.5,
    },
  ],
  staging: stage("village garden east festival town", 0.8, {
    as: ["tree", "far", "hero"],
    k: 1.25,
    clime: "cool",
  }),
  foot: (v) => 0.112 * 1.95 * num(v, "thick"),
  leaves: 0.7,
  bare: 0.18,
  grow(l, v, i, detail) {
    const r = dice(i * 61 + 17),
      H = num(v, "trunk"),
      wide = num(v, "wide"),
      n = count(v, "clouds"),
      R = num(v, "cloud"),
      thick = 0.112 * num(v, "thick"),
      far = detail === 2,
      colours = woodInk(v),
      form = str(v, "form"),
      shape = str(v, "shape"),
      stage = str(v, "stage"),
      /* 歪的、偏的，都往左右歪，正脸看得出来 */
      side = (i % 2 ? 0 : Math.PI) + (r.at(80) - 0.5) * 0.7,
      a0 = r() * 6.28,
      lean =
        form === "lean" ? flat(side, 0.34 * H) : new T.Vector3(Math.cos(a0) * 0.05, 0, Math.sin(a0) * 0.05),
      shade = H * 1.6,
      ink: LeafInk = { deep: str(v, "deep"), main: str(v, "main"), light: str(v, "light") },
      crown = new Crown(l.leafy, detail, ink, num(v, "depth"));
    /* 秋天这里长的是叶子，跟着别的树一起变色 */
    crown.fate = TURNS;
    const { bark, from } = cloudStems(
      l,
      {
        form,
        lean,
        side,
        high: H,
        top: H + R * 1.7,
        wide,
        thick,
        taper: 0.45,
        toes: 4 + (i % 2),
        turn: r() * 6,
        colours,
        shade,
        seed: i,
      },
      detail,
    );
    /* 正中一团最高最大；其余分两圈，下面一圈伸得远，上面一圈收进来填住缝 */
    const low = Math.ceil((n - 1) * 0.62),
      clouds = Array.from({ length: n }, (_, k): Cloud => {
        const r = dice(i * 61 + k * 7 + 170),
          under = k > 0 && k <= low,
          many = under ? low : n - 1 - low,
          a = a0 + (((under ? k : k + 0.5) + r.of(-0.16, 0.16)) / Math.max(1, many)) * 6.2832,
          out = k ? (wide - R * 0.78) * (under ? r.of(0.92, 1.08) : r.of(0.46, 0.6)) : 0,
          at = new T.Vector3(
            lean.x + Math.cos(a) * out,
            H + R * (k ? (under ? r.of(0.7, 1.02) : r.of(1.42, 1.75)) : 2.0),
            lean.z + Math.sin(a) * out,
          ),
          own = { at, R: R * (k ? (under ? r.of(0.86, 1.06) : r.of(0.8, 0.98)) : 1.12) };
        return reshape(own, shape, {
          k,
          n,
          under,
          head: lean,
          low: H,
          unit: R,
          wide,
          side,
          turn: a0,
          luck: r(),
        });
      }),
      inside = (p: T.Vector3, me: Cloud) =>
        clouds.some(
          (o) =>
            o !== me &&
            Math.hypot((p.x - o.at.x) / o.R, (p.y - o.at.y) / (o.R * SQUASH), (p.z - o.at.z) / o.R) < 0.93,
        );
    if (form !== "twin")
      dress(l, bark, str(v, "extra"), { high: H, side: FACE + (i - 2.5) * 0.2, seed: i + 1, shade });
    /* 花的总数有上限：团多了、大了，每朵就大一点，不会越铺越多 */
    const area = clouds.reduce((s, o) => s + o.R * o.R, 0),
      grow = Math.max(1, Math.sqrt(area / 1.08)),
      /* 花苞小、颜色深；落了一半的，露出嫩叶来 */
      young = stage === "fall" ? 0.3 : stage === "bud" ? 0.12 : 0,
      tight = stage === "bud" ? 0.8 : 1;
    /* 每团顶上撑一把伞：叠在下面的团照样会暗一层 */
    const lids = clouds.map((o) =>
      crown.lid(o.at.clone().add(new T.Vector3(0, o.R * SQUASH * 0.35, 0)), new T.Vector3(0, 1, 0), o.R),
    );
    clouds.forEach((o, k) => {
      const r = dice(i * 67 + k * 11 + 400),
        base =
          k && (!far || shape !== "round" || form !== "one")
            ? from(H * (k <= low ? r.of(0.6, 0.78) : r.of(0.84, 0.98)), o.at)
            : undefined;
      if (base)
        branch(
          l.solid,
          {
            from: base.at,
            to: o.at.clone().add(new T.Vector3(0, -o.R * 0.2, 0)),
            thick: thick * (k <= low ? r.of(0.44, 0.54) : 0.36),
            stem: base.stem ?? thick * 0.88,
            sag: 0.06,
            colours,
            shade,
            seed: i * 7 + k,
          },
          detail,
        );
      crown.pith(o.at, o.R * 0.86, o.R * SQUASH * 0.86, i * 60 + k, -0.72);
      /* 一朵朵小花匀匀地铺满，个个朝外，歪一点；离得近的互相压着，轮廓就是毛茸茸的 */
      const size = 0.079 * num(v, "petal") * grow * (o.R / 0.36) ** 0.5 * [1, 1.3, 1.75][detail],
        many = Math.round(
          (2 * Math.PI * o.R * o.R * 1.62 * SQUASH) / (size * size * [2.5, 2.2, 2.1][detail]),
        ),
        turn = r() * 6.28;
      for (let j = 0; j < many; j++) {
        const y = 1 - ((j + 0.5) / many) * 1.72,
          q = Math.sqrt(Math.max(0, 1 - y * y)),
          a = turn + j * 2.399963,
          dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
          own = dice(i * 9000 + k * 700 + j),
          /* 球面上还有几个小鼓包，云才不是一颗光溜溜的球 */
          bump = 1 + 0.055 * Math.sin(a * 3 + y * 4 + turn) + own.of(-0.04, 0.06),
          at = new T.Vector3(
            o.at.x + dir.x * o.R * bump,
            o.at.y + dir.y * o.R * SQUASH * bump,
            o.at.z + dir.z * o.R * bump,
          );
        if (inside(at, o)) continue;
        if (young && own.at(20) < young) {
          const out = new T.Vector3(dir.x, 0, dir.z).normalize(),
            along = out
              .clone()
              .applyAxisAngle(new T.Vector3(0, 1, 0), own.of(-0.8, 0.8))
              .add(new T.Vector3(0, own.of(-0.5, 0.5), 0))
              .addScaledVector(dir, 0.5)
              .normalize();
          crown.add({
            form: SPROUT,
            at: at.addScaledVector(dir, -size * 0.2),
            along,
            face: dir.clone().addScaledVector(along, -dir.dot(along)).normalize(),
            length: size * 2.1 * own.of(0.85, 1.15),
            lit: 0.5 + 0.3 * dir.y + own.of(-0.12, 0.12),
            puff: new T.Vector3(dir.x, dir.y + 0.42, dir.z).normalize(),
            hub: o.at,
            fate: 0,
            ink: YOUNG,
          });
          continue;
        }
        floret(crown, {
          at,
          dir: dir
            .clone()
            .add(new T.Vector3(own.of(-0.5, 0.5), own.of(-0.2, 0.55), own.of(-0.5, 0.5)))
            .normalize(),
          puff: new T.Vector3(dir.x, dir.y + 0.42, dir.z).normalize(),
          size: size * own.of(0.84, 1.18) * tight,
          lit:
            (tight < 1 ? 0.36 : 0.6) +
            0.34 * dir.y +
            (o.at.y - H - R) * 0.12 +
            own.of(-0.12, 0.12) -
            crown.depth * crown.shut(at, lids[k]),
          hub: o.at,
          seed: i * 9000 + k * 700 + j,
          plain: y < 0,
        });
      }
    });
    /* 再开几朵大的，看得见花心 */
    const petals = petalInk(str(v, "main"), str(v, "heart")),
      total = Math.round(count(v, "blooms") * (far ? 0.4 : 1));
    scatter(total, 0.9, -0.35, i * 29 + 3).forEach((dir, k) => {
      const o = clouds[(k * 3) % n],
        at = new T.Vector3(
          o.at.x + dir.x * o.R * 1.07,
          o.at.y + dir.y * o.R * SQUASH * 1.07,
          o.at.z + dir.z * o.R * 1.07,
        );
      if (inside(at, o)) return;
      flower(crown, {
        at,
        dir: dir
          .clone()
          .add(new T.Vector3(r.of(-0.3, 0.3), r.of(0, 0.35), r.of(-0.3, 0.3)))
          .normalize(),
        size: 0.088 * num(v, "petal") * r.of(0.88, 1.12),
        petals: { ...petals, light: str(v, "light") },
        heart: str(v, "heart"),
        seed: i * 100 + k,
      });
    });
    crown.bake();
  },
  litter(c, v, i) {
    const foot = 0.112 * 1.95 * num(v, "thick"),
      stage = str(v, "stage");
    if (stage === "bud") return;
    fallen(c, {
      petals: true,
      form: PETAL,
      ink: petalInk(str(v, "main"), str(v, "heart")),
      n: stage === "fall" ? 54 : 22,
      from: foot + 0.02,
      to: foot + (stage === "fall" ? 0.4 : 0.24),
      size: 0.05,
      seed: i + 3,
    });
  },
});

export default cherryTree;
