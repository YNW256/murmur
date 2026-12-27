/**
 * 核对“没摆东西的草地”有没有变：同一批场面，用两份试验台各画一张，逐像素比。
 *   node tools/same.mjs 旧的lab.html 新的lab.html [存图的目录]
 * 会自己动的东西全部停在同一刻，所以同一份代码画两次应当一个像素都不差。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";
import { blindfold } from "./eyes.mjs";
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const [, , before, after, dir] = process.argv;
/* 花、灌木、树影、云影都照作品打开时那样开着 */
const full = { "plants.flowers": true, "plants.foliage": true, "area.shrubs": 0.5, "lights.canopy": true },
  near = [
    [1.9, 1.1, 2.6],
    [0.3, 0.1, 0],
  ],
  far = [
    [4.5, 2.1, 7.6],
    [0, 0.35, -1],
  ],
  hours = { 正午: 12, 清晨: 6.4, 上午: 9, 黄昏: 17.8, 入夜: 19.1, 夜里: 21.5 },
  jobs = Object.entries(hours).flatMap(([name, hour]) => [
    { name: name + " 小块", scene: { items: [], hour, doc: full }, view: near },
    { name: name + " 草坡", scene: { items: [], hour, meadow: true, doc: full }, view: far },
  ]);
const free = await takeSlot();
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 900, height: 560 } }),
    shots = {};
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  p.on("console", (m) => m.type() === "error" && console.log("控制台", m.text().slice(0, 800)));
  await blindfold(p);
  for (const [which, file] of [
    ["旧", before],
    ["新", after],
  ]) {
    await p.goto(pathToFileURL(path.resolve(file)).href);
    await p.waitForFunction(() => window.lab, null, { timeout: 15000 });
    /* 刚打开时球要滚走，先等它走完 */
    await p.evaluate((s) => lab.scene(s), jobs[0].scene);
    await p.waitForTimeout(2500);
    for (const j of jobs) {
      await p.evaluate((s) => lab.scene(s), j.scene);
      await p.waitForTimeout(500);
      shots[which + j.name] = await p.evaluate(([f, t]) => (lab.look(f, t), lab.still()), j.view);
      if (dir) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(
          path.join(dir, `${j.name}_${which}.png`),
          Buffer.from(shots[which + j.name].split(",")[1], "base64"),
        );
      }
    }
  }
  for (const j of jobs) {
    const [n, most, sum] = await p.evaluate(
      async (urls) => {
        const [a, b] = await Promise.all(
          urls.map(async (u) => {
            const i = new Image();
            i.src = u;
            await i.decode();
            const x = new OffscreenCanvas(i.width, i.height).getContext("2d");
            x.drawImage(i, 0, 0);
            return x.getImageData(0, 0, i.width, i.height).data;
          }),
        );
        let n = 0,
          most = 0,
          sum = 0;
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k])));
          if (d) n++;
          most = Math.max(most, d);
          sum += d;
        }
        return [n, most, sum / (a.length / 4)];
      },
      [shots["旧" + j.name], shots["新" + j.name]],
    );
    console.log(
      j.name,
      n ? `不一样的像素 ${n}，最大差 ${most} 级，平均 ${sum.toFixed(4)} 级` : "一个像素都没变",
    );
  }
} finally {
  await shut(b);
  free();
}
