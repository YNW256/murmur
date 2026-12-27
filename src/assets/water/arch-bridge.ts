import { lump } from "../../engine/kit/clay";
import { num, str, type Asset, type Block } from "../../engine/things/types";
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
  LACQUER,
  longBoards,
  railing,
  woodsOn,
  type Rail,
} from "./bridgework";
import { boards, layBoards } from "./plank-bridge";
import { beam, deckOf, landing, seat, timberKnobs, timberOf, underDeck } from "./span";

/** 木拱桥：微微拱起，两边弧形的扶手架在粗木桩上。也有朱漆直栏的、斜撑挂花箱的、树枝搭的、桥头垒石墩的 */
export const archBridge: Asset = {
  id: "arch-bridge",
  name: "木拱桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.32,
  plain: 2,
  styles: [
    {
      name: "朱漆桥",
      wild: 3,
      values: { ...LACQUER, railing: "bars", ends: "square", rise: 0.2, rail: 0.22, hang: "none" },
    },
    {
      name: "花园桥",
      wild: 2,
      values: { railing: "cross", ends: "square", hang: "flower", rise: 0.12 },
    },
    {
      name: "石墩桥",
      wild: 2,
      values: { ends: "stone", hang: "lamp", rise: 0.11, posts: 2, rail: 0.2 },
    },
    {
      name: "树枝桥",
      wild: 2,
      values: {
        railing: "branch",
        deck: "logs",
        base: "#93735a",
        light: "#b69677",
        shade: "#634c49",
        hang: "vine",
        rise: 0.17,
      },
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
      roam: [0.88, 1.16],
    },
    {
      t: "num",
      key: "rise",
      name: "拱多高",
      min: 0,
      max: 0.35,
      step: 0.01,
      at: 0.15,
      u: "桥长的几成",
      k: 10,
      d: 1,
      roam: [0.08, 0.22],
    },
    ...dressKnobs({
      rail: "curve",
      rails: ["curve", "curve", "bars", "cross", "rope"],
      ends: ["stake", "stake", "square", "stone"],
      hangs: ["none", "none", "lamp", "vine"],
    }).map((k) =>
      k.key === "railing" && k.t === "sel" ? { ...k, options: k.options.filter(([o]) => o !== "none") } : k,
    ),
    {
      t: "num",
      key: "rail",
      name: "扶手多高",
      min: 0.1,
      max: 0.6,
      step: 0.01,
      at: 0.24,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.18, 0.3],
    },
    {
      t: "num",
      key: "bar",
      name: "扶手多粗",
      min: 0.02,
      max: 0.09,
      step: 0.005,
      at: 0.05,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.042, 0.058],
    },
    { t: "num", key: "posts", name: "中间几根立柱", min: 0, max: 5, step: 1, at: 1, d: 0, roam: [0.5, 3.4] },
    {
      t: "num",
      key: "post",
      name: "木桩多粗",
      min: 0.02,
      max: 0.1,
      step: 0.005,
      at: 0.056,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.048, 0.066],
    },
    choice("deck", "桥面", DECKS, "boards", ["boards", "boards", "boards", "logs", "long"]),
    choice("age", "新旧", AGES, "new", ["new", "new", "patched", "gappy"]),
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
      key: "loose",
      name: "铺得多随意",
      min: 0,
      max: 2,
      step: 0.1,
      at: 0.5,
      d: 1,
      roam: [0.3, 1.2],
    },
    ...woodsOn(timberKnobs),
  ],
  staging: { as: ["bridge"], mood: ["village", "garden", "valley", "east", "festival", "wild"], wide: 0.7 },
  pieces: () => [],
  lay(site, v, world) {
    const wide = site.r * 1.7 * num(v, "wide"),
      first = deckOf(site, world, { wide, least: 0.6, usual: 1.3, rise: 0 }),
      d = deckOf(site, world, { wide, least: 0.6, usual: 1.3, rise: first.long * num(v, "rise") }),
      deck = str(v, "deck"),
      logs = deck === "logs",
      thick = logs ? 0.075 : num(v, "thick"),
      post = num(v, "post"),
      tall = num(v, "rail"),
      c = timberOf(v),
      { rail, ends, hang } = dressOf(v),
      { own, use } = bag(),
      /* 两头的桥面贴着地 */
      foot = 0.045,
      z0 = d.wide / 2 + 0.012,
      tilt = Math.tan(d.pitch(0)),
      floor = (x: number) => foot + d.arch(x) + x * tilt,
      side: Rail = {
        kind: rail,
        half: d.long * 0.485,
        z: z0 + post * 0.3,
        floor,
        tall,
        bar: num(v, "bar"),
        posts: num(v, "posts"),
        post,
        wood: c,
      },
      blocks: Block[] = [],
      bloom = bloomOf(site.seed + 1);
    const puts =
        deck === "long"
          ? []
          : aged(
              layBoards(d, foot - thick / 2, site.seed * 19 + 3, num(v, "loose") * (logs ? 0.6 : 1)),
              str(v, "age"),
              site.seed,
            ).map((p) => ({
              ...p,
              piece: use(
                (logs
                  ? billets(0.5, thick, c)
                  : boards("arch-bridge", thick, 0.008, 0.05 * num(v, "loose") + 0.02, c))[p.piece],
              ),
            })),
      dress = dressEnds({
        d,
        seed: site.seed,
        ends,
        hang,
        rail,
        wood: c,
        post,
        top: tall + 0.14,
        x: d.long / 2 - post * 0.6,
        z: z0 + post * 0.35,
        floor: (x) => foot + d.arch(x),
        tall,
        bloom,
        use,
      });
    /* 桥面当成一级一级的平台，球能滚上去 */
    for (let i = 0; i < 7; i++) {
      const x = ((i + 0.5) / 7 - 0.5) * d.long,
        [px, pz] = d.spot(x, 0);
      blocks.push({
        t: "slab",
        x: px,
        z: pz,
        /* 一段段斜着的接成一道弧 */
        rx: d.long / 14,
        rz: d.wide / 2,
        yaw: d.yaw,
        top: foot + d.arch(x),
        lean: ((d.arch(x + d.long / 14) - d.arch(x - d.long / 14)) / d.long) * 7,
      });
    }
    const dims = [d.long, d.wide, d.arch(0), tilt].map((n) => Math.round(n * 1000) / 1000);
    puts.push(...dress.puts, {
      piece: use({
        key: `arch-bridge-sides|${JSON.stringify([dims, thick, post, tall, side.bar, side.posts, deck, rail, hang, c, hang === "none" ? 0 : site.seed])}`,
        make(detail) {
          const l = lump(),
            n = detail === 0 ? 20 : detail === 1 ? 12 : 5;
          for (const k of [-1, 1])
            /* 桥两边的弧形梁，把板头包住一点 */
            beam(
              {
                path: Array.from({ length: n + 1 }, (_, i): [number, number] => {
                  const x = (((i / n) * 2 - 1) * 0.985 * d.long) / 2;
                  return [x, floor(x) - Math.min(thick, 0.045) - 0.028];
                }),
                z: k * z0,
                wide: 0.045,
                tall: 0.085,
                bevel: 0.007,
                colours: c,
                seed: 11 + k,
                tone: 0.95,
              },
              l.solid,
            );
          if (deck === "long") longBoards(l.solid, d, floor, thick, c, site.seed, detail);
          railing(l.solid, side, detail);
          return greenery({ hang, rail: side, bloom, wood: c, seed: site.seed }, detail, l);
        },
      }),
      m: seat(d, 0, 0, 0),
      wet: "span",
    });
    return {
      puts,
      blocks: [...dress.blocks, ...blocks],
      feet: [...underDeck(d, 0.03), ...landing(d, 0.03), ...dress.feet],
      lamps: dress.lamps,
      own,
    };
  },
};

export default archBridge;
