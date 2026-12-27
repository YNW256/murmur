/**
 * 把界面上的小图摊开拍下来：node tools/icons.mjs 输出文件夹 [哪几组，逗号隔开] [--big]
 * 不带组名就是全部。组名写在图上每一栏的标题里（hands、tools、p-touch、k-tree……），写开头几个字母也行。
 * 不用显卡，不排队。--big 每格放大到 128，挑细节的时候用。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  [out, only] = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  big = process.argv.includes("--big") ? 128 : 64;
if (!out) {
  console.log("用法：node tools/icons.mjs 输出文件夹 [哪几组] [--big]");
  process.exit(1);
}
const native = path.join(root, "node_modules/esbuild"),
  esbuild = fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild"),
  run = (...a) => execFileSync(esbuild, a, { cwd: root, maxBuffer: 1e9 }).toString();
const js = run("tools/icons.ts", "--bundle", "--format=iife", "--loader:.txt=text").replaceAll(
    "</script",
    "<\\/script",
  ),
  css = run("src/ui/style.css"),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "icons-")),
  page = path.join(dir, "icons.html");
fs.writeFileSync(
  page,
  `<!doctype html><meta charset="utf-8"><style>${css}
.wall *{animation:none!important}html,body{overflow:visible!important;height:auto!important;position:static!important}
body{margin:0;padding:18px;width:1564px;background:#f7f3e6;color:#5b4a3a;font:12px/1.3 "PingFang SC",sans-serif;display:block}
section{margin:0 0 26px}h2{font-size:17px;margin:0 0 10px}small{font-weight:400;opacity:.6}
.wall{display:flex;flex-wrap:wrap;gap:14px 16px}figure{margin:0}.row{display:flex;gap:4px}
.row i{display:block;width:${big}px;height:${big}px;font-style:normal;color:#6b5a48}
.row i>svg{width:100%!important;height:100%!important;display:block;overflow:visible}
.deep{border-radius:14px;background:#3e5a37;color:#ecebd3!important;--hole:#3e5a37}.sun{border-radius:14px;background:#f8cf55}.sun .sc-wind :is(.w1,.w2,.w3) path{stroke:#56a0ab}
.lit{border-radius:14px;background:#fbf7e8}.lit .m{fill:var(--c)}.lit .l{stroke:var(--c)}.lit .tint,.lit .full{opacity:1}.lit .mono{opacity:0}.lit .cl{stroke:#0000}
.gd{width:auto!important;height:auto!important}
figcaption{margin-top:4px;max-width:${big * 3}px;font-size:11px}</style><body></body><script>${js}</script>`,
);
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? path.join(root, "package.json"))(
  "@playwright/test",
);
const b = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] }),
  p = await b.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
p.on("pageerror", (e) => console.log("出错了：", e.message));
await p.goto(`file://${page}${only ? "?only=" + only : ""}`);
fs.mkdirSync(out, { recursive: true });
for (const s of await p.locator("section").all()) {
  const id = await s.getAttribute("data-id"),
    box = await s.boundingBox();
  /* 太长的切成几张，不然缩小了看不清 */
  const tall = 1500,
    n = Math.ceil(box.height / tall);
  for (let i = 0; i < n; i++)
    await p.screenshot({
      path: path.join(out, id + (n > 1 ? "_" + (i + 1) : "") + ".png"),
      fullPage: true,
      clip: {
        x: 0,
        y: box.y - 8 + i * tall,
        width: 1600,
        height: Math.min(tall, box.height - i * tall) + 16,
      },
    });
  console.log(id, await s.getAttribute("data-n"), "张", Math.round(box.height));
}
await b.close();
fs.rmSync(dir, { recursive: true, force: true });
