import * as T from "three";
import { blend, dice, ink, lump, place, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Detail } from "../../engine/things/types";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { hue, metres, pick } from "./dials";
import { cushion } from "./extras";
import { heap, loadOptions, type Load } from "./goods";
import { paintOf } from "./parts";
import { rooted } from "./rooted";
import { limb } from "../../engine/kit/limb";
import { bail, woven } from "./woven";

const HOLDS = ["fruit", "bread", "flowers", "pumpkin", "carrot", "potato", "cabbage"] as const;
/** 篮子的几种：圆提篮、带盖的方盒子、敞口大筐、又扁又宽的托盘 */
type Kind = "tote" | "hamper" | "tub" | "tray";
/** 衬在里头、翻出来搭在口沿上的格子布 */
const lining = (
  into: Solid,
  r: number,
  y: number,
  cloth: string,
  long: number,
  seed: number,
  detail: Detail,
) => {
  const c = ink(cloth),
    white = ink("#fdf3e0"),
    n = detail === 2 ? 10 : 28,
    one = new Solid(),
    rows: [number, number, number][] = [
      [r * 0.9, y - 0.03, 0],
      [r * 1.02, y + 0.012, 0],
      [r * 1.12, y + 0.004, 0.2],
      [r * 1.17, y - 0.035, 0.7],
      [r * 1.19, y - 0.075, 1],
    ],
    at = (k: number, j: number) => {
      const a = (j / n) * Math.PI * 2,
        [far, h, loose] = rows[k],
        wave = Math.cos(a * 7 + seed) * loose;
      return vec(
        Math.sin(a) * far * (1 + 0.05 * wave),
        h - 0.012 * wave,
        Math.cos(a) * far * (1 + 0.05 * wave),
      );
    };
  for (let k = 0; k + 1 < rows.length; k++)
    for (let j = 0; j < n; j++) {
      const q = [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)],
        N = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize();
      if (N.dot(vec(q[0].x, k < 2 ? 1 : 0.2, q[0].z)) < 0) N.negate();
      const kind = (Math.floor(j / 2) % 2) + (k % 2),
        own = detail === 2 ? blend(white, c, 0.5) : kind === 2 ? c : kind ? blend(white, c, 0.5) : white,
        ids = q.map((p) =>
          one.put({ p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: own, skin: [p.x, p.z] }, "plaster", 5),
        );
      one.quad(ids[0], ids[3], ids[2], ids[1]);
    }
  into.add(one, new T.Matrix4().makeScale(long, 1, 1));
};

