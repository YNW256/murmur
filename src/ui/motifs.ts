/**
 * 纸上的底纹：比纸只深一点点的小图形，整层斜着慢慢走，每一个自己慢慢转，立着的只轻轻摇。
 * 用哪几样跟着时辰、天气、季节换（art/motifs.ts 的 SETS），一个一个淡过去。
 * 横着走、竖着走是两段各自首尾相接的动画，从一边出去就从另一边回来，所以疏密永远一样，看不出接头。
 * 全是浏览器自己挪的，不占主线程。
 * 哪一朵这会儿在哪，只看网页打开多久了：开场那张纸化开、露出简介那张纸时，两张上的花正好叠在一起
 */
import { MOTIFS, SETS, type Air, type Motif } from "./art/motifs";

/** 一格一格轮着来的大小（像素）和快慢（转一圈或摇一个来回几秒，负的反着） */
const SIZES = [60, 34, 46, 30, 54, 40, 38, 50],
  PACES = [90, -150, 110, -70, 170, -120];
/**
 * 安卓上整层当一张图慢慢地飘，图案自己不动。那边的浏览器把每个会动的图案都单独叠一层，十几个图案各自漂、各自转就是五十来层，
 * 和草地抢同一块显卡：开着设置什么都不做，一帧从九毫秒变成二十，机身热了到七十
 */
export const ONE = /Android/i.test(navigator.userAgent);
let air: Air = "day",
  serial = 0;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  hosts = new Set<(late: boolean) => void>();
type RGB = [number, number, number];
type Mark = { e: HTMLElement; id?: string; /** 这会儿是什么颜色。没有就是跟着样式表 */ rgb?: RGB };
/** 一张张纸：上面有哪些图案，露没露面 */
const papers = new Set<{ marks: Mark[]; seen(): boolean }>();

/* ---------- 颜色跟着时辰走 ---------- */
/**
 * 换一次颜色，浏览器就得把那个图案重画一遍；四十几个一起换，Safari 一帧要多花三四十毫秒，时辰一走整页就顿。
 * 它们只铺着不到两成的浓淡，差一点颜色看不出来：所以一帧只补一两个，谁差得最多先补谁，差得少的等颜色停了再补齐
 */
const FEW = 2,
  /** 颜色还在变的时候，差多少才补（0 到 255）；停稳以后差多少还补 */ LOOSE = 14,
  CLOSE = 3,
  /** 这么久没再变就算停稳了，毫秒 */ STILL = 240;
let goal: RGB | undefined,
  goalAt = 0,
  dyeing = 0;
const off = (a: RGB | undefined, b: RGB) => (a ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : 999),
  dye = (m: Mark) => {
    if (off(m.rgb, goal!) === 0) return;
    m.rgb = goal;
    m.e.style.color = `rgb(${goal})`;
  };
