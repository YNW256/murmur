import * as T from "three";
import { dice, ink as dye, lump } from "../../engine/kit/clay";
import { domeSprays, lightSprays } from "../../engine/kit/leaves";
import { num, str, when, type Asset } from "../../engine/things/types";
import { depthIn, footlings, lumps, pith, puffAt, stalk } from "./arrange";
import { SHAPES, whorl, type Blade } from "./blade";
import { pom } from "./cluster";
import { dyes, GREENS, inkKnobs, inkOf, kinds, FOOT, pit, settle } from "./common";

/** 三叶灌木：很多三四瓣的小叶簇，铺成一个矮丘，几簇从上面探出头 */
export const trefoilBush: Asset = {
  id: "trefoil-bush",
  name: "三叶灌木",
  group: "shrub",
  place: "point",
  span: 0.42,
  looks: 6,
  plain: 60,
  styles: [
    { name: "开小花", values: { blooms: 8, four: 0 }, wild: 25 },
    { name: "大叶", values: { leaf: 1.25, tufts: 44, high: 1.05, four: 0.7 }, wild: 15 },
  ],
  staging: { as: ["far"], mood: ["garden", "valley", "wild", "village"], wide: 0.4, most: 4 },
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.24,
      max: 0.7,
      step: 0.02,
      at: 0.4,
      u: "米",
      d: 2,
      roam: [0.32, 0.48],
    },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.72, 1.36],
    },
    {
      t: "num",
      key: "lumpy",
      name: "几团错开多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.25, 1],
    },
    { t: "num", key: "tufts", name: "几簇叶子", min: 14, max: 80, step: 1, at: 52, d: 0, roam: [38, 56] },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.84, 1.36],
    },
    { t: "num", key: "notch", name: "叶尖凹口", min: 0, max: 0.35, step: 0.01, at: 0.21, d: 2 },
    {
      t: "num",
      key: "four",
      name: "四瓣的有几成",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [0, 0.8],
    },
    { t: "num", key: "peek", name: "探出头的", min: 0, max: 8, step: 1, at: 4, d: 0, roam: [1, 4] },
    { t: "num", key: "depth", name: "上下深浅", min: 0, max: 1.4, step: 0.05, at: 0.6, d: 2 },
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 16, step: 1, at: 0, d: 0 },
    when("blooms", 0, {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
    }),
    ...dyes(
      "bloom",
      [
        ["one", "花", "blooms"],
        ["two", "花瓣根部", "blooms"],
      ],
      ["#fffaf0", "#e4dfb4"],
      [
        ["#f7c3d6", "#d98bab"],
        ["#f8dc6c", "#e0a53e"],
      ],
    ),
    ...inkKnobs({ deep: "#3e8a57", main: "#76b756", light: "#b9e06e" }, [
      GREENS.cool,
      GREENS.fresh,
      GREENS.plum,
      GREENS.dark,
    ]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `trefoil-bush|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 61 + 29),
          far = detail === 2,
          R = num(v, "wide") * r.of(0.95, 1.05),
          H = R * 1.26 * num(v, "high") * r.of(0.94, 1.06),
          mid = new T.Vector3(0, H * 0.25, 0),
          ink = inkOf(v),
          count = Math.round(num(v, "tufts") * (far ? 0.8 : 1)),
          size = 0.098 * num(v, "leaf") * (far ? 1.3 : 1),
          shape: Blade = {
            outline: SHAPES.round,
            length: 1,
            half: 0.54,
            rise: -0.04,
            curl: 0.05,
            cup: 0.1,
            rows: [8, 4, 0][detail],
            /* 远处的叶子只有四个面，凹口画不出来，画了反而碎 */ notch: far ? 0 : num(v, "notch"),
            fold: 0.045,
          },
          lobes = lumps({
            radius: R * 0.92,
            high: H * 0.92,
            count: 4,
            lumpy: num(v, "lumpy"),
            seed: i * 7 + 5,
          }),
          area = lobes.reduce((n, o) => n + o.radius * o.high, 0),
          /* 几团各撒各的，按大小分到多少簇；埋进别的团里的不要 */
          scatter = (k: number, shrink: number, from: number, s: number, salt: number) =>
            lobes.flatMap((o, n) =>
              domeSprays({
                at: o.at,
                radius: o.radius * shrink,
                squash: o.high / o.radius,
                count: Math.max(4, Math.round((k * (1 + 1.25 * num(v, "lumpy")) * o.radius * o.high) / area)),
                from,
                size: s,
                seed: i * 53 + n * 11 + salt,
                loose: 0.9,
                lift: 0.3,
              }).filter((p) => lobes.every((q) => q === o || depthIn(p.at, q) > 0.92 * shrink)),
            ),
          outer = scatter(count, 1, -0.2, size, 1),
          inner = far ? [] : scatter(count * (detail ? 0.4 : 0.85), 0.86, -0.2, size * 1.35, 2);
        for (let k = 0; k < num(v, "peek"); k++) {
          const s = outer[(3 + k * 7 + (i % 3)) % outer.length];
          if (s) {
            s.at.addScaledVector(s.dir, size * r.of(0.3, 0.6)).y += size * 0.3;
            s.size *= 1.12;
            s.dir.y *= 0.55;
            s.dir.normalize();
          }
        }
        lightSprays([...outer, ...inner], { strength: num(v, "depth"), reach: 1.5, floor: 0.05 });
        for (const o of lobes) pith(l.leafy, o, 0.72, pit(ink), far);
        for (const s of [...inner, ...outer]) {
          const luck = r();
          if (detail === 0 && outer.includes(s))
            stalk(l.leafy, {
              path: [s.at.clone().lerp(mid, 0.26), s.at.clone().lerp(mid, 0.1), s.at],
              radius: () => 0.0045,
              low: ink.deep,
              high: ink.main,
              rows: 2,
              around: 3,
              sway: 0.6,
              luck,
            });
          whorl(l.leafy, s, {
            shape: outer.includes(s) ? shape : { ...shape, rows: Math.min(shape.rows, 4) },
            leaves: r() < num(v, "four") ? 4 : 3,
            open: 0.95,
            ink,
            puff: puffAt(s.at, mid, H / R),
            sway: 0.6,
            luck,
            contrast: 0.85,
          });
        }
        /* 小绒球花：从叶子里探出来一截 */
        const blooms = num(v, "blooms");
        for (let k = 0; k < blooms; k++) {
          const r = dice(i * 61 + k * 13 + 500),
            s = outer[Math.floor(((k + 0.3) / blooms) * outer.length * 0.72)],
            dir = s.dir
              .clone()
              .add(new T.Vector3(0, 0.8, 0))
              .normalize(),
            at = s.at.clone().addScaledVector(dir, size * r.of(0.9, 1.4)),
            luck = r();
          if (!far)
            stalk(l.leafy, {
              path: [s.at.clone().lerp(mid, 0.15), s.at, at],
              radius: () => 0.0048,
              low: ink.main,
              high: ink.light,
              rows: 2,
              around: 3,
              hub: s.at,
              sway: 0.7,
              luck,
            });
          pom(l.leafy, {
            at,
            dir,
            size: 0.034 * num(v, "bloom") * r.of(0.88, 1.12),
            low: dye(str(v, "two")),
            high: dye(str(v, "one")),
            detail,
            hub: s.at,
            sway: 0.7,
            luck,
            seed: i * 7 + k,
          });
        }
        footlings(l.leafy, {
          radius: R * 0.98,
          count: far ? 5 : 13,
          size: 0.1,
          ink: FOOT,
          under: ink,
          seed: i * 5 + 2,
          rows: far ? 0 : detail ? 3 : 5,
        });
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.42,
      foot: num(v, "wide") * 0.8,
      bare: 0.07,
      lush: -0.5,
      stem: { r: 0.07, top: num(v, "wide") * num(v, "high") * 0.8 },
    }),
};

export default trefoilBush;
