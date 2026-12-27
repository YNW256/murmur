import { lang } from "./lang/lang";
import { stage } from "../app/world";
import { Spring, outBack, tween } from "../engine/motion/tween";
import { icons } from "./art/icons";
import { $, body, clamp } from "./dom";
import { closePop, quick } from "./quick";
import { keep } from "./store";
import { slideBump, tabStrip } from "./tabs";
import { others } from "./tools";

type Stop = "min" | "half" | "tall";
/**
 * side：宽窗口时面板在右边，窄窗口时在下面。stop：停在哪一档，min 是整本收走。
 * lip：手机上地方金贵，面板拉开时盖在托盘上面，不把托盘往上顶。
 * float：浮在画面上，不推开镜头和托盘（参数卡）
 */
export const panel = { side: true, lip: false, stop: "min" as Stop, float: false };
/* 展开时多宽、收起时留下的书脊多宽、窄窗口收起时留下多高、手机上那条边多高 */
let OPEN = 414; // 右边那本开着时占多宽：它自己，加上离屏幕边的 14
const STRIP = 81,
  /** 参数卡和托盘隔开多远 */ GAP = 12;
const book = $("#book"),
  sheet = $("#sheet"),
  list = $("#list"),
  foldB = $("#fold"),
  grip = $("#grip"),
  sideBar = $("#side"),
  bench = $("#bench"),
  tools = $("#tools");
/** 底下那一条：open 是展开成了托盘（预览时只是一颗“编辑”）。内容怎么换见 bench.ts */
export const tray = { open: false, moor: () => moor(), /** 能用的宽度变了 */ refit: () => {} };

/** 屏幕最底下那一条是手机自己的（往上一划就回桌面），面板的边要让到它上面 */
let safe = 0;
/** 书里那张纸以外占多高：抓手、一排标签、底边。预设只有一页，没有标签；手机横过来，标签只剩图标 */
const strip = () => (tabStrip.hidden ? 14 : body.classList.contains("squat") ? 63 : STRIP);
const lip = () => safe,
  height = (s: Stop = panel.stop) =>
    s === "min"
      ? 0
      : /* 手机横过来本来就矮，一拉就拉满 */ innerHeight < 530
        ? innerHeight - 62
        : s === "half"
          ? clamp(Math.round(innerHeight * 0.52), Math.min(300, innerHeight - 150), 500)
          : innerHeight - 70;
/** 参数卡浮在画面上，不推开东西。横着拿的手机没地方浮，就和别的一样占右边一条 */
const floats = () => panel.float && panel.side && !panel.lip;
/** 面板该占掉多少：右边的宽，或者下面的高 */
const target = () =>
  body.classList.contains("bare") ? 0 : panel.side ? (panel.stop === "min" ? 0 : OPEN) : height();
/** 没被面板挡住的那块地方有多大 */
export const room = () => ({
  w: innerWidth - (panel.side ? target() : 0),
  h: innerHeight - (panel.side ? 0 : target()),
});

/** 面板、底下的按钮离屏幕边都是这么多，和样式里的 14 对着 */
const EDGE = 14;
/** 托盘占掉多高。预览时底下只有一颗小按钮，画面算是全露着 */
const trayHigh = () =>
  body.classList.contains("bare") || !tray.open ? 0 : bench.offsetHeight + (panel.side ? EDGE + 6 : 18);
/** 顶上那排按钮的下沿 */
const topHigh = () => tools.offsetTop + tools.offsetHeight + 6;
/** 屏幕上从 a 到 b 这一段，最顶上那三组按钮占到多低 */
export const topAt = (a: number, b: number) =>
  body.classList.contains("bare")
    ? 4
    : [tools, others, sideBar].reduce((low, q) => {
        const r = q.getBoundingClientRect();
        return r.width && a < r.right + 6 && b > r.left - 6 ? Math.max(low, r.bottom + 8) : low;
      }, 10);
/** 画面的中心该往左、往上挪多少。手机上正好是露出来那块的正中 */
const middle = (c: number, tray: number) => {
  const up = Math.min(1, tray / 70);
  if (panel.lip && !panel.side) return { x: 0, y: (Math.max(c, lip() + tray) - topHigh() * up) / 2 };
  return { x: panel.side ? c / 2 : 0, y: panel.side ? 34 * up : c / 2 + 22 * up };
};
/**
 * 真正看得见的那块画面：没被面板、托盘、顶上的按钮挡着。东西要给人看，就框进这里。
 * x、y 是镜头的中心在屏幕哪里，left、right、top、bottom 是从那里往四边各有多少像素
 */
