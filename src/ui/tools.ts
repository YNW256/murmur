import { origin, same } from "../app/doc";
import { play } from "../engine/motion/tween";
import { help } from "./art/guide";
import { icons } from "./art/icons";
import { $, body, button, el } from "./dom";
import { bare } from "./panel";
import { differences } from "./retell";
import { canStep, follow, load, session, step } from "./session";
import { toast } from "./toast";

/* 左上角：平时只有一个问号；撤销、重做、全部放回，在编辑，或者开着设置的时候才出来 */
const tool = (icon: string, tip: string, fn?: () => void) => {
  const b = button("", icons[icon] ?? icon, tip.split("  ")[0], fn);
  b.dataset.tip = tip;
  /* 点过以后，提示先别挡着 */
  b.addEventListener("click", () => b.classList.add("hush"));
  b.addEventListener("pointerleave", () => b.classList.remove("hush"));
  return b;
};
const kick = (b: HTMLElement, deg: number) => play(b.firstElementChild!, { rotate: deg + "deg" });

const undoB = tool("undo", "撤销  ⌘Z", () => {
    step(-1);
    kick(undoB, -50);
  }),
  redoB = tool("redo", "重做  ⇧⌘Z", () => {
    step(1);
    kick(redoB, 50);
  }),
  homeB = tool("home", "全部重置", () => {
    const n = differences(session.doc, origin).length;
    load(origin);
    kick(homeB, 360);
    toast("home", `已重置 ${n} 项`);
  });
/** 操作卡，点了做什么由 howto.ts 接上 */
export const helpB = tool(help, "操作  ?");
helpB.classList.add("help");
export const others = el("div", "others");
export const toolButtons = [helpB, undoB, redoB, homeB];

export const mountTools = () => {
  others.append(undoB, redoB, homeB);
  $("#tools").append(helpB, others);
  follow.always.add(() => {
    undoB.disabled = !canStep(-1);
    redoB.disabled = !canStep(1);
    homeB.disabled = same(session.doc, origin);
  });

  addEventListener("keydown", (e) => {
    if ((e.target as Element).matches?.("input:not([type=range]):not([type=color])")) return;
    const k = e.key.toLowerCase(),
      mod = e.metaKey || e.ctrlKey;
    if (mod && k === "z") {
      e.preventDefault();
      /* 手里正拖着、画着：这一下还没记账，先不撤，不然松手又都回来了 */
      if (body.classList.contains("drawing") || body.classList.contains("gripping")) return;
      (e.shiftKey ? redoB : undoB).click();
    } else if (!mod && k === "h" && !e.repeat) bare(!body.classList.contains("bare"));
    else if (k === "escape" && body.classList.contains("bare")) {
      e.stopImmediatePropagation();
      bare(false);
    }
  });
  addEventListener("keydown", (e) => body.classList.toggle("tabbing", e.key === "Tab"), true);
  addEventListener("pointerdown", () => body.classList.remove("tabbing"), true);
};
