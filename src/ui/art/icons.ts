import {
  C,
  L,
  R,
  f,
  mix,
  many,
  smooth,
  P as fill,
  O as oval,
  B as rect,
  soft,
  greens,
  tuft,
  verge,
  bladePath,
  headPath,
  turnPath,
  leaf,
  flower,
  stem,
  tree,
  turf,
  clip,
  box,
  kinds,
} from "./kit";

/* ---------- 分类图标：48 格。平时单色（.m 实、.s 淡），选中后每块换成自己的颜色 --c ---------- */
export const m = (d: string, c: string, cls = "") => `<path class="m ${cls}" style="--c:${c}" d="${d}"/>`;
export const ml = (d: string, c: string, w: number, cls = "") =>
  `<path class="l ${cls}" style="--c:${c}" stroke-width="${w}" d="${d}"/>`;
export const mo = (x: number, y: number, r: number, c: string, cls = "", ry = r) =>
  `<ellipse class="m ${cls}" style="--c:${c}" cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(ry)}"/>`;
/** 带 transform 的外面再包一层，免得 CSS 动画的旋转中心把它带偏 */
export const g = (cls: string, inner: string, tf = "") =>
  (tf ? `<g transform="${tf}">` : "") + (cls ? `<g class="${cls}">${inner}</g>` : inner) + (tf ? "</g>" : "");
export const tab = (id: string, inner: string) =>
  `<svg class="ti t-${id}" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
/** 草叶外形 */
export const bd = (x: number, y: number, h: number, w: number, b: number, half = false) =>
  bladePath(x, y, h, w * 1.04, b)[half ? 1 : 0];
export const tb = (x: number, y: number, h: number, w: number, b: number, c: string, d: string, cls = "") =>
  m(bd(x, y, h, w, b), c, cls) + m(bd(x, y, h, w, b, true), d, "tint");
/** 宽叶外形，根在原点朝右 */
export const ld = (q: number, w: number) =>
  `M0 0C${f(-q * 0.06)} ${f(-w * 0.9)} ${f(q * 0.52)} ${f(-w * 1.25)} ${f(q * 0.9)} ${f(-w * 0.5)}Q${f(q * 1.08)} 0 ${f(q * 0.9)} ${f(w * 0.5)}C${f(q * 0.52)} ${f(w * 1.25)} ${f(-q * 0.06)} ${f(w * 0.9)} 0 0Z`;
export const petal = (r: number, w: number) =>
  smooth([
    [0, 0],
    [-w * 0.62, -r * 0.42],
    [-w, -r * 0.76],
    [-w * 0.55, -r * 0.99],
    [0, -r * 0.93],
    [w * 0.55, -r * 0.99],
    [w, -r * 0.76],
    [w * 0.62, -r * 0.42],
  ]);

/* ---------- 工具按钮：32 格单色，粗圆 ---------- */
export const w = (d: string) => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
export const I = (d: string, s = 3.8, cls = "") =>
  `<path class="${cls}" d="${d}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const F = (d: string, cls = "") =>
  `<path class="${cls}" d="${d}" fill="currentColor" fill-rule="evenodd"/>`;
