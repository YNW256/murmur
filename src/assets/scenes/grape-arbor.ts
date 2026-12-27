import { rooted } from "../props/rooted";
import * as T from "three";
import { dice, ink, blend, place, smooth, type Lump } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { timber } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { berry, cropInk, palm, tendril, VINE_STEM } from "./crops";
import { LOOKS, looks, pole, stand, vec } from "./common";
import { choice, hamper, roam, suit, woods } from "./trinkets";
import { stone } from "../../engine/kit/stone";

const SPAN = 0.8;

/** 一串葡萄：上面宽、往下收成一个尖，一颗压着一颗 */
const bunch = (l: Lump, at: T.Vector3, k: number, colour_: string, seed: number, detail: Detail) => {
  const r = dice(seed),
    R = 0.021 * k,
    rows = detail === 2 ? [1, 3, 2, 1] : [3, 5, 4, 3, 1],
    base = ink(colour_),
    cool = "#" + blend(base, ink("#7a78b4"), 0.22).getHexString(),
    warm = "#" + blend(base, ink("#c98aa8"), 0.25).getHexString(),
    /* 远处颗数少，一颗就大一点、挤紧一点，还是一整串 */ fat = detail === 2 ? 1.75 : 1,
    snug = detail === 2 ? 0.72 : 1;
  limb(
    {
      path: [
        at.clone().add(vec(0, 0.07 * k, 0)),
        at.clone().add(vec(0.004, 0.02 * k, 0)),
        at.clone().add(vec(0, -0.03 * k, 0)),
      ],
      radius: () => 0.005 * k,
      around: 4,
      rows: 2,
      colours: VINE_STEM,
      stuff: "plaster",
    },
    l.solid,
  );
  let y = at.y;
  rows.forEach((n, i) => {
    const far = n === 1 ? 0 : R * [1.25, 1.75, 1.45, 1.1][Math.min(3, i)] * fat * snug;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 6.283 + i * 0.7 + r() * 0.3;
      berry(l.solid, {
        at: [at.x + Math.sin(a) * far, y + r.of(-0.004, 0.004) * k, at.z + Math.cos(a) * far],
        r: R * r.of(0.92, 1.1) * fat,
        colour: [colour_, cool, warm][(i + j) % 3],
        seed: seed + i * 9 + j,
        detail,
        squash: 1,
      });
    }
    y -= R * 1.45 * fat * snug;
  });
};

