/**
 * 小图：摆件、材质、场景卡，一共几百张。不跟代码打在一起，头一次用到哪一包才去读：
 * 混在代码里的话，浏览器每次打开都要先把几兆的图当成程序读一遍。
 * 分开放的版本里，一包是一个文件，开场时和代码一起去取；单文件里，它们跟在代码后头（scripts/build.mjs 塞进去的）
 */
type Name = "thumbs" | "looks" | "thumbnails" | "about";
const kept: Partial<Record<Name, Record<string, string>>> = {};
export const pictures = (name: Name) => (kept[name] ??= readIn(name));
const readIn = (name: Name): Record<string, string> => {
  /* 不开浏览器的测试 */
  if (typeof document === "undefined") return {};
  if (window.packs) return JSON.parse(window.packs.had[name] ?? "{}");
  if (document.readyState === "loading") throw Error("小图还没收到：别在文件最外面就要，放进函数里");
  /* 切成了几段，见 build.mjs */
  const parts = [...document.querySelectorAll(`.pictures-${name}`)].map((e) => e.textContent);
  return JSON.parse(parts.join("") || "{}");
};
/** 都收到了没有。界面等它，免得图一张张蹦出来 */
export const received = () =>
  window.packs?.ready ??
  new Promise<void>((f) => {
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => f());
    else setTimeout(f);
  });
