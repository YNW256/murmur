import * as T from "three";
import { blend, dice, ink as dye, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { eyeball } from "./blade";
import { dyes, GREENS, inkKnobs, kinds, settle } from "./common";
import { egg, petals, spun } from "./petals";
import { bodyPair, roundFoot, roundKnobs } from "./round-bush";

/**
 * 一朵山茶：圆瓣一圈压一圈，铺得平平的，像叠起来的小碟子。
 * full 是重瓣：0 只有两圈瓣，中间一大撮黄蕊；1 一直叠到花心
 */
const flower = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    full: boolean;
    petal: T.Color;
    heart: T.Color;
    detail: Detail;
    hub: T.Vector3;
    luck: number;
    seed: number;
    sway?: number;
  },
) => {
  const S = o.size,
    far = o.detail === 2,
    both = { at: o.at, dir: o.dir, hub: o.hub, luck: o.luck, sway: o.sway ?? 0.7, lift: 0.4 } as const,
    pale = smooth(0.42, 0.72, o.petal.g),
    deep = blend(o.petal, blend(dye("#8c2742"), dye("#d9a36a"), pale), 0.34),
    light = blend(o.petal, dye("#fff3ea"), 0.4),
    /* 几片、铺多远、多高、多宽、多亮 */
    rings: [number, number, number, number, number][] = far
      ? [[6, 1, 0.2, 0.6, 0.6]]
      : o.full
        ? [
            [7, 1, 0.14, 0.52, 0.35],
            [6, 0.74, 0.27, 0.44, 0.6],
            [5, 0.48, 0.38, 0.34, 0.85],
            [3, 0.26, 0.48, 0.24, 1],
          ]
        : [
            [6, 1, 0.22, 0.6, 0.5],
            [5, 0.82, 0.36, 0.54, 0.8],
          ];
  rings.forEach(([count, out, high, wide, tone], k) =>
    petals(into, {
      ...both,
      turn: o.seed * 1.9 + k * 0.5,
      count,
      side: (t) => [
        S * out * (0.08 + 0.92 * t ** 0.9),
        S * high * (0.4 + 0.6 * Math.sin(Math.min(1.7, t * 1.9))),
      ],
      wide: (t) => S * wide * Math.sin(Math.PI * Math.min(1, 0.1 + 0.72 * t)) ** 0.62,
      wrap: 0.35,
      cup: 0.1,
      ink: (t) =>
        blend(blend(deep, o.petal, smooth(0, 0.6, t)), light, smooth(0.55, 1, t) * (0.25 + 0.55 * tone)),
      rows: far ? 2 : 3,
      cols: 2,
      loose: 0.12,
      own: 0.42,
      seed: o.seed + k,
    }),
  );
  if (o.full && !far) return;
  /* 一撮黄蕊 */
  eyeball(into, {
    ...both,
    at: o.at.clone().addScaledVector(o.dir, S * 0.1),
    size: S * 0.26,
    high: 1.1,
    colour: far && o.full ? light : blend(o.heart, dye("#fff2b0"), 0.2),
    round: [9, 6, 4][o.detail],
  });
};

const body = roundKnobs(
    { wide: 0.42, high: 1.35, lobes: 4, lumpy: 0.5, leaf: 1 },
    { wide: [0.34, 0.48], high: [1.05, 1.7], lobes: [2, 6], lumpy: [0.25, 0.85], leaf: [0.95, 1.25] },
  ),
  shown = ["wide", "high", "lobes", "lumpy", "leaf"];
