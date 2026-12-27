/**
 * 打开网页要多久、时间花在哪。
 *   node tools/boot.mjs [网页.html] [--slow 4] [--times 3] [--after 14] [--new] [--json 结果.json] [--profile]
 * --new 当作头一回来的人：引导页自己打开。不写就当来过。
 * --profile 再列出热启动时谁最费处理器（网页要用 build.mjs --dev 打，名字才看得懂），和冷启动时每份着色器等了多久。
 * 每一轮都用全新的浏览器资料夹开两次：第一次着色器全是没见过的（冷），第二次是上次编过的（热）。
 * 苹果的显卡驱动自己也记着编过的着色器，换资料夹躲不掉，所以“冷”的那次另有办法，见 unseen.mjs。
 * --slow 4 是把处理器放慢四倍，装作一台慢一点的电脑。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { takeSlot } from "./slot.mjs";
import { unseen } from "./unseen.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  slow = +opt("--slow", 1),
  /** 开场走完以后再看几秒：趁闲着备着色器的那会儿卡不卡 */ after = +opt("--after", 0),
  times = +opt("--times", 3),
  json = opt("--json"),
  /** 只量冷的那次 */ cold = args.includes("--cold") && !!args.splice(args.indexOf("--cold"), 1),
  /** 头一回来 */ fresh = args.includes("--new") && !!args.splice(args.indexOf("--new"), 1),
  /** 走快道，不等别人停下：只看先后，不看快慢时用 */ quick =
    args.includes("--quick") && !!args.splice(args.indexOf("--quick"), 1),
  profiling = args.includes("--profile") && args.splice(args.indexOf("--profile"), 1),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

/** 装在网页里的表：谁在什么时候发生，编着色器花了多久 */
const watch = (all) => {
  const B = (window.__boot = { marks: {}, frames: [], long: [], link: 0, links: 0, wait: 0, tex: 0, buf: 0 }),
    mark = (k) => (B.marks[k] ??= performance.now());
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) B.long.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  /* 哪份着色器什么时候等、等了多久 */
  B.waits = [];
  if (all) Error.stackTraceLimit = 40;
  const names = new WeakMap(),
    G = WebGL2RenderingContext.prototype,
    /* 这几样会停下来等显卡进程答话，时间都算在“等着色器”里 */
    clocked = (name, into) => {
      const was = G[name];
      G[name] = function (...a) {
        const t = performance.now(),
          out = was.apply(this, a),
          d = performance.now() - t;
        if (into) B[into] += d;
        if ((into === "wait" || !into) && d > 3)
          B.waits.push([
            Math.round(t),
            Math.round(d),
            name,
            names.get(a[0]) ?? "?",
            (new Error().stack.match(/at (?:Object\.|[\w$]+\.)?[\w$]+/g) ?? [])
              .slice(2, 24)
              .map((s) => s.slice(3))
              .join("<"),
          ]);
        return out;
      };
    };
  for (const k of [
    "getProgramParameter",
    "getShaderParameter",
    "getProgramInfoLog",
    "getShaderInfoLog",
    "getActiveUniform",
    "getActiveAttrib",
    "getUniformLocation",
    "getAttribLocation",
  ])
    clocked(k, "wait");
  for (const k of ["texImage2D", "texSubImage2D", "texStorage2D", "generateMipmap"]) clocked(k, "tex");
  for (const k of ["bufferData", "bufferSubData"]) clocked(k, "buf");
  /* 停下来等显卡的不只是编着色器：头一次画、清空、读回来都会。要列是谁，就样样都掐着表 */
  if (all)
    for (const k of Object.getOwnPropertyNames(G)) {
      const d = Object.getOwnPropertyDescriptor(G, k);
      if (typeof d.value === "function" && k !== "constructor" && !/^(get|tex|buffer|generate)/.test(k))
        clocked(k);
    }
  const { linkProgram, getProgramParameter } = G;
  /* 每份着色器什么时候交出去、什么时候问到它编好了 */
  B.made = [];
  const rows = new WeakMap();
  G.getProgramParameter = function (p, what) {
    const out = getProgramParameter.call(this, p, what),
      row = rows.get(p);
    if (what === 0x91b1 && out && row && !row[2]) row[2] = Math.round(performance.now());
    return out;
  };
  G.linkProgram = function (p) {
    B.links++;
    names.set(
      p,
      (this.getAttachedShaders(p) ?? [])
        .map((q) => this.getShaderSource(q)?.match(/SHADER_NAME (\S+)/)?.[1])
        .join("/") +
        "#" +
        B.links +
        "@" +
        Math.round(performance.now()),
    );
    rows.set(p, [names.get(p).split("@")[0], Math.round(performance.now())]);
    B.made.push(rows.get(p));
    return linkProgram.call(this, p);
  };
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    mark("脚本开始跑");
    const out = get.apply(this, a);
    mark("拿到画布");
    return out;
  };
  let demo;
  Object.defineProperty(window, "demo", {
    configurable: true,
    get: () => demo,
    set(v) {
      demo = v;
      mark("模块装好");
    },
  });
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (f) => {
    return raf((t) => {
      const a = performance.now();
      f(t);
      B.frames.push([a, performance.now() - a]);
    });
  };
  document.addEventListener("DOMContentLoaded", () => {
    mark("读完网页，开始装界面");
    new MutationObserver(() => document.body.classList.contains("born") && mark("草开始长")).observe(
      document.body,
      { attributes: true },
    );
    let calm = 0;
    const look = () => {
      if (
        demo?.settled?.() &&
        document.querySelector("#book:not([style*='opacity: 0'])") &&
        document.body.classList.contains("born")
      ) {
        if (++calm > 3) mark("开场走完");
      } else calm = 0;
      if (!B.marks["开场走完"]) setTimeout(look, 50);
    };
    look();
  });
};

