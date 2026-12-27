/** 摆件的数对上小图。数的名字是大白话（“叶子多大”“屋顶多陡”），按名字里的词去找是哪个部位、怎么变 */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  blade,
  bush,
  ease,
  f,
  flower,
  inside,
  kinds,
  land,
  leaf,
  many,
  mix,
  spin,
  tones,
  turf,
  zoom,
  type Art,
} from "./kit";

import { waterKnobs } from "./item";
import * as p from "./parts";
import { bushArt } from "./ground-shrub";
import {
  stakes,
  rails,
  trellis,
  pile,
  flags,
  bricks,
  boards,
  varied,
  deepBush,
  bigLeaf,
  cherry,
  furrow,
  washing,
  grapes,
  bulbs,
} from "./bits";
import { bark, slab } from "./timber";
import { brook } from "./knobs-brook";
import { build, buildPicks } from "./knobs-build";
import { camp } from "./knobs-camp";
import { campPicks } from "./knobs-camp-picks";
import { doorPicks, doors } from "./knobs-door";
import { facade } from "./knobs-facade";
import { feels } from "./knobs-feel";
import { festive } from "./knobs-festive";
import { flora } from "./knobs-flora";
import { garden } from "./knobs-garden";
import { foot, footPicks } from "./knobs-foot";
import { ground } from "./knobs-ground";
import { lampRules } from "./knobs-lamps";
import { long, longPicks } from "./knobs-long";
import { lotPicks, lots } from "./knobs-lot";
import { odds } from "./knobs-odds";
import { homePicks, homes } from "./knobs-homes";
import { outbuild } from "./knobs-outbuild";
import { plants } from "./knobs-plants";
import { props, propPicks } from "./knobs-props";
import { rockPicks, rocks } from "./knobs-rocks";
import { shrubs as bushes } from "./knobs-shrubs";
import { shore } from "./knobs-shore";
import { stuff } from "./knobs-stuff";
import { grove, grovePicks } from "./knobs-grove";
import { trees } from "./knobs-trees";
import { capPicks, walls } from "./knobs-wall";
import { wholes } from "./knobs-whole";
import { yard, yardPicks } from "./knobs-yard";
import { GOLD, GREEN, RUST, blend, roundish } from "./trees";
import { grass, measured, night, paper, pumpkin, sky, soil, type Pick, type Rule, mute, on } from "./stage";

const { K, moss, heap, flames, tent } = p;
const Y = 56;

/* ---------- 每样东西自己的样子，用来画“多高、多宽、多大、多歪” ---------- */

