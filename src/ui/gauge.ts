/**
 * 性能面板。最小是一颗胶囊：帧率加一条小曲线。点一下变成面板，再点一下变回去。
 * 面板有两段：第一段只有帧率和曲线；拉边上的扁箭头露出第二段，是细的读数和两个调试开关。
 * 停在上面两个角，往下长，箭头在下沿；停在下面两个角，往上长，箭头在上沿，和手机上的设置面板一样。
 * 不管停在哪，帧率和曲线总在最上面，第二段总从曲线底下露出来；大数字和曲线从头到尾是同一个，一路挪过去、放大。
 * 整块能拖，松手吸到最近的角上，自己避开别的按钮和打开的面板。开和关在“设置·画面·画质”里
 * 读数从 engine/gauge.ts 来，看不见的时候一点不量
 */
import { gauge } from "../app/world";
import type { Reading } from "../engine/gauge";
import { Spring, play } from "../engine/motion/tween";
import { marks } from "./art/about";
import { debug } from "./debug";
import { body, button, clamp, el } from "./dom";
import { lang, named } from "./lang/lang";
import { room } from "./panel";
import { keep, read } from "./store";

type Mode = "off" | "brief" | "full";
type Corner = "tl" | "tr" | "bl" | "br";
/** 曲线画什么：一秒几帧，还是每帧多少毫秒 */
export type Curve = "fps" | "ms";
const kept = read<{ mode?: Mode; deep?: boolean; corner?: Corner; curve?: Curve }>(".gauge", {}),
  state = {
    mode: kept.mode ?? ("off" as Mode),
    /** 第二段拉开着没有 */ deep: !!kept.deep,
    corner: kept.corner ?? ("br" as Corner),
    curve: kept.curve ?? ("fps" as Curve),
  };
const save = () => keep(".gauge", state);

/* ---------- 搭起来 ---------- */
const box = el("div", "off"),
  /** 胶囊上盖住整块，面板上只盖住第一段：点一下，两样之间变 */ flip = button("flip", "", "展开性能面板"),
  /** 贴在会长的那条边上的扁箭头，和手机上设置面板那个一样：拉开、收起第二段 */ grip = button(
    "grip",
    "<i></i><i></i>",
    "展开详细读数",
  ),
  /** 开着哪样调试，角上就骑着哪个，点一下关掉。第二段拉开着时有开关，就不用它 */ badge = button(
    "badge",
    "",
    "关掉",
    () => {
      debug.show();
      told();
    },
  ),
  ink = el<HTMLCanvasElement>("canvas"),
  big = el("b"),
  unit = el("small", "", "帧每秒"),
  more = el("div", "more"),
  /** 变大变小的半路上，里头的字不许露到外面 */ pane = el("div", "pane");
box.id = "gauge";
box.setAttribute("role", "group");
box.setAttribute("aria-label", "性能");
pane.append(ink, big, unit, more);
box.append(pane, flip, grip, badge);

/** 数字一位占一格，换来换去不会左右跳 */
const cells = (n: string) =>
  [...n].map((c) => (/\d/.test(c) ? `<i>${c}</i>` : c === "×" ? `<s>${c}</s>` : c)).join("");
const write = (e: HTMLElement, text: string) => {
  if (e.dataset.now === text) return;
  e.dataset.now = text;
  e.innerHTML = cells(text);
};
/** 右上角两行：平均、最差的那百分之一。跟着曲线的单位走 */
const line = () => {
  const e = el("p"),
    name = el("span"),
    v = el("b"),
    of = el("em");
  e.append(name, v, of);
  return { e, name, v, of };
};
const usual = line(),
  worst = line(),
  stats = el("div", "stats");
stats.append(usual.e, worst.e);
pane.append(stats);
const bar = (name: string) => {
  const e = el("p", "", `<span>${name}</span>`),
    track = el("u"),
    fill = el("i"),
    v = el("b");
  track.append(fill);
  e.append(track, v, "毫秒");
  return { e, fill, v };
};
const script = bar("主线程"),
  card = bar("显卡"),
  bars = el("div", "bars");
