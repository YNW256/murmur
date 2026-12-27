/** 取色：就在色块底下展开。配好的几种、色域、色相、色值，还能从画面里吸一个 */
import { PALETTES, type Palette } from "../app/palettes";
import { Spring, calm, play } from "../engine/motion/tween";
import { bloom, icons } from "./art/icons";
import { acts } from "./art/studio";
import { mix } from "./art/kit";
import { button, clamp, el } from "./dom";
import { get, initial, letOff, set } from "./session";
import { keep, read } from "./store";
import { onTry } from "./tryon";
import { put } from "../app/doc";

/* ---------- 换算：OKLCH，同样的明暗看着就一样亮，调色相时深浅不会乱跳 ---------- */
/** l 明暗 0–1，x 有多鲜艳（占这个明暗下能到的几成），h 色相，度 */
type Ink = { l: number; x: number; h: number };
const line = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  curve = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgbOf = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180),
    b = c * Math.sin((h * Math.PI) / 180),
    p = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    q = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    r = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * r,
    -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * r,
    -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * r,
  ];
};
/** 色域里最多鲜艳到这里：再往外就是荧光色了，和画面不搭。真要的话直接填色值 */
const VIVID = 0.2,
  DARK = 0.3;
/** 这个明暗、这个色相，屏幕显示得出的最鲜艳 */
const mostOf = (l: number, h: number) => {
  let lo = 0,
    hi = VIVID;
  if (rgbOf(l, hi, h).every((v) => v > -0.002 && v < 1.002)) return hi;
  for (let i = 0; i < 11; i++) {
    const c = (lo + hi) / 2;
    if (rgbOf(l, c, h).every((v) => v > -0.002 && v < 1.002)) lo = c;
    else hi = c;
  }
  return lo;
};
const bytes = (l: number, c: number, h: number) =>
  rgbOf(l, c, h).map((v) => Math.round(curve(clamp(v, 0, 1)) * 255));
const hexOf = (rgb: number[]) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
const toHex = ({ l, x, h }: Ink) => hexOf(bytes(l, x * mostOf(l, h), h));
const toInk = (hex: string): Ink => {
  const [r, g, b] = [1, 3, 5].map((i) => line(parseInt(hex.slice(i, i + 2), 16) / 255)),
    p = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    q = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b),
    l = 0.2104542553 * p + 0.793617785 * q - 0.0040720468 * s,
    a = 1.9779984951 * p - 2.428592205 * q + 0.4505937099 * s,
    d = 0.0259040371 * p + 0.7827717662 * q - 0.808675766 * s,
    h = ((Math.atan2(d, a) * 180) / Math.PI + 360) % 360,
    most = mostOf(l, h);
  return { l, x: most > 0.004 ? Math.min(1, Math.hypot(a, d) / most) : 0, h };
};

/* ---------- 推荐哪几种 ---------- */
const role = (k: keyof Palette, first: string) => [first, ...PALETTES.flatMap((p) => p[k] ?? [])];
const LISTS: [RegExp, string[]][] = [
  [
    /灯光|光晕|火|脚灯/,
    ["#ffd98a", "#ffc36b", "#ffe9c2", "#ffb38a", "#ffd0d8", "#d8f0c0", "#cfe6ff", "#e2d2ff"],
  ],
  [/阳光|天光/, ["#fff3df", "#ffe2b0", "#ffd0a0", "#ffeef0", "#ccdee4", "#bcd3ea", "#d8d2ee", "#dff0dc"]],
  [
    /水|浅处|深处|茶/,
    ["#a6dccb", "#8fd0cf", "#6fb7c9", "#5a9fc0", "#4f87a8", "#7fc3a7", "#b9d8e8", "#8ea9c9"],
  ],
  [
    /花(?!盆|纹|边|样)|瓣|绒球|穗|丝带|蝴蝶结|第.种|主色|次色|铃铛/,
    ["#f6a7b7", "#fff6dc", "#f5d661", "#ee9a6c", "#e26d7d", "#c79be0", "#8fb8e6", "#f3c6e0"],
  ],
  [/果|番茄|葡萄/, ["#e8705c", "#f0a04b", "#f2c94c", "#c2577e", "#8f6cb8", "#9ab84f", "#b5433f", "#f3b7a0"]],
  [/瓦|屋顶|塔顶|茅草|棚|伞/, role("roof", "#df9173")],
  [/石|岩|棱|受光面|背光面|灰缝|瓷/, role("stone", "#bfb1a4")],
  [/墙|灰泥|塔身/, role("wall", "#ffe6c9")],
  [/木|树干|枝|桩|板|竹|年轮|箱|船|锯/, role("wood", "#b48b68")],
  [/布|帆|旗|条纹|枕|格子|漆|封|气囊|幕/, role("cloth", "#e0806c")],
  [/泥|土|沙/, ["#f3cda1", "#e6bd92", "#d9a97c", "#c08a63", "#e8d6b8", "#cbb497", "#b59a86", "#d9b9a0"]],
  [
    /铁|钉|箍|杆|钟|铜/,
    ["#8b8785", "#5d646e", "#4a5160", "#b08d57", "#c9a45c", "#7b6a5c", "#a7b0b5", "#6b7d73"],
  ],
  [
    /叶|草|苔|藤|嫩|里层|芽|绿|冠|针/,
    ["#b5d773", "#8fbf5f", "#609f59", "#3c805b", "#7fae8a", "#c7c866", "#e0ae4c", "#cf7a52"],
  ],
];
const ANY = ["#fff6dc", "#f6a7b7", "#f5d661", "#df9173", "#b48b68", "#8fbf5f", "#6fb7c9", "#a99ccd"];
/** 暗部、亮部要的颜色，从同一排里往暗、往亮挪 */
const suggest = (name: string, was: string) => {
  const list = LISTS.find(([r]) => r.test(name))?.[1] ?? ANY,
    moved = /暗|背光|里层|深/.test(name)
      ? list.map((c) => mix(c, "#3d5a5c", /里层|深/.test(name) ? 0.42 : 0.3))
      : /受光|嫩|浅|亮|尖/.test(name)
        ? list.map((c) => mix(c, "#fffbe6", 0.3))
        : list;
  return [was, ...moved.filter((c) => c !== was)].slice(0, 8);
};

