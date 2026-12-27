import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, when, type Asset, type Detail, type Lamp, type Values } from "../../engine/things/types";
import { spark } from "../props/candle";
import { bulb, dyed, GLOWS, lampKnobs, lampOf, PLAIN } from "../props/lanterns";
import { turn } from "../props/turn";
import { stand } from "./common";

/* 天灯：几盏纸灯飘在半空，高高低低。底下敞着口，里头一小朵火 */

const SPAN = 0.6,
  KINDS = 3;
/** 每一盏飘在哪、多大 */
const spots = (v: Values, seed: number) => {
  const r = dice(seed * 57 + 11),
    n = Math.round(num(v, "count")),
    low = num(v, "low"),
    high = num(v, "high"),
    wide = num(v, "wide"),
    out: { x: number; y: number; z: number; k: number; yaw: number }[] = [];
  for (let i = 0; i < n; i++) {
    /* 高低岔开：一盏高、一盏低地跳着排，挨着的两盏总差出一截。越高的越小，像飘远了 */
    const up = n > 1 ? (((i * 0.618 + 0.08) % 1) * 0.9 + (i / (n - 1)) * 0.1) * r.of(0.94, 1.06) : 0.3,
      a = i * 2.4 + r() * 0.7,
      far = wide * Math.sqrt((i + 0.35) / n) * r.of(0.85, 1.1);
    out.push({
      x: Math.cos(a) * far,
      y: low + (high - low) * Math.min(1, up),
      z: Math.sin(a) * far,
      k: num(v, "size") * (1.12 - 0.42 * up) * r.of(0.92, 1.08),
      yaw: r() * 6,
    });
  }
  return out;
};
const R = 0.135;
/** 灯身的轮廓：底口窄，往上直直地撒开，肩膀最宽，顶上圆圆地收住。倒过来的一只口袋，不是罐子 */
const LINE: Record<string, [tall: number, line: [r: number, y: number][]]> = {
  round: [
    2.35,
    [
      [0.58, 0],
      [0.74, 0.22],
      [0.92, 0.46],
      [1.06, 0.68],
      [1.02, 0.84],
      [0.72, 0.955],
      [0.001, 1],
    ],
  ],
  tall: [
    3,
    [
      [0.6, 0],
      [0.7, 0.22],
      [0.82, 0.46],
      [0.95, 0.7],
      [0.94, 0.86],
      [0.66, 0.96],
      [0.001, 1],
    ],
  ],
  square: [
    2.4,
    [
      [0.76, 0],
      [0.9, 0.24],
      [1.06, 0.5],
      [1.2, 0.76],
      [1.12, 0.9],
      [0.7, 0.97],
      [0.001, 1],
    ],
  ],
};
/** 轮廓在 y 处多粗 */
const wideAt = (line: [number, number][], y: number) => {
  let i = 0;
  while (i < line.length - 2 && line[i + 1][1] < y) i++;
  const [p, q] = [line[i], line[i + 1]];
  return p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);
};
/** 一盏：底口在 y=0，火盘吊在口下面一点，火苗伸进灯里 */
const one = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    form = str(v, "form"),
    skin = str(v, "mix") === "yes" && i % 3 === 1 ? str(v, "second") : str(v, "skin"),
    c = dyed({ ...v, form: "round", skin }),
    [tall, line] = LINE[form] ?? LINE.round,
    H = R * tall,
    sides = form === "square" ? 4 : [12, 9, 6][detail],
    rows = [0, 0.07, 0.15, 0.25, 0.36, 0.48, 0.6, 0.7, 0.8, 0.88, 0.95, 1].filter((y, k, l2) =>
      detail === 0 ? true : detail === 1 ? k % 2 === 0 || y === 1 : [0, 3, 7, 10, l2.length - 1].includes(k),
    ),
    fire = blend(ink("#fff3bf"), ink(str(v, "glow")), 0.12),
    paperInk = blend(ink(c.rim), ink("#ee9a58"), skin === PLAIN ? 0.4 : 0.06);
  bulb(
    rows.map((y) => ({ r: Math.max(0.0005, wideAt(line, y) * R), y: y * H })),
    { mid: "#" + fire.getHexString(), rim: "#" + paperInk.getHexString() },
    {
      ...{ sides, seed: i + 2, detail },
      /* 火在底下：口上最亮，往上慢慢染成纸的颜色。白天也看得出里头点着火 */
      deep: (y) => smooth(0.02, 0.62, y),
    },
    l.solid,
  );
  /* 糊纸的几道竖缝：一瓣一瓣，从口上通到肩膀 */
  if (detail < 2 && form !== "square") {
    const n = sides / (detail ? 3 : 2),
      hue = blend(paperInk, ink("#a8603c"), 0.32),
      ys = [0, 0.2, 0.4, 0.6, 0.8, 0.94];
    for (let e = 0; e < n; e++) {
      const a = (e / n) * Math.PI * 2 + 0.01,
        strip = ys.map((y) => {
          const q = wideAt(line, y) * R + 0.0016,
            col = blend(blend(fire, ink("#e8a050"), 0.4), hue, smooth(0, 0.5, y));
          return [-1, 1].map((s) => {
            const t = a + (s * 0.0032) / q;
            return l.solid.put(
              {
                p: [Math.cos(t) * q, y * H, Math.sin(t) * q],
                n: [Math.cos(a), 0.2, Math.sin(a)],
                ink: col,
                skin: [0, 0],
              },
              "glow",
              4,
            );
          });
        });
      for (let k = 0; k + 1 < strip.length; k++)
        l.solid.quad(strip[k][1], strip[k][0], strip[k + 1][0], strip[k + 1][1]);
    }
  }
  /* 底口：一圈深色的竹箍，看得出厚度 */
  const bone = ink("#8a5b3f"),
    pale = ink("#d2a272"),
    q0 = line[0][0] * R,
    drop = 0.062;
  turn(
    {
      steps: [
        { r: q0 * 0.95, y: 0.004 },
        { r: q0 * 0.95, y: -0.015 },
        { r: q0 * 1.09, y: -0.015 },
        { r: q0 * 1.09, y: 0.007 },
        { r: q0 * 0.99, y: 0.008 },
      ].map((q) => ({ ...q, edge: 0 })),
      sides,
      rib: 0,
      wobble: 0,
      face: (n) => (n.y > 0.5 ? pale : bone),
      edge: () => pale,
      stuff: "wood",
      round: 0.7,
      seed: 3,
      detail: 2,
    },
    l.solid,
  );
  /* 口里头亮着的那一面，从底下抬头看得见 */
  const hub = l.solid.put(
      { p: [0, H * 0.34, 0], n: [0, -1, 0], ink: fire, skin: [0, 0], open: 1.02 },
      "glow",
      2,
    ),
    rim = Array.from({ length: sides }, (_, e) => {
      const a = (e / sides) * Math.PI * 2;
      return l.solid.put(
        {
          p: [Math.cos(a) * q0 * 0.95, -0.002, Math.sin(a) * q0 * 0.95],
          n: [0, -1, 0],
          ink: ink("#ffc873"),
          skin: [0, 0],
          open: 1.02,
        },
        "glow",
        2,
      );
    });
  rim.forEach((e, k) => l.solid.tri(hub, e, rim[(k + 1) % sides]));
  /* 火盘：几根细丝吊着一小块，火苗就在口下面，侧着看也露出来 */
  turn(
    {
      steps: [
        { r: 0.0005, y: -drop - 0.012 },
        { r: 0.024, y: -drop - 0.01 },
        { r: 0.027, y: -drop + 0.003 },
        { r: 0.0005, y: -drop + 0.004 },
      ].map((q) => ({ ...q, edge: 0 })),
      sides: detail === 2 ? 5 : 9,
      rib: 0,
      wobble: 0,
      face: (n) => (n.y > 0.4 ? pale : bone),
      edge: () => pale,
      stuff: "wood",
      round: 0.7,
      seed: 5,
      detail: 2,
    },
    l.solid,
  );
  if (detail < 2)
    for (let e = 0; e < 4; e++) {
      const a = (e / 4) * Math.PI * 2 + 0.4,
        from = new T.Vector3(Math.cos(a) * 0.022, -drop, Math.sin(a) * 0.022),
        to = new T.Vector3(Math.cos(a) * q0, -0.008, Math.sin(a) * q0);
      limb(
        {
          path: [from, from.clone().lerp(to, 0.5), to],
          radius: () => 0.0024,
          around: 4,
          rows: 2,
          colours: { base: "#8a5b3f", light: "#d2a272", shade: "#6b4632" },
        },
        l.solid,
      );
    }
  spark(l.solid, new T.Matrix4().makeTranslation(0, -drop + 0.002, 0), {
    ...{ h: 0.098, glow: str(v, "glow"), detail },
  });
  return l;
};

