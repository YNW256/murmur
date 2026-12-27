/**
 * 改之前、改之后的画面差在哪：同一批场面用两个网页各画一张，逐像素比，差得最大的几块裁下来放大并排。
 *   node tools/apart.mjs 旧.html 新.html 存到哪个目录 [场面.json]
 * 场面.json 不给就用下面这一套：好几处小景，加上清晨、正午、黄昏、夜里、入秋、积雪、下雨。
 *   [{ "name": "城堡 下雪", "scene": "山丘上的城堡", "set": { "look.snow": 0.8 }, "look": [[…], […]] }]
 *   scene 写 草坡、小块、树林，或者相册里的名字；look 不写就用它自己的镜头；wait 是拍之前再等多少毫秒（不是真的等）
 * SIZE=402x714 换个窗口大小，小于 600 宽的按触屏手机开。
 * 时间冻在同一刻，同一份代码画两次应当一个像素都不差。每个场面打印：平均差几级、差 8 级以上的像素占万分之几、最大差几级。
 * 图：左边旧，中间新，右边是差别乘四。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";
import { blindfold } from "./eyes.mjs";
import { freeze } from "../tests/clock.mjs";
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const [, , before, after, dir, list] = process.argv;
if (!dir) {
  console.log("用法：node tools/apart.mjs 旧.html 新.html 存到哪个目录 [场面.json]");
  process.exit(2);
}
const low = [
    [1.6, 0.75, 3.2],
    [0.4, 0.25, 0.2],
  ],
  usual = [
    { name: "草坡 默认光", scene: "草坡" },
    { name: "草坡 低头", scene: "草坡", look: low },
    ...Object.entries({ 清晨: 6.4, 正午: 12, 黄昏: 17.8, 夜里: 21.6 }).map(([k, v]) => ({
      name: "草坡 " + k,
      scene: "草坡",
      set: { "day.plain": false, "day.time": v },
    })),
    { name: "草坡 入秋", scene: "草坡", set: { "look.autumn": 0.8 } },
    { name: "草坡 积雪", scene: "草坡", set: { "look.snow": 0.7 } },
    { name: "草坡 下雨", scene: "草坡", set: { "weather.rain": 0.8 }, wait: 15000 },
    ...["山丘上的城堡", "湖心的桥", "黄昏的院子", "星空下的石圈", "林子里的秋天", "傍晚的集市"].map(
      (scene) => ({ name: scene, scene }),
    ),
    { name: "城堡 积雪", scene: "山丘上的城堡", set: { "look.snow": 0.7 } },
    { name: "城堡 下雨", scene: "山丘上的城堡", set: { "weather.rain": 0.8 }, wait: 15000 },
    ...["林边小屋", "夜里的灯", "秋夜听雨", "平安夜"].map((scene) => ({ name: scene, scene })),
  ],
  jobs = list ? JSON.parse(fs.readFileSync(list, "utf8")) : usual;
fs.mkdirSync(dir, { recursive: true });
/* 六个场面以内的一分钟就完，走快道 */
const free = await takeSlot({ quick: jobs.length <= 6 });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (file) => {
  const [width, height] = (process.env.SIZE ?? "1200x720").split("x").map(Number),
    p = await b.newPage({
      viewport: { width, height },
      ...(width < 600
        ? { deviceScaleFactor: 3, hasTouch: true, isMobile: true }
        : { deviceScaleFactor: 1.5 }),
    });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  p.on("console", (m) => m.type() === "error" && console.log("控制台", m.text().slice(0, 1500)));
  await blindfold(p);
  await p.goto(pathToFileURL(path.resolve(file)).href);
  await p.waitForFunction(() => window.demo, null, { timeout: 15000 });
  await p.waitForTimeout(1800);
  await freeze(p);
  return p;
};
const shoot = (p, job) =>
  p.evaluate(async ({ scene, set, look, wait }) => {
    const s = demo.scenes.find((q) => q.id === scene || q.name === scene),
      d = structuredClone(s?.doc ?? demo.origin);
    if (!s && scene !== "小块") d.area.size = "meadow";
    if (scene === "树林") Object.assign(d.area, { woods: 1, rocks: 1, far: 60 });
    d.scene.ball = false;
    /* 蝴蝶、炊烟、鱼、落叶每次飞的都不一样 */
    Object.assign(d.life, { fall: 0, smoke: 0, bugs: 0, fish: 0 });
    for (const [k, v] of Object.entries(set ?? {})) {
      const [a, c] = k.split(".");
      if (!(c in d[a])) throw Error("没有这个数：" + k);
      d[a][c] = v;
    }
    const at = look ?? s?.look;
    demo.load(d);
    const aim = () =>
      at ? demo.pose(at[0], at[1], true) : demo.look(scene === "小块" ? "近看" : "远望", true);
    aim();
    await tick.settle();
    aim();
    await tick.dressed();
    /* 雨要下一会儿地才湿透，等它不变了再拍 */
    if (wait) await tick.pass(wait);
    aim();
    /* 开着两个网页，电脑一忙就会自动省一点，那样比的就不是同一档了：都拨回不省的样子 */
    if (demo.quality?.pick) demo.quality.pick("balanced");
    else if (demo.quality) demo.quality.auto = false;
    else {
      demo.things.frugal = 1;
      demo.stage.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    }
    /* 远近换级的线来去错开一点，和镜头怎么来的有关：两边都从同一级重新挑 */
    demo.things.force = 1;
    demo.things.flush();
    demo.things.force = undefined;
    demo.things.flush();
    for (const w of [demo.waters, demo.waters.past]) w.maps.uPoolGo.value.x = 7;
    demo.still();
    demo.still();
    return demo.still();
  }, job);
