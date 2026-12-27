/** 树的小图：调的是哪种树，画的就是哪种树。树的样子都在 trees.ts */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  blade,
  clamp,
  clip,
  ease,
  f,
  flower,
  inside,
  leaf,
  many,
  mix,
  zoom,
  type Art,
} from "./kit";
import * as p from "./parts";
import {
  H,
  dusk,
  grass,
  measured,
  mute,
  night,
  paper,
  show,
  sky,
  whole,
  type Parts,
  type Pt,
  type Rule,
} from "./stage";
import * as T from "./trees";

const { K } = p;
/** 同一个骨架的几种树，各画各的 */
const each =
  <O>(kin: Record<string, O>) =>
  (name: RegExp, draw: (o: O, t: number) => string, bg: (d: (t: number) => string) => Art = sky): Rule[] =>
    Object.entries(kin).map(([id, o]): Rule => [name, bg((t) => draw(o, t)), new RegExp(`^${id}$`)]);
/** 圆冠的 */
const round = each<T.Round>({
    "round-tree": {},
    "flower-tree": { deco: "flower" },
    "fruit-tree": { deco: "fruit" },
    "autumn-tree": { c: T.GOLD },
  }),
  /** 一团一团的 */
  cloud = each<T.Clouds>({
    "cherry-tree": { c: T.CHERRY, mark: "cherry" },
    "ginkgo-tree": { c: T.GINKGO, mark: "fan" },
    "maple-tree": { c: T.MAPLE, mark: "maple" },
    "oak-tree": { c: T.OAK },
    "banyan-tree": { c: T.PINE },
    "silk-tree": { c: T.SPRING },
    "peach-tree": { c: T.GREEN },
    "jacaranda-tree": { c: T.VIOLET },
  });
/** 满幅，四边裁齐 */
const close = (d: (t: number, v: number) => string): Art => ["sky", (t, v) => inside(d(t, v))];

/** 梅花：花瓣圆圆的 */
const plumAt = (x: number, y: number, r: number) => flower(x, y, r, { wide: 1.22, c: C.pink, l: C.pinkL });
/** 斜着的一根梅枝 */
const twig = () =>
  S("M4 58Q24 46 34 30T56 6", K.wood, 4.6) + S("M22 45Q14 36 13 26M36 28Q48 30 56 25", K.woodD, 3);
const plum = (o: Parameters<typeof T.limbs>[0] = {}) => {
  const q = T.limbs({ twigs: 1, ...o });
  return q.art + T.plumTip(q.tips);
};
/** 落叶躺在哪 */
const fallen: Pt[] = [
    [32, 33],
    [14, 18],
    [50, 47],
    [48, 15],
    [15, 49],
    [32, 10],
    [33, 55],
    [56, 31],
    [7, 34],
    [23, 26],
    [42, 40],
    [22, 41],
    [41, 24],
    [58, 60],
  ],
  turned = [10, -50, 80, 130, 30, -20, 170, 60, -80, 200, -30, 110, 0, 45];
/** 圣诞树上的灯：夜里看，k 多亮，r 光照多远 */
const xmasNight = (k: number, r: number) =>
  (k > 0.02
    ? O(32, 34, r, "#ffd97a", r * 0.94, 0.16 * k) + O(32, 36, r * 0.72, "#ffd97a", r * 0.68, 0.24 * k)
    : "") +
  dusk(whole(T.xmas({ balls: 0, wide: 20, top: 0 })), L(0.56, 0.26, k)) +
  [
    [32, 23],
    [27, 31],
    [38, 30],
    [22, 40],
    [33, 38],
    [43, 41],
    [17, 48],
    [28, 47],
    [38, 48],
    [47, 49],
  ]
    .map(([x, y]) => O(x, y, 4.6, K.glow, 4.6, 0.5 * k) + O(x, y, 2.2, mix("#7f86a0", "#fff1b8", k)))
    .join("") +
  dusk(T.star(32, 13, 6), L(0.5, 0, k));

/** 松果：一层层的鳞，圆头朝下 */
const pinecone = (x: number, y: number, r: number) =>
  r < 0.4
    ? ""
    : O(x, y, r * 0.8, "#7d5846", r) +
      many(3, (i) =>
        S(
          `M${f(x - r * [0.5, 0.66, 0.42][i])} ${f(y - r * 0.5 + i * r * 0.5)}q${f(r * [0.5, 0.66, 0.42][i])} ${f(r * 0.42)} ${f(r * [1, 1.32, 0.84][i])} 0`,
          "#c69a6c",
          Math.max(1.1, r * 0.26),
        ),
      );
