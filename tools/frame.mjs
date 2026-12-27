/**
 * 每一帧脚本花多少、新占多少内存、往显卡传多少。
 *   node tools/frame.mjs [网页.html] [--scenes cottage,m-mill 或 0-6] [--states 静,转,手,球] [--secs 2] [--profile] [--sites]
 * 场面：二十处小景的编号，另有 lawn（草坡）、forest（满坡的树林）、origin（默认的小块）。
 * 四种状态：静（什么都不碰，风在吹）、转（一直转镜头）、手（在草上来回划）、球（球在滚）。
 * --profile 列出最费处理器的函数，--sites 列出最占内存的和传得最多的地方；这两样要用 build.mjs --dev 打的网页，名字才看得懂。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { costs, list } from "./profile.mjs";
import { shut, takeSlot } from "./slot.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1),
  want = opt("--scenes", "0-5"),
  states = opt("--states", "静,转,手,球").split(","),
  secs = +opt("--secs", 2),
  json = opt("--json"),
  /** 不独占：只看是谁、传多少，不看快慢时用 */ share = flag("--share"),
  profiling = flag("--profile"),
  sites = flag("--sites"),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

const watch = (sites) => {
  const F = (window.__f = { on: false, js: [], gaps: [], up: 0, calls: 0, heap: [], from: new Map() }),
    raf = window.requestAnimationFrame;
  let last = 0,
    stamp = 0,
    spent = 0;
  /* 同一帧里可能有好几个回调，加在一起算 */
  window.requestAnimationFrame = (f) =>
    raf((t) => {
      if (t !== stamp && F.on) {
        if (last) {
          F.gaps.push(t - last);
          F.js.push(spent);
          F.heap.push(performance.memory.usedJSHeapSize);
        }
        spent = 0;
        last = t;
      }
      if (!F.on) last = 0;
      stamp = t;
      const a = performance.now();
      f(t);
      spent += performance.now() - a;
    });
  const G = WebGL2RenderingContext.prototype,
    count = (name, size) => {
      const was = G[name];
      G[name] = function (...a) {
        if (F.on) {
          const n = size(a);
          F.up += n;
          F.calls++;
          if (sites && n) {
            const s = (new Error().stack.match(/at (?:Object\.|[\w$]+\.)?[\w$]+/g) ?? [])
                .slice(1, 9)
                .map((q) => q.slice(3))
                .join("<"),
              at = name + " " + s;
            F.from.set(at, (F.from.get(at) ?? 0) + n);
          }
        }
        return was.apply(this, a);
      };
    },
    bytes = (v) => v?.byteLength ?? (typeof v === "number" ? 0 : 0);
  count("bufferSubData", (a) => (a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : bytes(a[2])));
  count("bufferData", (a) => (a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : bytes(a[1])));
  count("texSubImage2D", (a) =>
    a.length > 7 ? a[4] * a[5] * 4 : (a[6]?.width ?? 0) * (a[6]?.height ?? 0) * 4,
  );
  count("texImage2D", (a) => (a.length > 6 ? bytes(a[8]) : (a[5]?.width ?? 0) * (a[5]?.height ?? 0) * 4));
};