/* ---------- 取色的那一块，全场共用一个 ---------- */
let recent = read<string[]>(".colours", []);
type Target = { path: string; name: string; cell: HTMLElement; wake: () => void };
let target: Target | undefined,
  now: Ink = { l: 1, x: 0, h: 0 },
  /** 现在的颜色。推荐色、填进来的色值原样留着，不因为换算差一点点 */ exact = "#ffffff";
const box = el("div", "picker"),
  inner = el("div"),
  ready = el("div", "dots"),
  pad = el("div", "pad"),
  field = el<HTMLCanvasElement>("canvas"),
  knob = el("s"),
  hue = el("div", "hue"),
  range = el<HTMLInputElement>("input"),
  hex = el<HTMLInputElement>("input", "hex"),
  used = el("div", "dots used"),
  foot = el("div", "foot");
range.type = "range";
range.min = "0";
range.max = "360";
range.setAttribute("aria-label", "色相");
hex.setAttribute("aria-label", "色值");
hex.spellcheck = false;
hex.maxLength = 7;
pad.tabIndex = 0;
pad.setAttribute("role", "group");
pad.setAttribute("aria-label", "色彩和明暗，方向键调");
field.width = 72;
field.height = 44;
pad.append(field, knob);
hue.style.setProperty(
  "--band",
  Array.from({ length: 19 }, (_, i) => hexOf(bytes(0.78, 0.105, i * 20))).join(),
);
/** 铺色域：左灰右艳，上亮下暗 */
let laid = -1;
const lay = (h: number) => {
  if (Math.abs(h - laid) < 0.5) return;
  laid = h;
  const g = field.getContext("2d")!,
    { width: W, height: H } = field,
    im = g.createImageData(W, H);
  for (let j = 0; j < H; j++) {
    const l = 1 - (j / (H - 1)) * (1 - DARK),
      most = mostOf(l, h);
    for (let i = 0; i < W; i++) {
      const c = bytes(l, (i / (W - 1)) * most, h);
      im.data.set([c[0], c[1], c[2], 255], (j * W + i) * 4);
    }
  }
  g.putImageData(im, 0, 0);
};
hue.append(range, el("s", "", bloom));
foot.append(hex);
/* 点推荐色时，色域上的点滑过去 */
const place = () => {
    knob.style.left = sx.x * 100 + "%";
    knob.style.top = clamp((1 - vy.x) / (1 - DARK), 0, 1) * 100 + "%";
  },
  sx: Spring = new Spring(0, place, 260, 24),
  vy: Spring = new Spring(0, place, 260, 24),
  hx: Spring = new Spring(0, (v) => hue.style.setProperty("--p", (v / 360).toFixed(4)), 260, 26);
