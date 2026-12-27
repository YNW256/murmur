/** 左下角的几个小按钮：时间和天气、一小块还是一大片、从哪看。纯符号，预览和编辑时都在同一个地方 */
import { named } from "./lang/lang";
import { clock } from "../app/light";
import { placedIn } from "../app/order";
import { stage } from "../app/world";
import { play } from "../engine/motion/tween";
import { icons, scenes } from "./art/icons";
import { sizes, skies, view, type Sky } from "./art/signs";
import { weathers } from "./art/studio";
import { fmt } from "./clock";
import { doze, newClock } from "./clocks";
import { $, button, el } from "./dom";
import { fold, panel } from "./panel";
import { follow, get, isWide, session, set, setAll } from "./session";
import { toast } from "./toast";
import { makeBlob } from "./tray";
import { look, onView, viewOn, viewsNow } from "./views";

export const quick = $("#quick");

/* ---------- 按一下冒出来的小片 ---------- */
type Pop = {
  b: HTMLElement;
  e: HTMLElement;
  /** 冒出来、收起来时各要做的 */ wake?(): void;
  shut?(): void;
};
let shown: Pop | undefined;
/** 小片缩回去要多久，毫秒 */
const GONE = 420;
export const closePop = () => {
  if (!shown) return;
  const { b, e, shut } = shown;
  shown = undefined;
  e.classList.remove("on");
  e.inert = true;
  shut?.();
  /* 缩回去以后整个拿掉：里面五百来个零件，留着的话时辰每变一下都要跟着重算 */
  setTimeout(() => (e.hidden = shown?.e !== e), GONE);
  b.setAttribute("aria-expanded", "false");
  play(b.firstElementChild!, { scale: 0.8 }, {}, "pop", 120);
};
const togglePop = (p: Pop) => {
  const again = shown === p;
  closePop();
  if (again) return;
  /* 窄窗口里和面板轮着用 */
  if ((!panel.side || panel.lip) && panel.stop !== "min") fold(true);
  shown = p;
  p.e.hidden = false;
  /* 先让它在缩着的样子里待一下，长开的动画才有起点 */
  void p.e.offsetWidth;
  p.wake?.();
  p.e.style.setProperty("--from", p.b.offsetLeft + p.b.offsetWidth / 2 + "px");
  p.e.classList.add("on");
  p.e.inert = false;
  p.b.setAttribute("aria-expanded", "true");
};
const pop = (b: HTMLElement, cls: string): Pop => {
  const e = el("div", "perch " + cls),
    p: Pop = { b, e };
  e.inert = e.hidden = true;
  b.setAttribute("aria-expanded", "false");
  b.addEventListener("click", () => togglePop(p));
  quick.append(e);
  return p;
};
/** 变了才写：没变也写，浏览器照样要重算样式 */
const say = (e: Element, name: string, on: boolean) => {
  if (e.getAttribute(name) !== String(on)) e.setAttribute(name, String(on));
};
const sign = (html: string, tip: string, fn?: () => void) => {
  const b = button("", html, tip, fn);
  b.dataset.tip = tip;
  return b;
};

/* ---------- 天气 ---------- */
type Kind = { id: string; name: string; on: () => boolean; pick: () => Record<string, unknown> };
const num = (path: string) => get<number>(path),
  /** 晴、雨、飘雪：总有一样，换着来 */
  AIRS: Kind[] = [
    {
      id: "clear",
      name: "晴",
      on: () => num("weather.rain") < 0.02 && num("weather.snow") < 0.02,
      pick: () => ({ "weather.rain": 0, "weather.snow": 0 }),
    },
    {
      id: "rain",
      name: "雨",
      on: () => num("weather.rain") >= 0.02,
      pick: () => ({ "weather.rain": 0.6, "weather.snow": 0 }),
    },
    {
      id: "snow",
      name: "飘雪",
      on: () => num("weather.snow") >= 0.02,
      pick: () => ({ "weather.rain": 0, "weather.snow": 0.6 }),
    },
  ],
  /** 秋意、积雪：可有可无，再点一下就关；两样不同时有 */
  SEASONS: Kind[] = [
    {
      id: "autumn",
      name: "秋意",
      on: () => num("look.autumn") > 0.2,
      pick: () => (num("look.autumn") > 0.2 ? { "look.autumn": 0 } : { "look.autumn": 0.85, "look.snow": 0 }),
    },
    {
      id: "white",
      name: "积雪",
      on: () => num("look.snow") > 0.2,
      pick: () => (num("look.snow") > 0.2 ? { "look.snow": 0 } : { "look.snow": 0.8, "look.autumn": 0 }),
    },
  ];
/** 这一刻的天，按钮上画的就是它 */
const skyNow = (): Sky => {
  if (num("weather.rain") >= 0.02) return "rain";
  if (num("weather.snow") >= 0.02) return "snow";
  const h = session.doc.day.plain ? 10 : clock.hour;
  if (h < 5 || h > 19.2) return "night";
  return h < 7 || h > 16.8 ? "low" : "day";
};

