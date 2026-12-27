/** 纸面：标题、搜索、分节、一组一组的参数 */
import { at, clone, put } from "../app/doc";
import { calm, outCubic, play, tween } from "../engine/motion/tween";
import { assetOf } from "../assets";
import type { Zone } from "../engine/things/types";
import { back } from "./art/signs";
import { acts, tabs as pageArt, zones as zoneArt } from "./art/studio";
import { photos } from "./album";
import { book, pagesNow } from "./book";
import { icons } from "./art/icons";
import { dropClocks } from "./clocks";
import { control, gather } from "./controls";
import { $, button, el } from "./dom";
import { dress } from "./motifs";
import { panel } from "./panel";
import { kit, justOne, onKit, thumbOf } from "./kit";
import { t } from "./lang/lang";
import { allChosen } from "./select";
import { needs, pages, type Group, type Item, type Only } from "./schema";
import { changedIn, follow, get, initial, load, session, set, sync, tryOff } from "./session";
import { keep, read } from "./store";
import { layTabs, markTab, slideBump, wiggleTab } from "./tabs";
import { toast } from "./toast";
import { reel } from "./tray";

/** 翻到哪一页，是不是在搜索，搜的什么。home：手机上停在目录，还没进到哪一节 */
export const sheet = { page: read<string>(".page", "env"), searching: false, query: "", home: true };
/** 每一页上次停在哪一节 */
const partAt = read<Record<string, string>>(".part", {});
export const list = $("#list");
const paper = $("#sheet"),
  header = $("#sheet header"),
  title = el("h1"),
  pageNow = () => pagesNow().find((p) => p.id === sheet.page) ?? pagesNow()[0],
  /** 现在是哪一节。不分节的页没有 */
  partNow = () => {
    const { id, parts } = pageNow();
    return parts?.find((q) => q.name === partAt[id]) ?? parts?.[0];
  },
  itemsNow = () => (partNow() ?? pageNow()).groups.flatMap((g) => g.items);

/* ---------- 手机上一层一层地走：先是目录，进了一节就只剩这一节，左上角返回 ---------- */
/** 现在在哪一层：top 是目录（参数卡是“整体”那一页），deep 是进到里面了；地方够的时候都摆出来，不分层 */
const tier = () =>
  !panel.lip || book.kind === "album"
    ? undefined
    : (book.kind === "env" ? sheet.home : sheet.page === pagesNow()[0].id)
      ? "top"
      : "deep";
const up = button("climb", back, "返回", () => {
  /* 往外退，内容从左边回来；往里进，从右边来。不看哪一页排在前面 */
  if (book.kind === "card") {
    const was = sheet.page;
    go(pagesNow()[0].id, false, -1);
    /* 那一排部位也停在刚才进去的那一个 */
    return hopReel.show(hops.querySelector<HTMLElement>(`[data-id="${was}"]`) ?? undefined, true);
  }
  sheet.home = true;
  entitle();
  fill(-1, true);
});
/** 抬头写什么：不分层时是这一页，进到一节里就是这一节 */
const entitle = (quiet = false) => {
  const at = tier(),
    name =
      book.kind === "env" && at ? (at === "top" ? "设置" : (partNow() ?? pageNow()).name) : pageNow().name;
  header.classList.toggle("deep", at === "deep");
  header.classList.toggle("home", at === "top" && book.kind === "env");
  up.hidden = at !== "deep";
  const shown = t(name);
  if (title.textContent!.replaceAll("\u00a0", " ") === shown) return;
  title.innerHTML = [...shown].map((c) => `<span>${c === " " ? "&nbsp;" : c}</span>`).join("");
  if (quiet) return;
  [...title.children].forEach((c, n) => play(c, { opacity: 0, translate: "0 14px" }, {}, "pop", 60 + n * 45));
};
/** 目录：六页各一行，后面是它的几节 */
const directory = () => {
  for (const p of pages) {
    const row = el("div", "sect"),
      chips = el("div", "hops");
    for (const q of p.parts ?? []) {
      const b = button("", q.name, "", () => {
        sheet.home = false;
        partAt[p.id] = q.name;
        keep(".part", partAt);
        go(p.id, false, 1);
      });
      follow.page.add(() =>
        b.classList.toggle(
          "has",
          q.groups.some((g) => changedIn(g.items).length > 0),
        ),
      );
      chips.append(b);
    }
    row.append(el("b", "", `<i>${pageArt[p.id] ?? ""}</i>${p.name}`), chips);
    list.append(row);
  }
};

