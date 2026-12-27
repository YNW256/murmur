import * as T from "three";
import { dice, ink, lump, type Lump } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { domeSprays, lightSprays, OUTLINES, rosette } from "../../engine/kit/leaves";
import {
  num,
  str,
  type Asset,
  type Block,
  type Foot,
  type Knob,
  type Piece,
  type Put,
} from "../../engine/things/types";
import { rings } from "../props/parts";
import { hew, hull, moved, rockLook, rockInkOf, rockInks } from "../stones/rock";
import { mossOver } from "../stones/traits";
import { bag } from "./bridgework";
import { cobble, cobbles } from "./shore";
import { deckOf, landing, seat } from "./span";

const STICKS = 7,
  LEAFY = 3;
/** 几种柴火：灰棕、深棕、发红。各是树皮、亮处、暗处、啃开的口子 */
const WOODS: [string, string, string, string][] = [
  ["#9d8069", "#c2a387", "#725c52", "#efd3a4"],
  ["#8b7565", "#b19a84", "#64544e", "#ead0a6"],
  ["#a77a60", "#cc9c7c", "#77544c", "#f1cd9c"],
  ["#a39a8f", "#c9bfb0", "#777079", "#e8d8bb"],
  /* 白桦 */ ["#cfc4b1", "#ebe2d0", "#9c9189", "#f0d7ae"],
];
/** 一根啃断的树枝：两头让河狸啃得尖尖的，露着白木头。长的方向是 x，长一米按原样做 */
const stick = (i: number, c: WoodInk, saw: string): Piece => ({
  key: `beaver-stick|${i}|${JSON.stringify([c, saw])}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 59 + 11),
      long = r.of(0.24, 0.42),
      fat = r.of(0.019, 0.032),
      far = detail === 2,
      bend = () => r.of(-0.035, 0.035),
      path = [-1, -0.4, 0.3, 1].map(
        (t) => new T.Vector3(t * long, bend() * (1 - t * t), bend() * (1 - t * t)),
      ),
      around = far ? 4 : 6,
      tip = 0.12;
    const from = l.solid.pos.length;
    limb(
      {
        path,
        /* 两头一下子收尖 */
        radius: (t) => fat * (1 - 0.16 * t) * (far ? 1 : Math.min(1, 0.24 + Math.min(t, 1 - t) / tip)),
        around,
        rows: far ? 1 : 8,
        colours: c,
        seed: i,
        cap: true,
      },
      l.solid,
    );
    /* 啃过的那一截换成白木头 */
    if (!far) {
      const pale = ink(saw);
      for (let k = from; k < l.solid.pos.length; k += 3)
        if (Math.abs(l.solid.pos[k]) > long * (1 - tip * 1.4))
          [l.solid.ink[k], l.solid.ink[k + 1], l.solid.ink[k + 2]] = [pale.r, pale.g, pale.b];
    }
    /* 有的还留着一截小杈 */
    if (i % 2 && !far) {
      const at = new T.Vector3(long * r.of(-0.3, 0.3), 0, 0);
      limb(
        {
          path: [
            at,
            at.clone().add(new T.Vector3(0.05, 0.045, 0.02)),
            at.clone().add(new T.Vector3(0.085, 0.1, 0.035)),
          ],
          radius: (t) => fat * 0.5 * (1 - 0.5 * t),
          around: 5,
          rows: 3,
          colours: { ...c, light: saw },
          cap: true,
        },
        l.solid,
      );
    }
    return l;
  },
});
/** 一根大的，两头锯口看得见年轮 */
const trunk = (i: number, c: WoodInk, saw: string): Piece => ({
  key: `beaver-trunk|${i}|${JSON.stringify([c, saw])}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 83 + 3),
      half = 0.36 * r.of(0.9, 1.1),
      R = 0.052 * r.of(0.9, 1.1),
      around = [10, 7, 5][detail],
      body = limb({
        path: [-1, 0, 1].map((t) => new T.Vector3(t * half, 0.014 * (1 - t * t), 0)),
        radius: (t) => R * (1.05 - 0.12 * t),
        around,
        rows: detail === 2 ? 2 : 5,
        colours: c,
        seed: i + 4,
      });
    l.solid.add(body);
    const n = body.pos.length / 3 / (around + 1);
    for (const e of [0, 1]) {
      const rim = Array.from({ length: around }, (_, k) =>
        new T.Vector3().fromArray(body.pos, ((e ? n - 1 : 0) * (around + 1) + k) * 3),
      );
      rings(
        e ? rim : rim.toReversed(),
        new T.Vector3(e ? 1 : -1, 0, 0),
        { pale: saw, line: c.base, count: detail === 2 ? 0 : 2, seed: i + e },
        l.solid,
      );
    }
    return l;
  },
});
/** 还带着叶子的一枝 */
const leafy = (i: number, c: WoodInk): Piece => ({
  key: `beaver-leafy|${i}|${JSON.stringify(c)}`,
  make(detail) {
    const l: Lump = lump(),
      end = new T.Vector3(0.26, 0.1, 0.02);
    limb(
      {
        path: [new T.Vector3(-0.12, 0, 0), new T.Vector3(0.1, 0.03, 0), end],
        radius: (t) => 0.015 * (1 - 0.6 * t),
        around: 5,
        rows: 4,
        colours: c,
        seed: i,
      },
      l.solid,
    );
    const list = domeSprays({
      at: new T.Vector3(0.21, 0.09, 0.01),
      radius: 0.075,
      squash: 0.62,
      count: [9, 7, 4][detail],
      from: -0.35,
      size: 0.075,
      seed: i * 7 + 3,
      loose: 0.8,
    });
    lightSprays(list, { strength: 0.6 });
    for (const s of list)
      rosette(l.leafy, s, {
        shape: {
          outline: OUTLINES.oval,
          length: 1,
          half: 0.36,
          rise: -0.16,
          curl: 0.12,
          sweep: 0,
          rows: detail ? 2 : 3,
        },
        leaves: detail === 2 ? 3 : 4,
        open: 0.75,
        ink: { deep: "#5b9658", main: "#8dbd5c", light: "#bfdb79" },
        puff: s.dir
          .clone()
          .add(new T.Vector3(0, 0.4, 0))
          .normalize(),
        sway: 0.4,
      });
    return l;
  },
});
/** 河狸坝：啃断的树枝横七竖八地堆成一道坎，糊着泥，压着石头，从这岸堆到那岸 */
export const beaverDam: Asset = {
  id: "beaver-dam",
  name: "河狸坝",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.26,
  knobs: [
    {
      t: "num",
      key: "high",
      name: "堆多高",
      min: 0.08,
      max: 0.4,
      step: 0.01,
      at: 0.18,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.13, 0.25],
    },
    {
      t: "num",
      key: "sticks",
      name: "树枝多不多",
      min: 0.3,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.35],
    },
    { t: "num", key: "messy", name: "堆得多乱", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: [0.3, 1] },
    { t: "num", key: "trunks", name: "几根大的", min: 0, max: 6, step: 1, at: 3, d: 0, roam: [1, 5] },
    { t: "num", key: "leafy", name: "几枝带叶子的", min: 0, max: 6, step: 1, at: 2, d: 0, roam: [0, 5] },
    {
      t: "num",
      key: "cover",
      name: "苔盖住多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.3,
      d: 2,
      roam: [-0.1, 0.7],
    },
    { t: "num", key: "stones", name: "压几块石头", min: 0, max: 8, step: 1, at: 4, d: 0, roam: [1, 7] },
    ...(
      [
        ["bark", "树枝"],
        ["barkLight", "树枝的亮处"],
        ["barkShade", "树枝的暗处"],
        ["saw", "啃开的口子"],
      ] as const
    ).map(([key, name], i): Knob => ({
      t: "col",
      key,
      name,
      at: WOODS[0][i],
      roam: WOODS.map((b) => b[i]),
      tie: "wood",
    })),
    ...rockInks(),
  ],
  rock: { mud: 0 },
  staging: { as: ["water"], mood: ["wild", "valley"], wide: 0.7 },
  pieces: () => [],
  lay(site, v, world) {
    const s = site.r / 0.26,
      wide = site.r * 1.15,
      d = deckOf(site, world, { wide, least: 0.5, usual: 1.3, rise: 0 }),
      { own, use } = bag(),
      c: WoodInk = { base: str(v, "bark"), light: str(v, "barkLight"), shade: str(v, "barkShade") },
      saw = str(v, "saw"),
      high = num(v, "high") * s,
      messy = num(v, "messy"),
      stone = rockInkOf(v),
      puts: Put[] = [],
      feet: Foot[] = [...landing(d, 0.05)],
      blocks: Block[] = [],
      half = d.long / 2,
      /* 坝顶不平：中间略低，两头接到岸上 */
      ridge = (x: number) => high * (0.86 + 0.14 * Math.abs(x / half) + 0.06 * Math.sin(x * 9 + site.seed)),
      dims = [d.long, wide, high, Math.tan(d.pitch(0))].map((q) => Math.round(q * 1000) / 1000),
      tilt = dims[3];
    /* 芯子：一道泥坎，枝子从它身上戳出来 */
    puts.push({
      piece: use({
        key: `beaver-mound|${site.seed}|${JSON.stringify([dims, stone, v.cover])}`,
        make(detail) {
          const l = lump(),
            n = Math.max(2, Math.round(d.long / 0.42)),
            mud = { base: "#a08468", light: "#bfa283", shade: "#77655a", edge: "#cdb394" };
          for (let k = 0; k < n; k++) {
            const x = ((k + 0.5) / n - 0.5) * d.long,
              b = moved(
                hull({
                  size: [(d.long / n) * 0.74, (ridge(x) + 0.2) * 0.96, wide * 0.36],
                  profile: (t) => Math.max(0, 1 - Math.max(0, t) ** 2) ** 0.6,
                  cuts: detail === 2 ? 9 : 14,
                  uneven: 0.3,
                  chips: 0,
                  seed: site.seed * 7 + k,
                }),
                new T.Matrix4().makeTranslation(x, x * tilt - 0.2, 0),
              );
            hew(
              b,
              {
                ...rockLook(mud, { height: high, seed: k, round: 0.5 }),
                stuff: "moss",
                hideBelow: undefined,
              },
              l.solid,
            );
            if (k % 2 === site.seed % 2)
              mossOver(
                l.solid,
                b,
                num(v, "cover") * 0.8,
                high * 1.2,
                site.seed + k,
                detail === 0 ? 1 : detail,
              );
          }
          return l;
        },
      }),
      m: seat(d, 0, 0, 0),
      wet: "span",
    });
    /* 树枝：底下几层横着顺坝走，上面的斜插着，越上越乱 */
    const many = Math.round((d.long / s) * 25 * num(v, "sticks")),
      kinds = Array.from({ length: STICKS }, (_, i) => stick(i, c, saw));
    for (let i = 0; i < many; i++) {
      const r = dice(site.seed * 97 + i * 13 + 1),
        x = (((i * 0.618034 + r() * 0.12) % 1) - 0.5) * d.long * 1.02,
        up = Math.sqrt(r()),
        side = i % 2 ? 1 : -1,
        top = ridge(x),
        y = top * (0.12 + 0.88 * up) + 0.012,
        z = side * wide * 0.42 * Math.sqrt(Math.max(0, 1 - up * up * 0.86)) + r.of(-0.02, 0.02),
        /* 一半顺着坝，一半斜搭着，头朝上支出去 */
        cross = r() < 0.36 + messy * 0.24,
        yaw = d.yaw + (cross ? side * r.of(0.5, 1.35) : r.of(-0.38, 0.38) * (0.5 + messy)),
        lean = cross ? r.of(0.12, 0.55) * (0.6 + messy * 0.6) : r.of(-0.14, 0.14) * (0.5 + messy),
        [px, pz] = d.spot(x, z);
      puts.push({
        piece: use(kinds[Math.floor(r() * STICKS)]),
        m: new T.Matrix4()
          .makeTranslation(px, y + d.over(x, z), pz)
          .multiply(new T.Matrix4().makeRotationY(yaw))
          .multiply(new T.Matrix4().makeRotationZ(lean * (r() < 0.5 ? 1 : -1)))
          .multiply(new T.Matrix4().makeRotationX(r() * 6.283))
          .multiply(new T.Matrix4().makeScale(s * r.of(0.85, 1.15), s, s)),
        tint: r.of(0.86, 1.12),
        wet: "span",
      });
    }
    for (let i = 0; i < num(v, "trunks"); i++) {
      const r = dice(site.seed * 43 + i * 7 + 2),
        x = ((i + r.of(0.25, 0.75)) / num(v, "trunks") - 0.5) * d.long * 0.86,
        z = (i % 2 ? 1 : -1) * wide * r.of(0.12, 0.36),
        y = ridge(x) * r.of(0.45, 0.92);
      puts.push({
        piece: use(trunk(i % 3, c, saw)),
        m: seat(d, x, y, z, { turn: r.of(-0.3, 0.3), pitch: r.of(-0.1, 0.1), s }),
        tint: r.of(0.95, 1.06),
        wet: "span",
      });
    }
    for (let i = 0; i < num(v, "leafy"); i++) {
      const r = dice(site.seed * 37 + i * 11 + 4),
        x = r.of(-0.44, 0.44) * d.long,
        z = (i % 2 ? 1 : -1) * wide * r.of(0.1, 0.3);
      puts.push({
        piece: use(leafy(i % LEAFY, c)),
        m: seat(d, x, ridge(x) * r.of(0.6, 0.85), z, {
          turn: r() * 6.283,
          pitch: r.of(0, 0.2),
          s: s * r.of(0.85, 1.15),
        }),
        wet: "span",
      });
    }
    const rocks = cobbles("beaver", stone);
    for (let i = 0; i < num(v, "stones"); i++) {
      const r = dice(site.seed * 61 + i * 5 + 6),
        x = r.of(-0.5, 0.5) * d.long,
        z = (i % 2 ? 1 : -1) * wide * r.of(0.44, 0.56),
        [px, pz] = d.spot(x, z),
        o = cobble(px, pz, r.of(0.055, 0.1) * s, site.seed * 29 + i, 0.1, false);
      puts.push({ ...o.put, piece: use(rocks[o.put.piece]), wet: "span", shy: false });
    }
    const n = Math.max(3, Math.ceil(d.long / (wide * 0.7)));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * d.long,
        [px, pz] = d.spot(x, 0);
      feet.push({
        x: px,
        z: pz,
        rx: (d.long / n) * 0.62,
        rz: wide * 0.5,
        yaw: d.yaw,
        bare: 0.03,
        dark: 0.55,
      });
      blocks.push({
        t: "slab",
        x: px,
        z: pz,
        rx: (d.long / n) * 0.55,
        rz: wide * 0.42,
        yaw: d.yaw,
        top: ridge(x),
      });
    }
    return { puts, feet, blocks, own };
  },
};

export default beaverDam;
