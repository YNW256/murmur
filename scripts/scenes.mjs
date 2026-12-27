/**
 * 给相册里自带的照片和小景各拍一张，存进 src/app/thumbnails.json。
 * 改了小景或素材就重拍：node scripts/build.mjs && node scripts/scenes.mjs [只拍哪几处]，拍完再打包一次
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "../tools/eyes.mjs";
import { pack } from "./pack.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const slot = await import(pathToFileURL(path.join(root, "tools/slot.mjs")).href).catch(() => undefined),
  free = await slot?.takeSlot();
const file = path.join(root, "src/app/thumbnails.json"),
  only = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await blindfold(p);
  await p.goto(pathToFileURL(path.join(root, "dist/index.html")).href);
  await p.waitForTimeout(2600);
  await p.evaluate(() => demo.bare(true));
  const all = JSON.parse(fs.readFileSync(file, "utf8")),
    PLAIN = ["origin", "idea", "dawn", "dusk", "night", "fall", "rainy", "snowy"],
    ids = [...PLAIN, ...(await p.evaluate(() => demo.scenes.map((s) => s.id)))];
  for (const id of ids) {
    if (only.length && !only.includes(id)) continue;
    await p.evaluate((id) => {
      const s = demo.scenes.find((s) => s.id === id),
        /* 自带的几张用到的时候才现算 */
        own = typeof demo[id] === "function" ? demo[id]() : demo[id];
      demo.load(s ? s.doc : own);
      if (s) demo.pose(s.look[0], s.look[1], true);
      /* 没有摆东西的：小块看整块，草坡看远景，有树林的再往上抬一点 */
      else if (own.area.size !== "meadow") demo.pose([3.1, 4.3, 7.3], [0.05, -0.05, 0.1], true);
      else if (own.area.woods) demo.pose([5.5, 3.2, 11], [0, 0.6, -4], true);
      else demo.pose([4.5, 2.1, 7.6], [0, 0.35, -1], true);
    }, id);
    await p.waitForTimeout(700);
    for (let i = 0; i < 60 && !(await p.evaluate(() => demo.settled())); i++) await p.waitForTimeout(150);
    /* 草坡远处的林子要多等一会儿 */
    await p.waitForTimeout((await p.evaluate(() => demo.doc.area.size === "meadow")) ? 2600 : 700);
    all[id] = await p.evaluate(() => {
      demo.stage.render();
      const c = document.createElement("canvas"),
        v = demo.stage.canvas;
      c.width = 320;
      c.height = 240;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(v, 0, 0, c.width, c.height);
      return c.toDataURL("image/png");
    });
    all[id] = await pack(p, all[id], "src/app/thumbnails.json");
    console.log(id, Math.round(all[id].length / 1024) + " KB");
  }
  fs.writeFileSync(file, JSON.stringify(all, null, 1) + "\n");
} finally {
  await b.close();
  free?.();
}
