import { dice, lump } from "../../engine/kit/clay";
import { plank } from "../../engine/kit/limb";
import { num, str, type Asset, type Piece, type Put } from "../../engine/things/types";
import {
  AGES,
  aged,
  bag,
  billets,
  bloomOf,
  choice,
  DECKS,
  dressEnds,
  dressKnobs,
  dressOf,
  greenery,
  longBoards,
  railing,
  woodsOn,
  type Rail,
} from "./bridgework";
import { beam, deckOf, landing, ramps, seat, timberKnobs, timberOf, underDeck } from "./span";

const BOARD = 0.115,
  WIDE = 0.5;
/** 铺桥面的木板，六种。横着的一块，长 WIDE，用的时候照桥宽拉长 */
export const boards = (
  id: string,
  thick: number,
  gap: number,
  wonky: number,
  colours: ReturnType<typeof timberOf>,
): Piece[] =>
  Array.from({ length: 6 }, (_, i) => ({
    key: `${id}-board|${i}|${JSON.stringify([thick, gap, wonky, colours])}`,
    make(detail) {
      const l = lump();
      plank(
        {
          size: [WIDE, thick, BOARD - gap],
          bevel: 0.006,
          wonky,
          colours,
          seed: i * 29 + 7,
          plain: detail === 2,
        },
        l.solid,
      );
      return l;
    },
  }));
/** 一块块铺过去。返回每一块摆在哪 */
export const layBoards = (d: ReturnType<typeof deckOf>, y: number, seed: number, loose: number): Put[] => {
  const r = dice(seed),
    /* 拱起来的桥面比两头的直线长一点 */
    n = Math.max(3, Math.round((d.long + (d.arch(0) ** 2 * 8) / (3 * d.long)) / BOARD)),
    k = d.long / n / BOARD;
  return Array.from({ length: n }, (_, i) => {
    const x = ((i + 0.5) / n - 0.5) * d.long;
    return {
      piece: (i * 5 + Math.floor(r() * 2)) % 6,
      m: seat(d, x, y + d.arch(x) + (r() - 0.5) * 0.006 * loose, (r() - 0.5) * 0.03 * loose, {
        pitch: d.pitch(x),
        turn: Math.PI / 2 + (r() - 0.5) * 0.05 * loose,
        s: [(d.wide / WIDE) * r.of(0.985, 1.02), 1, k / Math.max(0.6, Math.cos(d.pitch(x)))],
      }),
      tint: r.of(0.9, 1.08),
      wet: "span",
    };
  });
};

