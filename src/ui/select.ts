/** 选中：一件或几件。脚边亮一圈，旁边冒出几个按钮；转、换样子、复制、粘贴、删除都在这儿 */
import { assetOf } from "../assets";
import { groundAt } from "../app/aim";
import {
  changeItem,
  endItem,
  findItem,
  grown,
  hitAt,
  holdItem,
  pasteText,
  removeItem,
  textOf,
  turned,
  turnOf,
  type Item,
} from "../app/build";
import { dress, styleOf, wear, type Style } from "../app/dress";
import { zoneAt } from "../app/zones";
import { land, lens, stage, things } from "../app/world";
import { Halo } from "../engine/paint/halo";
import { outline, type Patch } from "../engine/paint/outline";
import { spun } from "../engine/things/lot";
import { outBack, play, tween } from "../engine/motion/tween";
import { acts } from "./art/studio";
import { closeBook, openBook, openNow } from "./book";
import { $, button, clamp, el } from "./dom";
import { bring, letGo, reveal } from "./framing";
import { link, mountGrips, placeGrips, popGrips } from "./grips";
import { forget, standBy } from "./handle";
import { onFold, panel } from "./panel";
import { kit, showKit } from "./kit";
import { follow, outer, session, set } from "./session";
import { go, sheet } from "./sheet";
import { toast } from "./toast";

/** main 是最后点的那件，参数卡说的就是它；also 是按着 ⇧ 加进来的 */
export const chosen = { main: undefined as string | undefined, also: [] as string[] };
export const allChosen = () => (chosen.main ? [chosen.main, ...chosen.also] : []);
/** 选中的换了、变了，告诉谁 */
export const onSelect = new Set<() => void>();
const tell = () => {
  for (const f of onSelect) f();
};
const handle = $("#handle");

/* ---------- 脚边亮的那一圈 ---------- */
const onLand = (x: number, z: number) => land.inside(x, z) > -0.04,
  aimed = new Halo(stage, onLand, 0.8),
  picked = new Halo(stage, onLand);
/** 一件东西占着哪几块地 */
const patchesOf = (owner: string) => {
  const laid = things.placed(owner)?.laid;
  if (!laid) return undefined;
  const it = findItem(owner)?.item,
    pools = laid.pools?.flatMap((p) => p.beads.map((b): Patch => ({ x: b.x, z: b.z, rx: b.r, rz: b.r }))),
    solid = laid.feet.filter((f) => f.clear !== 0),
    patches: Patch[] = pools?.length ? pools : solid.length ? [...solid] : [...laid.feet];
  /* 一笔画出来的：桩子、石板是一块块的，顺着笔迹连成一整条 */
  if (it && it.points.length > 1 && !pools?.length && !laid.lot)
    spun(it.points, turnOf(it)).forEach(([x, z], i, all) => {
      const [u, v] = all[Math.max(0, i - 1)],
        n = Math.max(1, Math.ceil(Math.hypot(x - u, z - v) / (it.r * 0.4)));
      for (let k = 1; k <= n; k++)
        patches.push({ x: u + ((x - u) * k) / n, z: v + ((z - v) * k) / n, rx: it.r * 0.5, rz: it.r * 0.5 });
    });
  return { patches, flat: !!pools?.length || things.topOf(owner) < 0.24 };
};
const mark = (halo: Halo, owners: string[]) => {
  const l = owners.flatMap((o) => patchesOf(o) ?? []);
  if (!l.length) return halo.hide();
  halo.show(
    owners.join("+"),
    outline(
      l.flatMap((q) => q.patches),
      0.07,
    ),
    l.every((q) => q.flat),
  );
};
/** 光标指着哪一件，那一件整个亮一点。水面亮不了，脚边圈一圈 */
export const aim = (owner: string | undefined) => {
  const it = owner && !allChosen().includes(owner) ? owner : undefined;
  if (things.glow(it ? [it] : []) || !it) aimed.hide();
  else if (it !== aimed.owner) mark(aimed, [it]);
};
export const markChosen = () => {
  if (chosen.main) mark(picked, allChosen());
};