export const clear = () => {
  const c = target(),
    tray = trayHigh(),
    r = room(),
    at = middle(floats() ? 0 : c, tray),
    low = panel.lip && !panel.side ? Math.max(c, lip() + tray) : (panel.side ? 0 : c) + tray,
    x = innerWidth / 2 - at.x,
    y = innerHeight / 2 - at.y;
  return {
    left: x,
    right: r.w - x,
    top: y - (body.classList.contains("bare") ? 0 : topHigh()),
    bottom: innerHeight - low - y,
    x,
    y,
  };
};

/** 简介开着时，画面只从纸上那扇窗里露出来：窗在屏幕哪里，k 是收到几成。镜头的中心跟到窗的正中 */
export const porthole = { k: 0, x: 0, y: 0, w: 0, h: 0 };
/** q 往外多留 pad 像素，取整，不出窗口 */
const within = (q: { x: number; y: number; w: number; h: number }, w: number, h: number, pad: number) => {
  const x = Math.max(0, Math.floor(q.x) - pad),
    y = Math.max(0, Math.floor(q.y) - pad);
  return {
    x,
    y,
    w: Math.min(w, Math.ceil(q.x + q.w) + pad) - x,
    h: Math.min(h, Math.ceil(q.y + q.h) + pad) - y,
  };
};

/** 底下那一条沉下去多少，0 是在原位。只看草地的时候沉下去 */
const DOWN = 200;
let sunk = DOWN,
  stopRise = () => {};
/** 左下角的小按钮站到托盘上头去：0 在原位，1 上去了 */
const lift: Spring = new Spring(0, () => moor(), 260, 28);
/** 托盘停在哪：给面板让位，再加上自己升起、沉下的量 */
const moor = () => {
  const c = panel.lip && !panel.side ? Math.min(cover.x, lip()) : push.x,
    /* 参数卡浮在右边：碰得到托盘，托盘就往左让 */
    shy = tray.open ? aside() * clamp(cover.x / OPEN, 0, 1.05) : 0,
    /* 手机上“编辑”靠右，左边留给小按钮 */
    aim = panel.lip && !tray.open ? (innerWidth - (panel.side ? c : 0) - bench.offsetWidth) / 2 - 14 : -shy;
  bench.style.transform =
    `translateX(-50%) translateX(${(aim - (panel.side ? c / 2 : 0)).toFixed(2)}px) ` +
    `translateY(${(sunk - (panel.side ? 0 : c)).toFixed(1)}px)`;
  /* 托盘宽到要碰上左下角那几颗了，它们就站到托盘上头去 */
  const left = (innerWidth - (panel.side ? c : 0) - bench.offsetWidth) / 2 - shy,
    over = tray.open && sunk < DOWN / 2 && left < quick.offsetLeft + quick.offsetWidth + 10;
  quick.classList.toggle("up", over);
  if (lift.goal !== +over) lift.to(+over);
  /* 离托盘 10，和性能面板离托盘一样远，两边才在一条线上 */
  const gap = quick.offsetTop + quick.offsetHeight - bench.offsetTop + 10;
  quick.style.transform = `translateY(${(-(panel.side ? 0 : c) - gap * lift.x).toFixed(1)}px)`;
};
/** 参数卡照原来的高矮，往下伸不伸得到托盘。76、620、14 和 style.css 里的参数卡对着 */
const reaches = () =>
  Math.min(76 + 620, innerHeight - EDGE) > innerHeight - EDGE - 6 - bench.offsetHeight - GAP;
/**
 * 浮着的参数卡盖得到托盘：托盘往左让，让到刚好不碰。左边也放不下，就不动，卡短一截，见 settle。
 * 返回要让多少
 */
const aside = () => {
  if (!floats() || !reaches()) return 0;
  const need = (innerWidth + bench.offsetWidth) / 2 + GAP - (innerWidth - OPEN);
  return need > 0 && need <= (innerWidth - bench.offsetWidth) / 2 - GAP ? need : 0;
};
/** 参数卡要停在托盘上面，不然盖住它 */
const above = () =>
  floats() && reaches() && !aside() && (innerWidth + bench.offsetWidth) / 2 + GAP > innerWidth - OPEN;
