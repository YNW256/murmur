/** 后来添的小物自己的小图：篮子、鸟笼、麻袋、浇水壶、宝箱、小木马…… 每样一个画法，把要讲的那个数拉长拉短 */
import { B, L, O, P, S, clip, f, many, mix, spin, zoom } from "./kit";
import * as p from "./parts";
import { sky, type Draw, type Rule } from "./stage";

const { K } = p,
  only = (id: string) => new RegExp(`^${id}$`),
  /** 稻草、藤条、陶、铁皮 */ STRAW = "#e2bd6c",
  STRAWD = "#b98d48",
  CANE = "#dcae7c",
  CANED = "#a87a52",
  CLAY = "#c9805c",
  TIN = "#8fb09c",
  TINL = "#c4dbc6",
  TIND = "#648574",
  GOLD = "#e0b257",
  RED = "#d8705d";

/* ---------- 篮子 ---------- */
const basket = (w = 1, h = 1) => {
  const a = 19 * w,
    H = 24 * h,
    y = 57 - H,
    d = `M${f(32 - a)} ${f(y)}H${f(32 + a)}L${f(32 + a * 0.78)} 57H${f(32 - a * 0.78)}Z`;
  return (
    S(
      `M${f(32 - a * 0.92)} ${f(y)}C${f(32 - a * 0.9)} ${f(y - 24)} ${f(32 + a * 0.9)} ${f(y - 24)} ${f(32 + a * 0.92)} ${f(y)}`,
      CANED,
      3.4,
    ) +
    many(3, (i) => O(32 + (i - 1) * a * 0.56, y - 1.5, 6, i % 2 ? "#efa54f" : RED)) +
    P(d, CANE) +
    clip(
      d,
      many(6, (j) => many(9, (i) => ((i + j) % 2 ? B(32 - a + i * 6, y + j * 6, 6, 6, 0.6, "#f0cd9f") : ""))),
    ) +
    B(32 - a - 2, y - 2.4, a * 2 + 4, 5, 2.4, CANED)
  );
};
/* ---------- 鸟笼 ---------- */
const cage = (o: { up?: number; w?: number; h?: number; bars?: number; lean?: number } = {}) => {
  const { up = 1, w = 1, h = 1, bars = 5, lean = 0 } = o,
    low = 57 - 20 * up,
    a = 11.5 * w,
    H = 25 * h,
    x = 40,
    y = low - H,
    n = Math.max(2, Math.round(bars));
  return spin(
    S(`M17 58V${f(Math.max(9, y - 1))}C17 ${f(y - 11)} ${x} ${f(y - 11)} ${x} ${f(y - 2)}`, K.wood, 4) +
      P(
        `M${f(x - a)} ${f(low)}V${f(y + a * 0.9)}C${f(x - a)} ${f(y - 2)} ${f(x + a)} ${f(y - 2)} ${f(x + a)} ${f(y + a * 0.9)}V${f(low)}Z`,
        "#fff6e0",
        0.5,
      ) +
      O(x, low - H * 0.34, 5, "#8fb0bd") +
      O(x + 1.6, low - H * 0.3, 3, "#fbeedb") +
      many(n, (i) => {
        const q = (i / (n - 1)) * 2 - 1;
        return S(
          `M${f(x + q * a)} ${f(low)}V${f(y + a * 0.9)}Q${f(x + q * a)} ${f(y + 1)} ${x} ${f(y)}`,
          GOLD,
          1.7,
        );
      }) +
      B(x - a - 2, low - 1.6, a * 2 + 4, 4.2, 2, "#c79443") +
      O(x, y - 0.6, 2, "#c79443"),
    lean * 11,
    17,
    57,
  );
};
/* ---------- 面包架、工具架、风铃架 ---------- */
const breads = (w: number) => {
  const a = 21 * w;
  return (
    B(32 - a, 12, 3.4, 46, 1.4, K.woodD) +
    B(32 + a - 3.4, 12, 3.4, 46, 1.4, K.woodD) +
    [24, 38, 52]
      .map(
        (y, j) =>
          many(Math.max(2, Math.round((a * 2 - 8) / 9)), (_i, k) =>
            O(32 + (k - 0.5) * (a * 2 - 13), y - 4, 4.6, j % 2 ? "#dba868" : "#d3954f", 3.8),
          ) + B(32 - a - 1, y - 1, a * 2 + 2, 4, 1.4, K.wood),
      )
      .join("")
  );
};
const tools = (o: { n?: number; long?: number; w?: number } = {}) => {
  const { n = 4, long = 1, w = 1 } = o,
    a = 21 * w,
    top = 54 - 36 * long,
    head = [
      (x: number) =>
        P(
          `M${x - 4} ${f(top + 9)}V${f(top + 3)}Q${x} ${f(top - 4)} ${x + 4} ${f(top + 3)}V${f(top + 9)}Z`,
          K.iron,
        ),
      (x: number) =>
        S(
          `M${x - 5} ${f(top + 2)}H${x + 5}M${x - 5} ${f(top + 2)}v3.600M${x} ${f(top + 2)}v3.600M${x + 5} ${f(top + 2)}v3.600`,
          K.iron,
          2,
        ),
      (x: number) =>
        P(`M${x - 2} ${f(top + 9)}L${x - 5} ${f(top - 1)}H${x + 5}L${x + 2} ${f(top + 9)}Z`, STRAW) +
        S(`M${x - 2.4} ${f(top + 8.6)}h4.800`, RED, 2),
      (x: number) =>
        S(
          `M${x} ${f(top + 7)}V${f(top + 4)}M${x - 3.6} ${f(top - 1)}V${f(top + 4)}H${x + 3.6}V${f(top - 1)}M${x} ${f(top + 4)}V${f(top - 1)}`,
          K.iron,
          1.8,
        ),
    ];
  return (
    many(n, (i, k, g) => {
      const x = Math.round(32 + (n > 1 ? k - 0.5 : 0) * (a * 2 - 14));
      return zoom(S(`M${x} 55V${f(top + 7)}`, "#c89a6c", 2.8) + head[i % 4](x), g, x, 55);
    }) +
    B(32 - a - 1, 30, 4, 28, 1.6, K.woodD) +
    B(32 + a - 3, 30, 4, 28, 1.6, K.woodD) +
    B(32 - a - 3, 34, a * 2 + 6, 4.6, 1.8, K.wood) +
    B(32 - a - 1, 53, a * 2 + 2, 4, 1.6, K.wood)
  );
};
const chimes = (o: { tall?: number; w?: number; n?: number; lean?: number } = {}) => {
  const { tall = 1, w = 1, n = 3, lean = 0 } = o,
    a = 20 * w,
    y = 57 - 42 * tall;
  return (
    spin(B(32 - a - 2, y, 4.4, 58 - y, 1.8, K.wood), lean * -7, 32 - a, 57) +
    spin(B(32 + a - 2, y, 4.4, 58 - y, 1.8, K.wood), lean * 7, 32 + a, 57) +
    many(n, (i, k, g) => {
      const x = 32 + (n > 1 ? k - 0.5 : 0) * (a * 2 - 12),
        c = ["#8fc0bd", "#e7a79a", "#f0d08a", "#a9bfe0"][i % 4];
      return zoom(
        S(`M${f(x)} ${f(y + 3)}v18`, "#e8d3a4", 1.3) +
          P(`M${f(x - 4.6)} ${f(y + 13)}a4.600 4.800 0 0 1 9.200 0Z`, c) +
          B(x - 1.9, y + 17, 3.8, 7, 0.6, "#fff6e4"),
        g,
        x,
        y + 3,
      );
    }) +
    S(`M${f(32 - a - 6)} ${f(y - 1.5)}Q32 ${f(y + 3)} ${f(32 + a + 6)} ${f(y - 1.5)}`, K.woodL, 5)
  );
};
/* ---------- 立钟 ---------- */
const clock = (o: { tall?: number; face?: number; hour?: number } = {}) => {
  const { tall = 1, face = 1, hour = 10.15 } = o,
    H = 45 * tall,
    y = 57 - H,
    r = 8 * face,
    w = Math.max(11, r + 3),
    cy = y + r + 5,
    hand = (a: number, l: number, q: number) =>
      S(`M32 ${f(cy)}L${f(32 + Math.sin(a) * l)} ${f(cy - Math.cos(a) * l)}`, "#5b4a50", q);
  return (
    P(`M${f(32 - w - 2)} ${f(y + 1)}L32 ${f(y - 8)}L${f(32 + w + 2)} ${f(y + 1)}Z`, K.woodL) +
    B(32 - w, y, w * 2, r * 2 + 10, 1.6, K.wood) +
    B(32 - w + 3, cy + r + 4, w * 2 - 6, 56 - cy - r - 4, 1, K.woodD) +
    B(32 - w + 6, cy + r + 8, w * 2 - 12, Math.max(4, 44 - cy - r - 4), 1, "#5b4038") +
    S(`M32 ${f(cy + r + 8)}V${f(Math.max(cy + r + 11, 42))}`, GOLD, 1.4) +
    O(32, Math.max(cy + r + 12, 43), 3, GOLD) +
    B(32 - w - 1, 51, w * 2 + 2, 7, 1.6, K.wood) +
    O(32, cy, r + 1.6, GOLD) +
    O(32, cy, r, "#fdf3df") +
    hand((hour / 12) * 6.2832, r * 0.52, 2) +
    hand((hour % 1) * 6.2832, r * 0.8, 1.4)
  );
};
/* ---------- 草帽、手套 ---------- */
const rest = (o: { w?: number; brim?: number } = {}) => {
  const { w = 1, brim = 1 } = o,
    a = 17 * w,
    b = 16 * brim;
  return (
    B(32 - a + 2, 38, 5, 20, 1.6, K.woodD) +
    B(32 + a - 7, 38, 5, 20, 1.6, K.woodD) +
    B(32 - a, 34, a * 2, 6, 2, K.wood) +
    B(32 - a, 34, a * 2, 2.4, 1.2, K.woodL) +
    O(32, 32, b, STRAW, b * 0.3) +
    P(
      `M${f(32 - b * 0.52)} 32C${f(32 - b * 0.5)} ${f(32 - b * 0.9)} ${f(32 + b * 0.5)} ${f(32 - b * 0.9)} ${f(32 + b * 0.52)} 32Z`,
      "#f3d995",
    ) +
    S(`M${f(32 - b * 0.5)} 30.500Q32 34 ${f(32 + b * 0.5)} 30.500`, RED, 3)
  );
};
/* ---------- 吉他 ---------- */
const guitar = (o: { k?: number; waist?: number } = {}) => {
  const { k = 1, waist = 0.4 } = o,
    q = L(11.5, 6, waist);
  return zoom(
    B(30, 6, 4, 30, 1, "#7a5040") +
      B(28.6, 2, 6.8, 7, 1.6, "#9b6246") +
      P(
        `M32 57C20 57 17.500 50 18.500 45C19.500 41 ${f(32 - q)} 41 ${f(32 - q)} 37C${f(32 - q)} 33 22 34 23 29.500C24 25 40 25 41 29.500C42 34 ${f(32 + q)} 33 ${f(32 + q)} 37C${f(32 + q)} 41 44.500 41 45.500 45C46.500 50 44 57 32 57Z`,
        "#9b6246",
      ) +
      P(
        `M32 55.400C21.500 55.400 19.500 49.500 20.300 45.200C21.200 42 ${f(33.6 - q)} 41.400 ${f(33.6 - q)} 37C${f(33.6 - q)} 33 23.500 33.400 24.500 30C25.500 26.500 38.500 26.500 39.500 30C40.500 33.400 ${f(30.4 + q)} 33 ${f(30.4 + q)} 37C${f(30.4 + q)} 41.400 42.800 42 43.700 45.200C44.500 49.500 42.500 55.400 32 55.400Z`,
        "#e6b56f",
      ) +
      O(32, 38.5, 4, "#4a3532") +
      S("M31 8V49M33 8V49", "#fbeed2", 0.7) +
      B(27, 48, 10, 2.6, 1, "#7a5040"),
    k,
    32,
    57,
  );
};
/* ---------- 干草捆、麻袋 ---------- */
const hay = (k = 1, plump = 1) =>
  zoom(
    B(32 - 22 * plump * 0.5, 23, 22 * plump, 34, 4, STRAWD) +
      O(32 - 11 * plump, 40, 7, STRAW, 17) +
      O(32 + 11 * plump, 40, 8, STRAW, 17) +
      B(32 - 11 * plump, 23, 22 * plump, 34, 0, STRAW) +
      S(`M${f(32 - 4 * plump)} 23V57M${f(32 + 5 * plump)} 23V57`, "#b5653f", 2) +
      O(32 + 11 * plump, 40, 8, "#efd592", 17) +
      O(32 + 11 * plump, 40, 5.4, STRAWD, 11.6) +
      O(32 + 11 * plump, 40, 3, "#efd592", 6.4),
    k,
    32,
    57,
  );