/* ---------- 旁边的那排按钮 ---------- */
/** 按钮浮在哪儿上面：单件就是它自己，一长条的在正中间那一段 */
const middleOf = (points: [number, number][]): [number, number] => {
  const far = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  let left = far.reduce((a, b) => a + b, 0) / 2;
  for (let i = 1; i < points.length; i++) {
    if (left <= far[i]) {
      const k = far[i] ? left / far[i] : 0,
        [a, b] = [points[i - 1], points[i]];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    left -= far[i];
  }
  return points[0];
};
/** 选中的那件要是铺成了一整片，是哪一片 */
const lotNow = () => (chosen.main ? things.placed(chosen.main)?.laid.lot : undefined);
export const placeHandle = () => {
  placeGrips();
  const it = chosen.main ? findItem(chosen.main) : undefined;
  handle.classList.toggle("on", !!it);
  if (!it) return forget();
  const lot = lotNow();
  standBy(
    chosen.main!,
    lot ? lot.out(lot.mid.x, lot.mid.z) : middleOf(spun(it.item.points, turnOf(it.item))),
  );
};

/* ---------- 选中、不选了 ---------- */
const settleKit = () => {
  const { main } = chosen,
    it = main ? findItem(main) : undefined;
  if (!it) {
    if (kit.owner) showKit(kit.id);
    return;
  }
  /* 几件同款一起选中的，参数一起改 */
  const same = chosen.also.filter((o) => findItem(o)?.item.id === it.item.id);
  showKit(it.item.id, [main, ...same].join("+"));
};
/**
 * 选中 owner。more 是按着 ⇧：加进来，已经选中的就去掉。
 * 只是选中，不翻开参数卡：拖一下就走的，不用每次都弹出来
 */
export const select = (owner: string | undefined, more = false, stay = false) => {
  const was = allChosen();
  /* 拖完了，还是这几件：编号可能换过（按着 ⌥ 复制出来的），参数卡跟上 */
  if (stay) {
    settleKit();
    markChosen();
    return tell();
  }
  if (more && owner && chosen.main) {
    if (was.includes(owner)) {
      const rest = was.filter((o) => o !== owner);
      chosen.main = rest[0];
      chosen.also = rest.slice(1);
    } else {
      chosen.also = was;
      chosen.main = owner;
    }
  } else {
    chosen.main = owner;
    chosen.also = [];
  }
  if (String(was) === String(allChosen())) return;
  haltTurn();
  forget();
  aim(undefined);
  if (chosen.main) {
    markChosen();
    const a = assetOf(findItem(chosen.main)?.item.id ?? "");
    handle.classList.toggle("line", a?.place === "line" && !lotNow() && !chosen.also.length);
    play(handle.firstElementChild!, { scale: 0.6, opacity: 0 });
    requestAnimationFrame(popGrips);
  } else return clearChosen();
  settleKit();
  tell();
  placeHandle();
};
/** 什么都不选了：虚线、按钮、参数卡都收走 */
const clearChosen = () => {
  chosen.main = undefined;
  chosen.also = [];
  forget();
  placeGrips();
  aim(undefined);
  picked.hide();
  if (openNow() === "card") closeBook();
  settleKit();
  tell();
  placeHandle();
};
/** 翻开参数卡，停在点到的那个部位 */
export const openCard = (x?: number, y?: number) => {
  const a = chosen.main && assetOf(findItem(chosen.main)?.item.id ?? "");
  if (!a) return;
  let page: string | undefined;
  if (x !== undefined && y !== undefined) {
    const hit = hitAt(x, y);
    if (hit && hit.owner === chosen.main) page = zoneAt(a, hit.zone, hit.stuff, hit.stuff === undefined);
  }
  if (openNow() !== "card") openBook("card", page ?? "whole");
  else if (page && page !== sheet.page) go(page);
  if (panel.lip) bring(chosen.main!, true);
  else reveal([chosen.main!]);
};

/* ---------- 改它 ---------- */
export const commitStrokes = (strokes: string | undefined) => {
  if (strokes !== undefined) set("paint.strokes", strokes);
};
type Turning = {
  owner: string;
  /** 刚拿起来时的样子 */ it: Item;
  /** 一笔画成的一整片没有正面，整块绕着正中转 */ whole: boolean;
  /** 转到哪了、要转到哪，弧度 */ at: number;
  to: number;
  halt(): void;
  stop(): void;
};
let turning: Turning | undefined;
/** 别的动作来了：还没转完的先停在这儿 */
export const haltTurn = () => {
  const t = turning;
  turning = undefined;
  t?.stop();
};
/** 转过去：带着草和影子一起转，稍微过一点再回来 */
export const turnBy = (by: number) => {
  const owner = chosen.main;
  if (!owner) return;
  let me = turning?.owner === owner ? turning : undefined;
  if (me) {
    /* 转到一半又点：手里还拿着它，接着往下转。中间不存档，不然下一帧会照着存档把旧角度再摆一遍 */
    me.halt();
    me.to += by;
  } else {
    haltTurn();
    const it = holdItem(owner, chosen.also);
    if (!it) return;
    const whole = !!lotNow(),
      at = whole ? (turnOf(it) * Math.PI) / 180 : it.yaw;
    const t: Turning = {
      owner,
      it,
      whole,
      at,
      to: at + by,
      halt: () => {},
      stop: () => {
        t.halt();
        commitStrokes(endItem());
      },
    };
    me = turning = t;
  }
  const t = me,
    from = t.at,
    face = (v: number) => {
      t.at = v;
      changeItem(t.whole ? turned(t.it, (v * 180) / Math.PI) : { yaw: ((v % 6.2832) + 6.2832) % 6.2832 });
      markChosen();
    },
    end = () => {
      if (turning !== t) return;
      turning = undefined;
      commitStrokes(endItem());
      placeHandle();
    };
  t.halt = tween(420, (k) => face(from + (t.to - from) * outBack(k, 1.1)), end);
};
const nudge = (change: (i: Item) => Partial<Item>, still: boolean) => {
  haltTurn();
  if (!chosen.main) return;
  const it = holdItem(chosen.main, chosen.also);
  if (!it) return;
  const next = change(it);
  changeItem(next, still);
  commitStrokes(endItem());
  if (next.seed !== undefined) {
    chosen.main = `${it.id}~${next.seed}`;
    settleKit();
  }
  markChosen();
  placeHandle();
  tell();
};
/** 同一样东西，换一个样子 */
export const restyle = () =>
  nudge((i) => {
    const seed = 1 + Math.floor(Math.random() * 9000),
      { vary, ...own } = i.own ?? {};
    /* 自带的场景里，有几座房子定在平常那一副上：点了随机就是想换，放开它。存下来的样式还带着别的数，不动 */
    return vary === 0 && !Object.keys(own).length ? { seed, own: undefined } : { seed };
  }, false);
export const resizeBy = (k: number) => nudge((i) => (lotNow() ? grown(i, i.r * k) : { r: i.r * k }), true);
/** 方向键：照着画面的上下左右挪一小步 */
const shove = (key: string, by: number) => {
  const { yaw } = lens,
    [u, v] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key] ?? [0, 0],
    dx = (u * Math.cos(yaw) + v * Math.sin(yaw)) * by,
    dz = (-u * Math.sin(yaw) + v * Math.cos(yaw)) * by;
  nudge((i) => ({ points: i.points.map(([x, z]): [number, number] => [x + dx, z + dz]) }), true);
};
export const remove = (owners = allChosen()) => {
  if (!owners.length) return;
  haltTurn();
  commitStrokes(removeItem(...owners));
  select(undefined);
};

