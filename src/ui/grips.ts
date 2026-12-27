/** 选中一件以后，直接在它身上拖：脚边两个圆钮管转和大小，头顶一个管高，路和墙的尽头一个接着画 */
import * as T from "three";
import { assetOf } from "../assets";
import { groundAt } from "../app/aim";
import {
  cancelItem,
  changeItem,
  endItem,
  findItem,
  grown,
  holdItem,
  turned,
  turnOf,
  type Item,
} from "../app/build";
import { ownPath } from "../app/own";
import { land, lens, stage, things } from "../app/world";
import { centreOf } from "../engine/things/lot";
import type { Asset, Knob } from "../engine/things/types";
import { play } from "../engine/motion/tween";
import { gripArt } from "./art/grips";
import { $, body, clamp, el } from "./dom";
import { realOf } from "./kit";
import { titleOf } from "./names";
import { topAt } from "./panel";
import { get, letOff, set } from "./session";

type Kind = keyof typeof gripArt;
type Num = Extract<Knob, { t: "num" }>;
const host = $("#grips"),
  dots = {} as Record<Kind, HTMLElement>,
  V = new T.Vector3(),
  ray = new T.Raycaster(),
  flat = new T.Plane(),
  /** 圆钮离脚边那圈虚线多远，米 */ OUT = 0.1;
/** 由 select.ts 接上：选中了谁、画完虚线、存下来 */
export const link = {
  owner: () => undefined as string | undefined,
  alone: () => true,
  mark: () => {},
  save: (_: string | undefined) => {},
  /** 开始拖了、拖完了 */ busy: (_: boolean) => {},
};
/** 头顶那个箭头管哪个数 */
const HIGH = ["高度", "墙高", "树干高度", "塔身高度", "柱高", "柱子高度", "杆高", "桩高", "架高", "叶片高度"];
const tallOf = (a: Asset) =>
  HIGH.flatMap((t) => a.knobs.filter((k): k is Num => k.t === "num" && titleOf(k.name) === t))[0];

const onScreen = (x: number, y: number, z: number) => {
  const r = stage.box;
  V.set(x, y, z).project(stage.camera);
  return { x: r.left + ((V.x + 1) / 2) * r.width, y: r.top + ((1 - V.y) / 2) * r.height, ahead: V.z < 1 };
};
/** 屏幕这一点落在高 y 的平面上哪里。伸到地块外面也算得出 */
const onPlane = (sx: number, sy: number, y: number) => {
  const r = stage.box;
  ray.setFromCamera(
    new T.Vector2(((sx - r.left) / r.width) * 2 - 1, 1 - ((sy - r.top) / r.height) * 2),
    stage.camera,
  );
  flat.set(new T.Vector3(0, 1, 0), -y);
  return ray.ray.intersectPlane(flat, new T.Vector3());
};
/** 这一件的正中、脚边多大一圈、头顶多高 */
const shapeOf = (owner: string, it: Item) => {
  const p = things.placed(owner)?.laid,
    lot = p?.lot,
    [x, z] = lot ? centreOf(it.points) : it.points[0],
    box = things.boxOf(owner);
  if (!p || !box) return undefined;
  const solid = p.feet.filter((f) => f.clear !== 0),
    feet = solid.length ? solid : p.feet,
    far = lot
      ? lot.long / 2
      : Math.max(0.12, ...feet.map((f) => Math.hypot(f.x - x, f.z - z) + Math.max(f.rx, f.rz)));
  return { x, z, y: land.height(x, z), far: far + OUT, top: box.max.y };
};
let drag:
  | {
      kind: Kind;
      owner: string;
      it: Item;
      id: number;
      a: Asset;
      /** 按下时光标在哪：转看角度，大小看远近，高看像素 */ from: { a: number; d: number; y: number };
      c: { x: number; z: number; y: number; top: number };
      knob?: Num;
      was: number;
      points: [number, number][];
    }
  | undefined;
export const isGripping = () => !!drag;

