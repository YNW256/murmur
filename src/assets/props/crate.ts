import { rooted } from "./rooted";
import * as T from "three";
import { dice, ink, lump, place, type V3 } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Put } from "../../engine/things/types";
import { ROPE } from "../scenes/common";
import { runner } from "./extras";
import { floorOf, heap, loadOptions, type Load } from "./goods";
import { along, nails, timber, woodKnobs, woodOf } from "./parts";
import { limb } from "../../engine/kit/limb";

const HOLDS = [
    "fruit",
    "pumpkin",
    "carrot",
    "potato",
    "cabbage",
    "bottle",
    "bread",
    "flowers",
    "hay",
  ] as const,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 木箱：每面几块宽板，四角钉立条。箱板有四种钉法，里头装的有九种 */
export const crate: Asset = {
  id: "crate",
  name: "木箱",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 2,
  staging: {
    as: ["near", "far"],
    mood: ["village", "farm", "town", "camp", "coast", "festival"],
    wide: 0.3,
    most: 3,
  },
  knobs: [
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.2,
      max: 0.8,
      step: 0.02,
      at: 0.42,
      u: "米",
      d: 2,
      roam: [0.34, 0.56],
    },
    {
      t: "num",
      key: "deep",
      name: "多宽",
      min: 0.2,
      max: 0.7,
      step: 0.02,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.28, 0.38],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.12,
      max: 0.6,
      step: 0.02,
      at: 0.28,
      u: "米",
      d: 2,
      roam: [0.16, 0.34],
    },
    { t: "num", key: "boards", name: "每面几块板", min: 1, max: 5, step: 1, at: 3, d: 0, roam: [1.6, 4] },
    {
      t: "sel",
      key: "make",
      name: "箱板怎么钉",
      at: "post",
      options: [
        ["post", "外面钉立条"],
        ["slat", "板条，留着缝"],
        ["cross", "框里一根斜撑"],
        ["rope", "两头拴绳把手"],
      ],
      roam: ["post", "slat", "cross", "rope"],
    },
    { t: "num", key: "pile", name: "摞几个", min: 1, max: 3, step: 1, at: 1, d: 0, roam: [0.7, 2] },
    {
      t: "sel",
      key: "load",
      name: "箱子里",
      at: "fruit",
      options: [["lid", "盖着盖"], ["none", "空着"], ...loadOptions([...HOLDS])],
      roam: [...HOLDS, "lid"],
    },
    {
      t: "sel",
      key: "extra",
      name: "旁边有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["cloth", "搭着一块布"],
        ["patch", "补过一块板"],
      ],
      roam: ["none", "none", "cloth", "patch"],
    },
    { t: "col", key: "fruit", name: "果子", at: "#de6350", roam: ["#de6350", "#e9a13f", "#a9bf55"] },
    when("load", ["flowers"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f0a7b4",
      roam: ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#ec8a72"],
    }),
    ...woodKnobs(undefined, ["sage", "blue", "cream"]),
  ],
  /* 双数号照着“箱子里”来，单数号永远盖着：摞起来的时候压在下面 */
  pieces: (v) =>
    Array.from({ length: 8 }, (_, i) => ({
      key: `crate|${i}|${JSON.stringify(i % 2 ? { ...v, load: "lid", fruit: 0, bloom: 0, extra: "none", pile: 0 } : { ...v, pile: 0 })}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 107 + 3),
          L = num(v, "long"),
          D = num(v, "deep"),
          H = num(v, "tall"),
          colours = woodOf(v),
          load = (i % 2 ? "lid" : str(v, "load")) as Load | "lid",
          extra = i % 2 ? "none" : str(v, "extra"),
          how = str(v, "make"),
          gap = how === "slat" ? 0.03 : 0.005,
          /* 留着缝的，木条细一点，缝里看得见装的东西 */
          boards = Math.min(num(v, "boards"), Math.max(1, Math.floor(H / 0.05))),
          t = 0.022,
          each = H / boards;
        let n = i * 50;
        const wood = (w: number, d: number, a: V3, b: V3, face: V3, own = colours) =>
          timber(
            {
              size: [w, new T.Vector3(...a).distanceTo(new T.Vector3(...b)), d],
              seed: ++n,
              bevel: 0.0045,
              colours: own,
              detail,
            },
            along(a, b, face),
            l.solid,
          );
        for (let k = 0; k < boards; k++) {
          const y = (k + 0.5) * each;
          for (const s of [1, -1]) {
            const z = s * (D / 2 - t / 2 + r.of(-0.002, 0.002)),
              x = s * (L / 2 - t / 2 + r.of(-0.002, 0.002));
            wood(each - gap, t, [-L / 2, y, z], [L / 2, y, z], [0, 0, s]);
            wood(each - gap, t, [x, y, -D / 2 + t], [x, y, D / 2 - t], [s, 0, 0]);
          }
        }
        /* 立条：长面上两根，短面不用，看着干净 */
        const post = Math.min(0.06, L * 0.15);
        if (how === "slat") {
          /* 板条箱：四角一根方柱立在里头，外面干干净净 */
          for (const s of [1, -1])
            for (const e of [1, -1]) {
              const [x, z] = [e * (L / 2 - t - 0.016), s * (D / 2 - t - 0.016)];
              wood(0.034, 0.034, [x, -0.03, z], [x, H + 0.026, z], [0, 0, s]);
            }
        } else
          for (const s of [1, -1])
            for (const e of [1, -1]) {
              const x = e * (L / 2 - post / 2 - 0.004),
                z = s * (D / 2 + 0.009);
              wood(post, 0.02, [x, -0.03, z], [x, H + 0.012, z], [0, 0, s]);
            }
        if (how === "cross" && H > 0.15)
          for (const s of [1, -1]) {
            const z = s * (D / 2 + 0.009),
              x = L / 2 - post - 0.004,
              w = post * 0.8;
            for (const y of [w / 2, H - w / 2]) wood(w, 0.018, [-x, y, z], [x, y, z], [0, 0, s]);
            if (detail < 2)
              wood(
                w * 0.9,
                0.016,
                [-x * s, w * 0.9, z - s * 0.001],
                [x * s, H - w * 0.9, z - s * 0.001],
                [0, 0, s],
              );
          }
        if (how === "rope" && detail < 2)
          for (const s of [1, -1]) {
            const x = s * (L / 2 + 0.006),
              y = H * 0.72,
              w = D * 0.21;
            limb(
              {
                path: [
                  vec(x - s * 0.02, y, -w),
                  vec(x + s * 0.016, y - 0.004, -w),
                  vec(x + s * 0.034, y - 0.055, 0),
                  vec(x + s * 0.016, y - 0.004, w),
                  vec(x - s * 0.02, y, w),
                ],
                radius: () => 0.0105,
                around: detail ? 4 : 6,
                rows: detail ? 6 : 12,
                colours: { base: ROPE, light: "#f2dcb4", shade: "#a98563" },
                stuff: "plaster",
              },
              l.solid,
            );
          }
        /* 底，或者盖 */
        const floor = load === "lid" ? H + 0.01 : floorOf(load, H);
        if (load === "lid") {
          for (let k = 0; k < 3; k++) {
            const w = (D + 0.03) / 3,
              z = (k - 1) * w;
            wood(w - 0.004, 0.024, [-L / 2 - 0.012, floor, z], [L / 2 + 0.012, floor, z], [0, 1, 0]);
          }
        } else {
          wood(D - t, 0.02, [-L / 2 + t, floor, 0], [L / 2 - t, floor, 0], [0, 1, 0]);
          if (load !== "none")
            heap(
              l,
              load,
              { L: L - t * 2, W: D - t * 2, y: H },
              { seed: i + 1, detail, fruit: str(v, "fruit"), bloom: str(v, "bloom") },
            );
        }
        if (extra === "cloth") {
          /* 从箱里搭到前面来的一块布 */
          const x = -L * 0.2,
            z = D / 2 + 0.02,
            top = load === "lid" ? H + 0.024 : H + 0.004;
          runner(
            l.solid,
            [
              vec(x, top + (load === "lid" ? 0.002 : 0.012), D * 0.05),
              vec(x, top + 0.002, z - 0.022),
              vec(x, top - 0.008, z + 0.004),
              vec(x + 0.004, top - H * 0.32, z + 0.006),
              vec(x + 0.008, top - H * 0.62, z + 0.012),
            ],
            vec(-1, 0, 0),
            {
              wide: L * 0.36,
              colour: "#fbefda",
              stripe: ["#8fb0a6", "#d98b76", "#e2b766", "#92a9c0"][(i / 2) % 4],
              detail,
            },
          );
        } else if (extra === "patch" && detail < 2 && how !== "cross") {
          const y = H * 0.52,
            z = D / 2 + 0.008;
          wood(
            Math.min(0.06, H * 0.3),
            0.014,
            [-L * 0.2, y - 0.012, z],
            [L * 0.17, y + 0.014, z],
            [0, 0, 1],
            {
              base: "#dcbd8f",
              light: "#f0d9b0",
              shade: "#a98764",
            },
          );
          for (const s of [-0.165, 0.135])
            nails(l.solid, vec(L * s, y + s * 0.07, z + 0.0075), vec(0, 0, 1), vec(0, 0.012, 0), 0.005);
        }
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 103 + 9),
      [x, z] = site.points[0],
      s = site.r / 0.35,
      half = (num(v, "long") / 2) * s,
      deep = (num(v, "deep") / 2) * s,
      count = num(v, "pile"),
      puts: Put[] = [];
    let y = 0,
      size = s,
      yaw = site.yaw;
    for (let k = 0; k < count; k++) {
      puts.push({
        piece: ((site.seed + k) % 4) * 2 + (k < count - 1 ? 1 : 0),
        m: place([x + (k ? r.of(-0.02, 0.02) * s : 0), y, z + (k ? r.of(-0.02, 0.02) * s : 0)], yaw, size),
        tint: r.of(0.94, 1.06),
        part: k > 0,
      });
      y += (num(v, "tall") + 0.022) * size;
      size *= 0.86;
      yaw += (r() < 0.5 ? -1 : 1) * r.of(0.12, 0.34);
    }
    return {
      puts,
      feet: [{ x, z, rx: half * 0.98, rz: deep * 0.98, yaw: site.yaw, lush: 0, bare: 0.06 * s, dark: 0.5 }],
      blocks: [
        { t: "slab", x, z, rx: half, rz: deep, yaw: site.yaw, top: num(v, "tall") * s },
        { t: "post", x, z, r: Math.min(half, deep) * 1.1, top: y },
      ],
    };
  },
};
/** 装的东西的颜色，别处也要用 */
export const inkOf = (hex: string) => ink(hex);

export default rooted(crate, { box: (v) => [num(v, "long") / 2, num(v, "deep") / 2 + 0.02] });
