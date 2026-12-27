import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Detail, type Foot } from "../../engine/things/types";
import { stoneInk } from "../houses/wall";
import { tones } from "./dress";
import { BARE } from "./edging";
import { block, pillow } from "./hew";
import { onSite, FEW } from "./spot";
import { torii } from "./torii";

/** 鸟居的几套颜色：朱红、原木、发白的旧木、石头灰。第二个是笠木的颜色 */
const RED = "#d0705a";
const COATS: [string, string][] = [
  [RED, "#5f5a62"],
  [RED, "#5f5a62"],
  [RED, "#d0705a"],
  ["#b08a67", "#b08a67"],
  ["#aaa093", "#968c86"],
  ["#c98a6c", "#7d8b84"],
];
const inkOf = (c: string) => tones(c, "#" + blend(ink(c), ink("#ffe9cf"), 0.36).getHexString());

/** 木鸟居：两根略往里靠的柱子，一道翘角的横梁。路从底下过 */
export const toriiGate: Asset = {
  id: "torii-gate",
  name: "木鸟居",
  group: "fence",
  place: "point",
  span: 0.55,
  rock: {},
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.8,
      max: 2.4,
      step: 0.05,
      at: 1.35,
      u: "米",
      d: 2,
      roam: [1.1, 1.65],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 0.95,
      u: "米",
      d: 2,
      roam: [0.8, 1.15],
    },
    {
      t: "num",
      key: "thick",
      name: "柱子多粗",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "num",
      key: "flick",
      name: "檐角翘多高",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.2, 1.8],
    },
    {
      t: "sel",
      key: "rope",
      name: "横梁下",
      at: "none",
      options: [
        ["none", "空着"],
        ["rope", "挂着草绳"],
      ],
      roam: ["none", "rope"],
    },
    {
      t: "sel",
      key: "foot",
      name: "柱脚",
      at: "stone",
      options: [
        ["stone", "套着石墩"],
        ["none", "直接插土里"],
        ["brace", "前后再撑一根"],
      ],
      roam: ["none", "stone", "brace", "stone"],
    },
    { t: "col", key: "hue", name: "木头", at: RED, roam: COATS.map((c) => c[0]), tie: "coat" },
    { t: "col", key: "cap", name: "横梁", at: "#5f5a62", roam: COATS.map((c) => c[1]), tie: "coat" },
    { t: "col", key: "stone", name: "石墩", at: "#b7aa9e", roam: ["#b7aa9e", "#a9aeb0", "#c6b595"] },
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["hero", "far", "near"], mood: ["east", "valley", "wild"], wide: 0.7, k: 1.2 },
  pieces: (v) =>
    Array.from({ length: FEW }, (_, i) => ({
      key: `torii|${i}|${JSON.stringify(v)}`,
      make: (detail: Detail) => {
        const l = lump(),
          r = dice(i * 41 + 7),
          H = num(v, "tall"),
          half = num(v, "wide") / 2,
          fat = 0.044 * num(v, "thick") * (0.7 + 0.3 * (H / 1.35)),
          hue = inkOf(str(v, "hue")),
          foot = str(v, "foot"),
          c = stoneInk(str(v, "stone"));
        torii(l.solid, new T.Matrix4(), {
          ...{ half, high: H, fat, colours: hue, cap: inkOf(str(v, "cap")), seed: i * 13 + 5, detail },
          flick: H * 0.042 * num(v, "flick"),
        });
        for (const s of [-1, 1]) {
          if (foot === "stone")
            for (const [w, y0, y1, k] of [
              [fat * 1.75, -0.08, 0.05, 1],
              [fat * 1.42, 0.048, 0.11, 2],
            ])
              l.solid.add(
                block(
                  {
                    half: [w, (y1 - y0) / 2, w],
                    knocks: [7, 4, 0][detail],
                    depth: 0.009,
                    weigh: pillow,
                    seed: i * 7 + k + s,
                  },
                  c,
                  { bevel: 0, foot: 0.3 },
                ),
                place([s * half, (y0 + y1) / 2, 0], r.of(-0.05, 0.05)),
              );
          if (foot === "brace")
            /* 两部鸟居：前后各一根矮柱，中间两道横木穿过去 */
            for (const z of [-1, 1]) {
              const far = fat * 4.4,
                h = H * 0.42,
                x = s * (half - 0.02);
              limb(
                {
                  path: [
                    new T.Vector3(x, -0.08, z * far),
                    new T.Vector3(x, h * 0.5, z * far * 0.97),
                    new T.Vector3(x, h, z * far * 0.94),
                  ],
                  radius: () => fat * 0.66,
                  around: [9, 7, 5][detail],
                  rows: 3,
                  cap: true,
                  colours: hue,
                  seed: i + 3,
                },
                l.solid,
              );
              if (z > 0)
                for (const f of [0.42, 0.82])
                  l.solid.add(
                    block(
                      { half: [fat * 0.36, fat * 0.5, far * 1.28], knocks: 0, depth: 0, seed: 3 },
                      { ...hue, edge: hue.light },
                      { bevel: detail === 2 ? 0 : 0.004, foot: 0, stuff: "wood" },
                    ),
                    place([x, h * f, 0]),
                  );
            }
        }
        if (str(v, "rope") === "rope") {
          /* 草绳：两头拴在柱子上，中间垂着，挂几片折纸 */
          const y = H * 0.655,
            w = half - fat * 1.2 - y * 0.03,
            at = (t: number) => new T.Vector3(t * w, y - H * 0.055 * (1 - t * t), fat * 0.2);
          limb(
            {
              path: Array.from({ length: 9 }, (_, k) => at(k / 4 - 1)),
              radius: (t) => 0.011 + 0.021 * Math.sin(Math.PI * t) ** 1.3,
              around: [8, 6, 4][detail],
              rows: [20, 12, 6][detail],
              lobe: (a, t) => (detail === 2 ? 1 : 1 + 0.16 * Math.cos(2 * a + t * 44)),
              colours: { base: "#dfc08a", light: "#f3deae", shade: "#a98a5c" },
              stuff: "plaster",
            },
            l.solid,
          );
          if (detail < 2)
            for (const t of [-0.56, 0, 0.56]) {
              const p = at(t),
                w1 = 0.027,
                drop = 0.034;
              for (const [e, dx] of [0, 0.02, 0, 0.02].entries())
                for (const s of [1, -1]) {
                  const put = (a: number, b: number) =>
                      l.solid.put(
                        {
                          p: [
                            p.x + dx + a * w1 * 0.5 - 0.01,
                            p.y - 0.02 - (e + b) * drop,
                            p.z + 0.022 + s * 0.0007 + e * 0.004,
                          ],
                          n: [0, 0.15, s],
                          ink: ink("#fbf6ea"),
                          skin: [a, b],
                        },
                        "plaster",
                        3,
                      ),
                    f = [put(-1, 1), put(1, 1), put(1, 0), put(-1, 0)];
                  if (s > 0) l.solid.quad(f[0], f[1], f[2], f[3]);
                  else l.solid.quad(f[3], f[2], f[1], f[0]);
                }
            }
        }
        return l;
      },
    })),
  lay(site, v) {
    const s = site.r / 0.55,
      r = dice(site.seed * 37 + 3),
      [x, z] = site.points[0],
      at = onSite(site, s),
      half = num(v, "wide") / 2,
      fat = 0.075 * num(v, "thick"),
      posts: Foot[] = [-half, half].map((q) => ({
        ...at(q, 0),
        rx: fat * s,
        rz: fat * s,
        yaw: site.yaw,
        ...BARE,
        dark: 0.5,
      })),
      way: Foot = { ...at(0, 0), rx: half * 0.7 * s, rz: 0.24 * s, yaw: site.yaw, ...BARE, dark: 0.15 };
    return {
      puts: [{ piece: site.seed % FEW, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) }],
      feet: [...posts, way],
      skirt: { around: posts, posts, gaps: [way] },
      blocks: posts.map((p) => ({
        t: "post" as const,
        x: p.x,
        z: p.z,
        r: fat * 0.85 * s,
        top: num(v, "tall") * s,
      })),
    };
  },
};

export default toriiGate;