/* ---------- 名字 → 小图。从上往下，先对上的算数 ---------- */
const RULES: Rule[] = [
  ...waterKnobs,
  ...feels,
  ...lots,
  /* 各样东西自己的，排在通用的前面 */
  ...homes,
  ...stuff,
  ...camp,
  ...wholes,
  ...festive,
  ...lampRules,
  ...bushes,
  /* 新添的花木，和老花草新添的那几根 */
  ...garden,
  ...flora,
  ...shore,
  ...brook,
  ...ground,
  ...odds,
  ...rocks,
  ...long,
  ...grove,
  ...trees,
  ...plants,
  ...props,
  ...yard,
  ...facade,
  ...outbuild,
  ...build,
  ...walls,
  ...doors,
  ...foot,
  /* 密叶灌木自己的一套。第三项把前半段的差别拉开一点 */
  ...(
    [
      ["展开", "spread"],
      ["枝条高度", "stem"],
      ["疏密", "full"],
      ["叶片大小", "leaf"],
      ["叶片宽窄", "plump"],
      ["成片深浅", "vary", 0.6],
      ["逐片深浅", "speck", 0.5],
      ["色相变化", "hue", 0.4],
      ["叶片避让", "apart"],
    ] as [string, string, number?][]
  ).map(([name, key, bend = 0]): Rule => {
    const [tone, draw] = bushArt[key],
      at = (t: number) => t * (1 + bend * (1 - t));
    return [
      new RegExp(`^${name}$`),
      /* 色相那张按度数画，拉到头是 54 度 */
      [tone, (t) => draw(at(t), at(t) * 54)],
      /dense-bush/,
    ];
  }),
  /* 篝火、南瓜、菜地、帐篷、晾衣绳、葡萄、灯串、旗子 */
  [/几片火苗/, sky((t) => flames(L(2, 7, t), 1))],
  [/^火多高/, sky((t) => measured(flames(5, L(0.45, 1.35, t)), L(34, 2, t)))],
  [/几根柴/, sky((t) => flames(3, 0.7, L(2, 8, t)))],
  [
    /几块石头/,
    grass(
      (t) =>
        many(L(5, 13, t), (i) =>
          p.rock(
            32 + Math.cos((i / Math.ceil(L(5, 13, t))) * 6.283) * 22,
            40 + Math.sin((i / Math.ceil(L(5, 13, t))) * 6.283) * 15,
            11,
            9,
            i % 2 > 0,
            0.7,
            i,
          ),
        ) + G(flames(4, 0.7), "translate(9.6 -2) scale(.7)"),
    ),
    /campfire/,
  ],
  [
    /火圈/,
    grass(
      (t) =>
        zoom(
          many(9, (i) =>
            p.rock(
              32 + Math.cos((i / 9) * 6.283) * 22,
              42 + Math.sin((i / 9) * 6.283) * 15,
              12,
              10,
              i % 2 > 0,
              0.7,
              i,
            ),
          ),
          L(0.5, 1.1, t),
          32,
          40,
        ) + G(flames(4, 0.7), "translate(9.6 -2) scale(.7)"),
    ),
  ],
  [/几瓣/, sky((t) => pumpkin(32, 1, L(4, 11, t)))],
  [/最大的多大/, sky((t) => pumpkin(28, L(0.55, 1.15, t)) + pumpkin(53, 0.4))],
  [
    /^几个$/,
    sky((t) =>
      many(L(1, 5, t), (i, _, g) => pumpkin([30, 53, 11, 43, 20][i], [0.72, 0.46, 0.42, 0.34, 0.3][i] * g)),
    ),
    /pumpkin/,
  ],
  [/几垄/, soil((t) => many(L(1, 5, t), (i, _, g) => furrow(10 + i * 12, g)))],
  [/一垄多长/, soil((t) => zoom([14, 32, 50].map((y) => furrow(y, 1)).join(""), L(0.4, 1.05, t), 32, 32, 1))],
  [
    /一垄多宽|垄多高/,
    soil((t) => [16, 44].map((y) => zoom(furrow(y, 1), 1, 32, y, L(0.6, 1.9, t))).join("")),
  ],
  [
    /种卷心菜/,
    soil(
      (t) =>
        furrow(40, 1, 0) +
        G(
          zoom(bush(32, 46, 19, { light: "#d5ecae", mid: "#a9d58d", dark: "#6fae74" }), 1, 32, 46, 0.92),
          "",
          L(0.25, 1, t),
        ),
    ),
  ],
  [
    /种胡萝卜/,
    soil(
      (t) =>
        furrow(48, 1, 0) +
        G(
          [18, 34, 50]
            .map(
              (x) =>
                leaf(x, 38, 15, 3.4, -112) +
                leaf(x, 38, 16, 3.4, -68, C.grassL, C.grass) +
                leaf(x, 38, 17, 3.4, -90) +
                P(`M${x - 6} 38Q${x} 33 ${x + 6} 38L${x + 1.4} 54Q${x} 56.5 ${x - 1.4} 54Z`, "#ee8b4a"),
            )
            .join(""),
          "",
          L(0.25, 1, t),
        ),
    ),
  ],
  [
    /种番茄/,
    sky(
      (t) =>
        trellis(3, 0.4) +
        G(
          leaf(32, 30, 15, 6, 160) +
            leaf(34, 40, 15, 6, 20) +
            cherry(26, 36, 5.6) +
            cherry(39, 32, 5) +
            cherry(34, 48, 6),
          "",
          L(0.25, 1, t),
        ),
    ),
  ],
  [/种南瓜/, sky((t) => G(pumpkin(32, 0.9), "", L(0.25, 1, t)))],
  [/几道条纹/, sky((t) => tent(Math.round(L(0, 9, t)), 0.5))],
  [/几块布/, sky((t) => washing(L(1, 6, t), 1))],
  [/布多大/, sky((t) => washing(3, L(0.5, 1.4, t)))],
  [/葡萄多大/, paper((t) => grapes(32, 14, L(0.55, 1.25, t)))],
  [/一段几盏灯/, night((t) => bulbs(L(2, 9, t), 1))],
  [/灯有几种颜色/, night((t) => bulbs(7, Math.round(L(1, 5, t))))],
  [
    /小旗/,
    sky(
      (t) =>
        S("M22 57V10", K.woodD, 3.4) +
        spin(P("M23.5 11H50L43 19.500L50 28H23.500Z", "#e4705c"), L(88, 0, t), 22, 20),
    ),
  ],
  [
    /几道刻度/,
    paper(
      (t) =>
        O(32, 32, 26, K.stone) +
        O(31, 31, 23, K.stoneL) +
        many(L(4, 12, t), (i) => {
          const a = (i / Math.ceil(L(4, 12, t))) * 6.283;
          return S(
            `M${f(31 + Math.cos(a) * 15)} ${f(31 + Math.sin(a) * 15)}L${f(31 + Math.cos(a) * 20)} ${f(31 + Math.sin(a) * 20)}`,
            K.stoneX,
            2.4,
          );
        }) +
        S("M31 31V17", K.woodD, 3),
    ),
  ],
  [
    /水多满/,
    sky(
      (t) =>
        P("M8 30H56Q54 48 40 50V56H24V50Q10 48 8 30Z", K.stone) +
        P(
          `M${f(L(16, 11, t))} ${f(L(42, 33, t))}H${f(L(48, 53, t))}Q50 46 32 46.500T${f(L(16, 11, t))} ${f(L(42, 33, t))}Z`,
          K.water,
        ) +
        B(6, 27, 52, 5, 2.4, K.stoneL),
    ),
  ],
  [
    /几股水/,
    sky(
      (t) =>
        B(8, 46, 48, 11, 4, K.stone) +
        O(32, 47, 22, K.water, 4) +
        B(28, 26, 8, 20, 2, K.stoneD) +
        O(32, 26, 12, K.stoneL, 3.4) +
        many(L(1, 6, t), (i, _, g) =>
          S(
            `M32 25Q${[20, 44, 26, 38, 14, 50][i]} ${10 + (i % 3) * 3} ${[14, 50, 22, 42, 9, 55][i]} 45`,
            i % 2 ? K.waterL : K.foam,
            2.4 * g,
          ),
        ),
    ),
  ],
  [
    /几片花瓣/,
    paper(
      (t) =>
        many(Math.round(L(7, 20, t)), (i) =>
          leaf(
            32,
            32,
            26,
            L(6.5, 3.6, t),
            i * (360 / Math.round(L(7, 20, t))),
            i % 2 ? "#f9cb4a" : "#ffdc70",
            "#e9a935",
            false,
          ),
        ) +
        O(32, 32, 9.5, "#7a4a2c") +
        O(32, 32, 6, "#9a6239"),
    ),
    /sunflower/,
  ],
  [
    /几片花瓣/,
    paper((t) => flower(32, 32, 25, { ...kinds.white, n: Math.round(L(5, 16, t)), wide: L(1, 0.62, t) })),
  ],
  [/几朵花/, sky((t) => p.tulipsOf(L(1, 6, t))), /tulip/],
  [/花多大/, paper((t) => p.tulipOf(32, 54, L(8, 21, t))), /tulip/],
  [
    /几朵花/,
    sky((t) =>
      many(L(1, 7, t), (i, _, g) => {
        const x = [32, 16, 48, 24, 41, 9, 56][i],
          y = [22, 30, 29, 16, 15, 40, 41][i];
        return (
          S(`M32 57Q${(32 + x) / 2} 44 ${x} ${y}`, C.grassD, 2) +
          flower(x, y, 8 * g, { ...kinds.white, n: 9, elev: 60 })
        );
      }),
    ),
    /daisy/,
  ],
  [/花多大/, paper((t) => flower(32, 32, L(10, 26, t), { ...kinds.white, n: 9 })), /daisy/],
  [
    /几棵/,
    sky((t) =>
      many(L(1, 4, t), (i, _, g) =>
        G(
          p.sunflowerOf(),
          `translate(${[32, 15, 49, 41][i] - 32 * 0.7 * g} ${57 - 57 * 0.7 * g * [1, 0.86, 0.9, 0.7][i]}) scale(${0.7 * g} ${0.7 * g * [1, 0.86, 0.9, 0.7][i]})`,
        ),
      ),
    ),
    /sunflower/,
  ],
  /* 一种花自己的 */
  [/花开几成/, sky((t) => p.tulipsOf(3, t))],
  [/第二种颜色占/, sky((t) => p.tulipsOf(4, 0.3, t)), /tulip/],
  [/第二种颜色/, sky((t) => p.pomsOf(5, 8.4, 9, t))],
  [/几根花穗/, sky((t) => p.spikesOf(L(1, 9, t)))],
  [/花穗多长/, sky((t) => p.spikesOf(3, L(0.4, 1.7, t)))],
  [/花穗多胖/, sky((t) => p.spikesOf(3, 1, L(0.6, 1.9, t)))],
  [/几个花球/, sky((t) => p.pomsOf(L(1, 6, t)))],
  [/花球多大/, sky((t) => p.pomsOf(2, L(6, 14, t)))],
  [/一球几朵/, paper((t) => p.pomOf(32, 32, 23, Math.round(L(5, 26, t))))],
  [/花盘/, sky((t) => zoom(p.sunflowerOf(t), 1.2, 32, 40))],
  [/低头/, sky((t) => p.sunflowerOf(0.5, t))],
  [/往上兜/, paper((t) => flower(32, 38, 23, { ...kinds.white, n: 9, elev: 40, cup: L(-0.15, 0.9, t) }))],
  [
    /几块碎的/,
    sky(
      (t) =>
        p.rock(26, Y, 20, 38) +
        many(t * 5, (i, _, g) => p.rock([44, 54, 12, 38, 58][i], 58, 11 * g, 8 * g, i % 2 > 0, 0.8, i)),
    ),
  ],
  [
    /多弯/,
    grass(
      (t) =>
        S(`M10 ${f(L(32, 46, t))}Q32 ${f(L(32, 2, t))} 54 ${f(L(32, 46, t))}`, C.soilL, 22) +
        S(`M10 ${f(L(32, 46, t))}Q32 ${f(L(32, 2, t))} 54 ${f(L(32, 46, t))}`, K.water, 16) +
        S(`M16 ${f(L(32, 39, t))}Q32 ${f(L(32, 8, t))} 46 ${f(L(32, 37, t))}`, K.waterL, 2),
    ),
    /pond|stream/,
  ],
  [
    /几股细/,
    sky(
      (t) =>
        p.fallOf(0.6, 0.85, 4) +
        many(t * 4, (i, _, g) => S(`M${[19, 45, 14, 50][i]} 26V${f(26 + 23 * g)}`, K.waterL, 2.6)),
    ),
  ],
  [
    /木板多厚/,
    [
      "sky",
      (t) =>
        p.bridgeOf(0.05, 0) +
        B(4, 40, 56, L(2, 11, t), 1.6, K.woodL) +
        B(4, 40 + L(2, 11, t) * 0.6, 56, L(2, 11, t) * 0.4, 1.2, K.woodD),
    ],
  ],
  [
    /几朵一簇/,
    paper(
      (t) =>
        leaf(32, 50, 26, 8, -150, C.grassD, C.grassX) +
        leaf(32, 50, 26, 8, -30, C.grass, C.grassD) +
        many(L(1, 5, t), (i, _, g) =>
          flower([32, 21, 43, 25, 41][i], [32, 40, 39, 23, 22][i], 9.6 * g, i % 2 ? kinds.white : kinds.pink),
        ),
    ),
  ],
  [/几条边/, paper((t) => p.gem(32, 32, 23, L(5, 11, t)))],
  [
    /隔多远/,
    grass(
      (t) =>
        P("M26-4H68V68H26Z", C.soil) +
        many(L(8, 3.4, t), (i) => p.slab(23, 5 + i * L(8.4, 20, t), 5.6, 4.6, i, i % 2 ? K.stone : K.stoneL)),
    ),
    /curb/,
  ],
  [/板多宽/, soil((t) => boards(L(11, 4, t), 0.3)), /board|bridge/],
  /* 灯 */
  [/灯.*多亮|多亮/, night((t) => p.halo(32, 30, 30, t) + zoom(p.paperOf(t), 0.86, 32, 32))],
  [
    /照多远/,
    night(
      (t) =>
        p.halo(32, 28, L(10, 34, t), 1) +
        zoom(p.paperOf(1), 0.62, 32, 28) +
        O(32, 58, L(8, 30, t), K.glow, 4, 0.4),
    ),
  ],
  [/竹骨/, paper((t) => p.paperOf(1, L(2, 9, t)))],
  [
    /提手/,
    paper(
      (t) =>
        mute(zoom(p.paperOf(1, 5, 1, 0), 0.92, 32, 56), 0.4) +
        on(
          t,
          S("M19 20C17 -4 47 -4 45 20", K.woodD, 5) +
            S("M19.500 19C18 -3.500 46 -3.500 44.500 19", K.woodL, 2.2),
        ),
    ),
  ],
  /* 水 */
  [
    /流多快|流速|水流/,
    grass(
      (t) =>
        P("M14-4H50V68H14Z", K.water) +
        many(
          4,
          (i) =>
            S(`M${19 + i * 8.6} ${f(10 + (i % 2) * 16)}v${f(L(4, 26, t))}`, K.waterL, 3) +
            S(`M${19 + i * 8.6} ${f(44 + (i % 2) * 9)}v${f(L(2, 12, t))}`, K.foam, 2.4, L(0.3, 1, t)),
        ),
    ),
  ],
  [
    /多清|清澈|看得见河底/,
    grass(
      (t) =>
        p.waterOf(24, 19, 0.05, 0.4, 0) +
        [
          [24, 33],
          [38, 38],
          [35, 28],
          [27, 42],
        ]
          .map(([x, y], i) => zoom(p.slab(x, y, 5, 3.6, i), 1))
          .join("") +
        O(32, 34, 21, K.water, 15.5, L(0.96, 0.15, t)),
    ),
  ],
  [
    /水多深|水深/,
    sky(
      (t) =>
        P(`M6 24H58V56H6Z`, C.soil) +
        P(`M11 27H53L${f(L(51, 46, t))} ${f(L(32, 55, t))}H${f(L(13, 18, t))}Z`, mix(K.waterL, K.waterD, t)) +
        S("M12 27H52", K.foam, 2),
      60,
    ),
  ],
  [
    /水面.*低|水位/,
    sky(
      (t) =>
        P("M4 26H20V58H4ZM44 26H60V58H44Z", C.soil) +
        B(4, 23, 16, 5, 2, C.grass) +
        B(44, 23, 16, 5, 2, C.grass) +
        B(20, L(28, 46, t), 24, 30, 0, K.water) +
        S(`M21 ${f(L(28, 46, t))}H43`, K.foam, 2),
      60,
    ),
  ],
  [/岸线|岸.*不齐/, grass((t) => p.waterOf(22, 16, t * 0.26))],
  [
    /(岸|潭|水).*石头(?!多宽|多不齐)/,
    grass(
      (t) =>
        p.waterOf(22, 16) +
        many(t * 7, (i, _, g) =>
          p.rock(
            [12, 50, 30, 20, 42, 9, 55][i],
            [48, 47, 54, 22, 21, 33, 32][i],
            13 * g,
            10 * g,
            i % 2 > 0,
            0.8,
            i,
          ),
        ),
    ),
  ],
  [
    /忽宽忽窄/,
    grass(
      (t) =>
        P(
          `M20-4Q${f(20 - 10 * t)} 14 ${f(20 + 5 * t)} 30T20 68H44Q${f(44 + 9 * t)} 48 ${f(44 - 7 * t)} 30T44-4Z`,
          C.soilL,
        ) +
        P(
          `M23-4Q${f(23 - 10 * t)} 14 ${f(23 + 5 * t)} 30T23 68H41Q${f(41 + 9 * t)} 48 ${f(41 - 7 * t)} 30T41-4Z`,
          K.water,
        ) +
        S("M29 12v9M35 36v10", K.waterL, 2.4),
    ),
  ],
  [
    /潭多大/,
    sky(
      (t) =>
        O(32, 51, L(14, 34, t), C.soilL, L(5, 11, t)) +
        O(32, 51, L(12, 31, t), K.water, L(4, 9.5, t)) +
        zoom(p.fallOf(0.9, 0.8), 0.72, 32, 50),
    ),
  ],
  [/坎多高/, sky((t) => p.fallOf(1, L(0.35, 1.05, t)))],
  [/水多宽/, sky((t) => p.fallOf(L(0.4, 1.5, t), 0.85))],
  /* 桥 */
  [/拱石/, sky((t) => p.archOf(L(4, 13, t)))],
  [/拱圈/, sky((t) => p.archOf(8, 12, L(4, 11, t)))],
  [/拱多高|桥面多高/, ["sky", (t) => p.bridgeOf(L(0.05, 1.15, t))]],
  [
    /木桩露出/,
    [
      "sky",
      (t) =>
        p.bridgeOf(0.1, 0) +
        [9, 25, 39, 55]
          .map(
            (x) =>
              B(x - 2.4, 38 - L(0, 15, t), 4.8, 17 + L(0, 15, t), 2, K.woodD) +
              O(x, 38.5 - L(0, 15, t), 2.4, "#efd0a2", 1.3),
          )
          .join(""),
    ],
  ],
  [
    /木桩多粗/,
    [
      "sky",
      (t) =>
        p.bridgeOf(0.1, 0) +
        many(4, (_, k) => B(L(9, 55, k) - L(1.2, 5, t), 28, L(2.4, 10, t), 27, 2, K.woodD)),
    ],
  ],
  /* 墙和拱 */
  [/爬多少藤|藤/, sky((t) => p.wallOf() + p.vineOn(t))],
  [
    /开多少花/,
    sky(
      (t) =>
        p.wallOf() +
        p.vineOn(1) +
        many(t * 6, (i, _, g) =>
          flower(
            [14, 25, 20, 29, 18, 26][i],
            [44, 38, 29, 25, 52, 17][i],
            5 * g,
            i % 2 ? kinds.white : kinds.pink,
          ),
        ),
    ),
  ],
  [
    /墙头|缺口高低/,
    sky(
      (t) =>
        p.wallOf(3, 2.01, 1.8, 48, 20) +
        many(4, (i) =>
          B(
            9 + i * 12,
            36 - (4 + 13 * R(i + 1) * t),
            11,
            4 + 13 * R(i + 1) * t,
            1.6,
            i % 2 ? K.stone : K.stoneL,
          ),
        ),
    ),
  ],
  [/凸出来/, sky((t) => p.wallOf(3, 4, 1.4, 48, 34, t * 1.8, false))],
  [
    /矮墙/,
    sky(
      (t) =>
        p.archOf(8, 10, 6) +
        B(2, Y - 16 * t, 14, 16 * t, 1.6, K.stone) +
        B(48, Y - 16 * t, 14, 16 * t, 1.6, K.stoneD),
    ),
  ],
  [/门洞/, sky((t) => p.archOf(8, L(8, 18, t), 6)), /arch|wall/],
  [/绳子垂/, sky((t) => stakes(4, 0.2, 1, t * 1.6, 0.9))],
  [/绳.*多高|绑多高/, sky((t) => stakes(4, 0.2, 1, 0.3, L(0.25, 0.98, t)))],
  [/麻绳/, sky((t) => stakes(4, 0.3, t, 0.4, 0.75))],
  [/几道横木/, sky((t) => rails(L(1, 4, t)))],
  [/横木多粗/, sky((t) => rails(2, 0.5, L(0.5, 1.8, t)))],
  [/立柱隔|隔多远/, sky((t) => p.picketsOf(L(7, 3, t), L(0.1, 3.4, t))), /fence|gate/],
  [/高低|不齐/, sky((t) => p.picketsOf(5, 1, t * 1.4)), /fence/],
  [/一起一伏/, sky((t) => p.picketsOf(5, 1, 0, 1, 7, 28, t * 1.4))],
  [/多尖/, sky((t) => p.picketsOf(3, 1.6, 0, t * 1.4, 12, 40)), /fence/],
  [/木条多宽/, sky((t) => p.picketsOf(4, 1, 0, 1, L(4, 11, t)))],
  /* 路 */
  [/缝里冒草|冒.*草/, soil((t) => flags(0.5, 0.6, t))],
  [/缝多宽/, soil((t) => flags(0.5, t))],
  [
    /空当|塞小石/,
    soil(
      (t) =>
        flags(0.9, 1) +
        many(t * 9, (i, _, g) =>
          p.slab(
            [32, 32, 32, 14, 50, 22, 43, 32, 50][i],
            [9, 29, 47, 20, 38, 37, 18, 60, 56][i],
            3.6 * g,
            3 * g,
            i,
          ),
        ),
    ),
  ],
  [/(缺|丢).*几块/, soil((t) => flags(0.5, 0.4, 0, t))],
  [
    /角磨得|磨圆/,
    paper((t) => B(13, 16, 38, 34, L(1.5, 16, t), K.stoneD) + B(12, 13, 38, 33, L(1.5, 16, t), K.stoneL)),
  ],
  [/旧成灰/, soil((t) => boards(5, 0.3, { old: t }))],
  [/钉子/, soil((t) => boards(4, 0.3, { nails: t }))],
  [/长短不齐/, soil((t) => boards(6, 0.3, { ragged: t * 1.4 }))],
  [/摆得多歪|铺得多随意|松动/, soil((t) => boards(6, 0.3, { crook: t })), /board|bridge|plank/],
  [/摆得多歪|松动/, soil((t) => bricks(0.7, 0.3, { loose: t * 1.4 })), /brick/],
  [
    /摆得多歪|随意|左右错开/,
    grass((t) =>
      many(4, (i) =>
        p.slab(32 + (i % 2 ? 11 : -11) * t, 8 + i * 16.5, 11, 6.4, i, K.stone, (R(i + 2) - 0.5) * t * 70),
      ),
    ),
  ],
  [
    /一步多远/,
    grass((t) =>
      many(L(6, 2.6, t), (i) => p.slab(32 + (i % 2 ? 6 : -6), 7 + i * L(10.5, 25, t), 11, 5.4, i)),
    ),
  ],
  [
    /草剪短/,
    sky(
      (t) =>
        p.rock(32, 57, 24, 7) +
        many(6, (i) =>
          blade(
            [8, 14, 20, 45, 51, 57][i],
            58,
            L(26, 7, t) * (0.8 + R(i) * 0.4),
            7,
            (i - 2.5) * 1.4,
            i % 2 ? C.grass : C.grassD,
          ),
        ),
      58,
    ),
  ],
  [
    /露.*土/,
    grass(
      (t) =>
        (t > 0.02 ? turf(32, 33, L(9, 27, t), C.soil, 1.4, 0.1, L(8, 24, t)) : "") +
        p.slab(32, 33, 11, 8.4, 2),
    ),
  ],
  [
    /两头也围上/,
    grass(
      (t) =>
        P("M18 10H46V54H18Z", C.soil) +
        many(5, (i) => p.slab(15, 9 + i * 11.6, 4.4, 4, i) + p.slab(49, 9 + i * 11.6, 4.4, 4, i + 5)) +
        G(
          p.slab(26.5, 7, 4.4, 4, 3) +
            p.slab(38, 7, 4.4, 4, 4) +
            p.slab(26.5, 57, 4.4, 4, 6) +
            p.slab(38, 57, 4.4, 4, 7),
          "",
          t,
        ),
    ),
  ],
  [/几个(大)?面/, paper((t) => p.gem(32, 32, 22, L(5, 12, t)))],
  [
    /碎面多不多|顶上几块碎面/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40) +
        many(t * 5, (i, _, g) =>
          G(
            P("M0-4.5L6 0L1 5L-6 1Z", i % 2 ? K.stoneL : K.stoneX),
            `translate(${[20, 42, 28, 47, 17][i]} ${[36, 40, 46, 30, 46][i]}) scale(${f(g)})`,
          ),
        ),
    ),
  ],
  [
    /大小面的差别|大小差|多不齐/,
    paper((t) =>
      many(6, (i) => {
        const k = 1 + (i % 2 ? 1 : -1) * t * (0.35 + R(i) * 0.25);
        return p.rock(12 + (i % 3) * 20, i < 3 ? 29 : 55, 17 * k, 15 * k, i % 2 > 0, 0.8, i);
      }),
    ),
  ],
  /* 木头面 */
  [/^木纹$/, paper((t) => slab(t, 0.12))],
  [/^磨旧$/, paper((t) => slab(0.3, t))],
  [/^树皮纹路$/, paper((t) => bark(t))],
  /* 石面：磨出来的碎面，挨着棱的几片，一边硬一边淡 */
  [
    /^磨损$/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40, false, 0) +
        (
          [
            ["M21 21L33 29L27 41L13 38Z", K.stoneL, 0.75],
            ["M36 28L50 27L47 37L37 40Z", K.stone, 0.9],
            ["M26 17L38 15L43 21L32 26Z", K.stone, 0.55],
            ["M30 44L42 42L45 52L30 52Z", K.stoneX, 0.6],
            ["M12 42L20 45L18 52L10 51Z", K.stoneD, 0.5],
          ] as const
        )
          .map(([d, c, a], i) => P(d, c, a * ease(t, i * 0.14, 0.44 + i * 0.14)))
          .join(""),
    ),
  ],
  [
    /碎面大小/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40, false, 0) +
        many(L(9, 2.6, t), (i, _, g) =>
          G(
            P("M0-6L7-1L4 6L-5 5L-8-1Z", i % 2 ? K.stoneL : K.stoneX, 0.5),
            `translate(${[22, 43, 33, 47, 16, 27, 39, 28, 48][i]} ${[37, 36, 22, 45, 46, 48, 47, 29, 29][i]}) scale(${f(g * L(0.5, 1.35, t))})`,
          ),
        ),
    ),
  ],
  [
    /^崩口$/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40, false, 0.5) +
        many(t * 4, (i, _, g) =>
          G(
            P("M-4-2L4-2L1 5Z", "#5f5b5a", 0.8),
            `translate(${[34, 25, 45, 32][i]} ${[32, 25, 30, 45][i]}) rotate(${[0, -30, 20, -70][i]}) scale(${f(g)})`,
          ),
        ),
    ),
  ],
  [
    /^排线$/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40, false, 0) +
        G(
          S(
            "M13 38Q21 33 29 33M12 42Q21 37 31 37M12 46Q21 41 30 41M13 50Q21 45 30 45M19 51Q25 48 29 49",
            K.stoneL,
            1.3,
          ) +
            S(
              "M37 31Q44 32 50 30M36 35Q44 36 52 34M35 39Q44 40 53 38M34 43Q44 44 53 42M33 47Q43 48 52 46",
              K.stoneX,
              1.3,
            ),
          "",
          t,
        ),
    ),
  ],
  [
    /^棱线$/,
    paper(
      (t) =>
        p.rock(32, 54, 46, 40, false, 0) +
        S(
          "M21 19L27 23.500M30 27L34 30L39 29M44 28L51 27M33.500 33L32 40",
          K.rim,
          L(0.5, 3.4, t),
          ease(t, 0, 0.3),
        ),
    ),
  ],
  /* 石头埋在土里：土从底下一团一团拱上来，越拉越高 */
  [
    /^沾土$/,
    paper((t) => {
      const h = L(0, 17, t);
      return (
        p.rock(32, 55, 46, 42, false, 0.5) +
        P(
          `M4 60V55H9Q11 ${f(54 - h * 0.7)} 17 ${f(53.5 - h * 0.75)}Q21 ${f(54 - h * 1.15)} 27 ${f(53.5 - h * 0.8)}Q32 ${f(54 - h * 1.05)} 38 ${f(53.5 - h * 0.62)}Q44 ${f(54 - h * 1.1)} 50 ${f(53.5 - h * 0.7)}Q54 ${f(54 - h * 0.6)} 56 55H60V60Q32 64 4 60Z`,
          C.soil,
        ) +
        S("M13 57.500H20M29 59H37M45 57H50", C.soilD, 1.6)
      );
    }),
  ],
  [
    /叠几块/,
    sky((t) =>
      many(L(2, 5, t), (i, _, g) =>
        p.rock(32 + (i % 2 ? 2 : -1), Y - i * 10, (36 - i * 6) * g, 11.5 * g, i % 2 > 0, 0.9, i),
      ),
    ),
  ],
  [
    /叠得多歪/,
    sky((t) =>
      [0, 1, 2, 3]
        .map((i) => p.rock(32 + (i % 2 ? 1 : -1) * 6 * t, Y - i * 11, 34 - i * 6, 12, i % 2 > 0, 0.9, i))
        .join(""),
    ),
  ],
  [
    /上面的多大/,
    sky(
      (t) => p.rock(32, Y, 36, 14) + p.rock(32, 43, 28, 13, true) + p.rock(32, 31, L(9, 28, t), L(8, 17, t)),
    ),
  ],
  [/苔|零星几点/, sky((t) => p.rock(32, Y, 44, 34) + moss(t))],
  [
    /侧面往里收/,
    sky(
      (t) =>
        P(`M${f(L(9, 17, t))} 56L${f(L(12, 8, t))} 34H${f(L(52, 56, t))}L${f(L(55, 47, t))} 56Z`, K.stoneD) +
        B(L(11, 7, t), 30, L(42, 50, t), 6, 2.4, K.stoneL),
    ),
  ],
  [
    /断口/,
    sky(
      (t) =>
        P(`M20 56V${f(L(18, 36, t))}L44 ${f(L(18, 10, t))}V56Z`, K.stone) +
        P(`M34 56V${f(L(18, 21, t))}L44 ${f(L(18, 10, t))}V56Z`, K.stoneD) +
        P(
          `M20 ${f(L(18, 36, t))}L44 ${f(L(18, 10, t))}L40 ${f(L(24, 19, t))}L23 ${f(L(24, 41, t))}Z`,
          K.stoneL,
        ),
    ),
  ],
  [
    /滚出去/,
    sky(
      (t) =>
        zoom(heap(6, 27), 0.74, 26, Y) +
        many(t * 5, (i, _, g) => p.rock([49, 57, 44, 53, 8][i], 57, 7 * g, 6 * g, i % 2 > 0, 0.6, i)),
    ),
  ],
  [/堆得多高|码几层/, sky((t) => zoom(heap(6), 1, 32, Y, L(0.55, 1.35, t))), /pile/],
  [/几颗/, sky((t) => heap(L(2, 8, t))), /pile|stone/],
  [
    /旁边几块小/,
    sky(
      (t) =>
        p.rock(32, Y, 30, 28) +
        many(t * 5, (i, _, g) => p.rock([11, 53, 20, 46, 57][i], 58, 11 * g, 9 * g, i % 2 > 0, 0.8, i)),
    ),
  ],
  /* 花 */
  [/绒球多大/, grass((t) => p.puffOf(32, 32, L(10, 25, t)))],
  [
    /几个绒球/,
    sky((t) =>
      many(L(1, 5, t), (i, _, g) => {
        const x = [32, 16, 48, 24, 41][i],
          y = [20, 27, 26, 14, 11][i];
        return S(`M32 57Q${f((32 + x) / 2)} 42 ${x} ${y}`, C.grassD, 2) + p.puffOf(x, y, 8.4 * g);
      }),
    ),
  ],
  [
    /黄花/,
    sky(
      (t) =>
        many(L(0, 5, t), (i, _, g) => {
          const x = [32, 16, 48, 24, 41][i],
            y = [24, 31, 30, 18, 15][i];
          return (
            S(`M32 57Q${f((32 + x) / 2)} 44 ${x} ${y}`, C.grassD, 2) +
            flower(x, y, 8 * g, { ...kinds.yellow, n: 9, elev: 58 })
          );
        }) +
        leaf(32, 56, 17, 4.6, -24) +
        leaf(32, 56, 17, 4.6, -156),
    ),
  ],
  [/蒲棒多粗|蒲棒多大/, sky((t) => p.reedOf(2, L(0.6, 1.9, t)))],
  [/蒲棒/, sky((t) => p.reedOf(L(0.01, 6, t)))],
  [
    /几朵小的|几朵$/,
    sky(
      (t) =>
        p.mushroomOf(29, Y, 14) +
        many(t * 4, (i, _, g) =>
          zoom(p.mushroomOf([48, 12, 56, 20][i], 58, 7, 1, 9), g, [48, 12, 56, 20][i], 58),
        ),
    ),
    /mushroom/,
  ],
  [/伞盖多鼓/, sky((t) => p.mushroomOf(32, Y, 18, L(0.4, 1.25, t)))],
  [/伞盖多大/, sky((t) => p.mushroomOf(32, Y, L(10, 26, t)))],
  [/柄多粗/, sky((t) => p.mushroomOf(32, Y, 18, 1, 22, L(0.5, 2, t)))],
  [/花多大|中间那朵/, paper((t) => flower(32, 33, L(9, 25, t)))],
  [/果子多大/, paper((t) => cherry(32, 35, L(8, 22, t)))],
  /* 叶子 */
  [/凹口/, paper((t) => p.cloverLeaf(32, 34, 21, 3, t))],
  [/裂片多胖/, paper((t) => p.frond(9, 50, 54, -38, 6, L(0.6, 1.9, t), 0))],
  [/裂片/, paper((t) => p.frond(9, 50, 54, -38, L(3, 11, t), 1, 0))],
  [/一枝几对/, paper((t) => p.frond(9, 50, 54, -38, L(2, 8, t), 1.5, 0))],
  [/叶子多宽|大叶多宽|圆叶多宽/, paper((t) => bigLeaf(46, L(6, 20, t)))],
  [/叶子多(大|长)|圆叶多大/, paper((t) => bigLeaf(L(20, 54, t), L(6, 15, t)))],
  /* 颜色 */
  [/(上下|层间|簇间|里外).*深浅/, sky((t) => deepBush(t), 55)],
  [
    /颜色(差|深浅)/,
    paper((t) => varied(t, (x, y, c, i) => p.slab(x, y, 8.4, 7.2, i, c), K.stone, "#d8c9ae", "#8d949c")),
    /stone|path|flag|gravel|curb|wall|steps|brick/,
  ],
  [/年轮/, sky((t) => zoom(p.stumpOf(L(1, 7, t)), 1.2, 32, 50))],
  [/往下收/, sky((t) => p.potOf(1, 1, L(0, 1.6, t)))],
  [/植物多高/, sky((t) => p.potOf(L(0.4, 1.3, t)))],
  [/有靠背/, sky((t) => zoom(p.benchOf(3, false), 1) + (t > 0.02 ? G(p.benchOf(3, true), "", t) : ""))],
  [
    /靠背多高/,
    sky(
      (t) =>
        p.benchOf(3, false) +
        G(
          p.board(12, 22, 40, 5.4, "#c08a5c") +
            p.board(12, 30, 40, 5.4, K.wood) +
            B(15, 19, 4, 24, 1.5, K.woodD) +
            B(45, 19, 4, 24, 1.5, K.woodD),
          `translate(0 ${f((1 - L(0.6, 1.3, t)) * 41)}) scale(1 ${f(L(0.6, 1.3, t))})`,
        ),
    ),
  ],
  [/坐板/, sky((t) => p.benchOf(L(1, 6, t)))],
  [/坐多高/, sky((t) => p.benchOf(3, true, L(0.6, 1.4, t)))],
  [
    /盖着盖子/,
    sky(
      (t) =>
        p.barrelOf() +
        G(
          B(15, 14, 34, 5, 2.4, K.woodL) + B(28, 11, 8, 4, 1.6, K.woodD),
          `translate(0 ${f(-(1 - t) * 12)})`,
          L(0.15, 1, t),
        ),
    ),
  ],
  [/每面几块板|几块板/, sky((t) => p.crateOf(L(2, 6, t))), /crate/],
  [/几块板/, sky((t) => p.signOf(L(1, 3.6, t)))],
  [
    /摞几个/,
    sky((t) =>
      many(L(1, 3, t), (i, _, g) =>
        G(
          p.crateOf(3, false),
          `translate(${f([19, 45, 32][i] - 16.6 * g)} ${f([56, 56, 41][i] - 29 * g)}) scale(${f(0.52 * g)})`,
        ),
      ),
    ),
  ],
  [/箭头/, sky((t) => zoom(p.signOf(1, t * 1.5), 1.25, 32, 30))],
  [/几根辐条|辐条/, sky((t) => zoom(p.cartOf(L(4, 12, t)), 1.5, 39, 48))],
  [/轮子/, sky((t) => p.cartOf(6, L(0.6, 1.25, t)))],
  [/最底下几根/, sky((t) => pile(2, Math.round(L(2, 6, t))))],
  [/多乱/, sky((t) => pile(3, 4, t))],
];

