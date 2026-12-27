/**
 * 底下那一条。平时缩成一颗“编辑”；点开以后左头固定三格：选择、摆件、画笔，右头是“完成”，中间换内容。
 * 从头到尾是同一个底：内容换了，底从原来那么宽变到现在这么宽，留着的东西跟着平移，新来的整格淡进来。
 *
 * 地方不够（手机、开着设置的小窗口）就一层一层地走：只摆现在这一层，上一层收成左头一颗返回。
 *   hand 选择；things 挑摆件；hold 手里拿着一样，调它多大、朝哪；paint 挑画笔；stroke 调这支笔
 * 地方够的时候，hold 并在 things 里，stroke 并在 paint 里。
 */
import { play, tween } from "../engine/motion/tween";
import { icons } from "./art/icons";
import { back as backArt, pencil } from "./art/signs";
import { tools } from "./art/tools";
import { $, body, button, el, wiggle } from "./dom";
import { panel, room, tray } from "./panel";
import { quick } from "./quick";
import { makeBlob } from "./tray";

export type Level = "start" | "hand" | "things" | "hold" | "paint" | "stroke";
type Part = "hand" | "things" | "paint";
export const bench = $("#bench");
const shell = bench.querySelector<HTMLElement>(".shell")!,
  well = bench.querySelector<HTMLElement>(".well")!,
  dock = $("#dock"),
  shelf = $("#shelf"),
  palette = $("#palette");
/** 点了哪一格、返回、完成要做什么，由 mode.ts 接上 */
export const benchLink = {
  /** 现在该是哪一层，按地方够的时候算 */ level: (): Level => "start",
  start: () => {},
  hand: () => {},
  things: () => {},
  paint: () => {},
  back: () => {},
  done: () => {},
};
export const onLevel = new Set<(level: Level) => void>();
export const level = { now: "start" as Level, /** 一层一层地走 */ layered: false };

/* ---------- 固定的几样 ---------- */
const seg = el("div", "slots seg"),
  segs = new Map<Part, HTMLButtonElement>(),
  partOf = (l: Level): Part =>
    l === "paint" || l === "stroke" ? "paint" : l === "things" || l === "hold" ? "things" : "hand",
  { blob, slide } = makeBlob(() => segs.get(partOf(level.now))),
  start = button("start", pencil + "<span>编辑</span>", "", () => benchLink.start()),
  back = button("leave", backArt, "返回", () => benchLink.back()),
  done = button("done", icons.tick + "<span>完成</span>", "", () => benchLink.done());
start.title = "编辑  V";
back.title = "返回  Esc";
done.title = "完成  Esc";

/* ---------- 换内容 ---------- */
type Box = { l: number; t: number; r: number; b: number; round: number };
let shown: Box | undefined,
  halt = () => {},
  ghosts: HTMLElement[] = [];
const boxOf = (e: Element): Box => {
    const { left, top, right, bottom } = e.getBoundingClientRect();
    return { l: left, t: top, r: right, b: bottom, round: (bottom - top) / 2 };
  },
  /** 一格一格的，会单独平移、单独淡进来 */
  bits = () =>
    [
      ...well.querySelectorAll<HTMLElement>(
        ".bit, .slots:not(.seg) > button, .slots:not(.seg) > .blob, .holding > *, .dials > *",
      ),
    ].filter((e) => e.offsetParent && !e.closest(".gone"));
