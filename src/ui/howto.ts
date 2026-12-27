/** 操作卡：只画手里这种设备的几个手势。开着也能照样在草地上试，做对哪一样，哪一格就亮 */
import { lens, stage, toy } from "../app/world";
import { calm, play } from "../engine/motion/tween";
import { openAbout } from "./about";
import { guide, type Way } from "./art/guide";
import { icons } from "./art/icons";
import { MURMUR, PEN } from "./art/script";
import { body, button, el } from "./dom";
import { get, set } from "./session";
import { helpB } from "./tools";

type Cell = [id: keyof typeof guide, name: string, how: string];
const CELLS: Record<Way, Cell[]> = {
  pad: [
    ["touch", "摸草", "光标划过"],
    ["pan", "平移", "按住拖动"],
    ["turn", "旋转", "双指滑动"],
    ["zoom", "缩放", "双指捏合"],
  ],
  mouse: [
    ["touch", "摸草", "光标划过"],
    ["pan", "平移", "左键拖动"],
    ["turn", "旋转", "右键拖动"],
    ["zoom", "缩放", "滚动滚轮"],
  ],
  finger: [
    ["touch", "摸草", "一指划过"],
    ["pan", "平移", "两指拖动"],
    ["turn", "旋转", "两指扭转"],
    ["zoom", "缩放", "两指捏合"],
    ["tilt", "转镜头", "双击再拖"],
  ],
};
const WHEELS: [string, string][] = [
  ["auto", "自动识别"],
  ["pad", "触控板"],
  ["mouse", "鼠标"],
];
const logo = `<svg viewBox="${MURMUR.box}" aria-hidden="true"><path d="${MURMUR.d}" fill="none" stroke="currentColor" stroke-width="${PEN}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const card = el("div"),
  ways = el("div", "ways"),
  blob = el("i"),
  cells = el("div", "cells");
card.id = "howto";
card.tabIndex = -1;
card.setAttribute("role", "dialog");
card.setAttribute("aria-label", "操作");
const intro = button("intro", `<i class="pic">${logo}</i><b>项目简介</b>`, "", (e) => {
  e.stopPropagation();
  closeHowto();
  openAbout();
});
/** 手指碰过屏幕的就是手机、平板 */
let touching = matchMedia("(pointer: coarse)").matches,
  shown: Way | undefined,
  on = false;
const wayNow = (): Way => (touching ? "finger" : lens.device);

/** 换上现在这种设备的四格。换设备时一格一格翻过来 */
const deal = (anim: boolean) => {
  const way = wayNow(),
    list = CELLS[way];
  ways.hidden = way === "finger";
  for (const [i, b] of [...ways.querySelectorAll("button")].entries()) {
    const mine = WHEELS[i][0] === get("quality.wheel");
    b.setAttribute("aria-checked", String(mine));
    if (mine) blob.style.translate = i * 100 + "% 0";
  }
  if (way === shown) return;
  shown = way;
  /* 手机、平板是六格，三个一排：五样操作，最后一格是“项目简介”；别的是四格，“项目简介”单独一条 */
  cells.classList.toggle("six", way === "finger");
  cells.replaceChildren(
    ...list.map(([id, name, how]) => {
      const e = el(
        "div",
        "cell",
        `<i class="pic">${guide[id][way] ?? ""}</i><b>${name}</b><span>${how}</span><i class="ok">${icons.tick}</i>`,
      );
      e.dataset.id = id;
      return e;
    }),
  );
  intro.classList.toggle("cell", way === "finger");
  (way === "finger" ? cells : card).append(intro);
  if (anim) [...cells.children].forEach((e, i) => play(e, { opacity: 0, scale: 0.86 }, {}, "pop", i * 45));
};

/* ---------- 打开、收起 ---------- */
/** 做过多少了，攒够了才算会 */
let done: Record<string, number> = {},
  last: { x: number; z: number } | undefined;
export const isOpen = () => on;
export const openHowto = () => {
  if (on) return;
  on = true;
  done = {};
  last = undefined;
  shown = undefined;
  deal(false);
  helpB.setAttribute("aria-expanded", "true");
  helpB.classList.add("hush");
  const at = helpB.getBoundingClientRect();
  if (at.width) card.style.setProperty("--from", at.left + at.width / 2 - 14 + "px");
  card.getAnimations().forEach((a) => a.cancel());
  card.classList.add("on");
  card.focus({ preventScroll: true });
  play(card, { opacity: 0, scale: 0.5 }, {}, "pop");
  [...cells.children].forEach((e, i) => {
    play(e, { opacity: 0, translate: "0 22px" }, {}, "pop", 70 + i * 55);
    play(e.firstElementChild!, { scale: 0.8 }, {}, "pop", 110 + i * 55);
  });
};
export const closeHowto = () => {
  if (!on) return;
  on = false;
  helpB.setAttribute("aria-expanded", "false");
  if (card.contains(document.activeElement)) helpB.focus({ preventScroll: true });
  const away = () => !on && card.classList.remove("on");
  if (calm) return away();
  card.animate([{}, { opacity: 0, scale: 0.7 }], {
    duration: 150,
    easing: "ease-in",
    fill: "forwards",
  }).onfinish = away;
};
export const toggleHowto = () => (on ? closeHowto() : openHowto());

/** 做了一点。攒到 enough 才亮，碰一下不算 */
const did = (id: string, much: number, enough: number) => {
  if (!on) return;
  const was = done[id] ?? 0;
  done[id] = was + much;
  if (was >= enough || done[id] < enough) return;
  const e = cells.querySelector<HTMLElement>(`[data-id=${id}]`);
  if (!e) return;
  e.classList.add("did");
  play(e, { scale: 0.93 }, {}, "pop");
};

export const mountHowto = () => {
  ways.setAttribute("role", "radiogroup");
  ways.append(
    blob,
    ...WHEELS.map(([v, name]) => {
      const b = button("", name, "", (e) => {
        e.stopPropagation();
        set("quality.wheel", v);
        deal(true);
      });
      b.setAttribute("role", "radio");
      return b;
    }),
  );
  card.append(ways, cells, intro);
  body.append(card);
  helpB.setAttribute("aria-expanded", "false");
  helpB.addEventListener("click", toggleHowto);
  card.addEventListener("click", closeHowto);

  const enough = { pan: 12, turn: 12, tilt: 12, zoom: 3 };
  lens.onUse = (what) => did(what, 1, enough[what]);
  toy.onStroke = () => {
    const { x, z } = toy.hand;
    if (last) did("touch", Math.min(0.2, Math.hypot(x - last.x, z - last.z)), 0.8);
    last = { x, z };
  };
  lens.onDevice = () => on && deal(true);

  /* 在草地上拖、滑都不收，好照着试；只是点了一下别处，就是看完了。手机上等一等，看是不是双击 */
  let from: { x: number; y: number; t: number } | undefined,
    wait = 0;
  addEventListener(
    "pointerdown",
    (e) => {
      const finger = e.pointerType === "touch";
      if (finger !== touching && e.pointerType !== "pen") {
        touching = finger;
        if (on) deal(true);
      }
      clearTimeout(wait);
      from = undefined;
      if (!on || card.contains(e.target as Node) || (e.target as Element).closest?.(".help")) return;
      if (e.target !== stage.canvas) return closeHowto();
      if (!e.button) from = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    },
    true,
  );
  addEventListener("pointerup", (e) => {
    const f = from;
    from = undefined;
    if (!f || e.timeStamp - f.t > 300 || Math.hypot(e.clientX - f.x, e.clientY - f.y) > 6) return;
    wait = window.setTimeout(closeHowto, touching ? 420 : 0);
  });
  addEventListener(
    "keydown",
    (e) => {
      if ((e.target as Element).matches?.("input:not([type=range])")) return;
      if (e.key === "?") {
        e.preventDefault();
        toggleHowto();
      } else if (on && e.key === "Escape") {
        e.stopImmediatePropagation();
        closeHowto();
      }
    },
    true,
  );
};