export const skyLanterns: Asset = {
  id: "sky-lanterns",
  name: "天灯",
  group: "lamp",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.6, hz: 0.4, hush: 0.17, rustle: 0 },
  knobs: [
    { t: "num", key: "count", name: "几盏", min: 1, max: 9, step: 1, at: 5, d: 0, roam: [2.6, 6.6] },
    {
      t: "num",
      key: "low",
      name: "最低多高",
      min: 0.1,
      max: 2,
      step: 0.05,
      at: 0.55,
      u: "米",
      d: 2,
      roam: [0.4, 0.8],
    },
    {
      t: "num",
      key: "high",
      name: "最高多高",
      min: 0.4,
      max: 4,
      step: 0.05,
      at: 2.2,
      u: "米",
      d: 2,
      roam: [1.8, 2.8],
    },
    {
      t: "num",
      key: "wide",
      name: "飘出去多远",
      min: 0.2,
      max: 2,
      step: 0.05,
      at: 0.75,
      u: "米",
      d: 2,
      roam: [0.55, 1],
    },
    {
      t: "num",
      key: "size",
      name: "灯多大",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "round",
      options: [
        ["round", "圆鼓鼓的"],
        ["tall", "长长的"],
        ["square", "方的"],
      ],
      roam: ["round", "round", "tall", "square"],
    },
    { t: "col", key: "skin", name: "纸", at: PLAIN, roam: [PLAIN, PLAIN, "#ec8a68", "#f2b07e"] },
    {
      t: "sel",
      key: "mix",
      name: "颜色",
      at: "no",
      options: [
        ["no", "都一样"],
        ["yes", "夹几盏别的颜色"],
      ],
      roam: ["no", "yes"],
    },
    when("mix", ["yes"], {
      t: "col",
      key: "second",
      name: "第二种纸",
      at: "#e98a72",
      roam: ["#e5785f", "#f3cf86", "#f0a8a0"],
    }),
    ...lampKnobs(0.45, 1.3, GLOWS),
  ],
  staging: { as: ["lamp", "far"], mood: ["festival", "east"], wide: 0.3 },
  pieces: (v) =>
    Array.from({ length: KINDS }, (_, i) => ({
      key: `sky-lanterns|${i}|${["form", "skin", "mix", "second", "glow"].map((k) => v[k]).join("|")}`,
      make: (d: Detail) => one(v, i, d),
    })),
  lay(site, v) {
    const all = spots(v, site.seed),
      r = dice(site.seed * 19 + 5),
      /* 真的灯最多四盏，低的先点：照得到草 */
      real = [...all].sort((a, b) => a.y - b.y).slice(0, 4);
    return stand(site, SPAN, {
      puts: all.map((q, i) => ({
        piece: i % KINDS,
        m: place([q.x, q.y, q.z], q.yaw, q.k, r.of(-0.09, 0.09), r.of(-0.09, 0.09)),
        tint: r.of(0.98, 1.03),
        joint: "float" as const,
      })),
      feet: [],
      blocks: all.map((q) => ({
        t: "ball" as const,
        x: q.x,
        y: q.y + R * 1.2 * q.k,
        z: q.z,
        r: R * 1.05 * q.k,
      })),
      lamps: real.map((q): Lamp => lampOf(v, q.x, q.y + R * 0.9 * q.k, q.z, 1, R * 1.1 * q.k)),
    });
  },
};

export default skyLanterns;
