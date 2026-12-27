/** 预设：几十处场景、几张自带的、自己拍的，还有复制和粘贴数值 */
import {
  absorb,
  clone,
  dawn,
  dusk,
  fall,
  idea,
  night,
  origin,
  rainy,
  same,
  snowy,
  type Doc,
} from "../app/doc";
import { pictures } from "./pictures";
import { lens, stage } from "../app/world";
import { calm, inOut, play, tween } from "../engine/motion/tween";
import { compose, sceneOf, SCENES, SHELVES, type Scene, type Shot as Take } from "../scenes";
import { dice, hands } from "./art/brush";
import { icons } from "./art/icons";
import { pose, visit } from "./views";
import { $, body, button, el, wiggle } from "./dom";
import { panel, room } from "./panel";
import { follow, isWide, load, session, sync } from "./session";
import { loadingOn } from "./loading";
import { edges, fill, list, sheet } from "./sheet";
import { keep, read } from "./store";
import { pin } from "./time";
import { toast } from "./toast";
import { reel } from "./tray";

type Shot = {
  name: string;
  doc: Doc;
  img: string;
  /** 自己拍的才有：从哪看 */ look?: Scene["look"];
  /** 摆好的场景 */ scene?: Scene;
};
/** 场景卡上的小图，头一次翻到这一页才读 */
const pic = (id: string) => pictures("thumbnails")[id] ?? "";
const shipped = (name: string, doc: () => Doc, id: string): Shot => ({
  name,
  get doc() {
    return doc();
  },
  get img() {
    return pic(id);
  },
});
const SHIPPED: Shot[] = [
  shipped("默认", () => origin, "origin"),
  shipped("推荐搭配", idea, "idea"),
  shipped("起雾的清晨", dawn, "dawn"),
  shipped("黄昏的草地", dusk, "dusk"),
  shipped("萤火虫的夜晚", night, "night"),
  shipped("入秋", fall, "fall"),
  shipped("雨天", rainy, "rainy"),
  shipped("雪后的林子", snowy, "snowy"),
];
/** 打开过的场景，各是第几种样子，最近十几次。换过几种又撤销回去，还认得出是哪一处 */
let shown: { id: string; n: number; take: Take }[] = [];
const showing = (s: Scene, n: number) => {
    const it = shown.find((q) => q.id === s.id && q.n === n) ?? { id: s.id, n, take: s.take(n) };
    shown = [it, ...shown.filter((q) => q !== it)].slice(0, 16);
    keep(".scene", [s.id, n]);
    return it;
  },
  /** 眼前正是这一处的第几种样子。没打开过的不会是它，也别为了比一比就把几十处都摆出来 */
  seen = (s: Scene) =>
    shown.find((q) => q.id === s.id && q.take.doc.paint.strokes === session.doc.paint.strokes);
/** 摆好的场景：点一下整块换过去，镜头也走到最好看的地方。用到才摆 */
const POSED = SCENES.map((scene) => ({
  shelf: scene.shelf,
  shot: {
    name: scene.name,
    get doc() {
      return (seen(scene)?.take ?? scene).doc;
    },
    get img() {
      return pic(scene.id);
    },
    scene,
  } satisfies Shot,
}));
/* 刷新以后，还认得上次开着的那一处 */
const [lastId, lastN] = read<[string, number]>(".scene", ["", 0]);
let last = sceneOf(lastId);
let mine = read<Shot[]>(".album", []).map((s) => ({ ...s, doc: absorb(s.doc) })),
  /** 最近点过或刚拍的那张 */ picked = "";
const save = (l: Shot[]) => {
  mine = l;
  keep(".album", mine);
};

