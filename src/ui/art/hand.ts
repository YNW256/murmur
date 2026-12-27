import { G, P, f, mix } from "./kit";
import { g, m } from "./icons";

/** 手只有这一套，三个姿势，指尖都朝左下、手臂从右上来：
 *  pet 手腕放松、指尖垂下来抚过草；press 手掌放平往下按；pinch 拇指和食指捏着东西。
 *  都按 100 格画，掌、食指、拇指连成一整块，后面三根手指一根比一根深，不画指甲和指节。 */
type Pt = [number, number];
/** 一根手指：沿一条弯线走，粗细从 r0 收到 r1，指尖是圆的 */
const finger = (a: Pt, bend: Pt, tip: Pt, r0: number, r1: number) => {
  const off = (p: Pt, d: Pt, r: number, s: number): Pt => {
      const n = Math.hypot(d[0], d[1]);
      return [p[0] + (d[1] / n) * r * s, p[1] - (d[0] / n) * r * s];
    },
    d0: Pt = [bend[0] - a[0], bend[1] - a[1]],
    d1: Pt = [tip[0] - bend[0], tip[1] - bend[1]],
    dm: Pt = [tip[0] - a[0], tip[1] - a[1]],
    rm = (r0 + r1) / 2,
    at = (p: Pt, d: Pt, r: number, s: number) => {
      const q = off(p, d, r, s);
      return `${f(q[0])} ${f(q[1])}`;
    };
  return `M${at(a, d0, r0, 1)}Q${at(bend, dm, rm, 1)} ${at(tip, d1, r1, 1)}A${r1} ${r1} 0 0 1 ${at(tip, d1, r1, -1)}Q${at(bend, dm, rm, -1)} ${at(a, d0, r0, -1)}Z`;
};
export type Pose = "pet" | "press" | "pinch";
export type HandShape = {
  /** 后面的手指，从最远的画起 */ far: string[];
  body: string;
  /** 袖口：位置、角度 */ cuff: [x: number, y: number, deg: number];
  /** 碰到东西的那一点，画的时候对准它 */ touch: Pt;
};
export const poses: Record<Pose, HandShape> = {
  pet: {
    far: [
      finger([46, 44], [33, 50], [28, 72], 7, 5.6),
      finger([44, 42], [26, 48], [18.5, 70], 7, 5.9),
      finger([42, 40], [21, 45], [11, 62.5], 7, 6),
    ],
    body: "M84 30C76 30 68 24.500 56 24.500C43 24.500 32 32 22 40.500C15 46.500 9.500 51 8.300 55.300C6.800 61 12.500 64.800 17.800 61.800C24 58.200 30 51.500 38 50.800C42.500 50.500 43.800 52.500 43 56.500C42.200 60.500 39.800 64.500 39 69C38 75.500 45 78.800 49.500 74.200C53.500 69.800 56 64 61.500 59.500C67.500 54.500 75 52.500 84 52.500Z",
    cuff: [90, 41, 0],
    touch: [22, 74],
  },
  press: {
    far: [
      finger([56, 45], [38, 41], [26, 47], 6.5, 5.4),
      finger([54, 49], [34, 45], [15.5, 54], 7, 5.7),
      finger([52, 54], [32, 51], [10, 62.5], 7, 5.9),
    ],
    body: "M73 10C69 22 66 31 59 38C51 45 38 50 28 56C21 60 15.500 63 12.500 66C8 71 12 77.500 18.500 76.500C27 75 35 70.500 43 69.500C47.500 69 48.500 71 46.500 74C44 77.500 40 80.500 37.500 83.500C33.500 89 39 94.500 45 92.500C54 89.500 62 87.500 70 83C80 77 83.500 68 85.500 57C87.500 45 91 32 95 20Z",
    cuff: [86, 12, -72],
    touch: [40, 88],
  },
  pinch: {
    far: [finger([50, 29], [15, 23], [15, 46], 7.5, 5.6), finger([50, 29], [20, 26], [20, 54.5], 7.5, 5.9)],
    body: "M80 12C70 14 62 13.500 52 17C39 21.500 28 30 23 42C19.500 50.500 17.500 60 18.300 66.500C19 72.500 26.800 73.200 28.600 67.200C30.500 61 33 54 38.500 49.500C42.500 46.500 46 48 45 52C43.500 58 36.500 62.500 31.500 66C26.500 69.500 29 77 35.500 76.200C44 75 53 70.500 59.500 63C66 55.500 72 46 88 38Z",
    cuff: [87, 21, -27],
    touch: [28, 73],
  },
};
export const SKIN = { c: "#f9caa9", d: "#eba888" };
const CUFF =
    "M-8.500-16.500H8Q11-16.500 11-13.500V13.500Q11 16.500 8 16.500H-8.500Q-11.500 16.500-11.500 13.500V-13.500Q-11.500-16.500-8.500-16.500Z",
  CUFF_LOW = "M-11.500 3H11V13.500Q11 16.500 8 16.500H-8.500Q-11.500 16.500-11.500 13.500Z";