/* ---------- 标题旁边：改了几项，点一下整页放回 ---------- */
const reset = button("", "", "", () => {
  /* 画质、时间只管这台电脑，不在场景里，各自放回 */
  const [mine, others] = [true, false].map((q) =>
    changedIn(itemsNow()).filter((i) => /^(quality|time)\./.test(i.path) === q),
  );
  for (const i of mine) set(i.path, initial(i.path));
  if (others.length) {
    const d = clone(session.doc);
    for (const i of others) put(d, i.path, initial(i.path));
    load(d);
  }
  toast("home", `已重置${(partNow() ?? pageNow()).name}`);
});
reset.id = "chg";
const countChanges = () => {
  const n = tier() === "top" && book.kind === "env" ? 0 : changedIn(itemsNow()).length;
  reset.classList.toggle("on", n > 0);
  if (!n) return;
  reset.innerHTML = `${icons.home}${n}`;
  reset.title = "重置这一页";
  reset.setAttribute("aria-label", "重置这一页");
};

/* ---------- 搜索 ---------- */
const input = el<HTMLInputElement>("input"),
  finder = button("dot", icons.search, "搜索", () => seek(!sheet.searching));
const seek = (on: boolean) => {
  if (sheet.searching === on) return;
  sheet.searching = on;
  header.classList.toggle("search", on);
  finder.innerHTML = icons[on ? "close" : "search"];
  finder.setAttribute("aria-label", on ? "取消搜索" : "搜索");
  play(finder.firstElementChild!, { rotate: "-90deg", scale: 0.5 });
  input.tabIndex = on ? 0 : -1;
  /* 不要浏览器自己把网页滚上去：面板会坐到键盘上头，见 panel.ts 的 seat */
  if (on) return input.focus({ preventScroll: true });
  input.blur();
  input.value = "";
  if (!sheet.query) return;
  sheet.query = "";
  fill();
};