/** 葡萄架：四根柱子顶着横条，藤爬上去铺成一片，垂下几串葡萄 */
export const grapeArbor: Asset = {
  id: "grape-arbor",
  name: "葡萄架",
  group: "fence",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "roof",
      "架顶",
      "flat",
      [
        ["flat", "平的"],
        ["arch", "拱起来的"],
        ["lean", "往后斜的"],
      ],
      ["flat", "arch", "lean", "flat"],
    ),
    choice(
      "post",
      "柱子",
      "wood",
      [
        ["wood", "方木"],
        ["stone", "石砌的墩子"],
        ["paint", "刷白漆"],
      ],
      ["wood", "stone", "paint", "wood"],
    ),
    roam(metres("tall", "多高", 0.6, 1.8, 1, 0.02), [0.88, 1.16]),
    roam(metres("wide", "多宽", 0.6, 2.6, 1.1, 0.05), [0.9, 1.45]),
    roam(metres("deep", "多深", 0.3, 1.6, 0.6, 0.02), [0.5, 0.8]),
    roam(metres("thick", "木头多粗", 0.05, 0.16, 0.1, 0.005), [0.075, 0.115]),
    roam(count("bars", "几根横条", 2, 12, 5), [4, 7]),
    {
      t: "num",
      key: "leaves",
      name: "叶子多密",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.4, 1.1],
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.95, 1.2],
    },
    roam(count("bunches", "几串葡萄", 0, 16, 6), [3, 9]),
    {
      t: "num",
      key: "grape",
      name: "葡萄多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1.25,
      u: "倍",
      d: 2,
      roam: 0.2,
    },
    choice(
      "under",
      "架子底下",
      "none",
      [
        ["none", "空着"],
        ["bench", "一条长凳"],
        ["basket", "一筐葡萄"],
        ["table", "小桌和两只凳"],
      ],
      ["none", "bench", "basket", "table"],
    ),
    roam(colour("fruit", "葡萄", "#9a7ba8"), ["#a9bf66", "#9a7ba8", "#b8586c", "#9a7ba8", "#6d79ad"]),
    ...suit(
      "leaf:1:0",
      [["#82b957"], ["#82b957"], ["#9cba55"], ["#6fae68"], ["#d49a52"]],
      colour("green", "叶子", "#82b957"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462")),
  ],
  pieces: (v) =>
    looks("grape-arbor", v, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 79 + 31),
        plain = detail === 2,
        H = num(v, "tall"),
        W = num(v, "wide") / 2,
        D = num(v, "deep") / 2,
        K = num(v, "thick"),
        post = str(v, "post"),
        wood = woodInk(post === "paint" ? "#efe3cf" : str(v, "wood")),
        green = cropInk(str(v, "green")),
        top = H - K * 1.05,
        /* 架顶在 (x, z) 处比平的高多少 */
        arch = str(v, "roof"),
        hump = (x: number, z: number) =>
          arch === "arch"
            ? 0.2 * Math.max(0, 1 - (x / (W + 0.13)) ** 2)
            : arch === "lean"
              ? (z / D) * 0.085
              : 0,
        bevel = plain ? 0.003 : 0.0095;
      for (const x of [1, -1])
        for (const z of [1, -1]) {
          if (post === "stone") {
            /* 石砌的墩子：几块石头摞到半腰，上面接木柱 */
            const stoneTop = top * 0.52,
              m = plain ? 2 : 4;
            for (let q = 0; q < m; q++) {
              const h = (stoneTop + 0.06) / m;
              into.add(
                stone({
                  size: [K * 0.92 * r.of(0.95, 1.06), h * 1.12, K * 0.92 * r.of(0.95, 1.06)],
                  cuts: plain ? 6 : 9,
                  uneven: 0.22,
                  seed: i * 30 + q * 5 + x + z * 2,
                  sunk: 0.42,
                  flatTop: 0.42,
                }),
                place([x * W, -0.06 + h * q, z * D], r.of(-0.1, 0.1)),
              );
            }
          }
          timber(
            into,
            [vec(x * W, -0.12, z * D), vec(x * W + r.of(-0.012, 0.012), top + hump(x * W, z * D), z * D)],
            {
              wide: K,
              tall: K,
              colours: wood,
              seed: i * 6 + x + z * 2 + 4,
              bevel,
            },
          );
          /* 柱头的斜撑 */
          if (!plain)
            timber(
              into,
              [
                vec(x * (W - K * 0.2), top - 0.17 + hump(x * W, z * D), z * D),
                vec(x * (W - 0.17), top - K * 0.1 + hump(x * (W - 0.17), z * D), z * D),
              ],
              { wide: K * 0.5, tall: K * 0.5, colours: wood, seed: i * 6 + x + z + 20, bevel: 0.006 },
            );
        }
      /* 两根长梁，上面横着搭一排条子 */
      for (const z of [1, -1])
        timber(
          into,
          Array.from({ length: arch === "arch" ? 9 : 2 }, (_, q, m = arch === "arch" ? 8 : 1) => {
            const x = (q / m - 0.5) * 2 * (W + 0.13);
            return vec(x, top + K * 0.36 + hump(x, z * D), z * D);
          }),
          {
            wide: K * 0.8,
            tall: K * 0.8,
            colours: wood,
            seed: i * 6 + z + 30,
            bevel,
          },
        );
      const n = num(v, "bars"),
        /** 每根横条在哪 */ barAt = Array.from(
          { length: n },
          (_, k) => -W - 0.02 + ((W * 2 + 0.04) * (k + 0.5)) / n + r.of(-0.012, 0.012),
        );
      barAt.forEach((x, k) =>
        timber(
          into,
          [
            vec(x + r.of(-0.012, 0.012), top + K * 1.02 + hump(x, -D - 0.12), -D - 0.12),
            vec(x, top + K * 1.02 + hump(x, D + 0.12), D + 0.12),
          ],
          {
            wide: K * 0.58,
            tall: K * 0.58,
            colours: wood,
            seed: i * 6 + k + 40,
            bevel: plain ? 0.002 : 0.007,
          },
        ),
      );
      const many = num(v, "leaves");
      /* 藤：绕着柱子上去，到顶上接着绕长梁，再拐到一根横条上绕过去。一路都贴着木头 */
      const roofY = top + K * 1.31,
        fat = 0.0135,
        /** 绕着一根方木走：半宽 half，角度 a，离中心多远才刚好贴着 */
        hug = (half: number, a: number) =>
          (half + fat * 0.7) / (Math.abs(Math.sin(a)) ** 5 + Math.abs(Math.cos(a)) ** 5) ** 0.2,
        stem = (path: T.Vector3[], seed: number) =>
          limb(
            {
              path,
              radius: (t) => fat * (1.1 - 0.5 * t),
              around: plain ? 3 : 5,
              rows: Math.round(path.length * (plain ? 0.9 : 1.7)),
              colours: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
              seed,
            },
            into,
          );
      const climbs =
        many < 0.03
          ? []
          : [
              [1, 1],
              [-1, 1],
              [1, -1],
              [-1, -1],
            ].filter((_, k) => k < 1 + Math.round(many * 1.6));
      type Bud = { at: T.Vector3; out: T.Vector3; size: number; lit: number };
      const buds: Bud[] = [],
        /* 远处叶子少一些，一片大一些 */
        leaf = 0.105 * num(v, "leaf") * (plain ? 1.45 : 1);
      climbs.forEach(([x, z], c) => {
        const turns = Math.max(1, Math.round((top / 0.42) * 2) / 2) + 0.12,
          path: T.Vector3[] = [],
          m = Math.round(turns * 9),
          q0 = c * 1.7;
        for (let k = 0; k <= m; k++) {
          const t = k / m,
            a = q0 + (t - 1) * turns * 6.283 + (z > 0 ? 0 : Math.PI),
            d = hug(K / 2, a);
          path.push(vec(x * W + Math.sin(a) * d, -0.02 + t * (top - 0.03), z * D + Math.cos(a) * d));
        }
        /* 长梁上：横着绕。几根藤各走各的远近，不在中间碰头 */
        const aim = x * W * [0.05, 0.5, 0.35, 0.1][c],
          bar = barAt.reduce((p, w) => (Math.abs(w - aim) < Math.abs(p - aim) ? w : p)),
          run = Math.abs(x * W - bar),
          laps = Math.max(1, Math.round(run / 0.3)),
          m2 = laps * 8;
        for (let k = 1; k <= m2; k++) {
          const t = k / m2,
            a = t * laps * 6.283 + 0.25,
            d = hug(K * 0.4, a);
          path.push(
            vec(
              x * W + (bar - x * W) * (0.06 + 0.94 * t),
              top + K * 0.36 + Math.sin(a) * d,
              z * (D + Math.cos(a) * d),
            ),
          );
        }
        /* 横条上：绕到中间去 */
        const m3 = 10;
        for (let k = 2; k <= m3; k++) {
          const t = k / m3,
            a = 0.6 + t * 6.283,
            d = hug(K * 0.29, a);
          path.push(
            vec(bar + Math.cos(a) * d, top + K * 1.02 + Math.sin(a) * d, z * D * (1 - (1.15 + 0.2 * c) * t)),
          );
        }
        for (const p of path) if (p.y > top * 0.9) p.y += hump(p.x, p.z) * smooth(top * 0.9, top, p.y);
        stem(path, i + c);
        /* 柱子上的叶子：一左一右，往外撇 */
        const count_ = Math.round((H / leaf) * 1.5 * Math.min(1.5, many));
        for (let k = 0; k < count_; k++) {
          const t = 0.16 + (0.8 * (k + 0.5)) / count_,
            a = q0 + (t - 1) * turns * 6.283 + (z > 0 ? 0 : Math.PI) + r.of(-0.7, 0.7),
            out = vec(Math.sin(a) + x * 0.35, 0.15, Math.cos(a) + z * 0.35).normalize();
          buds.push({
            at: vec(x * W, t * top, z * D).addScaledVector(out, K * 0.66),
            out,
            size: leaf * r.of(0.75, 1.15),
            lit: 0.45 + 0.35 * t,
          });
        }
      });
      yield;
      /* 顶上一片荫。先铺满：一格一片，错开半格，高高低低堆成几蓬 */
      const cell = (leaf * 0.78) / Math.max(0.3, many) ** 0.5,
        nx = Math.max(2, Math.round((W * 2 + 0.16) / cell)),
        nz = Math.max(2, Math.round((D * 2 + 0.16) / cell)),
        heap = (x: number, z: number) =>
          0.03 + 0.045 * (1 + Math.sin(x * 6.5 + i * 2) * Math.cos(z * 7 + i)) * Math.min(1, many);
      if (many > 0.03)
        for (let a = 0; a < nx; a++)
          for (let b = 0; b < nz; b++) {
            /* 三片里有一片压在底下，暗一些，顶上才有厚度 */
            const under = (a * 2 + b) % 3 === 0,
              x = ((a + 0.5 + (b % 2 ? 0.25 : -0.25) + r.of(-0.3, 0.3)) / nx - 0.5) * (W * 2 + 0.16),
              z = ((b + 0.5 + r.of(-0.3, 0.3)) / nz - 0.5) * (D * 2 + 0.16),
              q = r() * 6.283;
            buds.push({
              at: vec(x, roofY + (under ? -0.012 : heap(x, z)) + r.of(-0.02, 0.02), z),
              /* 靠边的往外倒 */
              out: vec(
                Math.sin(q) * 0.5 + (x / W) ** 3 * 0.7,
                1.1,
                Math.cos(q) * 0.5 + (z / D) ** 3 * 0.7,
              ).normalize(),
              size: leaf * r.of(0.9, 1.3),
              lit: under ? r.of(0.12, 0.35) : 0.52 + r.of(-0.14, 0.14) + heap(x, z) * 2.9,
            });
          }
      /* 四边再垂一圈，有长有短，一蓬一蓬的 */
      const round = (W + D) * 4,
        edge = Math.round((round / (leaf * 0.36)) * many);
      for (let k = 0; k < edge; k++) {
        let d = ((k + r.of(0, 0.7)) / edge) * round;
        const wave = 0.5 + 0.5 * Math.sin(d * 7.5 + i * 1.7),
          low = r() ** 1.2 * (0.45 + 0.75 * wave);
        const sides: [number, T.Vector3, T.Vector3, T.Vector3][] = [
          [W * 2, vec(-W, 0, D), vec(1, 0, 0), vec(0, 0, 1)],
          [D * 2, vec(W, 0, D), vec(0, 0, -1), vec(1, 0, 0)],
          [W * 2, vec(W, 0, -D), vec(-1, 0, 0), vec(0, 0, -1)],
          [D * 2, vec(-W, 0, -D), vec(0, 0, 1), vec(-1, 0, 0)],
        ];
        for (const [long, from, go, out] of sides) {
          if (d > long) {
            d -= long;
            continue;
          }
          buds.push({
            at: from
              .clone()
              .addScaledVector(go, d)
              .addScaledVector(out, 0.07 + K * 0.3 + r.of(-0.02, 0.03))
              .add(vec(0, roofY + 0.05 - low * K * 1.35, 0)),
            out: out.clone().addScaledVector(go, r.of(-0.5, 0.5)).normalize(),
            size: leaf * r.of(0.85, 1.2),
            lit: 0.84 - low * 0.42 + r.of(-0.1, 0.1),
          });
          break;
        }
      }
      yield;
      for (const b of buds) {
        if (b.at.y > top * 0.86) b.at.y += hump(b.at.x, b.at.z);
        const flatOut = vec(b.out.x, 0, b.out.z).normalize(),
          lying = b.out.y > 0.6,
          tip = flatOut
            .clone()
            .add(vec(r.of(-0.4, 0.4), lying ? -0.25 : -r.of(0.75, 1.3), r.of(-0.4, 0.4)))
            .normalize();
        palm(l.leafy, {
          at: b.at,
          tip,
          face: lying ? vec(b.out.x * 0.7, 1, b.out.z * 0.7).normalize() : vec(flatOut.x, 0.55, flatOut.z),
          size: b.size,
          ink: green,
          lit: Math.min(1, b.lit * r.of(0.85, 1.12)),
          puff: vec(flatOut.x * 0.5, 0.85, flatOut.z * 0.5).normalize(),
          sway: 0.25,
          luck: r(),
          detail: detail === 0 ? 1 : 2,
          droop: 0.38,
        });
      }
      if (!plain)
        for (const [x, z] of climbs.slice(0, 2))
          tendril(into, vec(x * (W - 0.02), top * 0.62, z * D + K * 0.6), x > 0 ? 0.6 : 2.4, 0.1, 1, i);
      /* 架子底下 */
      const under = str(v, "under"),
        seat = woodInk("#c4966c");
      if (under === "bench") {
        const w = Math.min(0.42, W * 0.62);
        timber(into, [vec(-w, 0.21, 0), vec(w, 0.21, 0)], {
          wide: 0.17,
          tall: 0.04,
          colours: seat,
          seed: i,
          bevel,
        });
        for (const s of [1, -1])
          timber(into, [vec(s * w * 0.74, -0.06, 0), vec(s * w * 0.74, 0.19, 0)], {
            wide: 0.05,
            tall: 0.14,
            colours: seat,
            seed: i + s,
            bevel,
          });
      } else if (under === "basket") {
        hamper(l, [W * 0.3, 0, D * 0.3], 0.13, { load: "cloth", seed: i + 1, detail });
        for (const q of [0, 1])
          bunch(
            l,
            vec(W * 0.3 - 0.05 + q * 0.1, 0.2, D * 0.3 + 0.02),
            0.72,
            str(v, "fruit"),
            i * 7 + q,
            detail === 0 ? 1 : 2,
          );
      } else if (under === "table") {
        pole(into, vec(0, -0.05, 0), vec(0, 0.27, 0), {
          from: 0.05,
          to: 0.042,
          colours: seat,
          seed: i,
          detail,
          sides: 7,
        });
        pole(into, vec(0, 0.262, 0), vec(0, 0.3, 0), {
          from: 0.18,
          to: 0.175,
          colours: seat,
          seed: i + 1,
          detail,
          sides: 13,
        });
        for (const s of [1, -1])
          pole(into, vec(s * 0.3, -0.05, 0.04 * s), vec(s * 0.3, 0.17, 0.04 * s), {
            from: 0.085,
            to: 0.078,
            colours: seat,
            seed: i + s + 3,
            detail,
            sides: 9,
          });
        bunch(l, vec(0.02, 0.37, 0.01), 0.7, str(v, "fruit"), i * 7, detail === 0 ? 1 : 2);
      }
      yield;
      /* 葡萄：挂在梁和横条底下，靠外的一圈多 */
      const hang = num(v, "bunches"),
        k0 = num(v, "grape");
      for (let k = 0; k < hang; k++) {
        /* 前后两根长梁外侧轮着挂，隔几串才往里放一串，从哪边看都有 */
        const at = k % 5 === 4 ? 0 : k % 2 ? -1 : 1,
          x = -W * 0.8 + (W * 1.6 * (k + 0.5)) / hang + r.of(-0.04, 0.04),
          z = at ? at * (D + K * 0.2) : D * r.of(-0.4, 0.4);
        bunch(
          l,
          vec(x, top - 0.078 * k0 - r.of(0, 0.05) + hump(x, z), z),
          k0 * r.of(0.88, 1.12),
          str(v, "fruit"),
          i * 40 + k * 3,
          detail,
        );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 11 + 61),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      K = num(v, "thick"),
      feet: Foot[] = [],
      blocks: Block[] = [];
    for (const x of [1, -1])
      for (const z of [1, -1]) {
        feet.push({ x: x * W, z: z * D, rx: K * 0.75, rz: K * 0.75, bare: 0.1, dark: 0.5 });
        blocks.push({ t: "post", x: x * W, z: z * D, r: K * 0.8, top: num(v, "tall") });
      }
    const under = str(v, "under");
    if (under !== "none")
      blocks.push({
        t: "post",
        x: under === "basket" ? W * 0.3 : 0,
        z: under === "basket" ? D * 0.3 : 0,
        r: under === "basket" ? 0.13 : 0.17,
        top: 0.24,
      });
    /* 架子底下是走人的地方：草踩矮了 */
    feet.push({ x: 0, z: 0, rx: W * 0.8, rz: D + 0.1, clear: 0, trim: 0.55, dark: 0.15 });
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.97, 1.03) }],
      feet,
      blocks,
    });
  },
};

grapeArbor.staging = { as: ["near", "hero"], mood: ["farm", "garden", "village"], wide: 0.85 };
export default rooted(grapeArbor);