const sack = (w = 1, h = 1) =>
  zoom(
    P("M18 57C11 50 14 36 27 28H37C50 36 53 50 46 57Z", "#cfad7e") +
      P("M37 28C50 36 53 50 46 57H38C46 48 44 36 34 28Z", "#ac8a62") +
      P("M23 14Q27 19 28 27H36Q37 19 42 13Q36 18 32 15Q28 18 23 14Z", "#dfc398") +
      S("M26.500 27.500H37.500", RED, 4) +
      S("M24 57C22 48 24 40 29 33M31 57C31 48 31 40 32 33", "#7f9fae", 2.2),
    w,
    32,
    57,
    h,
  );
/* ---------- 罐子、奶桶、浇水壶 ---------- */
const pot = (x: number, w: number, h: number, c: string) => {
  const l = mix(c, "#fff3dc", 0.4),
    y = 57 - h;
  return (
    P(
      `M${f(x - w * 0.5)} 57C${f(x - w * 1.15)} ${f(57 - h * 0.35)} ${f(x - w * 1.05)} ${f(y + h * 0.24)} ${f(x - w * 0.5)} ${f(y + h * 0.12)}H${f(x + w * 0.5)}C${f(x + w * 1.05)} ${f(y + h * 0.24)} ${f(x + w * 1.15)} ${f(57 - h * 0.35)} ${f(x + w * 0.5)} 57Z`,
      c,
    ) +
    P(
      `M${f(x - w * 0.36)} ${f(57 - h * 0.1)}C${f(x - w * 0.9)} ${f(57 - h * 0.36)} ${f(x - w * 0.8)} ${f(y + h * 0.3)} ${f(x - w * 0.36)} ${f(y + h * 0.2)}Z`,
      l,
      0.8,
    ) +
    B(x - w * 0.62, y, w * 1.24, h * 0.12, 1.6, l)
  );
};
const jars = (h = 1, w = 1) =>
  pot(14, 7 * w, 25 * h, CLAY) + pot(49.5, 7.6 * w, 22 * h, "#9cc3b6") + pot(32, 8.6 * w, 34 * h, "#e9dbc1");