/** 画一只手：碰到东西的那一点落在 (x,y)，k 是大小（1 时整只手约 64 格宽），deg 再转一点 */
export const handAt = (pose: Pose, x: number, y: number, k = 1, deg = 0, c = SKIN.c, d = SKIN.d) => {
  const q = poses[pose],
    n = q.far.length;
  return G(
    q.far.map((p, i) => P(p, mix(d, c, (i / n) * 0.95))).join("") +
      P(q.body, c) +
      G(
        P(CUFF, "#8fc4cd") + P(CUFF_LOW, "#7ab3bd"),
        `translate(${q.cuff[0]} ${q.cuff[1]}) rotate(${q.cuff[2]})`,
      ),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(k * 0.64)}) translate(${-q.touch[0]} ${-q.touch[1]})`,
  );
};
/** 分类图标里的手：平时单色，后面的手指和袖口淡一档；选中后上色。放法和 handAt 一样，按 48 格算大小 */
export const handTab = (pose: Pose, x: number, y: number, k = 1, deg = 0) => {
  const q = poses[pose],
    n = q.far.length;
  return g(
    "a1",
    q.far.map((p, i) => m(p, mix(SKIN.d, SKIN.c, (i / n) * 0.95), "s2")).join("") +
      m(q.body, SKIN.c) +
      g("", m(CUFF, "#8fc4cd", "s2"), `translate(${q.cuff[0]} ${q.cuff[1]}) rotate(${q.cuff[2]})`),
    `translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(k * 0.48)}) translate(${-q.touch[0]} ${-q.touch[1]})`,
  );
};
/** 手势提示里的手：手背朝人，从右下伸过来。指尖在 (0,0)，手指朝上，约 36×66 格。
 *  one 伸一根食指；two 食指中指并着；open 拇指食指张开捏合，两根手指各自包一层，好分开动，spot 是指尖底下垫的东西 */
export const tapHand = (how: "one" | "two" | "open", spot: (x: number, y: number) => string = () => "") => {
  const { c, d: dark } = SKIN;
  const mid = mix(c, dark, 0.45),
    curl = (x: number, y: number, r: number, q: string) =>
      P(finger([x, y + 13], [x, y + 6], [x, y], r, r), q);
  const index = P(finger([0, 27], [0, 12], [0, 0.4], 5.2, 4.7), c),
    thumb = P(finger([8, 42], [-5, 38], [-11.5, how === "open" ? 21 : 28.5], 6.4, 4.7), c);
  return (
    P("M4 54H26V69Q26 72 23 72H7Q4 72 4 69Z", "#8fc4cd") +
    P("M15 54H26V69Q26 72 23 72H15Z", "#7ab3bd") +
    curl(27.6, 28, 4.5, dark) +
    curl(19.4, 24.5, 4.9, mix(c, dark, 0.7)) +
    (how === "two" ? P(finger([10, 27], [10, 12], [10, -0.8], 5.2, 4.8), mid) : curl(10.4, 22.5, 5.1, mid)) +
    (how === "open"
      ? `<g class="mb">${spot(0, 0)}${index}</g><g class="ma">${spot(-11.5, 21)}${thumb}</g>`
      : thumb + index) +
    P(
      "M-5.200 24C-5.200 20 5.200 20 6 26C9 24 14 26 15 30C19 29 23 30 24 33.500C28 32.500 32 35 31.500 39.500C31 46 27.500 50 25.500 56.500H6.500C6 50 0 47 -3 40C-5 35.500 -5.200 30 -5.200 24Z",
      c,
    )
  );
};
