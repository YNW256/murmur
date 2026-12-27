import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { num, on, str, type Asset, type Detail, type Knob } from "../../engine/things/types";
import { metres } from "../houses/common";
import { timber } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { baguette, heap, loaf } from "../props/goods";
import { bouquet } from "../props/greens";
import { turn } from "../props/turn";
import { cropInk } from "./crops";
import { LOOKS, looks, stand, vec } from "./common";
import { knob } from "./posts";

const SPAN = 0.6,
  STEEL: WoodInk = { base: "#9a918b", light: "#c9c0b6", shade: "#726c70" };

/** 一根弯管 */
const tube = (into: Solid, path: T.Vector3[], r: number, colours: WoodInk, detail: Detail, seed = 1) =>
  limb(
    {
      path,
      radius: () => r,
      around: [7, 6, 4][detail],
      rows: Math.max(1, path.length > 2 ? path.length * [4, 3, 1][detail] : 1),
      colours,
      stuff: "plaster",
      cap: true,
      seed,
    },
    into,
  );
/** 一个圈：轮胎、车圈。绕着 z 轴 */
const hoopOf = (
  into: Solid,
  o: {
    at: T.Vector3;
    R: number;
    r: number;
    flat?: number;
    colours: WoodInk;
    detail: Detail;
    from?: number;
    to?: number;
  },
) => {
  const [a0, a1] = [o.from ?? 0, o.to ?? Math.PI * 2],
    n = Math.max(3, Math.round(([20, 14, 9][o.detail] * (a1 - a0)) / 6.283)),
    m = [7, 5, 4][o.detail],
    [base, light, shade] = [ink(o.colours.base), ink(o.colours.light), ink(o.colours.shade)],
    ids = Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n,
        out = vec(Math.sin(a), Math.cos(a), 0);
      return Array.from({ length: m + 1 }, (_, j) => {
        const b = (j / m) * Math.PI * 2 + Math.PI / m,
          nn = out
            .clone()
            .multiplyScalar(Math.cos(b))
            .add(vec(0, 0, Math.sin(b))),
          p = o.at
            .clone()
            .addScaledVector(out, o.R + Math.cos(b) * o.r)
            .add(vec(0, 0, Math.sin(b) * o.r * (o.flat ?? 1)));
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [nn.x, nn.y, nn.z],
            ink: blend(
              blend(base, light, smooth(0, 1, nn.y) * 0.6 + (Math.abs(nn.z) > 0.6 ? 0.15 : 0)),
              shade,
              smooth(0, -1, nn.y) * 0.45,
            ),
            skin: [b * o.r, a * o.R],
          },
          "plaster",
          3,
        );
      });
    });
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) into.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
};

