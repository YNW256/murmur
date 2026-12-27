/**
 * 把一套颜色染到网页上，一小块一小块来。
 *
 * 颜色是写在样式变量里的。变量会往下传：改了根上的一个，全页三千多个元素都要重算一遍样式，不管用没用到它，
 * 开着设置拖时间，一帧要多花六到十毫秒。所以颜色连着变的时候，根上先不动：
 *   大块的底（纸、书脊、条子）写在不往下传的变量上，每帧都跟上；
 *   里头的字、格子、小图拆成一块一块，轮着换，一帧只换几块，一轮下来也就几帧；
 *   停下来了，再写一次根上的，把临时写的都收掉，样样对齐。
 */
type Inks = Record<string, string>;
/**
 * 哪几样有大块的底，用得着哪几种底色。写在不往下传的变量 --g-… 上：样式表里凡是拿纸色当底的，都写成
 * var(--g-paper, var(--paper))。这会儿该用哪种底还是样式表说了算（“编辑”收起来是黄的，拉开才是条子的白），这里只管跟上颜色
 */
const GROUNDS: [select: string, of: string[]][] = [
  /* 根上的底色不能碰：一碰，全页又要重算 */ ["body", ["spine"]],
  ["#book", ["spine", "spine2"]],
  ["#sheet, #under, #gauge, #about .paper", ["paper", "paper2"]],
  ["#quick, #about .acts", ["bar"]],
  ["#bench .shell", ["bar", "pick"]],
  ["#tools button, #side button, .perch, .bar3, #howto, .bubble", ["paper"]],
];
for (const k of new Set(GROUNDS.flatMap(([, of]) => of)))
  try {
    CSS.registerProperty({ name: "--g-" + k, syntax: "*", inherits: false });
  } catch {
    /* 老浏览器没有这个，照样往下传，只是慢一点 */
  }
/** 一帧换多少个元素，歇多久算停下来了，毫秒 */
const BITE = 180,
  REST = 170,
  /** 换不动的机器，拖着的时候两下之间就隔得久，等长一点才算停 */ LONG_REST = 600,
  /**
   * 换了色的那一帧比这还久（毫秒），就是这台机器换不动：歇上这一帧的十几倍再换下一回，花在换色上的不到一成。
   * 安卓上浏览器把按钮重新画一遍，要和草地抢同一块显卡，几颗小按钮每帧跟着换色，一帧就要一百毫秒
   */ SLOW = 25,
  EASE = 14,
  /** 一直没停（时间自己在走）也隔这么久收一次尾，免得新冒出来的小窗拿到的是老颜色 */ LONG = 4000;
const root = document.documentElement;
let want: Inks = {},
  /** 根上写着的 */ based: Inks = {},
  /** 这一轮还没轮到的 */ queue: HTMLElement[] = [],
  /** 临时写过颜色的 */ dyed = new Set<HTMLElement>(),
  grounds: [e: HTMLElement, of: string[]][] = [],
  raf = 0,
  timer = 0,
  /** 从上次收尾到现在，几时开始变的 */ since = 0,
  /** 这一轮开始以后，颜色又变了 */ fresh = false,
  /** 大块的底写着的是哪一套 */ painted: Inks | undefined,
  /** 到哪一刻才换下一回，0 是不用等 */ until = 0;