/** 右上角开着的那一颗展开以后，名字多占多宽 */
const NAME = lang === "zh" ? 42 : 70;
/** 顶上左右两组挤不下时，先不展开名字，再收掉“全部放回” */
const spread = () => {
  const free = innerWidth - (panel.side && !floats() ? target() : 0),
    size = tools.offsetHeight,
    /* 展开、收拢的半路上宽度一直在变，所以算收稳了以后多宽 */
    side = () => size * 2 + 8 + (body.classList.contains("crowd") || panel.stop === "min" ? 0 : NAME),
    measure = () => tools.offsetLeft * 2 + tools.offsetWidth + 9 + others.offsetWidth + side() + 24 <= free;
  body.classList.remove("crowd", "crowded");
  if (measure()) return;
  body.classList.add("crowd");
  if (measure()) return;
  body.classList.add("crowded");
};
/** 面板把镜头和托盘推开了多少。浮着的参数卡不推 */
const push: Spring = new Spring(0, () => lay(cover.x), 210, 26);
/** 手机键盘占掉多高，没开是 0 */
let keys = 0;
/** 键盘不会把网页顶上去，只是盖在上面：正在面板里打字，就把面板抬到它上头，不然搜出来的全在键盘底下 */
const seat = () => {
  const v = visualViewport,
    up = v && !panel.side && book.contains(document.activeElement) ? innerHeight - v.height - v.offsetTop : 0,
    to = up > 140 ? Math.round(up) : 0;
  if (to === keys) return;
  keys = to;
  book.style.setProperty("--keys", `${-to}px`);
  body.classList.toggle("typing", to > 0);
  lay(cover.x);
};
/** 照着面板现在的位置，把书、托盘、镜头的中心都摆好 */
const lay = (c: number) => {
  const w = innerWidth,
    h = innerHeight,
    { side } = panel;
  if (side) {
    book.style.transform = `translateX(${(OPEN - c).toFixed(2)}px)`;
    book.style.height = sheet.style.visibility = "";
    book.style.removeProperty("--tabs");
  } else {
    const top = strip(),
      /* 键盘开着：坐在它上头，顶上那排按钮下面剩多高就多高 */
      tall = Math.min(Math.max(top, c - 8), keys ? innerHeight - keys - 72 : Infinity);
    book.style.height = tall.toFixed(1) + "px";
    book.style.setProperty("--show", clamp((tall - top - 34) / 50, 0, 1).toFixed(2));
    book.style.setProperty("--tabs", panel.lip ? clamp((c - lip() - 6) / 40, 0, 1).toFixed(2) : "1");
    sheet.style.visibility = tall - top < 1.5 ? "hidden" : "";
    book.style.transform = `translateY(${Math.max(0, top + 8 - c + (c < 1 ? 12 : 0)).toFixed(1)}px)`;
  }
  /* 预设和设置贴着书 */
  sideBar.style.transform = `translateX(${(side ? -push.x : 0).toFixed(1)}px)`;
  moor();
  for (const q of [quick, bench])
    q.classList.toggle("low", panel.lip && !side ? c > lip() + 90 : !side && h - c < 190);
  const at = middle(push.x, trays.x),
    { k, ...q } = porthole,
    x = at.x + (w / 2 - q.x - q.w / 2 - at.x) * k,
    y = at.y + (h / 2 - q.y - q.h / 2 - at.y) * k;
  /* 窗开好了：窗外的都被纸盖着，画布收到和窗一样大。多留两像素，纸的边上才不漏 */
  const part = k === 1 ? within(q, w, h, 2) : undefined,
    fresh = stage.crop(part);
  if (part) stage.camera.setViewOffset(w, h, x + part.x, y + part.y, part.w, part.h);
  else stage.camera.setViewOffset(w, h, x, y, w, h);
  /* 换了大小，画布就空了：当场补一张，不然闪一下 */
  if (fresh && !stage.hold) stage.render();
  stage.requestRender();
};
/** 面板站稳了，后面盖住的就不用涂；一动就先拿掉 */
let lidding = 0;
const lid = () => {
  clearTimeout(lidding);
  stage.cover();
  if (panel.stop === "min") return;
  lidding = window.setTimeout(() => {
    if (panel.stop === "min" || porthole.k) return;
    const { x, y, width: w, height: h } = book.getBoundingClientRect();
    stage.cover({ x, y, w, h, round: 32 });
  }, 900);
};
/** 面板现在占掉多少，带弹性。镜头的中心也跟着挪，草地永远在露出来的那块正中 */
export const cover = new Spring(0, lay, 210, 26);
/** 窗挪了，镜头的中心重新摆 */
export const relay = () => lay(cover.x);
/** 手机上，托盘高矮变了，画面的中心也慢慢跟过去 */
const trays: Spring = new Spring(0, () => lay(cover.x), 90, 19);
export const recentre = (jump = false) => {
  if (jump) trays.set(trayHigh());
  else trays.to(trayHigh());
};
let shutting = 0,
  /** 里面不算了，高度也就没了：先记着是哪一页、滑到哪 */ scrolled = { page: "", top: 0 };
