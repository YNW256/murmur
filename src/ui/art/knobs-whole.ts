/** 整件东西多高、多宽、多粗、多长、歪多少：画的就是那件东西自己，不用缩略图 */
import { B, C, G, L, O, P, S, f, leaf, many, mix, spin, zoom } from "./kit";
import { bellStem, cactus, iris, lilyLeaves, poppies, rape, rosette, wheat } from "./knobs-plants";
import { fern } from "./knobs-flora";
import { stair } from "./knobs-ground";
import { hanging, sleigh, street } from "./knobs-props";
import {
  balloon,
  bath,
  bed,
  bike,
  boat,
  easel,
  fountain,
  ladder,
  marks,
  pergola,
  scarecrow,
  shrine,
  slabShape,
  sundial,
  swing,
  vane,
} from "./knobs-yard";
import * as p from "./parts";
import { grass, measured, paper, sky, taller, whole, type Draw, type Rule } from "./stage";

const { K } = p;
/** 石碑，w 是半宽 */
const stele = (w = 17, top = 8) => {
  const d = slabShape(0.62, w, top);
  return (
    P(d, K.stone) +
    P(
      `M${f(32 + w * 0.55)} ${top + 1}Q${f(32 + w)} ${top + 4} ${f(32 + w)} ${top + 14}L${f(32 + w * 1.05)} 58H${f(32 + w * 0.6)}Z`,
      K.stoneD,
      0.8,
    ) +
    S(`M${f(32 - w * 0.78)} 24V46`, K.rim, 1.6, 0.7) +
    G(marks.rings(), `translate(${f(32 - 31 * 0.8)} ${top + 4}) scale(.8)`)
  );
};
/** 邮筒：正面看，圆顶的红箱子 */
const letterbox = () =>
  B(29, 34, 6.6, 24, 1.6, K.wood) +
  B(32.6, 34, 3, 24, 1.2, K.woodD, 0.6) +
  P("M17 36V20A15 14 0 0 1 47 20V36Q47 37.500 45.500 37.500H18.500Q17 37.500 17 36Z", "#d9604f") +
  P("M38 7Q47 11 47 20V36Q47 37.500 45.500 37.500H38Z", "#b34a40", 0.7) +
  S("M20 24Q20 13 28 10", "#f29b88", 2) +
  B(23, 21, 18, 4, 1.6, "#7d3329") +
  B(25, 28, 14, 6, 1, "#fffaf0") +
  S("M47 30V15", "#c98f35", 2.4) +
  P("M47 15H56V22H47Z", "#efbe4e");
/** 秋千、花藤拱门这些两边有腿的，整件摆正 */
const swingArt = () => whole(swing());
const poppyArt = () => whole(poppies());
const lily = () =>
  lilyLeaves() + bellStem(30, 57, 36, 1, 5, 0.86, 0.85) + bellStem(33, 57, 27, -1, 4, 0.76, 0.8);
const bird = () => whole(bath());

