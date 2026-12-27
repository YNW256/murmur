/**
 * 面板开着的时候换一本：预设、设置、参数卡互相换。
 * 三本的高矮、位置、有没有书签都不一样，外框从上一本的样子慢慢长成下一本：
 * 纸的左沿滑过去，书签收到纸后面，或者从纸后面抽出来。里面的字和图怎么走见 sheet.ts 的 fill。
 */
import { play, tween } from "../engine/motion/tween";
import { $, el } from "./dom";
import { panel } from "./panel";
import { tabStrip } from "./tabs";

const box = $("#book"),
  paper = $("#sheet"),
  foldB = $("#fold");
export type Pose = { top: number; tall: number; edge: number; tabs?: HTMLElement };
let stop: (() => void) | undefined,
  /** 纸往回收的时候，垫在后面还没收走的那一截 */ under: HTMLElement | undefined;
/** 走完了，或者半路要重来。没在走就什么都别碰：手机上的高矮是 panel.ts 管的 */
const clear = () => {
  if (!stop) return;
  stop();
  stop = undefined;
  under?.remove();
  under = undefined;
  box.style.removeProperty("height");
  box.style.translate = paper.style.clipPath = "";
};
/** 换之前是什么样子。上一次还没走完，就从走到一半的地方接着走 */
export const pose = (): Pose | undefined => {
  if (!panel.side || panel.stop === "min") return;
  const b = box.getBoundingClientRect(),
    cut = parseFloat(paper.style.clipPath.split(" ")[3]) || 0,
    left = under
      ? under.offsetLeft + (parseFloat(under.style.clipPath.split(" ")[3]) || 0)
      : paper.offsetLeft + cut;
  let tabs: HTMLElement | undefined;
  if (!tabStrip.hidden) {
    tabs = tabStrip.cloneNode(true) as HTMLElement;
    tabs.inert = true;
    tabs.setAttribute("aria-hidden", "true");
  }
  return { top: b.top, tall: b.height, edge: left, tabs };
};
/** 已经换好了，从原来的样子走过来 */
export const morph = (was: Pose | undefined) => {
  clear();
  if (!was || !panel.side) return;
  const b = box.getBoundingClientRect(),
    dy = was.top - b.top,
    dh = was.tall - b.height,
    de = was.edge - paper.offsetLeft,
    round = getComputedStyle(paper).borderRadius;
  if (was.tabs && tabStrip.hidden) {
    const g = was.tabs;
    tabStrip.after(g);
    play(g, { opacity: 1, translate: "0 0" }, { opacity: 0, translate: "30px 0" }, "soft")!.onfinish = () =>
      g.remove();
  } else if (!was.tabs && !tabStrip.hidden)
    play(tabStrip, { opacity: 0, translate: "34px 0" }, {}, "soft", 40);
  if (Math.abs(de) > 1) play(foldB, { opacity: 0, scale: 0.7 }, {}, "soft", 160);
  if (de < -1) {
    under = el("div");
    under.id = "under";
    under.style.left = was.edge + "px";
    paper.before(under);
  }
  const at = (t: number) => {
    const k = 1 - (1 - t) ** 3.4;
    if (dh) box.style.setProperty("height", (b.height + dh * (1 - k)).toFixed(1) + "px", "important");
    if (dy) box.style.translate = `0 ${(dy * (1 - k)).toFixed(1)}px`;
    if (de > 1) paper.style.clipPath = `inset(0px 0px 0px ${(de * (1 - k)).toFixed(1)}px round ${round})`;
    if (under) under.style.clipPath = `inset(0px 0px 0px ${(-de * k).toFixed(1)}px round ${round})`;
  };
  stop = tween(440, at, () => clear());
  at(0);
};
