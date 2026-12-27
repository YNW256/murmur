/** 把这一刻的界面颜色写到网页上。几点是什么颜色见 palette-day.ts */
import { clock, flow } from "../app/light";
import { now } from "../app/world";
import { calm, inOut, tween } from "../engine/motion/tween";
import { blend, hexOf, isDark, isDeep, paletteAt, type Palette, type Token } from "./palette-day";
import { airOf } from "./art/motifs";
import { dye } from "./dye";
import { inkMotifs, setAir } from "./motifs";
import { follow, session } from "./session";

/** 默认光不分时辰，界面就用上午的 */
const PLAIN = 10;
const bars = document.querySelector('meta[name="theme-color"]'),
  /** 平板 */ slate = matchMedia("(pointer: coarse) and (min-width: 560px)");
let rims = [...document.querySelectorAll<HTMLElement>(".edge-tint")],
  prodding = 0;
/** 有的平板系统打开网页以后就不再看细条变了什么色：变过色，隔一会儿换一根新的，逼它再看一眼 */
const prod = () => {
  if (prodding || !slate.matches) return;
  prodding = window.setTimeout(() => {
    prodding = 0;
    rims = rims.map((e) => {
      const n = e.cloneNode() as HTMLElement;
      e.replaceWith(n);
      return n;
    });
  }, 700);
};
const root = document.documentElement.style;
/** 上下那两条现在是什么颜色 */
let rimmed = "";
let hour = -1,
  /** 纸上的、书脊上的墨各翻成亮的几成 */ flip = { paper: 0, spine: 0 },
  dark = { paper: false, spine: false },
  shown: Palette | undefined,
  /** 一下跳出去很远（开关默认光、换一处场景）：从眼前这套化过去 */ from: Palette | undefined,
  k = 1,
  stopFlip = { paper: () => {}, spine: () => {} },
  stopFade = () => {};
const each = (f: (t: Token) => void, p: Palette) => (Object.keys(p) as Token[]).forEach(f);
const write = () => {
  let p = paletteAt(hour, flip.paper, flip.spine);
  if (from && k < 1) {
    const [a, b] = [from, p];
    p = { ...p };
    each((t) => (p[t] = blend(a[t], b[t], k)), p);
  }
  shown = p;
  const inks: Record<string, string> = { night: flip.paper.toFixed(2) };
  each((t) => (inks[t] = hexOf(p[t])), p);
  inkMotifs(inks.motif);
  delete inks.motif;
  /* 手机浏览器上下那两条跟着面板外框走，见 frame.css */
  if (rimmed !== inks.spine) {
    rimmed = inks.spine;
    bars?.setAttribute("content", rimmed);
    for (const e of rims) e.style.backgroundColor = rimmed;
    prod();
  }
  dye(inks, { jump: calm, slow: flow.pace > 0 });
};
/** 和上次写上去的差多少。OKLab 里差 0.004 眼睛就分不出来了 */
const drift = () => {
  if (!shown) return 1;
  const p = paletteAt(hour, flip.paper, flip.spine);
  let most = 0;
  each((t) => (most = Math.max(most, ...p[t].map((v, i) => Math.abs(v - shown![t][i])))), p);
  return most;
};
let wroteAt = 0,
  owing = 0;
/** 时间自己走的时候不写得太勤，看不出差别就先不写。怎么写才不费，见 dye.ts */
const ease = () => {
  clearTimeout(owing);
  const flowing = flow.pace > 0,
    wait = wroteAt + (flowing ? 40 : 0) - performance.now();
  if (wait > 0) {
    owing = window.setTimeout(ease, wait);
    return;
  }
  if (flowing && k === 1 && drift() < 0.004) return;
  wroteAt = performance.now();
  write();
};
const refresh = () => {
  const h = now.here.day.plain ? PLAIN : clock.hour,
    { weather, look } = session.doc;
  /* 底纹跟着换一套：下雨是水滴涟漪，雪天是雪花杉树，夜里是星星月亮 */
  setAir(airOf({ hour: h, rain: weather.rain, snow: weather.snow, white: look.snow, autumn: look.autumn }));
  if (Math.abs(h - hour) < 0.004) return;
  const gap = Math.abs(((((h - hour) % 24) + 36) % 24) - 12),
    first = hour < 0;
  hour = h;
  if (!first && gap > 1.4 && !calm) {
    from = shown;
    k = 0;
    stopFade();
    stopFade = tween(420, (t) => {
      k = inOut(t);
      ease();
    });
  }
  /* 纸暗到看不清深字了，墨一下子翻成亮的。中间不能慢慢变，慢慢变就有一阵子谁都看不清 */
  for (const [on, is] of [
    ["paper", isDark(hour)],
    ["spine", isDeep(hour)],
  ] as const) {
    if (is === dark[on]) continue;
    dark[on] = is;
    stopFlip[on]();
    const a = flip[on],
      b = +is;
    stopFlip[on] = tween(first ? 0 : 170, (t) => {
      flip[on] = a + (b - a) * inOut(t);
      ease();
    });
    if (on === "paper") root.colorScheme = is ? "dark" : "light";
  }
  ease();
};
clock.onHour.add(refresh);
follow.always.add(refresh);
refresh();