type Look = [art: () => string, top: number, fit?: number, thin?: number, half?: number];
/** 多高。thin 越小，矮的时候整个跟着缩；杆子上顶着东西的都这样，不然头会压扁 */
const HIGH: Record<string, Look> = {
  boulder: [() => p.rock(32, 57, 44, 40), 17, 1.24, 0.86, 23],
  "standing-stone": [() => p.rock(32, 57, 22, 46), 11, 1.1, 0.8],
  "stacked-stone": [
    () => p.rock(32, 57, 40, 19) + p.rock(31, 40, 30, 16, true, 1, 2) + p.rock(33, 26, 19, 13, false, 1, 4),
    13,
    1.14,
    0.72,
    20,
  ],
  "broken-stone": [() => p.rock(43, 57, 22, 26, true) + p.rock(25, 57, 24, 46), 11, 1.1, 0.8, 25],
  "mossy-stone": [() => p.rock(32, 57, 44, 40) + p.moss(0.75), 17, 1.2, 0.86, 23],
  fern: [() => fern(7, 46), 13, 1.08, 0.72, 31],
  daisy: [
    () =>
      [16, 32, 48]
        .map(
          (x, i) =>
            S(`M${L(32, x, 0.6)} 57Q${x} 40 ${x} ${22 - (i % 2) * 8}`, C.grassD, 2.4) +
            p.daisyOf(x, 22 - (i % 2) * 8, 9.5),
        )
        .join("") +
      leaf(32, 57, 15, 4.6, -30) +
      leaf(32, 57, 15, 4.6, -150),
    5,
    1,
    0.62,
    25,
  ],
  dandelion: [
    () =>
      S("M32 57Q31 40 32 22", C.grassD, 2.8) +
      leaf(32, 57, 18, 5, -28) +
      leaf(32, 57, 18, 5, -152) +
      p.puffOf(32, 18, 13),
    5,
    1,
    0.56,
  ],
  tulip: [() => p.tulipsOf(3), 10, 1.08, 0.66, 24],
  lavender: [() => p.spikesOf(5), 7, 1.04, 0.74, 23],
  hydrangea: [() => p.pomsOf(3), 9, 1.06, 0.7, 26],
  sunflower: [() => p.sunflowerOf(), 7, 1.04, 0.54],
  hosta: [() => p.hostaOf(), 27, 1.36, 0.72, 28],
  poppy: [poppyArt, 12, 1.1, 0.62, 26],
  iris: [() => iris(3), 9, 1.06, 0.66, 26],
  "lily-of-the-valley": [lily, 17, 1.18, 0.72, 29],
  cactus: [() => whole(cactus()), 8, 1.04, 0.7, 22],
  "stake-fence": [() => stakesRow(), 18, 1.2, 0.9, 26],
  "rail-fence": [() => railsRow(), 18, 1.24, 0.92, 32],
  "picket-fence": [() => p.picketsOf(5), 24, 1.38, 0.86, 29],
  "grape-arbor": [() => whole(pergola()), 10, 1.04, 0.84, 32],
  mushrooms: [() => p.mushroomOf(32, 57, 20, 1, 24), 15, 1.14, 0.8, 20],
  stump: [() => p.stumpOf(3, 1, 18, 30), 24, 1.3, 0.94, 27],
  signpost: [() => p.signOf(2), 13, 1.12, 0.62, 22],
  barrel: [() => p.barrelOf(), 15, 1.16, 0.9, 19],
  beehive: [() => p.skepOf(6, 0.7), 9, 1.02, 0.84, 26],
  "stone-lantern": [() => p.toroOf(), 10.5, 1.1, 0.72],
  "hanging-lamp": [() => whole(hanging()), 7, 1.02, 0.58, 24],
  "paper-lantern": [() => p.paperOf(), 5, 1, 0.6],
  shrine: [() => whole(shrine()), 7, 1.04, 0.8, 25],
  "street-lamp": [() => zoom(whole(street({ wreath: 0.9 })), 0.88, 32, 58), 1, 0.96, 0.5],
  reeds: [() => p.reedOf(), 12, 1.1, 0.72, 22],
  fountain: [() => whole(fountain()), 16, 1.14, 0.84, 28],
  scarecrow: [() => whole(scarecrow()), 5, 1, 0.52, 32],
  swing: [swingArt, 7, 1, 0.9, 30],
  tent: [() => p.tent(5, 0.6), 9, 1.04, 0.9, 28],
  stele: [() => stele(), 8, 1.06, 0.92, 19],
  birdbath: [bird, 16, 1.18, 0.86, 26],
  sundial: [() => whole(sundial({ pin: 0.5 })), 14, 1.1, 0.8],
  mailbox: [letterbox, 6, 1.02, 0.54, 25],
  weathervane: [() => whole(vane({ len: 40 })), 5, 1, 0.54, 24],
  ladder: [() => whole(ladder({ n: 6 })), 1, 0.94, 0.86, 18],
  easel: [() => whole(easel()), 1, 0.94, 0.66, 25],
};
/** 多宽、多粗、多长：高不变，只往两边长。[最窄, 最宽, 高] */
const WIDE: Record<string, [art: () => string, name: RegExp, lo: number, hi: number, high?: number]> = {
  "standing-stone": [() => p.rock(32, 57, 24, 46), /^多粗$/, 0.42, 1.9, 1.04],
  hydrangea: [() => p.pomsOf(3), /^多宽$/, 0.5, 1.12],
  hosta: [() => p.hostaOf(), /^铺多宽$/, 0.42, 1.16, 1.2],
  "grape-arbor": [() => whole(pergola()), /^多宽$/, 0.42, 1.04],
  stump: [() => p.stumpOf(3, 1, 18, 28), /^多粗$/, 0.42, 1.28, 1.04],
  bench: [() => p.benchOf(), /^多长$/, 0.42, 1.16, 1.06],
  barrel: [() => p.barrelOf(), /^多粗$/, 0.5, 1.4, 1.02],
  shrine: [() => whole(shrine()), /^多宽$/, 0.5, 1.14],
  tent: [() => p.tent(5, 0.6), /^多宽$/, 0.4, 1.1],
  pond: [() => p.waterOf(23, 16), /^多长$/, 0.44, 1.24],
};
const tilt =
  (art: () => string, deg = 17, y = 57): Draw =>
  (t) =>
    spin(art(), t * deg, 32, y);