/** 一片圆头的草：根细头圆，和草地上的一样。(x, y) 是根，h 高，w 头多宽，lean 头歪出去多少 */
export const sprig = (x: number, y: number, h: number, w: number, lean = 0) => {
  const r = w / 2,
    tx = x + lean,
    ty = y - h + r;
  return `M${f(x - w * 0.2)} ${f(y)}C${f(x - w * 0.5)} ${f(y - h * 0.3)} ${f(tx - r)} ${f(ty + (h - r) * 0.4)} ${f(tx - r)} ${f(ty)}A${f(r)} ${f(r)} 0 0 1 ${f(tx + r)} ${f(ty)}C${f(tx + r)} ${f(ty + (h - r) * 0.4)} ${f(x + w * 0.5)} ${f(y - h * 0.3)} ${f(x + w * 0.2)} ${f(y)}Z`;
};
/** 转圈的箭头，角度见 turnPath */
export const round = (x: number, y: number, r: number, from: number, to: number, s = 3.6) => {
  const [line, head] = turnPath(x, y, r, from, to, s);
  return I(line, s) + F(head);
};
export const icons: Record<string, string> = {
  play: w(
    F(
      "M9.500 6.800Q9.500 3.600 12.300 5.200L26 13.500Q28.400 15 26 16.500L12.300 26.800Q9.500 28.400 9.500 25.200Z",
    ),
  ),
  pause: w(
    F(
      "M9 5H12.500Q14.300 5 14.300 6.800V25.200Q14.300 27 12.500 27H9Q7.200 27 7.200 25.200V6.800Q7.200 5 9 5ZM19.500 5H23Q24.800 5 24.800 6.800V25.200Q24.800 27 23 27H19.500Q17.700 27 17.700 25.200V6.800Q17.700 5 19.500 5Z",
    ),
  ),
  undo: w(I("M10 11.300H19.200A7.300 7.300 0 0 1 19.200 25.900H12.500") + F(headPath(2, 11.3, 180, 3.8))),
  redo: w(I("M22 11.300H12.800A7.300 7.300 0 0 0 12.800 25.900H19.500") + F(headPath(30, 11.3, 0, 3.8))),
  eye: w(
    F(
      "M16 7.500C22.300 7.500 27.200 11.300 29.400 14.900Q30.100 16 29.400 17.100C27.200 20.700 22.300 24.500 16 24.500S4.800 20.700 2.600 17.100Q1.900 16 2.600 14.900C4.800 11.300 9.700 7.500 16 7.500ZM16 10.700A5.300 5.300 0 1 0 16 21.300A5.300 5.300 0 0 0 16 10.700Z",
    ) +
      F(
        "M16 13.200A2.800 2.800 0 1 1 13.200 16Q14.600 16.400 15.500 15.400Q16.300 14.500 16 13.200Z",
        "pupil",
      ),
  ),
  /* 放回原样：倒着转一圈回来，中间一棵小苗 */
  home: w(
    round(16, 17.8, 10.4, 180, -90, 3.4) +
      `<g transform="translate(1.300 2.900) scale(.92)">` +
      F(
        "M16.200 22.300Q14.800 22.300 14.900 20.900L15 18.400Q10.500 18.600 9.900 13.900Q14.300 13.500 15.900 16.200Q17 11.800 22.200 12.100Q22.400 17.700 17.300 18.300L17.400 20.900Q17.500 22.300 16.200 22.300Z",
      ) +
      `</g>`,
  ),
  search: w(
    `<circle cx="13.800" cy="13.800" r="8" fill="none" stroke="currentColor" stroke-width="3.800"/>` +
      I("M20.300 20.300L26.500 26.500", 4.8),
  ),
  close: w(I("M9 9L23 23M23 9L9 23", 4.2)),
  /* 点一下：一个点，外面荡开一圈 */
  tap: w(
    `<circle cx="16" cy="16" r="5.2" fill="currentColor"/>` +
      `<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="3.2"/>`,
  ),
  /* 按住拖着画：和托盘里角上那道小弯线一样 */
  drag: w(I("M5 21.500C9.5 9 14.5 9 16 16S22.500 23 27 10.500", 4)),
  down: w(I("M9 13L16 19.500L23 13", 4)),
  fold: w(I("M12.500 8.500L20 16L12.500 23.500", 4.2)),
  camera: w(
    F(
      "M12.200 6.500H19.800Q21.200 6.500 21.900 7.700L22.900 9.500H25A4 4 0 0 1 29 13.500V22.500A4 4 0 0 1 25 26.500H7A4 4 0 0 1 3 22.500V13.500A4 4 0 0 1 7 9.500H9.100L10.100 7.700Q10.800 6.500 12.200 6.500ZM16 12A5.700 5.700 0 1 0 16 23.400A5.700 5.700 0 0 0 16 12Z",
    ) + `<circle cx="16" cy="17.700" r="3" fill="currentColor"/>`,
  ),
  copy: w(
    F(
      "M13 4H24A4 4 0 0 1 28 8V19A4 4 0 0 1 24 23V13A4 4 0 0 0 20 9H9A4 4 0 0 1 13 4ZM8 11.500H17.500A3.500 3.500 0 0 1 21 15V24.500A3.500 3.500 0 0 1 17.500 28H8A3.500 3.500 0 0 1 4.500 24.500V15A3.500 3.500 0 0 1 8 11.500Z",
    ),
  ),
  paste: w(
    F(
      "M12.800 3.500H19.200A2.300 2.300 0 0 1 21.500 5.800V8.200A2.300 2.300 0 0 1 19.200 10.500H12.800A2.300 2.300 0 0 1 10.500 8.200V5.800A2.300 2.300 0 0 1 12.800 3.500ZM8.200 6V8.200A4.600 4.600 0 0 0 12.800 12.800H19.200A4.600 4.600 0 0 0 23.800 8.200V6A3.500 3.500 0 0 1 26.500 9.500V24.500A4 4 0 0 1 22.500 28.500H9.500A4 4 0 0 1 5.500 24.500V9.500A3.500 3.500 0 0 1 8.200 6Z",
    ),
  ),
  tick: w(I("M8 16.800L13.500 22L24 10.500", 4.4)),
  /* 一滴水：睡莲、荷花要放在水里 */
  water: w(
    F(
      "M14.600 3.900Q16 2.200 17.400 3.900C21.800 9.200 25.600 14.200 25.600 19A9.600 9.600 0 0 1 6.400 19C6.400 14.200 10.200 9.200 14.600 3.900ZM11.200 18.200A1.500 1.500 0 0 0 9.800 19.900A6.400 6.400 0 0 0 14.800 25.300A1.500 1.500 0 0 0 15.500 22.300A3.400 3.400 0 0 1 12.800 19.500A1.500 1.500 0 0 0 11.200 18.200Z",
    ),
  ),
};
/** 骰子：等轴测的一颗，三个面 */
export const dice = `<svg viewBox="0 0 48 48" aria-hidden="true">${fill("M24 4.500Q25.500 4.500 27 5.300L41 13Q43 14.200 43 16.400V31.600Q43 33.800 41 35L27 42.700Q25.500 43.500 24 43.500S22.500 43.500 21 42.700L7 35Q5 33.800 5 31.600V16.400Q5 14.200 7 13L21 5.300Q22.500 4.500 24 4.500Z", C.creamD)}${fill("M24 25.500V43.500Q22.500 43.500 21 42.700L7 35Q5 33.800 5 31.600V16.400Q5 15.400 5.500 14.600Z", mix(C.creamD, C.soilD, 0.35))}${fill("M27 5.300L41 13Q42 13.600 42.500 14.600L24 25.500L5.500 14.600Q6 13.600 7 13L21 5.300Q24 3.700 27 5.300Z", C.cream)}${oval(24, 14.8, 3.6, C.pinkD, 2.2)}${[
  [30, 24.5],
  [36.8, 28.8],
  [30, 36],
  [36.8, 20.6],
]
  .map(([x, y]) => oval(x, y, 1.9, C.grassX, 2.5, 1, 12))
  .join("")}${[
  [17.8, 25.5],
  [11.2, 30.5],
]
  .map(([x, y]) => oval(x, y, 1.9, C.grassX, 2.5, 1, -12))
  .join("")}</svg>`;

