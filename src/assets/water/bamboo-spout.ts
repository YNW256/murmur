import * as T from "three";
import { dice, lump, place, type Lump } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { wraps, stand } from "../scenes/common";
import { hew, hull, dome, moved, rockInkOf, rockInks, rockLook } from "../stones/rock";
import { coverKnob, growKnob, growOn } from "../stones/traits";
import { bamboo, BAMBOO, bowl, BOWLS, trickle } from "./bowl";
import type { WoodInk } from "../../engine/kit/limb";

const KINDS = 4,
  /** 竹筒的转轴离地多高、离水钵的中心多远 */ PIVOT = 0.36,
  BACK = -0.34,
  /** 竹筒从轴往前伸多长、往后多长 */ FORE = 0.3,
  AFT = 0.2;
const GREENS: [string, string, string][] = [
  [BAMBOO.base, BAMBOO.light, BAMBOO.shade],
  [BAMBOO.base, BAMBOO.light, BAMBOO.shade],
  ["#c2a86c", "#e6d199", "#8d7a52"],
  ["#8cab6b", "#bcd294", "#5f7f56"],
];
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const inkOf = (v: Values): WoodInk => ({
  base: str(v, "bamboo"),
  light: str(v, "bambooLight"),
  shade: str(v, "bambooShade"),
});
/** 能翘的那只竹筒，原点在转轴上，长的方向是 x。空的时候尾巴着地，头翘着接水 */
const tube = (v: Values): Piece => ({
  key: `spout-tube|${JSON.stringify([v.fat, inkOf(v)])}`,
  make(detail) {
    const l = lump();
    bamboo(l.solid, vec(-AFT, 0, 0), vec(FORE, 0, 0), {
      r: num(v, "fat"),
      colours: inkOf(v),
      seed: 3,
      detail,
    });
    return l;
  },
});
/** 不动的那些：水钵、架子、送水的细竹管、水、脚边的石头 */
const rest = (v: Values, i: number): Piece => ({
  key: `spout-rest|${i}|${JSON.stringify(v)}`,
  make(detail: Detail) {
    const l: Lump = lump(),
      r = dice(i * 131 + 7),
      c = rockInkOf(v),
      green = inkOf(v),
      fat = num(v, "fat"),
      H = num(v, "tall"),
      deer = str(v, "kind") === "deer",
      R = 0.2,
      y = bowl(l, {
        kind: str(v, "bowl"),
        R,
        H,
        hole: R * 0.68,
        stone: c,
        water: str(v, "water"),
        cover: num(v, "cover"),
        seed: i + 5,
        detail,
      }),
      rope = (at: T.Vector3, q: number, m = new T.Matrix4()) =>
        wraps(l.solid, {
          m: new T.Matrix4().makeTranslation(at).multiply(m),
          r: q,
          thick: 0.012,
          count: 3,
          seed: i + 3,
          detail,
        });
    if (deer) {
      /* 两根短竹桩夹着竹筒，中间一根轴 */
      for (const s of [-1, 1])
        bamboo(l.solid, vec(BACK, -0.1, s * (fat + 0.022)), vec(BACK, PIVOT + 0.075, s * (fat + 0.022)), {
          r: 0.0175,
          colours: green,
          seed: 7 + s,
          detail,
        });
      bamboo(l.solid, vec(BACK, PIVOT, -(fat + 0.05)), vec(BACK, PIVOT, fat + 0.05), {
        r: 0.0085,
        colours: green,
        seed: 11,
        detail: detail === 0 ? 1 : detail,
      });
      /* 送水的管子：一根高竹桩，上头横着伸出一截细管，水落进竹筒的头里 */
      const top = PIVOT + 0.34,
        x = BACK - 0.03,
        z = -0.17;
      bamboo(l.solid, vec(x, -0.1, z), vec(x, top + 0.05, z), { r: 0.026, colours: green, seed: 5, detail });
      bamboo(l.solid, vec(x - 0.05, top - 0.02, z - 0.02), vec(BACK + 0.17, top - 0.05, 0), {
        r: 0.0165,
        colours: green,
        seed: 9,
        detail,
      });
      rope(vec(x, top - 0.02, z), 0.027);
      trickle(
        l.solid,
        vec(BACK + 0.18, top - 0.056, 0),
        vec(BACK + 0.205, PIVOT + 0.075, 0),
        0.0075,
        str(v, "water"),
        detail,
      );
    } else {
      /* 直接流进钵里：粗竹筒搁在叉架上，一路斜下来 */
      const top = H + 0.26,
        a = vec(BACK - 0.16, top + 0.075, 0),
        b = vec(-0.07, top - 0.03, 0);
      bamboo(l.solid, a, b, { r: fat * 0.86, colours: green, seed: 4, detail });
      for (const s of [-1, 1])
        bamboo(l.solid, vec(BACK + 0.02, -0.1, s * 0.12), vec(BACK + 0.02, top + 0.1, -s * 0.045), {
          r: 0.0165,
          colours: green,
          seed: 7 + s,
          detail,
        });
      rope(vec(BACK + 0.02, top + 0.005, 0), 0.034);
      trickle(l.solid, vec(-0.065, top - 0.045, 0), vec(0.0, y, 0), fat * 0.34, str(v, "water"), detail);
    }
    /* 竹筒尾巴底下垫一块石头，“咚”的一声就是敲在它上面；别处再散两三块 */
    for (let k = 0; k < num(v, "pals"); k++) {
      const [x, z] = [
          [BACK - AFT + 0.02, 0.01],
          [0.22, 0.17],
          [-0.1, 0.27],
          [0.08, -0.29],
          [BACK + 0.06, -0.3],
        ][k],
        q = k ? r.of(0.06, 0.1) : 0.08,
        h = k ? q * r.of(0.9, 1.3) : 0.11,
        b = moved(
          hull({
            size: [q, h, q * 0.85],
            profile: dome(2.6, 0.5),
            cuts: detail === 2 ? 9 : 16,
            uneven: 0.4,
            chips: detail === 2 ? 0 : 3,
            seed: i * 17 + k,
          }),
          place([x, 0, z], r() * 6),
        );
      hew(b, rockLook(c, { height: h, seed: i * 3 + k }), l.solid);
      if (k === 2 || (k === 1 && num(v, "pals") < 3))
        growOn(l, str(v, "grow"), b, { seed: i, detail, k: 0.85, off: 0.1 });
    }
    return l;
  },
});
/** 竹水槽：竹管接来一股细水，落进石钵。惊鹿那种，竹筒装满了就一翘，“咚”地敲一声 */
export const bambooSpout: Asset = {
  id: "bamboo-spout",
  name: "竹水槽",
  group: "water",
  place: "point",
  span: 0.42,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "哪一种",
      at: "deer",
      options: [
        ["deer", "惊鹿"],
        ["pipe", "引水筒"],
      ],
      roam: ["deer", "pipe"],
    },
    {
      t: "sel",
      key: "bowl",
      name: "什么钵",
      at: "rock",
      options: BOWLS,
      roam: ["rock", "round", "square", "rock", "lotus", "square", "round", "lotus"],
    },
    {
      t: "num",
      key: "tall",
      name: "钵多高",
      min: 0.1,
      max: 0.34,
      step: 0.01,
      at: 0.19,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.15, 0.25],
    },
    {
      t: "num",
      key: "fat",
      name: "竹筒多粗",
      min: 0.025,
      max: 0.07,
      step: 0.001,
      at: 0.043,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.036, 0.052],
    },
    { t: "num", key: "tip", name: "往哪边翘", min: -1, max: 1, step: 0.05, at: 0.7, d: 2, roam: [0.3, 1] },
    { t: "num", key: "pals", name: "旁边几块小的", min: 1, max: 5, step: 1, at: 4, d: 0, roam: [2, 5] },
    coverKnob(0.6, -0.1, 0.25),
    growKnob(["none", "fern", "tuft", "bloom"], ["fern", "fern", "tuft", "bloom", "none"]),
    ...(
      [
        ["bamboo", "竹子"],
        ["bambooLight", "竹子的亮处"],
        ["bambooShade", "竹子的暗处"],
      ] as const
    ).map(([key, name], i) => ({
      t: "col" as const,
      key,
      name,
      at: GREENS[0][i],
      roam: GREENS.map((g) => g[i]),
      tie: "bamboo",
    })),
    { t: "col", key: "water", name: "水", at: "#8bbcc2" },
    ...rockInks(undefined, ["warm", "warm", "blue", "pale", "dark"]),
  ],
  rock: { mud: 0.7 },
  sown: { many: 1.3, tall: 1 },
  staging: { as: ["near", "hero"], mood: ["east", "garden"], wide: 0.45 },
  pieces: (v) => {
    /* 翘多少只管摆，不用重造 */
    const { tip: _, ...same } = v;
    return [...Array.from({ length: KINDS }, (_, i) => rest(same, i)), tube(v)];
  },
  lay(site, v) {
    const r = dice(site.seed * 63 + 11),
      deer = str(v, "kind") === "deer",
      puts: Put[] = [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.98, 1.03) }];
    if (deer)
      puts.push({
        piece: KINDS,
        m: place([BACK, PIVOT, 0], 0, 1, 0, 0.42 * num(v, "tip")),
        part: true,
        joint: "tip",
        room: FORE,
      });
    return stand(site, 0.42, {
      puts,
      feet: [
        { x: 0, z: 0, rx: 0.21, rz: 0.21, bare: 0.09, trim: 0.6, dark: 0.5 },
        { x: BACK - 0.02, z: -0.04, rx: 0.2, rz: 0.17, bare: 0.07, trim: 0.6, dark: 0.35 },
      ],
      blocks: [
        { t: "post", x: 0, z: 0, r: 0.2, top: num(v, "tall") },
        { t: "post", x: BACK, z: -0.05, r: 0.09, top: PIVOT },
      ],
    });
  },
};

export default bambooSpout;
