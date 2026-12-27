/** 编辑的托盘：平时是“选择”，点哪件选哪件，拖着就能挪；挑一样新的，光标上就拿着它，点一下放下 */
import { assetOf } from "../assets";
import { dragTo, gripAt, groundAt, inland, type Grip } from "../app/aim";
import { life } from "../app/alive";
import {
  adopt,
  beginCopies,
  beginItem,
  cancelItem,
  changeItem,
  endItem,
  hitAt,
  holdItem,
  isBuilding,
  isWild,
  itemAt,
  previewOf,
  type Item,
} from "../app/build";
import { ghost, lens, now, stage, toy, waters } from "../app/world";
import { snap } from "../engine/paint/strokes";
import { touchOf, wouldFill } from "../engine/things/lot";
import type { Asset, Group } from "../engine/things/types";
import { hands } from "./art/brush";
import { bench, sync as syncBench } from "./bench";
import { $, body, button, clamp, el, wiggle } from "./dom";
import { ring } from "./easel";
import { GROUPS, inGroup, drawnMark, thumbOf } from "./kit";
import { bring } from "./framing";
import { letGoGrip } from "./grips";
import { panel, room } from "./panel";
import { amend, isWide } from "./session";
import { ownFor, saved, savedIn } from "./saved";
import {
  aim,
  allChosen,
  chosen,
  commitStrokes,
  haltTurn,
  markChosen,
  mountSelect,
  openCard,
  placeHandle,
  select,
} from "./select";
import { keep, read } from "./store";
import { hush, toast } from "./toast";
import { WEDGE, dial, makeBlob, makeBubble, reel } from "./tray";

type Slot = "hand" | Group;
type State = {
  slot: Slot;
  /** 每一类现在挑的是哪样 */ pick: Partial<Record<Group, string>>;
  /** 每样东西放多大，0 到 1，0.5 是原大小 */ size: Record<string, number>;
  /** 上一回挑的是哪一类 */ last: Group;
};
export const shelfState = {
  on: false,
  last: "tree" as Group,
  /** 正摊开着一片在挑 */ picking: false,
  /** 下一个放出来的是第几个样子、朝哪 */ seed: 1 + Math.floor(Math.random() * 9000),
  yaw: undefined as number | undefined,
  pick: {} as State["pick"],
  size: {} as State["size"],
  ...read<Partial<State>>(".shelf", {}),
  slot: "hand" as Slot,
};
const S = shelfState,
  save = () => keep(".shelf", { pick: S.pick, size: S.size, last: S.last }),
  shelf = $("#shelf");
/** 每一类挑着的写成“东西”，存过的样式写成“东西@样式” */
const pickOf = (g: Group) => S.pick[g]?.split("@")[0];
/** 挑着的那套样式还在，就用它；删掉了就当是原来那样 */
const ownPick = (g: Group) => (savedIn(g).some((s) => s.key === S.pick[g]) ? S.pick[g] : undefined);
/** 手里拿着哪样东西 */
const asset = (): Asset | undefined => {
  if (S.slot === "hand") return undefined;
  const l = inGroup(S.slot);
  return l.find((a) => a.id === pickOf(S.slot as Group)) ?? l[0];
};
/** 没调过大小时：房子在小块上先缩一点，不然一座就占去半块地 */
const sizeOf = (a: Asset) => S.size[a.id] ?? (a.group === "build" && !isWide() ? 0.41 : 0.5),
  scaleOf = (a: Asset) => 2.4 ** ((sizeOf(a) - 0.5) * 2),
  radiusOf = (a: Asset) => a.span * scaleOf(a);

/* ---------- 光标上拿着的那一件 ---------- */
/** 拿在手里离地多高，米 */
const LIFT = 0.05;
let just: { x: number; z: number; r: number } | undefined,
  over: { x: number; y: number } | undefined,
  /** 光标压着场上的哪一件 */ under: string | undefined;
