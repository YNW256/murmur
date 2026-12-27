import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { stalk } from "./arrange";
import { eyeball, whorl } from "./blade";
import { BEDS, inkKnobs, inkOf, kinds, settle, dyes, GREENS } from "./common";
import { egg, petals, spun } from "./petals";

const UP = new T.Vector3(0, 1, 0);
/** 一朵虞美人：四片宽瓣两里两外兜成一只浅碗，瓣边有一点皱，碗底一圈黄蕊 */
const bowl = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    open: number;
    colour: T.Color;
    heart: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
    /** 一丛开得多：花蕊少画几根 */ many: boolean;
  },
) => {
  const S = o.size,
    turn = dice(o.seed)() * 6.28,
    deep = blend(o.colour, dye("#8f2f3a"), 0.42),
    light = blend(o.colour, dye("#ffc79a"), 0.36),
    far = o.detail === 2;
  for (const inner of [1, 0])
    petals(into, {
      at: o.at,
      dir: o.dir,
      hub: o.at,
      luck: o.luck,
      turn: turn + inner * 1.5708,
      count: 2,
      /* 开得越大，碗越浅 */
      side: (t) => [
        S * (0.06 + (0.62 + 0.34 * o.open) * t ** 0.86) * (inner ? 0.88 : 1),
        S * (0.02 + (0.86 - 0.52 * o.open) * t ** 1.7) * (inner ? 1.12 : 1),
      ],
      wide: (t) => S * 0.98 * Math.sin(Math.PI * Math.min(1, 0.09 + 0.8 * t)) ** 0.62,
      wrap: 0.62,
      cup: 0.08,
      wave: S * 0.035,
      ink: (t, s) =>
        blend(blend(deep, o.colour, smooth(0, 0.5, t)), light, smooth(0.5, 1, t) * 0.75).multiplyScalar(
          (inner ? 0.93 : 1) * (1 + 0.03 * s),
        ),
      rows: [6, 4, 2][o.detail],
      cols: o.detail ? 2 : 4,
      seed: o.seed + inner,
    });
  /* 花心：中间一颗黄绿的小鼓，围一圈黄点 */
  eyeball(into, {
    at: o.at.clone().addScaledVector(o.dir, S * 0.05),
    dir: o.dir,
    size: S * 0.2,
    high: 0.9,
    colour: blend(o.heart, dye("#8fae54"), 0.3),
    round: [8, 6, 4][o.detail],
    hub: o.at,
    luck: o.luck,
  });
  if (far) return;
  const q = new T.Quaternion().setFromUnitVectors(UP, o.dir),
    n = o.detail || o.many ? 5 : 9;
  for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * 6.2832,
      dir = new T.Vector3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).applyQuaternion(q).normalize();
    eyeball(into, {
      at: o.at
        .clone()
        .add(new T.Vector3(Math.cos(a) * S * 0.29, S * 0.1, Math.sin(a) * S * 0.29).applyQuaternion(q)),
      dir,
      size: S * 0.075,
      high: 1.1,
      colour: o.heart,
      round: 4,
      hub: o.at,
      luck: o.luck,
    });
  }
};

