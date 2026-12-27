import { rooted } from "../props/rooted";
import { dice, lump, place } from "../../engine/kit/clay";
import { num, on, type Asset, type Block, type Foot, type Piece, type Put } from "../../engine/things/types";
import { count, metres } from "../houses/common";
import { boards, layBoards } from "../water/plank-bridge";
import { beam, deckOf, seat, stakeFoot, timberKnobs, timberOf, underDeck } from "../water/span";
import { cord, pole, vec, wraps } from "./common";
import { ageKnob, choice, coil, crateBox, keg, lifebuoy, pail, roam, rod, suit, type Load } from "./trinkets";
import { moss } from "../props/parts";
import { str } from "../../engine/things/types";

const SPAN = 0.3,
  BOARDS = 6,
  POSTS = 4;

/** 木码头：粗桩子架着一条木板台子伸到水上，桩头缠着缆绳，尽头可以宽出一块 */
export const dock: Asset = {
  id: "dock",
  name: "木码头",
  group: "water",
  place: "line",
  rigid: true,
  span: SPAN,
  knobs: [
    roam(metres("high", "台面多高", 0.08, 0.6, 0.2, 0.01), [0.14, 0.3]),
    roam(metres("gap", "隔多远一对桩", 0.35, 1.4, 0.72, 0.02), [0.46, 0.98]),
    roam(metres("stub", "桩子露出多高", 0.04, 0.6, 0.19, 0.01), [0.05, 0.36]),
    roam(metres("post", "桩子多粗", 0.03, 0.12, 0.066, 0.002), [0.05, 0.086]),
    roam(count("ropes", "缠几圈绳", 0, 5, 3), [1, 5]),
    {
      t: "num",
      key: "end",
      name: "尽头宽出多少",
      min: 0,
      max: 2,
      step: 0.05,
      at: 0,
      u: "倍",
      d: 2,
      /* 往零底下多写一截：一半是直直的一条 */ roam: [-0.95, 1.05],
    },
    metres("thick", "木板多厚", 0.02, 0.08, 0.042, 0.002),
    { t: "num", key: "loose", name: "铺得多随意", min: 0, max: 2, step: 0.1, at: 1, d: 1, roam: [0.4, 1.7] },
    { t: "tog", key: "swag", name: "桩子之间拉着绳", at: false, roam: 0.4 },
    choice(
      "head",
      "桩头",
      "flat",
      [
        ["flat", "锯平的"],
        ["paint", "刷白漆"],
        ["point", "削尖的"],
      ],
      ["flat", "paint", "flat", "point"],
    ),
    choice(
      "rail",
      "扶手",
      "none",
      [
        ["none", "没有"],
        ["one", "一边有"],
        ["both", "两边都有"],
      ],
      ["none", "one", "none", "both"],
    ),
    choice(
      "gear",
      "尽头放着",
      "none",
      [
        ["none", "空着"],
        ["rod", "钓竿和水桶"],
        ["keg", "木桶"],
        ["crate", "一箱鱼"],
        ["coil", "一盘缆绳"],
        ["flowers", "一桶花"],
      ],
      ["rod", "keg", "crate", "coil", "flowers", "none"],
    ),
    choice(
      "buoy",
      "桩上挂着",
      "none",
      [
        ["none", "没有"],
        ["ring", "救生圈"],
      ],
      ["none", "none", "ring"],
    ),
    ageKnob(),
    ...suit(
      "wood:1:2",
      [
        ["#be9570", "#deb78d", "#906f5e"],
        ["#be9570", "#deb78d", "#906f5e"],
        ["#a86f52", "#cf9875", "#7c5049"],
        ["#aaa092", "#cfc4b1", "#7f7a80"],
        ["#d2ab78", "#efd2a1", "#a27f60"],
      ],
      ...timberKnobs,
    ),
  ],
  pieces(v): Piece[] {
    const c = timberOf(v),
      tall = num(v, "high") + num(v, "stub"),
      R = num(v, "post"),
      n = num(v, "ropes");
    return [
      ...boards("dock", num(v, "thick"), 0.007, 0.05 * num(v, "loose") + 0.02, c),
      ...Array.from({ length: POSTS }, (_, i): Piece => ({
        key: `dock-post|${i}|${JSON.stringify([tall, R, n, c, v.head])}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 29 + 3),
            t = R * 0.42;
          /* 往下扎得深：水底有多深都够得着 */
          pole(
            l.solid,
            vec(0, -0.5, 0),
            vec(r.of(-0.008, 0.008), tall * r.of(0.97, 1.04), r.of(-0.008, 0.008)),
            {
              from: R * 1.05,
              to: R,
              colours: c,
              seed: i * 7 + 5,
              detail,
              sides: 9,
              /* 套了桩头的，自己的顶看不见 */
              crowd: v.head !== "flat",
            },
          );
          const head = str(v, "head");
          if (head !== "flat") {
            /* 桩头：刷一截白漆，或者削成一个矮矮的尖 */
            const top = head === "paint" ? { ...c, base: "#f2e6d2", light: "#fff8ea", shade: "#c9b8a8" } : c;
            pole(l.solid, vec(0, tall - R * 0.7, 0), vec(0, tall + (head === "paint" ? 0.008 : R * 1.1), 0), {
              from: R * 1.06,
              to: head === "paint" ? R * 1.04 : R * 0.18,
              colours: top,
              seed: i + 40,
              detail,
              sides: 9,
              crowd: true,
            });
          }
          if (n)
            wraps(l.solid, {
              m: place([
                0,
                Math.max(
                  num(v, "high") + t * n * 0.5 + 0.012,
                  tall - R * (head === "flat" ? 0.75 : 1.15) - t * n * 0.45,
                ),
                0,
              ]),
              r: R * 1.0,
              thick: t,
              count: n,
              seed: i * 5 + 2,
              detail,
            });
          return l;
        },
      })),
    ];
  },
  lay(site, v, world) {
    const d = deckOf(site, world, { wide: site.r * 1.9, least: 0.5, usual: 1.5, rise: 0 }),
      s = site.r / SPAN,
      high = num(v, "high"),
      thick = num(v, "thick"),
      R = num(v, "post"),
      end = num(v, "end"),
      r = dice(site.seed * 41 + 7),
      puts: Put[] = layBoards(d, high - thick / 2, site.seed * 19 + 3, num(v, "loose")),
      /* 尽头那一块：横过来铺，宽出两边 */
      wing =
        end > 0.02 ? { long: Math.min(d.long * 0.5, d.wide * 1.05), wide: d.wide * (1 + end) } : undefined,
      feet: Foot[] = underDeck(d, 0.03),
      blocks: Block[] = [],
      c = timberOf(v),
      age = str(v, "age"),
      pairs: [number, number][] = [];
    /* 用久了：有几块是后来换的新木头，再老一点就缺着 */
    if (age !== "new") {
      const n = puts.length,
        some = (k: number) => 2 + Math.floor(r.at(700 + k) * (n - 4));
      for (let k = 0; k < Math.max(1, Math.round(n / 7)); k++) puts[some(k)].tint = k % 2 ? 0.8 : 1.24;
      if (age === "old") puts.splice(some(9), 1);
    }
    if (wing) {
      /* 台子尽头的木板拉长就是宽台 */
      for (const p of puts) {
        const [x, z] = [p.m.elements[12], p.m.elements[14]],
          [ax, az] = d.spot(-d.long / 2, 0),
          along = (x - ax) * Math.cos(d.yaw) - (z - az) * Math.sin(d.yaw);
        if (along > d.long - wing.long) p.m.scale(vec(1 + end, 1, 1));
      }
    }
    const from = -d.long / 2 + R * 1.1,
      to = d.long / 2 - R * 1.1,
      n = Math.max(1, Math.round((to - from) / (num(v, "gap") * Math.max(0.7, s)))),
      cut = wing ? to - wing.long + R * 1.4 : Infinity;
    for (let i = 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n;
      pairs.push([x, wing && x >= cut - 0.02 ? wing.wide : d.wide]);
    }
    /* 宽台靠岸那边也要有两根撑着 */
    if (wing && !pairs.some(([x, w]) => w > d.wide && x < to - wing.long * 0.5)) pairs.push([cut, wing.wide]);
    pairs.forEach(([x, wide], i) => {
      for (const b of [-1, 1]) {
        const z = b * (wide / 2 + R * 0.72);
        puts.push({
          piece: BOARDS + ((i * 2 + (b > 0 ? 1 : 0) + site.seed) % POSTS),
          m: seat(d, x + r.of(-0.012, 0.012), 0, z, { turn: r() * 6.28 }),
          tint: r.of(0.92, 1.05),
          wet: "span",
        });
        const [px, pz] = d.spot(x, z);
        feet.push(stakeFoot(px, pz, R));
        blocks.push({ t: "post", x: px, z: pz, r: R, top: high + num(v, "stub") });
      }
    });
    const [ax, az] = d.spot(-(d.long / 2 + 0.07), 0);
    /* 上岸那头踩出一小片土 */
    feet.push({ x: ax, z: az, rx: 0.13, rz: d.wide * 0.46, yaw: d.yaw, bare: 0.05, dark: 0.1 });
    const [mx, mz] = d.spot(0, 0);
    blocks.push({ t: "slab", x: mx, z: mz, rx: d.long / 2, rz: d.wide / 2, yaw: d.yaw, top: high });
    if (wing) {
      const [x, z] = d.spot(d.long / 2 - wing.long / 2, 0);
      blocks.push({ t: "slab", x, z, rx: wing.long / 2, rz: wing.wide / 2, yaw: d.yaw, top: high });
      for (const k of [-1, 0, 1]) {
        const [fx, fz] = d.spot(d.long / 2 - wing.long / 2, (k * wing.wide) / 3);
        feet.push({
          x: fx,
          z: fz,
          rx: wing.long * 0.5,
          rz: wing.wide * 0.22,
          yaw: d.yaw,
          bare: 0.03,
          dark: 0.6,
          over: true,
        });
      }
    }
    const dims = [d.long, d.wide, wing?.long ?? 0, wing?.wide ?? 0].map((q) => Math.round(q * 1000) / 1000),
      own: Piece[] = [
        {
          key: `dock-beams|${JSON.stringify([dims, high, R, on(v, "swag"), num(v, "stub"), pairs, c])}`,
          make(detail) {
            const l = lump(),
              under = high - thick,
              rail = (x0: number, x1: number, z: number, seed: number) =>
                beam(
                  {
                    path: [
                      [x0, under - 0.035],
                      [x1, under - 0.035],
                    ],
                    z,
                    wide: 0.055,
                    tall: 0.07,
                    bevel: 0.007,
                    colours: c,
                    seed,
                    tone: 0.88,
                  },
                  l.solid,
                );
            for (const k of [-1, 1]) {
              rail(-d.long * 0.49, d.long * 0.49, k * (d.wide / 2 - 0.035), 5 + k);
              if (wing) rail(d.long / 2 - wing.long, d.long * 0.49, k * (wing.wide / 2 - 0.035), 9 + k);
            }
            /* 每对桩之间一根横担 */
            for (const [x, wide] of pairs)
              pole(
                l.solid,
                vec(x, under - 0.1, -wide / 2 - R * 0.9),
                vec(x, under - 0.1, wide / 2 + R * 0.9),
                { from: R * 0.42, colours: c, seed: 3 + Math.round(x * 50), detail, sides: 6, ends: "both" },
              );
            return l;
          },
        },
      ];
    puts.push({ piece: BOARDS + POSTS, m: seat(d, 0, 0, 0, { pitch: d.pitch(0) }), wet: "span" });
    if (on(v, "swag") && pairs.length > 1) {
      const line = pairs.filter(([, w]) => w === pairs[0][1]).sort((a, b) => a[0] - b[0]);
      own.push({
        key: `dock-swag|${JSON.stringify([line, d.wide, high, num(v, "stub"), R])}`,
        make(detail) {
          const l = lump();
          for (const b of [-1, 1])
            for (let i = 0; i + 1 < line.length; i++) {
              const z = b * (d.wide / 2 + R * 0.72),
                y = high + num(v, "stub") - R * 0.75,
                [x0, x1] = [line[i][0], line[i + 1][0]],
                drop = Math.min(num(v, "stub") * 0.55, (x1 - x0) * 0.2);
              cord(
                l.solid,
                [0, 0.25, 0.5, 0.75, 1].map((t) => vec(x0 + (x1 - x0) * t, y - drop * 4 * t * (1 - t), z)),
                { r: R * 0.19, detail },
              );
            }
          return l;
        },
      });
      puts.push({ piece: BOARDS + POSTS + 1, m: seat(d, 0, 0, 0, { pitch: d.pitch(0) }), wet: "span" });
    }
    /* 扶手、搁着的东西、青苔：都按台子自己的坐标 */
    const rail = str(v, "rail"),
      gear = str(v, "gear"),
      side = site.seed % 2 ? 1 : -1,
      far = d.long / 2,
      half = d.wide / 2,
      rails = rail === "none" ? [] : rail === "one" ? [-side] : [1, -1],
      line = pairs.filter(([, w]) => !wing || w === pairs[0][1]).sort((a, b) => a[0] - b[0]);
    if (rails.length || gear !== "none" || str(v, "buoy") === "ring" || age === "old") {
      const Z = half + R * 0.72,
        up = high + Math.max(num(v, "stub"), 0.17) + 0.1,
        spot: [number, number] = [
          far - (gear === "rod" ? 0.17 : 0.2),
          side * (Math.max(wing?.wide ?? 0, d.wide) / 2 - 0.15),
        ];
      own.push({
        key: `dock-gear|${JSON.stringify([dims, line, high, R, rail, gear, side, v.stub, v.buoy, age, c, site.seed % 4])}`,
        make(detail) {
          const l = lump(),
            into = l.solid;
          for (const b of rails) {
            for (const [x] of line)
              pole(into, vec(x, high, b * Z), vec(x, up + 0.01, b * Z), {
                from: R * 0.5,
                colours: c,
                seed: 60 + Math.round(x * 30),
                detail,
                sides: 7,
                crowd: true,
              });
            if (line.length > 1)
              beam(
                {
                  path: [
                    [line[0][0] - R * 1.4, up],
                    [line[line.length - 1][0] + R * 1.4, up],
                  ],
                  z: b * Z,
                  wide: 0.062,
                  tall: 0.036,
                  bevel: 0.007,
                  colours: c,
                  seed: 71 + b,
                },
                into,
              );
          }
          const [gx, gz] = spot;
          if (gear === "keg") keg(into, place([gx, high, gz]), 0.105, "#a9704f", site.seed % 9, detail);
          else if (gear === "coil") coil(into, [gx, high, gz], 0.12, detail, site.seed % 9);
          else if (gear === "crate")
            crateBox(l, place([gx, high, gz], 0.25 * side), [0.27, 0.13, 0.19], {
              load: "fish",
              seed: 3 + (site.seed % 5),
              detail,
            });
          else if (gear === "rod" || gear === "flowers") {
            pail(l, [gx, high, gz], 0.078, {
              load: (gear === "rod" ? "fish" : "flowers") as Load,
              seed: 2 + (site.seed % 4),
              detail,
              metal: gear === "rod",
            });
            if (gear === "rod")
              rod(
                into,
                vec(far - 0.32, high + 0.015, -side * half * 0.25),
                vec(far + 0.42, high + 0.5, -side * half * 0.7),
                0.42,
                detail,
              );
          }
          if (str(v, "buoy") === "ring" && line.length) {
            /* 挂在靠岸第一根桩外面，看得见一整个圈 */
            const [x] = line[line.length > 2 ? 1 : 0],
              m = place([x, high + 0.02, side * (Z + R + 0.03)], 0, 1, side * (Math.PI / 2 - 0.12));
            lifebuoy(into, m, 0.125, "#e2705c", detail);
            if (detail < 2)
              cord(
                into,
                [
                  vec(x, high + 0.13, side * (Z + R + 0.03)),
                  vec(x, high + num(v, "stub") * 0.8, side * (Z + R * 0.9)),
                ],
                { r: 0.007, detail },
              );
          }
          if (age === "old" && detail < 2)
            for (let k = 0; k < 2; k++)
              moss(
                {
                  on: (u, w) => ({
                    p: vec(-far + 0.16 + k * 0.5 + u, high, side * (k ? 0.9 : -0.8) * (half - 0.06) + w),
                    n: vec(0, 1, 0),
                  }),
                  size: [0.1 - k * 0.03, 0.05],
                  thick: 0.008,
                  seed: 5 + k + (site.seed % 7),
                  light: "#c3da80",
                  deep: "#93b964",
                  around: 16,
                  tooth: 0.018,
                },
                into,
              );
          return l;
        },
      });
      puts.push({
        piece: BOARDS + POSTS + own.length - 1,
        m: seat(d, 0, 0, 0, { pitch: d.pitch(0) }),
        wet: "span",
      });
      if (gear !== "none") {
        const [x, z] = d.spot(...spot);
        blocks.push({ t: "post", x, z, r: 0.1, top: high + 0.2 });
      }
    }
    return { puts, feet, blocks, own };
  },
  staging: { as: ["water", "bridge"], mood: ["coast", "valley", "village", "camp"], wide: 0.9 },
};

export default rooted(dock, {
  at: 0.8,
  tall: 0.83,
  bare: 0.05,
  around: (site, v, feet) => feet.filter((f) => Math.abs(f.rx - num(v, "post") * 1.5) < 1e-6 && site.r > 0),
});
