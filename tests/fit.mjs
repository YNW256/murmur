/** 合身：最窄、最矮、横着拿的手机，半开的折叠屏，小窗口。每一处界面都不出屏幕、不互相盖住、字不切断 */
import { check, open, suite } from "./kit.mjs";

const { ONLY, SHOTS } = process.env;
/** 宽、高、是不是手指点的、什么语言 */
const SIZES = [
  [320, 568, 1, "zh-CN"],
  [390, 844, 1, "en-US"],
  [568, 320, 1, "zh-CN"],
  [667, 375, 1, "en-US"],
  [844, 390, 1, "zh-CN"],
  [717, 512, 1, "en-US"],
  [800, 600, 0, "zh-CN"],
  [1024, 640, 0, "en-US"],
];
const press = (q) => `document.querySelector(${JSON.stringify(q)}).click()`;
const STATES = {
  操作卡: press("#tools .help"),
  时间: press("#quick > button"),
  视角: press("#quick .sizes ~ button"),
  设置: 'demo.openBook("env")',
  画质: 'demo.openBook("env", "picture")',
  预设: 'demo.openBook("album")',
  参数卡: 'demo.enterMode("build", true); demo.cardOf("cottage")',
  画笔: 'demo.enterMode("build", true); setTimeout(() => document.querySelector("[data-part=paint]").click(), 300)',
  简介: "demo.openAbout()",
};
/** 都收起来，回到只有草地的样子 */
const tidy = () => {
  if (demo.about.on) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  demo.closeBook();
  demo.enterMode("play", true);
  if (document.querySelector("#howto.on")) document.querySelector("#tools .help").click();
  document.querySelector('#quick [aria-expanded="true"]')?.click();
};
/** 毛病列成一条条的字，没有就是空的 */
const faults = () => {
  const W = innerWidth,
    H = innerHeight,
    bad = new Set(),
    seen = (e) => {
      if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      for (let p = e; p; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.05) return false;
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H;
    },
    say = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join();
  if (!demo.about.on) {
    /* 一块块的：左上角几颗、右上角几颗、左下角、底下那一条、面板、冒出来的小片 */
    const blocks = [
      ...document.querySelectorAll("#tools button, #side button"),
      ...document.querySelectorAll("#quick, #bench .shell, #book, #quick .perch.on, #howto.on, .bubble.on"),
    ].filter(seen);
    blocks.forEach((a, i) => {
      const r = a.getBoundingClientRect(),
        name = a.id || a.getAttribute("aria-label") || a.className;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)
        bad.add(`${name} 出屏幕 ${say(r)}`);
      for (const b of blocks.slice(i + 1)) {
        if (a.contains(b) || b.contains(a)) continue;
        const q = b.getBoundingClientRect(),
          x = Math.min(r.right, q.right) - Math.max(r.left, q.left),
          y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (x > 1 && y > 1) bad.add(`${name} 和 ${b.id || b.getAttribute("aria-label") || b.className} 叠着`);
      }
    });
  }
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = words.nextNode());) {
    const e = t.parentElement,
      text = t.data.trim().slice(0, 14);
    if (!text || e.closest("svg, script, style, #cover, .folded #book") || !seen(e)) continue;
    const range = document.createRange();
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect(),
      box = e.closest("button, .cell, b, label, .perch, #sheet, .leaf")?.getBoundingClientRect();
    if (e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible")
      bad.add(`切断了「${text}」`);
    if (box && (r.left < box.left - 4 || r.right > box.right + 4)) bad.add(`出框了「${text}」`);
  }
  if (demo.about.on) {
    const a = document.querySelector("#about .enter").getBoundingClientRect(),
      b = document.querySelector("#about .pane").getBoundingClientRect(),
      c = document.querySelector("#about .page.on").getBoundingClientRect(),
      hit = (p, q) =>
        Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 &&
        Math.min(p.bottom, q.bottom) > Math.max(p.top, q.top);
    if (hit(a, b)) bad.add("“进入”压在窗上");
    if (a.right > W) bad.add("“进入”出屏幕");
    for (const e of document.querySelectorAll("#about .page.on > *")) {
      const r = e.getBoundingClientRect();
      if (r.bottom > c.bottom + 6) bad.add("字压到页脚");
    }
  }
  return [...bad];
};

await suite(
  { title: "合身", together: 2 },
  ...SIZES.filter(([w, h]) => !ONLY || `${w}x${h}` === ONLY).map(
    ([width, height, touch, locale]) =>
      async () => {
        const p = await open({
          width,
          height,
          hasTouch: !!touch,
          isMobile: !!touch,
          locale,
          seeing: !!SHOTS,
        });
        for (const [name, act] of Object.entries(STATES)) {
          await p.evaluate(tidy);
          await p.waitForTimeout(400);
          await p.evaluate((a) => void (0, eval)(a), act);
          /* 滑进来的半路上当然在屏幕外头：停稳了再算，最多等三秒 */
          let bad = [];
          for (let i = 0; i < 10; i++) {
            await p.waitForTimeout(i ? 250 : 700);
            if (!(bad = await p.evaluate(faults)).length) break;
          }
          check(`${width}×${height} ${locale.slice(0, 2)} ${name}`, !bad.length, bad.slice(0, 5).join("；"));
          if (SHOTS) await p.screenshot({ path: `${SHOTS}/${width}x${height}_${name}.png` });
        }
        await p.close();
      },
  ),
);