/** 换季：叶子从绿到黄到红，草跟着枯；雪从屋顶、树顶盖下来 */
export const seasonArt: Record<string, Art> = {
  "look.autumn": [
    "sky",
    (t) => {
      const c = (green: string, fall: string) => mix(green, fall, ease(t, 0.05, 0.95));
      return (
        land(55, c(C.grass, "#d3b45a"), c(C.grassD, "#ad8a44")) +
        roundish({
          r: 22,
          trunk: 11,
          /* 从右下角先黄，一片连着一片地红过去 */
          c: (u, v) => {
            const k = ease(t * 1.5, 0.4 - u * 0.35 - v * 0.2, 0.95 - u * 0.35 - v * 0.2);
            return k < 0.5 ? blend(GREEN, GOLD, k * 2) : blend(GOLD, RUST, k * 1.6 - 0.8);
          },
        }) +
        many(t * 5, (i, _, g) =>
          leaf(
            [12, 52, 20, 45, 57][i],
            [38, 34, 57, 59, 50][i],
            8.5 * g,
            3.4 * g,
            [30, 140, -20, 200, 100][i],
            p.FALL[i % 3],
            mix(p.FALL[i % 3], "#7a3b22", 0.3),
            false,
          ),
        )
      );
    },
  ],
  "look.snow": [
    "sky",
    (t) => {
      const w = "#ffffff",
        k = ease(t, 0.02, 0.9);
      return (
        land(56, mix(C.grass, "#f4f9fb", k), mix(C.grassD, "#cfdfe8", k)) +
        G(p.houseOf({ stack: 1, wins: 2 }), "translate(-9 0)") +
        (t > 0.02
          ? G(
              P(
                `M7 37L14 ${f(L(35, 25, k))}Q23 ${f(L(24, 16, k))} 32 ${f(L(35, 25, k))}L39 37Q36.5 ${f(L(37, 41, k))} 34 37T29 37T23 37.5T17 37T12 37T7 37Z`,
                w,
              ) + B(29.4, 15.5 - 2.6 * k, 9.4, 3.4 * k, 1.6, w),
              "",
              Math.min(1, t * 6),
            )
          : "") +
        G(p.firOf(4, 15, 0.4, 38, 50, 57), "") +
        many(k * 4, (i, _, g) => {
          const u = [0.95, 0.7, 0.46, 0.25][3 - i],
            y = [47, 38.5, 30.5, 23][3 - i];
          return P(
            `M${f(50 - 13 * u)} ${y}Q50 ${f(y - 13 * g)} ${f(50 + 13 * u)} ${y}Q${f(50 + 7 * u)} ${f(y - 2)} 50 ${f(y + 1.6)}T${f(50 - 13 * u)} ${y}Z`,
            w,
            g,
          );
        }) +
        many(t * 7, (i, _, g) => O([9, 24, 38, 57, 45, 17, 60][i], [12, 6, 10, 9, 5, 21, 20][i], 1.9 * g, w))
      );
    },
  ],
};