bars.append(script.e, card.e);
/** 上百毫秒的不写小数 */
const ms1 = (v: number) => v.toFixed(v < 99.95 ? 1 : 0),
  /** 数字是一位一位拆开放的，字典认不出“万”，所以英文的写法也在这里定 */
  wan = (n: number) =>
    n < 1e4
      ? String(Math.round(n))
      : lang === "zh"
        ? (n / 1e4).toFixed(n < 1e5 ? 1 : 0) + "万"
        : n < 1e6
          ? Math.round(n / 1e3) + "K"
          : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + "M",
  /** 名字，和从读数里取哪一样 */
  FACTS: [string, (r: Reading) => string][] = [
    ["绘制次数", (r) => wan(r.calls)],
    ["三角形", (r) => wan(r.tris)],
    ["草叶", (r) => wan(r.blades)],
    ["摆件", (r) => wan(r.things)],
    ["清晰度", (r) => `${+r.sharp.toFixed(2)}倍`],
    ["像素", (r) => r.px.join("×")],
    ["贴图显存", (r) => `${Math.round(r.images)}MB`],
    ["网格显存", (r) => `${Math.round(r.meshes)}MB`],
    ["着色器", (r) => String(r.programs)],
  ],
  facts = el("div", "facts"),
  cellsOf = FACTS.map(([name]) => {
    const e = el("p"),
      v = el("b");
    e.append(v, el("span", "", name));
    facts.append(e);
    return v;
  });
/** 自动档降了哪几样。同一类的合成一个词，免得一降就是一大片 */
const KINDS: Partial<Record<string, string>> = {
    sharp: "清晰度",
    grass: "草",
    blades: "草",
    close: "草",
    things: "摆件",
    grain: "笔触",
    shadow: "影子",
    sway: "影子",
    mirror: "倒影",
    ripple: "倒影",
    lamps: "灯光",
    glow: "光束",
  },
  spared = el("div", "spared");
/** 调试开关：同时只开一样 */
const peeks = el("div", "peeks"),
  peekOf = (["wire", "level"] as const).map((kind) => {
    const b = button("", marks[kind] + (kind === "wire" ? "线框" : named("技术", "远近分级")), "", () => {
      debug.show(debug.kind === kind ? undefined : kind);
      told();
    });
    peeks.append(b);
    return { kind, b };
  }),
  /** 远近分级的图例：哪种颜色是哪一级、这会儿画着多少个面。颜色和 xray.ts 的一样 */ legend = el(
    "div",
    "legend",
  ),
  tiers = (
    [
      ["近", "#9fe08c"],
      ["中", "#f8d95e"],
      ["远", "#f5a35c"],
      ["最远", "#f08ab4"],
    ] as const
  ).map(([name, ink]) => {
    const e = el("p", "", `<i style="background:${ink}"></i>`),
      v = el("b");
    e.append(name, v);
    legend.append(e);
    return v;
  });
const told = () => {
  for (const { kind, b } of peekOf) b.setAttribute("aria-pressed", String(debug.kind === kind));
  legend.hidden = debug.kind !== "level";
  if (debug.kind) badge.innerHTML = marks[debug.kind];
  badge.classList.toggle("on", !!debug.kind);
  if (!legend.hidden) debug.tally().forEach((n, i) => write(tiers[i], wan(n)));
  if (debug.kind === "wire") debug.paper();
  fit();
};
legend.hidden = true;
more.append(bars, facts, spared, peeks, legend);

/* ---------- 两种大小之间 ---------- */
const PAD = 16,
  /** 第一段多高 */ HEAD = 152,
  /** 停在下面的，上沿留一条给箭头，里头的都往下让这么多 */ LEAD = 10,
  WIDE = 280,
  /** 大数字：详细时多大的字，简洁时缩到几成 */ TEXT = 40,
  SMALL = 0.6;
let k = 0,
  /** 第二段露出几成 */ d = 0,
  /** 里头往下让了多少 */ rise = 0,
  /** 卡片展开有多高：自动档降了东西时要多一行 */ tall = 300,
  digits = 2,
  /** 胶囊多宽 */ slim = 132;