const shut = () => {
  scrolled = { page: list.dataset.of ?? "", top: list.scrollTop };
  body.classList.add("shut");
};
/** 里面的放回来 */
const unshut = () => {
  clearTimeout(shutting);
  if (!body.classList.contains("shut")) return;
  body.classList.remove("shut");
  /* 还是那一页才接着看。刚露出来的那一下高度还没算齐，下一帧再对一遍 */
  const back = () => list.dataset.of === scrolled.page && (list.scrollTop = scrolled.top);
  back();
  requestAnimationFrame(back);
};
/* 手指按下去、还没抬起来，就先放回来排好：打开的那一下才不顿。按了又没打开，过一会儿再拿掉 */
sideBar.addEventListener("pointerdown", () => {
  if (panel.stop !== "min") return;
  unshut();
  shutting = window.setTimeout(() => panel.stop === "min" && shut(), 1500);
});
/** 走到该停的位置。jump 是不要动画，v 是带着多快的速度 */
export const settle = (jump = false, v?: number) => {
  const min = panel.stop === "min",
    goal = target();
  body.classList.toggle("folded", min);
  /* 收稳了，里面的就不用再跟着算样式，见 style.css */
  unshut();
  if (min) shutting = window.setTimeout(shut, jump ? 0 : 700);
  foldB.innerHTML = `<i>${icons.fold}</i><b>收起</b>`;
  foldB.setAttribute("aria-label", "收起");
  grip.setAttribute("aria-expanded", String(!min));
  for (const q of [quick, bench])
    q.style.setProperty(
      "--room",
      (panel.side ? innerWidth - (floats() ? 0 : goal) - 24 : innerWidth - 16) + "px",
    );
  sheet.toggleAttribute("inert", min);
  book.style.setProperty("--under", above() ? `${bench.offsetHeight + EDGE + 6 + GAP}px` : EDGE + "px");
  spread();
  lay(cover.x);
  /* 窄窗口里，面板和冒出来的小片轮着用：都开着就只剩一条缝看地 */
  if (!min && (!panel.side || panel.lip)) closePop();
  /* 剩下的那条窄，“编辑”只留铅笔 */
  bench.classList.toggle("curt", panel.side && !min && innerWidth - goal < 330);
  recentre(jump);
  const shove = floats() ? 0 : goal;
  if (jump) {
    push.set(shove);
    cover.set(goal);
  } else {
    push.to(shove, v);
    cover.to(goal, v);
  }
  tray.refit();
  if (!min) requestAnimationFrame(() => slideBump(true));
  lid();
};
/** 换成手机那种排法、换回来，要告诉谁 */
export const onLip = new Set<() => void>();
/** 面板打开、收起了要告诉谁 */
export const onFold = new Set<(shut: boolean) => void>();
const stopAt = (s: Stop, forGood = true) => {
  const shut = s === "min";
  if (shut !== (panel.stop === "min")) setTimeout(() => onFold.forEach((f) => f(shut)));
  panel.stop = s;
  if (forGood && s !== "min") keep(".stop", s);
};
/** forGood 是 false 时只是暂时让开，下次打开还是原来那样 */
export const fold = (min: boolean, forGood = true) => {
  stopAt(min ? "min" : "half", forGood);
  settle();
};

/** 只看草地：按 H 把界面都收走，再按一次或者按 Esc 回来 */
export const bare = (on: boolean) => {
  body.classList.toggle("bare", on);
  book.inert = on;
  if (on) (document.activeElement as HTMLElement | null)?.blur?.();
  rise(!on);
  settle();
};
/** 底下那一条升起来，或者沉下去 */
export const rise = (up: boolean) => {
  stopRise();
  const from = sunk,
    to = up ? 0 : DOWN;
  bench.classList.toggle("parked", from === DOWN && to === DOWN);
  stopRise = tween(
    up ? 620 : 260,
    (t) => {
      sunk = from + (to - from) * (up ? outBack(t, 1.1) : t * t);
      moor();
    },
    () => bench.classList.toggle("parked", !up),
  );
};
/** 直接在原位，不用升 */
export const risen = () => {
  stopRise();
  sunk = 0;
  bench.classList.remove("parked");
};

