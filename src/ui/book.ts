/** 右边那本“书”里装着什么：选中那一件的参数卡、设置，或者预设。什么都不看的时候整本收走 */
import { cardPages } from "./kit";
import { fold, panel, relay, settle } from "./panel";
import { pages, type Page } from "./schema";
import { go, goPart, sheet } from "./sheet";
import { layTabs } from "./tabs";
import { morph, pose } from "./turnover";

export type Kind = "card" | "env" | "album";
const ALBUM: Page = { id: "album", name: "预设", groups: [] };
/** 三本从左到右怎么排 */
const ROW: Kind[] = ["album", "env", "card"];
export const book = {
  kind: "env" as Kind,
  /** 每一本上次翻到哪一页 */ at: { env: "env", album: "album", card: "whole" } as Record<Kind, string>,
};
/** 现在这本有哪几页 */
export const pagesNow = (): Page[] =>
  book.kind === "card" ? cardPages() : book.kind === "album" ? [ALBUM] : pages;
/** 翻开哪一本。to 是翻到哪一页，设置里可以带上哪一节，比如 env/水面；不给就是上次那页 */
export const openBook = (kind: Kind, to?: string) => {
  const [page, part] = to?.split("/") ?? [];
  if (part) goPart(part, page);
  if (to && kind === "env") sheet.home = false;
  const shut = panel.stop === "min",
    fresh = book.kind !== kind,
    was = !shut && fresh ? pose() : undefined,
    /* 按钮在左边的那本，内容也从左边来 */ from = Math.sign(ROW.indexOf(kind) - ROW.indexOf(book.kind));
  book.kind = kind;
  document.body.dataset.book = kind;
  /* 参数卡浮在画面上，不把镜头推开：点一下东西，画面不该跟着跑 */
  panel.float = kind === "card";
  if (fresh) layTabs();
  const list = pagesNow(),
    want = page ?? book.at[kind];
  /* 开着的时候换一本：里面的字和图照翻页那样走一下，不硬切 */
  go(list.some((p) => p.id === want) ? want : list[0].id, shut, from);
  if (shut) fold(false, false);
  else if (fresh) {
    settle();
    /* 高矮没变，可是有没有标签变了，里面要重新排 */
    relay();
    morph(was);
  }
};
export const closeBook = () => {
  if (panel.stop !== "min") fold(true, false);
};
/** 换成手机那样、换回来：标签和目录重新摆 */
export const relayBook = () => {
  if (!layTabs()) return;
  go(sheet.page, true);
};
/** 开着的话是哪一本 */
export const openNow = () => (panel.stop === "min" ? undefined : book.kind);
