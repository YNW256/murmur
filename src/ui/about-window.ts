/**
 * 简介右边那扇窗：窗在哪，窗里演什么，下一页要的先备着。
 * 窗里就是真的草地：纸上开一个洞，镜头的中心跟到洞的正中
 */
import { copy, same, type Doc } from "../app/doc";
import { forget, foresee, foreseen, pending, settled, show } from "../app/show";
import { lens, now, stage, things, toy } from "../app/world";
import { calm, inOut, play, tween } from "../engine/motion/tween";
import * as T from "three";
import type { Scene } from "../scenes";
import { el } from "./dom";
import { cornersOf } from "./framing";
import { porthole, relay } from "./panel";

export type View = Scene["look"];
export const about = { on: false, page: 0 };

export const /** 盖住整个画面的纸，窗的地方是空的，点得到后面的草 */ paper = el("div", "paper"),
  /** 窗在哪，由样式表排 */ pane = el("div", "pane"),
  /** 窗底下那一条 */ acts = el("div", "acts"),
  /** 停了几秒没动静，窗底下轻轻冒一句 */ nudge = el("div", "nudge", "<span>摸摸看？</span>");
pane.append(acts);

/* ---------- 窗开多大 ---------- */
const ROUND = 34;
let open = 0,
  stopOpen = () => {};
/** 开到 k：1 是窗，0 是整个画面 */
export const cut = (k = open) => {
  open = k;
  const W = innerWidth,
    H = innerHeight,
    q = pane.getBoundingClientRect(),
    mix = (a: number, b: number) => a + (b - a) * k,
    /* 没开的时候四边都在屏幕外面，圆角露不出来 */
    x = mix(-ROUND, q.left),
    y = mix(-ROUND, q.top),
    w = mix(W + ROUND * 2, q.width),
    h = mix(H + ROUND * 2, q.height),
    r = ROUND;
  paper.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0ZM${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z")`;
  Object.assign(porthole, { k, x: q.left, y: q.top, w: q.width, h: q.height });
  relay();
};
export const swing = (to: 0 | 1, jump: boolean, done?: () => void) => {
  stopOpen();
  const from = open;
  if (jump) {
    cut(to);
    return done?.();
  }
  stopOpen = tween(680, (t) => cut(from + (to - from) * inOut(t)), done);
};

/* ---------- 一样演完换下一样 ---------- */
let turn = 0,
  timers: number[] = [],
  /** 演完了要还原的 */ undo: (() => void)[] = [];
/** 他自己动过了：伸过手，拖过镜头 */
export const his = { hand: false, view: false };
/** 换了一样，上一样留下的定时、动画都作废，改过的都还原 */
export const strike = () => {
  turn++;
  timers.forEach(clearTimeout);
  timers = [];
  for (const f of undo.splice(0)) f();
  nudge.classList.remove("on");
  toy.letGo();
  his.view = false;
};
export const onStrike = (f: () => void) => void undo.push(f);
/** 这一样还演着就返回 true，换掉以后一直是 false */
export const still = () => {
  const mine = turn;
  return () => about.on && mine === turn;
};
export const later = (ms: number, f: () => void) => {
  const on = still();
  timers.push(window.setTimeout(() => on() && f(), ms));
};
/** 每一帧叫一次，t 是演了几秒。返回 false 就停 */
export const each = (f: (t: number) => boolean | void) => {
  const on = still(),
    t0 = performance.now(),
    go = () => on() && f((performance.now() - t0) / 1000) !== false && requestAnimationFrame(go);
  go();
};

/* ---------- 台上换成哪一处 ---------- */
/** 趁闲着备好的下一处 */
let spare: Doc | undefined;
/** 台上换成 d。换过来的那一刻叫 arrive：窗里没换好之前，底下那一条不先报名字 */
export const put = (d: Doc, arrive?: () => void, anew = false) => {
  /* 台上就是它，不用再开一次场。anew 是样子没变，可是钟点走开了 */
  if (anew || !same(now.want, d) || pending.on) {
    const known = !!spare && same(spare, d) && foreseen(d);
    if (!known) forget();
    spare = undefined;
    show(d, "go", known);
  }
  if (!arrive) return;
  const on = still(),
    ask = () => {
      if (!on()) return;
      if (pending.on) requestAnimationFrame(ask);
      else arrive();
    };
  ask();
};
let latest = 0;
/** 备下一页时每帧最多花几毫秒：纸上静静的，台上也轻，可以多花一点，翻得快的人才等不着 */
const EACH = 6;
/**
 * 这一页安静下来以后，把下一页窗里要的那一处先备着：只备一处，四页全备太占内存。
 * 翻过去的时候几帧就能换上。又说要备别的，前面说的就不算了
 */
export const ahead = (make: () => { doc: Doc; eye: number[] }, soon = 700) => {
  if (calm) return;
  const mine = ++latest,
    wait = () => {
      if (mine !== latest) return;
      if (!settled()) return later(200, wait);
      const { doc, eye } = make();
      if (spare && same(spare, doc)) return;
      spare = copy(doc);
      /* 照着到时候镜头站的地方，跟前的细网格也先造 */
      foresee(
        spare,
        function* () {
          return [new T.Vector3().fromArray(eye)];
        },
        EACH,
      );
    };
  later(soon, wait);
};
/** 下一页的备好了没有，测试用 */
export const isSpare = () => !!spare && foreseen(spare);
export const forgetAll = () => {
  spare = undefined;
  forget();
};

/* ---------- 镜头 ---------- */
/** 场景自带的镜头是照着一整个横屏摆的，窗小，就退远到装得下 */
export const fitted = ([from, to]: View, near = 1): View => {
  /* 手机上窗小，照样全装下的话房子只剩一点点，前景的花反而贴到脸上：两边裁掉一些 */
  const [side, tall] = porthole.w < 480 || porthole.h < innerHeight / 2 ? [0.78, 0.7] : [1.02, 0.84],
    k = Math.max(1, (side * innerHeight) / porthole.w, (tall * innerHeight) / porthole.h) * near;
  return [from.map((v, i) => to[i] + (v - to[i]) * k), to];
};
export const peer = (look: View, jump = false, near = 1) => lens.look(...fitted(look, near), jump);
/** 看一件摆件从哪个方向看 */
const FROM = { yaw: 0.42, pitch: 0.36 };
/** 站到大约 far 米外看正中那一件。far 是按 1280×800 说的，窗小就退远 */
export const towards = (far: number): View => {
  const { yaw, pitch } = FROM,
    d = far * Math.max((0.83 * innerHeight) / porthole.w, (0.94 * innerHeight) / porthole.h),
    up = 0.18 * far;
  return [
    [Math.sin(yaw) * Math.cos(pitch) * d, up + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d],
    [0, up, 0],
  ];
};
/** 摆上一件，镜头凑到刚好装得下。seed 换了、料换了，再叫一次，镜头跟着松一点、紧一点 */
export const frame = (owner: string, d: Doc) => {
  const t0 = performance.now(),
    on = still();
  let seen = "";
  const find = () => {
    if (!on() || performance.now() - t0 > 5000) return;
    /* 上一处场景收走了、这一件真摆上来了，才量得准 */
    const b = now.laid?.paint.strokes === d.paint.strokes && !lens.wide && things.boxOf(owner);
    if (!b) return void requestAnimationFrame(find);
    const size = [...b.min.toArray(), ...b.max.toArray()].map((v) => v.toFixed(2)).join();
    if (!settled()) requestAnimationFrame(find);
    if (size === seen || his.view) return;
    seen = size;
    const { w, h } = porthole;
    lens.frame(
      cornersOf(b),
      { left: w * 0.41, right: w * 0.41, top: h * 0.4, bottom: h * 0.34 },
      /* 从它外头量起：站到它里面去量，身后的点会算反，镜头一下飞出去几千米 */
      Math.max(1.2, 0.62 * b.getSize(new T.Vector3()).length()),
      /* 贴着地的（路、水、田）要低头看 */
      {
        yaw: FROM.yaw,
        pitch: b.max.y - b.min.y < 0.3 * Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) ? 0.66 : FROM.pitch,
      },
    );
  };
  find();
};

