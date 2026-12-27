/**
 * 开场画面：网页一开头就画出来的一张纸，和界面、简介是同一套颜色、同一层底纹，正中一条进度条。
 * 这一小段单独打包，排在所有东西前面（ui/page.html），后面几兆还没下完，它已经在动了。
 * 动的只有 transform 和 opacity，浏览器自己挪，后面的代码再忙它也不停。
 */
import { airOf } from "../art/motifs";
import { dress, setAir } from "../motifs";
import { hexOf, isDark, paletteAt } from "../palette-day";
import { walker } from "./walk";

/** 头一回来、和不分时辰的默认光，都是上午十点的颜色，见 theme.ts */
const USUAL = 10,
  /** 下完以后还要忙多久（装代码、编着色器），毫秒。只用来估下载该占进度条的几成 */ REST = 1700,
  /** 进度条多长，像素。和 first.css 里的一样 */ LONG = 200,
  /** 隔多久才肯再换一次目标，毫秒：一段段收得密的时候，攒着一起走 */ APART = 120,
  /** 走得先快后慢 */ EASE = [0.25, 0.6, 0.35, 1] as const,
  /** 比这还快就开场的，不出进度条，不然闪一下就没，毫秒。和 first.css 里的一样 */ QUICK = 800;
const root = document.documentElement;

/* ---------- 颜色和图案：上次停在几点、什么天气，就是什么样 ---------- */
type Left = {
  day?: { time?: number; plain?: boolean };
  weather?: { rain?: number; snow?: number };
  look?: { snow?: number; autumn?: number };
};
const leftAt = (): Left => {
  try {
    return (JSON.parse(localStorage.getItem("murmur") ?? "{}") as Left | null) ?? {};
  } catch {
    return {};
  }
};
const { day, weather, look } = leftAt(),
  hour = !day || day.plain || !Number.isFinite(day.time) ? USUAL : day.time!,
  dark = isDark(hour),
  p = paletteAt(hour);
root.style.colorScheme = dark ? "dark" : "light";
root.style.setProperty("--night", dark ? "1.00" : "0.00");
for (const k of ["paper", "paper2", "track", "main", "motif", "spine"] as const)
  root.style.setProperty("--" + k, hexOf(p[k]));
document.querySelector('meta[name="theme-color"]')?.setAttribute("content", hexOf(p.spine));
for (const e of document.querySelectorAll<HTMLElement>(".edge-tint"))
  e.style.backgroundColor = hexOf(p.spine);
setAir(
  airOf({
    hour,
    rain: weather?.rain ?? 0,
    snow: weather?.snow ?? 0,
    white: look?.snow ?? 0,
    autumn: look?.autumn ?? 0,
  }),
);
/* 颜色都写好了，纸才放出来：先放纸的话，网慢的时候会先露一两帧白的，夜里很刺眼 */
const box = document.createElement("div"),
  bar = document.createElement("i");
box.id = "first";
bar.id = "first-bar";
bar.setAttribute("role", "progressbar");
bar.setAttribute("aria-label", "正在打开");
box.append(bar);
document.body.append(box);
/* 疏密、快慢和简介那张纸一样：接过去的时候，两张纸上的花正好叠在一起 */
dress(box, 190, 11);

/* ---------- 进度 ---------- */
let from = 0,
  got = 0,
  first = 0,
  /** 下载占几成。看这一次下得多快，边下边估 */ share = 0.05,
  /** 下完以后的活干到几成 */ work = 0;
const walk = walker(bar, () => LONG, EASE, APART);
/**
 * 走到真的做完了的地方；手上这一步（ahead 是它占多少）还在做，就再慢慢往前挪一点，不到它的六成。
 * 所以一直在往前走，又从来不会比真的多出一步。只进不退
 */
const go = (ahead: number, ms: number) => {
  const to = Math.min(1, share * got + (1 - share) * work + ahead * 0.6);
  if (!walk.to(to, ms)) return;
  bar.setAttribute("aria-valuenow", (to * 100).toFixed(0));
  /* 眼看就好了，进度条先别出来；万一又拖住了，晚一点再出来 */
  if (work > 0.8 && performance.now() < QUICK) bar.style.animationDelay = "1.6s";
};
const away = () => {
  box.classList.add("gone");
  box.ontransitionend = (e) => e.target === box && box.remove();
  /* 网页藏在后面的时候，过渡不会走 */
  setTimeout(() => box.remove(), 2000);
};
export type First = typeof first_;
const first_ = {
  /** 文件收到了几成。写在一段段代码、一包包小图后面，见 scripts/build.mjs */
  got(k: number) {
    const now = performance.now();
    if (from) {
      const all = ((now - from) / (k - first)) * (1 - first);
      share = Math.min(0.85, Math.max(0.05, all / (all + REST)));
    } else [from, first] = [now, k];
    const step = k - got;
    got = k;
    go(share * step, 600);
  },
  /** 分开放的版本（dist/site）：到了一份，加上它占的那一份 */
  add(part: number) {
    this.got(Math.min(1, got + part));
  },
  /** 分开放的版本：几包小图各是一个文件，和代码一起去取。没取成就不要图，不拦着开场 */
  packs(files: Record<string, [url: string, part: number]>) {
    const had: Record<string, string> = {},
      all = Object.entries(files).map(async ([name, [url, part]]) => {
        const r = await fetch(url, { priority: "low" });
        if (r.ok) had[name] = await r.text();
        this.add(part);
      });
    window.packs = { had, ready: Promise.allSettled(all) };
  },
  /**
   * 代码收齐了，接起来跑。读这么多代码，脚本要停一两百毫秒（慢的电脑一两秒），所以等下一帧真的上了屏幕再读：
   * 底纹、进度条动起来以后归浏览器自己挪，脚本停着它们也不停
   */
  run() {
    let ran = false;
    const go = () => {
      if (ran) return;
      ran = true;
      const parts = [...document.querySelectorAll<HTMLElement>("script.part")],
        s = document.createElement("script");
      s.text = parts.map((e) => e.textContent).join("");
      for (const e of parts) e.remove();
      document.body.append(s);
      s.remove();
    };
    /* 快的电脑读得很快，纸也已经上了屏幕：不等了 */
    if (performance.now() < 250 && performance.getEntriesByName("first-paint").length) return go();
    this.did(0, 0.18, 1600);
    requestAnimationFrame(() => setTimeout(go));
    /* 网页开在后台的时候没有下一帧 */
    setTimeout(go, 300);
  },
  /** 下完以后的活干到了 k，手上这一步占 next */
  did(k: number, next: number, ms = 600) {
    work = Math.max(work, k);
    go((1 - share) * next, ms);
  },
  /** 都好了：走到头，化开，露出后面的画面 */
  lift() {
    share = 0;
    work = 1;
    go(0, 220);
    away();
  },
  /** 纸先化开，进度条挪到 to 里接着走。这时候界面刚装好，画面还要好一会儿 */
  hand(to: Element) {
    const left = QUICK - performance.now();
    /* 换了地方，样式表里那段“晚一点再出来”会重新数：已经露过面的就不再藏 */
    bar.style.animation = left > 0 ? `first-in 0.4s ${left.toFixed(0)}ms backwards` : "none";
    to.append(bar);
    away();
  },
};
window.first = first_;
