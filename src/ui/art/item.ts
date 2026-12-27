/** 选中那一件的大小和朝向，和几样后来加的光影、草坡 */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  verge,
  melt,
  tuft,
  spin,
  ease,
  blade,
  cloud,
  f,
  gust,
  inside,
  land,
  many,
  mix,
  sun,
  tree,
  type Art,
} from "./kit";
import { branch, lawn } from "./light-wind";
import * as p from "./parts";

/** 靠墙角的一小块：上面是墙，脚下是草。low 是贴地那层暗，down 是从上往下的那层 */
const wall = (low: number, high: number, down: number) =>
  inside(
    B(0, 0, 64, 64, 0, "#cfe6e2") +
      B(10, 6, 44, 47, 3, "#fbe9cf") +
      many(6, (i) => P(`M10 ${f(8 + i * 7.6)}H54V${f(15.6 + i * 7.6)}H10Z`, "#a98a78", 0.09 * down * i)) +
      P(`M10 ${f(53 - high)}Q32 ${f(50 - high)} 54 ${f(53 - high)}V54H10Z`, "#8c6f6b", low * 0.42) +
      P(
        `M10 ${f(53 - high * 0.5)}Q32 ${f(51 - high * 0.5)} 54 ${f(53 - high * 0.5)}V54H10Z`,
        "#7a5f63",
        low * 0.45,
      ) +
      B(24, 25, 16, 28, 7, C.trunk) +
      P("M-2 52H66V68H-2Z", C.grassD) +
      verge(7, 61, 13, 9, [C.grass, C.grassL]),
  );

/** 平色草地上零星几簇草，只讲影子的图用来垫底：暗的一色，亮的一色 */
const wisps = (a: string, b: string) =>
  [
    [8, 24, 0.62],
    [55, 16, 0.6],
    [10, 61, 0.62],
    [52, 62, 0.6],
  ]
    .map(([x, y, s]) => tuft(x, y, s, 1.1, [a, a, b, b, b]))
    .join("");

const house = (k: number, turn = 0) =>
  `<g transform="translate(32 52) scale(${f(k)}) rotate(${f(turn)})"><path d="M-13-19H13V0H-13Z" fill="${C.cream}"/><path d="M3-19H13V0H3Z" fill="${C.creamD}"/><path d="M-5-10Q-5-14-1-14T3-10V0H-5Z" fill="${C.trunk}"/><path d="M-18-17L-3-33Q0-36 3-33L18-17Q19-15 16-15H-16Q-19-15-18-17Z" fill="#e2896f"/><path d="M0-35Q2-35 3-33L18-17Q19-15 16-15H6Z" fill="#c96f5c"/></g>`;
const ICE = "#cfe6ea",
  ICED = "#a9cbd3";
/** 一汪水冻到 t 成：岸边先结一圈，一块块往中间挤，最后合拢，裂开两道缝 */
const pondIce = (t: number, crack = 0) =>
  inside(
    B(0, 0, 64, 64, 0, C.grassL) +
      O(32, 34, 27, C.soilL, 21) +
      O(32, 34, 24.5, "#5f9fa6", 18.5) +
      O(32, 36, 16, "#4d8a96", 11) +
      many(t * 9, (i, _, g) => {
        /* 外面一圈七块，中间两块 */
        const a = i * 0.9 + 0.4,
          far = i < 7 ? 1 : 0.18,
          [x, y] = [32 + Math.cos(a) * 15.5 * far, 34 + Math.sin(a) * 11 * far],
          r = (i < 7 ? 9.4 : 12) * g;
        return O(x, y, r, i % 2 ? ICE : "#dcedef", r * 0.76);
      }) +
      (crack > 0
        ? S(
            `M${f(32 - 23 * crack)} ${f(34 + 7 * crack)}L27 35L35 31L${f(35 + 20 * crack)} ${f(31 - 8 * crack)}`,
            "#ffffff",
            2.6,
          ) +
          S(`M35 31L${f(35 + 8 * crack)} ${f(31 + 17 * crack)}`, "#ffffff", 2.2) +
          S(`M27 35L${f(27 - 4 * crack)} ${f(35 - 13 * crack)}`, ICED, 2, Math.min(1, crack * 2))
        : ""),
  );
