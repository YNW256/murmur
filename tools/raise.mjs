/**
 * 把开场录下来：从空白、开场那张纸，到露出草地（或者简介），一帧一帧存成图。
 *   node tools/raise.mjs 存到哪个文件夹 [网页.html] [--size 1280x800] [--slow 4] [--net 1.5] [--new] [--hot] [--hour 21] [--calm] [--ms 6000]
 * --net 1.5 从本机的小服务器下载，限到每秒 1.5 MB（压过的），看进度条在下载时走没走。不写就是双击打开的样子
 * --slow 4 处理器放慢四倍；--new 头一回来；--hot 先开一次再录第二次，不写就装作这台电脑从没编过这些着色器；--hour 上次停在几点；--calm 系统开了“减少动态效果”
 * 文件名是打开以后第几毫秒。最后打印每一帧隔了多久、进度条走到哪了
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { takeSlot } from "./slot.mjs";
import { unseen } from "./unseen.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1),
  [width, height] = opt("--size", "1280x800").split("x").map(Number),
  slow = +opt("--slow", 1),
  net = +opt("--net", 0),
  hour = opt("--hour"),
  ms = +opt("--ms", 6000),
  fresh = flag("--new"),
  hot = flag("--hot"),
  calm = flag("--calm"),
  out = path.resolve(args[0]),
  page = path.resolve(args[1] ?? path.join(root, "dist/index.html"));

/** 网上打开：压过再传，和分享出去的一样 */
const serve = () =>
  new Promise((done) => {
    const body = gzipSync(fs.readFileSync(page)),
      s = http.createServer((q, r) => {
        if (q.url !== "/") return r.writeHead(404).end();
        r.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Encoding": "gzip" }).end(
          body,
        );
      });
    s.listen(0, "127.0.0.1", () => done(s));
  });
/** 每一帧记下进度条真的停在哪 */
const watch = ([fresh, hour]) => {
  try {
    if (!fresh) localStorage.setItem("murmur.about", "true");
    localStorage.setItem("murmur.named", "true");
    localStorage.setItem("murmur.time", '{"on":false}');
    localStorage.setItem("murmur.device", '{"mode":"balanced"}');
    if (hour != null && !localStorage.getItem("murmur"))
      localStorage.setItem("murmur", JSON.stringify({ day: { time: +hour, plain: false } }));
  } catch {
    /* 空白页没有这个 */
  }
  const B = (window.__raise = { bar: [], long: [] });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) B.long.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  const look = () => {
    const b = document.querySelector("#first b");
    if (b) {
      const w = b.getBoundingClientRect(),
        all = b.parentElement.getBoundingClientRect();
      B.bar.push([
        Math.round(performance.now()),
        +((w.right - all.left) / all.width).toFixed(3),
        +(+getComputedStyle(b.parentElement).opacity).toFixed(2),
      ]);
    } else if (B.bar.length) return;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const free = await takeSlot(),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "caodi-raise-")),
  server = net ? await serve() : undefined,
  url = server ? `http://127.0.0.1:${server.address().port}/` : pathToFileURL(page).href;
try {
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: "chrome",
    args: ["--use-angle=metal", "--enable-gpu"],
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: width < 700,
    reducedMotion: calm ? "reduce" : "no-preference",
  });
  const p = ctx.pages()[0] ?? (await ctx.newPage()),
    cdp = await ctx.newCDPSession(p);
  let shots = [];
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await p.addInitScript(watch, [fresh, hour]);
  if (!hot) await unseen(p);
  else {
    await p.goto(url);
    await p.waitForTimeout(5000);
  }
  await p.goto("about:blank");
  cdp.on("Page.screencastFrame", (f) => {
    shots.push([f.metadata.timestamp * 1000, f.data]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  if (net) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 80,
      downloadThroughput: net * 1048576,
      uploadThroughput: 1048576,
    });
  }
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 80,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  });
  await p.goto(url, { waitUntil: "commit" });
  await p.waitForTimeout(ms);
  await cdp.send("Page.stopScreencast");
  const got = await p.evaluate(() => ({ ...window.__raise, origin: performance.timeOrigin }));
  fs.mkdirSync(out, { recursive: true });
  /* 上回录的先清掉，只清自己认得的 */
  for (const f of fs.readdirSync(out)) if (/^\d{5}\.jpg$/.test(f)) fs.rmSync(path.join(out, f));
  shots = shots.map(([t, d]) => [Math.round(t - got.origin), d]).filter(([t]) => t > -300);
  for (const [t, d] of shots)
    fs.writeFileSync(
      path.join(out, String(Math.max(0, t)).padStart(5, "0") + ".jpg"),
      Buffer.from(d, "base64"),
    );
  const gaps = shots.slice(1).map(([t], i) => [shots[i][0], t - shots[i][0]]);
  console.log(`${shots.length} 帧，头一帧在第 ${shots[0]?.[0]} 毫秒`);
  console.log(
    "隔得久的（从第几毫秒、多久）：",
    gaps
      .filter(([, d]) => d > 50)
      .map((g) => g.join("+"))
      .join("  "),
  );
  console.log("主线程停住：", got.long.map((g) => g.join("+")).join("  "));
  /* 进度条：每隔一百来毫秒报一次。走到几成、看得见几成 */
  let last = -1e9;
  console.log(
    "进度条：",
    got.bar
      .filter(([t], i, l) => (t - last >= 100 || i === l.length - 1) && ((last = t), true))
      .map(([t, k, o]) => `${t}:${(k * 100).toFixed(0)}%${o < 1 ? `(${o})` : ""}`)
      .join(" "),
  );
  await ctx.close();
} finally {
  server?.close();
  fs.rmSync(dir, { recursive: true, force: true });
  free();
}