/** 水在流：波纹拉长，往下淌 */
export const flowArt: Art = [
  "grass",
  (t) =>
    inside(
      P("M12-4Q20 14 14 32T20 68H50Q44 48 48 32T44-4Z", C.soilL) +
        P("M16-4Q24 14 18 32T24 68H46Q40 48 44 32T40-4Z", K.water) +
        many(5, (i) =>
          S(
            `M${[25, 34, 28, 36, 31][i]} ${f([4, 14, 28, 40, 50][i] + t * 3)}q${f(1.5 - t)} ${f(L(2, 8, t))} 0 ${f(L(3, 15, t))}`,
            i % 2 ? K.foam : K.waterL,
            2.8,
            L(0.45, 1, t),
          ),
        ),
    ),
];
/** 路穿过墙，墙上开出一道拱门 */
export const meetArt: Art = sky(
  (t) =>
    P(`M${f(L(29, 22, t))} 68L${f(L(31, 27, t))} 50H${f(L(33, 37, t))}L${f(L(35, 42, t))} 68Z`, C.soilL) +
    G(p.wallOf(3, 3, 1.8, 48, 30), `translate(${f(-13 * t)} 0)`) +
    G(p.wallOf(3, 3, 1.8, 48, 30), `translate(${f(13 * t)} 0)`) +
    (t > 0.02
      ? G(
          P("M22 56V36a10 10 0 0 1 20 0V56Z", tones.sky) +
            P("M24 56H40V68H24Z", C.soilL) +
            p.archOf(7, 10, 7),
          "",
          ease(t, 0.3, 0.9),
        )
      : ""),
);