/** 底画在哪：摊开到能盖住前后两处，再裁成 b 那么大。不动排版，也不会把圆角拉变形 */
const cut = (b: Box | undefined, home?: Box) => {
  if (!b || !home) {
    shell.removeAttribute("style");
    shown = undefined;
    return;
  }
  const out = {
    t: Math.max(0, home.t - b.t),
    r: Math.max(0, b.r - home.r),
    b: Math.max(0, b.b - home.b),
    l: Math.max(0, home.l - b.l),
  };
  const px = (...n: number[]) => n.map((v) => v.toFixed(2) + "px").join(" ");
  shell.style.margin = px(-out.t, -out.r, -out.b, -out.l);
  shell.style.padding = px(out.t, out.r, out.b, out.l);
  shell.style.clipPath = `inset(${px(
    b.t - home.t + out.t,
    home.r - b.r + out.r,
    home.b - b.b + out.b,
    b.l - home.l + out.l,
  )} round ${b.round.toFixed(1)}px)`;
  shown = b;
};
/** 到位的快慢：起步快，末尾轻轻过一点点 */
const ease = (t: number) => {
  const s = 0.7;
  return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
};
const settleNow = () => {
  halt();
  halt = () => {};
  for (const g of ghosts) g.remove();
  ghosts = [];
  for (const e of well.querySelectorAll<HTMLElement>("[data-slid]")) {
    e.style.translate = "";
    delete e.dataset.slid;
  }
  cut(undefined);
};

/** 一整条要多宽：平常的，和每格都收紧一点的。按最宽的那两种内容量 */
let need: [usual: number, snug: number] | undefined,
  needKey = "";
const measure = () => {
  const key = [
    body.classList.contains("tight"),
    body.classList.contains("lip"),
    document.fonts.status,
  ].join();
  if (key === needKey && need) return need;
  const { className } = bench,
    was = bench.dataset.level!;
  need = ["", " snug"].map((size) => {
    bench.className = "float gauging" + size;
    return Math.max(
      ...["things", "paint"].map((l) => {
        bench.dataset.level = l;
        return bench.offsetWidth;
      }),
    );
  }) as [number, number];
  bench.dataset.level = was;
  bench.className = className;
  needKey = key;
  return need;
};

