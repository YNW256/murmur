/**
 * 看随机性：每样东西换八个种子，排成一行，比例都一样。
 *   node tools/seeds.mjs 输出.jpg 编号 编号 …        （一次最多二十来样；也可以写类别：stone path tree shrub plant fence prop yard lamp water build）
 *   LAB=别处的/lab.html node tools/seeds.mjs …      （平常用 dist/lab.html，先 node scripts/lab.mjs）
 * 每样后面的数是“两两之间有几成像素不一样”，只能参考：最后要用眼睛看，隔两步远能不能一眼看出是不同的八件。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "./eyes.mjs";
import { shut, takeSlot } from "./slot.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  [, , out, ...want] = process.argv,
  S = 168,
  N = 8;
if (!out || !want.length) {
  console.log("用法：node tools/seeds.mjs 输出.jpg 编号或类别 …");
  process.exit(1);
}
const free = await takeSlot({ quick: want.length <= 6 }),
  b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: S, height: S }, deviceScaleFactor: 1.25 });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await blindfold(p);
  await p.goto(pathToFileURL(path.resolve(process.env.LAB ?? path.join(root, "dist/lab.html"))).href);
  await p.waitForFunction(() => window.lab);
  for (const id of ["round-bush", "boulder"]) {
    await p.evaluate((id) => lab.portrait(id, 3, "#eef3e6"), id);
    await p.waitForTimeout(400);
  }
  const list = await p.evaluate(
      (want) =>
        lab.assets.filter((a) => want.includes(a.id) || want.includes(a.group)).map((a) => [a.id, a.name]),
      want,
    ),
    known = new Set(list.map((l) => l[0]));
  for (const w of want)
    if (!known.has(w) && !/^(stone|path|tree|shrub|plant|fence|vine|prop|yard|lamp|water|build)$/.test(w))
      console.log("没有这样东西：" + w);
  const [url, stats] = await p.evaluate(
    async ([list, S, N]) => {
      const c = document.createElement("canvas"),
        bg = "#eef3e6",
        stats = [];
      c.width = S * N + 90;
      c.height = S * list.length;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.fillStyle = bg;
      x.fillRect(0, 0, c.width, c.height);
      for (const [row, [id, name]] of list.entries()) {
        x.fillStyle = "#333";
        x.font = '600 16px "PingFang SC"';
        [...name].forEach((ch, k) => x.fillText(ch, 34, row * S + 34 + k * 19));
        const got = [];
        try {
          /* 各拍各的，再照最大的那件缩到一样的比例、脚底对齐：每件只拍一遍 */
          const shots = [];
          for (let k = 0; k < N; k++) {
            const own = await lab.portrait(id, 3 + k, bg, { vary: 1 });
            shots.push([own, await createImageBitmap(lab.world.stage.canvas)]);
          }
          const room = Math.max(...shots.map((q) => q[0]));
          for (const [k, [own, pic]] of shots.entries()) {
            const w = S * Math.max(0.2, own / room);
            x.drawImage(pic, 90 + k * S + (S - w) / 2, row * S + (S - w) * 0.9, w, w);
            got.push(x.getImageData(90 + k * S, row * S, S, S).data);
          }
        } catch (e) {
          console.error(id, e);
          stats.push([id, name, "坏了：" + e]);
          continue;
        }
        let sum = 0,
          n = 0;
        for (let a = 0; a < N; a++)
          for (let e = a + 1; e < N; e++) {
            let off = 0,
              ink = 0;
            for (let q = 0; q < got[a].length; q += 4) {
              const on = (g) =>
                Math.abs(g[q] - 238) + Math.abs(g[q + 1] - 243) + Math.abs(g[q + 2] - 230) > 24;
              if (!on(got[a]) && !on(got[e])) continue;
              ink++;
              if (
                Math.abs(got[a][q] - got[e][q]) +
                  Math.abs(got[a][q + 1] - got[e][q + 1]) +
                  Math.abs(got[a][q + 2] - got[e][q + 2]) >
                60
              )
                off++;
            }
            sum += off / Math.max(1, ink);
            n++;
          }
        stats.push([id, name, +(sum / n).toFixed(2)]);
      }
      return [c.toDataURL("image/jpeg", 0.88), stats];
    },
    [list, S, N],
  );
  fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
  console.log(stats.map((s) => `${s[1]} ${s[2]}`).join("，"));
} finally {
  await shut(b);
  free?.();
}
process.exit(0);
