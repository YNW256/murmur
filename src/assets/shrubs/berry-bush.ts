import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { Crown, dome, scatter } from "../trees/parts/crown";
import { slider } from "../trees/parts/stand";
import { hemLeaves, SPOON, TWIG, twig, wider } from "./bushy";
import { stalk } from "./arrange";
import { Curve } from "../../engine/kit/curve";
import { dyes, GREENS, inkKnobs, inkOf, kinds, settle } from "./common";
import { spun } from "./petals";

/** 一颗果子：圆的（蓝莓、醋栗），顶上一小圈萼；或者一粒粒小珠挤成的（树莓） */
const berry = (
  into: Leafy,
  o: {
    at: T.Vector3;
    /** 果脐朝哪 */ dir: T.Vector3;
    size: number;
    colour: T.Color;
    knobbly: boolean;
    detail: Detail;
    hub: T.Vector3;
    luck: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    shine = blend(o.colour, dye("#fff4ee"), 0.42),
    deep = blend(o.colour, dye("#3b3160"), 0.32),
    line: [number, number][] = far
      ? [
          [0, 0],
          [1, 0.95],
          [0, 1.9],
        ]
      : o.detail
        ? [
            [0, 0],
            [0.96, 0.62],
            [0.84, 1.42],
            [0, 1.86],
          ]
        : o.knobbly
          ? [
              [0.3, 0],
              [0.92, 0.42],
              [0.98, 0.98],
              [0.72, 1.56],
              [0, 1.95],
            ]
          : [
              [0, 0],
              [0.88, 0.45],
              [0.94, 1.3],
              [0.34, 1.84],
            ];
  spun(into, {
    at: o.at,
    dir: o.dir,
    hub: o.hub,
    luck: o.luck,
    sway: 0.9,
    line: line.map(([f, h]) => [f * S, h * S]),
    around: [o.knobbly ? 8 : 6, 5, 4][o.detail],
    /* 树莓：一圈圈鼓包，上下错开 */
    frill: (i, a) => (o.knobbly && !o.detail && i < 4 ? [1 + 0.1 * Math.cos(a * 8 + i * 3.14), 0] : [1, 0]),
    ink: (i, a, up) => {
      const c = blend(blend(deep, o.colour, smooth(-0.8, 0.3, up)), shine, smooth(0.35, 1, up) * 0.6);
      if (o.knobbly) return c.multiplyScalar(1 + 0.09 * Math.cos(a * 4 + i * 3.14));
      /* 果脐那一圈深一点 */
      return i === line.length - 1 && !far ? blend(c, deep, 0.7) : c;
    },
    own: 0.7,
  });
};

/** 浆果丛：几根长枝弯着往外垂，枝下挂满一串串果子，有的熟透了，有的还青着 */
export const berryBush: Asset = {
  id: "berry-bush",
  name: "浆果丛",
  group: "shrub",
  place: "point",
  span: 0.45,
  looks: 6,
  plain: 20,
  styles: [
    {
      name: "树莓",
      values: { kind: "rasp", red: "#dc5058", raw: "#ecc7a0", each: 2, berry: 1.35, ripe: 0.8 },
      wild: 35,
    },
    {
      name: "醋栗",
      values: { kind: "string", red: "#e0585a", raw: "#e8dca2", each: 5, berry: 0.88 },
      wild: 45,
    },
  ],
  staging: { as: ["far", "near"], mood: ["farm", "wild", "village", "camp", "garden"], wide: 0.46, most: 3 },
  habit: {
    give: 4,
    hz: 1.5,
    hush: 0.12,
    rustle: 0.9,
    soft: true,
    wood: { flex: 0.1, hz: 3.8, hush: 0.24, take: 0.4, shape: 1.1 },
    litter: [
      { kind: "fruit", many: 2, size: 0.03, inks: (v) => [str(v, "red")], need: "bunches" },
      { kind: "leaf", many: 2, size: 0.07, inks: (v) => [str(v, "main")] },
    ],
  },
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "哪一种果子",
      at: "blue",
      options: [
        ["blue", "蓝莓"],
        ["rasp", "树莓"],
        ["string", "醋栗"],
      ],
    },
    slider("arms", "几根长枝", 0, 14, 6, { step: 1, d: 0, roam: [4, 8] }),
    slider("high", "多高", 0.36, 1.1, 0.64, { u: "米", roam: [0.5, 0.84] }),
    slider("wide", "张得多开", 0.2, 0.8, 0.46, { step: 0.02, u: "米", roam: [0.36, 0.56] }),
    slider("bunches", "几簇果子", 0, 40, 16, { step: 1, d: 0, roam: [10, 19] }),
    slider("each", "一簇几颗", 1, 9, 4, { step: 1, d: 0, roam: [2, 6] }),
    slider("berry", "果子多大", 0.5, 2, 1, { u: "倍", roam: [0.88, 1.2] }),
    slider("ripe", "熟了几成", 0, 1, 0.75, { roam: [0.45, 1] }),
    slider("leaf", "叶子多大", 0.6, 1.5, 1, { u: "倍", roam: [0.86, 1.2] }),
    ...dyes(
      "berry",
      [
        ["red", "熟的果子"],
        ["raw", "没熟的果子"],
      ],
      ["#5a6cb8", "#c9b0c4"],
      [
        /* 红、紫黑、金黄 */
        ["#dc4f56", "#e6d08a"],
        ["#6d4a8c", "#d98a92"],
        ["#f0a648", "#d3d688"],
      ],
    ),
    ...inkKnobs({ deep: "#3a7e5a", main: "#69a95e", light: "#b0d478" }, [
      GREENS.cool,
      GREENS.fresh,
      GREENS.dark,
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `berry-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 263 + 101),
          ink = inkOf(v),
          far = detail === 2,
          H = num(v, "high"),
          W = num(v, "wide"),
          size = 0.12 * num(v, "leaf"),
          form = wider(SPOON, { plump: 0.95 }),
          mid = new T.Vector3(0, H * 0.4, 0),
          crown = new Crown(l.leafy, detail, ink, 0.6),
          turn = r() * 6.28,
          kind = str(v, "kind"),
          arms = num(v, "arms"),
          canes: { curve: Curve; hub: T.Vector3; out: T.Vector3; luck: number }[] = [];
        dome(crown, {
          at: mid,
          R: W * 0.8,
          squash: (H * 0.5) / (W * 0.8),
          form,
          shellForm: { ...form, grain: 4 },
          leaf: size,
          shell: Math.round(168 / num(v, "leaf") ** 1.4),
          stars: 8,
          low: -0.62,
          seed: i * 43 + 11,
          hem: 12,
          pith: 0.7,
          lit: -0.02,
        });
        for (let k = 0; k < arms; k++) {
          const a = turn + ((k + r.of(-0.25, 0.25)) / arms) * 6.283,
            lead = k % 3 === 0,
            d = W * (lead ? 0.72 : r.of(0.94, 1.12)),
            y = H * (lead ? r.of(1, 1.12) : r.of(0.72, 0.92)),
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
            path = [
              out
                .clone()
                .multiplyScalar(0.06)
                .setY(H * 0.1),
              out
                .clone()
                .multiplyScalar(d * 0.5)
                .setY(y * 0.76),
              out
                .clone()
                .multiplyScalar(d * 0.86)
                .setY(y),
              out
                .clone()
                .multiplyScalar(d * 1.16)
                .setY(y * 0.84),
            ];
          canes.push({ curve: new Curve(path), hub: path[3].clone().multiplyScalar(0.7), out, luck: r() });
          twig(crown, {
            path,
            pairs: 3,
            from: 0.4,
            size: size * 0.92,
            form: { ...TWIG, half: 0.36, grain: 2 },
            lit: [0.5, 0.86],
            face: out.clone().setY(1.1).normalize(),
            mid,
            thick: 0.009,
            ink,
            seed: i * 17 + k,
          });
        }
        crown.bake();
        const red = dye(str(v, "red")),
          raw = dye(str(v, "raw")),
          S = 0.0235 * num(v, "berry");
        /* 一簇簇挂在哪：先挂满长枝的梢头，剩下的匀匀地挂在身子外面 */
        const total = num(v, "bunches"),
          spots = [
            ...canes.flatMap(({ curve, hub, out, luck }) =>
              [0.72, 0.97].map((t) => ({ root: curve.getPointAt(t), hub, out, luck })),
            ),
            ...scatter(Math.max(0, total - canes.length * 2), 0.8, -0.25, i * 53 + 7).map((dir) => {
              const root = mid.clone().addScaledVector(dir, crown.reach(mid, dir, S * 2.4) * 1.02);
              return { root, hub: root, out: new T.Vector3(dir.x, 0, dir.z).normalize(), luck: r() };
            }),
          ].slice(0, total);
        spots.forEach(({ root, hub, out, luck }, k) => {
          {
            const r = dice(i * 263 + k * 31 + 800),
              side = out.clone(),
              n = Math.max(1, Math.round(num(v, "each") * (far ? 0.4 : 1)));
            /* 醋栗是一长串往下挂，别的挤成一小把 */
            const string = kind === "string",
              drop = S * (string ? 1.65 * n + 1 : 2.2);
            if (!far)
              stalk(l.leafy, {
                path: [
                  root,
                  root
                    .clone()
                    .addScaledVector(side, S)
                    .add(new T.Vector3(0, -drop * 0.4, 0)),
                  root
                    .clone()
                    .addScaledVector(side, S * 1.4)
                    .add(new T.Vector3(0, -drop, 0)),
                ],
                radius: () => 0.0028,
                low: ink.main,
                high: ink.light,
                rows: 2,
                around: 3,
                hub,
                sway: 0.9,
                luck,
              });
            for (let h = 0; h < n; h++) {
              const b = h * 2.39996 + r() * 0.5,
                /* 一串里上面的先熟 */
                ready = string ? h / n < num(v, "ripe") * 1.1 : r() < num(v, "ripe"),
                c = ready ? red.clone() : blend(raw, red, r.of(0, 0.35)),
                away = new T.Vector3(Math.cos(b), 0, Math.sin(b)),
                at = root
                  .clone()
                  .addScaledVector(side, S * 1.3)
                  .add(
                    string
                      ? new T.Vector3(away.x * S * 0.7, -S * (1.2 + 1.65 * h), away.z * S * 0.7)
                      : new T.Vector3(
                          away.x * S * (n > 1 ? 1.15 : 0),
                          -drop * (0.62 + 0.3 * ((h * 0.618) % 1)),
                          away.z * S * (n > 1 ? 1.15 : 0),
                        ),
                  ),
                dir = away.clone().multiplyScalar(0.4).setY(-1).normalize();
              berry(l.leafy, {
                at,
                dir,
                size: S * r.of(0.88, 1.12) * (far ? 1.7 : 1) * (string ? 1 - 0.05 * h : 1),
                colour: c.multiplyScalar(r.of(0.94, 1.06)),
                knobbly: kind === "rasp",
                detail,
                hub,
                luck,
              });
            }
          }
        });
        hemLeaves(crown, W * 0.8, i * 5 + 2, ink);
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.45,
      foot: num(v, "wide") * 0.62,
      bare: 0.07,
      lush: -0.5,
      stem: { r: 0.07, top: num(v, "high") * 0.7 },
    }),
};

export default berryBush;
