import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import { chisel, STONE, stoneBlock, stoneLook } from "../../engine/kit/stone";
import { num, str, type Asset, type Block, type Detail, type Values } from "../../engine/things/types";
import { stoneInk } from "../houses/wall";
import { stand } from "../scenes/common";
import { candle } from "./candle";
import { glassLamp, GLOWS, lampKnobs, lampOf } from "./lanterns";
import { rings } from "./parts";
import { rooted } from "./rooted";
import { turn } from "./turn";

const SPAN = 0.3,
  LOOKS = 3;
/** 蜡的几套颜色：一套三种，一支支轮着来 */
const WAXES: [string, string, string][] = [
  ["#f7e8cb", "#f3dcb4", "#fbf1de"],
  ["#f7e8cb", "#f3dcb4", "#fbf1de"],
  ["#efb9ae", "#f7dcc9", "#e59d94"],
  ["#c9bfe0", "#ece3f0", "#b3a6d2"],
  ["#bcd2b0", "#edf0d8", "#9fbd9c"],
  ["#e9a27a", "#f6d9ae", "#d98466"],
];
const TALL = 0.055;
/** 每一支多粗、多高、站在哪：最高的在中间，往外越来越矮 */
const plan = (v: Values, i: number) => {
  const r = dice(i * 31 + 9),
    n = Math.round(num(v, "count")),
    fat = 0.026 * num(v, "thick"),
    high = num(v, "tall"),
    out: { x: number; z: number; r: number; h: number; wax: number }[] = [];
  for (let k = 0; k < n; k++) {
    const q = fat * r.of(0.8, 1.22),
      t = n > 1 ? k / (n - 1) : 0,
      h = high * (1 - 0.68 * t * num(v, "vary")) * r.of(0.88, 1.06),
      a = k * 2.4 + r() * 0.5;
    let far = k ? fat * 0.6 : 0;
    /* 往外推到不挤着为止 */
    while (
      k &&
      out.some((e) => Math.hypot(e.x - Math.sin(a) * far, e.z - Math.cos(a) * far) < (e.r + q) * 1.16)
    )
      far += 0.004;
    out.push({ x: Math.sin(a) * far, z: Math.cos(a) * far, r: q, h: Math.max(0.03, h), wax: (k + i) % 3 });
  }
  return out;
};
const wide = (all: ReturnType<typeof plan>) => Math.max(...all.map((e) => Math.hypot(e.x, e.z) + e.r));

