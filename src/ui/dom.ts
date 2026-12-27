import { lang, localize, t } from "./lang/lang";

export const body = document.body;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as E;
export const el = <E extends HTMLElement = HTMLElement>(tag: string, cls = "", html = "") => {
  const e = document.createElement(tag) as E;
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  if (html && lang !== "zh") localize(e);
  return e;
};
/** 一个按钮。按钮上有字就不用给 label */
export const button = (cls: string, html: string, label = "", fn?: (e: MouseEvent) => void) => {
  const b = el<HTMLButtonElement>("button", cls, html);
  if (label) b.setAttribute("aria-label", t(label));
  if (fn) b.onclick = fn;
  return b;
};
/** 让图标自己的小动画放一遍 */
export const wiggle = (e: Element) => {
  e.classList.remove("go");
  void (e as HTMLElement).offsetWidth;
  e.classList.add("go");
  setTimeout(() => e.classList.remove("go"), 1200);
};