/** 正面朝着镜头，再随便偏一点 */
const facing = (x: number, z: number) => {
  const c = stage.camera.position,
    a = asset();
  if (S.yaw !== undefined) return S.yaw;
  const front = Math.atan2(c.x - x, c.z - z);
  return a && (a.group === "tree" || a.group === "stone" || a.group === "shrub" || a.group === "plant")
    ? (S.seed * 2.399) % 6.283
    : front + ((a?.turn ?? 0) * Math.PI) / 180 + (((S.seed * 0.618) % 1) - 0.5) * 0.5;
};
const itemOf = (a: Asset, x: number, z: number): Item => ({
  id: a.id,
  yaw: ((facing(x, z) % 6.2832) + 6.2832) % 6.2832,
  seed: S.seed,
  r: radiusOf(a),
  points: [[x, z]],
  own: S.slot === "hand" ? undefined : ownFor(S.pick[S.slot]),
});
const footOf = (i: Item) => {
  const f = previewOf(i)?.laid.feet ?? [];
  return Math.max(0.08, ...f.slice(0, 1).map((q) => Math.max(q.rx, q.rz) + 0.06));
};
/** 单件往地块里收，别悬在外面。返回它最后站在哪 */
const tuck = (i: Item) => {
  const [x, z] = i.points[0],
    laid = previewOf(i)?.laid;
  let rx = 0.06,
    rz = 0.06;
  /* 墙、桌腿、树干这些硬的都要踩在地上；没有硬的（花草）就看脚印的大半 */
  for (const b of laid?.blocks ?? []) {
    if (b.t === "ball") continue;
    const [c, s] = b.t === "slab" ? [Math.abs(Math.cos(b.yaw)), Math.abs(Math.sin(b.yaw))] : [1, 0],
      [u, v] = b.t === "slab" ? [b.rx * c + b.rz * s, b.rx * s + b.rz * c] : [b.r, b.r];
    rx = Math.max(rx, Math.abs(b.x - x) + u);
    rz = Math.max(rz, Math.abs(b.z - z) + v);
  }
  if (!laid?.blocks?.length) rx = rz = footOf(i) * 0.7;
  const p = inland({ x, z }, rx, rz);
  i.points = [[p.x, p.z]];
  return p;
};
/** 睡莲、荷花要放在水里：光标不在水上就放不下 */
const dry = (a: Asset | undefined, p: { x: number; z: number }) =>
    !!a?.wet && !((waters.at(p.x, p.z)?.d ?? 0) > 0.02),
  needWater = (a: Asset) => toast("water", `${a.name}要放在水里`);
const hover = (x: number, y: number) => {
  over = { x, y };
  if (!S.on) return;
  const a = asset(),
    p = groundAt(x, y),
    cv = stage.canvas;
  if (!a) {
    const was = under;
    under = itemAt(x, y);
    if (under && under !== was) life.greet(under);
    cv.style.cursor = under ? (chosen.main === under ? "move" : "pointer") : "";
    ring.show(false);
    aim(under);
    return;
  }
  cv.style.cursor = p ? "none" : "grab";
  if (!p) {
    ghost.hold(undefined);
    return ring.show(false);
  }
  const i = itemOf(a, p.x, p.z);
  if (a.place === "point") Object.assign(p, tuck(i));
  if (dry(a, p)) {
    ghost.hold(undefined);
    cv.style.cursor = "not-allowed";
    ring.at(p.x, p.z, 0.16, true);
  } else if (a.place === "line") {
    ghost.hold(undefined);
    ring.at(p.x, p.z, i.r);
  } else {
    /* 刚放下的那件还在光标底下，下一件先不拿出来，挪开一点再说 */
    if (just && Math.hypot(p.x - just.x, p.z - just.z) < just.r) {
      ghost.hold(undefined);
      return ring.show(false);
    }
    just = undefined;
    ghost.hold(previewOf(i), LIFT);
    /* 小东西脚下画个圈好对准；大的自己就看得清，圈反而盖在它身上 */
    const r = footOf(i);
    if (r < 0.26) ring.at(p.x, p.z, r);
    else ring.show(false);
  }
};
const refresh = () => {
  if (over) hover(over.x, over.y);
};
/** 下一次要拿到手里的，先把零件造着，拿起来的时候才不用等 */
const readyNext = () => {
  const a = asset();
  if (a?.place === "point") ghost.prepare(previewOf(itemOf(a, just?.x ?? 0, just?.z ?? 0)));
};
/** 换样子 */
const reroll = () => {
  S.seed = 1 + Math.floor(Math.random() * 9000);
  readyNext();
  refresh();
};
const spin = (by = Math.PI / 4) => {
  const g = over ? groundAt(over.x, over.y) : undefined;
  S.yaw = (S.yaw ?? facing(g?.x ?? 0, g?.z ?? 0)) + by;
  refresh();
};

