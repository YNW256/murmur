/**
 * 手机、平板、手写笔上的一根手指：
 *   按在草上、东西上是手，划过去是摸（预览的时候）；
 *   按在天上、空白处是转镜头，左右转、上下俯仰，那里没有东西可摸；
 *   连点两下、第二下按住了拖，在哪儿都是转镜头。低头看满屏是草，没有天可拖的时候就用它。
 * 只连点两下、不拖，什么也不做：走过去、选东西要是也用它，就和转镜头抢同一个动作。
 * 两根手指归镜头管，见 engine/camera.ts 的 two。按下去那一刻就定好是哪一样，中途不变
 */
import { groundAt } from "../app/aim";
import { itemAt } from "../app/build";
import { lens, stage, toy } from "../app/world";
import { mode } from "./mode";
import { get } from "./session";

const cv = stage.canvas,
  /** 草坡上离镜头这么远的地，手摸不出动静，当成天，米 */ FAR = 14,
  /** 连点两下隔多久、差多远，毫秒、像素 */ TWICE = { ms: 320, px: 34 };
/** 当手用的那根手指，和它最近一次在哪 */
let palm: PointerEvent | undefined,
  /** 按在哪、几时按的、是不是连着的第二下 */
  down: { id: number; x: number; y: number; t: number; again: boolean } | undefined,
  tap = { x: 0, y: 0, t: -1e9 };
/** 刚才是手指点的。浏览器随后补发的双击不用再理 */
export const tapped = { at: -1e9 };

const near = (e: PointerEvent, p: { x: number; y: number }, r: number) =>
  Math.hypot(e.clientX - p.x, e.clientY - p.y) < r;
const rest = () => {
  palm = undefined;
  toy.palm = undefined;
  toy.letGo();
};
/** 指着天，或者远到摸不着的地方。树冠背后是天，可那是树 */
const airy = (x: number, y: number) => {
  const g = groundAt(x, y),
    { position: c } = stage.camera;
  return (!g || Math.hypot(g.x - c.x, g.z - c.z) > FAR) && !itemAt(x, y);
};
const press = (e: PointerEvent) => {
  if (e.pointerType === "mouse") return false;
  /* 第二根手指放上来：手收回来，两根都交给镜头 */
  if (palm) {
    const first = palm;
    rest();
    lens.adopt(first);
    return false;
  }
  const again = e.timeStamp - tap.t < TWICE.ms && near(e, tap, TWICE.px);
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, again };
  if (again || airy(e.clientX, e.clientY)) {
    lens.spin(e, again ? 3 : 0);
    return true;
  }
  /* 编辑的时候、关了“手触摸草”的时候：一根手指还是平移 */
  if (mode.now !== "play" || !get("touch.hand")) return false;
  palm = e;
  toy.palm = e.pointerId;
  cv.setPointerCapture(e.pointerId);
  toy.pet(e.clientX, e.clientY);
  return true;
};
const lift = (e: PointerEvent) => {
  if (e.pointerId === palm?.pointerId) rest();
  if (e.pointerId !== down?.id) return;
  const d = down;
  down = undefined;
  if (e.type !== "pointerup" || e.timeStamp - d.t > 300 || !near(e, d, 10)) {
    tap.t = -1e9;
    return;
  }
  tapped.at = performance.now();
  tap = { x: e.clientX, y: e.clientY, t: d.again ? -1e9 : e.timeStamp };
};
export const mountPetting = () => {
  /* 排在球后面：按在球上是拿球。拿着画笔、摆件的时候，它们排在更前头 */
  lens.claims.push(press);
  cv.addEventListener("pointermove", (e) => {
    if (e.pointerId === palm?.pointerId) palm = e;
  });
  for (const n of ["pointerup", "pointercancel"] as const) cv.addEventListener(n, lift);
  /*
   * 手机浏览器自己的那一套（长按出放大镜、连点两下选字）全拦掉，不然画面会整个被选中。
   * 拦了以后它也不会替我们把输入框的焦点收走，要自己收，不然键盘一直开着
   */
  cv.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      const at = document.activeElement;
      if (at instanceof HTMLInputElement) at.blur();
    },
    { passive: false },
  );
};