/* ---------- 窄窗口：抓着上沿拖高拖低 ---------- */
let pull: { y: number; c: number; on: boolean; v: number; t: number; last: number } | undefined;
/** 刚刚是在拖，不是点 */
export const dragged = { now: false };
const release = () => {
  const p = pull;
  pull = undefined;
  if (!p?.on) return;
  const v = performance.now() - p.t > 80 ? 0 : clamp(p.v, -2600, 2600),
    end = cover.x + v * 0.16;
  stopAt(
    (["min", "half", "tall"] as const).reduce((a, b) =>
      Math.abs(height(b) - end) < Math.abs(height(a) - end) ? b : a,
    ),
  );
  settle(false, v);
};
/** 窗口大小变了：换到右边还是下面，要不要收紧 */
const fit = (first = false) => {
  const { innerWidth: w, innerHeight: h } = window,
    /* 手机横着拿、折叠屏半开着：从底下升上来就把画面全盖了，所以也从右边开，占不到一半 */
    lying = w >= 560 && w / h > 1.25 && h < 600,
    side = (w >= 900 && h >= 440) || lying,
    wide = lying && (w < 900 || h < 440) ? clamp(Math.round(w * 0.45), 280, 380) : 400;
  OPEN = wide + EDGE;
  book.style.setProperty("--book", wide + "px");
  body.dataset.mode = side ? "side" : "bottom";
  body.classList.toggle("tight", !side || innerWidth < 1060);
  body.classList.toggle("mini", innerWidth < 460);
  body.classList.toggle("short", innerHeight < 660);
  body.classList.toggle("squat", innerHeight < 530);
  const slim = panel.lip;
  /* 手机那套走法：一层一层进，没有标签那一列 */
  panel.lip = side ? wide < 400 : w < 560 || h < 530;
  if (slim !== panel.lip) for (const f of onLip) f();
  body.classList.toggle("lip", panel.lip);
  safe = parseFloat(getComputedStyle(body).scrollPaddingBottom) || 0;
  if (side !== panel.side) $("#bump").removeAttribute("style");
  panel.side = side;
  if (side && panel.stop === "tall") panel.stop = "half";
  if (first) panel.stop = "min";
  settle(true);
  slideBump(true);
};
export const mountPanel = () => {
  visualViewport?.addEventListener("resize", seat);
  visualViewport?.addEventListener("scroll", seat);
  book.addEventListener("focusout", () => setTimeout(seat));
  foldB.onclick = () => fold(panel.stop !== "min");
  grip.onclick = () => {
    if (!dragged.now) fold(panel.stop !== "min");
  };
  book.addEventListener("pointerdown", (e) => {
    const on = e.target as Element;
    dragged.now = false;
    if (panel.side || e.button || !on.closest("#grip,#tabs,header") || on.closest("input")) return;
    pull = { y: e.clientY, c: cover.x, on: false, v: 0, t: performance.now(), last: e.clientY };
  });
  addEventListener("pointermove", (e) => {
    if (!pull) return;
    const up = pull.y - e.clientY;
    if (!pull.on) {
      if (Math.abs(up) < 7) return;
      pull.on = dragged.now = true;
      book.setPointerCapture(e.pointerId);
      body.classList.remove("folded");
      sheet.removeAttribute("inert");
      slideBump(true);
    }
    const t = performance.now(),
      dt = Math.max(4, t - pull.t) / 1000;
    pull.v = pull.v * 0.5 + ((pull.last - e.clientY) / dt) * 0.5;
    pull.t = t;
    pull.last = e.clientY;
    /* 拖过头会越来越拖不动 */
    const lo = height("min"),
      hi = height("tall"),
      c = pull.c + up;
    cover.set(c < lo ? lo - (lo - c) * 0.25 : c > hi ? hi + (c - hi) * 0.2 : c);
  });
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  addEventListener("resize", () => fit());
  new ResizeObserver(() => slideBump(true)).observe(tabStrip);
  for (const q of [tools, others])
    new ResizeObserver(() => {
      spread();
      lay(cover.x);
    }).observe(q);
  /* 托盘变宽变窄、变高变矮了，画面中心和参数卡都重新让一让 */
  new ResizeObserver(() => {
    recentre();
    if (panel.float) settle();
    else moor();
  }).observe(bench);
  /* 窄窗口里地方小，打开时面板先收着，把地露出来 */
  fit(true);
};
