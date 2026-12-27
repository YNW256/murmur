/** 画画的状态：笔在不在手里、用什么画、多粗，还有按下、拖动、抬手 */
import * as T from "three";
import { groundAt } from "../app/aim";
import { beginStroke, cancelStroke, endStroke, isBrushing, strokeTo } from "../app/brush";
import { isBush, reachOf, type Bush } from "../app/bushes";
import { beginRow, cancelRow, endRow, isPlanting, rowTo } from "../app/plant";
import { lens, now, stage, toy } from "../app/world";
import { Ring } from "../engine/paint/ring";
import { sendTufts } from "../engine/paint/tufts-gpu";
import { decode, snap, toSegment, type Soft, type Tool } from "../engine/paint/strokes";
import { tools } from "./art/brush";
import { clamp } from "./dom";
import { set } from "./session";
import { keep, read } from "./store";
import { toast } from "./toast";

/** 托盘上的一格。有几样是同一格里再分的 */
export type Slot = "grass" | "soil" | "height" | "shade" | "flower" | "foliage" | "herb" | "shrub" | "eraser";
/** 手里拿的是什么：一种画法，或者一种灌木 */
export type Nib = Exclude<Tool, "thing"> | Bush;
export const FLAVOURS: Partial<Record<Slot, [Nib, string][]>> = {
  height: [
    ["tall", "长高"],
    ["short", "割短"],
  ],
  shade: [
    ["light", "画浅"],
    ["deep", "画深"],
  ],
  herb: [
    ["herb", "混着"],
    ["broad", "宽叶"],
    ["round", "圆叶"],
    ["bloom", "带小花"],
  ],
  flower: [
    ["mixed", "混着开"],
    ["white", "白花"],
    ["pink", "粉花"],
    ["yellow", "黄花"],
  ],
  shrub: [
    ["dense-bush", "密叶"],
    ["round-bush", "圆球"],
    ["flower-bush", "花灌木"],
    ["bushes", "混着"],
  ],
};
/** 光标圈的颜色 */
const INK: Record<Nib, string> = {
  grass: "#e9f7b0",
  soil: "#ffe3b8",
  tall: "#d9f59a",
  short: "#fff3c4",
  light: "#fbffd0",
  deep: "#a9ecd0",
  mixed: "#ffe0ea",
  white: "#fffdf5",
  pink: "#ffc4d3",
  yellow: "#ffe37a",
  foliage: "#d6f3a0",
  "dense-bush": "#c8f0a4",
  "round-bush": "#d6f3a0",
  "flower-bush": "#ffc4d3",
  bushes: "#ffe0ea",
  herb: "#c9ee9a",
  broad: "#b9e58c",
  round: "#d6f3a0",
  bloom: "#fdf6dc",
  eraser: "#ffd0dc",
};
type State = {
  slot: Slot;
  size: number;
  flavour: Partial<Record<Slot, Nib>>;
  /** 硬度和流量，每样工具各记各的。没调过就用下面的 HARD、FLOW */
  hard: Partial<Record<Slot, number>>;
  flow: Partial<Record<Slot, number>>;
};
const FRESH: State = { slot: "grass", size: 0.45, flavour: {}, hard: {}, flow: {} };
/** 没调过时多硬：草和花往外散开，小路齐一点，高矮深浅最软 */
const HARD: Partial<Record<Slot, number>> = {
    grass: 0.45,
    soil: 0.7,
    height: 0,
    shade: 0,
    flower: 0.4,
    foliage: 0.4,
    herb: 0.45,
    eraser: 0.8,
  },
  /** 没调过时刷一遍加几成。没写的是一遍就满 */
  FLOW: Partial<Record<Slot, number>> = { height: 0.5, shade: 0.5, flower: 0.6, foliage: 0.6, herb: 0.7 };
export const easel = {
  on: false,
  ...FRESH,
  ...read<Partial<State>>(".brush", {}),
};
const save = () => {
  const { slot, size, flavour, hard, flow } = easel;
  keep(".brush", { slot, size, flavour, hard, flow });
};
export const toolNow = (slot: Slot = easel.slot): Nib =>
  easel.flavour[slot] ?? FLAVOURS[slot]?.[0][0] ?? (slot as Nib);