/* ---------- 拍照 ---------- */
/** 只拍没被面板挡住的那块，4:3 */
const frame = () => {
  const r = room(),
    w = Math.min(r.w * 0.94, (r.h * 0.84 * 4) / 3),
    h = w * 0.75;
  return { x: (r.w - w) / 2, y: Math.max(8, (r.h - h) / 2 - (panel.side ? 26 : 10)), w, h };
};
export const snap = () => {
  stage.render();
  const c = document.createElement("canvas"),
    v = stage.canvas,
    k = v.width / v.clientWidth,
    q = frame();
  c.width = 320;
  c.height = 240;
  c.getContext("2d")!.drawImage(v, q.x * k, q.y * k, q.w * k, q.h * k, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.84);
};
/** 照片从画面上飞进预设里的 e */
const flyTo = (e: HTMLElement, img: string) =>
  requestAnimationFrame(() => {
    e.scrollIntoView({ block: "nearest" });
    if (calm) return;
    const q = frame(),
      r = e.getBoundingClientRect(),
      f = el<HTMLImageElement>("img", "fly"),
      tilt = getComputedStyle(e).getPropertyValue("--r");
    f.src = img;
    f.style.width = q.w + "px";
    f.style.height = q.h + "px";
    body.append(f);
    e.style.opacity = "0";
    f.animate(
      [
        { transform: `translate(${q.x}px,${q.y}px) rotate(0) scale(1)`, easing: "ease-out" },
        {
          transform: `translate(${q.x + q.w * 0.06}px,${q.y + q.h * 0.06}px) rotate(-2deg) scale(.88)`,
          offset: 0.24,
          easing: "cubic-bezier(.6,0,.2,1)",
        },
        { transform: `translate(${r.left}px,${r.top}px) rotate(${tilt}) scale(${r.width / q.w})` },
      ],
      { duration: 760 },
    ).onfinish = () => {
      f.remove();
      e.style.opacity = "";
      play(e, { scale: 1.09 });
    };
  });
const shoot = () => {
  /* 存的是眼前这一刻 */
  pin();
  const last = mine.reduce((m, s) => Math.max(m, +(s.name.match(/\d+/)?.[0] ?? 0)), 0),
    s = { name: `预设 ${last + 1}`, doc: clone(session.doc), img: snap(), look: lens.view };
  picked = s.name;
  save([...mine, s].slice(-24));
  if (!calm) $("#flash").animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 420, easing: "ease-out" });
  follow.page.clear();
  list.replaceChildren();
  photos(s);
  sync(false);
  edges();
};
const tear = (s: Shot, card: HTMLElement) => {
  const at = mine.indexOf(s),
    away = () => {
      save(mine.filter((q) => q !== s));
      fill();
    };
  toast("tick", `已删除${s.name}`, {
    name: "撤销",
    run: () => {
      save([...mine.slice(0, at), s, ...mine.slice(at)]);
      if (sheet.page === "album" && !sheet.query) fill();
    },
  });
  if (calm) return away();
  card.animate(
    [
      { translate: "0 0", rotate: "0deg", opacity: 1 },
      { translate: "10px 90px", rotate: "16deg", opacity: 0 },
    ],
    { duration: 260, easing: "ease-in", fill: "forwards" },
  ).onfinish = away;
};

/* ---------- 复制、粘贴数值 ---------- */
const copy = async () => {
  pin();
  const text = JSON.stringify(session.doc);
  try {
    await navigator.clipboard.writeText(text);
    toast("tick", "已复制参数");
  } catch {
    prompt("复制这一行：", text);
  }
};
const paste = async () => {
  const text = await navigator.clipboard.readText().catch(() => prompt("把数值粘在这里：") ?? "");
  if (!text) return;
  try {
    const v = JSON.parse(text);
    if (!v?.settings) throw Error("不是草地的数值");
    load(absorb(v));
    toast("tick", "已粘贴参数");
  } catch {
    toast("close", "剪贴板里没有可用的参数");
  }
};

/* ---------- 一排组名 ---------- */
const hops = $("#hops");
let hopReel: ReturnType<typeof reel> | undefined,
  stops: { tab: HTMLElement; head: HTMLElement }[] = [];
/** 滑到哪一组，哪个组名就亮着 */
const mark = () => {
  /* 面板收着的时候量不出高低，等它露出来再算 */
  if (!stops.length || !hops.childElementCount || !list.clientHeight) return;
  const at = list.scrollTop + 46,
    /* 最后一组短，滑到底也够不着顶：到底了就算它 */
    end = list.scrollTop + list.clientHeight > list.scrollHeight - 4 && list.scrollTop > 0,
    now = end ? stops[stops.length - 1] : (stops.findLast((s) => s.head.offsetTop <= at) ?? stops[0]);
  if (now.tab.getAttribute("aria-pressed") === "true") return;
  for (const s of stops) s.tab.setAttribute("aria-pressed", String(s === now));
  hopReel?.show(now.tab);
};
/** 几十处场景要滑很久：点组名直接过去 */
const hopTo = (head: HTMLElement) => {
  const from = list.scrollTop,
    to = Math.max(0, Math.min(head.offsetTop - 6, list.scrollHeight - list.clientHeight));
  tween(calm ? 0 : 420, (t) => (list.scrollTop = from + (to - from) * inOut(t)));
};