const churn = (h = 1, w = 1) =>
  zoom(
    S("M21 27C13 25 14 36 20 36M43 27C51 25 50 36 44 36", TIND, 2.6) +
      P("M18 57V34C18 28 25 27 25 20H39C39 27 46 28 46 34V57Z", TIN) +
      P("M21 55V35C21 30 27 28 28 21H30C30 30 25 30 25 36V55Z", TINL, 0.9) +
      B(18, 39, 28, 5.4, 0, "#f3e6c8") +
      B(17, 53, 30, 5, 1.6, TIND) +
      B(23, 14, 18, 6, 2.4, TINL) +
      B(28, 9.6, 8, 5, 2.4, TIND),
    w,
    32,
    57,
    h,
  );
const can = (o: { w?: number; h?: number; spout?: number } = {}) => {
  const { w = 1, h = 1, spout = 1 } = o,
    a = 11.5 * w,
    x = 25,
    H = 25 * h,
    y = 57 - H,
    tx = x + a + 15 * spout,
    ty = 45 - 19 * h - 5 * spout + 7;
  return (
    S(
      `M${f(x - a * 0.8)} ${f(y + 2)}C${f(x - a)} ${f(y - 17)} ${f(x + a)} ${f(y - 17)} ${f(x + a * 0.8)} ${f(y + 2)}`,
      "#d9ad5c",
      3,
    ) +
    S(`M${f(x + a - 2)} 50L${f(tx)} ${f(ty)}`, TIND, 5) +
    S(`M${f(x + a - 2)} 49L${f(tx)} ${f(ty)}`, TIN, 3.4) +
    spin(B(tx - 6, ty - 3, 12, 5, 2, "#d9ad5c"), 38, tx, ty) +
    B(x - a, y, a * 2, H, 3, TIN) +
    B(x - a + 2, y + 2, a * 0.5, H - 5, 2, TINL, 0.9) +
    B(x - a - 1, y + H * 0.36, a * 2 + 2, 3, 1.4, "#d9ad5c") +
    B(x - a - 1, 53.6, a * 2 + 2, 4, 1.6, "#d9ad5c")
  );
};
/* ---------- 留言板 ---------- */
const board = (o: { high?: number; up?: number; n?: number; lean?: number } = {}) => {
  const { high = 1, up = 1, n = 4, lean = 0 } = o,
    low = 57 - 14 * up,
    H = 24 * high,
    y = low - H;
  return (
    spin(B(12, y - 3, 4.6, 60 - y, 1.6, K.woodD), lean * -8, 14, 57) +
    spin(B(47.4, y - 3, 4.6, 60 - y, 1.6, K.woodD), lean * 8, 50, 57) +
    P(`M5 ${f(y - 1)}L10 ${f(y - 9)}H54L59 ${f(y - 1)}Z`, "#c8755f") +
    B(9, y, 46, H, 1.8, K.wood) +
    B(12, y + 3, 40, H - 6, 1, "#ddb27e") +
    many(n, (i, _k, g) => {
      const cols = 4,
        x = 14 + (i % cols) * 9.4,
        q = y + 5 + Math.floor(i / cols) * (H * 0.44);
      return zoom(
        spin(
          B(x, q, 7.4, Math.min(9, H * 0.36), 0.8, ["#fff6e4", "#f6d98f", "#f3b9ab", "#b5d3c6"][(i * 3) % 4]),
          [5, -6, 3, -4][i % 4],
          x + 4,
          q,
        ) + O(x + 3.7, q + 1.2, 1.1, RED),
        g,
        x + 4,
        q + 4,
      );
    })
  );
};
/* ---------- 转盘、木马、积木、宝箱 ---------- */
const wheel = (o: { tall?: number; w?: number; big?: number } = {}) => {
  const { tall = 1, w = 1, big = 1 } = o,
    y = 57 - 21 * tall,
    a = 17 * w;
  return (
    zoom(
      P(
        `M24 ${f(y)}C17 ${f(y - 12)} 25 ${f(y - 17)} 26 ${f(y - 22)}H38C39 ${f(y - 17)} 47 ${f(y - 12)} 40 ${f(y)}Z`,
        "#b98a72",
      ) +
        P(
          `M26 ${f(y - 2)}C20 ${f(y - 12)} 27 ${f(y - 16)} 28 ${f(y - 21)}H30C30 ${f(y - 15)} 24 ${f(y - 12)} 29 ${f(y - 2)}Z`,
          "#dcb39b",
        ),
      big,
      32,
      y,
    ) +
    B(20, y + 4, 4.6, 57 - y - 3, 1.6, K.woodD) +
    B(39.4, y + 4, 4.6, 57 - y - 3, 1.6, K.woodD) +
    B(17, y + 8, 30, 4, 1.4, K.wood) +
    O(32, y + 2, a, K.woodD, 4.4) +
    O(32, y, a, K.woodL, 4)
  );
};
const horse = (k = 1, plump = 1) =>
  zoom(
    S("M9 50Q32 62 56 48", RED, 4) +
      S("M22 40L18 52M41 40L45 51", "#c08f62", 4.4) +
      S("M16 33C9 31 9 40 11 43", "#8f6148", 4) +
      O(31, 35, 15, "#d8a878", 8.4 * plump) +
      P("M38 34L43 15C45 11 50 11 52 15L58 23C58 27 53 27 50 25L48 38Z", "#d8a878") +
      S("M41 28L43.500 15", "#8f6148", 4.4) +
      P("M46 13L47 6L50 12Z", "#c08f62") +
      O(49.6, 17, 1.3, "#40353c") +
      P(
        `M24 ${f(35 - 8.2 * plump)}H36V${f(36 - 1 * plump)}Q30 ${f(39 - 1 * plump)} 24 ${f(36 - 1 * plump)}Z`,
        "#8fae9b",
      ),
    k,
    32,
    57,
  );
