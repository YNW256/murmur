/** 画笔那一层：一排工具、重置、大小、硬度、流量。装在底下那一条里，见 bench.ts */
import { named } from "./lang/lang";
import { bases, flavours, softness, thicket, tools } from "./art/brush";
import { bench, level, sync as syncBench } from "./bench";
import { clone, onlyPlaced } from "../app/doc";
import { lens } from "../app/world";
import { $, button, el, wiggle } from "./dom";
import { paintFor } from "./controls";
import { markView } from "./views";
import {
  FLAVOURS,
  abandon,
  choose,
  easel,
  onEasel,
  onZoom,
  pickUp,
  radius,
  setSize,
  setFlow,
  setHardness,
  flowing,
  hardness,
  hasEdge,
  toolNow,
  type Slot,
} from "./easel";
import { thumbOf } from "./kit";
import { room } from "./panel";
import { follow, isWide, load, session } from "./session";
import { toast } from "./toast";
import { WEDGE, dial, makeBlob, makeBubble, reel } from "./tray";

export const palette = $("#palette");
const SLOTS: [Slot, string][] = [
  ["grass", "草"],
  ["soil", "泥土"],
  ["height", "高矮"],
  ["shade", "深浅"],
  ["flower", "花"],
  ["foliage", "圆叶"],
  ["herb", "小草"],
  ["shrub", "灌木"],
  ["eraser", "橡皮"],
];
/** 按 1 到 9 换哪样，和排的先后一样 */
const KEYS: Slot[] = SLOTS.map(([slot]) => slot);
const BASES: [string, string][] = [
  ["bare", "空地"],
  ["patch", "一小片"],
  ["full", "铺满"],
];
const row = el("div", "slots"),
  buttons = new Map<Slot, HTMLButtonElement>();

const { blob, slide } = makeBlob(() => buttons.get(easel.slot)),
  strip = reel(row),
  /** 托盘上面冒出来的小气泡 */ bubble = makeBubble(bench, () => room().w);
/** 一层一层走的时候：正在调这支笔 */
export const stroke = { on: false };
export const adjust = (on: boolean) => {
  stroke.on = on;
  if (on) bubble.close();
  syncBench();
  if (!on) flavourBubble();
};

/* ---------- 小气泡：同一格里再分的几样，或者重新开始 ---------- */
/** 几样灌木混着种：三张缩略图叠在一起 */
const bushes = () =>
  `<i class="trio">${["dense-bush", "flower-bush", "round-bush"].map(thumbOf).join("")}</i>`;
const flavourButtons = (slot: Slot) =>
  FLAVOURS[slot]!.map(([tool, name]) => {
    const art = flavours[tool] ?? (tool === "bushes" ? bushes() : thumbOf(tool)),
      b = button(slot === "shrub" ? "kind" : "", art + `<span>${name}</span>`, "", () => {
        choose(slot, tool);
        wiggle(b);
      });
    b.dataset.tool = tool;
    return b;
  });
const markFlavour = () => {
  const now = toolNow();
  for (const b of bubble.e.querySelectorAll<HTMLElement>("[data-tool]"))
    b.setAttribute("aria-pressed", String(b.dataset.tool === now));
};
/** 选中的这格还要再分，就把气泡打开 */
const flavourBubble = () => {
  const { slot } = easel;
  if (!easel.on || !FLAVOURS[slot] || (stroke.on && level.layered)) return bubble.close();
  bubble.open(slot, buttons.get(slot)!, bubble.showing === slot ? [] : flavourButtons(slot));
  markFlavour();
};
/** 重新开始：底下换一种，画过的都收走。摆着的东西不动 */
const restart = (base: string, name: string) => {
  const d = clone(session.doc);
  const strokes = onlyPlaced(d.paint.strokes);
  if (d.paint.base === base && d.paint.strokes === strokes) return flavourBubble();
  Object.assign(d.paint, { base, strokes });
  load(d);
  toast("home", `已换成${name}`);
  /* 空地上自然是先种草；铺满了就先擦路 */
  if (base === "full" && easel.slot === "grass") choose("soil");
  else if (base !== "full" && easel.slot === "soil") choose("grass");
  else flavourBubble();
};

/* ---------- 大小、硬度、流量 ---------- */
const percent = (name: string) => (v: number) => `${name} ${Math.round(v * 100)}%`,
  size = dial({
    art: WEDGE,
    label: "大小",
    least: 0,
    read: () => easel.size,
    write: setSize,
    say: () => {
      const cm = radius() * 200;
      return cm < 100 ? Math.round(cm) + " 厘米" : (cm / 100).toFixed(1) + " 米";
    },
    fits: () => true,
  }),
  edge = dial({
    art: softness,
    label: "硬度",
    least: 0,
    read: () => (hasEdge() ? hardness() : 1),
    write: setHardness,
    say: percent("硬度"),
    fits: hasEdge,
  }),
  flow = dial({
    art: thicket,
    label: "流量",
    least: 0.05,
    read: flowing,
    write: setFlow,
    say: percent("流量"),
    fits: () => true,
  });