/** 木板小桥：平平的一排厚木板，四角立着圆木桩。也有拉绳子的、铺圆木的、桥头垒石墩的 */
export const plankBridge: Asset = {
  id: "plank-bridge",
  name: "木板小桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.3,
  plain: 2,
  styles: [
    {
      name: "绳栏",
      wild: 2,
      values: { railing: "rope", rail: 0.27, high: 0.15, ends: "stake", hang: "none" },
    },
    {
      name: "圆木桥",
      wild: 2,
      values: { deck: "logs", ends: "rock", high: 0.13, loose: 1, hang: "none" },
    },
    {
      name: "石墩桥",
      wild: 1,
      values: { ends: "stone", deck: "long", stub: 0.12, high: 0.14, hang: "lamp" },
    },
    {
      name: "老木桥",
      wild: 2,
      values: {
        age: "gappy",
        loose: 1.7,
        base: "#a39a8c",
        light: "#c3b9a8",
        shade: "#757179",
        railing: "branch",
        rail: 0.22,
      },
    },
    {
      name: "花桥",
      wild: 1,
      values: { railing: "cross", rail: 0.23, ends: "square", hang: "flower", age: "new" },
    },
  ],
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
      roam: [0.86, 1.2],
    },
    {
      t: "num",
      key: "high",
      name: "桥面多高",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.12,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.09, 0.17],
    },
    choice("deck", "桥面", DECKS, "boards", ["boards", "boards", "boards", "logs", "long"]),
    choice("age", "新旧", AGES, "new", ["new", "patched", "gappy"]),
    {
      t: "num",
      key: "thick",
      name: "木板多厚",
      min: 0.015,
      max: 0.07,
      step: 0.005,
      at: 0.035,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "gap",
      name: "板缝多宽",
      min: 0.002,
      max: 0.04,
      step: 0.002,
      at: 0.008,
      u: "厘米",
      k: 100,
      d: 1,
    },
    {
      t: "num",
      key: "loose",
      name: "铺得多随意",
      min: 0,
      max: 2,
      step: 0.1,
      at: 0.8,
      d: 1,
      roam: [0.4, 1.6],
    },
    ...dressKnobs({
      rail: "none",
      rails: ["none", "none", "rope", "bars", "cross"],
      ends: ["stake", "stake", "square", "stone"],
      hangs: ["none", "none", "lamp", "flower"],
    }),
    {
      t: "num",
      key: "rail",
      name: "扶手多高",
      min: 0.1,
      max: 0.5,
      step: 0.01,
      at: 0.24,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.2, 0.28],
      needs: { key: "railing", is: ["curve", "bars", "cross", "rope", "branch"] },
    },
    {
      t: "num",
      key: "stub",
      name: "木桩露出多高",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.075,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.05, 0.14],
      needs: { key: "railing", is: ["none"] },
    },
    {
      t: "num",
      key: "post",
      name: "木桩多粗",
      min: 0.02,
      max: 0.1,
      step: 0.005,
      at: 0.052,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.044, 0.062],
    },
    ...woodsOn(timberKnobs),
  ],
  staging: { as: ["bridge"], mood: ["village", "farm", "valley", "camp", "wild", "garden"], wide: 0.6 },
  pieces: () => [],
  lay(site, v, world) {
    const d = deckOf(site, world, { wide: site.r * 1.7 * num(v, "wide"), least: 0.5, usual: 1.15, rise: 0 }),
      high = num(v, "high"),
      post = num(v, "post"),
      deck = str(v, "deck"),
      thick = deck === "logs" ? BOARD * 0.96 : num(v, "thick"),
      c = timberOf(v),
      { rail, ends, hang } = dressOf(v),
      { own, use } = bag(),
      tilt = Math.tan(d.pitch(0)),
      floor = (x: number) => high + x * tilt,
      puts: Put[] = [],
      side: Rail = {
        kind: rail,
        half: d.long / 2 - post * 0.9,
        z: d.wide / 2 + post * 0.55,
        floor,
        tall: num(v, "rail"),
        bar: 0.042,
        posts: 0,
        post,
        wood: c,
      },
      top = Math.round((high + (rail === "none" ? num(v, "stub") : num(v, "rail") + 0.07)) * 100) / 100;
    if (deck !== "long") {
      const kinds =
        deck === "logs"
          ? billets(WIDE, thick, c)
          : boards("plank-bridge", thick, num(v, "gap"), 0.05 * num(v, "loose") + 0.02, c);
      puts.push(
        ...aged(
          layBoards(d, high - thick / 2, site.seed * 17 + 5, num(v, "loose") * (deck === "logs" ? 0.6 : 1)),
          str(v, "age"),
          site.seed,
        ).map((p) => ({ ...p, piece: use(kinds[p.piece]) })),
      );
    }
    const dress = dressEnds({
        d,
        seed: site.seed,
        ends,
        hang,
        rail,
        wood: c,
        post,
        top,
        x: side.half,
        z: side.z,
        floor: () => high,
        tall: side.tall,
        bloom: bloomOf(site.seed),
        use,
      }),
      [x, z] = d.spot(0, 0),
      dims = [d.long, d.wide, tilt].map((n) => Math.round(n * 1000) / 1000);
    puts.push(...dress.puts);
    /* 木板底下两根长梁，还有顺着铺的长板、两边的栏杆：长短跟着桥走，合成一件 */
    puts.push({
      piece: use({
        key: `plank-bridge-beams|${JSON.stringify([dims, thick, high, post, deck, rail, side.tall, hang, c, hang === "none" ? 0 : site.seed])}`,
        make(detail) {
          const l = lump(),
            low = high - thick - 0.03;
          for (const k of [-1, 1])
            beam(
              {
                path: [-1, 1].map((e): [number, number] => {
                  const q = e * d.long * 0.485;
                  return [q, low + q * tilt];
                }),
                z: k * d.wide * 0.36,
                wide: 0.05,
                tall: 0.06,
                bevel: 0.006,
                colours: c,
                seed: 5 + k,
                tone: 0.86,
              },
              l.solid,
            );
          if (deck === "long") longBoards(l.solid, d, floor, thick, c, site.seed, detail);
          railing(l.solid, side, detail);
          return greenery(
            { hang, rail: side, bloom: bloomOf(site.seed), wood: c, seed: site.seed },
            detail,
            l,
          );
        },
      }),
      m: seat(d, 0, 0, 0),
      wet: "span",
    });
    return {
      puts,
      feet: [...underDeck(d, 0.03), ...landing(d, 0.03), ...dress.feet],
      blocks: [
        ...dress.blocks,
        { t: "slab", x, z, rx: d.long / 2, rz: d.wide / 2, yaw: d.yaw, top: high },
        ...ramps(d, high),
      ],
      lamps: dress.lamps,
      own,
    };
  },
};

export default plankBridge;