/* ---------- 按下、拖动、松手 ---------- */
type Drag = {
  id: number;
  mode: "new" | "line" | "move";
  at: { x: number; z: number };
  start: { x: number; y: number };
  moved: boolean;
  item?: Item;
  /** 按住的是哪件 */ owner?: string;
  /** 按到了它的哪一点，在哪个面上拖 */ grip?: Grip;
  /** 按着 ⌥：拖的是复制出来的 */ copy?: boolean;
  /** 复制以前选着的是谁，反悔时要还回去 */ before?: typeof chosen;
  /** 按下的时候它是不是已经选中了 */ had?: boolean;
  more?: boolean;
  /** 手指最新在哪。第二根手指放上来时，连它一起交给镜头 */ last: PointerEvent;
};
/** 首尾碰上了没有：碰上了，圈就亮着，松手就铺满。at 是光标圈画在哪 */
const closing = (item: Item, p: { x: number; z: number }) => {
  const a = assetOf(item.id),
    { points, r } = item;
  if (!a?.fills || now.want.kit[`${a.id}:whole`] === false || points.length < 6) return undefined;
  const [x, z] = points[0],
    long = points.reduce(
      (s, q, i) => s + (i ? Math.hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) : 0),
      0,
    );
  if (!wouldFill(points, r)) return undefined;
  return Math.hypot(p.x - x, p.z - z) < touchOf(r, long) ? { x, z } : p;
};
let drag: Drag | undefined,
  /** 按在空地上的那一下从哪开始 */ idle: Drag["start"] | undefined,
  /** 手指刚碰到屏幕：是要放东西，还是要两指缩放，等它动了、抬了，或者停一小会儿再说 */
  wait: { e: PointerEvent; timer: number } | undefined,
  /** 光标最新到了哪，下一帧再算 */ todo: PointerEvent[] = [],
  frame = 0;
