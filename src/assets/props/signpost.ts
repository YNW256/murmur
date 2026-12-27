import { loose, rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { stone, type Cut } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Lamp } from "../../engine/things/types";
import { cord, pole } from "../scenes/common";
import { garland } from "./extras";
import { LAMP, METAL, paintOf, PAINTS, pane, timber, woodKnobs, woodOf } from "./parts";
import { creep, vine } from "../fences/vine";

const LOOKS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z),
  PLAIN = "#b8946f";
/** 挂灯的铁钩伸出来多远、灯挂在多高 */
const lampAt = (v: Parameters<Asset["pieces"]>[0], i: number): V3 => {
  const P = num(v, "thick"),
    way = i % 2 ? 1 : -1;
  return [way * (P / 2 + 0.105), Math.max(0.3, num(v, "tall") - boardsDown(v) - 0.16), 0];
};
/** 牌子从柱顶往下一共占多高 */
const boardsDown = (v: Parameters<Asset["pieces"]>[0]) => {
  const H = num(v, "tall"),
    count = num(v, "boards");
  return 0.05 + count * Math.min(num(v, "wide") * 1.13, (H - 0.12) / count);
};

/** 路牌：一根木桩，钉着空白的箭头板。箭头几种、朝一面还是朝四面、桩子是方是圆、挂着什么都会换 */
export const signpost: Asset = {
  id: "signpost",
  name: "路牌",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 3,
  staging: {
    as: ["near", "pair", "far"],
    mood: ["village", "farm", "valley", "camp", "town", "wild", "coast"],
    wide: 0.3,
  },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.45,
      max: 1.6,
      step: 0.05,
      at: 0.85,
      u: "米",
      d: 2,
      roam: [0.7, 1.1],
    },
    { t: "num", key: "boards", name: "几块板", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [0.7, 3.4] },
    {
      t: "sel",
      key: "shape",
      name: "板的样子",
      at: "arrow",
      options: [
        ["arrow", "箭头"],
        ["slant", "斜着一刀"],
        ["round", "圆头"],
        ["board", "方板"],
      ],
      roam: ["arrow", "arrow", "slant", "round", "board"],
    },
    {
      t: "sel",
      key: "fan",
      name: "板朝哪",
      at: "front",
      options: [
        ["front", "都朝前"],
        ["around", "各指一边"],
      ],
      roam: ["front", "around"],
    },
    {
      t: "num",
      key: "long",
      name: "板多长",
      min: 0.25,
      max: 0.9,
      step: 0.01,
      at: 0.52,
      u: "米",
      d: 2,
      roam: [0.42, 0.6],
    },
    {
      t: "num",
      key: "wide",
      name: "板多宽",
      min: 0.08,
      max: 0.26,
      step: 0.01,
      at: 0.18,
      u: "米",
      d: 2,
      roam: [0.13, 0.2],
    },
    {
      t: "num",
      key: "thick",
      name: "桩多粗",
      min: 0.04,
      max: 0.16,
      step: 0.005,
      at: 0.095,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.075, 0.115],
    },
    { t: "num", key: "tip", name: "箭头多尖", min: 0, max: 1, step: 0.05, at: 0.55, d: 2, roam: [0.3, 0.8] },
    { t: "num", key: "tilt", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.45, d: 2, roam: [0.15, 1] },
    {
      t: "sel",
      key: "stem",
      name: "桩子",
      at: "square",
      options: [
        ["square", "方木"],
        ["log", "圆木"],
        ["roof", "戴个小屋顶"],
      ],
      roam: ["square", "square", "log", "roof"],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["lamp", "挂着小灯"],
        ["garland", "挂着花环"],
        ["ivy", "爬着藤"],
        ["stones", "脚下几块石头"],
      ],
      roam: ["none", "lamp", "garland", "ivy", "stones"],
    },
    ...woodKnobs(),
    {
      t: "col",
      key: "paint",
      name: "板子",
      at: PLAIN,
      roam: [
        PLAIN,
        PLAIN,
        PLAIN,
        PAINTS.cream[0],
        PAINTS.sage[0],
        PAINTS.blue[0],
        PAINTS.mustard[0],
        PAINTS.brick[0],
      ],
    },
    when("extra", ["garland", "ivy"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f0a7b4",
      roam: ["#f0a7b4", "#f3cf7a", "#ec8a72"],
    }),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `signpost|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          into = l.solid,
          r = dice(i * 83 + 5),
          H = num(v, "tall"),
          P = num(v, "thick"),
          W = num(v, "wide"),
          colours = woodOf(v),
          /* 板子没单独刷颜色，就和桩子一样 */
          own = str(v, "paint") === PLAIN ? colours : paintOf(str(v, "paint")),
          tilt = num(v, "tilt"),
          count = num(v, "boards"),
          shape = str(v, "shape"),
          around = str(v, "fan") === "around" && count > 1,
          stem = str(v, "stem"),
          extra = str(v, "extra"),
          gap = Math.min(W * 1.13, (H - 0.12) / count);
        if (stem === "log")
          pole(into, vec(0, -0.08, 0), vec(r.of(-0.015, 0.015), H + 0.02, 0), {
            from: P * 0.6,
            to: P * 0.5,
            colours,
            seed: i + 1,
            detail,
            sides: 9,
            bend: 0.014,
          });
        else
          timber(
            { size: [P, H + 0.08, P], seed: i + 1, bevel: 0.007, wonky: 1.3, colours, detail },
            place([0, H / 2 - 0.04, 0]),
            into,
          );
        if (stem === "roof")
          /* 桩顶上两片小木板，像顶小帽子 */
          for (const s of [1, -1])
            timber(
              {
                size: [P * 1.9, P * 1.36, 0.022],
                seed: i + 5 + s,
                bevel: 0.005,
                wonky: 1.2,
                colours: own,
                detail,
              },
              place([s * P * 0.44, H + P * 0.12 + (s > 0 ? 0.004 : 0), 0], 0, 1, 0, -s * 0.72)
                .multiply(place([0, 0, 0], 0, 1, Math.PI / 2))
                .multiply(place([0, 0, 0], 0, 1, 0, Math.PI / 2)),
              into,
            );
        for (let k = 0; k < count; k++) {
          const way = (k + i) % 2 ? 1 : -1,
            L = num(v, "long") * r.of(0.92, 1.06) * (k ? 0.92 : 1) * (around ? 0.92 : 1),
            w = Math.min(W, gap * 0.95) * r.of(0.94, 1.03) * (shape === "board" && count === 1 ? 1.5 : 1),
            thick = Math.max(0.035, P * 0.56),
            y = H - 0.05 - w / 2 - k * gap - (stem === "roof" ? P * 0.2 : 0),
            /* 箭头：板的一头斜着切两刀 */
            sharp = num(v, "tip"),
            n = vec(1, 0.35 + 1.0 * (1 - sharp), 0).normalize(),
            at = L / 2 - 0.004,
            cuts: Cut[] = [];
          if (shape === "arrow") {
            if (sharp > 0.02)
              cuts.push(
                ...[1, -1].map((q) => ({ n: n.clone().setX(q * n.x), d: n.y * at + n.x * w * 0.06 })),
              );
          } else if (shape === "slant") {
            /* 两头都斜着锯：一头是尖，一头是缺 */
            const m = vec(way * (0.35 + 0.5 * sharp), 1, 0).normalize();
            cuts.push({ n: m, d: m.y * (at - w * 0.26 * (0.35 + 0.5 * sharp)) });
            cuts.push({ n: m.clone().negate(), d: m.y * (at - w * 0.26 * (0.35 + 0.5 * sharp)) });
          } else if (shape === "round")
            /* 圆头：五刀切出一个半圆 */
            for (const a of [-1.1, -0.6, 0.6, 1.1])
              cuts.push({ n: vec(Math.sin(a), Math.cos(a), 0), d: (at - w / 2) * Math.cos(a) + w / 2 });
          const flatOn = place([0, 0, 0], 0, 1, 0, -way * (Math.PI / 2 + (r() - 0.35) * 0.22 * tilt)),
            size: V3 = [w, L, thick],
            board = { size, cuts, seed: i * 7 + k + 20, bevel: 0.006, wonky: 1.2, colours: own, detail };
          if (around) {
            /* 各指一边：板子绕着桩子转开，从桩子边上伸出去 */
            const turn = [-0.42, 0.5, -0.1, 0.8][(k + i) % 4] + r.of(-0.12, 0.12);
            timber(
              board,
              place([0, y, 0], turn)
                .multiply(place([way * L * 0.3, 0, P / 2 + thick * 0.36]))
                .multiply(flatOn),
              into,
            );
          } else timber(board, place([way * L * 0.1, y, P / 2 + thick * 0.42]).multiply(flatOn), into);
        }
        if (extra === "garland")
          garland(l, place([0, H - 0.06 - (stem === "roof" ? 0.02 : 0), P / 2 + 0.045], 0, 1, -0.05), {
            R: 0.085,
            bloom: str(v, "bloom"),
            seed: i + 4,
            detail,
          });
        else if (extra === "ivy") {
          const face = (u: number, q: number) => {
            const a = 0.6 + u / (P * 0.62);
            return q > H * 0.72
              ? undefined
              : {
                  p: vec(Math.sin(a) * P * 0.6, q, Math.cos(a) * P * 0.6),
                  n: vec(Math.sin(a), 0, Math.cos(a)),
                };
          };
          for (const [u, long] of [
            [0, H * 0.72],
            [0.07, H * 0.42],
          ])
            vine(
              l,
              {
                grips: creep(face, {
                  u,
                  v: 0.01,
                  heading: 1.15,
                  length: long,
                  wander: 0.25,
                  seed: i * 7 + long * 10,
                }),
                dense: 0.85,
                shoots: 0,
                thick: 0.006,
                seed: i + long * 9,
                detail,
              },
              {
                leaf: 0.062,
                ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
                bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
                bloom: 0.4,
                petal: str(v, "bloom"),
              },
            );
        } else if (extra === "stones")
          for (let k = 0; k < (detail === 2 ? 3 : 5); k++) {
            const a = k * 1.257 + r.of(-0.2, 0.2) + 0.5,
              big = k % 2 ? 0.056 : 0.078,
              one = new Solid();
            stone(
              { size: [big, big * 1.25, big * 0.9], cuts: 11, uneven: 0.7, seed: i * 9 + k + 2, sunk: 0.22 },
              undefined,
              one,
            );
            into.add(
              one,
              place(
                [Math.cos(a) * (P * 0.55 + big * 0.7), -0.012, Math.sin(a) * (P * 0.55 + big * 0.7)],
                a * 2,
              ),
            );
          }
        else if (extra === "lamp") {
          /* 牌子底下伸出一只小铁钩，吊一盏小方灯 */
          const [x, y] = lampAt(v, i),
            s = Math.sign(x),
            iron = { base: "#6f6a6c", light: "#98928f", shade: "#524d57" },
            R = 0.036,
            T0 = 0.082;
          limb(
            {
              path: [
                vec(s * P * 0.4, y + 0.075, 0),
                vec(x - s * 0.02, y + 0.085, 0),
                vec(x, y + 0.07, 0),
                vec(x, y + 0.045, 0),
              ],
              radius: () => 0.0085,
              around: 5,
              rows: detail ? 4 : 8,
              colours: iron,
              stuff: "plaster",
            },
            into,
          );
          const cap = paintOf(METAL.shade);
          for (const [h, w, t] of [
            [y + 0.028, R * 2.7, 0.02],
            [y - T0 - 0.004, R * 2.4, 0.016],
          ])
            timber(
              {
                size: [w, w, t],
                seed: i + 2,
                bevel: 0.004,
                wonky: 0.5,
                colours: cap,
                detail: detail ? 2 : 1,
              },
              place([x, h, 0], 0, 1, Math.PI / 2),
              into,
            );
          for (let k = 0; k < 4; k++) {
            const [a, b] = [k, k + 1].map((q) => (q * Math.PI) / 2 + Math.PI / 4),
              q = (e: number, h: number) => vec(x + Math.cos(e) * R * 1.3, h, Math.sin(e) * R * 1.3);
            pane([q(a, y - T0), q(a, y + 0.02), q(b, y + 0.02), q(b, y - T0)], into, {
              mid: "#ffe2ab",
              rim: "#ffb770",
            });
          }
        }
        /* 板子后面拴一圈绳：圆木桩的板是绑上去的 */
        if (stem === "log" && detail < 2 && !around)
          for (let k = 0; k < count; k++) {
            const y = H - 0.05 - gap * 0.45 - k * gap;
            for (const s of [1, -1])
              cord(
                into,
                [
                  vec(-P * 0.62, y + s * 0.03, 0),
                  vec(-P * 0.5, y + s * 0.024, P * 1.12),
                  vec(P * 0.5, y - s * 0.024, P * 1.12),
                  vec(P * 0.62, y - s * 0.03, 0),
                ],
                {
                  r: 0.0075,
                  detail,
                  rows: 6,
                },
              );
          }
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 47 + 9),
      [x, z] = site.points[0],
      s = site.r / 0.35,
      P = num(v, "thick") * s,
      lean = 0.1 * num(v, "tilt"),
      i = site.seed % LOOKS,
      lamps: Lamp[] = [];
    if (str(v, "extra") === "lamp") {
      const [a, y] = lampAt(v, i);
      lamps.push({
        x: x + Math.cos(site.yaw) * a * s,
        y: (y - 0.03) * s,
        z: z - Math.sin(site.yaw) * a * s,
        r: 0.7 * s,
        colour: LAMP,
        power: 0.55,
        body: 0.05 * s,
      });
    }
    return {
      puts: [
        {
          piece: i,
          m: place([x, 0, z], site.yaw, s, r.of(-lean, lean) * 0.5, r.of(-lean, lean)),
          tint: r.of(0.95, 1.05),
        },
      ],
      feet: [{ x, z, rx: P * 0.62, rz: P * 0.62, yaw: site.yaw, lush: 0.15, bare: 0.05 * s, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: P * 0.8, top: num(v, "tall") * s }],
      lamps,
    };
  },
};
/** 木头和刷漆的混色，别处借用 */
export const mixed = (a: string, b: string, t: number) => "#" + blend(ink(a), ink(b), t).getHexString();

export default rooted(signpost, { at: 1.6, tall: 1.21, bare: 0.13, around: loose(0.075) });