/* ---------- 参数卡上的大小和朝向：边拖边摆，松手才存 ---------- */
let holding: { it: Item; owner: string } | undefined;
const LEAST = 0.4,
  MOST = 2.6;
const itemNow = () => (chosen.main ? findItem(chosen.main)?.item : undefined);
outer.item = {
  get(path) {
    const i = itemNow(),
      a = i && assetOf(i.id);
    if (!i || !a) return path === "item.size" ? 1 : 0;
    if (path === "item.size") return clamp(i.r / a.span, LEAST, MOST);
    const deg = lotNow() ? turnOf(i) : (i.yaw * 180) / Math.PI;
    return Math.round(((((deg % 360) + 540) % 360) - 180) * 10) / 10;
  },
  set(path, v, done) {
    const owner = chosen.main,
      now = itemNow(),
      a = now && assetOf(now.id);
    if (!owner || !a) return;
    if (holding?.owner !== owner) {
      haltTurn();
      const it = holdItem(owner, chosen.also);
      if (!it) return;
      holding = { it, owner };
    }
    const { it } = holding!,
      lot = !!lotNow();
    if (path === "item.size") {
      const r = a.span * (v as number);
      changeItem(lot ? grown(it, r) : { r });
    } else
      changeItem(
        lot ? turned(it, v as number) : { yaw: (((v as number) * Math.PI) / 180 + 12.5664) % 6.2832 },
      );
    markChosen();
    placeHandle();
    if (done) this.done();
  },
  done() {
    if (!holding) return;
    holding = undefined;
    commitStrokes(endItem());
    tell();
  },
};

