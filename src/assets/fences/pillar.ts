import * as T from "three";
import { blend, dice, ink, lump, place, type Lump, type V3 } from "../../engine/kit/clay";
import { STONE, stoneLook, type Cut, type StoneInk } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Knob,
  type Values,
} from "../../engine/things/types";
import { bouquet } from "../props/greens";
import { stoneBall } from "../props/round";
import { turn, type Step } from "../props/turn";
import { block, pillow } from "./hew";
import { BARE } from "./edging";
import { FEW } from "./spot";
import { vine } from "./vine";
import { CLIMBS, vineKnobs, vineLook } from "./wall-kit";

/** 石料的几种颜色：暖灰、砂岩、青灰、浅白、深灰 */
export const STONES: [base: string, light: string][] = [
  ["#bfb3a6", "#d2c7b8"],
  ["#bfb3a6", "#d2c7b8"],
  ["#ccb693", "#e2d0ae"],
  ["#adb0b0", "#c8c8c4"],
  ["#d3cabb", "#e8dfcf"],
  ["#a39a94", "#bdb3aa"],
];
const inkOf = (v: Values): StoneInk => ({
  base: str(v, "base"),
  light: str(v, "light"),
  shade:
    str(v, "base") === "#bfb3a6"
      ? STONE.shade
      : "#" + blend(ink(str(v, "base")), ink("#6d6676"), 0.4).getHexString(),
  edge: STONE.edge,
});
/** 圆的、八角的、带凹槽的一截柱身 */
const drum = (
  l: Lump,
  steps: Step[],
  o: {
    kind: string;
    ink: StoneInk;
    seed: number;
    detail: Detail;
    m?: T.Matrix4;
    bend?(p: T.Vector3, step: number): void;
  },
) => {
  const look = stoneLook(o.ink, 1.2, 0, o.seed),
    fluted = o.kind === "flute" && o.detail < 2,
    sides = o.kind === "eight" ? 8 : fluted ? 20 : [14, 10, 7][o.detail],
    made = lump().solid;
  turn(
    {
      steps,
      sides,
      rib: 0,
      wobble: o.kind === "eight" ? 0.012 : 0.006,
      bend: (p, k, j) => {
        /* 凹槽：一瓣里、一瓣外 */
        if (fluted && j % 2) {
          p.x *= 0.9;
          p.z *= 0.9;
        }
        o.bend?.(p, k);
      },
      face: look.face,
      edge: look.edge!,
      open: () => 1,
      stuff: "stone",
      round: o.kind === "eight" ? 0.1 : fluted ? 0.25 : 0.75,
      seed: o.seed,
      detail: o.detail,
    },
    made,
  );
  l.solid.add(made, o.m);
};

