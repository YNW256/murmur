/**
 * 看场景：把几处、几个种子拍成一张拼图。拍之前先 node scripts/build.mjs。
 *   node tools/scenes.mjs 图.jpg cottage m-lake            每处拍招牌和另外三种样子，一处一行
 *   node tools/scenes.mjs 图.jpg cottage:0 m-lake:0,5      只拍写明的那几种，0 是招牌
 *   node tools/scenes.mjs 图.jpg all:0                     全部的招牌
 *   node tools/scenes.mjs 图.jpg roll:1-24 wide:1-24       随机生成：roll 是小块，wide 是草坡
 * 后面能加 --size 480（一格多宽）、--cols 4、--page 网页.html
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "./eyes.mjs";
import { shut, takeSlot } from "./slot.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  W = +opt("--size", 400),
  H = Math.round(W * 0.75),
  wantCols = +opt("--cols", 0),
  page = path.resolve(opt("--page", path.join(root, "dist/index.html"))),
  [out, ...want] = args;
if (!want.length) {
  console.log("用法：node tools/scenes.mjs 图.jpg 场景[:哪几种] …");
  process.exit(1);
}
const numbers = (text) =>
    text.split(",").flatMap((q) => {
      const [a, b = a] = q.split("-").map(Number);
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    }),
  few = want.length * 4 <= 12 || want.every((w) => /:\d+$/.test(w) && !w.startsWith("all")),
  free = await takeSlot({ quick: few && want.length <= 12 }),
  b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  /* 照“减少动态效果”打开：换景当场换好，不用等草一棵棵长过去 */
  const p = await b.newPage({
    viewport: { width: W * 2, height: H * 2 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  let bad = 0;
  p.on("pageerror", (e) => bad++ < 5 && console.log("网页报错", String(e.stack ?? e).slice(0, 400)));
  await blindfold(p);
  await p.goto(pathToFileURL(page).href);
  await p.waitForFunction(() => window.demo?.settled?.(), null, { timeout: 30000 });
  await p.evaluate(() => demo.bare(true));
  const ids = await p.evaluate(() => demo.scenes.map((s) => s.id)),
    jobs = want.flatMap((w) => {
      const [id, n = "0-3"] = w.split(":");
      return id === "all"
        ? ids.flatMap((id) => numbers(n).map((n) => [id, n]))
        : numbers(n).map((n) => [id, n]);
    }),
    each = new Set(want.map((w) => numbers(w.split(":")[1] ?? "0-3").length)),
    cols =
      wantCols ||
      (each.size === 1 && [...each][0] > 1 && [...each][0] <= 6 ? [...each][0] : Math.min(jobs.length, 5));
  await p.evaluate(
    ([W, H, cols, n]) => {
      const c = (window.__sheet = document.createElement("canvas"));
      c.width = W * cols;
      c.height = H * Math.ceil(n / cols);
    },
    [W, H, cols, jobs.length],
  );
  for (const [i, [id, n]] of jobs.entries()) {
    const label = await p.evaluate(
      ([id, n]) => {
        const s =
          id === "roll" || id === "wide"
            ? demo.compose(n, id === "wide")
            : demo.scenes.find((s) => s.id === id)?.take(n);
        if (!s) return undefined;
        demo.load(s.doc);
        demo.pose(...s.look, true);
        return s.name
          ? `${n} ${s.name}  ${s.mood}/${s.layout} ${s.doc.day.time}`
          : `${id} ${n}  ${s.doc.day.time}`;
      },
      [id, n],
    );
    if (!label) {
      console.log("没有这处场景：" + id);
      continue;
    }
    await p.waitForTimeout(260);
    for (let k = 0; k < 80 && !(await p.evaluate(() => demo.settled())); k++) await p.waitForTimeout(80);
    await p.waitForTimeout(240);
    await p.evaluate(
      ([W, H, cols, i, label]) => {
        const g = __sheet.getContext("2d"),
          [x, y] = [(i % cols) * W, Math.floor(i / cols) * H];
        g.imageSmoothingQuality = "high";
        g.drawImage(demo.stage.canvas, x, y, W, H);
        g.font = "600 13px 'PingFang SC'";
        g.fillStyle = "#0007";
        g.fillRect(x, y, g.measureText(label).width + 12, 20);
        g.fillStyle = "#fff";
        g.fillText(label, x + 6, y + 15);
      },
      [W, H, cols, i, label],
    );
  }
  const url = await p.evaluate(() => __sheet.toDataURL("image/jpeg", 0.88));
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
  console.log(out, jobs.length + " 格");
} finally {
  await shut(b);
  free?.();
}
process.exit(0);