const blocks = (k: number) =>
  zoom(
    B(14, 43, 14, 14, 1.6, "#e0786a") +
      O(21, 50, 3.6, "#fff3dc") +
      B(29, 43, 14, 14, 1.6, "#7fae9c") +
      P("M36 46L40 54H32Z", "#fff3dc") +
      B(18, 36, 22, 7, 1.4, "#f0c869") +
      B(23, 24, 11, 12, 1.4, "#7fa3c6") +
      P("M20 24L28.500 14L37 24Z", "#f3b9ab") +
      B(46, 45, 8, 12, 2, "#e9cfa4"),
    k,
    32,
    57,
  );
const chest = (deep = 1, dome = 1) => {
  const dx = 9 * deep,
    top = 34,
    r = 15 * dome;
  return (
    P(`M44 ${top}L${f(44 + dx)} ${f(top - dx * 0.5)}V${f(53 - dx * 0.5)}L44 57Z`, "#75504a") +
    P(
      `M10 ${top}C10 ${f(top - r)} 44 ${f(top - r)} 44 ${top}L${f(44 + dx)} ${f(top - dx * 0.5)}C${f(44 + dx)} ${f(top - r - dx * 0.5)} ${f(10 + dx)} ${f(top - r - dx * 0.5)} ${f(10 + dx)} ${f(top - dx * 0.5)}Z`,
      "#8c5f4c",
    ) +
    P(`M10 ${top}C10 ${f(top - r)} 44 ${f(top - r)} 44 ${top}Z`, "#c08a68") +
    B(10, top, 34, 23, 1, "#a8755a") +
    B(15, top, 4, 23, 0, GOLD) +
    B(35, top, 4, 23, 0, GOLD) +
    B(9, top - 2, 36, 4, 1, GOLD) +
    B(23.6, top - 1, 7, 9, 1.6, "#f3d793") +
    O(27, top + 4, 1.4, "#5b4038")
  );
};

