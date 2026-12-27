/**
 * 调试用的两样：线框、远近分级。盖在自己这处场景上，照样能转镜头、换时间、摆东西。
 * 开关在性能面板的第二段里（gauge.ts）；面板收走、简介打开的时候自己关掉。画法见 engine/xray.ts
 */
import { meadow, stage, xray } from "../app/world";
import { tween } from "../engine/motion/tween";
import type { XrayKind } from "../engine/xray";

let now: XrayKind | undefined,
  /** 露出来几成 */ veil = 0,
  stop = () => {},
  asking = 0;
const lay = (k: number, kind: XrayKind) => {
  veil = xray.shown = k;
  if (kind === "level") meadow.tint = k;
  stage.requestRender();
};
/** 线框要一张纸垫着，就是界面这一刻的纸 */
const paper = () =>
  xray.paper.set(getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#fbfdff");
const open = (kind: XrayKind) => {
  paper();
  Object.assign(xray.cut, { left: 0, right: 1e5 });
  xray.open(kind);
  /* 着色器在后台编，这时候台上照旧，备好了再露出来 */
  const ask = () => {
    if (now !== kind) return;
    if (xray.ready) return void (stop = tween(280, (t) => lay(t, kind)));
    stage.requestRender();
    asking = window.setTimeout(ask, 30);
  };
  ask();
};
export const debug = {
  get kind() {
    return now;
  },
  /** 换成哪一样。空的就是都不要；jump 是当场收掉 */
  show(kind?: XrayKind, jump = false) {
    if (kind === now) return;
    const was = now,
      from = veil;
    now = kind;
    stop();
    clearTimeout(asking);
    const next = () => {
      xray.close();
      if (now) open(now);
    };
    if (!was) return next();
    if (jump || !from) {
      lay(0, was);
      return next();
    }
    stop = tween(200, (t) => lay(from * (1 - t), was), next);
  },
  /** 纸的颜色跟着时辰走 */ paper,
  /** 近、中、远、最远各画着多少个面 */ tally: () => xray.tally(),
};
