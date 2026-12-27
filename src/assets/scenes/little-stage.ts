import { rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Foot } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { flat, slab, timber, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { lampKnobs, lampOf, paper } from "../props/lanterns";
import { drape } from "./cloth";
import { cord, LOOKS, looks, stand, vec, wraps } from "./common";
import { bunting, choice, crateBox, pail, roam, suit, woods } from "./trinkets";
import { turn } from "../props/turn";
import { knob } from "./posts";

const SPAN = 0.9;

/** 木头小舞台：木板台子，两根柱子顶着弯梁，红幕往两边拉开；台口一排小脚灯 */
export const littleStage: Asset = {
  id: "little-stage",
  name: "小舞台",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "crown",
      "顶上",
      "bow",
      [
        ["bow", "一根弯梁"],
        ["gable", "尖尖的山墙"],
        ["awning", "条纹雨棚"],
        ["flags", "拉着彩旗"],
      ],
      ["bow", "gable", "awning", "flags", "bow", "gable", "awning", "flags"],
    ),
    roam(metres("wide", "台子多宽", 0.7, 2.4, 1.3, 0.05), [1.1, 1.55]),
    roam(metres("deep", "台子多深", 0.4, 1.6, 0.74, 0.02), [0.66, 0.86]),
    roam(metres("high", "台子多高", 0.08, 0.5, 0.19, 0.01), [0.12, 0.27]),
    roam(metres("tall", "柱子多高", 0.5, 1.6, 0.86, 0.02), [0.74, 1.0]),
    {
      t: "num",
      key: "bow",
      name: "弯梁多弯",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.12,
      d: 2,
      roam: [0.03, 0.2],
    },
    {
      t: "num",
      key: "open",
      name: "幕布拉开多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.75,
      d: 2,
      roam: [0.5, 1],
    },
    choice(
      "scene",
      "布景",
      "none",
      [
        ["none", "一块素布"],
        ["night", "月亮和星星"],
        ["day", "太阳和云"],
        ["sea", "海浪和小船"],
      ],
      ["none", "night", "day", "sea", "none", "night", "day", "sea"],
    ),
    choice(
      "act",
      "台上放着",
      "none",
      [
        ["none", "空着"],
        ["stool", "一只高凳和礼帽"],
        ["crate", "道具箱"],
        ["flowers", "两桶花"],
      ],
      ["none", "stool", "crate", "flowers", "none", "stool", "crate", "flowers"],
    ),
    roam(count("feet", "几盏脚灯", 0, 9, 5), [3, 7]),
    ...lampKnobs(0.4, 1),
    ...suit(
      "cloth:3:2",
      [
        ["#de7d6b", "#fbe8cd"],
        ["#de7d6b", "#fbe8cd"],
        ["#6f9f97", "#f7edd2"],
        ["#7688b4", "#f3e8d6"],
        ["#b07a9c", "#fbe9dc"],
        ["#d9a34e", "#fff0d2"],
      ],
      colour("curtain", "幕布", "#de7d6b"),
      colour("back", "布景的底色", "#fbe8cd"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 2, 2)),
  ],
  pieces: (v) =>
    looks("little-stage", { ...v, power: 0, reach: 0 }, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 55 + 65),
        plain = detail === 2,
        W = num(v, "wide") / 2,
        D = num(v, "deep") / 2,
        F = num(v, "high"),
        H = num(v, "tall"),
        wood = woodInk(str(v, "wood")),
        bevel = plain ? 0.003 : 0.009,
        P = 0.095,
        back = -D + P * 0.6,
        X = W - P * 0.72;
      /* 台子：六条短腿，一圈横木，上面铺板 */
      for (const x of [-W + 0.07, 0, W - 0.07])
        for (const z of [D - 0.05, -D + 0.05])
          timber(into, [vec(x, -0.08, z), vec(x, F - 0.04, z)], {
            wide: 0.085,
            tall: 0.085,
            colours: wood,
            seed: i * 5 + Math.round(x * 10 + z * 3) + 20,
            bevel,
          });
      for (const s of [1, -1]) {
        timber(into, [vec(-W, F - 0.062, s * (D - 0.03)), vec(W, F - 0.062, s * (D - 0.03))], {
          wide: 0.05,
          tall: 0.07,
          colours: wood,
          seed: i * 5 + s,
          bevel,
        });
        timber(into, [vec(s * (W - 0.03), F - 0.062, -D), vec(s * (W - 0.03), F - 0.062, D)], {
          wide: 0.05,
          tall: 0.07,
          colours: wood,
          seed: i * 5 + s + 3,
          bevel,
        });
      }
      const n = plain ? 5 : Math.max(4, Math.round((W * 2) / 0.135));
      for (let k = 0; k < n; k++) {
        const w = (W * 2 + 0.05) / n,
          x = -W - 0.025 + w * (k + 0.5);
        timber(
          into,
          [vec(x, F - 0.012, -D - 0.025 - r.of(0, 0.01)), vec(x, F - 0.012, D + 0.03 + r.of(0, 0.014))],
          {
            wide: w * 0.965,
            tall: 0.036,
            colours: wood,
            seed: i * 9 + k + 40,
            bevel: plain ? 0.002 : 0.0065,
          },
        );
      }
      /* 两根柱子，头上各一块方帽 */
      const top = F + H;
      for (const s of [1, -1]) {
        timber(into, [vec(s * X, F, back), vec(s * X, top, back)], {
          wide: P,
          tall: P,
          colours: wood,
          seed: i * 5 + s + 60,
          bevel,
        });
        timber(into, [vec(s * X, top - 0.012, back), vec(s * X, top + 0.085, back)], {
          wide: P * 1.5,
          tall: P * 1.5,
          colours: wood,
          seed: i * 5 + s + 64,
          bevel: bevel * 1.2,
        });
        if (!plain) knob(into, [s * X, top + 0.04, back + P * 0.76], 0.02, "#e0b266", "plaster", detail, i);
      }
      /* 弯梁 */
      const rise = num(v, "bow") * W * 2,
        m = plain ? 5 : 11,
        crown = str(v, "crown"),
        beam = (t: number) =>
          top +
          0.03 +
          (crown === "bow"
            ? rise * (1 - (t * 2 - 1) ** 2)
            : crown === "gable"
              ? W * 0.44 * (1 - Math.abs(t * 2 - 1))
              : 0),
        path = Array.from({ length: m }, (_, k) => {
          const t = k / (m - 1);
          return vec(-X + X * 2 * t, beam(t), back);
        });
      if (crown === "gable") {
        /* 尖山墙：两根斜梁碰头，中间一块圆牌 */
        for (const q of [0, 1])
          timber(
            into,
            [
              vec((q ? 1 : -1) * (X + 0.07), beam(0) - 0.03, back),
              vec((q ? -1 : 1) * 0.02, beam(0.5) + 0.012, back),
            ],
            {
              wide: P * 0.9,
              tall: P * 1.05,
              colours: wood,
              seed: i + 70 + q,
              bevel,
            },
          );
        timber(into, [vec(-X, top + 0.03, back), vec(X, top + 0.03, back)], {
          wide: P * 0.7,
          tall: P * 0.8,
          colours: wood,
          seed: i + 73,
          bevel,
        });
        const y = top + 0.03 + W * 0.18;
        slab(into, flat([0, y, back + 0.03], 0), {
          stuff: "plaster",
          face: ink("#f2cf86"),
          edge: ink("#fff0c4"),
          side: ink("#c99b58"),
          rim: Array.from({ length: 10 }, (_, k): XY => {
            const a = ((k + 0.5) / 10) * 6.283,
              q = k % 2 ? 0.5 : 1;
            return [Math.sin(-a + 0.314) * W * 0.12 * q, Math.cos(-a + 0.314) * W * 0.12 * q];
          }),
          thick: 0.026,
          bevel: plain ? 0 : 0.005,
          seed: i,
        });
      } else timber(into, path, { wide: P * 0.86, tall: P * 1.05, colours: wood, seed: i + 70, bevel });
      if (crown === "awning") {
        /* 条纹雨棚：从梁上往前挑出来，前沿垂一圈半圆边 */
        const m = plain ? 5 : 9,
          out_ = D * 0.95,
          high = 0.2,
          x0 = X + 0.12,
          [c0, c1] = [ink(str(v, "curtain")), blend(ink(str(v, "back")), ink("#fff6e4"), 0.4)];
        drape(
          into,
          (u, t) =>
            vec(
              -x0 + x0 * 2 * u,
              top + 0.1 + high * t - 0.02 * Math.sin(Math.PI * t),
              back + 0.04 + out_ * (1 - t),
            ),
          {
            nu: m,
            nv: 1,
            split: plain ? 1 : 3,
            colour: (a) => (a % 2 ? c1 : c0),
            lining: "same",
            seed: 5,
            loose: {
              free: (u, t) => smooth(0, 0.1, u) * smooth(1, 0.9, u) * smooth(1, 0.8, t) * smooth(0, 0.2, t),
              give: 0.8,
              hz: 2,
              hush: 0.14,
              belly: 0.02,
              firm: 0.9,
            },
          },
        );
        drape(
          into,
          (u, t) => {
            const q = u * m,
              k = q - Math.floor(Math.min(q, m - 1e-6));
            return vec(
              -x0 + x0 * 2 * u,
              top + 0.1 - (1 - t) * (0.03 + 0.06 * Math.sin(Math.PI * Math.min(1, k)) ** 0.7),
              back + 0.042 + out_ + 0.006 * (1 - t),
            );
          },
          { nu: m, nv: 1, split: plain ? 2 : 4, colour: (a) => (a % 2 ? c1 : c0), lining: "same", seed: 6 },
        );
        for (const s of [1, -1])
          timber(into, [vec(s * X, top - 0.18, back + 0.03), vec(s * X, top + 0.09, back + out_ * 0.94)], {
            wide: 0.036,
            tall: 0.036,
            colours: wood,
            seed: i + s + 77,
            bevel: 0.006,
          });
        timber(into, [vec(-x0, top + 0.095, back + out_ + 0.02), vec(x0, top + 0.095, back + out_ + 0.02)], {
          wide: 0.034,
          tall: 0.034,
          colours: wood,
          seed: i + 79,
          bevel: 0.006,
        });
      } else if (crown === "flags")
        for (const [z, y] of [
          [D * 0.86, F + H * 0.9],
          [back + 0.08, top + 0.09],
        ]) {
          if (z > 0)
            for (const s of [1, -1])
              timber(into, [vec(s * X, F, z), vec(s * X, y + 0.03, z)], {
                wide: 0.042,
                tall: 0.042,
                colours: wood,
                seed: i + s + 81,
                bevel: 0.007,
              });
          bunting(l, vec(-X, y, z), vec(X, y, z), {
            sag: 0.075,
            flags: Math.round(W * 13),
            size: 0.12,
            inks: [str(v, "curtain"), "#f1c56e", "#fff1dc", "#9dbf9a", "#86a9c0"],
            detail,
            seed: i + (z > 0 ? 0 : 9),
          });
        }
      yield;
      /* 后面一张素布，竖着一道道软褶 */
      /* 布景是夜里，底下那张布就是夜色 */
      const pale = ink(
          { night: "#6c7ba2", day: "#cfe4e4", sea: "#f6e2c6" }[str(v, "scene")] ?? str(v, "back"),
        ),
        red = ink(str(v, "curtain")),
        dim = blend(red, ink("#6b3347"), 0.32),
        inner = X - P * 0.42,
        under = (t: number) => beam(t) - P * 0.5;
      const cloth = (folds: number, deepness: number) => (u: number) => Math.sin(u * folds + i) * deepness;
      const soft = cloth(38, 0.011);
      drape(
        into,
        (u, t) =>
          vec(
            -inner + inner * 2 * u,
            F + 0.01 + (under(0.06 + 0.88 * u) - F - 0.01) * t,
            back - 0.018 + soft(u) * (1.2 - 0.5 * t),
          ),
        {
          nu: 1,
          nv: 1,
          split: [15, 9, 4][detail],
          colour: () => pale,
          lining: blend(pale, ink("#a8857a"), 0.4),
          open: (p) => 0.78 + 0.22 * smooth(F, F + 0.25, p.y),
          seed: i,
          loose: {
            free: (u, t) => smooth(0, 0.12, u) * smooth(1, 0.88, u) * smooth(1, 0.55, t),
            give: 0.9,
            hz: 1.4,
            hush: 0.14,
            belly: 0.02,
            firm: 0.3,
          },
        },
      );
      /* 布景：用线吊着的硬纸片，挂在素布前面 */
      const scene = str(v, "scene"),
        card = (x: number, y: number, rim: XY[], c: string, z = 0, puff = 0) =>
          slab(into, flat([x, y, back + 0.012 + z], 0), {
            stuff: "plaster",
            face: ink(c),
            edge: blend(ink(c), ink("#fffaf0"), 0.45),
            side: blend(ink(c), ink("#8a6a60"), 0.25),
            rim,
            thick: 0.013,
            bevel: plain ? 0 : 0.0035,
            puff,
            seed: i + 4,
          }),
        ringOf = (n: number, f: (a: number, k: number) => number): XY[] =>
          Array.from({ length: n }, (_, k) => {
            const a = -(k / n) * 6.283,
              q = f(a, k);
            return [Math.sin(-a) * -q, Math.cos(a) * q];
          }),
        star = (r_: number) => ringOf(10, (_, k) => (k % 2 ? r_ * 0.46 : r_)),
        round_ = (r_: number) => ringOf(plain ? 8 : 14, () => r_),
        mid = F + H * 0.6,
        line = (x: number, y: number) =>
          !plain &&
          cord(into, [vec(x, y, back + 0.016), vec(x, top - 0.01, back + 0.016)], {
            r: 0.0032,
            colour: "#c9b193",
            detail: 2,
          });
      if (scene === "night") {
        /* 弯月：一圈小块首尾接起来，外弧圆、里弧收 */
        const R_ = 0.13,
          bits = plain ? 5 : 12,
          a = (q: number) => 0.75 + (q / bits) * 4.2,
          P_ = (q: number, inn: boolean): XY => {
            const far = R_ - (inn ? 0.012 + Math.sin((q / bits) * Math.PI) * 0.082 : 0);
            return [Math.cos(a(q)) * far, Math.sin(a(q)) * far];
          };
        for (let k = 0; k < bits; k++)
          slab(into, flat([-inner * 0.12, mid + 0.06, back + 0.012], 0), {
            stuff: "plaster",
            face: ink("#f8dc8c"),
            side: ink("#d8b066"),
            rim: [P_(k, true), P_(k, false), P_(k + 1, false), P_(k + 1, true)],
            thick: 0.014,
            bevel: 0,
            soft: 0,
            seed: i,
          });
        for (const [x, y, k] of [
          [0.3, 0.12, 0.05],
          [-0.34, 0.02, 0.036],
          [0.16, -0.12, 0.032],
          [0.42, -0.1, 0.028],
        ]) {
          card(x * inner, mid + y, star(k), "#f9e2a0");
          line(x * inner, mid + y + k);
        }
        line(-inner * 0.12, mid + 0.18);
      } else if (scene === "day") {
        card(
          -inner * 0.18,
          mid + 0.08,
          ringOf(20, (_, k) => (k % 2 ? 0.105 : 0.145)),
          "#f3b757",
        );
        card(-inner * 0.18, mid + 0.08, round_(0.088), "#f9d582", 0.012, 0.004);
        for (const [x, y, k] of [
          [0.22, -0.05, 1],
          [-0.3, -0.16, 0.75],
        ])
          for (const [dx, dy, q] of [
            [-0.07, 0, 0.045],
            [0, 0.022, 0.062],
            [0.075, 0, 0.048],
          ])
            card(x * inner + dx * k, mid + y + dy * k, round_(q * k), "#ffffff", dy ? 0.02 : 0.014);
        line(-inner * 0.18, mid + 0.22);
      } else if (scene === "sea") {
        const n_ = 5,
          w = (inner * 1.7) / n_;
        for (const [row, c] of ["#8fb9c4", "#a9ccd0"].entries())
          for (let k = 0; k < n_; k++)
            card(
              -inner * 0.85 + w * (k + 0.5) + row * w * 0.4 - w * 0.2,
              F + 0.02,
              [
                [-w * 0.52, 0],
                [w * 0.52, 0],
                [w * 0.4, 0.13 - row * 0.05],
                [w * 0.12, 0.19 - row * 0.06],
                [-w * 0.2, 0.15 - row * 0.055],
              ],
              c,
              row * 0.02 + 0.006,
            );
        card(
          -0.02,
          F + 0.17,
          [
            [-0.1, 0.07],
            [-0.07, 0],
            [0.07, 0],
            [0.11, 0.07],
          ],
          "#b0745a",
        );
        card(
          -0.02,
          F + 0.17,
          [
            [-0.005, 0.085],
            [0.095, 0.085],
            [-0.005, 0.27],
          ],
          "#fff4de",
        );
        card(
          -0.02,
          F + 0.17,
          [
            [-0.075, 0.085],
            [-0.018, 0.085],
            [-0.018, 0.22],
          ],
          "#e79a80",
        );
      }
      yield;
      /* 台上的道具 */
      const act = str(v, "act"),
        ax = (i % 2 ? 1 : -1) * W * 0.3,
        az = D * 0.12;
      if (act === "crate")
        crateBox(l, place([ax, F + 0.006, az], 0.3), [0.27, 0.15, 0.2], {
          load: "cloth",
          seed: i + 2,
          detail,
        });
      else if (act === "flowers")
        for (const s of [1, -1])
          pail(l, [s * W * 0.62, F + 0.006, D * 0.35], 0.075, {
            load: "flowers",
            seed: i + 2 + s,
            detail: detail === 0 ? 1 : detail,
          });
      else if (act === "stool") {
        turn(
          {
            steps: [
              { r: 0.085, y: F + 0.235 },
              { r: 0.092, y: F + 0.245 },
              { r: 0.092, y: F + 0.268 },
              { r: 0.001, y: F + 0.274, edge: 0 },
            ],
            sides: plain ? 7 : 11,
            rib: 0,
            bend: (p) => p.add(vec(ax, 0, az)),
            face: () => ink(wood.light),
            edge: () => ink("#f3d9ae"),
            stuff: "wood",
            seed: i,
            detail,
          },
          into,
        );
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + 0.4;
          timber(
            into,
            [
              vec(ax + Math.sin(a) * 0.095, F, az + Math.cos(a) * 0.095),
              vec(ax + Math.sin(a) * 0.05, F + 0.24, az + Math.cos(a) * 0.05),
            ],
            { wide: 0.022, tall: 0.022, colours: wood, seed: i + k, bevel: 0.004 },
          );
        }
        /* 礼帽倒扣在凳子上 */
        const felt = ink("#5b5566");
        turn(
          {
            steps: [
              { r: 0.088, y: F + 0.276 },
              { r: 0.088, y: F + 0.284, edge: 0.003 },
              { r: 0.052, y: F + 0.288 },
              { r: 0.053, y: F + 0.31, tag: "band", edge: 0 },
              { r: 0.058, y: F + 0.385 },
              { r: 0.001, y: F + 0.388, edge: 0 },
            ],
            sides: plain ? 7 : 13,
            rib: 0,
            wobble: 0.008,
            bend: (p) => p.add(vec(ax, 0, az)),
            face: (n, p) =>
              p.y > F + 0.29 && p.y < F + 0.31
                ? ink(str(v, "curtain"))
                : blend(felt, ink("#a59db0"), smooth(0, 1, n.y) * 0.5),
            edge: () => ink("#8f8799"),
            stuff: "plaster",
            round: 0.7,
            seed: i,
            detail,
          },
          into,
        );
      }
      /* 两边的红幕：从梁上垂下来，半腰束住，下摆散开 */
      const wide = num(v, "open"),
        tie = 0.36;
      for (const s of [1, -1]) {
        const curtain = (u: number, t: number) => {
          const full = inner * 1.02,
            held = Math.min(
              full,
              inner *
                (t < tie
                  ? 0.24 + 0.12 * ((tie - t) / tie) ** 0.8
                  : 0.24 + 0.72 * ((t - tie) / (1 - tie)) ** 1.5),
            ),
            w = full + (held - full) * wide,
            x = s * (inner - u * w),
            q = (x + X) / (X * 2);
          return vec(
            x,
            F + 0.008 + (under(Math.min(0.97, Math.max(0.03, q))) - F - 0.008) * t,
            back + 0.034 + (0.009 + 0.02 * wide * (1 - t * 0.7)) * Math.sin(u * 17 + s + i) + 0.012 * u,
          );
        };
        drape(into, (u, t) => curtain(s > 0 ? 1 - u : u, t), {
          nu: 1,
          nv: 1,
          split: [13, 8, 4][detail],
          colour: () => red,
          lining: dim,
          open: (p) => 0.72 + 0.28 * smooth(F - 0.02, F + 0.25, p.y),
          seed: i + 3,
          /* 厚绒布：外边挂在柱子上，半腰束着，往里、往下越来越活 */
          loose: {
            free: (u, t) => {
              const q = s > 0 ? 1 - u : u;
              return (
                smooth(0, 0.6, q) *
                smooth(1, 0.7, t) *
                (wide > 0.3 ? 1 - 0.8 * wide * Math.exp(-(((t - tie) / 0.12) ** 2)) : 1)
              );
            },
            give: 1.5,
            deep: 0.022,
            hz: 1.3,
            hush: 0.12,
            belly: 0.024,
            firm: 0.15,
          },
        });
        if (wide > 0.3) {
          const p = curtain(0.5, tie);
          wraps(into, {
            /* 往前挪一点、压扁：不然会从后面那张布里穿出来 */ m: place(
              [p.x, p.y, p.z + 0.012],
              0,
              [1.15, 1, 0.42],
            ),
            r: inner * 0.125 * (1 + (1 - wide)),
            thick: 0.032,
            count: 1,
            colour: "#efc677",
            seed: i + s,
            detail,
          });
        }
      }
      yield;
      /* 梁底下一排半圆的幔子 */
      const swags = plain ? 3 : 4;
      for (let k = 0; k < swags; k++) {
        const a = k / swags,
          b = (k + 1) / swags,
          at = (u: number, t: number) => {
            const q = 0.045 + 0.91 * (a + (b - a) * u),
              y = under(q) + 0.012;
            return vec(
              -X + X * 2 * q,
              y - (1 - t) * (0.028 + 0.1 * Math.sin(Math.PI * u) ** 0.8),
              back + 0.07 + 0.018 * Math.sin((1 - t) * 7) * Math.sin(Math.PI * u),
            );
          };
        drape(into, at, {
          nu: 1,
          nv: 1,
          split: [8, 5, 3][detail],
          colour: () => blend(red, ink("#ffd9b8"), 0.12),
          lining: dim,
          seed: i + k + 9,
          loose: {
            free: (_, t) => smooth(1, 0.3, t),
            give: 1,
            deep: 0.025,
            hz: 2.2,
            hush: 0.12,
            belly: 0.012,
          },
        });
      }
      /* 上台的两级台阶 */
      for (let k = 0; k < 2; k++) {
        const y = (F * (2 - k)) / 3;
        timber(
          into,
          [vec(-0.21, y - 0.032, D + 0.075 + k * 0.105), vec(0.21, y - 0.032, D + 0.075 + k * 0.105)],
          { wide: 0.115, tall: 0.062, colours: wood, seed: i * 3 + k + 90, bevel },
        );
        for (const x of [-0.16, 0.16])
          timber(into, [vec(x, -0.05, D + 0.075 + k * 0.105), vec(x, y - 0.03, D + 0.075 + k * 0.105)], {
            wide: 0.05,
            tall: 0.085,
            colours: wood,
            seed: i * 3 + k + 94,
            bevel: 0.006,
          });
      }
      /* 台口的脚灯 */
      const lights = num(v, "feet"),
        c = paper(v);
      for (let k = 0; k < lights; k++) {
        const x = lights > 1 ? -W * 0.86 + (W * 1.72 * k) / (lights - 1) : 0;
        knob(into, [x, F + 0.03, D - 0.035], 0.028, c.mid, "glow", detail === 2 ? 2 : 1, k);
        if (!plain)
          wraps(into, {
            m: place([x, F + 0.014, D - 0.035]),
            r: 0.021,
            thick: 0.018,
            count: 1,
            colour: "#a9846a",
            seed: k,
            detail: 2,
          });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 65 + 9),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      F = num(v, "high"),
      feet: Foot[] = [],
      blocks: Block[] = [{ t: "slab", x: 0, z: 0, rx: W, rz: D, yaw: 0, top: F }],
      n = Math.max(2, Math.round((W * 2) / D)),
      lights = num(v, "feet");
    for (let k = 0; k <= n; k++)
      for (const z of [-0.5, 0.5])
        feet.push({
          x: -W * 0.72 + (W * 1.44 * k) / n,
          z: z * D,
          rx: Math.min(W * 0.5, D * 0.62),
          rz: D * 0.54,
          bare: 0.07,
          dark: 0.55,
        });
    feet.push({ x: 0, z: D + 0.14, rx: 0.26, rz: 0.13, bare: 0.08, dark: 0.3 });
    for (const t of [-0.75, -0.25, 0.25, 0.75])
      blocks.push({ t: "post", x: t * W, z: 0, r: D * 0.7, top: F });
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.03) }],
      feet,
      blocks,
      /* 脚灯好几颗，真的光只点两处，够把幕布照亮 */
      lamps: lights ? [-0.45, 0.45].map((t) => lampOf(v, t * W, F + 0.07, D - 0.02, 1)) : [],
    });
  },
};

littleStage.staging = { as: ["hero"], mood: ["festival", "town", "village"], wide: 0.95 };
export default rooted(littleStage);
