/** 一个参数一个控件：滑块、颜色、开关、几选一、换一批、动作 */
import { at, clone, onlyPainted, onlyPlaced, put, tint } from "../app/doc";
import { PALETTES, paletteNow, paletteOf, paints } from "../app/palettes";
import { toy } from "../app/world";
import { calm, inOut, outCubic, play, tween } from "../engine/motion/tween";
import { hands, tools } from "./art/brush";
import { bloom, dice, icons } from "./art/icons";
import { option, picture, swatch } from "./art/index";
import { mix } from "./art/kit";
import { paletteArt } from "./art/palette";
import { smoothArt } from "./art/touch";
import { newClock } from "./clocks";
import { followPicker, openPicker } from "./colour";
import { body, button, clamp, el } from "./dom";
import { t } from "./lang/lang";
import { needs, type Item, type Num } from "./schema";
import { commit, draw, follow, get, initial, isChanged, letOff, load, session, set, sync } from "./session";
import { lookOf, styleRow } from "./styles";
import { toast } from "./toast";
import { onTry } from "./tryon";

/* ---------- 靠别的开关才有用的参数 ---------- */
/** 还缺哪些开关 */
const missing = (path: string) =>
  (needs[path] ?? []).filter(
    (n) => (!n.where || n.where === session.doc.area.size) && !n.ok(at(session.doc, n.path) as never),
  );
/** 要先画几笔的，点一下就拿起画笔。由托盘那边接上 */
export const paintFor = { start: (_path: string) => {} };
/** 一动它，就顺手把缺的开关打开 */
const wake = (path: string) => {
  const l = missing(path).filter((n) => n.fix !== undefined);
  if (!l.length) return;
  for (const n of l) put(session.doc, n.path, n.fix);
  draw(true);
  toast("tick", "已" + l.map((n) => n.say).join("，"));
  sync();
};
/** 开关没开就变淡。缺什么记在这一条上，由 gather 合起来说 */
const drowsy = (row: HTMLElement, path: string) => {
  if (!needs[path]) return;
  row.dataset.path = path;
  follow.page.add(() => {
    const [first] = missing(path);
    row.classList.toggle("asleep", !!first);
    row.dataset.miss = first?.say ?? "";
  });
};
/** 连着几条缺同一样东西，只在最上面说一次，点一下就替他弄好 */
export const gather = (rows: HTMLElement) => {
  let was = "";
  follow.page.add(() => {
    const list = [...rows.children].filter((r): r is HTMLElement => !r.classList.contains("gate")),
      said = list.map((r) => r.dataset.miss ?? "");
    if (said.join("|") === was) return;
    was = said.join("|");
    for (const g of rows.querySelectorAll(":scope > .gate")) g.remove();
    list.forEach((row, i) => {
      if (!said[i] || said[i] === said[i - 1]) return;
      const path = row.dataset.path!,
        g = button("gate", `<span>${said[i]}</span>${icons.down}`, "", () => {
          if (missing(path).some((n) => n.fix === undefined)) return paintFor.start(path);
          wake(path);
          draw();
          commit();
        });
      row.before(g);
    });
  });
};

/* ---------- 几样共用的 ---------- */
/** 小图角上那个按钮：把这一项放回原样 */
const backButton = (row: HTMLElement, path: string) => {
  const b = button("back", icons.home, "重置", (e) => {
    e.preventDefault();
    e.stopPropagation();
    play(row.querySelector(".pic")!, { scale: 0.8 });
    set(path, initial(path));
  });
  follow.page.add(() => row.classList.toggle("chg", isChanged(path)));
  return b;
};
/** 数值要跳到新位置时滑过去；自己正在拖就直接跟手 */
const glide = (read: () => number, paint: (v: number) => void) => {
  let cur = NaN,
    goal = NaN,
    stop = () => {};
  const jump = (v: number) => {
    stop();
    cur = goal = v;
    paint(v);
  };
  return {
    now: jump,
    /** seen 是看不看得见。数没变就不问：一问浏览器就得把网页重新排一遍，几十个滑块一起问要十毫秒 */
    sync(want: boolean, seen = () => true) {
      const v = read();
      if (v === goal && cur === goal) return;
      const anim = want && seen();
      if (v === goal && anim) return;
      if (!anim || Number.isNaN(cur)) return jump(v);
      stop();
      goal = v;
      const from = cur;
      stop = tween(460, (t) => {
        cur = t >= 1 ? v : from + (v - from) * outCubic(t);
        paint(cur);
      });
    },
  };
};