/** 老式自行车：胖胖的轮子，弯弯的车架，车前藤篮里装满花 */
export const bicycle: Asset = {
  id: "bicycle",
  name: "自行车",
  group: "yard",
  place: "point",
  span: SPAN,
  deal: 3,
  staging: { as: ["hero", "near"], mood: ["village", "town", "garden", "coast", "festival"], wide: 0.5 },
  knobs: [
    { ...metres("wheel", "轮子多大", 0.14, 0.34, 0.215, 0.005), roam: [0.18, 0.245] } as Knob,
    { ...metres("tyre", "轮胎多粗", 0.014, 0.06, 0.039, 0.001), roam: [0.028, 0.045] } as Knob,
    { t: "num", key: "spokes", name: "几根辐条", min: 4, max: 14, step: 1, at: 7, d: 0, roam: [6, 9] },
    { ...metres("long", "车身多长", 0.5, 1.1, 0.72, 0.01), roam: [0.66, 0.8] } as Knob,
    { ...metres("seat", "车座多高", 0.36, 0.9, 0.58, 0.01), roam: [0.53, 0.64] } as Knob,
    { ...metres("pipe", "车架多粗", 0.01, 0.034, 0.021, 0.001), roam: [0.018, 0.024] } as Knob,
    {
      t: "sel",
      key: "frame",
      name: "车架",
      at: "step",
      options: [
        ["step", "弯弯的低梁"],
        ["bar", "平直的高梁"],
      ],
      roam: ["step", "bar"],
    },
    {
      t: "num",
      key: "basket",
      name: "篮子多大",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.9, 1.25],
    },
    {
      t: "sel",
      key: "front",
      name: "车前",
      at: "wicker",
      options: [
        ["wicker", "藤篮"],
        ["crate", "小木箱"],
      ],
      roam: ["wicker", "crate"],
    },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.5, d: 2 },
    { t: "tog", key: "flowers", name: "篮子里有花", at: true },
    {
      t: "sel",
      key: "goods",
      name: "篮子里",
      at: "flowers",
      options: [
        ["flowers", "花"],
        ["bread", "面包"],
        ["fruit", "果子"],
      ],
      roam: ["flowers", "flowers", "bread", "fruit"],
    },
    {
      t: "sel",
      key: "rear",
      name: "车后",
      at: "none",
      options: [
        ["none", "没有架子"],
        ["roll", "架子上一卷毯子"],
        ["box", "架子上一只木箱"],
        ["parcel", "架子上一只包裹"],
      ],
      roam: ["none", "roll", "box", "parcel"],
    },
    {
      t: "col",
      key: "paint",
      name: "车架",
      at: "#d2745f",
      roam: ["#d2745f", "#8fae9b", "#8aa6bf", "#e4b563", "#ecdcc0", "#c98a86", "#6f8f86"],
    },
    {
      t: "col",
      key: "rubber",
      name: "轮胎",
      at: "#f2e4cd",
      roam: ["#f2e4cd", "#f2e4cd", "#8d7a70", "#b98f6d"],
    },
    { t: "col", key: "bloom", name: "花", at: "#fff1e0", roam: ["#fff1e0", "#f3b0ba", "#f3cf7a", "#c9a7dc"] },
  ],
  pieces: (v) => [
    ...looks("bicycle", { ...v, lean: 0, rubber: 0, spokes: 0 }, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        R = num(v, "wheel"),
        tyre = num(v, "tyre"),
        /* 车身再短，两只轮子也不叠到一起 */ half = Math.max(
          num(v, "long") / 2,
          num(v, "wheel") + num(v, "tyre") * 1.6,
        ),
        S = Math.max(num(v, "seat"), R * 1.5 + 0.1),
        P = num(v, "pipe"),
        paint = woodInk(str(v, "paint")),
        steel = STEEL,
        leather = woodInk("#9b6a50"),
        front = vec(half, R + tyre * 0.6, 0),
        back = vec(-half, R + tyre * 0.6, 0),
        /* 车头管、中轴、座管顶：整副车架都从这三点连出去 */
        head = vec(half - 0.105, S * 0.94, 0),
        neck = vec(half - 0.075, S * 0.76, 0),
        axle = vec(-0.02, R * 0.92, 0),
        post = vec(-half * 0.42, S * 0.93, 0);
      /* 车架 */
      tube(
        into,
        [
          neck.clone().lerp(axle, -0.12),
          neck
            .clone()
            .lerp(axle, 0.4)
            .add(vec(-0.02, -0.055, 0)),
          axle,
        ],
        P * 1.12,
        paint,
        detail,
        1,
      );
      tube(
        into,
        str(v, "frame") === "bar"
          ? /* 高梁：从车头直直地连到座管顶上 */ [
              head.clone().add(vec(-0.006, -0.035, 0)),
              axle.clone().lerp(post, 0.9),
            ]
          : [
              head.clone().add(vec(-0.006, -0.04, 0)),
              head
                .clone()
                .lerp(axle, 0.5)
                .add(vec(-0.055, -0.02, 0)),
              axle.clone().lerp(post, 0.32),
            ],
        P * 0.9,
        paint,
        detail,
        2,
      );
      tube(into, [axle, post], P * 1.05, paint, detail, 3);
      tube(
        into,
        [neck.clone().add(vec(0.012, -0.05, 0)), head.clone().add(vec(-0.01, 0.045, 0))],
        P * 1.35,
        paint,
        detail,
        4,
      );
      for (const s of [1, -1]) {
        const w = s * (tyre + P * 1.1);
        /* 前叉、后面上下两根 */
        tube(
          into,
          [
            neck.clone().add(vec(0.01, -0.035, 0)),
            neck.clone().lerp(front, 0.35).setZ(w),
            front
              .clone()
              .add(vec(-0.004, 0, 0))
              .setZ(w),
          ],
          P * 0.8,
          paint,
          detail,
          5 + s,
        );
        tube(into, [axle.clone().setZ(w * 0.7), back.clone().setZ(w)], P * 0.75, paint, detail, 7 + s);
        tube(
          into,
          [post.clone().lerp(axle, 0.16), post.clone().lerp(back, 0.35).setZ(w), back.clone().setZ(w)],
          P * 0.7,
          paint,
          detail,
          9 + s,
        );
      }
      /* 泥板：各盖着轮子上面一段 */
      for (const [c, a, b] of [
        [front, -0.8, 0.85],
        [back, -1.35, 0.6],
      ] as const)
        hoopOf(into, {
          at: c,
          R: R + tyre * 1.55,
          r: tyre * 0.36,
          flat: 3,
          colours: paint,
          detail,
          from: a,
          to: b,
        });
      /* 链罩和踏板 */
      if (!plain) {
        const w = tyre + P * 2.1;
        tube(
          into,
          [
            axle.clone().add(vec(0.03, 0, w)),
            axle.clone().lerp(back, 0.55).setZ(w),
            back.clone().add(vec(0.02, 0, w)),
          ],
          P * 1.25,
          paint,
          detail,
          11,
        );
        turnZ(into, axle.clone().setZ(w), R * 0.27, P * 1.9, paint, detail, 6);
        turnZ(into, axle.clone().setZ(w + P * 0.9), R * 0.09, P * 1.6, steel, 1, 7);
        for (const s of [1, -1]) {
          const from = axle.clone().setZ(s * (w + P * 1.2)),
            to = from.clone().add(vec(s * 0.075, -s * 0.05, 0));
          tube(into, [from, to], P * 0.42, steel, 1, 12);
          tube(
            into,
            [to.clone().add(vec(0, 0, -0.004 * s)), to.clone().add(vec(0, 0, s * 0.062))],
            P * 0.8,
            leather,
            1,
            13,
          );
        }
        /* 撑脚 */
        tube(
          into,
          [axle.clone().add(vec(-0.05, -0.02, -w * 0.6)), vec(axle.x - 0.1, 0.004, -w - 0.075)],
          P * 0.5,
          steel,
          1,
          14,
        );
      }
      /* 车把：从中间往两边、往后弯 */
      const stem = head.clone().add(vec(-0.014, 0.075, 0));
      tube(into, [head.clone(), stem], P * 0.72, steel, detail, 15);
      for (const s of [1, -1]) {
        const a = stem.clone().add(vec(0.012, 0.004, s * 0.08)),
          b = stem.clone().add(vec(-0.045, 0.03, s * 0.165)),
          c = stem.clone().add(vec(-0.125, 0.024, s * 0.18));
        tube(into, [stem, a, b, c], P * 0.62, steel, detail, 16);
        tube(
          into,
          [c.clone().lerp(b, 0.12), c.clone().add(vec(-0.055, -0.012, s * 0.004))],
          P * 1.02,
          leather,
          detail,
          17,
        );
      }
      if (!plain) knob(into, [stem.x - 0.04, stem.y + 0.05, 0.12], 0.02, "#e0b266", "plaster", detail, 3);
      /* 车座：前窄后宽，中间软软地凹下去 */
      tube(into, [post.clone(), post.clone().add(vec(-0.014, 0.05, 0))], P * 0.62, steel, detail, 18);
      const saddle = post.clone().add(vec(-0.02, 0.062, 0)),
        rows = plain ? 3 : 7,
        cols = plain ? 5 : 8,
        base = ink(leather.base),
        pale = blend(base, ink("#f0c8a0"), 0.45),
        dim = blend(base, ink("#4d3a44"), 0.35),
        ids = Array.from({ length: rows + 1 }, (_, k) => {
          const t = k / rows,
            x = 0.1 - 0.21 * t,
            w = 0.022 + 0.056 * smooth(0.25, 0.9, t),
            end = Math.sqrt(Math.max(0.03, 1 - (Math.abs(t - 0.5) * 2) ** 6)),
            y = 0.012 * (t - 0.4) ** 2 * 6;
          return Array.from({ length: cols + 1 }, (_, j) => {
            const a = (j / cols) * Math.PI * 2,
              n = vec((t - 0.5) * -0.5, Math.cos(a), Math.sin(a)).normalize();
            return into.put(
              {
                p: [saddle.x + x, saddle.y + y + Math.cos(a) * 0.026 * end, saddle.z + Math.sin(a) * w * end],
                n: [n.x, n.y, n.z],
                ink: blend(blend(base, pale, smooth(0.1, 1, n.y) * 0.7), dim, smooth(0, -1, n.y) * 0.6),
                skin: [Math.sin(a) * w, x],
              },
              "plaster",
              5,
            );
          });
        });
      for (let k = 0; k < rows; k++)
        for (let j = 0; j < cols; j++) into.quad(ids[k][j], ids[k][j + 1], ids[k + 1][j + 1], ids[k + 1][j]);
      for (const k of [0, rows])
        for (let j = 1; j + 1 < cols; j++)
          if (k) into.tri(ids[k][0], ids[k][j], ids[k][j + 1]);
          else into.tri(ids[k][0], ids[k][j + 1], ids[k][j]);
      /* 车后的架子，和架子上捆的东西 */
      const rear = str(v, "rear");
      if (rear !== "none") {
        const y = back.y + R + tyre * 2.1 + 0.022,
          [x0, x1] = [back.x - R * 0.62, Math.min(post.x - 0.04, back.x + R * 0.72)],
          mid = (x0 + x1) / 2,
          long = x1 - x0;
        for (const s of [1, -1]) {
          tube(
            into,
            [vec(x1, y, s * 0.042), vec(x0 + 0.02, y, s * 0.042), vec(x0, y, s * 0.02)],
            P * 0.42,
            steel,
            plain ? 2 : 1,
            20,
          );
          tube(
            into,
            [vec(mid, y, s * 0.042), back.clone().setZ(s * (tyre + P * 1.1))],
            P * 0.36,
            steel,
            2,
            21,
          );
        }
        if (!plain)
          for (const t of [0.2, 0.5, 0.8])
            tube(into, [vec(x0 + long * t, y, -0.042), vec(x0 + long * t, y, 0.042)], P * 0.34, steel, 2, 22);
        if (rear === "roll") {
          /* 横着一卷条纹毯子，两道皮带勒着 */
          const cloth = ["#8fb0a6", "#d98b76", "#e2b766", "#92a9c0"][i],
            one = new Solid(),
            r0 = 0.05,
            n = plain ? 1 : 7;
          turn(
            {
              steps: [
                { r: 0.001, y: -0.1 },
                { r: r0 * 0.9, y: -0.1 },
                ...Array.from({ length: n + 1 }, (_, k) => ({
                  r: r0,
                  y: -0.094 + (0.188 * k) / n,
                  edge: 0,
                  tag: String(k),
                })),
                { r: r0 * 0.9, y: 0.1 },
                { r: 0.001, y: 0.1 },
              ],
              sides: plain ? 6 : 10,
              rib: 0,
              wobble: 0.01,
              face: (nn, _p, luck, tag) => {
                const c = ink(+tag % 2 ? "#fbefda" : cloth);
                return Math.abs(nn.y) > 0.8
                  ? blend(c, ink("#8a5f58"), 0.12)
                  : c.multiplyScalar(0.96 + luck * 0.06);
              },
              edge: () => blend(ink(cloth), ink("#fff6e6"), 0.4),
              stuff: "plaster",
              round: 0.8,
              seed: i,
              detail,
            },
            one,
          );
          into.add(
            one,
            new T.Matrix4()
              .makeTranslation(mid, y + r0 + P * 0.4, 0)
              .multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
          );
          if (!plain)
            for (const s of [1, -1])
              hoopOf(into, {
                at: vec(mid, y + r0 + P * 0.4, s * 0.05),
                R: r0 + 0.001,
                r: 0.005,
                flat: 1.8,
                colours: leather,
                detail: 1,
              });
        } else {
          const box = rear === "box",
            [w, h, d] = box ? [Math.min(0.24, long + 0.04), 0.115, 0.17] : [0.17, 0.09, 0.15],
            c = box ? woodInk("#c2926a") : { base: "#c9a176", light: "#e3c49b", shade: "#97755a" };
          if (box) {
            /* 小木箱：四面板，里头一捧东西 */
            const t = 0.014;
            for (const s of [1, -1]) {
              for (const k of plain ? [0.5] : [0.25, 0.75]) {
                const yy = y + P * 0.4 + h * k,
                  tall = plain ? h : h * 0.46;
                timber(into, [vec(mid - w / 2, yy, (s * d) / 2), vec(mid + w / 2, yy, (s * d) / 2)], {
                  wide: t,
                  tall,
                  colours: c,
                  seed: i + k * 8 + s,
                  bevel: plain ? 0 : 0.003,
                });
                timber(
                  into,
                  [vec(mid + (s * w) / 2 - s * t, yy, -d / 2), vec(mid + (s * w) / 2 - s * t, yy, d / 2)],
                  { wide: t, tall, colours: c, seed: i + k * 9 + s + 20, bevel: plain ? 0 : 0.003 },
                );
              }
            }
            timber(into, [vec(mid - w / 2, y + h * 0.4, 0), vec(mid + w / 2, y + h * 0.4, 0)], {
              wide: d - 0.01,
              tall: 0.012,
              colours: c,
              seed: 3,
              bevel: 0,
            });
            const load = lump(),
              here = new T.Matrix4().makeTranslation(mid, 0, 0);
            heap(
              load,
              i % 2 ? "cabbage" : "fruit",
              { L: w - 0.03, W: d - 0.02, y: y + h + P * 0.4 },
              { seed: i + 2, detail: detail === 0 ? 1 : detail, fruit: "#e9a13f" },
            );
            into.add(load.solid, here);
            l.leafy.add(load.leafy, here);
          } else {
            timber(
              into,
              [vec(mid - w / 2, y + h / 2 + P * 0.3, 0), vec(mid + w / 2, y + h / 2 + P * 0.3, 0)],
              { wide: d, tall: h, colours: c, seed: i + 60, bevel: 0.006 },
            );
            for (const [x, zz, ww] of [
              [w + 0.003, d * 0.08, 0],
              [w * 0.07, d + 0.003, 0],
            ])
              timber(
                into,
                [vec(mid - x / 2, y + h / 2 + P * 0.3 + ww, 0), vec(mid + x / 2, y + h / 2 + P * 0.3, 0)],
                {
                  wide: zz,
                  tall: h + 0.004,
                  colours: { base: "#d2745f", light: "#eba48e", shade: "#9c5350" },
                  seed: 3,
                  bevel: 0,
                },
              );
          }
        }
      }
      /* 车前的篮子 */
      const K = num(v, "basket"),
        goods = str(v, "goods"),
        wicker = str(v, "front") === "wicker",
        fill = (at: T.Vector3, wide: number, tall: number) => {
          if (!on(v, "flowers") && goods === "flowers") return;
          if (goods === "flowers")
            bouquet(
              {
                at: at.clone().add(vec(0, tall, 0)),
                size: [wide * 0.92, wide * 0.62, wide * 0.92],
                leaf: 0.09 * K ** 0.6,
                count: plain ? 9 : 14,
                blooms: plain ? 4 : 7,
                bloom: str(v, "bloom"),
                seed: i * 7 + 3,
                detail: detail === 0 ? 0 : detail,
                ink: cropInk("#7fb558"),
              },
              l,
            );
          else if (goods === "bread")
            for (let k = 0; k < 4; k++)
              if (k < 3)
                baguette(
                  into,
                  place(
                    [at.x + (k - 1) * wide * 0.36, at.y + 0.02, at.z + (k % 2 ? -0.3 : 0.25) * wide],
                    k,
                    1,
                    0.12 * (k - 1),
                    -0.24 * (k - 1),
                  ),
                  { long: 0.27, r: 0.029, seed: i + k, detail },
                );
              else
                loaf(
                  into,
                  place([at.x + wide * 0.1, at.y + tall * 0.75, at.z + wide * 0.42], 1),
                  wide * 0.5,
                  i,
                  detail,
                );
          else {
            const one = lump();
            heap(
              one,
              "fruit",
              { L: wide * 1.5, W: wide * 1.5, y: tall + 0.012 },
              {
                seed: i + 5,
                detail: detail === 0 ? 1 : detail,
                fruit: ["#de6350", "#e9a13f", "#a9bf55", "#de6350"][i],
              },
            );
            into.add(one.solid, new T.Matrix4().makeTranslation(at));
          }
        };
      if (K > 0.05 && !wicker) {
        /* 小木箱：挂在车头前面，三道横板 */
        const [w, h, d] = [0.19 * K, 0.115 * K, 0.2 * K],
          c = woodInk("#c2926a"),
          at = head.clone().add(vec(0.075 + w / 2, -0.045 - h * 0.5, 0)),
          t = 0.014;
        for (const s of [1, -1])
          for (const k of plain ? [0.5] : [0.24, 0.76]) {
            const yy = at.y + h * k,
              tall = plain ? h : h * 0.46;
            timber(into, [vec(at.x - w / 2, yy, (s * d) / 2), vec(at.x + w / 2, yy, (s * d) / 2)], {
              wide: t,
              tall,
              colours: c,
              seed: i + k * 8 + s,
              bevel: plain ? 0 : 0.0035,
            });
            timber(into, [vec(at.x + s * (w / 2 - t), yy, -d / 2), vec(at.x + s * (w / 2 - t), yy, d / 2)], {
              wide: t,
              tall,
              colours: c,
              seed: i + k * 9 + s + 20,
              bevel: plain ? 0 : 0.0035,
            });
          }
        timber(into, [vec(at.x - w / 2, at.y + 0.008, 0), vec(at.x + w / 2, at.y + 0.008, 0)], {
          wide: d - 0.01,
          tall: 0.014,
          colours: c,
          seed: 4,
          bevel: 0,
        });
        fill(at, w * 0.55, h * 1.0);
      }
      if (K > 0.05 && wicker) {
        const one = new Solid(),
          [low, high, tall] = [0.074 * K, 0.1 * K, 0.115 * K],
          a = ink("#d5a46e"),
          b = ink("#ecc692"),
          line = plain ? 2 : 4,
          sides = plain ? 8 : 14;
        turn(
          {
            steps: [
              { r: 0.001, y: 0 },
              ...Array.from({ length: line + 1 }, (_, q) => ({
                r: low + ((high - low) * q) / line,
                y: (tall * q) / line,
              })),
            ],
            sides,
            rib: 0.0025,
            wobble: 0.01,
            face: (_n, p) =>
              (Math.round((Math.atan2(p.z, p.x) / 6.2832) * sides - 0.5) + Math.floor((p.y / tall) * line)) %
              2
                ? b
                : a,
            edge: () => ink("#b5835a"),
            open: (p) => 0.75 + 0.25 * smooth(0, tall * 0.4, p.y),
            stuff: "plaster",
            round: 0.5,
            seed: i,
            detail,
          },
          one,
        );
        turn(
          {
            steps: [
              { r: high * 0.9, y: tall - 0.012 },
              { r: high * 1.08, y: tall - 0.01 },
              { r: high * 1.09, y: tall + 0.01 },
              { r: high * 0.92, y: tall + 0.012 },
              { r: high * 0.8, y: tall - 0.03, rib: 0 },
              { r: 0.001, y: tall - 0.03, rib: 0, edge: 0 },
            ],
            sides: plain ? 8 : 12,
            rib: 0.002,
            wobble: 0.012,
            face: (n) => blend(a, b, smooth(0, 1, n.y)),
            edge: () => ink("#f3d6a8"),
            stuff: "wood",
            round: 0.5,
            seed: i + 2,
            detail,
          },
          one,
        );
        const at = head.clone().add(vec(0.075 + high * 0.92, -0.045 - tall * 0.5, 0));
        into.add(one, place([at.x, at.y, at.z], 0.3, 1, 0, -0.06));
        fill(at, high, tall * 1.02);
      }
    }),
    /* 前后两只轮子各一块，手一划就转 */
    ...looks(
      "bicycle-wheel",
      { wheel: v.wheel, tyre: v.tyre, spokes: v.spokes, pipe: v.pipe, rubber: v.rubber },
      (l, i, detail) => {
        const into = l.solid,
          plain = detail === 2,
          R = num(v, "wheel"),
          tyre = num(v, "tyre"),
          P = num(v, "pipe"),
          rubber = woodInk(str(v, "rubber")),
          steel = STEEL;
        hoopOf(into, { at: vec(0, 0, 0), R, r: tyre, flat: 0.95, colours: rubber, detail });
        hoopOf(into, {
          at: vec(0, 0, 0),
          R: R - tyre * 1.05,
          r: tyre * 0.42,
          flat: 1.4,
          colours: steel,
          detail: plain ? 2 : 1,
        });
        const n = plain ? 4 : num(v, "spokes");
        for (let k = 0; k < n; k++) {
          const a = ((k + 0.3 * (i ? 0 : 1)) / n) * Math.PI * 2;
          tube(
            into,
            [vec(0, 0, 0), vec(Math.sin(a) * (R - tyre), Math.cos(a) * (R - tyre), 0)],
            P * 0.3,
            steel,
            2,
            k,
          );
        }
        turnZ(into, vec(0, 0, 0), P * 1.35, P * 2.4, steel, detail, 4);
      },
      2,
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 15 + 91),
      /* 车身再短，两只轮子也不叠到一起 */ half = Math.max(
        num(v, "long") / 2,
        num(v, "wheel") + num(v, "tyre") * 1.6,
      ),
      tyre = num(v, "tyre"),
      S = num(v, "seat"),
      m = place([0, -0.006, 0], 0, 1, -num(v, "lean") * 0.2),
      tint = r.of(0.97, 1.03);
    return stand(site, SPAN, {
      puts: [
        { piece: site.seed % LOOKS, m, lie: true, tint },
        ...[0, 1].map((k) => ({
          piece: LOOKS + k,
          m: m.clone().multiply(place([k ? -half : half, num(v, "wheel") + tyre * 0.6, 0])),
          lie: true,
          tint,
          part: true,
          split: true,
          joint: "wheel" as const,
        })),
      ],
      feet: [
        ...[1, -1].map((s) => ({ x: s * half, z: 0, rx: 0.085, rz: tyre * 1.5, bare: 0.075, dark: 0.45 })),
        { x: 0, z: 0, rx: half * 0.7, rz: 0.09, bare: 0.05, dark: 0.18 },
      ],
      blocks: [-1, -0.5, 0, 0.5, 1].map((t) => ({
        t: "post" as const,
        x: t * half,
        z: 0,
        r: 0.075,
        top: S * (Math.abs(t) > 0.8 ? 0.7 : 0.9),
      })),
    });
  },
};
/** 一小截圆柱，轴朝着 z：车轴、链盘 */
const turnZ = (
  into: Solid,
  at: T.Vector3,
  r: number,
  thick: number,
  c: WoodInk,
  detail: Detail,
  seed: number,
) => {
  const one = new Solid(),
    base = ink(c.base),
    light = ink(c.light);
  turn(
    {
      steps: [
        { r: 0.001, y: -thick },
        { r: r * 0.9, y: -thick },
        { r, y: -thick * 0.6 },
        { r, y: thick * 0.6 },
        { r: r * 0.9, y: thick },
        { r: 0.001, y: thick },
      ],
      sides: detail === 2 ? 5 : 9,
      rib: 0.001,
      wobble: 0.01,
      face: (n) => blend(base, light, Math.abs(n.y) * 0.45),
      edge: () => blend(light, ink("#fff2df"), 0.3),
      stuff: "plaster",
      round: 0.4,
      seed,
      detail,
    },
    one,
  );
  into.add(
    one,
    new T.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
  );
};

export default rooted(bicycle, { at: 0.7 });
