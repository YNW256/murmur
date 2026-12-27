/** 塔、磨坊、灯塔、钟塔、城门、城堡、门楼、水井、凉亭、鸡舍、长条房子：各调各的，画的就是那一座 */
import { B, C, G, L, O, P, S, clamp, f, leaf, many, mix } from "./kit";
import {
  beacon,
  belfry,
  castle,
  cityGate,
  cone,
  lodge,
  market,
  masonry,
  nook,
  shroom,
  tower,
  treehouse,
  well,
  windmill,
  windowAt,
  yurt,
} from "./knobs-build";
import { arcade, lantern, longHouse } from "./knobs-long";
import { K } from "./parts";
import {
  H,
  dusk,
  mute,
  night,
  on,
  pg,
  show,
  showStone,
  sky,
  stick,
  whole,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";

const line = (p: Pt[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

/* ---------- 斜着看的长廊：头上那一面多宽 ---------- */
const gallery = (w: number, vines: boolean) => {
  const d = 25,
    v: Pt = [d, -d * 0.4],
    x0 = 31.5 - (w + d) / 2,
    y = 60,
    e = 36,
    A: Pt = [x0, e],
    D: Pt = [x0 + w, e],
    /** 一根柱子，脚在 k 那一间 */
    post = (x: number, k: number, back: boolean) => {
      const q: Pt = [x + v[0] * k, y + v[1] * k];
      return vines
        ? stick(q[0], q[1] - 4, q[0], q[1] - (y - e), 3.2, back ? K.woodD : K.wood) +
            B(q[0] - 3, q[1] - 5, 6, 5.4, 1.2, back ? K.stoneD : K.stone)
        : B(q[0] - 2.2, q[1] - (y - e), 4.4, y - e, 1, back ? K.stoneD : K.stone) +
            B(q[0] - 3.4, q[1] - 4.4, 6.8, 5, 1.2, back ? K.stoneX : K.stoneL);
    },
    top: Pt = [x0 + w / 2, e - L(7, 15, clamp((w - 10) / 22))],
    eL: Pt = [x0 - 3, e + 2],
    eR: Pt = [x0 + w + 3, e + 2];
  return (
    [1, 0.5, 0].map((k) => post(x0, k, true)).join("") +
    [1, 0.5, 0].map((k) => post(x0 + w, k, false)).join("") +
    (vines
      ? [0, 1]
          .map((i) => stick(...add([x0 + w * i, e], [0, 0]), ...add([x0 + w * i, e], v), 3, K.wood))
          .join("") +
        many(7, (i) => {
          const k = i / 6,
            a = add([x0 - 4, e - 1.6], [v[0] * k, v[1] * k]);
          return stick(a[0], a[1], a[0] + w + 8, a[1], 2.4, "#c99365", "#f1d3a4");
        }) +
        many(13, (i) => {
          const k = ((i * 5) % 13) / 12,
            u = ((i * 5) % 9) / 8,
            a = add([x0 - 2 + (w + 4) * u, e - 2], [v[0] * k, v[1] * k]);
          return leaf(a[0], a[1], 9, 4, 60 + ((i * 47) % 120), i % 3 ? C.grass : C.grassL, C.grassD, false);
        })
      : pg([top, eR, add(eR, v), add(top, v)], K.tile, 2) +
        [0.32, 0.64]
          .map((q) => {
            const a: Pt = [L(top[0], eR[0], q), L(top[1], eR[1], q)];
            return S(line([a, add(a, v)]), K.tileD, 1.7);
          })
          .join("") +
        many(4, (i) => {
          const k = (i + 0.6) / 4;
          return S(line([add(top, [v[0] * k, v[1] * k]), add(eR, [v[0] * k, v[1] * k])]), K.tileD, 1);
        }) +
        P(`${line([add(A, [1, 1]), top, add(D, [-1, 1])])}Z`, "#d9b98c") +
        S(line([eL, top, eR]), K.tileD, 5) +
        S(line([add(eL, [0, -1]), add(top, [0, -1])]), K.tileL, 2.4))
  );
};

/* ---------- 门、亭、棚 ---------- */
/** 斜着看的一段城门：正面有门洞，侧面看得出多厚 */
const thickGate = (d: number) => {
  const v: Pt = [d, -d * 0.5],
    x0 = 32 - (34 + d) / 2,
    x1 = x0 + 34,
    y = 26 + d * 0.16,
    cx = x0 + 15,
    side = [[x1, y], add([x1, y], v), add([x1, 60], v), [x1, 60]] as Pt[],
    tooth = (x: number, z: number, w: number, dark = false) =>
      B(x, z - 7, w, 9, 1.2, dark ? K.stoneD : K.stone) +
      B(x + 0.4, z - 7, w - 0.8, 2.2, 0.8, dark ? K.stone : K.stoneL);
  return (
    /* 后头一排垛口、顶面 */
    many(3, (i) => tooth(x0 + 1 + i * 12.6 + v[0], y + v[1], 7, true)) +
    pg([[x0, y], add([x0, y], v), add([x1, y], v), [x1, y]], K.stoneL, 1) +
    G(masonry(`${line(side)}Z`, x1 - 2, y + v[1] - 2, d + 6, 62 - y - v[1] + 2, 8, 5.6, K.stoneD), "") +
    P(`${line(side)}Z`, "#4c4a52", 0.16) +
    masonry(`M${f(x0)} ${f(y)}H${f(x1)}V60H${f(x0)}Z`, x0, y, 34, 60 - y, 8.4, 5.6) +
    P(`M${f(cx - 9.6)} 60V47a9.600 9.600 0 0 1 19.200 0V60Z`, K.stoneL) +
    P(`M${f(cx - 7)} 60V47.500a7 7 0 0 1 14 0V60Z`, "#5b4a44") +
    /* 门洞里的侧壁，墙越厚露得越多 */
    P(
      `M${f(cx - 7)} 60V47.500a7 7 0 0 1 3.500-6L${f(cx - 7 + clamp(d / 30) * 8)} ${f(48 - clamp(d / 30) * 3)}V60Z`,
      "#8a7464",
    ) +
    many(3, (i) => tooth(x0 + 0.6 + i * 12.9, y, 7))
  );
};
/** 四柱凉亭 */
const gazebo = (o: { floor?: number; post?: number; rail?: number } = {}): Parts => {
  const { floor = 7, post = 4, rail = -1 } = o,
    y = 58 - floor,
    e = 25;
  return [
    ["back", [22, 42].map((x) => B(x - post * 0.4, e, post * 0.8, y - e, 1, K.woodD)).join("")],
    [
      "rail",
      on(
        rail,
        S(`M12 ${f(y - 11)}H52M12 ${f(y - 3)}H52`, K.woodL, 2.4) +
          many(9, (_, k) => S(`M${f(L(16, 48, k))} ${f(y - 11)}V${f(y - 3)}`, K.wood, 1.9)),
      ),
    ],
    [
      "post",
      [11, 53]
        .map(
          (x) =>
            B(x - post / 2, e, post, y - e + 1, 1.2, K.wood) +
            B(x + post * 0.1, e, post * 0.4, y - e + 1, 1, K.woodD, 0.6),
        )
        .join(""),
    ],
    [
      "floor",
      B(5, y, 54, 58.6 - y, 1.4, K.wood) +
        many(8, (i) => S(`M${f(11 + i * 6.4)} ${f(y + 3)}V58`, K.woodD, 1.1)) +
        B(3.4, y - 1, 57.2, 4, 1.5, K.woodL) +
        (floor > 9
          ? B(23, y + floor * 0.34, 18, floor * 0.7, 1.2, K.stone) +
            B(23, y + floor * 0.34, 18, 2.6, 1, K.stoneL) +
            B(20, y + floor * 0.68, 24, floor * 0.36, 1.2, K.stone) +
            B(20, y + floor * 0.68, 24, 2.6, 1, K.stoneL)
          : ""),
    ],
    ["roof", cone(32, e + 1, 30, 19)],
  ];
};
/** 鸡舍：架在木腿上，前头搭一块斜板。leg 腿多长，box 旁边下蛋的箱子 */
const henhouse = (o: { leg?: number; box?: number; s?: number } = {}): Parts => {
  const { leg = 11, box = -1 } = o,
    y = 58 - leg,
    e = y - 14,
    d = `M12 ${f(y)}V${f(e)}L27 ${f(e - 12)}L42 ${f(e)}V${f(y)}Z`;
  return [
    [
      "leg",
      [14, 40, 23, 32]
        .map((x, i) => B(x - 1.6, y - 1, 3.2, i > 1 ? leg * 0.86 : leg + 1, 0.8, i > 1 ? K.woodD : K.wood))
        .join(""),
    ],
    [
      "body",
      P(d, "#cf9a68") +
        many(5, (i) => S(`M${17 + i * 5} ${f(y - 1)}V${f(e - 4)}`, "#a87449", 1.1, 0.8)) +
        P(`M22 ${f(y)}V${f(y - 7)}a5 5 0 0 1 10 0V${f(y)}Z`, "#5b4033") +
        windowAt(27, e - 3, 0.5, 1),
    ],
    [
      "ramp",
      pg(
        [
          [23.5, y + 0.6],
          [30.5, y + 0.6],
          [25, 58],
          [16, 58],
        ],
        K.woodL,
        1,
      ) +
        many(Math.max(1, leg / 4), (j) => {
          const k = (j + 0.5) / Math.max(1, leg / 4);
          return S(`M${f(L(23.5, 16, k))} ${f(L(y, 58, k))}H${f(L(30.5, 25, k))}`, K.woodD, 1.3);
        }),
    ],
    [
      "roof",
      S(`M8 ${f(e + 3)}L27 ${f(e - 13)}L46 ${f(e + 3)}`, K.tileD, 7) +
        S(`M7.600 ${f(e + 1.8)}L27 ${f(e - 14.4)}L46 ${f(e + 1.8)}`, K.tile, 4.4),
    ],
    /* 贴在侧墙上的一格，开着口，里头铺着草、躺着两个蛋 */
    [
      "box",
      on(
        box,
        B(41, y - 13, 19, 13, 1.2, K.woodL) +
          B(43, y - 10.6, 15, 8.6, 1, "#6b4a38") +
          O(47.4, y - 4.6, 3, "#fffaf0", 3.7) +
          O(53.4, y - 4.6, 3, "#f3e4c8", 3.7) +
          S(`M43.500 ${f(y - 2.6)}q2-2 4 0t4 0t4 0h2`, H.straw, 2.6) +
          pg(
            [
              [40, y - 12.6],
              [41.5, y - 18.6],
              [58, y - 15.4],
              [62, y - 11.4],
            ],
            K.tile,
            2,
          ) +
          S(`M42 ${f(y - 12)}L61 ${f(y - 11)}`, K.tileD, 1.8),
      ),
    ],
  ];
};
/** 谷仓正面，屋顶鼓出来多少 */
const barn = (k: number) => {
  /* k 是 0 时两坡笔直，1 时圆滚滚 */
  const q = L(0, 11, k),
    line = `M9 35Q${f(16 - q)} ${f(23 - q)} 32 ${f(10 - k * 1.4)}Q${f(48 + q)} ${f(23 - q)} 55 35`,
    out = `M4 38Q${f(12.5 - q)} ${f(22 - q)} 32 ${f(6.5 - k * 1.4)}Q${f(51.5 + q)} ${f(22 - q)} 60 38`;
  return (
    P(`${line}V58H9Z`, "#b9594a") +
    many(8, (i) => S(`M${12 + i * 5.7} 35V58`, "#97453a", 1.2)) +
    P(`${line}Z`, "#b9594a") +
    S("M9 36H55", "#fbf1da", 2.4) +
    B(27, 21, 10, 9.6, 0.8, "#fbf1da") +
    B(28.6, 22.6, 6.8, 6.4, 0.6, "#7d3a32") +
    B(20, 40, 24, 18.6, 0.8, "#fbf1da") +
    B(22, 42, 9.2, 16.6, 0.4, "#a94c40") +
    B(32.8, 42, 9.2, 16.6, 0.4, "#a94c40") +
    S("M22.500 43L31 58M41.500 43L33 58", "#fbf1da", 1.7) +
    S(out, H.slateD, 8) +
    S(out, H.slate, 5) +
    S(`M4 36.600Q${f(12 - q)} ${f(21 - q)} 31 ${f(6 - k * 1.4)}`, H.slateL, 1.8)
  );
};
/** 水井，从侧面看：屋顶前后伸多远 */
const wellSide = () =>
  B(30, 20, 4, 28, 1.4, K.wood) +
  masonry("M17 42V55Q32 60 47 55V42Z", 17, 38, 30, 21, 7.4, 5.4) +
  P("M36 42H47V55Q42 57 36 57.800Z", "#4c4a52", 0.2) +
  O(32, 42, 16.2, K.stoneL, 4.6) +
  O(32, 42.4, 12.6, "#4f5560", 2.9) +
  S("M32 26V34", H.rope, 1.8);
const wellRoof = (half: number) => {
  const h = 9 + half * 0.32,
    y = 25;
  return (
    pg(
      [
        [32 - half + 4, y - 1],
        [32, y - h + 2],
        [32 + half - 4, y - 1],
      ],
      "#c99365",
      1,
    ) +
    S(`M${f(32 - half)} ${y}L32 ${f(y - h)}L${f(32 + half)} ${y}`, K.tileD, 6.4) +
    S(`M${f(32 - half)} ${f(y - 1.2)}L32 ${f(y - h - 1.4)}L${f(32 + half)} ${f(y - 1.2)}`, K.tile, 4)
  );
};

/* ---------- 夜里 ---------- */
/** 灯塔往两边扫的光：k 多亮，r 照多远 */
const shine = (k: number, r: number) => {
  const y = 19,
    beam = (s: number, a: number, w: number, c: string) =>
      P(
        `M${32 + s * 4} ${y - 2}L${f(32 + s * r)} ${f(y - 4 - w)}V${f(y + 4 + w * 0.7)}L${32 + s * 4} ${y + 2}Z`,
        c,
        a * k,
      );
  return (
    beam(-1, 0.34, r * 0.3, "#ffd876") +
    beam(1, 0.34, r * 0.3, "#ffd876") +
    beam(-1, 0.5, r * 0.13, "#ffeeb0") +
    beam(1, 0.5, r * 0.13, "#ffeeb0") +
    dusk(whole(beacon({ h: 32, room: 1.15, stripes: 2 })), 0.42) +
    O(32, y, 11, "#ffd876", 11, 0.4 * k) +
    B(26, 14, 12, 10, 1.4, mix("#6d7694", "#ffe08a", k)) +
    B(26, 14, 5, 10, 1.4, mix("#7d86a4", "#fff3c4", k)) +
    S("M29 14.500V24M35 14.500V24", "#4d4a58", 1.2)
  );
};
/** 挂着的一盏方灯，夜里亮着。没开就是空空一个钩子 */
const hung = (x: number, y: number, s: number, t: number) =>
  S(`M${f(x)} ${f(y - 3 * s)}V${f(y)}`, "#8f97b4", 1.8) +
  (t > 0.02
    ? G(
        O(0, 6, 16, K.glow, 16, 0.24) + G(lantern(0, 0), "scale(1.25)"),
        `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
        t,
      )
    : "");
const dark = (p: Parts) => dusk(whole(p), 0.5);

export const outbuild: Rule[] = [
  /* 长条的房子 */
  [/^多宽$/, sky((t) => whole(nook("long-house", { w: L(10, 30, t), d: 25, h: 16 }))), /^long-house$/],
  [/^多宽$/, sky((t) => gallery(L(9, 25, t), false), 46), /^arcade$/],
  [/^多宽$/, sky((t) => gallery(L(9, 25, t), true), 46), /^pergola$/],
  [/^屋顶多陡$/, sky((t) => show(longHouse({ roof: L(7, 29, t), h: 23 }), "roof")), /^long-house$/],
  [/^屋顶多陡$/, sky((t) => show(arcade({ roof: L(6, 28, t), h: 24 }), "roof")), /^arcade$/],
  /* 圆石塔 */
  [/^多粗$/, sky((t) => whole(tower(33, L(11, 26, t), 17, { wide: L(0.52, 1.5, t) }))), /^tower$/],
  [
    /^往上收多少$/,
    sky((t) => showStone(tower(38, L(20, 13.5, t), 14, { narrow: L(0, 0.52, t), wide: 1.12 }), "wall")),
    /^tower$/,
  ],
  /* 磨坊 */
  [/^多粗$/, sky((t) => show(windmill(34, { wide: L(0.55, 1.6, t) }), "wall", "roof")), /^mill$/],
  [
    /^往上收多少$/,
    sky((t) => show(windmill(36, { narrow: L(0, 0.55, t), wide: 1.12, up: 12 }), "wall")),
    /^mill$/,
  ],
  [/^屋顶多陡$/, sky((t) => show(windmill(30, { up: L(6, 25, t), len: 0.8 }), "roof")), /^mill$/],
  [/^帆多长$/, sky((t) => show(windmill(33, { len: L(0.5, 1.36, t) }), "sail")), /^mill$/],
  [
    /^转得多快$/,
    sky((t) => {
      const k = clamp(t * 4);
      return (
        show(windmill(33, { turn: 22 + t * 66, up: 12 }), "sail") +
        /* 一圈风线，转得越快拖得越长 */
        [0, 1, 2, 3]
          .map((i) => {
            const a = ((i * 90 + 6 + t * 66) * Math.PI) / 180,
              b = a - L(0.12, 1.15, t),
              r = 25,
              at = (q: number) => `${f(32 + Math.sin(q) * r)} ${f(26 - Math.cos(q) * r)}`;
            return S(`M${at(b)}A${r} ${r} 0 0 1 ${at(a)}`, C.cream, L(1.6, 3.4, t), k);
          })
          .join("")
      );
    }),
    /^mill$/,
  ],
  /* 灯塔 */
  [/^多粗$/, sky((t) => whole(beacon({ wide: L(0.55, 1.6, t), h: 34 }))), /^lighthouse$/],
  [
    /^往上收多少$/,
    sky((t) =>
      show(beacon({ narrow: L(0, 0.58, t), wide: 1.12, h: 37, deck: 0.7 }), "body", "stripe", "foot"),
    ),
    /^lighthouse$/,
  ],
  [/^屋顶多陡$/, sky((t) => show(beacon({ up: L(4, 23, t), h: 27 }), "roof")), /^lighthouse$/],
  [
    /^几道条纹$/,
    sky((_, v) => show(beacon({ stripes: v, h: 40, wide: 1.14 }), "stripe", "body")),
    /^lighthouse$/,
  ],
  [/^灯多亮$/, night((t) => shine(t, 38)), /^lighthouse$/],
  [/^照多远$/, night((t) => shine(1, L(12, 42, t))), /^lighthouse$/],
  /* 石钟塔 */
  [/^多宽$/, sky((t) => whole(belfry({ w: L(7.5, 21, t), h: 23, s: L(0.4, 0.66, t) }))), /^bell-tower$/],
  [
    /^往上收多少$/,
    sky((t) =>
      showStone(belfry({ w: L(15, 10, t), foot: L(0, 9, t), h: 31, loft: 12, up: 11, s: 0.42 }), "body"),
    ),
    /^bell-tower$/,
  ],
  [
    /^屋顶多陡$/,
    sky((t) => showStone(belfry({ up: L(5, 26, t), h: 18, loft: 13, s: 0.46 }), "roof")),
    /^bell-tower$/,
  ],
  [
    /^屋檐伸多远$/,
    sky((t) => showStone(belfry({ eave: L(0.5, 17, t), h: 21, loft: 14, s: 0.5 }), "roof")),
    /^bell-tower$/,
  ],
  /* 城门、城堡 */
  [
    /^屋顶多陡$/,
    sky((t) => {
      const r = 10;
      return (
        mute(whole(cityGate({ r, h: 25, over: 3 })), 0.68) +
        [12, 52].map((x) => cone(x, 31, r * 1.5, L(6, 27, t))).join("")
      );
    }),
    /^city-gate$/,
  ],
  [/^墙多厚$/, sky((t) => thickGate(L(3, 22, t))), /^city-gate$/],
  [/^多宽$/, sky((t) => whole(castle({ wide: L(0.58, 1.1, t), r: L(6, 7.6, t) }))), /^castle$/],
  [
    /^屋顶多陡$/,
    sky(
      (t) =>
        mute(whole(castle({ keep: 22, back: 13, pitch: 0.4 })), 0.68) + cone(33, 23.4, 11.4, L(6, 27, t)),
    ),
    /^castle$/,
  ],
  /* 蘑菇屋、毡房 */
  [
    /^多粗$/,
    sky((t) => whole(shroom({ wide: L(0.55, 1.42, t), r: L(17, 30, t), h: 24, dot: L(0.8, 1, t) }))),
    /^mushroom-house$/,
  ],
  [/^多宽$/, sky((t) => whole(yurt({ wide: L(0.52, 1.06, t) }))), /^yurt$/],
  /* 门楼 */
  [
    /^屋顶多陡$/,
    sky((t) => showStone(lodge(21, { up: L(5, 25, t), e: 30, pier: 17 }), "top")),
    /^gatehouse$/,
  ],
  [
    /^檐口多高$/,
    sky((t) => showStone(lodge(22, { e: L(38, 19, t), pier: 14 }), "top", "post")),
    /^gatehouse$/,
  ],
  [/^石墩多高$/, sky((t) => showStone(lodge(22, { pier: L(4, 34, t), e: 18 }), "pier")), /^gatehouse$/],
  [
    /^石墩多粗$/,
    sky((t) => showStone(lodge(L(30, 13, t), { w: L(6, 20, t), pier: 25 }), "pier")),
    /^gatehouse$/,
  ],
  /* 水井 */
  [/^井沿多高$/, sky((t) => showStone(well(17, { ring: L(6, 27, t), rope: 0.2 }), "ring", "back")), /^well$/],
  [
    /^屋脊多高$/,
    sky((t) =>
      showStone(well(17, { ridge: L(25, 2, t), up: 12, ring: 14, rope: 0.3, pail: 0.8 }), "roof", "post"),
    ),
    /^well$/,
  ],
  [
    /^屋顶多陡$/,
    sky((t) => showStone(well(17, { ridge: L(23, 3, t), up: L(5, 25, t), rope: 0.5 }), "roof")),
    /^well$/,
  ],
  [/^屋顶多深$/, sky((t) => mute(wellSide(), 0.62) + wellRoof(L(10, 28, t))), /^well$/],
  [
    /^桶放下去多少$/,
    sky((t) =>
      showStone(well(20, { ring: 19, ridge: 1, up: 10, rope: L(0.05, 0.86, t), pail: 1.6 }), "pail"),
    ),
    /^well$/,
  ],
  /* 凉亭 */
  [/^台子多高$/, sky((t) => show(gazebo({ floor: L(3, 21, t) }), "floor")), /^pavilion$/],
  [/^柱子多粗$/, sky((t) => show(gazebo({ post: L(2.2, 11, t) }), "post")), /^pavilion$/],
  [/^栏杆$/, sky((t) => show(gazebo({ rail: t }), "rail")), /^pavilion$/],
  /* 鸡舍、谷仓 */
  [/^架多高$/, sky((t) => show(henhouse({ leg: L(3, 24, t) }), "leg", "ramp")), /^coop$/],
  [/^下蛋的箱子$/, sky((t) => show(henhouse({ box: t, leg: 12 }), "box")), /^coop$/],
  [/^屋顶多鼓$/, sky((t) => barn(t)), /^barn$/],
  /* 树屋 */
  [
    /^屋顶多陡$/,
    sky((t) => show(treehouse({ up: L(0.4, 1.75, t), w: 24, deck: 16, h: 12 }), "roof")),
    /^treehouse$/,
  ],
  [/^树干多粗$/, sky((t) => show(treehouse({ thick: L(0.45, 2.3, t), deck: 25 }), "trunk")), /^treehouse$/],
  [
    /^树冠多大$/,
    sky((t) => show(treehouse({ crown: L(0.5, 1.16, t), deck: 19, w: 16, h: 11 }), "crown")),
    /^treehouse$/,
  ],
  /* 挂一盏灯 */
  [
    /^挂一盏灯$/,
    night((t) => dark(treehouse({ deck: 28, w: 17, h: 12, crown: 0.92 })) + hung(47, 37, 0.92, t)),
    /^treehouse$/,
  ],
  [/^挂一盏灯$/, night((t) => dark(lodge(26, { e: 21 })) + hung(32, 25, 1.25, t)), /^gatehouse$/],
  [
    /^挂一盏灯$/,
    night((t) => dark(market({ goods: 2, post: 34, rise: 9, desk: 14 })) + hung(32, 30, 0.92, t)),
    /^market-stall$/,
  ],
];