/* ---------- 滑块 ---------- */
const slider = (i: Num) => {
  const e = el("div", "p"),
    pic = el("span", "pic"),
    val = el("span", "val"),
    num = el<HTMLInputElement>("input"),
    bar = el("div", "bar"),
    range = el<HTMLInputElement>("input"),
    /* 显示的数是真实数值的几倍、留几位 */
    k = i.k ?? 1,
    real = i.real ?? (() => 1),
    text = (v: number) => (v * k * real()).toFixed(i.d ?? 2),
    span = i.max - i.min,
    zero = initial<number>(i.path),
    now = () => get<number>(i.path);
  num.type = "number";
  num.step = String(+(i.step * k).toFixed(4));
  num.setAttribute("aria-label", i.name + "数值");
  val.append(num, i.u ?? "");
  val.classList.toggle("bare-num", !i.u);
  range.type = "range";
  range.min = String(i.min);
  range.max = String(i.max);
  range.step = String(i.step);
  range.setAttribute("aria-label", i.name);
  bar.style.setProperty("--o", String((zero - i.min) / span));
  bar.append(el("u"), range, el("s", "", bloom));
  e.append(pic, backButton(e, i.path), el("b", "", i.name), val, bar);
  drowsy(e, i.path);

  const g = glide(now, (v) => {
    const t = (v - i.min) / span;
    bar.style.setProperty("--p", clamp(t, 0, 1).toFixed(4));
    if (document.activeElement !== num) num.value = text(v);
    pic.innerHTML = picture(i.path, t, v);
  });
  range.oninput = () => {
    wake(i.path);
    /* 靠近原来的位置时吸过去 */
    let v = +range.value;
    if (Math.abs(v - zero) < Math.max(i.step * 0.6, span * 0.012)) v = zero;
    set(i.path, v, false);
    g.now(v);
    e.classList.toggle("chg", v !== zero);
  };
  range.onchange = () => letOff(i.path);
  /* 拖的时候，别的都先隐去，只留这一条 */
  range.addEventListener("pointerdown", () => {
    document.querySelectorAll(".p.live").forEach((q) => q.classList.remove("live"));
    e.classList.add("live");
    body.classList.add("tuning");
  });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"])
    range.addEventListener(n, () => body.classList.remove("tuning"));

  num.onfocus = () => num.select();
  num.onkeydown = (q) => {
    if (q.key === "Enter") num.blur();
  };
  num.onchange = () => {
    const typed = num.value.trim() === "" ? NaN : +num.value / k / real(),
      v = clamp(typed, i.min, i.max);
    num.blur();
    if (Number.isFinite(typed)) {
      wake(i.path);
      if (v !== now()) return set(i.path, v);
    }
    num.value = text(now());
  };
  let big = real();
  follow.page.add((anim) => {
    const v = now();
    range.value = String(v);
    range.setAttribute("aria-valuetext", text(v) + (i.u ?? ""));
    g.sync(anim, () => e.offsetParent !== null);
    if (document.activeElement !== num && (!num.value || real() !== big)) num.value = text(v);
    big = real();
  });
  return e;
};

/* ---------- 颜色 ---------- */
const colour = (path: string, name: string) => {
  const e = button("col", "", "", () => openPicker({ path, name, cell: e, wake: () => wake(path) })),
    pic = el("span"),
    paint = (v: string) => {
      pic.innerHTML = swatch(path, v);
    };
  let shown = get<string>(path),
    stop = () => {};
  e.setAttribute("aria-expanded", "false");
  e.append(pic, el("span", "", name));
  paint(shown);
  follow.page.add((anim) => {
    const v = get<string>(path),
      from = shown;
    e.classList.toggle("chg", isChanged(path));
    followPicker(path, v);
    if (v === from) return;
    stop();
    shown = v;
    if (anim) stop = tween(360, (t) => paint(mix(from, v, t)));
    else paint(v);
  });
  return e;
};

