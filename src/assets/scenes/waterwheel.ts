import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, Solid } from "../../engine/kit/clay";
import { chisel, STONE, stoneBlock, stoneLook } from "../../engine/kit/stone";
import { num, str, type Asset, type Block, type Foot, type Put } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { timber, vec } from "../houses/slab";
import { stoneInk, woodInk } from "../houses/wall";
import { turn } from "../props/turn";
import { LOOKS, looks, pole, stand } from "./common";
import { choice, roam, stones, woods } from "./trinkets";
import { moss, woodLook } from "../props/parts";
import { bouquet } from "../props/greens";

const SPAN = 0.7;

/** 水车：两圈轮辋夹着一排斗板，架在石墩上的人字木架里，跟着风慢慢转 */
export const waterwheel: Asset = {
  id: "waterwheel",
  name: "水车",
  group: "water",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "frame",
      "架子",
      "legs",
      [
        ["legs", "人字木架"],
        ["pier", "两边石墩"],
        ["gate", "方木框"],
      ],
      ["pier", "gate", "legs", "legs"],
    ),
    choice(
      "chute",
      "水槽",
      "none",
      [
        ["none", "没有"],
        ["top", "从上面引水"],
      ],
      ["none", "top", "none", "top"],
    ),
    roam(metres("big", "轮子多大", 0.25, 0.9, 0.43, 0.01), [0.34, 0.54]),
    roam(metres("wide", "轮子多宽", 0.12, 0.6, 0.31, 0.01), [0.22, 0.38]),
    roam(count("blades", "几块斗板", 6, 18, 10), [7, 14]),
    choice(
      "scoop",
      "斗板",
      "flat",
      [
        ["flat", "平板"],
        ["box", "兜水的斗"],
        ["paddle", "长短两层桨"],
      ],
      ["flat", "flat", "box", "paddle"],
    ),
    roam(count("spokes", "几根辐条", 4, 10, 6), [4, 8]),
    {
      t: "num",
      key: "spin",
      name: "转得多快",
      min: 0,
      max: 4,
      step: 0.1,
      at: 1.2,
      u: "倍",
      d: 1,
    },
    metres("dip", "轮子离地多高", -0.2, 0.3, 0.02, 0.01),
    roam(metres("rim", "轮辋多宽", 0.03, 0.16, 0.096, 0.002), [0.06, 0.124]),
    { t: "num", key: "rock", name: "石墩多大", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2, roam: 0.4 },
    choice(
      "green",
      "长着",
      "none",
      [
        ["none", "干干净净"],
        ["moss", "青苔"],
        ["flowers", "脚下一丛花"],
      ],
      ["none", "moss", "flowers", "moss"],
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462")),
    roam(colour("paint", "轮辋", "#b98462"), [
      "#b98462",
      "#b98462",
      "#c4806c",
      "#8bb0a6",
      "#d8b174",
      "#8a6552",
    ]),
    roam(colour("stone", "石头", STONE.base), stones(STONE.base, 1, 1)),
  ],
  pieces: (v) => {
    const wood = woodInk(str(v, "wood")),
      R = num(v, "big"),
      W = num(v, "wide"),
      hub = R + num(v, "dip");
    return [
      ...looks(
        "waterwheel",
        { ...v, spin: 0, blades: 0, spokes: 0, scoop: 0, paint: 0, rim: 0 },
        (l, i, detail) => {
          const into = l.solid,
            r = dice(i * 59 + 1),
            k = 0.75 + R * 0.55,
            z = W / 2 + 0.085,
            stone = stoneInk(str(v, "stone")),
            frame = str(v, "frame"),
            rock = num(v, "rock");
          for (const s of [1, -1]) {
            if (frame === "pier") {
              /* 一边一座石墩，一层层收上去，托着轮轴 */
              const w = 0.15 + R * 0.2,
                low = -0.08,
                n = Math.max(2, Math.round((hub - 0.1) / 0.15));
              for (let q = 0; q < n; q++) {
                const h = (hub - 0.06 - low) / n,
                  kk = 1 - (0.32 * q) / n,
                  b = stoneBlock({
                    size: [w * kk * r.of(0.94, 1.06), h * 1.12, 0.115 * r.of(0.95, 1.08)],
                    cuts: detail === 2 ? 6 : 10,
                    uneven: 0.3,
                    seed: i * 20 + q * 3 + s + 7,
                    sunk: 0.42,
                    flatTop: 0.42,
                  });
                into.add(
                  chisel(b, { ...stoneLook(stone, h, 0, i + q), hideBelow: undefined }),
                  place([r.of(-0.008, 0.008), low + h * q, s * (z + 0.03)], r.of(-0.08, 0.08)),
                );
              }
            }
            if (frame === "gate") {
              /* 方木框：两根立柱，上下各一根横木 */
              for (const x of [1, -1])
                timber(
                  into,
                  [vec(x * R * 0.5, -0.14, s * (z + 0.02)), vec(x * R * 0.5, hub + 0.17 * k, s * (z + 0.02))],
                  {
                    wide: 0.09 * k,
                    tall: 0.09 * k,
                    up: vec(0, 0, 1),
                    colours: wood,
                    seed: i * 8 + x + s * 2 + 4,
                    bevel: detail === 2 ? 0.003 : 0.01,
                  },
                );
              for (const y of [hub - 0.075 * k, hub + 0.12 * k])
                timber(into, [vec(-R * 0.72, y, s * (z + 0.02)), vec(R * 0.72, y, s * (z + 0.02))], {
                  wide: 0.075 * k,
                  tall: 0.07 * k,
                  colours: wood,
                  seed: i + s + Math.round(y * 90),
                  bevel: detail === 2 ? 0.003 : 0.009,
                });
            }
            for (const x of frame === "legs" ? [1, -1] : []) {
              const foot = vec(x * R * 0.72, -0.12, s * (z + 0.03)),
                top = vec(-x * 0.035, hub + 0.1 * k, s * z);
              timber(into, [foot, top], {
                wide: 0.1 * k,
                tall: 0.08 * k,
                up: vec(0, 0, 1),
                colours: wood,
                seed: i * 8 + x + s * 2 + 4,
                bevel: detail === 2 ? 0.003 : 0.01,
              });
              /* 石墩：矮矮一块，木脚插在里头。往下埋得深，站在水里也够得着底 */
              if (rock > 0.05) {
                const w = 0.125 * k * rock * r.of(0.92, 1.1),
                  h = (0.15 * k * rock + 0.06) * r.of(0.9, 1.1),
                  b = stoneBlock({
                    size: [w, h, w * 0.95],
                    cuts: detail === 2 ? 6 : 10,
                    uneven: 0.4,
                    seed: i * 20 + x * 2 + s + 7,
                    sunk: 0.3,
                    flatTop: 0.22,
                  });
                into.add(
                  chisel(b, {
                    ...stoneLook(stone, h, detail === 2 ? 0 : 0.006, i + x),
                    hideBelow: undefined,
                  }),
                  place([foot.x * 0.94, -0.035, foot.z], r.of(-0.3, 0.3)),
                );
              }
            }
            /* 轴座：托着轮轴的一块 */
            timber(into, [vec(-0.09 * k, hub - 0.052 * k, s * z), vec(0.09 * k, hub - 0.052 * k, s * z)], {
              wide: 0.09 * k,
              tall: 0.05 * k,
              colours: wood,
              seed: i + s + 40,
              bevel: 0.007,
            });
          }
          if (str(v, "chute") === "top") {
            /* 引水的木槽：从后上方伸过来，到轮子顶上打住，水从槽口翻下去 */
            const y = R * 2 + num(v, "dip") + 0.1,
              wide = Math.min(W * 0.72, 0.24),
              x0 = -R - 0.52,
              x1 = -R * 0.12,
              slope = 0.05,
              up = (x: number) => y + ((x1 - x) / (x1 - x0)) * slope,
              wet = ink("#9cc9cd"),
              pale = ink("#e4f6f3"),
              water = (pts: [number, number][], half: number) => {
                const rows = pts.map(([x, h], q) =>
                  [-half, -half * 0.4, half * 0.4, half].map((zz, c) => {
                    const [ax, ay] = pts[Math.max(0, q - 1)],
                      [bx, by] = pts[Math.min(pts.length - 1, q + 1)],
                      ll = Math.hypot(bx - ax, by - ay) || 1;
                    return into.put(
                      {
                        p: [x, h, zz],
                        n: [-(by - ay) / ll, (bx - ax) / ll, 0],
                        ink: blend(wet, pale, (c === 0 || c === 3 ? 0.55 : 0.1) + Math.max(0, q - 2) * 0.13),
                        skin: [zz, x],
                        edge: 1,
                      },
                      "plaster",
                      6,
                    );
                  }),
                );
                for (let q = 0; q + 1 < rows.length; q++)
                  for (let c = 0; c < 3; c++)
                    into.quad(rows[q][c], rows[q][c + 1], rows[q + 1][c + 1], rows[q + 1][c]);
              };
            timber(into, [vec(x0, up(x0) - 0.03, 0), vec(x1, up(x1) - 0.03, 0)], {
              wide,
              tall: 0.03,
              colours: wood,
              seed: i + 81,
              bevel: detail === 2 ? 0.002 : 0.006,
            });
            for (const s of [1, -1])
              timber(
                into,
                [
                  vec(x0 - 0.01, up(x0) + 0.018, s * wide * 0.5),
                  vec(x1 + 0.012, up(x1) + 0.018, s * wide * 0.5),
                ],
                {
                  wide: 0.03,
                  tall: 0.12,
                  colours: wood,
                  seed: i + 83 + s,
                  bevel: detail === 2 ? 0.002 : 0.007,
                },
              );
            const lip = up(x1) + 0.028,
              fall = R * 0.42;
            water(
              [
                [x0 + 0.01, up(x0) + 0.028],
                [x1 - 0.03, lip],
                [x1 + 0.05, lip - 0.01],
                [x1 + 0.11, lip - fall * 0.24],
                [x1 + 0.145, lip - fall * 0.6],
                [x1 + 0.16, lip - fall],
              ],
              wide * 0.43,
            );
            /* 撑着水槽的两副木脚 */
            for (const x of [x0 + 0.09, -R - 0.1])
              for (const s of [1, -1])
                timber(
                  into,
                  [vec(x, -0.12, s * (wide * 0.5 + 0.1)), vec(x, up(x) - 0.03, s * (wide * 0.5 - 0.02))],
                  {
                    wide: 0.05,
                    tall: 0.05,
                    up: vec(1, 0, 0),
                    colours: wood,
                    seed: i + 90 + s + Math.round(x * 10),
                    bevel: detail === 2 ? 0.002 : 0.006,
                  },
                );
            for (const x of [x0 + 0.09, -R - 0.1])
              timber(into, [vec(x, up(x) - 0.065, -wide * 0.72), vec(x, up(x) - 0.065, wide * 0.72)], {
                wide: 0.05,
                tall: 0.045,
                colours: wood,
                seed: i + 95,
                bevel: detail === 2 ? 0.002 : 0.006,
              });
          }
          const green = str(v, "green");
          if (green === "flowers")
            for (const q of [0, 1])
              bouquet(
                {
                  at: vec((q ? -1 : 1) * R * 0.95, 0.03, z + 0.13 - q * 0.05),
                  size: [0.1 - q * 0.02, 0.08, 0.085],
                  leaf: 0.1,
                  count: [7, 6, 5][detail],
                  blooms: [3, 3, 2][detail],
                  bloom: ["#f3a3ae", "#f5cb6a", "#fff0dc", "#c3a2dc"][i],
                  seed: i * 3 + q,
                  detail: detail === 0 ? 1 : detail,
                },
                l,
              );
          else if (green === "moss" && detail < 2)
            for (const s of [1, -1])
              moss(
                {
                  on: (a, b) => ({
                    p: vec(
                      a + (frame === "legs" ? s * 0.02 : 0),
                      hub + (frame === "gate" ? 0.12 * k + 0.036 * k : -0.026 * k),
                      s * (z + (frame === "gate" ? 0.02 : 0)) + b,
                    ),
                    n: vec(0, 1, 0),
                  }),
                  size: [frame === "gate" ? R * 0.5 : 0.07, 0.036],
                  thick: 0.012,
                  seed: i + s + 4,
                  light: "#c3da80",
                  deep: "#93b964",
                  around: 14,
                  tooth: 0.016,
                },
                into,
              );
        },
      ),
      {
        key: `waterwheel-wheel|${JSON.stringify([R, W, v.blades, v.spokes, v.rim, v.wood, v.spin, v.scoop, v.paint])}`,
        spin: num(v, "spin"),
        make(detail) {
          const l = lump(),
            flatWheel = new Solid(),
            plain = detail === 2,
            band = num(v, "rim"),
            r = dice(77),
            sides = [20, 16, 12][detail],
            look = woodLook(wood, 0.004, 3),
            /* 轮辋可以另刷一种颜色 */
            hoopInk = woodInk(str(v, "paint")),
            ring = (r0: number, r1: number, y0: number, y1: number, n: number, seed: number, wood_ = wood) =>
              turn(
                {
                  steps: [
                    { r: r0, y: y0 },
                    { r: r1, y: y0 },
                    { r: r1, y: y1 },
                    { r: r0, y: y1 },
                    ...(r0 > 0.002 ? [{ r: r0, y: y0 }] : []),
                  ],
                  sides: n,
                  rib: 0.0035,
                  wobble: 0.008,
                  face: (m, _p, luck) =>
                    /* 转着的东西没有哪一面总朝上：两侧和外圈各一个颜色 */
                    blend(
                      ink(wood_.base),
                      ink(wood_.light),
                      Math.abs(m.y) > 0.5 ? 0.42 : 0.12,
                    ).multiplyScalar(0.92 + luck * 0.14),
                  edge: (m, p, luck) => blend(look.edge(m, p, luck), ink(wood_.base), 0.4),
                  stuff: "wood",
                  round: 0.25,
                  seed,
                  detail,
                },
                flatWheel,
              ),
            half = W / 2,
            t = 0.05;
          for (const s of [1, -1]) {
            ring(R - band - 0.02, R - 0.02, s * half - t / 2, s * half + t / 2, sides, 5 + s, hoopInk);
            ring(0.02, R * 0.24, s * half - t * 0.95, s * half + t * 0.95, plain ? 8 : 10, 9 + s);
            const n = num(v, "spokes");
            for (let k = 0; k < n; k++) {
              const a = ((k + 0.25) / n) * Math.PI * 2,
                q = (far: number) => vec(Math.cos(a) * far, s * half, Math.sin(a) * far);
              timber(flatWheel, [q(R * 0.12), q(R - band * 0.6 - 0.02)], {
                wide: Math.max(0.045, R * 0.145),
                tall: 0.032,
                up: vec(0, 1, 0),
                colours: wood,
                seed: k * 3 + s + 12,
                bevel: plain ? 0.001 : 0.005,
              });
            }
          }
          /* 两圈之间垫一层围板，斗才兜得住水，从侧面看也不会一眼望穿 */
          ring(R - band - 0.03, R - band - 0.012, -half + 0.01, half - 0.01, sides, 21);
          /* 斗板：横在两圈之间，斜斜地探出去一截 */
          const n = num(v, "blades");
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2 + r.of(-0.02, 0.02),
              out = vec(Math.cos(a), 0, Math.sin(a)),
              side = vec(-Math.sin(a), 0, Math.cos(a)),
              scoop = str(v, "scoop"),
              short = scoop === "paddle" && k % 2 > 0,
              up = side
                .clone()
                .addScaledVector(out, scoop === "paddle" ? 0 : 0.35)
                .normalize(),
              mid = out.clone().multiplyScalar(R - band * (short ? 0.4 : 0.12));
            /* 兜水的斗：斗板外沿再接一块，拐过来兜住 */
            if (scoop === "box") {
              const tip = mid
                .clone()
                .addScaledVector(out, band * 0.72)
                .addScaledVector(side, band * 0.12);
              timber(
                flatWheel,
                [tip.clone().add(vec(0, -half + 0.02, 0)), tip.clone().add(vec(0, half - 0.02, 0))],
                {
                  wide: band * 0.8,
                  tall: 0.03,
                  up: out.clone().addScaledVector(side, 0.25).normalize(),
                  colours: wood,
                  seed: k * 5 + 160,
                  bevel: plain ? 0.001 : 0.005,
                },
              );
            }
            timber(
              flatWheel,
              [mid.clone().add(vec(0, -half - 0.012, 0)), mid.clone().add(vec(0, half + 0.012, 0))],
              {
                wide: band * (short ? 1.1 : str(v, "scoop") === "paddle" ? 1.9 : 1.62),
                tall: 0.036,
                up,
                colours: wood,
                seed: k * 5 + 60,
                bevel: plain ? 0.001 : 0.0055,
              },
            );
          }
          /* 轮轴 */
          pole(flatWheel, vec(0, -half - 0.215, 0), vec(0, half + 0.215, 0), {
            from: 0.04 + R * 0.02,
            colours: wood,
            seed: 90,
            detail,
            sides: 8,
            ends: "both",
          });
          /* 架子外头再扣一个大木毂，跟着一起转：正面看过去先看见它 */
          for (const s of [1, -1])
            pole(flatWheel, vec(0, s * (half + 0.13), 0), vec(0, s * (half + 0.185), 0), {
              from: 0.06 + R * 0.085,
              colours: wood,
              seed: 93 + s,
              detail,
              sides: 10,
            });
          /* 躺着做好，立起来：轮轴朝着 z，引擎绕着它转 */
          l.solid.add(flatWheel, new T.Matrix4().makeRotationX(Math.PI / 2));
          return l;
        },
      },
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 67 + 5),
      R = num(v, "big"),
      W = num(v, "wide"),
      hub = R + num(v, "dip"),
      z = W / 2 + 0.11,
      rock = 0.12 * num(v, "rock") * (0.75 + R * 0.55),
      feet: Foot[] = [{ x: 0, z: 0, rx: R * 0.62, rz: W * 0.5 + 0.02, bare: 0.08, dark: 0.55, over: true }],
      blocks: Block[] = [-0.6, 0, 0.6].map((t) => ({
        t: "post" as const,
        x: t * R,
        z: 0,
        r: W * 0.75,
        top: hub * 1.6,
      })),
      puts: Put[] = [
        { piece: site.seed % LOOKS, m: new T.Matrix4(), wet: "span", tint: r.of(0.96, 1.04) },
        /* 每一架转到的位置不一样 */
        {
          piece: LOOKS,
          m: place([0, hub, 0], 0, 1, 0, r() * 6.28),
          wet: "span",
          part: true,
          split: true,
          joint: "wheel",
        },
      ];
    for (const x of [1, -1])
      for (const s of [1, -1]) {
        feet.push({
          x: x * R * 0.68,
          z: s * z,
          rx: Math.max(0.05, rock * 0.85),
          rz: Math.max(0.05, rock * 0.85),
          bare: 0.09,
          dark: 0.5,
        });
        blocks.push({ t: "ball", x: x * R * 0.7, y: 0.06, z: s * z, r: Math.max(0.05, rock) });
      }
    if (str(v, "chute") === "top")
      for (const x of [-R - 0.43, -R - 0.1])
        for (const s of [1, -1]) {
          const at = s * (Math.min(W * 0.72, 0.24) * 0.5 + 0.1);
          feet.push({ x, z: at, rx: 0.05, rz: 0.05, bare: 0.06, dark: 0.4 });
          blocks.push({ t: "post", x, z: at, r: 0.04, top: R * 2 });
        }
    return stand(site, SPAN, { puts, feet, blocks });
  },
};

waterwheel.staging = { as: ["water", "hero"], mood: ["valley", "village", "farm"], wide: 0.75 };
export default rooted(waterwheel);
