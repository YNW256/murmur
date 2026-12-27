import * as T from "three";
import { dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { plank, type WoodInk } from "../../engine/kit/limb";
import { num, on, str, type Asset, type Knob, type Piece } from "../../engine/things/types";
import { hangPiece } from "../houses/arcade";
import { planter } from "../houses/bits";
import { coatOf, colour, count, metres, rad, steep, TILE } from "../houses/common";
import { coverKnobs, coverOf, type CoverSpec } from "../houses/cover";
import { flat, slab, timber, vec, type XY } from "../houses/slab";
import { crew, type Bay, type Track } from "../houses/sweep";
import { fitTile, profile, roofBay, roofEnd, roofPieces, tiler, type RunRoof } from "../houses/sweep-roof";
import { boards, woodInk } from "../houses/wall";
import { bloomOf, choice } from "./bridgework";
import { deckOf, landing, stakeFoot, underDeck } from "./span";

type Hall = {
  roof: RunRoof;
  half: number;
  tall: number;
  rail: number;
  /** 栏杆：直栏、斜撑，还是一排木板 */ side: string;
  wood: WoodInk;
  deep: number;
};
const keyOf = (h: Hall) => [h.half, h.tall, h.rail, h.side, h.wood.base, h.deep].join(),
  COVER: CoverSpec = { at: "tile", size: 0.22, thick: 0.09, dye: { roof: TILE } };
/** 桥面高出两头多少、木板多厚 */
const FOOT = 0.05,
  BOARD = 0.034;
/** 半间桥身：横铺的桥板，底下两根长梁，两边的栏杆 */
const bodyPiece = (h: Hall, long: number, kind: number): Piece => ({
  key: `hall-body|${kind}|${long.toFixed(3)}|${keyOf(h)}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      r = dice(kind * 31 + 7),
      wood = { colours: h.wood, bevel: far ? 0 : undefined },
      n = far ? 1 : Math.max(2, Math.round(long / 0.115)),
      along = (y: number, z: number) => [vec(-long / 2 - 0.004, y, z), vec(long / 2 + 0.004, y, z)];
    for (let i = 0; i < n; i++)
      into.add(
        plank({
          size: [h.half * 2 + r.of(0.02, 0.05), BOARD, long / n - (far ? 0 : 0.008)],
          bevel: 0.006,
          wonky: 0.03,
          colours: h.wood,
          seed: kind * 9 + i,
        }),
        place(
          [((i + 0.5) / n - 0.5) * long, FOOT - BOARD / 2 + r.of(-0.002, 0.002), 0],
          Math.PI / 2 + r.of(-0.01, 0.01),
        ),
      );
    for (const s of [-1, 1]) {
      const z = s * h.half;
      timber(into, along(FOOT - BOARD - 0.04, s * (h.half - 0.03)), {
        ...wood,
        wide: 0.06,
        tall: 0.09,
        seed: 3 + s,
      });
      timber(into, along(h.tall - 0.035, z), { ...wood, wide: 0.075, tall: 0.075, seed: 5 + s });
      if (h.rail < 0.05) continue;
      timber(into, along(FOOT + h.rail, z), { ...wood, wide: 0.05, tall: 0.045, seed: 7 + s });
      if (far) continue;
      timber(into, along(FOOT + 0.055, z), { ...wood, wide: 0.036, tall: 0.036, seed: 9 + s });
      if (h.side === "cross") {
        /* 一间一个叉，正中再立一根 */
        for (const [i, [a, b]] of [
          [0.07, h.rail - 0.02],
          [h.rail - 0.02, 0.07],
        ].entries())
          timber(into, [vec(-long / 2 + 0.03, FOOT + a, z), vec(long / 2 - 0.03, FOOT + b, z)], {
            ...wood,
            wide: 0.024 + i * 0.006,
            tall: 0.032,
            seed: 13 + i,
          });
        continue;
      }
      if (h.side === "boards") {
        /* 竖着钉的一排木板，长短差一点 */
        const m = Math.max(2, Math.round(long / 0.095));
        for (let i = 0; i < m; i++)
          into.add(
            plank({
              size: [h.rail - 0.012 + r.of(-0.01, 0.006), 0.02, long / m - 0.006],
              bevel: 0.005,
              wonky: 0.04,
              colours: h.wood,
              seed: kind * 7 + i * 3 + s + 40,
              plain: detail > 0,
            }),
            new T.Matrix4()
              .makeTranslation(((i + 0.5) / m - 0.5) * long, FOOT + h.rail * 0.5 + 0.005, z)
              .multiply(new T.Matrix4().makeRotationY(Math.PI / 2))
              .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
          );
        continue;
      }
      const m = Math.max(2, Math.round(long / 0.115));
      for (let i = 0; i < m; i++) {
        const x = ((i + 0.5) / m - 0.5) * long;
        timber(into, [vec(x, FOOT + 0.055, z), vec(x, FOOT + h.rail, z)], {
          ...wood,
          wide: 0.034,
          tall: 0.028,
          up: vec(0, 0, 1),
          seed: 11 + i,
        });
      }
    }
    return l;
  },
});
/** 一道门架：两根柱子一直插进水里，顶上横梁、斜撑、椽子 */
const framePiece = (h: Hall): Piece => ({
  key: `hall-frame|${keyOf(h)}|${h.roof.pitch.toFixed(3)}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      { half: w, tall: H } = h,
      p = profile(h.roof),
      wood = { colours: h.wood, bevel: far ? 0 : undefined },
      wet = (q: T.Vector3) => 0.55 + 0.45 * smooth(-0.2, 0.05, q.y);
    for (const s of [-1, 1]) {
      timber(into, [vec(0, -h.deep, s * w), vec(0, FOOT, s * w), vec(0, H - 0.02, s * w)], {
        ...wood,
        wide: 0.088,
        tall: 0.088,
        seed: 5 + s,
        open: wet,
      });
      if (far) continue;
      timber(
        into,
        [0, 0.5, 1].map((t) => {
          const a = (t * Math.PI) / 2;
          return vec(0, H - 0.25 + 0.18 * Math.sin(a), s * (w - 0.03 - 0.19 * (1 - Math.cos(a))));
        }),
        { ...wood, wide: 0.042, tall: 0.048, seed: 9 + s },
      );
      timber(
        into,
        [0, 0.4, 0.75, 1].map((t) => vec(0, p.under(w * t) - 0.03, s * w * t)),
        { ...wood, wide: 0.045, tall: 0.048, seed: 17 + s },
      );
    }
    timber(into, [vec(0, H - 0.045, -w - 0.06), vec(0, H - 0.045, w + 0.06)], {
      ...wood,
      wide: 0.065,
      tall: 0.08,
      seed: 13,
    });
    return l;
  },
});
/** 桥头：伸出去的屋顶，三角里钉着木板，底边剪成一道拱。朝 +z */
const facePiece = (h: Hall): Piece => ({
  key: `hall-face|${keyOf(h)}|${h.roof.colour}|${h.roof.size}|${h.roof.pitch.toFixed(3)}`,
  make(detail) {
    const l = lump(),
      into = l.solid,
      far = detail === 2,
      { half: w, tall: H } = h,
      p = profile(h.roof);
    roofEnd(l, h.roof, detail);
    const low = (x: number) => H - 0.02 - 0.13 * (Math.abs(x) / w) ** 2.4,
      top = (x: number) => p.under(Math.abs(x)) + 0.004;
    for (const [z, yaw] of [
      [0.012, 0],
      [-0.012, Math.PI],
    ] as const) {
      const wrap = flat([0, 0, z], yaw);
      if (far) {
        const rim: XY[] = [
          [-w, low(w)],
          [0, low(0)],
          [w, low(w)],
          [w, top(w)],
          [0, top(0)],
          [-w, top(w)],
        ];
        slab(into, wrap, { stuff: "wood", face: ink(h.wood.base), rim, thick: 0.006, bevel: 0, thin: true });
        continue;
      }
      /* 每块板自己的下沿跟着拱走 */
      const n = Math.max(5, Math.round((w * 2) / 0.1));
      for (let i = 0; i < n; i++) {
        const a = -w + (w * 2 * i) / n,
          b = -w + (w * 2 * (i + 1)) / n;
        boards(into, wrap, {
          x0: a,
          x1: b,
          y0: Math.max(low(a), low(b)) - 0.004,
          top,
          wide: 1,
          colours: h.wood,
          seed: i + 3,
          detail,
        });
      }
    }
    timber(into, [vec(-w - 0.03, H - 0.015, 0.03), vec(w + 0.03, H - 0.015, 0.03)], {
      colours: h.wood,
      wide: 0.05,
      tall: 0.07,
      bevel: far ? 0 : undefined,
      seed: 23,
    });
    return l;
  },
});