/** 把预设摆到纸面上。born 是刚拍的那张，要从画面上飞过来 */
export const photos = (born?: Shot) => {
  const cards: { e: HTMLElement; s: Shot; /** 用它时留着画过的 */ kept: boolean }[] = [];
  let into: HTMLElement = list;
  stops = [];
  hops.replaceChildren();
  if (!hopReel) {
    hopReel = reel(hops);
    list.addEventListener("scroll", mark, { passive: true });
    new ResizeObserver(mark).observe(list);
  }
  const shelf = (name: string, short = name) => {
      const row = el("div", "cards"),
        head = el("h3", "", name),
        tab = button("", short, name, () => hopTo(head));
      list.append(head, row);
      hops.append(tab);
      stops.push({ tab, head });
      return (into = row);
    },
    card = (s: Shot, own: boolean) => {
      const e = el("div", "card"),
        b = button("", s.img ? `<img alt="" src="${s.img}">` : `<span class="ph"></span>`),
        name = el("b");
      name.textContent = s.name;
      b.append(name);
      e.style.setProperty("--r", [-1.6, 1.3, 0.9, -1.1][cards.length % 4] + "deg");
      b.onclick = () => {
        const { scene } = s;
        picked = s.name;
        loadingOn((b.firstElementChild as HTMLElement) ?? b);
        if (scene) {
          /* 已经是这一处了：再点一下，换一种样子 */
          const n = e.classList.contains("on") ? (seen(scene)?.n ?? 0) + 1 : 0,
            { take } = showing(scene, n);
          load(take.doc);
          visit(take.look);
          return void play(e, n ? { rotate: "3deg", scale: 0.95 } : { scale: 0.93 });
        }
        /* 自带的几张只管光和颜色，画过的留着；“原来的样子”才全部放回 */
        load(own ? s.doc : s.doc === origin ? s.doc : { ...s.doc, paint: session.doc.paint });
        if (s.look) pose(...s.look);
        play(e, { scale: 0.93 });
      };
      /* 光标指到了，多半就要点：配方先摆好，要十来毫秒，点下去那一刻够忙的了 */
      if (s.scene) b.onpointerenter = () => void s.scene!.doc;
      e.append(b);
      if (own) e.append(button("dot", icons.close, "删除" + s.name, () => tear(s, e)));
      if (s.scene) {
        const again = button("redo", hands.roll, "换个样子", () => b.click());
        again.title = "换个样子";
        e.append(again);
      }
      cards.push({ e, s, kept: !own && !s.scene && s.doc !== origin });
      into.append(e);
      if (s === born) flyTo(e, s.img);
    };
  if (last) showing(last, lastN);
  last = undefined;
  /* 骰子：照着规矩随便摆一处，每次都不一样。横着的一条，排在最上面 */
  const e = el("div", "card roll"),
    b = button("", dice + "<b>随机生成</b>", "随机生成一个场景", () => {
      const s = compose(1 + Math.floor(Math.random() * 1e6), isWide());
      picked = "";
      loadingOn(b.firstElementChild as HTMLElement);
      load(s.doc);
      visit(s.look);
      wiggle(b);
      toast("tick", "已生成" + s.name);
    });
  e.style.setProperty("--r", "0.5deg");
  e.append(b);
  into.append(el("div", "cards"));
  into.lastElementChild!.append(e);
  for (const name of SHELVES) {
    const some = POSED.filter((s) => s.shelf === name);
    if (some.length) shelf(name);
    for (const s of some) card(s.shot, false);
  }
  shelf("光照与天气", "光照");
  for (const s of SHIPPED) card(s, false);
  if (mine.length) shelf("我的");
  for (const s of mine) card(s, true);
  /* 标出现在是哪张。场景开关不算；数值一样的可能不止一张，只亮最近点过或刚拍的那张 */
  const still = (d: Doc) => ({ ...d, scene: { grassShadows: d.scene.grassShadows } });
  follow.page.add(() => {
    const hits = cards.filter(
        (c) =>
          (!c.s.scene || seen(c.s.scene)) &&
          same(still(c.kept ? { ...c.s.doc, paint: session.doc.paint } : c.s.doc), still(session.doc)),
      ),
      one = hits.find((c) => c.s.name === picked) ?? hits[0];
    for (const c of cards) c.e.classList.toggle("on", c === one);
  });
  const pair = el("div", "pair");
  pair.append(button("", icons.copy + "复制参数", "", copy), button("", icons.paste + "粘贴参数", "", paste));
  list.append(button("shoot", icons.camera + "存为预设", "", shoot), pair);
  mark();
};