/* ---------- 开关 ---------- */
const toggle = (path: string, name: string) => {
  const e = button("p", "", "", () => {
      wake(path);
      set(path, !get(path));
    }),
    pic = el("span", "pic"),
    g = glide(
      () => +get<boolean>(path),
      (t) => {
        pic.innerHTML = picture(path, t, t);
      },
    );
  e.setAttribute("role", "switch");
  e.append(pic, el("b", "", name), el("span", "sw"));
  follow.page.add((anim) => {
    e.setAttribute("aria-checked", String(get(path)));
    g.sync(anim);
  });
  return e;
};

/* ---------- 几选一 ---------- */
/** 最窄的一列里，一颗分段的胶囊放得下几个字宽：左边有小图的、占满一行的。中文一个字算一，英文、数字算半个多一点 */
const ROOM = { beside: 12, whole: 17 },
  wide = (s: string) => [...s].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.56 : 1), 0);
/**
 * 和滑块、开关同一副骨架：左边一张小图，画的是眼下选中的那一样，换一个它跟着换；右边是名字，和一颗分段的胶囊。
 * 选项多、字长的，胶囊放不下，就排成一颗颗，自己折行。没有图的（30、60 这种）名字和胶囊排在一行
 */
const choice = (path: string, name: string, options: [string, string][]) => {
  const now = () => String(get(path)),
    drawn = options.some(([v]) => option(path, v)),
    /* 几段一样宽，所以看最长的那个 */
    each = Math.max(...options.map(([, l]) => wide(t(l)) + 0.9)),
    long = options.length > 4 || options.length * each > (drawn ? ROOM.beside : ROOM.whole),
    /* 没有图的，名字和胶囊一行挤不下就分两行 */
    tall = !drawn && wide(t(name)) * 1.07 + 1.4 + options.length * Math.max(3.8, each) > ROOM.whole,
    e = el("div", `p sel${drawn ? "" : " bare"}${long ? " many" : tall ? " tall" : ""}`),
    pic = el("span", "pic"),
    seg = el("div", "pills");
  let shown: string | undefined;
  if (drawn) e.append(pic);
  e.append(el("b", "", name), seg);
  if (!long) seg.append(el("i"));
  seg.style.setProperty("--n", String(options.length));
  drowsy(e, path);
  for (const [v, label] of options) {
    const b = button("", label, "", () => {
      wake(path);
      set(path, v);
    });
    follow.page.add(() => b.setAttribute("aria-pressed", String(now() === v)));
    seg.append(b);
  }
  follow.page.add((anim) => {
    const v = now();
    if (v === shown) return;
    shown = v;
    const at = options.findIndex(([q]) => q === v);
    seg.style.setProperty("--at", String(Math.max(0, at)));
    seg.classList.toggle("none-on", at < 0);
    if (!drawn) return;
    /* 自己调过的画质哪一档都不是：小图留着上一张 */
    const art = option(path, v);
    if (art) pic.innerHTML = art;
    if (anim && art) play(pic.firstElementChild!, { scale: 0.8 });
  });
  return e;
};

/** 有图的几选一：墙用什么料、屋顶铺什么 */
const sample = (path: string, name: string, options: [string, string][], looks: string) => {
  const e = el("div", "looks"),
    box = el("div");
  e.append(el("b", "", name), box);
  for (const [v, label] of options) {
    const b = button("", (lookOf(looks, v) || option(path, v)) + `<span>${label}</span>`, "", () => {
      play(b.firstElementChild!, { scale: 0.84 });
      set(path, v);
    });
    onTry(b, (d) => put(d, path, v));
    follow.page.add(() => b.setAttribute("aria-pressed", String(get(path) === v)));
    box.append(b);
  }
  return e;
};