const step = () => {
  frame = 0;
  const d = drag,
    list = todo;
  todo = [];
  if (!d || !list.length) return;
  const last = list[list.length - 1],
    p = d.grip ? dragTo(last.clientX, last.clientY, d.grip) : groundAt(last.clientX, last.clientY);
  if (!p) return;
  if (d.mode === "move" && !d.item) {
    /* 真的拖起来了才拿起它。按着 ⌥ 的，原来那件留在原地 */
    haltTurn();
    if (d.copy) {
      const made = beginCopies(allChosen());
      if (!made) return;
      d.before = { ...chosen };
      d.item = made.item;
      [chosen.main, chosen.also] = [made.names[0], made.names.slice(1)];
    } else d.item = holdItem(chosen.main!, chosen.also);
  }
  if (!d.item) return;
  if (d.mode === "line") {
    const pts = d.item.points,
      gap = Math.max(0.03, d.item.r * 0.16);
    for (const e of list) {
      const q = groundAt(e.clientX, e.clientY),
        z = pts[pts.length - 1];
      if (q && Math.hypot(q.x - z[0], q.z - z[1]) >= gap) pts.push([q.x, q.z]);
    }
    changeItem({ points: [...pts] }, "follow");
    /* 快碰到起笔了：光标圈吸过去，亮一下 */
    const shut = closing(d.item, p),
      at = shut ?? p;
    ring.at(at.x, at.z, d.item.r, false, !!shut && shut !== p);
    ring.light(!!shut);
    if (shut) hintOnce("ring", "drag", "首尾相接，自动填满");
  } else if (d.mode === "new") {
    /* 按住往哪边拖，正面就朝哪边 */
    const dx = p.x - d.at.x,
      dz = p.z - d.at.z;
    if (Math.hypot(dx, dz) < 0.12) return;
    S.yaw = Math.atan2(dx, dz);
    changeItem({ yaw: ((S.yaw % 6.2832) + 6.2832) % 6.2832 });
  } else {
    /* 一格一格地挪：一笔画的每个点都落在一厘米的格子上，整个挪了还是原来的形状 */
    const dx = snap(p.x - d.at.x),
      dz = snap(p.z - d.at.z),
      from = d.item.points;
    const to = { ...d.item, points: from.map(([x, z]): [number, number] => [x + dx, z + dz]) };
    if (from.length === 1 && !chosen.also.length) {
      const at = tuck(to);
      /* 拖出了水面：留在刚才那儿，等光标回到水上 */
      if (dry(assetOf(d.item.id), at)) return;
    }
    changeItem({ points: to.points });
    markChosen();
    placeHandle();
  }
};
const finish = () => {
  const d = drag;
  if (todo.length) step();
  cancelAnimationFrame(frame);
  frame = 0;
  drag = undefined;
  body.classList.remove("drawing");
  ring.press(false);
  ring.light(false);
  if (!d) return;
  if (d.mode === "move") {
    if (d.item) {
      commitStrokes(endItem());
      select(chosen.main, false, true);
      return placeHandle();
    }
    /* 只是点了一下：选中它，翻开参数卡。按着 ⇧ 的，已经选中的就去掉 */
    if (d.more && d.had) select(d.owner, true);
    else if (!d.more) {
      select(d.owner);
      if (panel.side) openCard(d.start.x, d.start.y);
    }
    return;
  }
  if (d.mode === "new" && d.item) {
    const [x, z] = d.item.points[0];
    just = { x, z, r: Math.max(0.16, footOf(d.item) * 1.25) };
    ring.show(false);
  }
  /* 路和田整笔画在水面上：石头会全沉在水底，看不见。说一声，不留下这一笔 */
  const it = d.mode === "line" ? d.item : undefined,
    kind = it && assetOf(it.id)!;
  if (
    it &&
    (kind!.group === "path" || kind!.group === "plant") &&
    it.points.filter(([x, z]) => (waters.at(x, z)?.d ?? 0) > 0.05).length > it.points.length * 0.9
  ) {
    cancelItem();
    toast("water", `${kind!.name}不能铺在水里`);
    return;
  }
  commitStrokes(endItem());
  /* 手机上看不全的，镜头让一让 */
  if (d.mode === "new" && d.item && panel.lip) bring(`${d.item.id}~${d.item.seed}`);
  /* 放完一件，手里换成下一个样子 */
  S.yaw = undefined;
  reroll();
};
export const abandonItem = () => {
  if (!drag) return false;
  /* 按着 ⌥ 拖出来的那件不要了：选中的还是原来那件 */
  if (drag.before) Object.assign(chosen, drag.before);
  drag = undefined;
  todo = [];
  body.classList.remove("drawing");
  ring.press(false);
  ring.light(false);
  if (isBuilding()) cancelItem();
  markChosen();
  return true;
};
/** 不等了，照刚才按下的地方开始 */
const begin = () => {
  const e = wait?.e;
  if (!e) return;
  clearTimeout(wait!.timer);
  wait = undefined;
  if (!press(e, true)) lens.adopt(e);
};
/** 自己长在那儿的：换成一模一样的摆件再动它 */
const owned = (o: string | undefined) => {
  if (!o || !isWild(o)) return o;
  const made = adopt(o);
  if (made) amend("paint.strokes", made.strokes);
  return made?.name;
};
/** 选中 o，翻开参数卡，停在点到的部位 */
export const pickAt = (o: string, x: number, y: number) => {
  select(owned(o));
  if (panel.side) openCard(x, y);
};
const press = (e: PointerEvent, sure = false) => {
  if (!S.on || lens.space || e.button) return false;
  const first = drag?.last ?? wait?.e;
  if (first || idle) {
    idle = undefined;
    if (!first) return false;
    clearTimeout(wait?.timer);
    wait = undefined;
    abandonItem();
    ring.show(false);
    lens.adopt(first);
    return false;
  }
  haltTurn();
  const spot = asset() ? groundAt : itemAt;
  if (!sure && e.pointerType === "touch" && spot(e.clientX, e.clientY)) {
    wait = { e, timer: window.setTimeout(begin, 140) };
    stage.canvas.setPointerCapture(e.pointerId);
    return true;
  }
  /* 开始摆了，挑样子的那一片就让开 */
  showKinds(false);
  const p = groundAt(e.clientX, e.clientY),
    a = asset(),
    start = { x: e.clientX, y: e.clientY };
  if (!a) {
    const hit = hitAt(e.clientX, e.clientY),
      o = owned(hit?.owner);
    if (!o) {
      /* 点空地是不选了；拖着空地走是挪镜头，还选着 */
      idle = start;
      return false;
    }
    /* 拖了谁，就选中谁；已经选中了几件的，拖其中一件，几件一起走 */
    const had = allChosen().includes(o);
    if (!had) select(o, e.shiftKey);
    drag = {
      id: e.pointerId,
      mode: "move",
      at: hit!.at,
      grip: gripAt(e.clientX, e.clientY, hit!.at),
      start,
      moved: false,
      owner: o,
      had,
      more: e.shiftKey,
      copy: e.altKey,
      last: e,
    };
  } else {
    if (!p) return false;
    const item = itemOf(a, p.x, p.z);
    if (a.place === "point") Object.assign(p, tuck(item));
    /* 光标上正拿着整座的，就从那么高落下来；手指点的没有这一座，从高一点的地方边长大边落下 */
    const drop = ghost.holds(a.id) ? { lift: LIFT } : { lift: 0.2, small: true };
    ghost.hold(undefined);
    if (dry(a, p)) {
      needWater(a);
      return false;
    }
    select(undefined);
    if (a.place === "line") beginItem(item, "follow");
    else beginItem(item, false, drop);
    const mode = a.place === "line" ? "line" : "new";
    drag = { id: e.pointerId, mode, at: p, start, moved: false, item, last: e };
    ring.press(true);
  }
  stage.canvas.setPointerCapture(e.pointerId);
  body.classList.add("drawing");
  return true;
};