/** 从录下来的画面里找：哪一刻屏幕上第一次有东西、第一次看见绿草、草铺满 */
const eye = async (ctx, frames, origin) => {
  const p = await ctx.newPage(),
    out = await p.evaluate(async (list) => {
      const c = new OffscreenCanvas(64, 40).getContext("2d", { willReadFrequently: true }),
        got = [];
      for (const [t, data] of list) {
        const im = new Image();
        im.src = "data:image/jpeg;base64," + data;
        await im.decode();
        c.drawImage(im, 0, 0, 64, 40);
        const d = c.getImageData(0, 0, 64, 40).data;
        let green = 0,
          dark = 0,
          inked = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 1] > d[i] + 12 && d[i + 1] > d[i + 2] + 30) green++;
          if (d[i] + d[i + 1] + d[i + 2] < 600) dark++;
          if (d[i] + d[i + 1] + d[i + 2] < 763) inked++;
        }
        got.push([t, green / 2560, dark / 2560, inked / 2560]);
      }
      return got;
    }, frames);
  await p.close();
  const most = Math.max(...out.map((o) => o[1])),
    at = (f) => (out.find(f)?.[0] ?? NaN) - origin;
  if (process.env.SHOW)
    for (const o of out) console.log((o[0] - origin).toFixed(0), o[1].toFixed(3), o[2].toFixed(3));
  return {
    /* 开场那张纸，或者别的什么，反正不是一片空白 */ 不再空白: at((o) => o[3] > 0.5),
    见到画面: at((o) => o[2] > 0.4),
    /* 界面自己也有一点绿，画面出来以后才算 */ 见到草: at((o) => o[2] > 0.4 && o[1] > 0.045),
    草铺满: at((o) => o[1] > most * 0.95),
  };
};

const once = async (dir, strange) => {
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: "chrome",
    args: ["--use-angle=metal", "--enable-gpu"],
    viewport: { width: 1440, height: 860 },
    deviceScaleFactor: 2,
  });
  try {
    const p = ctx.pages()[0] ?? (await ctx.newPage()),
      cdp = await ctx.newCDPSession(p),
      shots = [];
    p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
    await p.goto("about:blank");
    await p.addInitScript((fresh) => {
      try {
        if (!fresh) localStorage.setItem("murmur.about", "true");
        localStorage.setItem("murmur.named", "true");
        localStorage.setItem("murmur.time", '{"on":false}');
        localStorage.setItem("murmur.device", '{"mode":"balanced"}');
      } catch {
        /* 空白页没有这个 */
      }
    }, fresh);
    await p.addInitScript(watch, !!profiling);
    if (strange) await unseen(p);
    if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
    cdp.on("Page.screencastFrame", (f) => {
      shots.push([f.metadata.timestamp * 1000, f.data]);
      cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 360, maxHeight: 215 });
    if (profiling) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 250 });
      await cdp.send("Profiler.start");
    }
    await p.goto(pathToFileURL(page).href, { waitUntil: "commit" });
    await p.waitForFunction(() => window.__boot?.marks["开场走完"], null, { timeout: 60000, polling: 200 });
    await p.waitForTimeout(500 + after * 1000);
    await cdp.send("Page.stopScreencast");
    const { profile } = profiling ? await cdp.send("Profiler.stop") : {};
    const got = await p.evaluate(async () => {
      const B = window.__boot,
        nav = performance.getEntriesByType("navigation")[0],
        pics = [...document.images],
        t = performance.now();
      await Promise.all(pics.map((i) => i.decode().catch(() => {})));
      return {
        ...B,
        origin: performance.timeOrigin,
        nav: { 收完网页: nav.responseEnd },
        curtain: Object.fromEntries(
          [
            ["着色器交出去", "curtain-asked"],
            ["着色器都编好", "curtain-programs"],
            ["样样备齐", "curtain-ready"],
          ].map(([k, m]) => [k, performance.getEntriesByName(m)[0]?.startTime]),
        ),
        pics: pics.length,
        ready: pics.filter((i) => i.complete).length,
        decode: performance.now() - t,
        programs: demo.stage.renderer.info.programs.length,
        heap: performance.memory.usedJSHeapSize / 1048576,
      };
    });
    if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    return { ...got, profile, seen: await eye(ctx, shots, got.origin) };
  } finally {
    await ctx.close();
  }
};
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

