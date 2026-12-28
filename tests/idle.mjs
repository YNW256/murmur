/**
 * 往后要用的着色器，开场以后趁闲着一份份备。备的时候一次也不许把网页停住：什么都不碰，看二十五秒，
 * 头一回来的、来过的各看几遍，着色器都当作这台电脑从没见过，脚本一次停顿不超过 150 毫秒。
 * 量的是快慢，自己会等到独占（tools/slot.mjs），不在全部测试里头。
 *   node tests/idle.mjs            各看两遍，两分钟
 *   TIMES=6 node tests/idle.mjs    各看六遍
 *   PAGE=旧.html node tests/idle.mjs
 * 浏览器自己开，不走 kit.mjs：这一条要能单独捡到旧版本上去跑，那时候还没有 tools/chrome.mjs
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { shut, takeSlot } from "../tools/slot.mjs";
import { unseen } from "../tools/unseen.mjs";

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  page = path.resolve(process.env.PAGE ?? fileURLToPath(new URL("../dist/index.html", import.meta.url))),
  TIMES = +(process.env.TIMES ?? 2),
  /** 看多久，毫秒 */ LONG = 25000,
  /** 脚本一次最多停多久，毫秒 */ MOST = 150,
  /**
   * 画面最多隔多久才换下一张。比脚本的松一点：头一回来的，简介窗底下那句“摸摸看？”头一次冒出来，
   * 浏览器自己备它的画法要一百二三十毫秒，偶尔到一百五
   */ GAP = 200;
if (!fs.existsSync(page)) throw Error("先打包：npm run build");

const failed = [];
let passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};

/** 脚本停过几次、画面隔了多久才换下一张，停下来的时候在等显卡答哪一句话 */
const watch = (fresh) => {
  try {
    if (!fresh) localStorage.setItem("murmur.about", "true");
    localStorage.setItem("murmur.named", "true");
    localStorage.setItem("murmur.time", '{"on":false}');
    localStorage.setItem("murmur.device", '{"mode":"balanced"}');
  } catch {
    /* 空白页没有这个 */
  }
  const I = (window.__idle = { born: 0, stops: [], asks: [], frames: 0 }),
    names = new WeakMap(),
    G = WebGL2RenderingContext.prototype,
    { linkProgram } = G;
  G.linkProgram = function (p) {
    const text = (this.getAttachedShaders(p) ?? []).map((s) => this.getShaderSource(s)).join("\n");
    names.set(p, text.match(/SHADER_NAME (\S+)/)?.[1] ?? "没起名字的");
    return linkProgram.call(this, p);
  };
  /* 问着色器有哪些数，它没编好就得停在那儿等它编完。别的都是交代一声就走 */
  for (const k of ["getProgramParameter", "getActiveUniform", "getActiveAttrib", "getUniformLocation"]) {
    const was = G[k];
    G[k] = function (...a) {
      const t = performance.now(),
        out = was.apply(this, a),
        d = performance.now() - t;
      if (d > 8) I.asks.push([t, d, names.get(a[0]) ?? "?"]);
      return out;
    };
  }
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) I.stops.push(["脚本", e.startTime, e.duration]);
  }).observe({ type: "longtask", buffered: true });
  let last = 0;
  const look = () => {
    const now = performance.now();
    if (!I.born && document.body?.classList.contains("born")) I.born = now;
    if (I.born) I.frames++;
    if (last && now - last > 50) I.stops.push(["画面", last, now - last]);
    last = now;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const visit = async (fresh) => {
  const room = await browser.newContext({
      viewport: { width: 1440, height: 860 },
      deviceScaleFactor: 2,
      locale: "zh-CN",
    }),
    p = await room.newPage();
  p.on("pageerror", (e) => check("网页报错：" + String(e).slice(0, 200), false));
  p.on("console", (m) => m.type() === "error" && check("控制台报错：" + m.text().slice(0, 300), false));
  await p.addInitScript(watch, fresh);
  await unseen(p);
  await p.goto(pathToFileURL(page).href, { waitUntil: "commit" });
  await p.waitForFunction(() => __idle.born, null, { timeout: 40000, polling: 100 });
  return p;
};
/** 从 from 起，脚本、画面各自停得最久的一次，和那时候在等谁 */
const worst = async (p, from) => {
  const { stops, asks } = await p.evaluate(() => __idle),
    of = (what) => {
      const [top] = stops.filter(([w, t]) => w === what && t > from).sort((a, b) => b[2] - a[2]);
      if (!top) return { ms: 0, say: `${what}没停过 50 毫秒` };
      const [, t, d] = top,
        mine = asks.filter((q) => q[0] >= t - 5 && q[0] < t + d).sort((a, b) => b[1] - a[1]);
      return {
        ms: d,
        say:
          `${what}最久停了 ${d | 0} 毫秒，在第 ${((t - from) / 1000).toFixed(1)} 秒` +
          (mine.length
            ? "，当场等着色器：" +
              mine
                .slice(0, 4)
                .map((q) => `${q[2]} ${q[1] | 0}`)
                .join("、")
            : ""),
      };
    };
  return { script: of("脚本"), eye: of("画面") };
};

/** 什么都不碰 */
const still = async (fresh, nth) => {
  const who = `${fresh ? "头一回来" : "来过，着色器没见过"}，第 ${nth} 遍`,
    p = await visit(fresh);
  await p.waitForTimeout(LONG);
  const { born, frames, done } = await p.evaluate(() => ({ ...__idle, done: demo.rehearsal.brewed })),
    /* 露面的那一下不算 */ w = await worst(p, born + 150);
  check(`${who}：脚本一次也没停过 ${MOST} 毫秒`, w.script.ms <= MOST, w.script.say);
  check(`${who}：画面一次也没停过 ${GAP} 毫秒`, w.eye.ms <= GAP, w.eye.say);
  /* 没在画、没备完，就等于没量 */
  check(`${who}：一直在画，该备的都编好了`, frames > LONG / 40 && done, `${frames} 帧`);
  await p.context().close();
};

const free = await takeSlot({ alone: true }),
  browser = await chromium.launch({
    channel: "chrome",
    args: [`--use-angle=${{ darwin: "metal", win32: "d3d11" }[process.platform] ?? "gl"}`, "--enable-gpu"],
  });
for (let n = 1; n <= TIMES; n++)
  for (const fresh of [false, true])
    await still(fresh, n).catch((e) => check(String(e).split("\n")[0], false));
await shut(browser);
free();
console.log(`闲着备料，不停顿：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