const mix = (a: number, b: number) => a + (b - a) * k;
/** 曲线画在哪一块 */
const plot = () => ({
  x: mix(PAD - 2 + digits * TEXT * SMALL * 0.6 + 9, PAD),
  y: mix(11, 62 + rise),
  w: mix(70, WIDE - PAD * 2 - 26),
  h: mix(22, 62),
});
const size = () => ({ w: mix(slim, WIDE), h: mix(44, HEAD + (tall - HEAD) * d) });
const shape = () => {
  const { w, h } = size(),
    part = clamp((k - 0.45) / 0.55, 0, 1),
    low = clamp((d - 0.12) / 0.6, 0, 1) * part;
  box.style.setProperty("--part", part.toFixed(2));
  box.style.setProperty("--rise", rise.toFixed(1) + "px");
  /* 扁箭头指着能拉的方向；拖着的时候跟着压平，再翻到另一边 */
  box.style.setProperty("--bend", ((1 - 2 * clamp(d, 0, 1)) * (state.corner[0] === "t" ? -1 : 1)).toFixed(3));
  box.style.width = w + "px";
  box.style.height = h + "px";
  box.style.borderRadius = mix(22, 28) + "px";
  const s = mix(SMALL, 1);
  big.style.transform = `translate(${mix(PAD - 1, PAD)}px, ${mix(10.5, 12 + rise)}px) scale(${s})`;
  unit.style.transform = `translateX(${PAD + digits * TEXT * 0.6 + 7}px)`;
  unit.style.opacity = stats.style.opacity = String(part);
  more.style.opacity = String(low);
  more.style.translate = `0 ${(1 - low) * 14}px`;
  more.style.visibility = low ? "" : "hidden";
};
const grow = new Spring(
  0,
  (x) => {
    k = x / 100;
    shape();
    draw();
    moor();
  },
  300,
  28,
);
const sink = new Spring(
  0,
  (x) => {
    d = x / 100;
    shape();
    moor();
  },
  300,
  28,
);
const lead = new Spring(
  0,
  (x) => {
    rise = x;
    shape();
    draw();
  },
  300,
  28,
);
const high = new Spring(tall, (x) => {
  tall = x;
  shape();
  moor();
});
/** 量一量卡片里头实际有多高 */
const fit = () => {
  /* 停在上面的，下沿那一条给箭头 */
  const to = more.offsetTop + more.offsetHeight + PAD + (state.corner[0] === "t" ? LEAD : 0);
  if (Math.abs(to - high.goal) < 1) return;
  if (k > 0.5 && d > 0.5) high.to(to);
  else high.set(to);
};

/* ---------- 曲线 ---------- */
const x2 = ink.getContext("2d")!,
  /** 画布画到多高：数字和曲线那一截 */ DEEP = 142;
let colour = { line: "#57bd86", rule: "#bcd6e1", text: "#5f7f90" },
  font = "";
