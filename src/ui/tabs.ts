import { Spring } from "../engine/motion/tween";
import type { Zone } from "../engine/things/types";
import { tabs, zones as zoneIcons } from "./art/studio";
import { book, pagesNow } from "./book";
import { $, button, el, wiggle } from "./dom";
import { t } from "./lang/lang";
import { dragged, panel } from "./panel";
import { changedIn, follow } from "./session";
import { go, sheet } from "./sheet";
import { reel } from "./tray";

/* 书脊上的书签。选中的那个底下有一块米色，像果冻一样滑过去；滑到哪，哪个图标就上色 */
export const tabStrip = $("#tabs");
const bump = $("#bump"),
  /** 彩色的一层，叠在上面，只从米色块里露出来 */ ink = el("div");
ink.id = "ink";
ink.setAttribute("aria-hidden", "true");
const tabOf = (id: string) => tabStrip.querySelector<HTMLElement>(`[data-id=${id}]`)!,
  inkOf = (id: string) => ink.querySelector<HTMLElement>(`[data-k=${id}]`)!,
  iconOf = (id: string) => (book.kind === "card" ? zoneIcons[id as Zone] : tabs[id]) ?? "";

/** 米色块的头和尾各是一根弹簧，一快一慢，所以会拉长再缩回来 */
const paintBump = () => {
    const a = head.x,
      b = tail.x,
      px = (n: number) => n.toFixed(2) + "px",
      { side } = panel;
    ink.style.clipPath = side
      ? `inset(${px(a)} -14px ${px(ink.offsetHeight - b)} -14px)`
      : `inset(-14px ${px(ink.offsetWidth - b)} -2px ${px(a)})`;
    /* 纸从上到下有一点渐变，果冻块照自己的高度取色 */
    bump.style.setProperty(
      "--at",
      side ? ((50 * (a + b)) / Math.max(1, ink.offsetHeight)).toFixed(0) + "%" : "0%",
    );
    const long = px(Math.max(20, b - a));
    Object.assign(
      bump.style,
      side
        ? { top: px(a), height: long, left: "", width: "" }
        : { left: px(a), width: long, top: "", height: "" },
    );
  },
  head: Spring = new Spring(0, paintBump),
  tail: Spring = new Spring(60, paintBump),
  /** 手机上十个标签排不下，能左右滑 */ slider = reel(tabStrip);
/** 滑到选中的标签上。jump 是不要动画 */
export const slideBump = (jump = false) => {
  const b = tabOf(sheet.page);
  if (!b) return;
  const a = panel.side ? b.offsetTop : b.offsetLeft,
    z = a + (panel.side ? b.offsetHeight : b.offsetWidth);
  slider.show(b, jump);
  if (jump) {
    head.set(a);
    tail.set(z);
    return;
  }
  const down = a > head.goal;
  head.feel(down ? 190 : 420, down ? 23 : 31);
  tail.feel(down ? 420 : 190, down ? 31 : 23);
  head.to(a);
  tail.to(z);
};
export const wiggleTab = (id: string) => {
  const mark = inkOf(id);
  if (mark) wiggle(mark);
};
/** 标出现在是哪一页 */
export const markTab = (id: string) => {
  for (const p of pagesNow()) {
    const b = tabOf(p.id),
      on = p.id === id;
    if (!b) continue;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    inkOf(p.id).classList.toggle("on", on);
  }
};
let laid = "";
/** 照现在这本书的几页排好书签。和上次一样就不动 */
export const layTabs = () => {
  const list = pagesNow(),
    key = book.kind + panel.lip + list.map((p) => p.id + p.name).join();
  if (key === laid) return false;
  laid = key;
  for (const b of tabStrip.querySelectorAll("button")) b.remove();
  ink.innerHTML = list
    .map((p) => `<span data-k="${p.id}">${iconOf(p.id)}<b>${t(p.name)}</b></span>`)
    .join("");
  for (const p of list) {
    const b = button("", iconOf(p.id) + `<b>${p.name}</b>`, "", () => {
      if (dragged.now) return;
      if (sheet.page !== p.id || sheet.searching) go(p.id);
      else wiggleTab(p.id);
    });
    b.setAttribute("role", "tab");
    b.dataset.id = p.id;
    tabStrip.insertBefore(b, ink);
  }
  tabStrip.style.setProperty("--n", String(list.length));
  /* 手机上不排标签：一层一层地走，见 sheet.ts 的 tier */
  tabStrip.hidden = list.length < 2 || panel.lip;
  return true;
};
export const mountTabs = () => {
  tabStrip.append(ink);
  layTabs();
  /* 这一页改过，书签上点一个小点 */
  follow.always.add(() => {
    for (const p of pagesNow()) {
      const b = tabOf(p.id);
      if (!b) continue;
      const has = p.groups.some((g) => changedIn(g.items).length > 0);
      b.classList.toggle("has", has);
      inkOf(p.id).classList.toggle("has", has);
    }
  });
  tabStrip.addEventListener("keydown", (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const list = pagesNow(),
      n = list.length,
      next = list[(list.findIndex((p) => p.id === sheet.page) + d + n) % n].id;
    go(next);
    tabOf(next).focus();
  });
};
