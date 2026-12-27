/**
 * 看效果：把一个或几个场面渲染成一张拼图。
 *   node tools/shot.mjs 场面.json 输出.png
 * 场面.json：
 *   { "size": [640, 480], "cols": 3, "shots": [
 *       { "ref": "/…/参考图.png", "crop": [x, y, w, h] },             ← 参考图裁一块，和自己的摆在一起
 *       { "scene": { "items": [{ "id": "boulder" }], "hour": 12 },     ← 见 src/lab/lab.ts 的 LabScene
 *         "from": [1.2, 0.9, 1.6], "to": [0, 0.2, 0], "detail": 0, "label": "近看" } ] }
 * 连着几张 scene 一样就不会重摆，只换镜头，很快。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "./eyes.mjs";
import { shut, takeSlot } from "./slot.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const [, , file, out] = process.argv,
  job = JSON.parse(fs.readFileSync(file, "utf8"));
const [W, H] = job.size ?? [640, 480],
  cols = job.cols ?? 3;
/* 九格以内的几秒就完，走快道 */
const free = await takeSlot({ quick: job.shots.length <= 9 });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: job.scale ?? 1 });
  let bad = 0;
  p.on("pageerror", (e) => bad++ < 4 && console.log("网页报错", String(e.stack ?? e).slice(0, 700)));
  p.on("console", (m) => m.type() === "error" && bad++ < 4 && console.log("控制台", m.text().slice(0, 1200)));
  await blindfold(p);
  await p.goto(pathToFileURL(path.resolve(process.env.LAB ?? path.join(root, "dist/lab.html"))).href);
  await p.waitForFunction(() => window.lab, null, { timeout: 15000 });
  const tiles = [];
  let last = "";
  for (const s of job.shots) {
    if (s.ref) {
      tiles.push({
        img:
          "data:image/" +
          (s.ref.endsWith("png") ? "png" : "jpeg") +
          ";base64," +
          fs.readFileSync(s.ref).toString("base64"),
        crop: s.crop,
        label: s.label ?? "参考",
      });
      continue;
    }
    const key = JSON.stringify(s.scene);
    if (key !== last) {
      await p.evaluate((x) => lab.scene(x), s.scene);
      last = key;
      await p.waitForTimeout(150);
    }
    await p.evaluate(
      ([f, t, d]) => {
        lab.look(f, t);
        lab.detail(d);
      },
      [s.from, s.to, s.detail ?? undefined],
    );
    await p.waitForTimeout(s.wait ?? 120);
    const tri = await p.evaluate(() => lab.triangles);
    tiles.push({
      img: "data:image/png;base64," + (await p.screenshot()).toString("base64"),
      label: (s.label ?? "") + (s.tri === false ? "" : `  ${Math.round(tri)} 面`),
    });
  }
  const sheet = await b.newPage({ viewport: { width: cols * (W + 8) + 8, height: 100 } });
  await sheet.setContent(
    `<style>body{margin:8px;background:#fff;display:grid;grid-template-columns:repeat(${cols},${W}px);gap:8px;font:600 15px sans-serif}
    div{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#f3f1e2}b{position:absolute;left:8px;top:6px;background:#fffc;padding:1px 7px;border-radius:9px}canvas,img{width:${W}px;height:${H}px;object-fit:contain}</style>` +
      tiles
        .map(
          (t, i) =>
            `<div><canvas id="c${i}" width="${W * 2}" height="${H * 2}"></canvas><b>${t.label}</b></div>`,
        )
        .join(""),
  );
  await sheet.evaluate(
    async ([tiles, W, H]) => {
      for (const [i, t] of tiles.entries()) {
        const im = new Image();
        im.src = t.img;
        await im.decode();
        const c = document.getElementById("c" + i).getContext("2d"),
          [x, y, w, h] = t.crop ?? [0, 0, im.width, im.height],
          k = Math.min((W * 2) / w, (H * 2) / h);
        c.imageSmoothingQuality = "high";
        c.drawImage(im, x, y, w, h, W - (w * k) / 2, H - (h * k) / 2, w * k, h * k);
      }
    },
    [tiles, W, H],
  );
  await sheet.screenshot({ path: out, fullPage: true });
  console.log(out, tiles.length + " 张");
} finally {
  await shut(b);
  free();
}
