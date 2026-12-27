/** 简介：左边一页纸，右边一扇窗。窗里就是真的草地，能摸；翻到哪页、点了哪样，窗里就换成哪样 */
import { MURMUR, PEN } from "./art/script";
import { refoot } from "../app/brush";
import { copy, type Doc } from "../app/doc";
import { clock, flow, restart, settleAt } from "../app/light";
import { pending, show } from "../app/show";
import { lens, now, rehearsal } from "../app/world";
import { ASSETS, assetOf } from "../assets";
import type { Own } from "../engine/paint/strokes";
import type { Group } from "../engine/things/types";
import { calm, play } from "../engine/motion/tween";
import { SCENES, sceneOf, type Scene } from "../scenes";
import { SCENE_PICKS, standing, THING_PICKS } from "./about-parts";
import { leaveTech, SHOWS, techDoc, techView, type Show } from "./about-tech";
import {
  about,
  ahead,
  cut,
  fitted,
  forgetAll,
  frame,
  his,
  later,
  mountWindow,
  towards,
  offer,
  pane,
  paper,
  peer,
  put,
  strike,
  coax,
  swing,
  type View,
} from "./about-window";
import { marks } from "./art/about";
import { openBook } from "./book";
import { body, button, el } from "./dom";
import { GROUPS } from "./kit";
import { lang, named } from "./lang/lang";
import { enterMode, mode } from "./mode";
import { dress } from "./motifs";
import { lastView } from "./overture";
import { rise, settle } from "./panel";
import { pictures } from "./pictures";
import { hold, load, session } from "./session";
import { choose } from "./shelf";
import { keep, read } from "./store";
import { hush } from "./toast";
import { visit } from "./views";

export { about };
/** 关上以后把界面请回来，由 ui.ts 接上 */
export const onLeave = { arrive: () => {} };
/** 头一回来的人，打开就先看到它 */
export const isNew = () => !read(".about", false);

const box = el("div"),
  leaf = el("div", "leaf"),
  sheets = el("div", "sheets"),
  foot = el("footer"),
  dots = el("div", "marks");
box.id = "about";
const /** 窗还没开的时候挡在前面的 */ shutter = el("div", "shutter");
box.setAttribute("role", "dialog");
box.setAttribute("aria-label", "简介");

/* ---------- 纸上用的几样 ---------- */
const act = (name: string, run: () => void, main = false) =>
  button(main ? "main" : "", `<span>${name}</span>`, "", run);
/** 换个样子：窄的窗里只留一颗骰子 */
const again = (run: () => void) => {
  const b = button("another", `<i>${marks.dice}</i><span>换个样子</span>`, "换个样子", () => {
    play(b.firstElementChild!, { rotate: "-90deg", scale: 0.7 });
    run();
  });
  return b;
};
const mark = (list: Iterable<Element>, one: Element) => {
  for (const e of list) if (e.matches("[data-id]")) e.setAttribute("aria-pressed", String(e === one));
};
/** 一小句一小句地换行，不从词中间断开 */
const phrases = (s: string) => s.replace(/[^，。、]+[，。、]?/g, (q) => `<span>${q}</span>`);
const heading = (name: string) => el("h2", "", name);
/** 一共多少，点了去看全部 */
const total = (n: number, what: string, run: () => void) =>
  button("total", `<b>${n}</b><span>种${what}</span>${marks.more}`, "", run);
/** 点了左边一张卡：上一样收掉 */
const picked = (list: Element, b: HTMLElement) => {
  strike();
  offer();
  mark(list.children, b);
  /* 横着滑的那一排：点中的整张露出来 */
  const { left, right } = b.getBoundingClientRect(),
    r = list.getBoundingClientRect(),
    by = right > r.right - 24 ? right - r.right + 24 : left < r.left + 24 ? left - r.left - 24 : 0;
  if (by && list.scrollWidth > list.clientWidth + 1)
    list.scrollBy({ left: by, behavior: calm ? "auto" : "smooth" });
};

/* ---------- 四页 ---------- */
/** 一页：纸只搭一次；open 是翻到它，窗里开演；first 是翻过来之前先备好哪一处 */
type Page = {
  name: string;
  make(): HTMLElement[];
  open(): void;
  first(): { doc: Doc; eye: number[] };
  /** 窗变大变小了，镜头重新摆 */ aim(): void;
};
/** 上一次往哪边翻的 */
let way = 1;
/** 窗里的换好了，再去备下一页的：往哪边翻过来，多半接着往哪边翻 */
const next = () => ahead((PAGES[about.page + way] ?? PAGES[about.page - way]).first);

