/**
 * 一处处场景走一遍，照平常那样真的跑着，一处一行：换过来最长的一帧、跑稳以后每帧脚本和显卡各花多少、画多少、占多少内存。
 *   node tools/survey.mjs [网页.html] [--scenes m-lake,cottage,草坡,树林,小块 或 0-11] [--mode balanced] [--turn] [--hour 21.5] [--存 数.json]
 * 读数是 engine/gauge.ts 给的，和性能浮窗上看到的是同一份。--turn 量的时候慢慢绕着看。
 * 想再往细里拆（影子、倒影、草、水各多少），用 tools/passes.mjs。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold, eyes } from "./eyes.mjs";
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
  mode = opt("--mode", "balanced"),
  hour = opt("--hour"),
  json = opt("--存"),
  turn = flag("--turn"),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

const free = await takeSlot({ alone: true }),
  b = await chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"],
  }),
  rows = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 }),
    cdp = await p.context().newCDPSession(p);
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await blindfold(p);
  await p.goto(pathToFileURL(page).href);
  await p.waitForFunction(() => window.demo?.settled?.() && document.body.classList.contains("born"), null, {
    timeout: 30000,
  });
  await eyes(p, true);
  await p.evaluate((m) => demo.quality.pick(m), mode);
  /* 等闲着时备的那些着色器都备好 */
  await p.waitForTimeout(12000);
  const all = await p.evaluate(() => demo.scenes.map((s) => [s.id, s.name])),
    range = want.match(/^(\d+)-(\d+)$/),
    chosen = range ? all.slice(+range[1], +range[2] + 1).map(([id]) => id) : want.split(",");
  for (const id of chosen) {
    const got = await p.evaluate(
      async ([id, hour, turn]) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
          s = demo.scenes.find((q) => q.id === id || q.name === id),
          gaps = [];
        let on = true,
          last = performance.now();
        const f = () => {
          const t = performance.now();
          gaps.push(t - last);
          last = t;
          if (on) requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
        const d = structuredClone(s?.doc ?? demo.origin);
        if (!s && id !== "小块") d.area.size = "meadow";
        if (id === "树林") Object.assign(d.area, { woods: 1, rocks: 1, far: 60 });
        if (hour) Object.assign(d.day, { plain: false, time: +hour });
        demo.load(d);
        if (s) demo.pose(...s.look);
        else demo.look(id === "小块" ? "近看" : "远望");
        await wait(600);
        for (let i = 0; i < 100 && !demo.settled(); i++) await wait(100);
        await wait(1500);
        on = false;
        const swap = gaps.slice(1).sort((a, b) => b - a);
        /* 省着算的那几份着色器要等镜头停稳才换上 */
        demo.lean.rush = true;
        for (let i = 0; i < 80 && (i < 5 || demo.lean.busy || demo.stage.brewing); i++) await wait(100);
        const reads = [],
          [from, to] = demo.lens.view,
          leave = demo.gauge.watch({ read: (r) => reads.push(r) }),
          end = performance.now() + 4500;
        for (let a = 0; performance.now() < end;) {
          await new Promise(requestAnimationFrame);
          if (!turn) continue;
          a += 0.004;
          const [x, z] = [from[0] - to[0], from[2] - to[2]],
            [c, n] = [Math.cos(a), Math.sin(a)];
          demo.lens.look([to[0] + x * c + z * n, from[1], to[2] - x * n + z * c], to, true);
        }
        leave();
        const mid = (k) =>
            reads
              .slice(1)
              .map((r) => r[k] ?? -1)
              .sort((p, q) => p - q)[(reads.length - 1) >> 1],
          r = reads.at(-1);
        return {
          name: s?.name ?? id,
          swap: swap[0],
          late: swap.filter((g) => g > 32).length,
          fps: mid("fps"),
          worst: r.worst,
          script: mid("script"),
          card: mid("card"),
          calls: r.calls,
          tris: r.tris,
          blades: r.blades,
          things: r.things,
          images: r.images,
          meshes: r.meshes,
        };
      },
      [id, hour, turn],
    );
    await cdp.send("HeapProfiler.collectGarbage");
    got.heap = (await p.evaluate(() => performance.memory.usedJSHeapSize)) / 1048576;
    rows.push(got);
  }
} finally {
  await shut(b);
  free();
}
console.log(
  "| 场景 | 换过来最长的一帧 | 超过 32 毫秒的帧 | 帧率 | 最慢 1% | 脚本 | 显卡 | 绘制 | 三角形 万 | 草叶 万 | 摆件 | 图 MB | 网格 MB | JS 堆 MB |\n" +
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
);
for (const r of rows)
  console.log(
    `| ${r.name} | ${r.swap.toFixed(0)} | ${r.late} | ${r.fps.toFixed(0)} | ${r.worst?.toFixed(0)} | ${r.script.toFixed(1)} | ${r.card.toFixed(1)} | ${r.calls} | ${(r.tris / 1e4).toFixed(0)} | ${(r.blades / 1e4).toFixed(1)} | ${r.things} | ${r.images.toFixed(0)} | ${r.meshes.toFixed(0)} | ${r.heap.toFixed(0)} |`,
  );
if (json) fs.writeFileSync(json, JSON.stringify(rows, null, 1));