/** 挂在栏杆外面的一只花箱，做成半间那么长 */
const boxPiece = (h: Hall, long: number, bloom: string, i: number): Piece => ({
  key: `hall-box|${i}|${long.toFixed(3)}|${bloom}|${keyOf(h)}`,
  make(detail) {
    const l = lump();
    planter(l, {
      at: [0, FOOT + h.rail * 0.8, h.half + 0.028],
      yaw: 0,
      wide: Math.min(0.36, long * 0.9),
      wood: h.wood,
      bloom,
      seed: i * 5 + 3,
      legs: false,
      detail,
    });
    return l;
  },
});
/** 廊桥：木桥上盖着一条瓦顶，走在里面不淋雨。从笔迹的头架到尾，中间微微拱起 */
export const coveredBridge: Asset = {
  id: "covered-bridge",
  name: "廊桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.38,
  looks: 7,
  knobs: [
    { ...metres("tall", "柱子多高", 0.6, 1.2, 0.8, 0.02), zone: "trim", roam: [0.7, 0.94] } as Knob,
    {
      t: "num",
      key: "rise",
      zone: "whole",
      name: "拱多高",
      min: 0,
      max: 0.2,
      step: 0.01,
      at: 0.07,
      u: "%",
      k: 100,
      d: 0,
      roam: [0.01, 0.14],
    },
    choice(
      "side",
      "栏杆",
      [
        ["bars", "直栏"],
        ["cross", "斜撑"],
        ["boards", "木板"],
      ],
      "bars",
      ["bars", "bars", "cross", "cross", "boards"],
    ),
    { ...metres("rail", "扶手多高", 0, 0.45, 0.27, 0.01), zone: "trim", roam: [0.22, 0.32] } as Knob,
    { ...steep(38, 20, 55), zone: "roof", roam: [30, 48] } as Knob,
    ...coverKnobs(COVER).map((k): Knob => {
      if (k.key === "cover" && k.t === "sel")
        return { ...k, roam: ["tile", "tile", "shake", "slate", "straw"] };
      if (k.key === "roof" && k.t === "col")
        return { ...k, roam: [TILE, "#8ea08d", "#8d97a3", TILE, "#b98068"] };
      return k;
    }),
    { ...count("apart", "几间一道柱子", 1, 4, 2), zone: "trim", roam: [1, 3] } as Knob,
    { t: "tog", key: "lamp", zone: "whole", name: "挂一盏灯", at: true, roam: 0.7 },
    choice(
      "hang",
      "挂什么",
      [
        ["none", "没有"],
        ["flower", "花箱"],
      ],
      "none",
      ["none", "none", "flower"],
    ),
    {
      ...colour("wood", "木头", "#b9855f"),
      zone: "trim",
      roam: ["#b9855f", "#b9855f", "#cda277", "#97705a", "#bb6f57", "#a89d8e"],
    } as Knob,
  ],
  staging: { as: ["bridge"], mood: ["village", "town", "east", "festival", "valley"], wide: 0.9 },
  pieces: () => [],
  lay(site, v, world) {
    const half = Math.round(site.r * 100) / 100,
      /* 画得太短，松手时给一座够长的。正画着就从最短的开始往前长，不先长后缩 */
      usual = site.draft ? 1 : 1.9,
      flatDeck = deckOf(site, world, { wide: half * 2, least: 1, usual, rise: 0 }),
      d = deckOf(site, world, { wide: half * 2, least: 1, usual, rise: flatDeck.long * num(v, "rise") }),
      wood = woodInk(str(v, "wood")),
      tall = num(v, "tall"),
      cover = coverOf(v, COVER),
      straw = cover.kind === "straw",
      /* 分得短一点，拱起来才圆 */
      n = Math.max(2, Math.round(d.long / 0.36)),
      long = Math.round((d.long / n) * 1000) / 1000,
      h: Hall = {
        half,
        tall,
        rail: num(v, "rail"),
        side: str(v, "side"),
        wood,
        deep: 0.5,
        roof: {
          half,
          tall,
          over: 0.14,
          front: 0.15,
          pitch: rad(v, "pitch"),
          flare: straw ? 0.08 : 0.16,
          straw,
          thick: straw || cover.kind === "turf" ? cover.thick : 0,
          size: cover.form && cover.kind !== "tile" ? fitTile(cover, long) : cover.size,
          colour: cover.colour,
          wood,
          messy: cover.messy,
          cover:
            cover.kind === "tile" || straw
              ? undefined
              : { ...cover, size: cover.form ? fitTile(cover, long) : cover.size },
        },
      },
      /* 正画着的时候每走一步，一间就长一点点。零件先凑成两厘米一档，不然每一步都要全部重造 */
      cut = site.draft ? Math.ceil(long / 0.02) * 0.02 : long,
      /** 桥面在 x 处的绝对高低 */
      level = (x: number) => d.arch(x) + d.over(x, 0) + world.height(...d.spot(x, 0)),
      bays = Array.from({ length: n }, (_, i): Bay => {
        const x = ((i + 0.5) / n - 0.5) * d.long,
          [px, pz] = d.spot(x, 0),
          [a, b] = [level(x - long / 2), level(x + long / 2)];
        return { i, x: px, z: pz, way: -d.yaw, bend: 0, long, floor: (a + b) / 2, slope: (b - a) / long };
      }),
      t: Track = { bays, ring: false, dot: false, s: 1 },
      job = crew(t, world),
      { use, laid } = job;
    job.own.push(...roofPieces(h.roof));
    const roof = tiler(h.roof, t, world, site.seed, 0),
      r = dice(site.seed * 13 + 5),
      apart = num(v, "apart"),
      drop = 0.16;
    laid.feet.push(...underDeck(d, 0.03), ...landing(d, 0.03));
    bays.forEach((b, i) => {
      const { put, spot, station } = job.on(b),
        frame = (k: -1 | 1) => {
          put(use(framePiece(h)), station(k));
          for (const s of [-1, 1]) {
            const p = spot((k * long) / 2, 0, s * half);
            laid.feet.push(stakeFoot(p.x, p.z, 0.05));
            laid.blocks.push({ t: "post", x: p.x, z: p.z, r: 0.06, top: p.y + tall });
          }
        };
      put(use(roofBay(h.roof, 0, cut, cover.form ? 0 : Math.floor(r.at(i + 40) * 3))), undefined);
      put(use(bodyPiece(h, cut, Math.floor(r() * 3))), new T.Matrix4());
      if (!i || i % apart === 0) frame(-1);
      if (i === n - 1) frame(1);
      if (!i) put(use(facePiece(h)), station(-1).multiply(place([0, 0, 0], -Math.PI / 2)), { as: "head" });
      if (i === n - 1)
        put(use(facePiece(h)), station(1).multiply(place([0, 0, 0], Math.PI / 2)), { as: "tail" });
      /* 花箱隔一间挂一只，两边错开 */
      if (str(v, "hang") === "flower" && h.rail >= 0.15 && !site.draft)
        for (const s of [-1, 1])
          if ((i + (s > 0 ? 1 : 0)) % 2)
            put(
              use(boxPiece(h, cut, bloomOf(site.seed), (i + (s > 0 ? 1 : 0)) % 3)),
              place([0, 0, 0], s > 0 ? 0 : Math.PI),
            );
      if (on(v, "lamp") && i === Math.floor(n / 2)) {
        put(
          use(hangPiece(wood, drop)),
          station(-1).multiply(place([0, profile(h.roof).under(0) - 0.02, 0])),
          { joint: "hang" },
        );
        const p = spot(-long / 2, profile(h.roof).under(0) - drop - 0.03, 0);
        laid.lamps.push({ x: p.x, y: p.y, z: p.z, r: 1, colour: "#ffc873", power: 1.2 });
      }
      laid.puts.push(...roof(i).map((q) => ({ ...q, wet: "span" as const })));
      const c = spot(0, FOOT, 0);
      laid.blocks.push({
        t: "slab",
        x: c.x,
        z: c.z,
        rx: long / 2,
        rz: half,
        yaw: d.yaw,
        top: c.y,
        lean: b.slope,
      });
    });
    return { ...laid, own: job.own, coat: coatOf(coveredBridge.knobs, v) };
  },
};

export default coveredBridge;
