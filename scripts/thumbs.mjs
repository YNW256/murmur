/**
 * 给每样摆件拍一张透明底的小图，存进 src/assets/thumbs.json，托盘和面板里用。
 * 小图也是程序画出来的，改了素材就重拍一次：node scripts/lab.mjs && node scripts/thumbs.mjs [只拍哪几样]，样式写成“东西@样式”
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
  only = process.argv.slice(2),
  /* 只补拍几张的，几秒就完，走快道 */
  free = await slot?.takeSlot({ quick: only.length > 0 && only.length <= 9 });
const file = path.join(root, "src/assets/thumbs.json"),
  SIZE = 128;
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const openLab = async () => {
    const p = await b.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 2 });
    p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
    await blindfold(p);
    await p.goto(pathToFileURL(path.join(root, "dist/lab.html")).href);
    await p.waitForFunction(() => window.lab);
    /* 每一页拍的头一张不算数：着色器还没编好，会是空的、灰的 */
    for (const id of ["round-bush", "boulder"]) {
      await p.evaluate((id) => lab.portrait(id, 3, "#000000"), id);
      await p.waitForTimeout(500);
    }
    return p;
  };
  const first = await openLab(),
    all = await first.evaluate(() =>
      lab.assets.flatMap((a) => [a.id, ...a.styles.map((s) => a.id + "@" + s)]),
    ),
    old = JSON.parse(fs.readFileSync(file, "utf8")),
    out = {};
  const shoot = async (p, id) => {
    if (only.length && !only.includes(id) && old[id]) {
      out[id] = old[id];
      return;
    }
    const shots = [];
    for (const bg of ["#000000", "#ffffff"]) {
      await p.evaluate(([id, bg]) => lab.portrait(id, 3, bg), [id, bg]);
      await p.waitForTimeout(60);
      shots.push("data:image/png;base64," + (await p.screenshot()).toString("base64"));
    }
    out[id] = await p.evaluate(
      async ([[dark, light], S]) => {
        const read = async (src) => {
            const im = new Image();
            im.src = src;
            await im.decode();
            const c = new OffscreenCanvas(S, S).getContext("2d");
            c.imageSmoothingQuality = "high";
            c.drawImage(im, 0, 0, S, S);
            return c.getImageData(0, 0, S, S);
          },
          a = await read(dark),
          z = await read(light);
        for (let i = 0; i < a.data.length; i += 4) {
          const k = 1 - (z.data[i + 1] - a.data[i + 1]) / 255,
            alpha = Math.max(0, Math.min(1, k));
          for (let n = 0; n < 3; n++) a.data[i + n] = alpha > 0.01 ? Math.min(255, a.data[i + n] / alpha) : 0;
          a.data[i + 3] = Math.round(alpha * 255);
        }
        /* 四周的空白裁掉，按长边撑满，小图里才看得清 */
        let x0 = S,
          y0 = S,
          x1 = 0,
          y1 = 0;
        for (let i = 0; i < S * S; i++)
          if (a.data[i * 4 + 3] > 20) {
            const x = i % S,
              y = Math.floor(i / S);
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x + 1);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y + 1);
          }
        const raw = new OffscreenCanvas(S, S);
        raw.getContext("2d").putImageData(a, 0, 0);
        const c = document.createElement("canvas"),
          T = S / 2,
          w = x1 - x0,
          h = y1 - y0,
          k = Math.min((T - 4) / Math.max(w, h), 1.1);
        c.width = c.height = T;
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(
          raw,
          x0,
          y0,
          w,
          h,
          (T - w * k) / 2,
          Math.min(T - 3 - h * k, (T - h * k) / 2 + 4),
          w * k,
          h * k,
        );
        return c.toDataURL("image/png");
      },
      [shots, SIZE * 2],
    );
    out[id] = await pack(p, out[id], "src/assets/thumbs.json");
    console.log(id, Math.round(out[id].length / 1024) + " KB");
  };
  /* 三页一起拍，按名单顺序存 */
  const queue = [...all],
    pages = [first, ...(await Promise.all([openLab(), openLab()]))];
  await Promise.all(
    pages.map(async (p) => {
      for (let id = queue.shift(); id; id = queue.shift()) await shoot(p, id);
    }),
  );
  fs.writeFileSync(file, JSON.stringify(Object.fromEntries(all.map((id) => [id, out[id]])), null, 1) + "\n");
} finally {
  await b.close();
  free?.();
}
