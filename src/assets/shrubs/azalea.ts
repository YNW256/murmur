import * as T from "three";
import { dice } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { blossom, fallen, type BlossomInk } from "./blossom";
import { dyes, GREENS, inkKnobs, kinds, settle } from "./common";
import { bodyPair, roundFoot, roundKnobs } from "./round-bush";

const body = roundKnobs(
    { wide: 0.48, high: 0.9, lobes: 4, lumpy: 0.6, leaf: 1.1 },
    { wide: [0.38, 0.56], high: [0.72, 1.2], lobes: [2, 6], lumpy: [0.3, 1], leaf: [1, 1.3] },
  ),
  shown = ["wide", "high", "lobes", "lumpy", "leaf"];
/** 杜鹃：矮矮一大团，花开得把叶子都盖住了，远看就是一堆颜色 */
export const azalea: Asset = {
  id: "azalea",
  name: "杜鹃",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  plain: 2,
  styles: [{ name: "开了一半", values: { blooms: 26 }, wild: 1 }],
  staging: { as: ["far", "flower"], mood: ["east", "valley", "garden", "festival"], wide: 0.5, most: 4 },
  habit: {
    give: 4,
    hz: 1.6,
    hush: 0.14,
    rustle: 0.8,
    soft: true,
    bloom: true,
    wood: { flex: 0.1, hz: 3.8, hush: 0.24, take: 0.4, shape: 1.1 },
    litter: [
      { kind: "petal", many: 8, size: 0.05, inks: (v) => [str(v, "petal"), str(v, "tip"), str(v, "tip")] },
    ],
  },
  knobs: [
    slider("blooms", "几朵花", 0, 80, 52, { step: 1, d: 0, roam: [40, 60] }),
    slider("bloom", "花多大", 0.5, 1.6, 1, { u: "倍", roam: [0.86, 1.18] }),
    slider("fallen", "脚边落几瓣", 0, 30, 10, { step: 1, d: 0, roam: [2, 20] }),
    ...dyes(
      "bloom",
      [
        ["petal", "花瓣根部"],
        ["tip", "花瓣"],
        ["eye", "花心"],
      ],
      ["#d6548d", "#f08bb2", "#f9d9a0"],
      [
        /* 白、珊瑚、紫、粉、橙 */
        ["#e6e0c6", "#fffaf2", "#d9e08a"],
        ["#e2654f", "#f79a80", "#fbe0a4"],
        ["#8f64c0", "#c19be2", "#f6e0b4"],
        ["#ee94b4", "#fcd0dd", "#f4c8a0"],
        ["#ea8a3c", "#fbbd74", "#fbe6a0"],
      ],
    ),
    ...body.filter((k) => shown.includes(k.key)),
    ...inkKnobs({ deep: "#397b58", main: "#66a359", light: "#a8cd6e" }, [GREENS.dark, GREENS.fresh]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `azalea|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const n = num(v, "blooms"),
          /* 花盖住的地方，叶子就少铺 */
          thin = 1 - 0.45 * Math.min(1, n / 60),
          whole = {
            ...Object.fromEntries(body.map((k) => [k.key, k.at])),
            thick: 0.8 * thin,
            stars: 0.7 * thin,
            ...v,
          },
          /* 花的位置三级都照最细那一级的叶子定，换级时才不会跳 */
          { l, body: at0 } = bodyPair(whole, i + 101, detail),
          r = dice(i * 251 + 89),
          size = 0.079 * num(v, "bloom"),
          ink: BlossomInk = {
            petal: str(v, "petal"),
            tip: str(v, "tip"),
            eye: str(v, "eye"),
            calyx: str(v, "main"),
          },
          put: T.Vector3[] = [];
        at0.around(n, -0.02, i * 41 + 13).forEach((out, k) => {
          const root = at0.sit(out, size * 0.7);
          if (put.some((q) => q.distanceTo(root) < size * 0.9)) return;
          put.push(root);
          /* 远处两朵并一朵大的 */
          if (detail === 2 && k % 2) return;
          blossom(l.leafy, {
            at: root.clone().addScaledVector(out, size * 0.2 + (detail === 2 ? 0.02 : 0)),
            dir: out
              .clone()
              .add(new T.Vector3(r.of(-0.3, 0.3), 0.18, r.of(-0.3, 0.3)))
              .normalize(),
            root: root.clone().addScaledVector(out, -size * 0.5),
            hub: root,
            size: size * r.of(0.86, 1.14) * (detail === 2 ? 1.4 : 1),
            ink,
            detail: detail === 2 ? 2 : 1,
            seed: i * 29 + k,
          });
        });
        if (detail < 2)
          fallen(l.leafy, {
            count: num(v, "fallen"),
            radius: num(v, "wide"),
            size: size * 0.6,
            root: ink.petal,
            tip: ink.tip,
            seed: i + 3,
          });
        return l;
      },
    })),
  lay: (site, v) => settle(site, roundFoot(v)),
};

export default azalea;
