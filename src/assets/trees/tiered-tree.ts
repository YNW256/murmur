import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str, when } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE } from "./parts/bark";
import { flower, petalInk } from "./parts/blossom";
import { Crown, dome, type LeafForm } from "./parts/crown";
import { choose, colourKnobs, count, leafInk, slider, stage, swatch, tree, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";
import { LEAF_GREEN, ROUND_LEAF } from "./round-tree";

/** 开花的那一副，叶子一定是绿的 */
const LEAFY = { light: "#a9d08a", main: "#7db07a", deep: "#4f8a70" };
/** 分层树：几层平平的叶伞，上面窄、下面宽，层和层之间空开，露着枝杈 */
export const tieredTree = tree({
  id: "tiered-tree",
  name: "分层树",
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
    extraKnob(["none"], ["none", "hollow", "stub", "ivy", "nest", "shelf", "moss"]),
    slider("tall", "多高", 1.1, 2.8, 1.86, { u: "米", roam: [1.45, 2.5] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.8, 1.45] }),
    slider("layers", "几层", 2, 5, 3, { step: 1, u: "层", d: 0, roam: [2, 4] }),
    slider("pad", "叶伞多大", 0.25, 0.8, 0.46, { step: 0.02, u: "米", roam: [0.38, 0.6] }),
    slider("spread", "底层伸多远", 0.1, 0.9, 0.5, { step: 0.02, u: "米", roam: [0.32, 0.72] }),
    slider("squash", "叶伞多厚", 0.12, 0.7, 0.26, { step: 0.02, roam: [0.2, 0.4] }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.95, 1.2] }),
    slider("blooms", "开几朵花", 0, 40, 0, { step: 1, u: "朵", d: 0, roam: [0, 0] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.6),
    when("blooms", 0, swatch("petal", "花瓣", "#fff1e2", ["#fbd3d6", "#fff1e2"])),
    ...colourKnobs(
      LEAF_GREEN,
      undefined,
      [
        { light: "#a9d08a", main: "#7db07a", deep: "#4f8a70" },
        { light: "#d3dc7c", main: "#acc05c", deep: "#739a5e" },
        { light: "#bfd67c", main: "#94bb68", deep: "#629a68" },
        { light: "#f0c98a", main: "#dda05c", deep: "#b8745a" },
        { light: "#9ccaa0", main: "#6faa88", deep: "#4a837a" },
      ],
      ["#97806a", "#b08d62"],
    ),
  ],
  cast: [
    { form: "one", layers: 3, extra: "none", tall: 1.86, pad: 0.46, spread: 0.5, blooms: 0 },
    { form: "lean", layers: 3, extra: "none", tall: 1.8, pad: 0.5, spread: 0.46, blooms: 0, thick: 1.2 },
    { form: "one", layers: 4, extra: "none", tall: 2.5, pad: 0.4, spread: 0.6, blooms: 0 },
    { form: "twin", layers: 3, extra: "none", tall: 2.0, pad: 0.44, spread: 0.62, blooms: 0 },
    { form: "one", layers: 2, extra: "moss", tall: 1.5, pad: 0.62, spread: 0.44, blooms: 0, thick: 1.45 },
    {
      form: "one",
      layers: 3,
      extra: "none",
      tall: 1.7,
      pad: 0.48,
      spread: 0.6,
      blooms: 17,
      squash: 0.3,
      ...LEAFY,
    },
  ],
  turns: true,
  staging: stage("garden east village valley wild", 0.7),
  foot: (v) => 0.1 * 1.95 * num(v, "thick"),
  top: 0.7,
  grow(l, v, i, detail) {
    const r = dice(i * 71 + 9),
      tall = num(v, "tall"),
      n = count(v, "layers"),
      R = num(v, "pad"),
      thick = 0.1 * num(v, "thick"),
      squash = num(v, "squash"),
      colours = woodInk(v),
      a0 = r() * 6.28,
      sway = r.of(0.025, 0.055),
      form2 = str(v, "form"),
      /* 歪脖子、双干都往左右分，正脸看得出来 */
      tilt = (i % 2 ? 0 : Math.PI) + (r.at(60) - 0.5) * 0.6,
      T0 = new T.Vector3(Math.cos(tilt), 0, Math.sin(tilt)),
      axis = (y: number) => {
        const k = sway * Math.sin((y / tall) * 4.2),
          p = new T.Vector3(Math.cos(a0) * k, y, Math.sin(a0) * k),
          t = Math.max(0, y / tall);
        if (form2 === "lean")
          p.addScaledVector(T0, tall * 0.2 * (Math.sin(t * 5.2 - 0.9) * 0.55 + t * 0.5 + 0.42 * (1 - t)));
        if (form2 === "twin") p.addScaledVector(T0, tall * 0.13 * Math.min(1, t * 1.6) ** 0.8);
        return p;
      },
      /** 双干的第二根：矮一截，往另一边去 */
      other = (y: number) =>
        axis(y)
          .addScaledVector(T0, -tall * 0.36 * Math.min(1, (Math.max(0, y) / tall) * 1.7) ** 0.75)
          .setY(y),
      leaf = 0.232 * num(v, "leaf") * (0.55 + R),
      crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth")),
      /* 叶尖多垂一点，平着看过去才看得见叶面 */
      form: LeafForm = { ...ROUND_LEAF, half: 0.43, rise: -0.3, curl: 0.16 },
      base = form2 === "lean" ? axis(0) : new T.Vector3(),
      path = [
        new T.Vector3(0, -0.05, 0),
        axis(tall * 0.22).sub(base),
        axis(tall * 0.5).sub(base),
        axis(tall * 0.74).sub(base),
        axis(tall * 0.98).sub(base),
      ],
      first = l.solid.idx.length;
    trunk(
      l.solid,
      {
        path,
        thick,
        slim: form2 === "twin",
        taper: 0.24,
        toes: 4 + (i % 2),
        turn: r() * 6,
        colours,
        shade: tall * 2,
        seed: i + 1,
      },
      detail,
    );
    dress(l, new Bark(l.solid, path, colours, first, detail), str(v, "extra"), {
      high: tall * (1 - 0.52) - 0.12,
      side: FACE + (i - 2.5) * 0.2,
      seed: i + 1,
      shade: 1e6,
    });
    if (form2 === "twin")
      trunk(
        l.solid,
        {
          path: [
            T0.clone()
              .multiplyScalar(-thick * 0.5)
              .setY(-0.05),
            other(tall * 0.16),
            other(tall * 0.34),
            other(tall * 0.62),
          ],
          thick: thick * 0.78,
          slim: true,
          taper: 0.3,
          toes: 4,
          turn: r.at(61) * 6,
          colours,
          shade: tall * 2,
          seed: i + 9,
        },
        detail,
      );
    const puffs: { at: T.Vector3; size: number }[] = [];
    /** 一把叶伞，和撑着它的枝杈 */
    const pad = (at: T.Vector3, size: number, from: T.Vector3 | undefined, lit: number, seed: number) => {
      const shade = at.y * 1.08;
      puffs.push({ at, size });
      if (from)
        branch(
          l.solid,
          { from, to: at, thick: thick * 0.52, stem: thick * 0.72, sag: 0.05, colours, shade, seed },
          detail,
        );
      if (detail < 2)
        for (let b = 0; b < 2; b++) {
          const a = seed * 2.1 + b * 2.7,
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a));
          branch(
            l.solid,
            {
              from: from ? from.clone().lerp(at, 0.62) : axis(at.y - 0.24).sub(base),
              to: at.clone().addScaledVector(out, size * 0.6),
              thick: thick * 0.3,
              stem: thick * 0.4,
              twig: true,
              colours,
              shade,
              seed: seed + b,
            },
            detail,
          );
        }
      dome(crown, {
        at,
        R: size,
        squash,
        form,
        leaf,
        /* 四层以上，一把伞少几片，总数才不会一路涨上去 */
        shell: 18.5 * (size / 0.42) ** 1.4 * (n > 3 ? 0.9 : 1),
        lift: 0.45,
        stars: 3,
        low: 0.02,
        seed,
        hem: 6,
        hang: 0.5,
        under: 3,
        /* 伞是扁的，垫大了会从侧面露出一块光板 */
        pith: 0.58,
        lit,
      });
    };
    for (let k = 0; k < n; k++) {
      /* down：0 最上面，1 最下面。一层里的几把伞差不多齐平，层和层之间才空得出来 */
      const down = k / (n - 1),
        y = tall * (1 - 0.52 * down),
        lit = 0.12 - 0.1 * down;
      if (!k) {
        pad(axis(y).sub(base), R * r.of(0.98, 1.08), undefined, lit, i * 50);
        continue;
      }
      const a = a0 + 0.5 + k * 1.15 + r() * 0.4,
        far = num(v, "spread") * (0.55 + 0.45 * down);
      for (const s of [0, 1]) {
        const b = a + s * Math.PI + (r() - 0.5) * 0.5,
          out = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
          size = R * (s ? r.of(0.72, 0.84) : r.of(0.96, 1.06)),
          at = axis(y + r.of(-0.02, 0.03) - s * 0.05)
            .sub(base)
            .addScaledVector(out, far * (s ? 0.86 : 1)),
          /* 双干：第二根托着它那一边的几把 */
          stem = form2 === "twin" && at.dot(T0) < 0 ? other : (h: number) => axis(h).sub(base);
        pad(at, size, stem(y - tall * 0.15 - s * 0.05), lit, i * 50 + k * 10 + s);
      }
    }
    /* 花平平地开在叶伞上面，一朵朵仰着 */
    const blooms = count(v, "blooms"),
      petals = petalInk(str(v, "petal"), "#f3cf5e");
    for (let k = 0; k < blooms; k++) {
      const { at, size } = puffs[(k * 2) % puffs.length],
        a = k * 2.399963 + i,
        q = size * 0.86 * Math.sqrt(((k * 0.618) % 1) * 0.9 + 0.1),
        up = new T.Vector3(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize();
      flower(crown, {
        at: at
          .clone()
          .add(
            new T.Vector3(
              Math.cos(a) * q,
              size * squash * Math.sqrt(Math.max(0.1, 1 - (q / size) ** 2)) + 0.055,
              Math.sin(a) * q,
            ),
          ),
        dir: up,
        size: 0.092 * r.of(0.88, 1.12),
        petals,
        heart: "#e9c65c",
        seed: i * 70 + k,
      });
    }
    crown.bake();
  },
});

export default tieredTree;
