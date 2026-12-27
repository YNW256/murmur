import * as T from "three";
import { blend, dice, ink, lump, place, type Lump } from "../../engine/kit/clay";
import type { Outline } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { blade as leaf, SHAPES } from "../shrubs/blade";
import { drop, ear } from "../shrubs/plump";

const LOOKS = 6;
/** 长叶：根上窄，中段往上最宽，圆头。和芦苇、鸢尾的叶子一家 */
const SWORD: Outline = SHAPES.strap;

/**
 * 第 i 丛。part 是要哪一部分：leaves 是一丛叶子，数字是第几根蒲棒。蒲棒摆得和叶子不一样，所以单独一件；
 * 拆开画和画在一起，样子一点不差
 */
const clump = (l: Lump, i: number, v: Values, detail: number, part: "leaves" | number) => {
  const r = dice(i * 101 + 17),
    n = Math.max(3, Math.round(num(v, "leaves") * (detail === 2 ? 0.7 : 1))),
    tall = num(v, "tall"),
    root = ink(str(v, "root")),
    tip = ink(str(v, "tip")),
    head = str(v, "head"),
    up = new T.Vector3(0, 1, 0);
  for (let k = 0; k < n; k++) {
    /* 外圈的矮、往外倒；中间的高、站得直 */
    const q = (k + 0.5) / n,
      a = k * 2.399963 + r() * 0.5,
      out = Math.sqrt(q),
      long = tall * (1.22 - out * 0.38) * r.of(0.85, 1.1),
      lean = 0.06 + out * 0.36 * num(v, "spread") * r.of(0.7, 1.3),
      at = new T.Vector3(Math.cos(a) * out * 0.085, -0.02, Math.sin(a) * out * 0.085),
      m = new T.Matrix4()
        .makeTranslation(at.x, at.y, at.z)
        .multiply(new T.Matrix4().makeRotationY(-a))
        .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2 - lean)),
      lit = 0.35 + 0.65 * r(),
      half = num(v, "wide") * r.of(0.85, 1.15),
      sweep = (r() - 0.5) * 0.08,
      luck = r();
    /* 运气照样一个个抽过去，后面的蒲棒才还在原来的地方 */
    if (part !== "leaves") continue;
    leaf(
      l.leafy,
      {
        outline: SWORD,
        length: long,
        half,
        rise: -0.16 * out * num(v, "spread"),
        curl: 0.02,
        sweep,
        rows: detail === 0 ? 9 : detail === 1 ? 5 : 3,
        cup: 0.1,
      },
      { root: blend(root, tip, lit * 0.15), tip: blend(tip, root, (1 - lit) * 0.45) },
      m,
      {
        hub: new T.Vector3(at.x, 0.3, at.z),
        puff: new T.Vector3(Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55).normalize(),
        own: 0.2,
        sway: 0.7,
        luck,
      },
    );
  }
  if (part === "leaves") return;
  /* 棕色的蒲棒，高高低低 */
  for (let k = 0; k < num(v, "heads"); k++) {
    const a = k * 2.4 + i + r() * 0.8,
      high = tall * (1.08 - k * 0.13) * r.of(0.94, 1.05),
      lean = r.of(0.03, 0.12),
      foot = new T.Vector3(Math.cos(a) * 0.045, -0.02, Math.sin(a) * 0.045),
      end = foot.clone().add(new T.Vector3(Math.cos(a) * lean * high, high, Math.sin(a) * lean * high)),
      mid = foot.clone().lerp(end, 0.5).addScaledVector(up, 0.02),
      size = num(v, "plump"),
      dir = end.clone().sub(mid).normalize(),
      around = detail === 0 ? 10 : detail === 1 ? 7 : 5;
    if (k !== part) continue;
    limb(
      {
        path: [foot, mid, end],
        radius: (t) => 0.0075 - t * 0.002,
        around: detail === 2 ? 3 : 5,
        rows: detail === 2 ? 2 : 5,
        stuff: "moss",
        colours: { base: str(v, "tip"), light: str(v, "tip"), shade: str(v, "root") },
        seed: k,
      },
      l.solid,
    );
    if (str(v, "kind") === "plume") {
      plume(l, end, dir, a, size * 1.35, i * 7 + k, detail);
      continue;
    }
    const low = end.clone().addScaledVector(dir, -size * 0.6),
      top = low.clone().addScaledVector(dir, size * 4.6),
      brown = ink(head);
    limb(
      {
        path: [low, low.clone().lerp(top, 0.5), top],
        radius: (t) =>
          size * Math.min(1, (1 - (2 * Math.min(0.5, Math.max(-0.5, (t - 0.5) * 1.0))) ** 8) ** 0.5 + 0.02),
        around,
        rows: detail === 0 ? 14 : 8,
        stuff: "moss",
        colours: {
          base: head,
          light: "#" + blend(brown, ink("#e8b27c"), 0.45).getHexString(),
          shade: "#" + blend(brown, ink("#5f4650"), 0.45).getHexString(),
        },
        seed: k + 9,
      },
      l.solid,
    );
    limb(
      {
        path: [
          top.clone().addScaledVector(dir, -0.01),
          top.clone().addScaledVector(dir, size),
          top.clone().addScaledVector(dir, size * 1.7),
        ],
        radius: () => 0.0055,
        around: 4,
        rows: 2,
        cap: true,
        stuff: "moss",
        colours: { base: str(v, "tip"), light: str(v, "tip"), shade: str(v, "root") },
        seed: k,
      },
      l.solid,
    );
  }
};