/** 照现在的状态换到该在的那一层。jump 是不要过程 */
export const sync = (jump = false) => {
  const wide = benchLink.level(),
    free = room().w - 28,
    layered = wide !== "start" && (panel.lip || measure()[1] > free),
    snug = !layered && wide !== "start" && measure()[0] > free,
    to: Level = layered ? wide : wide === "hold" ? "things" : wide === "stroke" ? "paint" : wide,
    from = level.now;
  if (to === from && layered === level.layered && snug === bench.classList.contains("snug")) return;
  /* 换之前每样东西在哪。正换着的半路上又换，就从半路接着走 */
  const old = new Map(bits().map((e) => [e, e.getBoundingClientRect()])),
    kindOf = new Map([...old.keys()].map((e) => [e, getComputedStyle(e).display])),
    box = shown ?? boxOf(bench),
    ink = getComputedStyle(shell).backgroundColor,
    leaving = [...old.keys()];
  settleNow();
  level.now = to;
  level.layered = layered;
  bench.dataset.level = to;
  bench.classList.toggle("layered", layered);
  bench.classList.toggle("snug", snug);
  /* 手机上正挑着东西、画着画：时间、大小、视角那几颗先让开，地多露一点；回到“选择”就在 */
  quick.classList.toggle("aside", layered && panel.lip && to !== "hand");
  tray.open = to !== "start";
  segs.forEach((b, k) => b.setAttribute("aria-pressed", String(k === partOf(to))));
  start.inert = to !== "start";
  shelf.inert = partOf(to) !== "things";
  palette.inert = partOf(to) !== "paint";
  tray.moor();
  slide(from === "start" || jump);
  for (const f of onLevel) f(to);
  if (jump || body.classList.contains("bare")) return;
  const home = boxOf(bench),
    moved: [HTMLElement, number, number][] = [],
    fresh: HTMLElement[] = [];
  for (const e of bits()) {
    const was = old.get(e);
    /* 那块黄的自己会滑，别处不管它；头一回露面就跟着淡进来 */
    if (was && e.classList.contains("blob")) continue;
    if (!was) {
      fresh.push(e);
      continue;
    }
    const now = e.getBoundingClientRect(),
      dx = was.left + was.width / 2 - now.left - now.width / 2,
      dy = was.top + was.height / 2 - now.top - now.height / 2;
    leaving.splice(leaving.indexOf(e), 1);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      e.dataset.slid = "";
      moved.push([e, dx, dy]);
    }
  }
  /* 走掉的：在原地留一个影子，很快淡掉 */
  for (const e of leaving) {
    const r = old.get(e)!;
    if (r.right < box.l || r.left > box.r || e.classList.contains("blob")) continue;
    const g = e.cloneNode(true) as HTMLElement;
    g.classList.add("gone");
    g.removeAttribute("id");
    g.inert = true;
    g.style.cssText = `display:${kindOf.get(e)}!important;position:absolute;margin:0;translate:none;left:${(r.left - home.l).toFixed(1)}px;top:${(r.top - home.t).toFixed(1)}px;width:${r.width.toFixed(1)}px;height:${r.height.toFixed(1)}px`;
    /* 外面套一层同样的排，格子里的图和字才还是原来那么大 */
    const nest = el("div", e.parentElement!.classList[0] ?? "");
    nest.style.cssText = "display:block;position:absolute;inset:0;pointer-events:none;background:none";
    nest.append(g);
    well.append(nest);
    ghosts.push(nest);
    g.animate({ opacity: [1, 0] }, { duration: 110, fill: "forwards", easing: "ease-out" });
  }
  /* 新来的：整格连字一起，从左到右一小会儿都到齐 */
  const order = fresh.map((e) => e.getBoundingClientRect().left),
    lo = Math.min(...order),
    span = Math.max(1, Math.max(...order) - lo);
  fresh.forEach((e, i) =>
    play(e, { opacity: 0, translate: "0 9px" }, {}, "soft", 45 + ((order[i] - lo) / span) * 90),
  );
  shell.animate(
    { backgroundColor: [ink, getComputedStyle(shell).backgroundColor] },
    { duration: 170, easing: "ease-out" },
  );
  const ms = to === "start" ? 260 : 320,
    step = (t: number) => {
      const k = ease(t),
        mix = (a: number, b: number) => a + (b - a) * k;
      cut(
        {
          l: mix(box.l, home.l),
          t: mix(box.t, home.t),
          r: mix(box.r, home.r),
          b: mix(box.b, home.b),
          round: mix(box.round, home.round),
        },
        home,
      );
      for (const [e, dx, dy] of moved)
        e.style.translate = `${(dx * (1 - k)).toFixed(2)}px ${(dy * (1 - k)).toFixed(2)}px`;
    };
  step(0);
  halt = tween(ms, step, settleNow);
};

export const mountBench = () => {
  const add = (part: Part, art: string, name: string, tip: string) => {
    const b = button("", art + `<span>${name}</span>`, name, () => {
      benchLink[part]();
      wiggle(b);
    });
    b.title = tip;
    b.dataset.part = part;
    segs.set(part, b);
    seg.append(b);
  };
  seg.append(blob);
  seg.setAttribute("role", "radiogroup");
  seg.setAttribute("aria-label", "工具");
  add("hand", tools.select, "选择", "选择  V");
  add("things", tools.things, "摆件", "摆件");
  add("paint", tools.brush, "画笔", "画笔  B");
  back.classList.add("bit");
  seg.classList.add("bit");
  done.classList.add("bit");
  start.classList.add("bit");
  dock.append(start);
  well.prepend(back, seg);
  well.append(done);
  /* 用鼠标点过以后不留焦点：空格要留给平移，不能变成再按一次按钮。用键盘走过来的不动 */
  bench.addEventListener("click", (e) => {
    const on = document.activeElement as HTMLElement | null;
    if (e.detail && on && bench.contains(on)) on.blur();
  });
  shelf.inert = palette.inert = true;
  new ResizeObserver(() => slide(true)).observe(seg);
  const refit = () => {
    if (level.now !== "start") sync(true);
  };
  tray.refit = () => level.now !== "start" && sync();
  addEventListener("resize", refit);
  document.fonts.ready.then(() => {
    need = undefined;
    refit();
  });
};