/* ---------- 都没对上 ---------- */
/** 哪条规则都没对上：只画一根变长的箭头。新加的滑块落到这里，tests/icons.mjs 会报出来 */
const blank: Art = ["paper", (t) => measured("", L(46, 12, t))];
const cache = new Map<string, Art>();
export const knobArt = (id: string, name: string): Art => {
  const key = id + "|" + name;
  let a = cache.get(key);
  if (!a)
    cache.set(key, (a = RULES.find(([r, , only]) => r.test(name) && (!only || only.test(id)))?.[1] ?? blank));
  return a;
};
/** 几选一的，每个选项一张 */
const PICKS: Pick[] = [
  ...homePicks,
  ...campPicks,
  ...grovePicks,
  ...lotPicks,
  ...rockPicks,
  ...longPicks,
  ...propPicks,
  ...yardPicks,
  ...buildPicks,
  ...footPicks,
  ...capPicks,
  ...doorPicks,
];
const picksOf = (id: string, name: string) =>
  PICKS.find(([r, , only]) => r.test(name) && (!only || only.test(id)))?.[1];
export const knobPick = (id: string, name: string, v: string): Art | undefined => picksOf(id, name)?.[v];
/** 哪几根滑块还没有自己的图，检查用 */
export const plainKnob = (id: string, name: string) =>
  !picksOf(id, name) && !RULES.some(([r, , only]) => r.test(name) && (!only || only.test(id)));