/** 蜡烛群：高高低低一簇蜡烛，立在石片或者木片上，都点着 */
export const candles: Asset = {
  id: "candles",
  name: "蜡烛群",
  group: "lamp",
  place: "point",
  span: SPAN,
  rock: {},
  knobs: [
    { t: "num", key: "count", name: "几个", min: 1, max: 12, step: 1, at: 6, d: 0, roam: [3, 10] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.06,
      max: 0.5,
      step: 0.01,
      at: 0.23,
      u: "米",
      d: 2,
      roam: [0.16, 0.31],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1.2,
      u: "倍",
      d: 2,
      roam: [0.9, 1.6],
    },
    { t: "num", key: "vary", name: "高低不齐", min: 0, max: 1, step: 0.05, at: 0.75, d: 2, roam: [0.35, 1] },
    {
      t: "sel",
      key: "seat",
      name: "底下垫着",
      at: "stone",
      options: [
        ["stone", "石片"],
        ["wood", "木片"],
        ["dish", "陶盘"],
      ],
      roam: ["stone", "wood", "stone", "dish"],
    },
    {
      t: "sel",
      key: "cover",
      name: "当中",
      at: "none",
      options: [
        ["none", "都是蜡烛"],
        ["lamp", "一盏玻璃提灯"],
      ],
      roam: ["none", "lamp", "none", "none"],
    },
    ...(["one", "two", "three"] as const).map((key, i) => ({
      t: "col" as const,
      key,
      name: `第${"一二三"[i]}种蜡`,
      at: WAXES[0][i],
      roam: WAXES.map((c) => c[i]),
      tie: "wax",
    })),
    ...lampKnobs(0.45, 0.8, GLOWS),
  ],
  staging: { as: ["lamp", "near"], mood: ["garden", "festival", "ruin", "winter"], wide: 0.16, most: 3 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `candles|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make(detail: Detail) {
        const l = lump(),
          into = l.solid,
          r = dice(i * 17 + 3),
          all = plan(v, i),
          R = wide(all) + 0.032,
          seat = str(v, "seat");
        if (seat === "stone") {
          const size: [number, number, number] = [R * 1.16, TALL + 0.05, R * 1.08];
          into.add(
            chisel(
              stoneBlock({
                size,
                cuts: [15, 11, 7][detail],
                uneven: 0.3,
                seed: i * 23 + 4,
                flatTop: 0.42,
                sunk: 0.3,
              }),
              stoneLook(stoneInk(STONE.base), size[1], 0, i * 23 + 4),
            ),
            place([0, -0.05, 0]),
          );
        } else if (seat === "wood") {
          /* 一片锯下来的木头，年轮朝天 */
          const bark = ink("#8f6d55"),
            pale = ink("#c9a47c"),
            top = turn(
              {
                steps: [
                  { r: R * 1.08, y: -0.02 },
                  { r: R * 1.1, y: TALL * 0.4 },
                  { r: R * 1.06, y: TALL - 0.004 },
                  { r: R, y: TALL },
                ].map((q) => ({ ...q, edge: 0 })),
                sides: [16, 11, 8][detail],
                rib: 0,
                wobble: 0.03,
                face: (n, _p, luck) => blend(bark, pale, n.y > 0.5 ? 0.8 : luck * 0.3),
                edge: () => pale,
                stuff: "wood",
                round: 0.6,
                seed: i + 5,
                detail,
              },
              into,
            ).at(-1)!;
          rings(
            top.toReversed(),
            new T.Vector3(0, 1, 0),
            { pale: "#f0cfa2", line: "#d3a778", count: detail === 2 ? 0 : 3, seed: i + 2 },
            into,
          );
        } else {
          const clay = ink("#c78568"),
            up = ink("#e4ae8c"),
            deep = ink("#9b6252");
          turn(
            {
              steps: [
                [R * 0.7, -0.01],
                [R * 0.76, 0.012],
                [R * 1.12, TALL * 0.9],
                [R * 1.16, TALL * 1.25],
                [R * 1.08, TALL * 1.25],
                [R * 0.96, TALL * 0.96],
                [0.0005, TALL * 0.94],
              ].map(([q, y]) => ({ r: q, y, edge: 0 })),
              sides: [18, 12, 8][detail],
              rib: 0,
              wobble: 0.008,
              face: (n) => blend(blend(clay, up, Math.max(0, n.y) * 0.5), deep, Math.max(0, -n.y) * 0.5),
              edge: () => up,
              stuff: "plaster",
              round: 0.8,
              seed: i,
              detail: detail === 2 ? 2 : 1,
            },
            into,
          );
        }
        const y = seat === "stone" ? TALL - 0.012 : seat === "dish" ? TALL * 0.94 : TALL;
        for (const [k, e] of all.entries()) {
          if (!k && str(v, "cover") === "lamp") {
            const h = Math.max(0.13, e.h * 0.92);
            into.add(
              glassLamp(
                { ...v, metal: "#7f7672" },
                { w: Math.min(0.1, e.r * 3.4), h, seed: i + 2, detail, kind: "six" },
              ),
              place([e.x, y, e.z], 0.4 + i),
            );
            continue;
          }
          candle(into, place([e.x, y - 0.004, e.z], r() * 6), {
            ...{ r: e.r, h: e.h, glow: str(v, "glow"), seed: i * 11 + k, detail },
            wax: str(v, ["one", "two", "three"][e.wax]),
          });
        }
        return l;
      },
    })),
  lay(site, v) {
    const look = site.seed % LOOKS,
      all = plan(v, look),
      R = wide(all) + 0.032,
      top = Math.max(...all.map((e) => e.h)) + TALL,
      blocks: Block[] = [{ t: "post", x: 0, z: 0, r: R, top }];
    return stand(site, SPAN, {
      puts: [{ piece: look, m: place([0, 0, 0]), lie: true, tint: dice(site.seed * 7 + 1).of(0.98, 1.02) }],
      feet: [{ x: 0, z: 0, rx: R * 1.02, rz: R * 0.98, bare: 0.06, dark: 0.45 }],
      blocks,
      lamps: [{ ...lampOf(v, 0, top * 0.92, 0, 1), flame: true }],
    });
  },
};

export default rooted(candles, { tall: 0.8, bare: 0.09, low: 0.62 });