export const hardness = () => easel.hard[easel.slot] ?? HARD[easel.slot] ?? 1;
export const flowing = () => easel.flow[easel.slot] ?? FLOW[easel.slot] ?? 1;
/** 灌木是一丛一丛种的，没有软硬 */
export const hasEdge = () => easel.slot !== "shrub";
/** 软的笔会散到圈外面一点，这样不管软硬，看着都和圈差不多大。返回散到圈的几倍 */
const reach = () => (hasEdge() ? 1 + 0.45 * (1 - hardness()) : 1);
/** 这一笔按什么规矩画 */
const manner = (tool: Nib): { soft?: Soft } => {
  const flow = flowing(),
    hard = hardness(),
    { cap } = now.want.paint;
  /* 又硬又满的草和泥土，用边缘齐整的老画法，碎边最好看 */
  const solid = (tool === "grass" || tool === "soil") && hard >= 1 && flow >= 1 && cap >= 1;
  return solid ? {} : { soft: { hard: snap(hard / reach()), flow, cap } };
};

/** 变了要告诉谁：托盘、面板 */
export const onEasel = new Set<() => void>();
/** 镜头动了 */
export const onZoom = new Set<() => void>();
const tell = () => {
  for (const f of onEasel) f();
};

/* ---------- 多粗 ---------- */
export const ring = new Ring(stage);
/** 笔在屏幕上总是差不多大：镜头拉远，它在地上就跟着变大。返回半径，米 */
export const radius = () => {
  const px = 12 * 13 ** easel.size,
    metre = (2 * lens.spot.dist * Math.tan(T.MathUtils.degToRad(stage.camera.fov / 2))) / stage.high;
  return clamp(px * metre, 0.04, 6);
};
/** 光标圈画多大。灌木看的是它长出来有多大 */
const ringSize = () => {
  const r = radius(),
    tool = toolNow();
  return isBush(tool) ? reachOf(tool, r, now.want.kit) : r;
};
let over: { x: number; y: number } | undefined,
  peekUntil = 0;
/** 光标在 (x, y)，把圈挪过去；没有地可画就收起来 */
const hover = (x: number, y: number) => {
  over = { x, y };
  const p = easel.on ? groundAt(x, y) : undefined;
  if (p) ring.at(p.x, p.z, ringSize());
  else ring.show(false);
  stage.canvas.style.cursor = !easel.on ? "" : p ? "none" : "grab";
};
/** 调粗细时，在画面正中间亮一下，看得见有多大 */
const showSize = () => {
  const r = stage.box,
    p =
      groundAt(r.left + r.width * 0.5 - (stage.camera.view?.offsetX ?? 0), r.top + r.height * 0.5) ??
      lens.spot;
  ring.at(p.x, p.z, ringSize());
  peekUntil = performance.now() + 900;
  setTimeout(() => performance.now() >= peekUntil && !over && ring.show(false), 950);
};
export const setSize = (v: number) => {
  easel.size = clamp(v, 0, 1);
  save();
  if (over) hover(over.x, over.y);
  else showSize();
  tell();
};

/** 光标圈跟着软硬和流量变 */
const showManner = () => {
  const t = toolNow();
  ring.feel(
    hasEdge() ? hardness() : 1,
    flowing() * now.want.paint.cap,
    reach(),
    t === "grass" ? 1 : t === "soil" ? -1 : 0,
  );
};
const tune = (what: "hard" | "flow", v: number, least: number) => {
  easel[what] = { ...easel[what], [easel.slot]: clamp(Math.round(v * 100) / 100, least, 1) };
  save();
  showManner();
  if (!over) showSize();
  tell();
};
export const setHardness = (v: number) => tune("hard", v, 0);
export const setFlow = (v: number) => tune("flow", v, 0.05);

/* ---------- 拿起、放下、换工具 ---------- */
export const choose = (slot: Slot, flavour?: Nib) => {
  easel.slot = slot;
  if (flavour) easel.flavour = { ...easel.flavour, [slot]: flavour };
  save();
  ring.ink(INK[toolNow()]);
  showManner();
  if (over) hover(over.x, over.y);
  tell();
};
export const pickUp = (on: boolean) => {
  if (easel.on === on) return;
  easel.on = on;
  toy.sleep(on);
  lens.spacePans = on;
  over = undefined;
  if (on) {
    /* 先备好，第一次画软边时才不会顿 */
    setTimeout(sendTufts, 700);
    ring.ink(INK[toolNow()]);
    showManner();
  } else {
    if (drawing()) finish();
    ring.show(false);
    stage.canvas.style.cursor = "grab";
  }
  tell();
};

/* ---------- 画 ---------- */
let finger: number | undefined,
  first: PointerEvent | undefined,
  /** 手指刚碰到屏幕：是要画，还是要两指缩放，等它动了、抬了，或者停一小会儿再下笔 */
  wait: { e: PointerEvent; timer: number } | undefined;