const free = await takeSlot(quick ? { quick } : { alone: true }),
  runs = { 冷: [], 热: [] };
try {
  for (let i = 0; i < times; i++) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "caodi-boot-"));
    try {
      runs.冷.push(await once(dir, true));
      if (cold) continue;
      /* 热：同一个资料夹先正常开一次，让它把没掺数的那份也记下来 */
      if (!i) await once(dir, false);
      runs.热.push(await once(dir, false));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
} finally {
  free();
}
const rows = (r) => {
  const first = r.frames.filter(([t]) => t < (r.marks["开场走完"] ?? 1e9)),
    after = first.filter(([t]) => t >= r.marks["草开始长"]),
    gaps = after.slice(1).map(([t], i) => t - after[i][0]),
    /* 开场以后，趁闲着备东西的那会儿。两次画面隔了多久，比“脚本停没停”更像人看见的：显卡忙着，画面也会停 */
    rest = r.frames.filter(([t]) => t >= r.marks["草开始长"]),
    late = rest.slice(1).map(([t], i) => t - rest[i][0]),
    long = r.long.filter(([t]) => t > r.marks["草开始长"] + 150).map(([, d]) => d);
  return {
    收完网页: r.nav.收完网页,
    ...r.marks,
    ...r.curtain,
    ...r.seen,
    开场最长的一帧: Math.max(...gaps),
    "开场超过 32 毫秒的帧": gaps.filter((g) => g > 32).length,
    "露面以后，画面最久停了多久": Math.max(...late),
    "露面以后，停过 50 毫秒的次数": late.filter((g) => g > 50).length,
    "露面以后，画面停住的一共": late.filter((g) => g > 50).reduce((a, b) => a + b, 0),
    "露面以后，脚本最久停了多久": Math.max(0, ...long),
    "等着色器，共": r.wait,
    "传图，共": r.tex,
    "传顶点，共": r.buf,
    着色器几种: r.programs,
    网页上几张小图: r.pics,
    "JS 堆 MB": r.heap,
  };
};
const table = Object.fromEntries(Object.entries(runs).map(([k, l]) => [k, l.map(rows)])),
  names = Object.keys(table.冷[0]);
console.log(
  `${path.basename(path.dirname(page))}/${path.basename(page)}  ${(fs.statSync(page).size / 1048576).toFixed(2)} MB，处理器放慢 ${slow} 倍，各 ${times} 次取中间那次`,
);
console.log("| 毫秒 | 冷 | 热 |\n|---|---|---|");
for (const n of names) {
  const f = (k) => (mid(table[k].map((r) => r[n] ?? NaN)) ?? NaN).toFixed(0);
  console.log(`| ${n} | ${f("冷")} | ${f("热")} |`);
}
for (const k of cold ? ["冷"] : ["冷", "热"])
  console.log(
    k,
    "停住超过 50 毫秒的地方（从第几毫秒、停多久）：",
    runs[k][0].long.map((l) => l.join("+")).join("  "),
  );
if (profiling) {
  const { costs, list } = await import("./profile.mjs"),
    r = runs[cold ? "冷" : "热"].at(-1),
    { self, total } = costs(r.profile);
  console.log(
    `\n${cold ? "冷" : "热"}启动，自己花的毫秒\n` +
      list(self, 45) +
      "\n\n连同它叫的一起\n" +
      list(total, 110),
  );
  console.log(
    "\n冷启动，停下来等显卡：第几毫秒 等了多久 哪一份 谁要的\n" +
      runs.冷[0].waits.map((w) => w.join("  ")).join("\n") +
      "\n\n冷启动，每份着色器：第几毫秒交出去 过多久编好\n" +
      runs.冷[0].made.map(([n, a, b]) => `${a}  ${b ? b - a : "?"}  ${n}`).join("\n"),
  );
}
if (json) fs.writeFileSync(json, JSON.stringify(runs));
