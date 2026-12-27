/** 托盘的几样零件：滑来滑去的黄色块、冒出来的小气泡、滑块。画笔和摆东西两只托盘共用 */
import { Spring, outCubic, play, tween } from "../engine/motion/tween";
import { bloom } from "./art/icons";
import { clamp, el } from "./dom";

/** 气泡离窗口、面板的边至少多远 */
const EDGE = 10;
/** 选中的那格底下的黄色，会像果冻一样滑过去：头和尾各一根弹簧 */
export const makeBlob = (current: () => HTMLElement | undefined) => {
  const blob = el("div", "blob"),
    paint = () => {
      blob.style.left = Math.min(head.x, tail.x).toFixed(1) + "px";
      blob.style.width = Math.max(18, tail.x - head.x).toFixed(1) + "px";
    },
    /* 分成两行时，还要上下挪 */
    drop: Spring = new Spring(0, (v) => (blob.style.top = v.toFixed(1) + "px")),
    head: Spring = new Spring(0, paint),
    tail: Spring = new Spring(50, paint);
  const slide = (jump = false) => {
    const b = current();
    if (!b) return;
    const a = b.offsetLeft + 1,
      z = a + b.offsetWidth - 2;
    blob.style.height = b.offsetHeight + "px";
    if (jump) {
      drop.set(b.offsetTop);
      head.set(a);
      tail.set(z);
      return;
    }
    const right = a > head.goal;
    head.feel(right ? 190 : 420, right ? 23 : 31);
    tail.feel(right ? 420 : 190, right ? 31 : 23);
    drop.to(b.offsetTop);
    head.to(a);
    tail.to(z);
  };
  return { blob, slide };
};
/** 托盘上面冒出来的小气泡，尖角指着某一格。room 是没被面板挡住的有多宽：气泡可能比托盘还宽，得照着窗口来放 */
export const makeBubble = (host: HTMLElement, room: () => number) => {
  const bubble = el("div", "bubble");
  let cell: HTMLElement | undefined;
  const self = {
    e: bubble,
    /** 现在装的是什么 */ showing: "",
    get on() {
      return bubble.classList.contains("on");
    },
    open(key: string, over: HTMLElement, items: HTMLElement[], title = "") {
      cell?.removeAttribute("aria-expanded");
      cell = over;
      cell.setAttribute("aria-expanded", "true");
      /* 一层层往外量到托盘。能左右滑的那一排，算它滑到了哪 */
      let at = over.offsetWidth / 2;
      for (let e: HTMLElement | null = over; e && e !== host; e = e.offsetParent as HTMLElement | null) {
        at += e.offsetLeft;
        const row = e.offsetParent as (HTMLElement & { goal?: () => number }) | null;
        if (row && row !== host) at -= row.goal?.() ?? row.scrollLeft;
      }
      /* 本来没打开，就直接在那一格上面冒出来，不从别处滑过来 */
      if (!self.on) bubble.style.transition = "none";
      bubble.style.setProperty("--x", at.toFixed(1) + "px");
      void bubble.offsetWidth;
      bubble.style.transition = "";
      if (key !== self.showing) {
        bubble.replaceChildren(...(title ? [el("p", "", title)] : []), ...items);
        if (self.showing && self.on)
          items.forEach((b, n) => play(b, { scale: 0.7, opacity: 0.3 }, {}, "pop", n * 12));
      }
      self.showing = key;
      const wide = room();
      bubble.style.setProperty("--wide", wide - 2 * EDGE + "px");
      bubble.classList.add("on");
      /* 靠边的时候往里收，尖角还指着那一格。托盘在这块地方的正中 */
      const half = bubble.offsetWidth / 2,
        left = (wide - host.offsetWidth) / 2 + host.clientLeft,
        lo = EDGE - left - at + half,
        hi = wide - EDGE - left - at - half;
      bubble.style.setProperty("--push", (lo > 0 ? lo : hi < 0 ? hi : 0).toFixed(1) + "px");
    },
    /** 收起来：往它那一格里缩，那一格接住，跳一下。看得见它去了哪，就知道再点哪一格能打开 */
    close() {
      if (!self.on) return;
      bubble.classList.remove("on");
      cell?.setAttribute("aria-expanded", "false");
      const mark = cell?.firstElementChild;
      if (mark) play(mark, { scale: 0.8 }, {}, "pop", 170);
    },
  };
  return self;
};

/** 手机上能左右滑的一排：哪边还有，哪边就淡出去。show 把靠边、露不全的那一格带进来 */
export const reel = (e: HTMLElement) => {
  let goal = 0,
    going = false;
  const edges = () => {
      e.toggleAttribute("data-left", e.scrollLeft > 4);
      e.toggleAttribute("data-right", e.scrollLeft + e.clientWidth < e.scrollWidth - 4);
    },
    show = (cell: HTMLElement | undefined, jump = false) => {
      const room = e.scrollWidth - e.clientWidth,
        from = (goal = e.scrollLeft);
      if (!cell || room < 2) return;
      const a = cell.offsetLeft - from,
        spare = cell.offsetWidth * 0.8;
      if (a >= spare && a + cell.offsetWidth <= e.clientWidth - spare) return;
      const to = (goal = clamp(cell.offsetLeft + cell.offsetWidth / 2 - e.clientWidth / 2, 0, room));
      going = true;
      tween(
        jump ? 0 : 380,
        (t) => {
          e.scrollLeft = from + (to - from) * outCubic(t);
        },
        () => (going = false),
      );
    };
  /* 正在滑的时候，别处按滑完了算 */
  Object.assign(e, { goal: () => goal });
  e.addEventListener("scroll", () => !going && (goal = e.scrollLeft), { passive: true });
  e.classList.add("reel");
  e.addEventListener("scroll", edges, { passive: true });
  new ResizeObserver(edges).observe(e);
  return {
    show,
    /** 滑到哪为止 */
    get goal() {
      return goal;
    },
  };
};

/** 大小滑块的底：一道从细到粗的楔子 */
export const WEDGE = `<svg viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true"><path d="M3 11.500L112 2.500Q119 2 119 13T112 23.500L3 14.500Q1 13 3 11.500Z"/></svg>`;
export type Dial = {
  art: string;
  label: string;
  least: number;
  read(): number;
  write(v: number): void;
  /** 滑块底下写什么 */ say(v: number): string;
  /** 现在这样工具用不用得上 */ fits(): boolean;
  /** 松手 */ done?(): void;
};
/** 一根滑块。换工具时，它会滑到那样工具自己的位置 */
export const dial = ({ art, label, least, read, write, say, fits, done }: Dial) => {
  const e = el("div", "sizer"),
    bar = el("div", "wedge"),
    range = el<HTMLInputElement>("input"),
    text = el("span", "len"),
    slide: Spring = new Spring(read(), (v) =>
      bar.style.setProperty("--p", clamp((v - least) / (1 - least), 0, 1).toFixed(4)),
    );
  range.type = "range";
  range.min = String(least);
  range.max = "1";
  range.step = "0.01";
  range.setAttribute("aria-label", label);
  range.oninput = () => write(+range.value);
  if (done) range.onchange = done;
  bar.innerHTML = art + art;
  bar.append(range, el("s", "", bloom));
  e.append(bar, text);
  const sync = () => {
    const v = read();
    range.value = String(v);
    text.textContent = say(v);
    if (bar.matches(":active")) slide.set(v);
    else slide.to(v);
    e.toggleAttribute("inert", !fits());
  };
  slide.set(read());
  return { e, sync };
};