const sizeOf = (e: Element) => e.getElementsByTagName("*").length + 1;
/** 拆成一块一块：元素太多的就往里拆 */
const split = (e: Element, into: HTMLElement[]) => {
  if (!(e instanceof HTMLElement) || e.tagName === "SCRIPT" || e.tagName === "CANVAS") return;
  if (sizeOf(e) <= BITE || !e.children.length) return void into.push(e);
  /* 整个拿掉了的（收着的托盘、面板）不用管，一两帧就能轮完；只是藏着的照样换，它下一刻可能就翻出来（简介翻页） */
  for (const k of e.children) if (k instanceof HTMLElement && (k.checkVisibility?.() ?? true)) split(k, into);
};
/** 看得见的才染。一问就要把样式算一遍，所以一轮只在开头问一次 */
const seen = (e: HTMLElement) => e.checkVisibility?.({ visibilityProperty: true }) ?? !!e.offsetParent;
const deal = () => {
  queue = [];
  const tops = [...document.body.children].filter((e) => e instanceof HTMLElement && seen(e));
  for (const e of tops) split(e, queue);
  grounds = GROUNDS.flatMap(([q, of]) =>
    [...document.querySelectorAll<HTMLElement>(q)].filter(seen).map((e): [HTMLElement, string[]] => [e, of]),
  );
};
const put = (e: HTMLElement) => {
  for (const [k, v] of Object.entries(want)) e.style.setProperty("--" + k, v);
  dyed.add(e);
};
/** 根上写一次，临时的都收掉。这一下要重算全页，所以只在停下来的时候做 */
const settle = () => {
  cancelAnimationFrame(raf);
  clearTimeout(timer);
  raf = timer = 0;
  queue = [];
  fresh = false;
  for (const [k, v] of Object.entries(want)) if (based[k] !== v) root.style.setProperty("--" + k, v);
  based = { ...want };
  for (const e of dyed) for (const k of Object.keys(want)) e.style.removeProperty("--" + k);
  dyed.clear();
  for (const [e, of] of grounds) for (const k of of) e.style.removeProperty("--g-" + k);
  grounds = [];
  painted = undefined;
};
/** 换了色以后看三帧，照最久的那一帧定下一回：重画是在后台做的，不一定卡在当下这一帧 */
let weighing = false;
const weigh = (now: number) => {
  if (weighing) return;
  weighing = true;
  let n = 3,
    last = now,
    top = 0;
  const see = (t: number) => {
    /* 切走再回来的那一下不算 */
    top = Math.max(top, Math.min(400, t - last));
    last = t;
    if (--n) return void requestAnimationFrame(see);
    until = top > SLOW ? now + top * EASE : 0;
    weighing = false;
  };
  requestAnimationFrame(see);
};
/** 两套颜色差多少，照纸和字来看，0 到 255 */
const far = (a: Inks, b: Inks) =>
  Math.max(
    ...["paper", "ink"].flatMap((k) =>
      [1, 3, 5].map(
        (i) => Math.abs(parseInt((a[k] ?? "").slice(i, i + 2), 16) - parseInt(b[k].slice(i, i + 2), 16)) || 0,
      ),
    ),
  );
const step = () => {
  raf = 0;
  const now = performance.now();
  /* 白天翻到夜里这种差得多的不能拖：纸已经暗了，字还是白天的，就看不见了 */
  if ((now < until || (until && weighing)) && far(painted ?? based, want) < 36)
    return void (raf = requestAnimationFrame(step));
  if (!queue.length && fresh) {
    fresh = false;
    deal();
    painted = undefined;
  }
  if (painted !== want)
    for (const [e, of] of grounds) for (const k of of) e.style.setProperty("--g-" + k, want[k]);
  painted = want;
  /* 换不动的机器难得换一回，就一次换齐，不分几帧 */
  for (let left = until ? Infinity : BITE; left > 0 && queue.length;) {
    const e = queue.shift()!;
    if (!e.isConnected) continue;
    left -= sizeOf(e);
    put(e);
  }
  weigh(now);
  if (queue.length || fresh) raf = requestAnimationFrame(step);
};
/**
 * 换成这一套。jump 是一下到位；slow 是时间自己在走，隔一会儿才变一点，别变一点就收一次尾
 */
export const dye = (inks: Inks, { jump = false, slow = false } = {}) => {
  want = inks;
  if (jump || !Object.keys(based).length) return settle();
  const now = performance.now();
  if (!timer) since = now;
  fresh = true;
  clearTimeout(timer);
  timer = window.setTimeout(
    settle,
    slow ? Math.max(0, since + LONG - now) : until ? LONG_REST : Math.min(REST, since + LONG - now),
  );
  raf ||= requestAnimationFrame(step);
};
/** 马上就要用到准的颜色（截图、量颜色）：当场收尾 */
export const dyeNow = () => timer && settle();