const free = await takeSlot({ alone: !share }),
  b = await chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"],
  }),
  all = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 }),
    cdp = await p.context().newCDPSession(p);
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  /* 当作来过的人打开，不出简介 */
  await p.addInitScript(() => {
    try {
      localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
      localStorage.setItem("murmur.time", '{"on":false}');
      localStorage.setItem("murmur.device", '{"mode":"balanced"}');
    } catch {
      /* 空白页没有这个 */
    }
  });
  await p.addInitScript(watch, sites);
  await p.goto(pathToFileURL(page).href);
  await p.waitForFunction(() => window.demo?.settled?.() && document.body.classList.contains("born"), null, {
    timeout: 30000,
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => demo.bare(true));
  const ids = await p.evaluate(() => demo.scenes.map((s) => s.id)),
    range = want.match(/^(\d+)-(\d+)$/),
    chosen = want === "all" ? ids : range ? ids.slice(+range[1], +range[2] + 1) : want.split(",");
  for (const id of chosen) {
    await p.evaluate((id) => {
      const s = demo.scenes.find((q) => q.id === id);
      if (s) {
        demo.load(s.doc);
        return demo.pose(s.look[0], s.look[1], true);
      }
      const d = structuredClone(demo.origin);
      if (id === "lawn") Object.assign(d.area, { size: "meadow" });
      if (id === "forest") Object.assign(d.area, { size: "meadow", woods: 1, rocks: 1, far: 60 });
      demo.load(d);
      demo.look(id === "origin" ? "近看" : "远望", true);
    }, id);
    await p.waitForTimeout(500);
    await p.waitForFunction(() => demo.settled(), null, { timeout: 20000, polling: 100 }).catch(() => {});
    await p.waitForTimeout(1300);
    for (const state of states) {
      if (profiling) {
        await cdp.send("Profiler.enable");
        await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
        await cdp.send("Profiler.start");
      }
      if (sites)
        await cdp.send("HeapProfiler.startSampling", {
          samplingInterval: 4096,
          includeObjectsCollectedByMajorGC: true,
          includeObjectsCollectedByMinorGC: true,
        });
      /* 在网页里自己发动作，每帧恰好一下：从外面发，快慢全看两边说话要多久 */
      const got = await p.evaluate(
        async ([state, secs]) => {
          const F = window.__f,
            { lens, stage, toy } = demo,
            c = stage.canvas,
            r = c.getBoundingClientRect(),
            view = lens.view.map((v) => [...v]),
            move = (x, y) => {
              const o = {
                clientX: x,
                clientY: y,
                pointerId: 1,
                pointerType: "mouse",
                isPrimary: true,
                bubbles: true,
                buttons: 0,
              };
              c.dispatchEvent(new PointerEvent("pointermove", o));
            };
          Object.assign(F, { on: false, js: [], gaps: [], up: 0, calls: 0, heap: [], from: new Map() });
          await new Promise((q) => requestAnimationFrame(q));
          F.on = true;
          const start = performance.now();
          let n = 0;
          if (state === "球") {
            const { x, z } = toy.ball.position;
            Object.assign(toy, { lost: 0, held: false, free: true });
            toy.p.set(x, toy.restAt(x, z), z);
            toy.last.set(x, z);
            toy.v.set(0.9, 0, 0.5);
            toy.wake();
          }
          await new Promise((done) => {
            const step = () => {
              const t = (performance.now() - start) / 1000;
              if (t > secs) return done();
              if (state === "转") {
                const [e, a] = view,
                  k = t * 0.5,
                  dx = e[0] - a[0],
                  dz = e[2] - a[2];
                lens.look(
                  [
                    a[0] + dx * Math.cos(k) - dz * Math.sin(k),
                    e[1],
                    a[2] + dx * Math.sin(k) + dz * Math.cos(k),
                  ],
                  a,
                  true,
                );
              }
              if (state === "手")
                move(
                  r.left + r.width * (0.5 + 0.22 * Math.sin(t * 3.1)),
                  r.top + r.height * (0.62 + 0.12 * Math.sin(t * 1.7)),
                );
              n++;
              requestAnimationFrame(step);
            };
            step();
          });
          F.on = false;
          if (state === "转") lens.look(view[0], view[1], true);
          if (state === "手") move(r.left + 2, r.top + 2);
          const { js, gaps, heap } = F,
            sorted = (l) => [...l].sort((x, y) => x - y),
            at = (l, k) => sorted(l)[Math.min(l.length - 1, Math.floor(l.length * k))] ?? 0;
          let made = 0,
            sweeps = 0;
          for (let i = 1; i < heap.length; i++)
            if (heap[i] >= heap[i - 1]) made += heap[i] - heap[i - 1];
            else sweeps++;
          return {
            frames: js.length,
            mean: js.reduce((s, v) => s + v, 0) / js.length,
            p95: at(js, 0.95),
            most: Math.max(...js),
            gap: Math.max(...gaps),
            late: gaps.filter((g) => g > 25).length,
            fps: 1000 / (gaps.reduce((s, v) => s + v, 0) / gaps.length),
            kb: made / 1024 / js.length,
            sweeps,
            up: F.up / 1024 / js.length,
            calls: F.calls / js.length,
            from: [...F.from]
              .sort((x, y) => y[1] - x[1])
              .slice(0, 14)
              .map(([k, v]) => [k, v / 1024 / js.length]),
          };
        },
        [state, secs],
      );
      const { profile } = profiling ? await cdp.send("Profiler.stop") : {},
        heap = sites ? (await cdp.send("HeapProfiler.stopSampling")).profile : undefined;
      all.push({ id, state, ...got });
      if (profiling) {
        const { self, total } = costs(profile);
        console.log(
          `\n${id} ${state}：每帧毫秒，自己花的\n${list(
            self.filter(([k]) => !/^\(idle|^\(program/.test(k)),
            28,
            got.frames,
          )}\n  —— 连同它叫的\n${list(total, 45, got.frames)}`,
        );
      }
      if (sites) {
        const sum = new Map(),
          walk = (n, way) => {
            const f = n.callFrame,
              here = [`${f.functionName || "无名"}:${f.lineNumber + 1}`, ...way].slice(0, 4);
            if (n.selfSize) sum.set(here.join("<"), (sum.get(here.join("<")) ?? 0) + n.selfSize);
            for (const c of n.children) walk(c, here);
          };
        walk(heap.head, []);
        console.log(
          `\n${id} ${state}：每帧新占的内存，KB\n${[...sum]
            .sort((x, y) => y[1] - x[1])
            .slice(0, 26)
            .map(([k, v]) => (v / 1024 / got.frames).toFixed(2).padStart(9) + "  " + k)
            .join(
              "\n",
            )}\n  —— 每帧往显卡传的，KB\n${got.from.map(([k, v]) => v.toFixed(1).padStart(9) + "  " + k).join("\n")}`,
        );
      }
      await p.waitForTimeout(state === "球" || state === "手" ? 500 : 100);
    }
  }
} finally {
  await shut(b);
  free();
}
const f = (v, n = 1) => v.toFixed(n);
console.log(
  `\n| 场面 | 状态 | 脚本 毫秒 | 九成五 | 最长 | 帧率 | 最长间隔 | 晚了的帧 | 新占内存 KB/帧 | 回收几次 | 传给显卡 KB/帧 |\n|---|---|---|---|---|---|---|---|---|---|---|`,
);
for (const r of all)
  console.log(
    `| ${r.id} | ${r.state} | ${f(r.mean, 2)} | ${f(r.p95)} | ${f(r.most)} | ${f(r.fps, 0)} | ${f(r.gap, 0)} | ${r.late} | ${f(r.kb, 0)} | ${r.sweeps} | ${f(r.up, 0)} |`,
  );
if (json) fs.writeFileSync(json, JSON.stringify(all));