/** 虞美人：细细的弯茎顶着大碗花，几个花苞还低着头，脚下一蓬带缺刻的叶 */
export const poppy: Asset = {
  id: "poppy",
  name: "虞美人",
  group: "plant",
  place: "point",
  span: 0.32,
  looks: 8,
  staging: { as: ["flower"], mood: ["farm", "valley", "village", "wild", "coast"], wide: 0.3, most: 6 },
  knobs: [
    { t: "num", key: "stems", name: "几朵花", min: 1, max: 16, step: 1, at: 5, d: 0, roam: [2, 7] },
    { t: "num", key: "buds", name: "几个花苞", min: 0, max: 8, step: 1, at: 2, d: 0, roam: [0, 5] },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.28,
      max: 0.9,
      step: 0.02,
      at: 0.5,
      u: "米",
      d: 2,
      roam: [0.36, 0.7],
    },
    {
      t: "num",
      key: "wide",
      name: "一丛多宽",
      min: 0.04,
      max: 0.4,
      step: 0.01,
      at: 0.17,
      u: "米",
      d: 2,
      roam: [0.11, 0.24],
    },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.35],
    },
    { t: "num", key: "open", name: "花开几成", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: [0.2, 1] },
    {
      t: "num",
      key: "mix",
      name: "第二种颜色占几成",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0,
      d: 2,
      roam: [0, 0.7],
    },
    { t: "num", key: "pods", name: "几个蒴果", min: 0, max: 8, step: 1, at: 0, d: 0, roam: [0, 4] },
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "第二种花", "mix"],
        ["heart", "花蕊"],
      ],
      ["#ea6a4f", "#f6c987", "#f4cb57"],
      [
        /* 橙黄（花菱草）、粉白、藕紫、奶白 */
        ["#f3a545", "#f8d071", "#f9e08a"],
        ["#f2a3ae", "#fdf0e8", "#e8d27a"],
        ["#b79ad6", "#e8d3ee", "#f0dc8c"],
        ["#fbf1df", "#f4b7a3", "#f1c552"],
      ],
      2,
    ),
    ...inkKnobs({ deep: "#4a8a56", main: "#7eb25c", light: "#b6d474" }, [GREENS.sage]),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `poppy|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 127 + 31),
            ink = inkOf(v),
            n = num(v, "stems"),
            m = num(v, "buds"),
            W = num(v, "wide"),
            H = num(v, "high"),
            turn = r() * 6.28,
            rows = [6, 4, 2][detail],
            around = detail === 2 ? 3 : detail ? 4 : 5;
          for (let k = 0; k < n + m; k++) {
            const r = dice(i * 127 + k * 19 + 60),
              shut = k >= n,
              q = Math.sqrt((k + 0.35) / (n + m)),
              a = turn + k * 2.39996 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = H * (shut ? r.of(0.62, 0.8) : r.of(0.72, 1.08) * (1.06 - 0.3 * q)),
              foot = out.clone().multiplyScalar(W * q * 0.35),
              top = out
                .clone()
                .multiplyScalar(W * (0.3 + 0.9 * q))
                .setY(y),
              luck = r(),
              size = 0.098 * num(v, "bloom") * r.of(0.88, 1.1);
            if (shut) {
              /* 花苞低着头：茎到顶上打个弯 */
              const tip = top
                  .clone()
                  .addScaledVector(out, 0.062)
                  .setY(y - 0.03),
                down = new T.Vector3(out.x * 0.3, -1, out.z * 0.3).normalize(),
                green = dye(ink.main),
                pale = dye(ink.light),
                red = dye(str(v, "one"));
              /* 弯头是一段圆弧，不是折过来的 */
              stalk(l.leafy, {
                path: [
                  foot,
                  foot.clone().lerp(top, 0.55).addScaledVector(out, -0.03),
                  top
                    .clone()
                    .addScaledVector(out, -0.012)
                    .setY(y - 0.035),
                  top
                    .clone()
                    .addScaledVector(out, 0.022)
                    .setY(y + 0.014),
                  top
                    .clone()
                    .addScaledVector(out, 0.056)
                    .setY(y + 0.004),
                  tip,
                ],
                radius: () => 0.0072,
                low: ink.deep,
                high: ink.light,
                rows: [13, 8, 4][detail],
                around,
                luck,
              });
              spun(l.leafy, {
                at: tip,
                dir: down,
                hub: tip,
                luck,
                line: egg(size * 0.82, size * 0.33, detail === 2 ? 3 : 6, 0.45),
                around: [9, 6, 4][detail],
                /* 花托里露出一点红 */
                ink: (row, _a, up) =>
                  row > (detail === 2 ? 2 : 4)
                    ? blend(red, dye("#ffc79a"), 0.15)
                    : blend(green, pale, 0.5 + 0.4 * up),
              });
              continue;
            }
            const dir = new T.Vector3(out.x * (0.2 + 0.45 * q), 1, out.z * (0.2 + 0.45 * q))
              .add(new T.Vector3(r.of(-0.16, 0.16), 0, r.of(-0.16, 0.16)))
              .normalize();
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(top, 0.55).addScaledVector(out, r.of(-0.07, -0.03)), top],
              radius: () => 0.0085,
              low: ink.deep,
              high: ink.light,
              rows,
              around,
              luck,
            });
            bowl(l.leafy, {
              at: top,
              dir,
              size,
              open: num(v, "open"),
              colour: dye(str(v, (k * 0.618 + turn) % 1 < num(v, "mix") ? "two" : "one")),
              heart: dye(str(v, "heart")),
              many: n > 5,
              detail,
              luck,
              seed: i * 23 + k,
            });
          }
          /* 谢了以后留下的蒴果：青灰的小罐子，顶上盖一片带棱的小帽 */
          const pods = num(v, "pods");
          for (let k = 0; k < pods; k++) {
            const r = dice(i * 127 + k * 29 + 900),
              a = turn + 1.6 + k * 2.39996,
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              y = H * r.of(0.66, 1.02),
              S = 0.034 * r.of(0.85, 1.15),
              far = W * r.of(0.4, 1.1),
              top = out.clone().multiplyScalar(far).setY(y),
              foot = out.clone().multiplyScalar(far * 0.3),
              dir = new T.Vector3(out.x * 0.16, 1, out.z * 0.16).normalize(),
              green = blend(dye(ink.main), dye("#b9bf8e"), 0.55),
              dark = blend(green, dye("#6b7a58"), 0.45),
              luck = r();
            stalk(l.leafy, {
              path: [foot, foot.clone().lerp(top, 0.55), top],
              radius: () => 0.0062,
              low: ink.deep,
              high: ink.light,
              rows,
              around,
              luck,
            });
            spun(l.leafy, {
              at: top.clone().addScaledVector(dir, -0.004),
              dir,
              hub: top,
              luck,
              line: [
                [S * 0.2, 0],
                [S * 0.78, S * 0.6],
                [S * 0.86, S * 1.15],
                [S * 0.46, S * 1.72],
                [S * 0.92, S * 1.8],
                [0, S * 2.05],
              ],
              around: [9, 6, 4][detail],
              ink: (row, _a, up) =>
                row > 2 ? blend(dark, green, row === 5 ? 0.7 : 0.1) : blend(dark, green, 0.55 + 0.45 * up),
            });
          }
          /* 脚下的叶子：边上一浪一浪的缺刻 */
          const tufts = detail === 2 ? 3 : 5;
          for (let k = 0; k < tufts; k++) {
            const a = turn + (k / tufts) * 6.2832 + 0.4,
              d = W * (k ? 0.5 : 0.1);
            whorl(
              l.leafy,
              {
                at: new T.Vector3(Math.cos(a) * d, 0.01, Math.sin(a) * d),
                dir: new T.Vector3(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(),
                lit: 0.5 + 0.1 * (k % 3),
                size: 0.18 * r.of(0.9, 1.15) * (detail === 2 ? 1.2 : 1),
                seed: i * 31 + k,
              },
              {
                shape: {
                  outline: (t) =>
                    Math.sin(Math.PI * Math.min(1, 0.05 + 0.93 * t)) ** 0.6 *
                    (0.7 + 0.3 * Math.abs(Math.sin(t * 9.6)) ** 0.7),
                  length: 1,
                  half: 0.33,
                  rise: -0.28,
                  curl: 0.16,
                  cup: 0.2,
                  rows: [9, 5, 0][detail],
                  fold: 0.06,
                },
                leaves: 4,
                open: 0.42,
                ink,
                puff: UP,
                soft: true,
                sway: 0.8,
              },
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) => settle(site, { kinds: BEDS, span: 0.32, foot: 0.1, dark: 0.35 }),
};

export default rooted(poppy, { tall: 0.83, bare: 0.08 });