/** 这一笔走过哪些地方，多粗 */
let trail: { r: number; points: [number, number][] } = { r: 0, points: [] };
/** 正画着一笔，或者正种着一排 */
const drawing = () => isBrushing() || isPlanting();
/** 橡皮擦在泥土上，什么也没擦掉：草要用“草”来补，说一声 */
const onSoil = () => {
  const soils = decode(now.want.paint.strokes).filter((s) => s.tool === "soil"),
    { r, points } = trail;
  return points.some(([x, z]) =>
    soils.some((s) => s.points.some((b, i) => toSegment(x, z, s.points[Math.max(0, i - 1)], b) < r + s.r)),
  );
};
const finish = () => {
  finger = first = undefined;
  ring.press(false);
  const strokes = isPlanting() ? endRow() : endStroke();
  if (strokes !== undefined) set("paint.strokes", strokes);
  else if (toolNow() === "eraser" && onSoil())
    toast(tools.eraser, "橡皮不擦除泥土，用草覆盖", { name: "切换到草", run: () => choose("grass") });
  document.body.classList.remove("drawing");
};
/** 反悔：这一笔不要了，画过的地方变回去 */
export const abandon = () => {
  if (!drawing()) return false;
  finger = first = undefined;
  ring.press(false);
  if (isPlanting()) cancelRow();
  else cancelStroke();
  document.body.classList.remove("drawing");
  return true;
};

export const mountEasel = () => {
  const cv = stage.canvas;
  const press = (e: PointerEvent, sure = false) => {
    const tool = easel.on ? toolNow() : undefined;
    if (!tool || lens.space || e.button) return false;
    /* 第二根手指放上来，就是想挪镜头，不是想画 */
    const f = finger !== undefined ? first : wait?.e;
    if (f) {
      clearTimeout(wait?.timer);
      wait = undefined;
      abandon();
      ring.show(false);
      lens.adopt(f);
      return false;
    }
    const p = groundAt(e.clientX, e.clientY);
    if (!p) return false;
    if (!sure && e.pointerType === "touch") {
      wait = { e, timer: window.setTimeout(begin, 110) };
      cv.setPointerCapture(e.pointerId);
      return true;
    }
    finger = e.pointerId;
    first = e;
    cv.setPointerCapture(e.pointerId);
    hover(e.clientX, e.clientY);
    ring.press(true);
    document.body.classList.add("drawing");
    trail = { r: radius(), points: [[p.x, p.z]] };
    if (isBush(tool)) beginRow(tool, radius(), flowing(), p.x, p.z);
    else beginStroke(tool, radius() * reach(), p.x, p.z, manner(tool));
    return true;
  };
  /** 不等了，照刚才按下的地方下笔 */
  const begin = () => {
    const e = wait?.e;
    if (!e) return;
    clearTimeout(wait!.timer);
    wait = undefined;
    if (!press(e, true)) lens.adopt(e);
  };
  lens.claims.unshift((e) => press(e));
  cv.addEventListener("pointermove", (e) => {
    if (!easel.on) return;
    if (wait?.e.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - wait.e.clientX, e.clientY - wait.e.clientY) < 5) return;
      begin();
    }
    if (finger === undefined) {
      if (!e.buttons && e.pointerType !== "touch") hover(e.clientX, e.clientY);
      else ring.show(false);
      return;
    }
    if (e.pointerId !== finger) return;
    first = e;
    /* 手快的时候，两帧之间的点也要，线才不会变成折线 */
    for (const q of e.getCoalescedEvents?.() ?? [e]) {
      const p = groundAt(q.clientX, q.clientY);
      if (!p) continue;
      trail.points.push([p.x, p.z]);
      if (isPlanting()) rowTo(p.x, p.z);
      else strokeTo(p.x, p.z);
    }
    hover(e.clientX, e.clientY);
  });
  for (const n of ["pointerup", "pointercancel"] as const)
    cv.addEventListener(n, (e) => {
      if (wait?.e.pointerId === e.pointerId) {
        if (n === "pointerup") begin();
        else clearTimeout(wait.timer);
        wait = undefined;
      }
      if (e.pointerId !== finger) return;
      if (n === "pointercancel") abandon();
      else finish();
      if (e.pointerType === "touch") {
        over = undefined;
        ring.show(false);
      }
    });
  cv.addEventListener("pointerleave", () => {
    if (finger !== undefined) return;
    over = undefined;
    ring.show(false);
  });
  /* 镜头动了，圈跟着换地方、换大小 */
  const follow = lens.onMove;
  lens.onMove = () => {
    follow?.();
    for (const f of onZoom) f();
    if (easel.on && over && finger === undefined) hover(over.x, over.y);
  };
};