/** 界面的颜色跟着钟点走，半秒看一眼 */
const tint = () => {
  const s = getComputedStyle(box),
    v = (n: string) => s.getPropertyValue(n).trim();
  colour = { line: v("--main"), rule: v("--line"), text: v("--soft") };
  font = `600 11px ${s.fontFamily}`;
  const r = Math.min(3, devicePixelRatio);
  if (ink.width === Math.round(WIDE * r)) return;
  ink.width = Math.round(WIDE * r);
  ink.height = Math.round(DEEP * r);
  x2.scale(r, r);
};
/** 顶上是多少。画延迟：平常 40 毫秒，慢了跟着长高一点；再慢的就顶到头，不然两条参考线会挤到一起。画帧率：比屏幕最快的那一档高一点 */
let top = state.curve === "ms" ? 40 : 70;
const draw = () => {
  const { x, y, w, h } = plot(),
    { trace } = gauge,
    part = clamp((k - 0.45) / 0.55, 0, 1),
    slow = state.curve === "ms",
    /** 一帧隔了 ms 毫秒，画在多高 */
    at = (ms: number) => y + h - (Math.min(slow ? ms : 1000 / Math.max(ms, 1), top) / top) * h;
  x2.clearRect(0, 0, WIDE, DEEP);
  top +=
    ((slow
      ? clamp(Math.max(...trace, 0) * 1.15, 40, 56)
      : clamp((1000 / Math.max(4, Math.min(...trace, 1000 / 60))) * 1.12, 68, 160)) -
      top) *
    0.12;
  if (part) {
    x2.globalAlpha = part;
    x2.strokeStyle = colour.rule;
    x2.fillStyle = colour.text;
    x2.font = font;
    x2.textBaseline = "middle";
    x2.lineWidth = 1.5;
    x2.lineCap = "round";
    x2.setLineDash([0.5, 5]);
    for (const [ms, name] of [
      [1000 / 60, slow ? "16.7" : "60"],
      [1000 / 30, slow ? "33" : "30"],
    ] as const) {
      const q = at(ms);
      x2.beginPath();
      x2.moveTo(x + 1, q);
      x2.lineTo(x + w - 1, q);
      x2.stroke();
      x2.fillText(name, x + w + 6, q + 0.5);
    }
    x2.setLineDash([]);
    x2.globalAlpha = 1;
  }
  if (trace.length < 2) return;
  /* 右边是刚刚，往左是从前。横着按时间走，慢的那一帧自然就宽 */
  const span = mix(1500, 3000),
    pts: [number, number][] = [];
  for (let i = trace.length - 1, t = 0; i >= 0; t += trace[i--]) {
    pts.push([x + w - (t / span) * w, at(trace[i])]);
    if (t > span) break;
  }
  x2.save();
  x2.beginPath();
  x2.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
  x2.clip();
  x2.beginPath();
  x2.moveTo(pts[0][0] + 3, pts[0][1]);
  /* 两点的正中当过渡，折线就圆了 */
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    x2.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  x2.lineJoin = x2.lineCap = "round";
  x2.lineWidth = mix(2.2, 2.4);
  x2.strokeStyle = colour.line;
  x2.stroke();
  x2.lineTo(pts.at(-1)![0], y + h + 4);
  x2.lineTo(x + w + 3, y + h + 4);
  /* 往下化开，不要一块方方的底 */
  const wash = x2.createLinearGradient(0, at(1000 / 60) - 2, 0, y + h);
  wash.addColorStop(0, colour.line + "48");
  wash.addColorStop(1, colour.line + "00");
  x2.fillStyle = wash;
  x2.fill();
  x2.restore();
};

/* ---------- 读数 ---------- */
const show = (r: Reading) => {
  tint();
  const fps = String(Math.round(r.fps));
  write(big, fps);
  if (fps.length !== digits) {
    digits = Math.max(2, fps.length);
    slim = 104 + digits * 14;
    shape();
  }
  const slow = state.curve === "ms",
    say = (ms?: number) => (ms === undefined ? "—" : slow ? ms1(ms) : String(Math.round(1000 / ms)));
  usual.name.textContent = "平均";
  worst.name.textContent = slow ? "最慢 1%" : "1% Low";
  usual.of.textContent = worst.of.textContent = slow ? "毫秒" : "";
  write(usual.v, say(r.usual));
  write(worst.v, say(r.worst));
  for (const [b, ms, me] of [
    [script, r.script, "script"],
    [card, r.card, "card"],
  ] as const) {
    b.e.hidden = ms === undefined;
    if (ms === undefined) continue;
    /* 条子满了，就是这一帧的时间全被它占了 */
    b.fill.style.translate = `${clamp(ms / r.ms, 0.06, 1) * 100 - 100}% 0`;
    b.e.classList.toggle("jammed", r.limit === me);
    write(b.v, ms1(ms));
  }
  FACTS.forEach(([, of], i) => write(cellsOf[i], of(r)));
  const names = [...new Set(r.trimmed.map((q) => KINDS[q.key] ?? q.name))],
    all = names.join("|");
  if (spared.dataset.now !== all) {
    spared.dataset.now = all;
    spared.innerHTML = "<span>自动降低</span>" + names.map((n) => `<em>${n}</em>`).join("");
    spared.hidden = !all;
  }
  told();
  /* 半秒看一眼别的按钮挪了没有、面板开了没有 */
  if (!held) home();
};