/** 山茶：深绿发亮的厚叶子，叠碟子一样的大花嵌在叶间，整朵整朵地落在脚边 */
export const camellia: Asset = {
  id: "camellia",
  name: "山茶",
  group: "shrub",
  place: "point",
  span: 0.42,
  looks: 6,
  styles: [
    { name: "小树形", values: { bare: 0.36, wide: 0.34, high: 1.1, lobes: 3 }, wild: 3 },
    { name: "单瓣", values: { full: false, bloom: 1.1 }, wild: 67.5 },
  ],
  plain: 29.5,
  staging: { as: ["far", "flower", "pair"], mood: ["east", "garden", "winter", "town"], wide: 0.46, most: 3 },
  habit: {
    give: 4,
    hz: 1.6,
    hush: 0.14,
    rustle: 0.9,
    soft: true,
    bloom: true,
    wood: { flex: 0.1, hz: 3.8, hush: 0.24, take: 0.4, shape: 1.1 },
    litter: [
      { kind: "petal", many: 4, size: 0.055, inks: (v) => [str(v, "petal")] },
      { kind: "leaf", many: 1, size: 0.07, inks: (v) => [str(v, "main")] },
    ],
  },
  knobs: [
    slider("blooms", "几朵花", 0, 24, 11, { step: 1, d: 0, roam: [6, 12] }),
    slider("bloom", "花多大", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.25] }),
    slider("buds", "几个花苞", 0, 12, 4, { step: 1, d: 0, roam: [1, 8] }),
    slider("fallen", "脚边落几朵", 0, 10, 2, { step: 1, d: 0, roam: [0, 5] }),
    { t: "tog", key: "full", name: "重瓣", at: true },
    ...dyes(
      "bloom",
      [
        ["petal", "花"],
        ["heart", "花蕊"],
      ],
      ["#dc5a68", "#f4cc5c"],
      [
        /* 粉、白、淡黄、桃粉 */
        ["#f3a7b6", "#f4cc5c"],
        ["#fbf2e8", "#f3c653"],
        ["#f8e7a8", "#eab24a"],
        ["#ea7f8f", "#f6d676"],
      ],
    ),
    ...body.filter((k) => shown.includes(k.key)),
    slider("bare", "露出多高的枝干", 0, 0.6, 0, { step: 0.02, u: "米" }),
    ...inkKnobs({ deep: "#2b6b55", main: "#4a8c5f", light: "#86bd72" }, [GREENS.dark]),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `camellia|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const whole = {
            ...Object.fromEntries(body.map((k) => [k.key, k.at])),
            thick: 0.62,
            stars: 0.6,
            plump: 0.9,
            ...v,
          },
          /* 花的位置三级都照最细那一级的叶子定，换级时才不会跳 */
          { l, body: at0 } = bodyPair(whole, i + 81, detail),
          r = dice(i * 241 + 83),
          size = 0.074 * num(v, "bloom"),
          n = num(v, "blooms"),
          petal = dye(str(v, "petal")),
          heart = dye(str(v, "heart")),
          put: T.Vector3[] = [];
        at0.around(n + num(v, "buds"), 0.02, i * 31 + 9).forEach((out, k) => {
          const bud = (k * 0.618) % 1 >= n / Math.max(1, n + num(v, "buds")),
            root = at0.sit(out, size * 0.8),
            dir = out
              .clone()
              .add(new T.Vector3(r.of(-0.15, 0.15), 0.22, r.of(-0.15, 0.15)))
              .normalize();
          if (put.some((q) => q.distanceTo(root) < size * 1.6)) return;
          put.push(root);
          if (bud) {
            const S = size * 0.4;
            spun(l.leafy, {
              at: root.clone().addScaledVector(out, -S * 0.3),
              dir,
              hub: root,
              sway: 0.7,
              luck: r(),
              line: egg(S * 2.1, S * 0.82, detail === 2 ? 2 : 5, 0.45),
              around: [8, 6, 4][detail],
              ink: (row, _a, y) =>
                row < (detail === 2 ? 1 : 3)
                  ? blend(dye(str(v, "main")), dye(str(v, "light")), 0.35 + 0.4 * Math.max(0, y))
                  : blend(petal, dye("#fff0ea"), 0.1 + 0.2 * Math.max(0, y)),
            });
            return;
          }
          flower(l.leafy, {
            at: root.clone().addScaledVector(out, size * 0.12 + (detail === 2 ? 0.03 : 0)),
            dir,
            size: size * r.of(0.86, 1.12),
            full: v.full === true,
            petal,
            heart,
            detail,
            hub: root,
            luck: r(),
            seed: i * 23 + k,
          });
        });
        /* 山茶是整朵落的：几朵仰面躺在土上 */
        if (detail < 2)
          for (let k = 0; k < num(v, "fallen"); k++) {
            const r = dice(i * 241 + k * 7 + 600),
              a = r() * 6.283,
              d = num(v, "wide") * r.of(1.02, 1.36),
              at = new T.Vector3(Math.cos(a) * d, 0.014, Math.sin(a) * d);
            flower(l.leafy, {
              at,
              dir: new T.Vector3(r.of(-0.2, 0.2), 1, r.of(-0.2, 0.2)).normalize(),
              size: size * 0.8,
              full: v.full === true,
              petal: petal.clone().multiplyScalar(0.96),
              heart,
              detail: 1,
              hub: at,
              sway: 0,
              luck: 0,
              seed: i * 5 + k,
            });
          }
        return l;
      },
    })),
  lay: (site, v) => settle(site, { ...roundFoot(v), span: 0.42 }),
};

export default camellia;
