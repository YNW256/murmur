/** 后来添的几样围栏、灯和过冬的东西：每样一个样子，多高、多宽、几盏、几个都从它画出来 */
import { B, C, G, L, O, P, S, clamp, clip, f, leaf, many, spin, zoom } from "./kit";
import * as p from "./parts";
import { H, fire, measured, mute, sky, stake, taller, type Draw, type Rule } from "./stage";

const { K } = p;
const INK = {
  iron: "#5d7068",
  ironL: "#8ea197",
  ironD: "#43544d",
  bam: "#b9bd6e",
  bamL: "#dcdc9c",
  bamD: "#8c914c",
  snow: "#f7f6f1",
  snowD: "#c3d2e6",
  ice: "#a5bcdb",
};

/* ---------- 围栏 ---------- */
/** 铁艺围栏：一排带尖的铁条，两道横档 */
export const ironRow = (gap = 8) =>
  S("M2 29H62M2 49H62", INK.ironD, 3) +
  many(Math.ceil(40 / gap) + 1, (i) => {
    /* 从正中往两边排，格子变宽时中间的不跳 */
    const x = 32 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * gap;
    if (x < 9 || x > 55) return "";
    return (
      S(`M${x} 56V21`, INK.iron, 2.6) +
      P(`M${x} 11.500L${x + 3} 18L${x} 22L${x - 3} 18Z`, INK.iron) +
      P(`M${x} 11.500L${x - 3} 18L${x} 22Z`, INK.ironL)
    );
  }) +
  [4, 60]
    .map(
      (x) =>
        B(x - 3.4, 15, 6.8, 42, 1.4, INK.iron) +
        B(x - 3.4, 15, 2.6, 42, 1.2, INK.ironL, 0.7) +
        O(x, 11, 4.6, INK.iron) +
        O(x - 1.2, 9.6, 1.8, INK.ironL),
    )
    .join("");
/** 石栏杆。fat 小石柱多粗，chip 磕碰多少 */
export const baluster = (fat = 1, chip = 0, lost = 0) =>
  B(1, 50, 62, 7.4, 1.6, K.stoneD) +
  many(4, (i) => {
    const x = 17 + i * 10,
      w = 3.4 * fat;
    return G(
      P(
        `M${f(x - w * 0.8)} 50V47L${f(x - w * 0.45)} 45Q${f(x - w * 1.5)} 38 ${f(x - w * 0.45)} 29L${f(x - w * 0.8)} 26H${f(x + w * 0.8)}L${f(x + w * 0.45)} 29Q${f(x + w * 1.5)} 38 ${f(x + w * 0.45)} 45L${f(x + w * 0.8)} 47V50Z`,
        i % 2 ? K.stone : K.stoneL,
      ),
      "",
      1 - clamp(lost * 3 - [2, 0, 9, 1][i]),
    );
  }) +
  B(1, 19, 62, 7, 2.6, K.stoneL) +
  B(1, 23, 62, 3, 1.4, K.stone) +
  [6, 58]
    .map(
      (x) =>
        B(x - 5.4, 17, 10.8, 40.4, 1.6, K.stone) +
        B(x + 1, 17, 4.4, 40.4, 1.4, K.stoneD, 0.7) +
        B(x - 6.8, 14, 13.6, 4.4, 1.4, K.stoneL) +
        O(x, 9.6, 4.8, K.stoneL),
    )
    .join("") +
  many(chip * 6, (i, _, g) =>
    P(
      `M${[14, 36, 51, 25, 3, 61][i]} ${[18, 19, 18, 57, 30, 44][i]}l${f(4 * g)} ${f(3.4 * g)}l${f(3 * g)} ${f(-3.4 * g)}Z`,
      K.stoneX,
    ),
  );
