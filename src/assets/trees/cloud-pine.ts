import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str } from "../../engine/things/types";
import { Bark, dress, extraKnob, FACE, stub } from "./parts/bark";
import { along, draw } from "./parts/bough";
import { Crown } from "./parts/crown";
import { pad, PINE } from "./parts/pad";
import { choose, colourKnobs, count, leafInk, slider, stage, tree, woodInk } from "./parts/stand";
import { girth, trunk } from "./parts/trunk";

/** 造型松：盘了几道弯的老干，横枝托着几片扁扁的云 */
export const cloudPine = tree({
  id: "cloud-pine",
  name: "造型松",
  knobs: [
    choose(
      "form",
      "树干样子",
      [
        ["curl", "盘着弯"],
        ["hang", "探出去垂下来"],
      ],
      ["curl", "hang"],
      { zone: "trunk" },
    ),
    extraKnob(["none"], ["none", "hollow", "stub", "shelf", "moss"]),
    slider("tall", "多高", 0.6, 2.6, 1.5, { u: "米", roam: [1.1, 2.1] }),
    slider("thick", "树干多粗", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.4] }),
    slider("curve", "树干多弯", 0, 2, 1, { u: "倍", roam: [0.3, 1.5] }),
    slider("pads", "几层云片", 1, 9, 5, { step: 1, u: "层", d: 0, roam: [3, 6] }),
    slider("pad", "云片多大", 0.18, 0.65, 0.42, { step: 0.01, u: "米", roam: [0.34, 0.5] }),
    slider("plump", "云片多厚", 0.25, 0.9, 0.42, { step: 0.01, roam: [0.34, 0.6] }),
    slider("reach", "横枝伸多远", 0.1, 1, 0.5, { u: "米", roam: [0.36, 0.7] }),
    slider("leaf", "叶子多大", 0.6, 1.6, 1, { u: "倍", roam: [0.92, 1.2] }),
    ...colourKnobs(
      PINE,
      "#97765f",
      [
        { light: "#bcd3a4", main: "#84ae8a", deep: "#558577" },
        { light: "#c5d682", main: "#8fb768", deep: "#5a8d62" },
        { light: "#9cc788", main: "#649f70", deep: "#417d64" },
      ],
      ["#8a7468", "#a88468"],
    ),
  ],
  cast: [
    { form: "curl", extra: "none", tall: 1.5, curve: 1, pads: 5, pad: 0.42 },
    { form: "hang", extra: "none", tall: 1.35, curve: 1, pads: 5, pad: 0.4, thick: 1.15 },
    { form: "curl", extra: "stub", tall: 2.1, curve: 0.55, pads: 6, pad: 0.4, reach: 0.6 },
    { form: "curl", extra: "none", tall: 1.15, curve: 1.15, pads: 3, pad: 0.5, plump: 0.5, thick: 1.4 },
    { form: "curl", extra: "moss", tall: 1.6, curve: 1.3, pads: 4, pad: 0.46, plump: 0.58, reach: 0.7 },
    { form: "curl", extra: "none", tall: 1.9, curve: 0.1, pads: 6, pad: 0.38, plump: 0.36, reach: 0.46 },
  ],
  turns: false,
  staging: stage("east garden valley wild ruin coast", 0.7, { as: ["tree", "far", "hero", "near"], k: 1.2 }),
  foot: (v) => 0.13 * 1.95 * num(v, "thick"),
  bare: 0.17,
  grow(l, v, i, detail) {
    const r = dice(i * 79 + 23),
      H = num(v, "tall"),
      R0 = num(v, "pad"),
      thick = 0.13 * num(v, "thick"),
      a0 = r() * 6.28,
      w = 0.27 * num(v, "curve") * (H / 1.5),
      plump = num(v, "plump"),
      n = count(v, "pads"),
      colours = woodInk(v),
      crown = new Crown(l.leafy, detail, leafInk(v), 0.62),
      wob = r.of(-0.25, 0.25),
      /* 弯大致在一个面里，稍稍扭出来一点，换个角度看还是弯的 */
      on = (k: number, y: number) =>
        new T.Vector3(Math.cos(a0 + wob * y) * w * k, y * H, Math.sin(a0 + wob * y) * w * k),
      topY = 1 - (R0 * plump) / H,
      hang = str(v, "form") === "hang",
      /* 探出去的朝左右探，正脸看得出来 */
      side = (i % 2 ? 0 : Math.PI) + (r.at(70) - 0.5) * 0.6,
      over = (k: number, y: number) => new T.Vector3(Math.cos(side) * H * k, y * H, Math.sin(side) * H * k),
      path = hang
        ? [
            over(0, -0.05 / H),
            over(-0.13, 0.16),
            over(-0.12, 0.36),
            over(0.1, 0.55),
            over(0.4, 0.6),
            over(0.68, 0.48),
            over(0.9, 0.28),
          ]
        : [
            on(0, -0.05 / H),
            on(-0.62, 0.14),
            on(-0.78, 0.29),
            on(-0.05, 0.44),
            on(0.66, 0.57),
            on(0.6, 0.72 * topY + 0.05),
            on(0.12, topY),
          ];
    const first = l.solid.idx.length;
    trunk(
      l.solid,
      { path, thick, taper: 0.3, flare: 1.15, toes: 4, turn: r() * 6, colours, shade: H * 1.05, seed: i + 1 },
      detail,
    );
    if (v.extra !== "none") {
      const bark = new Bark(l.solid, path, colours, first, detail);
      dress(l, bark, str(v, "extra"), { high: H * 0.5, side: FACE + (i - 2.5) * 0.2, seed: i + 1 });
      /* 老松顶上还留着一截枯梢 */
      if (v.extra === "stub")
        stub(bark, { y: H * 0.62, a: side + 1.9, long: 0.2, thick: thick * 0.26, up: 1.1, seed: i + 4 });
    }
    for (let k = 0; k < n; k++) {
      const r = dice(i * 79 + k * 13 + 210),
        /* 第一片在顶上，最大；其余从上往下一左一右 */
        t = hang
          ? k
            ? 0.42 + (0.46 * (k - 1)) / Math.max(1, n - 2)
            : 1
          : k
            ? 0.84 - (0.44 * (k - 0.6)) / Math.max(1, n - 1)
            : 1,
        /* 探出去的：最高处往上立着一片，压住阵脚 */
        crest = hang && k === 1,
        { at: from } = along(path, Math.min(0.995, t)),
        a = hang
          ? side + (crest ? Math.PI : k % 2 ? 1.3 : -1.3) + r.of(-0.3, 0.3)
          : a0 + (k % 2 ? 0 : Math.PI) + r.of(-0.65, 0.65),
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        far2 = k
          ? num(v, "reach") *
            (H / 1.5) *
            r.of(0.85, 1.1) *
            (1.25 - 0.45 * t) *
            (crest ? 0.35 : hang ? 0.6 : 1)
          : 0,
        R = R0 * (k ? r.of(0.74, 0.92) : 1.1) * (crest ? 1.25 : 1),
        at = from
          .clone()
          .addScaledVector(out, far2)
          .add(new T.Vector3(0, k ? H * (crest ? 0.34 : r.of(0.045, 0.085)) : R * plump * 0.1, 0));
      /* 远处也要画横枝，不然云片是悬着的 */
      if (k)
        draw(
          l.solid,
          [
            from.clone(),
            from
              .clone()
              .lerp(at, 0.42)
              .add(new T.Vector3(0, -H * 0.012, 0)),
            from
              .clone()
              .lerp(at, 0.8)
              .add(new T.Vector3(0, -H * 0.03, 0)),
            at.clone().add(new T.Vector3(0, R * plump * 0.12, 0)),
          ],
          {
            thick: thick * (0.46 - 0.2 * t),
            tip: thick * 0.17,
            order: 1,
            colours,
            seed: k + i,
            detail,
            from: { path, t: Math.min(0.995, t), fat: girth(thick, 0.3) },
          },
        );
      pad(crown, {
        at,
        out,
        R,
        tall: R * plump,
        leaf: 0.188 * num(v, "leaf") * (0.5 + R * 1.4),
        lit: 0.1 * (at.y / H - 0.6),
        seed: i * 60 + k,
      });
    }
    crown.bake();
  },
});

export default cloudPine;