const CLOSE: View = [
  [0.95, 0.95, 1.95],
  [0.35, 0.06, 0.25],
];
/** 手写的连笔。照着写的先后，一笔写出来，见 about.css */
const LOGO = `<svg viewBox="${MURMUR.box}" role="img" aria-label="Murmur"><path d="${MURMUR.d}" pathLength="1" stroke-width="${PEN}"/></svg>`;
const intro: Page = {
  name: "介绍",
  make: () => [
    el("h1", "", (lang === "zh" ? "<em>茸茸</em>" : "") + LOGO),
    el(
      "p",
      "lead",
      lang === "zh"
        ? phrases("可交互的风格化渲染原型，") +
            "<br>" +
            phrases("草地、植被、建筑、天气和昼夜，都由参数和程序生成～")
        : "An interactive, stylized rendering prototype.<br>Grass, plants, buildings, weather and daylight, all grown from parameters and code~",
    ),
  ],
  open() {
    offer();
    put(own(), next);
    peer(back && lastView() ? back : CLOSE, jumping);
    /* 网页刚打开，窗还关着：开了再说，见 openWindow */
    if (!jumping) later(2400, coax);
  },
  first: () => ({ doc: own(), eye: CLOSE[0] }),
  aim: () => peer(back && lastView() ? back : CLOSE),
};

let scene = 0,
  /** 第几种样子，0 是招牌 */ take = 0;
const picks = SCENE_PICKS.map(({ id }) => sceneOf(id)!),
  gallery = el("div", "shots scenes");
const showScene = (i: number, nth = 0) => {
  const s: Scene = picks[i];
  scene = i;
  take = nth;
  picked(gallery, gallery.children[i] as HTMLElement);
  const { doc, look } = s.take(nth);
  /* 先说换哪一处，再说镜头去哪：正备着的时候镜头等着，开场了一起走 */
  put(doc, () => {
    offer(
      "",
      el("b", "", s.name),
      again(() => showScene(i, take + 1)),
      act("打开", () => leave(() => (load(doc), visit(look))), true),
    );
    next();
  });
  peer(look);
};
/** 第 i 张点下去窗里要的那一处 */
const sceneAt = (i: number, nth = 0) => {
  const { doc, look } = picks[i].take(nth);
  return { doc, eye: fitted(look)[0] };
};
const scenes: Page = {
  name: "场景",
  make() {
    const images = pictures("about");
    for (const [i, s] of picks.entries()) {
      const b = button(
        "",
        `<img alt="" decoding="async" src="${images["scene/" + s.id] ?? ""}"><span>${SCENE_PICKS[i].name}</span>`,
        "",
        () => showScene(i, i === scene ? take + 1 : 0),
      );
      b.dataset.id = s.id;
      /* 光标停上去了，多半要点：先备着。没点就移开了，还是备下一页的 */
      b.addEventListener(
        "pointerenter",
        (e) => e.pointerType === "mouse" && i !== scene && ahead(() => sceneAt(i), 90),
      );
      b.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && i !== scene && next());
      gallery.append(b);
    }
    gallery.append(total(SCENES.length, "场景", () => leave(undefined, () => openBook("album"))));
    return [heading("场景"), gallery];
  },
  open: () => showScene(scene, take),
  first: () => sceneAt(scene, take),
  aim: () => peer(picks[scene].take(take).look),
};

let thing = 0,
  /** 第几个样子 */ nth = 0;
const wall = el("div", "shots things");
/** 每隔这么久自己换一个样子，毫秒 */
const PACE = 3400;
/** 第 n 个样子：有现成样式的轮着穿，没有的换种子。形状、颜色、料都跟着变 */
const looksOf = (i: number, n: number) => {
  const { id, hour } = THING_PICKS[i],
    styles = assetOf(id)!.styles ?? [],
    k = n % (styles.length + 1);
  return standing(id, 3 + n, k ? (styles[k - 1].values as Own) : undefined, hour);
};
const turnThing = () => {
  nth++;
  const { doc, owner } = looksOf(thing, nth);
  refoot(now.want, copy(doc));
  frame(owner, doc);
};
const showThing = (i: number) => {
  const a = assetOf(THING_PICKS[i].id)!;
  if (i !== thing) nth = 0;
  thing = i;
  picked(wall, wall.children[i] as HTMLElement);
  const { doc, owner } = looksOf(i, nth);
  put(doc, () => {
    let at = performance.now();
    const go = () => {
      at = performance.now();
      turnThing();
    };
    offer(
      "",
      el("b", "", a.name),
      again(go),
      act(
        "拿去摆",
        () =>
          leave(() => {
            enterMode("build");
            choose((a.group === "vine" ? "fence" : a.group) as Group, a.id);
          }),
        true,
      ),
    );
    next();
    if (calm) return;
    const tick = () => {
      if (performance.now() - at > PACE) go();
      later(200, tick);
    };
    later(2200, tick);
  });
  /* 先大致走到跟前，量准了再凑过去 */
  lens.look(...towards(THING_PICKS[i].far));
  frame(owner, doc);
};
const objects: Page = {
  name: "摆件",
  make() {
    const images = pictures("about");
    for (const [i, { id, name: own }] of THING_PICKS.entries()) {
      const { group } = assetOf(id)!,
        [, name] = GROUPS.find(([g]) => g === group || (group === "vine" && g === "fence"))!,
        b = button(
          "",
          `<img alt="" decoding="async" src="${images[id] ?? ""}"><span>${own ?? name}</span>`,
          "",
          () => {
            if (i === thing) nth++;
            showThing(i);
          },
        );
      b.dataset.id = id;
      wall.append(b);
    }
    wall.append(total(ASSETS.length, "摆件", () => leave(undefined, () => enterMode("build"))));
    return [heading("摆件"), wall];
  },
  open: () => showThing(thing),
  first: () => ({ doc: looksOf(thing, nth).doc, eye: towards(THING_PICKS[thing].far)[0] }),
  aim() {
    const { doc, owner } = looksOf(thing, nth);
    frame(owner, doc);
  },
};