/** 切开一块冰看侧面：多厚，里头有什么。k 是冰底多深，inner 画在冰里 */
const slab = (k: number, inner = "") =>
  inside(
    B(0, 0, 64, 64, 0, "#dff0ef") +
      B(0, 15, 64, 50, 0, "#4d8a96") +
      B(0, 15, 64, k, 0, "#7db3bf") +
      B(0, 15, 64, k * 0.45, 0, "#94c3cc") +
      inner +
      B(0, 13, 64, 4.4, 0, "#f4fbfb"),
  );
/** 从冰面裂下去的一道：上头宽，拐一下，底下尖 */
const fissure = (x: number, k: number, lean: number) =>
  P(
    `M${f(x - 3.6)} 15H${f(x + 3.6)}L${f(x + 1.4)} ${f(15 + k * 0.34)}L${f(x + lean + 2.8)} ${f(15 + k * 0.46)}L${f(x + lean)} ${f(15 + k)}L${f(x + lean * 0.4 - 0.4)} ${f(15 + k * 0.58)}L${f(x - 2.8)} ${f(15 + k * 0.44)}Z`,
    "#eef9f8",
  );
/** 冻在冰里的气泡：一摞一摞压扁的小圆片 */
const bubbled = (t: number) =>
  slab(
    38,
    many(0.6 + t * 4.4, (i, _, g) =>
      many([4, 3, 3, 2, 2][i], (j) =>
        O(
          [32, 13, 51, 22.5, 42][i] + (j % 2 ? 0.8 : -0.6),
          [45, 40, 38, 27, 26][i] - j * 5,
          [8, 5.6, 6, 3.8, 3.4][i] * (1 - 0.14 * j) * g,
          j % 2 ? "#d5ecec" : "#f2fbfa",
          2.7 * g,
        ),
      ),
    ),
  );
/** 水边一座小房子，底下是它的影子：影子有多清楚 */
const mirror = (t: number) =>
  inside(
    B(0, 0, 64, 34, 0, "#cfe6e2") +
      B(0, 33, 64, 32, 0, "#5f9fa6") +
      `<g opacity="${f(0.06 + 0.9 * t)}"><g transform="translate(0 67) scale(1 -1)">${G(house(0.86), "translate(0 -18)")}</g>` +
      B(8, 46, 20, 3, 1.5, "#5f9fa6") +
      B(33, 54, 24, 3, 1.5, "#5f9fa6") +
      "</g>" +
      G(house(0.86), "translate(0 -18)") +
      B(0, 32, 64, 3.4, 0, C.grass),
  );
const POND = "#6db1b8",
  DEEP = "#4f929e",
  FOAM = "#eaf6f3";