/** 木格屏：一扇斜格子 */
export const latticeArt = () =>
  many(7, (i) => S(`M${-12 + i * 12} 54L${22 + i * 12} 20`, K.woodL, 2.6)) +
  many(7, (i) => S(`M${76 - i * 12} 54L${42 - i * 12} 20`, K.wood, 2.6)) +
  B(-2, 14, 11, 44, 0, "#d3e9e5") +
  B(55, 14, 11, 44, 0, "#d3e9e5") +
  S("M11 54H53M11 20H53", K.wood, 3.6) +
  [9, 55]
    .map(
      (x) =>
        B(x - 3.2, 14, 6.4, 43, 1.4, K.wood) +
        B(x + 0.6, 14, 2.6, 43, 1.2, K.woodD, 0.6) +
        P(`M${x - 5} 14.500L${x} 8.500L${x + 5} 14.500Z`, K.woodL),
    )
    .join("") +
  leaf(18, 52, 11, 4.4, -60) +
  leaf(22, 46, 10, 4, -130, C.grassL, C.grass) +
  O(17, 40, 3.8, C.pink) +
  O(17, 40, 1.5, C.sun);
/** 绳栏：两根桩子，一道垂着的粗绳 */
export const ropeArt = (lean = 0) =>
  S(`M12 27Q32 ${f(44)} 52 27`, H.ropeD, 5) +
  S(`M12 26.400Q32 ${f(43)} 52 26.400`, H.rope, 3) +
  spin(stake(11, 16, 57, 10), -lean, 11, 57) +
  spin(stake(53, 14, 57, 10), lean, 53, 57) +
  spin(B(5.4, 24.4, 11.2, 4, 1.8, H.rope), -lean, 11, 57) +
  spin(B(47.4, 24.4, 11.2, 4, 1.8, H.rope), lean, 53, 57);
/** 竹篱 */
export const bambooRow = (w = 5, gap = 10) =>
  many(Math.ceil(64 / gap) + 1, (n) => {
    const i = n % 6,
      x = 32 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * gap,
      h = [40, 43, 38, 42, 39, 44][i];
    return (
      B(x - w / 2, 57 - h, w, h, 1.2, i % 2 ? INK.bam : INK.bamL) +
      S(
        `M${f(x - w / 2)} ${42 - (i % 3) * 5}h${f(w)}M${f(x - w / 2)} ${53 - (i % 2) * 4}h${f(w)}`,
        INK.bamD,
        1.6,
      )
    );
  }) +
  B(0, 25, 64, w * 0.9, 2, INK.bamD) +
  B(0, 43, 64, w * 0.9, 2, INK.bamD);
/** 编条篱 */
export const wattleArt = (fat = 1, poke = 1) =>
  many(5, (i) => {
    const y = 23 - (10 - (i % 2) * 3) * poke;
    return B(5 + i * 12 - 2.4 * fat, y, 4.8 * fat, 57 - y, 1.4, K.woodD);
  }) +
  many(5, (j) => many(4, (i) => B(5 + i * 12 - 1.5, 22 + j * 7, 14.6, 6, 3, (i + j) % 2 ? K.woodL : K.wood)));
/** 月洞门。r 洞多大，up 顶上多高，deep 多深 */
export const moonArt = (r = 15, up = 6, deep = 0, w = 28) => {
  const y = 57.5 - r * 0.95,
    top = y - r - up,
    d = deep;
  return (
    (d
      ? P(
          `M${f(32 - w + d)} ${f(57 - d * 0.35)}V${f(top - d * 0.35)}H${f(32 + w + d)}V${f(57 - d * 0.35)}Z`,
          "#cdbfa5",
        )
      : "") +
    P(`M${f(32 - w)} 57V${f(top)}H${f(32 + w)}V57Z`, "#f8f0dd") +
    /* 门洞：露出后面的天，朝里的那一圈看得见墙有多厚 */
    O(32, y, r, "#b9ab92") +
    clip(
      `M${f(32 - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(32 + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(32 - r)} ${f(y)}Z`,
      O(32 + d, y - d * 0.35, r, "#d3e9e5") + B(0, 55, 64, 12, 0, C.soil),
    ) +
    B(32 - r * 0.62, 56.4, r * 1.24, 4, 0, C.soil) +
    `<circle cx="32" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${K.stoneD}" stroke-width="3.400"/>` +
    B(0, 57.6, 64, 8, 0, C.soil) +
    P(
      `M${f(28 - w)} ${f(top + 2)}L${f(32 - w)} ${f(top - 6)}H${f(32 + w)}L${f(36 + w)} ${f(top + 2)}Z`,
      "#7f8590",
    ) +
    many(Math.ceil((w * 2) / 9) + 1, (i) => {
      const x = 32 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9;
      return Math.abs(x - 32) > w ? "" : S(`M${f(x)} ${f(top - 5)}V${f(top + 1)}`, "#a9aeb6", 2.4);
    }) +
    B(30 - w, top - 8.4, w * 2 + 4, 3.6, 1.8, "#5f6570")
  );
};
/** 鸟居。w 半宽，fat 柱子多粗 */
export const toriiArt = (w = 17, fat = 5, up = 0.5) =>
  [-1, 1]
    .map((s) => S(`M${f(32 + s * w)} 57L${f(32 + s * (w - 1.4))} 16`, s < 0 ? H.red : H.redD, fat))
    .join("") +
  B(32 - w - 7, 25, w * 2 + 14, 4.4, 1, H.red) +
  B(30, 15, 4, 11, 0.8, H.redD) +
  P(
    `M${f(32 - w - 11)} ${f(11 - up * 6)}Q32 ${f(11 + up * 4)} ${f(32 + w + 11)} ${f(11 - up * 6)}L${f(32 + w + 9)} ${f(17 - up * 4)}Q32 ${f(17 + up * 3)} ${f(32 - w - 9)} ${f(17 - up * 4)}Z`,
    H.red,
  ) +
  P(
    `M${f(32 - w - 12)} ${f(9 - up * 6)}Q32 ${f(9 + up * 4)} ${f(32 + w + 12)} ${f(9 - up * 6)}L${f(32 + w + 11)} ${f(12.4 - up * 5)}Q32 ${f(12.4 + up * 3.4)} ${f(32 - w - 11)} ${f(12.4 - up * 5)}Z`,
    "#4f4a55",
  );