let tech: Show = SHOWS[0];
const rows = el("div", "tech"),
  /** 小屏上五样排成一行，只写点中的那句 */ hint = el("p", "hint");
const showTech = (s: Show) => {
  tech = s;
  picked(rows, rows.querySelector(`[data-id="${s.id}"]`)!);
  hint.textContent = s.how;
  s.run();
};
const technics: Page = {
  name: "技术",
  make() {
    for (const s of SHOWS) {
      const b = button("", `<i>${marks[s.id]}</i><b>${named("技术", s.name)}</b><p>${s.how}</p>`, "", () =>
        showTech(s),
      );
      b.dataset.id = s.id;
      rows.append(b);
    }
    return [heading("技术"), rows, hint];
  },
  open: () => showTech(tech),
  first: () => ({ doc: techDoc(), eye: techView()[0] }),
  aim: () => showTech(tech),
};
const PAGES = [intro, scenes, objects, technics];

/* ---------- 翻页 ---------- */
const papers = new Map<Page, HTMLElement>(),
  paperOf = (p: Page) => {
    let e = papers.get(p);
    if (!e) {
      papers.set(p, (e = el("section", "page")));
      e.dataset.page = String(PAGES.indexOf(p));
      e.append(...p.make());
      e.inert = true;
      sheets.append(e);
    }
    return e;
  };