/* ---------- 换一批：掷一次骰子 ---------- */
const reroll = (path: string, name: string) => {
  const e = button("dice", `<span>${dice}</span>${name}<em></em>`, "", () => {
      const from = get<number>(path),
        to = 1 + Math.floor(Math.random() * 9998);
      if (!calm)
        e.querySelector("svg")!.animate(
          [
            { translate: "0 0", rotate: "0deg", scale: "1.1 .85" },
            { translate: "0 -20px", rotate: "200deg", scale: "1", offset: 0.4, easing: "ease-in" },
            { translate: "0 0", rotate: "360deg", scale: "1.16 .82", offset: 0.76 },
            { translate: "0 0", rotate: "360deg", scale: "1" },
          ],
          { duration: 620, easing: "ease-out" },
        );
      tween(560, (t) => tell(Math.round(from + (to - from) * inOut(t))));
      set(path, to);
    }),
    tell = (n: number) => {
      e.querySelector("em")!.textContent = String(n);
    };
  follow.page.add(() => tell(get<number>(path)));
  return e;
};

const smooth = (name: string) => {
  const e = button("dice", `<span>${smoothArt}</span>${name}`, "", () => {
    play(e.querySelector("svg")!, { translate: "-26px 0", rotate: "-14deg" }, {}, "soft");
    toy.smooth();
  });
  return e;
};
/** 擦掉画过的 */
const wipe = (name: string) => {
  const e = button("dice", `<span>${tools.eraser}</span>${name}`, "", () => {
    play(e.querySelector("svg")!, { translate: "-22px 0", rotate: "-20deg" }, {}, "soft");
    set("paint.strokes", onlyPlaced(session.doc.paint.strokes));
    toast("home", "已清除画笔");
  });
  follow.page.add(() => {
    const { strokes } = session.doc.paint;
    e.disabled = strokes === onlyPlaced(strokes);
  });
  return e;
};
/** 摆着的一次全收走，画过的留下 */
const clearAll = (name: string) => {
  const e = button("dice", `<span>${hands.away}</span>${name}`, "", () => {
    play(e.querySelector("svg")!, { translate: "0 -10px", rotate: "-12deg" }, {}, "soft");
    set("paint.strokes", onlyPainted(session.doc.paint.strokes));
    toast("home", "已清空摆件");
  });
  follow.page.add(() => {
    const { strokes } = session.doc.paint;
    e.disabled = strokes === onlyPainted(strokes);
  });
  return e;
};

/** 整套配色：一排小房子，点哪座，摆着的都换成那一套 */
const wardrobe = (name: string) => {
  const e = el("div", "wardrobe"),
    row = el("div");
  e.append(el("b", "", name), row);
  const all = PALETTES.map((p) => {
    const b = button("", paletteArt(paints(p)) + `<span>${p.name}</span>`, "", () => {
      const d = clone(session.doc);
      tint(d, paletteOf(p));
      load(d);
      play(b.querySelector("svg")!, { translate: "0 -8px", scale: 1.12 });
    });
    onTry(b, (d) => tint(d, paletteOf(p)));
    row.append(b);
    return [p.id, b] as const;
  });
  follow.page.add(() => {
    const now = paletteNow(session.doc.kit);
    for (const [id, b] of all) b.setAttribute("aria-pressed", String(id === now));
  });
  return e;
};

/** 点一下就做的那几件事 */
const acts: Record<string, (name: string) => HTMLElement> = {
  "kit.palette": wardrobe,
  "kit.styles": () => styleRow(),
  "kit.clear": clearAll,
  "paint.clear": wipe,
  "touch.smooth": smooth,
};
export const control = (i: Item): HTMLElement => {
  switch (i.t) {
    case "num":
      return slider(i);
    case "col":
      return colour(i.path, i.name);
    case "tog":
      return toggle(i.path, i.name);
    case "sel":
      return i.looks ? sample(i.path, i.name, i.options, i.looks) : choice(i.path, i.name, i.options);
    case "act":
      return acts[i.path](i.name);
    case "clock": {
      const c = newClock(),
        e = el("div", "clk");
      e.append(c.el);
      return e;
    }
    default:
      return reroll(i.path, i.name);
  }
};