export const mountQuick = () => {
  /* 时间和天气 */
  const sky = sign("<i></i>", "时间和天气"),
    face = sky.firstElementChild as HTMLElement,
    p = pop(sky, "skies"),
    dial = newClock(),
    row = el("div", "weather"),
    cell = (s: Kind, mark = "") => {
      const b = button("", weathers[s.id] + mark + `<span>${named("小窗", s.name)}</span>`, "", () => {
        setAll(s.pick());
        play(b.firstElementChild!, { scale: 0.8 });
      });
      b.dataset.sky = s.id;
      return b;
    },
    airs = el("div", "airs"),
    seasons = el("div", "seasons"),
    airB = AIRS.map((s) => cell(s)),
    seasonB = SEASONS.map((s) => cell(s, `<i>${icons.tick}</i>`)),
    airOn = () => AIRS.findIndex((s) => s.on()),
    fade = makeBlob(() => airB[airOn()]);
  airs.setAttribute("role", "radiogroup");
  airs.setAttribute("aria-label", "天气");
  for (const b of airB) b.setAttribute("role", "radio");
  airs.append(fade.blob, ...airB);
  seasons.append(...seasonB);
  row.append(airs, seasons);
  p.e.append(dial.el, row);
  new ResizeObserver(() => fade.slide(true)).observe(airs);
  p.wake = () => doze(dial, false);
  p.shut = () => doze(dial, true);
  p.shut();
  let air = -1;
  const tell = () => {
    const now = skyNow();
    if (face.dataset.id !== now) {
      const first = !face.dataset.id;
      face.dataset.id = now;
      face.innerHTML = skies[now];
      if (!first) play(face.firstElementChild!, { scale: 0.4, rotate: "-40deg" });
    }
    const tip = session.doc.day.plain ? "时间和天气" : "时间和天气  " + fmt(Math.floor(clock.hour * 6) / 6);
    if (sky.dataset.tip !== tip) sky.dataset.tip = tip;
    airB.forEach((b, i) => say(b, "aria-checked", AIRS[i].on()));
    seasonB.forEach((b, i) => say(b, "aria-pressed", SEASONS[i].on()));
    /* 时间走着的时候每帧都到这里。量一次位置，整页都要重新排一遍，所以换了一样才量 */
    if (air === (air = airOn())) return;
    fade.slide();
  };
  clock.onHour.add(tell);
  follow.always.add(tell);

  /* 一小块、一大片：两个符号并排，亮着的是现在这样 */
  const sizeBox = el("div", "sizes"),
    pickSize = (size: "plot" | "meadow") => () => {
      if (get("area.size") === size) return;
      set("area.size", size);
      if (size === "meadow") return;
      /* 摆在一小块外面的先收起来了，说一声，免得以为没了 */
      const all = session.doc.paint.strokes.split(";").filter((s) => s[0] === "@").length,
        away = all - placedIn(session.doc).length;
      if (away > 0) toast("tick", `已收起外面的 ${away} 件`);
    },
    small = sign(sizes.plot, "一小块", pickSize("plot")),
    large = sign(sizes.meadow, "一大片", pickSize("meadow")),
    { blob, slide } = makeBlob(() => (isWide() ? large : small));
  sizeBox.setAttribute("role", "radiogroup");
  sizeBox.setAttribute("aria-label", "草地大小");
  for (const b of [small, large]) b.setAttribute("role", "radio");
  sizeBox.append(blob, small, large);
  let wide: boolean | undefined;
  const tellSize = () => {
    if (wide === (wide = isWide())) return;
    say(small, "aria-checked", !wide);
    say(large, "aria-checked", wide);
    slide();
  };
  follow.always.add(tellSize);

  /* 从哪看 */
  const eye = sign(view, "视角"),
    angles = pop(eye, "angles"),
    markAngle = (name?: string) => {
      for (const b of angles.e.querySelectorAll<HTMLElement>("[data-view]"))
        b.setAttribute("aria-pressed", String(b.dataset.view === name));
    };
  let laid: boolean | undefined;
  const layAngles = () => {
    if (laid === isWide()) return;
    laid = isWide();
    angles.e.replaceChildren(
      ...viewsNow().map(([key, name]) => {
        const b = button("", scenes[key] + `<span>${name}</span>`, "", () => {
          look(key);
          play(b.querySelector("svg")!, { scale: 0.7, rotate: "-10deg" });
        });
        b.dataset.view = key;
        return b;
      }),
    );
    markAngle(viewOn());
  };
  onView.add(markAngle);
  follow.always.add(layAngles);
  quick.prepend(sky, sizeBox, eye);
  new ResizeObserver(() => slide(true)).observe(sizeBox);
  slide(true);

  /* 在画面上按下去：看别的去了，收起来 */
  stage.canvas.addEventListener("pointerdown", closePop);
  addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !shown) return;
      e.stopImmediatePropagation();
      closePop();
    },
    true,
  );
};
