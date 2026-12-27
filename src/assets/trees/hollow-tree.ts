import * as T from "three";
import { blend, dice, ink, smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, on, str, type Values } from "../../engine/things/types";
import { lampKnobs } from "../props/lanterns";
import { Bark, FACE, flat, ivy, mossy, patch, roots, shelves, stub } from "./parts/bark";
import { Crown, dome } from "./parts/crown";
import { deepIn, type Blob } from "./parts/form";
import { choose, colourKnobs, leafInk, slider, stage, tree, treeHabit, woodInk } from "./parts/stand";
import { branch, trunk } from "./parts/trunk";
import { LEAF_GREEN, ROUND_LEAF } from "./round-tree";

/** 洞开在哪、多大 */
const hole = (v: Values, i: number) => {
  const fat = 0.3 * num(v, "thick"),
    big = num(v, "hole"),
    tall = Math.min(num(v, "trunk") * 0.34, 0.23 * big);
  return {
    a: FACE + (i - 2.5) * 0.09,
    wide: Math.min(fat * 0.62, 0.15 * big),
    tall,
    y: tall * 1.02 + 0.05,
    fat,
  };
};
/** 洞口挂的小灯在哪 */
const lampAt = (v: Values, i: number) => {
  const h = hole(v, i);
  return flat(h.a, h.fat * 1.36, h.y + h.tall * 0.42);
};
/** 树洞老树：胖得抱不过来的老干，脚边一个拱门似的树洞，头上只剩几小团叶子 */
export const hollowTree = tree({
  id: "hollow-tree",
  name: "树洞老树",
  knobs: [
    choose(
      "crown",
      "树冠样子",
      [
        ["three", "三小团"],
        ["one", "一团戴在头上"],
        ["side", "只剩一边"],
      ],
      ["three", "one", "side"],
      { zone: "crown" },
    ),
    choose(
      "wear",
      "身上有什么",
      [
        ["moss", "青苔"],
        ["shelf", "蘑菇"],
        ["ivy", "青藤"],
        ["none", "没有"],
      ],
      ["moss", "shelf", "ivy", "none"],
      { zone: "trunk" },
    ),
    { t: "tog", key: "lamp", name: "洞口挂盏灯", at: true, zone: "lamp", roam: 0.6 },
    slider("trunk", "树干多高", 0.6, 1.8, 1.06, { u: "米", roam: [0.86, 1.35] }),
    slider("thick", "树干多粗", 0.6, 1.6, 1, { u: "倍", roam: [0.88, 1.22] }),
    slider("hole", "树洞多大", 0.5, 1.6, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("wide", "树冠多宽", 0.5, 1.4, 0.88, { step: 0.02, u: "米", roam: [0.76, 1.05] }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.9, 1.15] }),
    slider("roots", "几条老根", 0, 9, 6, { step: 1, u: "条", d: 0, roam: [5, 7] }),
    slider("depth", "簇间深浅", 0, 1.2, 0.68),
    ...lampKnobs(0.6, 0.6),
    ...colourKnobs(
      LEAF_GREEN,
      "#9c8064",
      [
        { light: "#a9d08a", main: "#7db07a", deep: "#4f8a70" },
        { light: "#d3dc7c", main: "#acc05c", deep: "#739a5e" },
        { light: "#efb67e", main: "#d98c58", deep: "#aa6650" },
      ],
      ["#8a7466", "#a98a6a"],
    ),
  ],
  cast: [
    { crown: "three", wear: "moss", lamp: true, trunk: 1.06 },
    { crown: "one", wear: "shelf", lamp: false, trunk: 0.9, thick: 1.2, wide: 0.9 },
    { crown: "side", wear: "ivy", lamp: true, trunk: 1.3, thick: 0.95, wide: 1.0 },
    { crown: "three", wear: "shelf", lamp: true, trunk: 1.2, wide: 0.98, hole: 1.2 },
    { crown: "side", wear: "moss", lamp: false, trunk: 0.86, thick: 1.15, wide: 0.86 },
    { crown: "one", wear: "ivy", lamp: true, trunk: 1.1, wide: 0.78, thick: 0.9 },
  ],
  turns: true,
  staging: stage("wild valley ruin camp festival", 0.8, { as: ["tree", "hero", "mid"], k: 1.2, most: 1 }),
  habit: treeHabit({ give: 0.3, hz: 1.6 }),
  foot: (v) => 0.3 * 1.62 * num(v, "thick"),
  leaves: 1.1,
  bare: 0.2,
  top: 1,
  look: "broad",
  glows: (v, i) => (on(v, "lamp") ? [{ at: lampAt(v, i), body: 0.05 }] : []),
  grow(l, v, i, detail) {
    const r = dice(i * 109 + 23),
      H = num(v, "trunk"),
      W = num(v, "wide"),
      fat = 0.3 * num(v, "thick"),
      colours = woodInk(v),
      kind = str(v, "crown"),
      side = (i % 2 ? 0 : Math.PI) + r.of(-0.3, 0.3),
      S = flat(side),
      lean = r.of(0.03, 0.09),
      path = [
        new T.Vector3(0, -0.05, 0),
        flat(side, -lean * 0.5, H * 0.3),
        flat(side, lean * 0.4, H * 0.66),
        flat(side, lean, H),
        flat(side, lean * 1.1, H * 1.14),
      ],
      first = l.solid.idx.length;
    trunk(
      l.solid,
      {
        path,
        thick: fat,
        taper: 0.5,
        flare: 0.72,
        toes: 6,
        turn: r() * 6,
        colours,
        shade: H * 1.25,
        seed: i + 1,
        /* 头上收圆：断过的老干，封住口 */
        fat: (t) => fat * (1.1 - 0.42 * t) * Math.sqrt(Math.max(0.04, 1 - smooth(0.88, 1.01, t) ** 2)),
      },
      detail,
    );
    const bark = new Bark(l.solid, path, colours, first, detail);
    /* 几个树瘤，老树才有 */
    bark.swell(H * 0.62, side + 0.5, 0.13, 0.05);
    bark.swell(H * 0.8, side + 2.9, 0.11, 0.045);
    bark.swell(H * 0.38, side + 3.6, 0.12, 0.05);
    const h = hole(v, i),
      dark = blend(ink(colours.shade), ink("#7a5548"), 0.62),
      deep = blend(dark, ink("#553d44"), 0.75),
      floor = blend(dark, ink("#c39a6c"), 0.5),
      /* 拱门：上头圆，底是平的 */
      arch = (q: number) =>
        Math.sin(q) < 0
          ? Math.min(1, 0.86 / Math.max(0.5, Math.abs(Math.sin(q)) ** 0.8 + 0.2 * Math.abs(Math.cos(q))))
          : 1;
    patch(bark, {
      ...h,
      round: arch,
      edge: 0.008,
      lift: 0.016,
      around: [22, 14, 9][detail],
      rings: detail === 2 ? 1 : 3,
      inkOf: (k, up) => {
        const y = up * k;
        /* 底下照得进光，是木头色的一小片地；往上、往里越来越深 */
        return y < -0.5
          ? blend(floor, dark, smooth(-0.95, -0.5, y))
          : blend(dark, deep, smooth(-0.5, 0.35, y));
      },
      open: 0.82,
      seed: 4,
    });
    if (detail < 2) {
      const n = 17,
        far = bark.on(h.y, h.a)?.far ?? fat,
        ring = Array.from({ length: n + 1 }, (_, j) => {
          const q = ((j % n) / n) * 6.2832 - 1.57,
            s = arch(q) * 1.06,
            g = bark.on(
              Math.max(0.015, h.y + Math.sin(q) * h.tall * s),
              h.a - (Math.cos(q) * h.wide * s) / far,
            );
          return g?.p.addScaledVector(g.n, 0.008);
        }).filter((p) => p !== undefined);
      if (ring.length === n + 1)
        limb(
          {
            path: ring,
            radius: (t) =>
              0.034 * (0.92 + 0.2 * Math.sin(t * 6.2832 * 3 + i) - 0.25 * Math.cos((t - 0.5) * 6.2832)),
            around: detail ? 5 : 7,
            rows: detail ? 16 : 30,
            colours,
            seed: 5,
          },
          l.solid,
        );
    }
    bark.sink(h);
    roots(l.solid, {
      n: detail === 2 ? 0 : Math.round(num(v, "roots")),
      foot: fat * 1.35,
      reach: 0.36,
      thick: 0.06,
      turn: h.a + Math.PI / Math.max(1, num(v, "roots")),
      colours,
      seed: i + 2,
      detail,
    });
    const wear = str(v, "wear");
    if (wear === "moss") {
      mossy(bark, { from: H * 0.5, to: H * 0.9, a: h.a + 0.9, n: 4, size: 0.13, seed: i + 1 });
      mossy(bark, { from: 0.08, to: H * 0.4, a: h.a - 1.1, n: 2, size: 0.11, seed: i + 7 });
    } else if (wear === "shelf") {
      shelves(bark, { y: H * 0.46, a: h.a + 0.95, n: 4, size: 0.1, seed: i + 1 });
      shelves(bark, { y: H * 0.7, a: h.a - 0.7, n: 3, size: 0.075, seed: i + 2, colour: "#d98f6e" });
    } else if (wear === "ivy")
      ivy(l, bark, { from: 0.04, to: H * 1.02, turns: 0.75, a: h.a + 0.75, seed: i + 1 });
    if (v.lamp) {
      /* 一盏圆圆的小灯，拴在洞口上沿 */
      const at = lampAt(v, i),
        hook = bark.on(at.y + h.tall * 0.62, h.a)?.p ?? at.clone().setY(at.y + 0.12),
        glow = str(v, "glow"),
        mid = blend(ink("#ffefc4"), ink(glow), 0.35),
        rim = blend(ink("#ffbf72"), ink(glow), 0.4),
        [n, rows] = [
          [9, 6],
          [7, 4],
          [5, 3],
        ][detail],
        R = 0.042,
        ids = Array.from({ length: rows + 1 }, (_, k) =>
          Array.from({ length: n + 1 }, (_, j) => {
            const b = (k / rows) * Math.PI,
              a = (j / n) * 6.2832,
              m = new T.Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));
            return l.solid.put(
              {
                p: [at.x + m.x * R, at.y + m.y * R * 1.1, at.z + m.z * R],
                n: [m.x, m.y, m.z],
                ink: blend(mid, rim, Math.abs(m.y) ** 1.5),
                skin: [0, 0],
              },
              "glow",
            );
          }),
        );
      for (let k = 0; k < rows; k++)
        for (let j = 0; j < n; j++) l.solid.quad(ids[k][j], ids[k][j + 1], ids[k + 1][j + 1], ids[k + 1][j]);
      limb(
        {
          path: [
            hook.clone().add(flat(h.a, -0.02)),
            hook.clone().add(flat(h.a, 0.045, 0.012)),
            at.clone().setY(at.y + R),
          ],
          radius: () => 0.006,
          around: detail ? 3 : 4,
          rows: 3,
          colours: { base: "#6f5a4c", light: "#94796a", shade: "#54434a" },
          seed: 2,
        },
        l.solid,
      );
    }
    /* 头上几根短粗的枝，各托一小团；另有一根是断的 */
    const top = path[3],
      blobs: Blob[] = (
        kind === "one"
          ? [[0, 0.24, 0, 0.62]]
          : kind === "side"
            ? [
                [0.52, 0.1, 0.05, 0.5],
                [0.12, 0.42, -0.1, 0.4],
              ]
            : [
                [0.1, 0.44, 0, 0.46],
                [-0.62, 0.1, 0.1, 0.38],
                [0.64, 0.06, 0.16, 0.36],
              ]
      ).map(([a, up, f, big]) => ({
        at: top
          .clone()
          .addScaledVector(S, a * W)
          .addScaledVector(flat(side + 1.57), f * W)
          .setY(H + 0.1 + up * W),
        R: big * W * r.of(0.95, 1.05),
        squash: 0.8,
      }));
    blobs.forEach((b, k) =>
      branch(
        l.solid,
        {
          from: bark.core(H * (0.86 + 0.06 * (k % 2))),
          to: b.at.clone().setY(b.at.y - b.R * 0.2),
          thick: fat * 0.32,
          stem: fat * 0.62,
          sag: 0.06,
          colours,
          shade: H * 1.7,
          seed: i * 9 + k,
        },
        detail,
      ),
    );
    if (kind !== "three")
      stub(bark, { y: H * 0.9, a: side + Math.PI + 0.2, long: 0.2, thick: fat * 0.3, up: 0.9, seed: i + 5 });
    const crown = new Crown(l.leafy, detail, leafInk(v), num(v, "depth"));
    blobs.forEach((b, k) => {
      const part = (b.R / 0.6) ** 2;
      dome(crown, {
        at: b.at,
        R: b.R,
        squash: b.squash,
        form: { ...ROUND_LEAF, rise: -0.28, curl: 0.18 },
        shellForm: { ...ROUND_LEAF, grain: 2 },
        leaf: 0.226 * num(v, "leaf"),
        shell: Math.round(76 * part) + 8,
        stars: Math.max(3, Math.round(11 * part)),
        seed: i * 13 + 1 + k * 7,
        hem: Math.round(18 * Math.sqrt(part)),
        under: Math.round(12 * part),
        low: -0.46,
        lift: 1.15,
        rear: [-0.06, 0.5],
        snug: 0.03,
        skip: (p) => blobs.some((q, n) => n !== k && deepIn(p, q) < 0.84),
      });
    });
    crown.bake();
  },
});

export default hollowTree;
