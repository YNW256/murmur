/**
 * 简介里推荐的那几处场景、那几样摆件，各拍一张大图，存进 src/ui/about.json。推荐哪些写在 src/ui/about-parts.ts。
 * 相册和托盘里的小图只有一百来个像素，放大了是糊的。
 * 改了推荐或者素材就重拍：node scripts/build.mjs && node scripts/lab.mjs && node scripts/about.mjs，拍完再打包一次
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "../tools/eyes.mjs";
import { pack } from "./pack.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  at = (f) => pathToFileURL(path.join(root, f)).href,
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  slot = await import(at("tools/slot.mjs")).catch(() => undefined),
  free = await slot?.takeSlot(),
  FILE = "src/ui/about.json",
  text = fs.readFileSync(path.join(root, "src/ui/about-parts.ts"), "utf8"),
  picks = (name) =>
    [...text.match(new RegExp(`${name}[^=]*= \\[([\\s\\S]*?)\\];`))[1].matchAll(/id: "([\w-]+)"/g)].map(
      (m) => m[1],
    ),
  out = {};
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  /* 场景：照自带的镜头拍，横一点，卡片上正好 */
  const p = await b.newPage({ viewport: { width: 1200, height: 720 }, deviceScaleFactor: 1 });
  await blindfold(p);
  await p.goto(at("dist/index.html"));
  await p.waitForTimeout(2600);
  await p.evaluate(() => demo.bare(true));
  for (const id of picks("SCENE_PICKS")) {
    await p.evaluate((id) => {
      const s = demo.scenes.find((s) => s.id === id);
      demo.load(s.doc);
      demo.pose(...s.look, true);
    }, id);
    await p.waitForTimeout(3600);
    for (let i = 0; i < 60 && !(await p.evaluate(() => demo.settled())); i++) await p.waitForTimeout(150);
    await p.waitForTimeout(1200);
    /* 有的场景和摆件重名（carousel），分开记 */
    const key = "scene/" + id;
    out[key] = await p.evaluate(() => {
      demo.stage.render();
      const c = document.createElement("canvas");
      c.width = 600;
      c.height = 360;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(demo.stage.canvas, 0, 0, c.width, c.height);
      return c.toDataURL("image/png");
    });
    out[key] = await pack(p, out[key], FILE);
    console.log(key, Math.round(out[key].length / 1024) + " KB");
  }
  await p.close();
  /* 摆件：透明底。黑底、白底各拍一张，差多少就是多透，和 thumbs.mjs 一样 */
  const S = 512,
    q = await b.newPage({ viewport: { width: S, height: S }, deviceScaleFactor: 1 });
  await blindfold(q);
  await q.goto(at("dist/lab.html"));
  await q.waitForFunction(() => window.lab);
  for (const id of ["round-bush", "boulder"]) {
    await q.evaluate((id) => lab.portrait(id, 3, "#000000"), id);
    await q.waitForTimeout(500);
  }
  for (const id of picks("THING_PICKS")) {
    const shots = [];
    for (const bg of ["#000000", "#ffffff"]) {
      await q.evaluate(([id, bg]) => lab.portrait(id, 3, bg), [id, bg]);
      await q.waitForTimeout(400);
      shots.push("data:image/png;base64," + (await q.screenshot()).toString("base64"));
    }
    out[id] = await q.evaluate(
      async ([shots, S, T]) => {
        const [a, z] = await Promise.all(
          shots.map(async (src) => {
            const im = new Image();
            im.src = src;
            await im.decode();
            const c = new OffscreenCanvas(S, S).getContext("2d");
            c.drawImage(im, 0, 0, S, S);
            return c.getImageData(0, 0, S, S);
          }),
        );
        let [x0, y0, x1, y1] = [S, S, 0, 0];
        for (let i = 0; i < a.data.length; i += 4) {
          const alpha = Math.max(0, Math.min(1, 1 - (z.data[i + 1] - a.data[i + 1]) / 255));
          for (let n = 0; n < 3; n++) a.data[i + n] = alpha > 0.01 ? Math.min(255, a.data[i + n] / alpha) : 0;
          a.data[i + 3] = Math.round(alpha * 255);
          if (a.data[i + 3] <= 20) continue;
          const x = (i / 4) % S,
            y = Math.floor(i / 4 / S);
          [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
        }
        const raw = new OffscreenCanvas(S, S);
        raw.getContext("2d").putImageData(a, 0, 0);
        const c = document.createElement("canvas"),
          [w, h] = [x1 - x0, y1 - y0],
          k = (T - 6) / Math.max(w, h);
        c.width = c.height = T;
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(raw, x0, y0, w, h, (T - w * k) / 2, T - 4 - h * k, w * k, h * k);
        return c.toDataURL("image/png");
      },
      [shots, S, 280],
    );
    out[id] = await pack(q, out[id], FILE);
    console.log(id, Math.round(out[id].length / 1024) + " KB");
  }
  fs.writeFileSync(path.join(root, FILE), JSON.stringify(out, null, 1) + "\n");
} finally {
  await b.close();
  free?.();
}