/** 石柱：方座、柱身、柱帽，顶上一颗圆球。柱身、柱顶各有几种做法 */
export const pillar: Asset = {
  id: "pillar",
  name: "石柱",
  group: "fence",
  place: "point",
  span: 0.24,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "柱身多高",
      min: 0.12,
      max: 1.2,
      step: 0.01,
      at: 0.36,
      u: "米",
      d: 2,
      roam: [0.2, 0.74],
    },
    {
      t: "num",
      key: "wide",
      name: "柱身多粗",
      min: 0.1,
      max: 0.36,
      step: 0.01,
      at: 0.23,
      u: "米",
      d: 2,
      roam: [0.17, 0.27],
    },
    {
      t: "sel",
      key: "shaft",
      name: "柱身",
      at: "square",
      options: [
        ["square", "方的"],
        ["round", "圆的"],
        ["flute", "带凹槽"],
        ["eight", "八角"],
        ["stack", "几块摞起来"],
        ["broken", "断了的"],
      ],
      roam: ["stack", "round", "square", "eight", "square", "flute", "broken"],
    },
    {
      t: "sel",
      key: "crown",
      name: "柱顶",
      at: "ball",
      options: [
        ["ball", "圆球"],
        ["spire", "尖顶"],
        ["urn", "花钵"],
        ["none", "平的"],
      ],
      roam: ["ball", "spire", "spire", "none", "urn", "ball", "urn"],
    },
    {
      t: "num",
      key: "foot",
      name: "方座多高",
      min: 0.05,
      max: 0.4,
      step: 0.01,
      at: 0.22,
      u: "米",
      d: 2,
      roam: [0.1, 0.28],
    },
    {
      t: "num",
      key: "cap",
      name: "柱帽多厚",
      min: 0.03,
      max: 0.16,
      step: 0.005,
      at: 0.085,
      u: "米",
      d: 2,
      roam: [0.055, 0.11],
    },
    {
      t: "num",
      key: "ball",
      name: "圆球多大",
      min: 0,
      max: 0.2,
      step: 0.005,
      at: 0.115,
      u: "米",
      d: 2,
      roam: [0.09, 0.13],
    },
    { t: "num", key: "worn", name: "磕碰", min: 0, max: 2, step: 0.05, at: 1, d: 2, roam: [0.5, 1.6] },
    /* 柱头摆着花盆的，没有藤也有花 */
    ...vineKnobs(0, 0.4, { climbs: [-0.5, 1], blooms: [0, 0.8] }).map((k): Knob =>
      k.key === "petal" ? { ...k, needs: { ...CLIMBS, or: { key: "crown", is: ["urn"] } } } : k,
    ),
    { t: "col", key: "base", name: "石头", at: "#bfb3a6", roam: STONES.map((s) => s[0]), tie: "stone" },
    { t: "col", key: "light", name: "朝上的面", at: "#d2c7b8", roam: STONES.map((s) => s[1]), tie: "stone" },
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["pair", "near", "mid"], mood: ["garden", "ruin", "town", "village"], wide: 0.22, most: 2 },
  pieces: (v) =>
    Array.from({ length: FEW }, (_, i) => ({
      key: `pillar|${i}|${JSON.stringify(v)}`,
      make(detail: Detail) {
        const l = lump(),
          r = dice(i * 43 + 17),
          W = num(v, "wide") / 2,
          look = inkOf(v),
          shaft = str(v, "shaft"),
          worn = num(v, "worn"),
          bevel = detail === 2 ? 0 : 0.0045,
          /** 一层方石。slope 是上沿（正）或下沿（负）斜着收进去多少 */
          tier = (w: number, y0: number, y1: number, slope: number, seed: number, turn = 0) => {
            const half: V3 = [w, (y1 - y0) / 2, w * r.of(0.98, 1.02)],
              q = Math.sign(slope),
              planes: Cut[] = slope
                ? [
                    [1, 0],
                    [-1, 0],
                    [0, 1],
                    [0, -1],
                  ].map(([x, z]) => {
                    const n = new T.Vector3(x, q * 1.15, z).normalize();
                    return {
                      n,
                      d: n.dot(new T.Vector3(x * w, q * (half[1] - Math.abs(slope)), z * half[2])),
                    };
                  })
                : [];
            l.solid.add(
              block(
                {
                  half,
                  planes,
                  knocks: worn ? [7, 4, 0][detail] : 0,
                  depth: 0.0085 * worn,
                  weigh: (n, kind) => (kind === "corner" ? 1.1 : pillow(n, kind) * 0.55),
                  seed: i * 13 + seed,
                },
                look,
                { bevel, round: 0.2, foot: 0.3 },
              ),
              place([0, (y0 + y1) / 2, 0], (r() - 0.5) * 0.05 + turn),
            );
          },
          foot = num(v, "foot"),
          tall = num(v, "tall"),
          cap = num(v, "cap"),
          R = num(v, "ball"),
          y0 = foot - 0.01,
          y1 = foot + tall,
          spun = shaft === "round" || shaft === "flute" || shaft === "eight" || shaft === "broken",
          one = { kind: shaft === "broken" ? "flute" : shaft, ink: look, seed: i * 11 + 5, detail };
        tier(W * 1.3, -0.1, foot, Math.min(foot * 0.3, 0.05), 1);
        if (shaft === "stack") {
          /* 几块方石摞着，一块转一点、宽一点窄一点 */
          const n = Math.max(2, Math.round(tall / 0.135));
          for (let k = 0; k < n; k++)
            tier(
              W * r.of(0.86, 1.08),
              y0 + (tall * k) / n,
              y0 + (tall * (k + 1)) / n + 0.006,
              0,
              20 + k,
              (r() - 0.5) * 0.22,
            );
        } else if (!spun) tier(W, y0, y1, 0, 2);
        else {
          const top = shaft === "broken" ? foot + tall * r.of(0.55, 0.78) : y1,
            /* 断口：斜的一刀，高低差这么多 */
            slip = shaft === "broken" ? W * r.of(0.7, 1.1) : 0,
            way = r() * 6.28;
          /* 柱脚一圈鼓出来的石环 */
          drum(
            l,
            [
              { r: W * 1.02, y: y0 },
              { r: W * 1.2, y: y0 + W * 0.1 },
              { r: W * 1.2, y: y0 + W * 0.26 },
              { r: W * 0.98, y: y0 + W * 0.38 },
            ],
            { ...one, kind: shaft === "eight" ? "eight" : "round" },
          );
          drum(
            l,
            [
              { r: W * 0.98, y: y0 + W * 0.3 },
              { r: W * 0.95, y: y0 + (top - y0) * 0.5 },
              { r: W * 0.86, y: top },
              { r: 0.001, y: top + 0.002 },
            ],
            {
              ...one,
              bend: slip
                ? (p, k) => {
                    if (k === 2) p.y += ((p.x * Math.cos(way) + p.z * Math.sin(way)) / W) * slip * 0.5;
                  }
                : undefined,
            },
          );
          if (shaft !== "broken")
            drum(
              l,
              [
                { r: W * 0.86, y: y1 - W * 0.3 },
                { r: W * 0.98, y: y1 - W * 0.26 },
                { r: W * 1.22, y: y1 },
              ],
              { ...one, kind: shaft === "eight" ? "eight" : "round" },
            );
          else {
            /* 掉在脚边的那一截 */
            const a = way + 2.2,
              far = W * 2.5;
            drum(
              l,
              [
                { r: 0.001, y: -W * 0.62 },
                { r: W * 0.82, y: -W * 0.6 },
                { r: W * 0.82, y: W * 0.55 },
                { r: 0.001, y: W * 0.62 },
              ],
              {
                ...one,
                seed: i + 60,
                m: place([Math.cos(a) * far, W * 0.68, Math.sin(a) * far], a + 0.7, 1, Math.PI / 2, 0.25),
                bend: (p, k) => {
                  if (k === 2) p.y += p.x * 0.4;
                },
              },
            );
          }
        }
        const head = y1 + cap;
        if (shaft !== "broken") {
          tier(W * 1.36, y1 - 0.004, head, -cap * 0.42, 3);
          const crown = str(v, "crown");
          if (crown === "ball" && R > 0.02)
            stoneBall({ at: [0, head - 0.006, 0], r: R, colours: look, seed: i * 7 + 3, detail }, l.solid);
          if (crown === "spire") {
            /* 四面坡的小尖顶，底下先垫一层 */
            const tip = stoneLook(look, 1.2, 0, i + 31);
            turn(
              {
                steps: [
                  { r: W * 1.5, y: head - 0.004 },
                  { r: W * 1.5, y: head + 0.028 },
                  { r: W * 0.32, y: head + 0.03 + R * 1.5 },
                  { r: 0.001, y: head + 0.034 + R * 1.62 },
                ],
                sides: 4,
                rib: 0,
                spin: Math.PI / 4,
                wobble: 0.012,
                face: tip.face,
                edge: tip.edge!,
                stuff: "stone",
                round: 0.06,
                seed: i + 3,
                detail,
              },
              l.solid,
            );
          }
          if (crown === "urn") {
            /* 矮矮一只花钵，里头一捧花 */
            const k = Math.max(0.09, R * 1.15);
            drum(
              l,
              [
                { r: k * 0.42, y: head - 0.004 },
                { r: k * 0.4, y: head + k * 0.16 },
                { r: k * 0.34, y: head + k * 0.24 },
                { r: k * 0.9, y: head + k * 0.62 },
                { r: k * 1.02, y: head + k * 1.02 },
                { r: k * 1.16, y: head + k * 1.08 },
                { r: k * 1.14, y: head + k * 1.24 },
                { r: k * 0.9, y: head + k * 1.24 },
                { r: k * 0.86, y: head + k * 1.0 },
              ],
              { ...one, kind: "round", seed: i + 40 },
            );
            bouquet(
              {
                at: new T.Vector3(0, head + k * 1.42, 0),
                size: [k * 1.25, k * 0.9, k * 1.25],
                leaf: k * 1.05,
                count: detail === 2 ? 9 : 17,
                blooms: detail === 2 ? 3 : 6,
                bloom: str(v, "petal"),
                seed: i * 5 + 1,
                detail,
              },
              l,
            );
          }
        }
        /* 藤：绕着柱身往上盘 */
        const climb = num(v, "climb"),
          grown = vineLook(v, 0.086),
          high = shaft === "broken" ? foot + tall * 0.55 : head;
        for (let k = 0; k < Math.ceil(climb * 2.4); k++) {
          const n = 16,
            from = r() * 6.28,
            way = r() < 0.5 ? 1 : -1,
            up = high * Math.min(1, 0.35 + climb * r.of(0.5, 0.9));
          vine(
            l,
            {
              grips: Array.from({ length: n }, (_, e) => {
                const t = e / (n - 1),
                  a = from + way * t * (1.6 + climb * 2.4),
                  y = t * up,
                  w = y < foot ? W * 1.3 : y > y1 ? W * 1.36 : W,
                  /* 方柱子：到面上的距离跟着角度变 */
                  flat =
                    spun && y > foot && y < y1
                      ? 1.02
                      : 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
                  soft = Math.min(1.38, flat);
                return {
                  p: new T.Vector3(Math.cos(a) * w * soft, y, Math.sin(a) * w * soft),
                  n: new T.Vector3(Math.cos(a), 0.08, Math.sin(a)).normalize(),
                };
              }),
              seed: i * 30 + k,
              detail,
              dense: 1,
              shoots: 2.4,
              sprig: 0.09,
            },
            grown,
          );
        }
        return l;
      },
    })),
  lay(site, v) {
    const s = site.r / 0.24,
      r = dice(site.seed * 31 + 9),
      [x, z] = site.points[0],
      W = (num(v, "wide") / 2) * 1.3 * s,
      feet: Foot[] = [
        /* 方座：四角各补一小块 */
        { x, z, rx: W * 1.02, rz: W * 1.02, yaw: site.yaw, ...BARE, dark: 0.5 },
        ...[0, 1, 2, 3].map((k) => {
          const a = site.yaw + Math.PI / 4 + (k * Math.PI) / 2;
          return {
            x: x + Math.cos(a) * W * 0.95,
            z: z - Math.sin(a) * W * 0.95,
            rx: W * 0.42,
            rz: W * 0.42,
            ...BARE,
            dark: 0.4,
          };
        }),
      ];
    return {
      puts: [{ piece: site.seed % FEW, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.05) }],
      feet,
      skirt: { posts: feet.slice(1) },
      blocks: [{ t: "post", x, z, r: W * 1.1, top: (num(v, "foot") + num(v, "tall") + num(v, "cap")) * s }],
    };
  },
};

export default pillar;