/* ---------- 灯 ---------- */
const wax = (x: number, y0: number, w: number, c: string, d: string) =>
  B(x - w / 2, y0, w, 52 - y0, 1.6, c) +
  B(x + w * 0.12, y0, w * 0.38, 52 - y0, 1.4, d, 0.7) +
  P(
    `M${f(x)} ${f(y0 - w * 1.15)}Q${f(x + w * 0.5)} ${f(y0 - 2)} ${f(x)} ${f(y0 - 0.6)}Q${f(x - w * 0.5)} ${f(y0 - 2)} ${f(x)} ${f(y0 - w * 1.15)}Z`,
    "#f7a03f",
  );
/** 蜡烛群。n 几支，fat 多粗，vary 高低差多少 */
export const candleArt = (n = 5, fat = 1, vary = 0.7) =>
  O(32, 53, 27, K.stoneD, 5.4) +
  O(32, 51.4, 27, K.stoneL, 5.2) +
  many(n, (i, _, g) => {
    const x = [32, 21, 43, 12.5, 51.5, 27, 38, 17, 47][i],
      h = 34 * (1 - vary * [0, 0.42, 0.3, 0.72, 0.62, 0.6, 0.78, 0.85, 0.9][i]);
    return G(wax(x, 52 - h, 7.4 * fat, "#f8ecd2", "#dcc7a4"), "", g);
  });
/** 玻璃罐里几只萤火虫 */
export const jarArt = (n = 5, x = 32, s = 1) =>
  G(
    B(-14, -36, 28, 36, 8, "#bfe0d2") +
      B(-14, -9, 28, 9, 5, "#8fb67a") +
      leaf(-6, -4, 19, 2.6, -80, C.grassD, C.grassX, false) +
      leaf(3, -4, 23, 2.6, -98, C.grass, C.grassD, false) +
      leaf(8, -4, 15, 2.6, -70, C.grassD, C.grassX, false) +
      S("M-9-29V-14", "#eefaf4", 3) +
      B(-9.4, -44, 18.8, 9.6, 2.6, K.woodL) +
      B(-9.4, -39, 18.8, 4.6, 2, K.wood) +
      many(n, (i, _, g) => {
        const [a, b] = [
          [4, -24],
          [-5, -17],
          [8, -15],
          [0, -30],
          [-8, -26],
          [2, -12],
          [9, -29],
          [-2, -22],
        ][i % 8];
        return O(a, b, 3.6 * g, "#f6f0a0", 3.6 * g, 0.55) + O(a, b, 1.9 * g, "#fff8c0");
      }),
    `translate(${f(x)} 57) scale(${f(s)})`,
  );