/** 一只装着果子的篮子，站在 (x, y) */
const basketAt = (x: number, y: number, k: number) =>
  G(
    S("M-9-9Q0-25 9-9", "#a87c52", 2.4) +
      T.fruitAt(-4.6, -10.4, 4.4) +
      T.fruitAt(4.4, -10.6, 4.4, "#f0a44c") +
      T.fruitAt(0, -13, 4.4) +
      P("M-10.500-10H10.500L8 0H-8Z", "#c99b66") +
      P("M2-10H10.500L8 0H1Z", "#a87c52", 0.6) +
      S("M-9.500-5.500H9.300", "#e6c791", 1.7) +
      B(-11.5, -11.6, 23, 3.4, 1.7, "#dcb67e"),
    `translate(${f(x)} ${f(y)}) scale(${f(k)})`,
  );
/** 竹笋：三片壳裹着 */
const shootAt = (x: number, y: number, h: number) =>
  h < 1
    ? ""
    : P(
        `M${f(x - h * 0.3)} ${f(y)}Q${f(x - h * 0.34)} ${f(y - h * 0.5)} ${f(x)} ${f(y - h)}Q${f(x + h * 0.34)} ${f(y - h * 0.5)} ${f(x + h * 0.3)} ${f(y)}Z`,
        "#a8795a",
      ) +
      P(
        `M${f(x - h * 0.3)} ${f(y)}Q${f(x - h * 0.3)} ${f(y - h * 0.42)} ${f(x + h * 0.1)} ${f(y - h * 0.62)}Q${f(x + h * 0.12)} ${f(y - h * 0.2)} ${f(x)} ${f(y)}Z`,
        "#d2ab78",
      ) +
      P(
        `M${f(x - h * 0.09)} ${f(y - h * 0.78)}Q${f(x)} ${f(y - h * 1.16)} ${f(x + h * 0.1)} ${f(y - h * 0.78)}Z`,
        "#a9c46a",
      );

