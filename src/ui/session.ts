/** 现在这一整套数值：怎么改、怎么记、怎么撤销 */
import { absorb, at, clone, copy, onlyPainted, origin, parse, put, same, type Doc } from "../app/doc";
import { catchUp, isReaching, refoot, tideFrom } from "../app/brush";
import { restart } from "../app/light";
import { show } from "../app/show";
import { now } from "../app/world";
import { differences, retell } from "./retell";
import type { Item } from "./schema";
import { keep, read } from "./store";
import { toast } from "./toast";

/** 上次停在哪 */
const last = () => absorb(read<unknown>("", origin));
export const session = { doc: last() };
/** 不存成一个数的那几样（选中那件的大小、朝向），由别处来读写。path 是“名字.哪一样” */
export const outer: Record<
  string,
  {
    get(path: string): unknown;
    set(path: string, v: unknown, done: boolean): void;
    /** 松手 */ done(): void;
    /** 默认是多少。不写就没有“重置”这回事 */ initial?(path: string): unknown;
  }
> = {};
const outside = (path: string) => outer[path.slice(0, path.indexOf("."))];
export const get = <V = unknown>(path: string) => (outside(path)?.get(path) ?? at(session.doc, path)) as V;
export const initial = <V = unknown>(path: string) =>
  (path === "item.size"
    ? 1
    : path === "item.yaw"
      ? 0
      : (outside(path)?.initial?.(path) ?? at(origin, path))) as V;
/** 大小和朝向没有“原来”，不算改过 */
export const isChanged = (path: string) => !path.startsWith("item.") && !same(get(path), initial(path));
/** 动作按钮没有数值，别的都有 */
export const hasValue = (i: Item) => i.t !== "act";
export const changedIn = (items: Item[]) => items.filter((i) => hasValue(i) && isChanged(i.path));
export const isWide = () => session.doc.area.size === "meadow";

/* ---------- 画面跟着数值走 ---------- */
let frame = 0,
  /** 点一下就变很多的，要完整衔接过去；拖着滑块时跟手换 */ leap = false;
/**
 * 从 a 到 b 只是把摆着的东西调了调样子（拖“多宽”这类滑块，换颜色）。草和地面只在它脚边变，
 * 不用整片重种：那样每一步要停四五十毫秒
 */
const reshaped = (a: Doc, b: Doc) => {
  const l = differences(a, b);
  if (!l.length || !l.every((p) => p.startsWith("kit.") || p === "paint.strokes")) return false;
  const [p, q] = [a, b].map((d) => d.paint.strokes.split(";"));
  return p.length === q.length && p.every((s, i) => s === q[i] || (s[0] === "@" && q[i][0] === "@"));
};
/** 从 a 到 b 只是把铺成一整片的收走、铺回来（撤销、重做）：照着铺的样子倒着来，不用整块地重换 */
const swept = (a: Doc, b: Doc) => {
  const l = differences(a, b);
  return (
    l.length === 1 &&
    l[0] === "paint.strokes" &&
    onlyPainted(a.paint.strokes) === onlyPainted(b.paint.strokes) &&
    !!tideFrom(a, b)
  );
};
/** 划过预设时先换上看看的那一份，没存 */
let trial: Doc | undefined;
/** 简介开着：台上演的是别的，数值先不上画面 */
export const hold = { on: false };
const paint = () => {
  cancelAnimationFrame(frame);
  frame = 0;
  if (hold.on) return;
  const how = leap ? "go" : "drag",
    doc = trial ?? session.doc;
  leap = false;
  if (now.want) {
    /* 松手以后正从边往中间铺着呢，让它接着铺完 */
    if (isReaching(doc)) return;
    if (how === "drag" && reshaped(now.want, doc)) return refoot(now.want, copy(doc), "follow", true);
    /* 点一下换整套配色、换一种窗户，也只动摆着的东西：颜色染过去，形状原地换，不用整片重摆 */
    if (how === "go" && (reshaped(now.want, doc) || swept(now.want, doc))) return refoot(now.want, copy(doc));
  }
  if (how === "go") catchUp();
  show(doc, how);
};
export const draw = (big = false) => {
  leap ||= big;
  if (!frame) frame = requestAnimationFrame(paint);
};
/** 先换上看看：照 make 改一份，不存。tryOff 就复原 */
export const tryOn = (make: (d: Doc) => void) => {
  trial = clone(session.doc);
  make(trial);
  draw(true);
};
export const tryOff = () => {
  if (!trial) return;
  trial = undefined;
  draw(true);
};
/** 改了但还没画上去 */
export const isPending = () => frame !== 0;

/* ---------- 界面跟着数值走 ---------- */
type Follow = (anim: boolean) => void;
/** always 一直在屏幕上的东西；page 这一页上的控件，换页时清空。anim 是要滑过去，不要跳 */
export const follow = { always: new Set<Follow>(), page: new Set<Follow>() };
export const sync = (anim = true) => {
  for (const f of follow.always) f(anim);
  for (const f of follow.page) f(anim);
};

/* ---------- 改数值 ---------- */
let past = [JSON.stringify(session.doc)],
  cursor = 0;
/** 记下这一步，可以撤销 */
export const commit = (anim = true) => {
  const s = JSON.stringify(session.doc);
  if (s !== past[cursor]) {
    past = [...past.slice(Math.max(0, cursor - 80), cursor + 1), s];
    cursor = past.length - 1;
  }
  keep("", session.doc);
  sync(anim);
};
/** 改一项。done 是 false 时还在拖，先不记进撤销 */
export const set = (path: string, v: unknown, done = true) => {
  const o = outside(path);
  if (o) {
    o.set(path, v, done);
    return;
  }
  trial = undefined;
  put(session.doc, path, v);
  draw(done);
  if (done) commit();
};
/** 拖完了，松手 */
export const letOff = (path: string) => {
  const o = outside(path);
  if (o) o.done();
  else commit(false);
};
/** 画面上看不出变化的改动：并进眼下这一步，不让人多撤销一次 */
export const amend = (path: string, v: unknown) => {
  put(session.doc, path, v);
  past[cursor] = JSON.stringify(session.doc);
  keep("", session.doc);
  sync(false);
};
/** 一次改好几项，算一步 */
export const setAll = (values: Record<string, unknown>) => {
  trial = undefined;
  for (const [path, v] of Object.entries(values)) put(session.doc, path, v);
  draw(true);
  commit();
};
/** 换一整套 */
export const load = (d: Doc) => {
  trial = undefined;
  restart();
  session.doc = clone(d);
  leap = true;
  paint();
  commit();
};

/* ---------- 撤销 ---------- */
/** 走到第几步了，测试用 */
export const depth = () => cursor;
export const canStep = (n: number) => past[cursor + n] !== undefined;
export const step = (n: number) => {
  if (!canStep(n)) return;
  const before = session.doc;
  trial = undefined;
  cursor += n;
  session.doc = parse(past[cursor]);
  keep("", session.doc);
  leap = true;
  paint();
  sync();
  toast(n < 0 ? "undo" : "redo", retell(before, session.doc, n < 0));
};