/* ---------- 停在哪个角 ---------- */
const EDGE = 14,
  /** 这些东西不能盖住。临时冒出来的小片、长条也算 */ OTHERS =
    "#tools, #side, #quick, #bench, #howto.on, .perch.on, .bubble.on, #handle.on, .keep-clear";
/** 占着哪一块。小片是从小长到大弹出来的，照它长开以后的算，不然要追着它挪两趟 */
const boxOf = (e: HTMLElement) => {
  const home = e.matches(".perch, .bubble") && (e.offsetParent as HTMLElement | null);
  if (!home) return e.getBoundingClientRect();
  const r = home.getBoundingClientRect();
  return new DOMRect(
    r.left + home.clientLeft + e.offsetLeft,
    r.top + home.clientTop + e.offsetTop,
    e.offsetWidth,
    e.offsetHeight,
  );
};
let held = false,
  dropped = false;
const place = { x: 0, y: 0 },
  px = new Spring(0, (x) => move(x, place.y), 260, 27),
  py = new Spring(0, (y) => move(place.x, y), 260, 27);
/** x、y 是角上那一点：停在右边的，变大时往左长；停在下面的，往上长 */
const move = (x: number, y: number) => {
  place.x = x;
  place.y = y;
  moor();
};
const moor = () => {
  const { w, h } = size(),
    { corner } = state;
  box.style.translate = `${place.x - (corner[1] === "r" ? w : 0)}px ${place.y - (corner[0] === "b" ? h : 0)}px`;
};
/** 露出多少：0 是两段都露着，1 是只有第一段，2 是胶囊 */
type Step = 0 | 1 | 2;
/**
 * 现在露出多少。他要的是哪样记在 state 里；地方不够就少露一点，不压着别的按钮和面板，
 * 地方一空出来，再自己长回他要的那样
 */
let step: Step = 2;
const wanted = (): Step => (state.mode === "full" ? (state.deep ? 0 : 1) : 2);
/** 这个角上的落脚点：贴着边，碰到别的按钮就往中间让。fits 是放得下、谁也不碰 */
const spot = (corner: Corner, step: Step) => {
  const { w: W, h: H } = room(),
    [w, h] = step < 2 ? [WIDE, step ? HEAD : high.goal] : [slim, 44],
    right = corner[1] === "r",
    low = corner[0] === "b",
    x0 = right ? W - EDGE - w : EDGE;
  let y0 = low ? H - EDGE - h : EDGE;
  const rects = [...document.querySelectorAll<HTMLElement>(OTHERS)]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }))
    .map(boxOf)
    .filter((r) => r.width && r.left < x0 + w + 8 && r.right > x0 - 8);
  /* 让开一个，可能又碰到下一个 */
  for (let i = 0; i < rects.length; i++)
    for (const r of rects)
      if (r.top < y0 + h + 8 && r.bottom > y0 - 8) y0 = low ? r.top - 10 - h : r.bottom + 10;
  y0 = clamp(y0, EDGE, Math.max(EDGE, H - EDGE - h));
  const fits =
    w <= W - EDGE * 2 && h <= H - EDGE * 2 && !rects.some((r) => r.top < y0 + h + 6 && r.bottom > y0 - 6);
  return { x: right ? x0 + w : x0, y: low ? y0 + h : y0, fits };
};
/** 从他要的那样往小里试，直到放得下 */
const settle = () => {
  let s = wanted(),
    to = spot(state.corner, s);
  while (s < 2 && !to.fits) to = spot(state.corner, ++s as Step);
  return { s, to };
};
/** 变成露出这么多的样子 */
const reveal = (s: Step, jump = false) => {
  step = s;
  box.classList.toggle("open", s < 2);
  box.classList.toggle("deep", !s);
  label();
  /* 从胶囊变过来的，第二段就一起长出来 */
  if (jump || k < 0.05) sink.set(s ? 0 : 100);
  else sink.to(s ? 0 : 100);
  if (jump) grow.set(s < 2 ? 100 : 0);
  else grow.to(s < 2 ? 100 : 0);
};
const home = (jump = false, vx?: number, vy?: number) => {
  const { s, to } = settle();
  if (s !== step || jump) reveal(s, jump);
  if (jump) {
    px.set(to.x);
    py.set(to.y);
  } else {
    if (to.x !== px.goal || vx) px.to(to.x, vx);
    if (to.y !== py.goal || vy) py.to(to.y, vy);
  }
};
const shift = () => state.mode !== "off" && !held && home();
addEventListener("resize", shift);
/* 点了一下，多半有小片冒出来、收回去：马上让开，不等半秒后那一眼 */
addEventListener("click", () => setTimeout(shift, 30), true);