/** 铁艺路灯。n 几盏，size 灯多大，arm 臂多长，fat 杆多粗 */
export const lampArt = (o: { n?: number; size?: number; arm?: number; fat?: number } = {}) => {
  const { n = 2, size = 1, arm = 15, fat = 3.4 } = o,
    head = (x: number, y: number, s: number) =>
      G(
        P("M-4.500 0H4.500L6 10H-6Z", K.glow) +
          P("M-7 1L0-6L7 1Z", INK.ironD) +
          B(-5, 9.4, 10, 2.8, 1, INK.ironD),
        `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
      ),
    side = clamp(n - 1),
    third = clamp(n - 2);
  return (
    B(32 - fat / 2, 12, fat, 42, 1.2, INK.iron) +
    P("M25 57L27.500 48H36.500L39 57Z", INK.ironD) +
    B(29.4, 32, 5.2, 3, 1, INK.ironL) +
    (side < 1 ? G(head(32, 6, size * 1.1), "", 1 - side) : "") +
    (side > 0
      ? G(
          [-1, 1]
            .map(
              (s) =>
                S(
                  `M32 24C${f(32 + s * arm * 0.4)} 10 ${f(32 + s * arm * 0.9)} 10 ${f(32 + s * arm)} 17`,
                  INK.iron,
                  2.6,
                ) + head(32 + s * arm, 21, size),
            )
            .join("") + P("M32 2L34.600 9L32 12L29.400 9Z", INK.ironD),
          "",
          side,
        )
      : "") +
    (third > 0 ? G(head(32, 25, size * 0.92), "", third) : "")
  );
};
/** 一排挂着的灯笼 */
export const rackArt = (n = 3, size = 1) =>
  B(4, 10, 56, 4.4, 1.4, K.tileD) +
  [9, 55].map((x) => B(x - 2, 13, 4, 44, 1, K.wood)).join("") +
  B(7, 20, 50, 3.2, 1, K.woodD) +
  many(n, (i, _, g) => {
    const m = Math.ceil(n),
      x = 32 + (i - (m - 1) / 2) * Math.min(15, 40 / m),
      r = Math.min(7, 19 / m) * size;
    return G(
      S(`M${f(x)} 22V26`, K.woodD, 1.6) +
        O(x, 26 + r * 1.15, r, H.redL, r * 1.15) +
        O(x - r * 0.3, 26 + r, r * 0.4, K.glowL, r * 0.7) +
        B(x - r * 0.5, 25, r, 2, 0.8, K.woodD) +
        B(x - r * 0.5, 25.4 + r * 2.2, r, 2, 0.8, K.woodD),
      "",
      g,
    );
  });
/** 火把 */
export const torchArt = (s = 1) =>
  S("M32 57V32", K.wood, 5) +
  S("M33.400 57V32", K.woodD, 1.8, 0.7) +
  zoom(
    P("M24 22H40L36.500 34H27.500Z", K.iron) + S("M23 21H41", "#8b929d", 2.6) + fire(32, 22, 0.92),
    s,
    32,
    32,
  );
/** 天灯，飘在 (x, y) */
const kong = (x: number, y: number, s: number, c: string = "#f8b06a", d: string = "#e98a58") =>
  G(
    P("M-8 12L-11-2Q-11-13 0-13Q11-13 11-2L8 12Z", c) +
      P("M3 12L4-2Q4-11 0-13Q11-13 11-2L8 12Z", d, 0.6) +
      O(-3, 5, 4, "#ffe9ae", 5, 0.8) +
      B(-8.6, 11, 17.2, 2.6, 1, K.woodD),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const kongArt = (n = 4, s = 1, low = 0, high = 0, wide = 1) =>
  many(n, (i, _, g) => {
    const [x, y, k] = [
      [21, 42, 0.95],
      [44, 27, 0.8],
      [24, 15, 0.62],
      [52, 46, 0.6],
      [9, 24, 0.52],
      [36, 6, 0.5],
      [56, 10, 0.46],
      [7, 47, 0.5],
      [38, 52, 0.5],
    ][i];
    return kong(32 + (x - 32) * wide, i === 0 || i === 3 ? y - low : y - high * (i ? 1 : 0), k * s * g);
  });

/* ---------- 过冬的 ---------- */
/** 雪人。fat 肚子多胖 */
export const snowmanArt = (fat = 1) =>
  S("M22 30L9 22M9 22L7 17M9 22L4 23M42 30L55 21", K.woodD, 2.4) +
  O(32, 46, 14.5 * fat, INK.snow, 12.4) +
  O(32 + 5 * fat, 49, 8 * fat, INK.snowD, 8, 0.55) +
  O(32, 29, 10.4 * (0.5 + fat * 0.5), INK.snow, 9.6) +
  O(32, 15.5, 7.8, INK.snow, 7.4) +
  B(25, 20, 14, 4.2, 2, H.red) +
  P("M36 22L41 33L36.500 34L33.500 23Z", H.redD) +
  B(26, 1, 12, 8.4, 1.4, "#54505c") +
  B(22.6, 8, 18.8, 2.8, 1.4, "#54505c") +
  P("M32 15L41 16.800L32 18.400Z", "#ee8b4a") +
  [29.4, 34.4].map((x) => O(x, 13.6, 1.3, "#4c474e")).join("") +
  O(32, 28, 1.4, "#4c474e") +
  O(32, 33.5, 1.4, "#4c474e");
/** 雪屋。w 半宽，h 多高，door 门洞半宽，out 门洞伸多长，rows 几层 */
export const iglooArt = (o: { w?: number; h?: number; door?: number; out?: number; rows?: number } = {}) => {
  const { w = 25, h = 32, door = 8, out = 6, rows = 4 } = o,
    y = 56,
    line = (t: number) => w * Math.sqrt(Math.max(0, 1 - t * t));
  return (
    P(`M${f(32 - w)} ${y}A${f(w)} ${f(h)} 0 0 1 ${f(32 + w)} ${y}Z`, INK.snow) +
    P(
      `M${f(32 + w * 0.3)} ${f(y - h * 0.95)}A${f(w)} ${f(h)} 0 0 1 ${f(32 + w)} ${y}H${f(32 + w * 0.52)}Q${f(32 + w * 0.66)} ${f(y - h * 0.6)} ${f(32 + w * 0.3)} ${f(y - h * 0.95)}Z`,
      INK.snowD,
      0.7,
    ) +
    many(rows - 1, (j, _, g) => {
      const t = (j + 1) / rows,
        q = line(t),
        yy = y - h * t;
      return (
        S(`M${f(32 - q)} ${f(yy)}Q32 ${f(yy + 3)} ${f(32 + q)} ${f(yy)}`, INK.ice, 1.7, g) +
        many(3, (i) =>
          S(
            `M${f(32 + (i - 1 + (j % 2) * 0.4 - 0.2) * q * 0.62)} ${f(yy + 1.6)}v${f((h / rows) * 0.8)}`,
            INK.ice,
            1.7,
            g,
          ),
        )
      );
    }) +
    G(
      P(
        `M${f(32 - door - 4)} 57V${f(56 - door * 0.9)}A${f(door + 4)} ${f(door + 4)} 0 0 1 ${f(32 + door + 4)} ${f(56 - door * 0.9)}V57Z`,
        INK.ice,
      ),
      `translate(${f(-out * 0.5)} ${f(-out * 0.12)})`,
    ) +
    G(
      P(
        `M${f(32 - door - 4)} 57V${f(56 - door * 0.9)}A${f(door + 4)} ${f(door + 4)} 0 0 1 ${f(32 + door + 4)} ${f(56 - door * 0.9)}V57Z`,
        "#ffffff",
      ) +
        P(
          `M${f(32 - door)} 57V${f(56 - door * 0.9)}A${f(door)} ${f(door)} 0 0 1 ${f(32 + door)} ${f(56 - door * 0.9)}V57Z`,
          "#f3b765",
        ),
      `translate(${f(out * 0.5)} ${f(out * 0.1)})`,
    )
  );
};
/** 铁皮炉，pipe 烟囱多高 */
export const stoveArt = (pipe = 20) =>
  B(37, 30 - pipe, 7, pipe + 4, 1, "#8b8f97") +
  B(37, 30 - pipe * 0.55, 7, 3, 1, "#b9bcc2") +
  P(`M33.500 ${f(30 - pipe)}L40.500 ${f(24.5 - pipe)}L47.500 ${f(30 - pipe)}Z`, "#6d727b") +
  S("M20 50L16 57M44 50L48 57", "#565b64", 3.6) +
  P("M16 31H48Q53 42 45 52H19Q11 42 16 31Z", "#6f757f") +
  P("M38 31H48Q53 42 45 52H36Q44 42 38 31Z", "#565b64", 0.7) +
  B(13, 28, 38, 4.4, 1.6, "#8b8f97") +
  B(22, 36, 17, 11, 1.6, H.goldD) +
  B(24.4, 38.2, 12.2, 6.6, 1, "#fba94e") +
  P("M18 28V24Q18 19 23 19H26Q31 19 31 24V28Z", H.redL) +
  S("M20 19.500Q24.500 11 29 19.500", K.woodD, 1.8);
/** 靠着几副雪板 */
export const skiArt = (n = 3, h = 1, first = 0) =>
  S("M5 57L9 24M59 57L55 24", K.woodD, 3.6) +
  many(n, (i, _, g) => {
    const m = Math.ceil(n),
      x = 32 + (i - (m - 1) / 2) * 12,
      c = [H.red, H.blue, H.gold, H.teal][Math.floor(i + first) % 4],
      y = 56 - 46 * h;
    return G(
      [-2.8, 2.8]
        .map(
          (d) =>
            P(
              `M${f(x + d - 2.2)} 56V${f(y + 4)}Q${f(x + d)} ${f(y - 5)} ${f(x + d + 2.2)} ${f(y + 4)}V56Z`,
              c,
            ) + B(x + d - 2.2, 34, 4.4, 4, 0.6, "#f7eeda"),
        )
        .join(""),
      "",
      g,
    );
  }) +
  B(3, 27, 58, 3.8, 1.8, K.wood);
/** 架子上靠着几块单板 */
const boardArt = (n: number) =>
  S("M5 57L9 24M59 57L55 24", K.woodD, 3.6) +
  B(3, 27, 58, 3.8, 1.8, K.wood) +
  many(2, (i) => {
    /* 没有的留个淡影 */
    const x = 21 + i * 22,
      c = i ? H.teal : H.red;
    return G(
      B(x - 7, 9, 14, 47, 7, c) + B(x - 7, 26, 14, 4, 0, "#f7eeda") + B(x - 5, 35, 10, 3.4, 1, "#4f4a55"),
      "",
      L(0.16, 1, clamp(n - i)),
    );
  });
/** 姜饼屋。wall 墙多高，roof 屋顶多高，deep 往后多深 */
export const cookieArt = (o: { wall?: number; roof?: number; deep?: number } = {}) => {
  const { wall = 20, roof = 19, deep = 0 } = o,
    y = 55 - wall,
    d = deep,
    x = 32 - d * 0.5;
  return (
    B(5, 53.4, 54, 4.6, 2, "#b87e54") +
    (d
      ? P(`M${f(x + 15)} 54V${f(y)}L${f(x + 15 + d)} ${f(y - d * 0.3)}V${f(54 - d * 0.3)}Z`, "#a86f49") +
        P(
          `M${f(x)} ${f(y - roof)}L${f(x + d)} ${f(y - roof - d * 0.3)}L${f(x + 20 + d)} ${f(y + 3 - d * 0.3)}L${f(x + 20)} ${f(y + 3)}Z`,
          "#8f5b40",
        )
      : "") +
    P(`M${f(x - 15)} 54V${f(y)}L${f(x)} ${f(y - roof + 2)}L${f(x + 15)} ${f(y)}V54Z`, "#d39a68") +
    S(`M${f(x - 20)} ${f(y + 4)}L${f(x)} ${f(y - roof)}L${f(x + 20)} ${f(y + 4)}`, "#fffaf0", 5.4) +
    P(`M${f(x - 5)} 54V${f(46)}A5 5 0 0 1 ${f(x + 5)} 46V54Z`, "#8b5a45") +
    S(`M${f(x - 5)} 54V46A5 5 0 0 1 ${f(x + 5)} 46V54`, "#fffaf0", 1.8) +
    O(x, y - roof * 0.36 + 2, 3, K.glow) +
    [H.red, C.grass, H.gold, H.red]
      .map((c, i) => O(x - 13 + i * 8.8, y + 3 - (i === 0 || i === 3 ? 0 : 9) * (roof / 19), 2.1, c))
      .join("")
  );
};

/* ---------- 名字对上图 ---------- */
const only = (...id: string[]) => new RegExp(`^(${id.join("|")})$`),
  high = (id: string, art: () => string, top: number, fit = 1.06, thin = 0.72, half = 26): Rule => [
    /^多高$/,
    sky((t) => taller(art(), top, t, fit, thin, half)),
    only(id),
  ],
  big = (id: string, name: RegExp, art: () => string, lo = 0.5, hi = 1.06, y = 57): Rule => [
    name,
    sky((t) => zoom(art(), L(lo, hi, t), 32, y)),
    only(id),
  ],
  draw = (id: string, name: RegExp, d: Draw): Rule => [name, sky(d), only(id)];
export const festive: Rule[] = [
  high("iron-fence", ironRow, 7, 1.02, 0.86, 30),
  high("balustrade", () => baluster(), 5, 1.02, 0.9, 30),
  draw("balustrade", /^多粗$/, (t) => mute(baluster(0), 0.2) + G(baluster(L(0.6, 1.5, t)), "")),
  draw("balustrade", /^磕碰$/, (t) => baluster(1, t)),
  draw("balustrade", /^缺几块$/, (t) => baluster(1, 0, t)),
  draw("iron-fence", /^缝多宽$/, (t) => ironRow(L(5, 14, t))),
  draw("bamboo-fence", /^缝多宽$/, (t) => bambooRow(5, L(6.4, 17, t))),
  draw("wattle-fence", /^木桩多粗$/, (t) => wattleArt(L(0.6, 2, t))),
  draw("wattle-fence", /^木桩露出多高$/, (t) => wattleArt(1, L(0.1, 1.8, t))),
  draw("moon-gate", /^两侧的矮墙$/, (t) => moonArt(12, 6, 0, L(16, 29, t))),
  draw("torii-gate", /^檐角翘多高$/, (t) => toriiArt(17, 5, L(-0.1, 1.5, t))),
  draw("sky-lanterns", /^飘出去多远$/, (t) => kongArt(5, 0.86, 0, 0, L(0.4, 1.15, t))),
  draw("ski-rack", /^几块单板$/, (_t, v) => boardArt(v)),
  draw("ski-rack", /^换一套颜色$/, (t) => skiArt(4, 1, t * 3.99)),
  high("lattice-screen", latticeArt, 9, 1.04, 0.86, 28),
  high("rope-fence", () => ropeArt(), 14, 1.14, 0.86, 26),
  draw("rope-fence", /^歪多少$/, (t) => ropeArt(t * 15)),
  high("bamboo-fence", () => bambooRow(), 13, 1.12, 0.9, 30),
  draw("bamboo-fence", /^多粗$/, (t) => bambooRow(L(3, 9, t))),
  high("wattle-fence", () => wattleArt(), 13, 1.12, 0.9, 30),
  draw("moon-gate", /^门洞多宽$/, (t) => moonArt(L(9, 19, t), 6)),
  draw("moon-gate", /^顶上多高$/, (t) => moonArt(13, L(2, 13, t))),
  draw("moon-gate", /^多深$/, (t) => moonArt(14, 6, L(0, 9, t))),
  high("torii-gate", () => toriiArt(), 6, 1.02, 0.86, 28),
  draw("torii-gate", /^多宽$/, (t) => toriiArt(L(9, 21, t))),
  draw("torii-gate", /^柱子多粗$/, (t) => toriiArt(17, L(2.6, 9, t))),
  /* 灯 */
  draw("candles", /^几个$/, (t) => candleArt(L(1, 9, t), 0.9)),
  draw("candles", /^多高$/, (t) =>
    measured(zoom(candleArt(5), 1, 32, 52, L(0.36, 1.06, t)), 57 - L(18, 48, t)),
  ),
  draw("candles", /^多粗$/, (t) => candleArt(5, L(0.5, 1.5, t))),
  draw("candles", /^高低不齐$/, (t) => candleArt(5, 1, t)),
  draw("firefly-jar", /^几个$/, (t) =>
    many(L(1, 4, t), (i, _, g) => jarArt(3, [30, 49, 13, 37][i], [0.92, 0.62, 0.58, 0.44][i] * g)),
  ),
  big("firefly-jar", /^多大$/, () => jarArt(), 0.5, 1.22),
  draw("firefly-jar", /^多高$/, (t) => zoom(jarArt(), 0.92, 32, 57, L(0.62, 1.22, t))),
  draw("firefly-jar", /^几只萤火虫$/, (t) => zoom(jarArt(L(1, 8, t)), 1.18, 32, 57)),
  high("iron-lamp", () => lampArt(), 2, 0.98, 0.56, 24),
  draw("iron-lamp", /^几盏$/, (_t, v) => lampArt({ n: v })),
  draw("iron-lamp", /^灯多大$/, (t) => lampArt({ size: L(0.6, 1.5, t) })),
  draw("iron-lamp", /^钩伸多远$/, (t) => lampArt({ arm: L(8, 24, t) })),
  draw("iron-lamp", /^杆多粗$/, (t) => lampArt({ fat: L(2, 7, t) })),
  high("standing-lantern", () => rackArt(), 10, 1.06, 0.82, 28),
  draw("standing-lantern", /^灯多大$/, (t) => rackArt(3, L(0.5, 1.4, t))),
  draw("standing-lantern", /^几盏$/, (_t, v) => rackArt(v)),
  high("torch", () => torchArt(), 1, 0.98, 0.62, 16),
  draw("torch", /^多大$/, (t) => torchArt(L(0.6, 1.5, t))),
  draw("sky-lanterns", /^几盏$/, (_t, v) => kongArt(v)),
  draw("sky-lanterns", /^灯多大$/, (t) => kongArt(3, L(0.55, 1.5, t))),
  draw("sky-lanterns", /^最低多高$/, (t) => kongArt(4, 1, L(-8, 14, t))),
  draw("sky-lanterns", /^最高多高$/, (t) => kongArt(4, 1, 0, L(-14, 8, t))),
  /* 过冬的 */
  big("snowman", /^多大$/, () => snowmanArt(), 0.5, 1.02),
  draw("snowman", /^多胖$/, (t) => snowmanArt(L(0.72, 1.5, t))),
  draw("igloo", /^多宽$/, (t) => iglooArt({ w: L(16, 30, t) })),
  draw("igloo", /^多高$/, (t) => measured(iglooArt({ w: 22, h: L(20, 46, t) }), 56 - L(20, 46, t))),
  draw("igloo", /^门洞多宽$/, (t) => iglooArt({ door: L(4, 14, t) })),
  draw("igloo", /^门洞伸多长$/, (t) => iglooArt({ door: 7, out: L(0, 22, t) })),
  draw("igloo", /^几层雪砖$/, (_t, v) => iglooArt({ rows: v })),
  big("tin-stove", /^多大$/, () => stoveArt(), 0.55, 1.06),
  draw("tin-stove", /^烟囱多高$/, (t) => stoveArt(L(6, 27, t))),
  draw("ski-rack", /^几副雪板$/, (_t, v) => skiArt(v)),
  draw("ski-rack", /^多高$/, (t) => measured(skiArt(3, L(0.66, 1.04, t)), 56 - 46 * L(0.66, 1.04, t))),
  big("gingerbread-house", /^多大$/, () => cookieArt(), 0.5, 1.08),
  draw("gingerbread-house", /^屋顶多高$/, (t) => cookieArt({ wall: 17, roof: L(10, 30, t) })),
  draw("gingerbread-house", /^多高$/, (t) => cookieArt({ wall: L(11, 28, t) })),
  draw("gingerbread-house", /^多深$/, (t) => cookieArt({ wall: 17, roof: 16, deep: L(1, 18, t) })),
];
/** 夜里亮起来是什么样：图、灯在哪 */
export const newLamps: Record<string, [art: () => string, x: number, y: number]> = {
  candles: [() => candleArt(5), 32, 22],
  "firefly-jar": [() => zoom(jarArt(6), 1.12, 32, 57), 32, 34],
  "iron-lamp": [() => lampArt(), 32, 26],
  "standing-lantern": [() => rackArt(), 32, 34],
  torch: [() => torchArt(), 32, 14],
  "sky-lanterns": [() => kongArt(4), 32, 32],
  igloo: [() => iglooArt(), 34, 50],
  "tin-stove": [() => stoveArt(), 30, 41],
  "gingerbread-house": [() => cookieArt(), 32, 34],
};
