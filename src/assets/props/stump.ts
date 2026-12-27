import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { axe, fallen, mossy, toadstools } from "./extras";
import { bouquet, FRESH } from "./greens";
import { rings, woodKnobs, woodLook, woodOf } from "./parts";
import { OUTLINES, rosette } from "../../engine/kit/leaves";
import { BARK, limb } from "../../engine/kit/limb";
import { turn } from "./turn";

const LOOKS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 树桩：顶上锯平露出年轮，脚下几股根撑开 */
export const stump: Asset = {
  id: "stump",
  name: "树桩",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 20,
  staging: { as: ["near", "far"], mood: ["wild", "valley", "camp", "farm", "village"], wide: 0.32, most: 3 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.12,
      max: 0.8,
      step: 0.01,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.18, 0.5],
    },
    {
      t: "num",
      key: "fat",
      name: "多粗",
      min: 0.08,
      max: 0.35,
      step: 0.01,
      at: 0.16,
      u: "米",
      d: 2,
      roam: [0.13, 0.24],
    },
    { t: "num", key: "roots", name: "几股根", min: 3, max: 8, step: 1, at: 5, d: 0, roam: [3.6, 7.4] },
    {
      t: "num",
      key: "spread",
      name: "根撑多开",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1.15,
      u: "倍",
      d: 2,
      roam: [0.6, 1.5],
    },
    {
      t: "sel",
      key: "cut",
      name: "断面",
      at: "flat",
      options: [
        ["flat", "锯平的"],
        ["split", "劈裂的"],
      ],
      roam: ["flat", "flat", "split"],
    },
    { t: "num", key: "rings", name: "几圈年轮", min: 0, max: 7, step: 1, at: 3, d: 0, roam: [2, 5] },
    {
      t: "sel",
      key: "extra",
      name: "长着什么",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["moss", "青苔"],
        ["mushroom", "小蘑菇"],
        ["sprout", "发了新芽"],
        ["flowers", "当中种着花"],
        ["axe", "砍着一把斧头"],
        ["leaf", "落叶"],
      ],
      roam: ["none", "moss", "mushroom", "sprout", "flowers", "axe", "leaf"],
    },
    {
      t: "col",
      key: "pale",
      name: "锯开的面",
      at: "#f3d0a4",
      roam: ["#f3d0a4", "#f3d0a4", "#ecc391", "#ead9bd"],
      tie: "cut",
    },
    {
      t: "col",
      key: "line",
      name: "年轮",
      at: "#dcaa7e",
      roam: ["#dcaa7e", "#dcaa7e", "#cf9468", "#c9ac8a"],
      tie: "cut",
    },
    when("extra", ["flowers"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f0a7b4",
      roam: ["#f0a7b4", "#f3cf7a", "#ec8a72", "#c9a7dc"],
    }),
    ...woodKnobs(BARK),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `stump|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 41 + 13),
          plain = detail === 2,
          H = num(v, "tall") * r.of(0.93, 1.07),
          R = num(v, "fat"),
          roots = num(v, "roots"),
          spread = num(v, "spread"),
          wood = woodOf(v),
          look = woodLook(wood, 0.004, i + 1),
          shade = ink(wood.shade),
          at = plain ? [-0.05, 0.02, 0.4, 1] : [-0.05, 0.02, 0.11, 0.22, 0.36, 0.6, 1],
          long = Array.from({ length: roots }, () => r.of(0.75, 1.25)),
          veer = Array.from({ length: roots }, () => r.of(-0.12, 0.12)),
          lean = [r.of(-0.05, 0.05), r.of(-0.05, 0.05)],
          split = str(v, "cut") === "split",
          rim = turn(
            {
              steps: [
                ...at.map((t, k) => ({ r: R, y: H * t, edge: k === at.length - 1 ? 0.007 : 0 })),
                { r: R * 0.89, y: H },
              ],
              sides: roots * 3,
              rib: 0.004,
              wobble: 0.02,
              /* 每股根三道棱：两道夹着根背，一道在两股根中间的沟里 */
              bend: (p, k, j) => {
                const n = Math.floor(j / 3),
                  part = j % 3,
                  t = Math.max(0, at[Math.min(k, at.length - 1)]),
                  low = Math.exp(-((t / 0.3) ** 1.15)),
                  half = 0.167 - 0.06 * low,
                  a =
                    ((n + 0.5 + (part === 0 ? -half : part === 1 ? half : 0.5)) / roots) * Math.PI * 2 +
                    veer[n] * (part === 2 ? 0 : low + 0.3),
                  out =
                    (part === 2 ? 0.93 + 0.1 * low * spread : 1.03 + 0.95 * low * spread * long[n]) +
                    (r.at(j * 7 + k) - 0.5) * 0.04,
                  rim = k >= at.length ? 0.89 : 1,
                  /* 根背往外躺：越靠外越低 */
                  drop = part === 2 ? 0 : -low * 0.02,
                  /* 劈裂的：一圈高高低低，有一边翘着尖茬 */
                  tear =
                    split && t > 0.9
                      ? 0.02 +
                        R *
                          (0.85 * Math.max(0, Math.cos(a + 1.9)) ** 3 +
                            0.3 * r.at(n * 5 + part + 200) * (0.4 + Math.max(0, Math.cos(a + 1.9))))
                      : 0;
                p.set(
                  Math.cos(a) * R * out * rim + lean[0] * t * R * 2,
                  p.y + drop + tear + lean[0] * Math.cos(a) * R * t * 1.2,
                  Math.sin(a) * R * out * rim + lean[1] * t * R * 2,
                );
              },
              face: (n, p, luck) =>
                blend(look.face(n, p, luck), shade, (1 - smooth(0, H * 0.5, p.y)) * 0.25).multiplyScalar(
                  0.92 + luck * 0.14,
                ),
              edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(wood.base), p.y > H * 0.95 ? 0 : 0.45),
              /* 沟里的棱是暗的，根背上的棱才亮 */
              ribInk: (j, c) => (j % 3 === 2 ? blend(shade, c, 0.12) : c),
              open: (p) => 0.62 + 0.38 * smooth(0, 0.09, p.y),
              stuff: "wood",
              round: 0.22,
              stave: true,
              seed: i * 5 + 2,
              detail,
            },
            l.solid,
          ).at(-1)!;
        rings(
          rim.toReversed(),
          new T.Vector3(-lean[0] * 0.6, 1, 0).normalize(),
          { pale: str(v, "pale"), line: str(v, "line"), count: plain ? 1 : num(v, "rings"), seed: i + 5 },
          l.solid,
        );
        /* 顶是斜的：桌面上每一点有多高 */
        const extra = str(v, "extra"),
          up = (x: number, z: number) => {
            const k = Math.max(0.0001, Math.hypot(x, z)),
              e = rim.reduce((b, p) =>
                (p.x * x + p.z * z) / Math.hypot(p.x, p.z) > (b.x * x + b.z * z) / Math.hypot(b.x, b.z)
                  ? p
                  : b,
              ),
              mid = rim.reduce((q, p) => q + p.y, 0) / rim.length;
            return mid + (e.y - mid) * Math.min(1, k / Math.hypot(e.x, e.z));
          };
        if (extra === "moss") {
          mossy(l.solid, {
            at: [-R * 0.25, up(-R * 0.25, R * 0.5) + 0.002, R * 0.6],
            front: R * 0.95,
            size: [R * 0.62, R * 0.5],
            seed: i + 3,
            detail,
          });
        } else if (extra === "mushroom") {
          /* 从两股根中间长出来的一簇，桌面边上再一朵 */
          const a = ((2 + 0.99) / roots) * Math.PI * 2;
          toadstools(l.solid, place([Math.cos(a) * R * 1.45, -0.004, Math.sin(a) * R * 1.45]), {
            tall: 0.15,
            colour: ["#d9735c", "#e8b45c", "#b98a66", "#d9735c"][i],
            count: 3,
            seed: i + 2,
            detail,
            spots: i % 3 === 0,
          });
          const [x, z] = [R * 0.5 * (i % 2 ? -1 : 1), R * 0.35];
          toadstools(l.solid, place([x, up(x, z), z]), {
            tall: 0.1,
            colour: ["#d9735c", "#e8b45c", "#b98a66", "#d9735c"][i],
            count: 2,
            seed: i + 7,
            detail,
            spots: i % 3 === 0,
          });
        } else if (extra === "sprout")
          /* 老桩发新枝：边上抽出两根嫩条 */
          for (const [a, k] of [[0.9, 1], [2.1, 0.68], ...(plain ? [] : [[1.4, 0.45]])]) {
            const from = vec(Math.cos(a) * R * 0.9, H * 0.94, Math.sin(a) * R * 0.9),
              tip = from.clone().add(vec(Math.cos(a) * 0.05 * k, 0.24 * k, Math.sin(a) * 0.05 * k));
            limb(
              {
                path: [
                  from,
                  from
                    .clone()
                    .lerp(tip, 0.5)
                    .add(vec(Math.cos(a) * 0.014, 0, Math.sin(a) * 0.014)),
                  tip,
                ],
                radius: (t) => 0.0085 * (1 - 0.5 * t),
                around: plain ? 3 : 5,
                rows: plain ? 2 : 5,
                colours: { base: "#93a35c", light: "#b9c67c", shade: "#6f7f4e" },
              },
              l.solid,
            );
            for (const [t, size] of [
              [0.45, 0.06],
              [0.75, 0.066],
              [1, 0.07],
            ])
              rosette(
                l.leafy,
                {
                  at: from.clone().lerp(tip, t),
                  dir: vec(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(),
                  lit: 0.45 + t * 0.4,
                  size: size * (0.7 + 0.3 * k),
                  seed: i * 5 + Math.round(t * 20),
                },
                {
                  shape: {
                    outline: OUTLINES.spoon,
                    length: 1,
                    half: 0.3,
                    rise: 0.05,
                    curl: 0.12,
                    sweep: 0,
                    rows: plain ? 2 : 4,
                  },
                  leaves: t === 1 ? 4 : 3,
                  open: 0.62,
                  ink: FRESH,
                  puff: vec(0, 1, 0),
                  sway: 0.5,
                },
              );
          }
        else if (extra === "flowers")
          bouquet(
            {
              at: vec(lean[0] * R * 2, H + 0.0, lean[1] * R * 2),
              size: [R * 0.92, R * 0.78, R * 0.92],
              leaf: 0.115,
              count: plain ? 9 : 15,
              blooms: plain ? 4 : 7,
              bloom: str(v, "bloom"),
              seed: i * 3 + 4,
              detail,
            },
            l,
          );
        else if (extra === "axe")
          axe(
            l.solid,
            place([-R * 0.1, up(-R * 0.1, R * 0.1) - 0.004, R * 0.1], i % 2 ? 0.6 : 2.5, 1, 0, 0.35),
            1.15,
            detail,
            i,
          );
        else if (extra === "leaf")
          for (const [x, z, a, k] of [
            [0.1, 0.2, 0.6, 0.1],
            [-0.45, -0.1, 2.5, 0.08],
            [0.35, -0.4, 4.2, 0.075],
          ])
            fallen(l, place([x * R, up(x * R, z * R) + 0.002, z * R], a + i), k, i + Math.round(a), detail);
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 37 + 1),
      [x, z] = site.points[0],
      s = site.r / 0.4,
      R = num(v, "fat") * s,
      foot = R * (1 + 0.55 * num(v, "spread"));
    return {
      puts: [
        {
          piece: site.seed % LOOKS,
          /* 顶上有东西的，别转到背面去 */
          m: place([x, -0.005, z], site.yaw + (r() - 0.5) * (str(v, "extra") === "none" ? 6.28 : 0.9), s),
          tint: r.of(0.94, 1.06),
        },
      ],
      feet: [{ x, z, rx: foot, rz: foot, lush: 0.1, bare: 0.05 * s, dark: 0.5 }],
      blocks: [
        { t: "post", x, z, r: R * 1.1, top: num(v, "tall") * s },
        { t: "slab", x, z, rx: R, rz: R, yaw: 0, top: num(v, "tall") * s },
      ],
    };
  },
};

export default rooted(stump);