/* 拖着走；没怎么动就松手，算点了一下 */
box.addEventListener("pointerdown", (e) => {
  if (e.button || [peeks, grip, badge].some((q) => q.contains(e.target as Node))) return;
  const from = [e.clientX, e.clientY],
    { w, h } = size(),
    /* 手抓着的是左上角起的哪里 */ left = place.x - (state.corner[1] === "r" ? w : 0),
    up = place.y - (state.corner[0] === "b" ? h : 0),
    grab = [e.clientX - left, e.clientY - up];
  let last = { x: e.clientX, y: e.clientY, t: e.timeStamp },
    v = [0, 0];
  const go = (q: PointerEvent) => {
      if (!held) {
        if (Math.hypot(q.clientX - from[0], q.clientY - from[1]) < 5) return;
        held = true;
        box.setPointerCapture(e.pointerId);
        box.classList.add("held");
      }
      const dt = Math.max(1, q.timeStamp - last.t) / 1000,
        soft = Math.min(1, dt * 25);
      v = [
        v[0] + ((q.clientX - last.x) / dt - v[0]) * soft,
        v[1] + ((q.clientY - last.y) / dt - v[1]) * soft,
      ];
      last = { x: q.clientX, y: q.clientY, t: q.timeStamp };
      const { w, h } = size(),
        r = state.corner[1] === "r",
        b = state.corner[0] === "b";
      px.set(q.clientX - grab[0] + (r ? w : 0));
      py.set(q.clientY - grab[1] + (b ? h : 0));
    },
    done = (q: PointerEvent) => {
      box.removeEventListener("pointermove", go);
      box.removeEventListener("pointerup", done);
      box.removeEventListener("pointercancel", done);
      if (!held) return;
      held = false;
      box.classList.remove("held");
      /* 甩出去的，看它会滑到哪，再挑最近的角 */
      if (q.timeStamp - last.t > 80) v = [0, 0];
      const { w, h } = size(),
        { w: W, h: H } = room(),
        x = place.x - (state.corner[1] === "r" ? w : 0),
        y = place.y - (state.corner[0] === "b" ? h : 0),
        cx = x + w / 2 + v[0] * 0.18,
        cy = y + h / 2 + v[1] * 0.18;
      state.corner = `${cy < H / 2 ? "t" : "b"}${cx < W / 2 ? "l" : "r"}` as Corner;
      px.set(x + (state.corner[1] === "r" ? w : 0));
      py.set(y + (state.corner[0] === "b" ? h : 0));
      home(false, v[0], v[1]);
      body.classList.toggle("gauged", state.corner[0] === "t");
      box.classList.toggle("high", state.corner[0] === "t");
      lead.to(state.corner[0] === "t" ? 0 : LEAD);
      shape();
      save();
      /* 紧跟着松手来的那一下点击不算 */
      dropped = true;
      setTimeout(() => (dropped = false));
    };
  box.addEventListener("pointermove", go);
  box.addEventListener("pointerup", done);
  box.addEventListener("pointercancel", done);
});
/** 拉开、收起第二段 */
const deepen = (on: boolean) => {
  state.deep = on;
  home();
  /* 松手时停在半路；或者拉开了也放不下，弹回去 */
  sink.to(step ? 0 : 100);
  save();
};
/* 拖箭头：停在上面的往下拉开，停在下面的往上拉开。松手看拉到哪、甩得多快；没怎么动就是点了一下 */
grip.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  grip.setPointerCapture(e.pointerId);
  const way = state.corner[0] === "t" ? 1 : -1,
    from = d,
    y0 = e.clientY;
  let last = { y: y0, t: e.timeStamp },
    v = 0,
    moved = false;
  const go = (q: PointerEvent) => {
      if (!moved && Math.abs(q.clientY - y0) < 4) return;
      moved = true;
      const dt = Math.max(1, q.timeStamp - last.t) / 1000;
      v += (((q.clientY - last.y) * way) / dt - v) * Math.min(1, dt * 25);
      last = { y: q.clientY, t: q.timeStamp };
      sink.set(clamp(from + ((q.clientY - y0) * way) / (tall - HEAD), -0.05, 1.05) * 100);
    },
    done = (q: PointerEvent) => {
      grip.removeEventListener("pointermove", go);
      grip.removeEventListener("pointerup", done);
      grip.removeEventListener("pointercancel", done);
      if (!moved) return deepen(step > 0);
      if (q.timeStamp - last.t > 80) v = 0;
      deepen(d + (v * 0.15) / (tall - HEAD) > 0.5);
    };
  grip.addEventListener("pointermove", go);
  grip.addEventListener("pointerup", done);
  grip.addEventListener("pointercancel", done);
});
/* 键盘按回车 */
grip.addEventListener("click", (e) => !e.detail && deepen(step > 0));
flip.addEventListener("click", () => !dropped && turn(step < 2 ? "brief" : "full"));