/* ---------- 底栏小场景：64 格，没有底框。镜头那五张画的是同一块地 ---------- */
const sc = (cls: string, d: string) =>
  `<svg class="sc-${cls}" viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`;
const top =
  "M29 11.500Q32 10 35 11.500L58.500 23.800Q61.500 25.700 58.500 27.600L35 40Q32 41.500 29 40L5.500 27.600Q2.500 25.700 5.500 23.800Z";
/** 往下垂的一排短草 */
export const fringe = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  n: number,
  h: number,
  c: string,
  s = 0,
) =>
  many(n, (i, k) => {
    const x = L(x0, x1, k),
      y = L(y0, y1, k),
      q = h * (0.75 + R(i + s) * 0.5);
    return fill(
      `M${f(x - 2.8)} ${f(y - 2)}V${f(y + q * 0.45)}Q${f(x - 2.2)} ${f(y + q)} ${f(x)} ${f(y + q)}Q${f(x + 2.2)} ${f(y + q)} ${f(x + 2.8)} ${f(y + q * 0.45)}V${f(y - 2)}Z`,
      c,
    );
  });
const flowerDot = (x: number, y: number, r: number, k: keyof typeof kinds, elev = 52) =>
  flower(x, y, r, { elev, ...kinds[k] });
export const scenes: Record<string, string> = {
  近看: sc("v1", soft(31.5, 62, 46, greens, { tall: 1.13, open: 0.8 })),
  平视: sc(
    "v2",
    rect(4, 42, 56, 12, 5, C.soil) +
      rect(4, 47, 56, 7, 3.5, C.soilD) +
      verge(6, 46, 25, 8.8, [C.grassD, mix(C.grassD, C.grass, 0.5)], 0, 0, 9, 55) +
      verge(6, 48, 17, 8.6, [C.grass, C.grassL], 0, 3, 8, 57) +
      stem(43, 42, 26, 1, 2.8) +
      flowerDot(44, 15, 9, "pink", 46),
  ),
  远望: sc(
    "v6",
    clip(
      box(4, 6, 56, 52, 15),
      rect(4, 6, 56, 52, 0, "#cfe8e6") +
        fill("M4 30Q20 17 38 27T60 24V60H4Z", "#8fc3a0") +
        fill("M4 39Q24 29 44 37T60 35V60H4Z", C.grassD) +
        tree(41, 38, 14, 5.6) +
        fill("M4 50Q24 41 60 48V60H4Z", C.grass),
    ) +
      tuft(14, 62, 1.35, 1, [C.grassD, C.grassD, C.grassL, C.grassL, C.grass]) +
      tuft(50, 62.5, 1.1, 1, [C.grassD, C.grassD, C.grassL, C.grassL, C.grass]),
  ),
  外沿: sc(
    "v3",
    clip(
      box(5, 5, 54, 54, 13),
      rect(5, 5, 54, 54, 0, "#cfe8e6") +
        fill("M5 22L32 35.500L59 22V60H5Z", C.soil) +
        fill("M32 35L59 21.500V60H32Z", C.soilL) +
        fringe(4, 31.5, 32, 45.5, 6, 15, C.grassX, 3) +
        fringe(60, 31.5, 34, 44.5, 6, 15, C.grassX, 5) +
        fringe(6, 25, 32, 38, 6, 14, C.grassD, 9) +
        fringe(58, 25, 33, 37.5, 6, 14, C.grassD, 2) +
        fringe(4, 17, 32, 31, 6, 14, C.grass, 1) +
        fringe(60, 17, 33, 30.5, 6, 14, C.grass, 6) +
        fill("M5 5H59V19L34 31.500Q32 32.500 30 31.500L5 19Z", C.grassL),
    ) +
      tuft(16, 18, 0.66, 1.1, [C.grassD, C.grassD, C.grass, C.grass, C.grass]) +
      tuft(32, 26, 0.72, 1.1, [C.grassD, C.grassD, C.grass, C.grass, C.grass]) +
      tuft(48, 18, 0.66, 1.1, [C.grassD, C.grassD, C.grass, C.grass, C.grass]),
  ),
  整块: sc(
    "v4",
    fill("M4 26L32 40.500V54Q30.500 54 29 53.200L6.500 41.200Q4 39.800 4 37Z", C.soilD) +
      fill("M60 26L32 40.500V54Q33.500 54 35 53.200L57.500 41.200Q60 39.800 60 37Z", C.soil) +
      fringe(6, 28, 30, 40.5, 7, 8, C.grassD, 3) +
      fringe(58, 28, 34, 40.5, 7, 8, C.grassD, 8) +
      fill(top, C.grass) +
      clip(top, oval(20, 21, 15, C.grassL, 7, 1, -8) + oval(49, 30, 12, mix(C.grass, C.grassD, 0.7), 5)) +
      leaf(41, 25, 8, 3.2, -160, C.grassD, C.grassX, false) +
      leaf(41, 25, 8, 3.2, -20, C.grassD, C.grassX, false) +
      leaf(41, 25, 8.5, 3.2, -90, C.grass, C.grassD, false) +
      flowerDot(23, 27, 6.5, "pink", 55),
  ),
  俯视: sc(
    "v5",
    rect(6, 8, 52, 52, 13, C.soilD) +
      rect(6, 5, 52, 52, 13, C.soil) +
      clip(
        box(6, 5, 52, 52, 13),
        turf(29, 32, 23, C.grass, 2.2, 0.1, 21, 2) +
          turf(21, 27, 9, C.grassL, 1.4, 0.1, 7, 4) +
          turf(39, 40, 8, C.grassD, 1.4, 0.1, 6, 1),
      ) +
      flowerDot(24, 40, 7.5, "white", 90) +
      flowerDot(41, 24, 9, "pink", 90),
  ),
};

/** 滑块把手：五瓣小花，转着走 */
export const bloom = `<svg viewBox="-16 -16 32 32" aria-hidden="true"><g class="rim">${many(5, (i) => `<path transform="rotate(${i * 72})" d="${petal(13.6, 7)}" stroke-width="4.400"/>`)}</g><g class="petal">${many(5, (i) => `<path transform="rotate(${i * 72})" d="${petal(13.6, 7)}"/>`)}</g><circle class="core" r="4.300"/><circle class="glow" cx="-1" cy="-1.200" r="1.700"/></svg>`;