/* ---------- 摸摸看 ---------- */
/** 上一次动鼠标、按键是什么时候 */
let stirred = 0;
/**
 * 停了几秒没动静，才在窗底下轻轻冒一句，几秒后自己淡掉，最多提两回。
 * 伸过一次手就再也不提：翻回来、下次再打开都不提
 */
export const coax = (left = 2) => {
  if (his.hand || !left) return;
  const wait = IDLE - (performance.now() - stirred);
  if (wait > 0) return later(wait + 50, () => coax(left));
  nudge.classList.add("on");
  later(5200, () => {
    nudge.classList.remove("on");
    later(7000, () => coax(left - 1));
  });
};
const IDLE = 3400;

/* ---------- 窗底下那一条 ---------- */
/** 换成这几样。什么都不给就收起来 */
export const offer = (cls = "", ...list: (HTMLElement | string)[]) => {
  acts.className = "acts " + cls;
  acts.replaceChildren(...list);
  if (list.length) play(acts, { translate: "-50% 26px", opacity: 0 }, { translate: "-50% 0" }, "pop");
};

export const mountWindow = () => {
  const { canvas } = stage;
  pane.append(nudge);
  for (const n of ["pointermove", "pointerdown", "keydown"] as const)
    addEventListener(n, () => (stirred = performance.now()), { passive: true });
  for (const n of ["pointermove", "pointerdown", "wheel"] as const)
    canvas.addEventListener(
      n,
      () => {
        if (!about.on) return;
        his.hand = true;
        if (n !== "pointermove") his.view = true;
        nudge.classList.remove("on");
      },
      { passive: true },
    );
};