/* ---------- 复制、粘贴 ---------- */
const MARK = "murmur:";
let clip = "",
  /** 上次贴在哪：光标没挪又贴一次，就错开一点 */ last: { x: number; z: number; n: number } | undefined;
export const styleClip: { now?: Style } = {};
const countOf = (names: string[]) =>
  names.length === 1 ? (assetOf(names[0].split("~")[0])?.name ?? "1 件") : ` ${names.length} 件`;
export const copy = () => {
  const owners = allChosen();
  if (!owners.length) return undefined;
  clip = MARK + textOf(owners);
  last = undefined;
  toast("copy", `已复制${countOf(owners)}`);
  return clip;
};
/** 贴在 at 这儿；不给就贴在原来那几件旁边 */
export const paste = (text = clip, at?: { x: number; z: number }, say = "已粘贴") => {
  if (!text.startsWith(MARK)) return false;
  let p = at;
  if (!p) {
    const i = itemNow(),
      [x, z] = i ? middleOf(i.points) : [0, 0];
    p = { x: x + 0.35, z: z + 0.25 };
  }
  if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.05) last.n++;
  else last = { ...p, n: 0 };
  const got = pasteText(text.slice(MARK.length), p.x + last.n * 0.3, p.z + last.n * 0.2);
  if (!got) return false;
  commitStrokes(got.strokes);
  chooseAll(got.names);
  toast("copy", say + countOf(got.names));
  return true;
};
const chooseAll = (names: string[]) => {
  /* 刚摆上去，下一帧才量得到脚边那一圈 */
  requestAnimationFrame(() => {
    [chosen.main, chosen.also] = [names[0], names.slice(1)];
    settleKit();
    markChosen();
    placeHandle();
    tell();
  });
};
export const duplicate = () => {
  const owners = allChosen();
  if (!owners.length) return;
  const i = itemNow()!,
    keep = clip,
    [x, z] = middleOf(i.points),
    d = clamp(i.r * 1.5, 0.25, 1.2);
  clip = MARK + textOf(owners);
  last = undefined;
  paste(clip, { x: x + d, z: z + d * 0.35 }, "已复制");
  clip = keep;
};
export const copyStyle = () => {
  const s = chosen.main && styleOf(session.doc, chosen.main);
  if (!s) return;
  styleClip.now = s;
  toast("copy", "已复制样式");
  tell();
};
/** 给选中的都穿上这一套 */
export const applyStyle = (s: Style | undefined, say = "已粘贴样式") => {
  if (!s || !chosen.main) return;
  const strokes = dress(session.doc, allChosen(), s);
  if (!strokes || strokes === session.doc.paint.strokes) {
    const fits = allChosen().some((o) => Object.keys(wear(assetOf(o.split("~")[0])!, s)).length);
    return toast("paste", fits ? "样式已经一样" : "没有可共用的样式");
  }
  commitStrokes(strokes);
  markChosen();
  if (say) toast("paste", say);
};
/** 复制着的样式，能不能用在选中的这件上 */
export const canWear = () => {
  const a = assetOf(itemNow()?.id ?? "");
  return !!a && !!styleClip.now && Object.keys(wear(a, styleClip.now)).length > 0;
};