const arrow = (d: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const prevB = button("arrow", arrow("M14.500 5.500 8 12l6.500 6.500"), "上一页", () => flip(about.page - 1)),
  nextB = button("arrow", arrow("M9.500 5.500 16 12l-6.500 6.500"), "下一页", () => flip(about.page + 1));
let jumping = false;
/** 纸上的字当场换，窗里的备好了再换。wait：纸还没铺过来，字晚一点出来 */
const flip = (n: number, wait = 0) => {
  if (n < 0 || n >= PAGES.length) return;
  way = n < about.page ? -1 : 1;
  const old = sheets.querySelector<HTMLElement>(".page.on"),
    page = paperOf(PAGES[n]);
  about.page = n;
  if (old && old !== page) {
    old.classList.remove("on");
    old.inert = true;
    if (!calm && !wait)
      old.animate(
        [
          { opacity: 1, visibility: "visible", translate: "0" },
          { opacity: 0, visibility: "visible", translate: `${way * -26}px` },
        ],
        { duration: 130, easing: "ease-in" },
      );
  }
  /* 连笔等字滑进来再下笔 */
  page.style.setProperty("--wait", (wait || 60) + 160 + "ms");
  page.classList.add("on");
  page.inert = false;
  /*
   * 一张张地进来，不挪它们外面那一层：小屏上“共多少种”是照着整页定位的，外面一挪它就跟错了人。
   * 卡片往上冒，不横着走：横着滑的那一排会去追正在挪的卡片
   */
  if (old !== page)
    [...page.children]
      .flatMap((e) => (e.matches(".shots, .tech") ? [...e.children] : e))
      .forEach((e, i) =>
        play(
          e,
          { translate: e.parentElement!.matches(".shots") ? "0 22px" : `${way * 34}px 0`, opacity: 0 },
          {},
          "soft",
          (wait || 60) + Math.min(i * 28, 280),
        ),
      );
  [...dots.children].forEach((b, i) => b.setAttribute("aria-current", String(i === n)));
  prevB.disabled = n === 0;
  nextB.disabled = n === PAGES.length - 1;
  strike();
  if (n !== 3) leaveTech();
  PAGES[n].open();
  /* 下一页的纸也先搭好，图先解开 */
  later(400, () => {
    const p = PAGES[n + 1];
    if (p) for (const i of paperOf(p).querySelectorAll("img")) i.decode().catch(() => {});
  });
};

/* ---------- 打开、关上 ---------- */
/** 打开之前看的是哪儿、走到了几点，关上还是那样 */
let back: View | undefined,
  hour = 0;
/** 他自己的那一处，停在打开简介的那一刻。时间自己走着的时候，场景里记的只是从几点开始 */
const own = () => {
  const d = copy(session.doc);
  if (!d.day.plain) d.day.time = hour;
  return d;
};
/** 把他自己的那一处放回台上，时间从刚才那一刻接着走 */
const goBack = () => {
  restart();
  show(own(), "go");
  if (back) lens.look(...back);
  const wait = () => {
    if (about.on) return;
    if (pending.on || clock.walking) return void requestAnimationFrame(wait);
    settleAt(session.doc.day.time);
  };
  if (flow.on) wait();
};
/** jump：网页刚打开，直接就是窗，不用从整个画面收过来 */
export const openAbout = (jump = false) => {
  if (about.on) return;
  about.on = hold.on = flow.held = true;
  back = lens.view;
  hour = Math.round(clock.hour * 100) / 100;
  hush();
  enterMode("play");
  body.classList.add("about", "bare");
  /* 刚关上又打开：关到一半的记号要擦掉，不然纸上的字一直是藏着的 */
  box.classList.remove("off");
  box.classList.add("on");
  if (!jump) {
    rise(false);
    settle();
  }
  jumping = jump;
  /* 先量好窗有多大，镜头要照着它摆 */
  cut();
  swing(1, jump);
  const wait = jump ? 0 : 430;
  sheets.querySelector(".page.on")?.classList.remove("on");
  flip(0, wait);
  jumping = false;
  play(foot, { translate: "0 30px", opacity: 0 }, {}, "soft", wait + 220);
  if (!jump) play(pane, { opacity: 0 }, {}, "soft", wait);
};
/** then：关上以后接着做的事（打开那处场景、拿起那样东西）；after：自己的那一处也放回去，再去别的地方 */
const leave = (then?: () => void, after?: () => void) => {
  if (!about.on) return;
  about.on = hold.on = false;
  strike();
  leaveTech();
  forgetAll();
  flow.held = false;
  keep(".about", true);
  body.classList.remove("about", "bare");
  box.classList.add("off");
  if (then) then();
  else goBack();
  if (mode.now === "build" && !then) enterMode("play");
  onLeave.arrive();
  if (after) setTimeout(after, calm ? 0 : 620);
  swing(0, calm, () => box.classList.remove("on", "off"));
};
let /** 窗还关着 */ shut = false,
  /** 窗还没开就按了“进入”：剩下的不备了，一开窗就进去 */ eager = false;
export const closeAbout = () => {
  if (!shut) return leave();
  eager = true;
  rehearsal.enough();
};
/** 头一回来：纸和字先给人看，窗先关着，里面一条进度条；往后要用的都备好了再打开 */
export const shutWindow = () => {
  shut = true;
  dress(shutter, 170, 7);
  pane.append(shutter);
  window.first?.hand(shutter);
};
export const openWindow = () => {
  if (!shut) return;
  shut = false;
  if (eager) {
    eager = false;
    shutter.remove();
    return leave();
  }
  shutter.classList.add("gone");
  setTimeout(() => shutter.remove(), 1200);
  if (about.on && about.page === 0) later(4200, coax);
};

export const mountAbout = () => {
  PAGES.forEach(({ name }, i) => dots.append(button("", "<i></i>", name, () => flip(i))));
  foot.append(prevB, dots, nextB, button("enter", "进入", "", closeAbout));
  dress(paper, 190, 11);
  leaf.append(sheets, foot);
  box.append(paper, leaf, pane);
  body.append(box);
  mountWindow();
  let resizing = 0;
  addEventListener("resize", () => {
    if (!about.on) return;
    cut();
    clearTimeout(resizing);
    resizing = window.setTimeout(() => about.on && !his.view && PAGES[about.page].aim(), 260);
  });
  addEventListener(
    "keydown",
    (e) => {
      if (!about.on) return;
      const inside = (e.target as Element).closest?.("[role=slider]");
      /* 停在线框那条线上，左右键归它 */
      if (inside && e.key.startsWith("Arrow")) return;
      /* 别的快捷键这时候都不管用 */
      e.stopImmediatePropagation();
      if (e.key === "Escape") closeAbout();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        flip(about.page + (e.key === "ArrowRight" ? 1 : -1));
      } else if (e.key === "Tab") {
        const all = [...box.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter(
            (b) => b.checkVisibility({ visibilityProperty: true }) && !b.closest("[inert]"),
          ),
          i = all.indexOf(document.activeElement as HTMLElement);
        body.classList.add("tabbing");
        e.preventDefault();
        all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      }
    },
    true,
  );
};