export const trees: Rule[] = [
  [
    /^挂几颗松果$/,
    sky(
      (t) =>
        mute(whole(T.fir({ wide: 22, tall: 50, trunk: 5 })), 0.3) +
        many(L(0.5, 9, t), (i, _, g) =>
          pinecone([32, 20, 44, 27, 38, 14, 50, 32, 24][i], [30, 42, 41, 50, 21, 53, 52, 43, 27][i], 5 * g),
        ),
    ),
  ],
  [
    /^树下一篮果子$/,
    sky(
      (t) =>
        mute(whole(T.roundTree({ deco: "fruit", trunk: 17, r: 18 })), 0.3 * t) +
        basketAt(47, 59, L(0.01, 1.05, t)),
    ),
  ],
  [
    /^叶子落了几成$/,
    sky(
      (t) =>
        T.limbs({ n: 5, twigs: 1.6, from: 19 }).art +
        many(L(9, 1.2, t), (i, _, g) =>
          T.puff(
            [32, 19, 45, 25, 39, 14, 50, 32, 32][i],
            [14, 21, 21, 29, 30, 30, 31, 25, 33][i],
            9.5 * g,
            T.GOLD,
          ),
        ) +
        many(L(0, 8, t), (i, _, g) =>
          leaf(
            [14, 48, 23, 40, 8, 55, 18, 45][i],
            [57, 58, 60, 61, 60, 60, 63, 64][i],
            9 * g,
            3.6 * g,
            [-20, 200, 10, 170, -30, 210, 15, 190][i],
            T.GOLD[i % 2],
            T.GOLD[2],
            false,
          ),
        ),
    ),
  ],
  [
    /^砍掉几根$/,
    sky(
      (t) =>
        mute(whole(T.bambooStand({ n: L(5, 1.4, t), sprays: 1 })), 0.2) +
        many(L(0.4, 4, t), (i, _, g) => {
          const x = [45, 19, 53, 11][i],
            h = [15, 12, 10, 13][i] * g;
          return (
            B(x - 3, 58 - h, 6, h + 1, 1.4, "#8dbb5c") +
            B(x + 0.6, 58 - h, 2.4, h + 1, 1, "#6f9f62") +
            O(x, 58 - h, 3.1 * g, "#f3e8bd", 1.5 * g) +
            O(x, 58 - h, 1.5 * g, "#a9b878", 0.7 * g)
          );
        }),
    ),
  ],
  [
    /^冒几根笋$/,
    sky(
      (t) =>
        mute(whole(T.bambooStand({ n: 3, sprays: 1.4 })), 0.35) +
        many(L(0.4, 5, t), (i, _, g) =>
          shootAt([32, 48, 17, 56, 8][i], [60, 59, 59, 61, 61][i], [21, 17, 18, 13, 13][i] * g),
        ),
    ),
  ],
  [
    /^挂霜几成$/,
    sky(
      (t) =>
        whole(T.fir({ wide: 22, tall: 49, trunk: 5 })) +
        many(L(0, 13, t), (i, _, g) => {
          const [x, y, r] = [
            [32, 9, 3.4],
            [25, 21, 4],
            [38, 21, 4],
            [20, 32, 4.4],
            [32, 24, 3.6],
            [44, 32, 4.4],
            [15, 43, 5],
            [32, 36, 4.6],
            [49, 43, 5],
            [24, 45, 4.6],
            [40, 45, 4.6],
            [27, 33, 3.6],
            [38, 34, 3.6],
          ][i];
          return (
            O(x, y, r * 1.25 * g, "#fbfefb", r * 0.66 * g) +
            O(x + 0.8, y + r * 0.3, r * 0.9 * g, "#dcebe6", r * 0.3 * g)
          );
        }),
    ),
  ],
  /* 圆冠树、花树、果树、秋树 */
  ...round(/^树干多高$/, (o, t) => show(T.roundTree({ ...o, trunk: L(5, 27, t), r: 16 }), "trunk")),
  ...round(/^树干多粗$/, (o, t) =>
    show(T.roundTree({ ...o, thick: L(0.5, 2.6, t), trunk: 19, r: 17 }), "trunk"),
  ),
  ...round(/^树冠多大$/, (o, t) => whole(T.roundTree({ ...o, r: L(10, 24, t) }))),
  /* 这个数是“高是宽的几成”：小的一头扁 */
  ...round(/^树冠多扁$/, (o, t) => whole(T.roundTree({ ...o, r: 21, flat: L(0.5, 1.12, t), trunk: 13 }))),
  ...round(/^簇间深浅$/, (o, t) =>
    whole(
      T.roundTree({
        ...o,
        deco: undefined,
        c: T.contrast((o.c as T.Tone | undefined) ?? T.GREEN, t),
        r: 25,
        trunk: 8,
      }),
    ),
  ),
  [/^叶子多密$/, sky((t) => whole(T.leafy(L(6, 34, t)))), /^round-tree$/],
  [/^叶子多密$/, sky((t) => whole(T.leafy(L(6, 34, t), "column"))), /^column-tree$/],
  [
    /^外面几簇$/,
    sky(
      (t) =>
        mute(whole(T.roundTree({ r: 21, trunk: 9, leaves: 0 })), 0.3) +
        many(L(0.7, 10, t), (i, _, g) => {
          const a = [-60, -132, -4, 176, -96, 36, 142, -30, -164, 80][i],
            q = (a * Math.PI) / 180,
            k = i === 9 ? 0.2 : 0.82;
          return T.sprig(32 + Math.cos(q) * 20 * k, 32 + Math.sin(q) * 19 * k, 11.5 * g, a);
        }),
    ),
    /^round-tree$/,
  ],
  [
    /^开几朵花$/,
    sky((t) => show(T.roundTree({ deco: "flower", n: L(0.6, 12, t), r: 23, trunk: 8 }), "deco")),
  ],
  [
    /^结几颗果$/,
    sky((t) => show(T.roundTree({ deco: "fruit", n: L(0.6, 12, t), r: 23, trunk: 8, big: 1.1 }), "deco")),
  ],
  [
    /^红了几成$/,
    sky((t) =>
      whole(
        T.roundTree({
          r: 23,
          trunk: 9,
          /* 从右下角红起，一片连着一片 */
          c: (u, v) =>
            T.blend(T.GOLD, T.RUST, ease(t * 1.5, 0.42 - u * 0.4 - v * 0.2, 0.92 - u * 0.4 - v * 0.2)),
        }),
      ),
    ),
    /autumn/,
  ],
  [/^叶子多大$/, paper((t) => T.leafOf("spoon", L(18, 54, t), T.GOLD)), /autumn/],
  /* 樱树、银杏、枫树 */
  ...cloud(/^树干多高$/, (o, t) => show(T.cloudTree({ ...o, trunk: L(4, 25, t), r: 9.6 }), "trunk")),
  ...cloud(/^树干多粗$/, (o, t) => show(T.cloudTree({ ...o, thick: L(0.5, 2.6, t), trunk: 19 }), "trunk")),
  ...cloud(/^树冠多宽$/, (o, t) => whole(T.cloudTree({ ...o, wide: L(0.35, 1.3, t), r: 10 }))),
  ...cloud(/^几团(花|叶子)$/, (o, t) =>
    whole(T.cloudTree({ ...o, n: L(1, 9.99, t), r: 9.6, wide: 1.1, marks: 0 })),
  ),
  ...cloud(/^每团多大$/, (o, t) => whole(T.cloudTree({ ...o, n: 5, r: L(5, 14, t), marks: 0 }))),
  ...cloud(/^(簇间|里外)深浅$/, (o, t) =>
    whole(T.cloudTree({ c: T.contrast(o.c as T.Tone, t), r: 14.5, trunk: 9, wide: 1.1 })),
  ),
  [/^小花多大$/, paper((t) => T.cherryAt(32, 33, L(9, 28, t))), /cherry/],
  [
    /^看得清的花$/,
    close(
      (t) =>
        mute(T.puff(32, 40, 37, T.CHERRY), 0.2) +
        many(L(0.6, 9, t), (i, _, g) => {
          const [x, y] = [
            [33, 33],
            [17, 25],
            [48, 23],
            [18, 46],
            [49, 45],
            [33, 14],
            [34, 54],
            [6, 38],
            [59, 36],
          ][i];
          return T.cherryAt(x, y, 9 * g, i * 31);
        }),
    ),
    /cherry/,
  ],
  [/^叶子多大$/, paper((t) => T.fanLeaf(32, L(38, 47, t), L(0.36, 1.12, t), -4, 1)), /ginkgo/],
  [/^叶子多大$/, paper((t) => T.mapleLeaf(32, L(33, 34, t), L(0.7, 2.1, t), 0)), /maple/],
  [/^黄了几成$/, paper((t) => T.fanLeaf(33, 44, 1.02, -4, t))],
  [
    /^红了几成$/,
    sky((t) =>
      whole(
        T.cloudTree({
          r: 13,
          marks: 0,
          trunk: 11,
          c: (i) => {
            const k = ease(
              t * 1.5,
              [0.36, 0.16, 0.5, 0.42, 0.24, 0.56][i % 6] - 0.16,
              [0.36, 0.16, 0.5, 0.42, 0.24, 0.56][i % 6] + 0.44,
            );
            return k < 0.5 ? T.blend(T.GREEN, T.GOLD, k * 2) : T.blend(T.GOLD, T.MAPLE, k * 2 - 1);
          },
        }),
      ),
    ),
    /maple/,
  ],
  [
    /^地上几片落叶$/,
    grass((t) =>
      many(L(1, 14, t), (i, _, g) => T.fanLeaf(fallen[i][0], fallen[i][1] + 5, 0.36 * g, turned[i], 1)),
    ),
    /ginkgo/,
  ],
  [
    /^地上几片落叶$/,
    grass((t) =>
      many(L(1, 14, t), (i, _, g) =>
        T.mapleLeaf(fallen[i][0], fallen[i][1], 0.68 * g, turned[i], T.MAPLE[i % 3]),
      ),
    ),
    /maple/,
  ],
  /* 分层树 */
  [
    /^多高$/,
    sky((t) =>
      measured(whole(T.tieredTree({ tall: L(25, 49, t), pad: L(9, 12, t), fat: L(5, 8, t) })), L(30, 5, t)),
    ),
    /tiered/,
  ],
  [
    /^几层$/,
    sky((t) => whole(T.tieredTree({ n: L(1.6, 5, t), pad: 11.5, fat: L(9, 5.4, t), tall: 47 }))),
    /tiered/,
  ],
  [/^叶伞多大$/, sky((t) => whole(T.tieredTree({ pad: L(5.6, 14.6, t) }))), /tiered/],
  [/^底层伸多远$/, sky((t) => whole(T.tieredTree({ reach: L(0.3, 1.4, t), pad: 10.5 }))), /tiered/],
  [/^叶伞多厚$/, sky((t) => whole(T.tieredTree({ fat: L(3.6, 12, t) }))), /tiered/],
  [/^树干多粗$/, sky((t) => show(T.tieredTree({ thick: L(0.5, 2.8, t) }), "trunk")), /tiered/],
  [/^簇间深浅$/, sky((t) => whole(T.tieredTree({ c: T.contrast(T.GREEN, t), pad: 15, fat: 9.5 }))), /tiered/],
  /* 柱形树 */
  [
    /^多高$/,
    sky((t) =>
      measured(whole(T.columnTree({ tall: L(23, 52, t), w: L(9, 11.5, t), trunk: L(5, 9, t) })), L(33, 5, t)),
    ),
    /column/,
  ],
  [/^树干露多高$/, sky((t) => show(T.columnTree({ trunk: L(3, 25, t) }), "trunk")), /column/],
  [/^树干多粗$/, sky((t) => show(T.columnTree({ thick: L(0.5, 2.6, t), trunk: 17 }), "trunk")), /column/],
  [/^树冠多宽$/, sky((t) => whole(T.columnTree({ w: L(5.5, 20, t) }))), /column/],
  [/^叶子往外张$/, sky((t) => whole(T.columnTree({ open: t * 1.1, w: 12.5, tall: 50, trunk: 7 }))), /column/],
  [
    /^簇间深浅$/,
    sky((t) => whole(T.columnTree({ c: T.contrast(T.GREEN, t), w: 16, trunk: 6, tall: 51 }))),
    /column/,
  ],
  [/^叶子多大$/, paper((t) => T.leafOf("upright", L(18, 52, t))), /column/],
  /* 杉树 */
  [
    /^多高$/,
    sky((t) =>
      measured(whole(T.fir({ tall: L(21, 50, t), wide: L(13, 19, t), n: L(3, 5, t) })), L(35, 6, t)),
    ),
    /fir/,
  ],
  [/^树干露多高$/, sky((t) => show(T.fir({ trunk: L(3, 23, t), tall: 47 }), "trunk")), /fir/],
  [/^树干多粗$/, sky((t) => show(T.fir({ thick: L(0.5, 2.6, t), trunk: 14, tall: 47 }), "trunk")), /fir/],
  [/^底下多宽$/, sky((t) => whole(T.fir({ wide: L(8, 27, t), tall: 45 }))), /fir/],
  [/^几层$/, sky((t) => whole(T.fir({ n: L(2, 8, t), wide: 21, tall: 46 }))), /fir/],
  [
    /^一圈几片$/,
    paper((_, v) => {
      const n = Math.round(v);
      return (
        many(n, (i) =>
          leaf(
            32,
            32,
            28,
            Math.min(6.4, 62 / n),
            (i / n) * 360,
            i % 2 ? "#4c9360" : "#68ac74",
            C.grassX,
            false,
          ),
        ) +
        many(6, (i) => leaf(32, 32, 14, 4, i * 60 + 20, "#a9d066", "#68ac74", false)) +
        O(32, 32, 3.4, K.wood)
      );
    }),
    /fir/,
  ],
  [/^往下垂$/, close((t) => T.whorl(L(-4, 64, t), 0.06)), /fir/],
  [/^叶尖翘起$/, close((t) => T.whorl(20, L(-0.3, 1.1, t))), /fir/],
  [/^层间深浅$/, sky((t) => whole(T.fir({ deep: t, n: 4, wide: 23, tall: 48 }))), /fir/],
  /* 柳树 */
  [
    /^多高$/,
    sky((t) =>
      measured(
        whole(T.willow({ tall: L(30, 52, t), hang: L(0.62, 1.05, t), wide: L(0.78, 0.98, t) })),
        L(26, 4, t),
      ),
    ),
    /willow/,
  ],
  [
    /^树干多粗$/,
    sky((t) => show(T.willow({ thick: L(0.5, 2.3, t), hang: 0.62, tall: 51 }), "trunk")),
    /willow/,
  ],
  [/^树干多弯$/, sky((t) => show(T.willow({ bend: t * 1.5, hang: 0.6, tall: 51 }), "trunk")), /willow/],
  [/^大枝伸多远$/, sky((t) => show(T.willowBones(5, L(0.4, 1.08, t), 1, 0.7), "bough")), /willow/],
  [/^几股大枝$/, sky((t) => show(T.willowBones(L(2, 7, t), 0.96, 1, 0.7), "bough")), /willow/],
  [
    /^一股几条$/,
    close(
      (t) =>
        T.ribbon(
          (q) => [L(-6, 70, q), 34 - 58 * q + 38 * q * q],
          (q) => 5.6 - 3 * q,
          mix(K.wood, "#e4e8de", 0.3),
        ) +
        many(L(1, 9, t), (i, _, g) => {
          const x = [32, 47, 18, 39.5, 55, 25, 10, 62, 44][i],
            q = (x + 6) / 76,
            c = [1, 0, 2, 1, 2, 0, 1, 0, 2][i];
          return T.lock(
            x - 1,
            35 - 58 * q + 38 * q * q,
            x,
            35 - 58 * q + 38 * q * q + L(16, 40 - ((i * 7) % 12), g),
            3.2,
            T.GREEN[c],
            T.GREEN[c === 2 ? 3 : 2],
          );
        }),
    ),
    /willow/,
  ],
  [
    /^垂多长$/,
    sky((t) => show(T.willow({ hang: L(0.35, 1.3, t), tall: 51 }), "front", "back", "crown")),
    /willow/,
  ],
  [/^风里摆多大$/, sky((t) => whole(T.willow({ blow: t * 0.9, hang: 0.92 }))), /willow/],
  [/^叶子多大$/, paper((t) => T.leafOf("willow", L(18, 56, t))), /willow/],
  /* 小树苗 */
  [
    /^多高$/,
    sky((t) => measured(whole(T.sapling({ tall: L(17, 41, t), size: L(0.72, 1, t) })), L(27, 4, t))),
    /sapling/,
  ],
  [/^树干多粗$/, sky((t) => show(T.sapling({ thick: L(0.5, 2.3, t) }), "trunk")), /sapling/],
  [/^几簇叶子$/, sky((t) => show(T.sapling({ n: L(1, 5, t) }), "leaf", "trunk")), /sapling/],
  [/^歪多少$/, sky((t) => whole(T.sapling({ lean: t * 0.95 }))), /sapling/],
  [/^扶着的木棍$/, sky((t) => show(T.sapling({ stake: L(0.16, 1, t), tall: 43 }), "stake")), /sapling/],
  [
    /^簇间深浅$/,
    sky((t) => whole(T.sapling({ c: T.contrast(T.SPRING, t), size: 1.3, tall: 37 }))),
    /sapling/,
  ],
  [/^叶子多大$/, paper((t) => T.leafOf("round", L(18, 50, t), T.SPRING)), /sapling/],
  /* 竹子 */
  [
    /^多高$/,
    sky((t) => measured(whole(T.bambooStand({ tall: L(18, 52, t), leaf: L(0.8, 1, t) })), L(36, 4, t))),
    /bamboo/,
  ],
  [/^几根$/, sky((t) => whole(T.bambooStand({ n: L(1, 7, t), sprays: 1 }))), /bamboo/],
  [/^多粗$/, sky((t) => show(T.bambooStand({ thick: L(0.45, 2.1, t) }), "culm")), /bamboo/],
  [
    /^散多开$/,
    sky((t) => whole(T.bambooStand({ n: 5, room: L(0.36, 1.85, t), sprays: 1, nod: 0.1 }))),
    /bamboo/,
  ],
  [
    /^一节多长$/,
    sky((t) => show(T.bambooStand({ node: L(5.4, 19, t), thick: 1.9, room: 1.1, sprays: 1 }), "culm")),
    /bamboo/,
  ],
  [/^梢头低多少$/, sky((t) => whole(T.bambooStand({ nod: L(0, 1.05, t), sprays: 1 }))), /bamboo/],
  [/^叶子多密$/, sky((t) => show(T.bambooStand({ sprays: L(0.6, 5, t) }), "leaf")), /bamboo/],
  [/^叶子多长$/, paper((t) => T.leafOf("bamboo", L(20, 60, t))), /bamboo/],
  /* 造型松 */
  [
    /^多高$/,
    sky((t) => measured(zoom(whole(T.pine()), L(0.66, 0.96, t), 32, 57, L(0.48, 1.02, t)), L(32, 5, t))),
    /cloud-pine/,
  ],
  [/^树干多粗$/, sky((t) => show(T.pine({ thick: L(0.5, 1.9, t) }), "trunk")), /cloud-pine/],
  [
    /^树干多弯$/,
    sky(
      (t) =>
        T.gnarl(L(0, 15, t)) +
        mute(T.cloudPad(32, 26, 20, 14) + T.cloudPad(15, 36, 10, 8) + T.cloudPad(50, 38, 10, 8)),
    ),
    /cloud-pine/,
  ],
  [/^几层云片$/, sky((_, v) => show(T.pine({ n: clamp(v, 1, 9) * 0.66 }), "pads"))],
  [/^云片多大$/, sky((t) => show(T.pine({ size: L(0.55, 1.3, t) }), "pads"))],
  [/^云片多厚$/, sky((t) => show(T.pine({ fat: L(0.5, 1.6, t) }), "pads"))],
  [/^横枝伸多远$/, sky((t) => show(T.pine({ reach: L(0.45, 1.25, t), size: 0.86 }), "limb", "pads"))],
  [/^叶子多大$/, paper((t) => T.leafOf("round", L(18, 50, t), T.PINE)), /cloud-pine/],
  /* 椰子树 */
  [/^树干多高$/, sky((t) => show(T.palm({ tall: L(13, 41, t), len: 0.86, bow: 0.4 }), "trunk")), /palm/],
  [/^树干多粗$/, sky((t) => show(T.palm({ thick: L(0.6, 2.5, t), bow: 0.3 }), "trunk")), /palm/],
  [/^树干多弯$/, sky((t) => show(T.palm({ bow: L(0, 1.05, t), len: 0.86 }), "trunk")), /palm/],
  [
    /^几道环纹$/,
    sky((t) => {
      const d = "M17 66Q19 40 25 12H40Q46 40 48 66Z";
      return (
        P(d, "#c08e60") +
        clip(
          d,
          many(L(3, 13, t), (i, _, g) => {
            const h = 54 / L(3, 13, t),
              y = 62 - i * h;
            return (
              S(`M14 ${f(y - 1.5)}Q33 ${f(y + 5.5)} 51 ${f(y - 1.5)}`, K.woodD, 2.6 * g) +
              S(`M14 ${f(y - 4)}Q33 ${f(y + 3)} 51 ${f(y - 4)}`, "#e0b386", 1.6 * g)
            );
          }) + P("M39 10H52V68H40Q41 40 36 12Z", K.woodD, 0.32),
        ) +
        mute(G(T.crown(0, 0, 1.15, 0.7, 7), "translate(32.500 11)"))
      );
    }, 62),
  ],
  [/^几片大叶$/, sky((t) => show(T.palm({ n: L(2, 9, t), len: 1.08, tall: 35 }), "leaf")), /palm/],
  [/^叶子往下弯$/, sky((t) => show(T.palm({ droop: L(0, 1.9, t), tall: 35 }), "leaf"))],
  [/^叶子多长$/, sky((t) => show(T.palm({ len: L(0.5, 1.3, t), tall: 34 }), "leaf")), /palm/],
  [/^叶子多宽$/, paper((t) => T.frond(L(6, 27, t))), /palm/],
  [
    /^几颗椰子$/,
    sky(
      (_, v) =>
        mute(
          P("M27 62Q29 40 28 20H37Q38 40 42 62Z", "#bd8a5c") +
            S("M29 54H40M29 46H39M29 38H38", K.woodD, 1.8) +
            T.crown(32, 19, 1.3, 0.8, 7),
        ) + T.nuts(32, 18, 1.35, v),
      62,
    ),
  ],
  /* 梅树 */
  [
    /^多高$/,
    sky((t) => measured(zoom(plum({ twigs: 2 }), L(0.62, 0.92, t), 32, 57, L(0.46, 1, t)), L(31, 4, t))),
    /plum/,
  ],
  [
    /^树干多粗$/,
    sky((t) => {
      const q = T.limbs({ thick: L(0.5, 2.2, t), from: 24, twigs: 1 });
      return q.art + mute(T.plumTip(q.tips));
    }),
    /plum/,
  ],
  [
    /^树干多弯$/,
    sky((t) => {
      const tips: Pt[] = [
          [14, 21],
          [50, 21],
          [23, 10],
          [41, 10],
          [32, 4],
        ],
        bits = tips.map(([x, y]) => S(`M32 31Q${f(L(32, x, 0.7))} 28 ${x} ${y}`, K.woodD, 3)).join("");
      return mute(bits + T.plumTip([...tips, [19, 26], [45, 26], [28, 17], [37, 18]])) + T.gnarl(L(0, 15, t));
    }),
    /plum/,
  ],
  [/^几根大枝$/, sky((_, v) => plum({ n: clamp(v, 2, 7) })), /plum/],
  [/^枝条张多开$/, sky((t) => plum({ spread: L(0.16, 1.1, t) })), /plum/],
  [/^小枝多密$/, sky((t) => plum({ twigs: L(0, 5, t) })), /plum/],
  [
    /^几朵花$/,
    paper(
      (t) =>
        twig() +
        many(L(0.7, 9, t), (i, _, g) => {
          const [x, y] = [
            [32, 33],
            [13, 23],
            [50, 12],
            [16, 50],
            [54, 27],
            [23, 41],
            [41, 22],
            [30, 14],
            [43, 41],
          ][i];
          return plumAt(x, y, (i > 6 ? 7 : 9) * g);
        }),
    ),
    /plum/,
  ],
  [/^花多大$/, paper((t) => twig() + plumAt(L(34, 32, t), L(30, 31, t), L(6.5, 24, t))), /plum/],
  [
    /^几颗花苞$/,
    paper(
      (t) =>
        twig() +
        plumAt(17, 50, 9.5) +
        many(L(0.5, 9, t), (i, _, g) => {
          const [x, y, a] = [
            [36, 17, -30],
            [13, 22, -8],
            [57, 22, 60],
            [46, 9, -46],
            [22, 34, -50],
            [46, 33, 130],
            [36, 41, 120],
            [6, 34, -60],
            [54, 38, 150],
          ][i];
          return T.plumBud(x, y, 5 * g, a);
        }),
    ),
  ],
  /* 枯枝树 */
  [
    /^多高$/,
    sky((t) =>
      measured(zoom(T.limbs({ twigs: 2 }).art, L(0.62, 0.92, t), 32, 57, L(0.46, 1, t)), L(31, 4, t)),
    ),
    /bare/,
  ],
  [/^树干多粗$/, sky((t) => T.limbs({ thick: L(0.5, 2.2, t), from: 24, twigs: 1 }).art), /bare/],
  [/^多高开始分枝$/, sky((t) => T.limbs({ from: L(5, 30, t), twigs: 1.999 }).art)],
  [/^几根大枝$/, sky((_, v) => T.limbs({ n: clamp(v, 2, 7), twigs: 1 }).art), /bare/],
  [/^枝条张多开$/, sky((t) => T.limbs({ spread: L(0.16, 1.1, t), twigs: 1 }).art), /bare/],
  [/^枝梢往上翘$/, sky((t) => T.limbs({ up: L(-1.2, 1.9, t), twigs: 1, spread: 1 }).art)],
  [/^枝条多弯$/, sky((t) => T.limbs({ wave: L(0, 3.4, t), twigs: 1 }).art), /bare/],
  [/^小枝多密$/, sky((t) => T.limbs({ twigs: L(0, 5, t) }).art), /bare/],
  [
    /^还挂着几片叶$/,
    sky((t) => {
      const q = T.limbs({ twigs: 2 });
      return (
        mute(q.art, 0.36) +
        many(t * 14, (i, _, g) => {
          const [x, y] = q.tips[(i * 4) % q.tips.length];
          return leaf(
            x,
            y - 1,
            9.5 * g,
            3.6 * g,
            60 + ((i * 37) % 80),
            p.FALL[i % 3],
            mix(p.FALL[i % 3], "#7a3b22", 0.3),
            false,
          );
        })
      );
    }),
  ],
  /* 圣诞树 */
  [
    /^多高$/,
    sky((t) =>
      measured(zoom(whole(T.xmas({ balls: 6 })), L(0.6, 0.95, t), 32, 57, L(0.46, 0.98, t)), L(31, 7, t)),
    ),
    /christmas/,
  ],
  [
    /^几层$/,
    sky((t) => whole(T.fir({ n: L(2, 8, t), wide: 21, tall: 42 })) + T.star(32, 13, 5.4)),
    /christmas/,
  ],
  [/^底下多宽$/, sky((t) => whole(T.xmas({ wide: L(9, 27, t), balls: 5 }))), /christmas/],
  [/^挂几颗彩球$/, sky((t) => show(T.xmas({ balls: L(0.6, 16, t) }), "ball"))],
  [
    /^彩球多大$/,
    sky(
      (t) =>
        mute(
          many(15, (i) => {
            const x = -2 + i * 4.8;
            return (
              S(`M${f(x)} ${f(8 + i * 0.3)}l-5 9`, C.grassX, 2.8) +
              S(`M${f(x)} ${f(8 + i * 0.3)}l-6-6.500`, C.grassD, 2.8)
            );
          }) + S("M-2 7Q30 7 66 13", K.wood, 3.6),
        ) +
        S("M32 10V17", H.goldD, 1.8) +
        T.bauble(32, 17, L(5, 17.5, t), H.red),
      70,
    ),
  ],
  [/^绕几圈小灯$/, sky((_, v) => show(T.xmas({ balls: 0, loops: v }), "wire"))],
  [/^灯多亮$/, night((t) => xmasNight(t, 28)), /christmas/],
  [/^照多远$/, night((t) => xmasNight(1, L(14, 44, t))), /christmas/],
  [
    /^星星多大$/,
    sky((t) => mute(zoom(p.firOf(4, 19, 0.4, 42), 1.5, 32, 14, 1.35)) + T.star(32, 20, L(3.4, 19, t)), 70),
  ],
];
void [B, blade, 0 as unknown as Parts];