export const mountSelect = (cursor: () => { x: number; y: number } | undefined, on: () => boolean) => {
  const bar = el("div", "bar3"),
    put = (icon: keyof typeof acts, name: string, key: string, run: () => void, cls = "") => {
      const b = button(cls, acts[icon] + `<span>${name}</span>`, "", run);
      b.title = `${name}  ${key}`;
      bar.append(b);
    };
  put("rotate", "旋转", "R", () => turnBy(Math.PI / 4), "turn");
  put("random", "随机", "T", restyle);
  put("duplicate", "复制", "⌘D", duplicate);
  put(
    "more",
    "调整",
    "↩",
    () => {
      openCard();
    },
    "tune",
  );
  put("remove", "删除", "⌫", () => remove());
  handle.append(bar);
  link.owner = () => (on() ? chosen.main : undefined);
  link.alone = () => !chosen.also.length;
  link.mark = markChosen;
  link.save = (strokes) => {
    commitStrokes(strokes);
    tell();
  };
  link.busy = (busy) => busy && haltTurn();
  mountGrips();
  onFold.add((shut) => shut && letGo());

  /** 按钮跟着它走上这么多毫秒：面板正在滑、新换的样子还在路上，这会儿它在屏幕哪里一直在变 */
  let until = 0;
  const chase = () => {
    placeHandle();
    if (performance.now() < until) requestAnimationFrame(chase);
  };
  const escort = (ms: number) => {
    const idle = performance.now() >= until;
    until = Math.max(until, performance.now() + ms);
    if (idle) chase();
  };
  new MutationObserver(() => chosen.main && escort(900)).observe(document.body, {
    attributes: true,
    attributeFilter: ["class", "data-mode"],
  });
  /* 数值变了（撤销、换小景），选中的可能已经不在了 */
  follow.always.add(() => {
    if (!chosen.main || holding) return;
    const left = allChosen().filter((o) => findItem(o));
    if (left.length !== allChosen().length) {
      [chosen.main, chosen.also] = [left[0], left.slice(1)];
      if (!chosen.main) return clearChosen();
      settleKit();
      tell();
    }
    markChosen();
    escort(400);
  });

  /* ⌘C ⌘V：走系统的剪贴板，换一个窗口也能贴；拿不到系统剪贴板就用自己记着的 */
  const typing = (e: Event) => (e.target as Element).matches?.("input:not([type=range]):not([type=color])");
  let wait = 0;
  document.addEventListener("copy", (e) => {
    if (!on() || typing(e) || !chosen.main) return;
    const t = copy();
    if (!t) return;
    e.clipboardData?.setData("text/plain", t);
    e.preventDefault();
  });
  document.addEventListener("cut", (e) => {
    if (!on() || typing(e) || !chosen.main) return;
    const t = copy();
    if (!t) return;
    e.clipboardData?.setData("text/plain", t);
    e.preventDefault();
    remove();
  });
  const pasteHere = (text?: string) => {
    const c = cursor(),
      p = c && groundAt(c.x, c.y);
    paste(text, p ? { x: p.x, z: p.z } : undefined);
  };
  document.addEventListener("paste", (e) => {
    if (!on() || typing(e)) return;
    clearTimeout(wait);
    const t = e.clipboardData?.getData("text/plain") ?? "";
    pasteHere(t.startsWith(MARK) ? t : undefined);
    e.preventDefault();
  });
  addEventListener("keydown", (e) => {
    if (!on() || typing(e)) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.altKey && e.code === "KeyC") {
      e.preventDefault();
      copyStyle();
    } else if (mod && e.altKey && e.code === "KeyV") {
      e.preventDefault();
      if (styleClip.now) applyStyle(styleClip.now);
    } else if (mod && e.code === "KeyD") {
      e.preventDefault();
      duplicate();
    } else if (mod && e.code === "KeyV" && !e.shiftKey) wait = window.setTimeout(pasteHere, 80);
    if (mod || !chosen.main) return;
    const k = e.key.toLowerCase();
    if (k === "r") turnBy((e.shiftKey ? -1 : 1) * 0.2618);
    else if (k === "t") restyle();
    else if (k === "enter" && !(e.target as Element).closest?.("button")) openCard();
    else if (k === "backspace" || k === "delete") remove();
    else if (k.startsWith("arrow") && !(e.target as Element).closest?.("button,input")) {
      e.preventDefault();
      shove(k, e.shiftKey ? 0.1 : 0.02);
    } else if (e.code === "BracketLeft") resizeBy(1 / 1.06);
    else if (e.code === "BracketRight") resizeBy(1.06);
  });
};
