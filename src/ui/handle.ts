/** 选中一件以后的那排按钮放在哪：不压着它自己。先看头顶，再看脚下，再看旁边 */
import * as T from "three";
import { stage, things } from "../app/world";
import { calm } from "../engine/motion/tween";
import { $, body, clamp } from "./dom";
import { GRIP, gripSpots } from "./grips";
import { clear, panel, room, topAt } from "./panel";

type Side = "over" | "under" | "beside";
const handle = $("#handle"),
  /** 和它隔开多远 */ GAP = 14,
  P = new T.Vector3();
let side: Side = "over",
  was: { owner: string; tuning: boolean; x: number; y: number } | undefined;

/** 整件在屏幕上从哪到哪 */
export const extent = (owner: string) => {
  const r = stage.box,
    e = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
  for (const q of things.outline(owner)) {
    P.copy(q).project(stage.camera);
    const x = r.left + ((P.x + 1) / 2) * r.width,
      y = r.top + ((1 - P.y) / 2) * r.height;
    e.left = Math.min(e.left, x);
    e.right = Math.max(e.right, x);
    e.top = Math.min(e.top, y);
    e.bottom = Math.max(e.bottom, y);
  }
  return e.right < e.left ? undefined : e;
};
/** 摆到 owner 跟前。mid 是按钮左右对着它的哪一点（地上的） */
export const standBy = (owner: string, [mx, mz]: [number, number]) => {
  const e = extent(owner);
  if (!e) return;
  const bar = handle.firstElementChild as HTMLElement,
    [w, h] = [bar.offsetWidth, bar.offsetHeight],
    see = clear(),
    r = stage.box,
    /* 头顶、脚边的圆钮也算它的一部分，按钮不压着它们 */
    dots = Object.values(gripSpots()),
    head = Math.min(e.top, ...dots.map((q) => q.y - GRIP)),
    foot = Math.max(e.bottom, ...dots.map((q) => q.y + GRIP)),
    x0 = r.left + ((P.set(mx, 0, mz).project(stage.camera).x + 1) / 2) * r.width,
    half = w / 2 + 8,
    x = clamp(x0, half, room().w - half),
    /* 不能钻到顶上那三组按钮底下 */
    under = (at: number) => topAt(at - w / 2, at + w / 2) + h,
    ceiling = under(x),
    floor = see.y + see.bottom - h - 6,
    left = Math.min(e.left, ...dots.map((q) => q.x - GRIP)),
    right = Math.max(e.right, ...dots.map((q) => q.x + GRIP)),
    besideX = right + GAP + half + w / 2 < room().w ? right + GAP + w / 2 : left - GAP - w / 2,
    /** 每种放法：按钮底边（under 是顶边）在哪，放不放得下 */
    spots: Record<Side, { x: number; y: number; fits: boolean }> = {
      over: { x, y: head - GAP, fits: head - GAP >= ceiling },
      under: { x, y: foot + GAP, fits: foot + GAP <= floor },
      beside: {
        x: besideX,
        y: clamp((e.top + e.bottom + h) / 2, under(besideX), floor + h),
        fits: right + GAP + half + w / 2 < room().w || left - GAP - half - w / 2 > 0,
      },
    },
    atTop = (x: number) => {
      const y = under(x),
        dot = dots.find((q) => Math.abs(q.x - x) < w / 2 + GRIP && q.y + GRIP > y - h && q.y - GRIP < y);
      if (!dot) return { x, y };
      const far = w / 2 + GRIP + 6,
        to = dot.x + far + half - w / 2 < room().w ? dot.x + far : dot.x - far;
      return { x: to, y: under(to) };
    },
    /* 正在细调：多半盯着屋顶，放脚下 */
    tuning = panel.stop !== "min",
    order: Side[] = tuning ? ["under", "beside", "over"] : ["over", "under", "beside"],
    /* 原来那边还放得下就不换，免得转镜头时跳来跳去。面板一开一收，再重新挑一次 */
    stay = was?.owner === owner && was.tuning === tuning && spots[side].fits,
    next = stay ? side : (order.find((k) => spots[k].fits) ?? "over"),
    /* 哪边都放不下（凑得太近，满屏都是它）：贴着顶上，让开头顶那个圆钮 */
    at = spots[next].fits ? spots[next] : atTop(x),
    { y } = at;
  handle.classList.toggle("under", next === "under");
  handle.style.translate = `${at.x.toFixed(1)}px ${y.toFixed(1)}px`;
  /* 换了一边：从原来那儿滑过去 */
  if (was?.owner === owner && next !== side && !calm) {
    const up = (s: Side, v: number) => (s === "under" ? v + h : v);
    bar.animate(
      [
        { transform: `translate(${was.x - at.x}px, ${up(side, was.y) - up(next, y)}px)` },
        { transform: "translate(0, 0)" },
      ],
      { duration: 280, easing: "cubic-bezier(.3,.9,.3,1)" },
    );
  }
  side = next;
  was = { owner, tuning, x: at.x, y };
};
export const forget = () => {
  was = undefined;
};
/* 手指、鼠标正按着哪根滑块、哪块颜色：按钮先淡掉，别挡着正在变的地方 */
const busy = (on: boolean) => body.classList.toggle("tuning", on);
$("#list").addEventListener("pointerdown", (e) => {
  if ((e.target as Element).closest?.("input")) busy(true);
});
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => busy(false), true);