/** 歪多少 */
const LEAN: Record<string, Draw> = {
  "standing-stone": tilt(() => p.rock(32, 57, 23, 46), 20),
  "stake-fence": (t) => stakesRow(t),
  "rail-fence": (t) => railsRow(t),
  "picket-fence": (t) => picketsRow(t),
  "stone-wall": (t) => shaky(t),
  "stone-arch": tilt(() => p.archOf(8, 13, 8, 1, 32, 57), 14),
  signpost: tilt(() => p.signOf(2), 19),
  scarecrow: tilt(() => whole(scarecrow()), 20),
  rowboat: (t) => spin(whole(boat()), L(0, 18, t), 32, 52),
  balloon: (t) => spin(zoom(whole(balloon()), 0.94, 32, 57), L(0, 20, t), 32, 40),
  bicycle: (t) => zoom(spin(whole(bike()), L(0, -13, t), 32, 57), L(1, 0.88, t), 32, 55),
  stele: tilt(() => stele(15, 11), 17),
  mailbox: tilt(letterbox, 19),
  weathervane: tilt(() => whole(vane({ len: 40 })), 18),
};
/** 一排木桩，t 越大越东倒西歪 */
function stakesRow(t = 0) {
  return many(4, (i) => {
    const x = 11 + i * 14,
      h = [36, 39, 34, 38][i],
      a = [-15, 11, 17, -12][i] * t;
    return spin(
      B(x - 4, 57 - h, 8, h, 1.6, K.wood) +
        B(x + 0.8, 57 - h, 3.2, h, 1.2, K.woodD, 0.55) +
        O(x, 57 - h, 4, "#efd0a2", 1.8),
      a,
      x,
      57,
    );
  });
}
/** 横杆栅栏 */
function railsRow(t = 0) {
  const lean = [-13, 10, -9].map((a) => a * t),
    at = (i: number, up: number) => {
      const q = (lean[i] * Math.PI) / 180;
      return [12 + i * 20 + Math.sin(q) * up, 57 - Math.cos(q) * up];
    },
    bar = (up: number) =>
      [0, 1]
        .map((i) => {
          const [a, b] = at(i, up),
            [c, d] = at(i + 1, up);
          return S(`M${f(i ? a : a - 9)} ${f(b)}L${f(i ? c + 9 : c)} ${f(d)}`, K.woodL, 4.6);
        })
        .join("");
  return (
    bar(29) +
    bar(14) +
    many(3, (i) =>
      spin(
        B(8.5 + i * 20, 18, 7, 40, 1.6, K.wood) +
          B(12.6 + i * 20, 18, 2.9, 40, 1.2, K.woodD, 0.55) +
          O(12 + i * 20, 18, 3.5, "#efd0a2", 1.6),
        lean[i],
        12 + i * 20,
        57,
      ),
    )
  );
}
/** 尖头栅栏 */
function picketsRow(t = 0) {
  return (
    S(
      `M3 ${f(L(35, 33, t))}L61 ${f(L(35, 38, t))}M3 ${f(L(48, 47, t))}L61 ${f(L(48, 50, t))}`,
      K.woodD,
      3.6,
    ) +
    many(5, (i) => {
      const x = 9 + i * 11.5;
      return spin(
        p.board(x - 4, 21, 8, 36, i % 2 ? K.woodL : K.wood, 1),
        [-14, 10, 17, -9, 13][i] * t,
        x,
        57,
      );
    })
  );
}
/** 矮石墙：一块块往外歪 */
function shaky(t: number) {
  return many(4, (j) =>
    many(j % 2 ? 5 : 4, (i) => {
      const w = 13.4,
        x = 32 + (i - (j % 2 ? 2 : 1.5)) * w,
        a = Math.max(5, x - w / 2 + 0.5),
        b = Math.min(59, x + w / 2 - 0.5),
        y = 57 - (j + 1) * 9.6,
        q = [0.7, -1, 0.5, 1.1, -0.8][(i * 2 + j * 3) % 5] * t;
      return b - a < 3
        ? ""
        : G(
            B(a, y, b - a, 9, 2, mix(K.stoneX, K.stoneD, 0.6)) +
              B(a, y, b - a, 7.8, 2, mix(K.stoneD, K.stoneL, ((i * 5 + j * 3) % 7) / 6)),
            `translate(${f(q * 1.4 * j)} ${f(Math.abs(q) * 0.9)}) rotate(${f(q * (3 + j * 3))} ${f(x)} ${f(y + 5)})`,
          );
    }),
  );
}
/** 花藤拱门，左右撑开多少 */
const gateway = (w: number) =>
  [-1, 1]
    .map((s) => {
      const x = 32 + s * w;
      return B(x - 2.6, 26, 5.2, 32, 1.4, s < 0 ? K.wood : K.woodD) + S(`M${f(x)} 34h0`, K.woodL, 2);
    })
    .join("") +
  S(`M${f(32 - w)} 28C${f(32 - w)} 6 ${f(32 + w)} 6 ${f(32 + w)} 28`, K.wood, 5.4) +
  S(`M${f(32 - w + 1)} 26C${f(32 - w + 1)} 7 ${f(32 + w - 3)} 7 ${f(32 + w - 2)} 24`, K.woodL, 1.6) +
  many(16, (i) => {
    const k = i / 15,
      a = Math.PI * (1.28 - 1.56 * k),
      x = 32 + Math.cos(a) * w * 1.04,
      y = k < 0.16 || k > 0.84 ? L(50, 30, k < 0.16 ? k / 0.16 : (1 - k) / 0.16) : 27 - Math.sin(a) * 15;
    return leaf(
      k < 0.16 ? 32 - w : k > 0.84 ? 32 + w : x,
      y,
      8,
      3.6,
      40 + ((i * 67) % 160),
      i % 3 ? C.grass : C.grassL,
      C.grassD,
      false,
    );
  });