/* ---------- 托盘 ---------- */
const row = el("div", "slots"),
  cells = new Map<Slot, HTMLButtonElement>(),
  { blob, slide } = makeBlob(() => cells.get(S.slot)),
  strip = reel(row),
  bubble = makeBubble(bench, () => room().w);
const onShelfState = new Set<() => void>(),
  tell = () => {
    for (const f of onShelfState) f();
  };
/** 头一回拿起点着放的、拖着画的，各说一句怎么用，以后不再说 */
const told = read<{ point?: boolean; line?: boolean; ring?: boolean }>(".told", {}),
  hintOnce = (what: keyof typeof told, icon: string, text: string) => {
    if (told[what]) return;
    told[what] = true;
    keep(".told", told);
    toast(icon, text, undefined, 2800);
    hinting = what;
    setTimeout(() => (hinting = undefined), 2800);
  };
let hintAt = 0,
  /** 正亮着的是哪一句 */ hinting: keyof typeof told | undefined;
const hint = (wait: number) => {
  clearTimeout(hintAt);
  hintAt = window.setTimeout(() => {
    const how = asset()?.place;
    if (!S.on || !how) return;
    if (how === "line") hintOnce(how, "drag", "按住拖动绘制");
    else hintOnce(how, "tap", "点击放置");
  }, wait);
};
export const choose = (slot: Slot, id?: string) => {
  S.slot = slot;
  if (slot !== "hand") S.last = slot;
  just = undefined;
  if (id) S.pick = { ...S.pick, [slot]: id };
  save();
  S.yaw = undefined;
  if (slot !== "hand") select(undefined);
  const a = asset();
  /* 场上一滴水都没有，挑的时候就先说，不等他点了没反应 */
  if (id && a?.wet && !waters.basin) needWater(a);
  if (!a) {
    ghost.hold(undefined);
    ring.show(false);
  }
  readyNext();
  /* 上一样的提示还亮着，就先收了：线和点的说法不一样 */
  if (hinting && hinting !== a?.place) hush();
  hint(350);
  ring.ink("#fff3c4");
  aim(undefined);
  ring.feel(1, 1, 1, 0);
  tell();
  refresh();
};
/* 手里拿着新的，调下一件多大 */
const size = dial({
  art: WEDGE,
  label: "大小",
  least: 0,
  read: () => (asset() ? sizeOf(asset()!) : 0.5),
  write: (v) => {
    const a = asset();
    if (!a) return;
    S.size = { ...S.size, [a.id]: v };
    save();
    tell();
    refresh();
  },
  say: () => {
    const a = asset();
    if (!a) return "大小";
    const k = scaleOf(a),
      w = k * a.span * 200;
    return a.place === "line"
      ? w < 100
        ? `宽 ${Math.round(w)} 厘米`
        : `宽 ${(w / 100).toFixed(1)} 米`
      : `${k.toFixed(2)} 倍`;
  },
  fits: () => !!asset(),
});
const kinds = (g: Group) => {
  const cell = (a: Asset, key: string, img: string, name: string) => {
    const b = button("kind", img + drawnMark(a.id) + `<span>${name}</span>`, "", () => {
      choose(g, key);
      wiggle(b);
      /* 挑好就让开，不然它盖着半块地。让人看清挑中了哪个再收 */
      setTimeout(() => showKinds(false), 240);
    });
    b.dataset.id = key;
    b.title = a.name;
    return b;
  };
  return [
    ...inGroup(g).map((a) => cell(a, a.id, thumbOf(a.id), a.name)),
    ...savedIn(g).map((s) => cell(assetOf(s.id)!, s.key, `<img class="mine" alt="" src="${s.img}">`, s.name)),
  ];
};
/** 那一片里现在排着哪些 */
let laid = "";
/** 光标离开那一片、往地上走了：也收起来。只是擦个边、从格子挪过去时路过中间那条缝，不算 */
const wander = (x: number, y: number) => {
  if (!bubble.on || drag) return;
  const near = (e: Element, more: number) => {
    const r = e.getBoundingClientRect();
    return x > r.left - more && x < r.right + more && y > r.top - more && y < r.bottom + more;
  };
  if (!near(bubble.e, 26) && !near(bench, 26)) showKinds(false);
};
/** want：打开、收起；不给就照现在的样子刷新 */
const showKinds = (want?: boolean) => {
  const a = asset();
  if (!S.on || !a || want === false) {
    S.picking = false;
    bubble.close();
    return syncBench();
  }
  if (want === undefined && !bubble.on) return;
  /* 先把那一排类别摆出来，才知道那一片从哪一格冒出来 */
  S.picking = true;
  syncBench();
  const g = S.slot as Group;
  const n = inGroup(g).length + savedIn(g).length,
    now = g + saved.turn,
    fresh = laid !== now || bubble.showing !== g;
  bubble.e.classList.toggle("many", n > 7);
  /* 一行放几个：样数少的排两行，多的排三行，再多就往宽里放，最多十二个，还放不下的往下滚 */
  bubble.e.style.setProperty("--cols", String(Math.min(12, Math.ceil(n / (n > 20 ? 3 : 2)))));
  if (fresh) bubble.showing = "";
  laid = now;
  bubble.open(g, cells.get(g)!, fresh ? kinds(g) : []);
  for (const b of bubble.e.querySelectorAll<HTMLElement>("[data-id]"))
    b.setAttribute("aria-pressed", String(b.dataset.id === (ownPick(g) ?? a.id)));
  /* 几十样的时候，正挑着的那样可能在底下：打开就滚到它 */
  if (!fresh && want === undefined) return;
  const picked = bubble.e.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (picked) bubble.e.scrollTop = picked.offsetTop - (bubble.e.clientHeight - picked.offsetHeight) / 2;
};