/** 球从水上滚过去，身后拖一道 V 字：波多大 */
const wake = (t: number) => {
  const arm = (far: number, wide: number, back: number, ink: string, k: number) =>
    [-1, 1]
      .map((s) =>
        S(
          `M${f(50 - back)} ${f(32 + s * 5)}Q${f(38 - back)} ${f(32 + s * (7 + far * 0.35))} ${f(5)} ${f(32 + s * far)}`,
          ink,
          wide,
          k,
        ),
      )
      .join("");
  return inside(
    B(0, 0, 64, 64, 0, POND) +
      (t > 0.02
        ? arm(L(9, 21, t), L(2, 7, t), 5, DEEP, 0.75) +
          arm(L(12, 27, t), L(1.4, 4.4, t), 0, FOAM, 1) +
          arm(L(5, 11, t), L(0.8, 2.6, t), 12, FOAM, 0.8)
        : "") +
      O(47, 33, 11, DEEP, 9, 0.7) +
      O(47, 30, 9.5, C.cream) +
      O(44, 27, 2.6, "#e9c98f") +
      O(51, 32, 2.6, "#e9c98f"),
  );
};
/** 一滴水落下去，圈一道道往外走：平得慢，外面那几道就还在 */
const rings = (t: number) =>
  inside(
    B(0, 0, 64, 64, 0, POND) +
      many(1.3 + t * 3.2, (i, _, g) => {
        const r = 7 + i * 7.4;
        return (
          `<ellipse cx="32" cy="40" rx="${f(r + 2.4)}" ry="${f((r + 2.4) * 0.6)}" fill="none" stroke="${DEEP}" stroke-width="${f(2.6 * g)}" opacity=".55"/>` +
          `<ellipse cx="32" cy="40" rx="${f(r)}" ry="${f(r * 0.6)}" fill="none" stroke="${FOAM}" stroke-width="${f((3.6 - i * 0.62) * g)}" stroke-linecap="round" stroke-dasharray="${f(r * 2.6)} ${f(1 + i * 2.4)}"/>`
        );
      }) +
      P("M32 9Q40 21 40 26A8 8 0 0 1 24 26Q24 21 32 9Z", FOAM) +
      O(29, 26, 2.6, "#ffffff"),
  );
