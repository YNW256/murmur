import { rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { STONE } from "../../engine/kit/stone";
import { num, on, str, when, type Asset, type Foot, type Knob } from "../../engine/things/types";
import { sew } from "../../engine/kit/pane";
import { count, metres } from "../houses/common";
import { flat, slab, timber, turned, vec, wooden, type XY } from "../houses/slab";
import { stoneInk, woodInk } from "../houses/wall";
import { limb } from "../../engine/kit/limb";
import { cushion, runner } from "../props/extras";
import { bottle } from "../props/goods";
import { LOOKS, looks, pole, stand } from "./common";
import { knob } from "./posts";
import { ringStone } from "./stonework";

/* 躺着、玩着的：遮阳伞和躺椅、跷跷板 */

/** 伞面的几对颜色 */
const SHADES: [a: string, b: string][] = [
  ["#e27e6b", "#fff0da"],
  ["#8fb3a2", "#fff4df"],
  ["#86a7c4", "#fdf3e4"],
  ["#e8b95e", "#fff4dc"],
  ["#d99a94", "#f8dfc8"],
  ["#e27e6b", "#f3c983"],
  ["#7f9f94", "#ecdcb8"],
];
export const parasol: Asset = {
  id: "parasol",
  name: "遮阳伞",
  group: "yard",
  place: "point",
  span: 0.75,
  deal: 20,
  staging: { as: ["hero", "near"], mood: ["garden", "coast", "festival", "town"], wide: 0.65 },
  knobs: [
    { ...metres("tall", "伞多高", 0.6, 1.6, 0.94, 0.02), roam: [0.84, 1.08] } as Knob,
    { ...metres("wide", "伞多大", 0.3, 0.9, 0.52, 0.02), roam: [0.44, 0.64] } as Knob,
    {
      t: "num",
      key: "steep",
      name: "伞面多陡",
      min: 0.1,
      max: 0.8,
      step: 0.02,
      at: 0.4,
      d: 2,
      roam: [0.26, 0.56],
    },
    { ...count("gores", "几道条纹", 6, 20, 10), roam: [8, 16] } as Knob,
    {
      t: "num",
      key: "tilt",
      name: "伞歪多少",
      min: 0,
      max: 30,
      step: 1,
      at: 8,
      u: "度",
      d: 0,
      roam: [0, 18],
    },
    {
      t: "sel",
      key: "hem",
      name: "伞边",
      at: "scallop",
      options: [
        ["scallop", "圆荷叶边"],
        ["fringe", "一圈流苏"],
        ["plain", "干干净净"],
      ],
      roam: ["scallop", "fringe", "plain"],
    },
    { t: "tog", key: "chair", name: "有躺椅", at: true },
    {
      t: "sel",
      key: "under",
      name: "伞下",
      at: "lounger",
      options: [
        ["lounger", "一张躺椅"],
        ["table", "小圆桌和凳子"],
        ["mat", "一条大浴巾"],
      ],
      roam: ["lounger", "lounger", "table", "mat"],
    },
    {
      t: "sel",
      key: "towel",
      name: "椅子上",
      at: "none",
      options: [
        ["none", "空着"],
        ["towel", "铺着毛巾"],
        ["pillow", "一只枕头"],
      ],
      roam: ["none", "towel", "pillow"],
    },
    { ...metres("long", "躺椅多长", 0.5, 1.2, 0.8, 0.02), roam: [0.74, 0.92] } as Knob,
    {
      t: "num",
      key: "back",
      name: "椅背立多直",
      min: 10,
      max: 75,
      step: 1,
      at: 42,
      u: "度",
      d: 0,
      roam: [26, 58],
    },
    { ...count("slats", "几条木板", 4, 14, 8), roam: [6, 10] } as Knob,
    { t: "col", key: "a", name: "第一种条纹", at: "#e27e6b", roam: SHADES.map((c) => c[0]), tie: "shade" },
    { t: "col", key: "b", name: "第二种条纹", at: "#fff0da", roam: SHADES.map((c) => c[1]), tie: "shade" },
    {
      t: "col",
      key: "wood",
      name: "木头",
      at: "#c08c64",
      roam: ["#c08c64", "#c08c64", "#a07a5e", "#d3ab7f", "#ead9bb"],
    },
  ],
  pieces: (v) => [
    ...looks(
      "parasol",
      { ...v, chair: 0, long: 0, back: 0, slats: 0, under: 0, towel: 0 },
      (l, i, detail) => {
        const into = l.solid,
          plain = detail === 2,
          H = num(v, "tall"),
          R = num(v, "wide"),
          n = Math.max(6, Math.round(num(v, "gores") / 2) * 2),
          wood = woodInk(str(v, "wood")),
          a = ink(str(v, "a")),
          b = ink(str(v, "b")),
          rise = R * num(v, "steep"),
          tilt = (num(v, "tilt") * Math.PI) / 180,
          bend = H * 0.62;
        /* 石头座子 */
        ringStone(
          into,
          [
            { r: 0.12, y: -0.05 },
            { r: 0.125, y: 0.035 },
            { r: 0.108, y: 0.07 },
            { r: 0.045, y: 0.078, tag: "top", rib: 0 },
            { r: 0.001, y: 0.079, rib: 0, edge: 0 },
          ],
          { sides: 9, stone: stoneInk(STONE.base), height: 0.12, seed: i + 2, detail },
        );
        pole(into, vec(0, 0.05, 0), vec(0, bend + 0.03, 0), {
          from: 0.026,
          to: 0.024,
          colours: wood,
          seed: i + 1,
          detail,
          sides: 7,
        });
        /* 上半截连着伞，一起歪过去 */
        const top = new Solid(),
          eave = H - bend - rise,
          rows = plain ? 1 : 2;
        pole(top, vec(0, -0.01, 0), vec(0, H - bend + 0.035, 0), {
          from: 0.022,
          to: 0.02,
          colours: wood,
          seed: i + 3,
          detail,
          sides: 7,
        });
        const from = top.pos.length / 3;
        for (let g = 0; g < n; g++) {
          const main = g % 2 ? b : a,
            light = blend(main, ink("#fff7ea"), 0.32),
            under = blend(main, ink("#8a5a60"), 0.35),
            at = (u: number, t: number) => {
              const q = ((g + u) / n) * Math.PI * 2,
                /* 伞骨撑着的地方高，两根骨中间往下塌一点 */
                far = R * t * (1 - 0.05 * Math.sin(Math.PI * u) * t);
              return vec(
                Math.sin(q) * far,
                eave + rise * (1 - t ** 1.25) - 0.03 * Math.sin(Math.PI * u) * t * t,
                Math.cos(q) * far,
              );
            },
            /* 和下面的荷叶边分得一样细，接缝才严 */
            us = plain ? [0, 1] : [0, 0.25, 0.5, 0.75, 1];
          for (const face of [1, -1]) {
            const ids = us.map((u) =>
              Array.from({ length: rows + 1 }, (_, k) => {
                const t = Math.max(0.02, k / rows),
                  p = at(u, t),
                  nn = at(Math.min(1, u + 0.05), t)
                    .sub(at(Math.max(0, u - 0.05), t))
                    .cross(at(u, Math.max(0.01, t - 0.05)).sub(at(u, Math.min(1, t + 0.05))))
                    .normalize()
                    .multiplyScalar(face);
                return top.put(
                  {
                    p: [p.x, p.y - (face < 0 ? 0.006 : 0), p.z],
                    n: [nn.x, nn.y, nn.z],
                    ink: face > 0 ? blend(main, light, smooth(0.5, 1, nn.y) * 0.5) : under,
                    skin: [u * 0.3, t * R],
                    open: face > 0 ? 1 : 0.75,
                  },
                  "plaster",
                  g,
                );
              }),
            );
            for (let c = 0; c + 1 < us.length; c++)
              for (let k = 0; k < rows; k++)
                if (face > 0) top.quad(ids[c][k + 1], ids[c + 1][k + 1], ids[c + 1][k], ids[c][k]);
                else top.quad(ids[c][k], ids[c + 1][k], ids[c + 1][k + 1], ids[c][k + 1]);
          }
          /* 伞边垂下来的一片片圆荷叶边 */
          const hem = str(v, "hem"),
            drop = R * (hem === "plain" ? 0.05 : hem === "fringe" ? 0.075 : 0.13),
            m = plain ? 1 : 4;
          for (const face of [1, -1]) {
            const edge = Array.from({ length: m + 1 }, (_, q) => {
              const u = q / m,
                p = at(u, 1),
                nn = vec(p.x, 0.12, p.z).normalize().multiplyScalar(face),
                low = p
                  .clone()
                  .add(
                    vec(
                      p.x * 0.03,
                      -drop * (hem === "scallop" ? 0.42 + 0.58 * Math.sin(Math.PI * u) ** 0.6 : 1),
                      p.z * 0.03,
                    ),
                  );
              return [p, low].map((e, w) =>
                top.put(
                  {
                    p: [e.x, e.y, e.z],
                    n: [nn.x, nn.y, nn.z],
                    ink: face > 0 ? (w ? light : main) : under,
                    skin: [u, w],
                  },
                  "plaster",
                  g,
                ),
              );
            });
            for (let q = 0; q < m; q++)
              if (face > 0) top.quad(edge[q][1], edge[q + 1][1], edge[q + 1][0], edge[q][0]);
              else top.quad(edge[q][0], edge[q + 1][0], edge[q + 1][1], edge[q][1]);
          }
          /* 流苏：一绺绺小穗子，两面都看得见 */
          if (hem === "fringe" && !plain)
            for (let q = 0; q < (detail ? 3 : 5); q++) {
              const w = detail ? 3 : 5,
                [u0, u1] = [(q + 0.14) / w, (q + 0.86) / w],
                low = -drop,
                ends = [u0, u1].map((u) => at(u, 1).add(vec(0, low, 0))),
                tip = ends[0]
                  .clone()
                  .lerp(ends[1], 0.5)
                  .add(vec(0, -R * 0.055, 0)),
                nn = vec(tip.x, 0, tip.z).normalize();
              for (const s of [1, -1]) {
                const ids = [ends[0], tip, ends[1]].map((p) =>
                  top.put(
                    {
                      p: [p.x * 1.03, p.y, p.z * 1.03],
                      n: [nn.x * s, 0.1, nn.z * s],
                      ink: g % 2 ? a : b,
                      skin: [0, 0],
                    },
                    "plaster",
                    g,
                  ),
                );
                if (s > 0) top.tri(ids[0], ids[1], ids[2]);
                else top.tri(ids[0], ids[2], ids[1]);
              }
            }
          /* 伞骨 */
          if (!detail && g % 2 === 0)
            limb(
              {
                path: [at(0, 0.06).add(vec(0, -0.012, 0)), at(0, 0.98).add(vec(0, -0.012, 0))],
                radius: () => 0.0055,
                around: 4,
                rows: 1,
                colours: wood,
              },
              top,
            );
        }
        /* 整张伞面是一块布，从上往下看成一张方的：中间、伞骨上绷着，越往边上越活 */
        sew(top, from, {
          at: (u, w) => {
            const [x, z] = [(u * 2 - 1) * R, (w * 2 - 1) * R],
              t = Math.min(1.3, Math.hypot(x, z) / R);
            return vec(x, eave + rise * (1 - t ** 1.25), z);
          },
          free: (u, w) => {
            const t = Math.hypot(u * 2 - 1, w * 2 - 1);
            return smooth(0.08, 0.95, t) * (t > 1.18 ? 0 : 1);
          },
          where: (_, p) => [p.x / R / 2 + 0.5, p.z / R / 2 + 0.5],
          out: vec(0, 1, 0),
          give: 1,
          hz: 2.1,
          hush: 0.13,
          belly: 0.02,
          firm: 0.7,
        });
        knob(top, [0, H - bend + 0.045, 0], 0.03, str(v, "wood"), "wood", detail, i);
        into.add(top, place([0, bend, 0], i, 1, tilt));
      },
    ),
    ...looks(
      "lounger",
      {
        long: v.long,
        back: v.back,
        slats: v.slats,
        wood: v.wood,
        towel: v.towel,
        a: str(v, "towel") === "none" ? 0 : v.a,
      },
      (l, i, detail) => {
        const into = l.solid,
          r = dice(i * 35 + 9),
          plain = detail === 2,
          L = num(v, "long"),
          a = (num(v, "back") * Math.PI) / 180,
          n = num(v, "slats"),
          wood = woodInk(str(v, "wood")),
          W = 0.165,
          seatY = 0.165,
          /* 折一下：前面一段平躺，后面一段立起来 */
          flatL = L * 0.56,
          backL = L * 0.46,
          at = (d: number) =>
            d < flatL
              ? vec(0, seatY + 0.012 * (1 - d / flatL), flatL / 2 - d + 0.06)
              : vec(0, seatY + Math.sin(a) * (d - flatL), -flatL / 2 + 0.06 - Math.cos(a) * (d - flatL)),
          up = (d: number) => (d < flatL ? vec(0, 1, 0) : vec(0, Math.cos(a), Math.sin(a)));
        for (const s of [1, -1]) {
          const x = s * (W - 0.025);
          timber(into, [at(0).setX(x), at(flatL - 0.001).setX(x)], {
            wide: 0.034,
            tall: 0.045,
            colours: wood,
            seed: i * 3 + s,
            bevel: 0.006,
          });
          timber(into, [at(flatL - 0.02).setX(x), at(flatL + backL).setX(x)], {
            wide: 0.034,
            tall: 0.045,
            up: up(flatL + 0.1),
            colours: wood,
            seed: i * 3 + s + 4,
            bevel: 0.006,
          });
          for (const z of [flatL / 2, -flatL / 2 + 0.1])
            timber(into, [vec(x, -0.05, z), vec(x, seatY - 0.012, z)], {
              wide: 0.045,
              tall: 0.045,
              colours: wood,
              seed: i * 3 + s + 8,
              bevel: 0.007,
            });
          /* 椅背后面的撑杆 */
          const top = at(flatL + backL * 0.62).setX(x);
          timber(into, [vec(x, seatY - 0.02, Math.max(top.z - 0.2, -flatL / 2 - backL * 0.85)), top], {
            wide: 0.028,
            tall: 0.03,
            up: vec(1, 0, 0),
            colours: wood,
            seed: i * 3 + s + 12,
            bevel: 0.005,
          });
          timber(
            into,
            [
              vec(x, -0.05, Math.max(top.z - 0.2, -flatL / 2 - backL * 0.85)),
              vec(x, seatY, Math.max(top.z - 0.2, -flatL / 2 - backL * 0.85)),
            ],
            { wide: 0.04, tall: 0.04, colours: wood, seed: i * 3 + s + 16, bevel: 0.006 },
          );
          timber(
            into,
            [
              vec(x, seatY - 0.03, -flatL / 2 + 0.1),
              vec(x, seatY - 0.03, Math.max(top.z - 0.2, -flatL / 2 - backL * 0.85)),
            ],
            { wide: 0.028, tall: 0.034, colours: wood, seed: i * 3 + s + 20, bevel: 0.005 },
          );
        }
        for (let k = 0; k < n; k++) {
          const d = ((k + 0.5) / n) * (flatL + backL) * 0.985,
            p = at(d).addScaledVector(up(d), 0.034),
            w = ((flatL + backL) / n) * 0.88;
          timber(into, [p.clone().setX(-W - r.of(0, 0.006)), p.clone().setX(W + r.of(0, 0.006))], {
            wide: w,
            tall: 0.024,
            up: up(d),
            colours: wood,
            seed: i * 7 + k + 30,
            bevel: plain ? 0.002 : 0.0065,
          });
        }
        const on2 = (d: number, h: number) => at(d).addScaledVector(up(d), h);
        if (str(v, "towel") === "towel") {
          /* 毛巾从椅背顶上搭过去，顺着躺下来，前头垂一截 */
          const all = flatL + backL,
            stops = [
              all * 0.985,
              all * 0.86,
              flatL + 0.07,
              flatL + 0.02,
              flatL - 0.05,
              flatL * 0.5,
              0.03,
              0.0,
            ],
            line = stops.map((d) => on2(d, 0.049));
          line.unshift(on2(all * 0.99, 0.02).add(vec(0, 0, -0.035)), on2(all, 0.052));
          line.splice(1, 1);
          line.push(on2(0, 0.035).add(vec(0, 0, 0.012)), on2(0, -0.09).add(vec(0, 0, 0.02)));
          runner(into, line, vec(-1, 0, 0), {
            wide: W * 1.36,
            colour: str(v, "a"),
            stripe: "#fbefda",
            detail,
          });
        } else if (str(v, "towel") === "pillow")
          cushion(
            into,
            place(
              [0, on2(flatL + backL * 0.68, 0).y, on2(flatL + backL * 0.68, 0).z],
              0,
              1,
              Math.PI / 2 - 0 - ((90 - num(v, "back")) * Math.PI) / 180,
              0,
            ).multiply(place([0, 0.044, 0])),
            {
              w: W * 1.5,
              d: 0.16,
              h: 0.075,
              colour: "#f8ead0",
              stripe: str(v, "a"),
              detail,
              seed: i,
            },
          );
      },
    ),
    /* 小圆桌和两只矮凳：桌上一壶果汁 */
    ...looks("parasol-table", { wood: v.wood, a: v.a }, (l, i, detail) => {
      const into = l.solid,
        wood = woodInk(str(v, "wood")),
        disc = (at: [number, number, number], r: number, t: number, seed: number) => {
          const look = wooden(wood, 0.5),
            one = new Solid();
          turned(
            one,
            [
              [r * 0.95, 0],
              [r, 0.004],
              [r, t - 0.004],
              [r * 0.96, t],
              [0, t],
            ],
            detail === 2 ? 8 : 16,
            {
              stuff: "wood",
              crisp: true,
              seed,
              ink: (_t, n) =>
                n.y > 0.8 ? blend(look.face, ink(wood.light), 0.4) : n.y > 0.2 ? look.edge : look.side,
            },
          );
          into.add(one, place(at));
        },
        legs = (x: number, z: number, h: number, r: number, seed: number) => {
          for (let k = 0; k < 3; k++) {
            const q = k * 2.094 + seed;
            timber(
              into,
              [
                vec(x + Math.cos(q) * r * 0.5, h, z + Math.sin(q) * r * 0.5),
                vec(x + Math.cos(q) * r * 0.95, -0.04, z + Math.sin(q) * r * 0.95),
              ],
              { wide: 0.03, tall: 0.03, colours: wood, seed: seed + k, bevel: 0.005 },
            );
          }
        };
      disc([0, 0.29, 0], 0.2, 0.026, i);
      legs(0, 0, 0.295, 0.2, i + 0.3);
      for (const [x, z] of [
        [0.33, 0.08],
        [-0.16, 0.31],
      ]) {
        disc([x, 0.165, z], 0.1, 0.03, i + 3);
        legs(x, z, 0.17, 0.1, x * 9 + 1);
      }
      bottle(into, place([-0.05, 0.316, -0.05], 0.4), {
        tall: 0.19,
        r: 0.036,
        colour: "#e2a35c",
        label: str(v, "a"),
        seed: 2,
        detail,
      });
      for (const [x, z, c] of [
        [0.075, 0.0, "#e59a55"],
        [0.0, 0.085, "#dc7f72"],
      ] as [number, number, string][])
        turned(
          into,
          [
            [0.019, 0],
            [0.026, 0.05],
            [0.0262, 0.0504],
            [0.028, 0.068],
            [0.022, 0.068],
            [0, 0.056],
          ],
          detail === 2 ? 5 : 9,
          {
            stuff: "plaster",
            m: place([x, 0.316, z]),
            ink: (t) => (t < 0.3 ? ink(c) : t < 0.7 ? ink("#f2ecdf") : ink(c)),
          },
        );
    }),
    /* 大浴巾：铺在草上，一头卷着边，搁一只球 */
    ...looks("parasol-mat", { a: v.a }, (l, i, detail) => {
      const n = 7,
        path = Array.from({ length: n + 1 }, (_, k) =>
          vec(0, 0.03 + 0.007 * Math.sin(k * 1.7 + i), 0.44 - (0.88 * k) / n),
        );
      runner(l.solid, path.reverse(), vec(-1, 0, 0), {
        wide: 0.46,
        colour: str(v, "a"),
        stripe: "#fbefda",
        detail,
        thick: 0.014,
      });
      cushion(l.solid, place([0, 0.04, -0.33], 0.05), {
        w: 0.3,
        d: 0.17,
        h: 0.07,
        colour: "#f8ead0",
        stripe: str(v, "a"),
        detail,
        seed: i,
      });
      /* 沙滩球：六瓣，三种颜色 */
      const c = [str(v, "a"), "#fff3df", "#f0c566"],
        one = new Solid(),
        R = 0.082,
        around = [18, 12, 6][detail],
        rows = [10, 7, 4][detail];
      for (let g = 0; g < around; g++) {
        const own = ink(c[Math.floor((g / around) * 6) % 3]);
        let last: number[] = [];
        for (let k = 0; k <= rows; k++) {
          const e = (k / rows) * Math.PI,
            row = [g, g + 1].map((q) => {
              const a = (q / around) * Math.PI * 2,
                m = vec(Math.sin(a) * Math.sin(e), -Math.cos(e), Math.cos(a) * Math.sin(e));
              return one.put(
                {
                  p: [m.x * R, m.y * R, m.z * R],
                  n: [m.x, m.y, m.z],
                  ink: blend(
                    blend(own, ink("#fffaf0"), smooth(0.3, 1, m.y) * 0.3),
                    ink("#7a5a70"),
                    smooth(0, -1, m.y) * 0.3,
                  ),
                  skin: [a, e],
                },
                "plaster",
                3,
              );
            });
          if (k) one.quad(last[0], last[1], row[1], row[0]);
          last = row;
        }
      }
      l.solid.add(one, place([0.36, R * 0.96, 0.2], i, 1, 0.5, 0.35));
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 25 + 31),
      chair = on(v, "chair"),
      under = str(v, "under"),
      L = num(v, "long"),
      feet: Foot[] = [
        { x: chair ? -0.24 : 0, z: chair ? -0.12 : 0, rx: 0.115, rz: 0.115, bare: 0.1, dark: 0.5 },
      ],
      puts = [
        {
          piece: site.seed % LOOKS,
          m: place([feet[0].x, 0, feet[0].z], r.of(-0.5, 0.5)),
          tint: r.of(0.98, 1.02),
          lie: false,
        },
      ],
      blocks: NonNullable<ReturnType<Asset["lay"]>["blocks"]> = [
        { t: "post", x: feet[0].x, z: feet[0].z, r: 0.12, top: 0.08 },
      ];
    if (chair && under === "table") {
      /* 小圆桌挨着伞柱，凳子朝外 */
      const [x, z] = [0.16, 0.14];
      puts.push({
        piece: LOOKS * 2 + (site.seed % LOOKS),
        m: place([x, 0, z], r.of(-0.3, 0.3)),
        tint: r.of(0.95, 1.05),
        lie: true,
      });
      feet.push(
        { x, z, rx: 0.19, rz: 0.19, bare: 0.08, dark: 0.45 },
        { x: x + 0.3, z: z + 0.08, rx: 0.1, rz: 0.1, bare: 0.06, dark: 0.4 },
        { x: x - 0.14, z: z + 0.29, rx: 0.1, rz: 0.1, bare: 0.06, dark: 0.4 },
      );
      blocks.push({ t: "post", x, z, r: 0.2, top: 0.31 });
    } else if (chair && under === "mat") {
      const yaw = -0.5 + r.of(-0.12, 0.12),
        [x, z] = [0.16, 0.12];
      puts.push({ piece: LOOKS * 3 + (site.seed % LOOKS), m: place([x, 0, z], yaw), tint: 1, lie: true });
      for (const t of [-0.33, -0.11, 0.11, 0.33])
        for (const e of [-0.12, 0.12])
          feet.push({
            x: x + Math.sin(yaw) * t + Math.cos(yaw) * e,
            z: z + Math.cos(yaw) * t - Math.sin(yaw) * e,
            rx: 0.15,
            rz: 0.15,
            bare: 0.02,
            dark: 0.25,
          });
      feet.push({
        x: x + Math.cos(yaw) * 0.36 + Math.sin(yaw) * 0.2,
        z: z - Math.sin(yaw) * 0.36 + Math.cos(yaw) * 0.2,
        rx: 0.06,
        rz: 0.06,
        bare: 0.04,
        dark: 0.4,
      });
    } else if (chair) {
      const yaw = -0.72 + r.of(-0.12, 0.12),
        [x, z] = [0.2, 0.1];
      puts.push({
        piece: LOOKS + (site.seed % LOOKS),
        m: place([x, 0, z], yaw),
        tint: r.of(0.95, 1.05),
        lie: true,
      });
      feet.push({
        x: x - Math.sin(yaw) * 0.05,
        z: z - Math.cos(yaw) * 0.05,
        rx: 0.17,
        rz: L * 0.42,
        yaw,
        bare: 0.07,
        dark: 0.4,
      });
      for (const t of [-0.3, 0, 0.3])
        blocks.push({
          t: "post",
          x: x + Math.sin(yaw) * L * t,
          z: z + Math.cos(yaw) * L * t,
          r: 0.15,
          top: 0.2,
        });
    }
    return stand(site, 0.75, { puts, feet, blocks });
  },
};

export const seesaw: Asset = {
  id: "seesaw",
  name: "跷跷板",
  group: "yard",
  place: "point",
  span: 0.6,
  deal: 4,
  staging: { as: ["near", "hero"], mood: ["garden", "village", "town", "festival"], wide: 0.65 },
  knobs: [
    { ...metres("long", "板多长", 0.6, 2, 1.16, 0.02), roam: [0.96, 1.36] } as Knob,
    { ...metres("wide", "板多宽", 0.1, 0.36, 0.18, 0.01), roam: [0.15, 0.22] } as Knob,
    { ...metres("thick", "板多厚", 0.03, 0.12, 0.066, 0.002), roam: [0.05, 0.075] } as Knob,
    { ...metres("high", "支点多高", 0.12, 0.5, 0.26, 0.01), roam: [0.2, 0.31] } as Knob,
    { t: "num", key: "tip", name: "往哪边翘", min: -1, max: 1, step: 0.05, at: 0.85, d: 2, roam: [0.35, 1] },
    {
      t: "sel",
      key: "prop",
      name: "支着的",
      at: "panel",
      options: [
        ["panel", "两片圆头木架"],
        ["log", "一截圆木"],
        ["frame", "人字架"],
      ],
      roam: ["panel", "log", "frame"],
    },
    { ...metres("stand", "支架多宽", 0.12, 0.5, 0.29, 0.01), roam: [0.24, 0.34] } as Knob,
    {
      t: "sel",
      key: "seat",
      name: "坐的地方",
      at: "block",
      options: [
        ["block", "垫一块木头"],
        ["cushion", "软垫"],
        ["chair", "带靠背的小座"],
      ],
      roam: ["block", "cushion", "chair"],
    },
    { ...metres("grip", "把手多高", 0, 0.2, 0.1, 0.005), roam: [0.08, 0.12] } as Knob,
    {
      t: "col",
      key: "plank",
      name: "板",
      at: "#c98f62",
      roam: ["#c98f62", "#c98f62", "#d6796a", "#8fb09c", "#e3b765", "#8fabc0"],
    },
    {
      t: "col",
      key: "wood",
      name: "支架",
      at: "#a97657",
      roam: ["#a97657", "#a97657", "#8f6a54", "#c49a72"],
    },
    when("seat", ["cushion"], {
      t: "col",
      key: "fabric",
      name: "软垫",
      at: "#e2a08a",
      roam: ["#e2a08a", "#8fb0a6", "#e2b766", "#f3e4c6"],
    }),
    { t: "col", key: "metal", name: "把手", at: "#8f8a88", roam: ["#8f8a88", "#8f8a88", "#c9a25f"] },
  ],
  pieces: (v) => [
    ...looks(
      "seesaw",
      { ...v, tip: 0, plank: 0, metal: 0, seat: 0, fabric: 0, grip: 0, long: 0 },
      (l, i, detail) => {
        const into = l.solid,
          plain = detail === 2,
          W = num(v, "wide"),
          H = num(v, "high"),
          S = num(v, "stand") / 2,
          wood = woodInk(str(v, "wood"));
        const prop = str(v, "prop");
        if (prop === "log") {
          /* 一截横着的粗圆木，两边各塞一块木楔 */
          const R = H * 0.5;
          pole(into, vec(0, R - 0.012, -W / 2 - 0.07), vec(0, R - 0.012, W / 2 + 0.07), {
            from: R,
            colours: { base: "#a08069", light: "#c0a083", shade: "#776052" },
            pale: "#efcda0",
            ends: "both",
            seed: i + 3,
            detail,
            sides: 11,
          });
          for (const s of [1, -1])
            timber(into, [vec(s * R * 1.02, 0.022, -W * 0.5), vec(s * R * 1.02, 0.022, W * 0.5)], {
              wide: 0.07,
              tall: 0.06,
              colours: wood,
              seed: i + s + 9,
              bevel: 0.008,
            });
          /* 圆木顶到轴的那一小截：一只木托 */
          timber(into, [vec(0, R * 1.8, 0), vec(0, H - num(v, "thick") * 0.4, 0)], {
            wide: 0.07,
            tall: W * 0.8,
            colours: wood,
            seed: i + 12,
            bevel: 0.007,
          });
          return;
        }
        if (prop === "frame") {
          /* 人字架：前后各两根斜木头搭成尖，一根轴穿过去 */
          for (const s of [1, -1]) {
            const z = s * (W / 2 + 0.03);
            for (const e of [1, -1])
              timber(into, [vec(e * S, -0.06, z + s * 0.02), vec(-e * S * 0.13, H + 0.055, z + e * 0.012)], {
                wide: 0.046,
                tall: 0.05,
                up: vec(0, 0, 1),
                colours: wood,
                seed: i * 3 + s + e * 2 + 8,
                bevel: plain ? 0 : 0.007,
              });
            timber(into, [vec(-S * 0.62, H * 0.34, z + s * 0.018), vec(S * 0.62, H * 0.34, z + s * 0.018)], {
              wide: 0.03,
              tall: 0.036,
              colours: wood,
              seed: i + s + 20,
              bevel: 0.005,
            });
          }
          pole(into, vec(0, H, -W / 2 - 0.085), vec(0, H, W / 2 + 0.085), {
            from: 0.022,
            colours: woodInk("#d8a56c"),
            ends: "both",
            seed: i + 5,
            detail,
            sides: 7,
          });
          return;
        }
        /* 两片圆头的支架夹着板子，一根轴穿过去 */
        for (const s of [1, -1]) {
          const rim: XY[] = [
              [-S, -0.07],
              [S, -0.07],
            ],
            m = plain ? 3 : 7;
          for (let k = 0; k <= m; k++) {
            const q = (k / m) * Math.PI;
            rim.push([Math.cos(q) * S * 0.4, H + Math.sin(q) * S * 0.4]);
          }
          slab(into, flat([0, 0, s * (W / 2 + 0.032)], s > 0 ? 0 : Math.PI), {
            ...wooden(wood, 0.45),
            rim,
            from: -0.024,
            thick: 0.05,
            bevel: plain ? 0 : 0.008,
            back: true,
            seed: i * 3 + s,
            open: (_x, y) => 0.65 + 0.35 * smooth(0, 0.1, y),
          });
          const one = new Solid();
          knob(one, [0, 0, 0], 0.03, "#d8a56c", "wood", detail, i + s);
          into.add(one, place([0, H, s * (W / 2 + 0.062)]));
        }
        timber(into, [vec(-S * 0.7, 0.045, 0), vec(S * 0.7, 0.045, 0)], {
          wide: W + 0.05,
          tall: 0.04,
          colours: wood,
          seed: i + 9,
          bevel: 0.007,
        });
      },
    ),
    /* 板子单独一块，平平地造在轴上：翘多少写在矩阵里，压着哪头哪头沉 */
    ...looks("seesaw-plank", { ...v, tip: 0, high: 0, stand: 0, prop: 0 }, (l, i, detail) => {
      const top = l.solid,
        plain = detail === 2,
        L = num(v, "long") / 2,
        W = num(v, "wide"),
        TK = num(v, "thick"),
        G = num(v, "grip"),
        wood = woodInk(str(v, "wood")),
        plank = woodInk(str(v, "plank")),
        steel = stoneInk(str(v, "metal"));
      timber(top, [vec(-L, 0, 0), vec(-L * 0.93, 0, 0), vec(L * 0.93, 0, 0), vec(L, 0, 0)], {
        wide: W,
        tall: TK,
        colours: plank,
        seed: i + 12,
        bevel: plain ? 0.003 : 0.011,
        slim: 0.16,
      });
      for (const s of [1, -1]) {
        /* 坐的地方加厚一块，前面一个弯把手 */
        const seat = str(v, "seat");
        if (seat === "cushion")
          cushion(top, place([s * L * 0.83, TK * 0.45, 0]), {
            w: Math.min(0.2, L * 0.3),
            d: W * 1.02,
            h: 0.06,
            colour: str(v, "fabric"),
            detail,
            seed: i + s,
          });
        else
          timber(top, [vec(s * L * 0.72, TK * 0.62, 0), vec(s * L * 0.93, TK * 0.62, 0)], {
            wide: W * 0.92,
            tall: TK * 0.42,
            colours: wood,
            seed: i + s + 14,
            bevel: 0.007,
          });
        if (seat === "chair") {
          /* 靠背：两根小柱夹两条横板，往外仰一点 */
          const at = (y: number, z: number) => vec(s * (L * 0.93 + y * 0.18), TK * 0.45 + y, z);
          for (const z of [1, -1])
            timber(top, [at(-0.01, z * W * 0.4), at(0.19, z * W * 0.4)], {
              wide: 0.026,
              tall: 0.026,
              colours: wood,
              seed: i + s + z + 20,
              bevel: plain ? 0 : 0.004,
            });
          for (const y of [0.095, 0.165])
            timber(top, [at(y, -W * 0.52), at(y, W * 0.52)], {
              wide: 0.02,
              tall: 0.046,
              colours: plank,
              seed: i + s + Math.round(y * 100) + 24,
              bevel: plain ? 0 : 0.005,
            });
        }
        if (G > 0.01) {
          const x = s * L * 0.6,
            y = TK * 0.45,
            w = W * 0.3;
          limb(
            {
              path: [
                vec(x, y, -w),
                vec(x, y + G * 0.72, -w),
                vec(x, y + G, -w * 0.62),
                vec(x, y + G, w * 0.62),
                vec(x, y + G * 0.72, w),
                vec(x, y, w),
              ],
              radius: () => 0.0135,
              around: plain ? 4 : 7,
              rows: plain ? 5 : 16,
              colours: { base: steel.base, light: steel.light, shade: steel.shade },
              stuff: "plaster",
              seed: i,
            },
            top,
          );
        }
      }
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 41 + 3),
      L = num(v, "long") / 2,
      H = num(v, "high"),
      S = num(v, "stand") / 2,
      W = num(v, "wide"),
      look = site.seed % LOOKS,
      tint = r.of(0.96, 1.04),
      /* 翘到头，低的那边刚好碰地 */
      most = Math.asin(Math.min(0.9, (H - num(v, "thick") * 0.2) / L)),
      tip = most * num(v, "tip") * (look % 2 ? -1 : 1);
    return stand(site, 0.6, {
      puts: [
        { piece: look, m: place([0, 0, 0]), lie: true, tint },
        {
          piece: LOOKS + look,
          m: place([0, H, 0], 0, 1, 0, tip),
          lie: true,
          tint,
          part: true,
          split: true,
          joint: "tip",
          room: L,
        },
      ],
      feet: [
        { x: 0, z: 0, rx: S * 0.95, rz: W * 0.5 + 0.05, bare: 0.1, dark: 0.55 },
        /* 两头：起落的时候脚蹬出来的 */
        ...[1, -1].map((s) => ({ x: s * L * 0.84, z: 0, rx: 0.13, rz: 0.12, bare: 0.05, dark: 0.15 })),
      ],
      /* 板子不在这里：球压得动它，见 life/cushion.ts */
      blocks: [{ t: "post", x: 0, z: 0, r: Math.max(0.06, S * 0.5), top: H * 0.8 }],
    });
  },
};

export default [rooted(parasol), rooted(seesaw, { at: 0.8 })];
