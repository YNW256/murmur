import * as T from "three";
import { blend, dice, ink, lump, place, type Lump } from "../../engine/kit/clay";
import { STONE } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Lamp,
  type Piece,
} from "../../engine/things/types";
import { log, rope } from "../fences/wood";
import { lantern } from "../houses/bits";
import { flutter } from "../scenes/cloth";
import {
  aged,
  AGES,
  bag,
  billets,
  bloomOf,
  choice,
  greenery,
  pier,
  sittingLamp,
  woodsOn,
} from "./bridgework";
import { boards, layBoards } from "./plank-bridge";
import { deckOf, landing, ramps, seat, stakeFoot, timberKnobs, timberOf, underDeck, type Deck } from "./span";

const at3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 桥头的门架：两根粗桩，上头横一根，绳子绑在桩上绕了几圈 */
const gate = (o: {
  wide: number;
  tall: number;
  post: number;
  bar: boolean;
  /** 横梁底下吊一盏灯 */ lamp: boolean;
  c: ReturnType<typeof timberOf>;
}): Piece => ({
  key: `rope-bridge-gate|${JSON.stringify(o)}`,
  make(detail) {
    const l = lump(),
      { wide, tall, post, c } = o,
      r = dice(7);
    for (const s of [-1, 1]) {
      l.solid.add(
        log({ r: post, h: tall, sunk: 0.34, taper: 0.1, seed: 5 + s, detail, colours: c }),
        place([0, 0, (s * wide) / 2], r() * 6, 1, 0.05 * s, 0),
      );
      if (detail < 2)
        /* 绕着桩子缠的几圈绳 */
        for (let k = 0; k < 3; k++) {
          const y = tall * 0.78 - k * 0.021,
            R = post * 1.1;
          rope(
            {
              path: (t) =>
                at3(
                  Math.cos(t * 6.283) * R,
                  y + 0.004 * Math.sin(t * 6.283 + k),
                  (s * wide) / 2 + Math.sin(t * 6.283) * R,
                ),
              fat: 0.0105,
              rows: detail ? 8 : 12,
              closed: true,
              detail: 2,
            },
            l.solid,
          );
        }
    }
    if (o.bar) {
      const one = log({ r: post * 0.62, h: wide + post * 3.4, sunk: 0, seed: 11, detail, colours: c }),
        lie = new T.Matrix4()
          .makeTranslation(0, tall * 0.9, -(wide / 2 + post * 1.7))
          .multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
      l.solid.add(one, lie);
      if (o.lamp) {
        const drop = tall * 0.9 - 0.15;
        lantern(l.solid, [0, drop, 0], { wood: c, seed: 5, detail, s: 1.05 });
        if (detail < 2)
          rope(
            {
              path: (t) => at3(0.0005 * t, drop + 0.09 + (0.06 - post * 0.5) * t, 0),
              fat: 0.006,
              rows: 1,
              detail: 2,
            },
            l.solid,
          );
      }
    }
    return l;
  },
});
/** 两边的绳子：底下一条兜着桥板，上面一条当扶手，中间一根根短绳吊着 */
const ropes = (
  l: ReturnType<typeof lump>,
  o: {
    d: Deck;
    floor(x: number): number;
    hand(x: number): number;
    hang: number;
    weave: string;
    detail: Detail;
  },
) => {
  const { d, detail } = o,
    half = d.long / 2,
    z0 = d.wide / 2,
    n = [14, 9, 5][detail],
    thin: Detail = detail ? 2 : 1;
  for (const s of [-1, 1]) {
    const z = s * (z0 + 0.012),
      zh = s * (z0 + 0.03);
    for (const [y, fat, q] of [
      [o.floor, 0.0145, z],
      [o.hand, 0.015, zh],
    ] as const)
      rope(
        {
          path: (t) => at3((t * 2 - 1) * half, y((t * 2 - 1) * half) - (y === o.floor ? 0.012 : 0), q),
          fat,
          rows: n,
          detail: thin,
        },
        l.solid,
      );
    if (detail === 2 || o.weave === "none") continue;
    const m = Math.max(2, Math.round(d.long / o.hang));
    if (o.weave === "net") {
      /* 网：短绳一左一右斜着拴，连成一排叉 */
      for (let i = 0; i < m; i++)
        for (const [a, b] of [
          [i, i + 1],
          [i + 1, i],
        ]) {
          const [x0, x1] = [a, b].map((k) => (k / m - 0.5) * d.long);
          rope(
            {
              path: (t) =>
                at3(x0 + (x1 - x0) * t, o.floor(x0) + (o.hand(x1) - o.floor(x0)) * t, z + (zh - z) * t),
              fat: 0.0075,
              rows: 2,
              detail: 2,
            },
            l.solid,
          );
        }
      continue;
    }
    for (let i = 1; i < m; i++) {
      const x = (i / m - 0.5) * d.long;
      rope(
        {
          path: (t) => at3(x, o.floor(x) + (o.hand(x) - o.floor(x)) * t, z + (zh - z) * t),
          fat: 0.0075,
          rows: 2,
          detail: 2,
        },
        l.solid,
      );
    }
  }
};
/** 顺着扶手绳挂的一串三角小旗 */
const FLAGS = ["#e0846f", "#efc068", "#8fb98a", "#83afc4", "#f3e6cf"];
const flags = (l: Lump, o: { d: Deck; hand(x: number): number; seed: number; detail: Detail }) => {
  const m = Math.max(4, Math.round(o.d.long / 0.135)),
    r = dice(o.seed * 7 + 3);
  for (const s of [-1, 1])
    for (let i = 0; i < m; i++) {
      const x = ((i + 0.5) / m - 0.5) * o.d.long,
        w = 0.042,
        tall = 0.092 * r.of(0.9, 1.1),
        z = s * (o.d.wide / 2 + 0.034),
        c = ink(FLAGS[(i + (s > 0 ? 2 : 0) + o.seed) % FLAGS.length]);
      flutter(
        l.leafy,
        (u, q) =>
          at3(
            x + (u - 0.5) * 2 * w * (1 - q),
            o.hand(x + (u - 0.5) * 2 * w) * (1 - q) + (o.hand(x) - tall) * q - 0.004,
            z + s * 0.012 * q,
          ),
        {
          nu: 2,
          nv: o.detail === 2 ? 1 : 2,
          colour: (_, q) => blend(c, ink("#fff3de"), 0.18 * (1 - q)),
          sway: 1.6,
          luck: r(),
          face: new T.Vector3(0, 0, s),
        },
      );
    }
};
/** 绳索吊桥：木板用绳子兜着，中间往下坠，两头是粗木桩搭的门架 */
export const ropeBridge: Asset = {
  id: "rope-bridge",
  name: "绳索吊桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.3,
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.7,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.2],
    },
    {
      t: "num",
      key: "sag",
      name: "坠下去多少",
      min: 0,
      max: 0.2,
      step: 0.01,
      at: 0.09,
      u: "桥长的几成",
      k: 10,
      d: 1,
      roam: [0.05, 0.13],
    },
    {
      t: "num",
      key: "high",
      name: "桥头多高",
      min: 0.08,
      max: 0.5,
      step: 0.01,
      at: 0.22,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.17, 0.3],
    },
    {
      t: "num",
      key: "rail",
      name: "扶手多高",
      min: 0.12,
      max: 0.5,
      step: 0.01,
      at: 0.27,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.22, 0.33],
    },
    {
      t: "num",
      key: "hang",
      name: "吊绳隔多远",
      min: 0.1,
      max: 0.5,
      step: 0.01,
      at: 0.2,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.15, 0.3],
    },
    choice(
      "gate",
      "桥头",
      [
        ["bar", "门架"],
        ["posts", "两根木桩"],
        ["stone", "石墩"],
      ],
      "bar",
      ["bar", "bar", "bar", "posts", "posts", "bar", "stone", "stone", "stone", "bar"],
    ),
    choice(
      "weave",
      "两边的绳",
      [
        ["drops", "一根根吊着"],
        ["net", "交叉成网"],
        ["none", "只有扶手"],
      ],
      "drops",
      ["drops", "drops", "net", "net", "none"],
    ),
    choice(
      "deck",
      "桥面",
      [
        ["boards", "横板"],
        ["logs", "圆木"],
      ],
      "boards",
      ["boards", "boards", "logs"],
    ),
    choice("age", "新旧", AGES, "patched", ["new", "patched", "gappy", "gappy"]),
    {
      t: "num",
      key: "loose",
      name: "铺得多随意",
      min: 0,
      max: 2,
      step: 0.1,
      at: 1.2,
      d: 1,
      roam: [0.7, 1.9],
    },
    choice(
      "drape",
      "挂什么",
      [
        ["none", "没有"],
        ["flags", "一串小旗"],
        ["vine", "花藤"],
        ["lamp", "灯笼"],
      ],
      "none",
      ["none", "flags", "vine", "lamp", "flags"],
    ),
    {
      t: "num",
      key: "post",
      name: "木桩多粗",
      min: 0.03,
      max: 0.1,
      step: 0.005,
      at: 0.052,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.044, 0.064],
    },
    ...woodsOn(timberKnobs),
  ],
  staging: { as: ["bridge"], mood: ["valley", "wild", "camp", "ruin"], wide: 0.8 },
  pieces: () => [],
  lay(site, v, world) {
    const d = deckOf(site, world, { wide: site.r * 1.5 * num(v, "wide"), least: 0.9, usual: 1.6, rise: 0 }),
      { own, use } = bag(),
      c = timberOf(v),
      half = d.long / 2,
      tilt = Math.tan(d.pitch(0)),
      high = num(v, "high"),
      /* 坠到最低也不碰水 */
      sag = Math.min(d.long * num(v, "sag"), high - 0.045),
      dip = (x: number, k: number) => -k * (1 - Math.min(1, Math.abs(x / half)) ** 2),
      floor = (x: number) => high + dip(x, sag) + x * tilt,
      hand = (x: number) => high + num(v, "rail") + dip(x, sag * 1.25 + 0.02) + x * tilt,
      logs = str(v, "deck") === "logs",
      thick = logs ? 0.066 : 0.028,
      post = num(v, "post"),
      hung: Deck = {
        ...d,
        arch: (x) => dip(x, sag),
        pitch: (x) => Math.atan(tilt + (Math.abs(x) < half ? (2 * sag * x) / (half * half) : 0)),
      },
      kinds = logs
        ? billets(0.5, thick, c)
        : boards("rope-bridge", thick, 0.012, 0.05 * num(v, "loose") + 0.03, c),
      top = Math.round((high + num(v, "rail") + 0.16) * 100) / 100,
      /* 有垫脚板的，球从板上滚上去 */ blocks: Block[] = high > 0.12 ? ramps(d, high, 0.34) : [],
      lamps: Lamp[] = [],
      stony = str(v, "gate") === "stone",
      lit = str(v, "drape") === "lamp",
      puts = aged(
        layBoards(hung, high - thick / 2, site.seed * 23 + 3, num(v, "loose") * (logs ? 0.6 : 1)),
        str(v, "age"),
        site.seed,
      ),
      /* 门架、桥头的踏板不动；桥面和绳子是挂着的一整块，另算，见下面 */
      deck = puts.splice(0),
      feet = [...underDeck(d, 0.03), ...landing(d, 0.05)];
    for (const e of [-1, 1]) {
      if (stony)
        for (const s of [-1, 1]) {
          /* 石墩：两根矮墩子，绳子绕在墩子顶下面 */
          const x = e * (half + 0.05),
            z = s * (d.wide / 2 + 0.075);
          puts.push({
            piece: use(pier((e + s * 2 + site.seed * 3 + 9) % 4, top - 0.04, 0.092, STONE)),
            m: seat(d, x, 0, z),
            wet: "span",
          });
          if (lit) {
            const y = top - 0.045;
            puts.push({ piece: use(sittingLamp(c)), m: seat(d, x, y, z), wet: "span" });
            const [lx, lz] = d.spot(x, z);
            lamps.push({
              x: lx,
              y: y + 0.08 + d.over(x, z),
              z: lz,
              r: 0.8,
              colour: "#ffc873",
              power: 0.9,
              body: 0.08,
            });
          }
        }
      else
        puts.push({
          piece: use(
            gate({
              wide: Math.round((d.wide + post * 2.6) * 1000) / 1000,
              tall: top,
              post,
              bar: lit || str(v, "gate") === "bar",
              lamp: lit,
              c,
            }),
          ),
          m: seat(d, e * (half + post * 0.4), 0, 0),
          wet: "span",
        });
      if (lit && !stony) {
        const [x, z] = d.spot(e * (half + post * 0.4), 0);
        lamps.push({
          x,
          y: top * 0.9 - 0.15 + d.over(e * half, 0),
          z,
          r: 0.95,
          colour: "#ffc873",
          power: 1.1,
          body: 0.08,
        });
      }
      for (const s of [-1, 1]) {
        const [x, z] = d.spot(e * (half + post * 0.4), s * (d.wide / 2 + post * 1.3));
        feet.push(stakeFoot(x, z, post));
        blocks.push({ t: "post", x, z, r: post, top });
      }
      /* 桥头垫一块踏脚的厚板，地面到桥面有一级 */
      if (high > 0.12) {
        const step: Piece = {
          key: `rope-bridge-step|${JSON.stringify([Math.round(d.wide * 100), c])}`,
          make(detail) {
            const l = lump();
            for (let k = 0; k < 2; k++)
              l.solid.add(
                boards("step", 0.05, 0.01, 0.06, c)[k + 1].make(detail).solid,
                place([(k - 0.5) * 0.115, 0.03, 0], Math.PI / 2, [d.wide / 0.5, 1, 1]),
              );
            return l;
          },
        };
        const [x, z] = d.spot(e * (half + 0.17), 0);
        puts.push({ piece: use(step), m: seat(d, e * (half + 0.17), 0.012, 0), wet: "span" });
        feet.push({ x, z, rx: 0.13, rz: d.wide * 0.5, yaw: d.yaw, bare: 0.05, dark: 0.4 });
      }
    }
    const dims = [d.long, d.wide, tilt, sag, high, num(v, "rail"), num(v, "hang")].map(
        (q) => Math.round(q * 1000) / 1000,
      ),
      weave = str(v, "weave"),
      drape = str(v, "drape"),
      /* 绳结多高：整块绕着这条线晃，所以两头几乎不动 */
      tie = high + num(v, "rail"),
      hook = seat(d, 0, tie, 0),
      home = hook.clone().invert(),
      /* 桥两头的地高低不一样，木板跟着地走，网格得重做 */
      over = [-half, 0, half].map((x) => Math.round(d.over(x, 0) * 100)).join();
    puts.push({
      piece: use({
        key: `rope-bridge-ropes|${JSON.stringify([dims, weave, drape, site.seed, logs, thick, num(v, "loose"), str(v, "age"), c])}|${over}`,
        make(detail) {
          const l = lump(),
            hung = lump(),
            drop = new T.Matrix4().makeTranslation(0, -tie, 0);
          ropes(l, { d, floor, hand, hang: num(v, "hang"), weave: str(v, "weave"), detail });
          if (drape === "flags") flags(l, { d, hand, seed: site.seed, detail });
          greenery(
            {
              hang: drape,
              rail: {
                kind: "rope",
                half,
                z: d.wide / 2 + 0.03,
                floor: (x) => hand(x) - 0.2,
                tall: 0.2,
                bar: 0.04,
                posts: 0,
                post,
                wood: c,
              },
              bloom: bloomOf(site.seed),
              wood: c,
              seed: site.seed,
            },
            detail,
            l,
          );
          hung.solid.add(l.solid, drop);
          hung.leafy.add(l.leafy, drop);
          for (const { piece, m, tint = 1 } of deck) {
            const { solid } = kinds[piece].make(detail),
              by = [tint].flat();
            for (let i = 0; i < solid.ink.length; i++) solid.ink[i] *= by[i % by.length];
            hung.solid.add(solid, m.clone().premultiply(home));
          }
          return hung;
        },
      }),
      m: hook,
      wet: "span",
      /* 吊在两头的绳结上，左右轻轻晃 */
      joint: "swing",
      heavy: 3,
    });
    for (let i = 0; i < 7; i++) {
      const x = ((i + 0.5) / 7 - 0.5) * d.long,
        [px, pz] = d.spot(x, 0);
      blocks.push({
        t: "slab",
        x: px,
        z: pz,
        rx: d.long / 14,
        rz: d.wide / 2,
        yaw: d.yaw,
        top: high + dip(x, sag),
        lean: ((dip(x + d.long / 14, sag) - dip(x - d.long / 14, sag)) / d.long) * 7,
      });
    }
    return { puts, blocks, feet, lamps, own };
  },
};

export default ropeBridge;