export const art: Record<string, Art> = {
  "weather.ripple": ["sky", wake],
  "weather.settle": ["sky", rings],
  "weather.ice": ["grass", (t) => pondIce(t, Math.max(0, t * 3 - 2))],
  "weather.thick": ["grass", (t) => slab(L(6, 44, t), fissure(27, L(4, 38, t), L(1, 9, t)))],
  "weather.crack": [
    "grass",
    (t) =>
      slab(
        36,
        /* 没裂的时候留两道淡影 */
        G(fissure(31, 32, 6) + fissure(48, 25, 4), "translate(0 0)", 0.22 * (1 - ease(t, 0, 0.5))) +
          many(t * 4, (i, _, g) =>
            fissure([31, 12, 48, 21][i], [32, 22, 25, 14][i] * g, [6, 4, 4, 3][i] * g),
          ),
      ),
  ],
  "weather.bubble": ["grass", bubbled],
  "weather.mirror": ["sky", mirror],
  /* 三朵蘑菇：拉到底一模一样，越往上越各长各的 */
  "kit.all:vary": [
    "sky",
    (t) =>
      land(55, C.grass, C.grassD, 3) +
      [
        { x: 14, h: 0.62, w: 0.8, c: "#f0b45c" },
        { x: 50, h: 0.72, w: 1.12, c: "#f3a2b4" },
        { x: 32, h: 1.34, w: 1.06, c: "#e8836e" },
      ]
        .map((q) => {
          const h = 25 * L(1, q.h, t),
            w = 10.5 * L(1, q.w, t),
            c = mix("#e8836e", q.c, t),
            y = 57 - h;
          return (
            P(
              `M${f(q.x - 3.4)} ${f(y)}H${f(q.x + 3.4)}Q${f(q.x + 3)} ${f(57 - h * 0.3)} ${f(q.x + 4.2)} 57.500Q${f(q.x)} 60 ${f(q.x - 4.2)} 57.500Q${f(q.x - 3)} ${f(57 - h * 0.3)} ${f(q.x - 3.4)} ${f(y)}Z`,
              C.cream,
            ) +
            P(
              `M${f(q.x - w)} ${f(y)}A${f(w)} ${f(w * 0.95)} 0 0 1 ${f(q.x + w)} ${f(y)}Q${f(q.x + w)} ${f(y + 3.4)} ${f(q.x)} ${f(y + 3.4)}T${f(q.x - w)} ${f(y)}Z`,
              c,
            ) +
            O(q.x - w * 0.36, y - w * 0.42, w * 0.2, C.cream) +
            O(q.x + w * 0.34, y - w * 0.3, w * 0.15, C.cream)
          );
        })
        .join(""),
  ],
  "item.size": [
    "sky",
    (t) =>
      `<ellipse cx="32" cy="53" rx="${f(L(12, 27, t))}" ry="5" fill="${C.grassD}"/>${house(L(0.5, 1.28, t))}`,
  ],
  "item.yaw": [
    "grass",
    (t) => {
      const a = L(-180, 180, t);
      return `<circle cx="32" cy="32" r="22" fill="${C.grassL}"/><g transform="rotate(${f(a)} 32 32)"><path d="M32 12L43 37Q44 40 41 39L32 35L23 39Q20 40 21 37Z" fill="${C.cream}"/><path d="M32 12L43 37Q44 40 41 39L32 35Z" fill="${C.creamD}"/></g><circle cx="32" cy="32" r="3.500" fill="${C.trunk}"/>`;
    },
  ],
  "lights.ground": ["sky", (t) => wall(t, 15, 0)],
  "lights.groundReach": ["sky", (t) => wall(1, L(5, 38, t), 0)],
  "lights.depth": ["sky", (t) => wall(0, 0, t * 1.5)],
  /* 早晚和夜里的光 */
  "day.shade": [
    "grass",
    (t) => {
      const dark = mix("#8a7a4a", "#7d6cc4", t),
        deep = mix("#75683f", "#6656b0", t);
      return inside(
        B(0, 0, 64, 64, 0, "#f0c873") +
          wisps("#d9ae5e", "#fbe2a2") +
          O(43, 49, 25, dark, 9.5) +
          verge(4, 54, 15, 8.4, [deep, dark], 0, 1, 38, 62) +
          O(27, 29, 17, "#fff0cf") +
          P("M36 14.600A17 17 0 1 1 13 38.600A20 20 0 0 0 36 14.600Z", mix("#c9ae86", "#a894dc", t)),
      );
    },
  ],
  "day.root": [
    "sky",
    (t) => {
      const dim = (y: number, k: number) =>
        P(`M-2 ${y}Q8 ${y - 4} 18 ${y}T38 ${y}T58 ${y}T78 ${y}V68H-2Z`, "#1f4f60", k * t);
      return inside(
        verge(6, 67, 46, 11, [mix(C.grassD, C.grassX, t * 0.8)]) +
          dim(44, 0.34) +
          verge(6, 70, 39, 11, [C.grass, C.grassL], 0, 3, 7, 58) +
          dim(47, 0.26) +
          dim(56, 0.42),
      );
    },
  ],
  "day.air": [
    "sky",
    (t) => {
      const far = (c: string, k: number) => mix(c, "#fde9c4", Math.min(0.94, k * t));
      return inside(
        B(0, 0, 64, 64, 0, mix("#bfdfe2", "#fbe2b6", t)) +
          O(45, 19, L(8, 25, t), "#fff3cf", undefined, 0.55) +
          O(45, 19, L(7.5, 15, t), "#fff0c0", undefined, 0.8) +
          sun(45, 19, 7, 0) +
          P("M-2 31Q16 20 36 29T66 25V68H-2Z", far(C.grassX, 0.9)) +
          P("M-2 42Q20 32 42 40T66 37V68H-2Z", far(C.grassD, 0.6)) +
          tree(20, 46, 23, 9.6) +
          P("M-2 55Q22 46 66 53V68H-2Z", far(C.grass, 0.16)),
      );
    },
  ],
  "day.dawn": [
    "sky",
    (t) => {
      const y = L(9, 27, t),
        x = L(20, 11, t),
        reach = L(4, 27, t);
      return inside(
        B(0, 0, 64, 64, 0, mix("#bfe0e4", "#e9cfe0", t)) +
          O(x, y, L(9, 17, t), "#fff0dc", undefined, 0.55) +
          O(x, y, L(6.5, 9, t), mix("#fdeaa0", "#fff3cf", t)) +
          P("M-2 40Q30 33 66 39V68H-2Z", mix(C.grass, "#8fc08a", t)) +
          O(36 + reach * 0.8, 47 + reach * 0.16, L(9, 23, t), mix(C.grassD, "#6fa6a0", t), L(3.6, 5.4, t)) +
          tree(34, 48, 38, 12.5) +
          verge(5, 69, 16, 9.6, [mix(C.grassL, "#dcecb0", t), mix(C.grass, "#c3dba0", t)]),
      );
    },
  ],
  "day.flush": [
    "sky",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, mix("#bcdfe8", "#a9b8ea", t)) +
          P("M-2 27Q32 19 66 27V68H-2Z", mix("#cfe6e6", "#f3d0e0", t)) +
          P("M-2 38Q32 31 66 38V68H-2Z", mix("#dcece6", "#ffd9c6", t)) +
          O(32, 46, L(8, 13, t), mix("#f7efc9", "#fff0c4", t)) +
          cloud(20, 18, 0.92, 1, mix("#fffdf5", "#ffe6d2", t), mix(C.cloudD, "#c3b0dc", t)) +
          cloud(47, 31, 0.66, 1, mix("#fffdf5", "#ffe0cc", t), mix(C.cloudD, "#c3b0dc", t)) +
          P("M-2 51Q30 44 66 50V68H-2Z", mix(C.grassD, "#7fae92", t)),
      ),
  ],
  "day.low": [
    "sky",
    (t) => {
      const roll = (x: number, y: number, w: number, a: number) =>
        G(
          O(x, y, w, "#fffaf0", w * 0.26) +
            O(x - w * 0.45, y - w * 0.14, w * 0.5, "#fffaf0", w * 0.24) +
            O(x + w * 0.4, y - w * 0.1, w * 0.46, "#fffaf0", w * 0.22),
          "translate(0 0)",
          a,
        );
      return (
        B(5, 41, 54, 17, 7, C.soilD) +
        O(32, 41, 27, C.grass, 9) +
        verge(5, 44, 21, 9.6, [C.grass, C.grassD], 0, 0, 11, 54) +
        roll(40, 33, L(3, 19, t), L(0.1, 0.8, t)) +
        verge(5, 52, 18, 9.6, [C.grassL, C.grass], 0, 2, 9, 55) +
        roll(23, 44, L(3, 21, t), L(0.1, 0.92, t))
      );
    },
  ],
  /* 默认光：太阳钉在斜上方，天、草都是一整片干净的颜色。关着：太阳回到那道弧上，天分成早晚两头 */
  "day.plain": [
    "sky",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#bfe0f0") +
          (t < 0.99
            ? G(B(0, 0, 21, 64, 0, "#f6d5d6") + B(43, 0, 21, 64, 0, "#8f97d6"), "translate(0 0)", 1 - t)
            : "") +
          many(9, (k) => {
            const q = ((18 + k * 18) * Math.PI) / 180;
            return O(32 - Math.cos(q) * 25, 45 - Math.sin(q) * 31, 1.3, "#ffffff", undefined, 0.85 * (1 - t));
          }) +
          P("M-2 47Q30 41 66 46V68H-2Z", C.grass) +
          tuft(46, 52, 0.8) +
          sun(L(32, 25, t), L(14, 22, t), L(6.4, 9, t), L(0, 4.4, t)),
      ),
  ],
  "day.peak": [
    "sky",
    (_, v) => {
      /* 太阳沿着一道弧往上走，树的影子跟着缩短 */
      const a = (v * Math.PI) / 180,
        x = 33 - Math.cos(a) * 27,
        y = 47 - Math.sin(a) * 39,
        long = 15 / Math.tan(a);
      return inside(
        B(0, 0, 64, 64, 0, "#bfe0f0") +
          many(9, (i) => {
            const q = ((42 + i * 11) * Math.PI) / 180;
            return O(33 - Math.cos(q) * 27, 47 - Math.sin(q) * 39, 1.1, "#ffffff", undefined, 0.75);
          }) +
          P("M-2 47Q30 41 66 46V68H-2Z", C.grass) +
          O(35 + long, 55, 8.5 + long * 0.75, C.grassX, 3.8, 0.8) +
          tree(34, 55, 28, 10) +
          sun(x, y, 6.6, 2.6),
      );
    },
  ],
  "day.firm": [
    "grass",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, C.grassL) +
          wisps("#9fcb6b", "#e3f0a8") +
          melt(O(34, 39, 20, C.grassX, 14.5), C.grassX, 1 - t, 9, 34, 39, 20, 0.9) +
          O(27, 25, 15, "#fff4dc") +
          O(23, 20.5, 8, "#fffdf4", 7.4),
      ),
  ],
  "day.taper": [
    "grass",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, C.grassL) +
          /* 左边是根，影子一路往右，越远越宽越淡 */
          wisps("#9fcb6b", "#e3f0a8") +
          many(4, (i) =>
            P(
              `M12 33.500L67 ${f(L(28, 31 - i * 7.4, t))}V${f(L(49, 45 + i * 6.6, t))}L12 41.500Z`,
              C.grassX,
              0.42,
            ),
          ) +
          B(7, 5, 10, 35, 4, C.trunk) +
          B(12.5, 5, 4.5, 35, 3, C.trunkD),
      ),
  ],
  "day.punch": [
    "grass",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, mix("#a9c97a", "#e2ee96", t)) +
          P("M-2 66V30Q14 22 27 32T52 34T66 27V66Z", mix("#8db86c", "#2f7a5c", t)) +
          verge(6, 45, 27, 10, [mix("#a9c97a", "#eef5ae", t), mix("#a2c474", "#dbe98f", t)]) +
          P("M-2 66V42Q14 36 30 40T66 38V66Z", mix("#8db86c", "#2f7a5c", t)) +
          verge(5, 66, 19, 10, [mix("#94bd70", "#45946c", t)], 0, 2, 7, 58),
      ),
  ],
  "day.moon": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, mix("#16276a", "#2747ac", t)) +
          O(41, 19, L(12, 27, t), "#9cc0ff", undefined, L(0.05, 0.26, t)) +
          O(41, 19, L(12, 18, t), "#9cc0ff", undefined, L(0.05, 0.3, t)) +
          P(
            "M43.500 6.200A12.500 12.500 0 1 0 51.200 26.600A11.200 11.200 0 0 1 43.500 6.200Z",
            mix("#c8c5b4", "#fdf0c4", t),
          ) +
          P("M-2 47Q22 39 66 45V68H-2Z", mix("#1c3468", "#3a6fa8", t)) +
          many(7, (i) =>
            blade(
              2 + i * 10,
              69,
              24 + ((i * 2) % 3) * 6,
              10,
              [-4, 2, 4, -3, 3, -2, 5][i],
              mix(i % 2 ? "#1d3a70" : "#244680", i % 2 ? "#5c9cc4" : "#83bfdc", t),
            ),
          ),
      ),
  ],
  "area.woods": [
    "sky",
    (t) =>
      inside(
        land(40, C.grass, C.grassD, 5) +
          many(1 + t * 7, (i, _, g) => {
            const k = [0.52, 0.44, 0.48, 0.4, 0.62, 0.58, 0.7, 0.66][i] * g,
              x = [34, 14, 50, 26, 10, 56, 22, 44][i],
              y = [40, 39, 41, 38, 50, 52, 61, 62][i];
            return k > 0.02 ? tree(x, y, 46 * k, 18.5 * k) : "";
          }),
      ),
  ],
  "area.rocks": [
    "sky",
    (t) =>
      inside(
        land(34, C.grass, C.grassD, 5) +
          many(1 + t * 6, (i, _, g) =>
            p.rock(
              [38, 14, 54, 26, 9, 48, 30][i],
              [45, 41, 40, 53, 57, 58, 38][i],
              [20, 13, 12, 14, 12, 17, 9][i] * g,
              [15, 10, 9, 10, 9, 12, 7][i] * g,
              i % 2 > 0,
            ),
          ),
      ),
  ],
  "scene.wind": [
    "sky",
    (t) =>
      gust(L(2, 8, t), 18, L(12, 30, t), 4.4, C.cream, L(0.4, 1, t)) +
      gust(L(6, 14, t), 32, L(14, 34, t), 4.4, C.cream, L(0.4, 1, t), false) +
      verge(6, 67, L(23, 20, t), 10, [C.grass, C.grassD, C.grassL], L(0, 10, t), 0, L(4, 0, t), L(60, 54, t)),
  ],
  "scene.shade": [
    "grass",
    (t) =>
      /* 地上的一枝叶影来回晃：淡的是刚才在的地方，两道弧线是晃的方向 */
      inside(
        lawn() +
          G(spin(branch(0.3), L(0, -13, t), -4, 4), "translate(0 0)", 0.3 * t) +
          G(spin(branch(0.3), L(0, 7, t), -4, 4), "translate(0 0)", 0.84) +
          S("M34 57Q44 53 50 45", C.cream, 3.6, ease(t, 0.1, 0.8)) +
          S("M45 17Q53 23 56 31", C.cream, 3.6, ease(t, 0.3, 1)),
      ),
  ],
  "scene.cloud": [
    "sky",
    (t) => {
      /* 云和地上的影子一起往右飘 */
      const x = L(27, 42, t);
      return inside(
        land(38, C.grass, C.grassD, 1) +
          O(x, 51, 19, "#4c7d5b", 6, 0.85) +
          cloud(x, 19, 1) +
          S(
            `M${f(x - 21 - 13 * t)} 17h${f(13 * t)}M${f(x - 23 - 9 * t)} 26h${f(9 * t)}`,
            C.cream,
            3.6,
            ease(t, 0, 0.3),
          ) +
          S(`M${f(x - 24 - 9 * t)} 51h${f(9 * t)}`, C.cream, 3.6, ease(t, 0, 0.3)),
      );
    },
  ],
};
/** 岸边是沙底，往里一层层变深。t 是分得多清楚：0 几乎是一个颜色 */
const layered = (t: number) =>
  inside(
    B(0, 0, 64, 64, 0, C.grassL) +
      O(32, 34, 28, C.soil, 22) +
      O(32, 34, 25, mix("#86bfc0", "#e6d6a8", t), 19) +
      O(32, 34.5, 19.5, mix("#7fb9bc", "#8fd0cb", t), 14.4) +
      O(32, 35, 14, mix("#78b3b8", "#5fa9ae", t), 9.8) +
      O(32, 35.5, 8, mix("#72adb4", "#3d7f90", t), 5.2),
  );