/** 颜色块：是什么的颜色，就画成什么 */
export const knobSwatch = (name: string, c: string) => {
  const d = mix(c, C.grassX, 0.35),
    l = mix(c, "#fffbe6", 0.4),
    dim = mix(c, "#4a4a55", 0.3);
  if (/叶脉|叶|草|芽|苔|藤|冠|针|竹(?!骨)/.test(name)) return leaf(12, 50, 50, 17, -42, c, d);
  if (/花心|花蕊/.test(name))
    return flower(32, 32, 27, { c: C.white, l: "#fff", d: C.whiteD, core: c, coreD: dim });
  if (/花|瓣|绒/.test(name)) return flower(32, 32, 27, { c, l, d: dim });
  if (/果|浆/.test(name))
    return O(32, 36, 21, c) + O(25, 28, 7, l, 5.4) + S("M32 15q2-9 10-11", K.woodD, 3.4);
  if (/瓦|屋顶|顶/.test(name))
    return (
      P("M3 44L16 15H48L61 44Z", dim) +
      [0, 1]
        .map((j) =>
          many(4 - j, (i) =>
            P(`M${f(6 + j * 7 + i * 13.2)} ${28 - j * 11 + 15}v-9h12v9q0 5-6 5t-6-5Z`, (i + j) % 2 ? c : l),
          ),
        )
        .join("")
    );
  if (/砖/.test(name)) return p.brick(6, 13, 34, 17, c) + p.brick(24, 34, 34, 17, c);
  if (/水|浪|沫/.test(name)) return O(32, 33, 28, c, 21) + S("M15 29q5-5 9 0t9 0M29 40q5-5 9 0t9 0", l, 3.4);
  if (/灯|光|火/.test(name)) return O(32, 32, 29, c, 29, 0.35) + O(32, 32, 20, c) + O(28, 27, 9, l);
  if (/木|干|枝|板|桩|柱|杆|皮|门|窗框|梁/.test(name))
    return G(p.board(22, 4, 21, 56, c), "rotate(24 32 32)");
  if (/布|格|帆|纸|绳/.test(name))
    return G(B(8, 12, 48, 40, 4, c) + S("M14 24Q24 17 34 24T52 22M14 40Q24 33 34 40T52 38", l, 3), "");
  if (/暗|阴/.test(name)) return O(32, 32, 26, l) + P("M32 6A26 26 0 0 1 32 58A34 34 0 0 0 32 6Z", c);
  if (/棱|浅边|边/.test(name))
    return p.rock(32, 57, 52, 48, false, 0) + S("M20 17L34 30L54 25M34 30L30 54", c, 6);
  if (/石|面|墙|基|座/.test(name))
    return (
      P("M7 55L10 28L25 10L49 12L58 34L55 55Z", c) +
      P("M25 10L49 12L46 25L20 29L10 28Z", l) +
      P("M46 25L49 12L58 34L55 55H40Z", dim, 0.8)
    );
  return O(32, 32, 24, c) + O(26, 25, 8, l, 6);
};
