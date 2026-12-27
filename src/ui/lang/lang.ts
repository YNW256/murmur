/**
 * 换一种语言。中文是原文，也是查找用的钥匙：代码里照常写中文，不用给每句话另起代号；表里没有的照原文显示，不会空着。
 *
 *   t("屋檐外伸")        查出来的那一句。中文版原样还回去
 *   lang                 "zh" 或 "en"
 *
 * 平常写界面不用管它：造元素的 el、button 当场就翻，别处直接塞进网页的字，由 guard 盯着，画到屏幕之前换掉。
 * 只有一上屏就要量宽度的、一个字一个字拆开的，才要自己先叫 t。
 * 译文在 en.json，拼起来的句子（“已删除石头”）在 en.ts 的 RULES。漏没漏翻，tests/lang.mjs 把每一页走一遍
 */
import { keep, read } from "../store";
import { APART, RULES } from "./en";

export type Lang = "zh" | "en";
export type Choice = "auto" | Lang;
/** 中文字和中文标点 */
const HAN = /\p{Script=Han}|[，。、：；！？（）「」『』《》【】～]/u;
/** 不开浏览器的测试、脚本也会用到这里：当成中文。网址后面写着的最大（?lang=en，发给别人时用），其次是自己选过的，都没有就跟着浏览器 */
const page = typeof document === "object",
  asked = page ? new URL(location.href).searchParams.get("lang") : "zh";
export const choice: Choice = asked === "en" || asked === "zh" ? asked : read<Choice>(".lang", "auto");
export const lang: Lang =
  choice !== "auto" ? choice : navigator.languages.some((l) => /^zh/i.test(l)) ? "zh" : "en";
/** 选了别的，记下来，重新打开一次：几千个字散在各处，重开最干净 */
export const pick = (to: Choice) => {
  keep(".lang", to);
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  if (url.href === location.href) location.reload();
  else location.replace(url);
};

let words: Record<string, string> | undefined;
/** 哪些还没有译文，测试用 */
export const missing = new Set<string>();
const look = (s: string): string | undefined => {
  words ??= JSON.parse(document.getElementById("words-en")?.textContent || "{}") as Record<string, string>;
  return words[s];
};
/** 只翻得出来的才翻，翻不出来还原文。前后的空格留着 */
const turn = (s: string): string => {
  const hit = look(s);
  if (hit !== undefined) return hit;
  /* “撤销  ⌘Z”：两个空格后面是快捷键 */
  const at = s.indexOf("  ");
  if (at > 0) return turn(s.slice(0, at)) + s.slice(at);
  for (const [r, f] of RULES) {
    const m = r.exec(s);
    if (m) return f(m, t);
  }
  /* 一段一段用点隔开的 */
  if (/ ?· ?/.test(s)) return s.split(/ ?· ?/).map(t).join(" · ");
  missing.add(s);
  return s;
};
export const t = (s: string): string => {
  if (lang === "zh" || !HAN.test(s)) return s;
  const [, a, core, b] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  return a + turn(core) + b;
};

/** 摆件的滑块、选项叫什么：多半照表翻，少数在这样摆件上是另一个意思 */
export const named = (asset: string, s: string) => (lang === "zh" ? s : (APART[`${asset}|${s}`] ?? s));

const SPOKEN = ["aria-label", "title", "data-tip", "placeholder"];
const attrs = (e: Element) => {
  for (const a of SPOKEN) {
    const v = e.getAttribute(a);
    if (!v || !HAN.test(v)) continue;
    /* 译不出来的不写回去：一写，guard 又会叫一次，没完没了 */
    const to = t(v);
    if (to !== v) e.setAttribute(a, to);
  }
};
/** 脚本、样式里的字不是给人看的：小图、字典都装在脚本里，几兆，别去碰 */
const hushed = (n: Text) => /^(SCRIPT|STYLE)$/.test(n.parentElement?.tagName ?? "");
const say = (n: Text) => {
  if (hushed(n) || !HAN.test(n.data)) return;
  const to = t(n.data);
  if (to !== n.data) n.data = to;
};
/** 这一棵上的字都翻过来 */
export const localize = (root: Node) => {
  if (lang === "zh") return;
  if (root instanceof Text) {
    say(root);
    return;
  }
  if (!(root instanceof Element) || /^(SCRIPT|STYLE)$/.test(root.tagName)) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) say(n);
  attrs(root);
  for (const e of root.querySelectorAll(SPOKEN.map((a) => `[${a}]`).join())) attrs(e);
};
/** 盯着网页：新冒出来的中文，在画到屏幕之前换掉 */
const guard = () => {
  new MutationObserver((l) => {
    for (const m of l)
      if (m.type === "attributes") attrs(m.target as Element);
      else if (m.type === "characterData") localize(m.target);
      else m.addedNodes.forEach(localize);
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: SPOKEN,
  });
};
if (page && lang !== "zh") {
  document.documentElement.lang = "en";
  document.title = "Murmur";
  localize(document.body);
  guard();
}