/** 小房子的影子化开了多少：越往下越宽、越淡，散成几块 */
const softened = (t: number) =>
  inside(
    B(0, 0, 64, 34, 0, "#cfe6e2") +
      B(0, 33, 64, 32, 0, "#5f9fa6") +
      (t < 0.12
        ? `<g opacity=".85"><g transform="translate(0 67) scale(1 -1)">${G(house(0.86), "translate(0 -18)")}</g></g>`
        : many(4, (i) =>
            O(
              32 + (i % 2 ? 2.5 : -2) * t,
              38 + i * 6.4,
              11 + i * 0.8 + t * 4.5,
              i > 1 ? "#e0a08c" : "#d9e4d6",
              2.9 + t * 1.3,
              0.82 - t * 0.12 * (i + 1),
            ),
          )) +
      G(house(0.86), "translate(0 -18)") +
      B(0, 32, 64, 3.4, 0, C.grass),
  );
/** 水的几样，按名字找，见 knobs.ts */
export const waterKnobs: [RegExp, Art][] = [
  [/^分层$/, ["grass", layered]],
  [/^倒影柔和$/, ["sky", softened]],
  [/^倒影$/, ["sky", mirror]],
  [/^结冰$/, ["grass", (t) => pondIce(t)]],
  [/^裂纹$/, ["grass", (t) => pondIce(1, t)]],
];
