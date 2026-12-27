/**
 * 每颗按钮是做什么的：头一回进来，旁边各冒出一个名字，按“知道啦”以后不再自己出来。
 * 想再看，把光标停在左上角的问号上。手机上没有悬停，不做这个。
 */
import { about } from "./about";
import { body, button, el } from "./dom";
import { mode } from "./mode";
import { onFold, panel } from "./panel";
import { keep, read } from "./store";
import { helpB } from "./tools";

/** 哪一颗、叫什么、名字离它多远（挨得近的错开，不叠在一起） */
const NAMES: [target: string, name: string, far?: boolean][] = [
  [".help", "操作"],
  ["#side button:nth-of-type(1)", "预设", true],
  ["#side button:nth-of-type(2)", "设置"],
  ["#quick > button:first-of-type", "时间天气", true],
  [".sizes", "草地大小"],
  ["#quick > button:last-of-type", "视角", true],
];
const box = el("div"),
  ok = button("ok", "知道啦", "", () => shut(true));
box.id = "labels";
box.inert = true;
let on: "" | "first" | "hover" = "",
  timer = 0;

const lay = () => {
  box.replaceChildren();
  let n = 0;
  for (const [target, name, far] of NAMES) {
    const e = document.querySelector<HTMLElement>(target);
    /* 光标就在问号上，它自己的提示已经出来了 */
    if (!e?.offsetParent || (on === "hover" && e === helpB)) continue;
    const r = e.getBoundingClientRect(),
      above = r.top > innerHeight / 2,
      tag = el("span", above ? "above" : "", `<b>${name}</b><i></i>`);
    tag.classList.toggle("far", !!far);
    tag.style.left = (r.left + r.width / 2).toFixed(1) + "px";
    if (above) tag.style.bottom = (innerHeight - r.top + 4).toFixed(1) + "px";
    else tag.style.top = (r.bottom + 4).toFixed(1) + "px";
    tag.style.setProperty("--late", n++ * 45 + "ms");
    box.append(tag);
    /* 贴着边的往里收，那根细线还指着按钮 */
    const b = tag.firstElementChild as HTMLElement,
      half = b.offsetWidth / 2,
      x = r.left + r.width / 2,
      push = Math.max(10 + half - x, 0) + Math.min(innerWidth - 10 - half - x, 0);
    b.style.translate = push.toFixed(1) + "px 0";
  }
  if (on === "first") box.append(ok);
};
/** 现在画面上是不是干干净净的预览 */
const plain = () =>
  mode.now === "play" &&
  panel.stop === "min" &&
  !panel.lip &&
  !about.on &&
  !["bare", "drawing"].some((c) => body.classList.contains(c));
const open = (how: "first" | "hover") => {
  if (on || !plain()) return;
  on = how;
  lay();
  box.inert = false;
  box.classList.toggle("wait", how === "first");
  box.classList.add("on");
};
const shut = (known = false) => {
  clearTimeout(timer);
  if (!on) return;
  if (known) keep(".named", true);
  on = "";
  box.inert = true;
  box.classList.remove("on");
};
/** 头一回：等界面都落稳了再出来 */
export const firstLabels = (late = 1500) => {
  if (read(".named", false) || matchMedia("(hover: none)").matches) return;
  clearTimeout(timer);
  timer = window.setTimeout(() => open("first"), late);
};
export const mountLabels = () => {
  body.append(box);
  helpB.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || on) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => open("hover"), 260);
  });
  helpB.addEventListener("pointerleave", () => {
    if (on !== "first") shut();
  });
  helpB.addEventListener("click", () => shut(on === "first"));
  /* 别的东西出来了（进编辑、开设置、藏界面），名字就让开；已经在用了，也算知道了 */
  new MutationObserver(() => {
    if (on && !plain()) shut(on === "first");
  }).observe(body, { attributes: true, attributeFilter: ["class", "data-state"] });
  onFold.add(() => on && !plain() && shut(on === "first"));
  addEventListener("resize", () => on && lay());
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && on === "first") {
      e.stopImmediatePropagation();
      shut(true);
    }
  });
};
