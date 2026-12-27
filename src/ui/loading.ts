/**
 * 换一处重的场景，着色器要先备一会儿。这一会儿在哪儿说、说不说，都归这里管，只有两个地方：
 *
 * - 点的是“预设”里的卡片：就在那张卡片的图上。它是卡片的一部分，跟着滚、跟着收，不会漂在别处。
 * - 没有卡片可看的（撤销、快捷键、面板已经收起来了）：右上角“预设”那颗按钮，图标换成它。
 *
 * 样子是一朵单色的小花：没备好的花瓣淡淡的，挨个亮过去；备好一成就有一片深下来不动，五片都深了就开场。
 * 花瓣是五个小方块，不画成一张矢量图：只动透明度和一点点大小的方块，浏览器交给显卡自己挪，脚本正忙着备场景也不停
 * 简介、界面藏着的时候都不出来：那几处自己有交代，或者就是只给看画面的
 */
import { pending } from "../app/show";
import { $, body, el } from "./dom";

/** 备得比这还快就不出来，不然闪一下，毫秒 */
const LATE = 260;
const N = 5,
  flower = el("i", "", `<span>${"<i></i>".repeat(N)}</span>`),
  petals = [...flower.querySelectorAll<HTMLElement>("span i")];
/* 先后隔得不一样长：开头一片赶着一片，越往后越缓，和整朵转一格的快慢合得上 */
petals.forEach((p, i) => {
  p.style.setProperty("--i", String(i));
  p.style.setProperty("--late", (0.18 + 0.72 * (i / N) ** 1.5).toFixed(2) + "s");
});
flower.id = "loading";
flower.setAttribute("role", "status");
flower.setAttribute("aria-label", "正在准备场景");
let timer = 0,
  /** 正在备着 */ open = false,
  /** 点的是哪张卡片的图 */ from: HTMLElement | undefined;
/** 接下来这一次，点的是这张图 */
export const loadingOn = (pic: HTMLElement) => {
  from = pic;
};
const seen = (e?: HTMLElement) =>
    !!e?.isConnected && !body.classList.contains("folded") && !!e.checkVisibility?.(),
  quiet = () => ["about", "bare"].some((c) => body.classList.contains(c));
/** 该在哪就挪到哪 */
const place = () => {
  const button = $("#side button"),
    card = seen(from) ? from!.parentElement! : undefined,
    host = quiet() ? undefined : (card ?? button);
  button.classList.toggle("waiting", host === button);
  if (!host) return flower.remove();
  if (flower.parentElement === host) return;
  flower.classList.toggle("on-card", !!card);
  if (card) {
    /* 卡片歪着放，所以照它自己里头的位置算，不看屏幕上在哪 */
    const { offsetWidth: w } = from!,
      a = from!.getBoundingClientRect(),
      b = card.parentElement!.getBoundingClientRect(),
      /* 骰子那张是矢量图，没有 offset 这几样；它几乎不歪，直接量 */
      [x, y] = w
        ? [from!.offsetLeft + w / 2, from!.offsetTop + from!.offsetHeight / 2]
        : [(a.left + a.right) / 2 - b.left, (a.top + a.bottom) / 2 - b.top];
    flower.style.left = x + "px";
    flower.style.top = y + "px";
  } else flower.removeAttribute("style");
  host.append(flower);
};
const done = () => {
  clearTimeout(timer);
  timer = 0;
  from = undefined;
  $("#side button").classList.remove("waiting");
  flower.remove();
};
export const mountLoading = () => {
  pending.onChange.add(({ on, ready }) => {
    petals.forEach((p, i) => p.classList.toggle("open", ready * N > i + 0.6));
    if (on && !open)
      timer = window.setTimeout(() => {
        timer = 0;
        place();
      }, LATE);
    /* 备着的时候面板收了、开了简介：跟着换地方 */ else if (on && !timer) place();
    else if (!on) done();
    open = on;
  });
};
