import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Leafy, type Lump } from "../../engine/kit/clay";
import { leaf, OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import {
  type Knob,
  num,
  str,
  type Asset,
  type Detail,
  type Piece,
  type Values,
} from "../../engine/things/types";
import { blossom, heart, VINE } from "../fences/vine";
import { herbInk } from "../stones/herbs";
import { colour, LOWER, metres, roams, seeded, STONE } from "./common";
import { footed, wallFoot } from "./hem";
import { timber, vec } from "./slab";
import { aimOf, arcAt, bayLuck, crew, longAt, trackOf, type TrackShape } from "./sweep";
import { block, stoneInk, woodInk } from "./wall";

const SPAN = 0.5;
type Bower = {
  half: number;
  tall: number;
  thick: number;
  bars: number;
  /** 顶上拱起多高，0 是平的 */ arch: number;
  /** 石头砌的柱子 */ pillar: boolean;
  wood: WoodInk;
  stone: StoneInk;
  green: LeafInk;
  many: number;
  bloom: "wisteria" | "rose" | "none";
  petal: string;
  hang: number;
  key: string;
};
/** 一串垂下来的紫藤：上头宽、颜色浅，往下收成一个尖，越来越深 */
const tassel = (into: Leafy, at: T.Vector3, long: number, petal: string, seed: number, detail: Detail) => {
  const r = dice(seed),
    base = ink(petal),
    pale = blend(base, ink("#fff4f4"), 0.55),
    deep = blend(base, ink("#5a4a96"), 0.35),
    rows = detail === 2 ? 3 : detail ? 6 : 10,
    lean = vec(r.of(-0.05, 0.05), 0, r.of(-0.05, 0.05));
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1),
      n = Math.max(1, Math.round((detail === 2 ? 3 : 5) * (1 - t * 0.72))),
      far = 0.046 * (1 - t * 0.78) * (detail === 2 ? 1.3 : 1),
      size = (0.056 - 0.024 * t) * (detail === 2 ? 1.9 : detail ? 1.35 : 1);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 6.283 + i * 1.9 + r() * 0.5,
        out = vec(Math.cos(a), 0, Math.sin(a)),
        p = at
          .clone()
          .addScaledVector(lean, t)
          .add(vec(out.x * far * 0.4, -long * (t * 0.92 + r() * 0.05), out.z * far * 0.4)),
        x = out
          .clone()
          .add(vec(0, -0.75 - t * 0.5, 0))
          .normalize(),
        z = new T.Vector3().crossVectors(x, vec(0, 1, 0)).normalize(),
        y = new T.Vector3().crossVectors(z, x),
        c = blend(blend(pale, base, smooth(0, 0.45, t)), deep, smooth(0.4, 1, t) * 0.8).multiplyScalar(
          r.of(0.95, 1.06),
        );
      leaf(
        into,
        {
          outline: OUTLINES.spoon,
          length: size,
          half: size * 0.46,
          rise: -0.1,
          curl: 0.16,
          sweep: 0,
          rows: 2,
          cup: 0.2,
        },
        { root: blend(c, deep, 0.25), tip: blend(c, pale, 0.35) },
        new T.Matrix4().makeBasis(x, y, z).setPosition(p),
        { hub: at, puff: vec(out.x, 0.45, out.z).normalize(), own: 0.3, sway: 0.35 + 0.65 * t, luck: r() },
      );
    }
  }
};
/** 离正中 z 远的地方，顶比两边高出多少 */
const liftAt = (w: Bower, z: number) =>
  w.arch * Math.cos((Math.min(1, Math.abs(z) / (w.half + 0.13)) * Math.PI) / 2);