/** 正露着的圆钮，中心在屏幕哪里。旁边那排按钮要躲开它们 */
export const gripSpots = () => spots;
let spots: Partial<Record<Kind, { x: number; y: number }>> = {};
/** 圆钮连着边上的空，半个有多大 */
export const GRIP = 21;
/** 摆到该在的地方。镜头动了、东西变了都要叫一次 */
export const placeGrips = () => {
  const owner = link.owner(),
    it = owner && link.alone() ? findItem(owner)?.item : undefined,
    a = it && assetOf(it.id);
  host.classList.toggle("on", !!it);
  spots = {};
  if (!owner || !it || !a) return;
  const s = shapeOf(owner, it);
  if (!s) return host.classList.remove("on");
  const lot = things.placed(owner)?.laid.lot,
    point = a.place === "point" || !!lot,
    /* 永远在画面的右前、左前：转镜头时跟着绕，不会躲到它背后 */
    at = (side: number) => {
      const t = lens.yaw + side,
        [x, z] = [s.x + Math.sin(t) * s.far, s.z + Math.cos(t) * s.far];
      return onScreen(x, land.height(x, z) + 0.02, z);
    },
    end = it.points[it.points.length - 1],
    mid = it.points[Math.floor(it.points.length / 2)],
    where: Partial<Record<Kind, ReturnType<typeof onScreen>>> = {
      ...(point && { turn: at(0.95), size: at(-0.95) }),
      ...(tallOf(a) && { high: onScreen(point ? s.x : mid[0], s.top + 0.1, point ? s.z : mid[1]) }),
      ...(!point && !a.rigid && { more: onScreen(end[0], land.height(...end) + 0.05, end[1]) }),
    };
  for (const k of Object.keys(dots) as Kind[]) {
    const p = where[k],
      e = dots[k];
    e.hidden = !p?.ahead;
    if (!p) continue;
    /* 太高了，顶到窗口上面、那几组按钮底下：停在它们下面，还按得着 */
    if (k === "high") p.y = Math.max(p.y, topAt(p.x - GRIP, p.x + GRIP) + GRIP);
    e.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
    if (p.ahead) spots[k] = p;
  }
};
const say = (e: HTMLElement, text: string) => {
  e.querySelector("em")!.textContent = text;
};
const start = (kind: Kind, e: PointerEvent) => {
  const owner = link.owner(),
    it = owner ? findItem(owner)?.item : undefined,
    a = it && assetOf(it.id),
    s = owner && it ? shapeOf(owner, it) : undefined;
  if (!owner || !it || !a || !s || e.button) return;
  e.preventDefault();
  e.stopPropagation();
  link.busy(true);
  const p = onPlane(e.clientX, e.clientY, s.y) ?? new T.Vector3(s.x + 1, 0, s.z),
    knob = kind === "high" ? tallOf(a) : undefined;
  if (kind !== "high") holdItem(owner);
  drag = {
    kind,
    owner,
    it,
    id: e.pointerId,
    a,
    from: {
      a: Math.atan2(p.x - s.x, p.z - s.z),
      d: Math.max(0.05, Math.hypot(p.x - s.x, p.z - s.z)),
      y: e.clientY,
    },
    c: s,
    knob,
    was: knob ? get<number>(ownPath(owner, knob.key)) : 0,
    points: it.points.map(([x, z]) => [x, z]),
  };
  dots[kind].setPointerCapture(e.pointerId);
  dots[kind].classList.add("held");
  host.classList.add("busy");
  body.classList.add("gripping");
};
const move = (e: PointerEvent) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  const dot = dots[d.kind],
    lot = !!things.placed(d.owner)?.laid.lot;
  if (d.kind === "high") {
    const k = d.knob!,
      /* 头顶那里，一米在屏幕上有多少像素 */
      px = Math.abs(onScreen(d.c.x, d.c.top + 0.5, d.c.z).y - onScreen(d.c.x, d.c.top - 0.5, d.c.z).y) || 100,
      tall = Math.max(0.08, d.c.top - d.c.y),
      raw = d.was * Math.max(0.05, 1 + (d.from.y - e.clientY) / px / tall),
      v = +clamp(Math.round(raw / k.step) * k.step, k.min, k.max).toFixed(4);
    set(ownPath(d.owner, k.key), v, false);
    const real = /米$/.test(k.u ?? "") ? realOf(assetOf(d.it.id)!, d.it.r) : 1;
    say(dot, `${(v * (k.k ?? 1) * real).toFixed(k.d ?? 2)}${k.u ? " " + k.u : ""}`);
  } else if (d.kind === "more") {
    const g = groundAt(e.clientX, e.clientY),
      pts = d.points;
    if (!g) return;
    const far = (p: [number, number]) => Math.hypot(g.x - p[0], g.z - p[1]);
    /* 往回拖：一点点收回来 */
    while (pts.length > 2 && far(pts[pts.length - 2]) < far(pts[pts.length - 1]) + d.it.r * 0.05) pts.pop();
    if (far(pts[pts.length - 1]) >= Math.max(0.03, d.it.r * 0.16)) pts.push([g.x, g.z]);
    changeItem({ points: [...pts] }, "follow");
    const long = pts.reduce(
      (s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0),
      0,
    );
    say(dot, long.toFixed(1) + " 米");
  } else {
    const p = onPlane(e.clientX, e.clientY, d.c.y);
    if (!p) return;
    if (d.kind === "turn") {
      const was = lot ? turnOf(d.it) : (d.it.yaw * 180) / Math.PI,
        by = ((Math.atan2(p.x - d.c.x, p.z - d.c.z) - d.from.a) * 180) / Math.PI,
        free = was + by,
        deg = e.shiftKey ? Math.round(free / 15) * 15 : Math.round(free);
      changeItem(lot ? turned(d.it, deg) : { yaw: ((((deg * Math.PI) / 180) % 6.2832) + 12.5664) % 6.2832 });
      say(dot, `${((((deg % 360) + 540) % 360) - 180).toFixed(0)}°`);
    } else {
      const k = clamp((d.it.r / d.a.span) * (Math.hypot(p.x - d.c.x, p.z - d.c.z) / d.from.d), 0.4, 2.6),
        r = d.a.span * k;
      changeItem(lot ? grown(d.it, r) : { r });
      say(dot, k.toFixed(2) + " 倍");
    }
  }
  link.mark();
  placeGrips();
};
const stop = (e: PointerEvent) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = undefined;
  dots[d.kind].classList.remove("held");
  host.classList.remove("busy");
  body.classList.remove("gripping");
  if (d.kind === "high") letOff(ownPath(d.owner, d.knob!.key));
  else link.save(endItem());
  link.busy(false);
  placeGrips();
};
/** 拖着圆钮按了 Esc：回到拖之前的样子。返回是不是真的在拖 */
export const letGoGrip = () => {
  const d = drag;
  if (!d) return false;
  drag = undefined;
  dots[d.kind].classList.remove("held");
  if (dots[d.kind].hasPointerCapture(d.id)) dots[d.kind].releasePointerCapture(d.id);
  host.classList.remove("busy");
  body.classList.remove("gripping");
  if (d.kind === "high") {
    set(ownPath(d.owner, d.knob!.key), d.was, false);
    letOff(ownPath(d.owner, d.knob!.key));
  } else cancelItem();
  link.busy(false);
  link.mark();
  placeGrips();
  return true;
};
export const mountGrips = () => {
  const names: Record<Kind, string> = { turn: "旋转", size: "缩放", high: "高度", more: "延长" };
  for (const k of Object.keys(gripArt) as Kind[]) {
    const e = el("div", "grip " + k, `<i>${gripArt[k]}</i><em></em>`);
    e.title = names[k];
    e.addEventListener("pointerdown", (q) => start(k, q));
    e.addEventListener("pointermove", move);
    e.addEventListener("pointerup", stop);
    e.addEventListener("pointercancel", stop);
    dots[k] = e;
    host.append(e);
  }
};
/** 刚选中：从它身上弹出来 */
export const popGrips = () => {
  let n = 0;
  for (const e of Object.values(dots))
    if (!e.hidden) play(e.firstElementChild!, { scale: 0.3, opacity: 0 }, {}, "pop", 60 + n++ * 45);
};