/* ---------- 一组参数 ---------- */
const PETALS = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><g fill="currentColor">${[
  0, 72, 144, 216, 288,
]
  .map((a) => `<ellipse cy="-6.3" rx="4.7" ry="5.6" transform="rotate(${a})"/>`)
  .join("")}</g><circle r="2.7" fill="var(--paper)"/></svg>`;
/** 哪几组是展开的。每页第一组和标了 open 的默认展开 */
const opened = new Set<string>(
  read(
    ".open",
    pages.flatMap((p) => p.groups.filter((g) => g.open).map((g) => p.id + g.name)),
  ),
);
/** 展开后够不着的，跟着滚上来 */
const reveal = (top: HTMLElement, long: number) => {
  const q = list.getBoundingClientRect(),
    y = top.getBoundingClientRect().top,
    need = Math.min(y + top.offsetHeight + long + 22 - q.bottom, y - q.top - 6),
    from = list.scrollTop;
  if (need > 0)
    tween(460, (t) => {
      list.scrollTop = from + need * outCubic(t);
    });
};
/** 管着这一条的开关就在同一组里，还没打开：没下雨，就不用问雨丝多长 */
const boss = (i: Item, among: Item[]) =>
  (needs[i.path] ?? []).filter(
    (n) =>
      (!n.where || n.where === session.doc.area.size) &&
      n.path !== i.path &&
      among.some((q) => q.path === n.path),
  );
/** 现在用不用得着，见 schema.ts 的 only */
const meets = (n: Only): boolean => n.fits(get<string>(n.path)) || (!!n.or && meets(n.or)),
  fits = (i: Item, among: Item[] = []) =>
    (!i.only || i.only.every(meets)) && boss(i, among).every((n) => n.ok(at(session.doc, n.path) as never)),
  /** 会不会有用不着的时候 */
  picky = (i: Item, among: Item[]) => !!i.only || boss(i, among).length > 0;
/** 用不着的那一条收起来。开着面板时换了料，就看着它合上、别的展开 */
const folding = (i: Item, row: HTMLElement, among: Item[]) => {
  if (!picky(i, among)) return row;
  const outer = el("div", "when"),
    inner = el("div");
  let was: boolean | undefined,
    timer = 0;
  inner.append(row);
  outer.append(inner);
  follow.page.add((anim) => {
    const on = fits(i, among);
    if (on === was) return;
    was = on;
    clearTimeout(timer);
    inner.inert = !on;
    /* 收完就让出位置，两列排的时候才不会空一格 */
    if (on) {
      outer.hidden = false;
      if (anim) void outer.offsetHeight;
    } else timer = window.setTimeout(() => (outer.hidden = true), anim ? 420 : 0);
    outer.classList.toggle("off", !on);
    setTimeout(edges, 460);
  });
  return outer;
};
/** 一排颜色里用不着的直接拿走，剩下的重新排匀；一个不剩，标题也不留 */
const thinning = (items: Item[], cells: HTMLElement, among: Item[], whole?: HTMLElement) => {
  if (!items.some((i) => picky(i, among))) return;
  follow.page.add((anim) => {
    let n = 0;
    items.forEach((i, k) => {
      const c = cells.children[k] as HTMLElement,
        on = fits(i, among);
      if (on) n++;
      if (c.hidden === !on) return;
      c.hidden = !on;
      if (on && anim) play(c, { opacity: 0, scale: 0.6 }, {}, "pop", 0);
    });
    cells.style.setProperty("--m", n === 4 ? "60px" : "78px");
    if (whole) whole.hidden = !n;
  });
};
const group = (g: Group, key: string, open: boolean) => {
  const e = el("section", g.plain ? "grp plain" : "grp"),
    top = button("", `${PETALS}<b>${g.name}</b><i></i>${icons.down}`),
    wrap = el("div", "in"),
    box = el("div"),
    rows = el("div", "rows");
  box.append(rows);
  wrap.append(box);
  if (g.plain) e.append(...(g.name === "颜色" ? [el("b", "cap", "颜色")] : []), wrap);
  else e.append(top, wrap);
  /* 连着的几个颜色排成一行 */
  let colours: HTMLElement | undefined,
    inks: Item[] = [];
  const finish = () => {
    if (colours) thinning(inks, colours, g.items, inks.length === g.items.length ? e : undefined);
    colours = undefined;
  };
  for (const i of g.items)
    if (i.t === "col") {
      if (!colours) {
        rows.append((colours = el("div", "cols")));
        inks = [];
      }
      inks.push(i);
      colours.append(control(i));
      colours.style.setProperty("--m", colours.children.length === 4 ? "60px" : "78px");
    } else {
      finish();
      rows.append(folding(i, control(i), g.items));
    }
  finish();
  gather(rows);
  /* 组名和里面那一条同名，就只留组名 */
  for (const b of rows.querySelectorAll(".sel.bare:is(.many, .tall) > b, .looks > b"))
    if (b.textContent === g.name && book.kind !== "card") b.remove();
  const turn = (on: boolean) => {
    e.classList.toggle("open", on);
    top.setAttribute("aria-expanded", String(on));
  };
  turn(open || !!g.plain);
  top.onclick = () => {
    const on = !e.classList.contains("open");
    turn(on);
    if (on) {
      rows.querySelectorAll(".p,.col,.sel,.dice").forEach((q, n) => {
        play(q, { opacity: 0, translate: "0 -12px" }, {}, "soft", 50 + n * 28);
        const pic = q.querySelector(".pic,span");
        if (pic) play(pic, { scale: 0.5 }, {}, "pop", 80 + n * 28);
      });
      reveal(top, box.scrollHeight);
    }
    if (!sheet.query) {
      if (on) opened.add(key);
      else opened.delete(key);
      keep(".open", [...opened]);
    }
    setTimeout(edges, 400);
  };
  follow.page.add(() => e.classList.toggle("has", changedIn(g.items).length > 0));
  /* 一条用得着的都没有，就整组不见 */
  if (!g.plain && g.items.some((i) => picky(i, g.items)))
    follow.page.add(() => (e.hidden = !g.items.some((i) => fits(i, g.items))));
  if (!g.when) return e;
  /* 只在某个选项下才用得上的一组：不用时整组收起来 */
  const [path, value] = g.when,
    outer = el("div", "when"),
    inner = el("div");
  inner.append(e);
  outer.append(inner);
  follow.page.add(() => {
    const on = at(session.doc, path) === value;
    outer.classList.toggle("off", !on);
    inner.inert = !on;
  });
  return outer;
};

/* ---------- 参数卡的抬头：是哪一件、只改它还是同款一起改 ---------- */
const who = el("div", "who"),
  link = button("dot", "", "同款一起改", () => {
    justOne(!kit.one);
    toast("tick", kit.one ? "只改这一件" : `所有${assetOf(kit.id)?.name ?? ""}一起改`);
  });
link.id = "link";
const introduce = () => {
  const card = book.kind === "card";
  header.classList.toggle("item", card);
  if (!card) return;
  const n = allChosen().length;
  who.innerHTML = `<i>${thumbOf(kit.id)}</i><b>${assetOf(kit.id)?.name ?? ""}</b>${n > 1 ? `<em>${n} 件</em>` : ""}`;
  link.hidden = !kit.owner;
  link.innerHTML = acts[kit.one ? "unlink" : "link"];
  link.classList.toggle("on", !kit.one);
  link.title = kit.one ? "只改这一件" : "同款一起改";
};
/** 换了一件：书签跟着换成它的部位。原来那个部位它也有，就停在同一格 */
onKit.add(() => {
  if (book.kind !== "card") return;
  const list = pagesNow();
  if (!list.some((p) => p.id === sheet.page)) sheet.page = list[0].id;
  if (layTabs()) requestAnimationFrame(() => slideBump(true));
  markTab(sheet.page);
  introduce();
  fill();
});

/* ---------- 换内容 ---------- */
/** 上下还有没有内容，决定边上要不要淡出 */
export const edges = () => {
  sat = [paper.offsetLeft, paper.clientWidth - 36];
  list.toggleAttribute("data-up", list.scrollTop > 3);
  list.toggleAttribute("data-down", list.scrollTop + list.clientHeight < list.scrollHeight - 6);
};
/** 现在这一页从哪开始、多宽：换一本的时候纸会变宽变窄，影子还留在原来的地方 */
let sat = [0, 0];
/** 旧内容留个影子，往外飘走 */
const ghost = (dir: number, across: boolean) => {
  const g = el("div"),
    off = panel.side && !across ? `0 ${-dir * 34}px` : `${-dir * 44}px 0`;
  g.id = "ghost";
  if (across) {
    g.style.left = 20 + sat[0] - paper.offsetLeft + "px";
    g.style.width = sat[1] + "px";
  }
  g.style.top = header.offsetHeight - list.scrollTop + "px";
  g.inert = true;
  g.append(...list.childNodes);
  paper.append(g);
  g.animate(
    [
      { opacity: 1, translate: "0 0" },
      { opacity: 0, translate: off },
    ],
    { duration: across ? 180 : 130, easing: across ? "ease-out" : "ease-in" },
  ).onfinish = () => g.remove();
};
/** 新内容一样一样地进来 */
const arrive = (dir: number, across: boolean) => {
  const bottom = list.clientHeight + 40,
    off = panel.side && !across ? `0 ${dir * 30}px` : `${dir * 40}px 0`,
    parts = ".grp>button,.open .rows>*,.plain .rows>*,.open .col,.card,.shoot,.pair,.sect,h3";
  if (across)
    [...hops.children].forEach((q, n) =>
      play(q, { opacity: 0, translate: "20px 0" }, {}, "soft", 90 + n * 22),
    );
  [...list.querySelectorAll<HTMLElement>(parts)]
    .filter((q) => q.offsetTop < bottom)
    .forEach((q, n) => {
      play(q, { opacity: 0, translate: off }, {}, "soft", (across ? 110 : 40) + n * 20);
      const pic = q.querySelector(".pic,.col>span");
      if (pic) play(pic, { scale: 0.55 }, {}, "pop", (across ? 140 : 70) + n * 20);
    });
};
/* ---------- 一页里再分的几节 ---------- */
const hops = $("#hops"),
  hopReel = reel(hops);
/** 换一节。only 是只记下来，还没翻到那一页 */
export const goPart = (name: string, id = sheet.page) => {
  partAt[id] = name;
  keep(".part", partAt);
  if (id !== sheet.page || book.kind !== "env") return;
  const parts = pageNow().parts!,
    was = [...hops.children].findIndex((b) => b.getAttribute("aria-pressed") === "true"),
    to = parts.findIndex((p) => p.name === name);
  entitle();
  if (was !== to) fill(Math.sign(to - was) || 1);
};
const layParts = () => {
  const { parts } = pageNow(),
    now = partNow(),
    at = tier();
  if (at) {
    /* 参数卡的“整体”：别的部位排成一排小签 */
    if (book.kind !== "card" || at !== "top") return;
    for (const p of pagesNow().slice(1)) {
      const b = button("", `<i>${zoneArt[p.id as Zone] ?? ""}</i>${p.name}`, "", () => go(p.id, false, 1));
      b.dataset.id = p.id;
      follow.page.add(() =>
        b.classList.toggle(
          "has",
          p.groups.some((g) => changedIn(g.items).length > 0),
        ),
      );
      hops.append(b);
    }
    return;
  }
  if (!parts || sheet.query) return;
  hops.append(
    ...parts.map((p) => {
      const b = button("", p.name, "", () => goPart(p.name));
      b.setAttribute("aria-pressed", String(p === now));
      follow.page.add(() =>
        b.classList.toggle(
          "has",
          p.groups.some((g) => changedIn(g.items).length > 0),
        ),
      );
      return b;
    }),
  );
  hopReel.show(hops.querySelector<HTMLElement>('[aria-pressed="true"]') ?? undefined, true);
};
/** 搜得到没有：中文原文、这种语言的译文都算，大小写不管 */
const found = (zh: string, of: { name: string }[]) =>
  (zh + "\n" + of.map((o) => t(o.name)).join(" ")).toLowerCase().includes(sheet.query.toLowerCase());
/**
 * 每一处上次滑到哪：记的是顶上那一样是第几个、露出来多少。只记滑了多少像素不准：没露出来的几行先按大概的高度占着。
 * 参数卡换了一件就是另一处
 */
const spots = new Map<string, { n: number; by: number }>(),
  /* 目录只有一份，不管刚才进的是哪一节 */
  spotKey = () =>
    (tier() === "top" ? book.kind + "目录" : list.dataset.of) + (book.kind === "card" ? kit.id : ""),
  /** 数得着的那几样 */ marksIn = () => [
    ...list.querySelectorAll<HTMLElement>(".sect,.card,.grp,h3,.rows>*"),
  ];
let laidKey = "";
const leaveSpot = () => {
  if (!laidKey) return;
  const top = list.getBoundingClientRect().top,
    all = list.scrollTop > 3 ? marksIn() : [],
    n = all.findIndex((e) => e.getBoundingClientRect().bottom > top + 1);
  if (n < 0) spots.delete(laidKey);
  else spots.set(laidKey, { n, by: all[n].getBoundingClientRect().top - top });
};
const backToSpot = () => {
  const spot = spots.get(laidKey);
  if (!spot) return;
  const put = () => {
      const e = marksIn()[spot.n];
      if (e) list.scrollTop += e.getBoundingClientRect().top - list.getBoundingClientRect().top - spot.by;
    },
    mine = laidKey;
  put();
  /* 刚露出来的几行这时候才算准高度，再对两遍 */
  requestAnimationFrame(() => {
    if (laidKey !== mine) return;
    put();
    requestAnimationFrame(() => laidKey === mine && (put(), edges()));
  });
};
/** 重新摆这一页。dir 是新内容从哪边来，0 是不要动画；across 是换了一本，左右走 */
export const fill = (dir = 0, across = false) => {
  tryOff();
  document.getElementById("ghost")?.remove();
  leaveSpot();
  if (dir && !calm) ghost(dir, across);
  follow.page.clear();
  dropClocks(list);
  list.replaceChildren();
  hops.replaceChildren();
  list.scrollTop = 0;
  list.dataset.of = [book.kind, sheet.page, partNow()?.name, sheet.query, tier()].join();
  if (sheet.query) {
    for (const p of pages)
      for (const q of p.parts ?? [p])
        for (const g of q.groups) {
          const items = g.items.filter((i) => found(i.name + g.name + q.name + p.name, [i, g, q, p])),
            path = [p.name, q.name, g.name].filter((n, k, l) => l.indexOf(n) === k);
          if (items.length) list.append(group({ ...g, items, name: path.join("·") }, "", true));
        }
    if (!list.children.length) list.append(el("div", "none", icons.search + "没找到，换个词试试～"));
  } else if (sheet.page === "album") photos();
  else if (book.kind === "env" && tier() === "top") directory();
  else {
    layParts();
    const part = partNow();
    for (const [k, g] of (part ?? pageNow()).groups.entries()) {
      const key = (book.kind === "card" ? "card" : sheet.page) + g.name;
      /* 这一节只有一组，或者头一组就叫这个名字：上面已经写着了，不再写一遍 */
      const plain = g.plain || (!!part && !k && (g.name === part.name || part.groups.length === 1));
      list.append(group(plain === g.plain ? g : { ...g, plain }, key, opened.has(key)));
    }
  }
  sync(false);
  laidKey = spotKey();
  /* 往里进一节从头看；返回来的、换回来的，接着上次的地方看 */
  if (sheet.query || (tier() === "deep" && dir > 0)) spots.delete(laidKey);
  else backToSpot();
  edges();
  if (dir) arrive(dir, across);
};
/** 翻到这一页。quiet 是不要动画；from 是换了一本，新的在哪边 */
export const go = (id: string, quiet = false, from = 0) => {
  const order = (q: string) => pagesNow().findIndex((p) => p.id === q),
    dir = Math.sign(order(id) - order(sheet.page)) || 1,
    fresh = id !== sheet.page;
  sheet.page = book.at[book.kind] = id;
  if (book.kind === "env") keep(".page", id);
  if (sheet.searching) {
    sheet.query = "";
    seek(false);
  }
  markTab(id);
  slideBump(quiet);
  if (fresh && !quiet) wiggleTab(id);
  introduce();
  entitle(quiet);
  for (const f of follow.always) f(true);
  fill(quiet ? 0 : from || dir, !!from);
};

export const mountSheet = () => {
  dress($("#sheet"), 132);
  if (!pages.some((p) => p.id === sheet.page)) sheet.page = "env";
  book.at.env = sheet.page;
  const find = el("div");
  find.id = "find";
  find.append(input, finder);
  header.append(up, who, title, reset, link, find);
  input.placeholder = "搜索，比如：影子";
  input.setAttribute("aria-label", "搜索参数");
  input.tabIndex = -1;
  input.oninput = () => {
    sheet.query = input.value.trim();
    fill();
  };
  input.onkeydown = (e) => {
    if (e.key !== "Escape") return;
    seek(false);
    finder.focus();
  };
  follow.always.add(countChanges);
  list.addEventListener("scroll", edges, { passive: true });
  new ResizeObserver(edges).observe(list);
};