/** 一间的木格顶：两边两根通长的梁，上面横着搭几根条子，再顺着压两根细的 */
const latticePiece = (w: Bower, bend: number, long: number): Piece => ({
  key: `bower-top|${bend}|${long.toFixed(3)}|${w.key}`,
  make(detail) {
    const l = lump(),
      far = detail === 2,
      K = w.thick,
      bits = far ? 1 : Math.max(1, Math.ceil(Math.abs(bend) / 3)),
      run = (z: number, y: number, fat: number, seed: number) =>
        timber(
          l.solid,
          Array.from({ length: bits + 1 }, (_, i) => {
            const q = arcAt(bend, long, ((i / bits) * 1.004 - 0.502) * long, z);
            return vec(q.x, y, q.z);
          }),
          { wide: fat, tall: fat, bevel: far ? 0 : undefined, colours: w.wood, seed },
        );
    for (const s of [-1, 1]) run(s * w.half, w.tall - K * 0.4, K * 0.86, 3 + s);
    if (!far)
      for (const z of w.arch ? [-0.5, 0, 0.5] : [-0.36, 0.36])
        run(z * w.half, w.tall + K * 0.88 + liftAt(w, z * w.half), K * 0.4, 6 + z * 3);
    for (let k = 0; k < w.bars; k++) {
      const s = ((k + 0.5) / w.bars - 0.5) * long,
        [a, b] = [-1, 1].map((e) => arcAt(bend, long, s, e * (w.half + 0.13)));
      /* 拱顶：条子是弯的，像一道道肋 */
      if (w.arch) {
        const n = far ? 4 : 10;
        timber(
          l.solid,
          Array.from({ length: n + 1 }, (_, i) => {
            const z = (i / n) * 2 - 1,
              q = arcAt(bend, long, s, z * (w.half + 0.13));
            return vec(q.x, w.tall + K * 0.34 + liftAt(w, z * (w.half + 0.13)), q.z);
          }),
          { wide: K * 0.6, tall: K * 0.66, bevel: far ? 0 : undefined, colours: w.wood, seed: 10 + k },
        );
        continue;
      }
      timber(l.solid, [vec(a.x, w.tall + K * 0.34, a.z), vec(b.x, w.tall + K * 0.34, b.z)], {
        wide: K * 0.6,
        tall: K * 0.66,
        bevel: far ? 0 : undefined,
        colours: w.wood,
        seed: 10 + k,
      });
    }
    return l;
  },
});
/** 一间顶上的叶子和花。kind 是第几种长相 */
const greenPiece = (w: Bower, bend: number, long: number, kind: number): Piece => ({
  key: `bower-green|${kind}|${bend}|${long.toFixed(3)}|${w.key}|${[w.many, w.bloom, w.petal, w.hang, w.green.main]}`,
  make(detail) {
    const l: Lump = lump(),
      r = dice(kind * 71 + 13),
      [deep, main, light] = [ink(w.green.deep), ink(w.green.main), ink(w.green.light)],
      far = detail === 2,
      top = w.tall + w.thick * 1.05,
      size0 = far ? 0.2 : 0.118,
      at = (s: number, z: number, y: number) => {
        const q = arcAt(bend, long, s, z);
        return { p: vec(q.x, y, q.z), a: q.a };
      },
      put = (p: T.Vector3, tip: T.Vector3, up: T.Vector3, size: number, lit: number) => {
        const body = lit < 0.5 ? blend(deep, main, lit * 2) : blend(main, light, lit * 2 - 1);
        heart(l.leafy, {
          at: p,
          tip,
          face: up,
          size,
          root: blend(body, deep, 0.5),
          end: blend(body, light, 0.2 + lit * 0.25),
          puff: vec(up.x * 0.5, 1, up.z * 0.5).normalize(),
          hub: p,
          sway: 0.3,
          luck: r(),
          detail: detail === 0 ? 1 : detail,
          bow: 0.24,
        });
      },
      W = w.half + 0.1,
      /** 藤长得不匀：有的地方堆起来，有的地方只薄薄一层。两间交界的地方高低一样，才接得上 */
      mound = (s: number, z: number) => {
        const t = (s / long + 0.5) * Math.PI * 2;
        return (
          0.045 + 0.04 * Math.sin(t + (kind + 1) * 2.1 * Math.sin(t / 2)) * Math.cos((z / W) * 2.4 + kind)
        );
      },
      flat = Math.round(((long * W * 2) / size0 ** 2) * 1.15 * w.many);
    /* 顶上：先铺一层暗的打底，再盖一层亮的，中间漏下几块天光 */
    for (let i = 0; i < flat; i++) {
      const s = ((i + r()) / flat - 0.5) * long,
        z = r.of(-1, 1) * W,
        a = r() * 6.283,
        under = i % 3 === 0,
        q = at(s, z, top + liftAt(w, z) + (under ? r.of(-0.02, 0.01) : mound(s, z) * r.of(0.3, 1.5)));
      put(
        q.p,
        vec(Math.cos(a), under ? -0.1 : r.of(-0.5, 0), Math.sin(a)),
        vec(Math.cos(a) * 0.3 + r.of(-0.25, 0.25), 1, Math.sin(a) * 0.3 + r.of(-0.25, 0.25)),
        size0 * (under ? r.of(1.1, 1.4) : r.of(0.8, 1.2)),
        under ? r.of(0.1, 0.35) : r.of(0.5, 1),
      );
    }
    /* 两边往下搭的：里一层暗，外一层亮，长短不齐 */
    for (const side of [-1, 1]) {
      const n = Math.round((longAt({ bend, long }, side * W) / (size0 * 0.36)) * w.many);
      for (let i = 0; i < n; i++) {
        const s = ((i + r()) / n - 0.5) * long,
          inner = i % 3 === 0,
          low = r(),
          drop = w.thick * (0.4 + 1.6 * low) * (0.7 + 0.5 * Math.sin((s / long) * 12.57 + kind * 2 + side)),
          q = at(s, side * (W + (inner ? 0.005 : 0.035)), top + 0.03 - drop),
          out = vec(-Math.sin(q.a) * side, 0, Math.cos(q.a) * side);
        put(
          q.p,
          out
            .clone()
            .multiplyScalar(0.55)
            .add(vec(r.of(-0.5, 0.5), -r.of(0.6, 1.2), r.of(-0.5, 0.5))),
          out.clone().add(vec(0, 0.7, 0)),
          size0 * r.of(0.85, 1.2),
          (inner ? 0.35 : 0.85) - low * 0.35,
        );
      }
    }
    if (w.bloom === "wisteria") {
      const n = Math.round((long / 0.095) * w.hang);
      for (let i = 0; i < n; i++) {
        const edge = i % 3 !== 2,
          side = i % 2 ? 1 : -1,
          q = at(
            ((i + r.of(0.2, 0.8)) / n - 0.5) * long,
            side * (edge ? W * r.of(0.9, 1.02) : W * r.of(0.1, 0.6)),
            w.tall - w.thick * (edge ? 0.5 : 0),
          );
        q.p.y += liftAt(w, edge ? W : W * 0.6);
        if (far && i % 2) continue;
        tassel(l.leafy, q.p, r.of(0.16, 0.34), w.petal, kind * 40 + i, detail);
      }
    } else if (w.bloom === "rose") {
      /* 蔷薇一簇一簇地开：每簇三四朵挤在一起，多半开在边上看得见的地方 */
      const n = Math.round((long / 0.085) * w.hang);
      for (let i = 0; i < n; i++) {
        const edge = i % 3 !== 2,
          side = i % 2 ? 1 : -1,
          z = edge ? W + 0.045 : W * r.of(0.05, 0.85),
          low = edge ? r.of(-0.02, 0.13) : -0.06,
          s = ((i + r.of(0.1, 0.9)) / n - 0.5) * long,
          many = far ? 1 : 3 + Math.floor(r() * 2);
        for (let k = 0; k < many; k++) {
          const a = (k / many) * 6.283 + i,
            fan = far || !k ? 0 : 0.045,
            q = at(
              s + Math.cos(a) * fan,
              side * z,
              top - low + liftAt(w, z) + Math.sin(a) * fan * (edge ? 0.9 : 0.2),
            ),
            out = vec(-Math.sin(q.a) * side, edge ? 0.55 : 2, Math.cos(q.a) * side)
              .add(vec(Math.cos(a) * fan * 8, Math.sin(a) * fan * 6, 0))
              .normalize();
          blossom(l.leafy, {
            at: q.p.addScaledVector(out, 0.012),
            face: out,
            size: r.of(0.042, 0.06) * (far ? 1.9 : 1),
            colour: w.petal,
            seed: kind * 90 + i * 5 + k,
            sway: 0.3,
            detail: detail === 0 ? 1 : detail,
          });
        }
      }
    }
    return l;
  },
});
/** 一道门架。vined 的那种，两根柱子上绕着藤 */
const gatePiece = (w: Bower, vined: number): Piece => ({
  key: `bower-gate|${vined}|${w.key}|${vined ? w.green.main + w.many : ""}`,
  make(detail) {
    const l: Lump = lump(),
      far = detail === 2,
      K = w.thick,
      r = dice(vined * 17 + 5),
      wood = { colours: w.wood, bevel: far ? 0 : undefined };
    for (const s of [-1, 1]) {
      const z = s * w.half;
      block(l.solid, place([0, 0.02, z], 0.06 * s), [K * 1.9, 0.2, K * 1.9], w.stone, 7 + s, {
        detail,
        chop: 0.022,
        bevel: 0.009,
      });
      if (w.pillar) {
        /* 石柱：一截一截的方石叠上去，顶上一块宽的 */
        const n = far ? 1 : Math.max(3, Math.round((w.tall - 0.12) / 0.17)),
          h = (w.tall - K * 0.8 - 0.1) / n;
        for (let i = 0; i < n; i++)
          block(
            l.solid,
            place([0, 0.1 + h * (i + 0.5), z], (r() - 0.5) * 0.08),
            [K * 1.5, h - 0.005, K * 1.5],
            w.stone,
            20 + i + s * 9,
            { detail: far ? 2 : 1, chop: 0.018 },
          );
        block(l.solid, place([0, w.tall - K * 0.86, z]), [K * 2, 0.05, K * 2], w.stone, 40 + s, {
          detail: far ? 2 : 1,
          chop: 0.014,
        });
      } else
        timber(l.solid, [vec(0, 0.1, z), vec(0, w.tall - K * 0.75, z)], {
          ...wood,
          wide: K,
          tall: K,
          seed: 5 + s,
          open: (q) => 0.7 + 0.3 * smooth(0, 0.2, q.y),
        });
      if (!far && !w.pillar)
        for (const e of [-1, 1])
          timber(l.solid, [vec(e * K * 0.3, w.tall - 0.2, z), vec(e * 0.17, w.tall - K * 0.72, z)], {
            ...wood,
            wide: K * 0.5,
            tall: K * 0.5,
            seed: 9 + s + e,
          });
      if (!vined || (vined === 2 && s > 0) || w.many < 0.05) continue;
      const turns = 1.6,
        path = Array.from({ length: 10 }, (_, k) => {
          const t = k / 9,
            a = t * turns * 6.283 + vined + s;
          return vec(Math.sin(a) * K * 0.74, t * (w.tall + K), z + Math.cos(a) * K * 0.74);
        });
      limb(
        {
          path,
          radius: (t) => 0.014 * (1.15 - 0.4 * t),
          around: far ? 3 : 5,
          rows: far ? 9 : 24,
          colours: VINE.bark,
          seed: 3,
        },
        l.solid,
      );
      const n = Math.round((w.tall / 0.13) * 1.5 * Math.min(1.4, w.many) * (far ? 0.6 : 1));
      for (let k = 0; k < n; k++) {
        const t = 0.12 + (0.86 * (k + 0.5)) / n,
          a = t * turns * 6.283 + vined + s + (k % 2 ? 1 : -0.6) + r.of(-0.4, 0.4),
          out = vec(Math.sin(a), 0.1, Math.cos(a)),
          lit = 0.35 + 0.45 * t,
          [deep, main, light] = [ink(w.green.deep), ink(w.green.main), ink(w.green.light)],
          body = lit < 0.5 ? blend(deep, main, lit * 2) : blend(main, light, lit * 2 - 1);
        heart(l.leafy, {
          at: vec(0, t * w.tall, z).addScaledVector(out, K * 0.85),
          tip: out
            .clone()
            .multiplyScalar(0.7)
            .add(vec(r.of(-0.4, 0.4), -0.9, r.of(-0.4, 0.4))),
          face: out.clone().add(vec(0, 0.55, 0)),
          size: (far ? 0.17 : 0.125) * r.of(0.8, 1.15),
          root: blend(body, deep, 0.5),
          end: blend(body, light, 0.35),
          puff: out
            .clone()
            .add(vec(0, 0.6, 0))
            .normalize(),
          hub: vec(0, t * w.tall, z),
          sway: 0.2,
          luck: r(),
          detail,
        });
      }
    }
    return l;
  },
});
/** 两头伸出去的梁头，削成斜的。朝 +x */
const tipPiece = (w: Bower): Piece => ({
  key: `bower-tip|${w.key}`,
  make(detail) {
    const l = lump(),
      K = w.thick * 0.86;
    for (const s of [-1, 1])
      timber(
        l.solid,
        [
          vec(-0.01, w.tall - w.thick * 0.4, s * w.half),
          vec(0.08, w.tall - w.thick * 0.4, s * w.half),
          vec(0.15, w.tall - w.thick * 0.24, s * w.half),
        ],
        {
          wide: K,
          tall: K,
          bevel: detail === 2 ? 0 : undefined,
          slim: 0.08,
          colours: w.wood,
          seed: 3 + s,
        },
      );
    return l;
  },
});