/* ---------- 开和关 ---------- */
let leave: (() => void) | undefined;
/** 界面整个藏起来的时候看不见，也就不量 */
const attend = () => {
  const on = state.mode !== "off" && !body.classList.contains("bare");
  box.classList.toggle("off", !on);
  if (on === !!leave) return;
  leave?.();
  leave = on ? gauge.watch({ read: show, frame: draw }) : undefined;
  if (!on) debug.show(undefined, true);
};
const label = () => {
  flip.setAttribute("aria-label", step < 2 ? "缩成胶囊" : "展开性能面板");
  flip.setAttribute("aria-expanded", String(step < 2));
  grip.setAttribute("aria-label", step ? "展开详细读数" : "收起详细读数");
  grip.setAttribute("aria-expanded", String(!step));
};
const dress = (jump: boolean) => {
  /* 箭头在上沿还是下沿 */
  box.classList.toggle("high", state.corner[0] === "t");
  lead.set(state.corner[0] === "t" ? 0 : LEAD);
  body.classList.toggle("gauged", state.mode !== "off" && state.corner[0] === "t");
  if (state.mode === "off") return;
  home(jump);
};
/** 换成哪一种 */
const turn = (mode: Mode) => {
  /* 要的已经是这样，只是眼下放不下：动一下，算是听见了 */
  if (mode === state.mode) return void play(box, { scale: 0.94 }, {}, "pop");
  const fresh = state.mode === "off";
  state.mode = mode;
  mount();
  dress(fresh);
  attend();
  save();
};
export const gaugePanel = {
  /** 开着没有。打开总是先收着 */
  get on() {
    return state.mode !== "off";
  },
  set on(on: boolean) {
    if (on !== this.on) turn(on ? "brief" : "off");
  },
  get curve() {
    return state.curve;
  },
  /** 换曲线 */
  plot(curve: Curve) {
    if (curve === state.curve) return;
    state.curve = curve;
    top = curve === "ms" ? 40 : 70;
    save();
  },
};
const mount = () => {
  if (box.isConnected) return;
  body.append(box);
  tint();
  write(big, "—");
  fit();
  high.set(high.goal);
  shape();
  new MutationObserver(attend).observe(body, { attributes: true, attributeFilter: ["class"] });
};
/* 上次开着的，等界面露面了再出来 */
if (state.mode !== "off") {
  const wait = new MutationObserver(() => {
    if (!body.classList.contains("born")) return;
    wait.disconnect();
    setTimeout(() => {
      mount();
      dress(true);
      attend();
    }, 900);
  });
  wait.observe(body, { attributes: true, attributeFilter: ["class"] });
}