/** 芦花：顶上一穗松松的绒毛，朝一边垂下去 */
const plume = (
  l: Lump,
  at: T.Vector3,
  dir: T.Vector3,
  way: number,
  size: number,
  seed: number,
  detail: number,
) => {
  const out = new T.Vector3(Math.cos(way), 0, Math.sin(way)),
    pale = ink("#f3e4c8"),
    warm = ink("#d3b08a");
  /* 和芦苇、蒲苇一样，几圈圆头的长片叠起来，梢头往一边披 */
  ear(l.leafy, {
    curve: new T.QuadraticBezierCurve3(
      at.clone().addScaledVector(dir, -size * 0.4),
      at.clone().addScaledVector(dir, size * 2.4),
      at
        .clone()
        .addScaledVector(dir, size * 3.4)
        .addScaledVector(out, size * 1.5),
    ),
    fat: drop(size * 0.55),
    rings: 5,
    around: 4,
    long: size * 1.9,
    half: 0.22,
    outline: SHAPES.paddle,
    flare: [0.36, 0.26],
    taper: 0.25,
    ink: (t, own) => ({ root: blend(warm, pale, 0.3 + 0.4 * t), tip: blend(warm, pale, 0.7 + 0.3 * own) }),
    core: "#" + blend(warm, pale, 0.3).getHexString(),
    hub: at,
    sway: 0.8,
    green: true,
    detail: Math.min(2, detail) as Detail,
    luck: 0.3,
    seed: seed * 19 + 3,
  });
};
/** 香蒲：一丛长剑叶，中间伸出几根棕色的蒲棒。放在岸边，也能站在浅水里 */
export const reeds: Asset = {
  id: "reeds",
  name: "香蒲",
  group: "water",
  place: "point",
  span: 0.25,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "顶上是什么",
      at: "cattail",
      options: [
        ["cattail", "蒲棒"],
        ["plume", "芦花"],
      ],
      roam: ["cattail", "cattail", "cattail", "plume", "plume"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.36,
      max: 1.2,
      step: 0.02,
      at: 0.52,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.42, 0.76],
    },
    { t: "num", key: "leaves", name: "几片叶子", min: 5, max: 40, step: 1, at: 12, d: 0, roam: [9, 16] },
    {
      t: "num",
      key: "wide",
      name: "叶子多宽",
      min: 0.012,
      max: 0.06,
      step: 0.001,
      at: 0.036,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.029, 0.043],
    },
    {
      t: "num",
      key: "spread",
      name: "往外散多开",
      min: 0,
      max: 2.2,
      step: 0.05,
      at: 1,
      d: 2,
      roam: [0.45, 1.7],
    },
    { t: "num", key: "heads", name: "几根蒲棒", min: 0, max: 7, step: 1, at: 3, d: 0, roam: [0.6, 5.4] },
    {
      t: "num",
      key: "plump",
      name: "蒲棒多粗",
      min: 0.012,
      max: 0.05,
      step: 0.001,
      at: 0.03,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.022, 0.037],
    },
    {
      t: "col",
      key: "root",
      name: "叶子根部",
      at: "#4f9250",
      roam: ["#4f9250", "#4f9250", "#3f8a62", "#7d9450"],
      tie: "leaf",
    },
    {
      t: "col",
      key: "tip",
      name: "叶子尖",
      at: "#a3cd62",
      roam: ["#a3cd62", "#a3cd62", "#8cc686", "#d9c874"],
      tie: "leaf",
    },
    {
      t: "col",
      key: "head",
      name: "蒲棒",
      at: "#b0764d",
      roam: ["#b0764d", "#b0764d", "#8f5f47", "#c78d5c"],
    },
  ],
  staging: { as: ["water", "far"], mood: ["valley", "wild", "farm", "east"], wide: 0.25, most: 4 },
  pieces: (v) => {
    const key = JSON.stringify(v),
      piece = (i: number, part: "leaves" | number) => ({
        key: `reeds|${i}|${part}|${key}`,
        make(detail: number) {
          const l = lump();
          clump(l, i, v, detail, part);
          return l;
        },
      }),
      looks = Array.from({ length: LOOKS }, (_, i) => i);
    return [
      ...looks.map((i) => piece(i, "leaves")),
      ...looks.flatMap((i) => Array.from({ length: num(v, "heads") }, (_, k) => piece(i, k))),
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 23 + 9),
      [x, z] = site.points[0],
      s = site.r / 0.25;
    const look = site.seed % LOOKS,
      heads = num(v, "heads"),
      m = place([x, 0, z], site.yaw, s),
      tint = r.of(0.96, 1.05);
    return {
      puts: [
        { piece: look, m, tint },
        ...Array.from({ length: heads }, (_, k) => ({
          piece: LOOKS + look * heads + k,
          m,
          tint,
          joint: "rod" as const,
          as: `蒲棒${k}`,
        })),
      ],
      feet: [{ x, z, rx: 0.1 * s, rz: 0.1 * s, lush: 0.15, bare: 0.01, dark: 0.4 }],
      blocks: [{ t: "post", x, z, r: 0.06 * s, top: 0.3 * s }],
    };
  },
};

export default reeds;
