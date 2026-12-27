/**
 * 英文版：每一页、每一张参数卡都走一遍，不许还剩中文，也不许有放不下、被截掉的字。
 * 加了新的滑块、摆件、按钮，这里没过，就去 src/ui/lang/en.json 补一条
 */
import { browser, check, settle, suite, URL_ } from "./kit.mjs";

/** 看得见的字里，还有中文的、放不下的 */
const scan = () => {
  const HAN = /\p{Script=Han}/u,
    seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    left = new Set(),
    cut = new Set(),
    walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
    if (HAN.test(n.data) && n.data.trim() !== "中文") left.add(n.data.trim().slice(0, 40));
  }
  for (const e of document.querySelectorAll("[title],[aria-label],[data-tip],[placeholder]"))
    for (const a of ["title", "aria-label", "data-tip", "placeholder"])
      if (HAN.test(e.getAttribute(a) ?? "")) left.add(a + "：" + e.getAttribute(a).slice(0, 40));
  /* 名字后面打了省略号的；按钮里的字比按钮还宽的 */
  for (const e of document.querySelectorAll(
    "#list b, #list button, #tabs b, #hops button, #list span, #side button span, #quick span, .bubble button",
  )) {
    if (!e.textContent.trim() || !seen(e)) continue;
    const css = getComputedStyle(e);
    if (css.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1) cut.add(e.textContent.trim());
    if (e.closest("#side") && e.scrollWidth > e.clientWidth + 1) cut.add("右上角：" + e.textContent.trim());
    if (e.tagName === "BUTTON" && !e.matches(".p, .grp > button") && e.scrollWidth > e.clientWidth + 2)
      cut.add("按钮：" + e.textContent.trim().slice(0, 40));
  }
  return { left: [...left], cut: [...cut] };
};
/** 新翻开的一页，字是紧跟着才译的：等里头没有中文了再量。真有漏译的，等半秒也就不等了，后面会报出来 */
const told = (p) =>
  p
    .waitForFunction(() => !/\p{Script=Han}/u.test(document.querySelector("#list").textContent), null, {
      timeout: 500,
      polling: 8,
    })
    .catch(() => {});
const visit = async (o, { about = false, url = URL_ } = {}) => {
    const c = await browser.newContext({ locale: "en-US", ...o }),
      p = await c.newPage();
    p.on("pageerror", (e) => check("网页报错：" + String(e).slice(0, 200), false));
    await p.addInitScript((about) => {
      if (!about) localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
    }, about);
    await p.goto(url);
    await p.waitForFunction(() => document.body.classList.contains("born"), null, { timeout: 30000 });
    await settle(p).catch(() => {});
    return p;
  },
  report = (name, { left, cut }) => {
    check(`${name}：没有剩下中文`, !left.length, left.slice(0, 12).join(" ｜ "));
    check(`${name}：都放得下`, !cut.length, cut.slice(0, 30).join(" ｜ "));
  },
  merge = (l) => ({
    left: [...new Set(l.flatMap((q) => q.left))],
    cut: [...new Set(l.flatMap((q) => q.cut))],
  }),
  PC = { viewport: { width: 1280, height: 800 } },
  PH = { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true };

/** 设置每一页每一节，收着的几组也打开 */
const settings = async (p) => {
  const all = [];
  await p.evaluate(() => demo.fold(false));
  await p.waitForTimeout(500);
  for (const [id, part] of await p.evaluate(() =>
    demo.pages.flatMap((q) => (q.parts ?? []).map((k) => [q.id, k.name])),
  )) {
    await p.evaluate(
      ([id, part]) => {
        demo.go(id, true);
        demo.goPart(part);
        for (const b of document.querySelectorAll("#list .grp:not(.open) > button")) b.click();
      },
      [id, part],
    );
    await p.waitForTimeout(260);
    all.push(await p.evaluate(scan));
  }
  return merge(all);
};
await suite(
  { title: "英文版", together: 3 },
  async () => {
    const p = await visit(PC);
    check(
      "浏览器是英文的，就是英文版",
      await p.evaluate(() => document.documentElement.lang === "en" && document.title === "Murmur"),
    );
    report("设置", await settings(p));
    await p.click("#side button:first-child");
    await p.waitForTimeout(700);
    report("预设", await p.evaluate(scan));
    await p.evaluate(() => demo.fold(true));
    for (const mode of ["build", "brush"]) {
      await p.evaluate((m) => demo.enterMode(m), mode);
      await p.waitForTimeout(900);
      report(mode === "build" ? "摆件" : "画笔", await p.evaluate(scan));
    }
    await p.context().close();
  },
  async () => {
    const p = await visit(PC),
      all = [];
    await p.evaluate(() => demo.enterMode("build"));
    await p.waitForTimeout(600);
    for (const id of await p.evaluate(() => demo.assets.map((a) => a.id))) {
      await p.evaluate((id) => demo.cardOf(id), id);
      const zones = await p.evaluate(() => [...document.querySelectorAll("#tabs button")].length);
      for (let i = 0; i < Math.max(1, zones); i++) {
        await p.evaluate((i) => {
          document.querySelectorAll("#tabs button")[i]?.click();
          for (const b of document.querySelectorAll("#list .grp:not(.open) > button")) b.click();
        }, i);
        await told(p);
        all.push(await p.evaluate(scan));
      }
    }
    report("三百张参数卡", merge(all));
    await p.context().close();
  },
  async () => {
    const p = await visit(PH, { about: true });
    const pages = [await p.evaluate(scan)];
    for (let i = 0; i < 3; i++) {
      await p.click("button[aria-label='Next']");
      await p.waitForTimeout(1500);
      pages.push(await p.evaluate(scan));
    }
    report("手机上的引导页", merge(pages));
    await p.click("text=Enter");
    await p.waitForTimeout(900);
    report("手机上的设置", await settings(p));
    await p.context().close();
    const zh = await visit(PC, { url: URL_ + "?lang=zh" });
    check(
      "网址后面写 lang=zh，就是中文版",
      await zh.evaluate(() => demo.language.lang === "zh" && document.title === "Murmur 茸茸"),
    );
    await zh.context().close();
  },
);