const only = (id: string) => new RegExp(`^${id}$`);
export const wholes: Rule[] = [
  ...Object.entries(HIGH).map(([id, [art, top, fit = 1, thin, half]]): Rule => [
    /^多高$/,
    sky((t) => taller(art(), top, t, fit, thin, half)),
    only(id),
  ]),
  ...Object.entries(WIDE).map(([id, [art, name, lo, hi, high = 1]]): Rule => [
    name,
    (id === "pond" ? grass : sky)((t) => zoom(art(), L(lo, hi, t), 32, id === "pond" ? 32 : 57, high)),
    only(id),
  ]),
  ...Object.entries(LEAN).map(([id, draw]): Rule => [/^歪多少$/, sky(draw), only(id)]),
  /* 田里的：一整排，按真的高矮长 */
  [
    /^多高$/,
    sky((t) => {
      const h = L(10, 31, t);
      return measured(
        many(5, (i) => wheat(9 + i * 10, h - (i % 2) * 2, L(0.62, 0.92, t), 0)),
        58 - h - L(11, 17, t),
      );
    }),
    /^wheat-field$/,
  ],
  [
    /^多高$/,
    sky((t) => {
      const h = L(11, 45, t);
      return measured(
        many(3, (i) => rape(14 + i * 17, h - (i % 2) * 3, L(0.7, 1, t))),
        58 - h - L(5, 8, t),
      );
    }),
    /^rapeseed-field$/,
  ],
  [/^多大$/, paper((t) => rosette(32, 32, L(8, 28, t), 4, 0.6)), /^succulent$/],
  [
    /^铺多宽$/,
    sky((t) =>
      many(L(2, 9, t), (i, _, g) => {
        const x = 32 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 6.6,
          h = [22, 15, 17, 24, 13, 16, 21, 12, 15][i];
        return (
          S(
            `M${f(x)} 58Q${f(x)} ${f(58 - h * 0.6)} ${f(x + (x - 32) * 0.1)} ${f(58 - h * g)}`,
            C.grassD,
            2.2,
          ) +
          p.cloverLeaf(
            x + (x - 32) * 0.1,
            58 - h * g,
            6.6 * g,
            3,
            0.5,
            i % 2 ? C.grass : "#7cb35c",
            (i * 23) % 40,
          )
        );
      }),
    ),
    /^clover$/,
  ],
  [/^多大$/, sky((t) => p.heapAt(L(0.42, 1.5, t))), /^stone-pile$/],
  [/^多宽$/, sky((t) => stair({ w: L(9, 38, t) })), /^stone-steps$/],
  [/^歪多少$/, sky((t) => stair({ w: 30, skew: t })), /^stone-steps$/],
  [/^多宽$/, sky((t) => gateway(L(8, 24, t))), /^flower-arch$/],
  [/^歪多少$/, sky((t) => spin(gateway(17), t * 15, 32, 57)), /^flower-arch$/],
  [/^多长$/, sky((t) => zoom(whole(sleigh({ gifts: 2 })), L(0.52, 1.08, t), 32, 57, 0.96)), /^sleigh$/],
  [
    /^多宽$/,
    sky((t) => {
      /* 从后头看：两道雪橇板隔多远 */
      const w = L(8, 25, t);
      return (
        [-1, 1]
          .map((s) =>
            S(
              `M${f(32 + s * w * 0.8)} 56V44M${f(32 + s * w * 0.8 - 4)} 57H${f(32 + s * w * 0.8 + 4)}`,
              K.woodD,
              4,
            ),
          )
          .join("") +
        P(
          `M${f(32 - w)} 22Q${f(32 - w * 1.06)} 46 ${f(32 - w * 0.86)} 47H${f(32 + w * 0.86)}Q${f(32 + w * 1.06)} 46 ${f(32 + w)} 22Z`,
          K.wood,
        ) +
        P(
          `M${f(32 - w * 0.8)} 24Q${f(32 - w * 0.84)} 41 ${f(32 - w * 0.7)} 42H${f(32 + w * 0.7)}Q${f(32 + w * 0.84)} 41 ${f(32 + w * 0.8)} 24Z`,
          "#d9604f",
        ) +
        P(`M32 24H${f(32 + w * 0.8)}Q${f(32 + w * 0.84)} 41 ${f(32 + w * 0.7)} 42H32Z`, "#bd5142", 0.6) +
        S(`M${f(32 - w)} 22Q32 14 ${f(32 + w)} 22`, K.woodL, 5)
      );
    }),
    /^sleigh$/,
  ],
  [/^多宽$/, sky((t) => stele(L(7, 25, t))), /^stele$/],
  [/^多大$/, sky((t) => zoom(whole(bed()), L(0.42, 1.16, t), 32, 57)), /^flower-bed$/],
];
