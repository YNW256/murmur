import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, on, str, type Detail, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { flat, slab, vec, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { drape, flutter } from "./cloth";
import { berry } from "./crops";
import { cord, pole } from "./common";
import { heavy, prop } from "./prop";
import { body, choice, donut, fin, roam, suit } from "./trinkets";

/** 木头小马：头朝 +x，四条腿跑起来的样子，背上一副鞍。原点在肚子正中 */
const pony = (
  into: Solid,
  m: T.Matrix4,
  k: number,
  o: { coat: string; mane: string; saddle: string },
  detail: Detail,
) => {
  const one = new Solid(),
    plain = detail === 2,
    c = ink(o.coat),
    lit = blend(c, ink("#fffaf0"), 0.4),
    dim = blend(c, ink("#6b5468"), 0.28),
    colours = { base: o.coat, light: "#" + lit.getHexString(), shade: "#" + dim.getHexString() },
    tone = (n: T.Vector3) => blend(blend(c, lit, smooth(0, 1, n.y) * 0.8), dim, smooth(0, -1, n.y) * 0.6),
    leg = (x: number, z: number, knee: [number, number], hoof: [number, number]) => {
      const a = vec(x, -0.06, z),
        b = vec(x + knee[0], knee[1], z * 1.12),
        d = vec(x + hoof[0], hoof[1], z * 1.1);
      limb(
        {
          path: [a, b, d],
          radius: (t) => 0.05 - 0.022 * t,
          around: plain ? 4 : 6,
          rows: plain ? 2 : 5,
          colours,
          stuff: "plaster",
          cap: true,
        },
        one,
      );
      body(one, place([d.x, d.y - 0.012, d.z]), {
        long: 0.075,
        rows: 2,
        around: plain ? 4 : 6,
        line: () => [0.028, 0.033, 0],
        ink: () => ink(o.mane),
      });
    };
  body(one, new T.Matrix4(), {
    long: 0.6,
    rows: plain ? 4 : 8,
    around: plain ? 6 : 10,
    /* 胸和臀鼓，腰收一点 */
    line: (t) => {
      const q = Math.sin(Math.PI * t) ** 0.45;
      return [(0.135 + 0.02 * Math.cos(t * 12.56)) * q, 0.105 * q, 0.012 * Math.cos(t * 6.28)];
    },
    ink: tone,
  });
  limb(
    {
      path: [vec(0.19, 0.03, 0), vec(0.28, 0.14, 0), vec(0.335, 0.24, 0)],
      radius: (t) => 0.112 - 0.036 * t,
      around: plain ? 5 : 8,
      rows: plain ? 3 : 6,
      colours,
      stuff: "plaster",
    },
    one,
  );
  body(one, place([0.412, 0.248, 0], 0, 1, 0, -0.72), {
    long: 0.32,
    rows: plain ? 3 : 7,
    around: plain ? 5 : 8,
    line: (t) => [
      (0.092 - 0.036 * t) * Math.sin(Math.PI * Math.min(0.94, t + 0.06)) ** 0.4,
      (0.07 - 0.02 * t) * Math.sin(Math.PI * Math.min(0.94, t + 0.06)) ** 0.4,
      0,
    ],
    ink: tone,
  });
  for (const s of [1, -1]) {
    const e = [vec(0.3, 0.325, s * 0.022), vec(0.345, 0.33, s * 0.055), vec(0.322, 0.425, s * 0.044)];
    fin(one, undefined, s > 0 ? e : e.reverse(), c, dim);
  }
  /* 鬃毛：从头顶顺着脖子下来的一溜，尾巴一大绺 */
  const hair = woodInk(o.mane);
  limb(
    {
      path: [vec(0.39, 0.355, 0), vec(0.29, 0.325, 0), vec(0.19, 0.2, 0), vec(0.12, 0.12, 0)],
      radius: (t) => 0.036 * Math.sin(Math.PI * (0.18 + t * 0.7)) + 0.008,
      around: plain ? 4 : 6,
      rows: plain ? 3 : 8,
      colours: hair,
      stuff: "plaster",
    },
    one,
  );
  limb(
    {
      path: [vec(-0.28, 0.07, 0), vec(-0.37, 0.09, 0), vec(-0.43, -0.03, 0), vec(-0.4, -0.17, 0)],
      radius: (t) => 0.018 + 0.034 * Math.sin(Math.PI * t),
      around: plain ? 4 : 6,
      rows: plain ? 3 : 8,
      colours: hair,
      stuff: "plaster",
    },
    one,
  );
  leg(0.19, 0.055, [0.1, -0.13], [0.03, -0.25]);
  leg(0.19, -0.055, [0.05, -0.17], [0.14, -0.29]);
  leg(-0.19, 0.055, [-0.05, -0.17], [-0.15, -0.28]);
  leg(-0.19, -0.055, [0.03, -0.16], [-0.06, -0.29]);
  /* 鞍：搭在背上的一片，前后翘一点 */
  const sad = ink(o.saddle),
    gold = ink("#f0c268"),
    seat = (u: number, t: number) => {
      const a = (u - 0.5) * 2.5,
        x = (t - 0.5) * 0.24;
      return vec(x, 0.004 + Math.cos(a) * 0.152 + 0.035 * (t * 2 - 1) ** 2, Math.sin(a) * 0.12);
    };
  drape(one, (u, t) => seat(1 - u, t), {
    nu: 5,
    nv: 1,
    split: plain ? 1 : 2,
    colour: (a) => (a === 0 || a === 4 ? gold : sad),
    seed: 3,
  });
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
/** 天鹅：圆身子、弯脖子，两边翅膀托着座 */
const swan = (into: Solid, m: T.Matrix4, k: number, coat: string, trim: string, detail: Detail) => {
  const one = new Solid(),
    plain = detail === 2,
    c = ink(coat),
    dim = blend(c, ink("#9a93ad"), 0.4),
    colours = { base: coat, light: "#fffdf6", shade: "#" + dim.getHexString() },
    tone = (n: T.Vector3) =>
      blend(blend(c, ink("#ffffff"), smooth(0, 1, n.y) * 0.5), dim, smooth(0.1, -1, n.y) * 0.7);
  body(one, new T.Matrix4(), {
    long: 0.62,
    rows: plain ? 4 : 9,
    around: plain ? 6 : 10,
    line: (t) => [
      0.13 * Math.sin(Math.PI * t) ** 0.5,
      0.15 * Math.sin(Math.PI * t) ** 0.55,
      0.12 * Math.max(0, 0.4 - t),
    ],
    ink: tone,
  });
  limb(
    {
      path: [
        vec(0.23, 0.02, 0),
        vec(0.36, 0.14, 0),
        vec(0.27, 0.3, 0),
        vec(0.29, 0.44, 0),
        vec(0.4, 0.44, 0),
      ],
      radius: (t) => 0.056 - 0.02 * Math.sin(Math.PI * Math.min(1, t * 0.9)) + (t > 0.85 ? 0.012 : 0),
      around: plain ? 5 : 8,
      rows: plain ? 6 : 16,
      colours,
      stuff: "plaster",
      cap: true,
    },
    one,
  );
  body(one, place([0.45, 0.425, 0], 0, 1, 0, -0.35), {
    long: 0.12,
    rows: 3,
    around: 5,
    line: (t) => [0.026 * (1 - t * 0.75), 0.024 * (1 - t * 0.6), 0],
    ink: () => ink("#eb9a52"),
  });
  for (const s of [1, -1])
    for (const [q, col] of [
      [0, c],
      [1, blend(c, ink(trim), 0.55)],
    ] as const) {
      const p = (x: number, y: number) =>
          vec(x - q * 0.05, y + q * 0.02, s * (0.145 + 0.028 * (y + 0.1) - q * 0.012)),
        rim = [p(0.17, -0.03), p(0.12, 0.13), p(-0.08, 0.21), p(-0.3, 0.27), p(-0.22, 0.12), p(-0.12, 0)];
      fin(one, undefined, s > 0 ? rim.reverse() : rim, col as T.Color, dim);
    }
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
/** 大茶杯：鼓肚子、一只把，里面一圈坐垫 */
const teacup = (into: Solid, m: T.Matrix4, k: number, coat: string, trim: string, detail: Detail) => {
  const one = new Solid(),
    plain = detail === 2,
    c = ink(coat),
    t_ = ink(trim),
    dim = blend(c, ink("#6b5468"), 0.25);
  turn(
    {
      steps: [
        { r: 0.12, y: -0.17, tag: "trim" },
        { r: 0.13, y: -0.15, tag: "body" },
        { r: 0.24, y: -0.05, edge: 0, tag: "body" },
        { r: 0.275, y: 0.08, tag: "trim" },
        { r: 0.29, y: 0.13, tag: "trim" },
        { r: 0.26, y: 0.13, tag: "in" },
        { r: 0.23, y: 0.03, tag: "pad", edge: 0 },
        { r: 0.001, y: 0.035, tag: "pad", edge: 0 },
      ],
      sides: plain ? 8 : 14,
      rib: 0,
      wobble: 0.004,
      face: (n, _p, _l, tag) =>
        tag === "trim"
          ? blend(t_, ink("#fffaf0"), smooth(0, 1, n.y) * 0.4)
          : tag === "pad"
            ? blend(t_, ink("#7a4a58"), 0.2)
            : tag === "in"
              ? dim
              : blend(blend(c, ink("#fffaf0"), smooth(0, 1, n.y) * 0.4), dim, smooth(0.1, -1, n.y) * 0.6),
      edge: () => blend(t_, ink("#fffaf0"), 0.5),
      stuff: "plaster",
      round: 0.9,
      seed: 3,
      detail,
    },
    one,
  );
  limb(
    {
      path: [vec(0.24, 0.07, 0), vec(0.36, 0.08, 0), vec(0.36, -0.06, 0), vec(0.22, -0.06, 0)],
      radius: () => 0.022,
      around: plain ? 4 : 6,
      rows: plain ? 4 : 10,
      colours: { base: trim, light: "#fff4dc", shade: trim },
      stuff: "plaster",
    },
    one,
  );
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};

/** 台面离地多高 */
const DECK = 0.075;
/** 小旋转木马：条纹顶篷底下几匹木头小马，跟着风慢慢转，也能用手拨着转 */
const carousel = prop({
  id: "carousel",
  name: "小旋转木马",
  span: 0.8,
  habit: heavy(0.12, 4, 0.3),
  staging: { as: ["hero", "mid"], mood: ["festival", "town"], wide: 0.85, k: 1.1 },
  knobs: [
    choice(
      "ride",
      "坐的是",
      "pony",
      [
        ["pony", "木头小马"],
        ["swan", "天鹅"],
        ["cup", "大茶杯"],
        ["mix", "小马和天鹅"],
      ],
      ["pony", "swan", "cup", "mix"],
    ),
    choice(
      "roof",
      "顶篷",
      "cone",
      [
        ["cone", "尖尖的"],
        ["bell", "撑起来的钟形"],
        ["flat", "平平的大伞"],
      ],
      ["cone", "bell", "flat", "cone", "bell", "flat"],
    ),
    roam(metres("wide", "台子多宽", 0.8, 2, 1.3, 0.02), [1.16, 1.46]),
    roam(metres("tall", "多高", 0.7, 1.6, 1.06, 0.02), [0.96, 1.2]),
    roam(count("many", "几个座", 2, 8, 5), [4, 6]),
    roam(count("stripes", "几道条纹", 6, 24, 12), [8, 16]),
    { t: "num", key: "spin", name: "转得多快", min: 0, max: 2, step: 0.05, at: 0.35, u: "倍", d: 2 },
    { t: "tog", key: "flag", name: "杆头有小旗", at: true, roam: 0.7 },
    ...suit(
      "paint:1:3",
      [
        ["#e08674", "#fff1da", "#f0c268", "#f7ecd9"],
        ["#e08674", "#fff1da", "#f0c268", "#f7ecd9"],
        ["#7fb0a8", "#fff4dc", "#ee9f77", "#fbf0dd"],
        ["#86a3cb", "#fff3e2", "#f0c268", "#fdf4e6"],
        ["#e7b95c", "#fff5dc", "#d9806c", "#fbeed6"],
        ["#c591b8", "#fff0ea", "#8fb7b4", "#fdf1ea"],
      ],
      colour("a", "顶篷的条纹", "#e08674"),
      colour("b", "顶篷的底色", "#fff1da"),
      colour("trim", "花边和鞍", "#f0c268"),
      colour("coat", "小马的颜色", "#f7ecd9"),
    ),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      R = num(v, "wide") / 2,
      top = num(v, "tall") + 0.3,
      wood = woodInk("#b98a64"),
      a = ink(str(v, "a")),
      gold = woodInk(str(v, "trim"));
    /* 底座：一圈木台阶，不转 */
    turn(
      {
        steps: [
          { r: R * 1.04, y: -0.05, tag: "side" },
          { r: R * 1.04, y: DECK - 0.03, tag: "side" },
          { r: R * 1.0, y: DECK - 0.018, tag: "top" },
          { r: 0.001, y: DECK - 0.016, edge: 0 },
        ],
        sides: plain ? 10 : 20,
        rib: plain ? 0 : 0.003,
        wobble: 0.006,
        face: (_n, _p, luck, tag) =>
          tag === "side" ? blend(ink(wood.base), ink(wood.light), luck * 0.5) : ink(wood.light),
        edge: () => ink("#f1d6ab"),
        open: (p) => 0.7 + 0.3 * smooth(0, 0.06, p.y),
        stuff: "wood",
        round: 0.4,
        seed: i,
        detail,
      },
      into,
    );
    /* 正中一根柱子从顶上冒出来，也不转 */
    pole(into, vec(0, top - 0.12, 0), vec(0, top + 0.09, 0), {
      from: 0.024,
      colours: gold,
      seed: i,
      detail: 2,
    });
    berry(into, { at: [0, top + 0.11, 0], r: 0.036, colour: str(v, "trim"), seed: 1, detail, fine: true });
    if (on(v, "flag"))
      flutter(
        l.leafy,
        (u, q) => vec(0.012 + u * 0.24, top + 0.36 - q * 0.13 * (1 - u) - u * 0.065, 0.016 * Math.sin(u * 6)),
        {
          nu: plain ? 1 : 4,
          nv: 1,
          colour: (u) => blend(a, ink("#fff0da"), u * 0.25),
          sway: 3,
          luck: 0.5,
          face: vec(0, 0.2, 1),
        },
      );
    if (on(v, "flag"))
      cord(into, [vec(0, top + 0.12, 0), vec(0, top + 0.38, 0)], {
        r: 0.008,
        colour: "#c79a63",
        detail: 2,
        plain: true,
      });
  },
  moving: [
    {
      id: "ring",
      keys: ["ride", "roof", "wide", "tall", "many", "stripes", "a", "b", "trim", "coat"],
      joint: "wheel",
      spin: (v) => num(v, "spin"),
      /* 自己的 z 轴竖着，整个绕着它转 */
      at: () => place([0, DECK, 0], 0, 1, -Math.PI / 2),
      *build(l, i, detail, v) {
        const one = new Solid(),
          r = dice(i * 23 + 5),
          plain = detail === 2,
          R = num(v, "wide") / 2,
          H = num(v, "tall") - DECK,
          a = ink(str(v, "a")),
          b = ink(str(v, "b")),
          trim = str(v, "trim"),
          gold = ink(trim),
          n = num(v, "many"),
          bits = plain ? 10 : 20;
        /* 台面：一瓣深一瓣浅 */
        turn(
          {
            steps: [
              { r: R * 0.97, y: 0 },
              { r: R * 0.97, y: 0.026, tag: "top" },
              { r: 0.1, y: 0.028, edge: 0 },
            ],
            sides: bits,
            rib: 0,
            wobble: 0,
            face: (nn, p, _l, tag) =>
              tag === "top"
                ? Math.floor((Math.atan2(p.z, p.x) / 6.283 + 1) * bits) % 2
                  ? ink("#d7a877")
                  : ink("#e9c594")
                : blend(gold, ink("#fff6e0"), smooth(0, 1, nn.y) * 0.4),
            edge: () => blend(gold, ink("#fff6e0"), 0.5),
            stuff: "wood",
            round: 0.5,
            seed: i,
            detail,
          },
          one,
        );
        /* 当中的花柱：一面面镜板 */
        turn(
          {
            steps: [
              { r: 0.13, y: 0.026, tag: "trim" },
              { r: 0.13, y: 0.075, tag: "body" },
              { r: 0.105, y: 0.09, tag: "body" },
              { r: 0.105, y: H - 0.09, tag: "trim" },
              { r: 0.15, y: H - 0.02, tag: "trim" },
              { r: 0.001, y: H, edge: 0 },
            ],
            sides: 8,
            rib: plain ? 0 : 0.0065,
            wobble: 0,
            face: (nn, p, _l, tag) =>
              tag === "trim"
                ? gold
                : (Math.round((Math.atan2(nn.z, nn.x) / 6.283) * 8) + 8) % 2
                  ? blend(b, a, 0.08)
                  : blend(a, b, 0.3 + 0.25 * smooth(0.2, H, p.y)),
            edge: () => blend(gold, ink("#fff6e0"), 0.4),
            stuff: "plaster",
            round: 0.2,
            seed: i + 1,
            detail,
          },
          one,
        );
        yield;
        /* 顶篷：条纹布绷在一圈架子上，边上垂着一圈半圆的花边 */
        const form = str(v, "roof"),
          rise = form === "flat" ? 0.2 : 0.38,
          m = Math.max(6, Math.round(num(v, "stripes") / 2) * 2),
          out = R * 1.07,
          line = (t: number): [number, number] =>
            form === "bell"
              ? [
                  out * (1 - t) ** 0.72 * (1 - 0.12 * Math.sin(Math.PI * t)) + 0.012,
                  H + rise * t ** 1.5 + rise * 0.1 * t,
                ]
              : [out * (1 - t) + 0.012, H + rise * t - 0.028 * Math.sin(Math.PI * t)];
        drape(
          one,
          (u, t) => {
            const [q, y] = line(t),
              w = u * 6.283;
            return vec(Math.sin(w) * q, y, Math.cos(w) * q);
          },
          {
            nu: m,
            nv: 1,
            split: plain ? 1 : form === "bell" ? 5 : 2,
            colour: (k) => (k % 2 ? b : a),
            lining: blend(b, ink("#c79a78"), 0.4),
            seed: 5,
          },
        );
        drape(
          one,
          (u, t) => {
            const q = u * m,
              k = q - Math.floor(Math.min(q, m - 1e-6)),
              w = u * 6.283,
              far = out + 0.012;
            return vec(
              Math.sin(w) * far,
              H + 0.012 - (1 - t) * (0.035 + 0.075 * Math.sin(Math.PI * Math.min(1, k)) ** 0.7),
              Math.cos(w) * far,
            );
          },
          { nu: m, nv: 1, split: plain ? 2 : 4, colour: (k) => (k % 2 ? a : gold), lining: "same", seed: 6 },
        );
        donut(one, place([0, H + 0.006, 0]), {
          R: out + 0.008,
          r: 0.016,
          bits: plain ? 10 : 24,
          around: plain ? 3 : 5,
          ink: (_q, nn) => blend(gold, ink("#fff6e0"), smooth(0, 1, nn.y) * 0.5),
        });
        /* 檐下一圈小灯泡，天黑了亮 */
        if (!plain)
          for (let k = 0; k < m; k++) {
            const w = ((k + 0.0) / m) * 6.283;
            berry(one, {
              at: [Math.sin(w) * (out + 0.026), H + 0.008, Math.cos(w) * (out + 0.026)],
              r: 0.0155,
              colour: "#ffe3a0",
              seed: k,
              detail: 2,
              glow: true,
            });
          }
        yield;
        /* 一圈座：高高低低，朝着转的方向 */
        const ride = str(v, "ride"),
          coats = [
            str(v, "coat"),
            "#" + blend(ink(str(v, "coat")), a, 0.35).getHexString(),
            "#" + blend(ink(str(v, "coat")), ink("#a9805f"), 0.5).getHexString(),
          ];
        for (let k = 0; k < n; k++) {
          const w = (k / n) * 6.283 + 0.3,
            q = R * 0.68,
            bob = ride === "cup" ? 0 : (k % 2 ? 0.055 : -0.02) + r.of(-0.012, 0.012),
            size = Math.min(1, (R / 0.65) * (5 / Math.max(5, n)) * (H / 0.98)),
            y = ride === "cup" ? 0.2 * size + 0.026 : 0.36 * size + 0.06 + bob,
            p = vec(Math.sin(w) * q, y, Math.cos(w) * q),
            /* 头朝着转过去的那边 */ yaw = w,
            what = ride === "mix" ? (k % 2 ? "swan" : "pony") : ride,
            place_ = place([p.x, p.y, p.z], yaw);
          if (what !== "cup") {
            cord(one, [vec(p.x, 0.02, p.z), vec(p.x, H + 0.03, p.z)], {
              r: 0.0125,
              colour: trim,
              detail: detail === 0 ? 1 : 2,
            });
            if (!plain)
              berry(one, { at: [p.x, y + 0.3 * size, p.z], r: 0.022, colour: trim, seed: k, detail: 2 });
          }
          if (what === "pony")
            pony(
              one,
              place_,
              size * 0.84,
              {
                coat: coats[k % 3],
                mane: k % 2 ? "#b9805f" : "#d9a86c",
                saddle: k % 2 ? str(v, "a") : "#" + blend(a, gold, 0.5).getHexString(),
              },
              detail,
            );
          else if (what === "swan") swan(one, place_, size * 0.84, "#fdf6ea", str(v, "a"), detail);
          else
            teacup(
              one,
              place_,
              size * 0.78,
              k % 2 ? str(v, "a") : str(v, "coat"),
              k % 2 ? "#fff1da" : trim,
              detail,
            );
        }
        /* 顶上一颗星 */
        const star: XY[] = Array.from({ length: 10 }, (_, k) => {
          const w = (k / 10) * 6.283,
            q = k % 2 ? 0.024 : 0.052;
          return [-Math.sin(-w) * q, Math.cos(w) * q];
        });
        if (!plain)
          for (let k = 0; k < 4; k++) {
            const w = (k / 4) * 6.283 + 0.6;
            slab(one, flat([Math.sin(w) * 0.107, H * 0.55, Math.cos(w) * 0.107], w), {
              stuff: "plaster",
              face: gold,
              rim: star,
              thick: 0.008,
              bevel: 0.002,
              seed: k,
            });
          }
        l.solid.add(one, new T.Matrix4().makeRotationX(Math.PI / 2));
      },
    },
  ],
  feet: (v: Values) => [
    { x: 0, z: 0, rx: num(v, "wide") * 0.5, rz: num(v, "wide") * 0.5, bare: 0.12, dark: 0.55 },
  ],
  blocks: (v) => [
    { t: "slab", x: 0, z: 0, rx: num(v, "wide") / 2, rz: num(v, "wide") / 2, yaw: 0, top: DECK + 0.03 },
    { t: "post", x: 0, z: 0, r: 0.15, top: num(v, "tall") },
  ],
});
export default rooted(carousel, { at: 1.1 });