let bad = 0;
try {
  const [old, now] = [await open(before), await open(after)],
    sheet = await b.newPage({ viewport: { width: 100, height: 100 } });
  for (const job of jobs) {
    const pair = [await shoot(old, job), await shoot(now, job)];
    const r = await sheet.evaluate(async (urls) => {
      const [a, b] = await Promise.all(
          urls.map(async (u) => {
            const i = new Image();
            i.src = u;
            await i.decode();
            const c = new OffscreenCanvas(i.width, i.height),
              x = c.getContext("2d", { willReadFrequently: true });
            x.drawImage(i, 0, 0);
            return { c, d: x.getImageData(0, 0, i.width, i.height).data };
          }),
        ),
        { width: w, height: h } = a.c,
        B = 180,
        cols = Math.ceil(w / (B / 2)),
        sums = new Float64Array(cols * Math.ceil(h / (B / 2))),
        diff = new ImageData(w, h);
      let sum = 0,
        most = 0,
        many = 0;
      for (let i = 0; i < a.d.length; i += 4) {
        let m = 0;
        for (let k = 0; k < 3; k++) {
          const v = Math.abs(a.d[i + k] - b.d[i + k]);
          m = Math.max(m, v);
          diff.data[i + k] = v * 4;
        }
        diff.data[i + 3] = 255;
        sum += m;
        most = Math.max(most, m);
        if (m > 8) many++;
        const x = (i / 4) % w,
          y = Math.floor(i / 4 / w);
        sums[Math.floor(y / (B / 2)) * cols + Math.floor(x / (B / 2))] += m;
      }
      const n = a.d.length / 4,
        D = new OffscreenCanvas(w, h);
      D.getContext("2d").putImageData(diff, 0, 0);
      /* 差得最大的三块，互相不挨着 */
      const spots = [...sums.keys()]
          .sort((p, q) => sums[q] - sums[p])
          .reduce((l, k) => {
            const x = Math.min(w - B, Math.max(0, (k % cols) * (B / 2) - B / 4)),
              y = Math.min(h - B, Math.max(0, Math.floor(k / cols) * (B / 2) - B / 4));
            if (l.length < 3 && l.every((q) => Math.abs(q[0] - x) >= B || Math.abs(q[1] - y) >= B))
              l.push([x, y]);
            return l;
          }, []),
        Z = 2,
        G = 6,
        out = new OffscreenCanvas(3 * (B * Z + G), 3 * (B * Z + G)),
        g = out.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, out.width, out.height);
      g.imageSmoothingEnabled = false;
      spots.forEach(([x, y], j) =>
        [a.c, b.c, D].forEach((c, i) =>
          g.drawImage(c, x, y, B, B, i * (B * Z + G), j * (B * Z + G), B * Z, B * Z),
        ),
      );
      const f = new FileReader();
      f.readAsDataURL(await out.convertToBlob({ type: "image/jpeg", quality: 0.9 }));
      await new Promise((r) => (f.onload = r));
      return { avg: sum / n, many: (many / n) * 1e4, most, crop: f.result };
    }, pair);
    const save = (tail, url) =>
      fs.writeFileSync(path.join(dir, `${job.name}${tail}`), Buffer.from(url.split(",")[1], "base64"));
    save("_旧.png", pair[0]);
    save("_新.png", pair[1]);
    save("_放大.jpg", r.crop);
    console.log(
      job.name.padEnd(12, "　"),
      r.most
        ? `平均 ${r.avg.toFixed(3)} 级，差 8 级以上的万分之 ${r.many.toFixed(1)}，最大 ${r.most} 级`
        : "一个像素都没变",
    );
  }
} catch (e) {
  bad = 1;
  console.log("没比成：" + String(e.message ?? e).slice(0, 500));
} finally {
  await shut(b);
  free();
}
process.exit(bad);
