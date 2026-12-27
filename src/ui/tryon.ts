/** 划过就先换上看看，移开复原，点了才算。只有鼠标、触控板有“划过” */
import type { Doc } from "../app/doc";
import { tryOff, tryOn } from "./session";

let timer = 0;
/** 光标停在 e 上，就照 make 改一份给人看 */
export const onTry = (e: HTMLElement, make: (d: Doc) => void) => {
  e.addEventListener("pointerenter", (q) => {
    if (q.pointerType !== "mouse" || q.buttons) return;
    clearTimeout(timer);
    /* 只是路过的不算，停一下才换 */
    timer = window.setTimeout(() => tryOn(make), 120);
  });
  e.addEventListener("pointerleave", () => {
    clearTimeout(timer);
    /* 挪到隔壁那一格：直接换成隔壁的，不先退回来 */
    timer = window.setTimeout(tryOff, 70);
  });
  e.addEventListener("pointerdown", () => clearTimeout(timer));
};