/* ---------- 瓶中信 ---------- */
/** 斜躺在沙上的瓶子，里头一卷扎着丝带的信。long 多长，fat 多胖 */
const bottle = (long = 1, fat = 1) => {
  const l = 34 * long,
    h = 8.4 * fat,
    x = 32 - l * 0.62,
    y = 48 - h;
  return (
    O(32, 56, 29, "#eed8a8", 6) +
    spin(
      B(x + l * 1.1, y - h * 0.28, 5, h * 0.56, 1.4, "#c89a6c") +
        P(
          `M${f(x)} ${f(y - h * 0.8)}Q${f(x)} ${f(y - h)} ${f(x + 3)} ${f(y - h)}H${f(x + l * 0.62)}Q${f(x + l * 0.74)} ${f(y - h)} ${f(x + l * 0.82)} ${f(y - h * 0.4)}H${f(x + l * 1.12)}V${f(y + h * 0.4)}H${f(x + l * 0.82)}Q${f(x + l * 0.74)} ${f(y + h)} ${f(x + l * 0.62)} ${f(y + h)}H${f(x + 3)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h * 0.8)}Z`,
          "#8fc4bc",
        ) +
        B(x + 4, y - h * 0.5, l * 0.52, h, 2, "#fdf0d2") +
        B(x + l * 0.3, y - h * 0.5, 4, h, 0, RED) +
        S(`M${f(x + 5)} ${f(y - h * 0.72)}H${f(x + l * 0.54)}`, "#e2f4ee", 1.8),
      -13,
      32,
      50,
    ) +
    P("M46 57a5 5 0 0 1 10 0Z", "#f2b8a4") +
    S("M51 57V52.500M48.500 56.500L47.600 54M53.500 56.500L54.400 54", "#fbe3d4", 1)
  );
};