let showing: Mark[] = [];
const dyeSome = () => {
  dyeing = 0;
  const still = performance.now() - goalAt > STILL,
    lack = showing
      .map((m) => [off(m.rgb, goal!), m] as const)
      .filter(([d]) => d > (still ? CLOSE : LOOSE))
      .sort((a, b) => b[0] - a[0]);
  /* 整层是一张图的，改一朵就要整张重画：等颜色停稳了一次换齐 */
  for (const [, m] of ONE ? (still ? lack : []) : lack.slice(0, FEW)) dye(m);
  if (lack.length || !still) dyeing = requestAnimationFrame(dyeSome);
  /* 没露面的不急，最后一起换：它们不用重画 */ else
    for (const p of papers) if (!p.seen()) p.marks.forEach(dye);
};
/** 这一刻图案该是什么颜色，写成 #rrggbb */
export const inkMotifs = (hex: string) => {
  goal = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
  goalAt = performance.now();
  if (dyeing) return;
  /* 露没露面，一串只问一次：每问一次都要把样式算一遍 */
  showing = [...papers].filter((p) => p.seen()).flatMap((p) => p.marks);
  dyeing = requestAnimationFrame(dyeSome);
};
/** 换一套。已经是这一套就不动 */
export const setAir = (next: Air) => {
  if (next === air) return;
  air = next;
  for (const f of hosts) f(!calm);
};
/** 挖空用的蒙版各用各的名字：同一样东西一页上有好几个 */
const draw = ([, art, move]: Motif, size: number, pace: number) => {
  const n = serial++;
  return (
    `<svg viewBox="0 0 100 100" class="${move}" style="--s:${size}px;--r:${Math.abs(pace) / (move === "sway" ? 9 : 1)}s` +
    `${pace < 0 ? ";animation-direction:" + (move === "sway" ? "alternate-reverse" : "reverse") : ""}">` +
    art.replace(/mo(\d+)/g, `mo$1-${n}`) +
    "</svg>"
  );
};
/** 铺满 host。cell 是平均多宽一格放一个，pace 是每秒走多少像素 */
export const dress = (host: HTMLElement, cell: number, pace = 8) => {
  const box = document.createElement("div"),
    marks: Mark[] = [],
    seen = () => box.checkVisibility?.() ?? !!box.clientWidth;
  box.className = "motifs";
  box.setAttribute("aria-hidden", "true");
  host.prepend(box);
  let sheet: HTMLElement = box;
  if (ONE) {
    box.classList.add("one");
    sheet = document.createElement("div");
    sheet.style.setProperty("--t0", `${calm ? 0 : -performance.now() / 1000}s`);
    box.append(sheet);
  }
  /** late：正换着一套，一个一个地淡过去 */
  const paint = (late: boolean) => {
    const set = SETS[air];
    marks.forEach((m, i) => {
      const id = set[i % set.length];
      if (id === m.id) return;
      m.id = id;
      const motif = MOTIFS[id] as Motif,
        gone = [...m.e.children];
      m.e.insertAdjacentHTML(
        "beforeend",
        draw(motif, SIZES[i % SIZES.length] * (motif[3] ?? 1), PACES[i % PACES.length]),
      );
      if (!gone.length) return;
      if (!late) return gone.forEach((e) => e.remove());
      const wait = (i % 12) * 90;
      m.e.lastElementChild!.animate(
        { opacity: [0, 1] },
        { duration: 900, delay: wait, fill: "backwards", easing: "ease-out" },
      );
      /* 时间走得快，上一套还没淡完就又换了：在场的都一起走 */
      for (const e of gone) {
        e.animate({ opacity: 0 }, { duration: 500, delay: wait, fill: "forwards" }).onfinish = () =>
          e.remove();
      }
    });
  };
  const lay = () => {
    const { clientWidth: w, clientHeight: h } = box;
    if (!w || !h) return;
    box.style.setProperty("--tx", (w + 200) / pace + "s");
    box.style.setProperty("--ty", (h + 200) / (pace * 0.55) + "s");
    const n = Math.min(44, Math.round(((w + 200) * (h + 200)) / cell ** 2));
    for (let i = marks.length; i < n; i++) {
      const e = document.createElement("i"),
        /* 两个不会重复的步长：怎么数都摊得匀，不扎堆。起头的 0.14 和 0 是挑过的：开场头几秒，没有哪一个压在进度条底下 */
        x = (0.14 + i * 0.7548776662) % 1,
        y = (i * 0.569840291) % 1;
      e.style.cssText = `--x:${x.toFixed(4)};--y:${y.toFixed(4)};--t0:${calm ? 0 : -performance.now() / 1000}s;--a:${(i * 47) % 360}deg`;
      marks.push({ e });
      sheet.append(e);
    }
    for (const m of marks.splice(n)) m.e.remove();
    if (goal) marks.forEach(dye);
    paint(false);
  };
  papers.add({ marks, seen });
  /* 没露面的先不换，等它露面、量出大小时一起换。露没露面一套只问一次：每问一次，刚放进去的都得重算一遍样式 */
  hosts.add((late) => {
    if (seen()) paint(late);
  });
  new ResizeObserver(lay).observe(box);
  lay();
};