/** 编辑的托盘上来、下去。谁先谁后由 mode.ts 管 */
export const shelfMode = (on: boolean, slot: Slot = "hand") => {
  if (S.on === on) return;
  S.on = on;
  toy.sleep(on);
  lens.spacePans = on;
  shelf.inert = !on;
  over = undefined;
  if (on) {
    choose(slot);
    slide(true);
    strip.show(cells.get(S.slot), true);
    return;
  }
  abandonItem();
  select(undefined);
  ghost.hold(undefined);
  ring.show(false);
  aim(undefined);
  S.picking = false;
  bubble.close();
  stage.canvas.style.cursor = "grab";
};
/** 按 Esc 退出去，由 mode.ts 接上 */
export const leaveFor = { play: () => {} };
/** 去挑摆件：摊开上一回挑的那一类 */
export const pickKinds = () => {
  /* 直接到“挑”这一层，不先经过“拿着” */
  S.picking = true;
  if (S.slot === "hand") choose(S.last);
  if (lens.pitch < 0.3) lens.overlook(0.42, 0);
  showKinds(true);
};

export const mountShelf = () => {
  row.append(blob);
  const add = (slot: Slot, html: string, name: string, tip: string) => {
    const b = button("", html + `<span>${name}</span>`, tip, () => {
      /* 再点一次同一格，就把那一片收起来 */
      const shut = bubble.on && S.slot === slot;
      choose(slot);
      if (slot !== "hand" && lens.pitch < 0.3) lens.overlook(0.42, 0);
      showKinds(!shut);
      wiggle(b);
    });
    b.title = tip;
    b.dataset.slot = slot;
    cells.set(slot, b);
    row.append(b);
  };
  for (const [g, name] of GROUPS) if (inGroup(g).length) add(g, `<i class="thumb"></i>`, name, name);
  const turn = button("again", hands.turn + "<span>旋转</span>", "旋转", () => {
      spin();
      wiggle(turn);
    }),
    roll = button("again", hands.roll + "<span>随机</span>", "随机换一个样子", () => {
      reroll();
      wiggle(roll);
    }),
    more = el("div", "holding"),
    /* 一层一层走的时候：手里拿着哪样。点它回去再挑 */
    chip = button("chip bit", `<i class="thumb"></i><span></span>`, "换一样", () => showKinds(true));
  turn.title = "旋转  R";
  roll.title = "随机  T";
  more.append(size.e, turn, roll);
  shelf.append(chip, row, el("hr"), more);
  bench.append(bubble.e);
  mountSelect(
    () => over,
    () => S.on,
  );
  onShelfState.add(() => {
    for (const [slot, b] of cells) {
      b.setAttribute("aria-pressed", String(slot === S.slot));
      const i = b.querySelector(".thumb");
      if (!i || slot === "hand") continue;
      const l = inGroup(slot),
        id = (l.find((a) => a.id === pickOf(slot)) ?? l[0]).id;
      if ((i as HTMLElement).dataset.id === id) continue;
      (i as HTMLElement).dataset.id = id;
      i.innerHTML = thumbOf(id);
    }
    size.sync();
    const a = asset();
    turn.toggleAttribute("inert", !a || a.place === "line");
    if (a && chip.dataset.id !== a.id) {
      chip.dataset.id = a.id;
      chip.firstElementChild!.innerHTML = thumbOf(a.id);
      chip.lastElementChild!.textContent = a.name;
    }
    if (!S.on) return;
    syncBench();
    slide();
    strip.show(cells.get(S.slot));
    showKinds();
  });
  tell();
  const refit = () => S.on && showKinds();
  new MutationObserver(refit).observe(body, { attributes: true, attributeFilter: ["class", "data-mode"] });
  addEventListener("resize", refit);
  new ResizeObserver(() => slide(true)).observe(row);

  const cv = stage.canvas;
  lens.claims.unshift((e) => press(e));
  cv.addEventListener("pointermove", (e) => {
    if (!S.on) return;
    if (wait?.e.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - wait.e.clientX, e.clientY - wait.e.clientY) < 6) return;
      begin();
    }
    if (!drag) {
      if (!e.buttons && e.pointerType !== "touch") {
        wander(e.clientX, e.clientY);
        hover(e.clientX, e.clientY);
      } else {
        ring.show(false);
        ghost.hold(undefined);
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    drag.last = e;
    if (Math.hypot(e.clientX - drag.start.x, e.clientY - drag.start.y) > 5) drag.moved = true;
    if (!drag.moved) return;
    todo.push(...(e.getCoalescedEvents?.() ?? [e]));
    frame ||= requestAnimationFrame(step);
  });
  for (const n of ["pointerup", "pointercancel"] as const)
    cv.addEventListener(n, (e) => {
      /* 点空地：不选了 */
      if (idle && n === "pointerup" && !e.shiftKey && Math.hypot(e.clientX - idle.x, e.clientY - idle.y) < 5)
        select(undefined);
      idle = undefined;
      if (wait?.e.pointerId === e.pointerId) {
        if (n === "pointerup") begin();
        else clearTimeout(wait.timer);
        wait = undefined;
      }
      if (e.pointerId !== drag?.id) return;
      if (n === "pointercancel") abandonItem();
      else finish();
      if (e.pointerType !== "touch") return;
      over = undefined;
      ring.show(false);
      aim(undefined);
      ghost.hold(undefined);
    });
  cv.addEventListener("pointerleave", () => {
    if (drag || !S.on) return;
    over = undefined;
    ring.show(false);
    aim(undefined);
    ghost.hold(undefined);
  });
  const moved = lens.onMove;
  lens.onMove = () => {
    moved?.();
    if (!S.on) return;
    placeHandle();
    if (over && !drag) hover(over.x, over.y);
  };
  addEventListener("keydown", (e) => {
    if ((e.target as Element).matches?.("input:not([type=range])") || e.metaKey || e.ctrlKey) return;
    if (!S.on) return;
    const k = e.key.toLowerCase();
    if (k === "escape") {
      if (letGoGrip() || abandonItem()) return e.stopImmediatePropagation();
      if (body.classList.contains("bare")) return;
      e.stopImmediatePropagation();
      if (S.slot !== "hand") return choose("hand");
      if (chosen.main) return select(undefined);
      leaveFor.play();
      return;
    }
    const a = asset();
    if (!a) return;
    if (k === "r") spin(e.shiftKey ? -0.2618 : 0.2618);
    else if (k === "t") reroll();
    else if (e.code === "BracketLeft" || e.code === "BracketRight") {
      S.size = { ...S.size, [a.id]: clamp(sizeOf(a) + (e.code === "BracketRight" ? 0.05 : -0.05), 0, 1) };
      save();
      tell();
      refresh();
    }
  });
};
