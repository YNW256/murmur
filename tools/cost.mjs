/**
 * 量开销：同一个场面，某一项开着和关着，各画一帧要多少毫秒。
 *   node tools/cost.mjs 场面.json [lab.html]
 * 场面.json：[{ "name": "二十棵树", "scene": {…}, "from": […], "to": […], "wind": true, "try": { "漏光关": { "lights.gaps": 0 } } }]
 * 每一项都和“原样”轮流量，取中位数。画面是 1512×982、像素比 1.5。别人可能也在用显卡，所以只看同一行里的差，绝对数会偏大。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const [, , file, page = path.join(root, "dist/lab.html")] = process.argv,
  jobs = JSON.parse(fs.readFileSync(file, "utf8"));
const free = await takeSlot({ alone: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1512, height: 982 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  /* 当作来过的人打开，不出简介 */
  await p.addInitScript(() => {
    try {
      localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
      localStorage.setItem("murmur.time", '{"on":false}');
    } catch {
      /* 空白页没有这个 */
    }
  });
  await p.goto(pathToFileURL(path.resolve(page)).href);
  await p.waitForFunction(() => window.lab, null, { timeout: 15000 });
  for (const j of jobs) {
    await p.evaluate((s) => lab.scene(s), j.scene);
    await p.waitForTimeout(j.wait ?? 600);
    const out = await p.evaluate(
      async ([from, to, wind, tries]) => {
        lab.look(from, to);
        lab.detail();
        const { stage } = lab.world,
          gl = stage.renderer.getContext(),
          px = new Uint8Array(4),
          flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
          cost = () => {
            flush();
            const t = performance.now();
            for (let i = 0; i < 12; i++) {
              if (wind) lab.blow(0.01);
              stage.render();
            }
            flush();
            return (performance.now() - t) / 12;
          },
          list = [["原样", {}], ...Object.entries(tries ?? {})],
          got = list.map(() => []);
        for (let k = 0; k < 7; k++)
          for (const [i, [, change]] of list.entries()) {
            const back = lab.tune?.(change);
            stage.render();
            got[i].push(cost());
            lab.tune?.(back);
            await new Promise((r) => setTimeout(r, 15));
          }
        return list.map(([name], i) => [name, got[i].sort((a, b) => a - b)[3]]);
      },
      [j.from, j.to, j.wind, j.try],
    );
    const base = out[0][1];
    console.log(
      j.name +
        "：" +
        out
          .map(([n, v], i) => `${n} ${v.toFixed(2)}${i ? `（省 ${(base - v).toFixed(2)}）` : ""}`)
          .join("，") +
        "  毫秒",
    );
  }
} finally {
  await shut(b);
  free();
}