/* ---------- 进出 ---------- */
/** 画笔的托盘上来、下去。谁先谁后由 mode.ts 管 */
export const paintMode = (on: boolean) => {
  if (easel.on === on) return;
  const { paint } = session.doc;
  /* 铺满了草还刷草，什么都不会发生，先换成泥土 */
  if (on && easel.slot === "grass" && paint.base === "full" && !paint.strokes) easel.slot = "soil";
  pickUp(on);
  palette.inert = !on;
  if (!on) {
    stroke.on = false;
    return bubble.close();
  }
  if (lens.overlook(0.6, isWide() ? 5 : 0)) markView();
  slide(true);
  /* 底摊开了，那一小片再冒出来 */
  setTimeout(flavourBubble, 300);
};
/** 画好了，回到挑摆件的托盘；由 mode.ts 接上 */
export const paintLink = { start: () => {}, done: () => {}, /** 缺的是摆件 */ things: () => {} };

export const mountPalette = () => {
  row.append(blob);
  for (const [slot, name] of SLOTS) {
    const key = KEYS.indexOf(slot) + 1,
      b = button("", tools[slot] + `<span>${named("画笔", name)}</span>`, "", () => {
        choose(slot);
        wiggle(b);
      });
    b.title = `${name}  ${key}`;
    buttons.set(slot, b);
    row.append(b);
  }
  const again = button("again", `<i></i><span>重置</span>`, "重置", () => {
      if (bubble.on && bubble.showing === "bases") return flavourBubble();
      bubble.open(
        "bases",
        again,
        BASES.map(([v, name]) => {
          const b = button("", bases[v] + `<span>${name}</span>`, "", () => restart(v, name));
          b.dataset.base = v;
          return b;
        }),
        "重置",
      );
      markBase();
    }),
    dials = el("div", "dials"),
    /* 一层一层走的时候：这支笔多粗，点它去调 */
    nib = button("nib bit", "<i><b></b></i><span>笔触</span>", "笔触", () => adjust(true));
  const markBase = () => {
    const { base } = session.doc.paint;
    again.firstElementChild!.innerHTML = bases[base] ?? "";
    for (const b of bubble.e.querySelectorAll<HTMLElement>("[data-base]"))
      b.setAttribute("aria-pressed", String(b.dataset.base === base));
  };
  row.append(again);
  dials.append(size.e, edge.e, flow.e);
  palette.append(row, el("hr"), dials, nib);
  bench.append(bubble.e);
  follow.always.add(markBase);
  paintFor.start = (path) => {
    const slot = (
      {
        ragged: "soil",
        tuft: "grass",
        apron: "grass",
        lift: "height",
        tint: "shade",
        scatter: "flower",
      } as const
    )[path.split(".")[1] as "ragged"];
    if (!slot) return paintLink.things();
    paintLink.start();
    choose(slot);
    if (path === "paint.ragged") {
      setHardness(1);
      setFlow(1);
    }
    if (/tuft|apron/.test(path) && hardness() > 0.6) setHardness(0.3);
  };

  onEasel.add(() => {
    for (const [slot, b] of buttons) b.setAttribute("aria-pressed", String(slot === easel.slot));
    for (const d of [size, edge, flow]) d.sync();
    nib.style.setProperty("--p", String(easel.size));
    if (!easel.on) return;
    slide();
    strip.show(buttons.get(easel.slot));
    flavourBubble();
  });
  for (const d of [size, edge, flow]) d.sync();
  /* 镜头远近变了，同样粗的笔在地上就不一样大 */
  onZoom.add(() => easel.on && size.sync());
  new ResizeObserver(() => slide(true)).observe(row);

  addEventListener("keydown", (e) => {
    if ((e.target as Element).matches?.("input:not([type=range])") || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (!easel.on) return;
    if (k === "escape") {
      e.stopImmediatePropagation();
      if (abandon()) return;
      if (level.layered && stroke.on) adjust(false);
      else paintLink.done();
    } else if (e.code === "BracketLeft" || e.code === "BracketRight") {
      const way = e.code === "BracketRight" ? 1 : -1;
      if (e.shiftKey) hasEdge() && setHardness(hardness() + way * 0.1);
      else setSize(easel.size + way * 0.05);
    } else if (e.shiftKey && /^Digit\d$/.test(e.code)) {
      const n = +e.code[5];
      setFlow(n ? n / 10 : 1);
    } else if (/^[1-9]$/.test(k)) choose(KEYS[+k - 1]);
  });
};
