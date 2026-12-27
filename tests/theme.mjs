/** 界面的颜色跟着钟点走：一天里每三分钟量一遍，字都看得清，颜色不发灰，连着变不跳。不开浏览器 */
import { bundle } from "./node.mjs";

const { paletteAt, hexOf, contrast, isDark, isDeep, KEYS } = await bundle(
    `export * from "ROOT/src/ui/palette-day";`,
  ),
  failed = [];
let passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const hours = Array.from({ length: 480 }, (_, i) => i / 20),
  clock = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`,
  /** 一天里最差的那一刻 */
  worst = (f) => hours.map((h) => [f(paletteAt(h), h), h]).reduce((a, b) => (b[0] < a[0] ? b : a)),
  chroma = ([, a, b]) => Math.hypot(a, b);
/* [字, 底, 至少几倍, 说法] */
for (const [ink, on, least, name] of [
  ["ink", "paper", 3.9, "正文在纸上"],
  ["ink", "paper2", 3.9, "正文在纸的底下"],
  ["ink", "field", 3.6, "正文在格子上"],
  ["soft", "paper", 3, "淡字在纸上"],
  ["strong", "paper", 3, "图标在纸上"],
  ["strong", "field", 2.8, "图标在格子上"],
  ["spineInk", "spine", 3, "书脊上头的图标"],
  ["spineInk", "spine2", 3, "书脊底下的图标"],
  ["barInk", "bar", 3.4, "底栏的字"],
  ["on", "pick", 4.5, "选中的字"],
  ["ink", "pickL", 3.3, "浅黄按钮上的字"],
  ["onSolid", "solid", 3, "提示上的字"],
  ["onMain", "main", 1.55, "播放键上的图"],
  ["main", "track", 1.18, "滑块和它的槽"],
  ["petalInk", "petalL", 3, "改过几项的字"],
]) {
  const [v, h] = worst((p) => contrast(hexOf(p[ink]), hexOf(p[on])));
  check(`${name}，最差 ${v.toFixed(2)} 倍（${clock(h)}）`, v >= least, `要 ${least}`);
}
for (const [t, least] of [
  ["main", 0.085],
  ["pick", 0.06],
  ["tint", 0.055],
]) {
  const [v, h] = worst((p, h) => chroma(t === "tint" ? p.line : p[t]) * (t === "tint" ? 3 : 1));
  check(`${t} 整天都不发灰，最素 ${v.toFixed(3)}（${clock(h)}）`, v >= least);
}
/* 三分钟里最多变多少：字翻亮的那一下另算 */
let jump = [0];
for (const h of hours) {
  const a = paletteAt(h, 0, 0),
    b = paletteAt((h + 0.05) % 24, 0, 0);
  for (const t of Object.keys(a)) {
    const d = Math.hypot(...a[t].map((v, i) => v - b[t][i]));
    if (d > jump[0]) jump = [d, t, h];
  }
}
check(`连着变，三分钟里最多差 ${jump[0].toFixed(3)}（${jump[1]}，${clock(jump[2])}）`, jump[0] < 0.075);
const turns = (f) => hours.filter((h) => f(h) !== f((h + 0.05) % 24)).length;
check("一天里墨只翻两回，天亮一回、天黑一回", turns(isDark) === 2 && turns(isDeep) === 2);
check("半夜接得上", hexOf(paletteAt(0).paper) === hexOf(paletteAt(23.99).paper));
check(
  "时刻按先后排",
  KEYS.every((k, i) => !i || k.h > KEYS[i - 1].h),
);
console.log(`界面配色：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