const paint = (jump = false) => {
  const c = exact;
  for (const [s, v] of [
    [sx, now.x],
    [vy, now.l],
    [hx, now.h],
  ] as [Spring, number][])
    if (jump || calm) s.set(v);
    else s.to(v);
  range.value = String(Math.round(now.h));
  lay(now.h);
  box.style.setProperty("--c", c);
  if (document.activeElement !== hex) hex.value = c.toUpperCase();
  for (const b of box.querySelectorAll<HTMLElement>("[data-c]"))
    b.setAttribute("aria-pressed", String(b.dataset.c === c));
};
const apply = (done: boolean, jump = !done) => {
  if (!target) return;
  target.wake();
  set(target.path, exact, done);
  paint(jump);
};
/** 定下来的颜色记进“最近” */
const remember = () => {
  const c = exact;
  if (recent[0] === c) return;
  recent = [c, ...recent.filter((q) => q !== c)].slice(0, 9);
  keep(".colours", recent);
  showUsed();
};
const settle = () => {
  if (!target) return;
  letOff(target.path);
  remember();
};
/** 灰的没有色相，留着原来的，色相条不乱跳 */
const move = (c: string) => {
  const to = toInk(c);
  now = to.x < 0.05 ? { ...to, h: now.h } : to;
  exact = c;
};
const pick = (c: string) => {
  move(c);
  apply(true);
  remember();
};
const dot = (c: string, title = c.toUpperCase()) => {
  const b = button("", "", title, () => {
    pick(c);
    play(b, { scale: 0.78 });
  });
  b.style.setProperty("--c", c);
  b.title = title;
  b.dataset.c = c;
  onTry(b, (d) => target && put(d, target.path, c));
  return b;
};
const showUsed = () => {
  used.replaceChildren(el("b", "", "最近"), ...recent.map((c) => dot(c)));
  used.hidden = recent.length < 1;
  for (const b of used.querySelectorAll<HTMLElement>("[data-c]"))
    b.setAttribute("aria-pressed", String(b.dataset.c === exact));
};
/* 色域：按住拖 */
const drag = (e: PointerEvent) => {
  const r = pad.getBoundingClientRect();
  now = {
    h: now.h,
    x: clamp((e.clientX - r.left) / r.width, 0, 1),
    l: 1 - clamp((e.clientY - r.top) / r.height, 0, 1) * (1 - DARK),
  };
  exact = toHex(now);
  apply(false);
};
pad.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  pad.setPointerCapture(e.pointerId);
  pad.classList.add("on");
  drag(e);
});
pad.addEventListener("pointermove", (e) => pad.hasPointerCapture(e.pointerId) && drag(e));
for (const n of ["pointerup", "pointercancel"] as const)
  pad.addEventListener(n, () => {
    if (!pad.classList.contains("on")) return;
    pad.classList.remove("on");
    settle();
  });
pad.addEventListener("keydown", (e) => {
  const [s, v] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key] ?? [
    0, 0,
  ];
  if (!s && !v) return;
  e.preventDefault();
  e.stopPropagation();
  const by = e.shiftKey ? 0.1 : 0.02;
  now = { h: now.h, x: clamp(now.x + s * by, 0, 1), l: clamp(now.l + v * by * 0.7, DARK, 1) };
  exact = toHex(now);
  apply(true);
});
range.oninput = () => {
  now = { ...now, h: +range.value };
  exact = toHex(now);
  apply(false);
};
range.onchange = settle;
hex.onfocus = () => hex.select();
hex.onkeydown = (e) => {
  if (e.key === "Enter") hex.blur();
};
hex.onchange = () => {
  const t = hex.value.trim().replace(/^#?/, "#"),
    full = /^#[0-9a-f]{3}$/i.test(t) ? "#" + [...t.slice(1)].map((c) => c + c).join("") : t;
  hex.blur();
  if (/^#[0-9a-f]{6}$/i.test(full)) pick(full.toLowerCase());
  else paint();
};
/* 从画面里吸一个：Chrome 才有 */
type Dropper = new () => { open(): Promise<{ sRGBHex: string }> };
const Eye = (window as unknown as { EyeDropper?: Dropper }).EyeDropper;
if (Eye) {
  const b = button("dot", acts.styleCopy, "从画面取色", () => {
    new Eye().open().then(
      (r) => pick(r.sRGBHex.toLowerCase()),
      () => {},
    );
  });
  b.title = "从画面取色";
  foot.append(b);
}
const back = button("dot", icons.home, "重置", () => target && pick(initial<string>(target.path)));
back.title = "重置";
foot.append(back);
inner.append(ready, pad, hue, foot, used);
box.append(inner);

export const isPicking = (cell: HTMLElement) => target?.cell === cell && box.isConnected;
export const closePicker = () => {
  if (!target) return;
  target.cell.setAttribute("aria-expanded", "false");
  target = undefined;
  box.classList.remove("on");
  if (calm) box.remove();
  else setTimeout(() => target || box.remove(), 260);
};
/** 在 cell 那一排底下展开。再点一下同一格就收起 */
export const openPicker = (t: Target) => {
  if (isPicking(t.cell)) return closePicker();
  const row = t.cell.parentElement!,
    moved = box.previousElementSibling !== row || !box.classList.contains("on");
  target?.cell.setAttribute("aria-expanded", "false");
  target = t;
  t.cell.setAttribute("aria-expanded", "true");
  exact = get<string>(t.path);
  now = toInk(exact);
  ready.replaceChildren(
    ...suggest(t.name, initial<string>(t.path)).map((c, i) => dot(c, i ? undefined : "默认")),
  );
  showUsed();
  if (moved) {
    box.classList.remove("on");
    row.after(box);
    void box.offsetWidth;
  }
  box.style.setProperty("--x", t.cell.offsetLeft + t.cell.offsetWidth / 2 + "px");
  box.classList.add("on");
  paint(moved);
  setTimeout(
    () => box.isConnected && box.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }),
    230,
  );
};
/** 别处改了（撤销、换样式），跟上 */
export const followPicker = (path: string, v: string) => {
  if (target?.path !== path || exact === v || pad.classList.contains("on")) return;
  move(v);
  paint();
};