/** 篮子：圆提篮、带盖的、敞口大筐、扁托盘，装着各样东西 */
const basket: Asset = {
  id: "basket",
  name: "篮子",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 11,
  sways: true,
  habit: { give: 0.85, hz: 5.2, hush: 0.22, rustle: 0.5, stiff: true },
  staging: {
    as: ["near"],
    mood: ["garden", "farm", "village", "camp", "festival", "town"],
    wide: 0.25,
    most: 3,
  },
  knobs: [
    pick("kind", "哪种篮子", { tote: "圆提篮", hamper: "带盖的", tub: "敞口大筐", tray: "扁托盘" }),
    metres("fat", "篮子多大", [0.09, 0.28], 0.16, [0.14, 0.19]),
    metres("tall", "篮子多深", [0.08, 0.34], 0.19, [0.16, 0.24]),
    pick<Load>(
      "load",
      "装着",
      { ...Object.fromEntries(loadOptions([...HOLDS])), none: "空的" } as Record<Load, string>,
      [...HOLDS],
    ),
    pick("cloth", "衬布", { none: "没有", lining: "衬着格子布" }),
    hue("cane", "藤条", ["#dcae7c", "#dcae7c", "#c08d62", "#e8cf9f", "#b3a18a"], "cane"),
    hue("rim", "边和提手", ["#b98a5e", "#8f6a4c", "#93694a", "#c89a66", "#8a7a68"], "cane"),
    when("cloth", ["lining"], hue("fabric", "格子布", ["#d98b76", "#8fb0a6", "#92a9c0", "#e2b766"])),
    hue("fruit", "果子", ["#de6350", "#e9a13f", "#a9bf55"]),
    when("load", ["flowers"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"])),
  ],
  pieces: (v) =>
    looks("basket", v, (l, i, detail) => {
      const into = l.solid,
        kind = str(v, "kind") as Kind,
        R = num(v, "fat"),
        H0 = num(v, "tall"),
        H = kind === "tray" ? H0 * 0.42 : kind === "tub" ? H0 * 1.12 : H0,
        long = kind === "hamper" ? 1.34 : kind === "tray" ? 1.42 : kind === "tote" ? 1.12 : 1,
        rim = paintOf(str(v, "rim")),
        load = str(v, "load") as Load,
        line: [number, number][] =
          kind === "tub"
            ? [
                [R * 0.72, 0],
                [R * 0.98, H * 0.5],
                [R * 1.1, H],
              ]
            : kind === "hamper"
              ? [
                  [R * 0.9, 0],
                  [R * 0.98, H * 0.5],
                  [R * 0.98, H],
                ]
              : kind === "tray"
                ? [
                    [R * 0.88, 0],
                    [R * 1.12, H],
                  ]
                : [
                    [R * 0.78, 0],
                    [R * 1.02, H * 0.46],
                    [R * 0.98, H],
                  ],
        { mouth, high } = woven(into, {
          line,
          rows: Math.max(2, Math.round(H / 0.042)),
          sides: kind === "tray" ? 20 : 18,
          base: str(v, "cane"),
          rim,
          long,
          seed: i,
          detail,
          inside: true,
        });
      if (str(v, "cloth") === "lining" && kind !== "hamper")
        lining(into, line.at(-1)![0], H, str(v, "fabric"), long, i, detail);
      /* 垫底的一片，缝里望不穿 */
      const floor = load === "none" ? 0.012 : Math.max(0.012, H - 0.075),
        dim = blend(ink(str(v, "cane")), ink("#5d4438"), 0.45),
        n = detail === 2 ? 8 : 14,
        hub = into.put({ p: [0, floor, 0], n: [0, 1, 0], ink: dim, skin: [0, 0], open: 0.6 }, "plaster", 6),
        ring = Array.from({ length: n }, (_, j) => {
          const a = (j / n) * Math.PI * 2;
          return into.put(
            {
              p: [Math.sin(a) * mouth * 0.98 * long, floor, Math.cos(a) * mouth * 0.98],
              n: [0, 1, 0],
              ink: dim,
              skin: [0, 0],
              open: 0.6,
            },
            "plaster",
            6,
          );
        });
      for (let j = 0; j < n; j++) into.tri(hub, ring[j], ring[(j + 1) % n]);
      if (load !== "none")
        heap(
          l,
          load,
          { L: mouth * 1.62 * long, W: mouth * 1.56, y: H + (kind === "tray" ? 0.022 : 0.004) },
          {
            seed: i + 3,
            detail: detail === 0 && load !== "fruit" ? 0 : detail,
            fruit: str(v, "fruit"),
            bloom: str(v, "bloom"),
          },
        );
      if (kind === "tote")
        bail(into, {
          r: R * 0.99 * long,
          y: H - 0.012,
          up: R * 1.42,
          thick: 0.0135,
          colours: rim,
          seed: i,
          detail,
        });
      else if (kind === "tub" || kind === "tray")
        /* 两边各一只小耳朵 */
        for (const s of [1, -1]) {
          const x = s * line.at(-1)![0] * long,
            w = R * 0.34,
            out = kind === "tray" ? 0.03 : 0.012;
          limb(
            {
              path: [
                vec(x - s * 0.004, H - 0.01, -w),
                vec(x + s * out, H + 0.045, -w * 0.8),
                vec(x + s * out, H + 0.045, w * 0.8),
                vec(x - s * 0.004, H - 0.01, w),
              ],
              radius: () => 0.0105,
              around: detail === 2 ? 4 : 6,
              rows: detail ? 5 : 11,
              colours: rim,
            },
            into,
          );
        }
      else {
        /* 盖子：编的一片，一头掀着，靠后头的铰链 */
        const lid = lump();
        woven(lid.solid, {
          line: [
            [R * 1.0, 0],
            [R * 0.86, 0.03],
          ],
          rows: 1,
          sides: 18,
          base: str(v, "cane"),
          rim,
          long,
          seed: i + 5,
          detail,
          fat: 0.01,
        });
        const c = blend(ink(str(v, "cane")), ink("#fff0cf"), 0.25),
          mid = lid.solid.put({ p: [0, 0.046, 0], n: [0, 1, 0], ink: c, skin: [0, 0] }, "plaster", 6),
          m2 = detail === 2 ? 8 : 18,
          edge = Array.from({ length: m2 }, (_, j) => {
            const a = (j / m2) * Math.PI * 2;
            return lid.solid.put(
              {
                p: [Math.sin(a) * R * 0.86 * long, 0.034, Math.cos(a) * R * 0.86],
                n: [0, 1, 0],
                ink: j % 2 ? c : blend(c, ink("#8a6248"), 0.25),
                skin: [0, 0],
              },
              "plaster",
              6,
            );
          });
        for (let j = 0; j < m2; j++) lid.solid.tri(mid, edge[j], edge[(j + 1) % m2]);
        /* 掀开以后看见的是盖子里面 */
        const under = [0.98, 0].map((k) =>
          Array.from({ length: m2 }, (_, j) => {
            const a = (j / m2) * Math.PI * 2;
            return lid.solid.put(
              {
                p: [Math.sin(a) * R * k * long, 0.012, Math.cos(a) * R * k],
                n: [0, -1, 0],
                ink: blend(j % 2 ? c : blend(c, ink("#8a6248"), 0.3), ink("#6d4c3c"), 0.18),
                skin: [0, 0],
              },
              "plaster",
              6,
            );
          }),
        );
        for (let j = 0; j < m2; j++) lid.solid.tri(under[1][j], under[0][(j + 1) % m2], under[0][j]);
        const wide = load === "none" ? 0.12 : load === "bread" || load === "flowers" ? 1.35 : 0.85;
        into.add(
          lid.solid,
          place([0, high - 0.006, -R * 0.95], 0, 1, -wide).multiply(place([0, 0, R * 0.95])),
        );
        bail(
          into,
          { r: R * 0.5, y: H * 0.55, up: 0.09, thick: 0.0095, colours: rim, seed: i + 2, detail },
          place([0, 0, R * 1.0], 0, 1, 0.5),
        );
        if (str(v, "cloth") === "lining" && detail < 2)
          /* 盖子底下掖着一角布 */
          cushion(into, place([R * 0.5, H - 0.006, R * 0.62], 0.5, 1, 0.32), {
            w: R * 0.95,
            d: R * 0.8,
            h: 0.03,
            colour: str(v, "fabric"),
            stripe: "#fdf3e0",
            detail,
            seed: i,
          });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 61 + 9),
      R = num(v, "fat"),
      kind = str(v, "kind"),
      long = kind === "hamper" ? 1.34 : kind === "tray" ? 1.42 : 1.1,
      H = num(v, "tall") * (kind === "tray" ? 0.42 : 1);
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], r.of(-0.25, 0.25)),
          lie: true,
          tint: r.of(0.97, 1.04),
        },
      ],
      feet: [{ x: 0, z: 0, rx: R * long * 0.88, rz: R * 0.88, bare: 0.075, dark: 0.5 }],
      blocks: [{ t: "post", x: 0, z: 0, r: R * 1.05, top: H }],
    });
  },
};

export default rooted(basket);