const row = (id: string, name: RegExp, draw: Draw): Rule => [name, sky(draw), only(id)];
export const stuff: Rule[] = [
  row("basket", /^篮子多大$/, (t) => basket(L(0.6, 1.4, t), 0.9)),
  row("basket", /^篮子多深$/, (t) => basket(1, L(0.5, 1.35, t))),
  row("birdcage", /^笼子离地多高$/, (t) => cage({ up: L(0.35, 1.25, t), h: 0.8 })),
  row("birdcage", /^笼子多大$/, (t) => cage({ w: L(0.6, 1.45, t) })),
  row("birdcage", /^笼子多高$/, (t) => cage({ h: L(0.6, 1.2, t), up: 0.8 })),
  row("birdcage", /^几根竖条$/, (t) => cage({ bars: L(3, 9, t), w: 1.3, h: 1.1, up: 0.8 })),
  row("birdcage", /^杆子歪多少$/, (t) => cage({ lean: -t })),
  row("bread-rack", /^架子多宽$/, (t) => breads(L(0.55, 1.3, t))),
  row("standing-clock", /^立钟多高$/, (t) => clock({ tall: L(0.72, 1.02, t), face: 0.86 })),
  row("standing-clock", /^钟面多大$/, (t) => clock({ face: L(0.6, 1.6, t), tall: 0.95 })),
  row("standing-clock", /^几点钟$/, (_t, v) => clock({ hour: v, face: 1.5, tall: 0.95 })),
  row("standing-clock", /^钟歪多少$/, (t) => spin(clock({ tall: 0.92 }), t * 13, 32, 57)),
  row("garden-rest", /^凳子多宽$/, (t) => rest({ w: L(0.7, 1.55, t), brim: 0.8 })),
  row("garden-rest", /^帽檐多大$/, (t) => rest({ brim: L(0.6, 1.5, t) })),
  row("guitar", /^琴身多大$/, (t) => guitar({ k: L(0.6, 1.02, t) })),
  row("guitar", /^琴腰多细$/, (t) => zoom(guitar({ waist: t }), 1.45, 32, 57)),
  row("hay-bale", /^草捆多大$/, (t) => hay(L(0.6, 1.25, t))),
  row("hay-bale", /^多胖$/, (t) => hay(1, L(0.6, 1.5, t))),
  row("clay-jars", /^罐子多高$/, (t) => jars(L(0.65, 1.3, t))),
  row("clay-jars", /^罐子多胖$/, (t) => jars(1, L(0.6, 1.15, t))),
  row("milk-can", /^奶桶多高$/, (t) => churn(L(0.65, 1.05, t), 0.9)),
  row("milk-can", /^奶桶多粗$/, (t) => churn(1, L(0.6, 1.35, t))),
  row("notice-board", /^板多高$/, (t) => board({ high: L(0.6, 1.4, t), up: 0.8 })),
  row("notice-board", /^板离地多高$/, (t) => board({ up: L(0.3, 1.4, t), high: 0.85 })),
  row("notice-board", /^贴着几张$/, (_t, v) => board({ n: Math.min(8, v), high: 1.15, up: 0.8 })),
  row("notice-board", /^柱子歪多少$/, (t) => board({ lean: t, up: 1.3, high: 0.85 })),
  row("potters-wheel", /^转盘多高$/, (t) => wheel({ tall: L(0.5, 1.35, t), big: 0.8 })),
  row("potters-wheel", /^转盘多大$/, (t) => wheel({ w: L(0.65, 1.6, t), big: 0.8 })),
  row("potters-wheel", /^坯子多大$/, (t) => wheel({ big: L(0.55, 1.35, t) })),
  row("rocking-horse", /^木马多大$/, (t) => horse(L(0.6, 1.05, t))),
  row("rocking-horse", /^身子多胖$/, (t) => horse(1, L(0.7, 1.4, t))),
  row("sacks", /^袋子多胖$/, (t) => sack(L(0.6, 1.35, t), 1)),
  row("sacks", /^袋子多高$/, (t) => sack(1, L(0.6, 1.15, t))),
  row("tool-rack", /^几样家什$/, (_t, v) => tools({ n: Math.max(1, Math.min(6, v)) })),
  row("tool-rack", /^柄多长$/, (t) => tools({ long: L(0.75, 1.32, t) })),
  row("tool-rack", /^架子多宽$/, (t) => tools({ w: L(0.6, 1.25, t), n: Math.round(L(2, 5, t)) })),
  row("toy-blocks", /^一块多大$/, (t) => blocks(L(0.6, 1.2, t))),
  row("treasure-chest", /^箱子多深$/, (t) => chest(L(0.3, 1.7, t))),
  row("treasure-chest", /^盖子多拱$/, (t) => chest(1, L(0.3, 1.5, t))),
  row("message-bottle", /^瓶子多长$/, (t) => bottle(L(0.6, 1.25, t))),
  row("message-bottle", /^瓶子多胖$/, (t) => bottle(1, L(0.6, 1.5, t))),
  row("watering-can", /^壶身多粗$/, (t) => can({ w: L(0.6, 1.35, t), spout: 0.9 })),
  row("watering-can", /^壶身多高$/, (t) => can({ h: L(0.6, 1.25, t) })),
  row("watering-can", /^壶嘴多长$/, (t) => can({ spout: L(0.5, 1.5, t), w: 0.9 })),
  row("wind-chimes", /^架子多高$/, (t) => chimes({ tall: L(0.75, 1.08, t) })),
  row("wind-chimes", /^架子多宽$/, (t) => chimes({ w: L(0.55, 1.2, t), n: Math.round(L(1, 4, t)) })),
  row("wind-chimes", /^挂几串$/, (_t, v) => chimes({ n: Math.max(1, Math.min(6, v)), w: 1.1 })),
  row("wind-chimes", /^柱子歪多少$/, (t) => chimes({ lean: t })),
];