const trackIn = (v: Values): TrackShape => {
  const half = num(v, "wide") / 2;
  return { bay: num(v, "gap"), least: 2, half, eave: half + 0.13, tight: half + 0.38, span: SPAN };
};
/** 花架长廊：没有瓦，木格顶上爬满藤，花一串串垂下来 */
export const pergola: Asset = {
  id: "pergola",
  name: "花架长廊",
  staging: { as: ["near", "far"], mood: ["garden", "village"], wide: 1.5 },
  group: "build",
  place: "line",
  span: SPAN,
  knobs: [
    roams(metres("wide", "多宽", 0.7, 1.4, 0.9, 0.02), [0.78, 1.14]),
    roams(metres("tall", "柱子多高", 0.7, 1.4, 0.98, 0.02), [0.88, 1.2]),
    roams(metres("gap", "柱子隔多远", 0.45, 1.1, 0.66, 0.02), [0.56, 0.9]),
    roams(metres("thick", "木头多粗", 0.05, 0.14, 0.085, 0.005), [0.065, 0.11]),
    { ...metres("arch", "顶上拱多高", 0, 0.5, 0, 0.02), zone: "whole", roam: [-0.12, 0.42] } as Knob,
    {
      t: "sel",
      key: "post",
      name: "柱子的料",
      zone: "trim",
      at: "wood",
      options: [
        ["wood", "木柱"],
        ["stone", "石柱"],
      ],
      roam: ["wood", "wood", "stone"],
    },
    { t: "num", key: "bars", name: "一间几根横条", min: 2, max: 7, step: 1, at: 4, d: 0, roam: [3, 6] },
    { t: "num", key: "vine", name: "藤叶多密", min: 0, max: 1.6, step: 0.05, at: 1.1, u: "倍", d: 2 },
    {
      t: "sel",
      key: "bloom",
      name: "开什么花",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["wisteria", "紫藤"],
        ["rose", "蔷薇"],
        ["none", "只有叶子"],
      ],
      roam: ["mix", "wisteria", "rose"],
    },
    {
      t: "num",
      key: "hang",
      name: "花多不多",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      needs: { key: "bloom", is: ["mix", "wisteria", "rose"] },
    },
    roams(colour("wisteria", "紫藤花", "#a993d6"), ["#a993d6", "#a993d6", "#c9a6d8", "#8fa6dc", "#e6d4ec"]),
    roams(colour("rose", "蔷薇花", "#ee9fae"), ["#ee9fae", "#ee9fae", "#f6cdb4", "#e58a86", "#f7e3dc"]),
    colour("green", "藤叶", "#86b75c"),
    roams(colour("wood", "木头", "#cf9f78"), ["#cf9f78", "#cf9f78", "#efe0cb", "#a57a5f", "#b9a999"]),
    colour("stone", "石头", STONE),
  ],
  sown: wallFoot,
  pieces: () => [],
  aim: (site, v, world) => aimOf(site, world, trackIn(v)),
  lay(site, v, world) {
    const pick = str(v, "bloom"),
      bloom = pick === "mix" ? (site.seed % 3 === 1 ? "rose" : "wisteria") : (pick as Bower["bloom"]),
      wood = str(v, "wood"),
      stone = str(v, "stone"),
      half = num(v, "wide") / 2,
      tall = num(v, "tall"),
      thick = num(v, "thick"),
      bars = num(v, "bars"),
      arch = num(v, "arch"),
      pillar = str(v, "post") === "stone",
      w: Bower = {
        half,
        tall,
        thick,
        bars,
        arch,
        pillar,
        wood: woodInk(wood),
        stone: stoneInk(stone),
        green: herbInk(str(v, "green")),
        many: num(v, "vine"),
        bloom,
        petal: str(v, bloom === "rose" ? "rose" : "wisteria"),
        hang: num(v, "hang"),
        key: [
          half,
          tall,
          thick,
          bars,
          wood,
          stone,
          ...(arch ? [arch] : []),
          ...(pillar ? ["石柱"] : []),
        ].join(),
      },
      t = trackOf(site, world, trackIn(v)),
      { s, bays } = t,
      job = crew(t, world),
      { use, laid } = job;
    bays.forEach((b, i) => {
      const { put, spot, station, tuft } = job.on(b),
        last = !t.ring && i === bays.length - 1,
        luck = bayLuck(site.seed, i, 3),
        gate = (k: -1 | 1, no: number) => {
          const at = station(k),
            r = bayLuck(site.seed, no, 41),
            /* 头一道柱子总有藤爬上来，后面的隔一两道 */
            vined = no === 0 ? 1 : r() < 0.45 ? 1 + Math.floor(r() * 2) : 0;
          put(use(gatePiece(w, vined)), at, { as: `gate|${no}` });
          for (const side of [-1, 1]) {
            const q = vec(0, 0, side * half).applyMatrix4(at),
              p = spot(q.x, 0, q.z);
            laid.feet.push({
              x: p.x,
              z: p.z,
              rx: 0.1 * s,
              rz: 0.1 * s,
              bare: 0.08 * s,
              lush: LOWER,
              dark: 0.42,
            });
            laid.blocks.push({ t: "post", x: p.x, z: p.z, r: 0.07 * s, top: tall * s });
            if (r() < 0.7) {
              const e = vec((r() - 0.5) * 0.2, 0, side * (half + 0.12)).applyMatrix4(at);
              tuft(e.x, e.z);
            }
          }
        };
      put(use(latticePiece(w, b.bend, b.long)), undefined);
      if (w.many > 0.02)
        put(use(greenPiece(w, b.bend, b.long, Math.floor(luck() * 3))), new T.Matrix4(), {
          late: 160,
          bud: undefined,
        });
      gate(-1, i);
      if (last) gate(1, i + 1);
      if (!i && !t.ring)
        put(use(tipPiece(w)), station(-1).multiply(place([0, 0, 0], Math.PI)), { as: "head" });
      if (last) put(use(tipPiece(w)), station(1), { as: "tail" });
      const c = spot(0, 0, 0);
      laid.feet.push({
        x: c.x,
        z: c.z,
        rx: b.long * 0.66 * s,
        rz: (half - 0.06) * s,
        yaw: -b.way,
        clear: 0,
        trim: 0.55,
        dark: 0.2,
        over: true,
      });
    });
    return { ...laid, own: job.own, skirt: footed(laid.feet, job.posts) };
  },
};

export default seeded(pergola);
