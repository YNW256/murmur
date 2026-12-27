import * as T from "three";
import { blend, ink, place, smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, type Values } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { bouquet } from "../props/greens";
import { rooted } from "../props/rooted";
import { drape } from "./cloth";
import { cord, pole, wraps } from "./common";
import { prop } from "./prop";
import { choice, cushion, donut, roam, suit, woods } from "./trinkets";

/** 钩子在哪：椅子绕着它荡 */
const hook = (v: Values) => vec(0, num(v, "tall"), 0);
/** 吊椅：一只圆圆的藤编蛋，挂在弯过来的杆子上，里头塞着软垫。碰一下就晃 */
const chair = prop({
  id: "hanging-chair",
  name: "吊椅",
  span: 0.6,
  habit: { give: 0.3, hz: 3, hush: 0.2, rustle: 0.4, stiff: true },
  staging: { as: ["near", "hero"], mood: ["garden", "village", "coast", "camp"], wide: 0.6 },
  knobs: [
    choice(
      "form",
      "椅子",
      "egg",
      [
        ["egg", "藤编的蛋"],
        ["hoop", "一个大圆圈"],
        ["sling", "兜起来的布"],
      ],
      ["hoop", "egg", "sling", "egg"],
    ),
    choice(
      "stand",
      "挂在",
      "arc",
      [
        ["arc", "弯过来的杆子上"],
        ["tripod", "三根木杆上"],
        ["bough", "一根树杈上"],
      ],
      ["arc", "tripod", "bough", "arc", "tripod", "bough"],
    ),
    roam(metres("tall", "多高", 0.8, 1.7, 1.22, 0.02), [1.1, 1.36]),
    roam(
      { t: "num", key: "size", name: "椅子多大", min: 0.7, max: 1.4, step: 0.02, at: 1, u: "倍", d: 2 },
      [0.9, 1.12],
    ),
    metres("low", "座板离地多高", 0.1, 0.5, 0.24, 0.01),
    choice(
      "trim",
      "缀着",
      "none",
      [
        ["none", "没有"],
        ["tassel", "流苏"],
        ["vine", "一枝花藤"],
      ],
      ["none", "tassel", "vine", "tassel", "vine", "none"],
    ),
    ...suit(
      "cloth:3:0",
      [
        ["#e08a74", "#fff0df"],
        ["#e08a74", "#fff0df"],
        ["#7fb0a4", "#f7f1dd"],
        ["#e6bb62", "#fff4d9"],
        ["#7f9fc0", "#f6f0e4"],
        ["#d49aa8", "#fff0e8"],
      ],
      colour("pad", "垫子", "#e08a74"),
      colour("pale", "垫子的底色", "#fff0df"),
    ),
    roam(colour("cane", "藤条", "#d8a66f"), ["#efe0c4", "#d8a66f", "#a9795a", "#d8a66f", "#b9ad9b"]),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 4)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      H = num(v, "tall"),
      wood = woodInk(str(v, "wood")),
      stand = str(v, "stand"),
      vineBloom = ["#f6b7c1", "#fff2df", "#f3cc72", "#bfa4dd"][i];
    if (stand === "arc") {
      /* 地上一个圈，从后面升起一根弯杆，头勾到正中 */
      donut(into, place([0, 0.026, 0]), {
        R: 0.36,
        r: 0.03,
        bits: plain ? 12 : 26,
        around: plain ? 4 : 7,
        ink: (_a, n) =>
          blend(
            blend(ink(wood.base), ink(wood.light), smooth(-0.1, 1, n.y) * 0.7),
            ink(wood.shade),
            smooth(0, -1, n.y) * 0.5,
          ),
      });
      limb(
        {
          path: [
            vec(0, 0.02, -0.36),
            vec(0, H * 0.42, -0.47),
            vec(0, H * 0.86, -0.4),
            vec(0, H * 1.045, -0.17),
            vec(0, H * 1.0, 0.005),
          ],
          radius: (t) => 0.034 - 0.011 * t,
          around: plain ? 5 : 8,
          rows: plain ? 9 : 24,
          colours: wood,
          cap: true,
          seed: i,
        },
        into,
      );
      if (!plain)
        wraps(into, {
          m: place([0, 0.05, -0.367], 0, 1, -0.18),
          r: 0.034,
          thick: 0.02,
          count: 3,
          seed: i,
          detail,
        });
    } else if (stand === "tripod") {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * 6.283 + Math.PI,
          foot = vec(Math.sin(a) * 0.52, -0.08, Math.cos(a) * 0.52),
          tip = vec(-Math.sin(a) * 0.05, H * 1.12, -Math.cos(a) * 0.05);
        pole(into, foot, tip, { from: 0.034, to: 0.026, colours: wood, seed: i + k, detail, sides: 7 });
      }
      wraps(into, { m: place([0, H * 1.04, 0]), r: 0.055, thick: 0.022, count: 4, seed: i, detail });
    } else {
      /* 一截歪脖子树，伸过来一根粗枝 */
      limb(
        {
          path: [
            vec(-0.42, -0.1, -0.12),
            vec(-0.4, H * 0.4, -0.13),
            vec(-0.45, H * 0.82, -0.12),
            vec(-0.4, H * 1.14, -0.1),
          ],
          radius: (t) => 0.088 * (1.1 - 0.42 * t + 0.62 * Math.exp(-t * 10)),
          around: plain ? 6 : 11,
          rows: plain ? 5 : 12,
          lobe: (a) => 1 + 0.07 * Math.cos(a * 3 + i),
          cap: true,
          seed: i + 3,
        },
        into,
      );
      limb(
        {
          path: [
            vec(-0.44, H * 0.78, -0.12),
            vec(-0.24, H * 0.98, -0.07),
            vec(0, H * 1.03, 0),
            vec(0.22, H * 1.09, 0.05),
          ],
          radius: (t) => 0.054 - 0.024 * t,
          around: plain ? 5 : 8,
          rows: plain ? 5 : 12,
          cap: true,
          seed: i + 4,
        },
        into,
      );
      for (const [x, y, z, k] of [
        [0.25, H * 1.13, 0.06, 0.8],
        [-0.42, H * 1.22, -0.1, 1.1],
      ])
        bouquet(
          {
            at: vec(x, y, z),
            size: [0.17 * k, 0.12 * k, 0.17 * k],
            leaf: 0.13,
            count: plain ? 6 : 14,
            blooms: str(v, "trim") === "vine" ? 3 : 0,
            bloom: vineBloom,
            seed: i * 3 + Math.round(k * 10),
            detail: detail === 0 ? 1 : detail,
          },
          l,
        );
      wraps(into, {
        m: place([0, H * 1.03, 0], 0, 1, 0, Math.PI / 2 - 0.2),
        r: 0.04,
        thick: 0.02,
        count: 3,
        seed: i,
        detail,
      });
    }
  },
  moving: [
    {
      id: "seat",
      keys: ["form", "tall", "size", "low", "trim", "pad", "pale", "cane", "wood"],
      joint: "hang",
      at: (v) => {
        const h = hook(v);
        return place([h.x, h.y, h.z]);
      },
      build(l, i, detail, v) {
        const one = l.solid,
          plain = detail === 2,
          k = num(v, "size"),
          form = str(v, "form"),
          cane = ink(str(v, "cane")),
          light = blend(cane, ink("#fff3d0"), 0.42),
          deep = blend(cane, ink("#6d4a3c"), 0.4),
          drop = num(v, "tall") - num(v, "low"),
          pad = str(v, "pad"),
          pale = str(v, "pale"),
          rail = {
            base: str(v, "cane"),
            light: "#" + light.getHexString(),
            shade: "#" + deep.getHexString(),
          };
        if (form === "egg") {
          const [A, B, C] = [0.29 * k, 0.37 * k, 0.27 * k],
            mid = -drop + B,
            /* 正面开一个圆口。t 从底到顶，半边口子有多宽（弧度） */
            gate = (t: number) => {
              const q = (t - 0.55) / 0.36;
              return 1.12 * Math.sqrt(Math.max(0, 1 - q * q));
            },
            skin = (u: number, t: number, off = 0) => {
              const h = Math.PI * (0.02 + 0.96 * t),
                g = gate(t),
                a = g + u * (6.283 - g * 2),
                /* 上头尖一点，像颗蛋 */
                w = Math.sin(h) * (1 - 0.14 * t);
              return vec(Math.sin(a) * (A * w + off), mid - Math.cos(h) * B, Math.cos(a) * (C * w + off));
            },
            [nu, nv] = [
              [22, 13],
              [15, 9],
              [8, 6],
            ][detail];
          drape(one, skin, {
            nu,
            nv,
            colour: (a, b) =>
              ((a + b) % 2 ? cane : light).clone().multiplyScalar(0.95 + 0.08 * ((a * 7 + b * 5) % 3)),
            lining: deep,
            open: () => 1,
            seed: 4,
          });
          /* 口子一圈厚边 */
          const lip = (s: number) =>
            Array.from({ length: plain ? 7 : 13 }, (_, q, m = plain ? 6 : 12) =>
              skin(s, 0.55 + 0.36 * -Math.cos((q / m) * Math.PI) * 0.998, 0.006),
            );
          for (const s of [0, 1])
            limb(
              {
                path: lip(s),
                radius: () => 0.0175 * k,
                around: plain ? 4 : 6,
                rows: plain ? 6 : 18,
                colours: rail,
                stuff: "plaster",
              },
              one,
            );
          cord(one, [vec(0, mid + B * 0.97, 0), vec(0, 0, 0)], { r: 0.0095, detail });
          donut(one, place([0, mid + B * 0.985, 0]), {
            R: 0.024,
            r: 0.012,
            bits: plain ? 6 : 10,
            around: 4,
            ink: () => light,
          });
          cushion(
            one,
            place([0, mid - B * 0.62, C * 0.12], 0.0),
            [A * 1.5, 0.13 * k, C * 1.5],
            pad,
            detail,
            pale,
          );
          cushion(
            one,
            place([A * 0.12, mid - B * 0.16, -C * 0.46], 0.0, 1, 1.25, 0.12),
            [A * 1.05, 0.12 * k, A * 0.95],
            pale,
            detail,
            pad,
          );
        } else if (form === "hoop") {
          const R = 0.36 * k,
            mid = -drop + R + 0.02;
          donut(one, place([0, mid, 0], 0, 1, Math.PI / 2), {
            R,
            r: 0.021 * k,
            bits: plain ? 14 : 30,
            around: plain ? 4 : 7,
            ink: (_a, n) => blend(cane, light, smooth(-0.3, 1, n.y) * 0.8),
          });
          /* 圈里斜着编的一张网，往后兜 */
          const m = plain ? 5 : 11,
            at = (x: number, y: number) =>
              vec(x * R, mid + y * R, -0.17 * k * Math.sqrt(Math.max(0, 1 - x * x - y * y)));
          for (let q = 0; q < m; q++)
            for (const s of [1, -1]) {
              const c = ((q + 0.5) / m) * 2 - 1,
                h = Math.sqrt(1 - c * c) * 0.985,
                [cs, sn] = [Math.SQRT1_2, Math.SQRT1_2 * s];
              cord(
                one,
                [-1, -0.5, 0, 0.5, 1].map((t) => at(c * cs - t * h * sn, c * sn + t * h * cs)),
                { r: plain ? 0.008 : 0.0052, colour: "#f2e2c2", detail: 2, rows: plain ? 3 : 6 },
              );
            }
          for (const s of [1, -1]) {
            const a = 0.5;
            cord(
              one,
              [
                vec(s * Math.sin(a) * R, mid + Math.cos(a) * R, 0),
                vec(0, mid + R + (0 - mid - R) * 0.45, 0),
                vec(0, 0, 0),
              ].map((p, q) => (q === 1 ? vec(s * 0.02, p.y, 0) : p)),
              { r: 0.0095, detail, rows: 5 },
            );
          }
          cushion(
            one,
            place([0, mid - R * 0.78, -0.02], 0, 1, 0.1),
            [R * 1.35, 0.12 * k, R * 0.82],
            pad,
            detail,
            pale,
          );
          cushion(
            one,
            place([-R * 0.2, mid - R * 0.34, -0.1 * k], 0.15, 1, 1.2, 0.25),
            [R * 0.75, 0.1 * k, R * 0.7],
            pale,
            detail,
            pad,
          );
        } else {
          /* 布兜：上头一根横木，布从后背兜过屁股，前沿翘起来 */
          const W = 0.32 * k,
            bar = -drop + 0.72 * k,
            low = -drop + 0.04,
            [a, b] = [ink(pad), ink(pale)],
            line = [
              vec(0, bar - 0.02, -0.03),
              vec(0, bar - 0.3 * k, -0.17 * k),
              vec(0, low + 0.09 * k, -0.15 * k),
              vec(0, low, 0.03),
              vec(0, low + 0.06 * k, 0.21 * k),
              vec(0, low + 0.17 * k, 0.28 * k),
            ],
            curve = new T.CatmullRomCurve3(line),
            n = 7;
          pole(one, vec(-W * 1.08, bar, 0), vec(W * 1.08, bar, 0), {
            from: 0.021,
            colours: woodInk(str(v, "wood")),
            seed: i,
            detail,
            sides: 7,
            ends: "both",
          });
          const sheet = (u: number, t: number) => {
            const p = curve.getPoint(1 - t),
              x = (u - 0.5) * 2;
            /* 两边往上兜 */
            return p
              .clone()
              .add(
                vec(
                  x * W * (1 - 0.12 * Math.sin(Math.PI * t)),
                  0.17 * k * x * x * Math.sin(Math.PI * Math.min(1, (1 - t) * 1.15)) ** 1.2,
                  0.05 * k * x * x,
                ),
              );
          };
          drape(one, sheet, {
            nu: n,
            nv: 1,
            split: plain ? 4 : 9,
            colour: (q) => (q % 2 ? b : a),
            lining: "same",
            seed: 5,
            loose: {
              free: (u, t) => smooth(0, 0.2, u) * smooth(1, 0.8, u) * smooth(1, 0.75, t) * smooth(0, 0.15, t),
              give: 0.7,
              hz: 2,
              hush: 0.16,
              belly: 0.012,
              firm: 0.5,
            },
          });
          for (const s of [1, -1]) {
            const e = vec(s * W, bar, 0);
            cord(one, [e, vec(s * 0.012, bar * 0.42, 0), vec(0, 0, 0)], { r: 0.0095, detail, rows: 4 });
            cord(one, [e, sheet(s > 0 ? 1 : 0, 0.02)], { r: 0.0085, detail });
          }
          wraps(one, { m: place([0, bar * 0.36, 0]), r: 0.014, thick: 0.018, count: 3, seed: i, detail });
          cushion(
            one,
            place([0.02, low + 0.13 * k, -0.01], 0.2, 1, 0.12),
            [W * 1.0, 0.1 * k, W * 0.9],
            pale,
            detail,
            pad,
          );
        }
        const trim = str(v, "trim");
        if (trim === "tassel" && !plain) {
          const y = form === "egg" ? -drop + 0.012 : -drop + 0.03,
            m = form === "egg" ? 9 : 7;
          for (let q = 0; q < m; q++) {
            const x = (q / (m - 1) - 0.5) * 2,
              p =
                form === "egg"
                  ? vec(Math.sin(x * 3) * 0.09 * k, y, Math.cos(x * 3) * 0.08 * k)
                  : form === "hoop"
                    ? vec(x * 0.26 * k, y + 0.36 * k * (1 - Math.sqrt(1 - (x * 0.72) ** 2)) - 0.03, 0)
                    : vec(x * 0.27 * k, y + 0.155 * k + 0.17 * x * x * 0.25, 0.28 * k);
            limb(
              {
                path: [p, p.clone().add(vec(0, -0.05, 0)), p.clone().add(vec(0, -0.105, 0))],
                radius: (t) => 0.004 + 0.008 * smooth(0.2, 0.75, t),
                around: 5,
                rows: 3,
                colours: { base: pale, light: "#fffaf0", shade: pad },
                cap: true,
                stuff: "plaster",
              },
              one,
            );
          }
        } else if (trim === "vine")
          for (let q = 0; q < (plain ? 2 : 4); q++) {
            const a = -0.9 + q * 0.42,
              R = form === "egg" ? 0.28 * k : 0.37 * k,
              mid = form === "egg" ? -drop + 0.37 * k : form === "hoop" ? -drop + R + 0.01 : -drop + 0.4 * k;
            bouquet(
              {
                at: vec(
                  Math.sin(a) * R,
                  mid + Math.cos(a) * R * (form === "egg" ? 1.18 : 1),
                  form === "egg" ? 0.1 * k : 0.02,
                ),
                size: [0.055, 0.05, 0.05],
                leaf: 0.066,
                count: plain ? 3 : 6,
                blooms: 1 + (q % 2),
                bloom: ["#f6b7c1", "#fff2df", "#f3cc72", "#bfa4dd"][i],
                seed: i * 5 + q,
                detail: detail === 0 ? 1 : 2,
              },
              l,
            );
          }
      },
    },
  ],
  feet: (v) =>
    str(v, "stand") === "arc"
      ? [{ x: 0, z: 0, rx: 0.37, rz: 0.37, bare: 0.09, dark: 0.4 }]
      : str(v, "stand") === "tripod"
        ? [
            ...[0, 1, 2].map((k) => ({
              x: Math.sin((k / 3) * 6.283 + Math.PI) * 0.5,
              z: Math.cos((k / 3) * 6.283 + Math.PI) * 0.5,
              rx: 0.05,
              rz: 0.05,
              bare: 0.08,
              dark: 0.45,
            })),
            { x: 0, z: 0, rx: 0.3, rz: 0.3, clear: 0, trim: 0.6, dark: 0.3 },
          ]
        : [
            { x: -0.42, z: -0.12, rx: 0.13, rz: 0.13, bare: 0.09, dark: 0.55 },
            { x: 0, z: 0, rx: 0.3, rz: 0.3, clear: 0, trim: 0.6, dark: 0.3 },
          ],
  blocks: (v) => {
    const s = str(v, "stand"),
      H = num(v, "tall"),
      seat = { t: "ball" as const, x: 0, y: num(v, "low") + 0.26, z: 0, r: 0.24 };
    return s === "arc"
      ? [seat, { t: "post", x: 0, z: -0.42, r: 0.045, top: H }]
      : s === "tripod"
        ? [
            seat,
            ...[0, 1, 2].map((k) => ({
              t: "post" as const,
              x: Math.sin((k / 3) * 6.283 + Math.PI) * 0.42,
              z: Math.cos((k / 3) * 6.283 + Math.PI) * 0.42,
              r: 0.05,
              top: H * 0.5,
            })),
          ]
        : [seat, { t: "post", x: -0.42, z: -0.12, r: 0.11, top: H }];
  },
});
export default rooted(chair, { at: 1.1 });
